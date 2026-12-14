/**
 * 직업별 애니메이션 다크 판타지 SVG 일러스트 + 회전 룬 마법진
 * - 로비 은신처 제단용(renderHeroAltarArt)
 * - 캐릭터 선택 풀 스테이지용(renderClassSelectStageArt)
 * - 하단 초상화 선택 독용(renderClassPortraitSvg)
 */
function renderRuneRings(accentColor) {
  return `
    <svg class="hero-rune-ring" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="94" fill="none" stroke="${accentColor}" stroke-width="1.2" stroke-dasharray="6 8" />
      <circle cx="100" cy="100" r="84" fill="none" stroke="${accentColor}" stroke-width="0.7" opacity="0.55" />
      <polygon points="100,8 104,17 96,17" fill="${accentColor}" />
      <polygon points="100,192 104,183 96,183" fill="${accentColor}" />
      <polygon points="8,100 17,96 17,104" fill="${accentColor}" />
      <polygon points="192,100 183,96 183,104" fill="${accentColor}" />
    </svg>
    <svg class="hero-rune-ring-inner" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="72" fill="none" stroke="${accentColor}" stroke-width="1" stroke-dasharray="14 10" />
    </svg>
  `;
}

function renderIronMercenarySvg(p = "m") {
  return `
    <svg class="hero-svg" viewBox="0 0 200 200" aria-label="철갑 용병">
      <defs>
        <linearGradient id="${p}_steelGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#8b95a8" />
          <stop offset="50%" stop-color="#4c5363" />
          <stop offset="100%" stop-color="#252934" />
        </linearGradient>
        <linearGradient id="${p}_crimsonCape" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8f2424" />
          <stop offset="100%" stop-color="#3b0d12" />
        </linearGradient>
        <linearGradient id="${p}_bladeGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f3f4f6" />
          <stop offset="55%" stop-color="#9ca3af" />
          <stop offset="100%" stop-color="#4b5563" />
        </linearGradient>
      </defs>

      <!-- 바닥 그림자 -->
      <ellipse cx="100" cy="176" rx="52" ry="11" fill="rgba(0,0,0,0.65)" />

      <!-- 펄럭이는 붉은 망토 -->
      <path class="svg-cloak" d="M68 78 L42 164 Q80 176 105 166 L146 160 L130 78 Z" fill="url(#${p}_crimsonCape)" stroke="#59151a" stroke-width="2" />

      <!-- 오른손 대검 -->
      <g class="svg-weapon">
        <polygon points="150,24 158,36 144,126 135,124" fill="url(#${p}_bladeGrad)" stroke="#e5e7eb" stroke-width="0.9" />
        <rect x="124" y="121" width="32" height="6" rx="2" transform="rotate(9 140 124)" fill="#c28e42" stroke="#523714" />
        <rect x="135" y="127" width="7" height="19" rx="2" transform="rotate(9 138 136)" fill="#4a2818" />
        <circle cx="137" cy="149" r="5" fill="#d4a04b" />
      </g>

      <!-- 몸통 & 투구 호흡 레이어 -->
      <g class="svg-breathe">
        <!-- 하체 판금 -->
        <path d="M77 132 L72 172 L91 172 L96 144 L104 144 L109 172 L128 172 L123 132 Z" fill="#2c303d" stroke="#565e73" stroke-width="1.5" />
        <!-- 흉갑 -->
        <path d="M64 80 L136 80 L127 136 L73 136 Z" fill="url(#${p}_steelGrad)" stroke="#9ca3af" stroke-width="1.5" />
        <path d="M100 84 L100 132 M78 96 L122 96" stroke="#c28e42" stroke-width="2" opacity="0.7" />
        <!-- 어깨 견갑 -->
        <path d="M52 86 Q64 68 82 78 L76 98 Q58 100 52 86 Z" fill="url(#${p}_steelGrad)" stroke="#b6becf" stroke-width="1.4" />
        <path d="M148 86 Q136 68 118 78 L124 98 Q142 100 148 86 Z" fill="url(#${p}_steelGrad)" stroke="#b6becf" stroke-width="1.4" />
        <!-- 고딕 기사 투구 -->
        <path d="M78 52 Q100 28 122 52 L120 79 Q100 87 80 79 Z" fill="url(#${p}_steelGrad)" stroke="#cbd5e1" stroke-width="1.5" />
        <path d="M100 35 L100 82" stroke="#d4a04b" stroke-width="2" />
        <!-- 바이저 슬릿 & 빛나는 눈 -->
        <rect x="84" y="57" width="32" height="6" rx="2" fill="#0d0b10" />
        <g class="svg-glow-eye" color="#f59e0b">
          <rect x="89" y="59" width="8" height="2.4" rx="1" fill="#fbbf24" />
          <rect x="103" y="59" width="8" height="2.4" rx="1" fill="#fbbf24" />
        </g>
      </g>

      <!-- 왼손 대형 방패 -->
      <g class="svg-weapon-alt">
        <path d="M40 94 L78 94 L75 138 Q59 156 43 138 Z" fill="#2a2d3a" stroke="#c28e42" stroke-width="2.4" />
        <path d="M59 102 L59 141 M47 116 L71 116" stroke="#e3963e" stroke-width="2.2" opacity="0.85" />
      </g>
    </svg>
  `;
}

function renderShadowRaiderSvg(p = "r") {
  return `
    <svg class="hero-svg" viewBox="0 0 200 200" aria-label="그림자 약탈자">
      <defs>
        <linearGradient id="${p}_cloakDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2c233d" />
          <stop offset="60%" stop-color="#191424" />
          <stop offset="100%" stop-color="#0b0910" />
        </linearGradient>
        <linearGradient id="${p}_venomEdge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#d9f99d" />
          <stop offset="55%" stop-color="#84cc16" />
          <stop offset="100%" stop-color="#365314" />
        </linearGradient>
      </defs>

      <!-- 바닥 그림자 + 어둠 안개 -->
      <ellipse cx="100" cy="176" rx="50" ry="10" fill="rgba(0,0,0,0.7)" />
      <path class="svg-wisp" d="M50 156 Q72 140 96 156 T152 152" fill="none" stroke="#a78bfa" stroke-width="3" opacity="0.35" stroke-linecap="round" />

      <!-- 흩날리는 그림자 망토 -->
      <path class="svg-cloak" d="M70 76 L38 158 L62 150 L74 166 L100 154 L126 168 L138 152 L160 158 L130 76 Z" fill="url(#${p}_cloakDark)" stroke="#4c3d69" stroke-width="1.5" />

      <!-- 왼손 독단검 -->
      <g class="svg-weapon-alt">
        <path d="M44 102 Q34 122 50 144 Q54 124 62 110 Z" fill="url(#${p}_venomEdge)" stroke="#bef264" stroke-width="0.9" />
        <rect x="52" y="102" width="14" height="5" rx="2" transform="rotate(-32 59 104)" fill="#4c3d69" />
      </g>

      <!-- 오른손 암살 단검 -->
      <g class="svg-weapon">
        <path d="M156 96 Q168 118 148 144 Q146 122 138 108 Z" fill="url(#${p}_venomEdge)" stroke="#bef264" stroke-width="0.9" />
        <rect x="134" y="100" width="14" height="5" rx="2" transform="rotate(32 141 102)" fill="#4c3d69" />
      </g>

      <!-- 몸통 & 두건 호흡 레이어 -->
      <g class="svg-breathe">
        <!-- 가죽 외투 -->
        <path d="M72 82 L128 82 L120 142 L80 142 Z" fill="#211c2e" stroke="#5b4d78" stroke-width="1.4" />
        <path d="M76 92 L122 128 M124 92 L78 128" stroke="#8c6d3b" stroke-width="2.2" opacity="0.75" />
        <!-- 허리띠 & 독병 -->
        <rect x="78" y="124" width="44" height="7" rx="2" fill="#3a281d" stroke="#8c6d3b" />
        <circle cx="88" cy="133" r="4" fill="#84cc16" />
        <circle cx="112" cy="133" r="4" fill="#a78bfa" />
        <!-- 깊은 암살자 두건 -->
        <path d="M70 76 Q74 30 100 28 Q126 30 130 76 Q116 86 100 84 Q84 86 70 76 Z" fill="url(#${p}_cloakDark)" stroke="#6d5a91" stroke-width="1.6" />
        <!-- 얼굴 어둠 & 복면 -->
        <ellipse cx="100" cy="60" rx="18" ry="19" fill="#09070d" />
        <path d="M84 64 Q100 73 116 64 L114 78 Q100 83 86 78 Z" fill="#292138" />
        <!-- 빛나는 도적 눈빛 -->
        <g class="svg-glow-eye" color="#a78bfa">
          <polygon points="88,57 96,59 89,61" fill="#c4b5fd" />
          <polygon points="112,57 104,59 111,61" fill="#c4b5fd" />
        </g>
      </g>
    </svg>
  `;
}

function renderLockedSilhouetteSvg(classId, accent) {
  const isArcane = classId === "abyss_runecaster";
  return `
    <svg class="hero-svg locked-hero-svg" viewBox="0 0 200 200" aria-label="봉인된 직업 실루엣">
      <ellipse cx="100" cy="176" rx="48" ry="10" fill="rgba(0,0,0,0.75)" />
      <!-- 봉인 실루엣 몸체 -->
      <g class="svg-breathe" opacity="0.88">
        ${
          isArcane
            ? `
          <path d="M62 168 L74 86 Q100 66 126 86 L138 168 Z" fill="#101320" stroke="${accent}" stroke-width="1.3" stroke-opacity="0.45" />
          <path d="M76 74 Q100 22 124 74 Z" fill="#0c0f1a" stroke="${accent}" stroke-width="1.3" stroke-opacity="0.55" />
          <!-- 룬 지팡이 실루엣 -->
          <line x1="146" y1="38" x2="138" y2="168" stroke="${accent}" stroke-width="3" stroke-opacity="0.55" />
          <circle cx="147" cy="36" r="10" fill="none" stroke="${accent}" stroke-width="1.8" stroke-dasharray="3 3" />
        `
            : `
          <path d="M60 168 L68 84 L132 84 L140 168 Z" fill="#16141d" stroke="${accent}" stroke-width="1.3" stroke-opacity="0.45" />
          <path d="M78 44 Q100 24 122 44 L120 80 L80 80 Z" fill="#121018" stroke="${accent}" stroke-width="1.3" stroke-opacity="0.55" />
          <!-- 성전 망치 실루엣 -->
          <line x1="146" y1="42" x2="146" y2="168" stroke="${accent}" stroke-width="3.2" stroke-opacity="0.55" />
          <rect x="131" y="34" width="30" height="16" rx="3" fill="#1a1724" stroke="${accent}" stroke-width="1.5" stroke-opacity="0.6" />
        `
        }
      </g>
      <!-- 교차 봉인 사슬 -->
      <line x1="36" y1="54" x2="164" y2="146" stroke="${accent}" stroke-width="2" stroke-dasharray="7 5" opacity="0.45" />
      <line x1="164" y1="54" x2="36" y2="146" stroke="${accent}" stroke-width="2" stroke-dasharray="7 5" opacity="0.45" />
      <!-- 중앙 자물쇠 봉인 문양 -->
      <g class="svg-glow-eye" color="${accent}">
        <circle cx="100" cy="102" r="21" fill="rgba(10,9,16,0.9)" stroke="${accent}" stroke-width="1.8" />
        <path d="M92 100 V94 A8 8 0 0 1 108 94 V100" fill="none" stroke="${accent}" stroke-width="2.2" />
        <rect x="89" y="100" width="22" height="16" rx="3" fill="none" stroke="${accent}" stroke-width="2.2" />
        <circle cx="100" cy="108" r="2.3" fill="${accent}" />
      </g>
    </svg>
  `;
}

function renderClassBackdropScene(themeKey, accent) {
  if (themeKey === "shadow") {
    return `
      <svg class="cs-scene-bg" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <!-- 핏빛·자수정 초승달 -->
        <path d="M240 28 A34 34 0 1 0 268 78 A26 26 0 1 1 240 28 Z" fill="${accent}" opacity="0.24" />
        <!-- 고대 묘비 & 무너진 첨탑 실루엣 -->
        <path d="M0 260 L0 185 L28 172 L46 184 L58 148 L74 156 L84 210 L130 220 L218 214 L234 152 L252 142 L268 182 L292 168 L320 186 L320 260 Z" fill="rgba(10, 8, 16, 0.72)" />
        <path d="M36 226 Q110 202 184 224 T312 216" fill="none" stroke="#84cc16" stroke-width="2.2" opacity="0.22" />
      </svg>
    `;
  }
  if (themeKey === "sanctum" || themeKey === "arcane") {
    return `
      <svg class="cs-scene-bg" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d="M70 260 V110 Q160 22 250 110 V260" fill="none" stroke="${accent}" stroke-width="1.6" opacity="0.2" />
        <path d="M98 260 V124 Q160 56 222 124 V260" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="5 6" opacity="0.24" />
      </svg>
    `;
  }
  // iron (성채 아치 + 붉은 군기)
  return `
    <svg class="cs-scene-bg" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <!-- 고딕 성채 아치 실루엣 -->
      <path d="M36 260 V106 Q160 12 284 106 V260" fill="none" stroke="${accent}" stroke-width="2" opacity="0.2" />
      <!-- 좌우 찢어진 군기 깃발 -->
      <path d="M46 42 L74 42 L70 144 L60 128 L50 148 Z" fill="rgba(143, 36, 36, 0.34)" stroke="rgba(227, 150, 62, 0.32)" stroke-width="1" />
      <path d="M246 42 L274 42 L270 148 L260 130 L250 144 Z" fill="rgba(143, 36, 36, 0.34)" stroke="rgba(227, 150, 62, 0.32)" stroke-width="1" />
      <!-- 부서진 성벽 바닥 -->
      <path d="M0 260 L0 205 L54 196 L96 218 L224 218 L268 194 L320 206 L320 260 Z" fill="rgba(11, 9, 14, 0.72)" />
    </svg>
  `;
}

export function renderHeroAltarArt(classId) {
  const isRogue = classId === "shadow_raider";
  const accent = isRogue ? "#a78bfa" : "#e3963e";
  const svg = isRogue ? renderShadowRaiderSvg("altar_r") : renderIronMercenarySvg("altar_m");

  return `
    <div class="hero-svg-wrap" id="hero-svg-wrap" title="터치하면 전투 자세를 취합니다">
      ${renderRuneRings(accent)}
      <span class="altar-brazier left"></span>
      <span class="altar-brazier right"></span>
      ${svg}
    </div>
  `;
}

export function renderClassSelectStageArt(cls, isLocked = false) {
  const accent = cls.themeColor || "#e3963e";
  const themeKey = cls.themeKey || "iron";
  let heroSvg = "";
  if (isLocked) {
    heroSvg = renderLockedSilhouetteSvg(cls.id, accent);
  } else if (cls.id === "shadow_raider") {
    heroSvg = renderShadowRaiderSvg("cs_r");
  } else {
    heroSvg = renderIronMercenarySvg("cs_m");
  }

  return `
    <div class="cs-art-stage ${isLocked ? "is-locked" : ""}" id="cs-hero-stage" title="${isLocked ? "추후 업데이트 해금 예정" : "터치하면 전투 자세를 취합니다"}">
      ${renderClassBackdropScene(themeKey, accent)}
      <div class="cs-spotlight" style="--cs-accent:${accent};"></div>
      <div class="cs-hero-figure">
        ${renderRuneRings(accent)}
        ${!isLocked ? '<span class="altar-brazier left"></span><span class="altar-brazier right"></span>' : ""}
        ${heroSvg}
      </div>
    </div>
  `;
}

export function renderClassPortraitSvg(cls, isLocked = false) {
  const accent = cls.themeColor || "#e3963e";
  if (isLocked) {
    return `
      <svg class="cs-portrait-svg" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="2" y="2" width="60" height="60" rx="8" fill="#12101a" />
        <path d="M22 30 V24 A10 10 0 0 1 42 24 V30" fill="none" stroke="${accent}" stroke-width="2.6" opacity="0.8" />
        <rect x="19" y="30" width="26" height="20" rx="4" fill="#1b1826" stroke="${accent}" stroke-width="2.2" opacity="0.85" />
        <circle cx="32" cy="40" r="2.8" fill="${accent}" />
      </svg>
    `;
  }

  if (cls.id === "shadow_raider") {
    return `
      <svg class="cs-portrait-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="port_r_bg" cx="50%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#3a2859" />
            <stop offset="100%" stop-color="#0f0c17" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="64" height="64" fill="url(#port_r_bg)" />
        <path d="M12 58 Q14 14 32 10 Q50 14 52 58 Z" fill="#1c162b" stroke="#7c63a8" stroke-width="1.8" />
        <ellipse cx="32" cy="34" rx="13" ry="15" fill="#08060c" />
        <path d="M20 38 Q32 45 44 38 L42 52 Q32 56 22 52 Z" fill="#2c2240" />
        <polygon points="22,32 29,34 23,36" fill="#c4b5fd" />
        <polygon points="42,32 35,34 41,36" fill="#c4b5fd" />
        <path d="M48 42 L57 22 L52 46 Z" fill="#84cc16" opacity="0.9" />
      </svg>
    `;
  }

  return `
    <svg class="cs-portrait-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="port_m_bg" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#6b321e" />
          <stop offset="100%" stop-color="#120d14" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="64" height="64" fill="url(#port_m_bg)" />
      <path d="M10 64 L16 44 L48 44 L54 64 Z" fill="#7a1f1f" />
      <path d="M17 30 Q32 10 47 30 L45 51 Q32 58 19 51 Z" fill="#5b6375" stroke="#cbd5e1" stroke-width="1.8" />
      <path d="M32 15 L32 54" stroke="#e3963e" stroke-width="2.2" />
      <rect x="21" y="33" width="22" height="5.5" rx="2" fill="#0c0a10" />
      <rect x="24" y="34.5" width="6" height="2.4" rx="1" fill="#fbbf24" />
      <rect x="34" y="34.5" width="6" height="2.4" rx="1" fill="#fbbf24" />
    </svg>
  `;
}
