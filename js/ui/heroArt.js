/**
 * 직업별 애니메이션 다크 판타지 SVG 일러스트 + 회전 룬 마법진 (6직업 전체 지원)
 */
import {
  renderSanctumInquisitorSvg,
  renderAbyssRunecasterSvg,
  renderAbyssHunterSvg,
  renderBloodOathboundSvg,
  renderExtraBackdropScene,
  renderExtraPortraitSvg
} from "./heroArtExtra.js";

const CLASS_ACCENT_MAP = {
  iron_mercenary: "#e3963e",
  shadow_raider: "#a78bfa",
  sanctum_inquisitor: "#facc15",
  abyss_runecaster: "#38bdf8",
  abyss_hunter: "#34d399",
  blood_oathbound: "#f43f5e"
};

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

      <ellipse cx="100" cy="176" rx="52" ry="11" fill="rgba(0,0,0,0.65)" />
      <path class="svg-cloak" d="M68 78 L42 164 Q80 176 105 166 L146 160 L130 78 Z" fill="url(#${p}_crimsonCape)" stroke="#59151a" stroke-width="2" />

      <g class="svg-weapon">
        <polygon points="150,24 158,36 144,126 135,124" fill="url(#${p}_bladeGrad)" stroke="#e5e7eb" stroke-width="0.9" />
        <rect x="124" y="121" width="32" height="6" rx="2" transform="rotate(9 140 124)" fill="#c28e42" stroke="#523714" />
        <rect x="135" y="127" width="7" height="19" rx="2" transform="rotate(9 138 136)" fill="#4a2818" />
        <circle cx="137" cy="149" r="5" fill="#d4a04b" />
      </g>

      <g class="svg-breathe">
        <path d="M77 132 L72 172 L91 172 L96 144 L104 144 L109 172 L128 172 L123 132 Z" fill="#2c303d" stroke="#565e73" stroke-width="1.5" />
        <path d="M64 80 L136 80 L127 136 L73 136 Z" fill="url(#${p}_steelGrad)" stroke="#9ca3af" stroke-width="1.5" />
        <path d="M100 84 L100 132 M78 96 L122 96" stroke="#c28e42" stroke-width="2" opacity="0.7" />
        <path d="M52 86 Q64 68 82 78 L76 98 Q58 100 52 86 Z" fill="url(#${p}_steelGrad)" stroke="#b6becf" stroke-width="1.4" />
        <path d="M148 86 Q136 68 118 78 L124 98 Q142 100 148 86 Z" fill="url(#${p}_steelGrad)" stroke="#b6becf" stroke-width="1.4" />
        <path d="M78 52 Q100 28 122 52 L120 79 Q100 87 80 79 Z" fill="url(#${p}_steelGrad)" stroke="#cbd5e1" stroke-width="1.5" />
        <path d="M100 35 L100 82" stroke="#d4a04b" stroke-width="2" />
        <rect x="84" y="57" width="32" height="6" rx="2" fill="#0d0b10" />
        <g class="svg-glow-eye" color="#f59e0b">
          <rect x="89" y="59" width="8" height="2.4" rx="1" fill="#fbbf24" />
          <rect x="103" y="59" width="8" height="2.4" rx="1" fill="#fbbf24" />
        </g>
      </g>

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

      <ellipse cx="100" cy="176" rx="50" ry="10" fill="rgba(0,0,0,0.7)" />
      <path class="svg-wisp" d="M50 156 Q72 140 96 156 T152 152" fill="none" stroke="#a78bfa" stroke-width="3" opacity="0.35" stroke-linecap="round" />
      <path class="svg-cloak" d="M70 76 L38 158 L62 150 L74 166 L100 154 L126 168 L138 152 L160 158 L130 76 Z" fill="url(#${p}_cloakDark)" stroke="#4c3d69" stroke-width="1.5" />

      <g class="svg-weapon-alt">
        <path d="M44 102 Q34 122 50 144 Q54 124 62 110 Z" fill="url(#${p}_venomEdge)" stroke="#bef264" stroke-width="0.9" />
        <rect x="52" y="102" width="14" height="5" rx="2" transform="rotate(-32 59 104)" fill="#4c3d69" />
      </g>

      <g class="svg-weapon">
        <path d="M156 96 Q168 118 148 144 Q146 122 138 108 Z" fill="url(#${p}_venomEdge)" stroke="#bef264" stroke-width="0.9" />
        <rect x="134" y="100" width="14" height="5" rx="2" transform="rotate(32 141 102)" fill="#4c3d69" />
      </g>

      <g class="svg-breathe">
        <path d="M72 82 L128 82 L120 142 L80 142 Z" fill="#211c2e" stroke="#5b4d78" stroke-width="1.4" />
        <path d="M76 92 L122 128 M124 92 L78 128" stroke="#8c6d3b" stroke-width="2.2" opacity="0.75" />
        <rect x="78" y="124" width="44" height="7" rx="2" fill="#3a281d" stroke="#8c6d3b" />
        <circle cx="88" cy="133" r="4" fill="#84cc16" />
        <circle cx="112" cy="133" r="4" fill="#a78bfa" />
        <path d="M70 76 Q74 30 100 28 Q126 30 130 76 Q116 86 100 84 Q84 86 70 76 Z" fill="url(#${p}_cloakDark)" stroke="#6d5a91" stroke-width="1.6" />
        <ellipse cx="100" cy="60" rx="18" ry="19" fill="#09070d" />
        <path d="M84 64 Q100 73 116 64 L114 78 Q100 83 86 78 Z" fill="#292138" />
        <g class="svg-glow-eye" color="#a78bfa">
          <polygon points="88,57 96,59 89,61" fill="#c4b5fd" />
          <polygon points="112,57 104,59 111,61" fill="#c4b5fd" />
        </g>
      </g>
    </svg>
  `;
}

function renderHeroSvgByClassId(classId, prefix = "h") {
  if (classId === "shadow_raider") return renderShadowRaiderSvg(`${prefix}_sr`);
  if (classId === "sanctum_inquisitor") return renderSanctumInquisitorSvg(`${prefix}_sq`);
  if (classId === "abyss_runecaster") return renderAbyssRunecasterSvg(`${prefix}_rc`);
  if (classId === "abyss_hunter") return renderAbyssHunterSvg(`${prefix}_ht`);
  if (classId === "blood_oathbound") return renderBloodOathboundSvg(`${prefix}_bo`);
  return renderIronMercenarySvg(`${prefix}_im`);
}

function renderClassBackdropScene(themeKey, accent) {
  if (themeKey === "shadow") {
    return `
      <svg class="cs-scene-bg" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d="M240 28 A34 34 0 1 0 268 78 A26 26 0 1 1 240 28 Z" fill="${accent}" opacity="0.24" />
        <path d="M0 260 L0 185 L28 172 L46 184 L58 148 L74 156 L84 210 L130 220 L218 214 L234 152 L252 142 L268 182 L292 168 L320 186 L320 260 Z" fill="rgba(10, 8, 16, 0.72)" />
        <path d="M36 226 Q110 202 184 224 T312 216" fill="none" stroke="#84cc16" stroke-width="2.2" opacity="0.22" />
      </svg>
    `;
  }
  const extra = renderExtraBackdropScene(themeKey, accent);
  if (extra) return extra;

  return `
    <svg class="cs-scene-bg" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M36 260 V106 Q160 12 284 106 V260" fill="none" stroke="${accent}" stroke-width="2" opacity="0.2" />
      <path d="M46 42 L74 42 L70 144 L60 128 L50 148 Z" fill="rgba(143, 36, 36, 0.34)" stroke="rgba(227, 150, 62, 0.32)" stroke-width="1" />
      <path d="M246 42 L274 42 L270 148 L260 130 L250 144 Z" fill="rgba(143, 36, 36, 0.34)" stroke="rgba(227, 150, 62, 0.32)" stroke-width="1" />
      <path d="M0 260 L0 205 L54 196 L96 218 L224 218 L268 194 L320 206 L320 260 Z" fill="rgba(11, 9, 14, 0.72)" />
    </svg>
  `;
}

export function renderHeroAltarArt(classId) {
  const accent = CLASS_ACCENT_MAP[classId] || "#e3963e";
  const svg = renderHeroSvgByClassId(classId, "altar");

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
  const accent = cls.themeColor || CLASS_ACCENT_MAP[cls.id] || "#e3963e";
  const themeKey = cls.themeKey || "iron";
  const heroSvg = renderHeroSvgByClassId(cls.id, "cs");

  return `
    <div class="cs-art-stage ${isLocked ? "is-locked" : ""}" id="cs-hero-stage" title="터치하면 전투 자세를 취합니다">
      ${renderClassBackdropScene(themeKey, accent)}
      <div class="cs-spotlight" style="--cs-accent:${accent};"></div>
      <div class="cs-hero-figure">
        ${renderRuneRings(accent)}
        <span class="altar-brazier left"></span>
        <span class="altar-brazier right"></span>
        ${heroSvg}
      </div>
    </div>
  `;
}

export function renderClassPortraitSvg(cls) {
  const extra = renderExtraPortraitSvg(cls.id);
  if (extra) return extra;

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

export function renderHeroCombatSvg(classId) {
  return renderHeroSvgByClassId(classId, "cbt").replace('class="hero-svg"', 'class="combat-unit-svg"');
}
