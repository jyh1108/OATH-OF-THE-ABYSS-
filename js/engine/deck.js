export function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class DeckManager {
  constructor(cardIds, cardMap, burdenCount = 0) {
    this.cardMap = cardMap;
    let uid = 1;
    const allIds = [...cardIds];
    for (let i = 0; i < burdenCount; i++) {
      allIds.push("heavy_burden");
    }
    this.drawPile = shuffle(
      allIds.map((id) => ({ uid: uid++, ...cardMap[id] }))
    );
    this.hand = [];
    this.discardPile = [];
    this.exhaustPile = [];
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

  discardHand() {
    while (this.hand.length > 0) {
      this.discardPile.push(this.hand.pop());
    }
  }
}
