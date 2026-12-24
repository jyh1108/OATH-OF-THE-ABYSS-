import {
  DEFAULT_HIDEOUT_STATE,
  ensureHideoutFields,
  getHideoutBonuses
} from "./engine/hideout.js";
import { ensurePerkTreeFields, calcPerkTreeBonuses } from "./engine/perkTree.js";
import {
  createGrid,
  canPlaceAt,
  findAutoPlacement,
  addItemToGrid,
  canAddItemToGrid,
  autoSortGrid
} from "./engine/gridInventory.js";
import {
  EQUIP_SLOT_KEYS,
  ARMOR_ACC_SLOT_KEYS,
  getWeaponSetKeys,
  normalizeEquipInstance,
  rollEquipmentInstance,
  calcCharacterTotalStats,
  canClassEquipItem,
  getSlotIcon
} from "./engine/equipmentStats.js";

const ACCOUNT_KEY_PREFIX = "oath_abyss_account_v3_";
const LEGACY_V2_KEY = "oath_abyss_save_v2";
const LEGACY_V1_KEY = "crypt_extraction_save_v1";
export const MAX_CHARACTER_SLOTS = 6;
export const BAG_COLS = 10;
export const BAG_ROWS = 5;  // 50칸
export const STASH_COLS = 10;
export const STASH_ROWS = 15; // 150칸 = 가방(50칸)의 정확히 3배
export const BASE_MAX_WEIGHT = 20;
export const MAX_STASH_TABS = 3;
export const STASH_TAB_UNLOCK_COSTS = {
  2: 1500,
  3: 3500
};

export function getStashTabUnlockCost(tabNum) {
  return STASH_TAB_UNLOCK_COSTS[Number(tabNum)] || 0;
}

let currentAccountKey = `${ACCOUNT_KEY_PREFIX}guest`;
let cachedAccount = null;

function makeCharId() {
  return `char_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeUserKey(userId) {
  const clean = String(userId || "guest")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣_-]/g, "_");
  return `${ACCOUNT_KEY_PREFIX}${clean || "guest"}`;
}

export function createEmptyBeltMap() {
  return {
    belt_potion: null,
    belt_oil: null
  };
}

export function normalizeBeltSlotEntry(raw, data) {
  if (!raw) return null;
  const id = typeof raw === "string" ? raw : raw.id;
  if (!id) return null;
  const def = data && data.treasureMap ? data.treasureMap[id] : null;
  const maxStack = (def && def.maxStack) || 3;
  const qty = Math.max(1, Math.min(maxStack, Number(raw.qty) || 1));
  return { id, qty };
}

export function getBeltSlotInstance(profile, slotKey, data) {
  if (!profile || !profile.belt) return null;
  const raw = profile.belt[slotKey];
  if (!raw || !raw.id) return null;
  const def = data && data.treasureMap ? data.treasureMap[raw.id] : null;
  if (!def) return null;
  const maxStack = def.maxStack || 3;
  const qty = Math.max(1, Math.min(maxStack, Number(raw.qty) || 1));
  return {
    kind: "treasure",
    ...def,
    qty,
    maxStack
  };
}

export function createEmptyEquippedMap() {
  return {
    weapon: null,
    offhand: null,
    weapon2: null,
    offhand2: null,
    head: null,
    chest: null,
    legs: null,
    hands: null,
    feet: null,
    neck: null,
    ring: null,
    ring2: null,
    cloak: null
  };
}


const LEGACY_SKILL_TO_SIGNATURE = {
  skill_tactical_charge: "sig_iron_charge",
  skill_second_wind: "sig_iron_breath",
  skill_hone_blade: "sig_iron_hone",
  skill_shadow_veil: "sig_rogue_veil",
  skill_smoke_bomb: "sig_rogue_smoke",
  skill_coat_poison: "sig_rogue_poison",
  skill_sanctuary_vow: "sig_inq_sanctuary",
  skill_cinder_judgment: "sig_inq_cinder",
  skill_purifying_flame: "sig_inq_purify",
  skill_rune_surge: "sig_mage_surge",
  skill_blink_shift: "sig_mage_blink",
  skill_arcane_detonate: "sig_mage_detonate",
  skill_hunters_mark: "sig_hunter_mark",
  skill_tactical_vault: "sig_hunter_vault",
  skill_volley_prep: "sig_hunter_prep",
  skill_blood_pact: "sig_blood_pact",
  skill_crimson_siphon: "sig_blood_siphon",
  skill_hemorrhage_burst: "sig_blood_burst"
};

const DEFAULT_SIGNATURE_BY_CLASS = {
  iron_mercenary: "sig_iron_charge",
  shadow_raider: "sig_rogue_veil",
  sanctum_inquisitor: "sig_inq_sanctuary",
  abyss_runecaster: "sig_mage_surge",
  abyss_hunter: "sig_hunter_mark",
  blood_oathbound: "sig_blood_pact"
};

export function getClassSignatureCards(classId, data) {
  if (!classId || !data || !Array.isArray(data.cards)) return [];
  return data.cards.filter((c) => c && c.signature && c.classId === classId);
}

export function resolveCharacterSignatureCardId(profile, data) {
  const classId = (profile && profile.classId) || "iron_mercenary";
  const poolCards = getClassSignatureCards(classId, data);
  const pool = poolCards.map((c) => c.id);
  if (profile && profile.selectedSignatureCard && pool.includes(profile.selectedSignatureCard)) {
    return profile.selectedSignatureCard;
  }
  if (profile && Array.isArray(profile.selectedSkills)) {
    for (const sid of profile.selectedSkills) {
      const mapped = LEGACY_SKILL_TO_SIGNATURE[sid];
      if (mapped && pool.includes(mapped)) return mapped;
    }
  }
  return pool[0] || DEFAULT_SIGNATURE_BY_CLASS[classId] || null;
}

export function createCharacterFromClass(classId, rawName, data, gender = "male") {
  const cls = (data && data.classMap && data.classMap[classId]) || (data && data.classes && data.classes[0]) || {
    id: "iron_mercenary",
    name: "철갑 용병",
    startingGold: 90,
    startingStash: [],
    startingMaterials: { mat_scrap_iron: 2, mat_ash_timber: 1 },
    starter: {
      weapon: "wpn_longsword_basic",
      offhand: "off_shield_basic",
      chest: null
    },
    defaultSkills: ["skill_tactical_charge", "skill_hone_blade"],
    defaultPerks: []
  };

  const trimmed = (rawName || "").trim().slice(0, 14);
  const fallbackName =
    (cls.suggestedNames && cls.suggestedNames[0]) || cls.name || "심연의 서약자";

  const starterWeaponId = cls.starter && cls.starter.weapon;
  const starterOffhandId = cls.starter && cls.starter.offhand;
  const starterChestId = cls.starter && (cls.starter.chest || cls.starter.armor);
  const equipped = createEmptyEquippedMap();
  if (data && data.itemMap) {
    equipped.weapon = starterWeaponId && data.itemMap[starterWeaponId] ? rollEquipmentInstance(data.itemMap[starterWeaponId]) : null;
    equipped.offhand = starterOffhandId && data.itemMap[starterOffhandId] ? rollEquipmentInstance(data.itemMap[starterOffhandId]) : null;
    equipped.chest = starterChestId && data.itemMap[starterChestId] ? rollEquipmentInstance(data.itemMap[starterChestId]) : null;
  } else {
    equipped.weapon = starterWeaponId ? { instId: "init_w", id: starterWeaponId, rarity: "poor", affixes: [] } : null;
    equipped.offhand = starterOffhandId ? { instId: "init_o", id: starterOffhandId, rarity: "poor", affixes: [] } : null;
    equipped.chest = starterChestId ? { instId: "init_c", id: starterChestId, rarity: "poor", affixes: [] } : null;
  }

  const stashInstances = (cls.startingStash || [])
    .map((id) => (data && data.itemMap && data.itemMap[id] ? rollEquipmentInstance(data.itemMap[id]) : null))
    .filter(Boolean);

  return {
    id: makeCharId(),
    name: trimmed || fallbackName,
    classId: cls.id,
    gender: gender === "female" ? "female" : "male",
    createdAt: Date.now(),
    gold: cls.startingGold ?? 90,
    stash: stashInstances,
    stashLayout: [],
    extraStashes: { "2": [], "3": [] },
    extraStashLayouts: { "2": [], "3": [] },
    stashUnlockedTabs: 1,
    lobbyBag: [],
    materials: {
      mat_scrap_iron: 0,
      mat_ash_timber: 0,
      mat_crypt_herb: 0,
      mat_ember_core: 0,
      mat_abyss_shard: 0,
      ...(cls.startingMaterials || {})
    },
    belt: createEmptyBeltMap(),
    supplies: {
      loot_potion: 0,
      loot_torch_oil: 0
    },
    activeWeaponSet: 1,
    equipped,
    selectedSkills: [...(cls.defaultSkills || [])],
    selectedSignatureCard: resolveCharacterSignatureCardId({ classId: cls.id, selectedSkills: cls.defaultSkills || [] }, data),
    selectedPerks: [],
    level: 1,
    xp: 0,
    perkPointsSpent: {},
    selectedKeystones: { "10": null, "20": null, "30": null },
    hideout: { ...DEFAULT_HIDEOUT_STATE },
    runsCleared: 0,
    runsFailed: 0,
    questStats: {
      kills: 0,
      eliteKills: 0,
      extractions: 0,
      deepestFloor: 1
    },
    claimedQuests: []
  };
}

function hydrateCharacter(rawChar, data) {
  const resolvedGender = rawChar.gender === "female" ? "female" : "male";
  const base = createCharacterFromClass(rawChar.classId || "iron_mercenary", rawChar.name, data, resolvedGender);

  // 10슬롯 장비 마이그레이션 (구 armor -> chest, 문자열 ID -> 인스턴스 객체)
  const rawEq = rawChar.equipped || {};
  const equipped = createEmptyEquippedMap();
  EQUIP_SLOT_KEYS.forEach((slotKey) => {
    const rawVal =
      slotKey === "chest"
        ? rawEq.chest !== undefined
          ? rawEq.chest
          : rawEq.armor
        : rawEq[slotKey];

    if (rawVal === null) {
      equipped[slotKey] = null;
    } else if (rawVal !== undefined) {
      const norm = normalizeEquipInstance(rawVal, data);
      equipped[slotKey] = norm;
    } else {
      equipped[slotKey] = base.equipped[slotKey] || null;
    }
  });
  // 구 세이브에서 삭제된 기본 무기였던 경우 현재 직업의 기본 무기+방패 자동 복구
  if (!equipped.weapon && !equipped.weapon2 && base.equipped.weapon) {
    equipped.weapon = base.equipped.weapon;
    if (!equipped.offhand && base.equipped.offhand) {
      equipped.offhand = base.equipped.offhand;
    }
  }

  // 창고 아이템 정규화 (장비 + 소모품/재료/보물 공용)
  const rawStash = Array.isArray(rawChar.stash) ? rawChar.stash : base.stash;
  const stash = rawStash
    .map((entry) => {
      if (!entry) return null;
      if (typeof entry === "object" && entry.kind && entry.kind !== "equipment") {
        return entry;
      }
      return normalizeEquipInstance(entry, data);
    })
    .filter(Boolean);

  const normStashArray = (arr) =>
    (Array.isArray(arr) ? arr : [])
      .map((entry) => {
        if (!entry) return null;
        if (typeof entry === "object" && entry.kind && entry.kind !== "equipment") {
          return entry;
        }
        return normalizeEquipInstance(entry, data);
      })
      .filter(Boolean);

  const rawExtraStashes = (rawChar.extraStashes && typeof rawChar.extraStashes === "object") ? rawChar.extraStashes : {};
  const rawExtraLayouts = (rawChar.extraStashLayouts && typeof rawChar.extraStashLayouts === "object") ? rawChar.extraStashLayouts : {};
  const extraStashes = {
    "2": normStashArray(rawExtraStashes["2"]),
    "3": normStashArray(rawExtraStashes["3"])
  };
  const extraStashLayouts = {
    "2": Array.isArray(rawExtraLayouts["2"]) ? rawExtraLayouts["2"] : [],
    "3": Array.isArray(rawExtraLayouts["3"]) ? rawExtraLayouts["3"] : []
  };

  const merged = {
    ...base,
    ...rawChar,
    id: rawChar.id || makeCharId(),
    name: rawChar.name || base.name,
    gender: resolvedGender,
    stash,
    stashLayout: Array.isArray(rawChar.stashLayout) ? rawChar.stashLayout : [],
    extraStashes,
    extraStashLayouts,
    stashUnlockedTabs: Math.max(1, Math.min(MAX_STASH_TABS, Number(rawChar.stashUnlockedTabs) || 1)),
    lobbyBag: Array.isArray(rawChar.lobbyBag) ? rawChar.lobbyBag : [],
    activeWeaponSet: rawChar.activeWeaponSet === 2 ? 2 : 1,
    equipped,
    selectedSkills: Array.isArray(rawChar.selectedSkills) ? rawChar.selectedSkills : base.selectedSkills,
    selectedPerks: [],
    materials: { ...base.materials, ...(rawChar.materials || {}) },
    belt: {
      belt_potion: normalizeBeltSlotEntry(rawChar.belt && rawChar.belt.belt_potion, data),
      belt_oil: normalizeBeltSlotEntry(rawChar.belt && rawChar.belt.belt_oil, data)
    },
    supplies: { ...base.supplies, ...(rawChar.supplies || {}) },
    hideout: { ...DEFAULT_HIDEOUT_STATE, ...(rawChar.hideout || {}) },
    questStats: { ...base.questStats, ...(rawChar.questStats || {}) },
    claimedQuests: Array.isArray(rawChar.claimedQuests) ? rawChar.claimedQuests : []
  };
  // v0.54 1회 마이그레이션: 이전 버전 사망 버그로 사라진 기본 보조장비(방패/단검) 자동 복구
  if (!rawChar._v054StarterFixed && base.equipped.offhand && !merged.equipped.offhand) {
    const curW = merged.equipped.weapon && data && data.itemMap ? data.itemMap[merged.equipped.weapon.id] : null;
    const starterOffId = base.equipped.offhand.id;
    const hasOffElsewhere =
      (merged.equipped.offhand2 && merged.equipped.offhand2.id === starterOffId) ||
      merged.stash.some((it) => it && it.id === starterOffId) ||
      merged.lobbyBag.some((it) => it && it.id === starterOffId);
    if (!(curW && curW.twoHanded) && !hasOffElsewhere) {
      merged.equipped.offhand = base.equipped.offhand;
    }
  }
  // v0.66 직업별 무기·판금 방어구 제한 안전 마이그레이션: 착용 불가 장비가 장착돼 있으면 창고로 안전 이동
  ["weapon", "offhand", "weapon2", "offhand2", "head", "chest", "legs", "hands", "feet"].forEach((sKey) => {
    const rawSlot = merged.equipped && merged.equipped[sKey];
    if (!rawSlot) return;
    const itemId = typeof rawSlot === "string" ? rawSlot : rawSlot.id;
    const def = data && data.itemMap ? data.itemMap[itemId] : null;
    if (def && !canClassEquipItem(def, merged.classId)) {
      if (!def.freeBasic) {
        merged.stash.push(normalizeEquipInstance(rawSlot, data));
      }
      merged.equipped[sKey] = null;
    }
  });
  // v1.04 착용 제한 마이그레이션 후 주무기가 모두 비어 있으면 기본 무장 자동 복구
  if (!merged.equipped.weapon && !merged.equipped.weapon2 && base.equipped.weapon) {
    merged.equipped.weapon = base.equipped.weapon;
    merged.activeWeaponSet = 1;
  }
  // v1.09 구버전 출정 보급함(supplies) 수량을 벨트 3번 슬롯으로 자동 이관
  if (merged.supplies) {
    if ((merged.supplies.loot_potion || 0) > 0 && !merged.belt.belt_potion) {
      const moveQ = Math.min(3, merged.supplies.loot_potion);
      merged.belt.belt_potion = { id: "loot_potion", qty: moveQ };
      merged.supplies.loot_potion = Math.max(0, merged.supplies.loot_potion - moveQ);
    }
    if ((merged.supplies.loot_torch_oil || 0) > 0 && !merged.belt.belt_oil) {
      const moveQ = Math.min(3, merged.supplies.loot_torch_oil);
      merged.belt.belt_oil = { id: "loot_torch_oil", qty: moveQ };
      merged.supplies.loot_torch_oil = Math.max(0, merged.supplies.loot_torch_oil - moveQ);
    }
  }
  merged._v054StarterFixed = true;
  merged.selectedSignatureCard = resolveCharacterSignatureCardId(merged, data);
  return ensurePerkTreeFields(ensureHideoutFields(merged), data);
}

function resolveStoredItemDef(rawEntry, data) {
  if (!rawEntry) return null;
  if (typeof rawEntry === "string") {
    const eq = data.itemMap[rawEntry];
    if (eq) {
      const inst = normalizeEquipInstance(rawEntry, data);
      return { kind: "equipment", ...eq, instId: inst.instId, rarity: inst.rarity, affixes: inst.affixes, icon: getSlotIcon(eq.slot), qty: 1, maxStack: 1 };
    }
    const tr = data.treasureMap && data.treasureMap[rawEntry];
    if (tr) return { kind: "treasure", ...tr, qty: 1, maxStack: tr.maxStack || (tr.type === "consumable" ? 3 : 1) };
    const mt = data.materialMap && data.materialMap[rawEntry];
    if (mt) return { kind: "material", ...mt, qty: 1, maxStack: mt.maxStack || (mt.id === "mat_crypt_herb" ? 3 : 5) };
    return null;
  }

  const kind = rawEntry.kind || (data.itemMap[rawEntry.id] ? "equipment" : data.treasureMap[rawEntry.id] ? "treasure" : "material");
  if (kind === "equipment") {
    const inst = normalizeEquipInstance(rawEntry, data);
    if (!inst) return null;
    const def = data.itemMap[inst.id];
    if (!def) return null;
    return {
      kind: "equipment",
      ...def,
      instId: inst.instId,
      rarity: inst.rarity,
      affixes: inst.affixes,
      icon: getSlotIcon(def.slot),
      qty: 1,
      maxStack: 1
    };
  }
  if (kind === "treasure") {
    const tr = data.treasureMap && data.treasureMap[rawEntry.id];
    if (!tr) return null;
    return {
      kind: "treasure",
      ...tr,
      qty: Math.max(1, rawEntry.qty || 1),
      maxStack: tr.maxStack || (tr.type === "consumable" ? 3 : 1)
    };
  }
  if (kind === "material") {
    const mt = data.materialMap && data.materialMap[rawEntry.id];
    if (!mt) return null;
    return {
      kind: "material",
      ...mt,
      qty: Math.max(1, rawEntry.qty || 1),
      maxStack: mt.maxStack || (mt.id === "mat_crypt_herb" ? 3 : 5)
    };
  }
  return null;
}

function serializeGridItem(it) {
  return {
    kind: it.kind || "equipment",
    instId: it.instId || undefined,
    id: it.id,
    rarity: it.rarity,
    affixes: Array.isArray(it.affixes) ? it.affixes : undefined,
    qty: Math.max(1, it.qty || 1),
    x: it.x,
    y: it.y,
    w: it.w,
    h: it.h,
    rotated: Boolean(it.rotated)
  };
}

function ensureExtraStashFields(profile) {
  if (!profile) return;
  if (!profile.extraStashes || typeof profile.extraStashes !== "object") {
    profile.extraStashes = { "2": [], "3": [] };
  }
  if (!Array.isArray(profile.extraStashes["2"])) profile.extraStashes["2"] = [];
  if (!Array.isArray(profile.extraStashes["3"])) profile.extraStashes["3"] = [];
  if (!profile.extraStashLayouts || typeof profile.extraStashLayouts !== "object") {
    profile.extraStashLayouts = { "2": [], "3": [] };
  }
  if (!Array.isArray(profile.extraStashLayouts["2"])) profile.extraStashLayouts["2"] = [];
  if (!Array.isArray(profile.extraStashLayouts["3"])) profile.extraStashLayouts["3"] = [];
  profile.stashUnlockedTabs = Math.max(1, Math.min(MAX_STASH_TABS, Number(profile.stashUnlockedTabs) || 1));
}

function getRawStashItems(profile, tabNum = 1) {
  ensureExtraStashFields(profile);
  const t = Number(tabNum) || 1;
  if (t <= 1) return Array.isArray(profile.stash) ? profile.stash : [];
  return profile.extraStashes[String(t)] || [];
}

function getRawStashLayout(profile, tabNum = 1) {
  ensureExtraStashFields(profile);
  const t = Number(tabNum) || 1;
  if (t <= 1) return Array.isArray(profile.stashLayout) ? profile.stashLayout : [];
  return profile.extraStashLayouts[String(t)] || [];
}

export function getAllStashItemCount(profile) {
  if (!profile) return 0;
  ensureExtraStashFields(profile);
  const unlocked = profile.stashUnlockedTabs || 1;
  let total = (profile.stash || []).length;
  for (let t = 2; t <= unlocked; t++) {
    total += (profile.extraStashes[String(t)] || []).length;
  }
  return total;
}

export function getAllStashEntries(profile) {
  if (!profile) return [];
  ensureExtraStashFields(profile);
  const unlocked = profile.stashUnlockedTabs || 1;
  const all = [...(profile.stash || [])];
  for (let t = 2; t <= unlocked; t++) {
    all.push(...(profile.extraStashes[String(t)] || []));
  }
  return all;
}

/**
 * 은신처 창고 2·3번 탭 골드 해금 (순차 해금: 2번 1,500G -> 3번 3,500G)
 */
export function unlockStashTab(profile, targetTabNum) {
  if (!profile) return { ok: false, reason: "프로필이 없습니다." };
  ensureExtraStashFields(profile);
  const tabNum = Number(targetTabNum);
  if (tabNum < 2 || tabNum > MAX_STASH_TABS) {
    return { ok: false, reason: "유효하지 않은 창고 탭입니다." };
  }
  const curUnlocked = profile.stashUnlockedTabs || 1;
  if (tabNum <= curUnlocked) {
    return { ok: false, reason: `창고 ${tabNum}은(는) 이미 해금되어 있습니다.` };
  }
  if (tabNum > curUnlocked + 1) {
    return { ok: false, reason: `먼저 창고 ${curUnlocked + 1}을(를) 해금해야 합니다.` };
  }
  const cost = getStashTabUnlockCost(tabNum);
  if ((profile.gold || 0) < cost) {
    return { ok: false, reason: `골드가 부족합니다. (필요: ${cost.toLocaleString()}G)` };
  }
  profile.gold -= cost;
  profile.stashUnlockedTabs = tabNum;
  profile.extraStashes[String(tabNum)] = profile.extraStashes[String(tabNum)] || [];
  profile.extraStashLayouts[String(tabNum)] = profile.extraStashLayouts[String(tabNum)] || [];
  saveProfile(profile);
  return { ok: true, tabNum, cost };
}

/**
 * 은신처 창고 N번 탭 (10×15 = 150칸, 가방 10×5의 3배) 테트리스 그리드 동기화
 */
export function buildLobbyStashGrid(profile, data, tabNum = 1) {
  const t = Math.max(1, Math.min(MAX_STASH_TABS, Number(tabNum) || 1));
  const grid = createGrid(STASH_COLS, STASH_ROWS);
  const savedLayout = [...getRawStashLayout(profile, t)];
  const usedLayoutIndices = new Set();
  let uidCounter = t * 1000 + 1;

  getRawStashItems(profile, t).forEach((rawEntry) => {
    const baseItem = resolveStoredItemDef(rawEntry, data);
    if (!baseItem) return;

    const resolveCurrentDims = (entry) => {
      const rot = Boolean(entry && entry.rotated);
      const w = rot ? baseItem.h : baseItem.w;
      const h = rot ? baseItem.w : baseItem.h;
      return { w, h, rotated: rot && baseItem.w !== baseItem.h };
    };

    let matchIdx = -1;
    if (baseItem.instId) {
      matchIdx = savedLayout.findIndex((entry, idx) => {
        if (usedLayoutIndices.has(idx) || !entry.instId || entry.instId !== baseItem.instId) return false;
        const dims = resolveCurrentDims(entry);
        return canPlaceAt(grid, entry.x, entry.y, dims.w, dims.h);
      });
    }
    if (matchIdx === -1) {
      matchIdx = savedLayout.findIndex((entry, idx) => {
        if (usedLayoutIndices.has(idx) || entry.id !== baseItem.id) return false;
        const dims = resolveCurrentDims(entry);
        return canPlaceAt(grid, entry.x, entry.y, dims.w, dims.h);
      });
    }

    if (matchIdx !== -1) {
      usedLayoutIndices.add(matchIdx);
      const entry = savedLayout[matchIdx];
      const dims = resolveCurrentDims(entry);
      grid.items.push({
        ...baseItem,
        uid: uidCounter++,
        x: entry.x,
        y: entry.y,
        w: dims.w,
        h: dims.h,
        rotated: dims.rotated
      });
    } else {
      const added = addItemToGrid(grid, { ...baseItem });
      if (added) {
        added.uid = uidCounter++;
      }
    }
  });

  syncLobbyStashFromGrid(profile, grid, t);
  return grid;
}

export function syncLobbyStashFromGrid(profile, grid, tabNum = 1) {
  ensureExtraStashFields(profile);
  const t = Math.max(1, Math.min(MAX_STASH_TABS, Number(tabNum) || 1));
  const serializedItems = grid.items.map((it) => ({
    kind: it.kind || "equipment",
    instId: it.instId,
    id: it.id,
    rarity: it.rarity,
    affixes: Array.isArray(it.affixes) ? it.affixes : [],
    qty: Math.max(1, it.qty || 1)
  }));
  const serializedLayout = grid.items.map(serializeGridItem);
  if (t === 1) {
    profile.stash = serializedItems;
    profile.stashLayout = serializedLayout;
  } else {
    profile.extraStashes[String(t)] = serializedItems;
    profile.extraStashLayouts[String(t)] = serializedLayout;
  }
}

export function autoSortLobbyStash(profile, data, tabNum = 1) {
  const t = Math.max(1, Math.min(MAX_STASH_TABS, Number(tabNum) || 1));
  const grid = buildLobbyStashGrid(profile, data, t);
  autoSortGrid(grid);
  syncLobbyStashFromGrid(profile, grid, t);
  saveProfile(profile);
  return grid;
}

/**
 * 해금된 창고 1 -> 2 -> 3 순서로 빈 공간(또는 동일 소모품 중첩 가능 칸)을 찾아 안전 보관 (v1.15)
 */
export function pushItemToFirstAvailableStash(profile, rawEntry, data = null) {
  if (!profile || !rawEntry) return 1;
  ensureExtraStashFields(profile);
  const unlocked = profile.stashUnlockedTabs || 1;
  if (!data) {
    profile.stash.push(rawEntry);
    return 1;
  }
  const baseItem = resolveStoredItemDef(rawEntry, data);
  if (!baseItem) {
    profile.stash.push(rawEntry);
    return 1;
  }
  for (let t = 1; t <= unlocked; t++) {
    const grid = buildLobbyStashGrid(profile, data, t);
    if (canAddItemToGrid(grid, baseItem)) {
      addItemToGrid(grid, { ...baseItem });
      syncLobbyStashFromGrid(profile, grid, t);
      return t;
    }
  }
  // 모든 탭이 가득 찬 경우 마지막 해금 탭에 보존
  if (unlocked === 1) {
    profile.stash.push(rawEntry);
  } else {
    profile.extraStashes[String(unlocked)].push(rawEntry);
  }
  return unlocked;
}

/**
 * 로비 출정 가방 (10×5 = 50칸) 테트리스 그리드 동기화
 */
export function buildLobbyBagGrid(profile, data) {
  const grid = createGrid(BAG_COLS, BAG_ROWS);
  let uidCounter = 1;

  (profile.lobbyBag || []).forEach((rawEntry) => {
    const baseItem = resolveStoredItemDef(rawEntry, data);
    if (!baseItem) return;
    const rot = Boolean(rawEntry.rotated) && baseItem.w !== baseItem.h;
    const w = rot ? baseItem.h : baseItem.w;
    const h = rot ? baseItem.w : baseItem.h;
    if (
      typeof rawEntry.x === "number" &&
      typeof rawEntry.y === "number" &&
      canPlaceAt(grid, rawEntry.x, rawEntry.y, w, h)
    ) {
      grid.items.push({
        ...baseItem,
        uid: uidCounter++,
        x: rawEntry.x,
        y: rawEntry.y,
        w,
        h,
        rotated: rot
      });
    } else {
      const spot = findAutoPlacement(grid, baseItem.w, baseItem.h);
      if (spot) {
        grid.items.push({
          ...baseItem,
          uid: uidCounter++,
          x: spot.x,
          y: spot.y,
          w: spot.w,
          h: spot.h,
          rotated: spot.rotated
        });
      }
    }
  });

  syncLobbyBagFromGrid(profile, grid);
  return grid;
}

export function syncLobbyBagFromGrid(profile, grid) {
  profile.lobbyBag = grid.items.map(serializeGridItem);
}

export function autoSortLobbyBag(profile, data) {
  const grid = buildLobbyBagGrid(profile, data);
  autoSortGrid(grid);
  syncLobbyBagFromGrid(profile, grid);
  saveProfile(profile);
  return grid;
}

export function loadAccount(userId, data) {
  currentAccountKey = normalizeUserKey(userId);
  try {
    const saved = localStorage.getItem(currentAccountKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      const chars = Array.isArray(parsed.characters)
        ? parsed.characters.map((c) => hydrateCharacter(c, data))
        : [];
      cachedAccount = {
        version: 3,
        userId: userId || "게스트",
        activeCharacterId: parsed.activeCharacterId || (chars[0] ? chars[0].id : null),
        characters: chars
      };
      return cachedAccount;
    }

    const legacyRaw = localStorage.getItem(LEGACY_V2_KEY) || localStorage.getItem(LEGACY_V1_KEY);
    if (legacyRaw) {
      const old = JSON.parse(legacyRaw);
      const cls = data.classMap[old.classId] || data.classes[0];
      const migrated = hydrateCharacter(
        {
          ...old,
          name: `${cls.name} 1호`,
          classId: cls.id
        },
        data
      );
      cachedAccount = {
        version: 3,
        userId: userId || "게스트",
        activeCharacterId: migrated.id,
        characters: [migrated]
      };
      saveAccount(cachedAccount);
      return cachedAccount;
    }
  } catch {
    // ignore
  }

  cachedAccount = {
    version: 3,
    userId: userId || "게스트",
    activeCharacterId: null,
    characters: []
  };
  return cachedAccount;
}

export function saveAccount(account = cachedAccount) {
  if (!account) return;
  cachedAccount = account;
  try {
    localStorage.setItem(currentAccountKey, JSON.stringify(account));
  } catch {
    // ignore
  }
}

export function addCharacterToAccount(account, classId, name, data, gender = "male") {
  if (account.characters.length >= MAX_CHARACTER_SLOTS) return null;
  const char = createCharacterFromClass(classId, name, data, gender);
  account.characters.push(char);
  account.activeCharacterId = char.id;
  saveAccount(account);
  return char;
}

export function deleteCharacterFromAccount(account, charId) {
  const idx = account.characters.findIndex((c) => c.id === charId);
  if (idx === -1) return false;
  account.characters.splice(idx, 1);
  if (account.activeCharacterId === charId) {
    account.activeCharacterId = account.characters[0] ? account.characters[0].id : null;
  }
  saveAccount(account);
  return true;
}

export function getActiveCharacter(account) {
  if (!account || !account.characters.length) return null;
  return (
    account.characters.find((c) => c.id === account.activeCharacterId) ||
    account.characters[0]
  );
}

export function saveProfile(profile) {
  if (!profile || !cachedAccount) return;
  const idx = cachedAccount.characters.findIndex((c) => c.id === profile.id);
  if (idx >= 0) {
    cachedAccount.characters[idx] = profile;
  } else {
    cachedAccount.characters.push(profile);
  }
  cachedAccount.activeCharacterId = profile.id;
  saveAccount(cachedAccount);
}

export function resetCharacterProfile(profile, data) {
  const fresh = createCharacterFromClass(profile.classId, profile.name, data, profile.gender || "male");
  fresh.id = profile.id;
  Object.keys(profile).forEach((k) => delete profile[k]);
  Object.assign(profile, fresh);
  saveProfile(profile);
  return profile;
}

export function getEquippedSlotInstance(profile, slotKey, data) {
  if (!profile || !profile.equipped) return null;
  const entry = profile.equipped[slotKey];
  if (!entry) return null;
  const inst = normalizeEquipInstance(entry, data);
  if (!inst) return null;
  const def = data.itemMap[inst.id];
  if (!def) return null;
  return { ...def, instId: inst.instId, rarity: inst.rarity, affixes: inst.affixes };
}

export function getActiveEquippedItems(profile, data) {
  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const { mainKey, offKey } = getWeaponSetKeys(activeSet);
  const keys = [mainKey, offKey, ...ARMOR_ACC_SLOT_KEYS];
  return keys.map((slotKey) => getEquippedSlotInstance(profile, slotKey, data)).filter(Boolean);
}

export function getEquippedItems(profile, data) {
  return EQUIP_SLOT_KEYS.map((slotKey) => getEquippedSlotInstance(profile, slotKey, data)).filter(Boolean);
}

/**
 * v1.04 직업 고정 기본 시작 덱 (장비 교체·무기 스왑과 완전 분리)
 * - 장비는 능력치 · 무기 공명 패시브 · 외형만 담당하고, 덱 카드는 직업 고유 시작 덱 + 탐험 드래프트로만 구성됩니다.
 */
export const CLASS_STARTER_DECK_IDS = {
  iron_mercenary: [
    "step_forward", "step_back",
    "strike_slash", "strike_slash", "pommel_bash", "lunging_thrust",
    "iron_guard", "iron_guard", "shield_slam"
  ],
  shadow_raider: [
    "step_forward", "step_back",
    "bolt_shot", "venom_stab", "flank_step", "shadow_ambush",
    "quick_dagger", "feint_parry", "throwing_knife"
  ],
  sanctum_inquisitor: [
    "step_forward", "step_back",
    "holy_smite", "holy_smite", "cinder_wave", "radiant_verdict",
    "sanctified_ward", "sanctified_ward", "shield_slam"
  ],
  abyss_runecaster: [
    "step_forward", "step_back",
    "arcane_bolt", "arcane_bolt", "force_pulse", "void_lance",
    "rune_channel", "mana_barrier"
  ],
  abyss_hunter: [
    "step_forward", "step_back",
    "bolt_shot", "bolt_shot", "snare_shot", "trackers_mark",
    "quick_reload", "ranger_roll"
  ],
  blood_oathbound: [
    "step_forward", "step_back",
    "blood_slash", "blood_slash", "crimson_reap", "sanguine_offering",
    "clot_armor", "crimson_lunge"
  ]
};

export function buildEquipmentDeckIds(profile, data) {
  const cid = (profile && profile.classId) || "iron_mercenary";
  const baseDeck = CLASS_STARTER_DECK_IDS[cid] || CLASS_STARTER_DECK_IDS.iron_mercenary;
  if (data && data.cardMap) {
    return baseDeck.filter((id) => Boolean(data.cardMap[id]));
  }
  return [...baseDeck];
}

export function calcBaseMaxHp(profile, data) {
  const cls = data.classMap[profile.classId] || data.classes[0];
  const totalStats = calcCharacterTotalStats(profile, data);
  const hideoutBonus = getHideoutBonuses(profile, data).bonusHp || 0;
  const perkHp = calcPerkTreeBonuses(profile, data).bonusHp || 0;
  return cls.baseHp + (totalStats.hpBonus || 0) + hideoutBonus + perkHp;
}

export function hasShieldEquipped(profile, data) {
  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const { offKey } = getWeaponSetKeys(activeSet);
  const off = getEquippedSlotInstance(profile, offKey, data);
  return Boolean(off && off.isShield);
}
