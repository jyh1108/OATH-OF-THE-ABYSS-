import { buildEquipmentDeckIds, calcBaseMaxHp, hasShieldEquipped, saveProfile, buildLobbyBagGrid, pushItemToFirstAvailableStash, resolveCharacterSignatureCardId, BAG_COLS, BAG_ROWS, BASE_MAX_WEIGHT } from "../state.js";
import { createGrid, addItemToGrid, removeItemFromGrid, canPlaceAt, getGridStats } from "./gridInventory.js";
import { createRunDeckEntry, ensureRunDeckCards, syncRunDeckIds, canUpgradeCardDef, resolveCardObject } from "./deck.js";
import { generateFloorMap } from "./mapGenerator.js";
import { ensureHideoutFields, getHideoutBonuses } from "./hideout.js";
import { calcPerkTreeBonuses, getActiveKeystoneIds } from "./perkTree.js";
import {
  EQUIP_SLOT_KEYS,
  DUNGEON_MODES,
  calcCharacterTotalStats,
  getActiveWeaponResonances,
  rollEquipmentInstance,
  getScaledItemValue,
  getSlotIcon,
  canClassEquipItem,
  getConsumableBeltSlot
} from "./equipmentStats.js";

export function createDungeonRun(profile, data, mode = "normal") {
  ensureHideoutFields(profile);
  const modeDef = DUNGEON_MODES[mode] || DUNGEON_MODES.normal;
  const hideoutBonuses = getHideoutBonuses(profile, data);
  const perkBonuses = calcPerkTreeBonuses(profile, data);
  const activeRunPerks = getActiveKeystoneIds(profile, data);
  const equipStats = calcCharacterTotalStats(profile, data);
  const weaponResonances = getActiveWeaponResonances(profile, data);
  const maxHp = calcBaseMaxHp(profile, data);
  const packBonus = perkBonuses.bonusWeight || 0;

  const bagGrid = createGrid(BAG_COLS, BAG_ROWS);
  const safeCols = Math.max(1, hideoutBonuses.safeCols || 1);
  const safeRows = Math.max(1, hideoutBonuses.safeRows || 1);
  const safeGrid = createGrid(safeCols, safeRows);

  // 로비 가방(10×5 = 50칸)에 미리 챙겨둔 아이템을 원래 좌표 그대로 던전 가방에 지참
  const preBag = buildLobbyBagGrid(profile, data);
  let carryUid = 5000;
  preBag.items.forEach((it) => {
    if (
      typeof it.x === "number" &&
      typeof it.y === "number" &&
      canPlaceAt(bagGrid, it.x, it.y, it.w, it.h)
    ) {
      bagGrid.items.push({ ...it, uid: carryUid++ });
    } else {
      addItemToGrid(bagGrid, { ...it });
    }
  });
  profile.lobbyBag = [];

  // v1.09 벨트 3번 장착 소모품 유지 + 연금 무료 보급품은 벨트 우선 적재 후 잔여량 가방 적재
  if (!profile.belt) profile.belt = { belt_potion: null, belt_oil: null };
  const potDef = data.treasureMap.loot_potion;
  const oilDef = data.treasureMap.loot_torch_oil;

  let totalPotions = hideoutBonuses.freePotions || 0;
  let totalOils = hideoutBonuses.freeTorchOils || 0;

  if (profile.supplies.loot_potion > 0) {
    totalPotions += profile.supplies.loot_potion;
    profile.supplies.loot_potion = 0;
  }
  if (profile.supplies.loot_torch_oil > 0) {
    totalOils += profile.supplies.loot_torch_oil;
    profile.supplies.loot_torch_oil = 0;
  }

  if (totalPotions > 0 && (!profile.belt.belt_potion || profile.belt.belt_potion.id === "loot_potion")) {
    const curQ = profile.belt.belt_potion ? profile.belt.belt_potion.qty : 0;
    const addQ = Math.min(3 - curQ, totalPotions);
    if (addQ > 0) {
      profile.belt.belt_potion = { id: "loot_potion", qty: curQ + addQ };
      totalPotions -= addQ;
    }
  }
  if (totalOils > 0 && (!profile.belt.belt_oil || profile.belt.belt_oil.id === "loot_torch_oil")) {
    const curQ = profile.belt.belt_oil ? profile.belt.belt_oil.qty : 0;
    const addQ = Math.min(3 - curQ, totalOils);
    if (addQ > 0) {
      profile.belt.belt_oil = { id: "loot_torch_oil", qty: curQ + addQ };
      totalOils -= addQ;
    }
  }
  saveProfile(profile);

  if (totalPotions > 0 && potDef) {
    addItemToGrid(bagGrid, { kind: "treasure", ...potDef, qty: totalPotions });
  }
  if (totalOils > 0 && oilDef) {
    addItemToGrid(bagGrid, { kind: "treasure", ...oilDef, qty: totalOils });
  }

  const run = {
    classId: profile.classId,
    characterName: profile.name,
    mode: modeDef.id,
    modeDef,
    floor: 1,
    hp: maxHp,
    maxHp,
    torch: 100,
    goldEarned: 0,
    bagGrid,
    safeGrid,
    belt: profile.belt,
    selectedInv: null,
    maxWeight: BASE_MAX_WEIGHT + packBonus + (hideoutBonuses.bonusWeight || 0) + (equipStats.bonusWeight || 0),
    burdenCards: 0,
    deckIds: [],
    deckCards: buildEquipmentDeckIds(profile, data).map((id) => createRunDeckEntry(id, false)),
    signatureCardUpgraded: false,
    draftedCardIds: [],
    skills: [...(profile.selectedSkills || [])],
    signatureCardId: resolveCharacterSignatureCardId(profile, data),
    perks: activeRunPerks,
    perkBonuses,
    hasShield: hasShieldEquipped(profile, data),
    weaponResonances,
    trainingAttackBonus: 0,
    hideoutBonuses,
    equipStats,
    inscriptions: [],
    lastEventText: `${modeDef.icon} ${modeDef.name} 입구에 발을 디뎠습니다. 방향을 선택해 탐험을 시작하세요.`,
    eventLog: [`${modeDef.icon} ${modeDef.name} 입장 (장비 점수 ${equipStats.gearScore} GS). 횃불을 들고 이동 방향을 선택하세요.`],
    map: generateFloorMap(1, data)
  };

  syncRunDeckIds(run);
  updateBurdenCards(run);
  return run;
}

export function descendToNextFloor(run, data) {
  run.floor += 1;
  run.map = generateFloorMap(run.floor, data);
  pushRunLog(run, `${run.floor}층 심층에 도착했습니다. 사방이 짙은 어둠에 잠겨 있습니다.`);
}

export function updateBurdenCards(run) {
  const { totalWeight } = getGridStats(run.bagGrid);
  const over = Math.max(0, totalWeight - run.maxWeight);
  run.burdenCards = Math.ceil(over / 2);
}

export function consumeTorchOnMove(run, isClearedRoom = false) {
  let cost = isClearedRoom ? 2 : 6;
  const modeMult = (run.modeDef && run.modeDef.torchMult) || 1.0;
  cost = Math.round(cost * modeMult);
  const savePct = Math.min(50, (run.perkBonuses && run.perkBonuses.torchSavePct) || 0);
  if (savePct > 0) {
    cost = Math.max(1, Math.round(cost * (1 - savePct / 100)));
  }
  if (run.perks.includes("ks_inq_10_torch_bearer")) {
    cost = Math.max(1, Math.ceil(cost / 2));
  }

  run.torch = Math.max(0, run.torch - cost);
}

export function rollMaterialDrop(data, floor = 1, isElite = false, mode = "normal") {
  const isHR = mode === "highroller";
  const pool = [];
  (data.materials || []).forEach((m) => {
    if (m.id === "mat_abyss_shard") {
      if (isElite || isHR) pool.push(m, m, m);
      else if (floor >= 2) pool.push(m);
    } else if (m.id === "mat_ember_core") {
      pool.push(m);
      if (isElite || isHR || floor >= 2) pool.push(m, m);
    } else {
      pool.push(m, m);
    }
  });
  const chosen = pool[Math.floor(Math.random() * pool.length)] || data.materials[0];
  const dropQty = isHR && Math.random() < 0.45 ? 2 : 1;
  return {
    kind: "material",
    id: chosen.id,
    name: chosen.name,
    icon: chosen.icon,
    rarity: chosen.rarity,
    maxStack: chosen.maxStack || (chosen.id === "mat_crypt_herb" ? 3 : 5),
    qty: dropQty,
    w: chosen.w,
    h: chosen.h,
    weight: chosen.weight,
    value: chosen.value,
    safeAllowed: Boolean(chosen.safeAllowed),
    desc: chosen.desc
  };
}

export function rollLootDrop(data, isElite = false, classId = null, mode = "normal", floor = 1) {
  const isHR = mode === "highroller";
  const equipChance = isElite ? 1.0 : isHR ? 0.56 : 0.42;

  if (Math.random() < equipChance) {
    // 1) 난이도/엘리트별 드롭 등급 추첨 (모든 부위·장비 전설까지 드롭 가능!)
    const rarityTable = isHR
      ? isElite
        ? [["epic", 52], ["legendary", 48]]
        : [["rare", 44], ["epic", 38], ["legendary", 18]]
      : isElite
      ? [["rare", 48], ["epic", 39], ["legendary", 13]]
      : [["poor", 10], ["common", 38], ["uncommon", 28], ["rare", 18], ["epic", 5], ["legendary", 1]];

    const totalW = rarityTable.reduce((s, [, w]) => s + w, 0);
    let roll = Math.random() * totalW;
    let rolledRarity = rarityTable[0][0];
    for (const [rarKey, weight] of rarityTable) {
      roll -= weight;
      if (roll <= 0) {
        rolledRarity = rarKey;
        break;
      }
    }

    // 2) 전 57종 장비 모두 6등급(poor~legendary) 완비 -> 추첨된 등급 풀에서 부위 균등 추첨
    const allNonBasic = data.items.filter((i) => !i.freeBasic);
    const tierPool = allNonBasic.filter((i) => i.rarity === rolledRarity);
    const baseTierPool = tierPool.length > 0 ? tierPool : allNonBasic;
    const classEquip = classId
      ? baseTierPool.filter((i) => canClassEquipItem(i, classId))
      : [];
    const sourcePool = classEquip.length > 0 && Math.random() < 0.78 ? classEquip : baseTierPool;

    const slotsPresent = [...new Set(sourcePool.map((i) => i.slot))];
    const pickedSlot = slotsPresent[Math.floor(Math.random() * slotsPresent.length)];
    const slotItems = sourcePool.filter((i) => i.slot === pickedSlot);
    const chosen = slotItems[Math.floor(Math.random() * slotItems.length)] || sourcePool[0];
    const inst = rollEquipmentInstance(chosen, rolledRarity);

    return {
      kind: "equipment",
      instId: inst.instId,
      id: chosen.id,
      name: chosen.name,
      icon: getSlotIcon(chosen.slot),
      slot: chosen.slot,
      twoHanded: Boolean(chosen.twoHanded),
      canOffhand: Boolean(chosen.canOffhand),
      allowedClasses: Array.isArray(chosen.allowedClasses) ? [...chosen.allowedClasses] : null,
      visualArchetype: chosen.visualArchetype || null,
      modularMaterial: chosen.modularMaterial || null,
      modularCape: chosen.modularCape || null,
      modularWeapon: chosen.modularWeapon || null,
      modularIcon: chosen.modularIcon || null,
      armorPen: chosen.armorPen || 0,
      rarity: inst.rarity,
      affixes: inst.affixes,
      maxStack: 1,
      qty: 1,
      w: chosen.w,
      h: chosen.h,
      weight: chosen.weight,
      value: getScaledItemValue(chosen, inst.rarity),
      safeAllowed: false,
      desc: chosen.desc
    };
  }

  // 보물 & 등급별 소모품 드롭 (v1.09)
  const nonConsumables = data.treasures.filter((t) => t.type !== "consumable");
  const consumables = data.treasures.filter((t) => t.type === "consumable");
  let t = null;
  if (consumables.length > 0 && Math.random() < 0.42) {
    const cr = Math.random();
    let cRar = "common";
    if (isHR || isElite) {
      cRar = cr < 0.14 ? "legendary" : cr < 0.44 ? "epic" : cr < 0.80 ? "rare" : "uncommon";
    } else if (floor >= 2) {
      cRar = cr < 0.05 ? "legendary" : cr < 0.22 ? "epic" : cr < 0.58 ? "rare" : cr < 0.88 ? "uncommon" : "common";
    } else {
      cRar = cr < 0.02 ? "epic" : cr < 0.16 ? "rare" : cr < 0.52 ? "uncommon" : "common";
    }
    const cPool = consumables.filter((c) => c.rarity === cRar);
    const pickFrom = cPool.length > 0 ? cPool : consumables;
    t = pickFrom[Math.floor(Math.random() * pickFrom.length)];
  } else {
    const tPool = isHR
      ? nonConsumables.filter((x) => ["rare", "epic", "legendary"].includes(x.rarity))
      : nonConsumables;
    const source = tPool.length > 0 ? tPool : data.treasures;
    t = source[Math.floor(Math.random() * source.length)];
  }
  return {
    kind: "treasure",
    id: t.id,
    name: t.name,
    icon: t.icon,
    rarity: t.rarity || "common",
    maxStack: t.maxStack || (t.type === "consumable" ? 3 : 1),
    qty: 1,
    w: t.w,
    h: t.h,
    weight: t.weight,
    value: t.value,
    safeAllowed: t.safeAllowed,
    type: t.type,
    consumableSlot: t.consumableSlot || null,
    healAmount: t.healAmount || 0,
    torchAmount: t.torchAmount || 0,
    desc: t.desc
  };
}

export function settleExtraction(profile, run, data = null) {
  ensureHideoutFields(profile);
  const perkGoldBonus = (run.perks.includes("ks_hunter_20_bounty_hunt") ? 0.2 : 0) + (((run.perkBonuses && run.perkBonuses.goldBonusPct) || 0) / 100);
  const hideoutGoldBonus = (run.hideoutBonuses && run.hideoutBonuses.goldBonusRate) || 0;
  const equipGoldBonus = ((run.equipStats && run.equipStats.goldBonus) || 0) / 100;
  const modeGoldMult = (run.modeDef && run.modeDef.goldMult) || 1.0;
  const goldBonusRate = (1.0 + perkGoldBonus + hideoutGoldBonus + equipGoldBonus) * modeGoldMult;

  let totalGold = Math.round(run.goldEarned * modeGoldMult);
  const extractedEquip = [];
  const extractedMatCounts = {};

  const allLoot = [...run.bagGrid.items, ...run.safeGrid.items];
  allLoot.forEach((item) => {
    const qty = Math.max(1, item.qty || 1);
    if (item.kind === "equipment") {
      if (!item.freeBasic) {
        pushItemToFirstAvailableStash(profile, {
          instId: item.instId || `ext_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          id: item.id,
          rarity: item.rarity || "common",
          affixes: Array.isArray(item.affixes) ? item.affixes : []
        }, data);
      }
      extractedEquip.push(item.name);
    } else if (item.kind === "material") {
      profile.materials[item.id] = (profile.materials[item.id] || 0) + qty;
      extractedMatCounts[item.name] = (extractedMatCounts[item.name] || 0) + qty;
    } else if (item.type === "consumable") {
      pushItemToFirstAvailableStash(profile, {
        kind: "treasure",
        id: item.id,
        rarity: item.rarity || "common",
        qty
      }, data);
      extractedEquip.push(`${item.name} ×${qty}`);
    } else {
      totalGold += Math.round((item.value || 0) * qty * goldBonusRate);
    }
  });

  profile.gold += totalGold;
  profile.runsCleared += 1;

  const extractedMaterials = Object.entries(extractedMatCounts).map(
    ([name, count]) => `${name} ×${count}`
  );
  return { totalGold, extractedEquip, extractedMaterials };
}

export function settleDeath(profile, run, data) {
  ensureHideoutFields(profile);
  let savedGold = 0;
  const savedMatCounts = {};

  run.safeGrid.items.forEach((item) => {
    const qty = Math.max(1, item.qty || 1);
    if (item.kind === "material") {
      profile.materials[item.id] = (profile.materials[item.id] || 0) + qty;
      savedMatCounts[item.name] = (savedMatCounts[item.name] || 0) + qty;
    } else if (item.type === "consumable") {
      pushItemToFirstAvailableStash(profile, {
        kind: "treasure",
        id: item.id,
        rarity: item.rarity || "common",
        qty
      }, data);
    } else {
      savedGold += (item.value || 0) * qty;
    }
  });
  profile.gold += savedGold;

  const cls = data.classMap[profile.classId] || data.classes[0];
  const lostGear = [];

  // 1) 착용 중인 모든 유료(비-기본) 장비 소실 처리
  EQUIP_SLOT_KEYS.forEach((slot) => {
    const entry = profile.equipped[slot];
    if (!entry) return;
    const itemId = typeof entry === "string" ? entry : entry.id;
    const eq = data.itemMap[itemId];
    if (eq && !eq.freeBasic) {
      lostGear.push(eq.name);
      profile.equipped[slot] = null;
    }
  });

  // 2) 사망 후 항상 직업 기본 장비(무기 + 보조 방패/단검 + 방어구)가 빠짐없이 착용되도록 보장
  const starterMap = {
    weapon: cls.starter && cls.starter.weapon,
    offhand: cls.starter && cls.starter.offhand,
    chest: cls.starter && (cls.starter.chest || cls.starter.armor)
  };
  if (starterMap.weapon && data.itemMap[starterMap.weapon] && !profile.equipped.weapon) {
    profile.equipped.weapon = rollEquipmentInstance(data.itemMap[starterMap.weapon]);
  }
  const curMain = profile.equipped.weapon
    ? data.itemMap[typeof profile.equipped.weapon === "string" ? profile.equipped.weapon : profile.equipped.weapon.id]
    : null;
  if (starterMap.offhand && data.itemMap[starterMap.offhand] && !profile.equipped.offhand && !(curMain && curMain.twoHanded)) {
    profile.equipped.offhand = rollEquipmentInstance(data.itemMap[starterMap.offhand]);
  }
  if (starterMap.chest && data.itemMap[starterMap.chest] && !profile.equipped.chest) {
    profile.equipped.chest = rollEquipmentInstance(data.itemMap[starterMap.chest]);
  }
  if (profile.belt) {
    if (profile.belt.belt_potion) profile.belt.belt_potion = null;
    if (profile.belt.belt_oil) profile.belt.belt_oil = null;
  }
  profile.activeWeaponSet = 1;

  profile.runsFailed += 1;
  const savedMaterials = Object.entries(savedMatCounts).map(
    ([name, count]) => `${name} ×${count}`
  );
  return { savedGold, savedMaterials, lostGear };
}

export function pushRunLog(run, message) {
  if (!run || !message) return;
  run.lastEventText = message;
  if (!Array.isArray(run.eventLog)) run.eventLog = [];
  run.eventLog.unshift(message);
  if (run.eventLog.length > 12) run.eventLog.pop();
}

/**
 * 등급별 전리품 수색(감정) 소요 시간 (ms)
 */
export const LOOT_REVEAL_DURATION_MS = {
  poor: 360,
  common: 620,
  uncommon: 980,
  rare: 1450,
  epic: 1950,
  legendary: 2650
};

export function getLootRevealDurationMs(rarity = "common") {
  return LOOT_REVEAL_DURATION_MS[rarity] || 620;
}

let lootEntrySeq = 1;
export function wrapLootEntry(rawItem) {
  if (!rawItem) return null;
  const rar = rawItem.rarity || "common";
  return {
    ...rawItem,
    lootUid: rawItem.lootUid || `lt_${Date.now().toString(36)}_${lootEntrySeq++}`,
    revealed: Boolean(rawItem.revealed),
    revealMs: getLootRevealDurationMs(rar)
  };
}

export function rollCombatLootBundle({ data, enemyDefs = [], floor = 1, classId = null, mode = "normal" }) {
  const defs = Array.isArray(enemyDefs) && enemyDefs.length ? enemyDefs : [];
  const hasElite = defs.some((d) => d && (d.isElite || d.isBoss));
  const hasBoss = defs.some((d) => d && d.isBoss);
  const packSize = Math.max(1, defs.length);

  const rawItems = [];
  const mainRolls = Math.min(4, packSize + (hasBoss ? 1 : 0));
  for (let i = 0; i < mainRolls; i++) {
    const isHighRoll = hasElite && i === 0;
    rawItems.push(rollLootDrop(data, isHighRoll, classId, mode, floor));
  }
  rawItems.push(rollMaterialDrop(data, floor, hasElite, mode));
  if (packSize >= 3 || hasElite) {
    rawItems.push(rollMaterialDrop(data, floor, hasBoss || floor >= 2, mode));
  }
  return rawItems.map(wrapLootEntry).filter(Boolean);
}

export function rollTreasureChestLootBundle({ data, floor = 1, classId = null, mode = "normal" }) {
  const rawItems = [
    rollLootDrop(data, true, classId, mode, floor),
    rollLootDrop(data, false, classId, mode, floor),
    rollMaterialDrop(data, floor, floor >= 2, mode)
  ];
  if (mode === "highroller" || Math.random() < 0.45) {
    rawItems.push(rollLootDrop(data, false, classId, mode, floor));
  }
  return rawItems.map(wrapLootEntry).filter(Boolean);
}

const CONSUMABLE_RARITY_RANK = {
  poor: 0,
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5
};

/**
 * 3번 벨트(물약·횃불 기름) 소진 시 던전 인벤토리(가방 우선 → 안전보관함)에서 자동 보충 (v1.19)
 * 우선순위: ① 방금 쓴 동일 아이템 → ② 동일 등급 → ③ 가장 높은 등급 → ④ 가방 우선(안전함 보존)
 */
export function autoRefillBeltSlotFromRun(run, beltSlotKey, data = null, preferredId = null) {
  if (!run || !run.belt || (beltSlotKey !== "belt_potion" && beltSlotKey !== "belt_oil")) {
    return null;
  }
  const existing = run.belt[beltSlotKey];
  if (existing && existing.id && (existing.qty || 0) > 0) {
    return null;
  }

  const grids = [
    { zone: "bag", grid: run.bagGrid },
    { zone: "safe", grid: run.safeGrid }
  ].filter((g) => g.grid && Array.isArray(g.grid.items));

  const tMap = (data && data.treasureMap) || {};
  const prefDef = preferredId ? tMap[preferredId] : null;
  const prefRarity = prefDef ? prefDef.rarity : null;

  const candidates = [];
  for (const { zone, grid } of grids) {
    for (const it of grid.items) {
      if (!it || (it.qty || 1) <= 0) continue;
      if (getConsumableBeltSlot(it) !== beltSlotKey) continue;
      candidates.push({ zone, grid, item: it });
    }
  }
  if (candidates.length === 0) return null;

  const scoreOf = (cand) => {
    const it = cand.item;
    const def = tMap[it.id] || it;
    const rar = def.rarity || it.rarity || "common";
    const exactMatch = preferredId && it.id === preferredId ? 1000 : 0;
    const sameRar = prefRarity && rar === prefRarity ? 200 : 0;
    const rarRank = (CONSUMABLE_RARITY_RANK[rar] ?? 1) * 20;
    const bagPref = cand.zone === "bag" ? 5 : 0;
    return exactMatch + sameRar + rarRank + bagPref;
  };

  candidates.sort((a, b) => scoreOf(b) - scoreOf(a));
  const picked = candidates[0];
  const chosenId = picked.item.id;
  const chosenDef = tMap[chosenId] || picked.item;
  const maxStack = Math.max(1, Math.min(3, chosenDef.maxStack || picked.item.maxStack || 3));

  let movedQty = 0;
  let touchedBag = false;

  const takeFromEntry = (entry) => {
    if (movedQty >= maxStack) return;
    const avail = Math.max(1, entry.item.qty || 1);
    const take = Math.min(maxStack - movedQty, avail);
    if (take <= 0) return;
    if (take >= avail) {
      removeItemFromGrid(entry.grid, entry.item.uid);
    } else {
      entry.item.qty = avail - take;
    }
    movedQty += take;
    if (entry.zone === "bag") touchedBag = true;
  };

  // 선택한 스택에서 먼저 장착하고, 3개 미만이면 동일 아이템 추가 스택으로 마저 보충
  takeFromEntry(picked);
  if (movedQty < maxStack) {
    for (const { zone, grid } of grids) {
      const sameStacks = grid.items.filter((it) => it && it.id === chosenId && (it.qty || 1) > 0);
      for (const stItem of sameStacks) {
        takeFromEntry({ zone, grid, item: stItem });
        if (movedQty >= maxStack) break;
      }
      if (movedQty >= maxStack) break;
    }
  }

  if (movedQty <= 0) return null;

  run.belt[beltSlotKey] = { id: chosenId, qty: movedQty };
  if (touchedBag) {
    updateBurdenCards(run);
  }
  return {
    id: chosenId,
    name: chosenDef.name || picked.item.name || "소모품",
    rarity: chosenDef.rarity || picked.item.rarity || "common",
    qty: movedQty,
    fromZone: picked.zone
  };
}

export function addCardToRunDeck(run, cardId, upgraded = false) {
  if (!run || !cardId) return null;
  const entries = ensureRunDeckCards(run);
  const entry = createRunDeckEntry(cardId, upgraded);
  entries.push(entry);
  syncRunDeckIds(run);
  return entry;
}

export function removeCardFromRunDeck(run, index) {
  if (!run) return null;
  const entries = ensureRunDeckCards(run);
  if (index < 0 || index >= entries.length) return null;
  const [removed] = entries.splice(index, 1);
  syncRunDeckIds(run);
  return removed;
}

/**
 * 이번 던전 탐험(run) 덱의 카드 인스턴스 1장만 강화 (원본 profile / cardMap 절대 불변)
 */
export function upgradeRunDeckCard(run, target, data) {
  if (!run || !data || !data.cardMap) return null;
  if (target === "signature") {
    if (!run.signatureCardId || run.signatureCardUpgraded) return null;
    const def = data.cardMap[run.signatureCardId];
    if (!canUpgradeCardDef(def)) return null;
    run.signatureCardUpgraded = true;
    return resolveCardObject(def, true);
  }
  const idx = Number(target);
  const entries = ensureRunDeckCards(run);
  if (!Number.isInteger(idx) || idx < 0 || idx >= entries.length) return null;
  const entry = entries[idx];
  if (!entry || entry.upgraded) return null;
  const def = data.cardMap[entry.id];
  if (!canUpgradeCardDef(def)) return null;
  entry.upgraded = true;
  return resolveCardObject(def, true);
}
