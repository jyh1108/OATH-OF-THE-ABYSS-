import {
  ROOM_META,
  MAP_ROWS,
  MAP_COLS,
  hasTraversedEdge,
  hasUnclaimedLoot,
  hasReadyTreasureChest,
  getNextPortalStepsRemaining
} from "../engine/mapGenerator.js";
import { uiIconHtml } from "./uiIcons.js";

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
  const portalsSpawned = run.map.portalsSpawned || 0;
  const maxPortals = run.map.maxPortals || 4;
  const nextPortalSteps = getNextPortalStepsRemaining(run.map);
  const portalBadgeText = portalsSpawned >= maxPortals ? `🌀 ${portalsSpawned}/${maxPortals}` : `🌀 ${portalsSpawned}/${maxPortals} (${nextPortalSteps}칸 후)`;

  const cellsHtml = grid
    .flatMap((row) =>
      row.map((cell) => {
        const isCurrent = playerPos.r === cell.r && playerPos.c === cell.c;

        if (!cell.visited && !isCurrent) {
          if (cell.type === "merchant") {
            return `
              <div class="fmap-cell is-merchant is-merchant-unvisited" title="⚖️ 심연의 떠돌이 상인 위치 (미탐험)">
                <span class="fmap-icon">⚖️</span>
                <span class="fmap-label">상인</span>
              </div>
            `;
          }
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
        if (cell.type === "merchant") classes.push("is-merchant");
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
          : cell.type === "merchant"
          ? uiIconHtml("merchant", { size: "md", fallback: "⚖️" })
          : cell.type === "stairs"
          ? uiIconHtml("stairs", { size: "md", fallback: "🩸" })
          : cell.type === "campfire" && !cell.cleared
          ? uiIconHtml("campfire", { size: "md", fallback: "🔥" })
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
      <div class="map-compact-header">
        <div class="map-header-title">
          <strong>🗺️ ${floorDef.name} (${cols}×${rows})</strong>
          <span class="badge">탐험 ${visitedCount}/${totalCells}</span>
          <span class="badge" style="color:#7dd3fc;">${portalBadgeText}</span>
          <span class="badge" style="color:#fbbf24;">⚖️ 상인 위치 표시</span>
          <span class="badge" style="color:#fde047;">🎁 ${unclaimedRooms}</span>
          <span class="badge" style="color:${run.torch <= 30 ? "#ff8585" : "var(--accent-torch)"};">🔥 ${run.torch}%</span>
        </div>
        <button id="btn-close-map" class="btn-danger btn-inv-tool">✕ 닫기</button>
      </div>

      <div class="map-center-stage">
        <div class="fmap-board-wrap fmap-centered">
          <div class="fmap-compass-top">▲ 북</div>
          <div class="fmap-board-mid">
            <span class="fmap-compass-side">서</span>
            <div class="fmap-grid-10x6">${cellsHtml}</div>
            <span class="fmap-compass-side">동</span>
          </div>
          <div class="fmap-compass-bot">▼ 남</div>
        </div>
      </div>

      <div class="map-footer-legend">
        <span>🧭 현재</span>
        <span>━ 지나온 길</span>
        <span>🎁 전리품</span>
        <span>🧰 상자</span>
        <span>⚠️ 몬스터</span>
        <span>⚖️ 상인</span>
        <span>🌀 탈출</span>
        <span>${uiIconHtml("stairs", { size: "sm", fallback: "🩸" })} 하강</span>
      </div>
    </div>
  `;

  root.onclick = (e) => {
    if (e.target === root) onClose();
  };
  root.querySelector("#btn-close-map").addEventListener("click", onClose);
}
