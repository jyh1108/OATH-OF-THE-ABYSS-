import { getRarityInfo, normalizeRarity } from "./rarity.js";

/**
 * 10개 장비 슬롯 정의
 * - 전투 무구: weapon, offhand
 * - 방어구 5부위: head, chest, legs, hands, feet
 * - 장신구 3부위: neck, ring, cloak
 */
export const EQUIP_SLOT_DEFS = [
  { key: "head",    label: "머리",   icon: "🪖", group: "armor" },
  { key: "cloak",   label: "망토",   icon: "🧥", group: "accessory" },
  { key: "chest",   label: "가슴",   icon: "🥋", group: "armor" },
  { key: "neck",    label: "목걸이", icon: "📿", group: "accessory" },
  { key: "hands",   label: "장갑",   icon: "🧤", group: "armor" },
  { key: "ring",    label: "반지",   icon: "💍", group: "accessory" },
  { key: "legs",    label: "다리",   icon: "🦵", group: "armor" },
  { key: "feet",    label: "신발",   icon: "👢", group: "armor" },
  { key: "weapon",  label: "무기",   icon: "⚔️", group: "combat" },
  { key: "offhand", label: "보조",   icon: "🛡️", group: "combat" }
];

export const EQUIP_SLOT_KEYS = EQUIP_SLOT_DEFS.map((s) => s.key);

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
    maxRarityRank: 5, // 전설까지 무제한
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

// 랜덤 추가 옵션 풀 (등급에 따라 수치 스케일링)
const AFFIX_POOL = [
  { stat: "maxHp",         min: 2, max: 4, scaleByRank: true },
  { stat: "attackPower",   min: 1, max: 1, scaleByRank: false, highBonus: 1 },
  { stat: "blockPower",    min: 1, max: 1, scaleByRank: false, highBonus: 1 },
  { stat: "startBlock",    min: 2, max: 3, scaleByRank: true },
  { stat: "bonusWeight",   min: 1, max: 2, scaleByRank: false, highBonus: 1 },
  { stat: "torchSave",     min: 4, max: 7, scaleByRank: false, highBonus: 4 },
  { stat: "goldBonus",     min: 5, max: 8, scaleByRank: true },
  { stat: "firstTurnDraw", min: 1, max: 1, scaleByRank: false, minRank: 4 } // 영웅/전설 전용
];

export function makeInstId() {
  return `eq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeSlotKey(slot) {
  return slot === "armor" ? "chest" : slot;
}

export function getSlotIcon(slot) {
  const norm = normalizeSlotKey(slot);
  const found = EQUIP_SLOT_DEFS.find((s) => s.key === norm);
  return found ? found.icon : "🛡️";
}

export function getSlotLabel(slot) {
  const norm = normalizeSlotKey(slot);
  const found = EQUIP_SLOT_DEFS.find((s) => s.key === norm);
  return found ? found.label : "장비";
}

/**
 * 등급에 따른 랜덤 추가 옵션(affixes) 추첨
 * - 초라한(0개) / 일반(1개) / 희귀(2개) / 영웅(3개) / 전설(4개)
 */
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

/**
 * 새 장비 인스턴스 생성 (등급별 고정 스탯은 equipment.json 정의 참조, 추가 옵션은 인스턴스에 저장)
 */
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

/**
 * 문자열 ID 또는 인스턴스 객체를 안전하게 표준 장비 인스턴스로 정규화
 */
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
 * 캐릭터의 10슬롯 장착 장비 전체에서 합산 능력치 + 장비 점수(GS) 계산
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

  // 횃불 절약 최대 40% 캡
  totals.torchSave = Math.min(40, totals.torchSave);
  return totals;
}

/**
 * 일반 / 하이롤러 던전 입장 자격 검증 (등급 상한 + 장비 점수 컷)
 */
export function checkDungeonEntry(profile, data, modeId = "normal") {
  const mode = DUNGEON_MODES[modeId] || DUNGEON_MODES.normal;
  const stats = calcProfileEquipmentStats(profile, data);

  if (modeId === "normal") {
    if (stats.highestRarityRank > mode.maxRarityRank) {
      return {
        ok: false,
        stats,
        reason: "일반 던전은 희귀(파랑) 이하 장비만 입고 입장할 수 있습니다. (영웅/전설 해제 또는 하이롤러 선택)"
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

  // highroller
  if (stats.gearScore < mode.minGearScore) {
    return {
      ok: false,
      stats,
      reason: `하이롤러는 최소 ${mode.minGearScore} GS 이상 필요합니다. (현재 ${stats.gearScore} GS)`
    };
  }
  return { ok: true, stats, reason: "" };
}
