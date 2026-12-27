import { getRarityInfo } from "../engine/rarity.js";
import {
  EQUIP_SLOT_DEFS,
  getWeaponSetKeys,
  calcCharacterTotalStats,
  calcProfileEquipmentStats,
  checkDungeonEntry,
  getBaseFixedStats,
  canClassEquipItem,
  formatAllowedClasses,
  formatStatEntries,
  formatAffixList,
  getSlotIcon
} from "../engine/equipmentStats.js";
import { getHideoutBonuses } from "../engine/hideout.js";
import { getClassPerkTree, calcPerkTreeBonuses, getActiveKeystoneObjects } from "../engine/perkTree.js";
import { getEquippedSlotInstance, getBeltSlotInstance, resolveCharacterSignatureCardId, BASE_MAX_WEIGHT } from "../state.js";
import { renderClassPortraitSvg } from "./heroArt.js";
import { renderModularPortraitHtml } from "./modularCharacterBridge.js";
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

  const perkTreeObj = getClassPerkTree(profile.classId, data);
  const pb = run && run.perkBonuses ? run.perkBonuses : calcPerkTreeBonuses(profile, data);
  const sigCardId = (run && run.signatureCardId) || resolveCharacterSignatureCardId(profile, data);
  const sigCardObj = sigCardId && data.cardMap ? data.cardMap[sigCardId] : null;
  const perks = perkTreeObj
    ? getActiveKeystoneObjects(profile, data)
    : (profile.selectedPerks || []).map((id) => data.perkMap[id]).filter(Boolean);
  const inscriptions =
    run && Array.isArray(run.inscriptions)
      ? run.inscriptions.map((id) => data.inscriptionMap[id]).filter(Boolean)
      : [];

  const packBonus = (!perkTreeObj && (profile.selectedPerks || []).includes("perk_pack_mule") ? 4 : 0) + (pb.bonusWeight || 0);
  const totalMaxWeight = run
    ? run.maxWeight
    : BASE_MAX_WEIGHT + packBonus + (ho.bonusWeight || 0) + (total.bonusWeight || 0);
  const totalSwiftWithPerk = total.swift + (pb.bonusSwift || 0);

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
      val: totalSwiftWithPerk,
      breakdown: `기본 ${cb.swift} + 장비 ${eqOnly.swift}${pb.bonusSwift ? ` + 퍽 ${pb.bonusSwift}` : ""}`,
      effect: "도망 성공률 상승 · PvP 선공 판정 (PvE 확정 선공)",
      rule: "도망 / PvP 선공"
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
          ${renderModularPortraitHtml({ classId: curClass.id, gender: profile.gender || "male", locked: false, alt: profile.name, fallbackHtml: renderClassPortraitSvg(curClass) })}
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

      <!-- 장착 고유 카드 (선천성 · 보존 · 소멸) -->
      <div class="detail-sec-head">
        <span>✦ 장착 고유 카드 (${sigCardObj ? 1 : 0}/1)</span>
      </div>
      <div class="detail-list-col">
        ${
          !sigCardObj
            ? '<div class="muted" style="font-size:0.72rem;">장착된 고유 카드가 없습니다.</div>'
            : `
              <div class="detail-entry-row">
                <span class="detail-entry-ico">${sigCardObj.icon}</span>
                <div class="detail-entry-body">
                  <div class="detail-entry-title">
                    <strong style="color:#fef08a;">${sigCardObj.name}</strong>
                    <span class="badge">${sigCardObj.cost}코 · 보존 · 소멸</span>
                  </div>
                  <p>${sigCardObj.desc}</p>
                </div>
              </div>
            `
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
  activeLeftTab = "equip", // "equip" | "detail"
  readOnly = false,
  allowStarterDrag = false,
  onShowDeckBtn = true
}) {
  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const totalStats = calcCharacterTotalStats(profile, data);
  const supPot = (profile.supplies && profile.supplies.loot_potion) || 0;
  const supOil = (profile.supplies && profile.supplies.loot_torch_oil) || 0;
  const isDetailView = activeLeftTab === "detail";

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
      <!-- 좌측 상단 탭 바: [🛡️ 착용 장비] ↔ [📊 상세보기] -->
      <div class="oath-left-header">
        <div class="stash-tab-strip" role="tablist" aria-label="장비 및 상세보기 전환">
          <button
            type="button"
            class="stash-tab-btn ${!isDetailView ? "active" : ""}"
            data-switch-left="equip"
            title="13슬롯 착용 장비 화면"
          >
            🛡️ 착용 장비
          </button>
          <button
            type="button"
            class="stash-tab-btn ${isDetailView ? "active" : ""}"
            data-switch-left="detail"
            title="6대 능력치 · 스킬 · 퍽 · 상세 정보 보기"
          >
            📊 상세보기
          </button>
        </div>
        <span class="badge left-gs-pill" title="현재 총 장비 점수">⚖️ ${totalStats.gearScore} GS</span>
      </div>

      ${
        isDetailView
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

            <!-- 하단 6~9행 (다리 행): 벨트3(등급별 물약·횃불 장착) | 반지1+장갑 | 다리 | 반지2+신발 | 벨트4 -->
            <div class="oath-belt area-belt3" title="3번 소모품 벨트 (물약 · 횃불 기름 드래그/클릭 장착)">
              <span class="belt-num">3</span>
              ${(() => {
                const renderBeltSlot = (bKey, emptyIcon, emptyLabel) => {
                  const bItem = getBeltSlotInstance(profile, bKey, data);
                  const isSel = selected && selected.zone === "equip" && selected.slotKey === bKey;
                  if (!bItem) {
                    const fallbackLegacy = bKey === "belt_potion" ? supPot : supOil;
                    return `
                      <button
                        type="button"
                        class="belt-cell belt-equip-slot empty ${isSel ? "selected" : ""}"
                        data-equip-slot="${bKey}"
                        data-slot-label="${emptyLabel}"
                        title="${emptyLabel} 벨트 슬롯 — 가방/창고에서 드래그하여 장착 (최대 3개)"
                      >
                        <img class="belt-empty-png" src="./assets/icons/${bKey === "belt_potion" ? "loot_potion" : "loot_torch_oil"}.png" alt="${emptyLabel}" draggable="false" onerror="this.style.display='none';this.nextElementSibling.style.display='inline';" />
                        <span class="belt-empty-ico" style="display:none;">${emptyIcon}</span>
                        <small>${fallbackLegacy}</small>
                      </button>
                    `;
                  }
                  const rarInfo = getRarityInfo(bItem.rarity);
                  const dragAttr = !readOnly
                    ? `data-equipped-drag-slot="${bKey}" data-equipped-item='${JSON.stringify({
                        kind: "treasure",
                        id: bItem.id,
                        name: bItem.name,
                        icon: bItem.icon,
                        type: "consumable",
                        consumableSlot: bKey,
                        healAmount: bItem.healAmount || 0,
                        torchAmount: bItem.torchAmount || 0,
                        rarity: rarInfo.id,
                        qty: bItem.qty,
                        maxStack: bItem.maxStack || 3,
                        w: 1,
                        h: 1,
                        weight: bItem.weight || 1,
                        value: bItem.value || 25,
                        safeAllowed: Boolean(bItem.safeAllowed),
                        desc: bItem.desc
                      }).replace(/'/g, "&#39;")}'`
                    : "";
                  return `
                    <button
                      type="button"
                      class="belt-cell belt-equip-slot filled rarity-box-${rarInfo.id} ${isSel ? "selected" : ""}"
                      data-equip-slot="${bKey}"
                      data-slot-label="${emptyLabel}"
                      ${dragAttr}
                      title="${bItem.name} [${rarInfo.label}] ×${bItem.qty} — 클릭하여 확인/사용, 드래그하여 해제"
                    >
                      <span class="belt-item-art">${renderItemArtSvg(bItem)}</span>
                      <small class="belt-qty-tag">×${bItem.qty}</small>
                    </button>
                  `;
                };
                return renderBeltSlot("belt_potion", "🧪", "치유 물약") + renderBeltSlot("belt_oil", "🔥", "횃불 기름");
              })()}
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

const MATERIAL_BADGE_MAP = {
  cloth:     { ico: "🧵", label: "재질: 천",   color: "#93c5fd" },
  leather:   { ico: "🥾", label: "재질: 가죽", color: "#fdba74" },
  chainmail: { ico: "⛓️", label: "재질: 사슬", color: "#cbd5e1" },
  plate:     { ico: "🛡️", label: "재질: 판금", color: "#e2e8f0" }
};

const CAPE_COLOR_KO = {
  burgundy: "버건디",
  green: "초록",
  blue: "파랑",
  red: "빨강",
  white: "흰색",
  dark_gray: "회색"
};

export function renderEquipStatBlockHtml(itemDef, affixes = [], rarityOverride = null, currentClassId = null) {
  const fixedList = formatStatEntries(getBaseFixedStats(itemDef, rarityOverride || (itemDef && itemDef.rarity)));
  const affixList = formatAffixList(affixes);
  const matInfo = itemDef && itemDef.modularMaterial ? MATERIAL_BADGE_MAP[itemDef.modularMaterial] : null;
  const matBadge = matInfo
    ? `<span class="badge" style="margin-bottom:4px;margin-right:4px;color:${matInfo.color};border-color:rgba(203,213,225,0.45);">${matInfo.ico} ${matInfo.label}</span>`
    : itemDef && itemDef.slot === "cloak"
    ? `<span class="badge" style="margin-bottom:4px;margin-right:4px;color:#93c5fd;border-color:rgba(147,197,253,0.45);">🧵 재질: 천 (${CAPE_COLOR_KO[itemDef.modularCape] || "기본"})</span>`
    : "";
  const penBadge =
    itemDef && itemDef.armorPen > 0
      ? `<span class="badge" style="margin-bottom:4px;margin-right:4px;color:#fca5a5;border-color:rgba(248,113,113,0.5);">🗡️ 방어력 관통 ${itemDef.armorPen}%</span>`
      : "";
  const handBadge =
    itemDef && itemDef.slot === "weapon"
      ? `<span class="badge" style="margin-bottom:4px;margin-right:4px;color:${itemDef.twoHanded ? "#fb923c" : "#93c5fd"};">${
          itemDef.twoHanded ? "⚔️ 양손무기 (보조칸 동시 점유)" : "🗡️ 한손 주무기 (보조무기 착용 가능)"
        }</span>`
      : itemDef && itemDef.slot === "offhand"
      ? `<span class="badge" style="margin-bottom:4px;margin-right:4px;color:#93c5fd;">${
          itemDef.isShield ? "🛡️ 오른손 방패" : "🗡️ 오른손 보조무기"
        }</span>`
      : "";
  const allowedClassesText = formatAllowedClasses(itemDef);
  const classAllowedOk = !currentClassId || canClassEquipItem(itemDef, currentClassId);
  const classReqBadge = allowedClassesText
    ? classAllowedOk
      ? `<span class="badge equip-class-ok" style="margin-bottom:4px;margin-right:4px;">👤 가능 직업: ${allowedClassesText}</span>`
      : `<span class="badge equip-class-locked" style="margin-bottom:4px;margin-right:4px;">🚫 착용 불가 · 가능 직업: ${allowedClassesText}</span>`
    : "";
  return `
    ${matBadge}${handBadge}${penBadge}${classReqBadge}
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
