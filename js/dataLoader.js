/**
 * data/*.json 파일을 비동기로 불러와 통합 데이터 객체를 반환합니다.
 * GitHub Pages(HTTPS) 환경에서 바로 작동합니다.
 */
export async function loadGameData() {
  const files = {
    cards: "./data/cards.json",
    equipment: "./data/equipment.json",
    skills: "./data/skills.json",
    perks: "./data/perks.json",
    enemies: "./data/enemies.json"
  };

  const entries = await Promise.all(
    Object.entries(files).map(async ([key, path]) => {
      const res = await fetch(path);
      if (!res.ok) {
        throw new Error(`데이터 로드 실패: ${path} (${res.status})`);
      }
      return [key, await res.json()];
    })
  );

  const raw = Object.fromEntries(entries);

  const cardMap = Object.fromEntries(raw.cards.cards.map((c) => [c.id, c]));
  const itemMap = Object.fromEntries(raw.equipment.items.map((i) => [i.id, i]));
  const treasureMap = Object.fromEntries(raw.equipment.treasures.map((t) => [t.id, t]));
  const skillMap = Object.fromEntries(raw.skills.skills.map((s) => [s.id, s]));
  const perkMap = Object.fromEntries(raw.perks.lobbyPerks.map((p) => [p.id, p]));
  const inscriptionMap = Object.fromEntries(
    raw.perks.dungeonInscriptions.map((i) => [i.id, i])
  );

  return {
    cards: raw.cards.cards,
    cardMap,
    items: raw.equipment.items,
    itemMap,
    treasures: raw.equipment.treasures,
    treasureMap,
    skills: raw.skills.skills,
    skillMap,
    lobbyPerks: raw.perks.lobbyPerks,
    perkMap,
    inscriptions: raw.perks.dungeonInscriptions,
    inscriptionMap,
    floors: raw.enemies.floors,
    enemyUnits: raw.enemies.units
  };
}
