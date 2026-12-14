/**
 * 확장 4직업 애니메이션 다크 판타지 SVG 일러스트 & 초상화 모듈
 * - 성역의 심판관 (sanctum_inquisitor)
 * - 심연의 룬술사 (abyss_runecaster)
 * - 심연 추적자 (abyss_hunter)
 * - 핏빛 서약자 (blood_oathbound)
 */

export function renderSanctumInquisitorSvg(p = "sq") {
  return `
    <svg class="hero-svg" viewBox="0 0 200 200" aria-label="성역의 심판관">
      <defs>
        <linearGradient id="${p}_goldArmor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fef08a" />
          <stop offset="45%" stop-color="#ca8a04" />
          <stop offset="100%" stop-color="#422006" />
        </linearGradient>
        <linearGradient id="${p}_ivoryCloak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#d6d3d1" />
          <stop offset="60%" stop-color="#78716c" />
          <stop offset="100%" stop-color="#292524" />
        </linearGradient>
        <radialGradient id="${p}_holyFire" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fef9c3" />
          <stop offset="60%" stop-color="#facc15" />
          <stop offset="100%" stop-color="#ea580c" stop-opacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="100" cy="176" rx="52" ry="11" fill="rgba(0,0,0,0.68)" />

      <!-- 성전사의 잿빛 망토 -->
      <path class="svg-cloak" d="M66 78 L40 166 Q100 178 160 164 L134 78 Z" fill="url(#${p}_ivoryCloak)" stroke="#a16207" stroke-width="1.8" />

      <!-- 오른손 잿빛 성전 망치 -->
      <g class="svg-weapon">
        <line x1="146" y1="36" x2="138" y2="156" stroke="#78350f" stroke-width="5.5" stroke-linecap="round" />
        <rect x="124" y="28" width="44" height="22" rx="4" transform="rotate(6 146 39)" fill="url(#${p}_goldArmor)" stroke="#fef08a" stroke-width="1.3" />
        <circle cx="146" cy="39" r="14" fill="url(#${p}_holyFire)" opacity="0.65" />
        <path d="M146 31 L146 47 M138 39 L154 39" stroke="#fef9c3" stroke-width="2" />
      </g>

      <!-- 몸통 & 날개 투구 호흡 레이어 -->
      <g class="svg-breathe">
        <path d="M77 132 L72 172 L92 172 L96 144 L104 144 L108 172 L128 172 L123 132 Z" fill="#292524" stroke="#a16207" stroke-width="1.5" />
        <path d="M64 80 L136 80 L127 138 L73 138 Z" fill="url(#${p}_goldArmor)" stroke="#fef08a" stroke-width="1.4" />
        <!-- 성당 십자 문장 타바드 -->
        <path d="M88 86 L112 86 L108 148 L92 148 Z" fill="#f5f5f4" opacity="0.92" />
        <path d="M100 94 L100 132 M91 107 L109 107" stroke="#ca8a04" stroke-width="3" />
        <!-- 견갑 -->
        <path d="M50 86 Q64 66 82 78 L76 98 Q56 100 50 86 Z" fill="url(#${p}_goldArmor)" stroke="#fef08a" stroke-width="1.3" />
        <path d="M150 86 Q136 66 118 78 L124 98 Q144 100 150 86 Z" fill="url(#${p}_goldArmor)" stroke="#fef08a" stroke-width="1.3" />
        <!-- 날개 장식 성기사 투구 -->
        <path d="M76 50 L62 32 L74 60 Z" fill="#fef08a" stroke="#a16207" stroke-width="1.1" />
        <path d="M124 50 L138 32 L126 60 Z" fill="#fef08a" stroke="#a16207" stroke-width="1.1" />
        <path d="M78 52 Q100 26 122 52 L119 80 Q100 88 81 80 Z" fill="url(#${p}_goldArmor)" stroke="#fef9c3" stroke-width="1.5" />
        <rect x="85" y="57" width="30" height="5.5" rx="2" fill="#1c1917" />
        <g class="svg-glow-eye" color="#facc15">
          <rect x="89" y="58.5" width="8" height="2.6" rx="1" fill="#fef08a" />
          <rect x="103" y="58.5" width="8" height="2.6" rx="1" fill="#fef08a" />
        </g>
      </g>

      <!-- 왼손 불타는 성화 향로 -->
      <g class="svg-weapon-alt">
        <line x1="56" y1="98" x2="52" y2="122" stroke="#eab308" stroke-width="2" stroke-dasharray="3 2" />
        <polygon points="41,122 63,122 58,140 46,140" fill="url(#${p}_goldArmor)" stroke="#fef08a" stroke-width="1.2" />
        <circle cx="52" cy="119" r="9" fill="url(#${p}_holyFire)" />
      </g>
    </svg>
  `;
}

export function renderAbyssRunecasterSvg(p = "rc") {
  return `
    <svg class="hero-svg" viewBox="0 0 200 200" aria-label="심연의 룬술사">
      <defs>
        <linearGradient id="${p}_robeGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e3a5f" />
          <stop offset="55%" stop-color="#0f172a" />
          <stop offset="100%" stop-color="#050814" />
        </linearGradient>
        <radialGradient id="${p}_orbGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#e0f2fe" />
          <stop offset="48%" stop-color="#38bdf8" />
          <stop offset="100%" stop-color="#0284c7" stop-opacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="100" cy="176" rx="48" ry="10" fill="rgba(0,0,0,0.72)" />
      <path class="svg-wisp" d="M46 154 Q80 134 108 156 T158 148" fill="none" stroke="#38bdf8" stroke-width="2.6" opacity="0.45" stroke-linecap="round" />

      <!-- 별자리 망토 -->
      <path class="svg-cloak" d="M68 78 L36 164 Q100 176 164 164 L132 78 Z" fill="url(#${p}_robeGrad)" stroke="#38bdf8" stroke-width="1.4" stroke-opacity="0.7" />

      <!-- 오른손 균열의 룬 지팡이 -->
      <g class="svg-weapon">
        <line x1="150" y1="42" x2="138" y2="164" stroke="#334155" stroke-width="4.5" stroke-linecap="round" />
        <path d="M138 42 Q150 18 162 42 Q150 56 138 42 Z" fill="none" stroke="#7dd3fc" stroke-width="2.2" />
        <circle cx="150" cy="39" r="14" fill="url(#${p}_orbGlow)" />
        <circle cx="150" cy="39" r="5" fill="#e0f2fe" />
      </g>

      <!-- 로브 & 뾰족한 마도사 두건 -->
      <g class="svg-breathe">
        <path d="M66 84 L134 84 L142 168 L58 168 Z" fill="url(#${p}_robeGrad)" stroke="#38bdf8" stroke-width="1.4" stroke-opacity="0.6" />
        <!-- 중앙 룬 띠 -->
        <path d="M92 86 L108 86 L105 162 L95 162 Z" fill="#0c4a6e" opacity="0.85" />
        <polygon points="100,96 105,104 100,112 95,104" fill="#7dd3fc" />
        <polygon points="100,122 105,130 100,138 95,130" fill="#38bdf8" />
        <!-- 고딕 마도사 후드 -->
        <path d="M68 78 Q74 34 100 20 Q126 34 132 78 Q114 88 100 84 Q86 88 68 78 Z" fill="url(#${p}_robeGrad)" stroke="#7dd3fc" stroke-width="1.6" />
        <ellipse cx="100" cy="60" rx="17" ry="18" fill="#030712" />
        <g class="svg-glow-eye" color="#38bdf8">
          <circle cx="93" cy="59" r="3" fill="#7dd3fc" />
          <circle cx="107" cy="59" r="3" fill="#7dd3fc" />
        </g>
      </g>

      <!-- 왼손 부유 룬 오브 & 마도서 -->
      <g class="svg-weapon-alt">
        <rect x="38" y="114" width="24" height="28" rx="3" fill="#1e293b" stroke="#38bdf8" stroke-width="1.6" />
        <circle cx="50" cy="100" r="11" fill="url(#${p}_orbGlow)" />
        <polygon points="50,94 55,100 50,106 45,100" fill="#e0f2fe" />
      </g>
    </svg>
  `;
}

export function renderAbyssHunterSvg(p = "ht") {
  return `
    <svg class="hero-svg" viewBox="0 0 200 200" aria-label="심연 추적자">
      <defs>
        <linearGradient id="${p}_coatGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e3a34" />
          <stop offset="60%" stop-color="#122320" />
          <stop offset="100%" stop-color="#091110" />
        </linearGradient>
        <linearGradient id="${p}_scarfGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#34d399" />
          <stop offset="100%" stop-color="#065f46" />
        </linearGradient>
      </defs>

      <ellipse cx="100" cy="176" rx="50" ry="10" fill="rgba(0,0,0,0.68)" />

      <!-- 흩날리는 야전 망토 & 스카프 -->
      <path class="svg-cloak" d="M68 82 L40 162 L76 156 L102 164 L148 158 L130 82 Z" fill="url(#${p}_coatGrad)" stroke="#10b981" stroke-width="1.3" stroke-opacity="0.6" />

      <!-- 오른손 중형 사냥 석궁 -->
      <g class="svg-weapon">
        <path d="M126 96 Q152 80 168 106" fill="none" stroke="#94a3b8" stroke-width="3.2" />
        <line x1="126" y1="96" x2="168" y2="106" stroke="#cbd5e1" stroke-width="1.1" />
        <line x1="147" y1="88" x2="132" y2="136" stroke="#78350f" stroke-width="5.5" stroke-linecap="round" />
        <!-- 빛나는 화살촉 -->
        <polygon points="150,76 155,89 144,87" fill="#6ee7b7" />
      </g>

      <!-- 몸통 & 사냥꾼 고딕 모자 -->
      <g class="svg-breathe">
        <path d="M78 134 L74 172 L92 172 L96 146 L104 146 L108 172 L126 172 L122 134 Z" fill="#1c1917" stroke="#44403c" stroke-width="1.4" />
        <path d="M68 82 L132 82 L124 140 L76 140 Z" fill="url(#${p}_coatGrad)" stroke="#34d399" stroke-width="1.3" stroke-opacity="0.65" />
        <!-- 가슴 탄띠 & 목 스카프 -->
        <path d="M74 90 L124 134" stroke="#92400e" stroke-width="5" />
        <path d="M76 76 Q100 92 124 76 L120 89 Q100 100 80 89 Z" fill="url(#${p}_scarfGrad)" />
        <!-- 얼굴 & 복면 -->
        <ellipse cx="100" cy="62" rx="16" ry="17" fill="#0c0f10" />
        <!-- 챙 넓은 사냥꾼 모자 -->
        <ellipse cx="100" cy="48" rx="34" ry="8" fill="#182220" stroke="#34d399" stroke-width="1.4" />
        <path d="M78 48 L88 24 Q100 20 112 24 L122 48 Z" fill="#111a18" stroke="#10b981" stroke-width="1.4" />
        <rect x="82" y="42" width="36" height="4" rx="1" fill="#34d399" opacity="0.85" />
        <!-- 날카로운 사냥꾼 눈빛 -->
        <g class="svg-glow-eye" color="#34d399">
          <polygon points="88,60 96,61 90,64" fill="#6ee7b7" />
          <polygon points="112,60 104,61 110,64" fill="#6ee7b7" />
        </g>
      </g>

      <!-- 왼손 강철 덫 & 화살통 -->
      <g class="svg-weapon-alt">
        <path d="M44 102 L64 98 L60 134 L48 134 Z" fill="#57341c" stroke="#a16207" stroke-width="1.4" />
        <line x1="48" y1="90" x2="50" y2="102" stroke="#6ee7b7" stroke-width="2" />
        <line x1="56" y1="88" x2="56" y2="100" stroke="#6ee7b7" stroke-width="2" />
      </g>
    </svg>
  `;
}

export function renderBloodOathboundSvg(p = "bo") {
  return `
    <svg class="hero-svg" viewBox="0 0 200 200" aria-label="핏빛 서약자">
      <defs>
        <linearGradient id="${p}_bloodArmor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#9f1239" />
          <stop offset="50%" stop-color="#4c0519" />
          <stop offset="100%" stop-color="#18040a" />
        </linearGradient>
        <linearGradient id="${p}_scytheEdge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fda4af" />
          <stop offset="45%" stop-color="#f43f5e" />
          <stop offset="100%" stop-color="#881337" />
        </linearGradient>
      </defs>

      <ellipse cx="100" cy="176" rx="52" ry="11" fill="rgba(0,0,0,0.75)" />
      <path class="svg-wisp" d="M48 158 Q88 136 116 158 T160 148" fill="none" stroke="#f43f5e" stroke-width="2.8" opacity="0.45" stroke-linecap="round" />

      <!-- 찢어진 선혈 망토 -->
      <path class="svg-cloak" d="M68 78 L36 164 L66 154 L88 168 L112 156 L142 168 L162 156 L132 78 Z" fill="#3f0715" stroke="#be123c" stroke-width="1.6" />

      <!-- 오른손 거대한 핏빛 낫 -->
      <g class="svg-weapon">
        <line x1="152" y1="28" x2="136" y2="164" stroke="#27272a" stroke-width="5" stroke-linecap="round" />
        <path d="M154 28 Q112 18 96 54 Q124 44 150 48 Z" fill="url(#${p}_scytheEdge)" stroke="#fecdd3" stroke-width="1.2" />
      </g>

      <!-- 몸통 & 뿔 달린 선혈 투구 -->
      <g class="svg-breathe">
        <path d="M77 132 L72 172 L91 172 L96 144 L104 144 L109 172 L128 172 L123 132 Z" fill="#1f0710" stroke="#9f1239" stroke-width="1.5" />
        <path d="M64 80 L136 80 L126 138 L74 138 Z" fill="url(#${p}_bloodArmor)" stroke="#f43f5e" stroke-width="1.4" />
        <!-- 흉갑 선혈 코어 -->
        <polygon points="100,92 110,108 100,124 90,108" fill="#f43f5e" stroke="#fecdd3" stroke-width="1" />
        <!-- 뿔 견갑 -->
        <path d="M50 86 Q62 64 82 78 L76 98 Q56 100 50 86 Z" fill="url(#${p}_bloodArmor)" stroke="#fb7185" stroke-width="1.3" />
        <path d="M150 86 Q138 64 118 78 L124 98 Q144 100 150 86 Z" fill="url(#${p}_bloodArmor)" stroke="#fb7185" stroke-width="1.3" />
        <!-- 뿔 왕관 투구 -->
        <path d="M80 48 Q66 26 76 20 Q84 34 88 44 Z" fill="#fb7185" stroke="#881337" stroke-width="1.2" />
        <path d="M120 48 Q134 26 124 20 Q116 34 112 44 Z" fill="#fb7185" stroke="#881337" stroke-width="1.2" />
        <path d="M78 52 Q100 30 122 52 L118 80 Q100 88 82 80 Z" fill="url(#${p}_bloodArmor)" stroke="#fda4af" stroke-width="1.4" />
        <rect x="85" y="57" width="30" height="5.5" rx="2" fill="#0d0306" />
        <g class="svg-glow-eye" color="#f43f5e">
          <polygon points="88,58 97,60 89,62" fill="#fda4af" />
          <polygon points="112,58 103,60 111,62" fill="#fda4af" />
        </g>
      </g>

      <!-- 왼손 선혈의 성배 -->
      <g class="svg-weapon-alt">
        <path d="M42 108 L64 108 L58 126 L48 126 Z" fill="#4c0519" stroke="#fb7185" stroke-width="1.6" />
        <line x1="53" y1="126" x2="53" y2="140" stroke="#fb7185" stroke-width="2.5" />
        <line x1="45" y1="140" x2="61" y2="140" stroke="#fb7185" stroke-width="2.5" />
        <ellipse cx="53" cy="108" rx="10" ry="3.5" fill="#f43f5e" />
      </g>
    </svg>
  `;
}

export function renderExtraBackdropScene(themeKey, accent) {
  if (themeKey === "sanctum") {
    return `
      <svg class="cs-scene-bg" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <circle cx="160" cy="96" r="64" fill="none" stroke="${accent}" stroke-width="1.6" opacity="0.24" />
        <circle cx="160" cy="96" r="46" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="6 5" opacity="0.28" />
        <path d="M160 20 L160 172 M84 96 L236 96" stroke="${accent}" stroke-width="1.4" opacity="0.2" />
        <path d="M44 260 V112 Q160 18 276 112 V260" fill="none" stroke="${accent}" stroke-width="2" opacity="0.22" />
      </svg>
    `;
  }
  if (themeKey === "arcane") {
    return `
      <svg class="cs-scene-bg" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <circle cx="160" cy="120" r="88" fill="none" stroke="${accent}" stroke-width="1.2" stroke-dasharray="10 8" opacity="0.25" />
        <polygon points="160,26 240,168 80,168" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.22" />
        <polygon points="160,214 240,72 80,72" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.18" />
        <circle cx="58" cy="54" r="2.2" fill="#e0f2fe" opacity="0.55" />
        <circle cx="262" cy="64" r="2.6" fill="#7dd3fc" opacity="0.55" />
        <circle cx="242" cy="204" r="2" fill="#e0f2fe" opacity="0.45" />
      </svg>
    `;
  }
  if (themeKey === "hunter") {
    return `
      <svg class="cs-scene-bg" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <!-- 밤안개 침엽수 & 표적 링 -->
        <circle cx="160" cy="116" r="68" fill="none" stroke="${accent}" stroke-width="1.2" stroke-dasharray="4 6" opacity="0.25" />
        <path d="M0 260 L24 148 L48 212 L74 136 L104 224 L216 226 L246 138 L272 210 L296 150 L320 260 Z" fill="rgba(8, 16, 14, 0.72)" />
        <line x1="160" y1="30" x2="160" y2="54" stroke="${accent}" stroke-width="1.6" opacity="0.35" />
        <line x1="72" y1="116" x2="96" y2="116" stroke="${accent}" stroke-width="1.6" opacity="0.35" />
        <line x1="224" y1="116" x2="248" y2="116" stroke="${accent}" stroke-width="1.6" opacity="0.35" />
      </svg>
    `;
  }
  if (themeKey === "blood") {
    return `
      <svg class="cs-scene-bg" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <!-- 거대한 핏빛 보름달 & 제단 기둥 -->
        <circle cx="160" cy="96" r="56" fill="${accent}" opacity="0.16" />
        <circle cx="160" cy="96" r="56" fill="none" stroke="${accent}" stroke-width="1.6" opacity="0.32" />
        <path d="M22 260 L34 116 L54 128 L50 260 Z M298 260 L286 116 L266 128 L270 260 Z" fill="rgba(22, 5, 10, 0.76)" />
      </svg>
    `;
  }
  return "";
}

export function renderExtraPortraitSvg(classId) {
  if (classId === "sanctum_inquisitor") {
    return `
      <svg class="cs-portrait-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="port_sq_bg" cx="50%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#713f12" />
            <stop offset="100%" stop-color="#140f0a" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="64" height="64" fill="url(#port_sq_bg)" />
        <path d="M10 34 L6 16 L18 32 Z M54 34 L58 16 L46 32 Z" fill="#fef08a" />
        <path d="M17 30 Q32 10 47 30 L44 52 Q32 58 20 52 Z" fill="#ca8a04" stroke="#fef08a" stroke-width="1.8" />
        <path d="M32 16 L32 54" stroke="#fef9c3" stroke-width="2" />
        <rect x="21" y="33" width="22" height="5" rx="2" fill="#1c1917" />
        <rect x="24" y="34.5" width="6" height="2.2" rx="1" fill="#fef08a" />
        <rect x="34" y="34.5" width="6" height="2.2" rx="1" fill="#fef08a" />
      </svg>
    `;
  }

  if (classId === "abyss_runecaster") {
    return `
      <svg class="cs-portrait-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="port_rc_bg" cx="50%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#0c4a6e" />
            <stop offset="100%" stop-color="#060b16" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="64" height="64" fill="url(#port_rc_bg)" />
        <path d="M12 58 Q16 18 32 8 Q48 18 52 58 Z" fill="#0f172a" stroke="#7dd3fc" stroke-width="1.8" />
        <ellipse cx="32" cy="36" rx="13" ry="14" fill="#020617" />
        <circle cx="26" cy="35" r="2.7" fill="#7dd3fc" />
        <circle cx="38" cy="35" r="2.7" fill="#7dd3fc" />
        <polygon points="52,16 56,22 52,28 48,22" fill="#38bdf8" />
      </svg>
    `;
  }

  if (classId === "abyss_hunter") {
    return `
      <svg class="cs-portrait-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="port_ht_bg" cx="50%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#064e3b" />
            <stop offset="100%" stop-color="#07110f" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="64" height="64" fill="url(#port_ht_bg)" />
        <path d="M14 58 L20 44 L44 44 L50 58 Z" fill="#065f46" />
        <ellipse cx="32" cy="38" rx="12" ry="13" fill="#0c1211" />
        <ellipse cx="32" cy="26" rx="25" ry="6" fill="#182220" stroke="#34d399" stroke-width="1.6" />
        <path d="M17 26 L23 11 Q32 8 41 11 L47 26 Z" fill="#111a18" stroke="#10b981" stroke-width="1.5" />
        <polygon points="23,36 29,37 24,39" fill="#6ee7b7" />
        <polygon points="41,36 35,37 40,39" fill="#6ee7b7" />
      </svg>
    `;
  }

  if (classId === "blood_oathbound") {
    return `
      <svg class="cs-portrait-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="port_bo_bg" cx="50%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#881337" />
            <stop offset="100%" stop-color="#14040a" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="64" height="64" fill="url(#port_bo_bg)" />
        <path d="M18 28 Q8 12 16 8 Q22 18 24 25 Z" fill="#fb7185" />
        <path d="M46 28 Q56 12 48 8 Q42 18 40 25 Z" fill="#fb7185" />
        <path d="M17 30 Q32 14 47 30 L44 52 Q32 58 20 52 Z" fill="#4c0519" stroke="#fda4af" stroke-width="1.8" />
        <rect x="21" y="34" width="22" height="5" rx="2" fill="#0d0306" />
        <polygon points="23,35 30,36.5 24,38" fill="#fda4af" />
        <polygon points="41,35 34,36.5 40,38" fill="#fda4af" />
      </svg>
    `;
  }

  return "";
}
