/**
 * 전투 타격감 · 무기/속성별 이펙트(VFX) · 다단 연타 시차 · WebAudio 타격음 엔진 (v0.76)
 * - 단검·레이피어(tempo: "fast"): 빠르고 경쾌한 템포 (연타 68ms · 날카로운 고주파 참격/찌르기 · 가벼운 진동)
 * - 그 외 모든 무기·마법(tempo: "heavy"): 묵직하고 강조된 템포 (연타 118ms · 굵은 충격파/기둥 · 깊은 저음 타격 & 강한 진동)
 * - 순수 GPU transform/opacity + 경량 인라인 SVG 오버레이 (고부하 블러 필터 0)
 */
import { soundFx } from "../soundFx.js";
import { triggerPlayerWeaponMotion, stopPlayerWeaponMotions } from "./modularCharacterBridge.js";
import { isPreloadedImageReady, ensureImagePreloaded } from "./combatArt.js";
import {
  initVfx,
  mergeVfxConfig,
  playCardVfx,
  updateVfx,
  renderVfx,
  getShakeOffset,
  getVfxRenderer
} from "../vfxRenderer.js";

let vfxInitPromise = null;
let vfxRafId = null;
let vfxLastTs = 0;
let activeCanvasRoot = null;

export function ensureVfxInitialized() {
  if (!vfxInitPromise) {
    vfxInitPromise = initVfx({
      configUrl: "./assets/vfx/vfx_config.json",
      basePath: "./",
      scale: 1.0
    }).catch((err) => {
      console.warn("[combatFx] VFX config init fallback:", err);
      return null;
    });
  }
  return vfxInitPromise;
}

export function registerAdditionalVfxPatch(patchUrlOrObj) {
  return ensureVfxInitialized().then(async () => {
    let data = patchUrlOrObj;
    if (typeof patchUrlOrObj === "string") {
      const res = await fetch(patchUrlOrObj);
      if (!res.ok) return null;
      data = await res.json();
    }
    await mergeVfxConfig(data);
    return data;
  });
}

function stopVfxCanvasLoop(clearRenderer = false) {
  if (vfxRafId !== null) {
    cancelAnimationFrame(vfxRafId);
    vfxRafId = null;
  }
  if (activeCanvasRoot) {
    const vp = activeCanvasRoot.querySelector(".combat-viewport");
    if (vp && vp.dataset.vfxShaking === "1") {
      vp.style.transform = "";
      delete vp.dataset.vfxShaking;
    }
  }
  if (clearRenderer) {
    try {
      getVfxRenderer().clear();
    } catch {}
  }
}

function resizeVfxCanvasToLayer(canvas, layerEl) {
  if (!canvas || !layerEl) return false;
  const r = layerEl.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width));
  const h = Math.max(1, Math.round(r.height));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return w > 1 && h > 1;
}

function startVfxCanvasLoop(rootEl) {
  if (!rootEl) return;
  activeCanvasRoot = rootEl;
  const renderer = getVfxRenderer();
  if (!renderer.isActive && renderer.shakes.length === 0) return;

  if (vfxRafId !== null) {
    cancelAnimationFrame(vfxRafId);
    vfxRafId = null;
  }
  vfxLastTs = performance.now();

  const step = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - vfxLastTs) / 1000));
    vfxLastTs = now;

    const layerEl = activeCanvasRoot && activeCanvasRoot.querySelector("#cb-vfx-layer");
    const canvas = activeCanvasRoot && activeCanvasRoot.querySelector("#cb-vfx-canvas");
    const vp = activeCanvasRoot && activeCanvasRoot.querySelector(".combat-viewport");

    if (!layerEl || !canvas || !canvas.isConnected) {
      vfxRafId = null;
      return;
    }

    resizeVfxCanvasToLayer(canvas, layerEl);
    updateVfx(dt);

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      renderVfx(ctx);
    }

    if (vp) {
      const sh = getShakeOffset();
      if (Math.abs(sh.x) > 0.15 || Math.abs(sh.y) > 0.15) {
        vp.style.transform = `translate3d(${sh.x.toFixed(1)}px, ${sh.y.toFixed(1)}px, 0)`;
        vp.dataset.vfxShaking = "1";
      } else if (vp.dataset.vfxShaking === "1") {
        vp.style.transform = "";
        delete vp.dataset.vfxShaking;
      }
    }

    if (renderer.isActive || renderer.shakes.length > 0) {
      vfxRafId = requestAnimationFrame(step);
    } else {
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (vp && vp.dataset.vfxShaking === "1") {
        vp.style.transform = "";
        delete vp.dataset.vfxShaking;
      }
      vfxRafId = null;
    }
  };

  vfxRafId = requestAnimationFrame(step);
}

export function syncVfxCanvasLoop(rootEl) {
  const renderer = getVfxRenderer();
  if (renderer && (renderer.isActive || renderer.shakes.length > 0)) {
    startVfxCanvasLoop(rootEl);
  }
}

function getUnitFootPivot(layerEl, rootEl, tileIdx, { isPlayer = false, enemyUid = null } = {}) {
  const layerRect = layerEl.getBoundingClientRect();
  if (layerRect.width <= 0 || layerRect.height <= 0) return null;

  let unitEl = null;
  if (isPlayer) {
    unitEl = rootEl.querySelector(".stage-unit.player-unit");
  } else if (enemyUid) {
    unitEl = rootEl.querySelector(`[data-enemy-uid="${CSS.escape(enemyUid)}"]`);
  }

  if (unitEl) {
    const figEl = unitEl.querySelector(".unit-figure-wrap") || unitEl;
    const r = figEl.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return {
        x: r.left + r.width * 0.5 - layerRect.left,
        y: r.bottom - layerRect.top,
        figH: r.height,
        w: r.width
      };
    }
  }

  const slotEl = rootEl.querySelector(`.floor-slot[data-tile="${tileIdx}"]`);
  if (!slotEl) return null;
  const r = slotEl.getBoundingClientRect();
  return {
    x: r.left + r.width * 0.5 - layerRect.left,
    y: r.bottom - layerRect.top - Math.min(24, r.height * 0.08),
    figH: Math.max(110, r.height * 0.72),
    w: r.width
  };
}

function getWallEdgeX(layerEl, rootEl, facing) {
  const layerRect = layerEl.getBoundingClientRect();
  const edgeTile = facing < 0 ? 0 : 5;
  const slotEl = rootEl.querySelector(`.floor-slot[data-tile="${edgeTile}"]`);
  if (slotEl) {
    const r = slotEl.getBoundingClientRect();
    return facing < 0
      ? Math.max(16, r.left - layerRect.left + 12)
      : Math.min(layerRect.width - 16, r.right - layerRect.left - 12);
  }
  return facing < 0 ? 24 : Math.max(24, layerRect.width - 24);
}


let fxTimers = [];
let fxAudioCtx = null;

const activeSwappedEnemyImgs = new Set();
const activeHitstopEls = new Set();

function restoreAllEnemyPoses() {
  activeSwappedEnemyImgs.forEach((img) => {
    if (img && img.dataset && img.dataset.idleSrc) {
      img.setAttribute("src", img.dataset.idleSrc);
      img.classList.remove("is-pose-swapped", "is-special-pose");
    }
  });
  activeSwappedEnemyImgs.clear();
}

function clearAllHitstops() {
  activeHitstopEls.forEach((el) => {
    if (el && el.classList) el.classList.remove("fx-hitstop");
  });
  activeHitstopEls.clear();
}

function triggerHitstop(elements, durationMs = 50) {
  const list = (elements || []).filter(Boolean);
  if (list.length === 0) return;
  list.forEach((el) => {
    el.classList.add("fx-hitstop");
    activeHitstopEls.add(el);
  });
  scheduleFx(() => {
    list.forEach((el) => {
      el.classList.remove("fx-hitstop");
      activeHitstopEls.delete(el);
    });
  }, durationMs);
}

/**
 * 몬스터 공격 시 공격/필살 포즈 PNG 스왑 + 전방 돌진/기울임 + 대기 포즈 자동 복귀 (v1.08)
 * - 공격 PNG가 없거나 아직 미로드된 몬스터는 대기 PNG에 돌진·기울임만 적용해 깨진 이미지 0건 보장!
 */
function triggerEnemyAttackPose(rootEl, enemyUid, { isSpecial = false, isRanged = false, isSkillOnly = false, durationMs = 400 } = {}) {
  if (!rootEl || !enemyUid) return;
  const unitEl = rootEl.querySelector(`[data-enemy-uid="${CSS.escape(enemyUid)}"]`);
  if (!unitEl) return;

  const img = unitEl.querySelector("img.combat-sprite-img");
  const idleSrc = img && img.dataset ? img.dataset.idleSrc : "";
  const attackSrc = img && img.dataset ? img.dataset.attackSrc : "";
  const specialSrc = img && img.dataset ? img.dataset.specialSrc : "";

  const candidateSrc = isSpecial ? (specialSrc || attackSrc) : attackSrc;
  if (img && candidateSrc && idleSrc) {
    if (isPreloadedImageReady(candidateSrc)) {
      img.setAttribute("src", candidateSrc);
      img.classList.add("is-pose-swapped");
      if (isSpecial && specialSrc) img.classList.add("is-special-pose");
      activeSwappedEnemyImgs.add(img);
    } else {
      ensureImagePreloaded(candidateSrc);
    }
  }

  const figWrap = unitEl.querySelector(".unit-figure-wrap");
  const facesRight = Boolean(figWrap && figWrap.classList.contains("flip-x"));
  const dir = facesRight ? "right" : "left";
  const motionCls = isSkillOnly
    ? (isSpecial ? "fx-enemy-cast-special" : "fx-cast-surge")
    : isSpecial
    ? `fx-enemy-spc-${dir}`
    : isRanged
    ? `fx-enemy-ranged-${dir}`
    : `fx-enemy-atk-${dir}`;

  unitEl.classList.remove(
    "fx-lunge-heavy-left", "fx-lunge-heavy-right",
    "fx-enemy-atk-left", "fx-enemy-atk-right",
    "fx-enemy-spc-left", "fx-enemy-spc-right",
    "fx-enemy-ranged-left", "fx-enemy-ranged-right",
    "fx-enemy-cast-special", "fx-cast-surge"
  );
  void unitEl.offsetWidth;
  unitEl.classList.add(motionCls);

  scheduleFx(() => {
    if (img && idleSrc && img.isConnected) {
      img.setAttribute("src", idleSrc);
      img.classList.remove("is-pose-swapped", "is-special-pose");
      activeSwappedEnemyImgs.delete(img);
    }
    if (unitEl.isConnected) {
      unitEl.classList.remove(motionCls);
    }
  }, durationMs);
}

/**
 * 처치된 적 쓰러짐 모션(.fx-enemy-dying / .fx-boss-dying) + 소멸 VFX + 승리 배너 연동 (v1.11)
 */
function scheduleEnemyDeathSequence({ root, layerEl, kills, combat, delayMs }) {
  if (!Array.isArray(kills) || kills.length === 0) return;
  const hasBossKill = kills.some((k) => k && k.isBoss);
  const collapseMs = hasBossKill ? 960 : 760;

  scheduleFx(() => {
    playImpactSfx("kill", "heavy", true);
    const vpEl = root && root.querySelector(".combat-viewport");
    if (vpEl) triggerViewportShake(vpEl, hasBossKill ? 3 : 2);

    kills.forEach((k) => {
      if (!k) return;
      const unitEl = k.uid && root ? root.querySelector(`[data-enemy-uid="${CSS.escape(k.uid)}"]`) : null;
      if (unitEl) {
        unitEl.classList.remove("fx-hit-fast", "fx-hit-heavy", "fx-hit-shake");
        void unitEl.offsetWidth;
        unitEl.classList.add(k.isBoss ? "fx-boss-dying" : "fx-enemy-dying");
      }
      const pt = getTileCenter(layerEl, root, k.tile, k.uid);
      if (pt) {
        spawnVfxNode(
          layerEl,
          `<svg class="vfx-svg vfx-anim-kill" viewBox="0 0 150 150"><circle cx="75" cy="75" r="48" fill="#9f1239" fill-opacity="0.38" stroke="#fda4af" stroke-width="5"/><polygon points="75,16 88,60 134,75 88,90 75,134 62,90 16,75 62,60" fill="#fef08a" opacity="0.86"/></svg>`,
          pt.x,
          pt.y,
          520,
          "is-heavy"
        );
      }
    });
  }, delayMs);

  // 전투 승리 시 적이 완전히 쓰러진 직후 승리 배너 표시 (이후 약 2초 뒤 보상 모달 진입)
  if (combat && combat.status === "victory") {
    scheduleFx(() => {
      const banner = root && root.querySelector("#cb-victory-banner");
      if (banner) {
        banner.classList.remove("hidden");
        banner.classList.add("is-visible");
      }
    }, delayMs + collapseMs);
  }
}

export function clearCombatFxTimers(clearCanvas = false) {
  fxTimers.forEach((id) => clearTimeout(id));
  fxTimers = [];
  restoreAllEnemyPoses();
  clearAllHitstops();
  if (clearCanvas) {
    stopPlayerWeaponMotions();
    stopVfxCanvasLoop(true);
  }
}

function scheduleFx(fn, delayMs) {
  if (delayMs <= 0) {
    fn();
    return;
  }
  const id = setTimeout(fn, delayMs);
  fxTimers.push(id);
}

// ==========================================================
// 1. 절차적 WebAudio 타격음 합성기 (soundFx.muted 자동 연동)
// ==========================================================
function getAudioCtx() {
  if (soundFx && soundFx.muted) return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!fxAudioCtx) {
    try {
      fxAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (fxAudioCtx.state === "suspended") {
    fxAudioCtx.resume().catch(() => {});
  }
  return fxAudioCtx;
}

function playNoiseBurst(ctx, { start = 0, duration = 0.08, freq = 1800, q = 1.2, gain = 0.14, type = "bandpass" }) {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.42));
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, ctx.currentTime + start);
  filter.Q.setValueAtTime(q, ctx.currentTime + start);

  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);

  src.connect(filter);
  filter.connect(g);
  g.connect(ctx.destination);
  src.start(ctx.currentTime + start);
}

function playTone(ctx, { start = 0, duration = 0.12, f0 = 220, f1 = 80, wave = "triangle", gain = 0.16 }) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const t0 = ctx.currentTime + start;
  osc.type = wave;
  osc.frequency.setValueAtTime(f0, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t0 + duration);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.01);
}

export function playImpactSfx(kind = "heavy_cleave", tempo = "heavy", isCrit = false) {
  const ctx = getAudioCtx();
  if (!ctx) return;

  if (kind === "slash" || kind === "thrust") {
    // 단검·레이피어: 빠르고 경쾌한 고주파 칼날 베기/찌르기
    playNoiseBurst(ctx, { duration: 0.065, freq: kind === "thrust" ? 3600 : 2800, q: 1.8, gain: isCrit ? 0.18 : 0.13, type: "highpass" });
    playTone(ctx, { duration: 0.075, f0: kind === "thrust" ? 1350 : 980, f1: 320, wave: "triangle", gain: isCrit ? 0.16 : 0.11 });
    if (isCrit) {
      playTone(ctx, { start: 0.02, duration: 0.11, f0: 1760, f1: 880, wave: "sine", gain: 0.12 });
    }
    return;
  }

  if (kind === "dagger_throw") {
    playNoiseBurst(ctx, { duration: 0.055, freq: 3100, q: 2.0, gain: 0.12, type: "bandpass" });
    playTone(ctx, { start: 0.03, duration: 0.08, f0: 1120, f1: 380, wave: "triangle", gain: 0.12 });
    return;
  }

  if (kind === "heavy_cleave" || kind === "blunt") {
    // 중무기·둔기: 묵직한 저음 펀치 + 강한 충격
    playTone(ctx, { duration: 0.21, f0: kind === "blunt" ? 135 : 175, f1: 36, wave: "sine", gain: isCrit ? 0.28 : 0.22 });
    playNoiseBurst(ctx, { duration: 0.14, freq: kind === "blunt" ? 620 : 1200, q: 0.9, gain: isCrit ? 0.22 : 0.17, type: "bandpass" });
    if (kind === "heavy_cleave") {
      playTone(ctx, { start: 0.01, duration: 0.13, f0: 540, f1: 140, wave: "sawtooth", gain: 0.09 });
    }
    if (isCrit) {
      playTone(ctx, { start: 0.03, duration: 0.18, f0: 320, f1: 58, wave: "triangle", gain: 0.18 });
    }
    return;
  }

  if (kind === "blood") {
    playTone(ctx, { duration: 0.22, f0: 165, f1: 42, wave: "sawtooth", gain: 0.14 });
    playNoiseBurst(ctx, { duration: 0.13, freq: 980, q: 1.1, gain: 0.18, type: "bandpass" });
    return;
  }

  if (kind === "arrow" || kind === "bolt") {
    playTone(ctx, { duration: 0.07, f0: kind === "bolt" ? 420 : 620, f1: 180, wave: "triangle", gain: 0.13 });
    playNoiseBurst(ctx, { start: 0.04, duration: 0.09, freq: kind === "bolt" ? 1100 : 2100, q: 1.4, gain: 0.16, type: "bandpass" });
    if (kind === "bolt" || isCrit) {
      playTone(ctx, { start: 0.04, duration: 0.14, f0: 150, f1: 48, wave: "sine", gain: 0.18 });
    }
    return;
  }

  if (kind === "arcane") {
    playTone(ctx, { duration: 0.18, f0: 780, f1: 260, wave: "sine", gain: 0.15 });
    playTone(ctx, { start: 0.02, duration: 0.2, f0: 1180, f1: 520, wave: "triangle", gain: 0.1 });
    playNoiseBurst(ctx, { duration: 0.11, freq: 2400, q: 2.2, gain: 0.1, type: "bandpass" });
    return;
  }

  if (kind === "holy") {
    playTone(ctx, { duration: 0.26, f0: 523.25, f1: 783.99, wave: "sine", gain: 0.13 });
    playTone(ctx, { start: 0.02, duration: 0.24, f0: 210, f1: 68, wave: "triangle", gain: 0.16 });
    playNoiseBurst(ctx, { duration: 0.14, freq: 1450, q: 1.0, gain: 0.12, type: "bandpass" });
    return;
  }

  if (kind === "poison") {
    playNoiseBurst(ctx, { duration: 0.13, freq: 2200, q: 2.4, gain: 0.14, type: "bandpass" });
    playTone(ctx, { duration: 0.12, f0: 360, f1: 140, wave: "sine", gain: 0.1 });
    return;
  }

  if (kind === "block" || kind === "full_block") {
    playTone(ctx, { duration: 0.15, f0: kind === "full_block" ? 920 : 620, f1: 310, wave: "triangle", gain: 0.16 });
    playTone(ctx, { start: 0.015, duration: 0.18, f0: kind === "full_block" ? 1380 : 880, f1: 440, wave: "sine", gain: 0.11 });
    return;
  }

  if (kind === "wall") {
    playTone(ctx, { duration: 0.26, f0: 110, f1: 28, wave: "sine", gain: 0.28 });
    playNoiseBurst(ctx, { duration: 0.18, freq: 480, q: 0.7, gain: 0.22, type: "lowpass" });
    return;
  }

  if (kind === "heal") {
    playTone(ctx, { start: 0, duration: 0.14, f0: 440, f1: 554, wave: "sine", gain: 0.1 });
    playTone(ctx, { start: 0.07, duration: 0.18, f0: 554, f1: 659, wave: "sine", gain: 0.1 });
    return;
  }

  if (kind === "stealth") {
    playNoiseBurst(ctx, { duration: 0.15, freq: 950, q: 1.5, gain: 0.12, type: "bandpass" });
    return;
  }

  if (kind === "kill") {
    playTone(ctx, { duration: 0.24, f0: 180, f1: 44, wave: "sawtooth", gain: 0.14 });
    playTone(ctx, { start: 0.05, duration: 0.22, f0: 660, f1: 330, wave: "triangle", gain: 0.11 });
  }
}

// ==========================================================
// 2. 타일/유닛 좌표 측정 & GPU SVG 이펙트 스포너
// ==========================================================
function getTileCenter(layerEl, rootEl, tileIdx, preferredUid = null) {
  const layerRect = layerEl.getBoundingClientRect();
  if (layerRect.width <= 0 || layerRect.height <= 0) return null;

  if (preferredUid) {
    const unitEl = rootEl.querySelector(`[data-enemy-uid="${CSS.escape(preferredUid)}"]`);
    if (unitEl) {
      const r = unitEl.getBoundingClientRect();
      return {
        x: r.left + r.width * 0.5 - layerRect.left,
        y: r.top + r.height * 0.48 - layerRect.top,
        w: r.width,
        h: r.height
      };
    }
  }
  const slotEl = rootEl.querySelector(`.floor-slot[data-tile="${tileIdx}"]`);
  if (!slotEl) return null;
  const r = slotEl.getBoundingClientRect();
  return {
    x: r.left + r.width * 0.5 - layerRect.left,
    y: r.top + r.height * 0.54 - layerRect.top,
    w: r.width,
    h: r.height
  };
}

function getPlayerCenter(layerEl, rootEl, fallbackTile = 1) {
  const layerRect = layerEl.getBoundingClientRect();
  const pEl = rootEl.querySelector(".stage-unit.player-unit");
  if (pEl && layerRect.width > 0) {
    const r = pEl.getBoundingClientRect();
    return {
      x: r.left + r.width * 0.5 - layerRect.left,
      y: r.top + r.height * 0.48 - layerRect.top,
      w: r.width,
      h: r.height
    };
  }
  return getTileCenter(layerEl, rootEl, fallbackTile);
}

function spawnVfxNode(layerEl, html, x, y, durationMs = 420, extraClass = "") {
  if (!layerEl) return null;
  const el = document.createElement("div");
  el.className = `vfx-node ${extraClass}`;
  el.style.left = `${x.toFixed(1)}px`;
  el.style.top = `${y.toFixed(1)}px`;
  el.innerHTML = html;
  layerEl.appendChild(el);
  scheduleFx(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, durationMs + 40);
  return el;
}

function buildHitSvg(kind, tempo, isCrit) {
  const scale = isCrit ? 1.24 : tempo === "fast" ? 0.92 : 1.12;
  const sAttr = `style="transform:scale(${scale.toFixed(2)});"`;

  if (kind === "slash") {
    return `
      <svg class="vfx-svg vfx-anim-fast-slash" viewBox="0 0 120 120" ${sAttr}>
        <path d="M18 96 Q58 46 106 18" fill="none" stroke="#f8fafc" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M14 98 Q56 44 108 16" fill="none" stroke="#c084fc" stroke-width="11" stroke-linecap="round" opacity="0.45"/>
        <path d="M28 106 Q72 62 110 38" fill="none" stroke="#e2e8f0" stroke-width="3.2" stroke-linecap="round" opacity="0.85"/>
        <circle cx="66" cy="54" r="4" fill="#ffffff"/>
      </svg>`;
  }

  if (kind === "thrust") {
    return `
      <svg class="vfx-svg vfx-anim-fast-thrust" viewBox="0 0 140 90" ${sAttr}>
        <polygon points="8,45 126,38 138,45 126,52" fill="#e0f2fe" opacity="0.96"/>
        <line x1="16" y1="45" x2="132" y2="45" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
        <path d="M96 22 L116 45 L96 68 M108 26 L128 45 L108 64" fill="none" stroke="#7dd3fc" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
  }

  if (kind === "heavy_cleave") {
    return `
      <svg class="vfx-svg vfx-anim-heavy-cleave" viewBox="0 0 150 150" ${sAttr}>
        <path d="M18 124 C34 52, 78 24, 134 18 C92 48, 62 84, 34 134 Z" fill="#f97316" opacity="0.52"/>
        <path d="M22 122 Q64 48 132 22" fill="none" stroke="#fef08a" stroke-width="8" stroke-linecap="round"/>
        <path d="M24 122 Q64 52 128 24" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="76" cy="64" r="24" fill="none" stroke="#fb923c" stroke-width="3" opacity="0.72"/>
      </svg>`;
  }

  if (kind === "blunt") {
    return `
      <svg class="vfx-svg vfx-anim-heavy-blunt" viewBox="0 0 150 150" ${sAttr}>
        <circle cx="75" cy="75" r="46" fill="none" stroke="#fbbf24" stroke-width="6" opacity="0.88"/>
        <circle cx="75" cy="75" r="28" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.92"/>
        <g stroke="#fde047" stroke-width="4" stroke-linecap="round">
          <line x1="75" y1="12" x2="75" y2="30"/>
          <line x1="75" y1="120" x2="75" y2="138"/>
          <line x1="12" y1="75" x2="30" y2="75"/>
          <line x1="120" y1="75" x2="138" y2="75"/>
          <line x1="28" y1="28" x2="42" y2="42"/>
          <line x1="108" y1="108" x2="122" y2="122"/>
          <line x1="122" y1="28" x2="108" y2="42"/>
          <line x1="42" y1="108" x2="28" y2="122"/>
        </g>
      </svg>`;
  }

  if (kind === "blood") {
    return `
      <svg class="vfx-svg vfx-anim-heavy-cleave" viewBox="0 0 150 150" ${sAttr}>
        <path d="M16 112 C42 36, 92 22, 138 36 C96 58, 64 82, 32 128 Z" fill="#e11d48" opacity="0.65"/>
        <path d="M22 110 Q72 44 134 36" fill="none" stroke="#fda4af" stroke-width="6" stroke-linecap="round"/>
        <circle cx="54" cy="52" r="5" fill="#f43f5e"/>
        <circle cx="96" cy="86" r="4" fill="#fb7185"/>
        <circle cx="112" cy="54" r="3.5" fill="#fecdd3"/>
      </svg>`;
  }

  if (kind === "arcane") {
    return `
      <svg class="vfx-svg vfx-anim-arcane" viewBox="0 0 150 150" ${sAttr}>
        <circle cx="75" cy="75" r="44" fill="none" stroke="#38bdf8" stroke-width="4" stroke-dasharray="14 8"/>
        <polygon points="75,22 122,102 28,102" fill="none" stroke="#c084fc" stroke-width="3.2" opacity="0.9"/>
        <polygon points="75,128 28,48 122,48" fill="none" stroke="#7dd3fc" stroke-width="2.8" opacity="0.85"/>
        <circle cx="75" cy="75" r="18" fill="#38bdf8" opacity="0.48"/>
        <circle cx="75" cy="75" r="8" fill="#ffffff"/>
      </svg>`;
  }

  if (kind === "holy") {
    return `
      <svg class="vfx-svg vfx-anim-holy-pillar" viewBox="0 0 140 220" ${sAttr}>
        <rect x="44" y="0" width="52" height="205" rx="22" fill="#facc15" opacity="0.44"/>
        <rect x="58" y="0" width="24" height="205" rx="12" fill="#fef9c3" opacity="0.88"/>
        <ellipse cx="70" cy="184" rx="54" ry="18" fill="none" stroke="#fde047" stroke-width="5"/>
        <ellipse cx="70" cy="184" rx="34" ry="10" fill="#ffffff" opacity="0.72"/>
      </svg>`;
  }

  if (kind === "poison") {
    return `
      <svg class="vfx-svg vfx-anim-poison" viewBox="0 0 140 140" ${sAttr}>
        <circle cx="70" cy="70" r="38" fill="#4ade80" opacity="0.28"/>
        <circle cx="70" cy="70" r="44" fill="none" stroke="#84cc16" stroke-width="4" stroke-dasharray="10 8"/>
        <circle cx="48" cy="54" r="7" fill="#a3e635" opacity="0.85"/>
        <circle cx="92" cy="60" r="5" fill="#4ade80" opacity="0.9"/>
        <circle cx="68" cy="92" r="6" fill="#bef264" opacity="0.85"/>
      </svg>`;
  }

  // Default impact star (arrow/bolt/dagger_throw arrival)
  const color = kind === "arrow" ? "#6ee7b7" : kind === "bolt" ? "#fb923c" : "#e0f2fe";
  return `
    <svg class="vfx-svg vfx-anim-fast-slash" viewBox="0 0 110 110" ${sAttr}>
      <circle cx="55" cy="55" r="24" fill="none" stroke="${color}" stroke-width="4.5"/>
      <polygon points="55,14 63,46 96,55 63,64 55,96 47,64 14,55 47,46" fill="#ffffff" opacity="0.92"/>
    </svg>`;
}

function spawnProjectile(layerEl, fromPt, toPt, kind, tempo, onArrive) {
  if (!layerEl || !fromPt || !toPt) {
    if (onArrive) onArrive();
    return;
  }
  const dx = toPt.x - fromPt.x;
  const dy = toPt.y - fromPt.y;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const flightMs = tempo === "fast" || kind === "dagger_throw" ? 115 : kind === "arrow" ? 145 : 175;

  const el = document.createElement("div");
  el.className = `vfx-projectile kind-${kind}`;
  el.style.left = `${fromPt.x.toFixed(1)}px`;
  el.style.top = `${fromPt.y.toFixed(1)}px`;
  el.style.setProperty("--proj-dx", `${dx.toFixed(1)}px`);
  el.style.setProperty("--proj-dy", `${dy.toFixed(1)}px`);
  el.style.setProperty("--proj-rot", `${angleDeg.toFixed(1)}deg`);
  el.style.setProperty("--proj-ms", `${flightMs}ms`);

  const stroke = kind === "arrow" ? "#6ee7b7" : kind === "dagger_throw" ? "#7dd3fc" : "#fb923c";
  const core = kind === "bolt" ? "#fef08a" : "#ffffff";
  el.innerHTML = `
    <svg viewBox="0 0 64 16" class="vfx-proj-svg">
      <line x1="2" y1="8" x2="54" y2="8" stroke="${stroke}" stroke-width="5" stroke-linecap="round" opacity="0.65"/>
      <line x1="12" y1="8" x2="58" y2="8" stroke="${core}" stroke-width="2.5" stroke-linecap="round"/>
      <polygon points="52,3 63,8 52,13" fill="${core}"/>
    </svg>
  `;
  layerEl.appendChild(el);

  scheduleFx(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
    if (onArrive) onArrive();
  }, flightMs);
}

function spawnLifestealStreak(layerEl, fromPt, toPt) {
  if (!layerEl || !fromPt || !toPt) return;
  const dx = toPt.x - fromPt.x;
  const dy = toPt.y - fromPt.y;
  const el = document.createElement("div");
  el.className = "vfx-lifesteal-orb";
  el.style.left = `${fromPt.x.toFixed(1)}px`;
  el.style.top = `${fromPt.y.toFixed(1)}px`;
  el.style.setProperty("--ls-dx", `${dx.toFixed(1)}px`);
  el.style.setProperty("--ls-dy", `${dy.toFixed(1)}px`);
  layerEl.appendChild(el);
  scheduleFx(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 360);
}

function spawnFloatingPopup(layerEl, pt, text, kind = "dmg", jitterX = 0, jitterY = 0) {
  if (!layerEl || !pt || !text) return;
  const el = document.createElement("div");
  el.className = `vfx-float-popup kind-${kind}`;
  el.style.left = `${(pt.x + jitterX).toFixed(1)}px`;
  el.style.top = `${(pt.y - 34 + jitterY).toFixed(1)}px`;
  el.textContent = text;
  layerEl.appendChild(el);
  scheduleFx(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 820);
}

function pulseUnitHitFlash(rootEl, targetUid, tempo) {
  if (!rootEl || !targetUid) return;
  const el = rootEl.querySelector(`[data-enemy-uid="${CSS.escape(targetUid)}"]`);
  if (!el) return;
  const cls = tempo === "fast" ? "fx-hit-fast" : "fx-hit-heavy";
  el.classList.remove("fx-hit-fast", "fx-hit-heavy", "fx-hit-shake");
  void el.offsetWidth;
  el.classList.add(cls);
}

function triggerViewportShake(viewportEl, level = 0) {
  if (!viewportEl || level <= 0) return;
  const cls = level >= 3 ? "fx-shake-mega" : level === 2 ? "fx-shake-heavy" : "fx-shake-light";
  viewportEl.classList.remove("fx-shake-light", "fx-shake-heavy", "fx-shake-mega");
  void viewportEl.offsetWidth;
  viewportEl.classList.add(cls);
  scheduleFx(() => {
    viewportEl.classList.remove(cls);
  }, 460);
}

// ==========================================================
// 3. 메인 전투 FX 오케스트레이터
// ==========================================================
export function playCombatFxSequence({ root, fx, combat }) {
  clearCombatFxTimers();
  if (!root || !fx) return;

  const viewportEl = root.querySelector(".combat-viewport");
  const layerEl = root.querySelector("#cb-vfx-layer");
  if (!layerEl) return;

  const tempo = fx.tempo || "heavy";
  const staggerMs = tempo === "fast" ? 68 : 118;
  const playerPt = getPlayerCenter(layerEl, root, fx.playerPosAfter ?? (combat && combat.player ? combat.player.pos : 1));

  // --- A) 플레이어 행동 연출 ---
  if (fx.actor === "player") {
    const kind = fx.vfxKind || "heavy_cleave";
    const hits = Array.isArray(fx.fxHits) ? fx.fxHits : [];
    const playerUnitEl = root.querySelector(".stage-unit.player-unit");
    if (fx.playerMotion && fx.playerMotion !== "dash_fwd" && fx.playerMotion !== "dash_back") {
      triggerPlayerWeaponMotion(root, { fx });
    }
    const wallHits = Array.isArray(fx.fxWallHits) ? fx.fxWallHits : [];
    const kills = Array.isArray(fx.fxKills) ? fx.fxKills : [];
    const isProjectile = kind === "arrow" || kind === "bolt" || kind === "dagger_throw";

    // A-0) Canvas 2D 스프라이트 VFX 패치(vfx_config.json)에 등록된 카드면 최우선 적용!
    const CLASS_ID_TO_VFX_CLASS = {
      iron_mercenary: "fighter",
      shadow_raider: "rogue",
      sanctum_inquisitor: "cleric",
      abyss_hunter: "ranger",
      blood_oathbound: "barbarian",
      abyss_runecaster: "wizard"
    };
    const vfxClass = (combat && combat.run && CLASS_ID_TO_VFX_CLASS[combat.run.classId]) || null;
    const vfxRenderer = getVfxRenderer();
    const lookupName = fx.cardName
      ? (fx.cardSignature ? `${fx.cardName} [고유]` : fx.cardName)
      : "";
    const resolvedVfxCard =
      vfxRenderer && lookupName ? vfxRenderer.resolveCard(lookupName, vfxClass) : null;
    const hasCustomCanvasVfx = Boolean(resolvedVfxCard);
    const vfxCanvas = root.querySelector("#cb-vfx-canvas");

    if (hasCustomCanvasVfx && vfxCanvas) {
      resizeVfxCanvasToLayer(vfxCanvas, layerEl);

      const uniqueTargets = [];
      const seenT = new Set();
      hits.forEach((h) => {
        const key = h.targetUid || `t_${h.tile}`;
        if (!seenT.has(key)) {
          seenT.add(key);
          uniqueTargets.push({ uid: h.targetUid, tile: h.tile });
        }
      });
      if (uniqueTargets.length === 0 && Array.isArray(fx.affectedTiles)) {
        fx.affectedTiles.forEach((tIdx) => {
          const key = `t_${tIdx}`;
          if (!seenT.has(key)) {
            seenT.add(key);
            uniqueTargets.push({ uid: null, tile: tIdx });
          }
        });
      }

      if (
        hits.length === 0 &&
        resolvedVfxCard &&
        (resolvedVfxCard.targetMode === "all_enemies" ||
          (uniqueTargets.length === 0 && resolvedVfxCard.targetMode === "aoe")) &&
        combat &&
        typeof combat.getLivingEnemies === "function"
      ) {
        combat.getLivingEnemies().forEach((en) => {
          const alreadyHas = uniqueTargets.some((ut) =>
            ut.uid && en.uid ? ut.uid === en.uid : ut.tile === en.pos
          );
          if (!alreadyHas) {
            const key = en.uid || `t_${en.pos}`;
            seenT.add(key);
            uniqueTargets.push({ uid: en.uid, tile: en.pos });
          }
        });
      }

      const targetFootList = uniqueTargets
        .map((ut) => getUnitFootPivot(layerEl, root, ut.tile, { enemyUid: ut.uid }))
        .filter(Boolean);

      const movedSelf = typeof fx.playerPosBefore === "number" && typeof fx.playerPosAfter === "number" && fx.playerPosBefore !== fx.playerPosAfter;
      const useOriginPivot = movedSelf && targetFootList.length > 0 && kind !== "block" && kind !== "heal" && kind !== "buff";
      const casterFoot = useOriginPivot
        ? getUnitFootPivot(layerEl, root, fx.playerPosBefore, { isPlayer: false }) || getUnitFootPivot(layerEl, root, fx.playerPosAfter, { isPlayer: true })
        : getUnitFootPivot(layerEl, root, fx.playerPosAfter ?? (combat && combat.player ? combat.player.pos : 1), { isPlayer: true });

      const refH = (casterFoot && casterFoot.figH) || (targetFootList[0] && targetFootList[0].figH) || 190;
      const dynScale = Math.max(0.48, Math.min(1.22, refH / 215));
      const fallbackTarget =
        !targetFootList[0] && combat && typeof combat.getTargetEnemy === "function"
          ? combat.getTargetEnemy()
          : null;
      const facing =
        targetFootList[0] && casterFoot && targetFootList[0].x !== casterFoot.x
          ? Math.sign(targetFootList[0].x - casterFoot.x)
          : fallbackTarget && combat && combat.player && fallbackTarget.pos !== combat.player.pos
          ? Math.sign(fallbackTarget.pos - combat.player.pos)
          : 1;
      const wallX = getWallEdgeX(layerEl, root, facing);

      const hitsByTargetIdx = new Map();
      hits.forEach((h) => {
        const tIdx = Math.max(0, uniqueTargets.findIndex((ut) => (ut.uid && h.targetUid ? ut.uid === h.targetUid : ut.tile === h.tile)));
        if (!hitsByTargetIdx.has(tIdx)) hitsByTargetIdx.set(tIdx, []);
        hitsByTargetIdx.get(tIdx).push(h);
      });
      const shownHits = new Set();

      const emitHitFeedback = (h, visualIdx = 0) => {
        if (!h || shownHits.has(h)) return;
        shownHits.add(h);
        const targetPt = getTileCenter(layerEl, root, h.tile, h.targetUid);
        playImpactSfx(kind, tempo, h.isCrit);
        pulseUnitHitFlash(root, h.targetUid, tempo);
        const struckEl = h.targetUid ? root.querySelector(`[data-enemy-uid="${CSS.escape(h.targetUid)}"]`) : null;
        if (visualIdx === 0 || h.isCrit) {
          triggerHitstop([playerUnitEl, struckEl], 50);
        }
        if (targetPt) {
          const jx = hits.length > 1 ? ((visualIdx % 3) - 1) * 18 : 0;
          const jy = hits.length > 1 ? -visualIdx * 10 : 0;
          const popText =
            h.dmg > 0
              ? h.isCrit
                ? `💥 -${h.dmg}!`
                : h.isIgnoreBlock
                ? `⚡ -${h.dmg}`
                : `-${h.dmg}`
              : h.blocked > 0
              ? `🛡️-${h.blocked}`
              : "";
          const popKind = h.isCrit
            ? "crit"
            : h.isIgnoreBlock
            ? "pierce"
            : h.dmg > 0
            ? tempo === "heavy" && h.dmg >= 14
              ? "heavy-dmg"
              : "dmg"
            : "block";
          spawnFloatingPopup(layerEl, targetPt, popText, popKind, jx, jy);
        }
      };

      const handle = playCardVfx(lookupName, casterFoot || { x: 260, y: 240 }, targetFootList, {
        scale: dynScale,
        facing,
        wallX,
        className: vfxClass,
        onHit: ({ targetIndex, hitIndex }) => {
          const tIdx = targetIndex >= 0 ? targetIndex : 0;
          const bucket = hitsByTargetIdx.get(tIdx) || hitsByTargetIdx.get(0) || [];
          const nextHit = bucket.find((item) => !shownHits.has(item));
          if (nextHit) {
            emitHitFeedback(nextHit, hitIndex || 0);
          } else if (hits.length === 0) {
            playImpactSfx(kind, tempo, false);
          }
        }
      });

      if (handle) {
        startVfxCanvasLoop(root);

        if (hits.length === 0) {
          playImpactSfx(kind, tempo, false);
        }

        if (hits.length > 0) {
          const fallbackStart = Math.min(260, Math.round((handle.durationMs || 520) * 0.24));
          hits.forEach((h, idx) => {
            scheduleFx(() => emitHitFeedback(h, idx), fallbackStart + idx * staggerMs);
          });
        }

        if (fx.playerPopup && playerPt) {
          spawnFloatingPopup(layerEl, playerPt, fx.playerPopup, fx.playerPopupKind || "block", 0, -6);
        }

        if (wallHits.length > 0) {
          const wallDelay = Math.min(340, Math.round((handle.durationMs || 600) * 0.42));
          scheduleFx(() => {
            playImpactSfx("wall", "heavy", true);
            wallHits.forEach((wh) => {
              const pt = getTileCenter(layerEl, root, wh.tile, wh.targetUid);
              if (pt && wh.dmg > 0) {
                spawnFloatingPopup(layerEl, pt, `💥 벽 충돌 -${wh.dmg}`, "crit", 0, -24);
              }
            });
          }, wallDelay);
        }

        if (kills.length > 0) {
          const killDelay = Math.min(540, Math.max(320, Math.round((handle.durationMs || 620) * 0.62)));
          scheduleEnemyDeathSequence({ root, layerEl, kills, combat, delayMs: killDelay });
        }
        return;
      }
    }

    if (hits.length > 0) {
      // 타겟별 히트 시차 계산 (다단 연타 시 탁-탁-탁!)
      hits.forEach((hit, idx) => {
        const delay = idx * staggerMs;
        scheduleFx(() => {
          const targetPt = getTileCenter(layerEl, root, hit.tile, hit.targetUid);
          if (!targetPt) return;

          const onHitLand = () => {
            const dur = tempo === "fast" ? 260 : 450;
            const impactKind = isProjectile && fx.overchargeTriggered ? "arcane" : kind;
            spawnVfxNode(
              layerEl,
              buildHitSvg(impactKind, tempo, hit.isCrit),
              targetPt.x,
              targetPt.y,
              dur,
              tempo === "fast" ? "is-fast" : "is-heavy"
            );
            playImpactSfx(kind, tempo, hit.isCrit);
            pulseUnitHitFlash(root, hit.targetUid, tempo);
            const struckEl2 = hit.targetUid ? root.querySelector(`[data-enemy-uid="${CSS.escape(hit.targetUid)}"]`) : null;
            if (idx === 0 || hit.isCrit) {
              triggerHitstop([playerUnitEl, struckEl2], 50);
            }

            if (idx === 0 || hit.isCrit || tempo === "heavy") {
              const hitShake = hit.isCrit ? Math.max(2, fx.shakeLevel || 2) : (fx.shakeLevel || (tempo === "fast" ? 1 : 2));
              triggerViewportShake(viewportEl, hitShake);
            }

            const jx = hits.length > 1 ? ((idx % 3) - 1) * 18 : 0;
            const jy = hits.length > 1 ? -idx * 10 : 0;
            const popText =
              hit.dmg > 0
                ? hit.isCrit
                  ? `💥 -${hit.dmg}!`
                  : hit.isIgnoreBlock
                  ? `⚡ -${hit.dmg}`
                  : `-${hit.dmg}`
                : hit.blocked > 0
                ? `🛡️-${hit.blocked}`
                : "";
            const popKind = hit.isCrit ? "crit" : hit.isIgnoreBlock ? "pierce" : hit.dmg > 0 ? (tempo === "heavy" && hit.dmg >= 14 ? "heavy-dmg" : "dmg") : "block";
            spawnFloatingPopup(layerEl, targetPt, popText, popKind, jx, jy);
          };

          if (isProjectile && playerPt) {
            spawnProjectile(layerEl, playerPt, targetPt, kind, tempo, onHitLand);
          } else {
            onHitLand();
          }
        }, delay);
      });
    } else if (kind === "block" || kind === "heal" || kind === "stealth" || kind === "arcane" || kind === "holy" || kind === "poison" || kind === "blood" || kind === "buff") {
      // 비공격 방어·치유·은신·버프·광역 디버프 연출
      if ((kind === "holy" || kind === "poison" || kind === "blood") && Array.isArray(fx.affectedTiles) && fx.affectedTiles.length > 0) {
        playImpactSfx(kind, tempo, false);
        fx.affectedTiles.forEach((tIdx, i) => {
          scheduleFx(() => {
            const pt = getTileCenter(layerEl, root, tIdx);
            if (pt) spawnVfxNode(layerEl, buildHitSvg(kind, tempo, false), pt.x, pt.y, 420, "is-heavy");
          }, i * 60);
        });
      } else if (playerPt) {
        if (kind === "block") {
          playImpactSfx("block", tempo, false);
          spawnVfxNode(
            layerEl,
            `<svg class="vfx-svg vfx-anim-shield" viewBox="0 0 130 130"><polygon points="65,12 112,38 112,92 65,118 18,92 18,38" fill="#38bdf8" fill-opacity="0.22" stroke="#7dd3fc" stroke-width="5"/><polygon points="65,24 100,44 100,86 65,106 30,86 30,44" fill="none" stroke="#fef08a" stroke-width="2.5" opacity="0.8"/></svg>`,
            playerPt.x,
            playerPt.y,
            380
          );
        } else if (kind === "heal") {
          playImpactSfx("heal", tempo, false);
          spawnVfxNode(
            layerEl,
            `<svg class="vfx-svg vfx-anim-heal" viewBox="0 0 120 140"><circle cx="38" cy="100" r="6" fill="#4ade80"/><circle cx="62" cy="86" r="8" fill="#86efac"/><circle cx="84" cy="104" r="5" fill="#fef08a"/><circle cx="52" cy="56" r="5" fill="#4ade80"/><circle cx="76" cy="48" r="6" fill="#fde047"/></svg>`,
            playerPt.x,
            playerPt.y,
            460
          );
        } else if (kind === "stealth") {
          playImpactSfx("stealth", tempo, false);
          spawnVfxNode(
            layerEl,
            `<svg class="vfx-svg vfx-anim-stealth" viewBox="0 0 130 130"><circle cx="65" cy="65" r="46" fill="#581c87" fill-opacity="0.34" stroke="#c084fc" stroke-width="4" stroke-dasharray="12 8"/></svg>`,
            playerPt.x,
            playerPt.y,
            380
          );
        } else if (kind === "arcane" || kind === "buff") {
          playImpactSfx("arcane", tempo, false);
          spawnVfxNode(layerEl, buildHitSvg("arcane", "heavy", false), playerPt.x, playerPt.y, 400);
        }
      }
    }

    // 플레이어 회복/방어 팝업
    if (fx.playerPopup && playerPt) {
      spawnFloatingPopup(layerEl, playerPt, fx.playerPopup, fx.playerPopupKind || "block", 0, -6);
    }

    // 흡혈 혈기 궤적 (적 타일 -> 플레이어)
    if (Array.isArray(fx.fxLifestealTiles) && fx.fxLifestealTiles.length > 0 && playerPt) {
      const lsDelay = Math.min(260, hits.length * staggerMs * 0.5 + 70);
      scheduleFx(() => {
        fx.fxLifestealTiles.forEach((tIdx) => {
          const fromPt = getTileCenter(layerEl, root, tIdx);
          if (fromPt) spawnLifestealStreak(layerEl, fromPt, playerPt);
        });
      }, lsDelay);
    }

    // 벽 충돌 대형 충격파!
    if (wallHits.length > 0) {
      const wallDelay = Math.min(340, hits.length * staggerMs + 70);
      scheduleFx(() => {
        playImpactSfx("wall", "heavy", true);
        triggerViewportShake(viewportEl, 3);
        wallHits.forEach((wh) => {
          const pt = getTileCenter(layerEl, root, wh.tile, wh.targetUid);
          if (!pt) return;
          const edgeX = wh.wallSide === "left" ? Math.max(18, pt.x - pt.w * 0.42) : pt.x + pt.w * 0.42;
          spawnVfxNode(
            layerEl,
            `<svg class="vfx-svg vfx-anim-wall" viewBox="0 0 120 140"><path d="M60 12 L48 48 L70 72 L44 106 L62 132" fill="none" stroke="#fef08a" stroke-width="5.5" stroke-linecap="round"/><circle cx="60" cy="70" r="40" fill="none" stroke="#f97316" stroke-width="6" opacity="0.88"/></svg>`,
            edgeX,
            pt.y,
            440,
            "is-heavy"
          );
          if (wh.dmg > 0) {
            spawnFloatingPopup(layerEl, pt, `💥 벽 충돌 -${wh.dmg}`, "crit", 0, -24);
          }
        });
      }, wallDelay);
    }

    // 적 처치 쓰러짐 & 소멸 이펙트!
    if (kills.length > 0) {
      const killDelay = Math.min(480, Math.max(280, hits.length * staggerMs + 140));
      scheduleEnemyDeathSequence({ root, layerEl, kills, combat, delayMs: killDelay });
    }
    return;
  }

  // --- B) 적 턴 공격 연출 ---
  if (fx.actor === "enemy") {
    const attacks = Array.isArray(fx.enemyAttacks) ? fx.enemyAttacks : [];
    const playerUnitEl = root.querySelector(".stage-unit.player-unit");
    const posedEnemyUids = new Set();

    // 비공격 보스 스킬(자가 재생 · 가시 방진 · 저주의 장막 등) 포즈 연출
    if (fx.enemyFx && typeof fx.enemyFx === "object") {
      Object.entries(fx.enemyFx).forEach(([eUid, info]) => {
        if (info && info.skillPose && !info.lunge) {
          posedEnemyUids.add(eUid);
          triggerEnemyAttackPose(root, eUid, {
            isSpecial: Boolean(info.isSpecial),
            isSkillOnly: true,
            durationMs: info.isSpecial ? 520 : 420
          });
        }
      });
    }

    attacks.forEach((atk, idx) => {
      scheduleFx(() => {
        const fromPt = getTileCenter(layerEl, root, atk.fromTile, atk.enemyUid);
        const enemyUnitEl = atk.enemyUid ? root.querySelector(`[data-enemy-uid="${CSS.escape(atk.enemyUid)}"]`) : null;
        if (atk.enemyUid && (!posedEnemyUids.has(atk.enemyUid) || (atk.hitIndex || 0) === 0)) {
          posedEnemyUids.add(atk.enemyUid);
          triggerEnemyAttackPose(root, atk.enemyUid, {
            isSpecial: Boolean(atk.isSpecial),
            isRanged: Boolean(atk.isRanged),
            durationMs: atk.isSpecial ? 520 : 400
          });
        }
        if (!playerPt) return;

        const onEnemyHitLand = () => {
          if (!atk.stealthDodged && (atk.dmg > 0 || atk.fullyBlocked)) {
            triggerHitstop([enemyUnitEl, playerUnitEl], 50);
          }
          if (atk.stealthDodged) {
            playImpactSfx("stealth", "fast", false);
            spawnVfxNode(
              layerEl,
              `<svg class="vfx-svg vfx-anim-stealth" viewBox="0 0 130 130"><circle cx="65" cy="65" r="44" fill="#581c87" fill-opacity="0.35" stroke="#c084fc" stroke-width="4" stroke-dasharray="10 8"/></svg>`,
              playerPt.x,
              playerPt.y,
              360
            );
            spawnFloatingPopup(layerEl, playerPt, "💨 회피!", "stealth", idx * 14, -idx * 10);
          } else if (atk.fullyBlocked) {
            playImpactSfx("full_block", "heavy", false);
            triggerViewportShake(viewportEl, 1);
            spawnVfxNode(
              layerEl,
              `<svg class="vfx-svg vfx-anim-shield" viewBox="0 0 130 130"><polygon points="65,12 112,38 112,92 65,118 18,92 18,38" fill="#38bdf8" fill-opacity="0.34" stroke="#fef08a" stroke-width="5.5"/></svg>`,
              playerPt.x,
              playerPt.y,
              400
            );
            spawnFloatingPopup(layerEl, playerPt, "🛡️ 완전 방어!", "block", idx * 14, -idx * 10);
          } else if (atk.dmg > 0) {
            playImpactSfx(atk.isMagic ? "arcane" : "heavy_cleave", "heavy", atk.dmg >= 10);
            triggerViewportShake(viewportEl, atk.dmg >= 10 ? 3 : 2);
            spawnVfxNode(
              layerEl,
              buildHitSvg(atk.isMagic ? "arcane" : "blood", "heavy", atk.dmg >= 10),
              playerPt.x,
              playerPt.y,
              400,
              "is-heavy"
            );
            spawnFloatingPopup(layerEl, playerPt, `-${atk.dmg}`, atk.dmg >= 10 ? "heavy-dmg" : "dmg", idx * 14, -idx * 10);
          } else if (atk.blocked > 0) {
            playImpactSfx("block", "heavy", false);
            spawnFloatingPopup(layerEl, playerPt, `🛡️막음`, "block", idx * 14, -idx * 10);
          }
        };

        if (atk.isRanged && fromPt) {
          spawnProjectile(layerEl, fromPt, playerPt, atk.isMagic ? "dagger_throw" : "arrow", "heavy", onEnemyHitLand);
        } else {
          scheduleFx(onEnemyHitLand, 95);
        }
      }, idx * 140);
    });

    // 적 반격/DOT 처치 쓰러짐 연출
    if (Array.isArray(fx.fxKills) && fx.fxKills.length > 0) {
      scheduleEnemyDeathSequence({ root, layerEl, kills: fx.fxKills, combat, delayMs: 220 });
    }
  }
}
