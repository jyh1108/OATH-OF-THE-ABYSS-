/**
 * OATH OF THE ABYSS — 초고속 단일 스프라이트 시트 UI 아이콘 엔진 (v1.22)
 * - 42종 UI 아이콘을 단 1장(ui_icons_sheet.webp, ~130KB)의 스프라이트 시트로 묶어 HTTP 요청 42회 -> 1회로 축소
 * - 전 화면(로비 · 던전 · 지도 · 전투 · 인벤토리 · 하이드아웃 · 상점 · 모달) 이모지를 0ms 즉시 렌더링
 */

const SHEET_COLS = 7;
const SHEET_ROWS = 6;
const SHEET_SRC = "./assets/icons/ui_icons_sheet.webp";

export const UI_ICON_SHEET_POS = {
  hp: [0, 0],
  torch: [1, 0],
  map: [2, 0],
  deck: [3, 0],
  bag: [4, 0],
  stash: [5, 0],
  lock: [6, 0],
  portal: [0, 1],
  chest: [1, 1],
  loot: [2, 1],
  attack: [3, 1],
  shield: [4, 1],
  energy: [5, 1],
  campfire: [6, 1],
  anvil: [0, 2],
  orb: [1, 2],
  skull: [2, 2],
  crown: [3, 2],
  poison: [4, 2],
  bleed: [5, 2],
  castle: [6, 2],
  arena: [0, 3],
  tree: [1, 3],
  scroll: [2, 3],
  sparkle: [3, 3],
  warning: [4, 3],
  target: [5, 3],
  evade: [6, 3],
  blast: [0, 4],
  stairs: [1, 4],
  gold: [2, 4],
  merchant: [3, 4],
  refresh: [4, 4],
  card_remove: [5, 4],
  training: [6, 4],
  potion: [0, 5],
  torch_oil: [1, 5],
  mat_scrap_iron: [2, 5],
  mat_ash_timber: [3, 5],
  mat_crypt_herb: [4, 5],
  mat_ember_core: [5, 5],
  mat_abyss_shard: [6, 5]
};

const FILE_TO_ICON_KEY = {
  "icon_hp.png": "hp",
  "icon_torch.png": "torch",
  "icon_map.png": "map",
  "icon_deck.png": "deck",
  "icon_bag.png": "bag",
  "icon_stash.png": "stash",
  "icon_lock.png": "lock",
  "icon_portal.png": "portal",
  "icon_chest.png": "chest",
  "icon_loot.png": "loot",
  "icon_attack.png": "attack",
  "icon_shield.png": "shield",
  "icon_energy.png": "energy",
  "icon_campfire.png": "campfire",
  "icon_anvil.png": "anvil",
  "icon_orb.png": "orb",
  "icon_skull.png": "skull",
  "icon_crown.png": "crown",
  "icon_poison.png": "poison",
  "icon_bleed.png": "bleed",
  "icon_castle.png": "castle",
  "icon_arena.png": "arena",
  "icon_tree.png": "tree",
  "icon_scroll.png": "scroll",
  "icon_sparkle.png": "sparkle",
  "icon_warning.png": "warning",
  "icon_target.png": "target",
  "icon_evade.png": "evade",
  "icon_blast.png": "blast",
  "icon_stairs.png": "stairs",
  "icon_gold.png": "gold",
  "icon_merchant.png": "merchant",
  "icon_refresh.png": "refresh",
  "icon_card_remove.png": "card_remove",
  "icon_training.png": "training",
  "loot_potion.png": "potion",
  "loot_torch_oil.png": "torch_oil",
  "mat_scrap_iron.png": "mat_scrap_iron",
  "mat_ash_timber.png": "mat_ash_timber",
  "mat_crypt_herb.png": "mat_crypt_herb",
  "mat_ember_core.png": "mat_ember_core",
  "mat_abyss_shard.png": "mat_abyss_shard"
};

export const UI_ICON_FILES = {
  hp: "icon_hp.png",
  torch: "icon_torch.png",
  map: "icon_map.png",
  deck: "icon_deck.png",
  bag: "icon_bag.png",
  stash: "icon_stash.png",
  lock: "icon_lock.png",
  portal: "icon_portal.png",
  chest: "icon_chest.png",
  loot: "icon_loot.png",
  attack: "icon_attack.png",
  shield: "icon_shield.png",
  energy: "icon_energy.png",
  campfire: "icon_campfire.png",
  anvil: "icon_anvil.png",
  orb: "icon_orb.png",
  skull: "icon_skull.png",
  crown: "icon_crown.png",
  poison: "icon_poison.png",
  bleed: "icon_bleed.png",
  castle: "icon_castle.png",
  arena: "icon_arena.png",
  tree: "icon_tree.png",
  scroll: "icon_scroll.png",
  sparkle: "icon_sparkle.png",
  warning: "icon_warning.png",
  target: "icon_target.png",
  evade: "icon_evade.png",
  blast: "icon_blast.png",
  stairs: "icon_stairs.png",
  gold: "icon_gold.png",
  merchant: "icon_merchant.png",
  refresh: "icon_refresh.png",
  card_remove: "icon_card_remove.png",
  training: "icon_training.png",
  potion: "loot_potion.png",
  torch_oil: "loot_torch_oil.png",
  mat_scrap_iron: "mat_scrap_iron.png",
  mat_ash_timber: "mat_ash_timber.png",
  mat_crypt_herb: "mat_crypt_herb.png",
  mat_ember_core: "mat_ember_core.png",
  mat_abyss_shard: "mat_abyss_shard.png"
};

export const FACILITY_ICON_KEYS = {
  brazier: "campfire",
  forge: "anvil",
  alchemy: "potion",
  vault: "stash",
  altar: "orb",
  safebox: "lock"
};

const EMOJI_TO_ICON_KEY = {
  "❤️": "hp",
  "❤": "hp",
  "💚": "hp",
  "🔥": "torch",
  "🕯️": "torch",
  "🕯": "torch",
  "🗺️": "map",
  "🗺": "map",
  "🧭": "map",
  "🃏": "deck",
  "🎒": "bag",
  "📦": "stash",
  "🔒": "lock",
  "🔓": "lock",
  "🌀": "portal",
  "🧰": "chest",
  "🎁": "loot",
  "⚔️": "attack",
  "⚔": "attack",
  "🗡️": "attack",
  "🗡": "attack",
  "🪓": "attack",
  "🏹": "attack",
  "🛡️": "shield",
  "🛡": "shield",
  "🥋": "shield",
  "⚡": "energy",
  "⚒️": "anvil",
  "⚒": "anvil",
  "🔨": "anvil",
  "🛠️": "anvil",
  "🛠": "anvil",
  "🏗️": "anvil",
  "🏗": "anvil",
  "⛏️": "anvil",
  "⛏": "anvil",
  "🔮": "orb",
  "💀": "skull",
  "👑": "crown",
  "☠️": "poison",
  "☠": "poison",
  "🩸": "bleed",
  "🏰": "castle",
  "🏛️": "arena",
  "🏛": "arena",
  "🌳": "tree",
  "📜": "scroll",
  "✨": "sparkle",
  "⭐": "sparkle",
  "⚠️": "warning",
  "⚠": "warning",
  "🎯": "target",
  "💨": "evade",
  "🏃": "evade",
  "💥": "blast",
  "💢": "blast",
  "💰": "gold",
  "⚖️": "merchant",
  "⚖": "merchant",
  "🔄": "refresh",
  "✂️": "card_remove",
  "✂": "card_remove",
  "🧪": "potion",
  "🔩": "mat_scrap_iron",
  "🪵": "mat_ash_timber",
  "🌿": "mat_crypt_herb",
  "💠": "mat_abyss_shard"
};

function resolveSpriteKey(iconKeyOrFile) {
  if (!iconKeyOrFile) return null;
  if (UI_ICON_SHEET_POS[iconKeyOrFile]) return iconKeyOrFile;
  if (FILE_TO_ICON_KEY[iconKeyOrFile]) return FILE_TO_ICON_KEY[iconKeyOrFile];
  const base = String(iconKeyOrFile).split("/").pop();
  return FILE_TO_ICON_KEY[base] || null;
}

function spritePosStyle(key) {
  const pos = UI_ICON_SHEET_POS[key];
  if (!pos) return "";
  const [c, r] = pos;
  const xPct = ((c / (SHEET_COLS - 1)) * 100).toFixed(4);
  const yPct = ((r / (SHEET_ROWS - 1)) * 100).toFixed(4);
  return `background-position:${xPct}% ${yPct}%;`;
}

function escAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

let sheetPreloaded = false;
export function preloadUiIconSheet() {
  if (sheetPreloaded || typeof Image === "undefined") return;
  sheetPreloaded = true;
  const img = new Image();
  if ("fetchPriority" in img) img.fetchPriority = "high";
  img.decoding = "async";
  img.src = SHEET_SRC;
}

/**
 * 지정된 키의 단일 스프라이트 시트 UI 아이콘 마크업 반환 (0ms 즉시 렌더)
 */
export function uiIconHtml(iconKey, { size = "md", alt = "", fallback = "", extraClass = "" } = {}) {
  const resolvedKey = resolveSpriteKey(iconKey);
  if (resolvedKey) {
    const cls = ["ui-ico", "ui-ico-sprite", `ui-ico-${size}`, extraClass].filter(Boolean).join(" ");
    const aria = alt ? `role="img" aria-label="${escAttr(alt)}"` : 'aria-hidden="true"';
    return `<span class="${cls}" style="${spritePosStyle(resolvedKey)}" ${aria}></span>`;
  }
  const file = UI_ICON_FILES[iconKey] || iconKey;
  if (!file) return fallback || "";
  const src = file.startsWith("./") || file.startsWith("/") ? file : `./assets/icons/${file}`;
  const cls = ["ui-ico", `ui-ico-${size}`, extraClass].filter(Boolean).join(" ");
  return `<img class="${cls}" src="${escAttr(src)}" alt="${escAttr(alt)}" draggable="false" />`;
}

export function renderFacilityIconHtml(fac, size = "lg") {
  if (!fac) return "";
  const key = FACILITY_ICON_KEYS[fac.id] || "castle";
  return uiIconHtml(key, { size, alt: fac.name || "", fallback: fac.icon || "" });
}

const SORTED_EMOJI_KEYS = Object.keys(EMOJI_TO_ICON_KEY).sort((a, b) => b.length - a.length);
const EMOJI_SPLIT_RE = new RegExp(
  `(${SORTED_EMOJI_KEYS.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
  "g"
);

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "TEXTAREA",
  "INPUT",
  "SELECT",
  "OPTION",
  "SVG",
  "CANVAS",
  "NOSCRIPT",
  "CODE",
  "PRE"
]);

function shouldSkipElement(el) {
  let cur = el;
  while (cur && cur.nodeType === 1) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (
      cur.classList &&
      (cur.classList.contains("ui-ico") ||
        cur.classList.contains("ui-ico-fb") ||
        cur.classList.contains("ho3-png-fb") ||
        cur.classList.contains("cb-potion-ico-fb") ||
        cur.classList.contains("belt-empty-ico"))
    ) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function createSpriteSpanNode(iconKey) {
  const span = document.createElement("span");
  span.className = "ui-ico ui-ico-sprite ui-ico-inline";
  const pos = UI_ICON_SHEET_POS[iconKey];
  if (pos) {
    const [c, r] = pos;
    span.style.backgroundPosition = `${((c / (SHEET_COLS - 1)) * 100).toFixed(4)}% ${((r / (SHEET_ROWS - 1)) * 100).toFixed(4)}%`;
  }
  span.setAttribute("aria-hidden", "true");
  return span;
}

export function upgradeUiEmojisInElement(rootEl) {
  if (!rootEl || rootEl.nodeType !== 1) return;
  if (shouldSkipElement(rootEl)) return;

  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
  const targets = [];
  let node;
  while ((node = walker.nextNode())) {
    const text = node.nodeValue;
    if (!text || text.length === 0) continue;
    EMOJI_SPLIT_RE.lastIndex = 0;
    if (!EMOJI_SPLIT_RE.test(text)) continue;
    const parent = node.parentElement;
    if (!parent || shouldSkipElement(parent)) continue;
    targets.push(node);
  }

  for (const textNode of targets) {
    const text = textNode.nodeValue;
    if (!text || !textNode.parentNode) continue;
    const parts = text.split(EMOJI_SPLIT_RE);
    if (parts.length <= 1) continue;
    const frag = document.createDocumentFragment();
    for (const part of parts) {
      if (!part) continue;
      const key = EMOJI_TO_ICON_KEY[part];
      if (key && UI_ICON_SHEET_POS[key]) {
        frag.appendChild(createSpriteSpanNode(key));
      } else {
        frag.appendChild(document.createTextNode(part));
      }
    }
    textNode.parentNode.replaceChild(frag, textNode);
  }
}

let observerInstalled = false;
const pendingNodes = new Set();
let flushScheduled = false;

function flushPendingUpgrades() {
  flushScheduled = false;
  const list = Array.from(pendingNodes);
  pendingNodes.clear();
  for (const el of list) {
    if (el && el.isConnected) {
      upgradeUiEmojisInElement(el);
    }
  }
}

export function installGlobalUiIconObserver() {
  if (observerInstalled || typeof document === "undefined" || !document.body) return;
  observerInstalled = true;
  preloadUiIconSheet();
  upgradeUiEmojisInElement(document.body);

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "childList") {
        for (const added of m.addedNodes) {
          if (added.nodeType === 1) {
            if (added.classList && added.classList.contains("ui-ico")) continue;
            pendingNodes.add(added);
          } else if (added.nodeType === 3 && added.parentElement) {
            pendingNodes.add(added.parentElement);
          }
        }
      } else if (m.type === "characterData" && m.target && m.target.parentElement) {
        pendingNodes.add(m.target.parentElement);
      }
    }
    if (pendingNodes.size > 0 && !flushScheduled) {
      flushScheduled = true;
      queueMicrotask(flushPendingUpgrades);
    }
  });

  observer.observe(document.body, {
    childList: true,
    characterData: true,
    subtree: true
  });
}
