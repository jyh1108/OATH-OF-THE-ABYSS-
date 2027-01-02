import { ROOM_META, getDirectionChoices, hasUnclaimedLoot, hasReadyTreasureChest, getNextPortalStepsRemaining } from "../engine/mapGenerator.js";
import { getGridStats } from "../engine/gridInventory.js";
import { getRunTotalDeckCount } from "../engine/deck.js";
import { getBeltSlotInstance } from "../state.js";
import { renderClassPortraitSvg } from "./heroArt.js";
import { renderModularPortraitHtml } from "./modularCharacterBridge.js";
import { renderDungeonSceneSvg } from "./dungeonSceneArt.js";
import { soundFx } from "../soundFx.js";
import { uiIconHtml } from "./uiIcons.js";

let activeDungeonKeyHandler = null;
let lastRenderedPosKey = null;
let lastMoveDir = "north";
let pendingMoveTimer = null;

export function detachDungeonListeners() {
  if (activeDungeonKeyHandler) {
    window.removeEventListener("keydown", activeDungeonKeyHandler);
    activeDungeonKeyHandler = null;
  }
  if (pendingMoveTimer !== null) {
    clearTimeout(pendingMoveTimer);
    pendingMoveTimer = null;
  }
}

function buildChevronSvg(dirKey) {
  if (dirKey === "north") {
    return `<svg class="pm-chevron-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15 L12 7 L19 15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.5 18.5 L12 14.5 L15.5 18.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/></svg>`;
  }
  if (dirKey === "south") {
    return `<svg class="pm-chevron-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9 L12 17 L19 9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.5 5.5 L12 9.5 L15.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/></svg>`;
  }
  if (dirKey === "west") {
    return `<svg class="pm-chevron-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 L7 12 L15 19" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M18.5 8.5 L14.5 12 L18.5 15.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/></svg>`;
  }
  return `<svg class="pm-chevron-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 L17 12 L9 19" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 8.5 L9.5 12 L5.5 15.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/></svg>`;
}

const DIR_KEYCAP = {
  north: "W",
  west: "A",
  east: "D",
  south: "S"
};

/**
 * 인접 통로 상태 & 감각 단서(기운 감지) 판별 (v1.16)
 * - 방문 완료 방: 전리품 · 상자 · 상인 · 포털 · 계단 · 생존 적 즉시 식별
 * - 미탐험 방: 횃불 > 30%일 때 상인/보스/정예/보물/제단/모닥불/포털/계단의 은은한 기운 감지
 */
function resolvePassageVisual(dir, mapState, floorNum, darkWarn) {
  const targetCell =
    mapState && mapState.grid && mapState.grid[dir.r] && mapState.grid[dir.r][dir.c]
      ? mapState.grid[dir.r][dir.c]
      : null;

  if (!targetCell) {
    return { tone: "unknown", icon: "?", badge: "미탐험", sub: dir.flavor || "어둠 속 통로" };
  }

  const meta = ROOM_META[targetCell.type] || ROOM_META.empty;

  if (dir.visited) {
    const chestReady = hasReadyTreasureChest(targetCell);
    const lootLeft = hasUnclaimedLoot(targetCell);
    const unclearedDanger =
      !targetCell.cleared &&
      (targetCell.type === "combat" || targetCell.type === "elite" || targetCell.type === "boss" || targetCell.chestGuarded);

    if (targetCell.type === "portal") {
      return { tone: "portal", icon: "🌀", badge: "탈출 포털", sub: "은신처로 귀환" };
    }
    if (targetCell.type === "stairs") {
      return { tone: "stairs", icon: uiIconHtml("stairs", { size: "sm", fallback: "🩸" }), badge: `${floorNum + 1}층 계단`, sub: "깊은 층으로 하강" };
    }
    if (targetCell.type === "merchant") {
      return { tone: "merchant", icon: "⚖️", badge: "떠돌이 상인", sub: "카드 · 물약 거래" };
    }
    if (chestReady) {
      return { tone: "loot", icon: "🧰", badge: "보물상자", sub: "미개봉 상자 대기" };
    }
    if (lootLeft) {
      const cnt = targetCell.lootContainer.items.length;
      return { tone: "loot", icon: "🎁", badge: `전리품 ${cnt}개`, sub: "남겨둔 전리품 회수" };
    }
    if (unclearedDanger) {
      return { tone: "danger", icon: "⚠️", badge: "적 생존", sub: "교전 중인 구역" };
    }
    return { tone: "visited", icon: "✓", badge: meta.label, sub: "탐험 완료" };
  }

  // 미탐험 방: 횃불 30% 이하 암흑 경고 시 기운 감지 은폐
  if (darkWarn) {
    return { tone: "dark", icon: "👁️", badge: "칠흑 ???", sub: "어둠에 가려짐" };
  }

  if (targetCell.type === "merchant") {
    return { tone: "merchant", icon: "⚖️", badge: "희미한 등불", sub: "상인의 기척" };
  }
  if (targetCell.type === "boss") {
    return { tone: "boss", icon: "👑", badge: "압도적 살기", sub: "군주의 기운" };
  }
  if (targetCell.type === "elite") {
    return { tone: "danger", icon: "💀", badge: "짙은 살기", sub: "강적의 기척" };
  }
  if (targetCell.type === "treasure") {
    return { tone: "loot", icon: "✨", badge: "고대의 기운", sub: "은밀한 반짝임" };
  }
  if (targetCell.type === "altar") {
    return { tone: "mystic", icon: "🔮", badge: "신비한 기운", sub: "제단의 속삭임" };
  }
  if (targetCell.type === "campfire") {
    return { tone: "warm", icon: uiIconHtml("campfire", { size: "sm", fallback: "🔥" }), badge: "따뜻한 온기", sub: "잔불의 냄새" };
  }
  if (targetCell.type === "portal") {
    return { tone: "portal", icon: "🌀", badge: "차원의 균열", sub: "푸른 빛줄기" };
  }
  if (targetCell.type === "stairs") {
    return { tone: "stairs", icon: uiIconHtml("stairs", { size: "sm", fallback: "🩸" }), badge: "심연의 냉기", sub: "아래로 향한 계단" };
  }

  return { tone: "unknown", icon: "?", badge: "미탐험", sub: "어둠 속 통로" };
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
  onUseBeltSlot,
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
  const openDirs = dirs.filter((d) => !d.blocked);
  const openCount = openDirs.length;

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
  const isMerchantHere = curCell.type === "merchant";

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
      `<button id="btn-room-special" class="btn-danger btn-shine dng-special-btn">${uiIconHtml("stairs", { size: "sm", fallback: "🩸" })} 붉은 계단으로 ${run.floor + 1}층 하강</button>`
    );
  } else if (curCell.type === "merchant") {
    specialButtons.push(
      `<button id="btn-room-special" class="btn-primary btn-shine dng-special-btn dng-merchant-btn">⚖️ 떠돌이 상인 거래</button>`
    );
  }
  const specialActionBtn = specialButtons.join("");

  const sceneInteractHtml =
    hasChestHere || hasLootHere || isMerchantHere
      ? `
        <div class="dng-scene-interact-bar has-immersive-nav">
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

  const SHORT_DIR_LABEL = {
    north: "북",
    west: "서",
    east: "동",
    south: "후퇴"
  };

  const renderPassageMarker = (d) => {
    if (!d || d.blocked) return "";
    const vis = resolvePassageVisual(d, run.map, run.floor, darkWarn);
    const keycap = DIR_KEYCAP[d.key] || "";
    const shortDir = SHORT_DIR_LABEL[d.key] || d.label;
    const isPlainUnknown = !d.visited && vis.tone === "unknown";
    const compactTag = isPlainUnknown ? "?" : `${vis.icon} ${vis.badge}`;
    return `
      <button
        type="button"
        class="dng-passage-marker is-slim pos-${d.key} tone-${vis.tone} ${d.visited ? "is-visited" : "is-unvisited"}"
        data-move-dir="${d.key}"
        data-move-r="${d.r}"
        data-move-c="${d.c}"
        title="${d.label} (${keycap}) — ${vis.badge}: ${vis.sub}"
      >
        <span class="pm-sigil-ring" aria-hidden="true">
          ${buildChevronSvg(d.key)}
        </span>
        <span class="pm-inline-txt">
          <strong class="pm-dir-name">${shortDir}</strong>
          <span class="pm-status-chip">${compactTag}</span>
        </span>
      </button>
    `;
  };

  const enterDirCls = didStepMove ? `corridor-step corridor-enter enter-${lastMoveDir}` : "";

  root.innerHTML = `
    <div class="dungeon-stage-shell floor-theme-${run.floor} ${animateEnter ? "fx-enter" : ""}">
      <!-- 좌측 메인: 풀스크린 시네마틱 1인칭 던전 뷰포트 (배경 아치 직접 클릭 이동 · v1.16) -->
      <section class="dng-viewport-col is-immersive-nav">
        <div id="dng-scene-frame" class="dng-scene-frame is-fullscreen-scene ${enterDirCls} ${darkWarn ? "torch-critical" : ""}">
          ${renderDungeonSceneSvg({ floor: run.floor, cell: curCell, torchPct: run.torch, dirs })}

          <!-- 방향 전환 시 부드러운 어둠 장막 연출 레이어 -->
          <div class="dng-step-veil" aria-hidden="true"></div>

          <!-- 씬 상단 HUD 오버레이 (좌: 위치 / 우: 실시간 미니맵) -->
          <div class="dng-hud-top">
            <div class="dng-location-pill">
              <span class="dng-floor-tag">${run.floor}F</span>
              <div class="dng-loc-text">
                <strong>${floorDef.name}</strong>
                <span>${curMeta.icon} ${curMeta.label} · 열린 통로 ${openCount}곳 · 통로 클릭 / WASD</span>
              </div>
            </div>

            ${renderDungeonMiniMapHtml(run.map)}
          </div>

          <!-- 1인칭 배경 아치 위 고딕 룬 통로 이정표 (열린 통로만 배치) -->
          <div class="dng-passage-overlay" aria-label="던전 통로 선택">
            ${openDirs.map(renderPassageMarker).join("")}
          </div>

          ${sceneInteractHtml}

          <!-- 씬 하단 캐릭터 상태 · 3번 벨트 퀵슬롯 & 횃불 HUD -->
          <div class="dng-hud-bottom is-immersive-bottom">
            <div class="dng-hero-belt-group">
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

            <div class="dng-belt-quick-bar" title="3번 소모품 벨트 — 탐험 중에도 클릭해 즉시 사용 가능 (인벤토리에서 장착/해제)">
              ${(() => {
                const rate = (run.hideoutBonuses && run.hideoutBonuses.consumableBonusRate) || 1.0;
                const renderQuickBeltBtn = (bKey, defaultImg, emptyLabel) => {
                  const bItem = getBeltSlotInstance(profile, bKey, data);
                  if (!bItem) {
                    return `
                      <button
                        type="button"
                        class="dng-belt-btn is-empty"
                        data-dng-belt-empty="${bKey}"
                        title="${emptyLabel} 벨트 비어 있음 — 클릭하여 인벤토리에서 장착"
                      >
                        <img class="dng-belt-img is-dim" src="./assets/icons/${defaultImg}.png" alt="${emptyLabel}" draggable="false" />
                        <span class="dng-belt-qty is-zero">0</span>
                      </button>
                    `;
                  }
                  const isPot = bKey === "belt_potion";
                  const amt = Math.round((isPot ? (bItem.healAmount || 18) : (bItem.torchAmount || 35)) * rate);
                  const fullBlocked = isPot ? run.hp >= run.maxHp : run.torch >= 100;
                  const rar = bItem.rarity || "common";
                  return `
                    <button
                      type="button"
                      class="dng-belt-btn is-filled rarity-pot-${rar} ${fullBlocked ? "is-full-blocked" : ""}"
                      data-dng-belt-use="${bKey}"
                      title="${bItem.name} ×${bItem.qty} (${isPot ? `체력 +${amt}` : `횃불 +${amt}%`}) — 클릭하여 탐험 중 즉시 사용"
                    >
                      <img class="dng-belt-img" src="./assets/icons/${bItem.id}.png" alt="${bItem.name}" draggable="false" />
                      <span class="dng-belt-val">${isPot ? `+${amt}` : `+${amt}%`}</span>
                      <span class="dng-belt-qty">×${bItem.qty}</span>
                    </button>
                  `;
                };
                return (
                  renderQuickBeltBtn("belt_potion", "loot_potion", "치유 물약") +
                  renderQuickBeltBtn("belt_oil", "loot_torch_oil", "횃불 기름")
                );
              })()}
            </div>
            </div>

            <div class="dng-torch-hud dng-torch-bottom ${darkWarn ? "danger" : ""}" title="횃불 30% 이하 시 적 행동 예고 및 통로 기운 감지 은폐">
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
                <span class="muted">${getRunTotalDeckCount(run, data)}장 (전용 획득 +${draftedCount})</span>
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

  const sceneFrameEl = root.querySelector("#dng-scene-frame");
  let isStepTransitioning = false;

  const triggerDirectionalMove = (dirKey, targetR, targetC, clickedEl = null) => {
    if (isStepTransitioning) return;
    isStepTransitioning = true;
    lastMoveDir = dirKey || "north";
    soundFx.playFootstep();

    if (clickedEl) {
      clickedEl.classList.add("is-chosen");
    }
    if (sceneFrameEl) {
      delete sceneFrameEl.dataset.hoverDir;
      sceneFrameEl.classList.remove(
        "corridor-step", "corridor-enter",
        "enter-north", "enter-south", "enter-west", "enter-east"
      );
      void sceneFrameEl.offsetWidth;
      sceneFrameEl.classList.add("is-leaving", `leave-${lastMoveDir}`);
    }

    pendingMoveTimer = setTimeout(() => {
      pendingMoveTimer = null;
      onMoveRoom(targetR, targetC);
    }, 185);
  };

  root.querySelectorAll("[data-move-r]").forEach((btn) => {
    const dirKey = btn.dataset.moveDir || "north";
    btn.addEventListener("mouseenter", () => {
      if (!isStepTransitioning && sceneFrameEl) {
        sceneFrameEl.dataset.hoverDir = dirKey;
      }
    });
    btn.addEventListener("mouseleave", () => {
      if (sceneFrameEl && sceneFrameEl.dataset.hoverDir === dirKey) {
        delete sceneFrameEl.dataset.hoverDir;
      }
    });
    btn.addEventListener("click", () => {
      triggerDirectionalMove(dirKey, Number(btn.dataset.moveR), Number(btn.dataset.moveC), btn);
    });
  });

  ["#btn-room-special", "#btn-open-merchant-scene"].forEach((sel) => {
    const btn = root.querySelector(sel);
    if (btn && onUseCurrentRoom) {
      btn.addEventListener("click", () => {
        if (isStepTransitioning) return;
        soundFx.playClick();
        onUseCurrentRoom();
      });
    }
  });

  ["#btn-open-loot-scene", "#btn-open-loot-console"].forEach((sel) => {
    const el = root.querySelector(sel);
    if (el && onOpenRoomLoot) {
      el.addEventListener("click", () => {
        if (isStepTransitioning) return;
        soundFx.playClick();
        onOpenRoomLoot(curCell);
      });
    }
  });

  root.querySelectorAll("[data-dng-belt-use]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (isStepTransitioning) return;
      if (onUseBeltSlot) onUseBeltSlot(btn.dataset.dngBeltUse);
    });
  });

  root.querySelectorAll("[data-dng-belt-empty]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (isStepTransitioning) return;
      soundFx.playClick();
      if (onOpenInventory) onOpenInventory();
    });
  });

  ["#btn-open-chest-scene", "#btn-open-chest-console"].forEach((sel) => {
    const el = root.querySelector(sel);
    if (el && onOpenTreasureChest) {
      el.addEventListener("click", () => {
        if (isStepTransitioning) return;
        soundFx.playChestOpen();
        onOpenTreasureChest(curCell);
      });
    }
  });

  const sceneMinimapBtn = root.querySelector("#btn-scene-minimap");
  if (sceneMinimapBtn && onOpenMap) {
    sceneMinimapBtn.addEventListener("click", () => {
      if (isStepTransitioning) return;
      soundFx.playClick();
      onOpenMap();
    });
  }

  root.querySelector("#btn-open-map-panel").addEventListener("click", () => {
    if (isStepTransitioning) return;
    soundFx.playClick();
    onOpenMap();
  });

  root.querySelector("#btn-open-inv-panel").addEventListener("click", () => {
    if (isStepTransitioning) return;
    soundFx.playClick();
    onOpenInventory();
  });

  if (onOpenDeck) {
    root.querySelector("#btn-open-deck-panel").addEventListener("click", () => {
      if (isStepTransitioning) return;
      soundFx.playClick();
      onOpenDeck();
    });
  }

  activeDungeonKeyHandler = (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "m" || e.key === "M") {
      e.preventDefault();
      if (isStepTransitioning) return;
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
      const markerEl = root.querySelector(`.dng-passage-marker[data-move-dir="${dirKey}"]`);
      triggerDirectionalMove(dirKey, found.r, found.c, markerEl);
    }
  };
  window.addEventListener("keydown", activeDungeonKeyHandler);
}
