# Castaway 2 v1.26 - sistemul de harti si lume

Analiza codului ActionScript 3 decompilat din `/Users/cdr/Documents/castaway2/rev/src/scripts` (2540 fisiere .as).
Toate referintele de forma `Fisier.as:linie` sunt relative la acel director.

Date de baza verificate in cod:
- `Main.as:13` - `[SWF(width="720", height="528", frameRate="30")]`; `Main.as:31` - `versionNum = "1.26"`.
- `Map.as:136-138` - `tileWidth = 48`, `tileHeight = 48`.
- `Map.as:140-142` - `visx = 17`, `visy = 17` (fereastra de tile-uri desenata).
- 106 harti declarate ca clase statice in `Maps/Area1..Area8/MapN.as`, 114982 tile-uri de baza in total, 1044 spawn-uri de inamici (15 bossi), 71 tile-uri de poarta, 32 de tile-uri de servicii (magazin/teleport/inn), 8 forje, 16 statui, 15 sigilii, 8 iteme unice de harta.

---

## 1. Structura unui Map

### 1.1. O harta = o clasa statica, nu o instanta

`Maps/AreaX/MapN.as` este o clasa simpla (`public class Map1`) care nu extinde nimic si nu se instantiaza
(`Maps/Area1/Map1.as:3-4`). Toate datele sunt `public static var`, iar "referinta la harta" folosita in tot
jocul este chiar obiectul-clasa (`Class`), nu o instanta: `Map.mapRef = param1` (`Map.as:226`), comparatii de
tipul `mapRef == Maps.Area1.Map12` (`Map.as:518`, `Map.as:605`), iar pentru link-uri se foloseste
`getDefinitionByName("Maps.Area1.Map2")` (`Map.as:453`).

Campuri obligatorii pe fiecare harta (exemplu complet: `Maps/Area1/Map1.as`):

| Camp | Semnificatie | Indexare | Exemplu |
|---|---|---|---|
| `mapBaseArr` | strat 0: teren, nume de clasa grafica + `.png` | `[y][x]` (rand, coloana) | `Maps/Area1/Map1.as:16` |
| `mapPropArr` | strat 1: obiecte/props | `[y][x]` | `Maps/Area1/Map1.as:41` |
| `mapBreakableArr` | prop-uri distructibile (tufisuri) care inlocuiesc `mapPropArr` | `[y][x]` | `Maps/Area1/Map1.as:51` |
| `mapWalkableArr` | matrice de bool pentru mers | `[y][x]` | `Maps/Area1/Map1.as:60` |
| `mapCharArr` | spawn-ul implicit al eroului | `[x, y]` | `Maps/Area1/Map1.as:70` |
| `mapLinkArr` | usi catre alte harti | vezi 7.1 | `Maps/Area1/Map1.as:72` |
| `mapEnemyArr` | spawn-uri inamici | `[Clasa, x, y]` | `Maps/Area1/Map3.as:71` |
| `mapMaterials` | minerale spawnabile | `[[Clasa, prag%], ...]` | `Maps/Area1/Map1.as:76` |
| `mapName`, `areaNum`, `mapNum` | metadata | - | `Maps/Area1/Map1.as:10-14` |
| `announceMapName` | afiseaza bannerul cu numele hartii | - | `Maps/Area1/Map12.as:15` |
| `worldMapCoordinates` | pozitia (px) pe harta lumii | `[x, y]` | `Maps/Area1/Map1.as:8` |

Campuri optionale, folosite doar de unele harti (numar de harti care le definesc):
`mapGates` (20), `mapStatues` (16), `mapSlipperyTiles` (16), `mapSigils` (15), `mapStores` (14),
`mapForges` (8), `mapItems` (8), `mapPetArr` (1). `mapSigns` este suportat in cod
(`Map.as:339-351`, `Tile.setSign` la `Tile.as:450-454`) dar **nici o harta nu il foloseste**.

Atentie la ordinea diferita a perechilor:
- matricele de tile-uri sunt `[y][x]` (`Map.as:242-266`);
- listele de obiecte de pe harta sunt `[x, y, ...]` (`Map.as:300` pentru stores, `Map.as:405` pentru gates,
  `Map.as:494` pentru items, `Map.as:451-452` pentru tile-urile de link);
- `mapCharArr` este `[x, y]` (`Map.as:235-236`, `Map.as:466`);
- `mapEnemyArr` este `[Clasa, x, y]` (`Map.as:867-869`).

### 1.2. Dimensiuni

`mapWidth = mapBaseArr[0].length` (coloane), `mapHeight = mapBaseArr.length` (randuri) - `Map.as:272-273`.
Dimensiunea nu este stocata explicit, se deduce din matrice.

- 48 din 106 harti au exact **30x40** (1200 tile-uri): sablonul standard al editorului.
- Extreme: `Maps/Area3/Map2.as` 38x47 (1786), `Maps/Area7/Map4.as` 30x61 (1830, cea mai mare),
  `Maps/Area7/Map9.as` 50x28, `Maps/Area8/Map7.as` 23x48, `Maps/Area2/Map2.as` 15x42 (cea mai mica latime),
  `Maps/Area3/Map4.as` 30x20 (cea mai mica inaltime).
- Total tile-uri: 114982.

### 1.3. Unde sunt definite hartile per zona si cate sunt

Cate un director per zona, fiecare harta in fisier separat:

| Zona | Director | Harti | Tile-uri | Biotop dominant (dupa prefixele fisierelor de teren) |
|---|---|---|---|---|
| Area 1 | `Maps/Area1/` | 12 | 12893 | grass + sand + water + ruins (plaja/costa) |
| Area 2 | `Maps/Area2/` | 8 | 7393 | grass + sand + water (costa verde) |
| Area 3 | `Maps/Area3/` | 12 | 11319 | grass + ruins (padure/ruine) |
| Area 4 | `Maps/Area4/` | 19 | 20129 | sand + grass + water + ruins (dune) |
| Area 5 | `Maps/Area5/` | 14 | 14606 | moss + marsh (mlastina) |
| Area 6 | `Maps/Area6/` | 16 | 17496 | snow + ice (zapada) |
| Area 7 | `Maps/Area7/` | 13 | 16872 | sand + grass + marsh + soot (tranzitie) |
| Area 8 | `Maps/Area8/` | 12 | 14274 | soot + lava + temple (vulcanic) |
| **Total** | | **106** | **114982** | |

Paleta grafica: 679 variante de teren (118786 referinte, inclusiv in straturile de props) si 244 variante de
props; cele mai frecvente: `grass01.png` (16249), `soot01.png` (3871), `ice00.png` (3241),
`BaseTallGrass3.png` (1453), `BaseTree.png` (1273). Toate sunt simboluri embedate din `_assets/assets.swf`
(ex. `baseTileMC.as:5`, `BaseTree.as:5`), deci terenul nu e bitmap ci vectori/tile-uri prefabricate.

---

## 2. Inventarul complet al hartilor

Coloana "Dim" este `randuri x coloane`. "Inamici" = numar de spawn-uri din `mapEnemyArr`.
`spawn` = `mapCharArr` (x,y). Numele cu backslash din sursa (`Astraea\'s Bastion`) sunt redate normal.

| # | Harta | Nume | Dim (h x w) | Spawn (x,y) | Inamici | Continut hardcodat |
|---|---|---|---|---|---|---|
| 1 | Area1.Map1 | Area 1 - Map 1 | 36x40 | (5,32) | 0 | - |
| 2 | Area1.Map2 | Area 1 - Map 2 | 30x40 | (5,29) | 0 | - |
| 3 | Area1.Map3 | Area 1 - Map 3 | 30x40 | (0,12) | 18 | - |
| 4 | Area1.Map4 | Area 1 - Map 4 | 30x40 | (0,6) | 13 | - |
| 5 | Area1.Map5 | Area 1 - Map 5 | 32x25 | (12,0) | 11 | gates: Area1Map5 x3; sigil |
| 6 | Area1.Map6 | Area 1 - Map 6 | 30x40 | (0,13) | 15 | - |
| 7 | Area1.Map7 | Area 1 - Map 7 | 27x44 | (0,22) | 11 | - |
| 8 | Area1.Map8 | Area 1 - Map 8 | 25x23 | (9,24) | 8 | BOSS Big Blue the Meanie (9,18) |
| 9 | Area1.Map9 | Gate of Crius | 30x27 | (9,29) | 12 | gates: Crius x4; anunta numele |
| 10 | Area1.Map10 | Area 1 - Map 10 | 27x40 | (0,22) | 13 | - |
| 11 | Area1.Map11 | Oceanus Gate | 27x40 | (29,26) | 14 | gates: Oceanus x4; anunta numele |
| 12 | Area1.Map12 | Astraea's Bastion | 32x35 | (14,11) | 0 | stores: Inn.showInterface, PetRevive.showInterface, Stable.showInterface, Store.showInterface, Teleport.showInterface; sigil; pet spawn; anunta numele |
| 13 | Area2.Map1 | Area 2 - Map 1 | 26x40 | (39,13) | 19 | - |
| 14 | Area2.Map2 | Area 2 - Map 2 | 15x42 | (37,0) | 19 | - |
| 15 | Area2.Map3 | Area 2 - Map 3 | 24x40 | (32,23) | 13 | - |
| 16 | Area2.Map4 | Area 2 - Map 4 | 30x40 | (29,29) | 17 | - |
| 17 | Area2.Map5 | Area 2 - Map 5 | 23x31 | (6,7) | 0 | stores: Store.showInterface, Teleport.showInterface; sigil |
| 18 | Area2.Map6 | Area 2 - Map 6 | 30x40 | (39,12) | 1 | BOSS Sister Pedro (9,22); gates: Area2Map6 x4 |
| 19 | Area2.Map7 | Area 2 - Map 7 | 30x40 | (27,29) | 15 | item OldKnightsMemento (34,6) |
| 20 | Area2.Map8 | Area 2 - Map 8 | 18x25 | (15,17) | 7 | - |
| 21 | Area3.Map1 | Area 3 - Map 1 | 30x27 | (8,29) | 12 | - |
| 22 | Area3.Map2 | Area 3 - Map 2 | 38x47 | (17,8) | 6 | stores: Store.showInterface, Teleport.showInterface; sigil |
| 23 | Area3.Map3 | Area 3 - Map 3 | 26x36 | (35,6) | 1 | BOSS Peeping Tom (11,12); gates: Area3Map3 x3 |
| 24 | Area3.Map4 | Area 3 - Map 4 | 30x20 | (5,0) | 11 | - |
| 25 | Area3.Map5 | Forge of the Nymphs | 30x40 | (32,0) | 8 | FORGE; anunta numele |
| 26 | Area3.Map6 | Area 3 - Map 6 | 25x40 | (19,0) | 12 | item SorcerersSapphire (2,19) |
| 27 | Area3.Map7 | Area 3 - Map 7 | 20x40 | (4,0) | 11 | - |
| 28 | Area3.Map8 | Area 3 - Map 8 | 16x28 | (0,6) | 7 | item GaeaSeed (19,3) |
| 29 | Area3.Map9 | Area 3 - Map 9 | 23x29 | (20,18) | 0 | stores: Store.showInterface, Teleport.showInterface; sigil |
| 30 | Area3.Map10 | Hyperion's Gate | 30x40 | (0,7) | 14 | gates: Hyperion x4; anunta numele |
| 31 | Area3.Map11 | Area 3 - Map 11 | 24x38 | (9,0) | 1 | BOSS Petunia the Angry (20,10) |
| 32 | Area3.Map12 | Mnemosyne's Forge | 24x40 | (19,23) | 0 | gates: Village x3; FORGE; anunta numele |
| 33 | Area4.Map1 | Area 4 - Map 1 | 30x40 | (0,11) | 11 | - |
| 34 | Area4.Map2 | Area 4 - Map 2 | 38x19 | (9,0) | 12 | statuie Paladin4_2 |
| 35 | Area4.Map3 | Area 4 - Map 3 | 30x40 | (27,12) | 5 | stores: Store.showInterface, Teleport.showInterface; sigil |
| 36 | Area4.Map4 | Phoebe's Forge | 27x40 | (0,17) | 28 | FORGE; anunta numele |
| 37 | Area4.Map5 | Area 4 - Map 5 | 30x40 | (0,22) | 15 | - |
| 38 | Area4.Map6 | Area 4 - Map 6 | 24x43 | (6,0) | 15 | - |
| 39 | Area4.Map7 | Area 4 - Map 7 | 25x40 | (0,16) | 10 | statuie Golem4_7 |
| 40 | Area4.Map8 | Area 4 - Map 8 | 30x40 | (5,0) | 1 | BOSS Greedy Reynard (23,23) |
| 41 | Area4.Map9 | Gate of Iapetus | 30x39 | (6,29) | 10 | gates: Iapetus x4; anunta numele |
| 42 | Area4.Map10 | Area 4 - Map 10 | 20x40 | (24,11) | 0 | stores: Store.showInterface, Teleport.showInterface; sigil |
| 43 | Area4.Map11 | Area 4 - Map 11 | 30x40 | (0,4) | 10 | - |
| 44 | Area4.Map12 | Area 4 - Map 12 | 30x40 | (5,0) | 15 | statuie Paladin4_12 |
| 45 | Area4.Map13 | Area 4 - Map 13 | 25x37 | (2,9) | 7 | stores: Store.showInterface, Teleport.showInterface; sigil |
| 46 | Area4.Map14 | Area 4 - Map 14 | 25x40 | (39,11) | 11 | - |
| 47 | Area4.Map15 | Area 4 - Map 15 | 30x40 | (19,0) | 12 | - |
| 48 | Area4.Map16 | Area 4 - Map 16 | 24x40 | (0,16) | 20 | - |
| 49 | Area4.Map17 | Area 4 - Map 17 | 30x40 | (0,22) | 11 | statuie Golem4_17 |
| 50 | Area4.Map18 | Area 4 - Map 18 | 30x40 | (0,19) | 1 | BOSS Puff No More (19,17); gates: Area4Map18 x3 |
| 51 | Area4.Map19 | Area 4 - Map 19 | 20x32 | (15,19) | 5 | item SealOfMagi (17,4) |
| 52 | Area5.Map1 | Area 5 - Map 1 | 30x40 | (26,29) | 1 | BOSS Mother Sobo (21,8); gates: Area5Map1_a x3, Area5Map1_b x3 |
| 53 | Area5.Map2 | Area 5 - Map 2 | 25x41 | (40,13) | 15 | statuie Paladin5_2 |
| 54 | Area5.Map3 | Area 5 - Map 3 | 22x43 | (35,0) | 14 | - |
| 55 | Area5.Map4 | Area 5 - Map 4 | 42x30 | (19,41) | 11 | - |
| 56 | Area5.Map5 | Area 5 - Map 5 | 30x40 | (8,0) | 13 | - |
| 57 | Area5.Map6 | Area 5 - Map 6 | 25x40 | (0,19) | 12 | statuie Golem5_6 |
| 58 | Area5.Map7 | Area 5 - Map 7 | 31x22 | (0,24) | 13 | - |
| 59 | Area5.Map8 | Area 5 - Map 8 | 25x40 | (20,24) | 12 | - |
| 60 | Area5.Map9 | Area 5 - Map 9 | 27x38 | (30,26) | 15 | - |
| 61 | Area5.Map10 | Theia's Forge | 24x34 | (22,23) | 0 | FORGE; anunta numele |
| 62 | Area5.Map11 | Area 5 - Map 11 | 30x40 | (31,29) | 13 | statuie Paladin5_11 |
| 63 | Area5.Map12 | Area 5 - Map 12 | 23x37 | (29,8) | 0 | stores: Store.showInterface, Teleport.showInterface; sigil |
| 64 | Area5.Map13 | Area 5 - Map 13 | 30x40 | (27,29) | 16 | statuie Golem5_13 |
| 65 | Area5.Map14 | Area 5 - Map 14 | 30x40 | (10,0) | 1 | BOSS Mr. Tank (12,15); gates: Central x3 |
| 66 | Area6.Map1 | Area 6 - Map 1 | 30x40 | (20,29) | 12 | gheata 219 tile |
| 67 | Area6.Map2 | Area 6 - Map 2 | 23x40 | (12,11) | 0 | stores: Store.showInterface, Teleport.showInterface; sigil; gheata 378 tile |
| 68 | Area6.Map3 | Area 6 - Map 3 | 30x40 | (0,15) | 10 | gheata 177 tile |
| 69 | Area6.Map4 | Area 6 - Map 4 | 32x32 | (17,31) | 17 | gheata 19 tile |
| 70 | Area6.Map5 | Area 6 - Map 5 | 30x40 | (30,29) | 1 | BOSS Grandma Simbi (36,12); gheata 285 tile |
| 71 | Area6.Map6 | Area 6 - Map 6 | 30x40 | (31,29) | 11 | statuie Saint6_6; gheata 753 tile |
| 72 | Area6.Map7 | Area 6 - Map 7 | 30x40 | (39,23) | 15 | gheata 753 tile |
| 73 | Area6.Map8 | Forge of Tethys | 21x32 | (20,20) | 0 | FORGE; gheata 182 tile; anunta numele |
| 74 | Area6.Map9 | Area 6 - Map 9 | 25x42 | (33,23) | 0 | stores: Store.showInterface, Teleport.showInterface; sigil; gheata 677 tile |
| 75 | Area6.Map10 | Area 6 - Map 10 | 24x40 | (32,23) | 10 | gheata 612 tile |
| 76 | Area6.Map11 | Area 6 - Map 11 | 30x40 | (39,24) | 11 | gheata 982 tile |
| 77 | Area6.Map12 | Area 6 - Map 12 | 30x40 | (20,0) | 17 | gheata 811 tile |
| 78 | Area6.Map13 | Area 6 - Map 13 | 30x37 | (17,0) | 11 | item GorgonsBlood (34,8); gheata 486 tile |
| 79 | Area6.Map14 | Area 6 - Map 14 | 30x40 | (39,25) | 15 | gates: West x3; statuie Minotaur6_14; gheata 116 tile |
| 80 | Area6.Map15 | Area 6 - Map 15 | 30x40 | (25,29) | 1 | BOSS Garm (17,14); gheata 1082 tile |
| 81 | Area6.Map16 | Coeus' Gate | 30x32 | (15,29) | 0 | gates: Coeus x4; gheata 376 tile; anunta numele |
| 82 | Area7.Map1 | Area 7 - Map 1 | 30x40 | (33,24) | 0 | stores: Store.showInterface, Teleport.showInterface; sigil |
| 83 | Area7.Map2 | Area 7 - Map 2 | 30x50 | (5,0) | 13 | statuie Saint7_2 |
| 84 | Area7.Map3 | Rhea's Forge | 26x40 | (0,18) | 15 | FORGE; anunta numele |
| 85 | Area7.Map4 | Area 7 - Map 4 | 30x61 | (0,9) | 29 | - |
| 86 | Area7.Map5 | Area 7 - Map 5 | 30x47 | (0,3) | 18 | - |
| 87 | Area7.Map6 | Area 7 - Map 6 | 30x40 | (7,0) | 1 | BOSS Eagle Eye (10,21); gates: Area7Map6 x3 |
| 88 | Area7.Map7 | Area 7 - Map 7 | 30x40 | (3,0) | 12 | statuie Minotaur7_7 |
| 89 | Area7.Map8 | Area 7 - Map 8 | 30x40 | (0,21) | 17 | item NecromancerHeart (3,8) |
| 90 | Area7.Map9 | Area 7 - Map 9 | 50x28 | (6,27) | 0 | stores: Store.showInterface, Teleport.showInterface; sigil |
| 91 | Area7.Map10 | Area 7 - Map 10 | 30x40 | (9,0) | 1 | BOSS Vicious McGrub (19,14); gates: Area7Map10 x3 |
| 92 | Area7.Map11 | Area 7 - Map 11 | 30x40 | (15,0) | 12 | item BeetleGodEssence (5,8) |
| 93 | Area7.Map12 | Area 7 - Map 12 | 34x38 | (12,0) | 16 | gates: East x3; statuie Minotaur7_12 |
| 94 | Area7.Map13 | Gate of Cronus | 30x40 | (19,29) | 14 | gates: Cronus x3; anunta numele |
| 95 | Area8.Map1 | Area 8 - Map 1 | 30x40 | (0,0) | 1 | BOSS Fafnir (8,23); gates: Area8Map1 x3 |
| 96 | Area8.Map2 | Area 8 - Map 2 | 30x40 | (15,25) | 0 | stores: Store.showInterface, Teleport.showInterface; sigil |
| 97 | Area8.Map3 | Forge of Themis | 30x40 | (39,15) | 18 | FORGE; anunta numele |
| 98 | Area8.Map4 | Area 8 - Map 4 | 30x40 | (28,29) | 19 | item AngelsTear (2,13) |
| 99 | Area8.Map5 | Area 8 - Map 5 | 30x40 | (39,16) | 1 | BOSS Cyclops (11,19); gates: Area8Map5 x3 |
| 100 | Area8.Map6 | Area 8 - Map 6 | 30x40 | (28,29) | 23 | statuie Saint8_6 |
| 101 | Area8.Map7 | Area 8 - Map 7 | 23x48 | (0,9) | 14 | statuie Minotaur8_7 |
| 102 | Area8.Map8 | Area 8 - Map 8 | 24x35 | (2,7) | 0 | stores: Store.showInterface, Teleport.showInterface; sigil |
| 103 | Area8.Map9 | Area 8 - Map 9 | 34x45 | (3,0) | 27 | statuie Saint8_9 |
| 104 | Area8.Map10 | Forgotten Forge | 30x40 | (11,0) | 34 | FORGE; anunta numele |
| 105 | Area8.Map11 | Gaea's Gate | 30x40 | (12,2) | 4 | BOSS Vulcan (26,7); gates: Gaea x5; anunta numele |
| 106 | Area8.Map12 | Area 8 - Map 12 | 30x40 | (20,29) | 0 | - |

Observatii pe tabel:
- 16 harti au nume propriu si `announceMapName = true`: orasul (`Area1.Map12`), cele 7 porti de titan
  (`Area1.Map9` Gate of Crius, `Area1.Map11` Oceanus Gate, `Area3.Map10` Hyperion's Gate, `Area4.Map9`
  Gate of Iapetus, `Area6.Map16` Coeus' Gate, `Area7.Map13` Gate of Cronus, `Area8.Map11` Gaea's Gate) si
  cele 8 forje (`Area3.Map5` Forge of the Nymphs, `Area3.Map12` Mnemosyne's Forge, `Area4.Map4` Phoebe's
  Forge, `Area5.Map10` Theia's Forge, `Area6.Map8` Forge of Tethys, `Area7.Map3` Rhea's Forge,
  `Area8.Map3` Forge of Themis, `Area8.Map10` Forgotten Forge); restul de 90 de harti se numesc
  "Area N - Map M" si nu afiseaza banner.
- 18 harti nu contin nici un inamic: `1.1`, `1.2`, `1.12` (orasul), `2.5`, `3.9`, `3.12`, `4.10`, `5.10`,
  `5.12`, `6.2`, `6.8`, `6.9`, `6.16`, `7.1`, `7.9`, `8.2`, `8.8`, `8.12` (finalul) - in general hartile
  cu oras/forje/porti si cele de tranzitie.
- `Area8.Map12` este harta de final (`worldMapCoordinates` gol, fara link-uri, `Movement.as:439-443`
  declanseaza `EndGame.init()`).
- Doar `Area1.Map12` (orasul) are `mapPetArr` - punctul unde sta pet-ul cand nu e echipat (`Map.as:805-808`).

---

## 3. Cum se incarca un Map (`Map.getMap`)

### 3.1. Intrarile

| Functie | Fisier | Rol |
|---|---|---|
| `Map.getMap(mapRef, x, y, autosave)` | `Map.as:165-179` | intrare principala; daca x/y sunt `-99` foloseste `mapCharArr` |
| `Map.loadNewMap(mapRef, x, y)` | `Map.as:155-163` | wrapper pentru tranzitii: salveaza starea eroului/pet-ului, apoi `getMap(...,false)` |
| `Map.build(mapRef, arr, autosave)` | `Map.as:181-651` | construieste efectiv harta |

Puncte de intrare reale in joc: `TitleScreen.as:380` (joc nou: `Map.getMap(Map1,-99,-99,true)`),
`Interfaces/Load.as:175` (load game), `Movement.as:450` (usa), `Interfaces/Teleport.as:169`,
`Items/CastawayFeather.as:77`, `Interfaces/Inn.as:173`.

### 3.2. Pasii din `Map.build` (`Map.as:181-651`)

1. Curatare: `clearListeners()` 207 (tastatura + ENTER_FRAME), `clearTimers()` 208 (toate tween-urile/timer-ele
   de spell, otrava, stun, respawn), `clearOldMap()` 209, `resetStats()` 210.
2. Reinitializare tablouri statice 211-225: `curMapArr`, `baseTileArr`, `objectTileArr`, `walkableArr`,
   `mapDropsArr`, `charTileArr`, `enemyArr`, `depthArr`, `projectiles`, `pets`, `bossRef = null`,
   `Notifications.notificationArr`, `projectileCounter`, `enemyCount`.
3. Scena: `MC` (container harta) adaugat in `Main.MC` 227-228, `mapMC` 229-230, apoi `baseTiles` 231-232
   (strat teren) si `objectTiles` 233-234 (strat obiecte + caractere).
4. Copierea matricelor din clasa hartii in tablourile de lucru 240-266:
   `mapBaseArr` -> `_loc6_`, `mapPropArr` -> `_loc7_`, `mapBreakableArr` suprascrie `_loc7_` daca e non-null
   258-261, `mapWalkableArr` -> `walkableArr` 262.
5. `curMapArr = [teren, props]` 269 - aceasta este "harta mutabila": orice modificare (tufis taiat, piatra
   sparta, poarta deschisa, sigiliu dezactivat, statuie ridicata) se scrie in `curMapArr[1]`, deci se pierde
   la reincarcarea hartii, in afara de starea persistata in `HeroInfo` (vezi 9).
6. `halfvisx/halfvisy = 8`, `mapWidth/mapHeight` 270-273.
7. Bucla per tile 276-442:
   - creeaza `Tile(y, x, _loc6_)` 287 si intrarea `charTileArr[y][x] = {charType:null, hasCrate:false}` 284-286;
   - `mapBreakableArr` non-null -> `tile.breakable = true` si prop-ul devine tufisul respectiv 290-294;
   - apoi, in ordine, cauta in listele hartii tile-ul curent: `mapStores` 295-312 (si marcheaza prezenta unui
     Teleport), `mapSlipperyTiles` 313-325, `mapForges` 326-338, `mapSigns` 339-351, `mapSigils` 352-369,
     `mapStatues` 370-399, `mapGates` 400-438.
   Fiecare cautare este o bucla liniara peste toata lista, executata pentru fiecare tile (cost O(tile x lista)).
8. Usi: `mapLinkArr` 443-463 - pentru fiecare grup de tile-uri se scrie pe `baseTileArr[y][x]`
   `linkTile` (clasa hartii destinatie), `linkMapX`, `linkMapY`.
9. `Interface.addInterface()` 464, `MiniMap.init()` 465, `addHero()` 466, `addPet()` 467.
10. Inamici 468-471 (`addEnemies`, 815-874), minerale 472-475 (`addMaterials`, 876-929), iteme de harta
    476-499 (`mapItems`).
11. `centerMap` 500, `showMapTiles` 501 (deseneaza fereastra vizibila), `cacheAsBitmap` 502-503,
    `beginLevel()` 504 (porneste bucla `levelBrain` pe ENTER_FRAME), `Time.init()` 505,
    autosave 506-509.
12. Banner nume harta 510-513 (`Interface.showMapName`, `Interface.as:767-782`); daca exista `bossRef`
    afiseaza numele boss-ului 514-517 (`announceBoss` 653-656).
13. Evenimente de poveste per harta 518-616 - "hardcodare" pura pe referinta de clasa: `GameIntro` pentru
    `Area1.Map1`, `Area1Map2/3/4/5`, `Area1Map8`, `Area1Map12` (oras), `Area2Map5`, `Area3Map9`, plus
    re-drop-ul de sange de titan (vezi 9.3).
14. Muzica 617-650: `musicBeachWaves` pe `Area1.Map1` la inceput, `musicTown` in oras sau pe orice harta cu
    tile Teleport, altfel `musicGameplay`.

### 3.3. Bucla de joc

`Map.beginLevel()` (`Map.as:688-691`) leaga `levelBrain` de `ENTER_FRAME` pe `MC`; `levelBrain`
(`Map.as:693-706`) ruleaza, daca `Game.isPaused == false`: `Movement.sortDepths()`, `Hero.detectKeys()`,
`Enemy.enemyBrain()`, `Pet.petBrain()`, `Movement.moveProjectiles()`.

---

## 4. Sistemul de tile-uri (`Tile.as`)

### 4.1. Obiectul Tile

Un `Tile` (`Tile.as:15-110`) este si obiect de date, si (partial) wrapper de display. Campuri:

| Grup | Campuri |
|---|---|
| identitate | `tileType` (numele graficii de teren), `tileX`, `tileY`, `baseTile`, `MC` |
| mers | `walkable` (`Tile.as:32`), `slippery`, `linkTile/linkMapX/linkMapY` |
| continut | `loot`, `lootIcon`, `lootMapItem`, `lootMapItemVar`, `lootPetName`, `eggClass`, `itemIndicatorMC` |
| distrugere | `breakable`, `breakableGFX`, `material`, `materialClass`, `materialHits` |
| interactive | `isStore/storeFunc/storeParams`, `isForge/forgeItem1..2/forgeCraftedItem`, `isSign/signTxt`, `isStatue/statueRef`, `isGate/gateRef`, `isSigil/sigilRef` |
| spell-uri pe tile | `onFire/onFireCaster`, `poisoned/poisonedCaster`, `sanctuary` |
| nefolosit | `shootThrough` (`Tile.as:48`, doar declarat, niciodata citit) |

Constructorul (`Tile.as:112-119`) primeste `(row, col, matricea de teren)`; seteaza `tileType`,
`tileX = col`, `tileY = row` si `walkable = Map.walkableArr[row][col]`.

### 4.2. Cum se decide walkability

Patru straturi, in ordine:

1. **Date**: `mapWalkableArr[y][x]` din clasa hartii -> `Map.walkableArr` (`Map.as:262`) -> `Tile.walkable`
   (`Tile.as:118`). Este singura sursa pentru teren.
2. **Obiecte care forteaza non-walkable**: `Tile.addMaterial` (`Tile.as:343-353`) seteaza `walkable = false`;
   `addIceWall` (`Tile.as:572`) la fel; o poarta inchisa are `walkable = false` direct din `mapWalkableArr`
   (verificat: `Maps/Area1/Map5.as`, tile-urile 22-23 / 24-26 au `false`) si devine `true` la `openGate`
   (`Tile.as:498`) sau la reincarcarea cu poarta deja in `HeroInfo.gatesUnlocked` (`Map.as:434`).
3. **Obiecte care forteaza walkable**: `breakObject` (`Tile.as:250-251`, dupa taierea tufisului),
   `breakMaterial` (`Tile.as:389`), `openGate` (`Tile.as:498`).
4. **Exceptii de miscare**: `Movement.getMyCorners` (`Movement.as:23-87`) citeste doar `walkable`;
   proiectilele (`Movement.as:56-86`) trateaza un tile non-walkable fara prop ca traversabil (glontul zboara
   peste apa) si sparg tufisurile.

### 4.3. Randarea tile-urilor

- `Tile.loadTile(mc, "grass01.png")` (`Tile.as:154-165`): taie sufixul `.png` si face
  `getDefinitionByName("grass01")` -> clasa embedata din `_assets/assets.swf`.
- `Tile.loadProp("BaseTree.png")` (`Tile.as:179-205`): creeaza un `baseTileMC` in `Map.objectTiles` la
  `(tileX*48, tileY*48)`, il inregistreaza in `Map.depthArr` pentru sortarea pe adancime, apoi instanteaza
  clasa props-ului; daca numele nu exista in ApplicationDomain, incearca load extern
  `"Editor/images/objects/" + nume` (`Tile.as:201`) - dovada ca hartile au fost facute cu un editor extern.
- `Tile.adjustPosition` (`Tile.as:223-233`) alineste props-urile mai inalte/mai late decat un tile (ancora jos
  si centrat).
- `showMapTiles` (`Map.as:708-783`) deseneaza **doar** fereastra de 17x17 tile-uri din jurul eroului si creeaza
  MovieClip-uri goale pentru pozitiile din afara hartii (`Map.as:756-763`).
- La scroll, `Movement.changeTile` (`Movement.as:563-597`) reutilizeaza MovieClip-ul existent (redenumire +
  reincarcare teren + prop), ceea ce evita garbage-ul de obiecte la fiecare pas.

### 4.4. Tipuri de obiecte/evenimente de pe harta

| Tip | Declarat in | Comportament | Interactiune |
|---|---|---|---|
| Store | `mapStores`, `Tile.as:400-408` | `storeFunc` + `storeParams` | tile-ul din fata eroului, `Hero_2.as:633-644` |
| Forge | `mapForges`, `Tile.as:430-438` | 2 ingrediente + item rezultat | `Hero_2.as:645-649` -> `Inventory.showInterface` |
| Sign | `mapSigns`, `Tile.as:450-454` | text de dialog | `Hero_2.as:650-654` |
| Sigil | `mapSigils`, `Tile.as:415-419` | panou de quest-uri; se stinge cand quest-urile sunt complete (`Map.as:357-365`) | `Hero_2.as:655-659` |
| Statue | `mapStatues`, `Tile.as:456-473` | da un talisman si se transforma in idol stins | `Hero_2.as:660-665` |
| Gate | `mapGates`, `Tile.as:475-500` | bariera fizica, cere cheie | `Hero_2.as:666-686` |
| Door/link | `mapLinkArr`, `Map.as:443-463` | schimba harta | automat la pasire (`Movement.as:437-456`) |
| Loot pe jos | `mapItems` + `Tile.as:298-341` | item unic, persistent | tasta de interactiune cand eroul sta pe tile (`Hero_2.as:431-433`, `takeLoot`) |
| Material | `mapMaterials` + `Tile.as:343-398` | piatra/minereu de spart | atac fizic (`GraphicClasses/AttackMelee.as:129`) |
| Breakable | `mapBreakableArr` + `Tile.as:245-271` | tufis taiat cu arma | `AttackMelee.as:112`, proiectile `Movement.as:810-813` |
| Slippery | `mapSlipperyTiles`, `Tile.as:410-413` | gheata, eroul aluneca | `Movement.as:261-273`, `Hero_2.as:175-200` |
| Fire wall | spell, `Tile.as:502-547` | 10 s, daune pe tile | `Movement.as:462-468` |
| Ice wall | spell, `Tile.as:549-593` | 10 s, blocheaza tile-ul | - |
| Poison bog | spell, `Tile.as:595-631` | 30 s, otrava | `Movement.as:469-475` |
| Sanctuary | spell, `Tile.as:633-667` | 30 s, zona sigura | - |

---

## 5. Coordonate, dimensiune tile, viewport, camera

### 5.1. Coordonate

- Un tile = **48x48 px** (`Map.as:136-138`).
- Pozitia in pixeli a unui personaj se calculeaza din tile:
  `xCoord = tileX*48 + 24`, `yCoord = tileY*48 + 24` (`Character.as:216-217`); pet-ul are `yCoord--`
  (`Character.as:220-221`).
- Invers: `xtile = floor(xCoord/48)`, `ytile = floor(yCoord/48)` (`Movement.as:236-237`).
- `xCoord/yCoord` sunt centrul cutiei de coliziune, iar `MC.x/MC.y` sunt sincronizate la fiecare pas
  (`Movement.as:222-223`).

### 5.2. Viewport si camera

- Scena: 720x528 la 30 fps (`Main.as:13`), deci **15x11 tile-uri vizibile**.
- `visx = visy = 17` (`Map.as:140-142`), `halfvis = 8`: fereastra desenata este 17x17 tile-uri (816x816 px),
  mai mare decat ecranul, ca sa nu apara margini la scroll.
- `centerx = stageWidth/2 = 360`, `centery = stageHeight/2 = 264` (`Map.as:144-146`).
- Pozitionare initiala: `mapMC.x = centerx - (x - fixx)*48 - 24` (`Map.as:931-937`, `centerMap`).
- In timpul mersului camera urmareste eroul: `mapMC.x = centerx - xCoord` (`Movement.as:354`),
  `mapMC.y = centery - yCoord` (`Movement.as:398`), doar daca eroul este in interiorul zonei centrale;
  langa margini camera se blocheaza.
- Blocarea este implementata cu praguri hardcodate in `getFixX`/`getFixY` (`Map.as:939-969`):
  stanga `halfvisx > x`, dreapta `x > mapWidth - halfvisx && x >= mapWidth - 7`, sus
  `y <= 4`, jos `y >= mapHeight - 4`, cu offset-uri 8/3/5 - deci comportamentul camerei difera intre hartile
  mici (unde `mapWidth < 17`) si cele mari.
- `xstep/ystep` (`Character.as:230-231`) memoreaza fereastra curenta; `Movement.changeTile` este apelat doar
  cand eroul a iesit din fereastra (`Movement.as:355-382` pentru axa X, `394-426` pentru axa Y).

### 5.3. Adancime (depth sort)

`Movement.sortDepths` (`Movement.as:527-547`) calculeaza cheia `y*100 + x*2` pentru fiecare obiect din
`Map.depthArr` si reordoneaza copiii lui `Map.objectTiles`. Este apelat in fiecare frame din `levelBrain`
(`Map.as:697`), deci personajele, props-urile si itemele se suprapun corect dupa pozitia Y.

---

## 6. Miscare si coliziuni (`Movement.as`)

### 6.1. Coliziunea

`Movement.getMyCorners(char, x, y)` (`Movement.as:23-87`):
- calculeaza `downY = floor((y + charHeight - 1)/48)`, `upY = floor((y - charHeight)/48)`,
  `leftX = floor((x - charWidth)/48)`, `rightX = floor((x + charWidth - 1)/48)`;
- `charWidth = round(charHit.width/2)`, `charHeight = round(charMC.height/2.5 + char.y)`
  (`Character.as:222-223`) - deci cutia de coliziune este derivata din grafica, nu din date;
- retine 4 flag-uri: `upleft`, `upright`, `downleft`, `downright`;
- pentru proiectile inverseaza logica (vezi 4.2).

`Movement.moveChar(char, dirx, diry)` (`Movement.as:135-497`):
- pe axa Y muta doar daca ambele colturi de jos (sau de sus) sunt walkable 163-177;
- pe axa X muta doar daca ambele colturi din directia respectiva sunt walkable 178-192;
- deci **alunecare** de-a lungul peretilor; nu exista pas diagonal separat, diagonala se face din doua axe;
- `charSpeed` este in pixeli/frame; eroul are 7 (`Hero_2.as:350-351`), inamicul are viteza din clasa lui
  (`Enemy.as:158-159`), iar inamicii care zboara merg cu jumatate din viteza (`Movement.as:159-162`).

### 6.2. Input

`Hero.detectKeys` (`Hero_2.as:158-280`) ruleaza in fiecare frame:
- 8 directii: cele 4 diagonale folosesc factor 0.75 pe fiecare axa (`Hero_2.as:202-232`);
- `Key.isDown` pentru W/A/S/D si sageti (`Hero_2.as:418-520`), cu un `Timer(50)` pentru repeat
  (`Hero_2.as:394-396`);
- blocat cand `recoiling`, `attacking`, `stunned`, `frozen`, `GameIntro.introWalk` (`Hero_2.as:164`);
- eroul nu se poate misca daca greutatea inventarului depaseste maximul (`Hero_2.as:167-172`).

### 6.3. Personaje pe tile-uri

`Map.charTileArr[y][x]` retine ce personaj ocupa tile-ul (`Movement.as:226-247`, `Character.as:234`).
Nu este folosit pentru coliziune (nu blocheaza mersul), ci pentru:
- evitarea spawn-ului de minerale sub un personaj (`Map.as:893`);
- logica de "chemare in ajutor" a inamicilor din apropiere (`Enemy.as:1006-1008`);
- pathfinding-ul teoretic din `Movement.addNode` (`Movement.as:655-700`, nefolosit).

### 6.4. Inamici, proiectile, respawn

- Inamicii urmaresc tinta lacom, pe axa dominanta, fara cautare de drum (`Enemy.as:474`, `Enemy.as:964-990`).
- `Movement.findPath` (`Movement.as:599-653`) este un A* simplificat, dar **nu este apelat nicaieri**; la fel
  `Movement.getTileVars` (`Movement.as:702-724`).
- Inamicii obisnuiti reapar dupa `Enemy.respawnTime = 120` secunde (`Enemy.as:21`, `Enemy.as:1456-1458`);
  bossii nu reapar.
- Proiectilele: `Movement.moveProjectiles` (`Movement.as:783-906`), intervalul se masoara in tile-uri
  (`range * 48`, 865).

---

## 7. Tranzitia intre harti

### 7.1. Formatul `mapLinkArr`

```
mapLinkArr = [ [ [[x1,y1],[x2,y2],...], ["Maps.AreaX.MapY", tileX, tileY] ], ... ]
```
- elementul 0: lista de tile-uri (x, y) care declanseaza trecerea (usi late de 1-5 tile-uri);
- elementul 1: `[numele complet al clasei hartii, x spawn, y spawn]`.

Exemplu: `Maps/Area1/Map1.as:72`
`[[[[18,0],[19,0],[20,0]],["Maps.Area1.Map2",5,29]]]` - 3 tile-uri pe marginea de sus, cu spawn la (5,29) in
`Area1.Map2`, care coincide cu `mapCharArr` al hartii destinatie (`Maps/Area1/Map2.as`, `[5,29]`).

Total: **247 grupuri de link-uri, 765 tile-uri de link**, 23 grupuri intre zone diferite. Singura harta fara
nici un link este `Area8.Map12` (harta de final).

### 7.2. Declansarea

`Movement.moveChar` (`Movement.as:437-456`):
1. cand eroul ajunge pe un tile cu `linkTile != null` si `onLinkTile != true`;
2. daca `linkTile == Maps.Area8.Map12` -> `EndGame.init()` (`Movement.as:439-443`);
3. altfel `Map.loadNewMap(linkTile, linkMapX, linkMapY)` (`Movement.as:450`), cu doua exceptii:
   `Area1.Map4` in timpul intro-ului (`Movement.as:448`) si recul (`recoiling`, 444-447);
4. flag-ul `onLinkTile` impiedica declansarea repetata pana eroul paraseste tile-ul (`Movement.as:453-456`).

### 7.3. Ce se intampla la schimbare

`Map.loadNewMap` (`Map.as:155-163`) -> `HeroInfo.storeInfo()` + `PetInfo.Obj.storeInfo()` -> `getMap(...,false)`
(fara autosave) -> `Map.build` -> `clearOldMap` (`Map.as:1128-1193`) distruge tot: inamici, tile-uri, MC-ul
hartii, eroul, pet-ul, trap-urile; apoi reconstruieste.

### 7.4. Alte cai de schimbare a hartii

| Cauza | Cod | Destinatie |
|---|---|---|
| Castaway Feather (item) | `Items/CastawayFeather.as:28-30, 77` | mereu `Area1.Map12` (oras), tile (14,11) |
| Inn (somn) | `Interfaces/Inn.as:173` | aceeasi harta, aceeasi pozitie (reseteaza noaptea) |
| Teleport | `Interfaces/Teleport.as:143-179` | harta aleasa din harta lumii |
| Load game | `Interfaces/Load.as:175` | harta si tile-ul salvate (`Game.as:187-189`) |
| Joc nou | `TitleScreen.as:380` | `Maps.Area1.Map1`, spawn din `mapCharArr` |

---

## 8. World map, teleport, gates, deblocarea zonelor

### 8.1. Harta lumii (`Interfaces/WorldMap.as`)

- Nu este o harta de tile-uri, ci o **imagine** (`intWorldMapBG`) peste care se deseneaza markerul eroului:
  `WorldMap.showMap` (`Interfaces/WorldMap.as:24-43`).
- Imaginea se trage cu mouse-ul, cu limite `x in [-524, 0]`, `y in [-410, 0]` (`Interfaces/WorldMap.as:66-69`),
  deci imaginea are circa 1244x938 px.
- `goToLocation` (`Interfaces/WorldMap.as:76-108`) centreaza imaginea pe `Map.mapRef.worldMapCoordinates` si
  pune `worldMapHero` acolo, cu un tween de clipire.
- Coordonatele sunt per harta, in pixeli: `Maps/Area1/Map1.as:8` -> `[94,879]`, orasul
  `Maps/Area1/Map12.as:17` -> `[530,650]`. Intervalul pe toate cele 105 harti cu coordonate: x 94..1205,
  y 68..915. `Area8.Map12` are `[]` (harta de final nu apare pe harta lumii).
- Se deschide din minimap: `MiniMap.addWorldMapBtn` (`MiniMap.as:280-290`).

### 8.2. Teleport (`Interfaces/Teleport.as`)

- Prima folosire afiseaza un dialog explicativ (`Interfaces/Teleport.as:34-38`).
- Lista de destinatii este `HeroInfo.teleportAreas`; markerii se pun la `worldMapCoordinates`
  (`Interfaces/Teleport.as:49-72`).
- **Deblocarea**: cand eroul intra pe o harta care are un tile cu `storeFunc == Teleport.showInterface`,
  `Map.build` apeleaza `Teleport.checkTeleportAdded(mapRef)` (`Map.as:303-307`), care adauga harta in lista
  daca nu exista (`Interfaces/Teleport.as:81-98`). Lista este salvata in savegame.
- Lista initiala este seeded cu doua harti: `HeroInfo.teleportAreas = new Array(Maps.Area2.Map5,
  Maps.Area4.Map3)` (`HeroInfo.as:105`).
- Exista **14 tile-uri Teleport** in 14 harti (cate unul per harta): `1.12`, `2.5`, `3.2`, `3.9`, `4.3`,
  `4.10`, `4.13`, `5.12`, `6.2`, `6.9`, `7.1`, `7.9`, `8.2`, `8.8`.
- Cost: `(|areaNumCurent - areaNumDestinatie| + 1) * 75` aur (`Interfaces/Teleport.as:74-79`);
  daca nu ai bani, butonul Teleport este dezactivat (alpha 0.5, `Interfaces/Teleport.as:201-205`).
- Teleportarea efectiva: scade aur, fade alb 2 s, `Map.loadNewMap` (`Interfaces/Teleport.as:143-179`).

### 8.3. Gates

21 de clase in `Gates/`, fiecare cu `gateName`, `activated`, `keyItem`, `newPropName` (de obicei `""`, adica
poarta dispare complet) si optional `openFunc`. Total **71 tile-uri de poarta**.

| Grupa | Clase | Cheie | Locatii (tile-uri) |
|---|---|---|---|
| Porti de titan (7) | `Crius`, `Oceanus`, `Hyperion`, `Iapetus`, `Coeus`, `Cronus`, `Gaea` | `BloodOfCrius/Oceanus/Hyperion/Iapetus/Coeus/Cronus/Gaea` | `1.9` x4, `1.11` x4, `3.10` x4, `4.9` x4, `6.16` x4, `7.13` x3, `8.11` x5 |
| Porti de zona (4) | `Village`, `Central`, `West`, `East` | `VillageGateKey`, `CentralGateKey`, `WestGateKey`, `EastGateKey` | `3.12` x3, `5.14` x3, `6.14` x3, `7.12` x3 |
| Poarta de sigiliu (1) | `Gates.Area1Map5` | `GateKey` | `1.5` x3 |
| Porti locale, deschise de boss (9) | `Area2Map6`, `Area3Map3`, `Area4Map18`, `Area5Map1_a`, `Area5Map1_b`, `Area7Map6`, `Area7Map10`, `Area8Map1`, `Area8Map5` | `null` (nu cer cheie) | cate 3-4 tile-uri |

Cheile de zona sunt **recompense de quest**:
`VillageGateKey` <- `Quests/AngerJustLeadstoMoreViolence.as:26`, `CentralGateKey` <-
`Quests/HappySwampWallowing.as:26`, `EastGateKey` <- `Quests/SixLeggedShowdown.as:26`, `WestGateKey` <-
`Quests/ShesAsColdAsIce.as:26`; `GateKey` este dat de sigiliul din `Sigils/Area1Map5.as:53-54`.

Fluxul de deschidere:
1. eroul este langa poarta si apasa interactiunea; se verifica tile-ul **din fata** (`Hero_2.as:600-686`);
2. `Inventory.checkInventoryForItem(gateRef.keyItem)` (`Hero_2.as:670`); daca nu ai cheia apare
   `"<item> required."` (`Hero_2.as:677`);
3. `GateOpen.beginEffect` (`Effects/GateOpen.as:18-25`): shake-ul camerei (`Effects/GateOpen.as:27-42`),
   fade alb 3 s (`44-55`), apoi `Map.unlockGate(gateObj)` (`57-59`);
4. `Map.unlockGate` (`Map.as:971-998`): pentru fiecare tile cu `isGate` si `gateRef == poarta` apeleaza
   `Tile.openGate` (`Tile.as:481-500`), schimba tile-ul din minimap in `miniMapTile_ground`, adauga poarta in
   `HeroInfo.gatesUnlocked` (`Map.as:989`) si consuma cheia din inventar (`Map.as:990-993`);
5. la final ruleaza `openFunc` daca exista (`Effects/GateOpen.as:71-74`, ex. dialogul din
   `Gates/Area1Map5.as:22-26`).
6. La reincarcarea hartii, `Map.build` verifica `HeroInfo.gatesUnlocked` si sare peste setarea portii
   (`Map.as:400-438`): poarta apare deja deschisa, cu `newPropName` sau fara prop.

Bossii deschid automat portile locale: la moarte, `Enemy.as:1436-1450` face push in `HeroInfo.bossesKilled` si
apeleaza `Map.unlockGate` pentru fiecare obiect din `refClass.gateObj` (declarat in clasa boss-ului, ex.
`Enemies/FieldSnake_Mom.as`, `gateObj = [Area2Map6]`).

### 8.4. Cum se "deblocheaza zonele"

Nu exista nici un flag de tip "zone unlocked". Progresia este **topologica**:
- zonele sunt legate prin tile-uri de link; singurele bariere sunt cele 71 de tile-uri de poarta;
- harta lumii este doar informativa (pozitia eroului), nu interactiva (nu permite calatorie);
- calatoria rapida se face exclusiv prin Teleport si numai catre hartile cu tile Teleport pe care ai intrat
  deja (plus cele 2 seeded: `Area2.Map5`, `Area4.Map3`);
- cele 7 porti de titan se deschid cu sangele boss-ului din acea zona, deci ordinea este impusa de bossi;
- cele 4 porti Village/Central/West/East se deschid cu chei din quest-uri, deci sunt "scurtaturi" conditionate
  de progresul pe quest-uri.

Graful zonelor - 23 de link-uri inter-zona (din care unul duplicat) intre 8 zone plus orasul:

```
oras 1.12 <-> 2.1 (Area2)          oras 1.12 <-> 3.12 (Area3)
oras 1.12 <-> 1.11 (Area1) -> 4.1 (Area4)      [poarta Oceanus, in 1.11]
2.8 <-> 3.1 (Area2 <-> Area3)                  [liber, fara poarta]
3.10 <-> 6.1 (Area3 <-> Area6)                 [poarta Hyperion, in 3.10]
3.2  <-> 6.14 (Area3 <-> Area6)                [poarta West, in 6.14]
3.12 <-> 5.14 (Area3 <-> Area5)                [poarta Central, in 5.14]
4.9  <-> 5.1 (Area4 <-> Area5)                 [poarta Iapetus, in 4.9]
4.10 <-> 7.12 (Area4 <-> Area7)                [poarta East, in 7.12]
6.16 <-> 7.1 (Area6 <-> Area7)                 [poarta Coeus, in 6.16]
7.13 <-> 8.1 (Area7 <-> Area8)                 [poarta Cronus, in 7.13]
```

Observatii importante despre pozitionarea portilor:
- 5 din 7 portile de titan (Oceanus, Hyperion, Iapetus, Coeus, Cronus) si toate cele 4 porti de zona
  (Village, Central, West, East) sunt plasate exact pe cate o legatura intre doua zone. Singura legatura
  inter-zona fara poarta este `2.8 <-> 3.1`.
- `Crius` (`1.9`) nu e intre zone: poarta e intre `Area1.Map8` si `Area1.Map10`, deci controleaza accesul in
  jumatatea de est a Area 1 (`Maps/Area1/Map9.as:59,65`).
- `Gaea` (`8.11`) pazeste intrarea in harta de final `Area8.Map12`: poarta e la (10..14, 3), iar link-urile
  catre `Area8.Map12` sunt la (11..13, 0), tot in `Maps/Area8/Map11.as` (`:74` link-uri, `:80` porti).
- Portile locale (deschise de boss) pazesc de obicei continuarea unei zone: ex. `Area8Map1` (boss DracoLiche)
  sta la (2,3)-(2,5), imediat langa link-ul catre `Area8.Map2` de la (0,3)-(0,5) (`Maps/Area8/Map1.as:72,78`).
- Poarta de sigiliu din `1.5` blocheaza progresia in interiorul Area 1: poarta e la x=22-23, y=24-26, iar
  tile-urile de link catre `Area1.Map6` sunt imediat langa, la x=24, y=24-26 (`Maps/Area1/Map5.as:57,63`).

Deci "deblocarea unei zone" nu exista ca flag: este deschiderea portii de pe muchia respectiva, iar ordinea
este impusa de lantul de quest-uri (boss-ul unei zone nu apare daca nu ai quest-ul lui).

---

## 9. Ce este hardcodat per harta

### 9.1. In functie de tipul de continut

| Date | Unde sunt scrise | Volum |
|---|---|---|
| Teren + walkability | `mapBaseArr`, `mapWalkableArr` | 114982 tile-uri |
| Props si tufisuri | `mapPropArr`, `mapBreakableArr` | 22864 props |
| Spawn erou | `mapCharArr` | 106 |
| Spawn inamici | `mapEnemyArr` | 1044 (15 bossi) |
| Usi | `mapLinkArr` | 247 grupuri / 765 tile-uri |
| Porti | `mapGates` | 71 tile-uri, 21 clase |
| Magazine/servicii | `mapStores` | 32 tile-uri in 14 harti |

### 9.2. Magazine si servicii (`mapStores`)

Indexate `[x, y, functie, parametri]`, citite in `Map.as:295-312` si stocate in `Tile.makeStore`
(`Tile.as:400-408`); la interactiune se apeleaza `storeFunc.apply(null, storeParams)`
(`Hero_2.as:633-644`). 32 de tile-uri in 14 harti:
- 15 x `Store.showInterface` = magazin; al doilea parametru este clasa cu lista de produse
  (`Stores/General.as:16`, `Stores/BlackSmith.as:30`, `Stores/Sigil.as:16`), iar
  `Interfaces/Store.showInterface` (`Interfaces/Store.as:44-61`) foloseste `General` daca parametrul e `null`;
  2 sunt in oras (`General`, `BlackSmith`), 13 in teren cu `Sigil` (aceeasi lista ca General);
- 14 x `Teleport.showInterface`;
- 1 x `Stable.showInterface`, 1 x `PetRevive.showInterface`, 1 x `Inn.showInterface` - toate in oras
  (`Maps/Area1/Map12.as:83`).

### 9.3. Bossi si sangele de titan

15 spawn-uri de boss (`Enemies/*_Mom.as`), cate 1 per harta:

| Harta | Boss (clasa) | Nume | Quest de boss (conditie de spawn) | Poarta deschisa |
|---|---|---|---|---|
| `1.8` Area 1 - Map 8 | `BlueBeetle_Mom` | Big Blue the Meanie | `BeatTheBully` | nu (`openGate = false`) |
| `2.6` Area 2 - Map 6 | `FieldSnake_Mom` | Sister Pedro | `DownWithSlithering` | `Area2Map6` |
| `3.3` Area 3 - Map 3 | `EyeGuy_Mom` | Peeping Tom | `ISeeYou` | `Area3Map3` |
| `3.11` Area 3 - Map 11 | `PoisonBeetle_Mom` | Petunia the Angry | `AngerJustLeadstoMoreViolence` | - |
| `4.8` Area 4 - Map 8 | `Loomi_Mom` | Greedy Reynard | `NoMoreSandforReynard` | - |
| `4.18` Area 4 - Map 18 | `Revanent_Mom` | Puff No More | `InaLandCalledHonalee` | `Area4Map18` |
| `5.1` Area 5 - Map 1 | `ThunderSnake_Mom` | Mother Sobo | `BewaretheThunder` | `Area5Map1_a`, `Area5Map1_b` |
| `5.14` Area 5 - Map 14 | `GilaMonster_Mom` | Mr. Tank | `HappySwampWallowing` | - |
| `6.5` Area 6 - Map 5 | `GlacierSnake_Mom` | Grandma Simbi | `ShesAsColdAsIce` | - |
| `6.15` Area 6 - Map 15 | `HellHound_Mom` | Garm | `SlushPuppyLove` | - |
| `7.6` Area 7 - Map 6 | `Witness_Mom` | Eagle Eye | `AnEyeforanEye` | `Area7Map6` |
| `7.10` Area 7 - Map 10 | `LavaBeetle_Mom` | Vicious McGrub | `SixLeggedShowdown` | `Area7Map10` |
| `8.1` Area 8 - Map 1 | `DracoLiche_Mom` | Fafnir | `VolatileFury` | `Area8Map1` |
| `8.5` Area 8 - Map 5 | `ArgusEye_Mom` | Cyclops | `BewareofthatBlindSpot` | `Area8Map5` |
| `8.11` Gaea's Gate | `FireStarter_Mom` | Vulcan | `Homestretch` | - |

Conditia de spawn a unui boss (`Map.as:834-864`): boss-ul apare **doar** daca nu este deja in
`HeroInfo.bossesKilled` **si** quest-ul lui `bossQuest` este activ in `HeroInfo.curQuests`. Deci bossii sunt
legati de lantul de quest-uri, iar fara quest boss-ul pur si simplu nu exista pe harta.

Sangele de titan este **loot 100%** al boss-ului (`Enemies/BlueBeetle_Mom.as:36`,
`Enemies/LavaBeetle_Mom.as:34`). Ridicarea lui seteaza flag-ul `HeroInfo.hasBloodOfX` (`Hero_2.as:973-995`).

Mecanism de siguranta: daca boss-ul este deja in `HeroInfo.bossesKilled` dar poarta nu este in
`HeroInfo.gatesUnlocked` (de ex. sangele a fost pierdut), la reintrarea in harta sangele este re-plasat pe
tile-ul boss-ului (`Map.as:658-686`, apelat din `Map.as:552-604`), cu coordonate hardcodate `[row][col]`:

| Harta | Boss | Item | Coordonate in cod (`[row][col]`) |
|---|---|---|---|
| `Area1.Map8` | `BlueBeetle_Mom` | `BloodOfCrius` | `18, 9` (`Map.as:560`) |
| `Area3.Map11` | `PoisonBeetle_Mom` | `BloodOfOceanus` | `10, 20` (`Map.as:567`) |
| `Area7.Map10` | `LavaBeetle_Mom` | `BloodOfCronus` | `14, 19` (`Map.as:574`) |
| `Area4.Map18` | `Revanent_Mom` | `BloodOfIapetus` | `17, 19` (`Map.as:581`) |
| `Area8.Map11` | `FireStarter_Mom` | `BloodOfGaea` | `7, 26` (`Map.as:588`) |
| `Area6.Map15` | `HellHound_Mom` | `BloodOfCoeus` | `14, 17` (`Map.as:595`) |
| `Area5.Map14` | `GilaMonster_Mom` | `BloodOfHyperion` | `15, 12` (`Map.as:602`) |

### 9.4. Itemele unice de harta (`mapItems`)

8 iteme, fiecare pe o singura harta, indexate `[x, y, Clasa]`; sunt plasate cu `addLoot(..., true)`
(`Map.as:494`), ceea ce seteaza `lootMapItem = true` (`Tile.as:309-313`). La ridicare, itemul este scris in
`HeroInfo.mapItems` (`Tile.as:331-335`) si verificat la fiecare build (`Map.as:483-491`), deci **nu mai apare**
niciodata dupa ridicare.

| Harta | Item | Tile (x,y) |
|---|---|---|
| `2.7` Area 2 - Map 7 | `OldKnightsMemento` | 34,6 |
| `3.6` Area 3 - Map 6 | `SorcerersSapphire` | 2,19 |
| `3.8` Area 3 - Map 8 | `GaeaSeed` | 19,3 |
| `4.19` Area 4 - Map 19 | `SealOfMagi` | 17,4 |
| `6.13` Area 6 - Map 13 | `GorgonsBlood` | 34,8 |
| `7.8` Area 7 - Map 8 | `NecromancerHeart` | 3,8 |
| `7.11` Area 7 - Map 11 | `BeetleGodEssence` | 5,8 |
| `8.4` Area 8 - Map 4 | `AngelsTear` | 2,13 |

### 9.5. Forje (`mapForges`)

Indexate `[x, y, [[ingredient1, cantitate], [ingredient2, cantitate], [rezultat]]]`
(`Tile.setForge`, `Tile.as:430-438`). 8 forje, fiecare pe o harta cu nume:

| Harta | Forja | Reteta |
|---|---|---|
| `3.5` | Forge of the Nymphs | 1 `OldKnightsMemento` + 1 `Round` -> `Warrior` (shield) |
| `3.12` | Mnemosyne's Forge | 1 `SorcerersSapphire` + 1 `Regal` -> `Scholar` |
| `4.4` | Phoebe's Forge | 1 `SealOfMagi` + 1 `WizardRod` -> `Magi` |
| `5.10` | Theia's Forge | 1 `GorgonsBlood` + 1 `Rusted` -> `CursedKris` |
| `6.8` | Forge of Tethys | 1 `AngelsTear` + 1 `PeaceBaton` -> `PaladinMace` |
| `7.3` | Rhea's Forge | 1 `Vindicator` + 1 `PaladinMace` -> `MorningStar` |
| `8.3` | Forge of Themis | 1 `NecromancerHeart` + 1 `ImpBranch` -> `Deadwood` |
| `8.10` | Forgotten Forge | 1 `BeetleGodEssence` + 1 `Blast` -> `BeetleGod` |

### 9.6. Statui (`mapStatues`) - 16, dau talismane

| Harta | Statuie | Item dat | Prop nou |
|---|---|---|---|
| `4.2` | `Paladin4_2` | `PaladinTalisman` | `IdolPaladinOff.png` |
| `4.7` | `Golem4_7` | `GolemTalisman` | `IdolGolemOff.png` |
| `4.12` | `Paladin4_12` | `PaladinTalisman` | `IdolPaladinOff.png` |
| `4.17` | `Golem4_17` | `GolemTalisman` | `IdolGolemOff.png` |
| `5.2` | `Paladin5_2` | `PaladinTalisman` | `IdolPaladinOff.png` |
| `5.6` | `Golem5_6` | `GolemTalisman` | `IdolGolemOff.png` |
| `5.11` | `Paladin5_11` | `PaladinTalisman` | `IdolPaladinOff.png` |
| `5.13` | `Golem5_13` | `GolemTalisman` | `IdolGolemOff.png` |
| `6.6` | `Saint6_6` | `SaintTalisman` | `IdolSaintOff.png` |
| `6.14` | `Minotaur6_14` | `MinotaurTalisman` | `IdolMinotaurOff.png` |
| `7.2` | `Saint7_2` | `SaintTalisman` | `IdolSaintOff.png` |
| `7.7` | `Minotaur7_7` | `MinotaurTalisman` | `IdolMinotaurOff.png` |
| `7.12` | `Minotaur7_12` | `MinotaurTalisman` | `IdolMinotaurOff.png` |
| `8.6` | `Saint8_6` | `SaintTalisman` | `IdolSaintOff.png` |
| `8.7` | `Minotaur8_7` | `MinotaurTalisman` | `IdolMinotaurOff.png` |
| `8.9` | `Saint8_9` | `SaintTalisman` | `IdolSaintOff.png` |

Mecanism: `Map.build` (`Map.as:370-399`) pune statuia doar daca nu e deja in `HeroInfo.statuesUnlocked`;
altfel pune direct `newPropName` (idolul stins). La interactiune, `Tile.removeStatue` (`Tile.as:462-473`) da
itemul si scrie noul prop in `curMapArr`.

### 9.7. Sigilii (`mapSigils`) - 15 panouri de quest-uri

Fiecare sigiliu are o lista de quest-uri (`Sigils/*.as`, ex. `Sigils/Area1Map12.as:20`) si un
`initSigil` care deschide interfata de quest-uri (`Sigils/Area1Map12.as:27-29`). Cand toate quest-urile din
lista sunt complete, la urmatorul build sigiliul este inlocuit cu `BaseSigilOff.png` (`Map.as:357-365`) si
`Interfaces/Quests.as:593` apeleaza `deactivateSigil` (`Tile.as:421-428`).

Sigilii: `1.5`, `1.12`, `2.5`, `3.2`, `3.9`, `4.3`, `4.10`, `4.13`, `5.12`, `6.2`, `6.9`, `7.1`, `7.9`,
`8.2`, `8.8` - aceleasi 14 harti care au si Teleport, plus `1.5` (prima poarta de sigiliu, care nu are
teleport).

### 9.8. Minerale (`mapMaterials`)

Format `[[Clasa, prag], ...]`, sortat crescator dupa prag (`Map.as:886`); selectia este "primul prag >
random(100)" (`Map.as:905-916`), deci pragurile sunt procente cumulative, cu fallback `IronOre`
(`Map.as:917-920`). Probabilitate per tile walkable liber: `random(2000) <= 2`, adica 0.1% (`Map.as:893-896`).
Spawn-ul este oprit global dupa spargerea unui minereu si repornit dupa `Game.materialRespawnTime = 60` s
(`Tile.as:396-397`, `Game.as:21-29`). Distributie: 4 harti au lista goala (`1.1`, `1.2`, `1.12`, `8.12`), 9 harti
(restul din Area 1) au doar `[[IronOre,100]]`, 8 harti (Area 2) au IronOre + `SapphireShard` (prag 12),
31 de harti au 4 minereuri (Area 3 cu 12/7/2, Area 4 cu 15/10/5) si 54 de harti au 5 minereuri
(`IronOre` 100 plus `SapphireShard`/`EmeraldShard`/`RubyShard`/`GoldOre`: 18/13/8/3 in Area 5-6,
30/20/10/5 in Area 7, 35/25/15/7 in Area 8).

### 9.9. Evenimente scriptate (`MapEvents/`, 10 fisiere, 1029 linii)

`Map.as:518-616` leaga direct evenimente de anumite harti:
`GameIntro` (`1.1`, prima intrare), `Area1Map2` (walk-in + tutorial baston), `Area1Map3`, `Area1Map4`
(doi inamici numiti, `MapEvents/Area1Map4.as`), `Area1Map5` (primul minereu + sigiliu), `Area1Map8`
(intalnirea cu boss-ul), `Area1Map12` (primul oras), `Area2Map5`, `Area3Map9`, plus `EndGame` pentru
`Area8.Map12` (`Movement.as:439-443`). Fiecare eveniment foloseste `GameIntro.introWalk = true`, care face
toate tile-urile walkable (`Movement.as:49-55`) pentru a forta mersul scriptat.

---

## 10. Limitari, bug-uri si cod mort observate

1. **Link duplicat**: `Maps/Area1/Map11.as:71` contine de doua ori intrarea
   `[[39,8],[39,9]] -> Maps.Area4.Map1`. Inofensiv (seteaza aceleasi valori de doua ori), dar e o eroare de
   date; arata ca `mapLinkArr` a fost generat de un tool.
2. **Inconsistenta la `breakable`**: `Map.as:258` trateaza `""` ca "fara tufis", `Map.as:290` trateaza doar
   `null`. O valoare `""` ar produce `breakable = true` cu prop gol.
3. **`break` prematur in bucla de iteme**: `Map.as:495` intrerupe bucla dupa primul item plasat, deci o harta
   cu 2 iteme in `mapItems` ar plasa doar unul. Azi fiecare harta are maximum 1.
4. **Campuri moarte in `Map`**: `spawnEnemies` (`Map.as:92`), `enemyTotal` (98), `bloodCount` (104),
   `curTownNum` (54), `curLevelNum` (56), `mapDropsArr` (70, doar initializat la 215),
   `charTileArr[][].hasCrate` (setat la `Map.as:286`, niciodata citit).
5. **Cod mort in `Movement`**: `findPath` (`Movement.as:599-653`, A* complet) si `getTileVars`
   (`Movement.as:702-724`) nu sunt apelate; inamicii folosesc mers lacom.
6. **Cod mort in `Tile`**: `shootThrough` (`Tile.as:48`), `loadExternalTile` (`Tile.as:167-177`).
   `loadExternalObject` (`Tile.as:207-221`) ruleaza doar pentru props-uri fara clasa embedata.
7. **Cale legata de editor**: `Tile.as:201` incarca `"Editor/images/objects/" + nume`, dovada ca datele
   hartilor provin dintr-un editor extern ale carui rezultate au fost compilate ca clase AS3.
8. **Cost de incarcare**: `Map.build` face pentru fiecare tile cate o parcurgere liniara a fiecarei liste
   optionale (`Map.as:295-438`); pentru o harta de 1200 tile-uri si 6 magazine sunt ~7200 comparatii, dar
   pentru hartile cu multe statui/sigilii costul creste proportional.
9. **Camera cu praguri magice**: `getFixX`/`getFixY` (`Map.as:939-969`) folosesc 7, 8, 4, 5, 3 - camera nu
   centreaza corect pe hartile mai mici de 17 tile-uri pe o axa.
10. **Coliziune doar pe 4 colturi**: `getMyCorners` (`Movement.as:23-87`) testeaza 4 puncte; un personaj mai
    lat decat un tile poate ocupa partial 2 tile-uri si totusi "trece" pe langa un colt.
11. **Minimap**: `changeTileType` insereaza noul tile la indexul 0 (`MiniMap.as:266`), deci ordinea de
    desenare nu respecta straturile (ground sub item); `resetTile` (`MiniMap.as:275-278`) readuce tile-ul la
    `miniMapTile_ground` chiar daca ar trebui sa fie iar `material`.
12. **Text cu encoding pierdut**: `Interfaces/Teleport.as:125` afiseaza `"G?"` in loc de simbolul monedei.
13. **`mapSigns` nefolosit**: suport complet in cod (`Map.as:339-351`, `Tile.as:450-454`,
    `Hero_2.as:650-654`), dar nici o harta nu declara `mapSigns`.
