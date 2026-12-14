import { getGridStats, calcItemStackWeight, getItemMaxStack } from "../engine/gridInventory.js";
import { getRarityInfo, normalizeRarity } from "../engine/rarity.js";
import {
  EQUIP_SLOT_DEFS,
  calcProfileEquipmentStats,
  getBaseFixedStats,
  formatStatEntries,
  formatAffixList,
  getInstanceGearScore,
  getSlotIcon
} from "../engine/equipmentStats.js";
import { getEquippedSlotInstance } from "../state.js";
import { renderClassPortraitSvg } from "./heroArt.js";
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
          <span class="tetris-item-icon">${it.icon}</span>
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

function renderStatsChips(stats) {
  const chips = [];
  chips.push(`<span class="stat-mini-chip gs">⚖️ ${stats.gearScore} GS</span>`);
  if (stats.attackPower > 0) chips.push(`<span class="stat-mini-chip atk">⚔️ +${stats.attackPower}</span>`);
  if (stats.blockPower > 0) chips.push(`<span class="stat-mini-chip blk">🛡️ +${stats.blockPower}</span>`);
  if (stats.startBlock > 0) chips.push(`<span class="stat-mini-chip">🏰 +${stats.startBlock}</span>`);
  if (stats.maxHp > 0) chips.push(`<span class="stat-mini-chip hp">❤️ +${stats.maxHp}</span>`);
  if (stats.bonusWeight > 0) chips.push(`<span class="stat-mini-chip">📦 +${stats.bonusWeight}</span>`);
  if (stats.torchSave > 0) chips.push(`<span class="stat-mini-chip">🔥 -${stats.torchSave}%</span>`);
  if (stats.firstTurnDraw > 0) chips.push(`<span class="stat-mini-chip">🃏 +${stats.firstTurnDraw}</span>`);
  return chips.join("");
}

function renderEquippedPaperdoll({ profile, run, data, readOnly }) {
  const cls = data.classMap[profile.classId] || data.classes[0];
  const sel = run.selectedInv;
  const eqStats = calcProfileEquipmentStats(profile, data);

  return `
    <div class="dnd-paperdoll-head">
      <div class="dnd-char-thumb" style="border-color:${cls.themeColor || "var(--accent-torch)"};">
        ${renderClassPortraitSvg(cls)}
      </div>
      <div class="dnd-char-meta">
        <strong>${profile.name}</strong>
        <span>❤️ ${run.hp}/${run.maxHp} · 🃏 ${run.deckIds.length}장</span>
      </div>
    </div>

    <div class="dnd-live-stats-bar">${renderStatsChips(eqStats)}</div>

    <div class="dnd-equip-grid-10">
      ${EQUIP_SLOT_DEFS.map((slot) => {
        const eq = getEquippedSlotInstance(profile, slot.key, data);
        const isSel = sel && sel.zone === "equip" && sel.slotKey === slot.key;

        if (!eq) {
          return `
            <button
              type="button"
              class="dnd-equip-slot compact empty ${isSel ? "selected" : ""}"
              data-equip-slot="${slot.key}"
              data-slot-label="${slot.label}"
              title="${slot.label} 슬롯 (비어 있음)"
            >
              <div class="dnd-slot-top">
                <span class="dnd-slot-label">${slot.icon} ${slot.label}</span>
              </div>
              <span class="dnd-slot-sub">비어 있음</span>
            </button>
          `;
        }

        const rarInfo = getRarityInfo(eq.rarity);
        const affixCnt = Array.isArray(eq.affixes) ? eq.affixes.length : 0;
        const dragAttrs = !readOnly
          ? `data-equipped-drag-slot="${slot.key}" data-equipped-item='${JSON.stringify({
              instId: eq.instId,
              id: eq.id,
              name: eq.name,
              icon: getSlotIcon(eq.slot),
              rarity: rarInfo.id,
              affixes: eq.affixes || [],
              slot: eq.slot,
              freeBasic: Boolean(eq.freeBasic),
              w: eq.w,
              h: eq.h,
              weight: eq.weight,
              value: eq.value,
              safeAllowed: false,
              desc: eq.desc
            }).replace(/'/g, "&#39;")}'`
          : "";

        return `
          <button
            type="button"
            class="dnd-equip-slot compact rarity-box-${rarInfo.id} ${isSel ? "selected" : ""}"
            data-equip-slot="${slot.key}"
            data-slot-label="${slot.label}"
            ${dragAttrs}
            title="${eq.name} (${rarInfo.label})"
          >
            <div class="dnd-slot-top">
              <span class="dnd-slot-label">${slot.icon} ${slot.label}</span>
              <span class="dnd-mini-rar rarity-${rarInfo.id}">${rarInfo.label}</span>
            </div>
            <div class="dnd-slot-item-name rarity-${rarInfo.id}">${eq.name}</div>
            <div class="dnd-slot-sub">${rarInfo.gearScore > 0 ? `${rarInfo.gearScore}GS` : "기본"}${affixCnt > 0 ? ` · +${affixCnt}옵` : ""}</div>
          </button>
        `;
      }).join("")}
    </div>
  `;
}

function renderEquipStatBlock(itemDef, affixes = []) {
  const fixedList = formatStatEntries(getBaseFixedStats(itemDef));
  const affixList = formatAffixList(affixes);
  return `
    ${
      fixedList.length
        ? `<div class="insp-stat-block fixed">
            <span class="insp-stat-head">고정 스탯</span>
            <div class="insp-stat-list">${fixedList.map((t) => `<span>${t}</span>`).join("")}</div>
          </div>`
        : ""
    }
    ${
      affixList.length
        ? `<div class="insp-stat-block random">
            <span class="insp-stat-head">랜덤 추가 옵션 (${affixList.length})</span>
            <div class="insp-stat-list">${affixList.map((t) => `<span>✦ ${t}</span>`).join("")}</div>
          </div>`
        : ""
    }
  `;
}

function renderInspectorHtml({ profile, run, data, readOnly }) {
  const sel = run.selectedInv;
  if (!sel) {
    return `<div class="inv-inspector muted">아이템을 탭하거나 손으로 드래그해 이동·자동 회전·스택 합치기·실시간 장비 교체를 할 수 있습니다.</div>`;
  }

  if (sel.zone === "equip") {
    const eq = getEquippedSlotInstance(profile, sel.slotKey, data);
    if (!eq) return `<div class="inv-inspector muted">비어 있는 장비 슬롯입니다.</div>`;
    const rarInfo = getRarityInfo(eq.rarity);
    const gs = getInstanceGearScore(eq, data);
    return `
      <div class="inv-inspector">
        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
          <strong class="rarity-${rarInfo.id}">${getSlotIcon(eq.slot)} ${eq.name}</strong>
          <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
          ${gs > 0 ? `<span class="badge">${gs} GS</span>` : ""}
        </div>
        <p class="muted" style="margin-top:4px;font-size:0.72rem;">${eq.desc}</p>
        ${renderEquipStatBlock(eq, eq.affixes)}
        ${
          !readOnly
            ? `<div class="inv-inspector-actions"><button data-inv-action="unequip-to-bag">🎒 가방으로 해제</button></div>`
            : ""
        }
      </div>
    `;
  }

  const grid = sel.zone === "bag" ? run.bagGrid : run.safeGrid;
  const selectedItem = grid.items.find((i) => i.uid === sel.uid) || null;
  if (!selectedItem) {
    return `<div class="inv-inspector muted">아이템을 선택하면 상세 정보와 조작 버튼이 표시됩니다.</div>`;
  }

  const rarInfo = getRarityInfo(selectedItem.rarity);
  const canRotate = !readOnly && selectedItem.w !== selectedItem.h;
  const qty = Math.max(1, selectedItem.qty || 1);
  const maxStack = getItemMaxStack(selectedItem);
  const eqDef = selectedItem.kind === "equipment" ? data.itemMap[selectedItem.id] : null;
  const gs = eqDef ? getInstanceGearScore(selectedItem, data) : 0;

  return `
    <div class="inv-inspector">
      <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
        <strong class="rarity-${rarInfo.id}">${selectedItem.icon} ${selectedItem.name}</strong>
        <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
        ${maxStack > 1 ? `<span class="badge">${qty}/${maxStack}개</span>` : ""}
        ${gs > 0 ? `<span class="badge">${gs} GS</span>` : `<span class="badge">${selectedItem.value * qty}G</span>`}
        <span class="badge">무게 ${calcItemStackWeight(selectedItem)}</span>
      </div>
      <p class="muted" style="margin-top:4px;font-size:0.72rem;">${selectedItem.desc}</p>
      ${eqDef ? renderEquipStatBlock(eqDef, selectedItem.affixes) : ""}
      ${
        !readOnly
          ? `
        <div class="inv-inspector-actions">
          ${
            sel.zone === "bag" && selectedItem.kind === "equipment"
              ? `<button class="btn-primary" data-inv-action="equip">⚔️ 즉시 장착</button>`
              : ""
          }
          ${
            selectedItem.type === "consumable"
              ? `<button class="btn-primary" data-inv-action="use">즉시 사용 (1개)</button>`
              : ""
          }
          ${canRotate ? `<button data-inv-action="rotate">🔄 회전</button>` : ""}
          ${
            sel.zone === "bag" && selectedItem.safeAllowed
              ? `<button class="btn-portal" data-inv-action="to-safe">보관함 이동</button>`
              : ""
          }
          ${sel.zone === "safe" ? `<button data-inv-action="to-bag">가방으로</button>` : ""}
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

  root.classList.remove("hidden");
  root.innerHTML = `
    <div class="inv-modal-box" id="inv-modal-box">
      <div class="inv-modal-header">
        <div>
          <h2 style="color:var(--accent-torch);margin:0;">🎒 탐험 인벤토리 & 10슬롯 장비</h2>
          <span class="muted" style="font-size:0.74rem;">
            ${
              readOnly
                ? "전투 중에는 확인만 가능합니다."
                : "손 드래그 이동 · 자동 회전 · 같은 재료/소모품 합치기(약초/물약 3개 · 철/광물 5개) · 실시간 장비 교체"
            }
          </span>
        </div>
        <button id="btn-close-inv" class="btn-danger">✕ 닫기</button>
      </div>

      <div class="inv-modal-grid dnd-3col">
        <!-- 1열: 10슬롯 내 장착 장비 페이퍼돌 -->
        <section class="inv-col-box">
          <div class="inv-section-head">
            <h3>🧍 내 장비 (10슬롯)</h3>
            <span class="badge">${run.modeDef ? `${run.modeDef.icon} ${run.modeDef.name}` : "탐험 중"}</span>
          </div>
          ${renderEquippedPaperdoll({ profile, run, data, readOnly })}
        </section>

        <!-- 2열: 테트리스 가방 (5×4) + 자동정리 -->
        <section class="inv-col-box">
          <div class="inv-section-head">
            <h3>🎒 가방 (${bagStats.usedCells}/${bagStats.totalCells}칸)</h3>
            <div class="inv-toolbar-btns">
              <span class="badge">무게 ${bagStats.totalWeight}/${run.maxWeight} · 짐 ${run.burdenCards}</span>
              ${
                !readOnly
                  ? `<button class="btn-primary btn-inv-tool" data-inv-action="sort-bag" title="스택 통합 + 큰 아이템·높은 등급순 자동정리">✨ 자동정리</button>`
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
        </section>

        <!-- 3열: 안전 보관함 (2×2) + 상세 인스펙터 -->
        <section class="inv-col-box">
          <div class="inv-section-head">
            <h3>🔒 안전함 (${safeStats.usedCells}/${safeStats.totalCells})</h3>
            ${
              !readOnly && run.safeGrid.items.length > 1
                ? `<button class="btn-inv-tool" data-inv-action="sort-safe">✨ 정리</button>`
                : `<span class="badge">사망 시 보존</span>`
            }
          </div>
          <p class="muted" style="font-size:0.68rem;margin-top:2px;">보석·열쇠·기름·희귀 재료 수납 가능</p>

          <div class="tetris-wrap" style="max-width: 196px;">
            <div class="tetris-bg-grid safe-2x2">
              ${Array.from({ length: 4 }, () => '<div class="tetris-slot"></div>').join("")}
            </div>
            <div class="tetris-items-layer safe-2x2" data-drop-grid="safe">
              ${renderGridItems(run.safeGrid, "safe", run.selectedInv)}
            </div>
          </div>

          <div id="inv-inspector-slot">
            ${renderInspectorHtml({ profile, run, data, readOnly })}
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
