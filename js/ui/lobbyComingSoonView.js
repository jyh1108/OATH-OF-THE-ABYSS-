import { saveProfile, getClassSignatureCards, resolveCharacterSignatureCardId } from "../state.js";
import { renderCardArtSvg } from "./combatArt.js";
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
  setCharacterLevelForTest
} from "../engine/perkTree.js";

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

  // tab === "skills" (직업 출정 스킬 + Lv.1~30 퍽 트리 & Lv.10/20/30 핵심 퍽 + 테스트 버튼)
  ensurePerkTreeFields(profile, data);
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const activeSigId = resolveCharacterSignatureCardId(profile, data);
  profile.selectedSignatureCard = activeSigId;
  const classSigCards = getClassSignatureCards(curClass.id, data);
  const classTree = getClassPerkTree(curClass.id, data);
  const lv = profile.level || 1;
  const needXp = getXpForNextLevel(lv);
  const xpPct = lv >= MAX_CHAR_LEVEL ? 100 : Math.min(100, Math.round(((profile.xp || 0) / Math.max(1, needXp)) * 100));
  const totalPts = getTotalPerkPointsForLevel(lv);
  const spentPts = getSpentPerkPoints(profile, data);
  const availPts = getAvailablePerkPoints(profile, data);

  const testBarHtml = `
    <div class="perk-test-bar">
      <span class="perk-test-label">🧪 레벨 테스트</span>
      <button type="button" class="perk-test-btn" data-test-lv-add="1">+1 Lv</button>
      <button type="button" class="perk-test-btn" data-test-lv-add="5">+5 Lv</button>
      <button type="button" class="perk-test-btn" data-test-lv-add="10">+10 Lv</button>
      <button type="button" class="perk-test-btn accent" data-test-lv-set="30">Lv.30 만렙</button>
      <button type="button" class="perk-test-btn danger" data-test-lv-set="1">↺ Lv.1 초기화</button>
    </div>
  `;

  let perkSectionHtml = "";
  if (classTree) {
    const tiersHtml = (classTree.tiers || [])
      .map((tier) => {
        const unlocked = spentPts >= (tier.minSpent || 0);
        const needMore = Math.max(0, (tier.minSpent || 0) - spentPts);
        return `
          <div class="perk-tier-row ${unlocked ? "is-unlocked" : "is-locked"}">
            <div class="perk-tier-head">
              <strong>${tier.name}</strong>
              ${
                unlocked
                  ? `<span class="badge perk-tier-badge open">🔓 해금됨</span>`
                  : `<span class="badge perk-tier-badge locked">🔒 누적 ${tier.minSpent}pt 필요 (${needMore}pt 더 투자)</span>`
              }
            </div>
            <div class="perk-node-grid">
              ${(tier.nodes || [])
                .map((node) => {
                  const cur = Math.max(0, Math.floor(Number((profile.perkPointsSpent && profile.perkPointsSpent[node.id]) || 0)));
                  const maxP = node.maxPoints || 3;
                  const canAdd = canInvestPerkNode(profile, node.id, data).ok;
                  const isMax = cur >= maxP;
                  const curBonus = cur * (Number(node.perPointValue) || 0);
                  return `
                    <div class="perk-node-card ${cur > 0 ? "has-pts" : ""} ${isMax ? "is-maxed" : ""} ${unlocked ? "" : "is-locked"}">
                      <div class="perk-node-top">
                        <span class="perk-node-ico">${node.icon}</span>
                        <div class="perk-node-title-wrap">
                          <strong>${node.name}</strong>
                          <span class="perk-node-rank ${isMax ? "max" : ""}">${cur} / ${maxP}</span>
                        </div>
                      </div>
                      <p class="perk-node-desc">${node.desc}</p>
                      <div class="perk-node-foot">
                        <span class="perk-node-cur">${cur > 0 ? `현재 ${node.effectKey === "torchSavePct" ? "-" : "+"}${curBonus}${node.unit || ""}` : "미투자"}</span>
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

    const keystonesHtml = KEYSTONE_LEVELS.map((reqLv) => {
      const kStr = String(reqLv);
      const unlocked = lv >= reqLv;
      const list = (classTree.keystones && classTree.keystones[kStr]) || [];
      const activeId = (profile.selectedKeystones && profile.selectedKeystones[kStr]) || null;
      return `
        <div class="perk-ks-row ${unlocked ? "is-unlocked" : "is-locked"}">
          <div class="perk-tier-head">
            <strong>👑 Lv.${reqLv} 핵심 퍽 (3택 1 · 무료 교체)</strong>
            ${
              unlocked
                ? activeId
                  ? `<span class="badge perk-tier-badge open">✦ 장착 중</span>`
                  : `<span class="pill-alert">선택 가능</span>`
                : `<span class="badge perk-tier-badge locked">🔒 Lv.${reqLv} 도달 시 해금</span>`
            }
          </div>
          <div class="perk-ks-grid">
            ${list
              .map((ks) => {
                const isSelected = unlocked && activeId === ks.id;
                return `
                  <button
                    type="button"
                    class="perk-ks-card ${isSelected ? "selected" : ""} ${unlocked ? "" : "is-locked"}"
                    data-ks-level="${reqLv}"
                    data-ks-id="${ks.id}"
                    ${unlocked ? "" : "disabled"}
                  >
                    <div class="perk-ks-top">
                      <strong>${ks.icon} ${ks.name}</strong>
                      <span class="badge">${ks.tag}</span>
                    </div>
                    <p class="perk-ks-desc">${ks.desc}</p>
                  </button>
                `;
              })
              .join("")}
          </div>
        </div>
      `;
    }).join("");

    perkSectionHtml = `
      <div class="perk-tree-shell">
        <div class="perk-tree-topbar">
          <div>
            <h3>🌳 ${curClass.icon} ${classTree.title}</h3>
            <p class="muted" style="font-size:0.74rem;margin-top:2px;">${classTree.subtitle}</p>
          </div>
          <div class="perk-pts-summary">
            <span class="badge perk-pts-pill ${availPts > 0 ? "has-avail" : ""}">남은 포인트 ${availPts} / ${totalPts}pt (투자 ${spentPts}pt)</span>
            <button type="button" class="btn-inv-tool" id="btn-reset-perk-pts" ${spentPts > 0 ? "" : "disabled"}>↺ 포인트 초기화 (무료)</button>
          </div>
        </div>

        <div class="perk-tiers-stack">${tiersHtml}</div>

        <div class="perk-ks-stack">
          ${keystonesHtml}
        </div>
      </div>
    `;
  } else {
    perkSectionHtml = `
      <div class="coming-soon-banner" style="margin-top:12px;margin-bottom:10px;">
        <div>
          <strong>🔮 ${curClass.name} 전용 퍽 트리는 순차 개편 예정입니다</strong>
          <p class="muted" style="margin-top:4px;">
            현재 철갑 용병 · 그림자 약탈자 · 성역의 심판관 · 심연 추적자 · 핏빛 서약자(5/6) 전용 퍽 트리가 적용되었으며, 마지막 심연의 룬술사도 곧 개편됩니다.
          </p>
        </div>
        <span class="pill-soon">순차 개편 중</span>
      </div>
      <h3 style="margin-top:10px;">✨ 출정 퍽 선택 (${profile.selectedPerks.length} / 3)</h3>
      <div class="choice-grid">
        ${data.lobbyPerks
          .map((p) => {
            const active = profile.selectedPerks.includes(p.id);
            return `
              <button class="choice-btn ${active ? "selected" : ""}" data-perk="${p.id}">
                <strong>${p.name}</strong>
                <span class="badge">${p.tag}</span>
                <span class="muted">${p.desc}</span>
              </button>
            `;
          })
          .join("")}
      </div>
    `;
  }

  root.innerHTML = `
    <div class="lobby-sub-shell ${animateEnter ? "fx-enter" : ""}">
      <div class="sub-topbar">
        <h2>✨ 고유 카드 · 퍽 <span class="badge" style="color:#fde047;margin-left:6px;">Lv.${lv} / ${MAX_CHAR_LEVEL}</span></h2>
        <button id="btn-back-hub" class="btn-primary">← 로비로 돌아가기</button>
      </div>

      <section class="panel">
        <div class="perk-lv-banner">
          <div class="perk-lv-info">
            <div class="perk-lv-row">
              <strong>${curClass.icon} ${profile.name} · Lv.${lv}</strong>
              <span class="muted" style="font-size:0.74rem;">
                ${lv >= MAX_CHAR_LEVEL ? "만렙 달성 (MAX)" : `경험치 ${profile.xp || 0} / ${needXp} XP · 다음 퍽 포인트: Lv.${lv % 2 === 0 ? lv + 1 : Math.min(MAX_CHAR_LEVEL, lv + 2)}`}
              </span>
            </div>
            <div class="perk-xp-bar-bg">
              <div class="perk-xp-bar-fill" style="width:${xpPct}%;"></div>
            </div>
          </div>
          ${testBarHtml}
        </div>

        <div class="sig-picker-head">
          <div>
            <h3>✦ ${curClass.icon} ${curClass.name} 고유 카드 선택 (5종 중 택 1)</h3>
            <p class="muted" style="font-size:0.72rem;margin-top:2px;">
              전투 시작 시 1턴 손패에 확정 등장(<strong>선천성</strong>) · 사용하지 않으면 턴 종료 시 유지(<strong>보존</strong>) · 전투당 1회 사용(<strong>소멸</strong>)
            </p>
          </div>
          <span class="badge" style="color:#fde047;border-color:rgba(250,204,21,0.6);">출정 1장 장착</span>
        </div>
        <div class="sig-card-grid">
          ${classSigCards
            .map((c) => {
              const active = c.id === activeSigId;
              const rngLabel = c.aoeAll
                ? "전장 전체"
                : c.minRange
                ? `${c.minRange}~${c.maxRange}칸${c.aoeRange ? " 광역" : ""}`
                : "전체";
              return `
                <button type="button" class="sig-choice-card ${active ? "selected" : ""}" data-sig-card="${c.id}">
                  <div class="sig-choice-thumb">
                    ${renderCardArtSvg(c)}
                    <span class="sig-choice-cost">${c.cost}</span>
                    ${active ? `<span class="sig-choice-equipped">✦ 장착</span>` : ""}
                  </div>
                  <div class="sig-choice-body">
                    <div class="sig-choice-top">
                      <strong>${c.icon} ${c.name}</strong>
                      <span class="badge">${c.tag || rngLabel}</span>
                    </div>
                    <div class="sig-choice-meta">${rngLabel} · 선천성 · 보존 · 소멸</div>
                    <p class="sig-choice-desc">${c.desc.replace(/^선천성 · 보존 · 소멸\.\s*/, "")}</p>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>

        ${perkSectionHtml}
      </section>
    </div>
  `;

  root.querySelector("#btn-back-hub").addEventListener("click", onBack);

  // 테스트 레벨 버튼 이벤트
  root.querySelectorAll("[data-test-lv-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const delta = Number(btn.dataset.testLvAdd) || 1;
      setCharacterLevelForTest(profile, (profile.level || 1) + delta, data);
      saveProfile(profile);
      onProfileChange();
    });
  });
  root.querySelectorAll("[data-test-lv-set]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = Number(btn.dataset.testLvSet) || 1;
      setCharacterLevelForTest(profile, target, data);
      if (target === 1) {
        profile.perkPointsSpent = {};
        profile.selectedKeystones = { "10": null, "20": null, "30": null };
      }
      saveProfile(profile);
      onProfileChange();
    });
  });

  // 직업 고유 카드 (5종 중 1장 선택)
  root.querySelectorAll("[data-sig-card]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.dataset.sigCard;
      if (!cid || profile.selectedSignatureCard === cid) return;
      profile.selectedSignatureCard = cid;
      saveProfile(profile);
      onProfileChange();
    });
  });

  // 직업 퍽 트리 포인트 투자 / 회수 / 초기화
  root.querySelectorAll("[data-perk-invest]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (investPerkNode(profile, btn.dataset.perkInvest, data)) {
        saveProfile(profile);
        onProfileChange();
      }
    });
  });
  root.querySelectorAll("[data-perk-refund]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (refundPerkNode(profile, btn.dataset.perkRefund, data)) {
        saveProfile(profile);
        onProfileChange();
      }
    });
  });
  const resetBtn = root.querySelector("#btn-reset-perk-pts");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      resetClassPerkPoints(profile, data);
      saveProfile(profile);
      onProfileChange();
    });
  }

  // Lv.10 / 20 / 30 핵심 퍽 (3택 1)
  root.querySelectorAll("[data-ks-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const reqLv = Number(btn.dataset.ksLevel);
      const ksId = btn.dataset.ksId;
      if (selectKeystonePerk(profile, reqLv, ksId, data)) {
        saveProfile(profile);
        onProfileChange();
      }
    });
  });

  // 타 직업 기존 임시 퍽 선택
  root.querySelectorAll("[data-perk]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pid = btn.dataset.perk;
      const idx = profile.selectedPerks.indexOf(pid);
      if (idx >= 0) profile.selectedPerks.splice(idx, 1);
      else if (profile.selectedPerks.length < 3) profile.selectedPerks.push(pid);
      saveProfile(profile);
      onProfileChange();
    });
  });
}
