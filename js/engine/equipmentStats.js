import { getRarityInfo, normalizeRarity } from "./rarity.js";

/**
 * 13개 장비 슬롯 정의 (1/2번 무기 세트 + 방어구 5 + 장신구 4)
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

/**
 * OATH OF THE ABYSS 오리지널 6대 능력치 + 보조 유틸
 * - might       (완력): 3당 공격 카드(물리) 대미지 +1
 * - vigor       (강인): 2당 최대 체력 +1
 * - swift       (신속): 행동 속도 (높은 쪽이 전투 선공)
 * - spirit      (영력): 3당 스킬·마법 대미지 +1
 * - armorRating (갑주): 물리 피해 감소율 (50당 5%, 소수점 2자리 반올림, 최대 75%)
 * - wardRating  (항마): 스킬·마법 피해 감소율 (50당 5%, 소수점 2자리 반올림, 최대 75%)
 */
export const STAT_LABELS = {
  might:       { label: "완력", icon: "⚔️", suffix: "", desc: "완력 3당 물리 공격 카드 대미지 +1" },
  vigor:       { label: "강인", icon: "❤️", suffix: "", desc: "강인 2당 최대 체력 +1" },
  swift:       { label: "신속", icon: "⚡", suffix: "", desc: "행동 속도 · 상대보다 높거나 같으면 선공" },
  spirit:      { label: "영력", icon: "🔮", suffix: "", desc: "영력 3당 스킬·마법 대미지 +1" },
  armorRating: { label: "갑주", icon: "🛡️", suffix: "", desc: "물리 피해 % 감소 (50당 5%, 최대 75%)" },
  wardRating:  { label: "항마", icon: "✨", suffix: "", desc: "스킬·마법 피해 % 감소 (50당 5%, 최대 75%)" },
  bonusWeight: { label: "적재", icon: "📦", suffix: "", desc: "가방 허용 무게 증가" },
  goldBonus:   { label: "탐욕", icon: "💰", suffix: "%", desc: "탈출 시 보물 정산 골드 보너스" }
};

/**
 * 갑주(물리 방어) / 항마(마법 방어) 수치 -> 받는 피해 감소율(%) 변환
 * - 0 ~ 500 구간: 10당 1% (예: 50 -> 5.0%, 125 -> 12.5%, 500 -> 50.0%)
 * - 500 초과 구간: 소프트캡 적용 (초과분 20당 1%), 최대 75.0% 상한
 * - 소수점 2자리에서 반올림 반환
 */
export function calcReductionPct(rating = 0) {
  const r = Math.max(0, Number(rating) || 0);
  let pct;
  if (r <= 500) {
    pct = r * 0.1;
  } else {
    pct = 50 + (r - 500) * 0.05;
  }
  const capped = Math.min(75, pct);
  return Math.round(capped * 100) / 100;
}

export function applyDamageReduction(rawDamage, rating = 0) {
  const dmg = Math.max(0, Number(rawDamage) || 0);
  if (dmg <= 0) return { finalDamage: 0, reducedPct: 0, reducedAmount: 0 };
  const reducedPct = calcReductionPct(rating);
  if (reducedPct <= 0) return { finalDamage: dmg, reducedPct: 0, reducedAmount: 0 };
  const exact = dmg * (1 - reducedPct / 100);
  const finalDamage = Math.max(1, Math.round(exact));
  return {
    finalDamage,
    reducedPct,
    reducedAmount: Math.max(0, dmg - finalDamage)
  };
}

// 구버전 세이브 랜덤 옵션 마이그레이션 매핑
const LEGACY_STAT_MAP = {
  attackPower: { stat: "might", mult: 3 },
  maxHp: { stat: "vigor", mult: 2 },
  blockPower: { stat: "armorRating", mult: 20 },
  startBlock: { stat: "armorRating", mult: 10 },
  torchSave: { stat: "wardRating", mult: 5 },
  firstTurnDraw: { stat: "swift", mult: 3 }
};

// 희귀(1개) · 영웅(2개) · 전설(3개) 랜덤 추가 옵션 풀 (일반/초라한에는 절대 붙지 않음)
const AFFIX_POOL = [
  { stat: "might",       min: 1, max: 1, stepPerRank: 1 },
  { stat: "vigor",       min: 1, max: 1, stepPerRank: 1 },
  { stat: "swift",       min: 1, max: 1, stepPerRank: 1 },
  { stat: "spirit",      min: 1, max: 1, stepPerRank: 1 },
  { stat: "armorRating", min: 5, max: 10, stepPerRank: 6 },
  { stat: "wardRating",  min: 5, max: 10, stepPerRank: 6 },
  { stat: "bonusWeight", min: 1, max: 1, stepPerRank: 1 },
  { stat: "goldBonus",   min: 3, max: 5, stepPerRank: 3 }
];

export const DUNGEON_MODES = {
  normal: {
    id: "normal",
    name: "일반 던전",
    icon: "🕯️",
    maxRarityRank: 3,
    maxGearScore: 120,
    minGearScore: 0,
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    enemySwiftAdd: 0,
    enemyArmorAdd: 0,
    enemyWardAdd: 0,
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
    enemySwiftAdd: 2,
    enemyArmorAdd: 45,
    enemyWardAdd: 35,
    goldMult: 1.7,
    torchMult: 1.2,
    desc: "장비 점수 60 GS 이상 · 등급 무제한! 적이 강하고 빠르지만 영웅·전설 드롭과 골드 1.7배 보상."
  }
};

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


export const CLASS_EQUIP_LABELS = {
  iron_mercenary: "파이터",
  shadow_raider: "도적",
  sanctum_inquisitor: "성직자",
  abyss_runecaster: "마법사",
  blood_oathbound: "바바리안",
  abyss_hunter: "레인저"
};

const PLATE_ARMOR_SLOTS = new Set(["head", "chest", "legs", "hands", "feet"]);
const PLATE_ARMOR_ARCHETYPES = new Set([
  "head_helmet",
  "chest_armor",
  "legs_greaves",
  "hands_gauntlets",
  "feet_boots"
]);

/**
 * 장비(무기·보조무기·판금 방어구)의 착용 가능 직업 목록 반환 (제한 없는 장비는 null -> 전 직업 착용 가능)
 * - 데이터에 allowedClasses가 있으면 그대로 사용
 * - 구버전 인벤토리/그리드 페이로드에도 안전하게 적용되도록 visualArchetype/modularMaterial 기반 폴백 포함
 */
export function getItemAllowedClasses(item) {
  if (!item) return null;
  if (Array.isArray(item.allowedClasses) && item.allowedClasses.length > 0) {
    return item.allowedClasses;
  }
  const slot = normalizeSlotKey(item.slot);
  const arch = item.visualArchetype || "";

  // 판금 방어구: 파이터(철갑 용병) · 성직자(성역의 심판관)만 착용 가능
  if (PLATE_ARMOR_SLOTS.has(slot)) {
    if (item.modularMaterial === "plate" || PLATE_ARMOR_ARCHETYPES.has(arch)) {
      return ["iron_mercenary", "sanctum_inquisitor"];
    }
    return null;
  }

  if (slot !== "weapon" && slot !== "offhand") return null;
  const twoH = Boolean(item.twoHanded);
  if (arch === "sword_arming" || arch === "sword_falchion" || arch === "polearm_halberd") {
    return ["iron_mercenary"];
  }
  if (arch === "axe_battle" || arch === "scythe_blood") {
    return ["blood_oathbound"];
  }
  if (arch === "mace_hammer" || arch === "mace_morning" || arch === "shield_light" || arch === "shield_heater") {
    return ["iron_mercenary", "sanctum_inquisitor"];
  }
  if (arch === "dagger_rondel" || arch === "dagger_stiletto" || arch === "sword_short") {
    return ["shadow_raider", "abyss_runecaster"];
  }
  if (arch === "sword_rapier") {
    return ["shadow_raider"];
  }
  if (arch === "crossbow") {
    return twoH ? ["abyss_hunter"] : ["shadow_raider"];
  }
  if (arch === "bow_survival" || arch === "bow_long" || arch === "bow_recurve") {
    return ["abyss_hunter"];
  }
  if (arch === "magic_staff") {
    return ["sanctum_inquisitor", "abyss_runecaster"];
  }
  if (arch === "magic_crystal_ball") {
    return ["abyss_runecaster"];
  }
  return null;
}

export function canClassEquipItem(item, classId = null) {
  if (!item || !classId) return true;
  const allowed = getItemAllowedClasses(item);
  if (!allowed || allowed.length === 0) return true;
  return allowed.includes(classId);
}

export function formatAllowedClasses(item) {
  const allowed = getItemAllowedClasses(item);
  if (!allowed || allowed.length === 0) return "";
  return allowed.map((cid) => CLASS_EQUIP_LABELS[cid] || cid).join(" · ");
}

export const BELT_SLOT_KEYS = ["belt_potion", "belt_oil"];

export function isBeltSlotKey(slotKey) {
  return slotKey === "belt_potion" || slotKey === "belt_oil";
}

export function getConsumableBeltSlot(item) {
  if (!item) return null;
  if (item.consumableSlot === "belt_potion" || item.consumableSlot === "belt_oil") {
    return item.consumableSlot;
  }
  const id = String(item.id || "");
  if (id === "loot_potion" || id.startsWith("loot_potion_")) return "belt_potion";
  if (id === "loot_torch_oil" || id.startsWith("loot_torch_oil_")) return "belt_oil";
  return null;
}

export function canEquipItemToSlot(item, targetSlotKey, classId = null) {
  if (!item) return false;
  if (isBeltSlotKey(targetSlotKey)) {
    return getConsumableBeltSlot(item) === targetSlotKey;
  }
  if (item.kind !== "equipment") return false;
  if (classId && !canClassEquipItem(item, classId)) return false;
  const itemSlot = normalizeSlotKey(item.slot);
  if (itemSlot === "weapon") {
    if (targetSlotKey === "weapon" || targetSlotKey === "weapon2") return true;
    if ((item.twoHanded || item.canOffhand) && (targetSlotKey === "offhand" || targetSlotKey === "offhand2")) return true;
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

/**
 * 등급별 랜덤 추가 옵션 롤링
 * - 초라한(0개) / 일반(0개) / 희귀(1개) / 영웅(2개) / 전설(3개)
 */
export function rollRandomAffixes(rarity) {
  const info = getRarityInfo(rarity);
  const count = info.affixCount || 0;
  if (count <= 0) return [];

  const shuffled = [...AFFIX_POOL].sort(() => Math.random() - 0.5);
  const picked = shuffled.slice(0, Math.min(count, shuffled.length));
  const tierOffset = Math.max(0, info.rank - 3); // rare=0, epic=1, legendary=2

  return picked.map((tpl) => {
    const baseVal = tpl.min + Math.floor(Math.random() * (tpl.max - tpl.min + 1));
    const val = baseVal + tierOffset * tpl.stepPerRank;
    return { stat: tpl.stat, value: val };
  });
}

function sanitizeAffixesForRarity(affixes, rarity, isFreeBasic) {
  const info = getRarityInfo(rarity);
  const allowedCount = isFreeBasic ? 0 : info.affixCount || 0;
  if (allowedCount <= 0) return [];
  if (!Array.isArray(affixes) || affixes.length === 0) {
    return rollRandomAffixes(rarity);
  }
  const migrated = affixes
    .map((af) => {
      if (!af || !af.stat) return null;
      if (af.stat in STAT_LABELS) return { stat: af.stat, value: Number(af.value) || 1 };
      const map = LEGACY_STAT_MAP[af.stat];
      if (map) return { stat: map.stat, value: Math.max(1, Math.round((Number(af.value) || 1) * map.mult)) };
      return null;
    })
    .filter(Boolean)
    .slice(0, allowedCount);

  return migrated.length > 0 ? migrated : rollRandomAffixes(rarity);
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
    const rar = normalizeRarity(entry.rarity || def.rarity);
    return {
      instId: entry.instId || makeInstId(),
      id: def.id,
      rarity: rar,
      affixes: sanitizeAffixesForRarity(entry.affixes, rar, Boolean(def.freeBasic))
    };
  }
  return null;
}

const RARITY_STAT_MULT = {
  poor: 0.65,
  common: 1.0,
  uncommon: 1.25,
  rare: 1.55,
  epic: 1.95,
  legendary: 2.45
};

const RARITY_VALUE_MULT = {
  poor: 0,
  common: 1.0,
  uncommon: 1.4,
  rare: 2.0,
  epic: 3.1,
  legendary: 5.0
};

export function getBaseFixedStats(itemDef, rarityOverride = null) {
  const s = {
    might: 0,
    vigor: 0,
    swift: 0,
    spirit: 0,
    armorRating: 0,
    wardRating: 0,
    bonusWeight: 0,
    goldBonus: 0
  };
  if (!itemDef || !itemDef.baseStats || typeof itemDef.baseStats !== "object") {
    return s;
  }

  const baseRar = normalizeRarity(itemDef.rarity || "common");
  const targetRar = rarityOverride ? normalizeRarity(rarityOverride) : baseRar;
  const shouldScale = !itemDef.freeBasic && targetRar !== baseRar;
  const ratio = shouldScale
    ? (RARITY_STAT_MULT[targetRar] || 1) / (RARITY_STAT_MULT[baseRar] || 1)
    : 1;

  Object.entries(itemDef.baseStats).forEach(([k, v]) => {
    const raw = Number(v) || 0;
    if (k in s && raw > 0) {
      s[k] += shouldScale ? Math.max(1, Math.round(raw * ratio)) : raw;
    }
  });
  return s;
}

export function getScaledItemValue(itemDef, rarityOverride = null) {
  if (!itemDef || itemDef.freeBasic) return 0;
  const baseVal = Number(itemDef.value) || 0;
  if (baseVal <= 0) return 0;
  const baseRar = normalizeRarity(itemDef.rarity || "common");
  const targetRar = rarityOverride ? normalizeRarity(rarityOverride) : baseRar;
  if (targetRar === baseRar) return baseVal;
  const ratio = (RARITY_VALUE_MULT[targetRar] || 1) / (RARITY_VALUE_MULT[baseRar] || 1);
  return Math.max(10, Math.round((baseVal * ratio) / 5) * 5);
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
      if (k === "armorRating" || k === "wardRating") {
        const pct = calcReductionPct(val);
        list.push(`${meta.icon} ${meta.label} +${val} (${pct}%)`);
      } else {
        list.push(`${meta.icon} ${meta.label} +${val}${meta.suffix}`);
      }
    }
  });
  return list;
}

export function formatAffixList(affixes = []) {
  return (affixes || []).map((af) => {
    const meta = STAT_LABELS[af.stat];
    if (!meta) return "";
    if (af.stat === "armorRating" || af.stat === "wardRating") {
      return `${meta.icon} ${meta.label} +${af.value} (${calcReductionPct(af.value)}%)`;
    }
    return `${meta.icon} ${meta.label} +${af.value}${meta.suffix}`;
  }).filter(Boolean);
}

/**
 * 장비 합산 능력치 + 장비 점수(GS) 계산 (직업 기본 스탯 제외 순수 장비분)
 */
export function calcProfileEquipmentStats(profile, data) {
  const totals = {
    might: 0,
    vigor: 0,
    swift: 0,
    spirit: 0,
    armorRating: 0,
    wardRating: 0,
    bonusWeight: 0,
    goldBonus: 0,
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

    if (!def.freeBasic) {
      totals.gearScore += rarInfo.gearScore;
      totals.highestRarityRank = Math.max(totals.highestRarityRank, rarInfo.rank);
    }

    if (!activeStatSlots.has(slotKey)) return;

    const fixed = getBaseFixedStats(def, rarId);
    Object.keys(STAT_LABELS).forEach((k) => {
      totals[k] += fixed[k] || 0;
    });

    const affixes = sanitizeAffixesForRarity(
      typeof entry === "object" ? entry.affixes : [],
      rarId,
      Boolean(def.freeBasic)
    );
    affixes.forEach((af) => {
      if (af && af.stat in totals) {
        totals[af.stat] += Number(af.value) || 0;
      }
    });
  });

  return totals;
}

/**
 * 캐릭터 최종 통합 능력치 (직업 기본 6대 스탯 + 활성 장비 스탯 + 파생 전투 수치)
 */
export function calcCharacterTotalStats(profile, data) {
  const cls = (data && data.classMap && data.classMap[profile.classId]) || (data && data.classes && data.classes[0]) || {};
  const cb = cls.baseStats || { might: 0, vigor: 0, swift: 0, spirit: 0, armorRating: 0, wardRating: 0 };
  const eq = calcProfileEquipmentStats(profile, data);

  const might = (cb.might || 0) + eq.might;
  const vigor = (cb.vigor || 0) + eq.vigor;
  const swift = (cb.swift || 0) + eq.swift;
  const spirit = (cb.spirit || 0) + eq.spirit;
  const armorRating = (cb.armorRating || 0) + eq.armorRating;
  const wardRating = (cb.wardRating || 0) + eq.wardRating;

  return {
    might,
    vigor,
    swift,
    spirit,
    armorRating,
    wardRating,
    bonusWeight: eq.bonusWeight,
    goldBonus: eq.goldBonus,
    gearScore: eq.gearScore,
    highestRarityRank: eq.highestRarityRank,
    equippedCount: eq.equippedCount,
    // 핵심 파생 공식 (사용자 확정 규칙)
    attackBonus: Math.floor(might / 3),        // 완력 3당 공격 카드 대미지 +1
    hpBonus: Math.floor(vigor / 2),            // 강인 2당 최대 체력 +1
    skillBonus: Math.floor(spirit / 3),        // 영력 3당 스킬·마법 대미지 +1
    physRedPct: calcReductionPct(armorRating), // 갑주 물리 피해 감소 % (소수점 2자리 반올림)
    magicRedPct: calcReductionPct(wardRating)  // 항마 마법 피해 감소 % (소수점 2자리 반올림)
  };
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

/**
 * 현재 활성 무기 세트의 무기군 공명(Weapon Resonance) 및 관통(%) 계산 (v0.59)
 * - 페널티 0, 오직 장착한 무기군에 맞는 직관적 패시브 보너스만 자동 발동
 *   · halberd  : 할버드 착용 시 1칸 근접 공격 사거리 1~2칸 확장 (미늘창 전용 카드 추가 강화)
 *   · shield   : 방패 착용 시 모든 방어 카드 방어도 +2, 철옹성 비용 -1
 *   · heavy2h  : 양손 중무기(장검·배틀액스·할버드) 착용 시 기본 2코스트 이상 공격 피해 +25%
 *   · blunt    : 둔기(워해머·모닝스타) 착용 시 적 방어도 50% 관통 · 벽 충돌 피해 +4
 */
export function getActiveWeaponResonances(profile, data) {
  const res = {
    halberd: false,
    sword: false,
    shield: false,
    heavy2h: false,
    blunt: false,
    dualDaggers: false,
    daggerCrossbow: false,
    rapierCrossbow: false,
    rapierDagger: false,
    maceShield: false,
    holyStaff: false,
    bow: false,
    heavyCrossbow: false,
    bloodAxe: false,
    bloodScythe: false,
    arcaneStaff: false,
    daggerOrb: false,
    armorPenPct: 0,
    weaponName: "",
    offhandName: "",
    mainArch: "",
    offArch: "",
    badges: []
  };
  if (!profile || !profile.equipped || !data || !data.itemMap) return res;

  const cid = profile.classId || "";
  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const { mainKey, offKey } = getWeaponSetKeys(activeSet);
  const mainEntry = profile.equipped[mainKey];
  const offEntry = profile.equipped[offKey];
  const mainId = mainEntry ? (typeof mainEntry === "string" ? mainEntry : mainEntry.id) : null;
  const offId = offEntry ? (typeof offEntry === "string" ? offEntry : offEntry.id) : null;
  const mainDef = mainId ? data.itemMap[mainId] : null;
  const offDef = offId ? data.itemMap[offId] : null;

  if (mainDef) {
    res.weaponName = mainDef.name || "";
    res.mainArch = mainDef.visualArchetype || "";
    res.armorPenPct += Number(mainDef.armorPen) || 0;
    const arch = mainDef.visualArchetype || "";
    // 파이터 전용 무기 공명 (할버드 · 검술 숙련 · 양손 중무기)
    if (cid === "iron_mercenary" && arch === "polearm_halberd") {
      res.halberd = true;
      res.badges.push({
        key: "halberd",
        icon: "🪓",
        label: "할버드 2칸",
        desc: "모든 1칸 근접 공격 사거리가 1~2칸으로 확장됩니다. (미늘창 휩쓸기 1~3칸 · +2 피해)"
      });
    }
    if (cid === "iron_mercenary" && (arch === "sword_arming" || arch === "sword_falchion")) {
      res.sword = true;
      res.badges.push({
        key: "sword",
        icon: "⚔️",
        label: "검술 숙련",
        desc: "검술 태그 카드 피해 +2(방어 카드 +2), 매 턴 1칸 근접 공격 2회 적중 시 방어도 +3 (턴당 1회)."
      });
    }
    if (cid === "iron_mercenary" && mainDef.twoHanded && (arch === "axe_battle" || arch === "sword_arming" || arch === "polearm_halberd")) {
      res.heavy2h = true;
      res.badges.push({
        key: "heavy2h",
        icon: "⚔️",
        label: "양손 +25%",
        desc: "기본 2코스트 이상 고코스트 공격 카드의 피해가 +25% 증가합니다."
      });
    }
    // 파이터 · 성직자 공용 둔기 공명
    if ((cid === "iron_mercenary" || cid === "sanctum_inquisitor") && (arch === "mace_hammer" || arch === "mace_morning")) {
      res.blunt = true;
      res.badges.push({
        key: "blunt",
        icon: "🔨",
        label: "둔기 파쇄",
        desc: "공격이 적 방어도(Block) 50%를 관통하고, 벽 충돌 추가 피해가 +4 증가합니다."
      });
    }
  }

  if (offDef) {
    res.offhandName = offDef.name || "";
    res.offArch = offDef.visualArchetype || "";
    res.armorPenPct += Number(offDef.armorPen) || 0;
    const offArch = offDef.visualArchetype || "";
    // 파이터 · 성직자 공용 방패 공명
    if (
      (cid === "iron_mercenary" || cid === "sanctum_inquisitor") &&
      (offArch === "shield_light" || offArch === "shield_heater" || offDef.id.includes("shield") || offDef.id.includes("aegis"))
    ) {
      res.shield = true;
      res.badges.push({
        key: "shield",
        icon: "🛡️",
        label: "방패 +2",
        desc: "모든 방어도 획득 카드가 +2 추가 방어도를 얻고, [철옹성] 비용이 1 감소합니다."
      });
    }
  }

  // 도적(shadow_raider) 전용 4대 무기 조합 공명 (쌍수단검 · 단검+한손석궁 · 레이피어+한손석궁 · 레이피어+단검)
  const mainArch = mainDef ? (mainDef.visualArchetype || "") : "";
  const offArch = offDef ? (offDef.visualArchetype || "") : "";
  const mainIsDagger = mainArch === "dagger_rondel" || mainArch === "dagger_stiletto" || mainArch === "sword_short";
  const offIsDagger = offArch === "dagger_rondel" || offArch === "dagger_stiletto" || offArch === "sword_short";
  const mainIsHandXbow = Boolean(mainDef && !mainDef.twoHanded && mainArch === "crossbow");
  const offIsHandXbow = Boolean(offDef && !offDef.twoHanded && offArch === "crossbow");
  const mainIsRapier = mainArch === "sword_rapier";
  const offIsRapier = offArch === "sword_rapier";

  if (cid === "shadow_raider") {
    if (mainIsDagger && offIsDagger) {
      res.dualDaggers = true;
      res.badges.push({
        key: "dualDaggers",
        icon: "🗡️",
        label: "쌍수단검",
        desc: "0~1코스트 공격 피해 +1, 배후 침투·은신 기습 시 카드 1장 드로우 (턴당 1회)."
      });
    }
    if ((mainIsHandXbow && offIsDagger) || (mainIsDagger && offIsHandXbow)) {
      res.daggerCrossbow = true;
      res.badges.push({
        key: "daggerCrossbow",
        icon: "🏹",
        label: "단검·석궁 견제",
        desc: "원거리(2칸+) 공격 피해 +2, 이동·후퇴 시 다음 공격 사거리 +1칸 & 방어도 +2, 그림자 탄막 비용 -1."
      });
    }
    if ((mainIsRapier && offIsHandXbow) || (mainIsHandXbow && offIsRapier)) {
      res.rapierCrossbow = true;
      res.badges.push({
        key: "rapierCrossbow",
        icon: "☠️",
        label: "레이피어·석궁 독",
        desc: "모든 중독 부여량 +1, 중독 상태 적에게 가하는 공격이 적 방어도 50% 관통."
      });
    }
    if ((mainIsRapier && offIsDagger) || (mainIsDagger && offIsRapier)) {
      res.rapierDagger = true;
      res.badges.push({
        key: "rapierDagger",
        icon: "🤺",
        label: "레이피어·단검 결투",
        desc: "1~2칸 공격 피해 +1, 방어 카드 사용 시 이번 턴 다음 공격 피해 +3 (턴당 1회)."
      });
    }
  }

  // 성역의 심판관(sanctum_inquisitor) 전용 2대 무기 공명 (둔기+방패 성기사 vs 지팡이 성직자)
  const mainIsStaff = mainArch === "magic_staff";
  if (cid === "sanctum_inquisitor") {
    if (res.blunt && res.shield) {
      res.maceShield = true;
      res.badges.push({
        key: "maceShield",
        icon: "⚜️",
        label: "둔기·방패 성기사",
        desc: "1칸 근접 공격 시 신성 추가 피해 +3, 강타 버프 +1턴, 신의 가호 발동 시 방어도 +3."
      });
    }
    if (mainIsStaff) {
      res.holyStaff = true;
      res.badges.push({
        key: "holyStaff",
        icon: "🪄",
        label: "지팡이 성직자",
        desc: "성마법 사거리 +1칸(최대 4칸), 몬스터 대상 성마법 피해 +35%, 치유 카드 회복량 +3, 성역의 대성당 비용 -1."
      });
    }
  }

  // 심연 추적자(abyss_hunter) 전용 2대 무기 공명 (활 연사·카이팅 vs 양손석궁 장전·관통 저격)
  const mainIsBow = mainArch === "bow_survival" || mainArch === "bow_long" || mainArch === "bow_recurve";
  const mainIsHeavyXbow = Boolean(mainDef && mainDef.twoHanded && mainArch === "crossbow");
  if (cid === "abyss_hunter") {
    if (mainIsBow) {
      res.bow = true;
      res.badges.push({
        key: "bow",
        icon: "🏹",
        label: "활 연사",
        desc: "2회 이상 연타 타격당 피해 +1, 이동·후퇴 시 방어도 +2 & 1드로우(턴당 1회), 질풍 화살 폭풍 비용 -1."
      });
    }
    if (mainIsHeavyXbow) {
      res.heavyCrossbow = true;
      res.badges.push({
        key: "heavyCrossbow",
        icon: "🎯",
        label: "양손석궁 저격",
        desc: "원거리 공격 방어도 50% 관통, 단일 원거리 피해 +3(카드당 1회), 표식 공격 추가 +3(카드당 1회), 공성 장전 피해 +2."
      });
    }
  }

  // 핏빛 서약자(blood_oathbound) 전용 2대 무기 공명 (배틀액스 광폭 vs 선혈 대낫 흡혈)
  const mainIsBattleaxe = Boolean(mainDef && mainArch === "axe_battle");
  const mainIsBloodScythe = Boolean(mainDef && mainArch === "scythe_blood");
  if (cid === "blood_oathbound") {
    if (mainIsBattleaxe) {
      res.bloodAxe = true;
      res.badges.push({
        key: "bloodAxe",
        icon: "🪓",
        label: "배틀액스 광폭",
        desc: "자해 시 체력 소모 -1(최소 1) & 광폭 +1(최대 8), 체력 60% 이하 시 공격 피해 +3, 광폭의 화신 비용 -1."
      });
    }
    if (mainIsBloodScythe) {
      res.bloodScythe = true;
      res.badges.push({
        key: "bloodScythe",
        icon: "🩸",
        label: "선혈 대낫",
        desc: "1칸 근접 사거리 1~2칸 확장, 출혈 부여 +1, 흡혈 +20%, 초과 치유량을 방어도(혈막)로 전환, 선혈의 성배 비용 -1."
      });
    }
  }

  // 심연의 룬술사(abyss_runecaster) 전용 2대 무기 공명 (비전 지팡이 vs 단검+수정구 마검사)
  const offIsOrb = Boolean(offDef && (offArch === "magic_crystal_ball" || offDef.modularWeapon === "crystal_orb"));
  if (cid === "abyss_runecaster") {
    if (mainIsStaff) {
      res.arcaneStaff = true;
      res.badges.push({
        key: "arcaneStaff",
        icon: "🔮",
        label: "비전 지팡이",
        desc: "모든 룬 충전 획득량 +1, 룬 소모·과충전 추가 피해 +25%, 비전 도서관 비용 -1."
      });
    }
    if (mainIsDagger && offIsOrb) {
      res.daggerOrb = true;
      res.badges.push({
        key: "daggerOrb",
        icon: "🗡️",
        label: "단검·수정구 마검사",
        desc: "1~2칸 공격 피해 +2, 0~1코 카드 사용 시 룬 +1(턴당 2회), 룬 소모 공격 시 방어 +3 & 1드로우(턴당 1회), 비전 단검 폭풍 비용 -1."
      });
    }
  }

  res.armorPenPct = Math.min(60, res.armorPenPct);
  return res;
}
