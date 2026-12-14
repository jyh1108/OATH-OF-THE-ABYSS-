import {
  DEFAULT_HIDEOUT_STATE,
  ensureHideoutFields,
  getHideoutBonuses
} from "./engine/hideout.js";
import {
  createGrid,
  canPlaceAt,
  findAutoPlacement,
  autoSortGrid
} from "./engine/gridInventory.js";
import {
  EQUIP_SLOT_KEYS,
  ARMOR_ACC_SLOT_KEYS,
  getWeaponSetKeys,
  normalizeEquipInstance,
  rollEquipmentInstance,
  calcProfileEquipmentStats,
  getSlotIcon
} from "./engine/equipmentStats.js";

const ACCOUNT_KEY_PREFIX = "oath_abyss_account_v3_";
const LEGACY_V2_KEY = "oath_abyss_save_v2";
const LEGACY_V1_KEY = "crypt_extraction_save_v1";
export const MAX_CHARACTER_SLOTS = 6;
export const STASH_COLS = 6;
export const STASH_ROWS = 6;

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

export function createCharacterFromClass(classId, rawName, data) {
  const cls = (data && data.classMap && data.classMap[classId]) || (data && data.classes && data.classes[0]) || {
    id: "iron_mercenary",
    name: "철갑 용병",
    startingGold: 90,
    startingStash: ["wpn_greataxe_iron"],
    startingMaterials: { mat_scrap_iron: 2, mat_ash_timber: 1 },
    starter: {
      weapon: "wpn_longsword_basic",
      offhand: "off_shield_basic",
      chest: "arm_chain_basic"
    },
    defaultSkills: ["skill_tactical_charge", "skill_hone_blade"],
    defaultPerks: ["perk_iron_counter", "perk_weapon_master"]
  };

  const trimmed = (rawName || "").trim().slice(0, 14);
  const fallbackName =
    (cls.suggestedNames && cls.suggestedNames[0]) || cls.name || "심연의 서약자";

  const starterChestId = cls.starter.chest || cls.starter.armor;
  const equipped = createEmptyEquippedMap();
  if (data && data.itemMap) {
    equipped.weapon = rollEquipmentInstance(data.itemMap[cls.starter.weapon]);
    equipped.offhand = rollEquipmentInstance(data.itemMap[cls.starter.offhand]);
    equipped.chest = rollEquipmentInstance(data.itemMap[starterChestId]);
  } else {
    equipped.weapon = { instId: "init_w", id: cls.starter.weapon, rarity: "poor", affixes: [] };
    equipped.offhand = { instId: "init_o", id: cls.starter.offhand, rarity: "poor", affixes: [] };
    equipped.chest = { instId: "init_c", id: starterChestId, rarity: "poor", affixes: [] };
  }

  const stashInstances = (cls.startingStash || [])
    .map((id) => (data && data.itemMap && data.itemMap[id] ? rollEquipmentInstance(data.itemMap[id]) : null))
    .filter(Boolean);

  return {
    id: makeCharId(),
    name: trimmed || fallbackName,
    classId: cls.id,
    createdAt: Date.now(),
    gold: cls.startingGold ?? 90,
    stash: stashInstances,
    stashLayout: [],
    materials: {
      mat_scrap_iron: 0,
      mat_ash_timber: 0,
      mat_crypt_herb: 0,
      mat_ember_core: 0,
      mat_abyss_shard: 0,
      ...(cls.startingMaterials || {})
    },
    supplies: {
      loot_potion: 0,
      loot_torch_oil: 0
    },
    activeWeaponSet: 1,
    equipped,
    selectedSkills: [...(cls.defaultSkills || [])],
    selectedPerks: [...(cls.defaultPerks || [])],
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
  const base = createCharacterFromClass(rawChar.classId || "iron_mercenary", rawChar.name, data);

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
      equipped[slotKey] = normalizeEquipInstance(rawVal, data);
    } else {
      equipped[slotKey] = base.equipped[slotKey] || null;
    }
  });

  // 창고 아이템 인스턴스 정규화
  const rawStash = Array.isArray(rawChar.stash) ? rawChar.stash : base.stash;
  const stash = rawStash
    .map((entry) => normalizeEquipInstance(entry, data))
    .filter(Boolean);

  const merged = {
    ...base,
    ...rawChar,
    id: rawChar.id || makeCharId(),
    name: rawChar.name || base.name,
    stash,
    stashLayout: Array.isArray(rawChar.stashLayout) ? rawChar.stashLayout : [],
    activeWeaponSet: 1,
    activeWeaponSet: rawChar.activeWeaponSet === 2 ? 2 : 1,
    equipped,
    selectedSkills: Array.isArray(rawChar.selectedSkills) ? rawChar.selectedSkills : base.selectedSkills,
    selectedPerks: Array.isArray(rawChar.selectedPerks) ? rawChar.selectedPerks : base.selectedPerks,
    materials: { ...base.materials, ...(rawChar.materials || {}) },
    supplies: { ...base.supplies, ...(rawChar.supplies || {}) },
    hideout: { ...DEFAULT_HIDEOUT_STATE, ...(rawChar.hideout || {}) },
    questStats: { ...base.questStats, ...(rawChar.questStats || {}) },
    claimedQuests: Array.isArray(rawChar.claimedQuests) ? rawChar.claimedQuests : []
  };
  return ensureHideoutFields(merged);
}

/**
 * 은신처 창고(profile.stash + profile.stashLayout)를 8×5 테트리스 그리드로 동기화 (랜덤 옵션 인스턴스 유지)
 */
export function buildLobbyStashGrid(profile, data) {
  const grid = createGrid(STASH_COLS, STASH_ROWS);
  const savedLayout = Array.isArray(profile.stashLayout) ? [...profile.stashLayout] : [];
  const usedLayoutIndices = new Set();
  let uidCounter = 1;

  (profile.stash || []).forEach((rawEntry) => {
    const inst = normalizeEquipInstance(rawEntry, data);
    if (!inst) return;
    const def = data.itemMap[inst.id];
    if (!def) return;

    let matchIdx = savedLayout.findIndex(
      (entry, idx) =>
        !usedLayoutIndices.has(idx) &&
        entry.instId &&
        entry.instId === inst.instId &&
        canPlaceAt(grid, entry.x, entry.y, entry.w || def.w, entry.h || def.h)
    );
    if (matchIdx === -1) {
      matchIdx = savedLayout.findIndex(
        (entry, idx) =>
          !usedLayoutIndices.has(idx) &&
          entry.id === inst.id &&
          canPlaceAt(grid, entry.x, entry.y, entry.w || def.w, entry.h || def.h)
      );
    }

    const baseItem = {
      kind: "equipment",
      ...def,
      instId: inst.instId,
      rarity: inst.rarity,
      affixes: inst.affixes,
      icon: getSlotIcon(def.slot),
      uid: uidCounter++
    };

    if (matchIdx !== -1) {
      usedLayoutIndices.add(matchIdx);
      const entry = savedLayout[matchIdx];
      grid.items.push({
        ...baseItem,
        x: entry.x,
        y: entry.y,
        w: entry.w || def.w,
        h: entry.h || def.h,
        rotated: Boolean(entry.rotated)
      });
    } else {
      const spot = findAutoPlacement(grid, def.w, def.h);
      if (spot) {
        grid.items.push({
          ...baseItem,
          x: spot.x,
          y: spot.y,
          w: spot.w,
          h: spot.h,
          rotated: spot.rotated
        });
      }
    }
  });

  syncLobbyStashFromGrid(profile, grid);
  return grid;
}

export function syncLobbyStashFromGrid(profile, grid) {
  profile.stash = grid.items.map((it) => ({
    instId: it.instId,
    id: it.id,
    rarity: it.rarity,
    affixes: Array.isArray(it.affixes) ? it.affixes : []
  }));
  profile.stashLayout = grid.items.map((it) => ({
    instId: it.instId,
    id: it.id,
    x: it.x,
    y: it.y,
    w: it.w,
    h: it.h,
    rotated: Boolean(it.rotated)
  }));
}

export function autoSortLobbyStash(profile, data) {
  const grid = buildLobbyStashGrid(profile, data);
  autoSortGrid(grid);
  syncLobbyStashFromGrid(profile, grid);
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

export function addCharacterToAccount(account, classId, name, data) {
  if (account.characters.length >= MAX_CHARACTER_SLOTS) return null;
  const char = createCharacterFromClass(classId, name, data);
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
  const fresh = createCharacterFromClass(profile.classId, profile.name, data);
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

export function buildEquipmentDeckIds(profile, data) {
  const deck = [];
  getActiveEquippedItems(profile, data).forEach((item) => {
    if (Array.isArray(item.cards)) {
      item.cards.forEach((cid) => deck.push(cid));
    }
  });
  return deck;
}

export function calcBaseMaxHp(profile, data) {
  const cls = data.classMap[profile.classId] || data.classes[0];
  const eqStats = calcProfileEquipmentStats(profile, data);
  const hideoutBonus = getHideoutBonuses(profile, data).bonusHp || 0;
  return cls.baseHp + (eqStats.maxHp || 0) + hideoutBonus;
}

export function hasShieldEquipped(profile, data) {
  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const { offKey } = getWeaponSetKeys(activeSet);
  const off = getEquippedSlotInstance(profile, offKey, data);
  return Boolean(off && off.isShield);
}
