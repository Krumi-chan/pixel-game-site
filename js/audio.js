// Eternal Realms audio: Web Audio sound effects, crossfaded music and ambience loops.
// Classic script; defines one global, AUDIO. Files and credits: assets/audio/CREDITS.md.
const AUDIO = (() => {
  const SFX = ['swing', 'swing-heavy', 'hit', 'hit-crit', 'parry', 'dash', 'jump', 'land', 'footstep',
    'fireball-cast', 'fireball-explode', 'arrow-shoot', 'arrow-hit', 'magic-cast', 'ultimate', 'level-up',
    'coin', 'buy', 'potion', 'hurt', 'player-death', 'enemy-hit', 'enemy-die', 'boss-roar', 'boss-slam',
    'ice-shatter', 'sand-rumble', 'spore-burst', 'fire-breath', 'ui-click', 'ui-open', 'ui-close', 'chest',
    'save', 'error'];
  const LOOPS = ['title', 'hub', 'grassland', 'snow', 'volcano', 'desert', 'boss', 'victory',
    'amb-water', 'amb-lava', 'amb-wind'];
  const KEY = 'er-audio';
  const MAX_SAME = 6;

  const vol = { master: 0.8, music: 0.6, sfx: 0.8 };
  try { Object.assign(vol, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}

  let ctx = null, master, musicBus, sfxBus;
  const buffers = {}, loading = {}, playing = {};
  let cur = null, wantMusic;          // current music track; request made before unlock
  const ambs = {}, wantAmb = {};      // live ambience layers; requests made before unlock

  const now = () => ctx.currentTime;
  const clamp = (v) => Math.min(1, Math.max(0, +v || 0));

  function load(path) {
    if (!loading[path]) {
      loading[path] = fetch(path)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then((data) => new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail))) // callback form for old Safari
        .catch(() => null);
    }
    return loading[path];
  }

  function bus(parent, v) {
    const g = ctx.createGain();
    g.gain.value = v;
    g.connect(parent);
    return g;
  }

  function ramp(param, to, secs) {
    const t = now();
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(to, t + Math.max(0.01, secs));
  }

  // Starts a looping buffer into `gain` once loaded, unless `alive()` says it was cancelled meanwhile.
  function startLoop(name, gain, target, fade, alive) {
    return load(`assets/audio/music/${name}.mp3`).then((buf) => {
      if (!buf || !alive()) return null;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = name !== 'victory'; // victory is a one-shot jingle
      src.connect(gain);
      src.start();
      ramp(gain.gain, target, fade);
      return src;
    });
  }

  function fadeOut(node, fade) {
    ramp(node.gain.gain, 0, fade);
    const stopAt = now() + fade + 0.05;
    node.ready.then((src) => { if (src) src.stop(stopAt); });
    setTimeout(() => node.gain.disconnect(), (fade + 0.2) * 1000);
  }

  function apply() {
    if (!ctx) return;
    master.gain.setTargetAtTime(vol.master, now(), 0.05);
    musicBus.gain.setTargetAtTime(vol.music, now(), 0.05);
    sfxBus.gain.setTargetAtTime(vol.sfx, now(), 0.05);
  }

  function unlock() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = bus(ctx.destination, vol.master);
        musicBus = bus(master, vol.music);
        sfxBus = bus(master, vol.sfx);
        SFX.forEach((n) => load(`assets/audio/sfx/${n}.mp3`).then((b) => { if (b) buffers[n] = b; }));
        if (wantMusic !== undefined) music(wantMusic);
        Object.keys(wantAmb).forEach((n) => amb(n, wantAmb[n]));
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { ctx = null; }
  }

  function sfx(name, { vol: v = 1, rate = 1, vary = 0.08 } = {}) {
    const buf = ctx && buffers[name];
    if (!buf || (playing[name] || 0) >= MAX_SAME) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    const g = ctx.createGain();
    g.gain.value = v;
    src.connect(g);
    g.connect(sfxBus);
    playing[name] = (playing[name] || 0) + 1;
    src.onended = () => { playing[name]--; g.disconnect(); };
    src.start();
  }

  function music(name, { fade = 1.2 } = {}) {
    if (name && !LOOPS.includes(name)) return;
    if (!ctx) { wantMusic = name; return; }
    if (cur ? cur.name === name : !name) return;
    if (cur) fadeOut(cur, fade);
    cur = null;
    if (!name) return;
    const node = { name, gain: bus(musicBus, 0) };
    node.ready = startLoop(name, node.gain, 1, fade, () => cur === node);
    cur = node;
  }

  function amb(name, v = 0.5) {
    if (!LOOPS.includes(name)) return;
    v = clamp(v);
    if (!ctx) { wantAmb[name] = v; return; }
    let node = ambs[name];
    if (!v) {
      if (node) { delete ambs[name]; fadeOut(node, 0.8); }
      return;
    }
    if (node) { node.v = v; ramp(node.gain.gain, v, 0.5); return; }
    node = ambs[name] = { name, v, gain: bus(sfxBus, 0) };
    node.ready = startLoop(name, node.gain, v, 1.5, () => ambs[name] === node);
  }

  function setVolume(v = {}) {
    ['master', 'music', 'sfx'].forEach((k) => { if (k in v) vol[k] = clamp(v[k]); });
    try { localStorage.setItem(KEY, JSON.stringify(vol)); } catch (e) {}
    apply();
  }

  return Object.freeze({ unlock, sfx, music, amb, setVolume, get volumes() { return { ...vol }; } });
})();
window.AUDIO = AUDIO; // a top-level const is not a window property, and the game checks window.AUDIO
