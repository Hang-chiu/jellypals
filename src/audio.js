/* ============================================================
   《果凍萌寵 Jelly Pals》WebAudio 音效與 BGM 引擎
   ============================================================ */
const BGM_FILES = { lobby: 'audio/bgm_lobby.mp3', game: 'audio/bgm_game.mp3' };
const TIER_SFX_FILES = {
  1: 'audio/sfx_tier_1.mp3', 2: 'audio/sfx_tier_2.mp3', 3: 'audio/sfx_tier_3.mp3',
  4: 'audio/sfx_tier_4.mp3', 5: 'audio/sfx_tier_5.mp3', 6: 'audio/sfx_tier_6.mp3',
  sugar: 'audio/sfx_sugar_crush.mp3',
};
const TIER_DUCK = {
  1: { ms: 520, gain: 0.88 },
  2: { ms: 680, gain: 0.82 },
  3: { ms: 820, gain: 0.70 },
  4: { ms: 980, gain: 0.60 },
  5: { ms: 1180, gain: 0.50 },
  6: { ms: 1420, gain: 0.42 },
  sugar: { ms: 1600, gain: 0.38 },
};
const SFX_FILES = {
  tap: 'audio/sfx_tap.mp3',
  invalid: 'audio/sfx_invalid.mp3',
  pop: 'audio/sfx_pop.mp3',
  candyLand: 'audio/sfx_candy_land.mp3',
  specialCreate: 'audio/sfx_special_create.mp3',
  striped: 'audio/sfx_striped.mp3',
  wrapped: 'audio/sfx_wrapped.mp3',
  bomb: 'audio/sfx_bomb.mp3',
  zap: 'audio/sfx_zap.mp3',
  fishSwim: 'audio/sfx_fish_swim.mp3',
  jelly: 'audio/sfx_jelly.mp3',
  frost: 'audio/sfx_frost.mp3',
  choco: 'audio/sfx_choco.mp3',
  starEarn: 'audio/sfx_star_earn.mp3',
  firework: 'audio/sfx_firework.mp3',
  win: 'audio/sfx_win.mp3',
  lose: 'audio/sfx_lose.mp3',
  palReady: 'audio/sfx_pal_ready.mp3',
  lastMoves: 'audio/sfx_last_moves.mp3',
  queue: 'audio/sfx_queue.mp3',
  dailyClaim: 'audio/sfx_daily_claim.mp3',
  share: 'audio/sfx_share.mp3',
};
const POP_SCALE = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.51, 1479.98, 1567.98, 1760];
const GRAINS = [1, 1.122, 1.26, 1.335, 1.498, 1.682, 1.888, 2.0];
const STAR_RATES = [1.0, 1.122, 1.26];

let AC = null, master = null;
let soundOn = true;
try { soundOn = localStorage.getItem('jellyPalsSound') !== '0'; } catch {}
let hapticOn = true;
try { hapticOn = localStorage.getItem('jellyPalsHaptic') !== '0'; } catch {}

export function isSoundOn() { return soundOn; }
export function setSound(on) {
  soundOn = !!on;
  try { localStorage.setItem('jellyPalsSound', soundOn ? '1' : '0'); } catch {}
}
export function isHapticOn() { return hapticOn; }
export function setHaptic(on) {
  hapticOn = !!on;
  try { localStorage.setItem('jellyPalsHaptic', hapticOn ? '1' : '0'); } catch {}
}

const bgm = {
  on: false,
  buffers: { lobby: null, game: null },
  fetching: { lobby: false, game: false },
  tracks: { lobby: { gain: null, src: null, vol: 0 }, game: { gain: null, src: null, vol: 0 } },
};
const vo = { buffers: {}, fetching: {}, active: null, lastTier: 0, lastAt: -9999, duckMs: 0, duckGain: 1 };
const sfx = { buffers: {}, fetching: {} };
let lastLandAt = -9999;
const sfxLog = [];
const themedSfxLog = [];

const THEMED_SFX = new Set(['palReady', 'lastMoves', 'queue', 'dailyClaim', 'share']);

function noteSfx(key, played) {
  const entry = { key, played: !!played, t: Date.now() };
  sfxLog.push(entry);
  if (sfxLog.length > 120) sfxLog.shift();
  if (THEMED_SFX.has(key)) themedSfxLog.push(entry);
  if (played && THEMED_SFX.has(key) && typeof console !== 'undefined') {
    try { console.info('[sfx]', key); } catch {}
  }
}

export function getSfxLog() { return themedSfxLog.slice(); }
export function isSfxLoaded(key) { return !!sfx.buffers[key]; }

export function unlockAudio() {
  if (!AC && typeof window !== 'undefined') {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      try {
        AC = new Ctx();
        master = AC.createGain();
        master.gain.value = 0.72;
        const comp = AC.createDynamicsCompressor();
        master.connect(comp);
        comp.connect(AC.destination);
      } catch { AC = null; }
    }
  }
  if (AC && AC.state === 'suspended') {
    try { AC.resume(); } catch {}
  }
  if (!AC) return;
  bgm.on = true;
  for (const k in bgm.tracks) {
    const tr = bgm.tracks[k];
    if (!tr.gain) { tr.gain = AC.createGain(); tr.gain.gain.value = 0; tr.gain.connect(master); }
  }
  loadMedia();
}

function loadMedia() {
  if (!AC || typeof fetch !== 'function') return;
  for (const k in BGM_FILES) {
    if (bgm.buffers[k] || bgm.fetching[k]) continue;
    bgm.fetching[k] = true;
    fetch(BGM_FILES[k]).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((ab) => new Promise((res, rej) => AC.decodeAudioData(ab, res, rej)))
      .then((buf) => { bgm.buffers[k] = buf; })
      .catch(() => {})
      .then(() => { bgm.fetching[k] = false; });
  }
  for (const k in TIER_SFX_FILES) {
    if (vo.buffers[k] || vo.fetching[k]) continue;
    vo.fetching[k] = true;
    fetch(TIER_SFX_FILES[k]).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((ab) => new Promise((res, rej) => AC.decodeAudioData(ab, res, rej)))
      .then((buf) => { vo.buffers[k] = buf; })
      .catch(() => {})
      .then(() => { vo.fetching[k] = false; });
  }
  for (const k in SFX_FILES) {
    if (sfx.buffers[k] || sfx.fetching[k]) continue;
    sfx.fetching[k] = true;
    fetch(SFX_FILES[k]).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((ab) => new Promise((res, rej) => AC.decodeAudioData(ab, res, rej)))
      .then((buf) => { sfx.buffers[k] = buf; })
      .catch(() => {})
      .then(() => { sfx.fetching[k] = false; });
  }
}

export function tickBGM(dt, scene, paused) {
  if (!AC || !bgm.on) return;
  const hidden = typeof document !== 'undefined' && document.hidden;
  const active = (!soundOn || paused || hidden) ? null : (scene === 'game' ? 'game' : 'lobby');
  if (vo.duckMs > 0) vo.duckMs = Math.max(0, vo.duckMs - dt);
  const targetMax = vo.duckMs > 0 ? 0.32 * vo.duckGain : 0.32;
  for (const k in bgm.tracks) {
    const tr = bgm.tracks[k], buf = bgm.buffers[k];
    if (k === active && buf && !tr.src) {
      try {
        const s = AC.createBufferSource();
        s.buffer = buf; s.loop = true; s.connect(tr.gain); s.start();
        tr.src = s;
      } catch {}
    }
    const want = k === active ? targetMax : 0;
    const step = dt * 0.0016;
    if (tr.vol < want) tr.vol = Math.min(want, tr.vol + step);
    else if (tr.vol > want) tr.vol = Math.max(want, tr.vol - step);
    if (tr.gain) tr.gain.gain.value = tr.vol;
  }
}

function playSample(key, { gain = 0.5, rate = 1, delay = 0 } = {}) {
  if (!AC || !soundOn) return false;
  const buf = sfx.buffers[key];
  if (!buf) return false;
  try {
    const src = AC.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.25, rate || 1);
    const g = AC.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(master);
    src.start(AC.currentTime + Math.max(0, delay) / 1000);
    noteSfx(key, true);
    return true;
  } catch { return false; }
}

function tone(o) {
  if (!AC || !soundOn) return;
  const t0 = AC.currentTime + (o.delay || 0) / 1000;
  const osc = AC.createOscillator(), g = AC.createGain();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.glideTo), t0 + (o.dur || 180) / 1000);
  let node = osc;
  if (o.filter) {
    const f = AC.createBiquadFilter();
    f.type = o.filter.type; f.frequency.setValueAtTime(o.filter.freq, t0);
    if (o.filter.Q) f.Q.value = o.filter.Q;
    osc.connect(f); node = f;
  }
  const gain = o.gain != null ? o.gain : 0.25;
  const a = (o.attack || 3) / 1000, d = (o.decay || 70) / 1000, rel = (o.release || 35) / 1000;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + a);
  g.gain.linearRampToValueAtTime(0.0001, t0 + a + d);
  node.connect(g); g.connect(master);
  osc.start(t0);
  osc.stop(t0 + (o.dur || 180) / 1000 + rel + 0.02);
}

function noise(o) {
  if (!AC || !soundOn) return;
  const t0 = AC.currentTime + (o.delay || 0) / 1000, dur = (o.dur || 100) / 1000;
  const len = Math.max(1, Math.floor(AC.sampleRate * dur));
  const buf = AC.createBuffer(1, len, AC.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = AC.createBufferSource(); src.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = o.type || 'bandpass';
  f.frequency.value = o.freq || 1800; if (o.Q) f.Q.value = o.Q;
  const g = AC.createGain(); g.gain.value = o.gain || 0.14;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0); src.stop(t0 + dur);
}

export function resetTurnVoice() { vo.lastTier = 0; }

export function playVoice(key, clockMs = 0) {
  if (!soundOn) return;
  const isSpecial = typeof key === 'string';
  const tier = isSpecial ? 6 : Math.max(1, Math.min(6, key | 0));
  if (!isSpecial && tier <= vo.lastTier && (clockMs - vo.lastAt) < 700) return;
  if (!isSpecial) vo.lastTier = tier;
  vo.lastAt = clockMs;
  const duck = TIER_DUCK[isSpecial ? 'sugar' : tier] || TIER_DUCK[6];
  vo.duckMs = duck.ms;
  vo.duckGain = duck.gain;
  if (!AC) return;
  const buf = vo.buffers[key];
  if (!buf) {
    // Synth chord only while the tiered MP3 is still decoding.
    [659.25, 783.99, 1046.5, 1318.51].slice(0, Math.min(4, 1 + Math.ceil(tier / 2))).forEach((f, idx) => {
      tone({ type: tier >= 5 ? 'sawtooth' : 'triangle', freq: f, decay: 90, dur: 110, gain: 0.10, delay: idx * 38, filter: { type: 'lowpass', freq: 3600 } });
    });
    return;
  }
  if (vo.active) { try { vo.active.stop(); vo.active.disconnect(); } catch {} vo.active = null; }
  const src = AC.createBufferSource(); src.buffer = buf;
  const g = AC.createGain(); g.gain.value = 1.0;
  src.connect(g); g.connect(master);
  src.onended = () => { if (vo.active === src) vo.active = null; };
  vo.active = src;
  try { src.start(); } catch {}
}

export function sfxTap() {
  if (playSample('tap', { gain: 0.46, rate: 1 })) return;
  tone({ type: 'sine', freq: 480, glideTo: 720, decay: 50, dur: 65, gain: 0.18 });
}
export function sfxInvalid() {
  if (playSample('invalid', { gain: 0.42, rate: 1 })) return;
  tone({ type: 'square', freq: 200, glideTo: 140, decay: 110, dur: 130, gain: 0.14, filter: { type: 'lowpass', freq: 800 } });
}
export function sfxPop(cascade = 1, count = 3) {
  const step = Math.max(0, Math.min(POP_SCALE.length - 1, (cascade | 0) - 1));
  const ratio = POP_SCALE[step] / POP_SCALE[0];
  const climb = Math.max(1.0, Math.min(2.0, ratio));
  const jitter = 1 + (Math.random() - 0.5) * 0.03;
  const rate = climb * jitter;
  if (playSample('pop', { gain: 0.54, rate })) {
    if ((count | 0) >= 4) playSample('pop', { gain: 0.32, rate: rate * 1.06, delay: 35 });
    return;
  }
  const f = POP_SCALE[step];
  const grains = Math.max(3, Math.min(9, count | 0));
  const grainStep = Math.max(15, 30 - grains * 1.4);
  for (let k = 0; k < grains; k++) {
    const gf = f * GRAINS[k % GRAINS.length] * (1 + (Math.random() - 0.5) * 0.03);
    tone({ type: 'sine', freq: gf * 0.85, glideTo: gf * 1.7, decay: 48, dur: 60, gain: 0.17, delay: k * grainStep });
    tone({ type: 'triangle', freq: gf * 2.6, glideTo: gf * 3.0, decay: 22, dur: 28, gain: 0.09, delay: k * grainStep, filter: { type: 'highpass', freq: 1200 } });
  }
  noise({ dur: 55, type: 'highpass', freq: 4400, gain: 0.08, delay: 10 });
  tone({ type: 'sine', freq: f, glideTo: f * 1.4, decay: 85, dur: 120, gain: 0.22 });
}
export function sfxStriped() {
  if (playSample('striped', { gain: 0.52, rate: 1 })) return;
  tone({ type: 'sawtooth', freq: 920, glideTo: 320, decay: 210, dur: 240, gain: 0.22, filter: { type: 'bandpass', freq: 1300, Q: 4 } });
  noise({ dur: 110, type: 'highpass', freq: 2600, gain: 0.11 });
}
export function sfxWrapped() {
  if (playSample('wrapped', { gain: 0.54, rate: 1 })) return;
  tone({ type: 'sine', freq: 165, glideTo: 58, decay: 240, dur: 270, gain: 0.34 });
  noise({ dur: 95, type: 'lowpass', freq: 850, gain: 0.18 });
}
export function sfxBomb() {
  if (playSample('bomb', { gain: 0.56, rate: 1 })) return;
  [220, 277, 330].forEach((f) => tone({ type: 'square', freq: f, glideTo: f * 0.5, decay: 85, dur: 95, gain: 0.12 }));
  noise({ dur: 220, type: 'highpass', freq: 3000, gain: 0.15 });
}
export function sfxZap() {
  if (playSample('zap', { gain: 0.50, rate: 1 })) return;
  noise({ dur: 320, type: 'bandpass', freq: 3600, Q: 0.8, gain: 0.22 });
  tone({ type: 'sawtooth', freq: 1400, glideTo: 260, decay: 300, dur: 320, gain: 0.16, filter: { type: 'bandpass', freq: 2200, Q: 5 } });
}
export function sfxFishSwim() {
  if (playSample('fishSwim', { gain: 0.48, rate: 1 })) return;
  tone({ type: 'sine', freq: 360, glideTo: 860, decay: 95, dur: 115, gain: 0.16 });
  tone({ type: 'triangle', freq: 700, glideTo: 540, decay: 60, dur: 80, gain: 0.08, delay: 60 });
}
export function sfxJelly() {
  if (playSample('jelly', { gain: 0.44, rate: 1 })) return;
  tone({ type: 'sine', freq: 250, glideTo: 540, decay: 65, dur: 85, gain: 0.15 });
}
export function sfxFrost() {
  if (playSample('frost', { gain: 0.46, rate: 1 })) return;
  tone({ type: 'triangle', freq: 2050, glideTo: 2800, decay: 45, dur: 55, gain: 0.14 });
  noise({ dur: 40, type: 'highpass', freq: 4200, gain: 0.12 });
}
export function sfxChoco() {
  if (playSample('choco', { gain: 0.44, rate: 1 })) return;
  tone({ type: 'triangle', freq: 155, glideTo: 70, decay: 75, dur: 95, gain: 0.19, filter: { type: 'lowpass', freq: 540 } });
  noise({ dur: 50, type: 'bandpass', freq: 1300, Q: 1.6, gain: 0.13 });
}
export function sfxSpecialCreate() {
  if (playSample('specialCreate', { gain: 0.50, rate: 1 })) return;
  [659.25, 880, 1318.51].forEach((f, idx) => tone({ type: 'triangle', freq: f, decay: 75, dur: 95, gain: 0.13, delay: idx * 34 }));
}
export function sfxStarEarn(starIdx = 1) {
  const rate = STAR_RATES[Math.max(0, Math.min(2, (starIdx | 0) - 1))];
  if (playSample('starEarn', { gain: 0.52, rate })) return;
  const f = [783.99, 987.77, 1174.66][Math.max(0, Math.min(2, (starIdx | 0) - 1))];
  tone({ type: 'triangle', freq: f, decay: 140, dur: 180, gain: 0.22 });
  tone({ type: 'sine', freq: f * 2, decay: 95, dur: 120, gain: 0.10, delay: 25 });
}
export function sfxFirework() {
  if (playSample('firework', { gain: 0.50, rate: 1 })) return;
  tone({ type: 'sine', freq: 540, glideTo: 1620, decay: 120, dur: 150, gain: 0.15 });
  noise({ dur: 140, type: 'highpass', freq: 2800, gain: 0.12, delay: 95 });
}
export function sfxCandyLand(clockMs = 0) {
  if (clockMs - lastLandAt < 55) return;
  lastLandAt = clockMs;
  const rate = 0.95 + Math.random() * 0.10;
  if (playSample('candyLand', { gain: 0.22, rate })) return;
  tone({ type: 'sine', freq: 195, glideTo: 135, decay: 24, dur: 32, gain: 0.045, filter: { type: 'lowpass', freq: 600 } });
}
export function sfxWin() {
  if (playSample('win', { gain: 0.62, rate: 1 })) return;
  [[0, 523.25], [110, 659.25], [220, 783.99], [330, 1046.5]].forEach(([d, f]) => {
    tone({ type: 'triangle', freq: f, decay: 190, dur: 220, gain: 0.24, delay: d });
  });
}
export function sfxLose() {
  if (playSample('lose', { gain: 0.52, rate: 1 })) return;
  tone({ type: 'sawtooth', freq: 320, glideTo: 115, decay: 520, dur: 600, gain: 0.2, filter: { type: 'lowpass', freq: 1200 } });
}
export function sfxPalReady() {
  if (playSample('palReady', { gain: 0.50, rate: 1 })) return;
  [659.25, 880, 1174.66].forEach((f, idx) => tone({ type: 'triangle', freq: f, decay: 80, dur: 110, gain: 0.12, delay: idx * 42 }));
}
export function sfxLastMoves() {
  if (playSample('lastMoves', { gain: 0.48, rate: 1 })) return;
  tone({ type: 'triangle', freq: 740, glideTo: 520, decay: 90, dur: 120, gain: 0.14 });
  tone({ type: 'sine', freq: 520, glideTo: 390, decay: 110, dur: 140, gain: 0.10, delay: 70 });
}
export function sfxQueue() {
  if (playSample('queue', { gain: 0.46, rate: 1 })) return;
  tone({ type: 'sine', freq: 620, glideTo: 880, decay: 40, dur: 55, gain: 0.14 });
}
export function sfxDailyClaim() {
  if (playSample('dailyClaim', { gain: 0.52, rate: 1 })) return;
  [523.25, 659.25, 783.99].forEach((f, idx) => tone({ type: 'triangle', freq: f, decay: 90, dur: 120, gain: 0.13, delay: idx * 48 }));
}
export function sfxShare() {
  if (playSample('share', { gain: 0.48, rate: 1 })) return;
  tone({ type: 'sine', freq: 480, glideTo: 960, decay: 70, dur: 90, gain: 0.13 });
  noise({ dur: 80, type: 'highpass', freq: 2400, gain: 0.08, delay: 20 });
}
// iOS Safari 17.4+ Taptic Engine 後備橋接（無 navigator.vibrate 時以隱藏 switch 觸發微震）
let iosSwitchLabel = null;
function iosTick() {
  if (typeof document === 'undefined' || !document.body) return;
  try {
    if (!iosSwitchLabel) {
      const id = 'jp-haptic-sw';
      const lbl = document.createElement('label');
      lbl.htmlFor = id;
      lbl.setAttribute('aria-hidden', 'true');
      lbl.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;';
      const inp = document.createElement('input');
      inp.type = 'checkbox';
      inp.id = id;
      inp.setAttribute('switch', '');
      inp.tabIndex = -1;
      lbl.appendChild(inp);
      document.body.appendChild(lbl);
      iosSwitchLabel = lbl;
    }
    iosSwitchLabel.click();
  } catch {}
}

export function haptic(p) {
  if (!hapticOn) return;
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try { navigator.vibrate(p); return; } catch {}
  }
  iosTick();
}
export function hapticTap() { haptic(8); }
export function hapticSwap() { haptic(12); }
export function hapticInvalid() { haptic([18, 28, 18]); }
export function hapticPop(cascade = 1, count = 3) {
  if (!hapticOn) return;
  const c = cascade | 0;
  if (c >= 4) haptic([26, 18, 36, 18, 42]);
  else if (c === 3) haptic([22, 20, 30]);
  else if (c === 2) haptic([18, 22, 24]);
  else haptic(count >= 4 ? 20 : 14);
}
export function hapticSpecialCreate() { haptic([16, 24, 28]); }
export function hapticSpecialBlast(kind = 'beam') {
  if (kind === 'bomb' || kind === 'combo') haptic([38, 24, 52, 24, 62]);
  else if (kind === 'wrap') haptic([34, 28, 46]);
  else haptic([24, 20, 34]);
}
export function hapticObstacle() { haptic(16); }
export function hapticStar() { haptic([18, 24, 28]); }
