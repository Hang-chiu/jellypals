/* ============================================================
   嚴格獨立驗證 200 關品質（tools/audit_200.mjs）
   使用全新隨機種子跑遍 1..200 關，強制檢驗：
   1. impossible === 0（每一關至少通過基本勝率門檻）
   2. tooEasy === 0（零關卡平均 <= 5.5 步或僅用 <42% 步數就過關）
   3. runawayCascades === 0（平均每步連消 <= 2.4 波，不當自動播放機）
   ============================================================ */
import assert from 'node:assert/strict';
import { TOTAL_LEVELS, getLevel } from '../src/levels.js';
import { createGame, botMove, trySwap, mulberry32 } from '../src/engine.js';

const TRIALS = 8;
let impossible = 0, tooEasy = 0, ok = 0, runaway = 0;
const badEasy = [], badHard = [], badRunaway = [], earlySummary = [];

for (let id = 1; id <= TOTAL_LEVELS; id++) {
  const cfg = getLevel(id);
  let wins = 0, sumUsed = 0, sumCasc = 0, totalSteps = 0;
  for (let sIdx = 1; sIdx <= TRIALS; sIdx++) {
    // 獨立種子（與調校不同）
    const s = createGame(cfg, sIdx * 1777 + id * 13, { fast: true });
    const rng = mulberry32(sIdx * 4099 + id * 29);
    while (s.movesLeft > 0) {
      const m = botMove(s, rng, 5);
      if (!m) break;
      const res = trySwap(s, m[0], m[1]);
      totalSteps++;
      sumCasc += res.phases.filter((p) => p.type === 'clear').length;
      if (res.won) { wins++; sumUsed += s.movesUsed; break; }
    }
  }
  const avgUsed = wins ? sumUsed / wins : cfg.moves;
  const ratio = avgUsed / cfg.moves;
  const avgCasc = totalSteps ? sumCasc / totalSteps : 0;

  if (wins < 3) { impossible++; badHard.push({ id, wins, moves: cfg.moves, colors: cfg.colors, goals: cfg.goals }); }
  else if (avgUsed < 6 || ratio < 0.42) { tooEasy++; badEasy.push({ id, avgUsed: avgUsed.toFixed(1), moves: cfg.moves, ratio: (ratio * 100).toFixed(0) + '%' }); }
  else ok++;

  if (avgCasc > 2.4) { runaway++; badRunaway.push({ id, colors: cfg.colors, avgCasc: avgCasc.toFixed(2) }); }

  if (id <= 10 || id % 20 === 0) {
    earlySummary.push({ id, colors: cfg.colors, fish: cfg.fish, moves: cfg.moves, goals: cfg.goals.map(g => g.t + (g.n ? ':' + g.n : '')).join('+'), wins: `${wins}/${TRIALS}`, avgUsed: avgUsed.toFixed(1), ratio: (ratio * 100).toFixed(0) + '%', avgCasc: avgCasc.toFixed(2) });
  }
}

console.table(earlySummary);
console.log({ ok, tooEasy, impossible, runaway });
if (badEasy.length) console.log('tooEasy:', badEasy.slice(0, 10));
if (badHard.length) console.log('impossible:', badHard.slice(0, 10));
if (badRunaway.length) console.log('runaway:', badRunaway.slice(0, 10));

assert.equal(impossible, 0, `${impossible} levels failed winnability gate`);
assert.equal(tooEasy, 0, `${tooEasy} levels were too easy (<6 moves or <42% ratio)`);
assert.equal(runaway, 0, `${runaway} levels had runaway auto-cascades (>2.4 avg waves/move)`);
console.log('[PASS] Strict 200-level empirical audit passed with 0 tooEasy, 0 impossible, 0 runaway!');
