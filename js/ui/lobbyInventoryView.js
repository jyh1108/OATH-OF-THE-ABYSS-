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
  EQUIP_SLOT_DEFS,
  calcProfileEquipmentStats,
  checkDungeonEntry,
  getBaseFixedStats,
  formatStatEntries,
  formatAffixList,
  getInstanceGearScore,
  rollEquipmentInstance,
  getSlotIcon
} from "../engine/equipmentStats.js";
import { renderClassPortraitSvg } from "./heroArt.js";
import { bindTetrisInventoryDrag, detachInventoryDrag } from "./gridDragController.js";

let lobbyInvSelection = null; // { zone: "stash", uid } | { zone: "equip", slotKey }

function renderStatBlock(def, affixes = []) {
  const fixed = formatStatEntries(getBaseFixedStats(def));
  const rand = formatAffixList(affixes);
  return `
    ${
      fixed.length
        ? `<div class="insp-stat-block fixed"><span class="insp-stat-head">고정 스탯</span><div class="insp-stat-list">${fixed.map((t) => `<span>${t}</span>`).join("")}</div></div>`
        : ""
    }
    ${
      rand.length
        ? `<div class="insp-stat-block random"><span class="insp-stat-head">랜덤 추가 옵션 (${rand.length})</span><div class="insp-stat-list">${rand.map((t) => `<span>✦ ${t}</span>`).join("")}</div></div>`
        : ""
    }
  `;
}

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
        const icon = getSlotIcon(it.slot);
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
            <span class="tetris-item-icon">${icon}</span>
            <span class="tetris-item-name rarity-${rar}">${it.name}</span>
            <span class="tetris-item-size">${it.w}×${it.h}</span>
          </button>
        `;
      })
      .join("");

  const renderLobbyInspectorHtml = () => {
    if (!lobbyInvSelection) {
      return `<div class="inv-inspector muted">창고 장비를 드래그해 10개 장비 슬롯에 올리거나, 클릭해서 고정 스탯과 랜덤 추가 옵션을 확인하세요.</div>`;
    }
    if (lobbyInvSelection.zone === "equip") {
      const eq = getEquippedSlotInstance(profile, lobbyInvSelection.slotKey, data);
      if (!eq) return `<div class="inv-inspector muted">비어 있는 장비 슬롯입니다.</div>`;
      const rarInfo = getRarityInfo(eq.rarity);
      const gs = getInstanceGearScore(eq, data);
      return `
        <div class="inv-inspector">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong class="rarity-${rarInfo.id}">${getSlotIcon(eq.slot)} ${eq.name}</strong>
            <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
            ${gs > 0 ? `<span class="badge">${gs} GS</span>` : `<span class="badge">무료 기본</span>`}
            <span class="badge">${eq.w}×${eq.h}칸 · 무게 ${eq.weight}</span>
          </div>
          <p class="muted" style="margin-top:4px;font-size:0.74rem;">${eq.desc}</p>
          ${renderStatBlock(eq, eq.affixes)}
          ${
            !eq.freeBasic
              ? `<div class="inv-inspector-actions"><button data-lobby-action="unequip">📦 창고로 해제</button></div>`
              : `<p class="muted" style="margin-top:4px;font-size:0.7rem;">※ 초라한 무료 기본 장비는 다른 장비로 교체 시 자동 반납됩니다.</p>`
          }
        </div>
      `;
    }

    const item = stashGrid.items.find((i) => i.uid === lobbyInvSelection.uid);
    if (!item) return `<div class="inv-inspector muted">장비를 선택하세요.</div>`;
    const def = data.itemMap[item.id];
    const rarInfo = getRarityInfo(item.rarity);
    const gs = getInstanceGearScore(item, data);
    return `
      <div class="inv-inspector">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong class="rarity-${rarInfo.id}">${getSlotIcon(item.slot)} ${item.name}</strong>
          <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
          ${gs > 0 ? `<span class="badge">${gs} GS</span>` : ""}
          <span class="badge">${item.w}×${item.h}칸 · ${item.value}G</span>
        </div>
        <p class="muted" style="margin-top:4px;font-size:0.74rem;">${item.desc}</p>
        ${def ? renderStatBlock(def, item.affixes) : ""}
        <div class="inv-inspector-actions">
          <button class="btn-primary" data-lobby-action="equip">⚔️ 즉시 장착</button>
          ${item.w !== item.h ? `<button data-lobby-action="rotate">🔄 회전</button>` : ""}
        </div>
      </div>
    `;
  };

  root.innerHTML = `
    <div class="lobby-sub-shell ${animateEnter ? "fx-enter" : ""}" id="lobby-inv-root">
      <div class="sub-topbar">
        <div>
          <h2>🎒 은신처 인벤토리 · 10슬롯 장비 & 테트리스 창고</h2>
          <span class="muted">
            장비 점수 <strong style="color:var(--accent-torch);">${eqStats.gearScore} GS</strong> ·
            일반(${normalCheck.ok ? "✔ 가능" : "✖ 초과"}) · 하이롤러(${hrCheck.ok ? "✔ 가능" : "✖ 60GS↑ 필요"})
          </span>
        </div>
        <button id="btn-back-hub" class="btn-primary">← 로비로 돌아가기</button>
      </div>

      <div class="lobby-inv-dnd-grid">
        <!-- 좌측: 10슬롯 내 장착 장비 페이퍼돌 + 합산 능력치 -->
        <div style="display:flex;flex-direction:column;gap:10px;">
          <section class="panel">
            <h3>🧍 내 장비 (10슬롯)</h3>
            <div class="dnd-paperdoll-head">
              <div class="dnd-char-thumb" style="border-color:${curClass.themeColor || "var(--accent-torch)"};">
                ${renderClassPortraitSvg(curClass)}
              </div>
              <div class="dnd-char-meta">
                <strong>${profile.name}</strong>
                <span>${curClass.icon} ${curClass.name} · ❤️ ${maxHp} · 🃏 ${deckIds.length}장</span>
              </div>
            </div>

            <div class="dnd-live-stats-bar">
              <span class="stat-mini-chip gs">⚖️ ${eqStats.gearScore} GS</span>
              <span class="stat-mini-chip atk">⚔️ +${eqStats.attackPower}</span>
              <span class="stat-mini-chip blk">🛡️ +${eqStats.blockPower}</span>
              <span class="stat-mini-chip">🏰 +${eqStats.startBlock}</span>
              ${eqStats.bonusWeight > 0 ? `<span class="stat-mini-chip">📦 +${eqStats.bonusWeight}</span>` : ""}
              ${eqStats.torchSave > 0 ? `<span class="stat-mini-chip">🔥 -${eqStats.torchSave}%</span>` : ""}
              ${eqStats.goldBonus > 0 ? `<span class="stat-mini-chip">💰 +${eqStats.goldBonus}%</span>` : ""}
              ${eqStats.firstTurnDraw > 0 ? `<span class="stat-mini-chip">🃏 +${eqStats.firstTurnDraw}</span>` : ""}
            </div>

            <div class="dnd-equip-grid-10">
              ${EQUIP_SLOT_DEFS.map((slot) => {
                const eq = getEquippedSlotInstance(profile, slot.key, data);
                const isSel =
                  lobbyInvSelection &&
                  lobbyInvSelection.zone === "equip" &&
                  lobbyInvSelection.slotKey === slot.key;

                if (!eq) {
                  return `
                    <button
                      type="button"
                      class="dnd-equip-slot compact empty ${isSel ? "selected" : ""}"
                      data-equip-slot="${slot.key}"
                      data-slot-label="${slot.label}"
                    >
                      <div class="dnd-slot-top">
                        <span class="dnd-slot-label">${slot.icon} ${slot.label}</span>
                      </div>
                      <span class="dnd-slot-sub">비어 있음</span>
                    </button>
                  `;
                }

                const rarInfo = getRarityInfo(eq.rarity);
                const affixCnt = Array.isArray(eq.affixes) ? eq.affixes.length : 0;
                const dragAttrs = !eq.freeBasic
                  ? `data-equipped-drag-slot="${slot.key}" data-equipped-item='${JSON.stringify({
                      instId: eq.instId,
                      id: eq.id,
                      name: eq.name,
                      icon: slot.icon,
                      rarity: rarInfo.id,
                      affixes: eq.affixes || [],
                      slot: eq.slot,
                      freeBasic: false,
                      w: eq.w,
                      h: eq.h,
                      weight: eq.weight,
                      value: eq.value,
                      desc: eq.desc
                    }).replace(/'/g, "&#39;")}'`
                  : "";

                return `
                  <button
                    type="button"
                    class="dnd-equip-slot compact rarity-box-${rarInfo.id} ${isSel ? "selected" : ""}"
                    data-equip-slot="${slot.key}"
                    data-slot-label="${slot.label}"
                    ${dragAttrs}
                  >
                    <div class="dnd-slot-top">
                      <span class="dnd-slot-label">${slot.icon} ${slot.label}</span>
                      <span class="dnd-mini-rar rarity-${rarInfo.id}">${rarInfo.label}</span>
                    </div>
                    <div class="dnd-slot-item-name rarity-${rarInfo.id}">${eq.name}</div>
                    <div class="dnd-slot-sub">${rarInfo.gearScore > 0 ? `${rarInfo.gearScore}GS` : "기본"}${affixCnt > 0 ? ` · +${affixCnt}옵` : ""}</div>
                  </button>
                `;
              }).join("")}
            </div>

            ${
              unequippedStarters.length > 0
                ? `
              <div style="margin-top:8px;padding-top:7px;border-top:1px solid var(--border-stone);">
                <div class="muted" style="font-size:0.68rem;margin-bottom:4px;">무료 기본 장비 복구:</div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  ${unequippedStarters
                    .map(
                      (st) =>
                        `<button class="btn-inv-tool" data-restore-starter="${st.id}">+ ${st.name}</button>`
                    )
                    .join("")}
                </div>
              </div>
            `
                : ""
            }
          </section>

          <section class="panel">
            <h3>🃏 현재 시작 덱 (${deckIds.length}장)</h3>
            <div class="deck-preview-list">
              ${deckIds
                .map((cid) => {
                  const c = data.cardMap[cid];
                  return `<span class="badge">${c.icon} ${c.name} (${c.cost})</span>`;
                })
                .join("")}
            </div>
          </section>
        </div>

        <!-- 우측: 테트리스 장비 창고 (8×5) + 자동정리 + 인스펙터 -->
        <section class="panel">
          <div class="inv-section-head">
            <div>
              <h3>📦 테트리스 장비 창고 (${stashGrid.items.length}점 보관)</h3>
              <span class="muted" style="font-size:0.74rem;">손 드래그 이동 · 자동 90도 회전 · 좌측 10슬롯에 드롭해 출정 장비 세팅</span>
            </div>
            <div class="inv-toolbar-btns">
              <button id="btn-sort-lobby-stash" class="btn-primary btn-inv-tool">✨ 자동정리</button>
            </div>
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

  root.querySelector("#btn-sort-lobby-stash").addEventListener("click", () => {
    autoSortLobbyStash(profile, data);
    lobbyInvSelection = null;
    soundFx.playSteel();
    onProfileChange();
  });

  root.querySelectorAll("[data-restore-starter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const st = data.itemMap[btn.dataset.restoreStarter];
      if (!st) return;
      const prevInst = getEquippedSlotInstance(profile, st.slot, data);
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
          syncLobbyStashFromGrid(profile, stashGrid);
        }
      }
      profile.equipped[st.slot] = rollEquipmentInstance(st);
      soundFx.playSteel();
      saveProfile(profile);
      onProfileChange();
    });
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
    onDropToEquip: ({ uid }) => {
      equipFromStashUid(uid);
    },
    onDropEquipToGrid: ({ slotKey, spot }) => {
      unequipSlotToStash(slotKey, spot);
    }
  });
}
