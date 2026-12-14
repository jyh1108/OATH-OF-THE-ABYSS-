import { renderMapPanel } from "./mapView.js";
import { renderInventoryPanel } from "./inventoryView.js";

export function renderDungeon({ root, run, data, onMoveRoom, onSelectInv, onInvAction }) {
  root.innerHTML = `
    <div class="dungeon-layout">
      ${renderMapPanel({ run, data })}
      ${renderInventoryPanel({ run })}
    </div>
  `;

  root.querySelectorAll("[data-move-r]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onMoveRoom(Number(btn.dataset.moveR), Number(btn.dataset.moveC));
    });
  });

  root.querySelectorAll("[data-inv-uid]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onSelectInv(btn.dataset.invZone, Number(btn.dataset.invUid));
    });
  });

  root.querySelectorAll("[data-inv-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onInvAction(btn.dataset.invAction);
    });
  });
}
