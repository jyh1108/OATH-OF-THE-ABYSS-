/**
 * OATH OF THE ABYSS — 통합 고딕 투명 PNG UI 아이콘 렌더러 & 자동 업그레이더 (v1.21)
 * - 전 화면(로비 · 던전 · 지도 · 전투 · 인벤토리 · 하이드아웃 · 상점 · 모달)의 이모지를 192×192 투명 PNG 아이콘으로 통일
 * - 이미지 로드 실패 시 원본 이모지로 자동 폴백 (안전성 보장)
 */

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

const EMOJI_TO_ICON_FILE = {
  "❤️": "icon_hp.png",
  "❤": "icon_hp.png",
  "💚": "icon_hp.png",
  "🔥": "icon_torch.png",
  "🕯️": "icon_torch.png",
  "🕯": "icon_torch.png",
  "🗺️": "icon_map.png",
  "🗺": "icon_map.png",
  "🧭": "icon_map.png",
  "🃏": "icon_deck.png",
  "🎒": "icon_bag.png",
  "📦": "icon_stash.png",
  "🔒": "icon_lock.png",
  "🔓": "icon_lock.png",
  "🌀": "icon_portal.png",
  "🧰": "icon_chest.png",
  "🎁": "icon_loot.png",
  "⚔️": "icon_attack.png",
  "⚔": "icon_attack.png",
  "🗡️": "icon_attack.png",
  "🗡": "icon_attack.png",
  "🪓": "icon_attack.png",
  "🏹": "icon_attack.png",
  "🛡️": "icon_shield.png",
  "🛡": "icon_shield.png",
  "🥋": "icon_shield.png",
  "⚡": "icon_energy.png",
  "⚒️": "icon_anvil.png",
  "⚒": "icon_anvil.png",
  "🔨": "icon_anvil.png",
  "🛠️": "icon_anvil.png",
  "🛠": "icon_anvil.png",
  "🏗️": "icon_anvil.png",
  "🏗": "icon_anvil.png",
  "⛏️": "icon_anvil.png",
  "⛏": "icon_anvil.png",
  "🔮": "icon_orb.png",
  "💀": "icon_skull.png",
  "👑": "icon_crown.png",
  "☠️": "icon_poison.png",
  "☠": "icon_poison.png",
  "🩸": "icon_bleed.png",
  "🏰": "icon_castle.png",
  "🏛️": "icon_arena.png",
  "🏛": "icon_arena.png",
  "🌳": "icon_tree.png",
  "📜": "icon_scroll.png",
  "✨": "icon_sparkle.png",
  "⭐": "icon_sparkle.png",
  "⚠️": "icon_warning.png",
  "⚠": "icon_warning.png",
  "🎯": "icon_target.png",
  "💨": "icon_evade.png",
  "🏃": "icon_evade.png",
  "💥": "icon_blast.png",
  "💢": "icon_blast.png",
  "💰": "icon_gold.png",
  "⚖️": "icon_merchant.png",
  "⚖": "icon_merchant.png",
  "🔄": "icon_refresh.png",
  "✂️": "icon_card_remove.png",
  "✂": "icon_card_remove.png",
  "🧪": "loot_potion.png",
  "🔩": "mat_scrap_iron.png",
  "🪵": "mat_ash_timber.png",
  "🌿": "mat_crypt_herb.png",
  "💠": "mat_abyss_shard.png"
};

function escAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * 지정된 키의 투명 PNG UI 아이콘 마크업 반환
 */
export function uiIconHtml(iconKey, { size = "md", alt = "", fallback = "", extraClass = "" } = {}) {
  const file = UI_ICON_FILES[iconKey] || iconKey;
  if (!file) return fallback || "";
  const src = file.startsWith("./") || file.startsWith("/") ? file : `./assets/icons/${file}`;
  const cls = ["ui-ico", `ui-ico-${size}`, extraClass].filter(Boolean).join(" ");
  if (fallback) {
    return `<img class="${cls}" src="${escAttr(src)}" alt="${escAttr(alt)}" draggable="false" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline';" /><span class="ui-ico-fb" style="display:none;" aria-hidden="true">${fallback}</span>`;
  }
  return `<img class="${cls}" src="${escAttr(src)}" alt="${escAttr(alt)}" draggable="false" />`;
}

export function renderFacilityIconHtml(fac, size = "lg") {
  if (!fac) return "";
  const key = FACILITY_ICON_KEYS[fac.id] || "castle";
  return uiIconHtml(key, { size, alt: fac.name || "", fallback: fac.icon || "" });
}

// 긴 문자열 우선 매칭 (Variation Selector \uFE0F 포함형 먼저 매칭)
const SORTED_EMOJI_KEYS = Object.keys(EMOJI_TO_ICON_FILE).sort((a, b) => b.length - a.length);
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
    if (cur.classList && (cur.classList.contains("ui-ico-fb") || cur.classList.contains("ho3-png-fb") || cur.classList.contains("cb-potion-ico-fb") || cur.classList.contains("belt-empty-ico"))) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function createIconImgNode(emoji, file) {
  const img = document.createElement("img");
  img.className = "ui-ico ui-ico-inline";
  img.src = `./assets/icons/${file}`;
  img.alt = "";
  img.draggable = false;
  img.setAttribute("aria-hidden", "true");
  img.onerror = function onIconErr() {
    if (this.parentNode) {
      this.parentNode.replaceChild(document.createTextNode(emoji), this);
    }
  };
  return img;
}

/**
 * 대상 DOM 트리 내부의 이모지 텍스트 노드를 투명 PNG <img>로 안전 치환
 */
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
      const mapped = EMOJI_TO_ICON_FILE[part];
      if (mapped) {
        frag.appendChild(createIconImgNode(part, mapped));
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

/**
 * 전역 MutationObserver 1회 설치 — 모든 동적 렌더링 직후 마이크로태스크로 이모지 → PNG 자동 승격
 */
export function installGlobalUiIconObserver() {
  if (observerInstalled || typeof document === "undefined" || !document.body) return;
  observerInstalled = true;

  upgradeUiEmojisInElement(document.body);

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "childList") {
        for (const added of m.addedNodes) {
          if (added.nodeType === 1) {
            if (added.tagName === "IMG" && added.classList && added.classList.contains("ui-ico")) continue;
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
