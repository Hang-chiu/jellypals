import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  W, H, N, K, idx, createGame, findGroups, listMoves, findHint,
  trySwap, useHammer, usePalSmash, boosterShuffle, addMoves, sugarCrush, goalState, isWon,
  palChargeGain,
} from '../src/engine.js';
import { TOTAL_LEVELS, getLevel, getStageTheme, rebalanceStars } from '../src/levels.js';
import {
  resetDailyForTest, loadDaily, recordDailyProgress, claimDailyMission, claimDailyChallengeReward,
  dailyChallengeLevel, todayKey, DAILY_MISSIONS,
} from '../src/daily.js';
import { buildShareCaption } from '../src/share.js';
import {
  resetSocialForTest, updateProfile, spendHeart, addHearts, regenHearts,
  HEART_REGEN_MS, getWeeklyLeaderboard, getOverallLeaderboard, getLevelRanking,
  getBeatFriendCallout, getMapFriendPins, sendGiftToFriend, claimAllInbox,
  encodeGiftPayload, decodeGiftPayload, claimGiftToken, recordGameEvent,
  getAchievementStates, claimAchievement, getBadges,
} from '../src/social.js';

function blankCfg(extra = {}) {
  return {
    id: 999,
    moves: 20,
    colors: 5,
    fish: true,
    layout: '.'.repeat(N),
    goals: [{ t: 'score', n: 999999 }],
    stars: [1000, 2000, 3000],
    ...extra,
  };
}
function fillSafeBoard(s) {
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const i = idx(r, c);
    s.tiles[i] = { id: s.nextId++, c: (r * 2 + c) % 4, k: K.NORMAL, a: 0 };
  }
}

// 1. 4-match -> Striped, T-match -> Wrapped, 5-match -> ColorBomb, 2x2 -> Fish
{
  const s = createGame(blankCfg(), 1);
  fillSafeBoard(s);
  s.tiles[idx(2, 0)].c = 4; s.tiles[idx(2, 1)].c = 4; s.tiles[idx(2, 2)].c = 3; s.tiles[idx(2, 3)].c = 4; s.tiles[idx(2, 4)].c = 4;
  s.tiles[idx(1, 2)].c = 4;
  const res = trySwap(s, idx(1, 2), idx(2, 2));
  assert.ok(res.ok);
  const spawned = res.phases.flatMap((p) => p.spawned || []);
  assert.ok(spawned.some((sp) => sp.k === K.BOMB), '5-in-a-row swap creates ColorBomb');
}

{
  const s = createGame(blankCfg(), 2);
  fillSafeBoard(s);
  // 2x2 block via swap
  s.tiles[idx(4, 3)].c = 5; s.tiles[idx(4, 4)].c = 5;
  s.tiles[idx(5, 3)].c = 5; s.tiles[idx(5, 4)].c = 2; s.tiles[idx(6, 4)].c = 5;
  const res = trySwap(s, idx(5, 4), idx(6, 4));
  assert.ok(res.ok);
  const spawned = res.phases.flatMap((p) => p.spawned || []);
  assert.ok(spawned.some((sp) => sp.k === K.FISH), '2x2 block creates Jelly Fish');
}

// 2. Wrapped Double-Blast & Wrapped+Wrapped 5x5 Double-Blast
{
  const s = createGame(blankCfg(), 3);
  fillSafeBoard(s);
  s.tiles[idx(4, 3)] = { id: s.nextId++, c: 0, k: K.WRAP, a: 0 };
  s.tiles[idx(4, 4)] = { id: s.nextId++, c: 1, k: K.WRAP, a: 0 };
  const res = trySwap(s, idx(4, 3), idx(4, 4));
  assert.ok(res.ok);
  const rings = res.phases.flatMap((p) => (p.fx || []).filter((f) => f.t === 'ring'));
  assert.ok(rings.filter((r) => r.big).length >= 2, 'Wrapped+Wrapped triggers 5x5 blast TWICE');
}

// 3. ColorBomb + Striped conversion reveal
{
  const s = createGame(blankCfg(), 4);
  fillSafeBoard(s);
  s.tiles[idx(3, 3)] = { id: s.nextId++, c: -1, k: K.BOMB, a: 0 };
  s.tiles[idx(3, 4)] = { id: s.nextId++, c: 0, k: K.SH, a: 0 };
  const res = trySwap(s, idx(3, 3), idx(3, 4));
  assert.ok(res.ok);
  assert.ok(res.phases.some((p) => p.type === 'convert' && p.cells.length > 0), 'ColorBomb+Striped emits convert phase');
  assert.ok(s.score >= 2500);
}

// 4. Striped + Wrapped Giant 3x3 cross
{
  const s = createGame(blankCfg(), 5);
  fillSafeBoard(s);
  s.tiles[idx(4, 4)] = { id: s.nextId++, c: 1, k: K.SH, a: 0 };
  s.tiles[idx(4, 5)] = { id: s.nextId++, c: 2, k: K.WRAP, a: 0 };
  const res = trySwap(s, idx(4, 4), idx(4, 5));
  assert.ok(res.ok);
  assert.ok(res.phases.some((p) => p.combo === 'giant'));
}

// 5. Frosting multi-layer, Jelly 2-layer, Lock, Chocolate spread, Ingredient drop
{
  const layout = '.'.repeat(N).split('');
  layout[idx(4, 4)] = '2'; // 2-layer frosting
  layout[idx(3, 0)] = 'J'; // 2-layer jelly
  layout[idx(3, 1)] = 'L'; // licorice lock
  layout[idx(6, 4)] = 'C'; // chocolate
  const s = createGame(blankCfg({ layout: layout.join(''), goals: [{ t: 'jelly' }, { t: 'frost' }] }), 6);
  // Make a match adjacent to frosting(4,4) at (3,3)-(3,5)
  fillSafeBoard(s);
  s.frost[idx(4, 4)] = 2; s.tiles[idx(4, 4)] = null;
  s.jelly[idx(3, 0)] = 2;
  s.lock[idx(3, 1)] = 1;
  s.choco[idx(6, 4)] = 1; s.tiles[idx(6, 4)] = null;
  s.tiles[idx(3, 3)].c = 4; s.tiles[idx(3, 4)].c = 4; s.tiles[idx(2, 5)].c = 4; s.tiles[idx(3, 5)].c = 1;
  const r1 = trySwap(s, idx(2, 5), idx(3, 5));
  assert.ok(r1.ok);
  assert.equal(s.frost[idx(4, 4)], 1, 'Frosting adjacent match strips 1 layer (2 -> 1)');
  // Chocolate should have spread because turn didn't hit choco
  assert.ok(r1.phases.some((p) => p.type === 'spread'), 'Chocolate spreads when unhit on a move');
}

// 6. Ingredient reaches bottom exit
{
  const s = createGame(blankCfg({ goals: [{ t: 'ingr', n: 1 }] }), 7);
  fillSafeBoard(s);
  s.ingrToSpawn = 0; s.ingrCollected = 0;
  s.tiles[idx(7, 2)] = { id: s.nextId++, c: -1, k: K.INGR, a: 0 };
  s.tiles[idx(8, 0)].c = 4; s.tiles[idx(8, 1)].c = 4; s.tiles[idx(8, 2)].c = 1; s.tiles[idx(8, 3)].c = 4;
  const r1 = trySwap(s, idx(8, 2), idx(8, 3));
  // Make sure bottom match under col 2 clears so cherry at (7,2) drops to exit (8,2)
  assert.ok(r1.ok);
  assert.ok(s.ingrCollected >= 1 || r1.won, 'Cherry drops to bottom exit row and wins level');
}

// 7. Boosters & Sugar Crush
{
  const s = createGame(blankCfg({ moves: 10, goals: [{ t: 'score', n: 50 }] }), 8);
  const resH = useHammer(s, idx(4, 4));
  assert.ok(resH.ok);
  addMoves(s, 5);
  assert.equal(s.movesLeft, 15);
  const scPhases = sugarCrush(s);
  assert.equal(s.movesLeft, 0, 'Sugar Crush spends all leftover moves');
  assert.ok(scPhases.some((p) => p.type === 'convert' && p.sugar));
}

// 8. P0-P2 new mechanics: Rainbow Charge, Pal Smash, SuperBall, Boss Gift, Soft Rescue
{
  // Boss gift
  const sb = createGame(blankCfg({ boss: true }), 11);
  assert.equal(sb.bossGifted, true, 'Boss level grants opening fish + striped gift');
  const specials = sb.tiles.filter((t) => t && t.k !== K.NORMAL).map((t) => t.k);
  assert.ok(specials.includes(K.FISH), 'Boss gift includes Jelly Fish');

  // Rainbow charge
  const sr = createGame(blankCfg({ moves: 15 }), 12);
  fillSafeBoard(sr);
  sr.rainbowCharge = sr.rainbowMax - 1;
  sr.tiles[idx(4, 3)] = { id: sr.nextId++, c: 0, k: K.SH, a: 0 };
  sr.tiles[idx(4, 4)] = { id: sr.nextId++, c: 1, k: K.SV, a: 0 };
  const rr = trySwap(sr, idx(4, 3), idx(4, 4));
  assert.ok(rr.ok);
  assert.ok(rr.phases.some((p) => p.type === 'convert' && p.reason === 'rainbow'), 'Rainbow charge spawns ColorBomb');

  // Manual Pal Smash
  const sp = createGame(blankCfg(), 13);
  assert.equal(usePalSmash(sp, idx(4, 4)), null, 'usePalSmash blocked before charge full');
  sp.palCharge = sp.palMax; sp.palReady = true;
  const pr = usePalSmash(sp, idx(4, 4));
  assert.ok(pr && pr.ok && pr.palSmash, 'usePalSmash executes when ready');
  assert.equal(sp.palReady, false, 'usePalSmash resets charge');
  assert.equal(sp.palCharge, 0);
  assert.equal(sp.palSmashesUsed, 1, 'Pal Smash increments per-level cast count');

  // SuperBall 2-color wipe
  const ss = createGame(blankCfg(), 14, { superBall: true });
  fillSafeBoard(ss);
  ss.tiles[idx(3, 3)] = { id: ss.nextId++, c: -1, k: K.BOMB, a: 0 };
  ss.tiles[idx(3, 4)] = { id: ss.nextId++, c: 0, k: K.NORMAL, a: 0 };
  const sr2 = trySwap(ss, idx(3, 3), idx(3, 4));
  assert.ok(sr2.ok);
  const boltFx = sr2.phases.flatMap((p) => (p.fx || []).filter((f) => f.t === 'bolts'));
  assert.ok(boltFx.some((f) => f.superBall), 'SuperBall wipes a second color');

  // Soft rescue after 2 fails at <= 5 moves
  const srs = createGame(blankCfg({ moves: 5 }), 15, { failStreak: 2 });
  fillSafeBoard(srs);
  srs.tiles[idx(2, 0)].c = 4; srs.tiles[idx(2, 1)].c = 4; srs.tiles[idx(1, 2)].c = 4; srs.tiles[idx(2, 2)].c = 1;
  const rr2 = trySwap(srs, idx(1, 2), idx(2, 2));
  assert.ok(rr2.ok);
  assert.ok(rr2.phases.some((p) => p.type === 'convert' && p.reason === 'rescue'), 'Soft rescue triggers at <=5 moves with failStreak>=2');
}

// 9. Social, leaderboards, achievements, hearts & gift-link tests
{
  const t0 = Date.UTC(2026, 11, 30, 8, 0, 0);
  const so = resetSocialForTest(t0);
  const testSave = { unlocked: 12, stars: [3, 3, 2, 2], best: [25000, 30000, 18000], boosters: { hammer: 2, freeswap: 1, shuffle: 1, addmoves: 1 }, winStreak: 5 };

  // Daily mailbox gifts exist on fresh start
  assert.ok(so.inbox.length >= 2, 'Daily league pals deliver gifts on start');
  const claimed = claimAllInbox(testSave, t0);
  assert.ok(claimed.ok && claimed.count >= 2, 'claimAllInbox credits gifts');

  // Hearts spend & 15-min auto-regen
  so.hearts.count = 5;
  assert.equal(spendHeart(t0), true);
  assert.equal(so.hearts.count, 4);
  const reg = regenHearts(t0 + HEART_REGEN_MS + 100);
  assert.equal(reg.count, 5, 'Heart regenerates after 15 min');
  addHearts(1, t0);
  assert.equal(so.hearts.count, 6);

  // Profile & Leaderboards & Map pins
  updateProfile({ name: '測試王', avatar: 3 });
  const wBoard = getWeeklyLeaderboard(testSave);
  assert.ok(wBoard.length >= 13 && wBoard.some((r) => r.isMe && r.name === '測試王'));
  const oBoard = getOverallLeaderboard(testSave);
  assert.ok(oBoard[0].stars >= oBoard[oBoard.length - 1].stars);
  const lvRank = getLevelRanking(1, testSave);
  assert.ok(lvRank.some((r) => r.isMe && r.score === 25000));
  const beat = getBeatFriendCallout(1, 0, 999999);
  assert.ok(beat && beat.name, 'getBeatFriendCallout finds newly overtaken friend');
  assert.ok(Object.keys(getMapFriendPins(testSave)).length >= 10);

  // Gift sending (daily limit)
  const fId = 'npc_01';
  const g1 = sendGiftToFriend(fId, 'heart', t0);
  assert.equal(g1.ok, true);
  assert.equal(sendGiftToFriend(fId, 'heart', t0).ok, false, 'Cannot send duplicate heart same day');
  assert.equal(sendGiftToFriend(fId, 'booster', t0).ok, true, 'Can also send booster gift same day');

  // Shareable gift token encode / decode / claim / dedup
  const token = encodeGiftPayload({ giftType: 'hammer', save: testSave, now: t0 });
  const decoded = decodeGiftPayload(token);
  assert.ok(decoded && decoded.name === '測試王' && decoded.giftType === 'hammer');
  assert.equal(claimGiftToken(token, testSave, t0).reason, 'self', 'Cannot claim own gift link');
  const otherSave = { unlocked: 1, stars: [], best: [], boosters: { hammer: 1, freeswap: 1, shuffle: 1, addmoves: 1 } };
  resetSocialForTest(t0);
  const c1 = claimGiftToken(token, otherSave, t0);
  assert.ok(c1.ok && c1.sender === '測試王' && otherSave.boosters.hammer === 2, 'Friend gift link adds real friend & booster');
  assert.equal(claimGiftToken(token, otherSave, t0).reason, 'already_claimed', 'Gift token is deduplicated');

  // Achievements unlock & claim
  const unlockedNew = recordGameEvent({ clears: 120, specials: 25, bombs: 5, cascade: 4, win: true, winStreak: 5, score: 50000, stars: 3 }, testSave);
  assert.ok(unlockedNew.length >= 1, 'recordGameEvent detects newly unlocked achievements');
  const achBefore = getAchievementStates(testSave).find((a) => a.id === 'cl_100');
  assert.ok(achBefore && achBefore.unlocked && !achBefore.claimed);
  const acRes = claimAchievement('cl_100', testSave, t0);
  assert.ok(acRes.ok);
  assert.equal(claimAchievement('cl_100', testSave, t0).ok, false, 'Achievement cannot be claimed twice');
  assert.ok(typeof getBadges(testSave).inbox === 'number');
}

// 10. 200 levels sanity
for (let lv = 1; lv <= TOTAL_LEVELS; lv++) {
  const cfg = getLevel(lv);
  assert.equal(cfg.layout.length, N);
  assert.ok(getStageTheme(lv).name.length > 0);
  assert.ok(cfg.stars[0] < cfg.stars[1] && cfg.stars[1] < cfg.stars[2], `Level ${lv} stars ascend`);
}

// 11. Hit-game tuning: Pal Smash pace, honest stars, opening hook, daily loop, share caption
{
  assert.equal(palChargeGain(0), 0);
  assert.ok(palChargeGain(3) <= 2, 'small match charges slowly');
  assert.ok(palChargeGain(30) <= 3, 'Pal Smash charge is capped per move');

  const slow = createGame(blankCfg({ moves: 12 }), 21);
  fillSafeBoard(slow);
  slow.tiles[idx(2, 0)].c = 4; slow.tiles[idx(2, 1)].c = 4; slow.tiles[idx(2, 2)].c = 3; slow.tiles[idx(2, 3)].c = 4;
  const one = trySwap(slow, idx(2, 2), idx(2, 3));
  assert.ok(one.ok);
  assert.ok(slow.palCharge < slow.palMax, 'one ordinary match cannot fill Pal Smash');
  assert.equal(slow.palReady, false);

  const lv1 = getLevel(1);
  assert.equal(lv1.stars[0], lv1.goals[0].n, 'score-goal 1★ equals the clear score');
  const honest = rebalanceStars({ goals: [{ t: 'color', n: 20 }], stars: [34100, 52800, 70500] });
  assert.ok(honest[0] < 34100, 'non-score 1★ is lowered toward typical win scores');

  const hook = createGame(getLevel(1), 3);
  assert.ok(hook.openingHook && hook.openingHook.length === 2, 'Level 1 plants an opening 4-match hook');
  const hooked = trySwap(hook, hook.openingHook[0], hook.openingHook[1]);
  assert.ok(hooked.ok);
  const spawned = hooked.phases.flatMap((p) => p.spawned || []);
  assert.ok(spawned.some((sp) => sp.k === 1 || sp.k === 2), 'opening hook creates a striped pal');

  const t0 = new Date(2026, 11, 31, 12, 0, 0).getTime();
  resetDailyForTest(t0);
  const dailySave = { boosters: { hammer: 1, freeswap: 1, shuffle: 1, addmoves: 1 } };
  assert.equal(todayKey(t0), '2026-12-31');
  assert.ok(dailyChallengeLevel(12, t0) >= 1 && dailyChallengeLevel(12, t0) <= 12);
  recordDailyProgress({ win: true, stars: 2, specials: 2, dailyChallenge: true, score: 22000 }, t0);
  assert.equal(claimDailyMission('win1', dailySave, t0).ok, true);
  assert.equal(claimDailyMission('special2', dailySave, t0).ok, true);
  assert.equal(claimDailyMission('star2', dailySave, t0).ok, true);
  assert.equal(claimDailyChallengeReward(dailySave, t0).ok, true);
  assert.equal(claimDailyChallengeReward(dailySave, t0).ok, false, 'daily challenge reward is once per day');
  const nextDay = t0 + 86400000;
  const rolled = loadDaily(nextDay);
  assert.equal(rolled.challengeCleared, false);
  assert.equal(rolled.streak, 1, 'streak carries into the next calendar day');
  assert.equal(DAILY_MISSIONS.length, 3);

  const caption = buildShareCaption({ level: 7, stars: 3, score: 45678, daily: true });
  assert.ok(caption.includes('第 7 關') && caption.includes('每日挑戰') && caption.includes('jellypals'));
}

// 12. Themed feature SFX files, audio hooks, and service-worker precache
{
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const files = [
    'sfx_pal_ready.mp3',
    'sfx_last_moves.mp3',
    'sfx_queue.mp3',
    'sfx_daily_claim.mp3',
    'sfx_share.mp3',
  ];
  for (const name of files) {
    assert.ok(existsSync(join(root, 'audio', name)), `missing audio/${name}`);
  }
  const audioSrc = readFileSync(join(root, 'src/audio.js'), 'utf8');
  const mainSrc = readFileSync(join(root, 'src/main.js'), 'utf8');
  const swSrc = readFileSync(join(root, 'sw.js'), 'utf8');
  assert.match(audioSrc, /palReady: 'audio\/sfx_pal_ready\.mp3'/);
  assert.match(audioSrc, /lastMoves: 'audio\/sfx_last_moves\.mp3'/);
  assert.match(audioSrc, /queue: 'audio\/sfx_queue\.mp3'/);
  assert.match(audioSrc, /dailyClaim: 'audio\/sfx_daily_claim\.mp3'/);
  assert.match(audioSrc, /share: 'audio\/sfx_share\.mp3'/);
  assert.match(mainSrc, /sfxPalReady\(\)/);
  assert.match(mainSrc, /sfxLastMoves\(\)/);
  assert.match(mainSrc, /sfxQueue\(\)/);
  assert.match(mainSrc, /sfxDailyClaim\(\)/);
  assert.match(mainSrc, /sfxShare\(\)/);
  assert.match(swSrc, /jellypals-v11/);
  for (const name of files) {
    assert.ok(swSrc.includes(`./audio/${name}`), `service worker missing ${name}`);
  }
}

console.log('[PASS] All Jelly Pals engine, booster, Sugar Crush & 200-level tests passed!');
