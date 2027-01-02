import { RARITY_META } from "../engine/cardRewards.js";
import {
  renderCardArtSvg,
  renderCardRarityGemSvg,
  renderCombatArenaBg,
  renderHeroCombatArt,
  renderEnemyCombatArt
} from "./combatArt.js";
import {
  bindCombatCardInteractions,
  detachCardInteraction
} from "./cardInteraction.js";
import { fitCardsInContainer } from "./cardTextFit.js";
import { playCombatFxSequence, clearCombatFxTimers, syncVfxCanvasLoop } from "./combatFx.js";
import { bindHeroLayerLoaders } from "./heroLayerRenderer.js";
import { mountModularCanvases } from "./modularCharacterBridge.js";
import { soundFx } from "../soundFx.js";

let lastRenderedCombat = null;
let prevHandUids = new Set();
let lastFleeFailToastSeq = 0;

function formatShortCardBlockReason(reason = "") {
  const r = String(reason || "");
  if (r.includes("행동력")) return "⚡ 행동력 부족";
  if (r.includes("너무 가까움")) return "🎯 너무 가까움";
  if (r.includes("사거리")) return "🎯 사거리 밖";
  if (r.includes("횃불")) return "🔥 횃불 부족";
  if (r.includes("전투 종료")) return "전투 종료";
  return r ? r.slice(0, 12) : "사용 불가";
}
let lastPlayedFxSeq = 0;
let logDrawerOpen = false;
let tileInspectedUidMap = new Map();
let victoryDyingUids = new Set();

export function detachCombatListeners() {
  clearCombatFxTimers(true);
  detachCardInteraction();
}

export function toggleCombatLogDrawer(root) {
  const drawer = root && root.querySelector("#cb-log-drawer");
  if (!drawer) return false;
  logDrawerOpen = !logDrawerOpen;
  drawer.classList.toggle("hidden", !logDrawerOpen);
  return logDrawerOpen;
}

const STACK_BADGES = ["①", "②", "③"];

function renderIntentOverhead(intent, enemy, visible, stackIdx = -1) {
  const badgeHtml =
    stackIdx >= 0
      ? `<span class="stack-num-badge idx-${stackIdx}">${STACK_BADGES[stackIdx] || stackIdx + 1}</span>`
      : "";

  if (!visible) {
    return `
      <div class="intent-overhead obscured ${stackIdx >= 0 ? "is-compact-intent" : ""}" title="횃불 30% 이하로 적 의도가 숨겨졌습니다">
        ${badgeHtml}
        <span class="intent-icon">👁️‍🗨️</span>
        <div class="intent-vals">
          <strong>???</strong>
          <span class="intent-sub">은폐</span>
        </div>
      </div>
    `;
  }

  const hasDmg = Boolean(intent.damage && intent.damage > 0);
  const dmg = hasDmg ? (enemy.weak > 0 ? Math.max(1, Math.floor(intent.damage * 0.75)) : intent.damage) : 0;
  const hitCount = Math.max(1, intent.hits || 1);
  const hasBlock = Boolean(intent.block && intent.block > 0);
  const rangeStr = `${intent.minRange}~${intent.maxRange}칸`;

  return `
    <div class="intent-overhead ${intent.phase2Only ? "is-boss-special-intent" : ""} ${stackIdx >= 0 ? "is-compact-intent" : ""}" title="${enemy.name} · ${intent.name} (사거리 ${rangeStr})">
      ${badgeHtml}
      ${
        hasBlock
          ? `
        <div class="intent-pill block">
          <span class="intent-ico">🛡️</span>
          <div class="intent-num-col">
            <strong>${intent.block}</strong>
            <span>${hasDmg ? "방어" : intent.name}</span>
          </div>
        </div>
        ${hasDmg ? `<span class="intent-slash">/</span>` : ""}
      `
          : ""
      }
      ${
        hasDmg
          ? `
        <div class="intent-pill attack">
          <span class="intent-ico">${intent.phase2Only ? "👑" : intent.damageKind === "magic" ? "🔮" : "⚔️"}</span>
          <div class="intent-num-col">
            <strong>${dmg}${hitCount > 1 ? `×${hitCount}` : ""}${enemy.weak > 0 ? "↓" : ""}</strong>
            <span>${intent.name}</span>
          </div>
        </div>
      `
          : ""
      }
      ${hasDmg ? `<span class="intent-range-tag">${rangeStr}</span>` : ""}
    </div>
  `;
}

function escapeAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildStatusShapeSvg(shape, fill, stroke) {
  switch (shape) {
    case "tri-up":
      return `<svg class="st-shape-svg" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,2.5 22,20.5 2,20.5" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/></svg>`;
    case "tri-down":
      return `<svg class="st-shape-svg" viewBox="0 0 24 24" aria-hidden="true"><polygon points="2,3.5 22,3.5 12,21.5" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/></svg>`;
    case "diamond":
      return `<svg class="st-shape-svg" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,2 22,12 12,22 2,12" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/></svg>`;
    case "hex":
      return `<svg class="st-shape-svg" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/></svg>`;
    case "shield":
      return `<svg class="st-shape-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M4,3.5 H20 L18.5,14.5 Q12,21.5 5.5,14.5 Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/></svg>`;
    case "star":
      return `<svg class="st-shape-svg" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,1.8 14.9,7.6 21.4,8.6 16.7,13.2 17.8,19.8 12,16.7 6.2,19.8 7.3,13.2 2.6,8.6 9.1,7.6" fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
    case "target":
      return `<svg class="st-shape-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="${fill}" stroke="${stroke}" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="${stroke}" stroke-width="1.4"/></svg>`;
    case "circle":
    default:
      return `<svg class="st-shape-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="${fill}" stroke="${stroke}" stroke-width="2"/></svg>`;
  }
}

/**
 * 머리 위 기하학 도형 버프/디버프 스트립 (클릭 시 상세 설명 팝오버 표시)
 */
function renderOverheadStatusShapes(unit, isPlayer, compact = false) {
  const entries = [];
  // 방어도(Block)도 머리 위 사파이어 방패 도형으로 통합 표시 (클릭 시 설명 표시 · 발밑 HP바 충돌 제거)
  if (unit.block > 0) {
    entries.push({
      key: "block",
      kind: "buff",
      shape: "shield",
      fill: unit.retainBlock ? "#b45309" : "#1d4ed8",
      stroke: unit.retainBlock ? "#fde047" : "#93c5fd",
      val: `${unit.block}`,
      name: unit.retainBlock ? `철옹성 방어도 (${unit.block})` : `방어도 (${unit.block})`,
      desc: unit.retainBlock
        ? `다음 적의 공격 피해를 ${unit.block}만큼 흡수합니다. [철옹성] 효과로 턴이 끝나도 유지됩니다!`
        : `다음 적의 공격 피해를 ${unit.block}만큼 대신 흡수합니다. 턴 시작 시 초기화됩니다.`
    });
  }
  if (isPlayer && unit.retainBlock) {
    entries.push({
      key: "retainBlock",
      kind: "buff",
      shape: "hex",
      fill: "#854d0e",
      stroke: "#fef08a",
      val: "∞",
      name: "철옹성 (방어도 유지)",
      desc: "이번 전투 동안 턴이 끝나도 방어도가 사라지지 않고 계속 누적·유지됩니다."
    });
  }
  if (isPlayer) {
    if (unit.strength > 0) {
      entries.push({
        key: "strength",
        kind: "buff",
        shape: "tri-up",
        fill: "#991b1b",
        stroke: "#fca5a5",
        val: `${unit.strength}`,
        name: `힘 (${unit.strength})`,
        desc: `모든 공격 카드의 기본 피해가 +${unit.strength} 증가합니다.`
      });
    }
    if (unit.thorns > 0) {
      entries.push({
        key: "thorns",
        kind: "buff",
        shape: "star",
        fill: "#9a3412",
        stroke: "#fdba74",
        val: `${unit.thorns}`,
        name: `가시 반격 (${unit.thorns})`,
        desc: `적의 공격을 받을 때마다 공격한 적에게 ${unit.thorns} 반격 피해를 줍니다.`
      });
    }
    if (unit.stealth > 0) {
      entries.push({
        key: "stealth",
        kind: "buff",
        shape: "circle",
        fill: "#312e81",
        stroke: "#c4b5fd",
        val: `${unit.stealth}`,
        name: `은신 (${unit.stealth}회)`,
        desc: `적의 공격 ${unit.stealth}회를 완전히 회피합니다. 은신 연계 카드의 추가 피해가 발동합니다.`
      });
    }
    if ((unit.aetherCounter || 0) > 0) {
      entries.push({
        key: "aetherCounter",
        kind: "buff",
        shape: "hex",
        fill: "#164e63",
        stroke: "#67e8f9",
        val: `${unit.aetherCounter}`,
        name: `에테르 거울 (${unit.aetherCounter}회)`,
        desc: `적의 공격을 받으면 반격해 공격한 적을 1칸 밀쳐내고 룬 충전 +2를 얻습니다.`
      });
    }
    if ((unit.nextRuneAttackBonus || 0) > 0) {
      entries.push({
        key: "nextRuneAttackBonus",
        kind: "buff",
        shape: "tri-up",
        fill: "#312e81",
        stroke: "#a5b4fc",
        val: `+${unit.nextRuneAttackBonus}`,
        name: `공허의 프리즘 (+${unit.nextRuneAttackBonus})`,
        desc: `이번 턴 다음에 사용하는 룬 소모 또는 과충전 공격의 추가 피해가 +${unit.nextRuneAttackBonus} 증가합니다.`
      });
    }
    if (unit.doubleNextAttack) {
      entries.push({
        key: "doubleNextAttack",
        kind: "buff",
        shape: "hex",
        fill: "#92400e",
        stroke: "#fde047",
        val: "2×",
        name: "다음 공격 2배",
        desc: "이번 전투에서 다음에 사용하는 공격 카드의 피해량이 2배로 증폭됩니다."
      });
    }
    if ((unit.nextAttackPctBonus || 0) > 0) {
      const pctNum = Math.round(unit.nextAttackPctBonus * 100);
      entries.push({
        key: "nextAttackPctBonus",
        kind: "buff",
        shape: "hex",
        fill: "#92400e",
        stroke: "#fde047",
        val: `+${pctNum}%`,
        name: `칼날 집중 (+${pctNum}%)`,
        desc: `이번 턴 다음에 사용하는 공격 카드의 피해가 +${pctNum}% (최소 +4) 증폭됩니다.`
      });
    }
    if (unit.bonusNextAttack > 0) {
      entries.push({
        key: "bonusNextAttack",
        kind: "buff",
        shape: "tri-up",
        fill: "#a16207",
        stroke: "#fef08a",
        val: `+${unit.bonusNextAttack}`,
        name: `다음 공격 강화 (+${unit.bonusNextAttack})`,
        desc: `다음에 사용하는 공격 카드의 피해가 +${unit.bonusNextAttack} 증가합니다.`
      });
    }
    if ((unit.heavyWindupDiscount || 0) > 0 || (unit.heavyWindupBonus || 0) > 0) {
      entries.push({
        key: "heavyWindup",
        kind: "buff",
        shape: "star",
        fill: "#b45309",
        stroke: "#fde047",
        val: `-${unit.heavyWindupDiscount || 0}`,
        name: `강철 예비 동작 (2코+ 비용 -${unit.heavyWindupDiscount || 0} / 피해 +${unit.heavyWindupBonus || 0})`,
        desc: `다음에 사용하는 2코스트 이상 공격 카드의 비용이 ${unit.heavyWindupDiscount || 0} 감소하고 피해가 +${unit.heavyWindupBonus || 0} 증가합니다.`
      });
    }
    if (unit.poisonCoat > 0) {
      entries.push({
        key: "poisonCoat",
        kind: "buff",
        shape: "hex",
        fill: "#166534",
        stroke: "#bef264",
        val: `+${unit.poisonCoat}`,
        name: `맹독 코팅 (+${unit.poisonCoat})`,
        desc: `공격 카드 사용 시 적에게 중독 ${unit.poisonCoat}을(를) 추가로 부여합니다.`
      });
    }
    if ((unit.extraLowCostHits || 0) > 0) {
      entries.push({
        key: "extraLowCostHits",
        kind: "buff",
        shape: "diamond",
        fill: "#4c1d95",
        stroke: "#d8b4fe",
        val: `+${unit.extraLowCostHits}타`,
        name: `그림자 춤 (+${unit.extraLowCostHits}타)`,
        desc: `이번 턴 다음에 사용하는 0~1코스트 공격 카드의 타격 횟수가 +${unit.extraLowCostHits}회 증가합니다.`
      });
    }
    if ((unit.decoyCounter || 0) > 0) {
      entries.push({
        key: "decoyCounter",
        kind: "buff",
        shape: "circle",
        fill: "#3b0764",
        stroke: "#c084fc",
        val: `${unit.decoyCounter}`,
        name: `그림자 분신 (${unit.decoyCounter}회)`,
        desc: `적의 공격을 받으면 분신이 터져 공격한 적에게 중독 +2 & 약화 1턴을 반격합니다.`
      });
    }
    if ((unit.nextAttackPoisonBonus || 0) > 0) {
      entries.push({
        key: "nextAttackPoisonBonus",
        kind: "buff",
        shape: "hex",
        fill: "#14532d",
        stroke: "#bef264",
        val: `☠+${unit.nextAttackPoisonBonus}`,
        name: `레이피어 응수 (독 +${unit.nextAttackPoisonBonus})`,
        desc: `이번 턴 다음 1~2칸 공격 카드에 중독 +${unit.nextAttackPoisonBonus}을(를) 추가로 부여합니다.`
      });
    }
    if (unit.permPoisonCoat > 0 || unit.permDrawBonus > 0) {
      entries.push({
        key: "nightShroud",
        kind: "buff",
        shape: "star",
        fill: "#3b0764",
        stroke: "#a3e635",
        val: `+${unit.permPoisonCoat || unit.permDrawBonus}`,
        name: `칠흑의 장막 (드로우 +${unit.permDrawBonus || 0} / 독 +${unit.permPoisonCoat || 0})`,
        desc: `이번 전투 동안 매 턴 카드 +${unit.permDrawBonus || 0}장 추가 드로우 및 모든 공격에 중독 +${unit.permPoisonCoat || 0} 부여.`
      });
    }
    if (unit.smiteBuffTurns > 0 && unit.smiteBuffBonus > 0) {
      entries.push({
        key: "smiteBuff",
        kind: "buff",
        shape: "tri-up",
        fill: "#b45309",
        stroke: "#fef08a",
        val: `+${unit.smiteBuffBonus}`,
        name: `강타 (+${unit.smiteBuffBonus} · ${unit.smiteBuffTurns}턴)`,
        desc: `앞으로 ${unit.smiteBuffTurns}턴 동안 모든 공격 카드의 피해가 +${unit.smiteBuffBonus} 증가합니다. [천벌의 망치] 피해 1.5배 발동!`
      });
    }
    if (unit.divineProtection > 0) {
      entries.push({
        key: "divineProtection",
        kind: "buff",
        shape: "shield",
        fill: "#a16207",
        stroke: "#fef9c3",
        val: `${unit.divineProtection}`,
        name: `신의 가호 (${unit.divineProtection}회)`,
        desc: `앞으로 적의 공격 ${unit.divineProtection}회의 피해를 50% 반감시켜 받아냅니다.`
      });
    }
    if (unit.divineProtectionTurns > 0) {
      entries.push({
        key: "divineProtectionTurns",
        kind: "buff",
        shape: "shield",
        fill: "#b45309",
        stroke: "#fef08a",
        val: `${unit.divineProtectionTurns}T`,
        name: `신의 은총 (${unit.divineProtectionTurns}턴)`,
        desc: `이번 적 턴 동안 받는 모든 적 공격의 피해를 50% 반감시켜 받아냅니다.`
      });
    }
    if (unit.permSanctuaryHeal > 0 || unit.permSanctuaryTorch > 0) {
      entries.push({
        key: "sanctuaryAura",
        kind: "buff",
        shape: "hex",
        fill: "#713f12",
        stroke: "#fde047",
        val: `+${unit.permSanctuaryHeal}`,
        name: `성역의 대성당 (힐 +${unit.permSanctuaryHeal} / 횃불 +${unit.permSanctuaryTorch}%)`,
        desc: `이번 전투 동안 매 턴 시작 시 체력을 ${unit.permSanctuaryHeal} 회복하고 횃불을 ${unit.permSanctuaryTorch}% 복원합니다.`
      });
    }
    if (unit.siegeLoad > 0) {
      entries.push({
        key: "siegeLoad",
        kind: "buff",
        shape: "diamond",
        fill: "#9a3412",
        stroke: "#fed7aa",
        val: `${unit.siegeLoad}`,
        name: `공성 장전 (${unit.siegeLoad}회)`,
        desc: `다음 원거리 공격 ${unit.siegeLoad}회의 피해가 크게 증가(+8 / 양손석궁 +10)하고 적 방어도를 완전히 무시합니다.`
      });
    }
    if ((unit.nextRangedExtraHits || 0) > 0) {
      entries.push({
        key: "nextRangedExtraHits",
        kind: "buff",
        shape: "tri-up",
        fill: "#0f766e",
        stroke: "#5eead4",
        val: `+${unit.nextRangedExtraHits}타`,
        name: `바람의 시위 (+${unit.nextRangedExtraHits}타)`,
        desc: `이번 턴 다음에 사용하는 원거리 공격 카드의 타격 횟수가 +${unit.nextRangedExtraHits}회 증가합니다.`
      });
    }
    if ((unit.hunterTrapCounter || 0) > 0) {
      entries.push({
        key: "hunterTrapCounter",
        kind: "buff",
        shape: "hex",
        fill: "#115e59",
        stroke: "#99f6e4",
        val: `${unit.hunterTrapCounter}`,
        name: `사냥꾼의 덫 (${unit.hunterTrapCounter}회)`,
        desc: `적의 공격을 받으면 덫이 발동해 공격한 적을 1칸 밀쳐내고 표식 +1회를 부여합니다.`
      });
    }
    if (unit.permHawkMark > 0 || unit.permRangedBonus > 0) {
      entries.push({
        key: "hawkEye",
        kind: "buff",
        shape: "target",
        fill: "#065f46",
        stroke: "#6ee7b7",
        val: `+${unit.permRangedBonus || unit.permHawkMark}`,
        name: `매의 눈 (표식 +${unit.permHawkMark || 0} / 원거리 +${unit.permRangedBonus || 0})`,
        desc: `이번 전투 동안 매 턴 시작 시 무작위 적에게 표식 +${unit.permHawkMark || 0}을 부여하고 모든 원거리 공격 피해가 +${unit.permRangedBonus || 0} 증가합니다.`
      });
    }
    if (unit.rage > 0) {
      entries.push({
        key: "rage",
        kind: "buff",
        shape: "tri-up",
        fill: "#9f1239",
        stroke: "#fda4af",
        val: `+${unit.rage}`,
        name: `광폭 (${unit.rage}/${unit.maxRage || 8})`,
        desc: `이번 전투 동안 모든 공격 카드의 피해가 +${unit.rage} 증가합니다. (최대 ${unit.maxRage || 8}스택)`
      });
    }
    if ((unit.bloodCounter || 0) > 0) {
      entries.push({
        key: "bloodCounter",
        kind: "buff",
        shape: "diamond",
        fill: "#881337",
        stroke: "#fb7185",
        val: `${unit.bloodCounter}`,
        name: `피의 반격 (${unit.bloodCounter}회)`,
        desc: `적의 공격을 받으면 반격해 공격한 적에게 출혈 +3을 부여하고 광폭 +1을 얻습니다.`
      });
    }
    if (unit.permSelfHarmBlock > 0 || unit.permSelfHarmNextAtk > 0) {
      entries.push({
        key: "berserkerAvatar",
        kind: "buff",
        shape: "star",
        fill: "#7f1d1d",
        stroke: "#fb923c",
        val: `+${unit.permSelfHarmNextAtk || unit.permSelfHarmBlock}`,
        name: `광폭의 화신 (자해 시 방어 +${unit.permSelfHarmBlock || 0} / 다음 공격 +${unit.permSelfHarmNextAtk || 0})`,
        desc: `이번 전투 동안 체력을 소모할 때마다 방어도 +${unit.permSelfHarmBlock || 0}와 다음 공격 피해 +${unit.permSelfHarmNextAtk || 0}를 얻습니다.`
      });
    }
    if (unit.permChaliceDrain > 0) {
      entries.push({
        key: "bloodChalice",
        kind: "buff",
        shape: "hex",
        fill: "#881337",
        stroke: "#f43f5e",
        val: `${unit.permChaliceDrain}`,
        name: `선혈의 성배 (매 턴 흡수 ${unit.permChaliceDrain})`,
        desc: `매 턴 시작 시 출혈 상태인 적 1명당 방어 무시 피해 ${unit.permChaliceDrain}을 주고 체력을 ${unit.permChaliceDrain} 흡수합니다.`
      });
    }
    if (unit.permRunePerTurn > 0) {
      entries.push({
        key: "arcaneLibrary",
        kind: "buff",
        shape: "star",
        fill: "#0c4a6e",
        stroke: "#38bdf8",
        val: `+${unit.permRunePerTurn}`,
        name: `비전 도서관 (매 턴 룬 +${unit.permRunePerTurn} / 드로우 +${unit.permDrawBonus || 0})`,
        desc: `매 턴 시작 시 룬 충전 +${unit.permRunePerTurn}을 얻고 카드를 추가로 뽑습니다.`
      });
    }
    if (unit.nextTurnBlock > 0) {
      entries.push({
        key: "nextTurnBlock",
        kind: "buff",
        shape: "shield",
        fill: "#1e40af",
        stroke: "#93c5fd",
        val: `${unit.nextTurnBlock}`,
        name: `다음 턴 방어도 (+${unit.nextTurnBlock})`,
        desc: `다음 내 턴이 시작될 때 방어도 ${unit.nextTurnBlock}을(를) 자동으로 얻습니다.`
      });
    }
    if (unit.nextTurnEnergy > 0) {
      entries.push({
        key: "nextTurnEnergy",
        kind: "buff",
        shape: "diamond",
        fill: "#115e59",
        stroke: "#5eead4",
        val: `+${unit.nextTurnEnergy}`,
        name: `다음 턴 행동력 (+${unit.nextTurnEnergy})`,
        desc: `다음 내 턴이 시작될 때 행동력 +${unit.nextTurnEnergy}을(를) 추가로 얻습니다.`
      });
    }
    if (unit.poison > 0) {
      entries.push({
        key: "poison",
        kind: "debuff",
        shape: "tri-down",
        fill: "#14532d",
        stroke: "#86efac",
        val: `${unit.poison}`,
        name: `중독 (${unit.poison})`,
        desc: `내 턴 시작 시 방어도를 무시하고 ${unit.poison} 독 피해를 입은 뒤 수치가 1 감소합니다.`
      });
    }
    if (unit.bleed > 0) {
      entries.push({
        key: "bleed",
        kind: "debuff",
        shape: "circle",
        fill: "#881337",
        stroke: "#fb7185",
        val: `${unit.bleed}`,
        name: `출혈 (${unit.bleed})`,
        desc: `내 턴 시작 시 방어도를 무시하고 ${unit.bleed} 출혈 피해를 입은 뒤 수치가 1 감소합니다.`
      });
    }
    if (unit.weak > 0) {
      entries.push({
        key: "weak",
        kind: "debuff",
        shape: "tri-down",
        fill: "#4c1d95",
        stroke: "#d8b4fe",
        val: `${unit.weak}`,
        name: `약화 (${unit.weak}턴)`,
        desc: `앞으로 ${unit.weak}턴 동안 내 공격 카드의 피해량이 25% 감소합니다.`
      });
    }
    if ((unit.nextTurnEnergyDrain || 0) > 0) {
      entries.push({
        key: "energyDrain",
        kind: "debuff",
        shape: "diamond",
        fill: "#3b0764",
        stroke: "#f0abfc",
        val: `-${unit.nextTurnEnergyDrain}`,
        name: `행동력 약탈 (-${unit.nextTurnEnergyDrain})`,
        desc: `다음 내 턴 시작 시 행동력이 ${unit.nextTurnEnergyDrain} 감소합니다.`
      });
    }
  } else {
    if ((unit.phase || 1) >= 2) {
      entries.push({
        key: "bossPhase2",
        kind: "buff",
        shape: "star",
        fill: "#7f1d1d",
        stroke: "#fde047",
        val: "2P",
        name: "보스 2페이즈 각성",
        desc: "체력 50% 이하로 2페이즈 각성 상태입니다. 영구 피해 증가와 전용 필살 패턴이 해금되었습니다."
      });
    }
    if ((unit.strength || 0) > 0) {
      entries.push({
        key: "enemyStrength",
        kind: "buff",
        shape: "tri-up",
        fill: "#991b1b",
        stroke: "#fca5a5",
        val: `+${unit.strength}`,
        name: `적 강화 (+${unit.strength})`,
        desc: `이 적의 모든 공격 피해가 영구적으로 +${unit.strength} 증가합니다.`
      });
    }
    if ((unit.thorns || 0) > 0) {
      entries.push({
        key: "enemyThorns",
        kind: "buff",
        shape: "hex",
        fill: "#78350f",
        stroke: "#fbbf24",
        val: `${unit.thorns}`,
        name: `적 가시 반격 (${unit.thorns})`,
        desc: `이번 턴 이 적을 공격할 때마다 공격자가 ${unit.thorns} 반사 피해를 받습니다.`
      });
    }
    if (unit.poison > 0) {
      entries.push({
        key: "poison",
        kind: "debuff",
        shape: "tri-down",
        fill: "#14532d",
        stroke: "#86efac",
        val: `${unit.poison}`,
        name: `중독 (${unit.poison})`,
        desc: `적 턴 시작 시 방어도를 무시하고 ${unit.poison} 독 피해를 입힌 뒤 수치가 1 감소합니다.`
      });
    }
    if (unit.burn > 0) {
      entries.push({
        key: "burn",
        kind: "debuff",
        shape: "diamond",
        fill: "#9a3412",
        stroke: "#fdba74",
        val: `${unit.burn}`,
        name: `화상 (${unit.burn})`,
        desc: `적 턴 시작 시 방어도를 무시하고 ${unit.burn} 화염 피해를 입힌 뒤 수치가 1 감소합니다.`
      });
    }
    if (unit.bleed > 0) {
      entries.push({
        key: "bleed",
        kind: "debuff",
        shape: "circle",
        fill: "#881337",
        stroke: "#fb7185",
        val: `${unit.bleed}`,
        name: `출혈 (${unit.bleed})`,
        desc: `적 턴 시작 시 방어도를 무시하고 ${unit.bleed} 출혈 피해를 입힌 뒤 1 감소합니다. 출혈 적을 공격할 때마다 체력 2를 흡수합니다.`
      });
    }
    if (unit.mark > 0) {
      entries.push({
        key: "mark",
        kind: "debuff",
        shape: "target",
        fill: "#881337",
        stroke: "#fda4af",
        val: `${unit.mark}`,
        name: `표식 (${unit.mark}회)`,
        desc: `앞으로 ${unit.mark}회 동안 이 적이 받는 공격 피해가 1.5배로 증가합니다.`
      });
    }
    if (unit.weak > 0) {
      entries.push({
        key: "weak",
        kind: "debuff",
        shape: "tri-down",
        fill: "#4c1d95",
        stroke: "#d8b4fe",
        val: `${unit.weak}`,
        name: `약화 (${unit.weak}턴)`,
        desc: `앞으로 ${unit.weak}턴 동안 이 적이 가하는 공격 피해가 25% 감소합니다.`
      });
    }
  }

  if (entries.length === 0) return "";
  const ownerName = unit.name || (isPlayer ? "플레이어" : "적");

  return `
    <div class="unit-overhead-buffs ${compact ? "is-compact" : ""}">
      ${entries
        .map(
          (st) => `
        <button
          type="button"
          class="buff-shape-btn kind-${st.kind} key-${st.key}"
          data-buff-owner="${escapeAttr(ownerName)}"
          data-buff-kind="${st.kind}"
          data-buff-name="${escapeAttr(st.name)}"
          data-buff-desc="${escapeAttr(st.desc)}"
          data-buff-shape="${st.shape}"
          data-buff-fill="${st.fill}"
          data-buff-stroke="${st.stroke}"
          title="${escapeAttr(st.name)} — 클릭하여 효과 보기"
        >
          ${buildStatusShapeSvg(st.shape, st.fill, st.stroke)}
          <span class="buff-shape-val">${st.val}</span>
        </button>
      `
        )
        .join("")}
    </div>
  `;
}

export function renderCombat({
  root,
  combat,
  profile = null,
  onPlayCard,
  onUseSkill,
  onSelectTarget,
  onFlee,
  onEndTurn,
  onSmokeEscape,
  onUsePotion
}) {
  detachCardInteraction();
  root.classList.add("hub-fit", "combat-fit");

  const isCombatIntro = lastRenderedCombat !== combat;
  if (isCombatIntro) {
    lastRenderedCombat = combat;
    prevHandUids = new Set();
    lastFleeFailToastSeq = 0;
    lastPlayedFxSeq = 0;
    logDrawerOpen = false;
    tileInspectedUidMap.clear();
    victoryDyingUids = new Set();
    clearCombatFxTimers(true);
  }

  const { player, run, data } = combat;
  const livingEnemies = combat.getLivingEnemies();
  const isVictoryOutro = combat.status === "victory";
  const isCombatLocked = combat.status !== "ongoing";
  const primaryTarget = combat.getTargetEnemy();
  const floorDef = data.floors[run.floor - 1] || data.floors[0];
  const roomPos = run.map && run.map.playerPos ? run.map.playerPos : { r: 0, c: 0 };
  const roomCell =
    run.map && run.map.grid && run.map.grid[roomPos.r] && run.map.grid[roomPos.r][roomPos.c]
      ? run.map.grid[roomPos.r][roomPos.c]
      : null;
  const currentRoomInfo = {
    r: roomPos.r,
    c: roomPos.c,
    type: (roomCell && roomCell.type) || "combat"
  };
  const dist = primaryTarget ? combat.distance(primaryTarget) : 1;
  const maxEnemySwift = combat.getMaxEnemySwift();
  const intentVisible = combat.isIntentVisible();
  const darkWarn = run.torch <= 30;
  const currentUids = new Set(combat.deck.hand.map((c) => c.uid));

  let fx = null;
  if (combat.lastFx && combat.lastFx.seq > lastPlayedFxSeq) {
    fx = combat.lastFx;
    lastPlayedFxSeq = fx.seq;
  }

  // 방금 처치된 적(fx.fxKills)도 타격 이펙트와 쓰러지는 모션을 볼 수 있도록 무대에 잠시 유지 (v1.11)
  const freshKillUids = new Set(
    (fx && Array.isArray(fx.fxKills) ? fx.fxKills : [])
      .map((k) => k && k.uid)
      .filter(Boolean)
  );
  if (isVictoryOutro) {
    freshKillUids.forEach((uid) => victoryDyingUids.add(uid));
    if (victoryDyingUids.size === 0 && combat.lastFx && Array.isArray(combat.lastFx.fxKills)) {
      combat.lastFx.fxKills.forEach((k) => { if (k && k.uid) victoryDyingUids.add(k.uid); });
    }
    if (victoryDyingUids.size === 0 && combat.enemies && combat.enemies.length > 0) {
      combat.enemies.forEach((en) => victoryDyingUids.add(en.uid));
    }
  }
  const activeDyingUids = isVictoryOutro ? victoryDyingUids : freshKillUids;
  const stageEnemies = (combat.enemies || []).filter((e) => e.isAlive() || activeDyingUids.has(e.uid));
  const isMultiEnemy = stageEnemies.length > 1;
  const hasBossInCombat = (combat.enemies || []).some((e) => e && e.isBoss);
  const faceRefEnemy = livingEnemies.length > 0
    ? primaryTarget
    : stageEnemies[0] || primaryTarget;
  const playerFacesLeft = faceRefEnemy ? player.pos > faceRefEnemy.pos : false;
  const pHpPct = Math.max(0, Math.min(100, Math.round((player.hp / Math.max(1, player.maxHp)) * 100)));

  const fleeChance = combat.getFleeChance();
  const fleeCheck = combat.canAttemptFlee();
  const canTryFlee = fleeCheck.ok;
  const heldPotions = combat.getCombatPotions();
  const encounterHeadline =
    livingEnemies.length > 1
      ? `${livingEnemies[0].name} 외 ${livingEnemies.length - 1}마리 조우!`
      : livingEnemies[0]
      ? `${livingEnemies[0].name} 조우!`
      : "전투 개시!";

  const hand = combat.deck.hand;
  const midIdx = (hand.length - 1) / 2;
  const latestLog =
    combat.logs[0] ||
    (isMultiEnemy
      ? `적 ${livingEnemies.length}마리 교전! 공격할 적을 클릭하거나 화살표로 직접 조준하세요`
      : `전투 개시! 카드를 꾹 눌러 확대 · 위로 드래그하여 사용`);

  root.innerHTML = `
    <div class="combat-viewport fullbleed-combat ${isCombatIntro ? "is-combat-intro" : ""} ${isVictoryOutro ? "is-combat-victory-outro" : ""} ${darkWarn ? "dark-mode" : ""} ${stageEnemies.length >= 3 ? "multi-pack-3" : isMultiEnemy ? "multi-pack-2" : ""}">
      <!-- 풀블리드 다크 판타지 지하 아레나 배경 (하단 카드 손패 뒤까지 100% 확장) -->
      ${renderCombatArenaBg(run.floor, run.torch, data, currentRoomInfo)}

      <div class="combat-arena-layer">

        <div id="cb-drop-zone" class="cb-drop-zone hidden" aria-hidden="true"></div>
        <div id="cb-vfx-layer" class="cb-vfx-layer" aria-hidden="true"><canvas id="cb-vfx-canvas" class="cb-vfx-canvas"></canvas></div>

        <header class="cb-top-hud">
          <div class="cb-torch-box ${darkWarn ? "danger" : ""}" title="횃불 30% 이하 시 적 행동 예고 은폐">
            <div class="cb-flame-orb"><span>🔥</span></div>
            <div class="cb-torch-track">
              <div class="cb-torch-meta">
                <span>횃불</span>
                <strong>${run.torch}%</strong>
              </div>
              <div class="cb-bar-bg">
                <div class="cb-bar-fill torch" style="width:${run.torch}%;"></div>
              </div>
            </div>
          </div>
          ${
            combat.weaponResonances && combat.weaponResonances.badges && combat.weaponResonances.badges.length > 0
              ? `<div class="cb-weapon-res-bar">
                  ${combat.weaponResonances.badges
                    .map(
                      (b) => `
                    <span class="cb-wres-pill wres-${b.key}" title="${escapeAttr(b.desc)}">
                      ${b.icon} ${b.label}
                    </span>`
                    )
                    .join("")}
                </div>`
              : ""
          }



          <div class="cb-right-hud cb-potion-hud">
            ${
              heldPotions.length > 0
                ? `<div class="cb-potion-bar">
                    ${heldPotions
                      .map((p) => {
                        const pCheck = combat.canUseCombatPotion(p.id);
                        return `
                          <button
                            type="button"
                            class="cb-potion-btn rarity-pot-${p.rarity || "common"} ${p.fromBelt ? "is-belt-pot" : ""} ${pCheck.ok ? "ready" : "is-unavailable"}"
                            data-potion-id="${p.id}"
                            title="${escapeAttr(p.name)}: ${escapeAttr(p.desc)}"
                          >
                            <img class="cb-potion-img" src="${p.imgSrc}" alt="${escapeAttr(p.shortName)}" onerror="this.style.display='none';this.nextElementSibling.style.display='inline';" />
                            <span class="cb-potion-ico-fb" style="display:none;">${p.icon}</span>
                            <span class="cb-potion-name">${p.shortName}</span>
                            <span class="cb-potion-qty">×${p.count}</span>
                          </button>
                        `;
                      })
                      .join("")}
                  </div>`
                : ""
            }
          </div>
        </header>

        ${
          isCombatIntro
            ? `<div class="cb-intro-banner" aria-hidden="true"><span>⚔️ ${encounterHeadline}</span></div>`
            : ""
        }
        ${
          isVictoryOutro
            ? `<div id="cb-victory-banner" class="cb-victory-banner ${hasBossInCombat ? "is-boss-victory" : ""} hidden" aria-live="polite">
                <strong>${hasBossInCombat ? "👑 보스 토벌!" : "🏆 전투 승리!"}</strong>
                <span>전리품을 확인하는 중...</span>
              </div>`
            : ""
        }

        <div class="cb-log-drawer ${logDrawerOpen ? "" : "hidden"}" id="cb-log-drawer">
          <div class="cb-log-drawer-head">
            <strong>📜 전투 기록 · ${combat.turn}턴</strong>
            <button id="btn-close-clog" style="padding:2px 6px;font-size:0.68rem;">✕</button>
          </div>
          <div class="cb-log-drawer-body">
            ${combat.logs.map((line) => `<p>${line}</p>`).join("")}
          </div>
        </div>

        <div class="battle-stage-5slots stage-6slots" id="arena-5tiles">
          ${[0, 1, 2, 3, 4, 5]
            .map((tileIdx) => {
              const isPlayer = player.pos === tileIdx;
              const enemiesAtTile = stageEnemies.filter((e) => e.pos === tileIdx);
              const isStackedTile = enemiesAtTile.length >= 2;
              const isWall = tileIdx === 0 || tileIdx === 5;

              let unitHtml = "";
              if (isPlayer) {
                let lungeCls = "";
                if (fx && fx.actor === "player") {
                  const dir = playerFacesLeft ? "left" : "right";
                  const pm = fx.playerMotion || "";
                  if (pm === "melee_fast") lungeCls = `fx-lunge-fast-${dir}`;
                  else if (pm === "melee_heavy") lungeCls = `fx-lunge-heavy-${dir}`;
                  else if (pm === "ranged_fast") lungeCls = `fx-recoil-fast-${dir}`;
                  else if (pm === "ranged_heavy") lungeCls = `fx-recoil-heavy-${dir}`;
                  else if (pm === "cast") lungeCls = "fx-cast-surge";
                  else if (pm === "dash_fwd") lungeCls = `fx-dash-${dir}`;
                  else if (pm === "dash_back") lungeCls = `fx-dash-${playerFacesLeft ? "right" : "left"}`;
                  else if (pm === "shield") lungeCls = "fx-shield-brace";
                  else if (fx.playerLunge) lungeCls = `fx-lunge-${dir}`;
                }
                const hitCls = fx && fx.playerHit ? "fx-hit-heavy" : fx && fx.fullyBlocked ? "fx-shield-brace" : "";
                const hasRichPlayerFx = Boolean(fx && ((fx.actor === "player" && fx.vfxKind) || (fx.actor === "enemy" && Array.isArray(fx.enemyAttacks) && fx.enemyAttacks.length > 0)));
                unitHtml = `
                  <div class="stage-unit player-unit ${lungeCls} ${hitCls}">
                    ${renderOverheadStatusShapes(player, true, false)}
                    ${
                      fx && fx.playerPopup && !hasRichPlayerFx
                        ? `<div class="float-popup kind-${fx.playerPopupKind || "dmg"}">${fx.playerPopup}</div>`
                        : ""
                    }
                    ${renderHeroCombatArt(run.classId, {
                      faceLeft: playerFacesLeft,
                      data,
                      profile
                    })}
                    <div class="unit-foot-hud">
                      <div class="unit-hp-row">
                        <div class="metallic-hp-bar player">
                          <div class="metallic-hp-fill" style="width:${pHpPct}%;"></div>
                          <span class="metallic-hp-label">${player.name} · ${player.hp}/${player.maxHp}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                `;
              } else if (enemiesAtTile.length === 1) {
                const e = enemiesAtTile[0];
                const isDying = !e.isAlive();
                const eIntent = combat.getEnemyIntent(e);
                const eFacesRight = e.pos < player.pos;
                const eHpPct = isDying ? 0 : Math.max(0, Math.min(100, Math.round((e.hp / Math.max(1, e.maxHp)) * 100)));
                const eFx = (fx && fx.enemyFx && fx.enemyFx[e.uid]) || null;
                const lungeCls = "";
                const hasRichHits = Boolean(fx && fx.actor === "player" && Array.isArray(fx.fxHits) && fx.fxHits.length > 0);
                const hitCls = eFx && eFx.hit ? (fx && fx.tempo === "fast" ? "fx-hit-fast" : "fx-hit-heavy") : "";
                const isSelectedTarget = !isDying && primaryTarget && primaryTarget.uid === e.uid;
                const dyingCls = isDying ? `is-enemy-dying-target ${e.isBoss ? "is-boss-dying-target" : ""}` : "";

                unitHtml = `
                  <div
                    style="--enemy-enter-delay:${(0.22 + Math.max(0, stageEnemies.indexOf(e)) * 0.08).toFixed(2)}s;" class="stage-unit enemy-unit ${lungeCls} ${hitCls} ${dyingCls} ${isSelectedTarget && isMultiEnemy ? "is-target-selected" : ""}"
                    data-enemy-uid="${e.uid}"
                    data-enemy-tile="${tileIdx}"
                    title="${isDying ? `${e.name} 쓰러짐` : isMultiEnemy ? "클릭하여 주 표적 지정" : e.name}"
                  >
                    ${isDying ? "" : renderOverheadStatusShapes(e, false, false)}
                    ${
                      isSelectedTarget && isMultiEnemy
                        ? `<span class="enemy-target-tag">🎯 표적</span>`
                        : ""
                    }
                    ${isDying ? "" : renderIntentOverhead(eIntent, e, intentVisible)}
                    ${
                      eFx && eFx.popup && !hasRichHits
                        ? `<div class="float-popup kind-dmg">${eFx.popup}</div>`
                        : ""
                    }
                    ${renderEnemyCombatArt(e.id, {
                      faceRight: eFacesRight,
                      isBoss: Boolean(e.isBoss),
                      data
                    })}
                    <div class="unit-foot-hud">
                      <div class="unit-hp-row">
                        <div class="metallic-hp-bar enemy">
                          <div class="metallic-hp-fill" style="width:${eHpPct}%;"></div>
                          <span class="metallic-hp-label">${e.name} · ${e.hp}/${e.maxHp}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                `;
              } else if (isStackedTile) {
                // 현재 선택된 적(또는 이 칸에서 마지막으로 본 적) 1명의 체력바만 단일 행으로 표시 -> 카드에 절대 가리지 않음!
                let activeEnemy =
                  enemiesAtTile.find((e) => primaryTarget && primaryTarget.uid === e.uid) ||
                  enemiesAtTile.find((e) => tileInspectedUidMap.get(tileIdx) === e.uid) ||
                  enemiesAtTile[0];
                if (activeEnemy) tileInspectedUidMap.set(tileIdx, activeEnemy.uid);
                const activeIdx = Math.max(0, enemiesAtTile.indexOf(activeEnemy));

                const spritesHtml = enemiesAtTile
                  .map((e, sIdx) => {
                    const isDying = !e.isAlive();
                    const eIntent = combat.getEnemyIntent(e);
                    const eFacesRight = e.pos < player.pos;
                    const eFx = (fx && fx.enemyFx && fx.enemyFx[e.uid]) || null;
                    const lungeCls = "";
                    const hasRichHits = Boolean(fx && fx.actor === "player" && Array.isArray(fx.fxHits) && fx.fxHits.length > 0);
                    const hitCls = eFx && eFx.hit ? (fx && fx.tempo === "fast" ? "fx-hit-fast" : "fx-hit-heavy") : "";
                    const isSelectedTarget = !isDying && primaryTarget && primaryTarget.uid === e.uid;
                    const isActiveView = activeEnemy && activeEnemy.uid === e.uid;
                    const dyingCls = isDying ? `is-enemy-dying-target ${e.isBoss ? "is-boss-dying-target" : ""}` : "";

                    return `
                      <div class="cluster-slot-anchor cluster-pos-${sIdx} ${isActiveView ? "is-front-target" : ""}">
                        <div
                          style="--enemy-enter-delay:${(0.22 + Math.max(0, stageEnemies.indexOf(e)) * 0.08).toFixed(2)}s;" class="stage-unit enemy-unit in-cluster ${lungeCls} ${hitCls} ${dyingCls} ${isSelectedTarget ? "is-target-selected" : ""}"
                          data-enemy-uid="${e.uid}"
                          data-enemy-tile="${tileIdx}"
                          title="${isDying ? `${e.name} 쓰러짐` : `${e.name} (${e.hp}/${e.maxHp}) — 클릭하여 체력 확인 및 표적 지정`}"
                        >
                          ${isDying ? "" : renderOverheadStatusShapes(e, false, true)}
                          ${
                            isSelectedTarget
                              ? `<span class="enemy-target-tag compact-tag">🎯</span>`
                              : ""
                          }
                          ${isDying ? "" : renderIntentOverhead(eIntent, e, intentVisible, sIdx)}
                          ${
                            eFx && eFx.popup && !hasRichHits
                              ? `<div class="float-popup kind-dmg">${eFx.popup}</div>`
                              : ""
                          }
                          ${renderEnemyCombatArt(e.id, {
                            faceRight: eFacesRight,
                            isBoss: Boolean(e.isBoss),
                            data
                          })}
                        </div>
                      </div>
                    `;
                  })
                  .join("");

                const tabsHtml = enemiesAtTile
                  .map((e, sIdx) => {
                    const isActive = activeEnemy && activeEnemy.uid === e.uid;
                    const eHpPct = Math.max(0, Math.min(100, Math.round((e.hp / Math.max(1, e.maxHp)) * 100)));
                    return `
                      <button
                        type="button"
                        class="cluster-switch-tab idx-${sIdx} ${isActive ? "is-active" : ""}"
                        data-enemy-hud-uid="${e.uid}"
                        data-enemy-tile="${tileIdx}"
                        title="${e.name} (${e.hp}/${e.maxHp}) 보기"
                      >
                        <span>${STACK_BADGES[sIdx] || sIdx + 1}</span>
                        <i class="tab-mini-hp" style="width:${eHpPct}%;"></i>
                      </button>
                    `;
                  })
                  .join("");

                const actHpPct = Math.max(0, Math.min(100, Math.round((activeEnemy.hp / Math.max(1, activeEnemy.maxHp)) * 100)));
                const actIsTarget = primaryTarget && primaryTarget.uid === activeEnemy.uid;

                const singleHudHtml = `
                  <div class="cluster-single-hud">
                    <div class="cluster-switch-tabs">${tabsHtml}</div>
                    <div
                      class="cluster-hud-row active-single-row ${actIsTarget ? "is-target-selected" : ""}"
                      data-enemy-hud-uid="${activeEnemy.uid}"
                      data-enemy-tile="${tileIdx}"
                      title="${activeEnemy.name} (${activeEnemy.hp}/${activeEnemy.maxHp})"
                    >
                      <div class="metallic-hp-bar enemy compact-hp">
                        <div class="metallic-hp-fill" style="width:${actHpPct}%;"></div>
                        <span class="metallic-hp-label">${actIsTarget ? "🎯 " : ""}${activeEnemy.name} · ${activeEnemy.hp}/${activeEnemy.maxHp}</span>
                      </div>
                    </div>
                  </div>
                `;

                unitHtml = `
                  <div class="tile-enemy-cluster cluster-size-${enemiesAtTile.length}">
                    <div class="tile-cluster-sprites">${spritesHtml}</div>
                    <div class="tile-cluster-huds is-single-bar">${singleHudHtml}</div>
                  </div>
                `;
              }

              return `
                <div class="floor-slot ${isWall ? "edge-wall" : ""} ${isStackedTile ? "has-enemy-stack" : ""}" data-tile="${tileIdx}">
                  <div class="floor-rune-pad">
                    <span class="floor-pad-num">${tileIdx + 1}${isWall ? "·벽" : ""}${isStackedTile ? ` · ×${enemiesAtTile.length}` : ""}</span>
                  </div>
                  ${unitHtml}
                </div>
              `;
            })
            .join("")}
        </div>
      </div>

      <footer class="combat-bottom-deck">
        <div class="deck-wing left-wing">
          <div class="wing-base-row">
          <div class="pile-badge draw-pile" title="뽑을 카드 더미 (${combat.deck.drawPile.length}장)">
            <svg class="pile-svg-icon" viewBox="0 0 40 50" aria-hidden="true">
              <rect x="6" y="4" width="30" height="42" rx="4" fill="#1b1526" stroke="#8a7248" stroke-width="1.6" />
              <rect x="3" y="7" width="30" height="40" rx="4" fill="#241c34" stroke="#d4af62" stroke-width="1.8" />
              <rect x="7" y="11" width="22" height="32" rx="2" fill="none" stroke="#9e7f48" stroke-width="1" stroke-dasharray="3 2" />
              <polygon points="18,17 24,27 18,37 12,27" fill="#38bdf8" opacity="0.45" stroke="#f3cf7a" stroke-width="1.2" />
              <circle cx="18" cy="27" r="2.6" fill="#fef08a" />
            </svg>
            <span class="pile-count-lbl">덱 ${combat.deck.drawPile.length}</span>
          </div>

          <div class="energy-orb-col">
            ${
              run.classId === "abyss_runecaster" || (player.runeCharge || 0) > 0
                ? `<button
                    type="button"
                    class="cb-rune-dock-box buff-shape-btn kind-buff key-runeCharge ${(player.runeCharge || 0) > 0 ? "has-runes" : "is-empty"} ${(player.runeCharge || 0) >= 8 ? "is-high-runes" : ""}"
                    data-buff-owner="${escapeAttr(player.name || "마법사")}"
                    data-buff-kind="buff"
                    data-buff-name="${escapeAttr(`룬 충전 (${player.runeCharge || 0})`)}"
                    data-buff-desc="${escapeAttr(`현재 룬 ${player.runeCharge || 0}스택 보유 중. 룬 소모 및 [과충전] 카드에 소비해 주문을 증폭하거나 고코스트 비용을 할인합니다.`)}"
                    data-buff-shape="diamond"
                    data-buff-fill="#075985"
                    data-buff-stroke="#7dd3fc"
                    title="마법사 룬 충전 (${player.runeCharge || 0}) — 클릭하여 설명 보기"
                  >
                    <svg class="cb-rune-gem-svg" viewBox="0 0 28 28" aria-hidden="true">
                      <polygon points="14,2 25,14 14,26 3,14" fill="#075985" stroke="#7dd3fc" stroke-width="2" />
                      <polygon points="14,6 20,14 14,22 8,14" fill="#38bdf8" opacity="0.58" />
                      <circle cx="14" cy="14" r="2.8" fill="#e0f2fe" />
                    </svg>
                    <span class="cb-rune-dock-lbl">룬</span>
                    <strong class="cb-rune-dock-val">${player.runeCharge || 0}</strong>
                  </button>`
                : ""
            }
            <div class="energy-orb-wrap ${combat.energy === 0 ? "empty" : ""} ${combat.energy > combat.maxEnergy ? "is-overcap" : ""}" title="${combat.energy > combat.maxEnergy ? `현재 행동력 ${combat.energy} (기본 최대 ${combat.maxEnergy} · 추가 +${combat.energy - combat.maxEnergy})` : `현재 행동력 ${combat.energy}/${combat.maxEnergy}`}">
              <svg class="energy-flame-svg" viewBox="0 0 110 110" aria-hidden="true">
                <defs>
                  <radialGradient id="ef_glow" cx="50%" cy="56%" r="50%">
                    <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.88" />
                    <stop offset="55%" stop-color="#0284c7" stop-opacity="0.48" />
                    <stop offset="100%" stop-color="#0284c7" stop-opacity="0" />
                  </radialGradient>
                  <linearGradient id="ef_flame" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0%" stop-color="#0369a1" />
                    <stop offset="55%" stop-color="#38bdf8" />
                    <stop offset="100%" stop-color="#e0f2fe" />
                  </linearGradient>
                </defs>
                <circle cx="55" cy="58" r="50" fill="url(#ef_glow)" />
                <!-- 조각된 푸른 영혼 불꽃 실루엣 -->
                <path d="M22 66 Q12 44 28 32 Q24 44 34 38 Q40 16 55 4 Q66 20 64 34 Q78 24 84 40 Q96 46 88 68 Q82 92 55 96 Q28 92 22 66 Z" fill="url(#ef_flame)" opacity="0.85" />
                <path d="M32 66 Q26 48 40 38 Q48 22 55 14 Q62 28 72 38 Q84 48 78 68 Q72 86 55 88 Q38 86 32 66 Z" fill="#bae6fd" opacity="0.55" />
              </svg>
              <div class="energy-orb ${combat.energy === 0 ? "empty" : ""} ${combat.energy > combat.maxEnergy ? "is-overcap" : ""}">
                ${
                  combat.energy > combat.maxEnergy
                    ? `<strong class="energy-orb-val is-overcap">${combat.energy}</strong><span class="energy-orb-cap">(최대 ${combat.maxEnergy})</span>`
                    : `<strong class="energy-orb-val">${combat.energy}/${combat.maxEnergy}</strong>`
                }
              </div>
            </div>
          </div>
          </div>
        </div>

        <div class="hand-fan-zone" id="hand-fan-zone">
          ${hand
            .map((card, i) => {
              const check = combat.canPlayCard(card);
              const effCost = combat.getCardEffectiveCost(card);
              const isDiscounted = effCost < (card.cost || 0);
              const effRange = combat.getCardEffectiveRange(card);
              const resNotes = combat.getCardResonanceNotes ? combat.getCardResonanceNotes(card) : [];
              const hasResonance = Boolean(effRange.boosted || resNotes.length > 0);
              const rangeText = card.aoeAll
                ? "전장"
                : effRange.minRange
                ? `${effRange.minRange === effRange.maxRange ? `${effRange.minRange}칸` : `${effRange.minRange}~${effRange.maxRange}칸`}${card.aoeRange ? " 광역" : ""}`
                : "전체";
              const rarity = card.rarity || "common";
              const rLabel = (RARITY_META[rarity] && RARITY_META[rarity].label) || "";
              const offset = i - midIdx;
              const maxOff = Math.max(1, midIdx);
              const norm = hand.length <= 1 ? 1 : offset / maxOff; // -1..+1
              const arcNorm = hand.length <= 1 ? 1 : norm * norm;  // 중앙 0, 양끝 1
              const rotStep = hand.length >= 7 ? 3.5 : hand.length >= 6 ? 4.2 : 5.0;
              const rot = (hand.length <= 1 ? 0 : offset * rotStep).toFixed(1);
              const isFresh = !prevHandUids.has(card.uid);
              const baseZ = 10 + i;

              return `
                <button
                  type="button"
                  class="gothic-card type-${card.type} rarity-${rarity} ${card.signature ? "is-signature" : ""} ${card.upgraded ? "is-upgraded" : ""} ${isFresh ? "card-fresh" : ""} ${check.ok ? "" : "card-unplayable"} ${card.overchargeRunes && combat.player.runeCharge >= (combat.getCardEffectiveOverchargeCost ? combat.getCardEffectiveOverchargeCost(card) : card.overchargeRunes) ? "is-overcharge-ready" : ""}"
                  style="--fan-rot:${rot}deg; --fan-arc-norm:${arcNorm.toFixed(3)}; z-index:${baseZ};"
                  data-card-uid="${card.uid}"
                  data-base-z="${baseZ}"
                  aria-disabled="${check.ok ? "false" : "true"}"
                >
                  <span class="card-gem-cost ${isDiscounted || (card.upgraded && card.baseCost !== undefined && card.cost < card.baseCost) ? "is-discounted" : ""}">${effCost}</span>
                  ${renderCardRarityGemSvg(rarity)}

                  <div class="card-art-frame">
                    ${renderCardArtSvg(card)}
                    ${!check.ok ? `<span class="card-blocked-pill" title="${escapeAttr(check.reason || "사용 불가")}">${formatShortCardBlockReason(check.reason)}</span>` : ""}
                  </div>

                  <div class="card-name-ribbon">${card.name}</div>

                  <div class="card-body-parchment">
                    <div class="card-meta-mini ${effRange.boosted ? "is-range-boosted" : ""}">
                      ${card.signature ? `<span class="card-sig-tag">✦고유·보존</span>` : ""}<span>${rangeText}</span>${hasResonance ? `<span class="card-res-tag">(공명)</span>` : ""}
                    </div>
                    <p>${card.signature ? String(card.desc || "").replace(/^선천성\s*·\s*보존\s*·\s*소멸\.\s*/, "") : card.desc}</p>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>

        <div class="deck-wing right-wing">
          <div class="wing-action-dock right-flee-dock">
            ${
              combat.canSmokeEscape
                ? `<button type="button" id="btn-smoke-escape" class="btn-portal cb-skill-btn wing-action-btn ready">
                     <span class="cb-skill-ico">💨</span>
                     <span class="cb-skill-name">연막 도주</span>
                   </button>`
                : ""
            }
            ${
              combat.canFlee && combat.status === "ongoing"
                ? `<button
                    type="button"
                    id="btn-flee-combat"
                    class="cb-skill-btn wing-action-btn btn-flee-combat ${canTryFlee ? "ready" : "used is-unavailable"}"
                    title="${
                      canTryFlee
                        ? `이전 방으로 후퇴 시도 (성공 확률 ${fleeChance}%)`
                        : escapeAttr(fleeCheck.reason || "도망할 수 없습니다")
                    }"
                  >
                    <span class="cb-skill-ico">🏃</span>
                    <span class="cb-skill-name">${canTryFlee ? `도망 ${fleeChance}%` : "도망 불가"}</span>
                  </button>`
                : ""
            }
          </div>
          <div class="wing-base-row right-base-row">
            <button id="btn-end-turn" class="btn-end-turn-gothic">
              <span class="end-turn-main">턴 종료</span>
            </button>
            <div class="pile-badge discard-pile" title="버린 카드 더미 (${combat.deck.discardPile.length}장)">
              <svg class="pile-svg-icon" viewBox="0 0 44 42" aria-hidden="true">
                <rect x="5" y="14" width="34" height="22" rx="3" fill="#3a2515" stroke="#c89d54" stroke-width="1.8" />
                <path d="M4 16 Q22 5 40 16 Z" fill="#52341c" stroke="#e3b96c" stroke-width="1.8" />
                <line x1="15" y1="15" x2="15" y2="35" stroke="#c89d54" stroke-width="1.6" />
                <line x1="29" y1="15" x2="29" y2="35" stroke="#c89d54" stroke-width="1.6" />
                <rect x="19" y="18" width="6" height="7" rx="1.5" fill="#f3cf7a" stroke="#451a03" stroke-width="1" />
              </svg>
              <span class="pile-count-lbl">버림 ${combat.deck.discardPile.length}</span>
            </div>
          </div>
        </div>
      </footer>

      <svg id="cb-target-arrow-svg" class="cb-target-arrow-svg" aria-hidden="true"></svg>
      <div id="cb-target-reticle" class="cb-target-reticle hidden" aria-hidden="true">
        <div class="reticle-ring outer"></div>
        <div class="reticle-ring inner"></div>
        <span class="reticle-cross"></span>
      </div>
      <div id="cb-card-zoom" class="cb-card-zoom hidden" aria-live="polite"></div>
      <div id="cb-buff-popover" class="cb-buff-popover hidden" role="dialog" aria-live="polite"></div>
      <div id="cb-action-confirm" class="cb-action-confirm hidden" role="dialog" aria-live="polite"></div>
      <div id="cb-action-toast" class="cb-action-toast hidden" aria-live="polite"></div>
      <div id="cb-drag-hint" class="cb-drag-hint hidden" aria-live="polite"></div>
    </div>
  `;

  const clearHighlights = () => {
    root.querySelectorAll(".floor-slot").forEach((el) => {
      el.classList.remove("preview-range", "preview-hit", "preview-move");
    });
  };

  const applyCardPreview = (card, targetUid = null) => {
    clearHighlights();
    if (!card) return;
    const prev = combat.getCardPreview(card, targetUid);
    const enemyPositions = new Set(combat.getLivingEnemies().map((e) => e.pos));
    prev.rangeTiles.forEach((t) => {
      const el = root.querySelector(`[data-tile="${t}"]`);
      if (el) el.classList.add(enemyPositions.has(t) ? "preview-hit" : "preview-range");
    });
    if (prev.moveTile !== null) {
      const el = root.querySelector(`[data-tile="${prev.moveTile}"]`);
      if (el) el.classList.add("preview-move");
    }
  };

  mountModularCanvases(root);
  bindHeroLayerLoaders(root);

  if (!isCombatLocked) {
    bindCombatCardInteractions({
      root,
      combat,
      onPlayCard,
      onSelectTarget,
      applyCardPreview,
      clearHighlights
    });
  }

  // 스킬 / 도망 / 포션 상세 확인 팝오버 & 사용 불가 사유 토스트
  const confirmPop = root.querySelector("#cb-action-confirm");
  const actionToast = root.querySelector("#cb-action-toast");
  let actionToastTimer = null;

  const closeActionConfirm = () => {
    if (confirmPop) {
      confirmPop.classList.add("hidden");
      confirmPop.innerHTML = "";
    }
  };

  const showActionReject = (reason) => {
    closeActionConfirm();
    soundFx.playClassSelect("locked");
    if (!actionToast) return;
    actionToast.textContent = `⚠️ ${reason}`;
    actionToast.classList.remove("hidden");
    if (actionToastTimer) clearTimeout(actionToastTimer);
    actionToastTimer = setTimeout(() => {
      actionToast.classList.add("hidden");
    }, 1850);
  };

  const openActionConfirm = ({ icon, title, tag, desc, confirmLabel = "사용하기", confirmCls = "btn-primary", onConfirm }) => {
    if (!confirmPop) return;
    soundFx.playClick();
    confirmPop.innerHTML = `
      <div class="act-pop-card">
        <div class="act-pop-head">
          <span class="act-pop-ico">${icon}</span>
          <div class="act-pop-titles">
            <strong>${title}</strong>
            <span class="act-pop-tag">${tag}</span>
          </div>
          <button type="button" class="act-pop-x" aria-label="닫기">✕</button>
        </div>
        <p class="act-pop-desc">${desc}</p>
        <div class="act-pop-actions">
          <button type="button" class="act-pop-cancel">취소</button>
          <button type="button" class="act-pop-go ${confirmCls}">${confirmLabel}</button>
        </div>
      </div>
    `;
    confirmPop.classList.remove("hidden");

    const cancelEl = confirmPop.querySelector(".act-pop-cancel");
    const closeXEl = confirmPop.querySelector(".act-pop-x");
    const goEl = confirmPop.querySelector(".act-pop-go");

    const dismiss = (ev) => {
      if (ev) ev.stopPropagation();
      soundFx.playClick();
      closeActionConfirm();
    };
    if (cancelEl) cancelEl.addEventListener("click", dismiss);
    if (closeXEl) closeXEl.addEventListener("click", dismiss);
    if (goEl) {
      goEl.addEventListener("click", (ev) => {
        ev.stopPropagation();
        closeActionConfirm();
        onConfirm();
      });
    }
  };

  // 직업 스킬 클릭 -> 가능 시 상세+사용확인, 불가 시 창 닫고 이유 안내
  root.querySelectorAll("[data-skill]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const sid = btn.dataset.skill;
      const sDef = data.skillMap[sid];
      const check = combat.canUseSkill(sid);
      if (!check.ok) {
        showActionReject(check.reason);
        return;
      }
      openActionConfirm({
        icon: sDef.icon,
        title: sDef.name,
        tag: `직업 스킬 · 쿨타임 ${sDef.cooldown}턴 · 행동력 소모 없음`,
        desc: sDef.desc,
        confirmLabel: "⚡ 스킬 사용",
        onConfirm: () => {
          const recheck = combat.canUseSkill(sid);
          if (!recheck.ok) {
            showActionReject(recheck.reason);
            return;
          }
          onUseSkill(sid);
        }
      });
    });
  });

  // 도망 버튼 클릭 -> 가능 시 성공률/페널티 상세+확인, 불가 시 창 닫고 이유 안내
  const fleeBtn = root.querySelector("#btn-flee-combat");
  if (fleeBtn && onFlee) {
    fleeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const check = combat.canAttemptFlee();
      if (!check.ok) {
        showActionReject(check.reason);
        return;
      }
      const minDist = combat.getMinDistanceToAnyEnemy();
      openActionConfirm({
        icon: "🏃",
        title: `전투 도망 시도 (${fleeChance}%)`,
        tag: `민첩 ${player.swift} vs 적 ${maxEnemySwift} · 최소 거리 ${minDist}칸`,
        desc: `성공 시 직전 방으로 안전하게 후퇴합니다. 실패하면 적 턴이 즉시 진행되며 이번 전투에서는 다시 도망칠 수 없습니다.`,
        confirmLabel: `🏃 도망 시도 (${fleeChance}%)`,
        confirmCls: "btn-danger",
        onConfirm: () => {
          const recheck = combat.canAttemptFlee();
          if (!recheck.ok) {
            showActionReject(recheck.reason);
            return;
          }
          onFlee();
        }
      });
    });
  }

  // 연막 도주 버튼 클릭 -> 상세 확인 후 즉시 도주
  const smokeBtn = root.querySelector("#btn-smoke-escape");
  if (smokeBtn && onSmokeEscape) {
    smokeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!combat.canSmokeEscape || combat.status !== "ongoing") {
        showActionReject("연막 도주가 활성화되어 있지 않습니다.");
        return;
      }
      openActionConfirm({
        icon: "💨",
        title: "연막 도주 (100% 성공)",
        tag: "연막 탄환 특수 효과 · 즉시 탈출",
        desc: "연막을 터뜨려 피해를 받지 않고 100% 확률로 직전 방으로 안전하게 이탈합니다.",
        confirmLabel: "💨 즉시 도주",
        confirmCls: "btn-portal",
        onConfirm: () => onSmokeEscape()
      });
    });
  }

  // 상단 포션/소모품 빠른 사용 버튼 클릭 -> 가능 시 상세+확인, 불가 시 창 닫고 이유 안내
  root.querySelectorAll("[data-potion-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const pid = btn.dataset.potionId;
      const check = combat.canUseCombatPotion(pid);
      if (!check.ok) {
        showActionReject(check.reason);
        return;
      }
      const pot = check.potion;
      let overWarnHtml = "";
      if (pot.kind === "heal") {
        const missingHp = Math.max(0, player.maxHp - player.hp);
        const overflow = Math.max(0, pot.amount - missingHp);
        const afterHp = Math.min(player.maxHp, player.hp + pot.amount);
        overWarnHtml =
          overflow > 0
            ? `<br><span class="act-pop-warn">⚠️ 최대 체력(${player.maxHp}) 초과분 ${overflow} HP는 버려집니다. (❤️ ${player.hp} → ${afterHp})</span>`
            : `<br><span class="act-pop-preview">❤️ ${player.hp}/${player.maxHp} → <strong>${afterHp}/${player.maxHp}</strong> (+${Math.min(pot.amount, missingHp)})</span>`;
      } else if (pot.kind === "torch") {
        const missingT = Math.max(0, 100 - run.torch);
        const overflow = Math.max(0, pot.amount - missingT);
        const afterT = Math.min(100, run.torch + pot.amount);
        overWarnHtml =
          overflow > 0
            ? `<br><span class="act-pop-warn">⚠️ 최대 밝기(100%) 초과분 ${overflow}%는 버려집니다. (🔥 ${run.torch}% → ${afterT}%)</span>`
            : `<br><span class="act-pop-preview">🔥 ${run.torch}% → <strong>${afterT}%</strong> (+${Math.min(pot.amount, missingT)}%)</span>`;
      }
      openActionConfirm({
        icon: pot.icon,
        title: pot.name,
        tag: `3번 벨트 장착 · 보유 ${pot.count}개 · 행동력 소모 없음`,
        desc: `${pot.desc}${overWarnHtml}`,
        confirmLabel: `${pot.icon} 사용하기`,
        onConfirm: () => {
          const recheck = combat.canUseCombatPotion(pid);
          if (!recheck.ok) {
            showActionReject(recheck.reason);
            return;
          }
          if (onUsePotion) {
            const res = onUsePotion(pid);
            if (res && !res.ok) showActionReject(res.reason);
          }
        }
      });
    });
  });

  root.querySelector("#btn-end-turn").addEventListener("click", () => {
    if (isCombatLocked) return;
    soundFx.playClick();
    onEndTurn();
  });

  const closeLogBtn = root.querySelector("#btn-close-clog");
  const logDrawer = root.querySelector("#cb-log-drawer");
  if (closeLogBtn && logDrawer) {
    closeLogBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      soundFx.playClick();
      logDrawerOpen = false;
      logDrawer.classList.add("hidden");
    });
  }

  // 머리 위 기하학 도형 버프/디버프 클릭 -> 설명 팝오버 표시
  const buffPopover = root.querySelector("#cb-buff-popover");
  const viewportEl = root.querySelector(".combat-viewport");
  let openBuffBtn = null;

  const closeBuffPopover = () => {
    if (buffPopover) {
      buffPopover.classList.add("hidden");
      buffPopover.innerHTML = "";
    }
    if (openBuffBtn) {
      openBuffBtn.classList.remove("is-open");
      openBuffBtn = null;
    }
  };

  root.querySelectorAll(".buff-shape-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      soundFx.playClick();
      if (openBuffBtn === btn) {
        closeBuffPopover();
        return;
      }
      closeBuffPopover();
      if (!buffPopover || !viewportEl) return;

      openBuffBtn = btn;
      btn.classList.add("is-open");

      const owner = btn.dataset.buffOwner || "";
      const kind = btn.dataset.buffKind || "buff";
      const name = btn.dataset.buffName || "";
      const desc = btn.dataset.buffDesc || "";
      const shape = btn.dataset.buffShape || "diamond";
      const fill = btn.dataset.buffFill || "#475569";
      const stroke = btn.dataset.buffStroke || "#e2e8f0";

      buffPopover.innerHTML = `
        <div class="buff-pop-head">
          <span class="buff-pop-ico">${buildStatusShapeSvg(shape, fill, stroke)}</span>
          <div class="buff-pop-titles">
            <strong>${name}</strong>
            <span class="buff-pop-tag kind-${kind}">${owner} · ${kind === "buff" ? "버프" : "상태이상"}</span>
          </div>
          <button type="button" class="buff-pop-close" aria-label="닫기">✕</button>
        </div>
        <p class="buff-pop-desc">${desc}</p>
      `;

      const vpRect = viewportEl.getBoundingClientRect();
      const bRect = btn.getBoundingClientRect();
      const relX = bRect.left + bRect.width * 0.5 - vpRect.left;
      const relY = bRect.bottom - vpRect.top + 6;
      const clampedX = Math.max(122, Math.min(vpRect.width - 122, relX));
      const clampedY = Math.max(44, Math.min(vpRect.height - 110, relY));
      buffPopover.style.left = `${clampedX}px`;
      buffPopover.style.top = `${clampedY}px`;
      buffPopover.classList.remove("hidden");

      const closeBtn = buffPopover.querySelector(".buff-pop-close");
      if (closeBtn) {
        closeBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          closeBuffPopover();
        });
      }
    });
  });

  if (viewportEl) {
    viewportEl.addEventListener("click", (e) => {
      if (openBuffBtn) closeBuffPopover();
      if (confirmPop && !confirmPop.classList.contains("hidden") && !e.target.closest("#cb-action-confirm")) {
        closeActionConfirm();
      }
    });
  }

  fitCardsInContainer(root);
  requestAnimationFrame(() => fitCardsInContainer(root));
  if (fx) {
    requestAnimationFrame(() => playCombatFxSequence({ root, fx, combat }));
  } else {
    requestAnimationFrame(() => syncVfxCanvasLoop(root));
  }

  // v1.23: 드로우 애니메이션 종료 직후 .card-fresh 제거해 호버/드래그 transform 간섭 원천 차단
  root.querySelectorAll(".gothic-card.card-fresh").forEach((el) => {
    el.addEventListener("animationend", () => {
      el.classList.remove("card-fresh");
    }, { once: true });
  });

  // v1.23: 도망 실패 직후 화면 상단 알림 토스트 표시 (피해량 즉시 피드백)
  if (fx && fx.fleeFailed && fx.seq && fx.seq !== lastFleeFailToastSeq && actionToast) {
    lastFleeFailToastSeq = fx.seq;
    const dmgTxt = fx.fleeHpLoss > 0 ? `적 반격으로 체력 -${fx.fleeHpLoss} 피해` : "적 반격을 방어/회피함";
    actionToast.textContent = `⚠️ 도망 실패! (성공률 ${fx.fleeChance}%) ${dmgTxt}`;
    actionToast.classList.remove("hidden");
    if (actionToastTimer) clearTimeout(actionToastTimer);
    actionToastTimer = setTimeout(() => {
      actionToast.classList.add("hidden");
    }, 2800);
  }

  prevHandUids = currentUids;
}
