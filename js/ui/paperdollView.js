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
import { renderEmptySlotSilhouetteSvg, renderItemArtSvg } from "./itemArt.js";

function renderPaperdollRuneBackdrop() {
  return `
    <svg class="pd-rune-backdrop" viewBox="0 0 360 360" aria-hidden="true">
      <circle cx="180" cy="180" r="158" fill="none" stroke="rgba(196, 146, 72, 0.2)" stroke-width="1.4" />
      <circle cx="180" cy="180" r="144" fill="none" stroke="rgba(196, 146, 72, 0.25)" stroke-width="1" stroke-dasharray="6 7" />
      <circle cx="180" cy="180" r="118" fill="none" stroke="rgba(196, 146, 72, 0.16)" stroke-width="1.1" />
      <circle cx="180" cy="180" r="90" fill="none" stroke="rgba(196, 146, 72, 0.14)" stroke-width="1" stroke-dasharray="12 8" />
      <polygon points="180,26 312,256 48,256" fill="none" stroke="rgba(196, 146, 72, 0.1)" stroke-width="1" />
      <polygon points="180,334 312,104 48,104" fill="none" stroke="rgba(196, 146, 72, 0.1)" stroke-width="1" />
    </svg>
  `;
}

/**
 * 1000012533.png 기반 좌측 통합 패널:
 * - 상단: 룬 마법진 배경 위 10슬롯 인체 페이퍼돌 + 퍽 문장 2개 + 보급/장비점수 소켓
 * - 중단: [스킬1] [캐릭터 명판] [스킬2]
 * - 하단: ◆ 직업 능력치 ◆ 장부
 */
export function renderLeftEquipmentSheet({
  profile,
  data,
  maxHp,
  currentHp = null,
  deckCount = 0,
  selected = null,
  readOnly = false,
  allowStarterDrag = false,
  onShowDeckBtn = true
}) {
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const eqStats = calcProfileEquipmentStats(profile, data);
  const perks = (profile.selectedPerks || []).map((id) => data.perkMap[id]).filter(Boolean);
  const skills = (profile.selectedSkills || []).map((id) => data.skillMap[id]).filter(Boolean);
  const supPot = (profile.supplies && profile.supplies.loot_potion) || 0;
  const supOil = (profile.supplies && profile.supplies.loot_torch_oil) || 0;

  const renderEquipSocket = (slotKey) => {
    const slot = EQUIP_SLOT_DEFS.find((s) => s.key === slotKey);
    if (!slot) return "";
    const eq = getEquippedSlotInstance(profile, slot.key, data);
    const isSel = selected && selected.zone === "equip" && selected.slotKey === slot.key;

    if (!eq) {
      return `
        <button
          type="button"
          class="oath-slot area-${slot.key} empty ${isSel ? "selected" : ""}"
          data-equip-slot="${slot.key}"
          data-slot-label="${slot.label}"
          title="${slot.label} 슬롯 (드래그하여 장착)"
        >
          <div class="oath-slot-art">
            ${renderEmptySlotSilhouetteSvg(slot.key)}
          </div>
          <span class="oath-slot-hint">${slot.label}</span>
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
        class="oath-slot area-${slot.key} filled rarity-box-${rarInfo.id} ${isSel ? "selected" : ""}"
        data-equip-slot="${slot.key}"
        data-slot-label="${slot.label}"
        ${dragAttrs}
        title="${eq.name} (${rarInfo.label}${rarInfo.gearScore > 0 ? ` · ${rarInfo.gearScore}GS` : ""})"
      >
        <div class="oath-slot-art">
          ${renderItemArtSvg({ kind: "equipment", ...eq })}
        </div>
        ${rarInfo.gearScore > 0 ? `<span class="oath-slot-num rarity-${rarInfo.id}">${rarInfo.gearScore}</span>` : ""}
        ${affixCnt > 0 ? `<span class="oath-slot-affix">+${affixCnt}</span>` : ""}
      </button>
    `;
  };

  const renderPerkEmblem = (idx, areaCls) => {
    const p = perks[idx];
    if (!p) {
      return `<div class="oath-ornament ${areaCls} empty" title="빈 퍽 슬롯"><span>✦</span></div>`;
    }
    return `
      <div class="oath-ornament ${areaCls} filled" title="출정 퍽 · ${p.name}: ${p.desc}">
        <span>${p.name.slice(0, 2)}</span>
      </div>
    `;
  };

  const renderSkillBox = (idx) => {
    const s = skills[idx];
    if (!s) return `<div class="oath-skill-sq empty"><span>·</span></div>`;
    return `<div class="oath-skill-sq filled" title="${s.name}: ${s.desc}"><span>${s.icon}</span></div>`;
  };

  const hpDisplay = currentHp !== null ? `${currentHp} / ${maxHp}` : `${maxHp}`;
  const statRows = [
    { label: "공격 위력", value: `+${eqStats.attackPower}`, hi: eqStats.attackPower > 0 },
    { label: "방어 숙련", value: `+${eqStats.blockPower}`, hi: eqStats.blockPower > 0 },
    { label: "전투 시작 방어", value: `+${eqStats.startBlock}`, hi: eqStats.startBlock > 0 },
    { label: "체력", value: hpDisplay, hi: true },
    { label: "가방 허용 무게", value: `${10 + eqStats.bonusWeight}`, hi: eqStats.bonusWeight > 0 },
    { label: "횃불 절약 / 골드", value: `${eqStats.torchSave}% / +${eqStats.goldBonus}%`, hi: eqStats.torchSave > 0 || eqStats.goldBonus > 0 }
  ];

  return `
    <div class="oath-left-sheet">
      <!-- 상단: 룬 마법진 + 인체 10슬롯 페이퍼돌 -->
      <div class="oath-paperdoll-stage">
        ${renderPaperdollRuneBackdrop()}

        <div class="oath-pd-grid">
          <!-- 좌상단: 무기 | 보조 쌍둥이 세로 소켓 -->
          <div class="oath-twin-weapons">
            ${renderEquipSocket("weapon")}
            ${renderEquipSocket("offhand")}
          </div>

          <!-- 상단 중앙: 머리 & 목걸이 -->
          ${renderEquipSocket("head")}
          ${renderEquipSocket("neck")}

          <!-- 우상단: 망토 세로 소켓 -->
          ${renderEquipSocket("cloak")}

          <!-- 중단 좌우 & 중앙: 장갑 | 가슴 | 신발 -->
          ${renderEquipSocket("hands")}
          ${renderEquipSocket("chest")}
          ${renderEquipSocket("feet")}

          <!-- 허리 좌우 퍽 문장 -->
          ${renderPerkEmblem(0, "area-perkL")}
          ${renderPerkEmblem(1, "area-perkR")}

          <!-- 하단 중앙: 다리 -->
          ${renderEquipSocket("legs")}

          <!-- 좌하단: 반지 + 출정 보급 상태 -->
          ${renderEquipSocket("ring")}
          <div class="oath-util-slot area-utilL" title="출정 보급함 (연금 작업대 제작)">
            <span class="util-ico">🧪</span>
            <span class="oath-slot-num">${supPot}</span>
          </div>
          <div class="oath-util-slot area-utilL2" title="출정 횃불 기름 보급함">
            <span class="util-ico">🔥</span>
            <span class="oath-slot-num">${supOil}</span>
          </div>

          <!-- 우하단: 장비 점수(GS) 문장 + 시작 덱 보기 -->
          <div class="oath-util-slot area-utilR gs-box" title="현재 착용 장비 점수 (일반 ≤120GS / 하이롤러 ≥60GS)">
            <span class="gs-mini-lbl">GS</span>
            <strong class="gs-mini-num">${eqStats.gearScore}</strong>
          </div>
          ${
            onShowDeckBtn
              ? `<button type="button" id="btn-open-sheet-deck" class="oath-util-slot area-utilR2 deck-box" title="현재 덱 카드 목록 보기 (${deckCount}장)">
                  <span class="util-ico">🃏</span>
                  <span class="oath-slot-num">${deckCount}</span>
                </button>`
              : `<div class="oath-util-slot area-utilR2" title="착용 장비 수">
                  <span class="gs-mini-lbl">착용</span>
                  <strong class="gs-mini-num" style="font-size:0.72rem;">${eqStats.equippedCount}/10</strong>
                </div>`
          }
        </div>
      </div>

      <!-- 중단: [스킬1] [캐릭터 명판] [스킬2] -->
      <div class="oath-nameplate-bar">
        ${renderSkillBox(0)}
        <div class="oath-nameplate-box">
          <strong>${profile.name}</strong>
          <span>${curClass.icon} ${curClass.name} · 탈출 ${profile.runsCleared}회</span>
        </div>
        ${renderSkillBox(1)}
      </div>

      <!-- 하단: ◆ 직업 능력치 ◆ -->
      <div class="oath-stat-section">
        <div class="oath-stat-title">◆ ${curClass.name} 능력치 ◆</div>
        <div class="oath-stat-rows">
          ${statRows
            .map(
              (r) => `
              <div class="oath-stat-line">
                <span>${r.label}</span>
                <strong class="${r.hi ? "hi" : ""}">${r.value}</strong>
              </div>
            `
            )
            .join("")}
        </div>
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
