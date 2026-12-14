import { ROOM_META, isAdjacentToPlayer } from "../engine/mapGenerator.js";

export function renderMapPanel({ run, data }) {
  const floorDef = data.floors[run.floor - 1];
  const { grid, playerPos } = run.map;

  const cellsHtml = grid
    .flatMap((row) =>
      row.map((cell) => {
        const isCurrent = playerPos.r === cell.r && playerPos.c === cell.c;
        const movable = cell.type !== "wall" && isAdjacentToPlayer(run.map, cell.r, cell.c);

        if (cell.type === "wall") {
          return `<div class="map-cell wall"><span class="map-icon">⬛</span></div>`;
        }

        const visible = cell.scouted || cell.beacon;
        const meta = ROOM_META[cell.type] || ROOM_META.empty;
        const classes = ["map-cell"];
        if (isCurrent) classes.push("current");
        else if (movable) classes.push("movable");
        if (!visible) classes.push("fog");
        else if (cell.cleared && !isCurrent && cell.type !== "portal" && cell.type !== "stairs") {
          classes.push("cleared");
        }
        if (cell.type === "portal") classes.push("beacon-portal");
        if (cell.type === "stairs") classes.push("beacon-stairs");

        const icon = isCurrent
          ? "🧭"
          : visible
          ? cell.cleared && cell.type !== "portal" && cell.type !== "stairs"
            ? "✓"
            : meta.icon
          : "?";
        const label = isCurrent ? "현재" : visible ? meta.label : "미탐색";

        return `
          <button class="${classes.join(" ")}" data-move-r="${cell.r}" data-move-c="${cell.c}" ${movable ? "" : "disabled"}>
            <span class="map-icon">${icon}</span>
            <span class="map-label">${label}</span>
          </button>
        `;
      })
    )
    .join("");

  return `
    <section class="panel">
      <div class="map-header">
        <h2>🗺️ ${floorDef.name}</h2>
        <span class="badge">초록 인접 방 클릭 이동</span>
      </div>
      <div class="map-grid-5x5">${cellsHtml}</div>
    </section>
  `;
}
