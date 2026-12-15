import { getRarityInfo } from "../engine/rarity.js";
import {
  EQUIP_SLOT_DEFS,
  getWeaponSetKeys,
  calcCharacterTotalStats,
  calcProfileEquipmentStats,
  checkDungeonEntry,
  getBaseFixedStats,
  formatStatEntries,
  formatAffixList,
  getSlotIcon
} from "../engine/equipmentStats.js";
import { getHideoutBonuses } from "../engine/hideout.js";
import { getEquippedSlotInstance, BASE_MAX_WEIGHT } from "../state.js";
import { renderClassPortraitSvg } from "./heroArt.js";
import { renderEmptySlotSilhouetteSvg, renderItemArtSvg } from "./itemArt.js";
import { renderModularCharacterCanvasHtml, buildModularEquipmentState, MODULAR_MAT_LABELS, MODULAR_CAPE_LABELS, MODULAR_POSE_LABELS } from "./modularCharacterBridge.js";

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


function renderCharacterAppearanceTab({ profile, data, flipPreview = false, readOnly = false }) {
  const eq = buildModularEquipmentState(profile, data);
  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const poseLabel = MODULAR_POSE_LABELS[eq.pose] || eq.pose;
  const capeLabel = MODULAR_CAPE_LABELS[eq.cape] || "없음";

  const slotChips = [
    { ico: "🪖", label: "머리", val: MODULAR_MAT_LABELS[eq.head] || eq.head },
    { ico: "🥋", label: "갑옷", val: MODULAR_MAT_LABELS[eq.armor] || eq.armor },
    { ico: "🦵", label: "바지", val: MODULAR_MAT_LABELS[eq.pants] || eq.pants },
    { ico: "👢", label: "신발", val: MODULAR_MAT_LABELS[eq.boots] || eq.boots },
    { ico: "🧤", label: "장갑", val: MODULAR_MAT_LABELS[eq.hands] || eq.hands },
    { ico: "🧥", label: "망토", val: eq.cape !== "none" ? `${capeLabel} (4F)` : "없음" }
  ];

  return `
    <div class="oath-appearance-stage" data-equip-live-preview="1">
      <div class="appearance-top-pills">
        <span class="badge appearance-pose-pill" title="resolveWeaponPose(${eq.mainHand}, ${eq.offHand})">
          ⚔️ ${poseLabel}
        </span>
        <div class="appearance-ctrl-group">
          <button
            type="button"
            class="btn-inv-tool"
            data-switch-wset="${activeSet === 1 ? 2 : 1}"
            ${readOnly ? "disabled" : ""}
            title="1번 ↔ 2번 무기 세트 전환"
          >
            🔄 ${activeSet}번
          </button>
          <button type="button" class="btn-inv-tool" data-toggle-preview-flip="1" title="캐릭터 좌우 반전">
            ↔ 반전
          </button>
        </div>
      </div>

      <div class="appearance-canvas-frame">
        ${renderPaperdollRuneBackdrop()}
        <div class="sprite-ground-shadow appearance-shadow" aria-hidden="true"></div>
        ${renderModularCharacterCanvasHtml({
          profile,
          data,
          flipX: flipPreview,
          flutter: true,
          className: "modular-char-canvas appearance-live-canvas sprite-idle-breathe",
          alt: profile.name || "캐릭터 외형"
        })}
        ${
          !readOnly
            ? `<div class="appearance-drop-hint">우측 장비를 이곳에 드래그해 즉시 착용</div>`
            : ""
        }
      </div>

      <div class="appearance-slot-chips">
        ${slotChips
          .map(
            (c) => `
            <span class="appearance-chip">
              <span>${c.ico} ${c.label}</span>
              <strong>${c.val}</strong>
            </span>
          `
          )
          .join("")}
      </div>
    </div>
  `;
}

function renderCharacterDetailTab({
  profile,
  data,
  run = null,
  maxHp,
  currentHp = null,
  deckCount = 0,
  onShowDeckBtn = true
}) {
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const cb = curClass.baseStats || { might: 0, vigor: 0, swift: 0, spirit: 0, armorRating: 0, wardRating: 0 };
  const eqOnly = calcProfileEquipmentStats(profile, data);
  const total = calcCharacterTotalStats(profile, data);
  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const ho = run ? (run.hideoutBonuses || {}) : getHideoutBonuses(profile, data);
  const normalCheck = checkDungeonEntry(profile, data, "normal");
  const hrCheck = checkDungeonEntry(profile, data, "highroller");

  const skills = (profile.selectedSkills || []).map((id) => data.skillMap[id]).filter(Boolean);
  const perks = (profile.selectedPerks || []).map((id) => data.perkMap[id]).filter(Boolean);
  const inscriptions =
    run && Array.isArray(run.inscriptions)
      ? run.inscriptions.map((id) => data.inscriptionMap[id]).filter(Boolean)
      : [];

  const packBonus = (profile.selectedPerks || []).includes("perk_pack_mule") ? 4 : 0;
  const totalMaxWeight = run
    ? run.maxWeight
    : BASE_MAX_WEIGHT + packBonus + (ho.bonusWeight || 0) + (total.bonusWeight || 0);

  const hpDisplay = currentHp !== null ? `${currentHp} / ${maxHp}` : `${maxHp}`;

  const statCards = [
    {
      ico: "⚔️",
      name: "완력",
      val: total.might,
      breakdown: `기본 ${cb.might} + 장비 ${eqOnly.might}`,
      effect: `물리 공격 카드 대미지 +${total.attackBonus}`,
      rule: "완력 3당 +1"
    },
    {
      ico: "❤️",
      name: "강인",
      val: total.vigor,
      breakdown: `기본 ${cb.vigor} + 장비 ${eqOnly.vigor}`,
      effect: `최대 체력 ${hpDisplay} (강인 +${total.hpBonus})`,
      rule: "강인 2당 HP +1"
    },
    {
      ico: "⚡",
      name: "신속",
      val: total.swift,
      breakdown: `기본 ${cb.swift} + 장비 ${eqOnly.swift}`,
      effect: "행동 속도 · 적 이상 시 전투 선공",
      rule: "선공 판정"
    },
    {
      ico: "🔮",
      name: "영력",
      val: total.spirit,
      breakdown: `기본 ${cb.spirit} + 장비 ${eqOnly.spirit}`,
      effect: `스킬·마법 공격 대미지 +${total.skillBonus}`,
      rule: "영력 3당 +1"
    },
    {
      ico: "🛡️",
      name: "갑주",
      val: total.armorRating,
      breakdown: `기본 ${cb.armorRating} + 장비 ${eqOnly.armorRating}`,
      effect: `물리 받는 피해 -${total.physRedPct}% 감소`,
      rule: "50당 5% (최대 75%)"
    },
    {
      ico: "✨",
      name: "항마",
      val: total.wardRating,
      breakdown: `기본 ${cb.wardRating} + 장비 ${eqOnly.wardRating}`,
      effect: `마법·스킬 피해 -${total.magicRedPct}% 감소`,
      rule: "50당 5% (최대 75%)"
    }
  ];

  const hoTags = [];
  if (ho.bonusHp > 0) hoTags.push(`❤️ 체력 +${ho.bonusHp}`);
  if (ho.bonusAttackDamage > 0) hoTags.push(`⚔️ 공격 +${ho.bonusAttackDamage}`);
  if (ho.startCombatBlock > 0) hoTags.push(`🛡️ 시작 방어 +${ho.startCombatBlock}`);
  if (ho.bonusWeight > 0) hoTags.push(`📦 무게 +${ho.bonusWeight}`);
  if (ho.goldBonusRate > 0) hoTags.push(`💰 정산 +${Math.round(ho.goldBonusRate * 100)}%`);
  if (ho.firstTurnBonusDraw > 0) hoTags.push(`🃏 1턴 드로우 +${ho.firstTurnBonusDraw}`);
  if (ho.firstTurnBonusEnergy > 0) hoTags.push(`⚡ 1턴 행동력 +${ho.firstTurnBonusEnergy}`);

  return `
    <div class="oath-detail-scroll">
      <!-- 캐릭터 프로필 헤더 -->
      <div class="detail-hero-card">
        <div class="detail-hero-portrait" style="border-color:${curClass.themeColor || "var(--accent-torch)"};">
          ${renderClassPortraitSvg(curClass)}
        </div>
        <div class="detail-hero-info">
          <div class="detail-hero-name-row">
            <strong>${profile.name}</strong>
            <span class="badge" style="color:var(--accent-torch);border-color:rgba(227,150,62,0.55);">⚖️ ${total.gearScore} GS</span>
          </div>
          <div class="detail-hero-sub">${curClass.icon} ${curClass.name} · ${curClass.role}</div>
          <div class="detail-hero-pills">
            <span class="badge">🌀 생환 ${profile.runsCleared} · 💀 ${profile.runsFailed}</span>
            <span class="badge">⚔️ ${activeSet}번 무기 활성</span>
            ${
              !run
                ? `<span class="badge" style="color:${normalCheck.ok ? "#86efac" : "#fca5a5"};">일반 ${normalCheck.ok ? "✔" : "✖"}</span>
                   <span class="badge" style="color:${hrCheck.ok ? "#86efac" : "#cbd5e1"};">하이롤러 ${hrCheck.ok ? "✔" : "60GS↑"}</span>`
                : `<span class="badge" style="color:var(--accent-torch);">${run.modeDef ? `${run.modeDef.icon} ${run.modeDef.name}` : "탐험 중"}</span>`
            }
          </div>
        </div>
      </div>

      <!-- 6대 오리지널 능력치 상세 그리드 -->
      <div class="detail-sec-head">
        <span>◆ 6대 핵심 능력치 ◆</span>
      </div>
      <div class="detail-stat-grid">
        ${statCards
          .map(
            (s) => `
            <div class="detail-stat-card">
              <div class="detail-stat-top">
                <span class="detail-stat-name">${s.ico} ${s.name}</span>
                <strong class="detail-stat-num">${s.val}</strong>
              </div>
              <div class="detail-stat-effect">${s.effect}</div>
              <div class="detail-stat-sub">
                <span>${s.breakdown}</span>
                <span>${s.rule}</span>
              </div>
            </div>
          `
          )
          .join("")}
      </div>

      <!-- 탐험 & 부가 수치 요약 -->
      <div class="detail-util-strip">
        <div class="detail-util-item">
          <span>📦 허용 무게</span>
          <strong>${totalMaxWeight}</strong>
        </div>
        <div class="detail-util-item">
          <span>💰 보물 정산</span>
          <strong>+${total.goldBonus}%</strong>
        </div>
        <div class="detail-util-item">
          <span>🛡️ 착용 장비</span>
          <strong>${total.equippedCount}/13</strong>
        </div>
        <div class="detail-util-item">
          <span>🃏 현재 덱</span>
          <strong>${deckCount}장</strong>
        </div>
      </div>

      ${
        onShowDeckBtn
          ? `<button type="button" id="btn-open-sheet-deck" class="detail-deck-btn">🃏 현재 시작 덱 전체 보기 (${deckCount}장)</button>`
          : ""
      }

      <!-- 장착 액티브 스킬 -->
      <div class="detail-sec-head">
        <span>⚡ 장착 액티브 스킬 (${skills.length})</span>
      </div>
      <div class="detail-list-col">
        ${
          skills.length === 0
            ? '<div class="muted" style="font-size:0.72rem;">장착된 스킬이 없습니다.</div>'
            : skills
                .map(
                  (s) => `
                  <div class="detail-entry-row">
                    <span class="detail-entry-ico">${s.icon}</span>
                    <div class="detail-entry-body">
                      <div class="detail-entry-title">
                        <strong>${s.name}</strong>
                        <span class="badge">쿨 ${s.cooldown}턴</span>
                      </div>
                      <p>${s.desc}</p>
                    </div>
                  </div>
                `
                )
                .join("")
        }
      </div>

      <!-- 장착 출정 퍽 -->
      <div class="detail-sec-head">
        <span>✦ 장착 출정 퍽 (${perks.length})</span>
      </div>
      <div class="detail-list-col">
        ${
          perks.length === 0
            ? '<div class="muted" style="font-size:0.72rem;">장착된 퍽이 없습니다.</div>'
            : perks
                .map(
                  (p) => `
                  <div class="detail-entry-row">
                    <span class="detail-entry-ico">✦</span>
                    <div class="detail-entry-body">
                      <div class="detail-entry-title">
                        <strong>${p.name}</strong>
                        ${p.tag ? `<span class="badge">${p.tag}</span>` : ""}
                      </div>
                      <p>${p.desc}</p>
                    </div>
                  </div>
                `
                )
                .join("")
        }
      </div>

      ${
        inscriptions.length > 0 || hoTags.length > 0
          ? `
        <div class="detail-sec-head">
          <span>🔮 활성 각인 · 🏰 하이드아웃 축복</span>
        </div>
        <div class="detail-chip-wrap">
          ${inscriptions.map((ins) => `<span class="badge dng-insc-chip" title="${ins.desc}">✨ ${ins.name}</span>`).join("")}
          ${hoTags.map((t) => `<span class="badge dng-ho-chip">🏰 ${t}</span>`).join("")}
        </div>
      `
          : ""
      }
    </div>
  `;
}

export function renderLeftEquipmentSheet({
  profile,
  data,
  run = null,
  maxHp,
  currentHp = null,
  deckCount = 0,
  selected = null,
  activeLeftTab = "equip", // "equip" | "preview" | "detail"
  previewFlip = false,
  readOnly = false,
  allowStarterDrag = false,
  onShowDeckBtn = true
}) {
  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const totalStats = calcCharacterTotalStats(profile, data);
  const supPot = (profile.supplies && profile.supplies.loot_potion) || 0;
  const supOil = (profile.supplies && profile.supplies.loot_torch_oil) || 0;
  const isDetailView = activeLeftTab === "detail";
  const isPreviewView = activeLeftTab === "preview";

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
      visualArchetype: eq.visualArchetype || null,
      armorPen: eq.armorPen || 0,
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

  return `
    <div class="oath-left-sheet tabbed-sheet">
      <!-- 좌측 상단 탭 바: [🛡️ 장비] ↔ [🧍 외형] ↔ [📊 상세] -->
      <div class="oath-left-header">
        <div class="stash-tab-strip" role="tablist" aria-label="장비 · 외형 · 상세보기 전환">
          <button
            type="button"
            class="stash-tab-btn ${!isDetailView && !isPreviewView ? "active" : ""}"
            data-switch-left="equip"
            title="13슬롯 착용 장비 화면"
          >
            🛡️ 장비
          </button>
          <button
            type="button"
            class="stash-tab-btn ${isPreviewView ? "active" : ""}"
            data-switch-left="preview"
            title="실시간 768×1024 모듈형 캐릭터 외형 미리보기 (장비 드래그 장착 가능)"
          >
            🧍 외형
          </button>
          <button
            type="button"
            class="stash-tab-btn ${isDetailView ? "active" : ""}"
            data-switch-left="detail"
            title="6대 능력치 · 스킬 · 퍽 · 상세 정보 보기"
          >
            📊 상세
          </button>
        </div>
        <span class="badge left-gs-pill" title="현재 총 장비 점수">⚖️ ${totalStats.gearScore} GS</span>
      </div>

      ${
        isPreviewView
          ? renderCharacterAppearanceTab({
              profile,
              data,
              flipPreview: previewFlip,
              readOnly
            })
          : isDetailView
          ? renderCharacterDetailTab({
              profile,
              data,
              run,
              maxHp,
              currentHp,
              deckCount,
              onShowDeckBtn
            })
          : `
        <!-- 여유롭게 풀 높이로 확장된 13슬롯 대칭 페이퍼돌 (닉네임·스킬·능력치 제거) -->
        <div class="oath-paperdoll-stage full-height-pd">
          ${renderPaperdollRuneBackdrop()}

          <div class="oath-pd-grid-v2 spacious-pd">
            <!-- 상단 1~3행: 좌측 1번 무기세트 | 중앙 머리 | 우측 2번 무기세트 -->
            ${renderWeaponSetBox(1)}
            ${renderSingleSocket("head")}
            ${renderWeaponSetBox(2)}

            <!-- 중단 4~5행 (가슴 행): GS문장 | 목걸이 | 가슴 | 망토 | 세트전환 -->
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

            <!-- 하단 6~9행 (다리 행): 벨트3 | 반지1(2행)+장갑(2행) | 다리(4행) | 반지2(2행)+신발(2행) | 벨트4 -->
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
      `
      }
    </div>
  `;
}

export function renderEquipStatBlockHtml(itemDef, affixes = []) {
  const fixedList = formatStatEntries(getBaseFixedStats(itemDef));
  const affixList = formatAffixList(affixes);
  const penBadge =
    itemDef && itemDef.armorPen > 0
      ? `<span class="badge" style="margin-bottom:4px;margin-left:4px;color:#fca5a5;border-color:rgba(248,113,113,0.5);">🗡️ 방어력 관통 ${itemDef.armorPen}%</span>`
      : "";
  const handBadge =
    itemDef && itemDef.slot === "weapon"
      ? `<span class="badge" style="margin-bottom:4px;color:${itemDef.twoHanded ? "#fb923c" : "#93c5fd"};">${
          itemDef.twoHanded ? "⚔️ 양손무기 (보조칸 동시 점유)" : "🗡️ 한손무기 (보조무기 착용 가능)"
        }</span>`
      : "";
  return `
    ${handBadge}${penBadge}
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
