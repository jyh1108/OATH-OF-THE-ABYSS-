/**
 * 슬레이 더 스파이어 스타일 풀스크린 다크 판타지 직업 선택 화면
 * - 로그인 직후 반드시 직업을 선택·서약해야 은신처(로비)로 진입
 * - 로비에서도 언제든 진입해 직업을 변경할 수 있음
 */
import { soundFx } from "../soundFx.js";
import { renderClassSelectStageArt, renderClassPortraitSvg } from "./heroArt.js";

let activeKeyHandler = null;

export function detachClassSelectListeners() {
  if (activeKeyHandler) {
    window.removeEventListener("keydown", activeKeyHandler);
    activeKeyHandler = null;
  }
}

function getPreviewStats(cls, profile, data) {
  const isCurrent = profile.classId === cls.id;
  const eqIds = isCurrent
    ? [profile.equipped.weapon, profile.equipped.offhand, profile.equipped.armor]
    : [cls.starter.weapon, cls.starter.offhand, cls.starter.armor];

  const items = eqIds.map((id) => data.itemMap[id]).filter(Boolean);
  const bonusHp = items.reduce((sum, it) => sum + (it.bonusHp || 0), 0);
  const deckCount = items.reduce((sum, it) => sum + (it.cards ? it.cards.length : 0), 0);
  const skills = (cls.skills || []).map((sid) => data.skillMap[sid]).filter(Boolean);

  return {
    isCurrent,
    items,
    maxHp: cls.baseHp + bonusHp,
    deckCount,
    skills
  };
}

export function renderClassSelect({
  root,
  profile,
  data,
  selectedId,
  from = "login",
  onSelectPreview,
  onConfirm,
  onBack
}) {
  detachClassSelectListeners();
  root.classList.add("hub-fit");

  const roster = [
    ...data.classes.map((c) => ({ ...c, locked: false })),
    ...(data.upcomingClasses || []).map((c) => ({ ...c, locked: true }))
  ];

  const activeCls = roster.find((c) => c.id === selectedId) || roster[0];
  const isLocked = Boolean(activeCls.locked);
  const themeKey = activeCls.themeKey || "iron";
  const accent = activeCls.themeColor || "#e3963e";

  let detailHtml = "";
  if (!isLocked) {
    const stats = getPreviewStats(activeCls, profile, data);
    const slotLabels = ["무기", "보조", "갑옷"];
    detailHtml = `
      <div class="cs-stat-strip">
        <div class="cs-stat-box">
          <span class="cs-stat-label">최대 체력</span>
          <strong class="cs-stat-val" style="color:#4ade80;">❤️ ${stats.maxHp}</strong>
        </div>
        <div class="cs-stat-box">
          <span class="cs-stat-label">보유 골드</span>
          <strong class="cs-stat-val" style="color:var(--accent-torch);">💰 ${profile.gold}G</strong>
        </div>
        <div class="cs-stat-box">
          <span class="cs-stat-label">시작 덱</span>
          <strong class="cs-stat-val">🃏 ${stats.deckCount}장</strong>
        </div>
        <div class="cs-stat-box">
          <span class="cs-stat-label">주 사거리</span>
          <strong class="cs-stat-val">🎯 ${activeCls.rangeTag || "1~2칸"}</strong>
        </div>
      </div>

      <p class="cs-lore">${activeCls.lore || activeCls.desc}</p>

      <div class="cs-traits">
        ${(activeCls.traits || [])
          .map((t) => `<span class="cs-trait-chip">✦ ${t}</span>`)
          .join("")}
      </div>

      <div class="cs-loadout-section">
        <div class="cs-section-label">
          ${stats.isCurrent ? "현재 장착 장비 (서약 유지)" : "기본 시작 장비 (무료 지급 · 덱 구성)"}
        </div>
        <div class="cs-relic-row">
          ${stats.items
            .map(
              (it, idx) => `
              <div class="cs-relic-card" title="${it.desc}">
                <div class="cs-relic-slot">${slotLabels[idx] || "장비"} · ${it.cards.length}장</div>
                <div class="cs-relic-name rarity-${it.rarity}">${it.name}</div>
              </div>
            `
            )
            .join("")}
        </div>
      </div>

      <div class="cs-skills-section">
        <div class="cs-section-label">전용 출정 스킬</div>
        <div class="cs-skill-chips">
          ${stats.skills
            .map(
              (s) => `
              <span class="cs-skill-chip" title="${s.desc}">
                ${s.icon} <strong>${s.name}</strong>
              </span>
            `
            )
            .join("")}
        </div>
      </div>
    `;
  } else {
    detailHtml = `
      <div class="cs-locked-banner">
        <strong>🔒 봉인된 직업 — ${activeCls.unlockHint || "업데이트 예정"}</strong>
        <p class="muted" style="margin-top:4px;">${activeCls.lore}</p>
      </div>
      <div class="cs-stat-strip" style="opacity:0.75;">
        <div class="cs-stat-box">
          <span class="cs-stat-label">예정 체력</span>
          <strong class="cs-stat-val">❤️ ${activeCls.baseHp}</strong>
        </div>
        <div class="cs-stat-box">
          <span class="cs-stat-label">예정 사거리</span>
          <strong class="cs-stat-val">🎯 ${activeCls.rangeTag}</strong>
        </div>
      </div>
      <div class="cs-traits">
        ${(activeCls.traits || [])
          .map((t) => `<span class="cs-trait-chip locked">✦ ${t}</span>`)
          .join("")}
      </div>
    `;
  }

  const isSameClass = !isLocked && profile.classId === activeCls.id;
  const confirmLabel = isLocked
    ? "🔒 준비 중인 직업"
    : from === "lobby"
    ? isSameClass
      ? "⚔️ 현재 직업 유지"
      : `⚔️ ${activeCls.name}(으)로 변경`
    : `⚔️ ${activeCls.name} 서약 · 은신처 입장`;

  const backLabel = from === "lobby" ? "← 은신처로" : "← 로그인으로";

  root.innerHTML = `
    <div class="cs-stage theme-${themeKey} fx-enter" style="--cs-accent:${accent};">
      <!-- 상단 타이틀 & 현재 단계 표시 -->
      <div class="cs-top-ribbon">
        <div class="cs-ribbon-left">
          <span class="cs-step-tag">CHOOSE YOUR OATH</span>
          <span class="cs-ribbon-sub">직업을 선택하고 서약을 맺어야 은신처로 입장할 수 있습니다</span>
        </div>
        <span class="cs-key-hint hide-narrow">◀ ▶ 방향키 선택 · Enter 확정</span>
      </div>

      <!-- 중앙 메인: 좌측 정보 + 우측 대형 영웅 스플래시 -->
      <div class="cs-main-grid">
        <section class="cs-info-col">
          <div class="cs-title-row">
            <span class="cs-epithet">${activeCls.title || activeCls.role}</span>
            <span class="badge cs-diff-badge">${activeCls.difficulty || "플레이 가능"}</span>
            ${
              !isLocked && profile.classId === activeCls.id
                ? `<span class="cs-current-pill">✔ 현재 서약</span>`
                : ""
            }
          </div>
          <h2 class="cs-class-name">${activeCls.icon} ${activeCls.name}</h2>
          <div class="cs-class-role">${activeCls.role}</div>
          ${detailHtml}
        </section>

        <section class="cs-hero-col">
          ${renderClassSelectStageArt(activeCls, isLocked)}
          <div class="cs-oath-quote">"${activeCls.oathQuote || activeCls.desc}"</div>
        </section>
      </div>

      <!-- 하단 컨트롤 바: 뒤로가기 + 초상화 선택 독 + 서약 확정 -->
      <footer class="cs-bottom-bar">
        <button id="btn-cs-back" class="cs-back-btn">${backLabel}</button>

        <div class="cs-portrait-dock" role="listbox" aria-label="직업 선택 목록">
          ${roster
            .map((c) => {
              const isSel = c.id === activeCls.id;
              return `
                <button
                  class="cs-portrait-btn ${isSel ? "selected" : ""} ${c.locked ? "locked" : ""}"
                  style="--slot-accent:${c.themeColor || "#e3963e"};"
                  data-select-class="${c.id}"
                  data-theme-key="${c.locked ? "locked" : c.themeKey}"
                  role="option"
                  aria-selected="${isSel ? "true" : "false"}"
                  title="${c.name} — ${c.role}"
                >
                  ${isSel ? '<span class="cs-select-arrow" aria-hidden="true">▼</span>' : ""}
                  <div class="cs-portrait-frame">
                    ${renderClassPortraitSvg(c, c.locked)}
                    ${c.locked ? '<span class="cs-lock-tag">SOON</span>' : ""}
                  </div>
                  <span class="cs-portrait-name">${c.name}</span>
                </button>
              `;
            })
            .join("")}
        </div>

        <button
          id="btn-cs-confirm"
          class="btn-primary cs-confirm-btn ${!isLocked ? "btn-shine btn-deploy-pulse" : ""}"
          ${isLocked ? "disabled" : ""}
        >
          ${confirmLabel}
        </button>
      </footer>
    </div>
  `;

  root.querySelector("#btn-cs-back").addEventListener("click", () => {
    soundFx.playClick();
    detachClassSelectListeners();
    onBack();
  });

  root.querySelectorAll("[data-select-class]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextId = btn.dataset.selectClass;
      if (nextId === activeCls.id) return;
      soundFx.playClassSelect(btn.dataset.themeKey);
      onSelectPreview(nextId);
    });
  });

  const confirmBtn = root.querySelector("#btn-cs-confirm");
  if (confirmBtn && !isLocked) {
    confirmBtn.addEventListener("click", () => {
      soundFx.playConfirmOath();
      detachClassSelectListeners();
      onConfirm(activeCls.id);
    });
  }

  const stageEl = root.querySelector("#cs-hero-stage");
  if (stageEl && !isLocked) {
    stageEl.addEventListener("click", () => {
      soundFx.playSteel();
      stageEl.classList.remove("flourish");
      void stageEl.offsetWidth;
      stageEl.classList.add("flourish");
    });
  }

  activeKeyHandler = (e) => {
    const idx = roster.findIndex((c) => c.id === activeCls.id);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = roster[(idx + 1) % roster.length];
      soundFx.playClassSelect(next.locked ? "locked" : next.themeKey);
      onSelectPreview(next.id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = roster[(idx - 1 + roster.length) % roster.length];
      soundFx.playClassSelect(prev.locked ? "locked" : prev.themeKey);
      onSelectPreview(prev.id);
    } else if (e.key === "Enter" && !isLocked) {
      e.preventDefault();
      soundFx.playConfirmOath();
      detachClassSelectListeners();
      onConfirm(activeCls.id);
    }
  };
  window.addEventListener("keydown", activeKeyHandler);
}
