/**
 * 고성능 테트리스 인벤토리 손 드래그 · 자동 회전 · 스택 합치기 · 13슬롯 장비 드롭 컨트롤러 (v0.44)
 * - 드래그 시작 시 모든 드롭 대상 BoundingRect 1회 캐싱 (pointermove 레이아웃 스래싱 0)
 * - 장비 슬롯 하이라이트 Diff 갱신 + Ghost GPU translate3d() + rAF 프레임 병합으로 장비창 렉 완전 제거
 */
import { resolveSmartPlacement, getItemMaxStack } from "../engine/gridInventory.js";
import { getRarityInfo } from "../engine/rarity.js";
import { canEquipItemToSlot, canClassEquipItem, isBeltSlotKey } from "../engine/equipmentStats.js";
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
  classId = null,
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
  let moveRafId = null;
  let pendingX = 0;
  let pendingY = 0;

  // 현재 하이라이트된 슬롯/탭/그리드 프리뷰 Diff 상태
  let activeHighlightEl = null;
  let activeHighlightClass = "";
  let previewBoxEl = null;
  let previewParentEl = null;
  let lastPreviewKey = "";

  const clearHighlight = () => {
    if (activeHighlightEl && activeHighlightClass) {
      activeHighlightEl.classList.remove(activeHighlightClass);
    }
    activeHighlightEl = null;
    activeHighlightClass = "";
  };

  const setHighlight = (el, cls) => {
    if (activeHighlightEl === el && activeHighlightClass === cls) return;
    clearHighlight();
    if (el && cls) {
      el.classList.add(cls);
      activeHighlightEl = el;
      activeHighlightClass = cls;
    }
  };

  const clearGridPreview = () => {
    if (previewBoxEl && previewBoxEl.parentNode) {
      previewBoxEl.parentNode.removeChild(previewBoxEl);
    }
    previewParentEl = null;
    lastPreviewKey = "";
  };

  const updateGridPreviewBox = (layerEl, spot, valid, tagText = "") => {
    if (!layerEl || !spot) {
      clearGridPreview();
      return;
    }
    const key = `${spot.x},${spot.y},${spot.w},${spot.h},${valid ? 1 : 0},${tagText}`;
    if (previewParentEl === layerEl && lastPreviewKey === key) return;

    if (!previewBoxEl) {
      previewBoxEl = document.createElement("div");
    }
    previewBoxEl.className = `tetris-preview-box ${valid ? "valid" : "invalid"}`;
    previewBoxEl.style.gridColumn = `${spot.x + 1} / span ${spot.w}`;
    previewBoxEl.style.gridRow = `${spot.y + 1} / span ${spot.h}`;
    previewBoxEl.innerHTML = valid && tagText ? `<span class="preview-rot-tag">${tagText}</span>` : "";

    if (previewParentEl !== layerEl) {
      layerEl.appendChild(previewBoxEl);
      previewParentEl = layerEl;
    }
    lastPreviewKey = key;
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
      <span class="ghost-meta">${item.w}×${item.h}</span>
    `;
    document.body.appendChild(ghost);
    return ghost;
  };

  // GPU Compositor-only transform (left/top 레이아웃 재계산 없음!)
  const positionGhost = (ghost, clientX, clientY, isTouch) => {
    if (!ghost) return;
    if (isTouch) {
      ghost.style.transform = `translate3d(${clientX}px, ${clientY}px, 0) translate(-50%, -155%)`;
    } else {
      ghost.style.transform = `translate3d(${clientX + 14}px, ${clientY + 14}px, 0)`;
    }
  };

  const buildTargetCache = () => {
    const equipSlots = Array.from(container.querySelectorAll("[data-equip-slot]")).map((el) => ({
      el,
      rect: el.getBoundingClientRect(),
      rawSlotKey: el.dataset.equipSlot,
      mergedSet: Number(el.dataset.mergedSet || 0)
    }));

    const tabs = Array.from(container.querySelectorAll("[data-drop-tab]")).map((el) => ({
      el,
      rect: el.getBoundingClientRect(),
      toZone: el.dataset.dropTab
    }));

    const gridEntries = Array.from(container.querySelectorAll("[data-drop-grid]")).map((el) => {
      const scroller = el.closest(".tetris-scroll-viewport");
      return {
        el,
        scroller,
        rect: el.getBoundingClientRect(),
        clipRect: scroller ? scroller.getBoundingClientRect() : null,
        toZone: el.dataset.dropGrid
      };
    });

    const scrollers = Array.from(container.querySelectorAll(".tetris-scroll-viewport")).map((el) => ({
      el,
      rect: el.getBoundingClientRect()
    }));

    return { equipSlots, tabs, gridEntries, scrollers };
  };

  const autoScrollViewport = (cache, clientX, clientY) => {
    let didScroll = false;
    for (const sc of cache.scrollers) {
      const r = sc.rect;
      if (clientX < r.left - 12 || clientX > r.right + 12) continue;
      const edge = 36;
      const prev = sc.el.scrollTop;
      if (clientY >= r.top && clientY <= r.top + edge) {
        sc.el.scrollTop -= 14;
      } else if (clientY <= r.bottom && clientY >= r.bottom - edge) {
        sc.el.scrollTop += 14;
      }
      if (sc.el.scrollTop !== prev) didScroll = true;
    }
    if (didScroll) {
      // 스크롤된 경우에만 그리드 Rect 갱신
      for (const ge of cache.gridEntries) {
        ge.rect = ge.el.getBoundingClientRect();
      }
    }
  };

  const cleanupDragVisuals = (stateRef = dragState) => {
    if (moveRafId !== null) {
      cancelAnimationFrame(moveRafId);
      moveRafId = null;
    }
    clearHighlight();
    clearGridPreview();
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
    if (!dragState || !dragState.cache) return null;
    const { item, sourceType, fromZone, cache } = dragState;

    // 1) 캐시된 13개 장착 장비 슬롯 히트 판정 (getBoundingClientRect 0회!)
    for (const slot of cache.equipSlots) {
      const r = slot.rect;
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        let targetSlotKey = slot.rawSlotKey;
        if (slot.mergedSet > 0 && item.kind === "equipment" && item.slot === "offhand") {
          targetSlotKey = slot.mergedSet === 2 ? "offhand2" : "offhand";
        }
        const isBeltTarget = isBeltSlotKey(targetSlotKey);
        const classOk = isBeltTarget || !classId || canClassEquipItem(item, classId);
        const canEquip = classOk && canEquipItemToSlot(item, targetSlotKey, classId);
        clearGridPreview();
        setHighlight(slot.el, canEquip ? "equip-drop-valid" : "equip-drop-invalid");

        let label = classOk ? "✖ 불가" : "🚫 직업 불가";
        if (canEquip) {
          if (targetSlotKey === "belt_potion") {
            label = "🧪 벨트 장착";
          } else if (targetSlotKey === "belt_oil") {
            label = "🔥 벨트 장착";
          } else if (item.slot === "weapon" && item.twoHanded) {
            const setN = targetSlotKey === "weapon2" || targetSlotKey === "offhand2" ? 2 : 1;
            label = `⚔️ ${setN}번 양손`;
          } else {
            label = "⚔️ 장착";
          }
        }
        return { type: "equip", valid: canEquip, slotKey: targetSlotKey, label };
      }
    }

    // 1-B) 캐시된 가방/창고 탭 버튼 위 드롭 확인
    for (const tab of cache.tabs) {
      const r = tab.rect;
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        if (sourceType === "grid" && fromZone === tab.toZone) continue;
        clearGridPreview();
        setHighlight(tab.el, "equip-drop-valid");
        const zLabel = tab.toZone === "bag" ? "🎒 가방" : tab.toZone === "stash2" ? "📦 창고 2" : tab.toZone === "stash3" ? "📦 창고 3" : "📦 창고 1";
        return { type: "tab", valid: true, toZone: tab.toZone, label: zLabel };
      }
    }

    clearHighlight();

    // 2) 캐시된 그리드 영역 (가방 / 안전함 / 창고)
    for (const ge of cache.gridEntries) {
      const r = ge.rect;
      const clipRect = ge.clipRect;
      const visTop = clipRect ? Math.max(r.top, clipRect.top) : r.top;
      const visBot = clipRect ? Math.min(r.bottom, clipRect.bottom) : r.bottom;
      if (clientX >= r.left - 8 && clientX <= r.right + 8 && clientY >= visTop - 8 && clientY <= visBot + 8) {
        const toZone = ge.toZone;
        const targetGrid = grids[toZone];
        if (!targetGrid) continue;

        const cellW = r.width / targetGrid.cols;
        const cellH = r.height / targetGrid.rows;
        const rawCol = Math.max(0, Math.min(targetGrid.cols - 1, Math.floor((clientX - r.left) / cellW)));
        const rawRow = Math.max(0, Math.min(targetGrid.rows - 1, Math.floor((clientY - r.top) / cellH)));

        if (toZone === "safe" && !item.safeAllowed) {
          const cx = Math.max(0, Math.min(targetGrid.cols - item.w, rawCol));
          const cy = Math.max(0, Math.min(targetGrid.rows - item.h, rawRow));
          updateGridPreviewBox(ge.el, { x: cx, y: cy, w: item.w, h: item.h }, false);
          return { type: "grid", valid: false, toZone, label: "🔒 불가" };
        }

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
            updateGridPreviewBox(
              ge.el,
              { x: underItem.x, y: underItem.y, w: underItem.w, h: underItem.h },
              true,
              "➕ 합치기"
            );
            return { type: "merge", valid: true, toZone, targetUid: underItem.uid, label: "➕ 합치기" };
          }
        }

        const ignoreUid = sourceType === "grid" && fromZone === toZone ? item.uid : null;
        const smartSpot = resolveSmartPlacement(targetGrid, rawCol, rawRow, item.w, item.h, ignoreUid);

        if (smartSpot) {
          updateGridPreviewBox(ge.el, smartSpot, true, smartSpot.autoRotated ? "🔄 자동 회전" : "");
          return {
            type: "grid",
            valid: true,
            toZone,
            spot: smartSpot,
            label: smartSpot.autoRotated ? `🔄 ${smartSpot.w}×${smartSpot.h}` : `${smartSpot.w}×${smartSpot.h}`
          };
        }

        const cx = Math.max(0, Math.min(targetGrid.cols - Math.min(targetGrid.cols, item.w), rawCol));
        const cy = Math.max(0, Math.min(targetGrid.rows - Math.min(targetGrid.rows, item.h), rawRow));
        updateGridPreviewBox(
          ge.el,
          { x: cx, y: cy, w: Math.min(targetGrid.cols, item.w), h: Math.min(targetGrid.rows, item.h) },
          false
        );
        return { type: "grid", valid: false, toZone, label: "✖ 좁음" };
      }
    }

    clearGridPreview();
    return null;
  };

  const flushDragFrame = () => {
    moveRafId = null;
    if (!dragState || !dragState.isDragging) return;
    const x = pendingX;
    const y = pendingY;

    autoScrollViewport(dragState.cache, x, y);
    positionGhost(dragState.ghost, x, y, dragState.isTouch);
    const hit = evaluateDropTarget(x, y);
    dragState.lastDrop = hit;

    const metaEl = dragState.metaEl;
    if (metaEl) {
      const nextLabel = hit ? hit.label : `${dragState.item.w}×${dragState.item.h}`;
      if (metaEl.textContent !== nextLabel) metaEl.textContent = nextLabel;
      const validCls = hit ? (hit.valid ? "valid" : "invalid") : "";
      if (dragState.lastGhostState !== validCls) {
        dragState.lastGhostState = validCls;
        dragState.ghost.classList.toggle("ghost-valid", validCls === "valid");
        dragState.ghost.classList.toggle("ghost-invalid", validCls === "invalid");
      }
    }
  };

  const onPointerMove = (e) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;

    if (!dragState.isDragging) {
      if (readOnly || Math.hypot(dx, dy) < 8) return;
      dragState.isDragging = true;
      dragState.isTouch = e.pointerType === "touch" || e.pointerType === "pen";
      dragState.cache = buildTargetCache();
      dragState.sourceEl.classList.add("dragging-source");
      dragState.ghost = createGhostEl(dragState.item, e.pointerType);
      dragState.metaEl = dragState.ghost.querySelector(".ghost-meta");
      dragState.lastGhostState = "";
      soundFx.playClick();
    }

    e.preventDefault();
    pendingX = e.clientX;
    pendingY = e.clientY;
    if (moveRafId === null) {
      moveRafId = requestAnimationFrame(flushDragFrame);
    }
  };

  const onPointerUp = (e) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    // 마지막 좌표로 즉시 1회 판정 후 정리
    if (dragState.isDragging && moveRafId !== null) {
      cancelAnimationFrame(moveRafId);
      moveRafId = null;
      dragState.lastDrop = evaluateDropTarget(e.clientX, e.clientY);
    }
    const d = dragState;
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
        isTouch: false,
        cache: null,
        ghost: null,
        metaEl: null,
        lastGhostState: "",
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
        item: { kind: item.kind || "equipment", ...item },
        sourceEl: slotBtn,
        startX: e.clientX,
        startY: e.clientY,
        isDragging: false,
        isTouch: false,
        cache: null,
        ghost: null,
        metaEl: null,
        lastGhostState: "",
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
