# Castaway 2 (Likwid Games, SWF v1.26) - questuri, poveste, progresie

Analiza codului ActionScript 3 decompilat din `rev/src/scripts/` (2540 fisiere `.as`, ~90k linii).
Surse: `Quest.as`, `Quests/*.as` (78 clase), `Interfaces/Quests.as`, `Interfaces/ActiveQuests.as`, `Interfaces/Dialogue.as`, `Interfaces/Load.as`, `MapEvents/*.as`, `Gates/*.as`, `Sigils/*.as`, `Maps/Area1..8/*.as`, `Enemies/*_Mom.as`, `Game.as`, `TitleScreen.as`, `Time.as`, `HeroInfo.as`.

Conventii de citare: `fisier:linie`; totul e cod decompilat, deci numele de variabile locale (`_locN_`) sunt cele generate de decompilator.

---

## 1. Structura unui Quest

### 1.1. Modelul de date

Fiecare quest este o clasa cu variabile **statice** (fara instante); `Quest.as` doar le citeste prin reflexie de clasa. Campurile sunt identice in toate cele 78 de fisiere, doar ca nu toate sunt declarate in fiecare clasa (cele nefolosite lipsesc sau sunt declarate fara valoare). Exemplu complet: `Quests/MakeItSharp.as:10-30`.

| Camp | Tip | Rol | Ref |
|---|---|---|---|
| `questName` | String | numele afisat in lista si in notificari | `Quests/MakeItSharp.as:16` |
| `questDesc` | String | descrierea lunga din fereastra de quest (text cu HTML permis) | `Quests/MakeItSharp.as:18`, afisat in `Interfaces/Quests.as:325-329` |
| `questType` | uint | 0 = kill, 1 = predare iteme, 2 = crafting | `Quests/MakeItSharp.as:22`, switch in `Quest.as:24-35` |
| `questEnemy` | Array | `[[ClasaInamic, nr], ...]` - tinta pentru kill quest | `Quests/ItHasBegun.as:22` |
| `questItem` | Array | `[[ClasaItem, nr], ...]` - tinta pentru quest de iteme (nefolosit, vezi 6.2) | `Quest.as:107-131` |
| `questCraft` | Array | `[[ClasaItem, nr], ...]` - itemul de craftat | `Quests/MakeItSharp.as:24` |
| `questCraftForge` | Boolean | craftul se face la o forja speciala (unica) | `Quests/ForgeofNymphs.as:24` |
| `questRewards` | Array | `[[ClasaItem, nr(, ClasaAttack)], ...]`; al treilea element ar fi un scroll de skill | `Quests/MakeItSharp.as:26`, afisat/folosit in `Interfaces/Quests.as:484-543`, `776-812` |
| `questEXP` | uint | EXP acordat (si eroului si pet-ului viu) | `Quests/MakeItSharp.as:28` |
| `questGold` | uint | bani acordati | `Quests/ItHasBegun.as:28` |
| `preReqQuest` | Array | lista de clase de quest care trebuie deja completate | `Quests/BeatTheBully.as:20`, `Quests/Homestretch.as:18` |
| `preReqLvl` | uint | nivel minim cerut (in practica doar 1 sau absent) | `Quests/MakeItSharp.as:20` |
| `highlightedQuest` | Boolean | quest "principal"/de poveste, apare cu alta iconita in lista | `Quests/MakeItSharp.as:30`, `Interfaces/Quests.as:239-243` |

Clasificare pe tipuri: **44 kill**, **34 craft**, **0 item**. Sunt **17** questuri `highlightedQuest` (coloana vertebrala a povestii) si **8** questuri de forja (`questCraftForge`).

### 1.2. Disponibilitate si prerechizite

`Interfaces/Quests.as:173-213` (`checkQuestAvailable`):

- daca `preReqQuest == null` si `HeroInfo.lvl >= preReqLvl` -> quest disponibil;
- daca `preReqQuest` are elemente -> quest disponibil doar cand **toate** clasele din lista se afla in `HeroInfo.completedQuests`; altfel contorul `sigilLockedQuests` creste si questul apare ca "locked";
- important: daca questul are `preReqQuest`, **nivelul nu mai este verificat** (ramura `if/else if`). Cum toate `preReqLvl` sunt 1 sau nedefinite, nu exista practic nici o bariera de nivel.

Lista de questuri oferite este per-sigiliu (vezi 1.5), iar un quest deja activ sau completat nu mai apare la "Available" (`Interfaces/Quests.as:109-171`). Cand se completeaza un quest, `checkUnlockedQuests` (`Interfaces/Quests.as:723-774`) parcurge `Quest.masterQuestList` si afiseaza notificarea "Quest Unlocked: ..." pentru questurile care tocmai si-au indeplinit toate prerechizitele.

### 1.3. Acceptare, progres, completare

Acceptare (`Interfaces/Quests.as:571-609`):
`HeroInfo.curQuests.push([curQuest, progressArr, false])` unde `progressArr` = un `0` per inamic pentru kill quest, respectiv `[null]` pentru craft. Al treilea element este flagul "gata de predare", pus pe `true` de `Quest.showQuestComplete` (`Quest.as:242-262`).
Daca questul tocmai acceptat este `BeatTheBully` si `IntroMap5SigilBossQuest` e false, se inchide interfata si se da `GateKey` (`Area1Map5.giveKey`, `Interfaces/Quests.as:596-600`).

Progres (`Quest.getQuestProgress`, `Quest.as:22-38`):
- kill: `floor(sum(ucise) / sum(necesare) * 100)`, plafonat la 100 (`Quest.as:40-63`); incrementarea se face in `Quest.checkKill` (`Quest.as:65-105`), apelat din `Enemy.as:1420` la moartea oricarui inamic; valorile sunt plafonate la necesar;
- craft: 100 daca itemul e in `HeroInfo.itemsCrafted` sau, pentru `questCraftForge`, daca itemul e in inventar (`Quest.as:170-197`); `Crafting.checkCraftQuest` (`Interfaces/Crafting.as:734-747`) marcheaza questul cand craftul reuseste;
- iteme: procent din inventar (`Quest.as:107-131`) - cod functional, dar nici un quest nu-l foloseste.

La 100% se cheama `Quest.showQuestComplete` (`Quest.as:242-262`): sunet `SFXQuestComplete`, flag `true`, notificare "(100%) Nume" si banner `intQuestCompleteBG`.

Completarea efectiva se face **doar la un Sigiliu**, nu la un NPC: butonul "Complete Quest" apare in fereastra de quest (`Interfaces/Quests.as:543-556`) cand questul e activ si progresul e 100. `Quests.completeQuest` (`Interfaces/Quests.as:611-686`): verifica spatiu in inventar pentru recompense (altfel alerta, `611-650`), acorda recompensele (`giveQuestRewards`, `776-812`), scoate questul din `curQuests` (`splice`), il adauga in `completedQuests`, ruleaza `checkUnlockedQuests` si inchide interfata. Nu exista "abandon quest" in cod.

### 1.4. Recompense

`giveQuestRewards` (`Interfaces/Quests.as:776-812`):
- `questEXP` -> `HeroInfo.Obj.increaseEXP` si, daca pet-ul e viu, si `PetInfo.Obj.increaseEXP`;
- `questGold` -> `addMoney` + sunet de pickup;
- fiecare intrare din `questRewards` -> `Inventory.addItemToInventory(item, null, attack)` (al treilea element, un scroll, nu e folosit de nici un quest).
Verificarea de spatiu trateaza itemele stackable separat (`Interfaces/Quests.as:611-650`). Totalul tuturor questurilor: **11.635 EXP** si **8.405 gold**.

### 1.5. Sigilii (quest giver) si hartile lor

Questurile nu se dau de NPC-uri, ci de **statui Sigil** plasate pe harta (`mapSigils` in `Maps/AreaX/MapY.as`). La interactiune, `Tile.setSigil` + `Hero_2.as:655` cheama `sigilRef.initSigil(tile)`, care deschide `Quests.showInterface(null, sigilQuests, tile)` (`Sigils/*.as:28`). Lista de questuri a fiecarui sigiliu este hardcodata in clasa sigiliului. Cand toate questurile unui sigiliu sunt complete, sigiliul se "stinge" (`Interfaces/Quests.as:591-594`, `Maps`/`Map.as:360-364` -> `BaseSigilOff.png`).

### 1.6. Cum se spune povestea (Dialogue)

- `Dialogue.showDialogue(array, endFunc)` (`Interfaces/Dialogue.as:41-58`): fiecare intrare e `[numeVorbitor, text, clasaPortret]`; textul e impartit in segmente de 220 caractere (350 pentru "semne", cand numele e gol) - `32`, `128-150`; afisarea e cu efect de masina de scris, 3 caractere pe frame (`160-168`); click-ul completeaza segmentul sau trece mai departe (`98-126`).
- In timpul dialogului jocul e pus pe pauza (`Game.togglePaused`) si UI-ul aluneca in jos (`slideIn`, `190-231`; `closeDialogue`, `233-275`); portretele sunt `portraitHero`, `portraitSigil`, `portraitAestraea`, `portraitTotem` (`addPortrait`, `170-188`).
- Aceeasi clasa e folosita de semnele din harta (`Tile.isSign` -> `Dialogue.showDialogue([["",signTxt]])`, `Hero_2.as:650-654`), deci "povestea" si tutorialele sunt doar secvente de dialog plus flagurile din tabelul de la 4.

---

## 2. Lista completa a questurilor

78 de questuri: 77 in `Quest.masterQuestList` (`Quest.as:14-15`) plus `PolishThatEdge` (ofera in joc, dar lipseste din master list - vezi 6.1). Sunt grupate pe sigiliul care le ofera, in ordinea aproximativa a progresiei. "Recompensa" listeaza itemele cu numele din joc, apoi EXP/gold.

### A1-M5 - Area 1 - Map 5

Sigiliu: `Sigils/Area1Map5.as:19` (`mapSigils` in `Maps/Area1/Map5.as`). 6 questuri, total 100 EXP si 230 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 1 | `MakeItSharp` | Make it Sharp | craft | Crafteaza Shank x 1 | Small Health Potion x1, Small Berry Potion x1, 25 EXP | nivel 1 |
| 2 | `SoftensTheBlows` | Softens the Blows | craft | Crafteaza Beetle Shield x 1 | Small Mana Potion x1, 25 EXP | nivel 1 |
| 3 | `ItHasBegun` | It Has Begun... | kill | Omori 5 x Baby Blue Beetle | 25 gold | - |
| 4 | `TheBabyBlues` | The Baby Blues | kill | Omori 20 x Baby Blue Beetle | 80 gold | ItHasBegun |
| 5 | `BeatTheBully` | Beat the Bully! | kill | Omori 1 x Big Blue the Meanie | Ninja Star x5, Small Health Potion x1, 50 EXP | MakeItSharp, SoftensTheBlows |
| 6 | `TrimTheirNumbers` | Trim Their Numbers | kill | Omori 15 x Field Snake Baby | 125 gold | ItHasBegun |

### A1-M12 - Area 1 - Map 12 - Astraea's Bastion (satul)

Sigiliu: `Sigils/Area1Map12.as:20` (`mapSigils` in `Maps/Area1/Map12.as`). 8 questuri, total 305 EXP si 400 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 7 | `IronMakesUsStronger` | Iron Makes Us Stronger | craft | Crafteaza Iron Ingot x 1 | Alkahest x1, 75 EXP | nivel 1 |
| 8 | `SorcerersApprentice` | Sorcerer's Apprentice | craft | Crafteaza Apprentice Wand x 1 | 50 EXP | nivel 1 |
| 9 | `MakeItATastyPotion` | Make it a Tasty Potion | craft | Crafteaza Small Health Potion x 1 | 40 EXP | nivel 1 |
| 10 | `MakeItASmartDrink` | Make it a Smart Drink | craft | Crafteaza Small Mana Potion x 1 | 40 EXP | nivel 1 |
| 11 | `DownWithSlithering` | Down With Slithering! | kill | Omori 1 x Sister Pedro | Iron Ingot x1, Small Berry Potion x2, 100 EXP | - |
| 12 | `BlueIsMyFavoriteColor` | Blue Is My Favorite Color | kill | Omori 25 x Blue Beetle | 125 gold | - |
| 13 | `HidesGalore` | Hides Galore | kill | Omori 20 x Field Snake | 175 gold | - |
| 14 | `TearJerker` | Tear Jerker | kill | Omori 15 x Baby Eye Guy | 100 gold | - |

### A2-M5 - Area 2 - Map 5

Sigiliu: `Sigils/Area2Map5.as:17` (`mapSigils` in `Maps/Area2/Map5.as`). 5 questuri, total 350 EXP si 175 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 15 | `ReinforceThisBaby` | Reinforce This Baby | craft | Crafteaza Round Shield x 1 | 75 EXP | nivel 1 |
| 16 | `PolishThatEdge` | Polish that Edge | craft | Crafteaza Trusty Dagger x 1 | Small Health Potion x1, 75 EXP | nivel 1 |
| 17 | `TheArtofThrowingPointyThings` | The Art of Throwing Pointy Things | craft | Crafteaza Ninja Star x 10 | 100 EXP | nivel 1 |
| 18 | `PuppyLove` | Puppy Love | kill | Omori 15 x Loomi Baby | 175 gold | - |
| 19 | `ISeeYou` | I See You! | kill | Omori 1 x Peeping Tom | Leather Sleeves x1, Medium Health Potion x1, 100 EXP | DownWithSlithering |

### A3-M2 - Area 3 - Map 2

Sigiliu: `Sigils/Area3Map2.as:19` (`mapSigils` in `Maps/Area3/Map2.as`). 7 questuri, total 580 EXP si 350 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 20 | `ThoseCraftySprites` | Those Crafty Sprites | craft | Crafteaza Imp Branch x 1 | 125 EXP | nivel 1 |
| 21 | `CrimsonToss` | Crimson Toss | craft | Crafteaza Ruby Dart x 6 | 125 EXP | nivel 1 |
| 22 | `AzureThrow` | Azure Throw | craft | Crafteaza Sapphire Dart x 6 | 125 EXP | nivel 1 |
| 23 | `EmeraldSwing` | Emerald Swing | craft | Crafteaza Emerald Dart x 6 | 125 EXP | nivel 1 |
| 24 | `SomethingInMyEye` | Something In My Eye | kill | Omori 25 x Eye Guy | 200 gold | TearJerker |
| 25 | `DancesWithLoomis` | Dances With Loomi's | kill | Omori 35 x Loomi | 150 gold | PuppyLove |
| 26 | `ForgeofNymphs` | Forge of Nymphs | craft | Crafteaza Warrior's Shield x 1 (la forja unica) | 80 EXP | nivel 1 |

### A3-M9 - Area 3 - Map 9

Sigiliu: `Sigils/Area3Map9.as:20` (`mapSigils` in `Maps/Area3/Map9.as`). 8 questuri, total 900 EXP si 300 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 27 | `BrainsOverBrawn` | Brains Over Brawn | craft | Crafteaza Scholar x 1 (la forja unica) | 150 EXP | nivel 1 |
| 28 | `CrimsonStabber` | Crimson Stabber | craft | Crafteaza Assassin Dagger x 1 | 150 EXP | nivel 1 |
| 29 | `GoingOutSwinging` | Going Out Swinging | craft | Crafteaza Nail Bat x 1 | 150 EXP | nivel 1 |
| 30 | `DoubleitPlease` | Double it Please | craft | Crafteaza Medium Health Potion x 1 | 100 EXP | nivel 1 |
| 31 | `DoubletheIQ` | Double the IQ | craft | Crafteaza Medium Mana Potion x 1 | 100 EXP | nivel 1 |
| 32 | `ALittleToxic` | A Little Toxic | kill | Omori 25 x Baby Poison Bug | 150 gold | - |
| 33 | `BabyThunder` | Baby Thunder | kill | Omori 20 x Baby Thunder Viper | 150 gold | - |
| 34 | `AngerJustLeadstoMoreViolence` | Anger Just Leads to More Violence... | kill | Omori 1 x Petunia the Angry | Emerald Shard x3, Village Gate Key x1, 250 EXP | - |

### A4-M3 - Area 4 - Map 3 (desert)

Sigiliu: `Sigils/Area4Map3.as:18` (`mapSigils` in `Maps/Area4/Map3.as`). 6 questuri, total 1000 EXP si 850 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 35 | `Titanization` | Titanization | craft | Crafteaza Titan Scimitar x 1 | 300 EXP | nivel 1 |
| 36 | `RememberThoseMagi` | Remember Those Magi | craft | Crafteaza Staff of the Magi x 1 (la forja unica) | 350 EXP | nivel 1 |
| 37 | `NoMoreSandforReynard` | No More Sand for Reynard | kill | Omori 1 x Greedy Reynard | Ruby Shard x2, Medium Berry Potion x2, 350 EXP | - |
| 38 | `PoisonControl` | Poison Control | kill | Omori 25 x Poison Bug | 300 gold | - |
| 39 | `BringDowntheLightning` | Bring Down the Lightning | kill | Omori 30 x Thunder Snake | 300 gold | - |
| 40 | `NoBabyGila` | No Baby Gila | kill | Omori 25 x Gila Monster Baby | 250 gold | - |

### A4-M10 - Area 4 - Map 10

Sigiliu: `Sigils/Area4Map10.as:16` (`mapSigils` in `Maps/Area4/Map10.as`). 4 questuri, total 800 EXP si 0 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 41 | `OneforAllAllforOne` | One for All, All for One | craft | Crafteaza Dartanian x 1 | 300 EXP | nivel 1 |
| 42 | `IwouldlikethatSuperSized` | I would like that Super Sized | craft | Crafteaza Large Health Potion x 1 | 150 EXP | nivel 1 |
| 43 | `BrainNitro` | Brain Nitro | craft | Crafteaza Large Mana Potion x 1 | 150 EXP | nivel 1 |
| 44 | `InaLandCalledHonalee` | In a Land Called Honalee | kill | Omori 1 x Puff No More | Sapphire Shard x3, Small Mana Potion x5, 200 EXP | - |

### A4-M13 - Area 4 - Map 13

Sigiliu: `Sigils/Area4Map13.as:17` (`mapSigils` in `Maps/Area4/Map13.as`). 5 questuri, total 1050 EXP si 550 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 45 | `SharpObjectsandVoodoo` | Sharp Objects and Voodoo | craft | Crafteaza Cursed Kris x 1 (la forja unica) | 400 EXP | nivel 1 |
| 46 | `Widowfication` | Widowfication | craft | Crafteaza Widow's Claw x 1 | 350 EXP | nivel 1 |
| 47 | `BewaretheThunder` | Beware the Thunder | kill | Omori 1 x Mother Sobo | Iron Ingot x3, Medium Mana Potion x3, 300 EXP | - |
| 48 | `PlentyofPixieDust` | Plenty of Pixie Dust | kill | Omori 25 x Skull Pixie | 250 gold | - |
| 49 | `LookAtMe` | Look At Me | kill | Omori 25 x Baby Witness | 300 gold | - |

### A5-M12 - Area 5 - Map 12 (mlastina)

Sigiliu: `Sigils/Area5Map12.as:18` (`mapSigils` in `Maps/Area5/Map12.as`). 6 questuri, total 1000 EXP si 1050 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 50 | `JustifiedVindication` | Justified Vindication | craft | Crafteaza Vindicator x 1 | 325 EXP | nivel 1 |
| 51 | `LeaveNoWitnesses` | Leave No Witnesses... | kill | Omori 30 x Witness | 350 gold | - |
| 52 | `GilaKillah` | Gila Killah | kill | Omori 40 x Gila Monster | 400 gold | - |
| 53 | `ThrowingMoneyHurts` | Throwing Money Hurts | craft | Crafteaza Gold Ninja Star x 10 | 300 EXP | nivel 1 |
| 54 | `ThatsCold` | That's Cold | kill | Omori 30 x Baby Glacier Anaconda | 300 gold | - |
| 55 | `HappySwampWallowing` | Happy Swamp Wallowing | kill | Omori 1 x Mr. Tank | Sapphire x2, Central Gate Key x1, 375 EXP | - |

### A6-M2 - Area 6 - Map 2 (zapada)

Sigiliu: `Sigils/Area6Map2.as:18` (`mapSigils` in `Maps/Area6/Map2.as`). 6 questuri, total 1050 EXP si 1250 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 56 | `NeedsMoreIron` | Needs More Iron | craft | Crafteaza Blast Shield x 1 | 250 EXP | nivel 1 |
| 57 | `HolySmite` | Holy Smite | craft | Crafteaza Paladin Mace x 1 (la forja unica) | 400 EXP | nivel 1 |
| 58 | `YoureAsColdAsIce` | You're As Cold As Ice | kill | Omori 50 x Glacier Anaconda | 450 gold | ThatsCold |
| 59 | `EvilPuppyCull` | Evil Puppy Cull | kill | Omori 25 x Hell Hound Baby | 350 gold | - |
| 60 | `AColdDayinHell` | A Cold Day in Hell | kill | Omori 40 x Hell Hound | 450 gold | EvilPuppyCull |
| 61 | `ShesAsColdAsIce` | She's As Cold As Ice | kill | Omori 1 x Grandma Simbi | Emerald x2, West Gate Key x1, 400 EXP | - |

### A6-M9 - Area 6 - Map 9

Sigiliu: `Sigils/Area6Map9.as:14` (`mapSigils` in `Maps/Area6/Map9.as`). 2 questuri, total 400 EXP si 500 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 62 | `SayNoToNecromancy` | Say No To Necromancy | kill | Omori 40 x Revanent | 500 gold | - |
| 63 | `SlushPuppyLove` | Slush Puppy Love (And Hate) | kill | Omori 1 x Garm | Ruby x2, Large Mana Potion x1, 400 EXP | ShesAsColdAsIce |

### A7-M1 - Area 7 - Map 1 (lava)

Sigiliu: `Sigils/Area7Map1.as:17` (`mapSigils` in `Maps/Area7/Map1.as`). 5 questuri, total 1000 EXP si 1200 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 64 | `GoodMorningCitizens` | Good Morning Citizens | craft | Crafteaza Morning Star x 1 (la forja unica) | 600 EXP | nivel 1 |
| 65 | `CollectingSparks` | Collecting Sparks | kill | Omori 25 x Fire Starter Baby | 400 gold | - |
| 66 | `SpicyEntrees` | Spicy Entrees | kill | Omori 25 x Baby Lava Scarab | 400 gold | - |
| 67 | `Voyeurism101` | Voyeurism 101 | kill | Omori 40 x Baby Argus Eye | 400 gold | - |
| 68 | `AnEyeforanEye` | An Eye for an Eye | kill | Omori 1 x Eagle Eye | Iron Globe x1, Large Health Potion x3, 400 EXP | ShesAsColdAsIce |

### A7-M9 - Area 7 - Map 9

Sigiliu: `Sigils/Area7Map9.as:19` (`mapSigils` in `Maps/Area7/Map9.as`). 7 questuri, total 2500 EXP si 950 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 69 | `IveSeenThings` | I've Seen Things | kill | Omori 40 x Argus Eye | 500 gold | Voyeurism101 |
| 70 | `FlameWar` | Flame War | kill | Omori 30 x Lava Scarab | 450 gold | SpicyEntrees |
| 71 | `Ultimatum` | Ultimatum | craft | Crafteaza Razor Sword x 1 | 600 EXP | nivel 1 |
| 72 | `InBeetleGodweTrust` | In (Beetle) God We Trust | craft | Crafteaza Beetle God Shield x 1 (la forja unica) | 500 EXP | nivel 1 |
| 73 | `PinnacleVoodoo` | Pinnacle Voodoo | craft | Crafteaza Deadwood x 1 (la forja unica) | 400 EXP | nivel 1 |
| 74 | `SixLeggedShowdown` | Six Legged Showdown | kill | Omori 1 x Vicious McGrub | Emerald Globe x1, East Gate Key x1, 500 EXP | - |
| 75 | `VolatileFury` | Volatile Fury | kill | Omori 1 x Fafnir | Gold Ore x3, Large Mana Potion x1, Large Health Potion x2, 500 EXP | SixLeggedShowdown |

### A8-M2 - Area 8 - Map 2 (temple, final)

Sigiliu: `Sigils/Area8Map2.as:14` (`mapSigils` in `Maps/Area8/Map2.as`). 2 questuri, total 600 EXP si 600 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 76 | `HotRetribution` | Hot Retribution | kill | Omori 40 x Fire Starter | 600 gold | CollectingSparks |
| 77 | `BewareofthatBlindSpot` | Beware of that Blind Spot | kill | Omori 1 x Cyclops | Emerald Globe x1, Large Health Potion x2, Large Berry Potion x2, 600 EXP | - |

### A8-M8 - Area 8 - Map 8

Sigiliu: `Sigils/Area8Map8.as:13` (`mapSigils` in `Maps/Area8/Map8.as`). 1 quest, total 0 EXP si 0 gold.

| # | Clasa | Nume | Tip | Obiectiv | Recompensa | Prerechizite |
|---|---|---|---|---|---|---|
| 78 | `Homestretch` | Homestretch! | kill | Omori 1 x Vulcan | - | BewareofthatBlindSpot |


---

## 3. Progresia pe zone (Area1..Area8)

### 3.1. Povestea si dialogurile-cheie

Nu exista naratiune separata: toata povestea e spusa prin `Dialogue.showDialogue` si prin semnele din lume. Firele principale, cu replicile exacte:

- **Trezirea**: eroul apare pe plaja fara memorie, merge automat si vorbeste singur: "How long have I been walking like this?!", "Actually, where the heck am I?", "NOTHING! My head's empty!" (`MapEvents/GameIntro.as:185-195`).
- **"Examul"**: primul Sigiliu il trateaza ca pe un candidat intarziat: "Welcome, friend!", "To the Isle of the Titans! Redemption awaits!", "You are 692,841 cycles late", "Gaea is accepting of all warrior flaws", apoi ii cere sa treaca proba de Craftsmanship (`Sigils/Area1Map5.as:57-62`).
- **Bastion**: "Our Lady welcomes every soul to the town of Bastion. All facilities are automated for your convenience... the rest of the candidates", "fighting others within Bastion is strictly prohibited" (`MapEvents/Area1Map12.as:29-33`).
- **Rest stop-uri**: "state of the art rest stops provided for all candidates" si teleportul cu pana (`MapEvents/Area2Map5.as:29-33`).
- **Area 3**: "Initial performance evaluation: Adequate... From this point on we're upping the stakes", plus introducerea statuilor Idol care dau talismane pentru armuri (`MapEvents/Area3Map9.as:29-33`).
- **Portile titanilor**: la Gate of Crius, Sigiliul explica: "The titans have not yet returned", "Our Lady implemented the last one of us 1,325,245.7 cycles ago", iar monstrurile "have taken a liking to the Gates" (`Gates/Area1Map5.as:22-24`).
- **Finalul**: Aestraea, "Our Lady", recunoaste ca ea a pus Sigiliile: "I left those Sigils to give you a nudge. Had to make sure I was letting good warrior stock through the gates", apoi se grabeste: "We still need to catch up with the Titans before we're left behind" si "see you in a few more cycles" (`MapEvents/EndGame.as:188-203`).

Interpretare (dedusa din replici, nu explicata explicit): eroul e un "candidate" prins intr-un ciclu de probe; Sigiliile sunt constructe ale Aestraei care filtreaza candidatii; fiecare poarta titanica poarta numele unui titan (Crius, Oceanus, Hyperion, Iapetus, Coeus, Cronus, Gaea) si se deschide doar cu sangele pazitorului ei, iar scopul final e sa o ajunga din urma pe Aestraea si "titanii" plecati. Questurile `highlightedQuest` sunt exact cele care imping povestea (primul sigiliu, bossii de zona, forjele legendare, Homestretch).

### 3.2. Topologia lumii

Harta e o lume continua impartita in 8 arii x 8-19 harti; trecerile sunt `mapLinkArr` (per harta), iar portile sunt `mapGates` + clasele din `Gates/`. Lantul principal (verificat din `mapLinkArr`):

```
START (TitleScreen.beginGame -> Maps.Area1.Map1)
  A1-M1 -> M2 -> M3 -> M4 -> M5 (primul Sigil) -> M6 -> M7 -> M8 (Big Blue)
  A1-M8 -> A1-M9 "Gate of Crius" [BloodOfCrius] -> A1-M10 -> A1-M11 "Oceanus Gate" [BloodOfOceanus]
  A1-M11 -> A1-M12 "Astraea's Bastion" (hub: A2-M1, A3-M12, teleport)
  A2-M1 .. M8 -> A3-M1 .. M9 -> A3-M10 "Hyperion's Gate" [BloodOfHyperion] -> A6-M1
  A1-M11 -> A4-M1 .. M9 "Gate of Iapetus" [BloodOfIapetus] -> A5-M1 .. M14
  A5-M14 (Mr. Tank) -> BloodOfHyperion -> A3-M10 -> A6-M1 .. M15 (Garm) -> A6-M16 "Coeus' Gate" [BloodOfCoeus] -> A7-M1
  A7-M1 .. M10 (McGrub) -> A7-M13 "Gate of Cronus" [BloodOfCronus] -> A8-M1 (Fafnir) ... A8-M11 "Gaea's Gate" (Vulcan) -> A8-M12 -> ENDGAME
```

Ramuri si scurtaturi (usile cu cheie, toate optionale pentru povestea principala):
`A1-M12 <-> A3-M12` (Village Gate, `VillageGateKey`), `A5-M14 <-> A3-M12` (Central Gate, `CentralGateKey`), `A3-M2 <-> A6-M14` (West Gate, `WestGateKey`), `A4-M10 <-> A7-M12` (East Gate, `EastGateKey`).
Rest stop-urile ofera teleport intre harti deja descoperite (`Interfaces/Teleport.as`, `HeroInfo.teleportAreas`).

Teme vizuale (dupa tile-urile dominante din `Maps/AreaX/*.as`): A1 plaja/insula + ruine + Bastion; A2 pajiste/ruine; A3 pajiste/ruine cu forje; A4 desert (sand dominant); A5 mlastina (moss/marsh); A6 zapada/ghieta (snow/ice); A7 zona vulcanica (soot/lava); A8 temple + lava, final.

### 3.3. Bossi

Bossii sunt clase din `Enemies/*_Mom.as` cu `isBoss = true`, `bossQuest` (questul care trebuie sa fie **activ** ca sa apara) si optional `gateObj`/`openGate` (poarta pe care o deschid la moarte). Regula de spawn: `Map.addEnemies` (`Map.as:815-873`) sare boss-ul daca a fost deja ucis sau daca `bossQuest` nu e in `curQuests`; la moarte, `Enemy.as:1438-1452` il adauga in `bossesKilled` si deschide `gateObj`. Bossii nu respawneaza (`Enemy.as:1456`).

| Boss (clasa) | Nume in joc | Lvl | Harta | Quest | Drop garantat | Deschide |
|---|---|---|---|---|---|---|
| `BlueBeetle_Mom` | Big Blue the Meanie | 7 | A1-M8 | Beat the Bully! | BloodOfCrius | - |
| `FieldSnake_Mom` | Sister Pedro | 10 | A2-M6 | Down With Slithering! | SapphireShard | Gate Area2Map6 |
| `EyeGuy_Mom` | Peeping Tom | 12 | A3-M3 | I See You! | CastawayFeather | Gate Area3Map3 |
| `PoisonBeetle_Mom` | Petunia the Angry | 14 | A3-M11 | Anger Just Leads... | BloodOfOceanus | - |
| `Loomi_Mom` | Greedy Reynard | 16 | A4-M8 | No More Sand for Reynard | EmeraldGlobe | - |
| `Revanent_Mom` | Puff No More | 18 | A4-M18 | In a Land Called Honalee | BloodOfIapetus | Gate Area4Map18 |
| `ThunderSnake_Mom` | Mother Sobo | 22 | A5-M1 | Beware the Thunder | IronIngot | Gate Area5Map1_a/b |
| `GilaMonster_Mom` | Mr. Tank | 26 | A5-M14 | Happy Swamp Wallowing | BloodOfHyperion | - |
| `GlacierSnake_Mom` | Grandma Simbi | 30 | A6-M5 | She's As Cold As Ice | RubyGlobe | - |
| `HellHound_Mom` | Garm | 34 | A6-M15 | Slush Puppy Love | BloodOfCoeus | - |
| `Witness_Mom` | Eagle Eye | 36 | A7-M6 | An Eye for an Eye | EmeraldGlobe | Gate Area7Map6 |
| `LavaBeetle_Mom` | Vicious McGrub | 40 | A7-M10 | Six Legged Showdown | BloodOfCronus | Gate Area7Map10 |
| `DracoLiche_Mom` | Fafnir | 42 | A8-M1 | Volatile Fury | IronGlobe | Gate Area8Map1 |
| `ArgusEye_Mom` | Cyclops | 45 | A8-M5 | Beware of that Blind Spot | IronGlobe | Gate Area8Map5 |
| `FireStarter_Mom` | Vulcan | 50 | A8-M11 | Homestretch! | BloodOfGaea | - |

Sursa numelor/loot-ului: blocul de campuri din fiecare `Enemies/<Boss>.as` (ex. `Enemies/BlueBeetle_Mom.as:36-68`, `Enemies/ArgusEye_Mom.as:68-74`). Bossii de quest "normali" (Sister Pedro, Peeping Tom, Greedy Reynard, Grandma Simbi, Eagle Eye, Fafnir, Cyclops) dau globuri/materiale; singurii care dau **sange de titan** sunt cei 7 marcati mai sus.

### 3.4. Conditii de deblocare

Trei mecanisme distincte:

1. **Porti cu cheie** (`Gates.*` cu `keyItem`): la interactiune, `Hero_2.as:666-681` verifica `Inventory.checkInventoryForItem(keyItem)`; daca lipseste, `TxtBox` arata "<nume cheie> required.". Daca exista, `Effects/GateOpen.as:18-75` face shake + fade, cheama `Map.unlockGate` (`Map.as:971-996`) care deschide toate tile-urile cu `gateRef == poarta`, adauga poarta in `HeroInfo.gatesUnlocked` si **consuma cheia** din inventar.
   Chei: `GateKey` (Gates/Area1Map5.as:13, data de sigiliul din A1-M5 dupa Beat the Bully), `VillageGateKey` (recompensa Anger Just Leads..., A3-M12), `CentralGateKey` (Happy Swamp Wallowing, A5-M14), `WestGateKey` (She's As Cold As Ice, A6-M14), `EastGateKey` (Six Legged Showdown, A7-M12).
2. **Porti de titan** (`Gates.Crius/Oceanus/Hyperion/Iapetus/Coeus/Cronus/Gaea`, `keyItem = BloodOf<Titan>`): acelasi cod de poarta cu cheie, dar "cheia" e sangele titanului. Sangele nu se da direct: dupa ce boss-ul aferent e ucis, `Map.checkForBossBlood` (`Map.as:658-687`) pune itemul pe un tile fix din harta boss-ului (ex. `BloodOfCrius` la A1-M8 [18,9], `Map.as:558-560`; `BloodOfOceanus` la A3-M11 [10,20], `567`; `BloodOfCronus` la A7-M10 [14,19], `574`; `BloodOfIapetus` la A4-M18 [17,19], `581`; `BloodOfGaea` la A8-M11 [7,26], `588`; `BloodOfCoeus` la A6-M15 [14,17], `595`; `BloodOfHyperion` la A5-M14 [15,12], `602`). Ridicarea itemului seteaza flagul `hasBloodOfX` (`Hero_2.as:973-975`), iar flagul blocheaza re-spawn-ul loot-ului. Cheia e consumata la deschidere.
3. **Questuri si bossi**: un boss apare doar daca questul lui e acceptat (`Map.as:834-862`), deci un quest refuzat = boss inexistent; iar questurile de story sunt deblocate de prerechizite (1.2). Portile care nu sunt cu cheie se deschid la moartea boss-ului (`gateObj`), ex. `Area8Map1` dupa Fafnir, `Area8Map5` dupa Cyclops.

### 3.5. Finalul jocului (endGame)

- Harta `Maps.Area8.Map12` este o harta goala de apa, fara nume afisat (`Maps/Area8/Map12.as:9-15`), folosita doar ca "iesire". In `Maps/Area8/Map11` (Gaea's Gate) tile-urile [11..13, 0] fac link la `Maps.Area8.Map12`.
- `Movement` intercepteaza link-ul: daca `linkTile == Maps.Area8.Map12`, nu incarca harta, ci cheama `EndGame.init()` (`Movement.as:439-442`, import la `Movement.as:7`). Deci finalul se declanseaza cand pasesti pe iesirea din Gaea's Gate, dupa ce Vulcan a fost ucis si poarta Gaea a fost deschisa cu `BloodOfGaea`.
- `MapEvents/EndGame.as:25-46`: fade, muzica scade, jocul se pune pe pauza; `fadeInComplete` (48-59) ruleaza `speech1` doar daca `HeroInfo.endGameSpeech` e false (altfel `speech2`, varianta scurta pentru reveniri).
- `speech1` (`EndGame.as:188-193`): dialogul cu **Aestraea** - "You're somewhere you're not supposed to be", ea a pus Sigiliile ca filtru, "We still need to catch up with the Titans before we're left behind", apoi intreaba daca jucatorul vrea sa mearga mai departe.
- `showButtons` (61-111): doua butoane, **Return** (revii in lume, poti continua farming) si **Depart** (`speech3`, 199-203), care duce la `showFinalScreen` (118-146): fundal de titlu, text `endGameTxt` ("multumiri"/credite) si logo Likwid clicabil; muzica de titlu. Nu exista stergere de save sau reset; `endGameSpeech` devine true si ramane asa in save.
- Nu exista "ending" alternativ: `hasBloodOfX` si `bossesKilled` nu sunt verificate in EndGame.

---

## 4. Tutoriale si flag-uri de intro

Toate flagurile sunt statice in `HeroInfo.as:117-173`. In productie sunt puse pe `false` la inceput de joc de `TitleScreen.resetHeroStats` (`TitleScreen.as:294-365`, flagurile la `334-364`); valorile `true` din `HeroInfo.as` sunt reziduri de debug (vezi 6.4). Fiecare flag e salvat in `Game.saveProgress` (`Game.as:192-215`) si restaurat in `Interfaces/Load.loadTutorialData` (`Load.as:578-727`).

| Flag | Declansator | Ce face |
|---|---|---|
| `IntroMap1` | prima intrare pe `Maps.Area1.Map1` (`Map.as:518-520`) | `GameIntro.init()`: fade alb, mers automat, monolog, apoi `TutorialMovement` (`MapEvents/GameIntro.as:26-53, 129-134`) |
| `IntroMap2` | intrare pe A1-M2 (`Map.as:522-526`) | `Area1Map2.init()`: mers automat + taiere cu arma, apoi `TutorialInteraction` (`MapEvents/Area1Map2.as:114-119`) |
| `IntroMap2Stick` | intrare pe A1-M2 (`Map.as:528-530`) | pune `Stick` pe tile-ul [19,11]; la ridicare -> `TutorialInventory` (`Hero_2.as:959-962`) |
| `IntroMap2Equip` | echipezi `Stick` (`Interfaces/InventorySlot.as:521-524`) | `TutorialWeapons` |
| `IntroMap3` | intrare pe A1-M3 (`Map.as:533-535`) | dialog "Those beetles look harmless..." (`MapEvents/Area1Map3.as:65-68`) |
| `IntroMap4` | intrare pe A1-M4 (`Map.as:537-539`) | evenimentul in care pet-ul PinkLoomi e batut de 2 `BlueBeetle_Baby`; la sfarsit `TutorialNamePet` (`MapEvents/Area1Map4.as:31-70, 158-162`) |
| `IntroMap5` | intrare pe A1-M5 (`Map.as:541-545`) + primul discurs al Sigiliului (`Sigils/Area1Map5.as:26-33`) | mers automat pana la statuie, apoi dialogul de bun venit |
| `IntroMap5SigilSpeech` | `Sigils/Area1Map5.as:39-43` | discursul lung al Sigiliului ("692,841 cycles late", "exam: Craftsmanship") |
| `IntroMap5SigilQuests` | completarea **ambelor** `MakeItSharp` si `SoftensTheBlows` (`Interfaces/Quests.as:658-675`) | `Area1Map5.speech2()` - "Accept the highlighted quest" + lista de questuri |
| `IntroMap5SigilBossQuest` | acceptarea `BeatTheBully` fara flag (`Interfaces/Quests.as:596-600`) | `Area1Map5.giveKey()` -> primesti `GateKey` pentru poarta de sub sigiliu |
| `IntroMap5FirstOre` | intrare pe A1-M5 (`Map.as:547-549`) / primul `Iron Ore` ridicat (`Hero_2.as:969-971`) | pune un minereu de iron langa sigiliu ca sa inveti spartul resurselor |
| `IntroMeanie` | intrare pe A1-M8 (`Map.as:552-556`) | dialog inainte de Big Blue the Meanie (`MapEvents/Area1Map8.as:22` pune flagul pe true la init; `MapEvents/Area1Map8.as:63-66` cheama din greseala `Area1Map3.endEvent` - vezi 6.5) |
| `IntroTown` | intrare pe A1-M12 (`Map.as:605-607`) | prezentarea orasului Bastion si a Sigiliilor (`MapEvents/Area1Map12.as:29-33`); porneste si muzica de oras |
| `IntroArea2Map5` | intrare pe A2-M5 (`Map.as:609-611`) | dialogul despre rest stop-uri si teleport (`MapEvents/Area2Map5.as:29-33`) |
| `IntroTalisman` | intrare pe A3-M9 (`Map.as:613-615`) | dialogul despre statuile Idol si talismane (`MapEvents/Area3Map9.as:29-33`) |
| `IntroStable` | deschizi Stall-ul (`Interfaces/Stable.as:44-49`) | explica ouale si incubatia |
| `IntroPetRes` | deschizi Pet Revive (`Interfaces/PetRevive.as:43-48`) | explica resurrectia pe bani |
| `IntroTeleport` | folosesti teleportul (`Interfaces/Teleport.as:32-37`) | explica teleportul pe world map |
| `tutEgg` | primul "Monster Egg" ridicat (`Hero_2.as:964-967`) | `TutorialEggs` |
| `tutLevelUp` | primul level up (`Character.as:969-973`) | `TutorialLevelUp` |
| `tutPetDeath` | moartea pet-ului (`Pet.as:780-783`) | `TutorialPetDeath` |
| `endGameSpeech` | finalul jocului (`MapEvents/EndGame.as:48-59`) | discursul lung Aestraea o singura data |

Tutorialele sunt interfete separate in `Interfaces/`: `TutorialMovement`, `TutorialInteraction`, `TutorialInventory`, `TutorialWeapons`, `TutorialCrafting` (pornit la acceptarea primelor 2 questuri de craft, `Interfaces/Quests.as:603-606`), `TutorialEggs`, `TutorialLevelUp`, `TutorialNamePet`, `TutorialPetDeath`, `TutorialPets`. Textele lor sunt in simbolurile din FLA (`tutorialMoving`, `tutorialCrafting`, ...), nu in `.as`.

---

## 5. Salvare si incarcare (curQuests, completedQuests)

### 5.1. Ce se salveaza

Sloturi: `SharedObject` "c2Save1".."c2Save4" + "c2SaveAuto" (`Game.as:66-84`); autosave la fiecare schimbare de harta (`Map.as:506-509` -> `Game.autoSave`, `Game.as:40-50`).

Questurile:
`curQuests` = `clone2DArray` -> `convertClasses2D` (clasele -> nume calificate) -> `[date, encryptValue(String(date))]` (`Game.as:134-136`); `completedQuests` analog cu `cloneNDArray`/`convertClassesND` (`Game.as:137-139`).
Structura fiecarui quest activ: `[numeClasaQuest, [progres...], gataDePredare]` - progresul e array de numere pentru kill quest si `[null]` pentru craft.
Tot in `heroInfo` se salveaza flagurile de intro/tutorial (`Game.as:192-215`), `bossesKilled`, `gatesUnlocked`, `itemsCrafted`, `statuesUnlocked`, `teleportAreas`, `mapItems`, `hasBloodOfX`, plus harta/pozitia/timpul (`mapObj`, `heroX`, `heroY`, `curTime`).

Criptare: fiecare valoare are pereche `[valoare, SHA1(String(valoare) + "LikwidSaltShabadoo")]` (`Game.as:416-420`).

### 5.2. Ce verifica Load

`Interfaces/Load.loadGame` (`Load.as:96-182`) cheama, in ordine: stats, pet, inventar, echipament, quick slots, skilluri, **`loadQuestInfo()`** (`Load.as:109`), teleporturi, statui, oua, bossi, crafturi, porti, **`loadTutorialData()`** (`Load.as:116`), map items, apoi `compareEncrypted` pentru harta/pozitie/timp.

- `loadQuestInfo` (`Load.as:446-488`): `compareEncrypted` pe `curQuests` si `completedQuests`; reconstruieste `HeroInfo.curQuests` cu `getDefinitionByName(numeClasa)` (deci clasa trebuie sa existe in SWF, altfel `getDefinitionByName` arunca), pastreaza array-ul de progres element cu element si flagul de predare; `completedQuests` devine array de clase.
- `loadTutorialData` (`Load.as:578-727`): fiecare flag de intro/tutorial e verificat cu `compareEncrypted` si restaurat; `IntroTalisman` si `hasBloodOfX` au garda pentru save-uri vechi (null -> `false`, ex. `Load.as:614-621`, `660-...`); la final verifica si `endGameSpeech`.
- Daca orice `compareEncrypted` nu se potriveste, `Game.compareEncrypted` (`Game.as:422-431`) seteaza `Load.badLoad = true`; `loadGame` afiseaza alerta "ERROR: This saved game file has been edited by an un-authorized source. Nice try :)" si **nu incarca** (`Load.as:140-143`).
- Load nu valideaza semantic questurile (nu verifica daca bossul questului e deja ucis, daca prerechizitele sunt indeplinite etc.); singura validare e criptografica. `HeroInfo.completedQuests` poate contine orice clasa salvata, iar `checkQuestAvailable` se bazeaza exclusiv pe ea.

---

## 6. Observatii, inconsecvente, cod mort

1. **`PolishThatEdge` lipseste din master list**: clasa exista (`Quests/PolishThatEdge.as`), e oferita de sigiliul din A2-M5 (`Sigils/Area2Map5.as:17`), dar nu apare in `Quest.masterQuestList` (`Quest.as:14-15`). Efect: nu primeste niciodata notificarea "Quest Unlocked" din `checkUnlockedQuests` (`Interfaces/Quests.as:723-774`) si nu e inclusa in notificarile pe nivel; in rest functioneaza normal (acceptare, progres, recompensa, salvare).
2. **Questurile de iteme (type 1) sunt cod mort**: `itemQuestProgress`/`checkItemQuest` (`Quest.as:107-167`) si textele "Return N X" (`Interfaces/Quests.as:404-428`) exista, dar nici un quest nu are `questType = 1`.
3. **Recompense cu scroll**: `questRewards[i][2]` (clasa de attack) e tratat in `Interfaces/Quests.as:484-543` si `776-812` (`X x <atkName> Scroll`), dar nici un quest nu il foloseste.
4. **Valori de debug in `HeroInfo`**: `lvl = 5` (`HeroInfo.as:43`), `gold = 22220` (`HeroInfo.as:65`), inventar de test (`HeroInfo.as:69-73`), `curQuests` cu 10 intrari malformate (MakeItSharp + SoftensTheBlows x9, cu progres `[1]` in loc de `[null]` pentru craft, `HeroInfo.as:101`), `completedQuests = [BewareofthatBlindSpot]` (`103`), aproape toate flagurile de intro `true` (singurul `false` este `IntroTalisman`, `171`). Sunt neutralizate de `TitleScreen.resetHeroStats` (`TitleScreen.as:294-365`) la joc nou, deci nu ajung in productie, dar arata cum se testa jocul.
5. **Bug de apel in `Area1Map8.speech1`**: dialogul de la intrarea pe A1-M8 cheama `Area1Map3.endEvent` (`MapEvents/Area1Map8.as:63-66`) in loc de propriul `endEvent`; functional echivalent (ambele seteaza `GameIntro.introWalk = false`), dar e clar o copiere.
6. **Jurnalul de questuri (`ActiveQuests`) are doua probleme**: `getQuestRewards` foloseste `curQuest.questRewards.length > 1` (`Interfaces/ActiveQuests.as:303`), deci questurile cu o singura recompensa nu afiseaza textul recompensei in jurnal; `addAcceptButton` (`Interfaces/ActiveQuests.as:355-367`) e definit dar niciodata apelat (butonul nu are listener), deci acceptarea se face doar din fereastra Sigiliului.
7. **Fara bariera de nivel**: toate `preReqLvl` sunt 1 sau nedefinite; `Character.checkQuestsUnlocked` (`Character.as:980-991`) compara `preReqLvl == this.lvl`, conditie care nu se declanseaza practic niciodata.
8. **Bossii depind de questul activ**: daca jucatorul nu accepta questul, boss-ul nu exista pe harta (`Map.as:834-862`); cum questurile nu pot fi abandonate, singurul caz problematic e un save facut inainte de acceptare.
9. **Progresul kill se numara pe clasa exacta de inamic**, nu pe instanta sau specie: "Hides Galore" cere clasa `FieldSnake`, nu `FieldSnake_Baby`, iar `checkKill` e apelat pentru orice inamic ucis, inclusiv de pet (`Enemy.as:1420`).
10. **Forjele unice**: cele 8 questuri `questCraftForge` corespund celor 8 forje din harti (`mapForges`): Forge of the Nymphs A3-M5 (OldKnightsMemento + Round -> Warrior), Mnemosyne's Forge A3-M12 (SorcerersSapphire + Regal -> Scholar), Phoebe's Forge A4-M4 (SealOfMagi + WizardRod -> Magi), Theia's Forge A5-M10 (GorgonsBlood + Rusted -> CursedKris), Forge of Tethys A6-M8 (AngelsTear + PeaceBaton -> PaladinMace), Rhea's Forge A7-M3 (Vindicator + PaladinMace -> MorningStar), Forge of Themis A8-M3 (NecromancerHeart + ImpBranch -> Deadwood), Forgotten Forge A8-M10 (BeetleGodEssence + Blast -> BeetleGod). Questul se marcheaza dupa craft, dar pentru `questCraftForge` se accepta si simpla detinere a itemului in inventar (`Quest.as:170-186`).
11. **Timp**: ceasul din `Time.as` avanseaza 0.25h la fiecare 30s (`Time.as:17-19, 78-96`), deci o zi de joc = ~48 min reale; noaptea schimba overlay-ul si spotlights (`Night.checkNightTime`). Timpul e salvat (`Game.as:190`) si restaurat (`Load.as:151`).
