// Tile world: loading a map, collision, rendering and map links.
import { TILE } from './data.js';
import { drawSprite, drawFull } from './assets.js';

export class World {
  constructor(data) {
    this.data = data;
    this.key = null;
    this.map = null;
    this.w = 0;
    this.h = 0;
    this._blocked = new Set();
  }

  load(key) {
    const map = this.data.maps[key];
    if (!map) throw new Error(`unknown map ${key}`);
    this.key = key;
    this.map = map;
    this.w = map.w;
    this.h = map.h;
    this._blocked = new Set();
    // mutable copies: gates remove props and open tiles at runtime
    this.propGrid = map.propGrid.map((row) => row.slice());
    this.walkGrid = map.walk.map((row) => row.slice());
    this.propOverride = new Map();
    this.breakGrid = map.breakGrid.map((row) => row.slice());
    return map;
  }

  inBounds(tx, ty) {
    return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h;
  }

  walkable(tx, ty) {
    if (!this.inBounds(tx, ty)) return false;
    return this.walkGrid[ty][tx] === 1;
  }

  // open a gate tile: drop the prop and make the tile walkable
  openGateAt(tx, ty) {
    if (!this.inBounds(tx, ty)) return;
    this.propOverride.set(ty * this.w + tx, null);
    this.walkGrid[ty][tx] = 1;
    this._blocked.delete(ty * this.w + tx);
  }

  // replace the prop image on a tile (statues become the "off" idol, gates disappear)
  setPropName(tx, ty, name) {
    if (!this.inBounds(tx, ty)) return;
    this.propOverride.set(ty * this.w + tx, name);
  }

  getPropOverride(tx, ty) {
    return this.propOverride.get(ty * this.w + tx);
  }

  setBlocked(tx, ty, on = true) {
    const id = ty * this.w + tx;
    if (on) this._blocked.add(id);
    else this._blocked.delete(id);
  }

  isBlocked(tx, ty) {
    return this._blocked.has(ty * this.w + tx);
  }

  breakableAt(tx, ty) {
    if (!this.inBounds(tx, ty)) return false;
    return this.breakGrid[ty][tx] >= 0;
  }

  breakTile(tx, ty) {
    if (!this.inBounds(tx, ty)) return;
    this.propOverride.set(ty * this.w + tx, null);
    this.walkGrid[ty][tx] = 1;
    this.breakGrid[ty][tx] = -1;
  }

  canWalk(tx, ty) {
    return this.walkable(tx, ty) && !this.isBlocked(tx, ty);
  }

  linkAt(tx, ty) {
    for (const link of this.map.links) {
      for (const t of link.tiles) {
        if (t[0] === tx && t[1] === ty) return link;
      }
    }
    return null;
  }

  tileName(tx, ty) {
    if (!this.inBounds(tx, ty)) return null;
    const idx = this.map.base[ty][tx];
    return idx >= 0 ? this.map.tiles[idx] : null;
  }

  propName(tx, ty) {
    if (!this.inBounds(tx, ty)) return null;
    if (this.propOverride.has(ty * this.w + tx)) return this.propOverride.get(ty * this.w + tx);
    const idx = this.propGrid[ty][tx];
    return idx >= 0 ? this.map.props[idx] : null;
  }

  render(ctx, cam, drawEntities) {
    const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const x1 = Math.min(this.w - 1, Math.ceil((cam.x + cam.w) / TILE) + 1);
    const y1 = Math.min(this.h - 1, Math.ceil((cam.y + cam.h) / TILE) + 1);

    ctx.fillStyle = '#0a0f14';
    ctx.fillRect(0, 0, cam.w, cam.h);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const name = this.tileName(tx, ty);
        const px = tx * TILE;
        const py = ty * TILE;
        if (!name || !drawFull(ctx, name, 1, px, py)) {
          ctx.fillStyle = '#123047';
          ctx.fillRect(px, py, TILE, TILE);
        }
      }
    }

    const props = [];
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const name = this.propName(tx, ty);
        if (!name) continue;
        props.push({ name, tx, ty, y: ty * TILE + TILE });
      }
    }
    props.sort((a, b) => a.y - b.y);
    for (const p of props) {
      drawSprite(ctx, p.name, 1, p.tx * TILE + TILE / 2, p.ty * TILE + TILE, { fallback: false });
    }

    if (drawEntities) drawEntities(ctx, cam, props);
    ctx.restore();
  }
}
