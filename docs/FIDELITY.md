# Castaway 2 port - stare si fidelitate

Ultima actualizare: 2026-11-28. Referintele `fisier:linie` trimit la sursele AS3 decompilate din `rev/src/scripts/` (nu sunt in repo).

## Ce este portat

| Sistem | Stare | Detalii |
|---|---|---|
| Harta si tile-uri | complet | 106 harti, 48x48 px, `mapBaseArr` / `mapPropArr` / `mapBreakableArr` / `mapWalkableArr`, camera cu clamp, tranzitii prin `mapLinkArr` (247 grupuri) |
| Miscare si coliziune | complet | WASD/sageti, coliziune pe tile-uri walkable, blocaje runtime pentru porti |
| Lupta melee | complet | formulele din `Attack.as`: factor 0.9/1.0/1.1, critice 1.5x, miss pe AGI, minim 1, targetare pe tip (erou/pet/inamic) |
| Proiectile | complet | arme ranged, spell-uri cu proiectil, inamici cu `shoots` (Fire Spit, Stun Stare etc.) |
| Spell-uri | complet pe arhetipuri | proiectil, targetate (Lightning/Freeze), heal, boost, arii (Fire Wall, Polar Burst, Miasma...) |
| Statusuri | complet | poison (tic pe secunda), stun, freeze, slow, boost; timpi din `Attacks/*.as` si `Spells/*.as` |
| Skill-uri | complet | 3 attacks + 17 spell-uri invatate cu puncte, quick slots 1-8, MP si cooldown |
| Statistici si nivelare | complet | HP=DEF*10, MP=MAG*4, EXP=22*lvl^2+40, +3 puncte atribut +1 skill pe nivel, ratele de inamici |
| Inventar si echipare | complet | 4 categorii, 28 sloturi, greutate `STR*15 + lvl*2 + 50`, bonusuri de echipament |
| Crafting | complet | toate cele 69 retete din `Crafting/Combinations.as` |
| Pets si oua | complet de baza | drop 3%, clocire `lvl*4` min, urmarire, lupta, EXP, moarte si revivare (1 Pet Blood + `lvl*30` gold) |
| Questuri | complet | 78 definite, 15 sigilii, acceptare/predare, progres kill/craft, recompense, lant verificat integral |
| Bossi | partial | 15, spawn doar cu questul activ, anunt, loot cu sange de titan; fara abilitati speciale de faza |
| Porti si chei | complet | 21 porti, chei din questuri si din acceptarea lui Beat the Bully |
| Magazine | complet | General Store, Blacksmith, vanzare la jumatate, Inn (`lvl*10`), Teleport (cost pe zone) |
| Forje | complet | 8 forje unice cu retete proprii |
| Statui si talismane | complet de baza | 16 statui, prop On->Off, talisman in inventar |
| Materiale si obiecte distructibile | complet de baza | noduri spawnate pe tile-uri walkable, sparte cu atacul; tufisuri cu drop |
| Timp si noapte | complet de baza | 0.25 h / 30 s, overlay noaptea, ceas in HUD |
| Dialoguri de poveste | complet | 10 evenimente, 46 replici, o singura data per event, flag in save |
| World map | complet de baza | harta originala, marker erou + teleporturi descoperite |
| Save/load | complet (format propriu) | 3 sloturi + autosave + migrare; nu e compatibil cu SharedObject original |
| Sunet | partial | 36 SFX si 3 piese exista; sunt legate doar evenimentele implementate |

## Ce lipseste sau e aproximativ

1. Animatii de mers/atac: eroul foloseste un cadru static pe directie, inamicii folosesc cele 4 cadre de directie; nu exista cicluri de mers sau atac.
2. Abilitati de boss: bossii folosesc atacul melee standard si trasul cu proiectile, fara faze sau atacuri speciale.
3. Tutoriale pas cu pas (miscare, craft, pets) si ecranul de nume in stilul original.
4. Calatoria prin click pe world map (acum doar teleport din piatra).
5. Respawn-ul materialelor dupa 60 s (acum se genereaza doar la intrarea in harta).
6. Sigilii dezactivate doar la terminarea tuturor questurilor din lista lor; nu exista notificari de tip "Quest unlocked".
7. Save-ul foloseste JSON local, nu formatul SharedObject + SHA1 cu sare al originalului.
8. Echilibrarea nu a fost jucata cap-coada de un om; e mostenita din date, dar fara tuning.

## Verificare automata

Scripturi Puppeteer in `tools/preview/` (ruleaza cu `PUPPETEER_CACHE_DIR=$PWD/.chrome node testN.js` dupa `port/serve.sh`):

- `test2` miscare, harta cu inamici, lupta, panouri
- `test4` questuri (acceptare, progres, predare) si poarta Crius
- `test5` persistenta questurilor la save/reload
- `test6` magazine, inn, teleport, forja, statui
- `test7` oua, pets, lupta pet, moarte si revivare
- `test8` skill-uri, proiectile, arma ranged, statusuri
- `test9` minerit, tufisuri, noapte, rate de stat
- `test10` sloturi de save
- `test11` dialoguri de intro si boss gating
- `test12` GateKey, spell-uri pe arii, sigiliu stins
- `test13` world map si lantul complet de 77 questuri
- `test14` greutate, inn, craft blocat de greutate

Toate ruleaza fara `pageerror` si fara raspunsuri HTTP 404 la ultima verificare.
