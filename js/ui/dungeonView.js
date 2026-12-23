import { ROOM_META, getDirectionChoices, hasUnclaimedLoot, hasReadyTreasureChest, getNextPortalStepsRemaining } from "../engine/mapGenerator.js";
import { getGridStats } from "../engine/gridInventory.js";
import { renderClassPortraitSvg } from "./heroArt.js";
import { renderModularPortraitHtml } from "./modularCharacterBridge.js";
import { renderDungeonSceneSvg } from "./dungeonSceneArt.js";
import { soundFx } from "../soundFx.js";

let activeDungeonKeyHandler = null;
let lastRenderedPosKey = null;

export function detachDungeonListeners() {
  if (activeDungeonKeyHandler) {
    window.removeEventListener("keydown", activeDungeonKeyHandler);
    activeDungeonKeyHandler = null;
  }
}


function renderDungeonMiniMapHtml(mapState) {
  const { grid, playerPos } = mapState;
  const rows = mapState.rows || grid.length || 6;
  const cols = mapState.cols || (grid[0] && grid[0].length) || 10;
  const portalsSpawned = mapState.portalsSpawned || 0;
  const maxPortals = mapState.maxPortals || 4;
  const remainSteps = getNextPortalStepsRemaining(mapState);
  const portalHint =
    portalsSpawned >= maxPortals
      ? `🌀 ${portalsSpawned}/${maxPortals}`
      : `🌀 ${portalsSpawned}/${maxPortals} (${remainSteps}칸)`;

  const cellsHtml = grid
    .flatMap((row) =>
      row.map((cell) => {
        const isCurrent = playerPos.r === cell.r && playerPos.c === cell.c;
        if (!cell.visited && !isCurrent) {
          if (cell.type === "merchant") {
            return `<span class="mm-cell mm-merchant mm-merchant-unvisited" title="떠돌이 상인 위치">⚖️</span>`;
          }
          return `<span class="mm-cell mm-fog"></span>`;
        }
        const cls = ["mm-cell", "mm-visited"];
        let mark = "";
        if (isCurrent) {
          cls.push("mm-current");
        } else if (cell.type === "portal") {
          cls.push("mm-portal");
          mark = "🌀";
        } else if (cell.type === "merchant") {
          cls.push("mm-merchant");
          mark = "⚖️";
        } else if (cell.type === "stairs") {
          cls.push("mm-stairs");
        } else if (hasReadyTreasureChest(cell) || hasUnclaimedLoot(cell)) {
          cls.push("mm-loot");
        } else if (
          !cell.cleared &&
          (cell.type === "combat" || cell.type === "elite" || cell.type === "boss" || cell.chestGuarded)
        ) {
          cls.push("mm-danger");
        }
        if (isCurrent && cell.type === "portal") {
          cls.push("mm-portal");
        }
        if (isCurrent && cell.type === "merchant") {
          cls.push("mm-merchant");
        }
        return `<span class="${cls.join(" ")}">${mark}</span>`;
      })
    )
    .join("");

  return `
    <button
      type="button"
      id="btn-scene-minimap"
      class="dng-minimap-widget"
      title="미니맵 — 클릭하여 전체 지도 열기 (${portalHint})"
      aria-label="미니맵 열기"
    >
      <div class="mm-head">
        <span class="mm-title">🗺️ 미니맵</span>
        <span class="mm-portal-tag ${portalsSpawned > 0 ? "has-portals" : ""}">${portalHint}</span>
      </div>
      <div class="mm-grid" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr));">
        ${cellsHtml}
      </div>
    </button>
  `;
}

export function renderDungeon({
  root,
  run,
  profile = null,
  data,
  onMoveRoom,
  onUseCurrentRoom,
  onOpenRoomLoot,
  onOpenTreasureChest,
  onOpenMap,
  onOpenInventory,
  onOpenDeck,
  animateEnter = false,
  isOverlayActive
}) {
  detachDungeonListeners();
  root.classList.add("hub-fit");

  const floorDef = data.floors[run.floor - 1];
  const { r: pr, c: pc } = run.map.playerPos;
  const curCell = run.map.grid[pr][pc];
  const curMeta = ROOM_META[curCell.type] || ROOM_META.empty;
  const dirs = getDirectionChoices(run.map);
  const openCount = dirs.filter((d) => !d.blocked).length;

  const posKey = `${run.floor}:${pr},${pc}`;
  const didStepMove = lastRenderedPosKey !== null && lastRenderedPosKey !== posKey;
  lastRenderedPosKey = posKey;

  const cls = data.classMap[run.classId] || data.classes[0];
  const bagStats = getGridStats(run.bagGrid);
  const safeStats = getGridStats(run.safeGrid);
  const darkWarn = run.torch <= 30;
  const torchStateLabel =
    run.torch >= 65 ? "밝음" : run.torch > 30 ? "어스름" : "칠흑 경고";

  const ho = run.hideoutBonuses || {};
  const draftedCount = (run.draftedCardIds || []).length;
  const visitedCount = run.map.grid.flat().filter((c) => c.visited).length;
  const hpPct = Math.max(0, Math.min(100, Math.round((run.hp / Math.max(1, run.maxHp)) * 100)));

  const hideoutActiveTags = [];
  if (ho.bonusHp > 0) hideoutActiveTags.push(`❤️+${ho.bonusHp}`);
  if (ho.bonusAttackDamage > 0) hideoutActiveTags.push(`⚔️+${ho.bonusAttackDamage}`);
  if (ho.bonusWeight > 0) hideoutActiveTags.push(`📦+${ho.bonusWeight}`);
  if (ho.firstTurnBonusDraw > 0) hideoutActiveTags.push(`🃏1턴+${ho.firstTurnBonusDraw}`);
  if (ho.firstTurnBonusEnergy > 0) hideoutActiveTags.push(`⚡1턴+${ho.firstTurnBonusEnergy}`);

  const eventLogs =
    Array.isArray(run.eventLog) && run.eventLog.length > 0
      ? run.eventLog.slice(0, 4)
      : run.lastEventText
      ? [run.lastEventText]
      : ["어둠 속으로 발걸음을 내디뎠습니다."];

  const hasLootHere = hasUnclaimedLoot(curCell);
  const lootLeftCount = hasLootHere ? curCell.lootContainer.items.length : 0;
  const hasChestHere = hasReadyTreasureChest(curCell);

  const specialButtons = [];
  if (hasChestHere) {
    specialButtons.push(
      `<button id="btn-open-chest-console" class="btn-primary btn-shine dng-special-btn dng-chest-btn">🧰 보물상자 열기</button>`
    );
  }
  if (hasLootHere) {
    specialButtons.push(
      `<button id="btn-open-loot-console" class="btn-primary btn-shine dng-special-btn dng-loot-btn">🎁 전리품 확인 (${lootLeftCount}개)</button>`
    );
  }
  if (curCell.type === "portal") {
    specialButtons.push(
      `<button id="btn-room-special" class="btn-portal btn-shine dng-special-btn">🌀 파란 포털로 은신처 탈출</button>`
    );
  } else if (curCell.type === "stairs") {
    specialButtons.push(
      `<button id="btn-room-special" class="btn-danger btn-shine dng-special-btn">🩸 붉은 계단으로 ${run.floor + 1}층 하강</button>`
    );
  } else if (curCell.type === "merchant") {
    specialButtons.push(
      `<button id="btn-room-special" class="btn-primary btn-shine dng-special-btn dng-merchant-btn">⚖️ 떠돌이 상인 거래</button>`
    );
  }
  const specialActionBtn = specialButtons.join("");

  const isMerchantHere = curCell.type === "merchant";
  const sceneInteractHtml =
    hasChestHere || hasLootHere || isMerchantHere
      ? `
        <div class="dng-scene-interact-bar">
          ${
            isMerchantHere
              ? `<button id="btn-open-merchant-scene" class="dng-scene-loot-pill is-merchant btn-shine">⚖️ 떠돌이 상인</button>`
              : ""
          }
          ${
            hasChestHere
              ? `<button id="btn-open-chest-scene" class="dng-scene-loot-pill is-chest btn-shine">🧰 보물상자 열기</button>`
              : ""
          }
          ${
            hasLootHere
              ? `<button id="btn-open-loot-scene" class="dng-scene-loot-pill is-loot btn-shine">🎁 전리품 (${lootLeftCount})</button>`
              : ""
          }
        </div>
      `
      : "";

  const renderDirButton = (d) => {
    if (!d) return "";
    if (d.blocked) {
      return `
        <button class="dir-choice-btn blocked" disabled>
          <div class="dir-choice-head">
            <span class="dir-arrow">⬛</span>
            <strong>${d.label}</strong>
            <span class="badge dir-badge-blocked">막힘</span>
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
    <div class="dungeon-stage-shell floor-theme-${run.floor} ${animateEnter ? "fx-enter" : ""}">
      <!-- 좌측 메인: 시네마틱 1인칭 던전 뷰포트 + 하단 전술 방향 선택 바 -->
      <section class="dng-viewport-col">
        <div class="dng-scene-frame ${didStepMove ? "corridor-step" : ""} ${darkWarn ? "torch-critical" : ""}">
          ${renderDungeonSceneSvg({ floor: run.floor, cell: curCell, torchPct: run.torch, dirs })}

          <!-- 씬 상단 HUD 오버레이 (좌: 위치 / 우: 실시간 미니맵) -->
          <div class="dng-hud-top">
            <div class="dng-location-pill">
              <span class="dng-floor-tag">${run.floor}F</span>
              <div class="dng-loc-text">
                <strong>${floorDef.name}</strong>
                <span>${curMeta.icon} ${curMeta.label} · 열린 통로 ${openCount}곳</span>
              </div>
            </div>

            ${renderDungeonMiniMapHtml(run.map)}
          </div>

          ${sceneInteractHtml}

          <!-- 씬 하단 캐릭터 상태 & 횃불 HUD (좌하 영웅 ↔ 우하 횃불 대칭 배치) -->
          <div class="dng-hud-bottom">
            <div class="dng-hero-badge">
              <div class="dng-hero-portrait" style="border-color:${cls.themeColor || "var(--accent-torch)"};">
                ${renderModularPortraitHtml({ classId: cls.id, gender: (profile && profile.gender) || "male", locked: false, alt: run.characterName || cls.name, fallbackHtml: renderClassPortraitSvg(cls) })}
              </div>
              <div class="dng-hero-vitals">
                <div class="dng-hero-name">${run.characterName || cls.name}</div>
                <div class="dng-mini-bar">
                  <div class="dng-mini-bar-fill hp" style="width:${hpPct}%;"></div>
                </div>
                <div class="dng-hero-nums">
                  <span>❤️ ${run.hp}/${run.maxHp}</span>
                  <span>💰 +${run.goldEarned}G</span>
                  ${run.burdenCards > 0 ? `<span class="dng-burden-warn">🪨 짐 ${run.burdenCards}</span>` : ""}
                </div>
              </div>
            </div>

            <div class="dng-room-caption">
              <div class="dng-caption-title">${curMeta.icon} ${curMeta.label}</div>
              <p class="dng-caption-desc">${curMeta.desc}</p>
            </div>

            <div class="dng-torch-hud dng-torch-bottom ${darkWarn ? "danger" : ""}" title="횃불 30% 이하 시 적 행동 예고 은폐">
              <div class="dng-torch-head">
                <span>🔥 횃불 · ${torchStateLabel}</span>
                <strong>${run.torch}%</strong>
              </div>
              <div class="dng-mini-bar">
                <div class="dng-mini-bar-fill torch" style="width:${run.torch}%;"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- 하단 4방향 이동 선택지 독 -->
        <div class="dng-nav-panel">
          <div class="dir-section-title">
            <strong>🧭 이동할 통로 선택</strong>
            <span class="muted hide-narrow" style="font-size:0.7rem;">WASD / 방향키 이동 · M 지도</span>
          </div>
          <div class="dir-choice-grid">
            ${dirs.map(renderDirButton).join("")}
          </div>
        </div>
      </section>

      <!-- 우측 컴팩트 원정 전술 HUD -->
      <aside class="dng-console-col">
        ${specialActionBtn ? `<div class="dng-console-card special-card">${specialActionBtn}</div>` : ""}

        <div class="dng-console-card">
          <div class="dng-card-head">
            <strong>🧭 원정 도구</strong>
            <span class="badge">안전함 ${safeStats.usedCells}/${safeStats.totalCells}</span>
          </div>
          <div class="explore-tools-grid">
            <button id="btn-open-map-panel" class="btn-primary btn-shine explore-tool-btn">
              <span class="explore-tool-icon">🗺️</span>
              <div class="tool-btn-text">
                <strong>안개 지도 열기</strong>
                <span class="muted">기록된 구역 ${visitedCount}곳 (M)</span>
              </div>
            </button>
            <button id="btn-open-inv-panel" class="explore-tool-btn">
              <span class="explore-tool-icon">🎒</span>
              <div class="tool-btn-text">
                <strong>테트리스 가방</strong>
                <span class="muted">${bagStats.usedCells}/${bagStats.totalCells}칸 · 무게 ${bagStats.totalWeight}/${run.maxWeight}</span>
              </div>
            </button>
            <button id="btn-open-deck-panel" class="explore-tool-btn">
              <span class="explore-tool-icon">🃏</span>
              <div class="tool-btn-text">
                <strong>현재 탐험 덱</strong>
                <span class="muted">${run.deckIds.length}장 (전용 획득 +${draftedCount})</span>
              </div>
            </button>
          </div>
        </div>

        <div class="dng-console-card dng-log-card">
          <div class="dng-card-head">
            <strong>📜 원정 일지</strong>
            <span class="badge">${run.floor}층</span>
          </div>
          <div class="dng-log-feed">
            ${eventLogs
              .map((line, i) => `<div class="dng-log-line ${i === 0 ? "latest" : ""}">▸ ${line}</div>`)
              .join("")}
          </div>
        </div>

        <div class="dng-console-card dng-buffs-card">
          <div class="dng-card-head">
            <strong>🔮 각인 · 🏰 은신처 축복</strong>
          </div>
          <div class="deck-preview-list" style="margin-top:4px;">
            ${
              run.inscriptions.length === 0 && hideoutActiveTags.length === 0
                ? '<span class="muted" style="font-size:0.72rem;">활성 각인 없음 · 어둠 속 제단을 찾아보세요</span>'
                : [
                    ...run.inscriptions.map(
                      (id) => `<span class="badge dng-insc-chip">✨ ${data.inscriptionMap[id].name}</span>`
                    ),
                    ...hideoutActiveTags.map(
                      (t) => `<span class="badge dng-ho-chip">🏰 ${t}</span>`
                    )
                  ].join("")
            }
          </div>
        </div>
      </aside>
    </div>
  `;

  root.querySelectorAll("[data-move-r]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playFootstep();
      onMoveRoom(Number(btn.dataset.moveR), Number(btn.dataset.moveC));
    });
  });

  ["#btn-room-special", "#btn-open-merchant-scene"].forEach((sel) => {
    const btn = root.querySelector(sel);
    if (btn && onUseCurrentRoom) {
      btn.addEventListener("click", () => {
        soundFx.playClick();
        onUseCurrentRoom();
      });
    }
  });

  ["#btn-open-loot-scene", "#btn-open-loot-console"].forEach((sel) => {
    const el = root.querySelector(sel);
    if (el && onOpenRoomLoot) {
      el.addEventListener("click", () => {
        soundFx.playClick();
        onOpenRoomLoot(curCell);
      });
    }
  });

  ["#btn-open-chest-scene", "#btn-open-chest-console"].forEach((sel) => {
    const el = root.querySelector(sel);
    if (el && onOpenTreasureChest) {
      el.addEventListener("click", () => {
        soundFx.playChestOpen();
        onOpenTreasureChest(curCell);
      });
    }
  });

  const sceneMinimapBtn = root.querySelector("#btn-scene-minimap");
  if (sceneMinimapBtn && onOpenMap) {
    sceneMinimapBtn.addEventListener("click", () => {
      soundFx.playClick();
      onOpenMap();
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
      soundFx.playFootstep();
      onMoveRoom(found.r, found.c);
    }
  };
  window.addEventListener("keydown", activeDungeonKeyHandler);
}
