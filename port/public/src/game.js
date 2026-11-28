// Core game state and loop.
import { TILE } from './data.js';
import { World } from './world.js';
import { drawSprite, hasSprite } from './assets.js';

// Castaway 2 characters use frame 1 = north, 2 = east, 3 = south, 4 = west (Movement.faceDirection)
const DIR_FRAME = { n: 1, e: 2, s: 3, w: 4 };
function frameFor(dir) {
  if (!dir) return 3;
  if (dir === DIRS.n) return 1;
  if (dir === DIRS.e) return 2;
  if (dir === DIRS.w) return 4;
  return 3;
}
import { expNeeded, maxHP, maxMP, meleeDamage, spellDamage, isMissed, enemyExp, enemyMoney } from './combat.js';
import { drawHud, drawDialogue } from './ui.js';
import { Quests } from './quests.js';
import { playSfx, playMusic } from './sounds.js';

const DIRS = {
  s: { x: 0, y: 1, name: 's' },
  n: { x: 0, y: -1, name: 'n' },
  e: { x: 1, y: 0, name: 'e' },
  w: { x: -1, y: 0, name: 'w' },
};

export class Game {
  constructor(data, canvas) {
    this.data = data;
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = new World(data);
    this.keys = new Set();
    this.paused = false;
    this.hero = null;
    this.enemies = [];
    this.drops = [];
    this.texts = [];
    this.cam = { x: 0, y: 0, w: 720, h: 528 };
    this.quests = new Quests(this, data);
    this.prompt = null;
    this.lastSwing = 0;
    this.projectiles = [];
    this.materials = [];
    this.dialogue = null;
    this.worldMapOpen = false;
    this.time = 8;
    this.attackCooldown = 0;
    this.heroAttackTimer = 0;
    this.heroSwing = 0;
    this.heroDir = 's';
    this.moving = false;
    this.step = 0;
    this.transitionLock = 0;
    this.playtime = 0;
    this.mapBanner = null;
    this.deathTimer = 0;
    this.zoneText = '';
    this.zoneTextTimer = 0;
  }

  // ---------------------------------------------------------------- lifecycle
  newGame(name = 'Castaway') {
    this.hero = {
      kind: 'hero',
      name,
      lvl: 1,
      exp: 0,
      str: 6,
      def: 5,
      agi: 6,
      mag: 5,
      weapStr: 0,
      weapon: 'Fist',
      equipment: {},
      hp: 50,
      mp: 20,
      gold: 0,
      inv: [],
      quick: { hp: 'HealthPotion_sm', mp: 'ManaPotion_sm' },
      itemsCrafted: [],
      questState: { active: [], completed: [] },
      openedGates: [],
      teleports: ['Area2/Map5', 'Area4/Map3'],
      statues: [],
      skills: [],
      skillSlots: [null, null, null, null, null, null, null, null],
      skillPoints: 0,
      cooldowns: {},
      status: {},
      flags: {},
      skills: [],
      skillSlots: [null, null, null, null, null, null, null, null],
      skillPoints: 0,
      cooldowns: {},
      status: {},
      flags: {},
      pets: [],
      eggs: [],
      deadPets: [],
      activePet: -1,
      x: 0,
      y: 0,
      facing: 's',
      attackTime: 0,
      baseSpeed: 178,
    };
    this.hero.baseStats = { str: 6, def: 5, agi: 6, mag: 5 };
    this.applyEquipment();
    this.hero.hp = this.heroMaxHp();
    this.hero.mp = this.heroMaxMp();
    this.playtime = 0;
    const map = this.world.load('Area1/Map1');
    this.placeHero(map, map.spawn[0], map.spawn[1]);
    this.spawnMapEntities();
    this.zoneText = map.name;
    this.zoneTextTimer = 4;
    playMusic('musicGameplay');
    this.checkDialogue();
  }

  fromSave(save) {
    this.hero = {
      kind: 'hero',
      name: save.name,
      lvl: save.lvl,
      exp: save.exp,
      str: save.str,
      def: save.def,
      agi: save.agi,
      mag: save.mag,
      weapStr: 0,
      weapon: save.weapon || 'Fist',
      equipment: save.equipment || {},
      hp: save.hp,
      mp: save.mp,
      gold: save.gold,
      inv: (save.inv || []).map((i) => ({ ...i })),
      quick: { hp: 'HealthPotion_sm', mp: 'ManaPotion_sm' },
      itemsCrafted: [],
      questState: { active: [], completed: [] },
      openedGates: [],
      teleports: ['Area2/Map5', 'Area4/Map3'],
      statues: [],
      pets: [],
      eggs: [],
      deadPets: [],
      activePet: -1,
      x: 0,
      y: 0,
      facing: 's',
      attackTime: 0,
      baseSpeed: 178,
    };
    this.hero.baseStats = { str: save.str, def: save.def, agi: save.agi, mag: save.mag };
    this.hero.itemsCrafted = (save.itemsCrafted || []).slice();
    this.hero.questState = save.questState || { active: [], completed: [] };
    this.hero.openedGates = (save.openedGates || []).slice();
    this.hero.teleports = (save.teleports || []).slice();
    this.hero.statues = (save.statues || []).slice();
    this.hero.skills = save.skills || [];
    this.hero.skillSlots = save.skillSlots || [null, null, null, null, null, null, null, null];
    this.hero.skillPoints = save.skillPoints || 0;
    this.hero.flags = save.flags || {};
    this.hero.cooldowns = save.cooldowns || {};
    this.hero.pets = save.pets || [];
    this.hero.eggs = save.eggs || [];
    this.hero.deadPets = save.deadPets || [];
    this.hero.activePet = typeof save.activePet === 'number' ? save.activePet : -1;
    this.playtime = save.playtime || 0;
    this.applyEquipment();
    const key = this.data.maps[save.map] ? save.map : 'Area1/Map1';
    const map = this.world.load(key);
    this.placeHero(map, save.tx, save.ty);
    this.ignoreLink = { tx: this.hero.tx, ty: this.hero.ty };
    this.transitionLock = 1;
    this.spawnMapEntities();
    this.zoneText = map.name;
    this.zoneTextTimer = 3;
    playMusic('musicGameplay');
  }

  toSave() {
    const h = this.hero;
    return {
      v: 1,
      name: h.name, lvl: h.lvl, exp: h.exp, hp: h.hp, mp: h.mp,
      str: (h.baseStats || h).str, def: (h.baseStats || h).def,
      agi: (h.baseStats || h).agi, mag: (h.baseStats || h).mag,
      gold: h.gold, weapon: h.weapon, equipment: h.equipment,
      inv: h.inv, map: this.world.key, tx: h.tx, ty: h.ty,
      itemsCrafted: h.itemsCrafted, questState: h.questState, openedGates: h.openedGates,
      teleports: h.teleports, statues: h.statues,
      pets: h.pets, eggs: h.eggs, deadPets: h.deadPets, activePet: h.activePet,
      skills: h.skills, skillSlots: h.skillSlots, skillPoints: h.skillPoints, cooldowns: h.cooldowns,
      flags: h.flags,
      playtime: Math.round(this.playtime),
    };
  }

  // ---------------------------------------------------------------- stats
  heroMaxHp() { return maxHP(this.hero.def); }
  heroMaxMp() { return maxMP(this.hero.mag); }

  applyEquipment() {
    const h = this.hero;
    const base = h.baseStats || { str: h.str, def: h.def, agi: h.agi, mag: h.mag };
    h.baseStats = base;
    h.weapStr = 0;
    let str = base.str, def = base.def, agi = base.agi, mag = base.mag;
    const weaponCls = h.equipment.weapon || h.weapon || 'Fist';
    const weapon = this.data.items[weaponCls];
    if (weapon) {
      h.weapon = weaponCls;
      h.weapStr = weapon.statSTR || 0;
      h.critPercentage = weapon.critPercentage || 10;
    }
    for (const [slot, cls] of Object.entries(h.equipment)) {
      if (slot === 'weapon') continue;
      const it = this.data.items[cls];
      if (!it) continue;
      str += it.statSTR || 0;
      def += it.statDEF || 0;
      agi += it.statAGI || 0;
      mag += it.statMAG || 0;
    }
    h.str = str; h.def = def; h.agi = agi; h.mag = mag;
  }

  equip(cls) {
    const it = this.data.items[cls];
    if (!it || it.equipmentType !== 'weapon' && !it.equipmentType) return false;
    const slot = it.equipmentType;
    this.hero.equipment[slot] = cls;
    const before = { hp: this.heroMaxHp(), mp: this.heroMaxMp() };
    this.applyEquipment();
    this.hero.hp = Math.min(this.hero.hp + (this.heroMaxHp() - before.hp), this.heroMaxHp());
    this.hero.mp = Math.min(this.hero.mp + (this.heroMaxMp() - before.mp), this.heroMaxMp());
    return true;
  }

  maxWeight() {
    const h = this.hero;
    return Math.round(h.str * 15 + h.lvl * 2 + 50);
  }

  currentWeight() {
    let w = 0;
    for (const entry of this.hero.inv) {
      const it = this.data.items[entry.cls];
      if (it && it.itemWeight) w += it.itemWeight * entry.qty;
    }
    for (const cls of Object.values(this.hero.equipment || {})) {
      const it = this.data.items[cls];
      if (it && it.itemWeight) w += it.itemWeight;
    }
    return w;
  }

  addItem(cls, qty = 1, force = false) {
    if (!cls) return false;
    const it = this.data.items[cls];
    const weight = (it && it.itemWeight ? it.itemWeight : 1) * qty;
    if (!force && this.currentWeight() + weight > this.maxWeight()) {
      this.toast('Too heavy - raise STR or sell something');
      return false;
    }
    const stack = it ? it.stackable !== false : true;
    const found = this.hero.inv.find((i) => i.cls === cls);
    if (found && stack) found.qty += qty;
    else this.hero.inv.push({ cls, qty });
    return true;
  }

  removeItem(cls, qty = 1) {
    const idx = this.hero.inv.findIndex((i) => i.cls === cls);
    if (idx < 0) return false;
    this.hero.inv[idx].qty -= qty;
    if (this.hero.inv[idx].qty <= 0) this.hero.inv.splice(idx, 1);
    return true;
  }

  countItem(cls) {
    return this.hero.inv.filter((i) => i.cls === cls).reduce((n, i) => n + i.qty, 0);
  }

  useItem(cls) {
    const it = this.data.items[cls];
    if (!it) return false;
    if (it.healAmt) {
      if (this.hero.hp >= this.heroMaxHp()) return false;
      this.hero.hp = Math.min(this.heroMaxHp(), this.hero.hp + it.healAmt);
      this.toast(`+${it.healAmt} HP`);
    } else if (it.manaAmt) {
      if (this.hero.mp >= this.heroMaxMp()) return false;
      this.hero.mp = Math.min(this.heroMaxMp(), this.hero.mp + it.manaAmt);
      this.toast(`+${it.manaAmt} MP`);
    } else {
      return false;
    }
    this.removeItem(cls, 1);
    return true;
  }

  gainExp(amount) {
    const h = this.hero;
    h.exp += amount;
    this.floatText(`+${amount} XP`, h.x, h.y - 46, '#ffe066');
    while (h.exp >= expNeeded(h.lvl)) {
      h.exp -= expNeeded(h.lvl);
      h.lvl += 1;
      h.attrPoints = (h.attrPoints || 0) + 3;
      h.skillPoints = (h.skillPoints || 0) + 1;
      h.hp = this.heroMaxHp();
      h.mp = this.heroMaxMp();
      playSfx('SFXLevelUp', 0.5);
      this.toast(`Level up! Level ${h.lvl} (+3 attribute points)`);
      this.floatText('LEVEL UP', h.x, h.y - 62, '#ffd76a');
    }
  }

  // ---------------------------------------------------------------- map
  placeHero(map, tx, ty) {
    const h = this.hero;
    // make sure the spawn tile is walkable, otherwise find a neighbour
    let sx = tx, sy = ty;
    if (!this.world.inBounds(sx, sy) || !this.world.walkable(sx, sy)) {
      outer: for (let r = 1; r < 8; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (this.world.walkable(sx + dx, sy + dy)) { sx += dx; sy += dy; break outer; }
          }
        }
      }
    }
    h.tx = sx; h.ty = sy;
    h.x = sx * TILE + TILE / 2;
    h.y = sy * TILE + TILE / 2;
    this.updateCamera(true);
  }

  spawnMapEntities() {
    this.enemies = [];
    this.drops = [];
    const map = this.world.map;
    let bossHere = null;
    for (const [cls, tx, ty] of map.enemies) {
      const ref = this.data.enemies[cls];
      if (!ref) continue;
      // bosses only exist while their quest is active (Map.as:834)
      if (ref.isBoss && ref.bossQuest) {
        const quest = String(ref.bossQuest).split('.').pop();
        const active = this.hero.questState?.active?.some((q) => q.cls === quest);
        if (!active) continue;
        bossHere = ref.charName || cls;
      }
      const lvl = ref.lvl || 1;
      const str = Math.round((ref.STR || 1) + lvl * (ref.STR_Rate || 0));
      const def = Math.round((ref.DEF || 1) + lvl * (ref.DEF_Rate || 0));
      const agi = Math.round((ref.AGI || 1) + lvl * (ref.AGI_Rate || 0));
      const mag = Math.round((ref.MAG || 0) + lvl * (ref.MAG_Rate || 0));
      const hp = maxHP(def);
      this.enemies.push({
        kind: 'enemy',
        cls, ref,
        name: ref.charName || cls,
        lvl,
        str, def, agi, mag,
        weapStr: ref.weapSTR || 0,
        hp, maxHp: hp,
        x: tx * TILE + TILE / 2,
        y: ty * TILE + TILE / 2,
        tx, ty,
        speed: 42 * (ref.charSpeed || 2),
        home: { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 },
        state: 'idle',
        dirTimer: Math.random() * 2,
        dir: DIRS.s,
        attackTimer: 0,
        hitFlash: 0,
        dead: false,
        isBoss: !!ref.isBoss,
        xp: enemyExp({ lvl, isBoss: ref.isBoss }),
        money: enemyMoney({ lvl, isBoss: ref.isBoss }),
        sprite: ref.spriteName || `enemy_${cls.replace(/_Baby|_Mom/, '')}`,
      });
    }
    this.spawnMaterials();
    this.spawnPet();
    if (this.quests) this.quests.refreshSigils();
    if (bossHere) {
      this.toast(`BOSS: ${bossHere}`);
      this.zoneText = `BOSS - ${bossHere}`;
      this.zoneTextTimer = 3.5;
    }
    // visiting a map that has a teleport store registers the teleport point (Map.build -> Teleport.checkTeleportAdded)
    if (map.stores.some((st) => st.kind === 'Teleport') && !this.hero.teleports.includes(this.world.key)) {
      this.hero.teleports.push(this.world.key);
    }
    for (const st of map.statues) {
      if (this.hero.statues.includes(st.cls)) {
        const def = this.data.statues[st.cls];
        if (def) this.world.setPropName(st.x, st.y, def.newPropName);
      }
    }
    // gates block their tile until opened with the key item
    for (const gate of map.gates) {
      const id = `${this.world.key}:${gate.x}:${gate.y}`;
      if (this.hero.openedGates.includes(id)) {
        this.world.openGateAt(gate.x, gate.y);
      } else {
        this.world.setBlocked(gate.x, gate.y, true);
      }
    }
    // unique items placed on the map
    for (const it of map.items) {
      this.drops.push({ cls: it.item, x: it.x * TILE + TILE / 2, y: it.y * TILE + TILE / 2, unique: true, t: 0 });
    }
  }

  changeMap(key, tx, ty) {
    const map = this.world.load(key);
    this.prompt = null;
    this.placeHero(map, tx, ty);
    this.spawnMapEntities();
    this.updatePrompt();
    this.checkDialogue();
    this.transitionLock = 0.6;
    this.ignoreLink = { tx, ty };
    this.cam.x = this.hero.x - this.cam.w / 2;
    this.cam.y = this.hero.y - this.cam.h / 2;
    this.updateCamera(true);
    this.zoneText = map.name;
    this.zoneTextTimer = 3.5;
    if (map.announce) this.toast(map.name);
    this.save(true);
  }

  // ---------------------------------------------------------------- update
  update(dt) {
    if (!this.hero || this.paused) return;
    this.playtime += dt;
    // 0.25 in-game hours per 30 real seconds (Time.as)
    this.time = (this.time + (dt / 30) * 0.25) % 24;
    this.transitionLock = Math.max(0, this.transitionLock - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.heroSwing = Math.max(0, this.heroSwing - dt);
    this.updateHero(dt);
    this.checkEggs();
    this.updateStatuses(this.hero, dt, false);
    this.updatePet(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    for (const key of Object.keys(this.hero.cooldowns)) {
      this.hero.cooldowns[key] = Math.max(0, this.hero.cooldowns[key] - dt);
    }
    this.updateDrops(dt);
    this.updateTexts(dt);
    this.updateCamera(false);
    this.checkTeleportTile();
    this.updatePrompt();
    this.checkLink();
    if (this.zoneTextTimer > 0) this.zoneTextTimer -= dt;
  }

  updateHero(dt) {
    const h = this.hero;
    let dx = 0, dy = 0;
    const frozen = this.disabled(h);
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1;
    this.moving = dx !== 0 || dy !== 0;
    if (frozen) {
      this.moving = false;
      dx = 0;
      dy = 0;
    }
    if (this.moving) {
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const st = h.status || {};
      let speed = h.baseSpeed;
      if (st.slow > 0) speed *= 0.5;
      if (st.boost > 0) speed += 40;
      const nx = h.x + dx * speed * dt;
      const ny = h.y + dy * speed * dt;
      if (this.canStand(nx, h.y)) h.x = nx;
      if (this.canStand(h.x, ny)) h.y = ny;
      h.tx = Math.floor(h.x / TILE);
      h.ty = Math.floor(h.y / TILE);
      if (Math.abs(dx) > Math.abs(dy)) h.facing = dx > 0 ? 'e' : 'w';
      else h.facing = dy > 0 ? 's' : 'n';
      this.step += dt * 10;
    } else {
      this.step = 0;
    }
    if (h.hp <= 0) this.onHeroDeath(dt);
  }

  canStand(x, y) {
    const r = 12;
    const pts = [[x - r, y - 4], [x + r, y - 4], [x, y - 2], [x, y - r]];
    for (const [px, py] of pts) {
      const tx = Math.floor(px / TILE);
      const ty = Math.floor(py / TILE);
      if (!this.world.canWalk(tx, ty)) return false;
    }
    return true;
  }

  updateEnemies(dt) {
    const h = this.hero;
    const pet = this.pet;
    for (const e of this.enemies) {
      if (e.dead) continue;
      this.updateStatuses(e, dt, true);
      if (e.dead) continue;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.attackTimer = Math.max(0, e.attackTimer - dt);
      if (this.disabled(e)) continue;
      // enemies pick the closest target: the hero or the active pet
      let tx = h.x, ty = h.y, targetKind = 'hero';
      if (pet && pet.hp > 0) {
        const dh = Math.hypot(h.x - e.x, h.y - e.y);
        const dp = Math.hypot(pet.x - e.x, pet.y - e.y);
        if (dp < dh) { tx = pet.x; ty = pet.y; targetKind = 'pet'; }
      }
      const dx = tx - e.x;
      const dy = ty - e.y;
      const dist = Math.hypot(dx, dy);
      const aggro = e.ref.aggro || dist < 230 || e.state === 'chase';
      if (e.isBoss || aggro) {
        if (dist > 40) {
          const sp = e.speed * dt;
          const nx = e.x + (dx / dist) * sp;
          const ny = e.y + (dy / dist) * sp;
          if (this.canStand(nx, e.y) && Math.hypot(nx - tx, ny - ty) > 30) e.x = nx;
          if (this.canStand(e.x, ny) && Math.hypot(nx - tx, ny - ty) > 30) e.y = ny;
          e.state = 'chase';
        }
        e.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS.e : DIRS.w) : (dy > 0 ? DIRS.s : DIRS.n);
        if (dist < 46 && e.attackTimer <= 0) {
          e.attackTimer = (e.ref.meleeDelay ? e.ref.meleeDelay + 0.9 : 1.1);
          if (targetKind === 'pet') this.petTakeDamage(e);
          else this.enemyAttack(e);
        } else if (e.ref.shoots && dist < 380 && dist > 60 && e.attackTimer <= 0) {
          e.attackTimer = 2.4;
          const shootList = Array.isArray(e.ref.shootAttack) ? e.ref.shootAttack : [e.ref.shootAttack];
          const shoot = String(shootList[Math.floor(Math.random() * shootList.length)] || '');
          const sprite = this.projectileSprite(shoot.replace(/^.*\./, ''));
          this.spawnProjectile({
            x: e.x, y: e.y - 24,
            dx: dx / (dist || 1), dy: dy / (dist || 1),
            power: 1, type: 'spell', mag: e.mag || e.ref.MAG || 5,
            status: /Stun|Stare/.test(shoot) ? { stun: 2 } : null,
            sprite, speed: 330, ttl: 2.2, owner: 'enemy',
          });
        }
      } else {
        e.dirTimer -= dt;
        if (e.dirTimer <= 0) {
          e.dirTimer = 1.4 + Math.random() * 2;
          e.dir = [DIRS.s, DIRS.n, DIRS.e, DIRS.w][Math.floor(Math.random() * 4)];
          if (Math.random() < 0.35) e.dir = { x: 0, y: 0 };
        }
        if (e.dir.x || e.dir.y) {
          const nx = e.x + e.dir.x * e.speed * 0.35 * dt;
          const ny = e.y + e.dir.y * e.speed * 0.35 * dt;
          if (this.canStand(nx, ny) && Math.hypot(nx - e.home.x, ny - e.home.y) < 150) {
            e.x = nx; e.y = ny;
          } else {
            e.dirTimer = 0;
          }
        }
      }
    }
  }

  enemyAttack(enemy) {
    const h = this.hero;
    if (isMissed(enemy, h, 20)) {
      this.floatText('miss', h.x, h.y - 52, '#cfd8e3');
      return;
    }
    const unarmed = { str: enemy.str, weapStr: enemy.weapStr, critPercentage: 10 };
    const { dmg, crit } = meleeDamage(unarmed, h, { atkPower: enemy.ref.meleePower || 1 });
    h.hp = Math.max(0, h.hp - dmg);
    const atkCls = String(enemy.ref.meleeAttack || '');
    if (atkCls === 'PoisonBite' && Math.random() < 0.4) this.applyStatus(h, { poison: { dmg: 5, t: 10 } });
    else if (atkCls === 'StunBite') this.applyStatus(h, { stun: 3 });
    else if (atkCls === 'FreezeBite') this.applyStatus(h, { freeze: 3 });
    else if (atkCls === 'LightningBite') this.applyStatus(h, { stun: 2 });
    playSfx('SFXHeroHit', 0.45);
    this.floatText(`-${dmg}`, h.x, h.y - 52, crit ? '#ff5a5a' : '#ff9a9a');
    this.heroHitFlash = 0.18;
  }

  heroAttack() {
    if (!this.hero || this.paused || this.attackCooldown > 0 || this.hero.hp <= 0) return;
    const h = this.hero;
    if (this.disabled(h)) return;
    const weapon = this.data.items[h.weapon] || { delayTime: 0.9, critPercentage: 10 };
    if (weapon.classification === 'Ranged') {
      this.attackCooldown = Math.max(0.5, weapon.delayTime || 1);
      this.heroSwing = 0.15;
      const dir = DIRS[h.facing] || DIRS.s;
      this.spawnProjectile({
        x: h.x, y: h.y - 22, dx: dir.x, dy: dir.y,
        power: 1, type: 'physical', str: h.str, weapStr: h.weapStr,
        sprite: this.weaponProjectileSprite(h.weapon),
        speed: 460, ttl: 1.4,
      });
      playSfx('SFXWeaponSwing2', 0.35);
      return;
    }
    this.attackCooldown = Math.max(0.45, weapon.delayTime || 0.9);
    this.heroSwing = 0.22;
    playSfx(Math.random() < 0.5 ? 'SFXWeaponSwing1' : 'SFXWeaponSwing2', 0.35);
    const dir = DIRS[h.facing];
    const reach = 74;
    let hit = false;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - h.x;
      const dy = e.y - h.y;
      const dist = Math.hypot(dx, dy);
      if (dist > reach + 22) continue;
      const dot = (dx * dir.x + dy * dir.y) / (dist || 1);
      if (dot < 0.25) continue;
      hit = true;
      if (isMissed(h, e, 10)) {
        this.floatText('miss', e.x, e.y - 56, '#cfd8e3');
        continue;
      }
      const attacker = { str: h.str, weapStr: h.weapStr, critPercentage: weapon.critPercentage || 10 };
      const { dmg, crit } = meleeDamage(attacker, e);
      playSfx(crit ? 'SFXEnemyHitCrit' : 'SFXEnemyHit', 0.4);
      e.hp -= dmg;
      e.hitFlash = 0.15;
      e.state = 'chase';
      this.floatText(`-${dmg}`, e.x, e.y - 58, crit ? '#ffd23f' : '#ffffff');
      if (e.hp <= 0) this.killEnemy(e);
    }
    if (!hit) {
      const dir = DIRS[h.facing] || DIRS.s;
      if (this.hitWorldObjects(dir)) hit = true;
    }
    if (!hit) this.whiff = 0.12;
  }

  killEnemy(e) {
    e.dead = true;
    playSfx('SFXHumanDeath', 0.4);
    this.floatText(`+${e.xp} XP`, e.x, e.y - 70, '#ffe066');
    if (this.quests) this.quests.onKill(e.cls);
    this.hero.gold += e.money;
    this.gainExp(e.xp);
    // loot table: cumulative percentages
    const loot = e.ref.loot;
    if (Array.isArray(loot) && loot.length) {
      const roll = Math.random() * 100;
      let pick = null;
      for (const [cls, chance] of loot) {
        if (roll <= chance) { pick = cls; break; }
      }
      if (pick) this.drops.push({ cls: pick, x: e.x, y: e.y, t: 0 });
    }
    if (this.pet && this.pet.hp > 0) this.petGainExp(e.xp);
    if (e.ref.dropsEgg && Math.random() < 0.03) {
      const now = Date.now() / 60000;
      const name = (this.data.enemies[e.cls] && this.data.enemies[e.cls].charName) || e.cls;
      this.hero.eggs.push({ cls: e.cls, name, start: now, hatchAt: now + this.hatchMinutes(e.lvl), hatched: false });
      this.toast(`An egg dropped! (${name}, hatches in ${this.hatchMinutes(e.lvl)} min)`);
      playSfx('SFXItemPickUp', 0.4);
    }
  }

  updateDrops() {
    const h = this.hero;
    for (const d of this.drops) {
      d.t += 1;
      if (!d.picked && Math.hypot(d.x - h.x, d.y - h.y) < 34) {
        if (!this.addItem(d.cls, 1)) { d.t += 1; continue; }
        d.picked = true;
        playSfx('SFXItemPickUp', 0.4);
        const it = this.data.items[d.cls];
        this.toast(`Picked up ${it?.itemName || d.cls}`);
        this.floatText(it?.itemName || d.cls, h.x, h.y - 60, '#b7f7a1');
      }
    }
    this.drops = this.drops.filter((d) => !d.picked);
  }

  checkLink() {
    if (this.transitionLock > 0) return;
    const h = this.hero;
    const tx = Math.floor(h.x / TILE);
    const ty = Math.floor(h.y / TILE);
    if (this.ignoreLink && this.ignoreLink.tx === tx && this.ignoreLink.ty === ty) return;
    const link = this.world.linkAt(tx, ty);
    if (!link) { this.ignoreLink = null; return; }
    this.changeMap(link.map, link.x, link.y);
  }

  onHeroDeath() {
    const h = this.hero;
    if (this.deathTimer > 0) return;
    this.deathTimer = 2.3;
    this.toast('You died... returning to the start of the map');
    setTimeout(() => {
      if (!this.hero) return;
      this.deathTimer = 0;
      this.hero.hp = Math.max(1, Math.floor(this.heroMaxHp() / 2));
      const map = this.world.map;
      this.placeHero(map, map.spawn[0], map.spawn[1]);
      this.spawnMapEntities();
    }, 1400);
  }

  checkTeleportTile() {
    const h = this.hero;
    const tx = Math.floor(h.x / TILE);
    const ty = Math.floor(h.y / TILE);
    for (const store of this.world.map.stores) {
      if (store.kind !== 'Teleport') continue;
      if (store.x !== tx || store.y !== ty) continue;
      if (!h.teleports.includes(this.world.key)) {
        h.teleports.push(this.world.key);
        this.toast('Teleport point discovered');
      }
    }
  }

  checkDialogue() {
    const events = this.data.dialogues || {};
    for (const ev of Object.values(events)) {
      if (!ev.map || ev.map !== this.world.key) continue;
      if (this.hero.flags[`dlg:${ev.cls}`]) continue;
      this.hero.flags[`dlg:${ev.cls}`] = true;
      this.startDialogue(ev);
      return true;
    }
    return false;
  }

  startDialogue(ev) {
    if (!ev || !ev.lines || !ev.lines.length) return;
    this.dialogue = { ev, index: 0 };
    this.paused = true;
    drawDialogue(this.ctx, this);
  }

  advanceDialogue() {
    if (!this.dialogue) return;
    this.dialogue.index += 1;
    if (this.dialogue.index >= this.dialogue.ev.lines.length) {
      this.dialogue = null;
      this.paused = false;
      this.save(true);
    }
  }

  updatePrompt() {
    const h = this.hero;
    const tx = Math.floor(h.x / TILE);
    const ty = Math.floor(h.y / TILE);
    this.prompt = null;
    const map = this.world.map;
    for (const s of map.sigils) {
      if (this.hero.flags && this.hero.flags[`sigil-off:${s.cls}`]) continue;
      if (Math.abs(s.x - tx) <= 1 && Math.abs(s.y - ty) <= 1) {
        this.prompt = { kind: 'sigil', x: s.x, y: s.y, cls: s.cls, text: 'E: read the sigil' };
        return;
      }
    }
    for (const st of map.stores) {
      if (Math.abs(st.x - tx) <= 1 && Math.abs(st.y - ty) <= 1) {
        const text = {
          Store: 'E: shop',
          Inn: 'E: inn',
          Teleport: 'E: teleport',
          Stable: 'E: stable',
          PetRevive: 'E: revive pet',
        }[st.kind] || 'E: interact';
        this.prompt = { kind: 'store', x: st.x, y: st.y, store: st, text };
        return;
      }
    }
    for (const f of map.forges || []) {
      if (Math.abs(f.x - tx) <= 1 && Math.abs(f.y - ty) <= 1) {
        this.prompt = { kind: 'forge', x: f.x, y: f.y, forge: f, text: 'E: forge' };
        return;
      }
    }
    for (const st of map.statues || []) {
      if (Math.abs(st.x - tx) <= 1 && Math.abs(st.y - ty) <= 1) {
        const taken = this.hero.statues.includes(st.cls);
        this.prompt = { kind: 'statue', x: st.x, y: st.y, cls: st.cls, taken, text: taken ? 'statue (empty)' : 'E: take talisman' };
        return;
      }
    }
    for (const g of map.gates) {
      if (Math.abs(g.x - tx) <= 1 && Math.abs(g.y - ty) <= 1) {
        const gate = this.data.gates[g.cls];
        if (!gate) continue;
        const opened = this.hero.openedGates.includes(`${this.world.key}:${g.x}:${g.y}`);
        const key = gate.keyItem ? this.data.items[gate.keyItem] : null;
        this.prompt = {
          kind: 'gate', x: g.x, y: g.y, cls: g.cls, opened,
          text: opened ? gate.gateName : `E: open ${gate.gateName}${key ? ' (' + key.itemName + ')' : ''}`,
        };
        return;
      }
    }
  }

  interact() {
    const p = this.prompt;
    if (!p) return;
    if (p.kind === 'sigil') {
      this.paused = true;
      if (this.onOpenSigil) this.onOpenSigil(p.cls);
      return;
    }
    if (p.kind === 'store') {
      const kind = p.store.kind;
      this.paused = true;
      if (kind === 'Store') this.onOpenPanel('shop', { shop: p.store.arg || 'General' });
      else if (kind === 'Inn') this.onOpenPanel('inn', {});
      else if (kind === 'Teleport') this.onOpenPanel('teleport', {});
      else if (kind === 'Stable') this.onOpenPanel('stable', {});
      else if (kind === 'PetRevive') this.onOpenPanel('petrevive', {});
      return;
    }
    if (p.kind === 'forge') {
      this.paused = true;
      this.onOpenPanel('forge', { forge: p.forge });
      return;
    }
    if (p.kind === 'statue') {
      if (p.taken) return;
      this.takeStatue(p);
      return;
    }
    if (p.kind === 'gate') {
      if (p.opened) return;
      const gate = this.data.gates[p.cls];
      const keyCls = gate.keyItem;
      if (!keyCls) {
        this.openGate(p, null);
        return;
      }
      if (this.countItem(keyCls) <= 0) {
        const item = this.data.items[keyCls];
        this.toast(`${item?.itemName || keyCls} required`);
        return;
      }
      this.removeItem(keyCls, 1);
      this.openGate(p, keyCls);
    }
  }

  openGate(p, keyCls) {
    this.world.openGateAt(p.x, p.y);
    const id = `${this.world.key}:${p.x}:${p.y}`;
    if (!this.hero.openedGates.includes(id)) this.hero.openedGates.push(id);
    const gate = this.data.gates[p.cls];
    playSfx('SFXGateOpen', 0.6);
    this.toast(`${gate?.gateName || 'Gate'} opened`);
    this.save(true);
  }

  // craft a recipe: consume ingredients, add result, notify quests
  takeStatue(p) {
    const def = this.data.statues[p.cls];
    if (!def) return;
    this.addItem(def.item, 1, true);
    if (!this.hero.statues.includes(p.cls)) this.hero.statues.push(p.cls);
    this.world.setPropName(p.x, p.y, def.newPropName);
    const it = this.data.items[def.item];
    this.toast(`Talisman acquired: ${it?.itemName || def.item}`);
    playSfx('SFXQuestComplete', 0.4);
    this.save(true);
  }

  buyItem(cls, qty = 1) {
    const it = this.data.items[cls];
    if (!it) return false;
    const price = Math.ceil(it.itemValue || 0) * qty;
    if (this.hero.gold < price) {
      this.toast('Not enough gold');
      return false;
    }
    if (!this.addItem(cls, qty)) return false;
    this.hero.gold -= price;
    playSfx('SFXClick', 0.35);
    return true;
  }

  sellItem(cls, qty = 1) {
    const it = this.data.items[cls];
    if (!it) return false;
    if (this.countItem(cls) < qty) return false;
    this.removeItem(cls, qty);
    this.hero.gold += Math.ceil((it.itemValue || 0) / 2) * qty;
    playSfx('SFXClick', 0.35);
    return true;
  }

  forgeItem(forge) {
    const has = forge.need.every(([cls, n]) => this.countItem(cls) >= n);
    if (!has) return false;
    const res = this.data.items[forge.result[0]];
    const extra = (res && res.itemWeight ? res.itemWeight : 1) * forge.result[1];
    if (this.currentWeight() + extra > this.maxWeight()) {
      this.toast('Too heavy to forge that');
      return false;
    }
    for (const [cls, n] of forge.need) this.removeItem(cls, n);
    this.addItem(forge.result[0], forge.result[1]);
    if (this.quests) this.quests.onCraft(forge.result[0]);
    playSfx('SFXCraftingSuccess', 0.5);
    const it = this.data.items[forge.result[0]];
    this.toast(`Forged ${it?.itemName || forge.result[0]}`);
    return true;
  }

  restCost() {
    return Math.ceil(this.hero.lvl * 10);
  }

  rest() {
    const cost = this.restCost();
    if (this.hero.gold < cost) {
      this.toast('Not enough gold');
      return false;
    }
    this.hero.gold -= cost;
    this.hero.hp = this.heroMaxHp();
    this.hero.mp = this.heroMaxMp();
    this.time = 8;
    playSfx('SFXSleep', 0.5);
    this.toast('You feel rested');
    return true;
  }

  teleportCost(targetKey) {
    const cur = this.world.key.match(/Area(\d+)/);
    const dst = targetKey.match(/Area(\d+)/);
    if (!cur || !dst) return 75;
    return (Math.abs(Number(cur[1]) - Number(dst[1])) + 1) * 75;
  }

  teleportTo(targetKey) {
    if (!this.hero.teleports.includes(targetKey)) return false;
    const cost = this.teleportCost(targetKey);
    if (this.hero.gold < cost) {
      this.toast('Not enough gold');
      return false;
    }
    this.hero.gold -= cost;
    const map = this.data.maps[targetKey];
    this.changeMap(targetKey, map.spawn[0], map.spawn[1]);
    playSfx('SFXTeleport', 0.5);
    return true;
  }

  // ---------------------------------------------------------------- statuses
  updateStatuses(actor, dt, isEnemy) {
    const st = actor.status || (actor.status = {});
    if (st.stun > 0) st.stun -= dt;
    if (st.freeze > 0) st.freeze -= dt;
    if (st.slow > 0) st.slow -= dt;
    if (st.boost > 0) st.boost -= dt;
    if (st.poison && st.poison.t > 0) {
      st.poison.t -= dt;
      st.poison.tick -= dt;
      if (st.poison.tick <= 0) {
        st.poison.tick = 1;
        actor.hp -= st.poison.dmg;
        this.floatText(`-${st.poison.dmg}`, actor.x, actor.y - 60, '#a6e05a');
        if (actor.hp <= 0) {
          if (isEnemy) this.killEnemy(actor);
          else this.onHeroDeath();
        }
      }
      if (st.poison.t <= 0) delete st.poison;
    }
  }

  applyStatus(actor, status) {
    if (!status) return;
    const st = actor.status || (actor.status = {});
    if (status.stun) st.stun = Math.max(st.stun || 0, status.stun);
    if (status.freeze) st.freeze = Math.max(st.freeze || 0, status.freeze);
    if (status.slow) st.slow = Math.max(st.slow || 0, status.slow);
    if (status.boost) st.boost = Math.max(st.boost || 0, status.boost);
    if (status.poison) st.poison = { dmg: status.poison.dmg, t: status.poison.t, tick: 1 };
  }

  disabled(actor) {
    const st = actor.status;
    return !!(st && (st.stun > 0 || st.freeze > 0));
  }

  // ---------------------------------------------------------------- projectiles
  spawnProjectile(opts) {
    this.projectiles.push({
      x: opts.x, y: opts.y,
      dx: opts.dx, dy: opts.dy,
      speed: opts.speed || 420,
      ttl: opts.ttl || 1.7,
      owner: opts.owner || 'hero',
      power: opts.power || 1,
      type: opts.type || 'physical',
      mag: opts.mag || 0,
      str: opts.str || 0,
      weapStr: opts.weapStr || 0,
      status: opts.status || null,
      sprite: opts.sprite || null,
    });
  }

  fireTowards(opts, targetX, targetY) {
    const dx = targetX - opts.x;
    const dy = targetY - opts.y;
    const len = Math.hypot(dx, dy) || 1;
    this.spawnProjectile({ ...opts, dx: dx / len, dy: dy / len });
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      p.ttl -= dt;
      p.x += p.dx * p.speed * dt;
      p.y += p.dy * p.speed * dt;
      let hit = null;
      let targetKind = null;
      if (p.owner === 'hero') {
        const m = this.materialAt(p.x, p.y + 18);
        if (m) {
          p.ttl = 0;
          this.hitMaterial(m, Math.max(1, Math.round(p.power)));
          continue;
        }
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - p.x, e.y - 24 - p.y) < 30) { hit = e; targetKind = 'enemy'; break; }
        }
      } else {
        if (Math.hypot(this.hero.x - p.x, this.hero.y - 24 - p.y) < 28) { hit = this.hero; targetKind = 'hero'; }
        else if (this.pet && this.pet.hp > 0 && Math.hypot(this.pet.x - p.x, this.pet.y - 20 - p.y) < 26) {
          hit = this.pet; targetKind = 'pet';
        }
      }
      if (hit) {
        p.ttl = 0;
        if (targetKind === 'enemy') {
          const { dmg, crit } = p.type === 'spell'
            ? spellDamage({ mag: p.mag }, hit, p.power)
            : meleeDamage({ str: p.str, weapStr: p.weapStr, critPercentage: 10 }, hit);
          hit.hp -= dmg;
          hit.hitFlash = 0.15;
          hit.state = 'chase';
          this.floatText(`-${dmg}`, hit.x, hit.y - 58, crit ? '#ffd23f' : '#ffffff');
          this.applyStatus(hit, p.status);
          playSfx('SFXEnemyHit', 0.3);
          if (hit.hp <= 0) this.killEnemy(hit);
        } else if (targetKind === 'pet') {
          const { dmg } = p.type === 'spell'
            ? spellDamage({ mag: p.mag }, { kind: 'pet', def: hit.def, agi: hit.agi }, p.power)
            : meleeDamage({ str: p.str, weapStr: p.weapStr }, { kind: 'pet', def: hit.def, agi: hit.agi });
          hit.hp -= dmg;
          this.floatText(`-${dmg}`, hit.x, hit.y - 50, '#ffb0b0');
          if (hit.hp <= 0) this.petDie();
        } else {
          const { dmg, crit } = p.type === 'spell'
            ? spellDamage({ mag: p.mag }, this.hero, p.power)
            : meleeDamage({ str: p.str, weapStr: p.weapStr }, this.hero);
          this.hero.hp = Math.max(0, this.hero.hp - dmg);
          this.applyStatus(this.hero, p.status);
          playSfx('SFXHeroHit', 0.4);
          this.floatText(`-${dmg}`, this.hero.x, this.hero.y - 52, crit ? '#ff5a5a' : '#ff9a9a');
          if (this.hero.hp <= 0) this.onHeroDeath();
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.ttl > 0);
  }

  projectileSprite(cls) {
    if (!cls) return null;
    const name = `proj${String(cls).split('.').pop()}`;
    return hasSprite(name) ? name : null;
  }

  weaponProjectileSprite(cls) {
    const map = {
      Boomerang: 'projBoomerang',
      ThrowingStar: 'projThrowingStar',
      GoldThrowingStar: 'projGoldThrowingStar',
      EmeraldDart: 'projEmeraldDart',
      RubyDart: 'projRubyDart',
      SapphireDart: 'projSapphireDart',
    };
    const short = String(cls).split('.').pop();
    return map[short] || this.projectileSprite(short);
  }

  // ---------------------------------------------------------------- skills
  learnSkill(cls) {
    const sk = this.data.skills[cls];
    if (!sk || this.hero.skills.includes(cls)) return false;
    const cost = sk.pointsNeeded || 1;
    if (this.hero.skillPoints < cost) {
      this.toast(`Need ${cost} skill point${cost > 1 ? 's' : ''}`);
      return false;
    }
    this.hero.skillPoints -= cost;
    this.hero.skills.push(cls);
    this.toast(`Learned ${sk.atkName || cls}`);
    playSfx('SFXLevelUp', 0.4);
    return true;
  }

  assignSlot(index, cls) {
    if (index < 0 || index > 7) return false;
    if (cls && !this.hero.skills.includes(cls)) return false;
    this.hero.skillSlots[index] = cls;
    return true;
  }

  castSlot(index) {
    const cls = this.hero.skillSlots[index];
    if (!cls) return false;
    return this.castSkill(cls);
  }

  castSkill(cls) {
    const sk = this.data.skills[cls];
    const h = this.hero;
    if (!sk || !h.skills.includes(cls)) return false;
    if (this.disabled(h)) return false;
    if ((h.cooldowns[cls] || 0) > 0) return false;
    const mp = sk.MP || 0;
    if (mp && h.mp < mp) { this.toast('Not enough mana'); return false; }
    h.mp -= mp;
    h.cooldowns[cls] = sk.cooldown || 1;
    const dir = DIRS[h.facing] || DIRS.s;
    const status = {};
    if (sk.stunAmt && sk.cls !== 'Heal' && sk.cls !== 'Boost') status.stun = sk.stunAmt;
    if (sk.freezeAmt) status.freeze = sk.freezeAmt;

    if (sk.healAmt) {
      h.hp = Math.min(this.heroMaxHp(), h.hp + sk.healAmt);
      this.floatText(`+${sk.healAmt}`, h.x, h.y - 52, '#8fce4f');
      playSfx('SFXHeal', 0.5);
      return true;
    }
    if (sk.cls === 'Boost') {
      this.applyStatus(h, { boost: 30 });
      this.toast('Boost!');
      playSfx('SFXBoost', 0.5);
      return true;
    }
    if (sk.projectile && sk.projectile !== 'False' && sk.projectile !== 'True') {
      this.spawnProjectile({
        x: h.x, y: h.y - 24, dx: dir.x, dy: dir.y,
        power: sk.atkPower || 1, type: sk.kind === 'spell' ? 'spell' : 'physical',
        mag: h.mag, str: h.str, weapStr: h.weapStr,
        status, sprite: this.projectileSprite(sk.projectile),
      });
      playSfx(sk.kind === 'spell' ? 'SFXFireBall' : 'SFXWeaponSwing2', 0.4);
      return true;
    }
    if (sk.targeted) {
      const target = this.nearestEnemy(240);
      if (!target) { this.toast('No target'); return true; }
      const { dmg, crit } = spellDamage({ mag: h.mag }, target, sk.atkPower || 1);
      target.hp -= dmg;
      this.applyStatus(target, status);
      this.floatText(`-${dmg}`, target.x, target.y - 58, crit ? '#ffd23f' : '#ffffff');
      playSfx('SFXLightning', 0.5);
      if (target.hp <= 0) this.killEnemy(target);
      return true;
    }
    if (sk.kind === 'spell') {
      // area spells (Fire Wall, Ice Wall, Miasma, Thunder Dome, Polar Burst, ...)
      const cx = h.x + dir.x * 90;
      const cy = h.y + dir.y * 90;
      let hits = 0;
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - cx, e.y - cy) > 85) continue;
        hits++;
        const { dmg, crit } = spellDamage({ mag: h.mag }, e, sk.atkPower || 1);
        e.hp -= dmg;
        e.hitFlash = 0.15;
        this.applyStatus(e, status);
        this.floatText(`-${dmg}`, e.x, e.y - 58, crit ? '#ffd23f' : '#ffffff');
        if (e.hp <= 0) this.killEnemy(e);
      }
      playSfx(sk.cls === 'LightningTrap' ? 'SFXLightning' : 'SFXFireBall', 0.45);
      return true;
    }
    // melee specialities (Spin, Thrust, Shield Bash, ...)
    let hits = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - h.x;
      const dy = e.y - h.y;
      const dist = Math.hypot(dx, dy);
      const radius = sk.cls === 'Spin' ? 95 : 92;
      if (dist > radius) continue;
      if (sk.cls !== 'Spin') {
        const dot = (dx * dir.x + dy * dir.y) / (dist || 1);
        if (dot < 0.2) continue;
      }
      hits++;
      const { dmg, crit } = meleeDamage(
        { str: h.str, weapStr: h.weapStr, critPercentage: 10 },
        e,
        { atkPower: sk.atkPower || 1 },
      );
      e.hp -= dmg;
      e.hitFlash = 0.15;
      e.state = 'chase';
      this.applyStatus(e, status);
      this.floatText(`-${dmg}`, e.x, e.y - 58, crit ? '#ffd23f' : '#ffffff');
      if (e.hp <= 0) this.killEnemy(e);
    }
    playSfx('SFXWeaponSwing1', 0.45);
    if (!hits) this.whiff = 0.12;
    return true;
  }

  nearestEnemy(range = 240) {
    let best = null;
    let bestD = range;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - this.hero.x, e.y - this.hero.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  // ---------------------------------------------------------------- world objects
  spawnMaterials() {
    this.materials = [];
    const map = this.world.map;
    const list = (map.materials || []).filter((m) => Array.isArray(m) && m[0]);
    if (!list.length) return;
    list.sort((a, b) => a[1] - b[1]);
    for (let ty = 1; ty < this.world.h - 1; ty++) {
      for (let tx = 1; tx < this.world.w - 1; tx++) {
        if (!this.world.walkable(tx, ty)) continue;
        if (Math.random() * 2000 > 2) continue;
        let pick = list[list.length - 1];
        const r = Math.random() * 100;
        for (const m of list) {
          if (r < m[1]) { pick = m; break; }
        }
        const item = this.data.items[pick[0]];
        if (!item) continue;
        this.materials.push({
          cls: pick[0],
          graphic: item.tileGraphic || 'materialIron',
          hits: item.hitCount || 3,
          x: tx * TILE + TILE / 2,
          y: ty * TILE + TILE,
          tx, ty,
        });
      }
    }
  }

  materialAt(x, y) {
    for (const m of this.materials) {
      if (Math.hypot(m.x - x, m.y - 18 - y) < 42) return m;
    }
    return null;
  }

  hitMaterial(m, power = 1) {
    m.hits -= power;
    playSfx('SFXRockHit', 0.4);
    this.floatText(`-${power}`, m.x, m.y - 40, '#d9c6a0');
    if (m.hits > 0) return;
    this.materials = this.materials.filter((x) => x !== m);
    this.addItem(m.cls, 1, true);
    const it = this.data.items[m.cls];
    this.toast(`Mined ${it?.itemName || m.cls}`);
    playSfx('SFXRockBreak', 0.45);
    this.world.setPropName(m.tx, m.ty, null);
  }

  // swing/shoot at world objects in front of the hero
  hitWorldObjects(dir) {
    const h = this.hero;
    const px = h.x + dir.x * 40;
    const py = h.y + dir.y * 40 - 10;
    const m = this.materialAt(px, py);
    if (m) {
      this.hitMaterial(m, 1);
      return true;
    }
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    if (this.world.breakableAt(tx, ty)) {
      this.world.breakTile(tx, ty);
      playSfx('SFXBushCut', 0.4);
      const roll = Math.random() * 100;
      if (roll <= 5) {
        const drop = ['Materials.HealingHerb', 'Materials.ManaHerb', 'Materials.Wood', 'Items.TerasBerry'];
        const cls = drop[Math.floor(Math.random() * drop.length)];
        this.addItem(cls, 1);
        const it = this.data.items[cls];
        this.toast(`+${it?.itemName || cls}`);
      } else if (roll <= 10) {
        const gold = Math.ceil(Math.random() * 5) + 2;
        this.hero.gold += gold;
        this.floatText(`+${gold} gold`, px, py - 30, '#ffd76a');
      }
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- pets & eggs
  petStats(ref, lvl) {
    const def = Math.round((ref.DEF || 1) + lvl * (ref.DEF_Rate || 0)) + 5;
    return {
      str: Math.round((ref.STR || 1) + lvl * (ref.STR_Rate || 0)),
      def,
      agi: Math.round((ref.AGI || 1) + lvl * (ref.AGI_Rate || 0)),
      mag: Math.round((ref.MAG || 0) + lvl * (ref.MAG_Rate || 0)),
      maxHp: maxHP(def),
    };
  }

  spawnPet() {
    this.pet = null;
    const h = this.hero;
    if (h.activePet < 0 || !h.pets[h.activePet]) return;
    const def = h.pets[h.activePet];
    const ref = this.data.enemies[def.cls];
    if (!ref) return;
    const stats = this.petStats(ref, def.lvl);
    this.pet = {
      cls: def.cls, ref,
      name: def.name || ref.charName || def.cls,
      lvl: def.lvl,
      exp: def.exp || 0,
      hp: def.hp > 0 ? Math.min(def.hp, stats.maxHp) : stats.maxHp,
      maxHp: stats.maxHp,
      ...stats,
      x: h.x - 34, y: h.y,
      attackTimer: 0,
      dir: DIRS.s,
    };
  }

  updatePet(dt) {
    const p = this.pet;
    if (!p) return;
    const h = this.hero;
    p.attackTimer = Math.max(0, p.attackTimer - dt);
    let target = null;
    let best = 300;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < best) { best = d; target = e; }
    }
    if (target) {
      if (best > 40) {
        const sp = 120 * dt;
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = p.x + (dx / len) * sp;
        const ny = p.y + (dy / len) * sp;
        if (this.canStand(nx, p.y)) p.x = nx;
        if (this.canStand(p.x, ny)) p.y = ny;
        p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS.e : DIRS.w) : (dy > 0 ? DIRS.s : DIRS.n);
      }
      if (best < 52 && p.attackTimer <= 0) {
        p.attackTimer = 1.2;
        const { dmg, crit } = meleeDamage({ str: p.str, weapStr: 0, critPercentage: 10 }, target);
        target.hp -= dmg;
        target.hitFlash = 0.15;
        target.state = 'chase';
        playSfx(crit ? 'SFXEnemyHitCrit' : 'SFXEnemyHit', 0.3);
        this.floatText(`-${dmg}`, target.x, target.y - 58, crit ? '#ffd23f' : '#e6ffe6');
        if (target.hp <= 0) this.killEnemy(target);
      }
      return;
    }
    // follow the hero
    const d = Math.hypot(h.x - p.x, h.y - p.y);
    if (d > 620) { p.x = h.x - 34; p.y = h.y; return; }
    if (d > 70) {
      const sp = 130 * dt;
      const dx = h.x - p.x;
      const dy = h.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = p.x + (dx / len) * sp;
      const ny = p.y + (dy / len) * sp;
      if (this.canStand(nx, p.y)) p.x = nx;
      if (this.canStand(p.x, ny)) p.y = ny;
      p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS.e : DIRS.w) : (dy > 0 ? DIRS.s : DIRS.n);
    }
  }

  petTakeDamage(enemy) {
    const p = this.pet;
    if (!p) return;
    const { dmg, crit } = meleeDamage({ str: enemy.str, weapStr: enemy.weapStr, critPercentage: 10 }, { kind: 'pet', def: p.def, agi: p.agi });
    p.hp = Math.max(0, p.hp - dmg);
    this.floatText(`-${dmg}`, p.x, p.y - 52, crit ? '#ff8a5a' : '#ffb0b0');
    if (p.hp <= 0) this.petDie();
  }

  petDie() {
    const p = this.pet;
    if (!p) return;
    const h = this.hero;
    this.toast(`${p.name} was defeated`);
    playSfx('SFXHumanDeath', 0.4);
    h.deadPets.push({ cls: p.cls, name: p.name, lvl: p.lvl });
    if (h.activePet >= 0) {
      h.pets.splice(h.activePet, 1);
      h.activePet = -1;
    }
    this.pet = null;
    this.save(true);
  }

  petGainExp(amount) {
    const p = this.pet;
    if (!p) return;
    p.exp += amount;
    while (p.exp >= expNeeded(p.lvl)) {
      p.exp -= expNeeded(p.lvl);
      p.lvl += 1;
      const stats = this.petStats(p.ref, p.lvl);
      Object.assign(p, stats);
      p.hp = p.maxHp;
      this.toast(`${p.name} reached level ${p.lvl}`);
    }
    const def = this.hero.pets[this.hero.activePet];
    if (def) { def.lvl = p.lvl; def.exp = p.exp; def.hp = p.hp; }
  }

  checkEggs() {
    const now = Date.now() / 60000;
    for (const egg of this.hero.eggs) {
      if (egg.hatched) continue;
      if (now >= egg.hatchAt) {
        egg.hatched = true;
        this.hero.pets.push({ cls: egg.cls, name: egg.name, lvl: 1, hp: 0, exp: 0 });
        this.toast(`${egg.name} Egg hatched! Check the Stable.`);
        playSfx('SFXQuestComplete', 0.4);
      }
    }
  }

  hatchMinutes(lvl) {
    return lvl * 4;
  }

  activatePet(index) {
    const h = this.hero;
    if (!h.pets[index]) return false;
    h.activePet = index;
    h.pets[index].hp = h.pets[index].hp || 0;
    this.spawnMaterials();
    this.spawnPet();
    this.toast(`${h.pets[index].name} follows you`);
    return true;
  }

  deactivatePet() {
    const h = this.hero;
    this.pet = null;
    h.activePet = -1;
    this.save(true);
  }

  revivePet(index) {
    const h = this.hero;
    const dead = h.deadPets[index];
    if (!dead) return false;
    const gold = dead.lvl * 30;
    if (h.gold < gold) { this.toast(`Need ${gold} gold`); return false; }
    if (this.countItem('Items.PetBlood') < 1) { this.toast('Pet Blood required'); return false; }
    h.gold -= gold;
    this.removeItem('Items.PetBlood', 1);
    h.deadPets.splice(index, 1);
    h.pets.push({ cls: dead.cls, name: dead.name, lvl: dead.lvl, hp: 0, exp: 0 });
    this.toast(`${dead.name} revived`);
    playSfx('SFXLevelUp', 0.4);
    this.save(true);
    return true;
  }

  craft(recipe) {
    for (const [cls, n] of recipe.ingredients) {
      if (this.countItem(cls) < n) return false;
    }
    const result = this.data.items[recipe.result[0]];
    const extra = (result && result.itemWeight ? result.itemWeight : 1) * recipe.result[1];
    if (this.currentWeight() + extra > this.maxWeight()) {
      this.toast('Too heavy to craft that');
      return false;
    }
    for (const [cls, n] of recipe.ingredients) this.removeItem(cls, n);
    this.addItem(recipe.result[0], recipe.result[1]);
    if (this.quests) this.quests.onCraft(recipe.result[0]);
    playSfx('SFXCraftingSuccess', 0.5);
    const it = this.data.items[recipe.result[0]];
    this.toast(`Crafted ${it?.itemName || recipe.result[0]}`);
    return true;
  }

  // ---------------------------------------------------------------- camera
  updateCamera(snap) {
    const h = this.hero;
    const worldW = this.world.w * TILE;
    const worldH = this.world.h * TILE;
    let cx = h.x - this.cam.w / 2;
    let cy = h.y - this.cam.h / 2;
    cx = Math.max(0, Math.min(worldW - this.cam.w, cx));
    cy = Math.max(0, Math.min(worldH - this.cam.h, cy));
    if (worldW < this.cam.w) cx = (worldW - this.cam.w) / 2;
    if (worldH < this.cam.h) cy = (worldH - this.cam.h) / 2;
    if (snap) { this.cam.x = cx; this.cam.y = cy; }
    else {
      this.cam.x += (cx - this.cam.x) * 0.22;
      this.cam.y += (cy - this.cam.y) * 0.22;
    }
    this.cam.x = Math.round(this.cam.x);
    this.cam.y = Math.round(this.cam.y);
  }

  // ---------------------------------------------------------------- render
  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, 720, 528);
    this.world.render(ctx, this.cam, (c, cam, props) => this.drawEntities(c, cam, props));
    this.drawNight(ctx);
    drawHud(ctx, this);
    if (this.dialogue) drawDialogue(ctx, this);
    if (this.worldMapOpen) this.drawWorldMap(ctx);
  }

  drawEntities(ctx, cam, props) {
    const h = this.hero;
    // world.render already translated the context by -cam
    const actors = [];
    for (const m of this.materials) actors.push({ y: m.y, kind: 'material', m });
    for (const d of this.drops) actors.push({ y: d.y, kind: 'drop', d });
    for (const e of this.enemies) if (!e.dead) actors.push({ y: e.y, kind: 'enemy', e });
    if (this.pet) actors.push({ y: this.pet.y, kind: 'pet' });
    if (h) actors.push({ y: h.y, kind: 'hero' });
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) {
      if (a.kind === 'material') {
        drawSprite(ctx, a.m.graphic, 1, a.m.x, a.m.y + 6, { fallback: false });
        continue;
      }
      if (a.kind === 'drop') {
        const it = this.data.items[a.d.cls];
        const icon = it?.itemIco;
        const bob = Math.sin(performance.now() / 300 + a.d.x) * 2;
        if (icon && hasSprite(icon)) drawSprite(ctx, icon, 1, a.d.x, a.d.y + 8 + bob, { scale: 0.55 });
        else {
          ctx.fillStyle = '#ffd76a';
          ctx.fillRect(a.d.x - 6, a.d.y - 6 + bob, 12, 12);
        }
        continue;
      }
      if (a.kind === 'enemy') {
        const e = a.e;
        const frames = e.sprite;
        drawSprite(ctx, frames, frameFor(e.dir), e.x, e.y + 12, { scale: e.isBoss ? 1.35 : 1 });
        this.drawBar(ctx, e.x, e.y - spriteH(frames) * 0.5 - 6, 30, 4, e.hp / e.maxHp, '#d64545');
        if (e.isBoss) {
          ctx.fillStyle = '#ffd76a';
          ctx.font = 'bold 11px Verdana';
          ctx.textAlign = 'center';
          ctx.fillText(e.name, e.x, e.y - spriteH(frames) * 0.5 - 12);
        }
        continue;
      }
      if (a.kind === 'pet') {
        const p = this.pet;
        drawSprite(ctx, p.ref.spriteName || `enemy_${p.cls}`, frameFor(p.dir), p.x, p.y + 8, { scale: 0.85 });
        this.drawBar(ctx, p.x, p.y - 30, 26, 3, p.hp / p.maxHp, '#6fd36f');
        continue;
      }
      if (a.kind === 'hero') {
        const cls = h.facing === 'n' ? 'hero_N' : h.facing === 's' ? 'hero_S' : 'hero_Side';
        const flip = h.facing === 'w';
        const bob = this.moving ? Math.abs(Math.sin(this.step)) * 2 : 0;
        drawSprite(ctx, cls, 1, h.x, h.y + 12 - bob, { flip });
        if (this.heroSwing > 0) this.drawSwing(ctx, h);
      }
    }
    for (const p of this.projectiles) {
      if (p.sprite) drawSprite(ctx, p.sprite, 1, p.x, p.y, { fallback: false, scale: 0.85 });
      else {
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    this.drawTexts(ctx);
    if (this.heroHitFlash > 0) {
      this.heroHitFlash -= 0.02;
      ctx.fillStyle = `rgba(255,40,40,${Math.max(0, this.heroHitFlash)})`;
      ctx.fillRect(0, 0, 720, 528);
    }
  }

  toggleWorldMap() {
    this.worldMapOpen = !this.worldMapOpen;
    this.paused = this.worldMapOpen || !!this.dialogue;
  }

  drawWorldMap(ctx) {
    const S = 0.5;
    const W = 640;
    const H = 480;
    const ox = 40;
    const oy = 24;
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,6,.85)';
    ctx.fillRect(0, 0, 720, 528);
    if (hasSprite('intWorldMapBG')) drawSprite(ctx, 'intWorldMapBG', 1, ox + W / 2, oy + H, { scale: S });
    else {
      ctx.fillStyle = '#2b3b46';
      ctx.fillRect(ox, oy, W, H);
    }
    const cur = this.world.map.wmc;
    for (const [key, map] of Object.entries(this.data.maps)) {
      if (!map.wmc) continue;
      const unlocked = this.hero.teleports.includes(key);
      const isCur = key === this.world.key;
      const mx = ox + map.wmc[0] * S;
      const my = oy + map.wmc[1] * S;
      if (isCur) {
        drawSprite(ctx, 'worldMapHero', 1, mx, my, { scale: 0.7, fallback: false });
      } else if (unlocked) {
        drawSprite(ctx, 'worldMapMarker', 1, mx, my, { scale: 0.7, fallback: false });
      } else {
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        ctx.fillRect(mx - 1, my - 1, 2, 2);
      }
    }
    ctx.font = 'bold 13px Trebuchet MS';
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'left';
    ctx.fillText(this.world.map.name, ox, oy - 8);
    ctx.font = '11px Verdana';
    ctx.fillStyle = '#cbb98c';
    ctx.textAlign = 'right';
    ctx.fillText('markers = discovered teleports   -   M / Esc to close', ox + W, oy + H + 16);
    ctx.restore();
  }

  drawNight(ctx) {
    const t = this.time;
    let dark = 0;
    if (t >= 20 || t < 5) dark = 0.5;
    else if (t >= 18) dark = ((t - 18) / 2) * 0.5;
    else if (t < 7) dark = (1 - (t - 5) / 2) * 0.5;
    if (dark <= 0) return;
    ctx.fillStyle = `rgba(12,18,48,${dark.toFixed(3)})`;
    ctx.fillRect(0, 0, 720, 528);
  }

  drawSwing(ctx, h) {
    const dir = DIRS[h.facing];
    const ang = Math.atan2(dir.y, dir.x);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,250,210,.85)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(h.x, h.y - 10, 42, ang - 1.0, ang + 1.0);
    ctx.stroke();
    ctx.restore();
  }

  drawBar(ctx, x, y, w, h, ratio, color) {
    ctx.fillStyle = 'rgba(0,0,0,.65)';
    ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, ratio)), h);
  }

  // ---------------------------------------------------------------- helpers
  floatText(text, x, y, color) {
    this.texts.push({ text, x, y, color, life: 1.1 });
  }

  updateTexts(dt) {
    for (const t of this.texts) {
      t.y -= 26 * dt;
      t.life -= dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
  }

  drawTexts(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, t.life * 1.6);
      ctx.font = 'bold 14px Verdana';
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  toast(msg) {
    if (this.onToast) this.onToast(msg);
  }

  save(auto = false) {
    if (this.onSave) this.onSave(this.toSave(), auto);
  }

  nearestInteractable() {
    // used by the E key: stores, sigils and gates handled in later stages
    return null;
  }
}

function spriteH(cls) {
  return 40;
}
