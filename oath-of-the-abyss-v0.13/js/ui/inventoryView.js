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

function renderInspectorHtml(run, readOnly) {
  let selectedItem = null;
  if (run.selectedInv) {
    const grid = run.selectedInv.zone === "bag" ? run.bagGrid : run.safeGrid;
    selectedItem = grid.items.find((i) => i.uid === run.selectedInv.uid) || null;
  }

  if (!selectedItem) {
    return `<div class="inv-inspector muted">아이템을 선택하면 상세 정보와 조작 버튼이 표시됩니다.</div>`;
  }

  return `
    <div class="inv-inspector">
      <div>
        <strong>${selectedItem.icon} ${selectedItem.name}</strong>
        <span class="badge">${selectedItem.kind === "material" ? "하이드아웃 재료 · " : ""}${selectedItem.w}×${selectedItem.h}칸 · ${selectedItem.value}G</span>
      </div>
      <p class="muted" style="margin-top:4px;">${selectedItem.desc}</p>
      ${
        !readOnly
          ? `
        <div class="inv-inspector-actions">
          ${
            selectedItem.type === "consumable"
              ? `<button class="btn-primary" data-inv-action="use">즉시 사용</button>`
              : ""
          }
          ${
            run.selectedInv.zone === "bag" && selectedItem.safeAllowed
              ? `<button class="btn-portal" data-inv-action="to-safe">보관함 이동</button>`
              : ""
          }
          ${
            run.selectedInv.zone === "safe"
              ? `<button data-inv-action="to-bag">가방으로</button>`
              : ""
          }
          <button class="btn-danger" data-inv-action="drop">버리기</button>
        </div>
      `
          : ""
      }
    </div>
  `;
}

export function renderInventoryOverlay({ root, run, isOpen, readOnly = false, onClose, onSelectInv, onInvAction }) {
  if (!isOpen || !run) {
    root.classList.add("hidden");
    root.innerHTML = "";
    return;
  }

  const bagStats = getGridStats(run.bagGrid);
  const safeStats = getGridStats(run.safeGrid);
  const structKey = [
    readOnly ? "ro" : "rw",
    run.bagGrid.items.map((i) => i.uid).join(","),
    run.safeGrid.items.map((i) => i.uid).join(","),
    run.burdenCards
  ].join("|");

  const bindInspectorActions = () => {
    root.querySelectorAll("[data-inv-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        onInvAction(btn.dataset.invAction);
      });
    });
  };

  // 이미 같은 아이템 구성으로 열려 있다면 선택 테두리와 인스펙터만 부분 패치 (0-깜빡임!)
  const existingBox = root.querySelector("#inv-modal-box");
  if (existingBox && existingBox.dataset.structKey === structKey) {
    root.querySelectorAll("[data-inv-uid]").forEach((btn) => {
      const isSel =
        run.selectedInv &&
        run.selectedInv.zone === btn.dataset.invZone &&
        run.selectedInv.uid === Number(btn.dataset.invUid);
      btn.classList.toggle("selected", Boolean(isSel));
    });
    const inspWrap = root.querySelector("#inv-inspector-slot");
    if (inspWrap) {
      inspWrap.innerHTML = renderInspectorHtml(run, readOnly);
      bindInspectorActions();
    }
    return;
  }

  root.classList.remove("hidden");
  root.innerHTML = `
    <div class="inv-modal-box" id="inv-modal-box" data-struct-key="${structKey}">
      <div class="inv-modal-header">
        <div>
          <h2 style="color:var(--accent-torch);margin:0;">🎒 탐험 인벤토리</h2>
          <span class="muted">
            ${readOnly ? "전투 중에는 확인만 가능합니다." : "아이템을 클릭해 사용 · 안전 보관함 이동 · 버리기를 할 수 있습니다."}
          </span>
        </div>
        <button id="btn-close-inv" class="btn-danger">✕ 닫기</button>
      </div>

      <div class="inv-modal-grid">
        <div>
          <div class="inv-section-head">
            <h3>테트리스 가방 (${bagStats.usedCells}/${bagStats.totalCells}칸)</h3>
            <span class="badge">무게 ${bagStats.totalWeight}/${run.maxWeight} · 짐 카드 ${run.burdenCards}장</span>
          </div>

          <div class="tetris-wrap">
            <div class="tetris-bg-grid bag-5x4">
              ${Array.from({ length: 20 }, () => '<div class="tetris-slot"></div>').join("")}
            </div>
            <div class="tetris-items-layer bag-5x4">
              ${renderGridItems(run.bagGrid, "bag", run.selectedInv)}
            </div>
          </div>
        </div>

        <div>
          <div class="inv-section-head">
            <h3>🔒 안전 보관함 (${safeStats.usedCells}/${safeStats.totalCells}칸)</h3>
            <span class="badge">사망 시 보존</span>
          </div>
          <p class="muted">보석·열쇠·기름·희귀 재료(주황 테두리) 수납 가능</p>

          <div class="tetris-wrap" style="max-width: 210px;">
            <div class="tetris-bg-grid safe-2x2">
              ${Array.from({ length: 4 }, () => '<div class="tetris-slot"></div>').join("")}
            </div>
            <div class="tetris-items-layer safe-2x2">
              ${renderGridItems(run.safeGrid, "safe", run.selectedInv)}
            </div>
          </div>

          <div id="inv-inspector-slot">
            ${renderInspectorHtml(run, readOnly)}
          </div>
        </div>
      </div>
    </div>
  `;

  root.onclick = (e) => {
    if (e.target === root) onClose();
  };

  root.querySelector("#btn-close-inv").addEventListener("click", () => onClose());

  root.querySelectorAll("[data-inv-uid]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onSelectInv(btn.dataset.invZone, Number(btn.dataset.invUid));
    });
  });

  bindInspectorActions();
}
