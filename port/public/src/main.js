// Entry point: loads data and sprites, wires the title screen, input and the main loop.
import { loadData } from './data.js';
import { loadSprites, spriteCount } from './assets.js';
import { Game } from './game.js';
import { Panels, toast } from './ui.js';
import { hasAnySave, latestSave, readSlot, writeSlot, deleteSlot, migrateOldSave, listSaves, SLOT_AUTO, formatDate } from './save.js';
import { initSounds, playMusic, toggleMute, isMuted } from './sounds.js';

const canvas = document.getElementById('cv');
const titleEl = document.getElementById('title');
const btnNew = document.getElementById('btnNew');
const btnContinue = document.getElementById('btnContinue');
const versionEl = document.getElementById('titleVersion');

let data = null;
let game = null;
let panels = null;
let running = false;
let last = 0;
let autosaveTimer = 0;

function fit() {
  const scale = Math.min(window.innerWidth / 720, window.innerHeight / 528);
  document.getElementById('stage').style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fit);
fit();

function startGame(fresh) {
  if (!data) {
    versionEl.textContent = 'Still loading the game assets, please wait a few seconds...';
    return;
  }
  titleEl.classList.add('hidden');
  game = new Game(data, canvas);
  game.onToast = toast;
  game.onOpenSigil = (sigil) => panels.show('quests', { sigil });
  game.onOpenPanel = (kind, ctx) => panels.show(kind, ctx);
  game.onSave = (save, auto) => {
    const slot = auto ? SLOT_AUTO : (game.slot || 1);
    if (writeSlot(slot, save, auto) && !auto) toast(`Saved to slot ${slot}`);
  };
  game.onLoadSlot = (slot) => {
    const entry = readSlot(slot);
    if (!entry) { toast('Empty slot'); return; }
    game.slot = slot;
    game.fromSave(entry.save);
    toast(`Loaded slot ${slot}`);
  };
  if (fresh) {
    const name = (window.prompt('Name your castaway:', 'Castaway') || 'Castaway').trim().slice(0, 14) || 'Castaway';
    game.slot = 1;
    game.newGame(name);
  } else {
    const best = latestSave();
    if (!best) return;
    game.slot = best.slot;
    game.fromSave(best.entry.save);
  }
  panels = new Panels(game, data);
  running = true;
  last = performance.now();
  autosaveTimer = 60;
  requestAnimationFrame(loop);
}

function loop(now) {
  if (!running || !game) return;
  const dt = Math.min(0.05, (now - last) / 1000) || 0;
  last = now;
  if (!game.paused) game.update(dt);
  game.render();
  if (!game.paused) {
    autosaveTimer -= dt;
    if (autosaveTimer <= 0) {
      autosaveTimer = 60;
      game.save(true);
    }
  }
  requestAnimationFrame(loop);
}

function onKeyDown(e) {
  const k = e.key.toLowerCase();
  if (!game) return;
  if (k === 'escape') {
    if (panels?.open) panels.close();
    if (game && game.worldMapOpen) game.toggleWorldMap();
    if (game && game.dialogue) game.advanceDialogue();
    return;
  }
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (game.dialogue) {
    e.preventDefault();
    game.advanceDialogue();
    return;
  }
  if (panels?.open) return;
  if (k === 'i') { panels.toggle('inventory'); return; }
  if (k === 'c') { panels.toggle('crafting'); return; }
  if (k === 'q') { panels.toggle('quests'); return; }
  if (k === 'p') { panels.toggle('stable'); return; }
  if (k === 'k') { panels.toggle('skills'); return; }
  if (k === 'o') { panels.toggle('save'); return; }
  if (k === 'm') { game.toggleWorldMap(); return; }
  if (k === 'u') { toast(toggleMute() ? 'Sound off' : 'Sound on'); return; }
  if (/^[1-8]$/.test(k) && game) { game.castSlot(Number(k) - 1); return; }
  if (k === 'e') { game.interact(); return; }
  if (k === ' ') { game.heroAttack(); return; }
  if (k === 'z') { game.useItem('Items.HealthPotion_sm'); return; }
  if (k === 'x') { game.useItem('Items.ManaPotion_sm'); return; }
  game.keys.add(k);
}
function onKeyUp(e) {
  if (!game) return;
  game.keys.delete(e.key.toLowerCase());
}
window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
canvas.addEventListener('mousedown', (e) => {
  if (!game || panels?.open) return;
  if (game.dialogue) { game.advanceDialogue(); return; }
  if (e.button === 0) game.heroAttack();
});

btnNew.disabled = true;
btnContinue.disabled = true;
btnNew.addEventListener('click', () => { playMusic('musicTitle'); startGame(true); });
btnContinue.addEventListener('click', () => { playMusic('musicTitle'); startGame(false); });

(async function boot() {
  versionEl.textContent = 'porting build - data from Castaway 2 v1.26';
  try {
    versionEl.textContent = 'Loading data...';
    data = await loadData();
    initSounds(data.sounds);
    versionEl.textContent = 'Loading sprites... 0%';
    await loadSprites(data.manifest, (done, total) => {
      versionEl.textContent = `Loading sprites... ${Math.round((done / total) * 100)}%`;
    });
    versionEl.textContent = `data loaded: ${Object.keys(data.maps).length} maps, ${Object.keys(data.items).length} items, ` +
      `${Object.keys(data.enemies).length} enemies, ${data.recipes.length} recipes, ${spriteCount()} sprite classes`;
    migrateOldSave();
    btnNew.disabled = false;
    btnContinue.disabled = !hasAnySave();
    if (!hasAnySave()) btnContinue.classList.add('dim');
  } catch (err) {
    versionEl.textContent = 'LOAD ERROR: ' + (err && err.message ? err.message : err);
    console.error(err);
  }
})();

// debug hooks for automated checks
window.__castaway = {
  get game() { return game; },
  startNew(name = 'Castaway') {
    titleEl.classList.add('hidden');
    game = new Game(data, canvas);
    game.onToast = toast;
    game.onOpenSigil = (sigil) => panels.show('quests', { sigil });
    game.onOpenPanel = (kind, ctx) => panels.show(kind, ctx);
    game.onSave = (save, auto) => { writeSlot(auto ? SLOT_AUTO : (game.slot || 1), save, auto); };
    game.onLoadSlot = (slot) => {
      const entry = readSlot(slot);
      if (!entry) return false;
      game.slot = slot;
      game.fromSave(entry.save);
      return true;
    };
    game.slot = 1;
    game.newGame(name);
    panels = new Panels(game, data);
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
    return true;
  },
  startFromSave() {
    titleEl.classList.add('hidden');
    game = new Game(data, canvas);
    game.onToast = toast;
    game.onOpenSigil = (sigil) => panels.show('quests', { sigil });
    game.onOpenPanel = (kind, ctx) => panels.show(kind, ctx);
    game.onSave = (save, auto) => { writeSlot(auto ? SLOT_AUTO : (game.slot || 1), save, auto); };
    game.onLoadSlot = (slot) => {
      const entry = readSlot(slot);
      if (!entry) return false;
      game.slot = slot;
      game.fromSave(entry.save);
      return true;
    };
    const dbgBest = latestSave();
    if (!dbgBest) return false;
    game.slot = dbgBest.slot;
    game.fromSave(dbgBest.entry.save);
    panels = new Panels(game, data);
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
    return true;
  },
  skipDialogues() {
    if (!game) return false;
    game.hero.flags = game.hero.flags || {};
    for (const ev of Object.values(data.dialogues || {})) game.hero.flags[`dlg:${ev.cls}`] = true;
    if (game.dialogue) {
      game.dialogue = null;
      game.paused = false;
    }
    return true;
  },
  save: () => game && writeSlot(game.slot || 1, game.toSave()),
  load: () => latestSave(),
  clear() {
    for (const slot of [SLOT_AUTO, 1, 2, 3]) deleteSlot(slot);
  },
  slots: () => listSaves().map((s) => ({ slot: s.slot, when: s.entry ? formatDate(s.entry.savedAt) : null })),
};
