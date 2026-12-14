/**
 * 테트리스형 그리드 인벤토리 엔진 (가방 5x4 · 안전 보관함 2x2 공용)
 */
let nextUid = 1;

export function createGrid(cols, rows) {
  return { cols, rows, items: [] };
}

export function buildCellMap(grid) {
  const cells = Array.from({ length: grid.rows }, () => Array(grid.cols).fill(null));
  grid.items.forEach((it) => {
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

export function canPlaceAt(grid, x, y, w, h) {
  if (x < 0 || y < 0 || x + w > grid.cols || y + h > grid.rows) return false;
  const cells = buildCellMap(grid);
  for (let r = y; r < y + h; r++) {
    for (let c = x; c < x + w; c++) {
      if (cells[r][c] !== null) return false;
    }
  }
  return true;
}

export function findAutoPlacement(grid, w, h) {
  const orientations = w === h ? [[w, h, false]] : [[w, h, false], [h, w, true]];
  for (const [cw, ch, rotated] of orientations) {
    for (let y = 0; y <= grid.rows - ch; y++) {
      for (let x = 0; x <= grid.cols - cw; x++) {
        if (canPlaceAt(grid, x, y, cw, ch)) {
          return { x, y, w: cw, h: ch, rotated };
        }
      }
    }
  }
  return null;
}

export function addItemToGrid(grid, itemData) {
  const w = itemData.w || 1;
  const h = itemData.h || 1;
  const spot = findAutoPlacement(grid, w, h);
  if (!spot) return null;

  const placed = {
    ...itemData,
    uid: nextUid++,
    x: spot.x,
    y: spot.y,
    w: spot.w,
    h: spot.h,
    rotated: spot.rotated
  };
  grid.items.push(placed);
  return placed;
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
    totalWeight += it.weight || 1;
  });
  return {
    usedCells,
    totalCells: grid.cols * grid.rows,
    totalWeight
  };
}
