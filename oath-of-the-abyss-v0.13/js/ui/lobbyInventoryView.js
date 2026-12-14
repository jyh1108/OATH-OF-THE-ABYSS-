import { soundFx } from "../soundFx.js";
import { buildEquipmentDeckIds, calcBaseMaxHp, saveProfile } from "../state.js";

export function renderLobbyInventory({ root, profile, data, animateEnter = false, onBack, onProfileChange }) {
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const deckIds = buildEquipmentDeckIds(profile, data);
  const maxHp = calcBaseMaxHp(profile, data);

  const ownedSet = new Set([
    curClass.starter.weapon,
    curClass.starter.offhand,
    curClass.starter.armor,
    ...profile.stash,
    profile.equipped.weapon,
    profile.equipped.offhand,
    profile.equipped.armor
  ]);

  const ownedItems = data.items.filter((it) => ownedSet.has(it.id));
  const slotDefs = [
    { key: "weapon", label: "무기", icon: "⚔️" },
    { key: "offhand", label: "방패 / 보조무기", icon: "🛡️" },
    { key: "armor", label: "갑옷", icon: "🥋" }
  ];

  root.innerHTML = `
    <div class="lobby-sub-shell ${animateEnter ? "fx-enter" : ""}">
      <div class="sub-topbar">
        <div>
          <h2>🎒 은신처 인벤토리 · 장비 창고</h2>
          <span class="muted">장착한 장비가 던전 시작 덱을 결정합니다. (최대 체력 ${maxHp} · 덱 ${deckIds.length}장)</span>
        </div>
        <button id="btn-back-hub" class="btn-primary">← 로비로 돌아가기</button>
      </div>

      <div class="lobby-inv-grid">
        <section class="panel">
          <h3>🧍 현재 장착 장비 (${curClass.icon} ${curClass.name})</h3>
          <div class="equip-paperdoll">
            ${slotDefs
              .map((slot) => {
                const eq = data.itemMap[profile.equipped[slot.key]];
                return `
                  <div class="equip-slot-card">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <span class="badge">${slot.icon} ${slot.label}</span>
                      <span class="badge">${eq.w}×${eq.h} · 무게 ${eq.weight}</span>
                    </div>
                    <strong class="rarity-${eq.rarity}">${eq.name}</strong>
                    <span class="muted">${eq.desc}</span>
                  </div>
                `;
              })
              .join("")}
          </div>
        </section>

        <section class="panel">
          <h3>📦 보유 창고 (클릭해서 즉시 장착)</h3>
          <p class="muted">사망 시 장착 중인 유료 장비는 소실되며, 기본 장비는 무료로 복구됩니다.</p>
          <div class="stash-grid">
            ${ownedItems
              .map((it) => {
                const isEq = profile.equipped[it.slot] === it.id;
                const slotLabel = it.slot === "weapon" ? "무기" : it.slot === "offhand" ? "보조" : "갑옷";
                return `
                  <button class="stash-item-card ${isEq ? "equipped-now" : ""}" data-equip-id="${it.id}" ${isEq ? "disabled" : ""}>
                    <div>
                      <span class="badge">${slotLabel}</span>
                      ${it.freeBasic ? '<span class="badge">무료 기본</span>' : ""}
                    </div>
                    <strong class="rarity-${it.rarity}">${it.name}</strong>
                    <span class="muted" style="font-size:0.74rem;">${it.desc}</span>
                    <span style="font-size:0.75rem;color:var(--accent-torch);">
                      ${isEq ? "✔ 장착 중" : "클릭하여 장착"}
                    </span>
                  </button>
                `;
              })
              .join("")}
          </div>
        </section>

        <section class="panel">
          <h3>🃏 현재 시작 덱 (${deckIds.length}장)</h3>
          <div class="deck-preview-list">
            ${deckIds
              .map((cid) => {
                const c = data.cardMap[cid];
                return `<span class="badge">${c.icon} ${c.name} (${c.cost})</span>`;
              })
              .join("")}
          </div>
        </section>
      </div>
    </div>
  `;

  root.querySelector("#btn-back-hub").addEventListener("click", onBack);

  root.querySelectorAll("[data-equip-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextItem = data.itemMap[btn.dataset.equipId];
      if (!nextItem) return;
      const slot = nextItem.slot;
      const prevId = profile.equipped[slot];
      if (prevId && !data.itemMap[prevId].freeBasic) {
        profile.stash.push(prevId);
      }
      const idx = profile.stash.indexOf(nextItem.id);
      if (idx !== -1) profile.stash.splice(idx, 1);
      profile.equipped[slot] = nextItem.id;
      soundFx.playSteel();
      saveProfile(profile);
      onProfileChange();
    });
  });
}
