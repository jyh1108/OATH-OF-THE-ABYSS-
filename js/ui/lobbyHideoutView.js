import { soundFx } from "../soundFx.js";
import { saveProfile, pushItemToFirstAvailableStash } from "../state.js";
import {
  ensureHideoutFields,
  getTotalHideoutLevel,
  getHideoutBonuses,
  canUpgradeFacility,
  upgradeFacility,
  canCraftRecipe,
  craftRecipe,
  sellMaterial
} from "../engine/hideout.js";
import { renderItemArtSvg } from "./itemArt.js";
import { getRarityInfo } from "../engine/rarity.js";
import { renderFacilityIconHtml } from "./uiIcons.js";

let selectedFacilityId = null;
let activeCraftFilter = "all"; // "all" | "ready" | "supply" | "equipment"
let pendingDetailScroll = 0;

function escAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderMatPng(matId, fallbackEmoji, altText, extraCls = "") {
  const src = `./assets/icons/${matId}.png`;
  return `<span class="ho3-png-wrap ${extraCls}"><img class="ho3-png-img" src="${src}" alt="${escAttr(altText)}" draggable="false" onerror="this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');" /><span class="ho3-png-fb hidden" aria-hidden="true">${fallbackEmoji || "📦"}</span></span>`;
}

function renderGoldPng(extraCls = "") {
  return `<span class="ho3-png-wrap ${extraCls}"><img class="ho3-png-img" src="./assets/icons/icon_gold.png" alt="골드" draggable="false" onerror="this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');" /><span class="ho3-png-fb hidden" aria-hidden="true">💰</span></span>`;
}

function renderRecipeResultArt(rec, data) {
  if (rec.resultKind === "supply") {
    const tr = data.treasureMap && data.treasureMap[rec.resultId];
    if (tr) return renderItemArtSvg({ kind: "treasure", ...tr });
    return `<span class="ho3-rec-fb">${rec.icon || "🧪"}</span>`;
  }
  const eq = data.itemMap && data.itemMap[rec.resultId];
  if (eq) return renderItemArtSvg({ kind: "equipment", ...eq });
  return `<span class="ho3-rec-fb">${rec.icon || "⚒️"}</span>`;
}

function renderCostPillsWithPng(profile, goldCost, reqMaterials, data) {
  const ownedGold = profile.gold || 0;
  const goldOk = ownedGold >= goldCost;
  const pills = [
    `<span class="ho3-cost-pill ${goldOk ? "ok" : "lack"}" title="필요 골드 ${goldCost.toLocaleString()}G (보유 ${ownedGold.toLocaleString()}G)">${renderGoldPng("is-xs")}<span>${goldCost.toLocaleString()}G</span></span>`
  ];
  Object.entries(reqMaterials || {}).forEach(([mid, need]) => {
    const mat = data.materialMap && data.materialMap[mid];
    if (!mat) return;
    const owned = (profile.materials && profile.materials[mid]) || 0;
    const ok = owned >= need;
    pills.push(
      `<span class="ho3-cost-pill ${ok ? "ok" : "lack"}" title="${escAttr(mat.name)} (${owned}/${need})">${renderMatPng(mid, mat.icon, mat.name, "is-xs")}<span>${owned}/${need}</span></span>`
    );
  });
  return pills.join("");
}

function buildEffectDeltaList(prevDef, nextDef) {
  if (!nextDef || !nextDef.effects) return [];
  const prevFx = (prevDef && prevDef.effects) || {};
  const nextFx = nextDef.effects || {};
  const deltas = [];

  const specs = [
    ["bonusHp", "❤️ 최대 체력", "+"],
    ["campfireHealBonus", "🔥 모닥불 회복", "+"],
    ["victoryTorchGain", "🕯️ 전투 승리 횃불", "+", "%"],
    ["bonusAttackDamage", "⚔️ 모든 공격 피해", "+"],
    ["startCombatBlock", "🛡️ 전투 시작 방어", "+"],
    ["freePotions", "🧪 출정 무료 물약", "", "개"],
    ["freeTorchOils", "🔥 출정 무료 기름", "", "개"],
    ["bonusWeight", "📦 가방 허용 무게", "+"],
    ["firstTurnBonusDraw", "🃏 1턴 드로우", "+", "장"],
    ["altarHealBonus", "🔮 제단 체력 회복", "+"],
    ["firstTurnBonusEnergy", "⚡ 1턴 행동력", "+"]
  ];

  specs.forEach(([key, label, sign, unit = ""]) => {
    const before = Number(prevFx[key] || 0);
    const after = Number(nextFx[key] || 0);
    if (after !== before) {
      const diff = after - before;
      deltas.push({
        label,
        beforeTxt: before > 0 ? `${sign}${before}${unit}` : "0",
        afterTxt: `${sign}${after}${unit}`,
        diffTxt: diff > 0 ? `(+${diff}${unit})` : ""
      });
    }
  });

  if (nextFx.goldBonusRate !== undefined) {
    const before = Math.round(Number(prevFx.goldBonusRate || 0) * 100);
    const after = Math.round(Number(nextFx.goldBonusRate || 0) * 100);
    if (after !== before) {
      deltas.push({
        label: "💰 보물 정산 골드",
        beforeTxt: `+${before}%`,
        afterTxt: `+${after}%`,
        diffTxt: `(+${after - before}%)`
      });
    }
  }

  if (nextFx.consumableBonusRate !== undefined) {
    const before = Math.round((Number(prevFx.consumableBonusRate || 1) - 1) * 100);
    const after = Math.round((Number(nextFx.consumableBonusRate || 1) - 1) * 100);
    if (after !== before) {
      deltas.push({
        label: "✨ 소모품 회복 효율",
        beforeTxt: `+${before}%`,
        afterTxt: `+${after}%`,
        diffTxt: `(+${after - before}%)`
      });
    }
  }

  if (nextFx.safeCols !== undefined || nextFx.safeRows !== undefined) {
    const bCols = Number(prevFx.safeCols || 1);
    const bRows = Number(prevFx.safeRows || 1);
    const aCols = Number(nextFx.safeCols || bCols);
    const aRows = Number(nextFx.safeRows || bRows);
    if (aCols * aRows !== bCols * bRows) {
      deltas.push({
        label: "🔒 안전 보관함 크기",
        beforeTxt: `${bCols}×${bRows} (${bCols * bRows}칸)`,
        afterTxt: `${aCols}×${aRows} (${aCols * aRows}칸)`,
        diffTxt: `(+${aCols * aRows - bCols * bRows}칸)`
      });
    }
  }

  return deltas;
}

function getReqProgressSummary(profile, nextDef) {
  if (!nextDef) return { met: 0, total: 0 };
  let total = 1; // 골드
  let met = (profile.gold || 0) >= nextDef.gold ? 1 : 0;
  Object.entries(nextDef.materials || {}).forEach(([mid, need]) => {
    total += 1;
    const owned = (profile.materials && profile.materials[mid]) || 0;
    if (owned >= need) met += 1;
  });
  return { met, total };
}

export function renderLobbyHideout({
  root,
  profile,
  data,
  animateEnter = false,
  hideoutTab = "facilities",
  onSelectTab,
  onBack,
  onProfileChange
}) {
  ensureHideoutFields(profile);
  root.classList.add("hub-fit");

  const activeTab = ["facilities", "craft", "materials"].includes(hideoutTab) ? hideoutTab : "facilities";
  const facilities = data.facilities || [];
  const totalLv = getTotalHideoutLevel(profile);
  const maxTotalLv = facilities.length * 3;
  const bonuses = getHideoutBonuses(profile, data);

  if (!selectedFacilityId || !facilities.some((f) => f.id === selectedFacilityId)) {
    const readyFirst = facilities.find((f) => canUpgradeFacility(profile, f.id, data).ok);
    const nonMaxFirst = facilities.find((f) => (profile.hideout[f.id] || 0) < 3);
    selectedFacilityId = (readyFirst || nonMaxFirst || facilities[0] || {}).id || null;
  }

  const activeBuffChips = [];
  if (bonuses.bonusHp > 0) activeBuffChips.push(`❤️+${bonuses.bonusHp}`);
  if (bonuses.bonusAttackDamage > 0) activeBuffChips.push(`⚔️+${bonuses.bonusAttackDamage}`);
  if (bonuses.startCombatBlock > 0) activeBuffChips.push(`🛡️+${bonuses.startCombatBlock}`);
  if (bonuses.campfireHealBonus > 0) activeBuffChips.push(`🔥모닥불+${bonuses.campfireHealBonus}`);
  if (bonuses.victoryTorchGain > 0) activeBuffChips.push(`🕯️+${bonuses.victoryTorchGain}%`);
  if (bonuses.freePotions > 0) activeBuffChips.push(`🧪무료×${bonuses.freePotions}`);
  if (bonuses.freeTorchOils > 0) activeBuffChips.push(`🔥기름×${bonuses.freeTorchOils}`);
  if (bonuses.consumableBonusRate > 1) activeBuffChips.push(`✨물약+30%`);
  if (bonuses.bonusWeight > 0) activeBuffChips.push(`📦무게+${bonuses.bonusWeight}`);
  if (bonuses.goldBonusRate > 0) activeBuffChips.push(`💰보물+${Math.round(bonuses.goldBonusRate * 100)}%`);
  if (bonuses.firstTurnBonusDraw > 0) activeBuffChips.push(`🃏1턴+${bonuses.firstTurnBonusDraw}`);
  if (bonuses.altarHealBonus > 0) activeBuffChips.push(`🔮제단+${bonuses.altarHealBonus}`);
  if (bonuses.firstTurnBonusEnergy > 0) activeBuffChips.push(`⚡1턴+${bonuses.firstTurnBonusEnergy}`);
  activeBuffChips.push(`🔒${bonuses.safeCols || 1}×${bonuses.safeRows || 1}`);

  const upgradeableCnt = facilities.filter((f) => canUpgradeFacility(profile, f.id, data).ok).length;
  const craftReadyCnt = (data.recipes || []).filter((r) => canCraftRecipe(profile, r.id, data).ok).length;

  let mainBodyHtml = "";

  if (activeTab === "facilities") {
    const selectedFac = facilities.find((f) => f.id === selectedFacilityId) || facilities[0];
    const selLv = selectedFac ? (profile.hideout[selectedFac.id] || 0) : 0;
    const selCheck = selectedFac ? canUpgradeFacility(profile, selectedFac.id, data) : { ok: false, reason: "" };
    const selCurDef = selLv > 0 && selectedFac ? selectedFac.levels.find((l) => l.level === selLv) : null;
    const selNextDef = selectedFac ? selectedFac.levels.find((l) => l.level === selLv + 1) : null;
    const selDeltas = selNextDef ? buildEffectDeltaList(selCurDef, selNextDef) : [];
    const selUnlocks = selNextDef && selectedFac
      ? (data.recipes || []).filter((r) => r.reqFacility === selectedFac.id && r.reqLevel === selNextDef.level)
      : [];

    const leftListHtml = facilities
      .map((fac) => {
        const curLv = profile.hideout[fac.id] || 0;
        const chk = canUpgradeFacility(profile, fac.id, data);
        const nextDef = fac.levels.find((l) => l.level === curLv + 1);
        const isSel = selectedFac && selectedFac.id === fac.id;
        const prog = getReqProgressSummary(profile, nextDef);

        let statusTag = "";
        if (!nextDef) {
          statusTag = `<span class="ho3-status max">MAX</span>`;
        } else if (chk.ok) {
          statusTag = `<span class="ho3-status ready">${curLv === 0 ? "건설 가능" : "증축 가능"}</span>`;
        } else {
          statusTag = `<span class="ho3-status need">${prog.met}/${prog.total} 충족</span>`;
        }

        return `
          <button
            type="button"
            class="ho3-fac-item ${isSel ? "is-selected" : ""} ${chk.ok ? "is-ready" : ""} ${!nextDef ? "is-maxed" : ""}"
            data-select-fac="${fac.id}"
          >
            <div class="ho3-fac-item-ico">${renderFacilityIconHtml(fac, "lg")}</div>
            <div class="ho3-fac-item-mid">
              <div class="ho3-fac-item-top">
                <strong>${fac.name}</strong>
                <span class="ho3-lv-txt ${!nextDef ? "max" : ""}">Lv.${curLv}/3</span>
              </div>
              <div class="ho3-fac-item-sub">
                <span class="ho3-fac-item-role">${fac.role || "영구 시설 강화"}</span>
              </div>
              <div class="ho3-fac-item-bot">
                <div class="ho3-mini-pips">
                  ${[1, 2, 3].map((n) => `<i class="${curLv >= n ? "filled" : ""} ${!nextDef ? "max" : ""}"></i>`).join("")}
                </div>
                ${statusTag}
              </div>
            </div>
          </button>
        `;
      })
      .join("");

    // 필요 조건 (골드 + 재료 PNG 타일 그리드)
    let reqTilesHtml = "";
    if (selNextDef) {
      const ownedGold = profile.gold || 0;
      const goldOk = ownedGold >= selNextDef.gold;
      const goldPct = Math.min(100, Math.round((ownedGold / Math.max(1, selNextDef.gold)) * 100));
      const goldTile = `
        <div class="ho3-req-tile ${goldOk ? "is-ok" : "is-lack"}">
          <div class="ho3-req-art">${renderGoldPng("is-lg")}</div>
          <div class="ho3-req-meta">
            <strong class="ho3-req-name">보유 골드</strong>
            <div class="ho3-req-nums">${ownedGold.toLocaleString()} / ${selNextDef.gold.toLocaleString()}G</div>
            <div class="ho3-req-bar"><i style="width:${goldPct}%;"></i></div>
          </div>
          <span class="ho3-req-badge ${goldOk ? "ok" : "lack"}">${goldOk ? "✔ 충족" : `-${(selNextDef.gold - ownedGold).toLocaleString()}G`}</span>
        </div>
      `;

      const matTiles = Object.entries(selNextDef.materials || {})
        .map(([mid, need]) => {
          const mat = data.materialMap && data.materialMap[mid];
          if (!mat) return "";
          const rar = getRarityInfo(mat.rarity);
          const owned = (profile.materials && profile.materials[mid]) || 0;
          const ok = owned >= need;
          const pct = Math.min(100, Math.round((owned / Math.max(1, need)) * 100));
          return `
            <div class="ho3-req-tile rarity-tile-${rar.id} ${ok ? "is-ok" : "is-lack"}" title="${escAttr(mat.desc)}">
              <div class="ho3-req-art">${renderMatPng(mid, mat.icon, mat.name, "is-lg")}</div>
              <div class="ho3-req-meta">
                <strong class="ho3-req-name rarity-${rar.id}">${mat.name}</strong>
                <div class="ho3-req-nums">${owned} / ${need}개</div>
                <div class="ho3-req-bar"><i style="width:${pct}%;"></i></div>
              </div>
              <span class="ho3-req-badge ${ok ? "ok" : "lack"}">${ok ? "✔ 충족" : `-${need - owned}개`}</span>
            </div>
          `;
        })
        .join("");

      reqTilesHtml = `
        <div class="ho3-block">
          <div class="ho3-block-head">
            <h4>📦 Lv.${selNextDef.level} ${selLv === 0 ? "건설" : "증축"} 필요 재료</h4>
            <span class="ho3-block-sub">${getReqProgressSummary(profile, selNextDef).met} / ${getReqProgressSummary(profile, selNextDef).total} 항목 충족</span>
          </div>
          <div class="ho3-req-grid">${goldTile}${matTiles}</div>
        </div>
      `;
    }

    const roadmapHtml = selectedFac
      ? selectedFac.levels
          .map((lvDef) => {
            const done = selLv >= lvDef.level;
            const isNext = selNextDef && selNextDef.level === lvDef.level;
            return `
              <div class="ho3-road-step ${done ? "is-done" : isNext ? "is-next" : "is-locked"}">
                <div class="ho3-road-head">
                  <span class="ho3-road-lv">Lv.${lvDef.level}</span>
                  <span class="ho3-road-state">${done ? "✔ 완료" : isNext ? "▶ 다음 목표" : "🔒 예정"}</span>
                </div>
                <p class="ho3-road-eff">${lvDef.effectText}</p>
              </div>
            `;
          })
          .join("")
      : "";

    const deltaHtml = selDeltas.length > 0
      ? `
        <div class="ho3-delta-strip">
          <span class="ho3-delta-title">▲ Lv.${selNextDef.level} 상승 효과</span>
          <div class="ho3-delta-list">
            ${selDeltas
              .map(
                (d) => `
                <div class="ho3-delta-chip">
                  <span class="ho3-delta-lbl">${d.label}</span>
                  <span class="ho3-delta-val">${d.beforeTxt} → <strong>${d.afterTxt}</strong> ${d.diffTxt ? `<em>${d.diffTxt}</em>` : ""}</span>
                </div>
              `
              )
              .join("")}
          </div>
        </div>
      `
      : "";

    const unlocksHtml = selUnlocks.length > 0
      ? `
        <div class="ho3-block">
          <div class="ho3-block-head">
            <h4>🔓 Lv.${selNextDef.level} 해금 제작 레시피 (${selUnlocks.length}종)</h4>
          </div>
          <div class="ho3-unlock-row">
            ${selUnlocks
              .map(
                (rec) => `
                <div class="ho3-unlock-chip" title="${escAttr(rec.desc)}">
                  <div class="ho3-unlock-art">${renderRecipeResultArt(rec, data)}</div>
                  <span>${rec.name}</span>
                </div>
              `
              )
              .join("")}
          </div>
        </div>
      `
      : "";

    mainBodyHtml = `
      <div class="ho3-master-detail">
        <aside class="ho3-fac-list" aria-label="하이드아웃 시설 목록">
          ${leftListHtml}
        </aside>

        ${
          selectedFac
            ? `
          <section class="ho3-detail-pane" id="ho3-detail-scroll">
            <div class="ho3-detail-hero">
              <div class="ho3-detail-ico-box">${renderFacilityIconHtml(selectedFac, "xl")}</div>
              <div class="ho3-detail-title-col">
                <div class="ho3-detail-title-row">
                  <h3>${selectedFac.name}</h3>
                  <span class="ho3-detail-lv ${!selNextDef ? "max" : ""}">Lv.${selLv} / 3</span>
                  <span class="ho3-detail-role">${selectedFac.role || "영구 시설 강화"}</span>
                </div>
                <p class="ho3-detail-desc">${selectedFac.desc}</p>
                <div class="ho3-detail-bar"><i style="width:${Math.round((selLv / 3) * 100)}%;"></i></div>
              </div>
            </div>

            ${deltaHtml}

            <div class="ho3-block">
              <div class="ho3-block-head">
                <h4>📜 단계별 강화 로드맵</h4>
                <span class="ho3-block-sub">${selCurDef ? `현재: ${selCurDef.effectText}` : "현재: 미건설 상태"}</span>
              </div>
              <div class="ho3-road-grid">${roadmapHtml}</div>
            </div>

            ${reqTilesHtml}
            ${unlocksHtml}

            <div class="ho3-action-dock">
              ${
                selNextDef
                  ? `
                    <button
                      type="button"
                      class="ho3-build-btn ${selCheck.ok ? "is-ready btn-shine" : ""}"
                      data-upgrade-fac="${selectedFac.id}"
                      ${selCheck.ok ? "" : "disabled"}
                    >
                      ${
                        selCheck.ok
                          ? selLv === 0
                            ? `🔨 ${selectedFac.name} Lv.1 건설하기`
                            : `⚒️ ${selectedFac.name} Lv.${selNextDef.level} 증축하기`
                          : `🔒 ${selCheck.reason}`
                      }
                    </button>
                  `
                  : `<button type="button" class="ho3-build-btn is-max" disabled>✨ 최고 단계(Lv.3) 증축 완료</button>`
              }
            </div>
          </section>
        `
            : ""
        }
      </div>
    `;
  } else if (activeTab === "craft") {
    const allRecipes = data.recipes || [];
    const filtered = allRecipes.filter((rec) => {
      if (activeCraftFilter === "ready") return canCraftRecipe(profile, rec.id, data).ok;
      if (activeCraftFilter === "supply") return rec.resultKind === "supply";
      if (activeCraftFilter === "equipment") return rec.resultKind === "equipment";
      return true;
    });

    mainBodyHtml = `
      <div class="ho3-sub-toolbar">
        <div class="ho3-filter-row">
          <button type="button" class="ho3-filter-btn ${activeCraftFilter === "all" ? "active" : ""}" data-craft-filter="all">전체 (${allRecipes.length})</button>
          <button type="button" class="ho3-filter-btn ${activeCraftFilter === "ready" ? "active" : ""}" data-craft-filter="ready">제작 가능 (${craftReadyCnt})</button>
          <button type="button" class="ho3-filter-btn ${activeCraftFilter === "supply" ? "active" : ""}" data-craft-filter="supply">보급품</button>
          <button type="button" class="ho3-filter-btn ${activeCraftFilter === "equipment" ? "active" : ""}" data-craft-filter="equipment">장비 단조</button>
        </div>
        <span class="muted ho3-sub-tip">제작한 보급품은 벨트 3번/창고로, 장비는 창고로 자동 보관됩니다.</span>
      </div>

      <div class="ho3-scroll-stage">
        ${
          filtered.length === 0
            ? `<div class="ho3-empty-box">조건에 맞는 제작 레시피가 없습니다.</div>`
            : `<div class="ho3-craft-grid">
                ${filtered
                  .map((rec) => {
                    const check = canCraftRecipe(profile, rec.id, data);
                    const fac = data.facilityMap && data.facilityMap[rec.reqFacility];
                    const isSupply = rec.resultKind === "supply";
                    const targetObj = isSupply
                      ? (data.treasureMap && data.treasureMap[rec.resultId])
                      : (data.itemMap && data.itemMap[rec.resultId]);
                    const rarInfo = getRarityInfo(targetObj && targetObj.rarity);
                    return `
                      <div class="ho3-craft-card rarity-tile-${rarInfo.id} ${check.ok ? "is-ready" : ""} ${check.locked ? "is-locked" : ""}">
                        <div class="ho3-craft-head">
                          <div class="ho3-craft-art">${renderRecipeResultArt(rec, data)}</div>
                          <div class="ho3-craft-title-col">
                            <div class="ho3-craft-name-row">
                              <strong class="rarity-${rarInfo.id}">${rec.name}</strong>
                              <span class="ho3-req-pill">${fac ? renderFacilityIconHtml(fac, "sm") : ""} Lv.${rec.reqLevel}</span>
                            </div>
                            <span class="ho3-craft-desc">${isSupply ? "벨트 3번 또는 창고 즉시 지급" : rec.desc}</span>
                          </div>
                        </div>
                        <div class="ho3-craft-foot">
                          <div class="ho3-cost-row">${renderCostPillsWithPng(profile, rec.gold, rec.materials, data)}</div>
                          <button
                            type="button"
                            class="ho3-craft-btn ${check.ok ? "is-ready btn-shine" : ""}"
                            data-craft-id="${rec.id}"
                            ${check.ok ? "" : "disabled"}
                          >
                            ${check.ok ? "🔨 제작하기" : check.reason}
                          </button>
                        </div>
                      </div>
                    `;
                  })
                  .join("")}
              </div>`
        }
      </div>
    `;
  } else {
    mainBodyHtml = `
      <div class="ho3-scroll-stage">
        <div class="ho3-mat-grid">
          ${(data.materials || [])
            .map((m) => {
              const cnt = (profile.materials && profile.materials[m.id]) || 0;
              const rar = getRarityInfo(m.rarity);
              const usedIn = facilities
                .filter((fac) => (fac.levels || []).some((lv) => lv.materials && lv.materials[m.id]))
                .map((fac) => `${fac.icon} ${fac.name}`);
              return `
                <div class="ho3-mat-card rarity-tile-${rar.id}">
                  <div class="ho3-mat-card-top">
                    <div class="ho3-mat-big-art">${renderMatPng(m.id, m.icon, m.name, "is-xl")}</div>
                    <div class="ho3-mat-card-meta">
                      <div class="ho3-mat-title-line">
                        <strong class="rarity-${rar.id}">${m.name}</strong>
                        <span class="rarity-pill rarity-${rar.id}">${rar.label}</span>
                      </div>
                      <div class="ho3-mat-subline">
                        <span>${m.safeAllowed ? "🔒 안전함 가능" : "🎒 가방 전용"}</span>
                        <span class="ho3-mat-price">${renderGoldPng("is-xs")} ${m.value}G</span>
                      </div>
                    </div>
                    <strong class="ho3-mat-big-qty ${cnt > 0 ? "has" : ""}">×${cnt}</strong>
                  </div>

                  <p class="ho3-mat-card-desc">${m.desc}</p>

                  ${
                    usedIn.length > 0
                      ? `<div class="ho3-mat-usage">${usedIn.map((u) => `<span>${u}</span>`).join("")}</div>`
                      : ""
                  }

                  <div class="ho3-mat-sell-row">
                    <button type="button" class="ho3-sell-btn" data-sell-mat="${m.id}" data-sell-qty="1" ${cnt >= 1 ? "" : "disabled"}>
                      1개 판매 (+${m.value}G)
                    </button>
                    <button type="button" class="ho3-sell-btn" data-sell-mat="${m.id}" data-sell-qty="5" ${cnt >= 5 ? "" : "disabled"}>
                      5개 판매 (+${(m.value * 5).toLocaleString()}G)
                    </button>
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `;
  }

  root.innerHTML = `
    <div class="ho3-shell ${animateEnter ? "fx-enter" : ""}">
      <header class="ho3-topbar">
        <div class="ho3-title-group">
          <h2>🏰 하이드아웃</h2>
          <span class="ho3-total-badge">총 증축 Lv.${totalLv}/${maxTotalLv}</span>
          <span class="ho3-gold-badge">${renderGoldPng("is-xs")} <strong>${(profile.gold || 0).toLocaleString()}G</strong></span>
        </div>

        <nav class="ho3-tabs" role="tablist">
          <button type="button" class="ho3-tab ${activeTab === "facilities" ? "active" : ""}" data-ho-tab="facilities">
            🏗️ 시설 건설/증축${upgradeableCnt > 0 ? ` <em class="ho3-dot">${upgradeableCnt}</em>` : ""}
          </button>
          <button type="button" class="ho3-tab ${activeTab === "craft" ? "active" : ""}" data-ho-tab="craft">
            🛠️ 제작대${craftReadyCnt > 0 ? ` <em class="ho3-dot is-craft">${craftReadyCnt}</em>` : ""}
          </button>
          <button type="button" class="ho3-tab ${activeTab === "materials" ? "active" : ""}" data-ho-tab="materials">
            ⛏️ 재료 창고
          </button>
        </nav>

        <button type="button" id="btn-back-hub" class="btn-primary ho3-back-btn">← 로비</button>
      </header>

      <div class="ho3-info-strip">
        <div class="ho3-mat-pills" title="클릭하여 재료 창고 열기">
          ${(data.materials || [])
            .map((m) => {
              const cnt = (profile.materials && profile.materials[m.id]) || 0;
              return `<button type="button" class="ho3-mat-chip ${cnt > 0 ? "has" : ""}" data-ho-tab="materials" title="${escAttr(m.name)}: ${cnt}개 보유 (클릭해 판매)">${renderMatPng(m.id, m.icon, m.name, "is-sm")}<strong>${cnt}</strong></button>`;
            })
            .join("")}
        </div>
        <div class="ho3-buff-inline">
          <span class="ho3-buff-lbl">✨</span>
          ${activeBuffChips.map((b) => `<span class="ho3-buff-mini">${b}</span>`).join("")}
        </div>
      </div>

      <div class="ho3-main-stage">
        ${mainBodyHtml}
      </div>
    </div>
  `;

  // Restore detail scroll lightly when re-rendering after upgrade
  if (activeTab === "facilities" && pendingDetailScroll > 0) {
    const dp = root.querySelector("#ho3-detail-scroll");
    if (dp) dp.scrollTop = pendingDetailScroll;
    pendingDetailScroll = 0;
  }

  root.querySelector("#btn-back-hub").addEventListener("click", onBack);

  root.querySelectorAll("[data-ho-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.hoTab;
      if (next === activeTab) return;
      pendingDetailScroll = 0;
      soundFx.playClick();
      onSelectTab(next);
    });
  });

  root.querySelectorAll("[data-select-fac]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextId = btn.dataset.selectFac;
      if (!nextId || nextId === selectedFacilityId) return;
      selectedFacilityId = nextId;
      pendingDetailScroll = 0;
      soundFx.playClick();
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-craft-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.craftFilter;
      if (!next || next === activeCraftFilter) return;
      activeCraftFilter = next;
      soundFx.playClick();
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-upgrade-fac]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const fid = btn.dataset.upgradeFac;
      const dp = root.querySelector("#ho3-detail-scroll");
      pendingDetailScroll = dp ? dp.scrollTop : 0;
      if (upgradeFacility(profile, fid, data)) {
        soundFx.playForge();
        saveProfile(profile);
        onProfileChange();
      }
    });
  });

  root.querySelectorAll("[data-craft-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (craftRecipe(profile, btn.dataset.craftId, data)) {
        const rec = data.recipes && data.recipes.find((r) => r.id === btn.dataset.craftId);
        if (rec && rec.resultKind === "supply" && profile.supplies && (profile.supplies[rec.resultId] || 0) > 0) {
          if (!profile.belt) profile.belt = { belt_potion: null, belt_oil: null };
          const bKey = rec.resultId === "loot_torch_oil" ? "belt_oil" : "belt_potion";
          const curB = profile.belt[bKey];
          if (!curB) {
            profile.belt[bKey] = { id: rec.resultId, qty: 1 };
            profile.supplies[rec.resultId] = Math.max(0, profile.supplies[rec.resultId] - 1);
          } else if (curB.id === rec.resultId && curB.qty < 3) {
            profile.belt[bKey] = { id: rec.resultId, qty: curB.qty + 1 };
            profile.supplies[rec.resultId] = Math.max(0, profile.supplies[rec.resultId] - 1);
          } else {
            pushItemToFirstAvailableStash(profile, { kind: "treasure", id: rec.resultId, rarity: "common", qty: 1 }, data);
            profile.supplies[rec.resultId] = Math.max(0, profile.supplies[rec.resultId] - 1);
          }
          saveProfile(profile);
        }
        soundFx.playForge();
        saveProfile(profile);
        onProfileChange();
      }
    });
  });

  root.querySelectorAll("[data-sell-mat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const qty = Math.max(1, Number(btn.dataset.sellQty) || 1);
      const earned = sellMaterial(profile, btn.dataset.sellMat, qty, data);
      if (earned > 0) {
        soundFx.playCoin();
        saveProfile(profile);
        onProfileChange();
      }
    });
  });
}
