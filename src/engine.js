/* ============================================================
   《果凍萌寵 Jelly Pals》核心規則引擎
   純邏輯、無 DOM：可在瀏覽器與 Node 中執行（自動化測試、機器人調關）。
   每一步操作回傳「階段 phases」清單（含盤面快照），由畫面層逐段演出。
   ============================================================ */
export const W = 9, H = 9, N = W * H;
export const K = { NORMAL: 0, SH: 1, SV: 2, WRAP: 3, BOMB: 4, FISH: 5, INGR: 6 };
export const isSpecial = (k) => k >= 1 && k <= 5;
export const idx = (r, c) => r * W + c;
export const rowOf = (i) => (i / W) | 0;
export const colOf = (i) => i % W;
export const inB = (r, c) => r >= 0 && r < H && c >= 0 && c < W;
const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const PTS = { tile: 60, jelly: 1000, frost: 200, lock: 200, choco: 200, ingr: 10000, sugarMove: 1500,
  sp: { 1: 120, 2: 120, 3: 200, 4: 300, 5: 100 } };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffleArr(a, rng) { for (let k = a.length - 1; k > 0; k--) { const j = (rng() * (k + 1)) | 0; const t = a[k]; a[k] = a[j]; a[j] = t; } return a; }
const sumArr = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };

function newTile(s, c, k = K.NORMAL) { return { id: s.nextId++, c, k, a: 0 }; }
export function cellOpen(s, i) { return !!s.mask[i] && !s.frost[i] && !s.choco[i]; }
export function matchColor(s, i) { const t = s.tiles[i]; return t && t.k !== K.INGR && t.k !== K.BOMB ? t.c : -1; }
function movable(s, i) { return !!s.mask[i] && !!s.tiles[i] && !s.lock[i]; }
function adjacent(a, b) { const dr = Math.abs(rowOf(a) - rowOf(b)), dc = Math.abs(colOf(a) - colOf(b)); return dr + dc === 1; }

/* ---------- 建立關卡 ----------
   layout：81 字元。'.' 一般  'x' 空洞  'j'/'J' 單/雙層果凍  '1'~'5' 鮮奶油棉花糖層數
           'L' 甘草糖鎖  'M' 糖鎖＋果凍  'C' 巧克力 */
export function createGame(cfg, seed = 1, opts = {}) {
  const s = {
    cfg, rng: mulberry32((seed * 2654435761 + (cfg.id || 0) * 97) >>> 0), fast: !!opts.fast,
    mask: new Uint8Array(N), tiles: new Array(N).fill(null),
    jelly: new Uint8Array(N), frost: new Uint8Array(N), lock: new Uint8Array(N), choco: new Uint8Array(N), exits: new Uint8Array(N),
    colors: cfg.colors || 5, fish: cfg.fish !== false, nextId: 1, score: 0,
    movesLeft: cfg.moves, movesUsed: 0, colorCount: [0, 0, 0, 0, 0, 0],
    ingrToSpawn: 0, ingrCollected: 0, ingrMax: cfg.ingrMax || 2, chocoHit: false,
    goals: cfg.goals.map((g) => ({ ...g })), init: {},
    rainbowCharge: 0, rainbowMax: 6,
    palCharge: 0, palMax: 30, palReady: false, palSmashesUsed: 0, palSmashCap: 2,
    chainRewardsLeft: 1,
    failStreak: opts.failStreak || 0, softRescueUsed: false,
    superBall: !!opts.superBall,
    bossGifted: false,
  };
  s.goalColors = new Set(s.goals.filter((g) => g.t === 'color').map((g) => g.c));
  const L = cfg.layout || '.'.repeat(N);
  for (let i = 0; i < N; i++) {
    const ch = L[i] || '.';
    if (ch === 'x') continue;
    s.mask[i] = 1;
    if (ch === 'j') s.jelly[i] = 1;
    else if (ch === 'J') s.jelly[i] = 2;
    else if (ch >= '1' && ch <= '5') s.frost[i] = +ch;
    else if (ch === 'L') s.lock[i] = 1;
    else if (ch === 'M') { s.lock[i] = 1; s.jelly[i] = 1; }
    else if (ch === 'C') s.choco[i] = 1;
  }
  for (let c = 0; c < W; c++) for (let r = H - 1; r >= 0; r--) { const i = idx(r, c); if (s.mask[i]) { s.exits[i] = 1; break; } }
  const ig = s.goals.find((g) => g.t === 'ingr');
  if (ig) {
    s.ingrToSpawn = ig.n;
    const cols = shuffleArr([...Array(W).keys()], s.rng);
    let placed = 0;
    for (const c of cols) {
      if (placed >= Math.min(s.ingrMax, ig.n)) break;
      for (let r = 0; r < H; r++) {
        const i = idx(r, c);
        if (!s.mask[i]) continue;
        if (s.frost[i] || s.choco[i] || s.lock[i] || s.exits[i]) break;
        s.tiles[i] = newTile(s, -1, K.INGR); placed++; break;
      }
    }
    s.ingrToSpawn -= placed;
  }
  fillInitial(s);
  if (cfg.boss && !opts.noBossGift) {
    const i1 = pickOpenNormalCell(s);
    if (i1 >= 0) s.tiles[i1].k = K.FISH;
    const i2 = pickOpenNormalCell(s);
    if (i2 >= 0) s.tiles[i2].k = s.rng() < 0.5 ? K.SH : K.SV;
    if (i1 >= 0 || i2 >= 0) s.bossGifted = true;
  }
  s.init = { jelly: sumArr(s.jelly), frost: sumArr(s.frost), lock: sumArr(s.lock), choco: sumArr(s.choco) };
  if ((cfg.id || 0) > 0 && (cfg.id || 0) <= 3 && !opts.noOpeningHook) plantOpeningHook(s);
  return s;
}

/** 前三關保證開局就能一步做出 4 連條紋，讓第一分鐘出現大場面。 */
export function plantOpeningHook(s) {
  const r = 5, c = 3;
  const a = idx(r, c), b = idx(r, c + 1), d = idx(r, c + 2), e = idx(r, c + 3);
  const donor = idx(r + 1, c + 2);
  if (![a, b, d, e, donor].every((i) => s.mask[i] && cellOpen(s, i))) return false;
  const backup = [a, b, d, e, donor].map((i) => (s.tiles[i] ? { ...s.tiles[i] } : null));
  const colorA = 0, colorB = Math.min(1, (s.colors || 5) - 1);
  const setN = (i, col) => {
    if (s.tiles[i] && s.tiles[i].k === K.NORMAL) s.tiles[i].c = col;
    else s.tiles[i] = newTile(s, col, K.NORMAL);
  };
  setN(a, colorA); setN(b, colorA); setN(d, colorB); setN(e, colorA); setN(donor, colorA);
  // 清掉可能被改色波及的鄰格同色，避免開局已成連線
  for (const i of [idx(r, c - 1), idx(r, c + 4), idx(r - 1, c), idx(r - 1, c + 1), idx(r - 1, c + 3), idx(r + 1, c), idx(r + 1, c + 1), idx(r + 1, c + 3)]) {
    if (i < 0 || i >= N || !s.tiles[i] || s.tiles[i].k !== K.NORMAL) continue;
    if (s.tiles[i].c === colorA) s.tiles[i].c = (colorA + 2) % Math.max(2, s.colors);
  }
  if (findGroups(s).length || !listMoves(s).some((m) => (m[0] === d && m[1] === donor) || (m[0] === donor && m[1] === d))) {
    [a, b, d, e, donor].forEach((i, k) => { s.tiles[i] = backup[k]; });
    return false;
  }
  s.openingHook = [donor, d];
  return true;
}

export function palChargeGain(clearedTotal) {
  if (clearedTotal <= 0) return 0;
  return Math.min(3, Math.max(1, Math.round(clearedTotal / 4)));
}

function fillInitial(s) {
  for (let attempt = 0; attempt < 300; attempt++) {
    for (let i = 0; i < N; i++) if (s.tiles[i] && s.tiles[i].k !== K.INGR) s.tiles[i] = null;
    for (let i = 0; i < N; i++) {
      if (!cellOpen(s, i) || s.tiles[i]) continue;
      let g = 0;
      do { s.tiles[i] = { id: 0, c: (s.rng() * s.colors) | 0, k: K.NORMAL, a: 0 }; } while (lineAt(s, i) && ++g < 40);
      s.tiles[i].id = s.nextId++;
    }
    if (!findGroups(s).length && listMoves(s).length) return;
  }
}

/* ---------- 配對偵測 ---------- */
function lineAt(s, i) {
  const col = matchColor(s, i); if (col < 0) return false;
  const r = rowOf(i), c = colOf(i);
  let n = 1;
  for (let k = c - 1; k >= 0 && matchColor(s, idx(r, k)) === col; k--) n++;
  for (let k = c + 1; k < W && matchColor(s, idx(r, k)) === col; k++) n++;
  if (n >= 3) return true;
  n = 1;
  for (let k = r - 1; k >= 0 && matchColor(s, idx(k, c)) === col; k--) n++;
  for (let k = r + 1; k < H && matchColor(s, idx(k, c)) === col; k++) n++;
  if (n >= 3) return true;
  if (s.fish) for (const [dr, dc] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
    const r0 = r + dr, c0 = c + dc;
    if (r0 < 0 || c0 < 0 || r0 + 1 >= H || c0 + 1 >= W) continue;
    if (matchColor(s, idx(r0, c0)) === col && matchColor(s, idx(r0, c0 + 1)) === col &&
        matchColor(s, idx(r0 + 1, c0)) === col && matchColor(s, idx(r0 + 1, c0 + 1)) === col) return true;
  }
  return false;
}

export function findGroups(s) {
  const runs = [], squares = [];
  for (let r = 0; r < H; r++) {
    let c = 0;
    while (c < W) {
      const col = matchColor(s, idx(r, c));
      if (col < 0) { c++; continue; }
      let e = c + 1;
      while (e < W && matchColor(s, idx(r, e)) === col) e++;
      if (e - c >= 3) { const cells = []; for (let k = c; k < e; k++) cells.push(idx(r, k)); runs.push({ dir: 'h', cells }); }
      c = e;
    }
  }
  for (let c = 0; c < W; c++) {
    let r = 0;
    while (r < H) {
      const col = matchColor(s, idx(r, c));
      if (col < 0) { r++; continue; }
      let e = r + 1;
      while (e < H && matchColor(s, idx(e, c)) === col) e++;
      if (e - r >= 3) { const cells = []; for (let k = r; k < e; k++) cells.push(idx(k, c)); runs.push({ dir: 'v', cells }); }
      r = e;
    }
  }
  if (s.fish) for (let r = 0; r < H - 1; r++) for (let c = 0; c < W - 1; c++) {
    const a = idx(r, c), col = matchColor(s, a);
    if (col < 0) continue;
    if (matchColor(s, a + 1) === col && matchColor(s, a + W) === col && matchColor(s, a + W + 1) === col) squares.push({ cells: [a, a + 1, a + W, a + W + 1] });
  }
  if (!runs.length && !squares.length) return [];
  const uf = new Int16Array(N).fill(-1);
  const find = (x) => { while (uf[x] !== x) { uf[x] = uf[uf[x]]; x = uf[x]; } return x; };
  const add = (x) => { if (uf[x] === -1) uf[x] = x; };
  const union = (a, b) => { add(a); add(b); a = find(a); b = find(b); if (a !== b) uf[a] = b; };
  for (const g of [...runs, ...squares]) for (const x of g.cells) union(g.cells[0], x);
  const map = new Map();
  for (let i = 0; i < N; i++) if (uf[i] !== -1) {
    const root = find(i);
    if (!map.has(root)) map.set(root, { cells: [], runs: [], squares: [], color: matchColor(s, i) });
    map.get(root).cells.push(i);
  }
  for (const run of runs) map.get(find(run.cells[0])).runs.push(run);
  for (const sq of squares) map.get(find(sq.cells[0])).squares.push(sq);
  return [...map.values()];
}

function decideSpecial(s, g, swapCells, swapDir) {
  let maxH = 0, maxV = 0, longest = null;
  for (const run of g.runs) {
    const L = run.cells.length;
    if (run.dir === 'h') maxH = Math.max(maxH, L); else maxV = Math.max(maxV, L);
    if (!longest || L > longest.cells.length) longest = run;
  }
  let k = 0;
  if (maxH >= 5 || maxV >= 5) k = K.BOMB;
  else if (maxH >= 3 && maxV >= 3) k = K.WRAP;
  else if (maxH === 4 || maxV === 4) k = swapDir ? (swapDir === 'h' ? K.SH : K.SV) : (maxH === 4 ? K.SV : K.SH);
  else if (g.squares.length && s.fish) k = K.FISH;
  if (!k) return null;
  const ok = (i) => !s.lock[i];
  let pos = -1;
  if (swapCells) for (const sc of swapCells) if (g.cells.includes(sc) && ok(sc)) { pos = sc; break; }
  if (pos < 0 && k === K.WRAP) {
    for (const a of g.runs) if (a.dir === 'h') for (const b of g.runs) if (b.dir === 'v') {
      const x = a.cells.find((i) => b.cells.includes(i));
      if (x !== undefined && ok(x)) pos = x;
    }
  }
  if (pos < 0 && longest) { const m = longest.cells[(longest.cells.length / 2) | 0]; if (ok(m)) pos = m; }
  if (pos < 0) { const f = g.cells.find(ok); pos = f === undefined ? -1 : f; }
  if (pos < 0) return null;
  return { i: pos, k, c: k === K.BOMB ? -1 : g.color };
}

/* ---------- 特殊糖引爆鏈 ---------- */
function newCtx() { return { clear: new Set(), queue: [], activated: new Set(), survivors: new Set(), fx: [], fishTaken: new Set() }; }
function addCell(s, ctx, j) {
  if (j < 0 || j >= N || !s.mask[j]) return;
  ctx.clear.add(j);
  const t = s.tiles[j];
  if (t && isSpecial(t.k) && !ctx.activated.has(t.id) && !s.lock[j]) ctx.queue.push(j);
}
function dominantColor(s, exclude = -1) {
  const cnt = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < N; i++) { const c = matchColor(s, i); if (c >= 0 && c !== exclude) cnt[c]++; }
  let best = -1, bv = 0;
  for (let c = 0; c < 6; c++) if (cnt[c] > bv || (cnt[c] === bv && bv > 0 && s.rng() < 0.5)) { bv = cnt[c]; best = c; }
  return best;
}
function pickOpenNormalCell(s) {
  const cand = [];
  for (let i = 0; i < N; i++) {
    const t = s.tiles[i];
    if (cellOpen(s, i) && t && t.k === K.NORMAL && !s.lock[i]) cand.push(i);
  }
  return cand.length ? cand[(s.rng() * cand.length) | 0] : -1;
}
function pickRescueCell(s) {
  const near = [];
  for (let i = 0; i < N; i++) {
    const t = s.tiles[i];
    if (!cellOpen(s, i) || !t || t.k !== K.NORMAL || s.lock[i]) continue;
    let sc = s.jelly[i] ? 3 : 0;
    for (const [dr, dc] of DIRS4) {
      const rr = rowOf(i) + dr, cc = colOf(i) + dc;
      if (!inB(rr, cc)) continue;
      const j = idx(rr, cc);
      if (s.choco[j] || s.frost[j] || s.lock[j] || s.jelly[j]) sc += 2;
    }
    if (sc > 0) near.push(i);
  }
  return near.length ? near[(s.rng() * near.length) | 0] : pickOpenNormalCell(s);
}
function pickFishTarget(s, taken) {
  const tiers = [[], [], [], [], []];
  for (let i = 0; i < N; i++) {
    if (!s.mask[i] || taken.has(i)) continue;
    const t = s.tiles[i];
    if (s.frost[i] || s.choco[i]) tiers[0].push(i);
    else if (s.lock[i]) tiers[1].push(i);
    else if (s.jelly[i] && t && t.k !== K.INGR) tiers[1].push(i);
    else if (t && t.k !== K.INGR && s.goalColors.has(t.c)) tiers[2].push(i);
    else if (t && t.k !== K.INGR && rowOf(i) > 0 && s.tiles[i - W] && s.tiles[i - W].k === K.INGR) tiers[2].push(i);
    else if (t && t.k !== K.INGR) tiers[4].push(i);
  }
  for (const tier of tiers) if (tier.length) return tier[(s.rng() * tier.length) | 0];
  return -1;
}
function expand(s, ctx) {
  const add = (j) => addCell(s, ctx, j);
  let guard = 0;
  while (ctx.queue.length && guard++ < 600) {
    const i = ctx.queue.shift();
    const t = s.tiles[i];
    if (!t || !isSpecial(t.k) || ctx.activated.has(t.id)) continue;
    ctx.activated.add(t.id);
    const r = rowOf(i), c = colOf(i);
    if (t.k === K.SH) { for (let cc = 0; cc < W; cc++) add(idx(r, cc)); ctx.fx.push({ t: 'beam', dir: 'h', i, c: t.c }); }
    else if (t.k === K.SV) { for (let rr = 0; rr < H; rr++) add(idx(rr, c)); ctx.fx.push({ t: 'beam', dir: 'v', i, c: t.c }); }
    else if (t.k === K.WRAP) {
      const rad = t.a === 2 ? 2 : 1;
      for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) if (inB(r + dr, c + dc)) add(idx(r + dr, c + dc));
      ctx.fx.push({ t: 'ring', i, rad, c: t.c, second: t.a > 0, big: rad === 2 });
      if (t.a === 0) { t.a = 1; ctx.survivors.add(i); } else ctx.survivors.delete(i);
    } else if (t.k === K.BOMB) {
      const col = dominantColor(s), to = [];
      if (col >= 0) for (let j = 0; j < N; j++) if (matchColor(s, j) === col) { add(j); to.push(j); }
      ctx.fx.push({ t: 'bolts', i, to, c: col });
      if (s.superBall && col >= 0) {
        const col2 = dominantColor(s, col), to2 = [];
        if (col2 >= 0) {
          for (let j = 0; j < N; j++) if (matchColor(s, j) === col2) { add(j); to2.push(j); }
          if (to2.length) ctx.fx.push({ t: 'bolts', i, to: to2, c: col2, superBall: true });
        }
      }
    } else if (t.k === K.FISH) {
      const tg = pickFishTarget(s, ctx.fishTaken);
      if (tg >= 0) { ctx.fishTaken.add(tg); add(tg); ctx.fx.push({ t: 'fish', i, to: tg, c: t.c }); }
    }
  }
}

function applyDamage(s, ctx, matchCells, cascade) {
  const { clear, survivors } = ctx;
  const removed = [], hits = { jelly: [], frost: [], lock: [], choco: [] };
  const mult = Math.min(Math.max(cascade, 1), 10);
  let pts = 0;
  const once = new Set();
  for (const i of clear) {
    if (!s.mask[i]) continue;
    if (s.frost[i]) { s.frost[i]--; hits.frost.push(i); once.add(i); pts += PTS.frost; continue; }
    if (s.choco[i]) { s.choco[i] = 0; s.chocoHit = true; hits.choco.push(i); once.add(i); pts += PTS.choco; continue; }
    const t = s.tiles[i];
    if (t && s.lock[i]) { s.lock[i] = 0; hits.lock.push(i); pts += PTS.lock; continue; }
    if (t && t.k === K.INGR) continue;
    if (s.jelly[i]) { s.jelly[i]--; hits.jelly.push(i); pts += PTS.jelly; }
    if (t && !survivors.has(i)) {
      s.tiles[i] = null;
      removed.push({ i, id: t.id, c: t.c, k: t.k });
      if (t.c >= 0) s.colorCount[t.c]++;
      pts += PTS.tile * mult;
    }
  }
  if (matchCells) for (const i of matchCells) for (const [dr, dc] of DIRS4) {
    const r = rowOf(i) + dr, c = colOf(i) + dc;
    if (!inB(r, c)) continue;
    const j = idx(r, c);
    if (once.has(j) || clear.has(j)) continue;
    if (s.frost[j]) { s.frost[j]--; hits.frost.push(j); once.add(j); pts += PTS.frost; }
    else if (s.choco[j]) { s.choco[j] = 0; s.chocoHit = true; hits.choco.push(j); once.add(j); pts += PTS.choco; }
  }
  return { removed, hits, pts };
}

function centroid(cells) {
  if (!cells.length) return { r: 4, c: 4 };
  let r = 0, c = 0;
  for (const i of cells) { r += rowOf(i); c += colOf(i); }
  return { r: r / cells.length, c: c / cells.length };
}

export function snapshot(s) {
  if (s.fast) return null;
  return {
    tiles: s.tiles.map((t) => (t ? { id: t.id, c: t.c, k: t.k, a: t.a } : null)),
    jelly: Array.from(s.jelly), frost: Array.from(s.frost), lock: Array.from(s.lock), choco: Array.from(s.choco),
    score: s.score, moves: s.movesLeft,
  };
}

function resolveMatchStep(s, groups, phases, cascade, swapCells, swapDir) {
  const ctx = newCtx(), matchCells = new Set(), spawns = [];
  for (const g of groups) {
    for (const i of g.cells) { ctx.clear.add(i); matchCells.add(i); }
    const sp = decideSpecial(s, g, swapCells, swapDir);
    if (sp) spawns.push({ ...sp, g });
  }
  for (const i of ctx.clear) { const t = s.tiles[i]; if (t && isSpecial(t.k) && !s.lock[i]) ctx.queue.push(i); }
  expand(s, ctx);
  const res = applyDamage(s, ctx, matchCells, cascade);
  const spawned = [];
  for (const sp of spawns) {
    let pos = sp.i;
    if (s.tiles[pos] || !cellOpen(s, pos)) { const f = sp.g.cells.find((j) => !s.tiles[j] && cellOpen(s, j)); pos = f === undefined ? -1 : f; }
    if (pos < 0) continue;
    const t = newTile(s, sp.c, sp.k);
    s.tiles[pos] = t;
    spawned.push({ i: pos, id: t.id, k: t.k, c: t.c });
    res.pts += PTS.sp[sp.k] || 0;
  }
  s.score += res.pts;
  phases.push({ type: 'clear', cascade, fx: ctx.fx, removed: res.removed, spawned, hits: res.hits, pts: res.pts, at: centroid([...matchCells]), snap: snapshot(s) });
}

function detonateCells(s, cells, phases, cascade, extra = {}) {
  const ctx = newCtx();
  for (const i of cells) { ctx.clear.add(i); ctx.queue.push(i); }
  expand(s, ctx);
  const res = applyDamage(s, ctx, null, cascade);
  s.score += res.pts;
  phases.push({ type: 'clear', cascade, ...extra, fx: ctx.fx, removed: res.removed, spawned: [], hits: res.hits, pts: res.pts, at: centroid(cells), snap: snapshot(s) });
}

/* ---------- 重力與補糖（可穿過空洞、遇阻擋時斜向滑落） ---------- */
function countIngr(s) { let n = 0; for (let i = 0; i < N; i++) if (s.tiles[i] && s.tiles[i].k === K.INGR) n++; return n; }
function spawnTile(s) {
  if (s.ingrToSpawn > 0 && countIngr(s) < s.ingrMax && s.rng() < 0.22) { s.ingrToSpawn--; return newTile(s, -1, K.INGR); }
  return newTile(s, (s.rng() * s.colors) | 0, K.NORMAL);
}
function applyGravity(s) {
  let changed = true, moved = false, guard = 0;
  while (changed && guard++ < 300) {
    changed = false;
    for (let c = 0; c < W; c++) {
      for (let r = H - 1; r >= 0; r--) {
        const i = idx(r, c);
        if (!cellOpen(s, i) || s.tiles[i]) continue;
        let rr = r - 1, src = -1, stop = false;
        while (rr >= 0) {
          const j = idx(rr, c);
          if (!s.mask[j]) { rr--; continue; }
          if (s.frost[j] || s.choco[j] || (s.tiles[j] && s.lock[j])) { stop = true; break; }
          if (s.tiles[j]) { src = j; break; }
          rr--;
        }
        if (src >= 0) { s.tiles[i] = s.tiles[src]; s.tiles[src] = null; changed = moved = true; }
        else if (!stop) { s.tiles[i] = spawnTile(s); changed = moved = true; }
      }
    }
    if (changed) continue;
    outer: for (let r = H - 1; r >= 1; r--) for (let c = 0; c < W; c++) {
      const i = idx(r, c);
      if (!cellOpen(s, i) || s.tiles[i]) continue;
      for (const dc of (s.rng() < 0.5 ? [-1, 1] : [1, -1])) {
        const cc = c + dc;
        if (cc < 0 || cc >= W) continue;
        const j = idx(r - 1, cc), t = s.tiles[j];
        if (!t || s.lock[j] || !s.mask[j]) continue;
        const below = idx(r, cc);
        if (cellOpen(s, below) && !s.tiles[below]) continue;
        s.tiles[i] = t; s.tiles[j] = null; changed = moved = true;
        break outer;
      }
    }
  }
  return moved;
}
function collectIngredients(s) {
  const out = [];
  for (let i = 0; i < N; i++) if (s.exits[i] && s.tiles[i] && s.tiles[i].k === K.INGR) {
    out.push({ i, id: s.tiles[i].id }); s.tiles[i] = null; s.ingrCollected++; s.score += PTS.ingr;
  }
  return out;
}
function gravityPhase(s, phases) {
  for (let g = 0; g < 12; g++) {
    applyGravity(s);
    phases.push({ type: 'settle', snap: snapshot(s) });
    const ex = collectIngredients(s);
    if (!ex.length) break;
    phases.push({ type: 'exit', cells: ex, snap: snapshot(s) });
  }
}
function cascadeLoop(s, phases, cascade, swapCells, swapDir) {
  for (let guard = 0; guard < 80; guard++) {
    const groups = findGroups(s);
    if (groups.length) {
      resolveMatchStep(s, groups, phases, cascade, guard === 0 ? swapCells : null, swapDir);
      gravityPhase(s, phases); cascade++; continue;
    }
    const armed = [];
    for (let i = 0; i < N; i++) { const t = s.tiles[i]; if (t && t.k === K.WRAP && t.a > 0 && !s.lock[i]) armed.push(i); }
    if (armed.length) { detonateCells(s, armed, phases, cascade, { armed: true }); gravityPhase(s, phases); cascade++; continue; }
    break;
  }
  return cascade;
}

/* ---------- 特殊糖交換組合 ---------- */
function isComboPair(ta, tb) {
  if (isSpecial(ta.k) && isSpecial(tb.k)) return true;
  if (ta.k === K.BOMB && tb.k !== K.INGR) return true;
  if (tb.k === K.BOMB && ta.k !== K.INGR) return true;
  return false;
}
function resolveCombo(s, a, b, phases) {
  const X = s.tiles[b], Y = s.tiles[a];
  const ctx = newCtx();
  ctx.activated.add(X.id); ctx.activated.add(Y.id);
  const add = (j) => addCell(s, ctx, j);
  ctx.clear.add(a); ctx.clear.add(b);
  const r = rowOf(b), c = colOf(b);
  const str = (k) => k === K.SH || k === K.SV;
  let bonus = 0, combo = '';
  const fx = ctx.fx;
  if (X.k === K.BOMB && Y.k === K.BOMB) {
    for (let j = 0; j < N; j++) add(j);
    fx.push({ t: 'nova', i: b }); bonus = 5000; combo = 'bombbomb';
  } else if (X.k === K.BOMB || Y.k === K.BOMB) {
    const bombCell = X.k === K.BOMB ? b : a, O = X.k === K.BOMB ? Y : X, oCell = X.k === K.BOMB ? a : b, oc = O.c;
    if (O.k === K.NORMAL) {
      const to = [];
      for (let j = 0; j < N; j++) if (matchColor(s, j) === oc) { add(j); to.push(j); }
      fx.push({ t: 'bolts', i: bombCell, to, c: oc }); bonus = 1000; combo = 'bomb';
      if (s.superBall) {
        const oc2 = dominantColor(s, oc), to2 = [];
        if (oc2 >= 0) {
          for (let j = 0; j < N; j++) if (matchColor(s, j) === oc2) { add(j); to2.push(j); }
          if (to2.length) { fx.push({ t: 'bolts', i: bombCell, to: to2, c: oc2, superBall: true }); bonus += 800; }
        }
      }
    } else {
      const cells = [];
      for (let j = 0; j < N; j++) {
        const t = s.tiles[j];
        if (t && t.k === K.NORMAL && t.c === oc && !s.lock[j]) { t.k = str(O.k) ? (s.rng() < 0.5 ? K.SH : K.SV) : O.k; cells.push(j); }
      }
      phases.push({ type: 'convert', from: bombCell, cells, c: oc, snap: snapshot(s) });
      for (const j of cells) add(j);
      ctx.activated.delete(O.id); ctx.queue.push(oCell);
      bonus = 2500; combo = 'bombsp';
    }
  } else if (str(X.k) && str(Y.k)) {
    for (let cc = 0; cc < W; cc++) add(idx(r, cc));
    for (let rr = 0; rr < H; rr++) add(idx(rr, c));
    fx.push({ t: 'beam', dir: 'h', i: b, c: X.c }, { t: 'beam', dir: 'v', i: b, c: Y.c }); bonus = 600; combo = 'cross';
  } else if ((str(X.k) && Y.k === K.WRAP) || (X.k === K.WRAP && str(Y.k))) {
    for (let d = -1; d <= 1; d++) {
      if (r + d >= 0 && r + d < H) for (let cc = 0; cc < W; cc++) add(idx(r + d, cc));
      if (c + d >= 0 && c + d < W) for (let rr = 0; rr < H; rr++) add(idx(rr, c + d));
    }
    fx.push({ t: 'beam', dir: 'h', i: b, c: X.c, wide: true }, { t: 'beam', dir: 'v', i: b, c: Y.c, wide: true }); bonus = 1200; combo = 'giant';
  } else if (X.k === K.WRAP && Y.k === K.WRAP) {
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) if (inB(r + dr, c + dc)) add(idx(r + dr, c + dc));
    X.a = 2; ctx.survivors.add(b);
    fx.push({ t: 'ring', i: b, rad: 2, c: X.c, big: true }); bonus = 1500; combo = 'wrapwrap';
  } else if (X.k === K.FISH && Y.k === K.FISH) {
    for (let n = 0; n < 3; n++) { const tg = pickFishTarget(s, ctx.fishTaken); if (tg < 0) break; ctx.fishTaken.add(tg); add(tg); fx.push({ t: 'fish', i: b, to: tg, c: X.c }); }
    bonus = 900; combo = 'fishfish';
  } else {
    const F = X.k === K.FISH ? X : Y, O = X.k === K.FISH ? Y : X;
    const tg = pickFishTarget(s, ctx.fishTaken);
    if (tg >= 0) {
      ctx.fishTaken.add(tg);
      fx.push({ t: 'fish', i: b, to: tg, c: F.c, carry: O.k });
      const tr = rowOf(tg), tc = colOf(tg);
      if (O.k === K.SH) { for (let cc = 0; cc < W; cc++) add(idx(tr, cc)); fx.push({ t: 'beam', dir: 'h', i: tg, c: O.c, delay: 280 }); }
      else if (O.k === K.SV) { for (let rr = 0; rr < H; rr++) add(idx(rr, tc)); fx.push({ t: 'beam', dir: 'v', i: tg, c: O.c, delay: 280 }); }
      else if (O.k === K.WRAP) { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (inB(tr + dr, tc + dc)) add(idx(tr + dr, tc + dc)); fx.push({ t: 'ring', i: tg, rad: 1, c: O.c, delay: 280 }); }
      else add(tg);
    }
    bonus = 800; combo = 'fishsp';
  }
  expand(s, ctx);
  const res = applyDamage(s, ctx, null, 1);
  res.pts += bonus; s.score += res.pts;
  phases.push({ type: 'clear', cascade: 1, combo, fx, removed: res.removed, spawned: [], hits: res.hits, pts: res.pts, at: { r, c }, snap: snapshot(s) });
}

/* ---------- 目標 ---------- */
export function goalState(s, g) {
  switch (g.t) {
    case 'score': return { cur: s.score, need: g.n, rem: Math.max(0, g.n - s.score), done: s.score >= g.n };
    case 'jelly': { const rem = sumArr(s.jelly); return { cur: s.init.jelly - rem, need: s.init.jelly, rem, done: rem === 0 }; }
    case 'frost': { const rem = sumArr(s.frost); return { cur: s.init.frost - rem, need: s.init.frost, rem, done: rem === 0 }; }
    case 'lock': { const rem = sumArr(s.lock); return { cur: s.init.lock - rem, need: s.init.lock, rem, done: rem === 0 }; }
    case 'choco': { const rem = sumArr(s.choco); return { cur: Math.max(0, s.init.choco - rem), need: s.init.choco, rem, done: rem === 0 }; }
    case 'ingr': return { cur: s.ingrCollected, need: g.n, rem: Math.max(0, g.n - s.ingrCollected), done: s.ingrCollected >= g.n };
    case 'color': { const cur = Math.min(g.n, s.colorCount[g.c]); return { cur, need: g.n, rem: g.n - cur, done: cur >= g.n }; }
  }
  return { cur: 0, need: 1, rem: 1, done: false };
}
export function isWon(s) { return s.goals.every((g) => goalState(s, g).done); }
export function starsFor(s) { const st = s.cfg.stars || [0, 0, 0]; let n = 0; for (const v of st) if (s.score >= v) n++; return n; }

/* ---------- 可行步 / 提示 / 洗牌 ---------- */
function canSwapMatch(s, i, j) {
  if (!movable(s, i) || !movable(s, j)) return false;
  const ti = s.tiles[i], tj = s.tiles[j];
  if (isComboPair(ti, tj)) return true;
  s.tiles[i] = tj; s.tiles[j] = ti;
  const ok = lineAt(s, i) || lineAt(s, j);
  s.tiles[i] = ti; s.tiles[j] = tj;
  return ok;
}
export function listMoves(s) {
  const out = [];
  for (let i = 0; i < N; i++) {
    const r = rowOf(i), c = colOf(i);
    if (c + 1 < W && canSwapMatch(s, i, i + 1)) out.push([i, i + 1]);
    if (r + 1 < H && canSwapMatch(s, i, i + W)) out.push([i, i + W]);
  }
  return out;
}
function cellLineValue(s, p) {
  const col = matchColor(s, p); if (col < 0) return 0;
  const r = rowOf(p), c = colOf(p), hc = [p], vc = [p];
  for (let k = c - 1; k >= 0 && matchColor(s, idx(r, k)) === col; k--) hc.push(idx(r, k));
  for (let k = c + 1; k < W && matchColor(s, idx(r, k)) === col; k++) hc.push(idx(r, k));
  for (let k = r - 1; k >= 0 && matchColor(s, idx(k, c)) === col; k--) vc.push(idx(k, c));
  for (let k = r + 1; k < H && matchColor(s, idx(k, c)) === col; k++) vc.push(idx(k, c));
  const cells = new Set();
  let v = 0;
  if (hc.length >= 3) hc.forEach((x) => cells.add(x));
  if (vc.length >= 3) vc.forEach((x) => cells.add(x));
  if (!cells.size) { if (s.fish && lineAt(s, p)) { v += 9; cells.add(p); } else return 0; }
  const L = Math.max(hc.length, vc.length);
  if (L >= 5) v += 48; else if (hc.length >= 3 && vc.length >= 3) v += 30; else if (L === 4) v += 18;
  v += cells.size * 2;
  for (const x of cells) {
    if (s.jelly[x]) v += 6 * s.jelly[x];
    if (s.lock[x]) v += 5;
    const t = s.tiles[x];
    if (t && s.goalColors.has(t.c)) v += 3;
    for (const [dr, dc] of DIRS4) {
      const rr = rowOf(x) + dr, cc = colOf(x) + dc;
      if (!inB(rr, cc)) continue;
      const y = idx(rr, cc);
      if (s.frost[y]) v += 4;
      if (s.choco[y]) v += 6;
    }
    for (let rr = rowOf(x) - 1; rr >= 0; rr--) { const ty = s.tiles[idx(rr, colOf(x))]; if (ty && ty.k === K.INGR) { v += 5; break; } }
    v += rowOf(x) * 0.15;
  }
  return v;
}
export function evalMove(s, i, j) {
  const ti = s.tiles[i], tj = s.tiles[j];
  if (isComboPair(ti, tj)) return (ti.k === K.BOMB ? 45 : 16) + (tj.k === K.BOMB ? 45 : 16) + (isSpecial(ti.k) && isSpecial(tj.k) ? 30 : 0);
  s.tiles[i] = tj; s.tiles[j] = ti;
  const v = cellLineValue(s, i) + cellLineValue(s, j);
  s.tiles[i] = ti; s.tiles[j] = tj;
  return v;
}
export function findHint(s) {
  let best = null, bv = -1;
  for (const m of listMoves(s)) { const v = evalMove(s, m[0], m[1]); if (v > bv) { bv = v; best = m; } }
  return best;
}
export function botMove(s, rng, noise = 6) {
  let best = null, bv = -1;
  for (const m of listMoves(s)) { const v = evalMove(s, m[0], m[1]) + rng() * noise; if (v > bv) { bv = v; best = m; } }
  return best;
}
export function shuffleBoard(s) {
  const cells = [];
  for (let i = 0; i < N; i++) { const t = s.tiles[i]; if (t && t.k === K.NORMAL && !s.lock[i]) cells.push(i); }
  const ts = cells.map((i) => s.tiles[i]);
  for (let tries = 0; tries < 300; tries++) {
    shuffleArr(ts, s.rng);
    cells.forEach((i, k) => (s.tiles[i] = ts[k]));
    if (!findGroups(s).length && listMoves(s).length) return true;
  }
  for (let tries = 0; tries < 400; tries++) {
    for (const i of cells) s.tiles[i].c = (s.rng() * s.colors) | 0;
    if (!findGroups(s).length && listMoves(s).length) return true;
  }
  return false;
}

/* ---------- 玩家操作 ---------- */
function useMove(s) { s.movesLeft--; s.movesUsed++; }
function endOfMove(s, phases) {
  const won = isWon(s);
  if (!won && !s.chocoHit && sumArr(s.choco) > 0) {
    const cand = [];
    for (let i = 0; i < N; i++) if (s.choco[i]) for (const [dr, dc] of DIRS4) {
      const r = rowOf(i) + dr, c = colOf(i) + dc;
      if (!inB(r, c)) continue;
      const j = idx(r, c), t = s.tiles[j];
      if (s.mask[j] && t && t.k === K.NORMAL && !s.lock[j]) cand.push(j);
    }
    if (cand.length) {
      const j = cand[(s.rng() * cand.length) | 0], t = s.tiles[j];
      s.tiles[j] = null; s.choco[j] = 1;
      phases.push({ type: 'spread', i: j, id: t.id, snap: snapshot(s) });
    }
  }
  s.chocoHit = false;
  if (!won && !listMoves(s).length) {
    shuffleBoard(s);
    const gift = pickOpenNormalCell(s);
    if (gift >= 0) s.tiles[gift].k = s.rng() < 0.5 ? K.SH : K.SV;
    phases.push({ type: 'shuffle', gift, snap: snapshot(s) });
  }
}
export function trySwap(s, a, b, opts = {}) {
  if (a === b || a < 0 || b < 0 || !adjacent(a, b) || !movable(s, a) || !movable(s, b)) return { ok: false, phases: [] };
  const ta = s.tiles[a], tb = s.tiles[b];
  if (ta.k === K.INGR && tb.k === K.INGR) return { ok: false, phases: [] };
  s.tiles[a] = tb; s.tiles[b] = ta;
  const phases = [{ type: 'swap', a, b, snap: snapshot(s) }];
  s.chocoHit = false;
  if (isComboPair(ta, tb)) {
    if (!opts.free) useMove(s);
    resolveCombo(s, a, b, phases);
    gravityPhase(s, phases);
    cascadeLoop(s, phases, 2, null, null);
  } else {
    const groups = findGroups(s);
    const involved = groups.some((g) => g.cells.includes(a) || g.cells.includes(b));
    if (!involved && !opts.free) {
      s.tiles[a] = ta; s.tiles[b] = tb;
      phases.push({ type: 'swapBack', a, b, snap: snapshot(s) });
      return { ok: false, phases };
    }
    if (!opts.free) useMove(s);
    cascadeLoop(s, phases, 1, [b, a], rowOf(a) === rowOf(b) ? 'h' : 'v');
  }
  // 統計本步表現以驅動彩虹充能、萌寵重擊、連消驚喜與軟性救援
  let clearWaves = 0, specialsTriggered = 0, clearedTotal = 0;
  for (const p of phases) {
    if (p.type !== 'clear') continue;
    clearWaves++;
    if (p.combo) specialsTriggered++;
    if (p.removed) {
      clearedTotal += p.removed.length;
      for (const r of p.removed) if (isSpecial(r.k)) specialsTriggered++;
    }
    if (p.hits) clearedTotal += p.hits.jelly.length + p.hits.frost.length + p.hits.lock.length + p.hits.choco.length;
  }
  if (clearedTotal > 0 && !s.palReady && (s.palSmashesUsed || 0) < (s.palSmashCap || 2)) {
    s.palCharge = Math.min(s.palMax, s.palCharge + palChargeGain(clearedTotal));
    if (s.palCharge >= s.palMax) s.palReady = true;
  }
  if (!isWon(s)) {
    // P0-1 Gardenscapes 彩虹充能條：每觸發特殊糖充能（單步上限 +2，避免單回合暴走無限回充）
    if (specialsTriggered > 0) {
      s.rainbowCharge += Math.min(2, specialsTriggered);
      if (s.rainbowCharge >= s.rainbowMax) {
        s.rainbowCharge -= s.rainbowMax;
        const ci = pickOpenNormalCell(s);
        if (ci >= 0) {
          s.tiles[ci].k = K.BOMB;
          s.tiles[ci].c = -1;
          phases.push({ type: 'convert', from: -1, cells: [ci], c: -1, reason: 'rainbow', snap: snapshot(s) });
        }
      }
    }
    // P1-5 克制版 Toon Blast 連消驚喜（每場上限 2 次）
    if (s.chainRewardsLeft > 0 && clearWaves >= 3) {
      const ci = pickOpenNormalCell(s);
      if (ci >= 0) {
        s.chainRewardsLeft--;
        s.tiles[ci].k = clearWaves >= 4 ? K.WRAP : (s.rng() < 0.5 ? K.SH : K.SV);
        phases.push({ type: 'convert', from: -1, cells: [ci], c: s.tiles[ci].c, reason: 'chain', snap: snapshot(s) });
      }
    }
    // P1-6 Candy Crush 軟性救援（同關連敗 >= 2 次且剩 <= 5 步，一次性）
    if (!s.softRescueUsed && s.failStreak >= 2 && s.movesLeft > 0 && s.movesLeft <= 5) {
      const ci = pickRescueCell(s);
      if (ci >= 0) {
        s.softRescueUsed = true;
        s.tiles[ci].k = s.rng() < 0.5 ? K.SH : K.SV;
        phases.push({ type: 'convert', from: -1, cells: [ci], c: s.tiles[ci].c, reason: 'rescue', snap: snapshot(s) });
      }
    }
  }
  endOfMove(s, phases);
  const won = isWon(s);
  return { ok: true, phases, won, lost: !won && s.movesLeft <= 0 };
}
export function usePalSmash(s, i) {
  if (!s.palReady) return null;
  const res = useHammer(s, i);
  if (!res || !res.ok) return null;
  s.palReady = false;
  s.palCharge = 0;
  s.palSmashesUsed = (s.palSmashesUsed || 0) + 1;
  res.palSmash = true;
  return res;
}
export function useHammer(s, i) {
  if (i < 0 || !s.mask[i]) return null;
  const t = s.tiles[i];
  if (!t && !s.frost[i] && !s.choco[i]) return null;
  if (t && t.k === K.INGR) return null;
  const phases = [];
  s.chocoHit = false;
  detonateCells(s, [i], phases, 1, { hammer: i });
  gravityPhase(s, phases);
  cascadeLoop(s, phases, 2, null, null);
  s.chocoHit = false;
  if (!isWon(s) && !listMoves(s).length) { shuffleBoard(s); phases.push({ type: 'shuffle', snap: snapshot(s) }); }
  return { ok: true, phases, won: isWon(s), lost: false };
}
export function boosterShuffle(s) { shuffleBoard(s); return { ok: true, phases: [{ type: 'shuffle', snap: snapshot(s) }], won: false, lost: false }; }
export function addMoves(s, n) { s.movesLeft += n; }

function detonateAllSpecials(s, phases) {
  for (let g = 0; g < 30; g++) {
    const cells = [];
    for (let i = 0; i < N; i++) { const t = s.tiles[i]; if (t && isSpecial(t.k) && !s.lock[i]) cells.push(i); }
    if (!cells.length) break;
    detonateCells(s, cells, phases, 3, { sugar: true });
    gravityPhase(s, phases);
    cascadeLoop(s, phases, 2, null, null);
  }
}
/** 過關後「甜蜜大狂歡」：剩餘步數逐批變成條紋萌寵並全數引爆 */
export function sugarCrush(s) {
  const phases = [{ type: 'sugarStart', snap: snapshot(s) }];
  let guard = 0;
  while (s.movesLeft > 0 && guard++ < 30) {
    const cand = [];
    for (let i = 0; i < N; i++) { const t = s.tiles[i]; if (t && t.k === K.NORMAL && !s.lock[i]) cand.push(i); }
    if (!cand.length) break;
    shuffleArr(cand, s.rng);
    const n = Math.min(s.movesLeft, 8, cand.length), cells = cand.slice(0, n);
    for (const i of cells) s.tiles[i].k = s.rng() < 0.5 ? K.SH : K.SV;
    s.movesLeft -= n; s.score += n * PTS.sugarMove;
    phases.push({ type: 'convert', sugar: true, from: -1, cells, pts: n * PTS.sugarMove, snap: snapshot(s) });
    detonateAllSpecials(s, phases);
  }
  detonateAllSpecials(s, phases);
  phases.push({ type: 'sugarEnd', snap: snapshot(s) });
  return phases;
}
