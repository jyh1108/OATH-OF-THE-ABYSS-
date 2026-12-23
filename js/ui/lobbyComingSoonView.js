import { saveProfile, getClassSignatureCards, resolveCharacterSignatureCardId } from "../state.js";
import { renderCardArtSvg, renderCardRarityGemSvg } from "./combatArt.js";
import { soundFx } from "../soundFx.js";
import {
  MAX_CHAR_LEVEL,
  KEYSTONE_LEVELS,
  getXpForNextLevel,
  getTotalPerkPointsForLevel,
  getClassPerkTree,
  ensurePerkTreeFields,
  getSpentPerkPoints,
  getAvailablePerkPoints,
  canInvestPerkNode,
  investPerkNode,
  refundPerkNode,
  resetClassPerkPoints,
  selectKeystonePerk,
  calcPerkTreeBonuses,
  setCharacterLevelForTest
} from "../engine/perkTree.js";

let activeBuildSubTab = "all"; // "all" | "signature" | "tree" | "keystones"
let pendingRestoreScrollTop = null;

const PERK_BONUS_META = [
  ["bonusHp", "❤️", "최대 체력", "+"],
  ["bonusWeight", "📦", "허용 무게", "+"],
  ["bonusSwift", "⚡", "신속", "+"],
  ["startCombatBlock", "🛡️", "전투 시작 방어", "+"],
  ["blockCardBonus", "🛡️", "방어 카드", "+"],
  ["retainBlockCap", "🏰", "방어도 이월", "+"],
  ["wallCrashBonus", "🧱", "벽 충돌 피해", "+"],
  ["heavyAttackBonus", "⚔️", "2코+ 강공격", "+"],
  ["startCombatThorns", "🌵", "전투 시작 가시", "+"],
  ["victoryHeal", "💚", "승리 회복", "+"],
  ["goldBonusPct", "💰", "골드 보상", "+", "%"],
  ["ambushBonusDamage", "🗡️", "기습/은신 피해", "+"],
  ["startCombatPoison", "☠️", "시작 중독", "+"],
  ["poisonBonusDamage", "☠️", "중독 대상 피해", "+"],
  ["fleeBonusPct", "🏃", "도망 확률", "+", "%"],
  ["moveBlockBonus", "💨", "이동 시 방어", "+"],
  ["victoryTorchGain", "🔥", "승리 횃불", "+", "%"],
  ["healCardBonus", "✨", "치유 카드", "+"],
  ["torchSavePct", "🕯️", "횃불 소모", "-", "%"],
  ["startCombatBurn", "🔥", "시작 화상", "+"],
  ["magicDamageBonus", "🔮", "마법 피해", "+"],
  ["smiteExtraDamage", "☀️", "강타 추가 피해", "+"],
  ["burnBonusDamage", "🔥", "화상 대상 피해", "+"],
  ["rangedBonusDamage", "🏹", "원거리 피해", "+"],
  ["markBonusDamage", "🎯", "표식 대상 피해", "+"],
  ["siegeLoadBonusDamage", "💥", "공성 장전 피해", "+"],
  ["startCombatRage", "💢", "전투 시작 광폭", "+"],
  ["startCombatBleed", "🩸", "시작 출혈", "+"],
  ["lifestealBonusPct", "🩸", "흡혈 효율", "+", "%"],
  ["bleedBonusDamage", "🩸", "출혈 대상 피해", "+"],
  ["selfHarmBlockBonus", "🛡️", "자해 시 방어", "+"],
  ["startCombatRunes", "🔮", "시작 룬 충전", "+"],
  ["runeSpendDmgPct", "⚡", "룬 소모 증폭", "+", "%"],
  ["runeSpendBlock", "🛡️", "룬 소모 방어", "+"]
];

function buildActivePerkSummaryChips(bonuses) {
  if (!bonuses) return [];
  const chips = [];
  for (const [key, ico, label, sign, unit = ""] of PERK_BONUS_META) {
    const val = Number(bonuses[key]) || 0;
    if (val > 0) {
      chips.push({ ico, label, text: `${sign}${val}${unit}` });
    }
  }
  return chips;
}

export function renderLobbySubComingSoon({ root, tab, profile, data, animateEnter = false, onBack, onProfileChange }) {
  if (tab === "pvp") {
    root.innerHTML = `
      <div class="lobby-sub-shell ${animateEnter ? "fx-enter" : ""}">
        <div class="sub-topbar">
          <h2>🛡️ PvP 아레나 · 심연 결투 <span class="pill-soon">준비중</span></h2>
          <button id="btn-back-hub" class="btn-primary">← 로비로 돌아가기</button>
        </div>

        <section class="panel">
          <div class="coming-soon-banner">
            <div>
              <strong style="font-size:1rem;">⚔️ PvP 모드는 현재 준비 중입니다 (Phase 4~5 로드맵)</strong>
              <p class="muted" style="margin-top:4px;">
                PvE 던전 루프와 밸런스 완성 후, 온라인 서버를 연동해 단계적으로 오픈됩니다.
              </p>
            </div>
            <span class="pill-soon">COMING SOON</span>
          </div>

          <div class="quest-card-list" style="margin-top:14px;">
            <div class="quest-card">
              <strong>1단계 · 비동기 고스트 매칭</strong>
              <p class="muted">같은 층·비슷한 장비 점수의 실제 유저 덱 스냅샷과 라이벌 조우 전투를 벌입니다.</p>
              <span class="badge">Phase 4 예정</span>
            </div>
            <div class="quest-card">
              <strong>2단계 · 실시간 4인 던전 PvP</strong>
              <p class="muted">4명이 5×5 던전 모서리에서 동시 파밍 후, 같은 방에서 조우 시 1:1 턴제 카드 결투를 진행합니다.</p>
              <span class="badge">Phase 5 예정</span>
            </div>
            <div class="quest-card">
              <strong>약탈 및 시즌 랭킹</strong>
              <p class="muted">승리 시 상대 전리품을 약탈하고, 시즌별 칭호와 은신처 꾸미기 보상을 획득합니다.</p>
              <span class="badge">Phase 5 예정</span>
            </div>
          </div>
        </section>
      </div>
    `;
    root.querySelector("#btn-back-hub").addEventListener("click", onBack);
    return;
  }

  if (tab === "market") {
    root.innerHTML = `
      <div class="lobby-sub-shell ${animateEnter ? "fx-enter" : ""}">
        <div class="sub-topbar">
          <h2>🏛️ 심연 거래소 (경매장) <span class="pill-soon">준비중</span></h2>
          <button id="btn-back-hub" class="btn-primary">← 로비로 돌아가기</button>
        </div>

        <section class="panel">
          <div class="coming-soon-banner">
            <div>
              <strong style="font-size:1rem;">⚖️ 유저 간 장비·보물 경매장은 준비 중입니다</strong>
              <p class="muted" style="margin-top:4px;">
                해킹·복사 방지를 위해 서버 DB 창고 검증과 함께 오픈됩니다. (거래 수수료 5% 예정)
              </p>
            </div>
            <span class="pill-soon">Phase 4 예정</span>
          </div>

          <table class="mock-table">
            <thead>
              <tr>
                <th>물품명 (예시 매물)</th>
                <th>등급</th>
                <th>판매자</th>
                <th>즉시 구매가</th>
                <th>상태</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>🛡️ 강철 미늘창</td>
                <td class="rarity-rare">희귀</td>
                <td class="muted">abyss_warden</td>
                <td style="color:var(--accent-torch);">140G</td>
                <td><button disabled style="padding:4px 8px;font-size:0.74rem;">준비중</button></td>
              </tr>
              <tr>
                <td>🗡️ 밤송곳니 독단검</td>
                <td class="rarity-rare">희귀</td>
                <td class="muted">night_raider</td>
                <td style="color:var(--accent-torch);">135G</td>
                <td><button disabled style="padding:4px 8px;font-size:0.74rem;">준비중</button></td>
              </tr>
              <tr>
                <td>💎 핏빛 루비 ×3</td>
                <td class="rarity-uncommon">고급</td>
                <td class="muted">crypt_delver</td>
                <td style="color:var(--accent-torch);">155G</td>
                <td><button disabled style="padding:4px 8px;font-size:0.74rem;">준비중</button></td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    `;
    root.querySelector("#btn-back-hub").addEventListener("click", onBack);
    return;
  }

  // tab === "skills" (v1.14 고퀄리티 빌드 성소 — 고딕 고유 카드 갤러리 · 시각화된 퍽 트리 · 핵심 퍽 엠블럼)
  ensurePerkTreeFields(profile, data);
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const accent = curClass.themeColor || "#e3963e";
  const activeSigId = resolveCharacterSignatureCardId(profile, data);
  profile.selectedSignatureCard = activeSigId;
  const classSigCards = getClassSignatureCards(curClass.id, data);
  const activeSigCard = classSigCards.find((c) => c.id === activeSigId) || classSigCards[0] || null;
  const classTree = getClassPerkTree(curClass.id, data);
  const lv = profile.level || 1;
  const needXp = getXpForNextLevel(lv);
  const xpPct = lv >= MAX_CHAR_LEVEL ? 100 : Math.min(100, Math.round(((profile.xp || 0) / Math.max(1, needXp)) * 100));
  const totalPts = getTotalPerkPointsForLevel(lv);
  const spentPts = getSpentPerkPoints(profile, data);
  const availPts = getAvailablePerkPoints(profile, data);
  const bonuses = calcPerkTreeBonuses(profile, data);
  const summaryChips = buildActivePerkSummaryChips(bonuses);

  const equippedKsCount = KEYSTONE_LEVELS.filter(
    (reqLv) => lv >= reqLv && Boolean(profile.selectedKeystones && profile.selectedKeystones[String(reqLv)])
  ).length;
  const unpickedKsCount = KEYSTONE_LEVELS.filter(
    (reqLv) => lv >= reqLv && !(profile.selectedKeystones && profile.selectedKeystones[String(reqLv)])
  ).length;

  const rerenderKeepScroll = () => {
    pendingRestoreScrollTop = root.scrollTop || window.scrollY || 0;
    onProfileChange();
  };

  // 1) 고유 카드 갤러리 (정통 고딕 수집 카드 5종 중 택 1)
  const sigSectionHtml = `
    <div class="build-section-block sig-sanctum-block">
      <div class="build-section-head">
        <div class="build-sec-title-group">
          <span class="build-sec-emblem">✦</span>
          <div>
            <h3>${curClass.icon} ${curClass.name} 고유 카드 <small>(5종 중 1장 장착)</small></h3>
            <p class="muted build-sec-sub">
              전투 시작 시 1턴 손패 확정(<strong>선천성</strong>) · 미사용 시 유지(<strong>보존</strong>) · 전투당 1회(<strong>소멸</strong>)
            </p>
          </div>
        </div>
        ${
          activeSigCard
            ? `<div class="build-equipped-pill">
                <span>장착 중</span>
                <strong>✦ ${activeSigCard.name} (${activeSigCard.cost}코)</strong>
              </div>`
            : ""
        }
      </div>

      <div class="sig-gothic-grid" style="--build-accent:${accent};">
        ${classSigCards
          .map((c) => {
            const active = c.id === activeSigId;
            const rngLabel = c.aoeAll
              ? "전장 전체"
              : c.minRange
              ? `${c.minRange === c.maxRange ? `${c.minRange}칸` : `${c.minRange}~${c.maxRange}칸`}${c.aoeRange ? " 광역" : ""}`
              : "전체";
            const cleanDesc = String(c.desc || "").replace(/^선천성\s*·\s*보존\s*·\s*소멸\.\s*/, "");
            const typeLabel = c.damageKind === "magic" ? "마법" : c.damage ? "공격" : c.type === "defense" ? "방어" : c.type === "move" ? "이동" : "스킬";
            return `
              <button
                type="button"
                class="sig-gothic-card type-${c.type || "skill"} ${active ? "is-equipped" : ""}"
                data-sig-card="${c.id}"
                title="${c.name} — 클릭하여 고유 카드로 장착"
              >
                <span class="sig-gothic-shimmer" aria-hidden="true"></span>
                <span class="sig-gothic-cost">${c.cost}</span>
                <span class="sig-gothic-gem" aria-hidden="true">${renderCardRarityGemSvg("legendary")}</span>

                <div class="sig-gothic-art">
                  ${renderCardArtSvg(c)}
                  <span class="sig-gothic-tag">${c.tag || typeLabel}</span>
                </div>

                <div class="sig-gothic-ribbon">${c.name}</div>

                <div class="sig-gothic-parchment">
                  <div class="sig-gothic-meta">${typeLabel} · ${rngLabel} · ✦ 고유</div>
                  <p class="sig-gothic-desc">${cleanDesc}</p>
                </div>

                <div class="sig-gothic-cta ${active ? "is-equipped" : ""}">
                  ${active ? "✦ 현재 장착 중" : "장착하기"}
                </div>
              </button>
            `;
          })
          .join("")}
      </div>
    </div>
  `;

  // 2) 직업 퍽 트리 보드 (실시간 효과 요약 + 4티어 연결 게이지 + 도트 랭크 노드)
  let treeSectionHtml = "";
  let keystonesSectionHtml = "";

  if (classTree) {
    const tiers = classTree.tiers || [];
    const tiersHtml = tiers
      .map((tier, tIdx) => {
        const minReq = tier.minSpent || 0;
        const unlocked = spentPts >= minReq;
        const needMore = Math.max(0, minReq - spentPts);
        const tierInvested = (tier.nodes || []).reduce(
          (acc, n) => acc + Math.max(0, Math.floor(Number((profile.perkPointsSpent && profile.perkPointsSpent[n.id]) || 0))),
          0
        );
        const tierMax = (tier.nodes || []).reduce((acc, n) => acc + (n.maxPoints || 3), 0);
        const prevReq = tIdx > 0 ? (tiers[tIdx - 1].minSpent || 0) : 0;
        const bridgePct = minReq <= 0 ? 100 : Math.max(0, Math.min(100, Math.round(((spentPts - prevReq) / Math.max(1, minReq - prevReq)) * 100)));

        const bridgeHtml =
          tIdx > 0
            ? `
              <div class="perk-tier-connector ${unlocked ? "is-lit" : ""}" aria-hidden="true">
                <span class="perk-conn-line"></span>
                <span class="perk-conn-node">${unlocked ? "✦" : `🔒 ${minReq}pt`}</span>
                <span class="perk-conn-bar"><i style="width:${bridgePct}%;"></i></span>
              </div>
            `
            : "";

        return `
          ${bridgeHtml}
          <div class="perk-tier-band tier-idx-${tIdx} ${unlocked ? "is-unlocked" : "is-locked"}">
            <div class="perk-tier-band-head">
              <div class="perk-tier-band-title">
                <span class="perk-tier-num">TIER ${tIdx + 1}</span>
                <strong>${tier.name}</strong>
              </div>
              <div class="perk-tier-band-meta">
                <span class="perk-tier-count">${tierInvested} / ${tierMax}pt</span>
                ${
                  unlocked
                    ? `<span class="badge perk-tier-badge open">🔓 해금</span>`
                    : `<span class="badge perk-tier-badge locked">🔒 ${needMore}pt 더 투자 필요</span>`
                }
              </div>
            </div>

            <div class="perk-node-board-grid">
              ${(tier.nodes || [])
                .map((node) => {
                  const cur = Math.max(0, Math.floor(Number((profile.perkPointsSpent && profile.perkPointsSpent[node.id]) || 0)));
                  const maxP = node.maxPoints || 3;
                  const canAdd = canInvestPerkNode(profile, node.id, data).ok;
                  const isMax = cur >= maxP;
                  const perVal = Number(node.perPointValue) || 0;
                  const sign = node.effectKey === "torchSavePct" ? "-" : "+";
                  const curBonus = cur * perVal;
                  const nextBonus = (cur + 1) * perVal;
                  const unit = node.unit || "";

                  const pipsHtml = Array.from({ length: maxP }, (_, pi) =>
                    `<span class="perk-pip ${pi < cur ? "is-filled" : ""} ${isMax ? "is-max" : ""}"></span>`
                  ).join("");

                  return `
                    <div
                      class="perk-node-tile ${cur > 0 ? "has-pts" : ""} ${isMax ? "is-maxed" : ""} ${canAdd ? "can-invest" : ""} ${unlocked ? "" : "is-locked"}"
                      data-perk-card="${node.id}"
                      title="${canAdd ? "클릭하여 +1 투자 · − 버튼으로 회수" : node.name}"
                    >
                      <div class="perk-tile-head">
                        <div class="perk-tile-socket ${cur > 0 ? "is-lit" : ""} ${isMax ? "is-max" : ""}">
                          <span>${node.icon}</span>
                        </div>
                        <div class="perk-tile-title">
                          <strong>${node.name}</strong>
                          <div class="perk-pips-row">
                            <div class="perk-pips">${pipsHtml}</div>
                            <span class="perk-pip-label ${isMax ? "is-max" : ""}">${cur}/${maxP}</span>
                          </div>
                        </div>
                      </div>

                      <p class="perk-tile-desc">${node.desc}</p>

                      <div class="perk-tile-foot">
                        <div class="perk-tile-stat">
                          ${
                            isMax
                              ? `<span class="perk-stat-max">✦ MAX (${sign}${curBonus}${unit})</span>`
                              : cur > 0
                              ? `<span class="perk-stat-cur">${sign}${curBonus}${unit}</span><span class="perk-stat-next">→ ${sign}${nextBonus}${unit}</span>`
                              : `<span class="perk-stat-zero">1pt당 ${sign}${perVal}${unit}</span>`
                          }
                        </div>
                        <div class="perk-node-btns">
                          <button type="button" class="perk-step-btn minus" data-perk-refund="${node.id}" ${cur > 0 ? "" : "disabled"} title="1포인트 회수">−</button>
                          <button type="button" class="perk-step-btn plus" data-perk-invest="${node.id}" ${canAdd ? "" : "disabled"} title="1포인트 투자">+</button>
                        </div>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        `;
      })
      .join("");

    treeSectionHtml = `
      <div class="build-section-block perk-tree-sanctum" style="--build-accent:${accent};">
        <div class="build-section-head">
          <div class="build-sec-title-group">
            <span class="build-sec-emblem">🌳</span>
            <div>
              <h3>${curClass.icon} ${classTree.title}</h3>
              <p class="muted build-sec-sub">${classTree.subtitle} · 노드를 클릭해 바로 투자할 수 있습니다.</p>
            </div>
          </div>
          <div class="perk-pts-summary">
            <span class="badge perk-pts-pill ${availPts > 0 ? "has-avail" : ""}">
              ${availPts > 0 ? `✨ 남은 포인트 ${availPts}pt` : `포인트 ${spentPts} / ${totalPts}pt`}
            </span>
            <button type="button" class="btn-inv-tool" id="btn-reset-perk-pts" ${spentPts > 0 ? "" : "disabled"}>↺ 무료 초기화</button>
          </div>
        </div>

        ${
          summaryChips.length > 0
            ? `<div class="perk-active-summary">
                <span class="perk-sum-label">✦ 현재 적용 보너스</span>
                <div class="perk-sum-chips">
                  ${summaryChips
                    .map((ch) => `<span class="perk-sum-chip">${ch.ico} ${ch.label} <strong>${ch.text}</strong></span>`)
                    .join("")}
                </div>
              </div>`
            : `<div class="perk-active-summary is-empty">
                <span class="muted" style="font-size:0.72rem;">아직 투자한 퍽 포인트가 없습니다. 아래 1티어 노드를 클릭해 포인트를 투자해 보세요!</span>
              </div>`
        }

        <div class="perk-tree-conduit-wrap">${tiersHtml}</div>
      </div>
    `;

    // 3) Lv.10 / 20 / 30 핵심 퍽 (Keystone Hall)
    const ksTierStyles = { 10: "ks-tier-10", 20: "ks-tier-20", 30: "ks-tier-30" };
    const ksTierSub = {
      10: "초반 전투 스타일 확립",
      20: "핵심 콤보 & 기동성 각성",
      30: "최종 극한 시너지 (궁극기급 패시브)"
    };
    const keystonesHtml = KEYSTONE_LEVELS.map((reqLv) => {
      const kStr = String(reqLv);
      const unlocked = lv >= reqLv;
      const list = (classTree.keystones && classTree.keystones[kStr]) || [];
      const activeId = (profile.selectedKeystones && profile.selectedKeystones[kStr]) || null;
      return `
        <div class="perk-ks-hall-row ${ksTierStyles[reqLv] || ""} ${unlocked ? "is-unlocked" : "is-locked"}">
          <div class="perk-ks-hall-head">
            <div class="perk-tier-band-title">
              <span class="perk-ks-lv-badge">Lv.${reqLv}</span>
              <strong>👑 핵심 퍽 (3택 1)</strong>
              <span class="muted" style="font-size:0.7rem;">· ${ksTierSub[reqLv] || "무료 교체 가능"}</span>
            </div>
            ${
              unlocked
                ? activeId
                  ? `<span class="badge perk-tier-badge open">✦ 장착 완료</span>`
                  : `<span class="pill-alert">✨ 선택 가능</span>`
                : `<span class="badge perk-tier-badge locked">🔒 Lv.${reqLv} 도달 시 해금 (현재 Lv.${lv})</span>`
            }
          </div>
          <div class="perk-ks-emblem-grid">
            ${list
              .map((ks) => {
                const isSelected = unlocked && activeId === ks.id;
                return `
                  <button
                    type="button"
                    class="perk-ks-emblem-card ${isSelected ? "selected" : ""} ${unlocked ? "" : "is-locked"}"
                    data-ks-level="${reqLv}"
                    data-ks-id="${ks.id}"
                    ${unlocked ? "" : "disabled"}
                  >
                    <div class="perk-ks-emblem-top">
                      <span class="perk-ks-crest ${isSelected ? "is-lit" : ""}">${ks.icon}</span>
                      <div class="perk-ks-titles">
                        <strong>${ks.name}</strong>
                        <span class="perk-ks-tag-pill">${ks.tag}</span>
                      </div>
                    </div>
                    <p class="perk-ks-emblem-desc">${ks.desc}</p>
                    <div class="perk-ks-emblem-foot ${isSelected ? "selected" : ""}">
                      ${isSelected ? "✦ 활성 중 (클릭 유지)" : unlocked ? "클릭하여 선택" : `🔒 Lv.${reqLv} 잠금`}
                    </div>
                  </button>
                `;
              })
              .join("")}
          </div>
        </div>
      `;
    }).join("");

    keystonesSectionHtml = `
      <div class="build-section-block perk-ks-sanctum">
        <div class="build-section-head">
          <div class="build-sec-title-group">
            <span class="build-sec-emblem">👑</span>
            <div>
              <h3>핵심 퍽 전당 <small>(${equippedKsCount} / 3 장착)</small></h3>
              <p class="muted build-sec-sub">Lv.10 · 20 · 30 도달 시 각 구간마다 강력한 패시브 1개를 무료로 교체 장착할 수 있습니다.</p>
            </div>
          </div>
        </div>
        <div class="perk-ks-hall-stack">${keystonesHtml}</div>
      </div>
    `;
  } else {
    treeSectionHtml = `
      <div class="coming-soon-banner" style="margin-top:12px;">
        <div>
          <strong>🌳 ${curClass.name} 전용 퍽 트리 정보를 불러올 수 없습니다</strong>
          <p class="muted" style="margin-top:4px;">페이지를 새로고침해 주세요.</p>
        </div>
      </div>
    `;
  }

  const showSig = activeBuildSubTab === "all" || activeBuildSubTab === "signature";
  const showTree = activeBuildSubTab === "all" || activeBuildSubTab === "tree";
  const showKs = activeBuildSubTab === "all" || activeBuildSubTab === "keystones";

  root.innerHTML = `
    <div class="lobby-sub-shell build-sanctum-shell ${animateEnter ? "fx-enter" : ""}" style="--build-accent:${accent};">
      <div class="sub-topbar build-sanctum-topbar">
        <div class="build-topbar-left">
          <h2>✨ 고유 카드 · 퍽 성소</h2>
          <span class="badge build-class-pill">${curClass.icon} ${curClass.name} · Lv.${lv}/${MAX_CHAR_LEVEL}</span>
        </div>
        <button id="btn-back-hub" class="btn-primary">← 로비로 돌아가기</button>
      </div>

      <section class="panel build-sanctum-panel">
        <!-- 상단 캐릭터 성장 요약 & 섹션 전환 탭 -->
        <div class="build-hero-bar">
          <div class="perk-lv-info">
            <div class="perk-lv-row">
              <strong>${curClass.icon} ${profile.name} <span class="build-lv-num">Lv.${lv}</span></strong>
              <span class="muted" style="font-size:0.72rem;">
                ${lv >= MAX_CHAR_LEVEL ? "✦ 만렙 달성 (MAX)" : `경험치 ${profile.xp || 0} / ${needXp} XP · 다음 퍽 포인트 Lv.${lv % 2 === 0 ? lv + 1 : Math.min(MAX_CHAR_LEVEL, lv + 2)}`}
              </span>
            </div>
            <div class="perk-xp-bar-bg">
              <div class="perk-xp-bar-fill" style="width:${xpPct}%;"></div>
            </div>
          </div>

          <div class="perk-test-bar">
            <span class="perk-test-label">🧪 테스트</span>
            <button type="button" class="perk-test-btn" data-test-lv-add="1">+1</button>
            <button type="button" class="perk-test-btn" data-test-lv-add="5">+5</button>
            <button type="button" class="perk-test-btn" data-test-lv-add="10">+10</button>
            <button type="button" class="perk-test-btn accent" data-test-lv-set="30">Lv.30</button>
            <button type="button" class="perk-test-btn danger" data-test-lv-set="1">↺ Lv.1</button>
          </div>
        </div>

        <nav class="build-sanctum-tabs" aria-label="빌드 섹션 전환">
          <button type="button" class="build-tab-btn ${activeBuildSubTab === "all" ? "active" : ""}" data-build-tab="all">
            <span>📜 전체 보기</span>
          </button>
          <button type="button" class="build-tab-btn ${activeBuildSubTab === "signature" ? "active" : ""}" data-build-tab="signature">
            <span>✦ 고유 카드</span>
            <small class="build-tab-tag">${activeSigCard ? activeSigCard.name : "1/1"}</small>
          </button>
          <button type="button" class="build-tab-btn ${activeBuildSubTab === "tree" ? "active" : ""}" data-build-tab="tree">
            <span>🌳 퍽 트리</span>
            <small class="build-tab-tag ${availPts > 0 ? "is-alert" : ""}">${availPts > 0 ? `+${availPts}pt` : `${spentPts}/${totalPts}`}</small>
          </button>
          <button type="button" class="build-tab-btn ${activeBuildSubTab === "keystones" ? "active" : ""}" data-build-tab="keystones">
            <span>👑 핵심 퍽</span>
            <small class="build-tab-tag ${unpickedKsCount > 0 ? "is-alert" : ""}">${unpickedKsCount > 0 ? `선택 +${unpickedKsCount}` : `${equippedKsCount}/3`}</small>
          </button>
        </nav>

        <div class="build-sanctum-content">
          ${showSig ? sigSectionHtml : ""}
          ${showTree ? treeSectionHtml : ""}
          ${showKs ? keystonesSectionHtml : ""}
        </div>
      </section>
    </div>
  `;

  if (pendingRestoreScrollTop !== null) {
    const restoreY = pendingRestoreScrollTop;
    pendingRestoreScrollTop = null;
    requestAnimationFrame(() => {
      if (root.scrollHeight > root.clientHeight) {
        root.scrollTop = restoreY;
      } else {
        window.scrollTo(0, restoreY);
      }
    });
  }

  root.querySelector("#btn-back-hub").addEventListener("click", () => {
    activeBuildSubTab = "all";
    pendingRestoreScrollTop = null;
    onBack();
  });

  // 빌드 탭 전환
  root.querySelectorAll("[data-build-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextTab = btn.dataset.buildTab || "all";
      if (activeBuildSubTab === nextTab) return;
      soundFx.playClick();
      activeBuildSubTab = nextTab;
      pendingRestoreScrollTop = 0;
      onProfileChange();
    });
  });

  // 테스트 레벨 버튼 이벤트
  root.querySelectorAll("[data-test-lv-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      const delta = Number(btn.dataset.testLvAdd) || 1;
      setCharacterLevelForTest(profile, (profile.level || 1) + delta, data);
      saveProfile(profile);
      rerenderKeepScroll();
    });
  });
  root.querySelectorAll("[data-test-lv-set]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      const target = Number(btn.dataset.testLvSet) || 1;
      setCharacterLevelForTest(profile, target, data);
      if (target === 1) {
        profile.perkPointsSpent = {};
        profile.selectedKeystones = { "10": null, "20": null, "30": null };
      }
      saveProfile(profile);
      rerenderKeepScroll();
    });
  });

  // 직업 고유 카드 (5종 중 1장 선택)
  root.querySelectorAll("[data-sig-card]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.dataset.sigCard;
      if (!cid || profile.selectedSignatureCard === cid) return;
      soundFx.playConfirmOath();
      profile.selectedSignatureCard = cid;
      saveProfile(profile);
      rerenderKeepScroll();
    });
  });

  // 퍽 노드 카드 본문 클릭 -> 즉시 +1 투자 (우클릭 시 -1 회수)
  root.querySelectorAll("[data-perk-card]").forEach((cardEl) => {
    cardEl.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      const nid = cardEl.dataset.perkCard;
      if (nid && investPerkNode(profile, nid, data)) {
        soundFx.playClick();
        saveProfile(profile);
        rerenderKeepScroll();
      }
    });
    cardEl.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const nid = cardEl.dataset.perkCard;
      if (nid && refundPerkNode(profile, nid, data)) {
        soundFx.playClick();
        saveProfile(profile);
        rerenderKeepScroll();
      }
    });
  });

  // 직업 퍽 트리 포인트 투자 / 회수 / 초기화
  root.querySelectorAll("[data-perk-invest]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (investPerkNode(profile, btn.dataset.perkInvest, data)) {
        soundFx.playClick();
        saveProfile(profile);
        rerenderKeepScroll();
      }
    });
  });
  root.querySelectorAll("[data-perk-refund]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (refundPerkNode(profile, btn.dataset.perkRefund, data)) {
        soundFx.playClick();
        saveProfile(profile);
        rerenderKeepScroll();
      }
    });
  });
  const resetBtn = root.querySelector("#btn-reset-perk-pts");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      soundFx.playClick();
      resetClassPerkPoints(profile, data);
      saveProfile(profile);
      rerenderKeepScroll();
    });
  }

  // Lv.10 / 20 / 30 핵심 퍽 (3택 1)
  root.querySelectorAll("[data-ks-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const reqLv = Number(btn.dataset.ksLevel);
      const ksId = btn.dataset.ksId;
      if (selectKeystonePerk(profile, reqLv, ksId, data)) {
        soundFx.playConfirmOath();
        saveProfile(profile);
        rerenderKeepScroll();
      }
    });
  });
}
