/* ============================================================
   《果凍萌寵 Jelly Pals》主程式：畫面渲染 / 動畫時間軸 / 世界地圖 / 觸控交互
   ============================================================ */
import {
  W as GW, H as GH, N, K, isSpecial, idx, rowOf, colOf,
  createGame, findHint, trySwap, useHammer, usePalSmash, boosterShuffle, addMoves, sugarCrush,
  goalState, starsFor, isWon, snapshot,
} from './engine.js';
import { TOTAL_LEVELS, CHAPTERS, getChapter, getStageTheme, getLevel } from './levels.js';
import {
  PALETTE, roundRectPath, starPath, drawGlossyPanel, drawJellyBar,
  drawPalTile, drawFishIcon, createSpriteCache, drawFrostBlock,
  drawChocoBlock, drawLockOverlay, drawMascot,
} from './art.js';
import {
  isSoundOn, setSound, unlockAudio, tickBGM, resetTurnVoice, playVoice,
  sfxTap, sfxInvalid, sfxPop, sfxStriped, sfxWrapped, sfxBomb, sfxZap,
  sfxFishSwim, sfxJelly, sfxFrost, sfxChoco, sfxSpecialCreate, sfxStarEarn,
  sfxFirework, sfxCandyLand, sfxWin, sfxLose, haptic,
} from './audio.js';
import { createVFX, drawSparkle } from './vfx.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInQuad = (t) => t * t;
const easeOutBack = (t, s = 2.0) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);

const SAVE_KEY = 'jellyPalsSave_v1';
const BOOSTERS_DEF = [
  { id: 'hammer',   icon: '🔨', name: '小木鎚' },
  { id: 'freeswap', icon: '🔀', name: '自由換' },
  { id: 'shuffle',  icon: '🔄', name: '洗牌' },
  { id: 'addmoves', icon: '➕', name: '+5 步' },
];
const HYPE_WORDS = { 1: '甜!', 2: '美味!', 3: '銷魂!', 4: '狂甜!', 5: '神級!', 6: '無敵!' };
const GOAL_META = {
  score: { icon: '⭐', name: '目標分數' },
  jelly: { icon: '🟪', name: '清除果凍' },
  frost: { icon: '🧁', name: '敲碎糖霜' },
  lock:  { icon: '🔒', name: '解開糖鎖' },
  choco: { icon: '🍫', name: '清除巧克' },
  ingr:  { icon: '🍒', name: '護送櫻桃' },
  color: { icon: '🐾', name: '收集萌寵' },
};

/* ---------- Canvas 與尺寸 ---------- */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let DPR = 1, W = 390, H = 844;
let SAFE = { top: 0, right: 0, bottom: 0, left: 0 };
let tile = 40, boardPx = 360, boardX = 15, boardY = 160;
const cellX = (c) => (c + 0.5) * tile;
const cellY = (r) => (r + 0.5) * tile;

function readSafeInsets() {
  if (typeof document === 'undefined' || !document.body) return { top: 0, right: 0, bottom: 0, left: 0 };
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);';
  document.body.appendChild(d);
  const cs = getComputedStyle(d);
  const out = { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
  d.remove();
  return out;
}

const sprites = createSpriteCache();
const vfx = createVFX(PALETTE);

/* ---------- 存檔 ---------- */
function loadSave() {
  const def = {
    unlocked: 1,
    stars: new Array(TOTAL_LEVELS).fill(0),
    best: new Array(TOTAL_LEVELS).fill(0),
    boosters: { hammer: 3, freeswap: 2, shuffle: 3, addmoves: 2 },
    winStreak: 0, failStreak: 0, lastFailLevel: 0,
  };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw);
    return {
      unlocked: clamp(p.unlocked || 1, 1, TOTAL_LEVELS),
      stars: Array.isArray(p.stars) ? [...p.stars, ...def.stars].slice(0, TOTAL_LEVELS) : def.stars,
      best: Array.isArray(p.best) ? [...p.best, ...def.best].slice(0, TOTAL_LEVELS) : def.best,
      boosters: Object.assign({}, def.boosters, p.boosters || {}),
      winStreak: Math.max(0, p.winStreak || 0),
      failStreak: Math.max(0, p.failStreak || 0),
      lastFailLevel: p.lastFailLevel || 0,
    };
  } catch { return def; }
}
let save = loadSave();
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} }
const totalStars = () => save.stars.reduce((a, b) => a + (b || 0), 0);

/* ---------- 遊戲狀態與視覺快照 ---------- */
let scene = 'menu'; // menu | map | game | help
let paused = false;
let preLevelModal = false;
let resultModal = null; // null | { win: true|false, stars, score, tip }
let clock = 0;
let curLevelId = 1;
let game = null;      // engine state
let disp = null;      // current rendered snapshot + per-tile visual state
let visTiles = new Map(); // id -> { px, py, sx, sy, sc, alpha, pulse }
let busy = false;
let epoch = 0;
let sugarActive = false;
let sugarSkipRequested = false;
let boosterMode = null; // null | 'hammer' | 'freeswap' | 'palsmash'
let queuedSwap = null;  // [a, b] 1-step input buffer while cascading
let selCell = -1;
let hintMove = null;
let idleMs = 0;
let hudPulse = 0;
let liveStars = 0;
let starPopTimers = [0, 0, 0];
let winStarAnim = 0;
let winStarSfxDone = 0;
let palReadyAnnounced = false;
let bgCache = { key: '', cv: null };

/* ---------- Tweens ---------- */
const tweens = [];
function tween(obj, props, dur, ease = easeOutCubic) {
  return new Promise((resolve) => {
    const from = {};
    for (const k in props) from[k] = obj[k];
    tweens.push({ obj, from, to: props, t: 0, dur: Math.max(1, dur), ease, resolve });
  });
}
function wait(ms) {
  return new Promise((resolve) => tweens.push({ obj: null, t: 0, dur: Math.max(1, ms), resolve }));
}
function updateTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    const p = clamp01(tw.t / tw.dur);
    if (tw.obj) {
      const e = tw.ease(p);
      for (const k in tw.to) tw.obj[k] = lerp(tw.from[k], tw.to[k], e);
    }
    if (p >= 1) { tweens.splice(i, 1); tw.resolve(); }
  }
}

function getVisTile(t, i) {
  let v = visTiles.get(t.id);
  if (!v) {
    v = { px: cellX(colOf(i)), py: cellY(rowOf(i)), sx: 1, sy: 1, sc: 1, alpha: 1, pulse: Math.random() * TAU };
    visTiles.set(t.id, v);
  }
  return v;
}

function syncDispToSnap(snap, spawnNewFromTop = false) {
  if (!snap) return;
  const oldSnap = disp;
  disp = snap;
  const seen = new Set();
  for (let i = 0; i < N; i++) {
    const t = snap.tiles[i];
    if (!t) continue;
    seen.add(t.id);
    if (!visTiles.has(t.id)) {
      const r = rowOf(i), c = colOf(i);
      const startY = spawnNewFromTop ? -tile * 1.2 : cellY(r);
      visTiles.set(t.id, { px: cellX(c), py: startY, sx: 1, sy: 1, sc: oldSnap ? 0.85 : 1, alpha: 1, pulse: Math.random() * TAU });
    }
  }
  for (const id of [...visTiles.keys()]) if (!seen.has(id)) visTiles.delete(id);
}

/* ---------- 關卡啟動 ---------- */
function startLevel(id, opts = {}) {
  epoch++;
  tweens.length = 0;
  curLevelId = clamp(id, 1, TOTAL_LEVELS);
  const cfg = getLevel(curLevelId);
  const failStreak = (save.lastFailLevel === curLevelId) ? (save.failStreak || 0) : 0;
  const superBall = (save.winStreak || 0) >= 5;
  game = createGame(cfg, curLevelId * 31 + Date.now() % 997, { failStreak, superBall });
  visTiles.clear();
  disp = snapshot(game);
  syncDispToSnap(disp, false);
  scene = 'game';
  paused = false;
  busy = false;
  boosterMode = null;
  queuedSwap = null;
  selCell = -1;
  idleMs = 0;
  hintMove = findHint(game);
  liveStars = 0;
  starPopTimers = [0, 0, 0];
  palReadyAnnounced = false;
  sugarActive = false;
  sugarSkipRequested = false;
  resultModal = null;
  vfx.clearConfetti();
  preLevelModal = !opts.skipPre;
  if (opts.skipPre) {
    if (game.bossGifted) { sfxFishSwim(); sfxSpecialCreate(); }
    if (game.superBall) sfxZap();
    if (cfg.tip) vfx.showToast(cfg.tip, 2200);
  }
}

function checkLiveStars(scoreVal) {
  if (!game) return;
  const st = game.cfg.stars || [1000, 2000, 3000];
  let n = 0;
  for (const v of st) if (scoreVal >= v) n++;
  if (n > liveStars) {
    for (let k = liveStars; k < n; k++) {
      starPopTimers[k] = 520;
      sfxStarEarn(k + 1);
      vfx.spawnBurst(boardX + boardPx * ([0.45, 0.75, 1.0][k]), SAFE.top + 40, 2, tile, 6);
    }
    liveStars = n;
  }
}

/* ---------- 動畫階段播放器 ---------- */
async function playPhases(phases, ep) {
  for (const ph of phases) {
    if (ep !== epoch) return;
    if (ph.type === 'swap' || ph.type === 'swapBack') {
      const ta = disp.tiles[ph.a], tb = disp.tiles[ph.b];
      const va = ta ? getVisTile(ta, ph.a) : null, vb = tb ? getVisTile(tb, ph.b) : null;
      const ax = cellX(colOf(ph.a)), ay = cellY(rowOf(ph.a));
      const bx = cellX(colOf(ph.b)), by = cellY(rowOf(ph.b));
      if (ph.type === 'swap') sfxTap(); else sfxInvalid();
      const ps = [];
      if (va) ps.push(tween(va, { px: bx, py: by }, 125, ph.type === 'swapBack' ? easeOutBack : easeOutCubic));
      if (vb) ps.push(tween(vb, { px: ax, py: ay }, 125, ph.type === 'swapBack' ? easeOutBack : easeOutCubic));
      await Promise.all(ps);
      syncDispToSnap(ph.snap, false);
    } else if (ph.type === 'convert') {
      syncDispToSnap(ph.snap, false);
      if (ph.from >= 0) {
        vfx.pushFX([{ t: 'bolts', i: ph.from, to: ph.cells, c: ph.c }]);
        sfxZap();
      } else {
        sfxSpecialCreate();
      }
      if (ph.reason === 'rainbow') { sfxZap(); vfx.showToast('🌈 彩虹充能滿格！彩球降臨！', 1400); }
      else if (ph.reason === 'chain') vfx.showToast('✨ 連消驚喜！贈送特殊萌寵！', 1200);
      else if (ph.reason === 'rescue') vfx.showToast('💖 萌寵應援！條紋萌寵登場！', 1300);
      for (const i of ph.cells) {
        const t = disp.tiles[i];
        if (t) {
          const v = getVisTile(t, i);
          v.sc = 0.35;
          tween(v, { sc: 1.08 }, 150, easeOutBack).then(() => tween(v, { sc: 1 }, 90));
          vfx.spawnBurst(boardX + cellX(colOf(i)), boardY + cellY(rowOf(i)), t.c >= 0 ? t.c : 2, tile, 5);
        }
      }
      if (ph.pts) vfx.addFloater(boardX + boardPx * 0.5, boardY + boardPx * 0.3, '+' + ph.pts, '#FFD23E', 24, tile);
      checkLiveStars(ph.snap.score);
      await wait(ph.sugar ? (sugarSkipRequested ? 20 : 180) : 180);
    } else if (ph.type === 'clear') {
      vfx.pushFX(ph.fx);
      const cnt = ph.removed.length;
      sfxPop(ph.cascade, Math.max(3, cnt));
      if (ph.fx.some((f) => f.t === 'beam')) sfxStriped();
      if (ph.fx.some((f) => f.t === 'ring')) sfxWrapped();
      if (ph.fx.some((f) => f.t === 'fish')) sfxFishSwim();
      if (ph.fx.some((f) => f.t === 'bolts' || f.t === 'nova')) { sfxBomb(); sfxZap(); }
      if (ph.hits.jelly.length) sfxJelly();
      if (ph.hits.frost.length) sfxFrost();
      if (ph.hits.choco.length || ph.hits.lock.length) sfxChoco();
      if (ph.spawned.length) sfxSpecialCreate();

      // 目標飛球到頂部 HUD
      const ex = boardX + boardPx * 0.72, ey = SAFE.top + 38;
      for (const ji of ph.hits.jelly) vfx.spawnFlyer(boardX + cellX(colOf(ji)), boardY + cellY(rowOf(ji)), ex, ey, '#d69eff');
      for (const fi of ph.hits.frost) { vfx.spawnIce(boardX + cellX(colOf(fi)), boardY + cellY(rowOf(fi)), tile); vfx.spawnFlyer(boardX + cellX(colOf(fi)), boardY + cellY(rowOf(fi)), ex, ey, '#ffffff'); }
      for (const ci of ph.hits.choco) { vfx.spawnDebris(boardX + cellX(colOf(ci)), boardY + cellY(rowOf(ci)), tile, 'choco'); vfx.spawnFlyer(boardX + cellX(colOf(ci)), boardY + cellY(rowOf(ci)), ex, ey, '#c98548'); }
      for (const li of ph.hits.lock) { vfx.spawnDebris(boardX + cellX(colOf(li)), boardY + cellY(rowOf(li)), tile, 'lock'); vfx.spawnFlyer(boardX + cellX(colOf(li)), boardY + cellY(rowOf(li)), ex, ey, '#d9b5ff'); }

      for (const rm of ph.removed) {
        const cx = boardX + cellX(colOf(rm.i)), cy = boardY + cellY(rowOf(rm.i));
        vfx.spawnBurst(cx, cy, rm.c >= 0 ? rm.c : 2, tile, cnt > 12 ? 4 : 7);
        vfx.pushPop(rowOf(rm.i), colOf(rm.i), rm.c >= 0 ? rm.c : 2, tile);
        if (game.goalColors.has(rm.c)) vfx.spawnFlyer(cx, cy, ex, ey, PALETTE[rm.c].light);
        const v = visTiles.get(rm.id);
        if (v) tween(v, { sc: 0, alpha: 0, sx: 1.25, sy: 0.75 }, 140, easeInQuad);
      }
      if (ph.pts > 0) {
        const cx = boardX + (ph.at.c + 0.5) * tile, cy = boardY + (ph.at.r + 0.5) * tile;
        vfx.addFloater(cx, cy, '+' + ph.pts, ph.cascade >= 3 ? '#FFD23E' : '#fff', 18 + Math.min(ph.cascade, 5) * 3, tile);
      }
      const hypeTier = ph.combo ? 4 : ph.cascade >= 2 ? Math.min(6, ph.cascade) : (cnt >= 9 ? 2 : 0);
      if (hypeTier >= 1 && !sugarSkipRequested) {
        vfx.showBanner(HYPE_WORDS[hypeTier] || '無敵!', null, hypeTier >= 5 ? '#7fe2ff' : '#FFD23E', hypeTier, 900);
        playVoice(hypeTier, clock);
      }
      if (cnt >= 5 || ph.fx.length) vfx.addShake(Math.min(14, 2 + ph.cascade * 1.5 + ph.fx.length * 2), 200);
      checkLiveStars(ph.snap.score);
      await wait(sugarSkipRequested ? 25 : 135);
      if (ep !== epoch) return;
      syncDispToSnap(ph.snap, false);
      for (const sp of ph.spawned) {
        const v = visTiles.get(sp.id);
        if (v) { v.sc = 0.25; tween(v, { sc: 1 }, 220, easeOutBack); }
      }
    } else if (ph.type === 'settle') {
      syncDispToSnap(ph.snap, true);
      const anims = [];
      for (let i = 0; i < N; i++) {
        const t = ph.snap.tiles[i];
        if (!t) continue;
        const v = getVisTile(t, i);
        const tx = cellX(colOf(i)), ty = cellY(rowOf(i));
        const dist = Math.hypot(tx - v.px, ty - v.py);
        if (dist > 2) {
          const dur = sugarSkipRequested ? 35 : clamp(85 + dist * 0.65, 95, 240);
          anims.push(tween(v, { px: tx, py: ty, sc: 1 }, dur, easeInQuad).then(() => {
            v.sy = 0.84; v.sx = 1.14;
            sfxCandyLand(clock);
            tween(v, { sy: 1, sx: 1 }, 115, easeOutBack);
          }));
        } else {
          v.px = tx; v.py = ty; v.sc = 1;
        }
      }
      if (anims.length) await Promise.all(anims);
    } else if (ph.type === 'exit') {
      for (const ex of ph.cells) {
        const cx = boardX + cellX(colOf(ex.i)), cy = boardY + cellY(rowOf(ex.i));
        vfx.spawnBurst(cx, cy, 0, tile, 10);
        vfx.addFloater(cx, cy, '🍒 +10,000', '#ffe47a', 20, tile);
        vfx.spawnFlyer(cx, cy, boardX + boardPx * 0.72, SAFE.top + 38, '#ff7895');
      }
      sfxFishSwim();
      checkLiveStars(ph.snap.score);
      syncDispToSnap(ph.snap, false);
    } else if (ph.type === 'spread') {
      sfxChoco();
      vfx.spawnDebris(boardX + cellX(colOf(ph.i)), boardY + cellY(rowOf(ph.i)), tile, 'choco');
      vfx.showToast('🍫 巧克力擴散了一格！', 1100);
      syncDispToSnap(ph.snap, false);
    } else if (ph.type === 'shuffle') {
      sfxSpecialCreate();
      vfx.showToast(ph.gift >= 0 ? '🔄 重新洗牌 · 附贈條紋萌寵！' : '🔄 無可行步數 · 重新洗牌！', 1300);
      syncDispToSnap(ph.snap, false);
      for (const v of visTiles.values()) { v.sc = 0.35; tween(v, { sc: 1 }, 240, easeOutBack); }
      await wait(240);
    }
  }
}

function announcePalReady() {
  if (!game) return;
  if (game.palReady) {
    if (!palReadyAnnounced) { palReadyAnnounced = true; sfxSpecialCreate(); }
  } else {
    palReadyAnnounced = false;
  }
}

async function finishAfterMove(res, ep) {
  if (ep !== epoch) return;
  announcePalReady();
  if (res.won) {
    if (game.movesLeft > 0) {
      sugarActive = true;
      sugarSkipRequested = false;
      vfx.showBanner('甜蜜大狂歡！', '剩餘步數化為條紋煙火', '#FFD23E', 6, 1400);
      playVoice('sugar', clock);
      sfxFirework();
      const spPhases = sugarCrush(game);
      await playPhases(spPhases, ep);
      if (ep !== epoch) return;
      sugarActive = false;
    }
    const stars = Math.max(1, starsFor(game));
    save.stars[curLevelId - 1] = Math.max(save.stars[curLevelId - 1] || 0, stars);
    save.best[curLevelId - 1] = Math.max(save.best[curLevelId - 1] || 0, game.score);
    if (curLevelId >= save.unlocked && curLevelId < TOTAL_LEVELS) save.unlocked = curLevelId + 1;
    save.winStreak = (save.winStreak || 0) + 1;
    save.failStreak = 0;
    save.lastFailLevel = 0;
    // Boss 關首通獎勵道具
    if (game.cfg.boss) {
      save.boosters.hammer = Math.min(9, (save.boosters.hammer || 0) + 1);
      save.boosters.freeswap = Math.min(9, (save.boosters.freeswap || 0) + 1);
    }
    persist();
    queuedSwap = null;
    winStarAnim = 0; winStarSfxDone = 0;
    sfxWin(); haptic([0, 50, 70, 50, 80, 120]);
    vfx.startConfetti(W, H);
    resultModal = { win: true, stars, score: game.score, boss: game.cfg.boss, winStreak: save.winStreak };
  } else if (res.lost) {
    save.winStreak = 0;
    save.failStreak = (save.lastFailLevel === curLevelId ? (save.failStreak || 0) + 1 : 1);
    save.lastFailLevel = curLevelId;
    persist();
    queuedSwap = null;
    sfxLose(); haptic(180);
    resultModal = { win: false, stars: 0, score: game.score };
  } else {
    hintMove = findHint(game);
  }
  busy = false;
  idleMs = 0;
  if (!res.won && !res.lost && queuedSwap && !paused && !preLevelModal && !resultModal && !boosterMode && scene === 'game') {
    const [qa, qb] = queuedSwap;
    queuedSwap = null;
    performSwap(qa, qb);
  }
}

async function performSwap(a, b) {
  if (busy || paused || preLevelModal || resultModal || scene !== 'game') return false;
  busy = true;
  const ep = epoch;
  resetTurnVoice();
  const isFree = boosterMode === 'freeswap';
  const res = trySwap(game, a, b, { free: isFree });
  if (isFree && res.ok) {
    save.boosters.freeswap = Math.max(0, (save.boosters.freeswap || 1) - 1);
    boosterMode = null;
    persist();
  }
  await playPhases(res.phases, ep);
  if (ep !== epoch) return false;
  if (!res.ok) { busy = false; return false; }
  await finishAfterMove(res, ep);
  return true;
}

async function applyBooster(id) {
  if (busy || paused || preLevelModal || resultModal || scene !== 'game') return;
  if ((save.boosters[id] || 0) <= 0) { sfxInvalid(); vfx.showToast('此道具已用完！'); return; }
  if (id === 'hammer' || id === 'freeswap') {
    boosterMode = boosterMode === id ? null : id;
    queuedSwap = null;
    sfxTap();
    return;
  }
  if (id === 'shuffle') {
    busy = true;
    save.boosters.shuffle--; persist();
    const res = boosterShuffle(game);
    await playPhases(res.phases, epoch);
    hintMove = findHint(game);
    busy = false;
  } else if (id === 'addmoves') {
    save.boosters.addmoves--; persist();
    addMoves(game, 5);
    disp = snapshot(game);
    sfxSpecialCreate();
    vfx.showToast('➕ 步數 +5！', 1100);
  }
}

/* ---------- 世界地圖慣性滑動 ---------- */
const MAP_STEP = 88;
let mapScroll = 0, mapVel = 0, mapSamples = [];
const mapTopPad = () => SAFE.top + 162;
const mapMinScroll = () => Math.min(0, H - (mapTopPad() + (TOTAL_LEVELS - 1) * MAP_STEP + 150 + SAFE.bottom));
const mapNodeX = (lv) => W / 2 + Math.sin(lv * 0.92) * Math.min(92, W * 0.22);
const mapNodeY = (lv) => mapTopPad() + (lv - 1) * MAP_STEP + mapScroll;
function jumpMapTo(lv) {
  lv = clamp(lv, 1, TOTAL_LEVELS);
  mapVel = 0;
  mapScroll = clamp((lv - 1) * -MAP_STEP + H * 0.34, mapMinScroll(), 0);
}
function mapCurrentChapter() {
  const centerY = H * 0.45 - mapScroll - mapTopPad();
  return getChapter(clamp(Math.round(centerY / MAP_STEP) + 1, 1, TOTAL_LEVELS));
}

/* ---------- 按鈕配置與觸控 ---------- */
function getButtons() {
  const list = [];
  const cx = W / 2;
  const soundBtn = { id: 'sound', x: W - 52 - SAFE.right, y: SAFE.top + 10, w: 40, h: 40, label: isSoundOn() ? '🔊' : '🔇', icon: true };
  if (scene === 'menu') {
    const by = Math.max(H * 0.54, SAFE.top + 320);
    list.push({ id: 'play', x: cx - 130, y: by, w: 260, h: 66, label: `▶ 開始冒險（第 ${save.unlocked} 關）`, primary: true });
    list.push({ id: 'map',  x: cx - 130, y: by + 80, w: 126, h: 50, label: '🗺 地圖選關', accent: true });
    list.push({ id: 'help', x: cx + 4,   y: by + 80, w: 126, h: 50, label: '📖 玩法介紹' });
    list.push(soundBtn);
  } else if (scene === 'map') {
    list.push({ id: 'menu', x: SAFE.left + 12, y: SAFE.top + 10, w: 78, h: 38, label: '‹ 首頁', small: true });
    list.push(soundBtn);
    list.push({ id: 'ch_prev', x: SAFE.left + 12, y: SAFE.top + 56, w: 78, h: 32, label: '◀ 上章', small: true });
    list.push({ id: 'ch_next', x: W - 90 - SAFE.right, y: SAFE.top + 56, w: 78, h: 32, label: '下章 ▶', small: true });
    list.push({ id: 'map_latest', x: cx - 86, y: H - SAFE.bottom - 52, w: 172, h: 40, label: `📍 最新第 ${save.unlocked} 關`, accent: true, small: true });
  } else if (scene === 'help') {
    list.push({ id: 'menu', x: cx - 90, y: H - SAFE.bottom - 78, w: 180, h: 52, label: '返回首頁', primary: true });
  } else if (scene === 'game') {
    list.push({ id: 'pause', x: W - 48 - SAFE.right, y: SAFE.top + 8, w: 36, h: 36, label: '❚❚', icon: true });
    if (preLevelModal) {
      list.push({ id: 'pre_go', x: cx - 110, y: H * 0.56, w: 220, h: 56, label: '開始挑戰 ▶', primary: true });
      list.push({ id: 'tomap',  x: cx - 110, y: H * 0.56 + 68, w: 220, h: 46, label: '回地圖' });
    } else if (resultModal) {
      if (resultModal.win && curLevelId < TOTAL_LEVELS) list.push({ id: 'next', x: cx - 110, y: H * 0.62, w: 220, h: 56, label: '下一關 ▶', primary: true });
      list.push({ id: 'retry', x: cx - 110, y: H * 0.62 + (resultModal.win && curLevelId < TOTAL_LEVELS ? 68 : 0), w: 220, h: 50, label: resultModal.win ? '再玩一局' : '重新挑戰', primary: !resultModal.win });
      list.push({ id: 'tomap', x: cx - 110, y: H * 0.62 + (resultModal.win && curLevelId < TOTAL_LEVELS ? 128 : 62), w: 220, h: 46, label: '回地圖' });
    } else if (paused) {
      list.push({ id: 'resume', x: cx - 110, y: H * 0.40, w: 220, h: 54, label: '繼續遊戲', primary: true });
      list.push({ id: 'retry',  x: cx - 110, y: H * 0.40 + 66, w: 220, h: 48, label: '重新開始' });
      list.push({ id: 'tomap',  x: cx - 110, y: H * 0.40 + 124, w: 220, h: 48, label: '回地圖' });
    } else if (!sugarActive) {
      if (game && game.palReady) {
        list.push({ id: 'palsmash', x: boardX + boardPx / 2 + 4, y: SAFE.top + 80, w: boardPx / 2 - 4, h: 24, palBtn: true, active: boosterMode === 'palsmash' });
      }
      const bw = Math.min(82, (Math.min(W, 430) - 24) / 4);
      const bx0 = (W - bw * 4) / 2, by = H - SAFE.bottom - 62;
      BOOSTERS_DEF.forEach((bm, k) => {
        list.push({ id: 'b_' + bm.id, x: bx0 + k * bw + 3, y: by, w: bw - 6, h: 54, booster: bm, count: save.boosters[bm.id] || 0, active: boosterMode === bm.id });
      });
    }
  }
  return list;
}

function handleButton(b) {
  unlockAudio();
  if (b.id.startsWith('b_')) { applyBooster(b.id.slice(2)); return; }
  sfxTap();
  switch (b.id) {
    case 'sound': setSound(!isSoundOn()); break;
    case 'play': startLevel(save.unlocked); break;
    case 'map': case 'tomap': paused = false; preLevelModal = false; resultModal = null; sugarActive = false; busy = false; epoch++; scene = 'map'; jumpMapTo(save.unlocked); break;
    case 'help': scene = 'help'; break;
    case 'menu': paused = false; scene = 'menu'; break;
    case 'pause': if (!preLevelModal && !resultModal && !sugarActive) { paused = !paused; queuedSwap = null; } break;
    case 'resume': paused = false; break;
    case 'palsmash': if (game && game.palReady) { boosterMode = boosterMode === 'palsmash' ? null : 'palsmash'; queuedSwap = null; } break;
    case 'pre_go':
      preLevelModal = false;
      if (game.bossGifted) {
        sfxFishSwim();
        sfxSpecialCreate();
        vfx.showToast('👑 魔王救援開局禮：已贈送 🐟 果凍魚＋⚡ 條紋萌寵！', 2200);
      } else if (game.cfg.tip) vfx.showToast(game.cfg.tip, 2200);
      if (game.superBall) sfxZap();
      break;
    case 'next': startLevel(curLevelId + 1); break;
    case 'retry': startLevel(curLevelId); break;
    case 'ch_prev': { const c = mapCurrentChapter(); jumpMapTo(Math.max(1, (c.id - 2) * 20 + 1)); break; }
    case 'ch_next': { const c = mapCurrentChapter(); jumpMapTo(Math.min(TOTAL_LEVELS, c.id * 20 + 1)); break; }
    case 'map_latest': jumpMapTo(save.unlocked); break;
  }
}

/* ---------- 指標事件 ---------- */
let ptrDown = false, downCell = -1, downX = 0, downY = 0, swiped = false, mapDownY = 0, mapDownScroll = 0, mapMoved = false;

function evPos(e) {
  const t = e.touches ? e.touches[0] : e;
  const r = canvas.getBoundingClientRect();
  return { x: t.clientX - r.left, y: t.clientY - r.top };
}
function cellAt(x, y) {
  const c = Math.floor((x - boardX) / tile), r = Math.floor((y - boardY) / tile);
  return (c >= 0 && c < GW && r >= 0 && r < GH) ? idx(r, c) : -1;
}
function onDown(e) {
  unlockAudio();
  const p = evPos(e);
  ptrDown = true;
  if (scene === 'game' && sugarActive) { sugarSkipRequested = true; return; }
  const btns = getButtons();
  for (let i = btns.length - 1; i >= 0; i--) {
    const b = btns[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { handleButton(b); return; }
  }
  if (scene === 'map') {
    mapVel = 0; mapDownY = p.y; mapDownScroll = mapScroll; mapMoved = false;
    mapSamples = [{ y: p.y, t: performance.now() }];
    return;
  }
  if (scene === 'game' && !paused && !preLevelModal && !resultModal && !sugarActive) {
    const ci = cellAt(p.x, p.y);
    if (ci < 0 || !game.mask[ci]) { selCell = -1; return; }
    if (!busy && (boosterMode === 'hammer' || boosterMode === 'palsmash')) {
      busy = true;
      const isPal = boosterMode === 'palsmash';
      const res = isPal ? usePalSmash(game, ci) : useHammer(game, ci);
      boosterMode = null;
      if (!res) { sfxInvalid(); busy = false; return; }
      if (isPal) sfxBomb();
      if (!isPal) {
        save.boosters.hammer = Math.max(0, (save.boosters.hammer || 1) - 1);
        persist();
      }
      playPhases(res.phases, epoch).then(() => finishAfterMove(res, epoch));
      return;
    }
    downCell = ci; downX = p.x; downY = p.y; swiped = false; idleMs = 0;
  }
}
function onMove(e) {
  if (!ptrDown) return;
  const p = evPos(e);
  if (scene === 'map') {
    const dy = p.y - mapDownY;
    if (Math.abs(dy) > 6) mapMoved = true;
    mapScroll = clamp(mapDownScroll + dy, mapMinScroll(), 0);
    const now = performance.now();
    mapSamples.push({ y: p.y, t: now });
    while (mapSamples.length > 2 && now - mapSamples[0].t > 120) mapSamples.shift();
    return;
  }
  if (scene === 'game' && downCell >= 0 && !swiped) {
    const dx = p.x - downX, dy = p.y - downY;
    if (Math.hypot(dx, dy) >= tile * 0.36) {
      swiped = true;
      const r = rowOf(downCell), c = colOf(downCell);
      let nr = r, nc = c;
      if (Math.abs(dx) > Math.abs(dy)) nc += dx > 0 ? 1 : -1;
      else nr += dy > 0 ? 1 : -1;
      if (nr >= 0 && nr < GH && nc >= 0 && nc < GW) {
        const target = idx(nr, nc);
        selCell = -1;
        if (busy) {
          if (!boosterMode) queuedSwap = [downCell, target];
        } else {
          performSwap(downCell, target);
        }
      }
      downCell = -1;
    }
  }
}
function onUp(e) {
  if (!ptrDown) return;
  ptrDown = false;
  if (scene === 'map') {
    if (!mapMoved) {
      const t = e.changedTouches ? e.changedTouches[0] : e;
      const r = canvas.getBoundingClientRect();
      const x = t.clientX - r.left, y = t.clientY - r.top;
      for (let lv = 1; lv <= TOTAL_LEVELS; lv++) {
        if (lv > save.unlocked) continue;
        const ny = mapNodeY(lv);
        if (ny < -40 || ny > H + 40) continue;
        const nx = mapNodeX(lv);
        if (Math.hypot(x - nx, y - ny) <= 30) { sfxTap(); startLevel(lv); return; }
      }
    } else if (mapSamples.length >= 2) {
      const first = mapSamples[0], last = mapSamples[mapSamples.length - 1];
      const dt = Math.max(16, last.t - first.t);
      mapVel = clamp((last.y - first.y) / dt, -2.8, 2.8);
    }
    return;
  }
  if (scene === 'game' && downCell >= 0 && !swiped && !busy) {
    if (selCell < 0) { selCell = downCell; sfxTap(); }
    else if (selCell === downCell) { selCell = -1; }
    else {
      const dr = Math.abs(rowOf(selCell) - rowOf(downCell)), dc = Math.abs(colOf(selCell) - colOf(downCell));
      if (dr + dc === 1) { const prev = selCell; selCell = -1; performSwap(prev, downCell); }
      else { selCell = downCell; sfxTap(); }
    }
  }
  downCell = -1;
}

canvas.addEventListener('pointerdown', onDown);
canvas.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
canvas.addEventListener('wheel', (e) => {
  if (scene !== 'map') return;
  mapVel = 0;
  mapScroll = clamp(mapScroll - e.deltaY * 0.8, mapMinScroll(), 0);
}, { passive: true });

/* ---------- 繪製：背景與物件 ---------- */
function drawStageBackground(th) {
  const key = `${th.idx}_${W}_${H}`;
  if (bgCache.key !== key) {
    const cv = bgCache.cv || document.createElement('canvas');
    cv.width = Math.max(1, W); cv.height = Math.max(1, H);
    const g = cv.getContext('2d');
    const lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, th.bgTop); lg.addColorStop(0.55, th.bgMid); lg.addColorStop(1, th.bgBot);
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    // 柔光圓弧山丘
    g.globalAlpha = 0.16; g.fillStyle = th.a1;
    g.beginPath(); g.moveTo(0, H); g.quadraticCurveTo(W * 0.3, H * 0.72, W * 0.7, H * 0.84); g.lineTo(W, H * 0.78); g.lineTo(W, H); g.closePath(); g.fill();
    g.fillStyle = th.a2;
    g.beginPath(); g.moveTo(0, H * 0.88); g.quadraticCurveTo(W * 0.55, H * 0.78, W, H * 0.9); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    bgCache = { key, cv };
  }
  ctx.drawImage(bgCache.cv, 0, 0, W, H);
  // 輕盈浮動糖星微粒
  for (let k = 0; k < 10; k++) {
    const x = ((k * 73 + 20) % 100) / 100 * W;
    const y = (((k * 47) / 100 * H + clock * 0.014) % H);
    const tw = Math.abs(Math.sin(clock * 0.002 + k));
    drawSparkle(ctx, x, y, 2.5 + 3 * tw, 0.15 + 0.35 * tw, k % 2 ? th.a1 : th.a2);
  }
}

function drawButton(b) {
  if (b.palBtn) {
    const pulse = 0.55 + 0.45 * Math.sin(clock * 0.008);
    ctx.save();
    const g = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
    if (b.active) { g.addColorStop(0, '#ffe88a'); g.addColorStop(1, '#ff9d2e'); }
    else { g.addColorStop(0, '#ffb838'); g.addColorStop(1, '#ff68a0'); }
    ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 6 + pulse * 8;
    ctx.fillStyle = g; roundRectPath(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 1.6; ctx.strokeStyle = b.active ? '#fff' : `rgba(255,255,255,${0.55 + pulse * 0.4})`;
    roundRectPath(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke();
    ctx.fillStyle = '#3b1500'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = "bold 11px -apple-system, 'PingFang TC', sans-serif";
    ctx.fillText(b.active ? '🐾 點擊棋格重擊！' : '⚡ 點擊施放萌寵重擊！', b.x + b.w / 2, b.y + b.h / 2 + 0.5);
    return;
  }
  if (b.booster) {
    const out = b.count <= 0, cx = b.x + b.w / 2, r = b.h * 0.32;
    ctx.save();
    const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    if (b.active) { g.addColorStop(0, '#ffe696'); g.addColorStop(1, '#ffb03a'); ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 14; }
    else { g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0.12)'); }
    ctx.fillStyle = g; roundRectPath(ctx, b.x, b.y, b.w, b.h, r); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 1.4; ctx.strokeStyle = b.active ? '#fff' : 'rgba(255,255,255,0.45)';
    roundRectPath(ctx, b.x, b.y, b.w, b.h, r); ctx.stroke();
    ctx.save(); ctx.globalAlpha = out ? 0.42 : 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '19px sans-serif'; ctx.fillText(b.booster.icon, cx, b.y + b.h * 0.38);
    ctx.font = "bold 11px -apple-system, 'PingFang TC', sans-serif"; ctx.fillStyle = b.active ? '#5c2a00' : '#f7e4ff';
    ctx.fillText(b.booster.name, cx, b.y + b.h * 0.76);
    ctx.restore();
    const bx = b.x + b.w - 9, by = b.y + 9;
    ctx.fillStyle = out ? '#7a7086' : '#ff4d8d';
    ctx.beginPath(); ctx.arc(bx, by, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.count, bx, by + 0.5);
    return;
  }
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = b.icon ? b.h * 0.34 : Math.min(b.h / 2, 28);
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  if (b.primary) { g.addColorStop(0, '#ff98c8'); g.addColorStop(1, '#ff4384'); }
  else if (b.accent) { g.addColorStop(0, '#72dcff'); g.addColorStop(1, '#3184e0'); }
  else { g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0.12)'); }
  ctx.save();
  if (b.primary || b.accent) { ctx.shadowColor = b.primary ? 'rgba(255,67,132,0.5)' : 'rgba(49,132,224,0.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4; }
  ctx.fillStyle = g; roundRectPath(ctx, b.x, b.y, b.w, b.h, r); ctx.fill();
  ctx.restore();
  ctx.save(); roundRectPath(ctx, b.x, b.y, b.w, b.h, r); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  roundRectPath(ctx, b.x + b.w * 0.06, b.y + 3, b.w * 0.88, b.h * 0.4, r * 0.6); ctx.fill();
  ctx.restore();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  roundRectPath(ctx, b.x, b.y, b.w, b.h, r); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.round(b.icon ? 17 : (b.small ? b.h * 0.4 : Math.min(b.h * 0.36, 20)))}px -apple-system, 'PingFang TC', sans-serif`;
  ctx.fillText(b.label, cx, cy + 1);
}

function drawBoard() {
  if (!disp || !game) return;
  sprites.ensure(tile, DPR);
  // 棋盤深梅紫柔膠框
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
  const bg = ctx.createLinearGradient(0, boardY, 0, boardY + boardPx);
  bg.addColorStop(0, 'rgba(66,24,96,0.88)'); bg.addColorStop(1, 'rgba(32,10,50,0.92)');
  ctx.fillStyle = bg; roundRectPath(ctx, boardX - 8, boardY - 8, boardPx + 16, boardPx + 16, 20); ctx.fill();
  ctx.restore();
  ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  roundRectPath(ctx, boardX - 8, boardY - 8, boardPx + 16, boardPx + 16, 20); ctx.stroke();

  // 底格 + 果凍底層
  for (let i = 0; i < N; i++) {
    if (!game.mask[i]) continue;
    const r = rowOf(i), c = colOf(i), x = boardX + c * tile, y = boardY + r * tile;
    ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.035)';
    roundRectPath(ctx, x + 1, y + 1, tile - 2, tile - 2, 8); ctx.fill();
    const jv = disp.jelly[i];
    if (jv > 0) {
      const jg = ctx.createLinearGradient(0, y, 0, y + tile);
      if (jv >= 2) { jg.addColorStop(0, 'rgba(204,142,255,0.78)'); jg.addColorStop(1, 'rgba(136,64,230,0.68)'); }
      else { jg.addColorStop(0, 'rgba(190,132,255,0.50)'); jg.addColorStop(1, 'rgba(130,68,220,0.38)'); }
      ctx.fillStyle = jg; roundRectPath(ctx, x + 2, y + 2, tile - 4, tile - 4, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(240,210,255,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
      if (jv >= 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = `bold ${Math.round(tile * 0.28)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('2', x + tile / 2, y + tile / 2);
      }
    }
  }

  // 水果出口向下綠箭頭
  if (game.goals.some((g) => g.t === 'ingr')) {
    const by = Math.sin(clock * 0.007) * 3;
    ctx.save(); ctx.strokeStyle = 'rgba(128,255,165,0.9)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < N; i++) {
      if (!game.exits[i]) continue;
      const ax = boardX + cellX(colOf(i)), ay = boardY + (rowOf(i) + 1) * tile + 5 + by;
      ctx.beginPath(); ctx.moveTo(ax - tile * 0.16, ay - 3); ctx.lineTo(ax, ay + 4); ctx.lineTo(ax + tile * 0.16, ay - 3); ctx.stroke();
    }
    ctx.restore();
  }

  // 選取框 & 聰明提示呼吸環
  if (selCell >= 0) {
    const x = boardX + colOf(selCell) * tile, y = boardY + rowOf(selCell) * tile;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; roundRectPath(ctx, x + 2, y + 2, tile - 4, tile - 4, 8); ctx.stroke();
  }
  if (idleMs >= 4500 && hintMove && !busy && !preLevelModal && !resultModal) {
    const a = 0.35 + 0.4 * Math.sin(clock * 0.007);
    ctx.strokeStyle = `rgba(255,240,140,${a.toFixed(2)})`; ctx.lineWidth = 3;
    for (const hi of hintMove) {
      roundRectPath(ctx, boardX + colOf(hi) * tile + 3, boardY + rowOf(hi) * tile + 3, tile - 6, tile - 6, 8); ctx.stroke();
    }
  }

  // 萌寵棋子 + 障礙物
  for (let i = 0; i < N; i++) {
    if (!game.mask[i]) continue;
    const x = boardX + cellX(colOf(i)), y = boardY + cellY(rowOf(i));
    if (disp.frost[i] > 0) { drawFrostBlock(ctx, x, y, tile, disp.frost[i]); continue; }
    if (disp.choco[i] > 0) { drawChocoBlock(ctx, x, y, tile); continue; }
    const t = disp.tiles[i];
    if (!t) continue;
    const v = getVisTile(t, i);
    const armed = t.k === K.WRAP && t.a > 0;
    const dx = boardX + v.px + (armed ? Math.sin(clock * 0.08) * 1.4 : 0);
    const dy = boardY + v.py + (armed ? Math.cos(clock * 0.09) * 1.4 : 0);
    if (armed) {
      ctx.save(); ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3; ctx.shadowColor = '#ff9a2e'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(dx, dy, tile * 0.48, 0, TAU); ctx.stroke(); ctx.restore();
    }
    const pulse = isSpecial(t.k) ? 1 + 0.03 * Math.sin(clock * 0.005 + v.pulse) : 1;
    ctx.save(); ctx.globalAlpha = v.alpha;
    ctx.translate(dx, dy); ctx.scale(v.sx * v.sc * pulse, v.sy * v.sc * pulse);
    const sp = sprites.get(t.c, t.k);
    if (sp) { const dw = sp.width / DPR, dh = sp.height / DPR; ctx.drawImage(sp, -dw / 2, -dh / 2, dw, dh); }
    else drawPalTile(ctx, 0, 0, tile * 0.4, t.c, t.k);
    // 特殊糖斜向高光掃過
    if (isSpecial(t.k)) {
      const cyc = ((clock * 0.001 + v.pulse) % 2.4) / 0.55;
      if (cyc < 1) {
        const sr = tile * 0.41, pos = lerp(-sr * 1.4, sr * 1.4, cyc);
        ctx.save(); ctx.beginPath(); ctx.arc(0, 0, sr, 0, TAU); ctx.clip(); ctx.rotate(-0.65);
        const sg = ctx.createLinearGradient(pos - sr * 0.35, 0, pos + sr * 0.35, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.62)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg; ctx.fillRect(pos - sr * 0.35, -sr * 1.5, sr * 0.7, sr * 3);
        ctx.restore();
      }
    }
    ctx.restore();
    if (disp.lock[i] > 0) drawLockOverlay(ctx, dx, dy, tile);
  }

  vfx.drawBoardFX(ctx, boardX, boardY, tile, boardPx, drawFishIcon);
}

function drawHUD() {
  const top = SAFE.top + 8, barX = boardX + 68, barW = Math.max(120, boardPx - 116);
  // 左側大步數圓章（低步數 <=5 閃爍提醒）
  const low = game.movesLeft <= 5;
  const mx = boardX + 30, my = top + 34, mr = 29;
  ctx.save();
  ctx.shadowColor = low ? '#ff3d6e' : 'rgba(0,0,0,0.4)'; ctx.shadowBlur = low ? 16 : 10;
  const mg = ctx.createRadialGradient(mx - 8, my - 10, 4, mx, my, mr);
  if (low) { mg.addColorStop(0, '#ff98b0'); mg.addColorStop(1, '#e81c4d'); }
  else { mg.addColorStop(0, '#ff9cd0'); mg.addColorStop(1, '#d82c7a'); }
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.lineWidth = 2.2; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 24px sans-serif'; ctx.fillText(String(game.movesLeft), mx, my - 4);
  ctx.font = "bold 10px -apple-system, 'PingFang TC', sans-serif"; ctx.fillText('步數', mx, my + 16);

  // 右上第幾關 + 分數（為右上角暫停鈕留足間距）
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = "bold 15px -apple-system, 'PingFang TC', sans-serif";
  const lvLabel = `${game.cfg.boss ? '👑 ' : game.cfg.hard ? '⚡ ' : ''}第 ${curLevelId} 關`;
  ctx.fillText(lvLabel, barX, top + 12);
  if (game.superBall) {
    const tagX = barX + ctx.measureText(lvLabel).width + 8;
    roundRectPath(ctx, tagX, top + 3, 66, 17, 8);
    ctx.fillStyle = 'rgba(255,140,40,0.88)'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = "bold 10px -apple-system, 'PingFang TC', sans-serif";
    ctx.textAlign = 'center'; ctx.fillText('🔥 超級彩球', tagX + 33, top + 12);
  }
  ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif';
  ctx.fillText(game.score.toLocaleString(), barX + barW, top + 12);

  // 三星進度條（含即時釘標與冰藍 Sugar Star）
  const st = game.cfg.stars || [1000, 2000, 3000];
  const prog = clamp01(game.score / Math.max(1, st[2]));
  const barY = top + 26, barH = 12;
  if (hudPulse > 0) {
    ctx.save(); ctx.globalAlpha = hudPulse * 0.7; ctx.strokeStyle = '#ffe98a'; ctx.lineWidth = 2;
    roundRectPath(ctx, barX - 2, barY - 2, barW + 4, barH + 4, 8); ctx.stroke(); ctx.restore();
  }
  const sg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  if (liveStars >= 3) { sg.addColorStop(0, '#72e6ff'); sg.addColorStop(1, '#4ca8ff'); }
  else { sg.addColorStop(0, '#ffe47a'); sg.addColorStop(1, '#ff9a2e'); }
  drawJellyBar(ctx, barX, barY, barW, barH, prog, sg);
  [st[0] / st[2], st[1] / st[2], 1.0].forEach((ratio, sIdx) => {
    const sx = barX + barW * clamp01(ratio) - (sIdx === 2 ? 6 : 0), sy = barY + barH / 2;
    const earned = liveStars > sIdx;
    const pop = starPopTimers[sIdx] > 0 ? 1 + 0.45 * Math.sin((starPopTimers[sIdx] / 520) * Math.PI) : 1;
    ctx.save(); ctx.translate(sx, sy); ctx.scale(pop, pop);
    starPath(ctx, 0, 0, earned ? 7.5 : 5.5, earned ? 3.5 : 2.5, 5);
    ctx.fillStyle = earned ? (liveStars >= 3 ? '#7fe2ff' : '#FFD23E') : 'rgba(255,255,255,0.36)';
    if (earned) { ctx.shadowColor = liveStars >= 3 ? '#74dcff' : '#FFD23E'; ctx.shadowBlur = 8; }
    ctx.fill(); ctx.restore();
  });

  // 目標膠囊列
  const gy = top + 46, gw = game.goals.length > 1 ? (barW - 8) / 2 : barW;
  game.goals.forEach((g, k) => {
    const gx = barX + k * (gw + 8), gs = goalState(game, g), meta = GOAL_META[g.t];
    roundRectPath(ctx, gx, gy, gw, 22, 11);
    ctx.fillStyle = gs.done ? 'rgba(62,190,120,0.45)' : 'rgba(24,8,40,0.55)'; ctx.fill();
    ctx.strokeStyle = gs.done ? '#7ff0a4' : 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.font = "bold 11px -apple-system, 'PingFang TC', sans-serif";
    ctx.fillStyle = gs.done ? '#d4ffdf' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const icon = g.t === 'color' ? '●' : meta.icon;
    const txt = gs.done ? `✓ ${meta.name}` : (g.t === 'score' ? `${icon} ${gs.cur}/${gs.need}` : `${icon} ${meta.name} ${gs.rem}`);
    ctx.fillText(txt, gx + gw / 2, gy + 11.5);
  });

  // 雙充能條：左＝彩虹充能（P0）、右＝萌寵重擊（P1；集滿後由按鈕層繪製閃耀觸發鈕）
  const cy = SAFE.top + 80, halfW = boardPx / 2 - 4, chH = 24;
  const rProg = clamp01(game.rainbowCharge / Math.max(1, game.rainbowMax));
  const rg = ctx.createLinearGradient(boardX, 0, boardX + halfW, 0);
  rg.addColorStop(0, '#ff6ea6'); rg.addColorStop(0.5, '#ffe066'); rg.addColorStop(1, '#58e2ff');
  drawJellyBar(ctx, boardX, cy, halfW, chH, rProg, rg);
  ctx.fillStyle = '#fff'; ctx.font = "bold 10.5px -apple-system, 'PingFang TC', sans-serif";
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`🌈 彩虹充能 ${game.rainbowCharge}/${game.rainbowMax}`, boardX + halfW / 2, cy + chH / 2 + 0.5);

  if (!game.palReady) {
    const px = boardX + boardPx / 2 + 4;
    const pProg = clamp01(game.palCharge / Math.max(1, game.palMax));
    const pg = ctx.createLinearGradient(px, 0, px + halfW, 0);
    pg.addColorStop(0, '#ffae42'); pg.addColorStop(1, '#ff6198');
    drawJellyBar(ctx, px, cy, halfW, chH, pProg, pg);
    ctx.fillStyle = '#fff'; ctx.font = "bold 10.5px -apple-system, 'PingFang TC', sans-serif";
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`🐾 萌寵重擊 ${game.palCharge}/${game.palMax}`, px + halfW / 2, cy + chH / 2 + 0.5);
  }

  // 最後 5 步心跳脈衝邊框警示（Near-Miss 張力）
  if (low && !resultModal && !preLevelModal && !sugarActive) {
    const pa = 0.25 + 0.35 * Math.abs(Math.sin(clock * 0.008));
    ctx.save(); ctx.strokeStyle = `rgba(255,64,108,${pa.toFixed(2)})`; ctx.lineWidth = 4;
    roundRectPath(ctx, boardX - 9, boardY - 9, boardPx + 18, boardPx + 18, 22); ctx.stroke(); ctx.restore();
  }

  if (boosterMode) {
    ctx.save(); ctx.fillStyle = '#ffd34d'; ctx.font = "bold 13px -apple-system, 'PingFang TC', sans-serif";
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const msg = boosterMode === 'hammer'
      ? '🔨 點擊任一格子敲擊（再點道具取消）'
      : boosterMode === 'palsmash'
        ? '🐾 點擊任一格子免費施放萌寵重擊！'
        : '🔀 交換任意兩隻相鄰萌寵（不限是否連線）';
    ctx.fillText(msg, W / 2, boardY - 14);
    ctx.restore();
  }
  if (sugarActive) {
    ctx.save();
    roundRectPath(ctx, W / 2 - 125, H - SAFE.bottom - 50, 250, 32, 16);
    ctx.fillStyle = 'rgba(26, 8, 44, 0.78)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,215,90,0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#ffe98a'; ctx.font = "bold 13px -apple-system, 'PingFang TC', sans-serif";
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('點一下螢幕可加速跳過演出 ▶', W / 2, H - SAFE.bottom - 34);
    ctx.restore();
  }
}

function drawPreLevelModal() {
  ctx.fillStyle = 'rgba(12,4,22,0.58)'; ctx.fillRect(0, 0, W, H);
  const pw = Math.min(W - 36, 320), px = (W - pw) / 2, py = H * 0.24, ph = H * 0.56 + 132 - py;
  drawGlossyPanel(ctx, px, py, pw, ph, 28);
  drawMascot(ctx, W / 2, py - 6, 78, clock, 'idle');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.font = "bold 28px -apple-system, 'PingFang TC', sans-serif";
  ctx.fillText(`第 ${curLevelId} 關`, W / 2, py + 58);
  ctx.fillStyle = '#ffe48a'; ctx.font = "bold 13px -apple-system, 'PingFang TC', sans-serif";
  ctx.fillText(`${game.cfg.chapterName} · 限 ${game.cfg.moves} 步`, W / 2, py + 86);
  let badgeY = py + 104;
  if (game.cfg.boss) {
    ctx.fillStyle = '#ffcf70'; ctx.font = "bold 11.5px -apple-system, 'PingFang TC', sans-serif";
    ctx.fillText('👑 萌寵救援挑戰 · 開局贈果凍魚＋條紋', W / 2, badgeY);
    badgeY += 16;
  }
  if ((save.winStreak || 0) >= 5) {
    ctx.fillStyle = '#7fe2ff'; ctx.font = "bold 11px -apple-system, 'PingFang TC', sans-serif";
    ctx.fillText(`🔥 ${save.winStreak} 連勝！彩球升級【超級雙色彩球】`, W / 2, badgeY);
  } else if ((save.winStreak || 0) >= 2) {
    ctx.fillStyle = '#ffc5e3'; ctx.font = "bold 11px -apple-system, 'PingFang TC', sans-serif";
    ctx.fillText(`🔥 ${save.winStreak} 連勝（滿 5 連勝解鎖超級彩球）`, W / 2, badgeY);
  }
  // 目標卡片內容
  let gy = py + 142;
  for (const g of game.goals) {
    const gs = goalState(game, g), meta = GOAL_META[g.t];
    roundRectPath(ctx, px + 24, gy - 18, pw - 48, 36, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = "bold 15px -apple-system, 'PingFang TC', sans-serif";
    const extra = g.t === 'color' ? `（${PALETTE[g.c].name}）` : '';
    ctx.fillText(`${meta.icon} ${meta.name}${extra} × ${gs.need}`, W / 2, gy);
    gy += 44;
  }
}

function drawResultModal() {
  ctx.fillStyle = 'rgba(12,4,22,0.58)'; ctx.fillRect(0, 0, W, H);
  const win = resultModal.win;
  const pw = Math.min(W - 36, 326), px = (W - pw) / 2, py = H * 0.22;
  const hasNext = win && curLevelId < TOTAL_LEVELS;
  const ph = (H * 0.62 + (hasNext ? 190 : 124)) - py;
  drawGlossyPanel(ctx, px, py, pw, ph, 28);
  drawMascot(ctx, W / 2, py - 8, 82, clock, win ? 'cheer' : 'idle');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.font = "bold 32px -apple-system, 'PingFang TC', sans-serif";
  ctx.fillText(win ? `第 ${curLevelId} 關 過關！` : '步數用盡了！', W / 2, py + 58);

  if (win) {
    // 依序彈入三星動畫（0 / 280 / 560ms）
    for (let i = 0; i < 3; i++) {
      const sx = W / 2 + (i - 1) * 52, sy = py + 114;
      ctx.save(); ctx.translate(sx, sy); starPath(ctx, 0, 0, 24, 11, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill(); ctx.restore();
      if (i < resultModal.stars) {
        const p = clamp01((winStarAnim - i * 280) / 260);
        if (p > 0) {
          const sc = easeOutBack(p);
          ctx.save(); ctx.translate(sx, sy); ctx.scale(sc, sc);
          if (p < 0.85) { ctx.globalAlpha = (1 - p) * 0.7; ctx.fillStyle = '#ff98c8'; ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
          starPath(ctx, 0, 0, 24, 11, 5); ctx.fillStyle = '#FFD23E'; ctx.shadowColor = '#FFD23E'; ctx.shadowBlur = 14; ctx.fill();
          ctx.restore();
        }
      }
    }
    ctx.fillStyle = '#f2dcff'; ctx.font = "bold 18px -apple-system, sans-serif";
    ctx.fillText(`總分 ${resultModal.score.toLocaleString()}`, W / 2, py + 162);
    if (resultModal.boss) {
      ctx.fillStyle = '#ffd34d'; ctx.font = "bold 13px -apple-system, 'PingFang TC', sans-serif";
      ctx.fillText('👑 魔王通關獎勵：🔨 小木鎚 +1、🔀 自由換 +1', W / 2, py + 190);
    }
  } else {
    ctx.fillStyle = '#f2dcff'; ctx.font = "16px -apple-system, 'PingFang TC', sans-serif";
    ctx.fillText(`得分 ${resultModal.score.toLocaleString()} · 差一點點就過關！`, W / 2, py + 118);
  }
}

function drawMenu() {
  drawStageBackground(getStageTheme(save.unlocked));
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const titleY = SAFE.top + 88;
  ctx.save(); ctx.translate(W / 2, titleY + Math.sin(clock * 0.0025) * 3);
  ctx.font = `bold ${Math.min(48, Math.round(W * 0.12))}px -apple-system, 'PingFang TC', sans-serif`;
  ctx.lineWidth = 7; ctx.strokeStyle = '#4e1248'; ctx.strokeText('果凍萌寵', 0, 0);
  const tg = ctx.createLinearGradient(-90, -20, 90, 20);
  tg.addColorStop(0, '#fff'); tg.addColorStop(0.5, '#ff9cd0'); tg.addColorStop(1, '#ffd34d');
  ctx.fillStyle = tg; ctx.fillText('果凍萌寵', 0, 0);
  ctx.font = "bold 13px -apple-system, 'PingFang TC', sans-serif";
  ctx.fillStyle = '#ffe98a'; ctx.fillText('JELLY PALS · 純限步策略 200 關', 0, 36);
  ctx.restore();

  // 展示一排 6 隻果凍萌寵大集合
  const rowY = SAFE.top + 225, span = Math.min(W - 36, 330);
  for (let c = 0; c < 6; c++) {
    const px = W / 2 + (c - 2.5) * (span / 6);
    const py = rowY + Math.sin(clock * 0.004 + c * 0.8) * 6;
    drawPalTile(ctx, px, py, Math.min(26, span / 14), c, K.NORMAL);
  }
  drawMascot(ctx, W / 2, rowY + 62, 74, clock, 'idle');

  for (const b of getButtons()) drawButton(b);
  ctx.fillStyle = '#eed8ff'; ctx.font = "bold 12px -apple-system, 'PingFang TC', sans-serif";
  ctx.fillText(`進度 ${save.unlocked}/${TOTAL_LEVELS} 關 · ★ ${totalStars()}/${TOTAL_LEVELS * 3}`, W / 2, H - SAFE.bottom - 26);
}

function drawMap() {
  const ch = mapCurrentChapter();
  const lg = ctx.createLinearGradient(0, 0, 0, H);
  ch.map.forEach((col, i) => lg.addColorStop(i / (ch.map.length - 1), col));
  ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);

  const minLv = clamp(Math.floor((-mapScroll - mapTopPad() - 80) / MAP_STEP) + 1, 1, TOTAL_LEVELS);
  const maxLv = clamp(Math.ceil((H - mapScroll - mapTopPad() + 80) / MAP_STEP) + 1, 1, TOTAL_LEVELS);
  const headerH = SAFE.top + 98;

  // 裁切至頂欄下方，避免捲動路徑與節點遮擋/穿過頂欄文字
  ctx.save();
  ctx.beginPath(); ctx.rect(0, headerH, W, H - headerH); ctx.clip();

  // 粉白彎道小路
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 18;
  ctx.beginPath();
  for (let lv = minLv; lv <= maxLv; lv++) { const x = mapNodeX(lv), y = mapNodeY(lv); lv === minLv ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,130,190,0.85)'; ctx.lineWidth = 5; ctx.setLineDash([10, 12]); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();

  for (let lv = minLv; lv <= maxLv; lv++) {
    const x = mapNodeX(lv), y = mapNodeY(lv), unlocked = lv <= save.unlocked, st = save.stars[lv - 1] || 0;
    const cfg = getLevel(lv);
    if ((lv - 1) % 20 === 0) {
      const cObj = getChapter(lv);
      roundRectPath(ctx, W / 2 - 120, y - 56, 240, 24, 12);
      ctx.fillStyle = 'rgba(30,10,48,0.78)'; ctx.fill();
      ctx.fillStyle = '#ffe98a'; ctx.font = "bold 12px -apple-system, 'PingFang TC', sans-serif";
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${cObj.icon} 第 ${cObj.id} 章 · ${cObj.name}`, W / 2, y - 44);
    }
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, 24, 0, TAU);
    ctx.fillStyle = unlocked ? (cfg.boss ? '#ff9d2e' : '#ff4d8d') : 'rgba(120,96,150,0.7)'; ctx.fill();
    ctx.lineWidth = cfg.boss ? 3 : 2.2; ctx.strokeStyle = unlocked ? '#fff' : 'rgba(255,255,255,0.35)'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `bold ${lv >= 100 ? 15 : 17}px sans-serif`;
    ctx.fillText(unlocked ? String(lv) : '🔒', x, y + 1);
    if (unlocked) {
      for (let s = 0; s < 3; s++) {
        ctx.save(); ctx.translate(x + (s - 1) * 14, y - 31);
        starPath(ctx, 0, 0, 6, 2.8, 5); ctx.fillStyle = s < st ? '#FFD23E' : 'rgba(255,255,255,0.4)'; ctx.fill(); ctx.restore();
      }
    }
    ctx.restore();
  }
  ctx.restore();

  // 實心柔暗頂欄（與兩側按鈕留出寬裕間距）
  const hb = ctx.createLinearGradient(0, 0, 0, headerH);
  hb.addColorStop(0, 'rgba(34,10,58,0.96)'); hb.addColorStop(1, 'rgba(46,16,74,0.88)');
  ctx.fillStyle = hb; ctx.fillRect(0, 0, W, headerH);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(0, headerH - 1, W, 1);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe98a'; ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`★ ${totalStars()} / ${TOTAL_LEVELS * 3}`, W / 2, SAFE.top + 29);
  ctx.fillStyle = '#fff'; ctx.font = "bold 13px -apple-system, 'PingFang TC', sans-serif";
  ctx.fillText(`${ch.icon} 第 ${ch.id} 章 · ${ch.name}`, W / 2, SAFE.top + 72);
  for (const b of getButtons()) drawButton(b);
}

function drawHelp() {
  drawStageBackground(getStageTheme(1));
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.font = "bold 28px -apple-system, 'PingFang TC', sans-serif"; ctx.fillText('果凍萌寵 玩法說明', W / 2, SAFE.top + 48);
  const rows = [
    ['🐾', '純限步策略：在有限步數內達標，剩餘步數越大連爆越多！'],
    ['🍬', '4 連 → 條紋萌寵 ｜ T/L 形 → 二段連爆包裝 ｜ 5 連 → 彩球'],
    ['🐟', '2×2 方塊（10關解鎖）→ 果凍魚；魔王關開局加贈魚＋條紋！'],
    ['🌈', '彩虹充能：觸發特殊糖集滿 6 格，自動生成 1 顆彩虹球！'],
    ['⚡', '萌寵重擊：累積消除集滿後，手動點擊任一格子免費敲擊！'],
    ['🔥', '5 連勝啟動【超級彩球】：自合彩球升級為雙色全盤消除！'],
    ['🧁', '糖霜、果凍、糖鎖、巧克力與櫻桃隨關卡逐步解鎖！'],
  ];
  let y = SAFE.top + 104;
  const lx = Math.max(20, W / 2 - 160);
  ctx.textAlign = 'left';
  for (const [ic, tx] of rows) {
    ctx.font = '19px sans-serif'; ctx.fillText(ic, lx, y);
    ctx.font = "13px -apple-system, 'PingFang TC', sans-serif"; ctx.fillStyle = '#eed8ff';
    ctx.fillText(tx, lx + 28, y);
    ctx.fillStyle = '#fff'; y += 44;
  }
  for (const b of getButtons()) drawButton(b);
}

function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (scene === 'menu') { drawMenu(); return; }
  if (scene === 'map')  { drawMap(); return; }
  if (scene === 'help') { drawHelp(); return; }

  drawStageBackground(getStageTheme(curLevelId));
  const [sx, sy] = vfx.getShakeOffset();
  ctx.save(); ctx.translate(sx, sy);
  drawBoard();
  ctx.restore();

  drawHUD();
  vfx.drawOverlayFX(ctx, W, H, clock);
  if (preLevelModal) drawPreLevelModal();
  else if (resultModal) drawResultModal();
  else if (paused) {
    ctx.fillStyle = 'rgba(12,4,22,0.55)'; ctx.fillRect(0, 0, W, H);
    drawGlossyPanel(ctx, W / 2 - 140, H * 0.25, 280, H * 0.15 + 196, 26);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = "bold 30px -apple-system, 'PingFang TC', sans-serif";
    ctx.fillText('暫停中', W / 2, H * 0.32);
  }
  for (const b of getButtons()) drawButton(b);
}

/* ---------- 主迴圈 ---------- */
function tick(dt) {
  if (!paused) clock += dt;
  updateTweens(dt);
  vfx.update(paused ? 0 : dt, () => { hudPulse = 1; });
  if (hudPulse > 0) hudPulse = Math.max(0, hudPulse - dt / 250);
  for (let i = 0; i < 3; i++) if (starPopTimers[i] > 0) starPopTimers[i] = Math.max(0, starPopTimers[i] - dt);
  if (resultModal && resultModal.win) {
    winStarAnim += dt;
    const hit = Math.min(resultModal.stars, Math.floor(winStarAnim / 280) + 1);
    while (winStarSfxDone < hit) { winStarSfxDone++; sfxStarEarn(winStarSfxDone); }
  }
  if (scene === 'map' && !ptrDown && Math.abs(mapVel) > 0.015) {
    const nxt = mapScroll + mapVel * dt, minS = mapMinScroll();
    if (nxt <= minS) { mapScroll = minS; mapVel = 0; }
    else if (nxt >= 0) { mapScroll = 0; mapVel = 0; }
    else { mapScroll = nxt; mapVel *= Math.pow(0.998, dt); }
  }
  if (scene === 'game' && !busy && !paused && !preLevelModal && !resultModal) idleMs += dt;
  tickBGM(dt, scene, paused);
}

let lastTs = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  if (!lastTs) lastTs = ts;
  const dt = Math.min(60, ts - lastTs); lastTs = ts;
  tick(dt);
  render();
}

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  SAFE = readSafeInsets();
  const topPad = SAFE.top + 114, botPad = SAFE.bottom + 80;
  const side = Math.min(W - 20, H - topPad - botPad);
  tile = Math.floor(side / GW);
  boardPx = tile * GW;
  boardX = Math.round((W - boardPx) / 2);
  boardY = Math.round(topPad + (H - topPad - botPad - boardPx) / 2);
  bgCache.key = '';
  if (disp) {
    for (let i = 0; i < N; i++) {
      const t = disp.tiles[i]; if (!t) continue;
      const v = visTiles.get(t.id); if (v) { v.px = cellX(colOf(i)); v.py = cellY(rowOf(i)); }
    }
  }
}
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(loop);

if (typeof window !== 'undefined') {
  window.JellyPals = {
    get scene() { return scene; },
    get level() { return curLevelId; },
    get game() { return game; },
    get busy() { return busy; },
    get resultModal() { return resultModal; },
    get preLevelModal() { return preLevelModal; },
    startLevel, performSwap, applyBooster, tick, render,
    dismissPre: () => { preLevelModal = false; },
  };
}
