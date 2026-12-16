import { RARITY_META } from "../engine/cardRewards.js";
import { getGridStats } from "../engine/gridInventory.js";
import {
  renderCardArtSvg,
  renderCardRarityGemSvg,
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

const STACK_BADGES = ["①", "②", "③"];

function renderIntentOverhead(intent, enemy, visible, stackIdx = -1) {
  const badgeHtml =
    stackIdx >= 0
      ? `<span class="stack-num-badge idx-${stackIdx}">${STACK_BADGES[stackIdx] || stackIdx + 1}</span>`
      : "";

  if (!visible) {
    return `
      <div class="intent-overhead obscured ${stackIdx >= 0 ? "is-compact-intent" : ""}" title="횃불 30% 이하로 적 의도가 숨겨졌습니다">
        ${badgeHtml}
        <span class="intent-icon">👁️‍🗨️</span>
        <div class="intent-vals">
          <strong>???</strong>
          <span class="intent-sub">은폐</span>
        </div>
      </div>
    `;
  }

  const dmg = enemy.weak > 0 ? Math.max(1, Math.floor(intent.damage * 0.75)) : intent.damage;
  const hasBlock = Boolean(intent.block && intent.block > 0);
  const rangeStr = `${intent.minRange}~${intent.maxRange}칸`;

  return `
    <div class="intent-overhead ${stackIdx >= 0 ? "is-compact-intent" : ""}" title="${enemy.name} · ${intent.name} (사거리 ${rangeStr})">
      ${badgeHtml}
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

export function renderCombat({
  root,
  combat,
  profile = null,
  onPlayCard,
  onUseSkill,
  onSelectTarget,
  onFlee,
  onEndTurn,
  onSmokeEscape
}) {
  detachCardInteraction();
  root.classList.add("hub-fit", "combat-fit");

  if (lastRenderedCombat !== combat) {
    lastRenderedCombat = combat;
    prevHandUids = new Set();
    lastPlayedFxSeq = 0;
    logDrawerOpen = false;
  }

  const { player, run, data } = combat;
  const livingEnemies = combat.getLivingEnemies();
  const primaryTarget = combat.getTargetEnemy();
  const isMultiEnemy = livingEnemies.length > 1;
  const floorDef = data.floors[run.floor - 1] || data.floors[0];
  const roomPos = run.map && run.map.playerPos ? run.map.playerPos : { r: 0, c: 0 };
  const roomCell =
    run.map && run.map.grid && run.map.grid[roomPos.r] && run.map.grid[roomPos.r][roomPos.c]
      ? run.map.grid[roomPos.r][roomPos.c]
      : null;
  const currentRoomInfo = {
    r: roomPos.r,
    c: roomPos.c,
    type: (roomCell && roomCell.type) || "combat"
  };
  const bagStats = getGridStats(run.bagGrid);
  const dist = primaryTarget ? combat.distance(primaryTarget) : 1;
  const maxEnemySwift = combat.getMaxEnemySwift();
  const intentVisible = combat.isIntentVisible();
  const darkWarn = run.torch <= 30;
  const currentUids = new Set(combat.deck.hand.map((c) => c.uid));

  let fx = null;
  if (combat.lastFx && combat.lastFx.seq > lastPlayedFxSeq) {
    fx = combat.lastFx;
    lastPlayedFxSeq = fx.seq;
  }

  const playerFacesLeft = primaryTarget ? player.pos > primaryTarget.pos : false;
  const pHpPct = Math.max(0, Math.min(100, Math.round((player.hp / Math.max(1, player.maxHp)) * 100)));

  const fleeChance = combat.getFleeChance();
  const canTryFlee = combat.canFlee && !combat.fleeAttempted && combat.status === "ongoing";

  const hand = combat.deck.hand;
  const midIdx = (hand.length - 1) / 2;
  const latestLog =
    combat.logs[0] ||
    (isMultiEnemy
      ? `적 ${livingEnemies.length}마리 교전! 공격할 적을 클릭하거나 화살표로 직접 조준하세요`
      : `전투 개시! 카드를 꾹 눌러 확대 · 위로 드래그하여 사용`);

  root.innerHTML = `
    <div class="combat-viewport fullbleed-combat ${darkWarn ? "dark-mode" : ""} ${livingEnemies.length >= 3 ? "multi-pack-3" : isMultiEnemy ? "multi-pack-2" : ""}">
      <!-- 풀블리드 다크 판타지 지하 아레나 배경 (하단 카드 손패 뒤까지 100% 확장) -->
      ${renderCombatArenaBg(run.floor, run.torch, data, currentRoomInfo)}

      <div class="combat-arena-layer">

        <div id="cb-drop-zone" class="cb-drop-zone hidden" aria-hidden="true"></div>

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
              <span class="cb-turn-pill">
                ${combat.turn}턴 · 적 ${livingEnemies.length}마리 · 표적 ${dist}칸 · ⚡${player.swift} vs ${maxEnemySwift}
              </span>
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
              ${
                combat.canFlee
                  ? `
                  <button
                    id="btn-flee-combat"
                    class="cb-skill-btn btn-flee-combat ${canTryFlee ? "ready" : "used"}"
                    ${canTryFlee ? "" : "disabled"}
                    title="${
                      canTryFlee
                        ? `이전 방으로 후퇴 시도 (성공 확률 ${fleeChance}% · 전투당 1회 한정, 실패 시 적 턴 진행)`
                        : "이번 전투에서 이미 도망을 시도했습니다 (1회 한정)"
                    }"
                  >
                    <span class="cb-skill-ico">🏃</span>
                    <span class="cb-skill-name">${canTryFlee ? `도망 ${fleeChance}%` : "도망 불가"}</span>
                  </button>
                `
                  : ""
              }
            </div>
            <div class="cb-loot-mini hide-narrow">
              <span>💰 ${run.goldEarned}G</span>
              <span>🎒 ${bagStats.totalWeight}/${run.maxWeight}</span>
            </div>
          </div>
        </header>

        <div class="cb-log-drawer ${logDrawerOpen ? "" : "hidden"}" id="cb-log-drawer">
          <div class="cb-log-drawer-head">
            <strong>📜 전투 기록</strong>
            <button id="btn-close-clog" style="padding:2px 6px;font-size:0.68rem;">✕</button>
          </div>
          <div class="cb-log-drawer-body">
            ${combat.logs.map((line) => `<p>${line}</p>`).join("")}
          </div>
        </div>

        <div class="battle-stage-5slots stage-6slots" id="arena-5tiles">
          ${[0, 1, 2, 3, 4, 5]
            .map((tileIdx) => {
              const isPlayer = player.pos === tileIdx;
              const enemiesAtTile = livingEnemies.filter((e) => e.pos === tileIdx);
              const isStackedTile = enemiesAtTile.length >= 2;
              const isWall = tileIdx === 0 || tileIdx === 5;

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
              } else if (enemiesAtTile.length === 1) {
                const e = enemiesAtTile[0];
                const eIntent = combat.getEnemyIntent(e);
                const eFacesRight = e.pos < player.pos;
                const eHpPct = Math.max(0, Math.min(100, Math.round((e.hp / Math.max(1, e.maxHp)) * 100)));
                const eFx = (fx && fx.enemyFx && fx.enemyFx[e.uid]) || null;
                const lungeCls = eFx && eFx.lunge ? (eFacesRight ? "fx-lunge-right" : "fx-lunge-left") : "";
                const hitCls = eFx && eFx.hit ? "fx-hit-shake" : "";
                const isSelectedTarget = primaryTarget && primaryTarget.uid === e.uid;

                unitHtml = `
                  <div
                    class="stage-unit enemy-unit ${lungeCls} ${hitCls} ${isSelectedTarget && isMultiEnemy ? "is-target-selected" : ""}"
                    data-enemy-uid="${e.uid}"
                    data-enemy-tile="${tileIdx}"
                    title="${isMultiEnemy ? "클릭하여 주 표적 지정" : e.name}"
                  >
                    ${
                      isSelectedTarget && isMultiEnemy
                        ? `<span class="enemy-target-tag">🎯 표적</span>`
                        : ""
                    }
                    ${renderIntentOverhead(eIntent, e, intentVisible)}
                    ${
                      eFx && eFx.popup
                        ? `<div class="float-popup kind-dmg">${eFx.popup}</div>`
                        : ""
                    }
                    ${renderEnemyCombatArt(e.id, {
                      faceRight: eFacesRight,
                      isBoss: Boolean(e.isBoss),
                      data
                    })}
                    <div class="unit-foot-hud">
                      <div class="unit-hp-row">
                        <div class="metallic-hp-bar enemy">
                          <div class="metallic-hp-fill" style="width:${eHpPct}%;"></div>
                          <span class="metallic-hp-label">${e.name} · ${e.hp}/${e.maxHp}</span>
                        </div>
                        ${
                          e.block > 0
                            ? `<div class="armor-crest enemy-crest" title="적 방어도 ${e.block}"><span>🛡️</span><strong>${e.block}</strong></div>`
                            : ""
                        }
                      </div>
                      ${renderStatusIcons(e, false)}
                    </div>
                  </div>
                `;
              } else if (isStackedTile) {
                const spritesHtml = enemiesAtTile
                  .map((e, sIdx) => {
                    const eIntent = combat.getEnemyIntent(e);
                    const eFacesRight = e.pos < player.pos;
                    const eFx = (fx && fx.enemyFx && fx.enemyFx[e.uid]) || null;
                    const lungeCls = eFx && eFx.lunge ? (eFacesRight ? "fx-lunge-right" : "fx-lunge-left") : "";
                    const hitCls = eFx && eFx.hit ? "fx-hit-shake" : "";
                    const isSelectedTarget = primaryTarget && primaryTarget.uid === e.uid;

                    return `
                      <div class="cluster-slot-anchor cluster-pos-${sIdx} ${isSelectedTarget ? "is-front-target" : ""}">
                        <div
                          class="stage-unit enemy-unit in-cluster ${lungeCls} ${hitCls} ${isSelectedTarget ? "is-target-selected" : ""}"
                          data-enemy-uid="${e.uid}"
                          data-enemy-tile="${tileIdx}"
                          title="${e.name} (${e.hp}/${e.maxHp}) — 클릭하여 주 표적 지정"
                        >
                          ${
                            isSelectedTarget
                              ? `<span class="enemy-target-tag compact-tag">🎯</span>`
                              : ""
                          }
                          ${renderIntentOverhead(eIntent, e, intentVisible, sIdx)}
                          ${
                            eFx && eFx.popup
                              ? `<div class="float-popup kind-dmg">${eFx.popup}</div>`
                              : ""
                          }
                          ${renderEnemyCombatArt(e.id, {
                            faceRight: eFacesRight,
                            isBoss: Boolean(e.isBoss),
                            data
                          })}
                        </div>
                      </div>
                    `;
                  })
                  .join("");

                const hudsHtml = enemiesAtTile
                  .map((e, sIdx) => {
                    const eHpPct = Math.max(0, Math.min(100, Math.round((e.hp / Math.max(1, e.maxHp)) * 100)));
                    const isSelectedTarget = primaryTarget && primaryTarget.uid === e.uid;
                    const statusHtml = renderStatusIcons(e, false);
                    return `
                      <div
                        class="cluster-hud-row ${isSelectedTarget ? "is-target-selected" : ""}"
                        data-enemy-hud-uid="${e.uid}"
                        data-enemy-tile="${tileIdx}"
                        title="클릭하여 ${e.name} 표적 지정"
                      >
                        <span class="stack-num-badge idx-${sIdx}">${STACK_BADGES[sIdx] || sIdx + 1}</span>
                        <div class="metallic-hp-bar enemy compact-hp">
                          <div class="metallic-hp-fill" style="width:${eHpPct}%;"></div>
                          <span class="metallic-hp-label">${isSelectedTarget ? "🎯" : ""}${e.name} ${e.hp}/${e.maxHp}</span>
                        </div>
                        ${
                          e.block > 0
                            ? `<div class="armor-crest enemy-crest compact-crest" title="적 방어도 ${e.block}"><span>🛡️</span><strong>${e.block}</strong></div>`
                            : ""
                        }
                        ${statusHtml ? `<div class="cluster-inline-status">${statusHtml}</div>` : ""}
                      </div>
                    `;
                  })
                  .join("");

                unitHtml = `
                  <div class="tile-enemy-cluster cluster-size-${enemiesAtTile.length}">
                    <div class="tile-cluster-sprites">${spritesHtml}</div>
                    <div class="tile-cluster-huds">${hudsHtml}</div>
                  </div>
                `;
              }

              return `
                <div class="floor-slot ${isWall ? "edge-wall" : ""} ${isStackedTile ? "has-enemy-stack" : ""}" data-tile="${tileIdx}">
                  <div class="floor-rune-pad">
                    <span class="floor-pad-num">${tileIdx + 1}${isWall ? "·벽" : ""}${isStackedTile ? ` · ×${enemiesAtTile.length}` : ""}</span>
                  </div>
                  ${unitHtml}
                </div>
              `;
            })
            .join("")}
        </div>
      </div>

      <footer class="combat-bottom-deck">
        <div class="deck-wing left-wing">
          <div class="pile-badge draw-pile" title="뽑을 카드 더미 (${combat.deck.drawPile.length}장)">
            <svg class="pile-svg-icon" viewBox="0 0 40 50" aria-hidden="true">
              <rect x="6" y="4" width="30" height="42" rx="4" fill="#1b1526" stroke="#8a7248" stroke-width="1.6" />
              <rect x="3" y="7" width="30" height="40" rx="4" fill="#241c34" stroke="#d4af62" stroke-width="1.8" />
              <rect x="7" y="11" width="22" height="32" rx="2" fill="none" stroke="#9e7f48" stroke-width="1" stroke-dasharray="3 2" />
              <polygon points="18,17 24,27 18,37 12,27" fill="#38bdf8" opacity="0.45" stroke="#f3cf7a" stroke-width="1.2" />
              <circle cx="18" cy="27" r="2.6" fill="#fef08a" />
            </svg>
            <span class="pile-count-lbl">덱 ${combat.deck.drawPile.length}</span>
          </div>

          <div class="energy-orb-wrap ${combat.energy === 0 ? "empty" : ""}" title="현재 행동력 ${combat.energy}/${combat.maxEnergy}">
            <svg class="energy-flame-svg" viewBox="0 0 110 110" aria-hidden="true">
              <defs>
                <radialGradient id="ef_glow" cx="50%" cy="56%" r="50%">
                  <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.88" />
                  <stop offset="55%" stop-color="#0284c7" stop-opacity="0.48" />
                  <stop offset="100%" stop-color="#0284c7" stop-opacity="0" />
                </radialGradient>
                <linearGradient id="ef_flame" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stop-color="#0369a1" />
                  <stop offset="55%" stop-color="#38bdf8" />
                  <stop offset="100%" stop-color="#e0f2fe" />
                </linearGradient>
              </defs>
              <circle cx="55" cy="58" r="50" fill="url(#ef_glow)" />
              <!-- 조각된 푸른 영혼 불꽃 실루엣 -->
              <path d="M22 66 Q12 44 28 32 Q24 44 34 38 Q40 16 55 4 Q66 20 64 34 Q78 24 84 40 Q96 46 88 68 Q82 92 55 96 Q28 92 22 66 Z" fill="url(#ef_flame)" opacity="0.85" />
              <path d="M32 66 Q26 48 40 38 Q48 22 55 14 Q62 28 72 38 Q84 48 78 68 Q72 86 55 88 Q38 86 32 66 Z" fill="#bae6fd" opacity="0.55" />
            </svg>
            <div class="energy-orb ${combat.energy === 0 ? "empty" : ""}">
              <strong class="energy-orb-val">${combat.energy}/${combat.maxEnergy}</strong>
            </div>
          </div>
        </div>

        <div class="hand-fan-zone" id="hand-fan-zone">
          ${hand
            .map((card, i) => {
              const check = combat.canPlayCard(card);
              const rangeText = card.minRange ? `${card.minRange}~${card.maxRange}칸` : "전체";
              const rarity = card.rarity || "common";
              const rLabel = (RARITY_META[rarity] && RARITY_META[rarity].label) || "";
              const offset = i - midIdx;
              const maxOff = Math.max(1, midIdx);
              const norm = hand.length <= 1 ? 1 : offset / maxOff; // -1..+1
              const arcNorm = hand.length <= 1 ? 1 : norm * norm;  // 중앙 0, 양끝 1
              const rotStep = hand.length >= 7 ? 3.5 : hand.length >= 6 ? 4.2 : 5.0;
              const rot = (hand.length <= 1 ? 0 : offset * rotStep).toFixed(1);
              const isFresh = !prevHandUids.has(card.uid);
              const baseZ = 10 + i;

              return `
                <button
                  type="button"
                  class="gothic-card type-${card.type} rarity-${rarity} ${isFresh ? "card-fresh" : ""} ${check.ok ? "" : "card-unplayable"}"
                  style="--fan-rot:${rot}deg; --fan-arc-norm:${arcNorm.toFixed(3)}; z-index:${baseZ};"
                  data-card-uid="${card.uid}"
                  data-base-z="${baseZ}"
                  aria-disabled="${check.ok ? "false" : "true"}"
                >
                  <span class="card-gem-cost">${card.cost}</span>
                  ${renderCardRarityGemSvg(rarity)}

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
          <button id="btn-end-turn" class="btn-end-turn-gothic">
            <span class="end-turn-main">턴 종료</span>
          </button>
          <div class="pile-badge discard-pile" title="버린 카드 더미 (${combat.deck.discardPile.length}장)">
            <svg class="pile-svg-icon" viewBox="0 0 44 42" aria-hidden="true">
              <rect x="5" y="14" width="34" height="22" rx="3" fill="#3a2515" stroke="#c89d54" stroke-width="1.8" />
              <path d="M4 16 Q22 5 40 16 Z" fill="#52341c" stroke="#e3b96c" stroke-width="1.8" />
              <line x1="15" y1="15" x2="15" y2="35" stroke="#c89d54" stroke-width="1.6" />
              <line x1="29" y1="15" x2="29" y2="35" stroke="#c89d54" stroke-width="1.6" />
              <rect x="19" y="18" width="6" height="7" rx="1.5" fill="#f3cf7a" stroke="#451a03" stroke-width="1" />
            </svg>
            <span class="pile-count-lbl">버림 ${combat.deck.discardPile.length}</span>
          </div>
        </div>
      </footer>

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

  const applyCardPreview = (card, targetUid = null) => {
    clearHighlights();
    if (!card) return;
    const prev = combat.getCardPreview(card, targetUid);
    const enemyPositions = new Set(combat.getLivingEnemies().map((e) => e.pos));
    prev.rangeTiles.forEach((t) => {
      const el = root.querySelector(`[data-tile="${t}"]`);
      if (el) el.classList.add(enemyPositions.has(t) ? "preview-hit" : "preview-range");
    });
    if (prev.moveTile !== null) {
      const el = root.querySelector(`[data-tile="${prev.moveTile}"]`);
      if (el) el.classList.add("preview-move");
    }
  };

  mountModularCanvases(root);
  bindHeroLayerLoaders(root);

  bindCombatCardInteractions({
    root,
    combat,
    onPlayCard,
    onSelectTarget,
    applyCardPreview,
    clearHighlights
  });

  root.querySelectorAll("[data-skill]").forEach((btn) => {
    btn.addEventListener("click", () => onUseSkill(btn.dataset.skill));
  });

  const smokeBtn = root.querySelector("#btn-smoke-escape");
  if (smokeBtn && onSmokeEscape) smokeBtn.addEventListener("click", () => onSmokeEscape());

  const fleeBtn = root.querySelector("#btn-flee-combat");
  if (fleeBtn && onFlee) {
    fleeBtn.addEventListener("click", () => {
      if (!canTryFlee) return;
      onFlee();
    });
  }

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
