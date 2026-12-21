/**
 * 슬레이 더 스파이어 스타일 직업 전용 카드 드래프트 & 4단계 희귀도 추첨 엔진 (v1.04)
 * - 장비 등급 체계와 색상·명칭 완전 통일:
 *   · starter / common : 기본 / 일반 (백은·흰색)
 *   · rare             : 희귀        (사파이어 파랑)
 *   · epic             : 영웅        (자수정 보라)
 *   · legendary        : 전설        (태양 황금·주황)
 *   · signature        : 고유        (백금 프리즘)
 */
export const RARITY_META = {
  starter:   { label: "기본", price: 25,  color: "#e2e8f0" },
  common:    { label: "일반", price: 35,  color: "#f1f5f9" },
  uncommon:  { label: "희귀", price: 50,  color: "#60a5fa" }, // 하위 호환 alias
  rare:      { label: "희귀", price: 50,  color: "#60a5fa" },
  epic:      { label: "영웅", price: 75,  color: "#c084fc" },
  legendary: { label: "전설", price: 105, color: "#fb923c" },
  signature: { label: "고유", price: 0,   color: "#fef08a" },
  curse:     { label: "방해", price: 0,   color: "#94a3b8" }
};

export function getClassRewardPool(classId, data) {
  return (data.cards || []).filter(
    (c) => c.classId === classId && c.rewardable === true
  );
}

function rollRarityTier({ floor = 1, isElite = false, isBoss = false }) {
  const r = Math.random();
  if (isBoss) {
    if (r < 0.35) return "legendary";
    if (r < 0.80) return "epic";
    return "rare";
  }
  if (isElite) {
    if (r < 0.12) return "legendary";
    if (r < 0.36) return "epic";
    if (r < 0.82) return "rare";
    return "common";
  }
  // 일반 전투 (층이 깊어질수록 희귀·영웅·전설 확률 상승)
  const legChance = 0.03 + (floor - 1) * 0.03;
  const epicChance = 0.08 + (floor - 1) * 0.04;
  const rareChance = 0.30 + (floor - 1) * 0.05;
  if (r < legChance) return "legendary";
  if (r < legChance + epicChance) return "epic";
  if (r < legChance + epicChance + rareChance) return "rare";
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
    rare: pool.filter((c) => c.rarity === "rare" || c.rarity === "uncommon"),
    epic: pool.filter((c) => c.rarity === "epic"),
    legendary: pool.filter((c) => c.rarity === "legendary")
  };

  const chosen = [];
  const chosenIds = new Set();

  let guard = 0;
  while (chosen.length < count && guard < 50) {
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
