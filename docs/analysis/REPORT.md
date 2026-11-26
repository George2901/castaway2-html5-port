# Castaway 2 (SWF v1.26) - raport de reverse engineering

Data analizei: 2026-11-25. Autor joc: Likwid Games Ltd. (2009-2011). Toate afirmatiile de mai jos vin din codul decompilat din acest fisier, nu din documentatie externa.

## 1. Identitatea fisierului

| Proprietate | Valoare |
|---|---|
| Nume primit | castaway2PremiumErrorless_ae29d3e3.swf |
| Dimensiune / SHA-256 | 8.313.517 octeti / 6951aafa...a93697e |
| Format | CWS (zlib), SWF versiunea 10, Flash Player 10+ |
| Dupa decompresie | 10.417.428 octeti |
| Scena | 720x528, 30 fps, fundal alb |
| Metadata RDF | Adobe Flash Professional CS5; creat 2010-10-18; modificat 2011-06-03; titlu "Castaway 2"; autor Likwid Games Ltd. |
| Versiune joc | `1.26` (Main.as:29) |
| Tag-uri SWF | 22.244; un singur tag DoABC2 de 1.683.376 octeti; 1.939 de simboluri in SymbolClass |
| Cod | ActionScript 3, 2.540 clase, 90.443 linii decompilate |
| Protect | tag `Protect` prezent (fara parola); nu impiedica decompilarea |

Tag-urile `Protect` si `Metadata` sunt cele originale ale FLA-ului; jocul nu foloseste DRM, criptare de SWF sau incarcare de cod extern.

## 2. Ce s-a produs

Vezi [README.md](README.md) pentru comenzi. Pe scurt:

- `src/scripts/` - 2.540 fisiere `.as` cu nume reale de clase si pachete (fara obfuscation); variabilele locale apar ca `param1...` pentru ca numele lor nu exista in bytecode.
- `assets/` - 1.477 imagini, 43 MP3 + 1 WAV, 8 fonturi TTF, 299 texte, `symbolClass/symbols.csv` (maparea id-simbol -> clasa).
- `fla/game.fla` - FLA recompus (ZIP XFL, 89 MB, 6.856 fisiere), plus copia extrasa in `fla/`.
- `tags.txt`, `as3list.txt` - inventarul brut.
- `analysis-maps.md`, `analysis-combat.md`, `analysis-quests.md` - analize detaliate pe subsisteme, cu referinte `fisier:linie`.

## 3. Arhitectura codului

Pornire: `Main` (clasa document, `castaway2_fla.MainTimeline` ca timeline) -> `Preloader.init()` (`Main.as:54`) -> la `COMPLETE` `startup()` -> `gotoAndStop(3)` -> `frame4` -> `Main.beginGame()` (`Main.as:68`): `Sounds.init()`, `Combinations.setCraftCombinations()`, `TitleScreen.init()`.

Straturi:

| Strat | Clase cheie |
|---|---|
| Boot / platforma | `Main`, `Preloader`, `Global`, `CPMStar.AdLoader` |
| Titlu / save UI | `TitleScreen`, `Interfaces.TitleLoad`, `Interfaces.Load`, `Interfaces.Save` |
| Lume | `Map`, `Tile`, `Movement`, `Maps.Area1..Area8.Map*` (106 clase), `MapEvents.*`, `Gates.*` |
| Entitati | `Character` (baza), `Hero_2`/`Hero`, `Enemy`, `Pet`, `Projectile`, `Attack` |
| Progresie | `HeroInfo`, `PetInfo`, `Eggs`, `Quest`, `Quests.*` (78), `Crafting.Combinations` |
| UI joc | `Interface` + `Interfaces.*` (35 clase): inventar, crafting, questuri, stats, skills, store, inn, stable, teleport, world map |
| Timp / efecte | `Time`, `Notifications`, `Effects.*`, `nightOverlay` |
| Librarii terte | `com.greensock.*` (TweenLite/TweenMax/TweenNano), `fl.controls`/`fl.managers` (Flash CS5 UI components), `com.crypto.Hash` |

## 4. Sisteme de joc

### 4.1 Harta si miscarea

- Harta = clasa statica; `Map.mapRef` retine clasa hartii curente (`Map.as:165`, `getMap`).
- 106 harti in 8 zone: Area1 12, Area2 8, Area3 12, Area4 19, Area5 14, Area6 16, Area7 13, Area8 12. Total 114.982 tile-uri de teren.
- Patru matrice `[y][x]`: `mapBaseArr` (grafica de teren), `mapPropArr` (obiecte), `mapBreakableArr` (tufisuri/minerale), `mapWalkableArr` (coliziune). Liste de obiecte indexate `[x,y,...]`: `mapStores`, `mapGates`, `mapItems`, `mapLinkArr`; entitati: `mapCharArr`, `mapEnemyArr` (`[Clasa,x,y]`), `mapPetArr`.
- Tile 48x48 px; fereastra desenata 17x17 tile-uri (`Map.as:136-142`), camera centrata pe erou cu clamp la marginile hartii.
- Tranzitii intre harti prin `linkTile` pe tile (247 grupuri, 765 tile-uri); autosave la schimbarea hartii (`Map.as:506`).
- 1044 inamici plasati, 15 bossi (apar doar cat timp questul lor e activ), 14 puncte de teleport (cost `(|delta zona|+1)*75` gold), 8 forje, 16 statui (talismane), 15 sigilii de questuri.
- Zona 8 este finala; `Area8.Map12` nu are link de iesire.

### 4.2 Lupta si statistici

Formule extrase din cod (detalii si tabele in `analysis-combat.md`):

- Damage fizic: `ceil((0.9+0/0.1/0.2 random) * (A-D) * crit * atkPower)`; erou vs inamic `A = STR + 1.5*weapSTR`, `D = DEF`; inamic vs erou `A = 1.2*STR + 1.75*weapSTR`. Minim 1 (`Attack.as:496-526`).
- Damage magic: erou `1.35*MAG - DEF`, inamic `MAG - DEF`; cu Arcane Pin x1.1, cu Ring of Might x1.1 la fizic.
- Critic: sansa 10% sau `weapon.critPercentage`, multiplicator 1.5; atacurile cu otrava nu criticeaza.
- Evaziune: baza 10/20 + AGI tinta - AGI atacator; +40 cu Boost; tinta stunned/frozen nu evita.
- HP max = `DEF*10`, MP max = `MAG*4`; regen `+round(AGI/2)` HP/10s si `+round(AGI/4)` MP/15s.
- EXP necesar: `22*lvl^2 + 40`; un kill da `lvl*7` EXP (x3 boss). Level up: +3 puncte atribut, +1 skill, HP/MP plin.
- Eroul nu primeste automat statistici la nivel, doar puncte; inamicii/pet-ii primesc `stat + lvl*rate`.
- Statusuri: poison (1 tic/s), stun 10s (Shield Bash) / 3s (Lightning), freeze 8-10s, slow 10s, boost 30s.

### 4.3 Iteme, crafting, pets

- Inventar: 4 categorii (echipament, iteme, materiale, premium) x 28 sloturi; limita de greutate `round(STR*15 + lvl*2 + 50)`.
- Continut: 42 iteme, 34 arme (sabii, cutite, bete, maciuce, aruncate, pumni), 28 armuri (4 sloturi x 7 seturi), 6 scuturi, 5 accesorii, 26 materiale, 21 spell-uri, 45 clase de inamici.
- Crafting: 69 retete cu exact 2 ingrediente, potrivire exacta, fara sansa de esec (`Crafting/Combinations.as`).
- Pets: ou cu 3% drop de la inamici non-boss, clocire `lvl*4` minute, 3 temperamente (passive/assist/aggressive), reinviere cu 1 Pet Blood + `lvl*30` gold.

### 4.4 Questuri si progresie

- 78 questuri (77 in `masterQuestList`): 44 kill, 34 craft. Acceptare la sigiliu, predare la sigiliu; recompense iteme/EXP/gold (total 11.635 EXP, 8.405 gold).
- Lant titanic: Crius (Area1-Map9) -> Oceanus (Area1-Map11) -> Hyperion (Area3-Map10) -> Iapetus (Area4-Map9) -> Coeus (Area6-Map16) -> Cronus (Area7-Map13) -> Gaea (Area8-Map11). Fiecare boss lasa sangele care deschide poarta titanului urmator.
- Final: iesirea din Area8-Map11 cheama `EndGame.init` (dialog Aestraea, butoane Return/Depart), fara reset de save.
- Tutoriale: 22 flaguri `Intro*` in `HeroInfo`, resetate la joc nou, salvate si restaurate.

### 4.5 Timp

`Time.curTime` in ore (0-24), pas de 0.25 ora la 30 secunde (`Time.as:66-83`), deci o zi de joc dureaza 48 de minute reale. Noaptea se aplica overlay; timpul se salveaza in save.

## 5. Save game

- SharedObject-uri: `c2Save0`, `c2Save1`, `c2Save2` (3 sloturi) si `c2SaveAuto` (autosave la schimbarea hartii).
- Fiecare valoare se scrie ca pereche `[valoare, Hash.SHA1(String(valoare) + "LikwidSaltShabadoo")]` (`Game.as:78-215`, `Game.as:416-420`). Nu exista criptare, doar checksum.
- La load, 73 de campuri sunt verificate; orice nepotrivire seteaza `Load.badLoad` (`Load.as:52-58`, `Game.as:422-428`). Daca `badLoad` e true, jocul afiseaza "ERROR: This saved game file has been edited by an un-authorized source. Nice try :)" si nu continua incarcarea hartii (`Load.as:140-146`).
- Consecinta: un save editat este acceptat daca se recalculeaza SHA1-ul cu sarea cunoscuta pentru fiecare camp modificat. Nu e nevoie de reverse engineering suplimentar.
- Campuri: nume, gold, lvl, HP/MP/EXP, STR/DEF/AGI/MAG, puncte, inventare (4x28), echipament, quick slots, questuri curente/terminate, teleport-uri, statui, oua, pets, harta si coordonate, timp, 22 flaguri de tutorial, 7 flaguri de sange titanic.

## 6. Particularitati ale acestui build ("PremiumErrorless")

Codul arata clar ca build-ul a fost adaptat fata de varianta online:

1. Continutul premium se acorda automat la joc nou: `HeroInfo.addPremiumContent()` este apelat neconditonat in `TitleScreen.as:363`. Functia da 7 iteme premium (Ring of Might, Fortune Medallion, Sprint Boots, Arcane Pin, Ice Shoes, Boomerang, ou Skull Pixie) si 2000 gold (`HeroInfo.as:181-191`).
2. Butonul de cumparare premium nu este folosit: `TitleScreen.addBuypremiumMC()` nu are niciun apel; la fel `addPremiumTitle()`.
3. Integrarea Kongregate nu ruleaza: `Main.loadAPI()` nu este apelata nicaieri (`Main.as:53-71`).
4. Reclamele CPMStar nu se incarca: `Preloader.initAd()` nu este apelata; `showAd`, `siteLocked`, `showUpsell` sunt calculate dar nefolosite (`Preloader.as:29-48`, `189`).
5. Site lock-ul pe kongregate.com nu blocheaza nimic (`Preloader.as:131-148`).
6. Urme de debug in `HeroInfo`: nume implicit "LikwidGames", lvl 5, gold 22220, 20 skill points, echipament Golem complet, lista `curQuests` malformata (10 intrari SoftensTheBlows). Sunt valori de test ale dezvoltatorului, suprascrise la joc nou prin `resetHeroStats()` (`TitleScreen.as:283-363`).

## 7. Cum se modifica si se recompileaza

1. GUI: `tools/jdk21/Contents/Home/bin/java -jar tools/ffdec/ffdec.jar`, deschizi `rev/game.swf`, editezi scriptul in editor, apoi Save (rescrie SWF-ul, pastrand compresia).
2. FLA: `rev/fla/game.fla` se poate deschide in Adobe Animate CS6+ (exportat din CS5); are biblioteca, simbolurile si scripturile.
3. Linie de comanda: `-replace` pentru inlocuirea de date/imagini/sunete, apoi `-compress` pentru CWS.
4. Modificari tipice: valori in `HeroInfo.as` (gold, HP), formule in `Attack.as`/`Character.as`, retete in `Crafting/Combinations.as`, harti in `Maps/Area*/Map*.as`, texte in `assets/texts` sau direct in FLA.

Atentie: `Protect` blocheaza importul in Flash IDE, dar nu si editarea cu FFDec; dupa modificare poti scoate tag-ul `Protect` din GUI (Tools > Remove tag) daca vrei sa importi in Animate.

## 8. Limite

- Decompilarea nu reda sursa originala: numele variantelor locale si structura unor `if/while` difera de FLA-ul scris de autor; logica si valorile sunt corecte (bytecode-ul este executat de AVM2).
- Unele simboluri grafice (bitmap-uri vectorizate, shape-uri) sunt reconstruite; FLA-ul nu este bit-identic cu cel al autorului.
- `castaway2_fla/*.as` sunt clasele de simboluri generate de Flash (timeline-uri), nu cod scris de mana.
- Nu am rulat jocul in acest pas; concluziile sunt statice, din cod si date.

## 9. Continutul e protejat prin copyright

Codul, grafica, sunetul si textele apartin Likwid Games Ltd. Fisierul si extractiile sunt pentru uz personal (analiza, invatare, modare locala); redistribuirea nu este permisa fara acordul autorului.
