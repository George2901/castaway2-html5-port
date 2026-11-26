# Castaway 2 (Likwid Games, SWF v1.26) - analiza cod AS3: statistici, lupta, iteme, crafting

Sursa analizata: `/Users/cdr/Documents/castaway2/rev/src/scripts` (90.443 linii `.as`, decompilat).
Toate referintele sunt `Fisier.as:linie`. Nu am inventat nicio formula: fiecare linie de mai jos are corespondent in cod.

---

## 0. Harta codului relevant

| Zona | Fisier |
|---|---|
| date salvate + valorile initiale ale eroului | `HeroInfo.as` (static, 210 linii) |
| clasa de baza comuna erou/pet/inamic (HP, statusuri, level-up) | `Character.as` (994) |
| eroul (input, regen, ranged, moarte) | `Hero_2.as` (1158) |
| calcul damage / crit / miss / recoil / moarte | `Attack.as` (738) |
| obiectele de atac (Default, Thrust, Spin, ShieldBash, bites) | `Attacks/*.as` |
| inamici (spawn, AI, contact damage, drop, die) | `Enemy.as` (1876) + `Enemies/*.as` (45 clase) |
| pet (spawn, AI, temperamente, moarte) | `Pet.as` (1182), `PetInfo.as` (34) |
| echipare / bonusuri | `Equipment.as` (111) |
| proiectile (ranged + spell-uri) | `Projectile.as` (371) |
| retete | `Crafting/Combinations.as` (192) |
| UI inventar / crafting / stats / skills / store / inn / grajd | `Interfaces/*.as` |

Lant de atac: `Attack.init` (`Attack.as:24`) -> animatie -> detectare hit pe frame -> `Attack.attackTarget` (`Attack.as:64`) -> `Attack.damageTarget` (`Attack.as:262`) -> `Attack.getAttackDamage` (`Attack.as:456`).

---

## 1. Lupta

### 1.1 Cum se declanseaza un atac

- Erou, atac normal: tasta SPACE -> `Attack.init(HeroInfo.Obj, Default)` (`Hero_2.as:441`). Lovitura se aplica atunci cand `charMC.attackMC` atinge `charMC.char` al inamicului (`Enemy.as:244-247`).
- Abilitati melee: `Thrust` (1.25x), `ShieldBash` (1.5x, stun 10 s), `Spin` (1.75x, loveste in 4 directii) - `Attacks/Thrust.as:12`, `Attacks/ShieldBash.as:12`, `Attacks/Spin.as:14,71`.
- Inamic: daca nu zboara si se suprapune cu eroul/petul -> `Attack.touchDamage` (`Enemy.as:267-277`), adica damage din `Default` injumatatit si fara crit (`Attack.as:339-348` + `521-525`).
- Cooldown inamici/pets: fix **2 s** (`Attack.as:53-59`). Erou: `weapon.delayTime + atac.delayTime - 0.3` secunde (`GraphicClasses/AttackMelee.as:140-141`).
- Stamina eroului = progresul cooldown-ului: `heroStam = round(attackCoolTimer.currentProgress*100)` (`AttackMelee.as:144`). Daca reataci cat timp cooldown-ul nu s-a terminat, damage-ul atacului `Default` se inmulteste cu `currentProgress*0.8` (`Attack.as:548-554`) - spam-ul scade damage-ul.
- MP: un spell se poate lansa doar daca `MP >= atkClass.MP` (`Interfaces/AttackIcon.as:157-160`) si se scade la cast (`AttackIcon.as:180-183`).

### 1.2 Damage fizic (melee si ranged)

`Attack.as:496-513`:

```
v   = floor(random()*3) * 0.1          -> 0.0 / 0.1 / 0.2   (Attack.as:472)
raw = ceil( (0.9 + v) * (A - D) * critMult * atkPower )
```

`A` si `D` depind de **tipul tintei** (`param2`):

| Tinta | A (putere atacator) | D (aparare tinta) | linia |
|---|---|---|---|
| inamic | `STR + 1.5*weapSTR` | `DEF` | `Attack.as:507` |
| erou | `1.2*STR + 1.75*weapSTR` | `DEF` | `Attack.as:503` |
| pet | `STR + 1.5*weapSTR` | `1.25*DEF` | `Attack.as:499` |

Modificatori, in ordinea din cod:
1. `Ring of Might` echipat: `x1.1` (`Attack.as:509-512`).
2. tinta sta pe tile `sanctuary`: `/2` (`Attack.as:514-520`; tile-ul e setat in `Tile.as:635-655`).
3. touch damage (`param4 == true`): `/2`, crit fortat off (`Attack.as:521-525`).
4. daca rezultatul `<= 0`: devine `1` si nu e crit (`Attack.as:526-530`).
5. inamic cu `hitBehind == true` lovit din spate (nu atinge `charHit2`): damage `0` (`Attack.as:531-538`). Ex: Vulcan (`Enemies/FireStarter_Mom.as`).

`atkPower`: `Default 1` (`Attacks/Default.as:10`), `Thrust 1.25`, `ShieldBash 1.5`, `Spin 1.75`.

**Ranged** nu are formula separata: proiectilul cheama `Attack.attackTarget(..., Default, this)` pentru armele care nu sunt `Spell`/`Shot` (`Projectile.as:290-305`), deci foloseste aceeasi formula fizica, dar crit% vine din arma trasa (`param3.atkType == "Melee" && param1.weapon != null` -> `weapon.critPercentage`, `Attack.as:463-466`). Fiecare shot consuma 1 unitate din stiva armei (`Hero_2.as:1028-1041`), mai putin Boomerang (`projReturns`, `Projectiles/Boomerang.as`).

### 1.3 Critice

```
critChance = 10 (implicit)
           = attacker.weapon.critPercentage   daca atkType == "Melee" si are arma
critMult   = 1.5 daca roll(0..99) <= critChance si atacul NU e otravitor
```
`Attack.as:461-471`. Afisaj "Critical!" la `Attack.as:544-547`. Spell-urile critaneaza la 10% (`_loc9_` ramane 10 pentru `atkType == "Spell"`). Atacurile `poisonous` nu pot crita (`Attack.as:467`).

Crit% pe arme (selectie, restul in tabelul 6.1): Ninja Star 80, Gold Ninja Star 80, Wizard Rod 75, Boomerang 40, Cursed Kris 25, Rusted Dagger 25, Dartanian/Razor/Assassin 20-22, sabii obisnuite 5-15, Fists 0.

### 1.4 Damage magic

`Attack.as:473-494`:

```
raw = ceil( (0.9 + v) * (A - D) * critMult * atkPower )
```

| Caz | A | D | linia |
|---|---|---|---|
| caster = erou | `1.35 * MAG` | `DEF` | `Attack.as:481` |
| tinta = pet | `MAG` | `1.5 * DEF` | `Attack.as:477` |
| caster = inamic | `MAG` | `DEF` | `Attack.as:485` |

`x1.1` cu `Arcane Pin` echipat (`Attack.as:487-490`).
Daca atacul are `freezeAmt > 0` (Freeze, PolarBurst) damage-ul e fortat `0` (`Attack.as:539-543`) - spell-urile de inghet nu ranesc.

`atkPower` spell-uri (toate in `Spells/*.as`, campul `atkPower`): Fireball 3 (`Spells/Fireball.as:14`), IceShard / Enemy Ice Shard 2.5 (`Spells/IceShard.as:14`), FireWall 2 (`Spells/FireWall.as:16`), Ice Wall 2, Lightning Trap 2, Lightning Strike 6 (`Spells/Lightning.as:14`), Thunder Dome 6, Fire Sprite 6, Heal 6 (`Spells/Heal.as:14`), Boost 6, Venom Spit / Death Bog / Miasma / Stunning Stare / Sanctuary 0.3 (`Spells/VenomSpit.as:16`), Freeze 0 (`Spells/Freeze.as:14`), PolarBurst 0 (`Spells/PolarBurst.as:26`).

### 1.5 Miss / evaziune

`Attack.as:558-580`:

```
baza   = 20 daca tinta e erou sau pet
       = 10 daca tinta e inamic
baza  += 40 daca tinta are Boost activ
sansa  = max(0, baza + AGI_tinta - AGI_atacator)
miss   daca rand(0..99) < sansa, dar NU daca tinta e stunned sau frozen
```

Exceptii care lovesc mereu: `FireWall`, `VenomSpit`, `Miasma`, `PolarBurst`, `NoDamage` (`Attack.as:80-83`).

### 1.6 Aparare / mitigare

Nu exista sistem de rezistente pe elemente (nu exista camp elemental in `Attacks/`, `Spells/`, `Enemies/`). `DEF` se scade liniar din puterea de atac (vezi 1.2, 1.4). Mitigari existente:
- tile `sanctuary`: damage `/2` (`Attack.as:514-520`, `Tile.as:68,635-655`);
- `hitBehind`: 0 damage din spate (`Attack.as:531-538`);
- invulnerabilitate 1.5 s dupa fiecare lovitura primita de erou (`Attack.as:291`), 0.25 s pe tile-ul de foc (`Spells/FireWall.as:123-131`);
- zburatorii nu primesc recoil (`Attack.as:163-166`);
- eroul nu e impins in timp ce ataca (`Attack.as:167-170`).

### 1.7 Recoil (knockback)

`Attack.as:593-664`. Numarul de pasi (`recoilAmt`):

| Situatie | Pasi | linia |
|---|---|---|
| erou -> inamic | `ceil(weapon.recoilAmt / 3)` | `Attack.as:149-153` |
| inamic/pet -> orice | `atac.recoilAmt` | `Attack.as:155-157` |
| spell | `round(atac.recoilAmt / 1.5)` | `Attack.as:161` |
| lovitura critica | `round(x*1.5)`, iar daca rezultatul `> 20` devine `14` | `Attack.as:181-190` |
| lovitura de gratie (non-crit) | `10` | `Attack.as:191-194` |

Dupa recoil, revenirea la viteza normala se face dupa 300 ms (erou/pet) sau 500 ms (inamic; 100 ms daca eroul are `heroStam < 50`) - `Attack.as:641-662`.

### 1.8 Statusuri

| Status | Implementare | Durata / parametri |
|---|---|---|
| **Poison** | `Character.poison` (`Character.as:539-580`): `TweenMax(MC, 1s, repeat = poisonTime)`; fiecare tic face `Attack.attackTarget(caster, tinta, VenomSpit)` | 1 tic/secunda, `poisonTime` ticuri. Venom Spit 10 (`Spells/VenomSpit.as:32`), Death Bog 10, Miasma 10, Poison Bite 10 s la 40% (`Attacks/PoisonBite.as:21-26`). Damage/tic = formula magica cu `atkPower 0.3`, fara crit, fara miss |
| **Stun** | `Character.stun` (`Character.as:456-481`), blocat input/AI, nu poate evita lovituri | secunde. Shield Bash 10 (`Attacks/ShieldBash.as:22`), Lightning/Thunder Dome 3, Lightning Trap 4, Fly Stun 60%/4 s (`Attacks/FlyStun.as`), Stun Bite 15%/4 s (`Attacks/StunBite.as`) |
| **Freeze** | `Character.freeze` (`Character.as:503-521`), AI oprit (`Enemy.as:267-278`) | Freeze 8 s (`Spells/Freeze.as:24`), Polar Burst 10 s (`Spells/PolarBurst.as:38`), Ice Shard 30% x 5 s (`Spells/IceShard.as:48-56`), Freeze Bite 15% (`Attacks/FreezeBite.as`) |
| **Slow** | `Character.slow` (`Character.as:591-606`), `charSpeed = 2` fix | Death Bog 10 s, Miasma 10 s |
| **Boost** | `Character.boost` (`Character.as:608-642`), `+3` viteza (`Spells/Boost.as:44`) | 30 s (`Spells/Boost.as:42`), si `+40` la sansa de miss a atacatorului (`Attack.as:565-568`) |
| **Invulnerable** | `Character.makeInvulnerable` (`Character.as:359-379`) | 1.5 s erou (`Attack.as:291`), 0.25 s tile foc |
| **Stun din arma** | `Attack.as:121-131`: `rollChance(weapon.stunPercentage)` -> `stun(weapon.stunTime)` | ex. Morning Star 15%/5 s, Vindicator 25%/7 s |

### 1.9 Moarte

`Attack.death` (`Attack.as:714-735`): erou -> `Hero.die` + Game Over (`Hero_2.as:1118-1146`); inamic -> `Enemy.die` (`Enemy.as:1381-1470`); pet -> `Pet.die` (`Pet.as:777-816`).
La moartea inamicului: exp erou + exp pet (`Enemy.as:1413-1419`), bani `addMoney(getEnemyMoney())` (`Enemy.as:1455`), loot (`Enemy.as:1795-1830`), respawn dupa `respawnTime` daca nu e boss si nu e spawnat (`Enemy.as:1456-1459`).

---

## 2. Level-up si formule de statistica

### 2.1 Curba de EXP

`Character.as:196-199`:

```
EXPMax(lvl) = 22 * lvl^2 + 40
```

| lvl | 1 | 2 | 5 | 10 | 20 | 50 |
|---|---|---|---|---|---|---|
| EXPMax | 62 | 128 | 590 | 2240 | 8840 | 55040 |

- EXP primit de la un inamic: `lvl_inamic * 7`, `x3` daca e boss (`Character.as:303-311`).
- La level up: `lvl++`, `EXPMax` recalculat, `EXP = 0` (**excesul se pierde**), HP si MP umplute la maxim (`Character.as:943-978`).
- Recompense: `upgradePoints += 3` si `skillPoints += 1` (`Character.as:956-957`).
- Level up pet: `setStats()` + HP plin, fara puncte (`Character.as:960-966`).

### 2.2 HP / MP

`Character.as:186-194`, folosite de `getMaxHP`/`getMaxMP` (`Character.as:288-301`):

```
HPMax = DEF * 10
MPMax = MAG * 4
```

Valabil pentru erou, pet si inamic (inamicii primesc `HP = getMaxHP()` la spawn, `Enemy.as:150-158`).

### 2.3 STR / DEF / AGI / MAG

Eroul **nu** primeste statistici automat pe nivel, doar punctele de atribut. Cresterea vine din puncte si echipament:
- `+1` punct intr-un stat: `HeroInfo[stat] += 1` si `HeroInfo.Obj[stat] += 1` (`Interfaces/Stats.as:195-207`).
- `DEF +1` => `HP +10` si `HPMax +10`; `MAG +1` => `MP +4` si `MPMax` recalculat (`Interfaces/Stats.as:198-210`).
- `STR` creste si greutatea maxima; `AGI` creste evaziunea si regen-ul (`Interfaces/Stats.as:180-193`).

Pet si inamici (`Character.as:270-286`):

```
STR = round(clasa.STR + lvl * clasa.STR_Rate)
DEF = round(clasa.DEF + lvl * clasa.DEF_Rate)   (+5 pentru pet)
AGI = round(clasa.AGI + lvl * clasa.AGI_Rate)
MAG = round(clasa.MAG + lvl * clasa.MAG_Rate)
```

### 2.4 Regen

`Hero_2.as:344-390`: daca nu ai primit damage in ultimele 10 s:
- la fiecare 10 s: `HP += round(AGI/2)`
- la fiecare 15 s: `MP += round(AGI/4)`

### 2.5 Skill points

18 skill-uri in 6 ramuri (`Interfaces/Skills.as:41`): Melee (Thrust, Shield Bash, Spin), Fire (Fireball, Fire Wall, Fire Sprite), Ice (Ice Shard, Ice Wall, Polar Burst), Lightning (Lightning, Lightning Trap, Thunder Dome), Poison (Venom Spit, Death Bog, Miasma), Support (Heal, Boost, Sanctuary).
Cost: `pointsNeeded` 1-3 pe skill (`Spells/*.as`, `Attacks/*.as`); tier-ul N+1 cere tier-ul N din aceeasi ramura (`Interfaces/Skills.as:138-152`); invatare: `skillPoints -= SP_needed` (`Skills.as:244-250`).

### 2.6 Bani

`Character.as:313-325`:

```
bani = round( lvl * 1.75 * (1 + 3*dacaBoss) * (2 daca Fortune Medallion) )
```

Inn (odihna): `ceil(lvl * 10)` gold, umple HP/MP erou + HP pet si seteaza ora la 8 (`Interfaces/Inn.as:64-68,140-150`).

---

## 3. Inventar si echipament

### 3.1 Categorii si sloturi

4 categorii de inventar (`Interfaces/Inventory.as:226-244`):

| `itemCategory` | Array | Continut |
|---|---|---|
| 0 | `HeroInfo.inventoryEquipment` | arme, armuri, scuturi, accesorii |
| 1 | `HeroInfo.inventoryItems` | consumabile, chei, talismane, oua, Pet Blood |
| 2 | `HeroInfo.inventoryMaterials` | minereuri, piele, lemn, nestemate |
| 3 | `HeroInfo.inventoryPremium` | iteme premium (accesorii, Boomerang, ou Skull Pixie) |

Grid: 4 randuri x 7 coloane = **28 sloturi pe categorie** (`Inventory.as:133-160`), `inventoryLimit = 28` (`HeroInfo.as:67`). Itemele `stackable` se cumuleaza pe slot (`Inventory.as:340-390`).

### 3.2 Greutate

```
maxWeight = round(STR*15 + lvl*2 + 50)   (*2 daca ai continut premium)
```
`Interfaces/Inventory.as:271-278`; totalul se calculeaza ca `suma(itemWeight * cantitate)` pe primele 3 categorii (`Inventory.as:246-268`). Peste limita: "You are carrying too much weight and cannot move" (`Inventory.as:396-405`, blocaj in `Hero_2.as:166`).

### 3.3 Sloturi de echipament si aplicarea bonusurilor

Sloturi: `weapon`, `shield`, `armorHelmet`, `armorTorso`, `armorArms`, `armorLegs`, `accessory` (array, mai multe) - `HeroInfo.as:81-93`.

`Equipment.equipItem` (`Equipment.as:14-44`):

```
daca equipmentType != "accessory":  HeroInfo[type] = item;  HeroInfo.Obj[type] = item
altfel (fara flag de restore):      HeroInfo.accessory.push(item); Obj.accessory.push(item)

daca type == "weapon":  weapSTR += statSTR        (nu STR)
altfel:                 STR     += statSTR
DEF += statDEF;  AGI += statAGI;  MAG += statMAG
daca item == SprintBoots: charSpeed += 2 (si charSpeedOrig)
```

`unequipItem` face exact invers, cu exceptia accesoriilor care se scot din array (`Equipment.as:46-82`). `isItemEquipped` verifica slotul sau array-ul de accesorii (`Equipment.as:84-108`).
Consecinta: `HPMax`/`MPMax` nu sunt recalculate automat la echipare, dar orice `getMaxHP()` ulterior foloseste noul `DEF`.

### 3.4 Continut

| Clasa | Numar | Observatii |
|---|---|---|
| arme | 34 (33 + Fists) | 6 clubs, 5 daggers, 1 hands, 6 ranged, 5 staves, 10 swords |
| armuri | 28 | 7 seturi x 4 piese (Helmet, Torso, Arms, Legs) |
| scuturi | 6 | Wooden, Round, Warrior, Blast, Beetle, Beetle God |
| accesorii | 5 | Ring of Might, Arcane Pin, Sprint Boots, Fortune Medallion, Ice Shoes (toate premium, `stat* = 0`, efecte hardcodate) |
| iteme (`itemCategory 1`) | 42 | potiuni, ierburi, chei, talismane, oua, blood-uri |
| materiale (`itemCategory 2`) | 26 | Alkahest, EmptyBottle, Shell, Plate, SolidScale, Wood, Timber, StrongLumber, Hide, Leather, TreatedLeather, IronOre/Ingot/Globe, GoldOre/Ingot/Globe, Ruby/Sapphire/Emerald + Shard/Globe |

Efecte consumabile: Healing Herb `+5 HP`, Health Potion sm/md/lg `+30/+90/+270`, Mana Potion sm/md/lg `+15/+30/+60`, Panacea `+100`, Teras Berry `+10 pet`, Berry Potion sm/md/lg `+30/+120/+350 pet` (camp `healAmt` in `Items/*.as`), Antidote curata poison.

### 3.5 Magazin

Cumparare = `itemValue`, vanzare = `ceil(itemValue / 2)` (`Interfaces/Store.as:166-190` si `302-316`). Stocuri: `Stores/General.as:16`, `Stores/BlackSmith.as:30`, `Stores/Sigil.as:16`.

---

## 4. Crafting

`Crafting/Combinations.as:117-189`, **69 retete**. Structura:

```as3
craftCombinations.push([ [Rezultat, cantitate], [ [Material1, cant1], [Material2, cant2] ] ]);
```

Exact 2 ingrediente per reteta. Potrivirea e **exacta** pe clasa + cantitate, ordinea sloturilor nu conteaza (`Interfaces/Crafting.as:444-462`). **Nu exista sansa de esec**: daca nu se potriveste nicio reteta rezultatul e `null` si se aude SFX de esec (`Crafting.as:485-495`). Consuma ingredientele si adauga rezultatul (`Crafting.as:560+`).

Distributie: 12 retete potiuni/consumabile (120-131), 16 materiale rafinate (132-147), 18 arme (148-165), 3 scuturi (166-168), 20 piese de armura (169-188).

Lanturi principale:
- Potiuni: `HealthPotion_sm = HealingHerb x3 + EmptyBottle` (`:120`), `_md` x6, `_lg` x12; analog Mana (`:123-125`) si Berry (`:126-128`).
- `Alkahest = Antidote + HealthPotion_sm` (`:129`); `Panacea = Antidote x5 + HealthPotion_md` (`:130`); `Ambrosia = ManaPotion_lg + HealthPotion_lg` (`:131`).
- Materiale: `X = materie x3 + materie x3` -> `Shell->Plate`, `Wood->Timber`, `Hide->Leather`, `IronOre->IronIngot`, `GoldOre->GoldIngot`, `RubyShard->Ruby`, etc.; apoi `XGlobe = X x3 + Alkahest` (`:132-147`).
- Arme: `Shank = IronOre + Hide` (`:148`), `Trusty = Rusted + Alkahest` (`:149`), `Assasin = Trusty + RubyShard` (`:150`), `Wooden = Wood x3 + IronOre` (`:151`), `Regal = Militia + Leather` (`:152`), `TitanScimitar = Scimitar + SapphireGlobe` (`:153`), `WidowClaw = Falcata + RubyGlobe` (`:154`), `Dartanian = Piercer + EmeraldGlobe` (`:155`), `Razor = Wooden + IronGlobe x5` (`:156`), `NailBat = Timber + IronIngot` (`:157`), `Vindicator = NailBat + IronGlobe` (`:158`), `ApprenticeWand = Stick + SapphireShard` (`:159`), `ImpBranch = ApprenticeWand + GaeaSeed` (`:160`).
- Munitie: `ThrowingStar x10 = IronOre + Alkahest` (`:161`), `GoldThrowingStar x10 = GoldOre + Alkahest` (`:162`), `RubyDart x6 = RubyShard + Alkahest` (`:163`), `EmeraldDart x6` (`:164`), `SapphireDart x6` (`:165`).
- Scuturi: `Beetle = Shell x3 + Hide x3` (`:166`), `Round = Wooden + IronIngot` (`:167`), `Blast = Warrior + IronGlobe` (`:168`).
- Armura: `X.Plate = X.Leather + Plate` (`:169-172`), `X.Paladin = X.OldGuard + PaladinTalisman` (`:173-176`), `X.Golem = X.Leather + GolemTalisman` (`:177-180`), `X.Saint = X.Paladin + SaintTalisman` (`:181-184`), `X.Minotaur = X.Golem + MinotaurTalisman` (`:185-188`).

Nu sunt craftabile: 15 arme (Morning Star, Paladin Mace, Cursed Kris, Deadwood, Magi, Scholar, Peace Baton, ...), 3 scuturi (Warrior, Beetle God, si cele obtinute din bossi), 8 piese de armura (seturile OldGuard/Leather de baza).

---

## 5. Pets si oua

### 5.1 Obtinere

1. Inamic non-boss cu `dropsEgg == true` are **3%** sansa sa lase un ou (`Enemy.as:1812-1818`). Oul memoreaza clasa inamicului (`Enemy.as:1864-1869`). Nu pot pica oua de la bossi.
2. Oul (`Items/Egg.as`, categoria 1, `itemCategory 1`) se duce la grajd: `Eggs.eggArr.push([clasa, Global.getCurrentTime()])` (`Interfaces/Stable.as:454`).
3. Clocire: `t = lvl_inamic * 4` minute, `* 2` daca ai continut premium (`Eggs.as:47-55`; timpul e in minute reale, `Global.as:60-64`). Campul `eggHatchTime` din clasele de inamici **nu este folosit** in logica de clocire.
4. La clocire primesti notificare (`Eggs.as:23-45`), alegi nume, apoi "Make Active".

Premium: pachetul premium adauga un ou de Skull Pixie (`HeroInfo.as:182-191`).

### 5.2 Structura unui pet

`PetInfo.petArr[i] = [activ, clasa, nume, lvl, HP, EXP]` (`PetInfo.as:15`, citit in `Pet.as:124-139`).

- Statistici: `clasa.stat + lvl * clasa.stat_Rate`, cu `DEF + 5` bonus (`Character.as:272-278`).
- `HPMax = DEF * 10`, `MPMax = MAG * 4` (`Character.as:186-194`).
- Petul primeste acelasi EXP ca eroul la fiecare inamic ucis (`Enemy.as:1413-1419`) si are level-up propriu cu curba `22*lvl^2+40`.

### 5.3 Cum lupta

- AI in `Pet.petBrain` (`Pet.as:141-215`), reactii in functie de temperament.
- Melee: `Attack.init(pet, pet.refClass.meleeAttack, pet.curTarget)` cand e lipit de tinta (`Pet.as:340-346`).
- Ranged: daca `refClass.shoots`, trage cu un element aleator din `refClass.shootAttack` (`Pet.as:419-442`).
- Damage-ul petului foloseste ramura "tinta inamic" a formulei fizice/magice, cu `STR/DEF/AGI/MAG` ale petului (vezi 1.2, 1.4).
- Petul poate fi comandat: Attack (click pe tinta), Stop, Return (`Pet.as:349-410`).

### 5.4 Temperamente

`PetInfo.temperments = ["passive","assist","aggressive"]`, implicit `"assist"` (`PetInfo.as:25-27`); schimbare cu butonul de temperament (`Pet.as:404-437`).

| Temperament | Comportament (din conditiile din `Pet.as:168-215`) |
|---|---|
| `passive` | nu ia target singur; ataca doar la comanda explicita. Se intoarce la erou daca nu e oprit (`Pet.as:438-441`) |
| `assist` | ataca inamicul care l-a lovit pe el (`attackedBy`) sau pe erou, sau inamicii loviti de erou (`enemiesHit`) |
| `aggressive` | ataca orice inamic in raza, fara sa fie provocat. Interzis petilor cu `friendlySpell` (devine `passive`, `Pet.as:436-439`) |

### 5.5 Moarte si reanimare

La 0 HP: petul iese din `petArr`, intra in `PetInfo.deadPets` cu `[clasa, nume, lvl, HP, EXP, false]` si lasa item "Pet Blood" pe jos (`Pet.as:777-816`, `Pet.as:1101`).
Reanimare (`Interfaces/PetRevive.as`): costa `1 x Pet Blood` + `lvl_pet * 30` gold (`PetRevive.as:197-200`), petul revine cu `HP = (round(DEF + lvl*DEF_Rate) + 2) * 10` (`PetRevive.as:222-231`).

---

## 6. Tabele de referinta

### 6.1 Arme (toate campurile din `Weapons/<Tip>/<Nume>.as`)

`STR` = statSTR, `crit%`, `stun%` / `stun s`, `recoil`, `delay` = cooldown de baza, `val` = itemValue.

| Arma | Tip | STR | crit% | stun | recoil | delay | val |
|---|---|---|---|---|---|---|---|
| Fists | Hands | 0 | 0 | - | 6 | 1.0 | - |
| Stick | Club | 3 | 15 | - | 15 | 1.2 | 40 |
| Nail Bat | Club | 16 | 7 | 12%/5s | 20 | 2.2 | 200 |
| Peace Baton | Club | 13 | 7 | 20%/7s | 20 | 2.2 | 250 |
| Vindicator | Club | 22 | 10 | 25%/7s | 22 | 2.7 | 500 |
| Paladin Mace | Club | 25 | 5 | 12%/5s | 22 | 2.5 | 700 |
| Morning Star | Club | 28 | 10 | 15%/5s | 24 | 3.0 | 1000 |
| Shank | Dagger | 4 | 15 | - | 12 | 1.2 | 60 |
| Rusted Dagger | Dagger | 6 | 25 | - | 13 | 1.2 | 140 |
| Trusty Dagger | Dagger | 10 | 20 | - | 13 | 1.2 | 200 |
| Assassin Dagger | Dagger | 13 | 20 | - | 14 | 1.5 | 400 |
| Cursed Kris | Dagger | 16 | 25 | - | 15 | 1.5 | 500 |
| Wooden Sword | Sword | 7 | 5 | - | 16 | 1.5 | 150 |
| Militia | Sword | 9 | 8 | 10%/3s | 16 | 1.5 | 250 |
| Piercer | Sword | 9 | 15 | - | 18 | 1.5 | 300 |
| Regal Sword | Sword | 10 | 12 | - | 16 | 1.7 | 400 |
| Scimitar | Sword | 12 | 6 | - | 18 | 1.5 | 500 |
| Falcata | Sword | 12 | 6 | - | 18 | 1.7 | 500 |
| Scholar | Sword | 14 | 12 | - | 18 | 1.7 | 500 |
| Dartanian | Sword | 15 | 22 | - | 16 | 1.5 | 700 |
| Titan Scimitar | Sword | 18 | 15 | - | 18 | 2.0 | 600 |
| Widow's Claw | Sword | 18 | 15 | - | 18 | 2.0 | 600 |
| Razor Sword | Sword | 28 | 20 | - | 22 | 3.0 | 2000 |
| Apprentice Wand | Staff | 4 | 5 | - | 12 | 2.2 | 200 |
| Imp Branch | Staff | 6 | 7 | - | 12 | 2.1 | 200 |
| Wizard Rod | Staff | 6 | 75 | 12%/5s | 15 | 2.5 | 300 |
| Deadwood | Staff | 9 | 5 | - | 15 | 2.5 | 600 |
| Staff of the Magi | Staff | 15 | 7 | 12%/5s | 20 | 3.0 | 400 |
| Ninja Star | Ranged | 10 | 80 | - | 3 | 0.2 | 9 |
| Gold Ninja Star | Ranged | 30 | 80 | - | 6 | 0.2 | 50 |
| Sapphire Dart | Ranged | 15 | 22 | - | 3 | 0.2 | 20 |
| Emerald Dart | Ranged | 15 | 22 | - | 3 | 0.2 | 20 |
| Ruby Dart | Ranged | 15 | 22 | - | 6 | 0.2 | 30 |
| Boomerang (premium) | Ranged | 10 | 40 | 20%/5s | 12 | 0.2 | - |

Viteza proiectil: darts/stars `projSpeed 20`, Boomerang 10 cu `projRange 5` si retur (`Projectiles/*.as`).

### 6.2 Armuri (seturi x 4 piese)

| Set | DEF total | Bonusuri | Valoare totala |
|---|---|---|---|
| Leather | 4 | AGI +1 (helmet) | 340 |
| Old Guard | 9 | - | 725 |
| Plate | 12 | STR +1, AGI +3 | 1225 |
| Paladin | 19 | STR +3, AGI +3, MAG +5 | 1500 |
| Golem | 26 | STR +1, AGI +1 | 1500 |
| Saint | 35 | STR +3, AGI +6, MAG +11 | 1800 |
| Minotaur | 42 | STR +3, AGI +2 | 1800 |

(Suma `statDEF`/`statSTR`/`statAGI`/`statMAG` din `Armor/{Helmets,Torsos,Arms,Legs}/<Set>.as`.)

### 6.3 Scuturi

| Scut | STR | DEF | AGI | MAG | val |
|---|---|---|---|---|---|
| Beetle | 0 | 1 | 0 | 0 | 120 |
| Wooden | 0 | 2 | 0 | 0 | 200 |
| Round | 0 | 4 | 0 | 0 | 350 |
| Warrior's | 1 | 5 | 2 | 0 | 500 |
| Blast | 3 | 7 | 0 | 0 | 800 |
| Beetle God | 5 | 10 | 5 | 2 | 1200 |

### 6.4 Spell-uri si abilitati

| Nume | Tip | atkPower | MP | cooldown | SP | extra |
|---|---|---|---|---|---|---|
| Thrust | Melee | 1.25 | 0 | 8 | 1 | delay 0.5 |
| Shield Bash | Melee | 1.5 | 0 | 15 | 2 | stun 10 s |
| Spin | Melee | 1.75 | 0 | 25 | 4 | delay 1.0 |
| Fireball | Spell | 3 | 4 | 4 | 1 | proj 12 |
| Fire Wall | Spell | 2 | 10 | 20 | 2 | tile care arde |
| Fire Sprite | Spell | 6 | 20 | 120 | 3 | - |
| Ice Shard | Spell | 2.5 | 4 | 4 | 1 | 30% freeze 5 s |
| Ice Wall | Spell | 2 | 8 | 14 | 2 | blocheaza proiectile |
| Polar Burst | Spell | 0 | 20 | 30 | 3 | freeze 10 s, damage 0 |
| Lightning | Spell | 6 | 6 | 8 | 2 | stun 3 s, targeted |
| Lightning Trap | Spell | 2 | 10 | 30 | 2 | stun 4 s, 30 s |
| Thunder Dome | Spell | 6 | 30 | 120 | 3 | stun 3 s, 30 s |
| Venom Spit | Spell | 0.3 | 4 | 6 | 1 | poison 10 s |
| Death Bog | Spell | 0.3 | 10 | 30 | 2 | poison + slow 10 s |
| Miasma | Spell | 0.3 | 25 | 120 | 3 | poison + slow 10 s, tot ecranul |
| Heal | Spell | 6 | 6 | 5 | 2 | +20 HP (erou + pet) |
| Boost | Spell | 6 | 6 | 45 | 2 | +3 speed, 30 s |
| Sanctuary | Spell | 0.3 | 14 | 15 | 3 | damage /2 in zona |
| Freeze | Spell | 0 | 8 | 6 | - | freeze 8 s, targeted |

### 6.5 Inamici (selectie; 45 clase in `Enemies/`, statistica e per clasa)

`HP = DEF*10`, `EXP = lvl*7` (x3 la boss). `R` = rate per nivel (STR/DEF/AGI/MAG).

| Inamic | lvl | STR | DEF | AGI | MAG | HP | EXP | boss | ou |
|---|---|---|---|---|---|---|---|---|---|
| Pink Loomi Baby | 1 | 10 | 2 | 12 | 0 | 20 | 7 | - | da |
| Baby Blue Beetle | 1 | 10 | 1 | 3 | 0 | 10 | 7 | - | da |
| Field Snake Baby | 2 | 8 | 1 | 14 | 0 | 10 | 14 | - | da |
| Blue Beetle | 4 | 13 | 4 | 5 | 0 | 40 | 28 | - | da |
| Baby Eye Guy | 6 | 8 | 2 | 10 | 0 | 20 | 42 | - | da |
| Field Snake | 7 | 18 | 5 | 12 | 0 | 50 | 49 | - | da |
| Loomi Baby | 8 | 20 | 5 | 10 | 0 | 50 | 56 | - | da |
| Eye Guy | 9 | 18 | 3 | 2 | 0 | 30 | 63 | - | da |
| Loomi | 10 | 25 | 5 | 10 | 0 | 50 | 70 | - | da |
| Poison Bug | 14 | 24 | 4 | 3 | 24 | 40 | 98 | - | da |
| Thunder Snake | 14 | 6 | 3 | 8 | 25 | 30 | 98 | - | da |
| Gila Monster | 18 | 35 | 10 | 2 | 0 | 100 | 126 | - | da |
| Glacier Anaconda | 22 | 38 | 7 | 20 | 40 | 70 | 154 | - | da |
| Fire Starter | 26 | 45 | 15 | 2 | 60 | 150 | 182 | - | da |
| Lava Scarab | 24 | 45 | 10 | 2 | 60 | 100 | 168 | - | da |
| DracoLiche | 26 | 50 | 6 | 1 | 52 | 60 | 182 | - | da |
| Big Blue the Meanie | 7 | 14 | 8 | 6 | 0 | 80 | 147 | boss | - |
| Sister Pedro | 10 | 27 | 15 | 13 | 30 | 150 | 210 | boss | - |
| Petunia the Angry | 14 | 24 | 11 | 8 | 24 | 110 | 294 | boss | - |
| Greedy Reynard | 16 | 24 | 11 | 8 | 0 | 110 | 336 | boss | - |
| Mother Sobo | 22 | 30 | 10 | 3 | 30 | 100 | 462 | boss | - |
| Mr. Tank | 26 | 37 | 15 | 1 | 35 | 150 | 546 | boss | - |
| Grandma Simbi | 30 | 37 | 20 | 1 | 40 | 200 | 630 | boss | - |
| Garm | 34 | 37 | 20 | 1 | 40 | 200 | 714 | boss | - |
| Eagle Eye | 36 | 35 | 10 | 1 | 0 | 100 | 756 | boss | - |
| Vicious McGrub | 40 | 40 | 12 | 1 | 40 | 120 | 840 | boss | - |
| Fafnir | 42 | 40 | 12 | 1 | 40 | 120 | 882 | boss | - |
| Cyclops | 45 | 40 | 12 | 1 | 40 | 120 | 945 | boss | - |
| Vulcan | 50 | 25 | 12 | 1 | 20 | 120 | 1050 | boss | - |

`hitBehind = true` doar la Vulcan (`Enemies/FireStarter_Mom.as`), ceea ce il face imun la lovituri din spate.

---

## 7. Observatii si limite

- Nu exista sistem de rezistente elementale sau de "damage type" pe inamici; singurele variabile de mitigare sunt `DEF`, `sanctuary`, `hitBehind`, invulnerabilitate.
- Damage-ul nu este normat pe procente: la nivel mare `1.5*weapSTR` domina, iar `DEF`-ul inamicilor (sub 20) ramane mic; de aici senzatia de "damage spike" la armele cu `statSTR` mare.
- `HPMax = DEF*10` leaga direct supravietuirea de echipament/puncte de DEF, nu de nivel.
- EXP-ul in exces se pierde la level up (`EXP = 0`, `Character.as:946-947`).
- `eggHatchTime` din clasele de inamici este cod mort; clocirea reala foloseste `lvl*4` minute.
- Atacurile `poisonous` nu pot crita si nu pot rata (`Attack.as:80-83`, `467`), deci Venom Spit/Death Bog/Miasma sunt surse sigure, dar cu `atkPower 0.3`.
- Codul nu are conceptul de "ranged damage" separat; ranged este melee cu proiectil si consum de munitie.
