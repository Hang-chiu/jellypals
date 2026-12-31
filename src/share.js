/* ============================================================
   《果凍萌寵 Jelly Pals》過關／每日挑戰結果分享卡
   Canvas 產圖 + Web Share API，失敗則下載 PNG。
   ============================================================ */

export function buildShareCaption(card) {
  const stars = '★'.repeat(Math.max(0, card.stars || 0)) + '☆'.repeat(Math.max(0, 3 - (card.stars || 0)));
  const daily = card.daily ? '每日挑戰 ' : '';
  return `果凍萌寵 ${daily}第 ${card.level} 關 ${stars} ${Number(card.score || 0).toLocaleString()} 分！來挑戰我：https://hang-chiu.github.io/jellypals/`;
}

export function drawShareCard(canvas, card) {
  const W = 720, H = 960;
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#5a1d78');
  bg.addColorStop(0.55, '#311044');
  bg.addColorStop(1, '#180726');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  g.fillStyle = 'rgba(255, 180, 220, 0.16)';
  g.beginPath(); g.arc(120, 140, 160, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255, 220, 120, 0.12)';
  g.beginPath(); g.arc(620, 820, 180, 0, Math.PI * 2); g.fill();

  g.fillStyle = '#ffe98a';
  g.font = 'bold 28px sans-serif';
  g.textAlign = 'center';
  g.fillText(card.daily ? '每日挑戰成果' : '過關分享卡', W / 2, 78);

  g.fillStyle = '#fff';
  g.font = 'bold 64px sans-serif';
  g.fillText('果凍萌寵', W / 2, 160);
  g.font = 'bold 22px sans-serif';
  g.fillStyle = '#ffd0ea';
  g.fillText('JELLY PALS', W / 2, 196);

  g.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(g, 70, 240, 580, 430, 36);
  g.fill();
  g.strokeStyle = 'rgba(255, 224, 138, 0.55)';
  g.lineWidth = 3;
  g.stroke();

  g.fillStyle = '#fff';
  g.font = 'bold 36px sans-serif';
  g.fillText(`第 ${card.level} 關`, W / 2, 310);
  g.font = 'bold 22px sans-serif';
  g.fillStyle = '#ffe48a';
  g.fillText(card.chapterName || '草莓兔軟糖草園', W / 2, 348);

  const stars = Math.max(0, Math.min(3, card.stars || 0));
  for (let i = 0; i < 3; i++) {
    drawStar(g, W / 2 + (i - 1) * 78, 430, 32, i < stars ? '#FFD23E' : 'rgba(255,255,255,0.28)');
  }

  g.fillStyle = '#fff';
  g.font = 'bold 42px sans-serif';
  g.fillText(`${Number(card.score || 0).toLocaleString()} 分`, W / 2, 530);
  g.font = 'bold 20px sans-serif';
  g.fillStyle = '#f2dcff';
  const streak = card.streak ? `連勝 ${card.winStreak || 0}  ·  每日連續 ${card.streak} 天` : `連勝 ${card.winStreak || 0}`;
  g.fillText(streak, W / 2, 572);
  if (card.playerName) {
    g.fillStyle = '#ffe98a';
    g.fillText(card.playerName, W / 2, 612);
  }

  g.fillStyle = '#fff5d6';
  g.font = 'bold 22px sans-serif';
  g.fillText('滑動果凍萌寵，一起挑戰 200 關！', W / 2, 740);
  g.font = '18px sans-serif';
  g.fillStyle = '#e2c9ff';
  g.fillText('hang-chiu.github.io/jellypals', W / 2, 778);

  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.font = '16px sans-serif';
  g.fillText(card.dateLabel || '', W / 2, 900);
  return canvas;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawStar(g, cx, cy, R, color) {
  g.save();
  g.translate(cx, cy);
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const b = a + Math.PI / 5;
    g.lineTo(Math.cos(a) * R, Math.sin(a) * R);
    g.lineTo(Math.cos(b) * R * 0.45, Math.sin(b) * R * 0.45);
  }
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.restore();
}

export async function shareResultCard(card) {
  const canvas = (typeof document !== 'undefined') ? document.createElement('canvas') : null;
  if (!canvas) return { ok: false, reason: 'no-dom' };
  drawShareCard(canvas, card);
  const caption = buildShareCaption(card);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return { ok: false, reason: 'blob' };
  const file = new File([blob], `jellypals-lv${card.level}.png`, { type: 'image/png' });
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      const payload = { title: '果凍萌寵', text: caption };
      if (navigator.canShare && navigator.canShare({ files: [file] })) payload.files = [file];
      await navigator.share(payload);
      return { ok: true, method: 'share' };
    } catch (err) {
      if (err && err.name === 'AbortError') return { ok: false, reason: 'abort' };
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { ok: true, method: 'download', caption };
}

export function shareCardDataURL(card) {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  drawShareCard(canvas, card);
  return canvas.toDataURL('image/png');
}
