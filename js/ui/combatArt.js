import { renderHeroCombatSvg } from "./heroArt.js";
import { renderLayeredHeroMarkup } from "./heroLayerRenderer.js";
import { renderModularCharacterCanvasHtml } from "./modularCharacterBridge.js";

/**
 * 시네마틱 다크 판타지 전투 아레나 배경 · 적 6종 풀바디 애니메이션 SVG · 카드 일러스트 모듈
 */

const ARENA_THEMES = {
  1: {
    stoneHi: "#352f3d",
    stoneMid: "#221e29",
    stoneLow: "#131018",
    archLine: "#473e52",
    floorHi: "#2b2733",
    floorMid: "#1e1b24",
    floorLow: "#110f16",
    torchGlow: "rgba(245, 158, 11, 0.44)",
    mistTint: "rgba(95, 82, 120, 0.14)"
  },
  2: {
    stoneHi: "#283140",
    stoneMid: "#1a202c",
    stoneLow: "#0e121a",
    archLine: "#3b475e",
    floorHi: "#232a36",
    floorMid: "#171c26",
    floorLow: "#0c0f16",
    torchGlow: "rgba(235, 165, 70, 0.36)",
    mistTint: "rgba(88, 130, 185, 0.18)"
  },
  3: {
    stoneHi: "#3b212a",
    stoneMid: "#24131a",
    stoneLow: "#12080d",
    archLine: "#592b3a",
    floorHi: "#2d1820",
    floorMid: "#1c0e14",
    floorLow: "#0e060a",
    torchGlow: "rgba(239, 68, 68, 0.44)",
    mistTint: "rgba(190, 30, 56, 0.18)"
  }
};

export function renderCombatArenaBgSvg(floor = 1, torchPct = 100) {
  const th = ARENA_THEMES[floor] || ARENA_THEMES[1];
  const ratio = Math.max(0, Math.min(1, torchPct / 100));
  const flameScale = (0.45 + ratio * 0.65).toFixed(2);
  const darkOverlay = Math.max(0.06, Math.min(0.76, 0.78 - ratio * 0.68)).toFixed(2);
  const glowR = Math.round(52 + ratio * 56);

  const renderWallTorch = (cx, cy, delay = "0s") => `
    <g opacity="${torchPct > 0 ? "1" : "0.25"}">
      <circle cx="${cx}" cy="${cy - 8}" r="${glowR}" fill="url(#ca_torchHalo)" />
      <!-- 철제 벽걸이 브래킷 -->
      <path d="M${cx - 7} ${cy + 2} H${cx + 7} L${cx + 4} ${cy + 26} H${cx - 4} Z" fill="#2c2933" stroke="#646072" stroke-width="1.2" />
      <rect x="${cx - 9}" y="${cy - 1}" width="18" height="4" rx="1" fill="#464252" />
      <!-- 살아있는 불꽃 -->
      <g class="scene-flame" style="transform-origin:${cx}px ${cy}px;transform:scale(${flameScale});animation-delay:${delay};">
        <path d="M${cx - 8} ${cy} Q${cx - 4} ${cy - 22} ${cx} ${cy - 28} Q${cx + 5} ${cy - 20} ${cx + 8} ${cy} Z" fill="#ea580c" opacity="0.9" />
        <path d="M${cx - 5} ${cy} Q${cx - 2} ${cy - 15} ${cx} ${cy - 21} Q${cx + 3} ${cy - 14} ${cx + 5} ${cy} Z" fill="#f59e0b" />
        <path d="M${cx - 2.5} ${cy} Q${cx} ${cy - 10} ${cx} ${cy - 13} Q${cx + 2} ${cy - 8} ${cx + 2.5} ${cy} Z" fill="#fef08a" />
      </g>
    </g>
  `;

  return `
    <svg class="combat-bg-svg" viewBox="0 0 960 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="ca_wallGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${th.stoneLow}" />
          <stop offset="55%" stop-color="${th.stoneMid}" />
          <stop offset="100%" stop-color="${th.stoneHi}" />
        </linearGradient>
        <linearGradient id="ca_floorGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${th.floorHi}" />
          <stop offset="52%" stop-color="${th.floorMid}" />
          <stop offset="100%" stop-color="${th.floorLow}" />
        </linearGradient>
        <radialGradient id="ca_torchHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${th.torchGlow}" />
          <stop offset="55%" stop-color="rgba(227, 150, 62, 0.10)" />
          <stop offset="100%" stop-color="rgba(0, 0, 0, 0)" />
        </radialGradient>
        <radialGradient id="ca_vignette" cx="50%" cy="46%" r="68%">
          <stop offset="0%" stop-color="rgba(0,0,0,0)" />
          <stop offset="65%" stop-color="rgba(6,5,10,0.38)" />
          <stop offset="100%" stop-color="rgba(4,3,7,0.88)" />
        </radialGradient>
      </defs>

      <!-- 전체 석조 배경 -->
      <rect width="960" height="400" fill="url(#ca_wallGrad)" />

      <!-- 3연 고딕 석조 아치 회랑 -->
      <!-- 좌측 아치 (지하 감옥 철창) -->
      <path d="M58 272 V146 Q142 74 226 146 V272 Z" fill="#08070c" stroke="${th.archLine}" stroke-width="4" />
      <g stroke="#393545" stroke-width="3">
        <line x1="88" y1="126" x2="88" y2="272" />
        <line x1="115" y1="112" x2="115" y2="272" />
        <line x1="142" y1="108" x2="142" y2="272" />
        <line x1="169" y1="112" x2="169" y2="272" />
        <line x1="196" y1="126" x2="196" y2="272" />
        <line x1="64" y1="168" x2="220" y2="168" stroke-width="2.5" />
        <line x1="60" y1="222" x2="224" y2="222" stroke-width="2.5" />
      </g>

      <!-- 중앙 메인 대형 아치 (심연 복도 + 철격자) -->
      <path d="M358 272 V124 Q480 34 602 124 V272 Z" fill="#06050a" stroke="${th.archLine}" stroke-width="5" />
      <path d="M392 272 V144 Q480 78 568 144 V272 Z" fill="#030206" stroke="#2c2638" stroke-width="2" />
      <g stroke="#3f3a4d" stroke-width="2.6" opacity="0.72">
        <line x1="422" y1="118" x2="422" y2="165" />
        <line x1="451" y1="104" x2="451" y2="165" />
        <line x1="480" y1="98"  x2="480" y2="165" />
        <line x1="509" y1="104" x2="509" y2="165" />
        <line x1="538" y1="118" x2="538" y2="165" />
        <line x1="406" y1="142" x2="554" y2="142" />
        <line x1="400" y1="162" x2="560" y2="162" />
      </g>

      <!-- 우측 아치 (깊은 석실 그림자) -->
      <path d="M734 272 V146 Q818 74 902 146 V272 Z" fill="#08070c" stroke="${th.archLine}" stroke-width="4" />
      <path d="M764 272 V164 Q818 118 872 164 V272 Z" fill="#040307" stroke="#262130" stroke-width="2" />

      <!-- 웅장한 석조 기둥 4개 -->
      <g fill="${th.stoneMid}" stroke="${th.archLine}" stroke-width="2">
        <rect x="0"   y="0" width="58" height="276" />
        <rect x="234" y="0" width="116" height="276" />
        <rect x="610" y="0" width="116" height="276" />
        <rect x="902" y="0" width="58" height="276" />
      </g>
      <!-- 석조 블록 줄눈 -->
      <g stroke="${th.stoneLow}" stroke-width="1.4" opacity="0.75">
        <line x1="234" y1="64"  x2="350" y2="64" />
        <line x1="234" y1="128" x2="350" y2="128" />
        <line x1="234" y1="192" x2="350" y2="192" />
        <line x1="234" y1="240" x2="350" y2="240" />
        <line x1="610" y1="64"  x2="726" y2="64" />
        <line x1="610" y1="128" x2="726" y2="128" />
        <line x1="610" y1="192" x2="726" y2="192" />
        <line x1="610" y1="240" x2="726" y2="240" />
        <line x1="292" y1="64"  x2="292" y2="128" />
        <line x1="274" y1="128" x2="274" y2="192" />
        <line x1="668" y1="64"  x2="668" y2="128" />
        <line x1="686" y1="128" x2="686" y2="192" />
      </g>

      <!-- 상단 리브 아치 볼트 -->
      <path d="M0 30 Q240 86 480 28 Q720 86 960 30" fill="none" stroke="${th.archLine}" stroke-width="3" opacity="0.65" />

      <!-- 3층 혈월의 제단: 붉은 달빛 줄기 -->
      ${
        floor === 3
          ? `<polygon points="435,0 525,0 620,300 340,300" fill="rgba(225, 29, 72, 0.14)" />`
          : ""
      }

      <!-- 석조 바닥 (Flagstone Floor) -->
      <rect x="0" y="270" width="960" height="130" fill="url(#ca_floorGrad)" />
      <line x1="0" y1="270" x2="960" y2="270" stroke="${th.archLine}" stroke-width="2.2" />
      <!-- 원근 석판 타일 라인 -->
      <g stroke="${th.stoneLow}" stroke-width="1.6" opacity="0.82">
        <line x1="0" y1="296" x2="960" y2="296" />
        <line x1="0" y1="330" x2="960" y2="330" />
        <line x1="0" y1="370" x2="960" y2="370" />
        <line x1="120" y1="270" x2="48"  y2="400" />
        <line x1="240" y1="270" x2="196" y2="400" />
        <line x1="360" y1="270" x2="342" y2="400" />
        <line x1="480" y1="270" x2="480" y2="400" />
        <line x1="600" y1="270" x2="618" y2="400" />
        <line x1="720" y1="270" x2="764" y2="400" />
        <line x1="840" y1="270" x2="912" y2="400" />
      </g>

      <!-- 바닥 심연 안개 레이어 -->
      <ellipse cx="480" cy="285" rx="440" ry="38" fill="${th.mistTint}" />

      <!-- 벽면 횃불 4개 -->
      ${renderWallTorch(32,  166, "0s")}
      ${renderWallTorch(322, 162, "0.4s")}
      ${renderWallTorch(638, 162, "0.8s")}
      ${renderWallTorch(928, 166, "0.25s")}

      <!-- 비네팅 & 횃불 연동 어둠 장막 -->
      <rect width="960" height="400" fill="url(#ca_vignette)" />
      <rect width="960" height="400" fill="#040308" opacity="${darkOverlay}" />
    </svg>
  `;
}

// ==========================================================
// 적 6종 풀바디 애니메이션 다크 판타지 SVG (기본: 왼쪽 방향 바라봄)
// ==========================================================
export function renderEnemyCombatSvg(enemyId) {
  if (enemyId === "skeleton_swordsman") {
    return `
      <svg class="combat-unit-svg" viewBox="0 0 200 200" aria-label="해골 검사">
        <defs>
          <linearGradient id="en_bone" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#e7e5e4" />
            <stop offset="65%" stop-color="#a8a29e" />
            <stop offset="100%" stop-color="#57534e" />
          </linearGradient>
          <linearGradient id="en_rust" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#cbd5e1" />
            <stop offset="55%" stop-color="#78716c" />
            <stop offset="100%" stop-color="#44403c" />
          </linearGradient>
        </defs>
        <ellipse cx="100" cy="180" rx="46" ry="10" fill="rgba(0,0,0,0.68)" />
        <!-- 찢어진 망토 -->
        <path class="svg-cloak" d="M112 76 L154 158 L130 150 L114 166 L94 152 L98 76 Z" fill="#2d1d22" stroke="#573138" stroke-width="1.5" />
        <!-- 왼손 녹슨 장검 (왼쪽으로 겨눔) -->
        <g class="svg-weapon">
          <polygon points="18,128 32,120 96,104 98,113" fill="url(#en_rust)" stroke="#e2e8f0" stroke-width="0.9" />
          <rect x="91" y="96" width="6" height="26" rx="2" transform="rotate(-14 94 109)" fill="#92400e" />
          <rect x="97" y="106" width="14" height="6" rx="2" transform="rotate(-14 104 109)" fill="#451a03" />
        </g>
        <!-- 해골 몸체 -->
        <g class="svg-breathe">
          <!-- 다리 뼈 & 녹슨 경갑 -->
          <path d="M88 128 L82 174 M112 128 L120 174" stroke="url(#en_bone)" stroke-width="8" stroke-linecap="round" />
          <rect x="76" y="148" width="14" height="24" rx="3" fill="#3f3f46" stroke="#71717a" />
          <rect x="112" y="148" width="14" height="24" rx="3" fill="#3f3f46" stroke="#71717a" />
          <!-- 척추 & 갈비뼈 흉곽 -->
          <rect x="96" y="76" width="8" height="52" fill="url(#en_bone)" />
          <path d="M80 86 Q100 92 120 86 M82 98 Q100 104 118 98 M85 110 Q100 116 115 110" fill="none" stroke="url(#en_bone)" stroke-width="5" stroke-linecap="round" />
          <!-- 녹슨 어깨 견갑 -->
          <path d="M72 82 Q82 68 96 78 L90 92 Z" fill="#4b5563" stroke="#9ca3af" stroke-width="1.2" />
          <path d="M128 82 Q118 68 104 78 L110 92 Z" fill="#4b5563" stroke="#9ca3af" stroke-width="1.2" />
          <!-- 해골 두개골 -->
          <ellipse cx="98" cy="54" rx="18" ry="19" fill="url(#en_bone)" stroke="#78716c" stroke-width="1.5" />
          <rect x="88" y="66" width="18" height="10" rx="3" fill="url(#en_bone)" />
          <line x1="92" y1="68" x2="92" y2="76" stroke="#44403c" stroke-width="1.3" />
          <line x1="97" y1="68" x2="97" y2="76" stroke="#44403c" stroke-width="1.3" />
          <line x1="102" y1="68" x2="102" y2="76" stroke="#44403c" stroke-width="1.3" />
          <!-- 붉게 빛나는 안와 -->
          <g class="svg-glow-eye" color="#ef4444">
            <circle cx="90" cy="54" r="4.5" fill="#18181b" />
            <circle cx="104" cy="54" r="4.5" fill="#18181b" />
            <circle cx="90" cy="54" r="2.2" fill="#f97316" />
            <circle cx="104" cy="54" r="2.2" fill="#f97316" />
          </g>
        </g>
        <!-- 오른손 깨진 원형 방패 -->
        <g class="svg-weapon-alt">
          <ellipse cx="132" cy="116" rx="18" ry="26" fill="#452718" stroke="#9ca3af" stroke-width="2.5" />
          <circle cx="132" cy="116" r="6" fill="#71717a" stroke="#d4d4d8" />
        </g>
      </svg>
    `;
  }

  if (enemyId === "crypt_archer") {
    return `
      <svg class="combat-unit-svg" viewBox="0 0 200 200" aria-label="묘지 해골 궁수">
        <ellipse cx="100" cy="180" rx="44" ry="10" fill="rgba(0,0,0,0.68)" />
        <path class="svg-cloak" d="M108 70 L156 164 L126 156 L104 166 L94 74 Z" fill="#1f2937" stroke="#4b5563" stroke-width="1.5" />
        <!-- 뼈 장궁 -->
        <g class="svg-weapon">
          <path d="M58 50 Q26 102 58 154" fill="none" stroke="#d6d3d1" stroke-width="4.5" stroke-linecap="round" />
          <line x1="58" y1="50" x2="58" y2="154" stroke="#94a3b8" stroke-width="1.2" />
          <line x1="26" y1="102" x2="88" y2="102" stroke="#e7e5e4" stroke-width="2.4" />
          <polygon points="18,102 32,96 32,108" fill="#fbbf24" />
        </g>
        <g class="svg-breathe">
          <path d="M92 128 L86 174 M112 128 L122 174" stroke="#d6d3d1" stroke-width="7" stroke-linecap="round" />
          <path d="M84 82 L120 82 L114 134 L88 134 Z" fill="#1e2430" stroke="#64748b" stroke-width="1.4" />
          <!-- 두건 & 해골 얼굴 -->
          <path d="M78 76 Q84 32 104 30 Q124 32 128 76 Z" fill="#1f2937" stroke="#64748b" stroke-width="1.5" />
          <ellipse cx="98" cy="56" rx="14" ry="15" fill="#d6d3d1" />
          <g class="svg-glow-eye" color="#38bdf8">
            <circle cx="92" cy="55" r="3.5" fill="#0f172a" />
            <circle cx="102" cy="55" r="3.5" fill="#0f172a" />
            <circle cx="92" cy="55" r="1.8" fill="#7dd3fc" />
            <circle cx="102" cy="55" r="1.8" fill="#7dd3fc" />
          </g>
        </g>
      </svg>
    `;
  }

  if (enemyId === "ghoul_stalker") {
    return `
      <svg class="combat-unit-svg" viewBox="0 0 200 200" aria-label="어둠 구울">
        <ellipse cx="100" cy="180" rx="52" ry="10" fill="rgba(0,0,0,0.72)" />
        <g class="svg-breathe">
          <!-- 구부정한 야수형 구울 체형 -->
          <path d="M80 124 L68 174 L84 174 L96 142 L114 142 L124 174 L140 174 L132 120 Z" fill="#2d332c" stroke="#525c4e" stroke-width="1.5" />
          <path d="M68 86 Q102 64 138 90 L132 132 L76 130 Z" fill="#3a4238" stroke="#657360" stroke-width="1.6" />
          <!-- 등뼈 돌기 -->
          <path d="M104 72 L114 64 L118 76 L128 72 L128 84" fill="#657360" />
          <!-- 앞으로 뻗은 날카로운 발톱 팔 -->
          <g class="svg-weapon">
            <path d="M74 96 L42 114 L48 124 L80 112 Z" fill="#3a4238" stroke="#657360" />
            <path d="M42 114 L22 108 M42 118 L20 120 M45 123 L26 132" stroke="#bef264" stroke-width="2.6" stroke-linecap="round" />
          </g>
          <!-- 구울 머리 -->
          <ellipse cx="76" cy="76" rx="18" ry="17" fill="#475245" stroke="#7c8c76" stroke-width="1.4" />
          <path d="M62 84 Q74 94 88 86" fill="#18181b" stroke="#a3e635" stroke-width="1.2" />
          <g class="svg-glow-eye" color="#84cc16">
            <polygon points="64,73 73,75 66,78" fill="#bef264" />
            <polygon points="79,74 86,75 81,78" fill="#bef264" />
          </g>
        </g>
      </svg>
    `;
  }

  if (enemyId === "bone_warden") {
    return `
      <svg class="combat-unit-svg" viewBox="0 0 200 200" aria-label="납골당 파수꾼">
        <defs>
          <linearGradient id="bw_plate" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#64748b" />
            <stop offset="55%" stop-color="#334155" />
            <stop offset="100%" stop-color="#0f172a" />
          </linearGradient>
        </defs>
        <ellipse cx="100" cy="182" rx="56" ry="11" fill="rgba(0,0,0,0.76)" />
        <!-- 거대한 철퇴 -->
        <g class="svg-weapon">
          <line x1="42" y1="44" x2="72" y2="146" stroke="#475569" stroke-width="6" stroke-linecap="round" />
          <circle cx="40" cy="46" r="17" fill="#1e293b" stroke="#cbd5e1" stroke-width="2" />
          <polygon points="40,20 45,32 35,32" fill="#e2e8f0" />
          <polygon points="16,46 28,41 28,51" fill="#e2e8f0" />
          <polygon points="64,46 52,41 52,51" fill="#e2e8f0" />
          <polygon points="24,64 33,55 37,63" fill="#e2e8f0" />
        </g>
        <g class="svg-breathe">
          <path d="M72 132 L66 176 L92 176 L98 144 L106 144 L112 176 L138 176 L132 132 Z" fill="#1e293b" stroke="#64748b" stroke-width="1.6" />
          <path d="M58 72 L144 72 L134 138 L68 138 Z" fill="url(#bw_plate)" stroke="#94a3b8" stroke-width="1.8" />
          <!-- 뿔 견갑 -->
          <path d="M44 82 Q60 56 80 72 L72 96 Z" fill="url(#bw_plate)" stroke="#cbd5e1" stroke-width="1.6" />
          <path d="M156 82 Q140 56 120 72 L128 96 Z" fill="url(#bw_plate)" stroke="#cbd5e1" stroke-width="1.6" />
          <!-- 중갑 철투구 -->
          <path d="M78 48 Q100 22 122 48 L120 76 Q100 84 80 76 Z" fill="url(#bw_plate)" stroke="#cbd5e1" stroke-width="1.8" />
          <rect x="83" y="54" width="32" height="6" rx="2" fill="#020617" />
          <g class="svg-glow-eye" color="#f59e0b">
            <rect x="87" y="55.5" width="9" height="3" rx="1" fill="#fbbf24" />
            <rect x="102" y="55.5" width="9" height="3" rx="1" fill="#fbbf24" />
          </g>
        </g>
        <!-- 대형 철제 방패 -->
        <g class="svg-weapon-alt">
          <path d="M122 86 L162 86 L158 146 Q142 166 126 146 Z" fill="#1e293b" stroke="#e3963e" stroke-width="2.6" />
          <path d="M142 96 L142 150 M130 118 L154 118" stroke="#94a3b8" stroke-width="2.4" />
        </g>
      </svg>
    `;
  }

  if (enemyId === "rival_rogue") {
    return `
      <svg class="combat-unit-svg" viewBox="0 0 200 200" aria-label="라이벌 그림자 약탈자">
        <ellipse cx="100" cy="180" rx="48" ry="10" fill="rgba(0,0,0,0.74)" />
        <path class="svg-cloak" d="M72 76 L158 158 L134 152 L116 168 L94 156 L66 160 L72 76 Z" fill="#191424" stroke="#6d5a91" stroke-width="1.6" />
        <g class="svg-weapon">
          <path d="M36 104 L74 116 L66 126 L26 112 Z" fill="#84cc16" stroke="#d9f99d" stroke-width="1" />
        </g>
        <g class="svg-weapon-alt">
          <path d="M158 104 L124 124 L132 132 L166 112 Z" fill="#84cc16" stroke="#d9f99d" stroke-width="1" />
        </g>
        <g class="svg-breathe">
          <path d="M76 82 L126 82 L118 146 L82 146 Z" fill="#211c2e" stroke="#7c6ba3" stroke-width="1.5" />
          <path d="M72 76 Q76 30 100 28 Q124 30 128 76 Q114 86 100 84 Q86 86 72 76 Z" fill="#171221" stroke="#a78bfa" stroke-width="1.6" />
          <ellipse cx="96" cy="59" rx="17" ry="18" fill="#09070d" />
          <g class="svg-glow-eye" color="#a78bfa">
            <polygon points="84,56 93,58 86,61" fill="#ddd6fe" />
            <polygon points="106,56 97,58 104,61" fill="#ddd6fe" />
          </g>
        </g>
      </svg>
    `;
  }

  // blood_moon_knight (3층 보스)
  return `
    <svg class="combat-unit-svg boss-svg" viewBox="0 0 200 200" aria-label="혈월의 기사단장">
      <defs>
        <linearGradient id="bm_armor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#881337" />
          <stop offset="50%" stop-color="#3b0717" />
          <stop offset="100%" stop-color="#0f0307" />
        </linearGradient>
        <linearGradient id="bm_blade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fecdd3" />
          <stop offset="45%" stop-color="#f43f5e" />
          <stop offset="100%" stop-color="#7f1d1d" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="182" rx="60" ry="12" fill="rgba(190, 18, 60, 0.35)" />
      <path class="svg-cloak" d="M68 72 L166 168 L136 160 L110 176 L72 162 L62 72 Z" fill="#5c0b1d" stroke="#f43f5e" stroke-width="1.8" />
      <!-- 거대한 혈월 대검 -->
      <g class="svg-weapon">
        <polygon points="14,142 30,126 106,66 114,76" fill="url(#bm_blade)" stroke="#ffe4e6" stroke-width="1.1" />
        <rect x="92" y="64" width="30" height="7" rx="2" transform="rotate(42 107 67)" fill="#facc15" />
      </g>
      <g class="svg-breathe">
        <path d="M74 130 L66 178 L92 178 L98 144 L106 144 L112 178 L138 178 L130 130 Z" fill="#1f0710" stroke="#be123c" stroke-width="1.6" />
        <path d="M58 72 L144 72 L134 138 L68 138 Z" fill="url(#bm_armor)" stroke="#f43f5e" stroke-width="1.8" />
        <!-- 뿔 왕관 투구 -->
        <path d="M78 44 L62 14 L86 38 L100 16 L114 38 L138 14 L122 44 Z" fill="#facc15" stroke="#9f1239" stroke-width="1.2" />
        <path d="M76 46 Q100 24 124 46 L120 76 Q100 84 80 76 Z" fill="url(#bm_armor)" stroke="#fda4af" stroke-width="1.6" />
        <rect x="82" y="54" width="34" height="6" rx="2" fill="#090204" />
        <g class="svg-glow-eye" color="#f43f5e">
          <rect x="86" y="55.5" width="10" height="3" rx="1" fill="#fda4af" />
          <rect x="102" y="55.5" width="10" height="3" rx="1" fill="#fda4af" />
        </g>
      </g>
    </svg>
  `;
}

// ==========================================================
// 카드 일러스트 윈도우 SVG 생성기 (카드 성격별 다크 판타지 미니 일러스트)
// ==========================================================
export function renderCardArtSvg(card) {
  const id = card.id || "";
  const type = card.type || "attack";

  // 1) 저주/방해 카드 (무거운 짐)
  if (type === "curse") {
    return `
      <svg class="card-art-svg" viewBox="0 0 120 72" aria-hidden="true">
        <rect width="120" height="72" fill="#17151b" />
        <ellipse cx="60" cy="58" rx="36" ry="8" fill="rgba(0,0,0,0.65)" />
        <polygon points="34,56 44,24 72,18 88,42 78,58" fill="#52525b" stroke="#a1a1aa" stroke-width="1.6" />
        <path d="M44 24 L60 40 L88 42 M60 40 L54 57" stroke="#27272a" stroke-width="1.6" fill="none" />
      </svg>
    `;
  }

  // 2) 화상 / 성화 / 횃불 계열
  if (card.burn || card.torchGain || card.doubleBurn || card.burnDamageBonus || card.classId === "sanctum_inquisitor") {
    return `
      <svg class="card-art-svg" viewBox="0 0 120 72" aria-hidden="true">
        <defs>
          <radialGradient id="ca_g_${id}" cx="50%" cy="48%" r="55%">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.7" />
            <stop offset="100%" stop-color="#1c1109" />
          </radialGradient>
        </defs>
        <rect width="120" height="72" fill="url(#ca_g_${id})" />
        <path d="M42 62 Q52 24 60 10 Q68 26 78 62 Z" fill="#ea580c" opacity="0.92" />
        <path d="M49 62 Q56 34 60 22 Q64 34 71 62 Z" fill="#facc15" />
        <path d="M55 62 Q58 44 60 36 Q62 44 65 62 Z" fill="#fef9c3" />
        ${
          type === "defense"
            ? `<path d="M46 24 H74 L71 48 Q60 58 49 48 Z" fill="rgba(30,24,18,0.72)" stroke="#fde047" stroke-width="2" />`
            : `<line x1="60" y1="14" x2="60" y2="58" stroke="#fef9c3" stroke-width="2" opacity="0.8" /><line x1="44" y1="34" x2="76" y2="34" stroke="#fef9c3" stroke-width="2" opacity="0.8" />`
        }
      </svg>
    `;
  }

  // 3) 룬 / 비전 마법 계열
  if (card.runeGain || card.consumeRunes || card.classId === "abyss_runecaster") {
    return `
      <svg class="card-art-svg" viewBox="0 0 120 72" aria-hidden="true">
        <defs>
          <radialGradient id="ca_g_${id}" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0.65" />
            <stop offset="100%" stop-color="#091124" />
          </radialGradient>
        </defs>
        <rect width="120" height="72" fill="url(#ca_g_${id})" />
        <circle cx="60" cy="36" r="24" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="5 4" />
        <polygon points="60,12 80,36 60,60 40,36" fill="rgba(56,189,248,0.28)" stroke="#bae6fd" stroke-width="1.8" />
        <circle cx="60" cy="36" r="7" fill="#e0f2fe" />
      </svg>
    `;
  }

  // 4) 선혈 / 흡혈 / 자해 계열
  if (card.hpCost || card.lifesteal || card.classId === "blood_oathbound") {
    return `
      <svg class="card-art-svg" viewBox="0 0 120 72" aria-hidden="true">
        <defs>
          <radialGradient id="ca_g_${id}" cx="50%" cy="50%" r="58%">
            <stop offset="0%" stop-color="#be123c" stop-opacity="0.7" />
            <stop offset="100%" stop-color="#17060c" />
          </radialGradient>
        </defs>
        <rect width="120" height="72" fill="url(#ca_g_${id})" />
        <path d="M22 58 Q56 14 98 16 Q76 34 52 60 Z" fill="#f43f5e" stroke="#fecdd3" stroke-width="1.4" />
        <path d="M60 18 Q74 42 60 56 Q46 42 60 18 Z" fill="rgba(255,228,230,0.28)" stroke="#fda4af" stroke-width="1.5" />
      </svg>
    `;
  }

  // 5) 은신 / 중독 / 암살 계열
  if (card.poison || card.doublePoison || card.stealthBonus || card.stealthGain || card.flipBehind || card.classId === "shadow_raider") {
    return `
      <svg class="card-art-svg" viewBox="0 0 120 72" aria-hidden="true">
        <defs>
          <radialGradient id="ca_g_${id}" cx="50%" cy="46%" r="58%">
            <stop offset="0%" stop-color="#5b21b6" stop-opacity="0.7" />
            <stop offset="100%" stop-color="#0d0917" />
          </radialGradient>
        </defs>
        <rect width="120" height="72" fill="url(#ca_g_${id})" />
        <path d="M24 58 L84 14 L92 22 L38 62 Z" fill="#a3e635" stroke="#ecfccb" stroke-width="1.2" />
        <path d="M96 58 L36 14 L28 22 L82 62 Z" fill="#a78bfa" stroke="#ede9fe" stroke-width="1.2" opacity="0.85" />
        <circle cx="60" cy="36" r="10" fill="rgba(163,230,53,0.22)" />
      </svg>
    `;
  }

  // 6) 사냥꾼 / 표식 / 석궁 계열
  if (card.mark || card.markBonus || card.classId === "abyss_hunter") {
    return `
      <svg class="card-art-svg" viewBox="0 0 120 72" aria-hidden="true">
        <defs>
          <radialGradient id="ca_g_${id}" cx="50%" cy="50%" r="58%">
            <stop offset="0%" stop-color="#047857" stop-opacity="0.72" />
            <stop offset="100%" stop-color="#071512" />
          </radialGradient>
        </defs>
        <rect width="120" height="72" fill="url(#ca_g_${id})" />
        <circle cx="60" cy="36" r="22" fill="none" stroke="#34d399" stroke-width="1.8" />
        <circle cx="60" cy="36" r="11" fill="none" stroke="#6ee7b7" stroke-width="1.5" />
        <line x1="20" y1="52" x2="96" y2="20" stroke="#e2e8f0" stroke-width="2.6" />
        <polygon points="102,17 88,18 93,28" fill="#6ee7b7" />
      </svg>
    `;
  }

  // 7) 방어 카드 (철벽 방패)
  if (type === "defense") {
    return `
      <svg class="card-art-svg" viewBox="0 0 120 72" aria-hidden="true">
        <defs>
          <radialGradient id="ca_g_${id}" cx="50%" cy="45%" r="58%">
            <stop offset="0%" stop-color="#2563eb" stop-opacity="0.52" />
            <stop offset="100%" stop-color="#0f1522" />
          </radialGradient>
        </defs>
        <rect width="120" height="72" fill="url(#ca_g_${id})" />
        <path d="M40 12 H80 L76 46 Q60 64 44 46 Z" fill="#334155" stroke="#cbd5e1" stroke-width="2.2" />
        <path d="M60 18 V54 M47 32 H73" stroke="#e3963e" stroke-width="2.4" />
      </svg>
    `;
  }

  // 8) 이동 카드 (전술 보법)
  if (type === "move") {
    return `
      <svg class="card-art-svg" viewBox="0 0 120 72" aria-hidden="true">
        <defs>
          <radialGradient id="ca_g_${id}" cx="50%" cy="50%" r="58%">
            <stop offset="0%" stop-color="#15803d" stop-opacity="0.58" />
            <stop offset="100%" stop-color="#0c1712" />
          </radialGradient>
        </defs>
        <rect width="120" height="72" fill="url(#ca_g_${id})" />
        <path d="M22 46 Q56 18 96 36" fill="none" stroke="#4ade80" stroke-width="3.5" stroke-linecap="round" />
        <polygon points="102,38 86,28 89,45" fill="#86efac" />
        <path d="M26 56 Q54 34 80 46" fill="none" stroke="#bbf7d0" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.65" />
      </svg>
    `;
  }

  // 9) 기본 공격/스킬 (강철 검격 참격)
  return `
    <svg class="card-art-svg" viewBox="0 0 120 72" aria-hidden="true">
      <defs>
        <radialGradient id="ca_g_${id}" cx="50%" cy="48%" r="58%">
          <stop offset="0%" stop-color="#b91c1c" stop-opacity="0.68" />
          <stop offset="100%" stop-color="#190d12" />
        </radialGradient>
      </defs>
      <rect width="120" height="72" fill="url(#ca_g_${id})" />
      <!-- 붉은 검기 호 -->
      <path d="M20 56 Q56 12 102 22" fill="none" stroke="#f87171" stroke-width="6" stroke-linecap="round" opacity="0.55" />
      <!-- 대각선 강철 검신 -->
      <polygon points="26,56 84,12 96,18 42,62" fill="#e2e8f0" stroke="#ffffff" stroke-width="1" />
      <rect x="26" y="47" width="18" height="4.5" rx="1.5" transform="rotate(42 35 49)" fill="#e3963e" />
    </svg>
  `;
}

// ==========================================================
// v0.27 투명 PNG 일러스트 <img> 렌더링 (이미지 로드 실패 시에만 기존 SVG 자동 폴백)
// ==========================================================
function escapeHtmlAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getHeroArtDef(classId, data) {
  const safeId = classId || "iron_mercenary";
  const fromData = data && data.sprites && data.sprites.heroes && data.sprites.heroes[safeId];
  return (
    fromData || {
      src: `./assets/heroes/${safeId}.png`,
      facing: "right",
      heightPct: 78,
      offsetY: 0,
      alt: "영웅"
    }
  );
}

function getEnemyArtDef(enemyId, data, isBoss = false) {
  const safeId = enemyId || "skeleton_swordsman";
  const fromData = data && data.sprites && data.sprites.enemies && data.sprites.enemies[safeId];
  return (
    fromData || {
      src: `./assets/enemies/${safeId}.png`,
      facing: "left",
      heightPct: isBoss ? 85 : 76,
      offsetY: 0,
      alt: "적"
    }
  );
}

/**
 * 영웅 투명 PNG 일러스트 렌더링 (기본 우측 방향, 배후 침투 등 방향 전환 시에만 scaleX(-1))
 * 이미지 로드 실패 시에만 기존 SVG(renderHeroCombatSvg)로 폴백
 */
export function renderHeroCombatArt(classId, { faceLeft = false, data = null, profile = null } = {}) {
  const def = getHeroArtDef(classId, data);
  const needsFlip = (def.facing === "left" && !faceLeft) || (def.facing !== "left" && faceLeft);
  const heightPct = Math.max(50, Math.min(80, Number(def.heightPct) || 68));
  const offsetY = Number(def.offsetY) || 0;

  // profile + data가 있으면 ModularCharacterRenderer (768x1024, 피벗 384,970, 180ms 망토 루프)로 실시간 렌더링
  if (profile && data) {
    const fallbackHtml = renderLayeredHeroMarkup({
      classId,
      profile,
      data,
      fallbackSrc: def.src,
      fallbackAlt: def.alt || "영웅",
      svgFallbackHtml: renderHeroCombatSvg(classId)
    });
    const modularHtml = renderModularCharacterCanvasHtml({
      profile,
      data,
      flipX: needsFlip,
      flutter: true,
      className: "modular-char-canvas sprite-idle-breathe",
      alt: def.alt || "영웅",
      fallbackHtml
    });
    return `
      <div
        class="unit-figure-wrap sprite-stage-unit modular-stage-unit"
        style="--sprite-height:${heightPct}%; --sprite-offset-y:${offsetY}px;"
      >
        <div class="sprite-ground-shadow" aria-hidden="true"></div>
        ${modularHtml}
      </div>
    `;
  }

  return `
    <div
      class="unit-figure-wrap sprite-stage-unit ${needsFlip ? "flip-x" : ""}"
      style="--sprite-height:${heightPct}%; --sprite-offset-y:${offsetY}px;"
    >
      <div class="sprite-ground-shadow" aria-hidden="true"></div>
      <img
        class="combat-sprite-img sprite-idle-breathe"
        src="${escapeHtmlAttr(def.src)}"
        alt="${escapeHtmlAttr(def.alt || "영웅")}"
        draggable="false"
        onerror="this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');"
      />
      <div class="sprite-svg-fallback hidden" aria-hidden="true">
        ${renderHeroCombatSvg(classId)}
      </div>
    </div>
  `;
}

/**
 * 적 투명 PNG 일러스트 렌더링 (기본 좌측 방향, 배후 침투 등 방향 전환 시에만 scaleX(-1))
 * 이미지 로드 실패 시에만 기존 SVG(renderEnemyCombatSvg)로 폴백
 */
export function renderEnemyCombatArt(enemyId, { faceRight = false, isBoss = false, data = null } = {}) {
  const def = getEnemyArtDef(enemyId, data, isBoss);
  const needsFlip = (def.facing === "right" && !faceRight) || (def.facing !== "right" && faceRight);
  const heightPct = Math.max(50, Math.min(80, Number(def.heightPct) || (isBoss ? 75 : 65)));
  const offsetY = Number(def.offsetY) || 0;

  return `
    <div
      class="unit-figure-wrap sprite-stage-unit ${isBoss ? "is-boss-sprite" : ""} ${needsFlip ? "flip-x" : ""}"
      style="--sprite-height:${heightPct}%; --sprite-offset-y:${offsetY}px;"
    >
      <div class="sprite-ground-shadow ${isBoss ? "boss-shadow" : ""}" aria-hidden="true"></div>
      <img
        class="combat-sprite-img sprite-idle-breathe enemy-idle-delay"
        src="${escapeHtmlAttr(def.src)}"
        alt="${escapeHtmlAttr(def.alt || "적")}"
        draggable="false"
        onerror="this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');"
      />
      <div class="sprite-svg-fallback hidden" aria-hidden="true">
        ${renderEnemyCombatSvg(enemyId)}
      </div>
    </div>
  `;
}

/**
 * 전투 배경 렌더링:
 * - 1층 폐허 예배당: ./assets/backgrounds/crypt_chapel.jpg (cover + 어두운 가독성 그라데이션 오버레이)
 * - 2·3층: 층별 배경 적용, 이미지 로드 실패 시 기존 SVG(renderCombatArenaBgSvg) 자동 폴백
 */
export function renderCombatArenaBg(floor = 1, torchPct = 100, data = null) {
  const bgMap = (data && data.sprites && data.sprites.backgrounds) || {};
  const floorKey = String(floor);
  const fallbackSrc =
    floor === 1
      ? "./assets/backgrounds/crypt_chapel.jpg"
      : `./assets/backgrounds/arena_floor${Math.min(3, Math.max(1, floor))}.svg`;
  const def = bgMap[floorKey] || bgMap["1"] || { src: fallbackSrc, alt: "전투 배경" };

  const ratio = Math.max(0, Math.min(1, torchPct / 100));
  const darkOpacity = Math.max(0.05, Math.min(0.74, 0.76 - ratio * 0.7)).toFixed(2);
  const flickerOpacity = (0.18 + ratio * 0.42).toFixed(2);

  return `
    <div class="combat-bg-stage" aria-hidden="true">
      <img
        class="combat-bg-img"
        src="${escapeHtmlAttr(def.src)}"
        alt="${escapeHtmlAttr(def.alt || "전투 배경")}"
        draggable="false"
        onerror="this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');"
      />
      <div class="combat-bg-svg-fallback hidden">
        ${renderCombatArenaBgSvg(floor, torchPct)}
      </div>
      <!-- 거리 칸 표시 · HP · 의도 UI 가독성을 높이는 어두운 그라데이션 오버레이 -->
      <div class="combat-readability-overlay"></div>
      <!-- 벽면 횃불 미세 일렁임 조명 -->
      <div class="combat-torch-flicker-layer floor-${floor}" style="opacity:${flickerOpacity};"></div>
      <!-- 횃불 밝기(%) 연동 실시간 어둠 장막 -->
      <div class="combat-darkness-veil" style="opacity:${darkOpacity};"></div>
    </div>
  `;
}
