/**
 * 슬레이 더 스파이어 스타일 직업 전용 카드 보상 (3택 1) & 현재 덱 확인/제거 모달 (v0.52)
 * - 전투 손패와 통일된 3:4 세로형 고딕 수집 카드 디자인 (이중 금테 · 코스트 메달 · 등급 보석 · 일러스트 · 양피지)
 */
import { RARITY_META } from "../engine/cardRewards.js";
import { renderCardArtSvg, renderCardRarityGemSvg } from "./combatArt.js";
import { soundFx } from "../soundFx.js";
import { fitCardsInContainer } from "./cardTextFit.js";

const TYPE_LABEL = {
  attack: "공격",
  defense: "방어",
  move: "이동",
  skill: "스킬",
  curse: "방해"
};

export function renderMerchantCardSlotHtml(offer, idx, accentColor, totalGold) {
  const card = offer.card;
  const rarity = card.rarity || "common";
  const rLabel = (RARITY_META[rarity] && RARITY_META[rarity].label) || "일반";
  const rangeText = card.minRange ? `${card.minRange}~${card.maxRange}칸` : "전체";
  const typeLabel = TYPE_LABEL[card.type] || "카드";
  const isSold = Boolean(offer.sold);
  const canAfford = !isSold && totalGold >= offer.price;
  const btnText = isSold
    ? "✔ 구매 완료"
    : canAfford
    ? `<img class="m-btn-ico" src="./assets/icons/icon_gold.png" alt="" /><span>${offer.price}G 구매</span>`
    : `<img class="m-btn-ico is-dim" src="./assets/icons/icon_gold.png" alt="" /><span>🔒 ${offer.price}G</span>`;

  return `
    <div class="merchant-card-slot ${isSold ? "is-sold" : ""} ${!canAfford && !isSold ? "is-unaffordable" : ""}">
      <button
        type="button"
        class="draft-card gothic-reward-card merchant-shop-card type-${card.type} rarity-${rarity} ${isSold ? "sold" : ""}"
        style="--draft-accent:${accentColor};"
        data-buy-mcard="${idx}"
        ${canAfford ? "" : "disabled"}
        title="${card.name} — ${offer.price}G"
      >
        <span class="reward-tier-shimmer" aria-hidden="true"></span>
        <span class="reward-gem-cost">${card.cost}</span>
        <span class="reward-top-gem">${renderCardRarityGemSvg(rarity)}</span>

        <div class="reward-art-frame">
          ${renderCardArtSvg(card)}
        </div>

        <div class="reward-name-ribbon">${card.name}</div>

        <div class="reward-body-parchment">
          <div class="reward-meta-line">${typeLabel} · <span class="reward-rarity-word rarity-${rarity}">${rLabel}</span> · ${rangeText}${card.exhaust ? " · 소멸" : ""}</div>
          <p class="reward-desc-text">${card.desc}</p>
        </div>

        ${isSold ? `<div class="merchant-sold-stamp">SOLD</div>` : ""}
      </button>

      <button
        type="button"
        class="merchant-price-btn ${isSold ? "is-sold" : canAfford ? "is-buyable" : "is-locked"}"
        data-buy-mcard="${idx}"
        ${canAfford ? "" : "disabled"}
      >
        ${btnText}
      </button>
    </div>
  `;
}

function renderDraftCardHtml(card, idx, accentColor, extraAttr = "") {
  const rarity = card.rarity || "common";
  const rLabel = (RARITY_META[rarity] && RARITY_META[rarity].label) || "일반";
  const rangeText = card.minRange ? `${card.minRange}~${card.maxRange}칸` : "전체";
  const typeLabel = TYPE_LABEL[card.type] || "카드";
  const rangeIco = card.damageKind === "magic" ? "🔮" : card.damage ? "⚔️" : "";

  return `
    <div class="reward-card-slot">
      <button
        type="button"
        class="draft-card gothic-reward-card type-${card.type} rarity-${rarity}"
        style="--draft-accent:${accentColor};"
        data-draft-idx="${idx}"
        ${extraAttr}
      >
        <span class="reward-tier-shimmer" aria-hidden="true"></span>
        <span class="reward-gem-cost">${card.cost}</span>
        <span class="reward-top-gem">${renderCardRarityGemSvg(rarity)}</span>

        <div class="reward-art-frame">
          ${renderCardArtSvg(card)}
        </div>

        <div class="reward-name-ribbon">${card.name}</div>

        <div class="reward-body-parchment">
          <div class="reward-meta-line">${typeLabel} · <span class="reward-rarity-word rarity-${rarity}">${rLabel}</span> · ${rangeText}${card.exhaust ? " · 소멸" : ""}</div>
          <p class="reward-desc-text">${card.desc}</p>
        </div>

        <div class="reward-card-cta">✦ 덱에 추가</div>
      </button>
    </div>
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
    ? "👑 보스 토벌 — 영웅·전설 직업 카드 보상!"
    : isElite
    ? "💀 강적 처치 — 희귀·영웅·전설 카드 보상!"
    : `🃏 ${classDef.name} 전용 카드 보상`;

  root.classList.remove("hidden");
  root.innerHTML = `
    <div class="draft-modal-box fx-enter" style="--draft-accent:${accent};">
      <div class="draft-modal-head">
        <div class="draft-head-row">
          <span class="draft-class-tag">${classDef.icon} ${classDef.name}</span>
          <h2>${tierBanner}</h2>
        </div>
        <p class="muted draft-head-sub">
          <strong>${enemyName}</strong> 처치! 덱에 합류시킬 카드 1장을 선택하세요.
        </p>
      </div>

      <div class="draft-card-stage">
        ${choices.map((card, idx) => renderDraftCardHtml(card, idx, accent)).join("")}
      </div>

      <div class="draft-modal-footer">
        <button id="btn-skip-draft" class="draft-skip-btn">
          건너뛰기 (+${skipGold}G 획득) →
        </button>
      </div>
    </div>
  `;

  fitCardsInContainer(root);
  requestAnimationFrame(() => fitCardsInContainer(root));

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
  const sigCard = run.signatureCardId && data.cardMap ? data.cardMap[run.signatureCardId] : null;
  const sigCardHtml =
    sigCard && !isRemove
      ? `
        <button
          type="button"
          class="deck-mini-card gothic-mini-card type-${sigCard.type} rarity-signature is-signature"
          disabled
          title="${sigCard.name} — ${sigCard.desc}"
        >
          <span class="reward-gem-cost mini">${sigCard.cost}</span>
          <span class="reward-top-gem mini">${renderCardRarityGemSvg("signature")}</span>
          <div class="deck-mini-art">
            ${renderCardArtSvg(sigCard)}
          </div>
          <div class="reward-name-ribbon mini">${sigCard.name}</div>
          <div class="reward-body-parchment mini">
            <div class="card-meta-mini"><span class="card-sig-tag">✦고유·보존·소멸</span></div>
            <p class="deck-mini-desc">${String(sigCard.desc || "").replace(/^선천성\s*·\s*보존\s*·\s*소멸\.\s*/, "")}</p>
          </div>
        </button>
      `
      : "";

  const cardsHtml = sigCardHtml + run.deckIds
    .map((cid, idx) => {
      const c = data.cardMap[cid];
      if (!c) return "";
      const rarity = c.rarity || "common";
      const rLabel = (RARITY_META[rarity] && RARITY_META[rarity].label) || "일반";
      const rangeText = c.minRange ? `${c.minRange}~${c.maxRange}칸` : "전체";
      const rangeIco = c.damageKind === "magic" ? "🔮" : c.damage ? "⚔️" : "";
      return `
        <button
          type="button"
          class="deck-mini-card gothic-mini-card type-${c.type} rarity-${rarity} ${isRemove ? "removable" : ""}"
          data-deck-idx="${idx}"
          ${isRemove ? "" : "disabled"}
          title="${c.name} — ${c.desc}"
        >
          <span class="reward-gem-cost mini">${c.cost}</span>
          <span class="reward-top-gem mini">${renderCardRarityGemSvg(rarity)}</span>
          <div class="deck-mini-art">
            ${renderCardArtSvg(c)}
            <span class="reward-range-pill mini">${rangeIco}${rangeText}</span>
          </div>
          <div class="reward-name-ribbon mini">${c.name}</div>
          <div class="reward-body-parchment mini">
            <p class="deck-mini-desc">${c.desc}</p>
          </div>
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
                : `${classDef.icon} ${classDef.name} · 직업 고정 기본 덱 + 이번 탐험 획득 전용 카드 ${draftedCount}장`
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

  fitCardsInContainer(root);
  requestAnimationFrame(() => fitCardsInContainer(root));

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
