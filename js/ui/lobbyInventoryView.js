import { soundFx } from "../soundFx.js";
import {
  buildEquipmentDeckIds,
  calcBaseMaxHp,
  saveProfile,
  buildLobbyStashGrid,
  syncLobbyStashFromGrid,
  autoSortLobbyStash,
  getEquippedSlotInstance
} from "../state.js";
import {
  moveItemToSpot,
  rotateItemInGrid,
  findAutoPlacement
} from "../engine/gridInventory.js";
import { getRarityInfo, normalizeRarity } from "../engine/rarity.js";
import {
  calcProfileEquipmentStats,
  checkDungeonEntry,
  getInstanceGearScore,
  rollEquipmentInstance,
  getSlotIcon
} from "../engine/equipmentStats.js";
import {
  renderCharacterTomePanel,
  renderAnatomicalPaperdoll,
  renderEquipStatBlockHtml
} from "./paperdollView.js";
import { renderItemArtSvg } from "./itemArt.js";
import { bindTetrisInventoryDrag, detachInventoryDrag } from "./gridDragController.js";

let lobbyInvSelection = null; // { zone: "stash", uid } | { zone: "equip", slotKey }
let showDeckDrawer = false;

export function renderLobbyInventory({ root, profile, data, animateEnter = false, onBack, onProfileChange }) {
  detachInventoryDrag();

  const curClass = data.classMap[profile.classId] || data.classes[0];
  const deckIds = buildEquipmentDeckIds(profile, data);
  const maxHp = calcBaseMaxHp(profile, data);
  const eqStats = calcProfileEquipmentStats(profile, data);
  const normalCheck = checkDungeonEntry(profile, data, "normal");
  const hrCheck = checkDungeonEntry(profile, data, "highroller");
  const stashGrid = buildLobbyStashGrid(profile, data);

  const starterChestId = curClass.starter.chest || curClass.starter.armor;
  const starterIds = [curClass.starter.weapon, curClass.starter.offhand, starterChestId].filter(Boolean);
  const unequippedStarters = starterIds
    .map((id) => data.itemMap[id])
    .filter((it) => {
      if (!it) return false;
      const cur = getEquippedSlotInstance(profile, it.slot, data);
      return !cur || cur.id !== it.id;
    });

  const renderStashItemsHtml = () =>
    stashGrid.items
      .map((it) => {
        const isSel =
          lobbyInvSelection &&
          lobbyInvSelection.zone === "stash" &&
          lobbyInvSelection.uid === it.uid;
        const rar = normalizeRarity(it.rarity);
        const style = `grid-column:${it.x + 1} / span ${it.w}; grid-row:${it.y + 1} / span ${it.h};`;
        return `
          <button
            type="button"
            class="tetris-item kind-equipment rarity-box-${rar} ${isSel ? "selected" : ""}"
            style="${style}"
            data-inv-zone="stash"
            data-inv-uid="${it.uid}"
            title="${it.name} (${it.w}×${it.h})"
          >
            <div class="tetris-art-wrap">${renderItemArtSvg(it)}</div>
            <span class="tetris-item-name rarity-${rar}">${it.name}</span>
            <span class="tetris-item-size">${it.w}×${it.h}</span>
          </button>
        `;
      })
      .join("");

  const renderLobbyInspectorHtml = () => {
    if (!lobbyInvSelection) {
      return `
        <div class="inv-inspector compact-bar muted">
          장비를 드래그해 위쪽 인체 슬롯에 끼우거나, 클릭해 고정 스탯과 랜덤 옵션을 확인하세요.
        </div>
      `;
    }
    if (lobbyInvSelection.zone === "equip") {
      const eq = getEquippedSlotInstance(profile, lobbyInvSelection.slotKey, data);
      if (!eq) return `<div class="inv-inspector compact-bar muted">비어 있는 장비 슬롯입니다.</div>`;
      const rarInfo = getRarityInfo(eq.rarity);
      const gs = getInstanceGearScore(eq, data);
      return `
        <div class="inv-inspector compact-bar">
          <div class="insp-top-line">
            <strong class="rarity-${rarInfo.id}">${getSlotIcon(eq.slot)} ${eq.name}</strong>
            <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
            ${gs > 0 ? `<span class="badge">${gs} GS</span>` : `<span class="badge">무료 기본</span>`}
            <span class="badge">${eq.w}×${eq.h}칸 · 무게 ${eq.weight}</span>
            ${
              !eq.freeBasic
                ? `<button class="btn-inv-tool" style="margin-left:auto;" data-lobby-action="unequip">📦 창고 해제</button>`
                : ""
            }
          </div>
          <p class="muted" style="margin-top:3px;font-size:0.72rem;">${eq.desc}</p>
          ${renderEquipStatBlockHtml(eq, eq.affixes)}
        </div>
      `;
    }

    const item = stashGrid.items.find((i) => i.uid === lobbyInvSelection.uid);
    if (!item) return `<div class="inv-inspector compact-bar muted">장비를 선택하세요.</div>`;
    const def = data.itemMap[item.id];
    const rarInfo = getRarityInfo(item.rarity);
    const gs = getInstanceGearScore(item, data);
    return `
      <div class="inv-inspector compact-bar">
        <div class="insp-top-line">
          <strong class="rarity-${rarInfo.id}">${getSlotIcon(item.slot)} ${item.name}</strong>
          <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
          ${gs > 0 ? `<span class="badge">${gs} GS</span>` : ""}
          <span class="badge">${item.w}×${item.h}칸 · ${item.value}G</span>
          <div style="margin-left:auto;display:flex;gap:5px;">
            <button class="btn-primary btn-inv-tool" data-lobby-action="equip">⚔️ 장착</button>
            ${item.w !== item.h ? `<button class="btn-inv-tool" data-lobby-action="rotate">🔄 회전</button>` : ""}
          </div>
        </div>
        <p class="muted" style="margin-top:3px;font-size:0.72rem;">${item.desc}</p>
        ${def ? renderEquipStatBlockHtml(def, item.affixes) : ""}
      </div>
    `;
  };

  root.innerHTML = `
    <div class="lobby-sub-shell ${animateEnter ? "fx-enter" : ""}" id="lobby-inv-root">
      <div class="sub-topbar">
        <div>
          <h2>🎒 은신처 캐릭터 & 장비 창고</h2>
          <span class="muted">
            일반 던전(${normalCheck.ok ? "✔ 출정 가능" : "✖ 희귀↓·120GS↓ 초과"}) ·
            하이롤러(${hrCheck.ok ? "✔ 출정 가능" : "✖ 60GS↑ 필요"})
          </span>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          ${
            unequippedStarters.length > 0
              ? `<button class="btn-inv-tool" data-restore-all-starters="1">♻️ 기본장비 복구</button>`
              : ""
          }
          <button id="btn-back-hub" class="btn-primary">← 로비로</button>
        </div>
      </div>

      <!-- 2페이지 고딕 서약서 레이아웃 -->
      <div class="codex-inv-book">
        <!-- 좌측 페이지: 아치 캐릭터 쇼케이스 + 퍽/스킬 + RPG 능력치 장부 -->
        <section class="panel codex-left-page">
          ${renderCharacterTomePanel({
            profile,
            data,
            maxHp,
            deckCount: deckIds.length,
            showDeckOpen: showDeckDrawer,
            deckIds
          })}
        </section>

        <!-- 우측 페이지: 상단 인체 배치형 10슬롯 페이퍼돌 + 하단 8×5 테트리스 창고 -->
        <section class="panel codex-right-page">
          <div class="inv-section-head" style="margin-bottom:6px;">
            <h3>⚔️ 착용 장비 (10슬롯 · 드래그 장착/해제)</h3>
            <span class="badge" style="color:var(--accent-torch);">초라한 · 일반 · 희귀 · 영웅 · 전설</span>
          </div>

          ${renderAnatomicalPaperdoll({
            profile,
            data,
            selected: lobbyInvSelection,
            readOnly: false,
            allowStarterDrag: false
          })}

          <div class="codex-divider"></div>

          <div class="inv-section-head">
            <h3>📦 테트리스 장비 창고 (${stashGrid.items.length}점)</h3>
            <button id="btn-sort-lobby-stash" class="btn-primary btn-inv-tool">✨ 자동정리</button>
          </div>

          <div class="tetris-wrap">
            <div class="tetris-bg-grid stash-8x5">
              ${Array.from({ length: 40 }, () => '<div class="tetris-slot"></div>').join("")}
            </div>
            <div class="tetris-items-layer stash-8x5" data-drop-grid="stash">
              ${renderStashItemsHtml()}
            </div>
          </div>

          ${renderLobbyInspectorHtml()}

          <div class="codex-footer-bar">
            <span>장비 점수: <strong style="color:var(--accent-torch);">${eqStats.gearScore} GS</strong></span>
            <span>보유 금화: <strong style="color:#fde047;">${profile.gold} G</strong></span>
          </div>
        </section>
      </div>
    </div>
  `;

  const equipFromStashUid = (uid) => {
    const idx = stashGrid.items.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const item = stashGrid.items[idx];
    const slot = item.slot;
    const prevInst = getEquippedSlotInstance(profile, slot, data);

    stashGrid.items.splice(idx, 1);
    profile.equipped[slot] = {
      instId: item.instId,
      id: item.id,
      rarity: item.rarity,
      affixes: Array.isArray(item.affixes) ? item.affixes : []
    };

    if (prevInst && !prevInst.freeBasic) {
      const spot = findAutoPlacement(stashGrid, prevInst.w, prevInst.h);
      if (spot) {
        stashGrid.items.push({
          kind: "equipment",
          ...prevInst,
          uid: Date.now() + Math.floor(Math.random() * 1000),
          x: spot.x,
          y: spot.y,
          w: spot.w,
          h: spot.h,
          rotated: spot.rotated
        });
      }
    }

    syncLobbyStashFromGrid(profile, stashGrid);
    lobbyInvSelection = { zone: "equip", slotKey: slot };
    soundFx.playSteel();
    saveProfile(profile);
    onProfileChange();
  };

  const unequipSlotToStash = (slotKey, targetSpot = null) => {
    const eq = getEquippedSlotInstance(profile, slotKey, data);
    if (!eq || eq.freeBasic) return;
    const spot = targetSpot || findAutoPlacement(stashGrid, eq.w, eq.h);
    if (!spot) return;

    profile.equipped[slotKey] = null;
    const newUid = Date.now() + Math.floor(Math.random() * 1000);
    stashGrid.items.push({
      kind: "equipment",
      ...eq,
      uid: newUid,
      x: spot.x,
      y: spot.y,
      w: spot.w,
      h: spot.h,
      rotated: Boolean(spot.autoRotated)
    });
    syncLobbyStashFromGrid(profile, stashGrid);
    lobbyInvSelection = { zone: "stash", uid: newUid };
    soundFx.playSteel();
    saveProfile(profile);
    onProfileChange();
  };

  root.querySelector("#btn-back-hub").addEventListener("click", () => {
    detachInventoryDrag();
    onBack();
  });

  const deckBtn = root.querySelector("#btn-toggle-tome-deck");
  if (deckBtn) {
    deckBtn.addEventListener("click", () => {
      soundFx.playClick();
      showDeckDrawer = !showDeckDrawer;
      onProfileChange();
    });
  }

  const restoreAllBtn = root.querySelector("[data-restore-all-starters]");
  if (restoreAllBtn) {
    restoreAllBtn.addEventListener("click", () => {
      unequippedStarters.forEach((st) => {
        if (!profile.equipped[st.slot]) {
          profile.equipped[st.slot] = rollEquipmentInstance(st);
        }
      });
      soundFx.playSteel();
      saveProfile(profile);
      onProfileChange();
    });
  }

  root.querySelector("#btn-sort-lobby-stash").addEventListener("click", () => {
    autoSortLobbyStash(profile, data);
    lobbyInvSelection = null;
    soundFx.playSteel();
    onProfileChange();
  });

  root.querySelectorAll("[data-lobby-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const act = btn.dataset.lobbyAction;
      if (act === "equip" && lobbyInvSelection && lobbyInvSelection.zone === "stash") {
        equipFromStashUid(lobbyInvSelection.uid);
      } else if (act === "unequip" && lobbyInvSelection && lobbyInvSelection.zone === "equip") {
        unequipSlotToStash(lobbyInvSelection.slotKey);
      } else if (act === "rotate" && lobbyInvSelection && lobbyInvSelection.zone === "stash") {
        if (rotateItemInGrid(stashGrid, lobbyInvSelection.uid)) {
          syncLobbyStashFromGrid(profile, stashGrid);
          soundFx.playClick();
          saveProfile(profile);
          onProfileChange();
        }
      }
    });
  });

  bindTetrisInventoryDrag({
    container: root.querySelector("#lobby-inv-root"),
    grids: { stash: stashGrid },
    readOnly: false,
    onTapGridItem: (zone, uid) => {
      lobbyInvSelection = { zone, uid };
      onProfileChange();
    },
    onTapEquipSlot: (slotKey) => {
      lobbyInvSelection = { zone: "equip", slotKey };
      onProfileChange();
    },
    onDropToGrid: ({ uid, spot }) => {
      if (moveItemToSpot(stashGrid, uid, spot)) {
        syncLobbyStashFromGrid(profile, stashGrid);
        lobbyInvSelection = { zone: "stash", uid };
        soundFx.playClick();
        saveProfile(profile);
        onProfileChange();
      }
    },
    onDropToEquip: ({ uid }) => equipFromStashUid(uid),
    onDropEquipToGrid: ({ slotKey, spot }) => unequipSlotToStash(slotKey, spot)
  });
}
