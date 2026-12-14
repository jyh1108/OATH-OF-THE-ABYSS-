import { getGridStats, calcItemStackWeight, getItemMaxStack } from "../engine/gridInventory.js";
import { getRarityInfo, normalizeRarity } from "../engine/rarity.js";
import {
  calcProfileEquipmentStats,
  getInstanceGearScore,
  getSlotIcon
} from "../engine/equipmentStats.js";
import { getEquippedSlotInstance } from "../state.js";
import {
  renderAnatomicalPaperdoll,
  renderEquipStatBlockHtml
} from "./paperdollView.js";
import { renderItemArtSvg } from "./itemArt.js";
import { bindTetrisInventoryDrag, detachInventoryDrag } from "./gridDragController.js";

function renderGridItems(grid, zone, selected) {
  return grid.items
    .map((it) => {
      const isSel = selected && selected.zone === zone && selected.uid === it.uid;
      const rar = normalizeRarity(it.rarity);
      const qty = Math.max(1, it.qty || 1);
      const maxStack = getItemMaxStack(it);
      const cls = [
        "tetris-item",
        `kind-${it.kind}`,
        `rarity-box-${rar}`,
        it.type ? `type-${it.type}` : "",
        it.safeAllowed ? "safe-ok" : "",
        isSel ? "selected" : ""
      ].join(" ");
      const style = `grid-column:${it.x + 1} / span ${it.w}; grid-row:${it.y + 1} / span ${it.h};`;
      return `
        <button
          type="button"
          class="${cls}"
          style="${style}"
          data-inv-zone="${zone}"
          data-inv-uid="${it.uid}"
          title="${it.name} (${it.w}×${it.h})${maxStack > 1 ? ` · ${qty}/${maxStack}개` : ""}"
        >
          <div class="tetris-art-wrap">${renderItemArtSvg(it)}</div>
          <span class="tetris-item-name rarity-${rar}">${it.name}</span>
          <span class="tetris-item-size">${it.w}×${it.h}</span>
          ${
            maxStack > 1
              ? `<span class="tetris-stack-qty ${qty >= maxStack ? "full" : ""}">×${qty}</span>`
              : ""
          }
        </button>
      `;
    })
    .join("");
}

function renderInspectorHtml({ profile, run, data, readOnly }) {
  const sel = run.selectedInv;
  if (!sel) {
    return `<div class="inv-inspector compact-bar muted">아이템을 드래그해 이동·자동 회전·스택 합치기·실시간 장착할 수 있습니다.</div>`;
  }

  if (sel.zone === "equip") {
    const eq = getEquippedSlotInstance(profile, sel.slotKey, data);
    if (!eq) return `<div class="inv-inspector compact-bar muted">비어 있는 장비 슬롯입니다.</div>`;
    const rarInfo = getRarityInfo(eq.rarity);
    const gs = getInstanceGearScore(eq, data);
    return `
      <div class="inv-inspector compact-bar">
        <div class="insp-top-line">
          <strong class="rarity-${rarInfo.id}">${getSlotIcon(eq.slot)} ${eq.name}</strong>
          <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
          ${gs > 0 ? `<span class="badge">${gs} GS</span>` : `<span class="badge">기본</span>`}
          ${
            !readOnly
              ? `<button class="btn-inv-tool" style="margin-left:auto;" data-inv-action="unequip-to-bag">🎒 해제</button>`
              : ""
          }
        </div>
        <p class="muted" style="margin-top:3px;font-size:0.7rem;">${eq.desc}</p>
        ${renderEquipStatBlockHtml(eq, eq.affixes)}
      </div>
    `;
  }

  const grid = sel.zone === "bag" ? run.bagGrid : run.safeGrid;
  const selectedItem = grid.items.find((i) => i.uid === sel.uid) || null;
  if (!selectedItem) {
    return `<div class="inv-inspector compact-bar muted">아이템을 선택하세요.</div>`;
  }

  const rarInfo = getRarityInfo(selectedItem.rarity);
  const canRotate = !readOnly && selectedItem.w !== selectedItem.h;
  const qty = Math.max(1, selectedItem.qty || 1);
  const maxStack = getItemMaxStack(selectedItem);
  const eqDef = selectedItem.kind === "equipment" ? data.itemMap[selectedItem.id] : null;
  const gs = eqDef ? getInstanceGearScore(selectedItem, data) : 0;

  return `
    <div class="inv-inspector compact-bar">
      <div class="insp-top-line">
        <strong class="rarity-${rarInfo.id}">${selectedItem.name}</strong>
        <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
        ${maxStack > 1 ? `<span class="badge">${qty}/${maxStack}</span>` : ""}
        ${gs > 0 ? `<span class="badge">${gs} GS</span>` : `<span class="badge">${selectedItem.value * qty}G</span>`}
        <span class="badge">무게 ${calcItemStackWeight(selectedItem)}</span>
      </div>
      <p class="muted" style="margin-top:3px;font-size:0.7rem;">${selectedItem.desc}</p>
      ${eqDef ? renderEquipStatBlockHtml(eqDef, selectedItem.affixes) : ""}
      ${
        !readOnly
          ? `
        <div class="inv-inspector-actions">
          ${sel.zone === "bag" && selectedItem.kind === "equipment" ? `<button class="btn-primary" data-inv-action="equip">⚔️ 즉시 장착</button>` : ""}
          ${selectedItem.type === "consumable" ? `<button class="btn-primary" data-inv-action="use">즉시 사용 (1개)</button>` : ""}
          ${canRotate ? `<button data-inv-action="rotate">🔄 회전</button>` : ""}
          ${sel.zone === "bag" && selectedItem.safeAllowed ? `<button class="btn-portal" data-inv-action="to-safe">🔒 보관함</button>` : ""}
          ${sel.zone === "safe" ? `<button data-inv-action="to-bag">🎒 가방으로</button>` : ""}
          <button class="btn-danger" data-inv-action="drop">버리기</button>
        </div>
      `
          : ""
      }
    </div>
  `;
}

export function renderInventoryOverlay({
  root,
  profile,
  run,
  data,
  isOpen,
  readOnly = false,
  onClose,
  onSelectInv,
  onInvAction,
  onDragMove,
  onDragMerge,
  onDragEquip,
  onDragUnequip
}) {
  if (!isOpen || !run) {
    detachInventoryDrag();
    root.classList.add("hidden");
    root.innerHTML = "";
    return;
  }

  const bagStats = getGridStats(run.bagGrid);
  const safeStats = getGridStats(run.safeGrid);
  const eqStats = calcProfileEquipmentStats(profile, data);

  root.classList.remove("hidden");
  root.innerHTML = `
    <div class="inv-modal-box" id="inv-modal-box">
      <div class="inv-modal-header">
        <div>
          <h2 style="color:var(--accent-torch);margin:0;">🎒 탐험 인벤토리 & 착용 장비</h2>
          <span class="muted" style="font-size:0.72rem;">
            ${
              readOnly
                ? "전투 중에는 확인만 가능합니다."
                : "손 드래그 이동 · 자동 회전 · 스택 합치기(약초/물약 3개 · 철/광물 5개) · 실시간 장비 장착"
            }
          </span>
        </div>
        <button id="btn-close-inv" class="btn-danger">✕ 닫기</button>
      </div>

      <div class="inv-modal-grid dnd-2page">
        <!-- 좌측: 인체 배치형 10슬롯 페이퍼돌 + 실시간 스탯 + 인스펙터 -->
        <section class="inv-col-box">
          <div class="inv-section-head" style="margin-bottom:5px;">
            <h3>🧍 착용 장비 (10슬롯)</h3>
            <div class="dnd-live-stats-bar" style="margin:0;">
              <span class="stat-mini-chip gs">⚖️ ${eqStats.gearScore} GS</span>
              <span class="stat-mini-chip atk">⚔️ +${eqStats.attackPower}</span>
              <span class="stat-mini-chip blk">🛡️ +${eqStats.blockPower}</span>
              <span class="stat-mini-chip hp">❤️ ${run.hp}/${run.maxHp}</span>
            </div>
          </div>

          ${renderAnatomicalPaperdoll({
            profile,
            data,
            selected: run.selectedInv,
            readOnly,
            allowStarterDrag: true
          })}

          <div id="inv-inspector-slot">
            ${renderInspectorHtml({ profile, run, data, readOnly })}
          </div>
        </section>

        <!-- 우측: 상단 5×4 테트리스 가방 + 하단 2×2 안전 보관함 -->
        <section class="inv-col-box">
          <div class="inv-section-head">
            <h3>🎒 가방 (${bagStats.usedCells}/${bagStats.totalCells}칸)</h3>
            <div class="inv-toolbar-btns">
              <span class="badge">무게 ${bagStats.totalWeight}/${run.maxWeight} · 짐 ${run.burdenCards}</span>
              ${
                !readOnly
                  ? `<button class="btn-primary btn-inv-tool" data-inv-action="sort-bag">✨ 자동정리</button>`
                  : ""
              }
            </div>
          </div>

          <div class="tetris-wrap">
            <div class="tetris-bg-grid bag-5x4">
              ${Array.from({ length: 20 }, () => '<div class="tetris-slot"></div>').join("")}
            </div>
            <div class="tetris-items-layer bag-5x4" data-drop-grid="bag">
              ${renderGridItems(run.bagGrid, "bag", run.selectedInv)}
            </div>
          </div>

          <div class="codex-divider" style="margin:8px 0;"></div>

          <div class="inv-section-head">
            <h3>🔒 안전 보관함 (${safeStats.usedCells}/${safeStats.totalCells}칸)</h3>
            <span class="badge">사망 시 보존 (보석·열쇠·기름·희귀 재료)</span>
          </div>

          <div class="tetris-wrap" style="max-width: 196px;">
            <div class="tetris-bg-grid safe-2x2">
              ${Array.from({ length: 4 }, () => '<div class="tetris-slot"></div>').join("")}
            </div>
            <div class="tetris-items-layer safe-2x2" data-drop-grid="safe">
              ${renderGridItems(run.safeGrid, "safe", run.selectedInv)}
            </div>
          </div>
        </section>
      </div>
    </div>
  `;

  root.onclick = (e) => {
    if (e.target === root) {
      detachInventoryDrag();
      onClose();
    }
  };

  root.querySelector("#btn-close-inv").addEventListener("click", () => {
    detachInventoryDrag();
    onClose();
  });

  root.querySelectorAll("[data-inv-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onInvAction(btn.dataset.invAction);
    });
  });

  bindTetrisInventoryDrag({
    container: root.querySelector("#inv-modal-box"),
    grids: { bag: run.bagGrid, safe: run.safeGrid },
    readOnly,
    onTapGridItem: (zone, uid) => onSelectInv({ zone, uid }),
    onTapEquipSlot: (slotKey) => onSelectInv({ zone: "equip", slotKey }),
    onDropToGrid: (payload) => { if (onDragMove) onDragMove(payload); },
    onMergeStack: (payload) => { if (onDragMerge) onDragMerge(payload); },
    onDropToEquip: (payload) => { if (onDragEquip) onDragEquip(payload); },
    onDropEquipToGrid: (payload) => { if (onDragUnequip) onDragUnequip(payload); }
  });
}
