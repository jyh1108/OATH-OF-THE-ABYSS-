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
 * ModularCharacterRenderer용 <canvas width="768" height="1024"> 마크업 생성
 */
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

  return `
    <div class="modular-char-host" data-modular-host="1">
      <canvas
        class="${escapeAttr(className)}"
        width="768"
        height="1024"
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
// 싱글턴 RAF 루프 매니저 (180ms cape_anim 4프레임 루프 · 오프스크린 더블버퍼 무깜빡임)
// ==========================================================
const mountedEntries = new Map();
let rafId = null;

function createScratchBuffer() {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 1024;
  return { canvas: c, ctx: c.getContext("2d") };
}

async function renderEntry(entry, timeMs) {
  if (entry.drawing) return;
  entry.drawing = true;
  try {
    const { ctx, scratch, eq, flipX, flutter, canvas } = entry;
    scratch.ctx.clearRect(0, 0, 768, 1024);
    await modularRenderer.draw(scratch.ctx, eq, {
      x: 384,
      y: 970,
      width: 768,
      height: 1024,
      alignToPivot: true,
      flipX,
      flutter,
      timeMs
    });

    if (!canvas.isConnected) return;
    ctx.clearRect(0, 0, 768, 1024);
    ctx.drawImage(scratch.canvas, 0, 0);
    entry.hasDrawnOnce = true;

    if (flutter && eq.cape && eq.cape !== "none" && entry.preloadedCape !== eq.cape) {
      entry.preloadedCape = eq.cape;
      for (let f = 0; f < modularRenderer.capeFrames; f++) {
        modularRenderer.loadImage(`parts/cape_anim/cape_${eq.cape}_f${f}.png`);
      }
    }
  } finally {
    entry.drawing = false;
  }
}

function tickModularLoop(now) {
  let hasAnimated = false;
  for (const [canvas, entry] of mountedEntries.entries()) {
    if (!canvas.isConnected) {
      mountedEntries.delete(canvas);
      continue;
    }
    const isCapeAnimated = entry.flutter && entry.eq.cape && entry.eq.cape !== "none";
    if (!isCapeAnimated) {
      if (!entry.hasDrawnOnce) {
        renderEntry(entry, now);
      }
      continue;
    }

    hasAnimated = true;
    const frameIdx = Math.floor(now / modularRenderer.capeFrameMs) % modularRenderer.capeFrames;
    if (!entry.hasDrawnOnce || frameIdx !== entry.lastFrameIdx) {
      entry.lastFrameIdx = frameIdx;
      renderEntry(entry, now);
    }
  }

  if (mountedEntries.size > 0 && hasAnimated) {
    rafId = requestAnimationFrame(tickModularLoop);
  } else {
    rafId = null;
  }
}

function ensureModularLoopRunning() {
  if (rafId !== null) return;
  rafId = requestAnimationFrame(tickModularLoop);
}

export function mountModularCanvases(root) {
  if (!root) return;
  for (const canvas of mountedEntries.keys()) {
    if (!canvas.isConnected) mountedEntries.delete(canvas);
  }

  const canvases = root.querySelectorAll("canvas[data-modular-eq]");
  if (canvases.length === 0) return;

  const now = performance.now();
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

    let entry = mountedEntries.get(canvas);
    if (!entry) {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      entry = {
        canvas,
        ctx,
        scratch: createScratchBuffer(),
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
      renderEntry(entry, now);
    } else if (entry.eqKey !== eqKey) {
      entry.eq = eq;
      entry.eqKey = eqKey;
      entry.flipX = flipX;
      entry.flutter = flutter;
      entry.lastFrameIdx = -1;
      entry.hasDrawnOnce = false;
      renderEntry(entry, now);
    }

    if (flutter && eq.cape && eq.cape !== "none") {
      needsLoop = true;
    }
  });

  if (needsLoop) {
    ensureModularLoopRunning();
  }
}
