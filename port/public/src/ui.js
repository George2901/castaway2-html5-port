// HUD, minimap and the HTML panels (inventory, crafting, quests).
import { TILE } from './data.js';
import { expNeeded } from './combat.js';
import { drawSprite } from './assets.js';
import { listSaves, deleteSlot, formatDate, SLOT_AUTO, SLOTS } from './save.js';

const panel = () => document.getElementById('panel');
const panelTitle = () => document.getElementById('panelTitle');
const panelBody = () => document.getElementById('panelBody');

export function drawHud(ctx, game) {
  const h = game.hero;
  if (!h) return;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8,10,6,.62)';
  roundRect(ctx, 8, 8, 236, 78, 8);
  ctx.fill();

  ctx.font = 'bold 14px Trebuchet MS';
  ctx.fillStyle = '#ffe9b0';
  ctx.textAlign = 'left';
  ctx.fillText(`${h.name}`, 18, 22);
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`Lv ${h.lvl}`, 176, 22);
  ctx.fillStyle = '#f0c76a';
  ctx.font = 'bold 12px Trebuchet MS';
  ctx.fillText(`Gold ${h.gold}`, 120, 22);

  bar(ctx, 18, 34, 210, 10, h.hp / game.heroMaxHp(), '#c93b3b', `HP ${Math.max(0, Math.ceil(h.hp))}/${game.heroMaxHp()}`);
  bar(ctx, 18, 49, 210, 8, h.mp / game.heroMaxMp(), '#3b6fc9', `MP ${Math.ceil(h.mp)}/${game.heroMaxMp()}`);
  bar(ctx, 18, 62, 210, 5, h.exp / expNeeded(h.lvl), '#8fce4f', '');

  const hours = Math.floor(game.time || 0);
  const minutes = Math.floor(((game.time || 0) % 1) * 60);
  const clock = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  ctx.font = 'bold 11px Trebuchet MS';
  ctx.textAlign = 'right';
  ctx.fillStyle = hours >= 20 || hours < 6 ? '#9fb6e0' : '#ffe9b0';
  ctx.fillText(`${hours >= 20 || hours < 6 ? 'night' : 'day'} ${clock}`, 228, 74);

  if (game.prompt && !game.paused) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px Trebuchet MS';
    const text = game.prompt.text;
    const w = ctx.measureText(text).width + 22;
    ctx.fillStyle = 'rgba(8,10,6,.72)';
    roundRect(ctx, 360 - w / 2, 496, w, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(text, 360, 507);
  }

  if (game.zoneTextTimer > 0 && game.zoneText) {
    const a = Math.min(1, game.zoneTextTimer);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px Trebuchet MS';
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillText(game.zoneText, 361, 33);
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(game.zoneText, 360, 32);
    ctx.globalAlpha = 1;
  }

  if (!game.dialogue) {
    drawSlots(ctx, game);
    drawStatuses(ctx, game);
  }
  drawMinimap(ctx, game);
  ctx.restore();
}

function drawSlots(ctx, game) {
  const h = game.hero;
  const slots = h.skillSlots || [];
  const size = 38;
  const gap = 6;
  const total = 8 * (size + gap) - gap;
  let x = 360 - total / 2;
  const y = 466;
  for (let i = 0; i < 8; i++) {
    const cls = slots[i];
    ctx.fillStyle = 'rgba(8,10,6,.6)';
    roundRect(ctx, x, y, size, size, 6);
    ctx.fill();
    ctx.strokeStyle = cls ? '#a8792f' : '#4a3a22';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, size, size, 6);
    ctx.stroke();
    if (cls) {
      const sk = game.data.skills[cls];
      const icon = sk && sk.atkIco;
      const cd = (h.cooldowns && h.cooldowns[cls]) || 0;
      if (icon) drawSprite(ctx, icon, 1, x + size / 2, y + size - 4, { scale: 0.72, fallback: false });
      else {
        ctx.fillStyle = '#ffd76a';
        ctx.font = 'bold 10px Verdana';
        ctx.textAlign = 'center';
        ctx.fillText((sk && (sk.atkName || cls)).slice(0, 6), x + size / 2, y + size / 2 + 3);
      }
      if (cd > 0) {
        ctx.fillStyle = 'rgba(0,0,0,.6)';
        ctx.fillRect(x, y + size * (1 - Math.min(1, cd / 10)), size, size * Math.min(1, cd / 10));
      }
      if (sk && sk.MP) {
        ctx.fillStyle = '#9fd0ff';
        ctx.font = 'bold 9px Verdana';
        ctx.textAlign = 'right';
        ctx.fillText(String(sk.MP), x + size - 3, y + 11);
      }
    }
    ctx.fillStyle = '#cbb98c';
    ctx.font = 'bold 10px Verdana';
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 1), x + 3, y + 11);
    x += size + gap;
  }
}

function drawStatuses(ctx, game) {
  const st = game.hero.status || {};
  const items = [];
  if (st.poison && st.poison.t > 0) items.push(['POISON', '#a6e05a', st.poison.t]);
  if (st.stun > 0) items.push(['STUN', '#ffe066', st.stun]);
  if (st.freeze > 0) items.push(['FROZEN', '#9fd0ff', st.freeze]);
  if (st.slow > 0) items.push(['SLOW', '#c8a0e0', st.slow]);
  if (st.boost > 0) items.push(['BOOST', '#8fce4f', st.boost]);
  if (!items.length) return;
  ctx.font = 'bold 10px Verdana';
  ctx.textAlign = 'left';
  let x = 16;
  for (const [label, color, t] of items) {
    ctx.fillStyle = 'rgba(8,10,6,.65)';
    ctx.fillRect(x - 4, 88, ctx.measureText(label).width + 34, 14);
    ctx.fillStyle = color;
    ctx.fillText(`${label} ${Math.ceil(t)}`, x, 95);
    x += ctx.measureText(label).width + 38;
  }
}

function bar(ctx, x, y, w, hgt, ratio, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, hgt + 2);
  ctx.fillStyle = '#2a2418';
  ctx.fillRect(x, y, w, hgt);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), hgt);
  if (label) {
    ctx.font = 'bold 9px Verdana';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 5, y + hgt / 2 + 0.5);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const MINI = 132;
const MINI_COLORS = {
  water: '#2f86c9', sand: '#e2c078', grass: '#6fa84a', snow: '#d9e6ee', ice: '#a8d4e8',
  ruins: '#a49a86', temple: '#b7a68a', lava: '#c9552f', soot: '#4b4440', moss: '#5f7c43',
  stones: '#8f8f8f', marsh: '#6d7f45',
};

function drawMinimap(ctx, game) {
  const world = game.world;
  const map = world.map;
  if (!map) return;
  const x = 720 - MINI - 10;
  const y = 10;
  ctx.fillStyle = 'rgba(8,10,6,.62)';
  roundRect(ctx, x - 4, y - 4, MINI + 8, MINI + 8, 8);
  ctx.fill();
  const sx = MINI / world.w;
  const sy = MINI / world.h;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, MINI, MINI);
  ctx.clip();
  for (let ty = 0; ty < world.h; ty++) {
    for (let tx = 0; tx < world.w; tx++) {
      const name = world.tileName(tx, ty);
      let col = '#1b2430';
      if (name) {
        for (const k of Object.keys(MINI_COLORS)) {
          if (name.startsWith(k)) { col = MINI_COLORS[k]; break; }
        }
      }
      ctx.fillStyle = col;
      ctx.fillRect(x + tx * sx, y + ty * sy, Math.ceil(sx), Math.ceil(sy));
    }
  }
  for (const e of game.enemies) {
    if (e.dead) continue;
    ctx.fillStyle = e.isBoss ? '#ff3b3b' : '#e06060';
    ctx.fillRect(x + (e.x / TILE) * sx - 1.5, y + (e.y / TILE) * sy - 1.5, 3, 3);
  }
  for (const d of game.drops) {
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(x + (d.x / TILE) * sx - 1, y + (d.y / TILE) * sy - 1, 2, 2);
  }
  if (game.hero) {
    ctx.fillStyle = '#fff9d6';
    ctx.strokeStyle = '#000';
    ctx.beginPath();
    ctx.arc(x + (game.hero.x / TILE) * sx, y + (game.hero.y / TILE) * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.font = '10px Verdana';
  ctx.fillStyle = '#cbb98c';
  ctx.textAlign = 'center';
  ctx.fillText(map.name, x + MINI / 2, y + MINI + 14);
}

// ------------------------------------------------------------------ panels
export function drawDialogue(ctx, game) {
  if (!game.dialogue) return;
  const { ev, index } = game.dialogue;
  const line = ev.lines[index] || ['', ''];
  const speaker = line[0] === 'hero' ? game.hero.name : line[0];
  const text = line[1];
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,4,.9)';
  roundRect(ctx, 56, 372, 608, 118, 10);
  ctx.fill();
  ctx.strokeStyle = '#a8792f';
  ctx.lineWidth = 2;
  roundRect(ctx, 56, 372, 608, 118, 10);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px Trebuchet MS';
  ctx.textAlign = 'left';
  ctx.fillText(speaker, 76, 398);
  ctx.fillStyle = '#f2e6c9';
  ctx.font = '14px Trebuchet MS';
  wrapText(ctx, text, 76, 424, 570, 20);
  ctx.fillStyle = '#cbb98c';
  ctx.font = '11px Verdana';
  ctx.textAlign = 'right';
  ctx.fillText(`${index + 1}/${ev.lines.length}  -  click or Space`, 648, 480);
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

export class Panels {
  constructor(game, data) {
    this.game = game;
    this.data = data;
    this.open = null;
    this.ctx = null;
    document.getElementById('panelClose').addEventListener('click', () => this.close());
  }

  toggle(kind, ctx = null) {
    if (this.open === kind && !ctx) this.close();
    else this.show(kind, ctx);
  }

  show(kind, ctx = null) {
    this.open = kind;
    this.ctx = ctx;
    const p = panel();
    p.classList.remove('hidden');
    this.game.paused = true;
    if (kind === 'inventory') this.renderInventory();
    else if (kind === 'crafting') this.renderCrafting();
    else if (kind === 'quests') this.renderQuests();
    else if (kind === 'shop') this.renderShop();
    else if (kind === 'inn') this.renderInn();
    else if (kind === 'teleport') this.renderTeleport();
    else if (kind === 'forge') this.renderForge();
    else if (kind === 'stable') this.renderStable();
    else if (kind === 'skills') this.renderSkills();
    else if (kind === 'save') this.renderSave();
    else if (kind === 'petrevive') this.renderPetRevive();
  }

  close() {
    this.open = null;
    panel().classList.add('hidden');
    this.game.paused = false;
  }

  row(label, right, onClick) {
    const div = document.createElement('div');
    div.className = 'row' + (onClick ? ' click' : '');
    const l = document.createElement('span');
    l.innerHTML = label;
    const r = document.createElement('b');
    r.textContent = right || '';
    div.append(l, r);
    if (onClick) div.addEventListener('click', onClick);
    panelBody().appendChild(div);
    return div;
  }

  renderInventory() {
    panelTitle().textContent = 'Inventory';
    panelBody().innerHTML = '';
    const g = this.game;
    const h = g.hero;
    const eq = Object.entries(h.equipment || {});
    this.row(`Weight: ${g.currentWeight()} / ${g.maxWeight()}`, `${h.inv.length} items`, null);

    panelBody().appendChild(section('Equipped'));
    if (!eq.length) panelBody().appendChild(section('nothing equipped', true));
    for (const [slot, cls] of eq) {
      const it = this.data.items[cls] || { itemName: cls };
      this.row(`${slot}: ${it.itemName}`, it.equipmentType === 'weapon' ? `STR +${it.statSTR || 0}` : '', null);
    }
    this.row(`Weapon: ${(this.data.items[h.weapon] || {}).itemName || h.weapon}`, `STR +${h.weapStr}`, null);

    panelBody().appendChild(section('Backpack'));
    if (!h.inv.length) panelBody().appendChild(section('empty - kill monsters to get loot', true));
    const sorted = [...h.inv].sort((a, b) => (this.data.items[a.cls]?.itemName || a.cls).localeCompare(this.data.items[b.cls]?.itemName || b.cls));
    for (const entry of sorted) {
      const it = this.data.items[entry.cls] || { itemName: entry.cls };
      const isEquip = entry.cls && it.equipmentType;
      const usable = it.healAmt || it.manaAmt;
      let right = `x${entry.qty}`;
      let action = null;
      if (usable) { right += '  [use]'; action = () => { g.useItem(entry.cls); this.renderInventory(); }; }
      else if (isEquip) { right += '  [equip]'; action = () => { g.equip(entry.cls); this.renderInventory(); }; }
      this.row(it.itemName, right, action);
    }
    const pts = h.attrPoints || 0;
    if (pts > 0) {
      panelBody().appendChild(section(`Attribute points: ${pts}`));
      for (const stat of ['str', 'def', 'agi', 'mag']) {
        this.row(`+1 ${stat.toUpperCase()} (${h[stat]})`, 'add', () => {
          h.baseStats[stat] += 1;
          h.attrPoints -= 1;
          g.applyEquipment();
          this.renderInventory();
        });
      }
    }
  }

  renderCrafting() {
    panelTitle().textContent = 'Crafting';
    panelBody().innerHTML = '';
    const g = this.game;
    const recipes = this.data.recipes;
    const rows = [];
    for (const r of recipes) {
      const [resCls, resQty] = r.result;
      const res = this.data.items[resCls] || { itemName: resCls };
      const ok = r.ingredients.every(([cls, n]) => g.countItem(cls) >= n);
      const need = r.ingredients
        .map(([cls, n]) => `${(this.data.items[cls] || { itemName: cls }).itemName} x${n} (${g.countItem(cls)})`)
        .join(', ');
      rows.push({ ok, label: `${res.itemName} x${resQty}`, need, r });
    }
    rows.sort((a, b) => Number(b.ok) - Number(a.ok) || a.label.localeCompare(b.label));
    for (const row of rows) {
      const div = this.row(row.label, row.ok ? 'craft' : 'missing', row.ok ? () => {
        g.craft(row.r);
        this.renderCrafting();
      } : null);
      div.title = row.need;
      if (!row.ok) div.classList.add('dim');
    }
  }

  renderShop() {
    const g = this.game;
    const shopKey = (this.ctx && this.ctx.shop) || 'General';
    const shop = this.data.stores[shopKey];
    panelTitle().textContent = shopKey === 'BlackSmith' ? 'Blacksmith' : 'General Store';
    panelBody().innerHTML = '';
    this.row(`Gold: ${g.hero.gold}`, '', null);
    for (const cat of shop?.categories || []) {
      panelBody().appendChild(section(cat.name));
      for (const cls of cat.items) {
        const it = this.data.items[cls];
        if (!it) continue;
        const price = Math.ceil(it.itemValue || 0);
        const div = this.row(it.itemName, `${price} G`, () => {
          if (g.buyItem(cls, 1)) this.renderShop();
        });
        div.title = it.itemDesc || '';
        if (g.hero.gold < price) div.classList.add('dim');
      }
    }
    panelBody().appendChild(section('Sell (half price)'));
    for (const entry of g.hero.inv) {
      const it = this.data.items[entry.cls];
      if (!it) continue;
      const price = Math.ceil((it.itemValue || 0) / 2);
      this.row(`${it.itemName} x${entry.qty}`, `${price} G`, () => {
        if (g.sellItem(entry.cls, 1)) this.renderShop();
      });
    }
  }

  renderInn() {
    const g = this.game;
    const cost = g.restCost();
    panelTitle().textContent = 'Inn';
    panelBody().innerHTML = '';
    panelBody().appendChild(section(`Sleep until morning for ${cost} gold. Restores HP and MP.`));
    panelBody().appendChild(section(`HP ${Math.ceil(g.hero.hp)}/${g.heroMaxHp()}   MP ${Math.ceil(g.hero.mp)}/${g.heroMaxMp()}   Gold ${g.hero.gold}`, true));
    const btn = this.row('Sleep', `${cost} G`, () => {
      if (g.rest()) this.renderInn();
    });
    if (g.hero.gold < cost) btn.classList.add('dim');
  }

  renderTeleport() {
    const g = this.game;
    panelTitle().textContent = 'Teleport';
    panelBody().innerHTML = '';
    const pts = g.hero.teleports.filter((k) => k !== g.world.key);
    if (!pts.length) panelBody().appendChild(section('No other teleport points discovered yet. Step on a teleport tile to unlock it.', true));
    for (const key of pts) {
      const map = this.data.maps[key];
      const cost = g.teleportCost(key);
      const div = this.row(map.name, `${cost} G`, () => {
        if (g.teleportTo(key)) this.close();
      });
      if (g.hero.gold < cost) div.classList.add('dim');
    }
  }

  renderForge() {
    const g = this.game;
    const forge = this.ctx && this.ctx.forge;
    panelTitle().textContent = 'Forge';
    panelBody().innerHTML = '';
    if (!forge) return;
    const res = this.data.items[forge.result[0]];
    const need = forge.need.map(([cls, n]) => `${(this.data.items[cls] || { itemName: cls }).itemName} x${n} (${g.countItem(cls)})`).join(', ');
    const ok = forge.need.every(([cls, n]) => g.countItem(cls) >= n);
    panelBody().appendChild(section(`Forging: ${res?.itemName || forge.result[0]}`));
    panelBody().appendChild(section(`Needs: ${need}`, true));
    const btn = this.row('Forge', ok ? 'craft' : 'missing', ok ? () => {
      if (g.forgeItem(forge)) this.renderForge();
    } : null);
    if (!ok) btn.classList.add('dim');
  }

  renderSave() {
    const g = this.game;
    panelTitle().textContent = 'Save / Load';
    panelBody().innerHTML = '';
    const saves = listSaves();
    for (const { slot, entry } of saves) {
      const isAuto = slot === SLOT_AUTO;
      const sv = entry && entry.save;
      const label = isAuto ? 'Autosave' : `Slot ${slot}`;
      const info = sv ? `${sv.name} Lv ${sv.lvl} - ${this.data.maps[sv.map]?.name || sv.map}` : 'empty';
      const date = entry ? formatDate(entry.savedAt) : '';
      const div = this.row(`${label}: ${info}`, date, null);
      div.style.flexWrap = 'wrap';
      if (!isAuto) {
        const saveBtn = document.createElement('button');
        saveBtn.textContent = 'Save';
        saveBtn.style.minWidth = '0';
        saveBtn.style.padding = '2px 10px';
        saveBtn.addEventListener('click', () => {
          g.slot = slot;
          g.save(false);
          this.renderSave();
        });
        div.appendChild(saveBtn);
      }
      if (entry) {
        const loadBtn = document.createElement('button');
        loadBtn.textContent = 'Load';
        loadBtn.className = 'dark';
        loadBtn.style.minWidth = '0';
        loadBtn.style.padding = '2px 10px';
        loadBtn.addEventListener('click', () => {
          g.onLoadSlot ? g.onLoadSlot(slot) : null;
          this.close();
        });
        div.appendChild(loadBtn);
        if (!isAuto) {
          const delBtn = document.createElement('button');
          delBtn.textContent = 'X';
          delBtn.className = 'dark';
          delBtn.style.minWidth = '0';
          delBtn.style.padding = '2px 8px';
          delBtn.addEventListener('click', () => {
            deleteSlot(slot);
            this.renderSave();
          });
          div.appendChild(delBtn);
        }
      }
    }
    panelBody().appendChild(section('Autosave runs on every map change and every 60 seconds.', true));
  }

  renderSkills() {
    const g = this.game;
    const h = g.hero;
    panelTitle().textContent = 'Skills';
    panelBody().innerHTML = '';
    panelBody().appendChild(section(`Skill points: ${h.skillPoints || 0}   Mana: ${Math.ceil(h.mp)}/${g.heroMaxMp()}`));

    panelBody().appendChild(section('Quick slots (click a learned skill to assign)'));
    for (let i = 0; i < 8; i++) {
      const cls = h.skillSlots[i];
      const sk = cls && this.data.skills[cls];
      this.row(`${i + 1}: ${sk ? sk.atkName : 'empty'}`, sk ? 'clear' : '', sk ? () => {
        g.assignSlot(i, null);
        this.renderSkills();
      } : null);
    }

    const learned = h.skills || [];
    if (learned.length) {
      panelBody().appendChild(section('Learned'));
      for (const cls of learned) {
        const sk = this.data.skills[cls];
        this.row(`${sk.atkName}${sk.MP ? '  (' + sk.MP + ' MP)' : ''}`, 'assign', () => {
          const free = h.skillSlots.findIndex((x) => !x);
          if (free >= 0) g.assignSlot(free, cls);
          else g.toast('All slots are full');
          this.renderSkills();
        });
      }
    }

    for (const kind of ['attack', 'spell']) {
      const list = Object.values(this.data.skills).filter(
        (sk) => sk.kind === kind && !learned.includes(sk.cls) && sk.pointsNeeded !== undefined,
      );
      panelBody().appendChild(section(kind === 'attack' ? 'Attacks to learn' : 'Spells to learn'));
      for (const sk of list) {
        const cost = sk.pointsNeeded || 1;
        const div = this.row(`${sk.atkName}${sk.MP ? '  (' + sk.MP + ' MP)' : ''}`, `${cost} pt`, () => {
          if (g.learnSkill(sk.cls)) this.renderSkills();
        });
        div.title = sk.atkDesc || '';
        if ((h.skillPoints || 0) < cost) div.classList.add('dim');
      }
    }
  }

  renderStable() {
    const g = this.game;
    const h = g.hero;
    panelTitle().textContent = 'Stable';
    panelBody().innerHTML = '';
    const now = Date.now() / 60000;

    panelBody().appendChild(section(`Eggs (${h.eggs.length})`));
    if (!h.eggs.length) panelBody().appendChild(section('no eggs yet - monsters drop them rarely', true));
    for (const egg of h.eggs) {
      const left = Math.max(0, Math.ceil(egg.hatchAt - now));
      this.row(egg.name + ' Egg', egg.hatched ? 'hatched' : left > 0 ? `${left} min` : 'ready', null);
    }

    panelBody().appendChild(section(`Pets (${h.pets.length})`));
    if (!h.pets.length) panelBody().appendChild(section('no pets - hatch an egg first', true));
    h.pets.forEach((pet, i) => {
      const ref = g.data.enemies[pet.cls];
      const stats = ref ? g.petStats(ref, pet.lvl) : null;
      const active = h.activePet === i;
      const right = active ? 'active' : 'activate';
      const div = this.row(`${pet.name} - lvl ${pet.lvl}${stats ? ' (' + stats.maxHp + ' HP)' : ''}`, right, active ? null : () => {
        g.activatePet(i);
        this.renderStable();
      });
      if (active) div.style.borderColor = '#8fce4f';
    });
    if (h.activePet >= 0) {
      this.row('Dismiss pet', 'dismiss', () => {
        g.deactivatePet();
        this.renderStable();
      });
    }
    panelBody().appendChild(section(`Dead pets: ${h.deadPets.length} (revive at the Pet Revive stone)`, true));
  }

  renderPetRevive() {
    const g = this.game;
    const h = g.hero;
    panelTitle().textContent = 'Pet Revive';
    panelBody().innerHTML = '';
    if (!h.deadPets.length) {
      panelBody().appendChild(section('No fallen pets.'));
      return;
    }
    panelBody().appendChild(section('Reviving needs 1 Pet Blood and gold.'));
    h.deadPets.forEach((dead, i) => {
      const cost = dead.lvl * 30;
      const ok = h.gold >= cost && g.countItem('Items.PetBlood') > 0;
      const div = this.row(`${dead.name} - lvl ${dead.lvl}`, `${cost} G + Pet Blood`, ok ? () => {
        if (g.revivePet(i)) this.renderPetRevive();
      } : null);
      if (!ok) div.classList.add('dim');
    });
  }

  renderQuests() {
    const g = this.game;
    const qs = g.quests;
    const sigil = this.ctx && this.ctx.sigil;
    panelTitle().textContent = sigil ? (this.data.sigils[sigil]?.name || 'Sigil') : 'Quest Log';
    panelBody().innerHTML = '';

    if (sigil) {
      const available = qs.availableAt(sigil);
      panelBody().appendChild(section(`Available quests (${available.length})`));
      if (!available.length) panelBody().appendChild(section('nothing new here', true));
      for (const cls of available) {
        const q = qs.def(cls);
        const label = `${q.questName}${q.highlightedQuest ? ' *' : ''}`;
        const div = this.row(label, 'accept', () => {
          qs.accept(cls);
          g.toast(`Quest accepted: ${q.questName}`);
          this.renderQuests();
        });
        div.title = q.questDesc || '';
      }
    }

    const active = qs.activeList();
    panelBody().appendChild(section(`Active quests (${active.length})`));
    if (!active.length) panelBody().appendChild(section('none - visit a sigil to take a quest', true));
    for (const entry of active) {
      const q = qs.def(entry.cls);
      const pct = qs.progressOf(entry);
      const div = this.row(`${q.questName}`, `${pct}%${pct >= 100 && sigil ? '  [complete]' : ''}`, pct >= 100 && sigil ? () => {
        if (qs.complete(entry.cls)) this.renderQuests();
      } : null);
      div.title = q.questDesc || '';
      if (pct >= 100) div.style.borderColor = '#8fce4f';
    }

    const done = qs.state().completed.length;
    panelBody().appendChild(section(`Completed quests: ${done} / ${Object.keys(qs.defs).length}`, true));
  }
}

function section(text, dim = false) {
  const div = document.createElement('div');
  div.className = 'row' + (dim ? ' dim' : '');
  div.style.gridColumn = '1 / -1';
  div.textContent = text;
  return div;
}

export function toast(msg) {
  const host = document.getElementById('toast');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => el.remove(), 2600);
  while (host.children.length > 5) host.firstChild.remove();
}
