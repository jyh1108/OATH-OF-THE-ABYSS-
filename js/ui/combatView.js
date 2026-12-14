import { RARITY_META } from "../engine/cardRewards.js";

let lastRenderedCombat = null;
let prevHandUids = new Set();

export function renderCombat({ root, combat, onPlayCard, onUseSkill, onEndTurn, onSmokeEscape }) {
  if (lastRenderedCombat !== combat) {
    lastRenderedCombat = combat;
    prevHandUids = new Set();
  }
  const currentUids = new Set(combat.deck.hand.map((c) => c.uid));
  const { player, enemy, run, data } = combat;
  const dist = combat.distance();
  const intent = combat.getCurrentEnemyIntent();
  const intentVisible = combat.isIntentVisible();
  const darkClass = run.torch <= 30 ? "dark-mode" : "";

  const displayEnemyDmg =
    enemy.weak > 0 ? Math.max(1, Math.floor(intent.damage * 0.75)) : intent.damage;
  const intentText = intentVisible
    ? `${intent.name}: ⚔️${displayEnemyDmg}${enemy.weak > 0 ? "↓" : ""}${intent.block ? ` 🛡️${intent.block}` : ""} (사거리 ${intent.minRange}~${intent.maxRange})`
    : "??? (어둠으로 은폐)";

  root.innerHTML = `
    <section class="panel">
      <div class="combat-header">
        <div>
          <h2>⚔️ 5칸 횡스크롤 전투 — ${combat.turn}턴</h2>
          <span class="muted">적과의 거리: <strong style="color:var(--accent-torch);">${dist}칸</strong> · 카드에 커서를 올리면 사거리/이동 칸 표시</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="stat-pill">⚡ 행동력: <strong>${combat.energy}/${combat.maxEnergy}</strong></span>
          <span class="stat-pill">🃏 덱 ${combat.deck.drawPile.length} | 버림 ${combat.deck.discardPile.length}</span>
        </div>
      </div>

      <div class="arena-5tiles ${darkClass}" id="arena-5tiles">
        ${[0, 1, 2, 3, 4]
          .map((tileIdx) => {
            const isPlayer = player.pos === tileIdx;
            const isEnemy = enemy.pos === tileIdx;
            return `
              <div class="tile-cell" data-tile="${tileIdx}">
                <span class="tile-index">${tileIdx + 1}번 칸</span>
                ${
                  isPlayer
                    ? `
                  <div class="unit-token player">
                    <div class="unit-avatar">${player.icon}</div>
                    <div class="unit-name">${player.name}</div>
                    <div class="hp-bar-wrap">
                      <div class="hp-bar-fill" style="width:${(player.hp / player.maxHp) * 100}%"></div>
                    </div>
                    <div class="unit-stats">❤️ ${player.hp}/${player.maxHp} · 🛡️ ${player.block}</div>
                    <div class="status-row">
                      ${player.strength > 0 ? `<span class="status-chip strength">💪 힘+${player.strength}</span>` : ""}
                      ${player.thorns > 0 ? `<span class="status-chip thorns">🌵 가시 ${player.thorns}</span>` : ""}
                      ${player.stealth > 0 ? `<span class="status-chip stealth">🌑 은신 ${player.stealth}</span>` : ""}
                      ${player.runeCharge > 0 ? `<span class="status-chip rune">🔮 룬 ${player.runeCharge}</span>` : ""}
                      ${player.doubleNextAttack ? `<span class="status-chip buff">🔥 2배</span>` : ""}
                      ${player.bonusNextAttack > 0 ? `<span class="status-chip buff">⚡ +${player.bonusNextAttack}</span>` : ""}
                      ${player.poisonCoat > 0 ? `<span class="status-chip poison">☠️ 독+${player.poisonCoat}</span>` : ""}
                      ${player.nextTurnBlock > 0 ? `<span class="status-chip next">🛡️ 다음+${player.nextTurnBlock}</span>` : ""}
                      ${player.nextTurnEnergy > 0 ? `<span class="status-chip next">⚡ 다음+${player.nextTurnEnergy}</span>` : ""}
                    </div>
                  </div>
                `
                    : isEnemy
                    ? `
                  <div class="unit-token enemy">
                    <div class="unit-avatar">${enemy.icon}</div>
                    <div class="unit-name">${enemy.name}</div>
                    <div class="hp-bar-wrap">
                      <div class="hp-bar-fill" style="width:${(enemy.hp / enemy.maxHp) * 100}%"></div>
                    </div>
                    <div class="unit-stats">❤️ ${enemy.hp}/${enemy.maxHp} · 🛡️ ${enemy.block}</div>
                    <div class="status-row">
                      ${enemy.poison > 0 ? `<span class="status-chip poison">☠️ 중독 ${enemy.poison}</span>` : ""}
                      ${enemy.burn > 0 ? `<span class="status-chip burn">🔥 화상 ${enemy.burn}</span>` : ""}
                      ${enemy.mark > 0 ? `<span class="status-chip mark">🎯 표식 ${enemy.mark}</span>` : ""}
                      ${enemy.weak > 0 ? `<span class="status-chip weak">💢 약화 ${enemy.weak}</span>` : ""}
                    </div>
                    <div class="intent-badge">${intentText}</div>
                  </div>
                `
                    : '<div class="muted" style="font-size:0.75rem;">빈 바닥</div>'
                }
                <span class="tile-index">${tileIdx === 0 || tileIdx === 4 ? "벽" : ""}</span>
              </div>
            `;
          })
          .join("")}
      </div>

      <div class="combat-controls">
        <div class="skill-bar">
          ${run.skills
            .map((sid) => {
              const s = data.skillMap[sid];
              const cd = combat.skillCooldowns[sid] || 0;
              return `
                <button data-skill="${sid}" ${cd > 0 ? "disabled" : ""} title="${s.desc}">
                  ${s.icon} ${s.name} ${cd > 0 ? `(쿨 ${cd})` : ""}
                </button>
              `;
            })
            .join("")}
        </div>
        <div style="display:flex;gap:8px;">
          ${combat.canSmokeEscape ? `<button id="btn-smoke-escape" class="btn-portal">💨 연막 도주</button>` : ""}
          <button id="btn-end-turn" class="btn-primary">턴 종료 ⏭️</button>
        </div>
      </div>

      <div class="hand-zone">
        ${combat.deck.hand
          .map((card) => {
            const check = combat.canPlayCard(card);
            const rangeText = card.minRange ? `사거리 ${card.minRange}~${card.maxRange}칸` : "거리 무관";
            const rarity = card.rarity || "common";
            const rLabel = (RARITY_META[rarity] && RARITY_META[rarity].label) || "";
            return `
              <button class="game-card type-${card.type} card-rarity-${rarity} ${!prevHandUids.has(card.uid) ? "card-fresh" : ""}" data-card-uid="${card.uid}" ${!check.ok ? "disabled" : ""} title="${check.ok ? card.desc : check.reason}">
                <div>
                  <div class="card-top">
                    <span class="card-cost">${card.cost}</span>
                    ${rarity === "rare" || rarity === "uncommon" ? `<span class="draft-rarity-pill rarity-${rarity}" style="font-size:0.58rem;padding:1px 5px;">${rLabel}</span>` : ""}
                    <span class="card-icon">${card.icon}</span>
                  </div>
                  <div class="card-title">${card.name}</div>
                  <div class="card-range">${rangeText}${card.exhaust ? " · 소멸" : ""}</div>
                </div>
                <div class="card-desc">${card.desc}</div>
              </button>
            `;
          })
          .join("")}
      </div>

      <div class="combat-log">
        ${combat.logs.map((line) => `<p>${line}</p>`).join("")}
      </div>
    </section>
  `;

  const clearHighlights = () => {
    root.querySelectorAll(".tile-cell").forEach((el) => {
      el.classList.remove("preview-range", "preview-hit", "preview-move");
    });
  };

  root.querySelectorAll("[data-card-uid]").forEach((btn) => {
    const uid = Number(btn.dataset.cardUid);
    const card = combat.deck.hand.find((c) => c.uid === uid);

    btn.addEventListener("mouseenter", () => {
      if (!card) return;
      clearHighlights();
      const prev = combat.getCardPreview(card);
      prev.rangeTiles.forEach((t) => {
        const el = root.querySelector(`[data-tile="${t}"]`);
        if (el) el.classList.add(t === enemy.pos ? "preview-hit" : "preview-range");
      });
      if (prev.moveTile !== null) {
        const el = root.querySelector(`[data-tile="${prev.moveTile}"]`);
        if (el) el.classList.add("preview-move");
      }
    });
    btn.addEventListener("mouseleave", clearHighlights);
    btn.addEventListener("click", () => onPlayCard(uid));
  });

  root.querySelectorAll("[data-skill]").forEach((btn) => {
    btn.addEventListener("click", () => onUseSkill(btn.dataset.skill));
  });

  const smokeBtn = root.querySelector("#btn-smoke-escape");
  if (smokeBtn) smokeBtn.addEventListener("click", () => onSmokeEscape());

  prevHandUids = currentUids;
  root.querySelector("#btn-end-turn").addEventListener("click", () => onEndTurn());
}
