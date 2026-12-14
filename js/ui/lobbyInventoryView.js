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
  getWeaponSetKeys,
  getSlotSetNum,
  canEquipItemToSlot,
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
            title="${it.name} (${it.w}×${it.h}${it.twoHanded ? " · 양손무기" : ""})"
          >
            ${it.twoHanded ? '<span class="tetris-2h-pill">양손</span>' : ""}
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
    const isWeaponOrOff = item.slot === "weapon" || item.slot === "offhand";

    return `
      <div class="inv-float-popover">
        <div class="insp-top-line">
          <strong class="rarity-${rarInfo.id}">${getSlotIcon(item.slot)} ${item.name}</strong>
          <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
          ${gs > 0 ? `<span class="badge">${gs} GS</span>` : ""}
          <span class="badge">${item.w}×${item.h} · ${item.value}G</span>
          <div style="margin-left:auto;display:flex;gap:4px;flex-wrap:wrap;">
            ${
              isWeaponOrOff
                ? `<button class="btn-primary btn-inv-tool" data-lobby-action="equip-s1">1번 장착</button>
                   <button class="btn-primary btn-inv-tool" data-lobby-action="equip-s2">2번 장착</button>`
                : `<button class="btn-primary btn-inv-tool" data-lobby-action="equip">⚔️ 장착</button>`
            }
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
      <!-- 좌측 패널: 1·2번 무기세트 + 인체 13슬롯 페이퍼돌 + 명판/스킬 + 능력치 -->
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

  const returnInstToStashGrid = (inst) => {
    if (!inst || inst.freeBasic) return true;
    const spot = findAutoPlacement(stashGrid, inst.w, inst.h);
    if (!spot) return false;
    stashGrid.items.push({
      kind: "equipment",
      ...inst,
      uid: Date.now() + Math.floor(Math.random() * 10000),
      x: spot.x,
      y: spot.y,
      w: spot.w,
      h: spot.h,
      rotated: spot.rotated
    });
    return true;
  };

  /**
   * 한손/양손 무기 및 반지1·2 규칙을 모두 처리하는 은신처 장착 함수
   */
  const equipFromStashUid = (uid, preferredSlotKey = null) => {
    const idx = stashGrid.items.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const item = stashGrid.items[idx];
    const def = data.itemMap[item.id];
    if (!def) return;

    let targetSlot = preferredSlotKey;
    if (!targetSlot) {
      if (def.slot === "weapon") {
        targetSlot = profile.activeWeaponSet === 2 ? "weapon2" : "weapon";
      } else if (def.slot === "offhand") {
        targetSlot = profile.activeWeaponSet === 2 ? "offhand2" : "offhand";
      } else if (def.slot === "ring") {
        targetSlot = !profile.equipped.ring ? "ring" : !profile.equipped.ring2 ? "ring2" : "ring";
      } else {
        targetSlot = def.slot;
      }
    }

    if (!canEquipItemToSlot({ kind: "equipment", ...def }, targetSlot)) return;

    const newInstObj = {
      instId: item.instId,
      id: item.id,
      rarity: item.rarity,
      affixes: Array.isArray(item.affixes) ? item.affixes : []
    };

    // 먼저 창고 그리드에서 장착할 아이템을 꺼냄 (공간 확보)
    stashGrid.items.splice(idx, 1);

    const setNum = getSlotSetNum(targetSlot);
    if (setNum > 0) {
      const { mainKey, offKey } = getWeaponSetKeys(setNum);
      const prevMain = getEquippedSlotInstance(profile, mainKey, data);
      const prevOff = getEquippedSlotInstance(profile, offKey, data);

      if (def.slot === "weapon" && def.twoHanded) {
        // 양손무기 장착: 해당 세트의 주무기 + 보조무기 모두 해제 후 양손 점유
        returnInstToStashGrid(prevMain);
        returnInstToStashGrid(prevOff);
        profile.equipped[mainKey] = newInstObj;
        profile.equipped[offKey] = null;
      } else if (def.slot === "weapon") {
        // 한손무기 장착: 기존 주무기(또는 양손무기)만 해제, 보조무기 유지
        returnInstToStashGrid(prevMain);
        profile.equipped[mainKey] = newInstObj;
      } else if (def.slot === "offhand") {
        // 보조무기 장착: 기존 주무기가 양손무기라면 양손무기 해제 후 보조무기 장착
        if (prevMain && prevMain.twoHanded) {
          returnInstToStashGrid(prevMain);
          profile.equipped[mainKey] = null;
        }
        returnInstToStashGrid(prevOff);
        profile.equipped[offKey] = newInstObj;
      }
    } else {
      const prevInst = getEquippedSlotInstance(profile, targetSlot, data);
      returnInstToStashGrid(prevInst);
      profile.equipped[targetSlot] = newInstObj;
    }

    syncLobbyStashFromGrid(profile, stashGrid);
    lobbyInvSelection = null;
    soundFx.playSteel();
    saveProfile(profile);
    onProfileChange();
  };

  /**
   * 장착 슬롯 ↔ 장착 슬롯 이동 (예: 1번 세트 무기 → 2번 세트 / 반지1 ↔ 반지2)
   */
  const moveBetweenEquipSlots = (fromSlotKey, toSlotKey) => {
    const srcInst = getEquippedSlotInstance(profile, fromSlotKey, data);
    if (!srcInst || !canEquipItemToSlot({ kind: "equipment", ...srcInst }, toSlotKey)) return;

    const toSetNum = getSlotSetNum(toSlotKey);
    const srcObj = {
      instId: srcInst.instId,
      id: srcInst.id,
      rarity: srcInst.rarity,
      affixes: Array.isArray(srcInst.affixes) ? srcInst.affixes : []
    };

    // 같은 무기 세트 내 이동은 무시
    if (toSetNum > 0 && toSetNum === getSlotSetNum(fromSlotKey)) return;

    if (toSetNum > 0) {
      const { mainKey, offKey } = getWeaponSetKeys(toSetNum);
      const dstMain = getEquippedSlotInstance(profile, mainKey, data);
      const dstOff = getEquippedSlotInstance(profile, offKey, data);

      profile.equipped[fromSlotKey] = null;

      if (srcInst.slot === "weapon" && srcInst.twoHanded) {
        returnInstToStashGrid(dstMain);
        returnInstToStashGrid(dstOff);
        profile.equipped[mainKey] = srcObj;
        profile.equipped[offKey] = null;
      } else if (srcInst.slot === "weapon") {
        returnInstToStashGrid(dstMain);
        profile.equipped[mainKey] = srcObj;
      } else if (srcInst.slot === "offhand") {
        if (dstMain && dstMain.twoHanded) {
          returnInstToStashGrid(dstMain);
          profile.equipped[mainKey] = null;
        }
        returnInstToStashGrid(dstOff);
        profile.equipped[offKey] = srcObj;
      }
    } else {
      // 반지1 ↔ 반지2 스왑
      const dstRaw = profile.equipped[toSlotKey] || null;
      profile.equipped[toSlotKey] = srcObj;
      profile.equipped[fromSlotKey] = dstRaw;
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
    const newUid = Date.now() + Math.floor(Math.random() * 10000);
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

  // 1번 / 2번 무기 세트 활성 전환
  root.querySelectorAll("[data-switch-wset]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const nextSet = Number(btn.dataset.switchWset) === 2 ? 2 : 1;
      if (profile.activeWeaponSet === nextSet) return;
      profile.activeWeaponSet = nextSet;
      soundFx.playSteel();
      saveProfile(profile);
      onProfileChange();
    });
  });

  const deckBtn = root.querySelector("#btn-open-sheet-deck");
  if (deckBtn) {
    deckBtn.addEventListener("click", () => {
      soundFx.playClick();
      const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
      showModal({
        title: `🃏 현재 시작 덱 (${activeSet}번 무기 세트 · ${deckIds.length}장)`,
        bodyHtml: `
          <p class="muted" style="margin-bottom:8px;">활성화된 ${activeSet}번 무기 세트와 가슴 장비가 시작 덱을 결정합니다.</p>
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
          // 1번 세트에 양손무기가 있으면 보조무기 복구 스킵
          if (st.slot === "offhand") {
            const curW = getEquippedSlotInstance(profile, "weapon", data);
            if (curW && curW.twoHanded) return;
          }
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
      } else if (act === "equip-s1" && lobbyInvSelection && lobbyInvSelection.zone === "stash") {
        const it = stashGrid.items.find((i) => i.uid === lobbyInvSelection.uid);
        if (it) equipFromStashUid(it.uid, it.slot === "offhand" ? "offhand" : "weapon");
      } else if (act === "equip-s2" && lobbyInvSelection && lobbyInvSelection.zone === "stash") {
        const it = stashGrid.items.find((i) => i.uid === lobbyInvSelection.uid);
        if (it) equipFromStashUid(it.uid, it.slot === "offhand" ? "offhand2" : "weapon2");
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
    onDropToEquip: ({ fromZone, uid, fromSlotKey, slotKey }) => {
      if (fromZone === "equip" && fromSlotKey) {
        moveBetweenEquipSlots(fromSlotKey, slotKey);
      } else {
        equipFromStashUid(uid, slotKey);
      }
    },
    onDropEquipToGrid: ({ slotKey, spot }) => unequipSlotToStash(slotKey, spot)
  });
}
