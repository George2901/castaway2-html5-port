// Combat math ported from Attack.as / Character.as of the original game.
export function expNeeded(lvl) {
  return lvl * (22 * lvl) + 40;
}

export function maxHP(def) {
  return def * 10;
}

export function maxMP(mag) {
  return mag * 4;
}

function roll() {
  return 0.9 + Math.floor(Math.random() * 3) * 0.1;
}

// Damage dealt by a melee attacker (hero, pet or enemy) to a defender.
// Uses the original split: defender hero -> 1.2*STR + 1.75*weapSTR - DEF,
// defender pet -> ... -1.25*DEF, defender enemy -> STR + 1.5*weapSTR - DEF.
export function meleeDamage(attacker, defender, opts = {}) {
  const critChance = opts.critChance ?? (attacker.critPercentage ?? 10);
  const crit = Math.floor(Math.random() * 100) <= critChance && !opts.poisonous;
  const mult = crit ? 1.5 : 1;
  const atkPower = opts.atkPower ?? 1;
  let dmg;
  if (defender.kind === 'hero') {
    dmg = (attacker.str * 1.2 + (attacker.weapStr || 0) * 1.75 - defender.def) * mult;
  } else if (defender.kind === 'pet') {
    dmg = (attacker.str + (attacker.weapStr || 0) * 1.5 - defender.def * 1.25) * mult;
  } else {
    dmg = (attacker.str + (attacker.weapStr || 0) * 1.5 - defender.def) * mult;
  }
  dmg = Math.ceil(roll() * dmg * atkPower);
  if (dmg <= 0) dmg = 1;
  return { dmg, crit };
}

export function spellDamage(attacker, defender, atkPower = 1) {
  const crit = Math.floor(Math.random() * 100) <= 10;
  const mult = crit ? 1.5 : 1;
  let dmg;
  if (defender.kind === 'hero') dmg = attacker.mag * 1.35 - defender.def;
  else if (defender.kind === 'pet') dmg = attacker.mag - defender.def * 1.5;
  else dmg = attacker.mag - defender.def;
  dmg = Math.ceil(roll() * dmg * mult * atkPower);
  if (dmg <= 0) dmg = 1;
  return { dmg, crit };
}

// Hit chance: base 10 (vs enemy) or 20 (vs hero/pet) plus agility difference.
export function isMissed(attacker, defender, base = 10) {
  const chance = Math.max(0, base + defender.agi - attacker.agi);
  return Math.random() * 100 < chance;
}

export function enemyExp(enemy) {
  return enemy.lvl * 7 * (enemy.isBoss ? 3 : 1);
}

export function enemyMoney(enemy) {
  const mult = enemy.isBoss ? 4 : 1;
  return Math.round(enemy.lvl * 1.75 * mult);
}
