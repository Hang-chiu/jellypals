/* ============================================================
   《果凍萌寵 Jelly Pals》社群、排行、成就、愛心與送禮引擎（純邏輯 / 可於 Node 測試）
   ============================================================ */
export const SOCIAL_SAVE_KEY = 'jellyPalsSocial_v1';
export const HEART_MAX = 5;
export const HEART_REGEN_MS = 15 * 60 * 1000; // 15 分鐘自動回復 1 顆愛心

export const BOOSTER_LABELS = {
  heart:    { icon: '❤️', name: '愛心' },
  hammer:   { icon: '🔨', name: '小木鎚' },
  freeswap: { icon: '🔀', name: '自由換' },
  shuffle:  { icon: '🔄', name: '洗牌' },
  addmoves: { icon: '➕', name: '+5 步' },
};

const BOOSTER_TYPES = ['hammer', 'freeswap', 'shuffle', 'addmoves'];

// 12 位活躍聯盟萌寵夥伴（提供即時排行競爭、關卡分數、地圖頭像與每日互贈）
const LEAGUE_PALS = [
  { id: 'npc_01', name: '草莓奶昔',   avatar: 0, unlocked: 6,   stars: 14,  totalScore: 280000,  weeklyBase: 1450 },
  { id: 'npc_02', name: '布丁隊長',   avatar: 2, unlocked: 14,  stars: 34,  totalScore: 760000,  weeklyBase: 2680 },
  { id: 'npc_03', name: '麻糬喵',     avatar: 1, unlocked: 28,  stars: 72,  totalScore: 1620000, weeklyBase: 3920 },
  { id: 'npc_04', name: '檸檬糖糖',   avatar: 2, unlocked: 45,  stars: 118, totalScore: 2740000, weeklyBase: 5150 },
  { id: 'npc_05', name: '小熊軟糖',   avatar: 5, unlocked: 62,  stars: 162, totalScore: 3950000, weeklyBase: 6420 },
  { id: 'npc_06', name: '焦糖瑪奇朵', avatar: 1, unlocked: 80,  stars: 214, totalScore: 5280000, weeklyBase: 7680 },
  { id: 'npc_07', name: '藍莓泡泡',   avatar: 4, unlocked: 102, stars: 272, totalScore: 6900000, weeklyBase: 8950 },
  { id: 'npc_08', name: '蜜桃波波',   avatar: 0, unlocked: 124, stars: 332, totalScore: 8650000, weeklyBase: 10400 },
  { id: 'npc_09', name: '抹茶糰子',   avatar: 3, unlocked: 145, stars: 392, totalScore: 10420000, weeklyBase: 11950 },
  { id: 'npc_10', name: '蘇打企鵝',   avatar: 4, unlocked: 165, stars: 448, totalScore: 12300000, weeklyBase: 13600 },
  { id: 'npc_11', name: '葡萄QQ',     avatar: 5, unlocked: 182, stars: 502, totalScore: 14450000, weeklyBase: 15800 },
  { id: 'npc_12', name: '焦糖布蕾',   avatar: 3, unlocked: 195, stars: 548, totalScore: 16800000, weeklyBase: 18200 },
];

export const ACHIEVEMENTS = [
  // 關卡進度（5）
  { id: 'lv_1',   icon: '🌱', title: '初次登場',     desc: '解鎖至第 2 關',         target: 2,   progress: (s) => s.unlocked || 1, reward: { type: 'heart', amount: 1, label: '愛心 +1' } },
  { id: 'lv_10',  icon: '🐟', title: '果凍魚啟航',   desc: '解鎖至第 10 關',        target: 10,  progress: (s) => s.unlocked || 1, reward: { type: 'hammer', amount: 1, label: '小木鎚 +1' } },
  { id: 'lv_25',  icon: '🗺️', title: '糖園探險家',   desc: '解鎖至第 25 關',        target: 25,  progress: (s) => s.unlocked || 1, reward: { type: 'freeswap', amount: 1, label: '自由換 +1' } },
  { id: 'lv_60',  icon: '🍰', title: '甜點大冒險',   desc: '解鎖至第 60 關',        target: 60,  progress: (s) => s.unlocked || 1, reward: { type: 'addmoves', amount: 1, label: '+5 步 ×1' } },
  { id: 'lv_120', icon: '👑', title: '糖果王國傳奇', desc: '解鎖至第 120 關',       target: 120, progress: (s) => s.unlocked || 1, reward: { type: 'hammer', amount: 2, label: '小木鎚 +2' } },
  // 蒐集星星（4）
  { id: 'st_10',  icon: '⭐', title: '星光點點',     desc: '累積獲得 10 顆星',      target: 10,  progress: (s) => totalStarsOf(s), reward: { type: 'shuffle', amount: 1, label: '洗牌 +1' } },
  { id: 'st_50',  icon: '🌟', title: '閃耀收藏家',   desc: '累積獲得 50 顆星',      target: 50,  progress: (s) => totalStarsOf(s), reward: { type: 'hammer', amount: 1, label: '小木鎚 +1' } },
  { id: 'st_150', icon: '💫', title: '璀璨星河',     desc: '累積獲得 150 顆星',     target: 150, progress: (s) => totalStarsOf(s), reward: { type: 'freeswap', amount: 2, label: '自由換 +2' } },
  { id: 'st_300', icon: '🏆', title: '完美三星王者', desc: '累積獲得 300 顆星',     target: 300, progress: (s) => totalStarsOf(s), reward: { type: 'addmoves', amount: 2, label: '+5 步 ×2' } },
  // 消除技巧（6）
  { id: 'cl_100', icon: '🍬', title: '甜蜜暖身',     desc: '累積消除 100 顆果凍',   target: 100, progress: (_, so) => so.stats.totalClears, reward: { type: 'heart', amount: 1, label: '愛心 +1' } },
  { id: 'cl_1k',  icon: '💥', title: '果凍粉碎機',   desc: '累積消除 1,000 顆果凍', target: 1000, progress: (_, so) => so.stats.totalClears, reward: { type: 'hammer', amount: 1, label: '小木鎚 +1' } },
  { id: 'sp_20',  icon: '⚡', title: '特殊糖玩家',   desc: '累積觸發 20 次特殊糖',  target: 20,  progress: (_, so) => so.stats.totalSpecials, reward: { type: 'shuffle', amount: 1, label: '洗牌 +1' } },
  { id: 'bm_5',   icon: '🌈', title: '彩虹大師',     desc: '累積引爆 5 顆彩虹球',   target: 5,   progress: (_, so) => so.stats.totalBombs, reward: { type: 'freeswap', amount: 1, label: '自由換 +1' } },
  { id: 'ca_4',   icon: '🔥', title: '連鎖爆發',     desc: '單步達成 4 次連消',     target: 4,   progress: (_, so) => so.stats.maxCascade, reward: { type: 'addmoves', amount: 1, label: '+5 步 ×1' } },
  { id: 'sk_5',   icon: '💎', title: '五連勝榮耀',   desc: '達成 5 連勝解鎖超彩球', target: 5,   progress: (s, so) => Math.max(s.winStreak || 0, so.stats.maxWinStreak), reward: { type: 'hammer', amount: 1, label: '小木鎚 +1' } },
  // 社群互動（3）
  { id: 'gf_1',   icon: '💌', title: '暖心夥伴',     desc: '送出 1 份愛心或道具',   target: 1,   progress: (_, so) => so.stats.giftsSent, reward: { type: 'heart', amount: 1, label: '愛心 +1' } },
  { id: 'gf_5',   icon: '🎁', title: '慷慨甜心',     desc: '累積送出 5 份禮物',     target: 5,   progress: (_, so) => so.stats.giftsSent, reward: { type: 'freeswap', amount: 1, label: '自由換 +1' } },
  { id: 'gc_3',   icon: '🤝', title: '人氣團寵',     desc: '累積領取 3 份好友禮物', target: 3,   progress: (_, so) => so.stats.giftsClaimed, reward: { type: 'shuffle', amount: 1, label: '洗牌 +1' } },
];

function totalStarsOf(save) {
  return (save && Array.isArray(save.stars)) ? save.stars.reduce((a, b) => a + (b || 0), 0) : 0;
}
function totalScoreOf(save) {
  return (save && Array.isArray(save.best)) ? save.best.reduce((a, b) => a + (b || 0), 0) : 0;
}
function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}
function todayKey(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function weekKey(now = Date.now()) {
  const d = new Date(now);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  return `${d.getFullYear()}W${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

function defaultSocial(now = Date.now()) {
  const id = 'JP' + String((Math.random() * 900000 + 100000) | 0);
  return {
    profile: { name: '果凍新星', avatar: 0, id },
    hearts: { count: HEART_MAX, max: HEART_MAX, lastRegenAt: now },
    realFriends: [], // [{ id, name, avatar, unlocked, stars, totalScore, weeklyScore, isReal: true }]
    inbox: [],       // [{ id, from, avatar, type, amount, msg, createdAt }]
    sentToday: { date: todayKey(now), hearts: {}, boosters: {} },
    lastDailyGiftDate: '',
    weekId: weekKey(now),
    claimedAchievements: {},
    claimedTokens: {},
    stats: {
      totalWins: 0,
      totalClears: 0,
      totalSpecials: 0,
      totalBombs: 0,
      maxCascade: 0,
      maxWinStreak: 0,
      bossWins: 0,
      palSmashes: 0,
      giftsSent: 0,
      giftsClaimed: 0,
      friendsAdded: 0,
      weeklyPts: 0,
    },
  };
}

let state = defaultSocial();

function safeStorage() {
  try { return (typeof localStorage !== 'undefined') ? localStorage : null; } catch { return null; }
}

export function loadSocial(now = Date.now()) {
  const st = safeStorage();
  const def = defaultSocial(now);
  if (!st) { state = def; ensureDailyReset(now); return state; }
  try {
    const raw = st.getItem(SOCIAL_SAVE_KEY);
    if (!raw) { state = def; ensureDailyReset(now); saveSocial(); return state; }
    const p = JSON.parse(raw);
    state = {
      profile: Object.assign({}, def.profile, p.profile || {}),
      hearts: Object.assign({}, def.hearts, p.hearts || {}),
      realFriends: Array.isArray(p.realFriends) ? p.realFriends : [],
      inbox: Array.isArray(p.inbox) ? p.inbox : [],
      sentToday: Object.assign({}, def.sentToday, p.sentToday || {}),
      lastDailyGiftDate: p.lastDailyGiftDate || '',
      weekId: p.weekId || weekKey(now),
      claimedAchievements: p.claimedAchievements || {},
      claimedTokens: p.claimedTokens || {},
      stats: Object.assign({}, def.stats, p.stats || {}),
    };
  } catch {
    state = def;
  }
  ensureDailyReset(now);
  saveSocial();
  return state;
}

export function resetSocialForTest(now = Date.now()) {
  state = defaultSocial(now);
  ensureDailyReset(now);
  return state;
}

export function saveSocial() {
  const st = safeStorage();
  if (!st) return;
  try { st.setItem(SOCIAL_SAVE_KEY, JSON.stringify(state)); } catch {}
}

export function getSocial() { return state; }

function ensureDailyReset(now = Date.now()) {
  const tk = todayKey(now);
  const wk = weekKey(now);
  if (state.weekId !== wk) {
    state.weekId = wk;
    state.stats.weeklyPts = 0;
  }
  if (!state.sentToday || state.sentToday.date !== tk) {
    state.sentToday = { date: tk, hearts: {}, boosters: {} };
  }
  if (state.lastDailyGiftDate !== tk) {
    state.lastDailyGiftDate = tk;
    // 每日登入時，由聯盟萌寵夥伴送出 2~3 份暖心禮物（愛心或道具）
    const pick = [...LEAGUE_PALS].sort((a, b) => (hashStr(a.id + tk) % 97) - (hashStr(b.id + tk) % 97)).slice(0, 3);
    pick.forEach((pal, idx) => {
      if (state.inbox.length >= 20) return;
      const isHeart = idx < 2;
      const bType = BOOSTER_TYPES[hashStr(pal.id + tk + idx) % BOOSTER_TYPES.length];
      state.inbox.push({
        id: `daily_${tk}_${pal.id}`,
        from: pal.name,
        avatar: pal.avatar,
        type: isHeart ? 'heart' : bType,
        amount: 1,
        msg: isHeart ? '送你一顆元氣愛心，一起衝關吧！' : '加油！這顆小道具給你過關用～',
        createdAt: now,
      });
    });
  }
  regenHearts(now);
}

/* ---------- 個人名片 ---------- */
export function updateProfile({ name, avatar }) {
  if (typeof name === 'string') {
    const cleaned = name.trim().slice(0, 12);
    if (cleaned) state.profile.name = cleaned;
  }
  if (Number.isInteger(avatar) && avatar >= 0 && avatar <= 5) {
    state.profile.avatar = avatar;
  }
  saveSocial();
  return { ...state.profile };
}

/* ---------- 愛心體力 ---------- */
export function regenHearts(now = Date.now()) {
  const h = state.hearts;
  if (h.count >= h.max) { h.lastRegenAt = now; return { ...h, nextInMs: 0 }; }
  const elapsed = Math.max(0, now - (h.lastRegenAt || now));
  const gained = Math.floor(elapsed / HEART_REGEN_MS);
  if (gained > 0) {
    h.count = Math.min(h.max, h.count + gained);
    h.lastRegenAt = h.count >= h.max ? now : h.lastRegenAt + gained * HEART_REGEN_MS;
    saveSocial();
  }
  const nextInMs = h.count >= h.max ? 0 : Math.max(0, HEART_REGEN_MS - (now - h.lastRegenAt));
  return { ...h, nextInMs };
}
export function spendHeart(now = Date.now()) {
  regenHearts(now);
  if (state.hearts.count <= 0) return false;
  if (state.hearts.count >= state.hearts.max) state.hearts.lastRegenAt = now;
  state.hearts.count = Math.max(0, state.hearts.count - 1);
  saveSocial();
  return true;
}
export function addHearts(n = 1, now = Date.now()) {
  regenHearts(now);
  state.hearts.count = Math.min(9, state.hearts.count + Math.max(0, n | 0));
  if (state.hearts.count >= state.hearts.max) state.hearts.lastRegenAt = now;
  saveSocial();
  return state.hearts.count;
}
export function freeMascotRecharge(now = Date.now()) {
  state.hearts.count = Math.max(state.hearts.count, HEART_MAX);
  state.hearts.lastRegenAt = now;
  saveSocial();
  return state.hearts.count;
}

/* ---------- 好友與排行 ---------- */
function allFriends() {
  const realIds = new Set(state.realFriends.map((f) => f.id));
  const npcs = LEAGUE_PALS.filter((p) => !realIds.has(p.id)).map((p) => ({
    ...p,
    weeklyScore: p.weeklyBase + (hashStr(p.id + state.weekId) % 900),
    isReal: false,
  }));
  return [...state.realFriends.map((f) => ({ ...f, isReal: true })), ...npcs];
}
export function getFriendsList() {
  return allFriends().map((f) => ({
    ...f,
    sentHeartToday: !!state.sentToday.hearts[f.id],
    sentBoosterToday: !!state.sentToday.boosters[f.id],
  }));
}

export function getLeagueTier(weeklyPts) {
  if (weeklyPts >= 12000) return { name: '傳奇', icon: '👑', color: '#ffd34d' };
  if (weeklyPts >= 8000)  return { name: '鑽石', icon: '💎', color: '#7fe2ff' };
  if (weeklyPts >= 4500)  return { name: '金牌', icon: '🥇', color: '#ffcf5c' };
  if (weeklyPts >= 2000)  return { name: '銀牌', icon: '🥈', color: '#e2ecff' };
  return { name: '銅牌', icon: '🥉', color: '#e8a87c' };
}

function meEntry(save) {
  return {
    id: state.profile.id,
    name: state.profile.name,
    avatar: state.profile.avatar,
    unlocked: save.unlocked || 1,
    stars: totalStarsOf(save),
    totalScore: totalScoreOf(save),
    weeklyScore: state.stats.weeklyPts || 0,
    isMe: true,
    isReal: true,
  };
}

export function getWeeklyLeaderboard(save) {
  const list = [...allFriends(), meEntry(save)].sort((a, b) => b.weeklyScore - a.weeklyScore || b.stars - a.stars);
  return list.map((e, i) => ({ ...e, rank: i + 1, tier: getLeagueTier(e.weeklyScore) }));
}

export function getOverallLeaderboard(save, friendsOnly = false) {
  const base = friendsOnly ? state.realFriends.map((f) => ({ ...f, isReal: true })) : allFriends();
  const scoreKey = (e) => e.stars * 10000 + e.unlocked * 500 + Math.floor((e.totalScore || 0) / 100);
  const list = [...base, meEntry(save)].sort((a, b) => scoreKey(b) - scoreKey(a));
  return list.map((e, i) => ({ ...e, rank: i + 1, tier: getLeagueTier(e.weeklyScore || 0) }));
}

export function friendLevelScore(friend, lv) {
  const h = hashStr(`${friend.id}_lv_${lv}`);
  const base = 16000 + lv * 240;
  return Math.round((base + (h % 26000)) / 100) * 100;
}

export function getLevelRanking(lv, save) {
  const pool = allFriends().filter((f) => f.unlocked >= Math.max(1, lv - 2));
  const candidates = pool.length >= 3 ? pool : allFriends().slice(0, 5);
  const rows = candidates.map((f) => ({
    id: f.id, name: f.name, avatar: f.avatar, score: friendLevelScore(f, lv), isMe: false, isReal: !!f.isReal,
  }));
  const myBest = (save && save.best && save.best[lv - 1]) ? save.best[lv - 1] : 0;
  if (myBest > 0) {
    rows.push({ id: state.profile.id, name: state.profile.name, avatar: state.profile.avatar, score: myBest, isMe: true, isReal: true });
  }
  rows.sort((a, b) => b.score - a.score);
  return rows.map((r, idx) => ({ ...r, rank: idx + 1 }));
}

export function getBeatFriendCallout(lv, oldBest, newScore) {
  if (!newScore || newScore <= oldBest) return null;
  const rows = allFriends().filter((f) => f.unlocked >= Math.max(1, lv - 2)).map((f) => ({
    name: f.name, avatar: f.avatar, score: friendLevelScore(f, lv),
  }));
  const beaten = rows.filter((r) => r.score > oldBest && r.score <= newScore).sort((a, b) => b.score - a.score);
  return beaten.length ? beaten[0] : null;
}

export function getMapFriendPins(save) {
  const pins = {};
  const list = allFriends();
  for (const f of list) {
    const lv = Math.max(1, Math.min(200, f.unlocked || 1));
    if (!pins[lv]) pins[lv] = [];
    pins[lv].push({ id: f.id, name: f.name, avatar: f.avatar, isReal: !!f.isReal });
  }
  return pins;
}

/* ---------- 送禮與收件匣 ---------- */
export function sendGiftToFriend(friendId, kind = 'heart', now = Date.now()) {
  ensureDailyReset(now);
  const friend = allFriends().find((f) => f.id === friendId);
  if (!friend) return { ok: false, reason: 'not_found' };
  const bucket = kind === 'booster' ? state.sentToday.boosters : state.sentToday.hearts;
  if (bucket[friendId]) return { ok: false, reason: 'already_sent' };
  bucket[friendId] = true;
  state.stats.giftsSent++;
  state.stats.weeklyPts += 30;
  let replied = false;
  if ((hashStr(friendId + todayKey(now) + kind + state.stats.giftsSent) % 2) === 0 && state.inbox.length < 25) {
    replied = true;
    const retType = kind === 'booster' ? BOOSTER_TYPES[hashStr(friendId + now) % BOOSTER_TYPES.length] : 'heart';
    state.inbox.push({
      id: `reply_${now}_${friendId}_${state.stats.giftsSent}`,
      from: friend.name,
      avatar: friend.avatar,
      type: retType,
      amount: 1,
      msg: `謝謝你的禮物！回送你一份 ${BOOSTER_LABELS[retType].name}！`,
      createdAt: now,
    });
  }
  saveSocial();
  return { ok: true, friendName: friend.name, weeklyPts: 30, replied };
}

function grantReward(type, amount, save, now = Date.now()) {
  if (type === 'heart') {
    addHearts(amount, now);
    return;
  }
  if (save && save.boosters && BOOSTER_TYPES.includes(type)) {
    save.boosters[type] = Math.min(99, (save.boosters[type] || 0) + amount);
  }
}

export function claimInboxItem(itemId, save, now = Date.now()) {
  const idx = state.inbox.findIndex((m) => m.id === itemId);
  if (idx < 0) return { ok: false };
  const item = state.inbox.splice(idx, 1)[0];
  grantReward(item.type, item.amount || 1, save, now);
  state.stats.giftsClaimed++;
  saveSocial();
  return { ok: true, item };
}

export function claimAllInbox(save, now = Date.now()) {
  if (!state.inbox.length) return { ok: false, count: 0 };
  const items = state.inbox.splice(0, state.inbox.length);
  for (const item of items) {
    grantReward(item.type, item.amount || 1, save, now);
    state.stats.giftsClaimed++;
  }
  saveSocial();
  return { ok: true, count: items.length };
}

/* ---------- 真實可分享禮物連結（UTF-8 base64url） ---------- */
function toBase64Url(str) {
  let b64 = '';
  if (typeof Buffer !== 'undefined') {
    b64 = Buffer.from(str, 'utf8').toString('base64');
  } else {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    b64 = btoa(bin);
  }
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(b64u) {
  const pad = b64u.length % 4 ? '='.repeat(4 - (b64u.length % 4)) : '';
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + pad;
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(b64, 'base64').toString('utf8');
  }
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeGiftPayload({ giftType = 'heart', save, now = Date.now() } = {}) {
  const safeType = (giftType === 'heart' || BOOSTER_TYPES.includes(giftType)) ? giftType : 'heart';
  const payload = {
    v: 1,
    sid: state.profile.id,
    n: state.profile.name,
    a: state.profile.avatar,
    lv: save ? (save.unlocked || 1) : 1,
    st: totalStarsOf(save),
    sc: totalScoreOf(save),
    g: safeType,
    ts: Math.floor(now / 1000),
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeGiftPayload(token) {
  if (!token || typeof token !== 'string' || token.length > 500) return null;
  try {
    const p = JSON.parse(fromBase64Url(token));
    if (!p || p.v !== 1 || !p.n || !p.sid) return null;
    const g = (p.g === 'heart' || BOOSTER_TYPES.includes(p.g)) ? p.g : 'heart';
    return {
      sid: String(p.sid).slice(0, 16),
      name: String(p.n).slice(0, 12),
      avatar: Number.isInteger(p.a) ? Math.max(0, Math.min(5, p.a)) : 0,
      unlocked: Math.max(1, Math.min(200, p.lv | 0 || 1)),
      stars: Math.max(0, Math.min(600, p.st | 0 || 0)),
      totalScore: Math.max(0, p.sc | 0 || 0),
      giftType: g,
      ts: p.ts | 0,
    };
  } catch {
    return null;
  }
}

export function claimGiftToken(token, save, now = Date.now()) {
  const decoded = decodeGiftPayload(token);
  if (!decoded) return { ok: false, reason: 'invalid' };
  const key = String(hashStr(token));
  if (state.claimedTokens[key]) return { ok: false, reason: 'already_claimed', sender: decoded.name };
  if (decoded.sid === state.profile.id) return { ok: false, reason: 'self' };

  state.claimedTokens[key] = now;
  const existing = state.realFriends.find((f) => f.id === decoded.sid);
  if (existing) {
    existing.name = decoded.name;
    existing.avatar = decoded.avatar;
    existing.unlocked = Math.max(existing.unlocked || 1, decoded.unlocked);
    existing.stars = Math.max(existing.stars || 0, decoded.stars);
    existing.totalScore = Math.max(existing.totalScore || 0, decoded.totalScore);
  } else {
    state.realFriends.unshift({
      id: decoded.sid,
      name: decoded.name,
      avatar: decoded.avatar,
      unlocked: decoded.unlocked,
      stars: decoded.stars,
      totalScore: decoded.totalScore,
      weeklyScore: Math.max(500, decoded.stars * 45 + decoded.unlocked * 25),
      isReal: true,
    });
    state.stats.friendsAdded++;
  }
  grantReward(decoded.giftType, 1, save, now);
  state.stats.giftsClaimed++;
  state.stats.weeklyPts += 50;
  saveSocial();
  const meta = BOOSTER_LABELS[decoded.giftType];
  return { ok: true, sender: decoded.name, giftType: decoded.giftType, rewardText: `${meta.icon} ${meta.name} +1` };
}

/* ---------- 成就系統 ---------- */
export function getAchievementStates(save) {
  return ACHIEVEMENTS.map((a) => {
    const cur = Math.min(a.target, Math.max(0, a.progress(save, state) | 0));
    const unlocked = cur >= a.target;
    const claimed = !!state.claimedAchievements[a.id];
    return { ...a, cur, unlocked, claimed };
  });
}

export function claimAchievement(achId, save, now = Date.now()) {
  const ach = ACHIEVEMENTS.find((a) => a.id === achId);
  if (!ach) return { ok: false };
  if (state.claimedAchievements[achId]) return { ok: false, reason: 'claimed' };
  const cur = ach.progress(save, state) | 0;
  if (cur < ach.target) return { ok: false, reason: 'locked' };
  state.claimedAchievements[achId] = now;
  grantReward(ach.reward.type, ach.reward.amount, save, now);
  state.stats.weeklyPts += 80;
  saveSocial();
  return { ok: true, reward: ach.reward, title: ach.title };
}

export function recordGameEvent(evt = {}, save = null) {
  const before = save ? new Set(getAchievementStates(save).filter((a) => a.unlocked).map((a) => a.id)) : new Set();
  if (evt.clears) state.stats.totalClears += evt.clears;
  if (evt.specials) state.stats.totalSpecials += evt.specials;
  if (evt.bombs) state.stats.totalBombs += evt.bombs;
  if (evt.cascade && evt.cascade > state.stats.maxCascade) state.stats.maxCascade = evt.cascade;
  if (evt.palSmash) state.stats.palSmashes++;
  if (evt.win) {
    state.stats.totalWins++;
    if (evt.boss) state.stats.bossWins++;
    if (evt.winStreak && evt.winStreak > state.stats.maxWinStreak) state.stats.maxWinStreak = evt.winStreak;
    state.stats.weeklyPts += evt.score ? Math.max(120, Math.round(evt.score / 250)) : 120;
    if (evt.stars) state.stats.weeklyPts += evt.stars * 40;
  }
  saveSocial();
  if (!save) return [];
  const newlyUnlocked = getAchievementStates(save).filter((a) => a.unlocked && !before.has(a.id));
  return newlyUnlocked;
}

export function getBadges(save) {
  const unclaimed = getAchievementStates(save).filter((a) => a.unlocked && !a.claimed).length;
  return { inbox: state.inbox.length, achievements: unclaimed };
}
