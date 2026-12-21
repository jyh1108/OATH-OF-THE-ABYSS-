/**
 * 10×6 블라인드 던전 맵 생성기 (v0.43)
 * - 10열 × 6행 (총 60칸) 대규모 던전
 * - 몬스터 조우 시 최대 3마리까지 출현 (층별 1/2/3마리 확률 분포)
 * - 보물상자 방은 항상 수호 몬스터(1~2마리, 3층 최대 3마리) 처치 후에만 개방 가능
 * - 안 먹고 돌아온 전리품(lootContainer)은 해당 방에 영구 유지
 */
export const MAP_ROWS = 6;
export const MAP_COLS = 10;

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
  start:    { icon: "🕯️", label: "입구",   desc: "지하로 내려온 낡은 석조 계단 앞입니다. 횃불을 들고 넓은 심연 속으로 나아가세요." },
  combat:   { icon: "⚔️", label: "전투",   desc: "교전의 흔적이 남은 음습한 석실입니다." },
  elite:    { icon: "💀", label: "강적",   desc: "위압적인 기운이 서렸던 어두운 회랑입니다." },
  boss:     { icon: "👑", label: "보스",   desc: "심연의 군주가 도사리고 있던 거대한 보스 제단입니다." },
  treasure: { icon: "🧰", label: "보물",   desc: "수호 몬스터가 지키던 비밀 보물 보관실입니다." },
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

  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (grid[r][c].type !== "wall") openCount++;
    }
  }

  while (queue.length > 0) {
    const [r, c] = queue.shift();
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      const key = `${nr},${nc}`;
      if (
        nr >= 0 &&
        nr < MAP_ROWS &&
        nc >= 0 &&
        nc < MAP_COLS &&
        !visited.has(key) &&
        grid[nr][nc].type !== "wall"
      ) {
        visited.add(key);
        queue.push([nr, nc]);
      }
    }
  }
  return visited.size === openCount;
}

function rollMonsterPack(floor, floorDef, maxCount = 3) {
  const r = Math.random();
  let count = 1;
  if (floor <= 1) {
    count = r < 0.35 ? 1 : r < 0.77 ? 2 : 3;
  } else if (floor === 2) {
    count = r < 0.22 ? 1 : r < 0.67 ? 2 : 3;
  } else {
    count = r < 0.15 ? 1 : r < 0.58 ? 2 : 3;
  }
  count = Math.min(maxCount, count);
  const pool = floorDef.enemies || ["skeleton_swordsman"];
  const list = [];
  for (let i = 0; i < count; i++) {
    list.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  return list;
}

function rollElitePack(floor, floorDef) {
  const pool = floorDef.enemies || ["skeleton_swordsman"];
  const elitePool = Array.isArray(floorDef.elites) && floorDef.elites.length > 0
    ? floorDef.elites
    : [floorDef.elite];
  const pickedElite = elitePool[Math.floor(Math.random() * elitePool.length)] || floorDef.elite;
  const pack = [pickedElite];
  const r = Math.random();
  if (floor === 3) {
    const escorts = r < 0.65 ? 1 : 2;
    for (let i = 0; i < escorts; i++) {
      pack.push(pool[Math.floor(Math.random() * pool.length)]);
    }
  } else if (r < 0.55) {
    pack.push(pool[Math.floor(Math.random() * pool.length)]);
  } else if (floor >= 2 && r < 0.75) {
    pack.push(pool[Math.floor(Math.random() * pool.length)]);
    pack.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  return pack.slice(0, 3);
}

function rollSoloBossPack(floorDef) {
  const bossPool = Array.isArray(floorDef.bosses) && floorDef.bosses.length > 0
    ? floorDef.bosses
    : [floorDef.elite];
  const pickedBoss = bossPool[Math.floor(Math.random() * bossPool.length)] || floorDef.elite;
  return [pickedBoss];
}

export function hasUnclaimedLoot(cell) {
  return Boolean(cell && cell.lootContainer && Array.isArray(cell.lootContainer.items) && cell.lootContainer.items.length > 0);
}

export function hasReadyTreasureChest(cell) {
  return Boolean(cell && cell.type === "treasure" && !cell.chestGuarded && !cell.chestOpened);
}

export function generateFloorMap(floor, data) {
  const floorDef = data.floors[floor - 1] || data.floors[0];
  const startR = MAP_ROWS - 1;
  const startC = Math.floor((MAP_COLS - 1) / 2);

  const grid = Array.from({ length: MAP_ROWS }, (_, r) =>
    Array.from({ length: MAP_COLS }, (_, c) => ({
      r,
      c,
      type: "empty",
      enemyId: null,
      enemyIds: [],
      chestGuarded: false,
      chestOpened: false,
      lootContainer: null,
      cleared: false,
      visited: false,
      flavorIdx: Math.floor(Math.random() * BLIND_CORRIDOR_FLAVORS.length)
    }))
  );

  grid[startR][startC].type = "start";
  grid[startR][startC].cleared = true;
  grid[startR][startC].visited = true;

  // 무작위 석벽 9칸 배치 (모든 51개 열린 방 연결성 BFS 검증)
  const candidates = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (r === startR && c === startC) continue;
      candidates.push([r, c]);
    }
  }
  candidates.sort(() => Math.random() - 0.5);

  let wallsPlaced = 0;
  for (const [r, c] of candidates) {
    if (wallsPlaced >= 9) break;
    grid[r][c].type = "wall";
    if (isConnected(grid, startR, startC)) {
      wallsPlaced++;
    } else {
      grid[r][c].type = "empty";
    }
  }

  const openRooms = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (grid[r][c].type === "empty") {
        const dist = Math.abs(r - startR) + Math.abs(c - startC);
        openRooms.push({ r, c, dist });
      }
    }
  }

  const farRooms = openRooms.filter((o) => o.dist >= 5).sort(() => Math.random() - 0.5);
  const midRooms = openRooms.filter((o) => o.dist >= 3 && o.dist < 5).sort(() => Math.random() - 0.5);

  const pickRoomFrom = (preferredList) => {
    const chosen = preferredList.pop() || openRooms.pop();
    const idx = openRooms.findIndex((o) => o.r === chosen.r && o.c === chosen.c);
    if (idx !== -1) openRooms.splice(idx, 1);
    const fIdx = farRooms.findIndex((o) => o.r === chosen.r && o.c === chosen.c);
    if (fIdx !== -1) farRooms.splice(fIdx, 1);
    const mIdx = midRooms.findIndex((o) => o.r === chosen.r && o.c === chosen.c);
    if (mIdx !== -1) midRooms.splice(mIdx, 1);
    return grid[chosen.r][chosen.c];
  };

  // v0.57: 초기 고정 포털 없음 — 5칸 이동 후 랜덤 위치에 1개씩 총 4개 동적 출현!

  const eliteRoom = pickRoomFrom(farRooms);
  eliteRoom.type = floor === 3 ? "boss" : "elite";
  eliteRoom.enemyIds = rollElitePack(floor, floorDef);
  eliteRoom.enemyId = eliteRoom.enemyIds[0];

  if (Array.isArray(floorDef.bosses) && floorDef.bosses.length > 0) {
    const bossRoom = pickRoomFrom(farRooms);
    bossRoom.type = "boss";
    bossRoom.enemyIds = rollSoloBossPack(floorDef);
    bossRoom.enemyId = bossRoom.enemyIds[0];
  }

  if (floor < 3) {
    const stairsRoom = pickRoomFrom(farRooms);
    stairsRoom.type = "stairs";
  }

  openRooms.sort(() => Math.random() - 0.5);

  // 몬스터 조우 확률 대폭 상향:
  // 10×6(열린 51방) 중 전투방 ~28곳 + 보물수호 6곳 + 강적/보스 1곳 = 약 70% 이상 몬스터 조우!
  const fixedEvents = [
    "treasure", "treasure", "treasure", "treasure", "treasure", "treasure",
    "salvage", "salvage", "salvage",
    "campfire", "campfire",
    "altar", "altar",
    "trap", "trap",
    "merchant"
  ];

  openRooms.forEach((pos, idx) => {
    const cell = grid[pos.r][pos.c];
    let t = fixedEvents[idx];
    if (!t) {
      t = Math.random() < 0.94 ? "combat" : "empty";
    }
    cell.type = t;

    if (t === "combat") {
      cell.enemyIds = rollMonsterPack(floor, floorDef, 3);
      cell.enemyId = cell.enemyIds[0];
    } else if (t === "treasure") {
      cell.chestGuarded = true;
      cell.chestOpened = false;
      cell.enemyIds = rollMonsterPack(floor, floorDef, floor >= 3 ? 3 : 2);
      cell.enemyId = cell.enemyIds[0];
    } else if (t === "empty") {
      cell.cleared = true;
    }
  });

  return {
    rows: MAP_ROWS,
    cols: MAP_COLS,
    grid,
    playerPos: { r: startR, c: startC },
    prevPos: { r: startR, c: startC },
    traversedEdges: [],
    visitedOrder: [`${startR},${startC}`],
    floorSteps: 0,
    portalsSpawned: 0,
    maxPortals: 4,
    portalSpawnSteps: [5, 8, 11, 14],
    lastPortalSpawn: null
  };
}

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

export function getDirectionChoices(mapState) {
  const rows = mapState.rows || mapState.grid.length || MAP_ROWS;
  const cols = mapState.cols || (mapState.grid[0] && mapState.grid[0].length) || MAP_COLS;
  const { r: pr, c: pc } = mapState.playerPos;

  return DIRECTION_DEFS.map((dir) => {
    const nr = pr + dir.dr;
    const nc = pc + dir.dc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {
      return { ...dir, blocked: true, r: nr, c: nc, visited: false, flavor: "단단한 지하 외벽" };
    }
    const target = mapState.grid[nr][nc];
    if (target.type === "wall") {
      return { ...dir, blocked: true, r: nr, c: nc, visited: false, flavor: "무너진 석벽으로 막힘" };
    }
    if (target.visited) {
      const meta = ROOM_META[target.type] || ROOM_META.empty;
      const lootLeft = hasUnclaimedLoot(target);
      const chestReady = hasReadyTreasureChest(target);
      const hasDanger = !target.cleared && (target.type === "combat" || target.type === "elite" || target.type === "boss" || target.chestGuarded);

      let flavor = `지나온 길 · ${meta.label}`;
      if (target.type === "portal") flavor = "지나온 길 · 파란 탈출 포털";
      else if (target.type === "stairs") flavor = "지나온 길 · 심층 붉은 계단";
      else if (chestReady) flavor = "지나온 길 · 🧰 미개봉 보물상자";
      else if (lootLeft) flavor = `지나온 길 · 🎁 전리품 ${target.lootContainer.items.length}개 남음`;
      else if (hasDanger) flavor = `지나온 길 · ⚠️ 몬스터 생존 (${(target.enemyIds || []).length || 1}마리)`;

      return {
        ...dir,
        blocked: false,
        r: nr,
        c: nc,
        visited: true,
        hasLoot: lootLeft,
        hasChest: chestReady,
        hasDanger,
        rememberedIcon: chestReady ? "🧰" : lootLeft ? "🎁" : meta.icon,
        rememberedLabel: meta.label,
        cleared: target.cleared,
        flavor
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


/**
 * 5칸 이동 후 랜덤 위치에 탈출 포털을 1개씩 총 4개 생성 (5, 8, 11, 14번째 이동 시점)
 * - 이미 방문한 방에 생성되면 cell.visited === true 이므로 즉시 미니맵과 전체 지도에 파란 포털이 표시됩니다.
 */
export function advanceFloorStepAndSpawnPortal(mapState) {
  if (!mapState || !Array.isArray(mapState.grid)) return null;
  mapState.floorSteps = (mapState.floorSteps || 0) + 1;
  const maxPortals = mapState.maxPortals || 4;
  const schedule = Array.isArray(mapState.portalSpawnSteps)
    ? mapState.portalSpawnSteps
    : [5, 8, 11, 14];
  const spawnedCount = mapState.portalsSpawned || 0;

  if (spawnedCount >= maxPortals) return null;
  const targetStep = schedule[spawnedCount] ?? (5 + spawnedCount * 3);
  if (mapState.floorSteps < targetStep) return null;

  const { r: pr, c: pc } = mapState.playerPos || { r: -1, c: -1 };
  const allCells = mapState.grid.flat();

  // 우선 후보: 벽·포털·계단·보스·강적·미개봉 보물상자·현재 위치가 아닌 열린 방
  let candidates = allCells.filter((cell) => {
    if (!cell || cell.type === "wall") return false;
    if (cell.r === pr && cell.c === pc) return false;
    if (cell.type === "portal" || cell.type === "stairs" || cell.type === "boss" || cell.type === "elite") {
      return false;
    }
    if (cell.type === "treasure" && !cell.chestOpened) return false;
    return true;
  });

  // 예외 폴백: 후보가 없으면 벽·포털·계단·보스가 아닌 임의의 열린 방
  if (candidates.length === 0) {
    candidates = allCells.filter(
      (cell) => cell && cell.type !== "wall" && cell.type !== "portal" && cell.type !== "stairs" && cell.type !== "boss"
    );
  }
  if (candidates.length === 0) return null;

  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  chosen.type = "portal";
  chosen.cleared = true;
  chosen.enemyIds = [];
  chosen.enemyId = null;
  chosen.chestGuarded = false;
  chosen.portalSpawnedStep = mapState.floorSteps;

  mapState.portalsSpawned = spawnedCount + 1;
  const info = {
    r: chosen.r,
    c: chosen.c,
    visited: Boolean(chosen.visited),
    index: mapState.portalsSpawned,
    maxPortals
  };
  mapState.lastPortalSpawn = info;
  return info;
}

export function getNextPortalStepsRemaining(mapState) {
  if (!mapState) return null;
  const maxPortals = mapState.maxPortals || 4;
  const spawned = mapState.portalsSpawned || 0;
  if (spawned >= maxPortals) return 0;
  const schedule = Array.isArray(mapState.portalSpawnSteps)
    ? mapState.portalSpawnSteps
    : [5, 8, 11, 14];
  const nextStep = schedule[spawned] ?? (5 + spawned * 3);
  return Math.max(1, nextStep - (mapState.floorSteps || 0));
}
