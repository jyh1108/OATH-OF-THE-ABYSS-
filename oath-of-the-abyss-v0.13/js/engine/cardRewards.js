/**
 * 슬레이 더 스파이어 스타일 직업 전용 카드 드래프트 & 희귀도 추첨 엔진
 * - 각 직업은 자신의 classId에 해당하는 전용 카드 풀에서만 보상 카드를 획득합니다.
 */
export const RARITY_META = {
  starter:  { label: "기본", price: 25 },
  common:   { label: "일반", price: 35 },
  uncommon: { label: "고급", price: 50 },
  rare:     { label: "희귀", price: 75 },
  curse:    { label: "방해", price: 0 }
};

export function getClassRewardPool(classId, data) {
  return (data.cards || []).filter(
    (c) => c.classId === classId && c.rewardable === true
  );
}

function rollRarityTier({ floor = 1, isElite = false, isBoss = false }) {
  const r = Math.random();
  if (isBoss) {
    return r < 0.65 ? "rare" : "uncommon";
  }
  if (isElite) {
    if (r < 0.28) return "rare";
    if (r < 0.78) return "uncommon";
    return "common";
  }
  // 일반 전투 (층이 깊어질수록 고급·희귀 확률 상승)
  const rareChance = 0.08 + (floor - 1) * 0.05;
  const uncommonChance = 0.30 + (floor - 1) * 0.06;
  if (r < rareChance) return "rare";
  if (r < rareChance + uncommonChance) return "uncommon";
  return "common";
}

/**
 * 현재 직업 전용 카드 풀에서 중복 없이 count장 (기본 3택 1) 추첨
 */
export function rollClassCardChoices({
  classId,
  data,
  count = 3,
  floor = 1,
  isElite = false,
  isBoss = false
}) {
  const pool = getClassRewardPool(classId, data);
  if (pool.length <= count) return [...pool];

  const byRarity = {
    common: pool.filter((c) => c.rarity === "common"),
    uncommon: pool.filter((c) => c.rarity === "uncommon"),
    rare: pool.filter((c) => c.rarity === "rare")
  };

  const chosen = [];
  const chosenIds = new Set();

  let guard = 0;
  while (chosen.length < count && guard < 40) {
    guard++;
    const tier = rollRarityTier({ floor, isElite, isBoss });
    const candidates = (byRarity[tier] || []).filter((c) => !chosenIds.has(c.id));
    const fallback = pool.filter((c) => !chosenIds.has(c.id));
    const source = candidates.length > 0 ? candidates : fallback;
    if (source.length === 0) break;

    const picked = source[Math.floor(Math.random() * source.length)];
    chosen.push(picked);
    chosenIds.add(picked.id);
  }

  return chosen;
}

/**
 * 던전 떠돌이 상인용 직업 전용 카드 매물 생성 (가격 포함)
 */
export function rollMerchantClassCards({ classId, data, count = 2, floor = 1 }) {
  const cards = rollClassCardChoices({
    classId,
    data,
    count,
    floor,
    isElite: floor >= 2,
    isBoss: false
  });
  return cards.map((card) => ({
    card,
    price: (RARITY_META[card.rarity] && RARITY_META[card.rarity].price) || 40,
    sold: false
  }));
}
