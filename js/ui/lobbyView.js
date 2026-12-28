import {
  buildEquipmentDeckIds,
  calcBaseMaxHp,
  getEquippedSlotInstance
} from "../state.js";
import { calcProfileEquipmentStats, getWeaponSetKeys } from "../engine/equipmentStats.js";
import { countClaimableQuests } from "../engine/quests.js";
import {
  countUpgradeableFacilities,
  getTotalHideoutLevel
} from "../engine/hideout.js";
import { getClassPerkTree, getAvailablePerkPoints, getSpentPerkPoints } from "../engine/perkTree.js";
import { renderHeroAltarArt } from "./heroArt.js";
import { renderHeroPreviewLayers, bindHeroLayerLoaders } from "./heroLayerRenderer.js";
import { renderModularCharacterCanvasHtml, mountModularCanvases } from "./modularCharacterBridge.js";
import { soundFx } from "../soundFx.js";
import { uiIconHtml } from "./uiIcons.js";
import { renderLobbyInventory } from "./lobbyInventoryView.js";
import { renderLobbyMerchants } from "./lobbyMerchantsView.js";
import { renderLobbyHideout } from "./lobbyHideoutView.js";
import { renderLobbySubComingSoon } from "./lobbyComingSoonView.js";
import {
  renderLobbyRightPanel,
  bindLobbyRightPanelEvents
} from "./lobbyRightPanel.js";

function renderRightPanelOnly({ root, profile, data, lobbyState, onStartRun, onProfileChange, animateSwap = false }) {
  const rightEl = root.querySelector(".hub-right-panel");
  if (!rightEl) return false;

  const selectedMenu = lobbyState.selectedMenu || "pve";
  rightEl.innerHTML = renderLobbyRightPanel({
    selectedMenu,
    profile,
    data,
    lobbyState,
    animateSwap
  });

  bindLobbyRightPanelEvents({
    root: rightEl,
    profile,
    data,
    lobbyState,
    onStartRun,
    onEnterTab: (targetTab) => {
      lobbyState.tab = targetTab;
      onProfileChange();
    },
    onRightPanelChange: () => {
      renderRightPanelOnly({
        root,
        profile,
        data,
        lobbyState,
        onStartRun,
        onProfileChange,
        animateSwap: false
      });
    },
    onProfileChange
  });
  return true;
}

export function renderLobby({
  root,
  profile,
  data,
  lobbyState,
  animateEnter = false,
  onStartRun,
  onOpenClassSelect,
  onProfileChange
}) {
  if (!lobbyState.selectedMenu) lobbyState.selectedMenu = "pve";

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
      animateEnter,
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
    root.classList.add("hub-fit");
    renderLobbyInventory({ root, profile, data, animateEnter, onBack: goHub, onProfileChange });
    return;
  }

  if (lobbyState.tab === "merchants") {
    root.classList.remove("hub-fit");
    renderLobbyMerchants({
      root,
      profile,
      data,
      animateEnter,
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
      animateEnter,
      onBack: goHub,
      onProfileChange
    });
    return;
  }

  // 메인 허브: 이미 같은 캐릭터로 허브가 마운트돼 있으면 전체 DOM을 날리지 않고 부분 패치만 수행!
  root.classList.add("hub-fit");

  const selectedMenu = lobbyState.selectedMenu || "pve";
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const deckIds = buildEquipmentDeckIds(profile, data);
  const maxHp = calcBaseMaxHp(profile, data);
  const claimableCount = countClaimableQuests(profile, data);
  const hideoutLv = getTotalHideoutLevel(profile);
  const charLv = profile.level || 1;
  const hasClassPerkTree = Boolean(getClassPerkTree(profile.classId, data));
  const availPerkPts = hasClassPerkTree ? getAvailablePerkPoints(profile, data) : 0;
  const spentPerkPts = hasClassPerkTree ? getSpentPerkPoints(profile, data) : 0;
  const upgradeableCount = countUpgradeableFacilities(profile, data);

  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const { mainKey, offKey } = getWeaponSetKeys(activeSet);
  const eqWeapon = getEquippedSlotInstance(profile, mainKey, data);
  const eqOff = getEquippedSlotInstance(profile, offKey, data);
  const eqArmor = getEquippedSlotInstance(profile, "chest", data);
  const eqStats = calcProfileEquipmentStats(profile, data);

  const existingHub = root.querySelector(".sanctuary-hub");
  const eqSig = Object.entries(profile.equipped || {})
    .map(([k, v]) => `${k}:${v ? `${v.id || v}:${v.rarity || ""}` : ""}`)
    .join(",");
  const hubKey = `${profile.id}|${profile.classId}|lv${charLv}|pt${availPerkPts}/${spentPerkPts}|g:${profile.gender || "male"}|s${activeSet}|${eqSig}|${hideoutLv}|${claimableCount}|${upgradeableCount}|${profile.stash.length}`;

  if (existingHub && existingHub.dataset.hubKey === hubKey) {
    existingHub.querySelectorAll(".hub-nav-btn[data-select-menu]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.selectMenu === selectedMenu);
    });
    renderRightPanelOnly({
      root,
      profile,
      data,
      lobbyState,
      onStartRun,
      onProfileChange,
      animateSwap: false
    });
    return;
  }

  root.innerHTML = `
    <div class="sanctuary-hub ${animateEnter ? "fx-enter" : ""}" data-hub-key="${hubKey}">
      <!-- 좌측 게임 메뉴 독 (클릭 시 중앙 캐릭터 리셋 없이 우측 패널만 즉시 전환) -->
      <nav class="hub-nav-dock" aria-label="은신처 메뉴">
        <button class="hub-nav-btn ${selectedMenu === "pve" ? "active" : ""}" data-select-menu="pve">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">${uiIconHtml("attack", { size: "nav", fallback: "⚔️" })}</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">PvE 모드</div>
              <div class="hub-nav-sub">심연 던전 출정</div>
            </div>
          </div>
          <span class="badge" style="color:var(--accent-emerald);flex-shrink:0;">PLAY</span>
        </button>

        <button class="hub-nav-btn ${selectedMenu === "pvp" ? "active" : ""}" data-select-menu="pvp">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">${uiIconHtml("shield", { size: "nav", fallback: "🛡️" })}</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">PvP 모드</div>
              <div class="hub-nav-sub">고스트 · 결투</div>
            </div>
          </div>
          <span class="pill-soon">준비중</span>
        </button>

        <button class="hub-nav-btn ${selectedMenu === "hideout" ? "active" : ""}" data-select-menu="hideout">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">${uiIconHtml("castle", { size: "nav", fallback: "🏰" })}</span>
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

        <button class="hub-nav-btn ${selectedMenu === "merchants" ? "active" : ""}" data-select-menu="merchants">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">${uiIconHtml("merchant", { size: "nav", fallback: "⚖️" })}</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">상인 · 퀘스트</div>
              <div class="hub-nav-sub">의뢰 · 대장간</div>
            </div>
          </div>
          ${claimableCount > 0 ? `<span class="pill-alert">보상 ${claimableCount}</span>` : ""}
        </button>

        <button class="hub-nav-btn ${selectedMenu === "market" ? "active" : ""}" data-select-menu="market">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">${uiIconHtml("arena", { size: "nav", fallback: "🏛️" })}</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">거래소</div>
              <div class="hub-nav-sub">유저 경매장</div>
            </div>
          </div>
          <span class="pill-soon">준비중</span>
        </button>

        <button class="hub-nav-btn ${selectedMenu === "skills" ? "active" : ""}" data-select-menu="skills">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">${uiIconHtml("sparkle", { size: "nav", fallback: "✨" })}</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">고유 카드 · 퍽</div>
              <div class="hub-nav-sub">서약 카드 · 특성</div>
            </div>
          </div>
          ${
            availPerkPts > 0
              ? `<span class="pill-alert">포인트 +${availPerkPts}</span>`
              : `<span class="badge" style="color:#fde047;flex-shrink:0;">Lv.${charLv}</span>`
          }
        </button>

        <button class="hub-nav-btn ${selectedMenu === "inventory" ? "active" : ""}" data-select-menu="inventory">
          <div class="hub-nav-left">
            <span class="hub-nav-icon">${uiIconHtml("bag", { size: "nav", fallback: "🎒" })}</span>
            <div class="hub-nav-text">
              <div class="hub-nav-title">인벤토리</div>
              <div class="hub-nav-sub">장비 · 창고</div>
            </div>
          </div>
          <span class="badge" style="flex-shrink:0;">${eqStats.gearScore}GS</span>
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
          <span class="badge stage-stat-badge">⭐ Lv.${charLv} · ❤️ ${maxHp} · ⚖️ ${eqStats.gearScore}GS · 🃏 ${deckIds.length}장</span>
        </div>

        <div class="hero-altar">
          <div class="hero-svg-wrap lobby-anime-altar" id="hero-svg-wrap" title="터치하면 전투 자세를 취합니다">
            <span class="altar-brazier left"></span>
            <span class="altar-brazier right"></span>
            <div class="sprite-ground-shadow lobby-altar-shadow" aria-hidden="true"></div>
            ${renderModularCharacterCanvasHtml({
              profile,
              data,
              flipX: false,
              flutter: true,
              className: "modular-char-canvas sprite-idle-breathe",
              alt: profile.name,
              fallbackHtml: renderHeroPreviewLayers({
                classId: curClass.id,
                profile,
                data,
                alt: profile.name,
                fallbackHtml: renderHeroAltarArt(curClass.id)
              })
            })}
          </div>
          <div class="hero-name-title">${profile.name}</div>
          <div class="hero-role-sub">${profile.gender === "female" ? "♀" : "♂"} ${curClass.icon} ${curClass.name} · ${curClass.role}</div>
        </div>

        <div class="hero-loadout-strip">
          <button class="loadout-mini-slot" data-select-menu="inventory" title="${eqWeapon ? eqWeapon.name : "무기 비어 있음"}">
            <div class="loadout-mini-label">⚔️ 무기</div>
            <div class="loadout-mini-val rarity-${eqWeapon ? eqWeapon.rarity : "poor"}">${eqWeapon ? eqWeapon.name : "비어 있음"}</div>
          </button>
          <button class="loadout-mini-slot" data-select-menu="inventory" title="${eqOff ? eqOff.name : "보조 비어 있음"}">
            <div class="loadout-mini-label">🛡️ 보조</div>
            <div class="loadout-mini-val rarity-${eqOff ? eqOff.rarity : "poor"}">${eqWeapon && eqWeapon.twoHanded ? "양손 점유" : eqOff ? eqOff.name : "비어 있음"}</div>
          </button>
          <button class="loadout-mini-slot" data-select-menu="inventory" title="${eqArmor ? eqArmor.name : "갑옷 비어 있음"}">
            <div class="loadout-mini-label">🥋 갑옷</div>
            <div class="loadout-mini-val rarity-${eqArmor ? eqArmor.rarity : "poor"}">${eqArmor ? eqArmor.name : "비어 있음"}</div>
          </button>
        </div>
      </section>

      <!-- 우측 선택 메뉴 프리뷰 & 입장하기 패널 -->
      <aside class="hub-right-panel"></aside>
    </div>
  `;

  // 좌측 메뉴 & 하단 장비 슬롯 클릭 시 전체 리렌더링 없이 우측 패널과 활성 상태만 즉시 교체!
  root.querySelectorAll("[data-select-menu]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextMenu = btn.dataset.selectMenu;
      if (lobbyState.selectedMenu === nextMenu) return;
      soundFx.playClick();
      lobbyState.selectedMenu = nextMenu;

      root.querySelectorAll(".hub-nav-btn[data-select-menu]").forEach((navBtn) => {
        navBtn.classList.toggle("active", navBtn.dataset.selectMenu === nextMenu);
      });

      renderRightPanelOnly({
        root,
        profile,
        data,
        lobbyState,
        onStartRun,
        onProfileChange,
        animateSwap: true
      });
    });
  });

  const changeClassBtn = root.querySelector("#btn-change-class");
  if (changeClassBtn && onOpenClassSelect) {
    changeClassBtn.addEventListener("click", () => {
      soundFx.playClick();
      onOpenClassSelect();
    });
  }

  mountModularCanvases(root);
  bindHeroLayerLoaders(root);

  const heroWrap = root.querySelector("#hero-svg-wrap");
  if (heroWrap) {
    heroWrap.addEventListener("click", () => {
      soundFx.playSteel();
      heroWrap.classList.remove("flourish");
      void heroWrap.offsetWidth;
      heroWrap.classList.add("flourish");
    });
  }

  renderRightPanelOnly({
    root,
    profile,
    data,
    lobbyState,
    onStartRun,
    onProfileChange,
    animateSwap: false
  });
}
