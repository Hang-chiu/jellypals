/* ============================================================
   自動化關卡校準與機器人試玩驗證（tools/tune_levels.mjs）
   跑過全部 200 關規格檢查，並用啟發式機器人實際試玩代表關卡，確保 100% 可開局與合理通關率。
   ============================================================ */
import assert from 'node:assert/strict';
import { TOTAL_LEVELS, getLevel, getChapter, getStageTheme } from '../src/levels.js';
import { createGame, listMoves, botMove, trySwap, mulberry32, sugarCrush, starsFor } from '../src/engine.js';

let minMoves = 999, maxMoves = 0;
const seenThemes = new Set();

for (let id = 1; id <= TOTAL_LEVELS; id++) {
  const cfg = getLevel(id);
  assert.equal(cfg.id, id);
  assert.equal(cfg.layout.length, 81, `Level ${id} layout length`);
  assert.ok(cfg.moves >= 16 && cfg.moves <= 36, `Level ${id} moves ${cfg.moves}`);
  assert.ok(cfg.goals.length >= 1 && cfg.goals.length <= 2, `Level ${id} goals`);
  minMoves = Math.min(minMoves, cfg.moves);
  maxMoves = Math.max(maxMoves, cfg.moves);
  seenThemes.add(getStageTheme(id).idx);
  const g = createGame(cfg, 1, { fast: true });
  assert.ok(listMoves(g).length > 0, `Level ${id} must start with valid moves`);
}
assert.equal(seenThemes.size, 20, 'Must span all 20 10-level stage themes');
console.log(`[PASS] 200 levels validated (moves ${minMoves}..${maxMoves}, 20 stage themes).`);

// 機器人試玩跨章節抽樣關卡（每關最多跑 6 次隨機種子檢查可過關性）
const sampleIds = [1, 2, 3, 5, 11, 15, 20, 21, 31, 40, 45, 61, 80, 100, 120, 140, 160, 180, 200];
let passedSamples = 0;
for (const id of sampleIds) {
  const cfg = getLevel(id);
  let wonAny = false, bestStars = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const s = createGame(cfg, seed, { fast: true });
    const brng = mulberry32(seed * 77 + id);
    while (s.movesLeft > 0) {
      const m = botMove(s, brng, 4);
      if (!m) break;
      const res = trySwap(s, m[0], m[1]);
      if (res.won) {
        wonAny = true;
        sugarCrush(s);
        bestStars = Math.max(bestStars, starsFor(s));
        break;
      }
    }
    if (wonAny && bestStars >= 1) break;
  }
  assert.ok(wonAny, `Bot could not win Level ${id} (${JSON.stringify(cfg.goals)}) in 8 seeds!`);
  passedSamples++;
}
console.log(`[PASS] Bot cleared all ${passedSamples}/${sampleIds.length} milestone levels across Chapters 1..10.`);
