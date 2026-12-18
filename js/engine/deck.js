export function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class DeckManager {
  constructor(cardIds, cardMap, burdenCount = 0, signatureCardId = null) {
    let uid = 1;
    const allIds = [...cardIds];
    for (let i = 0; i < burdenCount; i++) {
      allIds.push("heavy_burden");
    }
    this.drawPile = shuffle(
      allIds
        .map((id) => (cardMap[id] ? { uid: uid++, ...cardMap[id] } : null))
        .filter(Boolean)
    );
    this.innateQueue = [];
    if (signatureCardId && cardMap[signatureCardId]) {
      this.innateQueue.push({ uid: uid++, ...cardMap[signatureCardId] });
    }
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
