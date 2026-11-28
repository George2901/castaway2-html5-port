# Castaway 2 - port HTML5

Port independent al jocului Flash **Castaway 2: Isle of the Titans** (Likwid Games, 2011, SWF v1.26) catre HTML5 + Canvas2D, scris de la zero in JavaScript (ES modules, fara framework). Nu ruleaza SWF-ul si nu foloseste Ruffle: logica este rescrisa, iar continutul (106 harti, iteme, inamici, questuri, retete) este extras din sursele ActionScript 3 decompilate cu JPEXS Free Flash Decompiler.

## Ce include

- `port/` - jocul: motor Canvas2D, lume pe tile-uri, lupta, statusuri, spell-uri, inventar, crafting, pets, questuri, magazine, forje, statui, minerit, zi/noapte, world map, 3 sloturi de save + autosave
- `port/public/data/` - datele extrase: harti, iteme, inamici, questuri, retete, sigilii, porti, magazine, statui, skill-uri, dialoguri
- `port/public/img/` - 1126 clase de sprite (cadrele originale ale simbolurilor)
- `port/public/sfx/` - 36 efecte sonore si 3 piese
- `tools/extract/extract.py` - pipeline-ul care transforma sursele AS3 in JSON (parser de literali AS3, rezolvare de nume prin importuri)
- `docs/analysis/` - note de reverse engineering (harti, lupta, questuri)
- `docs/FIDELITY.md` - matricea de acoperire pe sisteme si golurile cunoscute

## Rulare

```sh
cd port && ./serve.sh     # http://127.0.0.1:8099
```

Merge cu orice server static pentru `port/public` (ES modules cer HTTP, nu `file://`).

Comenzi: WASD/sageti miscare, Space/click atac, E interactiune, 1-8 skill-uri, Z/X potiuni, I inventar, C crafting, Q questuri, K skill-uri, P stable, O save/load, M world map, U sunet, Esc inchide.

## Verificare

Suita Puppeteer din `tools/preview/` (12 scenarii: miscare, lupta, questuri, magazine, pets, spell-uri, minerit, save slots, dialoguri, bossi, world map, greutate) ruleaza fara erori de consola. Detalii in `docs/FIDELITY.md`.

## Drepturi

Codul jocului original, grafica, sunetul si textele apartin **Likwid Games Ltd.** Acest repo este pentru uz personal (analiza, invatare, modare locala) si nu redistribuie jocul original. Nu exista afiliere cu autorul.
