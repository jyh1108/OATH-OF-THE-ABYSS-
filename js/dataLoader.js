let cachedPatchNotesPromise = null;

/**
 * 244KB 대용량 패치노트 JSON을 최초 부팅 경로에서 분리해 온디맨드/백그라운드 지연 로드 (v1.22)
 */
export function loadPatchNotesData() {
  if (cachedPatchNotesPromise) return cachedPatchNotesPromise;
  cachedPatchNotesPromise = fetch("./data/patchNotes.json")
    .then((res) => {
      if (!res.ok) throw new Error(`패치노트 로드 실패 (${res.status})`);
      return res.json();
    })
    .catch(() => null);
  return cachedPatchNotesPromise;
}

export async function loadGameData() {
  const files = {
    classes: "./data/classes.json",
    cards: "./data/cards.json",
    equipment: "./data/equipment.json",
    skills: "./data/skills.json",
    perks: "./data/perks.json",
    enemies: "./data/enemies.json",
    quests: "./data/quests.json",
    hideout: "./data/hideout.json",
    sprites: "./data/sprites.json"
  };

  const entries = await Promise.all(
    Object.entries(files).map(async ([key, path]) => {
      const res = await fetch(path);
      if (!res.ok) throw new Error(`데이터 로드 실패: ${path} (${res.status})`);
      return [key, await res.json()];
    })
  );

  const raw = Object.fromEntries(entries);
  const classMap = Object.fromEntries(raw.classes.classes.map((c) => [c.id, c]));
  const upcomingClasses = raw.classes.upcomingClasses || [];
  const cardMap = Object.fromEntries(raw.cards.cards.map((c) => [c.id, c]));
  const itemMap = Object.fromEntries(raw.equipment.items.map((i) => [i.id, i]));
  const treasureMap = Object.fromEntries(raw.equipment.treasures.map((t) => [t.id, t]));
  const skillMap = Object.fromEntries(raw.skills.skills.map((s) => [s.id, s]));
  const perkMap = Object.fromEntries(raw.perks.lobbyPerks.map((p) => [p.id, p]));
  const inscriptionMap = Object.fromEntries(
    raw.perks.dungeonInscriptions.map((i) => [i.id, i])
  );
  const materials = raw.hideout.materials || [];
  const materialMap = Object.fromEntries(materials.map((m) => [m.id, m]));
  const facilities = raw.hideout.facilities || [];
  const facilityMap = Object.fromEntries(facilities.map((f) => [f.id, f]));
  const recipes = raw.hideout.recipes || [];
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));

  return {
    classes: raw.classes.classes,
    classMap,
    upcomingClasses,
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
    classPerkTrees: raw.perks.classPerkTrees || {},
    inscriptions: raw.perks.dungeonInscriptions,
    inscriptionMap,
    floors: raw.enemies.floors,
    enemyUnits: raw.enemies.units,
    merchants: raw.quests.merchants,
    quests: raw.quests.quests,
    dungeons: raw.quests.dungeons,
    materials,
    materialMap,
    facilities,
    facilityMap,
    recipes,
    recipeMap,
    patchNotes: null,
    sprites: raw.sprites
  };
}
