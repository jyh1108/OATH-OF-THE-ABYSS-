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

function renderCostPills(profile, goldCost, reqMaterials, data) {
  const goldOk = profile.gold >= goldCost;
  const pills = [
    `<span class="ho-cost-pill ${goldOk ? "ok" : "lack"}">💰 ${goldCost}G</span>`
  ];
  Object.entries(reqMaterials || {}).forEach(([mid, need]) => {
    const mat = data.materialMap[mid];
    if (!mat) return;
    const owned = (profile.materials && profile.materials[mid]) || 0;
    const ok = owned >= need;
    pills.push(
      `<span class="ho-cost-pill ${ok ? "ok" : "lack"}" title="${mat.name}">
        ${mat.icon} ${mat.name.split(" ")[0]} ${owned}/${need}
      </span>`
    );
  });
  return pills.join("");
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
  const totalLv = getTotalHideoutLevel(profile);
  const maxTotalLv = data.facilities.length * 3;
  const bonuses = getHideoutBonuses(profile, data);

  const activeBuffChips = [];
  if (bonuses.bonusHp > 0) activeBuffChips.push(`❤️ 최대 체력 +${bonuses.bonusHp}`);
  if (bonuses.bonusAttackDamage > 0) activeBuffChips.push(`⚔️ 공격 피해 +${bonuses.bonusAttackDamage}`);
  if (bonuses.startCombatBlock > 0) activeBuffChips.push(`🛡️ 전투 시작 방어도 +${bonuses.startCombatBlock}`);
  if (bonuses.campfireHealBonus > 0) activeBuffChips.push(`🔥 모닥불 회복 +${bonuses.campfireHealBonus}`);
  if (bonuses.victoryTorchGain > 0) activeBuffChips.push(`🕯️ 승리 시 횃불 +${bonuses.victoryTorchGain}%`);
  if (bonuses.freePotions > 0) activeBuffChips.push(`🧪 출정 무료 물약 ×${bonuses.freePotions}`);
  if (bonuses.freeTorchOils > 0) activeBuffChips.push(`🔥 출정 무료 기름 ×${bonuses.freeTorchOils}`);
  if (bonuses.consumableBonusRate > 1) activeBuffChips.push(`✨ 소모품 효율 +30%`);
  if (bonuses.bonusWeight > 0) activeBuffChips.push(`📦 허용 무게 +${bonuses.bonusWeight}`);
  if (bonuses.goldBonusRate > 0) activeBuffChips.push(`💰 보물 정산 +${Math.round(bonuses.goldBonusRate * 100)}%`);
  if (bonuses.firstTurnBonusDraw > 0) activeBuffChips.push(`🃏 1턴 드로우 +${bonuses.firstTurnBonusDraw}`);
  if (bonuses.altarHealBonus > 0) activeBuffChips.push(`🔮 제단 회복 +${bonuses.altarHealBonus}`);
  if (bonuses.firstTurnBonusEnergy > 0) activeBuffChips.push(`⚡ 1턴 행동력 +${bonuses.firstTurnBonusEnergy}`);
  activeBuffChips.push(`🔒 안전함 ${bonuses.safeCols || 1}×${bonuses.safeRows || 1} (${(bonuses.safeCols || 1) * (bonuses.safeRows || 1)}칸)`);

  const suppliesCountPot = profile.supplies.loot_potion || 0;
  const suppliesCountOil = profile.supplies.loot_torch_oil || 0;

  let mainSectionHtml = "";
  if (hideoutTab === "craft") {
    mainSectionHtml = `
      <section class="panel">
        <div class="ho-section-head">
          <div>
            <h3>🛠️ 은신처 제작대 (보급품 & 장비 제작)</h3>
            <span class="muted">
              출정 보급함 대기 중: 🧪 물약 <strong>${suppliesCountPot}</strong>개 · 🔥 횃불 기름 <strong>${suppliesCountOil}</strong>개 (다음 던전 출정 시 가방에 자동 적재)
            </span>
          </div>
        </div>

        <div class="ho-craft-grid">
          ${data.recipes
            .map((rec) => {
              const check = canCraftRecipe(profile, rec.id, data);
              const fac = data.facilityMap[rec.reqFacility];
              const isSupply = rec.resultKind === "supply";
              return `
                <div class="ho-craft-card ${check.ok ? "ready" : ""} ${check.locked ? "locked" : ""}">
                  <div>
                    <div class="ho-card-top">
                      <strong>${rec.icon} ${rec.name}</strong>
                      <span class="badge">${isSupply ? "출정 보급" : "장비 제작"}</span>
                    </div>
                    <p class="muted" style="margin-top:4px;font-size:0.76rem;">${rec.desc}</p>
                    <div class="ho-req-tag">요구 시설: ${fac ? fac.icon + " " + fac.name : ""} Lv.${rec.reqLevel}</div>
                  </div>
                  <div>
                    <div class="ho-cost-row">${renderCostPills(profile, rec.gold, rec.materials, data)}</div>
                    <button
                      class="btn-primary ho-action-btn"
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
        </div>
      </section>
    `;
  } else {
    mainSectionHtml = `
      <div class="ho-facility-grid">
        ${data.facilities
          .map((fac) => {
            const curLv = profile.hideout[fac.id] || 0;
            const check = canUpgradeFacility(profile, fac.id, data);
            const curDef = curLv > 0 ? fac.levels.find((l) => l.level === curLv) : null;
            const nextDef = fac.levels.find((l) => l.level === curLv + 1);

            return `
              <section class="panel ho-facility-card ${check.ok ? "upgradeable" : ""} ${!nextDef ? "maxed" : ""}">
                <div>
                  <div class="ho-card-top">
                    <div class="ho-fac-title">
                      <span class="ho-fac-icon">${fac.icon}</span>
                      <div>
                        <h3>${fac.name}</h3>
                        <span class="muted" style="font-size:0.72rem;">${fac.role}</span>
                      </div>
                    </div>
                    <span class="ho-lv-badge ${!nextDef ? "max" : ""}">Lv.${curLv} / 3</span>
                  </div>

                  <div class="ho-lv-pips">
                    ${[1, 2, 3]
                      .map((n) => `<span class="ho-pip ${curLv >= n ? "filled" : ""}"></span>`)
                      .join("")}
                  </div>

                  <p class="muted" style="font-size:0.76rem;margin-top:6px;">${fac.desc}</p>

                  <div class="ho-effect-box">
                    <div class="ho-effect-line">
                      <span class="badge">현재</span>
                      <span>${curDef ? curDef.effectText : "미건설 (증축 시 영구 효과 개방)"}</span>
                    </div>
                    ${
                      nextDef
                        ? `
                        <div class="ho-effect-line next">
                          <span class="badge" style="color:var(--accent-torch);border-color:var(--accent-torch);">다음 Lv.${nextDef.level}</span>
                          <strong>${nextDef.effectText}</strong>
                        </div>
                      `
                        : ""
                    }
                  </div>
                </div>

                <div class="ho-upgrade-footer">
                  ${
                    nextDef
                      ? `
                      <div class="ho-cost-row">${renderCostPills(profile, nextDef.gold, nextDef.materials, data)}</div>
                      <button
                        class="btn-primary ho-action-btn ${check.ok ? "btn-shine" : ""}"
                        data-upgrade-fac="${fac.id}"
                        ${check.ok ? "" : "disabled"}
                      >
                        ${check.ok ? `🔨 Lv.${nextDef.level} 증축하기` : check.reason}
                      </button>
                    `
                      : `<button class="ho-action-btn" disabled>✨ 최고 단계 증축 완료</button>`
                  }
                </div>
              </section>
            `;
          })
          .join("")}
      </div>
    `;
  }

  root.innerHTML = `
    <div class="lobby-sub-shell ${animateEnter ? "fx-enter" : ""}">
      <div class="sub-topbar">
        <div>
          <h2>🏰 ${profile.name}의 하이드아웃 <span class="badge">총 증축 Lv.${totalLv}/${maxTotalLv}</span></h2>
          <span class="muted">던전 잔해(⛏️)와 전투에서 재료를 파밍해 탈출하면 시설을 영구 강화할 수 있습니다.</span>
        </div>
        <div class="ho-topbar-actions">
          <button class="ho-tab-btn ${hideoutTab === "facilities" ? "selected" : ""}" data-ho-tab="facilities">🏗️ 시설 증축</button>
          <button class="ho-tab-btn ${hideoutTab === "craft" ? "selected" : ""}" data-ho-tab="craft">🛠️ 제작대</button>
          <button id="btn-back-hub" class="btn-primary">← 로비로</button>
        </div>
      </div>

      <!-- 보유 재료 창고 스트립 -->
      <section class="panel ho-mat-bar">
        <div class="ho-section-head" style="margin-bottom:8px;">
          <strong style="color:var(--accent-torch);font-size:0.86rem;">⛏️ 보유 재료 창고 (골드: ${profile.gold}G)</strong>
          <span class="muted" style="font-size:0.74rem;">파란 포털 탈출 시 전량 보관 · 사망 시 2×2 안전 보관함 재료만 보존</span>
        </div>
        <div class="ho-mat-grid">
          ${data.materials
            .map((m) => {
              const cnt = (profile.materials && profile.materials[m.id]) || 0;
              return `
                <div class="ho-mat-slot" title="${m.desc}">
                  <div class="ho-mat-top">
                    <span class="ho-mat-icon">${m.icon}</span>
                    <div class="ho-mat-info">
                      <div class="ho-mat-name rarity-${m.rarity}">${m.name}</div>
                      <div class="muted" style="font-size:0.68rem;">${m.safeAllowed ? "🔒 안전함 가능" : "가방 전용"} · ${m.value}G</div>
                    </div>
                    <strong class="ho-mat-qty">×${cnt}</strong>
                  </div>
                  ${
                    cnt > 0
                      ? `<button class="ho-sell-btn" data-sell-mat="${m.id}">1개 판매 (+${m.value}G)</button>`
                      : `<button class="ho-sell-btn" disabled>던전 채집 필요</button>`
                  }
                </div>
              `;
            })
            .join("")}
        </div>
      </section>

      <!-- 적용 중인 영구 하이드아웃 효과 -->
      <section class="panel ho-buff-strip">
        <span class="ho-buff-title">✨ 영구 적용 중:</span>
        <div class="ho-buff-chips">
          ${
            activeBuffChips.length > 0
              ? activeBuffChips.map((b) => `<span class="badge ho-buff-chip">${b}</span>`).join("")
              : '<span class="muted" style="font-size:0.78rem;">아직 증축된 시설이 없습니다. 던전에서 재료를 모아 첫 시설을 지어보세요!</span>'
          }
        </div>
      </section>

      ${mainSectionHtml}
    </div>
  `;

  root.querySelector("#btn-back-hub").addEventListener("click", onBack);

  root.querySelectorAll("[data-ho-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      onSelectTab(btn.dataset.hoTab);
    });
  });

  root.querySelectorAll("[data-upgrade-fac]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (upgradeFacility(profile, btn.dataset.upgradeFac, data)) {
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
      const earned = sellMaterial(profile, btn.dataset.sellMat, 1, data);
      if (earned > 0) {
        soundFx.playCoin();
        saveProfile(profile);
        onProfileChange();
      }
    });
  });
}
