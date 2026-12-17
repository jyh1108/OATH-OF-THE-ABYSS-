/**
 * 전 6직업 공용 캐릭터 레벨(Lv.1~30) · 포인트 퍽 트리(5pt 티어 해금) · 10레벨 단위 핵심 퍽(3택 1) 엔진 (v0.68)
 */

export const MAX_CHAR_LEVEL = 30;
export const KEYSTONE_LEVELS = [10, 20, 30];

export function getXpForNextLevel(level = 1) {
  const lv = Math.max(1, Math.min(MAX_CHAR_LEVEL, Number(level) || 1));
  if (lv >= MAX_CHAR_LEVEL) return 0;
  return Math.round(80 + (lv - 1) * 28);
}

/**
 * 레벨에 따른 총 퍽 포인트 계산:
 * - Lv.1 시작 1pt, 홀수 레벨마다 +1pt (Lv.10 = 5pt → 2티어 해금, Lv.20 = 10pt → 3티어 해금, Lv.30 = 15pt)
 * - 총 27pt 용량의 트리에서 15pt를 전략적으로 분배하는 구조
 */
export function getTotalPerkPointsForLevel(level = 1) {
  const lv = Math.max(1, Math.min(MAX_CHAR_LEVEL, Number(level) || 1));
  return Math.min(15, Math.ceil(lv / 2));
}

export function getClassPerkTree(classId, data) {
  if (!classId || !data || !data.classPerkTrees) return null;
  return data.classPerkTrees[classId] || null;
}

export function ensurePerkTreeFields(profile, data = null) {
  if (!profile) return profile;
  const lv = Math.max(1, Math.min(MAX_CHAR_LEVEL, Math.floor(Number(profile.level) || 1)));
  profile.level = lv;
  profile.xp = lv >= MAX_CHAR_LEVEL ? 0 : Math.max(0, Math.floor(Number(profile.xp) || 0));
  if (!profile.perkPointsSpent || typeof profile.perkPointsSpent !== "object") {
    profile.perkPointsSpent = {};
  }
  if (!profile.selectedKeystones || typeof profile.selectedKeystones !== "object") {
    profile.selectedKeystones = { "10": null, "20": null, "30": null };
  }

  // 트리 유효성 정리 (레벨 다운 테스트나 세이브 정합성 보장)
  const tree = data ? getClassPerkTree(profile.classId, data) : null;
  if (tree) {
    const maxPts = getTotalPerkPointsForLevel(profile.level);
    const validNodes = {};
    (tree.tiers || []).forEach((t) => {
      (t.nodes || []).forEach((n) => {
        validNodes[n.id] = { tier: t, node: n };
      });
    });

    const cleaned = {};
    let totalSpent = 0;
    // 티어 순서대로 유효한 포인트만 유지
    (tree.tiers || []).forEach((tier) => {
      const unlocked = totalSpent >= (tier.minSpent || 0);
      if (!unlocked) return;
      (tier.nodes || []).forEach((node) => {
        const raw = Math.max(0, Math.floor(Number(profile.perkPointsSpent[node.id]) || 0));
        const cap = Math.min(node.maxPoints || 3, Math.max(0, maxPts - totalSpent));
        const val = Math.min(raw, cap);
        if (val > 0) {
          cleaned[node.id] = val;
          totalSpent += val;
        }
      });
    });
    profile.perkPointsSpent = cleaned;

    KEYSTONE_LEVELS.forEach((reqLv) => {
      const kStr = String(reqLv);
      const picked = profile.selectedKeystones[kStr] || null;
      const list = (tree.keystones && tree.keystones[kStr]) || [];
      const exists = picked && list.some((k) => k.id === picked);
      if (profile.level < reqLv || !exists) {
        profile.selectedKeystones[kStr] = null;
      }
    });
  }
  return profile;
}

export function getSpentPerkPoints(profile, data = null) {
  if (!profile || !profile.perkPointsSpent) return 0;
  const tree = data ? getClassPerkTree(profile.classId, data) : null;
  if (!tree) {
    return Object.values(profile.perkPointsSpent).reduce((s, v) => s + (Number(v) || 0), 0);
  }
  let sum = 0;
  (tree.tiers || []).forEach((t) => {
    (t.nodes || []).forEach((n) => {
      sum += Math.max(0, Math.floor(Number(profile.perkPointsSpent[n.id]) || 0));
    });
  });
  return sum;
}

export function getAvailablePerkPoints(profile, data = null) {
  const total = getTotalPerkPointsForLevel(profile && profile.level ? profile.level : 1);
  const spent = getSpentPerkPoints(profile, data);
  return Math.max(0, total - spent);
}

export function getTierSpentBefore(profile, tree, targetTierIndex) {
  if (!profile || !tree || !Array.isArray(tree.tiers)) return 0;
  let sum = 0;
  for (let i = 0; i < targetTierIndex && i < tree.tiers.length; i++) {
    (tree.tiers[i].nodes || []).forEach((n) => {
      sum += Math.max(0, Math.floor(Number((profile.perkPointsSpent && profile.perkPointsSpent[n.id]) || 0)));
    });
  }
  return sum;
}

export function isTierUnlocked(profile, tree, tierIndex) {
  if (!tree || !tree.tiers || !tree.tiers[tierIndex]) return false;
  const minSpent = tree.tiers[tierIndex].minSpent || 0;
  if (minSpent <= 0) return true;
  return getSpentPerkPoints(profile, { classPerkTrees: { [profile.classId]: tree } }) >= minSpent;
}

export function canInvestPerkNode(profile, nodeId, data) {
  ensurePerkTreeFields(profile, data);
  const tree = getClassPerkTree(profile.classId, data);
  if (!tree) return { ok: false, reason: "직업 퍽 트리 없음" };
  if (getAvailablePerkPoints(profile, data) <= 0) {
    return { ok: false, reason: "남은 퍽 포인트 부족" };
  }
  for (let ti = 0; ti < (tree.tiers || []).length; ti++) {
    const tier = tree.tiers[ti];
    const node = (tier.nodes || []).find((n) => n.id === nodeId);
    if (!node) continue;
    const totalSpent = getSpentPerkPoints(profile, data);
    if (totalSpent < (tier.minSpent || 0)) {
      return { ok: false, reason: `누적 ${tier.minSpent}pt 투자 시 해금` };
    }
    const cur = Math.max(0, Math.floor(Number(profile.perkPointsSpent[nodeId]) || 0));
    if (cur >= (node.maxPoints || 3)) {
      return { ok: false, reason: "최대 투자 완료" };
    }
    return { ok: true, reason: "" };
  }
  return { ok: false, reason: "노드를 찾을 수 없음" };
}

export function investPerkNode(profile, nodeId, data) {
  const chk = canInvestPerkNode(profile, nodeId, data);
  if (!chk.ok) return false;
  profile.perkPointsSpent[nodeId] = (Number(profile.perkPointsSpent[nodeId]) || 0) + 1;
  return true;
}

export function refundPerkNode(profile, nodeId, data) {
  ensurePerkTreeFields(profile, data);
  const cur = Math.max(0, Math.floor(Number(profile.perkPointsSpent[nodeId]) || 0));
  if (cur <= 0) return false;
  const next = cur - 1;
  if (next === 0) delete profile.perkPointsSpent[nodeId];
  else profile.perkPointsSpent[nodeId] = next;
  // 상위 티어 해금 조건이 깨졌다면 자동 정리
  ensurePerkTreeFields(profile, data);
  return true;
}

export function resetClassPerkPoints(profile, data) {
  ensurePerkTreeFields(profile, data);
  profile.perkPointsSpent = {};
  return true;
}

export function selectKeystonePerk(profile, reqLevel, keystoneId, data) {
  ensurePerkTreeFields(profile, data);
  const tree = getClassPerkTree(profile.classId, data);
  if (!tree) return false;
  const lvNum = Number(reqLevel);
  const kStr = String(lvNum);
  if (profile.level < lvNum) return false;
  const list = (tree.keystones && tree.keystones[kStr]) || [];
  if (!list.some((k) => k.id === keystoneId)) return false;
  profile.selectedKeystones[kStr] = profile.selectedKeystones[kStr] === keystoneId ? null : keystoneId;
  return true;
}

export function getActiveKeystoneIds(profile, data = null) {
  if (!profile || !profile.selectedKeystones) return [];
  const tree = data ? getClassPerkTree(profile.classId, data) : null;
  if (data && !tree) return [];
  const out = [];
  KEYSTONE_LEVELS.forEach((lv) => {
    if ((profile.level || 1) >= lv) {
      const id = profile.selectedKeystones[String(lv)];
      if (id) out.push(id);
    }
  });
  return out;
}

/**
 * 현재 캐릭터의 직업 퍽 트리 포인트 보너스 합산 계산
 */

export function getActiveKeystoneObjects(profile, data) {
  const tree = getClassPerkTree(profile && profile.classId, data);
  if (!tree) return [];
  const ids = getActiveKeystoneIds(profile, data);
  const ksMap = {};
  Object.values(tree.keystones || {}).forEach((arr) => {
    (arr || []).forEach((k) => { ksMap[k.id] = k; });
  });
  return ids.map((id) => ksMap[id]).filter(Boolean);
}

export function calcPerkTreeBonuses(profile, data) {
  const b = {
    bonusHp: 0,
    bonusWeight: 0,
    startCombatBlock: 0,
    blockCardBonus: 0,
    wallCrashBonus: 0,
    heavyAttackBonus: 0,
    startCombatThorns: 0,
    retainBlockCap: 0,
    victoryHeal: 0,
    bonusSwift: 0,
    goldBonusPct: 0,
    ambushBonusDamage: 0,
    startCombatPoison: 0,
    fleeBonusPct: 0,
    moveBlockBonus: 0,
    poisonBonusDamage: 0,
    victoryTorchGain: 0,
    healCardBonus: 0,
    torchSavePct: 0,
    startCombatBurn: 0,
    magicDamageBonus: 0,
    smiteExtraDamage: 0,
    burnBonusDamage: 0,
    rangedBonusDamage: 0,
    markBonusDamage: 0,
    siegeLoadBonusDamage: 0,
    startCombatRage: 0,
    startCombatBleed: 0,
    lifestealBonusPct: 0,
    bleedBonusDamage: 0,
    selfHarmBlockBonus: 0,
    startCombatRunes: 0,
    runeSpendDmgPct: 0,
    runeSpendBlock: 0,
    activeKeystones: []
  };
  if (!profile || !data) return b;
  const tree = getClassPerkTree(profile.classId, data);
  if (!tree) return b;

  ensurePerkTreeFields(profile, data);
  (tree.tiers || []).forEach((tier) => {
    (tier.nodes || []).forEach((node) => {
      const pts = Math.max(0, Math.floor(Number(profile.perkPointsSpent[node.id]) || 0));
      if (pts <= 0) return;
      const key = node.effectKey;
      const val = pts * (Number(node.perPointValue) || 0);
      if (key in b && typeof b[key] === "number") {
        b[key] += val;
      }
    });
  });
  b.activeKeystones = getActiveKeystoneIds(profile, data);
  return b;
}

/**
 * 경험치 획득 및 레벨업 처리
 */
export function grantCharacterXp(profile, amount, data = null) {
  ensurePerkTreeFields(profile, data);
  const gain = Math.max(0, Math.floor(Number(amount) || 0));
  const beforeLevel = profile.level;
  const beforePts = getTotalPerkPointsForLevel(beforeLevel);
  if (gain <= 0 || profile.level >= MAX_CHAR_LEVEL) {
    return { gainedXp: 0, leveledUp: false, beforeLevel, afterLevel: profile.level, newPerkPoints: 0 };
  }

  profile.xp += gain;
  while (profile.level < MAX_CHAR_LEVEL) {
    const need = getXpForNextLevel(profile.level);
    if (profile.xp < need) break;
    profile.xp -= need;
    profile.level += 1;
  }
  if (profile.level >= MAX_CHAR_LEVEL) {
    profile.level = MAX_CHAR_LEVEL;
    profile.xp = 0;
  }
  const afterPts = getTotalPerkPointsForLevel(profile.level);
  return {
    gainedXp: gain,
    leveledUp: profile.level > beforeLevel,
    beforeLevel,
    afterLevel: profile.level,
    newPerkPoints: Math.max(0, afterPts - beforePts)
  };
}

export function calcCombatVictoryXp(enemyDefs = [], floor = 1, mode = "normal") {
  const floorMult = floor >= 3 ? 1.7 : floor === 2 ? 1.35 : 1.0;
  const modeMult = mode === "highroller" ? 1.3 : 1.0;
  let base = 0;
  (enemyDefs || []).forEach((d) => {
    if (!d) return;
    if (d.isBoss) base += 140;
    else if (d.isElite) base += 65;
    else base += 30;
  });
  return Math.max(20, Math.round(base * floorMult * modeMult));
}

export function calcExtractionBonusXp(floor = 1, mode = "normal") {
  const modeMult = mode === "highroller" ? 1.3 : 1.0;
  return Math.round((80 + Math.max(1, floor) * 35) * modeMult);
}

/**
 * 테스트 전용: 캐릭터 레벨 직접 설정 (+1, +5, +10, Lv.30, Lv.1 초기화)
 */
export function setCharacterLevelForTest(profile, targetLevel, data = null) {
  ensurePerkTreeFields(profile, data);
  const clamped = Math.max(1, Math.min(MAX_CHAR_LEVEL, Math.floor(Number(targetLevel) || 1)));
  profile.level = clamped;
  profile.xp = 0;
  ensurePerkTreeFields(profile, data);
  return profile.level;
}
