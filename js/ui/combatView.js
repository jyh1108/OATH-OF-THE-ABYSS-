import { RARITY_META } from "../engine/cardRewards.js";
import { getGridStats } from "../engine/gridInventory.js";
import { calcReductionPct } from "../engine/equipmentStats.js";
import {
  renderCardArtSvg,
  renderCombatArenaBg,
  renderHeroCombatArt,
  renderEnemyCombatArt
} from "./combatArt.js";
import {
  bindCombatCardInteractions,
  detachCardInteraction
} from "./cardInteraction.js";
import { bindHeroLayerLoaders } from "./heroLayerRenderer.js";
import { mountModularCanvases } from "./modularCharacterBridge.js";
import { soundFx } from "../soundFx.js";

let lastRenderedCombat = null;
let prevHandUids = new Set();
let lastPlayedFxSeq = 0;
let logDrawerOpen = false;

export function detachCombatListeners() {
  detachCardInteraction();
}

function renderIntentOverhead(intent, enemy, visible) {
  if (!visible) {
    return `
      <div class="intent-overhead obscured" title="횃불 30% 이하로 적 의도가 숨겨졌습니다">
        <span class="intent-icon">👁️‍🗨️</span>
        <div class="intent-vals">
          <strong>???</strong>
          <span class="intent-sub">어둠 은폐</span>
        </div>
      </div>
    `;
  }

  const dmg = enemy.weak > 0 ? Math.max(1, Math.floor(intent.damage * 0.75)) : intent.damage;
  const hasBlock = Boolean(intent.block && intent.block > 0);
  const rangeStr = `${intent.minRange}~${intent.maxRange}칸`;

  return `
    <div class="intent-overhead" title="${intent.name} (사거리 ${rangeStr})">
      ${
        hasBlock
          ? `
        <div class="intent-pill block">
          <span class="intent-ico">🛡️</span>
          <div class="intent-num-col">
            <strong>${intent.block}</strong>
            <span>방어</span>
          </div>
        </div>
        <span class="intent-slash">/</span>
      `
          : ""
      }
      <div class="intent-pill attack">
        <span class="intent-ico">${intent.damageKind === "magic" ? "🔮" : "⚔️"}</span>
        <div class="intent-num-col">
          <strong>${dmg}${enemy.weak > 0 ? "↓" : ""}</strong>
          <span>${intent.name}</span>
        </div>
      </div>
      <span class="intent-range-tag">${rangeStr}</span>
    </div>
  `;
}

function renderStatusIcons(unit, isPlayer) {
  const chips = [];
  if (isPlayer) {
    if (unit.strength > 0) chips.push(`<span class="c-st-chip strength" title="힘">💪${unit.strength}</span>`);
    if (unit.thorns > 0) chips.push(`<span class="c-st-chip thorns" title="가시 반격">🌵${unit.thorns}</span>`);
    if (unit.stealth > 0) chips.push(`<span class="c-st-chip stealth" title="은신">🌑${unit.stealth}</span>`);
    if (unit.runeCharge > 0) chips.push(`<span class="c-st-chip rune" title="룬 충전">🔮${unit.runeCharge}</span>`);
    if (unit.doubleNextAttack) chips.push(`<span class="c-st-chip buff" title="다음 공격 2배">🔥2x</span>`);
    if (unit.bonusNextAttack > 0) chips.push(`<span class="c-st-chip buff" title="다음 공격 추가 피해">⚡+${unit.bonusNextAttack}</span>`);
    if (unit.poisonCoat > 0) chips.push(`<span class="c-st-chip poison" title="공격 시 중독 부여">☠️+${unit.poisonCoat}</span>`);
    if (unit.nextTurnBlock > 0) chips.push(`<span class="c-st-chip next" title="다음 턴 방어도">🛡️+${unit.nextTurnBlock}</span>`);
    if (unit.nextTurnEnergy > 0) chips.push(`<span class="c-st-chip next" title="다음 턴 행동력">⚡+${unit.nextTurnEnergy}</span>`);
  } else {
    if (unit.poison > 0) chips.push(`<span class="c-st-chip poison" title="중독">☠️${unit.poison}</span>`);
    if (unit.burn > 0) chips.push(`<span class="c-st-chip burn" title="화상">🔥${unit.burn}</span>`);
    if (unit.mark > 0) chips.push(`<span class="c-st-chip mark" title="표식 (피해 1.5배)">🎯${unit.mark}</span>`);
    if (unit.weak > 0) chips.push(`<span class="c-st-chip weak" title="약화 (피해 -25%)">💢${unit.weak}</span>`);
  }
  return chips.length ? `<div class="unit-status-strip">${chips.join("")}</div>` : "";
}

export function renderCombat({ root, combat, profile = null, onPlayCard, onUseSkill, onEndTurn, onSmokeEscape }) {
  detachCardInteraction();
  root.classList.add("hub-fit");

  if (lastRenderedCombat !== combat) {
    lastRenderedCombat = combat;
    prevHandUids = new Set();
    lastPlayedFxSeq = 0;
    logDrawerOpen = false;
  }

  const { player, enemy, run, data } = combat;
  const floorDef = data.floors[run.floor - 1] || data.floors[0];
  const bagStats = getGridStats(run.bagGrid);
  const dist = combat.distance();
  const intent = combat.getCurrentEnemyIntent();
  const intentVisible = combat.isIntentVisible();
  const darkWarn = run.torch <= 30;
  const currentUids = new Set(combat.deck.hand.map((c) => c.uid));

  let fx = null;
  if (combat.lastFx && combat.lastFx.seq > lastPlayedFxSeq) {
    fx = combat.lastFx;
    lastPlayedFxSeq = fx.seq;
  }

  const playerFacesLeft = player.pos > enemy.pos;
  const enemyFacesRight = enemy.pos < player.pos;

  const pHpPct = Math.max(0, Math.min(100, Math.round((player.hp / Math.max(1, player.maxHp)) * 100)));
  const eHpPct = Math.max(0, Math.min(100, Math.round((enemy.hp / Math.max(1, enemy.maxHp)) * 100)));

  const hand = combat.deck.hand;
  const midIdx = (hand.length - 1) / 2;
  const latestLog = combat.logs[0] || `전투 개시! 카드를 꾹 눌러 확대 · 위로 드래그하여 사용`;

  root.innerHTML = `
    <div class="combat-viewport ${darkWarn ? "dark-mode" : ""}">
      <!-- 풀블리드 다크 판타지 지하 아레나 배경 -->
      <div class="combat-arena-layer">
        ${renderCombatArenaBg(run.floor, run.torch, data)}

        <!-- 비타겟 카드 드래그 시 점등되는 드롭 영역 테두리 -->
        <div id="cb-drop-zone" class="cb-drop-zone hidden" aria-hidden="true"></div>

        <!-- 상단 시네마틱 전투 HUD 바 -->
        <header class="cb-top-hud">
          <div class="cb-torch-box ${darkWarn ? "danger" : ""}" title="횃불 30% 이하 시 적 행동 예고 은폐">
            <div class="cb-flame-orb"><span>🔥</span></div>
            <div class="cb-torch-track">
              <div class="cb-torch-meta">
                <span>횃불</span>
                <strong>${run.torch}%</strong>
              </div>
              <div class="cb-bar-bg">
                <div class="cb-bar-fill torch" style="width:${run.torch}%;"></div>
              </div>
            </div>
          </div>

          <div class="cb-floor-plaque">
            <div class="cb-plaque-title">
              <span>${floorDef.name}</span>
              <span class="cb-turn-pill">${combat.turn}턴 · 거리 ${dist}칸 · ⚡${player.swift} vs ${enemy.swift}</span>
            </div>
            <div class="cb-ticker-row">
              <span class="cb-ticker-text">${latestLog}</span>
              <button id="btn-toggle-clog" class="cb-log-toggle" title="전투 기록 열기/닫기">📜</button>
            </div>
          </div>

          <div class="cb-right-hud">
            <div class="cb-skill-medallions">
              ${run.skills
                .map((sid) => {
                  const s = data.skillMap[sid];
                  const cd = combat.skillCooldowns[sid] || 0;
                  return `
                    <button class="cb-skill-btn ${cd === 0 ? "ready" : ""}" data-skill="${sid}" ${cd > 0 ? "disabled" : ""} title="${s.name}: ${s.desc}">
                      <span class="cb-skill-ico">${s.icon}</span>
                      <span class="cb-skill-name">${s.name}</span>
                      ${cd > 0 ? `<span class="cb-skill-cd">${cd}</span>` : ""}
                    </button>
                  `;
                })
                .join("")}
              ${
                combat.canSmokeEscape
                  ? `<button id="btn-smoke-escape" class="btn-portal cb-skill-btn ready">💨 연막 도주</button>`
                  : ""
              }
            </div>
            <div class="cb-loot-mini hide-narrow">
              <span>💰 ${run.goldEarned}G</span>
              <span>🎒 ${bagStats.totalWeight}/${run.maxWeight}</span>
            </div>
          </div>
        </header>

        <!-- 접이식 전투 기록 드로어 -->
        <div class="cb-log-drawer ${logDrawerOpen ? "" : "hidden"}" id="cb-log-drawer">
          <div class="cb-log-drawer-head">
            <strong>📜 전투 기록</strong>
            <button id="btn-close-clog" style="padding:2px 6px;font-size:0.68rem;">✕</button>
          </div>
          <div class="cb-log-drawer-body">
            ${combat.logs.map((line) => `<p>${line}</p>`).join("")}
          </div>
        </div>

        <!-- 5칸 횡스크롤 바닥 무대 -->
        <div class="battle-stage-5slots" id="arena-5tiles">
          ${[0, 1, 2, 3, 4]
            .map((tileIdx) => {
              const isPlayer = player.pos === tileIdx;
              const isEnemy = enemy.pos === tileIdx;
              const isWall = tileIdx === 0 || tileIdx === 4;

              let unitHtml = "";
              if (isPlayer) {
                const lungeCls = fx && fx.playerLunge ? (playerFacesLeft ? "fx-lunge-left" : "fx-lunge-right") : "";
                const hitCls = fx && fx.playerHit ? "fx-hit-shake" : "";
                unitHtml = `
                  <div class="stage-unit player-unit ${lungeCls} ${hitCls}">
                    ${
                      fx && fx.playerPopup
                        ? `<div class="float-popup kind-${fx.playerPopupKind || "dmg"}">${fx.playerPopup}</div>`
                        : ""
                    }
                    ${renderHeroCombatArt(run.classId, {
                      faceLeft: playerFacesLeft,
                      data,
                      profile
                    })}
                    <div class="unit-foot-hud">
                      <div class="unit-hp-row">
                        <div class="metallic-hp-bar player">
                          <div class="metallic-hp-fill" style="width:${pHpPct}%;"></div>
                          <span class="metallic-hp-label">${player.name} · ${player.hp}/${player.maxHp}</span>
                        </div>
                        ${
                          player.block > 0
                            ? `<div class="armor-crest" title="방어도 ${player.block}"><span>🛡️</span><strong>${player.block}</strong></div>`
                            : ""
                        }
                      </div>
                      ${renderStatusIcons(player, true)}
                    </div>
                  </div>
                `;
              } else if (isEnemy) {
                const lungeCls = fx && fx.enemyLunge ? (enemyFacesRight ? "fx-lunge-right" : "fx-lunge-left") : "";
                const hitCls = fx && fx.enemyHit ? "fx-hit-shake" : "";
                unitHtml = `
                  <div class="stage-unit enemy-unit ${lungeCls} ${hitCls}">
                    ${renderIntentOverhead(intent, enemy, intentVisible)}
                    ${
                      fx && fx.enemyPopup
                        ? `<div class="float-popup kind-dmg">${fx.enemyPopup}</div>`
                        : ""
                    }
                    ${renderEnemyCombatArt(enemy.id, {
                      faceRight: enemyFacesRight,
                      isBoss: Boolean(combat.enemyDef && combat.enemyDef.isBoss),
                      data
                    })}
                    <div class="unit-foot-hud">
                      <div class="unit-hp-row">
                        <div class="metallic-hp-bar enemy">
                          <div class="metallic-hp-fill" style="width:${eHpPct}%;"></div>
                          <span class="metallic-hp-label">${enemy.name} · ${enemy.hp}/${enemy.maxHp}</span>
                        </div>
                        ${
                          enemy.block > 0
                            ? `<div class="armor-crest enemy-crest" title="적 방어도 ${enemy.block}"><span>🛡️</span><strong>${enemy.block}</strong></div>`
                            : ""
                        }
                      </div>
                      ${renderStatusIcons(enemy, false)}
                    </div>
                  </div>
                `;
              }

              return `
                <div class="floor-slot ${isWall ? "edge-wall" : ""}" data-tile="${tileIdx}">
                  <div class="floor-rune-pad">
                    <span class="floor-pad-num">${tileIdx + 1}${isWall ? "·벽" : ""}</span>
                  </div>
                  ${unitHtml}
                </div>
              `;
            })
            .join("")}
        </div>
      </div>

      <!-- 하단 고딕 카드 트레이 -->
      <footer class="combat-bottom-deck">
        <div class="deck-wing left-wing">
          <div class="pile-badge draw-pile" title="뽑을 카드 더미">
            <div class="pile-card-icon">🃏</div>
            <span>덱 ${combat.deck.drawPile.length}</span>
          </div>
          <div class="energy-orb ${combat.energy === 0 ? "empty" : ""}" title="현재 행동력 ${combat.energy}/${combat.maxEnergy}">
            <div class="energy-orb-ring"></div>
            <strong class="energy-orb-val">${combat.energy}/${combat.maxEnergy}</strong>
            <span class="energy-orb-sub">행동력</span>
          </div>
        </div>

        <!-- 중앙: 부채꼴 다크 판타지 일러스트 손패 (꾹 눌러 확대 / 위로 드래그해 조준·사용) -->
        <div class="hand-fan-zone" id="hand-fan-zone">
          ${hand
            .map((card, i) => {
              const check = combat.canPlayCard(card);
              const rangeText = card.minRange ? `${card.minRange}~${card.maxRange}칸` : "전체";
              const rarity = card.rarity || "common";
              const rLabel = (RARITY_META[rarity] && RARITY_META[rarity].label) || "";
              const offset = i - midIdx;
              const rot = (offset * (hand.length > 6 ? 2.4 : 3.4)).toFixed(1);
              const liftY = (Math.abs(offset) * Math.abs(offset) * 2.2).toFixed(1);
              const isFresh = !prevHandUids.has(card.uid);
              const baseZ = 10 + i;

              return `
                <button
                  type="button"
                  class="gothic-card type-${card.type} rarity-${rarity} ${isFresh ? "card-fresh" : ""} ${check.ok ? "" : "card-unplayable"}"
                  style="--fan-rot:${rot}deg; --fan-y:${liftY}px; z-index:${baseZ};"
                  data-card-uid="${card.uid}"
                  data-base-z="${baseZ}"
                  aria-disabled="${check.ok ? "false" : "true"}"
                >
                  <span class="card-gem-cost">${card.cost}</span>
                  ${
                    rarity === "rare" || rarity === "uncommon"
                      ? `<span class="card-rarity-dot rarity-${rarity}">${rLabel}</span>`
                      : ""
                  }

                  <div class="card-art-frame">
                    ${renderCardArtSvg(card)}
                    <span class="card-range-pill">${card.damageKind === "magic" ? "🔮" : card.damage ? "⚔️" : ""}${rangeText}</span>
                  </div>

                  <div class="card-name-ribbon">${card.name}</div>

                  <div class="card-body-parchment">
                    <p>${card.desc}</p>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>

        <div class="deck-wing right-wing">
          <button id="btn-end-turn" class="btn-end-turn-gothic btn-shine">
            <span class="end-turn-main">턴 종료</span>
            <span class="end-turn-sub">END TURN</span>
          </button>
          <div class="pile-badge discard-pile" title="버린 카드 더미">
            <div class="pile-card-icon">🗂️</div>
            <span>버림 ${combat.deck.discardPile.length}</span>
          </div>
        </div>
      </footer>

      <!-- 슬더슬 스타일 타겟팅 화살표 · 조준 레티클 · 꾹 누르기 확대 카드 오버레이 -->
      <svg id="cb-target-arrow-svg" class="cb-target-arrow-svg" aria-hidden="true"></svg>
      <div id="cb-target-reticle" class="cb-target-reticle hidden" aria-hidden="true">
        <div class="reticle-ring outer"></div>
        <div class="reticle-ring inner"></div>
        <span class="reticle-cross"></span>
      </div>
      <div id="cb-card-zoom" class="cb-card-zoom hidden" aria-live="polite"></div>
      <div id="cb-drag-hint" class="cb-drag-hint hidden" aria-live="polite"></div>
    </div>
  `;

  const clearHighlights = () => {
    root.querySelectorAll(".floor-slot").forEach((el) => {
      el.classList.remove("preview-range", "preview-hit", "preview-move");
    });
  };

  const applyCardPreview = (card) => {
    clearHighlights();
    if (!card) return;
    const prev = combat.getCardPreview(card);
    prev.rangeTiles.forEach((t) => {
      const el = root.querySelector(`[data-tile="${t}"]`);
      if (el) el.classList.add(t === enemy.pos ? "preview-hit" : "preview-range");
    });
    if (prev.moveTile !== null) {
      const el = root.querySelector(`[data-tile="${prev.moveTile}"]`);
      if (el) el.classList.add("preview-move");
    }
  };

  // 장비 레이어 PNG 일괄 로드 검증 및 폴백 바인딩
  mountModularCanvases(root);
  bindHeroLayerLoaders(root);

  // 슬더슬 스타일 롱프레스 확대 + 드래그 화살표 바인딩
  bindCombatCardInteractions({
    root,
    combat,
    onPlayCard,
    applyCardPreview,
    clearHighlights
  });

  root.querySelectorAll("[data-skill]").forEach((btn) => {
    btn.addEventListener("click", () => onUseSkill(btn.dataset.skill));
  });

  const smokeBtn = root.querySelector("#btn-smoke-escape");
  if (smokeBtn) smokeBtn.addEventListener("click", () => onSmokeEscape());

  root.querySelector("#btn-end-turn").addEventListener("click", () => {
    soundFx.playClick();
    onEndTurn();
  });

  const toggleLogBtn = root.querySelector("#btn-toggle-clog");
  const closeLogBtn = root.querySelector("#btn-close-clog");
  const logDrawer = root.querySelector("#cb-log-drawer");
  if (toggleLogBtn && logDrawer) {
    toggleLogBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      soundFx.playClick();
      logDrawerOpen = !logDrawerOpen;
      logDrawer.classList.toggle("hidden", !logDrawerOpen);
    });
  }
  if (closeLogBtn && logDrawer) {
    closeLogBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      soundFx.playClick();
      logDrawerOpen = false;
      logDrawer.classList.add("hidden");
    });
  }

  prevHandUids = currentUids;
}
