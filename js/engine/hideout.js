import { rollEquipmentInstance } from "./equipmentStats.js";

/**
 * 하이드아웃(은신처) 시설 증축 · 제작 · 로그라이크 영구 보너스 계산 엔진
 */
export const DEFAULT_HIDEOUT_STATE = {
  brazier: 0,
  forge: 0,
  alchemy: 0,
  vault: 0,
  altar: 0,
  safebox: 0
};

export function ensureHideoutFields(profile) {
  if (!profile.hideout || typeof profile.hideout !== "object") {
    profile.hideout = { ...DEFAULT_HIDEOUT_STATE };
  } else {
    profile.hideout = { ...DEFAULT_HIDEOUT_STATE, ...profile.hideout };
  }
  if (!profile.materials || typeof profile.materials !== "object") {
    profile.materials = {};
  }
  if (!profile.supplies || typeof profile.supplies !== "object") {
    profile.supplies = { loot_potion: 0, loot_torch_oil: 0 };
  }
  return profile;
}

export function getTotalHideoutLevel(profile) {
  const h = profile.hideout || DEFAULT_HIDEOUT_STATE;
  return Object.values(h).reduce((sum, lv) => sum + (Number(lv) || 0), 0);
}

export function getHideoutBonuses(profile, data) {
  const bonuses = {
    bonusHp: 0,
    campfireHealBonus: 0,
    victoryTorchGain: 0,
    bonusAttackDamage: 0,
    startCombatBlock: 0,
    freePotions: 0,
    freeTorchOils: 0,
    consumableBonusRate: 1.0,
    bonusWeight: 0,
    goldBonusRate: 0,
    firstTurnBonusDraw: 0,
    altarHealBonus: 0,
    firstTurnBonusEnergy: 0,
    safeCols: 1,
    safeRows: 1
  };

  if (!profile || !data || !data.facilities) return bonuses;
  const h = profile.hideout || DEFAULT_HIDEOUT_STATE;

  data.facilities.forEach((fac) => {
    const lv = h[fac.id] || 0;
    if (lv <= 0) return;
    const lvDef = fac.levels.find((l) => l.level === lv) || fac.levels[lv - 1];
    if (!lvDef || !lvDef.effects) return;
    Object.entries(lvDef.effects).forEach(([k, val]) => {
      if (k === "consumableBonusRate" || k === "safeCols" || k === "safeRows") {
        bonuses[k] = Math.max(bonuses[k], val);
      } else {
        bonuses[k] = (bonuses[k] || 0) + val;
      }
    });
  });

  return bonuses;
}

export function hasRequiredMaterials(profile, reqMats = {}) {
  const owned = profile.materials || {};
  return Object.entries(reqMats).every(([mid, need]) => (owned[mid] || 0) >= need);
}

export function canUpgradeFacility(profile, facilityId, data) {
  ensureHideoutFields(profile);
  const fac = data.facilityMap[facilityId];
  if (!fac) return { ok: false, reason: "존재하지 않는 시설" };
  const curLv = profile.hideout[facilityId] || 0;
  const nextDef = fac.levels.find((l) => l.level === curLv + 1);
  if (!nextDef) return { ok: false, reason: "최대 레벨 달성", maxLevel: true };
  if (profile.gold < nextDef.gold) return { ok: false, reason: "골드 부족", nextDef };
  if (!hasRequiredMaterials(profile, nextDef.materials)) {
    return { ok: false, reason: "재료 부족", nextDef };
  }
  return { ok: true, nextDef };
}

export function upgradeFacility(profile, facilityId, data) {
  const check = canUpgradeFacility(profile, facilityId, data);
  if (!check.ok) return false;
  const { nextDef } = check;
  profile.gold -= nextDef.gold;
  Object.entries(nextDef.materials || {}).forEach(([mid, need]) => {
    profile.materials[mid] = Math.max(0, (profile.materials[mid] || 0) - need);
  });
  profile.hideout[facilityId] = nextDef.level;
  return true;
}

export function countUpgradeableFacilities(profile, data) {
  if (!profile || !data || !data.facilities) return 0;
  return data.facilities.filter((f) => canUpgradeFacility(profile, f.id, data).ok).length;
}

export function canCraftRecipe(profile, recipeId, data) {
  ensureHideoutFields(profile);
  const recipe = data.recipeMap[recipeId];
  if (!recipe) return { ok: false, reason: "알 수 없는 레시피" };
  const curFacLv = profile.hideout[recipe.reqFacility] || 0;
  if (curFacLv < recipe.reqLevel) {
    const fac = data.facilityMap[recipe.reqFacility];
    return { ok: false, reason: `${fac ? fac.name : "시설"} Lv.${recipe.reqLevel} 필요`, locked: true };
  }
  if (recipe.resultKind === "supply") {
    const curCount = profile.supplies[recipe.resultId] || 0;
    if (curCount >= 3) return { ok: false, reason: "최대 3개 보유 중" };
  }
  if (profile.gold < recipe.gold) return { ok: false, reason: "골드 부족" };
  if (!hasRequiredMaterials(profile, recipe.materials)) return { ok: false, reason: "재료 부족" };
  return { ok: true, recipe };
}

export function craftRecipe(profile, recipeId, data) {
  const check = canCraftRecipe(profile, recipeId, data);
  if (!check.ok) return false;
  const { recipe } = check;
  profile.gold -= recipe.gold;
  Object.entries(recipe.materials || {}).forEach(([mid, need]) => {
    profile.materials[mid] = Math.max(0, (profile.materials[mid] || 0) - need);
  });

  if (recipe.resultKind === "supply") {
    profile.supplies[recipe.resultId] = (profile.supplies[recipe.resultId] || 0) + 1;
  } else if (recipe.resultKind === "equipment") {
    const eqDef = data.itemMap[recipe.resultId];
    if (eqDef) profile.stash.push(rollEquipmentInstance(eqDef));
  }
  return true;
}

export function sellMaterial(profile, matId, qty, data) {
  ensureHideoutFields(profile);
  const mat = data.materialMap[matId];
  const owned = profile.materials[matId] || 0;
  if (!mat || owned < qty || qty <= 0) return 0;
  profile.materials[matId] = owned - qty;
  const earned = mat.value * qty;
  profile.gold += earned;
  return earned;
}
