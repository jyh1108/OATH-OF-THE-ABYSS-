import { ROOM_META, getDirectionChoices } from "../engine/mapGenerator.js";
import { getGridStats } from "../engine/gridInventory.js";
import { soundFx } from "../soundFx.js";

let activeDungeonKeyHandler = null;

export function detachDungeonListeners() {
  if (activeDungeonKeyHandler) {
    window.removeEventListener("keydown", activeDungeonKeyHandler);
    activeDungeonKeyHandler = null;
  }
}

function renderCorridorSceneSvg(cell, torchPct, dirs) {
  const northOpen = !dirs.find((d) => d.key === "north")?.blocked;
  const westOpen = !dirs.find((d) => d.key === "west")?.blocked;
  const eastOpen = !dirs.find((d) => d.key === "east")?.blocked;

  // 횃불이 낮을수록 어둠 장막이 짙어짐
  const darknessOpacity = Math.max(0.18, Math.min(0.82, 0.84 - (torchPct / 100) * 0.64)).toFixed(2);
  const glowColor =
    cell.type === "portal"
      ? "rgba(58, 142, 230, 0.34)"
      : cell.type === "stairs"
      ? "rgba(201, 61, 61, 0.34)"
      : cell.type === "altar"
      ? "rgba(167, 139, 250, 0.30)"
      : "rgba(227, 150, 62, 0.28)";

  let centerObjectSvg = "";
  if (cell.type === "portal") {
    centerObjectSvg = `
      <g class="scene-pulse">
        <ellipse cx="220" cy="112" rx="34" ry="50" fill="rgba(58,142,230,0.22)" stroke="#60a5fa" stroke-width="2.4" stroke-dasharray="6 4" />
        <ellipse cx="220" cy="112" rx="20" ry="34" fill="rgba(147,197,253,0.3)" stroke="#bae6fd" stroke-width="1.6" />
      </g>
    `;
  } else if (cell.type === "stairs") {
    centerObjectSvg = `
      <g>
        <path d="M188 158 L200 132 L240 132 L252 158 Z" fill="#2c1218" stroke="#c93d3d" stroke-width="1.8" />
        <line x1="194" y1="149" x2="246" y2="149" stroke="#f87171" stroke-width="1.5" />
        <line x1="198" y1="140" x2="242" y2="140" stroke="#f87171" stroke-width="1.5" />
      </g>
    `;
  } else if (cell.type === "campfire") {
    centerObjectSvg = `
      <g>
        <ellipse cx="220" cy="156" rx="24" ry="7" fill="rgba(227,150,62,0.3)" />
        <path d="M210 156 L220 132 L230 156 Z" fill="#f59e0b" opacity="0.88" />
        <path d="M215 156 L220 140 L225 156 Z" fill="#fef08a" />
      </g>
    `;
  } else if (cell.type === "altar") {
    centerObjectSvg = `
      <g class="scene-pulse">
        <rect x="202" y="130" width="36" height="28" rx="3" fill="#211a30" stroke="#a78bfa" stroke-width="1.6" />
        <polygon points="220,104 230,118 220,128 210,118" fill="#c4b5fd" opacity="0.85" />
      </g>
    `;
  }

  return `
    <svg class="corridor-svg" viewBox="0 0 440 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="torchLightGrad" cx="50%" cy="56%" r="58%">
          <stop offset="0%" stop-color="${glowColor}" />
          <stop offset="55%" stop-color="rgba(28, 22, 38, 0.25)" />
          <stop offset="100%" stop-color="rgba(5, 4, 8, 0.96)" />
        </radialGradient>
        <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#15121d" />
          <stop offset="100%" stop-color="#0b090f" />
        </linearGradient>
      </defs>

      <!-- 석조 천장/바닥 원근 -->
      <rect width="440" height="190" fill="#0d0b12" />
      <polygon points="0,0 135,44 305,44 440,0" fill="#14111c" stroke="#262033" stroke-width="1" />
      <polygon points="0,190 135,146 305,146 440,190" fill="url(#floorGrad)" stroke="#262033" stroke-width="1" />
      <polygon points="0,0 135,44 135,146 0,190" fill="#181422" stroke="#2c253a" stroke-width="1" />
      <polygon points="440,0 305,44 305,146 440,190" fill="#181422" stroke="#2c253a" stroke-width="1" />

      <!-- 정면(북쪽) 아치 통로 vs 막힌 벽 -->
      ${
        northOpen
          ? `
        <path d="M168 146 V84 Q220 42 272 84 V146 Z" fill="#06050a" stroke="#473c5c" stroke-width="2" />
        <path d="M184 146 V92 Q220 62 256 92 V146 Z" fill="#030206" opacity="0.92" />
      `
          : `
        <rect x="135" y="44" width="170" height="102" fill="#1c1826" stroke="#362e47" stroke-width="1.5" />
        <line x1="135" y1="78" x2="305" y2="78" stroke="#2b2438" stroke-width="1.2" />
        <line x1="135" y1="112" x2="305" y2="112" stroke="#2b2438" stroke-width="1.2" />
      `
      }

      <!-- 좌측(서쪽) 열린 샛길 -->
      ${
        westOpen
          ? `<polygon points="36,174 36,56 96,68 96,156" fill="#06050a" stroke="#443a59" stroke-width="1.8" />`
          : ""
      }

      <!-- 우측(동쪽) 열린 샛길 -->
      ${
        eastOpen
          ? `<polygon points="404,174 404,56 344,68 344,156" fill="#06050a" stroke="#443a59" stroke-width="1.8" />`
          : ""
      }

      <!-- 벽면 횃불 2개 -->
      <g opacity="${torchPct > 0 ? "0.95" : "0.18"}">
        <rect x="112" y="88" width="5" height="22" rx="2" fill="#5c3a21" />
        <ellipse cx="114.5" cy="83" rx="6" ry="10" fill="#f59e0b" />
        <ellipse cx="114.5" cy="85" rx="3" ry="5" fill="#fef08a" />

        <rect x="323" y="88" width="5" height="22" rx="2" fill="#5c3a21" />
        <ellipse cx="325.5" cy="83" rx="6" ry="10" fill="#f59e0b" />
        <ellipse cx="325.5" cy="85" rx="3" ry="5" fill="#fef08a" />
      </g>

      ${centerObjectSvg}

      <!-- 횃불 밝기 연동 조명 & 어둠 비네팅 -->
      <rect width="440" height="190" fill="url(#torchLightGrad)" />
      <rect width="440" height="190" fill="#050408" opacity="${darknessOpacity}" />
    </svg>
  `;
}

export function renderDungeon({
  root,
  run,
  data,
  onMoveRoom,
  onUseCurrentRoom,
  onOpenMap,
  onOpenInventory,
  onOpenDeck,
  animateEnter = false,
  isOverlayActive
}) {
  detachDungeonListeners();

  const floorDef = data.floors[run.floor - 1];
  const { r: pr, c: pc } = run.map.playerPos;
  const curCell = run.map.grid[pr][pc];
  const curMeta = ROOM_META[curCell.type] || ROOM_META.empty;
  const dirs = getDirectionChoices(run.map);
  const openCount = dirs.filter((d) => !d.blocked).length;

  const bagStats = getGridStats(run.bagGrid);
  const safeStats = getGridStats(run.safeGrid);
  const darkWarn = run.torch <= 30;
  const ho = run.hideoutBonuses || {};
  const draftedCount = (run.draftedCardIds || []).length;
  const visitedCount = run.map.grid.flat().filter((c) => c.visited).length;

  const hideoutActiveTags = [];
  if (ho.bonusHp > 0) hideoutActiveTags.push(`❤️체력+${ho.bonusHp}`);
  if (ho.bonusAttackDamage > 0) hideoutActiveTags.push(`⚔️공격+${ho.bonusAttackDamage}`);
  if (ho.bonusWeight > 0) hideoutActiveTags.push(`📦무게+${ho.bonusWeight}`);
  if (ho.firstTurnBonusDraw > 0) hideoutActiveTags.push(`🃏1턴드로우+${ho.firstTurnBonusDraw}`);
  if (ho.firstTurnBonusEnergy > 0) hideoutActiveTags.push(`⚡1턴행동력+${ho.firstTurnBonusEnergy}`);

  const specialActionBtn =
    curCell.type === "portal"
      ? `<button id="btn-room-special" class="btn-portal btn-shine">🌀 파란 포털로 은신처 탈출</button>`
      : curCell.type === "stairs"
      ? `<button id="btn-room-special" class="btn-danger btn-shine">🩸 붉은 계단으로 ${run.floor + 1}층 하강</button>`
      : "";

  const renderDirButton = (d) => {
    if (!d) return "";
    if (d.blocked) {
      return `
        <button class="dir-choice-btn blocked" disabled>
          <div class="dir-choice-head">
            <span class="dir-arrow">⬛</span>
            <strong>${d.label}</strong>
            <span class="badge">막힘</span>
          </div>
          <span class="dir-choice-sub">${d.flavor}</span>
        </button>
      `;
    }

    const badgeHtml = d.visited
      ? `<span class="badge dir-badge-visited">다녀온 길</span>`
      : `<span class="badge dir-badge-unknown">??? 미탐험</span>`;

    return `
      <button
        class="dir-choice-btn ${d.visited ? "visited" : "unknown"}"
        data-move-r="${d.r}"
        data-move-c="${d.c}"
      >
        <div class="dir-choice-head">
          <span class="dir-arrow">${d.arrow}</span>
          <strong>${d.label}</strong>
          ${badgeHtml}
        </div>
        <span class="dir-choice-sub">
          ${d.visited ? `${d.rememberedIcon} ${d.flavor}` : d.flavor}
        </span>
      </button>
    `;
  };

  root.innerHTML = `
    <div class="explore-layout ${animateEnter ? "fx-enter" : ""}">
      <!-- 좌측 메인: 1인칭 블라인드 던전 시야 + 이동 방향 선택지 -->
      <section class="panel explore-main-panel">
        <div class="explore-header">
          <div>
            <h2>🕯️ ${floorDef.name}</h2>
            <span class="muted" style="font-size:0.76rem;">
              열린 통로 ${openCount}곳 · 그 너머에 무엇이 있는지는 들어가 보기 전까지 알 수 없습니다
            </span>
          </div>
          <span class="badge" style="color:var(--accent-torch);border-color:var(--border-gold);">
            ${curMeta.icon} 현재: ${curMeta.label}
          </span>
        </div>

        <div class="corridor-stage">
          ${renderCorridorSceneSvg(curCell, run.torch, dirs)}
          <div class="corridor-overlay-caption">
            <div class="corridor-room-desc">${curMeta.desc}</div>
            ${
              run.lastEventText
                ? `<div class="corridor-last-log">▸ ${run.lastEventText}</div>`
                : ""
            }
          </div>
        </div>

        ${specialActionBtn ? `<div class="room-special-bar">${specialActionBtn}</div>` : ""}

        <div class="dir-section-title">
          <strong>🧭 이동할 방향을 선택하세요</strong>
          <span class="muted hide-narrow" style="font-size:0.72rem;">WASD / 방향키 이동 · M 지도 열기</span>
        </div>

        <div class="dir-choice-grid">
          ${dirs.map(renderDirButton).join("")}
        </div>
      </section>

      <!-- 우측 사이드: 지도/인벤토리/덱 팝업 도구 + 상태 -->
      <div class="dungeon-side-stack">
        <section class="panel">
          <h2>🧭 탐험 도구 & 상태</h2>
          <div class="explore-tools-grid">
            <button id="btn-open-map-panel" class="btn-primary btn-shine explore-tool-btn">
              <span class="explore-tool-icon">🗺️</span>
              <div>
                <strong>지도 열기</strong>
                <span class="muted">기록된 구역 ${visitedCount}곳</span>
              </div>
            </button>
            <button id="btn-open-inv-panel" class="explore-tool-btn">
              <span class="explore-tool-icon">🎒</span>
              <div>
                <strong>인벤토리</strong>
                <span class="muted">${bagStats.usedCells}/${bagStats.totalCells}칸 · 무게 ${bagStats.totalWeight}/${run.maxWeight}</span>
              </div>
            </button>
            <button id="btn-open-deck-panel" class="explore-tool-btn">
              <span class="explore-tool-icon">🃏</span>
              <div>
                <strong>현재 덱</strong>
                <span class="muted">${run.deckIds.length}장 (획득 +${draftedCount})</span>
              </div>
            </button>
          </div>

          <div class="torch-meter-box ${darkWarn ? "danger" : ""}">
            <div style="display:flex;justify-content:space-between;font-size:0.78rem;margin-bottom:4px;">
              <span>🔥 횃불 밝기</span>
              <strong>${run.torch}%</strong>
            </div>
            <div class="progress-bar-wrap">
              <div class="progress-bar-fill" style="width:${run.torch}%;background:${darkWarn ? "var(--accent-blood)" : "var(--accent-torch)"};"></div>
            </div>
            <p class="muted" style="font-size:0.72rem;margin-top:6px;">
              ${
                darkWarn
                  ? "⚠️ 횃불 30% 이하! 어둠이 깊어져 전투 중 적 행동 예고가 숨겨집니다."
                  : `안전 보관함 ${safeStats.usedCells}/${safeStats.totalCells}칸 · 무게 방해 카드 ${run.burdenCards}장`
              }
            </p>
          </div>
        </section>

        <section class="panel">
          <h3>🔮 던전 각인 & 🏰 하이드아웃</h3>
          <div class="deck-preview-list">
            ${
              run.inscriptions.length === 0
                ? '<span class="muted" style="font-size:0.76rem;">활성 각인 없음 (어둠 속 제단을 찾아보세요)</span>'
                : run.inscriptions
                    .map((id) => `<span class="badge">✨ ${data.inscriptionMap[id].name}</span>`)
                    .join("")
            }
          </div>
          ${
            hideoutActiveTags.length > 0
              ? `
                <div class="deck-preview-list" style="margin-top:8px;">
                  ${hideoutActiveTags.map((t) => `<span class="badge" style="color:#d9f99d;border-color:#47a36a;">🏰 ${t}</span>`).join("")}
                </div>
              `
              : ""
          }
        </section>
      </div>
    </div>
  `;

  root.querySelectorAll("[data-move-r]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      onMoveRoom(Number(btn.dataset.moveR), Number(btn.dataset.moveC));
    });
  });

  const specialBtn = root.querySelector("#btn-room-special");
  if (specialBtn && onUseCurrentRoom) {
    specialBtn.addEventListener("click", () => {
      soundFx.playClick();
      onUseCurrentRoom();
    });
  }

  root.querySelector("#btn-open-map-panel").addEventListener("click", () => {
    soundFx.playClick();
    onOpenMap();
  });

  root.querySelector("#btn-open-inv-panel").addEventListener("click", () => {
    soundFx.playClick();
    onOpenInventory();
  });

  if (onOpenDeck) {
    root.querySelector("#btn-open-deck-panel").addEventListener("click", () => {
      soundFx.playClick();
      onOpenDeck();
    });
  }

  // 키보드 방향 이동 (WASD / 화살표) & M 지도 토글
  activeDungeonKeyHandler = (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "m" || e.key === "M") {
      e.preventDefault();
      soundFx.playClick();
      onOpenMap();
      return;
    }
    if (typeof isOverlayActive === "function" && isOverlayActive()) return;

    const keyMap = {
      ArrowUp: "north",
      w: "north",
      W: "north",
      ArrowDown: "south",
      s: "south",
      S: "south",
      ArrowLeft: "west",
      a: "west",
      A: "west",
      ArrowRight: "east",
      d: "east",
      D: "east"
    };
    const dirKey = keyMap[e.key];
    if (!dirKey) return;
    const found = dirs.find((d) => d.key === dirKey && !d.blocked);
    if (found) {
      e.preventDefault();
      soundFx.playClick();
      onMoveRoom(found.r, found.c);
    }
  };
  window.addEventListener("keydown", activeDungeonKeyHandler);
}
