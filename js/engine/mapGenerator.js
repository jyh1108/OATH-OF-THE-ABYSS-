/**
 * 5x5 던전 탐색 맵 생성기 (안개 · 인접 이동 · 포털/계단 · 재료 잔해 배치)
 */
const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1]
];

export const ROOM_META = {
  start: { icon: "🕯️", label: "입구" },
  combat: { icon: "⚔️", label: "전투" },
  elite: { icon: "💀", label: "강적" },
  boss: { icon: "👑", label: "보스" },
  treasure: { icon: "🧰", label: "보물" },
  salvage: { icon: "⛏️", label: "잔해" },
  altar: { icon: "🔮", label: "각인" },
  campfire: { icon: "🔥", label: "모닥불" },
  trap: { icon: "⚠️", label: "함정" },
  merchant: { icon: "⚖️", label: "상인" },
  portal: { icon: "🌀", label: "탈출" },
  stairs: { icon: "🩸", label: "하강" },
  empty: { icon: "·", label: "빈방" },
  wall: { icon: "⬛", label: "벽" }
};

function isConnected(grid, startR, startC) {
  const visited = new Set();
  const queue = [[startR, startC]];
  visited.add(`${startR},${startC}`);
  let openCount = 0;

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (grid[r][c].type !== "wall") openCount++;
    }
  }

  while (queue.length > 0) {
    const [r, c] = queue.shift();
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      const key = `${nr},${nc}`;
      if (nr >= 0 && nr < 5 && nc >= 0 && nc < 5 && !visited.has(key) && grid[nr][nc].type !== "wall") {
        visited.add(key);
        queue.push([nr, nc]);
      }
    }
  }
  return visited.size === openCount;
}

export function generateFloorMap(floor, data) {
  const floorDef = data.floors[floor - 1];
  const startR = 4;
  const startC = 2;

  const grid = Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (_, c) => ({
      r,
      c,
      type: "empty",
      enemyId: null,
      cleared: false,
      visited: false,
      scouted: false,
      beacon: false
    }))
  );

  grid[startR][startC].type = "start";
  grid[startR][startC].cleared = true;
  grid[startR][startC].visited = true;
  grid[startR][startC].scouted = true;

  // 무작위 벽 3칸 배치 (모든 방 연결성 BFS 검증)
  const candidates = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (r === startR && c === startC) continue;
      candidates.push([r, c]);
    }
  }
  candidates.sort(() => Math.random() - 0.5);

  let wallsPlaced = 0;
  for (const [r, c] of candidates) {
    if (wallsPlaced >= 3) break;
    grid[r][c].type = "wall";
    if (isConnected(grid, startR, startC)) {
      wallsPlaced++;
    } else {
      grid[r][c].type = "empty";
    }
  }

  const openRooms = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (grid[r][c].type === "empty") {
        const dist = Math.abs(r - startR) + Math.abs(c - startC);
        openRooms.push({ r, c, dist });
      }
    }
  }

  const farRooms = openRooms.filter((o) => o.dist >= 3).sort(() => Math.random() - 0.5);
  const pickFar = () => {
    const chosen = farRooms.pop() || openRooms.pop();
    const idx = openRooms.findIndex((o) => o.r === chosen.r && o.c === chosen.c);
    if (idx !== -1) openRooms.splice(idx, 1);
    return grid[chosen.r][chosen.c];
  };

  // 핵심 목표방 배치 (포털, 계단, 강적/보스)
  const portalRoom = pickFar();
  portalRoom.type = "portal";
  portalRoom.beacon = true;

  const eliteRoom = pickFar();
  eliteRoom.type = floor === 3 ? "boss" : "elite";
  eliteRoom.enemyId = floorDef.elite;
  eliteRoom.beacon = floor === 3;

  if (floor < 3) {
    const stairsRoom = pickFar();
    stairsRoom.type = "stairs";
    stairsRoom.beacon = true;
  }

  // 나머지 방 분배 (하이드아웃 재료 채집용 잔해 방 3개 포함)
  openRooms.sort(() => Math.random() - 0.5);
  const quotas = [
    "combat", "combat", "combat", "combat", "combat",
    "salvage", "salvage", "salvage",
    "treasure", "treasure",
    "altar", "altar",
    "campfire", "campfire",
    "trap", "trap",
    "merchant"
  ];

  openRooms.forEach((pos, idx) => {
    const cell = grid[pos.r][pos.c];
    const t = quotas[idx] || "empty";
    cell.type = t;
    if (t === "combat") {
      cell.enemyId = floorDef.enemies[Math.floor(Math.random() * floorDef.enemies.length)];
    } else if (t === "empty") {
      cell.cleared = true;
    }
  });

  revealAdjacent(grid, startR, startC);
  return { grid, playerPos: { r: startR, c: startC } };
}

export function revealAdjacent(grid, r, c) {
  grid[r][c].visited = true;
  grid[r][c].scouted = true;
  for (const [dr, dc] of DIRS) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 5 && nc >= 0 && nc < 5 && grid[nr][nc].type !== "wall") {
      grid[nr][nc].scouted = true;
    }
  }
}

export function isAdjacentToPlayer(mapState, r, c) {
  const { r: pr, c: pc } = mapState.playerPos;
  return Math.abs(pr - r) + Math.abs(pc - c) === 1;
}
