import { getRarityInfo } from "../engine/rarity.js";
import {
  EQUIP_SLOT_DEFS,
  getWeaponSetKeys,
  calcCharacterTotalStats,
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
      <circle cx="180" cy="180" r="158" fill="none" stroke="rgba(196, 146, 72, 0.16)" stroke-width="1.3" />
      <circle cx="180" cy="180" r="144" fill="none" stroke="rgba(196, 146, 72, 0.2)" stroke-width="1" stroke-dasharray="6 7" />
      <circle cx="180" cy="180" r="112" fill="none" stroke="rgba(196, 146, 72, 0.13)" stroke-width="1" />
      <polygon points="180,26 312,256 48,256" fill="none" stroke="rgba(196, 146, 72, 0.08)" stroke-width="1" />
      <polygon points="180,334 312,104 48,104" fill="none" stroke="rgba(196, 146, 72, 0.08)" stroke-width="1" />
    </svg>
  `;
}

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
  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const totalStats = calcCharacterTotalStats(profile, data);
  const skills = (profile.selectedSkills || []).map((id) => data.skillMap[id]).filter(Boolean);
  const supPot = (profile.supplies && profile.supplies.loot_potion) || 0;
  const supOil = (profile.supplies && profile.supplies.loot_torch_oil) || 0;

  const buildDragAttrs = (slotKey, eq) => {
    const canDrag = !readOnly && (allowStarterDrag || !eq.freeBasic);
    if (!canDrag) return "";
    const rarInfo = getRarityInfo(eq.rarity);
    return `data-equipped-drag-slot="${slotKey}" data-equipped-item='${JSON.stringify({
      instId: eq.instId,
      id: eq.id,
      name: eq.name,
      icon: getSlotIcon(eq.slot),
      rarity: rarInfo.id,
      affixes: eq.affixes || [],
      slot: eq.slot,
      twoHanded: Boolean(eq.twoHanded),
      freeBasic: Boolean(eq.freeBasic),
      w: eq.w,
      h: eq.h,
      weight: eq.weight,
      value: eq.value,
      safeAllowed: false,
      desc: eq.desc
    }).replace(/'/g, "&#39;")}'`;
  };

  const renderSingleSocket = (slotKey, extraClass = "") => {
    const slot = EQUIP_SLOT_DEFS.find((s) => s.key === slotKey);
    if (!slot) return "";
    const eq = getEquippedSlotInstance(profile, slot.key, data);
    const isSel = selected && selected.zone === "equip" && selected.slotKey === slot.key;

    if (!eq) {
      return `
        <button
          type="button"
          class="oath-slot area-${slot.key} ${extraClass} empty ${isSel ? "selected" : ""}"
          data-equip-slot="${slot.key}"
          data-slot-label="${slot.label}"
          title="${slot.label} 슬롯 (드래그하여 장착)"
        >
          <div class="oath-slot-art">
            ${renderEmptySlotSilhouetteSvg(slot.baseSlot || slot.key)}
          </div>
          <span class="oath-slot-hint">${slot.label.replace(/^[12]번 /, "")}</span>
        </button>
      `;
    }

    const rarInfo = getRarityInfo(eq.rarity);
    const affixCnt = Array.isArray(eq.affixes) ? eq.affixes.length : 0;

    return `
      <button
        type="button"
        class="oath-slot area-${slot.key} ${extraClass} filled rarity-box-${rarInfo.id} ${isSel ? "selected" : ""}"
        data-equip-slot="${slot.key}"
        data-slot-label="${slot.label}"
        ${buildDragAttrs(slot.key, eq)}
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

  const renderWeaponSetBox = (setNum) => {
    const { mainKey, offKey } = getWeaponSetKeys(setNum);
    const mainEq = getEquippedSlotInstance(profile, mainKey, data);
    const isActive = activeSet === setNum;
    const isTwoHanded = Boolean(mainEq && mainEq.twoHanded);

    let innerHtml = "";
    if (isTwoHanded) {
      const rarInfo = getRarityInfo(mainEq.rarity);
      const affixCnt = Array.isArray(mainEq.affixes) ? mainEq.affixes.length : 0;
      const isSel = selected && selected.zone === "equip" && selected.slotKey === mainKey;
      innerHtml = `
        <button
          type="button"
          class="oath-slot wset-merged-2h filled rarity-box-${rarInfo.id} ${isSel ? "selected" : ""}"
          data-equip-slot="${mainKey}"
          data-merged-set="${setNum}"
          data-slot-label="${setNum}번 양손무기"
          ${buildDragAttrs(mainKey, mainEq)}
          title="${mainEq.name} (양손무기 · 보조칸 점유 · ${rarInfo.label})"
        >
          <span class="wset-2h-badge">양손</span>
          ${affixCnt > 0 ? `<span class="oath-slot-affix">+${affixCnt}</span>` : ""}
          <div class="oath-slot-art wset-2h-art">
            ${renderItemArtSvg({ kind: "equipment", ...mainEq })}
          </div>
          <span class="wset-2h-name rarity-${rarInfo.id}">${mainEq.name}</span>
          ${rarInfo.gearScore > 0 ? `<span class="oath-slot-num rarity-${rarInfo.id}">${rarInfo.gearScore}</span>` : ""}
        </button>
      `;
    } else {
      innerHtml = `
        <div class="wset-dual-halves">
          ${renderSingleSocket(mainKey, "wset-half")}
          ${renderSingleSocket(offKey, "wset-half")}
        </div>
      `;
    }

    return `
      <div class="oath-weapon-set area-wset${setNum} ${isActive ? "is-active-set" : ""}">
        <button
          type="button"
          class="wset-tab-badge ${isActive ? "active" : ""}"
          data-switch-wset="${setNum}"
          ${readOnly ? "disabled" : ""}
          title="${setNum}번 무기 세트 활성화 (클릭하여 전환)"
        >
          ${setNum}
        </button>
        ${innerHtml}
      </div>
    `;
  };

  const renderSkillBox = (idx) => {
    const s = skills[idx];
    if (!s) return `<div class="oath-skill-sq empty"><span>·</span></div>`;
    return `<div class="oath-skill-sq filled" title="${s.name}: ${s.desc}"><span>${s.icon}</span></div>`;
  };

  const hpDisplay = currentHp !== null ? `${currentHp}/${maxHp}` : `${maxHp}`;
  const statRows = [
    {
      label: "⚔️ 완력",
      value: `${totalStats.might} (+${totalStats.attackBonus}공)`,
      hi: totalStats.attackBonus > 0,
      tip: "완력 3당 물리 공격 카드 대미지 +1"
    },
    {
      label: "❤️ 강인",
      value: `${totalStats.vigor} (HP ${hpDisplay})`,
      hi: true,
      tip: `강인 2당 최대 체력 +1 (장비+기본 +${totalStats.hpBonus})`
    },
    {
      label: "⚡ 신속",
      value: `${totalStats.swift} (선공)`,
      hi: totalStats.swift >= 13,
      tip: "행동 속도 · 적보다 높거나 같으면 전투 선공"
    },
    {
      label: "🔮 영력",
      value: `${totalStats.spirit} (+${totalStats.skillBonus}스)`,
      hi: totalStats.skillBonus > 0,
      tip: "영력 3당 스킬·마법 대미지 +1"
    },
    {
      label: "🛡️ 갑주",
      value: `${totalStats.armorRating} (-${totalStats.physRedPct}%)`,
      hi: totalStats.physRedPct > 0,
      tip: `물리 받는 피해 ${totalStats.physRedPct}% 감소 (소수점 2자리 반올림)`
    },
    {
      label: "✨ 항마",
      value: `${totalStats.wardRating} (-${totalStats.magicRedPct}%)`,
      hi: totalStats.magicRedPct > 0,
      tip: `스킬·마법 받는 피해 ${totalStats.magicRedPct}% 감소 (소수점 2자리 반올림)`
    }
  ];

  return `
    <div class="oath-left-sheet">
      <!-- 상단: 겹침 없는 대칭 13슬롯 페이퍼돌 (퍽 박스 제거 · 넉넉한 여백) -->
      <div class="oath-paperdoll-stage">
        ${renderPaperdollRuneBackdrop()}

        <div class="oath-pd-grid-v2">
          <!-- 상단 1~3행: 좌측 1번 무기세트 | 중앙 머리 | 우측 2번 무기세트 -->
          ${renderWeaponSetBox(1)}
          ${renderSingleSocket("head")}
          ${renderWeaponSetBox(2)}

          <!-- 중단 4~5행 (가슴 행): GS문장 | 목걸이 | 가슴 | 망토 | 무기전환 -->
          <div class="oath-gs-box area-gs" title="총 장비 점수(1·2번 세트 포함) · 현재 ${activeSet}번 무기 활성">
            <span class="gs-mini-lbl">장비점수</span>
            <strong class="gs-mini-num">${totalStats.gearScore}</strong>
            <span class="gs-set-tag">${activeSet}번 활성</span>
          </div>
          ${renderSingleSocket("neck")}
          ${renderSingleSocket("chest")}
          ${renderSingleSocket("cloak")}
          <button
            type="button"
            class="oath-swap-box area-swap"
            data-switch-wset="${activeSet === 1 ? 2 : 1}"
            ${readOnly ? "disabled" : ""}
            title="활성 무기 세트 전환 (1번 ↔ 2번)"
          >
            <span class="swap-ico">🔄</span>
            <strong>${activeSet}번↔${activeSet === 1 ? 2 : 1}번</strong>
            <small>스왑</small>
          </button>

          <!-- 하단 6~8행 (다리 행): 벨트3 | 반지1+장갑 | 다리 | 반지2+신발 | 벨트4 -->
          <div class="oath-belt area-belt3" title="출정 보급함 (연금 작업대 제작)">
            <span class="belt-num">3</span>
            <div class="belt-cell" title="출정 물약 보급"><span>🧪</span><small>${supPot}</small></div>
            <div class="belt-cell" title="출정 횃불 기름 보급"><span>🔥</span><small>${supOil}</small></div>
          </div>

          ${renderSingleSocket("ring")}
          ${renderSingleSocket("hands")}
          ${renderSingleSocket("legs")}
          ${renderSingleSocket("ring2")}
          ${renderSingleSocket("feet")}

          <div class="oath-belt area-belt4">
            <span class="belt-num">4</span>
            ${
              onShowDeckBtn
                ? `<button type="button" id="btn-open-sheet-deck" class="belt-cell belt-btn" title="현재 덱 카드 목록 보기 (${deckCount}장)">
                    <span>🃏</span><small>${deckCount}장</small>
                  </button>`
                : `<div class="belt-cell" title="현재 덱 장수"><span>🃏</span><small>${deckCount}장</small></div>`
            }
            <div class="belt-cell" title="현재 착용 장비 슬롯">
              <span>🛡️</span><small>${totalStats.equippedCount}/13</small>
            </div>
          </div>
        </div>
      </div>

      <!-- 중단: [스킬1] [캐릭터 명판] [스킬2] -->
      <div class="oath-nameplate-bar">
        ${renderSkillBox(0)}
        <div class="oath-nameplate-box">
          <strong>${profile.name}</strong>
          <span>${curClass.icon} ${curClass.name} · ${activeSet}번 무기 세트</span>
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
              <div class="oath-stat-line" title="${r.tip || ""}">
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
  const handBadge =
    itemDef && itemDef.slot === "weapon"
      ? `<span class="badge" style="margin-bottom:4px;color:${itemDef.twoHanded ? "#fb923c" : "#93c5fd"};">${
          itemDef.twoHanded ? "⚔️ 양손무기 (보조칸 동시 점유)" : "🗡️ 한손무기 (보조무기 착용 가능)"
        }</span>`
      : "";
  return `
    ${handBadge}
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
