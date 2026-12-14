/**
 * 교체 가능한 투명 배경 PNG/SVG 스프라이트 & 전투 배경 렌더러
 * - data/sprites.json에 등록된 파일 경로를 <img>로 렌더링합니다.
 * - 원하는 투명 배경 PNG나 커스텀 SVG를 assets/sprites/...에 넣고
 *   data/sprites.json 경로만 바꾸면 기존 게임 로직 수정 없이 바로 교체됩니다.
 */

function escapeAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getHeroSpriteDef(classId, data) {
  const map = (data && data.sprites && data.sprites.heroes) || {};
  return (
    map[classId] ||
    map.iron_mercenary || {
      src: `./assets/sprites/heroes/${classId || "iron_mercenary"}.svg`,
      facing: "right",
      scale: 1,
      offsetY: 0,
      alt: "영웅"
    }
  );
}

function getEnemySpriteDef(enemyId, data) {
  const map = (data && data.sprites && data.sprites.enemies) || {};
  return (
    map[enemyId] ||
    map.skeleton_swordsman || {
      src: `./assets/sprites/enemies/${enemyId || "skeleton_swordsman"}.svg`,
      facing: "left",
      scale: 1,
      offsetY: 0,
      alt: "적"
    }
  );
}

/**
 * 영웅 전신 측면 스프라이트 렌더링 (기본 우측 바라봄, 좌측 반전 자동 처리)
 */
export function renderHeroCombatSprite({ classId, data, faceLeft = false }) {
  const def = getHeroSpriteDef(classId, data);
  const needsFlip = (def.facing === "left" && !faceLeft) || (def.facing !== "left" && faceLeft);
  const scale = Number(def.scale) || 1;
  const offsetY = Number(def.offsetY) || 0;
  const fallbackSrc = `./assets/sprites/heroes/${classId || "iron_mercenary"}.svg`;

  return `
    <div class="unit-figure-wrap sprite-stage-unit ${needsFlip ? "flip-x" : ""}" style="--sprite-scale:${scale}; --sprite-offset-y:${offsetY}px;">
      <div class="sprite-ground-shadow" aria-hidden="true"></div>
      <img
        class="combat-sprite-img sprite-idle-breathe"
        src="${escapeAttr(def.src)}"
        alt="${escapeAttr(def.alt || "영웅")}"
        draggable="false"
        onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${escapeAttr(fallbackSrc)}';}"
      />
    </div>
  `;
}

/**
 * 적 전신 측면 스프라이트 렌더링 (기본 좌측 바라봄, 우측 반전 자동 처리)
 */
export function renderEnemyCombatSprite({ enemyId, data, faceRight = false, isBoss = false }) {
  const def = getEnemySpriteDef(enemyId, data);
  const needsFlip = (def.facing === "right" && !faceRight) || (def.facing !== "right" && faceRight);
  const scale = Number(def.scale) || (isBoss ? 1.16 : 1);
  const offsetY = Number(def.offsetY) || 0;
  const fallbackSrc = `./assets/sprites/enemies/${enemyId || "skeleton_swordsman"}.svg`;

  return `
    <div class="unit-figure-wrap sprite-stage-unit ${isBoss ? "is-boss-sprite" : ""} ${needsFlip ? "flip-x" : ""}" style="--sprite-scale:${scale}; --sprite-offset-y:${offsetY}px;">
      <div class="sprite-ground-shadow ${isBoss ? "boss-shadow" : ""}" aria-hidden="true"></div>
      <img
        class="combat-sprite-img sprite-idle-breathe enemy-idle-delay"
        src="${escapeAttr(def.src)}"
        alt="${escapeAttr(def.alt || "적")}"
        draggable="false"
        onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${escapeAttr(fallbackSrc)}';}"
      />
    </div>
  `;
}

/**
 * 석조 던전 아치 & 횃불 일러스트 배경 + 실시간 횃불 밝기 연동 오버레이
 */
export function renderArenaBackgroundLayer({ floor = 1, torchPct = 100, data }) {
  const bgMap = (data && data.sprites && data.sprites.backgrounds) || {};
  const floorKey = String(floor);
  const def = bgMap[floorKey] || bgMap["1"] || {
    src: `./assets/backgrounds/arena_floor${Math.min(3, Math.max(1, floor))}.svg`,
    alt: "석조 던전 아레나 배경"
  };

  const ratio = Math.max(0, Math.min(1, torchPct / 100));
  const darkOpacity = Math.max(0.04, Math.min(0.76, 0.78 - ratio * 0.72)).toFixed(2);
  const flickerOpacity = (0.25 + ratio * 0.65).toFixed(2);

  return `
    <div class="combat-bg-stage" aria-hidden="true">
      <img
        class="combat-bg-img"
        src="${escapeAttr(def.src)}"
        alt="${escapeAttr(def.alt || "전투 배경")}"
        draggable="false"
      />
      <!-- 횃불 불꽃 일렁임 광원 오버레이 (배경 이미지 위 실시간 조명 효과) -->
      <div class="combat-torch-flicker-layer floor-${floor}" style="opacity:${flickerOpacity};"></div>
      <!-- 횃불 밝기(%)에 따른 실시간 어둠 장막 -->
      <div class="combat-darkness-veil" style="opacity:${darkOpacity};"></div>
    </div>
  `;
}
