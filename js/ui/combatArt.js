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

      <!-- 석조 바닥 (Flagstone Floor — 하단 카드 영역까지 풀블리드) -->
      <rect x="0" y="258" width="960" height="142" fill="url(#ca_floorGrad)" />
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
/**
 * 카드 등급 보석(Gemstone) SVG 렌더러 (v0.51)
 * - 텍스트 배지("고급"/"희귀")가 카드 일러스트와 사거리 표시를 가리던 문제를 없애고,
 *   카드 상단 프레임 중앙에 박힌 다면체 보석 색상으로 등급을 직관적으로 표현합니다.
 *   · starter / common : 백은 수정 (일반)
 *   · uncommon         : 사파이어 청옥 (고급)
 *   · rare             : 황금 호박석 (희귀)
 *   · curse            : 흑요석 암자주 (방해)
 */
const RARITY_GEM_PALETTE = {
  starter:   { label: "기본", hi: "#f8fafc", mid: "#cbd5e1", low: "#475569", rim: "#e2e8f0", frame: "#94a3b8", tier: 1 },
  common:    { label: "일반", hi: "#ffffff", mid: "#e2e8f0", low: "#64748b", rim: "#f8fafc", frame: "#cbd5e1", tier: 1 },
  uncommon:  { label: "희귀", hi: "#e0f2fe", mid: "#38bdf8", low: "#1d4ed8", rim: "#93c5fd", frame: "#60a5fa", tier: 2 },
  rare:      { label: "희귀", hi: "#e0f2fe", mid: "#38bdf8", low: "#1d4ed8", rim: "#93c5fd", frame: "#60a5fa", tier: 2 },
  epic:      { label: "영웅", hi: "#f5d0fe", mid: "#a855f7", low: "#581c87", rim: "#e879f9", frame: "#c084fc", tier: 3 },
  legendary: { label: "전설", hi: "#fefce8", mid: "#fb923c", low: "#b45309", rim: "#fde047", frame: "#facc15", tier: 4 },
  curse:     { label: "방해", hi: "#cbd5e1", mid: "#475569", low: "#0f172a", rim: "#64748b", frame: "#52525b", tier: 0 },
  signature: { label: "고유", hi: "#ffffff", mid: "#a5f3fc", low: "#7e22ce", rim: "#fef08a", frame: "#fef08a", tier: 4 }
};

export function renderCardRarityGemSvg(rarity = "common") {
  const normKey = rarity === "uncommon" ? "rare" : rarity;
  const key = RARITY_GEM_PALETTE[normKey] ? normKey : "common";
  const p = RARITY_GEM_PALETTE[key];
  const crownProngs =
    p.tier >= 4
      ? `<polygon points="12,0 14.4,3.8 12,2.4 9.6,3.8" fill="${p.rim}" />
         <polygon points="24,12 20.2,14.4 21.6,12 20.2,9.6" fill="${p.rim}" />
         <polygon points="12,24 9.6,20.2 12,21.6 14.4,20.2" fill="${p.rim}" />
         <polygon points="0,12 3.8,9.6 2.4,12 3.8,14.4" fill="${p.rim}" />`
      : p.tier === 3
      ? `<circle cx="12" cy="1.8" r="1.4" fill="${p.rim}" />
         <circle cx="22.2" cy="12" r="1.2" fill="${p.rim}" />
         <circle cx="1.8" cy="12" r="1.2" fill="${p.rim}" />`
      : "";
  return `
    <span class="card-rarity-gem rarity-${key}" title="등급: ${p.label}" aria-label="등급 ${p.label}">
      <svg class="rarity-gem-svg" viewBox="0 0 24 24" aria-hidden="true">
        ${crownProngs}
        <!-- 금속 보석 받침(베젤) -->
        <polygon points="12,1.6 22.4,12 12,22.4 1.6,12" fill="#151018" stroke="${p.frame}" stroke-width="2" />
        <!-- 다면체 보석 컷팅 -->
        <polygon points="12,4 19.6,12 12,20 4.4,12" fill="${p.mid}" stroke="${p.rim}" stroke-width="0.9" />
        <polygon points="12,4 19.6,12 12,12" fill="${p.hi}" opacity="0.78" />
        <polygon points="12,20 4.4,12 12,12" fill="${p.low}" opacity="0.82" />
        <polygon points="12,20 19.6,12 12,12" fill="${p.low}" opacity="0.48" />
        <!-- 중앙 반짝임 하이라이트 -->
        <polygon points="12,7.6 15.6,12 12,16.4 8.4,12" fill="${p.hi}" opacity="0.9" />
        <circle cx="10.2" cy="9.6" r="1.4" fill="#ffffff" />
      </svg>
    </span>
  `;
}

/**
 * v0.58 전 직업 고퀄리티 다크 판타지 애니-페인팅 카드 일러스트 매핑 (18종 · assets/cards/*.jpg)
 * - 캐릭터 화풍과 통일된 640×480(4:3) 일러스트를 전투 손패 · 확대 프리뷰 · 카드 보상 · 덱 뷰어 전체에 적용
 * - 후퇴/회피 계열은 card_move_dash.jpg를 좌우 반전(flipX)해 방향감 직관화
 */
const CARD_ART_BASE = "./assets/cards/";

const CARD_ART_ID_MAP = {
  // 철갑 용병 (iron_mercenary) — v0.59 0~5코스트 25종 전체 전용 아트워크 매핑
  strike_slash:     { file: "card_iron_slash.jpg",          pos: "50% 24%" },
  pommel_bash:      { file: "card_iron_slash.jpg",          pos: "50% 26%" },
  halberd_sweep:    { file: "card_iron_halberd_sweep.jpg",  pos: "48% 48%" },
  halberd_hook:     { file: "card_iron_halberd_sweep.jpg",  pos: "54% 42%" },
  heavy_cleave:     { file: "card_iron_cleave.jpg",         pos: "50% 34%" },
  lunging_thrust:   { file: "card_iron_thrust.jpg",         pos: "50% 26%" },
  battering_charge: { file: "card_iron_thrust.jpg",         pos: "48% 26%" },
  throwing_axe:     { file: "card_iron_axe_throw.jpg",      pos: "54% 44%" },
  iron_guard:       { file: "card_iron_guard.jpg",          pos: "50% 32%" },
  brace_stance:     { file: "card_iron_guard.jpg",          pos: "50% 34%" },
  iron_rampart:     { file: "card_iron_iron_bastion.jpg",   pos: "50% 45%" },
  spiked_plate:     { file: "card_iron_spiked_plate.jpg",   pos: "50% 34%" },
  fortress_oath:    { file: "card_iron_iron_bastion.jpg",   pos: "50% 40%" },
  shield_slam:      { file: "card_iron_slam.jpg",           pos: "50% 32%" },
  colossus_slam:    { file: "card_iron_slam.jpg",           pos: "50% 36%" },
  war_cry:          { file: "card_iron_warcry.jpg",         pos: "50% 26%" },
  battle_forged:    { file: "card_iron_warcry.jpg",         pos: "50% 28%" },
  armor_breaker:    { file: "card_iron_armor_break.jpg",    pos: "50% 48%" },
  steel_whirlwind:  { file: "card_iron_whirlwind.jpg",      pos: "50% 40%" },
  war_horn:         { file: "card_iron_war_horn.jpg",       pos: "54% 44%" },
  wall_crush:       { file: "card_iron_wall_crush.jpg",     pos: "50% 46%" },
  iron_bastion:     { file: "card_iron_iron_bastion.jpg",   pos: "50% 44%" },
  earth_splitter:   { file: "card_iron_earth_splitter.jpg", pos: "50% 46%" },
  titan_verdict:    { file: "card_iron_titan_verdict.jpg",  pos: "50% 44%" },
  steel_tempest:    { file: "card_iron_steel_tempest.jpg",  pos: "50% 48%" },

  // 공용 이동 (neutral)
  step_forward:     { file: "card_move_dash.jpg",      pos: "54% 34%", flipX: false },
  step_back:        { file: "card_move_dash.jpg",      pos: "46% 34%", flipX: true  },

  // 그림자 약탈자 (shadow_raider) — v0.60 0~5코스트 23종 전용 아트워크 매핑
  quick_dagger:     { file: "card_rogue_dagger_flurry.jpg",    pos: "50% 34%" },
  venom_stab:       { file: "card_rogue_poison.jpg",           pos: "50% 30%" },
  throwing_knife:   { file: "card_rogue_bolt_harass.jpg",      pos: "54% 42%" },
  feint_parry:      { file: "card_rogue_prep.jpg",             pos: "50% 42%" },
  twin_fangs:       { file: "card_rogue_poison.jpg",           pos: "50% 32%" },
  plague_flask:     { file: "card_rogue_toxin_burst.jpg",      pos: "50% 46%" },
  venom_catalyst:   { file: "card_rogue_toxin_burst.jpg",      pos: "50% 42%" },
  shadow_ambush:    { file: "card_rogue_phantom.jpg",          pos: "50% 30%" },
  flank_step:       { file: "card_rogue_phantom.jpg",          pos: "50% 28%" },
  caltrop_toss:     { file: "card_rogue_shadow_barrage.jpg",   pos: "50% 44%" },
  smoke_step:       { file: "card_rogue_night_shroud.jpg",     pos: "46% 38%" },
  phantom_execution:{ file: "card_rogue_abyss_assassinate.jpg",pos: "50% 40%" },
  evasive_roll:     { file: "card_move_dash.jpg",              pos: "46% 34%", flipX: true  },
  shadow_prep:      { file: "card_rogue_prep.jpg",             pos: "50% 45%" },
  crossbow_harass:  { file: "card_rogue_bolt_harass.jpg",      pos: "52% 44%" },
  venom_thrust:     { file: "card_rogue_venom_thrust.jpg",     pos: "50% 44%" },
  dagger_flurry:    { file: "card_rogue_dagger_flurry.jpg",    pos: "50% 40%" },
  venom_volley:     { file: "card_rogue_venom_volley.jpg",     pos: "50% 44%" },
  toxin_burst:      { file: "card_rogue_toxin_burst.jpg",      pos: "50% 48%" },
  night_shroud:     { file: "card_rogue_night_shroud.jpg",     pos: "50% 40%" },
  shadow_barrage:   { file: "card_rogue_shadow_barrage.jpg",   pos: "50% 46%" },
  abyss_assassinate:{ file: "card_rogue_abyss_assassinate.jpg",pos: "50% 44%" },
  plague_eclipse:   { file: "card_rogue_plague_eclipse.jpg",   pos: "50% 42%" },

  // 성역의 심판관 (sanctum_inquisitor) — v0.61 0~5코스트 22종 전용 아트워크 매핑
  holy_smite:          { file: "card_inquisitor_flail.jpg",        pos: "48% 30%" },
  cinder_wave:         { file: "card_inq_purify_wave.jpg",         pos: "50% 42%" },
  censer_swing:        { file: "card_inq_heal_prayer.jpg",         pos: "46% 42%" },
  radiant_verdict:     { file: "card_inq_retribution_flail.jpg",   pos: "50% 46%" },
  zealot_brand:        { file: "card_inquisitor_flail.jpg",        pos: "50% 28%" },
  solar_flare:         { file: "card_inq_purify_wave.jpg",         pos: "50% 36%" },
  sanctified_ward:     { file: "card_inq_divine_grace.jpg",        pos: "50% 42%" },
  ember_prayer:        { file: "card_inq_blessing.jpg",            pos: "50% 42%" },
  ash_consecration:    { file: "card_inq_sanctuary_cathedral.jpg", pos: "50% 44%" },
  martyr_vow:          { file: "card_inq_smite_buff.jpg",          pos: "50% 38%" },
  judgment_pillar:     { file: "card_inquisitor_pillar.jpg",       pos: "46% 34%" },
  pilgrim_march:       { file: "card_move_dash.jpg",               pos: "54% 34%", flipX: false },
  sacred_blessing:     { file: "card_inq_blessing.jpg",            pos: "50% 44%" },
  smite_empower:       { file: "card_inq_smite_buff.jpg",          pos: "50% 40%" },
  holy_bolt:           { file: "card_inq_holy_bolt.jpg",           pos: "50% 44%" },
  healing_prayer:      { file: "card_inq_heal_prayer.jpg",         pos: "50% 44%" },
  divine_grace:        { file: "card_inq_divine_grace.jpg",        pos: "50% 44%" },
  retribution_flail:   { file: "card_inq_retribution_flail.jpg",   pos: "50% 48%" },
  purifying_light:     { file: "card_inq_purify_wave.jpg",         pos: "50% 44%" },
  sanctuary_cathedral: { file: "card_inq_sanctuary_cathedral.jpg", pos: "50% 42%" },
  wrath_hammer:        { file: "card_inq_wrath_hammer.jpg",        pos: "50% 48%" },
  grand_judgment:      { file: "card_inq_grand_judgment.jpg",      pos: "50% 40%" },

  // 심연의 룬술사 (abyss_runecaster) — v0.64 0~5코스트 22종 전용 아트워크 매핑
  arcane_bolt:         { file: "card_mage_rune_lance.jpg",       pos: "50% 28%" },
  rune_channel:        { file: "card_mage_mana_awaken.jpg",      pos: "50% 44%" },
  void_lance:          { file: "card_mage_rune_lance.jpg",       pos: "50% 34%" },
  rune_spark:          { file: "card_mage_rune_surge.jpg",       pos: "50% 42%" },
  arcane_barrage:      { file: "card_mage_rune_surge.jpg",       pos: "50% 46%" },
  leyline_focus:       { file: "card_mage_arcane_library.jpg",   pos: "50% 44%" },
  force_pulse:         { file: "card_mage_void_wave.jpg",        pos: "50% 44%" },
  mana_barrier:        { file: "card_mage_orb_resonance.jpg",    pos: "50% 46%" },
  aether_push:         { file: "card_mage_void_wave.jpg",        pos: "50% 42%" },
  astral_nova:         { file: "card_mage_nova.jpg",             pos: "50% 40%" },
  singularity_orb:     { file: "card_mage_gravity_collapse.jpg", pos: "50% 42%" },
  phase_retreat:       { file: "card_mage_void_wave.jpg",        pos: "50% 42%" },
  mana_awaken:         { file: "card_mage_mana_awaken.jpg",      pos: "50% 46%" },
  arcane_dagger_throw: { file: "card_mage_arcane_dagger.jpg",    pos: "50% 44%" },
  orb_resonance:       { file: "card_mage_orb_resonance.jpg",    pos: "50% 46%" },
  void_wave:           { file: "card_mage_void_wave.jpg",        pos: "50% 46%" },
  rune_surge_spears:   { file: "card_mage_rune_surge.jpg",       pos: "50% 44%" },
  gravity_collapse:    { file: "card_mage_gravity_collapse.jpg", pos: "50% 44%" },
  arcane_library:      { file: "card_mage_arcane_library.jpg",   pos: "50% 44%" },
  arcane_dagger_storm: { file: "card_mage_dagger_storm.jpg",     pos: "50% 44%" },
  astral_cannon:       { file: "card_mage_astral_cannon.jpg",    pos: "50% 46%" },
  void_cataclysm:      { file: "card_mage_void_cataclysm.jpg",   pos: "50% 42%" },

  // 심연 추적자 (abyss_hunter) — v0.62 0~5코스트 22종 전용 아트워크 매핑
  bolt_shot:          { file: "card_hunter_shot.jpg",             pos: "50% 34%" },
  snare_shot:         { file: "card_hunter_bear_trap.jpg",        pos: "50% 42%" },
  quick_reload:       { file: "card_hunter_wind_quiver.jpg",      pos: "50% 42%" },
  rapid_bolts:        { file: "card_hunter_triple_shot.jpg",      pos: "52% 40%" },
  barbed_volley:      { file: "card_hunter_arrow_rain.jpg",       pos: "50% 40%" },
  trackers_mark:      { file: "card_hunter_hawk_eye.jpg",         pos: "50% 38%" },
  piercing_snipe:     { file: "card_hunter_snipe.jpg",            pos: "52% 36%" },
  concussive_trap:    { file: "card_hunter_bear_trap.jpg",        pos: "50% 46%" },
  eagle_focus:        { file: "card_hunter_hawk_eye.jpg",         pos: "50% 42%" },
  killshot_arrow:     { file: "card_hunter_shield_pierce.jpg",    pos: "50% 44%" },
  stalker_instinct:   { file: "card_hunter_snipe.jpg",            pos: "48% 34%" },
  ranger_roll:        { file: "card_move_dash.jpg",               pos: "46% 34%", flipX: true },
  wind_quiver:        { file: "card_hunter_wind_quiver.jpg",      pos: "50% 46%" },
  triple_shot:        { file: "card_hunter_triple_shot.jpg",      pos: "50% 44%" },
  steel_bear_trap:    { file: "card_hunter_bear_trap.jpg",        pos: "50% 46%" },
  siege_load:         { file: "card_hunter_siege_load.jpg",       pos: "50% 46%" },
  arrow_rain:         { file: "card_hunter_arrow_rain.jpg",       pos: "50% 44%" },
  shield_pierce_bolt: { file: "card_hunter_shield_pierce.jpg",    pos: "50% 46%" },
  gale_arrow_storm:   { file: "card_hunter_gale_storm.jpg",       pos: "50% 42%" },
  hawk_eye:           { file: "card_hunter_hawk_eye.jpg",         pos: "50% 40%" },
  abyss_railbolt:     { file: "card_hunter_abyss_railbolt.jpg",   pos: "50% 46%" },
  starfall_barrage:   { file: "card_hunter_starfall_barrage.jpg", pos: "50% 44%" },

  // 핏빛 서약자 (blood_oathbound) — v0.63 0~5코스트 22종 전용 아트워크 매핑
  blood_slash:         { file: "card_blood_fury_axe.jpg",     pos: "50% 42%" },
  crimson_reap:        { file: "card_blood_scythe.jpg",       pos: "52% 36%" },
  crimson_lunge:       { file: "card_blood_execute.jpg",      pos: "48% 32%" },
  crimson_fang:        { file: "card_blood_scythe.jpg",       pos: "50% 34%" },
  blood_frenzy:        { file: "card_blood_whirlwind.jpg",    pos: "50% 42%" },
  vampiric_sweep:      { file: "card_blood_scythe_sweep.jpg", pos: "50% 42%" },
  sanguine_offering:   { file: "card_blood_thirst.jpg",       pos: "50% 44%" },
  clot_armor:          { file: "card_blood_barrier.jpg",      pos: "50% 44%" },
  abyss_execution:     { file: "card_blood_execute.jpg",      pos: "52% 38%" },
  hemorrhage_rite:     { file: "card_blood_berserker.jpg",    pos: "50% 42%" },
  sanguine_storm:      { file: "card_blood_whirlwind.jpg",    pos: "50% 46%" },
  immortal_oath:       { file: "card_blood_chalice.jpg",      pos: "50% 42%" },
  blood_thirst:        { file: "card_blood_thirst.jpg",       pos: "50% 46%" },
  fury_axe:            { file: "card_blood_fury_axe.jpg",     pos: "50% 44%" },
  blood_scythe_sweep:  { file: "card_blood_scythe_sweep.jpg", pos: "50% 44%" },
  blood_barrier:       { file: "card_blood_barrier.jpg",      pos: "50% 46%" },
  blood_whirlwind:     { file: "card_blood_whirlwind.jpg",    pos: "50% 46%" },
  life_drain:          { file: "card_blood_life_drain.jpg",   pos: "50% 44%" },
  berserker_avatar:    { file: "card_blood_berserker.jpg",    pos: "50% 44%" },
  blood_chalice_power: { file: "card_blood_chalice.jpg",      pos: "50% 46%" },
  blood_guillotine:    { file: "card_blood_guillotine.jpg",   pos: "50% 48%" },
  blood_moon_cleave:   { file: "card_blood_moon_cleave.jpg",  pos: "50% 40%" },

  // v0.74 전 6직업 고유 카드 (선천성 · 보존 · 소멸) 30종 아트워크 매핑
  sig_iron_charge:   { file: "card_iron_thrust.jpg",             pos: "50% 30%" },
  sig_iron_breath:   { file: "card_iron_warcry.jpg",             pos: "50% 34%" },
  sig_iron_hone:     { file: "card_iron_cleave.jpg",             pos: "50% 36%" },
  sig_iron_brace:    { file: "card_iron_spiked_plate.jpg",       pos: "50% 36%" },
  sig_iron_hook:     { file: "card_iron_halberd_sweep.jpg",      pos: "50% 42%" },

  sig_rogue_veil:    { file: "card_rogue_night_shroud.jpg",      pos: "50% 36%" },
  sig_rogue_smoke:   { file: "card_move_dash.jpg",               pos: "46% 34%", flipX: true },
  sig_rogue_poison:  { file: "card_rogue_poison.jpg",            pos: "50% 34%" },
  sig_rogue_step:    { file: "card_rogue_phantom.jpg",           pos: "50% 30%" },
  sig_rogue_feint:   { file: "card_rogue_prep.jpg",              pos: "50% 44%" },

  sig_inq_sanctuary: { file: "card_inq_sanctuary_cathedral.jpg", pos: "50% 40%" },
  sig_inq_cinder:    { file: "card_inq_purify_wave.jpg",         pos: "50% 40%" },
  sig_inq_purify:    { file: "card_inquisitor_pillar.jpg",       pos: "50% 34%" },
  sig_inq_grace:     { file: "card_inq_divine_grace.jpg",        pos: "50% 42%" },
  sig_inq_smite:     { file: "card_inq_smite_buff.jpg",          pos: "50% 40%" },

  sig_mage_surge:    { file: "card_mage_mana_awaken.jpg",        pos: "50% 44%" },
  sig_mage_blink:    { file: "card_mage_gravity_collapse.jpg",   pos: "50% 42%" },
  sig_mage_detonate: { file: "card_mage_nova.jpg",               pos: "50% 38%" },
  sig_mage_ward:     { file: "card_mage_orb_resonance.jpg",      pos: "50% 44%" },
  sig_mage_pulse:    { file: "card_mage_void_wave.jpg",          pos: "50% 44%" },

  sig_hunter_mark:   { file: "card_hunter_hawk_eye.jpg",         pos: "50% 40%" },
  sig_hunter_vault:  { file: "card_hunter_shot.jpg",             pos: "50% 34%" },
  sig_hunter_prep:   { file: "card_hunter_wind_quiver.jpg",      pos: "50% 44%" },
  sig_hunter_load:   { file: "card_hunter_siege_load.jpg",       pos: "50% 44%" },
  sig_hunter_flare:  { file: "card_hunter_arrow_rain.jpg",       pos: "50% 40%" },

  sig_blood_pact:    { file: "card_blood_thirst.jpg",            pos: "50% 44%" },
  sig_blood_siphon:  { file: "card_blood_life_drain.jpg",        pos: "50% 44%" },
  sig_blood_burst:   { file: "card_blood_berserker.jpg",         pos: "50% 42%" },
  sig_blood_harden:  { file: "card_blood_barrier.jpg",           pos: "50% 44%" },
  sig_blood_reap:    { file: "card_blood_scythe_sweep.jpg",      pos: "50% 44%" },

  // v0.97 철갑 용병(파이터) 확장 17종 전용 카드 일러스트 매핑 (512x384 고화질 전용 아트워크)
  shield_counter_guard: { file: "card_iron_shield_parry.jpg",   pos: "50% 40%" },
  thorn_ram:            { file: "card_iron_spike_charge.jpg",   pos: "50% 40%" },
  plated_advance:       { file: "card_iron_iron_march.jpg",     pos: "50% 38%" },
  blade_parry:          { file: "card_iron_parry.jpg",          pos: "50% 40%" },
  quick_draw_slash:     { file: "card_iron_dash.jpg",           pos: "50% 40%" },
  cross_slash:          { file: "card_iron_cross.jpg",          pos: "50% 42%" },
  falchion_cleave:      { file: "card_iron_falchion.jpg",       pos: "50% 40%" },
  sword_aura_surge:     { file: "card_iron_blade_surge.jpg",    pos: "50% 40%" },
  polearm_snag:         { file: "card_iron_shaft_hook.jpg",     pos: "50% 40%" },
  pursuit_thrust:       { file: "card_iron_pursuit_thrust.jpg", pos: "50% 40%" },
  pike_skewer:          { file: "card_iron_pierce.jpg",         pos: "50% 42%" },
  seismic_stomp:        { file: "card_iron_earthquake.jpg",     pos: "50% 42%" },
  armor_shatter:        { file: "card_iron_armor_shatter.jpg",  pos: "50% 40%" },
  momentum_stride:      { file: "card_iron_momentum.jpg",       pos: "50% 38%" },
  heavy_windup:         { file: "card_iron_steel_stance.jpg",   pos: "50% 36%" },
  twin_heave:           { file: "card_iron_dual_strike.jpg",    pos: "50% 40%" },
  greatsword_arc:       { file: "card_iron_storm_strike.jpg",   pos: "50% 42%" },

  // v0.98 그림자 약탈자(도적) 확장 16종 전용 카드 일러스트 매핑 (512x384 고화질 전용 아트워크)
  hidden_shiv:      { file: "card_rogue_concealed_dagger.jpg", pos: "50% 40%" },
  twin_cut:         { file: "card_rogue_twin_cross.jpg",       pos: "50% 40%" },
  shadow_dance:     { file: "card_rogue_shadow_dance.jpg",     pos: "50% 38%" },
  blade_tempo:      { file: "card_rogue_assassin_rhythm.jpg",  pos: "50% 40%" },
  torch_snuff:      { file: "card_rogue_snuff_lantern.jpg",    pos: "50% 40%" },
  pickpocket_slash: { file: "card_rogue_pickpocket_slash.jpg", pos: "50% 40%" },
  phantom_decoy:    { file: "card_rogue_shadow_clone.jpg",     pos: "50% 38%" },
  eclipse_ambush:   { file: "card_rogue_eclipse_ambush.jpg",   pos: "50% 40%" },
  rapier_riposte:   { file: "card_rogue_rapier_riposte.jpg",   pos: "50% 40%" },
  rapier_lunge:     { file: "card_rogue_rapier_pierce.jpg",    pos: "50% 40%" },
  venom_contagion:  { file: "card_rogue_plague_spread.jpg",    pos: "50% 42%" },
  corrosive_serum:  { file: "card_rogue_corrosive_venom.jpg",  pos: "50% 42%" },
  bolas_shot:       { file: "card_rogue_snare_bolt.jpg",       pos: "50% 40%" },
  recoil_bolt:      { file: "card_rogue_recoil_shot.jpg",      pos: "50% 40%" },
  wire_snare:       { file: "card_rogue_wire_trap.jpg",        pos: "50% 42%" },
  shadow_crossfire: { file: "card_rogue_shadow_crossfire.jpg", pos: "50% 42%" },

  // v0.99 성역의 심판관(성직자) 확장 16종 전용 카드 일러스트 매핑 (512x384 고화질 전용 아트워크)
  holy_advance:        { file: "card_cleric_holy_advance.jpg",        pos: "50% 40%" },
  smite_flurry:        { file: "card_cleric_smite_flurry.jpg",        pos: "50% 40%" },
  aegis_bash:          { file: "card_cleric_holy_shield_bash.jpg",    pos: "50% 40%" },
  crusader_oath:       { file: "card_cleric_crusader_vow.jpg",        pos: "50% 40%" },
  ember_spread:        { file: "card_cleric_spread_ember.jpg",        pos: "50% 42%" },
  ash_mark:            { file: "card_cleric_ashen_brand.jpg",         pos: "50% 40%" },
  purgatory_censer:    { file: "card_cleric_purgatory_censer.jpg",    pos: "50% 40%" },
  sacred_immolation:   { file: "card_cleric_sacred_combust.jpg",      pos: "50% 40%" },
  radiant_shard:       { file: "card_cleric_light_shard.jpg",         pos: "50% 40%" },
  luminous_prayer:     { file: "card_cleric_radiant_prayer.jpg",      pos: "50% 38%" },
  exorcism_beam:       { file: "card_cleric_exorcism_ray.jpg",        pos: "50% 40%" },
  solar_lance:         { file: "card_cleric_solar_judgment.jpg",      pos: "50% 40%" },
  mercy_ward:          { file: "card_cleric_mercy_barrier.jpg",       pos: "50% 40%" },
  martyr_crown:        { file: "card_cleric_thorn_crown.jpg",         pos: "50% 38%" },
  bell_of_grace:       { file: "card_cleric_grace_bell.jpg",          pos: "50% 38%" },
  penance_retribution: { file: "card_cleric_penance_retribution.jpg", pos: "50% 40%" },

  // v1.00 심연 추적자(레인저) 확장 16종 전용 카드 일러스트 매핑 (512x384 고화질 전용 아트워크)
  wind_string_draw:      { file: "card_ranger_wind_bowstring.jpg",      pos: "50% 40%" },
  gale_snap_shot:        { file: "card_ranger_gale_shot.jpg",           pos: "50% 40%" },
  acrobatic_volley:      { file: "card_ranger_arcing_leap.jpg",         pos: "50% 38%" },
  tempest_prelude:       { file: "card_ranger_arrow_storm_prelude.jpg", pos: "50% 40%" },
  sniper_breath:         { file: "card_ranger_sniper_breath.jpg",       pos: "50% 38%" },
  heavy_bolt_load:       { file: "card_ranger_heavy_bolt_load.jpg",     pos: "50% 42%" },
  long_range_snipe:      { file: "card_ranger_long_range_snipe.jpg",    pos: "50% 40%" },
  siege_breaker_shot:    { file: "card_ranger_siege_pierce_shot.jpg",   pos: "50% 40%" },
  hawk_scout:            { file: "card_ranger_hawk_scout.jpg",          pos: "50% 38%" },
  mark_seeker_shot:      { file: "card_ranger_marked_homing_shot.jpg",  pos: "50% 40%" },
  bounty_arrow:          { file: "card_ranger_bounty_hunt.jpg",         pos: "50% 40%" },
  predator_mark_barrage: { file: "card_ranger_vital_volley_mark.jpg",   pos: "50% 40%" },
  briar_snare_trap:      { file: "card_ranger_thorn_vine_trap.jpg",     pos: "50% 42%" },
  counter_snare:         { file: "card_ranger_counter_snare.jpg",       pos: "50% 42%" },
  concussive_wall_bolt:  { file: "card_ranger_shockwave_bolt.jpg",      pos: "50% 40%" },
  hunting_ground_lock:   { file: "card_ranger_hunting_ground_lock.jpg", pos: "50% 42%" },

  // v1.01 핏빛 서약자(바바리안) 확장 16종 전용 카드 일러스트 매핑 (512x384 고화질 전용 아트워크)
  frenzy_dash:          { file: "card_barbarian_mad_charge.jpg",         pos: "50% 40%" },
  berserk_double_chop:  { file: "card_barbarian_berserk_twin_axe.jpg",   pos: "50% 40%" },
  rage_vent:            { file: "card_barbarian_rage_eruption.jpg",      pos: "50% 40%" },
  blood_rage_cleave:    { file: "card_barbarian_frenzied_greataxe.jpg",  pos: "50% 40%" },
  pain_surge:           { file: "card_barbarian_pain_pulse.jpg",         pos: "50% 40%" },
  blood_grit:           { file: "card_barbarian_blood_tenacity.jpg",     pos: "50% 38%" },
  scar_retaliation:     { file: "card_barbarian_scar_counter.jpg",       pos: "50% 40%" },
  crimson_desperation:  { file: "card_barbarian_last_stand_strike.jpg",  pos: "50% 40%" },
  blood_hook_lash:      { file: "card_barbarian_blood_chain_whip.jpg",   pos: "50% 42%" },
  artery_slice:         { file: "card_barbarian_artery_slash.jpg",       pos: "50% 40%" },
  hemorrhage_burst:     { file: "card_barbarian_hemorrhage.jpg",         pos: "50% 42%" },
  crimson_reaper_dance: { file: "card_barbarian_reaper_dance.jpg",       pos: "50% 40%" },
  sanguine_sip:         { file: "card_barbarian_sip_of_blood.jpg",       pos: "50% 40%" },
  blood_ward_reap:      { file: "card_barbarian_blood_veil_harvest.jpg", pos: "50% 40%" },
  crimson_transfusion:  { file: "card_barbarian_crimson_transfusion.jpg",pos: "50% 40%" },
  vampiric_frenzy:      { file: "card_barbarian_blood_feast.jpg",        pos: "50% 40%" },

  // v1.02 심연의 룬술사(마법사) 확장 16종 전용 카드 일러스트 매핑 (512x384 고화질 전용 아트워크)
  rune_echo:        { file: "card_wizard_rune_echo.jpg",         pos: "50% 40%" },
  starlight_bolt:   { file: "card_wizard_starlight_arrow.jpg",   pos: "50% 40%" },
  leyline_siphon:   { file: "card_wizard_leyline_surge.jpg",     pos: "50% 40%" },
  astral_lance:     { file: "card_wizard_constellation_spear.jpg",pos: "50% 40%" },
  spellblade_feint: { file: "card_wizard_spellblade_parry.jpg",  pos: "50% 40%" },
  arcane_slash:     { file: "card_wizard_arcane_slash.jpg",      pos: "50% 40%" },
  phase_step_blade: { file: "card_wizard_phase_slash.jpg",       pos: "50% 40%" },
  runeblade_flurry: { file: "card_wizard_runeblade_flurry.jpg",  pos: "50% 40%" },
  repulsion_spark:  { file: "card_wizard_repulsion_spark.jpg",   pos: "50% 40%" },
  gravity_well:     { file: "card_wizard_gravity_well.jpg",      pos: "50% 42%" },
  spatial_crush:    { file: "card_wizard_spatial_crush.jpg",     pos: "50% 42%" },
  event_horizon:    { file: "card_wizard_event_horizon.jpg",     pos: "50% 42%" },
  aether_mirror:    { file: "card_wizard_aether_mirror.jpg",     pos: "50% 40%" },
  rune_aegis:       { file: "card_wizard_rune_ward.jpg",         pos: "50% 40%" },
  void_prism:       { file: "card_wizard_void_prism.jpg",        pos: "50% 40%" },
  celestial_rift:   { file: "card_wizard_constellation_rift.jpg",pos: "50% 40%" }
};

const ALL_CARD_ART_SRCS = Array.from(
  new Set(Object.values(CARD_ART_ID_MAP).map((v) => `${CARD_ART_BASE}${v.file}`))
);

export function resolveCardArtAsset(card) {
  if (!card || card.type === "curse") return null;
  if (card.id && CARD_ART_ID_MAP[card.id]) {
    const entry = CARD_ART_ID_MAP[card.id];
    return {
      src: `${CARD_ART_BASE}${entry.file}`,
      pos: entry.pos || "50% 32%",
      flipX: Boolean(entry.flipX)
    };
  }
  // 향후 신규 카드가 추가될 경우 직업/유형별 자동 매칭
  if (card.type === "move") {
    return {
      src: `${CARD_ART_BASE}card_move_dash.jpg`,
      pos: "50% 34%",
      flipX: Boolean(card.moveSelf < 0)
    };
  }
  if (card.classId === "shadow_raider") {
    return { src: `${CARD_ART_BASE}${card.stealthBonus || card.stealthGain || card.flipBehind ? "card_rogue_phantom.jpg" : "card_rogue_poison.jpg"}`, pos: "50% 30%", flipX: false };
  }
  if (card.classId === "sanctum_inquisitor") {
    return { src: `${CARD_ART_BASE}${card.type === "defense" || card.type === "skill" ? "card_inquisitor_pillar.jpg" : "card_inquisitor_flail.jpg"}`, pos: "50% 32%", flipX: false };
  }
  if (card.classId === "abyss_runecaster") {
    return { src: `${CARD_ART_BASE}${card.type === "defense" || card.knockback ? "card_mage_nova.jpg" : "card_mage_rune_lance.jpg"}`, pos: "50% 34%", flipX: false };
  }
  if (card.classId === "abyss_hunter") {
    return { src: `${CARD_ART_BASE}${card.mark || card.markBonus ? "card_hunter_snipe.jpg" : "card_hunter_shot.jpg"}`, pos: "50% 34%", flipX: false };
  }
  if (card.classId === "blood_oathbound") {
    return { src: `${CARD_ART_BASE}${card.type === "defense" || card.type === "skill" || card.cost >= 2 ? "card_blood_execute.jpg" : "card_blood_scythe.jpg"}`, pos: "50% 34%", flipX: false };
  }
  if (card.type === "defense") {
    return { src: `${CARD_ART_BASE}card_iron_guard.jpg`, pos: "50% 32%", flipX: false };
  }
  if (card.type === "skill") {
    return { src: `${CARD_ART_BASE}card_iron_warcry.jpg`, pos: "50% 28%", flipX: false };
  }
  return { src: `${CARD_ART_BASE}${card.cost >= 2 ? "card_iron_cleave.jpg" : "card_iron_slash.jpg"}`, pos: "50% 28%", flipX: false };
}

function renderCardArtSvgFallback(card) {
  const id = String((card && card.id) || "c").replace(/[^a-zA-Z0-9_]/g, "");
  const uid = `${id}_${Math.floor(Math.random() * 9999)}`;
  const type = (card && card.type) || "attack";

  // 1) 저주 / 방해 카드 (무거운 사슬 석괴)
  if (type === "curse") {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="50%" cy="46%" r="65%">
            <stop offset="0%" stop-color="#3f3a4d" />
            <stop offset="55%" stop-color="#1c1924" />
            <stop offset="100%" stop-color="#09080d" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <path d="M18 16 Q60 54 142 84 M142 16 Q98 54 18 84" stroke="#52525b" stroke-width="5" stroke-dasharray="10 5" opacity="0.7" />
        <polygon points="80,14 114,34 108,76 80,90 52,76 46,34" fill="#27272a" stroke="#71717a" stroke-width="2" />
        <path d="M62 32 L82 52 L72 78 M98 38 L82 52 L102 64" fill="none" stroke="#991b1b" stroke-width="2.2" />
        <circle cx="82" cy="52" r="5" fill="#ef4444" opacity="0.85" />
      </svg>
    `;
  }

  // 2) 갈고리 당기기 / 사슬 끌기 계열 (자줏빛 사슬 갈고리)
  if (card.pull || id.includes("hook")) {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="55%" cy="48%" r="64%">
            <stop offset="0%" stop-color="#9333ea" stop-opacity="0.85" />
            <stop offset="55%" stop-color="#2e1065" />
            <stop offset="100%" stop-color="#0b0614" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <path d="M14 78 Q58 18 144 38" fill="none" stroke="#c084fc" stroke-width="11" opacity="0.25" stroke-linecap="round" />
        <path d="M16 74 Q64 26 126 42" fill="none" stroke="#f5d0fe" stroke-width="3.5" stroke-dasharray="9 5" stroke-linecap="round" />
        <!-- 강철 갈고리 -->
        <path d="M114 26 Q138 24 140 44 Q138 62 114 58 L124 47 Q130 45 126 36 L112 36 Z" fill="#e2e8f0" stroke="#7e22ce" stroke-width="1.6" />
        <!-- 전사 실루엣 -->
        <path d="M18 98 L28 60 L40 46 L52 54 L46 72 L56 98 Z" fill="#12091c" />
        <circle cx="42" cy="39" r="7" fill="#12091c" />
        <circle cx="96" cy="24" r="2.2" fill="#f5d0fe" />
        <circle cx="132" cy="70" r="2" fill="#d8b4fe" />
      </svg>
    `;
  }

  // 3) 돌진 찌르기 / 충각 돌진 / 자루 치기 (황금 화염 돌파 창격)
  if (id.includes("lunging") || id.includes("battering") || id.includes("pommel")) {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="62%" cy="46%" r="62%">
            <stop offset="0%" stop-color="#fde047" stop-opacity="0.92" />
            <stop offset="35%" stop-color="#ea580c" stop-opacity="0.88" />
            <stop offset="72%" stop-color="#451209" />
            <stop offset="100%" stop-color="#120706" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <!-- 폭렬 광선 -->
        <polygon points="104,44 156,16 122,48 158,64 114,56 142,90 96,58" fill="#fef08a" opacity="0.6" />
        <path d="M10 64 Q64 42 138 36" fill="none" stroke="#fb923c" stroke-width="10" opacity="0.45" stroke-linecap="round" />
        <!-- 돌진 전사 실루엣 + 창/장검 -->
        <path d="M22 98 L36 62 L58 46 L72 52 L62 72 L76 98 Z" fill="#160a08" />
        <circle cx="64" cy="36" r="8" fill="#160a08" />
        <line x1="38" y1="66" x2="140" y2="34" stroke="#f8fafc" stroke-width="4.5" stroke-linecap="round" />
        <polygon points="148,31 126,28 131,42" fill="#fffbeb" />
        <circle cx="122" cy="22" r="2.2" fill="#fef08a" />
        <circle cx="94" cy="74" r="2.5" fill="#fb923c" />
      </svg>
    `;
  }

  // 4) 미늘창 휩쓸기 / 분쇄 일격 / 거신의 분쇄 / 강철 베기 (진홍빛 대형 참격)
  if (id.includes("halberd") || id.includes("cleave") || id.includes("colossus") || id.includes("strike_slash")) {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="45%" cy="42%" r="65%">
            <stop offset="0%" stop-color="#ef4444" stop-opacity="0.88" />
            <stop offset="48%" stop-color="#7f1d1d" />
            <stop offset="100%" stop-color="#14070a" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <!-- 거대한 붉은 참격 호 -->
        <path d="M10 82 Q44 10 148 16 Q96 36 46 88 Z" fill="#f87171" opacity="0.52" />
        <path d="M14 78 Q52 16 144 20" fill="none" stroke="#fef2f2" stroke-width="4" stroke-linecap="round" />
        <path d="M22 86 Q62 28 142 30" fill="none" stroke="#fb923c" stroke-width="2.5" opacity="0.85" />
        <!-- 갑옷 기사 실루엣 -->
        <path d="M84 98 L94 60 L108 42 L126 52 L118 76 L132 98 Z" fill="#14070a" />
        <circle cx="110" cy="34" r="8" fill="#14070a" />
        <line x1="112" y1="54" x2="26" y2="24" stroke="#e2e8f0" stroke-width="3.6" stroke-linecap="round" />
        <path d="M24 14 L46 22 L32 40 Z" fill="#f8fafc" stroke="#dc2626" stroke-width="1.2" />
        <circle cx="52" cy="18" r="2" fill="#fef08a" />
        <circle cx="72" cy="68" r="2.2" fill="#fca5a5" />
      </svg>
    `;
  }

  // 5) 투척 도끼 / 암습 투척검 / 마름쇠 (회전 비행 투척)
  if (id.includes("throwing") || id.includes("caltrop")) {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="52%" cy="48%" r="62%">
            <stop offset="0%" stop-color="#dc2626" stop-opacity="0.72" />
            <stop offset="55%" stop-color="#2c1218" />
            <stop offset="100%" stop-color="#0d080d" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <path d="M14 68 Q68 22 142 34" fill="none" stroke="#fca5a5" stroke-width="3" stroke-dasharray="10 5" />
        <circle cx="84" cy="46" r="28" fill="none" stroke="#f87171" stroke-width="2.5" stroke-dasharray="16 10" opacity="0.65" />
        <!-- 회전 도끼 -->
        <g transform="translate(84,46) rotate(-28)">
          <rect x="-4" y="-28" width="8" height="56" rx="2" fill="#78350f" stroke="#d97706" stroke-width="1" />
          <path d="M4 -24 Q28 -26 30 -6 Q18 6 4 0 Z" fill="#e2e8f0" stroke="#ffffff" stroke-width="1.2" />
          <path d="M-4 -18 L-18 -10 L-4 -4 Z" fill="#94a3b8" />
        </g>
      </svg>
    `;
  }

  // 6) 화상 / 성화 / 성역의 심판관 계열
  if (card.burn || card.torchGain || card.doubleBurn || card.burnDamageBonus || card.classId === "sanctum_inquisitor") {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="50%" cy="46%" r="62%">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.9" />
            <stop offset="50%" stop-color="#7c2d12" />
            <stop offset="100%" stop-color="#160a06" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <polygon points="62,0 98,0 118,100 42,100" fill="#fde047" opacity="0.16" />
        <path d="M46 92 Q62 32 80 10 Q98 32 114 92 Z" fill="#ea580c" opacity="0.88" />
        <path d="M58 92 Q70 46 80 26 Q90 46 102 92 Z" fill="#facc15" />
        <path d="M70 92 Q76 62 80 48 Q84 62 90 92 Z" fill="#fefce8" />
        ${
          type === "defense"
            ? `<path d="M58 24 H102 L97 64 Q80 82 63 64 Z" fill="rgba(26,18,12,0.78)" stroke="#fde047" stroke-width="2.5" /><path d="M80 34 V66 M68 48 H92" stroke="#fef08a" stroke-width="3" />`
            : `<path d="M80 16 V80 M54 44 H106" stroke="#fffbeb" stroke-width="3" opacity="0.9" /><circle cx="80" cy="44" r="14" fill="none" stroke="#fde047" stroke-width="1.6" />`
        }
      </svg>
    `;
  }

  // 7) 룬 / 비전 마법 / 룬술사 계열
  if (card.runeGain || card.consumeRunes || card.classId === "abyss_runecaster") {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="50%" cy="50%" r="62%">
            <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0.86" />
            <stop offset="48%" stop-color="#1e1b4b" />
            <stop offset="100%" stop-color="#070a18" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <circle cx="80" cy="50" r="36" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="6 4" opacity="0.8" />
        <circle cx="80" cy="50" r="24" fill="none" stroke="#bae6fd" stroke-width="1.4" opacity="0.7" />
        <polygon points="80,14 108,50 80,86 52,50" fill="rgba(56,189,248,0.28)" stroke="#e0f2fe" stroke-width="2" />
        <polygon points="44,50 80,26 116,50 80,74" fill="none" stroke="#7dd3fc" stroke-width="1.3" opacity="0.75" />
        <circle cx="80" cy="50" r="9" fill="#f0f9ff" />
        <circle cx="32" cy="24" r="2.2" fill="#7dd3fc" />
        <circle cx="128" cy="74" r="2.5" fill="#bae6fd" />
      </svg>
    `;
  }

  // 8) 선혈 / 흡혈 / 자해 / 혈기사 계열
  if (card.hpCost || card.lifesteal || card.classId === "blood_oathbound") {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="50%" cy="46%" r="64%">
            <stop offset="0%" stop-color="#e11d48" stop-opacity="0.86" />
            <stop offset="52%" stop-color="#4c0519" />
            <stop offset="100%" stop-color="#110408" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <path d="M16 82 Q68 10 144 18 Q106 42 64 86 Z" fill="#fb7185" opacity="0.62" />
        <path d="M22 76 Q74 18 140 22" fill="none" stroke="#fff1f2" stroke-width="3.2" />
        <path d="M80 22 Q100 56 80 78 Q60 56 80 22 Z" fill="rgba(255,228,230,0.34)" stroke="#fda4af" stroke-width="2" />
        <circle cx="80" cy="54" r="6" fill="#fecdd3" />
      </svg>
    `;
  }

  // 9) 중독 / 은신 / 암살 / 도적 계열
  if (card.poison || card.doublePoison || card.stealthBonus || card.stealthGain || card.flipBehind || card.classId === "shadow_raider") {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="50%" cy="48%" r="64%">
            <stop offset="0%" stop-color="#6d28d9" stop-opacity="0.82" />
            <stop offset="55%" stop-color="#1e1038" />
            <stop offset="100%" stop-color="#090612" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <circle cx="80" cy="50" r="24" fill="#84cc16" opacity="0.22" />
        <!-- 교차하는 독단검 -->
        <path d="M28 82 L114 14 L126 24 L46 88 Z" fill="#a3e635" stroke="#ecfccb" stroke-width="1.4" />
        <path d="M132 82 L46 14 L34 24 L114 88 Z" fill="#c4b5fd" stroke="#f5f3ff" stroke-width="1.4" opacity="0.88" />
        <circle cx="96" cy="68" r="4" fill="#84cc16" />
        <circle cx="62" cy="76" r="3" fill="#bef264" />
      </svg>
    `;
  }

  // 10) 사냥꾼 / 표식 / 활·석궁 계열
  if (card.mark || card.markBonus || card.classId === "abyss_hunter") {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="54%" cy="48%" r="64%">
            <stop offset="0%" stop-color="#059669" stop-opacity="0.82" />
            <stop offset="55%" stop-color="#062c22" />
            <stop offset="100%" stop-color="#05110e" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <circle cx="86" cy="48" r="30" fill="none" stroke="#34d399" stroke-width="2" opacity="0.85" />
        <circle cx="86" cy="48" r="15" fill="none" stroke="#a7f3d0" stroke-width="1.6" />
        <line x1="86" y1="10" x2="86" y2="86" stroke="#34d399" stroke-width="1.2" opacity="0.6" />
        <line x1="48" y1="48" x2="124" y2="48" stroke="#34d399" stroke-width="1.2" opacity="0.6" />
        <line x1="16" y1="74" x2="132" y2="26" stroke="#f8fafc" stroke-width="3.6" stroke-linecap="round" />
        <polygon points="142,22 122,22 129,35" fill="#6ee7b7" />
      </svg>
    `;
  }

  // 11) 방어 카드 (굳건한 태세 · 철벽 방어 · 강철 성벽 · 가시 판금 · 불락의 서약 · 방패 강타)
  if (type === "defense" || id.includes("shield")) {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="50%" cy="44%" r="64%">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.82" />
            <stop offset="45%" stop-color="#1d4ed8" stop-opacity="0.72" />
            <stop offset="85%" stop-color="#0f1d38" />
            <stop offset="100%" stop-color="#080e1c" />
          </radialGradient>
          <linearGradient id="sh_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#93c5fd" />
            <stop offset="45%" stop-color="#1e40af" />
            <stop offset="100%" stop-color="#0f172a" />
          </linearGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <!-- 좌우 수호 기사 실루엣 -->
        <path d="M12 98 L24 58 L38 50 L44 98 Z" fill="#0b1528" opacity="0.82" />
        <path d="M148 98 L136 58 L122 50 L116 98 Z" fill="#0b1528" opacity="0.82" />
        <!-- 중앙 빛나는 고딕 방패 -->
        <path d="M52 14 H108 L103 60 Q80 86 57 60 Z" fill="url(#sh_${uid})" stroke="#e0f2fe" stroke-width="2.6" />
        <path d="M58 20 H102 L98 57 Q80 77 62 57 Z" fill="none" stroke="#60a5fa" stroke-width="1.2" opacity="0.75" />
        <path d="M80 24 V68 M63 44 H97" stroke="#f0f9ff" stroke-width="3.6" stroke-linecap="round" />
        <polygon points="80,32 88,44 80,56 72,44" fill="#ffffff" opacity="0.9" />
      </svg>
    `;
  }

  // 12) 이동 카드 (전진 보법 · 후퇴 보법 · 전술 이동)
  if (type === "move") {
    const isBack = card.moveSelf < 0 || id.includes("back") || id.includes("retreat") || id.includes("roll");
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="50%" cy="50%" r="64%">
            <stop offset="0%" stop-color="#4ade80" stop-opacity="0.82" />
            <stop offset="48%" stop-color="#166534" />
            <stop offset="100%" stop-color="#07170e" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <!-- 에메랄드 질주 궤적 -->
        <path d="M16 74 Q76 22 144 38" fill="none" stroke="#86efac" stroke-width="8" opacity="0.32" stroke-linecap="round" />
        <path d="M20 82 Q82 40 140 54" fill="none" stroke="#bbf7d0" stroke-width="2.2" stroke-dasharray="7 5" opacity="0.75" />
        <!-- 중앙 전술 발걸음 + 방향 화살 -->
        <g transform="${isBack ? "translate(160,0) scale(-1,1)" : ""}">
          <path d="M44 48 H94 L82 32 L120 50 L82 68 L94 52 H44 Z" fill="#dcfce7" stroke="#15803d" stroke-width="1.8" />
          <ellipse cx="44" cy="36" rx="10" ry="6" transform="rotate(-18 44 36)" fill="#4ade80" opacity="0.72" />
          <ellipse cx="62" cy="70" rx="11" ry="6.5" transform="rotate(-14 62 70)" fill="#86efac" opacity="0.85" />
        </g>
        <circle cx="128" cy="24" r="2.5" fill="#dcfce7" />
        <circle cx="34" cy="24" r="2" fill="#86efac" />
      </svg>
    `;
  }

  // 13) 전장의 함성 / 버프 스킬
  if (type === "skill") {
    return `
      <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="cg_${uid}" cx="50%" cy="48%" r="64%">
            <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.86" />
            <stop offset="50%" stop-color="#6b21a8" />
            <stop offset="100%" stop-color="#12091d" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#cg_${uid})" />
        <circle cx="80" cy="50" r="34" fill="none" stroke="#fde047" stroke-width="2" opacity="0.65" />
        <circle cx="80" cy="50" r="20" fill="none" stroke="#fef08a" stroke-width="2.4" />
        <polygon points="80,12 90,40 120,50 90,60 80,88 70,60 40,50 70,40" fill="#fef9c3" opacity="0.92" />
      </svg>
    `;
  }

  // 14) 기본 강철 검격
  return `
    <svg class="card-art-svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="cg_${uid}" cx="50%" cy="48%" r="62%">
          <stop offset="0%" stop-color="#dc2626" stop-opacity="0.78" />
          <stop offset="54%" stop-color="#450a0a" />
          <stop offset="100%" stop-color="#12070a" />
        </radialGradient>
      </defs>
      <rect width="160" height="100" fill="url(#cg_${uid})" />
      <path d="M18 78 Q72 14 142 26" fill="none" stroke="#f87171" stroke-width="10" stroke-linecap="round" opacity="0.45" />
      <polygon points="32,80 116,14 130,22 50,86" fill="#f1f5f9" stroke="#ffffff" stroke-width="1.2" />
      <rect x="30" y="66" width="26" height="6" rx="2" transform="rotate(42 43 69)" fill="#e3963e" stroke="#fef08a" stroke-width="0.9" />
    </svg>
  `;
}

export function renderCardArtSvg(card) {
  const fallbackSvg = renderCardArtSvgFallback(card);
  const asset = resolveCardArtAsset(card);
  if (!asset) return fallbackSvg;

  const safeSrc = escapeHtmlAttr(asset.src);
  const safeAlt = escapeHtmlAttr((card && card.name) || "카드 일러스트");
  const posStyle = `object-position:${asset.pos};`;
  const cached = preloadedImageCache.get(asset.src);
  const decMode = cached && cached.ready ? "sync" : "async";
  return `
    <span class="card-art-media">
      <img
        class="card-art-img ${asset.flipX ? "flip-x" : ""}"
        src="${safeSrc}"
        alt="${safeAlt}"
        style="${posStyle}"
        decoding="${decMode}"
        draggable="false"
        onerror="this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');"
      />
      <span class="card-art-svg-fallback hidden" aria-hidden="true">${fallbackSvg}</span>
    </span>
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
  const heightPct = Math.max(66, Math.min(94, Number(def.heightPct) || 84));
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
        <div class="sprite-contrast-halo hero-halo" aria-hidden="true"></div>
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
      <div class="sprite-contrast-halo hero-halo" aria-hidden="true"></div>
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
  const heightPct = Math.max(50, Math.min(94, Number(def.heightPct) || (isBoss ? 92 : 82)));
  const offsetY = Number(def.offsetY) || 0;

  return `
    <div
      class="unit-figure-wrap sprite-stage-unit ${isBoss ? "is-boss-sprite" : ""} ${needsFlip ? "flip-x" : ""}"
      style="--sprite-height:${heightPct}%; --sprite-offset-y:${offsetY}px;"
    >
      <div class="sprite-contrast-halo enemy-halo ${isBoss ? "boss-halo" : ""}" aria-hidden="true"></div>
      <div class="sprite-ground-shadow ${isBoss ? "boss-shadow" : ""}" aria-hidden="true"></div>
      <img
        class="combat-sprite-img sprite-idle-breathe enemy-idle-delay"
        src="${escapeHtmlAttr(def.src)}"
        data-idle-src="${escapeHtmlAttr(def.src)}"
        ${def.attackSrc ? `data-attack-src="${escapeHtmlAttr(def.attackSrc)}"` : ""}
        ${def.specialSrc ? `data-special-src="${escapeHtmlAttr(def.specialSrc)}"` : ""}
        alt="${escapeHtmlAttr(def.alt || "적")}"
        draggable="false"
        onerror="if(this.dataset.idleSrc&&this.getAttribute('src')!==this.dataset.idleSrc){this.setAttribute('src',this.dataset.idleSrc);return;}this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');"
      />
      <div class="sprite-svg-fallback hidden" aria-hidden="true">
        ${renderEnemyCombatSvg(enemyId)}
      </div>
    </div>
  `;
}

const DEFAULT_FLOOR1_BACKGROUNDS = [
  { id: "crypt_chapel",       src: "./assets/backgrounds/crypt_chapel.jpg",       alt: "1층 외부 폐허 전경" },
  { id: "floor1_gate",        src: "./assets/backgrounds/floor1_gate.jpg",        alt: "1층 외부 던전 입구" },
  { id: "floor1_chapel_nave", src: "./assets/backgrounds/floor1_chapel_nave.jpg", alt: "1층 내부 예배당" },
  { id: "floor1_crypt",       src: "./assets/backgrounds/floor1_crypt.jpg",       alt: "1층 내부 지하묘지" },
  { id: "floor1_cloister",    src: "./assets/backgrounds/floor1_cloister.jpg",    alt: "1층 외부 회랑 중정" }
];

/**
 * 32비트 FNV-1a 결정론적 해시 (Math.random 미사용)
 * - `floor:r:c` 좌표 문자열을 해시해 같은 방에서는 리렌더/재진입 시에도 항상 동일한 배경을 반환
 */
export function hashRoomCoordKey(keyStr) {
  let hash = 2166136261;
  const s = String(keyStr || "1:0:0");
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function resolveFloorBackground(floor = 1, data = null, room = null) {
  const bgMap = (data && data.sprites && data.sprites.backgrounds) || {};
  const floorKey = String(floor);
  const entry = bgMap[floorKey];
  const r = room && Number.isFinite(Number(room.r)) ? Number(room.r) : 0;
  const c = room && Number.isFinite(Number(room.c)) ? Number(room.c) : 0;
  const coordKey = `${floor}:${r}:${c}`;

  // 1층 등 배열 목록으로 정의된 층: `floor:r:c` 해시로 5종 중 하나 결정론적 고정 선택
  if (Array.isArray(entry) && entry.length > 0) {
    const idx = hashRoomCoordKey(coordKey) % entry.length;
    return { def: entry[idx] || entry[0], coordKey };
  }

  if (Number(floor) === 1) {
    const idx = hashRoomCoordKey(coordKey) % DEFAULT_FLOOR1_BACKGROUNDS.length;
    return { def: DEFAULT_FLOOR1_BACKGROUNDS[idx], coordKey };
  }

  // 2·3층 단일 배경 구조 그대로 유지
  const fallbackSrc = `./assets/backgrounds/arena_floor${Math.min(3, Math.max(1, Number(floor) || 2))}.svg`;
  const def = entry && typeof entry === "object" && entry.src
    ? entry
    : { src: fallbackSrc, alt: "전투 배경" };
  return { def, coordKey };
}

/**
 * 전투 배경 렌더링:
 * - 1층: data/sprites.json의 backgrounds["1"] 5종 목록 중 `floor:r:c` 해시로 고정 선택
 * - 2·3층: 기존 단일 배경 구조 유지
 * - 모든 배경은 object-fit: cover, object-position: center로 왜곡 없이 채움
 */
// 프리로드된 배경/스프라이트 비트맵 캐시 (브라우저 메모리 유지 -> 전투 진입 시 지연/깜빡임 0ms)
const preloadedImageCache = new Map();

export function isPreloadedImageReady(src) {
  if (!src) return false;
  const cached = preloadedImageCache.get(src);
  return Boolean(cached && cached.ready);
}

export function ensureImagePreloaded(src) {
  return preloadImageSrc(src);
}

function preloadImageSrc(src) {
  if (!src) return Promise.resolve();
  const existing = preloadedImageCache.get(src);
  if (existing) return existing.promise;

  const img = new Image();
  img.decoding = "async";
  const record = { img, ready: false, promise: null };
  record.promise = new Promise((resolve) => {
    const done = () => {
      record.ready = true;
      resolve();
    };
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(done).catch(done);
      } else {
        done();
      }
    };
    img.onerror = done;
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === "function") {
        img.decode().then(done).catch(done);
      } else {
        done();
      }
    }
  });
  preloadedImageCache.set(src, record);
  return record.promise;
}

// 동시 다운로드 3개 제한 백그라운드 프리로드 큐 (라이브 화면 이미지 대역폭 독점 방지!)
const trickleQueue = [];
const trickleQueuedSet = new Set();
let trickleActive = 0;
const TRICKLE_CONCURRENCY = 2;

function pumpTrickleQueue() {
  while (trickleActive < TRICKLE_CONCURRENCY && trickleQueue.length > 0) {
    const nextSrc = trickleQueue.shift();
    if (!nextSrc) continue;
    const existing = preloadedImageCache.get(nextSrc);
    if (existing && existing.ready) continue;
    trickleActive += 1;
    preloadImageSrc(nextSrc).finally(() => {
      trickleActive -= 1;
      pumpTrickleQueue();
    });
  }
}

function enqueueTricklePreload(srcs = []) {
  srcs.forEach((src) => {
    if (!src || trickleQueuedSet.has(src)) return;
    const existing = preloadedImageCache.get(src);
    if (existing && existing.ready) return;
    trickleQueuedSet.add(src);
    trickleQueue.push(src);
  });
  pumpTrickleQueue();
}

/**
 * 현재 플레이어 덱(또는 직업) 카드 일러스트를 최우선 즉시 프리로드
 */
export function preloadCardArtIds(cardIds = [], data = null) {
  const cardMap = (data && data.cardMap) || {};
  const srcs = new Set();
  (cardIds || []).forEach((cid) => {
    const card = typeof cid === "string" ? (cardMap[cid] || { id: cid }) : cid;
    const asset = resolveCardArtAsset(card);
    if (asset && asset.src) srcs.add(asset.src);
  });
  return Promise.all(Array.from(srcs).map((src) => preloadImageSrc(src)));
}

/**
 * 던전 출정 시점 층별 저부하 백그라운드 프리로드 (v1.22)
 * - 로그인/캐릭터 선택/로비 진입 시 20MB 전투 에셋을 미리 받지 않아 첫 화면 로딩 병목 제거
 * - 현재 층의 전투 배경 + 해당 층 출현 몬스터만 2개씩 조용히 프리로드 (전체 78장 카드 무차별 로드 제거)
 */
export function preloadCombatAssets(data = null, opts = {}) {
  const floorNum = Math.max(1, Number((opts && opts.floor) || 1));
  const delayMs = Number.isFinite(opts && opts.delayMs) ? opts.delayMs : 1100;
  const bgMap = (data && data.sprites && data.sprites.backgrounds) || {};
  const bgSrcs = [];
  const seen = new Set();
  const pushUnique = (src) => {
    if (src && !seen.has(src)) {
      seen.add(src);
      bgSrcs.push(src);
    }
  };

  const floorBgEntry = bgMap[String(floorNum)];
  if (Array.isArray(floorBgEntry)) {
    floorBgEntry.forEach((b) => b && pushUnique(b.src));
  } else if (floorBgEntry && floorBgEntry.src) {
    pushUnique(floorBgEntry.src);
  } else if (floorNum === 1) {
    DEFAULT_FLOOR1_BACKGROUNDS.forEach((b) => pushUnique(b.src));
  }

  const enemySrcs = [];
  const enemies = (data && data.sprites && data.sprites.enemies) || {};
  const floorDef = data && Array.isArray(data.floors) ? data.floors[floorNum - 1] : null;
  const floorEnemyIds = new Set();
  if (floorDef) {
    (floorDef.enemies || []).forEach((id) => floorEnemyIds.add(id));
    if (floorDef.elite) floorEnemyIds.add(floorDef.elite);
    (floorDef.elites || []).forEach((id) => floorEnemyIds.add(id));
    (floorDef.bosses || []).forEach((id) => floorEnemyIds.add(id));
  }
  const targetEntries =
    floorEnemyIds.size > 0
      ? Array.from(floorEnemyIds).map((id) => enemies[id]).filter(Boolean)
      : Object.values(enemies).filter(Boolean);

  targetEntries.forEach((e) => {
    if (e.src) enemySrcs.push(e.src);
    if (e.attackSrc) enemySrcs.push(e.attackSrc);
    if (e.specialSrc) enemySrcs.push(e.specialSrc);
  });

  setTimeout(() => {
    enqueueTricklePreload([...bgSrcs, ...enemySrcs]);
  }, delayMs);

  return Promise.resolve();
}

/**
 * 전투 진입 직전: 현재 방 배경 + 등장 적 스프라이트 + 현재 덱 카드 일러스트를 최우선 준비 (최대 timeoutMs 대기)
 */
export function ensureCombatBackgroundReady(
  floor = 1,
  data = null,
  room = null,
  timeoutMs = 380,
  extra = null
) {
  const tasks = [];
  const { def } = resolveFloorBackground(floor, data, room);
  if (def && def.src) {
    const cached = preloadedImageCache.get(def.src);
    if (!cached || !cached.ready) tasks.push(preloadImageSrc(def.src));
  }
  if (extra && Array.isArray(extra.enemyDefs)) {
    extra.enemyDefs.forEach((ed) => {
      if (!ed || !ed.id) return;
      const eDef = getEnemyArtDef(ed.id, data, Boolean(ed.isBoss));
      if (eDef) {
        [eDef.src, eDef.attackSrc, eDef.specialSrc].forEach((s) => {
          if (!s) return;
          const cached = preloadedImageCache.get(s);
          if (!cached || !cached.ready) tasks.push(preloadImageSrc(s));
        });
      }
    });
  }
  if (extra && Array.isArray(extra.deckIds)) {
    tasks.push(preloadCardArtIds(extra.deckIds, data));
  }
  if (tasks.length === 0) return Promise.resolve();
  return Promise.race([
    Promise.all(tasks),
    new Promise((resolve) => setTimeout(resolve, timeoutMs))
  ]);
}

export function renderCombatArenaBg(floor = 1, torchPct = 100, data = null, room = null) {
  const { def, coordKey } = resolveFloorBackground(floor, data, room);
  const roomType = (room && room.type) || "combat";

  // 누락된 경우 즉시 캐시 등록
  if (def && def.src && !preloadedImageCache.has(def.src)) {
    preloadImageSrc(def.src);
  }

  const ratio = Math.max(0, Math.min(1, torchPct / 100));
  const darkOpacity = Math.max(0.03, Math.min(0.68, 0.68 - ratio * 0.64)).toFixed(2);
  const flickerOpacity = (0.14 + ratio * 0.28).toFixed(2);
  const safeSrc = escapeHtmlAttr(def.src);

  return `
    <div
      class="combat-bg-stage"
      data-bg-id="${escapeHtmlAttr(def.id || String(floor))}"
      data-room-coord="${escapeHtmlAttr(coordKey)}"
      data-room-type="${escapeHtmlAttr(roomType)}"
      style="background-image:url('${safeSrc}');"
      aria-hidden="true"
    >
      <img
        class="combat-bg-img"
        src="${safeSrc}"
        alt="${escapeHtmlAttr(def.alt || "전투 배경")}"
        decoding="sync"
        fetchpriority="high"
        draggable="false"
        onerror="this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');"
      />
      <div class="combat-bg-svg-fallback hidden">
        ${renderCombatArenaBgSvg(floor, torchPct)}
      </div>
      <!-- 거리 칸 표시 · HP · 의도 UI 가독성을 높이는 어두운 그라데이션 오버레이 -->
      <div class="combat-readability-overlay"></div>
      <!-- 벽면 횃불 미세 조명 -->
      <div class="combat-torch-flicker-layer floor-${floor}" style="opacity:${flickerOpacity};"></div>
      <!-- 횃불 밝기(%) 연동 실시간 어둠 장막 -->
      <div class="combat-darkness-veil" style="opacity:${darkOpacity};"></div>
    </div>
  `;
}
