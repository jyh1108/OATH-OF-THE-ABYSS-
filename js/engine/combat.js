import { Unit } from "./unit.js";
import { applyDamageReduction, calcReductionPct } from "./equipmentStats.js";
import { DeckManager } from "./deck.js";

export class CombatSession {
  constructor({ run, enemyDef, data }) {
    this.run = run;
    this.data = data;
    this.enemyDef = enemyDef;
    this.hideout = run.hideoutBonuses || {};
    this.equipStats = run.equipStats || {};
    this.modeDef = run.modeDef || { enemyHpMult: 1, enemyDmgMult: 1, goldMult: 1 };
    this.turn = 1;
    this.maxEnergy = 3;
    this.energy = 3;
    this.movedThisTurn = false;
    this.canSmokeEscape = false;
    this.logs = [];
    this.lastFx = null;
    this.fxSeq = 0;
    this.status = "ongoing"; // "ongoing" | "victory" | "defeat" | "escaped"

    const cls = data.classMap[run.classId] || data.classes[0];
    this.player = new Unit({
      id: "player",
      name: run.characterName || cls.name,
      icon: cls.icon,
      maxHp: run.maxHp,
      hp: run.hp,
      pos: 1,
      team: "player",
      isShield: run.hasShield,
      swift: this.equipStats.swift ?? 10,
      armorRating: this.equipStats.armorRating ?? 0,
      wardRating: this.equipStats.wardRating ?? 0
    });

    this.enemy = new Unit({
      id: enemyDef.id,
      name: enemyDef.name,
      icon: enemyDef.icon,
      maxHp: Math.round(enemyDef.maxHp * (this.modeDef.enemyHpMult || 1)),
      pos: enemyDef.preferredRange >= 3 ? 4 : 3,
      team: "enemy",
      swift: (enemyDef.swift ?? 10) + (this.modeDef.enemySwiftAdd || 0),
      armorRating: (enemyDef.armorRating ?? 0) + (this.modeDef.enemyArmorAdd || 0),
      wardRating: (enemyDef.wardRating ?? 0) + (this.modeDef.enemyWardAdd || 0)
    });

    this.deck = new DeckManager(run.deckIds, data.cardMap, run.burdenCards);
    this.skillCooldowns = Object.fromEntries(run.skills.map((sid) => [sid, 0]));
    this.enemyIntentIndex = 0;

    // 전투 시작 퍽 & 각인 발동
    if (this.hasPerk("perk_arcane_resonance")) {
      this.player.runeCharge += 2;
      this.addLog("비전 공명 발동! 룬 충전 +2");
    }
    if (this.hasInscription("insc_stone_skin")) {
      this.player.gainBlock(10);
      this.addLog("석화 피부 각인 발동! 방어도 +10");
    }
    if (this.hasInscription("insc_toxic_mist")) {
      this.enemy.poison += 3;
      this.addLog("맹독 안개 각인 발동! 적 중독 +3");
    }
    if (this.hasInscription("insc_phantom_step")) {
      this.player.stealth += 1;
      this.addLog("환영 걸음 각인 발동! 은신 1회 획득");
    }
    if (this.hasInscription("insc_cinder_brand")) {
      this.enemy.burn += 4;
      this.addLog("잿불 낙인 각인 발동! 적 화상 +4");
    }
    if (this.hasInscription("insc_predator_eye")) {
      this.enemy.mark += 2;
      this.addLog("포식자의 시선 각인 발동! 적 표식 +2");
    }

    // 신속(행동 속도) 비교 선공 판정
    if (this.enemy.swift > this.player.swift) {
      this.firstMover = "enemy";
      this.addLog(`⚠️ 적의 신속 우세 (적 ⚡${this.enemy.swift} > 내 ⚡${this.player.swift}) — 적이 먼저 선공합니다!`);
      this.executeEnemyTurn();
      this.checkOutcome();
      if (this.status === "ongoing") {
        this.startPlayerTurn();
      }
    } else {
      this.firstMover = "player";
      this.addLog(`⚡ 신속 우세 (내 ⚡${this.player.swift} vs 적 ⚡${this.enemy.swift}) — 선공을 잡았습니다!`);
      this.startPlayerTurn();
    }
  }

  hasPerk(id) { return this.run.perks.includes(id); }
  hasInscription(id) { return this.run.inscriptions.includes(id); }
  distance() { return Math.abs(this.player.pos - this.enemy.pos); }

  addLog(msg) {
    this.logs.unshift(`[${this.turn}턴] ${msg}`);
    if (this.logs.length > 25) this.logs.pop();
  }

  getCurrentEnemyIntent() {
    const list = this.enemyDef.pattern;
    const base = list[this.enemyIntentIndex % list.length];
    const dmgMult = this.modeDef.enemyDmgMult || 1;
    if (dmgMult === 1) return base;
    return {
      ...base,
      damage: Math.round((base.damage || 0) * dmgMult),
      block: base.block ? Math.round(base.block * dmgMult) : base.block
    };
  }

  isIntentVisible() {
    return this.run.torch > 30 || this.hasPerk("perk_dark_eyes");
  }

  applyBurnToEnemy(baseAmount) {
    if (!baseAmount || !this.enemy.isAlive()) return;
    const total = baseAmount + (this.hasPerk("perk_sanctified_ash") ? 1 : 0);
    this.enemy.burn += total;
    this.addLog(`화상 +${total} 부여! (현재 화상 ${this.enemy.burn})`);
  }

  applySelfHpCost(amount) {
    if (!amount || amount <= 0) return;
    const before = this.player.hp;
    this.player.hp = Math.max(1, this.player.hp - amount);
    const lost = before - this.player.hp;
    if (lost > 0) this.addLog(`선혈 대가: 체력 -${lost}`);
    if (this.hasPerk("perk_blood_tithe")) {
      this.player.gainBlock(4);
      this.addLog("선혈의 십일조 발동! 방어도 +4");
    }
    if (this.hasInscription("insc_crimson_heart")) {
      this.player.bonusNextAttack += 4;
      this.addLog("선혈 심장 각인 발동! 다음 공격 피해 +4");
    }
  }

  startPlayerTurn() {
    this.player.block = 0;
    this.player.doubleNextAttack = false;
    this.player.bonusNextAttack = 0;
    this.player.poisonCoat = 0;
    this.canSmokeEscape = false;
    this.energy = this.maxEnergy;
    this.movedThisTurn = false;

    if (this.player.nextTurnBlock > 0) {
      this.player.gainBlock(this.player.nextTurnBlock);
      this.addLog(`예약 방어 발동! 방어도 +${this.player.nextTurnBlock}`);
      this.player.nextTurnBlock = 0;
    }
    if (this.player.nextTurnEnergy > 0) {
      this.energy += this.player.nextTurnEnergy;
      this.addLog(`예약 행동력 발동! 행동력 +${this.player.nextTurnEnergy}`);
      this.player.nextTurnEnergy = 0;
    }

    if (this.turn === 1 && this.hideout.startCombatBlock > 0) {
      this.player.gainBlock(this.hideout.startCombatBlock);
      this.addLog(`암흑 대장간 보강 발동! 방어도 +${this.hideout.startCombatBlock}`);
    }

    if (this.turn === 1 && this.hideout.firstTurnBonusEnergy > 0) {
      this.energy += this.hideout.firstTurnBonusEnergy;
      this.addLog(`서약의 제단 축복! 1턴 행동력 +${this.hideout.firstTurnBonusEnergy}`);
    }
    if (this.hasPerk("perk_torch_bearer") && this.run.torch >= 60) {
      this.player.gainBlock(3);
      this.addLog("꺼지지 않는 등불 발동! 방어도 +3");
    }
    if (this.hasInscription("insc_rune_well")) {
      this.player.runeCharge += 1;
      this.addLog("비전 샘 각인 발동! 룬 충전 +1");
    }

    let drawCount = 5 + (this.hasInscription("insc_swift_boots") ? 1 : 0);
    if (this.turn === 1 && this.hideout.firstTurnBonusDraw > 0) {
      drawCount += this.hideout.firstTurnBonusDraw;
    }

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

  getCardPreview(card) {
    const rangeTiles = [];
    let moveTile = null;
    const p = this.player.pos;
    const e = this.enemy.pos;
    const dir = e >= p ? 1 : -1;

    if (card.moveSelf) {
      const step = card.moveSelf > 0 ? dir : -dir;
      let cur = p;
      for (let i = 0; i < Math.abs(card.moveSelf); i++) {
        const cand = cur + step;
        if (cand < 0 || cand > 4 || cand === e) break;
        cur = cand;
      }
      if (cur !== p) moveTile = cur;
    }
    if (card.flipBehind) {
      const behind = e + dir;
      if (behind >= 0 && behind <= 4) moveTile = behind;
    }
    if (card.minRange && card.maxRange) {
      for (let t = 0; t <= 4; t++) {
        const d = Math.abs(t - p);
        if (d >= card.minRange && d <= card.maxRange) rangeTiles.push(t);
      }
    }
    return { rangeTiles, moveTile, enemyHit: rangeTiles.includes(e) };
  }

  moveUnit(unit, targetUnit, deltaTowardTarget) {
    const dir = targetUnit.pos >= unit.pos ? 1 : -1;
    const step = deltaTowardTarget > 0 ? dir : -dir;
    let moved = 0;
    for (let i = 0; i < Math.abs(deltaTowardTarget); i++) {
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
    const steps = Math.abs(amountAway);
    let wallHit = false;

    for (let i = 0; i < steps; i++) {
      const next = this.enemy.pos + step;
      if (next < 0 || next > 4) {
        wallHit = true;
        break;
      }
      if (next === this.player.pos) break;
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
    if (extra > 0) this.enemy.takeDamage(extra);
  }

  calcPlayerDamage(card, isBackstab = false, hitIdx = 0) {
    let dmg = card.damage || 0;
    const wasStealth = this.player.stealth > 0;
    const wasMarked = this.enemy.mark > 0;

    if (this.player.strength > 0) dmg += this.player.strength;
    if (hitIdx === 0 && card.blockDamage && this.player.block > 0) {
      dmg += this.player.block;
    }
    if (hitIdx === 0 && card.burnDamageBonus && this.enemy.burn > 0) {
      dmg += this.enemy.burn;
      this.addLog(`화상 심판! 추가 피해 +${this.enemy.burn}`);
    }
    if (hitIdx === 0 && card.consumeRunes && this.player.runeCharge > 0) {
      const spent = this.player.runeCharge;
      dmg += spent * card.consumeRunes;
      this.player.runeCharge = 0;
      this.addLog(`룬 ${spent} 소모! 추가 피해 +${spent * card.consumeRunes}`);
      if (this.hasPerk("perk_arcane_resonance")) {
        this.player.gainBlock(3);
        this.addLog("비전 공명 발동! 방어도 +3");
      }
    }
    if (this.player.bonusNextAttack > 0) {
      dmg += this.player.bonusNextAttack;
      this.player.bonusNextAttack = 0;
    }
    if (this.hideout.bonusAttackDamage > 0) dmg += this.hideout.bonusAttackDamage;
    const isMagicCard = card.damageKind === "magic" || card.type === "skill";
    if (isMagicCard) {
      if ((this.equipStats.skillBonus || 0) > 0) dmg += this.equipStats.skillBonus;
    } else {
      if ((this.equipStats.attackBonus || 0) > 0) dmg += this.equipStats.attackBonus;
    }
    if (wasStealth && card.stealthBonus) dmg += card.stealthBonus;
    if (wasMarked && card.markBonus) dmg += card.markBonus;
    if (!this.player.isShield && this.hasPerk("perk_dual_frenzy")) dmg += 2;
    if (this.hasPerk("perk_weapon_master") && (this.distance() >= 2 || isBackstab)) dmg += 3;
    if (this.hasPerk("perk_backstab_ambush") && (isBackstab || wasStealth)) dmg += 4;
    if (this.hasPerk("perk_dark_eyes") && this.run.torch <= 30) dmg += 3;
    if (this.hasPerk("perk_deadeye_range") && this.distance() >= 3) dmg += 4;
    if (this.hasPerk("perk_blood_tithe") && this.player.hp / this.player.maxHp <= 0.6) dmg += 4;
    if (this.hasInscription("insc_blood_edge")) dmg += 2;

    if (wasStealth) {
      dmg = Math.round(dmg * 1.5);
      this.player.stealth -= 1;
      this.addLog("은신 기습 발동! 피해량 1.5배!");
    }
    if (wasMarked) {
      dmg = Math.round(dmg * 1.5);
      this.enemy.mark = Math.max(0, this.enemy.mark - 1);
      this.addLog("표식 급소 명중! 피해량 1.5배!");
      if (this.hasPerk("perk_deadeye_range")) {
        this.deck.draw(1);
        this.addLog("매의 눈 발동! 표식 명중 드로우 +1");
      }
    }
    if (this.player.doubleNextAttack) {
      dmg *= 2;
      this.player.doubleNextAttack = false;
      this.addLog("칼날 연마 발동! 피해량 2배!");
    }
    return { dmg, wasStealth };
  }

  recordFx(payload) {
    this.fxSeq += 1;
    this.lastFx = { seq: this.fxSeq, ...payload };
  }

  playCard(uid) {
    const card = this.deck.hand.find((c) => c.uid === uid);
    if (!card) return false;
    const check = this.canPlayCard(card);
    if (!check.ok) {
      this.addLog(`사용 불가: ${check.reason}`);
      return false;
    }

    const snapEnemyHp = this.enemy.hp;
    const snapEnemyBlock = this.enemy.block;
    const snapPlayerHp = this.player.hp;
    const snapPlayerBlock = this.player.block;
    this.energy -= card.cost;
    let isBackstab = false;

    if (card.hpCost) {
      this.applySelfHpCost(card.hpCost);
    }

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
        this.addLog("적 등 뒤 벽에 막혀 정면 타격!");
      }
    }

    if (card.block) this.player.gainBlock(card.block);
    if (card.nextTurnBlock) {
      this.player.nextTurnBlock += card.nextTurnBlock;
      this.addLog(`다음 턴 방어도 +${card.nextTurnBlock} 예약`);
    }
    if (card.nextTurnEnergy) {
      this.player.nextTurnEnergy += card.nextTurnEnergy;
      this.addLog(`다음 턴 행동력 +${card.nextTurnEnergy} 예약`);
    }
    if (card.strength) {
      this.player.strength += card.strength;
      this.addLog(`힘 +${card.strength} 획득! (현재 힘 ${this.player.strength})`);
    }
    if (card.thorns) {
      this.player.thorns += card.thorns;
      this.addLog(`가시 반격 +${card.thorns} 획득! (현재 가시 ${this.player.thorns})`);
    }
    if (card.stealthGain) {
      this.player.stealth += card.stealthGain;
      this.addLog(`은신 +${card.stealthGain} 획득!`);
    }
    if (card.heal) {
      const healed = this.player.heal(card.heal);
      if (healed > 0) this.addLog(`체력 +${healed} 회복`);
    }
    if (card.torchGain) {
      this.run.torch = Math.min(100, this.run.torch + card.torchGain);
      this.addLog(`성화의 불빛! 횃불 +${card.torchGain}%`);
    }
    if (card.runeGain) {
      this.player.runeCharge += card.runeGain;
      this.addLog(`룬 충전 +${card.runeGain} (현재 ${this.player.runeCharge})`);
    }
    if (card.mark && this.enemy.isAlive()) {
      this.enemy.mark += card.mark;
      this.addLog(`적에게 표식 +${card.mark} 부여!`);
    }
    if (card.weak && this.enemy.isAlive()) {
      this.enemy.weak += card.weak;
      this.addLog(`적 약화 +${card.weak}턴 (공격력 -25%)!`);
    }

    if (card.damage) {
      const hits = Math.max(1, card.hits || 1);
      const isMagicDmg = card.damageKind === "magic" || card.type === "skill";
      const enemyResistRating = isMagicDmg ? this.enemy.wardRating : this.enemy.armorRating;
      for (let h = 0; h < hits && this.enemy.isAlive(); h++) {
        const { dmg, wasStealth } = this.calcPlayerDamage(card, isBackstab, h);
        const mit = applyDamageReduction(dmg, enemyResistRating);
        const res = this.enemy.takeDamage(mit.finalDamage);
        const hitLabel = hits > 1 ? ` (${h + 1}/${hits}타)` : "";
        const mitTag = mit.reducedPct > 0 ? ` [${isMagicDmg ? "항마" : "갑주"} -${mit.reducedPct}%]` : "";
        this.addLog(`${card.name}${hitLabel} → ${mit.finalDamage} 피해${mitTag} (체력 -${res.hpLoss})`);

        if (card.lifesteal && res.hpLoss > 0) {
          const drain = Math.max(1, Math.round(res.hpLoss * card.lifesteal));
          const healed = this.player.heal(drain);
          if (healed > 0) this.addLog(`흡혈! 체력 +${healed} 회복`);
        }

        let addPoison = (card.poison || 0) + this.player.poisonCoat;
        if (this.hasPerk("perk_backstab_ambush") && (isBackstab || wasStealth)) addPoison += 1;
        if (addPoison > 0 && this.enemy.isAlive()) {
          this.enemy.poison += addPoison;
          this.addLog(`중독 +${addPoison} 부여! (현재 중독 ${this.enemy.poison})`);
        }

        if (card.burn && this.enemy.isAlive()) {
          this.applyBurnToEnemy(card.burn);
        }
      }
    } else if (card.type === "curse") {
      this.addLog("무거운 짐을 털어내어 소멸시켰습니다.");
    } else {
      if (card.poison && this.enemy.isAlive()) {
        this.enemy.poison += card.poison;
        this.addLog(`중독 +${card.poison} 부여! (현재 중독 ${this.enemy.poison})`);
      }
      if (card.burn && this.enemy.isAlive()) {
        this.applyBurnToEnemy(card.burn);
      }
      this.addLog(`${card.name} 사용!`);
    }

    if (card.doublePoison && this.enemy.isAlive()) {
      if (this.enemy.poison > 0) {
        this.enemy.poison *= 2;
        this.addLog(`맹독 촉매 발동! 적 중독 2배 → ${this.enemy.poison}!`);
      } else {
        this.addLog("적에게 중독이 없어 촉매 효과가 발동하지 않았습니다.");
      }
    }
    if (card.doubleBurn && this.enemy.isAlive()) {
      if (this.enemy.burn > 0) {
        this.enemy.burn *= 2;
        this.addLog(`태양 성화 증폭! 적 화상 2배 → ${this.enemy.burn}!`);
      }
    }

    if (card.knockback && this.enemy.isAlive()) this.pushOrPullEnemy(card.knockback);
    if (card.pull && this.enemy.isAlive()) this.pushOrPullEnemy(-card.pull);
    if (card.energy) this.energy += card.energy;
    if (card.draw) this.deck.draw(card.draw);

    const enemyHpDelta = Math.max(0, snapEnemyHp - this.enemy.hp);
    const enemyBlkUsed = Math.max(0, snapEnemyBlock - this.enemy.block);
    const playerHealDelta = Math.max(0, this.player.hp - snapPlayerHp);
    const playerBlkGain = Math.max(0, this.player.block - snapPlayerBlock);
    this.recordFx({
      actor: "player",
      playerLunge: Boolean(card.damage),
      enemyHit: enemyHpDelta > 0 || enemyBlkUsed > 0,
      enemyPopup: enemyHpDelta > 0 ? `-${enemyHpDelta}` : enemyBlkUsed > 0 ? `🛡️-${enemyBlkUsed}` : "",
      playerPopup: playerHealDelta > 0 ? `+${playerHealDelta}` : playerBlkGain > 0 ? `🛡️+${playerBlkGain}` : "",
      playerPopupKind: playerHealDelta > 0 ? "heal" : "block"
    });
    this.deck.discardFromHand(uid, Boolean(card.exhaust));
    this.checkOutcome();
    return true;
  }

  onPlayerMoved() {
    if (!this.movedThisTurn && !this.player.isShield && this.hasPerk("perk_dual_frenzy")) {
      this.deck.draw(1);
      this.addLog("쌍수 광기 발동! 첫 이동 드로우 +1");
    }
    this.movedThisTurn = true;
  }

  useSkill(skillId) {
    if (this.status !== "ongoing") return false;
    if ((this.skillCooldowns[skillId] || 0) > 0) return false;
    const def = this.data.skillMap[skillId];
    if (!def) return false;
    const snapEnemyHp = this.enemy.hp;
    const snapPlayerHp = this.player.hp;
    const snapPlayerBlock = this.player.block;

    if (skillId === "skill_second_wind") {
      const healed = this.player.heal(10);
      this.player.gainBlock(4);
      this.addLog(`[불굴의 숨결] 체력 +${healed}, 방어도 +4`);
    } else if (skillId === "skill_tactical_charge") {
      const moved = this.moveUnit(this.player, this.enemy, 1);
      this.player.gainBlock(6);
      if (moved > 0) this.onPlayerMoved();
      this.addLog("[전술 돌진] 1칸 전진 + 방어도 6");
    } else if (skillId === "skill_hone_blade") {
      this.player.doubleNextAttack = true;
      this.addLog("[칼날 연마] 다음 공격 피해 2배!");
    } else if (skillId === "skill_shadow_veil") {
      this.run.torch = Math.max(0, this.run.torch - 8);
      this.player.stealth += 1;
      this.addLog("[그림자 장막] 횃불 -8%, 은신 1회 획득!");
    } else if (skillId === "skill_smoke_bomb") {
      const moved = this.moveUnit(this.player, this.enemy, -1);
      this.player.gainBlock(6);
      this.canSmokeEscape = true;
      if (moved > 0) this.onPlayerMoved();
      this.addLog("[연막 탄환] 1칸 후퇴 + 방어도 6! (연막 도주 활성화)");
    } else if (skillId === "skill_coat_poison") {
      this.player.poisonCoat += 2;
      this.addLog("[독 바르기] 이번 턴 모든 공격에 중독 +2 추가!");
    } else if (skillId === "skill_sanctuary_vow") {
      this.player.gainBlock(9);
      const healed = this.player.heal(5);
      this.addLog(`[성역 선포] 방어도 +9, 체력 +${healed}`);
    } else if (skillId === "skill_cinder_judgment") {
      this.applyBurnToEnemy(3);
      this.run.torch = Math.min(100, this.run.torch + 6);
      this.addLog("[잿빛 심판] 횃불 +6% 복원!");
    } else if (skillId === "skill_purifying_flame") {
      const rawBurst = Math.max(4, this.enemy.burn * 2) + (this.equipStats.skillBonus || 0);
      const mit = applyDamageReduction(rawBurst, this.enemy.wardRating);
      this.enemy.takeDamage(mit.finalDamage, true);
      this.player.gainBlock(4);
      this.addLog(`[정화의 불꽃] 방어 무시 화염 피해 ${mit.finalDamage} (항마 -${mit.reducedPct}%), 방어도 +4!`);
    } else if (skillId === "skill_rune_surge") {
      this.player.runeCharge += 3;
      this.deck.draw(1);
      this.addLog(`[룬 과부하] 룬 충전 +3 (현재 ${this.player.runeCharge}), 드로우 +1`);
    } else if (skillId === "skill_blink_shift") {
      const moved = this.moveUnit(this.player, this.enemy, -2);
      this.player.gainBlock(5);
      if (moved > 0) this.onPlayerMoved();
      this.addLog(`[공간 도약] 뒤로 ${moved}칸 이동 + 방어도 5`);
    } else if (skillId === "skill_arcane_detonate") {
      const stacks = this.player.runeCharge;
      const rawBurst = (stacks > 0 ? stacks * 4 : 4) + (this.equipStats.skillBonus || 0);
      const mit = applyDamageReduction(rawBurst, this.enemy.wardRating);
      this.player.runeCharge = 0;
      this.enemy.takeDamage(mit.finalDamage, true);
      this.addLog(`[비전 폭파] 룬 ${stacks} 폭발! 피해 ${mit.finalDamage} (항마 -${mit.reducedPct}%)`);
      if (stacks > 0 && this.hasPerk("perk_arcane_resonance")) {
        this.player.gainBlock(3);
        this.addLog("비전 공명 발동! 방어도 +3");
      }
    } else if (skillId === "skill_hunters_mark") {
      this.enemy.mark += 2;
      this.deck.draw(1);
      this.addLog("[사냥감 표식] 적에게 표식 2회 + 드로우 +1");
    } else if (skillId === "skill_tactical_vault") {
      const moved = this.moveUnit(this.player, this.enemy, -1);
      if (moved > 0) this.onPlayerMoved();
      const mit = applyDamageReduction(5 + (this.equipStats.skillBonus || 0), this.enemy.wardRating);
      const res = this.enemy.takeDamage(mit.finalDamage);
      this.addLog(`[도약 사격] 후퇴 + ${mit.finalDamage} 피해 (체력 -${res.hpLoss})`);
    } else if (skillId === "skill_volley_prep") {
      this.energy += 1;
      this.player.bonusNextAttack += 5;
      this.addLog("[속사 장전] 행동력 +1, 다음 공격 피해 +5!");
    } else if (skillId === "skill_blood_pact") {
      this.applySelfHpCost(5);
      this.energy += 1;
      this.deck.draw(2);
      this.addLog("[피의 계약] 행동력 +1, 카드 2장 드로우!");
    } else if (skillId === "skill_crimson_siphon") {
      const mit = applyDamageReduction(6 + (this.equipStats.skillBonus || 0), this.enemy.wardRating);
      const res = this.enemy.takeDamage(mit.finalDamage);
      const healed = this.player.heal(mit.finalDamage);
      this.addLog(`[선혈 흡수] ${mit.finalDamage} 피해 (체력 -${res.hpLoss}), 체력 +${healed} 회복`);
    } else if (skillId === "skill_hemorrhage_burst") {
      const missing = Math.max(0, this.player.maxHp - this.player.hp);
      const rawDmg = Math.min(22, Math.max(6, Math.round(missing * 0.3))) + (this.equipStats.skillBonus || 0);
      const mit = applyDamageReduction(rawDmg, this.enemy.wardRating);
      const res = this.enemy.takeDamage(mit.finalDamage);
      this.addLog(`[고통의 폭발] 잃은 체력 비례 ${mit.finalDamage} 피해 (항마 -${mit.reducedPct}%, 체력 -${res.hpLoss})!`);
    }

    const enemyHpDelta = Math.max(0, snapEnemyHp - this.enemy.hp);
    const playerHealDelta = Math.max(0, this.player.hp - snapPlayerHp);
    const playerBlkGain = Math.max(0, this.player.block - snapPlayerBlock);
    this.recordFx({
      actor: "player",
      playerLunge: enemyHpDelta > 0,
      enemyHit: enemyHpDelta > 0,
      enemyPopup: enemyHpDelta > 0 ? `-${enemyHpDelta}` : "",
      playerPopup: playerHealDelta > 0 ? `+${playerHealDelta}` : playerBlkGain > 0 ? `🛡️+${playerBlkGain}` : "",
      playerPopupKind: playerHealDelta > 0 ? "heal" : "block"
    });
    this.skillCooldowns[skillId] = def.cooldown;
    this.checkOutcome();
    return true;
  }

  triggerSmokeEscape() {
    if (!this.canSmokeEscape || this.status !== "ongoing") return false;
    this.run.hp = this.player.hp;
    this.status = "escaped";
    return true;
  }

  endPlayerTurn() {
    if (this.status !== "ongoing") return;
    if (this.hasPerk("perk_sanctified_ash") && this.enemy.burn > 0) {
      this.player.gainBlock(3);
      this.addLog("정화된 잿불 발동! 화상 적 대응 방어도 +3");
    }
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
    const snapPlayerHp = this.player.hp;
    const snapPlayerBlock = this.player.block;
    const snapEnemyHp = this.enemy.hp;
    this.enemy.block = 0;

    if (this.enemy.poison > 0) {
      const pDmg = this.enemy.poison;
      this.enemy.takeDamage(pDmg, true);
      this.enemy.poison = Math.max(0, this.enemy.poison - 1);
      this.addLog(`중독 발동! ${this.enemy.name}에게 방어 무시 피해 ${pDmg}`);
      if (!this.enemy.isAlive()) return;
    }

    if (this.enemy.burn > 0) {
      const bDmg = this.enemy.burn;
      this.enemy.takeDamage(bDmg, true);
      this.enemy.burn = Math.max(0, this.enemy.burn - 1);
      this.addLog(`화상 발동! ${this.enemy.name}에게 방어 무시 화염 피해 ${bDmg}`);
      if (!this.enemy.isAlive()) return;
    }

    const intent = this.getCurrentEnemyIntent();
    this.enemyIntentIndex += 1;

    if (intent.moveTowards) this.moveUnit(this.enemy, this.player, intent.moveTowards);

    const dist = this.distance();
    if (dist > intent.maxRange) this.moveUnit(this.enemy, this.player, 1);
    else if (dist < intent.minRange) this.moveUnit(this.enemy, this.player, -1);

    if (intent.block) this.enemy.gainBlock(intent.block);

    const newDist = this.distance();
    if (newDist >= intent.minRange && newDist <= intent.maxRange) {
      if (this.player.stealth > 0) {
        this.player.stealth -= 1;
        this.addLog(`은신 회피! ${this.enemy.name}의 [${intent.name}]을(를) 완전히 흘려냈습니다!`);
      } else {
        const rawEnemyDmg =
          this.enemy.weak > 0
            ? Math.max(1, Math.floor(intent.damage * 0.75))
            : intent.damage;
        const isMagicIntent = intent.damageKind === "magic";
        const playerResist = isMagicIntent ? this.player.wardRating : this.player.armorRating;
        const mit = applyDamageReduction(rawEnemyDmg, playerResist);
        const weakTag = this.enemy.weak > 0 ? " 약화" : "";
        const mitTag = mit.reducedPct > 0 ? ` · ${isMagicIntent ? "항마" : "갑주"} -${mit.reducedPct}%` : "";
        const res = this.player.takeDamage(mit.finalDamage);
        this.addLog(`${this.enemy.name}의 [${intent.name}]${weakTag}! ${mit.finalDamage} 피해${mitTag} (막음 ${res.blocked}, 체력 -${res.hpLoss})`);

        if (this.player.thorns > 0 && this.enemy.isAlive()) {
          this.enemy.takeDamage(this.player.thorns);
          this.addLog(`가시 반격! 적에게 ${this.player.thorns} 피해!`);
        }
        if (res.fullyBlocked && this.hasPerk("perk_iron_counter") && this.enemy.isAlive()) {
          this.enemy.takeDamage(6);
          this.addLog("철벽 반격 발동! 적에게 6 반격 피해!");
        }
        if (intent.knockback && this.player.isAlive()) {
          this.moveUnit(this.player, this.enemy, -intent.knockback);
        }
      }
    } else {
      this.addLog(`${this.enemy.name}이(가) 거리를 좁혔으나 사거리가 닿지 않았습니다!`);
    }

    if (this.enemy.weak > 0) {
      this.enemy.weak = Math.max(0, this.enemy.weak - 1);
    }

    if (intent.moveAway && this.enemy.isAlive()) {
      this.moveUnit(this.enemy, this.player, -intent.moveAway);
    }
    const pHpLoss = Math.max(0, snapPlayerHp - this.player.hp);
    const pBlkUsed = Math.max(0, snapPlayerBlock - this.player.block);
    const eHpLoss = Math.max(0, snapEnemyHp - this.enemy.hp);
    this.recordFx({
      actor: "enemy",
      enemyLunge: pHpLoss > 0 || pBlkUsed > 0,
      playerHit: pHpLoss > 0,
      enemyHit: eHpLoss > 0,
      playerPopup: pHpLoss > 0 ? `-${pHpLoss}` : pBlkUsed > 0 ? `🛡️막음` : "",
      playerPopupKind: pHpLoss > 0 ? "dmg" : "block",
      enemyPopup: eHpLoss > 0 ? `-${eHpLoss}` : ""
    });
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
      if (this.hideout.victoryTorchGain > 0) {
        this.run.torch = Math.min(100, this.run.torch + this.hideout.victoryTorchGain);
      }
    } else if (!this.player.isAlive()) {
      this.status = "defeat";
    }
  }
}
