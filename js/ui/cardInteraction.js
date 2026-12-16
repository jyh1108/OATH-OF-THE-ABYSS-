/**
 * 슬레이 더 스파이어 스타일 카드 롱프레스 확대 & 드래그 타겟팅 화살표 컨트롤러
 * - 모바일 롱터치 시 OS 텍스트 선택/복사/번역 팝업 완전 차단
 * - 카드를 꾹 누르면 손가락 위로 선명한 확대 카드 프리뷰 표시 (손을 떼도 오발동 없음)
 * - 카드를 위로 드래그하면:
 *   · 적 대상 카드: 카드 → 포인터 곡선 베지어 타겟팅 화살표 + 적 회전 조준 레티클 반응
 *   · 자가/이동/방어 카드: 카드가 손가락을 따라 부드럽게 이동 + 전장 드롭 오라 표시
 */
import { RARITY_META } from "../engine/cardRewards.js";
import { renderCardArtSvg, renderCardRarityGemSvg } from "./combatArt.js";
import { soundFx } from "../soundFx.js";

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
    card.minRange ||
    card.maxRange
  );
}

function isTouchEvent(e) {
  return e.pointerType === "touch" || e.pointerType === "pen";
}

function renderZoomCardHtml(card, check) {
  const rarity = card.rarity || "common";
  const rLabel = (RARITY_META[rarity] && RARITY_META[rarity].label) || "일반";
  const typeLabel = TYPE_LABELS[card.type] || "카드";
  const shortTypeLabel =
    card.damageKind === "magic" ? "🔮 마법" : card.damage ? "⚔️ 물리" : typeLabel;
  const rangeText = card.minRange ? `${card.minRange}~${card.maxRange}칸` : "전체";
  const targetKindText = isTargetedCard(card) ? "🎯 적에게 드래그하여 사용" : "✨ 위로 드래그하여 사용";

  return `
    <div class="zoom-card-frame type-${card.type} rarity-${rarity} ${check.ok ? "" : "unplayable"}">
      <span class="zoom-cost-medal">${card.cost}</span>
      ${renderCardRarityGemSvg(rarity)}

      <div class="zoom-card-top">
        <span class="zoom-type-pill">${shortTypeLabel}</span>
        <span class="draft-rarity-pill rarity-${rarity} with-gem">${renderCardRarityGemSvg(rarity)} ${rLabel}</span>
      </div>

      <div class="zoom-art-box">
        ${renderCardArtSvg(card)}
        <span class="zoom-range-badge">${card.damageKind === "magic" ? "🔮" : card.damage ? "⚔️" : ""}${rangeText}${card.exhaust ? " · 소멸" : ""}</span>
      </div>

      <div class="zoom-title-ribbon">${card.name}</div>

      <div class="zoom-desc-parchment">
        <p>${card.desc}</p>
      </div>

      <div class="zoom-status-foot ${check.ok ? "ok" : "warn"}">
        ${check.ok ? targetKindText : `⚠️ ${check.reason}`}
      </div>
    </div>
  `;
}

function buildBezierArrowMarkup({ x1, y1, x2, y2, state }) {
  // 슬더슬 특유의 위로 휘어지는 2차 베지어 곡선
  const midX = (x1 + x2) * 0.5;
  const lift = Math.min(180, Math.max(65, Math.hypot(x2 - x1, y2 - y1) * 0.36));
  const ctrlY = Math.min(y1, y2) - lift;

  const steps = 15;
  const dots = [];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const px = inv * inv * x1 + 2 * inv * t * midX + t * t * x2;
    const py = inv * inv * y1 + 2 * inv * t * ctrlY + t * t * y2;
    // 접선 각도 계산
    const tx = 2 * inv * (midX - x1) + 2 * t * (x2 - midX);
    const ty = 2 * inv * (ctrlY - y1) + 2 * t * (y2 - ctrlY);
    const deg = (Math.atan2(ty, tx) * 180) / Math.PI;
    const scale = (0.58 + t * 0.52).toFixed(2);
    dots.push(
      `<g transform="translate(${px.toFixed(1)},${py.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${scale})">
        <polygon points="-7,-5 8,0 -7,5 -3,0" class="oath-arrow-seg state-${state}" />
      </g>`
    );
  }

  // 끝단 화살촉 각도
  const endTx = x2 - midX;
  const endTy = y2 - ctrlY;
  const endDeg = (Math.atan2(endTy, endTx) * 180) / Math.PI;

  return `
    <path
      d="M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${midX.toFixed(1)} ${ctrlY.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}"
      fill="none"
      class="oath-arrow-glow state-${state}"
    />
    ${dots.join("")}
    <g transform="translate(${x2.toFixed(1)},${y2.toFixed(1)}) rotate(${endDeg.toFixed(1)})">
      <polygon points="-14,-11 16,0 -14,11 -6,0" class="oath-arrow-head state-${state}" />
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

  const showHint = (text, kind = "neutral", x = null, y = null) => {
    if (!hintPillEl) return;
    if (!text) {
      hintPillEl.classList.add("hidden");
      return;
    }
    hintPillEl.textContent = text;
    hintPillEl.className = `cb-drag-hint kind-${kind}`;
    if (x !== null && y !== null) {
      const vpRect = viewport.getBoundingClientRect();
      const clampedX = Math.max(84, Math.min(vpRect.width - 84, x - vpRect.left));
      const clampedY = Math.max(46, Math.min(vpRect.height - 46, y - vpRect.top - 42));
      hintPillEl.style.left = `${clampedX}px`;
      hintPillEl.style.top = `${clampedY}px`;
    } else {
      hintPillEl.style.left = "50%";
      hintPillEl.style.top = "22%";
    }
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
    zoomLayer.innerHTML = renderZoomCardHtml(card, check);
    zoomLayer.classList.remove("hidden");
  };

  const hideZoomPreview = () => {
    if (!zoomLayer) return;
    zoomLayer.classList.add("hidden");
    zoomLayer.innerHTML = "";
  };

  const hideTargetingFx = () => {
    if (arrowSvg) arrowSvg.innerHTML = "";
    if (reticleEl) reticleEl.classList.add("hidden");
    if (dropZoneEl) dropZoneEl.classList.add("hidden");
    root.querySelectorAll(".enemy-unit, [data-enemy-hud-uid]").forEach((el) => {
      el.classList.remove("target-locked", "target-blocked");
    });
    const playerWrap = root.querySelector(".player-unit");
    if (playerWrap) playerWrap.classList.remove("self-target-ready");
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

  const getEnemyHitInfo = (clientX, clientY) => {
    const enemyEls = Array.from(root.querySelectorAll(".enemy-unit[data-enemy-uid]"));
    if (enemyEls.length === 0) return { hit: false, uid: null, el: null, hudEl: null };

    const checkRect = (el, pad) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return (
        clientX >= r.left - pad &&
        clientX <= r.right + pad &&
        clientY >= r.top - pad &&
        clientY <= r.bottom + pad
      );
    };

    // 1) 같은 칸에 겹친 적의 개별 HP바 위에 포인터가 있으면 그 적을 최우선 정확 조준!
    const hudRows = Array.from(root.querySelectorAll("[data-enemy-hud-uid]"));
    for (const hudEl of hudRows) {
      if (checkRect(hudEl, 3)) {
        const uid = hudEl.dataset.enemyHudUid;
        const unitEl = enemyEls.find((u) => u.dataset.enemyUid === uid) || null;
        const fig = (unitEl && (unitEl.querySelector(".unit-figure-wrap") || unitEl)) || hudEl;
        const fr = fig.getBoundingClientRect();
        return {
          hit: true,
          uid,
          el: unitEl,
          hudEl,
          cx: fr.left + fr.width * 0.5,
          cy: fr.top + fr.height * 0.48
        };
      }
    }

    // 2) 스프라이트 또는 타일 위 조준 (겹친 칸에서는 포인터와 가장 가까운 스프라이트 중심 선택)
    let best = null;
    let bestDist = Infinity;

    for (const el of enemyEls) {
      const uid = el.dataset.enemyUid;
      const tile = el.dataset.enemyTile;
      const isClustered = el.classList.contains("in-cluster");
      const slotEl = tile !== undefined ? root.querySelector(`[data-tile="${tile}"]`) : null;
      const hit = checkRect(el, isClustered ? 8 : 18) || checkRect(slotEl, 4);
      if (!hit) continue;
      const fig = el.querySelector(".unit-figure-wrap") || el;
      const fr = fig.getBoundingClientRect();
      const cx = fr.left + fr.width * 0.5;
      const cy = fr.top + fr.height * 0.48;
      const d = Math.hypot(clientX - cx, clientY - cy);
      if (d < bestDist) {
        bestDist = d;
        const hudEl = root.querySelector(`.cluster-hud-row[data-enemy-hud-uid="${uid}"]`);
        best = { hit: true, uid, el, hudEl, cx, cy };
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
    if (card.damage) soundFx.playImpact();
    else if (card.block) soundFx.playShield();
    else soundFx.playCard();
    onPlayCard(card.uid, targetUid);
    return true;
  };

  const updateDragVisuals = (clientX, clientY) => {
    if (!drag) return;
    const { btn, card, check, targeted, startX, startY, originX, originY } = drag;
    const vpRect = viewport.getBoundingClientRect();
    const deckTopY = bottomDeckEl.getBoundingClientRect().top;
    const isAboveDeck = clientY < deckTopY + 14;

    if (targeted) {
      // 슬더슬 타겟팅 카드: 카드는 하단에서 살짝 올라온 채 고정되고 곡선 화살표가 포인터를 추적
      btn.classList.add("is-dragging", "is-aiming");
      btn.style.transform = "translateY(-26px) rotate(0deg) scale(1.08)";
      btn.style.zIndex = "60";

      const enemyHit = getEnemyHitInfo(clientX, clientY);
      const targetCheck = enemyHit.hit ? combat.canPlayCard(card, enemyHit.uid) : check;
      const x1 = originX - vpRect.left;
      const y1 = originY - vpRect.top - 48;
      const x2 = (enemyHit.hit ? enemyHit.cx : clientX) - vpRect.left;
      const y2 = (enemyHit.hit ? enemyHit.cy : clientY) - vpRect.top;

      let state = "aim";
      if (!targetCheck.ok) state = "invalid";
      else if (enemyHit.hit) state = "locked";

      if (arrowSvg) {
        arrowSvg.setAttribute("viewBox", `0 0 ${vpRect.width} ${vpRect.height}`);
        arrowSvg.innerHTML = buildBezierArrowMarkup({ x1, y1, x2, y2, state });
      }

      root.querySelectorAll(".enemy-unit, [data-enemy-hud-uid]").forEach((el) => {
        el.classList.remove("target-locked", "target-blocked");
      });

      if (enemyHit.hit) {
        if (reticleEl) {
          reticleEl.style.left = `${enemyHit.cx - vpRect.left}px`;
          reticleEl.style.top = `${enemyHit.cy - vpRect.top}px`;
          reticleEl.className = `cb-target-reticle state-${state}`;
        }
        if (enemyHit.el) {
          enemyHit.el.classList.toggle("target-locked", targetCheck.ok);
          enemyHit.el.classList.toggle("target-blocked", !targetCheck.ok);
        }
        if (enemyHit.hudEl) {
          enemyHit.hudEl.classList.toggle("target-locked", targetCheck.ok);
          enemyHit.hudEl.classList.toggle("target-blocked", !targetCheck.ok);
        }
        showHint(
          (() => { const te = combat.getEnemyByUid(enemyHit.uid); const hpTag = te ? ` (${te.name} ${te.hp}/${te.maxHp})` : ""; return targetCheck.ok ? `⚔️ [${card.name}]${hpTag}` : `⚠️ ${targetCheck.reason}`; })(),
          targetCheck.ok ? "ready" : "warn",
          enemyHit.cx,
          enemyHit.cy - 22
        );
      } else {
        if (reticleEl) reticleEl.classList.add("hidden");
        showHint(
          check.ok
            ? isAboveDeck
              ? `🎯 적에게 화살표를 조준하세요`
              : `⬆️ 위로 드래그해 적을 조준`
            : `⚠️ ${check.reason}`,
          check.ok ? "neutral" : "warn",
          clientX,
          clientY
        );
      }
      drag.targetUid = enemyHit.hit ? enemyHit.uid : null;
      drag.canDropNow = Boolean(enemyHit.hit && targetCheck.ok);
      drag.dropBlockedReason = enemyHit.hit && !targetCheck.ok ? targetCheck.reason : null;
    } else {
      // 비타겟 카드(방어/이동/스킬): 카드가 손가락을 따라 기울어지며 부드럽게 비행
      const dx = clientX - startX;
      const dy = clientY - startY;
      const tilt = Math.max(-14, Math.min(14, dx * 0.09)).toFixed(1);
      btn.classList.add("is-dragging");
      btn.style.transform = `translate(${dx.toFixed(1)}px, ${(dy - 14).toFixed(1)}px) rotate(${tilt}deg) scale(1.1)`;
      btn.style.zIndex = "65";

      const playerUnitEl = root.querySelector(".player-unit");
      if (dropZoneEl) {
        dropZoneEl.classList.toggle("hidden", !isAboveDeck);
        dropZoneEl.classList.toggle("ready", Boolean(isAboveDeck && check.ok));
        dropZoneEl.classList.toggle("invalid", Boolean(isAboveDeck && !check.ok));
      }
      if (playerUnitEl) {
        playerUnitEl.classList.toggle("self-target-ready", Boolean(isAboveDeck && check.ok));
      }

      if (isAboveDeck) {
        showHint(
          check.ok ? `✨ 놓아서 [${card.name}] 발동!` : `⚠️ ${check.reason}`,
          check.ok ? "ready" : "warn",
          clientX,
          clientY - 20
        );
      } else {
        showHint(
          check.ok ? "⬆️ 전장 위로 드래그하여 사용" : `⚠️ ${check.reason}`,
          check.ok ? "neutral" : "warn",
          clientX,
          clientY - 12
        );
      }

      drag.canDropNow = Boolean(isAboveDeck && check.ok);
      drag.dropBlockedReason = isAboveDeck && !check.ok ? check.reason : null;
    }
  };

  const finishDrag = (e, cancelled = false) => {
    if (!drag) return;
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

    // 1) 드래그 모드였다면 드롭 판정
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

    // 2) 꾹 눌러 확대 보기 모드였다면 손을 떼면 안전하게 닫힘 (오발동 방지)
    if (d.mode === "hold") {
      hideZoomPreview();
      showHint("");
      clearHighlights();
      return;
    }

    // 3) 짧은 클릭/탭 처리
    if (d.wasTouch) {
      // 모바일 1탭: 확대 카드 표시 + 사거리 미리보기 / 같은 카드 2탭: 사용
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
      // PC 마우스 빠른 클릭: 즉시 사용 (불가 시 사유 표시)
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

    // 16px 이상 움직이면 즉시 드래그(화살표/이동) 모드로 전환!
    if (drag.mode !== "drag" && (moved > 16 || dy < -18)) {
      if (drag.holdTimer) {
        clearTimeout(drag.holdTimer);
        drag.holdTimer = null;
      }
      drag.mode = "drag";
      drag.btn.classList.remove("is-inspecting");
      hideZoomPreview();
      soundFx.playClick();
    }

    if (drag.mode === "drag") {
      updateDragVisuals(e.clientX, e.clientY);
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

  // 각 손패 카드에 포인터 이벤트 바인딩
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

      applyCardPreview(card);

      const state = {
        pointerId: e.pointerId,
        btn,
        card,
        check,
        targeted: isTargetedCard(card),
        wasTouch: isTouchEvent(e),
        startX: e.clientX,
        startY: e.clientY,
        originX: rect.left + rect.width * 0.5,
        originY: rect.top + rect.height * 0.5,
        mode: "press", // "press" | "hold" | "drag"
        canDropNow: false,
        dropBlockedReason: null,
        holdTimer: null
      };

      // 145ms 이상 꾹 누르면 손가락 위로 선명하게 확대 카드 프리뷰 오픈!
      state.holdTimer = setTimeout(() => {
        if (!drag || drag.pointerId !== state.pointerId || drag.mode !== "press") return;
        drag.mode = "hold";
        btn.classList.add("is-inspecting");
        soundFx.playClick();
        showZoomPreview(card, check);
      }, 145);

      drag = state;
    });
  });

  // 적 스프라이트 또는 겹침 HP바 클릭: 카드 선택 중이면 해당 적에게 사용, 미선택 중이면 주 표적 지정
  const bindEnemyTargetClick = (el, targetUid) => {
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

  // 아레나 빈 곳 클릭 시 선택 해제
  arenaEl.addEventListener("click", () => {
    if (selectedUid !== null) clearSelection();
  });

  activeCleanup = () => {
    if (drag && drag.holdTimer) clearTimeout(drag.holdTimer);
    if (toastTimer) clearTimeout(toastTimer);
    window.removeEventListener("pointermove", onWindowPointerMove);
    window.removeEventListener("pointerup", onWindowPointerUp);
    window.removeEventListener("pointercancel", onWindowPointerCancel);
    drag = null;
  };
}
