/**
 * 6직업 × 남/여 전용 base + 장비 착용 연동 다중 레이어 PNG 렌더러 (v0.32)
 *
 * [레이어 순서 (뒤 → 앞)]
 *  1. cloak        (./assets/layers/{folder}/cloak.png 또는 cloak_<색>.png — 뒤 한 장)
 *  2. back_weapon  (./assets/layers/{folder}/back_weapon_<archetype>.png — 등 뒤 비활성 주무기)
 *  3. back_offhand (./assets/layers/{folder}/back_offhand_<archetype>.png 또는 back_weapon_<archetype>.png)
 *  4. base         (./assets/layers/classes/{classId}_{gender}.png — 6직업×남/여 전용 base, 등급 필터 없음)
 *  5. legs         (./assets/layers/{folder}/legs.png 또는 legs_<재질>.png)
 *  6. feet         (./assets/layers/{folder}/feet.png 또는 feet_<재질>.png)
 *  7. chest        (./assets/layers/{folder}/chest.png 또는 chest_<재질>.png)
 *  (iron_mercenary 레거시 전용: 8. cloak_front)
 *  9. hands        (./assets/layers/{folder}/hands.png 또는 hands_<재질>.png)
 * 10. head         (./assets/layers/{folder}/head.png 또는 head_<재질>.png)
 * 11. offhand      (./assets/layers/{folder}/offhand_<archetype>.png — 양손무기 시 숨김)
 * 12. weapon       (./assets/layers/{folder}/weapon_<archetype>.png — 활성 주무기)
 *
 * - 모든 레이어 PNG는 1024x1024, 발바닥 y=960 정렬이며 코드에서 위치를 따로 바꾸지 않습니다.
 * - 빈 슬롯은 그 레이어만 안 그려 선택한 직업·성별의 base가 그대로 보이게 합니다.
 * - 필수 레이어 파일이 실제로 없을 때만 기존 폴백 이미지 한 장으로 통째 폴백합니다.
 */
import { normalizeRarity } from "../engine/rarity.js";
import { getWeaponSetKeys } from "../engine/equipmentStats.js";
import { getEquippedSlotInstance } from "../state.js";

// URL별 로드 성공/실패 캐시 ("ok" | "fail")
const layerUrlStatus = new Map();

// 6직업 × 남/여 전용 base PNG 보유 직업 ID 목록 (assets/layers/classes/{classId}_{gender}.png)
const CLASS_BASE_IDS = new Set([
  "iron_mercenary",
  "shadow_raider",
  "sanctum_inquisitor",
  "abyss_runecaster",
  "abyss_hunter",
  "blood_oathbound"
]);

// 판금(기본) + 천/가죽/사슬 visualArchetype -> 레이어 파일명 매핑
const ARMOR_LAYER_FILE_MAP = {
  chest_armor:     "chest.png",
  head_helmet:     "head.png",
  hands_gauntlets: "hands.png",
  legs_greaves:    "legs.png",
  feet_boots:      "feet.png",
  chest_cloth:     "chest_cloth.png",
  chest_leather:   "chest_leather.png",
  chest_chain:     "chest_chain.png",
  head_cloth:      "head_cloth.png",
  head_leather:    "head_leather.png",
  head_chain:      "head_chain.png",
  hands_cloth:     "hands_cloth.png",
  hands_leather:   "hands_leather.png",
  hands_chain:     "hands_chain.png",
  legs_cloth:      "legs_cloth.png",
  legs_leather:    "legs_leather.png",
  legs_chain:      "legs_chain.png",
  feet_cloth:      "feet_cloth.png",
  feet_leather:    "feet_leather.png",
  feet_chain:      "feet_chain.png"
};

// 보조무기 중 등 뒤 레이어가 back_weapon_<archetype>.png로 제공되는 무기군
const BACK_WEAPON_PREFIX_OFFHANDS = new Set(["dagger_stiletto", "sword_short"]);
// 보조무기 중 등 뒤 레이어가 back_offhand_<archetype>.png로 제공되는 방패군
const BACK_OFFHAND_REQUIRED_ARCHETYPES = new Set(["shield_heater"]);

// 앞 드레이프(cloak_front*.png)를 사용하는 레거시 레이어 폴더
const FOLDERS_WITH_CLOAK_FRONT = new Set(["iron_mercenary"]);

function escapeAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * 장비 레이어 폴더 결정 (성별 기준 anime_male / anime_female, 레거시 iron_mercenary 유지)
 */
export function resolveLayerFolder({ classId, profile } = {}) {
  if (profile && profile.layerSet === "iron_mercenary") {
    return "iron_mercenary";
  }
  if (profile && profile.gender === "female") {
    return "anime_female";
  }
  if (profile && profile.gender === "male") {
    return "anime_male";
  }
  if (profile) {
    return "anime_male";
  }
  return classId || "anime_male";
}

/**
 * 직업 × 성별 전용 base PNG 경로 결정
 * - anime_male / anime_female 장비 레이어와 1024x1024, y=960 공통 정렬
 * - 6직업 전용 base(./assets/layers/classes/{classId}_{gender}.png) 우선 사용
 * - 전용 base가 없는 미래 직업이나 로드 실패 시 해당 성별 기본 base(./assets/layers/{folder}/base.png)로 폴백
 */
export function resolveBaseLayerSrc({ classId, profile, folder }) {
  const genericBase = `./assets/layers/${folder}/base.png`;
  if (folder === "iron_mercenary") {
    return { src: genericBase, fallbackSrc: null };
  }
  const safeClass = classId || (profile && profile.classId) || "iron_mercenary";
  const gender = (profile && profile.gender === "female") || folder === "anime_female" ? "female" : "male";
  if (CLASS_BASE_IDS.has(safeClass)) {
    const classBase = `./assets/layers/classes/${safeClass}_${gender}.png`;
    if (layerUrlStatus.get(classBase) !== "fail") {
      return { src: classBase, fallbackSrc: genericBase };
    }
  }
  return { src: genericBase, fallbackSrc: null };
}

function resolveArmorLayerFile(slotKey, eq) {
  const arch = eq && eq.visualArchetype;
  if (arch && ARMOR_LAYER_FILE_MAP[arch]) {
    return ARMOR_LAYER_FILE_MAP[arch];
  }
  return `${slotKey}.png`;
}

function resolveCloakLayerFiles(eq, hasCloakFront = false) {
  const arch = (eq && eq.visualArchetype) || "cloak";
  if (arch === "cloak") {
    return {
      back: "cloak.png",
      front: hasCloakFront ? "cloak_front.png" : null
    };
  }
  if (arch.startsWith("cloak_")) {
    const color = arch.slice("cloak_".length);
    return {
      back: `cloak_${color}.png`,
      front: hasCloakFront ? `cloak_front_${color}.png` : null
    };
  }
  return {
    back: "cloak.png",
    front: hasCloakFront ? "cloak_front.png" : null
  };
}

function resolveBackOffhandLayer(baseDir, offhandEq) {
  if (!offhandEq || !offhandEq.visualArchetype) return null;
  const arch = offhandEq.visualArchetype;
  if (BACK_WEAPON_PREFIX_OFFHANDS.has(arch)) {
    return {
      src: `${baseDir}/back_weapon_${arch}.png`,
      optional: false
    };
  }
  if (BACK_OFFHAND_REQUIRED_ARCHETYPES.has(arch)) {
    return {
      src: `${baseDir}/back_offhand_${arch}.png`,
      optional: false
    };
  }
  return {
    src: `${baseDir}/back_offhand_${arch}.png`,
    optional: true
  };
}

export function buildHeroLayerPlan({ classId, profile, data }) {
  if (!profile || !profile.equipped || !data || !data.itemMap) {
    return { canLayer: false, layers: [] };
  }

  const folder = resolveLayerFolder({ classId, profile });
  const hasCloakFront = FOLDERS_WITH_CLOAK_FRONT.has(folder);
  const baseDir = `./assets/layers/${folder}`;
  const baseInfo = resolveBaseLayerSrc({ classId, profile, folder });

  const activeSet = profile.activeWeaponSet === 2 ? 2 : 1;
  const inactiveSet = activeSet === 1 ? 2 : 1;
  const activeKeys = getWeaponSetKeys(activeSet);
  const inactiveKeys = getWeaponSetKeys(inactiveSet);

  const cloakEq = getEquippedSlotInstance(profile, "cloak", data);
  const legsEq = getEquippedSlotInstance(profile, "legs", data);
  const feetEq = getEquippedSlotInstance(profile, "feet", data);
  const chestEq = getEquippedSlotInstance(profile, "chest", data);
  const handsEq = getEquippedSlotInstance(profile, "hands", data);
  const headEq = getEquippedSlotInstance(profile, "head", data);

  const activeWeapon = getEquippedSlotInstance(profile, activeKeys.mainKey, data);
  const isActiveTwoHanded = Boolean(activeWeapon && activeWeapon.twoHanded);
  // 양손무기를 들면 방패/보조장비 레이어는 숨김
  const activeOffhand = isActiveTwoHanded
    ? null
    : getEquippedSlotInstance(profile, activeKeys.offKey, data);

  const backWeapon = getEquippedSlotInstance(profile, inactiveKeys.mainKey, data);
  const isBackTwoHanded = Boolean(backWeapon && backWeapon.twoHanded);
  const backOffhand = isBackTwoHanded
    ? null
    : getEquippedSlotInstance(profile, inactiveKeys.offKey, data);

  const layers = [];
  const cloakFiles = cloakEq ? resolveCloakLayerFiles(cloakEq, hasCloakFront) : null;
  const cloakGrade = cloakEq ? normalizeRarity(cloakEq.rarity) : null;

  // 1. 망토 (cloak — 뒤 한 장, 제일 뒤)
  if (cloakFiles && cloakFiles.back) {
    layers.push({
      key: "cloak",
      z: 1,
      src: `${baseDir}/${cloakFiles.back}`,
      grade: cloakGrade,
      optional: false
    });
  }

  // 2. 등 뒤 비활성 주무기 (back_weapon_*)
  if (backWeapon && backWeapon.visualArchetype) {
    layers.push({
      key: "back_weapon",
      z: 2,
      src: `${baseDir}/back_weapon_${backWeapon.visualArchetype}.png`,
      grade: normalizeRarity(backWeapon.rarity),
      optional: false
    });
  }

  // 3. 등 뒤 비활성 보조무기/방패 (back_offhand_* / back_weapon_*)
  if (backOffhand && backOffhand.visualArchetype) {
    const backOffInfo = resolveBackOffhandLayer(baseDir, backOffhand);
    if (backOffInfo && !(backOffInfo.optional && layerUrlStatus.get(backOffInfo.src) === "fail")) {
      layers.push({
        key: "back_offhand",
        z: 3,
        src: backOffInfo.src,
        grade: normalizeRarity(backOffhand.rarity),
        optional: backOffInfo.optional
      });
    }
  }

  // 4. 직업 × 성별 전용 기본 캐릭터 (base — 항상 표시, 갑옷을 기본으로 입히지 않음, 등급 필터 없음)
  layers.push({
    key: "base",
    z: 4,
    src: baseInfo.src,
    fallbackSrc: baseInfo.fallbackSrc,
    grade: null,
    optional: false
  });

  // 5. 바지 (legs)
  if (legsEq) {
    layers.push({
      key: "legs",
      z: 5,
      src: `${baseDir}/${resolveArmorLayerFile("legs", legsEq)}`,
      grade: normalizeRarity(legsEq.rarity),
      optional: false
    });
  }

  // 6. 신발 (feet)
  if (feetEq) {
    layers.push({
      key: "feet",
      z: 6,
      src: `${baseDir}/${resolveArmorLayerFile("feet", feetEq)}`,
      grade: normalizeRarity(feetEq.rarity),
      optional: false
    });
  }

  // 7. 갑옷 (chest — 빈 슬롯이면 안 그림)
  if (chestEq) {
    layers.push({
      key: "chest",
      z: 7,
      src: `${baseDir}/${resolveArmorLayerFile("chest", chestEq)}`,
      grade: normalizeRarity(chestEq.rarity),
      optional: false
    });
  }

  // 8. (iron_mercenary 레거시 전용) 망토 어깨 드레이프
  if (cloakFiles && cloakFiles.front) {
    layers.push({
      key: "cloak_front",
      z: 8,
      src: `${baseDir}/${cloakFiles.front}`,
      grade: cloakGrade,
      optional: false
    });
  }

  // 9. 장갑 (hands)
  if (handsEq) {
    layers.push({
      key: "hands",
      z: 9,
      src: `${baseDir}/${resolveArmorLayerFile("hands", handsEq)}`,
      grade: normalizeRarity(handsEq.rarity),
      optional: false
    });
  }

  // 10. 머리 (head)
  if (headEq) {
    layers.push({
      key: "head",
      z: 10,
      src: `${baseDir}/${resolveArmorLayerFile("head", headEq)}`,
      grade: normalizeRarity(headEq.rarity),
      optional: false
    });
  }

  // 11. 활성 보조무기/방패 (offhand_* — 양손무기 시 숨김)
  if (activeOffhand && activeOffhand.visualArchetype) {
    layers.push({
      key: "offhand",
      z: 11,
      src: `${baseDir}/offhand_${activeOffhand.visualArchetype}.png`,
      grade: normalizeRarity(activeOffhand.rarity),
      optional: false
    });
  }

  // 12. 활성 주무기 (weapon_*)
  if (activeWeapon && activeWeapon.visualArchetype) {
    layers.push({
      key: "weapon",
      z: 12,
      src: `${baseDir}/weapon_${activeWeapon.visualArchetype}.png`,
      grade: normalizeRarity(activeWeapon.rarity),
      optional: false
    });
  }

  // 필수 레이어 중 이미 실패로 캐시된 것이 하나라도 있으면 통째 폴백
  if (layers.some((l) => !l.optional && !l.fallbackSrc && layerUrlStatus.get(l.src) === "fail")) {
    return { canLayer: false, layers: [] };
  }

  const allCachedOk = layers.every((l) => layerUrlStatus.get(l.src) === "ok");
  return { canLayer: true, allCachedOk, folder, layers };
}

function buildLayersHtml(layers) {
  return layers
    .map((layer) => {
      const gradeCls = layer.grade ? `item-grade-${layer.grade}` : "";
      const optAttr = layer.optional ? ' data-layer-optional="1"' : "";
      const fbAttr = layer.fallbackSrc
        ? ` data-layer-fallback="${escapeAttr(layer.fallbackSrc)}"`
        : "";
      return `<img
        class="hero-layer-img layer-${layer.key} ${gradeCls}"
        style="z-index:${layer.z};"
        src="${escapeAttr(layer.src)}"
        data-layer-src="${escapeAttr(layer.src)}"${optAttr}${fbAttr}
        alt=""
        draggable="false"
      />`;
    })
    .join("");
}

/**
 * 전투 화면용 레이어 스택 + 한 장 폴백 HTML 생성
 */
export function renderLayeredHeroMarkup({ classId, profile, data, fallbackSrc, fallbackAlt, svgFallbackHtml }) {
  const plan = buildHeroLayerPlan({ classId, profile, data });

  if (!plan.canLayer) {
    return `
      <img
        class="combat-sprite-img sprite-idle-breathe"
        src="${escapeAttr(fallbackSrc)}"
        alt="${escapeAttr(fallbackAlt)}"
        draggable="false"
        onerror="this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');"
      />
      <div class="sprite-svg-fallback hidden" aria-hidden="true">
        ${svgFallbackHtml}
      </div>
    `;
  }

  const layersHtml = buildLayersHtml(plan.layers);
  const readyNow = plan.allCachedOk;

  return `
    <div
      class="hero-layer-stack sprite-idle-breathe ${readyNow ? "is-ready" : "is-pending"}"
      data-hero-layer-stack="1"
      aria-label="${escapeAttr(fallbackAlt)}"
    >
      ${layersHtml}
    </div>
    <img
      class="combat-sprite-img sprite-idle-breathe hero-whole-fallback ${readyNow ? "hidden" : ""}"
      src="${escapeAttr(fallbackSrc)}"
      alt="${escapeAttr(fallbackAlt)}"
      draggable="false"
      onerror="this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');"
    />
    <div class="sprite-svg-fallback hidden" aria-hidden="true">
      ${svgFallbackHtml}
    </div>
  `;
}

/**
 * 캐릭터 선택 / 로비 무대용 실시간 레이어 미리보기 HTML 생성
 */
export function renderHeroPreviewLayers({ classId, profile, data, alt = "캐릭터", fallbackHtml = "" }) {
  const plan = buildHeroLayerPlan({ classId, profile, data });
  if (!plan.canLayer) {
    return fallbackHtml;
  }

  const layersHtml = buildLayersHtml(plan.layers);
  const readyNow = plan.allCachedOk;

  return `
    <div
      class="hero-preview-layer-stack sprite-idle-breathe ${readyNow ? "is-ready" : "is-pending"}"
      data-hero-layer-stack="1"
      aria-label="${escapeAttr(alt)}"
    >
      ${layersHtml}
    </div>
    <div class="hero-whole-fallback hero-preview-fallback ${readyNow ? "hidden" : ""}">
      ${fallbackHtml}
    </div>
  `;
}

export function bindHeroLayerLoaders(root) {
  if (!root) return;
  const stacks = root.querySelectorAll("[data-hero-layer-stack]");
  stacks.forEach((stackEl) => {
    const imgs = Array.from(stackEl.querySelectorAll("img[data-layer-src]"));
    const fallbackEl = stackEl.nextElementSibling;
    if (imgs.length === 0) return;

    let failed = false;
    let settledCount = 0;

    const triggerWholeFallback = () => {
      if (failed) return;
      failed = true;
      stackEl.remove();
      if (fallbackEl && fallbackEl.classList.contains("hero-whole-fallback")) {
        fallbackEl.classList.remove("hidden");
      }
    };

    const markAllReady = () => {
      if (failed) return;
      stackEl.classList.remove("is-pending");
      stackEl.classList.add("is-ready");
      if (fallbackEl && fallbackEl.classList.contains("hero-whole-fallback")) {
        fallbackEl.classList.add("hidden");
      }
    };

    const onOneLoaded = (img) => {
      layerUrlStatus.set(img.dataset.layerSrc, "ok");
      settledCount += 1;
      if (settledCount >= imgs.length) markAllReady();
    };

    const onOneError = (img) => {
      layerUrlStatus.set(img.dataset.layerSrc, "fail");
      const fallbackSrc = img.dataset.layerFallback;
      if (fallbackSrc && img.dataset.layerSrc !== fallbackSrc) {
        img.dataset.layerSrc = fallbackSrc;
        delete img.dataset.layerFallback;
        img.addEventListener("load", () => onOneLoaded(img), { once: true });
        img.addEventListener("error", () => onOneError(img), { once: true });
        img.src = fallbackSrc;
        return;
      }
      if (img.dataset.layerOptional === "1") {
        img.remove();
        settledCount += 1;
        if (settledCount >= imgs.length) markAllReady();
        return;
      }
      triggerWholeFallback();
    };

    imgs.forEach((img) => {
      if (img.complete) {
        if (img.naturalWidth > 0) onOneLoaded(img);
        else onOneError(img);
      } else {
        img.addEventListener("load", () => onOneLoaded(img), { once: true });
        img.addEventListener("error", () => onOneError(img), { once: true });
      }
    });
  });
}
