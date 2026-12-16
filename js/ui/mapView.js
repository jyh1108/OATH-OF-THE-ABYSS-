import {
  ROOM_META,
  MAP_ROWS,
  MAP_COLS,
  hasTraversedEdge,
  hasUnclaimedLoot,
  hasReadyTreasureChest
} from "../engine/mapGenerator.js";

export function renderMapOverlay({ root, run, data, isOpen, onClose }) {
  if (!isOpen || !run) {
    root.classList.add("hidden");
    root.innerHTML = "";
    return;
  }

  const floorDef = data.floors[run.floor - 1] || data.floors[0];
  const { grid, playerPos } = run.map;
  const rows = run.map.rows || grid.length || MAP_ROWS;
  const cols = run.map.cols || (grid[0] && grid[0].length) || MAP_COLS;
  const totalCells = rows * cols;
  const visitedCount = grid.flat().filter((c) => c.visited).length;
  const unclaimedRooms = grid.flat().filter((c) => c.visited && (hasUnclaimedLoot(c) || hasReadyTreasureChest(c))).length;

  const cellsHtml = grid
    .flatMap((row) =>
      row.map((cell) => {
        const isCurrent = playerPos.r === cell.r && playerPos.c === cell.c;

        if (!cell.visited && !isCurrent) {
          return `
            <div class="fmap-cell fog-unknown" aria-label="미탐험 안개 구역">
              <span class="fmap-fog-mark">?</span>
            </div>
          `;
        }

        const meta = ROOM_META[cell.type] || ROOM_META.empty;
        const lootLeft = hasUnclaimedLoot(cell);
        const chestReady = hasReadyTreasureChest(cell);
        const unclearedDanger =
          !cell.cleared &&
          (cell.type === "combat" || cell.type === "elite" || cell.type === "boss" || cell.chestGuarded);

        const classes = ["fmap-cell", "visited"];
        if (isCurrent) classes.push("current");
        if (cell.type === "portal") classes.push("is-portal");
        if (cell.type === "stairs") classes.push("is-stairs");
        if (cell.type === "start") classes.push("is-start");
        if (lootLeft || chestReady) classes.push("has-loot");
        if (unclearedDanger) classes.push("has-danger");

        const connN = hasTraversedEdge(run.map, cell.r, cell.c, cell.r - 1, cell.c);
        const connS = hasTraversedEdge(run.map, cell.r, cell.c, cell.r + 1, cell.c);
        const connW = hasTraversedEdge(run.map, cell.r, cell.c, cell.r, cell.c - 1);
        const connE = hasTraversedEdge(run.map, cell.r, cell.c, cell.r, cell.c + 1);

        const icon = isCurrent
          ? "🧭"
          : chestReady
          ? "🧰"
          : lootLeft
          ? "🎁"
          : unclearedDanger
          ? "⚠️"
          : cell.cleared && cell.type !== "portal" && cell.type !== "stairs" && cell.type !== "start"
          ? "✓"
          : meta.icon;

        const label = isCurrent
          ? "현재"
          : chestReady
          ? "상자"
          : lootLeft
          ? `전리품${cell.lootContainer.items.length}`
          : unclearedDanger
          ? "적"
          : meta.label;

        const titleText = chestReady
          ? `${meta.label} — 미개봉 보물상자`
          : lootLeft
          ? `${meta.label} — 남은 전리품 ${cell.lootContainer.items.length}개`
          : unclearedDanger
          ? `${meta.label} — 몬스터 생존 (${(cell.enemyIds || []).length || 1}마리)`
          : meta.label;

        return `
          <div class="${classes.join(" ")}" title="${titleText}">
            ${connN ? '<span class="fmap-link link-n" aria-hidden="true"></span>' : ""}
            ${connS ? '<span class="fmap-link link-s" aria-hidden="true"></span>' : ""}
            ${connW ? '<span class="fmap-link link-w" aria-hidden="true"></span>' : ""}
            ${connE ? '<span class="fmap-link link-e" aria-hidden="true"></span>' : ""}
            <span class="fmap-icon">${icon}</span>
            <span class="fmap-label">${label}</span>
          </div>
        `;
      })
    )
    .join("");

  root.classList.remove("hidden");
  root.innerHTML = `
    <div class="map-modal-box map-modal-wide fx-enter" id="map-modal-box">
      <div class="inv-modal-header">
        <div>
          <h2 style="color:var(--accent-torch);margin:0;">🗺️ ${floorDef.name} — 탐험 지도 (${cols}×${rows})</h2>
          <span class="muted" style="font-size:0.74rem;">
            현재 위치와 직접 걸어온 길만 기록됩니다. 남겨둔 전리품(🎁)과 미개봉 상자(🧰)도 지도에 표시됩니다.
          </span>
        </div>
        <button id="btn-close-map" class="btn-danger">✕ 닫기</button>
      </div>

      <div class="map-modal-body map-body-wide">
        <div class="fmap-board-wrap">
          <div class="fmap-compass-top">▲ 북 (N)</div>
          <div class="fmap-board-mid">
            <span class="fmap-compass-side">서</span>
            <div class="fmap-grid-10x6" style="grid-template-columns:repeat(${cols}, minmax(0, 1fr));">${cellsHtml}</div>
            <span class="fmap-compass-side">동</span>
          </div>
          <div class="fmap-compass-bot">▼ 남 (S)</div>
        </div>

        <div class="fmap-side-info">
          <div class="fmap-stat-card">
            <div class="fmap-stat-row">
              <span>현재 층</span>
              <strong>${run.floor}층 (${cols}×${rows})</strong>
            </div>
            <div class="fmap-stat-row">
              <span>기록된 구역</span>
              <strong>${visitedCount}/${totalCells}곳</strong>
            </div>
            <div class="fmap-stat-row">
              <span>남은 전리품 방</span>
              <strong style="color:#fde047;">🎁 ${unclaimedRooms}곳</strong>
            </div>
            <div class="fmap-stat-row">
              <span>남은 횃불</span>
              <strong style="color:${run.torch <= 30 ? "#ff8585" : "var(--accent-torch)"};">🔥 ${run.torch}%</strong>
            </div>
          </div>

          <div class="fmap-legend-box">
            <strong style="font-size:0.78rem;color:var(--accent-torch);">지도 범례</strong>
            <div class="fmap-legend-list">
              <span>🧭 현재 내 위치</span>
              <span>━ 내가 지나온 길</span>
              <span>🎁 남겨둔 전리품</span>
              <span>🧰 미개봉 보물상자</span>
              <span>⚠️ 몬스터 생존 구역</span>
              <span>🌀 탈출 포털 · 🩸 심층 계단</span>
            </div>
            <p class="muted" style="font-size:0.7rem;margin-top:6px;">
              이동은 지도를 닫고 방향 선택지로 진행하세요. (단축키: M)
            </p>
          </div>
        </div>
      </div>
    </div>
  `;

  root.onclick = (e) => {
    if (e.target === root) onClose();
  };
  root.querySelector("#btn-close-map").addEventListener("click", onClose);
}
