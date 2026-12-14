import { soundFx } from "../soundFx.js";
import { saveProfile } from "../state.js";
import { getQuestProgress, claimQuestReward } from "../engine/quests.js";

let blacksmithFilter = "class"; // "class" | "all"

export function renderLobbyMerchants({
  root,
  profile,
  data,
  animateEnter = false,
  activeNpcId,
  onSelectNpc,
  onBack,
  onProfileChange
}) {
  const npc = data.merchants.find((m) => m.id === activeNpcId) || data.merchants[0];
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const ownedIds = new Set([
    ...profile.stash,
    profile.equipped.weapon,
    profile.equipped.offhand,
    profile.equipped.armor
  ]);

  let rightContentHtml = "";

  if (npc.id === "npc_guild") {
    rightContentHtml = `
      <div class="quest-card-list">
        ${data.quests
          .map((q) => {
            const prog = getQuestProgress(profile, q);
            const pct = Math.round((prog.current / prog.target) * 100);
            return `
              <div class="quest-card ${prog.claimable ? "claimable" : ""}">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <strong>${q.title}</strong>
                    <span class="badge" style="color:var(--accent-torch);">+${q.rewardGold}G</span>
                  </div>
                  <p class="muted" style="margin-top:4px;">${q.desc}</p>
                </div>
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:0.75rem;margin-bottom:4px;">
                    <span>진행도</span>
                    <span>${prog.current} / ${prog.target}</span>
                  </div>
                  <div class="progress-bar-wrap">
                    <div class="progress-bar-fill" style="width:${pct}%"></div>
                  </div>
                  <div style="margin-top:8px;">
                    ${
                      prog.claimed
                        ? `<button disabled style="width:100%;">✔ 보상 수령 완료</button>`
                        : prog.claimable
                        ? `<button class="btn-primary" style="width:100%;" data-claim-quest="${q.id}">🎁 보상 ${q.rewardGold}G 수령</button>`
                        : `<button disabled style="width:100%;">진행 중</button>`
                    }
                  </div>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  } else if (npc.id === "npc_blacksmith") {
    const allBuyable = data.items.filter((i) => !i.freeBasic);
    const filtered =
      blacksmithFilter === "class"
        ? allBuyable.filter((i) => i.classId === profile.classId)
        : allBuyable;

    rightContentHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
        <p class="muted">보유 골드: <strong style="color:var(--accent-torch);">${profile.gold}G</strong></p>
        <div style="display:flex;gap:5px;">
          <button class="ho-tab-btn ${blacksmithFilter === "class" ? "selected" : ""}" data-bs-filter="class">
            ${curClass.icon} ${curClass.name} 추천 (${allBuyable.filter((i) => i.classId === profile.classId).length})
          </button>
          <button class="ho-tab-btn ${blacksmithFilter === "all" ? "selected" : ""}" data-bs-filter="all">
            전체 장비 (${allBuyable.length})
          </button>
        </div>
      </div>
      <div class="stash-grid">
        ${filtered
          .map((item) => {
            const hasIt = ownedIds.has(item.id);
            const canBuy = !hasIt && profile.gold >= item.value;
            const recCls = data.classMap[item.classId];
            return `
              <button class="stash-item-card" data-buy-item="${item.id}" ${canBuy ? "" : "disabled"}>
                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  <span class="badge">${item.w}×${item.h}칸 · 무게 ${item.weight}</span>
                  ${recCls ? `<span class="badge" style="color:${recCls.themeColor};">${recCls.icon} ${recCls.name}</span>` : ""}
                </div>
                <strong class="rarity-${item.rarity}">${item.name}</strong>
                <span class="muted" style="font-size:0.74rem;">${item.desc}</span>
                <span style="color:var(--accent-torch);font-size:0.8rem;font-weight:700;">
                  ${hasIt ? "✔ 보유 중" : `${item.value}G 구매`}
                </span>
              </button>
            `;
          })
          .join("")}
      </div>
    `;
  } else {
    rightContentHtml = `
      <div class="coming-soon-banner">
        <div>
          <strong>🕯️ 원정 보급품 · 상위 던전 열쇠 (준비중)</strong>
          <p class="muted" style="margin-top:4px;">
            추후 횃불 묶음, 해독제, 2·3번 던전 입장 열쇠, 안전 보관함 확장권이 추가될 예정입니다.
          </p>
        </div>
        <span class="pill-soon">업데이트 예정</span>
      </div>
      <div class="stash-grid" style="margin-top:12px;">
        <div class="stash-item-card">
          <strong>🗝️ 흑요석 광산 열쇠</strong>
          <span class="muted">중급 던전 입장권</span>
          <span class="pill-soon">준비중</span>
        </div>
        <div class="stash-item-card">
          <strong>🔥 정제 횃불 묶음</strong>
          <span class="muted">출정 시 가방에 횃불 기름 지참</span>
          <span class="pill-soon">준비중</span>
        </div>
        <div class="stash-item-card">
          <strong>🔒 보관함 확장권</strong>
          <span class="muted">안전 보관함 슬롯 확장</span>
          <span class="pill-soon">준비중</span>
        </div>
      </div>
    `;
  }

  root.innerHTML = `
    <div class="lobby-sub-shell ${animateEnter ? "fx-enter" : ""}">
      <div class="sub-topbar">
        <div>
          <h2>⚖️ 은신처 상인 & 퀘스트</h2>
          <span class="muted">의뢰 보상을 수령하고 장비를 거래하세요.</span>
        </div>
        <button id="btn-back-hub" class="btn-primary">← 로비로 돌아가기</button>
      </div>

      <div class="merchant-layout">
        <aside class="panel">
          <h3>상인 목록</h3>
          <div class="npc-list">
            ${data.merchants
              .map(
                (m) => `
                <button class="npc-btn ${m.id === npc.id ? "selected" : ""}" data-npc-id="${m.id}">
                  <span style="font-size:1.5rem;">${m.icon}</span>
                  <div>
                    <div style="font-weight:700;font-size:0.86rem;">${m.name}</div>
                    <div class="muted" style="font-size:0.72rem;">${m.title}</div>
                  </div>
                </button>
              `
              )
              .join("")}
          </div>
        </aside>

        <section class="panel">
          <div class="npc-dialog-box">
            <strong>${npc.icon} ${npc.name}</strong>
            <span class="badge" style="margin-left:6px;">${npc.title}</span>
            <p class="muted" style="margin-top:5px;">"${npc.greeting}"</p>
          </div>
          ${rightContentHtml}
        </section>
      </div>
    </div>
  `;

  root.querySelector("#btn-back-hub").addEventListener("click", onBack);

  root.querySelectorAll("[data-npc-id]").forEach((btn) => {
    btn.addEventListener("click", () => onSelectNpc(btn.dataset.npcId));
  });

  root.querySelectorAll("[data-bs-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      blacksmithFilter = btn.dataset.bsFilter;
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-claim-quest]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const q = data.quests.find((item) => item.id === btn.dataset.claimQuest);
      if (q && claimQuestReward(profile, q)) {
        soundFx.playCoin();
        onProfileChange();
      }
    });
  });

  root.querySelectorAll("[data-buy-item]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = data.itemMap[btn.dataset.buyItem];
      if (!item || profile.gold < item.value) return;
      profile.gold -= item.value;
      profile.stash.push(item.id);
      soundFx.playCoin();
      saveProfile(profile);
      onProfileChange();
    });
  });
}
