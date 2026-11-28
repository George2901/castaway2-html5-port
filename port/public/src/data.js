// Data loading for the Castaway 2 port. The JSON files are produced by tools/extract/extract.py.
export async function loadData() {
  const names = ['maps', 'items', 'enemies', 'recipes', 'quests', 'gates', 'sigils', 'sounds', 'stores', 'statues', 'skills', 'dialogues', 'manifest'];
  const files = await Promise.all(names.map((n) => fetch(`./data/${n}.json`).then((r) => {
    if (!r.ok) throw new Error(`cannot load data/${n}.json: ${r.status}`);
    return r.json();
  })));
  const [maps, items, enemies, recipes, quests, gates, sigils, sounds, stores, statues, skills, dialogues, manifest] = files;
  // Items are keyed by their qualified class (Armor.Arms.Golem) because short names collide
  // between packages. Add short aliases so content references (loot tables, recipes) resolve.
  for (const key of Object.keys(items)) {
    const short = key.split('.').pop();
    if (!(short in items)) items[short] = items[key];
  }
  return {
    maps: maps.maps,
    items,
    enemies,
    recipes,
    quests,
    gates,
    sigils,
    sounds,
    stores,
    statues,
    skills,
    dialogues,
    manifest,
  };
}

export const TILE = 48;

// Map keys are "Area1/Map1"; order them by area then number.
export function sortedMapKeys(maps) {
  return Object.keys(maps).sort((a, b) => {
    const pa = a.match(/Area(\d+)\/Map(\d+)/);
    const pb = b.match(/Area(\d+)\/Map(\d+)/);
    return Number(pa[1]) - Number(pb[1]) || Number(pa[2]) - Number(pb[2]);
  });
}
