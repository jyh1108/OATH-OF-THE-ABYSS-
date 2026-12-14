import {
  buildEquipmentDeckIds,
  calcBaseMaxHp,
  resetProfile,
  switchClass
} from "../state.js";
import { countClaimableQuests, getQuestProgress } from "../engine/quests.js";
import { renderLobbyInventory } from "./lobbyInventoryView.js";
import { renderLobbyMerchants } from "./lobbyMerchantsView.js";
import { renderLobbySubComingSoon } from "./lobbyComingSoonView.js";

export function renderLobby({
  root,
  profile,
  data,
  lobbyState,
  onStartRun,
  onProfileChange
}) {
  const goHub = () => {
    lobbyState.tab = "hub";
    onProfileChange();
  };

  if (lobbyState.tab === "inventory") {
    renderLobbyInventory({
      root,
      profile,
      data,
      onBack: goHub,
      onProfileChange
    });
    return;
  }

  if (lobbyState.tab === "merchants") {
    renderLobbyMerchants({
      root,
      profile,
      data,
      activeNpcId: lobbyState.merchantNpc,
      onSelectNpc: (npcId) => {
        lobbyState.merchantNpc = npcId;
        onProfileChange();
      },
      onBack: goHub,
      onProfileChange
    });
    return;
  }

  if (lobbyState.tab === "pvp" || lobbyState.tab === "market" || lobbyState.tab === "skills") {
    renderLobbySubComingSoon({
      root,
      tab: lobbyState.tab,
      profile,
      data,
      onBack: goHub,
      onProfileChange
    });
    return;
  }

  // 기본 메인 은신처 허브 (게임형 비주얼 UI)
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const deckIds = buildEquipmentDeckIds(profile, data);
  const maxHp = calcBaseMaxHp(profile, data);
  const claimableCount = countClaimableQuests(profile, data);

  const eqWeapon = data.itemMap[profile.equipped.weapon];
  const eqOff = data.itemMap[profile.equipped.offhand];
  const eqArmor = data.itemMap[profile.equipped.armor];

  const activeQuests = data.quests
    .filter((q) => !getQuestProgress(profile, q).claimed)
    .slice(0, 2);

  root.innerHTML = `
    <div class="sanctuary-hub">
      <!-- 좌측 게임 메뉴 독 -->
      <nav class="hub-nav-dock" aria-label="은신처 메뉴">
        <button class="hub-nav-btn active" data-tab="hub">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">⚔️</span>
            <div>
              <div class="hub-nav-title">PvE 모드</div>
              <div class="hub-nav-sub">심연 던전 출정</div>
            </div>
          </div>
          <span class="badge" style="color:var(--accent-emerald);">PLAY</span>
        </button>

        <button class="hub-nav-btn" data-tab="pvp">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">🛡️</span>
            <div>
              <div class="hub-nav-title">PvP 모드</div>
              <div class="hub-nav-sub">고스트 · 4인 결투</div>
            </div>
          </div>
          <span class="pill-soon">준비중</span>
        </button>

        <button class="hub-nav-btn" data-tab="merchants">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">⚖️</span>
            <div>
              <div class="hub-nav-title">상인 · 퀘스트</div>
              <div class="hub-nav-sub">의뢰 · 대장간</div>
            </div>
          </div>
          ${claimableCount > 0 ? `<span class="pill-alert">보상 ${claimableCount}</span>` : ""}
        </button>

        <button class="hub-nav-btn" data-tab="market">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">🏛️</span>
            <div>
              <div class="hub-nav-title">거래소</div>
              <div class="hub-nav-sub">유저 경매장</div>
            </div>
          </div>
          <span class="pill-soon">준비중</span>
        </button>

        <button class="hub-nav-btn" data-tab="skills">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">✨</span>
            <div>
              <div class="hub-nav-title">스킬 · 퍽</div>
              <div class="hub-nav-sub">빌드 · 특성</div>
            </div>
          </div>
          <span class="pill-soon">준비중</span>
        </button>

        <button class="hub-nav-btn" data-tab="inventory">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">🎒</span>
            <div>
              <div class="hub-nav-title">인벤토리</div>
              <div class="hub-nav-sub">장비 장착 · 창고</div>
            </div>
          </div>
          <span class="badge">${profile.stash.length + 3}</span>
        </button>
      </nav>

      <!-- 중앙 은신처 캐릭터 무대 -->
      <section class="hub-center-stage">
        <div class="stage-top-bar">
          <div class="class-switcher">
            ${data.classes
              .map(
                (c) => `
                <button class="class-pill-btn ${c.id === curClass.id ? "selected" : ""}" data-class="${c.id}">
                  ${c.icon} ${c.name}
                </button>
              `
              )
              .join("")}
          </div>
          <span class="badge">❤️ HP ${maxHp} · 🃏 덱 ${deckIds.length}장</span>
        </div>

        <div class="hero-altar">
          <div class="hero-crest-ring">${curClass.icon}</div>
          <div class="hero-name-title">${curClass.name}</div>
          <div class="hero-role-sub">${curClass.role}</div>
        </div>

        <div class="hero-loadout-strip">
          <button class="loadout-mini-slot" data-open-inv="1">
            <div class="loadout-mini-label">⚔️ 무기</div>
            <div class="loadout-mini-val rarity-${eqWeapon.rarity}">${eqWeapon.name}</div>
          </button>
          <button class="loadout-mini-slot" data-open-inv="1">
            <div class="loadout-mini-label">🛡️ 보조</div>
            <div class="loadout-mini-val rarity-${eqOff.rarity}">${eqOff.name}</div>
          </button>
          <button class="loadout-mini-slot" data-open-inv="1">
            <div class="loadout-mini-label">🥋 갑옷</div>
            <div class="loadout-mini-val rarity-${eqArmor.rarity}">${eqArmor.name}</div>
          </button>
        </div>
      </section>

      <!-- 우측 던전 출정 & 퀘스트 요약 -->
      <aside class="hub-right-panel">
        <div class="deploy-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="color:var(--accent-torch);font-size:0.9rem;">🗺️ PvE 던전 선택</strong>
            <span class="badge">5×5 탐색</span>
          </div>
          <div class="dungeon-select-list">
            ${data.dungeons
              .map(
                (d) => `
                <button class="dungeon-opt-btn ${d.unlocked ? "selected" : ""}" ${d.unlocked ? "" : "disabled"} title="${d.desc}">
                  <span>${d.icon} <strong style="font-size:0.8rem;">${d.name}</strong></span>
                  <span class="${d.unlocked ? "badge" : "pill-soon"}">${d.unlocked ? "1~3층" : "준비중"}</span>
                </button>
              `
              )
              .join("")}
          </div>
          <button id="btn-enter-dungeon" class="btn-primary btn-deploy-main">
            🕯️ 던전 출정 (PvE)
          </button>
        </div>

        <div class="quest-mini-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:0.82rem;color:var(--accent-torch);">📜 진행 중인 의뢰</strong>
            <button data-tab="merchants" style="padding:2px 7px;font-size:0.7rem;">전체 보기</button>
          </div>
          ${
            activeQuests.length === 0
              ? '<span class="muted" style="font-size:0.76rem;">모든 의뢰를 완료했습니다!</span>'
              : activeQuests
                  .map((q) => {
                    const p = getQuestProgress(profile, q);
                    return `
                      <div class="quest-mini-row">
                        <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${q.title}</span>
                        <span class="badge" style="${p.claimable ? "color:#4ade80;border-color:#4ade80;" : ""}">
                          ${p.claimable ? "보상 가능!" : `${p.current}/${p.target}`}
                        </span>
                      </div>
                    `;
                  })
                  .join("")
          }
          <button id="btn-reset-save" style="margin-top:4px;padding:4px 8px;font-size:0.7rem;">세이브 초기화</button>
        </div>
      </aside>
    </div>
  `;

  root.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      lobbyState.tab = btn.dataset.tab;
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-open-inv]").forEach((btn) => {
    btn.addEventListener("click", () => {
      lobbyState.tab = "inventory";
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-class]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchClass(profile, btn.dataset.class, data);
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
