// Quest system ported from Quest.as / Interfaces/Quests.as.
// Progress is per active quest; kill objectives count up, craft objectives complete
// when the requested item is crafted, item objectives look at the inventory.
function short(x) {
  return typeof x === 'string' ? x.split('.').pop() : x;
}

export class Quests {
  constructor(game, data) {
    this.game = game;
    this.data = data;
    this.defs = data.quests.quests;
    this.master = data.quests.master || [];
  }

  state() {
    const h = this.game.hero;
    if (!h.questState) h.questState = { active: [], completed: [] };
    return h.questState;
  }

  isActive(cls) {
    return this.state().active.some((q) => q.cls === cls);
  }

  isCompleted(cls) {
    return this.state().completed.includes(cls);
  }

  def(cls) {
    return this.defs[cls];
  }

  // original checkQuestAvailable(): level gate only when there is no prerequisite
  isAvailable(cls) {
    const q = this.def(cls);
    if (!q) return false;
    const h = this.game.hero;
    const pre = (q.preReqQuest || []).map(short);
    if (!pre.length) return h.lvl >= (q.preReqLvl || 1);
    return pre.every((p) => this.isCompleted(p));
  }

  availableAt(sigilCls) {
    const sig = this.data.sigils[sigilCls];
    if (!sig) return [];
    return sig.quests.filter((cls) => !this.isActive(cls) && !this.isCompleted(cls) && this.isAvailable(cls));
  }

  activeAt(sigilCls) {
    const sig = this.data.sigils[sigilCls];
    if (!sig) return [];
    const names = new Set(sig.quests);
    return this.state().active.filter((q) => names.has(q.cls));
  }

  accept(cls) {
    const q = this.def(cls);
    if (!q) return false;
    const progress = q.questType === 0 ? (q.questEnemy || []).map(() => 0) : [];
    this.state().active.push({ cls, progress, crafted: false });
    // Sigils.Area1Map5.giveKey(): taking Beat the Bully hands over the Sigil Gate key
    if (cls === 'BeatTheBully') {
      this.game.addItem('Items.GateKey', 1);
      const it = this.data.items['Items.GateKey'];
      this.game.toast(`Received ${it?.itemName || 'Gate Key'}`);
    }
    return true;
  }

  // 0..100 like the original getQuestProgress
  progressOf(entry) {
    const q = this.def(entry.cls);
    if (!q) return 0;
    if (q.questType === 0) {
      const targets = q.questEnemy || [];
      const need = targets.reduce((n, t) => n + t[1], 0) || 1;
      const have = entry.progress.reduce((n, p) => n + p, 0);
      return Math.min(100, Math.floor((have / need) * 100));
    }
    if (q.questType === 2) {
      const target = short((q.questCraft || [[null]])[0][0]);
      return entry.crafted || this.game.hero.itemsCrafted.includes(target) ? 100 : 0;
    }
    if (q.questType === 1) {
      const list = q.questItem || [];
      if (!list.length) return 0;
      const [cls, need] = list[0];
      return Math.min(100, Math.floor((this.game.countItem(cls) / need) * 100));
    }
    return 0;
  }

  onKill(enemyCls) {
    let changed = false;
    for (const entry of this.state().active) {
      const q = this.def(entry.cls);
      if (!q || q.questType !== 0) continue;
      if (this.progressOf(entry) >= 100) continue;
      const targets = q.questEnemy || [];
      for (let i = 0; i < targets.length; i++) {
        if (short(targets[i][0]) === short(enemyCls)) {
          entry.progress[i] = Math.min(targets[i][1], (entry.progress[i] || 0) + 1);
          changed = true;
          if (this.progressOf(entry) >= 100) this.game.toast(`Quest ready: ${q.questName}`);
          break;
        }
      }
    }
    return changed;
  }

  onCraft(resultCls) {
    const target = short(resultCls);
    const h = this.game.hero;
    if (!h.itemsCrafted.includes(target)) h.itemsCrafted.push(target);
    for (const entry of this.state().active) {
      const q = this.def(entry.cls);
      if (!q || q.questType !== 2) continue;
      if (short((q.questCraft || [[null]])[0][0]) === target) entry.crafted = true;
    }
  }

  complete(cls) {
    const st = this.state();
    const idx = st.active.findIndex((q) => q.cls === cls);
    if (idx < 0) return false;
    const entry = st.active[idx];
    const q = this.def(cls);
    if (!q || this.progressOf(entry) < 100) return false;
    const g = this.game;
    st.active.splice(idx, 1);
    st.completed.push(cls);
    if (q.questGold) {
      g.hero.gold += q.questGold;
      g.toast(`+${q.questGold} gold`);
    }
    if (q.questEXP) g.gainExp(q.questEXP);
    for (const r of q.questRewards || []) {
      const item = short(r[0]);
      const qty = r[1] || 1;
      for (let i = 0; i < qty; i++) g.addItem(item, 1, true);
      const it = this.data.items[item];
      g.toast(`Reward: ${it?.itemName || item} x${qty}`);
    }
    g.toast(`Quest complete: ${q.questName}`);
    this.refreshSigils();
    return true;
  }

  // switch a sigil to its "off" prop once every quest it offers is completed
  refreshSigils() {
    const g = this.game;
    const map = g.world.map;
    for (const sig of map.sigils || []) {
      const def = this.data.sigils[sig.cls];
      if (!def) continue;
      const done = def.quests.every((q) => this.isCompleted(q)) && def.quests.length > 0;
      if (done && !this.game.hero.flags[`sigil-off:${sig.cls}`]) {
        this.game.hero.flags[`sigil-off:${sig.cls}`] = true;
        g.world.setPropName(sig.x, sig.y, 'BaseSigilOff');
      }
    }
  }

  activeList() {
    return this.state().active;
  }
}
