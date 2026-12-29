/* ============================================================
   《果凍萌寵 Jelly Pals》美術與精靈快取（H 軟萌動物表情 × A 3D 果凍質感）
   6 隻萌寵：
     0: 草莓兔（桃紅果凍）   1: 橘子柴貓（蜜橘果凍）   2: 檸檬小雞（金黃果凍）
     3: 蘋果青蛙（翠綠果凍）   4: 藍莓鯨魚（冰藍果凍）   5: 葡萄小熊（紫晶果凍）
   ============================================================ */
import { K } from './engine.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

export const PALETTE = [
  { name: '草莓兔', base: '#FF3678', light: '#FFB5CF', dark: '#C81450', rim: '#8F0B38', ear: '#FF6FA0', glow: '#FF9EC8' },
  { name: '橘子貓', base: '#FF8414', light: '#FFD480', dark: '#D64C00', rim: '#993200', ear: '#FFA94D', glow: '#FFE27A' },
  { name: '檸檬雞', base: '#FFD61F', light: '#FFF8B8', dark: '#E09600', rim: '#9E6400', ear: '#FF9238', glow: '#FFFFA6' },
  { name: '青蘋果蛙', base: '#36D658', light: '#B4FFA8', dark: '#139432', rim: '#0B6320', ear: '#7AF282', glow: '#B8FF78' },
  { name: '藍莓鯨', base: '#20A4FF', light: '#A8E8FF', dark: '#0B62C4', rim: '#083E85', ear: '#68CCFF', glow: '#9CF4FF' },
  { name: '葡萄熊', base: '#A44AFF', light: '#E2B8FF', dark: '#6A1EC2', rim: '#47108A', ear: '#C884FF', glow: '#F0B8FF' },
];

export function roundRectPath(g, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

export function starPath(g, cx, cy, R, r, pts = 5) {
  g.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = (i / (pts * 2)) * TAU - Math.PI / 2;
    g[i === 0 ? 'moveTo' : 'lineTo'](cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  g.closePath();
}

export function drawGlossyPanel(g, x, y, w, h, r, cTop = 'rgba(72,30,104,0.94)', cBot = 'rgba(38,14,62,0.95)') {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 24; g.shadowOffsetY = 8;
  roundRectPath(g, x, y, w, h, r);
  const bg = g.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, cTop); bg.addColorStop(1, cBot);
  g.fillStyle = bg; g.fill();
  g.restore();

  g.save();
  roundRectPath(g, x, y, w, h, r); g.clip();
  const gl = g.createLinearGradient(0, y, 0, y + h * 0.38);
  gl.addColorStop(0, 'rgba(255,255,255,0.18)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gl; g.fillRect(x, y, w, h * 0.38);
  g.restore();

  g.save();
  g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,255,255,0.28)';
  roundRectPath(g, x + 0.8, y + 0.8, w - 1.6, h - 1.6, r - 0.8); g.stroke();
  g.restore();
}

export function drawJellyBar(g, x, y, w, h, prog, fillStyle) {
  const r = h / 2;
  g.save();
  roundRectPath(g, x, y, w, h, r); g.fillStyle = 'rgba(14,4,26,0.52)'; g.fill();
  g.save();
  roundRectPath(g, x, y, w, h, r); g.clip();
  if (prog > 0.01) {
    const fw = w * Math.max(0, Math.min(1, prog));
    g.fillStyle = fillStyle;
    roundRectPath(g, x, y, Math.max(h * 0.55, fw), h, Math.min(r, fw * 0.6));
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.34)';
    g.fillRect(x, y + h * 0.12, fw, h * 0.30);
  }
  g.restore();
  g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,255,255,0.28)';
  roundRectPath(g, x, y, w, h, r); g.stroke();
  g.restore();
}

function drawPalBodyPath(g, cx, cy, r, c) {
  g.beginPath();
  if (c === 0) { // 草莓兔：雙耳 + 圓潤果凍身體
    g.arc(cx, cy + r * 0.12, r * 0.86, 0, TAU);
  } else if (c === 1) { // 橘子貓：圓臉微扁軟糖
    roundRectPath(g, cx - r * 0.86, cy - r * 0.72, r * 1.72, r * 1.56, r * 0.68);
  } else if (c === 2) { // 檸檬雞：蛋圓水滴軟糖
    g.ellipse(cx, cy + r * 0.08, r * 0.82, r * 0.88, 0, 0, TAU);
  } else if (c === 3) { // 青蘋果蛙：寬頰饅頭軟糖
    g.ellipse(cx, cy + r * 0.12, r * 0.92, r * 0.78, 0, 0, TAU);
  } else if (c === 4) { // 藍莓鯨：圓滾海豚球 + 小尾鰭
    g.arc(cx, cy + r * 0.06, r * 0.85, 0, TAU);
  } else { // 葡萄小熊：圓胖小熊臉
    g.arc(cx, cy + r * 0.08, r * 0.85, 0, TAU);
  }
}

function drawPalEars(g, cx, cy, r, c, col) {
  g.save();
  const lw = Math.max(1.1, r * 0.055);
  if (c === 0) { // 長兔耳
    for (const sx of [-1, 1]) {
      g.save(); g.translate(cx + sx * r * 0.42, cy - r * 0.62); g.rotate(sx * 0.22);
      g.fillStyle = col.base; g.strokeStyle = col.rim; g.lineWidth = lw;
      g.beginPath(); g.ellipse(0, 0, r * 0.22, r * 0.47, 0, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = col.light;
      g.beginPath(); g.ellipse(0, r * 0.04, r * 0.12, r * 0.29, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.72)';
      g.beginPath(); g.ellipse(-r * 0.05, -r * 0.18, r * 0.05, r * 0.12, -0.2, 0, TAU); g.fill();
      g.restore();
    }
  } else if (c === 1) { // 尖貓耳
    for (const sx of [-1, 1]) {
      g.fillStyle = col.base; g.strokeStyle = col.rim; g.lineWidth = lw;
      g.beginPath();
      g.moveTo(cx + sx * r * 0.22, cy - r * 0.62);
      g.quadraticCurveTo(cx + sx * r * 0.64, cy - r * 1.05, cx + sx * r * 0.74, cy - r * 0.34);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ffe5c8';
      g.beginPath();
      g.moveTo(cx + sx * r * 0.32, cy - r * 0.6);
      g.lineTo(cx + sx * r * 0.6, cy - r * 0.82);
      g.lineTo(cx + sx * r * 0.62, cy - r * 0.44);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.68)';
      g.beginPath(); g.arc(cx + sx * r * 0.52, cy - r * 0.72, r * 0.055, 0, TAU); g.fill();
    }
  } else if (c === 2) { // 小雞羽冠
    g.fillStyle = col.light; g.strokeStyle = col.rim; g.lineWidth = lw * 0.9;
    g.beginPath(); g.ellipse(cx - r * 0.08, cy - r * 0.82, r * 0.14, r * 0.22, -0.35, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(cx + r * 0.12, cy - r * 0.8, r * 0.12, r * 0.18, 0.3, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.78)';
    g.beginPath(); g.arc(cx - r * 0.11, cy - r * 0.88, r * 0.05, 0, TAU); g.fill();
  } else if (c === 3) { // 青蛙大鼓眼窩隆起
    for (const sx of [-1, 1]) {
      g.fillStyle = col.base; g.strokeStyle = col.rim; g.lineWidth = lw;
      g.beginPath(); g.arc(cx + sx * r * 0.44, cy - r * 0.54, r * 0.28, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.52)';
      g.beginPath(); g.arc(cx + sx * r * 0.36, cy - r * 0.68, r * 0.07, 0, TAU); g.fill();
    }
  } else if (c === 4) { // 藍莓鯨小水花噴泉
    g.fillStyle = '#dff8ff'; g.strokeStyle = col.rim; g.lineWidth = lw * 0.85;
    for (const sx of [-1, 1]) {
      g.beginPath(); g.ellipse(cx + sx * r * 0.16, cy - r * 0.85, r * 0.12, r * 0.22, sx * 0.45, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath(); g.arc(cx + sx * r * 0.14, cy - r * 0.91, r * 0.045, 0, TAU); g.fill();
      g.fillStyle = '#dff8ff';
    }
  } else { // 小熊圓耳
    for (const sx of [-1, 1]) {
      g.fillStyle = col.base; g.strokeStyle = col.rim; g.lineWidth = lw;
      g.beginPath(); g.arc(cx + sx * r * 0.58, cy - r * 0.56, r * 0.27, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = col.light;
      g.beginPath(); g.arc(cx + sx * r * 0.58, cy - r * 0.56, r * 0.14, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.72)';
      g.beginPath(); g.arc(cx + sx * r * 0.51, cy - r * 0.67, r * 0.055, 0, TAU); g.fill();
    }
  }
  g.restore();
}

function drawPalFace(g, cx, cy, r, c) {
  g.save();
  const eyeY = c === 3 ? cy - r * 0.54 : cy + r * 0.02;
  const eyeX = c === 3 ? r * 0.44 : r * 0.34;
  const eyeR = c === 3 ? r * 0.155 : r * 0.125;

  // 青蛙眼白底
  if (c === 3) {
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(cx - eyeX, eyeY, eyeR * 1.25, 0, TAU); g.arc(cx + eyeX, eyeY, eyeR * 1.25, 0, TAU); g.fill();
  }
  // 亮晶晶水汪汪豆豆眼（雙高光眼神點）
  g.fillStyle = '#2d0c28';
  g.beginPath(); g.arc(cx - eyeX, eyeY, eyeR, 0, TAU); g.arc(cx + eyeX, eyeY, eyeR, 0, TAU); g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(cx - eyeX - eyeR * 0.32, eyeY - eyeR * 0.35, eyeR * 0.42, 0, TAU);
  g.arc(cx + eyeX - eyeR * 0.32, eyeY - eyeR * 0.35, eyeR * 0.42, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.82)';
  g.beginPath();
  g.arc(cx - eyeX + eyeR * 0.30, eyeY + eyeR * 0.32, eyeR * 0.18, 0, TAU);
  g.arc(cx + eyeX + eyeR * 0.30, eyeY + eyeR * 0.32, eyeR * 0.18, 0, TAU);
  g.fill();

  // 柔霧暈染粉嫩腮紅（徑向漸層）
  const blushY = c === 3 ? cy + r * 0.08 : cy + r * 0.22;
  for (const sx of [-1, 1]) {
    const bx = cx + sx * r * 0.50;
    const bg = g.createRadialGradient(bx, blushY, 0, bx, blushY, r * 0.21);
    bg.addColorStop(0, 'rgba(255,95,155,0.52)');
    bg.addColorStop(1, 'rgba(255,95,155,0)');
    g.fillStyle = bg;
    g.beginPath(); g.arc(bx, blushY, r * 0.21, 0, TAU); g.fill();
  }

  // 嘴巴 / 鼻子特色
  g.strokeStyle = '#3b142c'; g.lineWidth = Math.max(1.5, r * 0.065); g.lineCap = 'round';
  if (c === 2) { // 小雞橘色菱形小嘴
    g.fillStyle = '#ff7b24';
    g.beginPath();
    g.moveTo(cx, cy + r * 0.1); g.lineTo(cx + r * 0.15, cy + r * 0.22);
    g.lineTo(cx, cy + r * 0.33); g.lineTo(cx - r * 0.15, cy + r * 0.22);
    g.closePath(); g.fill(); g.stroke();
  } else if (c === 5) { // 小熊奶油鼻吻圈
    g.fillStyle = 'rgba(255,245,255,0.72)';
    g.beginPath(); g.ellipse(cx, cy + r * 0.26, r * 0.28, r * 0.2, 0, 0, TAU); g.fill();
    g.fillStyle = '#3b142c';
    g.beginPath(); g.ellipse(cx, cy + r * 0.18, r * 0.1, r * 0.07, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(cx, cy + r * 0.27, r * 0.12, 0.2, Math.PI - 0.2); g.stroke();
  } else if (c === 1) { // 貓咪 "ω" 微笑嘴
    g.beginPath();
    g.arc(cx - r * 0.09, cy + r * 0.22, r * 0.09, 0.1, Math.PI - 0.1);
    g.arc(cx + r * 0.09, cy + r * 0.22, r * 0.09, 0.1, Math.PI - 0.1);
    g.stroke();
  } else { // 甜美微笑弧線
    const my = c === 3 ? cy + r * 0.1 : cy + r * 0.2;
    g.beginPath(); g.arc(cx, my, r * 0.16, 0.2, Math.PI - 0.2); g.stroke();
  }
  g.restore();
}

export function drawFishIcon(g, cx, cy, r, c) {
  const col = PALETTE[Math.max(0, Math.min(5, c | 0))];
  g.save(); g.translate(cx, cy);
  g.fillStyle = col.base; g.strokeStyle = col.rim; g.lineWidth = Math.max(1.4, r * 0.09);
  g.beginPath();
  g.moveTo(-r * 0.85, -r * 0.45); g.lineTo(-r * 0.35, 0); g.lineTo(-r * 0.85, r * 0.45);
  g.quadraticCurveTo(-r * 0.65, 0, -r * 0.85, -r * 0.45);
  g.fill(); g.stroke();
  g.beginPath(); g.ellipse(r * 0.05, 0, r * 0.72, r * 0.46, 0, 0, TAU);
  const fg = g.createRadialGradient(-r * 0.1, -r * 0.18, r * 0.05, r * 0.05, 0, r * 0.8);
  fg.addColorStop(0, '#fff'); fg.addColorStop(0.28, col.light); fg.addColorStop(0.8, col.base); fg.addColorStop(1, col.dark);
  g.fillStyle = fg; g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(r * 0.36, -r * 0.1, r * 0.14, 0, TAU); g.fill();
  g.fillStyle = '#2d0e28'; g.beginPath(); g.arc(r * 0.4, -r * 0.1, r * 0.07, 0, TAU); g.fill();
  g.restore();
}

function drawCherryIcon(g, cx, cy, r) {
  g.save();
  g.strokeStyle = '#62a83a'; g.lineWidth = Math.max(2, r * 0.12); g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx + r * 0.04, cy - r * 0.86); g.quadraticCurveTo(cx - r * 0.4, cy - r * 0.3, cx - r * 0.4, cy + r * 0.25); g.stroke();
  g.beginPath(); g.moveTo(cx + r * 0.04, cy - r * 0.86); g.quadraticCurveTo(cx + r * 0.45, cy - r * 0.3, cx + r * 0.42, cy + r * 0.32); g.stroke();
  // 小葉子
  g.fillStyle = '#75d654';
  g.beginPath(); g.ellipse(cx + r * 0.24, cy - r * 0.78, r * 0.26, r * 0.12, -0.35, 0, TAU); g.fill();
  for (const [bx, by] of [[-r * 0.4, r * 0.38], [r * 0.42, r * 0.44]]) {
    const rr = r * 0.46;
    const rg = g.createRadialGradient(cx + bx - rr * 0.3, cy + by - rr * 0.35, rr * 0.08, cx + bx, cy + by, rr * 1.1);
    rg.addColorStop(0, '#ffb0be'); rg.addColorStop(0.45, '#ef2d50'); rg.addColorStop(1, '#980f2a');
    g.fillStyle = rg; g.beginPath(); g.arc(cx + bx, cy + by, rr, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(cx + bx - rr * 0.3, cy + by - rr * 0.35, rr * 0.22, 0, TAU); g.fill();
  }
  g.restore();
}

function drawColorBomb(g, cx, cy, r) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = r * 0.25; g.shadowOffsetY = r * 0.12;
  const rg = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * 1.1);
  rg.addColorStop(0, '#594272'); rg.addColorStop(0.55, '#2b1b3e'); rg.addColorStop(1, '#150b24');
  g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, r * 0.94, 0, TAU); g.fill();
  g.restore();
  // 彩色果凍糖珠
  g.save(); g.beginPath(); g.arc(cx, cy, r * 0.92, 0, TAU); g.clip();
  for (let i = 0; i < 14; i++) {
    const ang = i * 2.39996, rad = Math.sqrt((i + 0.6) / 14.5) * r * 0.72;
    const sx = cx + Math.cos(ang) * rad, sy = cy + Math.sin(ang) * rad;
    const pCol = PALETTE[i % 6];
    g.fillStyle = pCol.base; g.beginPath(); g.arc(sx, sy, r * 0.16, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(sx - r * 0.04, sy - r * 0.04, r * 0.05, 0, TAU); g.fill();
  }
  const gl = g.createRadialGradient(cx - r * 0.32, cy - r * 0.38, r * 0.04, cx - r * 0.32, cy - r * 0.38, r * 0.56);
  gl.addColorStop(0, 'rgba(255,255,255,0.85)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gl; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  g.restore();
  g.strokeStyle = '#d9b5ff'; g.lineWidth = Math.max(1.5, r * 0.08);
  g.beginPath(); g.arc(cx, cy, r * 0.94, 0, TAU); g.stroke();
}

export function drawPalTile(g, cx, cy, r, c, k) {
  if (k === K.BOMB) { drawColorBomb(g, cx, cy, r); return; }
  if (k === K.INGR) { drawCherryIcon(g, cx, cy, r); return; }
  if (k === K.FISH) { drawFishIcon(g, cx, cy, r, c); return; }
  const col = PALETTE[Math.max(0, Math.min(5, c | 0))];

  drawPalEars(g, cx, cy, r, c, col);

  // 3D 透亮果汁軟糖本體（彩色軟陰影 + 多層糖漿漸層）
  g.save();
  g.shadowColor = col.dark; g.shadowBlur = r * 0.28; g.shadowOffsetY = r * 0.14;
  drawPalBodyPath(g, cx, cy, r, c);
  const rg = g.createRadialGradient(cx - r * 0.26, cy - r * 0.34, r * 0.04, cx, cy + r * 0.08, r * 1.15);
  rg.addColorStop(0, '#FFFFFF');
  rg.addColorStop(0.14, col.light);
  rg.addColorStop(0.55, col.base);
  rg.addColorStop(1, col.dark);
  g.fillStyle = rg; g.fill();
  g.restore();

  // 透光果肉次表面散射 + 內緣亮環 + 雙層糖釉玻璃高光
  g.save();
  drawPalBodyPath(g, cx, cy, r, c); g.clip();

  // 底部透光果汁反光（讓果凍看起來像光線穿透過去）
  const sss = g.createRadialGradient(cx, cy + r * 0.68, r * 0.05, cx, cy + r * 0.58, r * 0.72);
  sss.addColorStop(0, col.glow || col.light);
  sss.addColorStop(1, 'rgba(255,255,255,0)');
  g.globalAlpha = 0.62;
  g.fillStyle = sss;
  g.beginPath(); g.ellipse(cx, cy + r * 0.56, r * 0.72, r * 0.42, 0, 0, TAU); g.fill();
  g.globalAlpha = 1;

  // 內側柔白半透明果凍邊
  drawPalBodyPath(g, cx, cy, r, c);
  g.strokeStyle = 'rgba(255,255,255,0.38)';
  g.lineWidth = Math.max(1.8, r * 0.11);
  g.stroke();

  // 條紋特殊糖紋理
  if (k === K.SH || k === K.SV) {
    g.fillStyle = 'rgba(255,255,255,0.72)';
    for (let s = -2; s <= 2; s += 2) {
      if (k === K.SH) g.fillRect(cx - r, cy + s * r * 0.28 - r * 0.09, r * 2, r * 0.18);
      else g.fillRect(cx + s * r * 0.28 - r * 0.09, cy - r, r * 0.18, r * 2);
    }
  }
  // 雙層玻璃糖釉高光（大彎月糖光 + 銳利圓點閃光）
  g.fillStyle = 'rgba(255,255,255,0.82)';
  g.beginPath(); g.ellipse(cx - r * 0.24, cy - r * 0.40, r * 0.36, r * 0.16, -0.42, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath(); g.arc(cx + r * 0.22, cy - r * 0.46, r * 0.095, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.32)';
  g.beginPath(); g.ellipse(cx, cy + r * 0.66, r * 0.48, r * 0.11, 0, 0, TAU); g.fill();
  g.restore();

  // 柔和透明果凍外輪廓（去除厚重貼紙感）
  g.save();
  drawPalBodyPath(g, cx, cy, r, c);
  g.strokeStyle = col.rim; g.lineWidth = Math.max(1.2, r * 0.052); g.stroke();
  g.restore();

  // 可愛動物表情
  drawPalFace(g, cx, cy, r, c);

  // 包裝糖彩帶星輝
  if (k === K.WRAP) {
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.82)'; g.lineWidth = Math.max(2, r * 0.14);
    g.beginPath(); g.moveTo(cx - r * 0.85, cy); g.lineTo(cx + r * 0.85, cy);
    g.moveTo(cx, cy - r * 0.72); g.lineTo(cx, cy + r * 0.85); g.stroke();
    g.fillStyle = '#fff5a8'; starPath(g, cx, cy, r * 0.24, r * 0.11, 4); g.fill();
    g.restore();
  }
}

export function createSpriteCache() {
  let cachedTile = -1;
  const map = new Map();
  function ensure(tile, dpr) {
    const px = Math.ceil(tile * 1.46 * dpr);
    if (cachedTile === px) return;
    cachedTile = px; map.clear();
    const r = tile * 0.475;
    const make = (c, k) => {
      if (typeof document === 'undefined') return null;
      const cv = document.createElement('canvas');
      cv.width = px; cv.height = px;
      const g = cv.getContext('2d');
      g.scale(dpr, dpr);
      const half = (tile * 1.46) / 2;
      drawPalTile(g, half, half, r, c, k);
      return cv;
    };
    for (let c = 0; c < 6; c++) {
      for (const k of [K.NORMAL, K.SH, K.SV, K.WRAP, K.FISH]) map.set(`${c}_${k}`, make(c, k));
    }
    map.set(`-1_${K.BOMB}`, make(-1, K.BOMB));
    map.set(`-1_${K.INGR}`, make(-1, K.INGR));
  }
  function get(c, k) {
    if (k === K.BOMB) return map.get(`-1_${K.BOMB}`);
    if (k === K.INGR) return map.get(`-1_${K.INGR}`);
    return map.get(`${c}_${k}`);
  }
  return { ensure, get };
}

export function drawFrostBlock(g, x, y, tile, layers) {
  const s = tile * 0.48;
  g.save(); g.translate(x, y);
  roundRectPath(g, -s, -s, s * 2, s * 2, s * 0.28);
  const bg = g.createLinearGradient(-s, -s, s, s);
  if (layers >= 4) { bg.addColorStop(0, '#ffe3f1'); bg.addColorStop(1, '#d79ce8'); }
  else if (layers >= 2) { bg.addColorStop(0, '#fff7fb'); bg.addColorStop(1, '#e8cce8'); }
  else { bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#f3e5f5'); }
  g.fillStyle = bg; g.fill();
  g.strokeStyle = layers >= 3 ? '#c074d6' : '#e6b8e0'; g.lineWidth = 2; g.stroke();
  // 糖霜捲花紋
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2.2;
  g.beginPath(); g.arc(0, 0, s * 0.46, 0.2, TAU - 0.5); g.stroke();
  if (layers > 1) {
    g.fillStyle = '#7c2b78'; g.font = `bold ${Math.round(tile * 0.30)}px sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(layers), 0, 1);
  }
  g.restore();
}

export function drawChocoBlock(g, x, y, tile) {
  const s = tile * 0.48;
  g.save(); g.translate(x, y);
  roundRectPath(g, -s, -s, s * 2, s * 2, s * 0.24);
  const bg = g.createLinearGradient(-s, -s, s, s);
  bg.addColorStop(0, '#b56e32'); bg.addColorStop(0.5, '#7a4218'); bg.addColorStop(1, '#4a230a');
  g.fillStyle = bg; g.fill();
  g.strokeStyle = '#361705'; g.lineWidth = 2; g.stroke();
  g.strokeStyle = 'rgba(40,18,4,0.75)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke();
  g.fillStyle = 'rgba(255,220,175,0.28)';
  roundRectPath(g, -s * 0.72, -s * 0.72, s * 0.45, s * 0.32, 3); g.fill();
  g.restore();
}

export function drawLockOverlay(g, x, y, tile) {
  const s = tile * 0.47;
  g.save(); g.translate(x, y);
  g.strokeStyle = '#351b47'; g.lineWidth = 4;
  roundRectPath(g, -s, -s, s * 2, s * 2, s * 0.26); g.stroke();
  g.beginPath();
  g.moveTo(-s * 0.85, -s * 0.85); g.lineTo(s * 0.85, s * 0.85);
  g.moveTo(s * 0.85, -s * 0.85); g.lineTo(-s * 0.85, s * 0.85);
  g.stroke();
  g.strokeStyle = 'rgba(235,190,255,0.7)'; g.lineWidth = 1.4; g.stroke();
  g.restore();
}

export function drawMascot(g, cx, cy, size, clock, mood = 'idle') {
  const bob = Math.sin(clock * 0.0035) * (size * 0.035);
  const jump = mood === 'cheer' ? Math.abs(Math.sin(clock * 0.012)) * size * 0.14 : 0;
  g.save();
  const glow = g.createRadialGradient(cx, cy + size * 0.44, 2, cx, cy + size * 0.44, size * 0.46);
  glow.addColorStop(0, 'rgba(255,190,235,0.55)'); glow.addColorStop(1, 'rgba(255,190,235,0)');
  g.fillStyle = glow; g.beginPath(); g.ellipse(cx, cy + size * 0.44, size * 0.44, size * 0.12, 0, 0, TAU); g.fill();
  g.translate(cx, cy + bob - jump);
  if (mood === 'cheer') g.rotate(Math.sin(clock * 0.012) * 0.1);
  drawPalTile(g, 0, 0, size * 0.42, 0, K.NORMAL);
  g.restore();
}
