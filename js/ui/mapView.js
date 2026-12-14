import { ROOM_META, isAdjacentToPlayer } from "../engine/mapGenerator.js";

export function renderMapPanel({ run, data }) {
  const floorDef = data.floors[run.floor - 1];
  const darkWarn = run.torch <= 30;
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

        const icon = isCurrent ? "🧭" : visible ? (cell.cleared && cell.type !== "portal" && cell.type !== "stairs" ? "✓" : meta.icon) : "?";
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
        <h2>🗺️ ${floorDef.name} (5×5 던전)</h2>
        <span class="badge">초록 테두리 인접 방 클릭 이동</span>
      </div>
      <p class="muted">
        ${
          darkWarn
            ? '<strong style="color:#ff8585;">⚠️ 횃불 30% 이하! 전투 중 적 행동 예고가 숨겨집니다.</strong>'
            : "파란 포털(🌀)로 탈출하거나, 붉은 계단(🩸)으로 심층에 도전하세요."
        }
      </p>

      <div class="map-grid-5x5">${cellsHtml}</div>

      <div class="map-legend">
        <span>🧭 현재 위치</span>
        <span>🌀 탈출 포털</span>
        <span>🩸 다음 층</span>
        <span>⚔️ 전투</span>
        <span>💀 강적/라이벌</span>
        <span>🔮 각인</span>
        <span>⚖️ 상인</span>
        <span>⚠️ 함정</span>
      </div>

      <h3 style="margin-top: 14px;">🔮 활성화된 던전 각인 (판 종료 시 초기화)</h3>
      <div class="deck-preview-list">
        ${
          run.inscriptions.length === 0
            ? '<span class="muted">아직 각인이 없습니다. 🔮 제단을 찾아보세요.</span>'
            : run.inscriptions
                .map((id) => `<span class="badge">✨ ${data.inscriptionMap[id].name}</span>`)
                .join("")
        }
      </div>
    </section>
  `;
}
