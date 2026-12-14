import { renderMapPanel } from "./mapView.js";
import { getGridStats } from "../engine/gridInventory.js";

export function renderDungeon({ root, run, data, onMoveRoom, onOpenInventory }) {
  const bagStats = getGridStats(run.bagGrid);
  const safeStats = getGridStats(run.safeGrid);
  const darkWarn = run.torch <= 30;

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
              : '<p class="muted" style="margin-top:10px;">파란 포털(🌀)로 탈출하거나, 붉은 계단(🩸)으로 심층에 도전하세요.</p>'
          }
          <div class="map-legend">
            <span>🧭 현재</span>
            <span>🌀 탈출</span>
            <span>🩸 하강</span>
            <span>⚔️ 전투</span>
            <span>💀 강적</span>
            <span>🔮 각인</span>
            <span>⚖️ 상인</span>
            <span>⚠️ 함정</span>
          </div>
        </section>

        <section class="panel">
          <h3>🔮 활성화된 던전 각인 (판 종료 시 초기화)</h3>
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
