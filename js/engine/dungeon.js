import { buildEquipmentDeckIds, calcBaseMaxHp, hasShieldEquipped, saveProfile } from "../state.js";
import { createGrid, addItemToGrid, getGridStats } from "./gridInventory.js";
import { generateFloorMap } from "./mapGenerator.js";
import { ensureHideoutFields, getHideoutBonuses } from "./hideout.js";

export function createDungeonRun(profile, data) {
  ensureHideoutFields(profile);
  const hideoutBonuses = getHideoutBonuses(profile, data);
  const maxHp = calcBaseMaxHp(profile, data);
  const packBonus = profile.selectedPerks.includes("perk_pack_mule") ? 4 : 0;

  const bagGrid = createGrid(5, 4);
  const safeGrid = createGrid(2, 2);

  // 연금 작업대 무료 보급품 + 하이드아웃 제작 보급품을 출정 가방에 자동 적재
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
  saveProfile(profile);

  for (let i = 0; i < totalPotions && potDef; i++) {
    addItemToGrid(bagGrid, { kind: "treasure", ...potDef });
  }
  for (let i = 0; i < totalOils && oilDef; i++) {
    addItemToGrid(bagGrid, { kind: "treasure", ...oilDef });
  }

  const run = {
    classId: profile.classId,
    characterName: profile.name,
    floor: 1,
    hp: maxHp,
    maxHp,
    torch: 100,
    goldEarned: 0,
    bagGrid,
    safeGrid,
    selectedInv: null, // { zone: "bag" | "safe", uid }
    maxWeight: 10 + packBonus + (hideoutBonuses.bonusWeight || 0),
    burdenCards: 0,
    deckIds: buildEquipmentDeckIds(profile, data),
    draftedCardIds: [],
    skills: [...profile.selectedSkills],
    perks: [...profile.selectedPerks],
    hasShield: hasShieldEquipped(profile, data),
    hideoutBonuses,
    inscriptions: [],
    lastEventText: "지하묘지 입구에 발을 디뎠습니다. 방향을 선택해 탐험을 시작하세요.",
    eventLog: ["지하묘지 입구에 발을 디뎠습니다. 횃불을 들고 이동 방향을 선택하세요."],
    map: generateFloorMap(1, data)
  };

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
  let cost = isClearedRoom ? 4 : 10;
  if (run.perks.includes("perk_torch_bearer")) cost = Math.ceil(cost / 2);
  run.torch = Math.max(0, run.torch - cost);
}

export function rollMaterialDrop(data, floor = 1, isElite = false) {
  const pool = [];
  (data.materials || []).forEach((m) => {
    if (m.id === "mat_abyss_shard") {
      if (isElite) pool.push(m, m, m);
      else if (floor >= 2) pool.push(m);
    } else if (m.id === "mat_ember_core") {
      pool.push(m);
      if (isElite || floor >= 2) pool.push(m);
    } else {
      pool.push(m, m);
    }
  });
  const chosen = pool[Math.floor(Math.random() * pool.length)] || data.materials[0];
  return {
    kind: "material",
    id: chosen.id,
    name: chosen.name,
    icon: chosen.icon,
    rarity: chosen.rarity,
    w: chosen.w,
    h: chosen.h,
    weight: chosen.weight,
    value: chosen.value,
    safeAllowed: Boolean(chosen.safeAllowed),
    desc: chosen.desc
  };
}

export function rollLootDrop(data, isElite = false, classId = null) {
  if (isElite || Math.random() < 0.34) {
    const allNonBasic = data.items.filter((i) => !i.freeBasic);
    const classEquip = classId ? allNonBasic.filter((i) => i.classId === classId) : [];
    const useClassPool = classEquip.length > 0 && Math.random() < 0.72;
    const equipPool = useClassPool ? classEquip : allNonBasic;
    const chosen = equipPool[Math.floor(Math.random() * equipPool.length)];
    return {
      kind: "equipment",
      id: chosen.id,
      name: chosen.name,
      icon: "🛡️",
      rarity: chosen.rarity,
      w: chosen.w,
      h: chosen.h,
      weight: chosen.weight,
      value: chosen.value,
      safeAllowed: false,
      desc: chosen.desc
    };
  }
  const t = data.treasures[Math.floor(Math.random() * data.treasures.length)];
  return {
    kind: "treasure",
    id: t.id,
    name: t.name,
    icon: t.icon,
    w: t.w,
    h: t.h,
    weight: t.weight,
    value: t.value,
    safeAllowed: t.safeAllowed,
    type: t.type,
    desc: t.desc
  };
}

export function settleExtraction(profile, run) {
  ensureHideoutFields(profile);
  const perkGoldBonus = run.perks.includes("perk_pack_mule") ? 0.2 : 0;
  const hideoutGoldBonus = (run.hideoutBonuses && run.hideoutBonuses.goldBonusRate) || 0;
  const goldBonusRate = 1.0 + perkGoldBonus + hideoutGoldBonus;

  let totalGold = run.goldEarned;
  const extractedEquip = [];
  const extractedMatCounts = {};

  const allLoot = [...run.bagGrid.items, ...run.safeGrid.items];
  allLoot.forEach((item) => {
    if (item.kind === "equipment") {
      profile.stash.push(item.id);
      extractedEquip.push(item.name);
    } else if (item.kind === "material") {
      profile.materials[item.id] = (profile.materials[item.id] || 0) + 1;
      extractedMatCounts[item.name] = (extractedMatCounts[item.name] || 0) + 1;
    } else {
      totalGold += Math.round((item.value || 0) * goldBonusRate);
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
    if (item.kind === "material") {
      profile.materials[item.id] = (profile.materials[item.id] || 0) + 1;
      savedMatCounts[item.name] = (savedMatCounts[item.name] || 0) + 1;
    } else {
      savedGold += item.value || 0;
    }
  });
  profile.gold += savedGold;

  const cls = data.classMap[profile.classId] || data.classes[0];
  const lostGear = [];
  ["weapon", "offhand", "armor"].forEach((slot) => {
    const eq = data.itemMap[profile.equipped[slot]];
    if (eq && !eq.freeBasic) {
      lostGear.push(eq.name);
      profile.equipped[slot] = cls.starter[slot];
    }
  });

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
