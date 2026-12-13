import { calcBagWeight, updateBurdenCards } from "../engine/dungeon.js";

export function renderDungeon({ root, run, data, onSelectRoom, onUseBagItem, onMoveToSafe }) {
  const floorDef = data.floors[run.floor - 1];
  const weight = calcBagWeight(run);
  const darkWarn = run.torch <= 30;

  root.innerHTML = `
    <div class="dungeon-layout">
      <section class="panel">
        <h2>🗺️ ${floorDef.name} — 구역 ${run.roomStep} / ${run.maxRoomsPerFloor}</h2>
        <p class="muted">
          방 이동 시 횃불이 감소합니다. ${
            darkWarn
              ? '<strong style="color:#ff8585;">⚠️ 횃불 30% 이하! 전투 중 적 행동 예고가 숨겨집니다.</strong>'
              : "어둠에 빠지기 전에 탈출하거나 심층을 공략하세요."
          }
        </p>

        <div class="room-grid">
          ${run.roomChoices
            .map(
              (room, idx) => `
              <button class="room-card ${room.type}" data-room-idx="${idx}">
                <span class="room-icon">${room.icon}</span>
                <strong>${room.title}</strong>
                <span class="muted">${room.desc}</span>
              </button>
            `
            )
            .join("")}
        </div>

        <h3 style="margin-top: 18px;">🔮 현재 활성화된 던전 각인 (탐험 종료 시 초기화)</h3>
        <div class="deck-preview-list">
          ${
            run.inscriptions.length === 0
              ? '<span class="muted">아직 각인이 없습니다. 각인 제단을 찾아보세요.</span>'
              : run.inscriptions
                  .map((id) => `<span class="badge">✨ ${data.inscriptionMap[id].name}</span>`)
                  .join("")
          }
        </div>
      </section>

      <section class="panel">
        <h2>🎒 탐험 가방 (무게 ${weight} / ${run.maxWeight})</h2>
        <p class="muted">
          무게 초과 시 덱에 <strong>무거운 짐</strong> 카드가 섞입니다. (현재 방해 카드: ${run.burdenCards}장)
        </p>
        <div class="bag-list">
          ${
            run.bag.length === 0
              ? '<p class="muted">가방이 비어 있습니다.</p>'
              : run.bag
                  .map(
                    (it, idx) => `
                  <div class="bag-item">
                    <span>${it.icon} <strong>${it.name}</strong> (무게 ${it.weight} · ${it.value}G)</span>
                    <div style="display:flex;gap:4px;">
                      ${
                        it.type === "consumable"
                          ? `<button data-use="${idx}" style="padding:4px 8px;font-size:0.75rem;">사용</button>`
                          : ""
                      }
                      ${
                        it.safeAllowed && run.safePouch.length < run.safeCapacity
                          ? `<button data-safe="${idx}" style="padding:4px 8px;font-size:0.75rem;">보관함</button>`
                          : ""
                      }
                    </div>
                  </div>
                `
                  )
                  .join("")
          }
        </div>

        <h3 style="margin-top: 16px;">🔒 안전 보관함 (${run.safePouch.length} / ${run.safeCapacity})</h3>
        <p class="muted">사망해도 100% 보존됩니다. (보석·열쇠·기름만 수납 가능)</p>
        <div class="bag-list">
          ${
            run.safePouch.length === 0
              ? '<p class="muted">보관함이 비어 있습니다.</p>'
              : run.safePouch
                  .map(
                    (it) => `
                  <div class="bag-item">
                    <span>${it.icon} <strong>${it.name}</strong> (${it.value}G)</span>
                    <span class="badge">보존됨</span>
                  </div>
                `
                  )
                  .join("")
          }
        </div>
      </section>
    </div>
  `;

  root.querySelectorAll("[data-room-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onSelectRoom(run.roomChoices[Number(btn.dataset.roomIdx)]);
    });
  });

  root.querySelectorAll("[data-use]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onUseBagItem(Number(btn.dataset.use));
    });
  });

  root.querySelectorAll("[data-safe]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onMoveToSafe(Number(btn.dataset.safe));
      updateBurdenCards(run);
    });
  });
}
