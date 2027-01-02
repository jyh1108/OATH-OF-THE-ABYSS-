/**
 * 슬레이 더 스파이어 스타일 직업 전용 카드 보상 (3택 1) & 현재 덱 확인/제거 모달 (v0.52)
 * - 전투 손패와 통일된 3:4 세로형 고딕 수집 카드 디자인 (이중 금테 · 코스트 메달 · 등급 보석 · 일러스트 · 양피지)
 */
import { RARITY_META } from "../engine/cardRewards.js";
import { renderCardArtSvg, renderCardRarityGemSvg } from "./combatArt.js";
import { soundFx } from "../soundFx.js";
import { fitCardsInContainer } from "./cardTextFit.js";
import {
  ensureRunDeckCards,
  getRunTotalDeckCount,
  canUpgradeCardDef,
  resolveCardObject,
  resolveRunDeckCard
} from "../engine/deck.js";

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
  delete root.dataset.lockedModal;
  const classDef = data.classMap[run.classId] || data.classes[0];
  const accent = classDef.themeColor || "#e3963e";
  const isRemove = mode === "remove";
  const draftedCount = (run.draftedCardIds || []).length;
  const runEntries = ensureRunDeckCards(run);
  const upgradedCount =
    runEntries.filter((e) => e.upgraded).length + (run.signatureCardUpgraded ? 1 : 0);

  const sigBase = run.signatureCardId && data.cardMap ? data.cardMap[run.signatureCardId] : null;
  const sigCard = sigBase ? resolveCardObject(sigBase, Boolean(run.signatureCardUpgraded)) : null;
  const sigCardHtml =
    sigCard && !isRemove
      ? `
        <button
          type="button"
          class="deck-mini-card gothic-mini-card type-${sigCard.type} rarity-signature is-signature ${sigCard.upgraded ? "is-upgraded" : ""}"
          disabled
          title="${sigCard.name} — ${sigCard.desc}"
        >
          <span class="reward-gem-cost mini ${sigCard.upgraded && sigCard.cost < sigCard.baseCost ? "is-discounted" : ""}">${sigCard.cost}</span>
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

  const cardsHtml = sigCardHtml + runEntries
    .map((entry, idx) => {
      const c = resolveRunDeckCard(entry, data.cardMap);
      if (!c) return "";
      const rarity = c.rarity || "common";
      const rangeText = c.minRange ? `${c.minRange}~${c.maxRange}칸` : "전체";
      const rangeIco = c.damageKind === "magic" ? "🔮" : c.damage ? "⚔️" : "";
      const costReduced = c.upgraded && c.cost < c.baseCost;
      return `
        <button
          type="button"
          class="deck-mini-card gothic-mini-card type-${c.type} rarity-${rarity} ${c.upgraded ? "is-upgraded" : ""} ${isRemove ? "removable" : ""}"
          data-deck-idx="${idx}"
          ${isRemove ? "" : "disabled"}
          title="${c.name} — ${c.desc}"
        >
          <span class="reward-gem-cost mini ${costReduced ? "is-discounted" : ""}">${c.cost}</span>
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
          <h2>${isRemove ? `✂️ 덱에서 카드 1장 제거 (${removeCost}G)` : `🃏 현재 탐험 덱 (${getRunTotalDeckCount(run, data)}장${upgradedCount > 0 ? ` · ⚒️ 강화 ${upgradedCount}` : ""})`}</h2>
          <p class="muted" style="font-size:0.76rem;">
            ${
              isRemove
                ? "불필요한 기본 카드를 제거해 덱 순환력을 높이세요. (이번 탐험 한정)"
                : `${classDef.icon} ${classDef.name} · 직업 고정 기본 덱 + 획득 전용 카드 ${draftedCount}장${upgradedCount > 0 ? ` · 강화 카드는 이번 탐험 종료 시 초기화` : ""}`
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

function renderUpgradeCompareCardHtml(card, accentColor, isAfter = false) {
  const rarity = card.signature ? "signature" : (card.rarity || "common");
  const rLabel = card.signature
    ? "고유"
    : (RARITY_META[rarity] && RARITY_META[rarity].label) || "일반";
  const rangeText = card.aoeAll
    ? "전장 전체"
    : card.minRange
    ? `${card.minRange}~${card.maxRange}칸${card.aoeRange ? " 광역" : ""}`
    : "전체";
  const typeLabel = TYPE_LABEL[card.type] || "카드";
  const costReduced = isAfter && card.baseCost !== undefined && card.cost < card.baseCost;
  const cleanDesc = card.signature
    ? String(card.desc || "").replace(/^선천성\s*·\s*보존\s*·\s*소멸\.\s*/, "")
    : card.desc;

  return `
    <div class="draft-card gothic-reward-card upgrade-compare-card type-${card.type} rarity-${rarity} ${card.signature ? "is-signature" : ""} ${isAfter ? "is-upgraded" : ""}" style="--draft-accent:${accentColor};">
      <span class="reward-tier-shimmer" aria-hidden="true"></span>
      <span class="reward-gem-cost ${costReduced ? "is-discounted" : ""}">${card.cost}</span>
      <span class="reward-top-gem">${renderCardRarityGemSvg(rarity)}</span>

      <div class="reward-art-frame">
        ${renderCardArtSvg(card)}
      </div>

      <div class="reward-name-ribbon">${card.name}</div>

      <div class="reward-body-parchment">
        <div class="reward-meta-line">${card.signature ? "✦ 고유 · 보존 · 소멸" : `${typeLabel} · <span class="reward-rarity-word rarity-${rarity}">${rLabel}</span> · ${rangeText}${card.exhaust ? " · 소멸" : ""}`}</div>
        <p class="reward-desc-text">${cleanDesc}</p>
      </div>
    </div>
  `;
}

/**
 * 모닥불 카드 강화 선택 & 강화 전/후 비교 확정 모달 (v1.20)
 * - 저주 카드 / 강화 수치(upgradedValues) 미정의 카드는 목록에서 제외
 * - 이미 강화된(+) 카드는 비활성 상태로 표시
 * - 닫기 불가(모닥불 선택 화면으로 돌아가기만 허용)
 */
export function showCampfireUpgradeModal({
  run,
  data,
  onConfirmUpgrade,
  onBackToCampfire
}) {
  const root = document.getElementById("modal-root");
  const classDef = data.classMap[run.classId] || data.classes[0];
  const accent = classDef.themeColor || "#e3963e";
  const runEntries = ensureRunDeckCards(run);

  const renderGridStep = () => {
    root.classList.remove("hidden");
    root.dataset.lockedModal = "true";

    const items = [];
    if (run.signatureCardId && data.cardMap[run.signatureCardId]) {
      const sigDef = data.cardMap[run.signatureCardId];
      if (canUpgradeCardDef(sigDef)) {
        items.push({
          targetKey: "signature",
          def: sigDef,
          upgraded: Boolean(run.signatureCardUpgraded)
        });
      }
    }
    runEntries.forEach((entry, idx) => {
      const def = data.cardMap[entry.id];
      if (!canUpgradeCardDef(def)) return; // 저주 및 강화 불가 카드 제외
      items.push({
        targetKey: String(idx),
        def,
        upgraded: Boolean(entry.upgraded)
      });
    });

    const upgradableCount = items.filter((it) => !it.upgraded).length;

    const cardsHtml = items
      .map((it) => {
        const c = resolveCardObject(it.def, it.upgraded);
        const rarity = c.signature ? "signature" : (c.rarity || "common");
        const rangeText = c.aoeAll ? "전장" : c.minRange ? `${c.minRange}~${c.maxRange}칸` : "전체";
        const rangeIco = c.damageKind === "magic" ? "🔮" : c.damage ? "⚔️" : "";
        const costReduced = c.upgraded && c.cost < c.baseCost;
        const cleanDesc = c.signature
          ? String(c.desc || "").replace(/^선천성\s*·\s*보존\s*·\s*소멸\.\s*/, "")
          : c.desc;

        return `
          <button
            type="button"
            class="deck-mini-card gothic-mini-card type-${c.type} rarity-${rarity} ${c.signature ? "is-signature" : ""} ${c.upgraded ? "is-upgraded is-already-upgraded" : "is-upgrade-pickable"}"
            data-upg-target="${it.targetKey}"
            ${it.upgraded ? "disabled" : ""}
            title="${it.upgraded ? `${c.name} — 이미 강화 완료` : `${c.name} 클릭하여 강화 미리보기`}"
          >
            <span class="reward-gem-cost mini ${costReduced ? "is-discounted" : ""}">${c.cost}</span>
            <span class="reward-top-gem mini">${renderCardRarityGemSvg(rarity)}</span>
            <div class="deck-mini-art">
              ${renderCardArtSvg(c)}
              <span class="reward-range-pill mini">${rangeIco}${rangeText}</span>
            </div>
            <div class="reward-name-ribbon mini">${c.name}</div>
            <div class="reward-body-parchment mini">
              ${c.signature ? `<div class="card-meta-mini"><span class="card-sig-tag">✦고유</span></div>` : ""}
              <p class="deck-mini-desc">${cleanDesc}</p>
            </div>
            ${
              it.upgraded
                ? `<div class="deck-upgrade-cta is-done">✦ 강화 완료</div>`
                : `<div class="deck-upgrade-cta">⚒️ 강화하기</div>`
            }
          </button>
        `;
      })
      .join("");

    root.innerHTML = `
      <div class="deck-modal-box upgrade-modal-box fx-enter" style="--draft-accent:${accent};">
        <div class="draft-modal-head" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <h2>⚒️ 모닥불 제련 — 강화할 카드 1장 선택</h2>
            <p class="muted" style="font-size:0.76rem;">
              현재 탐험 덱 <strong>${getRunTotalDeckCount(run, data)}장</strong> 중 강화 가능 <strong>${upgradableCount}장</strong> · 이미 강화된(+) 카드는 재강화 불가
            </p>
          </div>
          <button type="button" id="btn-back-campfire" class="btn-inv-tool">← 모닥불로 돌아가기</button>
        </div>

        <div class="campfire-temp-notice">
          ⚠️ <strong>이번 탐험 한정 강화:</strong> 강화된 카드(<strong>+</strong>)는 이번 던전 탐험 동안만 유지되며, 탈출 성공 또는 사망으로 로비에 복귀하면 원래 카드로 초기화됩니다.
        </div>

        <div class="deck-viewer-grid">${cardsHtml}</div>
      </div>
    `;

    fitCardsInContainer(root);
    requestAnimationFrame(() => fitCardsInContainer(root));

    root.querySelector("#btn-back-campfire").addEventListener("click", () => {
      soundFx.playClick();
      if (onBackToCampfire) onBackToCampfire();
    });

    root.querySelectorAll("[data-upg-target]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        const targetKey = btn.dataset.upgTarget;
        const picked = items.find((it) => it.targetKey === targetKey && !it.upgraded);
        if (!picked) return;
        soundFx.playClick();
        renderConfirmStep(picked);
      });
    });
  };

  const renderConfirmStep = (picked) => {
    const beforeCard = resolveCardObject(picked.def, false);
    const afterCard = resolveCardObject(picked.def, true);
    root.classList.remove("hidden");
    root.dataset.lockedModal = "true";

    root.innerHTML = `
      <div class="deck-modal-box upgrade-confirm-box fx-enter" style="--draft-accent:${accent};">
        <div class="draft-modal-head" style="text-align:center;">
          <h2>⚒️ [${beforeCard.name}] → <span class="upg-name-hl">${afterCard.name}</span> 강화 확인</h2>
          <div class="campfire-temp-notice is-compact">
            ⚠️ <strong>이번 탐험 한정 강화:</strong> 선택한 이 1장만 강화되며, 탈출·사망 시 원래 카드로 돌아갑니다. (모닥불 사용 완료)
          </div>
        </div>

        <div class="upgrade-compare-stage">
          <div class="upgrade-compare-col">
            <span class="upgrade-col-tag">강화 전</span>
            ${renderUpgradeCompareCardHtml(beforeCard, accent, false)}
          </div>
          <div class="upgrade-compare-arrow" aria-hidden="true">➔</div>
          <div class="upgrade-compare-col">
            <span class="upgrade-col-tag is-after">✦ 강화 후</span>
            ${renderUpgradeCompareCardHtml(afterCard, accent, true)}
          </div>
        </div>

        <div class="upgrade-confirm-actions">
          <button type="button" id="btn-upg-reselect" class="btn-inv-tool">← 다른 카드 고르기</button>
          <button type="button" id="btn-upg-confirm" class="btn-primary btn-shine">⚒️ ${afterCard.name} 강화 확정</button>
        </div>
      </div>
    `;

    fitCardsInContainer(root);
    requestAnimationFrame(() => fitCardsInContainer(root));

    root.querySelector("#btn-upg-reselect").addEventListener("click", () => {
      soundFx.playClick();
      renderGridStep();
    });

    root.querySelector("#btn-upg-confirm").addEventListener("click", () => {
      soundFx.playForge();
      delete root.dataset.lockedModal;
      root.classList.add("hidden");
      root.innerHTML = "";
      if (onConfirmUpgrade) onConfirmUpgrade(picked.targetKey);
    });
  };

  renderGridStep();
}
