/**
 * 컴팩트 2단 분할 전리품 수색 & 실시간 인벤토리 화면 (v0.46)
 * - 왼쪽: 설명 없는 컴팩트 전리품 목록 (모든 아이템 고화질 일러스트 + 등급별 수색 연출)
 * - 오른쪽: 실시간 10×5 가방 + 확장형 안전 보관함 (초기 1×1 · 하이드아웃 확장)
 * - 전리품/가방/안전함 어떤 아이템을 눌러도 인벤토리와 동일한 플로팅 상세정보창(.inv-float-popover) 표시!
 */
import { getRarityInfo, normalizeRarity } from "../engine/rarity.js";
import {
  canAddItemToGrid,
  getGridStats,
  getItemMaxStack,
  calcItemStackWeight
} from "../engine/gridInventory.js";
import { getLootRevealDurationMs } from "../engine/dungeon.js";
import {
  formatAffixList,
  formatStatEntries,
  getBaseFixedStats,
  getInstanceGearScore,
  canClassEquipItem
} from "../engine/equipmentStats.js";
import { renderEquipStatBlockHtml } from "./paperdollView.js";
import { renderItemArtSvg } from "./itemArt.js";
import { bindTetrisInventoryDrag, detachInventoryDrag } from "./gridDragController.js";
import { soundFx } from "../soundFx.js";

let activeSearchTimer = null;
let activeSearchUid = null;
let activeSearchStart = 0;
let activeSearchDuration = 0;
let activeSearchTickMark = 0;
let justRevealedUids = new Set();
let lastRenderedLootSession = null;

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

function buildCompactItemStats(item, data) {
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
        ${matLabel ? `<span class="badge">${matLabel}</span>` : ""}
        <span class="badge">${item.w}×${item.h}</span>
        ${item.armorPen > 0 ? `<span class="badge" style="color:#fca5a5;">관통${item.armorPen}%</span>` : ""}
        <span class="badge" style="color:var(--accent-torch);">${item.value || 0}G</span>
      </div>
      ${fixed.length ? `<div class="loot-fixed-stats">${fixed.slice(0, 3).join(" · ")}</div>` : ""}
      ${affixes.length ? `<div class="loot-affix-stats">✦ ${affixes.join(" · ")}</div>` : ""}
    `;
  }

  return `
    <div class="loot-meta-tags">
      <span class="badge">${item.w}×${item.h}</span>
      ${(item.qty || 1) > 1 ? `<span class="badge">×${item.qty}</span>` : ""}
      ${item.safeAllowed ? `<span class="badge" style="color:var(--accent-torch);">🔒</span>` : ""}
      <span class="badge" style="color:var(--accent-torch);">${(item.value || 0) * (item.qty || 1)}G</span>
    </div>
  `;
}

function renderLootSideGridItems(grid, zone, selected) {
  return grid.items
    .map((it) => {
      const isSel = selected && selected.zone === zone && selected.uid === it.uid;
      const rar = normalizeRarity(it.rarity);
      const qty = Math.max(1, it.qty || 1);
      const maxStack = getItemMaxStack(it);
      const isTiny = it.w === 1 && it.h === 1;
      const isShort = it.h === 1;
      const isSafeZone = zone === "safe";
      const showName = !isShort && !isSafeZone;
      const showSize = !isShort && !isSafeZone;
      const cls = [
        "tetris-item",
        `kind-${it.kind}`,
        `rarity-box-${rar}`,
        it.type ? `type-${it.type}` : "",
        it.safeAllowed ? "safe-ok" : "",
        isSel ? "selected" : "",
        isTiny ? "tiny-cell" : "",
        isShort && !isTiny ? "short-cell" : "",
        isSafeZone ? "in-safe" : ""
      ].filter(Boolean).join(" ");
      const style = `grid-column:${it.x + 1} / span ${it.w}; grid-row:${it.y + 1} / span ${it.h};`;
      return `
        <button
          type="button"
          class="${cls}"
          style="${style}"
          data-inv-zone="${zone}"
          data-inv-uid="${it.uid}"
          title="${escapeHtml(it.name)} (${it.w}×${it.h})"
        >
          ${it.twoHanded ? '<span class="tetris-2h-pill">양손</span>' : ""}
          <div class="tetris-art-wrap">${renderItemArtSvg(it)}</div>
          ${showName ? `<span class="tetris-item-name rarity-${rar}">${escapeHtml(it.name)}</span>` : ""}
          ${showSize ? `<span class="tetris-item-size">${it.w}×${it.h}</span>` : ""}
          ${
            qty > 1
              ? `<span class="tetris-stack-qty ${qty >= maxStack ? "full" : ""}">×${qty}</span>`
              : ""
          }
        </button>
      `;
    })
    .join("");
}

function renderLootFloatingInspectorHtml({ run, data, lootItems }) {
  const sel = run.selectedInv;
  if (!sel) return "";

  if (sel.zone === "loot") {
    const it = lootItems.find((x) => x.lootUid === sel.lootUid && x.revealed);
    if (!it) return "";
    const rarInfo = getRarityInfo(it.rarity);
    const qty = Math.max(1, it.qty || 1);
    const eqDef = it.kind === "equipment" ? (data.itemMap[it.id] || it) : null;
    const gs = eqDef ? getInstanceGearScore(it, data) : 0;
    const fitsBag = Boolean(canAddItemToGrid(run.bagGrid, it));
    const fitsSafe = Boolean(it.safeAllowed && canAddItemToGrid(run.safeGrid, it));

    return `
      <div class="inv-float-popover loot-float-popover">
        <div class="insp-top-line">
          <div class="insp-thumb-box">${renderItemArtSvg(it)}</div>
          <div class="insp-head-meta">
            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
              <strong class="rarity-${rarInfo.id}">${escapeHtml(it.name)}</strong>
              <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
              ${gs > 0 ? `<span class="badge">${gs} GS</span>` : `<span class="badge" style="color:var(--accent-torch);">${(it.value || 0) * qty}G</span>`}
              <span class="badge">${it.w}×${it.h}칸 · 무게 ${calcItemStackWeight(it)}</span>
              ${qty > 1 ? `<span class="badge">×${qty}개</span>` : ""}
              ${it.safeAllowed ? `<span class="badge" style="color:var(--accent-torch);">🔒 안전함 가능</span>` : ""}
            </div>
            ${it.desc ? `<p class="muted" style="margin-top:3px;font-size:0.68rem;">${escapeHtml(it.desc)}</p>` : ""}
          </div>
          <button type="button" class="btn-inv-tool" style="margin-left:auto;align-self:flex-start;" data-loot-inv-action="clear-sel">✕</button>
        </div>
        ${eqDef ? renderEquipStatBlockHtml(eqDef, it.affixes, it.rarity, run.classId) : ""}
        <div class="inv-inspector-actions">
          <button type="button" class="btn-primary" data-take-uid="${escapeHtml(it.lootUid)}" ${fitsBag ? "" : "disabled"}>
            ${fitsBag ? "🎒 가방 수납" : "가방 공간 부족"}
          </button>
          ${
            it.safeAllowed
              ? `<button type="button" class="btn-portal" data-safe-uid="${escapeHtml(it.lootUid)}" ${fitsSafe ? "" : "disabled"}>
                  ${fitsSafe ? "🔒 안전함 수납" : "안전함 가득"}
                </button>`
              : ""
          }
        </div>
      </div>
    `;
  }

  if (sel.zone === "bag" || sel.zone === "safe") {
    const grid = sel.zone === "bag" ? run.bagGrid : run.safeGrid;
    const item = grid.items.find((i) => i.uid === sel.uid);
    if (!item) return "";
    const rarInfo = getRarityInfo(item.rarity);
    const canRotate = item.w !== item.h;
    const qty = Math.max(1, item.qty || 1);
    const maxStack = getItemMaxStack(item);
    const eqDef = item.kind === "equipment" ? (data.itemMap[item.id] || item) : null;
    const gs = eqDef ? getInstanceGearScore(item, data) : 0;

    return `
      <div class="inv-float-popover loot-float-popover">
        <div class="insp-top-line">
          <div class="insp-thumb-box">${renderItemArtSvg(item)}</div>
          <div class="insp-head-meta">
            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
              <strong class="rarity-${rarInfo.id}">${escapeHtml(item.name)}</strong>
              <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
              ${maxStack > 1 ? `<span class="badge">${qty}/${maxStack}</span>` : ""}
              ${gs > 0 ? `<span class="badge">${gs} GS</span>` : `<span class="badge" style="color:var(--accent-torch);">${(item.value || 0) * qty}G</span>`}
              <span class="badge">${item.w}×${item.h}칸 · 무게 ${calcItemStackWeight(item)}</span>
            </div>
            ${item.desc ? `<p class="muted" style="margin-top:3px;font-size:0.68rem;">${escapeHtml(item.desc)}</p>` : ""}
          </div>
          <button type="button" class="btn-inv-tool" style="margin-left:auto;align-self:flex-start;" data-loot-inv-action="clear-sel">✕</button>
        </div>
        ${eqDef ? renderEquipStatBlockHtml(eqDef, item.affixes, item.rarity, run.classId) : ""}
        <div class="inv-inspector-actions">
          ${
            sel.zone === "bag" && item.kind === "equipment"
              ? !canClassEquipItem(eqDef || item, run.classId)
                ? `<span class="badge equip-class-locked">🚫 현재 직업 착용 불가</span>`
                : eqDef && eqDef.canOffhand
                ? `<button type="button" class="btn-primary" data-loot-inv-action="equip-s1">1번 주</button><button type="button" class="btn-primary" data-loot-inv-action="equip-s1-off">1번 보조</button><button type="button" class="btn-primary" data-loot-inv-action="equip-s2">2번 주</button><button type="button" class="btn-primary" data-loot-inv-action="equip-s2-off">2번 보조</button>`
                : item.slot === "weapon" || item.slot === "offhand"
                ? `<button type="button" class="btn-primary" data-loot-inv-action="equip-s1">1번 장착</button><button type="button" class="btn-primary" data-loot-inv-action="equip-s2">2번 장착</button>`
                : `<button type="button" class="btn-primary" data-loot-inv-action="equip">⚔️ 장착</button>`
              : ""
          }
          ${item.type === "consumable" ? `<button type="button" class="btn-primary" data-loot-inv-action="use">즉시 사용</button>` : ""}
          ${canRotate ? `<button type="button" data-loot-inv-action="rotate">🔄 회전</button>` : ""}
          ${sel.zone === "bag" && item.safeAllowed ? `<button type="button" class="btn-portal" data-loot-inv-action="to-safe">🔒 보관함</button>` : ""}
          ${sel.zone === "safe" ? `<button type="button" data-loot-inv-action="to-bag">🎒 가방</button>` : ""}
          <button type="button" class="btn-danger" data-loot-inv-action="drop" title="삭제하지 않고 왼쪽 전리품칸으로 이동">🎁 전리품칸으로</button>
        </div>
      </div>
    `;
  }

  return "";
}

export function renderLootScreen({
  root,
  run,
  data,
  lootSession,
  onTakeItem,
  onTakeToSafe,
  onTakeAll,
  onSelectBagItem,
  onBagAction,
  onBagDragMove,
  onBagDragMerge,
  onClose
}) {
  if (!lootSession || !lootSession.cell || !lootSession.cell.lootContainer) {
    stopLootSearchLoop();
    detachInventoryDrag();
    lastRenderedLootSession = null;
    root.classList.add("hidden");
    root.innerHTML = "";
    return;
  }
  const isFreshLootOpen = lastRenderedLootSession !== lootSession;
  lastRenderedLootSession = lootSession;
  const prevCardsScrollEl = root.querySelector(".loot-cards-scroll");
  const savedLootScrollTop = !isFreshLootOpen && prevCardsScrollEl ? prevCardsScrollEl.scrollTop : 0;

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

  const takeableCount = revealed.filter((it) => canAddItemToGrid(run.bagGrid, it)).length;
  const sel = run.selectedInv;

  const cardsHtml =
    items.length === 0
      ? `
        <div class="loot-empty-state">
          <span class="loot-empty-ico">✨</span>
          <strong>전리품을 모두 챙겼습니다</strong>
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
                  title="${isSearching ? "확인 중..." : "클릭하여 우선 확인"}"
                >
                  <div class="loot-mystery-art">
                    <div class="loot-scan-ring ${isSearching ? "spinning" : ""}"></div>
                    <span class="loot-mystery-q">${isSearching ? "🔍" : "?"}</span>
                  </div>
                  <div class="loot-card-body">
                    <div class="loot-card-head">
                      <strong class="loot-mystery-title">${isSearching ? "확인 중..." : "미확인 전리품"}</strong>
                      <span class="badge">${it.w}×${it.h}</span>
                    </div>
                    <div class="loot-search-track">
                      <div class="loot-search-fill" data-search-fill="${escapeHtml(it.lootUid)}" style="width:0%;"></div>
                    </div>
                    <span class="loot-search-hint" data-search-hint="${escapeHtml(it.lootUid)}">
                      ${isSearching ? "수색 중..." : "터치해 우선 확인"}
                    </span>
                  </div>
                </div>
              `;
            }

            const rarInfo = getRarityInfo(it.rarity);
            const fitsBag = Boolean(canAddItemToGrid(run.bagGrid, it));
            const fitsSafe = Boolean(it.safeAllowed && canAddItemToGrid(run.safeGrid, it));
            const isJustRevealed = justRevealedUids.has(it.lootUid);
            const isSelLoot = sel && sel.zone === "loot" && sel.lootUid === it.lootUid;

            return `
              <div
                class="loot-card is-revealed rarity-box-${rarInfo.id} ${isSelLoot ? "is-selected-loot" : ""} ${isJustRevealed ? `just-revealed burst-${rarInfo.id}` : ""}"
                data-loot-uid="${escapeHtml(it.lootUid)}"
                title="클릭하여 상세정보 보기"
              >
                ${isJustRevealed ? `<div class="loot-reveal-flash flash-${rarInfo.id}" aria-hidden="true"></div>` : ""}
                <div class="loot-art-box">
                  ${renderItemArtSvg(it)}
                </div>
                <div class="loot-card-body">
                  <div class="loot-card-head">
                    <strong class="rarity-${rarInfo.id}">${escapeHtml(it.name)}</strong>
                    <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
                    ${(it.qty || 1) > 1 ? `<span class="badge" style="color:#fef08a;">×${it.qty}</span>` : ""}
                    ${it.kind === "equipment" && !canClassEquipItem(data.itemMap[it.id] || it, run.classId) ? `<span class="badge equip-class-locked" style="font-size:0.58rem;padding:1px 4px;">🚫 타직업</span>` : ""}
                  </div>
                  ${buildCompactItemStats(it, data)}
                </div>
                <div class="loot-card-actions">
                  <button
                    type="button"
                    class="btn-primary loot-take-btn"
                    data-take-uid="${escapeHtml(it.lootUid)}"
                    ${fitsBag ? "" : "disabled"}
                  >
                    ${fitsBag ? "수납" : "가득"}
                  </button>
                  ${
                    it.safeAllowed
                      ? `
                      <button
                        type="button"
                        class="btn-portal loot-safe-btn"
                        data-safe-uid="${escapeHtml(it.lootUid)}"
                        ${fitsSafe ? "" : "disabled"}
                        title="안전 보관함 수납"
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

  const bagBgCells = Array.from({ length: run.bagGrid.cols * run.bagGrid.rows })
    .map(() => `<div class="tetris-slot"></div>`)
    .join("");
  const safeBgCells = Array.from({ length: run.safeGrid.cols * run.safeGrid.rows })
    .map(() => `<div class="tetris-slot"></div>`)
    .join("");

  root.classList.remove("hidden");
  root.innerHTML = `
    <div class="loot-split-shell ${isFreshLootOpen ? "fx-enter" : ""}" id="loot-screen-box">
      <section class="loot-left-col">
        <div class="loot-col-header">
          <div class="loot-title-line">
            <h3 class="loot-screen-title">${lootSession.title || "🎁 전리품"}</h3>
            ${unrevealed.length > 0 ? `<span class="badge loot-searching-pill">🔍 ${unrevealed.length}</span>` : ""}
          </div>
          <div class="loot-left-actions">
            ${
              takeableCount > 0
                ? `<button type="button" id="btn-loot-take-all" class="btn-primary btn-inv-tool">모두 수납 (${takeableCount})</button>`
                : ""
            }
            <button type="button" id="btn-loot-close" class="btn-danger btn-inv-tool">
              ${items.length === 0 ? "닫기" : `돌아가기 (${items.length})`}
            </button>
          </div>
        </div>

        ${lootSession.extraHtml ? `<div class="loot-extra-banner">${lootSession.extraHtml}</div>` : ""}

        <div class="loot-cards-scroll">
          <div class="loot-cards-list">
            ${cardsHtml}
          </div>
        </div>
      </section>

      <section class="loot-right-col">
        <div class="loot-col-header">
          <div class="loot-title-line">
            <strong style="font-size:0.82rem;color:#fff4df;">🎒 가방 (${bagStats.usedCells}/${bagStats.totalCells})</strong>
            <span class="badge">무게 ${bagStats.totalWeight}/${run.maxWeight}</span>
            <span class="badge" style="color:var(--accent-torch);">🔒 ${safeStats.usedCells}/${safeStats.totalCells}</span>
          </div>
          <button type="button" id="btn-loot-sort-bag" class="btn-inv-tool">✨ 자동정리</button>
        </div>

        <div class="loot-inv-grids-wrap">
          <div class="loot-bag-box">
            <div class="tetris-wrap full-stretch loot-tetris-bag">
              <div class="tetris-bg-grid bag-10x5">
                ${bagBgCells}
              </div>
              <div class="tetris-items-layer bag-10x5" data-drop-grid="bag">
                ${renderLootSideGridItems(run.bagGrid, "bag", run.selectedInv)}
              </div>
            </div>
          </div>

          <div class="loot-safe-row">
            <div class="loot-safe-grid-wrap safe-dim-${run.safeGrid.cols}x${run.safeGrid.rows}" style="--safe-cols:${run.safeGrid.cols};--safe-rows:${run.safeGrid.rows};">
              <div class="tetris-wrap safe-box-compact loot-tetris-safe">
                <div class="tetris-bg-grid safe-dyn" style="grid-template-columns:repeat(${run.safeGrid.cols},minmax(0,1fr));grid-template-rows:repeat(${run.safeGrid.rows},minmax(0,1fr));">
                  ${safeBgCells}
                </div>
                <div class="tetris-items-layer safe-dyn" data-drop-grid="safe" style="grid-template-columns:repeat(${run.safeGrid.cols},minmax(0,1fr));grid-template-rows:repeat(${run.safeGrid.rows},minmax(0,1fr));">
                  ${renderLootSideGridItems(run.safeGrid, "safe", run.selectedInv)}
                </div>
              </div>
            </div>
            <div class="loot-safe-meta">
              <strong style="color:var(--accent-torch);font-size:0.72rem;">🔒 안전 보관함 (${safeStats.usedCells}/${safeStats.totalCells}) · ${run.safeGrid.cols}×${run.safeGrid.rows}</strong>
              <span class="muted" style="font-size:0.63rem;">보석·열쇠·재료 드래그 보관 · 하이드아웃에서 확장 가능</span>
            </div>
          </div>

          ${renderLootFloatingInspectorHtml({ run, data, lootItems: items })}
        </div>
      </section>
    </div>
  `;

  justRevealedUids.clear();
  const newCardsScrollEl = root.querySelector(".loot-cards-scroll");
  if (newCardsScrollEl && savedLootScrollTop > 0) {
    newCardsScrollEl.scrollTop = savedLootScrollTop;
  }

  const triggerRerender = () => {
    renderLootScreen({
      root,
      run,
      data,
      lootSession,
      onTakeItem,
      onTakeToSafe,
      onTakeAll,
      onSelectBagItem,
      onBagAction,
      onBagDragMove,
      onBagDragMerge,
      onClose
    });
  };

  const rightColEl = root.querySelector(".loot-right-col");
  if (rightColEl) {
    bindTetrisInventoryDrag({
      container: rightColEl,
      grids: { bag: run.bagGrid, safe: run.safeGrid },
      readOnly: false,
      onTapGridItem: (zone, uid) => {
        soundFx.playClick();
        if (onSelectBagItem) {
          const isSame = run.selectedInv && run.selectedInv.zone === zone && run.selectedInv.uid === uid;
          onSelectBagItem(isSame ? null : { zone, uid });
        }
      },
      onDropToGrid: (payload) => {
        if (onBagDragMove) onBagDragMove(payload);
      },
      onMergeStack: (payload) => {
        if (onBagDragMerge) onBagDragMerge(payload);
      }
    });
  }

  root.querySelectorAll(".loot-card.is-revealed[data-loot-uid]").forEach((cardEl) => {
    cardEl.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      const lootUid = cardEl.dataset.lootUid;
      if (!lootUid || !onSelectBagItem) return;
      soundFx.playClick();
      const isSame = run.selectedInv && run.selectedInv.zone === "loot" && run.selectedInv.lootUid === lootUid;
      onSelectBagItem(isSame ? null : { zone: "loot", lootUid });
    });
  });

  root.querySelectorAll("[data-loot-inv-action]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const act = btn.dataset.lootInvAction;
      if (act === "clear-sel") {
        soundFx.playClick();
        if (onSelectBagItem) onSelectBagItem(null);
      } else if (onBagAction) {
        onBagAction(act);
      }
    });
  });

  const sortBagBtn = root.querySelector("#btn-loot-sort-bag");
  if (sortBagBtn && onBagAction) {
    sortBagBtn.addEventListener("click", () => onBagAction("sort-bag"));
  }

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
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      onTakeItem(btn.dataset.takeUid);
    });
  });

  root.querySelectorAll("[data-safe-uid]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      onTakeToSafe(btn.dataset.safeUid);
    });
  });

  const takeAllBtn = root.querySelector("#btn-loot-take-all");
  if (takeAllBtn) takeAllBtn.addEventListener("click", () => onTakeAll());

  const closeHandler = () => {
    stopLootSearchLoop();
    detachInventoryDrag();
    onClose();
  };
  // 전리품창에서 상세정보창(.inv-float-popover)이 열려 있을 때 다른 빈 칸이나 바깥 영역 클릭 시 자동 닫기
  const lootBoxEl = root.querySelector("#loot-screen-box");
  if (lootBoxEl && run.selectedInv) {
    lootBoxEl.addEventListener("click", (e) => {
      if (
        e.target.closest(".inv-float-popover") ||
        e.target.closest("[data-inv-uid]") ||
        e.target.closest(".loot-card.is-revealed") ||
        e.target.closest("button")
      ) {
        return;
      }
      if (onSelectBagItem) onSelectBagItem(null);
    });
  }

  root.querySelector("#btn-loot-close").addEventListener("click", closeHandler);
  root.onclick = (e) => {
    if (e.target === root) {
      if (run.selectedInv && onSelectBagItem) {
        onSelectBagItem(null);
      } else {
        closeHandler();
      }
    }
  };

  if (activeSearchUid) {
    if (activeSearchTimer !== null) cancelAnimationFrame(activeSearchTimer);
    let lastTickUi = 0;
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
      if (elapsed >= activeSearchDuration) {
        activeSearchTimer = null;
        target.revealed = true;
        justRevealedUids.add(target.lootUid);
        activeSearchUid = null;
        soundFx.playRarityReveal(target.rarity || "common");
        triggerRerender();
        return;
      }

      if (now - lastTickUi >= 45) {
        lastTickUi = now;
        const pct = Math.max(0, Math.min(100, (elapsed / Math.max(1, activeSearchDuration)) * 100));
        const fillEl = root.querySelector(`[data-search-fill="${CSS.escape(activeSearchUid)}"]`);
        const hintEl = root.querySelector(`[data-search-hint="${CSS.escape(activeSearchUid)}"]`);
        const cardEl = root.querySelector(`[data-loot-search-uid="${CSS.escape(activeSearchUid)}"]`);

        if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
        if (cardEl) {
          if (elapsed >= 1750) {
            cardEl.classList.add("tension-high");
            if (hintEl) hintEl.textContent = "✨ 엄청난 기운...!";
          } else if (elapsed >= 1150) {
            cardEl.classList.add("tension-mid");
            if (hintEl) hintEl.textContent = "🔮 범상치 않은 물건...";
          } else if (hintEl) {
            hintEl.textContent = `수색 중... ${(elapsed / 1000).toFixed(1)}s`;
          }
        }

        const tickBucket = Math.floor(elapsed / 380);
        if (tickBucket > activeSearchTickMark && pct < 95) {
          activeSearchTickMark = tickBucket;
          soundFx.playSearchTick();
        }
      }

      activeSearchTimer = requestAnimationFrame(stepSearch);
    };
    activeSearchTimer = requestAnimationFrame(stepSearch);
  }
}
