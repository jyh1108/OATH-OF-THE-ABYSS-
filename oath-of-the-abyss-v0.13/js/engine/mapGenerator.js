/**
 * 5x5 블라인드 던전 맵 생성기
 * - 오직 현재 위치와 내가 직접 다녀간 방(visited) & 지나온 길(traversedEdges)만 기록
 * - 미탐험 구역은 벽·포털·계단·보스 포함 전부 안개 처리
 */
const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1]
];

export const DIRECTION_DEFS = [
  { key: "north", label: "북쪽 통로", short: "북", arrow: "⬆️", dr: -1, dc: 0, hotkey: "W / ↑" },
  { key: "west",  label: "서쪽 통로", short: "서", arrow: "⬅️", dr: 0,  dc: -1, hotkey: "A / ←" },
  { key: "east",  label: "동쪽 통로", short: "동", arrow: "➡️", dr: 0,  dc: 1,  hotkey: "D / →" },
  { key: "south", label: "남쪽 통로", short: "남", arrow: "⬇️", dr: 1,  dc: 0,  hotkey: "S / ↓" }
];

// 방 내용과 무관한 순수 분위기용 복도 문구 (스포일러 없음)
const BLIND_CORRIDOR_FLAVORS = [
  "칠흑 같은 어둠이 깔린 석조 통로",
  "차가운 바람이 스며드는 좁은 회랑",
  "눅눅한 이끼 냄새가 감도는 아치형 길",
  "부서진 기둥 너머로 이어진 어두운 길",
  "발소리가 울리는 침묵의 지하 복도",
  "녹슨 철문 틈새로 어둠이 비치는 통로",
  "오래된 촛농이 굳어 있는 음습한 골목",
  "정적 속에 그림자만 일렁이는 미지의 길"
];

export const ROOM_META = {
  start:    { icon: "🕯️", label: "입구",   desc: "지하로 내려온 낡은 석조 계단 앞입니다. 횃불을 들고 어둠 속으로 나아가세요." },
  combat:   { icon: "⚔️", label: "전투",   desc: "교전의 흔적이 남은 음습한 석실입니다." },
  elite:    { icon: "💀", label: "강적",   desc: "위압적인 기운이 서렸던 어두운 회랑입니다." },
  boss:     { icon: "👑", label: "보스",   desc: "혈월의 기운이 소용돌이치던 심연의 제단입니다." },
  treasure: { icon: "🧰", label: "보물",   desc: "낡은 보물 상자가 놓여 있던 비밀 보관실입니다." },
  salvage:  { icon: "⛏️", label: "잔해",   desc: "무너진 무구와 목재가 흩어진 폐허 잔해 구역입니다." },
  altar:    { icon: "🔮", label: "각인",   desc: "고대 룬 문자가 희미하게 빛나는 각인 제단입니다." },
  campfire: { icon: "🔥", label: "모닥불", desc: "꺼져가는 화로에 온기가 남아 있는 작은 쉼터입니다." },
  trap:     { icon: "⚠️", label: "함정",   desc: "바닥 가시 장치가 드러난 위험 구역입니다." },
  merchant: { icon: "⚖️", label: "상인",   desc: "떠돌이 상인이 작은 등불 아래 자리를 폈던 교차로입니다." },
  portal:   { icon: "🌀", label: "탈출",   desc: "푸른 균열이 일렁이는 탈출 포털입니다. 언제든 은신처로 귀환할 수 있습니다." },
  stairs:   { icon: "🩸", label: "하강",   desc: "더 깊은 심층으로 이어지는 핏빛 석조 계단입니다." },
  empty:    { icon: "·",  label: "빈방",   desc: "먼지만 가득 쌓인 고요한 빈 석실입니다." },
  wall:     { icon: "⬛", label: "벽",     desc: "무너진 석벽으로 막혀 있습니다." }
};

export function makeEdgeKey(r1, c1, r2, c2) {
  const a = `${r1},${c1}`;
  const b = `${r2},${c2}`;
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function hasTraversedEdge(mapState, r1, c1, r2, c2) {
  if (!mapState || !Array.isArray(mapState.traversedEdges)) return false;
  return mapState.traversedEdges.includes(makeEdgeKey(r1, c1, r2, c2));
}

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
      flavorIdx: Math.floor(Math.random() * BLIND_CORRIDOR_FLAVORS.length)
    }))
  );

  grid[startR][startC].type = "start";
  grid[startR][startC].cleared = true;
  grid[startR][startC].visited = true;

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

  // 핵심 목표방 배치 — 안개 처리이므로 미리 공개하지 않음
  const portalRoom = pickFar();
  portalRoom.type = "portal";

  const eliteRoom = pickFar();
  eliteRoom.type = floor === 3 ? "boss" : "elite";
  eliteRoom.enemyId = floorDef.elite;

  if (floor < 3) {
    const stairsRoom = pickFar();
    stairsRoom.type = "stairs";
  }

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

  return {
    grid,
    playerPos: { r: startR, c: startC },
    traversedEdges: [],
    visitedOrder: [`${startR},${startC}`]
  };
}

/**
 * 이동 시 현재 밟은 방만 방문 처리하고 지나온 통로 간선 기록
 */
export function markRoomVisited(mapState, fromR, fromC, toR, toC) {
  const cell = mapState.grid[toR][toC];
  cell.visited = true;

  if (!Array.isArray(mapState.traversedEdges)) mapState.traversedEdges = [];
  if (fromR !== toR || fromC !== toC) {
    const edge = makeEdgeKey(fromR, fromC, toR, toC);
    if (!mapState.traversedEdges.includes(edge)) {
      mapState.traversedEdges.push(edge);
    }
  }

  if (!Array.isArray(mapState.visitedOrder)) mapState.visitedOrder = [];
  const key = `${toR},${toC}`;
  if (!mapState.visitedOrder.includes(key)) {
    mapState.visitedOrder.push(key);
  }
}

/**
 * 현재 위치에서 이동 가능한 4방향 선택지 반환
 * - 미탐험 방(visited === false)은 방 종류(type)를 절대 노출하지 않음
 */
export function getDirectionChoices(mapState) {
  const { r: pr, c: pc } = mapState.playerPos;
  return DIRECTION_DEFS.map((dir) => {
    const nr = pr + dir.dr;
    const nc = pc + dir.dc;
    if (nr < 0 || nr >= 5 || nc < 0 || nc >= 5) {
      return { ...dir, blocked: true, r: nr, c: nc, visited: false, flavor: "단단한 지하 외벽" };
    }
    const target = mapState.grid[nr][nc];
    if (target.type === "wall") {
      return { ...dir, blocked: true, r: nr, c: nc, visited: false, flavor: "무너진 석벽으로 막힘" };
    }
    if (target.visited) {
      const meta = ROOM_META[target.type] || ROOM_META.empty;
      return {
        ...dir,
        blocked: false,
        r: nr,
        c: nc,
        visited: true,
        rememberedIcon: meta.icon,
        rememberedLabel: meta.label,
        cleared: target.cleared,
        flavor: target.type === "portal"
          ? "지나온 길 · 파란 탈출 포털"
          : target.type === "stairs"
          ? "지나온 길 · 심층 붉은 계단"
          : `지나온 길 · ${meta.label}`
      };
    }
    return {
      ...dir,
      blocked: false,
      r: nr,
      c: nc,
      visited: false,
      flavor: BLIND_CORRIDOR_FLAVORS[target.flavorIdx % BLIND_CORRIDOR_FLAVORS.length]
    };
  });
}

export function isAdjacentToPlayer(mapState, r, c) {
  const { r: pr, c: pc } = mapState.playerPos;
  return Math.abs(pr - r) + Math.abs(pc - c) === 1;
}
