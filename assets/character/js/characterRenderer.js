/**
 * ModularCharacterRenderer — Zero-build ES Module for real-time 2D paper-doll rendering.
 * Canvas coordinate system: 768x1024, bottom-center ground pivot (384, 970).
 */
export const TWO_HANDED_WEAPONS = new Set([
  'greatsword',
  'battleaxe',
  'halberd',
  'bow',
  'crossbow',
  'mage_staff',
]);

export function resolveWeaponPose(mainHand = 'none', offHand = 'none') {
  if (TWO_HANDED_WEAPONS.has(mainHand)) return mainHand;
  if (mainHand === 'arming_sword') {
    return offHand === 'kite_shield' ? 'sword_kite' : 'sword_buckler';
  }
  if (mainHand === 'dagger') {
    return offHand === 'dagger' ? 'dual_daggers' : 'dagger_right';
  }
  if (mainHand === 'hand_crossbow') {
    return offHand === 'dagger' ? 'hand_crossbow_dagger' : 'hand_crossbow_right';
  }
  return 'unarmed';
}

export class ModularCharacterRenderer {
  /**
   * @param {string} basePath Root folder containing parts/ and parts_config.json (e.g. './assets/character/')
   */
  constructor(basePath = './') {
    this.basePath = basePath.endsWith('/') ? basePath : `${basePath}/`;
    this.cache = new Map();
    this.capeFrameMs = 180;
    this.capeFrames = 4;
  }

  loadImage(relPath) {
    const src = `${this.basePath}${relPath}`;
    if (this.cache.has(src)) return this.cache.get(src);
    const promise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    this.cache.set(src, promise);
    return promise;
  }

  /**
   * Build ordered layer file paths for a given equipment loadout.
   * @param {Object} eq
   * @param {string} eq.head      'cloth' | 'leather' | 'chainmail' | 'plate'
   * @param {string} eq.armor     'cloth' | 'leather' | 'chainmail' | 'plate'
   * @param {string} eq.pants     'cloth' | 'leather' | 'chainmail' | 'plate'
   * @param {string} eq.boots     'cloth' | 'leather' | 'chainmail' | 'plate'
   * @param {string} eq.hands     'cloth' | 'leather' | 'chainmail' | 'plate'
   * @param {string} eq.cape      'none' | 'burgundy' | 'green' | 'blue' | 'red'
   * @param {string} [eq.pose]    Direct pose key override (optional)
   * @param {string} [eq.mainHand] Main-hand weapon ID (used if pose not provided)
   * @param {string} [eq.offHand]  Off-hand weapon/shield ID
   * @param {boolean} [flutter=true] Whether to animate cape flutter
   * @param {number} [timeMs=0] Current animation timestamp (ms)
   */
  getLayerPaths(eq, flutter = true, timeMs = 0) {
    const pose = eq.pose || resolveWeaponPose(eq.mainHand, eq.offHand);
    const handsMat = eq.hands || eq.armor || 'plate';
    const paths = [];

    if (eq.cape && eq.cape !== 'none') {
      if (flutter) {
        const frameIdx = Math.floor(timeMs / this.capeFrameMs) % this.capeFrames;
        paths.push(`parts/cape_anim/cape_${eq.cape}_f${frameIdx}.png`);
      } else {
        paths.push(`parts/cape/cape_${eq.cape}.png`);
      }
    }

    paths.push(`parts/pants/pants_${eq.pants || 'cloth'}.png`);
    paths.push(`parts/boots/boots_${eq.boots || 'cloth'}.png`);
    paths.push(`parts/armor/armor_${eq.armor || 'cloth'}.png`);
    paths.push(`parts/head/head_${eq.head || 'cloth'}.png`);
    paths.push(`parts/poses/${pose}/${pose}_${handsMat}.png`);
    return paths;
  }

  /**
   * Draw the modular character onto any CanvasRenderingContext2D.
   * Aligns automatically to bottom-center ground pivot (x, y).
   */
  async draw(ctx, eq, opts = {}) {
    const {
      x = 0,
      y = 0,
      width = 768,
      height = 1024,
      alignToPivot = false,
      flipX = false,
      flutter = true,
      timeMs = performance.now(),
    } = opts;

    const paths = this.getLayerPaths(eq, flutter, timeMs);
    const imgs = await Promise.all(paths.map((p) => this.loadImage(p)));

    ctx.save();
    if (alignToPivot) {
      const scaleX = width / 768;
      const scaleY = height / 1024;
      ctx.translate(x, y);
      if (flipX) ctx.scale(-1, 1);
      const drawX = -384 * scaleX;
      const drawY = -970 * scaleY;
      for (const img of imgs) {
        if (img) ctx.drawImage(img, drawX, drawY, width, height);
      }
    } else {
      if (flipX) {
        ctx.translate(x + width, y);
        ctx.scale(-1, 1);
        for (const img of imgs) {
          if (img) ctx.drawImage(img, 0, 0, width, height);
        }
      } else {
        for (const img of imgs) {
          if (img) ctx.drawImage(img, x, y, width, height);
        }
      }
    }
    ctx.restore();
  }
}
