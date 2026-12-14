const SAVE_KEY = "oath_abyss_save_v2";
const LEGACY_KEY = "crypt_extraction_save_v1";

export function createInitialProfile() {
  return {
    classId: "iron_mercenary",
    gold: 90,
    stash: ["wpn_greataxe_iron", "off_dagger_twin"],
    equipped: {
      weapon: "wpn_longsword_basic",
      offhand: "off_shield_basic",
      armor: "arm_chain_basic"
    },
    selectedSkills: ["skill_tactical_charge", "skill_hone_blade"],
    selectedPerks: ["perk_iron_counter", "perk_dark_eyes"],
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

export function loadProfile() {
  try {
    const saved = localStorage.getItem(SAVE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const base = createInitialProfile();
      return {
        ...base,
        ...parsed,
        questStats: { ...base.questStats, ...(parsed.questStats || {}) },
        claimedQuests: Array.isArray(parsed.claimedQuests) ? parsed.claimedQuests : []
      };
    }

    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const old = JSON.parse(legacy);
      const migrated = {
        ...createInitialProfile(),
        gold: old.gold ?? 90,
        stash: Array.isArray(old.stash) ? old.stash : [],
        runsCleared: old.runsCleared ?? 0,
        runsFailed: old.runsFailed ?? 0
      };
      saveProfile(migrated);
      return migrated;
    }
    return createInitialProfile();
  } catch {
    return createInitialProfile();
  }
}

export function saveProfile(profile) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(profile));
}

export function resetProfile() {
  const fresh = createInitialProfile();
  saveProfile(fresh);
  return fresh;
}

export function switchClass(profile, newClassId, data) {
  const cls = data.classMap[newClassId];
  if (!cls || profile.classId === newClassId) return;

  ["weapon", "offhand", "armor"].forEach((slot) => {
    const cur = data.itemMap[profile.equipped[slot]];
    if (cur && !cur.freeBasic) profile.stash.push(cur.id);
    profile.equipped[slot] = cls.starter[slot];
  });

  profile.classId = newClassId;
  profile.selectedSkills = [...cls.defaultSkills];
  profile.selectedPerks = [...cls.defaultPerks];
  saveProfile(profile);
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
  const bonus = getEquippedItems(profile, data).reduce((s, it) => s + (it.bonusHp || 0), 0);
  return cls.baseHp + bonus;
}

export function hasShieldEquipped(profile, data) {
  const off = data.itemMap[profile.equipped.offhand];
  return Boolean(off && off.isShield);
}
