import { renderMapPanel } from "./mapView.js";
import { getGridStats } from "../engine/gridInventory.js";

export function renderDungeon({ root, run, data, onMoveRoom, onOpenInventory, onOpenDeck }) {
  const bagStats = getGridStats(run.bagGrid);
  const safeStats = getGridStats(run.safeGrid);
  const darkWarn = run.torch <= 30;
  const ho = run.hideoutBonuses || {};
  const draftedCount = (run.draftedCardIds || []).length;
  const cls = data.classMap[run.classId] || data.classes[0];

  const hideoutActiveTags = [];
  if (ho.bonusHp > 0) hideoutActiveTags.push(`❤️체력+${ho.bonusHp}`);
  if (ho.bonusAttackDamage > 0) hideoutActiveTags.push(`⚔️공격+${ho.bonusAttackDamage}`);
  if (ho.bonusWeight > 0) hideoutActiveTags.push(`📦무게+${ho.bonusWeight}`);
  if (ho.firstTurnBonusDraw > 0) hideoutActiveTags.push(`🃏1턴드로우+${ho.firstTurnBonusDraw}`);
  if (ho.firstTurnBonusEnergy > 0) hideoutActiveTags.push(`⚡1턴행동력+${ho.firstTurnBonusEnergy}`);

  root.innerHTML = `
    <div class="dungeon-layout">
      ${renderMapPanel({ run, data })}

      <div class="dungeon-side-stack">
        <section class="panel">
          <h2>🎒 가방 · 🃏 ${cls.name} 덱</h2>
          <div class="inv-launch-box">
            <div>
              <div><strong>가방 ${bagStats.usedCells}/${bagStats.totalCells}칸</strong> · 무게 ${bagStats.totalWeight}/${run.maxWeight}</div>
              <div class="muted">
                안전함 ${safeStats.usedCells}/${safeStats.totalCells}칸 · 덱 ${run.deckIds.length}장 (전용 획득 +${draftedCount})
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button id="btn-open-deck-panel">🃏 덱 보기 (${run.deckIds.length})</button>
              <button id="btn-open-inv-panel" class="btn-primary">🎒 인벤토리</button>
            </div>
          </div>
          ${
            darkWarn
              ? '<p style="color:#ff8585;margin-top:10px;font-size:0.84rem;">⚠️ 횃불 30% 이하! 전투 중 적 행동 예고가 숨겨집니다.</p>'
              : '<p class="muted" style="margin-top:10px;">전투 승리 시 <strong>직업 전용 카드 3택 1</strong> 드래프트! ⛏️ 잔해에서 재료도 챙기세요.</p>'
          }
          <div class="map-legend">
            <span>🧭 현재</span>
            <span>🌀 탈출</span>
            <span>🩸 하강</span>
            <span>⚔️ 전투</span>
            <span>💀 강적</span>
            <span>⛏️ 잔해</span>
            <span>🧰 보물</span>
            <span>🔮 각인</span>
            <span>⚖️ 상인</span>
            <span>⚠️ 함정</span>
          </div>
        </section>

        <section class="panel">
          <h3>🔮 던전 각인 & 🏰 하이드아웃 효과</h3>
          <div class="deck-preview-list">
            ${
              run.inscriptions.length === 0
                ? '<span class="muted">활성 던전 각인 없음 (🔮 제단 탐색)</span>'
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
      onMoveRoom(Number(btn.dataset.moveR), Number(btn.dataset.moveC));
    });
  });

  root.querySelector("#btn-open-inv-panel").addEventListener("click", () => {
    onOpenInventory();
  });

  if (onOpenDeck) {
    root.querySelector("#btn-open-deck-panel").addEventListener("click", () => {
      onOpenDeck();
    });
  }
}
