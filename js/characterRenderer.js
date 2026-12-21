/**
 * ModularCharacterRenderer v5.0 — Zero-build ES Module for real-time 2D paper-doll rendering.
 * Supports 6 classes x 2 genders (12 faces + 12 portraits), bare-headed or 4 headgear overlays,
 * 4 armor materials across all slots, 6 animated cape colors (burgundy, green, blue, red, white, dark_gray), and 20 weapon/shield poses
 * (including morningstar, rapier, and crystal orb).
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
    if (offHand === 'kite_shield') return 'sword_kite';
    if (offHand === 'crystal_orb') return 'rapier_orb';
    return 'sword_buckler';
  }
  if (mainHand === 'morningstar') {
    if (offHand === 'kite_shield') return 'morningstar_kite';
    if (offHand === 'round_buckler' || offHand === 'buckler') return 'morningstar_buckler';
    return 'morningstar_right';
  }
  if (mainHand === 'rapier') {
    if (offHand === 'round_buckler' || offHand === 'buckler') return 'rapier_buckler';
    if (offHand === 'crystal_orb' || offHand === 'orb') return 'rapier_orb';
    return 'rapier_right';
  }
  if (mainHand === 'crystal_orb' || mainHand === 'orb') {
    return 'orb_right';
  }
  if (mainHand === 'dagger') {
    if (offHand === 'dagger') return 'dual_daggers';
    if (offHand === 'hand_crossbow') return 'hand_crossbow_dagger';
    if (offHand === 'crystal_orb' || offHand === 'orb') return 'rapier_orb';
    return 'dagger_right';
  }
  if (mainHand === 'hand_crossbow') {
    return offHand === 'dagger' ? 'hand_crossbow_dagger' : 'hand_crossbow_right';
  }
  if (offHand === 'crystal_orb' || offHand === 'orb') {
    return 'orb_right';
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
   * 정적 몸통 레이어(하의 · 신발 · 갑옷 · 얼굴 · 투구) 경로만 반환 (무기/손 포즈 분리용 · v1.08)
   */
  getStaticBodyLayerPaths(eq) {
    const cls = eq.characterClass || eq.classId || 'fighter';
    const gender = eq.gender || 'male';
    const headgear = eq.headgear !== undefined ? eq.headgear : (eq.head || 'none');
    const paths = [
      `parts/pants/pants_${eq.pants || 'cloth'}.png`,
      `parts/boots/boots_${eq.boots || 'cloth'}.png`,
      `parts/armor/armor_${eq.armor || 'cloth'}.png`,
    ];
    const hasHelm = headgear && headgear !== 'none';
    paths.push(hasHelm
      ? `parts/faces_helm/${cls}_${gender}.png`
      : `parts/faces/${cls}_${gender}.png`);
    if (hasHelm) {
      paths.push(`parts/headgear/headgear_${headgear}.png`);
    }
    return paths;
  }

  /**
   * 무기 · 손 포즈 단독 레이어 경로 반환 (실시간 무기 스윙 회전/궤적 연출용 · v1.08)
   */
  getWeaponPoseLayerPath(eq) {
    const pose = eq.pose || resolveWeaponPose(eq.mainHand, eq.offHand);
    const handsMat = eq.hands || eq.armor || 'plate';
    return `parts/poses/${pose}/${pose}_${handsMat}.png`;
  }

  /**
   * Build ordered layer file paths for a given character + equipment loadout.
   */
  getLayerPaths(eq, flutter = true, timeMs = 0) {
    const paths = [];
    if (eq.cape && eq.cape !== 'none') {
      if (flutter) {
        const frameIdx = Math.floor(timeMs / this.capeFrameMs) % this.capeFrames;
        paths.push(`parts/cape_anim/cape_${eq.cape}_f${frameIdx}.png`);
      } else {
        paths.push(`parts/cape/cape_${eq.cape}.png`);
      }
    }
    paths.push(...this.getStaticBodyLayerPaths(eq));
    paths.push(this.getWeaponPoseLayerPath(eq));
    return paths;
  }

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
