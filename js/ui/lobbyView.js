import {
  buildEquipmentDeckIds,
  calcBaseMaxHp,
  resetCharacterProfile
} from "../state.js";
import { countClaimableQuests, getQuestProgress } from "../engine/quests.js";
import {
  countUpgradeableFacilities,
  getTotalHideoutLevel
} from "../engine/hideout.js";
import { renderHeroAltarArt } from "./heroArt.js";
import { soundFx } from "../soundFx.js";
import { renderLobbyInventory } from "./lobbyInventoryView.js";
import { renderLobbyMerchants } from "./lobbyMerchantsView.js";
import { renderLobbyHideout } from "./lobbyHideoutView.js";
import { renderLobbySubComingSoon } from "./lobbyComingSoonView.js";

export function renderLobby({
  root,
  profile,
  data,
  lobbyState,
  onStartRun,
  onOpenClassSelect,
  onProfileChange
}) {
  const goHub = () => {
    soundFx.playClick();
    lobbyState.tab = "hub";
    onProfileChange();
  };

  if (lobbyState.tab === "hideout") {
    root.classList.remove("hub-fit");
    renderLobbyHideout({
      root,
      profile,
      data,
      hideoutTab: lobbyState.hideoutTab || "facilities",
      onSelectTab: (subTab) => {
        lobbyState.hideoutTab = subTab;
        onProfileChange();
      },
      onBack: goHub,
      onProfileChange
    });
    return;
  }

  if (lobbyState.tab === "inventory") {
    root.classList.remove("hub-fit");
    renderLobbyInventory({ root, profile, data, onBack: goHub, onProfileChange });
    return;
  }

  if (lobbyState.tab === "merchants") {
    root.classList.remove("hub-fit");
    renderLobbyMerchants({
      root,
      profile,
      data,
      activeNpcId: lobbyState.merchantNpc,
      onSelectNpc: (npcId) => {
        soundFx.playClick();
        lobbyState.merchantNpc = npcId;
        onProfileChange();
      },
      onBack: goHub,
      onProfileChange
    });
    return;
  }

  if (lobbyState.tab === "pvp" || lobbyState.tab === "market" || lobbyState.tab === "skills") {
    root.classList.remove("hub-fit");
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

  // 메인 허브: 100% 뷰포트 핏 + 살아있는 캐릭터 무대
  root.classList.add("hub-fit");

  const curClass = data.classMap[profile.classId] || data.classes[0];
  const deckIds = buildEquipmentDeckIds(profile, data);
  const maxHp = calcBaseMaxHp(profile, data);
  const claimableCount = countClaimableQuests(profile, data);
  const hideoutLv = getTotalHideoutLevel(profile);
  const upgradeableCount = countUpgradeableFacilities(profile, data);

  const eqWeapon = data.itemMap[profile.equipped.weapon];
  const eqOff = data.itemMap[profile.equipped.offhand];
  const eqArmor = data.itemMap[profile.equipped.armor];

  const activeQuests = data.quests
    .filter((q) => !getQuestProgress(profile, q).claimed)
    .slice(0, 2);

  root.innerHTML = `
    <div class="sanctuary-hub fx-enter">
      <!-- 좌측 게임 메뉴 독 (7개 핵심 메뉴) -->
      <nav class="hub-nav-dock" aria-label="은신처 메뉴">
        <button class="hub-nav-btn active" data-tab="hub">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">⚔️</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">PvE 모드</div>
              <div class="hub-nav-sub">심연 던전 출정</div>
            </div>
          </div>
          <span class="badge" style="color:var(--accent-emerald);flex-shrink:0;">PLAY</span>
        </button>

        <button class="hub-nav-btn" data-tab="pvp">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">🛡️</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">PvP 모드</div>
              <div class="hub-nav-sub">고스트 · 결투</div>
            </div>
          </div>
          <span class="pill-soon">준비중</span>
        </button>

        <button class="hub-nav-btn" data-tab="hideout">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">🏰</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">하이드아웃</div>
              <div class="hub-nav-sub">증축 · 재료 제작</div>
            </div>
          </div>
          ${
            upgradeableCount > 0
              ? `<span class="pill-alert">증축 ${upgradeableCount}</span>`
              : `<span class="badge" style="color:var(--accent-torch);flex-shrink:0;">Lv.${hideoutLv}</span>`
          }
        </button>

        <button class="hub-nav-btn" data-tab="merchants">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">⚖️</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">상인 · 퀘스트</div>
              <div class="hub-nav-sub">의뢰 · 대장간</div>
            </div>
          </div>
          ${claimableCount > 0 ? `<span class="pill-alert">보상 ${claimableCount}</span>` : ""}
        </button>

        <button class="hub-nav-btn" data-tab="market">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">🏛️</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">거래소</div>
              <div class="hub-nav-sub">유저 경매장</div>
            </div>
          </div>
          <span class="pill-soon">준비중</span>
        </button>

        <button class="hub-nav-btn" data-tab="skills">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">✨</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">스킬 · 퍽</div>
              <div class="hub-nav-sub">빌드 · 특성</div>
            </div>
          </div>
          <span class="pill-soon">준비중</span>
        </button>

        <button class="hub-nav-btn" data-tab="inventory">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">🎒</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">인벤토리</div>
              <div class="hub-nav-sub">장비 · 창고</div>
            </div>
          </div>
          <span class="badge" style="flex-shrink:0;">${profile.stash.length + 3}</span>
        </button>
      </nav>

      <!-- 중앙 은신처 캐릭터 무대 -->
      <section class="hub-center-stage">
        <div class="stage-top-bar">
          <div class="class-switcher">
            <button id="btn-change-class" class="class-pill-btn selected" title="캐릭터 선택 / 생성 화면으로 이동">
              🔄 캐릭터 변경
            </button>
          </div>
          <span class="badge stage-stat-badge">❤️ ${maxHp} · 🃏 ${deckIds.length}장 · 🏰 Lv.${hideoutLv}</span>
        </div>

        <div class="hero-altar">
          ${renderHeroAltarArt(curClass.id)}
          <div class="hero-name-title">${profile.name}</div>
          <div class="hero-role-sub">${curClass.icon} ${curClass.name} · ${curClass.role}</div>
        </div>

        <div class="hero-loadout-strip">
          <button class="loadout-mini-slot" data-open-inv="1" title="${eqWeapon.name}">
            <div class="loadout-mini-label">⚔️ 무기</div>
            <div class="loadout-mini-val rarity-${eqWeapon.rarity}">${eqWeapon.name}</div>
          </button>
          <button class="loadout-mini-slot" data-open-inv="1" title="${eqOff.name}">
            <div class="loadout-mini-label">🛡️ 보조</div>
            <div class="loadout-mini-val rarity-${eqOff.rarity}">${eqOff.name}</div>
          </button>
          <button class="loadout-mini-slot" data-open-inv="1" title="${eqArmor.name}">
            <div class="loadout-mini-label">🥋 갑옷</div>
            <div class="loadout-mini-val rarity-${eqArmor.rarity}">${eqArmor.name}</div>
          </button>
        </div>
      </section>

      <!-- 우측 던전 출정 & 퀘스트 요약 -->
      <aside class="hub-right-panel">
        <div class="deploy-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <strong style="color:var(--accent-torch);font-size:0.82rem;white-space:nowrap;">🗺️ PvE 던전</strong>
            <span class="badge" style="font-size:0.65rem;">5×5</span>
          </div>
          <div class="dungeon-select-list">
            ${data.dungeons
              .map(
                (d) => `
                <button class="dungeon-opt-btn ${d.unlocked ? "selected" : ""}" ${d.unlocked ? "" : "disabled"} title="${d.desc}">
                  <span class="dungeon-opt-name">
                    <span>${d.icon}</span>
                    <strong>${d.name}</strong>
                  </span>
                  <span class="${d.unlocked ? "badge" : "pill-soon"}">${d.unlocked ? "1~3층" : "준비중"}</span>
                </button>
              `
              )
              .join("")}
          </div>
          <button id="btn-enter-dungeon" class="btn-primary btn-shine btn-deploy-pulse btn-deploy-main">
            🕯️ 던전 출정
          </button>
        </div>

        <div class="quest-mini-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <strong style="font-size:0.78rem;color:var(--accent-torch);white-space:nowrap;">📜 의뢰</strong>
            <button data-tab="merchants" style="padding:2px 6px;font-size:0.66rem;">전체</button>
          </div>
          ${
            activeQuests.length === 0
              ? '<span class="muted" style="font-size:0.72rem;">모든 의뢰 완료!</span>'
              : activeQuests
                  .map((q) => {
                    const p = getQuestProgress(profile, q);
                    return `
                      <div class="quest-mini-row">
                        <span>${q.title}</span>
                        <span class="badge" style="flex-shrink:0;${p.claimable ? "color:#4ade80;border-color:#4ade80;" : ""}">
                          ${p.claimable ? "수령!" : `${p.current}/${p.target}`}
                        </span>
                      </div>
                    `;
                  })
                  .join("")
          }
          <div class="btn-reset-row" style="margin-top:2px;">
            <button id="btn-reset-save" style="width:100%;padding:3px 6px;font-size:0.68rem;">현재 캐릭터 초기화</button>
          </div>
        </div>
      </aside>
    </div>
  `;

  root.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      lobbyState.tab = btn.dataset.tab;
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-open-inv]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      lobbyState.tab = "inventory";
      onProfileChange();
    });
  });

  const changeClassBtn = root.querySelector("#btn-change-class");
  if (changeClassBtn && onOpenClassSelect) {
    changeClassBtn.addEventListener("click", () => {
      soundFx.playClick();
      onOpenClassSelect();
    });
  }

  const heroWrap = root.querySelector("#hero-svg-wrap");
  if (heroWrap) {
    heroWrap.addEventListener("click", () => {
      soundFx.playSteel();
      heroWrap.classList.remove("flourish");
      void heroWrap.offsetWidth;
      heroWrap.classList.add("flourish");
    });
  }

  root.querySelector("#btn-enter-dungeon").addEventListener("click", () => {
    soundFx.playDeploy();
    onStartRun();
  });

  const resetBtn = root.querySelector("#btn-reset-save");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      soundFx.playClick();
      resetCharacterProfile(profile, data);
      onProfileChange();
    });
  }
}
