import {
  buildEquipmentDeckIds,
  calcBaseMaxHp,
  saveProfile,
  resetProfile,
  switchClass
} from "../state.js";

export function renderLobby({ root, profile, data, onStartRun, onProfileChange }) {
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const deckIds = buildEquipmentDeckIds(profile, data);
  const maxHp = calcBaseMaxHp(profile, data);

  const ownedIds = new Set([
    curClass.starter.weapon,
    curClass.starter.offhand,
    curClass.starter.armor,
    ...profile.stash,
    profile.equipped.weapon,
    profile.equipped.offhand,
    profile.equipped.armor
  ]);

  const classSkills = data.skills.filter((s) => s.classId === curClass.id);
  const slotDefs = [
    { key: "weapon", label: "무기" },
    { key: "offhand", label: "방패 / 보조무기" },
    { key: "armor", label: "갑옷" }
  ];

  root.innerHTML = `
    <div class="lobby-grid">
      <section class="panel">
        <h2>🎭 직업 선택</h2>
        <div class="class-grid">
          ${data.classes
            .map(
              (c) => `
              <button class="choice-btn ${c.id === curClass.id ? "selected" : ""}" data-class="${c.id}">
                <strong>${c.icon} ${c.name}</strong>
                <span class="badge">${c.role}</span>
                <span class="muted">${c.desc}</span>
              </button>
            `
            )
            .join("")}
        </div>

        <h2>⚔️ 은신처 — 장비 장착 (= 시작 덱 구성)</h2>
        ${slotDefs
          .map((slot) => {
            const current = data.itemMap[profile.equipped[slot.key]];
            const candidates = data.items.filter(
              (it) => it.slot === slot.key && ownedIds.has(it.id)
            );
            return `
              <div class="slot-row">
                <div>
                  <span class="badge">${slot.label}</span>
                  <strong class="rarity-${current.rarity}" style="margin-left:6px;">${current.name}</strong>
                  <div class="muted">${current.desc}</div>
                </div>
                <select data-slot="${slot.key}" style="background:#14121a;color:#eae3d7;border:1px solid #353044;padding:6px;border-radius:6px;">
                  ${candidates
                    .map(
                      (c) =>
                        `<option value="${c.id}" ${c.id === current.id ? "selected" : ""}>${c.name}</option>`
                    )
                    .join("")}
                </select>
              </div>
            `;
          })
          .join("")}

        <h3 style="margin-top:14px;">🃏 시작 덱 (${deckIds.length}장 · 최대 체력 ${maxHp})</h3>
        <div class="deck-preview-list">
          ${deckIds
            .map((cid) => {
              const c = data.cardMap[cid];
              return `<span class="badge">${c.icon} ${c.name} (${c.cost})</span>`;
            })
            .join("")}
        </div>

        <h3 style="margin-top:16px;">🏪 암시장 상점 (보유 골드: ${profile.gold}G)</h3>
        <div class="choice-grid">
          ${data.items
            .filter((i) => !i.freeBasic)
            .map((item) => {
              const hasIt = ownedIds.has(item.id);
              return `
                <button class="choice-btn" data-buy="${item.id}" ${hasIt || profile.gold < item.value ? "disabled" : ""}>
                  <strong class="rarity-${item.rarity}">${item.name}</strong>
                  <span class="badge">${item.w}×${item.h} 칸 · 무게 ${item.weight}</span>
                  <span class="muted">${item.desc}</span>
                  <span style="color:var(--accent-torch);font-size:0.82rem;">
                    ${hasIt ? "보유 중" : `${item.value}G 구매`}
                  </span>
                </button>
              `;
            })
            .join("")}
        </div>
      </section>

      <section class="panel">
        <h2>🔥 ${curClass.name} 출정 스킬 (${profile.selectedSkills.length} / 2)</h2>
        <div class="choice-grid">
          ${classSkills
            .map((s) => {
              const active = profile.selectedSkills.includes(s.id);
              return `
                <button class="choice-btn ${active ? "selected" : ""}" data-skill="${s.id}">
                  <strong>${s.icon} ${s.name}</strong>
                  <span class="muted">${s.desc}</span>
                </button>
              `;
            })
            .join("")}
        </div>

        <h2>✨ 출정 퍽 선택 (${profile.selectedPerks.length} / 3)</h2>
        <div class="choice-grid">
          ${data.lobbyPerks
            .map((p) => {
              const active = profile.selectedPerks.includes(p.id);
              return `
                <button class="choice-btn ${active ? "selected" : ""}" data-perk="${p.id}">
                  <strong>${p.name}</strong>
                  <span class="badge">${p.tag}</span>
                  <span class="muted">${p.desc}</span>
                </button>
              `;
            })
            .join("")}
        </div>

        <div style="margin-top: 16px; display: flex; flex-direction: column; gap: 10px;">
          <button id="btn-enter-dungeon" class="btn-primary" style="padding: 13px; font-size: 1rem;">
            🕯️ 저주받은 지하묘지 출정 (5×5 던전)
          </button>
          <button id="btn-reset-save" style="font-size:0.8rem;">세이브 초기화</button>
        </div>
      </section>
    </div>
  `;

  root.querySelectorAll("[data-class]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchClass(profile, btn.dataset.class, data);
      onProfileChange();
    });
  });

  root.querySelectorAll("select[data-slot]").forEach((sel) => {
    sel.addEventListener("change", (e) => {
      const slot = e.target.dataset.slot;
      const prevId = profile.equipped[slot];
      const nextId = e.target.value;
      if (prevId && !data.itemMap[prevId].freeBasic) profile.stash.push(prevId);
      const stashIdx = profile.stash.indexOf(nextId);
      if (stashIdx !== -1) profile.stash.splice(stashIdx, 1);
      profile.equipped[slot] = nextId;
      saveProfile(profile);
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-buy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = data.itemMap[btn.dataset.buy];
      if (!item || profile.gold < item.value) return;
      profile.gold -= item.value;
      profile.stash.push(item.id);
      saveProfile(profile);
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-skill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sid = btn.dataset.skill;
      const idx = profile.selectedSkills.indexOf(sid);
      if (idx >= 0) {
        if (profile.selectedSkills.length > 1) profile.selectedSkills.splice(idx, 1);
      } else if (profile.selectedSkills.length < 2) {
        profile.selectedSkills.push(sid);
      }
      saveProfile(profile);
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-perk]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pid = btn.dataset.perk;
      const idx = profile.selectedPerks.indexOf(pid);
      if (idx >= 0) profile.selectedPerks.splice(idx, 1);
      else if (profile.selectedPerks.length < 3) profile.selectedPerks.push(pid);
      saveProfile(profile);
      onProfileChange();
    });
  });

  root.querySelector("#btn-enter-dungeon").addEventListener("click", () => onStartRun());
  root.querySelector("#btn-reset-save").addEventListener("click", () => {
    const fresh = resetProfile();
    Object.assign(profile, fresh);
    onProfileChange();
  });
}
