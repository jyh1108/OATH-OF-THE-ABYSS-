/**
 * 다크 판타지 5단계 등급 체계 (초라한 · 일반 · 희귀 · 영웅 · 전설)
 * - poor:      초라한 (검정) · GS 0  · 추가 옵션 0개
 * - common:    일반   (흰색) · GS 12 · 추가 옵션 0개 (고정 스탯만)
 * - rare:      희귀   (파랑) · GS 28 · 랜덤 추가 옵션 1개
 * - epic:      영웅   (보라) · GS 52 · 랜덤 추가 옵션 2개
 * - legendary: 전설   (주황) · GS 90 · 랜덤 추가 옵션 3개
 */
export const RARITY_TIERS = {
  poor: {
    id: "poor",
    label: "초라한",
    colorName: "검정",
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
    colorName: "주황",
    rank: 5,
    gearScore: 90,
    affixCount: 3,
    color: "#fb923c",
    border: "#f97316"
  }
};

export function normalizeRarity(raw) {
  if (!raw) return "common";
  if (raw === "uncommon") return "common";
  return RARITY_TIERS[raw] ? raw : "common";
}

export function getRarityInfo(raw) {
  return RARITY_TIERS[normalizeRarity(raw)];
}

export function getRarityRank(raw) {
  return getRarityInfo(raw).rank;
}
