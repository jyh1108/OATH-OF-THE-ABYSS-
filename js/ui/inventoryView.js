import { getGridStats } from "../engine/gridInventory.js";

function renderGridItems(grid, zone, selected) {
  return grid.items
    .map((it) => {
      const isSel = selected && selected.zone === zone && selected.uid === it.uid;
      const cls = [
        "tetris-item",
        `kind-${it.kind}`,
        it.type ? `type-${it.type}` : "",
        it.safeAllowed ? "safe-ok" : "",
        isSel ? "selected" : ""
      ].join(" ");
      const style = `grid-column:${it.x + 1} / span ${it.w}; grid-row:${it.y + 1} / span ${it.h};`;
      return `
        <button class="${cls}" style="${style}" data-inv-zone="${zone}" data-inv-uid="${it.uid}" title="${it.name} (${it.w}×${it.h})">
          <span class="tetris-item-icon">${it.icon}</span>
          <span class="tetris-item-name">${it.name}</span>
        </button>
      `;
    })
    .join("");
}

export function renderInventoryPanel({ run }) {
  const bagStats = getGridStats(run.bagGrid);
  const safeStats = getGridStats(run.safeGrid);

  let selectedItem = null;
  if (run.selectedInv) {
    const grid = run.selectedInv.zone === "bag" ? run.bagGrid : run.safeGrid;
    selectedItem = grid.items.find((i) => i.uid === run.selectedInv.uid) || null;
  }

  return `
    <section class="panel">
      <div class="inv-section-head">
        <h2>🎒 테트리스 가방 (${bagStats.usedCells}/${bagStats.totalCells}칸)</h2>
        <span class="badge">무게 ${bagStats.totalWeight}/${run.maxWeight} · 짐 카드 ${run.burdenCards}장</span>
      </div>
      <p class="muted">아이템을 클릭해 사용·보관함 이동·버리기를 할 수 있습니다.</p>

      <div class="tetris-wrap">
        <div class="tetris-bg-grid bag-5x4">
          ${Array.from({ length: 20 }, () => '<div class="tetris-slot"></div>').join("")}
        </div>
        <div class="tetris-items-layer bag-5x4">
          ${renderGridItems(run.bagGrid, "bag", run.selectedInv)}
        </div>
      </div>

      ${
        selectedItem
          ? `
        <div class="inv-inspector">
          <div>
            <strong>${selectedItem.icon} ${selectedItem.name}</strong>
            <span class="badge">${selectedItem.w}×${selectedItem.h}칸 · 무게 ${selectedItem.weight} · ${selectedItem.value}G</span>
          </div>
          <p class="muted" style="margin-top:4px;">${selectedItem.desc}</p>
          <div class="inv-inspector-actions">
            ${
              selectedItem.type === "consumable"
                ? `<button class="btn-primary" data-inv-action="use">즉시 사용</button>`
                : ""
            }
            ${
              run.selectedInv.zone === "bag" && selectedItem.safeAllowed
                ? `<button class="btn-portal" data-inv-action="to-safe">안전 보관함 이동</button>`
                : ""
            }
            ${
              run.selectedInv.zone === "safe"
                ? `<button data-inv-action="to-bag">가방으로 꺼내기</button>`
                : ""
            }
            <button class="btn-danger" data-inv-action="drop">버리기</button>
          </div>
        </div>
      `
          : ""
      }

      <div class="inv-section-head" style="margin-top: 14px;">
        <h3>🔒 안전 보관함 (${safeStats.usedCells}/${safeStats.totalCells}칸)</h3>
        <span class="badge">사망 시 100% 보존</span>
      </div>
      <p class="muted">보석·열쇠·기름(주황 테두리)만 수납 가능 (무기·방어구 불가)</p>

      <div class="tetris-wrap" style="max-width: 224px;">
        <div class="tetris-bg-grid safe-2x2">
          ${Array.from({ length: 4 }, () => '<div class="tetris-slot"></div>').join("")}
        </div>
        <div class="tetris-items-layer safe-2x2">
          ${renderGridItems(run.safeGrid, "safe", run.selectedInv)}
        </div>
      </div>
    </section>
  `;
}
