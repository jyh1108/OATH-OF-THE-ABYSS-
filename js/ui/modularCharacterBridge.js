import {
  ModularCharacterRenderer,
  resolveWeaponPose,
  TWO_HANDED_WEAPONS
} from "../characterRenderer.js";
import { getWeaponSetKeys } from "../engine/equipmentStats.js";
import { getEquippedSlotInstance } from "../state.js";

const MODULAR_BASE_PATH = "./assets/character/";
export const modularRenderer = new ModularCharacterRenderer(MODULAR_BASE_PATH);

/**
 * OATH OF THE ABYSS 6직업 ID -> ModularCharacterRenderer v3.0 6클래스 ID 매핑
 */
export const CLASS_TO_MODULAR_CLASS = {
  iron_mercenary:     "fighter",
  shadow_raider:      "rogue",
  abyss_hunter:       "ranger",
  abyss_runecaster:   "wizard",
  blood_oathbound:    "barbarian",
  sanctum_inquisitor: "cleric",
  // 직접 전달 호환
  fighter:   "fighter",
  rogue:     "rogue",
  ranger:    "ranger",
  wizard:    "wizard",
  barbarian: "barbarian",
  cleric:    "cleric"
};

export function resolveModularClassId(classId) {
  return CLASS_TO_MODULAR_CLASS[classId] || "fighter";
}

export const MODULAR_MAT_LABELS = {
  none: "맨머리",
  cloth: "천",
  leather: "가죽",
  chainmail: "사슬",
  plate: "판금"
};

export const MODULAR_CAPE_LABELS = {
  none: "없음",
  burgundy: "버건디",
  green: "초록",
  blue: "파랑",
  red: "빨강",
  white: "흰색",
  dark_gray: "회색"
};

export const MODULAR_POSE_LABELS = {
  unarmed: "빈손",
  sword_kite: "한손검 + 카이트방패",
  sword_buckler: "한손검 + 둥근방패",
  greatsword: "양손 장검",
  battleaxe: "양손 배틀액스",
  halberd: "양손 할버드",
  bow: "활 (양손)",
  crossbow: "석궁 (양손)",
  mage_staff: "마법 지팡이",
  dual_daggers: "쌍단검",
  dagger_right: "단검",
  hand_crossbow_right: "한손 석궁",
  hand_crossbow_dagger: "한손 석궁 + 보조 단검",
  morningstar_right: "모닝스타",
  morningstar_kite: "모닝스타 + 카이트방패",
  morningstar_buckler: "모닝스타 + 둥근방패",
  rapier_right: "레이피어",
  rapier_buckler: "레이피어 + 둥근방패",
  rapier_orb: "레이피어 + 수정구",
  orb_right: "수정구"
};

const VALID_MATERIALS = new Set(["cloth", "leather", "chainmail", "plate"]);
const VALID_CAPES = new Set(["burgundy", "green", "blue", "red", "white", "dark_gray"]);

const FALLBACK_WEAPON_MAP = {
  sword_arming: "arming_sword",
  sword_falchion: "arming_sword",
  sword_rapier: "rapier",
  sword_short: "dagger",
  dagger_rondel: "dagger",
  dagger_stiletto: "dagger",
  mace_morning: "morningstar",
  mace_hammer: "morningstar",
  bow_survival: "bow",
  bow_recurve: "bow",
  bow_long: "bow",
  crossbow: "crossbow",
  axe_battle: "battleaxe",
  polearm_halberd: "halberd",
  scythe_blood: "halberd",
  magic_staff: "mage_staff",
  magic_crystal_ball: "crystal_orb",
  shield_heater: "kite_shield",
  shield_light: "round_buckler"
};

function escapeAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function inferMaterial(eq, fallback = "cloth") {
  if (!eq) return fallback;
  if (eq.modularMaterial && VALID_MATERIALS.has(eq.modularMaterial)) {
    return eq.modularMaterial;
  }
  const arch = String(eq.visualArchetype || "").toLowerCase();
  const id = String(eq.id || "").toLowerCase();
  if (arch.includes("cloth") || id.includes("cloth") || id.includes("robe") || id.includes("shroud") || id.includes("vestment") || id.includes("mantle")) {
    return "cloth";
  }
  if (arch.includes("leather") || id.includes("leather") || id.includes("raider") || id.includes("ranger") || id.includes("padded") || id.includes("shadow") || id.includes("phantom") || id.includes("worn_boots")) {
    return "leather";
  }
  if (arch.includes("chain") || id.includes("chain") || id.includes("mail") || id.includes("crimson_grips")) {
    return "chainmail";
  }
  if (arch.includes("plate") || arch.includes("helmet") || arch.includes("armor") || arch.includes("greaves") || arch.includes("gauntlets") || arch.includes("boots")) {
    return "plate";
  }
  return fallback;
}

function inferCape(cloakEq) {
  if (!cloakEq) return "none";
  if (cloakEq.modularCape && VALID_CAPES.has(cloakEq.modularCape)) {
    return cloakEq.modularCape;
  }
  const arch = String(cloakEq.visualArchetype || "").toLowerCase();
  const id = String(cloakEq.id || "").toLowerCase();
  if (arch.includes("green") || id.includes("green")) return "green";
  if (arch.includes("blue") || id.includes("blue") || id.includes("vigilant")) return "blue";
  if (arch.includes("white") || id.includes("white")) return "white";
  if (arch.includes("black") || arch.includes("gray") || id.includes("dark_gray")) return "dark_gray";
  if (arch.includes("red") || id.includes("red") || id.includes("sovereign")) return "red";
  return "burgundy";
}

function inferWeaponId(eq, isMainHand = true) {
  if (!eq) return "none";
  if (eq.modularWeapon) return eq.modularWeapon;
  const id = String(eq.id || "").toLowerCase();
  const arch = String(eq.visualArchetype || "").toLowerCase();

  if (isMainHand) {
    if (eq.twoHanded && (arch === "sword_arming" || arch === "sword_falchion" || id.includes("greatsword") || id.includes("claymore"))) {
      return "greatsword";
    }
    if (!eq.twoHanded && arch === "crossbow") {
      return "hand_crossbow";
    }
  } else {
    if (id.includes("shield_basic")) return "round_buckler";
    if (id.includes("tower_shield") || id.includes("aegis")) return "kite_shield";
    if (id.includes("grimoire")) return "none";
  }

  return FALLBACK_WEAPON_MAP[arch] || "none";
}

/**
 * 게임 profile의 직업·성별·착용 장비를 ModularCharacterRenderer v3.0 상태 객체로 변환
 * - characterClass: 6직업 매핑 ('fighter'|'rogue'|'ranger'|'wizard'|'barbarian'|'cleric')
 * - gender: 'male' | 'female'
 * - headgear: 머리 슬롯이 비어 있으면 'none'(맨얼굴+헤어), 착용 시 재질('cloth'|'leather'|'chainmail'|'plate')
 * - armor, pants, boots, hands, cape, mainHand, offHand, pose
 */
export function buildModularEquipmentState(profile, data) {
  const characterClass = resolveModularClassId(profile && profile.classId);
  const gender = profile && profile.gender === "female" ? "female" : "male";

  if (!profile || !profile.equipped || !data || !data.itemMap) {
    return {
      characterClass,
      gender,
      headgear: "none",
      head: "none",
      armor: "cloth",
      pants: "cloth",
      boots: "cloth",
      hands: "cloth",
      cape: "none",
      mainHand: "none",
      offHand: "none",
      pose: "unarmed"
    };
  }

  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const { mainKey, offKey } = getWeaponSetKeys(activeSet);

  const headEq = getEquippedSlotInstance(profile, "head", data);
  const chestEq = getEquippedSlotInstance(profile, "chest", data);
  const legsEq = getEquippedSlotInstance(profile, "legs", data);
  const feetEq = getEquippedSlotInstance(profile, "feet", data);
  const handsEq = getEquippedSlotInstance(profile, "hands", data);
  const cloakEq = getEquippedSlotInstance(profile, "cloak", data);
  const mainEq = getEquippedSlotInstance(profile, mainKey, data);
  const offEq = getEquippedSlotInstance(profile, offKey, data);

  // 머리가 비어 있으면 'none' -> parts/faces/{cls}_{gender}.png 맨얼굴 표시!
  const headgear = headEq ? inferMaterial(headEq, "leather") : "none";
  const armor = inferMaterial(chestEq, "cloth");
  const pants = inferMaterial(legsEq, "cloth");
  const boots = inferMaterial(feetEq, "cloth");
  const hands = handsEq ? inferMaterial(handsEq, armor) : armor;
  const cape = inferCape(cloakEq);

  let mainHand = inferWeaponId(mainEq, true);
  let offHand = "none";
  if (TWO_HANDED_WEAPONS.has(mainHand) || (mainEq && mainEq.twoHanded)) {
    offHand = "two_handed";
  } else {
    offHand = inferWeaponId(offEq, false);
    if (mainHand === "none" && offHand === "dagger") {
      mainHand = "dagger";
      offHand = "none";
    }
  }

  const pose = resolveWeaponPose(mainHand, offHand);

  return {
    characterClass,
    gender,
    headgear,
    head: headgear,
    armor,
    pants,
    boots,
    hands,
    cape,
    mainHand,
    offHand,
    pose
  };
}

/**
 * 6직업 × 남/여 12종 고해상도 초상화 PNG (./assets/character/portraits/{cls}_{gender}.png) 렌더러
 * - 잠금 직업이거나 로드 실패 시 기존 SVG 폴백 표시
 */
export function renderModularPortraitHtml({
  classId,
  gender = "male",
  locked = false,
  alt = "캐릭터",
  fallbackHtml = ""
}) {
  if (locked || !CLASS_TO_MODULAR_CLASS[classId]) {
    return fallbackHtml;
  }
  const modCls = resolveModularClassId(classId);
  const g = gender === "female" ? "female" : "male";
  const src = modularRenderer.getPortraitPath(modCls, g);

  return `
    <span class="modular-portrait-wrap">
      <img
        class="modular-portrait-img"
        src="${escapeAttr(src)}"
        alt="${escapeAttr(alt)}"
        draggable="false"
        onerror="this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');"
      />
      <span class="modular-portrait-fallback hidden" aria-hidden="true">${fallbackHtml}</span>
    </span>
  `;
}

/**
 * ModularCharacterRenderer용 <canvas> 마크업 생성 (v0.44 저발열 최적화)
 * - 모바일/소형 화면에서는 384×512 (3:4 비율, 여전히 레티나 2배 선명도), 데스크톱은 512×682 사용
 * - 768×1024 대비 픽셀 연산량 4배 절감!
 */
function getOptimalCanvasDims() {
  const small = typeof window !== "undefined" && (window.innerHeight <= 560 || window.innerWidth <= 960);
  return small ? { w: 384, h: 512 } : { w: 512, h: 682 };
}

export function renderModularCharacterCanvasHtml({
  profile,
  data,
  flipX = false,
  flutter = true,
  className = "modular-char-canvas sprite-idle-breathe",
  alt = "캐릭터",
  fallbackHtml = ""
}) {
  const eq = buildModularEquipmentState(profile, data);
  const eqJson = JSON.stringify(eq);
  const dims = getOptimalCanvasDims();

  return `
    <div class="modular-char-host" data-modular-host="1">
      <canvas
        class="${escapeAttr(className)}"
        width="${dims.w}"
        height="${dims.h}"
        role="img"
        aria-label="${escapeAttr(alt)}"
        data-modular-eq="${escapeAttr(eqJson)}"
        data-modular-flip="${flipX ? "1" : "0"}"
        data-modular-flutter="${flutter ? "1" : "0"}"
      ></canvas>
      ${fallbackHtml ? `<div class="modular-char-fallback hidden" aria-hidden="true">${fallbackHtml}</div>` : ""}
    </div>
  `;
}

// ==========================================================
// 저발열 180ms setInterval 루프 + 정적 몸통(6레이어) 사전 합성 캐시
// - 60fps RAF를 돌리지 않고 망토 프레임이 바뀌는 180ms마다 딱 1회만 깨어남
// - 망토 프레임 교체 시 7장 전부 다시 그리지 않고 [망토 1장 + 캐싱된 몸통 1장] 2회만 합성!
// ==========================================================
const mountedEntries = new Map();
let capeIntervalId = null;

function createOffscreen(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext("2d") };
}

function drawFlippedImage(ctx, img, w, h, flipX) {
  if (!img) return;
  if (flipX) {
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(img, 0, 0, w, h);
  }
}

async function ensureStaticBodyCached(entry) {
  const { eq, flipX, w, h } = entry;
  const bodyKey = `${eq.characterClass}|${eq.gender}|${eq.headgear}|${eq.armor}|${eq.pants}|${eq.boots}|${eq.hands}|${eq.pose}|${flipX}|${w}x${h}`;
  if (entry.bodyKey === bodyKey && entry.bodyCache) return;

  // 망토를 제외한 정적 6레이어만 1회 합성
  const noCapeEq = { ...eq, cape: "none" };
  const paths = modularRenderer.getLayerPaths(noCapeEq, false, 0);
  const imgs = await Promise.all(paths.map((p) => modularRenderer.loadImage(p)));

  if (!entry.bodyCache) entry.bodyCache = createOffscreen(w, h);
  entry.bodyCache.ctx.clearRect(0, 0, w, h);
  for (const img of imgs) {
    drawFlippedImage(entry.bodyCache.ctx, img, w, h, flipX);
  }
  entry.bodyKey = bodyKey;
}

async function renderEntry(entry, frameIdx) {
  if (entry.drawing || !entry.canvas.isConnected) return;
  entry.drawing = true;
  try {
    const { ctx, eq, flipX, flutter, canvas, w, h } = entry;
    await ensureStaticBodyCached(entry);

    let capeImg = null;
    if (eq.cape && eq.cape !== "none") {
      const capePath = flutter
        ? `parts/cape_anim/cape_${eq.cape}_f${frameIdx}.png`
        : `parts/cape/cape_${eq.cape}.png`;
      capeImg = await modularRenderer.loadImage(capePath);

      // 4프레임 백그라운드 1회 프리로드
      if (flutter && entry.preloadedCape !== eq.cape) {
        entry.preloadedCape = eq.cape;
        for (let f = 0; f < modularRenderer.capeFrames; f++) {
          modularRenderer.loadImage(`parts/cape_anim/cape_${eq.cape}_f${f}.png`);
        }
      }
    }

    if (!canvas.isConnected) return;
    ctx.clearRect(0, 0, w, h);
    if (capeImg) {
      drawFlippedImage(ctx, capeImg, w, h, flipX);
    }
    if (entry.bodyCache) {
      ctx.drawImage(entry.bodyCache.canvas, 0, 0);
    }
    entry.hasDrawnOnce = true;
    entry.lastFrameIdx = frameIdx;
  } finally {
    entry.drawing = false;
  }
}

let globalCapeFrame = 0;

function tickCapeInterval() {
  if (document.hidden) return;
  let hasAnimated = false;
  globalCapeFrame = (globalCapeFrame + 1) % modularRenderer.capeFrames;

  for (const [canvas, entry] of mountedEntries.entries()) {
    if (!canvas.isConnected) {
      mountedEntries.delete(canvas);
      continue;
    }
    const isCapeAnimated = entry.flutter && entry.eq.cape && entry.eq.cape !== "none";
    if (!isCapeAnimated) continue;
    hasAnimated = true;
    renderEntry(entry, globalCapeFrame);
  }

  if (!hasAnimated && capeIntervalId !== null) {
    clearInterval(capeIntervalId);
    capeIntervalId = null;
  }
}

function ensureCapeIntervalRunning() {
  if (capeIntervalId !== null) return;
  capeIntervalId = setInterval(tickCapeInterval, modularRenderer.capeFrameMs);
}

export function mountModularCanvases(root) {
  if (!root) return;
  for (const canvas of mountedEntries.keys()) {
    if (!canvas.isConnected) mountedEntries.delete(canvas);
  }

  const canvases = root.querySelectorAll("canvas[data-modular-eq]");
  if (canvases.length === 0) return;

  let needsLoop = false;

  canvases.forEach((canvas) => {
    let eq = null;
    try {
      eq = JSON.parse(canvas.dataset.modularEq);
    } catch {
      return;
    }
    const flipX = canvas.dataset.modularFlip === "1";
    const flutter = canvas.dataset.modularFlutter !== "0";
    const eqKey = `${canvas.dataset.modularEq}|${flipX}|${flutter}`;
    const w = canvas.width || 384;
    const h = canvas.height || 512;

    let entry = mountedEntries.get(canvas);
    if (!entry) {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      entry = {
        canvas,
        ctx,
        w,
        h,
        bodyCache: null,
        bodyKey: "",
        eq,
        eqKey,
        flipX,
        flutter,
        lastFrameIdx: -1,
        hasDrawnOnce: false,
        drawing: false,
        preloadedCape: null
      };
      mountedEntries.set(canvas, entry);
      renderEntry(entry, globalCapeFrame);
    } else if (entry.eqKey !== eqKey) {
      entry.eq = eq;
      entry.eqKey = eqKey;
      entry.flipX = flipX;
      entry.flutter = flutter;
      entry.hasDrawnOnce = false;
      renderEntry(entry, globalCapeFrame);
    }

    if (flutter && eq.cape && eq.cape !== "none") {
      needsLoop = true;
    }
  });

  if (needsLoop) {
    ensureCapeIntervalRunning();
  }
}
