import { renderMapPanel } from "./mapView.js";
import { getGridStats } from "../engine/gridInventory.js";

export function renderDungeon({ root, run, data, onMoveRoom, onOpenInventory }) {
  const bagStats = getGridStats(run.bagGrid);
  const safeStats = getGridStats(run.safeGrid);
  const darkWarn = run.torch <= 30;
  const ho = run.hideoutBonuses || {};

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
          <h2>🎒 가방 & 안전 보관함</h2>
          <div class="inv-launch-box">
            <div>
              <div><strong>가방 ${bagStats.usedCells}/${bagStats.totalCells}칸</strong> · 무게 ${bagStats.totalWeight}/${run.maxWeight}</div>
              <div class="muted">
                안전 보관함 ${safeStats.usedCells}/${safeStats.totalCells}칸 · 무게 방해 카드 ${run.burdenCards}장
              </div>
            </div>
            <button id="btn-open-inv-panel" class="btn-primary">🎒 인벤토리 열기</button>
          </div>
          ${
            darkWarn
              ? '<p style="color:#ff8585;margin-top:10px;font-size:0.84rem;">⚠️ 횃불 30% 이하! 전투 중 적 행동 예고가 숨겨집니다.</p>'
              : '<p class="muted" style="margin-top:10px;">⛏️ 잔해와 전투에서 재료를 파밍하고, 🌀 포털로 탈출해 하이드아웃을 증축하세요.</p>'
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
}
