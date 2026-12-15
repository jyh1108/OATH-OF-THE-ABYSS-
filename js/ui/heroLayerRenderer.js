/**
 * 장비 착용에 따라 외형이 바뀌는 전투 캐릭터 10-레이어 PNG 렌더러
 *
 * [레이어 순서 (뒤 → 앞, z-index 1 → 10)]
 *  1. cloak        (./assets/layers/{classId}/cloak.png)
 *  2. back_weapon  (./assets/layers/{classId}/back_weapon_{archetype}.png — 비활성 무기 세트)
 *  3. base         (./assets/layers/{classId}/base.png — 항상 표시, 등급 필터 없음)
 *  4. legs         (./assets/layers/{classId}/legs.png)
 *  5. feet         (./assets/layers/{classId}/feet.png)
 *  6. chest        (./assets/layers/{classId}/chest.png)
 *  7. hands        (./assets/layers/{classId}/hands.png)
 *  8. head         (./assets/layers/{classId}/head.png)
 *  9. offhand      (./assets/layers/{classId}/offhand_{archetype}.png — 양손무기 시 숨김)
 * 10. weapon       (./assets/layers/{classId}/weapon_{archetype}.png — 활성 무기)
 *
 * [폴백 규칙]
 * - 모든 레이어 PNG는 1024x1024 동일 캔버스·포즈·발바닥 기준선(y=960)을 사용하며
 *   코드에서 레이어별 위치 보정을 하지 않습니다.
 * - 필요한 레이어 PNG 중 하나라도 없으면 부분적으로 섞지 않고
 *   기존 ./assets/heroes/{classId}.png 한 장으로 통째로 폴백합니다.
 * - 나머지 직업도 assets/layers/{classId}/ PNG가 추가되는 대로 자동 적용됩니다.
 */
import { normalizeRarity } from "../engine/rarity.js";
import { getWeaponSetKeys } from "../engine/equipmentStats.js";
import { getEquippedSlotInstance } from "../state.js";

const layerUrlStatus = new Map();

function escapeAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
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
  const isTwoHanded = Boolean(activeWeapon && activeWeapon.twoHanded);
  const activeOffhand = isTwoHanded
    ? null
    : getEquippedSlotInstance(profile, activeKeys.offKey, data);

  const backWeapon = getEquippedSlotInstance(profile, inactiveKeys.mainKey, data);

  if (activeWeapon && !activeWeapon.visualArchetype) return { canLayer: false, layers: [] };
  if (activeOffhand && !activeOffhand.visualArchetype) return { canLayer: false, layers: [] };
  if (backWeapon && !backWeapon.visualArchetype) return { canLayer: false, layers: [] };

  const layers = [];

  if (cloakEq) {
    layers.push({ key: "cloak", z: 1, src: `${baseDir}/cloak.png`, grade: normalizeRarity(cloakEq.rarity) });
  }
  if (backWeapon && backWeapon.visualArchetype) {
    layers.push({
      key: "back_weapon",
      z: 2,
      src: `${baseDir}/back_weapon_${backWeapon.visualArchetype}.png`,
      grade: normalizeRarity(backWeapon.rarity)
    });
  }
  layers.push({ key: "base", z: 3, src: `${baseDir}/base.png`, grade: null });
  if (legsEq) {
    layers.push({ key: "legs", z: 4, src: `${baseDir}/legs.png`, grade: normalizeRarity(legsEq.rarity) });
  }
  if (feetEq) {
    layers.push({ key: "feet", z: 5, src: `${baseDir}/feet.png`, grade: normalizeRarity(feetEq.rarity) });
  }
  if (chestEq) {
    layers.push({ key: "chest", z: 6, src: `${baseDir}/chest.png`, grade: normalizeRarity(chestEq.rarity) });
  }
  if (handsEq) {
    layers.push({ key: "hands", z: 7, src: `${baseDir}/hands.png`, grade: normalizeRarity(handsEq.rarity) });
  }
  if (headEq) {
    layers.push({ key: "head", z: 8, src: `${baseDir}/head.png`, grade: normalizeRarity(headEq.rarity) });
  }
  if (activeOffhand && activeOffhand.visualArchetype) {
    layers.push({
      key: "offhand",
      z: 9,
      src: `${baseDir}/offhand_${activeOffhand.visualArchetype}.png`,
      grade: normalizeRarity(activeOffhand.rarity)
    });
  }
  if (activeWeapon && activeWeapon.visualArchetype) {
    layers.push({
      key: "weapon",
      z: 10,
      src: `${baseDir}/weapon_${activeWeapon.visualArchetype}.png`,
      grade: normalizeRarity(activeWeapon.rarity)
    });
  }

  if (layers.some((l) => layerUrlStatus.get(l.src) === "fail")) {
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
      return `<img
        class="hero-layer-img layer-${layer.key} ${gradeCls}"
        style="z-index:${layer.z};"
        src="${escapeAttr(layer.src)}"
        data-layer-src="${escapeAttr(layer.src)}"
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
    let loadedCount = 0;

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
      loadedCount += 1;
      if (loadedCount >= imgs.length) markAllReady();
    };

    const onOneError = (img) => {
      layerUrlStatus.set(img.dataset.layerSrc, "fail");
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
