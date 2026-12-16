/**
 * 슬레이 더 스파이어 스타일 직업 전용 카드 보상 (3택 1) & 현재 덱 확인/제거 모달
 */
import { RARITY_META } from "../engine/cardRewards.js";
import { renderCardArtSvg, renderCardRarityGemSvg } from "./combatArt.js";
import { soundFx } from "../soundFx.js";

const TYPE_LABEL = {
  attack: "공격",
  defense: "방어",
  move: "이동",
  skill: "스킬",
  curse: "방해"
};

function renderDraftCardHtml(card, idx, accentColor, extraAttr = "") {
  const rarity = card.rarity || "common";
  const rLabel = (RARITY_META[rarity] && RARITY_META[rarity].label) || "일반";
  const rangeText = card.minRange ? `사거리 ${card.minRange}~${card.maxRange}칸` : "거리 무관";
  const typeLabel = TYPE_LABEL[card.type] || "카드";

  return `
    <button
      class="draft-card type-${card.type} rarity-${rarity}"
      style="--draft-accent:${accentColor};"
      data-draft-idx="${idx}"
      ${extraAttr}
    >
      <div class="draft-card-top">
        <span class="card-cost">${card.cost}</span>
        <span class="draft-rarity-pill rarity-${rarity} with-gem">${renderCardRarityGemSvg(rarity)} ${rLabel}</span>
      </div>

      <div class="draft-card-art-frame">${renderCardArtSvg(card)}</div>

      <div class="draft-card-body">
        <div class="draft-card-title">${card.name}</div>
        <div class="draft-card-meta">${typeLabel} · ${rangeText}${card.exhaust ? " · 소멸" : ""}</div>
        <div class="draft-card-desc">${card.desc}</div>
      </div>

      <div class="draft-card-cta">덱에 추가 ✦</div>
    </button>
  `;
}

export function showCardRewardModal({
  classDef,
  choices,
  enemyName,
  isElite = false,
  isBoss = false,
  skipGold = 10,
  onPick,
  onSkip
}) {
  const root = document.getElementById("modal-root");
  const accent = (classDef && classDef.themeColor) || "#e3963e";
  const tierBanner = isBoss
    ? "👑 보스 토벌 — 희귀 직업 카드 보상!"
    : isElite
    ? "💀 강적 처치 — 고급·희귀 직업 카드 보상!"
    : `🃏 ${classDef.name} 전용 카드 보상 (3택 1)`;

  root.classList.remove("hidden");
  root.innerHTML = `
    <div class="draft-modal-box fx-enter" style="--draft-accent:${accent};">
      <div class="draft-modal-head">
        <div>
          <span class="draft-class-tag">${classDef.icon} ${classDef.name} 전용 카드 풀</span>
          <h2>${tierBanner}</h2>
          <p class="muted" style="font-size:0.78rem;">
            <strong>${enemyName}</strong> 처치! 이번 탐험 덱에 합류시킬 전용 카드 1장을 고르세요.
          </p>
        </div>
      </div>

      <div class="draft-card-grid">
        ${choices.map((card, idx) => renderDraftCardHtml(card, idx, accent)).join("")}
      </div>

      <div class="draft-modal-footer">
        <button id="btn-skip-draft" class="draft-skip-btn">
          건너뛰기 (+${skipGold}G 획득) →
        </button>
      </div>
    </div>
  `;

  root.querySelectorAll("[data-draft-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const picked = choices[Number(btn.dataset.draftIdx)];
      soundFx.playConfirmOath();
      root.classList.add("hidden");
      root.innerHTML = "";
      if (onPick) onPick(picked);
    });
  });

  root.querySelector("#btn-skip-draft").addEventListener("click", () => {
    soundFx.playCoin();
    root.classList.add("hidden");
    root.innerHTML = "";
    if (onSkip) onSkip(skipGold);
  });
}

export function showDeckViewerModal({
  run,
  data,
  mode = "view", // "view" | "remove"
  removeCost = 30,
  onRemoveIndex,
  onClose
}) {
  const root = document.getElementById("modal-root");
  const classDef = data.classMap[run.classId] || data.classes[0];
  const accent = classDef.themeColor || "#e3963e";
  const isRemove = mode === "remove";
  const draftedCount = (run.draftedCardIds || []).length;

  const cardsHtml = run.deckIds
    .map((cid, idx) => {
      const c = data.cardMap[cid];
      if (!c) return "";
      const rarity = c.rarity || "common";
      const rLabel = (RARITY_META[rarity] && RARITY_META[rarity].label) || "일반";
      const rangeText = c.minRange ? `사거리 ${c.minRange}~${c.maxRange}` : "거리 무관";
      return `
        <button
          class="deck-mini-card type-${c.type} rarity-${rarity} ${isRemove ? "removable" : ""}"
          data-deck-idx="${idx}"
          ${isRemove ? "" : "disabled"}
          title="${c.desc}"
        >
          <div class="deck-mini-top">
            <span class="card-cost" style="width:20px;height:20px;font-size:0.72rem;">${c.cost}</span>
            <span class="draft-rarity-pill rarity-${rarity} with-gem">${renderCardRarityGemSvg(rarity)} ${rLabel}</span>
          </div>
          <div class="deck-mini-title">${c.icon} ${c.name}</div>
          <div class="deck-mini-range">${rangeText}${c.exhaust ? " · 소멸" : ""}</div>
          <div class="deck-mini-desc">${c.desc}</div>
          ${isRemove ? `<div class="deck-remove-cta">🗑️ 제거 (-${removeCost}G)</div>` : ""}
        </button>
      `;
    })
    .join("");

  root.classList.remove("hidden");
  root.innerHTML = `
    <div class="deck-modal-box fx-enter" style="--draft-accent:${accent};">
      <div class="draft-modal-head" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div>
          <h2>${isRemove ? `✂️ 덱에서 카드 1장 제거 (${removeCost}G)` : `🃏 현재 탐험 덱 (${run.deckIds.length}장)`}</h2>
          <p class="muted" style="font-size:0.76rem;">
            ${
              isRemove
                ? "불필요한 기본 카드를 제거해 덱 순환력을 높이세요. (이번 탐험 한정)"
                : `${classDef.icon} ${classDef.name} · 장비 시작 카드 + 이번 탐험 획득 전용 카드 ${draftedCount}장`
            }
          </p>
        </div>
        <button id="btn-close-deck" class="btn-danger">✕ 닫기</button>
      </div>

      <div class="deck-viewer-grid">${cardsHtml}</div>
    </div>
  `;

  const close = () => {
    root.classList.add("hidden");
    root.innerHTML = "";
    if (onClose) onClose();
  };

  root.querySelector("#btn-close-deck").addEventListener("click", () => {
    soundFx.playClick();
    close();
  });

  if (isRemove) {
    root.querySelectorAll("[data-deck-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.deckIdx);
        soundFx.playSteel();
        root.classList.add("hidden");
        root.innerHTML = "";
        if (onRemoveIndex) onRemoveIndex(idx);
      });
    });
  }
}
