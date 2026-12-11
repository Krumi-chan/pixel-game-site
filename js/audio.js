// Eternal Realms audio: Web Audio sound effects, crossfaded music and ambience loops.
// Classic script; defines one global, AUDIO. Files and credits: assets/audio/CREDITS.md.
const AUDIO = (() => {
  // v2 (Dec 2026): every sound remade dark and heavy, synthesized in tools/sfx/souls.py (see assets/audio/CREDITS.md).
  const SFX = [
    'swing', 'swing-heavy', 'swing-sword', 'swing-great', 'swing-spear', 'swing-dagger', 'enemy-hit', 'hit',
    'hit-crit', 'hit-heavy', 'hurt', 'player-death', 'enemy-die', 'parry', 'stagger', 'armor-break', 'bleed',
    'sword-charge', 'sword-charged', 'charge-full', 'charged-slash', 'charge-release', 'dash', 'dash-chain',
    'dash-perfect', 'roll', 'jump', 'land', 'footstep', 'stamina-empty', 'arrow-shoot', 'arrow-hit', 'fireball-cast',
    'fireball-explode', 'magic-cast', 'ultimate', 'spell-mend', 'spell-boar', 'spell-stag', 'spell-mushroom',
    'spell-meadow5', 'spell-scarab', 'spell-sandworm', 'spell-dune9', 'spell-pharaoh', 'spell-golem',
    'spell-volcano13', 'spell-forge', 'spell-dragon', 'spell-yeti', 'spell-wraith', 'spell-frost19', 'spell-keys', 'spell-void', 'spell-drain',
    'potion', 'coin', 'buy', 'chest', 'loot', 'loot-rare', 'craft', 'equip', 'level-up', 'save', 'souls-drop',
    'souls-recover', 'quest', 'shard', 'ui-click', 'ui-hover', 'ui-open', 'ui-close', 'error', 'chat', 'boss-roar',
    'boss-slam', 'boss-tell', 'telegraph', 'boss-teleport', 'boss-respawn', 'ice-shatter', 'sand-rumble',
    'spore-burst', 'fire-breath', 'key-summon', 'key-dart', 'key-die', 'roar-goose', 'goose-honk', 'goose-flap',
    'roar-widow', 'widow-silk', 'widow-shards', 'roar-ashknight', 'ash-clank', 'ash-ember', 'ash-bell',
    'roar-hierophant', 'hiero-candle', 'hiero-smite', 'foe-growl', 'foe-chitter', 'foe-clank', 'foe-hiss',
    'foe-die-beast', 'foe-die-bug', 'foe-die-stone', 'foe-die-spirit', 'foe-squelch', 'foe-die-slime', 'foe-creak',
    'foe-die-plant', 'foe-grunt', 'foe-die-human', 'foe-rattle', 'foe-die-bone', 'heal', 'bomb-fuse'];
  // Sounds with several takes (files name-1 … name-N), one picked at random per play, never the same twice running.
  // Counts come from tools/sfx/build.py, which rebuilds every file here.
  const VARIANTS = {
    'swing': 4, 'swing-heavy': 3, 'swing-sword': 4, 'swing-great': 3, 'swing-spear': 3, 'swing-dagger': 4,
    'enemy-hit': 5, 'hit': 3, 'hit-crit': 2, 'hit-heavy': 3, 'hurt': 3, 'enemy-die': 3, 'parry': 3, 'stagger': 2,
    'armor-break': 2, 'bleed': 2, 'charge-full': 2, 'charged-slash': 2, 'charge-release': 2, 'dash': 3,
    'dash-chain': 3, 'dash-perfect': 2, 'roll': 3, 'jump': 3, 'land': 3, 'footstep': 6, 'stamina-empty': 2,
    'arrow-shoot': 3, 'arrow-hit': 3, 'fireball-cast': 2, 'fireball-explode': 2, 'magic-cast': 2, 'potion': 2,
    'coin': 3, 'loot': 3, 'craft': 2, 'equip': 3, 'boss-roar': 2, 'boss-slam': 3, 'boss-tell': 2, 'telegraph': 2,
    'boss-teleport': 2, 'ice-shatter': 3, 'sand-rumble': 2, 'spore-burst': 2, 'fire-breath': 2, 'key-summon': 2,
    'key-dart': 3, 'key-die': 3, 'roar-goose': 2, 'goose-honk': 3, 'goose-flap': 2, 'roar-widow': 2, 'widow-silk': 3,
    'widow-shards': 2, 'ash-clank': 4, 'ash-ember': 3, 'ash-bell': 2, 'hiero-candle': 2, 'hiero-smite': 2,
    'foe-growl': 3, 'foe-chitter': 3, 'foe-clank': 3, 'foe-hiss': 3, 'foe-die-beast': 3, 'foe-die-bug': 3,
    'foe-die-stone': 2, 'foe-die-spirit': 2, 'bomb-fuse': 2, 'foe-creak': 3, 'foe-die-bone': 3, 'foe-die-human': 3,
    'foe-die-plant': 3, 'foe-die-slime': 3, 'foe-grunt': 3, 'foe-rattle': 3, 'foe-squelch': 3 };
  // Loaded on first use rather than at start (phones decode fewer files up front): spells, boss-specific and foe sounds.
  const LAZY = /^(spell-|roar-|goose-|widow-|ash-|hiero-|foe-|key-)/;
  // Province ambience (stereo loops in assets/audio/amb/), chosen by where the hero stands; see zone() below.
  const AMBS = ['amb-meadows', 'amb-dunes', 'amb-volcano', 'amb-frost', 'amb-city'];
  const ZONE_AMB = { g: 'amb-meadows', d: 'amb-dunes', v: 'amb-volcano', s: 'amb-frost', h: 'amb-city' };
  const LOOPS = ['title', 'hub', 'grassland', 'snow', 'volcano', 'desert', 'boss', 'victory', ...AMBS];
  // Boss themes, synthesized in-house (tools/sfx/music.cx.js): OGG Vorbis with an MP3 fallback, seamless loops.
  // music('boss') plays the theme of the boss being fought (activeBoss, js/foes.js), or boss-generic.
  const THEMES = ['boss-golem', 'boss-dragon', 'boss-stag', 'boss-pharaoh', 'boss-wraith', 'boss-keys', 'boss-goose', 'boss-widow',
    'boss-ashknight', 'boss-hierophant', 'boss-generic'];
  LOOPS.push(...THEMES);
  // Big hits duck the music 3.5 dB for a moment, so they read without the music dropping out.
  const DUCK = new Set(['hit-heavy', 'charge-release', 'boss-slam', 'parry', 'dash-perfect', 'hit-crit', 'boss-respawn', 'stagger',
    'ultimate', 'ash-bell', 'hiero-smite', 'spell-stag', 'spell-volcano13']);
  const KEY = 'er-audio';
  const MAX_SAME = 6;

  const vol = { master: 0.8, music: 0.6, sfx: 0.8 };
  try { Object.assign(vol, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}

  let ctx = null, master, musicBus, duckBus, sfxBus, ext = 'mp3';
  const buffers = {}, loading = {}, playing = {}, last = {}, got = {};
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
    const file = (e) => load(`assets/audio/${AMBS.includes(name) ? 'amb' : 'music'}/${name}.${e}`);
    const got = (THEMES.includes(name) || AMBS.includes(name)) && ext === 'ogg' ? file('ogg').then((b) => b || file('mp3')) : file('mp3');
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
        SFX.forEach((n) => { if (!LAZY.test(n)) fetchSfx(n); });
        if (wantMusic !== undefined) music(wantMusic);
        Object.keys(wantAmb).forEach((n) => bed(n, wantAmb[n]));
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { ctx = null; }
  }

  function fetchSfx(n) {
    if (got[n]) return got[n];
    const file = (f) => load(`assets/audio/sfx/${f}.${ext}`).then((b) => b || (ext === 'ogg' ? load(`assets/audio/sfx/${f}.mp3`) : null));
    const files = VARIANTS[n] ? Array.from({ length: VARIANTS[n] }, (_, i) => `${n}-${i + 1}`) : [n];
    return (got[n] = Promise.all(files.map(file)).then((bs) => { bs = bs.filter(Boolean); if (bs.length) buffers[n] = bs; return bs.length > 0; }));
  }

  function sfx(name, o = {}) {
    if (!ctx) return;
    if (name === 'boss-roar') { const id = bossId(); if (id && SFX.includes(`roar-${id}`)) { name = `roar-${id}`; o = { ...o, rate: 1 }; } } // the new bosses' own roars, at their own pitch
    if (!buffers[name]) { // a lazy sound's first call: play it if it arrives within 0.25 s
      if (!SFX.includes(name)) return;
      const t = performance.now(); fetchSfx(name).then((ok) => { if (ok && performance.now() - t < 250) play(name, o); });
      return;
    }
    play(name, o);
  }

  // Area foes by family: what each sounds like when it spots you ('alert') and when it dies ('die').
  const FOE_FAM = { slime: 'slime', sproutling: 'plant', cactling: 'plant', mossback: 'bug', wispmoth: 'bug', scorpion: 'bug',
    rimebat: 'bug', bramblehog: 'beast', sandlurker: 'beast', vulture: 'beast', cinderhound: 'beast', frostwolf: 'beast',
    snowlurker: 'beast', poacher: 'human', suncultist: 'human', flamecaller: 'human', skeleton: 'bone', tombhusk: 'bone',
    emberimp: 'spirit', icesprite: 'spirit', revenant: 'spirit', obsidianbrute: 'stone', golemite: 'stone', ashbomber: 'bomb' };
  const FOE_SND = { beast: ['foe-growl', 'foe-die-beast'], bug: ['foe-chitter', 'foe-die-bug'], stone: ['foe-clank', 'foe-die-stone'],
    spirit: ['foe-hiss', 'foe-die-spirit'], slime: ['foe-squelch', 'foe-die-slime'], plant: ['foe-creak', 'foe-die-plant'],
    human: ['foe-grunt', 'foe-die-human'], bone: ['foe-rattle', 'foe-die-bone'], bomb: ['bomb-fuse', 'fireball-explode'] };
  function foe(e, kind) {
    const f = FOE_SND[FOE_FAM[e && e.type]];
    if (kind === 'die') { sfx(f ? f[1] : 'enemy-die', { vol: 0.8 }); if (f) sfx('enemy-die', { vol: 0.35 }); }
    else if (f) sfx(f[0], { vol: 0.55 });
  }

  function play(name, { vol: v = 1, rate = 1, vary = 0.08 } = {}) {
    const bufs = buffers[name];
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

  function bossId() {
    const b = typeof activeBoss !== 'undefined' && activeBoss; // js/foes.js; read when called
    return b && (b.lead || b).id;
  }
  function bossTheme() { const id = bossId(); return THEMES.includes(`boss-${id}`) ? `boss-${id}` : 'boss-generic'; }

  function music(name, { fade = 1.2 } = {}) {
    // boss-generic too: worldboss.js asks for it for bosses it has no theme for, though some now have their own.
    if (name === 'boss' || name === 'boss-generic') name = bossTheme();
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

  // Province ambience follows the hero by itself (zone, every second). The old per-area calls (amb-lava, amb-wind,
  // amb-water from js/ui.js) are ignored: those beds are replaced by the province loops.
  function zone() {
    let want = null;
    try {
      if (typeof mode !== 'undefined' && mode === 'game' && typeof P !== 'undefined' && typeof regAt === 'function') {
        const r = regAt(P.x, P.y), R = typeof REGION !== 'undefined' && REGION[r];
        want = (R && R.amb) || ZONE_AMB[r] || null; // WORLD may name a bed per region: REGION[r].amb
      }
    } catch (e) {}
    AMBS.forEach((n) => { const v = n === want ? (n === 'amb-city' ? 0.45 : 0.55) : 0; if (v || ambs[n] || wantAmb[n]) bed(n, v); });
  }
  setInterval(zone, 1000);

  function amb(name, v) { if (AMBS.includes(name)) bed(name, v); }
  function bed(name, v = 0.5) {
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
  return Object.freeze({ unlock, sfx, foe, music, amb, setVolume, get volumes() { return { ...vol }; }, get track() { return cur ? cur.name : null; },
    get ready() { return SFX.filter((n) => buffers[n]); }, names: SFX });
})();
window.AUDIO = AUDIO; // a top-level const is not a window property, and the game checks window.AUDIO
// Short aliases from the overnight contract: sfx('dash'), music('boss-golem'), music(null) to fade out.
// Plain window properties, not declarations, so a later script may still declare its own sfx or music.
// typeof, not `in`: an element with id="sfx" or id="music" also shows up on window.
if (typeof sfx !== 'function') window.sfx = AUDIO.sfx;
if (typeof music !== 'function') window.music = AUDIO.music;
