#!/usr/bin/env python3
"""Extract Castaway 2 data from decompiled AS3 sources into JSON for the HTML5 port."""
import json
import os
import re
import sys

SRC = "/Users/cdr/Documents/castaway2/rev/src/scripts"
OUT = "/Users/cdr/Documents/castaway2/port/public/data"
SPRITES = "/Users/cdr/Documents/castaway2/rev/sprites"

IDENT_RE = re.compile(r"[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*")
NUM_RE = re.compile(r"-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?")


class Parser:
    def __init__(self, s, i):
        self.s = s
        self.i = i

    def ws(self):
        s, i = self.s, self.i
        while i < len(s):
            c = s[i]
            if c in " \t\r\n,":
                i += 1
            elif s.startswith("//", i):
                j = s.find("\n", i)
                i = len(s) if j < 0 else j + 1
            elif s.startswith("/*", i):
                j = s.find("*/", i)
                i = len(s) if j < 0 else j + 2
            else:
                break
        self.i = i

    def value(self):
        self.ws()
        s, i = self.s, self.i
        if i >= len(s):
            raise ValueError("eof")
        c = s[i]
        if c == "[":
            return self.array()
        if c == '"':
            j = i + 1
            out = []
            while j < len(s):
                ch = s[j]
                if ch == "\\":
                    nxt = s[j + 1]
                    out.append({"n": "\n", "t": "\t", "r": "\r", '"': '"', "\\": "\\", "/": "/"}.get(nxt, nxt))
                    j += 2
                    continue
                if ch == '"':
                    self.i = j + 1
                    return "".join(out)
                out.append(ch)
                j += 1
            raise ValueError("unterminated string")
        m = NUM_RE.match(s, i)
        if m and (c.isdigit() or c == "-"):
            self.i = m.end()
            txt = m.group(0)
            return float(txt) if ("." in txt or "e" in txt or "E" in txt) else int(txt)
        if s.startswith("new", i):
            j = i + 3
            while j < len(s) and s[j] in " \t\r\n":
                j += 1
            m = IDENT_RE.match(s, j)
            if m:
                j = m.end()
                while j < len(s) and s[j] in " \t\r\n":
                    j += 1
                if j < len(s) and s[j] == "(":
                    p = Parser(s, j + 1)
                    out = []
                    while True:
                        p.ws()
                        if p.i < len(s) and s[p.i] == ")":
                            p.i += 1
                            self.i = p.i
                            return out
                        out.append(p.value())
                self.i = j
                return None
        m = IDENT_RE.match(s, i)
        if m:
            self.i = m.end()
            name = m.group(0)
            if name == "true":
                return True
            if name == "false":
                return False
            if name == "null":
                return None
            return name
        raise ValueError("unexpected %r at %d" % (c, i))

    def array(self):
        assert self.s[self.i] == "["
        self.i += 1
        out = []
        while True:
            self.ws()
            if self.i < len(self.s) and self.s[self.i] == "]":
                self.i += 1
                return out
            out.append(self.value())


def field(src, name):
    """Parse `public static var <name> ... = <literal>` out of an .as file."""
    m = re.search(r"public\s+static\s+var\s+" + re.escape(name) + r"\s*:[^=;\n]{0,80}=", src)
    if not m:
        return None
    p = Parser(src, m.end())
    try:
        return p.value()
    except ValueError:
        return None



IMPORT_RE = re.compile(r"^\s*import\s+([A-Za-z0-9_.]+)\s*;", re.M)


def imports_of(src):
    """Short class name -> fully qualified class name for one .as file."""
    out = {}
    for m in IMPORT_RE.finditer(src):
        full = m.group(1)
        out[full.split(".")[-1]] = full
    return out


def resolve_ident(imports, name):
    if not isinstance(name, str):
        return name
    if "." in name:
        # already qualified (e.g. Materials.Plate); keep the canonical form
        return name
    return imports.get(name, name)


def resolve_array_items(imports, arr):
    if not isinstance(arr, list):
        return arr
    out = []
    for e in arr:
        if isinstance(e, list):
            out.append([resolve_ident(imports, e[0])] + e[1:])
        else:
            out.append(resolve_ident(imports, e))
    return out


def short_ident(x):
    """Store.showInterface -> store ; Maps.Area1.Map11 -> its last part."""
    if not isinstance(x, str):
        return x
    if "." in x:
        return x.split(".")[-1]
    return x


def norm_tile(x):
    if isinstance(x, str):
        return x[:-4] if x.endswith(".png") else x
    return None


MAP_IMPORTS = imports_of(open(os.path.join(SRC, "Map.as"), encoding="utf-8").read())


def load_maps():
    maps = {}
    for area in range(1, 9):
        d = os.path.join(SRC, "Maps", "Area%d" % area)
        for num in range(1, 30):
            p = os.path.join(d, "Map%d.as" % num)
            if not os.path.exists(p):
                continue
            src = open(p, encoding="utf-8", errors="replace").read()
            key = "Area%d/Map%d" % (area, num)
            base = field(src, "mapBaseArr") or [[]]
            prop = field(src, "mapPropArr") or [[]]
            brk = field(src, "mapBreakableArr") or [[]]
            walk = field(src, "mapWalkableArr") or [[]]
            h = len(base)
            w = len(base[0]) if h else 0
            names = []
            index = {}
            grid = []
            props = []
            pindex = {}
            pgrid = []
            brk_grid = []
            for y in range(h):
                row = []
                prow = []
                brow = []
                for x in range(w):
                    t = norm_tile(base[y][x]) if y < len(base) and x < len(base[y]) else None
                    if t is None:
                        row.append(-1)
                    else:
                        if t not in index:
                            index[t] = len(names)
                            names.append(t)
                        row.append(index[t])
                    pr = brk[y][x] if y < len(brk) and x < len(brk[y]) else None
                    if pr is None and y < len(prop) and x < len(prop[y]):
                        pr = prop[y][x]
                    pr = norm_tile(pr)
                    if pr is None:
                        prow.append(-1)
                    else:
                        if pr not in pindex:
                            pindex[pr] = len(props)
                            props.append(pr)
                        prow.append(pindex[pr])
                    brow.append(0)
                grid.append(row)
                pgrid.append(prow)
            break_names = []
            bindex = {}
            break_grid = []
            for y in range(h):
                brow = []
                for x in range(w):
                    b = brk[y][x] if y < len(brk) and x < len(brk[y]) else None
                    b = norm_tile(b)
                    if b is None:
                        brow.append(-1)
                    else:
                        if b not in bindex:
                            bindex[b] = len(break_names)
                            break_names.append(b)
                        brow.append(bindex[b])
                break_grid.append(brow)

            walk_grid = []
            for y in range(h):
                r = []
                for x in range(w):
                    r.append(1 if (y < len(walk) and x < len(walk[y]) and walk[y][x]) else 0)
                walk_grid.append(r)

            links = []
            for group in (field(src, "mapLinkArr") or []):
                target = group[1]
                links.append({
                    "map": target[0].replace("Maps.", "").replace(".", "/"),
                    "x": target[1], "y": target[2],
                    "tiles": [[t[0], t[1]] for t in group[0]],
                })

            imp = imports_of(src)
            imp.update({k: v for k, v in MAP_IMPORTS.items() if k not in imp})
            forges = []

            stores = []
            for s in (field(src, "mapStores") or []):
                raw = s[2] if isinstance(s[2], str) else ""
                kind = raw.split(".")[-2] if "." in raw else raw
                arg = None
                if len(s) > 3 and isinstance(s[3], list):
                    arg = short_ident(s[3][1]) if len(s[3]) > 1 else None
                stores.append({"x": s[0], "y": s[1], "kind": kind, "arg": arg})

            gates = [{"x": g[0], "y": g[1], "cls": short_ident(g[2])} for g in (field(src, "mapGates") or [])]
            statues = [{"x": s[0], "y": s[1], "cls": short_ident(s[2])} for s in (field(src, "mapStatues") or [])]
            sigils = [{"x": s[0], "y": s[1], "cls": short_ident(s[2])} for s in (field(src, "mapSigils") or [])]
            for s in (field(src, "mapForges") or []):
                rec = s[2] if len(s) > 2 else None
                if isinstance(rec, list) and len(rec) >= 3:
                    forges.append({
                        "x": s[0], "y": s[1],
                        "need": [[resolve_ident(imp, r[0]), r[1]] for r in rec[:2]],
                        "result": [resolve_ident(imp, rec[2][0]), rec[2][1] if len(rec[2]) > 1 else 1],
                    })
            items = [{"x": s[0], "y": s[1], "item": resolve_ident(imp, s[2])} for s in (field(src, "mapItems") or [])]
            raw_e = field(src, "mapEnemyArr") or []
            enemies = [[str(e[0]).split(".")[-1], e[1], e[2]] for e in raw_e
                       if isinstance(e, list) and len(e) >= 3 and isinstance(e[1], (int, float))]
            raw_m = field(src, "mapMaterials") or []
            materials = [[resolve_ident(imp, m[0]), m[1] if len(m) > 1 else 100] for m in raw_m if isinstance(m, list) and m]
            spawn = field(src, "mapCharArr") or [0, 0]
            pet_spawn = field(src, "mapPetArr")
            maps[key] = {
                "area": area, "num": num,
                "name": field(src, "mapName"),
                "announce": bool(field(src, "announceMapName")),
                "wmc": field(src, "worldMapCoordinates"),
                "w": w, "h": h,
                "tiles": names, "base": grid,
                "props": props, "propGrid": pgrid,
                "walk": walk_grid,
                "breakTiles": break_names, "breakGrid": break_grid,
                "links": links,
                "stores": stores, "gates": gates, "statues": statues, "sigils": sigils,
                "forges": forges, "items": items, "enemies": enemies,
                "materials": materials,
                "spawn": spawn,
                "petSpawn": pet_spawn,
            }
    return maps


ITEM_DIRS = ["Items", "Materials", "Accessories", "Armor", "Shields", "Weapons", "Spells"]
ITEM_FIELDS = ["itemName", "itemDesc", "itemWeight", "itemValue", "itemCategory", "stackable",
               "equipmentType", "statSTR", "statDEF", "statAGI", "statMAG", "classification",
               "delayTime", "critPercentage", "stunPercentage", "stunTime", "healAmt", "manaAmt",
               "recoilAmt", "itemIco", "targeted", "friendly", "tileGraphic", "hitCount"]


def load_items():
    items = {}
    for d in ITEM_DIRS:
        root = os.path.join(SRC, d)
        for cur, _, files in os.walk(root):
            for f in files:
                if not f.endswith(".as"):
                    continue
                path = os.path.join(cur, f)
                src = open(path, encoding="utf-8", errors="replace").read()
                if "itemName" not in src:
                    continue
                cls = f[:-3]
                rec = {"cls": cls}
                for fld in ITEM_FIELDS:
                    v = field(src, fld)
                    if v is not None:
                        rec[fld] = v
                rec["pkg"] = os.path.relpath(cur, SRC).replace(os.sep, ".")
                rec["category"] = (rec.get("pkg", "").split(".")[0])
                rec["cls"] = cls
                rec["key"] = (rec["pkg"] + "." + cls) if rec["pkg"] != "." else cls
                items[rec["key"]] = rec
    return items


ENEMY_FIELDS = ["lvl", "STR", "STR_Rate", "DEF", "DEF_Rate", "AGI", "AGI_Rate", "MAG", "MAG_Rate",
                "weapSTR", "charName", "species", "charSpeed", "aggro", "helpOthers", "fightBack",
                "shoots", "flies", "dropsEgg", "meleeAttack", "meleeDelay", "eggIcon", "eggHatchTime",
                "spriteName", "isBoss", "bossQuest", "loot", "shootAttack", "attackRange", "scale"]


def load_enemies():
    out = {}
    root = os.path.join(SRC, "Enemies")
    for cur, _, files in os.walk(root):
        for f in files:
            if not f.endswith(".as"):
                continue
            src = open(os.path.join(cur, f), encoding="utf-8", errors="replace").read()
            cls = f[:-3]
            rec = {"cls": cls}
            for fld in ENEMY_FIELDS:
                v = field(src, fld)
                if v is not None:
                    rec[fld] = v
            if "lvl" not in rec:
                continue
            imp = imports_of(src)
            if isinstance(rec.get("loot"), list):
                rec["loot"] = [[resolve_ident(imp, e[0]), e[1]] if isinstance(e, list) else e for e in rec["loot"]]
            out[cls] = rec
    return out


QUEST_FIELDS = ["questName", "questDesc", "preReqQuest", "preReqLvl", "questType", "questCraft",
                "questItem", "questEnemy", "questRewards", "questEXP", "highlightedQuest", "questGold"]


def load_quests():
    out = {}
    root = os.path.join(SRC, "Quests")
    for f in sorted(os.listdir(root)):
        if not f.endswith(".as"):
            continue
        src = open(os.path.join(root, f), encoding="utf-8", errors="replace").read()
        cls = f[:-3]
        rec = {"cls": cls}
        imp = imports_of(src)
        for fld in QUEST_FIELDS:
            v = field(src, fld)
            if v is not None:
                rec[fld] = v
        for fld in ("questCraft", "questItem", "questRewards", "questEnemy"):
            if isinstance(rec.get(fld), list):
                rec[fld] = [[resolve_ident(imp, e[0])] + e[1:] if isinstance(e, list) else e for e in rec[fld]]
        out[cls] = rec
    master = field(open(os.path.join(SRC, "Quest.as"), encoding="utf-8").read(), "masterQuestList") or []
    return {"quests": out, "master": [short_ident(m) for m in master]}


def load_recipes():
    src = open(os.path.join(SRC, "Crafting", "Combinations.as"), encoding="utf-8", errors="replace").read()
    imp = imports_of(src)
    out = []
    for m in re.finditer(r"craftCombinations\.push\(", src):
        try:
            p = Parser(src, m.end())
            val = p.value()
        except ValueError:
            continue
        out.append({"result": [resolve_ident(imp, val[0][0]), val[0][1]],
                    "ingredients": [[resolve_ident(imp, i[0]), i[1]] for i in val[1]]})
    return out


def load_gates():
    gates = {}
    root = os.path.join(SRC, "Gates")
    for f in sorted(os.listdir(root)):
        if not f.endswith(".as"):
            continue
        src = open(os.path.join(root, f), encoding="utf-8", errors="replace").read()
        cls = f[:-3]
        imp = imports_of(src)
        gates[cls] = {
            "cls": cls,
            "gateName": field(src, "gateName"),
            "keyItem": resolve_ident(imp, field(src, "keyItem")),
            "newPropName": field(src, "newPropName"),
            "msg": field(src, "msg"),
        }
    return gates


def load_stores():
    out = {}
    root = os.path.join(SRC, "Stores")
    for f in sorted(os.listdir(root)):
        if not f.endswith(".as"):
            continue
        src = open(os.path.join(root, f), encoding="utf-8", errors="replace").read()
        imp = imports_of(src)
        arr = field(src, "itemArr") or []
        cats = []
        for cat in arr:
            if isinstance(cat, list) and len(cat) == 2:
                cats.append({"name": cat[0], "items": [resolve_ident(imp, it) for it in cat[1]]})
        out[f[:-3]] = {"cls": f[:-3], "categories": cats}
    return out


def load_statues():
    out = {}
    root = os.path.join(SRC, "Statues")
    for f in sorted(os.listdir(root)):
        if not f.endswith(".as"):
            continue
        src = open(os.path.join(root, f), encoding="utf-8", errors="replace").read()
        imp = imports_of(src)
        name = field(src, "newPropName")
        out[f[:-3]] = {
            "cls": f[:-3],
            "item": resolve_ident(imp, field(src, "itemObj")),
            "newPropName": (name[:-4] if isinstance(name, str) and name.endswith(".png") else name),
        }
    return out


SKILL_DIRS = [("Attacks", "attack"), ("Spells", "spell")]
SKILL_FIELDS = ["atkName", "atkDesc", "atkPower", "cooldown", "atkType", "projectile", "recoilAmt",
                "stunAmt", "freezeAmt", "poisonAmt", "poisonTime", "MP", "pointsNeeded", "atkIco",
                "targeted", "friendly", "shake", "manaAmt", "healAmt"]


def load_skills():
    out = {}
    for folder, kind in SKILL_DIRS:
        root = os.path.join(SRC, folder)
        for f in sorted(os.listdir(root)):
            if not f.endswith(".as"):
                continue
            src = open(os.path.join(root, f), encoding="utf-8", errors="replace").read()
            rec = {"cls": f[:-3], "kind": kind}
            for fld in SKILL_FIELDS:
                v = field(src, fld)
                if v is not None:
                    rec[fld] = v
            if "projectile" in rec:
                pv = rec["projectile"]
                if pv is True or pv is False or pv is None or str(pv) in ("True", "False", "None"):
                    rec.pop("projectile", None)
                else:
                    rec["projectile"] = str(pv).split(".")[-1]
            out[f[:-3]] = rec
    return out


EVENT_MAPS = {
    "GameIntro": "Area1/Map1",
    "Area1Map2": "Area1/Map2",
    "Area1Map3": "Area1/Map3",
    "Area1Map4": "Area1/Map4",
    "Area1Map5": "Area1/Map5",
    "Area1Map8": "Area1/Map8",
    "Area1Map12": "Area1/Map12",
    "Area2Map5": "Area2/Map5",
    "Area3Map9": "Area3/Map9",
    "EndGame": "Area8/Map11",
}


def load_dialogues():
    """Every Dialogue.showDialogue([...]) call, flattened per event class."""
    out = {}
    root = os.path.join(SRC, "MapEvents")
    for f in sorted(os.listdir(root)):
        if not f.endswith(".as"):
            continue
        src = open(os.path.join(root, f), encoding="utf-8", errors="replace").read()
        lines = []
        for m in re.finditer(r"Dialogue\.showDialogue\(", src):
            p = Parser(src, m.end())
            try:
                val = p.value()
            except ValueError:
                continue
            for line in val:
                if not isinstance(line, list) or len(line) < 2:
                    continue
                speaker = line[0]
                if speaker == "HeroInfo.charName":
                    speaker = "hero"
                lines.append([speaker, line[1]])
        cls = f[:-3]
        if not lines:
            continue
        out[cls] = {"cls": cls, "map": EVENT_MAPS.get(cls), "lines": lines}
    return out


def load_sigils():
    out = {}
    root = os.path.join(SRC, "Sigils")
    for f in sorted(os.listdir(root)):
        if not f.endswith(".as"):
            continue
        src = open(os.path.join(root, f), encoding="utf-8", errors="replace").read()
        imp = imports_of(src)
        quests = field(src, "sigilQuests") or []
        out[f[:-3]] = {
            "cls": f[:-3],
            "name": field(src, "sigilName") or "Sigil",
            "portrait": short_ident(field(src, "sigilPortrait")),
            "quests": [str(q).split(".")[-1] for q in quests if isinstance(q, str)],
        }
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    maps = load_maps()
    items = load_items()
    enemies = load_enemies()
    quests = load_quests()
    recipes = load_recipes()
    gates = load_gates()
    sigils = load_sigils()
    stores = load_stores()
    skills = load_skills()
    dialogues = load_dialogues()
    statues = load_statues()

    # image index: class name -> sprite directory (from ffdec sprite export names)
    sprites = {}
    pat = re.compile(r"^DefineSprite_(\d+)_(.+)$")
    for d in sorted(os.listdir(SPRITES)):
        m = pat.match(d)
        if not m:
            continue
        cls = m.group(2)
        sprites[cls] = d
        if cls.startswith("castaway2_fla."):
            short = cls[len("castaway2_fla."):]
            sprites.setdefault(short, d)
            sprites.setdefault(re.sub(r"_\d+$", "", short), d)
    json.dump({"maps": maps}, open(os.path.join(OUT, "maps.json"), "w"), separators=(",", ":"))
    json.dump(items, open(os.path.join(OUT, "items.json"), "w"), separators=(",", ":"))
    json.dump(enemies, open(os.path.join(OUT, "enemies.json"), "w"), separators=(",", ":"))
    json.dump(quests, open(os.path.join(OUT, "quests.json"), "w"), separators=(",", ":"))
    json.dump(recipes, open(os.path.join(OUT, "recipes.json"), "w"), separators=(",", ":"))
    json.dump(gates, open(os.path.join(OUT, "gates.json"), "w"), separators=(",", ":"))
    json.dump(sigils, open(os.path.join(OUT, "sigils.json"), "w"), separators=(",", ":"))
    json.dump(stores, open(os.path.join(OUT, "stores.json"), "w"), separators=(",", ":"))
    json.dump(statues, open(os.path.join(OUT, "statues.json"), "w"), separators=(",", ":"))
    json.dump(skills, open(os.path.join(OUT, "skills.json"), "w"), separators=(",", ":"))
    json.dump(dialogues, open(os.path.join(OUT, "dialogues.json"), "w"), separators=(",", ":"))
    json.dump(sprites, open(os.path.join(OUT, "sprites.json"), "w"), separators=(",", ":"))
    print("maps %d, items %d, enemies %d, quests %d, recipes %d, gates %d, sigils %d, sprite dirs %d" % (
        len(maps), len(items), len(enemies), len(quests["quests"]), len(recipes), len(gates), len(sigils), len(sprites)))
    for k in list(maps)[:2]:
        m = maps[k]
        print(k, m["w"], m["h"], len(m["links"]), len(m["enemies"]), m["spawn"])


if __name__ == "__main__":
    main()
