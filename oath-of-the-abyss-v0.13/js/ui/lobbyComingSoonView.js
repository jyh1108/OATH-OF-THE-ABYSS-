import { saveProfile } from "../state.js";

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

  // tab === "skills" (스킬·퍽 준비중 + 임시 프로토타입 테스트 슬롯)
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const classSkills = data.skills.filter((s) => s.classId === curClass.id);

  root.innerHTML = `
    <div class="lobby-sub-shell ${animateEnter ? "fx-enter" : ""}">
      <div class="sub-topbar">
        <h2>✨ 스킬 · 퍽 세팅 <span class="pill-soon">정식 개편 준비중</span></h2>
        <button id="btn-back-hub" class="btn-primary">← 로비로 돌아가기</button>
      </div>

      <section class="panel">
        <div class="coming-soon-banner" style="margin-bottom:14px;">
          <div>
            <strong>🔮 스킬 트리 · 전용 퍽 해금 시스템은 준비 중입니다</strong>
            <p class="muted" style="margin-top:4px;">
              아래 임시 프로토타입 슬롯에서 PvE 테스트용 출정 스킬(2개)과 퍽(최대 3개)을 미리 변경해 볼 수 있습니다.
            </p>
          </div>
          <span class="pill-soon">임시 테스트 지원</span>
        </div>

        <h3>🔥 ${curClass.icon} ${curClass.name} 출정 스킬 (${profile.selectedSkills.length} / 2)</h3>
        <div class="choice-grid">
          ${classSkills
            .map((s) => {
              const active = profile.selectedSkills.includes(s.id);
              return `
                <button class="choice-btn ${active ? "selected" : ""}" data-skill="${s.id}">
                  <strong>${s.icon} ${s.name}</strong>
                  <span class="muted">${s.desc}</span>
                </button>
              `;
            })
            .join("")}
        </div>

        <h3 style="margin-top:12px;">✨ 출정 퍽 선택 (${profile.selectedPerks.length} / 3)</h3>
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
      </section>
    </div>
  `;

  root.querySelector("#btn-back-hub").addEventListener("click", onBack);

  root.querySelectorAll("[data-skill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sid = btn.dataset.skill;
      const idx = profile.selectedSkills.indexOf(sid);
      if (idx >= 0) {
        if (profile.selectedSkills.length > 1) profile.selectedSkills.splice(idx, 1);
      } else if (profile.selectedSkills.length < 2) {
        profile.selectedSkills.push(sid);
      }
      saveProfile(profile);
      onProfileChange();
    });
  });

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
