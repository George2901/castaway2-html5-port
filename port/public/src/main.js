// Entry point: loads data and sprites, wires the title screen, input and the main loop.
import { loadData } from './data.js';
import { loadSprites, spriteCount } from './assets.js';
import { Game } from './game.js';
import { Panels, toast } from './ui.js';
import { hasSave, saveGame, loadGame, clearSave } from './save.js';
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
  titleEl.classList.add('hidden');
  game = new Game(data, canvas);
  game.onToast = toast;
  game.onOpenSigil = (sigil) => panels.show('quests', { sigil });
  game.onOpenPanel = (kind, ctx) => panels.show(kind, ctx);
  game.onSave = (save, auto) => {
    if (saveGame(save, auto) && !auto) toast('Game saved');
  };
  if (fresh) {
    const name = (window.prompt('Name your castaway:', 'Castaway') || 'Castaway').trim().slice(0, 14) || 'Castaway';
    game.newGame(name);
  } else {
    const save = loadGame();
    if (!save) return;
    game.fromSave(save);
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
    return;
  }
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (panels?.open) return;
  if (k === 'i') { panels.toggle('inventory'); return; }
  if (k === 'c') { panels.toggle('crafting'); return; }
  if (k === 'q') { panels.toggle('quests'); return; }
  if (k === 'p') { panels.toggle('stable'); return; }
  if (k === 'k') { panels.toggle('skills'); return; }
  if (/^[1-8]$/.test(k) && game) { game.castSlot(Number(k) - 1); return; }
  if (k === 'e') { game.interact(); return; }
  if (k === 'm') { toast(toggleMute() ? 'Sound off' : 'Sound on'); return; }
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
  if (e.button === 0) game.heroAttack();
});

btnNew.addEventListener('click', () => { playMusic('musicTitle'); startGame(true); });
btnContinue.addEventListener('click', () => { playMusic('musicTitle'); startGame(false); });

(async function boot() {
  versionEl.textContent = 'porting build - data from Castaway 2 v1.26';
  try {
    data = await loadData();
    initSounds(data.sounds);
    await loadSprites(data.manifest);
    versionEl.textContent = `data loaded: ${Object.keys(data.maps).length} maps, ${Object.keys(data.items).length} items, ` +
      `${Object.keys(data.enemies).length} enemies, ${data.recipes.length} recipes, ${spriteCount()} sprite classes`;
    btnContinue.disabled = !hasSave();
    if (!hasSave()) btnContinue.classList.add('dim');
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
  game.onOpenPanel = (kind, ctx) => panels.show(kind, ctx);
    game.onSave = (save, auto) => { saveGame(save, auto); };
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
  game.onOpenPanel = (kind, ctx) => panels.show(kind, ctx);
    game.onSave = (save, auto) => { saveGame(save, auto); };
    game.fromSave(loadGame());
    panels = new Panels(game, data);
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
    return true;
  },
  save: () => game && saveGame(game.toSave()),
  load: () => loadGame(),
  clear: () => clearSave(),
};
