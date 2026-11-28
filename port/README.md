# Castaway 2 - port HTML5 (lucru in curs)

Port original, scris de la zero in JavaScript (ES modules, Canvas2D, fara framework), cu datele si grafica extrase din SWF-ul decompilat din `../rev/`. Nu ruleaza SWF-ul si nu foloseste Ruffle: motorul si logica sunt rescrise, iar continutul (106 harti, iteme, inamici, retete) este generat din sursele AS3.

## Rulare

```sh
./serve.sh          # http://127.0.0.1:8099
```

Sau orice server static pentru `port/public` (modulul ES cere HTTP, nu merge cu file://). Pe macOS poti dubla click pe `port/play.command`, care porneste serverul si deschide browserul.

Nu deschide `index.html` direct din Finder: browserul blocheaza modulele ES pe `file://` si ramane ecranul gol.

Verificare automata (headless Chrome, din radacina proiectului): `cd tools/preview && PUPPETEER_CACHE_DIR=$PWD/.chrome node test4.js` (questuri/porti) sau `test5.js` (save de questuri).

## Stare

Jucabil acum:

- 106 harti din 8 zone, teren si obiecte randate din sprite-urile originale (48x48 pe tile)
- miscare WASD/sageti, coliziune pe `mapWalkableArr`, camera cu clamp, tranzitii intre harti prin `mapLinkArr`
- inamici spawnati din `mapEnemyArr` (1044 pe toate hartile), AI simplu (wander, aggro, chase), atac
- lupta: formulele originale din `Attack.as` (damage fizic pe tip de tinta, critice 1.5x, miss pe AGI, minim 1)
- proiectile: arme ranged (Boomerang, Throwing Star, darts) trag cu proiectil, spell-urile cu proiectil (Fireball, Ice Shard, etc.) si inamicii cu `shoots` (Fire Spit, Stun Stare, Snake Lightning)
- statusuri: poison (tic pe secunda), stun, freeze, slow, boost, cu durata si efect pe miscare/atac
- skill-uri: 3 attacks + 17 spell-uri invatate cu puncte de skill (1 pe nivel), quick slots 1-8, mana si cooldown per skill; K deschide panoul
- spell-uri pe arii: Fire Wall, Ice Wall, Miasma, Thunder Dome, Polar Burst etc. lovesc zona din fata eroului, cu stun/freeze aplicate din datele originale
- chei de poarta: acceptarea questului Beat the Bully da GateKey (ca `Sigils.Area1Map5.giveKey`), iar cheile de zona vin din recompensele de quest
- sigilii terminate: cand toate questurile unui sigiliu sunt completate, prop-ul devine BaseSigilOff si nu mai raspunde la E
- EXP/level up (`22*lvl^2+40`, +3 puncte atribut), gold per kill (`lvl*1.75`, x4 boss)
- loot din tabelele `loot` ale inamicilor (procent cumulativ), drop-uri pe jos, pickup
- inventar (I), echipare arme/armuri, potiuni pe Z/X, puncte de atribut
- crafting (C): toate cele 69 retete, cu verificare de ingrediente
- HUD (HP/MP/EXP/gold), minimapa, banner de zona, texte plutitoare
- save/load in localStorage: 3 sloturi manuale + autosave (la schimbarea hartii si la 60 s), panou O, Continue din titlu incarca cel mai recent
- questuri: 78 definite, 15 sigilii, acceptare/predare la sigiliu, progres kill/craft, recompense (gold, EXP, iteme), jurnal pe Q
- porti: 21, blocate pana la cheia corespunzatoare (Blood of X, GateKey), deschidere cu E, tile-ul devine walkable si ramane deschis in save
- sunet: 36 SFX + 3 piese (musicTitle/musicGameplay), pornire la primul click, mute cu M
- magazine: General Store si Blacksmith (cumparare la pret intreg, vanzare la jumatate), Inn (odihna `lvl*10` gold, HP/MP plin), Teleport (puncte deblocate la vizitarea hartii, cost `(|delta zona|+1)*75`)
- forje: 8 forje unice cu retete proprii (ex. Round + Old Knight's Memento -> Warrior shield), consuma ingredientele si rezultatul intra in inventar
- statui: 16 statui de talisman, la interactiune dau talismanul si prop-ul devine idolul "off"
- minereuri: noduri de materiale spawnate pe tile-uri walkable (IronOre, SapphireShard etc.), sparte cu atacuri si colectate in inventar
- obiecte distructibile: tufisuri din `mapBreakableArr`, taiate cu atacul, cu sansa de ierburi sau gold
- ciclu zi/noapte: timp 0-24 cu overlay intunecat noaptea, ceas in HUD, 0.25 ore la 30 secunde ca in `Time.as`
- dialoguri de poveste: 10 evenimente (46 replici) extrase din `MapEvents`, afisate o singura data la intrarea in harta, cu flag salvat
- world map (M): harta originala a insulei, marker pentru erou si pentru punctele de teleport descoperite
- lant de questuri verificat automat: toate cele 77 de questuri din master list se pot accepta si termina in ordinea prerechizitelor
- bossi: 15 bossi, apar doar cat timp questul lor e activ, anunt "BOSS", sangele de titan cade din loot
- rate de stat pentru inamici: STR/DEF/AGI/MAG = baza + nivel * rata, ca in `Character.setStats`

Lipseste (urmatoarele etape, in ordinea prioritatii):

1. Abilitati speciale de boss si talismanele ca bonus pasiv
2. Respawn-ul materialelor si calatoria din world map (click pe marker)
3. Tutoriale pas cu pas (miscare, craft, pets) si ecranul de nume in stilul original
4. Animatii de mers/atac pe directii si sunet complet pentru toate evenimentele
5. Format de save apropiat de original (SharedObject cu SHA1 si sare)

## Structura

```
port/
  public/index.html      titlu, HUD overlay, panouri
  public/src/main.js     boot, input, loop, titlu, save hook
  public/src/game.js     stare joc, erou, inamici, camera, lupta, drop-uri
  public/src/world.js    harta, coliziune, randare teren/obiecte, link-uri
  public/src/assets.js   incarcare sprite-uri + decupare automata a marginilor
  public/src/combat.js   formulele de damage/EXP din AS3
  public/src/ui.js       HUD, minimapa, panouri inventar/crafting/questuri
  public/src/quests.js   questuri: disponibilitate, progres, recompense
  public/src/sounds.js   SFX + muzica (assets originale)
  public/src/data.js     incarcare JSON + aliasuri de iteme
  public/src/save.js     localStorage
  public/data/           maps.json, items.json, enemies.json, recipes.json, quests.json, gates.json, sigils.json, sounds.json
  public/img/sym/        ~1084 clase de sprite, 1299 cadre
```

Datele sunt generate de `../tools/extract/extract.py` din `../rev/src/scripts` (parseaza literalii AS3 si rezolva numele de clasa prin importuri, ca sa nu se amestece seturile de armura cu acelasi nume scurt).

## Fidelitate

Matrice completa pe sisteme, diferentele fata de original si lista de verificari automate: [docs/FIDELITY.md](../docs/FIDELITY.md).

- Formulele de lupta, EXP, HP/MP si nivelare sunt copiate din cod (`Attack.as`, `Character.as`).
- Hartile, tile-urile, obiectele, inamicii, itemele, retetele si questurile sunt datele reale ale jocului, nu inventate.
- Diferente fata de original: grafica de personaj este statica (fara animatii de mers/atac), inamicii nu au toate abilitatile de boss, ratele de stat ale inamicilor nu sunt inca aplicate, nu exista ciclu zi/noapte, world map sau dialoguri NPC; talismanele nu dau bonus pasiv, materialele nu respawn si obiectele de decor nu sunt distructibile.
- Sunetul foloseste fisierele originale, dar numai evenimentele implementate sunt legate la ele.
- Save-ul foloseste alt format decat SharedObject-ul original (`c2Save0..2` + SHA1 cu sare); save-urile Flash nu sunt compatibile.

Drepturile asupra continutului original (cod, grafica, sunet, texte) apartin Likwid Games Ltd. Portul este pentru uz personal.
