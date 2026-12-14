import { getRarityInfo, normalizeRarity } from "./rarity.js";

/**
 * 13개 장비 슬롯 정의 (다크 판타지 인체 대칭 배치 + 1/2번 무기 세트)
 * - 1번 무기 세트: weapon, offhand (양손무기 착용 시 2칸 점유)
 * - 2번 무기 세트: weapon2, offhand2 (양손무기 착용 시 2칸 점유)
 * - 방어구 5부위: head, chest, legs, hands, feet
 * - 장신구 4부위: neck, cloak, ring(좌), ring2(우)
 */
export const EQUIP_SLOT_DEFS = [
  { key: "weapon",   label: "1번 주무기",   icon: "⚔️", group: "set1", baseSlot: "weapon", setNum: 1 },
  { key: "offhand",  label: "1번 보조무기", icon: "🛡️", group: "set1", baseSlot: "offhand", setNum: 1 },
  { key: "weapon2",  label: "2번 주무기",   icon: "⚔️", group: "set2", baseSlot: "weapon", setNum: 2 },
  { key: "offhand2", label: "2번 보조무기", icon: "🛡️", group: "set2", baseSlot: "offhand", setNum: 2 },
  { key: "head",     label: "머리",         icon: "🪖", group: "armor", baseSlot: "head" },
  { key: "neck",     label: "목걸이",       icon: "📿", group: "accessory", baseSlot: "neck" },
  { key: "chest",    label: "가슴",         icon: "🥋", group: "armor", baseSlot: "chest" },
  { key: "cloak",    label: "망토",         icon: "🧥", group: "accessory", baseSlot: "cloak" },
  { key: "hands",    label: "장갑",         icon: "🧤", group: "armor", baseSlot: "hands" },
  { key: "ring",     label: "반지 1",       icon: "💍", group: "accessory", baseSlot: "ring" },
  { key: "ring2",    label: "반지 2",       icon: "💍", group: "accessory", baseSlot: "ring" },
  { key: "legs",     label: "다리",         icon: "🦵", group: "armor", baseSlot: "legs" },
  { key: "feet",     label: "신발",         icon: "👢", group: "armor", baseSlot: "feet" }
];

export const EQUIP_SLOT_KEYS = EQUIP_SLOT_DEFS.map((s) => s.key);
export const ARMOR_ACC_SLOT_KEYS = ["head", "neck", "chest", "cloak", "hands", "ring", "ring2", "legs", "feet"];

export function getWeaponSetKeys(setNum = 1) {
  return setNum === 2
    ? { mainKey: "weapon2", offKey: "offhand2" }
    : { mainKey: "weapon", offKey: "offhand" };
}

export function getSlotSetNum(slotKey) {
  if (slotKey === "weapon" || slotKey === "offhand") return 1;
  if (slotKey === "weapon2" || slotKey === "offhand2") return 2;
  return 0;
}

export function canEquipItemToSlot(item, targetSlotKey) {
  if (!item || item.kind !== "equipment") return false;
  const itemSlot = normalizeSlotKey(item.slot);
  if (itemSlot === "weapon") {
    if (targetSlotKey === "weapon" || targetSlotKey === "weapon2") return true;
    // 양손무기는 보조칸에 올려도 해당 세트의 양손 장착으로 자연스럽게 처리
    if (item.twoHanded && (targetSlotKey === "offhand" || targetSlotKey === "offhand2")) return true;
    return false;
  }
  if (itemSlot === "offhand") {
    return targetSlotKey === "offhand" || targetSlotKey === "offhand2";
  }
  if (itemSlot === "ring") {
    return targetSlotKey === "ring" || targetSlotKey === "ring2";
  }
  return itemSlot === targetSlotKey;
}

export const DUNGEON_MODES = {
  normal: {
    id: "normal",
    name: "일반 던전",
    icon: "🕯️",
    maxRarityRank: 3, // 희귀(파랑)까지 장착 가능
    maxGearScore: 120,
    minGearScore: 0,
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    goldMult: 1.0,
    torchMult: 1.0,
    desc: "희귀(파랑) 이하 · 장비 점수 120 GS 이하 입장. 던전 안에서 주운 영웅/전설은 실시간 장착 가능!"
  },
  highroller: {
    id: "highroller",
    name: "하이롤러",
    icon: "🩸",
    maxRarityRank: 5,
    maxGearScore: 9999,
    minGearScore: 60,
    enemyHpMult: 1.45,
    enemyDmgMult: 1.3,
    goldMult: 1.7,
    torchMult: 1.2,
    desc: "장비 점수 60 GS 이상 · 등급 무제한! 적이 강해지지만 영웅·전설 드롭과 골드 1.7배 보상."
  }
};

export const STAT_LABELS = {
  maxHp:         { label: "최대 체력",       icon: "❤️", suffix: "" },
  attackPower:   { label: "공격 위력",       icon: "⚔️", suffix: "" },
  blockPower:    { label: "방어 숙련",       icon: "🛡️", suffix: "" },
  startBlock:    { label: "전투 시작 방어",  icon: "🏰", suffix: "" },
  bonusWeight:   { label: "가방 허용 무게",  icon: "📦", suffix: "" },
  torchSave:     { label: "횃불 절약",       icon: "🔥", suffix: "%" },
  goldBonus:     { label: "보물 정산 골드",  icon: "💰", suffix: "%" },
  firstTurnDraw: { label: "1턴 추가 드로우", icon: "🃏", suffix: "" }
};

const AFFIX_POOL = [
  { stat: "maxHp",         min: 2, max: 4, scaleByRank: true },
  { stat: "attackPower",   min: 1, max: 1, scaleByRank: false, highBonus: 1 },
  { stat: "blockPower",    min: 1, max: 1, scaleByRank: false, highBonus: 1 },
  { stat: "startBlock",    min: 2, max: 3, scaleByRank: true },
  { stat: "bonusWeight",   min: 1, max: 2, scaleByRank: false, highBonus: 1 },
  { stat: "torchSave",     min: 4, max: 7, scaleByRank: false, highBonus: 4 },
  { stat: "goldBonus",     min: 5, max: 8, scaleByRank: true },
  { stat: "firstTurnDraw", min: 1, max: 1, scaleByRank: false, minRank: 4 }
];

export function makeInstId() {
  return `eq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeSlotKey(slot) {
  return slot === "armor" ? "chest" : slot;
}

export function getSlotIcon(slot) {
  const norm = normalizeSlotKey(slot);
  const found = EQUIP_SLOT_DEFS.find((s) => s.key === norm || s.baseSlot === norm);
  return found ? found.icon : "🛡️";
}

export function getSlotLabel(slot) {
  const norm = normalizeSlotKey(slot);
  const found = EQUIP_SLOT_DEFS.find((s) => s.key === norm || s.baseSlot === norm);
  return found ? found.label : "장비";
}

export function rollRandomAffixes(rarity) {
  const info = getRarityInfo(rarity);
  const count = info.affixCount || 0;
  if (count <= 0) return [];

  const eligible = AFFIX_POOL.filter((a) => !a.minRank || info.rank >= a.minRank);
  const shuffled = [...eligible].sort(() => Math.random() - 0.5);
  const picked = shuffled.slice(0, Math.min(count, shuffled.length));

  return picked.map((tpl) => {
    let val = tpl.min + Math.floor(Math.random() * (tpl.max - tpl.min + 1));
    if (tpl.scaleByRank) {
      val += Math.max(0, info.rank - 2) * (tpl.stat === "maxHp" ? 2 : tpl.stat === "goldBonus" ? 4 : 1);
    } else if (tpl.highBonus && info.rank >= 4 && Math.random() < 0.65) {
      val += tpl.highBonus;
    }
    return { stat: tpl.stat, value: val };
  });
}

export function rollEquipmentInstance(itemDef, rarityOverride = null) {
  if (!itemDef) return null;
  const rarity = normalizeRarity(rarityOverride || itemDef.rarity);
  const affixes = itemDef.freeBasic ? [] : rollRandomAffixes(rarity);
  return {
    instId: makeInstId(),
    id: itemDef.id,
    rarity,
    affixes
  };
}

export function normalizeEquipInstance(entry, data) {
  if (!entry) return null;
  if (typeof entry === "string") {
    const def = data && data.itemMap ? data.itemMap[entry] : null;
    if (!def) return null;
    return rollEquipmentInstance(def, def.rarity);
  }
  if (typeof entry === "object" && entry.id) {
    const def = data && data.itemMap ? data.itemMap[entry.id] : null;
    if (!def) return null;
    return {
      instId: entry.instId || makeInstId(),
      id: def.id,
      rarity: normalizeRarity(entry.rarity || def.rarity),
      affixes: Array.isArray(entry.affixes)
        ? entry.affixes
        : def.freeBasic
        ? []
        : rollRandomAffixes(entry.rarity || def.rarity)
    };
  }
  return null;
}

export function getBaseFixedStats(itemDef) {
  const s = {
    maxHp: itemDef.bonusHp || 0,
    attackPower: 0,
    blockPower: 0,
    startBlock: 0,
    bonusWeight: 0,
    torchSave: 0,
    goldBonus: 0,
    firstTurnDraw: 0
  };
  if (itemDef.baseStats && typeof itemDef.baseStats === "object") {
    Object.entries(itemDef.baseStats).forEach(([k, v]) => {
      if (k in s) s[k] += Number(v) || 0;
    });
  }
  return s;
}

export function getInstanceGearScore(entry, data) {
  const inst = typeof entry === "string" ? { id: entry } : entry;
  if (!inst || !inst.id) return 0;
  const def = data && data.itemMap ? data.itemMap[inst.id] : null;
  if (!def || def.freeBasic) return 0;
  const info = getRarityInfo(inst.rarity || def.rarity);
  return info.gearScore || 0;
}

export function formatStatEntries(statsObj) {
  const list = [];
  Object.entries(STAT_LABELS).forEach(([k, meta]) => {
    const val = statsObj[k] || 0;
    if (val > 0) {
      list.push(`${meta.icon} ${meta.label} +${val}${meta.suffix}`);
    }
  });
  return list;
}

export function formatAffixList(affixes = []) {
  return (affixes || []).map((af) => {
    const meta = STAT_LABELS[af.stat];
    if (!meta) return "";
    return `${meta.icon} ${meta.label} +${af.value}${meta.suffix}`;
  }).filter(Boolean);
}

/**
 * 캐릭터의 장착 장비 합산 능력치 + 장비 점수(GS) 계산
 * - 전투/탐험 능력치: 방어구/장신구 전체 + 현재 활성 무기 세트(1 또는 2)
 * - 장비 점수(GS) 및 최고 등급: 1번·2번 무기 세트 포함 전체 착용 장비 합산 (일반 던전 우회 방지)
 */
export function calcProfileEquipmentStats(profile, data) {
  const totals = {
    maxHp: 0,
    attackPower: 0,
    blockPower: 0,
    startBlock: 0,
    bonusWeight: 0,
    torchSave: 0,
    goldBonus: 0,
    firstTurnDraw: 0,
    gearScore: 0,
    highestRarityRank: 1,
    equippedCount: 0
  };

  if (!profile || !profile.equipped || !data || !data.itemMap) return totals;

  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const { mainKey, offKey } = getWeaponSetKeys(activeSet);
  const activeStatSlots = new Set([...ARMOR_ACC_SLOT_KEYS, mainKey, offKey]);

  EQUIP_SLOT_KEYS.forEach((slotKey) => {
    const entry = profile.equipped[slotKey];
    if (!entry) return;
    const itemId = typeof entry === "string" ? entry : entry.id;
    const def = data.itemMap[itemId];
    if (!def) return;

    totals.equippedCount += 1;
    const rarId = normalizeRarity((typeof entry === "object" && entry.rarity) || def.rarity);
    const rarInfo = getRarityInfo(rarId);

    // 장비 점수와 최고 등급은 1·2번 세트 전체 반영
    if (!def.freeBasic) {
      totals.gearScore += rarInfo.gearScore;
      totals.highestRarityRank = Math.max(totals.highestRarityRank, rarInfo.rank);
    }

    // 실제 스탯은 방어구·장신구 + 현재 활성 무기 세트만 적용
    if (!activeStatSlots.has(slotKey)) return;

    const fixed = getBaseFixedStats(def);
    Object.keys(STAT_LABELS).forEach((k) => {
      totals[k] += fixed[k] || 0;
    });

    const affixes = typeof entry === "object" && Array.isArray(entry.affixes) ? entry.affixes : [];
    affixes.forEach((af) => {
      if (af && af.stat in totals) {
        totals[af.stat] += Number(af.value) || 0;
      }
    });
  });

  totals.torchSave = Math.min(40, totals.torchSave);
  return totals;
}

export function checkDungeonEntry(profile, data, modeId = "normal") {
  const mode = DUNGEON_MODES[modeId] || DUNGEON_MODES.normal;
  const stats = calcProfileEquipmentStats(profile, data);

  if (modeId === "normal") {
    const bagHighEquip = (profile.lobbyBag || []).find((entry) => {
      if (!entry || entry.kind !== "equipment") return false;
      const def = data && data.itemMap ? data.itemMap[entry.id] : null;
      if (!def || def.freeBasic) return false;
      return getRarityInfo(entry.rarity || def.rarity).rank > mode.maxRarityRank;
    });
    if (stats.highestRarityRank > mode.maxRarityRank || bagHighEquip) {
      return {
        ok: false,
        stats,
        reason: "일반 던전은 희귀(파랑) 이하 장비만 지참·착용할 수 있습니다. (영웅/전설 창고 보관 또는 하이롤러 선택)"
      };
    }
    if (stats.gearScore > mode.maxGearScore) {
      return {
        ok: false,
        stats,
        reason: `일반 던전 장비 점수 상한(${mode.maxGearScore} GS) 초과! (현재 ${stats.gearScore} GS)`
      };
    }
    return { ok: true, stats, reason: "" };
  }

  if (stats.gearScore < mode.minGearScore) {
    return {
      ok: false,
      stats,
      reason: `하이롤러는 최소 ${mode.minGearScore} GS 이상 필요합니다. (현재 ${stats.gearScore} GS)`
    };
  }
  return { ok: true, stats, reason: "" };
}
