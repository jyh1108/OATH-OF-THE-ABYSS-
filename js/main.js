import { loadGameData, loadPatchNotesData } from "./dataLoader.js";
import {
  loadAccount,
  saveAccount,
  saveProfile,
  addCharacterToAccount,
  deleteCharacterFromAccount,
  getActiveCharacter,
  calcBaseMaxHp,
  hasShieldEquipped,
  getEquippedSlotInstance,
  getBeltSlotInstance,
  buildEquipmentDeckIds,
  BASE_MAX_WEIGHT,
  MAX_CHARACTER_SLOTS
} from "./state.js";
import { recordQuestEvent } from "./engine/quests.js";
import { calcPerkTreeBonuses, grantCharacterXp, calcCombatVictoryXp, calcExtractionBonusXp } from "./engine/perkTree.js";
import {
  rollClassCardChoices,
  rollMerchantClassCards,
  RARITY_META
} from "./engine/cardRewards.js";
import { initScreenManager } from "./screenManager.js";
import { initAtmosphereCanvas } from "./ui/atmosphereCanvas.js";
import { soundFx } from "./soundFx.js";
import { CombatSession } from "./engine/combat.js";
import {
  addItemToGrid,
  removeItemFromGrid,
  findAutoPlacement,
  canAddItemToGrid,
  moveItemToSpot,
  rotateItemInGrid,
  mergeStackItems,
  consumeOneFromStack,
  autoSortGrid,
  getGridStats
} from "./engine/gridInventory.js";
import { getRarityInfo } from "./engine/rarity.js";
import {
  calcCharacterTotalStats,
  getActiveWeaponResonances,
  checkDungeonEntry,
  getSlotIcon,
  formatAffixList,
  getWeaponSetKeys,
  getSlotSetNum,
  canEquipItemToSlot,
  isBeltSlotKey,
  getConsumableBeltSlot
} from "./engine/equipmentStats.js";
import { markRoomVisited, hasUnclaimedLoot, hasReadyTreasureChest, advanceFloorStepAndSpawnPortal } from "./engine/mapGenerator.js";
import {
  createDungeonRun,
  descendToNextFloor,
  consumeTorchOnMove,
  rollLootDrop,
  rollMaterialDrop,
  wrapLootEntry,
  rollCombatLootBundle,
  rollTreasureChestLootBundle,
  updateBurdenCards,
  autoRefillBeltSlotFromRun,
  addCardToRunDeck,
  removeCardFromRunDeck,
  upgradeRunDeckCard,
  settleExtraction,
  settleDeath,
  pushRunLog
} from "./engine/dungeon.js";
import { renderLogin } from "./ui/loginView.js";
import {
  renderClassSelect,
  detachClassSelectListeners
} from "./ui/classSelectView.js";
import { renderLobby } from "./ui/lobbyView.js";
import { renderDungeon, detachDungeonListeners } from "./ui/dungeonView.js";
import { renderMapOverlay } from "./ui/mapView.js";
import { renderInventoryOverlay } from "./ui/inventoryView.js";
import { renderCombat, detachCombatListeners, toggleCombatLogDrawer } from "./ui/combatView.js";
import { preloadCombatAssets, preloadCardArtIds, ensureCombatBackgroundReady } from "./ui/combatArt.js";
import { ensureVfxInitialized } from "./ui/combatFx.js";
import { preloadFloor1MoveBackgrounds } from "./ui/dungeonSceneArt.js";
import { renderLootScreen, stopLootSearchLoop } from "./ui/lootView.js";
import { showModal, closeModal } from "./ui/modalView.js";
import { showPatchNotesModal } from "./ui/patchNotesModal.js";
import {
  showCardRewardModal,
  showDeckViewerModal,
  showCampfireUpgradeModal,
  renderMerchantCardSlotHtml
} from "./ui/cardRewardModal.js";
import { getUpgradableRunCardCount, getRunTotalDeckCount } from "./engine/deck.js";
import { fitCardsInContainer } from "./ui/cardTextFit.js";
import { installGlobalUiIconObserver, uiIconHtml } from "./ui/uiIcons.js";

const app = {
  data: null,
  account: null,
  profile: null,
  auth: null, // { userId, isGuest }
  screen: "login", // "login" | "classSelect" | "lobby" | "dungeon" | "combat"
  classSelectState: {
    mode: "roster", // "roster" | "create"
    selectedCharId: null,
    selectedClassId: null,
    draftName: "",
    from: "login"
  },
  run: null,
  combat: null,
  combatContext: null,
  activeRoom: null,
  inventoryOpen: false,
  mapOpen: false,
  lootSession: null,
  pendingLootSession: null,
  pendingLootModal: null,
  lobbyState: { tab: "hub", selectedMenu: "pve", dungeonMode: "normal", merchantNpc: "npc_guild", hideoutTab: "facilities" },
  lastViewKey: "",
  lastTopStatusHtml: "",
  screenMgr: null
};

const ICON_SND_ON = `
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
  </svg>
`;

const ICON_SND_OFF = `
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
    <line x1="23" y1="9" x2="17" y2="15"></line>
    <line x1="17" y1="9" x2="23" y2="15"></line>
  </svg>
`;

const ICON_PATCH_NOTES = `
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
    <polyline points="14 2 14 8 20 8"></polyline>
    <line x1="8" y1="13" x2="16" y2="13"></line>
    <line x1="8" y1="17" x2="13" y2="17"></line>
  </svg>
`;

function initPatchNotesButton() {
  const btn = document.getElementById("btn-patch-notes");
  if (!btn) return;
  btn.innerHTML = ICON_PATCH_NOTES;
  btn.addEventListener("click", async () => {
    if (!app.data) return;
    if (!app.data.patchNotes) {
      app.data.patchNotes = await loadPatchNotesData();
    }
    if (!app.data.patchNotes) return;
    soundFx.playClick();
    app.mapOpen = false;
    app.inventoryOpen = false;
    renderMap();
    renderInventory();
    showPatchNotesModal({ patchNotes: app.data.patchNotes });
  });
}

function initSoundButton() {
  const btn = document.getElementById("btn-sound");
  if (!btn) return;
  const sync = () => {
    btn.innerHTML = soundFx.muted ? ICON_SND_OFF : ICON_SND_ON;
    btn.title = soundFx.muted ? "효과음 켜기" : "효과음 끄기";
  };
  btn.addEventListener("click", () => {
    soundFx.toggleMute();
    sync();
  });
  sync();
}

const rootEl = document.getElementById("app-root");
const topStatusEl = document.getElementById("top-status");
const topBrandTitleEl = document.getElementById("top-brand-title");
const topBrandSubEl = document.getElementById("top-brand-sub");
const topCombatLogBtnEl = document.getElementById("btn-top-combat-log");
const topBrandFlameEl = document.getElementById("top-brand-flame");
const invRootEl = document.getElementById("inventory-root");
const mapRootEl = document.getElementById("map-root");
const lootRootEl = document.getElementById("loot-root");

function spendRunGold(amount) {
  if (!app.run || (app.run.goldEarned || 0) < amount) return false;
  app.run.goldEarned -= amount;
  return true;
}

function renderTopStatus() {
  if (app.screen !== "lobby" && app.screen !== "classSelect" && app.screen !== "dungeon" && app.screen !== "combat") {
    rootEl.classList.remove("hub-fit");
  }
  if (app.screen !== "combat") {
    rootEl.classList.remove("combat-fit");
  }

  // 전투 중에는 방 이름 바로 왼쪽에 전투 기록 두루마리(📜) 버튼 표시
  const inCombatNow = Boolean(app.screen === "combat" && app.combat);
  if (topCombatLogBtnEl) {
    topCombatLogBtnEl.classList.toggle("hidden", !inCombatNow);
  }
  if (topBrandFlameEl) {
    topBrandFlameEl.classList.toggle("hidden", inCombatNow);
  }

  // 던전/전투 중에는 왼쪽 맨 위 제목칸에 현재 위치(층·구역명) 표시
  if (topBrandTitleEl) {
    if (app.run && (app.screen === "dungeon" || app.screen === "combat")) {
      const fDef = (app.data && app.data.floors && app.data.floors[app.run.floor - 1]) || { name: `${app.run.floor}층` };
      topBrandTitleEl.textContent = fDef.name;
      if (topBrandSubEl) {
        const p = app.run.map && app.run.map.playerPos ? app.run.map.playerPos : { r: 0, c: 0 };
        topBrandSubEl.textContent = `OATH OF THE ABYSS · 구역 (${p.r + 1}, ${p.c + 1})`;
      }
    } else {
      topBrandTitleEl.textContent = "OATH OF THE ABYSS";
      if (topBrandSubEl) {
        topBrandSubEl.textContent = "다크 판타지 익스트랙션 덱빌딩 · v1.23";
      }
    }
  }

  let html = "";
  let mode = app.screen;

  if (app.screen === "login") {
    html = `<span class="stat-pill">🔒 임시 로그인 대기</span>`;
  } else if (app.screen === "classSelect") {
    const userLabel = app.auth ? app.auth.userId : "게스트";
    const count = app.account ? app.account.characters.length : 0;
    html = `
      <span class="stat-pill">👤 <strong>${userLabel}</strong></span>
      <span class="stat-pill hide-narrow">⚔️ 캐릭터 ${count}/${MAX_CHARACTER_SLOTS}</span>
      <button id="btn-logout" class="btn-top-action">로그아웃</button>
    `;
  } else if (app.screen === "lobby" && app.profile) {
    const curCls = app.data.classMap[app.profile.classId] || app.data.classes[0];
    html = `
      <span class="stat-pill">${curCls.icon} <strong>${app.profile.name}</strong></span>
      <span class="stat-pill stat-pill-ico"><img class="top-inline-ico" src="./assets/icons/icon_gold.png" alt="" /><strong>${app.profile.gold.toLocaleString()}G</strong></span>
      <span class="stat-pill hide-narrow">🌀 ${app.profile.runsCleared} | 💀 ${app.profile.runsFailed}</span>
      <button id="btn-logout" class="btn-top-action">로그아웃</button>
    `;
  } else if (app.run) {
    mode = "run";
    const bagStats = getGridStats(app.run.bagGrid);
    const curHp = inCombatNow ? app.combat.player.hp : app.run.hp;
    const curMaxHp = inCombatNow ? app.combat.player.maxHp : app.run.maxHp;
    const swiftPillHtml = inCombatNow
      ? `<span class="stat-pill stat-swift-pill" title="속도(행동력/민첩) 비교: 나 ${app.combat.player.swift} vs 적 ${app.combat.getMaxEnemySwift()} (도망 성공률에 영향)">⚡ ${app.combat.player.swift} vs ${app.combat.getMaxEnemySwift()}</span>`
      : "";
    html = `
      <span class="stat-pill">❤️ ${curHp}/${curMaxHp}</span>
      ${swiftPillHtml}
      <span class="stat-pill">🔥 ${app.run.torch}%</span>
      <span class="stat-pill stat-pill-ico"><img class="top-inline-ico" src="./assets/icons/icon_gold.png" alt="" />${app.run.goldEarned.toLocaleString()}G</span>
      <button id="btn-top-map" class="btn-top-action">🗺️ 지도</button>
      <button id="btn-top-deck" class="btn-top-action hide-narrow">🃏 덱 (${getRunTotalDeckCount(app.run, app.data)})</button>
      <button id="btn-top-inventory" class="btn-primary btn-top-action">
        🎒 인벤토리 (${bagStats.usedCells}/${bagStats.totalCells})
      </button>
    `;
  }

  // 내용이 완전히 동일하면 상단 바 DOM을 건드리지 않아 클릭 깜빡임 차단
  if (app.lastTopStatusHtml === html) return;
  app.lastTopStatusHtml = html;
  topStatusEl.innerHTML = html;

  if (mode === "classSelect" || mode === "lobby") {
    const logoutBtn = topStatusEl.querySelector("#btn-logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        detachClassSelectListeners();
        app.auth = null;
        app.account = null;
        app.profile = null;
        clearPendingVictoryTransition();
        app.screen = "login";
        render();
      });
    }
  } else if (mode === "run") {
    topStatusEl.querySelector("#btn-top-map").addEventListener("click", () => {
      if (victoryTransitionCombat || isLockedModalOpen()) return;
      soundFx.playClick();
      app.inventoryOpen = false;
      app.mapOpen = !app.mapOpen;
      renderInventory();
      renderMap();
    });
    const deckBtn = topStatusEl.querySelector("#btn-top-deck");
    if (deckBtn) {
      deckBtn.addEventListener("click", () => {
        if (victoryTransitionCombat || isLockedModalOpen()) return;
        soundFx.playClick();
        app.mapOpen = false;
        renderMap();
        showDeckViewerModal({ run: app.run, data: app.data, mode: "view" });
      });
    }
    topStatusEl.querySelector("#btn-top-inventory").addEventListener("click", () => {
      if (victoryTransitionCombat || isLockedModalOpen()) return;
      app.mapOpen = false;
      app.inventoryOpen = !app.inventoryOpen;
      renderMap();
      renderInventory();
    });
  }
}

function renderMap() {
  renderMapOverlay({
    root: mapRootEl,
    run: app.run,
    data: app.data,
    isOpen: app.mapOpen,
    onClose: () => {
      soundFx.playClick();
      app.mapOpen = false;
      renderMap();
    }
  });
}

function isLockedModalOpen() {
  const modalRoot = document.getElementById("modal-root");
  return Boolean(modalRoot && !modalRoot.classList.contains("hidden") && modalRoot.dataset.lockedModal === "true");
}

function isAnyOverlayOpen() {
  const modalRoot = document.getElementById("modal-root");
  const modalOpen = modalRoot && !modalRoot.classList.contains("hidden");
  return Boolean(app.mapOpen || app.inventoryOpen || app.lootSession || modalOpen);
}

function closeLootSessionAndRender() {
  if (app.lootSession && app.lootSession.cell && app.lootSession.cell.lootContainer) {
    const left = app.lootSession.cell.lootContainer.items || [];
    if (left.length === 0) {
      app.lootSession.cell.lootContainer = null;
    }
  }
  stopLootSearchLoop();
  app.lootSession = null;
  renderLoot();
  render();
}

function renderLoot() {
  if (!lootRootEl) return;
  if (!app.run || !app.lootSession) {
    stopLootSearchLoop();
    lootRootEl.classList.add("hidden");
    lootRootEl.innerHTML = "";
    return;
  }

  const session = app.lootSession;
  const container = session.cell && session.cell.lootContainer;
  if (!container) {
    closeLootSessionAndRender();
    return;
  }

  const stripMeta = (it) => {
    const { lootUid, revealed, revealMs, ...clean } = it;
    return clean;
  };

  renderLootScreen({
    root: lootRootEl,
    run: app.run,
    data: app.data,
    lootSession: session,
    onTakeItem: (lootUid) => {
      const idx = container.items.findIndex((i) => i.lootUid === lootUid && i.revealed);
      if (idx === -1) return;
      const target = container.items[idx];
      if (!canAddItemToGrid(app.run.bagGrid, target)) {
        soundFx.playClassSelect("locked");
        return;
      }
      addItemToGrid(app.run.bagGrid, stripMeta(target));
      container.items.splice(idx, 1);
      if (app.run.selectedInv && app.run.selectedInv.zone === "loot" && app.run.selectedInv.lootUid === lootUid) {
        app.run.selectedInv = null;
      }
      soundFx.playLoot();
      updateBurdenCards(app.run);
      if (app.screen === "dungeon") render();
      else renderTopStatus();
      renderLoot();
    },
    onTakeToSafe: (lootUid) => {
      const idx = container.items.findIndex((i) => i.lootUid === lootUid && i.revealed);
      if (idx === -1) return;
      const target = container.items[idx];
      if (!target.safeAllowed || !canAddItemToGrid(app.run.safeGrid, target)) {
        soundFx.playClassSelect("locked");
        return;
      }
      addItemToGrid(app.run.safeGrid, stripMeta(target));
      container.items.splice(idx, 1);
      if (app.run.selectedInv && app.run.selectedInv.zone === "loot" && app.run.selectedInv.lootUid === lootUid) {
        app.run.selectedInv = null;
      }
      soundFx.playLoot();
      if (app.screen === "dungeon") render();
      else renderTopStatus();
      renderLoot();
    },
    onTakeAll: () => {
      let addedAny = false;
      const kept = [];
      container.items.forEach((it) => {
        if (it.revealed && canAddItemToGrid(app.run.bagGrid, it)) {
          addItemToGrid(app.run.bagGrid, stripMeta(it));
          addedAny = true;
        } else {
          kept.push(it);
        }
      });
      container.items = kept;
      if (app.run.selectedInv && app.run.selectedInv.zone === "loot") {
        app.run.selectedInv = null;
      }
      if (addedAny) {
        soundFx.playLoot();
        updateBurdenCards(app.run);
        if (app.screen === "dungeon") render();
        else renderTopStatus();
      }
      renderLoot();
    },
    onSelectBagItem: (sel) => {
      app.run.selectedInv = sel;
      renderLoot();
    },
    onBagAction: (act) => {
      handleInvAction(act);
      renderLoot();
    },
    onBagDragMove: (payload) => {
      handleInvDragMove(payload);
      renderLoot();
    },
    onBagDragMerge: (payload) => {
      handleInvDragMerge(payload);
      renderLoot();
    },
    onClose: closeLootSessionAndRender
  });
}

function openLootScreenForCell(cell, { title, subtitle, extraHtml = "" } = {}) {
  if (!cell || !cell.lootContainer) return;
  app.mapOpen = false;
  app.inventoryOpen = false;
  renderMap();
  renderInventory();
  app.lootSession = {
    cell,
    title: title || cell.lootContainer.title || "🎁 전리품 확인",
    subtitle: subtitle || cell.lootContainer.subtitle || "",
    extraHtml
  };
  renderLoot();
}

function openTreasureChestInCell(cell) {
  if (!cell || cell.type !== "treasure" || cell.chestGuarded || cell.chestOpened) return;
  cell.chestOpened = true;
  const chestItems = rollTreasureChestLootBundle({
    data: app.data,
    floor: app.run.floor,
    classId: app.run.classId,
    mode: app.run.mode
  });
  const existing = (cell.lootContainer && Array.isArray(cell.lootContainer.items)) ? cell.lootContainer.items : [];
  cell.lootContainer = {
    title: existing.length > 0 ? "🧰 보물상자 & 전투 전리품" : "🧰 보물상자 개봉!",
    subtitle: "수호 몬스터 처치 후 개방 · 등급이 높을수록 확인 시간이 길어집니다",
    items: [...existing, ...chestItems]
  };
  pushRunLog(app.run, "🧰 잠겨 있던 보물상자를 열어 전리품을 확인합니다!");
  render();
  openLootScreenForCell(cell, {
    extraHtml: "<p>✨ 보물상자에서 값진 전리품이 쏟아져 나왔습니다!</p>"
  });
}

function renderInventory() {
  renderInventoryOverlay({
    root: invRootEl,
    profile: app.profile,
    run: app.run,
    data: app.data,
    isOpen: app.inventoryOpen,
    readOnly: app.screen === "combat",
    onClose: () => {
      app.inventoryOpen = false;
      render();
      if (app.pendingLootSession) {
        const reopenSess = app.pendingLootSession;
        app.pendingLootSession = null;
        app.lootSession = reopenSess;
        renderLoot();
      } else if (app.pendingLootModal) {
        const reopen = app.pendingLootModal;
        app.pendingLootModal = null;
        promptLootModal(reopen);
      }
    },
    onSelectInv: (sel) => {
      app.run.selectedInv = sel;
      renderInventory();
    },
    onInvAction: handleInvAction,
    onDragMove: handleInvDragMove,
    onDragMerge: handleInvDragMerge,
    onDragEquip: ({ fromZone, uid, fromSlotKey, slotKey }) => {
      if (isBeltSlotKey(slotKey) && (fromZone === "bag" || fromZone === "safe")) {
        equipBeltFromGridInRun(fromZone, uid, slotKey);
      } else if (fromZone === "bag") {
        equipBagItemInRun(uid, slotKey);
      } else if (fromZone === "equip" && fromSlotKey) {
        moveEquippedInRun(fromSlotKey, slotKey);
      }
    },
    onDragUnequip: ({ slotKey, toZone, spot }) => {
      if (isBeltSlotKey(slotKey)) {
        unequipBeltToGridInRun(slotKey, toZone, spot);
      } else if (toZone === "bag") {
        unequipSlotToBagInRun(slotKey, spot);
      }
    },
    onSwitchWeaponSet: (setNum) => {
      switchWeaponSetInRun(setNum);
    }
  });
}

function openCharacterScreen(from = "login") {
  const chars = app.account.characters || [];
  const active = getActiveCharacter(app.account);
  const defaultCls = app.data.classes[0];
  app.classSelectState = {
    mode: chars.length > 0 ? "roster" : "create",
    selectedCharId: active ? active.id : null,
    selectedClassId: defaultCls.id,
    draftGender: (active && active.gender) || "male",
    draftName: (defaultCls.suggestedNames && defaultCls.suggestedNames[0]) || "",
    from
  };
  app.screen = "classSelect";
  render();
}

function getCurrentViewKey() {
  if (app.screen === "lobby") return `lobby:${app.lobbyState.tab}`;
  if (app.screen === "classSelect") return `classSelect:${app.classSelectState.mode}`;
  return app.screen;
}

function render() {
  if (app.screen !== "classSelect") {
    detachClassSelectListeners();
  }
  if (app.screen !== "dungeon") {
    detachDungeonListeners();
  }
  if (app.screen !== "combat") {
    detachCombatListeners();
  }

  const nextViewKey = getCurrentViewKey();
  const isViewChanged = app.lastViewKey !== nextViewKey;
  const savedScrollTop = isViewChanged ? 0 : rootEl.scrollTop;
  app.lastViewKey = nextViewKey;

  renderTopStatus();

  if (app.screen === "login") {
    app.inventoryOpen = false;
    app.mapOpen = false;
    renderInventory();
    renderMap();
    renderLogin({
      root: rootEl,
      onLoginSuccess: (session) => {
        app.auth = session;
        app.account = loadAccount(session.userId, app.data);
        app.profile = getActiveCharacter(app.account);
        if (app.screenMgr) app.screenMgr.requestFullscreen();
        openCharacterScreen("login");
      }
    });
  } else if (app.screen === "classSelect") {
    app.inventoryOpen = false;
    app.mapOpen = false;
    renderInventory();
    renderMap();
    renderClassSelect({
      root: rootEl,
      account: app.account,
      data: app.data,
      uiState: app.classSelectState,
      from: app.classSelectState.from,
      animateEnter: isViewChanged,
      onStateChange: render,
      onEnterLobby: (charId) => {
        app.account.activeCharacterId = charId;
        saveAccount(app.account);
        app.profile = getActiveCharacter(app.account);
        app.lobbyState.tab = "hub";
        app.lobbyState.selectedMenu = "pve";
        app.screen = "lobby";
        render();
      },
      onChangeGender: (charId, gender) => {
        const target = (app.account.characters || []).find((c) => c.id === charId);
        if (!target) return;
        target.gender = gender === "female" ? "female" : "male";
        saveAccount(app.account);
        if (app.profile && app.profile.id === charId) {
          app.profile.gender = target.gender;
        }
        render();
      },
      onCreateCharacter: (classId, name, gender = "male") => {
        const created = addCharacterToAccount(app.account, classId, name, app.data, gender);
        if (!created) return;
        app.profile = created;
        app.lobbyState.tab = "hub";
        app.lobbyState.selectedMenu = "pve";
        app.screen = "lobby";
        render();
      },
      onDeleteCharacter: (char) => {
        showModal({
          title: "🗑️ 캐릭터 삭제 확인",
          bodyHtml: `
            <p><strong>${char.name}</strong> 캐릭터를 정말 삭제하시겠습니까?</p>
            <p class="muted" style="margin-top:6px;">
              보유 골드(${char.gold}G), 창고 장비, 하이드아웃 증축 및 재료가 영구적으로 삭제됩니다.
            </p>
          `,
          actions: [
            { label: "취소" },
            {
              label: "영구 삭제",
              className: "btn-danger",
              onClick: () => {
                deleteCharacterFromAccount(app.account, char.id);
                app.profile = getActiveCharacter(app.account);
                openCharacterScreen(app.account.characters.length > 0 ? app.classSelectState.from : "login");
              }
            }
          ]
        });
      },
      onBack: () => {
        if (app.classSelectState.from === "lobby" && app.profile) {
          app.screen = "lobby";
        } else {
          app.auth = null;
          app.account = null;
          app.profile = null;
          app.screen = "login";
        }
        render();
      }
    });
  } else if (app.screen === "lobby") {
    app.inventoryOpen = false;
    app.mapOpen = false;
    renderInventory();
    renderMap();
    renderLobby({
      root: rootEl,
      profile: app.profile,
      data: app.data,
      lobbyState: app.lobbyState,
      animateEnter: isViewChanged,
      onStartRun: startDungeonRun,
      onOpenClassSelect: () => openCharacterScreen("lobby"),
      onProfileChange: render
    });
  } else if (app.screen === "dungeon") {
    renderDungeon({
      root: rootEl,
      run: app.run,
      profile: app.profile,
      data: app.data,
      onMoveRoom: handleMoveRoom,
      onUseCurrentRoom: () => {
        const { r, c } = app.run.map.playerPos;
        triggerRoomEvent(app.run.map.grid[r][c]);
      },
      onOpenRoomLoot: (cell) => {
        openLootScreenForCell(cell);
      },
      onOpenTreasureChest: (cell) => {
        openTreasureChestInCell(cell);
      },
      onOpenMap: () => {
        app.inventoryOpen = false;
        app.mapOpen = !app.mapOpen;
        renderInventory();
        renderMap();
      },
      onOpenInventory: () => {
        app.mapOpen = false;
        app.inventoryOpen = true;
        renderMap();
        renderInventory();
      },
      onOpenDeck: () => {
        app.mapOpen = false;
        renderMap();
        soundFx.playClick();
        showDeckViewerModal({ run: app.run, data: app.data, mode: "view" });
      },
      onUseBeltSlot: (beltSlotKey) => {
        confirmAndUseDungeonBeltSlot(beltSlotKey);
      },
      animateEnter: isViewChanged,
      isOverlayActive: isAnyOverlayOpen
    });
    renderInventory();
    renderMap();
  } else if (app.screen === "combat") {
    renderCombat({
      root: rootEl,
      combat: app.combat,
      profile: app.profile,
      onPlayCard: (uid, targetUid = null) => {
        app.combat.playCard(uid, targetUid);
        handleCombatUpdate();
      },
      onUseSkill: (sid) => {
        soundFx.playSteel();
        app.combat.useSkill(sid);
        handleCombatUpdate();
      },
      onSelectTarget: (targetUid) => {
        if (app.combat && app.combat.selectTarget(targetUid)) {
          render();
        }
      },
      onFlee: () => {
        const res = app.combat.attemptFlee();
        if (res.attempted) {
          if (res.success) soundFx.playFleeSuccess();
          else soundFx.playFleeFail();
          handleCombatUpdate();
        }
      },
      onSmokeEscape: () => {
        app.combat.triggerSmokeEscape();
        handleCombatUpdate();
      },
      onUsePotion: (potionId) => {
        const res = app.combat.useCombatPotion(potionId);
        if (res.ok) {
          saveProfile(app.profile);
          soundFx.playLoot();
          renderTopStatus();
          handleCombatUpdate();
        }
        return res;
      },
      onEndTurn: () => {
        app.combat.endPlayerTurn();
        handleCombatUpdate();
      }
    });
    renderInventory();
    renderMap();
  }

  if (!isViewChanged && savedScrollTop > 0) {
    rootEl.scrollTop = savedScrollTop;
  }
}

function startDungeonRun(mode = "normal") {
  const chosenMode = mode || app.lobbyState.dungeonMode || "normal";
  const check = checkDungeonEntry(app.profile, app.data, chosenMode);
  if (!check.ok) {
    soundFx.playClassSelect("locked");
    showModal({
      title: "🔒 던전 입장 조건 미충족",
      bodyHtml: `<p>${check.reason}</p>`,
      actions: [
        {
          label: "🎒 인벤토리에서 장비 조정",
          className: "btn-primary",
          onClick: () => {
            app.lobbyState.tab = "inventory";
            render();
          }
        },
        { label: "확인" }
      ]
    });
    return;
  }
  app.run = createDungeonRun(app.profile, app.data, chosenMode);
  preloadCardArtIds(app.run.deckIds, app.data);
  preloadFloor1MoveBackgrounds();
  preloadCombatAssets(app.data, { floor: app.run.floor, delayMs: 1200 });
  app.inventoryOpen = false;
  app.mapOpen = false;
  app.lootSession = null;
  app.pendingLootSession = null;
  renderLoot();
  app.screen = "dungeon";
  if (app.screenMgr) app.screenMgr.requestFullscreen();
  render();
}

function syncRunEquipmentStats() {
  // v1.04 장비 교체·무기 스왑 시 덱 카드는 유지하고 능력치 · 무기 공명 · 무게 한도만 즉시 갱신

  const prevMaxHp = app.run.maxHp;
  app.run.equipStats = calcCharacterTotalStats(app.profile, app.data);
  app.run.maxHp = calcBaseMaxHp(app.profile, app.data);
  const diff = app.run.maxHp - prevMaxHp;
  app.run.hp = Math.max(1, Math.min(app.run.maxHp, app.run.hp + Math.max(0, diff)));
  app.run.hasShield = hasShieldEquipped(app.profile, app.data);
  app.run.weaponResonances = getActiveWeaponResonances(app.profile, app.data);

  app.run.perkBonuses = calcPerkTreeBonuses(app.profile, app.data);
  const packBonus = app.run.perkBonuses.bonusWeight || 0;
  const hoWeight = (app.run.hideoutBonuses && app.run.hideoutBonuses.bonusWeight) || 0;
  app.run.maxWeight = BASE_MAX_WEIGHT + packBonus + hoWeight + (app.run.equipStats.bonusWeight || 0);
  saveProfile(app.profile);
}

function makeBagEquipPayload(inst) {
  return {
    kind: "equipment",
    instId: inst.instId,
    id: inst.id,
    name: inst.name,
    icon: getSlotIcon(inst.slot),
    slot: inst.slot,
    twoHanded: Boolean(inst.twoHanded),
    canOffhand: Boolean(inst.canOffhand),
    allowedClasses: Array.isArray(inst.allowedClasses) ? [...inst.allowedClasses] : null,
    visualArchetype: inst.visualArchetype || null,
    modularMaterial: inst.modularMaterial || null,
    armorPen: inst.armorPen || 0,
    rarity: inst.rarity,
    affixes: Array.isArray(inst.affixes) ? inst.affixes : [],
    freeBasic: Boolean(inst.freeBasic),
    maxStack: 1,
    qty: 1,
    w: inst.w,
    h: inst.h,
    weight: inst.weight,
    value: inst.value,
    safeAllowed: false,
    desc: inst.desc
  };
}

function switchWeaponSetInRun(setNum) {
  if (!app.run || app.screen === "combat") return;
  const nextSet = setNum === 2 ? 2 : 1;
  if (app.profile.activeWeaponSet === nextSet) return;
  app.profile.activeWeaponSet = nextSet;
  syncRunEquipmentStats();
  updateBurdenCards(app.run);
  soundFx.playSteel();
  render();
}

function equipBeltFromGridInRun(fromZone, uid, preferredSlotKey = null) {
  if (!app.run || app.screen === "combat") return false;
  const srcGrid = fromZone === "safe" ? app.run.safeGrid : app.run.bagGrid;
  const item = srcGrid.items.find((i) => i.uid === uid);
  if (!item) return false;
  const beltKey = getConsumableBeltSlot(item);
  if (!beltKey) return false;
  if (preferredSlotKey && preferredSlotKey !== beltKey) {
    soundFx.playClassSelect("locked");
    return false;
  }
  if (!app.profile.belt) app.profile.belt = { belt_potion: null, belt_oil: null };
  const cur = getBeltSlotInstance(app.profile, beltKey, app.data);
  const maxS = item.maxStack || 3;
  const srcQty = Math.max(1, item.qty || 1);

  if (cur && cur.id === item.id) {
    const room = Math.max(0, maxS - cur.qty);
    if (room <= 0) {
      soundFx.playClassSelect("locked");
      return false;
    }
    const moved = Math.min(room, srcQty);
    app.profile.belt[beltKey] = { id: cur.id, qty: cur.qty + moved };
    if (srcQty - moved <= 0) {
      removeItemFromGrid(srcGrid, item.uid);
    } else {
      item.qty = srcQty - moved;
    }
  } else {
    removeItemFromGrid(srcGrid, item.uid);
    if (cur) {
      const targetReturnGrid = fromZone === "safe" && cur.safeAllowed ? app.run.safeGrid : app.run.bagGrid;
      const placed = addItemToGrid(targetReturnGrid, { ...cur });
      if (!placed) {
        addItemToGrid(srcGrid, { ...item });
        soundFx.playClassSelect("locked");
        return false;
      }
    }
    const equipQty = Math.min(maxS, srcQty);
    app.profile.belt[beltKey] = { id: item.id, qty: equipQty };
    if (srcQty > equipQty) {
      addItemToGrid(srcGrid, { ...item, qty: srcQty - equipQty });
    }
  }
  app.run.belt = app.profile.belt;
  app.run.selectedInv = { zone: "equip", slotKey: beltKey };
  updateBurdenCards(app.run);
  saveProfile(app.profile);
  soundFx.playLoot();
  render();
  return true;
}

function unequipBeltToGridInRun(slotKey, toZone = "bag", targetSpot = null) {
  if (!app.run || app.screen === "combat") return false;
  const bItem = getBeltSlotInstance(app.profile, slotKey, app.data);
  if (!bItem) return false;
  if (toZone === "safe" && !bItem.safeAllowed) {
    soundFx.playClassSelect("locked");
    return false;
  }
  const dstGrid = toZone === "safe" ? app.run.safeGrid : app.run.bagGrid;
  let placed = null;
  if (targetSpot) {
    placed = {
      ...bItem,
      uid: Date.now() + Math.floor(Math.random() * 10000),
      x: targetSpot.x,
      y: targetSpot.y,
      w: targetSpot.w,
      h: targetSpot.h,
      rotated: Boolean(targetSpot.autoRotated)
    };
    dstGrid.items.push(placed);
  } else {
    placed = addItemToGrid(dstGrid, { ...bItem });
    if (!placed) {
      soundFx.playClassSelect("locked");
      return false;
    }
  }
  app.profile.belt[slotKey] = null;
  app.run.belt = app.profile.belt;
  app.run.selectedInv = { zone: toZone, uid: placed.uid };
  updateBurdenCards(app.run);
  saveProfile(app.profile);
  soundFx.playClick();
  render();
  return true;
}

function equipBagItemInRun(bagUid, preferredSlotKey = null) {
  if (!app.run || app.screen === "combat") return false;
  const item = app.run.bagGrid.items.find((i) => i.uid === bagUid);
  if (!item || item.kind !== "equipment") return false;
  const newDef = app.data.itemMap[item.id];
  if (!newDef) return false;

  let targetSlot = preferredSlotKey;
  if (!targetSlot) {
    if (newDef.slot === "weapon") {
      targetSlot = app.profile.activeWeaponSet === 2 ? "weapon2" : "weapon";
    } else if (newDef.slot === "offhand") {
      targetSlot = app.profile.activeWeaponSet === 2 ? "offhand2" : "offhand";
    } else if (newDef.slot === "ring") {
      targetSlot = !app.profile.equipped.ring ? "ring" : !app.profile.equipped.ring2 ? "ring2" : "ring";
    } else {
      targetSlot = newDef.slot;
    }
  }

  if (!canEquipItemToSlot({ kind: "equipment", ...newDef }, targetSlot, app.profile.classId)) { soundFx.playClassSelect("locked"); return false; }

  // 교체로 인해 가방으로 돌아올 기존 장착 아이템 목록 수집
  const toReturn = [];
  const setNum = getSlotSetNum(targetSlot);
  if (setNum > 0) {
    const { mainKey, offKey } = getWeaponSetKeys(setNum);
    const prevMain = getEquippedSlotInstance(app.profile, mainKey, app.data);
    const prevOff = getEquippedSlotInstance(app.profile, offKey, app.data);
    const isOffTarget = targetSlot === offKey;
    if (newDef.slot === "weapon" && newDef.twoHanded) {
      if (prevMain) toReturn.push({ key: mainKey, inst: prevMain });
      if (prevOff) toReturn.push({ key: offKey, inst: prevOff });
    } else if (isOffTarget) {
      if (prevMain && prevMain.twoHanded) toReturn.push({ key: mainKey, inst: prevMain });
      if (prevOff) toReturn.push({ key: offKey, inst: prevOff });
    } else {
      if (prevMain) toReturn.push({ key: mainKey, inst: prevMain });
    }
  } else {
    const prevInst = getEquippedSlotInstance(app.profile, targetSlot, app.data);
    if (prevInst) toReturn.push({ key: targetSlot, inst: prevInst });
  }

  // 가방에서 새 장비를 꺼낸 뒤, 돌아올 기존 장비들이 전부 들어가는지 트랜잭션 검증
  removeItemFromGrid(app.run.bagGrid, item.uid);
  const addedUids = [];
  let allFit = true;
  for (const entry of toReturn) {
    const placed = addItemToGrid(app.run.bagGrid, makeBagEquipPayload(entry.inst));
    if (!placed) {
      allFit = false;
      break;
    }
    addedUids.push(placed.uid);
  }

  if (!allFit) {
    // 롤백
    addedUids.forEach((u) => removeItemFromGrid(app.run.bagGrid, u));
    addItemToGrid(app.run.bagGrid, item);
    soundFx.playClassSelect("locked");
    showModal({
      title: "🎒 가방 공간 부족",
      bodyHtml: "<p>기존 장착 장비를 넣을 가방 빈 칸이 부족합니다. 가방을 비우거나 자동정리 후 교체해 주세요.</p>",
      actions: [{ label: "확인", className: "btn-primary" }]
    });
    return false;
  }

  // 장착 확정
  const newInstObj = {
    instId: item.instId || `run_${Date.now().toString(36)}`,
    id: newDef.id,
    rarity: item.rarity || newDef.rarity,
    affixes: Array.isArray(item.affixes) ? item.affixes : []
  };

  if (setNum > 0) {
    const { mainKey, offKey } = getWeaponSetKeys(setNum);
    const isOffTarget = targetSlot === offKey;
    if (newDef.slot === "weapon" && newDef.twoHanded) {
      app.profile.equipped[mainKey] = newInstObj;
      app.profile.equipped[offKey] = null;
    } else if (isOffTarget) {
      const curMain = getEquippedSlotInstance(app.profile, mainKey, app.data);
      if (curMain && curMain.twoHanded) app.profile.equipped[mainKey] = null;
      app.profile.equipped[offKey] = newInstObj;
    } else {
      app.profile.equipped[mainKey] = newInstObj;
    }
  } else {
    app.profile.equipped[targetSlot] = newInstObj;
  }

  syncRunEquipmentStats();
  app.run.selectedInv = null;
  updateBurdenCards(app.run);
  soundFx.playSteel();
  render();
  return true;
}

function moveEquippedInRun(fromSlotKey, toSlotKey) {
  if (!app.run || app.screen === "combat") return false;
  const srcInst = getEquippedSlotInstance(app.profile, fromSlotKey, app.data);
  if (!srcInst || !canEquipItemToSlot({ kind: "equipment", ...srcInst }, toSlotKey, app.profile.classId)) { soundFx.playClassSelect("locked"); return false; }

  if (fromSlotKey === toSlotKey) return false;
  const toSetNum = getSlotSetNum(toSlotKey);
  if (toSetNum > 0 && toSetNum === getSlotSetNum(fromSlotKey) && !srcInst.canOffhand) return false;

  const srcObj = {
    instId: srcInst.instId,
    id: srcInst.id,
    rarity: srcInst.rarity,
    affixes: Array.isArray(srcInst.affixes) ? srcInst.affixes : []
  };

  if (toSetNum > 0) {
    const { mainKey, offKey } = getWeaponSetKeys(toSetNum);
    const dstMain = getEquippedSlotInstance(app.profile, mainKey, app.data);
    const dstOff = getEquippedSlotInstance(app.profile, offKey, app.data);
    const toReturn = [];
    const isOffTarget = toSlotKey === offKey;
    if (srcInst.slot === "weapon" && srcInst.twoHanded) {
      if (dstMain && fromSlotKey !== mainKey) toReturn.push(dstMain);
      if (dstOff && fromSlotKey !== offKey) toReturn.push(dstOff);
    } else if (isOffTarget) {
      if (dstMain && dstMain.twoHanded && fromSlotKey !== mainKey) toReturn.push(dstMain);
      if (dstOff && fromSlotKey !== offKey) toReturn.push(dstOff);
    } else {
      if (dstMain && fromSlotKey !== mainKey) toReturn.push(dstMain);
    }

    const addedUids = [];
    let allFit = true;
    for (const rInst of toReturn) {
      const placed = addItemToGrid(app.run.bagGrid, makeBagEquipPayload(rInst));
      if (!placed) { allFit = false; break; }
      addedUids.push(placed.uid);
    }
    if (!allFit) {
      addedUids.forEach((u) => removeItemFromGrid(app.run.bagGrid, u));
      soundFx.playClassSelect("locked");
      return false;
    }

    app.profile.equipped[fromSlotKey] = null;
    if (srcInst.slot === "weapon" && srcInst.twoHanded) {
      app.profile.equipped[mainKey] = srcObj;
      app.profile.equipped[offKey] = null;
    } else if (isOffTarget) {
      const curMain = getEquippedSlotInstance(app.profile, mainKey, app.data);
      if (curMain && curMain.twoHanded) app.profile.equipped[mainKey] = null;
      app.profile.equipped[offKey] = srcObj;
    } else {
      app.profile.equipped[mainKey] = srcObj;
    }
  } else {
    const dstRaw = app.profile.equipped[toSlotKey] || null;
    app.profile.equipped[toSlotKey] = srcObj;
    app.profile.equipped[fromSlotKey] = dstRaw;
  }

  syncRunEquipmentStats();
  app.run.selectedInv = null;
  updateBurdenCards(app.run);
  soundFx.playSteel();
  render();
  return true;
}

function unequipSlotToBagInRun(slotKey, targetSpot = null) {
  if (!app.run || app.screen === "combat") return false;
  const eqInst = getEquippedSlotInstance(app.profile, slotKey, app.data);
  if (!eqInst) return false;

  const spot = targetSpot || findAutoPlacement(app.run.bagGrid, eqInst.w, eqInst.h);
  if (!spot) {
    soundFx.playClassSelect("locked");
    showModal({
      title: "🎒 가방 공간 부족",
      bodyHtml: "<p>장착 장비를 해제할 가방 빈 칸이 부족합니다.</p>",
      actions: [{ label: "확인", className: "btn-primary" }]
    });
    return false;
  }

  const placed = addItemToGrid(app.run.bagGrid, {
    kind: "equipment",
    instId: eqInst.instId,
    id: eqInst.id,
    name: eqInst.name,
    icon: getSlotIcon(eqInst.slot),
    slot: eqInst.slot,
    twoHanded: Boolean(eqInst.twoHanded),
    visualArchetype: eqInst.visualArchetype || null,
    armorPen: eqInst.armorPen || 0,
    rarity: eqInst.rarity,
    affixes: Array.isArray(eqInst.affixes) ? eqInst.affixes : [],
    freeBasic: Boolean(eqInst.freeBasic),
    maxStack: 1,
    qty: 1,
    w: spot.w,
    h: spot.h,
    weight: eqInst.weight,
    value: eqInst.value,
    safeAllowed: false,
    desc: eqInst.desc
  });
  if (!placed) return false;
  placed.x = spot.x;
  placed.y = spot.y;
  placed.rotated = Boolean(spot.autoRotated);

  app.profile.equipped[slotKey] = null;
  syncRunEquipmentStats();
  app.run.selectedInv = { zone: "bag", uid: placed.uid };
  updateBurdenCards(app.run);
  soundFx.playSteel();
  render();
  return true;
}

function handleInvDragMerge({ fromZone, srcUid, toZone, targetUid }) {
  if (!app.run || app.screen === "combat") return;
  const fromGrid = fromZone === "bag" ? app.run.bagGrid : app.run.safeGrid;
  const toGrid = toZone === "bag" ? app.run.bagGrid : app.run.safeGrid;

  if (mergeStackItems(fromGrid, srcUid, toGrid, targetUid)) {
    app.run.selectedInv = { zone: toZone, uid: targetUid };
    updateBurdenCards(app.run);
    soundFx.playLoot();
    render();
  }
}

function handleInvDragMove({ fromZone, uid, toZone, spot }) {
  if (!app.run || app.screen === "combat") return;
  const fromGrid = fromZone === "bag" ? app.run.bagGrid : app.run.safeGrid;
  const toGrid = toZone === "bag" ? app.run.bagGrid : app.run.safeGrid;

  if (fromZone === toZone) {
    if (moveItemToSpot(fromGrid, uid, spot)) {
      app.run.selectedInv = { zone: toZone, uid };
      soundFx.playClick();
      render();
    }
    return;
  }

  const item = fromGrid.items.find((i) => i.uid === uid);
  if (!item) return;
  if (toZone === "safe" && !item.safeAllowed) return;

  removeItemFromGrid(fromGrid, uid);
  const movedItem = {
    ...item,
    x: spot.x,
    y: spot.y,
    w: spot.w,
    h: spot.h,
    rotated: spot.autoRotated ? !item.rotated : Boolean(item.rotated)
  };
  toGrid.items.push(movedItem);
  app.run.selectedInv = { zone: toZone, uid: movedItem.uid };
  updateBurdenCards(app.run);
  soundFx.playClick();
  render();
}


function confirmAndUseDungeonBeltSlot(beltSlotKey) {
  if (!app.run || app.screen !== "dungeon" || !isBeltSlotKey(beltSlotKey)) return;
  const bItem = getBeltSlotInstance(app.profile, beltSlotKey, app.data);
  if (!bItem) return;

  const rate = (app.run.hideoutBonuses && app.run.hideoutBonuses.consumableBonusRate) || 1.0;
  const isPot = getConsumableBeltSlot(bItem) === "belt_potion";
  const effAmt = Math.round((isPot ? (bItem.healAmount || 18) : (bItem.torchAmount || 35)) * rate);

  if (isPot && app.run.hp >= app.run.maxHp) {
    soundFx.playClassSelect("locked");
    showModal({
      title: `🧪 ${bItem.name}`,
      bodyHtml: `<p>체력이 이미 최대치(<strong>${app.run.hp}/${app.run.maxHp}</strong>)여서 치유 물약을 사용할 수 없습니다.</p>`,
      actions: [{ label: "확인", className: "btn-primary" }]
    });
    return;
  }
  if (!isPot && app.run.torch >= 100) {
    soundFx.playClassSelect("locked");
    showModal({
      title: `🔥 ${bItem.name}`,
      bodyHtml: `<p>횃불 밝기가 이미 <strong>100%</strong>여서 횃불 기름을 사용할 수 없습니다.</p>`,
      actions: [{ label: "확인", className: "btn-primary" }]
    });
    return;
  }

  const curVal = isPot ? app.run.hp : app.run.torch;
  const maxVal = isPot ? app.run.maxHp : 100;
  const afterVal = Math.min(maxVal, curVal + effAmt);
  const actualGain = Math.max(0, afterVal - curVal);
  const overflow = Math.max(0, curVal + effAmt - maxVal);
  const unit = isPot ? " HP" : "%";

  const overflowWarnHtml =
    overflow > 0
      ? `<p class="belt-overheal-warn">⚠️ 회복량(+${effAmt}${unit})이 최대치(${maxVal}${unit})를 넘어 <strong>초과분 ${overflow}${unit}는 버려집니다.</strong></p>`
      : "";

  soundFx.playClick();
  showModal({
    title: `${isPot ? "🧪" : "🔥"} ${bItem.name} 사용 (3번 벨트)`,
    bodyHtml: `
      <p>${bItem.desc}</p>
      <p style="margin-top:8px;">
        ${isPot ? "❤️ 체력" : "🔥 횃불"}: <strong>${curVal}/${maxVal}</strong> → <strong style="color:var(--accent-emerald);">${afterVal}/${maxVal}</strong> (+${actualGain}${unit})
      </p>
      ${overflowWarnHtml}
      <p class="muted" style="margin-top:6px;font-size:0.74rem;">남은 수량: ×${bItem.qty} (소진 시 인벤토리에서 자동 보충)</p>
    `,
    actions: [
      { label: "취소" },
      {
        label: `${isPot ? "🧪" : "🔥"} 사용하기`,
        className: "btn-primary",
        onClick: () => {
          const liveItem = getBeltSlotInstance(app.profile, beltSlotKey, app.data);
          if (!liveItem) return;
          if (isPot) {
            const before = app.run.hp;
            app.run.hp = Math.min(app.run.maxHp, app.run.hp + effAmt);
            pushRunLog(app.run, `🧪 [${liveItem.name}] 사용! 체력 +${app.run.hp - before} 회복 (${app.run.hp}/${app.run.maxHp})`);
          } else {
            const before = app.run.torch;
            app.run.torch = Math.min(100, app.run.torch + effAmt);
            pushRunLog(app.run, `🔥 [${liveItem.name}] 사용! 횃불 +${app.run.torch - before}% 복원 (${app.run.torch}%)`);
          }
          if (liveItem.qty <= 1) {
            app.profile.belt[beltSlotKey] = null;
            app.run.belt = app.profile.belt;
            const refilled = autoRefillBeltSlotFromRun(app.run, beltSlotKey, app.data, liveItem.id);
            if (refilled) {
              pushRunLog(app.run, `🔄 [${refilled.name} ×${refilled.qty}] 인벤토리에서 3번 벨트에 자동 장착했습니다.`);
            }
          } else {
            app.profile.belt[beltSlotKey] = { id: liveItem.id, qty: liveItem.qty - 1 };
            app.run.belt = app.profile.belt;
          }
          updateBurdenCards(app.run);
          saveProfile(app.profile);
          soundFx.playLoot();
          render();
        }
      }
    ]
  });
}

function handleInvAction(action) {
  if (!app.run || app.screen === "combat") return;

  if (action === "sort-bag") {
    if (autoSortGrid(app.run.bagGrid)) {
      app.run.selectedInv = null;
      updateBurdenCards(app.run);
      soundFx.playSteel();
      render();
    }
    return;
  }

  if (action === "sort-safe") {
    if (autoSortGrid(app.run.safeGrid)) {
      app.run.selectedInv = null;
      soundFx.playSteel();
      render();
    }
    return;
  }

  const sel = app.run.selectedInv;
  if (!sel) return;

  if (action === "unequip-to-bag" && sel.zone === "equip") {
    if (isBeltSlotKey(sel.slotKey)) {
      unequipBeltToGridInRun(sel.slotKey, "bag");
    } else {
      unequipSlotToBagInRun(sel.slotKey);
    }
    return;
  }
  if (action === "use-belt" && sel.zone === "equip" && isBeltSlotKey(sel.slotKey)) {
    const bItem = getBeltSlotInstance(app.profile, sel.slotKey, app.data);
    if (!bItem) return;
    const bRate = (app.run.hideoutBonuses && app.run.hideoutBonuses.consumableBonusRate) || 1.0;
    const beltKind = getConsumableBeltSlot(bItem);
    if (beltKind === "belt_potion") {
      const healAmt = Math.round((bItem.healAmount || 18) * bRate);
      app.run.hp = Math.min(app.run.maxHp, app.run.hp + healAmt);
    } else if (beltKind === "belt_oil") {
      const oilAmt = Math.round((bItem.torchAmount || 35) * bRate);
      app.run.torch = Math.min(100, app.run.torch + oilAmt);
    }
    if (bItem.qty <= 1) {
      app.profile.belt[sel.slotKey] = null;
      app.run.belt = app.profile.belt;
      const refilled = autoRefillBeltSlotFromRun(app.run, sel.slotKey, app.data, bItem.id);
      if (refilled) {
        app.run.selectedInv = { zone: "equip", slotKey: sel.slotKey };
        pushRunLog(app.run, `🔄 [${refilled.name} ×${refilled.qty}] 인벤토리에서 3번 벨트에 자동 장착했습니다.`);
      } else {
        app.run.selectedInv = null;
      }
    } else {
      app.profile.belt[sel.slotKey] = { id: bItem.id, qty: bItem.qty - 1 };
      app.run.belt = app.profile.belt;
    }
    saveProfile(app.profile);
    soundFx.playClick();
    render();
    return;
  }

  const fromGrid = sel.zone === "bag" ? app.run.bagGrid : app.run.safeGrid;
  const item = fromGrid.items.find((i) => i.uid === sel.uid);
  if (!item) return;

  const rate = (app.run.hideoutBonuses && app.run.hideoutBonuses.consumableBonusRate) || 1.0;

  if (action === "equip" && sel.zone === "bag") {
    equipBagItemInRun(item.uid);
    return;
  } else if (action === "equip-s1" && sel.zone === "bag") {
    equipBagItemInRun(item.uid, item.slot === "offhand" ? "offhand" : "weapon");
    return;
  } else if (action === "equip-s1-off" && sel.zone === "bag") {
    equipBagItemInRun(item.uid, "offhand");
    return;
  } else if (action === "equip-s2" && sel.zone === "bag") {
    equipBagItemInRun(item.uid, item.slot === "offhand" ? "offhand2" : "weapon2");
    return;
  } else if (action === "equip-s2-off" && sel.zone === "bag") {
    equipBagItemInRun(item.uid, "offhand2");
    return;
  } else if (action === "rotate") {
    if (rotateItemInGrid(fromGrid, item.uid)) {
      soundFx.playClick();
      render();
    }
    return;
  } else if (action === "equip-belt") {
    equipBeltFromGridInRun(sel.zone, item.uid);
    return;
  } else if (action === "use") {
    const cSlot = getConsumableBeltSlot(item);
    const tDef = app.data && app.data.treasureMap ? app.data.treasureMap[item.id] : null;
    if (cSlot === "belt_potion") {
      const healBase = item.healAmount || (tDef && tDef.healAmount) || 18;
      const healAmt = Math.round(healBase * rate);
      app.run.hp = Math.min(app.run.maxHp, app.run.hp + healAmt);
    }
    if (cSlot === "belt_oil") {
      const oilBase = item.torchAmount || (tDef && tDef.torchAmount) || 35;
      const oilAmt = Math.round(oilBase * rate);
      app.run.torch = Math.min(100, app.run.torch + oilAmt);
    }
    const prevQty = Math.max(1, item.qty || 1);
    consumeOneFromStack(fromGrid, item.uid);
    if (prevQty <= 1) app.run.selectedInv = null;
    updateBurdenCards(app.run);
    soundFx.playClick();
  } else if (action === "to-safe") {
    if (item.safeAllowed && canAddItemToGrid(app.run.safeGrid, item)) {
      removeItemFromGrid(app.run.bagGrid, item.uid);
      addItemToGrid(app.run.safeGrid, item);
      app.run.selectedInv = null;
      soundFx.playClick();
    } else {
      showModal({
        title: "🔒 안전 보관함 공간 부족",
        bodyHtml: `<p>${app.run.safeGrid.cols}×${app.run.safeGrid.rows} 안전 보관함에 빈 자리가 부족합니다. 은신처 하이드아웃 [🔒 비밀 안전함]에서 칸수를 확장할 수 있습니다.</p>`,
        actions: [{ label: "확인", className: "btn-primary" }]
      });
    }
  } else if (action === "to-bag") {
    if (canAddItemToGrid(app.run.bagGrid, item)) {
      removeItemFromGrid(app.run.safeGrid, item.uid);
      addItemToGrid(app.run.bagGrid, item);
      app.run.selectedInv = null;
      soundFx.playClick();
    }
  } else if (action === "drop") {
    removeItemFromGrid(fromGrid, item.uid);
    const { uid: _u, x: _x, y: _y, rotated: _rot, ...cleanDrop } = item;
    const droppedLootEntry = wrapLootEntry({ ...cleanDrop, revealed: true });
    const targetCell =
      (app.lootSession && app.lootSession.cell) ||
      app.activeRoom ||
      (app.run && app.run.map && app.run.map.grid && app.run.map.playerPos
        ? app.run.map.grid[app.run.map.playerPos.r][app.run.map.playerPos.c]
        : null);
    if (targetCell && droppedLootEntry) {
      if (!targetCell.lootContainer) {
        targetCell.lootContainer = {
          title: "🎁 내려둔 전리품",
          subtitle: "버린 아이템은 이 방의 전리품칸에 보관되어 언제든 다시 주울 수 있습니다",
          items: []
        };
      }
      if (!Array.isArray(targetCell.lootContainer.items)) {
        targetCell.lootContainer.items = [];
      }
      targetCell.lootContainer.items.push(droppedLootEntry);
      if (!app.lootSession) {
        pushRunLog(app.run, `🎁 [${item.name}]을(를) 현재 방 전리품칸으로 옮겼습니다.`);
      }
    }
    app.run.selectedInv = null;
    soundFx.playClick();
  }

  updateBurdenCards(app.run);
  render();
}

function promptLootModal({ title, extraHtml = "", loot, loots, onDone }) {
  const items = Array.isArray(loots) ? loots : loot ? [loot] : [];
  if (items.length === 0) {
    if (onDone) onDone();
    return;
  }

  const remaining = items.filter((it) => !it._stowed);
  const anyUnfit = remaining.some((it) => !canAddItemToGrid(app.run.bagGrid, it));
  const bagStats = getGridStats(app.run.bagGrid);

  const rowsHtml = items
    .map((it, idx) => {
      const fits = !it._stowed && Boolean(canAddItemToGrid(app.run.bagGrid, it));
      const kindTag =
        it.kind === "material"
          ? "하이드아웃 재료"
          : it.kind === "equipment"
          ? "장비"
          : "전리품";
      return `
        <div class="loot-modal-row kind-${it.kind} ${it._stowed ? "stowed" : ""}">
          <div class="loot-row-info">
            <div>
              ${it.icon} <strong class="rarity-${it.rarity || "common"}">${it.name}</strong>
              <span class="rarity-pill rarity-${it.rarity || "common"}">${getRarityInfo(it.rarity).label}</span>
              <span class="badge">${kindTag} · ${it.w}×${it.h}칸 · 무게 ${it.weight}</span>
              ${it.safeAllowed ? '<span class="badge" style="color:var(--accent-torch);">🔒안전함</span>' : ""}
            </div>
            <p class="muted" style="font-size:0.74rem;margin-top:3px;">${it.desc}${(it.qty || 1) > 1 ? ` (×${it.qty}개)` : ""}</p>${Array.isArray(it.affixes) && it.affixes.length ? `<p style="font-size:0.7rem;color:#93c5fd;margin-top:2px;">✦ ${formatAffixList(it.affixes).join(" · ")}</p>` : ""}
          </div>
          <button
            class="btn-primary"
            style="flex-shrink:0;padding:6px 10px;font-size:0.76rem;"
            data-stow-idx="${idx}"
            ${it._stowed || !fits ? "disabled" : ""}
          >
            ${it._stowed ? "✔ 수납됨" : fits ? "가방 수납" : "공간 부족"}
          </button>
        </div>
      `;
    })
    .join("");

  const actions = [];
  if (anyUnfit) {
    actions.push({
      label: "🎒 인벤토리 비우고 다시 보기",
      onClick: () => {
        app.pendingLootModal = { title, extraHtml, loots: items, onDone };
        app.inventoryOpen = true;
        renderInventory();
      }
    });
  }

  if (remaining.length > 0) {
    actions.push({
      label: "모두 수납",
      className: "btn-primary",
      onClick: () => {
        let addedAny = false;
        items.forEach((it) => {
          if (!it._stowed && canAddItemToGrid(app.run.bagGrid, it)) {
            const { _stowed, ...cleanItem } = it;
            addItemToGrid(app.run.bagGrid, cleanItem);
            it._stowed = true;
            addedAny = true;
          }
        });
        if (addedAny) {
          soundFx.playLoot();
          updateBurdenCards(app.run);
        }
        const stillLeft = items.some((it) => !it._stowed);
        if (stillLeft) {
          promptLootModal({ title, extraHtml, loots: items, onDone });
        } else {
          onDone();
        }
      }
    });
  }

  actions.push({
    label: remaining.length === 0 ? "탐색 계속" : "남은 전리품 두고 가기",
    className: remaining.length === 0 ? "btn-primary" : "",
    onClick: onDone
  });

  showModal({
    title,
    bodyHtml: `
      ${extraHtml}
      <p class="muted" style="margin-top:4px;font-size:0.78rem;">
        현재 가방: ${bagStats.usedCells}/${bagStats.totalCells}칸 · 무게 ${bagStats.totalWeight}/${app.run.maxWeight}
      </p>
      <div class="loot-modal-list">${rowsHtml}</div>
    `,
    actions,
    onMount: (bodyEl) => {
      bodyEl.querySelectorAll("[data-stow-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.stowIdx);
          const it = items[idx];
          if (!it || it._stowed) return;
          if (canAddItemToGrid(app.run.bagGrid, it)) {
            const { _stowed, ...cleanItem } = it;
            addItemToGrid(app.run.bagGrid, cleanItem);
            it._stowed = true;
            soundFx.playLoot();
            updateBurdenCards(app.run);
            renderTopStatus();
            promptLootModal({ title, extraHtml, loots: items, onDone });
          }
        });
      });
    }
  });
}

function openDungeonMerchant(cell) {
  if (!cell.merchantOffers) {
    cell.merchantOffers = rollMerchantClassCards({
      classId: app.run.classId,
      data: app.data,
      count: 3,
      floor: app.run.floor
    });
  }

  const cls = app.data.classMap[app.run.classId] || app.data.classes[0];
  // v1.19: 던전 떠돌이 상인은 이번 던전 탐험에서 번 골드(run.goldEarned)만 사용 가능
  const runGold = Math.max(0, app.run.goldEarned || 0);
  const potDef = app.data.treasureMap.loot_potion;
  const potFits = Boolean(canAddItemToGrid(app.run.bagGrid, { kind: "treasure", ...potDef }));
  const removeCost = 30;
  const canRemove = !cell.cardRemoved && app.run.deckIds.length > 4 && runGold >= removeCost;
  const refreshCount = Math.max(0, Number(cell.merchantRefreshCount) || 0);
  const refreshCost = 15 * Math.pow(2, refreshCount);
  const canRefresh = runGold >= refreshCost;

  const accent = (cls && cls.themeColor) || "#e3963e";
  const cardsHtml = cell.merchantOffers
    .map((offer, idx) => renderMerchantCardSlotHtml(offer, idx, accent, runGold))
    .join("");

  const pngBtn = (iconFile, text) =>
    `<img class="m-btn-ico" src="./assets/icons/${iconFile}" alt="" /><span>${text}</span>`;

  showModal({
    title: `<span class="merchant-title-wrap"><img class="m-title-ico" src="./assets/icons/icon_merchant.png" alt="" /> 심연의 떠돌이 상인 (${cls.icon} ${cls.name} 전용 상품)</span>`,
    boxClass: "merchant-modal-box",
    bodyHtml: `
      <p class="merchant-gold-banner">
        <img class="m-btn-ico" src="./assets/icons/icon_gold.png" alt="" />
        탐험 보유 골드: <strong style="color:var(--accent-torch);">${runGold.toLocaleString()}G</strong>
        <span class="muted">(던전 획득 골드 전용 · 은신처 금고 제외)</span>
      </p>
      <div class="merchant-card-stage" style="--draft-accent:${accent};">${cardsHtml}</div>
      ${!potFits ? '<p class="muted" style="color:#ff8585;margin-top:6px;font-size:0.76rem;text-align:center;">⚠️ 가방이 가득 차 물약은 구매할 수 없습니다.</p>' : ""}
    `,
    actions: [
      {
        labelHtml: pngBtn("icon_refresh.png", `새로고침 (${refreshCost.toLocaleString()}G)`),
        className: "btn-merchant-refresh",
        disabled: !canRefresh,
        onClick: () => {
          if (!spendRunGold(refreshCost)) return;
          const prevSig = (cell.merchantOffers || []).map((o) => o && o.card && o.card.id).join(",");
          let nextOffers = rollMerchantClassCards({
            classId: app.run.classId,
            data: app.data,
            count: 3,
            floor: app.run.floor
          });
          for (let retry = 0; retry < 3; retry++) {
            const nextSig = nextOffers.map((o) => o && o.card && o.card.id).join(",");
            if (nextSig !== prevSig) break;
            nextOffers = rollMerchantClassCards({
              classId: app.run.classId,
              data: app.data,
              count: 3,
              floor: app.run.floor
            });
          }
          cell.merchantOffers = nextOffers;
          cell.merchantRefreshCount = refreshCount + 1;
          soundFx.playCoin();
          renderTopStatus();
          openDungeonMerchant(cell);
        }
      },
      {
        labelHtml: pngBtn("icon_card_remove.png", cell.cardRemoved ? "카드 제거 완료" : `덱 카드 제거 (${removeCost}G)`),
        className: "btn-merchant-svc",
        disabled: !canRemove,
        onClick: () => {
          showDeckViewerModal({
            run: app.run,
            data: app.data,
            mode: "remove",
            removeCost,
            onRemoveIndex: (deckIdx) => {
              if (!spendRunGold(removeCost)) return;
              removeCardFromRunDeck(app.run, deckIdx);
              cell.cardRemoved = true;
              renderTopStatus();
              openDungeonMerchant(cell);
            },
            onClose: () => openDungeonMerchant(cell)
          });
        }
      },
      {
        labelHtml: pngBtn("loot_potion.png", cell.boughtPotion ? "물약 구매 완료" : potFits ? "응급 물약 (25G)" : "물약 (가방 가득)"),
        className: "btn-primary btn-merchant-svc",
        disabled: cell.boughtPotion || !potFits || runGold < 25,
        onClick: () => {
          if (!canAddItemToGrid(app.run.bagGrid, { kind: "treasure", ...potDef })) return;
          if (!spendRunGold(25)) return;
          addItemToGrid(app.run.bagGrid, { kind: "treasure", ...potDef });
          updateBurdenCards(app.run);
          cell.boughtPotion = true;
          soundFx.playCoin();
          renderTopStatus();
          openDungeonMerchant(cell);
        }
      },
      {
        labelHtml: pngBtn("loot_torch_oil.png", cell.boughtOil ? "기름 구매 완료" : "횃불 기름 +40% (20G)"),
        className: "btn-primary btn-merchant-svc",
        disabled: cell.boughtOil || runGold < 20,
        onClick: () => {
          if (!spendRunGold(20)) return;
          app.run.torch = Math.min(100, app.run.torch + 40);
          cell.boughtOil = true;
          soundFx.playCoin();
          renderTopStatus();
          openDungeonMerchant(cell);
        }
      },
      {
        labelHtml: pngBtn("icon_training.png", cell.trainedStat ? "전술 훈련 완료" : "전술 훈련 +1 (35G)"),
        className: "btn-primary btn-merchant-svc",
        disabled: cell.trainedStat || runGold < 35,
        onClick: () => {
          if (!spendRunGold(35)) return;
          app.run.trainingAttackBonus = (app.run.trainingAttackBonus || 0) + 1;
          cell.trainedStat = true;
          pushRunLog(app.run, "⚔️ 떠돌이 상인에게 전술 훈련을 받았습니다! (이번 탐험 공격 피해 +1)");
          soundFx.playConfirmOath();
          renderTopStatus();
          openDungeonMerchant(cell);
        }
      },
      { label: "상점 떠나기", onClick: render }
    ],
    onMount: (bodyEl) => {
      fitCardsInContainer(bodyEl);
      requestAnimationFrame(() => fitCardsInContainer(bodyEl));
      bodyEl.querySelectorAll("[data-buy-mcard]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const offer = cell.merchantOffers[Number(btn.dataset.buyMcard)];
          if (!offer || offer.sold) return;
          if (!spendRunGold(offer.price)) return;
          offer.sold = true;
          addCardToRunDeck(app.run, offer.card.id, false);
          app.run.draftedCardIds.push(offer.card.id);
          soundFx.playConfirmOath();
          renderTopStatus();
          openDungeonMerchant(cell);
        });
      });
    }
  });
}

function handleMoveRoom(r, c) {
  if (app.lootSession) {
    stopLootSearchLoop();
    app.lootSession = null;
    renderLoot();
  }
  const prevPos = app.run.map.playerPos;
  const cell = app.run.map.grid[r][c];
  app.run.map.prevPos = { r: prevPos.r, c: prevPos.c };
  app.run.map.playerPos = { r, c };
  consumeTorchOnMove(app.run, cell.cleared);
  markRoomVisited(app.run.map, prevPos.r, prevPos.c, r, c);
  const spawnedPortal = advanceFloorStepAndSpawnPortal(app.run.map);
  if (spawnedPortal) {
    if (spawnedPortal.visited) {
      pushRunLog(
        app.run,
        `🌀 탈출 포털(${spawnedPortal.index}/${spawnedPortal.maxPortals})이 지나온 구역에 열렸습니다! (미니맵 즉시 표시)`
      );
    } else {
      pushRunLog(
        app.run,
        `🌀 던전 어딘가에 탈출 포털(${spawnedPortal.index}/${spawnedPortal.maxPortals})이 열렸습니다!`
      );
    }
  }
  app.activeRoom = cell;
  app.mapOpen = false;
  triggerRoomEvent(cell);
}


function openCampfireChoiceModal(cell) {
  if (!app.run || !cell || cell.cleared) {
    render();
    return;
  }
  const baseHeal = Math.max(1, Math.round(app.run.maxHp * 0.3));
  const bonusHeal = (app.run.hideoutBonuses && app.run.hideoutBonuses.campfireHealBonus) || 0;
  const totalHeal = baseHeal + bonusHeal;
  const afterHp = Math.min(app.run.maxHp, app.run.hp + totalHeal);
  const actualHeal = Math.max(0, afterHp - app.run.hp);
  const upgradableCount = getUpgradableRunCardCount(app.run, app.data);
  const canUpgrade = upgradableCount > 0;

  showModal({
    title: `${uiIconHtml("campfire", { size: "md", fallback: "🔥" })} 꺼져가는 모닥불`,
    boxClass: "campfire-modal-box",
    dismissible: false,
    bodyHtml: `
      <p class="campfire-lead">
        어둠 속 따뜻한 불꽃을 발견했습니다. 두 가지 행동 중 <strong>하나</strong>를 선택해 진행하세요.
      </p>
      <div class="campfire-choice-grid">
        <button type="button" id="btn-campfire-rest" class="campfire-choice-card is-rest">
          <div class="campfire-choice-ico">${uiIconHtml("campfire", { size: "xl", fallback: "🔥" })}</div>
          <strong class="campfire-choice-title">휴식</strong>
          <p class="campfire-choice-desc">
            최대 체력의 <strong>30% (+${baseHeal} HP)</strong>${bonusHeal > 0 ? ` <span class="campfire-bonus">+ 화로 ${bonusHeal}</span>` : ""} 회복
          </p>
          <span class="campfire-choice-meta">
            ❤️ ${app.run.hp}/${app.run.maxHp} → <strong>${afterHp}/${app.run.maxHp}</strong>${actualHeal > 0 ? ` (+${actualHeal})` : " (최대 체력)"}
          </span>
        </button>

        <button
          type="button"
          id="btn-campfire-upgrade"
          class="campfire-choice-card is-upgrade ${canUpgrade ? "" : "is-disabled"}"
          ${canUpgrade ? "" : "disabled"}
        >
          <div class="campfire-choice-ico">${uiIconHtml("anvil", { size: "xl", fallback: "⚒️" })}</div>
          <strong class="campfire-choice-title">강화</strong>
          <p class="campfire-choice-desc">
            ${
              canUpgrade
                ? `내 탐험 덱의 카드 <strong>1장</strong>을 선택해 강화 (<strong>+</strong>)`
                : `강화할 수 있는 카드가 없습니다.`
            }
          </p>
          <span class="campfire-choice-meta">
            ${
              canUpgrade
                ? `✨ 강화 가능 <strong>${upgradableCount}장</strong> (전체 ${getRunTotalDeckCount(app.run, app.data)}장)`
                : `🔒 모든 강화 가능 카드가 이미 강화됨`
            }
          </span>
          ${canUpgrade ? `<span class="campfire-temp-pill">⚠️ 이번 탐험 한정 (탈출·사망 시 초기화)</span>` : ""}
        </button>
      </div>
    `,
    actions: [],
    onMount: (bodyEl) => {
      const restBtn = bodyEl.querySelector("#btn-campfire-rest");
      if (restBtn) {
        restBtn.addEventListener("click", () => {
          cell.cleared = true;
          app.run.hp = Math.min(app.run.maxHp, app.run.hp + totalHeal);
          pushRunLog(
            app.run,
            `🔥 모닥불에서 휴식해 체력 +${actualHeal} 회복했습니다. (${app.run.hp}/${app.run.maxHp})`
          );
          soundFx.playConfirmOath();
          closeModal();
          renderTopStatus();
          render();
        });
      }

      const upgBtn = bodyEl.querySelector("#btn-campfire-upgrade");
      if (upgBtn && canUpgrade) {
        upgBtn.addEventListener("click", () => {
          soundFx.playClick();
          showCampfireUpgradeModal({
            run: app.run,
            data: app.data,
            onBackToCampfire: () => openCampfireChoiceModal(cell),
            onConfirmUpgrade: (targetKey) => {
              const upgradedCard = upgradeRunDeckCard(app.run, targetKey, app.data);
              cell.cleared = true;
              if (upgradedCard) {
                pushRunLog(
                  app.run,
                  `⚒️ 모닥불에서 [${upgradedCard.name}] 카드를 강화했습니다! (이번 탐험 한정)`
                );
              }
              renderTopStatus();
              render();
            }
          });
        });
      }
    }
  });
}

function triggerRoomEvent(cell) {

  if (cell.type === "portal") {
    pushRunLog(app.run, "어둠 속에서 푸른 탈출 포털을 발견했습니다!");
    showModal({
      title: "🌀 파란 탈출 포털",
      bodyHtml: "<p>지금 탈출하면 가방과 보관함의 모든 장비·전리품·하이드아웃 재료·골드를 안전하게 은신처로 가져갑니다.</p>",
      actions: [
        { label: "더 탐색하기", onClick: render },
        {
          label: "은신처로 탈출!",
          className: "btn-portal",
          onClick: () => {
            const draftedCnt = (app.run.draftedCardIds || []).length;
            const res = settleExtraction(app.profile, app.run, app.data);
            const extXp = calcExtractionBonusXp(app.run.floor, app.run.mode);
            const extXpRes = grantCharacterXp(app.profile, extXp, app.data);
            recordQuestEvent(app.profile, "extract", 1);
            saveProfile(app.profile);
            showModal({
              title: "🌀 탈출 성공!",
              bodyHtml: `
                <p>💰 정산 골드: <strong>+${res.totalGold}G</strong> · ✨ 탐험 경험치: <strong>+${extXpRes.gainedXp} XP</strong>${extXpRes.leveledUp ? ` <span style="color:#fde047;font-weight:800;">(🎉 Lv.${extXpRes.afterLevel} 달성!)</span>` : ""}</p>
                <p style="margin-top:6px;">🃏 이번 탐험 전용 카드 드래프트: <strong>${draftedCnt}장 획득</strong></p>
                <p style="margin-top:6px;">🛡️ 창고 보관 장비: ${
                  res.extractedEquip.length ? res.extractedEquip.join(", ") : "없음"
                }</p>
                <p style="margin-top:6px;">⛏️ 하이드아웃 재료 확보: <strong>${
                  res.extractedMaterials.length ? res.extractedMaterials.join(", ") : "없음"
                }</strong></p>
              `,
              actions: [{
                label: "은신처로 돌아가기",
                className: "btn-portal",
                onClick: () => {
                  app.run = null;
                  app.inventoryOpen = false;
                  app.lootSession = null;
                  app.pendingLootSession = null;
                  renderLoot();
                  app.screen = "lobby";
                  render();
                }
              }]
            });
          }
        }
      ]
    });
    return;
  }

  if (cell.type === "stairs") {
    pushRunLog(app.run, `${app.run.floor + 1}층으로 내려가는 붉은 계단을 발견했습니다.`);
    showModal({
      title: `${uiIconHtml("stairs", { size: "md", fallback: "🩸" })} 붉은 계단 (${app.run.floor + 1}층 하강)`,
      bodyHtml: "<p>더 깊은 층으로 내려가면 희귀 전용 카드와 공허의 파편 등 고가치 보상이 기다립니다. 사망 시 모든 장비를 잃습니다.</p>",
      actions: [
        { label: "아직 머무르기", onClick: render },
        {
          label: `${app.run.floor + 1}층으로 하강`,
          className: "btn-danger",
          onClick: () => {
            descendToNextFloor(app.run, app.data);
            preloadCombatAssets(app.data, { floor: app.run.floor, delayMs: 800 });
            recordQuestEvent(app.profile, "floor", app.run.floor);
            render();
          }
        }
      ]
    });
    return;
  }

  if (cell.type === "merchant") {
    if (!cell.cleared) {
      cell.cleared = true;
      pushRunLog(app.run, "⚖️ 심연의 떠돌이 상인을 만났습니다.");
    }
    openDungeonMerchant(cell);
    return;
  }

  if (cell.cleared) {
    if (hasReadyTreasureChest(cell)) {
      pushRunLog(app.run, "수호 몬스터가 쓰러진 보물상자가 있습니다. [🧰 보물상자 열기]를 눌러 열어보세요!");
    } else if (hasUnclaimedLoot(cell)) {
      pushRunLog(app.run, `남겨둔 전리품 ${cell.lootContainer.items.length}개가 남아 있습니다. [🎁 전리품]을 눌러 확인하세요.`);
    } else {
      pushRunLog(app.run, "이미 탐색을 마친 조용한 석실로 돌아왔습니다.");
    }
    render();
    return;
  }

  if (cell.type === "campfire") {
    openCampfireChoiceModal(cell);
    return;
  }

  if (cell.type === "salvage") {
    cell.cleared = true;
    const mat1 = wrapLootEntry(rollMaterialDrop(app.data, app.run.floor, false, app.run.mode));
    const mat2 = wrapLootEntry(rollMaterialDrop(app.data, app.run.floor, app.run.floor >= 2, app.run.mode));
    cell.lootContainer = {
      title: "⛏️ 고대 폐허 잔해 채집",
      subtitle: "하이드아웃 증축 및 제작에 필요한 재료",
      items: [mat1, mat2].filter(Boolean)
    };
    pushRunLog(app.run, "폐허 잔해에서 하이드아웃 재료를 발견했습니다.");
    render();
    openLootScreenForCell(cell);
    return;
  }

  if (cell.type === "trap") {
    cell.cleared = true;
    if (app.run.perks.includes("ks_rogue_10_dark_eyes") || app.run.perks.includes("ks_hunter_10_trap_master")) {
      const trapPerkLabel = app.run.perks.includes("ks_hunter_10_trap_master")
        ? "덫 전문가"
        : "어둠의 시야";
      const mat = wrapLootEntry(rollMaterialDrop(app.data, app.run.floor, false, app.run.mode));
      app.run.goldEarned += 20;
      cell.lootContainer = {
        title: "⚠️ 바닥 가시 함정 — 해제 전리품",
        subtitle: `${trapPerkLabel} 퍽 발동 (+20G)`,
        items: [mat].filter(Boolean)
      };
      pushRunLog(app.run, `${trapPerkLabel} 발동! 함정을 해제하고 +20G와 부품을 발견했습니다.`);
      render();
      openLootScreenForCell(cell, {
        extraHtml: `<p><strong>${trapPerkLabel}</strong> 퍽으로 함정을 해제해 동전 +20G와 부품을 챙겼습니다.</p>`
      });
      return;
    }
    app.run.hp = Math.max(1, app.run.hp - 8);
    pushRunLog(app.run, "어둠 속 가시 함정을 밟아 체력 -8 피해를 입었습니다.");
    showModal({
      title: "⚠️ 바닥 가시 함정 발동!",
      bodyHtml: "<p>어둠 속 함정을 밟았습니다! (체력 -8)</p>",
      actions: [{ label: "상처를 감싸고 이동", className: "btn-danger", onClick: render }]
    });
    return;
  }

  if (cell.type === "treasure") {
    if (cell.chestGuarded) {
      const ids = Array.isArray(cell.enemyIds) && cell.enemyIds.length > 0
        ? cell.enemyIds
        : [cell.enemyId || "skeleton_swordsman"];
      const guardDefs = ids.map((id) => app.data.enemyUnits[id]).filter(Boolean);
      pushRunLog(app.run, `🧰 보물상자를 지키는 몬스터 ${guardDefs.length}마리가 길을 가로막습니다!`);
      startCombat(guardDefs, { cell, isTreasureGuard: true });
      return;
    }
    if (!cell.chestOpened) {
      openTreasureChestInCell(cell);
      return;
    }
    render();
    return;
  }

  if (cell.type === "altar") {
    cell.cleared = true;
    const altarHeal = (app.run.hideoutBonuses && app.run.hideoutBonuses.altarHealBonus) || 0;
    if (altarHeal > 0) {
      app.run.hp = Math.min(app.run.maxHp, app.run.hp + altarHeal);
    }

    const pool = app.data.inscriptions
      .filter((i) => !app.run.inscriptions.includes(i.id))
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    if (pool.length === 0) {
      app.run.hp = Math.min(app.run.maxHp, app.run.hp + 12);
      showModal({
        title: "🔮 고대 각인 제단",
        bodyHtml: `<p>모든 각인을 보유 중이어서 체력 +${12 + altarHeal}를 회복했습니다.</p>`,
        actions: [{ label: "계속 탐색", className: "btn-primary", onClick: render }]
      });
      return;
    }

    showModal({
      title: "🔮 고대 각인 제단 (3택 1)",
      bodyHtml: `<p class='muted'>이번 탐험 동안 유지되는 로그라이크 패시브를 고르세요.${
        altarHeal > 0 ? ` (서약의 제단 축복: 체력 +${altarHeal} 회복)` : ""
      }</p>`,
      actions: pool.map((insc) => ({
        label: `${insc.name} — ${insc.desc}`,
        className: "btn-primary",
        onClick: () => {
          app.run.inscriptions.push(insc.id);
          pushRunLog(app.run, `고대 제단에서 [${insc.name}] 각인을 새겼습니다.`);
          render();
        }
      }))
    });
    return;
  }

  if (cell.type === "combat" || cell.type === "elite" || cell.type === "boss") {
    const ids = Array.isArray(cell.enemyIds) && cell.enemyIds.length > 0
      ? cell.enemyIds
      : [cell.enemyId || "skeleton_swordsman"];
    const enemyDefs = ids.map((id) => app.data.enemyUnits[id]).filter(Boolean);
    const primaryDef = enemyDefs[0] || app.data.enemyUnits.skeleton_swordsman;

    if (primaryDef && primaryDef.isRival) {
      const extraText = enemyDefs.length > 1 ? ` (동반 적 ${enemyDefs.length - 1}마리)` : "";
      showModal({
        title: "🥷 적대 모험가 조우!",
        bodyHtml: `
          <p><strong>${primaryDef.name}</strong>${extraText}을(를) 발견했습니다.</p>
          <p class="muted" style="margin-top:6px;">정찰 정보: ${primaryDef.scoutInfo}</p>
        `,
        actions: [
          {
            label: "은밀히 도주 (횃불 -10%)",
            onClick: () => {
              app.run.torch = Math.max(0, app.run.torch - 10);
              cell.cleared = true;
              render();
            }
          },
          { label: "교전 및 약탈!", className: "btn-danger", onClick: () => startCombat(enemyDefs, { cell, isTreasureGuard: false }) }
        ]
      });
      return;
    }

    if (cell.type === "boss" && primaryDef && primaryDef.isBoss) {
      const bTitle = primaryDef.bossTitle || `${app.run.floor}층 심연 보스`;
      const bHint = primaryDef.bossHint || "강력한 보스입니다. 장비와 덱을 충분히 갖춘 뒤 도전하세요.";
      showModal({
        title: `👑 보스 조우 — ${primaryDef.name}`,
        bodyHtml: `
          <p><strong>${primaryDef.icon || "👑"} ${primaryDef.name}</strong> <span class="muted">(${bTitle})</span>이(가) 제단 앞을 가로막습니다!</p>
          <p style="margin-top:6px;">❤️ 체력 <strong>${primaryDef.maxHp}</strong> · 🛡️ 갑주 <strong>${primaryDef.armorRating || 0}</strong> · ✨ 항마 <strong>${primaryDef.wardRating || 0}</strong> · 💰 처치 보상 <strong>+${primaryDef.rewardGold || 200}G</strong></p>
          <p class="muted" style="margin-top:6px;">⚠️ ${bHint}</p>
        `,
        actions: [
          {
            label: "🏃 직전 방으로 물러서기",
            onClick: () => {
              retreatToPreviousRoom();
              pushRunLog(app.run, `👑 [${primaryDef.name}] 보스 방을 확인하고 직전 방으로 물러섰습니다.`);
              render();
            }
          },
          {
            label: "⚔️ 보스에게 도전!",
            className: "btn-danger",
            onClick: () => startCombat(enemyDefs, { cell, isTreasureGuard: false })
          }
        ]
      });
      return;
    }

    startCombat(enemyDefs, { cell, isTreasureGuard: false });
    return;
  }

  cell.cleared = true;
  render();
}

function retreatToPreviousRoom() {
  if (!app.run || !app.run.map) return;
  const prev = app.run.map.prevPos;
  const cur = app.run.map.playerPos;
  if (prev && (prev.r !== cur.r || prev.c !== cur.c)) {
    app.run.map.playerPos = { r: prev.r, c: prev.c };
    app.activeRoom = app.run.map.grid[prev.r][prev.c];
  }
}

let combatStartSeq = 0;
let victoryTransitionTimer = null;
let victoryTransitionCombat = null;

function clearPendingVictoryTransition() {
  if (victoryTransitionTimer !== null) {
    clearTimeout(victoryTransitionTimer);
    victoryTransitionTimer = null;
  }
  victoryTransitionCombat = null;
}

function getVictoryOutroDelayMs(combat) {
  const hasBoss = Boolean(combat && Array.isArray(combat.enemies) && combat.enemies.some((e) => e && e.isBoss));
  const lastFx = combat && combat.lastFx;
  const isEnemyTurnKill = Boolean(lastFx && lastFx.actor === "enemy");
  // 공격 모션 + VFX 타격(~480ms) + 적 쓰러짐 애니메이션(760~960ms) + 쓰러진 뒤 ~2초(2000ms) 여유 후 보상 출력
  const killDelayMs = isEnemyTurnKill ? 220 : hasBoss ? 500 : 450;
  const collapseMs = hasBoss ? 960 : 760;
  const postCollapseWaitMs = 2000;
  return killDelayMs + collapseMs + postCollapseWaitMs;
}

function startCombat(enemyDefsOrDef, context = null) {
  clearPendingVictoryTransition();
  const mySeq = ++combatStartSeq;
  const enemyDefs = Array.isArray(enemyDefsOrDef) ? enemyDefsOrDef : [enemyDefsOrDef];
  app.inventoryOpen = false;
  app.mapOpen = false;
  app.lootSession = null;
  renderLoot();
  app.combatContext = context || { cell: app.activeRoom, isTreasureGuard: false };
  app.combat = new CombatSession({ run: app.run, enemyDefs, data: app.data, canFlee: true });

  const roomPos = app.run && app.run.map && app.run.map.playerPos ? app.run.map.playerPos : { r: 0, c: 0 };
  const floorNum = (app.run && app.run.floor) || 1;

  ensureCombatBackgroundReady(floorNum, app.data, roomPos, 380, { enemyDefs, deckIds: app.run ? app.run.deckIds : [] }).then(() => {
    if (mySeq !== combatStartSeq || !app.combat) return;
    app.screen = "combat";
    render();
  });
}

function finalizeCombatVictory(wonCombat) {
  if (!wonCombat || !app.run) return;
  const enemyDefs = (wonCombat.enemyDefs && wonCombat.enemyDefs.length)
    ? wonCombat.enemyDefs
    : [wonCombat.enemyDef];
  const primaryDef = wonCombat.enemyDef || enemyDefs[0];
  const hasElite = enemyDefs.some((d) => d && d.isElite);
  const hasBoss = enemyDefs.some((d) => d && d.isBoss);
  const totalKills = enemyDefs.length;
  const eliteKills = enemyDefs.filter((d) => d && d.isElite).length;
  const totalRewardGold = enemyDefs.reduce((s, d) => s + ((d && d.rewardGold) || 20), 0);

  recordQuestEvent(app.profile, "kill", totalKills);
  if (eliteKills > 0) recordQuestEvent(app.profile, "eliteKill", eliteKills);
  const combatXp = calcCombatVictoryXp(enemyDefs, app.run.floor, app.run.mode);
  const xpRes = grantCharacterXp(app.profile, combatXp, app.data);
  saveProfile(app.profile);
  const xpLogTag = xpRes.leveledUp
    ? ` · ✨ +${xpRes.gainedXp} XP (🎉 Lv.${xpRes.afterLevel} 달성!)`
    : xpRes.gainedXp > 0
    ? ` · ✨ +${xpRes.gainedXp} XP`
    : "";

  const roomCell = (app.combatContext && app.combatContext.cell) || app.activeRoom;
  const wasTreasureGuard = Boolean(app.combatContext && app.combatContext.isTreasureGuard);
  if (roomCell) {
    roomCell.cleared = true;
    if (wasTreasureGuard) roomCell.chestGuarded = false;
  }

  app.run.goldEarned += totalRewardGold;
  const defeatLabel =
    enemyDefs.length > 1
      ? `${primaryDef.name} 외 ${enemyDefs.length - 1}마리`
      : primaryDef.name;

  pushRunLog(
    app.run,
    `${defeatLabel} 처치! +${totalRewardGold}G${xpLogTag}.${wasTreasureGuard ? " 이제 보물상자를 열 수 있습니다!" : ""}`
  );

  // 처치 전리품을 방에 영구 저장 (안 먹고 돌아가도 방에 [🎁 전리품]으로 유지)
  const combatLootItems = rollCombatLootBundle({
    data: app.data,
    enemyDefs,
    floor: app.run.floor,
    classId: app.run.classId,
    mode: app.run.mode
  });
  if (roomCell) {
    const prevItems = (roomCell.lootContainer && Array.isArray(roomCell.lootContainer.items))
      ? roomCell.lootContainer.items
      : [];
    roomCell.lootContainer = {
      title: `🏆 전투 전리품 (${defeatLabel})`,
      subtitle: `처치 보상 +${totalRewardGold}G · 등급이 높을수록 수색 시간이 길어집니다`,
      items: [...prevItems, ...combatLootItems]
    };
  }

  app.combat = null;
  app.combatContext = null;
  app.screen = "dungeon";
  render();

  const cls = app.data.classMap[app.run.classId] || app.data.classes[0];
  const choices = rollClassCardChoices({
    classId: app.run.classId,
    data: app.data,
    count: 3,
    floor: app.run.floor,
    isElite: hasElite,
    isBoss: hasBoss
  });

  const openPostCombatLoot = (cardSummaryHtml) => {
    const chestNotice = wasTreasureGuard
      ? `<p style="margin-top:4px;color:#fde68a;">🧰 보물상자 수호 몬스터를 처치했습니다! 전리품 확인 후 <strong>[🧰 보물상자 열기]</strong> 버튼으로 상자를 열 수 있습니다.</p>`
      : "";
    if (roomCell && roomCell.lootContainer) {
      openLootScreenForCell(roomCell, {
        extraHtml: `<p>획득 골드: <strong>+${totalRewardGold}G</strong>${cardSummaryHtml}</p>${chestNotice}`
      });
    } else {
      render();
    }
  };

  if (choices.length > 0) {
    showCardRewardModal({
      classDef: cls,
      choices,
      enemyName: defeatLabel,
      isElite: hasElite,
      isBoss: hasBoss,
      skipGold: 10,
      onPick: (card) => {
        addCardToRunDeck(app.run, card.id, false);
        app.run.draftedCardIds.push(card.id);
        render();
        openPostCombatLoot(` · 🃏 <strong>${card.icon} ${card.name}</strong> 덱 합류!`);
      },
      onSkip: (bonusG) => {
        app.run.goldEarned += bonusG;
        render();
        openPostCombatLoot(` · 카드 건너뛰기 (+${bonusG}G)`);
      }
    });
  } else {
    openPostCombatLoot("");
  }
}

function handleCombatUpdate() {
  if (app.combat.status === "fled") {
    retreatToPreviousRoom();
    pushRunLog(app.run, "🏃 도망에 성공해 직전 위치로 후퇴했습니다! (몬스터는 그 구역에 남아 있습니다)");
    app.combat = null;
    app.combatContext = null;
    app.screen = "dungeon";
    render();
    showModal({
      title: "🏃 도망 성공!",
      bodyHtml: "<p>적의 포위를 뚫고 <strong>직전 방으로 후퇴</strong>했습니다. 해당 구역의 몬스터는 그대로 남아 있습니다.</p>",
      actions: [{ label: "탐색 계속", className: "btn-primary", onClick: render }]
    });
    return;
  }

  if (app.combat.status === "escaped") {
    retreatToPreviousRoom();
    pushRunLog(app.run, "💨 연막 탄환으로 전투에서 빠져나와 이전 방으로 복귀했습니다.");
    app.combat = null;
    app.combatContext = null;
    app.screen = "dungeon";
    render();
    showModal({
      title: "💨 연막 도주 성공!",
      bodyHtml: "<p>연막 탄환을 터뜨리고 직전 방으로 무사히 빠져나왔습니다.</p>",
      actions: [{ label: "던전으로 복귀", className: "btn-portal", onClick: render }]
    });
    return;
  }

  if (app.combat.status === "victory") {
    const wonCombat = app.combat;
    if (victoryTransitionCombat === wonCombat) return;
    victoryTransitionCombat = wonCombat;
    app.inventoryOpen = false;
    app.mapOpen = false;

    // 1) 마지막 공격 모션 · VFX · 적 쓰러짐 연출을 전투 화면에서 그대로 재생
    render();

    // 2) 모션/이펙트 + 적 쓰러짐 완료 후 약 2초 뒤 보상 모달 & 전리품 출력
    const delayMs = getVictoryOutroDelayMs(wonCombat);
    victoryTransitionTimer = setTimeout(() => {
      victoryTransitionTimer = null;
      if (app.combat !== wonCombat || app.screen !== "combat") {
        victoryTransitionCombat = null;
        return;
      }
      victoryTransitionCombat = null;
      try {
        finalizeCombatVictory(wonCombat);
      } catch (err) {
        console.error("[v1.12] finalizeCombatVictory error:", err);
        app.combat = null;
        app.combatContext = null;
        app.screen = "dungeon";
        render();
      }
    }, delayMs);
    return;
  }

  if (app.combat.status === "defeat") {
    const res = settleDeath(app.profile, app.run, app.data);
    saveProfile(app.profile);
    app.combat = null;
    app.combatContext = null;
    app.inventoryOpen = false;
    app.lootSession = null;
    app.pendingLootSession = null;
    renderLoot();

    showModal({
      title: "💀 탐험 실패 — 사망",
      bodyHtml: `
        <p>던전에서 쓰러졌습니다. 가방 전리품과 재료는 모두 소실되었습니다.</p>
        <p style="margin-top:8px;">🔒 안전 보관함 보존 골드: <strong>+${res.savedGold}G</strong></p>
        <p style="margin-top:6px;">⛏️ 안전 보관함 보존 재료: <strong>${
          res.savedMaterials.length ? res.savedMaterials.join(", ") : "없음"
        }</strong></p>
        <p style="margin-top:6px;">💔 소실된 유료 장비: ${
          res.lostGear.length ? res.lostGear.join(", ") : "없음 (기본 장비 무료 복구)"
        }</p>
      `,
      actions: [{
        label: "은신처에서 재정비",
        className: "btn-danger",
        onClick: () => {
          app.run = null;
          app.screen = "lobby";
          render();
        }
      }]
    });
    return;
  }

  render();
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (isLockedModalOpen()) {
      e.preventDefault();
      return;
    }
    const pnBox = document.querySelector(".pn-modal-box");
    if (pnBox) {
      const mRoot = document.getElementById("modal-root");
      if (mRoot) {
        mRoot.classList.add("hidden");
        mRoot.innerHTML = "";
      }
      return;
    }
    if (app.lootSession) {
      closeLootSessionAndRender();
    } else if (app.mapOpen) {
      app.mapOpen = false;
      renderMap();
    } else if (app.inventoryOpen) {
      app.inventoryOpen = false;
      render();
    }
  } else if ((e.key === "r" || e.key === "R") && app.inventoryOpen && app.screen !== "combat") {
    handleInvAction("rotate");
  }
});

function initTouchSelectionGuard() {
  const isEditable = (el) =>
    Boolean(el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable));

  document.addEventListener("contextmenu", (e) => {
    if (!isEditable(e.target)) e.preventDefault();
  });
  document.addEventListener("selectstart", (e) => {
    if (!isEditable(e.target)) e.preventDefault();
  });
  document.addEventListener("dragstart", (e) => {
    if (!isEditable(e.target)) e.preventDefault();
  });
}

async function init() {
  initTouchSelectionGuard();
  installGlobalUiIconObserver();
  app.screenMgr = initScreenManager();
  initAtmosphereCanvas();
  initPatchNotesButton();
  initSoundButton();
  if (topCombatLogBtnEl) {
    topCombatLogBtnEl.addEventListener("click", (e) => {
      e.stopPropagation();
      if (app.screen !== "combat" || !app.combat) return;
      soundFx.playClick();
      toggleCombatLogDrawer(rootEl);
    });
  }
  try {
    app.data = await loadGameData();
    ensureVfxInitialized();
    render();
    // 244KB 패치노트는 초기 화면 렌더가 끝난 뒤 조용히 지연 로드
    setTimeout(() => {
      if (app.data && !app.data.patchNotes) {
        loadPatchNotesData().then((pn) => {
          if (pn && app.data) app.data.patchNotes = pn;
        });
      }
    }, 3500);
  } catch (err) {
    rootEl.innerHTML = `
      <div class="panel" style="max-width:560px;margin:40px auto;">
        <h2>⚠️ 데이터 로드 오류</h2>
        <p class="muted" style="margin-top:8px;">${err.message}</p>
      </div>
    `;
  }
}

init();
