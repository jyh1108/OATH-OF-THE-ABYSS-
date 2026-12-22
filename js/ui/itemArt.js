import { normalizeRarity } from "../engine/rarity.js";

const VALID_MODULAR_WEAPON_ICONS = new Set([
  "arming_sword",
  "arrow",
  "battleaxe",
  "bow",
  "bow_and_arrow",
  "crossbow",
  "dagger",
  "greatsword",
  "halberd",
  "hand_crossbow",
  "kite_shield",
  "mage_staff",
  "crystal_orb",
  "morningstar",
  "rapier",
  "round_buckler",
  "blood_scythe"
]);

// 장비 ID / visualArchetype -> assets/character/weapons/icons/*.png 매핑
const ITEM_ID_TO_MODULAR_ICON = {
  wpn_longsword_basic: "arming_sword",
  wpn_arming_common: "arming_sword",
  wpn_rapier_common: "rapier",
  wpn_bow_survival_basic: "bow",
  wpn_battleaxe_basic: "battleaxe",
  wpn_warhammer_uncommon: "morningstar",
  off_cleric_shield_basic: "round_buckler",
  wpn_dirk_basic: "dagger",
  wpn_greataxe_iron: "battleaxe",
  wpn_nightfang_blade: "dagger",
  wpn_halberd_steel: "halberd",
  wpn_ash_hammer_basic: "morningstar",
  wpn_sunforged_flail: "morningstar",
  wpn_rune_staff_basic: "mage_staff",
  wpn_astral_scepter: "mage_staff",
  wpn_hunting_crossbow_basic: "hand_crossbow",
  wpn_repeating_crossbow: "hand_crossbow",
  wpn_obsidian_longbow: "bow_and_arrow",
  wpn_abyssal_claymore: "greatsword",
  wpn_phantom_stiletto: "rapier",
  wpn_seraphic_mace: "morningstar",
  wpn_singularity_staff: "mage_staff",
  wpn_starfall_arbalest: "crossbow",
  wpn_hemorrhage_reaper: "halberd",
  wpn_sovereign_greatsword: "greatsword",
  wpn_bow_survival: "bow",
  off_shield_basic: "round_buckler",
  off_parry_dagger_basic: "dagger",
  off_dagger_twin: "dagger",
  off_tower_shield: "kite_shield",
  off_censer_basic: "round_buckler",
  off_sanctum_aegis: "kite_shield",
  off_grimoire_basic: "mage_staff",
  off_void_prism: "crystal_orb",
  off_blood_talisman_basic: "round_buckler",
  off_blood_chalice: "crystal_orb",
  off_eye_of_abyss: "crystal_orb"
};

const ARCHETYPE_TO_MODULAR_ICON = {
  sword_arming: "arming_sword",
  sword_falchion: "arming_sword",
  sword_rapier: "rapier",
  sword_short: "arming_sword",
  dagger_rondel: "dagger",
  dagger_stiletto: "dagger",
  mace_morning: "morningstar",
  mace_hammer: "morningstar",
  bow_survival: "bow",
  bow_recurve: "bow_and_arrow",
  bow_long: "bow_and_arrow",
  crossbow: "crossbow",
  axe_battle: "battleaxe",
  polearm_halberd: "halberd",
  scythe_blood: "blood_scythe",
  magic_staff: "mage_staff",
  magic_crystal_ball: "crystal_orb",
  shield_heater: "kite_shield",
  shield_light: "round_buckler"
};

const VALID_ICON_ARCHETYPES = new Set([
  // 무기·방패 18종 (폴백용)
  "sword_arming", "sword_falchion", "sword_rapier", "sword_short",
  "dagger_rondel", "dagger_stiletto",
  "mace_morning", "mace_hammer",
  "bow_survival", "bow_recurve", "bow_long",
  "crossbow", "axe_battle", "polearm_halberd", "scythe_blood",
  "magic_staff", "magic_crystal_ball",
  "shield_heater", "shield_light",
  // 천 / 가죽 / 사슬 15종
  "head_cloth", "head_leather", "head_chain",
  "chest_cloth", "chest_leather", "chest_chain",
  "hands_cloth", "hands_leather", "hands_chain",
  "legs_cloth", "legs_leather", "legs_chain",
  "feet_cloth", "feet_leather", "feet_chain",
  // 망토 4색 + 기본 망토
  "cloak", "cloak_black", "cloak_blue", "cloak_burgundy", "cloak_green",
  // 판금 / 악세서리 8종 (+ belt)
  "head_helmet", "chest_armor", "legs_greaves", "hands_gauntlets",
  "feet_boots", "necklace", "ring", "belt",
  // 속성별 목걸이 6종 & 반지 6종 개별 아이콘
  "neck_might", "neck_vigor", "neck_swift", "neck_spirit", "neck_armor", "neck_ward",
  "ring_might", "ring_vigor", "ring_swift", "ring_spirit", "ring_armor", "ring_ward"
]);

const SLOT_ICON_FILE_MAP = {
  head:  "head_helmet",
  chest: "chest_armor",
  armor: "chest_armor",
  legs:  "legs_greaves",
  hands: "hands_gauntlets",
  feet:  "feet_boots",
  cloak: "cloak",
  neck:  "necklace",
  ring:  "ring",
  ring2: "ring"
};

function escapeIconAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * 장비 아이콘 경로 반환:
 * - 무기/방패(weapon, offhand): assets/character/weapons/icons/*.png 최우선 사용
 * - 방어구/장신구: assets/icons/*.png (visualArchetype / 슬롯 기준)
 */
const NON_EQUIP_PNG_ICONS = new Set([
  "loot_potion",
  "loot_potion_uncommon",
  "loot_potion_rare",
  "loot_potion_epic",
  "loot_potion_legendary",
  "loot_torch_oil",
  "loot_torch_oil_uncommon",
  "loot_torch_oil_rare",
  "loot_torch_oil_epic",
  "loot_torch_oil_legendary",
  "loot_ruby",
  "loot_ring",
  "loot_chalice",
  "loot_crown",
  "loot_key",
  "loot_relic_tablet",
  "loot_dragon_heart",
  "mat_scrap_iron",
  "mat_ash_timber",
  "mat_crypt_herb",
  "mat_ember_core",
  "mat_abyss_shard"
]);

export function resolveEquipmentIconSrc(item) {
  if (!item) return null;
  if (item.id && NON_EQUIP_PNG_ICONS.has(item.id)) {
    return `./assets/icons/${item.id}.png`;
  }
  const isEquip = item.kind === "equipment" || Boolean(item.slot);
  if (!isEquip) return null;

  const slot = item.slot === "armor" ? "chest" : item.slot;
  const arch = item.visualArchetype;

  if (slot === "weapon" || slot === "offhand") {
    const modIcon =
      (item.modularIcon && VALID_MODULAR_WEAPON_ICONS.has(item.modularIcon) && item.modularIcon) ||
      ITEM_ID_TO_MODULAR_ICON[item.id] ||
      (item.twoHanded && (arch === "sword_arming" || arch === "sword_falchion") ? "greatsword" : null) ||
      (!item.twoHanded && arch === "crossbow" ? "hand_crossbow" : null) ||
      (arch && ARCHETYPE_TO_MODULAR_ICON[arch]);

    if (modIcon && VALID_MODULAR_WEAPON_ICONS.has(modIcon)) {
      return `./assets/character/weapons/icons/${modIcon}.png`;
    }
    if (arch && VALID_ICON_ARCHETYPES.has(arch)) {
      return `./assets/icons/${arch}.png`;
    }
    return null;
  }

  if (arch && VALID_ICON_ARCHETYPES.has(arch)) {
    return `./assets/icons/${arch}.png`;
  }

  if (item.modularMaterial && ["head", "chest", "legs", "hands", "feet"].includes(slot)) {
    const matSuffix =
      item.modularMaterial === "chainmail"
        ? "chain"
        : item.modularMaterial === "cloth" || item.modularMaterial === "leather"
        ? item.modularMaterial
        : null;
    if (matSuffix) {
      const matIcon = `${slot}_${matSuffix}`;
      if (VALID_ICON_ARCHETYPES.has(matIcon)) {
        return `./assets/icons/${matIcon}.png`;
      }
    }
  }

  const slotIcon = SLOT_ICON_FILE_MAP[slot];
  if (slotIcon) {
    return `./assets/icons/${slotIcon}.png`;
  }
  return null;
}

/**
 * OATH OF THE ABYSS 오리지널 다크 판타지 입체 음영 SVG 아이템 아이콘 렌더러
 * - 금속/가죽/천 그라데이션과 하이라이트를 적용한 자체 제작 벡터 에셋
 */
const RARITY_TRIM = {
  poor: "#6b6878",
  common: "#d6dbe4",
  rare: "#60a5fa",
  epic: "#c084fc",
  legendary: "#fb923c"
};

let uidSeq = 1;
function gid(prefix) {
  return `${prefix}_${uidSeq++}`;
}

export function renderEmptySlotSilhouetteSvg(slotKey) {
  const stroke = "rgba(162, 154, 184, 0.34)";
  const fill = "rgba(140, 132, 162, 0.08)";
  switch (slotKey) {
    case "head":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 30 Q32 8 46 30 L45 48 L36 53 L32 42 L28 53 L19 48 Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <path d="M22 31 Q32 27 42 31" fill="none" stroke="${stroke}" stroke-width="1.8"/>
      </svg>`;
    case "chest":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M16 12 L25 9 L32 15 L39 9 L48 12 L55 24 L46 29 L45 55 H19 L18 29 L9 24 Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <line x1="19" y1="38" x2="45" y2="38" stroke="${stroke}" stroke-width="1.8"/>
      </svg>`;
    case "legs":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 10 H46 L48 54 H36 L32 28 L28 54 H16 Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
      </svg>`;
    case "hands":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 32 L22 17 L27 28 L31 15 L35 28 L40 17 L44 30 L47 24 L45 48 Q32 54 19 48 Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
      </svg>`;
    case "feet":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M20 13 H35 V38 L49 44 V53 H18 Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
      </svg>`;
    case "neck":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M16 14 Q32 38 48 14" fill="none" stroke="${stroke}" stroke-width="2"/>
        <polygon points="32,28 40,40 32,52 24,40" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      </svg>`;
    case "ring":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="36" r="14" fill="none" stroke="${stroke}" stroke-width="2.6"/>
        <polygon points="32,14 38,22 32,27 26,22" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
      </svg>`;
    case "cloak":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M22 10 Q32 16 42 10 L52 54 Q32 48 12 54 Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
      </svg>`;
    case "offhand":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M16 13 H48 L45 41 Q32 56 19 41 Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <path d="M32 19 V46 M23 30 H41" stroke="${stroke}" stroke-width="1.6"/>
      </svg>`;
    default: // weapon
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true">
        <line x1="32" y1="10" x2="32" y2="54" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M32 14 Q46 12 48 25 Q40 32 32 28 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
      </svg>`;
  }
}

function renderFallbackItemSvg(item) {
  if (!item) return "";
  const id = String(item.id || "");
  const rar = item.rarity || "common";
  const trim = RARITY_TRIM[rar] || "#d6dbe4";
  const g1 = gid("ia");
  const g2 = gid("ib");

  // 1) 소모품 · 재료 · 보물
  if (item.kind !== "equipment") {
    if (id === "loot_potion" || id.startsWith("loot_potion_")) {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="${g1}" cx="40%" cy="38%" r="60%">
            <stop offset="0%" stop-color="#ff8585"/>
            <stop offset="48%" stop-color="#dc2626"/>
            <stop offset="100%" stop-color="#5c0a12"/>
          </radialGradient>
        </defs>
        <rect x="27" y="9" width="10" height="7" rx="2" fill="#8c5a32" stroke="#d4a373" stroke-width="1.2"/>
        <rect x="25" y="16" width="14" height="4" rx="1.5" fill="#94a3b8"/>
        <path d="M27 20 H37 V26 L48 42 Q50 54 32 55 Q14 54 16 42 L27 26 Z" fill="#1e1520" stroke="#cbd5e1" stroke-width="1.7"/>
        <path d="M18 42 Q32 36 46 42 Q47 52 32 53 Q17 52 18 42 Z" fill="url(#${g1})"/>
        <path d="M23 38 Q22 45 25 49" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    }
    if (id === "loot_torch_oil" || id.startsWith("loot_torch_oil_")) {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fde047"/>
            <stop offset="55%" stop-color="#ea580c"/>
            <stop offset="100%" stop-color="#5a1807"/>
          </linearGradient>
        </defs>
        <rect x="26" y="10" width="12" height="7" rx="2" fill="#78350f" stroke="#d4a373" stroke-width="1.1"/>
        <path d="M23 17 H41 L47 48 Q47 55 32 55 Q17 55 17 48 Z" fill="#2c160c" stroke="#f59e0b" stroke-width="1.7"/>
        <path d="M25 44 Q32 23 39 44 Q32 50 25 44 Z" fill="url(#${g1})"/>
      </svg>`;
    }
    if (id === "mat_crypt_herb") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M32 54 Q28 34 16 16 M32 54 Q36 32 48 14 M32 54 V12" fill="none" stroke="#4ade80" stroke-width="2.4" stroke-linecap="round"/>
        <ellipse cx="20" cy="27" rx="7" ry="3.5" transform="rotate(-38 20 27)" fill="#86efac" stroke="#166534" stroke-width="0.9"/>
        <ellipse cx="44" cy="25" rx="7" ry="3.5" transform="rotate(38 44 25)" fill="#4ade80" stroke="#166534" stroke-width="0.9"/>
        <ellipse cx="32" cy="18" rx="4.5" ry="8" fill="#bbf7d0" stroke="#15803d" stroke-width="0.9"/>
        <rect x="26" y="42" width="12" height="4.5" rx="1.5" fill="#92400e" stroke="#d97706" stroke-width="1"/>
      </svg>`;
    }
    if (id === "mat_scrap_iron") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#334155"/></linearGradient></defs>
        <polygon points="13,44 25,16 49,21 53,45 29,51" fill="url(#${g1})" stroke="#cbd5e1" stroke-width="1.6"/>
        <line x1="25" y1="16" x2="34" y2="49" stroke="#1e293b" stroke-width="2"/>
        <circle cx="38" cy="31" r="3" fill="#e2e8f0" opacity="0.7"/>
      </svg>`;
    }
    if (id === "mat_ash_timber") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="9" y="24" width="46" height="16" rx="5" transform="rotate(-14 32 32)" fill="#5c3a21" stroke="#b48155" stroke-width="1.7"/>
        <ellipse cx="51" cy="27" rx="4.5" ry="7.5" fill="#8c5e3c" stroke="#deb887" stroke-width="1.2"/>
        <line x1="16" y1="36" x2="42" y2="29" stroke="#3b2313" stroke-width="1.5"/>
      </svg>`;
    }
    if (id === "mat_ember_core") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <polygon points="32,9 51,27 43,53 21,53 13,27" fill="#6b1d0c" stroke="#fb923c" stroke-width="2"/>
        <polygon points="32,17 43,31 32,47 21,31" fill="#facc15"/>
        <polygon points="32,23 37,31 32,40 27,31" fill="#fef9c3"/>
      </svg>`;
    }
    if (id === "mat_abyss_shard") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <polygon points="32,7 49,27 36,57 17,36" fill="#0c4a6e" stroke="#38bdf8" stroke-width="2"/>
        <polygon points="32,13 41,28 33,47 23,33" fill="#7dd3fc" opacity="0.85"/>
      </svg>`;
    }
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <polygon points="32,9 51,25 43,53 21,53 13,25" fill="#1e1b29" stroke="${trim}" stroke-width="2"/>
      <polygon points="32,16 42,28 32,45 22,28" fill="${trim}" opacity="0.78"/>
    </svg>`;
  }

  // 2) 10개 장비 부위별 중세 다크 판타지 입체 음영 일러스트
  const slot = item.slot === "armor" ? "chest" : item.slot;

  if (slot === "head") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#9ca3af"/>
          <stop offset="48%" stop-color="#4b5563"/>
          <stop offset="100%" stop-color="#1f2430"/>
        </linearGradient>
      </defs>
      <!-- 고딕 칙가드 투구 -->
      <path d="M16 32 Q32 7 48 32 L47 48 L37 54 L34 39 H30 L27 54 L17 48 Z" fill="url(#${g1})" stroke="${trim}" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- 콧대 보호대 & 이마 띠 -->
      <path d="M32 11 V42" stroke="${trim}" stroke-width="2.2"/>
      <path d="M17 31 Q32 25 47 31" fill="none" stroke="#11131a" stroke-width="3.2"/>
      <path d="M17 31 Q32 25 47 31" fill="none" stroke="${trim}" stroke-width="1" opacity="0.75"/>
      <ellipse cx="26" cy="21" rx="4" ry="2" transform="rotate(-24 26 21)" fill="rgba(255,255,255,0.28)"/>
    </svg>`;
  }

  if (slot === "chest") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#7c8596"/>
          <stop offset="50%" stop-color="#3c4252"/>
          <stop offset="100%" stop-color="#1b1e28"/>
        </linearGradient>
      </defs>
      <!-- 고딕 중갑/가죽 튜닉 흉갑 -->
      <path d="M15 12 L25 8 L32 15 L39 8 L49 12 L57 24 L47 30 L46 56 H18 L17 30 L7 24 Z" fill="url(#${g1})" stroke="${trim}" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- 목 칼라 & 중앙 버튼 라인 -->
      <path d="M24 9 Q32 20 40 9" fill="none" stroke="#12141c" stroke-width="2.2"/>
      <line x1="32" y1="15" x2="32" y2="55" stroke="#181b24" stroke-width="2"/>
      <!-- 가죽 허리띠 & 금속 버클 -->
      <rect x="17" y="38" width="30" height="6" rx="1.2" fill="#4a2e1d" stroke="#8c6239" stroke-width="1.2"/>
      <rect x="28" y="37" width="8" height="8" rx="1.5" fill="#27272a" stroke="${trim}" stroke-width="1.4"/>
    </svg>`;
  }

  if (slot === "legs") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#646a7a"/>
          <stop offset="55%" stop-color="#333745"/>
          <stop offset="100%" stop-color="#171922"/>
        </linearGradient>
      </defs>
      <path d="M17 9 H47 L49 55 H36 L32 27 L28 55 H15 Z" fill="url(#${g1})" stroke="${trim}" stroke-width="1.8" stroke-linejoin="round"/>
      <rect x="17" y="9" width="30" height="6" fill="#462d1e" stroke="#8c6239" stroke-width="1.1"/>
      <!-- 무릎 보호대 및 정강이 주름 -->
      <path d="M16 35 H29 M35 35 H48" stroke="${trim}" stroke-width="1.5" opacity="0.65"/>
      <path d="M16 47 H28 M36 47 H48" stroke="#11131a" stroke-width="2"/>
    </svg>`;
  }

  if (slot === "hands") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#757a8a"/>
          <stop offset="100%" stop-color="#222530"/>
        </linearGradient>
      </defs>
      <!-- 비스듬한 전투 건틀릿 장갑 -->
      <g transform="rotate(14 32 32)">
        <path d="M18 32 L21 14 L26 26 L30 12 L34 26 L39 14 L43 28 L48 22 L46 46 L20 50 Z" fill="url(#${g1})" stroke="${trim}" stroke-width="1.8" stroke-linejoin="round"/>
        <rect x="19" y="40" width="27" height="7" rx="2" fill="#3a261a" stroke="${trim}" stroke-width="1.2"/>
        <line x1="22" y1="32" x2="43" y2="32" stroke="#11131a" stroke-width="1.5"/>
      </g>
    </svg>`;
  }

  if (slot === "feet") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#6b5649"/>
          <stop offset="55%" stop-color="#3b2d26"/>
          <stop offset="100%" stop-color="#191311"/>
        </linearGradient>
      </defs>
      <!-- 한 쌍의 중세 전투 장화 -->
      <path d="M13 15 H27 V38 L35 43 V51 H11 Z" fill="#29201c" stroke="${trim}" stroke-width="1.4" stroke-linejoin="round" opacity="0.88"/>
      <path d="M27 17 H41 V40 L54 46 V54 H25 Z" fill="url(#${g1})" stroke="${trim}" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="27" y1="26" x2="41" y2="26" stroke="${trim}" stroke-width="1.4" opacity="0.7"/>
      <line x1="27" y1="34" x2="41" y2="34" stroke="${trim}" stroke-width="1.4" opacity="0.7"/>
    </svg>`;
  }

  if (slot === "neck") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M14 14 Q32 39 50 14" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="3 2"/>
      <polygon points="32,26 42,40 32,54 22,40" fill="#1e192b" stroke="${trim}" stroke-width="2"/>
      <polygon points="32,31 37,40 32,49 27,40" fill="${trim}"/>
    </svg>`;
  }

  if (slot === "ring") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#e2e8f0"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="36" r="14" fill="none" stroke="url(#${g1})" stroke-width="4.5"/>
      <circle cx="32" cy="36" r="14" fill="none" stroke="${trim}" stroke-width="1.2"/>
      <polygon points="32,12 40,21 32,27 24,21" fill="${trim}" stroke="#ffffff" stroke-width="1.1"/>
    </svg>`;
  }

  if (slot === "cloak") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4b4259"/>
          <stop offset="60%" stop-color="#282233"/>
          <stop offset="100%" stop-color="#120f18"/>
        </linearGradient>
      </defs>
      <path d="M22 10 Q32 16 42 10 L53 55 Q42 50 32 56 Q22 50 11 55 Z" fill="url(#${g1})" stroke="${trim}" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- 망토 주름 음영 -->
      <path d="M26 16 L20 51 M32 16 V54 M38 16 L44 51" stroke="rgba(0,0,0,0.45)" stroke-width="1.8"/>
      <circle cx="24" cy="13" r="2.6" fill="${trim}"/>
      <circle cx="40" cy="13" r="2.6" fill="${trim}"/>
      <line x1="24" y1="13" x2="40" y2="13" stroke="${trim}" stroke-width="1.5"/>
    </svg>`;
  }

  if (slot === "offhand") {
    if (item.isShield) {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#64748b"/><stop offset="100%" stop-color="#1e2433"/></linearGradient></defs>
        <path d="M14 10 H50 L46 42 Q32 58 18 42 Z" fill="url(#${g1})" stroke="${trim}" stroke-width="2.2"/>
        <path d="M32 15 V49 M20 29 H44" stroke="${trim}" stroke-width="2.2" opacity="0.85"/>
        <circle cx="32" cy="29" r="4" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.2"/>
      </svg>`;
    }
    if (id.includes("grimoire") || id.includes("prism")) {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="16" y="10" width="32" height="44" rx="4" fill="#1e2438" stroke="${trim}" stroke-width="2"/>
        <line x1="22" y1="10" x2="22" y2="54" stroke="${trim}" stroke-width="1.2" opacity="0.6"/>
        <polygon points="34,20 42,32 34,44 26,32" fill="${trim}" opacity="0.85"/>
      </svg>`;
    }
    if (id.includes("chalice") || id.includes("censer")) {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 15 H46 L40 34 H24 Z" fill="#4c1322" stroke="${trim}" stroke-width="2"/>
        <line x1="32" y1="34" x2="32" y2="51" stroke="${trim}" stroke-width="3"/>
        <line x1="21" y1="51" x2="43" y2="51" stroke="${trim}" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs><linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#475569"/></linearGradient></defs>
      <polygon points="32,8 37,39 27,39" fill="url(#${g1})" stroke="${trim}" stroke-width="1.4"/>
      <rect x="21" y="38" width="22" height="4.5" rx="1.5" fill="#92400e" stroke="${trim}" stroke-width="1"/>
      <rect x="29.5" y="42.5" width="5" height="12" rx="1.5" fill="#451a03"/>
      <circle cx="32" cy="56" r="3.2" fill="${trim}"/>
    </svg>`;
  }

  // 무기 (세로 슬롯에 당당하게 서는 다크 판타지 병기)
  if (id.includes("axe") || id.includes("halberd")) {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs><linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e2e8f0"/><stop offset="60%" stop-color="#64748b"/><stop offset="100%" stop-color="#1e293b"/></linearGradient></defs>
      <rect x="30" y="8" width="4" height="48" rx="1.5" fill="#5c3a21" stroke="#a16207" stroke-width="0.9"/>
      <path d="M34 11 Q50 9 53 23 Q44 31 34 27 Z" fill="url(#${g1})" stroke="${trim}" stroke-width="1.6"/>
      <path d="M30 14 L18 19 L30 24 Z" fill="#475569" stroke="${trim}" stroke-width="1.2"/>
    </svg>`;
  }
  if (id.includes("staff") || id.includes("scepter")) {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="30" y="18" width="4" height="39" rx="1.5" fill="#334155" stroke="#64748b" stroke-width="0.9"/>
      <circle cx="32" cy="15" r="10" fill="#0c4a6e" stroke="${trim}" stroke-width="1.8"/>
      <circle cx="32" cy="15" r="4.5" fill="#e0f2fe"/>
    </svg>`;
  }
  if (id.includes("crossbow") || id.includes("bow") || id.includes("arbalest")) {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M16 14 Q48 14 48 46" fill="none" stroke="${trim}" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="16" y1="14" x2="48" y2="46" stroke="#cbd5e1" stroke-width="1.2"/>
      <line x1="14" y1="50" x2="46" y2="18" stroke="#e2e8f0" stroke-width="2.4"/>
      <polygon points="50,14 40,16 48,24" fill="${trim}"/>
    </svg>`;
  }
  if (id.includes("scythe") || id.includes("reaper")) {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="34" y="10" width="4" height="46" rx="1.5" fill="#27272a" stroke="#71717a" stroke-width="0.9"/>
      <path d="M36 10 Q14 8 10 28 Q24 22 36 22 Z" fill="#9f1239" stroke="${trim}" stroke-width="1.6"/>
    </svg>`;
  }
  if (id.includes("hammer") || id.includes("flail") || id.includes("mace")) {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="30" y="16" width="4" height="40" rx="1.5" fill="#5c3a21" stroke="#a16207" stroke-width="0.9"/>
      <rect x="17" y="10" width="30" height="15" rx="3" fill="#475569" stroke="${trim}" stroke-width="1.8"/>
    </svg>`;
  }
  // 수직 대검 / 장검
  return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id="${g1}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#f8fafc"/><stop offset="50%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#334155"/></linearGradient></defs>
    <polygon points="32,6 37,40 27,40" fill="url(#${g1})" stroke="${trim}" stroke-width="1.4"/>
    <line x1="32" y1="10" x2="32" y2="39" stroke="#1e293b" stroke-width="1.2"/>
    <rect x="19" y="39" width="26" height="5" rx="2" fill="#92400e" stroke="${trim}" stroke-width="1.1"/>
    <rect x="29.5" y="44" width="5" height="11" rx="1.5" fill="#451a03"/>
    <circle cx="32" cy="57" r="3.4" fill="${trim}"/>
  </svg>`;
}

export function renderItemArtSvg(item) {
  if (!item) return "";
  const svgFallback = renderFallbackItemSvg(item);
  const pngSrc = resolveEquipmentIconSrc(item);
  if (!pngSrc) return svgFallback;

  const rar = normalizeRarity(item.rarity);
  return `
    <span class="item-icon-wrap">
      <img
        class="item-icon-png item-grade-${rar}"
        src="${escapeIconAttr(pngSrc)}"
        alt="${escapeIconAttr(item.name || "")}"
        draggable="false"
        onerror="this.classList.add('hidden');const fb=this.nextElementSibling;if(fb)fb.classList.remove('hidden');"
      />
      <span class="item-icon-svg-fallback hidden" aria-hidden="true">${svgFallback}</span>
    </span>
  `;
}
