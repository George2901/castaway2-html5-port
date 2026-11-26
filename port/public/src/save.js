// Save games in localStorage: three manual slots plus an autosave slot.
// The original used SharedObject ("c2Save0..2" + "c2SaveAuto") with SHA1(value + salt) per field;
// the port keeps its own JSON format.
const PREFIX = 'castaway2-port-slot-';
export const SLOT_AUTO = 0;
export const SLOTS = [1, 2, 3];

function key(slot) {
  return `${PREFIX}${slot}`;
}

export function readSlot(slot) {
  try {
    const raw = localStorage.getItem(key(slot));
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && data.save ? data : null;
  } catch {
    return null;
  }
}

export function writeSlot(slot, save, auto = false) {
  try {
    localStorage.setItem(key(slot), JSON.stringify({ save, savedAt: Date.now(), auto }));
    return true;
  } catch {
    return false;
  }
}

export function listSaves() {
  const out = [];
  for (const slot of [SLOT_AUTO, ...SLOTS]) {
    const entry = readSlot(slot);
    out.push({ slot, entry });
  }
  return out;
}

export function latestSave() {
  let best = null;
  for (const { slot, entry } of listSaves()) {
    if (!entry) continue;
    if (!best || entry.savedAt > best.entry.savedAt) best = { slot, entry };
  }
  return best;
}

export function hasAnySave() {
  return listSaves().some((s) => s.entry);
}

export function deleteSlot(slot) {
  try {
    localStorage.removeItem(key(slot));
  } catch {
    /* ignore */
  }
}

// migrate the single-slot format used by the first build
export function migrateOldSave() {
  try {
    const raw = localStorage.getItem('castaway2-port-save-v1');
    if (!raw) return false;
    localStorage.setItem(key(1), JSON.stringify({ save: JSON.parse(raw), savedAt: Date.now() }));
    localStorage.removeItem('castaway2-port-save-v1');
    return true;
  } catch {
    return false;
  }
}

export function formatDate(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
