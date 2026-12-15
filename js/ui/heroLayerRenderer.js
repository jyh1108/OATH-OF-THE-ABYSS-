/**
 * 장비 착용에 따라 외형이 바뀌는 전투 캐릭터 다중 레이어 PNG 렌더러 (v0.30)
 *
 * [레이어 순서 (뒤 → 앞, z-index 1 → 12)]
 *  1. cloak        (./assets/layers/{classId}/cloak.png 또는 cloak_<색>.png — 몸 뒤 망토)
 *  2. back_weapon  (./assets/layers/{classId}/back_weapon_<archetype>.png — 비활성 주무기)
 *  3. back_offhand (./assets/layers/{classId}/back_offhand_<archetype>.png 또는 back_weapon_<archetype>.png — 비활성 보조무기)
 *  4. base         (./assets/layers/{classId}/base.png — 항상 표시, 등급 필터 없음)
 *  5. legs         (./assets/layers/{classId}/legs.png 또는 legs_<재질>.png)
 *  6. feet         (./assets/layers/{classId}/feet.png 또는 feet_<재질>.png)
 *  7. chest        (./assets/layers/{classId}/chest.png 또는 chest_<재질>.png)
 *  8. cloak_front  (./assets/layers/{classId}/cloak_front.png 또는 cloak_front_<색>.png — 어깨 드레이프, 반드시 chest 앞)
 *  9. hands        (./assets/layers/{classId}/hands.png 또는 hands_<재질>.png)
 * 10. head         (./assets/layers/{classId}/head.png 또는 head_<재질>.png)
 * 11. offhand      (./assets/layers/{classId}/offhand_<archetype>.png — 양손무기 착용 시 숨김)
 * 12. weapon       (./assets/layers/{classId}/weapon_<archetype>.png — 활성 무기)
 *
 * - 반지(ring/ring2), 목걸이(neck)는 외형 레이어 없이 아이콘만 사용합니다.
 * - 필수 레이어 PNG가 실제로 없을 때만 ./assets/heroes/{classId}.png 한 장으로 통째 폴백합니다.
 */
import { normalizeRarity } from "../engine/rarity.js";
import { getWeaponSetKeys } from "../engine/equipmentStats.js";
import { getEquippedSlotInstance } from "../state.js";

// URL별 로드 성공/실패 캐시 ("ok" | "fail")
const layerUrlStatus = new Map();

// 기존 판금(기본) visualArchetype -> 레이어 파일명 매핑
const ARMOR_LAYER_FILE_MAP = {
  chest_armor:     "chest.png",
  head_helmet:     "head.png",
  hands_gauntlets: "hands.png",
  legs_greaves:    "legs.png",
  feet_boots:      "feet.png",
  // 천 / 가죽 / 사슬 15종 (visualArchetype 그대로)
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

function escapeAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function resolveArmorLayerFile(slotKey, eq) {
  const arch = eq && eq.visualArchetype;
  if (arch && ARMOR_LAYER_FILE_MAP[arch]) {
    return ARMOR_LAYER_FILE_MAP[arch];
  }
  return `${slotKey}.png`;
}

function resolveCloakLayerFiles(eq) {
  const arch = (eq && eq.visualArchetype) || "cloak";
  if (arch === "cloak") {
    return { back: "cloak.png", front: "cloak_front.png" };
  }
  if (arch.startsWith("cloak_")) {
    const color = arch.slice("cloak_".length);
    return { back: `cloak_${color}.png`, front: `cloak_front_${color}.png` };
  }
  return { back: "cloak.png", front: "cloak_front.png" };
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
  // shield_light, magic_crystal_ball 등 별도 등 뒤 PNG가 없는 보조장비는
  // 파일이 추후 추가되면 자동 표시되고, 없을 때는 전체 폴백을 일으키지 않고 해당 레이어만 생략
  return {
    src: `${baseDir}/back_offhand_${arch}.png`,
    optional: true
  };
}

export function buildHeroLayerPlan({ classId, profile, data }) {
  const safeClass = classId || (profile && profile.classId) || "iron_mercenary";
  if (!profile || !profile.equipped || !data || !data.itemMap) {
    return { canLayer: false, layers: [] };
  }

  const baseDir = `./assets/layers/${safeClass}`;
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

  // 장착 중인 활성 무기/보조무기나 비활성 주무기에 visualArchetype이 없으면 통째 폴백
  if (activeWeapon && !activeWeapon.visualArchetype) return { canLayer: false, layers: [] };
  if (activeOffhand && !activeOffhand.visualArchetype) return { canLayer: false, layers: [] };
  if (backWeapon && !backWeapon.visualArchetype) return { canLayer: false, layers: [] };

  const layers = [];
  const cloakFiles = cloakEq ? resolveCloakLayerFiles(cloakEq) : null;
  const cloakGrade = cloakEq ? normalizeRarity(cloakEq.rarity) : null;

  // 1. 망토 몸 뒤 실루엣 (cloak 계열 — 제일 뒤, base보다 뒤)
  if (cloakFiles) {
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

  // 4. 기본 몸통 (base — 항상 표시, 등급 필터 없음)
  layers.push({
    key: "base",
    z: 4,
    src: `${baseDir}/base.png`,
    grade: null,
    optional: false
  });

  // 5. 바지 (legs 계열)
  if (legsEq) {
    layers.push({
      key: "legs",
      z: 5,
      src: `${baseDir}/${resolveArmorLayerFile("legs", legsEq)}`,
      grade: normalizeRarity(legsEq.rarity),
      optional: false
    });
  }

  // 6. 신발 (feet 계열)
  if (feetEq) {
    layers.push({
      key: "feet",
      z: 6,
      src: `${baseDir}/${resolveArmorLayerFile("feet", feetEq)}`,
      grade: normalizeRarity(feetEq.rarity),
      optional: false
    });
  }

  // 7. 갑옷 (chest 계열)
  if (chestEq) {
    layers.push({
      key: "chest",
      z: 7,
      src: `${baseDir}/${resolveArmorLayerFile("chest", chestEq)}`,
      grade: normalizeRarity(chestEq.rarity),
      optional: false
    });
  }

  // 8. 망토 어깨 드레이프 (cloak_front 계열 — 반드시 chest 앞, hands/head 뒤)
  if (cloakFiles) {
    layers.push({
      key: "cloak_front",
      z: 8,
      src: `${baseDir}/${cloakFiles.front}`,
      grade: cloakGrade,
      optional: false
    });
  }

  // 9. 장갑 (hands 계열)
  if (handsEq) {
    layers.push({
      key: "hands",
      z: 9,
      src: `${baseDir}/${resolveArmorLayerFile("hands", handsEq)}`,
      grade: normalizeRarity(handsEq.rarity),
      optional: false
    });
  }

  // 10. 머리 (head 계열)
  if (headEq) {
    layers.push({
      key: "head",
      z: 10,
      src: `${baseDir}/${resolveArmorLayerFile("head", headEq)}`,
      grade: normalizeRarity(headEq.rarity),
      optional: false
    });
  }

  // 11. 활성 방패/보조장비 (offhand_* — 양손무기 시 숨김)
  if (activeOffhand && activeOffhand.visualArchetype) {
    layers.push({
      key: "offhand",
      z: 11,
      src: `${baseDir}/offhand_${activeOffhand.visualArchetype}.png`,
      grade: normalizeRarity(activeOffhand.rarity),
      optional: false
    });
  }

  // 12. 활성 무기 (weapon_*)
  if (activeWeapon && activeWeapon.visualArchetype) {
    layers.push({
      key: "weapon",
      z: 12,
      src: `${baseDir}/weapon_${activeWeapon.visualArchetype}.png`,
      grade: normalizeRarity(activeWeapon.rarity),
      optional: false
    });
  }

  // 필수 레이어 중 이미 실패로 캐시된 것이 하나라도 있으면 바로 통째 폴백
  if (layers.some((l) => !l.optional && layerUrlStatus.get(l.src) === "fail")) {
    return { canLayer: false, layers: [] };
  }

  const allCachedOk = layers.every((l) => layerUrlStatus.get(l.src) === "ok");
  return { canLayer: true, allCachedOk, layers };
}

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

  const layersHtml = plan.layers
    .map((layer) => {
      const gradeCls = layer.grade ? `item-grade-${layer.grade}` : "";
      const optAttr = layer.optional ? ' data-layer-optional="1"' : "";
      return `<img
        class="hero-layer-img layer-${layer.key} ${gradeCls}"
        style="z-index:${layer.z};"
        src="${escapeAttr(layer.src)}"
        data-layer-src="${escapeAttr(layer.src)}"${optAttr}
        alt=""
        draggable="false"
      />`;
    })
    .join("");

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
      if (img.dataset.layerOptional === "1") {
        // 선택적 등 뒤 보조장비 레이어 부재 시 해당 img만 제거하고 레이어 합성 유지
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
