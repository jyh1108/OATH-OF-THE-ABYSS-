import { getGridStats, calcItemStackWeight, getItemMaxStack } from "../engine/gridInventory.js";
import { getRarityInfo, normalizeRarity } from "../engine/rarity.js";
import { getInstanceGearScore, getSlotIcon, canClassEquipItem, isBeltSlotKey, getConsumableBeltSlot } from "../engine/equipmentStats.js";
import { getEquippedSlotInstance, getBeltSlotInstance } from "../state.js";
import {
  renderLeftEquipmentSheet,
  renderEquipStatBlockHtml
} from "./paperdollView.js";
import { renderItemArtSvg } from "./itemArt.js";
import { bindTetrisInventoryDrag, detachInventoryDrag } from "./gridDragController.js";
import { soundFx } from "../soundFx.js";
import { getRunTotalDeckCount } from "../engine/deck.js";

let activeRunLeftTab = "equip"; // "equip" | "detail"

function renderGridItems(grid, zone, selected) {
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
          title="${it.name} (${it.w}×${it.h})${maxStack > 1 ? ` · ${qty}/${maxStack}개` : ""}"
        >
          ${it.twoHanded ? '<span class="tetris-2h-pill">양손</span>' : ""}
          <div class="tetris-art-wrap">${renderItemArtSvg(it)}</div>
          ${showName ? `<span class="tetris-item-name rarity-${rar}">${it.name}</span>` : ""}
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

function renderFloatingInspectorHtml({ profile, run, data, readOnly }) {
  const sel = run.selectedInv;
  if (!sel) return "";

  if (sel.zone === "equip") {
    if (isBeltSlotKey(sel.slotKey)) {
      const bItem = getBeltSlotInstance(profile, sel.slotKey, data);
      if (!bItem) return "";
      const rarInfo = getRarityInfo(bItem.rarity);
      const bRate = (run.hideoutBonuses && run.hideoutBonuses.consumableBonusRate) || 1.0;
      const isPot = getConsumableBeltSlot(bItem) === "belt_potion";
      const effAmt = Math.round((isPot ? (bItem.healAmount || 18) : (bItem.torchAmount || 35)) * bRate);
      const overflow = isPot
        ? Math.max(0, run.hp + effAmt - run.maxHp)
        : Math.max(0, run.torch + effAmt - 100);
      const isFull = isPot ? run.hp >= run.maxHp : run.torch >= 100;
      const warnLine = isFull
        ? `<p style="margin-top:3px;font-size:0.68rem;color:#fbbf24;">⚠️ 이미 ${isPot ? "체력이 가득 차 있습니다." : "횃불이 100%입니다."}</p>`
        : overflow > 0
        ? `<p style="margin-top:3px;font-size:0.68rem;color:#fca5a5;">⚠️ 회복량(+${effAmt}${isPot ? " HP" : "%"}) 중 최대치 초과분 <strong>${overflow}${isPot ? " HP" : "%"}</strong>는 버려집니다.</p>`
        : "";
      return `
        <div class="inv-float-popover">
          <div class="insp-top-line">
            <strong class="rarity-${rarInfo.id}">${bItem.icon || "🧪"} ${bItem.name}</strong>
            <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
            <span class="badge">벨트 3 · ${bItem.qty}/${bItem.maxStack || 3}</span>
            <div style="margin-left:auto;display:flex;gap:5px;">
              ${!readOnly ? `<button class="btn-primary btn-inv-tool" data-inv-action="use-belt" ${isFull ? "disabled" : ""}>즉시 사용</button>` : ""}
              ${!readOnly ? `<button class="btn-inv-tool" data-inv-action="unequip-to-bag">🎒 해제</button>` : ""}
              <button class="btn-inv-tool" data-inv-action="clear-sel">✕</button>
            </div>
          </div>
          <p class="muted" style="margin-top:3px;font-size:0.7rem;">${bItem.desc} · 탐험 하단 벨트·전투 우상단에서도 즉시 사용 가능</p>
          ${warnLine}
        </div>
      `;
    }
    const eq = getEquippedSlotInstance(profile, sel.slotKey, data);
    if (!eq) return "";
    const rarInfo = getRarityInfo(eq.rarity);
    const gs = getInstanceGearScore(eq, data);
    return `
      <div class="inv-float-popover">
        <div class="insp-top-line">
          <strong class="rarity-${rarInfo.id}">${getSlotIcon(eq.slot)} ${eq.name}</strong>
          <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
          ${gs > 0 ? `<span class="badge">${gs} GS</span>` : `<span class="badge">기본</span>`}
          <div style="margin-left:auto;display:flex;gap:5px;">
            ${!readOnly ? `<button class="btn-inv-tool" data-inv-action="unequip-to-bag">🎒 해제</button>` : ""}
            <button class="btn-inv-tool" data-inv-action="clear-sel">✕</button>
          </div>
        </div>
        <p class="muted" style="margin-top:3px;font-size:0.7rem;">${eq.desc}</p>
        ${renderEquipStatBlockHtml(eq, eq.affixes, eq.rarity, profile.classId)}
      </div>
    `;
  }

  const grid = sel.zone === "bag" ? run.bagGrid : run.safeGrid;
  const selectedItem = grid.items.find((i) => i.uid === sel.uid) || null;
  if (!selectedItem) return "";

  const rarInfo = getRarityInfo(selectedItem.rarity);
  const canRotate = !readOnly && selectedItem.w !== selectedItem.h;
  const qty = Math.max(1, selectedItem.qty || 1);
  const maxStack = getItemMaxStack(selectedItem);
  const eqDef = selectedItem.kind === "equipment" ? data.itemMap[selectedItem.id] : null;
  const gs = eqDef ? getInstanceGearScore(selectedItem, data) : 0;

  return `
    <div class="inv-float-popover">
      <div class="insp-top-line">
        <strong class="rarity-${rarInfo.id}">${selectedItem.name}</strong>
        <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
        ${maxStack > 1 ? `<span class="badge">${qty}/${maxStack}</span>` : ""}
        ${gs > 0 ? `<span class="badge">${gs} GS</span>` : `<span class="badge">${selectedItem.value * qty}G</span>`}
        <span class="badge">무게 ${calcItemStackWeight(selectedItem)}</span>
        <button class="btn-inv-tool" style="margin-left:auto;" data-inv-action="clear-sel">✕</button>
      </div>
      <p class="muted" style="margin-top:3px;font-size:0.7rem;">${selectedItem.desc}</p>
      ${(() => {
        const cSlot = getConsumableBeltSlot(selectedItem);
        if (!cSlot) return "";
        const cRate = (run.hideoutBonuses && run.hideoutBonuses.consumableBonusRate) || 1.0;
        const tDef = data && data.treasureMap ? data.treasureMap[selectedItem.id] : null;
        const isPot = cSlot === "belt_potion";
        const effAmt = Math.round((isPot ? (selectedItem.healAmount || (tDef && tDef.healAmount) || 18) : (selectedItem.torchAmount || (tDef && tDef.torchAmount) || 35)) * cRate);
        const overflow = isPot ? Math.max(0, run.hp + effAmt - run.maxHp) : Math.max(0, run.torch + effAmt - 100);
        const isFull = isPot ? run.hp >= run.maxHp : run.torch >= 100;
        if (isFull) return `<p style="margin-top:3px;font-size:0.68rem;color:#fbbf24;">⚠️ 이미 ${isPot ? "체력이 가득 차 있습니다." : "횃불이 100%입니다."}</p>`;
        if (overflow > 0) return `<p style="margin-top:3px;font-size:0.68rem;color:#fca5a5;">⚠️ 즉시 사용 시 최대치 초과분 <strong>${overflow}${isPot ? " HP" : "%"}</strong>는 버려집니다.</p>`;
        return "";
      })()}
      ${eqDef ? renderEquipStatBlockHtml(eqDef, selectedItem.affixes, selectedItem.rarity, profile.classId) : ""}
      ${
        !readOnly
          ? `
        <div class="inv-inspector-actions">
          ${sel.zone === "bag" && selectedItem.kind === "equipment" ? (!canClassEquipItem(eqDef || selectedItem, profile.classId) ? `<span class="badge equip-class-locked">🚫 현재 직업 착용 불가</span>` : (eqDef && eqDef.canOffhand ? `<button class="btn-primary" data-inv-action="equip-s1">1번 주</button><button class="btn-primary" data-inv-action="equip-s1-off">1번 보조</button><button class="btn-primary" data-inv-action="equip-s2">2번 주</button><button class="btn-primary" data-inv-action="equip-s2-off">2번 보조</button>` : (selectedItem.slot === "weapon" || selectedItem.slot === "offhand" ? `<button class="btn-primary" data-inv-action="equip-s1">1번 장착</button><button class="btn-primary" data-inv-action="equip-s2">2번 장착</button>` : `<button class="btn-primary" data-inv-action="equip">⚔️ 장착</button>`))) : ""}
          ${getConsumableBeltSlot(selectedItem) ? `<button class="btn-primary" data-inv-action="equip-belt">${getConsumableBeltSlot(selectedItem) === "belt_oil" ? "🔥 벨트 장착" : "🧪 벨트 장착"}</button>` : ""}${selectedItem.type === "consumable" ? `<button class="btn-primary" data-inv-action="use">즉시 사용</button>` : ""}
          ${canRotate ? `<button data-inv-action="rotate">🔄 회전</button>` : ""}
          ${sel.zone === "bag" && selectedItem.safeAllowed ? `<button class="btn-portal" data-inv-action="to-safe">🔒 보관함</button>` : ""}
          ${sel.zone === "safe" ? `<button data-inv-action="to-bag">🎒 가방</button>` : ""}
          <button class="btn-danger" data-inv-action="drop" title="삭제되지 않고 현재 방 전리품칸에 보관됩니다">🎁 전리품으로 버리기</button>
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
  onDragUnequip,
  onSwitchWeaponSet
}) {
  if (!isOpen || !run) {
    detachInventoryDrag();
    activeRunLeftTab = "equip";
    root.classList.add("hidden");
    root.innerHTML = "";
    return;
  }

  const bagStats = getGridStats(run.bagGrid);
  const safeStats = getGridStats(run.safeGrid);

  root.classList.remove("hidden");
  root.innerHTML = `
    <div class="inv-modal-fullscreen" id="inv-modal-box">
      <div class="oath-inv-screen modal-fit">
        <!-- 좌측 패널: 인체 10슬롯 페이퍼돌 + 캐릭터 명판/스킬 + 능력치 -->
        <section class="oath-inv-panel left-col">
          ${renderLeftEquipmentSheet({
            profile,
            data,
            run,
            maxHp: run.maxHp,
            currentHp: run.hp,
            deckCount: getRunTotalDeckCount(run, data),
            selected: run.selectedInv,
            activeLeftTab: activeRunLeftTab,
            readOnly,
            allowStarterDrag: true,
            onShowDeckBtn: false
          })}
        </section>

        <!-- 우측 패널: 가방 (소지품 5×4) + 안전 보관함 (2×2) + 하단 자동정리 -->
        <section class="oath-inv-panel right-col">
          <div class="oath-bag-header">
            <div class="oath-bag-title">
              <span class="bag-title-ico">🎒</span>
              <h2>가방 (50칸)</h2>
              <span class="badge">${readOnly ? "전투 중 확인 전용" : `무게 ${bagStats.totalWeight}/${run.maxWeight} · 짐 ${run.burdenCards}`}</span>
            </div>
            <button id="btn-close-inv" class="btn-danger btn-inv-tool">✕ 닫기</button>
          </div>

          <div class="oath-grid-stage dungeon-bag-stage">
            <div class="dungeon-bag-stack">
              <div class="bag-main-wrap">
                <div class="tetris-wrap full-stretch">
                  <div class="tetris-bg-grid bag-10x5">
                    ${Array.from({ length: 50 }, () => '<div class="tetris-slot"></div>').join("")}
                  </div>
                  <div class="tetris-items-layer bag-10x5" data-drop-grid="bag">
                    ${renderGridItems(run.bagGrid, "bag", run.selectedInv)}
                  </div>
                </div>
              </div>

              <div class="safe-bottom-bar">
                <div class="safe-bar-grid">
                  <div class="tetris-wrap safe-box-compact safe-dim-${run.safeGrid.cols}x${run.safeGrid.rows}" style="--safe-cols:${run.safeGrid.cols};--safe-rows:${run.safeGrid.rows};">
                    <div class="tetris-bg-grid safe-dyn" style="grid-template-columns:repeat(${run.safeGrid.cols},minmax(0,1fr));grid-template-rows:repeat(${run.safeGrid.rows},minmax(0,1fr));">
                      ${Array.from({ length: run.safeGrid.cols * run.safeGrid.rows }, () => '<div class="tetris-slot"></div>').join("")}
                    </div>
                    <div class="tetris-items-layer safe-dyn" data-drop-grid="safe" style="grid-template-columns:repeat(${run.safeGrid.cols},minmax(0,1fr));grid-template-rows:repeat(${run.safeGrid.rows},minmax(0,1fr));">
                      ${renderGridItems(run.safeGrid, "safe", run.selectedInv)}
                    </div>
                  </div>
                </div>
                <div class="safe-bar-info">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <strong style="color:var(--accent-torch);font-size:0.78rem;">🔒 안전 보관함 (${safeStats.usedCells}/${safeStats.totalCells})</strong>
                    <span class="badge">${run.safeGrid.cols}×${run.safeGrid.rows} · 사망 시 보존</span>
                  </div>
                  <p class="muted" style="font-size:0.68rem;margin-top:3px;">
                    보석·열쇠·횃불 기름·약초·희귀 재료를 보관합니다. 은신처 하이드아웃 <strong>[🔒 비밀 안전함]</strong>에서 칸수를 늘릴 수 있습니다.
                  </p>
                </div>
              </div>
            </div>

            ${renderFloatingInspectorHtml({ profile, run, data, readOnly })}
          </div>

          <div class="oath-bag-footer">
            <div class="oath-bag-cap">
              <span>🎒</span>
              <span>인벤토리 <strong>${bagStats.usedCells} / ${bagStats.totalCells}</strong></span>
            </div>
            ${
              !readOnly
                ? `<button class="btn-primary btn-shine btn-autosort-gold" data-inv-action="sort-bag">✨ 자동정리</button>`
                : `<span class="badge">전투 중 정리 불가</span>`
            }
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

  root.querySelectorAll("[data-switch-left]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.switchLeft;
      if (activeRunLeftTab === next) return;
      activeRunLeftTab = next;
      soundFx.playClick();
      renderInventoryOverlay({
        root,
        profile,
        run,
        data,
        isOpen,
        readOnly,
        onClose,
        onSelectInv,
        onInvAction,
        onDragMove,
        onDragMerge,
        onDragEquip,
        onDragUnequip,
        onSwitchWeaponSet
      });
    });
  });

  root.querySelectorAll("[data-switch-wset]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (onSwitchWeaponSet) onSwitchWeaponSet(Number(btn.dataset.switchWset) === 2 ? 2 : 1);
    });
  });

  root.querySelectorAll("[data-inv-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.invAction === "clear-sel") {
        onSelectInv(null);
        return;
      }
      onInvAction(btn.dataset.invAction);
    });
  });

  bindTetrisInventoryDrag({
    container: root.querySelector("#inv-modal-box"),
    grids: { bag: run.bagGrid, safe: run.safeGrid },
    readOnly,
    classId: profile.classId,
    onTapGridItem: (zone, uid) => {
      if (run.selectedInv && run.selectedInv.zone === zone && run.selectedInv.uid === uid) {
        onSelectInv(null);
      } else {
        onSelectInv({ zone, uid });
      }
    },
    onTapEquipSlot: (slotKey) => {
      if (run.selectedInv && run.selectedInv.zone === "equip" && run.selectedInv.slotKey === slotKey) {
        onSelectInv(null);
      } else {
        onSelectInv({ zone: "equip", slotKey });
      }
    },
    onDropToGrid: (payload) => { if (onDragMove) onDragMove(payload); },
    onMergeStack: (payload) => { if (onDragMerge) onDragMerge(payload); },
    onDropToEquip: (payload) => { if (onDragEquip) onDragEquip(payload); },
    onDropEquipToGrid: (payload) => { if (onDragUnequip) onDragUnequip(payload); }
  });
}
