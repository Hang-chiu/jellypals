/* ============================================================
   200 關機器人實測調校管線（tools/calibrate_200.mjs）
   逐一對 1..200 關進行 16 局 AI 試玩，測量真實所需步數、連消率與得分分佈，
   自動排除「過快結束」、「連消暴走」與「低勝率死關」，輸出至 src/levels_tuned.js。
   ============================================================ */
import fs from 'node:fs';
import { TOTAL_LEVELS, buildBaseLevel } from '../src/levels.js';
import { createGame, botMove, trySwap, mulberry32, sugarCrush } from '../src/engine.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const round100 = (v) => Math.max(500, Math.round(v / 100) * 100);

function probeLevel(cfg, trials = 16, maxSteps = 44) {
  const usedList = [];
  let cascSum = 0, stepSum = 0;
  for (let seed = 1; seed <= trials; seed++) {
    const s = createGame({ ...cfg, moves: maxSteps }, seed * 103 + cfg.id, { fast: true });
    const rng = mulberry32(seed * 7919 + cfg.id);
    while (s.movesLeft > 0) {
      const m = botMove(s, rng, 5);
      if (!m) break;
      const res = trySwap(s, m[0], m[1]);
      stepSum++;
      cascSum += res.phases.filter((p) => p.type === 'clear').length;
      if (res.won) {
        usedList.push(s.movesUsed);
        break;
      }
    }
  }
  const all = [...usedList, ...new Array(trials - usedList.length).fill(maxSteps)].sort((a, b) => a - b);
  const avgWin = usedList.length ? usedList.reduce((a, b) => a + b, 0) / usedList.length : maxSteps;
  return {
    wins: usedList.length,
    trials,
    avgWin,
    p50: all[Math.floor(all.length * 0.5)],
    p75: all[Math.floor(all.length * 0.75)],
    avgCasc: stepSum ? cascSum / stepSum : 1,
  };
}

function thinLayout(layoutStr, goals) {
  const arr = layoutStr.split('');
  const hasJ = goals.some((g) => g.t === 'jelly');
  const hasF = goals.some((g) => g.t === 'frost');
  const hasL = goals.some((g) => g.t === 'lock');
  const hasC = goals.some((g) => g.t === 'choco');
  let changes = 0;
  // 先將多餘雙層/高層降級、或稀疏移除少許障礙（保留充足目標數）
  const cntOf = (fn) => arr.reduce((a, ch) => a + (fn(ch) ? 1 : 0), 0);
  // 用質數步長掃描棋盤，避免對稱棋盤奇偶索引永遠被跳過
  for (let k = 0, idx = 0; k < arr.length && changes < 6; k++, idx = (idx + 7) % arr.length) {
    const ch = arr[idx];
    if (ch === 'J') { arr[idx] = 'j'; changes++; }
    else if (ch >= '2' && ch <= '5') { arr[idx] = String(+ch - 1); changes++; }
    else if (ch === 'M') { arr[idx] = 'j'; changes++; }
    else if (ch === '1' && !hasF) { arr[idx] = '.'; changes++; }
    else if (ch === 'C' && cntOf((x) => x === 'C') > (hasC ? 3 : 0)) { arr[idx] = '.'; changes++; }
    else if (ch === 'j' && (!hasJ || cntOf((x) => x === 'j' || x === 'J' || x === 'M') > 7)) { arr[idx] = '.'; changes++; }
    else if (ch === '1' && hasF && cntOf((x) => x >= '1' && x <= '5') > 5) { arr[idx] = '.'; changes++; }
    else if (ch === 'L' && (!hasL || cntOf((x) => x === 'L' || x === 'M') > 5)) { arr[idx] = '.'; changes++; }
  }
  return changes > 0 ? arr.join('') : null;
}

function measureStars(cfg, layout, moves, colors, goals) {
  const scores = [];
  const testCfg = { ...cfg, layout, moves, colors, goals };
  for (let seed = 1; seed <= 5; seed++) {
    const s = createGame(testCfg, seed * 313 + cfg.id, { fast: true });
    const rng = mulberry32(seed * 617 + cfg.id);
    while (s.movesLeft > 0) {
      const m = botMove(s, rng, 4);
      if (!m) break;
      const res = trySwap(s, m[0], m[1]);
      if (res.won) { sugarCrush(s); scores.push(s.score); break; }
    }
  }
  scores.sort((a, b) => a - b);
  const med = scores.length ? scores[Math.floor(scores.length / 2)] : Math.max(4000, moves * 450);
  const minS1 = goals[0].t === 'score' ? goals[0].n : 1500;
  const s1 = Math.max(minS1, round100(med * 0.62));
  const s2 = Math.max(s1 + 800, round100(med * 0.96));
  const s3 = Math.max(s2 + 1000, round100(med * 1.28));
  return [s1, s2, s3];
}

const tuned = {};
for (let id = 1; id <= TOTAL_LEVELS; id++) {
  const base = buildBaseLevel(id);
  let colors = base.colors;
  let layout = base.layout;
  let goals = base.goals.map((g) => ({ ...g }));

  let stats = probeLevel({ ...base, layout, colors, goals }, 16, 42);

  // 純巧克力關（無副目標）天然呈雙峰分佈：不是 6 步神運清光就是擴散拖滿局，補上少許指定色目標以穩定體驗
  if (goals.length === 1 && goals[0].t === 'choco') {
    goals.push({ t: 'color', c: id % colors, n: 26 });
    stats = probeLevel({ ...base, layout, colors, goals }, 16, 42);
  }

  // 1. 防止過簡單（平均 < 10.5 步）：加深目標或附加收集目標
  const bumpIfTooEasy = () => {
    for (let bump = 0; bump < 4 && stats.avgWin < 10.5; bump++) {
      const cg = goals.find((g) => g.t === 'score' || g.t === 'color');
      if (cg && cg.t === 'score') cg.n = Math.round(cg.n * 1.35);
      else if (cg && cg.t === 'color') cg.n = Math.round(cg.n * 1.28);
      else if (goals.length === 1) goals.push({ t: 'color', c: id % colors, n: 26 });
      else break;
      stats = probeLevel({ ...base, layout, colors, goals }, 16, 42);
    }
  };
  bumpIfTooEasy();

  // 2. 防止太難（勝率 < 13/16 或 p75 > 34）：先精簡障礙密度與數量，最後才考慮降為 5 色（需 avgCasc <= 2.02）
  for (let relax = 0; relax < 7 && (stats.wins < 13 || stats.p75 > 34); relax++) {
    if (colors === 6 && relax >= 3) {
      const c5 = probeLevel({ ...base, layout, colors: 5, goals }, 16, 42);
      if (c5.avgCasc <= 2.02 && (c5.wins > stats.wins || c5.p75 < stats.p75)) { colors = 5; stats = c5; continue; }
    }
    let changed = false;
    for (const g of goals) {
      if ((g.t === 'color' || g.t === 'score') && g.n > 18) {
        g.n = Math.max(16, Math.round(g.n * 0.82));
        changed = true;
      } else if (g.t === 'ingr' && g.n > 2) {
        g.n--;
        changed = true;
      }
    }
    const thinned = thinLayout(layout, goals);
    if (thinned) { layout = thinned; changed = true; }
    if (!changed) break;
    stats = probeLevel({ ...base, layout, colors, goals }, 16, 42);
  }
  bumpIfTooEasy();

  // 3. 精準定步：讓勝率穩健（>= p75 + 2），同時確保 avgWin / moves >= 0.56（留足安全邊際避開 <42% tooEasy）
  const idealUpper = Math.floor(stats.avgWin / 0.56);
  const idealLower = Math.ceil(stats.avgWin / 0.72);
  let moves = Math.max(idealLower, stats.p75 + 2);
  if (moves > idealUpper && stats.wins >= 10) moves = Math.max(idealLower, idealUpper);
  moves = clamp(moves, 14, 38);

  const stars = measureStars(base, layout, moves, colors, goals);
  tuned[id] = { colors, moves, goals, stars };
  if (layout !== base.layout) tuned[id].layout = layout;

  if (id <= 10 || id % 25 === 0) {
    console.log(`Calibrated Lv ${id}: colors=${colors}, moves=${moves}, avgWin=${stats.avgWin.toFixed(1)}, p75=${stats.p75}, wins=${stats.wins}/16, avgCasc=${stats.avgCasc.toFixed(2)}`);
  }
}

const out = `// 由 tools/calibrate_200.mjs 自動實測調校產生的 200 關參數\nexport const TUNED_LEVELS = ${JSON.stringify(tuned, null, 2)};\n`;
fs.writeFileSync('/Users/patrickchiu/games/jellypals/src/levels_tuned.js', out, 'utf8');
console.log('[DONE] Wrote calibrated 200 levels to src/levels_tuned.js');
