/* ============================================================
   《果凍萌寵 Jelly Pals》200 關純限步戰略關卡設計與 20 大主題場景
   棋盤固定 9×9（81 格）。
   格字碼：'.' 一般  'x' 空洞  'j'/'J' 果凍 1/2 層
           '1'~'5' 糖霜層  'L' 甘草糖鎖  'M' 糖鎖+果凍  'C' 巧克力
   ============================================================ */
import { W, H, N, mulberry32 } from './engine.js';
import { TUNED_LEVELS } from './levels_tuned.js';

export const TOTAL_LEVELS = 200;

export const CHAPTERS = [
  { id: 1,  name: '草莓兔軟糖草園', icon: '🐰', range: [1, 20],   map: ['#ffc6e5', '#d99ef5', '#a06be0', '#693fa8'] },
  { id: 2,  name: '橘貓鮮奶油茶屋', icon: '🐱', range: [21, 40],  map: ['#ffe0b2', '#ffb076', '#e87846', '#9e3e26'] },
  { id: 3,  name: '檸檬小雞柑橘谷', icon: '🐥', range: [41, 60],  map: ['#fff3a8', '#ffd55a', '#f29c38', '#a35614'] },
  { id: 4,  name: '青蛙抹茶果凍池', icon: '🐸', range: [61, 80],  map: ['#c5f5c2', '#7ee088', '#38a86b', '#1b6647'] },
  { id: 5,  name: '藍鯨蘇打氣泡海', icon: '🐳', range: [81, 100], map: ['#b8f0ff', '#6cd0ff', '#318ce7', '#1c4f9c'] },
  { id: 6,  name: '葡萄小熊紫晶林', icon: '🐻', range: [101, 120],map: ['#ecc8ff', '#be82f2', '#8246c9', '#4a2185'] },
  { id: 7,  name: '黑糖巧克力工坊', icon: '🍫', range: [121, 140],map: ['#f2cfb6', '#c98a63', '#8a4f2d', '#4d2612'] },
  { id: 8,  name: '星夜棉花糖雲橋', icon: '🌙', range: [141, 160],map: ['#d0d8ff', '#8fa3ff', '#535ed6', '#292978'] },
  { id: 9,  name: '彩虹瀑布糖果城', icon: '🌈', range: [161, 180],map: ['#ffd1ea', '#a8dcff', '#9c8cff', '#543ca8'] },
  { id: 10, name: '皇家萌寵星空殿', icon: '👑', range: [181, 200],map: ['#ffe69a', '#ff8fd0', '#9b4ee6', '#33146b'] },
];

const STAGE_THEMES = [
  { name: '粉紅果凍山丘', icon: '🍓', bgTop: '#4c185e', bgMid: '#311044', bgBot: '#180726', a1: '#ff8ec6', a2: '#ffd34d', motif: 'hills' },
  { name: '蜜糖蝴蝶花園', icon: '🦋', bgTop: '#561b50', bgMid: '#37123b', bgBot: '#1b0822', a1: '#ff9ebb', a2: '#ffe47a', motif: 'meadow' },
  { name: '橘子焦糖露台', icon: '🍊', bgTop: '#592818', bgMid: '#3b1812', bgBot: '#1c0908', a1: '#ffad5c', a2: '#ffe27a', motif: 'bubbles' },
  { name: '鮮奶油雙塔橋', icon: '🧁', bgTop: '#4f2042', bgMid: '#32132e', bgBot: '#18071a', a1: '#ffa8d5', a2: '#8fe7ff', motif: 'towers' },
  { name: '陽光檸檬玻璃屋', icon: '🍋', bgTop: '#473610', bgMid: '#2e220a', bgBot: '#160f04', a1: '#ffe15a', a2: '#95f5a6', motif: 'sunbeam' },
  { name: '金平糖許願井', icon: '✨', bgTop: '#4a265c', bgMid: '#2c153d', bgBot: '#150821', a1: '#ffd966', a2: '#ff8ed4', motif: 'stars' },
  { name: '青蛙荷葉糖霜塘', icon: '🪷', bgTop: '#144438', bgMid: '#0d2c26', bgBot: '#061614', a1: '#7be895', a2: '#ffe373', motif: 'pond' },
  { name: '翡翠蘇打竹林', icon: '🎍', bgTop: '#123e4a', bgMid: '#0b2833', bgBot: '#05131a', a1: '#72f2c8', a2: '#ffde6a', motif: 'bubbles' },
  { name: '深海藍鯨珍珠宮', icon: '🐚', bgTop: '#123266', bgMid: '#0c2046', bgBot: '#050e24', a1: '#6edcff', a2: '#ffc87a', motif: 'waves' },
  { name: '薄荷冰霜極光海', icon: '🧊', bgTop: '#153a5e', bgMid: '#0d2440', bgBot: '#061121', a1: '#8ef5ff', a2: '#c59bff', motif: 'aurora' },
  { name: '薰衣草小熊森', icon: '🪻', bgTop: '#3a1b6e', bgMid: '#241049', bgBot: '#110626', a1: '#cf9eff', a2: '#ffd470', motif: 'meadow' },
  { name: '紫晶星空圖書館', icon: '🔮', bgTop: '#321464', bgMid: '#1f0b42', bgBot: '#0f0424', a1: '#b985ff', a2: '#75e8ff', motif: 'stars' },
  { name: '熔岩可可烘焙坊', icon: '🍪', bgTop: '#4a2117', bgMid: '#2f140e', bgBot: '#170906', a1: '#ff9e66', a2: '#ffe27a', motif: 'towers' },
  { name: '黑糖珍珠糖霜塔', icon: '🧋', bgTop: '#3f241c', bgMid: '#271510', bgBot: '#120806', a1: '#ffba73', a2: '#ff8ab8', motif: 'bubbles' },
  { name: '新月棉花糖雲海', icon: '🌙', bgTop: '#242368', bgMid: '#161645', bgBot: '#090924', a1: '#9bb4ff', a2: '#ffe48f', motif: 'aurora' },
  { name: '流星軟糖天台', icon: '🌠', bgTop: '#2a1d5e', bgMid: '#1a113f', bgBot: '#0b0621', a1: '#ff94dc', a2: '#80e5ff', motif: 'stars' },
  { name: '七彩糖漿大瀑布', icon: '🌈', bgTop: '#49195e', bgMid: '#2b1042', bgBot: '#130624', a1: '#ff82b8', a2: '#7ce8ff', motif: 'waves' },
  { name: '甜蜜旋轉木馬', icon: '🎠', bgTop: '#561c4e', bgMid: '#371135', bgBot: '#1a061b', a1: '#ff96c8', a2: '#ffe375', motif: 'towers' },
  { name: '皇冠果凍大廳', icon: '👑', bgTop: '#451664', bgMid: '#2a0c42', bgBot: '#140424', a1: '#ffd34d', a2: '#ff7ec4', motif: 'sunbeam' },
  { name: '萌寵宇宙糖果殿', icon: '🏆', bgTop: '#38126b', bgMid: '#220947', bgBot: '#0f0324', a1: '#ffe678', a2: '#78f0ff', motif: 'aurora' },
];

export function getChapter(lv) {
  const id = Math.max(1, Math.min(TOTAL_LEVELS, lv | 0));
  return CHAPTERS[Math.floor((id - 1) / 20)] || CHAPTERS[0];
}
export function getStageTheme(lv) {
  const id = Math.max(1, Math.min(TOTAL_LEVELS, lv | 0));
  const idx = Math.floor((id - 1) / 10);
  return { idx, range: [idx * 10 + 1, idx * 10 + 10], ...STAGE_THEMES[idx % STAGE_THEMES.length] };
}

/* ---------- 12 種 9×9 棋盤外廓遮罩（true = 可通行格子） ---------- */
export function shapeGrid(name) {
  const g = new Array(N).fill(true);
  const off = (r, c) => { if (r >= 0 && r < H && c >= 0 && c < W) g[r * W + c] = false; };
  if (name === 'corners') {
    [[0,0],[0,1],[1,0],[0,8],[0,7],[1,8],[8,0],[8,1],[7,0],[8,8],[8,7],[7,8]].forEach(([r, c]) => off(r, c));
  } else if (name === 'diamond') {
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (Math.abs(r - 4) + Math.abs(c - 4) > 5) off(r, c);
  } else if (name === 'cross') {
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) { off(r, c); off(r, 8 - c); off(8 - r, c); off(8 - r, 8 - c); }
  } else if (name === 'u_cut') {
    for (let r = 0; r <= 3; r++) off(r, 4);
  } else if (name === 'bridge') {
    [1, 2, 6, 7].forEach((r) => { off(r, 0); off(r, 8); });
    off(4, 2); off(4, 6);
  } else if (name === 'frame') {
    off(4, 4); off(3, 3); off(3, 5); off(5, 3); off(5, 5);
  } else if (name === 'heart') {
    [[0,0],[0,1],[0,4],[0,7],[0,8],[1,0],[1,8],[6,0],[6,8],[7,0],[7,1],[7,7],[7,8],[8,0],[8,1],[8,2],[8,6],[8,7],[8,8]].forEach(([r, c]) => off(r, c));
  } else if (name === 'twin') {
    [0, 1, 2, 6, 7, 8].forEach((r) => off(r, 4));
  } else if (name === 'hourglass') {
    [[3,0],[4,0],[5,0],[3,8],[4,8],[5,8],[4,1],[4,7]].forEach(([r, c]) => off(r, c));
  } else if (name === 'octagon') {
    [[0,0],[0,1],[1,0],[0,7],[0,8],[1,8],[7,0],[8,0],[8,1],[8,7],[8,8],[7,8],[4,4]].forEach(([r, c]) => off(r, c));
  } else if (name === 'crown') {
    [[0,1],[0,3],[0,5],[0,7],[1,1],[1,7],[8,0],[8,8]].forEach(([r, c]) => off(r, c));
  }
  return g;
}

const SHAPE_NAMES = ['full', 'corners', 'diamond', 'cross', 'u_cut', 'bridge', 'frame', 'heart', 'twin', 'hourglass', 'octagon', 'crown'];

const MILESTONE_TIPS = {
  1:  '滑動相鄰萌寵，排出 4 連就能做出條紋！',
  3:  '在果凍上消除，把紫色果凍清光！',
  11: '鮮奶油糖霜登場：在糖霜旁消除即可一層層剝落，小心它會擋住糖果喔！',
  21: '掉落櫻桃關：把櫻桃送到棋盤最底端的綠色箭頭出口！',
  25: '新解鎖！湊出 2×2 四格方塊可生成「果凍魚」，自動飛擊關鍵目標！',
  31: '甘草糖鎖解鎖：被鎖住的萌寵不能移動，配對消除就能敲開鐵鎖！',
  45: '黑巧克力登場：如果這一步沒清到巧克力，它就會偷偷長出一格！',
  61: '雙目標關卡開始！同時兼顧兩個過關條件，善用雙特殊糖合體！',
  81: '高階戰略關卡！巧用彩球＋條紋或雙包裝合體，輕鬆清場翻盤！',
};

function placeCluster(arr, openCells, rng, count, symFn) {
  const pool = [...openCells];
  for (let k = pool.length - 1; k > 0; k--) { const j = (rng() * (k + 1)) | 0; const t = pool[k]; pool[k] = pool[j]; pool[j] = t; }
  let placed = 0;
  for (const i of pool) {
    if (placed >= count) break;
    placed += symFn(arr, i);
  }
}

export function buildBaseLevel(id) {
  const lv = Math.max(1, Math.min(TOTAL_LEVELS, id | 0));
  const rng = mulberry32((lv * 9176 + 1337) >>> 0);
  const ch = getChapter(lv);
  const boss = lv % 20 === 0;
  const hard = !boss && (lv % 10 === 5 || lv % 10 === 0);

  const shape = lv <= 8 ? 'full' : SHAPE_NAMES[(lv + Math.floor(lv / 7)) % (lv < 40 ? 5 : SHAPE_NAMES.length)];
  const mask = shapeGrid(shape);
  const openCells = [];
  for (let i = 0; i < N; i++) if (mask[i]) openCells.push(i);

  // 第 10 關解鎖 2×2 果凍魚（避開新手期暴走，兼顧策略爽感）；全關卡預設 6 色抑制無腦自走連鎖
  const fish = lv >= 10;
  const colors = 6;
  const layout = mask.map((m) => (m ? '.' : 'x'));
  const goals = [];
  let moves = 22;

  const hasDual = lv >= 61 && (lv % 3 === 0 || boss);
  const cap = (min, max) => Math.min(max, Math.round(min + (lv / TOTAL_LEVELS) * (max - min)));

  if (lv === 1) {
    goals.push({ t: 'score', n: 5000 });
    moves = 18;
  } else if (lv === 2) {
    goals.push({ t: 'color', c: 0, n: 34 });
    moves = 20;
  } else if (lv <= 10) {
    if (lv % 2 === 1) {
      const cnt = Math.min(24, 12 + lv);
      placeCluster(layout, openCells.filter((i) => Math.floor(i / W) >= 2), rng, cnt, (arr, i) => {
        if (arr[i] !== '.') return 0;
        arr[i] = (lv >= 7 && rng() < 0.35) ? 'J' : 'j';
        return 1;
      });
      goals.push({ t: 'jelly' });
      moves = 22;
    } else {
      const c = (lv / 2) % colors;
      goals.push({ t: 'color', c, n: 32 + lv * 2 });
      moves = 21;
    }
  } else if (lv <= 20) {
    const mod = lv % 6;
    if (mod === 1 || mod === 4) {
      const fCnt = 10 + Math.floor((lv - 10) * 0.7);
      placeCluster(layout, openCells.filter((i) => Math.floor(i / W) >= 2 && Math.floor(i / W) <= 6), rng, fCnt, (arr, i) => {
        if (arr[i] !== '.') return 0;
        arr[i] = (lv >= 15 && rng() < 0.4) ? '2' : '1';
        return 1;
      });
      goals.push({ t: 'frost' });
      moves = 24;
    } else {
      const jCnt = 16 + Math.floor((lv - 10) * 0.9);
      placeCluster(layout, openCells.filter((i) => Math.floor(i / W) >= 2), rng, jCnt, (arr, i) => {
        if (arr[i] !== '.') return 0;
        arr[i] = rng() < 0.45 ? 'J' : 'j';
        return 1;
      });
      goals.push({ t: 'jelly' });
      moves = 24;
    }
  } else {
    const mod = lv % 6;
    const pickMode = (lv === 21) ? 'ingr'
      : (lv === 31) ? 'lock'
      : (lv === 45) ? 'choco'
      : (mod === 0) ? 'jelly'
      : (mod === 1) ? 'frost'
      : (mod === 2) ? 'ingr'
      : (mod === 3) ? (lv >= 31 ? 'lock' : 'jelly')
      : (mod === 4) ? (lv >= 45 ? 'choco' : 'frost')
      : 'color';

    if (pickMode === 'jelly') {
      const jCnt = hasDual ? cap(12, 20) : cap(16, 26);
      placeCluster(layout, openCells.filter((i) => Math.floor(i / W) >= 1), rng, jCnt, (arr, i) => {
        if (arr[i] !== '.') return 0;
        arr[i] = (lv >= 35 && rng() < (hasDual ? 0.35 : 0.50)) ? 'J' : 'j';
        return 1;
      });
      const sideFrost = hasDual ? cap(4, 8) : cap(3, 6);
      placeCluster(layout, openCells.filter((i) => Math.floor(i / W) >= 3 && Math.floor(i / W) <= 5), rng, sideFrost, (arr, i) => {
        if (arr[i] !== '.') return 0;
        arr[i] = (lv >= 120 && rng() < 0.35) ? '2' : '1';
        return 1;
      });
      goals.push({ t: 'jelly' });
      if (hasDual) goals.push({ t: 'frost' });
      moves = cap(24, 30);
    } else if (pickMode === 'frost') {
      const fCnt = hasDual ? cap(10, 18) : cap(12, 22);
      const maxL = lv >= 140 ? 3 : 2;
      placeCluster(layout, openCells.filter((i) => Math.floor(i / W) >= 2 && Math.floor(i / W) <= 7), rng, fCnt, (arr, i) => {
        if (arr[i] !== '.') return 0;
        arr[i] = String(1 + Math.floor(rng() * maxL));
        return 1;
      });
      goals.push({ t: 'frost' });
      if (hasDual) goals.push({ t: 'color', c: (lv * 3) % colors, n: cap(24, 38) });
      moves = cap(24, 29);
    } else if (pickMode === 'ingr') {
      const iCnt = Math.min(4, 3 + Math.floor(lv / 110));
      const obsCnt = cap(4, 8);
      placeCluster(layout, openCells.filter((i) => {
        const r = Math.floor(i / W), c = i % W;
        return r >= 3 && r <= 6 && (c % 2 === 1);
      }), rng, obsCnt, (arr, i) => {
        if (arr[i] !== '.') return 0;
        arr[i] = lv >= 120 ? '2' : '1';
        return 1;
      });
      goals.push({ t: 'ingr', n: iCnt });
      if (hasDual) goals.push({ t: 'color', c: (lv + 1) % colors, n: cap(24, 36) });
      moves = 23 + iCnt * 2;
    } else if (pickMode === 'lock') {
      const lCnt = hasDual ? cap(8, 15) : cap(10, 20);
      placeCluster(layout, openCells.filter((i) => Math.floor(i / W) >= 2), rng, lCnt, (arr, i) => {
        if (arr[i] !== '.') return 0;
        arr[i] = (lv >= 70 && rng() < 0.35) ? 'M' : 'L';
        return 1;
      });
      goals.push({ t: 'lock' });
      if (hasDual && layout.includes('M')) goals.push({ t: 'jelly' });
      else if (hasDual) goals.push({ t: 'color', c: (lv + 2) % colors, n: cap(24, 38) });
      moves = cap(23, 29);
    } else if (pickMode === 'choco') {
      const cCnt = hasDual ? cap(6, 10) : cap(7, 12);
      placeCluster(layout, openCells.filter((i) => {
        const r = Math.floor(i / W), c = i % W;
        return r >= 3 && r <= 6 && c >= 2 && c <= 6;
      }), rng, cCnt, (arr, i) => {
        if (arr[i] !== '.') return 0;
        arr[i] = 'C';
        return 1;
      });
      goals.push({ t: 'choco' });
      if (hasDual) goals.push({ t: 'color', c: (lv + 4) % colors, n: cap(24, 38) });
      moves = cap(23, 28);
    } else {
      const c1 = lv % colors;
      const n1 = hasDual ? cap(30, 48) : cap(38, 62);
      goals.push({ t: 'color', c: c1, n: n1 });
      if (hasDual) {
        const c2 = (c1 + 2) % colors;
        goals.push({ t: 'color', c: c2, n: cap(26, 44) });
      }
      moves = cap(22, 27);
    }
  }

  const cntCh = (set) => layout.reduce((acc, ch2) => acc + (set.has(ch2) ? 1 : 0), 0);
  if (goals.some((g) => g.t === 'jelly') && cntCh(new Set(['j', 'J', 'M'])) === 0) {
    placeCluster(layout, openCells.slice(18), rng, 8, (arr, i) => (arr[i] === '.' ? (arr[i] = 'j', 1) : 0));
  }
  if (goals.some((g) => g.t === 'frost') && cntCh(new Set(['1', '2', '3', '4', '5'])) === 0) {
    placeCluster(layout, openCells.slice(18, 63), rng, 8, (arr, i) => (arr[i] === '.' ? (arr[i] = '1', 1) : 0));
  }
  if (goals.some((g) => g.t === 'lock') && cntCh(new Set(['L', 'M'])) === 0) {
    placeCluster(layout, openCells.slice(18), rng, 8, (arr, i) => (arr[i] === '.' ? (arr[i] = 'L', 1) : 0));
  }
  if (goals.some((g) => g.t === 'choco') && cntCh(new Set(['C'])) === 0) {
    placeCluster(layout, openCells.slice(20, 60), rng, 5, (arr, i) => (arr[i] === '.' ? (arr[i] = 'C', 1) : 0));
  }

  const baseStar1 = goals[0].t === 'score' ? goals[0].n
    : Math.max(2500, Math.round(moves * 220 + (cntCh(new Set(['j', 'J', 'M'])) * 650) + (goals.some((g) => g.t === 'ingr') ? goals.find((g) => g.t === 'ingr').n * 7000 : 0)));
  const stars = [baseStar1, Math.round(baseStar1 * 1.45), Math.round(baseStar1 * 2.05)];

  return {
    id: lv,
    chapter: ch.id,
    chapterName: ch.name,
    name: `${ch.name} #${lv}`,
    moves,
    colors,
    fish,
    ingrMax: lv >= 80 ? 3 : 2,
    shape,
    layout: layout.join(''),
    goals,
    stars,
    hard,
    boss,
    tip: MILESTONE_TIPS[lv] || (boss ? `👑 第 ${lv} 關章節魔王挑戰！` : hard ? `⚡ 高難度關卡！善用特殊萌寵合體！` : null),
  };
}

/** 讓 1★ 對齊「過關當下」的典型分數，2★/3★ 留給剩餘步數與甜蜜狂歡。 */
export function rebalanceStars(cfg) {
  const raw = Array.isArray(cfg.stars) ? cfg.stars : [1000, 2000, 3000];
  const goal = (cfg.goals && cfg.goals[0]) || { t: 'score', n: raw[0] };
  let one;
  if (goal.t === 'score') one = Math.max(1000, goal.n | 0);
  else one = Math.max(8000, Math.round((raw[0] || 10000) * 0.50));
  const two = Math.round(one * 1.82);
  const three = Math.round(one * 2.78);
  return [one, Math.max(two, one + 500), Math.max(three, two + 500)];
}

export function getLevel(id) {
  const base = buildBaseLevel(id);
  const tuned = TUNED_LEVELS[base.id];
  const merged = !tuned ? { ...base } : {
    ...base,
    layout: tuned.layout ?? base.layout,
    colors: tuned.colors ?? base.colors,
    moves: tuned.moves ?? base.moves,
    goals: tuned.goals ? tuned.goals.map((g) => ({ ...g })) : base.goals,
    stars: tuned.stars ? [...tuned.stars] : base.stars,
  };
  merged.stars = rebalanceStars(merged);
  // 萌寵重擊改為慢充後，魔王／高難關不再被連續重擊削平，略收步數維持張力。
  if (merged.id === 20) merged.moves = Math.min(merged.moves, 28);
  if (merged.id === 25) merged.moves = Math.min(merged.moves, 16);
  return merged;
}
