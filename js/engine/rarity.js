/**
 * 다크 판타지 6단계 등급 체계 (초라한 · 일반 · 고급 · 희귀 · 영웅 · 전설)
 * - poor:      초라한 (회색/검정) · GS 0  · 추가 옵션 0개
 * - common:    일반   (흰색)      · GS 12 · 추가 옵션 0개 (고정 스탯만)
 * - uncommon:  고급   (초록)      · GS 20 · 랜덤 추가 옵션 1개
 * - rare:      희귀   (파랑)      · GS 28 · 랜덤 추가 옵션 1개
 * - epic:      영웅   (보라)      · GS 52 · 랜덤 추가 옵션 2개
 * - legendary: 전설   (주황/금색) · GS 90 · 랜덤 추가 옵션 3개
 */
export const RARITY_TIERS = {
  poor: {
    id: "poor",
    label: "초라한",
    colorName: "회색",
    rank: 1,
    gearScore: 0,
    affixCount: 0,
    color: "#9ca3af",
    border: "#52525b"
  },
  common: {
    id: "common",
    label: "일반",
    colorName: "흰색",
    rank: 2,
    gearScore: 12,
    affixCount: 0,
    color: "#f8fafc",
    border: "#e2e8f0"
  },
  uncommon: {
    id: "uncommon",
    label: "고급",
    colorName: "초록",
    rank: 2.5,
    gearScore: 20,
    affixCount: 1,
    color: "#4ade80",
    border: "#22c55e"
  },
  rare: {
    id: "rare",
    label: "희귀",
    colorName: "파랑",
    rank: 3,
    gearScore: 28,
    affixCount: 1,
    color: "#60a5fa",
    border: "#3b82f6"
  },
  epic: {
    id: "epic",
    label: "영웅",
    colorName: "보라",
    rank: 4,
    gearScore: 52,
    affixCount: 2,
    color: "#c084fc",
    border: "#a855f7"
  },
  legendary: {
    id: "legendary",
    label: "전설",
    colorName: "금색",
    rank: 5,
    gearScore: 90,
    affixCount: 3,
    color: "#fb923c",
    border: "#f97316"
  }
};

export function normalizeRarity(raw) {
  if (!raw) return "common";
  return RARITY_TIERS[raw] ? raw : "common";
}

export function getRarityInfo(raw) {
  return RARITY_TIERS[normalizeRarity(raw)];
}

export function getRarityRank(raw) {
  return getRarityInfo(raw).rank;
}
