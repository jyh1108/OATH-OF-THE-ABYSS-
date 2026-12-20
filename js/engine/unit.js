/**
 * 대칭 전투 유닛 (플레이어 · 몬스터 · 라이벌 공용)
 */
export class Unit {
  constructor({ id, name, icon, maxHp, hp, pos, team, isShield = false, swift = 10, armorRating = 0, wardRating = 0 }) {
    this.id = id;
    this.name = name;
    this.icon = icon;
    this.maxHp = maxHp;
    this.hp = hp ?? maxHp;
    this.block = 0;
    this.pos = pos; // 0 ~ 4
    this.team = team;
    this.isShield = isShield;
    this.swift = swift;
    this.armorRating = armorRating;
    this.wardRating = wardRating;
    this.doubleNextAttack = false;
    this.nextAttackPctBonus = 0;
    this.bonusNextAttack = 0;
    this.heavyWindupDiscount = 0;
    this.heavyWindupBonus = 0;
    this.strength = 0;
    this.thorns = 0;
    this.weak = 0;
    this.nextTurnBlock = 0;
    this.nextTurnEnergy = 0;
    this.nextTurnDrawBonus = 0;
    this.stealth = 0;
    this.poison = 0;
    this.poisonCoat = 0;
    this.extraLowCostHits = 0;
    this.decoyCounter = 0;
    this.nextAttackPoisonBonus = 0;
    this.burn = 0;
    this.mark = 0;
    this.runeCharge = 0;
    this.aetherCounter = 0;
    this.nextRuneAttackBonus = 0;
    this.retainBlock = false;
    this.permDrawBonus = 0;
    this.permPoisonCoat = 0;
    this.smiteBuffTurns = 0;
    this.smiteBuffBonus = 0;
    this.divineProtection = 0;
    this.divineProtectionTurns = 0;
    this.permSanctuaryHeal = 0;
    this.permSanctuaryTorch = 0;
    this.siegeLoad = 0;
    this.nextRangedExtraHits = 0;
    this.hunterTrapCounter = 0;
    this.permHawkMark = 0;
    this.permRangedBonus = 0;
    this.bleed = 0;
    this.rage = 0;
    this.maxRage = 8;
    this.bloodCounter = 0;
    this.permSelfHarmBlock = 0;
    this.permSelfHarmNextAtk = 0;
    this.permChaliceDrain = 0;
    this.permRunePerTurn = 0;
  }

  gainBlock(amount) {
    this.block += Math.max(0, amount);
  }

  takeDamage(rawDamage, ignoreBlock = false, blockPenPct = 0) {
    if (ignoreBlock) {
      this.hp = Math.max(0, this.hp - rawDamage);
      return { blocked: 0, hpLoss: rawDamage, fullyBlocked: false };
    }
    const maxBlockable = blockPenPct > 0
      ? Math.max(0, Math.floor(rawDamage * (1 - Math.min(1, blockPenPct))))
      : rawDamage;
    const blocked = Math.min(this.block, maxBlockable);
    this.block -= blocked;
    const hpLoss = Math.max(0, rawDamage - blocked);
    this.hp = Math.max(0, this.hp - hpLoss);
    return { blocked, hpLoss, fullyBlocked: rawDamage > 0 && hpLoss === 0 };
  }

  heal(amount) {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + Math.max(0, amount));
    return this.hp - before;
  }

  isAlive() {
    return this.hp > 0;
  }
}
