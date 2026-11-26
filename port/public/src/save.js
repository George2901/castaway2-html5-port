// Save games in localStorage. The original used SharedObject ("c2Save0..2" + "c2SaveAuto") with
// SHA1(value + "LikwidSaltShabadoo") per field; the port keeps its own JSON format for now.
const KEY = 'castaway2-port-save-v1';

export function hasSave() {
  try {
    return !!localStorage.getItem(KEY);
  } catch {
    return false;
  }
}

export function saveGame(data, auto = false) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...data, savedAt: Date.now(), auto }));
    return true;
  } catch {
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
