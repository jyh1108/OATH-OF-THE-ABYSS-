import { loadGameData } from "./dataLoader.js";
import { loadProfile, saveProfile } from "./state.js";
import { CombatSession } from "./engine/combat.js";
import {
  createDungeonRun,
  consumeTorchOnMove,
  refreshRoomChoices,
  rollLootDrop,
  updateBurdenCards,
  settleExtraction,
  settleDeath
} from "./engine/dungeon.js";
import { renderLobby } from "./ui/lobbyView.js";
import { renderDungeon } from "./ui/dungeonView.js";
import { renderCombat } from "./ui/combatView.js";
import { showModal } from "./ui/modalView.js";

const app = {
  data: null,
  profile: loadProfile(),
  screen: "lobby", // "lobby" | "dungeon" | "combat"
  run: null,
  combat: null
};

const rootEl = document.getElementById("app-root");
const topStatusEl = document.getElementById("top-status");

function renderTopStatus() {
  if (app.screen === "lobby") {
    topStatusEl.innerHTML = `
      <span class="stat-pill">💰 골드: <strong>${app.profile.gold}G</strong></span>
      <span class="stat-pill">🌀 탈출: ${app.profile.runsCleared}회 | 💀 사망: ${app.profile.runsFailed}회</span>
    `;
  } else if (app.run) {
    topStatusEl.innerHTML = `
      <span class="stat-pill">❤️ 체력: <strong>${app.run.hp}/${app.run.maxHp}</strong></span>
      <span class="stat-pill">🔥 횃불: <strong>${app.run.torch}%</strong></span>
      <span class="stat-pill">💰 획득 골드: <strong>${app.run.goldEarned}G</strong></span>
    `;
  }
}

function render() {
  renderTopStatus();

  if (app.screen === "lobby") {
    renderLobby({
      root: rootEl,
      profile: app.profile,
      data: app.data,
      onStartRun: startDungeonRun,
      onProfileChange: render
    });
  } else if (app.screen === "dungeon") {
    renderDungeon({
      root: rootEl,
      run: app.run,
      data: app.data,
      onSelectRoom: handleSelectRoom,
      onUseBagItem: handleUseBagItem,
      onMoveToSafe: handleMoveToSafe
    });
  } else if (app.screen === "combat") {
    renderCombat({
      root: rootEl,
      combat: app.combat,
      onPlayCard: (uid) => {
        app.combat.playCard(uid);
        handleCombatUpdate();
      },
      onUseSkill: (sid) => {
        app.combat.useSkill(sid);
        handleCombatUpdate();
      },
      onEndTurn: () => {
        app.combat.endPlayerTurn();
        handleCombatUpdate();
      }
    });
  }
}

function startDungeonRun() {
  app.run = createDungeonRun(app.profile, app.data);
  app.screen = "dungeon";
  render();
}

function advanceRoomStep() {
  app.run.roomStep += 1;
  refreshRoomChoices(app.run, app.data);
  app.screen = "dungeon";
  render();
}

function handleUseBagItem(idx) {
  const item = app.run.bag[idx];
  if (!item) return;
  if (item.id === "loot_potion") {
    app.run.hp = Math.min(app.run.maxHp, app.run.hp + 18);
  } else if (item.id === "loot_torch_oil") {
    app.run.torch = Math.min(100, app.run.torch + 35);
  }
  app.run.bag.splice(idx, 1);
  updateBurdenCards(app.run);
  render();
}

function handleMoveToSafe(idx) {
  const item = app.run.bag[idx];
  if (!item || !item.safeAllowed || app.run.safePouch.length >= app.run.safeCapacity) return;
  app.run.bag.splice(idx, 1);
  app.run.safePouch.push(item);
  updateBurdenCards(app.run);
  render();
}

function handleSelectRoom(room) {
  consumeTorchOnMove(app.run);

  if (room.type === "portal") {
    const res = settleExtraction(app.profile, app.run);
    saveProfile(app.profile);
    showModal({
      title: "🌀 파란 포털 탈출 성공!",
      bodyHtml: `
        <p>무사히 은신처로 귀환했습니다.</p>
        <p style="margin-top:8px;">💰 정산 골드: <strong>+${res.totalGold}G</strong></p>
        <p style="margin-top:6px;">🛡️ 창고 보관 장비: ${
          res.extractedEquip.length ? res.extractedEquip.join(", ") : "없음"
        }</p>
      `,
      actions: [
        {
          label: "은신처로 돌아가기",
          className: "btn-portal",
          onClick: () => {
            app.run = null;
            app.screen = "lobby";
            render();
          }
        }
      ]
    });
    return;
  }

  if (room.type === "stairs") {
    app.run.floor += 1;
    app.run.roomStep = 1;
    refreshRoomChoices(app.run, app.data);
    render();
    return;
  }

  if (room.type === "campfire") {
    app.run.hp = Math.min(app.run.maxHp, app.run.hp + 18);
    app.run.torch = Math.min(100, app.run.torch + 25);
    showModal({
      title: "🔥 모닥불 휴식",
      bodyHtml: "<p>따뜻한 불빛 아래 상처를 치료했습니다. (체력 +18, 횃불 +25%)</p>",
      actions: [{ label: "계속 탐색", className: "btn-primary", onClick: advanceRoomStep }]
    });
    return;
  }

  if (room.type === "treasure") {
    const loot = rollLootDrop(app.run, app.data, false);
    showModal({
      title: "🧰 보물 상자 발견!",
      bodyHtml: `
        <p>${loot.icon} <strong>${loot.name}</strong> (무게 ${loot.weight} · 가치 ${loot.value}G)</p>
        <p class="muted" style="margin-top:6px;">${loot.desc}</p>
      `,
      actions: [
        { label: "두고 가기", onClick: advanceRoomStep },
        {
          label: "가방에 챙기기",
          className: "btn-primary",
          onClick: () => {
            app.run.bag.push(loot);
            updateBurdenCards(app.run);
            advanceRoomStep();
          }
        }
      ]
    });
    return;
  }

  if (room.type === "altar") {
    const pool = app.data.inscriptions
      .filter((i) => !app.run.inscriptions.includes(i.id))
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    if (pool.length === 0) {
      app.run.hp = Math.min(app.run.maxHp, app.run.hp + 12);
      showModal({
        title: "🔮 고대 각인 제단",
        bodyHtml: "<p>모든 각인을 이미 보유 중입니다. 제단의 기운으로 체력이 +12 회복되었습니다.</p>",
        actions: [{ label: "계속 탐색", className: "btn-primary", onClick: advanceRoomStep }]
      });
      return;
    }

    showModal({
      title: "🔮 고대 각인 제단 (3택 1)",
      bodyHtml: `<p class="muted">이번 던전 탐험 동안 유지되는 로그라이크 패시브를 선택하세요.</p>`,
      actions: pool.map((insc) => ({
        label: `${insc.name} (${insc.desc})`,
        className: "btn-primary",
        onClick: () => {
          app.run.inscriptions.push(insc.id);
          advanceRoomStep();
        }
      }))
    });
    return;
  }

  if (room.type === "combat" || room.type === "elite") {
    const enemyDef = app.data.enemyUnits[room.enemyId];
    if (enemyDef.isRival) {
      showModal({
        title: "🥷 적대 모험가 조우!",
        bodyHtml: `
          <p><strong>${enemyDef.name}</strong>을(를) 발견했습니다.</p>
          <p class="muted" style="margin-top:6px;">정찰 정보: ${enemyDef.scoutInfo}</p>
        `,
        actions: [
          { label: "은밀히 도주 (횃불 -10%)", onClick: () => {
            app.run.torch = Math.max(0, app.run.torch - 10);
            advanceRoomStep();
          }},
          {
            label: "교전 및 약탈!",
            className: "btn-danger",
            onClick: () => startCombat(enemyDef)
          }
        ]
      });
      return;
    }
    startCombat(enemyDef);
  }
}

function startCombat(enemyDef) {
  app.combat = new CombatSession({ run: app.run, enemyDef, data: app.data });
  app.screen = "combat";
  render();
}

function handleCombatUpdate() {
  if (app.combat.status === "victory") {
    const enemyDef = app.combat.enemyDef;
    const loot = rollLootDrop(app.run, app.data, Boolean(enemyDef.isElite));
    app.run.goldEarned += enemyDef.rewardGold;
    app.combat = null;

    showModal({
      title: `🏆 전투 승리! (${enemyDef.name} 처치)`,
      bodyHtml: `
        <p>획득 골드: <strong>+${enemyDef.rewardGold}G</strong></p>
        <p style="margin-top:8px;">드롭 전리품: ${loot.icon} <strong>${loot.name}</strong> (무게 ${loot.weight})</p>
        <p class="muted">${loot.desc}</p>
      `,
      actions: [
        { label: "전리품 버리고 이동", onClick: advanceRoomStep },
        {
          label: "가방에 챙기기",
          className: "btn-primary",
          onClick: () => {
            app.run.bag.push(loot);
            updateBurdenCards(app.run);
            advanceRoomStep();
          }
        }
      ]
    });
    return;
  }

  if (app.combat.status === "defeat") {
    const res = settleDeath(app.profile, app.run, app.data);
    saveProfile(app.profile);
    app.combat = null;

    showModal({
      title: "💀 탐험 실패 — 사망",
      bodyHtml: `
        <p>던전에서 쓰러졌습니다. 가방 속 전리품은 모두 소실되었습니다.</p>
        <p style="margin-top:8px;">🔒 안전 보관함 보존 골드: <strong>+${res.savedGold}G</strong></p>
        <p style="margin-top:6px;">💔 소실된 유료 장비: ${
          res.lostGear.length ? res.lostGear.join(", ") : "없음 (기본 장비 무료 복구)"
        }</p>
      `,
      actions: [
        {
          label: "은신처에서 재정비",
          className: "btn-danger",
          onClick: () => {
            app.run = null;
            app.screen = "lobby";
            render();
          }
        }
      ]
    });
    return;
  }

  render();
}

async function init() {
  try {
    app.data = await loadGameData();
    render();
  } catch (err) {
    rootEl.innerHTML = `
      <div class="panel" style="max-width:560px;margin:40px auto;">
        <h2>⚠️ 로컬 파일 직접 실행 제한 안내</h2>
        <p style="margin-top:8px;">
          브라우저 보안 정책으로 인해 <code>index.html</code>을 더블클릭(<code>file://</code>)으로 열면 JSON 데이터 로딩이 차단될 수 있습니다.
        </p>
        <p style="margin-top:8px;color:var(--accent-torch);">
          GitHub Pages에 업로드하거나 VS Code Live Server로 실행하면 즉시 정상 작동합니다!
        </p>
        <p class="muted" style="margin-top:10px;">오류 상세: ${err.message}</p>
      </div>
    `;
  }
}

init();
