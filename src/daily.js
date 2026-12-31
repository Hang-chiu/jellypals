/* ============================================================
   《果凍萌寵 Jelly Pals》離線每日循環：挑戰關、連勝天數、每日任務
   純 localStorage，無後端、無廣告、無付費。
   ============================================================ */

export const DAILY_SAVE_KEY = 'jellyPalsDaily_v1';

export const DAILY_MISSIONS = [
  { id: 'win1', icon: '🏁', title: '過關一次', desc: '今天通過任意 1 關', target: 1, reward: { hammer: 1 } },
  { id: 'special2', icon: '⚡', title: '特殊合體', desc: '今天觸發 2 次特殊萌寵', target: 2, reward: { shuffle: 1 } },
  { id: 'star2', icon: '⭐', title: '閃亮二星', desc: '今天任一關拿到 2 星以上', target: 1, reward: { freeswap: 1 } },
];

export function todayKey(now = Date.now()) {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function yesterdayKey(now = Date.now()) {
  return todayKey(now - 86400000);
}

export function dailyChallengeLevel(unlocked, now = Date.now()) {
  const cap = Math.max(1, unlocked | 0);
  const d = new Date(now);
  const n = d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate();
  return 1 + (n % cap);
}

export function dailySeed(now = Date.now()) {
  const key = todayKey(now);
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return h >>> 0;
}

function emptyState(now = Date.now()) {
  return {
    date: todayKey(now),
    streak: 0,
    lastClearDate: '',
    challengeCleared: false,
    challengeBest: 0,
    missions: { win1: 0, special2: 0, star2: 0 },
    claimed: { win1: false, special2: false, star2: false, challenge: false },
  };
}

function storageGet() {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(DAILY_SAVE_KEY);
  } catch { return null; }
}
function storageSet(raw) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(DAILY_SAVE_KEY, raw);
  } catch {}
}

let mem = null;

export function resetDailyForTest(now = Date.now()) {
  mem = emptyState(now);
  storageSet(JSON.stringify(mem));
  return mem;
}

export function loadDaily(now = Date.now()) {
  if (mem && mem.date === todayKey(now)) return mem;
  let parsed = mem;
  if (!parsed) {
    try { parsed = JSON.parse(storageGet() || 'null'); } catch { parsed = null; }
  }
  const today = todayKey(now);
  if (!parsed || typeof parsed !== 'object') {
    mem = emptyState(now);
  } else if (parsed.date !== today) {
    const keptStreak = parsed.lastClearDate === yesterdayKey(now) || parsed.lastClearDate === today
      ? Math.max(0, parsed.streak || 0)
      : 0;
    mem = emptyState(now);
    mem.streak = keptStreak;
    mem.lastClearDate = parsed.lastClearDate || '';
  } else {
    mem = {
      ...emptyState(now),
      ...parsed,
      missions: { win1: 0, special2: 0, star2: 0, ...(parsed.missions || {}) },
      claimed: { win1: false, special2: false, star2: false, challenge: false, ...(parsed.claimed || {}) },
    };
  }
  persistDaily();
  return mem;
}

export function persistDaily() {
  if (!mem) return;
  storageSet(JSON.stringify(mem));
}

export function getDaily() {
  return mem || loadDaily();
}

export function recordDailyProgress(evt = {}, now = Date.now()) {
  const st = loadDaily(now);
  if (evt.win) st.missions.win1 = Math.min(1, (st.missions.win1 || 0) + 1);
  if (evt.specials) st.missions.special2 = Math.min(2, (st.missions.special2 || 0) + (evt.specials | 0));
  if ((evt.stars || 0) >= 2) st.missions.star2 = 1;
  if (evt.dailyChallenge && evt.win) {
    st.challengeCleared = true;
    st.challengeBest = Math.max(st.challengeBest || 0, evt.score || 0);
    if (st.lastClearDate !== todayKey(now)) {
      st.streak = (st.lastClearDate === yesterdayKey(now) ? (st.streak || 0) : 0) + 1;
      st.lastClearDate = todayKey(now);
    }
  }
  persistDaily();
  return st;
}

export function missionReady(id, now = Date.now()) {
  const st = loadDaily(now);
  const m = DAILY_MISSIONS.find((x) => x.id === id);
  if (!m) return false;
  return (st.missions[id] || 0) >= m.target && !st.claimed[id];
}

export function claimDailyMission(id, save, now = Date.now()) {
  const st = loadDaily(now);
  const m = DAILY_MISSIONS.find((x) => x.id === id);
  if (!m) return { ok: false, reason: 'unknown' };
  if (st.claimed[id]) return { ok: false, reason: 'claimed' };
  if ((st.missions[id] || 0) < m.target) return { ok: false, reason: 'incomplete' };
  st.claimed[id] = true;
  persistDaily();
  if (save && save.boosters) {
    for (const [k, n] of Object.entries(m.reward)) {
      save.boosters[k] = Math.min(9, (save.boosters[k] || 0) + n);
    }
  }
  return { ok: true, reward: m.reward, title: m.title };
}

export function claimDailyChallengeReward(save, now = Date.now()) {
  const st = loadDaily(now);
  if (!st.challengeCleared) return { ok: false, reason: 'incomplete' };
  if (st.claimed.challenge) return { ok: false, reason: 'claimed' };
  st.claimed.challenge = true;
  persistDaily();
  const reward = { hammer: 1, addmoves: st.streak >= 3 ? 1 : 0 };
  if (save && save.boosters) {
    save.boosters.hammer = Math.min(9, (save.boosters.hammer || 0) + 1);
    if (reward.addmoves) save.boosters.addmoves = Math.min(9, (save.boosters.addmoves || 0) + 1);
  }
  return { ok: true, reward, streak: st.streak };
}

export function dailyBadgeCount(now = Date.now()) {
  const st = loadDaily(now);
  let n = 0;
  for (const m of DAILY_MISSIONS) if ((st.missions[m.id] || 0) >= m.target && !st.claimed[m.id]) n++;
  if (st.challengeCleared && !st.claimed.challenge) n++;
  if (!st.challengeCleared) n++;
  return n;
}
