const SAVE_KEY = "crypt_extraction_save_v1";

export function createInitialProfile() {
  return {
    gold: 80,
    stash: ["wpn_greataxe_iron", "off_dagger_twin"],
    equipped: {
      weapon: "wpn_longsword_basic",
      offhand: "off_shield_basic",
      armor: "arm_chain_basic"
    },
    selectedSkills: ["skill_tactical_charge", "skill_hone_blade"],
    selectedPerks: ["perk_iron_counter", "perk_dark_eyes"],
    runsCleared: 0,
    runsFailed: 0
  };
}

export function loadProfile() {
  try {
    const saved = localStorage.getItem(SAVE_KEY);
    if (!saved) return createInitialProfile();
    const parsed = JSON.parse(saved);
    return { ...createInitialProfile(), ...parsed };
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

export function getEquippedItems(profile, data) {
  return [
    data.itemMap[profile.equipped.weapon],
    data.itemMap[profile.equipped.offhand],
    data.itemMap[profile.equipped.armor]
  ].filter(Boolean);
}

export function buildEquipmentDeckIds(profile, data) {
  const items = getEquippedItems(profile, data);
  const deck = [];
  items.forEach((item) => {
    item.cards.forEach((cid) => deck.push(cid));
  });
  return deck;
}

export function calcBaseMaxHp(profile, data) {
  const bonus = getEquippedItems(profile, data).reduce((s, it) => s + (it.bonusHp || 0), 0);
  return 45 + bonus;
}

export function hasShieldEquipped(profile, data) {
  const off = data.itemMap[profile.equipped.offhand];
  return Boolean(off && off.isShield);
}
