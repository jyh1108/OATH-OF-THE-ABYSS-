/**
 * OATH OF THE ABYSS 전용 오리지널 다크 판타지 벡터 아이템 아이콘 렌더러
 * - 10개 장비 슬롯 실루엣(빈 칸) + 장비·소모품·보물·재료별 SVG 아트워크
 */
const RARITY_ACCENT = {
  poor: "#787584",
  common: "#e2e8f0",
  rare: "#60a5fa",
  epic: "#c084fc",
  legendary: "#fb923c"
};

export function renderEmptySlotSilhouetteSvg(slotKey) {
  const s = "rgba(155, 146, 175, 0.28)";
  switch (slotKey) {
    case "head":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true"><path d="M18 32 Q32 10 46 32 L44 50 Q32 56 20 50 Z" fill="none" stroke="${s}" stroke-width="2.4"/><rect x="23" y="32" width="18" height="5" rx="2" fill="${s}"/></svg>`;
    case "chest":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true"><path d="M16 14 L25 10 L32 16 L39 10 L48 14 L54 26 L46 30 L44 54 H20 L18 30 L10 26 Z" fill="none" stroke="${s}" stroke-width="2.4"/></svg>`;
    case "legs":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true"><path d="M18 12 H46 L48 54 H36 L32 30 L28 54 H16 Z" fill="none" stroke="${s}" stroke-width="2.4"/></svg>`;
    case "hands":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true"><path d="M22 48 V24 M28 48 V18 M34 48 V18 M40 48 V22 M18 36 L22 48 H42 L44 34" fill="none" stroke="${s}" stroke-width="2.4" stroke-linecap="round"/></svg>`;
    case "feet":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true"><path d="M22 14 H36 V38 L48 44 V52 H20 Z" fill="none" stroke="${s}" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
    case "neck":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true"><path d="M18 16 Q32 42 46 16" fill="none" stroke="${s}" stroke-width="2.4"/><polygon points="32,32 39,42 32,52 25,42" fill="none" stroke="${s}" stroke-width="2.2"/></svg>`;
    case "ring":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="36" r="14" fill="none" stroke="${s}" stroke-width="3"/><polygon points="32,14 38,22 32,26 26,22" fill="none" stroke="${s}" stroke-width="2"/></svg>`;
    case "cloak":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true"><path d="M22 12 Q32 18 42 12 L52 54 Q32 48 12 54 Z" fill="none" stroke="${s}" stroke-width="2.4"/></svg>`;
    case "offhand":
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true"><path d="M16 14 H48 L45 40 Q32 56 19 40 Z" fill="none" stroke="${s}" stroke-width="2.4"/><path d="M32 20 V46 M23 30 H41" stroke="${s}" stroke-width="2"/></svg>`;
    default: // weapon
      return `<svg class="slot-silhouette-svg" viewBox="0 0 64 64" aria-hidden="true"><line x1="16" y1="48" x2="48" y2="14" stroke="${s}" stroke-width="3.2" stroke-linecap="round"/><line x1="20" y1="36" x2="30" y2="46" stroke="${s}" stroke-width="3" stroke-linecap="round"/></svg>`;
  }
}

export function renderItemArtSvg(item) {
  if (!item) return "";
  const id = String(item.id || "");
  const rar = item.rarity || "common";
  const accent = RARITY_ACCENT[rar] || "#e2e8f0";

  // 1) 소모품 & 보물 & 재료
  if (item.kind !== "equipment") {
    if (id === "loot_potion") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="27" y="10" width="10" height="8" rx="2" fill="#92400e" stroke="#d97706" stroke-width="1.2"/>
        <path d="M26 18 H38 V24 L48 42 Q50 52 32 54 Q14 52 16 42 L26 24 Z" fill="#3b0d14" stroke="#cbd5e1" stroke-width="1.8"/>
        <path d="M19 42 Q32 37 45 42 Q47 50 32 51 Q17 50 19 42 Z" fill="#ef4444"/>
        <circle cx="27" cy="44" r="2.2" fill="#fecaca" opacity="0.8"/>
      </svg>`;
    }
    if (id === "loot_torch_oil") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="26" y="11" width="12" height="7" rx="2" fill="#78350f"/>
        <path d="M24 18 H40 L46 48 Q46 54 32 54 Q18 54 18 48 Z" fill="#451a03" stroke="#f59e0b" stroke-width="1.8"/>
        <path d="M26 42 Q32 24 38 42 Q32 48 26 42 Z" fill="#facc15"/>
      </svg>`;
    }
    if (id === "mat_crypt_herb") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M32 52 Q30 34 18 18 M32 52 Q34 32 46 16 M32 52 V14" fill="none" stroke="#4ade80" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="22" cy="28" rx="6" ry="3.2" transform="rotate(-35 22 28)" fill="#86efac"/>
        <ellipse cx="42" cy="26" rx="6" ry="3.2" transform="rotate(35 42 26)" fill="#4ade80"/>
        <ellipse cx="32" cy="18" rx="4" ry="7" fill="#bbf7d0"/>
        <rect x="27" y="42" width="10" height="4" rx="1" fill="#a16207"/>
      </svg>`;
    }
    if (id === "mat_scrap_iron") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <polygon points="14,42 26,18 48,22 52,44 30,50" fill="#475569" stroke="#cbd5e1" stroke-width="1.8"/>
        <line x1="26" y1="18" x2="34" y2="48" stroke="#1e293b" stroke-width="2"/>
        <circle cx="38" cy="30" r="3" fill="#94a3b8"/>
      </svg>`;
    }
    if (id === "mat_ash_timber") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="10" y="24" width="44" height="16" rx="5" transform="rotate(-12 32 32)" fill="#5c3a21" stroke="#b48155" stroke-width="1.8"/>
        <ellipse cx="50" cy="28" rx="4" ry="7" fill="#855834" stroke="#d4a373" stroke-width="1.2"/>
      </svg>`;
    }
    if (id === "mat_ember_core") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <polygon points="32,10 50,28 42,52 22,52 14,28" fill="#7c2d12" stroke="#fb923c" stroke-width="2"/>
        <polygon points="32,18 42,32 32,46 22,32" fill="#facc15"/>
      </svg>`;
    }
    if (id === "mat_abyss_shard") {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <polygon points="32,8 48,28 36,56 18,36" fill="#0c4a6e" stroke="#38bdf8" stroke-width="2"/>
        <polygon points="32,14 40,29 33,46 24,33" fill="#7dd3fc" opacity="0.8"/>
      </svg>`;
    }
    // 보물 일반
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <polygon points="32,10 50,26 42,52 22,52 14,26" fill="rgba(255,255,255,0.08)" stroke="${accent}" stroke-width="2.2"/>
      <polygon points="32,16 42,28 32,44 22,28" fill="${accent}" opacity="0.72"/>
    </svg>`;
  }

  // 2) 10개 장비 슬롯별 오리지널 벡터 아트워크
  const slot = item.slot === "armor" ? "chest" : item.slot;

  if (slot === "head") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M16 32 Q32 8 48 32 L46 52 Q32 58 18 52 Z" fill="#2c303d" stroke="${accent}" stroke-width="2.2"/>
      <path d="M32 14 V54" stroke="${accent}" stroke-width="1.8" opacity="0.8"/>
      <rect x="21" y="32" width="22" height="6" rx="2" fill="#0a0910"/>
      <rect x="25" y="34" width="5" height="2" rx="1" fill="${accent}"/>
      <rect x="34" y="34" width="5" height="2" rx="1" fill="${accent}"/>
    </svg>`;
  }

  if (slot === "chest") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M14 14 L24 10 L32 18 L40 10 L50 14 L56 26 L46 31 L44 54 H20 L18 31 L8 26 Z" fill="#2a2d3a" stroke="${accent}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M32 20 V50 M22 30 H42" stroke="${accent}" stroke-width="1.8" opacity="0.72"/>
      <rect x="20" y="44" width="24" height="4" rx="1" fill="#5c3a21" stroke="${accent}" stroke-width="1"/>
    </svg>`;
  }

  if (slot === "legs") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M17 11 H47 L50 54 H37 L32 29 L27 54 H14 Z" fill="#252834" stroke="${accent}" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="17" y="11" width="30" height="6" fill="#473326" stroke="${accent}" stroke-width="1.2"/>
      <line x1="16" y1="36" x2="29" y2="36" stroke="${accent}" stroke-width="1.5" opacity="0.65"/>
      <line x1="35" y1="36" x2="48" y2="36" stroke="${accent}" stroke-width="1.5" opacity="0.65"/>
    </svg>`;
  }

  if (slot === "hands") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M16 32 L21 16 L26 28 L30 14 L35 28 L40 16 L44 30 L48 22 L46 48 Q32 54 18 48 Z" fill="#2d2938" stroke="${accent}" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="19" y="40" width="26" height="6" rx="2" fill="#181520" stroke="${accent}" stroke-width="1.3"/>
    </svg>`;
  }

  if (slot === "feet") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M18 14 H34 V38 L50 45 V53 H16 Z" fill="#322723" stroke="${accent}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="18" y1="24" x2="34" y2="24" stroke="${accent}" stroke-width="1.6" opacity="0.7"/>
      <line x1="18" y1="34" x2="34" y2="34" stroke="${accent}" stroke-width="1.6" opacity="0.7"/>
    </svg>`;
  }

  if (slot === "neck") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M16 14 Q32 38 48 14" fill="none" stroke="#cbd5e1" stroke-width="2.2"/>
      <polygon points="32,26 42,40 32,54 22,40" fill="#1b1726" stroke="${accent}" stroke-width="2.2"/>
      <polygon points="32,32 37,40 32,48 27,40" fill="${accent}"/>
    </svg>`;
  }

  if (slot === "ring") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="36" r="15" fill="none" stroke="${accent}" stroke-width="4.2"/>
      <circle cx="32" cy="36" r="11" fill="none" stroke="#181522" stroke-width="1.5"/>
      <polygon points="32,12 40,21 32,27 24,21" fill="${accent}" stroke="#fff" stroke-width="1"/>
    </svg>`;
  }

  if (slot === "cloak") {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M22 10 Q32 18 42 10 L54 54 Q40 48 32 55 Q24 48 10 54 Z" fill="#281d33" stroke="${accent}" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="24" cy="14" r="3" fill="${accent}"/>
      <circle cx="40" cy="14" r="3" fill="${accent}"/>
      <line x1="24" y1="14" x2="40" y2="14" stroke="${accent}" stroke-width="1.6"/>
    </svg>`;
  }

  if (slot === "offhand") {
    if (item.isShield) {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M14 12 H50 L46 42 Q32 58 18 42 Z" fill="#232836" stroke="${accent}" stroke-width="2.4"/>
        <path d="M32 18 V48 M21 30 H43" stroke="${accent}" stroke-width="2.2" opacity="0.85"/>
      </svg>`;
    }
    if (id.includes("grimoire") || id.includes("prism")) {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="16" y="12" width="32" height="40" rx="4" fill="#1e2438" stroke="${accent}" stroke-width="2.2"/>
        <polygon points="32,21 40,32 32,43 24,32" fill="${accent}" opacity="0.85"/>
      </svg>`;
    }
    if (id.includes("chalice") || id.includes("censer")) {
      return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M18 16 H46 L40 34 H24 Z" fill="#3a1622" stroke="${accent}" stroke-width="2.2"/>
        <line x1="32" y1="34" x2="32" y2="50" stroke="${accent}" stroke-width="3"/>
        <line x1="22" y1="50" x2="42" y2="50" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }
    // 보조 단검 / 화살통
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <polygon points="48,12 52,18 28,44 22,38" fill="#cbd5e1" stroke="${accent}" stroke-width="1.6"/>
      <line x1="18" y1="34" x2="30" y2="46" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
      <line x1="14" y1="50" x2="24" y2="40" stroke="#78350f" stroke-width="4" stroke-linecap="round"/>
    </svg>`;
  }

  // 무기 (weapon) 세부 실루엣
  if (id.includes("axe")) {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <line x1="16" y1="52" x2="48" y2="14" stroke="#78350f" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M32 14 Q46 10 52 24 Q42 32 30 28 Z" fill="#64748b" stroke="${accent}" stroke-width="2"/>
    </svg>`;
  }
  if (id.includes("staff") || id.includes("scepter")) {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <line x1="16" y1="54" x2="44" y2="20" stroke="#475569" stroke-width="3.6" stroke-linecap="round"/>
      <circle cx="46" cy="17" r="9" fill="#0c4a6e" stroke="${accent}" stroke-width="2"/>
      <circle cx="46" cy="17" r="4" fill="#e0f2fe"/>
    </svg>`;
  }
  if (id.includes("crossbow") || id.includes("bow") || id.includes("arbalest")) {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M18 16 Q48 16 48 46" fill="none" stroke="${accent}" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="18" y1="16" x2="48" y2="46" stroke="#cbd5e1" stroke-width="1.3"/>
      <line x1="14" y1="50" x2="46" y2="18" stroke="#e2e8f0" stroke-width="2.4"/>
      <polygon points="50,14 40,16 48,24" fill="${accent}"/>
    </svg>`;
  }
  if (id.includes("scythe") || id.includes("reaper")) {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <line x1="18" y1="54" x2="42" y2="14" stroke="#3f3f46" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M42 14 Q20 10 14 28 Q28 24 40 24 Z" fill="#9f1239" stroke="${accent}" stroke-width="1.8"/>
    </svg>`;
  }
  if (id.includes("hammer") || id.includes("flail") || id.includes("mace")) {
    return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
      <line x1="16" y1="52" x2="42" y2="22" stroke="#78350f" stroke-width="4" stroke-linecap="round"/>
      <rect x="31" y="10" width="22" height="14" rx="3" transform="rotate(42 42 17)" fill="#475569" stroke="${accent}" stroke-width="2"/>
    </svg>`;
  }
  // 장검 / 대검 / 단검 / 미늘창
  return `<svg class="item-art-svg" viewBox="0 0 64 64" aria-hidden="true">
    <polygon points="50,10 54,14 26,46 18,38" fill="#cbd5e1" stroke="${accent}" stroke-width="1.8"/>
    <line x1="14" y1="34" x2="30" y2="50" stroke="${accent}" stroke-width="3.4" stroke-linecap="round"/>
    <line x1="11" y1="53" x2="22" y2="42" stroke="#78350f" stroke-width="4.2" stroke-linecap="round"/>
    <circle cx="10" cy="54" r="3" fill="${accent}"/>
  </svg>`;
}
