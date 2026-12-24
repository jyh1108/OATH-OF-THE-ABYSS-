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

function renderCompactCostPills(profile, goldCost, reqMaterials, data) {
  const goldOk = (profile.gold || 0) >= goldCost;
  const pills = [
    `<span class="ho2-cost ${goldOk ? "ok" : "lack"}" title="필요 골드 ${goldCost.toLocaleString()}G">💰${goldCost.toLocaleString()}G</span>`
  ];
  Object.entries(reqMaterials || {}).forEach(([mid, need]) => {
    const mat = data.materialMap[mid];
    if (!mat) return;
    const owned = (profile.materials && profile.materials[mid]) || 0;
    const ok = owned >= need;
    pills.push(
      `<span class="ho2-cost ${ok ? "ok" : "lack"}" title="${mat.name} (${owned}/${need})">${mat.icon}${owned}/${need}</span>`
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
  // v1.17 1화면(노스크롤) 한눈에 대시보드 고정
  root.classList.add("hub-fit");

  const activeTab = ["facilities", "craft", "materials"].includes(hideoutTab) ? hideoutTab : "facilities";
  const totalLv = getTotalHideoutLevel(profile);
  const maxTotalLv = data.facilities.length * 3;
  const bonuses = getHideoutBonuses(profile, data);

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

  const upgradeableCnt = data.facilities.filter((f) => canUpgradeFacility(profile, f.id, data).ok).length;

  let mainBodyHtml = "";
  if (activeTab === "facilities") {
    mainBodyHtml = `
      <div class="ho2-fac-grid">
        ${data.facilities
          .map((fac) => {
            const curLv = profile.hideout[fac.id] || 0;
            const check = canUpgradeFacility(profile, fac.id, data);
            const curDef = curLv > 0 ? fac.levels.find((l) => l.level === curLv) : null;
            const nextDef = fac.levels.find((l) => l.level === curLv + 1);

            return `
              <section
                class="ho2-fac-card ${check.ok ? "is-ready" : ""} ${!nextDef ? "is-maxed" : ""}"
                title="${fac.name} — ${fac.desc}"
              >
                <div class="ho2-fac-head">
                  <div class="ho2-fac-id">
                    <span class="ho2-fac-ico">${fac.icon}</span>
                    <div class="ho2-fac-names">
                      <strong>${fac.name}</strong>
                      <span class="ho2-fac-role">${fac.role || "영구 시설 강화"}</span>
                    </div>
                  </div>
                  <div class="ho2-lv-wrap">
                    <div class="ho2-pips">
                      ${[1, 2, 3].map((n) => `<i class="ho2-pip ${curLv >= n ? "filled" : ""}"></i>`).join("")}
                    </div>
                    <span class="ho2-lv-num ${!nextDef ? "max" : ""}">Lv.${curLv}/3</span>
                  </div>
                </div>

                <div class="ho2-eff-box">
                  <div class="ho2-eff-row cur">
                    <span class="ho2-tag">현재</span>
                    <span class="ho2-eff-txt">${curDef ? curDef.effectText : "미건설"}</span>
                  </div>
                  ${
                    nextDef
                      ? `<div class="ho2-eff-row next">
                          <span class="ho2-tag next">Lv.${nextDef.level}</span>
                          <strong class="ho2-eff-txt">${nextDef.effectText}</strong>
                        </div>`
                      : `<div class="ho2-eff-row max">
                          <span class="ho2-tag max">MAX</span>
                          <strong class="ho2-eff-txt">최고 단계 증축 완료</strong>
                        </div>`
                  }
                </div>

                <div class="ho2-fac-foot">
                  ${
                    nextDef
                      ? `
                        <div class="ho2-cost-line">${renderCompactCostPills(profile, nextDef.gold, nextDef.materials, data)}</div>
                        <button
                          type="button"
                          class="ho2-act-btn ${check.ok ? "is-ready btn-shine" : ""}"
                          data-upgrade-fac="${fac.id}"
                          ${check.ok ? "" : "disabled"}
                        >
                          ${check.ok ? `🔨 Lv.${nextDef.level} 증축` : check.reason}
                        </button>
                      `
                      : `<button type="button" class="ho2-act-btn is-max" disabled>✨ 완료</button>`
                  }
                </div>
              </section>
            `;
          })
          .join("")}
      </div>
    `;
  } else if (activeTab === "craft") {
    mainBodyHtml = `
      <div class="ho2-scroll-stage">
        <div class="ho2-craft-grid">
          ${data.recipes
            .map((rec) => {
              const check = canCraftRecipe(profile, rec.id, data);
              const fac = data.facilityMap[rec.reqFacility];
              const isSupply = rec.resultKind === "supply";
              return `
                <div class="ho2-craft-card ${check.ok ? "is-ready" : ""} ${check.locked ? "is-locked" : ""}" title="${rec.desc}">
                  <div class="ho2-craft-top">
                    <strong>${rec.icon} ${rec.name}</strong>
                    <span class="ho2-req-pill">${fac ? fac.icon : ""} Lv.${rec.reqLevel}</span>
                  </div>
                  <p class="ho2-craft-desc">${isSupply ? "벨트 3번/창고 즉시 지급" : rec.desc}</p>
                  <div class="ho2-craft-foot">
                    <div class="ho2-cost-line">${renderCompactCostPills(profile, rec.gold, rec.materials, data)}</div>
                    <button
                      type="button"
                      class="ho2-act-btn ${check.ok ? "is-ready" : ""}"
                      data-craft-id="${rec.id}"
                      ${check.ok ? "" : "disabled"}
                    >
                      ${check.ok ? "🔨 제작" : check.reason}
                    </button>
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `;
  } else {
    mainBodyHtml = `
      <div class="ho2-scroll-stage">
        <div class="ho2-mat-sell-grid">
          ${data.materials
            .map((m) => {
              const cnt = (profile.materials && profile.materials[m.id]) || 0;
              return `
                <div class="ho2-mat-card rarity-box-${m.rarity}">
                  <div class="ho2-mat-card-top">
                    <span class="ho2-mat-big-ico">${m.icon}</span>
                    <div class="ho2-mat-card-meta">
                      <strong class="rarity-${m.rarity}">${m.name}</strong>
                      <span class="muted">${m.safeAllowed ? "🔒 안전함 가능" : "🎒 가방 전용"} · 개당 ${m.value}G</span>
                    </div>
                    <strong class="ho2-mat-big-qty">×${cnt}</strong>
                  </div>
                  <p class="ho2-mat-card-desc">${m.desc}</p>
                  <div class="ho2-mat-sell-row">
                    <button type="button" class="ho2-sell-btn" data-sell-mat="${m.id}" data-sell-qty="1" ${cnt >= 1 ? "" : "disabled"}>
                      1개 판매 (+${m.value}G)
                    </button>
                    <button type="button" class="ho2-sell-btn" data-sell-mat="${m.id}" data-sell-qty="5" ${cnt >= 5 ? "" : "disabled"}>
                      5개 (+${(m.value * 5).toLocaleString()}G)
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
    <div class="ho2-shell ${animateEnter ? "fx-enter" : ""}">
      <header class="ho2-topbar">
        <div class="ho2-title-group">
          <h2>🏰 하이드아웃</h2>
          <span class="ho2-total-badge">Lv.${totalLv}/${maxTotalLv}</span>
          <span class="ho2-gold-badge">💰 ${(profile.gold || 0).toLocaleString()}G</span>
        </div>

        <nav class="ho2-tabs" role="tablist">
          <button type="button" class="ho2-tab ${activeTab === "facilities" ? "active" : ""}" data-ho-tab="facilities">
            🏗️ 시설 증축${upgradeableCnt > 0 ? ` <em class="ho2-dot">${upgradeableCnt}</em>` : ""}
          </button>
          <button type="button" class="ho2-tab ${activeTab === "craft" ? "active" : ""}" data-ho-tab="craft">
            🛠️ 제작대
          </button>
          <button type="button" class="ho2-tab ${activeTab === "materials" ? "active" : ""}" data-ho-tab="materials">
            ⛏️ 재료 창고
          </button>
        </nav>

        <button type="button" id="btn-back-hub" class="btn-primary ho2-back-btn">← 로비</button>
      </header>

      <div class="ho2-info-strip">
        <div class="ho2-mat-pills" title="클릭하여 재료 창고 열기">
          ${data.materials
            .map((m) => {
              const cnt = (profile.materials && profile.materials[m.id]) || 0;
              return `<button type="button" class="ho2-mat-chip ${cnt > 0 ? "has" : ""}" data-ho-tab="materials" title="${m.name}: ${cnt}개 보유 (클릭해 판매)"><span>${m.icon}</span><strong>${cnt}</strong></button>`;
            })
            .join("")}
        </div>
        <div class="ho2-buff-inline">
          <span class="ho2-buff-lbl">✨</span>
          ${activeBuffChips.map((b) => `<span class="ho2-buff-mini">${b}</span>`).join("")}
        </div>
      </div>

      <div class="ho2-main-stage">
        ${mainBodyHtml}
      </div>
    </div>
  `;

  root.querySelector("#btn-back-hub").addEventListener("click", onBack);

  root.querySelectorAll("[data-ho-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.hoTab;
      if (next === activeTab) return;
      soundFx.playClick();
      onSelectTab(next);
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
