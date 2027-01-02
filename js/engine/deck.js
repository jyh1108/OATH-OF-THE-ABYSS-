export function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * 해당 카드 원본이 강화 가능한지 판별 (저주 카드 및 upgradedValues 미정의 카드 제외)
 */
export function canUpgradeCardDef(cardDef) {
  if (!cardDef || cardDef.type === "curse") return false;
  const uv = cardDef.upgradedValues;
  return Boolean(uv && typeof uv === "object" && Object.keys(uv).length > 0);
}

/**
 * 원본 cardDef를 절대 변형하지 않고, 강화 여부가 반영된 독립 카드 객체 생성
 */
export function resolveCardObject(cardDef, upgraded = false) {
  if (!cardDef) return null;
  const baseCost = Number(cardDef.cost) || 0;
  if (!upgraded || !canUpgradeCardDef(cardDef)) {
    return {
      ...cardDef,
      baseName: cardDef.name,
      baseCost,
      upgraded: false
    };
  }
  const uv = cardDef.upgradedValues;
  return {
    ...cardDef,
    ...uv,
    baseName: cardDef.name,
    baseCost,
    name: `${cardDef.name}+`,
    upgraded: true
  };
}

let runCardInstSeq = 1;

export function createRunDeckEntry(cardId, upgraded = false) {
  return {
    instId: `rc_${Date.now().toString(36)}_${runCardInstSeq++}`,
    id: cardId,
    upgraded: Boolean(upgraded)
  };
}

export function normalizeRunDeckEntry(entry) {
  if (!entry) return null;
  if (typeof entry === "string") {
    return createRunDeckEntry(entry, false);
  }
  if (typeof entry === "object" && entry.id) {
    return {
      instId: entry.instId || `rc_${Date.now().toString(36)}_${runCardInstSeq++}`,
      id: entry.id,
      upgraded: Boolean(entry.upgraded)
    };
  }
  return null;
}

/**
 * run.deckCards(인스턴스 배열)를 보장하고 레거시 run.deckIds와 동기화 유지
 */
export function ensureRunDeckCards(run) {
  if (!run) return [];
  if (!Array.isArray(run.deckCards)) {
    const srcIds = Array.isArray(run.deckIds) ? run.deckIds : [];
    run.deckCards = srcIds.map((id) => createRunDeckEntry(id, false));
  } else {
    run.deckCards = run.deckCards.map(normalizeRunDeckEntry).filter(Boolean);
  }
  run.deckIds = run.deckCards.map((e) => e.id);
  return run.deckCards;
}

export function syncRunDeckIds(run) {
  if (!run) return;
  const cards = ensureRunDeckCards(run);
  run.deckIds = cards.map((e) => e.id);
}

export function resolveRunDeckCard(entry, cardMap) {
  if (!entry || !cardMap) return null;
  const cid = typeof entry === "string" ? entry : entry.id;
  const upgraded = typeof entry === "object" ? Boolean(entry.upgraded) : false;
  const baseDef = cardMap[cid];
  if (!baseDef) return null;
  return resolveCardObject(baseDef, upgraded);
}

/**
 * 현재 탐험 덱의 실제 총 장수(일반 덱 카드 + 선천성 고유 카드) 단일 기준 (v1.23)
 */
export function getRunTotalDeckCount(run, data = null) {
  if (!run) return 0;
  const baseCount = ensureRunDeckCards(run).length;
  const hasSig = Boolean(
    run.signatureCardId &&
      (!data || !data.cardMap || data.cardMap[run.signatureCardId])
  );
  return baseCount + (hasSig ? 1 : 0);
}

export function getUpgradableRunCardCount(run, data) {
  if (!run || !data || !data.cardMap) return 0;
  let count = 0;
  if (run.signatureCardId && !run.signatureCardUpgraded) {
    const sigDef = data.cardMap[run.signatureCardId];
    if (canUpgradeCardDef(sigDef)) count += 1;
  }
  const entries = ensureRunDeckCards(run);
  for (const e of entries) {
    if (e.upgraded) continue;
    const def = data.cardMap[e.id];
    if (canUpgradeCardDef(def)) count += 1;
  }
  return count;
}

export class DeckManager {
  constructor(cardEntries, cardMap, burdenCount = 0, signatureSpec = null) {
    let uid = 1;
    const allEntries = (Array.isArray(cardEntries) ? cardEntries : []).map((entry) => {
      if (typeof entry === "string") return { id: entry, upgraded: false };
      return { id: entry.id, upgraded: Boolean(entry.upgraded) };
    });
    for (let i = 0; i < burdenCount; i++) {
      allEntries.push({ id: "heavy_burden", upgraded: false });
    }
    this.drawPile = shuffle(
      allEntries
        .map((entry) => {
          const def = cardMap[entry.id];
          if (!def) return null;
          return { uid: uid++, ...resolveCardObject(def, entry.upgraded) };
        })
        .filter(Boolean)
    );
    this.innateQueue = [];
    const sigId = typeof signatureSpec === "string" ? signatureSpec : signatureSpec && signatureSpec.id;
    const sigUp = typeof signatureSpec === "object" && signatureSpec ? Boolean(signatureSpec.upgraded) : false;
    if (sigId && cardMap[sigId]) {
      this.innateQueue.push({ uid: uid++, ...resolveCardObject(cardMap[sigId], sigUp) });
    }
    this.nextUid = uid;
    this.hand = [];
    this.discardPile = [];
    this.exhaustPile = [];
  }

  /**
   * 1턴 시작 시 선천성 고유 카드를 손패 맨 앞에 확정 배치 (일반 드로우 5장과 별도)
   */
  drawInnate() {
    if (!this.innateQueue || this.innateQueue.length === 0) return [];
    const added = [];
    while (this.innateQueue.length > 0) {
      const c = this.innateQueue.shift();
      this.hand.unshift(c);
      added.push(c);
    }
    return added;
  }

  draw(count = 1) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      if (this.drawPile.length === 0) {
        if (this.discardPile.length === 0) break;
        this.drawPile = shuffle(this.discardPile);
        this.discardPile = [];
      }
      const card = this.drawPile.pop();
      if (card) {
        this.hand.push(card);
        drawn.push(card);
      }
    }
    return drawn;
  }

  discardFromHand(uid, exhaust = false) {
    const idx = this.hand.findIndex((c) => c.uid === uid);
    if (idx === -1) return null;
    const [card] = this.hand.splice(idx, 1);
    if (exhaust) this.exhaustPile.push(card);
    else this.discardPile.push(card);
    return card;
  }

  /**
   * 강화 효과(copyToDiscard 등)로 버린 카드 더미에 강화 상태가 유지된 복사본 추가
   */
  addCopyToDiscard(card, count = 1) {
    if (!card || count <= 0) return [];
    const added = [];
    for (let i = 0; i < count; i++) {
      const clone = { ...card, uid: this.nextUid++ };
      this.discardPile.push(clone);
      added.push(clone);
    }
    return added;
  }

  /**
   * 턴 종료 시 일반 카드는 버림 더미로 이동하고, 보존(retain) 카드는 손패에 유지!
   */
  discardHand() {
    const retained = [];
    while (this.hand.length > 0) {
      const c = this.hand.pop();
      if (c && c.retain) {
        retained.unshift(c);
      } else if (c) {
        this.discardPile.push(c);
      }
    }
    this.hand = retained;
  }
}
