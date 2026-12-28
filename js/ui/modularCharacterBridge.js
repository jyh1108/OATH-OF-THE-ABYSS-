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
    <div class="modular-char-host is-loading" data-modular-host="1">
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
// v1.08 저발열 180ms 망토 루프 + 몸통/무기 레이어 분리 캐시 + 60fps 실시간 무기 스윙 모션
// - 평상시에는 180ms 망토 프레임만 합성해 저발열 유지
// - 공격 순간에만 무기·손 포즈 레이어를 어깨/손 피벗 기준으로 독립 회전·이동·궤적 렌더링 + 50ms 히트스톱!
// ==========================================================
const mountedEntries = new Map();
// v1.22 전역 정적 몸통 오프스크린 캐시 (로스터 -> 로비 -> 인벤토리 -> 전투 전환 시 0ms 재사용)
const globalBodyCanvasCache = new Map();
const MAX_GLOBAL_BODY_CACHE = 18;
let capeIntervalId = null;
let swingRafId = null;
let globalCapeFrame = 0;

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

function getOrSaveGlobalBodyCanvas(bodyKey, w, h, bodyImgs, flipX) {
  let cached = globalBodyCanvasCache.get(bodyKey);
  if (cached) return cached;
  cached = createOffscreen(w, h);
  for (const img of bodyImgs) {
    drawFlippedImage(cached.ctx, img, w, h, flipX);
  }
  if (globalBodyCanvasCache.size >= MAX_GLOBAL_BODY_CACHE) {
    const oldestKey = globalBodyCanvasCache.keys().next().value;
    if (oldestKey) globalBodyCanvasCache.delete(oldestKey);
  }
  globalBodyCanvasCache.set(bodyKey, cached);
  return cached;
}

/**
 * v1.22: 몸통(5장) + 무기 포즈(1장) + 망토(1장)를 3단 직렬 대기 대신 단 1회 완전 병렬 로딩!
 */
async function ensureAllLayersReadyParallel(entry, frameIdx) {
  const { eq, flipX, flutter, w, h } = entry;
  const bodyKey = `${eq.characterClass}|${eq.gender}|${eq.headgear}|${eq.armor}|${eq.pants}|${eq.boots}|${flipX}|${w}x${h}`;
  const poseKey = `${eq.pose}|${eq.hands || eq.armor}|${w}x${h}`;

  const cachedGlobalBody = globalBodyCanvasCache.get(bodyKey);
  const needBody = !cachedGlobalBody && (entry.bodyKey !== bodyKey || !entry.bodyCache);
  const needPose = entry.poseKey !== poseKey || !entry.poseImg;
  const hasCape = Boolean(eq.cape && eq.cape !== "none");
  const capePath = hasCape
    ? (flutter ? `parts/cape_anim/cape_${eq.cape}_f${frameIdx}.png` : `parts/cape/cape_${eq.cape}.png`)
    : null;

  if (cachedGlobalBody) {
    entry.bodyCache = cachedGlobalBody;
    entry.bodyKey = bodyKey;
  }

  const bodyPromise = needBody
    ? Promise.all(modularRenderer.getStaticBodyLayerPaths(eq).map((p) => modularRenderer.loadImage(p)))
    : Promise.resolve(null);

  const posePromise = needPose
    ? modularRenderer.loadImage(modularRenderer.getWeaponPoseLayerPath(eq))
    : Promise.resolve(entry.poseImg);

  const capePromise = capePath
    ? modularRenderer.loadImage(capePath)
    : Promise.resolve(null);

  const [bodyImgs, poseImg, capeImg] = await Promise.all([bodyPromise, posePromise, capePromise]);

  if (bodyImgs) {
    entry.bodyCache = getOrSaveGlobalBodyCanvas(bodyKey, w, h, bodyImgs, flipX);
    entry.bodyKey = bodyKey;
  }
  if (needPose) {
    entry.poseImg = poseImg;
    entry.poseKey = poseKey;
  }
  entry.cachedCapeImg = capeImg;

  // 나머지 망토 애니메이션 3프레임은 최초 캐릭터가 화면에 그려진 뒤에 백그라운드 로드
  if (hasCape && flutter && entry.preloadedCape !== eq.cape) {
    entry.preloadedCape = eq.cape;
    setTimeout(() => {
      for (let f = 0; f < modularRenderer.capeFrames; f++) {
        modularRenderer.loadImage(`parts/cape_anim/cape_${eq.cape}_f${f}.png`);
      }
    }, 220);
  }
}

async function ensureBodyAndPoseCached(entry) {
  await ensureAllLayersReadyParallel(entry, globalCapeFrame);
}

/**
 * 무기 종류 · 카드 연출에 따라 회전 각도 · 이동량 · 속도 · 궤적 색상 결정
 */
function resolveWeaponMotionProfile(eq, fx = null) {
  const mh = String((eq && eq.mainHand) || "").toLowerCase();
  const oh = String((eq && eq.offHand) || "").toLowerCase();
  const pose = String((eq && eq.pose) || "").toLowerCase();
  const vfxKind = (fx && fx.vfxKind) || "";
  const pm = (fx && fx.playerMotion) || "";
  const mainArch = String((fx && fx.weaponMainArch) || "").toLowerCase();

  // 방패/방어 카드
  if (pm === "shield" || vfxKind === "block") {
    return {
      style: "shield",
      durationMs: 320,
      windupEnd: 0.22,
      strikeEnd: 0.56,
      hitstopMs: 0,
      windDeg: 10,
      strikeDeg: -16,
      windTx: -8,
      strikeTx: 26,
      windTy: 4,
      strikeTy: -8,
      bodyLeanDeg: 3,
      trailColor: "rgba(125, 211, 252, 0.72)",
      trailCore: "rgba(224, 242, 254, 0.9)"
    };
  }

  // 마법 시전 (지팡이 · 수정구 · 마법/성마법/버프 카드)
  if (
    pm === "cast" ||
    vfxKind === "arcane" ||
    vfxKind === "holy" ||
    vfxKind === "heal" ||
    vfxKind === "buff" ||
    mh === "mage_staff" ||
    mh === "crystal_orb" ||
    (mh === "none" && oh === "crystal_orb")
  ) {
    const isHoly = vfxKind === "holy" || vfxKind === "heal";
    return {
      style: "cast",
      durationMs: 390,
      windupEnd: 0.34,
      strikeEnd: 0.62,
      hitstopMs: (fx && fx.fxHits && fx.fxHits.length > 0) ? 45 : 0,
      windDeg: -30,
      strikeDeg: 28,
      windTx: -10,
      strikeTx: 32,
      windTy: -34,
      strikeTy: -10,
      bodyLeanDeg: 5,
      trailColor: isHoly ? "rgba(253, 224, 71, 0.78)" : "rgba(167, 139, 250, 0.80)",
      trailCore: isHoly ? "rgba(255, 251, 235, 0.95)" : "rgba(224, 242, 254, 0.95)"
    };
  }

  // 활 · 석궁 (조준 유지 후 사격 반동)
  if (
    pm === "ranged_fast" ||
    pm === "ranged_heavy" ||
    vfxKind === "arrow" ||
    vfxKind === "bolt" ||
    mh === "bow" ||
    mh === "crossbow" ||
    mh === "hand_crossbow" ||
    mainArch.includes("bow") ||
    mainArch.includes("crossbow")
  ) {
    const isLight = mh === "hand_crossbow" || pm === "ranged_fast";
    return {
      style: "ranged",
      durationMs: isLight ? 280 : 340,
      windupEnd: 0.34,
      strikeEnd: 0.62,
      hitstopMs: 40,
      windDeg: -8,
      strikeDeg: -26,
      windTx: 22,
      strikeTx: -34,
      windTy: -6,
      strikeTy: -16,
      bodyLeanDeg: -4,
      trailColor: isLight ? "rgba(125, 211, 252, 0.70)" : "rgba(110, 231, 183, 0.72)",
      trailCore: "rgba(254, 240, 138, 0.95)"
    };
  }

  // 단검 · 쌍단검 · 레이피어 (빠른 고속 찌르기)
  if (
    mh === "dagger" ||
    mh === "rapier" ||
    pose === "dual_daggers" ||
    pose === "dagger_right" ||
    vfxKind === "thrust" ||
    vfxKind === "slash" ||
    vfxKind === "dagger_throw" ||
    pm === "melee_fast"
  ) {
    return {
      style: "dagger",
      durationMs: 270,
      windupEnd: 0.20,
      strikeEnd: 0.56,
      hitstopMs: 50,
      windDeg: -24,
      strikeDeg: 28,
      windTx: -22,
      strikeTx: 68,
      windTy: 6,
      strikeTy: -10,
      bodyLeanDeg: 8,
      trailColor: vfxKind === "poison" ? "rgba(74, 222, 128, 0.80)" : "rgba(125, 211, 252, 0.82)",
      trailCore: "rgba(255, 255, 255, 0.96)"
    };
  }

  // 둔기 · 배틀액스 (무겁게 치켜올린 뒤 강력한 내리찍기)
  if (
    mh === "morningstar" ||
    mh === "battleaxe" ||
    vfxKind === "blunt" ||
    mainArch.includes("mace") ||
    mainArch.includes("axe")
  ) {
    return {
      style: "blunt",
      durationMs: 460,
      windupEnd: 0.36,
      strikeEnd: 0.64,
      hitstopMs: 58,
      windDeg: -74,
      strikeDeg: 82,
      windTx: -26,
      strikeTx: 44,
      windTy: -38,
      strikeTy: 28,
      bodyLeanDeg: 10,
      trailColor: vfxKind === "blood" ? "rgba(244, 63, 94, 0.84)" : "rgba(251, 146, 60, 0.86)",
      trailCore: "rgba(254, 240, 138, 0.96)"
    };
  }

  // 검류 · 대검 · 할버드 · 선혈 대낫 (크고 호쾌한 휘두르기)
  const isHeavyBlade = mh === "greatsword" || mh === "halberd" || mainArch.includes("halberd") || mainArch.includes("scythe");
  return {
    style: "sword",
    durationMs: isHeavyBlade ? 430 : 370,
    windupEnd: 0.28,
    strikeEnd: 0.58,
    hitstopMs: 55,
    windDeg: isHeavyBlade ? -68 : -58,
    strikeDeg: isHeavyBlade ? 78 : 68,
    windTx: -22,
    strikeTx: isHeavyBlade ? 48 : 40,
    windTy: -22,
    strikeTy: 18,
    bodyLeanDeg: isHeavyBlade ? 9 : 7,
    trailColor: vfxKind === "blood" ? "rgba(244, 63, 94, 0.86)" : "rgba(226, 232, 240, 0.84)",
    trailCore: vfxKind === "blood" ? "rgba(254, 205, 211, 0.96)" : "rgba(255, 255, 255, 0.96)"
  };
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}
function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}
function easeOutBack(t) {
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * 실시간 무기 레이어 스윙 궤적(호/찌르기 선/시전 광채)을 캐릭터 캔버스에 직접 합성
 */
function drawWeaponSwingTrail(ctx, w, h, profile, phase, prog, px, py) {
  if (phase !== "strike" && phase !== "hitstop" && phase !== "recover") return;
  const fade = phase === "strike" ? Math.min(1, prog * 1.4) : phase === "hitstop" ? 1.0 : Math.max(0, 1 - prog * 1.7);
  if (fade <= 0.04) return;

  ctx.save();
  ctx.globalAlpha = fade * 0.88;
  ctx.lineCap = "round";

  if (profile.style === "sword" || profile.style === "blunt") {
    const r = Math.min(w, h) * (profile.style === "blunt" ? 0.42 : 0.45);
    const startAng = (-86 * Math.PI) / 180;
    const endAng = (68 * Math.PI) / 180;
    const curEnd = phase === "strike" ? startAng + (endAng - startAng) * Math.min(1, prog * 1.18) : endAng;
    const curStart = phase === "recover" ? startAng + (endAng - startAng) * Math.min(0.85, prog) : startAng;

    ctx.beginPath();
    ctx.arc(px + w * 0.04, py + h * 0.02, r * 1.03, curStart, curEnd);
    ctx.strokeStyle = profile.trailColor;
    ctx.globalAlpha = fade * 0.42;
    ctx.lineWidth = Math.max(24, w * 0.11) * fade;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(px + w * 0.04, py + h * 0.02, r, curStart, curEnd);
    ctx.strokeStyle = profile.trailColor;
    ctx.globalAlpha = fade * 0.92;
    ctx.lineWidth = Math.max(15, w * 0.072) * fade;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(px + w * 0.05, py + h * 0.02, r * 0.96, curStart + 0.08, curEnd);
    ctx.strokeStyle = profile.trailCore;
    ctx.globalAlpha = fade;
    ctx.lineWidth = Math.max(6, w * 0.028) * fade;
    ctx.stroke();
  } else if (profile.style === "dagger") {
    const len = w * 0.50 * (phase === "strike" ? Math.min(1, prog * 1.35) : 1);
    const sy = py + h * 0.03;
    const sx = px + w * 0.04;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + len, sy - h * 0.035);
    ctx.strokeStyle = profile.trailColor;
    ctx.lineWidth = Math.max(14, w * 0.058) * fade;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(sx + len * 0.12, sy - h * 0.004);
    ctx.lineTo(sx + len * 1.12, sy - h * 0.040);
    ctx.strokeStyle = profile.trailCore;
    ctx.lineWidth = Math.max(5, w * 0.022) * fade;
    ctx.stroke();
  } else if (profile.style === "cast") {
    const cx = px + w * 0.20;
    const cy = py - h * 0.08;
    const rad = w * (0.10 + 0.14 * (phase === "strike" ? prog : 1));
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.strokeStyle = profile.trailColor;
    ctx.lineWidth = Math.max(4, w * 0.018) * fade;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = profile.trailCore;
    ctx.globalAlpha = fade * 0.34;
    ctx.fill();
  } else if (profile.style === "ranged") {
    const sx = px + w * 0.24;
    const sy = py - h * 0.03;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + w * 0.26, sy - h * 0.01);
    ctx.strokeStyle = profile.trailColor;
    ctx.lineWidth = Math.max(5, w * 0.018) * fade;
    ctx.stroke();
  }

  ctx.restore();
}

function drawEntryFrameSync(entry, nowMs) {
  if (!entry || !entry.canvas.isConnected) return;
  const { ctx, w, h, flipX, bodyCache, poseImg, cachedCapeImg } = entry;
  ctx.clearRect(0, 0, w, h);

  // 1) 망토
  if (cachedCapeImg) {
    drawFlippedImage(ctx, cachedCapeImg, w, h, flipX);
  }
  // 2) 정적 몸통 (하의·신발·갑옷·얼굴·투구)
  if (bodyCache) {
    ctx.drawImage(bodyCache.canvas, 0, 0);
  }
  // 3) 무기 · 손 포즈 레이어 (평상시 정적 / 공격 시 독립 회전+이동+궤적+히트스톱!)
  if (!poseImg) return;

  const anim = entry.swingAnim;
  if (!anim) {
    drawFlippedImage(ctx, poseImg, w, h, flipX);
    return;
  }

  const p = anim.profile;
  const elapsed = Math.max(0, nowMs - anim.startMs);
  const hitstopMs = p.hitstopMs || 0;
  const strikeTime = p.durationMs * p.strikeEnd;
  const totalWithStop = p.durationMs + hitstopMs;

  let deg = 0;
  let tx = 0;
  let ty = 0;
  let phase = "windup";
  let prog = 0;

  if (elapsed >= totalWithStop) {
    entry.swingAnim = null;
    drawFlippedImage(ctx, poseImg, w, h, flipX);
    return;
  }

  let effElapsed = elapsed;
  if (hitstopMs > 0 && elapsed >= strikeTime && elapsed < strikeTime + hitstopMs) {
    // 50ms 히트스톱 — 타격 정점 프레임에 고정!
    phase = "hitstop";
    prog = 1;
    deg = p.strikeDeg;
    tx = p.strikeTx;
    ty = p.strikeTy;
  } else {
    if (hitstopMs > 0 && elapsed >= strikeTime + hitstopMs) {
      effElapsed = elapsed - hitstopMs;
    }
    const u = Math.min(1, effElapsed / Math.max(1, p.durationMs));
    if (u < p.windupEnd) {
      phase = "windup";
      prog = easeInOutQuad(u / p.windupEnd);
      deg = p.windDeg * prog;
      tx = p.windTx * prog;
      ty = p.windTy * prog;
      if (p.style === "cast") {
        // 시전 진동
        tx += Math.sin(elapsed * 0.09) * 3.5;
      }
    } else if (u < p.strikeEnd) {
      phase = "strike";
      const k = easeOutBack((u - p.windupEnd) / Math.max(0.01, p.strikeEnd - p.windupEnd));
      prog = Math.max(0, Math.min(1, (u - p.windupEnd) / Math.max(0.01, p.strikeEnd - p.windupEnd)));
      deg = p.windDeg + (p.strikeDeg - p.windDeg) * k;
      tx = p.windTx + (p.strikeTx - p.windTx) * k;
      ty = p.windTy + (p.strikeTy - p.windTy) * k;
    } else {
      phase = "recover";
      prog = easeOutCubic((u - p.strikeEnd) / Math.max(0.01, 1 - p.strikeEnd));
      deg = p.strikeDeg * (1 - prog);
      tx = p.strikeTx * (1 - prog);
      ty = p.strikeTy * (1 - prog);
    }
  }

  const scaleToCanvas = w / 384;
  const px = w * 0.45;
  const py = h * 0.43;

  ctx.save();
  if (flipX) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  // 스윙 궤적은 무기 바로 뒤에 그려 입체감 강조
  drawWeaponSwingTrail(ctx, w, h, p, phase, prog, px, py);

  ctx.translate(px + tx * scaleToCanvas, py + ty * scaleToCanvas);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.translate(-px, -py);
  ctx.drawImage(poseImg, 0, 0, w, h);
  ctx.restore();
}

function tickSwingRaf(nowMs) {
  let anyActive = false;
  for (const [canvas, entry] of mountedEntries.entries()) {
    if (!canvas.isConnected) {
      mountedEntries.delete(canvas);
      continue;
    }
    if (entry.swingAnim) {
      drawEntryFrameSync(entry, nowMs);
      if (entry.swingAnim) anyActive = true;
    }
  }
  if (anyActive) {
    swingRafId = requestAnimationFrame(tickSwingRaf);
  } else {
    swingRafId = null;
  }
}

function ensureSwingRafRunning() {
  if (swingRafId !== null) return;
  swingRafId = requestAnimationFrame(tickSwingRaf);
}

/**
 * 전투 중 플레이어 카드 사용 시 무기 레이어 독립 스윙 모션 재생 (v1.08)
 */
export function triggerPlayerWeaponMotion(rootEl, { fx = null } = {}) {
  if (!rootEl) return null;
  const canvas = rootEl.querySelector(".stage-unit.player-unit canvas[data-modular-eq]");
  if (!canvas) return null;
  const entry = mountedEntries.get(canvas);
  if (!entry) return null;

  const profile = resolveWeaponMotionProfile(entry.eq, fx);
  const startNow = () => {
    if (!entry.canvas.isConnected) return;
    entry.swingAnim = {
      profile,
      startMs: performance.now()
    };
    drawEntryFrameSync(entry, entry.swingAnim.startMs);
    ensureSwingRafRunning();
  };

  if (entry.bodyCache && entry.poseImg) {
    startNow();
  } else {
    ensureBodyAndPoseCached(entry).then(startNow);
  }
  return profile;
}

export function stopPlayerWeaponMotions() {
  if (swingRafId !== null) {
    cancelAnimationFrame(swingRafId);
    swingRafId = null;
  }
  for (const entry of mountedEntries.values()) {
    if (entry.swingAnim) {
      entry.swingAnim = null;
      if (entry.canvas.isConnected) {
        drawEntryFrameSync(entry, performance.now());
      }
    }
  }
}

async function renderEntry(entry, frameIdx) {
  if (entry.drawing || !entry.canvas.isConnected) return;
  entry.drawing = true;
  try {
    await ensureAllLayersReadyParallel(entry, frameIdx);
    if (!entry.canvas.isConnected) return;
    if (!entry.swingAnim) {
      drawEntryFrameSync(entry, performance.now());
    }
    const hostEl = entry.canvas.closest(".modular-char-host");
    if (hostEl) {
      hostEl.classList.remove("is-loading");
      hostEl.classList.add("is-loaded");
    }
    entry.hasDrawnOnce = true;
    entry.lastFrameIdx = frameIdx;
  } finally {
    entry.drawing = false;
  }
}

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
        poseImg: null,
        poseKey: "",
        cachedCapeImg: null,
        swingAnim: null,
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
      entry.swingAnim = null;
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
