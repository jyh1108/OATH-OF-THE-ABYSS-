import {
  buildEquipmentDeckIds,
  calcBaseMaxHp,
  resetCharacterProfile,
  resolveCharacterSignatureCardId,
  getAllStashItemCount,
  MAX_STASH_TABS
} from "../state.js";
import { countClaimableQuests, getQuestProgress } from "../engine/quests.js";
import {
  countUpgradeableFacilities,
  getTotalHideoutLevel
} from "../engine/hideout.js";
import { getClassPerkTree, getAvailablePerkPoints, getSpentPerkPoints, getTotalPerkPointsForLevel, getActiveKeystoneIds } from "../engine/perkTree.js";
import { soundFx } from "../soundFx.js";
import { renderCardArtSvg } from "./combatArt.js";
import { DUNGEON_MODES, checkDungeonEntry, calcProfileEquipmentStats } from "../engine/equipmentStats.js";

function renderPvePanel({ profile, data, lobbyState }) {
  const modeId = (lobbyState && lobbyState.dungeonMode) || "normal";
  const modeDef = DUNGEON_MODES[modeId] || DUNGEON_MODES.normal;
  const entry = checkDungeonEntry(profile, data, modeId);
  const gs = entry.stats.gearScore;

  const activeQuests = data.quests
    .filter((q) => !getQuestProgress(profile, q).claimed)
    .slice(0, 2);

  return `
    <div class="deploy-card">
      <div class="right-card-head">
        <strong class="right-card-title">🗺️ PvE 던전</strong>
        <span class="badge right-head-badge" style="color:var(--accent-torch);">⚖️ ${gs} GS</span>
      </div>

      <!-- 일반 / 하이롤러 난이도 전환 -->
      <div class="mode-toggle-row">
        <button class="mode-toggle-btn ${modeId === "normal" ? "selected normal" : ""}" data-select-dmode="normal" title="${DUNGEON_MODES.normal.desc}">
          <span>🕯️ 일반</span>
          <small>희귀↓ · ≤120GS</small>
        </button>
        <button class="mode-toggle-btn ${modeId === "highroller" ? "selected highroller" : ""}" data-select-dmode="highroller" title="${DUNGEON_MODES.highroller.desc}">
          <span>🩸 하이롤러</span>
          <small>≥60GS · 1.7×보상</small>
        </button>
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

      ${
        !entry.ok
          ? `<div class="entry-warn-box">${entry.reason}</div>`
          : `<div class="entry-ok-line">${modeDef.icon} ${modeDef.id === "highroller" ? "적 강화 · 영웅/전설 드롭 · 골드 1.7배" : "희귀 이하 출정 · 던전 내 실시간 장착 가능"}</div>`
      }

      <button
        id="btn-enter-selected"
        data-action-mode="pve"
        class="${modeId === "highroller" ? "btn-danger" : "btn-primary"} btn-shine ${entry.ok ? "btn-deploy-pulse" : ""} btn-deploy-main"
        ${entry.ok ? "" : "disabled"}
      >
        ${entry.ok ? `${modeDef.icon} ${modeDef.name} 출정` : "🔒 장비 점수/등급 확인 필요"}
      </button>
    </div>

    <div class="quest-mini-card">
      <div class="right-card-head">
        <strong class="right-card-sub">📜 의뢰</strong>
        <button data-direct-tab="merchants" style="padding:2px 6px;font-size:0.66rem;">전체</button>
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
  `;
}

function renderPvpPanel({ profile }) {
  return `
    <div class="deploy-card">
      <div class="right-card-head">
        <strong class="right-card-title">🛡️ PvP 결투</strong>
        <span class="pill-soon">준비중</span>
      </div>
      <p class="preview-desc">
        비동기 고스트 매칭과 실시간 4인 던전 약탈전이 단계적으로 추가됩니다.
      </p>
      <div class="preview-info-list">
        <div class="preview-info-row">
          <span>👻 고스트 결투</span>
          <span class="badge">Phase 4</span>
        </div>
        <div class="preview-info-row">
          <span>⚔️ 4인 실시간 PvP</span>
          <span class="badge">Phase 5</span>
        </div>
      </div>
      <button id="btn-enter-selected" data-action-mode="pvp" class="btn-primary btn-shine btn-deploy-main">
        🛡️ PvP 모드 입장하기
      </button>
    </div>

    <div class="quest-mini-card">
      <div class="right-card-head">
        <strong class="right-card-sub">📊 내 전투 기록</strong>
      </div>
      <div class="quest-mini-row">
        <span>생환 / 사망</span>
        <span class="badge">🌀 ${profile.runsCleared} / 💀 ${profile.runsFailed}</span>
      </div>
      <div class="quest-mini-row">
        <span>최고 도달 층</span>
        <span class="badge">${profile.questStats?.deepestFloor || 1}층</span>
      </div>
    </div>
  `;
}

function renderHideoutPanel({ profile, data, lobbyState }) {
  const totalLv = getTotalHideoutLevel(profile);
  const maxLv = data.facilities.length * 3;
  const upgradeable = countUpgradeableFacilities(profile, data);
  const curSubTab = lobbyState.hideoutTab || "facilities";

  return `
    <div class="deploy-card">
      <div class="right-card-head">
        <strong class="right-card-title">🏰 하이드아웃</strong>
        <span class="badge right-head-badge" style="color:var(--accent-torch);">Lv.${totalLv}/${maxLv}</span>
      </div>
      <p class="preview-desc">
        던전 잔해와 전투에서 파밍한 재료로 은신처를 증축하고 보급품·장비를 제작합니다.
      </p>
      <div class="dungeon-select-list">
        <button class="dungeon-opt-btn ${curSubTab === "facilities" ? "selected" : ""}" data-preselect-hideout="facilities">
          <span class="dungeon-opt-name">
            <span>🏗️</span>
            <strong>시설 증축 (5종)</strong>
          </span>
          ${
            upgradeable > 0
              ? `<span class="pill-alert">가능 ${upgradeable}</span>`
              : `<span class="badge">Lv.${totalLv}</span>`
          }
        </button>
        <button class="dungeon-opt-btn ${curSubTab === "craft" ? "selected" : ""}" data-preselect-hideout="craft">
          <span class="dungeon-opt-name">
            <span>🛠️</span>
            <strong>은신처 제작대</strong>
          </span>
          <span class="badge">${data.recipes.length}종</span>
        </button>
      </div>
      <button id="btn-enter-selected" data-action-mode="hideout" class="btn-primary btn-shine btn-deploy-pulse btn-deploy-main">
        🏰 하이드아웃 입장하기
      </button>
    </div>

    <div class="quest-mini-card">
      <div class="right-card-head">
        <strong class="right-card-sub">⛏️ 보유 재료</strong>
      </div>
      <div class="preview-chip-grid">
        ${data.materials
          .map((m) => {
            const cnt = (profile.materials && profile.materials[m.id]) || 0;
            return `<span class="badge preview-mat-chip" title="${m.name}">${m.icon} ${cnt}</span>`;
          })
          .join("")}
      </div>
    </div>
  `;
}

function renderMerchantsPanel({ profile, data, lobbyState }) {
  const activeNpc = lobbyState.merchantNpc || "npc_guild";
  const claimableCount = countClaimableQuests(profile, data);
  const npcObj = data.merchants.find((m) => m.id === activeNpc) || data.merchants[0];

  return `
    <div class="deploy-card">
      <div class="right-card-head">
        <strong class="right-card-title">⚖️ 상인 · 퀘스트</strong>
        ${
          claimableCount > 0
            ? `<span class="pill-alert">보상 ${claimableCount}</span>`
            : `<span class="badge right-head-badge">NPC ${data.merchants.length}</span>`
        }
      </div>
      <div class="dungeon-select-list">
        ${data.merchants
          .map((m) => {
            const isSel = m.id === activeNpc;
            const tag =
              m.id === "npc_guild"
                ? claimableCount > 0
                  ? `<span class="pill-alert">${claimableCount}</span>`
                  : `<span class="badge">의뢰</span>`
                : m.id === "npc_blacksmith"
                ? `<span class="badge">장비</span>`
                : `<span class="pill-soon">준비중</span>`;
            return `
              <button class="dungeon-opt-btn ${isSel ? "selected" : ""}" data-preselect-npc="${m.id}" title="${m.title}">
                <span class="dungeon-opt-name">
                  <span>${m.icon}</span>
                  <strong>${m.name}</strong>
                </span>
                ${tag}
              </button>
            `;
          })
          .join("")}
      </div>
      <button id="btn-enter-selected" data-action-mode="merchants" class="btn-primary btn-shine btn-deploy-pulse btn-deploy-main">
        ⚖️ ${npcObj.name.split(" ")[0]} 입장하기
      </button>
    </div>

    <div class="quest-mini-card">
      <div class="right-card-head">
        <strong class="right-card-sub">💰 보유 골드</strong>
        <span class="badge" style="color:var(--accent-torch);">${profile.gold}G</span>
      </div>
      <span class="muted" style="font-size:0.7rem;">상인을 선택한 뒤 입장하면 바로 해당 창구로 연결됩니다.</span>
    </div>
  `;
}

function renderMarketPanel({ profile }) {
  return `
    <div class="deploy-card">
      <div class="right-card-head">
        <strong class="right-card-title">🏛️ 심연 거래소</strong>
        <span class="pill-soon">준비중</span>
      </div>
      <p class="preview-desc">
        유저 간 희귀 장비와 보물을 거래하는 서버 연동 경매장 프리뷰입니다.
      </p>
      <div class="preview-info-list">
        <div class="preview-info-row">
          <span class="rarity-rare">🛡️ 강철 미늘창</span>
          <span class="badge" style="color:var(--accent-torch);">140G</span>
        </div>
        <div class="preview-info-row">
          <span class="rarity-rare">🗡️ 밤송곳니 독단검</span>
          <span class="badge" style="color:var(--accent-torch);">135G</span>
        </div>
      </div>
      <button id="btn-enter-selected" data-action-mode="market" class="btn-primary btn-shine btn-deploy-main">
        🏛️ 거래소 입장하기
      </button>
    </div>

    <div class="quest-mini-card">
      <div class="right-card-head">
        <strong class="right-card-sub">⚖️ 거래 안내</strong>
        <span class="badge">수수료 5%</span>
      </div>
      <div class="quest-mini-row">
        <span>내 보유 골드</span>
        <span class="badge" style="color:var(--accent-torch);">${profile.gold}G</span>
      </div>
    </div>
  `;
}

function renderSkillsPanel({ profile, data }) {
  const sigId = resolveCharacterSignatureCardId(profile, data);
  const sigCard = sigId && data.cardMap ? data.cardMap[sigId] : null;
  const classTree = getClassPerkTree(profile.classId, data);
  const charLv = profile.level || 1;

  let perkPreviewHtml = "";
  let badgeHtml = `<span class="badge" style="color:#fde047;">Lv.${charLv}</span>`;

  if (classTree) {
    const spent = getSpentPerkPoints(profile, data);
    const total = getTotalPerkPointsForLevel(charLv);
    const avail = getAvailablePerkPoints(profile, data);
    if (avail > 0) badgeHtml = `<span class="pill-alert">포인트 +${avail}</span>`;

    const activeKsIds = getActiveKeystoneIds(profile, data);
    const ksMap = {};
    Object.values(classTree.keystones || {}).forEach((arr) => {
      (arr || []).forEach((k) => { ksMap[k.id] = k; });
    });
    const ksObjs = activeKsIds.map((id) => ksMap[id]).filter(Boolean);
    const spentPct = total > 0 ? Math.min(100, Math.round((spent / total) * 100)) : 0;
    perkPreviewHtml = `
      <div class="lrp-perk-bar-row">
        <span class="preview-sub-label">🌳 퍽 트리 투자</span>
        <strong style="font-size:0.72rem;color:${avail > 0 ? "#fde047" : "#cbd5e1"};">${spent} / ${total}pt</strong>
      </div>
      <div class="lrp-perk-track"><div class="lrp-perk-fill" style="width:${spentPct}%;"></div></div>
      <div class="preview-sub-label" style="margin-top:5px;">👑 핵심 퍽 (${ksObjs.length}/3)</div>
      <div class="preview-chip-grid">
        ${
          ksObjs.length > 0
            ? ksObjs.map((k) => `<span class="badge lrp-ks-chip">${k.icon} ${k.name}</span>`).join("")
            : `<span class="muted" style="font-size:0.68rem;">Lv.10 · 20 · 30 도달 시 선택</span>`
        }
      </div>
    `;
  }

  return `
    <div class="deploy-card">
      <div class="right-card-head">
        <strong class="right-card-title">✨ 고유 카드 · 퍽</strong>
        ${badgeHtml}
      </div>
      <div class="preview-info-list">
        ${
          sigCard
            ? `<div class="lrp-sig-preview">
                <div class="lrp-sig-thumb">
                  ${renderCardArtSvg(sigCard)}
                  <span class="lrp-sig-cost">${sigCard.cost}</span>
                </div>
                <div class="lrp-sig-meta">
                  <span class="lrp-sig-kicker">✦ 장착 고유 카드</span>
                  <strong>${sigCard.name}</strong>
                  <span class="muted" style="font-size:0.64rem;">선천성 · 보존 · 소멸</span>
                </div>
              </div>`
            : `<span class="muted">고유 카드 미선택</span>`
        }
        ${perkPreviewHtml}
      </div>
      <button id="btn-enter-selected" data-action-mode="skills" class="btn-primary btn-shine btn-deploy-pulse btn-deploy-main">
        ✨ 고유 카드 · 퍽 입장하기
      </button>
    </div>

    <div class="quest-mini-card">
      <span class="muted" style="font-size:0.71rem;">
        5pt 투자마다 상위 티어가 열리며, Lv.10·20·30 핵심 퍽과 포인트는 언제든 무료 초기화 가능합니다.
      </span>
    </div>
  `;
}

function renderInventoryPanel({ profile, data }) {
  const deckIds = buildEquipmentDeckIds(profile, data);
  const maxHp = calcBaseMaxHp(profile, data);
  const eqStats = calcProfileEquipmentStats(profile, data);
  const supPot = (profile.supplies && profile.supplies.loot_potion) || 0;
  const supOil = (profile.supplies && profile.supplies.loot_torch_oil) || 0;

  return `
    <div class="deploy-card">
      <div class="right-card-head">
        <strong class="right-card-title">🎒 인벤토리 · 창고</strong>
        <span class="badge right-head-badge">⚖️ ${eqStats.gearScore} GS</span>
      </div>
      <p class="preview-desc">
        장착한 무기·보조·갑옷이 전투 시작 덱을 구성합니다. 창고에서 장비를 교체하세요.
      </p>
      <div class="preview-info-list">
        <div class="preview-info-row">
          <span>❤️ 최대 체력</span>
          <strong style="color:#4ade80;font-size:0.78rem;">${maxHp}</strong>
        </div>
        <div class="preview-info-row">
          <span>🃏 시작 덱 구성</span>
          <strong style="color:var(--accent-torch);font-size:0.78rem;">${deckIds.length}장</strong>
        </div>
        <div class="preview-info-row">
          <span>🧍 장착 / 📦 창고</span>
          <strong style="font-size:0.78rem;">${eqStats.equippedCount}/13 · ${getAllStashItemCount(profile)}점 (${Math.max(1, profile.stashUnlockedTabs || 1)}/${MAX_STASH_TABS}탭)</strong>
        </div>
      </div>
      <button id="btn-enter-selected" data-action-mode="inventory" class="btn-primary btn-shine btn-deploy-pulse btn-deploy-main">
        🎒 인벤토리 입장하기
      </button>
    </div>

    <div class="quest-mini-card">
      <div class="right-card-head">
        <strong class="right-card-sub">🧪 출정 보급함</strong>
      </div>
      <div class="quest-mini-row">
        <span>제작 물약 / 횃불 기름</span>
        <span class="badge">🧪 ${supPot} · 🔥 ${supOil}</span>
      </div>
    </div>
  `;
}

export function renderLobbyRightPanel({ selectedMenu, profile, data, lobbyState, animateSwap = false }) {
  let html = "";
  if (selectedMenu === "pvp") html = renderPvpPanel({ profile, data });
  else if (selectedMenu === "hideout") html = renderHideoutPanel({ profile, data, lobbyState });
  else if (selectedMenu === "merchants") html = renderMerchantsPanel({ profile, data, lobbyState });
  else if (selectedMenu === "market") html = renderMarketPanel({ profile, data });
  else if (selectedMenu === "skills") html = renderSkillsPanel({ profile, data });
  else if (selectedMenu === "inventory") html = renderInventoryPanel({ profile, data });
  else html = renderPvePanel({ profile, data, lobbyState });

  return animateSwap ? html.replace('class="deploy-card"', 'class="deploy-card fx-panel-swap"') : html;
}

export function bindLobbyRightPanelEvents({
  root,
  profile,
  data,
  lobbyState,
  onStartRun,
  onEnterTab,
  onRightPanelChange,
  onProfileChange
}) {
  const refreshRight = onRightPanelChange || onProfileChange;
  const enterBtn = root.querySelector("#btn-enter-selected");
  if (enterBtn) {
    enterBtn.addEventListener("click", () => {
      const mode = enterBtn.dataset.actionMode;
      if (mode === "pve") {
        soundFx.playDeploy();
        onStartRun(lobbyState.dungeonMode || "normal");
      } else {
        soundFx.playSteel();
        onEnterTab(mode);
      }
    });
  }

  root.querySelectorAll("[data-direct-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      const target = btn.dataset.directTab;
      lobbyState.selectedMenu = target;
      onEnterTab(target);
    });
  });

  root.querySelectorAll("[data-preselect-npc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      lobbyState.merchantNpc = btn.dataset.preselectNpc;
      refreshRight();
    });
  });

  root.querySelectorAll("[data-select-dmode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      lobbyState.dungeonMode = btn.dataset.selectDmode;
      refreshRight();
    });
  });

  root.querySelectorAll("[data-preselect-hideout]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      lobbyState.hideoutTab = btn.dataset.preselectHideout;
      refreshRight();
    });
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
