// Sprite loading and drawing. ffdec exported every symbol as DefineSprite_<id>_<class>/<frame>.png;
// the extraction step copied the symbols we need to img/sym/<class>/<n>.png and wrote manifest.json.
const images = new Map(); // class -> HTMLImageElement[]
const boxes = new Map(); // "class/n" -> {sx, sy, sw, sh}
let boxCanvas = null;
let boxCtx = null;

export function spriteCount() {
  return images.size;
}

export function hasSprite(cls) {
  return images.has(cls) && images.get(cls).length > 0;
}

function loadImage(src, attempts = 3) {
  return new Promise((resolve) => {
    let left = attempts;
    const tryLoad = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        left -= 1;
        if (left <= 0) { resolve(null); return; }
        setTimeout(tryLoad, 400 * (attempts - left));
      };
      img.src = src + (left < attempts ? `?retry=${attempts - left}` : '');
    };
    tryLoad();
  });
}

export async function loadSprites(manifest, onProgress) {
  const entries = Object.entries(manifest);
  const jobs = [];
  let done = 0;
  let total = 0;
  for (const [, count] of entries) total += count;
  const tick = () => {
    done += 1;
    if (onProgress && (done % 25 === 0 || done === total)) onProgress(done, total);
  };
  for (const [cls, count] of entries) {
    const frames = [];
    for (let i = 1; i <= count; i++) {
      const src = `./img/sym/${encodeURIComponent(cls)}/${i}.png`;
      const holder = new Image();
      frames.push(holder);
      const job = loadImage(src).then((img) => {
        if (img) {
          holder.src = img.src;
          return holder.decode().catch(() => null);
        }
        return null;
      }).then(tick);
      jobs.push(job);
    }
    images.set(cls, frames);
  }
  await Promise.all(jobs);
  boxCanvas = document.createElement('canvas');
  boxCtx = boxCanvas.getContext('2d', { willReadFrequently: true });
}

function box(cls, frame) {
  const key = `${cls}/${frame}`;
  let b = boxes.get(key);
  if (b) return b;
  const img = images.get(cls)?.[frame - 1];
  if (!img || !img.naturalWidth) return null;
  boxCanvas.width = img.naturalWidth;
  boxCanvas.height = img.naturalHeight;
  boxCtx.clearRect(0, 0, img.naturalWidth, img.naturalHeight);
  boxCtx.drawImage(img, 0, 0);
  let data;
  try {
    data = boxCtx.getImageData(0, 0, img.naturalWidth, img.naturalHeight).data;
  } catch {
    b = { sx: 0, sy: 0, sw: img.naturalWidth, sh: img.naturalHeight };
    boxes.set(key, b);
    return b;
  }
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) {
    b = { sx: 0, sy: 0, sw: 0, sh: 0 };
  } else {
    b = { sx: minX, sy: minY, sw: maxX - minX + 1, sh: maxY - minY + 1 };
  }
  boxes.set(key, b);
  return b;
}

// Draw a sprite so that its visible bottom-center sits on (x, y).
export function drawSprite(ctx, cls, frame, x, y, opt = {}) {
  const frames = images.get(cls);
  if (!frames || !frames.length) {
    if (opt.fallback !== false) {
      ctx.fillStyle = opt.fallbackColor || 'rgba(60,90,120,.85)';
      ctx.fillRect(x - 18, y - 30, 36, 30);
    }
    return;
  }
  const f = Math.min(frame, frames.length);
  const b = box(cls, f);
  const img = frames[f - 1];
  if (!b || !b.sw) return;
  const scale = opt.scale || 1;
  const flip = !!opt.flip;
  const w = b.sw * scale;
  const h = b.sh * scale;
  ctx.save();
  ctx.translate(x, y);
  if (opt.alpha !== undefined) ctx.globalAlpha = opt.alpha;
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, b.sx, b.sy, b.sw, b.sh, -w / 2, -h, w, h);
  ctx.restore();
}

export function spriteSize(cls, frame = 1) {
  const b = box(cls, frame);
  return b ? { w: b.sw, h: b.sh } : { w: 0, h: 0 };
}

export function frameCount(cls) {
  return images.get(cls)?.length || 0;
}

// Draw the full image frame without cropping, anchored at its top-left corner.
// Used for terrain tiles, whose 48x48 frame is exactly one tile.
export function drawFull(ctx, cls, frame, x, y) {
  const frames = images.get(cls);
  if (!frames || !frames.length) return false;
  const img = frames[Math.min(frame, frames.length) - 1];
  if (!img || !img.naturalWidth) return false;
  ctx.drawImage(img, x, y, img.naturalWidth, img.naturalHeight);
  return true;
}
