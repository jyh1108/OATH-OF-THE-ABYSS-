import { soundFx } from "../soundFx.js";
import {
  buildEquipmentDeckIds,
  calcBaseMaxHp,
  saveProfile,
  buildLobbyStashGrid,
  syncLobbyStashFromGrid,
  autoSortLobbyStash,
  buildLobbyBagGrid,
  syncLobbyBagFromGrid,
  autoSortLobbyBag,
  getEquippedSlotInstance,
  getBeltSlotInstance,
  MAX_STASH_TABS
} from "../state.js";
import {
  moveItemToSpot,
  rotateItemInGrid,
  findAutoPlacement,
  addItemToGrid,
  canAddItemToGrid,
  removeItemFromGrid,
  mergeStackItems,
  getGridStats,
  getItemMaxStack
} from "../engine/gridInventory.js";
import { getRarityInfo, normalizeRarity } from "../engine/rarity.js";
import {
  getWeaponSetKeys,
  getSlotSetNum,
  canEquipItemToSlot,
  canClassEquipItem,
  isBeltSlotKey,
  getConsumableBeltSlot,
  getInstanceGearScore,
  getScaledItemValue,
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

let lobbyInvSelection = null; // { zone: "stash"|"bag", uid } | { zone: "equip", slotKey }
let activeStorageTab = "stash"; // "bag" | "stash"
let activeLeftTab = "equip";    // "equip" | "detail"

export function renderLobbyInventory({ root, profile, data, animateEnter = false, onBack, onProfileChange }) {
  detachInventoryDrag();
  root.classList.add("hub-fit");

  const curClass = data.classMap[profile.classId] || data.classes[0];
  const deckIds = buildEquipmentDeckIds(profile, data);
  const maxHp = calcBaseMaxHp(profile, data);
  const bagGrid = buildLobbyBagGrid(profile, data);
  const stashGrid = buildLobbyStashGrid(profile, data);
  const bagStats = getGridStats(bagGrid);
  const stashStats = getGridStats(stashGrid);
  const unlockedTabs = Math.max(1, profile.stashUnlockedTabs || 1);

  const isBagView = activeStorageTab === "bag";
  const currentGrid = isBagView ? bagGrid : stashGrid;
  const currentStats = isBagView ? bagStats : stashStats;
  const currentZone = isBagView ? "bag" : "stash";

  const starterChestId = curClass.starter.chest || curClass.starter.armor;
  const starterIds = [curClass.starter.weapon, curClass.starter.offhand, starterChestId].filter(Boolean);
  const hasItemInStorage = (itemId) =>
    bagGrid.items.some((x) => x.id === itemId) || stashGrid.items.some((x) => x.id === itemId);
  const unequippedStarters = starterIds
    .map((id) => data.itemMap[id])
    .filter((it) => {
      if (!it) return false;
      const cur = getEquippedSlotInstance(profile, it.slot, data);
      if (cur && cur.id === it.id) return false;
      const curAlt = it.slot === "weapon"
        ? getEquippedSlotInstance(profile, "weapon2", data)
        : it.slot === "offhand"
        ? getEquippedSlotInstance(profile, "offhand2", data)
        : null;
      if (curAlt && curAlt.id === it.id) return false;
      return !hasItemInStorage(it.id);
    });

  const renderGridItemsHtml = (grid, zone) =>
    grid.items
      .map((it) => {
        const isSel =
          lobbyInvSelection &&
          lobbyInvSelection.zone === zone &&
          lobbyInvSelection.uid === it.uid;
        const rar = normalizeRarity(it.rarity);
        const qty = Math.max(1, it.qty || 1);
        const maxStack = getItemMaxStack(it);
        const isTiny = it.w === 1 && it.h === 1;
        const isShort = it.h === 1;
        const style = `grid-column:${it.x + 1} / span ${it.w}; grid-row:${it.y + 1} / span ${it.h};`;
        return `
          <button
            type="button"
            class="tetris-item kind-${it.kind || "equipment"} rarity-box-${rar} ${it.safeAllowed ? "safe-ok" : ""} ${isSel ? "selected" : ""} ${isTiny ? "tiny-cell" : ""} ${isShort && !isTiny ? "short-cell" : ""}"
            style="${style}"
            data-inv-zone="${zone}"
            data-inv-uid="${it.uid}"
            title="${it.name} (${it.w}×${it.h}${it.twoHanded ? " · 양손무기" : ""}${maxStack > 1 ? ` · ${qty}/${maxStack}개` : ""})"
          >
            ${it.twoHanded ? '<span class="tetris-2h-pill">양손</span>' : ""}
            <div class="tetris-art-wrap">${renderItemArtSvg(it)}</div>
            ${!isShort ? `<span class="tetris-item-name rarity-${rar}">${it.name}</span>` : ""}
            ${!isShort ? `<span class="tetris-item-size">${it.w}×${it.h}</span>` : ""}
            ${
              qty > 1
                ? `<span class="tetris-stack-qty ${qty >= maxStack ? "full" : ""}">×${qty}</span>`
                : ""
            }
          </button>
        `;
      })
      .join("");

  const renderFloatingInspectorHtml = () => {
    if (!lobbyInvSelection) return "";

    if (lobbyInvSelection.zone === "equip") {
      if (isBeltSlotKey(lobbyInvSelection.slotKey)) {
        const bItem = getBeltSlotInstance(profile, lobbyInvSelection.slotKey, data);
        if (!bItem) return "";
        const rarInfo = getRarityInfo(bItem.rarity);
        return `
          <div class="inv-float-popover">
            <div class="insp-top-line">
              <strong class="rarity-${rarInfo.id}">${bItem.icon || "🧪"} ${bItem.name}</strong>
              <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
              <span class="badge">벨트 3 · ${bItem.qty}/${bItem.maxStack || 3}</span>
              <div style="margin-left:auto;display:flex;gap:5px;">
                <button class="btn-inv-tool" data-lobby-action="unequip">📦 ${isBagView ? "가방" : "창고"} 해제</button>
                <button class="btn-inv-tool" data-lobby-action="close-insp">✕</button>
              </div>
            </div>
            <p class="muted" style="margin-top:3px;font-size:0.7rem;">${bItem.desc}</p>
          </div>
        `;
      }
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
              <button class="btn-inv-tool" data-lobby-action="unequip">📦 ${isBagView ? "가방" : "창고"} 해제</button>
              <button class="btn-inv-tool" data-lobby-action="close-insp">✕</button>
            </div>
          </div>
          <p class="muted" style="margin-top:3px;font-size:0.7rem;">${eq.desc}</p>
          ${renderEquipStatBlockHtml(eq, eq.affixes, eq.rarity, profile.classId)}
        </div>
      `;
    }

    const srcGrid = lobbyInvSelection.zone === "bag" ? bagGrid : stashGrid;
    const item = srcGrid.items.find((i) => i.uid === lobbyInvSelection.uid);
    if (!item) return "";
    const def = item.kind === "equipment" ? data.itemMap[item.id] : null;
    const rarInfo = getRarityInfo(item.rarity);
    const gs = def ? getInstanceGearScore(item, data) : 0;
    const isEq = item.kind === "equipment";
    const isWeaponOrOff = isEq && (item.slot === "weapon" || item.slot === "offhand");
    const otherZoneLabel = lobbyInvSelection.zone === "bag" ? "📦 창고 1로 보내기" : "🎒 가방에 챙기기";

    return `
      <div class="inv-float-popover">
        <div class="insp-top-line">
          <strong class="rarity-${rarInfo.id}">${isEq ? getSlotIcon(item.slot) : item.icon || "📦"} ${item.name}</strong>
          <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
          ${gs > 0 ? `<span class="badge">${gs} GS</span>` : ""}
          <span class="badge">${item.w}×${item.h} · ${(def ? getScaledItemValue(def, item.rarity) : item.value) * (item.qty || 1)}G</span>
          <div style="margin-left:auto;display:flex;gap:4px;flex-wrap:wrap;">
            ${
              isEq && !canClassEquipItem(def || item, profile.classId)
                ? `<span class="badge equip-class-locked">🚫 착용 불가</span>`
                : isEq && def && def.canOffhand
                ? `<button class="btn-primary btn-inv-tool" data-lobby-action="equip-s1">1번 주</button>
                   <button class="btn-primary btn-inv-tool" data-lobby-action="equip-s1-off">1번 보조</button>
                   <button class="btn-primary btn-inv-tool" data-lobby-action="equip-s2">2번 주</button>
                   <button class="btn-primary btn-inv-tool" data-lobby-action="equip-s2-off">2번 보조</button>`
                : isWeaponOrOff
                ? `<button class="btn-primary btn-inv-tool" data-lobby-action="equip-s1">1번 장착</button>
                   <button class="btn-primary btn-inv-tool" data-lobby-action="equip-s2">2번 장착</button>`
                : isEq
                ? `<button class="btn-primary btn-inv-tool" data-lobby-action="equip">⚔️ 장착</button>`
                : getConsumableBeltSlot(item)
                ? `<button class="btn-primary btn-inv-tool" data-lobby-action="equip-belt">${getConsumableBeltSlot(item) === "belt_oil" ? "🔥 벨트 장착" : "🧪 벨트 장착"}</button>`
                : ""
            }
            <button class="btn-inv-tool" data-lobby-action="transfer-zone">${otherZoneLabel}</button>
            ${item.w !== item.h ? `<button class="btn-inv-tool" data-lobby-action="rotate">🔄 회전</button>` : ""}
            ${item.freeBasic ? `<button class="btn-danger btn-inv-tool" data-lobby-action="discard-basic">버리기</button>` : ""}
            <button class="btn-inv-tool" data-lobby-action="close-insp">✕</button>
          </div>
        </div>
        <p class="muted" style="margin-top:3px;font-size:0.7rem;">${item.desc}</p>
        ${def ? renderEquipStatBlockHtml(def, item.affixes, item.rarity, profile.classId) : ""}
      </div>
    `;
  };

  root.innerHTML = `
    <div class="oath-inv-screen ${animateEnter ? "fx-enter" : ""}" id="lobby-inv-root">
      <!-- 좌측 패널: 1·2번 무기세트 + 13슬롯 대칭 페이퍼돌 + 명판/스킬 + 6대 능력치 -->
      <section class="oath-inv-panel left-col">
        ${renderLeftEquipmentSheet({
          profile,
          data,
          maxHp,
          deckCount: deckIds.length,
          selected: lobbyInvSelection,
          activeLeftTab,
          readOnly: false,
    classId: profile.classId,
          allowStarterDrag: true,
          onShowDeckBtn: true
        })}
      </section>

      <!-- 우측 패널: 탭 전환형 가방(10×5=50칸) / 창고 1(10×15=150칸, 3배) -->
      <section class="oath-inv-panel right-col">
        <div class="oath-bag-header">
          <div class="stash-tab-strip" role="tablist" aria-label="가방 및 창고 전환">
            <button
              type="button"
              class="stash-tab-btn ${isBagView ? "active" : ""}"
              data-switch-storage="bag"
              data-drop-tab="bag"
              title="내 출정 가방 (10×5 = 50칸 · 아이템을 이 탭 위로 드래그해도 이동 가능)"
            >
              🎒 가방 (${bagStats.usedCells}/50)
            </button>
            <button
              type="button"
              class="stash-tab-btn ${!isBagView ? "active" : ""}"
              data-switch-storage="stash"
              data-drop-tab="stash"
              title="은신처 창고 1 (10×15 = 150칸 · 가방의 3배 · 아이템을 이 탭 위로 드래그해도 보관 가능)"
            >
              📦 창고 1 (${stashStats.usedCells}/150)
            </button>
            ${Array.from({ length: MAX_STASH_TABS - 1 }, (_, i) => {
              const tabNum = i + 2;
              const isUnlocked = tabNum <= unlockedTabs;
              return `
                <button
                  type="button"
                  class="stash-tab-btn ${!isUnlocked ? "locked" : ""}"
                  data-stash-lock="${tabNum}"
                  title="창고 ${tabNum} (추후 확장권으로 해금 예정)"
                >
                  🔒 ${tabNum}
                </button>
              `;
            }).join("")}
          </div>

          <div class="oath-bag-head-actions">
            ${
              unequippedStarters.length > 0
                ? `<button class="btn-inv-tool" data-restore-all-starters="1">♻️ 기본</button>`
                : ""
            }
            <button id="btn-back-hub" class="btn-inv-tool btn-back-compact">← 로비</button>
          </div>
        </div>

        <div class="oath-grid-stage">
          ${
            isBagView
              ? `
            <div class="tetris-wrap full-stretch">
              <div class="tetris-bg-grid bag-10x5">
                ${Array.from({ length: 50 }, () => '<div class="tetris-slot"></div>').join("")}
              </div>
              <div class="tetris-items-layer bag-10x5" data-drop-grid="bag">
                ${renderGridItemsHtml(currentGrid, "bag")}
              </div>
            </div>
          `
              : `
            <div class="tetris-scroll-viewport" id="stash-scroll-viewport">
              <div class="tetris-wrap stash-scroll-wrap">
                <div class="tetris-bg-grid stash-10x15">
                  ${Array.from({ length: 150 }, () => '<div class="tetris-slot"></div>').join("")}
                </div>
                <div class="tetris-items-layer stash-10x15" data-drop-grid="stash">
                  ${renderGridItemsHtml(currentGrid, "stash")}
                </div>
              </div>
            </div>
          `
          }

          ${renderFloatingInspectorHtml()}
        </div>

        <div class="oath-bag-footer">
          <div class="oath-bag-cap">
            <span>${isBagView ? "🎒" : "📦"}</span>
            <span>
              ${isBagView ? "출정 가방" : "은신처 창고 1"}
              <strong>${currentStats.usedCells} / ${currentStats.totalCells}칸</strong>
            </span>
            <span class="muted hide-narrow" style="font-size:0.7rem;">
              ${isBagView ? "· 10×5 (출정 시 지참 · 창고 탭으로 드래그 보관)" : "· 10×15 (가방 3배 · 빈 칸 스와이프로 스크롤)"}
            </span>
          </div>
          <button id="btn-sort-active-storage" class="btn-primary btn-shine btn-autosort-gold">
            ✨ 자동정리
          </button>
        </div>
      </section>
    </div>
  `;

  const syncAll = () => {
    syncLobbyBagFromGrid(profile, bagGrid);
    syncLobbyStashFromGrid(profile, stashGrid);
    saveProfile(profile);
  };

  const returnInstToGrid = (targetGrid, inst) => {
    if (!inst) return true;
    const spot = findAutoPlacement(targetGrid, inst.w, inst.h);
    if (!spot) return false;
    targetGrid.items.push({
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

  const returnInstPreferCurrent = (inst) => {
    if (!inst) return true;
    const primary = isBagView ? bagGrid : stashGrid;
    const fallback = isBagView ? stashGrid : bagGrid;
    if (returnInstToGrid(primary, inst)) return true;
    return returnInstToGrid(fallback, inst);
  };

  const equipBeltFromGridUid = (fromZone, uid, preferredSlotKey = null) => {
    const srcGrid = fromZone === "bag" ? bagGrid : stashGrid;
    const idx = srcGrid.items.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const item = srcGrid.items[idx];
    const beltKey = getConsumableBeltSlot(item);
    if (!beltKey) return;
    if (preferredSlotKey && preferredSlotKey !== beltKey) {
      soundFx.playClassSelect("locked");
      return;
    }
    if (!profile.belt) profile.belt = { belt_potion: null, belt_oil: null };
    const cur = getBeltSlotInstance(profile, beltKey, data);
    const maxS = item.maxStack || 3;
    const srcQty = Math.max(1, item.qty || 1);

    if (cur && cur.id === item.id) {
      const room = Math.max(0, maxS - cur.qty);
      if (room <= 0) {
        soundFx.playClassSelect("locked");
        return;
      }
      const moved = Math.min(room, srcQty);
      profile.belt[beltKey] = { id: cur.id, qty: cur.qty + moved };
      if (srcQty - moved <= 0) {
        srcGrid.items.splice(idx, 1);
      } else {
        item.qty = srcQty - moved;
      }
    } else {
      srcGrid.items.splice(idx, 1);
      if (cur) {
        const prevPlaced = addItemToGrid(srcGrid, { ...cur }) || addItemToGrid(fromZone === "bag" ? stashGrid : bagGrid, { ...cur });
        if (!prevPlaced) {
          srcGrid.items.splice(idx, 0, item);
          soundFx.playClassSelect("locked");
          return;
        }
      }
      const equipQty = Math.min(maxS, srcQty);
      profile.belt[beltKey] = { id: item.id, qty: equipQty };
      if (srcQty > equipQty) {
        addItemToGrid(srcGrid, { ...item, qty: srcQty - equipQty });
      }
    }
    lobbyInvSelection = { zone: "equip", slotKey: beltKey };
    soundFx.playLoot();
    syncAll();
    onProfileChange();
  };

  const equipFromGridUid = (fromZone, uid, preferredSlotKey = null) => {
    const srcGrid = fromZone === "bag" ? bagGrid : stashGrid;
    const idx = srcGrid.items.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const item = srcGrid.items[idx];
    if (isBeltSlotKey(preferredSlotKey) || getConsumableBeltSlot(item)) {
      equipBeltFromGridUid(fromZone, uid, preferredSlotKey);
      return;
    }
    if (item.kind !== "equipment") return;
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

    if (!canEquipItemToSlot({ kind: "equipment", ...def }, targetSlot, profile.classId)) { soundFx.playClassSelect("locked"); return; }

    const newInstObj = {
      instId: item.instId,
      id: item.id,
      rarity: item.rarity,
      affixes: Array.isArray(item.affixes) ? item.affixes : []
    };

    srcGrid.items.splice(idx, 1);

    const setNum = getSlotSetNum(targetSlot);
    if (setNum > 0) {
      const { mainKey, offKey } = getWeaponSetKeys(setNum);
      const prevMain = getEquippedSlotInstance(profile, mainKey, data);
      const prevOff = getEquippedSlotInstance(profile, offKey, data);

      const isOffTarget = targetSlot === offKey;
      if (def.slot === "weapon" && def.twoHanded) {
        returnInstPreferCurrent(prevMain);
        returnInstPreferCurrent(prevOff);
        profile.equipped[mainKey] = newInstObj;
        profile.equipped[offKey] = null;
      } else if (isOffTarget) {
        if (prevMain && prevMain.twoHanded) {
          returnInstPreferCurrent(prevMain);
          profile.equipped[mainKey] = null;
        }
        returnInstPreferCurrent(prevOff);
        profile.equipped[offKey] = newInstObj;
      } else {
        returnInstPreferCurrent(prevMain);
        profile.equipped[mainKey] = newInstObj;
      }
    } else {
      const prevInst = getEquippedSlotInstance(profile, targetSlot, data);
      returnInstPreferCurrent(prevInst);
      profile.equipped[targetSlot] = newInstObj;
    }

    lobbyInvSelection = null;
    soundFx.playSteel();
    syncAll();
    onProfileChange();
  };

  const moveBetweenEquipSlots = (fromSlotKey, toSlotKey) => {
    const srcInst = getEquippedSlotInstance(profile, fromSlotKey, data);
    if (!srcInst || !canEquipItemToSlot({ kind: "equipment", ...srcInst }, toSlotKey, profile.classId)) { soundFx.playClassSelect("locked"); return; }

    if (fromSlotKey === toSlotKey) return;
    const toSetNum = getSlotSetNum(toSlotKey);
    if (toSetNum > 0 && toSetNum === getSlotSetNum(fromSlotKey) && !srcInst.canOffhand) return;

    const srcObj = {
      instId: srcInst.instId,
      id: srcInst.id,
      rarity: srcInst.rarity,
      affixes: Array.isArray(srcInst.affixes) ? srcInst.affixes : []
    };

    if (toSetNum > 0) {
      const { mainKey, offKey } = getWeaponSetKeys(toSetNum);
      const dstMain = getEquippedSlotInstance(profile, mainKey, data);
      const dstOff = getEquippedSlotInstance(profile, offKey, data);

      profile.equipped[fromSlotKey] = null;

      const isOffTarget = toSlotKey === offKey;
      if (srcInst.slot === "weapon" && srcInst.twoHanded) {
        if (fromSlotKey !== mainKey) returnInstPreferCurrent(dstMain);
        if (fromSlotKey !== offKey) returnInstPreferCurrent(dstOff);
        profile.equipped[mainKey] = srcObj;
        profile.equipped[offKey] = null;
      } else if (isOffTarget) {
        if (dstMain && dstMain.twoHanded && fromSlotKey !== mainKey) {
          returnInstPreferCurrent(dstMain);
          profile.equipped[mainKey] = null;
        }
        if (fromSlotKey !== offKey) returnInstPreferCurrent(dstOff);
        profile.equipped[offKey] = srcObj;
      } else {
        if (fromSlotKey !== mainKey) returnInstPreferCurrent(dstMain);
        profile.equipped[mainKey] = srcObj;
      }
    } else {
      const dstRaw = profile.equipped[toSlotKey] || null;
      profile.equipped[toSlotKey] = srcObj;
      profile.equipped[fromSlotKey] = dstRaw;
    }

    lobbyInvSelection = null;
    soundFx.playSteel();
    syncAll();
    onProfileChange();
  };

  const unequipSlotToZone = (slotKey, toZone = currentZone, targetSpot = null) => {
    if (isBeltSlotKey(slotKey)) {
      const bItem = getBeltSlotInstance(profile, slotKey, data);
      if (!bItem) return;
      const dstGrid = toZone === "bag" ? bagGrid : stashGrid;
      if (targetSpot) {
        dstGrid.items.push({
          ...bItem,
          uid: Date.now() + Math.floor(Math.random() * 10000),
          x: targetSpot.x,
          y: targetSpot.y,
          w: targetSpot.w,
          h: targetSpot.h,
          rotated: Boolean(targetSpot.autoRotated)
        });
      } else {
        const added = addItemToGrid(dstGrid, { ...bItem });
        if (!added) {
          soundFx.playClassSelect("locked");
          return;
        }
      }
      profile.belt[slotKey] = null;
      lobbyInvSelection = null;
      soundFx.playClick();
      syncAll();
      onProfileChange();
      return;
    }
    const eq = getEquippedSlotInstance(profile, slotKey, data);
    if (!eq) return;
    const dstGrid = toZone === "bag" ? bagGrid : stashGrid;
    const spot = targetSpot || findAutoPlacement(dstGrid, eq.w, eq.h);
    if (!spot) {
      soundFx.playClassSelect("locked");
      return;
    }

    profile.equipped[slotKey] = null;
    dstGrid.items.push({
      kind: "equipment",
      ...eq,
      uid: Date.now() + Math.floor(Math.random() * 10000),
      x: spot.x,
      y: spot.y,
      w: spot.w,
      h: spot.h,
      rotated: Boolean(spot.autoRotated)
    });
    lobbyInvSelection = null;
    soundFx.playSteel();
    syncAll();
    onProfileChange();
  };

  const transferItemToOtherZone = (fromZone, uid, toZone) => {
    if (fromZone === toZone) return;
    const fromGrid = fromZone === "bag" ? bagGrid : stashGrid;
    const toGrid = toZone === "bag" ? bagGrid : stashGrid;
    const item = fromGrid.items.find((i) => i.uid === uid);
    if (!item) return;

    if (!canAddItemToGrid(toGrid, item)) {
      soundFx.playClassSelect("locked");
      showModal({
        title: `⚠️ ${toZone === "bag" ? "가방" : "창고 1"} 공간 부족`,
        bodyHtml: `<p>${toZone === "bag" ? "출정 가방(10×5 · 50칸)" : "은신처 창고 1(10×15 · 150칸)"}에 빈 칸이 부족합니다.</p>`,
        actions: [{ label: "확인", className: "btn-primary" }]
      });
      return;
    }

    removeItemFromGrid(fromGrid, uid);
    addItemToGrid(toGrid, { ...item });
    lobbyInvSelection = null;
    soundFx.playClick();
    syncAll();
    onProfileChange();
  };

  root.querySelector("#btn-back-hub").addEventListener("click", () => {
    lobbyInvSelection = null;
    activeLeftTab = "equip";
    detachInventoryDrag();
    onBack();
  });

  // 좌측 착용 장비 ↔ 상세보기 탭 전환
  root.querySelectorAll("[data-switch-left]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.switchLeft;
      if (activeLeftTab === next) return;
      activeLeftTab = next;
      if (next === "detail" && lobbyInvSelection && lobbyInvSelection.zone === "equip") {
        lobbyInvSelection = null;
      }
      soundFx.playClick();
      onProfileChange();
    });
  });

  // 가방 ↔ 창고 1 탭 전환
  root.querySelectorAll("[data-switch-storage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextTab = btn.dataset.switchStorage;
      if (activeStorageTab === nextTab) return;
      activeStorageTab = nextTab;
      lobbyInvSelection = null;
      soundFx.playClick();
      onProfileChange();
    });
  });

  // 잠긴 창고 탭 안내
  root.querySelectorAll("[data-stash-lock]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tabNum = Number(btn.dataset.stashLock);
      soundFx.playClassSelect("locked");
      showModal({
        title: `🔒 은신처 창고 ${tabNum} (확장 예정)`,
        bodyHtml: `<p>현재 <strong>창고 1 (10×15 = 150칸 · 가방의 3배)</strong>이 기본 개방되어 있습니다.</p><p class="muted" style="margin-top:6px;">추후 보급관 마르코 상점에서 창고 확장권으로 ${tabNum}번 창고를 추가 해금할 수 있습니다.</p>`,
        actions: [{ label: "확인", className: "btn-primary" }]
      });
    });
  });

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

  root.querySelector("#btn-sort-active-storage").addEventListener("click", () => {
    if (isBagView) autoSortLobbyBag(profile, data);
    else autoSortLobbyStash(profile, data);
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
      } else if (act === "unequip" && lobbyInvSelection && lobbyInvSelection.zone === "equip") {
        unequipSlotToZone(lobbyInvSelection.slotKey, currentZone);
      } else if (lobbyInvSelection && (lobbyInvSelection.zone === "stash" || lobbyInvSelection.zone === "bag")) {
        const z = lobbyInvSelection.zone;
        const g = z === "bag" ? bagGrid : stashGrid;
        const it = g.items.find((i) => i.uid === lobbyInvSelection.uid);
        if (!it) return;

        if (act === "equip" || act === "equip-belt") {
          equipFromGridUid(z, it.uid);
        } else if (act === "equip-s1") {
          equipFromGridUid(z, it.uid, it.slot === "offhand" ? "offhand" : "weapon");
        } else if (act === "equip-s1-off") {
          equipFromGridUid(z, it.uid, "offhand");
        } else if (act === "equip-s2") {
          equipFromGridUid(z, it.uid, it.slot === "offhand" ? "offhand2" : "weapon2");
        } else if (act === "equip-s2-off") {
          equipFromGridUid(z, it.uid, "offhand2");
        } else if (act === "transfer-zone") {
          transferItemToOtherZone(z, it.uid, z === "bag" ? "stash" : "bag");
        } else if (act === "rotate") {
          if (rotateItemInGrid(g, it.uid)) {
            soundFx.playClick();
            syncAll();
            onProfileChange();
          }
        } else if (act === "discard-basic" && it.freeBasic) {
          removeItemFromGrid(g, it.uid);
          lobbyInvSelection = null;
          soundFx.playClick();
          syncAll();
          onProfileChange();
        }
      }
    });
  });

  bindTetrisInventoryDrag({
    container: root.querySelector("#lobby-inv-root"),
    grids: { [currentZone]: currentGrid },
    readOnly: false,
    classId: profile.classId,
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
      if (moveItemToSpot(currentGrid, uid, spot)) {
        lobbyInvSelection = null;
        soundFx.playClick();
        syncAll();
        onProfileChange();
      }
    },
    onMergeStack: ({ srcUid, targetUid }) => {
      if (mergeStackItems(currentGrid, srcUid, currentGrid, targetUid)) {
        lobbyInvSelection = null;
        soundFx.playLoot();
        syncAll();
        onProfileChange();
      }
    },
    onDropToEquip: ({ fromZone, uid, fromSlotKey, slotKey }) => {
      if (fromZone === "equip" && fromSlotKey) {
        moveBetweenEquipSlots(fromSlotKey, slotKey);
      } else {
        equipFromGridUid(fromZone, uid, slotKey);
      }
    },
    onDropEquipToGrid: ({ slotKey, toZone, spot }) => unequipSlotToZone(slotKey, toZone, spot),
    onDropToTab: ({ sourceType, fromZone, uid, slotKey, toZone }) => {
      if (sourceType === "equip" && slotKey) {
        unequipSlotToZone(slotKey, toZone);
      } else if (sourceType === "grid") {
        transferItemToOtherZone(fromZone, uid, toZone);
      }
    }
  });

  // 상세정보창 바깥의 빈 칸/배경을 누르면 상세정보창 자동 닫기
  const lobbyInvRoot = root.querySelector("#lobby-inv-root");
  if (lobbyInvRoot && lobbyInvSelection) {
    lobbyInvRoot.addEventListener("click", (e) => {
      if (
        e.target.closest(".inv-float-popover") ||
        e.target.closest("[data-inv-uid]") ||
        e.target.closest("[data-equipped-drag-slot]") ||
        e.target.closest("button")
      ) {
        return;
      }
      lobbyInvSelection = null;
      onProfileChange();
    });
  }
}
