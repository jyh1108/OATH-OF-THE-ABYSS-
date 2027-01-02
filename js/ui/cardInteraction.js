/**
 * 고성능 슬레이 더 스파이어 스타일 카드 확대 & GPU 무렉 드래그 컨트롤러 (v0.54)
 * - 드래그 시작 시 모든 DOM 좌표 1회 캐싱 + rAF 프레임 병합 + GPU translate3d 이동으로 드래그 렉 완전 제거
 * - 2:3 세로형 정통 TCG 카드 비율의 꾹 누르기 확대 프리뷰
 */
import { RARITY_META } from "../engine/cardRewards.js";
import { renderCardArtSvg, renderCardRarityGemSvg } from "./combatArt.js";
import { soundFx } from "../soundFx.js";
import { fitCardsInContainer } from "./cardTextFit.js";

const TYPE_LABELS = {
  attack: "공격",
  defense: "방어",
  move: "이동",
  skill: "스킬",
  curse: "방해"
};

let activeCleanup = null;

export function detachCardInteraction() {
  if (typeof activeCleanup === "function") {
    activeCleanup();
    activeCleanup = null;
  }
}

export function isTargetedCard(card) {
  if (!card) return false;
  if (card.aoeAll || card.aoeRange) return false;
  return Boolean(
    card.damage ||
    card.poison ||
    card.burn ||
    card.mark ||
    card.weak ||
    card.knockback ||
    card.pull ||
    card.doublePoison ||
    card.doubleBurn ||
    card.bleed ||
    card.flipBehind ||
    card.burnDetonateMult ||
    card.missingHpPctDamage ||
    card.minRange ||
    card.maxRange
  );
}

function isTouchEvent(e) {
  return e.pointerType === "touch" || e.pointerType === "pen";
}

function renderZoomCardHtml(card, check, combat = null) {
  const rarity = card.rarity || "common";
  const rLabel = (RARITY_META[rarity] && RARITY_META[rarity].label) || "일반";
  const typeLabel = TYPE_LABELS[card.type] || "카드";
  const shortTypeLabel =
    card.damageKind === "magic" ? "마법" : card.damage ? "공격" : typeLabel;
  const effCost = combat && combat.getCardEffectiveCost ? combat.getCardEffectiveCost(card) : card.cost;
  const isDiscounted = effCost < (card.cost || 0);
  const effRange = combat && combat.getCardEffectiveRange
    ? combat.getCardEffectiveRange(card)
    : { minRange: card.minRange || 0, maxRange: card.maxRange || 0, boosted: false };
  const rangeText = card.aoeAll
    ? "전장 전체"
    : effRange.minRange
    ? `${effRange.minRange === effRange.maxRange ? `${effRange.minRange}칸` : `${effRange.minRange}~${effRange.maxRange}칸`}${card.aoeRange ? " 광역" : ""}`
    : "전체";
  const targetKindText = isTargetedCard(card) ? "🎯 적에게 드래그하여 사용" : "✨ 위로 드래그하여 사용";
  const resNotes = combat && combat.getCardResonanceNotes ? combat.getCardResonanceNotes(card) : [];
  const hasRes = Boolean(effRange.boosted || resNotes.length > 0);

  return `
    <div class="zoom-card-frame type-${card.type} rarity-${rarity} ${card.signature ? "is-signature" : ""} ${card.upgraded ? "is-upgraded" : ""} ${check.ok ? "" : "unplayable"}">
      <span class="zoom-cost-medal ${isDiscounted || (card.upgraded && card.baseCost !== undefined && card.cost < card.baseCost) ? "is-discounted" : ""}">${effCost}</span>
      ${renderCardRarityGemSvg(rarity)}

      <div class="zoom-art-box">
        ${renderCardArtSvg(card)}
      </div>

      <div class="zoom-title-ribbon">${card.name}</div>

      <div class="zoom-desc-parchment">
        <span class="zoom-meta-sub">
          ${card.signature ? `✦ 고유 · 보존 · 소멸 · ${rangeText}` : `${shortTypeLabel} · ${rLabel} · ${rangeText}${card.exhaust ? " · 소멸" : ""}`}${card.upgraded ? ` <em class="zoom-upg-tag">✦강화</em>` : ""}${hasRes ? ` <em class="zoom-res-tag">(공명)</em>` : ""}
        </span>
        <p>${card.signature ? String(card.desc || "").replace(/^선천성\s*·\s*보존\s*·\s*소멸\.\s*/, "") : card.desc}</p>
        ${
          resNotes.length > 0
            ? `<div class="zoom-resonance-notes">${resNotes
                .slice(0, 2)
                .map((n) => `<span>${n}</span>`)
                .join("")}</div>`
            : ""
        }
      </div>

      ${(() => {
        if (!check.ok || !combat || typeof combat.estimateCardDamagePreview !== "function") return "";
        const est = combat.estimateCardDamagePreview(card, null);
        if (!est || !est.primary) return "";
        const p = est.primary;
        const multiTag = p.hits > 1 ? ` (${p.hitDamages[0]}×${p.hits}타)` : "";
        const blkTag = p.totalBlocked > 0 ? ` · 🛡️막힘 ${p.totalBlocked}` : "";
        const killTag = p.lethal ? " · 💀처치!" : ` (${p.curHp}→${p.afterHp})`;
        return `<div class="zoom-dmg-preview ${p.lethal ? "is-lethal" : ""}">💥 예상 피해: <strong>-${p.totalHpLoss}</strong>${multiTag}${blkTag}${killTag}</div>`;
      })()}

      <div class="zoom-status-foot ${check.ok ? "ok" : "warn"}">
        ${check.ok ? targetKindText : `⚠️ ${check.reason}`}
      </div>
    </div>
  `;
}

function buildBezierArrowMarkup({ x1, y1, x2, y2, state }) {
  const midX = (x1 + x2) * 0.5;
  const lift = Math.min(160, Math.max(58, Math.hypot(x2 - x1, y2 - y1) * 0.34));
  const ctrlY = Math.min(y1, y2) - lift;

  const endTx = x2 - midX;
  const endTy = y2 - ctrlY;
  const endDeg = (Math.atan2(endTy, endTx) * 180) / Math.PI;

  // 초경량 단일 베지어 점선 경로 + 화살촉 (모바일 저발열·60fps 무렉)
  return `
    <path
      d="M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${midX.toFixed(1)} ${ctrlY.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}"
      fill="none"
      class="oath-arrow-glow state-${state}"
    />
    <path
      d="M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${midX.toFixed(1)} ${ctrlY.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}"
      fill="none"
      class="oath-arrow-dash state-${state}"
    />
    <g transform="translate(${x2.toFixed(1)},${y2.toFixed(1)}) rotate(${endDeg.toFixed(1)})">
      <polygon points="-13,-10 15,0 -13,10 -5,0" class="oath-arrow-head state-${state}" />
    </g>
  `;
}

export function bindCombatCardInteractions({
  root,
  combat,
  onPlayCard,
  onSelectTarget,
  applyCardPreview,
  clearHighlights
}) {
  detachCardInteraction();

  const viewport = root.querySelector(".combat-viewport");
  const arenaEl = root.querySelector(".combat-arena-layer");
  const bottomDeckEl = root.querySelector(".combat-bottom-deck");
  const zoomLayer = root.querySelector("#cb-card-zoom");
  const arrowSvg = root.querySelector("#cb-target-arrow-svg");
  const reticleEl = root.querySelector("#cb-target-reticle");
  const hintPillEl = root.querySelector("#cb-drag-hint");
  const dropZoneEl = root.querySelector("#cb-drop-zone");

  if (!viewport || !arenaEl || !bottomDeckEl) return;

  let selectedUid = null;
  let drag = null;
  let toastTimer = null;
  let dragRafId = null;
  let pendingX = 0;
  let pendingY = 0;

  // Diff 상태 캐시 (불필요한 DOM/클래스 재적용 방지)
  let lastHintText = "";
  let lastHintKind = "";
  let lastHintVisible = false;
  let lastDropState = "";
  let lastLockedEl = null;
  let lastLockedHudEl = null;
  let lastLockedOk = null;
  let lastSelfReady = false;
  let lastReticleState = "";
  let cachedPlayerEl = root.querySelector(".player-unit");

  const showHint = (text, kind = "neutral", x = null, y = null, cachedVpRect = null) => {
    if (!hintPillEl) return;
    if (!text) {
      if (lastHintVisible) {
        hintPillEl.classList.add("hidden");
        lastHintVisible = false;
        lastHintText = "";
      }
      return;
    }
    if (text !== lastHintText) {
      hintPillEl.textContent = text;
      lastHintText = text;
    }
    if (!lastHintVisible || kind !== lastHintKind) {
      hintPillEl.className = `cb-drag-hint kind-${kind}`;
      lastHintKind = kind;
      lastHintVisible = true;
    }
    const vpRect = cachedVpRect || viewport.getBoundingClientRect();
    let tx;
    let ty;
    if (x !== null && y !== null) {
      tx = Math.max(88, Math.min(vpRect.width - 88, x - vpRect.left));
      ty = Math.max(44, Math.min(vpRect.height - 44, y - vpRect.top - 42));
    } else {
      tx = vpRect.width * 0.5;
      ty = vpRect.height * 0.24;
    }
    hintPillEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) translate(-50%, -50%)`;
  };

  const flashRejectToast = (reason) => {
    soundFx.playClassSelect("locked");
    showHint(`⚠️ ${reason}`, "warn");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (!drag) showHint("");
    }, 1150);
  };

  const showZoomPreview = (card, check) => {
    if (!zoomLayer) return;
    zoomLayer.innerHTML = renderZoomCardHtml(card, check, combat);
    zoomLayer.classList.remove("hidden");
    fitCardsInContainer(zoomLayer);
  };

  const hideZoomPreview = () => {
    if (!zoomLayer) return;
    zoomLayer.classList.add("hidden");
    zoomLayer.innerHTML = "";
  };

  const clearLockedEnemyVisuals = () => {
    if (lastLockedEl) {
      lastLockedEl.classList.remove("target-locked", "target-blocked");
      lastLockedEl = null;
    }
    if (lastLockedHudEl) {
      lastLockedHudEl.classList.remove("target-locked", "target-blocked");
      lastLockedHudEl = null;
    }
    lastLockedOk = null;
  };

  const hideTargetingFx = () => {
    if (arrowSvg) arrowSvg.innerHTML = "";
    if (reticleEl && lastReticleState !== "") {
      reticleEl.classList.add("hidden");
      lastReticleState = "";
    }
    if (dropZoneEl && lastDropState !== "") {
      dropZoneEl.classList.add("hidden");
      dropZoneEl.classList.remove("ready", "invalid");
      lastDropState = "";
    }
    clearLockedEnemyVisuals();
    if (cachedPlayerEl && lastSelfReady) {
      cachedPlayerEl.classList.remove("self-target-ready");
      lastSelfReady = false;
    }
  };

  const clearSelection = () => {
    selectedUid = null;
    root.querySelectorAll("[data-card-uid]").forEach((b) => {
      b.classList.remove("is-selected", "is-inspecting", "is-dragging");
      b.style.transform = "";
      b.style.zIndex = b.dataset.baseZ || "";
    });
    hideZoomPreview();
    hideTargetingFx();
    showHint("");
    clearHighlights();
  };

  // 드래그 시작 시 1회만 DOM 좌표 스냅샷 생성 (드래그 중 getBoundingClientRect 호출 0회!)
  const buildDragHitCache = () => {
    const vpRect = viewport.getBoundingClientRect();
    const deckTopY = bottomDeckEl.getBoundingClientRect().top;
    cachedPlayerEl = root.querySelector(".player-unit");

    const enemyEls = Array.from(root.querySelectorAll(".enemy-unit[data-enemy-uid]"));
    const enemies = enemyEls.map((el) => {
      const uid = el.dataset.enemyUid;
      const tile = el.dataset.enemyTile;
      const isClustered = el.classList.contains("in-cluster");
      const slotEl = tile !== undefined ? root.querySelector(`[data-tile="${tile}"]`) : null;
      const fig = el.querySelector(".unit-figure-wrap") || el;
      const fr = fig.getBoundingClientRect();
      const hudEl = root.querySelector(`.cluster-hud-row[data-enemy-hud-uid="${uid}"]`);
      return {
        uid,
        el,
        hudEl,
        pad: isClustered ? 8 : 18,
        rect: el.getBoundingClientRect(),
        slotRect: slotEl ? slotEl.getBoundingClientRect() : null,
        cx: fr.left + fr.width * 0.5,
        cy: fr.top + fr.height * 0.48
      };
    });

    const hudTargets = Array.from(root.querySelectorAll("[data-enemy-hud-uid]")).map((hudEl) => {
      const uid = hudEl.dataset.enemyHudUid;
      const match = enemies.find((en) => en.uid === uid) || null;
      const r = hudEl.getBoundingClientRect();
      return {
        uid,
        hudEl,
        rect: r,
        el: match ? match.el : null,
        cx: match ? match.cx : r.left + r.width * 0.5,
        cy: match ? match.cy : r.top + r.height * 0.5
      };
    });

    if (arrowSvg) {
      arrowSvg.setAttribute("viewBox", `0 0 ${vpRect.width} ${vpRect.height}`);
    }

    return { vpRect, deckTopY, enemies, hudTargets };
  };

  const hitRect = (r, x, y, pad) =>
    Boolean(r && x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad);

  const getEnemyHitFromCache = (cache, clientX, clientY) => {
    if (!cache || cache.enemies.length === 0) return { hit: false, uid: null, el: null, hudEl: null };

    for (const h of cache.hudTargets) {
      if (hitRect(h.rect, clientX, clientY, 3)) {
        return { hit: true, uid: h.uid, el: h.el, hudEl: h.hudEl, cx: h.cx, cy: h.cy };
      }
    }

    let best = null;
    let bestDist = Infinity;
    for (const en of cache.enemies) {
      if (!hitRect(en.rect, clientX, clientY, en.pad) && !hitRect(en.slotRect, clientX, clientY, 4)) continue;
      const d = Math.hypot(clientX - en.cx, clientY - en.cy);
      if (d < bestDist) {
        bestDist = d;
        best = { hit: true, uid: en.uid, el: en.el, hudEl: en.hudEl, cx: en.cx, cy: en.cy };
      }
    }
    return best || { hit: false, uid: null, el: null, hudEl: null };
  };

  const executeCard = (card, check, targetUid = null) => {
    const finalCheck = targetUid ? combat.canPlayCard(card, targetUid) : check;
    if (!finalCheck.ok) {
      flashRejectToast(finalCheck.reason);
      return false;
    }
    soundFx.playCard();
    onPlayCard(card.uid, targetUid);
    return true;
  };

  const updateDragVisuals = (clientX, clientY) => {
    if (!drag || !drag.cache) return;
    const { btn, card, check, targeted, startX, startY, originX, originY, cache } = drag;
    const { vpRect, deckTopY } = cache;
    const isAboveDeck = clientY < deckTopY + 14;

    if (targeted) {
      if (!drag.aimInit) {
        drag.aimInit = true;
        btn.classList.add("is-dragging", "is-aiming");
        btn.style.transform = "translate3d(0, -26px, 0) scale(1.08)";
        btn.style.zIndex = "60";
      }

      const enemyHit = getEnemyHitFromCache(cache, clientX, clientY);
      const targetCheck = enemyHit.hit ? combat.canPlayCard(card, enemyHit.uid) : check;
      const x1 = originX - vpRect.left;
      const y1 = originY - vpRect.top - 48;
      const x2 = (enemyHit.hit ? enemyHit.cx : clientX) - vpRect.left;
      const y2 = (enemyHit.hit ? enemyHit.cy : clientY) - vpRect.top;

      let state = "aim";
      if (!targetCheck.ok) state = "invalid";
      else if (enemyHit.hit) state = "locked";

      if (arrowSvg) {
        arrowSvg.innerHTML = buildBezierArrowMarkup({ x1, y1, x2, y2, state });
      }

      if (enemyHit.hit) {
        if (reticleEl) {
          const rx = enemyHit.cx - vpRect.left;
          const ry = enemyHit.cy - vpRect.top;
          reticleEl.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0) translate(-50%, -50%)`;
          if (lastReticleState !== state) {
            reticleEl.className = `cb-target-reticle state-${state}`;
            lastReticleState = state;
          }
        }
        if (lastLockedEl !== enemyHit.el || lastLockedHudEl !== enemyHit.hudEl || lastLockedOk !== targetCheck.ok) {
          clearLockedEnemyVisuals();
          const cls = targetCheck.ok ? "target-locked" : "target-blocked";
          if (enemyHit.el) enemyHit.el.classList.add(cls);
          if (enemyHit.hudEl) enemyHit.hudEl.classList.add(cls);
          lastLockedEl = enemyHit.el;
          lastLockedHudEl = enemyHit.hudEl;
          lastLockedOk = targetCheck.ok;
        }
        const te = combat.getEnemyByUid(enemyHit.uid);
        let hintMsg = "";
        let hintKind = targetCheck.ok ? "ready" : "warn";
        if (!targetCheck.ok) {
          hintMsg = `⚠️ ${targetCheck.reason}`;
        } else {
          const est = typeof combat.estimateCardDamagePreview === "function"
            ? combat.estimateCardDamagePreview(card, enemyHit.uid)
            : null;
          const p = est && est.primary;
          if (p) {
            const hitDetail = p.hits > 1
              ? (p.hitDamages.every((d) => d === p.hitDamages[0])
                  ? `${p.hitDamages[0]}×${p.hits}`
                  : p.hitDamages.join("+"))
              : "";
            const hitParen = hitDetail ? ` (${hitDetail}타)` : "";
            const blkStr = p.totalBlocked > 0 ? ` · 🛡️막힘 ${p.totalBlocked}` : "";
            const ocStr = p.overchargeTriggered ? " ⚡과충전" : "";
            if (p.lethal) {
              hintKind = "lethal";
              hintMsg = `💀 [${card.name}]${ocStr} → -${p.totalHpLoss} 처치!${hitParen}${blkStr} (${p.curHp}→0)`;
            } else if (p.totalHpLoss === 0 && p.totalBlocked > 0) {
              hintMsg = `⚔️ [${card.name}]${ocStr} → 🛡️방어 막힘 ${p.totalBlocked} (체력 -0)`;
            } else {
              hintMsg = `⚔️ [${card.name}]${ocStr} → -${p.totalHpLoss} 피해${hitParen}${blkStr} (${p.curHp}→${p.afterHp})`;
            }
          } else {
            const hpTag = te ? ` (${te.name} ${te.hp}/${te.maxHp})` : "";
            hintMsg = `⚔️ [${card.name}]${hpTag}`;
          }
        }
        showHint(hintMsg, hintKind, enemyHit.cx, enemyHit.cy - 22, vpRect);
      } else {
        if (reticleEl && lastReticleState !== "") {
          reticleEl.classList.add("hidden");
          lastReticleState = "";
        }
        clearLockedEnemyVisuals();
        showHint(
          check.ok
            ? isAboveDeck
              ? "🎯 적에게 화살표를 조준하세요"
              : "⬆️ 위로 드래그해 적을 조준"
            : `⚠️ ${check.reason}`,
          check.ok ? "neutral" : "warn",
          clientX,
          clientY,
          vpRect
        );
      }
      drag.targetUid = enemyHit.hit ? enemyHit.uid : null;
      drag.canDropNow = Boolean(enemyHit.hit && targetCheck.ok);
      drag.dropBlockedReason = enemyHit.hit && !targetCheck.ok ? targetCheck.reason : null;
    } else {
      // 비타겟 카드(방어/이동/스킬): GPU translate3d 전용 이동 (레이아웃 리플로우 0회!)
      const dx = clientX - startX;
      const dy = clientY - startY;
      const tilt = Math.max(-12, Math.min(12, dx * 0.08)).toFixed(1);
      if (!drag.aimInit) {
        drag.aimInit = true;
        btn.classList.add("is-dragging");
        btn.style.zIndex = "65";
      }
      btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy - 14).toFixed(1)}px, 0) rotate(${tilt}deg) scale(1.06)`;

      const nextDropState = !isAboveDeck ? "hidden" : check.ok ? "ready" : "invalid";
      if (dropZoneEl && nextDropState !== lastDropState) {
        dropZoneEl.classList.toggle("hidden", nextDropState === "hidden");
        dropZoneEl.classList.toggle("ready", nextDropState === "ready");
        dropZoneEl.classList.toggle("invalid", nextDropState === "invalid");
        lastDropState = nextDropState;
      }

      const nextSelfReady = Boolean(isAboveDeck && check.ok);
      if (cachedPlayerEl && nextSelfReady !== lastSelfReady) {
        cachedPlayerEl.classList.toggle("self-target-ready", nextSelfReady);
        lastSelfReady = nextSelfReady;
      }

      if (isAboveDeck) {
        let aoeMsg = check.ok ? `✨ 놓아서 [${card.name}] 발동!` : `⚠️ ${check.reason}`;
        let aoeKind = check.ok ? "ready" : "warn";
        if (check.ok && typeof combat.estimateCardDamagePreview === "function") {
          const est = combat.estimateCardDamagePreview(card, null);
          if (est && est.targets && est.targets.length > 0) {
            const killCnt = est.targets.filter((t) => t.lethal).length;
            if (est.targets.length === 1) {
              const p = est.targets[0];
              const blkStr = p.totalBlocked > 0 ? ` · 🛡️막힘 ${p.totalBlocked}` : "";
              if (p.lethal) {
                aoeKind = "lethal";
                aoeMsg = `💀 [${card.name}] → -${p.totalHpLoss} 처치!${blkStr} (${p.curHp}→0)`;
              } else {
                aoeMsg = `💥 [${card.name}] → -${p.totalHpLoss} 피해${blkStr} (${p.curHp}→${p.afterHp})`;
              }
            } else {
              const dmgs = est.targets.map((t) => (t.lethal ? `💀-${t.totalHpLoss}` : `-${t.totalHpLoss}`)).join(" / ");
              if (killCnt > 0) aoeKind = "lethal";
              aoeMsg = `💥 [${card.name}] (적 ${est.targets.length}명) → ${dmgs}`;
            }
          }
        }
        showHint(aoeMsg, aoeKind, clientX, clientY - 20, vpRect);
      } else {
        showHint(
          check.ok ? "⬆️ 전장 위로 드래그하여 사용" : `⚠️ ${check.reason}`,
          check.ok ? "neutral" : "warn",
          clientX,
          clientY - 12,
          vpRect
        );
      }

      drag.canDropNow = nextSelfReady;
      drag.dropBlockedReason = isAboveDeck && !check.ok ? check.reason : null;
    }
  };

  const flushDragFrame = () => {
    dragRafId = null;
    if (!drag || drag.mode !== "drag") return;
    updateDragVisuals(pendingX, pendingY);
  };

  const finishDrag = (e, cancelled = false) => {
    if (!drag) return;
    if (dragRafId !== null) {
      cancelAnimationFrame(dragRafId);
      dragRafId = null;
      if (!cancelled && drag.mode === "drag" && e) {
        updateDragVisuals(e.clientX, e.clientY);
      }
    }
    const d = drag;
    drag = null;

    if (d.holdTimer) clearTimeout(d.holdTimer);
    try {
      if (d.btn.hasPointerCapture && d.btn.hasPointerCapture(d.pointerId)) {
        d.btn.releasePointerCapture(d.pointerId);
      }
    } catch {
      // ignore
    }

    d.btn.classList.remove("is-dragging", "is-aiming", "is-inspecting");
    d.btn.style.transform = "";
    d.btn.style.zIndex = d.btn.dataset.baseZ || "";
    hideTargetingFx();

    if (cancelled) {
      hideZoomPreview();
      showHint("");
      clearHighlights();
      return;
    }

    if (d.mode === "drag") {
      hideZoomPreview();
      showHint("");
      clearHighlights();
      if (d.canDropNow) {
        selectedUid = null;
        executeCard(d.card, d.check, d.targetUid || null);
      } else if (d.dropBlockedReason) {
        flashRejectToast(d.dropBlockedReason);
      }
      return;
    }

    if (d.mode === "hold") {
      hideZoomPreview();
      showHint("");
      clearHighlights();
      return;
    }

    if (d.wasTouch) {
      if (selectedUid === d.card.uid) {
        clearSelection();
        executeCard(d.card, d.check);
      } else {
        clearSelection();
        selectedUid = d.card.uid;
        d.btn.classList.add("is-selected");
        d.btn.style.zIndex = "45";
        soundFx.playClick();
        applyCardPreview(d.card);
        showZoomPreview(d.card, d.check);
      }
    } else {
      clearSelection();
      executeCard(d.card, d.check);
    }
  };

  const onWindowPointerMove = (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.preventDefault();
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const moved = Math.hypot(dx, dy);

    if (drag.mode !== "drag" && (moved > 14 || dy < -16)) {
      if (drag.holdTimer) {
        clearTimeout(drag.holdTimer);
        drag.holdTimer = null;
      }
      drag.mode = "drag";
      drag.cache = buildDragHitCache();
      drag.btn.classList.remove("is-inspecting");
      hideZoomPreview();
      soundFx.playClick();
    }

    if (drag.mode === "drag") {
      pendingX = e.clientX;
      pendingY = e.clientY;
      if (dragRafId === null) {
        dragRafId = requestAnimationFrame(flushDragFrame);
      }
    }
  };

  const onWindowPointerUp = (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    finishDrag(e, false);
  };

  const onWindowPointerCancel = (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    finishDrag(e, true);
  };

  window.addEventListener("pointermove", onWindowPointerMove, { passive: false });
  window.addEventListener("pointerup", onWindowPointerUp);
  window.addEventListener("pointercancel", onWindowPointerCancel);

  root.querySelectorAll("[data-card-uid]").forEach((btn) => {
    const uid = Number(btn.dataset.cardUid);
    const card = combat.deck.hand.find((c) => c.uid === uid);
    if (!card) return;
    const check = combat.canPlayCard(card);

    btn.addEventListener("contextmenu", (e) => e.preventDefault());

    btn.addEventListener("mouseenter", () => {
      if (drag) return;
      applyCardPreview(card);
    });

    btn.addEventListener("mouseleave", () => {
      if (drag) return;
      if (selectedUid === null) clearHighlights();
    });

    btn.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      if (toastTimer) clearTimeout(toastTimer);
      const rect = btn.getBoundingClientRect();

      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      btn.classList.remove("card-fresh");
      const liveCheck = combat.canPlayCard(card);
      applyCardPreview(card);

      const state = {
        pointerId: e.pointerId,
        btn,
        card,
        check: liveCheck,
        targeted: isTargetedCard(card),
        wasTouch: isTouchEvent(e),
        startX: e.clientX,
        startY: e.clientY,
        originX: rect.left + rect.width * 0.5,
        originY: rect.top + rect.height * 0.5,
        mode: "press",
        aimInit: false,
        cache: null,
        canDropNow: false,
        dropBlockedReason: null,
        holdTimer: null
      };

      state.holdTimer = setTimeout(() => {
        if (!drag || drag.pointerId !== state.pointerId || drag.mode !== "press") return;
        drag.mode = "hold";
        btn.classList.add("is-inspecting");
        soundFx.playClick();
        showZoomPreview(card, state.check);
      }, 145);

      drag = state;
    });
  });

  const bindEnemyTargetClick = (el, targetUid) => {
    el.addEventListener("mouseenter", () => {
      if (drag || selectedUid === null) return;
      const card = combat.deck.hand.find((c) => c.uid === selectedUid);
      if (!card || !isTargetedCard(card)) return;
      const tCheck = combat.canPlayCard(card, targetUid);
      const vpRect = viewport.getBoundingClientRect();
      const fig = el.querySelector(".unit-figure-wrap") || el;
      const fr = fig.getBoundingClientRect();
      const cx = fr.left + fr.width * 0.5;
      const cy = fr.top + fr.height * 0.48;
      if (!tCheck.ok) {
        showHint(`⚠️ ${tCheck.reason}`, "warn", cx, cy - 22, vpRect);
        return;
      }
      const est = typeof combat.estimateCardDamagePreview === "function"
        ? combat.estimateCardDamagePreview(card, targetUid)
        : null;
      const p = est && est.primary;
      if (p) {
        const blkStr = p.totalBlocked > 0 ? ` · 🛡️막힘 ${p.totalBlocked}` : "";
        const msg = p.lethal
          ? `💀 [${card.name}] → -${p.totalHpLoss} 처치!${blkStr} (${p.curHp}→0)`
          : `⚔️ [${card.name}] → -${p.totalHpLoss} 피해${blkStr} (${p.curHp}→${p.afterHp})`;
        showHint(msg, p.lethal ? "lethal" : "ready", cx, cy - 22, vpRect);
      }
    });
    el.addEventListener("mouseleave", () => {
      if (!drag && selectedUid !== null) showHint("");
    });
    el.addEventListener("click", (e) => {
      if (e.target && e.target.closest && e.target.closest(".buff-shape-btn")) return;
      e.stopPropagation();
      if (selectedUid !== null) {
        const card = combat.deck.hand.find((c) => c.uid === selectedUid);
        if (!card) return;
        const check = combat.canPlayCard(card, targetUid);
        clearSelection();
        executeCard(card, check, targetUid);
        return;
      }
      if (onSelectTarget && targetUid) {
        soundFx.playClick();
        onSelectTarget(targetUid);
      }
    });
  };

  root.querySelectorAll(".enemy-unit[data-enemy-uid]").forEach((el) => {
    bindEnemyTargetClick(el, el.dataset.enemyUid);
  });
  root.querySelectorAll("[data-enemy-hud-uid]").forEach((el) => {
    bindEnemyTargetClick(el, el.dataset.enemyHudUid);
  });

  arenaEl.addEventListener("click", () => {
    if (selectedUid !== null) clearSelection();
  });

  activeCleanup = () => {
    if (dragRafId !== null) {
      cancelAnimationFrame(dragRafId);
      dragRafId = null;
    }
    if (drag && drag.holdTimer) clearTimeout(drag.holdTimer);
    if (toastTimer) clearTimeout(toastTimer);
    window.removeEventListener("pointermove", onWindowPointerMove);
    window.removeEventListener("pointerup", onWindowPointerUp);
    window.removeEventListener("pointercancel", onWindowPointerCancel);
    drag = null;
  };
}
