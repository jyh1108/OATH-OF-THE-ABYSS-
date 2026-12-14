/**
 * 직업별 애니메이션 다크 판타지 SVG 일러스트 + 회전 룬 마법진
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

function renderIronMercenarySvg() {
  return `
    <svg class="hero-svg" viewBox="0 0 200 200" aria-label="철갑 용병">
      <defs>
        <linearGradient id="steelGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#8b95a8" />
          <stop offset="50%" stop-color="#4c5363" />
          <stop offset="100%" stop-color="#252934" />
        </linearGradient>
        <linearGradient id="crimsonCape" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8f2424" />
          <stop offset="100%" stop-color="#3b0d12" />
        </linearGradient>
        <linearGradient id="bladeGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f3f4f6" />
          <stop offset="55%" stop-color="#9ca3af" />
          <stop offset="100%" stop-color="#4b5563" />
        </linearGradient>
      </defs>

      <!-- 바닥 그림자 -->
      <ellipse cx="100" cy="176" rx="52" ry="11" fill="rgba(0,0,0,0.65)" />

      <!-- 펄럭이는 붉은 망토 -->
      <path class="svg-cloak" d="M68 78 L42 164 Q80 176 105 166 L146 160 L130 78 Z" fill="url(#crimsonCape)" stroke="#59151a" stroke-width="2" />

      <!-- 오른손 대검 -->
      <g class="svg-weapon">
        <polygon points="150,24 158,36 144,126 135,124" fill="url(#bladeGrad)" stroke="#e5e7eb" stroke-width="0.9" />
        <rect x="124" y="121" width="32" height="6" rx="2" transform="rotate(9 140 124)" fill="#c28e42" stroke="#523714" />
        <rect x="135" y="127" width="7" height="19" rx="2" transform="rotate(9 138 136)" fill="#4a2818" />
        <circle cx="137" cy="149" r="5" fill="#d4a04b" />
      </g>

      <!-- 몸통 & 투구 호흡 레이어 -->
      <g class="svg-breathe">
        <!-- 하체 판금 -->
        <path d="M77 132 L72 172 L91 172 L96 144 L104 144 L109 172 L128 172 L123 132 Z" fill="#2c303d" stroke="#565e73" stroke-width="1.5" />
        <!-- 흉갑 -->
        <path d="M64 80 L136 80 L127 136 L73 136 Z" fill="url(#steelGrad)" stroke="#9ca3af" stroke-width="1.5" />
        <path d="M100 84 L100 132 M78 96 L122 96" stroke="#c28e42" stroke-width="2" opacity="0.7" />
        <!-- 어깨 견갑 -->
        <path d="M52 86 Q64 68 82 78 L76 98 Q58 100 52 86 Z" fill="url(#steelGrad)" stroke="#b6becf" stroke-width="1.4" />
        <path d="M148 86 Q136 68 118 78 L124 98 Q142 100 148 86 Z" fill="url(#steelGrad)" stroke="#b6becf" stroke-width="1.4" />
        <!-- 고딕 기사 투구 -->
        <path d="M78 52 Q100 28 122 52 L120 79 Q100 87 80 79 Z" fill="url(#steelGrad)" stroke="#cbd5e1" stroke-width="1.5" />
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

function renderShadowRaiderSvg() {
  return `
    <svg class="hero-svg" viewBox="0 0 200 200" aria-label="그림자 약탈자">
      <defs>
        <linearGradient id="cloakDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2c233d" />
          <stop offset="60%" stop-color="#191424" />
          <stop offset="100%" stop-color="#0b0910" />
        </linearGradient>
        <linearGradient id="venomEdge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#d9f99d" />
          <stop offset="55%" stop-color="#84cc16" />
          <stop offset="100%" stop-color="#365314" />
        </linearGradient>
      </defs>

      <!-- 바닥 그림자 + 어둠 안개 -->
      <ellipse cx="100" cy="176" rx="50" ry="10" fill="rgba(0,0,0,0.7)" />
      <path class="svg-wisp" d="M50 156 Q72 140 96 156 T152 152" fill="none" stroke="#a78bfa" stroke-width="3" opacity="0.35" stroke-linecap="round" />

      <!-- 흩날리는 그림자 망토 -->
      <path class="svg-cloak" d="M70 76 L38 158 L62 150 L74 166 L100 154 L126 168 L138 152 L160 158 L130 76 Z" fill="url(#cloakDark)" stroke="#4c3d69" stroke-width="1.5" />

      <!-- 왼손 독단검 -->
      <g class="svg-weapon-alt">
        <path d="M44 102 Q34 122 50 144 Q54 124 62 110 Z" fill="url(#venomEdge)" stroke="#bef264" stroke-width="0.9" />
        <rect x="52" y="102" width="14" height="5" rx="2" transform="rotate(-32 59 104)" fill="#4c3d69" />
      </g>

      <!-- 오른손 암살 단검 -->
      <g class="svg-weapon">
        <path d="M156 96 Q168 118 148 144 Q146 122 138 108 Z" fill="url(#venomEdge)" stroke="#bef264" stroke-width="0.9" />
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
        <path d="M70 76 Q74 30 100 28 Q126 30 130 76 Q116 86 100 84 Q84 86 70 76 Z" fill="url(#cloakDark)" stroke="#6d5a91" stroke-width="1.6" />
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

export function renderHeroAltarArt(classId) {
  const isRogue = classId === "shadow_raider";
  const accent = isRogue ? "#a78bfa" : "#e3963e";
  const svg = isRogue ? renderShadowRaiderSvg() : renderIronMercenarySvg();

  return `
    <div class="hero-svg-wrap" id="hero-svg-wrap" title="터치하면 전투 자세를 취합니다">
      ${renderRuneRings(accent)}
      <span class="altar-brazier left"></span>
      <span class="altar-brazier right"></span>
      ${svg}
    </div>
  `;
}
