import { Unit } from "./unit.js";
import { applyDamageReduction } from "./equipmentStats.js";
import { DeckManager, ensureRunDeckCards } from "./deck.js";
import { autoRefillBeltSlotFromRun } from "./dungeon.js";

/**
 * 5칸 횡스크롤 멀티 몬스터(최대 3마리) + 확률 도망(1회 한정) 전투 세션 (v0.43)
 */
export class CombatSession {
  constructor({ run, enemyDef = null, enemyDefs = null, data, canFlee = true, isPvp = false }) {
    this.run = run;
    this.data = data;
    this.isPvp = Boolean(isPvp);
    this.weaponResonances = run.weaponResonances || {
      halberd: false,
      shield: Boolean(run.hasShield),
      heavy2h: false,
      blunt: false,
      armorPenPct: 0,
      badges: []
    };
    this.blockGainCountThisTurn = 0;
    this.attacksPlayedThisCombat = 0;
    this.movesPlayedThisCombat = 0;
    this.meleeHitsThisTurn = 0;
    this.swordComboBlockUsedTurn = false;
    this.rapierDaggerRiposteUsedTurn = false;
    this.pickpocketCountThisCombat = 0;
    this.bountyArrowCountThisCombat = 0;
    this.cardsPlayedThisTurn = 0;
    this.lowCostPlayedThisTurn = 0;
    this.dualDaggerDrawUsedTurn = false;
    this.bowMoveDrawUsedTurn = false;
    this.daggerOrbRuneProcsTurn = 0;
    this.daggerOrbSpendProcUsedTurn = false;
    this.polearmBlockUsedTurn = false;
    this.steelJudgeUsedTurn = false;
    this.tyrantUsedTurn = false;
    this.skirmisherUsedTurn = false;
    this.phantomReaperUsedTurn = false;
    this.shadowSniperUsedTurn = false;
    this.overhealWardDrawUsedTurn = false;
    this.wrathAvatarUsedTurn = false;
    this.windVolleyDrawUsedTurn = false;
    this.kitingMasterUsedTurn = false;
    this.piercingEyeUsedTurn = false;
    this.rangedAttacksThisTurn = 0;
    this.arrowTempestUsedTurn = false;
    this.relentlessMarkUsedTurn = false;
    this.crimsonBarrierDrawUsedTurn = false;
    this.rageUnleashedUsedTurn = false;
    this.spellbladeTempoProcsTurn = 0;
    this.overchargeMasteryDrawUsedTurn = false;
    this.voidBarrierWeakProcUsedTurn = false;
    this.runeSpendEventsThisTurn = 0;
    this.bladeStormUsedTurn = false;
    this.blockCardsPlayedThisTurn = 0;
    this.nextAttackRangeBonus = 0;
    this.poisonAppliesThisCombat = 0;
    this.sustainActionsThisCombat = 0;
    this.holyActionsThisCombat = 0;
    this.sniperPrepActionsThisCombat = 0;
    this.rangedAttacksThisCombat = 0;
    this.selfHarmCountThisCombat = 0;
    this.selfHarmCountThisTurn = 0;
    this.bloodCycleActionsThisCombat = 0;
    this.runesGainedThisCombat = 0;
    this.runesSpentThisCombat = 0;
    this.giantMarchDiscountUsedCombat = false;
    this.undyingUsedCombat = false;
    this.fortressRetainNextTurn = false;
    this.shadowSniperDiscountUsedCombat = false;
    this.venomWeakAppliedUids = new Set();
    this.solarZealDiscountUsedCombat = false;
    this.wrathAvatarExtendCount = 0;
    this.martyrMiracleUsedCombat = false;
    this.piercingEyeDiscountUsedCombat = false;
    this.bloodMomentumDiscountUsedCombat = false;
    this.undyingOathUsedCombat = false;
    this.leylineSurgeDiscountUsedCombat = false;
    this.astralAegisUsedCombat = false;
    this.pvpTurnDmgDealt = 0;

    const rawDefs = Array.isArray(enemyDefs) && enemyDefs.length > 0
      ? enemyDefs.filter(Boolean).slice(0, 3)
      : enemyDef
      ? [enemyDef]
      : [data.enemyUnits.skeleton_swordsman];

    this.enemyDefs = rawDefs;
    this.enemyDef =
      rawDefs.find((d) => d.isBoss) ||
      rawDefs.find((d) => d.isElite) ||
      rawDefs[0];

    this.hideout = run.hideoutBonuses || {};
    this.perkBonuses = run.perkBonuses || {};
    this.equipStats = run.equipStats || {};
    this.modeDef = run.modeDef || { enemyHpMult: 1, enemyDmgMult: 1, goldMult: 1 };
    this.turn = 1;
    this.maxEnergy = 3;
    this.energy = 3;
    this.movedThisTurn = false;
    this.canSmokeEscape = false;
    this.combatFleeBonusPct = 0;
    this.canFlee = Boolean(canFlee);
    this.fleeAttempted = false;
    this.logs = [];
    this.lastFx = null;
    this.fxSeq = 0;
    this.status = "ongoing"; // "ongoing" | "victory" | "defeat" | "escaped" | "fled"

    this.maxTile = 5; // 6칸 무대 (0..5 -> 1~6번 칸)
    const packCount = rawDefs.length;
    // 플레이어는 항상 무조건 2번째 칸(index 1)에서 시작!
    const playerStartPos = this.isPvp ? 0 : 1;

    const cls = data.classMap[run.classId] || data.classes[0];
    this.player = new Unit({
      id: "player",
      name: run.characterName || cls.name,
      icon: cls.icon,
      maxHp: run.maxHp,
      hp: run.hp,
      pos: playerStartPos,
      team: "player",
      isShield: run.hasShield,
      swift: (this.equipStats.swift ?? 0) + (this.perkBonuses.bonusSwift || 0),
      armorRating: this.equipStats.armorRating ?? 0,
      wardRating: this.equipStats.wardRating ?? 0
    });

    // 적은 항상 최소 한 칸 떨어져(3번째 칸 index 2를 비우고 index 3~5에) 시작!
    const startSlots =
      packCount === 1
        ? [this.isPvp ? 4 : (rawDefs[0].preferredRange >= 3 ? 4 : 3)]
        : packCount === 2
        ? [3, rawDefs[1].preferredRange >= 3 ? 5 : 4]
        : [3, 4, 5];

    const hasBossOrElite = rawDefs.some((d) => d.isBoss || d.isElite);
    const nameCounts = {};
    rawDefs.forEach((d) => {
      nameCounts[d.name] = (nameCounts[d.name] || 0) + 1;
    });
    const nameSeen = {};

    this.enemies = rawDefs.map((def, idx) => {
      let packHpMult = 1.0;
      if (packCount === 2) {
        packHpMult = def.isBoss || def.isElite ? 1.0 : hasBossOrElite ? 0.58 : 0.76;
      } else if (packCount >= 3) {
        packHpMult = def.isBoss || def.isElite ? 1.0 : hasBossOrElite ? 0.50 : 0.62;
      }
      const scaledMaxHp = Math.max(
        10,
        Math.round(def.maxHp * (this.modeDef.enemyHpMult || 1) * packHpMult)
      );

      nameSeen[def.name] = (nameSeen[def.name] || 0) + 1;
      const suffix = nameCounts[def.name] > 1 ? ` ${String.fromCharCode(64 + nameSeen[def.name])}` : "";

      const unit = new Unit({
        id: def.id,
        name: `${def.name}${suffix}`,
        icon: def.icon,
        maxHp: scaledMaxHp,
        pos: startSlots[idx],
        team: "enemy",
        swift: (def.swift ?? 0) + (this.modeDef.enemySwiftAdd || 0),
        armorRating: (def.armorRating ?? 0) + (this.modeDef.enemyArmorAdd || 0),
        wardRating: (def.wardRating ?? 0) + (this.modeDef.enemyWardAdd || 0)
      });
      unit.uid = `enemy_${idx}`;
      unit.def = def;
      unit.isBoss = Boolean(def.isBoss);
      unit.isElite = Boolean(def.isElite);
      unit.phase = 1;
      unit.recentIntentIndices = [];
      unit.intentUseCounts = {};
      unit.intentIndex = def.bossAI
        ? this.pickNextBossIntentIndex(unit, -1)
        : idx % Math.max(1, (def.pattern || []).length);
      return unit;
    });
    this.player.nextTurnEnergyDrain = 0;

    this.selectedTargetUid = this.enemies[0] ? this.enemies[0].uid : null;
    const runEntries = ensureRunDeckCards(run);
    const sigSpec = run.signatureCardId
      ? { id: run.signatureCardId, upgraded: Boolean(run.signatureCardUpgraded) }
      : null;
    this.deck = new DeckManager(runEntries, data.cardMap, run.burdenCards, sigSpec);
    this.skillCooldowns = Object.fromEntries(run.skills.map((sid) => [sid, 0]));

    if (packCount > 1) {
      this.addLog(`⚠️ 몬스터 ${packCount}마리 조우! (${this.enemies.map((e) => e.name).join(", ")})`);
    }

    if (this.hasPerk("ks_mage_10_arcane_resonance")) {
      this.player.runeCharge += 2;
      this.runesGainedThisCombat += 2;
      this.addLog("🔮 비전 공명 발동! 전투 시작 룬 충전 +2");
    }
    if ((this.perkBonuses.startCombatRunes || 0) > 0) {
      this.player.runeCharge += this.perkBonuses.startCombatRunes;
      this.runesGainedThisCombat += this.perkBonuses.startCombatRunes;
      this.addLog(`🔮 마력의 원천 발동! 전투 시작 룬 충전 +${this.perkBonuses.startCombatRunes}`);
    }
    if ((this.perkBonuses.startCombatThorns || 0) > 0) {
      this.player.thorns += this.perkBonuses.startCombatThorns;
      this.addLog(`🌵 전장의 가시 발동! 가시 반격 +${this.perkBonuses.startCombatThorns}`);
    }
    if ((this.perkBonuses.startCombatPoison || 0) > 0) {
      this.enemies.forEach((e) => { e.poison += this.perkBonuses.startCombatPoison; });
      this.poisonAppliesThisCombat += 1;
      this.addLog(`☠️ 맹독 배합 발동! 모든 적 중독 +${this.perkBonuses.startCombatPoison}`);
    }
    if (this.hasPerk("ks_rogue_20_first_veil")) {
      this.player.stealth += 1;
      this.addLog("🌑 그림자 첫걸음 발동! 전투 시작 은신 +1");
    }
    if ((this.perkBonuses.startCombatBurn || 0) > 0) {
      this.enemies.forEach((e) => { e.burn += this.perkBonuses.startCombatBurn; });
      this.holyActionsThisCombat += 1;
      this.addLog(`🔥 잿빛 서약 발동! 모든 적 화상 +${this.perkBonuses.startCombatBurn}`);
    }
    if (this.hasPerk("ks_inq_20_divine_shield")) {
      this.player.divineProtection += 1;
      this.holyActionsThisCombat += 1;
      this.addLog("🛡️ 천사의 가호 발동! 전투 시작 신의 가호 +1회");
    }
    if (this.hasPerk("ks_hunter_20_first_load")) {
      this.player.siegeLoad += 1;
      this.sniperPrepActionsThisCombat += 1;
      const firstT = this.getTargetEnemy();
      if (firstT && firstT.isAlive()) {
        firstT.mark += 2;
        this.sniperPrepActionsThisCombat += 1;
        this.addLog(`⚙️ 선제 장전 발동! 공성 장전 +1 & ${firstT.name}에게 표식 +2`);
      } else {
        this.addLog("⚙️ 선제 장전 발동! 공성 장전 +1");
      }
    }
    if (this.hasPerk("ks_blood_30_rage_unleashed")) {
      this.player.maxRage = 12;
    }
    if ((this.perkBonuses.startCombatRage || 0) > 0) {
      const cap = this.player.maxRage || 8;
      this.player.rage = Math.min(cap, this.player.rage + this.perkBonuses.startCombatRage);
      this.addLog(`🔥 전투의 광기 발동! 전투 시작 광폭 +${this.perkBonuses.startCombatRage} (${this.player.rage}/${cap})`);
    }
    if ((this.perkBonuses.startCombatBleed || 0) > 0) {
      this.enemies.forEach((e) => { e.bleed += this.perkBonuses.startCombatBleed; });
      this.addLog(`🩸 선혈의 낙인 발동! 모든 적 출혈 +${this.perkBonuses.startCombatBleed}`);
    }
    if (this.hasInscription("insc_stone_skin")) {
      this.player.gainBlock(10);
      this.addLog("석화 피부 각인 발동! 방어도 +10");
    }
    if (this.hasInscription("insc_toxic_mist")) {
      this.enemies.forEach((e) => { e.poison += 3; });
      this.addLog("맹독 안개 각인 발동! 모든 적 중독 +3");
    }
    if (this.hasInscription("insc_phantom_step")) {
      this.player.stealth += 1;
      this.addLog("환영 걸음 각인 발동! 은신 1회 획득");
    }
    if (this.hasInscription("insc_cinder_brand")) {
      this.enemies.forEach((e) => { e.burn += 4; });
      this.addLog("잿불 낙인 각인 발동! 모든 적 화상 +4");
    }
    if (this.hasInscription("insc_predator_eye")) {
      const first = this.getTargetEnemy();
      if (first) first.mark += 2;
      this.addLog("포식자의 시선 각인 발동! 표적 표식 +2");
    }

    const maxEnemySwift = this.getMaxEnemySwift();
    if (this.isPvp && maxEnemySwift > this.player.swift) {
      this.firstMover = "enemy";
      this.addLog(`⚠️ 적의 신속 우세 (적 ⚡${maxEnemySwift} > 내 ⚡${this.player.swift}) — 적이 먼저 선공합니다!`);
      this.executeEnemyTurn();
      this.checkOutcome();
      if (this.status === "ongoing") {
        this.startPlayerTurn();
      }
    } else {
      this.firstMover = "player";
      if (this.isPvp) {
        this.addLog(`⚡ 신속 우세 (내 ⚡${this.player.swift} vs 적 ⚡${maxEnemySwift}) — 선공을 잡았습니다!`);
      } else {
        this.addLog(`⚔️ 선공 확보! 플레이어가 먼저 전투를 시작합니다.`);
      }
      this.startPlayerTurn();
    }
  }

  get enemy() {
    return this.getTargetEnemy() || this.enemies[0];
  }

  getLivingEnemies() {
    return this.enemies.filter((e) => e.isAlive());
  }

  getEnemyByUid(uid) {
    if (!uid) return null;
    return this.enemies.find((e) => e.uid === uid) || null;
  }

  getTargetEnemy(preferredUid = null) {
    if (preferredUid) {
      const pref = this.getEnemyByUid(preferredUid);
      if (pref && pref.isAlive()) return pref;
    }
    const cur = this.getEnemyByUid(this.selectedTargetUid);
    if (cur && cur.isAlive()) return cur;

    const alive = this.getLivingEnemies();
    if (alive.length === 0) return this.enemies[0] || null;
    alive.sort((a, b) => Math.abs(a.pos - this.player.pos) - Math.abs(b.pos - this.player.pos));
    this.selectedTargetUid = alive[0].uid;
    return alive[0];
  }

  selectTarget(uid) {
    const found = this.getEnemyByUid(uid);
    if (found && found.isAlive()) {
      this.selectedTargetUid = found.uid;
      return true;
    }
    return false;
  }

  getMaxEnemySwift() {
    const alive = this.getLivingEnemies();
    if (alive.length === 0) return 0;
    return Math.max(...alive.map((e) => e.swift || 0));
  }

  hasPerk(id) { return this.run.perks.includes(id); }
  hasInscription(id) { return this.run.inscriptions.includes(id); }

  distance(targetEnemy = null) {
    const t = targetEnemy || this.getTargetEnemy();
    if (!t) return 1;
    return Math.abs(this.player.pos - t.pos);
  }

  getMinDistanceToAnyEnemy() {
    const alive = this.getLivingEnemies();
    if (alive.length === 0) return 1;
    return Math.min(...alive.map((e) => Math.abs(this.player.pos - e.pos)));
  }

  isTileOccupied(tileIdx, movingUnit = null) {
    if (tileIdx < 0 || tileIdx > this.maxTile) return true;
    // 적은 플레이어가 서 있는 칸만 진입 불가 — 다른 적과는 같은 칸에 겹쳐 이동·공격 가능!
    if (movingUnit && movingUnit.team === "enemy") {
      return this.player.isAlive() && this.player.pos === tileIdx;
    }
    if (movingUnit !== this.player && this.player.isAlive() && this.player.pos === tileIdx) {
      return true;
    }
    return this.enemies.some((e) => e !== movingUnit && e.isAlive() && e.pos === tileIdx);
  }

  addLog(msg) {
    this.logs.unshift(`[${this.turn}턴] ${msg}`);
    if (this.logs.length > 30) this.logs.pop();
  }

  pickNextBossIntentIndex(enemy, lastIdx = -1) {
    const list = (enemy && enemy.def && enemy.def.pattern) || [];
    if (list.length === 0) return 0;
    const phase = enemy.phase || 1;
    const hpPct = enemy.hp / Math.max(1, enemy.maxHp);
    const dist = this.player ? this.distance(enemy) : (enemy.def.preferredRange || 1);
    const recent = Array.isArray(enemy.recentIntentIndices) ? enemy.recentIntentIndices : [];
    const counts = enemy.intentUseCounts || {};

    let candidates = [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.phase2Only && phase < 2) continue;
      candidates.push(i);
    }
    if (candidates.length === 0) candidates = [0];

    // 직전 행동 반복 방지 및 최근 2턴 행동 우선 회피로 8종 패턴을 고르게 전개
    const nonRepeat = candidates.filter((i) => i !== lastIdx);
    const freshPool = nonRepeat.filter((i) => !recent.includes(i));
    const pool = freshPool.length > 0 ? freshPool : nonRepeat.length > 0 ? nonRepeat : candidates;

    const weights = pool.map((i) => {
      const p = list[i];
      const used = counts[i] || 0;
      let w = 2.4 / (1 + used * 0.9);
      if (p.phase2Only && phase >= 2) w *= 2.4;
      if (p.selfHeal) {
        if (hpPct > 0.88) w *= 0.15;
        else if (hpPct <= 0.65) w *= 2.2;
      }
      if (p.lifesteal && hpPct <= 0.72) w *= 1.6;
      if (p.torchDrain && this.run && this.run.torch <= 30) w *= 0.45;
      if ((p.damage || 0) > 0) {
        const minR = p.minRange || 1;
        const maxR = p.maxRange || 4;
        const canReach = (dist >= minR && dist <= maxR) || Boolean(p.moveTowards);
        w *= canReach ? 1.35 : 0.45;
      }
      if (lastIdx === -1 && p.damage === 0) {
        // 첫 턴은 공격/위협 패턴 비중을 살짝 높여 초반 긴장감 확보
        w *= 0.55;
      }
      return Math.max(0.05, w);
    });

    const totalW = weights.reduce((s, x) => s + x, 0);
    let r = Math.random() * totalW;
    for (let k = 0; k < pool.length; k++) {
      r -= weights[k];
      if (r <= 0) return pool[k];
    }
    return pool[pool.length - 1];
  }

  checkBossPhaseTransitions() {
    (this.enemies || []).forEach((en) => {
      if (!en || !en.isAlive() || !en.isBoss || !en.def || !en.def.phase2HpPct) return;
      if ((en.phase || 1) >= 2) return;
      if (en.hp / Math.max(1, en.maxHp) <= en.def.phase2HpPct) {
        en.phase = 2;
        if (en.def.phase2Block) en.gainBlock(en.def.phase2Block);
        if (en.def.phase2Strength) en.strength = (en.strength || 0) + en.def.phase2Strength;
        const p2Idx = (en.def.pattern || []).findIndex((p) => p && p.phase2Only);
        if (p2Idx >= 0) {
          en.intentIndex = p2Idx;
        }
        this.addLog(`🔥 [2페이즈 각성] ${en.def.phase2Log || `${en.name}이(가) 광폭 각성했습니다!`}`);
      }
    });
  }

  tryTriggerPlayerDeathSave() {
    if (this.player.isAlive()) return false;
    if (this.hasPerk("ks_iron_30_undying") && !this.undyingUsedCombat) {
      this.undyingUsedCombat = true;
      this.player.hp = 1;
      this.player.gainBlock(20);
      this.addLog("💀 불사신 용병 발동! 체력 1로 생존 + 즉시 방어도 20 획득!");
      return true;
    }
    if (this.hasPerk("ks_inq_30_martyr_miracle") && !this.martyrMiracleUsedCombat) {
      this.martyrMiracleUsedCombat = true;
      this.player.hp = Math.min(this.player.maxHp, 10);
      this.player.divineProtection += 1;
      this.player.gainBlock(12);
      this.addLog("⛪ 순교자의 기적 발동! 체력 10 부활 + 신의 가호 1회 + 방어도 12 획득!");
      return true;
    }
    if (this.hasPerk("ks_blood_30_undying_oath") && !this.undyingOathUsedCombat) {
      this.undyingOathUsedCombat = true;
      this.player.hp = Math.min(this.player.maxHp, 15);
      const rCap = this.player.maxRage || 8;
      this.player.rage = Math.min(rCap, this.player.rage + 4);
      this.player.gainBlock(10);
      this.addLog(`💀 불멸의 서약 발동! 체력 15 부활 + 광폭 +4 (${this.player.rage}/${rCap}) + 방어도 10!`);
      return true;
    }
    if (this.hasPerk("ks_mage_30_astral_aegis") && !this.astralAegisUsedCombat) {
      this.astralAegisUsedCombat = true;
      this.player.hp = Math.min(this.player.maxHp, 10);
      this.player.gainBlock(18);
      this.gainRunes(4, "👑 성좌의 수호");
      this.addLog("👑 성좌의 수호 발동! 체력 10 생존 + 즉시 방어도 18 + 룬 +4!");
      return true;
    }
    return false;
  }

  getEnemyIntent(enemyUnit = null) {
    const unit = enemyUnit || this.getTargetEnemy();
    if (!unit || !unit.def || !unit.def.pattern) {
      return { type: "attack", damage: 6, minRange: 1, maxRange: 1, name: "공격", damageKind: "physical" };
    }
    const list = unit.def.pattern;
    const base = list[(unit.intentIndex || 0) % list.length];
    const dmgMult = this.modeDef.enemyDmgMult || 1;
    const packDmgScale =
      this.enemies.length >= 3 && !unit.isBoss
        ? 0.78
        : this.enemies.length === 2 && !unit.isBoss
        ? 0.88
        : 1.0;
    const totalMult = dmgMult * packDmgScale;
    const strBonus = unit.strength || 0;
    const scaledDmg = base.damage ? Math.max(1, Math.round((base.damage + strBonus) * totalMult)) : 0;
    return {
      ...base,
      damage: scaledDmg,
      block: base.block ? Math.max(1, Math.round(base.block * totalMult)) : base.block
    };
  }

  getCurrentEnemyIntent() {
    return this.getEnemyIntent(this.getTargetEnemy());
  }

  isIntentVisible() {
    return this.run.torch > 30 || this.hasPerk("ks_rogue_10_dark_eyes");
  }

  getFleeChance() {
    const maxEnemySwift = this.getMaxEnemySwift();
    const minDist = this.getMinDistanceToAnyEnemy();
    const hasBoss = this.getLivingEnemies().some((e) => e.isBoss);
    const fleePerk = this.perkBonuses.fleeBonusPct || 0;
    const smokeBonus = this.combatFleeBonusPct || 0;
    let pct = 55 + (this.player.swift - maxEnemySwift) * 5 + (minDist - 1) * 8 + fleePerk + smokeBonus;
    if (hasBoss) pct -= 20;
    const minCap = hasBoss ? 15 : 25;
    const maxCap = hasBoss ? Math.min(75, 65 + Math.min(10, fleePerk + smokeBonus)) : Math.min(95, 85 + Math.min(10, fleePerk + smokeBonus));
    return Math.max(minCap, Math.min(maxCap, Math.round(pct)));
  }

  attemptFlee() {
    if (!this.canFlee || this.fleeAttempted || this.status !== "ongoing") {
      return { attempted: false, success: false, chance: 0, hpLoss: 0 };
    }
    const chance = this.getFleeChance();
    this.fleeAttempted = true;
    const roll = Math.random() * 100;

    if (roll < chance) {
      this.run.hp = this.player.hp;
      this.status = "fled";
      this.addLog(`🏃 도망 성공! (성공률 ${chance}%) 이전 구역으로 빠져나왔습니다.`);
      return { attempted: true, success: true, chance, hpLoss: 0 };
    }

    const hpBeforeFlee = this.player.hp;
    this.addLog(`⚠️ 도망 실패! (성공률 ${chance}%) 적이 퇴로를 가로막고 즉시 반격합니다!`);
    this.endPlayerTurn();
    const hpLoss = Math.max(0, hpBeforeFlee - this.player.hp);
    const dmgSummary =
      hpLoss > 0
        ? `적의 반격으로 체력 -${hpLoss} 피해 (❤️ ${this.player.hp}/${this.player.maxHp})`
        : `적의 반격을 방어/회피함 (피해 없음 · ❤️ ${this.player.hp}/${this.player.maxHp})`;
    this.addLog(`⚠️ 도망 실패 결과 (성공률 ${chance}%): ${dmgSummary} · 이번 전투 재도망 불가`);
    if (this.lastFx) {
      this.lastFx.fleeFailed = true;
      this.lastFx.fleeChance = chance;
      this.lastFx.fleeHpLoss = hpLoss;
      this.lastFx.playerPopup = hpLoss > 0 ? `도망 실패! -${hpLoss}` : "도망 실패!";
      this.lastFx.playerPopupKind = "dmg";
    } else {
      this.recordFx({
        actor: "enemy",
        fleeFailed: true,
        fleeChance: chance,
        fleeHpLoss: hpLoss,
        playerHit: hpLoss > 0,
        playerPopup: hpLoss > 0 ? `도망 실패! -${hpLoss}` : "도망 실패!",
        playerPopupKind: "dmg",
        enemyFx: {}
      });
    }
    return { attempted: true, success: false, chance, hpLoss };
  }

  applyBurnToEnemy(targetUnit, baseAmount) {
    const target = targetUnit || this.getTargetEnemy();
    if (!baseAmount || !target || !target.isAlive()) return;
    const total = baseAmount + (this.hasPerk("ks_inq_10_sanctified_ash") ? 1 : 0);
    target.burn += total;
    this.holyActionsThisCombat += 1;
    this.addLog(`${target.name} 화상 +${total} 부여! (현재 화상 ${target.burn})`);
  }

  applyPoisonToEnemy(targetUnit, baseAmount) {
    const target = targetUnit || this.getTargetEnemy();
    if (!baseAmount || !target || !target.isAlive()) return 0;
    const wr = this.weaponResonances || {};
    const bonus = wr.rapierCrossbow ? 1 : 0;
    const total = baseAmount + bonus;
    target.poison += total;
    this.poisonAppliesThisCombat += 1;
    this.addLog(`${target.name} 중독 +${total} 부여${bonus > 0 ? " (독조합 +1)" : ""}! (현재 중독 ${target.poison})`);
    if (this.hasPerk("ks_rogue_10_venom_spread") && !this.venomWeakAppliedUids.has(target.uid)) {
      this.venomWeakAppliedUids.add(target.uid);
      target.weak += 1;
      this.addLog(`☠️ 독니 확산! ${target.name} 약화 +1턴`);
    }
    return total;
  }

  handlePlagueSpreadOnKill(deadEnemy) {
    if (!deadEnemy || !this.hasPerk("ks_rogue_20_plague_spread") || (deadEnemy.poison || 0) <= 0) return;
    const carry = deadEnemy.poison;
    deadEnemy.poison = 0;
    const healed = this.player.heal(5);
    const others = this.getLivingEnemies().filter((e) => e !== deadEnemy);
    if (others.length > 0) {
      const next = others[Math.floor(Math.random() * others.length)];
      next.poison += carry;
      this.poisonAppliesThisCombat += 1;
      this.addLog(`🧪 맹독 전염! ${deadEnemy.name}의 중독 ${carry} → ${next.name} 전이 & 체력 +${healed}`);
    } else {
      this.addLog(`🧪 맹독 전염! 중독 처치 체력 +${healed} 회복`);
    }
  }

  handleBountyHuntOnKill(deadEnemy, wasMarkedBeforeKill = false) {
    if (!deadEnemy || !this.hasPerk("ks_hunter_20_bounty_hunt")) return;
    if (!wasMarkedBeforeKill && (deadEnemy.mark || 0) <= 0) return;
    const { healed } = this.healPlayerWithOverheal(6, "현상금 사냥꾼");
    this.energy += 1;
    this.addLog(`💰 현상금 사냥꾼 발동! 표식 처치 → 체력 +${healed} & 행동력 +1`);
  }

  handleSanguineFeastOnKill(deadEnemy, wasBleedingBeforeKill = false) {
    if (!deadEnemy || !this.hasPerk("ks_blood_20_sanguine_feast")) return;
    if (!wasBleedingBeforeKill && (deadEnemy.bleed || 0) <= 0) return;
    const { healed } = this.healPlayerWithOverheal(8, "선혈의 만찬");
    const cap = this.player.maxRage || 8;
    const before = this.player.rage;
    this.player.rage = Math.min(cap, this.player.rage + 2);
    const gained = this.player.rage - before;
    this.bloodCycleActionsThisCombat += 1;
    this.addLog(`🍷 선혈의 만찬 발동! 출혈 적 처치 → 체력 +${healed}${gained > 0 ? ` & 광폭 +${gained}` : ""}`);
  }

  gainRunes(baseAmount, sourceTag = "") {
    if (!baseAmount || baseAmount <= 0) return 0;
    const wr = this.weaponResonances || {};
    const staffBonus = wr.arcaneStaff ? 1 : 0;
    const total = baseAmount + staffBonus;
    this.player.runeCharge += total;
    this.runesGainedThisCombat += total;
    const tag = sourceTag ? `${sourceTag} ` : "";
    this.addLog(`🔮 ${tag}룬 충전 +${total}${staffBonus > 0 ? " (지팡이 +1)" : ""} (현재 ${this.player.runeCharge})`);
    return total;
  }

  getCardEffectiveOverchargeCost(card) {
    if (!card || !card.overchargeRunes) return 0;
    const base = Number(card.overchargeRunes) || 0;
    if (this.hasPerk("ks_mage_20_overcharge_mastery")) {
      return Math.max(1, base - 1);
    }
    return base;
  }

  spendRunes(amount, { fromAttack = false } = {}) {
    const req = Math.max(0, Math.min(this.player.runeCharge, Number(amount) || 0));
    if (req <= 0) return 0;
    this.player.runeCharge -= req;
    this.runesSpentThisCombat += req;
    this.runeSpendEventsThisTurn += 1;
    if (this.hasPerk("ks_mage_10_arcane_resonance")) {
      const arBlk = this.hasPerk("ks_mage_10_arcane_resonance") ? 4 : 3;
      this.player.gainBlock(arBlk);
      this.blockGainCountThisTurn += 1;
      this.addLog(`🔮 비전 공명 발동! 방어도 +${arBlk}`);
    }
    if ((this.perkBonuses.runeSpendBlock || 0) > 0) {
      this.player.gainBlock(this.perkBonuses.runeSpendBlock);
      this.blockGainCountThisTurn += 1;
      this.addLog(`🔰 룬 수호막! 방어도 +${this.perkBonuses.runeSpendBlock}`);
    }
    const wr = this.weaponResonances || {};
    if (fromAttack && wr.daggerOrb && !this.daggerOrbSpendProcUsedTurn) {
      this.daggerOrbSpendProcUsedTurn = true;
      this.player.gainBlock(3);
      this.blockGainCountThisTurn += 1;
      this.deck.draw(1);
      this.addLog("🗡️🔮 마검사 공명! 룬 소모 방어도 +3 · 카드 1장 드로우");
    }
    if (this.hasPerk("ks_mage_30_blade_storm") && !this.bladeStormUsedTurn && this.runeSpendEventsThisTurn >= 2) {
      this.bladeStormUsedTurn = true;
      this.energy += 1;
      const bsDmg = this.isPvp ? 4 : 6;
      const alive = this.getLivingEnemies();
      alive.forEach((en) => {
        const hadMark = en.mark > 0;
        const hadBleed = en.bleed > 0;
        en.takeDamage(bsDmg, true);
        if (this.isPvp) this.pvpTurnDmgDealt += bsDmg;
        if (!en.isAlive()) {
          this.addLog(`💀 ${en.name} 비전 잔상에 쓰러짐!`);
          this.handlePlagueSpreadOnKill(en);
          this.handleBountyHuntOnKill(en, hadMark);
          this.handleSanguineFeastOnKill(en, hadBleed);
        }
      });
      this.addLog(`🌀 비전 잔상 발동! 행동력 +1 & 전장 모든 적 방어 무시 ${bsDmg} 마법 피해!`);
    }
    return req;
  }

  applyBleedToEnemy(targetUnit, baseAmount) {
    const target = targetUnit || this.getTargetEnemy();
    if (!baseAmount || !target || !target.isAlive()) return 0;
    const wr = this.weaponResonances || {};
    const bonus = (wr.bloodScythe ? 1 : 0) + (this.hasPerk("ks_blood_10_reaper_harvest") ? 1 : 0);
    const total = baseAmount + bonus;
    target.bleed += total;
    this.addLog(`${target.name} 출혈 +${total} 부여${bonus > 0 ? ` (+${bonus})` : ""}! (현재 출혈 ${target.bleed})`);
    return total;
  }

  healPlayerWithOverheal(amount, sourceTag = "", forceOverhealToBlock = false) {
    if (!amount || amount <= 0) return { healed: 0, overBlock: 0 };
    const healed = this.player.heal(amount);
    const over = Math.max(0, amount - healed);
    let overBlock = 0;
    const wr = this.weaponResonances || {};
    const hasCrimsonBarrier = this.hasPerk("ks_blood_20_crimson_barrier");
    if ((forceOverhealToBlock || wr.bloodScythe || hasCrimsonBarrier || this.hasPerk("ks_inq_20_overheal_ward")) && over > 0) {
      const mult = wr.bloodScythe && hasCrimsonBarrier ? 1.5 : 1.0;
      const gainBlk = Math.max(1, Math.round(over * mult));
      this.player.gainBlock(gainBlk);
      this.blockGainCountThisTurn += 1;
      overBlock = gainBlk;
      const lbl = wr.bloodScythe && hasCrimsonBarrier
        ? "🛡️ 강화 혈막 전환"
        : wr.bloodScythe
        ? "🩸 혈막 전환"
        : hasCrimsonBarrier
        ? "🛡️ 응고된 혈막"
        : "💚 넘치는 은총";
      this.addLog(`${lbl}${sourceTag ? ` (${sourceTag})` : ""}! 초과 치유 → 방어도 +${gainBlk}`);
    }
    return { healed, overBlock };
  }

  applySelfHpCost(amount) {
    if (!amount || amount <= 0) return;
    const wr = this.weaponResonances || {};
    const effAmount = wr.bloodAxe ? Math.max(1, amount - 1) : amount;
    const before = this.player.hp;
    this.player.hp = Math.max(1, this.player.hp - effAmount);
    const lost = before - this.player.hp;
    this.selfHarmCountThisCombat += 1;
    this.selfHarmCountThisTurn += 1;
    this.bloodCycleActionsThisCombat += 1;
    if (lost > 0) {
      this.addLog(`선혈 대가: 체력 -${lost}${wr.bloodAxe && effAmount < amount ? " (배틀액스 -1)" : ""}`);
    }
    const rageCap = this.player.maxRage || 8;
    if (wr.bloodAxe && this.player.rage < rageCap) {
      this.player.rage = Math.min(rageCap, this.player.rage + 1);
      this.addLog(`🪓 배틀액스 광폭 +1! (현재 광폭 ${this.player.rage}/${rageCap})`);
    }
    if ((this.perkBonuses.selfHarmBlockBonus || 0) > 0) {
      this.player.gainBlock(this.perkBonuses.selfHarmBlockBonus);
      this.blockGainCountThisTurn += 1;
      this.addLog(`🧱 고통의 갑옷! 자해 방어도 +${this.perkBonuses.selfHarmBlockBonus}`);
    }
    if (this.player.permSelfHarmBlock > 0) {
      this.player.gainBlock(this.player.permSelfHarmBlock);
      this.blockGainCountThisTurn += 1;
      this.addLog(`🔥 광폭의 화신! 자해 방어도 +${this.player.permSelfHarmBlock}`);
    }
    if (this.player.permSelfHarmNextAtk > 0) {
      this.player.bonusNextAttack += this.player.permSelfHarmNextAtk;
      this.addLog(`🔥 광폭의 화신! 다음 공격 피해 +${this.player.permSelfHarmNextAtk}`);
    }
    if (this.hasPerk("ks_blood_10_blood_tithe")) {
      this.player.gainBlock(4);
      this.blockGainCountThisTurn += 1;
      this.addLog("🩸 선혈의 십일조 발동! 방어도 +4");
    }
    if (this.hasPerk("ks_blood_20_crimson_barrier") && !this.crimsonBarrierDrawUsedTurn) {
      this.crimsonBarrierDrawUsedTurn = true;
      this.deck.draw(1);
      this.addLog("🛡️ 응고된 혈막 발동! 자해 카드 1장 드로우");
    }
    if (this.hasInscription("insc_crimson_heart")) {
      this.player.bonusNextAttack += 4;
      this.addLog("선혈 심장 각인 발동! 다음 공격 피해 +4");
    }
  }

  startPlayerTurn() {
    if (this.player.retainBlock) {
      if (this.player.block > 0) {
        this.addLog(`🏰 철옹성 유지! 방어도 ${this.player.block} 보존`);
      }
    } else if (this.player.block > 0) {
      let kept = 0;
      const keepReasons = [];
      if (this.fortressRetainNextTurn) {
        const halfKeep = Math.ceil(this.player.block * 0.5);
        if (halfKeep > kept) {
          kept = halfKeep;
          keepReasons.push("불굴의 성채 50%");
        }
      }
      const capTotal = (this.hasInscription("insc_iron_fortitude") ? 6 : 0) + (this.perkBonuses.retainBlockCap || 0);
      if (capTotal > 0) {
        const capKeep = Math.min(capTotal, this.player.block);
        if (capKeep > kept) {
          kept = capKeep;
          keepReasons.push(this.perkBonuses.retainBlockCap > 0 ? "강철의 인내" : "강철 의지 각인");
        }
      }
      this.player.block = kept;
      if (kept > 0) {
        this.addLog(`🛡️ ${keepReasons.join("·")} 발동! 방어도 ${kept} 이월`);
      }
    } else {
      this.player.block = 0;
    }
    this.fortressRetainNextTurn = false;
    this.player.doubleNextAttack = false;
    this.player.nextAttackPctBonus = 0;
    if (this.player.divineProtectionTurns > 0) {
      this.player.divineProtectionTurns = Math.max(0, this.player.divineProtectionTurns - 1);
    }
    this.player.bonusNextAttack = 0;
    this.player.poisonCoat = 0;
    this.player.extraLowCostHits = 0;
    this.player.nextRangedExtraHits = 0;
    this.selfHarmCountThisTurn = 0;
    this.player.nextRuneAttackBonus = 0;
    this.player.nextAttackPoisonBonus = 0;
    this.rapierDaggerRiposteUsedTurn = false;
    this.canSmokeEscape = false;
    this.blockGainCountThisTurn = 0;
    this.cardsPlayedThisTurn = 0;
    this.lowCostPlayedThisTurn = 0;
    this.dualDaggerDrawUsedTurn = false;
    this.bowMoveDrawUsedTurn = false;
    this.daggerOrbRuneProcsTurn = 0;
    this.daggerOrbSpendProcUsedTurn = false;
    this.polearmBlockUsedTurn = false;
    this.steelJudgeUsedTurn = false;
    this.tyrantUsedTurn = false;
    this.skirmisherUsedTurn = false;
    this.phantomReaperUsedTurn = false;
    this.shadowSniperUsedTurn = false;
    this.overhealWardDrawUsedTurn = false;
    this.wrathAvatarUsedTurn = false;
    this.windVolleyDrawUsedTurn = false;
    this.kitingMasterUsedTurn = false;
    this.piercingEyeUsedTurn = false;
    this.rangedAttacksThisTurn = 0;
    this.arrowTempestUsedTurn = false;
    this.relentlessMarkUsedTurn = false;
    this.crimsonBarrierDrawUsedTurn = false;
    this.rageUnleashedUsedTurn = false;
    this.spellbladeTempoProcsTurn = 0;
    this.overchargeMasteryDrawUsedTurn = false;
    this.voidBarrierWeakProcUsedTurn = false;
    this.runeSpendEventsThisTurn = 0;
    this.bladeStormUsedTurn = false;
    this.blockCardsPlayedThisTurn = 0;
    this.nextAttackRangeBonus = 0;
    this.pvpTurnDmgDealt = 0;
    this.energy = this.isPvp && this.turn === 1 ? 2 : this.maxEnergy;
    this.movedThisTurn = false;

    if ((this.player.nextTurnEnergyDrain || 0) > 0) {
      const drained = this.player.nextTurnEnergyDrain;
      this.player.nextTurnEnergyDrain = 0;
      this.energy = Math.max(1, this.energy - drained);
      this.addLog(`💀 행동력 약탈 발동! 이번 턴 행동력 -${drained} (현재 ⚡${this.energy})`);
    }
    if (this.player.poison > 0) {
      const pDmg = this.player.poison;
      this.player.takeDamage(pDmg, true);
      this.player.poison = Math.max(0, this.player.poison - 1);
      this.addLog(`☠️ 중독 피해! 방어 무시 -${pDmg} (남은 중독 ${this.player.poison})`);
      this.tryTriggerPlayerDeathSave();
    }
    if (this.player.isAlive() && this.player.bleed > 0) {
      const bDmg = this.player.bleed;
      this.player.takeDamage(bDmg, true);
      this.player.bleed = Math.max(0, this.player.bleed - 1);
      this.addLog(`🩸 출혈 피해! 방어 무시 -${bDmg} (남은 출혈 ${this.player.bleed})`);
      this.tryTriggerPlayerDeathSave();
    }
    if (!this.player.isAlive()) {
      this.checkOutcome();
      return;
    }

    if (this.turn === 1 && this.hasInscription("insc_heavy_momentum")) {
      this.energy += 1;
      this.addLog("거인의 숨결 각인 발동! 1턴 행동력 +1");
    }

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
    if (this.turn === 1 && (this.perkBonuses.startCombatBlock || 0) > 0) {
      this.player.gainBlock(this.perkBonuses.startCombatBlock);
      this.addLog(`🛡️ 철갑의 숨결 발동! 전투 시작 방어도 +${this.perkBonuses.startCombatBlock}`);
    }
    if (this.turn === 1 && this.hasPerk("ks_iron_20_giant_march")) {
      this.energy += 1;
      this.addLog("⚔️ 거인의 진격 발동! 1턴 행동력 +1");
    }
    if (this.turn === 1 && this.hasPerk("ks_inq_20_solar_zeal")) {
      this.energy += 1;
      this.addLog("☀️ 태양의 열정 발동! 1턴 행동력 +1");
    }
    if (this.turn === 1 && this.hasPerk("ks_hunter_20_kiting_master")) {
      this.energy += 1;
      this.addLog("💨 카이팅의 달인 발동! 1턴 행동력 +1");
    }
    if (this.turn === 1 && this.hasPerk("ks_blood_20_blood_momentum")) {
      this.energy += 1;
      this.addLog("🔥 피의 추진력 발동! 1턴 행동력 +1");
    }
    if (this.turn === 1 && this.hasPerk("ks_mage_20_leyline_surge")) {
      this.energy += 1;
      this.addLog("⏳ 시공간 가속 발동! 1턴 행동력 +1");
    }

    if (this.turn === 1 && this.hideout.firstTurnBonusEnergy > 0) {
      this.energy += this.hideout.firstTurnBonusEnergy;
      this.addLog(`서약의 제단 축복! 1턴 행동력 +${this.hideout.firstTurnBonusEnergy}`);
    }
    if (this.hasPerk("ks_inq_10_torch_bearer") && this.run.torch >= 60) {
      this.player.gainBlock(3);
      this.addLog("꺼지지 않는 등불 발동! 방어도 +3");
    }
    if (this.hasInscription("insc_rune_well")) {
      this.gainRunes(1, "비전 샘 각인");
    }
    if (this.player.permRunePerTurn > 0) {
      this.gainRunes(this.player.permRunePerTurn, "📖 비전 도서관");
    }
    if (this.hasPerk("ks_mage_10_staff_flow")) {
      this.gainRunes(1, "🪄 지맥 순환");
    }
    if (this.player.permSanctuaryHeal > 0 || this.player.permSanctuaryTorch > 0) {
      const sh = this.player.permSanctuaryHeal > 0 ? this.player.heal(this.player.permSanctuaryHeal) : 0;
      if (this.player.permSanctuaryTorch > 0) {
        this.run.torch = Math.min(100, this.run.torch + this.player.permSanctuaryTorch);
      }
      this.addLog(`⛪ 성역의 대성당 축복! 체력 +${sh}, 횃불 +${this.player.permSanctuaryTorch}%`);
    }
    if (this.player.permHawkMark > 0) {
      const aliveForHawk = this.getLivingEnemies();
      if (aliveForHawk.length > 0) {
        const chosen = aliveForHawk[Math.floor(Math.random() * aliveForHawk.length)];
        chosen.mark += this.player.permHawkMark;
        this.sniperPrepActionsThisCombat += 1;
        this.addLog(`🦅 매의 눈 발동! ${chosen.name}에게 표식 +${this.player.permHawkMark} 자동 부여`);
      }
    }
    if (this.player.permChaliceDrain > 0) {
      const bleeding = this.getLivingEnemies().filter((e) => e.bleed > 0);
      if (bleeding.length > 0) {
        let totalDrain = 0;
        bleeding.forEach((en) => {
          const d = this.player.permChaliceDrain;
          en.takeDamage(d, true);
          totalDrain += d;
          if (!en.isAlive()) {
            this.addLog(`💀 ${en.name} 성배 흡수로 쓰러짐!`);
          }
        });
        if (totalDrain > 0) {
          const { healed } = this.healPlayerWithOverheal(totalDrain, "선혈의 성배");
          this.bloodCycleActionsThisCombat += 1;
          this.addLog(`🍷 선혈의 성배 발동! 출혈 적 ${bleeding.length}명 흡수 → 체력 +${healed}`);
        }
        this.checkOutcome();
      }
    }

    let drawCount = 5 + (this.hasInscription("insc_swift_boots") ? 1 : 0) + (this.player.permDrawBonus || 0);
    if ((this.player.nextTurnDrawBonus || 0) > 0) {
      drawCount += this.player.nextTurnDrawBonus;
      this.addLog(`예약 드로우 발동! 카드 +${this.player.nextTurnDrawBonus}장`);
      this.player.nextTurnDrawBonus = 0;
    }
    if (this.turn === 1 && this.hideout.firstTurnBonusDraw > 0) {
      drawCount += this.hideout.firstTurnBonusDraw;
    }

    this.deck.draw(drawCount);
    if (this.turn === 1) {
      const innateDrawn = this.deck.drawInnate();
      if (innateDrawn.length > 0) {
        this.addLog(`✦ 고유 카드 [${innateDrawn[0].name}] 준비 완료 (보존 · 소멸)`);
      }
    }
  }

  getCardEffectiveCost(card) {
    if (!card) return 0;
    let cost = Number(card.cost) || 0;
    const wr = this.weaponResonances || {};
    if (card.shieldDiscount && (wr.shield || this.player.isShield)) {
      cost -= card.shieldDiscount;
    }
    if (card.discountPerBlockGain && this.blockGainCountThisTurn > 0) {
      cost -= card.discountPerBlockGain * this.blockGainCountThisTurn;
    }
    if (card.discountPerAttacks2 && this.attacksPlayedThisCombat >= 2) {
      cost -= card.discountPerAttacks2 * Math.floor(this.attacksPlayedThisCombat / 2);
    }
    if (card.discountPerMove2 && this.movesPlayedThisCombat >= 2) {
      cost -= card.discountPerMove2 * Math.floor(this.movesPlayedThisCombat / 2);
    }
    if (card.type === "attack" && (card.cost || 0) >= 2 && (this.player.heavyWindupDiscount || 0) > 0) {
      cost -= this.player.heavyWindupDiscount;
    }
    if (card.daggerCrossbowDiscount && wr.daggerCrossbow) {
      cost -= card.daggerCrossbowDiscount;
    }
    if (card.discountPerCardPlayedTurn && this.cardsPlayedThisTurn > 0) {
      cost -= card.discountPerCardPlayedTurn * this.cardsPlayedThisTurn;
    }
    if (card.discountIfMovedTurn && this.movedThisTurn) {
      cost -= card.discountIfMovedTurn;
    }
    if (card.discountIfTorchAtLeast && this.run.torch >= card.discountIfTorchAtLeast) {
      cost -= card.discountIfTorchAmount || 1;
    }
    if (card.discountIfMarkedEnemiesAtLeast) {
      const markedCnt = this.getLivingEnemies().filter((e) => e.mark > 0).length;
      if (markedCnt >= card.discountIfMarkedEnemiesAtLeast) {
        cost -= 1;
      }
    }
    if (card.discountIfHpPctAtMost && this.player.hp / Math.max(1, this.player.maxHp) <= card.discountIfHpPctAtMost) {
      cost -= 1;
    }
    if (card.discountIfRuneSpentTurn && this.runeSpendEventsThisTurn > 0) {
      cost -= card.discountIfRuneSpentTurn;
    }
    if (card.discountPerPoisonApply2 && this.poisonAppliesThisCombat >= 2) {
      cost -= card.discountPerPoisonApply2 * Math.floor(this.poisonAppliesThisCombat / 2);
    }
    if (card.staffDiscount && wr.holyStaff) {
      cost -= card.staffDiscount;
    }
    if (card.discountPerSustain2 && this.sustainActionsThisCombat >= 2) {
      cost -= card.discountPerSustain2 * Math.floor(this.sustainActionsThisCombat / 2);
    }
    if (card.discountPerHoly2 && this.holyActionsThisCombat >= 2) {
      cost -= card.discountPerHoly2 * Math.floor(this.holyActionsThisCombat / 2);
    }
    if (card.bowDiscount && wr.bow) {
      cost -= card.bowDiscount;
    }
    if (card.discountPerSniperPrep2 && this.sniperPrepActionsThisCombat >= 2) {
      cost -= card.discountPerSniperPrep2 * Math.floor(this.sniperPrepActionsThisCombat / 2);
    }
    if (card.discountPerRanged2 && this.rangedAttacksThisCombat >= 2) {
      cost -= card.discountPerRanged2 * Math.floor(this.rangedAttacksThisCombat / 2);
    }
    if (card.battleaxeDiscount && wr.bloodAxe) {
      cost -= card.battleaxeDiscount;
    }
    if (card.bloodScytheDiscount && wr.bloodScythe) {
      cost -= card.bloodScytheDiscount;
    }
    if (card.discountPerSelfHarm2 && this.selfHarmCountThisCombat >= 2) {
      cost -= card.discountPerSelfHarm2 * Math.floor(this.selfHarmCountThisCombat / 2);
    }
    if (card.discountPerBloodCycle3 && this.bloodCycleActionsThisCombat >= 3) {
      cost -= card.discountPerBloodCycle3 * Math.floor(this.bloodCycleActionsThisCombat / 3);
    }
    if (card.arcaneStaffDiscount && wr.arcaneStaff) {
      cost -= card.arcaneStaffDiscount;
    }
    if (card.daggerOrbDiscount && wr.daggerOrb) {
      cost -= card.daggerOrbDiscount;
    }
    if (card.discountPerRunesSpent3 && this.runesSpentThisCombat >= 3) {
      cost -= card.discountPerRunesSpent3 * Math.floor(this.runesSpentThisCombat / 3);
    }
    if (card.discountPerRunesGained4 && this.runesGainedThisCombat >= 4) {
      cost -= card.discountPerRunesGained4 * Math.floor(this.runesGainedThisCombat / 4);
    }
    if (this.hasPerk("ks_iron_20_giant_march") && !this.giantMarchDiscountUsedCombat && (card.cost || 0) >= 3) {
      cost -= 1;
    }
    if (this.hasPerk("ks_rogue_30_shadow_sniper") && !this.shadowSniperDiscountUsedCombat && (card.cost || 0) >= 3) {
      cost -= 1;
    }
    if (this.hasPerk("ks_inq_20_solar_zeal") && !this.solarZealDiscountUsedCombat && (card.cost || 0) >= 3) {
      cost -= 1;
    }
    if (this.hasPerk("ks_hunter_30_piercing_eye") && !this.piercingEyeDiscountUsedCombat && (card.cost || 0) >= 3) {
      cost -= 1;
    }
    if (this.hasPerk("ks_blood_20_blood_momentum") && !this.bloodMomentumDiscountUsedCombat && (card.cost || 0) >= 3) {
      cost -= 1;
    }
    if (this.hasPerk("ks_mage_20_leyline_surge") && !this.leylineSurgeDiscountUsedCombat && (card.cost || 0) >= 3) {
      cost -= 1;
    }
    const minFloor = Number.isFinite(card.minDiscountCost) ? card.minDiscountCost : 0;
    return Math.max(minFloor, cost);
  }

  getCardEffectiveRange(card) {
    if (!card || (!card.minRange && !card.maxRange)) {
      return { minRange: 0, maxRange: 0, boosted: false };
    }
    let minRange = card.minRange || 1;
    let maxRange = card.maxRange || minRange;
    let boosted = false;
    const wr = this.weaponResonances || {};
    if (wr.halberd && card.type === "attack") {
      if (card.id === "halberd_sweep" || card.halberdRangeMax) {
        maxRange = Math.max(maxRange, card.halberdRangeMax || 3);
        boosted = true;
      } else if (minRange === 1 && maxRange === 1) {
        maxRange = 2;
        boosted = true;
      }
    }
    if (wr.bloodScythe && card.type === "attack" && minRange === 1 && maxRange === 1) {
      maxRange = 2;
      boosted = true;
    }
    if (wr.holyStaff && card.type === "attack" && card.damageKind === "magic" && maxRange > 0 && maxRange < 4) {
      maxRange = Math.min(4, maxRange + 1);
      boosted = true;
    }
    if (this.nextAttackRangeBonus > 0 && card.type === "attack" && maxRange > 0) {
      maxRange = Math.min(this.maxTile, maxRange + this.nextAttackRangeBonus);
      boosted = true;
    }
    return { minRange, maxRange, boosted };
  }

  getCardEffectiveBlock(card) {
    if (!card || !card.block) return 0;
    const wr = this.weaponResonances || {};
    let bonus = wr.shield || this.player.isShield ? 2 : 0;
    if (wr.maceShield && (card.divineProtection || card.divineProtectionTurns)) bonus += 3;
    if (wr.sword && card.swordBlockBonus) bonus += card.swordBlockBonus;
    bonus += this.perkBonuses.blockCardBonus || 0;
    return card.block + bonus;
  }

  getCardEffectiveHeal(card) {
    if (!card || !card.heal) return 0;
    const wr = this.weaponResonances || {};
    let bonus = wr.holyStaff ? 3 : 0;
    bonus += this.perkBonuses.healCardBonus || 0;
    if (this.hasPerk("ks_inq_10_torch_bearer") && this.run.torch >= 60) bonus += 1;
    return card.heal + bonus;
  }

  isDungeonMonster(enemyUnit) {
    if (!enemyUnit || this.isPvp) return false;
    if (enemyUnit.def && enemyUnit.def.isRival) return false;
    return true;
  }

  getCardResonanceNotes(card) {
    if (!card) return [];
    const notes = [];
    const wr = this.weaponResonances || {};
    const effRange = this.getCardEffectiveRange(card);
    if (effRange.boosted) {
      notes.push(`🪓 할버드 공명: 사거리 ${effRange.minRange}~${effRange.maxRange}칸 확장`);
    }
    if (wr.halberd && card.weaponTag === "halberd") {
      notes.push("🪓 할버드 공명: 피해 +2");
    }
    if (wr.halberd && card.halberdBlockPerHit) {
      notes.push(`🪓 할버드 공명: 적중당 방어 +${card.halberdBlockPerHit}`);
    }
    if (wr.sword && card.weaponTag === "sword") {
      if (card.swordBlockBonus) {
        notes.push(`⚔️ 검술 숙련: 방어도 +${card.swordBlockBonus}`);
      } else if (card.swordPerHitBonus) {
        notes.push(`⚔️ 검술 숙련: 타당 피해 +${card.swordPerHitBonus}`);
      } else if (card.damage) {
        notes.push("⚔️ 검술 숙련: 피해 +2");
      }
    }
    if (card.type === "attack" && (card.cost || 0) >= 2 && ((this.player.heavyWindupDiscount || 0) > 0 || (this.player.heavyWindupBonus || 0) > 0)) {
      notes.push(`🔥 예비 동작: 비용 -${this.player.heavyWindupDiscount || 0} · 피해 +${this.player.heavyWindupBonus || 0}`);
    }
    if ((wr.shield || this.player.isShield) && card.block) {
      notes.push("🛡️ 방패 공명: 방어도 +2");
    }
    if ((wr.shield || this.player.isShield) && card.shieldDiscount) {
      notes.push(`🛡️ 방패 공명: 비용 -${card.shieldDiscount}`);
    }
    if (wr.heavy2h && card.type === "attack" && card.damage && (card.cost || 0) >= 2) {
      notes.push("⚔️ 양손 공명: 고코스트 피해 +25%");
    }
    if (wr.blunt && card.damage && !card.ignoreBlock) {
      notes.push("🔨 둔기 공명: 방어도 50% 관통");
    }
    if (wr.blunt && card.knockback) {
      notes.push("🔨 둔기 공명: 벽 충돌 피해 +4");
    }
    if (wr.dualDaggers && card.type === "attack" && card.damage && (card.cost || 0) <= 1) {
      notes.push("🗡️ 쌍수단검: 0~1코 피해 +1");
    }
    if (wr.daggerCrossbow && card.damage && (card.maxRange || 0) >= 2) {
      notes.push("🏹 견제 조합: 원거리 피해 +2");
    }
    if (wr.daggerCrossbow && (card.type === "move" || card.moveSelf)) {
      notes.push("🏹 견제 조합: 방어 +2 & 다음 공격 +1칸");
    }
    if (wr.rapierCrossbow && (card.poison || card.doublePoisonAll)) {
      notes.push("☠️ 독 조합: 중독 부여 +1");
    }
    if (wr.rapierDagger && card.type === "attack" && card.damage && (card.minRange || 1) <= 2 && (card.maxRange || 1) <= 2) {
      notes.push("🤺 결투 공명: 1~2칸 피해 +1");
    }
    if (wr.rapierDagger && card.type === "defense" && !this.rapierDaggerRiposteUsedTurn) {
      notes.push("🤺 결투 공명: 다음 공격 피해 +3");
    }
    if (card.type === "attack" && (card.cost || 0) <= 1 && (this.player.extraLowCostHits || 0) > 0) {
      notes.push(`🌀 그림자 춤: 타격 +${this.player.extraLowCostHits}회`);
    }
    if (wr.maceShield && card.type === "attack" && card.minRange === 1 && card.maxRange === 1) {
      notes.push("⚜️ 성기사 공명: 1칸 근접 신성 +3 피해");
    }
    if (wr.maceShield && card.smiteTurns) {
      notes.push("⚜️ 성기사 공명: 강타 +1턴 지속");
    }
    if (wr.maceShield && (card.divineProtection || card.divineProtectionTurns)) {
      notes.push("⚜️ 성기사 공명: 신의 가호 방어 +3");
    }
    if (wr.holyStaff && card.type === "attack" && card.damageKind === "magic") {
      notes.push("🪄 성직자 공명: 몬스터 피해 +35%");
    }
    if (wr.holyStaff && card.heal) {
      notes.push("🪄 성직자 공명: 치유 +3");
    }
    if (wr.holyStaff && card.staffDiscount) {
      notes.push(`🪄 성직자 공명: 비용 -${card.staffDiscount}`);
    }
    if (card.discountIfTorchAtLeast && this.run.torch >= card.discountIfTorchAtLeast) {
      notes.push(`☀️ 광명 공명(횃불 ${this.run.torch}%): 비용 -${card.discountIfTorchAmount || 1}`);
    }
    if (card.ignoreBlockIfTorchAtLeast && this.run.torch >= card.ignoreBlockIfTorchAtLeast) {
      notes.push(`🌟 퇴마 광명(횃불 ${this.run.torch}%): 적 방어도 완전 무시`);
    }
    if (card.bonusHitsIfSmite && this.player.smiteBuffTurns > 0) {
      notes.push(`🔨 강타 연계: +${card.bonusHitsIfSmite}타 추가`);
    }
    if (wr.bow && card.type === "attack" && (card.hits || 1) >= 2) {
      notes.push("🏹 활 공명: 연타 타격당 피해 +1");
    }
    if (wr.bow && (card.type === "move" || card.moveSelf)) {
      notes.push("🏹 활 공명: 방어 +2 & 1드로우");
    }
    if (wr.bow && card.bowDiscount) {
      notes.push(`🏹 활 공명: 비용 -${card.bowDiscount}`);
    }
    if (wr.bow && card.drawIfBow) {
      notes.push(`🏹 활 공명: 추가 드로우 +${card.drawIfBow}`);
    }
    if ((this.player.nextRangedExtraHits || 0) > 0 && card.type === "attack" && ((card.maxRange || 0) >= 2 || card.aoeAll)) {
      notes.push(`💨 바람의 시위: 원거리 타격 +${this.player.nextRangedExtraHits}회`);
    }
    if (card.discountIfMarkedEnemiesAtLeast && this.getLivingEnemies().filter((e) => e.mark > 0).length >= card.discountIfMarkedEnemiesAtLeast) {
      notes.push("🎯 다중 표식 연계: 비용 -1");
    }
    if (wr.heavyCrossbow && card.type === "attack" && ((card.maxRange || 0) >= 2 || card.aoeAll)) {
      if (!card.aoeAll && !card.aoeRange) {
        notes.push("🎯 양손석궁: 단일 +3 · 방어 50% 관통");
      } else {
        notes.push("🎯 양손석궁: 원거리 방어 50% 관통");
      }
    }
    if (wr.heavyCrossbow && card.siegeLoadGain) {
      notes.push("🎯 양손석궁: 공성 장전 피해 +10");
    }
    if (wr.bloodAxe && card.hpCost) {
      notes.push("🪓 배틀액스: 체력 소모 -1 & 광폭 +1");
    }
    if (wr.bloodAxe && card.type === "attack" && this.player.hp / Math.max(1, this.player.maxHp) <= 0.6) {
      notes.push("🪓 배틀액스: 저체력 피해 +3");
    }
    if (wr.bloodAxe && card.battleaxeDiscount) {
      notes.push(`🪓 배틀액스: 비용 -${card.battleaxeDiscount}`);
    }
    if (wr.bloodScythe && card.type === "attack" && card.minRange === 1 && card.maxRange === 1) {
      notes.push("🩸 선혈 대낫: 사거리 1~2칸 확장");
    }
    if (wr.bloodScythe && card.bleed) {
      notes.push("🩸 선혈 대낫: 출혈 부여 +1");
    }
    if (wr.bloodScythe && card.lifesteal) {
      notes.push("🩸 선혈 대낫: 흡혈 +20% · 초과 치유 혈막");
    }
    if (wr.bloodScythe && card.bloodScytheDiscount) {
      notes.push(`🩸 선혈 대낫: 비용 -${card.bloodScytheDiscount}`);
    }
    if (card.ignoreBlockIfRageAtLeast && this.player.rage >= card.ignoreBlockIfRageAtLeast) {
      notes.push(`🔥 광폭 ${this.player.rage}: 적 방어도 완전 무시`);
    }
    if (card.discountIfHpPctAtMost && this.player.hp / Math.max(1, this.player.maxHp) <= card.discountIfHpPctAtMost) {
      notes.push("⚡ 배수진(체력 50%↓): 비용 -1 & 방어 +6");
    }
    if (wr.arcaneStaff && card.runeGain) {
      notes.push("🔮 비전 지팡이: 룬 충전 +1 추가");
    }
    if (wr.arcaneStaff && (card.consumeRunes || card.overchargeRunes)) {
      notes.push("🔮 비전 지팡이: 룬 소모/과충전 피해 +25%");
    }
    if (wr.arcaneStaff && card.arcaneStaffDiscount) {
      notes.push(`🔮 비전 지팡이: 비용 -${card.arcaneStaffDiscount}`);
    }
    if (wr.daggerOrb && card.type === "attack" && card.minRange === 1 && (card.maxRange || 0) <= 2) {
      notes.push("🗡️ 마검사 공명: 1~2칸 피해 +2");
    }
    if (wr.daggerOrb && (card.cost || 0) <= 1 && this.daggerOrbRuneProcsTurn < 2) {
      notes.push("🗡️ 마검사 공명: 0~1코 사용 시 룬 +1");
    }
    if (wr.daggerOrb && card.daggerOrbDiscount) {
      notes.push(`🗡️ 마검사 공명: 비용 -${card.daggerOrbDiscount}`);
    }
    if (card.overchargeRunes) {
      const ocNeed = this.getCardEffectiveOverchargeCost(card);
      const ready = this.player.runeCharge >= ocNeed;
      notes.push(ready ? `⚡ 과충전 준비 완료 (룬 ${ocNeed} 소모)` : `과충전 필요: 룬 ${ocNeed} (현재 ${this.player.runeCharge})`);
    }
    if ((this.player.nextRuneAttackBonus || 0) > 0 && card.type === "attack" && (card.consumeRunes || card.overchargeRunes)) {
      notes.push(`💎 공허의 프리즘: 룬 공격 피해 +${this.player.nextRuneAttackBonus}`);
    }
    if (card.discountIfRuneSpentTurn && this.runeSpendEventsThisTurn > 0) {
      notes.push(`🌀 룬 소모 연계: 비용 -${card.discountIfRuneSpentTurn} & 방어 +${card.blockIfRuneSpentTurn || 0}`);
    }
    const effCost = this.getCardEffectiveCost(card);
    if (effCost < (card.cost || 0)) {
      notes.push(`✨ 시너지 할인: ${card.cost} → ${effCost}코스트`);
    }
    return notes;
  }

  isEnemyInCardRange(card, enemyUnit) {
    if (!enemyUnit || !enemyUnit.isAlive()) return false;
    if (card.aoeAll) return true;
    const { minRange, maxRange } = this.getCardEffectiveRange(card);
    const dist = this.distance(enemyUnit);
    if (minRange && dist < minRange) return false;
    if (maxRange && dist > maxRange) return false;
    return true;
  }

  canPlayCard(card, targetUid = null) {
    if (this.status !== "ongoing") return { ok: false, reason: "전투 종료" };
    const effCost = this.getCardEffectiveCost(card);
    if (effCost > this.energy) return { ok: false, reason: `행동력 부족 (필요 ${effCost})` };
    if (card.torchCost && this.run.torch < card.torchCost) {
      return { ok: false, reason: `횃불 부족 (필요 ${card.torchCost}%)` };
    }

    if (card.aoeAll) {
      return this.getLivingEnemies().length > 0
        ? { ok: true }
        : { ok: false, reason: "유효한 대상 없음" };
    }

    const { minRange, maxRange } = this.getCardEffectiveRange(card);
    if (minRange || maxRange) {
      if (targetUid && !card.aoeRange) {
        const target = this.getEnemyByUid(targetUid);
        if (!target || !target.isAlive()) return { ok: false, reason: "유효한 대상 없음" };
        const dist = this.distance(target);
        if (minRange && dist < minRange) {
          return { ok: false, reason: `너무 가까움 (사거리 ${minRange}~${maxRange}칸)` };
        }
        if (maxRange && dist > maxRange) {
          return { ok: false, reason: `사거리 밖 (현재 ${dist}칸 / 필요 ${minRange}~${maxRange}칸)` };
        }
        return { ok: true };
      }

      const alive = this.getLivingEnemies();
      const anyInRange = alive.some((e) => this.isEnemyInCardRange(card, e));
      if (!anyInRange) {
        const ref = this.getTargetEnemy();
        const dist = this.distance(ref);
        if (minRange && dist < minRange) {
          return { ok: false, reason: `너무 가까움 (사거리 ${minRange}~${maxRange}칸)` };
        }
        return { ok: false, reason: `사거리 밖 (현재 ${dist}칸 / 필요 ${minRange}~${maxRange}칸)` };
      }
    }
    return { ok: true };
  }

  getCardPreview(card, targetUid = null) {
    const rangeTiles = [];
    let moveTile = null;
    const p = this.player.pos;
    const target = this.getTargetEnemy(targetUid);
    const ePos = target ? target.pos : 3;
    const dir = ePos >= p ? 1 : -1;

    if (card.moveSelf) {
      const step = card.moveSelf > 0 ? dir : -dir;
      let cur = p;
      for (let i = 0; i < Math.abs(card.moveSelf); i++) {
        const cand = cur + step;
        if (cand < 0 || cand > this.maxTile || this.isTileOccupied(cand, this.player)) break;
        cur = cand;
      }
      if (cur !== p) moveTile = cur;
    }
    if (card.flipBehind && target) {
      const behind = ePos + dir;
      if (behind >= 0 && behind <= this.maxTile && !this.isTileOccupied(behind, this.player)) {
        moveTile = behind;
      }
    }
    if (card.aoeAll) {
      for (let t = 0; t <= this.maxTile; t++) {
        if (t !== p) rangeTiles.push(t);
      }
    } else {
      const { minRange, maxRange } = this.getCardEffectiveRange(card);
      if (minRange && maxRange) {
        for (let t = 0; t <= this.maxTile; t++) {
          const d = Math.abs(t - p);
          if (d >= minRange && d <= maxRange) rangeTiles.push(t);
        }
      }
    }
    const livingEnemyPositions = this.getLivingEnemies().map((en) => en.pos);
    return {
      rangeTiles,
      moveTile,
      enemyHit: livingEnemyPositions.some((pos) => rangeTiles.includes(pos))
    };
  }

  moveUnit(unit, targetUnit, deltaTowardTarget) {
    if (!unit || !targetUnit) return 0;
    const dir = targetUnit.pos >= unit.pos ? 1 : -1;
    const step = deltaTowardTarget > 0 ? dir : -dir;
    let moved = 0;
    for (let i = 0; i < Math.abs(deltaTowardTarget); i++) {
      const next = unit.pos + step;
      if (next < 0 || next > this.maxTile || this.isTileOccupied(next, unit)) break;
      unit.pos = next;
      moved++;
    }
    return moved;
  }

  pushOrPullEnemy(targetEnemy, amountAway, card = null) {
    if (!targetEnemy || !targetEnemy.isAlive()) return { wallHit: false, extraDamage: 0 };
    const awayDir = targetEnemy.pos >= this.player.pos ? 1 : -1;
    const step = amountAway > 0 ? awayDir : -awayDir;
    const steps = Math.abs(amountAway);
    let wallHit = false;

    for (let i = 0; i < steps; i++) {
      const next = targetEnemy.pos + step;
      if (next < 0 || next > this.maxTile) {
        wallHit = true;
        break;
      }
      if (this.isTileOccupied(next, targetEnemy)) {
        if (next !== this.player.pos) wallHit = true;
        break;
      }
      targetEnemy.pos = next;
    }

    let extra = 0;
    if (wallHit) {
      const wr = this.weaponResonances || {};
      const perkWall = this.perkBonuses.wallCrashBonus || 0;
      const baseWall = 5 + ((card && card.wallBonusDamage) || 0) + (wr.blunt ? 4 : 0) + perkWall;
      extra += baseWall;
      this.addLog(`벽 충돌! ${targetEnemy.name}에게 추가 피해 ${baseWall}${wr.blunt ? " (둔기 +4)" : ""}${perkWall > 0 ? ` (퍽 +${perkWall})` : ""}`);
      if (card && card.wallWeak && targetEnemy.isAlive()) {
        targetEnemy.weak += card.wallWeak;
        this.addLog(`벽면 충격! ${targetEnemy.name} 약화 +${card.wallWeak}턴`);
      }
      if (this.hasPerk("ks_iron_10_wall_crush")) {
        this.deck.draw(1);
        if (targetEnemy.isAlive()) targetEnemy.weak += 1;
        this.addLog("🔨 파쇄의 일격 발동! 카드 1장 드로우 + 약화 1턴");
      }
    }
    if (this.hasInscription("insc_wall_crusher")) {
      extra += 5;
      this.addLog("충격파 각인! 강제 이동 추가 피해 5");
    }
    if (amountAway > 0 && this.hasPerk("ks_hunter_10_trap_master")) {
      extra += 3;
      this.player.gainBlock(2);
      this.blockGainCountThisTurn += 1;
      this.addLog("🪤 덫 전문가 발동! 넉백 추가 피해 +3 & 방어도 +2");
    }
    if (amountAway > 0 && this.hasPerk("ks_mage_20_void_barrier")) {
      this.gainRunes(1, "🕳️ 공허의 반발");
      this.player.gainBlock(2);
      this.blockGainCountThisTurn += 1;
      this.addLog("🕳️ 공허의 반발! 넉백 방어도 +2");
    }
    if (extra > 0) targetEnemy.takeDamage(extra);
    return { wallHit, extraDamage: extra };
  }

  /**
   * 카드 조준 시 실제 전투 공식과 동일한 비파괴(non-mutating) 예상 피해 시뮬레이터 (v1.10)
   * - 완력/영력 · 힘 · 광폭 · 강타 · 은신 · 표식 · 무기 공명 · 과충전/룬 소모 · 방어 관통 · 적 갑주/항마 · 적 방어도 · 다단 연타 · 폭발 추가피해 모두 반영
   */
  estimateCardDamagePreview(card, targetUid = null) {
    if (!card) return null;
    const hasAnyDmg = Boolean(
      card.damage ||
      card.burnDetonateMult ||
      card.burnDetonateAllMult ||
      card.detonatePoisonAll ||
      card.missingHpPctDamage
    );
    if (!hasAnyDmg) return null;

    let target = this.getTargetEnemy(targetUid);
    if ((card.minRange || card.maxRange) && !targetUid && target && !this.isEnemyInCardRange(card, target)) {
      const inRange = this.getLivingEnemies().find((e) => this.isEnemyInCardRange(card, e));
      if (inRange) target = inRange;
    }

    // 이동 / 배후 침투 시뮬레이션 (실제 상태 불변)
    let simPlayerPos = this.player.pos;
    let simIsBackstab = false;
    let simMovedBefore = Boolean(this.movedThisTurn);
    let simPlayerHp = this.player.hp;
    let simPlayerBlock = this.player.block;
    let simPlayerStrength = this.player.strength || 0;
    let simPlayerRage = this.player.rage || 0;
    let simSmiteTurns = this.player.smiteBuffTurns || 0;
    let simSmiteBonus = this.player.smiteBuffBonus || 0;
    let simRunes = this.player.runeCharge || 0;
    let simSustainCount = this.sustainActionsThisCombat || 0;

    const wr = this.weaponResonances || {};
    if (card.hpCost) {
      const effCostHp = wr.bloodAxe ? Math.max(1, card.hpCost - 1) : card.hpCost;
      simPlayerHp = Math.max(1, simPlayerHp - effCostHp);
      if (wr.bloodAxe) simPlayerRage = Math.min(this.player.maxRage || 8, simPlayerRage + 1);
      if ((this.perkBonuses.selfHarmBlockBonus || 0) > 0) simPlayerBlock += this.perkBonuses.selfHarmBlockBonus;
      if ((this.player.permSelfHarmBlock || 0) > 0) simPlayerBlock += this.player.permSelfHarmBlock;
    }
    if (card.moveSelf && target) {
      const dir = target.pos >= simPlayerPos ? 1 : -1;
      const step = card.moveSelf > 0 ? dir : -dir;
      for (let i = 0; i < Math.abs(card.moveSelf); i++) {
        const next = simPlayerPos + step;
        if (next < 0 || next > this.maxTile) break;
        if (this.enemies.some((e) => e.isAlive() && e.pos === next)) break;
        simPlayerPos = next;
      }
      if (simPlayerPos !== this.player.pos) simMovedBefore = true;
    }
    if (card.flipBehind && target) {
      const dir = target.pos >= simPlayerPos ? 1 : -1;
      const behind = target.pos + dir;
      if (behind >= 0 && behind <= this.maxTile && !this.enemies.some((e) => e.isAlive() && e.pos === behind)) {
        simPlayerPos = behind;
        simIsBackstab = true;
        simMovedBefore = true;
      }
    }
    if (card.block) {
      simPlayerBlock += this.getCardEffectiveBlock(card);
      simSustainCount += 1;
    }
    if (card.strength) simPlayerStrength += card.strength;
    if (card.rageGain) simPlayerRage = Math.min(this.player.maxRage || 8, simPlayerRage + card.rageGain);
    if (card.smiteTurns && card.smiteDamage) {
      simSmiteTurns += card.smiteTurns + (wr.maceShield ? 1 : 0);
      simSmiteBonus = Math.max(simSmiteBonus, card.smiteDamage);
    }
    if (card.runeGain && !card.overchargeRunes) {
      simRunes += card.runeGain + (wr.arcaneStaff ? 1 : 0);
    }

    const simDist = (en) => Math.abs(simPlayerPos - en.pos);
    const isAoeCard = Boolean(card.aoeAll || card.aoeRange);
    const affectedEnemies = card.aoeAll
      ? this.getLivingEnemies()
      : card.aoeRange
      ? this.getLivingEnemies().filter((e) => {
          const r = this.getCardEffectiveRange(card);
          const d = simDist(e);
          return (!r.minRange || d >= r.minRange) && (!r.maxRange || d <= r.maxRange);
        })
      : target && target.isAlive()
      ? [target]
      : [];

    if (affectedEnemies.length === 0) return null;

    // 타격 수 및 과충전/룬/핵심퍽 시뮬레이션
    let hits = Math.max(1, card.hits || 1);
    const prevLowCostCount = this.lowCostPlayedThisTurn || 0;
    const prevRangedAttacksTurn = this.rangedAttacksThisTurn || 0;
    if (card.bonusHitsPerLowCost && prevLowCostCount > 0) {
      hits += Math.min(card.maxBonusHits || 2, prevLowCostCount * card.bonusHitsPerLowCost);
    }
    if (card.bonusHitsIfMovedTurn && simMovedBefore) {
      hits += card.bonusHitsIfMovedTurn;
    }
    if ((card.cost || 0) <= 1 && (this.player.extraLowCostHits || 0) > 0) {
      hits += this.player.extraLowCostHits;
    }
    if (card.bonusHitsIfSmite && simSmiteTurns > 0) {
      hits += card.bonusHitsIfSmite;
    }
    if (card.bonusHitsPerRangedTurn && prevRangedAttacksTurn > 0) {
      hits += Math.min(card.maxBonusRangedHits || 2, prevRangedAttacksTurn * card.bonusHitsPerRangedTurn);
    }
    if (((card.maxRange || 0) >= 2 || card.aoeAll) && (this.player.nextRangedExtraHits || 0) > 0) {
      hits += this.player.nextRangedExtraHits;
    }

    let extraRuneDmg = 0;
    let overchargePerHitBonus = 0;
    let overchargeIgnoreBlock = false;
    let overchargeTriggered = false;
    const runeMult = (wr.arcaneStaff ? 1.25 : 1.0) + ((this.perkBonuses.runeSpendDmgPct || 0) / 100);
    const infiniteWellPierce = Boolean(
      this.hasPerk("ks_mage_30_infinite_well") &&
      (card.damageKind === "magic" || card.type === "skill") &&
      simRunes >= 8
    );

    const effOcCost = this.getCardEffectiveOverchargeCost(card);
    if (card.overchargeRunes && simRunes >= effOcCost) {
      simRunes = Math.max(0, simRunes - effOcCost);
      overchargeTriggered = true;
      if (card.overchargeExtraHits) hits += card.overchargeExtraHits;
      if (card.overchargeDamage) overchargePerHitBonus += Math.round(card.overchargeDamage * runeMult);
      if (card.overchargeFlatBonus) extraRuneDmg += Math.round(card.overchargeFlatBonus * runeMult);
      if (card.overchargeIgnoreBlock) overchargeIgnoreBlock = true;
    }
    if (card.consumeRunes && simRunes > 0) {
      extraRuneDmg += Math.round(simRunes * card.consumeRunes * runeMult);
      simRunes = 0;
    }
    if ((overchargeTriggered || (card.consumeRunes && extraRuneDmg > 0)) && (this.player.nextRuneAttackBonus || 0) > 0) {
      extraRuneDmg += this.player.nextRuneAttackBonus;
    }

    const steelJudgeActive = Boolean(
      this.hasPerk("ks_iron_30_steel_judge") && !this.steelJudgeUsedTurn && simPlayerBlock >= 15
    );
    if (steelJudgeActive) extraRuneDmg += 6;
    const shadowSniperActive = Boolean(
      this.hasPerk("ks_rogue_30_shadow_sniper") && !this.shadowSniperUsedTurn && ((card.maxRange || 0) >= 2 || Boolean(card.aoeAll))
    );
    const piercingEyeActive = Boolean(
      this.hasPerk("ks_hunter_30_piercing_eye") &&
      !this.piercingEyeUsedTurn &&
      !isAoeCard &&
      affectedEnemies.length === 1 &&
      simDist(affectedEnemies[0]) >= 3
    );
    const rageUnleashedActive = Boolean(
      this.hasPerk("ks_blood_30_rage_unleashed") && !this.rageUnleashedUsedTurn && simPlayerRage >= 6
    );
    if (rageUnleashedActive) extraRuneDmg += 5;
    const wrathAvatarActive = Boolean(
      this.hasPerk("ks_inq_30_wrath_avatar") && !this.wrathAvatarUsedTurn && simSmiteTurns > 0
    );

    const isMagicDmg = card.damageKind === "magic" || card.type === "skill";
    const armorPenFrac = !isMagicDmg ? Math.min(0.6, (wr.armorPenPct || 0) / 100) : 0;

    let simStealth = this.player.stealth || 0;
    let simDoubleNext = Boolean(this.player.doubleNextAttack);
    let simBonusNext = (this.player.bonusNextAttack || 0) + (card.hpCost && (this.player.permSelfHarmNextAtk || 0) > 0 ? this.player.permSelfHarmNextAtk : 0);
    let simNextPct = this.player.nextAttackPctBonus || 0;
    let simRelentlessUsed = Boolean(this.relentlessMarkUsedTurn);
    let simPvpTurnDmg = this.pvpTurnDmgDealt || 0;

    const results = [];

    for (const en of affectedEnemies) {
      if (!en.isAlive()) continue;
      const dist = simDist(en);
      let simHp = en.hp;
      let simBlock = en.block || 0;
      let simMark = (en.mark || 0) + (card.mark || 0);
      let simWeak = (en.weak || 0) + (card.weak || 0) + (card.weakIfDistAtLeast && dist >= card.weakIfDistAtLeast ? 1 : 0);
      let simPoison = en.poison || 0;
      let simBurn = en.burn || 0;
      let simBleed = en.bleed || 0;
      const wasAlreadyPoisoned = simPoison > 0;

      if (card.shatterEnemyBlock && simBlock > 0) simBlock = 0;
      const isRangedCard = (card.maxRange || 0) >= 2 || Boolean(card.aoeAll) || dist >= 2;
      const usedSiegeLoadHere = Boolean(isRangedCard && (this.player.siegeLoad || 0) > 0);
      if (usedSiegeLoadHere && card.bonusIfSiegeLoadedShatter && simBlock > 0) simBlock = 0;

      const baseResist = isMagicDmg ? en.wardRating : en.armorRating;
      const effResist = isMagicDmg ? baseResist : Math.round(baseResist * (1 - armorPenFrac));
      const execIgnore = Boolean(card.executeIgnoreBlockPct && simHp / Math.max(1, en.maxHp) <= card.executeIgnoreBlockPct);
      const torchIgnoreBlock = Boolean(card.ignoreBlockIfTorchAtLeast && this.run.torch >= card.ignoreBlockIfTorchAtLeast);
      const rageIgnoreBlock = Boolean(card.ignoreBlockIfRageAtLeast && simPlayerRage >= card.ignoreBlockIfRageAtLeast);
      const effIgnoreBlock = Boolean(
        card.ignoreBlock ||
        torchIgnoreBlock ||
        rageIgnoreBlock ||
        usedSiegeLoadHere ||
        execIgnore ||
        overchargeIgnoreBlock ||
        steelJudgeActive ||
        shadowSniperActive ||
        wrathAvatarActive ||
        piercingEyeActive ||
        rageUnleashedActive ||
        infiniteWellPierce
      );
      const blockPenPct = effIgnoreBlock
        ? 1
        : !isMagicDmg && (wr.blunt || (wr.rapierCrossbow && wasAlreadyPoisoned) || (wr.heavyCrossbow && isRangedCard))
        ? 0.5
        : 0;

      let totalMitDmg = 0;
      let totalHpLoss = 0;
      let totalBlocked = 0;
      let lastReducedPct = 0;
      const hitDamages = [];

      const applySimHit = (rawFinalDmg, ignoreBlk, penPct) => {
        if (rawFinalDmg <= 0) return { hpLoss: 0, blocked: 0 };
        if (ignoreBlk) {
          const loss = Math.min(simHp, rawFinalDmg);
          simHp = Math.max(0, simHp - rawFinalDmg);
          return { hpLoss: rawFinalDmg, actualLoss: loss, blocked: 0 };
        }
        let blocked = 0;
        if (penPct > 0 && simBlock > 0) {
          const blockable = Math.max(0, rawFinalDmg - Math.round(rawFinalDmg * penPct));
          blocked = Math.min(simBlock, blockable);
        } else {
          blocked = Math.min(simBlock, rawFinalDmg);
        }
        simBlock = Math.max(0, simBlock - blocked);
        const hpLoss = Math.max(0, rawFinalDmg - blocked);
        simHp = Math.max(0, simHp - hpLoss);
        return { hpLoss, blocked };
      };

      if (card.damage) {
        for (let h = 0; h < hits && simHp > 0; h++) {
          let dmg = card.damage || 0;
          const wasStealth = simStealth > 0;
          const wasMarked = simMark > 0;

          if (simPlayerStrength > 0) dmg += simPlayerStrength * (card.strengthMult || 1);
          if (simSmiteTurns > 0 && simSmiteBonus > 0) {
            dmg += simSmiteBonus + (this.perkBonuses.smiteExtraDamage || 0);
          }
          if (simPlayerRage > 0) dmg += simPlayerRage * (card.rageMult || 1);
          if (h === 0 && card.missingHpPctBonus) {
            const missingPct = Math.max(0, 1 - simPlayerHp / Math.max(1, this.player.maxHp));
            const steps = Math.floor(missingPct * 10);
            const addM = Math.min(card.maxMissingHpBonus || 10, steps * card.missingHpPctBonus);
            if (addM > 0) dmg += addM;
          }
          if (h === 0 && card.missingHpHalfBonus) {
            const missingHp = Math.max(0, this.player.maxHp - simPlayerHp);
            if (missingHp > 0) dmg += Math.round(missingHp * 0.5);
          }
          if (h === 0 && card.blockDamage && simPlayerBlock > 0) dmg += simPlayerBlock;
          if (h === 0 && card.blockDamageMult && simPlayerBlock > 0) dmg += Math.round(simPlayerBlock * card.blockDamageMult);
          if (h === 0 && card.thornsDamageMult && (this.player.thorns || 0) > 0) dmg += Math.round(this.player.thorns * card.thornsDamageMult);
          if (h === 0 && card.bonusDamageIfWeak && simWeak > 0) dmg += card.bonusDamageIfWeak;
          if (h === 0 && card.type === "attack" && (card.cost || 0) >= 2 && (this.player.heavyWindupBonus || 0) > 0) {
            dmg += this.player.heavyWindupBonus;
          }
          if (wr.halberd && card.weaponTag === "halberd") dmg += 2;
          if (wr.sword && card.weaponTag === "sword") {
            if (card.swordPerHitBonus) dmg += card.swordPerHitBonus;
            else if (h === 0) dmg += 2;
          }
          if (h === 0 && card.bonusDamageIfAdjacent && dist <= 1) dmg += card.bonusDamageIfAdjacent;
          if (h === 0 && card.bonusDamageIfDistAtLeast && dist >= card.bonusDamageIfDistAtLeast) {
            dmg += card.bonusDamageIfDistAmount || 4;
          }
          if (h === 0 && card.bleedDamageBonusMax && simBleed > 0) {
            dmg += Math.min(card.bleedDamageBonusMax, simBleed);
          }
          if ((this.run.trainingAttackBonus || 0) > 0 && card.type === "attack") dmg += this.run.trainingAttackBonus;
          if (this.hasInscription("insc_heavy_momentum") && card.type === "attack" && (card.cost || 0) >= 2) dmg += 3;
          if (h === 0 && card.burnDamageBonus && simBurn > 0) dmg += simBurn;
          if (h === 0 && card.bonusDamageIfTorchAtLeast && this.run.torch >= card.bonusDamageIfTorchAtLeast) {
            dmg += card.bonusDamageIfTorchAmount || 3;
          }
          if (h === 0 && card.bonusDamagePerSustainAction && simSustainCount > 0) {
            dmg += Math.min(card.maxSustainActionBonus || 10, simSustainCount * card.bonusDamagePerSustainAction);
          }
          if (h === 0 && extraRuneDmg > 0) dmg += extraRuneDmg;
          if (overchargePerHitBonus > 0) dmg += overchargePerHitBonus;
          if (simBonusNext > 0) {
            dmg += simBonusNext;
            simBonusNext = 0;
          }
          if (this.hideout.bonusAttackDamage > 0) dmg += this.hideout.bonusAttackDamage;
          if (isMagicDmg) {
            if ((this.equipStats.skillBonus || 0) > 0) dmg += this.equipStats.skillBonus;
            if ((this.perkBonuses.magicDamageBonus || 0) > 0) dmg += this.perkBonuses.magicDamageBonus;
          } else {
            if ((this.equipStats.attackBonus || 0) > 0) dmg += this.equipStats.attackBonus;
          }
          if (wasStealth && card.stealthBonus) dmg += card.stealthBonus;
          if (!wasStealth && simIsBackstab && card.backstabBonus) dmg += card.backstabBonus;
          if (wasMarked && card.markBonus) dmg += card.markBonus;
          if (wr.dualDaggers && card.type === "attack" && (card.cost || 0) <= 1) dmg += 1;
          if (wr.rapierDagger && card.type === "attack" && dist >= 1 && dist <= 2) dmg += 1;
          if (h === 0 && card.bonusDamagePerCardPlayedTurn) {
            const priorCards = Math.max(0, this.cardsPlayedThisTurn || 0);
            dmg += Math.min(card.maxCardPlayedBonus || 8, priorCards * card.bonusDamagePerCardPlayedTurn);
          }
          if (h === 0 && card.bonusDamageIfMovedTurn && this.movedThisTurn) dmg += card.bonusDamageIfMovedTurn;
          if (wr.daggerCrossbow && (dist >= 2 || (card.maxRange || 0) >= 2)) dmg += 2;
          if (wr.maceShield && card.type === "attack" && dist === 1) dmg += 3;
          if (wr.daggerOrb && card.type === "attack" && dist >= 1 && dist <= 2) dmg += 2;
          if (this.hasPerk("ks_mage_10_spellblade_tempo") && card.type === "attack" && dist >= 1 && dist <= 2) dmg += 2;
          if (this.hasPerk("ks_mage_10_staff_flow") && isMagicDmg && dist >= 3) dmg += 3;
          if (card.monsterBonus && this.isDungeonMonster(en)) dmg += card.monsterBonus;
          const isRangedAtk = card.type === "attack" && (dist >= 2 || (card.maxRange || 0) >= 2 || Boolean(card.aoeAll));
          const isSingleTargetCard = !card.aoeAll && !card.aoeRange;
          if (isRangedAtk && (this.player.permRangedBonus || 0) > 0) dmg += this.player.permRangedBonus;
          if (wr.bow && card.type === "attack" && (card.hits || 1) >= 2) dmg += 1;
          if (h === 0 && wr.heavyCrossbow && isRangedAtk && isSingleTargetCard) dmg += 3;
          if (h === 0 && wr.heavyCrossbow && wasMarked) dmg += 3;
          if (isRangedAtk && (this.perkBonuses.rangedBonusDamage || 0) > 0) dmg += this.perkBonuses.rangedBonusDamage;
          if (wasMarked && (this.perkBonuses.markBonusDamage || 0) > 0) dmg += this.perkBonuses.markBonusDamage;
          if (h === 0 && isRangedAtk && (this.player.siegeLoad || 0) > 0) {
            dmg += (wr.heavyCrossbow ? 10 : 8) + (this.perkBonuses.siegeLoadBonusDamage || 0);
          }
          if ((this.perkBonuses.heavyAttackBonus || 0) > 0 && card.type === "attack" && (card.cost || 0) >= 2) {
            dmg += this.perkBonuses.heavyAttackBonus;
          }
          if (!this.player.isShield && (this.hasPerk("ks_iron_20_unshielded_frenzy") || this.hasPerk("ks_blood_10_berserk_rush"))) dmg += 2;
          if (this.hasPerk("ks_iron_10_polearm") && dist >= 2) dmg += 3;
          if (this.hasPerk("ks_rogue_10_backstab") && (simIsBackstab || wasStealth)) dmg += 4;
          if ((this.perkBonuses.ambushBonusDamage || 0) > 0 && (simIsBackstab || wasStealth)) dmg += this.perkBonuses.ambushBonusDamage;
          if ((this.perkBonuses.poisonBonusDamage || 0) > 0 && simPoison > 0) dmg += this.perkBonuses.poisonBonusDamage;
          if ((this.perkBonuses.burnBonusDamage || 0) > 0 && simBurn > 0) dmg += this.perkBonuses.burnBonusDamage;
          if (this.hasPerk("ks_rogue_10_dark_eyes") && this.run.torch <= 30) dmg += 3;
          if (this.hasPerk("ks_hunter_10_deadeye") && dist >= 3) dmg += 4;
          if (this.hasPerk("ks_blood_10_blood_tithe") && simPlayerHp / Math.max(1, this.player.maxHp) <= 0.6) dmg += 4;
          if (wr.bloodAxe && card.type === "attack" && simPlayerHp / Math.max(1, this.player.maxHp) <= 0.6) dmg += 3;
          if (card.bleedTargetBonus && simBleed > 0) dmg += card.bleedTargetBonus;
          if ((this.perkBonuses.bleedBonusDamage || 0) > 0 && simBleed > 0) dmg += this.perkBonuses.bleedBonusDamage;
          if (this.hasInscription("insc_blood_edge")) dmg += 2;

          if (wasStealth) {
            dmg = Math.round(dmg * 1.5);
            simStealth = Math.max(0, simStealth - 1);
          }
          if (wasMarked) {
            dmg = Math.round(dmg * 1.5);
            if (!card.preserveMarkOnHit) {
              if (this.hasPerk("ks_hunter_30_relentless_mark") && !simRelentlessUsed) {
                simRelentlessUsed = true;
              } else {
                simMark = Math.max(0, simMark - 1);
              }
            }
          }
          if (wr.heavy2h && card.type === "attack" && (card.cost || 0) >= 2) dmg = Math.round(dmg * 1.25);
          if (card.smiteMult && simSmiteTurns > 0) dmg = Math.round(dmg * card.smiteMult);
          if (wr.holyStaff && isMagicDmg && this.isDungeonMonster(en)) dmg = Math.round(dmg * 1.35);
          if (simDoubleNext) {
            dmg *= 2;
            simDoubleNext = false;
          }
          if (h === 0 && simNextPct > 0) {
            dmg += Math.max(4, Math.round(dmg * simNextPct));
            simNextPct = 0;
          }
          if ((this.player.weak || 0) > 0) dmg = Math.max(1, Math.round(dmg * 0.75));
          if (this.isPvp) {
            dmg = Math.max(1, Math.round(dmg * 0.6));
            const cap = Math.round(en.maxHp * 0.45);
            if (simPvpTurnDmg + dmg > cap) {
              const normalPart = Math.max(0, cap - simPvpTurnDmg);
              const excessPart = dmg - normalPart;
              dmg = Math.max(1, normalPart + Math.round(excessPart * 0.4));
            }
          }

          const mit = applyDamageReduction(dmg, effResist);
          lastReducedPct = mit.reducedPct || 0;
          const res = applySimHit(mit.finalDamage, effIgnoreBlock, blockPenPct);
          if (this.isPvp) simPvpTurnDmg += res.hpLoss;
          totalMitDmg += mit.finalDamage;
          totalHpLoss += res.hpLoss;
          totalBlocked += res.blocked;
          hitDamages.push(mit.finalDamage);

          // 매 타격 독·화상·출혈 부여 반영 (후속 폭발 시뮬레이션 정확도 향상)
          const addP = (card.poison || 0) + (this.player.poisonCoat || 0) + (this.player.permPoisonCoat || 0) + (wr.rapierCrossbow ? 1 : 0);
          if (addP > 0 && simHp > 0) simPoison += addP;
          if (card.burn && simHp > 0) simBurn += card.burn + (this.hasPerk("ks_inq_10_sanctified_ash") ? 1 : 0);
          if (h === 0 && card.bleed && simHp > 0) simBleed += card.bleed + (wr.bloodScythe ? 1 : 0);
        }

        // 공격 후 추가 방어 무시 피해 (출혈 폭발 · 신성 추가 · 성전사의 일격 · 독소 파열)
        if (card.bleedBurstMax && simHp > 0 && simBleed > 0) {
          let bDmg = Math.min(card.bleedBurstMax, simBleed);
          if (this.isPvp) bDmg = Math.max(1, Math.round(bDmg * 0.6));
          const r = applySimHit(bDmg, true, 1);
          totalMitDmg += bDmg;
          totalHpLoss += r.hpLoss;
        }
        if (card.holyBonusDamage && simHp > 0) {
          let hEx = card.holyBonusDamage + (wr.maceShield ? 3 : 0);
          if (this.isPvp) hEx = Math.max(1, Math.round(hEx * 0.6));
          const r = applySimHit(hEx, true, 1);
          totalMitDmg += hEx;
          totalHpLoss += r.hpLoss;
        }
        if (this.hasPerk("ks_inq_10_crusader_blow") && simSmiteTurns > 0 && dist === 1 && simHp > 0) {
          const cbEx = this.isPvp ? 2 : 3;
          const r = applySimHit(cbEx, true, 1);
          totalMitDmg += cbEx;
          totalHpLoss += r.hpLoss;
        }
        if (card.detonatePoison && simHp > 0 && simPoison > 0) {
          let pB = Math.round(simPoison * card.detonatePoison);
          if (this.isPvp) pB = Math.max(1, Math.round(pB * 0.6));
          const r = applySimHit(pB, true, 1);
          totalMitDmg += pB;
          totalHpLoss += r.hpLoss;
        }
      } else {
        if (card.poison) simPoison += card.poison + (wr.rapierCrossbow ? 1 : 0);
        if (card.burn) simBurn += card.burn + (this.hasPerk("ks_inq_10_sanctified_ash") ? 1 : 0);
      }

      if (card.doublePoisonAll || card.doublePoison) simPoison *= 2;
      if (card.detonatePoisonAll && simHp > 0 && simPoison > 0) {
        let pB = simPoison;
        if (this.isPvp) pB = Math.max(1, Math.round(pB * 0.6));
        const r = applySimHit(pB, true, 1);
        totalMitDmg += pB;
        totalHpLoss += r.hpLoss;
      }
      if (card.doubleBurn) simBurn *= 2;
      if ((card.burnDetonateMult || card.burnDetonateAllMult) && simHp > 0 && simBurn > 0) {
        const mult = card.burnDetonateMult || card.burnDetonateAllMult;
        let bB = Math.max(1, Math.round(simBurn * mult));
        if (this.isPvp) bB = Math.max(1, Math.round(bB * 0.6));
        const r = applySimHit(bB, true, 1);
        totalMitDmg += bB;
        totalHpLoss += r.hpLoss;
      }
      if (card.missingHpPctDamage && simHp > 0) {
        const missing = Math.max(0, this.player.maxHp - simPlayerHp);
        let rawB = Math.min(card.maxDamage || 14, Math.max(card.minDamage || 5, Math.round(missing * card.missingHpPctDamage)));
        if (this.isPvp) rawB = Math.max(1, Math.round(rawB * 0.6));
        const r = applySimHit(rawB, true, 1);
        totalMitDmg += rawB;
        totalHpLoss += r.hpLoss;
      }

      results.push({
        uid: en.uid,
        name: en.name,
        curHp: en.hp,
        maxHp: en.maxHp,
        curBlock: en.block || 0,
        hits: hitDamages.length || 1,
        hitDamages,
        totalDmg: totalMitDmg,
        totalHpLoss,
        totalBlocked,
        afterHp: simHp,
        lethal: simHp <= 0,
        ignoreBlock: effIgnoreBlock,
        reducedPct: lastReducedPct,
        isMagic: isMagicDmg,
        overchargeTriggered
      });
    }

    if (results.length === 0) return null;
    return {
      isAoe: isAoeCard,
      primary: results[0],
      targets: results
    };
  }

  calcPlayerDamage(card, targetEnemy, isBackstab = false, hitIdx = 0, extraRuneDmg = 0, perHitBonus = 0) {
    let dmg = card.damage || 0;
    const wasStealth = this.player.stealth > 0;
    const wasMarked = targetEnemy && targetEnemy.mark > 0;
    const dist = this.distance(targetEnemy);

    const wr = this.weaponResonances || {};
    if (this.player.strength > 0) dmg += this.player.strength * (card.strengthMult || 1);
    if (this.player.smiteBuffTurns > 0 && this.player.smiteBuffBonus > 0) {
      dmg += this.player.smiteBuffBonus + (this.perkBonuses.smiteExtraDamage || 0);
    }
    if (this.player.rage > 0) {
      dmg += this.player.rage * (card.rageMult || 1);
    }
    if (hitIdx === 0 && card.missingHpPctBonus) {
      const missingPct = Math.max(0, 1 - this.player.hp / Math.max(1, this.player.maxHp));
      const steps = Math.floor(missingPct * 10);
      const addM = Math.min(card.maxMissingHpBonus || 10, steps * card.missingHpPctBonus);
      if (addM > 0) dmg += addM;
    }
    if (hitIdx === 0 && card.missingHpHalfBonus) {
      const missingHp = Math.max(0, this.player.maxHp - this.player.hp);
      if (missingHp > 0) dmg += Math.round(missingHp * 0.5);
    }
    if (hitIdx === 0 && card.blockDamage && this.player.block > 0) {
      dmg += this.player.block;
    }
    if (hitIdx === 0 && card.blockDamageMult && this.player.block > 0) {
      dmg += Math.round(this.player.block * card.blockDamageMult);
    }
    if (hitIdx === 0 && card.thornsDamageMult && this.player.thorns > 0) {
      dmg += Math.round(this.player.thorns * card.thornsDamageMult);
    }
    if (hitIdx === 0 && card.bonusDamageIfWeak && targetEnemy && targetEnemy.weak > 0) {
      dmg += card.bonusDamageIfWeak;
    }
    if (hitIdx === 0 && card.type === "attack" && (card.cost || 0) >= 2 && (this.player.heavyWindupBonus || 0) > 0) {
      dmg += this.player.heavyWindupBonus;
    }
    if (wr.halberd && card.weaponTag === "halberd") {
      dmg += 2;
    }
    if (wr.sword && card.weaponTag === "sword") {
      if (card.swordPerHitBonus) {
        dmg += card.swordPerHitBonus;
      } else if (hitIdx === 0) {
        dmg += 2;
      }
    }
    if (hitIdx === 0 && card.bonusDamageIfAdjacent && dist <= 1) {
      dmg += card.bonusDamageIfAdjacent;
    }
    if (hitIdx === 0 && card.bonusDamageIfDistAtLeast && dist >= card.bonusDamageIfDistAtLeast) {
      dmg += card.bonusDamageIfDistAmount || 4;
    }
    if (hitIdx === 0 && card.bleedDamageBonusMax && targetEnemy && targetEnemy.bleed > 0) {
      dmg += Math.min(card.bleedDamageBonusMax, targetEnemy.bleed);
    }
    if ((this.run.trainingAttackBonus || 0) > 0 && card.type === "attack") {
      dmg += this.run.trainingAttackBonus;
    }
    if (this.hasInscription("insc_heavy_momentum") && card.type === "attack" && (card.cost || 0) >= 2) {
      dmg += 3;
    }
    if (hitIdx === 0 && card.burnDamageBonus && targetEnemy && targetEnemy.burn > 0) {
      dmg += targetEnemy.burn;
      this.addLog(`화상 심판! 추가 피해 +${targetEnemy.burn}`);
    }
    if (hitIdx === 0 && card.bonusDamageIfTorchAtLeast && this.run.torch >= card.bonusDamageIfTorchAtLeast) {
      dmg += card.bonusDamageIfTorchAmount || 3;
    }
    if (hitIdx === 0 && card.bonusDamagePerSustainAction && this.sustainActionsThisCombat > 0) {
      const sAdd = Math.min(card.maxSustainActionBonus || 10, this.sustainActionsThisCombat * card.bonusDamagePerSustainAction);
      if (sAdd > 0) dmg += sAdd;
    }
    if (hitIdx === 0 && extraRuneDmg > 0) {
      dmg += extraRuneDmg;
    }
    if (perHitBonus > 0) {
      dmg += perHitBonus;
    }
    if (this.player.bonusNextAttack > 0) {
      dmg += this.player.bonusNextAttack;
      this.player.bonusNextAttack = 0;
    }
    if (this.hideout.bonusAttackDamage > 0) dmg += this.hideout.bonusAttackDamage;
    const isMagicCard = card.damageKind === "magic" || card.type === "skill";
    if (isMagicCard) {
      if ((this.equipStats.skillBonus || 0) > 0) dmg += this.equipStats.skillBonus;
      if ((this.perkBonuses.magicDamageBonus || 0) > 0) dmg += this.perkBonuses.magicDamageBonus;
    } else {
      if ((this.equipStats.attackBonus || 0) > 0) dmg += this.equipStats.attackBonus;
    }
    if (wasStealth && card.stealthBonus) dmg += card.stealthBonus;
    if (!wasStealth && isBackstab && card.backstabBonus) dmg += card.backstabBonus;
    if (wasMarked && card.markBonus) dmg += card.markBonus;
    if (wr.dualDaggers && card.type === "attack" && (card.cost || 0) <= 1) dmg += 1;
    if (wr.rapierDagger && card.type === "attack" && dist >= 1 && dist <= 2) dmg += 1;
    if (hitIdx === 0 && card.bonusDamagePerCardPlayedTurn) {
      const priorCards = Math.max(0, (this.cardsPlayedThisTurn || 1) - 1);
      const comboAdd = Math.min(card.maxCardPlayedBonus || 8, priorCards * card.bonusDamagePerCardPlayedTurn);
      if (comboAdd > 0) dmg += comboAdd;
    }
    if (hitIdx === 0 && card.bonusDamageIfMovedTurn && this._wasMovedBeforeCurrentCard) {
      dmg += card.bonusDamageIfMovedTurn;
    }
    if (wr.daggerCrossbow && (dist >= 2 || (card.maxRange || 0) >= 2)) dmg += 2;
    if (wr.maceShield && card.type === "attack" && dist === 1) dmg += 3;
    if (wr.daggerOrb && card.type === "attack" && dist >= 1 && dist <= 2) dmg += 2;
    if (this.hasPerk("ks_mage_10_spellblade_tempo") && card.type === "attack" && dist >= 1 && dist <= 2) dmg += 2;
    if (this.hasPerk("ks_mage_10_staff_flow") && isMagicCard && dist >= 3) dmg += 3;
    if (card.monsterBonus && this.isDungeonMonster(targetEnemy)) dmg += card.monsterBonus;
    const isRangedAtk = card.type === "attack" && (dist >= 2 || (card.maxRange || 0) >= 2 || Boolean(card.aoeAll));
    const isSingleTargetCard = !card.aoeAll && !card.aoeRange;
    if (isRangedAtk && (this.player.permRangedBonus || 0) > 0) {
      dmg += this.player.permRangedBonus;
    }
    if (wr.bow && card.type === "attack" && (card.hits || 1) >= 2) {
      dmg += 1;
    }
    if (hitIdx === 0 && wr.heavyCrossbow && isRangedAtk && isSingleTargetCard) {
      dmg += 3;
    }
    if (hitIdx === 0 && wr.heavyCrossbow && wasMarked) {
      dmg += 3;
    }
    if (isRangedAtk && (this.perkBonuses.rangedBonusDamage || 0) > 0) {
      dmg += this.perkBonuses.rangedBonusDamage;
    }
    if (wasMarked && (this.perkBonuses.markBonusDamage || 0) > 0) {
      dmg += this.perkBonuses.markBonusDamage;
    }
    if (hitIdx === 0 && isRangedAtk && this.player.siegeLoad > 0) {
      const loadAdd = (wr.heavyCrossbow ? 10 : 8) + (this.perkBonuses.siegeLoadBonusDamage || 0);
      dmg += loadAdd;
    }
    if ((this.perkBonuses.heavyAttackBonus || 0) > 0 && card.type === "attack" && (card.cost || 0) >= 2) {
      dmg += this.perkBonuses.heavyAttackBonus;
    }
    if (!this.player.isShield && (this.hasPerk("ks_iron_20_unshielded_frenzy") || this.hasPerk("ks_blood_10_berserk_rush"))) dmg += 2;
    if (this.hasPerk("ks_iron_10_polearm") && dist >= 2) dmg += 3;
    if (this.hasPerk("ks_rogue_10_backstab") && (isBackstab || wasStealth)) dmg += 4;
    if ((this.perkBonuses.ambushBonusDamage || 0) > 0 && (isBackstab || wasStealth)) dmg += this.perkBonuses.ambushBonusDamage;
    if ((this.perkBonuses.poisonBonusDamage || 0) > 0 && targetEnemy && targetEnemy.poison > 0) dmg += this.perkBonuses.poisonBonusDamage;
    if ((this.perkBonuses.burnBonusDamage || 0) > 0 && targetEnemy && targetEnemy.burn > 0) dmg += this.perkBonuses.burnBonusDamage;
    if (this.hasPerk("ks_rogue_10_dark_eyes") && this.run.torch <= 30) dmg += 3;
    if (this.hasPerk("ks_hunter_10_deadeye") && dist >= 3) dmg += 4;
    if (this.hasPerk("ks_blood_10_blood_tithe") && this.player.hp / Math.max(1, this.player.maxHp) <= 0.6) dmg += 4;
    if (wr.bloodAxe && card.type === "attack" && this.player.hp / Math.max(1, this.player.maxHp) <= 0.6) dmg += 3;
    if (card.bleedTargetBonus && targetEnemy && targetEnemy.bleed > 0) dmg += card.bleedTargetBonus;
    if ((this.perkBonuses.bleedBonusDamage || 0) > 0 && targetEnemy && targetEnemy.bleed > 0) dmg += this.perkBonuses.bleedBonusDamage;
    if (this.hasInscription("insc_blood_edge")) dmg += 2;

    if (wasStealth) {
      dmg = Math.round(dmg * 1.5);
      this.player.stealth -= 1;
      this.addLog("은신 기습 발동! 피해량 1.5배!");
    }
    if (wasMarked && targetEnemy) {
      dmg = Math.round(dmg * 1.5);
      if (card.preserveMarkOnHit) {
        this.addLog("🏹 표식 추적! 피해량 1.5배 · 표식 소모 없이 유지!");
      } else if (this.hasPerk("ks_hunter_30_relentless_mark") && !this.relentlessMarkUsedTurn) {
        this.relentlessMarkUsedTurn = true;
        targetEnemy.weak += 1;
        this.addLog("🦅 끊이지 않는 표식! 피해 1.5배 · 표식 유지 & 약화 +1턴");
      } else {
        targetEnemy.mark = Math.max(0, targetEnemy.mark - 1);
        this.addLog("표식 급소 명중! 피해량 1.5배!");
      }
      if (this.hasPerk("ks_hunter_10_deadeye")) {
        this.deck.draw(1);
        this.addLog("🎯 매의 눈 발동! 표식 명중 드로우 +1");
      }
    }
    if (wr.heavy2h && card.type === "attack" && (card.cost || 0) >= 2) {
      dmg = Math.round(dmg * 1.25);
    }
    if (card.smiteMult && this.player.smiteBuffTurns > 0) {
      dmg = Math.round(dmg * card.smiteMult);
    }
    if (wr.holyStaff && isMagicCard && this.isDungeonMonster(targetEnemy)) {
      dmg = Math.round(dmg * 1.35);
    }
    if (this.player.doubleNextAttack) {
      dmg *= 2;
      this.player.doubleNextAttack = false;
      this.addLog("칼날 연마 발동! 피해량 2배!");
    }
    if (hitIdx === 0 && (this.player.nextAttackPctBonus || 0) > 0) {
      const pct = this.player.nextAttackPctBonus;
      const pctAdd = Math.max(4, Math.round(dmg * pct));
      dmg += pctAdd;
      this.player.nextAttackPctBonus = 0;
      this.addLog(`🔥 칼날 집중 발동! 피해 +${pctAdd} (+${Math.round(pct * 100)}%)`);
    }
    if (this.player.weak > 0) {
      dmg = Math.max(1, Math.round(dmg * 0.75));
    }
    if (this.isPvp && targetEnemy) {
      // PvP 결투 보정: 기본 피해 -40% + 한 턴 최대 체력 45% 초과 시 60% 추가 감쇄
      dmg = Math.max(1, Math.round(dmg * 0.6));
      const cap = Math.round(targetEnemy.maxHp * 0.45);
      if (this.pvpTurnDmgDealt + dmg > cap) {
        const normalPart = Math.max(0, cap - this.pvpTurnDmgDealt);
        const excessPart = dmg - normalPart;
        dmg = Math.max(1, normalPart + Math.round(excessPart * 0.4));
      }
    }
    return { dmg, wasStealth };
  }

  classifyCardFx(card, dist = 1, movedDelta = 0) {
    const wr = this.weaponResonances || {};
    const mainArch = wr.mainArch || "";
    const id = (card && card.id) || "";
    const isDaggerArch =
      mainArch === "dagger_rondel" ||
      mainArch === "dagger_stiletto" ||
      mainArch === "sword_short";
    const isRapierArch = mainArch === "sword_rapier";
    const isFastWeapon = isDaggerArch || isRapierArch || Boolean(wr.dualDaggers);

    const isDaggerOrRapierCard =
      id.includes("dagger") ||
      id.includes("knife") ||
      id.includes("fang") ||
      id.includes("stab") ||
      id.includes("ambush") ||
      id.includes("venom_thrust") ||
      id.includes("assassinate");

    const isBowArch = mainArch === "bow_survival" || mainArch === "bow_long" || mainArch === "bow_recurve";
    const isCrossbowArch = mainArch === "crossbow";
    const isBluntArch = mainArch === "mace_hammer" || mainArch === "mace_morning" || Boolean(wr.blunt);
    const isBloodArch = mainArch === "scythe_blood" || mainArch === "axe_battle" || card.classId === "blood_oathbound";
    const isMagic = card.damageKind === "magic" || card.classId === "abyss_runecaster";
    const isHoly = card.classId === "sanctum_inquisitor" && (isMagic || card.burn || card.heal || card.divineProtection || card.divineProtectionTurns);
    const isProjectileCardId =
      id.includes("bolt") ||
      id.includes("arrow") ||
      id.includes("shot") ||
      id.includes("snipe") ||
      id.includes("volley") ||
      id.includes("throwing") ||
      id.includes("harass") ||
      id.includes("barrage") ||
      id.includes("crossfire") ||
      id.includes("caltrop") ||
      id.includes("trap") ||
      id.includes("railbolt") ||
      id.includes("starfall") ||
      id === "sig_hunter_vault";

    const isMeleeReachCard =
      card.weaponTag === "halberd" ||
      card.weaponTag === "sword" ||
      Boolean(card.pull) ||
      (card.moveSelf || 0) > 0 ||
      id.includes("hook") ||
      id.includes("snag") ||
      id.includes("sweep") ||
      id.includes("skewer") ||
      id.includes("splitter") ||
      id.includes("charge") ||
      id.includes("lunge") ||
      id.includes("thrust") ||
      id.includes("slash") ||
      id.includes("cleave") ||
      id.includes("verdict") ||
      id.includes("crush") ||
      id.includes("stomp") ||
      id.includes("hammer") ||
      id.includes("reap") ||
      id.includes("whirlwind") ||
      id.includes("guillotine") ||
      id.includes("ambush") ||
      id.includes("assassinate");

    const isRangedCard = Boolean(
      card.type === "attack" &&
      !isMagic &&
      !isMeleeReachCard &&
      (isProjectileCardId || card.classId === "abyss_hunter" || isBowArch || isCrossbowArch)
    );

    // 템포 규칙: 단검·레이피어는 빠르고 경쾌하게("fast"), 나머지는 전부 묵직하고 강조되게("heavy")!
    const isFastTempo = Boolean(
      !isMagic &&
      !isHoly &&
      !isBowArch &&
      !isCrossbowArch &&
      !isBluntArch &&
      (isFastWeapon || isDaggerOrRapierCard) &&
      !(card.cost >= 4 && !isFastWeapon)
    );
    const tempo = isFastTempo ? "fast" : "heavy";

    // 이펙트 종류 결정
    let vfxKind = "heavy_cleave";
    if (!card.damage && !card.burnDetonateMult && !card.missingHpPctDamage && !card.detonatePoisonAll) {
      if (card.stealthGain) vfxKind = "stealth";
      else if (card.heal) vfxKind = "heal";
      else if (card.block || card.divineProtection || card.divineProtectionTurns) vfxKind = "block";
      else if (card.type === "move" || movedDelta !== 0) vfxKind = "move";
      else if (card.burn) vfxKind = "holy";
      else if (card.poison) vfxKind = "poison";
      else if (card.bleed) vfxKind = "blood";
      else if (card.runeGain) vfxKind = "arcane";
      else vfxKind = "buff";
    } else if (id.includes("dagger_throw") || id.includes("throwing_knife") || id.includes("dagger_storm")) {
      vfxKind = "dagger_throw";
    } else if (card.classId === "abyss_runecaster" || (isMagic && !isHoly && card.classId !== "blood_oathbound")) {
      vfxKind = "arcane";
    } else if (isHoly || card.burn || card.burnDetonateMult) {
      vfxKind = "holy";
    } else if (card.classId === "blood_oathbound" || card.bleed || card.lifesteal || card.missingHpPctDamage) {
      vfxKind = "blood";
    } else if (card.poison || card.detonatePoisonAll || id.includes("toxin") || id.includes("plague")) {
      vfxKind = isRangedCard ? "bolt" : isRapierArch ? "thrust" : "poison";
    } else if (isRangedCard) {
      vfxKind = isBowArch || id.includes("arrow") || id.includes("shot") || id.includes("starfall") ? "arrow" : "bolt";
    } else if (isRapierArch || id.includes("thrust")) {
      vfxKind = isFastTempo ? "thrust" : "heavy_cleave";
    } else if (isDaggerArch || (isFastTempo && isDaggerOrRapierCard)) {
      vfxKind = "slash";
    } else if (isBluntArch || card.knockback || id.includes("slam") || id.includes("bash") || id.includes("crush")) {
      vfxKind = "blunt";
    } else if (isBloodArch) {
      vfxKind = "blood";
    } else {
      vfxKind = "heavy_cleave";
    }

    // 플레이어 모션 결정
    let playerMotion = "";
    if (card.damage || card.burnDetonateMult || card.missingHpPctDamage || card.detonatePoisonAll) {
      if (vfxKind === "arcane" || vfxKind === "holy") {
        playerMotion = "cast";
      } else if (vfxKind === "arrow" || vfxKind === "bolt" || vfxKind === "dagger_throw") {
        playerMotion = tempo === "fast" ? "ranged_fast" : "ranged_heavy";
      } else {
        playerMotion = tempo === "fast" ? "melee_fast" : "melee_heavy";
      }
    } else if (movedDelta > 0) {
      playerMotion = "dash_fwd";
    } else if (movedDelta < 0) {
      playerMotion = "dash_back";
    } else if (card.block || card.divineProtection || card.divineProtectionTurns) {
      playerMotion = "shield";
    } else {
      playerMotion = "cast";
    }

    return { tempo, vfxKind, playerMotion };
  }

  recordFx(payload) {
    this.fxSeq += 1;
    this.lastFx = { seq: this.fxSeq, enemyFx: {}, ...payload };
  }

  playCard(uid, targetUid = null) {
    const card = this.deck.hand.find((c) => c.uid === uid);
    if (!card) return false;

    let target = this.getTargetEnemy(targetUid);
    if ((card.minRange || card.maxRange) && !targetUid && target && !this.isEnemyInCardRange(card, target)) {
      const inRange = this.getLivingEnemies().find((e) => this.isEnemyInCardRange(card, e));
      if (inRange) target = inRange;
    }
    if (target) this.selectedTargetUid = target.uid;

    const check = this.canPlayCard(card, target ? target.uid : null);
    if (!check.ok) {
      this.addLog(`사용 불가: ${check.reason}`);
      return false;
    }

    const snapPlayerHp = this.player.hp;
    const snapPlayerBlock = this.player.block;
    const blockGainCountBeforeCard = this.blockGainCountThisTurn;
    const sustainBeforeCard = this.sustainActionsThisCombat;
    const holyBeforeCard = this.holyActionsThisCombat;
    const bloodCycleBeforeCard = this.bloodCycleActionsThisCombat;
    const playerPosBefore = this.player.pos;
    const fxHits = [];
    const fxWallHits = [];
    const fxLifestealTiles = [];
    const fxKills = [];
    const effCost = this.getCardEffectiveCost(card);
    const prevLowCostCount = this.lowCostPlayedThisTurn;
    const hadBlockCardBeforeThis = this.blockCardsPlayedThisTurn > 0;
    const wasUnmovedBeforeThis = !this.movedThisTurn;
    const prevCardsPlayedTurn = this.cardsPlayedThisTurn;
    this._wasMovedBeforeCurrentCard = Boolean(this.movedThisTurn);
    const wasDivineActiveBeforeThis = Boolean((this.player.divineProtection || 0) > 0 || (this.player.divineProtectionTurns || 0) > 0);
    const wasTargetBurningBeforeThis = Boolean(target && target.isAlive() && target.burn > 0);
    const prevRangedAttacksTurn = this.rangedAttacksThisTurn;
    const wasTargetMarkedBeforeThis = Boolean(target && target.isAlive() && target.mark > 0);
    const hadSelfHarmBeforeThis = this.selfHarmCountThisTurn > 0;
    const hpPctBeforeThis = this.player.hp / Math.max(1, this.player.maxHp);
    const hadRuneSpentBeforeThis = this.runeSpendEventsThisTurn > 0;
    const usedHeavyWindupHere = Boolean(
      card.type === "attack" &&
      (card.cost || 0) >= 2 &&
      ((this.player.heavyWindupDiscount || 0) > 0 || (this.player.heavyWindupBonus || 0) > 0)
    );
    if (usedHeavyWindupHere && this.player.heavyWindupDiscount > 0) {
      this.addLog(`🔥 강철 예비 동작 적용! [${card.name}] 비용 -${this.player.heavyWindupDiscount} · 피해 +${this.player.heavyWindupBonus || 0}`);
      this.player.heavyWindupDiscount = 0;
    }
    if (this.hasPerk("ks_iron_20_giant_march") && !this.giantMarchDiscountUsedCombat && (card.cost || 0) >= 3) {
      this.giantMarchDiscountUsedCombat = true;
      this.addLog(`⚔️ 거인의 진격 적용! [${card.name}] 비용 -1`);
    }
    if (this.hasPerk("ks_rogue_30_shadow_sniper") && !this.shadowSniperDiscountUsedCombat && (card.cost || 0) >= 3) {
      this.shadowSniperDiscountUsedCombat = true;
      this.addLog(`🎯 그림자 저격수 적용! [${card.name}] 비용 -1`);
    }
    if (this.hasPerk("ks_inq_20_solar_zeal") && !this.solarZealDiscountUsedCombat && (card.cost || 0) >= 3) {
      this.solarZealDiscountUsedCombat = true;
      this.addLog(`☀️ 태양의 열정 적용! [${card.name}] 비용 -1`);
    }
    if (this.hasPerk("ks_hunter_30_piercing_eye") && !this.piercingEyeDiscountUsedCombat && (card.cost || 0) >= 3) {
      this.piercingEyeDiscountUsedCombat = true;
      this.addLog(`👑 심연 저격수 적용! [${card.name}] 비용 -1`);
    }
    if (this.hasPerk("ks_blood_20_blood_momentum") && !this.bloodMomentumDiscountUsedCombat && (card.cost || 0) >= 3) {
      this.bloodMomentumDiscountUsedCombat = true;
      this.addLog(`🔥 피의 추진력 적용! [${card.name}] 비용 -1`);
    }
    if (this.hasPerk("ks_mage_20_leyline_surge") && !this.leylineSurgeDiscountUsedCombat && (card.cost || 0) >= 3) {
      this.leylineSurgeDiscountUsedCombat = true;
      this.addLog(`⏳ 시공간 가속 적용! [${card.name}] 비용 -1`);
    }
    this.energy -= effCost;
    this.cardsPlayedThisTurn += 1;
    if ((card.cost || 0) <= 1) {
      this.lowCostPlayedThisTurn += 1;
    }
    if (card.type === "attack") {
      this.attacksPlayedThisCombat += 1;
      if ((card.maxRange || 0) >= 2 || card.aoeAll) {
        this.rangedAttacksThisCombat += 1;
        this.rangedAttacksThisTurn += 1;
      }
      if (this.nextAttackRangeBonus > 0) this.nextAttackRangeBonus = 0;
    }
    let isBackstab = false;

    const allLivingBefore = this.getLivingEnemies();
    const snapEnemyMap = new Map(
      allLivingBefore.map((e) => [e.uid, { hp: e.hp, block: e.block }])
    );

    if (card.hpCost) {
      this.applySelfHpCost(card.hpCost);
    }
    if (card.torchCost) {
      this.run.torch = Math.max(0, this.run.torch - card.torchCost);
      this.addLog(`🕯️ 횃불 -${card.torchCost}% 소모 (현재 ${this.run.torch}%)`);
    }
    if (card.fleeChanceBonus) {
      this.combatFleeBonusPct += card.fleeChanceBonus;
      this.addLog(`💨 연막 전개! 이번 전투 도망 성공률 +${card.fleeChanceBonus}% (현재 ${this.getFleeChance()}%)`);
    }
    if (card.poisonCoat) {
      this.player.poisonCoat += card.poisonCoat;
      this.addLog(`☠️ 독 바르기! 이번 턴 모든 공격에 중독 +${card.poisonCoat} 추가`);
    }
    if (card.nextAttackPctBonus) {
      this.player.nextAttackPctBonus = Math.max(this.player.nextAttackPctBonus || 0, card.nextAttackPctBonus);
      this.addLog(`🔥 칼날 집중! 이번 턴 다음 공격 피해 +${Math.round(card.nextAttackPctBonus * 100)}%`);
    }

    if (card.type === "move" || card.moveSelf || card.moveSelfAfter || card.flipBehind) {
      this.movesPlayedThisCombat += 1;
    }
    if (card.moveSelf && target) {
      const moved = this.moveUnit(this.player, target, card.moveSelf);
      if (moved > 0) this.onPlayerMoved();
    }
    if (card.drawIfFirstMoveTurn && wasUnmovedBeforeThis) {
      this.deck.draw(card.drawIfFirstMoveTurn);
      this.addLog(`💨 기세 몰이 첫 이동 보너스! 카드 ${card.drawIfFirstMoveTurn}장 드로우`);
    }
    if (this.weaponResonances && this.weaponResonances.daggerCrossbow && (card.type === "move" || card.moveSelf)) {
      this.player.gainBlock(2);
      this.blockGainCountThisTurn += 1;
      this.nextAttackRangeBonus = Math.max(this.nextAttackRangeBonus, 1);
      this.addLog("🏹 견제 조합 공명! 방어도 +2 · 다음 공격 사거리 +1칸");
    }
    if ((this.perkBonuses.moveBlockBonus || 0) > 0 && (card.type === "move" || card.moveSelf)) {
      this.player.gainBlock(this.perkBonuses.moveBlockBonus);
      this.blockGainCountThisTurn += 1;
      this.addLog(`🌫️ 유령의 보법! 방어도 +${this.perkBonuses.moveBlockBonus}`);
    }
    if (this.hasPerk("ks_hunter_20_kiting_master") && !this.kitingMasterUsedTurn && (card.moveSelf || 0) < 0) {
      this.kitingMasterUsedTurn = true;
      this.player.bonusNextAttack += 5;
      this.player.gainBlock(3);
      this.blockGainCountThisTurn += 1;
      this.addLog("💨 카이팅의 달인 발동! 방어도 +3 & 다음 공격 피해 +5");
    }
    if (this.weaponResonances && this.weaponResonances.bow && (card.type === "move" || card.moveSelf)) {
      this.player.gainBlock(2);
      this.blockGainCountThisTurn += 1;
      if (!this.bowMoveDrawUsedTurn) {
        this.bowMoveDrawUsedTurn = true;
        this.deck.draw(1);
        this.addLog("🏹 활 공명! 카이팅 방어도 +2 · 카드 1장 드로우");
      } else {
        this.addLog("🏹 활 공명! 카이팅 방어도 +2");
      }
    }

    if (card.flipBehind && target) {
      const dir = target.pos >= this.player.pos ? 1 : -1;
      const behind = target.pos + dir;
      if (behind >= 0 && behind <= this.maxTile && !this.isTileOccupied(behind, this.player)) {
        this.player.pos = behind;
        isBackstab = true;
        this.onPlayerMoved();
        this.addLog(`${target.name}의 등 뒤 칸으로 배후 침투!`);
        if (card.stealthOnBackstab) {
          this.player.stealth += card.stealthOnBackstab;
          this.addLog(`🌑 배후 침투 성공! 은신 +${card.stealthOnBackstab} 획득!`);
        }
      } else {
        this.addLog("적 등 뒤가 막혀 정면 타격!");
      }
    }

    if (card.block) {
      const effBlk = this.getCardEffectiveBlock(card);
      this.player.gainBlock(effBlk);
      this.blockGainCountThisTurn += 1;
      this.blockCardsPlayedThisTurn += 1;
      this.sustainActionsThisCombat += 1;
      if (this.weaponResonances && this.weaponResonances.rapierDagger && card.type === "defense" && !this.rapierDaggerRiposteUsedTurn) {
        this.rapierDaggerRiposteUsedTurn = true;
        this.player.bonusNextAttack += 3;
        this.addLog("🤺 레이피어·단검 결투 발동! 다음 공격 피해 +3");
      }
    }
    if (card.extraLowCostHitsGain) {
      this.player.extraLowCostHits = (this.player.extraLowCostHits || 0) + card.extraLowCostHitsGain;
      this.addLog(`🌀 그림자 춤! 다음 0~1코 공격 타격 횟수 +${card.extraLowCostHitsGain}회`);
    }
    if (card.decoyCounterGain) {
      this.player.decoyCounter = (this.player.decoyCounter || 0) + card.decoyCounterGain;
      this.addLog(`👤 그림자 분신 전개! (피격 시 중독 2 + 약화 1턴 반격 · 현재 ${this.player.decoyCounter}회)`);
    }
    if (card.nextRangedExtraHitsGain) {
      this.player.nextRangedExtraHits = (this.player.nextRangedExtraHits || 0) + card.nextRangedExtraHitsGain;
      this.addLog(`💨 바람의 시위! 이번 턴 다음 원거리 공격 타격 횟수 +${card.nextRangedExtraHitsGain}회`);
    }
    if (card.hunterTrapCounterGain) {
      this.player.hunterTrapCounter = (this.player.hunterTrapCounter || 0) + card.hunterTrapCounterGain;
      this.addLog(`🪤 사냥꾼의 덫 설치! (피격 시 적 1칸 밀쳐냄 + 표식 1회 · 현재 ${this.player.hunterTrapCounter}회)`);
    }
    if (card.bloodCycleAction && this.bloodCycleActionsThisCombat === bloodCycleBeforeCard) {
      this.bloodCycleActionsThisCombat += 1;
    }
    if (card.drawIfSelfHarmedTurn && hadSelfHarmBeforeThis) {
      this.deck.draw(card.drawIfSelfHarmedTurn);
      this.addLog(`💓 고통의 맥박 연계! 카드 ${card.drawIfSelfHarmedTurn}장 드로우`);
    }
    if (card.bloodCounterGain) {
      this.player.bloodCounter = (this.player.bloodCounter || 0) + card.bloodCounterGain;
      this.addLog(`🩸 상처의 반격 전개! (피격 시 출혈 3 & 광폭 +1 · 현재 ${this.player.bloodCounter}회)`);
    }
    if (card.blockIfRageAtLeast && this.player.rage >= card.blockIfRageAtLeast) {
      const rBlk = card.blockIfRageAmount || 4;
      this.player.gainBlock(rBlk);
      this.blockGainCountThisTurn += 1;
      this.addLog(`🪓 광폭 연계(${this.player.rage})! 방어도 +${rBlk}`);
    }
    if (card.blockPerRageMax && this.player.rage > 0) {
      const rGainBlk = Math.min(card.blockPerRageMax, this.player.rage);
      this.player.gainBlock(rGainBlk);
      this.blockGainCountThisTurn += 1;
      this.addLog(`💢 분노 분출(광폭 ${this.player.rage})! 방어도 +${rGainBlk}`);
    }
    if (card.bonusBlockIfHpPctAtMost && this.player.hp / Math.max(1, this.player.maxHp) <= card.bonusBlockIfHpPctAtMost) {
      const addB = card.bonusBlockIfHpPctAmount || 5;
      this.player.gainBlock(addB);
      this.blockGainCountThisTurn += 1;
      if (card.bonusRageIfHpPct) {
        const rCap = this.player.maxRage || 8;
        this.player.rage = Math.min(rCap, this.player.rage + card.bonusRageIfHpPct);
      }
      this.addLog(`🛡️ 피의 집념(저체력)! 추가 방어도 +${addB}${card.bonusRageIfHpPct ? ` & 광폭 +${card.bonusRageIfHpPct}` : ""}`);
    }
    if (card.blockIfHpPctAtMost && hpPctBeforeThis <= card.blockIfHpPctAtMost) {
      const lowB = card.blockIfHpPctAmount || 6;
      this.player.gainBlock(lowB);
      this.blockGainCountThisTurn += 1;
      this.addLog(`⚡ 배수진의 일격(체력 50%↓)! 방어도 +${lowB}`);
    }
    if (card.blockIfAnyEnemyDistAtLeast) {
      const hasFar = this.getLivingEnemies().some((e) => this.distance(e) >= card.blockIfAnyEnemyDistAtLeast);
      if (hasFar) {
        const farBlk = card.blockIfAnyEnemyDistAmount || 4;
        this.player.gainBlock(farBlk);
        this.blockGainCountThisTurn += 1;
        this.addLog(`🎯 저격수 포지션(${card.blockIfAnyEnemyDistAtLeast}칸+)! 방어도 +${farBlk}`);
      }
    }
    if (card.drawIfAlreadyMarked && wasTargetMarkedBeforeThis) {
      this.deck.draw(card.drawIfAlreadyMarked);
      this.addLog(`🦅 매의 정찰 연계(표식 유지)! 카드 ${card.drawIfAlreadyMarked}장 드로우`);
    }
    if (card.nextAttackPoisonBonus) {
      this.player.nextAttackPoisonBonus = (this.player.nextAttackPoisonBonus || 0) + card.nextAttackPoisonBonus;
      this.addLog(`🤺 레이피어 응수! 다음 1~2칸 공격에 중독 +${card.nextAttackPoisonBonus} 추가`);
    }
    if (card.nextTurnDraw) {
      this.player.nextTurnDrawBonus = (this.player.nextTurnDrawBonus || 0) + card.nextTurnDraw;
      this.addLog(`🎵 다음 턴 추가 드로우 +${card.nextTurnDraw} 예약`);
    }
    if (card.drawIfCardsPlayedAtLeast && prevCardsPlayedTurn >= card.drawIfCardsPlayedAtLeast) {
      this.deck.draw(1);
      this.addLog(`🗡️ ${card.name} 콤보(${prevCardsPlayedTurn}장 연계)! 카드 1장 드로우`);
    }
    if (card.bonusBlockIfBlockCardPlayed && hadBlockCardBeforeThis) {
      this.player.gainBlock(card.bonusBlockIfBlockCardPlayed);
      this.blockGainCountThisTurn += 1;
      this.addLog(`🛡️ 방패 맞받기 연계! 추가 방어도 +${card.bonusBlockIfBlockCardPlayed}`);
    }
    if (card.drawIfBlockAtLeast && this.player.block >= card.drawIfBlockAtLeast) {
      this.deck.draw(1);
      this.addLog(`🥾 철갑 진군(방어 ${this.player.block})! 카드 1장 드로우`);
    }
    if (card.nextHeavyAttackDiscount || card.nextHeavyAttackBonus) {
      this.player.heavyWindupDiscount = (this.player.heavyWindupDiscount || 0) + (card.nextHeavyAttackDiscount || 0);
      this.player.heavyWindupBonus = (this.player.heavyWindupBonus || 0) + (card.nextHeavyAttackBonus || 0);
      this.addLog(`🔥 강철 예비 동작! 다음 2코+ 공격 비용 -${this.player.heavyWindupDiscount}, 피해 +${this.player.heavyWindupBonus}`);
    }
    if (card.retainBlock && !this.player.retainBlock) {
      this.player.retainBlock = true;
      this.addLog("🏰 철옹성 발동! 이번 전투 동안 방어도가 턴 종료 시에도 유지됩니다!");
    }
    if (card.permDrawBonus) {
      this.player.permDrawBonus += card.permDrawBonus;
      this.addLog(`🌫️ 칠흑의 장막! 이번 전투 매 턴 드로우 +${card.permDrawBonus}`);
    }
    if (card.permPoisonCoat) {
      this.player.permPoisonCoat += card.permPoisonCoat;
      this.addLog(`☠️ 칠흑의 장막! 이번 전투 모든 공격에 중독 +${card.permPoisonCoat}`);
    }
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
      const effHeal = this.getCardEffectiveHeal(card);
      const { healed } = this.healPlayerWithOverheal(effHeal, card.name, Boolean(card.overhealToBlock));
      if (this.sustainActionsThisCombat === sustainBeforeCard) this.sustainActionsThisCombat += 1;
      if (this.holyActionsThisCombat === holyBeforeCard) this.holyActionsThisCombat += 1;
      if (healed > 0) this.addLog(`체력 +${healed} 회복${effHeal > card.heal ? ` (+${effHeal - card.heal})` : ""}`);
      if (this.hasPerk("ks_inq_20_overheal_ward") && !this.overhealWardDrawUsedTurn) {
        this.overhealWardDrawUsedTurn = true;
        this.deck.draw(1);
        this.addLog("💚 넘치는 은총 발동! 치유 카드 1장 드로우");
      }
    }
    if (card.rageGain) {
      const rageCap = this.player.maxRage || 8;
      const beforeRage = this.player.rage;
      this.player.rage = Math.min(rageCap, this.player.rage + card.rageGain);
      const gainedRage = this.player.rage - beforeRage;
      if (gainedRage > 0) this.addLog(`🔥 광폭 +${gainedRage} 획득! (현재 광폭 ${this.player.rage}/${rageCap})`);
    }
    if (card.permSelfHarmBlock) {
      this.player.permSelfHarmBlock += card.permSelfHarmBlock;
    }
    if (card.permSelfHarmNextAtk) {
      this.player.permSelfHarmNextAtk += card.permSelfHarmNextAtk;
    }
    if (card.permSelfHarmBlock || card.permSelfHarmNextAtk) {
      this.addLog(`🔥 광폭의 화신 각성! 자해 시 방어도 +${this.player.permSelfHarmBlock}, 다음 공격 +${this.player.permSelfHarmNextAtk}`);
    }
    if (card.permChaliceDrain) {
      this.player.permChaliceDrain += card.permChaliceDrain;
      this.addLog(`🍷 선혈의 성배 선포! 매 턴 출혈 적 1명당 체력 ${this.player.permChaliceDrain} 흡수`);
    }
    if (card.blockPerBleedingEnemy || card.healPerBleedingEnemy) {
      const bleedingCnt = this.getLivingEnemies().filter((e) => e.bleed > 0).length;
      if (bleedingCnt > 0) {
        if (card.blockPerBleedingEnemy) {
          const bAdd = bleedingCnt * card.blockPerBleedingEnemy;
          this.player.gainBlock(bAdd);
          this.blockGainCountThisTurn += 1;
          this.addLog(`🩸 출혈 연계 방벽! 방어도 +${bAdd}`);
        }
        if (card.healPerBleedingEnemy) {
          const hAdd = bleedingCnt * card.healPerBleedingEnemy;
          const { healed } = this.healPlayerWithOverheal(hAdd, card.name);
          if (this.bloodCycleActionsThisCombat === bloodCycleBeforeCard) this.bloodCycleActionsThisCombat += 1;
          if (healed > 0) this.addLog(`🩸 출혈 연계 회복! 체력 +${healed}`);
        }
      }
    }
    if (card.smiteTurns && card.smiteDamage) {
      const bonusTurns = this.weaponResonances && this.weaponResonances.maceShield ? 1 : 0;
      const addTurns = card.smiteTurns + bonusTurns;
      this.player.smiteBuffTurns += addTurns;
      this.player.smiteBuffBonus = Math.max(this.player.smiteBuffBonus || 0, card.smiteDamage);
      this.addLog(`⚡ 강타 발동! ${this.player.smiteBuffTurns}턴간 모든 공격 피해 +${this.player.smiteBuffBonus}${bonusTurns > 0 ? " (성기사 +1턴)" : ""}!`);
    }
    if (card.divineProtection) {
      this.player.divineProtection += card.divineProtection;
      if (this.holyActionsThisCombat === holyBeforeCard) this.holyActionsThisCombat += 1;
      this.addLog(`🛡️ 신의 가호 +${card.divineProtection}회 획득! (다음 피격 피해 50% 감소)`);
    }
    if (card.divineProtectionTurns) {
      this.player.divineProtectionTurns += card.divineProtectionTurns;
      if (this.holyActionsThisCombat === holyBeforeCard) this.holyActionsThisCombat += 1;
      this.addLog(`🛡️ 신의 은총 발동! ${this.player.divineProtectionTurns}턴 동안 받는 모든 적 공격 피해 50% 감소!`);
    }
    if (wasDivineActiveBeforeThis && (card.bonusIfDivineActiveDraw || card.bonusIfDivineActiveHeal)) {
      if (card.bonusIfDivineActiveDraw) {
        this.deck.draw(card.bonusIfDivineActiveDraw);
      }
      if (card.bonusIfDivineActiveHeal) {
        const effBonusHeal = card.bonusIfDivineActiveHeal + (this.weaponResonances && this.weaponResonances.holyStaff ? 3 : 0);
        this.healPlayerWithOverheal(effBonusHeal, card.name);
        if (this.sustainActionsThisCombat === sustainBeforeCard) this.sustainActionsThisCombat += 1;
        if (this.holyActionsThisCombat === holyBeforeCard) this.holyActionsThisCombat += 1;
      }
      this.addLog(`🔔 은총의 공명! 신의 가호 유지 보너스 → ${card.bonusIfDivineActiveDraw ? `드로우 +${card.bonusIfDivineActiveDraw}` : ""}${card.bonusIfDivineActiveHeal ? ` · 체력 회복` : ""}`);
    }
    if (this.player.smiteBuffTurns > 0) {
      if (card.bonusBlockIfSmite) {
        this.player.gainBlock(card.bonusBlockIfSmite);
        this.blockGainCountThisTurn += 1;
        this.addLog(`⚜️ 강타 연계! 추가 방어도 +${card.bonusBlockIfSmite}`);
      }
      if (card.bonusNextAttackIfSmite) {
        this.player.bonusNextAttack += card.bonusNextAttackIfSmite;
        this.addLog(`⚜️ 강타 연계! 다음 공격 피해 +${card.bonusNextAttackIfSmite}`);
      }
      if (card.extendSmiteTurns) {
        this.player.smiteBuffTurns += card.extendSmiteTurns;
        this.addLog(`🛡️ 신성 방패 강타! 강타 지속 +${card.extendSmiteTurns}턴 연장 (남은 ${this.player.smiteBuffTurns}턴)`);
      }
    }
    if (card.permSanctuaryHeal) {
      this.player.permSanctuaryHeal += card.permSanctuaryHeal;
    }
    if (card.permSanctuaryTorch) {
      this.player.permSanctuaryTorch += card.permSanctuaryTorch;
    }
    if (card.permSanctuaryHeal || card.permSanctuaryTorch) {
      this.addLog(`⛪ 성역의 대성당 선포! 매 턴 체력 +${this.player.permSanctuaryHeal}, 횃불 +${this.player.permSanctuaryTorch}%`);
    }
    if (card.drawIfTorch && this.run.torch >= card.drawIfTorch) {
      this.deck.draw(1);
      this.addLog(`🔥 성화의 축복(횃불 ${this.run.torch}%)! 카드 1장 드로우`);
    }
    if (card.torchGain) {
      this.run.torch = Math.min(100, this.run.torch + card.torchGain);
      this.addLog(`성화의 불빛! 횃불 +${card.torchGain}%`);
    }
    if (card.runeGain && !card.overchargeRunes) {
      this.gainRunes(card.runeGain, card.name);
    }
    if (card.bonusIfRuneSpentTurnBlock && hadRuneSpentBeforeThis) {
      this.player.gainBlock(card.bonusIfRuneSpentTurnBlock);
      this.blockGainCountThisTurn += 1;
      if (card.bonusIfRuneSpentTurnDraw) this.deck.draw(card.bonusIfRuneSpentTurnDraw);
      this.addLog(`🔮 룬 메아리 연계! 방어도 +${card.bonusIfRuneSpentTurnBlock}${card.bonusIfRuneSpentTurnDraw ? ` & 카드 ${card.bonusIfRuneSpentTurnDraw}장 드로우` : ""}`);
    }
    if (card.bonusNextAttackIfCloseEnemy) {
      const hasClose = this.getLivingEnemies().some((e) => this.distance(e) <= 2);
      if (hasClose) {
        this.player.bonusNextAttack += card.bonusNextAttackIfCloseEnemy;
        this.addLog(`🗡️ 마검 흘리기(1~2칸)! 다음 공격 피해 +${card.bonusNextAttackIfCloseEnemy}`);
      }
    }
    if (card.runeGainIfLowCostPlayed && prevLowCostCount > 0) {
      this.gainRunes(card.runeGainIfLowCostPlayed, "⚔️ 비전 검격 연계");
    }
    if (card.blockIfRuneSpentTurn && hadRuneSpentBeforeThis) {
      this.player.gainBlock(card.blockIfRuneSpentTurn);
      this.blockGainCountThisTurn += 1;
      this.addLog(`🌀 룬검 연무 연계! 방어도 +${card.blockIfRuneSpentTurn}`);
    }
    if (card.aetherCounterGain) {
      this.player.aetherCounter = (this.player.aetherCounter || 0) + card.aetherCounterGain;
      this.addLog(`🪞 에테르 거울 전개! (피격 시 적 1칸 밀쳐냄 & 룬 +2 · 현재 ${this.player.aetherCounter}회)`);
    }
    if (card.blockPerRuneMax && this.player.runeCharge > 0) {
      const runeBlk = Math.min(card.blockPerRuneMax, this.player.runeCharge);
      this.player.gainBlock(runeBlk);
      this.blockGainCountThisTurn += 1;
      this.addLog(`🛡️ 룬 수호진(룬 ${this.player.runeCharge})! 추가 방어도 +${runeBlk}`);
    }
    if (card.nextTurnEnergyIfRunesAtLeast && this.player.runeCharge >= card.nextTurnEnergyIfRunesAtLeast) {
      this.player.nextTurnEnergy += 1;
      this.addLog(`🛡️ 룬 수호진 공명(룬 ${this.player.runeCharge})! 다음 턴 행동력 +1 예약`);
    }
    if (card.nextRuneAttackBonusGain) {
      this.player.nextRuneAttackBonus = (this.player.nextRuneAttackBonus || 0) + card.nextRuneAttackBonusGain;
      this.addLog(`💎 공허의 프리즘! 다음 룬 소모/과충전 공격 피해 +${this.player.nextRuneAttackBonus}`);
    }
    if (!card.damage && card.overchargeRunes) {
      const effOcCost = this.getCardEffectiveOverchargeCost(card);
      if (this.player.runeCharge >= effOcCost) {
        this.spendRunes(effOcCost, { fromAttack: false });
        if (card.overchargeBlock) {
          this.player.gainBlock(card.overchargeBlock);
          this.blockGainCountThisTurn += 1;
        }
        if (card.overchargeEnergy) this.energy += card.overchargeEnergy;
        if (card.overchargeDraw) this.deck.draw(card.overchargeDraw);
        if (card.overchargeNextTurnDraw) {
          this.player.nextTurnDrawBonus = (this.player.nextTurnDrawBonus || 0) + card.overchargeNextTurnDraw;
        }
        this.addLog(`⚡ [과충전 발동] 룬 ${effOcCost} 소모 → ${card.name} 증폭!`);
        if (this.hasPerk("ks_mage_20_overcharge_mastery") && !this.overchargeMasteryDrawUsedTurn) {
          this.overchargeMasteryDrawUsedTurn = true;
          this.deck.draw(1);
          this.addLog("⚡ 과충전 달인 발동! 카드 1장 드로우");
        }
      }
      if (card.runeGain) {
        this.gainRunes(card.runeGain, card.name);
      }
    }
    if (card.permRunePerTurn) {
      this.player.permRunePerTurn += card.permRunePerTurn;
      this.addLog(`📖 비전 도서관 개방! 매 턴 시작 시 룬 +${this.player.permRunePerTurn}`);
    }
    if (card.drawIfRunes && this.player.runeCharge >= card.drawIfRunes) {
      this.deck.draw(1);
      this.addLog(`🔮 수정구 공명(룬 ${this.player.runeCharge})! 카드 1장 드로우`);
    }
    if (card.bonusNextAttack) {
      this.player.bonusNextAttack += card.bonusNextAttack;
      this.addLog(`🎯 조준 강화! 다음 공격 피해 +${card.bonusNextAttack}`);
    }
    if (card.siegeLoadGain) {
      this.player.siegeLoad += card.siegeLoadGain;
      this.sniperPrepActionsThisCombat += 1;
      const loadVal = (this.weaponResonances && this.weaponResonances.heavyCrossbow ? 10 : 8) + (this.perkBonuses.siegeLoadBonusDamage || 0);
      this.addLog(`⚙️ 공성 장전 +${card.siegeLoadGain}! 다음 원거리 공격 피해 +${loadVal} & 방어 무시`);
    }
    if (card.permHawkMark) {
      this.player.permHawkMark += card.permHawkMark;
    }
    if (card.permRangedBonus) {
      this.player.permRangedBonus += card.permRangedBonus;
    }
    if (card.permHawkMark || card.permRangedBonus) {
      this.addLog(`🦅 매의 눈 각성! 매 턴 표식 +${this.player.permHawkMark}, 원거리 공격 피해 +${this.player.permRangedBonus}`);
    }
    if (card.drawIfBow && this.weaponResonances && this.weaponResonances.bow) {
      this.deck.draw(card.drawIfBow);
      this.addLog(`🏹 활 공명! 추가 드로우 +${card.drawIfBow}`);
    }

    // 광역(aoeAll / aoeRange) vs 단일 표적 대상 목록 결정
    const isAoeCard = Boolean(card.aoeAll || card.aoeRange);
    const affectedEnemies = card.aoeAll
      ? this.getLivingEnemies()
      : card.aoeRange
      ? this.getLivingEnemies().filter((e) => this.isEnemyInCardRange(card, e))
      : target && target.isAlive()
      ? [target]
      : [];

    if (card.mark) {
      let markedAny = false;
      affectedEnemies.forEach((en) => {
        if (en.isAlive()) {
          en.mark += card.mark;
          markedAny = true;
          this.addLog(`${en.name}에게 표식 +${card.mark} 부여!`);
        }
      });
      if (markedAny) this.sniperPrepActionsThisCombat += 1;
    }
    if (card.weak) {
      let weakenedAny = false;
      affectedEnemies.forEach((en) => {
        if (en.isAlive()) {
          en.weak += card.weak;
          weakenedAny = true;
          this.addLog(`${en.name} 약화 +${card.weak}턴 (공격력 -25%)!`);
        }
      });
      if (weakenedAny && this.hasPerk("ks_mage_20_void_barrier") && !this.voidBarrierWeakProcUsedTurn) {
        this.voidBarrierWeakProcUsedTurn = true;
        this.gainRunes(1, "🕳️ 공허의 반발(약화)");
      }
    }
    if (card.weakIfDistAtLeast) {
      affectedEnemies.forEach((en) => {
        if (en.isAlive() && this.distance(en) >= card.weakIfDistAtLeast) {
          en.weak += 1;
          this.addLog(`🕸️ 철사 함정(${this.distance(en)}칸)! ${en.name} 약화 +1턴!`);
        }
      });
    }

    const wr = this.weaponResonances || {};
    let triggeredStealthOrBackstab = isBackstab;
    let killedAnyEnemy = false;

    let overchargeTriggered = false;
    const weakBeforeHitUids = new Set();
    const distAtHitMap = new Map();
    let overchargeBonusKnockback = 0;
    if (card.damage && affectedEnemies.length > 0) {
      let hits = Math.max(1, card.hits || 1);
      if (card.bonusHitsPerLowCost && prevLowCostCount > 0) {
        const extraHits = Math.min(card.maxBonusHits || 2, prevLowCostCount * card.bonusHitsPerLowCost);
        hits += extraHits;
        if (extraHits > 0) this.addLog(`🗡️ 콤보 연타! +${extraHits}타 추가 (총 ${hits}타)`);
      }
      if (card.bonusHitsIfMovedTurn && this.movedThisTurn) {
        hits += card.bonusHitsIfMovedTurn;
        this.addLog(`⚔️ 이동 연계 연참! +${card.bonusHitsIfMovedTurn}타 추가 (총 ${hits}타)`);
      }
      if ((card.cost || 0) <= 1 && (this.player.extraLowCostHits || 0) > 0) {
        const extraDance = this.player.extraLowCostHits;
        this.player.extraLowCostHits = 0;
        hits += extraDance;
        this.addLog(`🌀 그림자 춤 발동! +${extraDance}타 추가 (총 ${hits}타)`);
      }
      if (card.bonusHitsIfSmite && this.player.smiteBuffTurns > 0) {
        hits += card.bonusHitsIfSmite;
        this.addLog(`🔨 강타의 연타! 강타 연계 +${card.bonusHitsIfSmite}타 추가 (총 ${hits}타)`);
      }
      if (card.bonusHitsPerRangedTurn && prevRangedAttacksTurn > 0) {
        const extraR = Math.min(card.maxBonusRangedHits || 2, prevRangedAttacksTurn * card.bonusHitsPerRangedTurn);
        if (extraR > 0) {
          hits += extraR;
          this.addLog(`🌪️ 화살 폭풍 연계! 원거리 ${prevRangedAttacksTurn}회 → +${extraR}타 추가 (총 ${hits}타)`);
        }
      }
      if (((card.maxRange || 0) >= 2 || card.aoeAll) && (this.player.nextRangedExtraHits || 0) > 0) {
        const extraWind = this.player.nextRangedExtraHits;
        this.player.nextRangedExtraHits = 0;
        hits += extraWind;
        this.addLog(`💨 바람의 시위 발동! 원거리 타격 +${extraWind}타 추가 (총 ${hits}타)`);
      }

      // 과충전(Overcharge) 판정: 룬 충전이 기준 이상이면 소모해 증폭! (부족해도 기본 효과 정상 발동)
      let extraRuneDmg = 0;
      let overchargePerHitBonus = 0;
      let overchargeIgnoreBlock = false;
      const runeMult = (wr.arcaneStaff ? 1.25 : 1.0) + ((this.perkBonuses.runeSpendDmgPct || 0) / 100);
      const infiniteWellPierce = Boolean(
        this.hasPerk("ks_mage_30_infinite_well") &&
        (card.damageKind === "magic" || card.type === "skill") &&
        this.player.runeCharge >= 8
      );
      if (infiniteWellPierce) {
        this.addLog("🌌 무한의 마력샘! 룬 8+ 보유로 적 방어도 완전 무시!");
      }

      const effOcCost = this.getCardEffectiveOverchargeCost(card);
      if (card.overchargeRunes && this.player.runeCharge >= effOcCost) {
        this.spendRunes(effOcCost, { fromAttack: true });
        overchargeTriggered = true;
        if (card.overchargeExtraHits) hits += card.overchargeExtraHits;
        if (card.overchargeDamage) overchargePerHitBonus += Math.round(card.overchargeDamage * runeMult);
        if (card.overchargeFlatBonus) extraRuneDmg += Math.round(card.overchargeFlatBonus * runeMult);
        if (card.overchargeIgnoreBlock) overchargeIgnoreBlock = true;
        if (card.overchargeKnockback) overchargeBonusKnockback += card.overchargeKnockback;
        if (card.overchargeDraw) this.deck.draw(card.overchargeDraw);
        if (card.overchargeBlock) {
          this.player.gainBlock(card.overchargeBlock);
          this.blockGainCountThisTurn += 1;
        }
        if (card.overchargeNextTurnDraw) {
          this.player.nextTurnDrawBonus = (this.player.nextTurnDrawBonus || 0) + card.overchargeNextTurnDraw;
        }
        if (card.overchargeRefundRunes) {
          this.player.runeCharge += card.overchargeRefundRunes;
          this.runesGainedThisCombat += card.overchargeRefundRunes;
        }
        this.addLog(`⚡ [과충전 발동] 룬 ${effOcCost} 소모 → ${card.name} 증폭!`);
        if (this.hasPerk("ks_mage_20_overcharge_mastery") && !this.overchargeMasteryDrawUsedTurn) {
          this.overchargeMasteryDrawUsedTurn = true;
          this.deck.draw(1);
          this.addLog("⚡ 과충전 달인 발동! 카드 1장 드로우");
        }
      } else if (card.overchargeRunes && card.runeGain) {
        this.gainRunes(card.runeGain, card.name);
      }

      if (overchargeTriggered && card.runeGain) {
        this.gainRunes(card.runeGain, card.name);
      }

      if (card.consumeRunes && this.player.runeCharge > 0) {
        const spent = this.spendRunes(this.player.runeCharge, { fromAttack: true });
        const rawBonus = spent * card.consumeRunes;
        extraRuneDmg += Math.round(rawBonus * runeMult);
        this.addLog(`🔮 룬 ${spent} 전부 소모! 추가 피해 +${extraRuneDmg}${runeMult > 1.0 ? ` (×${runeMult.toFixed(2)})` : ""}`);
        if (this.hasPerk("ks_mage_30_infinite_well") && spent > 0) {
          const refund = Math.ceil(spent * 0.4);
          this.player.runeCharge += refund;
          this.runesGainedThisCombat += refund;
          this.addLog(`🌌 무한의 마력샘 환급! 룬 +${refund} 보존 (현재 ${this.player.runeCharge})`);
        }
        if (card.blockPer2RunesSpent && spent >= 2) {
          const rBlk = Math.floor(spent / 2) * card.blockPer2RunesSpent;
          this.player.gainBlock(rBlk);
          this.blockGainCountThisTurn += 1;
          this.addLog(`☄️ 성좌 균열 방벽! 룬 ${spent} 소모 → 방어도 +${rBlk}`);
        }
        if (card.refundRunes && spent > 0) {
          this.player.runeCharge += card.refundRunes;
          this.runesGainedThisCombat += card.refundRunes;
          this.addLog(`💥 비전 폭파 여파! 룬 +${card.refundRunes} 환급 (현재 ${this.player.runeCharge})`);
        }
      }
      if ((overchargeTriggered || (card.consumeRunes && extraRuneDmg > 0)) && (this.player.nextRuneAttackBonus || 0) > 0) {
        const prismAdd = this.player.nextRuneAttackBonus;
        this.player.nextRuneAttackBonus = 0;
        extraRuneDmg += prismAdd;
        this.addLog(`💎 공허의 프리즘 증폭! 추가 피해 +${prismAdd}`);
      }

      const steelJudgeActive = Boolean(
        this.hasPerk("ks_iron_30_steel_judge") && !this.steelJudgeUsedTurn && this.player.block >= 15
      );
      if (steelJudgeActive) {
        this.steelJudgeUsedTurn = true;
        extraRuneDmg += 6;
        this.addLog("👑 강철의 심판자 발동! 적 방어도 완전 무시 & 피해 +6!");
      }
      const shadowSniperActive = Boolean(
        this.hasPerk("ks_rogue_30_shadow_sniper") && !this.shadowSniperUsedTurn && ((card.maxRange || 0) >= 2 || Boolean(card.aoeAll))
      );
      if (shadowSniperActive) {
        this.shadowSniperUsedTurn = true;
        this.addLog("🎯 그림자 저격수 발동! 첫 원거리 공격 적 방어도 완전 무시!");
      }
      const piercingEyeActive = Boolean(
        this.hasPerk("ks_hunter_30_piercing_eye") &&
        !this.piercingEyeUsedTurn &&
        !isAoeCard &&
        affectedEnemies.length === 1 &&
        this.distance(affectedEnemies[0]) >= 3
      );
      if (piercingEyeActive) {
        this.piercingEyeUsedTurn = true;
        this.addLog("👑 심연 저격수 발동! 3칸+ 첫 단일 원거리 공격 적 방어도 완전 무시!");
      }
      const rageUnleashedActive = Boolean(
        this.hasPerk("ks_blood_30_rage_unleashed") && !this.rageUnleashedUsedTurn && this.player.rage >= 6
      );
      if (rageUnleashedActive) {
        this.rageUnleashedUsedTurn = true;
        extraRuneDmg += 5;
        this.addLog("👑 광폭 해방 발동! 적 방어도 완전 무시 & 피해 +5!");
      }
      const wrathAvatarActive = Boolean(
        this.hasPerk("ks_inq_30_wrath_avatar") && !this.wrathAvatarUsedTurn && this.player.smiteBuffTurns > 0
      );
      if (wrathAvatarActive) {
        this.wrathAvatarUsedTurn = true;
        if (this.wrathAvatarExtendCount < 2) {
          this.wrathAvatarExtendCount += 1;
          this.player.smiteBuffTurns += 1;
          this.addLog(`👑 응징의 화신 발동! 적 방어도 완전 무시 & 강타 지속 +1턴 (${this.wrathAvatarExtendCount}/2)`);
        } else {
          this.addLog("👑 응징의 화신 발동! 적 방어도 완전 무시!");
        }
      }
      const isMagicDmg = card.damageKind === "magic" || card.type === "skill";
      const armorPenFrac = !isMagicDmg ? Math.min(0.6, (wr.armorPenPct || 0) / 100) : 0;
      let hitEnemyCount = 0;
      let dealtUnblockedHpThisCard = false;
      let preBleedingHitCount = 0;
      let usedRipostePoisonThisCard = false;

      for (const en of affectedEnemies) {
        if (!en.isAlive()) continue;
        hitEnemyCount += 1;
        const wasAlreadyPoisoned = en.poison > 0;
        const wasMarkedAtHitStart = en.mark > 0;
        const wasBleedingAtHitStart = en.bleed > 0;
        const wasWeakAtHitStart = en.weak > 0;
        if (wasWeakAtHitStart) weakBeforeHitUids.add(en.uid);
        if (card.shatterEnemyBlock && en.block > 0) {
          const brokenBlk = en.block;
          en.block = 0;
          this.addLog(`⚒️ 철갑 파쇄! ${en.name}의 방어도 ${brokenBlk} 완전 파괴!`);
          if (card.blockOnShatter) {
            this.player.gainBlock(card.blockOnShatter);
            this.blockGainCountThisTurn += 1;
            this.addLog(`⚒️ 파쇄 보너스! 방어도 +${card.blockOnShatter}`);
          }
        }
        if (card.blockIfDistAtLeast && this.distance(en) >= card.blockIfDistAtLeast) {
          const distBlk = card.blockIfDistAmount || 4;
          this.player.gainBlock(distBlk);
          this.blockGainCountThisTurn += 1;
          this.addLog(`🪓 창끝 견제(${this.distance(en)}칸)! 방어도 +${distBlk}`);
        }
        const baseResist = isMagicDmg ? en.wardRating : en.armorRating;
        const effResist = isMagicDmg ? baseResist : Math.round(baseResist * (1 - armorPenFrac));
        const isRangedCard = (card.maxRange || 0) >= 2 || Boolean(card.aoeAll) || this.distance(en) >= 2;
        distAtHitMap.set(en.uid, this.distance(en));
        const usedSiegeLoadHere = Boolean(isRangedCard && this.player.siegeLoad > 0);
        if (usedSiegeLoadHere && card.bonusIfSiegeLoadedShatter && en.block > 0) {
          const sBroken = en.block;
          en.block = 0;
          this.addLog(`💥 공성 관통 사격! ${en.name}의 방어도 ${sBroken} 완전 파괴!`);
        }
        const execIgnore = Boolean(card.executeIgnoreBlockPct && en.hp / Math.max(1, en.maxHp) <= card.executeIgnoreBlockPct);
        const torchIgnoreBlock = Boolean(card.ignoreBlockIfTorchAtLeast && this.run.torch >= card.ignoreBlockIfTorchAtLeast);
        const rageIgnoreBlock = Boolean(card.ignoreBlockIfRageAtLeast && this.player.rage >= card.ignoreBlockIfRageAtLeast);
        const effIgnoreBlock = Boolean(card.ignoreBlock || torchIgnoreBlock || rageIgnoreBlock || usedSiegeLoadHere || execIgnore || overchargeIgnoreBlock || steelJudgeActive || shadowSniperActive || wrathAvatarActive || piercingEyeActive || rageUnleashedActive || infiniteWellPierce);
        const blockPenPct = effIgnoreBlock
          ? 1
          : !isMagicDmg && (wr.blunt || (wr.rapierCrossbow && wasAlreadyPoisoned) || (wr.heavyCrossbow && isRangedCard))
          ? 0.5
          : 0;

        for (let h = 0; h < hits && en.isAlive(); h++) {
          const { dmg, wasStealth } = this.calcPlayerDamage(card, en, isBackstab, h, extraRuneDmg, overchargePerHitBonus);
          if (wasStealth) triggeredStealthOrBackstab = true;
          const mit = applyDamageReduction(dmg, effResist);
          const res = en.takeDamage(mit.finalDamage, effIgnoreBlock, blockPenPct);
          if (this.isPvp) this.pvpTurnDmgDealt += res.hpLoss;
          if (res.hpLoss > 0) dealtUnblockedHpThisCard = true;
          if (wr.sword && this.distance(en) <= 1) {
            this.meleeHitsThisTurn += 1;
            if (!this.swordComboBlockUsedTurn && this.meleeHitsThisTurn >= 2) {
              this.swordComboBlockUsedTurn = true;
              this.player.gainBlock(3);
              this.blockGainCountThisTurn += 1;
              this.addLog("⚔️ 검술 숙련 발동! 근접 2회 적중 → 방어도 +3");
            }
          }
          fxHits.push({
            targetUid: en.uid,
            tile: en.pos,
            dmg: res.hpLoss,
            blocked: res.blocked,
            totalDmg: mit.finalDamage,
            isCrit: Boolean(wasStealth || (h === 0 && wasMarkedAtHitStart)),
            isIgnoreBlock: effIgnoreBlock,
            hitIdx: h
          });
          const hitLabel = hits > 1 ? ` (${h + 1}/${hits}타)` : "";
          const mitTag = mit.reducedPct > 0 ? ` [${isMagicDmg ? "항마" : "갑주"} -${mit.reducedPct}%]` : "";
          const penTag = effIgnoreBlock ? (usedSiegeLoadHere ? " [공성 관통]" : " [방어 무시]") : blockPenPct > 0 && res.blocked > 0 ? " [관통]" : "";
          this.addLog(`${card.name}${hitLabel} → ${en.name} ${mit.finalDamage} 피해${mitTag}${penTag} (체력 -${res.hpLoss})`);
          if (en.thorns > 0 && this.player.isAlive()) {
            const thRes = this.player.takeDamage(en.thorns);
            this.addLog(`🌵 ${en.name}의 가시 반격! ${en.thorns} 피해 (막음 ${thRes.blocked}, 체력 -${thRes.hpLoss})`);
            this.tryTriggerPlayerDeathSave();
            if (!this.player.isAlive()) break;
          }

          if (card.lifesteal && res.hpLoss > 0) {
            const perkLs = ((this.perkBonuses.lifestealBonusPct || 0) / 100);
            const effLs = card.lifesteal + (wr.bloodScythe ? 0.2 : 0) + perkLs;
            const drain = Math.max(1, Math.round(res.hpLoss * effLs));
            const { healed } = this.healPlayerWithOverheal(drain, "흡혈", Boolean(card.overhealToBlock));
            if (healed > 0 && !fxLifestealTiles.includes(en.pos)) fxLifestealTiles.push(en.pos);
            if (this.bloodCycleActionsThisCombat === bloodCycleBeforeCard) this.bloodCycleActionsThisCombat += 1;
            if (healed > 0) this.addLog(`흡혈! 체력 +${healed} 회복${wr.bloodScythe ? " (대낫 +20%)" : ""}`);
          }

          let addPoison = (card.poison || 0) + this.player.poisonCoat + (this.player.permPoisonCoat || 0);
          if (h === 0 && (this.player.nextAttackPoisonBonus || 0) > 0 && this.distance(en) <= 2) {
            addPoison += this.player.nextAttackPoisonBonus;
            usedRipostePoisonThisCard = true;
          }
          if (this.hasPerk("ks_rogue_10_backstab") && (isBackstab || wasStealth)) addPoison += 1;
          if (addPoison > 0 && en.isAlive()) {
            this.applyPoisonToEnemy(en, addPoison);
          }

          if (card.burn && en.isAlive()) {
            this.applyBurnToEnemy(en, card.burn);
          }

          if (h === 0 && card.bleed && en.isAlive()) {
            this.applyBleedToEnemy(en, card.bleed);
          }
        }

        if (en.bleed > 0) {
          const bleedHealAmt = 2 + (this.hasPerk("ks_blood_10_reaper_harvest") ? 2 : 0);
          const { healed: bHeal } = this.healPlayerWithOverheal(bleedHealAmt, "출혈 흡혈");
          if (this.bloodCycleActionsThisCombat === bloodCycleBeforeCard) this.bloodCycleActionsThisCombat += 1;
          if (bHeal > 0) this.addLog(`🩸 출혈 흡혈! 체력 +${bHeal} 회복`);
        }

        if (card.drawIfPoisoned && wasAlreadyPoisoned) {
          this.deck.draw(card.drawIfPoisoned);
          this.addLog(`☠️ 중독 연계! 카드 ${card.drawIfPoisoned}장 드로우`);
        }
        if (card.bonusPoisonIfPoisoned && wasAlreadyPoisoned && en.isAlive()) {
          this.applyPoisonToEnemy(en, card.bonusPoisonIfPoisoned);
          this.addLog(`💉 세검 관통 연계! ${en.name} 추가 중독 +${card.bonusPoisonIfPoisoned}`);
        }
        if (card.energyOnWeak && wasWeakAtHitStart) {
          this.energy += card.energyOnWeak;
          this.addLog(`🧪 부식성 맹독 연계(약화)! 행동력 +${card.energyOnWeak} 환급`);
        }
        if (card.drawIfTargetBurnAtLeast && en.burn >= card.drawIfTargetBurnAtLeast) {
          this.deck.draw(1);
          this.addLog(`☄️ 재의 낙인(화상 ${en.burn})! 카드 1장 드로우`);
        }
        if (wasBleedingAtHitStart) {
          preBleedingHitCount += 1;
          if (card.drawIfBleeding) {
            this.deck.draw(card.drawIfBleeding);
            this.addLog(`🔪 동맥 베기 연계(출혈)! 카드 ${card.drawIfBleeding}장 드로우`);
          }
        }
        if (card.bleedBurstMax && en.isAlive() && en.bleed > 0) {
          let bDmg = Math.min(card.bleedBurstMax, en.bleed);
          if (this.isPvp) bDmg = Math.max(1, Math.round(bDmg * 0.6));
          en.takeDamage(bDmg, true);
          if (this.isPvp) this.pvpTurnDmgDealt += bDmg;
          this.addLog(`💥 과다 출혈! ${en.name}에게 출혈 비례 방어 무시 피해 ${bDmg}!`);
        }

        if (card.holyBonusDamage && en.isAlive()) {
          let holyExtra = card.holyBonusDamage + (wr.maceShield ? 3 : 0);
          if (this.isPvp) holyExtra = Math.max(1, Math.round(holyExtra * 0.6));
          en.takeDamage(holyExtra, true);
          if (this.isPvp) this.pvpTurnDmgDealt += holyExtra;
          this.addLog(`⚜️ 신성 추가 강타! ${en.name}에게 방어 무시 신성 피해 ${holyExtra}!`);
        }
        if (this.hasPerk("ks_inq_10_crusader_blow") && this.player.smiteBuffTurns > 0 && this.distance(en) === 1 && en.isAlive()) {
          let cbExtra = 3;
          if (this.isPvp) cbExtra = 2;
          en.takeDamage(cbExtra, true);
          if (this.isPvp) this.pvpTurnDmgDealt += cbExtra;
          this.player.gainBlock(2);
          this.blockGainCountThisTurn += 1;
          this.addLog(`🔨 성전사의 일격! ${en.name}에게 방어 무시 신성 피해 ${cbExtra} & 방어도 +2`);
        }

        if (card.detonatePoison && en.isAlive() && en.poison > 0) {
          let burst = Math.round(en.poison * card.detonatePoison);
          if (this.isPvp) burst = Math.max(1, Math.round(burst * 0.6));
          en.takeDamage(burst, true);
          if (this.isPvp) this.pvpTurnDmgDealt += burst;
          this.addLog(`🧪 독소 파열! ${en.name}에게 방어 무시 독 피해 ${burst}!`);
        }

        if (wasMarkedAtHitStart && card.blockOnMarkedHit) {
          this.player.gainBlock(card.blockOnMarkedHit);
          this.blockGainCountThisTurn += 1;
          this.addLog(`🏹 표식 추적 방어! 방어도 +${card.blockOnMarkedHit}`);
        }
        if (!en.isAlive()) {
          killedAnyEnemy = true;
          this.addLog(`💀 ${en.name} 처치!`);
          this.handlePlagueSpreadOnKill(en);
          this.handleBountyHuntOnKill(en, wasMarkedAtHitStart);
          this.handleSanguineFeastOnKill(en, wasBleedingAtHitStart || en.bleed > 0);
          if (wasMarkedAtHitStart && (card.bountyGoldOnMarkedKill || card.bountyEnergyOnMarkedKill)) {
            if (card.bountyGoldOnMarkedKill) {
              const bCap = card.maxBountyGoldPerCombat || 2;
              if (this.bountyArrowCountThisCombat < bCap) {
                this.bountyArrowCountThisCombat += 1;
                this.run.goldEarned = (this.run.goldEarned || 0) + card.bountyGoldOnMarkedKill;
                this.addLog(`💰 현상금 사냥 성공! +${card.bountyGoldOnMarkedKill}G 획득 (${this.bountyArrowCountThisCombat}/${bCap})`);
              }
            }
            if (card.bountyEnergyOnMarkedKill) {
              this.energy += card.bountyEnergyOnMarkedKill;
              this.addLog(`⚡ 현상금 처치 보상! 행동력 +${card.bountyEnergyOnMarkedKill}`);
            }
          }
        }
      }

      if (hitEnemyCount > 0 && this.player.siegeLoad > 0 && ((card.maxRange || 0) >= 2 || Boolean(card.aoeAll))) {
        this.player.siegeLoad = Math.max(0, this.player.siegeLoad - 1);
        if (card.bonusIfSiegeLoadedBlock) {
          this.player.gainBlock(card.bonusIfSiegeLoadedBlock);
          this.blockGainCountThisTurn += 1;
          this.addLog(`💥 공성 관통 방어! 방어도 +${card.bonusIfSiegeLoadedBlock}`);
        }
        if (card.bonusIfSiegeLoadedDraw) {
          this.deck.draw(card.bonusIfSiegeLoadedDraw);
          this.addLog(`💥 공성 관통 순환! 카드 ${card.bonusIfSiegeLoadedDraw}장 드로우`);
        }
      }

      if (card.blockPerHit && hitEnemyCount > 0) {
        const gain = card.blockPerHit * hitEnemyCount;
        this.player.gainBlock(gain);
        this.blockGainCountThisTurn += 1;
        this.addLog(`${card.name} 적중 보너스! 방어도 +${gain}`);
      }
      if (card.blockIfMultiHit && hitEnemyCount >= 2) {
        this.player.gainBlock(card.blockIfMultiHit);
        this.blockGainCountThisTurn += 1;
        this.addLog(`🕳️ ${card.name} 다중 적중(${hitEnemyCount}명)! 방어도 +${card.blockIfMultiHit}`);
      }
      if (wr.halberd && card.halberdBlockPerHit && hitEnemyCount > 0) {
        const hGain = card.halberdBlockPerHit * hitEnemyCount;
        this.player.gainBlock(hGain);
        this.blockGainCountThisTurn += 1;
        this.addLog(`🪓 할버드 공명! ${hitEnemyCount}명 적중 → 방어도 +${hGain}`);
      }
      if (card.nextTurnBlockPerHit && hitEnemyCount > 0) {
        const ntb = card.nextTurnBlockPerHit * hitEnemyCount;
        this.player.nextTurnBlock += ntb;
        this.addLog(`🌙 ${card.name} 연계! ${hitEnemyCount}명 적중 → 다음 턴 방어도 +${ntb}`);
      }
      if (usedHeavyWindupHere && this.player.heavyWindupBonus > 0) {
        this.player.heavyWindupBonus = 0;
      }
      if (usedRipostePoisonThisCard) {
        this.player.nextAttackPoisonBonus = 0;
      }
      if (card.blockIfUnblockedHit && dealtUnblockedHpThisCard) {
        this.player.gainBlock(card.blockIfUnblockedHit);
        this.blockGainCountThisTurn += 1;
        this.addLog(`⚔️ 쌍수 교차 베기 관통! 방어도 +${card.blockIfUnblockedHit}`);
      }
      if (card.energyIfBleedingTargetsAtLeast && preBleedingHitCount >= card.energyIfBleedingTargetsAtLeast) {
        this.energy += 1;
        this.addLog(`🌙 사신의 대낫춤(출혈 적 ${preBleedingHitCount}명)! 행동력 +1 환급`);
      }
      if (card.goldGain && hitEnemyCount > 0) {
        const cap = card.maxGoldGainPerCombat || 2;
        if (this.pickpocketCountThisCombat < cap) {
          this.pickpocketCountThisCombat += 1;
          this.run.goldEarned = (this.run.goldEarned || 0) + card.goldGain;
          this.addLog(`💰 소매치기 성공! +${card.goldGain}G 약탈 (${this.pickpocketCountThisCombat}/${cap})`);
        } else {
          this.addLog(`💰 소매치기 한도 도달 (${cap}/${cap})`);
        }
      }
      if (card.blockIfStealthOrBackstab && triggeredStealthOrBackstab) {
        this.player.gainBlock(card.blockIfStealthOrBackstab);
        this.blockGainCountThisTurn += 1;
        this.addLog(`🌑 기습 약탈 보너스! 방어도 +${card.blockIfStealthOrBackstab}`);
      }
      if (this.hasPerk("ks_iron_10_polearm") && !this.polearmBlockUsedTurn && affectedEnemies.some((en) => this.distance(en) >= 2)) {
        this.polearmBlockUsedTurn = true;
        this.player.gainBlock(3);
        this.blockGainCountThisTurn += 1;
        this.addLog("🪓 창병의 기세 발동! 2칸+ 첫 공격 방어도 +3");
      }
      if (this.hasPerk("ks_iron_30_tyrant") && !this.tyrantUsedTurn && isAoeCard && hitEnemyCount >= 2) {
        this.tyrantUsedTurn = true;
        this.energy += 1;
        this.player.gainBlock(6);
        this.blockGainCountThisTurn += 1;
        this.addLog("🌋 전장의 폭군 발동! 광역 2인 이상 적중 → 행동력 +1 & 방어도 +6!");
      }
      if (this.hasPerk("ks_hunter_10_wind_volley") && hitEnemyCount > 0 && hits >= 2) {
        this.player.gainBlock(3);
        this.blockGainCountThisTurn += 1;
        if (!this.windVolleyDrawUsedTurn) {
          this.windVolleyDrawUsedTurn = true;
          this.deck.draw(1);
          this.addLog("🏹 질풍 연사 발동! 방어도 +3 & 카드 1장 드로우");
        } else {
          this.addLog("🏹 질풍 연사 발동! 방어도 +3");
        }
      }
      if (this.hasPerk("ks_hunter_30_arrow_tempest") && !this.arrowTempestUsedTurn && this.rangedAttacksThisTurn >= 2) {
        this.arrowTempestUsedTurn = true;
        const liveTargets = this.getLivingEnemies();
        if (liveTargets.length > 0) {
          const tempestDmg = this.isPvp ? 3 : 5;
          let tempestMarkedAny = false;
          liveTargets.forEach((ten) => {
            const hadMark = ten.mark > 0;
            ten.takeDamage(tempestDmg, true);
            if (this.isPvp) this.pvpTurnDmgDealt += tempestDmg;
            if (ten.isAlive()) {
              ten.mark += 1;
              tempestMarkedAny = true;
            } else {
              this.addLog(`💀 ${ten.name} 화살 폭풍에 쓰러짐!`);
              this.handlePlagueSpreadOnKill(ten);
              this.handleBountyHuntOnKill(ten, hadMark);
            }
          });
          if (tempestMarkedAny) this.sniperPrepActionsThisCombat += 1;
          this.addLog(`🌪️ 화살 폭풍의 주인 발동! 전장 모든 적에게 방어 무시 ${tempestDmg} 추가 사격 & 표식 +1!`);
        }
      }
    } else if (card.type === "curse") {
      this.addLog("무거운 짐을 털어내어 소멸시켰습니다.");
    } else {
      affectedEnemies.forEach((en) => {
        if (card.poison && en.isAlive()) {
          this.applyPoisonToEnemy(en, card.poison);
        }
        if (card.burn && en.isAlive()) {
          this.applyBurnToEnemy(en, card.burn);
        }
        if (card.bleed && en.isAlive()) {
          this.applyBleedToEnemy(en, card.bleed);
        }
      });
      this.addLog(`${card.name} 사용!`);
    }

    if (card.doublePoisonAll) {
      affectedEnemies.forEach((en) => {
        if (en.isAlive() && en.poison > 0) {
          en.poison *= 2;
          this.addLog(`🌘 역병 증폭! ${en.name} 중독 2배 → ${en.poison}!`);
        }
      });
    } else if (card.doublePoison && target && target.isAlive()) {
      if (target.poison > 0) {
        target.poison *= 2;
        this.addLog(`맹독 촉매 발동! ${target.name} 중독 2배 → ${target.poison}!`);
      } else {
        this.addLog("대상에게 중독이 없어 촉매 효과가 발동하지 않았습니다.");
      }
    }
    if (card.spreadPoisonHalf && target && target.isAlive() && target.poison > 0) {
      const carry = Math.ceil(target.poison * 0.5);
      const others = this.getLivingEnemies().filter((e) => e.uid !== target.uid);
      if (others.length > 0 && carry > 0) {
        others.forEach((other) => {
          this.applyPoisonToEnemy(other, carry);
        });
        this.addLog(`☣️ 역병 전파! ${target.name}의 중독 절반(${carry}) → 다른 적 ${others.length}명에게 전파!`);
      }
    }

    if (card.detonatePoisonAll) {
      affectedEnemies.forEach((en) => {
        if (en.isAlive() && en.poison > 0) {
          let burst = en.poison;
          if (this.isPvp) burst = Math.max(1, Math.round(burst * 0.6));
          en.takeDamage(burst, true);
          if (this.isPvp) this.pvpTurnDmgDealt += burst;
          this.addLog(`🌘 역병의 일식 폭발! ${en.name}에게 방어 무시 독 피해 ${burst}!`);
          if (!en.isAlive()) {
            killedAnyEnemy = true;
            this.addLog(`💀 ${en.name} 처치!`);
            this.handlePlagueSpreadOnKill(en);
          }
        }
      });
    }

    if (killedAnyEnemy) {
      if (card.onKillStealth) {
        this.player.stealth += card.onKillStealth;
        this.addLog(`🌑 암살 처치 보상! 은신 +${card.onKillStealth}`);
      }
      if (card.onKillEnergy) {
        this.energy += card.onKillEnergy;
        this.addLog(`⚡ 암살 처치 보상! 행동력 +${card.onKillEnergy}`);
      }
    }

    if (wr.dualDaggers && triggeredStealthOrBackstab && !this.dualDaggerDrawUsedTurn) {
      this.dualDaggerDrawUsedTurn = true;
      this.deck.draw(1);
      this.addLog("🗡️ 쌍수단검 공명! 기습 드로우 +1");
    }
    if (card.doubleBurn && target && target.isAlive()) {
      if (target.burn > 0) {
        target.burn *= 2;
        this.addLog(`태양 성화 증폭! ${target.name} 화상 2배 → ${target.burn}!`);
      }
    }
    if (card.burnDetonateMult && target && target.isAlive() && target.burn > 0) {
      let bBurst = Math.max(1, Math.round(target.burn * card.burnDetonateMult));
      if (this.isPvp) bBurst = Math.max(1, Math.round(bBurst * 0.6));
      target.takeDamage(bBurst, true);
      if (this.isPvp) this.pvpTurnDmgDealt += bBurst;
      this.addLog(`☀️ 정화의 불꽃 폭발! ${target.name}에게 화상 비례 방어 무시 피해 ${bBurst}!`);
      if (!target.isAlive()) {
        killedAnyEnemy = true;
        this.addLog(`💀 ${target.name} 처치!`);
        this.handlePlagueSpreadOnKill(target);
        this.handleBountyHuntOnKill(target, target.mark > 0);
        this.handleSanguineFeastOnKill(target, target.bleed > 0);
      }
    }
    if (card.burnDetonateAllMult) {
      affectedEnemies.forEach((en) => {
        if (en.isAlive() && en.burn > 0) {
          let bBurst = Math.max(1, Math.round(en.burn * card.burnDetonateAllMult));
          if (this.isPvp) bBurst = Math.max(1, Math.round(bBurst * 0.6));
          en.takeDamage(bBurst, true);
          if (this.isPvp) this.pvpTurnDmgDealt += bBurst;
          this.addLog(`☀️ 성화 연소! ${en.name}에게 화상 비례 방어 무시 피해 ${bBurst}!`);
          if (!en.isAlive()) {
            killedAnyEnemy = true;
            this.addLog(`💀 ${en.name} 처치!`);
            this.handlePlagueSpreadOnKill(en);
            this.handleBountyHuntOnKill(en, en.mark > 0);
            this.handleSanguineFeastOnKill(en, en.bleed > 0);
          }
        }
      });
    }
    if (card.spreadBurnIfAlreadyBurning && wasTargetBurningBeforeThis && target) {
      const others = this.getLivingEnemies().filter((e) => e.uid !== target.uid);
      if (others.length > 0) {
        others.forEach((other) => {
          this.applyBurnToEnemy(other, card.spreadBurnIfAlreadyBurning);
        });
        this.addLog(`🔥 불씨 옮기기! 다른 적 ${others.length}명에게 화상 +${card.spreadBurnIfAlreadyBurning} 확산!`);
      }
    }
    if (card.blockPerBurningEnemy) {
      const burningCnt = this.getLivingEnemies().filter((e) => e.burn > 0).length;
      if (burningCnt > 0) {
        const bGain = burningCnt * card.blockPerBurningEnemy;
        this.player.gainBlock(bGain);
        this.blockGainCountThisTurn += 1;
        this.addLog(`🏮 연옥의 향로(화상 적 ${burningCnt}명)! 방어도 +${bGain}`);
      }
    }
    if (card.missingHpPctDamage && target && target.isAlive()) {
      const missing = Math.max(0, this.player.maxHp - this.player.hp);
      let rawBurst = Math.min(
        card.maxDamage || 14,
        Math.max(card.minDamage || 5, Math.round(missing * card.missingHpPctDamage))
      );
      if (this.isPvp) rawBurst = Math.max(1, Math.round(rawBurst * 0.6));
      target.takeDamage(rawBurst, true);
      if (this.isPvp) this.pvpTurnDmgDealt += rawBurst;
      this.addLog(`💀 고통의 폭발! ${target.name}에게 잃은 체력 비례 방어 무시 피해 ${rawBurst}!`);
      if (!target.isAlive()) {
        killedAnyEnemy = true;
        this.addLog(`💀 ${target.name} 처치!`);
        this.handlePlagueSpreadOnKill(target);
        this.handleBountyHuntOnKill(target, target.mark > 0);
        this.handleSanguineFeastOnKill(target, target.bleed > 0);
      }
    }

    const totalKb = (card.knockback || 0) + overchargeBonusKnockback;
    if (totalKb > 0 || card.knockbackIfDistAtLeast) {
      let wallHitCountHere = 0;
      affectedEnemies.forEach((en) => {
        if (en.isAlive()) {
          const extraWeakKb = (card.bonusKnockbackIfWeak && (en.weak > 0 || weakBeforeHitUids.has(en.uid))) ? card.bonusKnockbackIfWeak : 0;
          const prevD = distAtHitMap.has(en.uid) ? distAtHitMap.get(en.uid) : this.distance(en);
          const extraDistKb = (card.knockbackIfDistAtLeast && prevD >= card.knockbackIfDistAtLeast) ? 1 : 0;
          const kbAmt = totalKb + extraWeakKb + extraDistKb;
          if (kbAmt <= 0) return;
          const wallCard = overchargeTriggered && card.overchargeWallBonus
            ? { ...card, wallBonusDamage: (card.wallBonusDamage || 0) + card.overchargeWallBonus }
            : card;
          const pRes = this.pushOrPullEnemy(en, kbAmt, wallCard);
          if (pRes && pRes.wallHit) {
            wallHitCountHere += 1;
            fxWallHits.push({
              targetUid: en.uid,
              tile: en.pos,
              wallSide: en.pos <= 0 ? "left" : "right",
              dmg: pRes.extraDamage || 0
            });
          }
        }
      });
      if (wallHitCountHere > 0 && card.drawOnWallHit) {
        this.deck.draw(card.drawOnWallHit);
        this.addLog(`⚡ 충격파 벽 충돌! 카드 ${card.drawOnWallHit}장 드로우`);
      }
      if (wallHitCountHere > 0 && card.runeGainOnWallHit) {
        this.gainRunes(card.runeGainOnWallHit, "💨 반발 벽 충돌");
      }
    }
    if (card.moveSelfAfter && target) {
      const movedAfter = this.moveUnit(this.player, target, card.moveSelfAfter);
      if (movedAfter > 0) {
        this.onPlayerMoved();
        if (this.weaponResonances && this.weaponResonances.daggerCrossbow) {
          this.player.gainBlock(2);
          this.blockGainCountThisTurn += 1;
          this.nextAttackRangeBonus = Math.max(this.nextAttackRangeBonus, 1);
        }
        if ((this.perkBonuses.moveBlockBonus || 0) > 0) {
          this.player.gainBlock(this.perkBonuses.moveBlockBonus);
          this.blockGainCountThisTurn += 1;
        }
        if (this.hasPerk("ks_hunter_20_kiting_master") && !this.kitingMasterUsedTurn && (card.moveSelfAfter || 0) < 0) {
          this.kitingMasterUsedTurn = true;
          this.player.bonusNextAttack += 5;
          this.player.gainBlock(3);
          this.blockGainCountThisTurn += 1;
          this.addLog("💨 카이팅의 달인 발동! 방어도 +3 & 다음 공격 피해 +5");
        }
        if (this.weaponResonances && this.weaponResonances.bow) {
          this.player.gainBlock(2);
          this.blockGainCountThisTurn += 1;
          if (!this.bowMoveDrawUsedTurn) {
            this.bowMoveDrawUsedTurn = true;
            this.deck.draw(1);
            this.addLog("🏹 활 공명! 카이팅 방어도 +2 · 카드 1장 드로우");
          } else {
            this.addLog("🏹 활 공명! 카이팅 방어도 +2");
          }
        }
      }
    }
    const isRangedSkirmish = card.type === "attack" && ((card.maxRange || 0) >= 2 || Boolean(card.aoeAll)) && (totalKb > 0 || (card.moveSelf || 0) < 0);
    if (this.hasPerk("ks_rogue_20_skirmisher") && !this.skirmisherUsedTurn && isRangedSkirmish) {
      this.skirmisherUsedTurn = true;
      this.player.gainBlock(3);
      this.blockGainCountThisTurn += 1;
      this.deck.draw(1);
      this.addLog("🏹 기동 견제 발동! 방어도 +3 & 카드 1장 드로우");
    }
    if (this.hasPerk("ks_rogue_30_phantom_reaper") && !this.phantomReaperUsedTurn && this.cardsPlayedThisTurn >= 4) {
      this.phantomReaperUsedTurn = true;
      this.player.stealth += 1;
      this.player.bonusNextAttack += 6;
      this.addLog("💀 환영 처형자 발동! 은신 +1 & 다음 공격 피해 +6!");
    }
    if (wr.daggerOrb && (card.cost || 0) <= 1 && this.daggerOrbRuneProcsTurn < 2) {
      this.daggerOrbRuneProcsTurn += 1;
      this.gainRunes(1, "🗡️ 마검사 순환");
    }
    if (this.hasPerk("ks_mage_10_spellblade_tempo") && (card.cost || 0) <= 1 && this.spellbladeTempoProcsTurn < 2) {
      this.spellbladeTempoProcsTurn += 1;
      this.gainRunes(1, "🗡️ 마검사 리듬");
    }
    if (card.pull) {
      affectedEnemies.forEach((en) => {
        if (en.isAlive()) this.pushOrPullEnemy(en, -card.pull, card);
      });
    }
    if (card.energy) this.energy += card.energy;
    if (card.draw) this.deck.draw(card.draw);

    const playerHealDelta = Math.max(0, this.player.hp - snapPlayerHp);
    const playerBlkGain = Math.max(0, this.player.block - snapPlayerBlock);
    if (playerBlkGain > 0 && this.blockGainCountThisTurn === blockGainCountBeforeCard) {
      this.blockGainCountThisTurn += 1;
    }
    if ((playerBlkGain > 0 || playerHealDelta > 0) && this.sustainActionsThisCombat === sustainBeforeCard) {
      this.sustainActionsThisCombat += 1;
    }
    if (playerHealDelta > 0 && this.holyActionsThisCombat === holyBeforeCard) {
      this.holyActionsThisCombat += 1;
    }
    const enemyFx = {};
    let totalEnemyHpDelta = 0;
    let totalEnemyBlkUsed = 0;

    allLivingBefore.forEach((en) => {
      const snap = snapEnemyMap.get(en.uid);
      if (!snap) return;
      const hpD = Math.max(0, snap.hp - en.hp);
      const blkD = Math.max(0, snap.block - en.block);
      if (!en.isAlive()) {
        fxKills.push({ uid: en.uid, tile: en.pos, isBoss: Boolean(en.isBoss) });
      }
      if (hpD > 0 || blkD > 0) {
        totalEnemyHpDelta += hpD;
        totalEnemyBlkUsed += blkD;
        enemyFx[en.uid] = {
          hit: true,
          popup: hpD > 0 ? `-${hpD}` : `🛡️-${blkD}`
        };
      }
    });

    const primaryDist = affectedEnemies[0] ? Math.abs(affectedEnemies[0].pos - playerPosBefore) : 1;
    const movedDelta = this.player.pos - playerPosBefore;
    const fxStyle = this.classifyCardFx(card, primaryDist, movedDelta);
    const hasCritHit = fxHits.some((h) => h.isCrit);
    const isBigCard = (card.cost || 0) >= 3 || totalEnemyHpDelta >= 14 || fxWallHits.length > 0 || fxKills.length > 0;
    let shakeLevel = 0;
    if (totalEnemyHpDelta > 0 || totalEnemyBlkUsed > 0 || fxWallHits.length > 0) {
      if (fxStyle.tempo === "fast") {
        shakeLevel = isBigCard || hasCritHit ? 2 : 1;
      } else {
        shakeLevel = isBigCard || hasCritHit || totalEnemyHpDelta >= 12 ? 3 : 2;
      }
    }

    // 비공격/특수 피해(독 폭발·화상 폭발·고통의 폭발 등)로 fxHits가 비어있지만 적 피해가 발생한 경우 보완
    if (fxHits.length === 0 && (totalEnemyHpDelta > 0 || totalEnemyBlkUsed > 0)) {
      allLivingBefore.forEach((en) => {
        const snap = snapEnemyMap.get(en.uid);
        if (!snap) return;
        const hpD = Math.max(0, snap.hp - en.hp);
        const blkD = Math.max(0, snap.block - en.block);
        if (hpD > 0 || blkD > 0) {
          fxHits.push({
            targetUid: en.uid,
            tile: en.pos,
            dmg: hpD,
            blocked: blkD,
            totalDmg: hpD + blkD,
            isCrit: false,
            isIgnoreBlock: Boolean(card.detonatePoisonAll || card.burnDetonateMult || card.missingHpPctDamage),
            hitIdx: 0
          });
        }
      });
    }

    // 비피해 디버프/표식/화상/중독 카드의 타겟 타일 기록
    const affectedTiles = affectedEnemies.map((e) => e.pos);

    this.recordFx({
      actor: "player",
      cardId: card.id,
      cardName: card.name,
      cardSignature: Boolean(card.signature),
      cardType: card.type,
      tempo: fxStyle.tempo,
      vfxKind: fxStyle.vfxKind,
      playerMotion: fxStyle.playerMotion,
      weaponMainArch: (this.weaponResonances && this.weaponResonances.mainArch) || "",
      weaponOffArch: (this.weaponResonances && this.weaponResonances.offArch) || "",
      playerLunge: Boolean(card.damage),
      playerPosBefore,
      playerPosAfter: this.player.pos,
      affectedTiles,
      fxHits,
      fxWallHits,
      fxLifestealTiles,
      fxKills,
      shakeLevel,
      overchargeTriggered,
      enemyHit: totalEnemyHpDelta > 0 || totalEnemyBlkUsed > 0,
      enemyPopup: totalEnemyHpDelta > 0 ? `-${totalEnemyHpDelta}` : totalEnemyBlkUsed > 0 ? `🛡️-${totalEnemyBlkUsed}` : "",
      enemyFx,
      playerPopup: playerHealDelta > 0 ? `+${playerHealDelta}` : playerBlkGain > 0 ? `🛡️+${playerBlkGain}` : "",
      playerPopupKind: playerHealDelta > 0 ? "heal" : "block"
    });
    this.deck.discardFromHand(uid, Boolean(card.exhaust));
    if (card.copyToDiscard && card.copyToDiscard > 0) {
      this.deck.addCopyToDiscard(card, card.copyToDiscard);
      this.addLog(`✨ [${card.name}] 강화 효과! 버린 카드 더미에 복사본 ${card.copyToDiscard}장 추가`);
    }
    this.getTargetEnemy();
    this.checkOutcome();
    return true;
  }

  onPlayerMoved() {
    if (
      !this.movedThisTurn &&
      !this.player.isShield &&
      (this.hasPerk("ks_iron_20_unshielded_frenzy") || this.hasPerk("ks_blood_10_berserk_rush"))
    ) {
      this.deck.draw(1);
      const lbl = this.hasPerk("ks_blood_10_berserk_rush")
        ? "🪓 광전사의 돌격"
        : this.hasPerk("ks_iron_20_unshielded_frenzy")
        ? "🔥 무방패 광기"
        : "쌍수 광기";
      this.addLog(`${lbl} 발동! 첫 이동 드로우 +1`);
    }
    this.movedThisTurn = true;
  }

  canUseSkill(skillId) {
    if (this.status !== "ongoing") {
      return { ok: false, reason: "전투가 이미 종료되어 스킬을 사용할 수 없습니다." };
    }
    const def = this.data && this.data.skillMap ? this.data.skillMap[skillId] : null;
    if (!def) {
      return { ok: false, reason: "알 수 없는 스킬입니다." };
    }
    const cd = this.skillCooldowns[skillId] || 0;
    if (cd > 0) {
      return { ok: false, reason: `${def.name}: 재사용 대기 중입니다. (${cd}턴 후 사용 가능)` };
    }
    if (skillId === "skill_blood_pact" && this.player.hp <= 1) {
      return { ok: false, reason: "체력이 1 이하라 피의 계약을 발동할 수 없습니다." };
    }
    if (skillId === "skill_shadow_veil" && this.run.torch <= 0) {
      return { ok: false, reason: "횃불이 0%라 그림자 장막을 사용할 수 없습니다." };
    }
    return { ok: true, reason: "" };
  }

  canAttemptFlee() {
    if (this.status !== "ongoing") {
      return { ok: false, reason: "전투가 이미 종료되었습니다." };
    }
    if (!this.canFlee) {
      return { ok: false, reason: "이 전투에서는 도망칠 수 없습니다." };
    }
    if (this.fleeAttempted) {
      return { ok: false, reason: "이번 전투에서 이미 도망을 시도했습니다. (전투당 1회 한정)" };
    }
    return { ok: true, reason: "" };
  }

  getCombatPotions() {
    // v1.19: 3번 소모품 벨트에 직접 장착된 물약 · 횃불 기름만 전투 상단 퀵 바에 표시
    const rate = (this.hideout && this.hideout.consumableBonusRate) || 1.0;
    const tMap = (this.data && this.data.treasureMap) || {};
    const list = [];

    const addBeltEntry = (beltSlotKey, slotObj) => {
      if (!slotObj || !slotObj.id) return;
      const qty = Math.max(0, Math.floor(Number(slotObj.qty) || 0));
      if (qty <= 0) return;
      const id = slotObj.id;
      const def = tMap[id];
      const isPot = beltSlotKey === "belt_potion" || id === "loot_potion" || id.startsWith("loot_potion_") || (def && def.consumableSlot === "belt_potion");
      const isOil = beltSlotKey === "belt_oil" || id === "loot_torch_oil" || id.startsWith("loot_torch_oil_") || (def && def.consumableSlot === "belt_oil");
      if (!isPot && !isOil) return;

      const rar = (def && def.rarity) || "common";
      const baseAmt = isPot
        ? ((def && def.healAmount) || 18)
        : ((def && def.torchAmount) || 35);
      const amount = Math.round(baseAmt * rate);
      const name = (def && def.name) || (isPot ? "응급 치유 물약" : "정제 횃불 기름");
      const shortName = isPot
        ? (rar === "common" ? "치유 물약" : name.replace(" 치유 물약", " 물약"))
        : (rar === "common" ? "횃불 기름" : name.replace(" 횃불 기름", " 기름"));

      list.push({
        id,
        kind: isPot ? "heal" : "torch",
        rarity: rar,
        name,
        shortName,
        icon: isPot ? "🧪" : "🔥",
        imgSrc: `./assets/icons/${id}.png`,
        amount,
        count: qty,
        fromBelt: true,
        beltSlotKey,
        desc: isPot
          ? `즉시 체력을 +${amount} 회복합니다. (행동력 소모 없음 · 소진 시 인벤토리 자동 장착)`
          : `즉시 횃불 밝기를 +${amount}% 복원합니다. (행동력 소모 없음 · 소진 시 인벤토리 자동 장착)`
      });
    };

    const belt = this.run && this.run.belt;
    if (belt) {
      addBeltEntry("belt_potion", belt.belt_potion);
      addBeltEntry("belt_oil", belt.belt_oil);
    }

    return list;
  }

  canUseCombatPotion(potionId) {
    if (this.status !== "ongoing") {
      return { ok: false, reason: "전투가 이미 종료되어 포션을 사용할 수 없습니다." };
    }
    const found = this.getCombatPotions().find((p) => p.id === potionId);
    if (!found || found.count <= 0) {
      return { ok: false, reason: "보유한 소모품이 없습니다." };
    }
    if (found.kind === "heal" && this.player.hp >= this.player.maxHp) {
      return { ok: false, reason: "체력이 이미 가득 차 있어 치유 물약을 사용할 수 없습니다." };
    }
    if (found.kind === "torch" && this.run.torch >= 100) {
      return { ok: false, reason: "횃불이 이미 100%여서 횃불 기름을 사용할 수 없습니다." };
    }
    return { ok: true, reason: "", potion: found };
  }

  useCombatPotion(potionId) {
    const check = this.canUseCombatPotion(potionId);
    if (!check.ok) return { ok: false, reason: check.reason };

    let consumed = false;
    let emptiedBeltKey = null;
    // v1.19: 3번 벨트 장착분만 소비하고, 마지막 1개 소진 시 인벤토리에서 자동 보충
    const belt = this.run && this.run.belt;
    if (belt) {
      for (const bk of ["belt_potion", "belt_oil"]) {
        if (belt[bk] && belt[bk].id === potionId && (belt[bk].qty || 0) > 0) {
          if (belt[bk].qty <= 1) {
            belt[bk] = null;
            emptiedBeltKey = bk;
          } else {
            belt[bk] = { id: belt[bk].id, qty: belt[bk].qty - 1 };
          }
          consumed = true;
          break;
        }
      }
    }
    if (!consumed) return { ok: false, reason: "3번 벨트에 장착된 소모품이 없습니다." };

    let autoRefilled = null;
    if (emptiedBeltKey) {
      autoRefilled = autoRefillBeltSlotFromRun(this.run, emptiedBeltKey, this.data, potionId);
    }

    const amount = check.potion.amount;
    if (check.potion.kind === "heal") {
      const healed = this.player.heal(amount);
      this.run.hp = this.player.hp;
      this.addLog(`🧪 [${check.potion.name}] 체력 +${healed} 회복! (${this.player.hp}/${this.player.maxHp})`);
      this.recordFx({
        actor: "player",
        playerPopup: `+${healed}`,
        playerPopupKind: "heal",
        enemyFx: {}
      });
    } else if (check.potion.kind === "torch") {
      const before = this.run.torch;
      this.run.torch = Math.min(100, this.run.torch + amount);
      const gained = this.run.torch - before;
      this.addLog(`🔥 [${check.potion.name}] 횃불 +${gained}% 복원! (${this.run.torch}%)`);
      this.recordFx({
        actor: "player",
        playerPopup: `🔥+${gained}%`,
        playerPopupKind: "block",
        enemyFx: {}
      });
    }
    if (autoRefilled) {
      this.addLog(`🔄 [${autoRefilled.name} ×${autoRefilled.qty}] 인벤토리에서 3번 벨트에 자동 장착!`);
    }
    return { ok: true, reason: "", autoRefilled };
  }

  useSkill(skillId) {
    if (this.status !== "ongoing") return false;
    if ((this.skillCooldowns[skillId] || 0) > 0) return false;
    const def = this.data.skillMap[skillId];
    if (!def) return false;

    const target = this.getTargetEnemy();
    const snapEnemyHp = target ? target.hp : 0;
    const snapPlayerHp = this.player.hp;
    const snapPlayerBlock = this.player.block;

    if (skillId === "skill_second_wind") {
      const healed = this.player.heal(10);
      this.player.gainBlock(4);
      this.addLog(`[불굴의 숨결] 체력 +${healed}, 방어도 +4`);
    } else if (skillId === "skill_tactical_charge") {
      const moved = target ? this.moveUnit(this.player, target, 1) : 0;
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
      const moved = target ? this.moveUnit(this.player, target, -1) : 0;
      this.player.gainBlock(6);
      this.combatFleeBonusPct += 20;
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
      if (target) this.applyBurnToEnemy(target, 3);
      this.run.torch = Math.min(100, this.run.torch + 6);
      this.addLog("[잿빛 심판] 횃불 +6% 복원!");
    } else if (skillId === "skill_purifying_flame" && target) {
      const rawBurst = Math.max(4, target.burn * 2) + (this.equipStats.skillBonus || 0);
      const mit = applyDamageReduction(rawBurst, target.wardRating);
      target.takeDamage(mit.finalDamage, true);
      this.player.gainBlock(4);
      this.addLog(`[정화의 불꽃] ${target.name} 방어 무시 화염 피해 ${mit.finalDamage} (항마 -${mit.reducedPct}%), 방어도 +4!`);
    } else if (skillId === "skill_rune_surge") {
      this.gainRunes(3, "[룬 과부하]");
      this.deck.draw(1);
      this.addLog("[룬 과부하] 카드 1장 드로우");
    } else if (skillId === "skill_blink_shift") {
      const moved = target ? this.moveUnit(this.player, target, -2) : 0;
      this.player.gainBlock(5);
      if (moved > 0) this.onPlayerMoved();
      this.addLog(`[공간 도약] 뒤로 ${moved}칸 이동 + 방어도 5`);
    } else if (skillId === "skill_arcane_detonate" && target) {
      const stacks = this.spendRunes(this.player.runeCharge, { fromAttack: true });
      const staffMult = (this.weaponResonances && this.weaponResonances.arcaneStaff ? 1.25 : 1.0) + ((this.perkBonuses.runeSpendDmgPct || 0) / 100);
      const rawBurst = Math.round((stacks > 0 ? stacks * 4 : 4) * staffMult) + (this.equipStats.skillBonus || 0);
      const mit = applyDamageReduction(rawBurst, target.wardRating);
      target.takeDamage(mit.finalDamage, true);
      this.addLog(`[비전 폭파] ${target.name}에게 룬 ${stacks} 폭발! 피해 ${mit.finalDamage} (항마 -${mit.reducedPct}%)`);
      if (this.hasPerk("ks_mage_30_infinite_well") && stacks > 0) {
        const refund = Math.ceil(stacks * 0.4);
        this.player.runeCharge += refund;
        this.runesGainedThisCombat += refund;
        this.addLog(`🌌 무한의 마력샘 환급! 룬 +${refund} 보존 (현재 ${this.player.runeCharge})`);
      }
    } else if (skillId === "skill_hunters_mark" && target) {
      target.mark += 2;
      this.sniperPrepActionsThisCombat += 1;
      this.deck.draw(1);
      this.addLog(`[사냥감 표식] ${target.name}에게 표식 2회 + 드로우 +1`);
    } else if (skillId === "skill_tactical_vault" && target) {
      const moved = this.moveUnit(this.player, target, -1);
      if (moved > 0) this.onPlayerMoved();
      const mit = applyDamageReduction(5 + (this.equipStats.skillBonus || 0), target.wardRating);
      const res = target.takeDamage(mit.finalDamage);
      this.addLog(`[도약 사격] 후퇴 + ${target.name} ${mit.finalDamage} 피해 (체력 -${res.hpLoss})`);
    } else if (skillId === "skill_volley_prep") {
      this.energy += 1;
      this.player.bonusNextAttack += 5;
      this.addLog("[속사 장전] 행동력 +1, 다음 공격 피해 +5!");
    } else if (skillId === "skill_blood_pact") {
      this.applySelfHpCost(5);
      this.energy += 1;
      this.deck.draw(2);
      this.addLog("[피의 계약] 행동력 +1, 카드 2장 드로우!");
    } else if (skillId === "skill_crimson_siphon" && target) {
      const mit = applyDamageReduction(6 + (this.equipStats.skillBonus || 0), target.wardRating);
      const res = target.takeDamage(mit.finalDamage);
      const healed = this.player.heal(mit.finalDamage);
      this.addLog(`[선혈 흡수] ${target.name} ${mit.finalDamage} 피해 (체력 -${res.hpLoss}), 체력 +${healed} 회복`);
    } else if (skillId === "skill_hemorrhage_burst" && target) {
      const missing = Math.max(0, this.player.maxHp - this.player.hp);
      const rawDmg = Math.min(22, Math.max(6, Math.round(missing * 0.3))) + (this.equipStats.skillBonus || 0);
      const mit = applyDamageReduction(rawDmg, target.wardRating);
      const res = target.takeDamage(mit.finalDamage);
      this.addLog(`[고통의 폭발] ${target.name} 잃은 체력 비례 ${mit.finalDamage} 피해 (항마 -${mit.reducedPct}%, 체력 -${res.hpLoss})!`);
    }

    const enemyHpDelta = target ? Math.max(0, snapEnemyHp - target.hp) : 0;
    const playerHealDelta = Math.max(0, this.player.hp - snapPlayerHp);
    const playerBlkGain = Math.max(0, this.player.block - snapPlayerBlock);
    if (playerBlkGain > 0) {
      this.blockGainCountThisTurn += 1;
    }
    if (playerBlkGain > 0 || playerHealDelta > 0) {
      this.sustainActionsThisCombat += 1;
    }
    if (playerHealDelta > 0) {
      this.holyActionsThisCombat += 1;
    }
    const enemyFx = {};
    const skillKills = [];
    if (target && enemyHpDelta > 0) {
      enemyFx[target.uid] = { hit: true, popup: `-${enemyHpDelta}` };
    }
    if (target && !target.isAlive()) {
      skillKills.push({ uid: target.uid, tile: target.pos, isBoss: Boolean(target.isBoss) });
    }

    this.recordFx({
      actor: "player",
      tempo: "heavy",
      vfxKind: enemyHpDelta > 0 ? "arcane" : playerHealDelta > 0 ? "heal" : playerBlkGain > 0 ? "block" : "buff",
      playerMotion: enemyHpDelta > 0 ? "melee_heavy" : "cast",
      playerLunge: enemyHpDelta > 0,
      enemyHit: enemyHpDelta > 0,
      enemyPopup: enemyHpDelta > 0 ? `-${enemyHpDelta}` : "",
      fxKills: skillKills,
      enemyFx,
      playerPopup: playerHealDelta > 0 ? `+${playerHealDelta}` : playerBlkGain > 0 ? `🛡️+${playerBlkGain}` : "",
      playerPopupKind: playerHealDelta > 0 ? "heal" : "block"
    });
    this.skillCooldowns[skillId] = def.cooldown;
    this.getTargetEnemy();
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
    if (this.hasPerk("ks_inq_10_sanctified_ash") && this.getLivingEnemies().some((e) => e.burn > 0)) {
      this.player.gainBlock(3);
      this.addLog("정화된 잿불 발동! 화상 적 대응 방어도 +3");
    }
    if (this.hasPerk("ks_rogue_10_venom_spread") && this.getLivingEnemies().some((e) => e.poison > 0)) {
      this.player.gainBlock(3);
      this.addLog("☠️ 독니 확산 발동! 중독 적 대응 방어도 +3");
    }
    const wrEnd = this.weaponResonances || {};
    if (this.hasPerk("ks_iron_20_fortress") && (wrEnd.shield || this.player.isShield) && this.blockCardsPlayedThisTurn >= 2 && this.player.block > 0) {
      this.fortressRetainNextTurn = true;
      this.addLog("🏰 불굴의 성채 예약! 다음 턴 남은 방어도의 50% 유지");
    }
    if (this.player.smiteBuffTurns > 0) {
      this.player.smiteBuffTurns -= 1;
      if (this.player.smiteBuffTurns === 0) {
        this.player.smiteBuffBonus = 0;
      }
    }
    if (this.player.weak > 0) {
      this.player.weak = Math.max(0, this.player.weak - 1);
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
    const enemyFx = {};
    const enemyAttacks = [];
    const enemyTurnKills = [];

    const actors = [...this.getLivingEnemies()].sort(
      (a, b) => Math.abs(a.pos - this.player.pos) - Math.abs(b.pos - this.player.pos)
    );
    let eternalHemCountedTurn = false;

    for (const enemy of actors) {
      if (!enemy.isAlive() || !this.player.isAlive()) continue;
      const snapEhp = enemy.hp;
      let didLunge = false;
      enemy.block = 0;
      enemy.thorns = 0;

      if (enemy.poison > 0) {
        const eternal = this.hasPerk("ks_rogue_30_eternal_venom");
        const pDmg = eternal ? Math.max(1, Math.round(enemy.poison * 1.25)) : enemy.poison;
        enemy.takeDamage(pDmg, true);
        if (!eternal) {
          enemy.poison = Math.max(0, enemy.poison - 1);
        }
        this.addLog(`중독 발동! ${enemy.name}에게 방어 무시 피해 ${pDmg}${eternal ? " (불멸의 맹독 유지)" : ""}`);
        if (!enemy.isAlive()) {
          enemyFx[enemy.uid] = { hit: true, popup: `-${Math.max(0, snapEhp - enemy.hp)}` };
          this.addLog(`💀 ${enemy.name} 중독으로 쓰러짐!`);
          this.handlePlagueSpreadOnKill(enemy);
          continue;
        }
      }

      if (enemy.burn > 0) {
        const purSun = this.hasPerk("ks_inq_30_purifying_sun");
        const bDmg = purSun ? Math.max(1, Math.round(enemy.burn * 1.25)) : enemy.burn;
        enemy.takeDamage(bDmg, true);
        enemy.burn = Math.max(0, enemy.burn - 1);
        this.addLog(`화상 발동! ${enemy.name}에게 방어 무시 화염 피해 ${bDmg}${purSun ? " (정화의 태양)" : ""}`);
        if (!enemy.isAlive()) {
          enemyFx[enemy.uid] = { hit: true, popup: `-${Math.max(0, snapEhp - enemy.hp)}` };
          this.addLog(`💀 ${enemy.name} 화상으로 쓰러짐!`);
          this.handlePlagueSpreadOnKill(enemy);
          if (purSun) {
            const { healed } = this.healPlayerWithOverheal(6, "정화의 태양");
            this.run.torch = Math.min(100, this.run.torch + 8);
            this.addLog(`🌟 정화의 태양 처치 보상! 체력 +${healed} · 횃불 +8%`);
          }
          continue;
        }
      }

      if (enemy.bleed > 0) {
        const eternalHem = this.hasPerk("ks_blood_30_eternal_hemorrhage");
        const blDmg = eternalHem ? Math.max(1, Math.round(enemy.bleed * 1.25)) : enemy.bleed;
        enemy.takeDamage(blDmg, true);
        if (!eternalHem) {
          enemy.bleed = Math.max(0, enemy.bleed - 1);
        }
        this.addLog(`🩸 출혈 발동! ${enemy.name}에게 방어 무시 출혈 피해 ${blDmg}${eternalHem ? " (끝없는 출혈 유지)" : ""}`);
        if (eternalHem) {
          const drainAmt = Math.max(1, Math.round(blDmg * 0.3));
          const { healed: hemHeal } = this.healPlayerWithOverheal(drainAmt, "끝없는 출혈");
          if (!eternalHemCountedTurn) {
            eternalHemCountedTurn = true;
            this.bloodCycleActionsThisCombat += 1;
          }
          if (hemHeal > 0) this.addLog(`🌘 끝없는 출혈 흡수! 체력 +${hemHeal}`);
        }
        if (!enemy.isAlive()) {
          enemyFx[enemy.uid] = { hit: true, popup: `-${Math.max(0, snapEhp - enemy.hp)}` };
          this.addLog(`💀 ${enemy.name} 출혈로 쓰러짐!`);
          this.handlePlagueSpreadOnKill(enemy);
          this.handleSanguineFeastOnKill(enemy, true);
          continue;
        }
      }

      const usedIntentIdx = enemy.intentIndex || 0;
      const intent = this.getEnemyIntent(enemy);
      if (enemy.def && enemy.def.bossAI) {
        enemy.intentUseCounts = enemy.intentUseCounts || {};
        enemy.intentUseCounts[usedIntentIdx] = (enemy.intentUseCounts[usedIntentIdx] || 0) + 1;
        enemy.recentIntentIndices = [...(enemy.recentIntentIndices || []), usedIntentIdx].slice(-2);
      } else {
        enemy.intentIndex = usedIntentIdx + 1;
      }

      if (intent.moveTowards) this.moveUnit(enemy, this.player, intent.moveTowards);

      const dist = this.distance(enemy);
      if (dist > intent.maxRange) this.moveUnit(enemy, this.player, 1);
      else if (dist < intent.minRange) this.moveUnit(enemy, this.player, -1);

      if (intent.block) enemy.gainBlock(intent.block);
      if (intent.selfHeal) {
        const eh = enemy.heal(intent.selfHeal);
        this.addLog(`💚 ${enemy.name}의 [${intent.name}]! 방어도 +${intent.block || 0} · 체력 +${eh} 재생!`);
      }
      if (intent.selfStrength) {
        enemy.strength = (enemy.strength || 0) + intent.selfStrength;
        this.addLog(`🔥 ${enemy.name}의 [${intent.name}]! 영구 피해 +${intent.selfStrength} (누적 +${enemy.strength})`);
      }
      if (intent.selfThorns) {
        enemy.thorns = (enemy.thorns || 0) + intent.selfThorns;
        this.addLog(`🌵 ${enemy.name}의 [${intent.name}]! 방어도 +${intent.block || 0} · 가시 반격 ${enemy.thorns} 전개!`);
      }

      const newDist = this.distance(enemy);
      const isSpecialPose = Boolean(
        enemy.isBoss &&
        (intent.phase2Only ||
          ((enemy.phase || 1) >= 2 &&
            (intent.type === "heavy" || intent.selfHeal || intent.selfStrength || intent.selfThorns || (intent.hits || 1) >= 2)))
      );
      const actionPoseMode = isSpecialPose ? "special" : "attack";
      let applyBossDebuffs = false;

      if ((intent.damage || 0) > 0 && newDist >= intent.minRange && newDist <= intent.maxRange) {
        didLunge = true;
        if (this.player.stealth > 0) {
          this.player.stealth -= 1;
          enemyAttacks.push({
            enemyUid: enemy.uid,
            fromTile: enemy.pos,
            toTile: this.player.pos,
            dmg: 0,
            blocked: 0,
            fullyBlocked: false,
            stealthDodged: true,
            isMagic: intent.damageKind === "magic",
            isRanged: newDist >= 2,
            isSpecial: isSpecialPose,
            poseMode: actionPoseMode
          });
          this.addLog(`은신 회피! ${enemy.name}의 [${intent.name}]을(를) 완전히 흘려냈습니다!`);
          if (this.hasPerk("ks_rogue_20_first_veil")) {
            this.player.nextTurnEnergy += 1;
            this.player.nextTurnDrawBonus = (this.player.nextTurnDrawBonus || 0) + 1;
            this.addLog("🌑 그림자 첫걸음 반격 준비! 다음 턴 행동력 +1 · 드로우 +1");
          }
        } else {
          applyBossDebuffs = true;
          const enemyHits = Math.max(1, intent.hits || 1);
          const armorPen = Math.max(0, Math.min(0.8, intent.armorPenPct || 0));
          for (let ehIdx = 0; ehIdx < enemyHits && enemy.isAlive() && this.player.isAlive(); ehIdx++) {
            const rawEnemyDmg =
              enemy.weak > 0
                ? Math.max(1, Math.floor(intent.damage * 0.75))
                : intent.damage;
            const isMagicIntent = intent.damageKind === "magic";
            const basePlayerResist = isMagicIntent ? this.player.wardRating : this.player.armorRating;
            const effPlayerResist = armorPen > 0 ? Math.round(basePlayerResist * (1 - armorPen)) : basePlayerResist;
            const mit = applyDamageReduction(rawEnemyDmg, effPlayerResist);
            let incomingDmg = mit.finalDamage;
            let graceTag = "";
            let divineTriggered = false;
            if (this.player.divineProtectionTurns > 0 && incomingDmg > 0) {
              incomingDmg = Math.max(1, Math.floor(incomingDmg * 0.5));
              graceTag = " · 🛡️신의 은총 -50%";
              divineTriggered = true;
            } else if (this.player.divineProtection > 0 && incomingDmg > 0) {
              this.player.divineProtection -= 1;
              incomingDmg = Math.max(1, Math.floor(incomingDmg * 0.5));
              graceTag = " · 🛡️신의 가호 -50%";
              divineTriggered = true;
            }
            const weakTag = enemy.weak > 0 ? " 약화" : "";
            const hitTag = enemyHits > 1 ? ` (${ehIdx + 1}/${enemyHits}타)` : "";
            const penTag = armorPen > 0 ? ` · 관통 ${Math.round(armorPen * 100)}%` : "";
            const mitTag = mit.reducedPct > 0 ? ` · ${isMagicIntent ? "항마" : "갑주"} -${mit.reducedPct}%` : "";
            const res = this.player.takeDamage(incomingDmg, false, armorPen);
            enemyAttacks.push({
              enemyUid: enemy.uid,
              fromTile: enemy.pos,
              toTile: this.player.pos,
              dmg: res.hpLoss,
              blocked: res.blocked,
              fullyBlocked: Boolean(res.fullyBlocked),
              stealthDodged: false,
              isMagic: isMagicIntent,
              isRanged: newDist >= 2,
              isSpecial: isSpecialPose,
              poseMode: actionPoseMode,
              hitIndex: ehIdx
            });
            this.addLog(`${enemy.name}의 [${intent.name}]${hitTag}${weakTag}! ${incomingDmg} 피해${penTag}${mitTag}${graceTag} (막음 ${res.blocked}, 체력 -${res.hpLoss})`);

            if (intent.lifesteal && res.hpLoss > 0 && enemy.isAlive()) {
              const eDrain = Math.max(1, Math.round(res.hpLoss * intent.lifesteal));
              const eHealed = enemy.heal(eDrain);
              if (eHealed > 0) this.addLog(`🩸 ${enemy.name} 흡혈! 체력 +${eHealed} 회복`);
            }

            if (this.player.thorns > 0 && enemy.isAlive()) {
              enemy.takeDamage(this.player.thorns);
              this.addLog(`가시 반격! ${enemy.name}에게 ${this.player.thorns} 피해!`);
            }
            if ((this.player.decoyCounter || 0) > 0 && enemy.isAlive()) {
              this.player.decoyCounter -= 1;
              this.applyPoisonToEnemy(enemy, 2);
              enemy.weak += 1;
              this.addLog(`👤 그림자 분신 반격! ${enemy.name}에게 중독 +2 & 약화 1턴!`);
            }
            if ((this.player.hunterTrapCounter || 0) > 0 && enemy.isAlive()) {
              this.player.hunterTrapCounter -= 1;
              enemy.mark += 1;
              this.sniperPrepActionsThisCombat += 1;
              this.pushOrPullEnemy(enemy, 1, null);
              this.addLog(`🪤 사냥꾼의 덫 발동! ${enemy.name} 1칸 밀쳐냄 & 표식 +1!`);
            }
            if ((this.player.bloodCounter || 0) > 0 && enemy.isAlive()) {
              this.player.bloodCounter -= 1;
              this.applyBleedToEnemy(enemy, 3);
              const rCap = this.player.maxRage || 8;
              this.player.rage = Math.min(rCap, this.player.rage + 1);
              this.addLog(`🩸 상처의 반격 발동! ${enemy.name} 출혈 +3 & 광폭 +1 (${this.player.rage}/${rCap})!`);
            }
            if ((this.player.aetherCounter || 0) > 0 && enemy.isAlive()) {
              this.player.aetherCounter -= 1;
              this.pushOrPullEnemy(enemy, 1, null);
              this.gainRunes(2, "🪞 에테르 거울 반격");
              this.addLog(`🪞 에테르 거울 반격! ${enemy.name} 1칸 밀쳐냄 & 룬 충전 +2!`);
            }
            if (res.fullyBlocked && this.hasPerk("ks_iron_10_counter") && enemy.isAlive()) {
              const cDmg = 8;
              enemy.takeDamage(cDmg);
              this.addLog(`🛡️ 철벽 반격 발동! ${enemy.name}에게 ${cDmg} 반격 피해!`);
            }
            if (divineTriggered && this.hasPerk("ks_inq_20_divine_shield") && enemy.isAlive()) {
              enemy.takeDamage(6, true);
              if (enemy.isAlive()) this.applyBurnToEnemy(enemy, 2);
              this.addLog(`🛡️ 천사의 가호 반격! ${enemy.name}에게 방어 무시 6 피해 & 화상 2!`);
            }
            this.tryTriggerPlayerDeathSave();
          }

          if (intent.knockback && this.player.isAlive()) {
            const posBeforeKb = this.player.pos;
            const pushed = this.moveUnit(this.player, enemy, -intent.knockback);
            if (pushed < intent.knockback && (this.player.pos === 0 || this.player.pos === this.maxTile)) {
              const wallRes = this.player.takeDamage(5);
              this.addLog(`🧱 벽 충돌! 추가 피해 5 (막음 ${wallRes.blocked}, 체력 -${wallRes.hpLoss})`);
              this.tryTriggerPlayerDeathSave();
            }
            void posBeforeKb;
          }
          if (intent.pullPlayer && this.player.isAlive()) {
            const pulled = this.moveUnit(this.player, enemy, intent.pullPlayer);
            if (pulled > 0) this.addLog(`⛓️ ${enemy.name}의 사슬! 플레이어가 ${pulled}칸 끌려왔습니다!`);
          }
        }
      } else if ((intent.damage || 0) === 0) {
        applyBossDebuffs = true;
        if (!intent.selfHeal && !intent.selfStrength && !intent.selfThorns) {
          this.addLog(`🛡️ ${enemy.name}의 [${intent.name}]! 방어도 +${intent.block || 0}`);
        }
      } else {
        this.addLog(`${enemy.name}이(가) 거리를 좁혔으나 사거리가 닿지 않았습니다!`);
      }

      if (applyBossDebuffs && this.player.isAlive()) {
        if (intent.playerPoison) {
          this.player.poison = (this.player.poison || 0) + intent.playerPoison;
          this.addLog(`☠️ 중독 +${intent.playerPoison} 감염! (현재 중독 ${this.player.poison})`);
        }
        if (intent.playerBleed) {
          this.player.bleed = (this.player.bleed || 0) + intent.playerBleed;
          this.addLog(`🩸 출혈 +${intent.playerBleed} 부여! (현재 출혈 ${this.player.bleed})`);
        }
        if (intent.playerWeak) {
          this.player.weak = (this.player.weak || 0) + intent.playerWeak;
          this.addLog(`💢 약화 ${intent.playerWeak}턴 부여! (플레이어 공격 피해 -25%)`);
        }
        if (intent.playerEnergyDrain) {
          this.player.nextTurnEnergyDrain = (this.player.nextTurnEnergyDrain || 0) + intent.playerEnergyDrain;
          this.addLog(`💀 다음 턴 행동력 -${intent.playerEnergyDrain} 예약!`);
        }
        if (intent.torchDrain) {
          this.run.torch = Math.max(0, this.run.torch - intent.torchDrain);
          this.addLog(`🌑 냉기 침식! 횃불 -${intent.torchDrain}% (현재 ${this.run.torch}%)`);
        }
      }

      if (enemy.weak > 0) {
        enemy.weak = Math.max(0, enemy.weak - 1);
      }

      if (intent.moveAway && enemy.isAlive()) {
        this.moveUnit(enemy, this.player, -intent.moveAway);
      }
      if (enemy.isAlive() && enemy.def && enemy.def.bossAI) {
        enemy.intentIndex = this.pickNextBossIntentIndex(enemy, usedIntentIdx);
      }

      const eLoss = Math.max(0, snapEhp - enemy.hp);
      const didSkillAction = Boolean((intent.damage || 0) === 0 && (intent.block || intent.selfHeal || intent.selfStrength || intent.selfThorns));
      if (didLunge || didSkillAction || eLoss > 0) {
        enemyFx[enemy.uid] = {
          lunge: didLunge,
          skillPose: didSkillAction,
          isSpecial: isSpecialPose,
          poseMode: actionPoseMode,
          hit: eLoss > 0,
          popup: eLoss > 0 ? `-${eLoss}` : ""
        };
      }
    }

    actors.forEach((en) => {
      if (!en.isAlive()) {
        enemyTurnKills.push({ uid: en.uid, tile: en.pos, isBoss: Boolean(en.isBoss) });
      }
    });
    const pHpLoss = Math.max(0, snapPlayerHp - this.player.hp);
    const pBlkUsed = Math.max(0, snapPlayerBlock - this.player.block);
    const anyStealthDodged = enemyAttacks.some((a) => a.stealthDodged);
    const anyFullyBlocked = enemyAttacks.some((a) => a.fullyBlocked);
    const enemyShake = pHpLoss >= 10 ? 3 : pHpLoss > 0 ? 2 : anyFullyBlocked ? 1 : 0;
    this.recordFx({
      actor: "enemy",
      tempo: "heavy",
      enemyLunge: Object.values(enemyFx).some((x) => x.lunge),
      playerHit: pHpLoss > 0,
      enemyHit: Object.values(enemyFx).some((x) => x.hit),
      playerPosAfter: this.player.pos,
      enemyAttacks,
      fxKills: enemyTurnKills,
      stealthDodged: anyStealthDodged,
      fullyBlocked: anyFullyBlocked,
      shakeLevel: enemyShake,
      enemyFx,
      playerPopup: pHpLoss > 0 ? `-${pHpLoss}` : anyStealthDodged ? "💨 회피!" : anyFullyBlocked ? "🛡️ 완전 방어!" : pBlkUsed > 0 ? `🛡️막음` : "",
      playerPopupKind: pHpLoss > 0 ? "dmg" : anyStealthDodged ? "stealth" : "block"
    });
    this.getTargetEnemy();
  }

  checkOutcome() {
    this.checkBossPhaseTransitions();
    this.run.hp = this.player.hp;
    if (this.getLivingEnemies().length === 0) {
      this.status = "victory";
      if (this.hasInscription("insc_vampire_fang")) {
        this.run.hp = Math.min(this.run.maxHp, this.run.hp + 8);
      }
      if ((this.perkBonuses.victoryHeal || 0) > 0) {
        this.run.hp = Math.min(this.run.maxHp, this.run.hp + this.perkBonuses.victoryHeal);
      }
      if (this.hasInscription("insc_ember_heart")) {
        this.run.torch = Math.min(100, this.run.torch + 15);
      }
      if (this.hideout.victoryTorchGain > 0) {
        this.run.torch = Math.min(100, this.run.torch + this.hideout.victoryTorchGain);
      }
      if ((this.perkBonuses.victoryTorchGain || 0) > 0) {
        this.run.torch = Math.min(100, this.run.torch + this.perkBonuses.victoryTorchGain);
      }
    } else if (!this.player.isAlive()) {
      this.status = "defeat";
    }
  }
}
