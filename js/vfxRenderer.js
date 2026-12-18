/**
 * OATH OF THE ABYSS — Combat VFX Renderer (Zero-build ES Module)
 * Pure Canvas 2D renderer designed for GitHub Pages / HTML5 Canvas games.
 *
 * Quick Start:
 *   import { initVfx, playCardVfx, updateVfx, renderVfx, getShakeOffset } from './js/vfxRenderer.js';
 *   await initVfx({ configUrl: './assets/vfx/vfx_config.json' });
 *   playCardVfx('강철 베기', { x: 340, y: 510 }, [{ x: 600, y: 510 }]);
 *   // In your requestAnimationFrame loop:
 *   updateVfx(dtSeconds);
 *   renderVfx(ctx);
 */

const EASING = {
  linear: (t) => t,
  easeOutQuad: (t) => 1 - (1 - t) * (1 - t),
  easeInQuad: (t) => t * t,
  easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
  easeOutExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  easeOutBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

function normalizeCardName(name) {
  if (!name) return '';
  return String(name).replace(/\s*\[고유\]\s*/g, '').trim();
}

export class VfxRenderer {
  constructor(options = {}) {
    this.basePath = options.basePath || '';
    this.globalScale = options.scale ?? 1.0;
    this.config = { version: '1.0.0', sprites: {}, cards: {} };
    this.cardAliasMap = new Map();
    this.images = new Map();
    this.tintedCache = new Map();
    this.activeEffects = [];
    this.particles = [];
    this.rings = [];
    this.flashes = [];
    this.vignettes = [];
    this.shakes = [];
    this.timeScale = 1.0;
    this._ready = false;
  }

  /**
   * Load vfx_config.json (URL or already-parsed object) and preload sprites.
   */
  async loadConfig(configUrlOrObj, { preload = true } = {}) {
    let data = configUrlOrObj;
    if (typeof configUrlOrObj === 'string') {
      const res = await fetch(configUrlOrObj);
      if (!res.ok) {
        throw new Error(`[VfxRenderer] Failed to load config: ${configUrlOrObj} (${res.status})`);
      }
      data = await res.json();
    }
    this.mergeConfig(data);
    if (preload) {
      await this.preloadSprites();
    }
    this._ready = true;
    return this.config;
  }

  /**
   * Merge additional patch configs (e.g., Batch 2 Rogue, Batch 3 Cleric, ...).
   */
  mergeConfig(patchData) {
    if (!patchData) return;
    if (patchData.sprites) {
      Object.assign(this.config.sprites, patchData.sprites);
    }
    if (patchData.cards) {
      Object.assign(this.config.cards, patchData.cards);
    }
    this._rebuildAliasMap();
  }

  _rebuildAliasMap() {
    this.cardAliasMap.clear();
    for (const key of Object.keys(this.config.cards)) {
      this.cardAliasMap.set(key, key);
      const norm = normalizeCardName(key);
      if (!this.cardAliasMap.has(norm)) {
        this.cardAliasMap.set(norm, key);
      }
    }
  }

  resolveCard(cardName) {
    const exact = this.cardAliasMap.get(cardName);
    if (exact) return this.config.cards[exact];
    const norm = this.cardAliasMap.get(normalizeCardName(cardName));
    if (norm) return this.config.cards[norm];
    return null;
  }

  async preloadSprites() {
    const entries = Object.entries(this.config.sprites);
    const promises = entries.map(([id, meta]) => {
      if (this.images.has(id)) return Promise.resolve();
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          this.images.set(id, img);
          resolve();
        };
        img.onerror = () => {
          console.warn(`[VfxRenderer] Failed to load sprite "${id}" at ${this.basePath + meta.path}`);
          resolve();
        };
        img.src = this.basePath + meta.path;
      });
    });
    await Promise.all(promises);
  }

  /**
   * Cache tinted sprite on an offscreen canvas so CSS filter runs once per tint.
   */
  _getSpriteBitmap(spriteId, filterStr) {
    const img = this.images.get(spriteId);
    if (!img) return null;
    if (!filterStr) return img;

    const cacheKey = `${spriteId}|${filterStr}`;
    if (this.tintedCache.has(cacheKey)) {
      return this.tintedCache.get(cacheKey);
    }

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 512;
    canvas.height = img.naturalHeight || 512;
    const octx = canvas.getContext('2d');
    if (octx) {
      if ('filter' in octx) {
        octx.filter = filterStr;
      }
      octx.drawImage(img, 0, 0, canvas.width, canvas.height);
      octx.filter = 'none';
      this.tintedCache.set(cacheKey, canvas);
      return canvas;
    }
    return img;
  }

  /**
   * Trigger VFX for a specific card.
   * @param {string} cardName - Exact card name (e.g. "강철 베기" or "강철 방진 [고유]")
   * @param {{x:number, y:number}} casterPos - Caster foot pivot position
   * @param {Array<{x:number, y:number}>|{x:number, y:number}|null} targetPositions - Single or multiple enemy foot pivots
   * @param {object} [options] - { scale, facing, wallX, onHit, onMotion }
   * @returns {object|null} Playback handle with durationMs
   */
  playCardVfx(cardName, casterPos, targetPositions = [], options = {}) {
    const card = this.resolveCard(cardName);
    if (!card) {
      console.warn(`[VfxRenderer] Unknown card VFX: "${cardName}"`);
      return null;
    }

    const scale = (options.scale ?? this.globalScale) || 1.0;
    const targets = Array.isArray(targetPositions)
      ? targetPositions.filter(Boolean)
      : targetPositions
        ? [targetPositions]
        : [];
    const primaryTarget = targets[0] || casterPos;

    // Auto-detect facing direction (+1 right, -1 left)
    const facing =
      options.facing ??
      (primaryTarget && primaryTarget.x !== casterPos.x
        ? Math.sign(primaryTarget.x - casterPos.x)
        : 1);

    const rightmostTarget = targets.length
      ? targets.reduce((best, p) => (facing > 0 ? (p.x > best.x ? p : best) : (p.x < best.x ? p : best)), targets[0])
      : primaryTarget;

    const wallPos = {
      x: options.wallX ?? (rightmostTarget.x + facing * 115 * scale),
      y: rightmostTarget.y,
    };

    const resolveAnchors = (anchorTo) => {
      switch (anchorTo) {
        case 'caster':
          return [{ pos: casterPos, targetIndex: -1 }];
        case 'target':
          return [{ pos: primaryTarget, targetIndex: 0 }];
        case 'all_targets':
          return targets.length
            ? targets.map((pos, idx) => ({ pos, targetIndex: idx }))
            : [{ pos: primaryTarget, targetIndex: 0 }];
        case 'between':
          return [{
            pos: {
              x: lerp(casterPos.x, primaryTarget.x, 0.55),
              y: lerp(casterPos.y, primaryTarget.y, 0.5),
            },
            targetIndex: 0,
          }];
        case 'wall':
          return [{ pos: wallPos, targetIndex: 0 }];
        default:
          return [{ pos: primaryTarget, targetIndex: 0 }];
      }
    };

    // 1. Spawn sprite layers
    for (const layer of card.layers || []) {
      const anchors = resolveAnchors(layer.anchorTo);
      const hits = layer.hits || 1;
      const hitInterval = layer.hitInterval || 110;
      const stagger = layer.stagger || 0;

      anchors.forEach((anchor, aIdx) => {
        for (let h = 0; h < hits; h++) {
          const delayMs = (layer.delay || 0) + aIdx * stagger + h * hitInterval;
          const hitFilter = Array.isArray(layer.hitFilters)
            ? layer.hitFilters[h % layer.hitFilters.length]
            : layer.filter || null;
          const jitterX = hits > 1 ? (Math.random() - 0.5) * 44 * scale : 0;
          const jitterY = hits > 1 ? (Math.random() - 0.5) * 20 * scale : 0;

          this.activeEffects.push({
            sprite: layer.sprite,
            type: layer.type || 'burst',
            elapsed: -delayMs,
            duration: layer.duration || 450,
            casterPos: { ...casterPos },
            targetPos: { x: anchor.pos.x + jitterX, y: anchor.pos.y + jitterY },
            targetIndex: anchor.targetIndex,
            facing,
            scale,
            scaleBase: layer.scale ?? 1.0,
            scaleX: layer.scaleX ?? 1.0,
            scaleY: layer.scaleY ?? 1.0,
            scaleFrom: layer.scaleFrom ?? (layer.scale ?? 0.7),
            scaleTo: layer.scaleTo ?? (layer.scale ?? 1.05),
            rotation: layer.rotation ?? 0,
            rotationDelta: layer.rotationDelta ?? 0,
            spinSpeed: layer.spinSpeed ?? 0,
            flipX: Boolean(layer.flipX),
            flipY: Boolean(layer.flipY),
            offsetX: (layer.offsetX ?? 0) * scale * facing,
            offsetY: (layer.offsetY ?? 0) * scale,
            filter: hitFilter,
            blendMode: layer.blendMode || this.config.sprites[layer.sprite]?.blendMode || 'source-over',
            alpha: layer.alpha ?? 1.0,
            easing: layer.easing || 'easeOutExpo',
            afterimage: Boolean(layer.afterimage),
            arcHeight: (layer.arcHeight ?? 60) * scale,
            fallHeight: (layer.fallHeight ?? 320) * scale,
            hitIndex: h,
            hitFired: false,
            onHit: options.onHit || null,
          });
        }
      });
    }

    // 2. Spawn procedural shockwave rings
    for (const r of card.rings || []) {
      const anchors = resolveAnchors(r.anchorTo);
      const count = r.count || 1;
      const interval = r.interval || 100;
      const stagger = r.stagger || 0;

      anchors.forEach((anchor, aIdx) => {
        for (let i = 0; i < count; i++) {
          const delayMs = (r.delay || 0) + aIdx * stagger + i * interval;
          this.rings.push({
            elapsed: -delayMs,
            duration: r.duration || 360,
            x: anchor.pos.x + (r.offsetX || 0) * scale * facing,
            y: anchor.pos.y + (r.offsetY || 0) * scale,
            color: r.color || '#80d8ff',
            startRadius: (r.startRadius ?? 20) * scale,
            endRadius: (r.endRadius ?? 140) * scale,
            lineWidth: (r.lineWidth ?? 4) * scale,
            scaleY: r.scaleY ?? 1.0,
          });
        }
      });
    }

    // 3. Spawn procedural particles
    for (const pCfg of card.particles || []) {
      const anchors = resolveAnchors(pCfg.anchorTo);
      const stagger = pCfg.stagger || 0;
      anchors.forEach((anchor, aIdx) => {
        const delayMs = (pCfg.delay || 0) + aIdx * stagger;
        this._spawnParticleBurst(pCfg, anchor.pos, facing, scale, delayMs);
      });
    }

    // 4. Screen shake / flash / vignette
    if (card.shake) {
      this.shakes.push({
        elapsed: -(card.shake.delay || 0),
        duration: card.shake.duration || 200,
        intensity: (card.shake.intensity || 6) * scale,
      });
    }
    if (card.flash) {
      this.flashes.push({
        elapsed: -(card.flash.delay || 0),
        duration: card.flash.duration || 180,
        color: card.flash.color || '#ffffff',
        alpha: card.flash.alpha ?? 0.2,
      });
    }
    if (card.vignette) {
      this.vignettes.push({
        elapsed: 0,
        duration: card.vignette.duration || 650,
        color: card.vignette.color || '#0a0514',
        alpha: card.vignette.alpha ?? 0.4,
      });
    }

    // 5. Optional game unit motion hook (dash / knockback / pull / wall slam)
    if (card.motion && typeof options.onMotion === 'function') {
      options.onMotion({
        cardName,
        facing,
        targetCount: targets.length,
        ...card.motion,
      });
    }

    return {
      cardName,
      durationMs: card.duration || 650,
      motion: card.motion || null,
    };
  }

  _spawnParticleBurst(cfg, origin, facing, scale, delayMs) {
    const count = cfg.count || 14;
    const baseSpeed = (cfg.speed || 220) * scale;
    const gravity = (cfg.gravity ?? 120) * scale;
    const dir = cfg.direction || 'radial';

    for (let i = 0; i < count; i++) {
      let angle;
      if (dir === 'right') {
        angle = (facing > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.1;
      } else if (dir === 'left') {
        angle = (facing > 0 ? Math.PI : 0) + (Math.random() - 0.5) * 1.1;
      } else if (dir === 'up') {
        angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.35;
      } else if (dir === 'down') {
        angle = Math.PI / 2 + (Math.random() - 0.5) * 1.1;
      } else {
        angle = Math.random() * Math.PI * 2;
      }

      const speed = baseSpeed * (0.45 + Math.random() * 0.85);
      const life = 260 + Math.random() * 340;
      const color = i % 3 === 0 && cfg.secondaryColor ? cfg.secondaryColor : cfg.color || '#ffd54f';

      this.particles.push({
        elapsed: -delayMs,
        duration: life,
        x: origin.x + (cfg.offsetX || 0) * scale * facing + (Math.random() - 0.5) * 28 * scale,
        y: origin.y + (cfg.offsetY || 0) * scale + (Math.random() - 0.5) * 24 * scale,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity,
        size: (cfg.size || 5) * scale * (0.65 + Math.random() * 0.75),
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
        color,
        shape: cfg.shape || 'spark',
      });
    }
  }

  /**
   * Advance all active animations.
   * @param {number} dtSeconds - Delta time in seconds (e.g. 0.0166)
   */
  update(dtSeconds) {
    const dtMs = Math.min(dtSeconds, 0.1) * 1000 * this.timeScale;

    // Update sprite layers
    for (let i = this.activeEffects.length - 1; i >= 0; i--) {
      const fx = this.activeEffects[i];
      fx.elapsed += dtMs;

      // Fire impact callback once at peak moment
      if (!fx.hitFired && fx.onHit) {
        const hitMoment =
          fx.type === 'projectile'
            ? fx.duration * 0.88
            : fx.type === 'rain_fall'
              ? fx.duration * 0.78
              : fx.type === 'hook_pull'
                ? fx.duration * 0.36
                : fx.duration * 0.18;
        if (fx.elapsed >= hitMoment) {
          fx.hitFired = true;
          fx.onHit({
            sprite: fx.sprite,
            targetIndex: fx.targetIndex,
            hitIndex: fx.hitIndex,
            pos: fx.targetPos,
          });
        }
      }

      if (fx.elapsed >= fx.duration) {
        this.activeEffects.splice(i, 1);
      }
    }

    // Update rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.elapsed += dtMs;
      if (r.elapsed >= r.duration) {
        this.rings.splice(i, 1);
      }
    }

    // Update particles
    const dtSecScaled = dtMs / 1000;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.elapsed += dtMs;
      if (p.elapsed >= 0) {
        p.vy += p.gravity * dtSecScaled;
        p.x += p.vx * dtSecScaled;
        p.y += p.vy * dtSecScaled;
        p.vx *= 0.965;
        p.rotation += p.vRot * dtSecScaled;
      }
      if (p.elapsed >= p.duration) {
        this.particles.splice(i, 1);
      }
    }

    // Update screen effects
    for (const arr of [this.flashes, this.vignettes, this.shakes]) {
      for (let i = arr.length - 1; i >= 0; i--) {
        arr[i].elapsed += dtMs;
        if (arr[i].elapsed >= arr[i].duration) {
          arr.splice(i, 1);
        }
      }
    }
  }

  /**
   * Returns current camera shake offset { x, y } in pixels.
   */
  getShakeOffset() {
    let sx = 0;
    let sy = 0;
    for (const s of this.shakes) {
      if (s.elapsed < 0) continue;
      const t = clamp01(s.elapsed / s.duration);
      const decay = (1 - t) * (1 - t);
      const mag = s.intensity * decay;
      sx += (Math.random() * 2 - 1) * mag;
      sy += (Math.random() * 2 - 1) * mag * 0.72;
    }
    return { x: sx, y: sy };
  }

  /**
   * Render all active VFX onto the target 2D canvas context.
   */
  render(ctx) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;

    // 1. Dramatic vignette behind effects (for 2~5 cost heavy/ultimate skills)
    for (const v of this.vignettes) {
      if (v.elapsed < 0) continue;
      const t = clamp01(v.elapsed / v.duration);
      const env = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
      ctx.save();
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.16, w * 0.5, h * 0.5, w * 0.72);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, v.color);
      ctx.globalAlpha = clamp01(env) * v.alpha;
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 2. Shockwave rings
    for (const r of this.rings) {
      if (r.elapsed < 0) continue;
      const t = clamp01(r.elapsed / r.duration);
      const ease = EASING.easeOutCubic(t);
      const radius = lerp(r.startRadius, r.endRadius, ease);
      const alpha = (1 - t) * 0.92;
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.scale(1, r.scaleY);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.lineWidth * (1 - t * 0.65));
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, radius), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Sprite layers
    for (const fx of this.activeEffects) {
      if (fx.elapsed < 0) continue;
      const meta = this.config.sprites[fx.sprite];
      if (!meta) continue;
      const bmp = this._getSpriteBitmap(fx.sprite, fx.filter);
      if (!bmp) continue;

      const t = clamp01(fx.elapsed / fx.duration);
      const drawState = this._computeLayerState(fx, meta, t);

      // Optional ghost afterimages for slashing / projectile / dash velocity feel
      if (fx.afterimage) {
        for (let g = 2; g >= 1; g--) {
          const gt = clamp01(t - g * 0.085);
          if (gt <= 0.01) continue;
          const gs = this._computeLayerState(fx, meta, gt);
          this._drawSprite(ctx, bmp, meta, {
            ...gs,
            alpha: gs.alpha * (0.28 / g),
            blendMode: 'lighter',
          });
        }
      }

      this._drawSprite(ctx, bmp, meta, drawState);
    }

    // 4. Particles
    for (const p of this.particles) {
      if (p.elapsed < 0) continue;
      const t = clamp01(p.elapsed / p.duration);
      const alpha = 1 - t * t;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = p.shape === 'shard' ? 'source-over' : 'lighter';
      ctx.fillStyle = p.color;

      if (p.shape === 'line') {
        const speedAngle = Math.atan2(p.vy, p.vx);
        ctx.rotate(speedAngle - p.rotation);
        ctx.fillRect(-p.size * 2.4, -p.size * 0.35, p.size * 4.8, p.size * 0.7);
      } else if (p.shape === 'shard') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 1.15);
        ctx.lineTo(p.size * 0.85, 0);
        ctx.lineTo(0, p.size * 0.9);
        ctx.lineTo(-p.size * 0.75, p.size * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(15,10,20,0.7)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (p.shape === 'mote') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1 - t * 0.4), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 4-point anime spark star
        const s = p.size * (1 - t * 0.35);
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.6);
        ctx.lineTo(s * 0.45, -s * 0.45);
        ctx.lineTo(s * 1.6, 0);
        ctx.lineTo(s * 0.45, s * 0.45);
        ctx.lineTo(0, s * 1.6);
        ctx.lineTo(-s * 0.45, s * 0.45);
        ctx.lineTo(-s * 1.6, 0);
        ctx.lineTo(-s * 0.45, -s * 0.45);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Screen flash overlay
    for (const f of this.flashes) {
      if (f.elapsed < 0) continue;
      const t = clamp01(f.elapsed / f.duration);
      const alpha = (1 - t) * (1 - t) * f.alpha;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.fillStyle = f.color;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  _computeLayerState(fx, meta, t) {
    const easeFn = EASING[fx.easing] || EASING.easeOutExpo;
    const e = easeFn(t);
    const fadeIn = clamp01(t / 0.14);
    const fadeOut = t > 0.65 ? clamp01(1 - (t - 0.65) / 0.35) : 1;

    let x = fx.targetPos.x + fx.offsetX;
    let y = fx.targetPos.y + fx.offsetY;
    let sx = lerp(fx.scaleFrom, fx.scaleTo, e) * fx.scaleX;
    let sy = lerp(fx.scaleFrom, fx.scaleTo, e) * fx.scaleY;
    let rot = degToRad((fx.rotation + fx.rotationDelta * e) * fx.facing);
    let alpha = fx.alpha * fadeIn * fadeOut;
    let anchorX = meta.anchor[0];
    let anchorY = meta.anchor[1];

    if (fx.type === 'slash') {
      const snap = EASING.easeOutExpo(clamp01(t / 0.48));
      sx = lerp(fx.scaleFrom, fx.scaleTo, snap) * fx.scaleX;
      sy = lerp(fx.scaleFrom * 0.85, fx.scaleTo, snap) * fx.scaleY;
      rot = degToRad((fx.rotation + fx.rotationDelta * snap) * fx.facing);
      alpha = fx.alpha * clamp01(t / 0.09) * (t > 0.52 ? clamp01(1 - (t - 0.52) / 0.48) : 1);
    } else if (fx.type === 'projectile') {
      const p = EASING.linear(t);
      const startX = fx.casterPos.x + 25 * fx.scale * fx.facing;
      const startY = fx.casterPos.y + fx.offsetY;
      const endX = fx.targetPos.x;
      const endY = fx.targetPos.y + fx.offsetY;
      x = lerp(startX, endX, p);
      y = lerp(startY, endY, p) - Math.sin(p * Math.PI) * fx.arcHeight;
      sx = fx.scaleBase * fx.scaleX;
      sy = fx.scaleBase * fx.scaleY;
      rot = degToRad(fx.rotation + (fx.spinSpeed * (fx.elapsed / 1000)) * fx.facing);
      alpha = fx.alpha * clamp01(t / 0.1) * (t > 0.86 ? clamp01(1 - (t - 0.86) / 0.14) : 1);
    } else if (fx.type === 'dash_strike') {
      const p = EASING.easeOutExpo(clamp01(t / 0.52));
      const startX = fx.casterPos.x + 15 * fx.scale * fx.facing;
      const endX = fx.targetPos.x + fx.offsetX;
      x = lerp(startX, endX, p);
      y = lerp(fx.casterPos.y, fx.targetPos.y, p) + fx.offsetY;
      sx = lerp(fx.scaleFrom * 0.75, fx.scaleTo * 1.15, p) * fx.scaleX;
      sy = lerp(fx.scaleFrom * 1.15, fx.scaleTo * 0.92, p) * fx.scaleY;
      alpha = fx.alpha * clamp01(t / 0.1) * (t > 0.58 ? clamp01(1 - (t - 0.58) / 0.42) : 1);
    } else if (fx.type === 'hook_pull') {
      // 3-phase grapple: extend (0..0.34), latch jolt (0.34..0.52), retract pull (0.52..1.0)
      const startX = fx.casterPos.x + 30 * fx.scale * fx.facing;
      const startY = fx.casterPos.y + fx.offsetY;
      const endX = fx.targetPos.x;
      const endY = fx.targetPos.y + fx.offsetY;
      const dist = Math.max(80, Math.hypot(endX - startX, endY - startY));
      const baseSpan = meta.defaultSize * fx.scale * 0.88;

      let reach;
      if (t < 0.34) {
        reach = EASING.easeOutExpo(t / 0.34);
      } else if (t < 0.52) {
        reach = 1.0 + Math.sin(((t - 0.34) / 0.18) * Math.PI * 3) * 0.04;
      } else {
        reach = lerp(1.0, 0.18, EASING.easeInQuad((t - 0.52) / 0.48));
      }

      x = lerp(startX, endX, reach);
      y = lerp(startY, endY, reach);
      sx = Math.max(0.35, (dist * reach) / baseSpan) * fx.scaleBase;
      sy = fx.scaleBase;
      rot = Math.atan2(endY - startY, endX - startX);
      if (fx.facing < 0) rot += Math.PI;
      alpha = fx.alpha * clamp01(t / 0.08) * (t > 0.85 ? clamp01(1 - (t - 0.85) / 0.15) : 1);
    } else if (fx.type === 'rain_fall') {
      const p = EASING.easeInQuad(clamp01(t / 0.72));
      const angleRad = degToRad(fx.rotation);
      const dx = Math.cos(angleRad) * fx.fallHeight;
      const dy = Math.sin(angleRad) * fx.fallHeight;
      x = lerp(fx.targetPos.x - dx * fx.facing, fx.targetPos.x, p) + fx.offsetX;
      y = lerp(fx.targetPos.y - dy, fx.targetPos.y, p) + fx.offsetY;
      sx = fx.scaleBase * fx.scaleX;
      sy = fx.scaleBase * fx.scaleY;
      rot = degToRad(fx.rotation * fx.facing);
      alpha = fx.alpha * clamp01(t / 0.15) * (t > 0.76 ? clamp01(1 - (t - 0.76) / 0.24) : 1);
    } else if (fx.type === 'shield_bash') {
      const p = EASING.easeOutBack(clamp01(t / 0.45));
      x = lerp(fx.casterPos.x + 25 * fx.scale * fx.facing, fx.targetPos.x - 10 * fx.scale * fx.facing, p);
      y = fx.targetPos.y + fx.offsetY;
      sx = lerp(fx.scaleFrom, fx.scaleTo, p) * fx.scaleX;
      sy = lerp(fx.scaleFrom, fx.scaleTo, p) * fx.scaleY;
      alpha = fx.alpha * clamp01(t / 0.1) * (t > 0.65 ? clamp01(1 - (t - 0.65) / 0.35) : 1);
    } else if (fx.type === 'aura') {
      const rise = EASING.easeOutCubic(t);
      const pulse = 1 + Math.sin(t * Math.PI * 3) * 0.04;
      sx = lerp(fx.scaleFrom, fx.scaleTo, rise) * fx.scaleX * pulse;
      sy = lerp(fx.scaleFrom * 0.82, fx.scaleTo * 1.06, rise) * fx.scaleY;
      alpha = fx.alpha * clamp01(t / 0.18) * (t > 0.62 ? clamp01(1 - (t - 0.62) / 0.38) : 1);
    } else if (fx.type === 'impact') {
      const punch = EASING.easeOutExpo(clamp01(t / 0.36));
      sx = lerp(fx.scaleFrom, fx.scaleTo, punch) * fx.scaleX;
      sy = lerp(fx.scaleFrom, fx.scaleTo, punch) * fx.scaleY;
      alpha = fx.alpha * clamp01(t / 0.08) * (t > 0.56 ? clamp01(1 - (t - 0.56) / 0.44) : 1);
    }

    return {
      x,
      y,
      sx: sx * fx.scale,
      sy: sy * fx.scale,
      rot,
      flipX: (fx.facing < 0) !== fx.flipX,
      flipY: fx.flipY,
      alpha: clamp01(alpha),
      blendMode: fx.blendMode,
      anchorX,
      anchorY,
    };
  }

  _drawSprite(ctx, bmp, meta, state) {
    if (state.alpha <= 0.005) return;
    const drawW = meta.defaultSize * state.sx;
    const drawH = meta.defaultSize * state.sy;

    ctx.save();
    ctx.translate(state.x, state.y);
    ctx.rotate(state.rot);
    ctx.scale(state.flipX ? -1 : 1, state.flipY ? -1 : 1);
    ctx.globalCompositeOperation = state.blendMode;
    ctx.globalAlpha = state.alpha;
    ctx.drawImage(
      bmp,
      -drawW * state.anchorX,
      -drawH * state.anchorY,
      drawW,
      drawH
    );
    ctx.restore();
  }

  clear() {
    this.activeEffects.length = 0;
    this.particles.length = 0;
    this.rings.length = 0;
    this.flashes.length = 0;
    this.vignettes.length = 0;
    this.shakes.length = 0;
  }

  get isActive() {
    return (
      this.activeEffects.length > 0 ||
      this.particles.length > 0 ||
      this.rings.length > 0 ||
      this.flashes.length > 0 ||
      this.vignettes.length > 0
    );
  }
}

// Default singleton instance for immediate plug-and-play game integration
const defaultRenderer = new VfxRenderer();

export async function initVfx({ configUrl = './assets/vfx/vfx_config.json', config = null, basePath = '', scale = 1.0 } = {}) {
  defaultRenderer.basePath = basePath;
  defaultRenderer.globalScale = scale;
  return defaultRenderer.loadConfig(config || configUrl);
}

export async function loadVfxConfig(configUrlOrObj) {
  return defaultRenderer.loadConfig(configUrlOrObj);
}

export function mergeVfxConfig(patchData) {
  defaultRenderer.mergeConfig(patchData);
  return defaultRenderer.preloadSprites();
}

export function playCardVfx(cardName, casterPos, targetPositions, options) {
  return defaultRenderer.playCardVfx(cardName, casterPos, targetPositions, options);
}

export function updateVfx(dtSeconds) {
  defaultRenderer.update(dtSeconds);
}

export function renderVfx(ctx) {
  defaultRenderer.render(ctx);
}

export function getShakeOffset() {
  return defaultRenderer.getShakeOffset();
}

export function getVfxRenderer() {
  return defaultRenderer;
}
