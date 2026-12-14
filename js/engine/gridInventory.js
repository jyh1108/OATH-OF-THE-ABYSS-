import { getRarityRank } from "./rarity.js";

/**
 * 테트리스형 그리드 인벤토리 엔진
 * - 가방(5×4) · 안전 보관함(2×2) · 은신처 창고(8×5) 공용
 * - 보물(판매전용)/장비 제외 동일 아이템 겹치기(약초·소모품 3개 / 철·광물 5개)
 * - 손 드래그 이동 · 막힐 때 자동 90도 회전 · 같은 스택 위 드롭 합치기 · 자동정리
 */
let nextUid = 1;

export function createGrid(cols, rows) {
  return { cols, rows, items: [] };
}

export function getItemMaxStack(itemData) {
  if (!itemData) return 1;
  if (itemData.kind === "equipment") return 1;
  if (typeof itemData.maxStack === "number" && itemData.maxStack >= 1) {
    return itemData.maxStack;
  }
  if (itemData.type === "consumable") return 3;
  if (itemData.kind === "material") {
    return itemData.id === "mat_crypt_herb" ? 3 : 5;
  }
  return 1;
}

export function calcItemStackWeight(item) {
  const base = item.weight || 1;
  const qty = Math.max(1, item.qty || 1);
  if (qty <= 1) return base;
  // 겹칠수록 칸 절약 + 무게 효율 보정 (1개=1, 2개=2, 3개=2, 4개=3, 5개=3)
  return Math.ceil(base * (1 + (qty - 1) * 0.5));
}

export function buildCellMap(grid, ignoreUid = null) {
  const cells = Array.from({ length: grid.rows }, () => Array(grid.cols).fill(null));
  grid.items.forEach((it) => {
    if (ignoreUid !== null && it.uid === ignoreUid) return;
    for (let r = it.y; r < it.y + it.h; r++) {
      for (let c = it.x; c < it.x + it.w; c++) {
        if (r >= 0 && r < grid.rows && c >= 0 && c < grid.cols) {
          cells[r][c] = it.uid;
        }
      }
    }
  });
  return cells;
}

export function canPlaceAt(grid, x, y, w, h, ignoreUid = null) {
  if (x < 0 || y < 0 || x + w > grid.cols || y + h > grid.rows) return false;
  const cells = buildCellMap(grid, ignoreUid);
  for (let r = y; r < y + h; r++) {
    for (let c = x; c < x + w; c++) {
      if (cells[r][c] !== null) return false;
    }
  }
  return true;
}

export function findAutoPlacement(grid, w, h, ignoreUid = null) {
  const orientations = w === h ? [[w, h, false]] : [[w, h, false], [h, w, true]];
  for (const [cw, ch, rotated] of orientations) {
    for (let y = 0; y <= grid.rows - ch; y++) {
      for (let x = 0; x <= grid.cols - cw; x++) {
        if (canPlaceAt(grid, x, y, cw, ch, ignoreUid)) {
          return { x, y, w: cw, h: ch, rotated };
        }
      }
    }
  }
  return null;
}

/**
 * 스택 합치기 여유 또는 빈 슬롯을 포함해 아이템 수납 가능 여부 확인
 */
export function canAddItemToGrid(grid, itemData) {
  const maxStack = getItemMaxStack(itemData);
  const incomingQty = Math.max(1, itemData.qty || 1);

  if (maxStack > 1) {
    let freeStackSpace = 0;
    grid.items.forEach((it) => {
      if (it.id === itemData.id && it.kind === itemData.kind) {
        const curQty = Math.max(1, it.qty || 1);
        freeStackSpace += Math.max(0, maxStack - curQty);
      }
    });
    if (freeStackSpace >= incomingQty) return true;
  }

  return Boolean(findAutoPlacement(grid, itemData.w || 1, itemData.h || 1));
}

/**
 * 손 드래그 시 (targetX, targetY) 근처 배치 계산
 * - 막히면 자동으로 옆으로 90도 회전해 들어가는 칸 탐색
 */
export function resolveSmartPlacement(grid, targetX, targetY, w, h, ignoreUid = null) {
  const tryOrientation = (cw, ch, autoRotated) => {
    const clampedX = Math.max(0, Math.min(grid.cols - cw, targetX));
    const clampedY = Math.max(0, Math.min(grid.rows - ch, targetY));

    const candidates = [
      [clampedX, clampedY],
      [clampedX - 1, clampedY],
      [clampedX + 1, clampedY],
      [clampedX, clampedY - 1],
      [clampedX, clampedY + 1]
    ];

    for (const [cx, cy] of candidates) {
      if (canPlaceAt(grid, cx, cy, cw, ch, ignoreUid)) {
        return { x: cx, y: cy, w: cw, h: ch, autoRotated };
      }
    }
    return null;
  };

  const direct = tryOrientation(w, h, false);
  if (direct) return direct;

  if (w !== h) {
    const rotated = tryOrientation(h, w, true);
    if (rotated) return rotated;
  }

  return null;
}

export function moveItemToSpot(grid, uid, spot) {
  const item = grid.items.find((i) => i.uid === uid);
  if (!item || !spot) return false;
  if (!canPlaceAt(grid, spot.x, spot.y, spot.w, spot.h, uid)) return false;
  if (spot.w !== item.w || spot.h !== item.h) {
    item.rotated = !item.rotated;
  }
  item.x = spot.x;
  item.y = spot.y;
  item.w = spot.w;
  item.h = spot.h;
  return true;
}

export function rotateItemInGrid(grid, uid) {
  const item = grid.items.find((i) => i.uid === uid);
  if (!item || item.w === item.h) return false;
  const nw = item.h;
  const nh = item.w;
  const spot = resolveSmartPlacement(grid, item.x, item.y, nw, nh, uid);
  if (!spot) return false;
  item.x = spot.x;
  item.y = spot.y;
  item.w = spot.w;
  item.h = spot.h;
  item.rotated = !item.rotated;
  return true;
}

/**
 * 같은 스택 아이템 합치기 (fromGrid의 srcUid -> toGrid의 targetUid)
 */
export function mergeStackItems(fromGrid, srcUid, toGrid, targetUid) {
  if (fromGrid === toGrid && srcUid === targetUid) return false;
  const src = fromGrid.items.find((i) => i.uid === srcUid);
  const dst = toGrid.items.find((i) => i.uid === targetUid);
  if (!src || !dst) return false;
  if (src.id !== dst.id || src.kind !== dst.kind) return false;

  const maxStack = getItemMaxStack(dst);
  if (maxStack <= 1) return false;

  const srcQty = Math.max(1, src.qty || 1);
  const dstQty = Math.max(1, dst.qty || 1);
  const space = maxStack - dstQty;
  if (space <= 0) return false;

  const moved = Math.min(space, srcQty);
  dst.qty = dstQty + moved;
  dst.maxStack = maxStack;

  if (srcQty - moved <= 0) {
    removeItemFromGrid(fromGrid, srcUid);
  } else {
    src.qty = srcQty - moved;
  }
  return true;
}

/**
 * 소모품 등 스택에서 1개만 사용/차감
 */
export function consumeOneFromStack(grid, uid) {
  const item = grid.items.find((i) => i.uid === uid);
  if (!item) return null;
  const curQty = Math.max(1, item.qty || 1);
  if (curQty > 1) {
    item.qty = curQty - 1;
    return item;
  }
  return removeItemFromGrid(grid, uid);
}

/**
 * ✨ 자동정리:
 * 1) 흩어진 동일 스택 아이템을 먼저 최대로 합치기
 * 2) 큰 면적 → 높은 등급(전설→초라한) → 종류순으로 2D 빈패킹 정렬
 */
export function autoSortGrid(grid) {
  if (!grid || !Array.isArray(grid.items) || grid.items.length === 0) return false;

  // 1단계: 동일 스택 통합
  const compacted = [];
  const stackBuckets = new Map();

  grid.items.forEach((raw) => {
    const it = { ...raw, qty: Math.max(1, raw.qty || 1), maxStack: getItemMaxStack(raw) };
    if (it.maxStack > 1) {
      const key = `${it.kind}:${it.id}`;
      let list = stackBuckets.get(key);
      if (!list) {
        list = [];
        stackBuckets.set(key, list);
      }
      let remain = it.qty;
      for (const existing of list) {
        const space = it.maxStack - existing.qty;
        if (space > 0) {
          const take = Math.min(space, remain);
          existing.qty += take;
          remain -= take;
          if (remain <= 0) break;
        }
      }
      if (remain > 0) {
        const fresh = { ...it, qty: remain };
        list.push(fresh);
        compacted.push(fresh);
      }
    } else {
      compacted.push(it);
    }
  });

  // 2단계: 정렬
  const kindOrder = { equipment: 0, treasure: 1, material: 2 };
  compacted.sort((a, b) => {
    const areaDiff = (b.w * b.h) - (a.w * a.h);
    if (areaDiff !== 0) return areaDiff;
    const rarDiff = getRarityRank(b.rarity) - getRarityRank(a.rarity);
    if (rarDiff !== 0) return rarDiff;
    const kindDiff = (kindOrder[a.kind] ?? 9) - (kindOrder[b.kind] ?? 9);
    if (kindDiff !== 0) return kindDiff;
    return String(a.name || "").localeCompare(String(b.name || ""), "ko");
  });

  // 3단계: 2D 자동 배치
  const tempGrid = createGrid(grid.cols, grid.rows);
  const placedList = [];

  for (const item of compacted) {
    const spot = findAutoPlacement(tempGrid, item.w, item.h);
    if (!spot) return false;
    const updated = {
      ...item,
      x: spot.x,
      y: spot.y,
      w: spot.w,
      h: spot.h,
      rotated: spot.w !== item.w ? !item.rotated : Boolean(item.rotated)
    };
    tempGrid.items.push(updated);
    placedList.push(updated);
  }

  grid.items = placedList;
  return true;
}

export function addItemToGrid(grid, itemData) {
  const maxStack = getItemMaxStack(itemData);
  let remainingQty = Math.max(1, itemData.qty || 1);
  let lastTouched = null;

  // 1) 겹치기 가능한 아이템이면 기존 스택에 먼저 채우기
  if (maxStack > 1) {
    for (const existing of grid.items) {
      if (existing.id === itemData.id && existing.kind === itemData.kind) {
        const curQty = Math.max(1, existing.qty || 1);
        const space = maxStack - curQty;
        if (space > 0) {
          const add = Math.min(space, remainingQty);
          existing.qty = curQty + add;
          existing.maxStack = maxStack;
          remainingQty -= add;
          lastTouched = existing;
          if (remainingQty <= 0) return lastTouched;
        }
      }
    }
  }

  // 2) 남은 수량을 새 빈 칸에 배치
  while (remainingQty > 0) {
    const chunk = maxStack > 1 ? Math.min(maxStack, remainingQty) : 1;
    const w = itemData.w || 1;
    const h = itemData.h || 1;
    const spot = findAutoPlacement(grid, w, h);
    if (!spot) return lastTouched;

    const placed = {
      ...itemData,
      uid: nextUid++,
      qty: chunk,
      maxStack,
      x: spot.x,
      y: spot.y,
      w: spot.w,
      h: spot.h,
      rotated: spot.rotated
    };
    grid.items.push(placed);
    lastTouched = placed;
    remainingQty -= chunk;
  }

  return lastTouched;
}

export function removeItemFromGrid(grid, uid) {
  const idx = grid.items.findIndex((i) => i.uid === uid);
  if (idx === -1) return null;
  const [removed] = grid.items.splice(idx, 1);
  return removed;
}

export function getGridStats(grid) {
  let usedCells = 0;
  let totalWeight = 0;
  grid.items.forEach((it) => {
    usedCells += it.w * it.h;
    totalWeight += calcItemStackWeight(it);
  });
  return {
    usedCells,
    totalCells: grid.cols * grid.rows,
    totalWeight
  };
}
