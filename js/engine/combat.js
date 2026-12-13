import { Unit } from "./unit.js";
import { DeckManager } from "./deck.js";

export class CombatSession {
  constructor({ run, enemyDef, data }) {
    this.run = run;
    this.data = data;
    this.enemyDef = enemyDef;
    this.turn = 1;
    this.maxEnergy = 3;
    this.energy = 3;
    this.movedThisTurn = false;
    this.logs = [];
    this.status = "ongoing"; // "ongoing" | "victory" | "defeat"

    this.player = new Unit({
      id: "player",
      name: "철갑 용병",
      icon: "🛡️",
      maxHp: run.maxHp,
      hp: run.hp,
      pos: 1,
      team: "player",
      isShield: run.hasShield
    });

    this.enemy = new Unit({
      id: enemyDef.id,
      name: enemyDef.name,
      icon: enemyDef.icon,
      maxHp: enemyDef.maxHp,
      pos: enemyDef.preferredRange >= 3 ? 4 : 3,
      team: "enemy"
    });

    this.deck = new DeckManager(run.deckIds, data.cardMap, run.burdenCards);
    this.skillCooldowns = Object.fromEntries(run.skills.map((sid) => [sid, 0]));
    this.enemyIntentIndex = 0;

    if (this.hasInscription("insc_stone_skin")) {
      this.player.gainBlock(10);
      this.addLog("석화 피부 각인 발동! 방어도 +10");
    }

    this.startPlayerTurn();
  }

  hasPerk(id) {
    return this.run.perks.includes(id);
  }

  hasInscription(id) {
    return this.run.inscriptions.includes(id);
  }

  distance() {
    return Math.abs(this.player.pos - this.enemy.pos);
  }

  addLog(msg) {
    this.logs.unshift(`[${this.turn}턴] ${msg}`);
    if (this.logs.length > 25) this.logs.pop();
  }

  getCurrentEnemyIntent() {
    const list = this.enemyDef.pattern;
    return list[this.enemyIntentIndex % list.length];
  }

  isIntentVisible() {
    return this.run.torch > 30 || this.hasPerk("perk_dark_eyes");
  }

  startPlayerTurn() {
    this.player.block = 0;
    this.player.doubleNextAttack = false;
    this.energy = this.maxEnergy;
    this.movedThisTurn = false;

    if (this.hasPerk("perk_torch_bearer") && this.run.torch >= 60) {
      this.player.gainBlock(3);
      this.addLog("꺼지지 않는 등불 발동! 방어도 +3");
    }

    const drawCount = 5 + (this.hasInscription("insc_swift_boots") ? 1 : 0);
    this.deck.draw(drawCount);
  }

  canPlayCard(card) {
    if (this.status !== "ongoing") return { ok: false, reason: "전투 종료" };
    if (card.cost > this.energy) return { ok: false, reason: "행동력 부족" };

    const dist = this.distance();
    if (card.minRange && dist < card.minRange) {
      return { ok: false, reason: `너무 가까움 (사거리 ${card.minRange}~${card.maxRange}칸)` };
    }
    if (card.maxRange && dist > card.maxRange) {
      return { ok: false, reason: `사거리 밖 (현재 ${dist}칸 / 필요 ${card.minRange}~${card.maxRange}칸)` };
    }
    return { ok: true };
  }

  moveUnit(unit, targetUnit, deltaTowardTarget) {
    const dir = targetUnit.pos >= unit.pos ? 1 : -1;
    const step = deltaTowardTarget > 0 ? dir : -dir;
    const steps = Math.abs(deltaTowardTarget);
    let moved = 0;

    for (let i = 0; i < steps; i++) {
      const next = unit.pos + step;
      if (next < 0 || next > 4 || next === targetUnit.pos) break;
      unit.pos = next;
      moved++;
    }
    return moved;
  }

  pushOrPullEnemy(amountAway) {
    const awayDir = this.enemy.pos >= this.player.pos ? 1 : -1;
    const step = amountAway > 0 ? awayDir : -awayDir;
    const next = this.enemy.pos + step;
    let wallHit = false;

    if (next < 0 || next > 4) {
      wallHit = true;
    } else if (next !== this.player.pos) {
      this.enemy.pos = next;
    }

    let extra = 0;
    if (wallHit) {
      extra += 5;
      this.addLog("벽 충돌! 적에게 추가 피해 5");
    }
    if (this.hasInscription("insc_wall_crusher")) {
      extra += 5;
      this.addLog("충격파 각인! 강제 이동 추가 피해 5");
    }
    if (extra > 0) {
      this.enemy.takeDamage(extra);
    }
  }

  calcPlayerDamage(baseDamage, isBackstab = false) {
    let dmg = baseDamage;
    if (!this.player.isShield && this.hasPerk("perk_dual_frenzy")) dmg += 2;
    if (this.hasPerk("perk_weapon_master") && (this.distance() >= 2 || isBackstab)) dmg += 3;
    if (this.hasPerk("perk_dark_eyes") && this.run.torch <= 30) dmg += 3;
    if (this.hasInscription("insc_blood_edge")) dmg += 2;
    if (this.player.doubleNextAttack) {
      dmg *= 2;
      this.player.doubleNextAttack = false;
      this.addLog("칼날 연마 효과 발동! 피해량 2배!");
    }
    return dmg;
  }

  playCard(uid) {
    const card = this.deck.hand.find((c) => c.uid === uid);
    if (!card) return false;
    const check = this.canPlayCard(card);
    if (!check.ok) {
      this.addLog(`사용 불가: ${check.reason}`);
      return false;
    }

    this.energy -= card.cost;
    let isBackstab = false;

    if (card.moveSelf) {
      const moved = this.moveUnit(this.player, this.enemy, card.moveSelf);
      if (moved > 0) this.onPlayerMoved();
    }

    if (card.flipBehind) {
      const dir = this.enemy.pos >= this.player.pos ? 1 : -1;
      const behind = this.enemy.pos + dir;
      if (behind >= 0 && behind <= 4) {
        this.player.pos = behind;
        isBackstab = true;
        this.onPlayerMoved();
        this.addLog("적의 등 뒤 칸으로 배후 침투!");
      } else {
        this.addLog("적 등 뒤에 공간이 없어 정면 타격!");
      }
    }

    if (card.block) {
      this.player.gainBlock(card.block);
    }

    if (card.damage) {
      const finalDmg = this.calcPlayerDamage(card.damage, isBackstab);
      const res = this.enemy.takeDamage(finalDmg);
      this.addLog(`${card.name} → ${finalDmg} 피해 (체력 -${res.hpLoss})`);
    } else if (card.type === "curse") {
      this.addLog("무거운 짐을 털어내어 소멸시켰습니다.");
    } else {
      this.addLog(`${card.name} 사용!`);
    }

    if (card.knockback && this.enemy.isAlive()) this.pushOrPullEnemy(card.knockback);
    if (card.pull && this.enemy.isAlive()) this.pushOrPullEnemy(-card.pull);
    if (card.energy) this.energy += card.energy;
    if (card.draw) this.deck.draw(card.draw);

    this.deck.discardFromHand(uid, Boolean(card.exhaust));
    this.checkOutcome();
    return true;
  }

  onPlayerMoved() {
    if (!this.movedThisTurn && !this.player.isShield && this.hasPerk("perk_dual_frenzy")) {
      this.deck.draw(1);
      this.addLog("쌍수 광기 발동! 첫 이동 보너스 카드 1장 드로우");
    }
    this.movedThisTurn = true;
  }

  useSkill(skillId) {
    if (this.status !== "ongoing") return false;
    if ((this.skillCooldowns[skillId] || 0) > 0) return false;
    const def = this.data.skillMap[skillId];
    if (!def) return false;

    if (skillId === "skill_second_wind") {
      const healed = this.player.heal(10);
      this.player.gainBlock(4);
      this.addLog(`출정 스킬 [불굴의 숨결]: 체력 +${healed}, 방어도 +4`);
    } else if (skillId === "skill_tactical_charge") {
      const moved = this.moveUnit(this.player, this.enemy, 1);
      this.player.gainBlock(6);
      if (moved > 0) this.onPlayerMoved();
      this.addLog("출정 스킬 [전술 돌진]: 1칸 전진 + 방어도 6");
    } else if (skillId === "skill_hone_blade") {
      this.player.doubleNextAttack = true;
      this.addLog("출정 스킬 [칼날 연마]: 다음 공격 피해 2배!");
    }

    this.skillCooldowns[skillId] = def.cooldown;
    return true;
  }

  endPlayerTurn() {
    if (this.status !== "ongoing") return;
    this.deck.discardHand();
    this.executeEnemyTurn();
    this.checkOutcome();
    if (this.status !== "ongoing") return;

    this.turn += 1;
    Object.keys(this.skillCooldowns).forEach((k) => {
      if (this.skillCooldowns[k] > 0) this.skillCooldowns[k] -= 1;
    });
    this.startPlayerTurn();
  }

  executeEnemyTurn() {
    this.enemy.block = 0;
    const intent = this.getCurrentEnemyIntent();
    this.enemyIntentIndex += 1;

    if (intent.moveTowards) {
      this.moveUnit(this.enemy, this.player, intent.moveTowards);
    }

    // 사거리가 안 맞으면 적도 스스로 거리 조절
    const dist = this.distance();
    if (dist > intent.maxRange) {
      this.moveUnit(this.enemy, this.player, 1);
    } else if (dist < intent.minRange) {
      this.moveUnit(this.enemy, this.player, -1);
    }

    if (intent.block) {
      this.enemy.gainBlock(intent.block);
    }

    const newDist = this.distance();
    if (newDist >= intent.minRange && newDist <= intent.maxRange) {
      const res = this.player.takeDamage(intent.damage);
      this.addLog(`${this.enemy.name}의 [${intent.name}]! ${intent.damage} 피해 (막음 ${res.blocked}, 피해 ${res.hpLoss})`);

      if (res.fullyBlocked && this.hasPerk("perk_iron_counter")) {
        this.enemy.takeDamage(6);
        this.addLog("철벽 반격 발동! 적에게 6 반격 피해!");
      }

      if (intent.knockback && this.player.isAlive()) {
        this.moveUnit(this.player, this.enemy, -intent.knockback);
      }
    } else {
      this.addLog(`${this.enemy.name}이(가) 거리를 조절했으나 사거리가 닿지 않았습니다!`);
    }

    if (intent.moveAway && this.enemy.isAlive()) {
      this.moveUnit(this.enemy, this.player, -intent.moveAway);
    }
  }

  checkOutcome() {
    this.run.hp = this.player.hp;
    if (!this.enemy.isAlive()) {
      this.status = "victory";
      if (this.hasInscription("insc_vampire_fang")) {
        this.run.hp = Math.min(this.run.maxHp, this.run.hp + 8);
      }
      if (this.hasInscription("insc_ember_heart")) {
        this.run.torch = Math.min(100, this.run.torch + 15);
      }
    } else if (!this.player.isAlive()) {
      this.status = "defeat";
    }
  }
}
