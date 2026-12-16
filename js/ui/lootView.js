/**
 * 전리품 수색 & 획득 전용 화면 (v0.43)
 * - 미확인 전리품을 순차/선택 수색하며 등급에 따라 확인 소요 시간이 달라집니다.
 *   (초라한 0.36초 · 일반 0.62초 · 고급 0.98초 · 희귀 1.45초 · 영웅 1.95초 · 전설 2.65초)
 * - 확인 완료 순간 등급별 빛 폭발·광택·전용 효과음이 발동합니다.
 * - 전부 먹지 않고 닫아도 방(cell.lootContainer)에 남은 아이템과 확인 상태가 유지됩니다.
 */
import { getRarityInfo } from "../engine/rarity.js";
import { canAddItemToGrid, getGridStats } from "../engine/gridInventory.js";
import { getLootRevealDurationMs } from "../engine/dungeon.js";
import {
  formatAffixList,
  formatStatEntries,
  getBaseFixedStats,
  getSlotIcon
} from "../engine/equipmentStats.js";
import { renderItemArtSvg } from "./itemArt.js";
import { soundFx } from "../soundFx.js";

let activeSearchTimer = null;
let activeSearchUid = null;
let activeSearchStart = 0;
let activeSearchDuration = 0;
let activeSearchTickMark = 0;
let justRevealedUids = new Set();

const MAT_KO = {
  cloth: "천",
  leather: "가죽",
  chainmail: "사슬",
  plate: "판금"
};

export function stopLootSearchLoop() {
  if (activeSearchTimer !== null) {
    cancelAnimationFrame(activeSearchTimer);
    activeSearchTimer = null;
  }
  activeSearchUid = null;
  activeSearchStart = 0;
  activeSearchDuration = 0;
}

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildItemDetailSummary(item, data) {
  if (item.kind === "equipment") {
    const def = (data && data.itemMap && data.itemMap[item.id]) || item;
    const fixed = formatStatEntries(getBaseFixedStats(def, item.rarity));
    const affixes = Array.isArray(item.affixes) ? formatAffixList(item.affixes) : [];
    const matLabel = def.modularMaterial
      ? MAT_KO[def.modularMaterial]
      : def.slot === "cloak"
      ? "천"
      : null;

    return `
      <div class="loot-meta-tags">
        ${matLabel ? `<span class="badge">🧵 ${matLabel}</span>` : ""}
        <span class="badge">${item.w}×${item.h}칸 · 무게 ${item.weight}</span>
        ${item.armorPen > 0 ? `<span class="badge" style="color:#fca5a5;">방관 ${item.armorPen}%</span>` : ""}
        <span class="badge" style="color:var(--accent-torch);">${item.value || 0}G</span>
      </div>
      ${fixed.length ? `<div class="loot-fixed-stats">${fixed.join(" · ")}</div>` : ""}
      ${affixes.length ? `<div class="loot-affix-stats">✦ ${affixes.join(" · ")}</div>` : ""}
    `;
  }

  const kindLabel = item.kind === "material" ? "하이드아웃 재료" : item.type === "consumable" ? "소모품" : "보물";
  return `
    <div class="loot-meta-tags">
      <span class="badge">${kindLabel}</span>
      <span class="badge">${item.w}×${item.h}칸 · 무게 ${item.weight}</span>
      ${(item.qty || 1) > 1 ? `<span class="badge">×${item.qty}개</span>` : ""}
      ${item.safeAllowed ? `<span class="badge" style="color:var(--accent-torch);">🔒 안전함 가능</span>` : ""}
      <span class="badge" style="color:var(--accent-torch);">${(item.value || 0) * (item.qty || 1)}G</span>
    </div>
    <p class="loot-item-desc">${escapeHtml(item.desc || "")}</p>
  `;
}

export function renderLootScreen({
  root,
  run,
  data,
  lootSession,
  onTakeItem,
  onTakeToSafe,
  onTakeAll,
  onOpenInventory,
  onClose
}) {
  if (!lootSession || !lootSession.cell || !lootSession.cell.lootContainer) {
    stopLootSearchLoop();
    root.classList.add("hidden");
    root.innerHTML = "";
    return;
  }

  const container = lootSession.cell.lootContainer;
  const items = container.items || [];
  const bagStats = getGridStats(run.bagGrid);
  const safeStats = getGridStats(run.safeGrid);

  const unrevealed = items.filter((it) => !it.revealed);
  const revealed = items.filter((it) => it.revealed);

  if (unrevealed.length === 0) {
    stopLootSearchLoop();
  } else if (!activeSearchUid || !unrevealed.some((it) => it.lootUid === activeSearchUid)) {
    const nextItem = unrevealed[0];
    activeSearchUid = nextItem.lootUid;
    activeSearchStart = performance.now();
    activeSearchDuration = nextItem.revealMs || getLootRevealDurationMs(nextItem.rarity);
    activeSearchTickMark = 0;
  }

  const anyTakeable = revealed.some((it) => canAddItemToGrid(run.bagGrid, it));
  const anyUnfit = revealed.some((it) => !canAddItemToGrid(run.bagGrid, it));

  const cardsHtml =
    items.length === 0
      ? `
        <div class="loot-empty-state">
          <span class="loot-empty-ico">✨</span>
          <strong>모든 전리품을 수습했습니다!</strong>
          <p class="muted">가방에 안전하게 담겼습니다. 탐색을 계속하세요.</p>
        </div>
      `
      : items
          .map((it) => {
            if (!it.revealed) {
              const isSearching = it.lootUid === activeSearchUid;
              return `
                <div
                  class="loot-card is-unrevealed ${isSearching ? "is-searching" : ""}"
                  data-loot-search-uid="${escapeHtml(it.lootUid)}"
                  title="${isSearching ? "전리품을 확인하는 중..." : "클릭하면 이 전리품을 먼저 확인합니다"}"
                >
                  <div class="loot-mystery-art">
                    <div class="loot-scan-ring ${isSearching ? "spinning" : ""}"></div>
                    <span class="loot-mystery-q">${isSearching ? "🔍" : "?"}</span>
                  </div>
                  <div class="loot-card-body">
                    <div class="loot-card-head">
                      <strong class="loot-mystery-title">${isSearching ? "전리품 확인 중..." : "미확인 전리품"}</strong>
                      <span class="badge">${it.w}×${it.h}칸</span>
                    </div>
                    <div class="loot-search-track">
                      <div class="loot-search-fill" data-search-fill="${escapeHtml(it.lootUid)}" style="width:0%;"></div>
                    </div>
                    <span class="loot-search-hint" data-search-hint="${escapeHtml(it.lootUid)}">
                      ${isSearching ? "물건을 살펴보는 중..." : "클릭하여 우선 확인"}
                    </span>
                  </div>
                </div>
              `;
            }

            const rarInfo = getRarityInfo(it.rarity);
            const fitsBag = Boolean(canAddItemToGrid(run.bagGrid, it));
            const fitsSafe = Boolean(it.safeAllowed && canAddItemToGrid(run.safeGrid, it));
            const isJustRevealed = justRevealedUids.has(it.lootUid);
            const artHtml =
              it.kind === "equipment"
                ? renderItemArtSvg(it)
                : `<span class="loot-emoji-art">${it.icon || getSlotIcon(it.slot)}</span>`;

            return `
              <div
                class="loot-card is-revealed rarity-box-${rarInfo.id} ${isJustRevealed ? `just-revealed burst-${rarInfo.id}` : ""}"
                data-loot-uid="${escapeHtml(it.lootUid)}"
              >
                ${isJustRevealed ? `<div class="loot-reveal-flash flash-${rarInfo.id}" aria-hidden="true"></div>` : ""}
                <div class="loot-art-box rarity-glow-${rarInfo.id}">
                  ${artHtml}
                </div>
                <div class="loot-card-body">
                  <div class="loot-card-head">
                    <strong class="rarity-${rarInfo.id}">${escapeHtml(it.name)}</strong>
                    <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
                  </div>
                  ${buildItemDetailSummary(it, data)}
                </div>
                <div class="loot-card-actions">
                  <button
                    type="button"
                    class="btn-primary loot-take-btn"
                    data-take-uid="${escapeHtml(it.lootUid)}"
                    ${fitsBag ? "" : "disabled"}
                  >
                    ${fitsBag ? "🎒 수납" : "공간 부족"}
                  </button>
                  ${
                    it.safeAllowed
                      ? `
                      <button
                        type="button"
                        class="btn-portal loot-safe-btn"
                        data-safe-uid="${escapeHtml(it.lootUid)}"
                        ${fitsSafe ? "" : "disabled"}
                        title="2×2 안전 보관함에 넣기"
                      >
                        🔒
                      </button>
                    `
                      : ""
                  }
                </div>
              </div>
            `;
          })
          .join("");

  root.classList.remove("hidden");
  root.innerHTML = `
    <div class="loot-screen-box fx-enter" id="loot-screen-box">
      <div class="loot-screen-header">
        <div class="loot-header-left">
          <h2 class="loot-screen-title">${lootSession.title || "🎁 전리품 확인"}</h2>
          <div class="loot-header-sub">
            ${lootSession.subtitle ? `<span>${lootSession.subtitle}</span>` : ""}
            <span class="badge">가방 ${bagStats.usedCells}/${bagStats.totalCells}칸 · 무게 ${bagStats.totalWeight}/${run.maxWeight}</span>
            <span class="badge">안전함 ${safeStats.usedCells}/${safeStats.totalCells}칸</span>
            ${unrevealed.length > 0 ? `<span class="badge loot-searching-pill">🔍 미확인 ${unrevealed.length}개</span>` : ""}
          </div>
        </div>
        <div class="loot-header-actions">
          <button type="button" id="btn-loot-open-inv" class="btn-inv-tool" title="가방을 열어 아이템 정리 후 다시 전리품 확인">
            🎒 가방 정리
          </button>
          <button type="button" id="btn-loot-close" class="btn-danger">
            ${items.length === 0 ? "✕ 닫기" : "두고 돌아가기"}
          </button>
        </div>
      </div>

      ${lootSession.extraHtml ? `<div class="loot-extra-banner">${lootSession.extraHtml}</div>` : ""}

      <div class="loot-cards-scroll">
        <div class="loot-cards-grid">
          ${cardsHtml}
        </div>
      </div>

      <div class="loot-screen-footer">
        <span class="muted loot-footer-note">
          ${
            items.length === 0
              ? "모든 전리품을 챙겼습니다."
              : "💡 안 먹고 돌아가도 이 구역에 [🎁 전리품]이 남아 언제든 다시 확인할 수 있습니다."
          }
        </span>
        <div class="loot-footer-btns">
          ${
            anyUnfit
              ? `<button type="button" id="btn-loot-inv-foot" class="btn-inv-tool">🎒 공간 비우기</button>`
              : ""
          }
          ${
            anyTakeable
              ? `<button type="button" id="btn-loot-take-all" class="btn-primary btn-shine">모두 수납 (${revealed.filter((it) => canAddItemToGrid(run.bagGrid, it)).length})</button>`
              : ""
          }
          <button type="button" id="btn-loot-done" class="${items.length === 0 ? "btn-primary" : ""}">
            ${items.length === 0 ? "탐색 계속" : `돌아가기 (${items.length}개 남김)`}
          </button>
        </div>
      </div>
    </div>
  `;

  justRevealedUids.clear();

  const triggerRerender = () => {
    renderLootScreen({
      root,
      run,
      data,
      lootSession,
      onTakeItem,
      onTakeToSafe,
      onTakeAll,
      onOpenInventory,
      onClose
    });
  };

  root.querySelectorAll("[data-loot-search-uid]").forEach((cardEl) => {
    cardEl.addEventListener("click", () => {
      const uid = cardEl.dataset.lootSearchUid;
      if (!uid || uid === activeSearchUid) return;
      const target = items.find((i) => i.lootUid === uid && !i.revealed);
      if (!target) return;
      stopLootSearchLoop();
      activeSearchUid = target.lootUid;
      activeSearchStart = performance.now();
      activeSearchDuration = target.revealMs || getLootRevealDurationMs(target.rarity);
      activeSearchTickMark = 0;
      soundFx.playClick();
      triggerRerender();
    });
  });

  root.querySelectorAll("[data-take-uid]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onTakeItem(btn.dataset.takeUid);
    });
  });

  root.querySelectorAll("[data-safe-uid]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onTakeToSafe(btn.dataset.safeUid);
    });
  });

  const takeAllBtn = root.querySelector("#btn-loot-take-all");
  if (takeAllBtn) takeAllBtn.addEventListener("click", () => onTakeAll());

  const invBtn1 = root.querySelector("#btn-loot-open-inv");
  if (invBtn1) invBtn1.addEventListener("click", () => onOpenInventory());
  const invBtn2 = root.querySelector("#btn-loot-inv-foot");
  if (invBtn2) invBtn2.addEventListener("click", () => onOpenInventory());

  const closeHandler = () => {
    stopLootSearchLoop();
    onClose();
  };
  root.querySelector("#btn-loot-close").addEventListener("click", closeHandler);
  root.querySelector("#btn-loot-done").addEventListener("click", closeHandler);
  root.onclick = (e) => {
    if (e.target === root) closeHandler();
  };

  if (activeSearchUid) {
    if (activeSearchTimer !== null) cancelAnimationFrame(activeSearchTimer);
    const stepSearch = (now) => {
      if (!root.isConnected || root.classList.contains("hidden") || !activeSearchUid) {
        activeSearchTimer = null;
        return;
      }
      const target = items.find((i) => i.lootUid === activeSearchUid && !i.revealed);
      if (!target) {
        activeSearchTimer = null;
        return;
      }

      const elapsed = now - activeSearchStart;
      const pct = Math.max(0, Math.min(100, (elapsed / Math.max(1, activeSearchDuration)) * 100));

      const fillEl = root.querySelector(`[data-search-fill="${CSS.escape(activeSearchUid)}"]`);
      const hintEl = root.querySelector(`[data-search-hint="${CSS.escape(activeSearchUid)}"]`);
      const cardEl = root.querySelector(`[data-loot-search-uid="${CSS.escape(activeSearchUid)}"]`);

      if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;

      if (cardEl) {
        if (elapsed >= 1750) {
          cardEl.classList.add("tension-high");
          if (hintEl) hintEl.textContent = "✨ 엄청난 기운이 느껴집니다...!";
        } else if (elapsed >= 1150) {
          cardEl.classList.add("tension-mid");
          if (hintEl) hintEl.textContent = "🔮 범상치 않은 물건입니다...";
        } else if (hintEl) {
          hintEl.textContent = `수색 중... ${(elapsed / 1000).toFixed(1)}s`;
        }
      }

      const tickBucket = Math.floor(elapsed / 380);
      if (tickBucket > activeSearchTickMark && pct < 95) {
        activeSearchTickMark = tickBucket;
        soundFx.playSearchTick();
      }

      if (elapsed >= activeSearchDuration) {
        activeSearchTimer = null;
        target.revealed = true;
        justRevealedUids.add(target.lootUid);
        activeSearchUid = null;
        soundFx.playRarityReveal(target.rarity || "common");
        triggerRerender();
        return;
      }

      activeSearchTimer = requestAnimationFrame(stepSearch);
    };

    activeSearchTimer = requestAnimationFrame(stepSearch);
  }
}
