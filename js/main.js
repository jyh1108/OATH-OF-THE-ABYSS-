import { loadGameData } from "./dataLoader.js";
import { loadProfile, saveProfile, switchClass } from "./state.js";
import { recordQuestEvent } from "./engine/quests.js";
import { initScreenManager } from "./screenManager.js";
import { initAtmosphereCanvas } from "./ui/atmosphereCanvas.js";
import { soundFx } from "./soundFx.js";
import { CombatSession } from "./engine/combat.js";
import {
  addItemToGrid,
  removeItemFromGrid,
  findAutoPlacement,
  getGridStats
} from "./engine/gridInventory.js";
import { revealAdjacent } from "./engine/mapGenerator.js";
import {
  createDungeonRun,
  descendToNextFloor,
  consumeTorchOnMove,
  rollLootDrop,
  updateBurdenCards,
  settleExtraction,
  settleDeath
} from "./engine/dungeon.js";
import { renderLogin } from "./ui/loginView.js";
import {
  renderClassSelect,
  detachClassSelectListeners
} from "./ui/classSelectView.js";
import { renderLobby } from "./ui/lobbyView.js";
import { renderDungeon } from "./ui/dungeonView.js";
import { renderInventoryOverlay } from "./ui/inventoryView.js";
import { renderCombat } from "./ui/combatView.js";
import { showModal } from "./ui/modalView.js";

const app = {
  data: null,
  profile: loadProfile(),
  auth: null, // { userId, isGuest }
  screen: "login", // "login" | "classSelect" | "lobby" | "dungeon" | "combat"
  classSelectState: { selectedId: null, from: "login" },
  run: null,
  combat: null,
  activeRoom: null,
  inventoryOpen: false,
  pendingLootModal: null,
  lobbyState: { tab: "hub", merchantNpc: "npc_guild" },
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
const invRootEl = document.getElementById("inventory-root");

function renderTopStatus() {
  if (app.screen !== "lobby" && app.screen !== "classSelect") {
    rootEl.classList.remove("hub-fit");
  }

  if (app.screen === "login") {
    topStatusEl.innerHTML = `<span class="stat-pill">🔒 임시 로그인 대기</span>`;
    return;
  }

  if (app.screen === "classSelect") {
    const userLabel = app.auth ? app.auth.userId : "게스트";
    topStatusEl.innerHTML = `
      <span class="stat-pill">👤 <strong>${userLabel}</strong></span>
      <span class="stat-pill">💰 <strong>${app.profile.gold}G</strong></span>
      <span class="stat-pill hide-narrow">⚔️ 직업 서약 단계</span>
      <button id="btn-logout" class="btn-top-action">로그아웃</button>
    `;
    topStatusEl.querySelector("#btn-logout").addEventListener("click", () => {
      detachClassSelectListeners();
      app.auth = null;
      app.screen = "login";
      render();
    });
    return;
  }

  if (app.screen === "lobby") {
    const userLabel = app.auth ? app.auth.userId : "게스트";
    topStatusEl.innerHTML = `
      <span class="stat-pill">👤 <strong>${userLabel}</strong></span>
      <span class="stat-pill">💰 <strong>${app.profile.gold}G</strong></span>
      <span class="stat-pill hide-narrow">🌀 ${app.profile.runsCleared} | 💀 ${app.profile.runsFailed}</span>
      <button id="btn-logout" class="btn-top-action">로그아웃</button>
    `;
    topStatusEl.querySelector("#btn-logout").addEventListener("click", () => {
      app.auth = null;
      app.screen = "login";
      render();
    });
    return;
  }

  if (app.run) {
    const bagStats = getGridStats(app.run.bagGrid);
    topStatusEl.innerHTML = `
      <span class="stat-pill">❤️ ${app.run.hp}/${app.run.maxHp}</span>
      <span class="stat-pill">🔥 ${app.run.torch}%</span>
      <span class="stat-pill">💰 ${app.run.goldEarned}G</span>
      <button id="btn-top-inventory" class="btn-primary btn-top-action">
        🎒 인벤토리 (${bagStats.usedCells}/${bagStats.totalCells})
      </button>
    `;
    topStatusEl.querySelector("#btn-top-inventory").addEventListener("click", () => {
      app.inventoryOpen = !app.inventoryOpen;
      renderInventory();
    });
  }
}

function renderInventory() {
  renderInventoryOverlay({
    root: invRootEl,
    run: app.run,
    isOpen: app.inventoryOpen,
    readOnly: app.screen === "combat",
    onClose: () => {
      app.inventoryOpen = false;
      render();
      if (app.pendingLootModal) {
        const reopen = app.pendingLootModal;
        app.pendingLootModal = null;
        promptLootModal(reopen);
      }
    },
    onSelectInv: (zone, uid) => {
      app.run.selectedInv = { zone, uid };
      renderInventory();
    },
    onInvAction: handleInvAction
  });
}

function render() {
  if (app.screen !== "classSelect") {
    detachClassSelectListeners();
  }
  renderTopStatus();

  if (app.screen === "login") {
    app.inventoryOpen = false;
    renderInventory();
    renderLogin({
      root: rootEl,
      onLoginSuccess: (session) => {
        app.auth = session;
        app.classSelectState = {
          selectedId: app.profile.classId || app.data.classes[0].id,
          from: "login"
        };
        app.screen = "classSelect";
        if (app.screenMgr) app.screenMgr.requestFullscreen();
        render();
      }
    });
  } else if (app.screen === "classSelect") {
    app.inventoryOpen = false;
    renderInventory();
    renderClassSelect({
      root: rootEl,
      profile: app.profile,
      data: app.data,
      selectedId: app.classSelectState.selectedId || app.profile.classId,
      from: app.classSelectState.from,
      onSelectPreview: (classId) => {
        app.classSelectState.selectedId = classId;
        render();
      },
      onConfirm: (classId) => {
        if (app.profile.classId !== classId) {
          switchClass(app.profile, classId, app.data);
        }
        app.lobbyState.tab = "hub";
        app.screen = "lobby";
        render();
      },
      onBack: () => {
        if (app.classSelectState.from === "lobby") {
          app.screen = "lobby";
        } else {
          app.auth = null;
          app.screen = "login";
        }
        render();
      }
    });
  } else if (app.screen === "lobby") {
    app.inventoryOpen = false;
    renderInventory();
    renderLobby({
      root: rootEl,
      profile: app.profile,
      data: app.data,
      lobbyState: app.lobbyState,
      onStartRun: startDungeonRun,
      onOpenClassSelect: () => {
        app.classSelectState = {
          selectedId: app.profile.classId,
          from: "lobby"
        };
        app.screen = "classSelect";
        render();
      },
      onProfileChange: render
    });
  } else if (app.screen === "dungeon") {
    renderDungeon({
      root: rootEl,
      run: app.run,
      data: app.data,
      onMoveRoom: handleMoveRoom,
      onOpenInventory: () => {
        app.inventoryOpen = true;
        renderInventory();
      }
    });
    renderInventory();
  } else if (app.screen === "combat") {
    renderCombat({
      root: rootEl,
      combat: app.combat,
      onPlayCard: (uid) => {
        soundFx.playCard();
        app.combat.playCard(uid);
        handleCombatUpdate();
      },
      onUseSkill: (sid) => {
        soundFx.playSteel();
        app.combat.useSkill(sid);
        handleCombatUpdate();
      },
      onSmokeEscape: () => {
        app.combat.triggerSmokeEscape();
        handleCombatUpdate();
      },
      onEndTurn: () => {
        app.combat.endPlayerTurn();
        handleCombatUpdate();
      }
    });
    renderInventory();
  }
}

function startDungeonRun() {
  app.run = createDungeonRun(app.profile, app.data);
  app.inventoryOpen = false;
  app.screen = "dungeon";
  if (app.screenMgr) app.screenMgr.requestFullscreen();
  render();
}

function handleInvAction(action) {
  const sel = app.run.selectedInv;
  if (!sel) return;
  const fromGrid = sel.zone === "bag" ? app.run.bagGrid : app.run.safeGrid;
  const item = fromGrid.items.find((i) => i.uid === sel.uid);
  if (!item) return;

  if (action === "use") {
    if (item.id === "loot_potion") app.run.hp = Math.min(app.run.maxHp, app.run.hp + 18);
    if (item.id === "loot_torch_oil") app.run.torch = Math.min(100, app.run.torch + 35);
    removeItemFromGrid(fromGrid, item.uid);
    app.run.selectedInv = null;
  } else if (action === "to-safe") {
    if (item.safeAllowed && findAutoPlacement(app.run.safeGrid, item.w, item.h)) {
      removeItemFromGrid(app.run.bagGrid, item.uid);
      addItemToGrid(app.run.safeGrid, item);
      app.run.selectedInv = null;
    } else {
      showModal({
        title: "🔒 안전 보관함 공간 부족",
        bodyHtml: "<p>2×2 안전 보관함에 빈 자리가 부족합니다.</p>",
        actions: [{ label: "확인", className: "btn-primary" }]
      });
    }
  } else if (action === "to-bag") {
    if (findAutoPlacement(app.run.bagGrid, item.w, item.h)) {
      removeItemFromGrid(app.run.safeGrid, item.uid);
      addItemToGrid(app.run.bagGrid, item);
      app.run.selectedInv = null;
    }
  } else if (action === "drop") {
    removeItemFromGrid(fromGrid, item.uid);
    app.run.selectedInv = null;
  }

  updateBurdenCards(app.run);
  render();
}

function promptLootModal({ title, extraHtml = "", loot, onDone }) {
  const fits = Boolean(findAutoPlacement(app.run.bagGrid, loot.w, loot.h));
  const actions = [{ label: "두고 가기", onClick: onDone }];

  if (!fits) {
    actions.push({
      label: "🎒 인벤토리 비우고 다시 보기",
      onClick: () => {
        app.pendingLootModal = { title, extraHtml, loot, onDone };
        app.inventoryOpen = true;
        renderInventory();
      }
    });
  }

  actions.push({
    label: fits ? "가방에 수납" : "가방 공간 부족",
    className: "btn-primary",
    disabled: !fits,
    onClick: () => {
      addItemToGrid(app.run.bagGrid, loot);
      updateBurdenCards(app.run);
      onDone();
    }
  });

  showModal({
    title,
    bodyHtml: `
      ${extraHtml}
      <p style="margin-top:8px;">
        ${loot.icon} <strong>${loot.name}</strong>
        <span class="badge">${loot.w}×${loot.h}칸 · 무게 ${loot.weight} · ${loot.value}G</span>
      </p>
      <p class="muted" style="margin-top:4px;">${loot.desc}</p>
      ${!fits ? '<p style="color:#ff8585;margin-top:8px;">⚠️ 테트리스 가방에 들어갈 빈 칸이 부족합니다!</p>' : ""}
    `,
    actions
  });
}

function handleMoveRoom(r, c) {
  const cell = app.run.map.grid[r][c];
  app.run.map.playerPos = { r, c };
  consumeTorchOnMove(app.run, cell.cleared);
  revealAdjacent(app.run.map.grid, r, c);
  app.activeRoom = cell;

  if (cell.type === "portal") {
    showModal({
      title: "🌀 파란 탈출 포털",
      bodyHtml: "<p>지금 탈출하면 가방과 보관함의 모든 장비·전리품·골드를 안전하게 은신처로 가져갑니다.</p>",
      actions: [
        { label: "더 탐색하기", onClick: render },
        {
          label: "은신처로 탈출!",
          className: "btn-portal",
          onClick: () => {
            const res = settleExtraction(app.profile, app.run);
            recordQuestEvent(app.profile, "extract", 1);
            saveProfile(app.profile);
            showModal({
              title: "🌀 탈출 성공!",
              bodyHtml: `
                <p>💰 정산 골드: <strong>+${res.totalGold}G</strong></p>
                <p style="margin-top:6px;">🛡️ 창고 보관 장비: ${
                  res.extractedEquip.length ? res.extractedEquip.join(", ") : "없음"
                }</p>
              `,
              actions: [{
                label: "은신처로 돌아가기",
                className: "btn-portal",
                onClick: () => {
                  app.run = null;
                  app.inventoryOpen = false;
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
    showModal({
      title: `🩸 붉은 계단 (${app.run.floor + 1}층 하강)`,
      bodyHtml: "<p>더 깊은 층으로 내려가면 고가치 보상과 강한 적이 기다립니다. 사망 시 모든 장비를 잃습니다.</p>",
      actions: [
        { label: "아직 머무르기", onClick: render },
        {
          label: `${app.run.floor + 1}층으로 하강`,
          className: "btn-danger",
          onClick: () => {
            descendToNextFloor(app.run, app.data);
            recordQuestEvent(app.profile, "floor", app.run.floor);
            render();
          }
        }
      ]
    });
    return;
  }

  if (cell.cleared) {
    render();
    return;
  }

  if (cell.type === "campfire") {
    cell.cleared = true;
    app.run.hp = Math.min(app.run.maxHp, app.run.hp + 18);
    app.run.torch = Math.min(100, app.run.torch + 28);
    showModal({
      title: "🔥 꺼져가는 모닥불",
      bodyHtml: "<p>불빛 아래 숨을 돌렸습니다. (체력 +18, 횃불 +28%)</p>",
      actions: [{ label: "계속 탐색", className: "btn-primary", onClick: render }]
    });
    return;
  }

  if (cell.type === "trap") {
    cell.cleared = true;
    if (app.run.perks.includes("perk_pack_mule")) {
      showModal({
        title: "⚠️ 바닥 가시 함정 — 해제 성공!",
        bodyHtml: "<p><strong>능숙한 도굴꾼</strong> 퍽 덕분에 함정을 해제하고 동전 +20G를 챙겼습니다.</p>",
        actions: [{
          label: "계속 탐색",
          className: "btn-primary",
          onClick: () => { app.run.goldEarned += 20; render(); }
        }]
      });
      return;
    }
    app.run.hp = Math.max(1, app.run.hp - 8);
    showModal({
      title: "⚠️ 바닥 가시 함정 발동!",
      bodyHtml: "<p>어둠 속 함정을 밟았습니다! (체력 -8)</p>",
      actions: [{ label: "상처를 감싸고 이동", className: "btn-danger", onClick: render }]
    });
    return;
  }

  if (cell.type === "merchant") {
    cell.cleared = true;
    showModal({
      title: "⚖️ 심연의 떠돌이 상인",
      bodyHtml: `<p>탐험 골드: <strong>${app.run.goldEarned}G</strong> (은신처 골드 ${app.profile.gold}G 합산 사용)</p>`,
      actions: [
        { label: "그냥 지나가기", onClick: render },
        {
          label: "응급 물약 구매 (25G)",
          className: "btn-primary",
          disabled: app.profile.gold + app.run.goldEarned < 25,
          onClick: () => {
            if (app.run.goldEarned >= 25) app.run.goldEarned -= 25;
            else app.profile.gold -= 25;
            const pot = app.data.treasureMap.loot_potion;
            addItemToGrid(app.run.bagGrid, { kind: "treasure", ...pot });
            updateBurdenCards(app.run);
            saveProfile(app.profile);
            render();
          }
        },
        {
          label: "횃불 기름 구매 (20G)",
          className: "btn-primary",
          disabled: app.profile.gold + app.run.goldEarned < 20,
          onClick: () => {
            if (app.run.goldEarned >= 20) app.run.goldEarned -= 20;
            else app.profile.gold -= 20;
            app.run.torch = Math.min(100, app.run.torch + 40);
            saveProfile(app.profile);
            render();
          }
        }
      ]
    });
    return;
  }

  if (cell.type === "treasure") {
    cell.cleared = true;
    const loot = rollLootDrop(app.data, false);
    promptLootModal({ title: "🧰 잠긴 보물 상자!", loot, onDone: render });
    return;
  }

  if (cell.type === "altar") {
    cell.cleared = true;
    const pool = app.data.inscriptions
      .filter((i) => !app.run.inscriptions.includes(i.id))
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    if (pool.length === 0) {
      app.run.hp = Math.min(app.run.maxHp, app.run.hp + 12);
      showModal({
        title: "🔮 고대 각인 제단",
        bodyHtml: "<p>모든 각인을 보유 중이어서 체력 +12를 회복했습니다.</p>",
        actions: [{ label: "계속 탐색", className: "btn-primary", onClick: render }]
      });
      return;
    }

    showModal({
      title: "🔮 고대 각인 제단 (3택 1)",
      bodyHtml: "<p class='muted'>이번 탐험 동안 유지되는 로그라이크 패시브를 고르세요.</p>",
      actions: pool.map((insc) => ({
        label: `${insc.name} — ${insc.desc}`,
        className: "btn-primary",
        onClick: () => {
          app.run.inscriptions.push(insc.id);
          render();
        }
      }))
    });
    return;
  }

  if (cell.type === "combat" || cell.type === "elite" || cell.type === "boss") {
    const enemyDef = app.data.enemyUnits[cell.enemyId];
    if (enemyDef.isRival) {
      showModal({
        title: "🥷 적대 모험가 조우!",
        bodyHtml: `
          <p><strong>${enemyDef.name}</strong>을(를) 발견했습니다.</p>
          <p class="muted" style="margin-top:6px;">정찰 정보: ${enemyDef.scoutInfo}</p>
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
          { label: "교전 및 약탈!", className: "btn-danger", onClick: () => startCombat(enemyDef) }
        ]
      });
      return;
    }
    startCombat(enemyDef);
  }
}

function startCombat(enemyDef) {
  app.inventoryOpen = false;
  app.combat = new CombatSession({ run: app.run, enemyDef, data: app.data });
  app.screen = "combat";
  render();
}

function handleCombatUpdate() {
  if (app.combat.status === "escaped") {
    app.combat = null;
    app.screen = "dungeon";
    showModal({
      title: "💨 연막 도주 성공!",
      bodyHtml: "<p>연막 탄환을 터뜨리고 전투에서 무사히 빠져나왔습니다.</p>",
      actions: [{ label: "던전 지도로 복귀", className: "btn-portal", onClick: render }]
    });
    return;
  }

  if (app.combat.status === "victory") {
    const enemyDef = app.combat.enemyDef;
    recordQuestEvent(app.profile, "kill", 1);
    if (enemyDef.isElite) recordQuestEvent(app.profile, "eliteKill", 1);
    if (app.activeRoom) app.activeRoom.cleared = true;
    const loot = rollLootDrop(app.data, Boolean(enemyDef.isElite));
    app.run.goldEarned += enemyDef.rewardGold;
    app.combat = null;
    app.screen = "dungeon";

    promptLootModal({
      title: `🏆 전투 승리! (${enemyDef.name} 처치)`,
      extraHtml: `<p>획득 골드: <strong>+${enemyDef.rewardGold}G</strong></p>`,
      loot,
      onDone: render
    });
    return;
  }

  if (app.combat.status === "defeat") {
    const res = settleDeath(app.profile, app.run, app.data);
    saveProfile(app.profile);
    app.combat = null;
    app.inventoryOpen = false;

    showModal({
      title: "💀 탐험 실패 — 사망",
      bodyHtml: `
        <p>던전에서 쓰러졌습니다. 가방 전리품은 모두 소실되었습니다.</p>
        <p style="margin-top:8px;">🔒 안전 보관함 보존 골드: <strong>+${res.savedGold}G</strong></p>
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

// ESC 키로 인벤토리 닫기 지원
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && app.inventoryOpen) {
    app.inventoryOpen = false;
    render();
  }
});

async function init() {
  app.screenMgr = initScreenManager();
  initAtmosphereCanvas();
  initSoundButton();
  try {
    app.data = await loadGameData();
    render();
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
