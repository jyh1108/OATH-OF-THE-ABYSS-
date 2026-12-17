/**
 * 고퀄리티 1인칭 다크 판타지 던전 씬 SVG 렌더러
 * - 1층: 폐허 예배당 (고딕 리브 아치 · 부서진 스테인드글라스 · 따뜻한 앰버 화로)
 * - 2층: 납골당 (벽면 해골 감실 · 매달린 쇠사슬 · 차가운 청자빛 심연 안개)
 * - 3층: 혈월의 제단 (붉은 혈월 빛줄기 · 흑요석 석주 · 핏빛 룬 문양)
 */

const FLOOR_THEMES = {
  1: {
    key: "chapel",
    wallTop: "#1f1a29",
    wallMid: "#171320",
    wallDark: "#0e0b14",
    stoneLine: "#2f273d",
    floorTop: "#1c1824",
    floorBot: "#0c0a11",
    ambientGlow: "rgba(227, 150, 62, 0.34)",
    accentStroke: "#c28e42",
    fogTint: "rgba(120, 96, 145, 0.14)"
  },
  2: {
    key: "ossuary",
    wallTop: "#171d29",
    wallMid: "#111621",
    wallDark: "#090c14",
    stoneLine: "#273146",
    floorTop: "#161b26",
    floorBot: "#090b12",
    ambientGlow: "rgba(125, 162, 232, 0.28)",
    accentStroke: "#64748b",
    fogTint: "rgba(96, 132, 178, 0.18)"
  },
  3: {
    key: "bloodmoon",
    wallTop: "#27141d",
    wallMid: "#1b0d14",
    wallDark: "#0f070b",
    stoneLine: "#451e2c",
    floorTop: "#221017",
    floorBot: "#0c0609",
    ambientGlow: "rgba(225, 62, 82, 0.38)",
    accentStroke: "#be123c",
    fogTint: "rgba(185, 28, 48, 0.16)"
  }
};

function renderFloorArchitecture(floor, theme) {
  if (floor === 2) {
    // 납골당: 좌우 벽면 해골 감실 + 천장 쇠사슬
    return `
      <g opacity="0.65">
        <!-- 좌측 납골 감실 2열 -->
        <path d="M56 78 Q66 64 76 78 V102 H56 Z" fill="#090b12" stroke="${theme.stoneLine}" stroke-width="1.2" />
        <circle cx="66" cy="88" r="5" fill="#94a3b8" opacity="0.5" />
        <path d="M96 92 Q104 80 112 92 V114 H96 Z" fill="#090b12" stroke="${theme.stoneLine}" stroke-width="1.1" />
        <circle cx="104" cy="101" r="4" fill="#94a3b8" opacity="0.45" />
        <!-- 우측 납골 감실 2열 -->
        <path d="M504 78 Q514 64 524 78 V102 H504 Z" fill="#090b12" stroke="${theme.stoneLine}" stroke-width="1.2" />
        <circle cx="514" cy="88" r="5" fill="#94a3b8" opacity="0.5" />
        <path d="M468 92 Q476 80 484 92 V114 H468 Z" fill="#090b12" stroke="${theme.stoneLine}" stroke-width="1.1" />
        <circle cx="476" cy="101" r="4" fill="#94a3b8" opacity="0.45" />
        <!-- 천장 매달린 녹슨 쇠사슬 -->
        <line x1="168" y1="0" x2="168" y2="74" stroke="#475569" stroke-width="2" stroke-dasharray="5 3" />
        <line x1="412" y1="0" x2="412" y2="86" stroke="#475569" stroke-width="2" stroke-dasharray="5 3" />
        <circle cx="412" cy="90" r="4" fill="none" stroke="#64748b" stroke-width="1.5" />
      </g>
    `;
  }

  if (floor === 3) {
    // 혈월의 제단: 천장 균열에서 내려오는 붉은 혈월 빛줄기 & 핏빛 룬
    return `
      <g>
        <!-- 천장 틈새 붉은 달빛 볼륨 라이트 -->
        <polygon points="246,0 334,0 388,210 192,210" fill="rgba(225, 29, 72, 0.14)" />
        <ellipse cx="290" cy="24" rx="28" ry="12" fill="rgba(244, 63, 94, 0.35)" />
        <!-- 바닥 핏빛 룬 원진 -->
        <ellipse cx="290" cy="224" rx="92" ry="16" fill="none" stroke="#f43f5e" stroke-width="1.2" stroke-dasharray="8 6" opacity="0.45" />
        <ellipse cx="290" cy="224" rx="64" ry="10" fill="none" stroke="#fda4af" stroke-width="0.9" opacity="0.32" />
        <!-- 천장 흑요석 첨탑 장식 -->
        <path d="M164 46 L176 0 L188 46 Z" fill="#180a10" stroke="#881337" stroke-width="1" />
        <path d="M392 46 L404 0 L416 46 Z" fill="#180a10" stroke="#881337" stroke-width="1" />
      </g>
    `;
  }

  // 1층 폐허 예배당: 깨진 스테인드글라스 장미창 + 낡은 군기
  return `
    <g opacity="0.72">
      <!-- 상단 깨진 장미창 아치 -->
      <circle cx="290" cy="40" r="24" fill="#120e1c" stroke="#6d563c" stroke-width="1.5" />
      <circle cx="290" cy="40" r="16" fill="none" stroke="#e3963e" stroke-width="1" stroke-dasharray="4 4" opacity="0.5" />
      <path d="M290 16 V64 M266 40 H314 M273 23 L307 57 M307 23 L273 57" stroke="#7c5d38" stroke-width="1" opacity="0.55" />
      <!-- 찢어진 성당 현수막 -->
      <path d="M158 58 L178 62 L176 138 L168 124 L160 142 Z" fill="rgba(127, 29, 29, 0.42)" stroke="rgba(227, 150, 62, 0.35)" stroke-width="1" />
      <path d="M422 58 L402 62 L404 142 L412 126 L420 138 Z" fill="rgba(127, 29, 29, 0.42)" stroke="rgba(227, 150, 62, 0.35)" stroke-width="1" />
    </g>
  `;
}

function renderRoomCenterpiece(cell) {
  const t = cell.type;

  if (t === "portal") {
    return `
      <g class="scene-portal-fx">
        <ellipse cx="290" cy="196" rx="68" ry="12" fill="rgba(58, 142, 230, 0.35)" />
        <g class="scene-spin-slow" style="transform-origin:290px 136px;">
          <ellipse cx="290" cy="136" rx="46" ry="56" fill="none" stroke="#60a5fa" stroke-width="2" stroke-dasharray="10 7" />
        </g>
        <g class="scene-spin-rev" style="transform-origin:290px 136px;">
          <ellipse cx="290" cy="136" rx="34" ry="44" fill="rgba(58, 142, 230, 0.22)" stroke="#93c5fd" stroke-width="1.8" stroke-dasharray="6 5" />
        </g>
        <ellipse cx="290" cy="136" rx="22" ry="30" fill="rgba(186, 230, 253, 0.36)" />
        <ellipse cx="290" cy="136" rx="10" ry="16" fill="#e0f2fe" opacity="0.82" />
      </g>
    `;
  }

  if (t === "stairs") {
    return `
      <g>
        <ellipse cx="290" cy="206" rx="76" ry="14" fill="rgba(201, 61, 61, 0.32)" />
        <!-- 지하 하강 붉은 계단 -->
        <polygon points="234,206 254,146 326,146 346,206" fill="#260c13" stroke="#ef4444" stroke-width="1.8" />
        <line x1="240" y1="192" x2="340" y2="192" stroke="#f87171" stroke-width="2" />
        <line x1="245" y1="178" x2="335" y2="178" stroke="#f87171" stroke-width="1.8" />
        <line x1="250" y1="164" x2="330" y2="164" stroke="#fca5a5" stroke-width="1.6" />
        <line x1="254" y1="152" x2="326" y2="152" stroke="#fecaca" stroke-width="1.2" />
        <!-- 양옆 붉은 기둥 불씨 -->
        <rect x="224" y="156" width="10" height="48" fill="#1c0d12" stroke="#991b1b" />
        <rect x="346" y="156" width="10" height="48" fill="#1c0d12" stroke="#991b1b" />
        <circle cx="229" cy="151" r="6" fill="#ef4444" class="scene-flame" />
        <circle cx="351" cy="151" r="6" fill="#ef4444" class="scene-flame" />
      </g>
    `;
  }

  if (t === "campfire") {
    return `
      <g>
        <ellipse cx="290" cy="208" rx="64" ry="14" fill="rgba(245, 158, 11, 0.32)" />
        <!-- 돌 화덕과 장작 -->
        <ellipse cx="290" cy="204" rx="28" ry="8" fill="#292524" stroke="#57534e" stroke-width="1.5" />
        <line x1="272" y1="205" x2="308" y2="196" stroke="#78350f" stroke-width="4" stroke-linecap="round" />
        <line x1="274" y1="196" x2="306" y2="205" stroke="#5c2d12" stroke-width="4" stroke-linecap="round" />
        <!-- 타오르는 모닥불 -->
        <g class="scene-flame" style="transform-origin:290px 202px;">
          <path d="M273 200 Q282 162 290 150 Q298 164 307 200 Z" fill="#ea580c" opacity="0.88" />
          <path d="M279 200 Q286 172 290 162 Q294 174 301 200 Z" fill="#f59e0b" />
          <path d="M284 200 Q288 182 290 176 Q292 184 296 200 Z" fill="#fef08a" />
        </g>
        <circle cx="282" cy="144" r="2" fill="#fde047" class="scene-mote" />
        <circle cx="299" cy="136" r="1.8" fill="#fb923c" class="scene-mote-slow" />
      </g>
    `;
  }

  if (t === "altar") {
    return `
      <g>
        <ellipse cx="290" cy="208" rx="56" ry="12" fill="rgba(167, 139, 250, 0.3)" />
        <polygon points="260,206 268,166 312,166 320,206" fill="#201830" stroke="#8b5cf6" stroke-width="1.6" />
        <rect x="256" y="160" width="68" height="8" rx="2" fill="#2e2347" stroke="#a78bfa" stroke-width="1.3" />
        <!-- 공중 부유 룬 수정 -->
        <g class="scene-float">
          <polygon points="290,108 306,132 290,154 274,132" fill="rgba(167, 139, 250, 0.45)" stroke="#ddd6fe" stroke-width="1.8" />
          <polygon points="290,118 298,132 290,144 282,132" fill="#ede9fe" opacity="0.85" />
        </g>
      </g>
    `;
  }

  if (t === "treasure") {
    return `
      <g>
        <ellipse cx="290" cy="208" rx="48" ry="10" fill="rgba(227, 150, 62, 0.28)" />
        <rect x="262" y="176" width="56" height="30" rx="4" fill="#4a2c17" stroke="#d4a04b" stroke-width="2" />
        <path d="M260 178 Q290 162 320 178 Z" fill="#5e381c" stroke="#e3963e" stroke-width="1.8" />
        <rect x="285" y="178" width="10" height="12" rx="2" fill="#fbbf24" stroke="#78350f" />
      </g>
    `;
  }

  if (t === "salvage") {
    return `
      <g opacity="0.92">
        <ellipse cx="290" cy="208" rx="54" ry="10" fill="rgba(56, 189, 248, 0.16)" />
        <!-- 부서진 목재 & 고철 잔해 -->
        <line x1="254" y1="204" x2="314" y2="180" stroke="#78350f" stroke-width="6" stroke-linecap="round" />
        <line x1="268" y1="184" x2="324" y2="206" stroke="#57534e" stroke-width="5" stroke-linecap="round" />
        <polygon points="274,205 288,186 304,205" fill="#334155" stroke="#94a3b8" stroke-width="1.2" />
        <circle cx="296" cy="196" r="4" fill="#38bdf8" opacity="0.7" />
      </g>
    `;
  }

  if (t === "merchant") {
    return `
      <g>
        <ellipse cx="290" cy="208" rx="54" ry="10" fill="rgba(251, 191, 36, 0.22)" />
        <path d="M250 206 L258 156 L322 156 L330 206 Z" fill="#1e192a" stroke="#c28e42" stroke-width="1.6" />
        <path d="M244 158 Q290 138 336 158 Z" fill="#591c22" stroke="#e3963e" stroke-width="1.5" />
        <!-- 매달린 상인 등불 -->
        <line x1="290" y1="156" x2="290" y2="168" stroke="#d4a04b" stroke-width="1.6" />
        <circle cx="290" cy="173" r="6" fill="#fde047" class="scene-flame" />
      </g>
    `;
  }

  if (t === "trap") {
    return `
      <g>
        <ellipse cx="290" cy="208" rx="48" ry="10" fill="rgba(201, 61, 61, 0.2)" />
        <polygon points="262,208 268,182 274,208" fill="#9ca3af" stroke="#374151" />
        <polygon points="282,208 290,176 298,208" fill="#cbd5e1" stroke="#374151" />
        <polygon points="306,208 312,184 318,208" fill="#9ca3af" stroke="#374151" />
      </g>
    `;
  }

  return "";
}


/**
 * 1층 이동 배경 11종 매핑 (2·3·4방향 8장 + 1방향 막다른 길 3장)
 * - 북(N): 중앙 먼 곳 아치 / 동(E): 우측 벽 아치 / 서(W): 좌측 벽 아치 / 남(S): 하단 중앙 돌길
 * - 서쪽 대칭 조합(nw, ws, nws, w)은 동쪽 원본을 배경 이미지에만 좌우 반전(scaleX(-1)) 적용
 */
const FLOOR1_MOVE_BG_BASE = "./assets/backgrounds/";

const FLOOR1_MOVE_BG_TABLE = {
  // 4방향
  news: { file: "floor1_move_news.jpg", flipX: false, label: "4방향 (북·동·서·남)" },
  // 3방향
  new:  { file: "floor1_move_new.jpg",  flipX: false, label: "3방향 (북·동·서)" },
  nes:  { file: "floor1_move_nes.jpg",  flipX: false, label: "3방향 (북·동·남)" },
  nws:  { file: "floor1_move_nes.jpg",  flipX: true,  label: "3방향 (북·서·남 · nes 반전)" },
  ews:  { file: "floor1_move_ews.jpg",  flipX: false, label: "3방향 (동·서·남)" },
  // 2방향
  ne:   { file: "floor1_move_ne.jpg",   flipX: false, label: "2방향 (북·동)" },
  nw:   { file: "floor1_move_ne.jpg",   flipX: true,  label: "2방향 (북·서 · ne 반전)" },
  ns:   { file: "floor1_move_ns.jpg",   flipX: false, label: "2방향 (북·남)" },
  ew:   { file: "floor1_move_ew.jpg",   flipX: false, label: "2방향 (동·서)" },
  es:   { file: "floor1_move_es.jpg",   flipX: false, label: "2방향 (동·남)" },
  ws:   { file: "floor1_move_es.jpg",   flipX: true,  label: "2방향 (서·남 · es 반전)" },
  // 1방향 (막다른 길 3종 + 서쪽 좌우 반전)
  n:    { file: "floor1_move_n.jpg",    flipX: false, label: "1방향 (북)" },
  s:    { file: "floor1_move_s.jpg",    flipX: false, label: "1방향 (남)" },
  e:    { file: "floor1_move_e.jpg",    flipX: false, label: "1방향 (동)" },
  w:    { file: "floor1_move_e.jpg",    flipX: true,  label: "1방향 (서 · e 반전)" }
};

const ALL_FLOOR1_MOVE_FILES = Array.from(
  new Set(Object.values(FLOOR1_MOVE_BG_TABLE).map((v) => `${FLOOR1_MOVE_BG_BASE}${v.file}`))
);

const preloadedMoveBgCache = new Map();

function preloadSingleMoveBg(src) {
  if (!src) return Promise.resolve();
  if (preloadedMoveBgCache.has(src)) return preloadedMoveBgCache.get(src).promise;
  const img = new Image();
  img.decoding = "async";
  const rec = { img, ready: false, promise: null };
  rec.promise = new Promise((resolve) => {
    const done = () => {
      rec.ready = true;
      resolve();
    };
    img.onload = () => {
      if (typeof img.decode === "function") img.decode().then(done).catch(done);
      else done();
    };
    img.onerror = done;
    img.src = src;
  });
  preloadedMoveBgCache.set(src, rec);
  return rec.promise;
}

let movePreloadStarted = false;
export function preloadFloor1MoveBackgrounds(priorityDirs = null) {
  if (priorityDirs) {
    const pri = resolveFloor1MoveBackground(priorityDirs);
    if (pri && pri.src) preloadSingleMoveBg(pri.src);
  }
  if (movePreloadStarted) return Promise.resolve();
  movePreloadStarted = true;

  // 2개씩 순차 로드하여 현재 화면·캐릭터·카드 로딩 대역폭을 방해하지 않음
  const queue = [...ALL_FLOOR1_MOVE_FILES];
  const runWorker = () => {
    const next = queue.shift();
    if (!next) return Promise.resolve();
    return preloadSingleMoveBg(next).finally(runWorker);
  };
  return Promise.all([runWorker(), runWorker()]);
}

export function resolveFloor1MoveBackground(dirs = []) {
  const isOpen = (key) => {
    const d = dirs.find((item) => item && item.key === key);
    return Boolean(d && !d.blocked);
  };
  const n = isOpen("north");
  const e = isOpen("east");
  const w = isOpen("west");
  const s = isOpen("south");
  const mask = `${n ? "n" : ""}${e ? "e" : ""}${w ? "w" : ""}${s ? "s" : ""}`;
  const entry = FLOOR1_MOVE_BG_TABLE[mask] || FLOOR1_MOVE_BG_TABLE.n;
  return {
    mask: mask || "n",
    src: `${FLOOR1_MOVE_BG_BASE}${entry.file}`,
    file: entry.file,
    flipX: entry.flipX,
    label: entry.label
  };
}

function renderFloor1PhotoScene({ cell, torchPct = 100, dirs = [], fallbackSvgHtml = "" }) {
  const bg = resolveFloor1MoveBackground(dirs);
  const torchRatio = Math.max(0, Math.min(1, torchPct / 100));

  // 새 야외/폐허 배경이 어두운 편이므로 검은 막을 0.05~0.70 범위로 조정 (100% -> 0.10, 0% -> 0.70)
  const darknessOpacity = Math.max(0.05, Math.min(0.70, 0.70 - torchRatio * 0.60)).toFixed(2);
  const edgeVignetteOpacity = (0.38 + (1 - torchRatio) * 0.48).toFixed(2);
  const midShadeOpacity = (0.04 + (1 - torchRatio) * 0.22).toFixed(2);

  const centerGlow =
    cell.type === "portal"
      ? `rgba(58, 142, 230, ${(0.24 + torchRatio * 0.16).toFixed(2)})`
      : cell.type === "stairs"
      ? `rgba(220, 38, 38, ${(0.22 + torchRatio * 0.16).toFixed(2)})`
      : cell.type === "altar"
      ? `rgba(167, 139, 250, ${(0.20 + torchRatio * 0.14).toFixed(2)})`
      : `rgba(227, 150, 62, ${(0.18 * torchRatio).toFixed(2)})`;

  return `
    <div
      class="dng-scene-photo-wrap"
      data-move-mask="${bg.mask}"
      data-move-bg="${bg.file}"
      data-flip-x="${bg.flipX ? "1" : "0"}"
      aria-hidden="true"
    >
      <!-- 1층 이동 배경 이미지 (좌우 반전은 오직 이 이미지 레이어에만 적용) -->
      <div
        class="dng-scene-img-layer ${bg.flipX ? "is-flipped" : ""}"
        style="background-image:url('${bg.src}');"
      >
        <img
          class="dng-scene-bg-img"
          src="${bg.src}"
          alt="1층 폐허 이동 배경 (${bg.label})"
          decoding="sync"
          fetchpriority="high"
          draggable="false"
          onerror="this.closest('.dng-scene-img-layer').classList.add('hidden');const fb=this.closest('.dng-scene-photo-wrap').querySelector('.dng-scene-svg-fallback');if(fb)fb.classList.remove('hidden');"
        />
      </div>

      <!-- 이미지 로드 실패 시 자동 폴백 SVG -->
      <div class="dng-scene-svg-fallback hidden">${fallbackSvgHtml}</div>

      <!-- 중앙 오브젝트(포털·보물상자·모닥불·제단·상인·함정) + 횃불 조명 & 어둠 장막 오버레이 (비반전) -->
      <svg class="dng-scene-overlay-svg" viewBox="0 0 580 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="ds_photo_torchLight" cx="50%" cy="54%" r="62%">
            <stop offset="0%" stop-color="${centerGlow}" />
            <stop offset="54%" stop-color="rgba(10, 8, 16, ${midShadeOpacity})" />
            <stop offset="100%" stop-color="rgba(4, 3, 7, ${edgeVignetteOpacity})" />
          </radialGradient>
        </defs>

        ${renderRoomCenterpiece(cell)}

        <rect width="580" height="260" fill="url(#ds_photo_torchLight)" />
        <rect width="580" height="260" fill="#040307" opacity="${darknessOpacity}" />
      </svg>
    </div>
  `;
}

function renderLegacyDungeonSceneSvg({ floor = 1, cell, torchPct = 100, dirs = [] }) {
  const theme = FLOOR_THEMES[floor] || FLOOR_THEMES[1];
  const northDir = dirs.find((d) => d.key === "north");
  const westDir = dirs.find((d) => d.key === "west");
  const eastDir = dirs.find((d) => d.key === "east");
  const northOpen = Boolean(northDir && !northDir.blocked);
  const westOpen = Boolean(westDir && !westDir.blocked);
  const eastOpen = Boolean(eastDir && !eastDir.blocked);

  const torchRatio = Math.max(0, Math.min(1, torchPct / 100));
  const flameScale = (0.42 + torchRatio * 0.68).toFixed(2);
  const darknessOpacity = Math.max(0.10, Math.min(0.84, 0.85 - torchRatio * 0.72)).toFixed(2);

  const glowColor =
    cell.type === "portal"
      ? "rgba(58, 142, 230, 0.40)"
      : cell.type === "stairs"
      ? "rgba(220, 38, 38, 0.40)"
      : cell.type === "altar"
      ? "rgba(167, 139, 250, 0.36)"
      : theme.ambientGlow;

  return `
    <svg class="corridor-svg" viewBox="0 0 580 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="ds_wallL" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="${theme.wallDark}" />
          <stop offset="55%" stop-color="${theme.wallMid}" />
          <stop offset="100%" stop-color="${theme.wallTop}" />
        </linearGradient>
        <linearGradient id="ds_wallR" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0%" stop-color="${theme.wallDark}" />
          <stop offset="55%" stop-color="${theme.wallMid}" />
          <stop offset="100%" stop-color="${theme.wallTop}" />
        </linearGradient>
        <linearGradient id="ds_floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${theme.floorTop}" />
          <stop offset="100%" stop-color="${theme.floorBot}" />
        </linearGradient>
        <radialGradient id="ds_torchLight" cx="50%" cy="54%" r="58%">
          <stop offset="0%" stop-color="${glowColor}" />
          <stop offset="50%" stop-color="${theme.fogTint}" />
          <stop offset="100%" stop-color="rgba(4, 3, 7, 0.94)" />
        </radialGradient>
        <radialGradient id="ds_sconceGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="rgba(251, 191, 36, 0.55)" />
          <stop offset="60%" stop-color="rgba(227, 150, 62, 0.16)" />
          <stop offset="100%" stop-color="rgba(227, 150, 62, 0)" />
        </radialGradient>
      </defs>

      <!-- 배경 & 고딕 석조 공간 원근 -->
      <rect width="580" height="260" fill="${theme.wallDark}" />

      <!-- 천장 & 리브 아치 -->
      <polygon points="0,0 165,64 415,64 580,0" fill="${theme.wallMid}" stroke="${theme.stoneLine}" stroke-width="1.2" />
      <path d="M55 0 Q290 48 525 0" fill="none" stroke="${theme.stoneLine}" stroke-width="2" opacity="0.7" />
      <path d="M120 0 Q290 62 460 0" fill="none" stroke="${theme.stoneLine}" stroke-width="1.6" opacity="0.55" />

      <!-- 좌우 벽면 -->
      <polygon points="0,0 165,64 165,192 0,260" fill="url(#ds_wallL)" stroke="${theme.stoneLine}" stroke-width="1.2" />
      <polygon points="580,0 415,64 415,192 580,260" fill="url(#ds_wallR)" stroke="${theme.stoneLine}" stroke-width="1.2" />

      <!-- 좌우 석조 벽돌 원근선 -->
      <g stroke="${theme.stoneLine}" stroke-width="1" opacity="0.45">
        <line x1="0" y1="68" x2="165" y2="96" />
        <line x1="0" y1="136" x2="165" y2="132" />
        <line x1="0" y1="202" x2="165" y2="164" />
        <line x1="580" y1="68" x2="415" y2="96" />
        <line x1="580" y1="136" x2="415" y2="132" />
        <line x1="580" y1="202" x2="415" y2="164" />
      </g>

      <!-- 석조 바닥 & 원근 타일선 -->
      <polygon points="0,260 165,192 415,192 580,260" fill="url(#ds_floor)" stroke="${theme.stoneLine}" stroke-width="1.2" />
      <g stroke="${theme.stoneLine}" stroke-width="1" opacity="0.42">
        <line x1="165" y1="192" x2="65" y2="260" />
        <line x1="227" y1="192" x2="180" y2="260" />
        <line x1="290" y1="192" x2="290" y2="260" />
        <line x1="353" y1="192" x2="400" y2="260" />
        <line x1="415" y1="192" x2="515" y2="260" />
        <line x1="108" y1="215" x2="472" y2="215" />
        <line x1="56" y1="238" x2="524" y2="238" />
      </g>

      <!-- 정면 벽 (북쪽) -->
      <rect x="165" y="64" width="250" height="128" fill="${theme.wallMid}" stroke="${theme.stoneLine}" stroke-width="1.4" />
      <!-- 좌우 고딕 석주 기둥 -->
      <rect x="155" y="56" width="18" height="142" rx="2" fill="${theme.wallTop}" stroke="${theme.stoneLine}" stroke-width="1.3" />
      <rect x="407" y="56" width="18" height="142" rx="2" fill="${theme.wallTop}" stroke="${theme.stoneLine}" stroke-width="1.3" />

      <!-- 층별 건축 테마 디테일 -->
      ${renderFloorArchitecture(floor, theme)}

      <!-- 북쪽 정면 통로 vs 봉쇄된 석벽 -->
      ${
        northOpen
          ? `
        <g>
          <path d="M222 192 V114 Q290 66 358 114 V192 Z" fill="#050409" stroke="${theme.accentStroke}" stroke-width="2" stroke-opacity="0.7" />
          <path d="M236 192 V122 Q290 82 344 122 V192 Z" fill="#030206" stroke="#2d263d" stroke-width="1.2" />
          <!-- 올라간 철격자(Portcullis) 끝단 -->
          <g stroke="#52525b" stroke-width="2" opacity="0.7">
            <line x1="252" y1="98" x2="252" y2="116" />
            <line x1="271" y1="90" x2="271" y2="112" />
            <line x1="290" y1="86" x2="290" y2="110" />
            <line x1="309" y1="90" x2="309" y2="112" />
            <line x1="328" y1="98" x2="328" y2="116" />
            <line x1="244" y1="108" x2="336" y2="108" />
          </g>
          <!-- 통로 안쪽 흐릿한 심연 안개 -->
          <ellipse cx="290" cy="186" rx="48" ry="10" fill="${theme.fogTint}" />
        </g>
      `
          : `
        <g>
          <path d="M228 192 V118 Q290 76 352 118 V192 Z" fill="${theme.wallDark}" stroke="${theme.stoneLine}" stroke-width="1.6" />
          <!-- 무너진 바위와 벽돌로 막힘 -->
          <line x1="228" y1="138" x2="352" y2="138" stroke="${theme.stoneLine}" stroke-width="1.2" />
          <line x1="228" y1="164" x2="352" y2="164" stroke="${theme.stoneLine}" stroke-width="1.2" />
          <polygon points="236,192 262,162 294,192" fill="#1b1724" stroke="${theme.stoneLine}" />
          <polygon points="282,192 318,158 348,192" fill="#17131f" stroke="${theme.stoneLine}" />
        </g>
      `
      }

      <!-- 서쪽(좌측) 열린 샛길 vs 막힌 벽 -->
      ${
        westOpen
          ? `
        <g>
          <polygon points="40,242 40,86 116,102 116,210" fill="#050409" stroke="${theme.accentStroke}" stroke-width="1.8" stroke-opacity="0.65" />
          <polygon points="54,234 54,96 106,107 106,204" fill="#020205" />
        </g>
      `
          : ""
      }

      <!-- 동쪽(우측) 열린 샛길 vs 막힌 벽 -->
      ${
        eastOpen
          ? `
        <g>
          <polygon points="540,242 540,86 464,102 464,210" fill="#050409" stroke="${theme.accentStroke}" stroke-width="1.8" stroke-opacity="0.65" />
          <polygon points="526,234 526,96 474,107 474,204" fill="#020205" />
        </g>
      `
          : ""
      }

      <!-- 좌우 철제 벽면 횃불 화로 (횃불 %에 따라 불꽃 크기와 밝기 실시간 연동) -->
      <g opacity="${torchPct > 0 ? "1" : "0.22"}">
        <!-- 좌측 횃불 -->
        <circle cx="144" cy="112" r="${Math.round(38 * torchRatio + 10)}" fill="url(#ds_sconceGlow)" />
        <path d="M138 124 L150 124 L146 146 L142 146 Z" fill="#3f3f46" stroke="#71717a" stroke-width="1" />
        <g class="scene-flame" style="transform-origin:144px 124px;transform:scale(${flameScale});">
          <ellipse cx="144" cy="113" rx="7" ry="13" fill="#ea580c" />
          <ellipse cx="144" cy="115" rx="4.5" ry="9" fill="#f59e0b" />
          <ellipse cx="144" cy="118" rx="2.4" ry="5" fill="#fef08a" />
        </g>

        <!-- 우측 횃불 -->
        <circle cx="436" cy="112" r="${Math.round(38 * torchRatio + 10)}" fill="url(#ds_sconceGlow)" />
        <path d="M430 124 L442 124 L438 146 L434 146 Z" fill="#3f3f46" stroke="#71717a" stroke-width="1" />
        <g class="scene-flame" style="transform-origin:436px 124px;transform:scale(${flameScale});animation-delay:0.45s;">
          <ellipse cx="436" cy="113" rx="7" ry="13" fill="#ea580c" />
          <ellipse cx="436" cy="115" rx="4.5" ry="9" fill="#f59e0b" />
          <ellipse cx="436" cy="118" rx="2.4" ry="5" fill="#fef08a" />
        </g>
      </g>

      <!-- 방 유형별 중앙 디오라마 오브젝트 -->
      ${renderRoomCenterpiece(cell)}

      <!-- 떠다니는 어둠 속 먼지/포자 입자 -->
      <g fill="#fde68a" opacity="0.45">
        <circle cx="196" cy="146" r="1.5" class="scene-mote" />
        <circle cx="372" cy="130" r="1.8" class="scene-mote-slow" />
        <circle cx="256" cy="96" r="1.3" class="scene-mote" />
        <circle cx="330" cy="176" r="1.4" class="scene-mote-slow" />
      </g>

      <!-- 횃불 밝기 연동 조명 및 어둠 장막 -->
      <rect width="580" height="260" fill="url(#ds_torchLight)" />
      <rect width="580" height="260" fill="#040307" opacity="${darknessOpacity}" />
    </svg>
  `;
}


export function renderDungeonSceneSvg({ floor = 1, cell, torchPct = 100, dirs = [] }) {
  // 2·3층 이동 화면은 기존 SVG 그대로 유지
  if (Number(floor) !== 1) {
    return renderLegacyDungeonSceneSvg({ floor, cell, torchPct, dirs });
  }
  const fallbackSvgHtml = renderLegacyDungeonSceneSvg({ floor, cell, torchPct, dirs });
  return renderFloor1PhotoScene({ cell, torchPct, dirs, fallbackSvgHtml });
}
