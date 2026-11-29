// Paints the front of the head onto a canvas. Expressions are just different drawings.
// Coordinates are 0..100 across the face; (50,50) is the centre.
const INK = '#2b2024';
const LIGHT_INK = '#f6e6df'; // used for mouth / strokes on very dark skin tones
let ink = INK;
let dark = false;

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

// neutral/happy/cringe/shocked react to how a chat is going; smirk/bored/shy are body-language tells.
export const EXPRESSIONS = ['neutral', 'happy', 'cringe', 'shocked', 'smirk', 'bored', 'shy', 'sad']; // 'sad' is only used by the hidden flashback

export function drawFace(ctx, f) {
  const { size: S, skin, eyes, brows, mouth, extras, browColor, expr, blink } = f;
  dark = luminance(skin) < 0.3;
  ink = dark ? LIGHT_INK : INK;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, S, S);
  ctx.scale(S / 100, S / 100);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (extras.includes('extra_blush') || expr === 'happy' || expr === 'shy') drawBlush(ctx, expr === 'happy' ? 0.5 : expr === 'shy' ? 0.55 : 0.35);
  if (extras.includes('extra_freckles')) drawFreckles(ctx);
  drawBrows(ctx, brows, expr, browColor);
  drawEyes(ctx, eyes, expr, blink);
  drawMouth(ctx, mouth, expr);
  if (extras.includes('extra_beautymark')) {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(64, 82, 1.5, 0, 7); ctx.fill();
  }
  if (expr === 'cringe') drawSweat(ctx);
}

function drawBlush(ctx, a) {
  ctx.fillStyle = `rgba(255,90,120,${a})`;
  for (const x of [20, 80]) {
    ctx.beginPath(); ctx.ellipse(x, 63, 8.5, 4.6, 0, 0, 7); ctx.fill();
  }
}

function drawFreckles(ctx) {
  ctx.fillStyle = 'rgba(110,60,30,0.6)';
  const pts = [[36, 62], [41, 65], [33, 66], [45, 61], [64, 62], [59, 65], [67, 66], [55, 61], [50, 63]];
  for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x, y, 1.1, 0, 7); ctx.fill(); }
}

function drawSweat(ctx) {
  ctx.fillStyle = '#7fd4ff';
  ctx.strokeStyle = '#3a9ad6';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(84, 18);
  ctx.quadraticCurveTo(90, 28, 84, 31);
  ctx.quadraticCurveTo(78, 28, 84, 18);
  ctx.fill(); ctx.stroke();
}

function drawBrows(ctx, style, expr, color) {
  ctx.strokeStyle = dark && luminance(color) < 0.25 ? '#9a7a68' : color;
  ctx.lineWidth = style === 'thick' ? 4.8 : 3;
  const raise = expr === 'shocked' ? -7 : expr === 'happy' ? -2.5 : 0;
  for (const side of [-1, 1]) {
    const ox = 50 + side * 28; // outer end
    const ix = 50 + side * 11; // inner end
    let oy = 36 + raise, iy = 36 + raise, cy = 33 + raise;
    if (style === 'arched') cy = 31 + raise;
    if (style === 'angled') { oy -= 1.5; iy += 3; cy = (oy + iy) / 2; }
    if (expr === 'cringe') { iy -= 4; oy += 1; cy = (oy + iy) / 2 - 1; } // worried
    if (expr === 'sad') { iy -= 5; oy += 2; cy = (oy + iy) / 2 - 1; } // inner ends up: heartbroken
    if (expr === 'smirk' && side === 1) { oy -= 4; iy -= 5; cy -= 5; } // one eyebrow raised
    if (expr === 'bored') { oy += 2; iy += 2; cy += 2; }
    if (expr === 'shy') { iy -= 2; cy -= 1; }
    if (expr === 'shocked') cy -= 2;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.quadraticCurveTo((ox + ix) / 2, cy, ix, iy);
    ctx.stroke();
  }
}

function drawEyes(ctx, style, expr, blink) {
  for (const side of [-1, 1]) {
    const cx = 50 + side * 20, cy = 52;
    ctx.strokeStyle = ink; ctx.fillStyle = INK; ctx.lineWidth = 3.2;

    if (expr === 'happy') { // ^ ^
      ctx.beginPath(); ctx.arc(cx, cy + 4, 6.5, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      continue;
    }
    if (expr === 'cringe') { // > <
      const d = 7;
      ctx.beginPath();
      ctx.moveTo(cx - side * d, cy - d); ctx.lineTo(cx + side * d * 0.7, cy); ctx.lineTo(cx - side * d, cy + d);
      ctx.stroke();
      continue;
    }
    if (expr === 'shocked') {
      ctx.fillStyle = '#fff'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, cy, 8.4, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, 7); ctx.fill();
      continue;
    }
    if (expr === 'sad') { // big wet eyes
      ctx.fillStyle = '#fff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(cx, cy + 1, 7.6, 8.4, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(cx, cy + 3, 5.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(cx - 1.8, cy + 0.5, 1.9, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 1.8, cy + 5, 1, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(110,170,255,.75)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(cx, cy + 1, 8, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      continue;
    }
    if (expr === 'bored') { // heavy half-closed eyes
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(cx, cy + 1, 4.2, 0, Math.PI); ctx.fill();
      ctx.lineWidth = 2.6; ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.moveTo(cx - 6.5, cy + 1); ctx.lineTo(cx + 6.5, cy + 1); ctx.stroke();
      continue;
    }
    if (expr === 'shy') { // eyes glancing down and away
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(cx - 1.5, cy + 3.5, 3.6, 0, 7); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.arc(cx, cy - 0.5, 6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      continue;
    }
    if (blink) {
      ctx.beginPath(); ctx.moveTo(cx - 6, cy + 1); ctx.lineTo(cx + 6, cy + 1); ctx.stroke();
      continue;
    }

    if (dark && style !== 'big') { // white eye-whites so features read on deep skin tones
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(cx, cy, 7.2, 6.8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = INK; ctx.strokeStyle = INK;
    }
    switch (style) {
      case 'oval':
        ctx.beginPath(); ctx.ellipse(cx, cy, 3.8, 6, 0, 0, 7); ctx.fill();
        shine(ctx, cx, cy - 1.8, 1.3);
        break;
      case 'big':
        ctx.fillStyle = '#fff'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(cx, cy, 7.4, 8.6, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.ellipse(cx, cy + 0.5, 5.2, 6.8, 0, 0, 7); ctx.fill();
        shine(ctx, cx - 1.8, cy - 2.4, 1.8); shine(ctx, cx + 2, cy + 2.6, 1);
        break;
      case 'sleepy':
        ctx.beginPath(); ctx.arc(cx, cy, 5.6, 0, Math.PI); ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(cx - 7, cy); ctx.lineTo(cx + 7, cy); ctx.stroke();
        break;
      case 'cat': {
        const ix = cx - side * 7.5, ox = cx + side * 8.5;
        ctx.beginPath();
        ctx.moveTo(ix, cy + 2.5);
        ctx.quadraticCurveTo(cx, cy - 7, ox, cy - 3.5);
        ctx.quadraticCurveTo(cx + side * 1, cy + 5.5, ix, cy + 2.5);
        ctx.fill();
        shine(ctx, cx, cy - 0.8, 1.2);
        break;
      }
      case 'lashes':
        ctx.beginPath(); ctx.ellipse(cx, cy, 4, 5.8, 0, 0, 7); ctx.fill();
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(cx + side * 3, cy - 4 + i * 2.2);
          ctx.lineTo(cx + side * (7 + i * 0.6), cy - 6.5 + i * 2.6);
          ctx.stroke();
        }
        shine(ctx, cx, cy - 2, 1.3);
        break;
      default: // dot
        ctx.beginPath(); ctx.arc(cx, cy, 4.4, 0, 7); ctx.fill();
        shine(ctx, cx - 1.4, cy - 1.6, 1.3);
    }
  }
}

function shine(ctx, x, y, r) {
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.restore();
}

function drawMouth(ctx, style, expr) {
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 3;

  if (expr === 'happy') { // big open smile
    ctx.fillStyle = '#7a2b2b';
    ctx.beginPath(); ctx.moveTo(36, 70); ctx.quadraticCurveTo(50, 92, 64, 70); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(38, 70.5); ctx.lineTo(62, 70.5); ctx.lineTo(60, 74.5); ctx.lineTo(40, 74.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff8fa3';
    ctx.beginPath(); ctx.ellipse(50, 80, 5, 3, 0, 0, 7); ctx.fill();
    return;
  }
  if (expr === 'cringe') { // wobbly teeth-grit
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(35, 77);
    for (let i = 1; i <= 6; i++) ctx.lineTo(35 + i * 5, 77 + (i % 2 ? -4 : 0));
    ctx.stroke();
    return;
  }
  if (expr === 'shocked') {
    ctx.fillStyle = '#5a1f2a';
    ctx.beginPath(); ctx.ellipse(50, 77, 5.2, 7.5, 0, 0, 7); ctx.fill();
    return;
  }

  if (expr === 'smirk') { // lopsided grin
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(40, 76); ctx.quadraticCurveTo(54, 78, 64, 67); ctx.stroke();
    return;
  }
  if (expr === 'sad') { ctx.lineWidth = 2.8; ctx.beginPath(); ctx.arc(50, 88, 10, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); return; } // a small frown
  if (expr === 'bored') { ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(44, 76); ctx.lineTo(58, 76); ctx.stroke(); return; }
  if (expr === 'shy') { ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(50, 71, 6, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke(); return; }
  switch (style) {
    case 'neutral':
      ctx.beginPath(); ctx.moveTo(42, 75); ctx.lineTo(58, 75); ctx.stroke(); break;
    case 'grin':
      ctx.lineWidth = 1.4; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(36, 70); ctx.quadraticCurveTo(50, 88, 64, 70); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case 'smirk':
      ctx.beginPath(); ctx.moveTo(40, 75); ctx.quadraticCurveTo(54, 78, 63, 68); ctx.stroke(); break;
    case 'cat':
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(44.5, 72, 5.5, 0, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(55.5, 72, 5.5, 0, Math.PI); ctx.stroke();
      break;
    case 'pout':
      ctx.fillStyle = '#c0605f';
      ctx.beginPath(); ctx.ellipse(50, 75, 4.6, 3.4, 0, 0, 7); ctx.fill();
      break;
    default: // smile
      ctx.beginPath(); ctx.arc(50, 65, 11, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
  }
}
