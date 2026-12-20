/**
 * OATH OF THE ABYSS — Combat VFX Renderer v0.95 (266 Cards / 72 Sprites) (Zero-build ES Module)
 * Complete 169-Card VFX Suite (All 6 Classes + Common + Curse, 48 Transparent 512x512 Sprites).
 *
 * Quick Start:
 *   import { initVfx, playCardVfx, updateVfx, renderVfx, getShakeOffset } from './js/vfxRenderer.js';
 *   await initVfx({ configUrl: './assets/vfx/vfx_config.json' });
 *   playCardVfx('공허 대붕괴', { x: 395, y: 560 }, [{ x: 620, y: 560 }, { x: 845, y: 560 }]);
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
    this.config = { version: '0.95', sprites: {}, cards: {} };
    this.cardAliasMap = new Map();
    this.classCardMap = new Map();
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
    this.classCardMap.clear();
    const keys = Object.keys(this.config.cards);

    for (const key of keys) {
      this.cardAliasMap.set(key, key);
      const cls = this.config.cards[key]?.class;
      if (cls) {
        this.classCardMap.set(`${cls}:${key}`, key);
      }
    }
    for (const key of keys) {
      const norm = normalizeCardName(key);
      if (!this.cardAliasMap.has(norm)) {
        this.cardAliasMap.set(norm, key);
      }
      const cls = this.config.cards[key]?.class;
      if (cls && !this.classCardMap.has(`${cls}:${norm}`)) {
        this.classCardMap.set(`${cls}:${norm}`, key);
      }
    }
  }

  resolveCard(cardName, preferredClass = null) {
    if (preferredClass) {
      const clsExact = this.classCardMap.get(`${preferredClass}:${cardName}`);
      if (clsExact) return this.config.cards[clsExact];
      const clsNorm = this.classCardMap.get(`${preferredClass}:${normalizeCardName(cardName)}`);
      if (clsNorm) return this.config.cards[clsNorm];
    }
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
          resolve();
        };
        img.src = this.basePath + meta.path;
      });
    });
    await Promise.all(promises);
  }

  hasLoadedSprite(spriteId) {
    return this.images.has(spriteId);
  }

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

  playCardVfx(cardName, casterPos, targetPositions = [], options = {}) {
    const card = this.resolveCard(cardName, options.className || options.class || null);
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

    const allTargetsCenter = targets.length
      ? {
          x: targets.reduce((s, p) => s + p.x, 0) / targets.length,
          y: targets.reduce((s, p) => s + p.y, 0) / targets.length,
        }
      : primaryTarget;

    const behindTargetPos = {
      x: primaryTarget.x + facing * 95 * scale,
      y: primaryTarget.y,
    };

    const resolveAnchors = (anchorTo) => {
      switch (anchorTo) {
        case 'caster':
          return [{ pos: casterPos, targetIndex: -1 }];
        case 'target':
          return [{ pos: primaryTarget, targetIndex: 0 }];
        case 'behind_target':
          return [{ pos: behindTargetPos, targetIndex: 0 }];
        case 'all_targets':
          return targets.length
            ? targets.map((pos, idx) => ({ pos, targetIndex: idx }))
            : [{ pos: primaryTarget, targetIndex: 0 }];
        case 'all_targets_center':
          return [{ pos: allTargetsCenter, targetIndex: 0 }];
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
          const altFlip = hits > 1 && layer.type === 'slash' && h % 2 === 1;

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
            rotation: (layer.rotation ?? 0) + (hits > 1 ? (h % 2 === 0 ? -6 : 8) : 0),
            rotationDelta: layer.rotationDelta ?? 0,
            spinSpeed: layer.spinSpeed ?? 0,
            flipX: Boolean(layer.flipX) !== altFlip,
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
            color: r.color || '#67e8f9',
            startRadius: (r.startRadius ?? 20) * scale,
            endRadius: (r.endRadius ?? 140) * scale,
            lineWidth: (r.lineWidth ?? 4) * scale,
            scaleY: r.scaleY ?? 1.0,
          });
        }
      });
    }

    for (const pCfg of card.particles || []) {
      const anchors = resolveAnchors(pCfg.anchorTo);
      const stagger = pCfg.stagger || 0;
      anchors.forEach((anchor, aIdx) => {
        const delayMs = (pCfg.delay || 0) + aIdx * stagger;
        this._spawnParticleBurst(pCfg, anchor.pos, facing, scale, delayMs);
      });
    }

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
      const color = i % 3 === 0 && cfg.secondaryColor ? cfg.secondaryColor : cfg.color || '#67e8f9';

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

  update(dtSeconds) {
    const dtMs = Math.min(dtSeconds, 0.1) * 1000 * this.timeScale;

    for (let i = this.activeEffects.length - 1; i >= 0; i--) {
      const fx = this.activeEffects[i];
      fx.elapsed += dtMs;

      if (!fx.hitFired && fx.onHit) {
        const hitMoment =
          fx.type === 'projectile'
            ? fx.duration * 0.88
            : fx.type === 'rain_fall'
              ? fx.duration * 0.72
              : fx.type === 'hook_pull'
                ? fx.duration * 0.36
                : fx.type === 'singularity_collapse'
                  ? fx.duration * 0.32
                  : fx.type === 'curse_bind'
                    ? fx.duration * 0.22
                    : fx.type === 'mace_slam'
                      ? fx.duration * 0.22
                      : fx.type === 'pillar_drop'
                        ? fx.duration * 0.16
                        : fx.type === 'swoop'
                          ? fx.duration * 0.38
                          : fx.type === 'siphon_stream'
                            ? fx.duration * 0.14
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

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.elapsed += dtMs;
      if (r.elapsed >= r.duration) {
        this.rings.splice(i, 1);
      }
    }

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

    for (const arr of [this.flashes, this.vignettes, this.shakes]) {
      for (let i = arr.length - 1; i >= 0; i--) {
        arr[i].elapsed += dtMs;
        if (arr[i].elapsed >= arr[i].duration) {
          arr.splice(i, 1);
        }
      }
    }
  }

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

  render(ctx) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;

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

    for (const fx of this.activeEffects) {
      if (fx.elapsed < 0) continue;
      const meta = this.config.sprites[fx.sprite];
      if (!meta) continue;
      const bmp = this._getSpriteBitmap(fx.sprite, fx.filter);
      if (!bmp) continue;

      const t = clamp01(fx.elapsed / fx.duration);
      const drawState = this._computeLayerState(fx, meta, t);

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
    let flipX = (fx.facing < 0) !== fx.flipX;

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
      if (fx.spinSpeed) {
        rot = degToRad(fx.rotation + (fx.spinSpeed * (fx.elapsed / 1000)) * fx.facing);
      } else {
        const dx = endX - startX;
        const dy = (endY - startY) - Math.cos(p * Math.PI) * Math.PI * fx.arcHeight;
        rot = Math.atan2(dy, dx);
        if (fx.facing < 0) rot += Math.PI;
      }
      alpha = fx.alpha * clamp01(t / 0.1) * (t > 0.86 ? clamp01(1 - (t - 0.86) / 0.14) : 1);
    } else if (fx.type === 'singularity_collapse') {
      // Phase 1 (0..0.30): intense black-hole gravitational contraction
      // Phase 2 (0.30..0.72): explosive supernova expansion + spin
      // Phase 3 (0.72..1.0): luminous dissipation
      let sc;
      if (t < 0.3) {
        const p = EASING.easeInQuad(t / 0.3);
        sc = lerp(fx.scaleFrom * 1.15, fx.scaleFrom * 0.42, p);
      } else {
        const p = EASING.easeOutExpo(clamp01((t - 0.3) / 0.38));
        sc = lerp(fx.scaleFrom * 0.42, fx.scaleTo, p);
      }
      sx = sc * fx.scaleX;
      sy = sc * fx.scaleY;
      rot = degToRad((fx.rotation + fx.rotationDelta * t) * fx.facing);
      alpha = fx.alpha * clamp01(t / 0.1) * (t > 0.7 ? clamp01(1 - (t - 0.7) / 0.3) : 1);
    } else if (fx.type === 'curse_bind') {
      // Heavy iron shackle drops from above onto unit and settles with damped weight sway
      const drop = EASING.easeInQuad(clamp01(t / 0.2));
      const settle = t > 0.2 ? Math.sin(((t - 0.2) / 0.8) * Math.PI * 3) * (1 - t) * 7 : 0;
      y = lerp(fx.targetPos.y + fx.offsetY - 110 * fx.scale, fx.targetPos.y + fx.offsetY, drop);
      sx = lerp(fx.scaleFrom, fx.scaleTo, drop) * fx.scaleX;
      sy = lerp(fx.scaleFrom, fx.scaleTo, drop) * fx.scaleY;
      rot = degToRad(settle);
      alpha = fx.alpha * clamp01(t / 0.1) * (t > 0.68 ? clamp01(1 - (t - 0.68) / 0.32) : 1);
    } else if (fx.type === 'siphon_stream') {
      const p = EASING.easeOutCubic(t);
      const startX = fx.targetPos.x;
      const startY = fx.targetPos.y + fx.offsetY;
      const endX = fx.casterPos.x;
      const endY = fx.casterPos.y + fx.offsetY;
      const arch = Math.sin(p * Math.PI) * 34 * fx.scale;
      x = lerp(startX, endX, p);
      y = lerp(startY, endY, p) - arch;
      const stretch = 0.72 + Math.sin(p * Math.PI) * 0.52;
      sx = fx.scaleBase * stretch * fx.scaleX;
      sy = fx.scaleBase * (0.85 + Math.sin(p * Math.PI) * 0.25) * fx.scaleY;
      const dx = endX - startX;
      const dy = (endY - startY) - Math.cos(p * Math.PI) * Math.PI * 34 * fx.scale;
      rot = Math.atan2(dy, dx);
      flipX = fx.flipX;
      alpha = fx.alpha * clamp01(t / 0.14) * (t > 0.76 ? clamp01(1 - (t - 0.76) / 0.24) : 1);
    } else if (fx.type === 'vortex_spin') {
      const grow = EASING.easeOutExpo(clamp01(t / 0.34));
      const sway = Math.sin(t * Math.PI * 8);
      const pulse = 1 + Math.sin(t * Math.PI * 6) * 0.08;
      x = fx.targetPos.x + fx.offsetX + sway * 10 * fx.scale;
      y = fx.targetPos.y + fx.offsetY;
      sx = lerp(fx.scaleFrom * 0.75, fx.scaleTo, grow) * fx.scaleX * pulse;
      sy = lerp(fx.scaleFrom * 0.6, fx.scaleTo * 1.08, grow) * fx.scaleY;
      rot = degToRad(sway * 5);
      flipX = (Math.floor(t * 9) % 2 === 1) !== fx.flipX;
      alpha = fx.alpha * clamp01(t / 0.12) * (t > 0.64 ? clamp01(1 - (t - 0.64) / 0.36) : 1);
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
      const angleRad = degToRad(fx.rotation > 45 ? fx.rotation : 72);
      const dx = Math.cos(angleRad) * fx.fallHeight;
      const dy = Math.sin(angleRad) * fx.fallHeight;
      x = lerp(fx.targetPos.x - dx * fx.facing, fx.targetPos.x, p) + fx.offsetX;
      y = lerp(fx.targetPos.y - dy, fx.targetPos.y, p) + fx.offsetY;
      sx = fx.scaleBase * fx.scaleX;
      sy = fx.scaleBase * fx.scaleY;
      rot = degToRad(fx.rotation * fx.facing);
      alpha = fx.alpha * clamp01(t / 0.15) * (t > 0.76 ? clamp01(1 - (t - 0.76) / 0.24) : 1);
    } else if (fx.type === 'swoop') {
      const dive = EASING.easeOutCubic(clamp01(t / 0.65));
      const startX = fx.targetPos.x - 190 * fx.scale * fx.facing;
      const endX = fx.targetPos.x + 55 * fx.scale * fx.facing;
      const dipY = Math.sin(t * Math.PI) * 70 * fx.scale;
      x = lerp(startX, endX, dive) + fx.offsetX;
      y = fx.targetPos.y + fx.offsetY - 85 * fx.scale + dipY;
      sx = lerp(fx.scaleFrom, fx.scaleTo, dive) * fx.scaleX;
      sy = lerp(fx.scaleFrom, fx.scaleTo, dive) * fx.scaleY;
      rot = degToRad(lerp(18, -12, t) * fx.facing);
      alpha = fx.alpha * clamp01(t / 0.16) * (t > 0.66 ? clamp01(1 - (t - 0.66) / 0.34) : 1);
    } else if (fx.type === 'pillar_drop') {
      const drop = EASING.easeOutExpo(clamp01(t / 0.22));
      const pulse = 1 + Math.sin(t * Math.PI * 5) * 0.035;
      const narrowOut = t > 0.65 ? lerp(1, 0.52, (t - 0.65) / 0.35) : 1;
      y = lerp(fx.targetPos.y - 210 * fx.scale, fx.targetPos.y + fx.offsetY, drop);
      sx = lerp(fx.scaleFrom * 0.45, fx.scaleTo, drop) * fx.scaleX * pulse * narrowOut;
      sy = lerp(fx.scaleFrom * 0.65, fx.scaleTo * 1.12, drop) * fx.scaleY;
      alpha = fx.alpha * clamp01(t / 0.08) * (t > 0.62 ? clamp01(1 - (t - 0.62) / 0.38) : 1);
    } else if (fx.type === 'mace_slam') {
      const slam = EASING.easeInQuad(clamp01(t / 0.22));
      const rebound = t > 0.22 ? EASING.easeOutExpo(clamp01((t - 0.22) / 0.28)) : 0;
      y = lerp(fx.targetPos.y - 165 * fx.scale, fx.targetPos.y + fx.offsetY, slam);
      sx = lerp(fx.scaleFrom * 0.85, fx.scaleTo * (1 + rebound * 0.08), slam) * fx.scaleX;
      sy = lerp(fx.scaleFrom * 1.15, fx.scaleTo * (1 - rebound * 0.04), slam) * fx.scaleY;
      rot = degToRad(lerp(-22, 2, slam) * fx.facing);
      alpha = fx.alpha * clamp01(t / 0.08) * (t > 0.6 ? clamp01(1 - (t - 0.6) / 0.4) : 1);
    } else if (fx.type === 'shield_bash') {
      const p = EASING.easeOutBack(clamp01(t / 0.45));
      x = lerp(fx.casterPos.x + 25 * fx.scale * fx.facing, fx.targetPos.x - 10 * fx.scale * fx.facing, p);
      y = fx.targetPos.y + fx.offsetY;
      sx = lerp(fx.scaleFrom, fx.scaleTo, p) * fx.scaleX;
      sy = lerp(fx.scaleFrom, fx.scaleTo, p) * fx.scaleY;
      alpha = fx.alpha * clamp01(t / 0.1) * (t > 0.65 ? clamp01(1 - (t - 0.65) / 0.35) : 1);
    } else if (fx.type === 'eclipse') {
      const grow = EASING.easeOutCubic(clamp01(t / 0.58));
      const pulse = 1 + Math.sin(t * Math.PI * 4) * 0.045;
      sx = lerp(fx.scaleFrom, fx.scaleTo, grow) * fx.scaleX * pulse;
      sy = lerp(fx.scaleFrom, fx.scaleTo, grow) * fx.scaleY * pulse;
      rot = degToRad((fx.rotation + fx.rotationDelta * t) * fx.facing);
      alpha = fx.alpha * clamp01(t / 0.18) * (t > 0.72 ? clamp01(1 - (t - 0.72) / 0.28) : 1);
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
      flipX,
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
