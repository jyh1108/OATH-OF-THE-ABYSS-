/**
 * 테트리스 인벤토리 공용 손 드래그 · 자동 회전 · 스택 합치기 · 10슬롯 장비 드롭 컨트롤러
 * - v0.18: 드래그 고스트 잔상 버그 완전 수정 (전역 sweep + blur 안전 정리)
 */
import { resolveSmartPlacement, getItemMaxStack } from "../engine/gridInventory.js";
import { getRarityInfo } from "../engine/rarity.js";
import { canEquipItemToSlot } from "../engine/equipmentStats.js";
import { renderItemArtSvg } from "./itemArt.js";
import { soundFx } from "../soundFx.js";

let activeInvDragCleanup = null;

function removeAllOrphanGhosts() {
  document.querySelectorAll(".inv-drag-ghost").forEach((el) => el.remove());
}

export function detachInventoryDrag() {
  if (typeof activeInvDragCleanup === "function") {
    activeInvDragCleanup();
    activeInvDragCleanup = null;
  }
  removeAllOrphanGhosts();
}

export function bindTetrisInventoryDrag({
  container,
  grids,
  readOnly = false,
  onTapGridItem,
  onTapEquipSlot,
  onDropToGrid,
  onMergeStack,
  onDropToEquip,
  onDropEquipToGrid,
  onDropToTab
}) {
  detachInventoryDrag();
  if (!container) return;

  let dragState = null;

  const clearPreviewCells = () => {
    container.querySelectorAll(".tetris-preview-box").forEach((el) => el.remove());
    container.querySelectorAll("[data-equip-slot], [data-drop-tab], [data-equip-live-preview]").forEach((el) => {
      el.classList.remove("equip-drop-valid", "equip-drop-invalid");
    });
  };

  const renderGridPreviewBox = (layerEl, spot, valid, tagText = "") => {
    if (!layerEl || !spot) return;
    const box = document.createElement("div");
    box.className = `tetris-preview-box ${valid ? "valid" : "invalid"}`;
    box.style.gridColumn = `${spot.x + 1} / span ${spot.w}`;
    box.style.gridRow = `${spot.y + 1} / span ${spot.h}`;
    if (valid && tagText) {
      box.innerHTML = `<span class="preview-rot-tag">${tagText}</span>`;
    }
    layerEl.appendChild(box);
  };

  const createGhostEl = (item, pointerType = "mouse") => {
    removeAllOrphanGhosts();
    const rar = getRarityInfo(item.rarity);
    const isTouch = pointerType === "touch" || pointerType === "pen";
    const qtyTag = (item.qty || 1) > 1 ? `×${item.qty}` : "";
    const ghost = document.createElement("div");
    ghost.className = `inv-drag-ghost ${isTouch ? "is-touch" : "is-mouse"} rarity-box-${rar.id}`;
    ghost.innerHTML = `
      <div class="ghost-art">${renderItemArtSvg(item)}</div>
      ${qtyTag ? `<span class="ghost-qty">${qtyTag}</span>` : ""}
      <span class="ghost-meta" id="inv-ghost-meta">${item.w}×${item.h}</span>
    `;
    document.body.appendChild(ghost);
    return ghost;
  };

  const positionGhost = (ghost, clientX, clientY) => {
    if (!ghost) return;
    ghost.style.left = `${clientX}px`;
    ghost.style.top = `${clientY}px`;
  };

  // 150칸 스크롤 창고에서 드래그 중 상/하단 가장자리 접근 시 자동 스크롤
  const autoScrollViewport = (clientX, clientY) => {
    const scrollers = container.querySelectorAll(".tetris-scroll-viewport");
    scrollers.forEach((sc) => {
      const r = sc.getBoundingClientRect();
      if (clientX < r.left - 12 || clientX > r.right + 12) return;
      const edge = 36;
      if (clientY >= r.top && clientY <= r.top + edge) {
        sc.scrollTop -= 14;
      } else if (clientY <= r.bottom && clientY >= r.bottom - edge) {
        sc.scrollTop += 14;
      }
    });
  };

  const cleanupDragVisuals = (stateRef = dragState) => {
    clearPreviewCells();
    if (stateRef && stateRef.ghost) {
      stateRef.ghost.remove();
      stateRef.ghost = null;
    }
    if (stateRef && stateRef.sourceEl) {
      stateRef.sourceEl.classList.remove("dragging-source");
    }
    removeAllOrphanGhosts();
  };

  const evaluateDropTarget = (clientX, clientY) => {
    if (!dragState) return null;
    const { item, sourceType, fromZone } = dragState;

    // 1) 13개 장착 장비 슬롯 위 확인 (양손무기 통합 슬롯 포함)
    const equipSlots = Array.from(container.querySelectorAll("[data-equip-slot]"));
    for (const slotEl of equipSlots) {
      const r = slotEl.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        const rawSlotKey = slotEl.dataset.equipSlot;
        const mergedSet = Number(slotEl.dataset.mergedSet || 0);
        let targetSlotKey = rawSlotKey;

        // 양손무기가 점유 중인 통합 슬롯에 보조무기(방패 등)를 드롭하면 해당 세트의 보조칸으로 자동 매핑
        if (mergedSet > 0 && item.kind === "equipment" && item.slot === "offhand") {
          targetSlotKey = mergedSet === 2 ? "offhand2" : "offhand";
        }

        const canEquip = canEquipItemToSlot(item, targetSlotKey);
        slotEl.classList.add(canEquip ? "equip-drop-valid" : "equip-drop-invalid");

        let label = "✖ 불가";
        if (canEquip) {
          if (item.slot === "weapon" && item.twoHanded) {
            const setN = targetSlotKey === "weapon2" || targetSlotKey === "offhand2" ? 2 : 1;
            label = `⚔️ ${setN}번 양손`;
          } else {
            label = `⚔️ 장착`;
          }
        }

        return {
          type: "equip",
          valid: canEquip,
          slotKey: targetSlotKey,
          label
        };
      }
    }

    // 1-A) 실시간 외형 프리뷰 영역 위 드롭 확인 (장비 자동 슬롯 장착 → 즉시 외형 교체!)
    const livePreviewEl = container.querySelector("[data-equip-live-preview]");
    if (livePreviewEl && sourceType === "grid") {
      const pr = livePreviewEl.getBoundingClientRect();
      if (clientX >= pr.left && clientX <= pr.right && clientY >= pr.top && clientY <= pr.bottom) {
        const canEquipLive = item.kind === "equipment";
        livePreviewEl.classList.add(canEquipLive ? "equip-drop-valid" : "equip-drop-invalid");
        return {
          type: "equip",
          valid: canEquipLive,
          slotKey: null,
          label: canEquipLive ? "⚔️ 즉시 착용" : "✖ 장비만 착용"
        };
      }
    }

    // 1-B) 가방/창고 전환 탭 버튼 위 드롭 확인 (탭 전환 없이 바로 반대 보관소로 전송!)
    const tabTargets = Array.from(container.querySelectorAll("[data-drop-tab]"));
    for (const tabEl of tabTargets) {
      const r = tabEl.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        const toZone = tabEl.dataset.dropTab;
        if (sourceType === "grid" && fromZone === toZone) continue;
        tabEl.classList.add("equip-drop-valid");
        const zLabel = toZone === "bag" ? "🎒 가방" : "📦 창고";
        return {
          type: "tab",
          valid: true,
          toZone,
          label: zLabel
        };
      }
    }

    // 2) 그리드 영역 (가방 / 안전함 / 창고) 위 확인
    const gridLayers = Array.from(container.querySelectorAll("[data-drop-grid]"));
    for (const layerEl of gridLayers) {
      const scroller = layerEl.closest(".tetris-scroll-viewport");
      const clipRect = scroller ? scroller.getBoundingClientRect() : null;
      const r = layerEl.getBoundingClientRect();
      const visTop = clipRect ? Math.max(r.top, clipRect.top) : r.top;
      const visBot = clipRect ? Math.min(r.bottom, clipRect.bottom) : r.bottom;
      if (clientX >= r.left - 8 && clientX <= r.right + 8 && clientY >= visTop - 8 && clientY <= visBot + 8) {
        const toZone = layerEl.dataset.dropGrid;
        const targetGrid = grids[toZone];
        if (!targetGrid) continue;

        const cellW = r.width / targetGrid.cols;
        const cellH = r.height / targetGrid.rows;
        const rawCol = Math.max(0, Math.min(targetGrid.cols - 1, Math.floor((clientX - r.left) / cellW)));
        const rawRow = Math.max(0, Math.min(targetGrid.rows - 1, Math.floor((clientY - r.top) / cellH)));

        if (toZone === "safe" && !item.safeAllowed) {
          const cx = Math.max(0, Math.min(targetGrid.cols - item.w, rawCol));
          const cy = Math.max(0, Math.min(targetGrid.rows - item.h, rawRow));
          renderGridPreviewBox(layerEl, { x: cx, y: cy, w: item.w, h: item.h }, false);
          return {
            type: "grid",
            valid: false,
            toZone,
            label: "🔒 불가"
          };
        }

        // 2-1) 같은 스택 아이템 위 합치기
        const maxStack = getItemMaxStack(item);
        if (sourceType === "grid" && maxStack > 1) {
          const underItem = targetGrid.items.find(
            (other) =>
              !(fromZone === toZone && other.uid === item.uid) &&
              other.id === item.id &&
              other.kind === item.kind &&
              rawCol >= other.x &&
              rawCol < other.x + other.w &&
              rawRow >= other.y &&
              rawRow < other.y + other.h &&
              (other.qty || 1) < maxStack
          );
          if (underItem) {
            renderGridPreviewBox(
              layerEl,
              { x: underItem.x, y: underItem.y, w: underItem.w, h: underItem.h },
              true,
              "➕ 합치기"
            );
            return {
              type: "merge",
              valid: true,
              toZone,
              targetUid: underItem.uid,
              label: `➕ 합치기`
            };
          }
        }

        // 2-2) 빈 칸 배치 또는 자동 90도 회전 스냅
        const ignoreUid = sourceType === "grid" && fromZone === toZone ? item.uid : null;
        const smartSpot = resolveSmartPlacement(
          targetGrid,
          rawCol,
          rawRow,
          item.w,
          item.h,
          ignoreUid
        );

        if (smartSpot) {
          renderGridPreviewBox(
            layerEl,
            smartSpot,
            true,
            smartSpot.autoRotated ? "🔄 자동 회전" : ""
          );
          return {
            type: "grid",
            valid: true,
            toZone,
            spot: smartSpot,
            label: smartSpot.autoRotated
              ? `🔄 ${smartSpot.w}×${smartSpot.h}`
              : `${smartSpot.w}×${smartSpot.h}`
          };
        } else {
          const cx = Math.max(0, Math.min(targetGrid.cols - Math.min(targetGrid.cols, item.w), rawCol));
          const cy = Math.max(0, Math.min(targetGrid.rows - Math.min(targetGrid.rows, item.h), rawRow));
          renderGridPreviewBox(
            layerEl,
            { x: cx, y: cy, w: Math.min(targetGrid.cols, item.w), h: Math.min(targetGrid.rows, item.h) },
            false
          );
          return {
            type: "grid",
            valid: false,
            toZone,
            label: "✖ 좁음"
          };
        }
      }
    }

    return null;
  };

  const onPointerMove = (e) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const dist = Math.hypot(dx, dy);

    if (!dragState.isDragging) {
      if (readOnly || dist < 8) return;
      dragState.isDragging = true;
      dragState.sourceEl.classList.add("dragging-source");
      dragState.ghost = createGhostEl(dragState.item, e.pointerType);
      soundFx.playClick();
    }

    e.preventDefault();
    autoScrollViewport(e.clientX, e.clientY);
    positionGhost(dragState.ghost, e.clientX, e.clientY);
    clearPreviewCells();
    const hit = evaluateDropTarget(e.clientX, e.clientY);
    dragState.lastDrop = hit;

    const metaEl = dragState.ghost && dragState.ghost.querySelector("#inv-ghost-meta");
    if (metaEl) {
      if (hit) {
        metaEl.textContent = hit.label;
        dragState.ghost.classList.toggle("ghost-valid", Boolean(hit.valid));
        dragState.ghost.classList.toggle("ghost-invalid", !hit.valid);
      } else {
        metaEl.textContent = `${dragState.item.w}×${dragState.item.h}`;
        dragState.ghost.classList.remove("ghost-valid", "ghost-invalid");
      }
    }
  };

  const onPointerUp = (e) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    const d = dragState;
    // 반드시 cleanupDragVisuals(d)를 먼저 호출해 고스트를 확실히 제거!
    cleanupDragVisuals(d);
    dragState = null;

    try {
      if (d.sourceEl.hasPointerCapture && d.sourceEl.hasPointerCapture(d.pointerId)) {
        d.sourceEl.releasePointerCapture(d.pointerId);
      }
    } catch {
      // ignore
    }

    if (!d.isDragging) {
      if (d.sourceType === "grid" && onTapGridItem) {
        onTapGridItem(d.fromZone, d.item.uid);
      } else if (d.sourceType === "equip" && onTapEquipSlot) {
        onTapEquipSlot(d.slotKey);
      }
      return;
    }

    const drop = d.lastDrop;
    if (!drop || !drop.valid) {
      soundFx.playClassSelect("locked");
      return;
    }

    if (drop.type === "tab") {
      if (onDropToTab) {
        onDropToTab({
          sourceType: d.sourceType,
          fromZone: d.fromZone,
          uid: d.item && d.item.uid,
          slotKey: d.slotKey,
          toZone: drop.toZone
        });
      }
    } else if (d.sourceType === "grid" && drop.type === "merge") {
      if (onMergeStack) {
        onMergeStack({
          fromZone: d.fromZone,
          srcUid: d.item.uid,
          toZone: drop.toZone,
          targetUid: drop.targetUid
        });
      }
    } else if (d.sourceType === "grid" && drop.type === "grid") {
      if (onDropToGrid) {
        onDropToGrid({
          fromZone: d.fromZone,
          uid: d.item.uid,
          toZone: drop.toZone,
          spot: drop.spot
        });
      }
    } else if (d.sourceType === "grid" && drop.type === "equip") {
      if (onDropToEquip) {
        onDropToEquip({
          fromZone: d.fromZone,
          uid: d.item.uid,
          slotKey: drop.slotKey
        });
      }
    } else if (d.sourceType === "equip" && drop.type === "grid") {
      if (onDropEquipToGrid) {
        onDropEquipToGrid({
          slotKey: d.slotKey,
          toZone: drop.toZone,
          spot: drop.spot
        });
      }
    } else if (d.sourceType === "equip" && drop.type === "equip" && d.slotKey !== drop.slotKey) {
      if (onDropToEquip) {
        onDropToEquip({
          fromZone: "equip",
          fromSlotKey: d.slotKey,
          slotKey: drop.slotKey
        });
      }
    }
  };

  const onPointerCancel = (e) => {
    if (!dragState || (e && e.pointerId !== undefined && e.pointerId !== dragState.pointerId)) return;
    const d = dragState;
    cleanupDragVisuals(d);
    dragState = null;
  };

  const onWindowBlur = () => {
    if (!dragState) return;
    const d = dragState;
    cleanupDragVisuals(d);
    dragState = null;
  };

  container.querySelectorAll("[data-inv-uid]").forEach((btn) => {
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
    btn.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (dragState) {
        cleanupDragVisuals(dragState);
        dragState = null;
      }
      const zone = btn.dataset.invZone;
      const uid = Number(btn.dataset.invUid);
      const grid = grids[zone];
      const item = grid && grid.items.find((i) => i.uid === uid);
      if (!item) return;

      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      dragState = {
        pointerId: e.pointerId,
        sourceType: "grid",
        fromZone: zone,
        item,
        sourceEl: btn,
        startX: e.clientX,
        startY: e.clientY,
        isDragging: false,
        ghost: null,
        lastDrop: null
      };
    });
  });

  container.querySelectorAll("[data-equipped-drag-slot]").forEach((slotBtn) => {
    slotBtn.addEventListener("contextmenu", (e) => e.preventDefault());
    slotBtn.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (dragState) {
        cleanupDragVisuals(dragState);
        dragState = null;
      }
      const slotKey = slotBtn.dataset.equippedDragSlot;
      const itemJson = slotBtn.dataset.equippedItem;
      if (!itemJson) return;
      let item = null;
      try {
        item = JSON.parse(itemJson);
      } catch {
        return;
      }
      if (!item) return;

      try {
        slotBtn.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      dragState = {
        pointerId: e.pointerId,
        sourceType: "equip",
        slotKey,
        item: { kind: "equipment", ...item },
        sourceEl: slotBtn,
        startX: e.clientX,
        startY: e.clientY,
        isDragging: false,
        ghost: null,
        lastDrop: null
      };
    });
  });

  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerCancel);
  window.addEventListener("blur", onWindowBlur);

  activeInvDragCleanup = () => {
    cleanupDragVisuals(dragState);
    dragState = null;
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);
    window.removeEventListener("blur", onWindowBlur);
  };
}
