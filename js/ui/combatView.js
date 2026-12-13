export function renderCombat({ root, combat, onPlayCard, onUseSkill, onEndTurn }) {
  const { player, enemy, run, data } = combat;
  const dist = combat.distance();
  const intent = combat.getCurrentEnemyIntent();
  const intentVisible = combat.isIntentVisible();
  const darkClass = run.torch <= 30 ? "dark-mode" : "";

  const intentText = intentVisible
    ? `${intent.name}: ⚔️${intent.damage}${intent.block ? ` 🛡️${intent.block}` : ""} (사거리 ${intent.minRange}~${intent.maxRange})`
    : "??? (어둠으로 행동 은폐)";

  root.innerHTML = `
    <section class="panel">
      <div class="combat-header">
        <div>
          <h2>⚔️ 5칸 횡스크롤 전투 — ${combat.turn}턴</h2>
          <span class="muted">현재 적과의 거리: <strong style="color:var(--accent-torch);">${dist}칸</strong></span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="stat-pill">⚡ 행동력: <strong>${combat.energy} / ${combat.maxEnergy}</strong></span>
          <span class="stat-pill">🃏 덱: ${combat.deck.drawPile.length} | 버림: ${combat.deck.discardPile.length}</span>
        </div>
      </div>

      <div class="arena-5tiles ${darkClass}">
        ${[0, 1, 2, 3, 4]
          .map((tileIdx) => {
            const isPlayer = player.pos === tileIdx;
            const isEnemy = enemy.pos === tileIdx;
            return `
              <div class="tile-cell">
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
                    ${player.doubleNextAttack ? '<div class="badge" style="margin-top:4px;color:#ffd08a;">🔥 다음 공격 2배</div>' : ""}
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
                    <div class="intent-badge">${intentText}</div>
                  </div>
                `
                    : '<div class="muted" style="font-size:0.78rem;">빈 바닥</div>'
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
                  ${s.icon} ${s.name} ${cd > 0 ? `(쿨 ${cd})` : "(사용 가능)"}
                </button>
              `;
            })
            .join("")}
        </div>
        <button id="btn-end-turn" class="btn-primary">턴 종료 ⏭️</button>
      </div>

      <div class="hand-zone">
        ${combat.deck.hand
          .map((card) => {
            const check = combat.canPlayCard(card);
            const rangeText = card.minRange ? `사거리 ${card.minRange}~${card.maxRange}칸` : "거리 무관";
            return `
              <button class="game-card type-${card.type}" data-card-uid="${card.uid}" ${!check.ok ? "disabled" : ""} title="${check.ok ? card.desc : check.reason}">
                <div>
                  <div class="card-top">
                    <span class="card-cost">${card.cost}</span>
                    <span class="card-icon">${card.icon}</span>
                  </div>
                  <div class="card-title">${card.name}</div>
                  <div class="card-range">${rangeText}</div>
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

  root.querySelectorAll("[data-card-uid]").forEach((btn) => {
    btn.addEventListener("click", () => onPlayCard(Number(btn.dataset.cardUid)));
  });

  root.querySelectorAll("[data-skill]").forEach((btn) => {
    btn.addEventListener("click", () => onUseSkill(btn.dataset.skill));
  });

  root.querySelector("#btn-end-turn").addEventListener("click", () => onEndTurn());
}
