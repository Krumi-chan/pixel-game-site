// Eternal Realms audio: Web Audio sound effects, crossfaded music and ambience loops.
// Classic script; defines one global, AUDIO. Files and credits: assets/audio/CREDITS.md.
const AUDIO = (() => {
  const SFX = ['swing', 'swing-heavy', 'hit', 'hit-crit', 'parry', 'dash', 'jump', 'land', 'footstep',
    'fireball-cast', 'fireball-explode', 'arrow-shoot', 'arrow-hit', 'magic-cast', 'ultimate', 'level-up',
    'coin', 'buy', 'potion', 'hurt', 'player-death', 'enemy-hit', 'enemy-die', 'boss-roar', 'boss-slam',
    'ice-shatter', 'sand-rumble', 'spore-burst', 'fire-breath', 'ui-click', 'ui-open', 'ui-close', 'chest',
    'save', 'error', 'sword-charge', 'sword-charged', 'charged-slash', 'roll', 'boss-teleport', 'boss-tell',
    // Dec 2026 rework (heavy, dark): dash chain, weapon types, charge, gear, world bosses and the Keys' minions.
    'dash-chain', 'dash-perfect', 'swing-sword', 'swing-great', 'swing-spear', 'swing-dagger', 'charge-full',
    'charge-release', 'hit-heavy', 'craft', 'equip', 'loot', 'loot-rare', 'telegraph', 'boss-respawn', 'key-summon',
    'key-dart', 'key-die'];
  // Sounds with several takes (files name-1 … name-N), one picked at random per play, never the same twice running.
  // Counts come from tools/sfx/build.py, which rebuilds every file here.
  const VARIANTS = { 'arrow-hit': 3, 'arrow-shoot': 3, 'boss-roar': 2, 'boss-slam': 3, 'boss-teleport': 2, 'boss-tell': 2,
    'charge-full': 2, 'charge-release': 2, 'charged-slash': 2, coin: 3, craft: 2, dash: 3, 'dash-chain': 3, 'dash-perfect': 2,
    'enemy-die': 3, 'enemy-hit': 5, equip: 3, 'fireball-cast': 2, 'fireball-explode': 2, footstep: 6, hit: 3, 'hit-crit': 2,
    'hit-heavy': 3, hurt: 3, 'ice-shatter': 3, jump: 3, 'key-dart': 3, 'key-die': 3, 'key-summon': 2, land: 3, loot: 3,
    'magic-cast': 2, parry: 3, roll: 3, 'sand-rumble': 2, 'spore-burst': 2, swing: 4, 'swing-dagger': 4, 'swing-great': 3,
    'swing-heavy': 3, 'swing-spear': 3, 'swing-sword': 4, telegraph: 2 };
  const LOOPS = ['title', 'hub', 'grassland', 'snow', 'volcano', 'desert', 'boss', 'victory',
    'amb-water', 'amb-lava', 'amb-wind'];
  // Boss themes, synthesized in-house (tools/sfx/music.cx.js): OGG Vorbis with an MP3 fallback, seamless loops.
  // music('boss') plays the theme of the boss being fought (activeBoss, js/foes.js), or boss-generic.
  const THEMES = ['boss-golem', 'boss-dragon', 'boss-stag', 'boss-pharaoh', 'boss-wraith', 'boss-keys', 'boss-generic'];
  LOOPS.push(...THEMES);
  // Big hits duck the music 3.5 dB for a moment, so they read without the music dropping out.
  const DUCK = new Set(['hit-heavy', 'charge-release', 'boss-slam', 'parry', 'dash-perfect', 'hit-crit', 'boss-respawn']);
  const KEY = 'er-audio';
  const MAX_SAME = 6;

  const vol = { master: 0.8, music: 0.6, sfx: 0.8 };
  try { Object.assign(vol, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}

  let ctx = null, master, musicBus, duckBus, sfxBus, ext = 'mp3';
  const buffers = {}, loading = {}, playing = {}, last = {};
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
    const file = (e) => load(`assets/audio/music/${name}.${e}`);
    const got = THEMES.includes(name) && ext === 'ogg' ? file('ogg').then((b) => b || file('mp3')) : file('mp3');
    return got.then((buf) => {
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
        duckBus = bus(master, 1);
        musicBus = bus(duckBus, vol.music);
        sfxBus = bus(master, vol.sfx);
        // Sound effects are OGG Vorbis, with MP3 copies for browsers that cannot decode Vorbis (older Safari).
        ext = new Audio().canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
        const sfxFile = (f) => load(`assets/audio/sfx/${f}.${ext}`)
          .then((b) => b || (ext === 'ogg' ? load(`assets/audio/sfx/${f}.mp3`) : null));
        SFX.forEach((n) => {
          const files = VARIANTS[n] ? Array.from({ length: VARIANTS[n] }, (_, i) => `${n}-${i + 1}`) : [n];
          Promise.all(files.map(sfxFile)).then((bs) => { bs = bs.filter(Boolean); if (bs.length) buffers[n] = bs; });
        });
        if (wantMusic !== undefined) music(wantMusic);
        Object.keys(wantAmb).forEach((n) => amb(n, wantAmb[n]));
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { ctx = null; }
  }

  function sfx(name, { vol: v = 1, rate = 1, vary = 0.08 } = {}) {
    const bufs = ctx && buffers[name];
    if (!bufs || (playing[name] || 0) >= MAX_SAME) return;
    let i = Math.floor(Math.random() * bufs.length);
    if (bufs.length > 1 && i === last[name]) i = (i + 1) % bufs.length;
    last[name] = i;
    const src = ctx.createBufferSource();
    src.buffer = bufs[i];
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    const g = ctx.createGain();
    g.gain.value = v;
    src.connect(g);
    g.connect(sfxBus);
    playing[name] = (playing[name] || 0) + 1;
    src.onended = () => { playing[name]--; g.disconnect(); };
    src.start();
    if (DUCK.has(name)) {
      const d = duckBus.gain, t = now();
      d.cancelScheduledValues(t);
      d.setValueAtTime(d.value, t);
      d.linearRampToValueAtTime(0.67, t + 0.015);
      d.setTargetAtTime(1, t + 0.12, 0.15);
    }
  }

  function bossTheme() {
    const b = typeof activeBoss !== 'undefined' && activeBoss; // js/foes.js; read when called
    const id = b && (b.lead || b).id;
    return THEMES.includes(`boss-${id}`) ? `boss-${id}` : 'boss-generic';
  }

  function music(name, { fade = 1.2 } = {}) {
    if (name === 'boss') name = bossTheme();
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

  // `ready` lists which sound names have loaded, `track` the music playing (for tests and dev tools).
  return Object.freeze({ unlock, sfx, music, amb, setVolume, get volumes() { return { ...vol }; }, get track() { return cur ? cur.name : null; },
    get ready() { return SFX.filter((n) => buffers[n]); }, names: SFX });
})();
window.AUDIO = AUDIO; // a top-level const is not a window property, and the game checks window.AUDIO
// Short aliases from the overnight contract: sfx('dash'), music('boss-golem'), music(null) to fade out.
// Plain window properties, not declarations, so a later script may still declare its own sfx or music.
// typeof, not `in`: an element with id="sfx" or id="music" also shows up on window.
if (typeof sfx !== 'function') window.sfx = AUDIO.sfx;
if (typeof music !== 'function') window.music = AUDIO.music;
