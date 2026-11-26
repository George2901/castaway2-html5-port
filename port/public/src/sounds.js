// Sound effects and music, using the original assets exported from the SWF (assets/sounds).
let manifest = null;
let musicAudio = null;
let musicName = null;
let muted = false;
const cache = new Map();

export function initSounds(soundManifest) {
  manifest = soundManifest || {};
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (musicAudio) musicAudio.volume = muted ? 0 : 0.45;
  return muted;
}

function url(name) {
  const file = manifest && manifest[name];
  return file ? `./sfx/${file}` : null;
}

export function playSfx(name, volume = 0.55) {
  if (muted) return;
  const src = url(name);
  if (!src) return;
  try {
    const a = new Audio(src);
    a.volume = volume;
    a.play().catch(() => {});
  } catch {
    /* ignore */
  }
}

export function playMusic(name) {
  if (musicName === name) return;
  const src = url(name);
  if (!src) return;
  musicName = name;
  if (musicAudio) {
    musicAudio.pause();
    musicAudio = null;
  }
  try {
    musicAudio = new Audio(src);
    musicAudio.loop = true;
    musicAudio.volume = muted ? 0 : 0.35;
    musicAudio.play().catch(() => {});
  } catch {
    /* ignore */
  }
}

export function stopMusic() {
  if (musicAudio) musicAudio.pause();
  musicAudio = null;
  musicName = null;
}
