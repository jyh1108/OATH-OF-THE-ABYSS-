import { getRarityInfo } from "../engine/rarity.js";
import {
  EQUIP_SLOT_DEFS,
  calcProfileEquipmentStats,
  getBaseFixedStats,
  formatStatEntries,
  formatAffixList,
  getSlotIcon
} from "../engine/equipmentStats.js";
import { getEquippedSlotInstance } from "../state.js";
import { renderHeroAltarArt } from "./heroArt.js";
import { renderEmptySlotSilhouetteSvg, renderItemArtSvg } from "./itemArt.js";

/**
 * 좌측 페이지: 고딕 아치 캐릭터 무대 + 4개 마름모 퍽 슬롯 + 2개 스킬 슬롯 + 능력치 표
 */
export function renderCharacterTomePanel({
  profile,
  data,
  maxHp,
  currentHp = null,
  deckCount = 0,
  showDeckOpen = false,
  deckIds = []
}) {
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const eqStats = calcProfileEquipmentStats(profile, data);
  const perks = (profile.selectedPerks || []).map((id) => data.perkMap[id]).filter(Boolean);
  const skills = (profile.selectedSkills || []).map((id) => data.skillMap[id]).filter(Boolean);

  const diamondSlot = (idx) => {
    const p = perks[idx];
    if (!p) {
      return `<div class="tome-diamond empty" title="빈 퍽 슬롯"><span>✦</span></div>`;
    }
    return `
      <div class="tome-diamond filled" title="${p.name}: ${p.desc}">
        <span class="diamond-txt">${p.name.slice(0, 2)}</span>
      </div>
    `;
  };

  const skillBox = (idx) => {
    const s = skills[idx];
    if (!s) {
      return `<div class="tome-skill-socket empty" title="빈 스킬 슬롯"><span>·</span></div>`;
    }
    return `
      <div class="tome-skill-socket filled" title="${s.name}: ${s.desc}">
        <span>${s.icon}</span>
      </div>
    `;
  };

  const hpDisplay = currentHp !== null ? `${currentHp} / ${maxHp}` : `${maxHp}`;
  const statRows = [
    { label: "공격 위력", value: `+${eqStats.attackPower}`, hi: eqStats.attackPower > 0 },
    { label: "방어 숙련", value: `+${eqStats.blockPower}`, hi: eqStats.blockPower > 0 },
    { label: "전투 시작 방어", value: `+${eqStats.startBlock}`, hi: eqStats.startBlock > 0 },
    { label: "가방 허용 무게", value: `${10 + eqStats.bonusWeight}`, hi: eqStats.bonusWeight > 0 },
    { label: "횃불 절약", value: `${eqStats.torchSave}%`, hi: eqStats.torchSave > 0 },
    { label: "보물 정산 보너스", value: `+${eqStats.goldBonus}%`, hi: eqStats.goldBonus > 0 },
    { label: "1턴 추가 드로우", value: `+${eqStats.firstTurnDraw}`, hi: eqStats.firstTurnDraw > 0 },
    { label: "체력", value: hpDisplay, hi: true }
  ];

  return `
    <div class="tome-char-page">
      <!-- 고딕 아치 캐릭터 쇼케이스 & 좌우 마름모 퍽 4슬롯 -->
      <div class="tome-arch-stage">
        <div class="tome-perk-col left">
          ${diamondSlot(0)}
          ${diamondSlot(1)}
        </div>

        <div class="tome-arch-frame">
          <div class="tome-arch-hero">
            ${renderHeroAltarArt(curClass.id)}
          </div>
        </div>

        <div class="tome-perk-col right">
          ${diamondSlot(2)}
          ${diamondSlot(3)}
        </div>
      </div>

      <!-- 하단 스킬 2슬롯 + 캐릭터 명판 -->
      <div class="tome-nameplate-row">
        ${skillBox(0)}
        <div class="tome-nameplate">
          <strong>${profile.name}</strong>
          <span>${curClass.icon} ${curClass.name} · 탈출 ${profile.runsCleared}회</span>
        </div>
        ${skillBox(1)}
      </div>

      <!-- RPG 능력치 장부 테이블 -->
      <div class="tome-stats-header">
        <span>✦ ${curClass.name} 능력치 ✦</span>
      </div>

      <div class="tome-stat-ledger">
        ${statRows
          .map(
            (r) => `
            <div class="tome-stat-row">
              <span class="tome-stat-label">${r.label}</span>
              <strong class="tome-stat-val ${r.hi ? "active" : ""}">${r.value}</strong>
            </div>
          `
          )
          .join("")}
      </div>

      <button type="button" id="btn-toggle-tome-deck" class="tome-deck-btn">
        🃏 ${showDeckOpen ? "시작 덱 닫기" : `시작 덱 보기 (${deckCount}장)`}
      </button>

      ${
        showDeckOpen
          ? `
        <div class="tome-deck-drawer">
          ${deckIds
            .map((cid) => {
              const c = data.cardMap[cid];
              return c ? `<span class="badge">${c.icon} ${c.name} (${c.cost})</span>` : "";
            })
            .join("")}
        </div>
      `
          : ""
      }
    </div>
  `;
}

/**
 * 인체 배치형 10슬롯 페이퍼돌 (무기·보조 좌측 / 머리·가슴·다리 중앙 / 장갑·반지·목걸이·신발·망토 배치)
 */
export function renderAnatomicalPaperdoll({
  profile,
  data,
  selected,
  readOnly = false,
  allowStarterDrag = false
}) {
  const eqStats = calcProfileEquipmentStats(profile, data);

  const slotsHtml = EQUIP_SLOT_DEFS.map((slot) => {
    const eq = getEquippedSlotInstance(profile, slot.key, data);
    const isSel = selected && selected.zone === "equip" && selected.slotKey === slot.key;

    if (!eq) {
      return `
        <button
          type="button"
          class="pd-socket area-${slot.key} empty ${isSel ? "selected" : ""}"
          data-equip-slot="${slot.key}"
          data-slot-label="${slot.label}"
          title="${slot.label} 슬롯 (장비를 드래그해 장착)"
        >
          <div class="pd-socket-art">
            ${renderEmptySlotSilhouetteSvg(slot.key)}
          </div>
          <span class="pd-socket-label">${slot.label}</span>
        </button>
      `;
    }

    const rarInfo = getRarityInfo(eq.rarity);
    const affixCnt = Array.isArray(eq.affixes) ? eq.affixes.length : 0;
    const canDrag = !readOnly && (allowStarterDrag || !eq.freeBasic);
    const dragAttrs = canDrag
      ? `data-equipped-drag-slot="${slot.key}" data-equipped-item='${JSON.stringify({
          instId: eq.instId,
          id: eq.id,
          name: eq.name,
          icon: getSlotIcon(eq.slot),
          rarity: rarInfo.id,
          affixes: eq.affixes || [],
          slot: eq.slot,
          freeBasic: Boolean(eq.freeBasic),
          w: eq.w,
          h: eq.h,
          weight: eq.weight,
          value: eq.value,
          safeAllowed: false,
          desc: eq.desc
        }).replace(/'/g, "&#39;")}'`
      : "";

    return `
      <button
        type="button"
        class="pd-socket area-${slot.key} filled rarity-box-${rarInfo.id} ${isSel ? "selected" : ""}"
        data-equip-slot="${slot.key}"
        data-slot-label="${slot.label}"
        ${dragAttrs}
        title="${eq.name} (${rarInfo.label}${rarInfo.gearScore > 0 ? ` · ${rarInfo.gearScore}GS` : ""})"
      >
        <span class="pd-corner-tag rarity-${rarInfo.id}">${rarInfo.gearScore > 0 ? rarInfo.gearScore : "기본"}</span>
        ${affixCnt > 0 ? `<span class="pd-affix-dot">+${affixCnt}</span>` : ""}
        <div class="pd-socket-art">
          ${renderItemArtSvg({ kind: "equipment", ...eq })}
        </div>
        <span class="pd-socket-name rarity-${rarInfo.id}">${eq.name}</span>
      </button>
    `;
  }).join("");

  return `
    <div class="pd-anatomical-grid">
      ${slotsHtml}
      <div class="pd-gs-crest" title="현재 착용 장비 점수">
        <span class="pd-gs-label">장비 점수</span>
        <strong class="pd-gs-val">${eqStats.gearScore}</strong>
        <span class="pd-gs-sub">${eqStats.equippedCount}/10 착용</span>
      </div>
    </div>
  `;
}

export function renderEquipStatBlockHtml(itemDef, affixes = []) {
  const fixedList = formatStatEntries(getBaseFixedStats(itemDef));
  const affixList = formatAffixList(affixes);
  return `
    ${
      fixedList.length
        ? `<div class="insp-stat-block fixed">
            <span class="insp-stat-head">고정 스탯</span>
            <div class="insp-stat-list">${fixedList.map((t) => `<span>${t}</span>`).join("")}</div>
          </div>`
        : ""
    }
    ${
      affixList.length
        ? `<div class="insp-stat-block random">
            <span class="insp-stat-head">랜덤 추가 옵션 (${affixList.length})</span>
            <div class="insp-stat-list">${affixList.map((t) => `<span>✦ ${t}</span>`).join("")}</div>
          </div>`
        : ""
    }
  `;
}
