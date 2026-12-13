import { buildEquipmentDeckIds, calcBaseMaxHp, hasShieldEquipped } from "../state.js";

export function createDungeonRun(profile, data) {
  const maxHp = calcBaseMaxHp(profile, data);
  const packBonus = profile.selectedPerks.includes("perk_pack_mule") ? 4 : 0;
  const run = {
    floor: 1,
    roomStep: 1,
    maxRoomsPerFloor: 4,
    hp: maxHp,
    maxHp,
    torch: 100,
    goldEarned: 0,
    bag: [],
    safePouch: [],
    safeCapacity: 2,
    maxWeight: 10 + packBonus,
    burdenCards: 0,
    deckIds: buildEquipmentDeckIds(profile, data),
    skills: [...profile.selectedSkills],
    perks: [...profile.selectedPerks],
    hasShield: hasShieldEquipped(profile, data),
    inscriptions: [],
    roomChoices: []
  };
  refreshRoomChoices(run, data);
  return run;
}

export function calcBagWeight(run) {
  return run.bag.reduce((sum, it) => sum + (it.weight || 1), 0);
}

export function updateBurdenCards(run) {
  const over = Math.max(0, calcBagWeight(run) - run.maxWeight);
  run.burdenCards = Math.ceil(over / 2);
}

export function consumeTorchOnMove(run) {
  const cost = run.perks.includes("perk_torch_bearer") ? 7 : 14;
  run.torch = Math.max(0, run.torch - cost);
}

export function refreshRoomChoices(run, data) {
  const floorDef = data.floors[run.floor - 1];

  if (run.roomStep >= run.maxRoomsPerFloor) {
    const choices = [
      {
        type: "portal",
        title: "파란 탈출 포털",
        icon: "🌀",
        desc: "획득한 모든 장비·전리품·골드를 가지고 은신처로 안전 귀환합니다."
      },
      {
        type: "elite",
        enemyId: floorDef.elite,
        title: run.floor === 3 ? "혈월의 보스전" : "강적 / 라이벌 방",
        icon: run.floor === 3 ? "👑" : "💀",
        desc: "강력한 적을 처치하고 희귀 장비와 대량의 골드를 노립니다."
      }
    ];
    if (run.floor < 3) {
      choices.push({
        type: "stairs",
        title: `붉은 계단 (${run.floor + 1}층 하강)`,
        icon: "🩸",
        desc: "더 위험한 심층으로 내려갑니다. 보상 증가, 사망 시 전량 소실!"
      });
    }
    run.roomChoices = choices;
    return;
  }

  const randEnemy = floorDef.enemies[Math.floor(Math.random() * floorDef.enemies.length)];
  const pool = [
    {
      type: "combat",
      enemyId: randEnemy,
      title: "어두운 복도 (전투)",
      icon: "⚔️",
      desc: `${data.enemyUnits[randEnemy].name} 기척이 느껴집니다. 전투 승리 시 전리품 획득.`
    },
    {
      type: "altar",
      title: "고대 각인 제단",
      icon: "🔮",
      desc: "던전 한정 로그라이크 패시브(각인) 3개 중 1개를 선택합니다."
    },
    {
      type: "treasure",
      title: "잠긴 보물 상자",
      icon: "🧰",
      desc: "보석, 장비 또는 소비 아이템을 파밍합니다. (가방 무게 주의)"
    },
    {
      type: "campfire",
      title: "꺼져가는 모닥불",
      icon: "🔥",
      desc: "체력 +18 회복 및 횃불 +25% 재점화."
    }
  ];

  // 항상 전투 1개 + 무작위 유틸 방 2개 제시
  const combatRoom = pool[0];
  const others = pool.slice(1).sort(() => Math.random() - 0.5).slice(0, 2);
  run.roomChoices = [combatRoom, ...others];
}

export function rollLootDrop(run, data, isElite = false) {
  const roll = Math.random();
  if (isElite || roll < 0.32) {
    const equipPool = data.items.filter((i) => !i.freeBasic);
    const chosen = equipPool[Math.floor(Math.random() * equipPool.length)];
    return {
      kind: "equipment",
      id: chosen.id,
      name: chosen.name,
      icon: "🛡️",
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

  const allLoot = [...run.bag, ...run.safePouch];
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
  // 안전 보관함 물품만 정산, 장착 비기본 장비와 가방 전리품은 전량 소실
  let savedGold = 0;
  run.safePouch.forEach((item) => {
    savedGold += item.value || 0;
  });
  profile.gold += savedGold;

  // 장착 중인 유료 장비 소실 -> 무료 기본 장비로 자동 복구 (파산 방지)
  const slots = [
    ["weapon", "wpn_longsword_basic"],
    ["offhand", "off_shield_basic"],
    ["armor", "arm_chain_basic"]
  ];
  const lostGear = [];
  slots.forEach(([slot, fallbackId]) => {
    const eq = data.itemMap[profile.equipped[slot]];
    if (eq && !eq.freeBasic) {
      lostGear.push(eq.name);
      profile.equipped[slot] = fallbackId;
    }
  });

  profile.runsFailed += 1;
  return { savedGold, lostGear };
}
