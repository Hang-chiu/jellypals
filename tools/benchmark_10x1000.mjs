/* ============================================================
   10 款頂尖三消核心機制 × 各 1,000 場（＋基準組 1,000 場 ＝ 共 11,000 場）
   量化對照模擬實驗（tools/benchmark_10x1000.mjs）
   完全不改動正式遊戲程式碼，僅透過引擎 API 模擬不同設計機制。
   每組皆跑完 1..200 關 × 5 組固定種子 ＝ 1,000 場。
   ============================================================ */
import { TOTAL_LEVELS, getLevel } from '../src/levels.js';
import {
  createGame, botMove, trySwap, useHammer, mulberry32, sugarCrush,
  K, N, W, H, cellOpen, isSpecial, isWon, listMoves, shuffleBoard,
} from '../src/engine.js';

const SEEDS = [1, 2, 3, 4, 5];

function pickOpenNormalTiles(s, rng) {
  const out = [];
  for (let i = 0; i < N; i++) {
    const t = s.tiles[i];
    if (cellOpen(s, i) && t && t.k === K.NORMAL && !s.lock[i]) out.push(i);
  }
  for (let k = out.length - 1; k > 0; k--) {
    const j = (rng() * (k + 1)) | 0;
    const tmp = out[k]; out[k] = out[j]; out[j] = tmp;
  }
  return out;
}

function placeSpecial(s, rng, kind) {
  const cand = pickOpenNormalTiles(s, rng);
  if (!cand.length) return -1;
  const i = cand[0];
  s.tiles[i].k = kind;
  if (kind === K.BOMB) s.tiles[i].c = -1;
  return i;
}

function pickPriorityTarget(s, rng) {
  const tiers = [[], [], [], [], []];
  for (let i = 0; i < N; i++) {
    if (!s.mask[i]) continue;
    const t = s.tiles[i];
    if (s.choco[i]) tiers[0].push(i);
    else if (s.frost[i]) tiers[1].push(i);
    else if (s.lock[i]) tiers[2].push(i);
    else if (s.jelly[i] && t && t.k !== K.INGR) tiers[3].push(i);
    else if (t && t.k !== K.INGR && s.goalColors.has(t.c)) tiers[4].push(i);
  }
  for (const tier of tiers) if (tier.length) return tier[(rng() * tier.length) | 0];
  const fallback = pickOpenNormalTiles(s, rng);
  return fallback.length ? fallback[0] : -1;
}

function wipeRandomColor(s, rng) {
  const counts = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < N; i++) {
    const t = s.tiles[i];
    if (t && t.k === K.NORMAL && !s.lock[i] && t.c >= 0) counts[t.c]++;
  }
  let bestC = -1, bestN = 0;
  for (let c = 0; c < s.colors; c++) if (counts[c] > bestN) { bestN = counts[c]; bestC = c; }
  if (bestC < 0) return 0;
  let cleared = 0;
  for (let i = 0; i < N; i++) {
    const t = s.tiles[i];
    if (t && t.k !== K.INGR && t.c === bestC && !s.lock[i]) {
      if (s.jelly[i]) s.jelly[i]--;
      s.tiles[i] = null;
      s.colorCount[bestC]++;
      s.score += 60;
      cleared++;
    }
  }
  if (cleared > 0) {
    // 借用一次免費洗牌/補格安全網：由 useHammer 觸發重力或直接補格
    const open = [];
    for (let i = 0; i < N; i++) if (cellOpen(s, i) && !s.tiles[i]) open.push(i);
    for (const i of open) s.tiles[i] = { id: s.nextId++, c: (rng() * s.colors) | 0, k: K.NORMAL, a: 0 };
    if (!isWon(s) && !listMoves(s).length) shuffleBoard(s);
  }
  return cleared;
}

function pickBestHelperCell(s, rng) {
  // 找最靠近障礙或目標色旁邊的一般格
  const near = [];
  for (let i = 0; i < N; i++) {
    const t = s.tiles[i];
    if (!cellOpen(s, i) || !t || t.k !== K.NORMAL || s.lock[i]) continue;
    const r = (i / W) | 0, c = i % W;
    let score = s.jelly[i] ? 3 : 0;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < H && cc >= 0 && cc < W) {
        const j = rr * W + cc;
        if (s.choco[j] || s.frost[j] || s.lock[j] || s.jelly[j]) score += 2;
      }
    }
    if (score > 0) near.push(i);
  }
  if (near.length) return near[(rng() * near.length) | 0];
  const open = pickOpenNormalTiles(s, rng);
  return open.length ? open[0] : -1;
}

const VARIANTS = [
  { id: 'V0_Baseline', label: '對照組：現行《果凍萌寵》' },
  { id: 'V1_RoyalMatch_SuperBall', label: 'Royal Match：連勝超級彩球（3連勝贈彩球＋彩球雙倍消色）' },
  { id: 'V2_Gardenscapes_RainbowCharge', label: 'Gardenscapes：彩虹充能條（每觸發5特殊糖贈1彩球）' },
  { id: 'V3_Homescapes_DoublePlane', label: 'Homescapes：全程解鎖紙飛機＋起飛加打1個關鍵障礙' },
  { id: 'V4_CandyCrush_NearMissBoost', label: 'Candy Crush：最後5步軟性救援（補1顆條紋萌寵）' },
  { id: 'V5_SodaSaga_EarlyFishBossGift', label: 'Soda Saga：10關解鎖果凍魚＋每10關Boss贈雙特殊糖' },
  { id: 'V6_ToonBlast_ChainReward', label: 'Toon Blast：單步3連消贈條紋、4+連消贈包裝糖' },
  { id: 'V7_Bejeweled3_SmartReshuffle', label: 'Bejeweled 3：死局洗牌保護（洗牌同時贈1顆條紋糖）' },
  { id: 'V8_Fishdom_LightningCharge', label: 'Fishdom：閃電充能條（每消45格自動雷擊2個關鍵障礙）' },
  { id: 'V9_MatchMasters_ActiveHammer', label: 'Match Masters：主動技能錘（每8步精準敲擊1個關鍵目標）' },
  { id: 'V10_CookieJam_WinStreakGifts', label: 'Cookie Jam：連勝開局禮包（1/2/3+連勝贈漸進特殊糖）' },
];

function runVariant(variant) {
  let matches = 0, wins = 0, sumUsedWin = 0, sumLeftWin = 0;
  let nearMissWins = 0, tooEasyWins = 0, sumSteps = 0, sumCasc = 0;
  let sumSpecials = 0, sumShuffles = 0, sumScore = 0, sumCloseLosses = 0;

  for (const seed of SEEDS) {
    let streak = 0;
    for (let id = 1; id <= TOTAL_LEVELS; id++) {
      const baseCfg = getLevel(id);
      const cfg = { ...baseCfg };
      if (variant.id === 'V3_Homescapes_DoublePlane') cfg.fish = true;
      if (variant.id === 'V5_SodaSaga_EarlyFishBossGift' && id >= 10) cfg.fish = true;

      const s = createGame(cfg, seed * 103 + id, { fast: true });
      const rng = mulberry32(seed * 7919 + id);
      const st = {
        specialCounter: 0,
        tilesCleared: 0,
        nearMissUsed: false,
        moveSpecials: 0,
        moveShuffles: 0,
      };

      // 開局機制注入
      if (variant.id === 'V1_RoyalMatch_SuperBall' && streak >= 3) {
        placeSpecial(s, rng, K.BOMB);
      } else if (variant.id === 'V5_SodaSaga_EarlyFishBossGift' && id % 10 === 0) {
        placeSpecial(s, rng, K.FISH);
        placeSpecial(s, rng, rng() < 0.5 ? K.SH : K.SV);
      } else if (variant.id === 'V10_CookieJam_WinStreakGifts') {
        if (streak === 1) {
          placeSpecial(s, rng, rng() < 0.5 ? K.SH : K.SV);
        } else if (streak === 2) {
          placeSpecial(s, rng, rng() < 0.5 ? K.SH : K.SV);
          placeSpecial(s, rng, K.WRAP);
        } else if (streak >= 3) {
          placeSpecial(s, rng, K.BOMB);
          placeSpecial(s, rng, K.WRAP);
        }
      }

      let won = false;
      while (s.movesLeft > 0) {
        const m = botMove(s, rng, 5);
        if (!m) break;
        const res = trySwap(s, m[0], m[1]);
        if (!res.ok) break;
        sumSteps++;

        let clearWaves = 0;
        let sawShuffle = false;
        let fishFired = 0;
        let bombFired = 0;
        let clearedThisMove = 0;
        let specialsThisMove = 0;

        for (const p of res.phases) {
          if (p.type === 'clear') {
            clearWaves++;
            clearedThisMove += p.removed ? p.removed.length : 0;
            if (p.combo) specialsThisMove++;
            if (p.removed) {
              for (const r of p.removed) {
                if (isSpecial(r.k)) specialsThisMove++;
                if (r.k === K.BOMB) bombFired++;
              }
            }
            if (p.fx) {
              for (const f of p.fx) {
                if (f.t === 'fish') fishFired++;
                if (f.t === 'bolts') bombFired++;
              }
            }
          } else if (p.type === 'shuffle') {
            sawShuffle = true;
          }
        }

        sumCasc += clearWaves;
        st.moveSpecials += specialsThisMove;
        if (sawShuffle) st.moveShuffles++;

        // 回合後實驗機制
        won = isWon(s);

        if (!won && variant.id === 'V1_RoyalMatch_SuperBall' && streak >= 3 && bombFired > 0) {
          wipeRandomColor(s, rng);
          won = isWon(s);
        }
        if (!won && variant.id === 'V2_Gardenscapes_RainbowCharge' && specialsThisMove > 0) {
          st.specialCounter += specialsThisMove;
          while (st.specialCounter >= 5) {
            st.specialCounter -= 5;
            placeSpecial(s, rng, K.BOMB);
          }
        }
        if (!won && variant.id === 'V3_Homescapes_DoublePlane' && fishFired > 0) {
          const hits = Math.min(fishFired, 2);
          for (let h = 0; h < hits && !won; h++) {
            const tg = pickPriorityTarget(s, rng);
            if (tg >= 0) {
              const hr = useHammer(s, tg);
              if (hr && hr.ok) won = isWon(s);
            }
          }
        }
        if (!won && variant.id === 'V4_CandyCrush_NearMissBoost' && !st.nearMissUsed && s.movesLeft > 0 && s.movesLeft <= 5) {
          st.nearMissUsed = true;
          const idxCell = pickBestHelperCell(s, rng);
          if (idxCell >= 0 && s.tiles[idxCell]) {
            s.tiles[idxCell].k = rng() < 0.5 ? K.SH : K.SV;
          }
        }
        if (!won && variant.id === 'V6_ToonBlast_ChainReward' && clearWaves >= 3) {
          placeSpecial(s, rng, clearWaves >= 4 ? K.WRAP : (rng() < 0.5 ? K.SH : K.SV));
        }
        if (!won && variant.id === 'V7_Bejeweled3_SmartReshuffle' && sawShuffle) {
          placeSpecial(s, rng, rng() < 0.5 ? K.SH : K.SV);
        }
        if (!won && variant.id === 'V8_Fishdom_LightningCharge' && clearedThisMove > 0) {
          st.tilesCleared += clearedThisMove;
          while (st.tilesCleared >= 45 && !won) {
            st.tilesCleared -= 45;
            for (let z = 0; z < 2 && !won; z++) {
              const tg = pickPriorityTarget(s, rng);
              if (tg >= 0) {
                const hr = useHammer(s, tg);
                if (hr && hr.ok) won = isWon(s);
              }
            }
          }
        }
        if (!won && variant.id === 'V9_MatchMasters_ActiveHammer' && s.movesUsed > 0 && s.movesUsed % 8 === 0) {
          const tg = pickPriorityTarget(s, rng);
          if (tg >= 0) {
            const hr = useHammer(s, tg);
            if (hr && hr.ok) won = isWon(s);
          }
        }

        if (won) break;
      }

      matches++;
      if (won) {
        wins++;
        streak++;
        sumUsedWin += s.movesUsed;
        sumLeftWin += s.movesLeft;
        if (s.movesLeft <= 3) nearMissWins++;
        if (s.movesUsed < 6) tooEasyWins++;
        sugarCrush(s);
      } else {
        streak = 0;
        // 差 <= 2 個目標單位算惜敗（高轉化留存點）
        let remTotal = 0;
        for (const g of s.goals) {
          if (g.t === 'jelly') { for (let i = 0; i < N; i++) remTotal += s.jelly[i]; }
          else if (g.t === 'frost') { for (let i = 0; i < N; i++) remTotal += s.frost[i]; }
          else if (g.t === 'lock') { for (let i = 0; i < N; i++) remTotal += s.lock[i]; }
          else if (g.t === 'choco') { for (let i = 0; i < N; i++) remTotal += s.choco[i]; }
          else if (g.t === 'ingr') remTotal += Math.max(0, g.n - s.ingrCollected);
          else if (g.t === 'color') remTotal += Math.max(0, g.n - s.colorCount[g.c]);
          else if (g.t === 'score') remTotal += s.score >= g.n * 0.85 ? 1 : 99;
        }
        if (remTotal > 0 && remTotal <= 3) sumCloseLosses++;
      }
      sumSpecials += st.moveSpecials;
      sumShuffles += st.moveShuffles;
      sumScore += s.score;
    }
  }

  return {
    id: variant.id,
    label: variant.label,
    matches,
    winRate: +(wins / matches * 100).toFixed(1),
    avgUsed: +(wins ? sumUsedWin / wins : 0).toFixed(1),
    avgLeft: +(wins ? sumLeftWin / wins : 0).toFixed(1),
    nearMissPct: +(wins ? nearMissWins / wins * 100 : 0).toFixed(1),
    closeLossPct: +((matches - wins) ? sumCloseLosses / (matches - wins) * 100 : 0).toFixed(1),
    tooEasyPct: +(wins ? tooEasyWins / wins * 100 : 0).toFixed(1),
    avgCasc: +(sumSteps ? sumCasc / sumSteps : 0).toFixed(2),
    specialsPerGame: +(sumSpecials / matches).toFixed(2),
    shufflesPerGame: +(sumShuffles / matches).toFixed(2),
    avgScore: Math.round(sumScore / matches),
  };
}

const t0 = Date.now();
const results = [];
for (const v of VARIANTS) {
  const r = runVariant(v);
  results.push(r);
  console.log(`[DONE] ${v.id}: matches=${r.matches}, winRate=${r.winRate}%, avgUsed=${r.avgUsed}, nearMiss=${r.nearMissPct}%, tooEasy=${r.tooEasyPct}%, avgCasc=${r.avgCasc}, specials=${r.specialsPerGame}, shuffles=${r.shufflesPerGame}, avgScore=${r.avgScore}`);
}
console.log(`\nTotal matches simulated: ${results.reduce((a, r) => a + r.matches, 0)} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.table(results.map(({ label, ...rest }) => rest));
