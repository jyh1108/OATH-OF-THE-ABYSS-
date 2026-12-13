/**
 * 대칭 전투 유닛 구조 (플레이어 · 몬스터 · AI 라이벌 공용)
 * 추후 PvP/고스트 매칭 확장을 위해 동일한 필드를 사용합니다.
 */
export class Unit {
  constructor({ id, name, icon, maxHp, hp, pos, team, isShield = false }) {
    this.id = id;
    this.name = name;
    this.icon = icon;
    this.maxHp = maxHp;
    this.hp = hp ?? maxHp;
    this.block = 0;
    this.pos = pos; // 0 ~ 4 (5칸 횡스크롤)
    this.team = team; // "player" | "enemy"
    this.isShield = isShield;
    this.doubleNextAttack = false;
  }

  gainBlock(amount) {
    this.block += Math.max(0, amount);
  }

  takeDamage(rawDamage) {
    const blocked = Math.min(this.block, rawDamage);
    this.block -= blocked;
    const hpLoss = Math.max(0, rawDamage - blocked);
    this.hp = Math.max(0, this.hp - hpLoss);
    return {
      blocked,
      hpLoss,
      fullyBlocked: rawDamage > 0 && hpLoss === 0
    };
  }

  heal(amount) {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return this.hp - before;
  }

  isAlive() {
    return this.hp > 0;
  }
}
