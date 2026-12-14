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
  findAutoPlacement,
  getGridStats
} from "../engine/gridInventory.js";
import { getRarityInfo, normalizeRarity } from "../engine/rarity.js";
import {
  getInstanceGearScore,
  rollEquipmentInstance,
  getSlotIcon
} from "../engine/equipmentStats.js";
import {
  renderLeftEquipmentSheet,
  renderEquipStatBlockHtml
} from "./paperdollView.js";
import { renderItemArtSvg } from "./itemArt.js";
import { bindTetrisInventoryDrag, detachInventoryDrag } from "./gridDragController.js";
import { showModal } from "./modalView.js";

let lobbyInvSelection = null; // { zone: "stash", uid } | { zone: "equip", slotKey }

export function renderLobbyInventory({ root, profile, data, animateEnter = false, onBack, onProfileChange }) {
  detachInventoryDrag();
  root.classList.add("hub-fit");

  const curClass = data.classMap[profile.classId] || data.classes[0];
  const deckIds = buildEquipmentDeckIds(profile, data);
  const maxHp = calcBaseMaxHp(profile, data);
  const stashGrid = buildLobbyStashGrid(profile, data);
  const stashStats = getGridStats(stashGrid);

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

  const renderFloatingInspectorHtml = () => {
    if (!lobbyInvSelection) return "";

    if (lobbyInvSelection.zone === "equip") {
      const eq = getEquippedSlotInstance(profile, lobbyInvSelection.slotKey, data);
      if (!eq) return "";
      const rarInfo = getRarityInfo(eq.rarity);
      const gs = getInstanceGearScore(eq, data);
      return `
        <div class="inv-float-popover">
          <div class="insp-top-line">
            <strong class="rarity-${rarInfo.id}">${getSlotIcon(eq.slot)} ${eq.name}</strong>
            <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
            ${gs > 0 ? `<span class="badge">${gs} GS</span>` : `<span class="badge">기본</span>`}
            <div style="margin-left:auto;display:flex;gap:5px;">
              ${!eq.freeBasic ? `<button class="btn-inv-tool" data-lobby-action="unequip">📦 해제</button>` : ""}
              <button class="btn-inv-tool" data-lobby-action="close-insp">✕</button>
            </div>
          </div>
          <p class="muted" style="margin-top:3px;font-size:0.7rem;">${eq.desc}</p>
          ${renderEquipStatBlockHtml(eq, eq.affixes)}
        </div>
      `;
    }

    const item = stashGrid.items.find((i) => i.uid === lobbyInvSelection.uid);
    if (!item) return "";
    const def = data.itemMap[item.id];
    const rarInfo = getRarityInfo(item.rarity);
    const gs = getInstanceGearScore(item, data);
    return `
      <div class="inv-float-popover">
        <div class="insp-top-line">
          <strong class="rarity-${rarInfo.id}">${getSlotIcon(item.slot)} ${item.name}</strong>
          <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
          ${gs > 0 ? `<span class="badge">${gs} GS</span>` : ""}
          <span class="badge">${item.w}×${item.h} · ${item.value}G</span>
          <div style="margin-left:auto;display:flex;gap:5px;">
            <button class="btn-primary btn-inv-tool" data-lobby-action="equip">⚔️ 장착</button>
            ${item.w !== item.h ? `<button class="btn-inv-tool" data-lobby-action="rotate">🔄 회전</button>` : ""}
            <button class="btn-inv-tool" data-lobby-action="close-insp">✕</button>
          </div>
        </div>
        <p class="muted" style="margin-top:3px;font-size:0.7rem;">${item.desc}</p>
        ${def ? renderEquipStatBlockHtml(def, item.affixes) : ""}
      </div>
    `;
  };

  root.innerHTML = `
    <div class="oath-inv-screen ${animateEnter ? "fx-enter" : ""}" id="lobby-inv-root">
      <!-- 좌측 패널: 인체 10슬롯 페이퍼돌 + 캐릭터 명판/스킬 + 능력치 -->
      <section class="oath-inv-panel left-col">
        ${renderLeftEquipmentSheet({
          profile,
          data,
          maxHp,
          deckCount: deckIds.length,
          selected: lobbyInvSelection,
          readOnly: false,
          allowStarterDrag: false,
          onShowDeckBtn: true
        })}
      </section>

      <!-- 우측 패널: 가방/창고 (6×6 대형 테트리스 그리드 + 하단 자동정리) -->
      <section class="oath-inv-panel right-col">
        <div class="oath-bag-header">
          <div class="oath-bag-title">
            <span class="bag-title-ico">🎒</span>
            <h2>가방 · 창고 (소지품)</h2>
          </div>
          <div class="oath-bag-head-actions">
            ${
              unequippedStarters.length > 0
                ? `<button class="btn-inv-tool" data-restore-all-starters="1">♻️ 기본장비</button>`
                : ""
            }
            <button id="btn-back-hub" class="btn-inv-tool btn-back-compact">← 로비로</button>
          </div>
        </div>

        <div class="oath-grid-stage">
          <div class="tetris-wrap full-stretch">
            <div class="tetris-bg-grid stash-6x6">
              ${Array.from({ length: 36 }, () => '<div class="tetris-slot"></div>').join("")}
            </div>
            <div class="tetris-items-layer stash-6x6" data-drop-grid="stash">
              ${renderStashItemsHtml()}
            </div>
          </div>

          ${renderFloatingInspectorHtml()}
        </div>

        <div class="oath-bag-footer">
          <div class="oath-bag-cap">
            <span>🎒</span>
            <span>인벤토리 <strong>${stashStats.usedCells} / ${stashStats.totalCells}</strong></span>
            <span class="muted hide-narrow" style="font-size:0.72rem;">(${stashGrid.items.length}점 보관)</span>
          </div>
          <button id="btn-sort-lobby-stash" class="btn-primary btn-shine btn-autosort-gold">
            ✨ 자동정리
          </button>
        </div>
      </section>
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
    lobbyInvSelection = null;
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
    lobbyInvSelection = null;
    soundFx.playSteel();
    saveProfile(profile);
    onProfileChange();
  };

  root.querySelector("#btn-back-hub").addEventListener("click", () => {
    lobbyInvSelection = null;
    detachInventoryDrag();
    onBack();
  });

  const deckBtn = root.querySelector("#btn-open-sheet-deck");
  if (deckBtn) {
    deckBtn.addEventListener("click", () => {
      soundFx.playClick();
      showModal({
        title: `🃏 현재 시작 덱 (${deckIds.length}장)`,
        bodyHtml: `
          <p class="muted" style="margin-bottom:8px;">장착한 무기·보조·가슴 장비가 시작 덱을 결정합니다.</p>
          <div class="deck-preview-list">
            ${deckIds
              .map((cid) => {
                const c = data.cardMap[cid];
                return c ? `<span class="badge">${c.icon} ${c.name} (${c.cost})</span>` : "";
              })
              .join("")}
          </div>
        `,
        actions: [{ label: "닫기", className: "btn-primary" }]
      });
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
      if (act === "close-insp") {
        lobbyInvSelection = null;
        onProfileChange();
      } else if (act === "equip" && lobbyInvSelection && lobbyInvSelection.zone === "stash") {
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
      if (lobbyInvSelection && lobbyInvSelection.zone === zone && lobbyInvSelection.uid === uid) {
        lobbyInvSelection = null;
      } else {
        lobbyInvSelection = { zone, uid };
      }
      soundFx.playClick();
      onProfileChange();
    },
    onTapEquipSlot: (slotKey) => {
      if (lobbyInvSelection && lobbyInvSelection.zone === "equip" && lobbyInvSelection.slotKey === slotKey) {
        lobbyInvSelection = null;
      } else {
        lobbyInvSelection = { zone: "equip", slotKey };
      }
      soundFx.playClick();
      onProfileChange();
    },
    onDropToGrid: ({ uid, spot }) => {
      if (moveItemToSpot(stashGrid, uid, spot)) {
        syncLobbyStashFromGrid(profile, stashGrid);
        lobbyInvSelection = null;
        soundFx.playClick();
        saveProfile(profile);
        onProfileChange();
      }
    },
    onDropToEquip: ({ uid }) => equipFromStashUid(uid),
    onDropEquipToGrid: ({ slotKey, spot }) => unequipSlotToStash(slotKey, spot)
  });
}
