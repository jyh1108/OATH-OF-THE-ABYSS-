/**
 * ModularCharacterRenderer v3.0 — Zero-build ES Module for real-time 2D paper-doll rendering.
 * Supports 6 classes x 2 genders (12 faces + 12 portraits), bare-headed or 4 headgear overlays,
 * 4 armor materials across all slots, 4 animated cape colors, and 16 weapon/shield poses (incl. morningstar).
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
  if (mainHand === 'morningstar') {
    if (offHand === 'kite_shield') return 'morningstar_kite';
    if (offHand === 'round_buckler') return 'morningstar_buckler';
    return 'morningstar_right';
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
   * @param {string} basePath Root folder containing parts/, portraits/, weapons/ (e.g. './assets/character/')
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

  getPortraitPath(characterClass = 'fighter', gender = 'male') {
    return `${this.basePath}portraits/${characterClass}_${gender}.png`;
  }

  getWeaponIconPath(weaponId) {
    return `${this.basePath}weapons/icons/${weaponId}.png`;
  }

  /**
   * Build ordered layer file paths for a given character + equipment loadout.
   * @param {Object} eq
   * @param {string} [eq.characterClass='fighter'] 'fighter'|'rogue'|'ranger'|'wizard'|'barbarian'|'cleric'
   * @param {string} [eq.gender='male']            'male'|'female'
   * @param {string} [eq.headgear]                 'none'|'cloth'|'leather'|'chainmail'|'plate' (also accepts legacy eq.head)
   * @param {string} [eq.armor='cloth']            'cloth'|'leather'|'chainmail'|'plate'
   * @param {string} [eq.pants='cloth']            'cloth'|'leather'|'chainmail'|'plate'
   * @param {string} [eq.boots='cloth']            'cloth'|'leather'|'chainmail'|'plate'
   * @param {string} [eq.hands='cloth']            'cloth'|'leather'|'chainmail'|'plate'
   * @param {string} [eq.cape='none']              'none'|'burgundy'|'green'|'blue'|'red'
   * @param {string} [eq.pose]                     Direct pose key override (optional)
   * @param {string} [eq.mainHand='none']          Main-hand weapon ID
   * @param {string} [eq.offHand='none']           Off-hand weapon/shield ID
   * @param {boolean} [flutter=true]               Animate cape flutter
   * @param {number} [timeMs=0]                    Animation timestamp (ms)
   */
  getLayerPaths(eq, flutter = true, timeMs = 0) {
    const cls = eq.characterClass || eq.classId || 'fighter';
    const gender = eq.gender || 'male';
    const headgear = eq.headgear !== undefined ? eq.headgear : (eq.head || 'none');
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

    const hasHelm = headgear && headgear !== 'none';
    paths.push(hasHelm
      ? `parts/faces_helm/${cls}_${gender}.png`
      : `parts/faces/${cls}_${gender}.png`);

    if (hasHelm) {
      paths.push(`parts/headgear/headgear_${headgear}.png`);
    }

    paths.push(`parts/poses/${pose}/${pose}_${handsMat}.png`);
    return paths;
  }

  /**
   * Draw the modular character onto any CanvasRenderingContext2D.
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
