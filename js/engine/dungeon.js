import { buildEquipmentDeckIds, calcBaseMaxHp, hasShieldEquipped } from "../state.js";
import { createGrid, getGridStats } from "./gridInventory.js";
import { generateFloorMap } from "./mapGenerator.js";

export function createDungeonRun(profile, data) {
  const maxHp = calcBaseMaxHp(profile, data);
  const packBonus = profile.selectedPerks.includes("perk_pack_mule") ? 4 : 0;

  return {
    classId: profile.classId,
    floor: 1,
    hp: maxHp,
    maxHp,
    torch: 100,
    goldEarned: 0,
    bagGrid: createGrid(5, 4),
    safeGrid: createGrid(2, 2),
    selectedInv: null, // { zone: "bag" | "safe", uid }
    maxWeight: 10 + packBonus,
    burdenCards: 0,
    deckIds: buildEquipmentDeckIds(profile, data),
    skills: [...profile.selectedSkills],
    perks: [...profile.selectedPerks],
    hasShield: hasShieldEquipped(profile, data),
    inscriptions: [],
    map: generateFloorMap(1, data)
  };
}

export function descendToNextFloor(run, data) {
  run.floor += 1;
  run.map = generateFloorMap(run.floor, data);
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

export function rollLootDrop(data, isElite = false) {
  if (isElite || Math.random() < 0.34) {
    const equipPool = data.items.filter((i) => !i.freeBasic);
    const chosen = equipPool[Math.floor(Math.random() * equipPool.length)];
    return {
      kind: "equipment",
      id: chosen.id,
      name: chosen.name,
      icon: "🛡️",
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
  const goldBonusRate = run.perks.includes("perk_pack_mule") ? 1.2 : 1.0;
  let totalGold = run.goldEarned;
  const extractedEquip = [];

  const allLoot = [...run.bagGrid.items, ...run.safeGrid.items];
  allLoot.forEach((item) => {
    if (item.kind === "equipment") {
      profile.stash.push(item.id);
      extractedEquip.push(item.name);
    } else {
      totalGold += Math.round((item.value || 0) * goldBonusRate);
    }
  });

  profile.gold += totalGold;
  profile.runsCleared += 1;
  return { totalGold, extractedEquip };
}

export function settleDeath(profile, run, data) {
  let savedGold = 0;
  run.safeGrid.items.forEach((item) => {
    savedGold += item.value || 0;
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
  return { savedGold, lostGear };
}
