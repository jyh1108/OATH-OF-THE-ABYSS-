import {
  DEFAULT_HIDEOUT_STATE,
  ensureHideoutFields,
  getHideoutBonuses
} from "./engine/hideout.js";

const ACCOUNT_KEY_PREFIX = "oath_abyss_account_v3_";
const LEGACY_V2_KEY = "oath_abyss_save_v2";
const LEGACY_V1_KEY = "crypt_extraction_save_v1";
export const MAX_CHARACTER_SLOTS = 4;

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
      armor: "arm_chain_basic"
    },
    defaultSkills: ["skill_tactical_charge", "skill_hone_blade"],
    defaultPerks: ["perk_iron_counter", "perk_weapon_master"]
  };

  const trimmed = (rawName || "").trim().slice(0, 14);
  const fallbackName =
    (cls.suggestedNames && cls.suggestedNames[0]) || cls.name || "심연의 서약자";

  return {
    id: makeCharId(),
    name: trimmed || fallbackName,
    classId: cls.id,
    createdAt: Date.now(),
    gold: cls.startingGold ?? 90,
    stash: [...(cls.startingStash || [])],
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
    equipped: {
      weapon: cls.starter.weapon,
      offhand: cls.starter.offhand,
      armor: cls.starter.armor
    },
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
  const merged = {
    ...base,
    ...rawChar,
    id: rawChar.id || makeCharId(),
    name: rawChar.name || base.name,
    stash: Array.isArray(rawChar.stash) ? rawChar.stash : base.stash,
    equipped: { ...base.equipped, ...(rawChar.equipped || {}) },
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

    // 기존 v0.5/v0.6 단일 세이브가 남아있다면 첫 캐릭터로 자연스럽게 마이그레이션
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
    // ignore storage parse errors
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
    // ignore quota errors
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

export function getEquippedItems(profile, data) {
  return [
    data.itemMap[profile.equipped.weapon],
    data.itemMap[profile.equipped.offhand],
    data.itemMap[profile.equipped.armor]
  ].filter(Boolean);
}

export function buildEquipmentDeckIds(profile, data) {
  const deck = [];
  getEquippedItems(profile, data).forEach((item) => {
    item.cards.forEach((cid) => deck.push(cid));
  });
  return deck;
}

export function calcBaseMaxHp(profile, data) {
  const cls = data.classMap[profile.classId] || data.classes[0];
  const gearBonus = getEquippedItems(profile, data).reduce((s, it) => s + (it.bonusHp || 0), 0);
  const hideoutBonus = getHideoutBonuses(profile, data).bonusHp || 0;
  return cls.baseHp + gearBonus + hideoutBonus;
}

export function hasShieldEquipped(profile, data) {
  const off = data.itemMap[profile.equipped.offhand];
  return Boolean(off && off.isShield);
}
