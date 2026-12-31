/* ============================================================
   《果凍萌寵 Jelly Pals》特效與粒子演出層
   對標 30 支 Candy Crush 實機影片拆解：
   - 雙層白熾雷射光束 + 移動星芒
   - 雙同心果凍衝擊波（支援 5×5 巨爆）
   - 鋸齒彩光閃電與目標著彈環
   - 弧線星塵果凍魚飛跡
   - 飛往 HUD 進度條的目標能量珠
   - 微斜高對比連擊橫幅 & 過關彩帶
   ============================================================ */
import { colOf, rowOf } from './engine.js';

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t, s = 2.2) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);

export function drawSparkle(g, x, y, r, alpha, col = '#fff') {
  if (alpha <= 0.02 || r <= 0.5) return;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = col;
  g.translate(x, y);
  g.beginPath();
  g.moveTo(0, -r);
  g.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
  g.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
  g.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
  g.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
  g.fill();
  g.restore();
}

export function createVFX(palette) {
  const particles = [];
  const effects = [];
  const floaters = [];
  const flyers = [];
  const ripples = [];
  let flash = { alpha: 0, color: '#fff', t: 0, dur: 160 };
  let confetti = null;
  let banner = null;
  let toast = null;
  const shake = { amp: 0, dur: 0, t: 0 };

  const colOfPal = (c) => palette[Math.max(0, Math.min(palette.length - 1, c | 0))] || palette[0];

  function addShake(amp, dur = 240) {
    if (amp > shake.amp) { shake.amp = Math.min(20, amp); shake.dur = dur; shake.t = 0; }
  }

  function spawnBurst(x, y, c, tile, count = 8) {
    const pCol = colOfPal(c);
    for (let k = 0; k < count; k++) {
      if (particles.length > 280) particles.shift();
      const a = Math.random() * TAU, sp = rand(110, 250);
      particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 820,
        life: rand(360, 620), t: 0, size: rand(tile * 0.06, tile * 0.13),
        rot: Math.random() * TAU, vr: rand(-6, 6),
        color: Math.random() < 0.5 ? pCol.base : pCol.light,
        shape: (Math.random() * 3) | 0,
      });
    }
  }

  function spawnIce(x, y, tile) {
    for (let k = 0; k < 7; k++) {
      if (particles.length > 280) particles.shift();
      const a = Math.random() * TAU, sp = rand(85, 200);
      particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 680,
        life: rand(320, 520), t: 0, size: rand(tile * 0.05, tile * 0.11),
        rot: Math.random() * TAU, vr: rand(-5, 5),
        color: Math.random() < 0.5 ? '#d8f4ff' : '#ffffff', shape: 1,
      });
    }
  }

  function spawnDebris(x, y, tile, kind) {
    const cols = kind === 'choco' ? ['#7a451c', '#a9682f', '#42220b'] : ['#7e60a8', '#b898e6', '#3d245c'];
    for (let k = 0; k < 8; k++) {
      if (particles.length > 280) particles.shift();
      const a = Math.random() * TAU, sp = rand(95, 220);
      particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 860,
        life: rand(360, 560), t: 0, size: rand(tile * 0.06, tile * 0.12),
        rot: Math.random() * TAU, vr: rand(-6, 6),
        color: cols[k % cols.length], shape: 1,
      });
    }
  }

  function pushFX(list) {
    for (const f of list) {
      if (f.t === 'beam') {
        effects.push({ kind: 'beam', dir: f.dir, r: rowOf(f.i), c: colOf(f.i), color: f.c, wide: !!f.wide, t: -(f.delay || 0), dur: 300 });
      } else if (f.t === 'ring') {
        effects.push({ kind: 'ring', r: rowOf(f.i), c: colOf(f.i), color: f.c, big: !!f.big, t: -(f.delay || 0), dur: f.big ? 420 : 340 });
        addShake(f.big ? 16 : 11, 320);
      } else if (f.t === 'bolts') {
        const jag = (f.to || []).map(() => [[rand(-0.2, 0.2), rand(-0.2, 0.2)], [rand(-0.2, 0.2), rand(-0.2, 0.2)], [rand(-0.2, 0.2), rand(-0.2, 0.2)]]);
        effects.push({ kind: 'bolts', r: rowOf(f.i), c: colOf(f.i), to: f.to || [], color: f.c, jag, t: 0, dur: 320 });
      } else if (f.t === 'fish') {
        effects.push({ kind: 'fish', r: rowOf(f.i), c: colOf(f.i), tr: rowOf(f.to), tc: colOf(f.to), color: f.c, t: 0, dur: 340 });
      } else if (f.t === 'nova') {
        effects.push({ kind: 'nova', r: rowOf(f.i), c: colOf(f.i), t: 0, dur: 480 });
        addShake(18, 420);
      }
    }
  }

  function pushPop(r, c, color, tile) {
    if (effects.length < 48) effects.push({ kind: 'pop', r, c, color, t: 0, dur: 280 });
  }

  function addFloater(x, y, txt, color, size, tile) {
    floaters.push({ x, y, vy: -0.95 * tile, txt, t: 0, dur: 700, color, size });
  }

  function spawnFlyer(sx, sy, ex, ey, color, tag = -1) {
    if (flyers.length >= 24) return;
    flyers.push({ sx, sy, ex, ey, cx: lerp(sx, ex, 0.5) + (sx < ex ? -26 : 26), cy: Math.min(sy, ey) - 34, t: 0, dur: 380, color, tag });
  }

  function showBanner(word, sub, color, depth = 3, dur = 1000, y = null) {
    banner = { word, sub, color, depth, t: 0, dur, y };
  }

  function showToast(txt, dur = 1200) { toast = { txt, t: 0, dur }; }

  function pushTapRipple(x, y, color = 'rgba(255,255,255,0.75)') {
    if (ripples.length > 12) ripples.shift();
    ripples.push({ x, y, color, t: 0, dur: 260 });
  }
  function flashBoard(alpha = 0.22, color = '#fff6d6') {
    if (alpha >= flash.alpha * (1 - flash.t / Math.max(1, flash.dur))) {
      flash = { alpha: Math.min(0.42, alpha), color, t: 0, dur: 160 };
    }
  }

  function startConfetti(W, H) {
    confetti = [];
    for (let i = 0; i < 48; i++) {
      confetti.push({
        x: rand(0, W), y: rand(-H * 0.25, 0), vx: rand(-45, 45), vy: rand(70, 210),
        w: rand(6, 12), h: rand(10, 16), rot: Math.random() * TAU, vr: rand(-5, 5),
        color: palette[i % palette.length].base, sway: Math.random() * TAU,
      });
    }
  }
  function clearConfetti() { confetti = null; }

  function update(dt, onFlyerArrive) {
    const s = dt / 1000;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.t += dt;
      p.vy += p.g * s; p.vx *= 0.92; p.x += p.vx * s; p.y += p.vy * s; p.rot += p.vr * s;
      if (p.t >= p.life) particles.splice(i, 1);
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      effects[i].t += dt;
      if (effects[i].t >= effects[i].dur) effects.splice(i, 1);
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      floaters[i].t += dt;
      if (floaters[i].t >= floaters[i].dur) floaters.splice(i, 1);
    }
    for (let i = flyers.length - 1; i >= 0; i--) {
      flyers[i].t += dt;
      if (flyers[i].t >= flyers[i].dur) { const tag = flyers[i].tag; flyers.splice(i, 1); if (onFlyerArrive) onFlyerArrive(tag); }
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].t += dt;
      if (ripples[i].t >= ripples[i].dur) ripples.splice(i, 1);
    }
    if (flash.alpha > 0) {
      flash.t += dt;
      if (flash.t >= flash.dur) flash.alpha = 0;
    }
    if (banner) { banner.t += dt; if (banner.t >= banner.dur) banner = null; }
    if (toast) { toast.t += dt; if (toast.t >= toast.dur) toast = null; }
    if (shake.amp > 0) { shake.t += dt; if (shake.t >= shake.dur) shake.amp = 0; }
    if (confetti) {
      for (const c of confetti) {
        c.vy += 460 * s; c.sway += dt * 0.004;
        c.x += (c.vx + Math.sin(c.sway) * 32) * s; c.y += c.vy * s; c.rot += c.vr * s;
      }
    }
  }

  function getShakeOffset() {
    if (shake.amp <= 0) return [0, 0];
    const d = 1 - shake.t / Math.max(1, shake.dur);
    return [(Math.random() * 2 - 1) * shake.amp * d, (Math.random() * 2 - 1) * shake.amp * d];
  }

  function drawBoardFX(g, bx, by, tile, boardPx, drawFishFn) {
    const cxCell = (c) => bx + (c + 0.5) * tile;
    const cyCell = (r) => by + (r + 0.5) * tile;
    for (const e of effects) {
      if (e.t < 0) continue;
      const p = clamp01(e.t / e.dur), alpha = 1 - p;
      if (e.kind === 'beam') {
        const col = colOfPal(e.color);
        const th = tile * ((e.wide ? 1.45 : 0.54) - p * 0.14);
        g.save(); g.globalAlpha = alpha;
        g.shadowColor = col.base; g.shadowBlur = tile * 0.55;
        if (e.dir === 'h') {
          const y = cyCell(e.r);
          const lg = g.createLinearGradient(0, y - th, 0, y + th);
          lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.25, col.light); lg.addColorStop(0.5, '#fff'); lg.addColorStop(0.75, col.light); lg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = lg; g.fillRect(bx, y - th, boardPx, th * 2);
          g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(bx, y - th * 0.18, boardPx, th * 0.36);
          for (let k = 0; k < 5; k++) drawSparkle(g, bx + ((p * 1.4 + k * 0.22) % 1) * boardPx, y + Math.sin(k * 2 + p * 6) * th * 0.4, tile * 0.16, alpha, '#fff');
        } else {
          const x = cxCell(e.c);
          const lg = g.createLinearGradient(x - th, 0, x + th, 0);
          lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.25, col.light); lg.addColorStop(0.5, '#fff'); lg.addColorStop(0.75, col.light); lg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = lg; g.fillRect(x - th, by, th * 2, boardPx);
          g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(x - th * 0.18, by, th * 0.36, boardPx);
          for (let k = 0; k < 5; k++) drawSparkle(g, x + Math.sin(k * 2 + p * 6) * th * 0.4, by + ((p * 1.4 + k * 0.22) % 1) * boardPx, tile * 0.16, alpha, '#fff');
        }
        g.restore();
      } else if (e.kind === 'ring') {
        const x = cxCell(e.c), y = cyCell(e.r), col = colOfPal(e.color);
        const rad = easeOutCubic(p) * tile * (e.big ? 3.5 : 2.5);
        g.save(); g.globalAlpha = alpha;
        if (p < 0.45) {
          const bg = g.createRadialGradient(x, y, 0, x, y, tile * (e.big ? 1.8 : 1.3));
          bg.addColorStop(0, '#fff'); bg.addColorStop(0.5, col.light); bg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = bg; g.beginPath(); g.arc(x, y, tile * (e.big ? 1.8 : 1.3), 0, TAU); g.fill();
        }
        g.shadowColor = col.base; g.shadowBlur = tile * 0.45;
        g.lineWidth = tile * 0.42 * (1 - p * 0.5); g.strokeStyle = col.light;
        g.beginPath(); g.arc(x, y, rad, 0, TAU); g.stroke();
        g.shadowBlur = 0; g.lineWidth = tile * 0.14 * (1 - p * 0.5); g.strokeStyle = '#fff';
        g.beginPath(); g.arc(x, y, rad, 0, TAU); g.stroke();
        if (p > 0.15) {
          const rad2 = easeOutCubic((p - 0.15) / 0.85) * tile * (e.big ? 2.8 : 1.9);
          g.strokeStyle = '#ffe98a'; g.lineWidth = tile * 0.1 * (1 - p * 0.5);
          g.beginPath(); g.arc(x, y, rad2, 0, TAU); g.stroke();
        }
        g.restore();
      } else if (e.kind === 'bolts') {
        const x = cxCell(e.c), y = cyCell(e.r), col = colOfPal(e.color);
        g.save(); g.globalAlpha = alpha; g.lineJoin = 'round'; g.lineCap = 'round';
        for (let n = 0; n < e.to.length; n++) {
          const ti = e.to[n], off = e.jag[n] || [[0, 0], [0, 0], [0, 0]];
          const tx = cxCell(colOf(ti)), ty = cyCell(rowOf(ti));
          const pts = [1, 2, 3].map((k) => [lerp(x, tx, k / 3) + off[k - 1][0] * tile, lerp(y, ty, k / 3) + off[k - 1][1] * tile]);
          g.shadowColor = '#74dcff'; g.shadowBlur = tile * 0.45;
          g.strokeStyle = col.light; g.lineWidth = tile * 0.17;
          g.beginPath(); g.moveTo(x, y); pts.forEach(([px, py]) => g.lineTo(px, py)); g.lineTo(tx, ty); g.stroke();
          g.shadowBlur = 0; g.strokeStyle = '#fff'; g.lineWidth = tile * 0.06;
          g.beginPath(); g.moveTo(x, y); pts.forEach(([px, py]) => g.lineTo(px, py)); g.lineTo(tx, ty); g.stroke();
          g.strokeStyle = 'rgba(143,231,255,' + (alpha * 0.75).toFixed(2) + ')'; g.lineWidth = 2;
          g.beginPath(); g.arc(tx, ty, tile * (0.24 + p * 0.32), 0, TAU); g.stroke();
          drawSparkle(g, tx, ty, tile * 0.25, alpha, col.light);
        }
        g.restore();
      } else if (e.kind === 'fish') {
        const sx = cxCell(e.c), sy = cyCell(e.r), tx = cxCell(e.tc), ty = cyCell(e.tr);
        const ep = easeInOutCubic(p), fx = lerp(sx, tx, ep), fy = lerp(sy, ty, ep) - Math.sin(p * Math.PI) * tile * 1.15;
        const col = colOfPal(e.color);
        g.save(); g.globalAlpha = alpha;
        g.strokeStyle = col.light; g.lineWidth = tile * 0.11; g.setLineDash([4, 6]);
        g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo((sx + tx) / 2, Math.min(sy, ty) - tile * 1.2, fx, fy); g.stroke();
        g.setLineDash([]);
        for (let d = 1; d <= 3; d++) {
          const dp = clamp01(ep - d * 0.09);
          drawSparkle(g, lerp(sx, tx, dp), lerp(sy, ty, dp) - Math.sin(dp * Math.PI) * tile * 1.15, tile * 0.13, alpha * (1 - d * 0.22), '#fff');
        }
        if (drawFishFn) drawFishFn(g, fx, fy, tile * 0.38, e.color);
        if (p > 0.72) drawSparkle(g, tx, ty, tile * 0.48 * (1 - (p - 0.72) * 3.5), alpha, '#fff');
        g.restore();
      } else if (e.kind === 'pop') {
        const x = cxCell(e.c), y = cyCell(e.r), col = colOfPal(e.color), ep = easeOutCubic(p);
        g.save(); g.globalAlpha = alpha * 0.75;
        g.lineWidth = tile * 0.14 * (1 - p); g.strokeStyle = col.light;
        g.beginPath(); g.arc(x, y, tile * (0.34 + ep * 0.6), 0, TAU); g.stroke();
        g.restore();
      } else if (e.kind === 'nova') {
        const x = cxCell(e.c), y = cyCell(e.r), rad = easeOutCubic(p) * tile * 4.5;
        g.save(); g.globalAlpha = alpha; g.shadowColor = '#ffd34d'; g.shadowBlur = tile * 0.55;
        g.strokeStyle = '#ffe98a'; g.lineWidth = tile * 0.38 * (1 - p * 0.6);
        g.beginPath(); g.moveTo(x, y - rad); g.lineTo(x + rad, y); g.lineTo(x, y + rad); g.lineTo(x - rad, y); g.closePath(); g.stroke();
        drawSparkle(g, x, y, tile * 1.0 * (1 - p * 0.5), alpha, '#fff');
        g.restore();
      }
    }
    // 粒子
    for (const p of particles) {
      const lp = p.t / p.life, a = clamp01(lp > 0.6 ? 1 - (lp - 0.6) / 0.4 : 1);
      g.save(); g.globalAlpha = a; g.translate(p.x, p.y); g.rotate(p.rot);
      const s = p.size * (1 - lp * 0.55);
      g.fillStyle = p.color;
      if (p.shape === 1) { g.fillRect(-s, -s, s * 2, s * 2); }
      else {
        g.beginPath(); g.arc(0, 0, s, 0, TAU); g.fill();
        g.globalAlpha = a * 0.8; g.fillStyle = '#fff';
        g.beginPath(); g.arc(-s * 0.3, -s * 0.3, s * 0.34, 0, TAU); g.fill();
      }
      g.restore();
    }
    // 漂浮分數
    for (const f of floaters) {
      const p = clamp01(f.t / f.dur), y = f.y + f.vy * easeOutCubic(p), a = p > 0.5 ? 1 - (p - 0.5) / 0.5 : 1;
      const sc = p < 0.3 ? easeOutBack(p / 0.3) * 1.12 : 1.12 - 0.12 * ((p - 0.3) / 0.7);
      g.save(); g.globalAlpha = clamp01(a); g.translate(f.x, y); g.scale(sc, sc);
      g.font = `bold ${f.size}px -apple-system, system-ui, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 3.5; g.strokeStyle = 'rgba(50,12,48,0.85)'; g.strokeText(f.txt, 0, 0);
      g.fillStyle = f.color; g.fillText(f.txt, 0, 0);
      g.restore();
    }
  }

  function drawOverlayFX(g, W, H, clock, toastY = null) {
    // 飛往 HUD 的目標光珠
    for (const f of flyers) {
      const p = clamp01(f.t / f.dur), e = easeInOutCubic(p), u = 1 - e;
      const x = u * u * f.sx + 2 * u * e * f.cx + e * e * f.ex;
      const y = u * u * f.sy + 2 * u * e * f.cy + e * e * f.ey;
      const rad = 5.5 + 3 * Math.sin(p * Math.PI);
      g.save(); g.fillStyle = f.color; g.shadowColor = f.color; g.shadowBlur = 10;
      g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 1.5, y - 1.5, rad * 0.35, 0, TAU); g.fill();
      g.restore();
    }
    // 微斜粗邊連擊橫幅
    if (banner) {
      const t = banner.t, dur = banner.dur, hold = dur * 0.65;
      let sc = 1, a = 1;
      if (t < 240) { sc = easeOutBack(t / 240, 2.4) * 1.2; a = t / 240; }
      else if (t < hold) { sc = 1.2 - 0.2 * ((t - 240) / Math.max(1, hold - 240)); }
      else { const k = (t - hold) / Math.max(1, dur - hold); sc = 1 + k * 0.25; a = 1 - k; }
      g.save(); g.globalAlpha = clamp01(a);
      const bannerY = banner.y != null ? banner.y : H * 0.33;
      g.translate(W / 2, bannerY); g.rotate(-0.06); g.scale(sc, sc);
      const fs = (banner.word.length >= 6 ? 34 : 46) + Math.min(10, Math.max(0, (banner.depth || 3) - 3) * 3);
      g.font = `bold ${fs}px -apple-system, system-ui, 'PingFang TC', sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = 'rgba(40,10,55,0.65)'; g.shadowBlur = 14; g.shadowOffsetY = 3;
      g.lineWidth = 6; g.strokeStyle = 'rgba(72,16,58,0.92)'; g.strokeText(banner.word, 0, 0);
      g.shadowBlur = 0; g.shadowOffsetY = 0;
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.65)'; g.strokeText(banner.word, 0, 0);
      g.fillStyle = banner.color || '#FFD23E'; g.fillText(banner.word, 0, 0);
      if (banner.depth >= 4) {
        for (let s = 0; s < 4; s++) {
          const ang = clock * 0.004 + (s * TAU) / 4;
          drawSparkle(g, Math.cos(ang) * 92, Math.sin(ang) * 28, 5.5, clamp01(a) * 0.9, '#fff6b0');
        }
      }
      if (banner.sub) {
        g.font = "bold 15px -apple-system, system-ui, 'PingFang TC', sans-serif";
        g.lineWidth = 3; g.strokeStyle = 'rgba(60,12,50,0.85)'; g.strokeText(banner.sub, 0, 34);
        g.fillStyle = '#fff5d6'; g.fillText(banner.sub, 0, 34);
      }
      g.restore();
    }
    if (toast) {
      const p = toast.t / toast.dur, a = p < 0.12 ? p / 0.12 : p > 0.82 ? (1 - p) / 0.18 : 1;
      g.save(); g.globalAlpha = clamp01(a);
      g.font = "bold 15px -apple-system, 'PingFang TC', sans-serif";
      const maxW = Math.min(W - 36, 320);
      const lines = [];
      let line = '';
      for (const ch of String(toast.txt)) {
        if (g.measureText(line + ch).width > maxW - 28 && line.length > 0) { lines.push(line); line = ch; }
        else line += ch;
      }
      if (line) lines.push(line);
      const lh = 22, bh = lines.length * lh + 16;
      const bw = Math.min(maxW, Math.max(...lines.map((l) => g.measureText(l).width)) + 32);
      const centerY = toastY !== null ? toastY : H * 0.50;
      const bx = (W - bw) / 2, by = Math.max(12, Math.min(H - bh - 12, centerY - bh / 2));
      g.fillStyle = 'rgba(30, 10, 48, 0.90)';
      g.beginPath();
      const rad = 14;
      g.moveTo(bx + rad, by); g.arcTo(bx + bw, by, bx + bw, by + bh, rad);
      g.arcTo(bx + bw, by + bh, bx, by + bh, rad); g.arcTo(bx, by + bh, bx, by, rad); g.arcTo(bx, by, bx + bw, by, rad); g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(255, 224, 138, 0.78)'; g.lineWidth = 1.6; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff5d6';
      lines.forEach((l, idx) => g.fillText(l, W / 2, by + 9 + lh * (idx + 0.5)));
      g.restore();
    }
    if (confetti) {
      for (const c of confetti) {
        g.save(); g.translate(c.x, c.y); g.rotate(c.rot);
        g.fillStyle = c.color; g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        g.restore();
      }
    }
    // 觸控漣漪回饋環
    for (const r of ripples) {
      const p = clamp01(r.t / r.dur), ep = easeOutCubic(p), a = (1 - p) * 0.85;
      g.save(); g.globalAlpha = a; g.strokeStyle = r.color; g.lineWidth = 3 * (1 - p * 0.65);
      g.beginPath(); g.arc(r.x, r.y, 10 + ep * 32, 0, TAU); g.stroke();
      g.restore();
    }
    // 強消除／組合短暫閃光衝擊
    if (flash.alpha > 0) {
      const p = clamp01(flash.t / flash.dur);
      g.save(); g.globalAlpha = flash.alpha * (1 - p);
      g.fillStyle = flash.color; g.fillRect(0, 0, W, H);
      g.restore();
    }
  }

  return {
    addShake, spawnBurst, spawnIce, spawnDebris, pushFX, pushPop, addFloater,
    spawnFlyer, showBanner, showToast, pushTapRipple, flashBoard, startConfetti, clearConfetti,
    update, getShakeOffset, drawBoardFX, drawOverlayFX,
    get flyerCount() { return flyers.length; },
  };
}
