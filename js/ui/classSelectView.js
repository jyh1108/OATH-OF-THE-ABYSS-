/**
 * 슬레이 더 스파이어 스타일 풀스크린 다크 판타지 캐릭터 선택 & 생성 화면
 * - mode: "roster" (생성된 캐릭터별 독립 세이브 선택) | "create" (새 캐릭터 직업 선택 & 이름 생성)
 * - 캐릭터마다 골드·장비·창고·재료·하이드아웃·퀘스트 데이터가 완전히 분리됩니다.
 */
import { soundFx } from "../soundFx.js";
import { MAX_CHARACTER_SLOTS, buildEquipmentDeckIds, calcBaseMaxHp, getEquippedSlotInstance, createEmptyEquippedMap } from "../state.js";
import { getTotalHideoutLevel } from "../engine/hideout.js";
import { getClassRewardPool } from "../engine/cardRewards.js";
import { renderClassSelectStageArt, renderClassPortraitSvg } from "./heroArt.js";
import { renderHeroPreviewLayers, bindHeroLayerLoaders } from "./heroLayerRenderer.js";
import { renderModularCharacterCanvasHtml, renderModularPortraitHtml, mountModularCanvases } from "./modularCharacterBridge.js";

let activeKeyHandler = null;

export function detachClassSelectListeners() {
  if (activeKeyHandler) {
    window.removeEventListener("keydown", activeKeyHandler);
    activeKeyHandler = null;
  }
}

function escapeAttr(str) {
  return String(str || "").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}


function buildCreatePreviewProfile(cls, gender, data) {
  const equipped = createEmptyEquippedMap();
  const starterChestId = cls.starter && (cls.starter.chest || cls.starter.armor);
  const pack = (id) => {
    if (!id || !data || !data.itemMap || !data.itemMap[id]) return null;
    const def = data.itemMap[id];
    return { instId: `prev_${id}`, id: def.id, rarity: def.rarity, affixes: [] };
  };
  if (cls.starter) {
    equipped.weapon = pack(cls.starter.weapon);
    equipped.offhand = pack(cls.starter.offhand);
    equipped.chest = pack(starterChestId);
  }
  return {
    classId: cls.id,
    gender: gender === "female" ? "female" : "male",
    activeWeaponSet: 1,
    equipped
  };
}

function renderStageWithAnimeLayers({ cls, profile, data, isLocked = false }) {
  const fallbackArt = renderClassSelectStageArt(cls, isLocked);
  if (isLocked || !profile) return fallbackArt;
  const accent = cls.themeColor || "#e3963e";
  const layerHtml = renderModularCharacterCanvasHtml({
    profile,
    data,
    flipX: false,
    flutter: true,
    className: "modular-char-canvas sprite-idle-breathe",
    alt: cls.name,
    fallbackHtml: renderHeroPreviewLayers({
      classId: cls.id,
      profile,
      data,
      alt: cls.name,
      fallbackHtml: fallbackArt
    })
  });
  return `
    <div class="cs-art-stage cs-anime-stage" id="cs-hero-stage" title="터치하면 전투 자세를 취합니다">
      <div class="cs-spotlight" style="--cs-accent:${accent};"></div>
      <div class="cs-hero-figure cs-anime-figure">
        <div class="sprite-ground-shadow cs-stage-shadow" aria-hidden="true"></div>
        ${layerHtml}
      </div>
    </div>
  `;
}

function renderGenderSelectorHtml(activeGender, modeTag = "create") {
  const g = activeGender === "female" ? "female" : "male";
  return `
    <div class="cs-gender-toggle" role="radiogroup" aria-label="캐릭터 성별 선택" data-gender-mode="${modeTag}">
      <button
        type="button"
        class="cs-gender-btn ${g === "male" ? "selected" : ""}"
        data-select-gender="male"
        aria-checked="${g === "male" ? "true" : "false"}"
      >
        ♂ 남자
      </button>
      <button
        type="button"
        class="cs-gender-btn ${g === "female" ? "selected" : ""}"
        data-select-gender="female"
        aria-checked="${g === "female" ? "true" : "false"}"
      >
        ♀ 여자
      </button>
    </div>
  `;
}

function getCreatePreviewStats(cls, data) {
  const eqIds = [cls.starter.weapon, cls.starter.offhand, cls.starter.chest || cls.starter.armor];
  const items = eqIds.map((id) => data.itemMap[id]).filter(Boolean);
  const bonusHp = items.reduce((sum, it) => sum + (it.bonusHp || 0), 0);
  const deckCount = 2 + items.reduce((sum, it) => sum + (it.cards ? it.cards.length : 0), 0);
  const skills = (cls.skills || []).map((sid) => data.skillMap[sid]).filter(Boolean);

  return {
    items,
    maxHp: cls.baseHp + bonusHp,
    deckCount,
    skills
  };
}

function renderRosterMode({
  root,
  account,
  data,
  uiState,
  from,
  onStateChange,
  onEnterLobby,
  onChangeGender,
  onDeleteCharacter,
  animateEnter = false,
  onBack
}) {
  const chars = account.characters || [];
  const activeChar = chars.find((c) => c.id === uiState.selectedCharId) || chars[0];
  const cls = data.classMap[activeChar.classId] || data.classes[0];
  const themeKey = cls.themeKey || "iron";
  const accent = cls.themeColor || "#e3963e";
  const maxHp = calcBaseMaxHp(activeChar, data);
  const deckCount = buildEquipmentDeckIds(activeChar, data).length;
  const hideoutLv = getTotalHideoutLevel(activeChar);
  const canCreateMore = chars.length < MAX_CHARACTER_SLOTS;

  const eqItems = [
    { label: "무기", item: getEquippedSlotInstance(activeChar, "weapon", data) },
    { label: "보조", item: getEquippedSlotInstance(activeChar, "offhand", data) },
    { label: "가슴", item: getEquippedSlotInstance(activeChar, "chest", data) }
  ].filter((x) => x.item);

  const totalMats = Object.values(activeChar.materials || {}).reduce((s, n) => s + (Number(n) || 0), 0);
  const backLabel = from === "lobby" ? "← 은신처로" : "← 로그인으로";

  root.innerHTML = `
    <div class="cs-stage theme-${themeKey} ${animateEnter ? "fx-enter" : ""}" style="--cs-accent:${accent};">
      <div class="cs-top-ribbon">
        <div class="cs-ribbon-left">
          <span class="cs-step-tag">CHARACTER ROSTER (${chars.length}/${MAX_CHARACTER_SLOTS})</span>
          <span class="cs-ribbon-sub">캐릭터마다 골드·장비·하이드아웃·재료 데이터가 독립 저장됩니다</span>
        </div>
        <div class="cs-ribbon-actions">
          ${
            canCreateMore
              ? `<button id="btn-top-create" class="btn-primary cs-mini-btn">+ 새 캐릭터 생성</button>`
              : `<span class="badge">슬롯 가득 참 (${MAX_CHARACTER_SLOTS}/${MAX_CHARACTER_SLOTS})</span>`
          }
          <button id="btn-delete-char" class="btn-danger cs-mini-btn" title="현재 선택한 캐릭터 삭제">🗑️ 삭제</button>
        </div>
      </div>

      <div class="cs-main-grid">
        <section class="cs-info-col">
          <div class="cs-title-row">
            <span class="cs-epithet">${cls.icon} ${cls.name} · ${cls.title || cls.role}</span>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              ${renderGenderSelectorHtml(activeChar.gender || "male", "roster")}
              <span class="cs-current-pill">🏰 하이드아웃 Lv.${hideoutLv}</span>
            </div>
          </div>
          <h2 class="cs-class-name">${escapeAttr(activeChar.name)}</h2>
          <div class="cs-class-role">
            탈출 🌀 ${activeChar.runsCleared}회 · 사망 💀 ${activeChar.runsFailed}회 · 최고 도달 ${activeChar.questStats?.deepestFloor || 1}층
          </div>

          <div class="cs-stat-strip">
            <div class="cs-stat-box">
              <span class="cs-stat-label">최대 체력</span>
              <strong class="cs-stat-val" style="color:#4ade80;">❤️ ${maxHp}</strong>
            </div>
            <div class="cs-stat-box">
              <span class="cs-stat-label">보유 골드</span>
              <strong class="cs-stat-val" style="color:var(--accent-torch);">💰 ${activeChar.gold}G</strong>
            </div>
            <div class="cs-stat-box">
              <span class="cs-stat-label">현재 덱</span>
              <strong class="cs-stat-val">🃏 ${deckCount}장</strong>
            </div>
            <div class="cs-stat-box">
              <span class="cs-stat-label">보유 재료</span>
              <strong class="cs-stat-val">⛏️ ${totalMats}개</strong>
            </div>
          </div>

          <div class="cs-loadout-section">
            <div class="cs-section-label">장착 중인 장비 (창고 ${activeChar.stash.length}점 보유)</div>
            <div class="cs-relic-row">
              ${eqItems
                .map(
                  ({ label, item }) => `
                  <div class="cs-relic-card" title="${item.desc}">
                    <div class="cs-relic-slot">${label} · ${item.cards.length}장</div>
                    <div class="cs-relic-name rarity-${item.rarity}">${item.name}</div>
                  </div>
                `
                )
                .join("")}
            </div>
          </div>

          <div class="cs-skills-section">
            <div class="cs-section-label">보유 재료 현황</div>
            <div class="cs-skill-chips">
              ${data.materials
                .map((m) => {
                  const cnt = (activeChar.materials && activeChar.materials[m.id]) || 0;
                  return `<span class="cs-skill-chip" title="${m.name}">${m.icon} ${m.name.split(" ")[0]} <strong>${cnt}</strong></span>`;
                })
                .join("")}
            </div>
          </div>
        </section>

        <section class="cs-hero-col">
          ${renderStageWithAnimeLayers({ cls, profile: activeChar, data, isLocked: false })}
          <div class="cs-oath-quote">"${cls.oathQuote || cls.desc}"</div>
        </section>
      </div>

      <footer class="cs-bottom-bar">
        <button id="btn-cs-back" class="cs-back-btn">${backLabel}</button>

        <div class="cs-portrait-dock" role="listbox" aria-label="보유 캐릭터 목록">
          ${chars
            .map((ch) => {
              const chCls = data.classMap[ch.classId] || data.classes[0];
              const isSel = ch.id === activeChar.id;
              return `
                <button
                  class="cs-portrait-btn ${isSel ? "selected" : ""}"
                  style="--slot-accent:${chCls.themeColor || "#e3963e"};"
                  data-select-char="${ch.id}"
                  data-theme-key="${chCls.themeKey || "iron"}"
                  role="option"
                  aria-selected="${isSel ? "true" : "false"}"
                  title="${escapeAttr(ch.name)} (${chCls.name} · ${ch.gold}G)"
                >
                  ${isSel ? '<span class="cs-select-arrow" aria-hidden="true">▼</span>' : ""}
                  <div class="cs-portrait-frame">
                    ${renderModularPortraitHtml({ classId: chCls.id, gender: ch.gender || "male", locked: false, alt: ch.name, fallbackHtml: renderClassPortraitSvg(chCls, false) })}
                    <span class="cs-slot-lv-tag">${ch.gold}G</span>
                  </div>
                  <span class="cs-portrait-name">${escapeAttr(ch.name)}</span>
                </button>
              `;
            })
            .join("")}

          ${
            canCreateMore
              ? `
              <button
                class="cs-portrait-btn cs-create-slot-btn"
                style="--slot-accent:#e3963e;"
                id="btn-dock-create"
                title="새 직업 캐릭터 생성"
              >
                <div class="cs-portrait-frame cs-plus-frame">
                  <span class="cs-plus-icon">＋</span>
                </div>
                <span class="cs-portrait-name">새 캐릭터</span>
              </button>
            `
              : ""
          }
        </div>

        <button id="btn-cs-confirm" class="btn-primary cs-confirm-btn btn-shine btn-deploy-pulse">
          ⚔️ ${escapeAttr(activeChar.name)} 입장
        </button>
      </footer>
    </div>
  `;

  root.querySelector("#btn-cs-back").addEventListener("click", () => {
    soundFx.playClick();
    detachClassSelectListeners();
    onBack();
  });

  mountModularCanvases(root);
  bindHeroLayerLoaders(root);

  root.querySelectorAll("[data-select-gender]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextGender = btn.dataset.selectGender === "female" ? "female" : "male";
      if ((activeChar.gender || "male") === nextGender) return;
      soundFx.playClick();
      if (onChangeGender) {
        onChangeGender(activeChar.id, nextGender);
      }
    });
  });

  const openCreateMode = () => {
    soundFx.playClick();
    const defaultCls = data.classes[0];
    uiState.mode = "create";
    uiState.selectedClassId = defaultCls.id;
    uiState.draftGender = uiState.draftGender || "male";
    uiState.draftName =
      (defaultCls.suggestedNames && defaultCls.suggestedNames[chars.length % defaultCls.suggestedNames.length]) || "";
    onStateChange();
  };

  const topCreateBtn = root.querySelector("#btn-top-create");
  if (topCreateBtn) topCreateBtn.addEventListener("click", openCreateMode);
  const dockCreateBtn = root.querySelector("#btn-dock-create");
  if (dockCreateBtn) dockCreateBtn.addEventListener("click", openCreateMode);

  root.querySelector("#btn-delete-char").addEventListener("click", () => {
    soundFx.playClick();
    onDeleteCharacter(activeChar);
  });

  root.querySelectorAll("[data-select-char]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextId = btn.dataset.selectChar;
      if (nextId === activeChar.id) return;
      soundFx.playClassSelect(btn.dataset.themeKey);
      uiState.selectedCharId = nextId;
      onStateChange();
    });
  });

  root.querySelector("#btn-cs-confirm").addEventListener("click", () => {
    soundFx.playConfirmOath();
    detachClassSelectListeners();
    onEnterLobby(activeChar.id);
  });

  const stageEl = root.querySelector("#cs-hero-stage");
  if (stageEl) {
    stageEl.addEventListener("click", () => {
      soundFx.playSteel();
      stageEl.classList.remove("flourish");
      void stageEl.offsetWidth;
      stageEl.classList.add("flourish");
    });
  }

  activeKeyHandler = (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    const idx = chars.findIndex((c) => c.id === activeChar.id);
    if (e.key === "ArrowRight" && chars.length > 1) {
      e.preventDefault();
      const next = chars[(idx + 1) % chars.length];
      const nextCls = data.classMap[next.classId] || data.classes[0];
      soundFx.playClassSelect(nextCls.themeKey);
      uiState.selectedCharId = next.id;
      onStateChange();
    } else if (e.key === "ArrowLeft" && chars.length > 1) {
      e.preventDefault();
      const prev = chars[(idx - 1 + chars.length) % chars.length];
      const prevCls = data.classMap[prev.classId] || data.classes[0];
      soundFx.playClassSelect(prevCls.themeKey);
      uiState.selectedCharId = prev.id;
      onStateChange();
    } else if (e.key === "Enter") {
      e.preventDefault();
      soundFx.playConfirmOath();
      detachClassSelectListeners();
      onEnterLobby(activeChar.id);
    }
  };
  window.addEventListener("keydown", activeKeyHandler);
}

function renderCreateMode({
  root,
  account,
  data,
  uiState,
  from,
  onStateChange,
  onCreateCharacter,
  animateEnter = false,
  onBack
}) {
  const hasExistingChars = account.characters.length > 0;
  const roster = [
    ...data.classes.map((c) => ({ ...c, locked: false })),
    ...(data.upcomingClasses || []).map((c) => ({ ...c, locked: true }))
  ];

  const activeCls = roster.find((c) => c.id === uiState.selectedClassId) || roster[0];
  const isLocked = Boolean(activeCls.locked);
  const themeKey = activeCls.themeKey || "iron";
  const accent = activeCls.themeColor || "#e3963e";

  const suggestedList = activeCls.suggestedNames || [activeCls.name];
  const defaultDraft = uiState.draftName ?? suggestedList[0] ?? "";
  const draftGender = uiState.draftGender === "female" ? "female" : "male";
  const previewProfile = isLocked ? null : buildCreatePreviewProfile(activeCls, draftGender, data);

  let detailHtml = "";
  if (!isLocked) {
    const stats = getCreatePreviewStats(activeCls, data);
    const slotLabelMap = { weapon: "주무기", offhand: "보조", chest: "갑옷" };
    detailHtml = `
      <div class="cs-stat-strip">
        <div class="cs-stat-box">
          <span class="cs-stat-label">시작 체력</span>
          <strong class="cs-stat-val" style="color:#4ade80;">❤️ ${stats.maxHp}</strong>
        </div>
        <div class="cs-stat-box">
          <span class="cs-stat-label">시작 자금</span>
          <strong class="cs-stat-val" style="color:var(--accent-torch);">💰 ${activeCls.startingGold ?? 90}G</strong>
        </div>
        <div class="cs-stat-box">
          <span class="cs-stat-label">전용 카드 풀</span>
          <strong class="cs-stat-val">🃏 ${getClassRewardPool(activeCls.id, data).length}종</strong>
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
        <div class="cs-section-label">직업 전용 초기 지급품 (${activeCls.starterSummary || "기본 세트"})</div>
        <div class="cs-relic-row">
          ${stats.items
            .map(
              (it, idx) => `
              <div class="cs-relic-card" title="${it.desc}">
                <div class="cs-relic-slot">${slotLabelMap[it.slot] || "장비"} · ${it.cards.length}장</div>
                <div class="cs-relic-name rarity-${it.rarity}">${it.name}</div>
              </div>
            `
            )
            .join("")}
        </div>
      </div>

      <div class="cs-name-bar">
        ${renderGenderSelectorHtml(draftGender, "create")}
        <input
          id="cs-char-name"
          type="text"
          maxlength="14"
          placeholder="모험가 이름 입력"
          value="${escapeAttr(defaultDraft)}"
        />
        <button type="button" id="btn-random-name" class="cs-dice-btn" title="추천 이름 변경">🎲</button>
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

  const backLabel = hasExistingChars
    ? "← 내 캐릭터"
    : from === "lobby"
    ? "← 은신처로"
    : "← 로그인으로";

  const confirmLabel = isLocked
    ? "🔒 준비 중인 직업"
    : `⚔️ ${activeCls.name} 생성 · 입장`;

  root.innerHTML = `
    <div class="cs-stage theme-${themeKey} ${animateEnter ? "fx-enter" : ""}" style="--cs-accent:${accent};">
      <div class="cs-top-ribbon">
        <div class="cs-ribbon-left">
          <span class="cs-step-tag">CREATE CHARACTER</span>
          <span class="cs-ribbon-sub">새 캐릭터의 직업을 선택하세요 — 직업마다 시작 자금·창고·하이드아웃 재료가 다릅니다</span>
        </div>
        <span class="cs-key-hint hide-narrow">◀ ▶ 직업 전환 · Enter 생성</span>
      </div>

      <div class="cs-main-grid">
        <section class="cs-info-col">
          <div class="cs-title-row">
            <span class="cs-epithet">${activeCls.title || activeCls.role}</span>
            <span class="badge cs-diff-badge">${activeCls.difficulty || "플레이 가능"}</span>
          </div>
          <h2 class="cs-class-name">${activeCls.icon} ${activeCls.name}</h2>
          <div class="cs-class-role">${activeCls.role}</div>
          ${detailHtml}
        </section>

        <section class="cs-hero-col">
          ${renderStageWithAnimeLayers({ cls: activeCls, profile: previewProfile, data, isLocked })}
          <div class="cs-oath-quote">"${activeCls.oathQuote || activeCls.desc}"</div>
        </section>
      </div>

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
                    ${renderModularPortraitHtml({ classId: c.id, gender: draftGender, locked: c.locked, alt: c.name, fallbackHtml: renderClassPortraitSvg(c, c.locked) })}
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

  mountModularCanvases(root);
  bindHeroLayerLoaders(root);

  root.querySelectorAll("[data-select-gender]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextGender = btn.dataset.selectGender === "female" ? "female" : "male";
      if (uiState.draftGender === nextGender) return;
      soundFx.playClick();
      uiState.draftGender = nextGender;
      onStateChange();
    });
  });

  const nameInput = root.querySelector("#cs-char-name");
  if (nameInput) {
    nameInput.addEventListener("input", () => {
      uiState.draftName = nameInput.value;
    });
  }

  const diceBtn = root.querySelector("#btn-random-name");
  if (diceBtn && nameInput) {
    diceBtn.addEventListener("click", () => {
      soundFx.playClick();
      const pool = activeCls.suggestedNames || [activeCls.name];
      const curIdx = pool.indexOf(nameInput.value.trim());
      const nextName = pool[(curIdx + 1) % pool.length];
      nameInput.value = nextName;
      uiState.draftName = nextName;
    });
  }

  root.querySelector("#btn-cs-back").addEventListener("click", () => {
    soundFx.playClick();
    if (hasExistingChars) {
      uiState.mode = "roster";
      onStateChange();
    } else {
      detachClassSelectListeners();
      onBack();
    }
  });

  root.querySelectorAll("[data-select-class]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextId = btn.dataset.selectClass;
      if (nextId === activeCls.id) return;
      soundFx.playClassSelect(btn.dataset.themeKey);
      uiState.selectedClassId = nextId;
      const nextCls = data.classMap[nextId];
      if (nextCls && nextCls.suggestedNames) {
        uiState.draftName = nextCls.suggestedNames[0];
      }
      onStateChange();
    });
  });

  const submitCreate = () => {
    if (isLocked) return;
    soundFx.playConfirmOath();
    detachClassSelectListeners();
    const finalName = nameInput ? nameInput.value.trim() : uiState.draftName;
    onCreateCharacter(activeCls.id, finalName, uiState.draftGender === "female" ? "female" : "male");
  };

  const confirmBtn = root.querySelector("#btn-cs-confirm");
  if (confirmBtn && !isLocked) {
    confirmBtn.addEventListener("click", submitCreate);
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
    const inInput = e.target && e.target.tagName === "INPUT";
    if (e.key === "Enter" && !isLocked) {
      e.preventDefault();
      submitCreate();
      return;
    }
    if (inInput) return;
    const idx = roster.findIndex((c) => c.id === activeCls.id);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = roster[(idx + 1) % roster.length];
      soundFx.playClassSelect(next.locked ? "locked" : next.themeKey);
      uiState.selectedClassId = next.id;
      if (!next.locked && next.suggestedNames) uiState.draftName = next.suggestedNames[0];
      onStateChange();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = roster[(idx - 1 + roster.length) % roster.length];
      soundFx.playClassSelect(prev.locked ? "locked" : prev.themeKey);
      uiState.selectedClassId = prev.id;
      if (!prev.locked && prev.suggestedNames) uiState.draftName = prev.suggestedNames[0];
      onStateChange();
    }
  };
  window.addEventListener("keydown", activeKeyHandler);
}

export function renderClassSelect(params) {
  detachClassSelectListeners();
  params.root.classList.add("hub-fit");

  const hasChars = params.account && params.account.characters.length > 0;
  const effectiveMode = !hasChars ? "create" : params.uiState.mode || "roster";
  params.uiState.mode = effectiveMode;

  if (effectiveMode === "roster") {
    renderRosterMode(params);
  } else {
    renderCreateMode(params);
  }
}
