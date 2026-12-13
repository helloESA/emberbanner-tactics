// EMBERBANNER render: painterly storybook canvas — brush-stroke tiles, rim-lit
// unit silhouettes, parchment panels with gilt ornament, paper grain.
import { CLASSES, ITEMS, MISSIONS, TERRAIN, LORE } from './data.js';
import { W, H, terrainAt, unitAt, currentUnit, bannerAura, itemById, effAtk, effDef } from './engine.js';

export const TILE = 64, BX = 24, BY = 96;
export const tileXY = (x, y) => ({ px: BX + x * TILE, py: BY + y * TILE });

// deterministic painterly jitter
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 700) {
  const face = size < 16.5 ? 'Nunito' : 'Fredoka';
  ctx.font = weight + ' ' + size + 'px ' + face + ', sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
function textFit(ctx, s, x, y, size, color, align, weight, maxW) {
  let sz = size;
  const face = () => (sz < 16.5 ? 'Nunito' : 'Fredoka');
  ctx.font = weight + ' ' + sz + 'px ' + face() + ', sans-serif';
  while (ctx.measureText(s).width > maxW && sz > 9.5) {
    sz -= 0.5;
    ctx.font = weight + ' ' + sz + 'px ' + face() + ', sans-serif';
  }
  text(ctx, s, x, y, sz, color, align, weight);
}
function wrap(ctx, s, x, y, maxW, size, color, lh = 22, weight = 500) {
  ctx.font = weight + ' ' + size + 'px ' + (size < 16.5 ? 'Nunito' : 'Fredoka') + ', sans-serif';
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color, 'left', weight); yy += lh; line = '';
    }
    line += w + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color, 'left', weight);
  return yy + lh;
}

const TILE_COLORS = {
  '.': ['#8fbf6a', '#7cab57'], 'F': ['#4e7a4a', '#3e6540'], 'M': ['#9a8f85', '#7d7268'],
  'W': ['#3d7ea6', '#2f6488'], 'B': ['#b08954', '#96703f'], 'T': ['#b8a88f', '#9c8c72'],
  'V': ['#c2a878', '#a98f5f'], 'S': ['#d9a05b', '#bd843f'], '#': ['#6b5d54', '#54473f'],
};

function paintSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#2b2a4a'); g.addColorStop(0.35, '#7a3b5e');
  g.addColorStop(0.62, '#d96f4e'); g.addColorStop(1, '#3a2b3f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  // low sun with brush halo
  const sg = ctx.createRadialGradient(1080, 150, 10, 1080, 150, 240);
  sg.addColorStop(0, 'rgba(255,214,140,0.95)'); sg.addColorStop(0.25, 'rgba(255,170,90,0.45)');
  sg.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = sg; ctx.fillRect(760, 0, 520, 460);
  ctx.fillStyle = '#ffd98c'; ctx.beginPath(); ctx.arc(1080, 150, 42, 0, 7); ctx.fill();
  // layered mountain silhouettes
  const layers = [['#4a3560', 300, 90], ['#38294e', 380, 120], ['#2a1f3d', 470, 150]];
  layers.forEach(([col, base, amp], li) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 720);
    for (let x = 0; x <= 1280; x += 64) {
      ctx.lineTo(x, base - hash(x * 0.13 + li * 40) * amp + Math.sin(x * 0.004 + li) * 30);
    }
    ctx.lineTo(1280, 720); ctx.closePath(); ctx.fill();
  });
  // drifting brush clouds
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 7; i++) {
    const cx = 720 + ((hash(i * 7) * 700 + t * (4 + i)) % 760), cy = 36 + hash(i * 13) * 210;
    ctx.fillStyle = i % 2 ? '#f2a65a' : '#e88ca0';
    for (let j = 0; j < 5; j++) {
      ctx.beginPath();
      ctx.ellipse(cx + j * 34 - 60, cy + hash(i * 31 + j) * 14, 46 - j * 5, 11, 0, 0, 7); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // paper grain
  ctx.fillStyle = 'rgba(255,240,210,0.05)';
  for (let i = 0; i < 260; i++) ctx.fillRect(hash(i * 3.7) * 1280, hash(i * 9.1) * 720, 2, 2);
}

function panel(ctx, x, y, w, h, alpha = 0.96) {
  ctx.save(); ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#f7ead2'); g.addColorStop(0.5, '#f1dfc0'); g.addColorStop(1, '#e6cf9f');
  ctx.shadowColor = 'rgba(20,10,30,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = g; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3; rr(ctx, x + 2, y + 2, w - 4, h - 4, 12); ctx.stroke();
  ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 1.4; rr(ctx, x + 8, y + 8, w - 16, h - 16, 9); ctx.stroke();
  // stitched leather seam + paper grain (skeuomorphic material, not flat fill)
  ctx.save(); rr(ctx, x + 3, y + 3, w - 6, h - 6, 12); ctx.clip();
  ctx.fillStyle = 'rgba(122,84,40,0.07)';
  for (let i = 0; i < Math.floor(w * h / 2600); i++) {
    ctx.fillRect(x + hash(i * 1.37 + x) * w, y + hash(i * 2.91 + y) * h, 2.2, 1.4);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(122,84,40,0.55)'; ctx.lineWidth = 1.6; ctx.setLineDash([7, 6]);
  rr(ctx, x + 10, y + 10, w - 20, h - 20, 8); ctx.stroke(); ctx.setLineDash([]);
  // gilt corner flourishes
  ctx.strokeStyle = '#a8722a'; ctx.lineWidth = 2.4;
  for (const [cx, cy, sx, sy] of [[x + 8, y + 8, 1, 1], [x + w - 8, y + 8, -1, 1], [x + 8, y + h - 8, 1, -1], [x + w - 8, y + h - 8, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + 22 * sx, cy); ctx.quadraticCurveTo(cx, cy, cx, cy + 22 * sy);
    ctx.moveTo(cx + 14 * sx, cy + 6 * sy); ctx.quadraticCurveTo(cx + 6 * sx, cy + 6 * sy, cx + 6 * sx, cy + 14 * sy);
    ctx.stroke();
    ctx.fillStyle = '#c9973f'; ctx.beginPath(); ctx.arc(cx + 4 * sx, cy + 4 * sy, 2.6, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function button(ctx, ui, x, y, w, h, label, action, opts = {}) {
  const hover = ui.hover.x >= x && ui.hover.x <= x + w && ui.hover.y >= y && ui.hover.y <= y + h;
  const dis = opts.disabled;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (dis) { g.addColorStop(0, '#cfc2a6'); g.addColorStop(1, '#b8a888'); }
  else if (opts.primary) { g.addColorStop(0, hover ? '#f0714f' : '#e2483d'); g.addColorStop(1, '#b02e2e'); }
  else { g.addColorStop(0, hover ? '#fff6e0' : '#f7ead2'); g.addColorStop(1, hover ? '#f0dcb2' : '#e2c892'); }
  const pressed = ui.pressedAction === action;
  const lift = dis ? 0 : pressed ? 1.5 : hover ? -1.5 : 0;
  ctx.save();
  ctx.shadowColor = 'rgba(43,26,12,0.45)'; ctx.shadowBlur = pressed ? 2 : 7;
  ctx.shadowOffsetY = pressed ? 1 : hover ? 5 : 3;
  rr(ctx, x, y + lift, w, h, 10); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  ctx.strokeStyle = dis ? '#7d7057' : '#8a5a2b'; ctx.lineWidth = 2;
  rr(ctx, x, y + lift, w, h, 10); ctx.stroke();
  if (!dis) { // top sheen: tactile material, not flat
    ctx.fillStyle = 'rgba(255,252,240,0.35)';
    rr(ctx, x + 4, y + lift + 4, w - 8, Math.max(5, h * 0.3), 6); ctx.fill();
  }
  textFit(ctx, label, x + w / 2, y + lift + h / 2 - (opts.sub ? 9 : 0), opts.size || 19,
    dis ? '#4f422a' : opts.primary ? '#fff8e1' : '#4a2f18', 'center', 700, w - 24);
  if (opts.sub) textFit(ctx, opts.sub, x + w / 2, y + lift + h / 2 + 12, 13,
    dis ? '#4f422a' : opts.primary ? '#ffe5c2' : '#7a5a33', 'center', 500, w - 20);
  if (!dis) ui.buttons.push({ x, y, w, h, action });
}

// ---------- painterly unit figures, one silhouette per class ----------
function drawUnitFigure(ctx, u, cx, cy, s, t, opts = {}) {
  const c = CLASSES[u.cls];
  const foe = u.side === 'foe';
  const body = foe ? '#5c4a52' : c.color;
  const trim = foe ? '#e2483d' : c.trim;
  const bob = opts.idle ? Math.sin(t * 2.4 + u.id) * 1.6 : 0;
  ctx.save(); ctx.translate(cx, cy + bob); ctx.scale(s, s);
  if (opts.dim) ctx.globalAlpha = 0.55;
  // soft shadow
  ctx.fillStyle = 'rgba(30,20,40,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 24, 17, 5.5, 0, 0, 7); ctx.fill();

  const cloak = (col, wTop, wBot, top, bot) => {
    const g = ctx.createLinearGradient(-wBot, top, wBot, bot);
    g.addColorStop(0, col); g.addColorStop(0.55, col); g.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(-wTop, top); ctx.quadraticCurveTo(-wBot, (top + bot) / 2, -wBot * 0.9, bot);
    ctx.quadraticCurveTo(0, bot + 3, wBot * 0.9, bot);
    ctx.quadraticCurveTo(wBot, (top + bot) / 2, wTop, top);
    ctx.quadraticCurveTo(0, top - 5, -wTop, top); ctx.fill();
    // rim light on the sun side
    ctx.strokeStyle = 'rgba(255,205,130,0.85)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(wTop * 0.8, top + 2);
    ctx.quadraticCurveTo(wBot, (top + bot) / 2, wBot * 0.88, bot - 2); ctx.stroke();
  };
  const head = (skin = '#f2c49b') => {
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, -14, 8.5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,170,0.8)';
    ctx.beginPath(); ctx.arc(3.4, -17, 4.6, -1.2, 1.1); ctx.fill();
    ctx.fillStyle = '#33241c';
    ctx.beginPath(); ctx.arc(-2.8, -14, 1.15, 0, 7); ctx.arc(2.8, -14, 1.15, 0, 7); ctx.fill();
  };
  const blade = (x, y, ang, len, col = '#e8eef4') => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(3, -len * 0.8); ctx.lineTo(0, -len); ctx.lineTo(-3, -len * 0.8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-4.5, 0, 9, 3);
    ctx.restore();
  };
  const pole = (x, y, ang, len) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -len); ctx.stroke(); ctx.restore();
  };

  switch (u.cls) {
    case 'bannerlord': {
      pole(-13, 8, -0.08, 52);
      // the great ember banner, waving
      ctx.fillStyle = foe ? '#7a2430' : '#e2483d';
      ctx.beginPath(); ctx.moveTo(-14, -44);
      ctx.quadraticCurveTo(2, -48 + Math.sin(t * 5) * 3, 14, -42 + Math.sin(t * 5 + 1) * 4);
      ctx.quadraticCurveTo(4, -34, -13, -32); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(-2, -39, 4.4, 0, 7); ctx.fill();
      cloak(body, 9, 15, -8, 24); head();
      ctx.fillStyle = '#7a2e1d'; ctx.beginPath(); ctx.arc(0, -17, 8.6, Math.PI, 0); ctx.fill();
      ctx.fillRect(-8.6, -17, 3.4, 12); ctx.fillRect(5.2, -17, 3.4, 12);
      blade(14, 2, 0.5, 26); break;
    }
    case 'knight': {
      cloak(body, 11, 16, -8, 24);
      // tower shield
      const g = ctx.createLinearGradient(-16, -6, 2, 22);
      g.addColorStop(0, foe ? '#6e5a63' : '#7d9cc4'); g.addColorStop(1, foe ? '#46363e' : '#46648c');
      ctx.fillStyle = g; rr(ctx, -17, -7, 17, 29, 5); ctx.fill();
      ctx.strokeStyle = trim; ctx.lineWidth = 2; rr(ctx, -15, -5, 13, 25, 4); ctx.stroke();
      ctx.fillStyle = trim; ctx.beginPath(); ctx.arc(-8.5, 4, 3.6, 0, 7); ctx.fill();
      head('#e8b48c');
      ctx.fillStyle = foe ? '#4a3a42' : '#93a9c4';
      ctx.beginPath(); ctx.arc(0, -15, 9.4, Math.PI, 0); ctx.fill(); ctx.fillRect(-9.4, -15, 18.8, 4);
      ctx.fillStyle = trim; ctx.fillRect(-1.6, -27, 3.2, 9);
      pole(15, 10, 0.16, 40);
      ctx.fillStyle = '#e8eef4'; ctx.beginPath();
      ctx.moveTo(21, -31); ctx.lineTo(25, -22); ctx.lineTo(17, -22); ctx.closePath(); ctx.fill();
      break;
    }
    case 'lancer': case 'paladin': {
      // horse body
      const hg = ctx.createLinearGradient(-18, 2, 18, 24);
      hg.addColorStop(0, foe ? '#5e4a4a' : '#a9744f'); hg.addColorStop(1, foe ? '#3e2f33' : '#7d5233');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.ellipse(-1, 13, 18, 9.5, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(15, 2, 6.5, 10, 0.6, 0, 7); ctx.fill(); // neck+head
      ctx.fillRect(-15, 18, 4.4, 9); ctx.fillRect(9, 18, 4.4, 9);
      ctx.strokeStyle = foe ? '#33262b' : '#5e3d24'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(-18, 8); ctx.quadraticCurveTo(-24, 16, -21, 25); ctx.stroke();
      ctx.fillStyle = trim; ctx.fillRect(-9, 6, 13, 9); // saddle cloth
      cloak(body, 8, 11, -12, 8); head();
      if (u.cls === 'paladin') {
        ctx.fillStyle = '#f2d38a'; ctx.beginPath(); ctx.arc(0, -16, 9, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, -19, 12, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
        blade(13, -2, 0.45, 24, '#fff3cf');
      } else {
        ctx.fillStyle = '#2f5d50'; ctx.beginPath(); ctx.arc(0, -16, 8.8, Math.PI, 0); ctx.fill();
        pole(14, 4, 0.85, 38);
        ctx.fillStyle = trim; ctx.beginPath();
        ctx.moveTo(14 + Math.sin(0.85) * 38, 4 - Math.cos(0.85) * 38);
        ctx.lineTo(14 + Math.sin(0.85) * 30 - 5, 4 - Math.cos(0.85) * 30);
        ctx.lineTo(14 + Math.sin(0.85) * 30 + 3, 4 - Math.cos(0.85) * 30 + 6); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'archer': case 'ranger': {
      cloak(body, 8, 13, -8, 24); head();
      ctx.fillStyle = foe ? '#453740' : (u.cls === 'archer' ? '#5d8a4a' : '#3f5d3a');
      ctx.beginPath(); ctx.moveTo(-9, -12); ctx.quadraticCurveTo(0, -27, 9, -12);
      ctx.quadraticCurveTo(0, -16, -9, -12); ctx.fill();
      // bow
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(13, -2, 16, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,250,230,0.9)'; ctx.lineWidth = 1.2;
      const bx = 13 + Math.cos(1.25) * 16, by = Math.sin(1.25) * 16;
      ctx.beginPath(); ctx.moveTo(bx, -2 - by); ctx.lineTo(9, -2); ctx.lineTo(bx, -2 + by); ctx.stroke();
      ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(8, -2); ctx.lineTo(26, -2); ctx.stroke();
      ctx.fillStyle = trim; ctx.fillRect(-13, -6, 5, 13); // quiver
      break;
    }
    case 'mage': case 'warlock': {
      cloak(body, 9, 16, -8, 25); head('#eec39f');
      if (u.cls === 'mage') {
        ctx.fillStyle = foe ? '#4a3550' : '#7b2d8b';
        ctx.beginPath(); ctx.moveTo(-11, -16); ctx.quadraticCurveTo(2, -40, 7, -34);
        ctx.quadraticCurveTo(9, -24, 11, -16); ctx.quadraticCurveTo(0, -12, -11, -16); ctx.fill();
        ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(6, -35, 2.6, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = foe ? '#3a2c40' : '#2e2450';
        ctx.beginPath(); ctx.moveTo(-10, -13); ctx.quadraticCurveTo(-13, -28, -6, -24);
        ctx.quadraticCurveTo(-2, -20, 0, -19); ctx.quadraticCurveTo(2, -20, 6, -24);
        ctx.quadraticCurveTo(13, -28, 10, -13); ctx.quadraticCurveTo(0, -17, -10, -13); ctx.fill();
      }
      pole(14, 10, 0.1, 38);
      const og = ctx.createRadialGradient(17, -30, 1, 17, -30, 11);
      og.addColorStop(0, '#ffffff'); og.addColorStop(0.4, u.cls === 'mage' ? '#ff9e4f' : '#8ecbff');
      og.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(17, -30, 11, 0, 7); ctx.fill();
      // floating tome
      ctx.fillStyle = foe ? '#5c3a3a' : '#8b3a3a'; rr(ctx, -19, -4 + Math.sin(t * 3 + u.id) * 1.6, 10, 13, 2); ctx.fill();
      ctx.fillStyle = '#f7ead2'; rr(ctx, -17.5, -2.5 + Math.sin(t * 3 + u.id) * 1.6, 7, 10, 1.5); ctx.fill();
      break;
    }
    case 'cleric': {
      cloak(body, 9, 15, -8, 25); head();
      ctx.fillStyle = foe ? '#6e5a5a' : '#e07a5f';
      ctx.beginPath(); ctx.arc(0, -14, 10.4, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.fillRect(-10.4, -14, 3.6, 13); ctx.fillRect(6.8, -14, 3.6, 13);
      pole(14, 10, 0.08, 40);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(17, -36); ctx.lineTo(17, -24); ctx.moveTo(11.5, -31); ctx.lineTo(22.5, -31); ctx.stroke();
      ctx.fillStyle = trim; ctx.fillRect(-2.4, -2, 4.8, 12); ctx.fillRect(-5.4, 1.4, 10.8, 4);
      break;
    }
    case 'dancer': {
      // swirling veil ribbons
      ctx.strokeStyle = foe ? '#a34a5e' : '#ff8fab'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.moveTo(-4, -6 + i * 8);
        ctx.quadraticCurveTo(-24, -12 + i * 10 + Math.sin(t * 4 + i * 2) * 4, -19, 6 + i * 9);
        ctx.stroke();
      }
      cloak(body, 7, 14, -8, 24); head();
      ctx.fillStyle = '#4a2418'; ctx.beginPath(); ctx.arc(0, -17, 8.6, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.arc(8, -21, 3.6, 0, 7); ctx.fill(); // bun
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(8, -21, 1.7, 0, 7); ctx.fill();
      blade(13, 0, 0.9, 15);
      break;
    }
    case 'thief': {
      cloak(body, 8, 12, -8, 23); head('#d9a878');
      ctx.fillStyle = foe ? '#3c3040' : '#453a63';
      ctx.beginPath(); ctx.moveTo(-9.4, -11); ctx.quadraticCurveTo(0, -26, 9.4, -11);
      ctx.quadraticCurveTo(0, -15, -9.4, -11); ctx.fill();
      ctx.fillStyle = 'rgba(30,22,40,0.85)'; ctx.fillRect(-7, -12.5, 14, 3.6); // mask band
      blade(13, 1, 1.15, 14); blade(-13, 3, -1.3, 12);
      ctx.fillStyle = '#c9973f'; ctx.beginPath(); ctx.arc(9, 13, 4.4, 0, 7); ctx.fill(); // coin pouch
      break;
    }
    case 'berserker': {
      cloak(body, 12, 16, -8, 24); head('#e0a878');
      ctx.fillStyle = foe ? '#4a3436' : '#6e3b2a'; // wild hair + beard
      ctx.beginPath(); ctx.arc(0, -16, 9.6, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-7, -9); ctx.quadraticCurveTo(0, 4, 7, -9);
      ctx.quadraticCurveTo(0, -5, -7, -9); ctx.fill();
      pole(15, 8, 0.55, 34);
      ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); // great axe head
      ctx.moveTo(15 + Math.sin(0.55) * 34, 8 - Math.cos(0.55) * 34);
      ctx.quadraticCurveTo(38, -22, 34, -6); ctx.quadraticCurveTo(26, -12, 22, -16);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,205,130,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(36, -20); ctx.quadraticCurveTo(35, -12, 33, -7); ctx.stroke();
      break;
    }
    case 'engineer': {
      cloak(body, 10, 14, -8, 24); head();
      ctx.fillStyle = foe ? '#54424a' : '#8a5a2b';
      ctx.beginPath(); ctx.arc(0, -15, 9.2, Math.PI, 0); ctx.fill(); ctx.fillRect(-10, -15.5, 20, 3.4);
      ctx.fillStyle = '#5e4a33'; rr(ctx, -18, -6, 9, 16, 3); ctx.fill(); // backpack
      ctx.fillStyle = '#c9973f'; ctx.beginPath(); ctx.arc(-13.5, 0, 3, 0, 7); ctx.fill();
      pole(14, 8, 0.5, 26);
      ctx.fillStyle = '#9aa5ad'; rr(ctx, 14 + Math.sin(0.5) * 26 - 8, 8 - Math.cos(0.5) * 26 - 5, 16, 9, 2); ctx.fill();
      break;
    }
    case 'griffin': {
      // great wings behind
      for (const dir of [-1, 1]) {
        const flap = Math.sin(t * 3.2 + u.id) * 4;
        const wg = ctx.createLinearGradient(0, -18, dir * 30, 6);
        wg.addColorStop(0, foe ? '#6e5560' : '#f6bd8f'); wg.addColorStop(1, foe ? '#46363e' : '#d97b54');
        ctx.fillStyle = wg; ctx.beginPath();
        ctx.moveTo(dir * 4, -6);
        ctx.quadraticCurveTo(dir * 26, -30 - flap, dir * 33, -16 - flap);
        ctx.quadraticCurveTo(dir * 22, -12, dir * 27, -2);
        ctx.quadraticCurveTo(dir * 16, -4, dir * 18, 6);
        ctx.quadraticCurveTo(dir * 8, 2, dir * 4, 4);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = foe ? '#5e4a4a' : '#c98a5e'; // griffin body
      ctx.beginPath(); ctx.ellipse(0, 15, 15, 8.4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f7ead2';
      ctx.beginPath(); ctx.ellipse(14, 4, 6, 7.6, 0.5, 0, 7); ctx.fill(); // eagle head
      ctx.fillStyle = '#e8a13a'; ctx.beginPath();
      ctx.moveTo(19, 2); ctx.lineTo(26, 5); ctx.lineTo(18, 8); ctx.closePath(); ctx.fill();
      cloak(body, 7, 10, -14, 8); head();
      ctx.fillStyle = '#8a3b3b'; ctx.beginPath(); ctx.arc(0, -17, 8.6, Math.PI, 0); ctx.fill();
      pole(13, 0, 0.8, 32);
      break;
    }
    default: cloak(body, 9, 14, -8, 24); head();
  }
  // team sash
  ctx.fillStyle = foe ? '#e2483d' : '#ffd166';
  ctx.save(); ctx.rotate(-0.5); ctx.fillRect(-11, -1, 22, 4.2); ctx.restore();
  ctx.restore();
}

function drawTile(ctx, G, x, y, t) {
  const { px, py } = tileXY(x, y);
  const ch = MISSIONS[G.mission].map[y][x];
  const [c1, c2] = TILE_COLORS[ch];
  const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
  // brush strokes
  ctx.globalAlpha = 0.16; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const sx = px + 6 + hash(x * 31 + y * 57 + i * 7) * 46;
    const sy = py + 8 + hash(x * 17 + y * 41 + i * 11) * 46;
    ctx.strokeStyle = i % 2 ? '#ffffff' : '#1d2b1a'; ctx.lineWidth = 3 + hash(i + x) * 3;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + 12, sy - 4, sx + 24, sy + (hash(i * 3 + y) - 0.5) * 8); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const cx = px + 32, cy = py + 32;
  if (ch === '.' || ch === 'V') {
    ctx.strokeStyle = 'rgba(46,90,40,0.55)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const gx = px + 8 + hash(x * 13 + y * 29 + i * 17) * 48;
      const gy = py + 14 + hash(x * 7 + y * 19 + i * 23) * 42;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 8); ctx.stroke();
    }
    const petals = ['#ffd6e0', '#fff3b0', '#ffffff'];
    for (let i = 0; i < 3; i++) {
      if (hash(x * 41 + y * 3 + i * 31) < 0.45) continue;
      ctx.fillStyle = petals[i % 3];
      ctx.beginPath();
      ctx.arc(px + 10 + hash(i * 7 + x) * 44, py + 10 + hash(i * 11 + y) * 44, 2.4, 0, 7); ctx.fill();
    }
  }
  if (ch === 'F') {
    for (const [ox, oy, s] of [[-14, 6, 0.8], [12, 2, 1], [0, 14, 0.7]]) {
      ctx.fillStyle = '#5e3d24'; ctx.fillRect(cx + ox - 2.4, cy + oy + 8 * s, 4.8, 10 * s);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ['#2f5d3a', '#3a7048', '#47855a'][i];
        ctx.beginPath();
        ctx.moveTo(cx + ox - (15 - i * 3.4) * s, cy + oy + (12 - i * 8) * s);
        ctx.lineTo(cx + ox, cy + oy - (16 - i * 2) * s);
        ctx.lineTo(cx + ox + (15 - i * 3.4) * s, cy + oy + (12 - i * 8) * s);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,205,130,0.5)';
      ctx.beginPath(); ctx.moveTo(cx + ox, cy + oy - 16 * s);
      ctx.lineTo(cx + ox + 9 * s, cy + oy + 2 * s); ctx.lineTo(cx + ox + 2 * s, cy + oy); ctx.fill();
    }
  } else if (ch === 'M' || ch === '#') {
    ctx.fillStyle = ch === '#' ? '#4c3f37' : '#8d7f73';
    ctx.beginPath(); ctx.moveTo(cx - 26, cy + 22); ctx.lineTo(cx - 4, cy - 24);
    ctx.lineTo(cx + 12, cy - 6); ctx.lineTo(cx + 24, cy + 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,220,0.85)';
    ctx.beginPath(); ctx.moveTo(cx - 11, cy - 12); ctx.lineTo(cx - 4, cy - 24);
    ctx.lineTo(cx + 3, cy - 13); ctx.quadraticCurveTo(cx - 4, cy - 8, cx - 11, cy - 12); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,120,0.35)';
    ctx.beginPath(); ctx.moveTo(cx - 4, cy - 24); ctx.lineTo(cx + 12, cy - 6);
    ctx.lineTo(cx + 24, cy + 22); ctx.lineTo(cx + 6, cy + 22); ctx.closePath(); ctx.fill();
  } else if (ch === 'W') {
    ctx.strokeStyle = 'rgba(220,245,255,0.75)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 17, off = Math.sin(t * 2 + x + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy); ctx.quadraticCurveTo(px + 20 + off, wy - 5, px + 32 + off, wy);
      ctx.quadraticCurveTo(px + 44 + off, wy + 5, px + 56 + off, wy); ctx.stroke();
    }
  } else if (ch === 'B') {
    ctx.fillStyle = '#a87c4c'; ctx.fillRect(px + 3, py + 8, TILE - 6, TILE - 16);
    ctx.strokeStyle = '#7a5630'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(px + 8 + i * 12, py + 8); ctx.lineTo(px + 8 + i * 12, py + TILE - 8); ctx.stroke();
    }
    ctx.fillStyle = '#8a6538'; ctx.fillRect(px + 3, py + 6, TILE - 6, 5); ctx.fillRect(px + 3, py + TILE - 11, TILE - 6, 5);
  } else if (ch === 'T' || ch === 'S') {
    ctx.fillStyle = ch === 'S' ? '#c98a4b' : '#a3937a';
    ctx.fillRect(px + 8, py + 20, TILE - 16, TILE - 24);
    ctx.fillStyle = ch === 'S' ? '#a86f36' : '#857453';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 12.5, py + 13, 8, 9);
    ctx.strokeStyle = 'rgba(90,70,50,0.45)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(px + 9, py + 30 + i * 10); ctx.lineTo(px + TILE - 9, py + 30 + i * 10); ctx.stroke();
    }
    ctx.fillStyle = '#5e4630'; rr(ctx, cx - 7, py + 38, 14, 22, 6); ctx.fill();
    if (ch === 'S') {
      const fg = ctx.createRadialGradient(cx, py + 12, 1, cx, py + 12, 15);
      fg.addColorStop(0, '#fff3cf'); fg.addColorStop(0.4, '#ffb703'); fg.addColorStop(1, 'rgba(255,140,0,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(cx, py + 12, 15, 0, 7); ctx.fill();
    }
  } else if (ch === 'V') {
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(cx - 17, cy - 2, 34, 24);
    ctx.fillStyle = '#b0503c'; ctx.beginPath();
    ctx.moveTo(cx - 21, cy - 2); ctx.lineTo(cx, cy - 20); ctx.lineTo(cx + 21, cy - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98c'; ctx.fillRect(cx - 12, cy + 5, 7, 7); ctx.fillRect(cx + 5, cy + 5, 7, 7);
    ctx.fillStyle = '#6e4a2a'; ctx.fillRect(cx - 3.4, cy + 8, 6.8, 14);
  }
  ctx.strokeStyle = 'rgba(43,32,52,0.4)'; ctx.lineWidth = 1.4;
  ctx.strokeRect(px + 0.7, py + 0.7, TILE - 1.4, TILE - 1.4);
}

function drawBanner(ctx, b, t) {
  const { px, py } = tileXY(b.x, b.y);
  const cx = px + 48, base = py + 58;
  // aura ring
  ctx.strokeStyle = b.side === 'ally' ? 'rgba(255,209,102,0.55)' : 'rgba(255,90,90,0.55)';
  ctx.lineWidth = 3; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 22;
  ctx.beginPath();
  ctx.moveTo(px + 32, py + 32 - TILE * 2.5); ctx.lineTo(px + 32 + TILE * 2.5, py + 32);
  ctx.lineTo(px + 32, py + 32 + TILE * 2.5); ctx.lineTo(px + 32 - TILE * 2.5, py + 32);
  ctx.closePath(); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#5e3d24'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, base); ctx.lineTo(cx, base - 68); ctx.stroke();
  const wave = Math.sin(t * 5 + b.x) * 3.4;
  const g = ctx.createLinearGradient(cx, base - 68, cx + 42, base - 40);
  g.addColorStop(0, b.side === 'ally' ? '#f0563d' : '#8e2434');
  g.addColorStop(1, b.side === 'ally' ? '#c22e2e' : '#5e1626');
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(cx, base - 68);
  ctx.quadraticCurveTo(cx + 22, base - 71 + wave, cx + 42, base - 61 + wave);
  ctx.quadraticCurveTo(cx + 22, base - 53 + wave * 0.5, cx, base - 46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cx + 13, base - 58 + wave * 0.6, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cx, base - 71, 4, 0, 7); ctx.fill();
}

function statusPip(ctx, cx, cy, color, letter) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, letter, cx, cy + 0.5, 10.5, '#ffffff', 'center');
}
function hpBar(ctx, u, px, py) {
  const w = 46, frac = Math.max(0, u.hp / u.maxhp);
  ctx.fillStyle = 'rgba(25,18,36,0.75)'; rr(ctx, px - w / 2, py, w, 8, 4); ctx.fill();
  const g = ctx.createLinearGradient(px - w / 2, py, px + w / 2, py);
  if (u.side === 'ally') { g.addColorStop(0, '#57cc99'); g.addColorStop(1, '#2a9d8f'); }
  else { g.addColorStop(0, '#ff8fa3'); g.addColorStop(1, '#e2483d'); }
  if (frac > 0) { rr(ctx, px - w / 2 + 1.4, py + 1.4, (w - 2.8) * frac, 5.2, 2.6); ctx.fillStyle = g; ctx.fill(); }
  text(ctx, u.hp + '', px, py + 4, 11.5, '#ffffff', 'center');
}

function drawBoard(ctx, G, ui, t) {
  // gilt frame
  ctx.save();
  ctx.shadowColor = 'rgba(15,8,25,0.7)'; ctx.shadowBlur = 26;
  ctx.fillStyle = '#33243f'; rr(ctx, BX - 10, BY - 10, W * TILE + 20, H * TILE + 20, 16); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 2.6;
  rr(ctx, BX - 10, BY - 10, W * TILE + 20, H * TILE + 20, 16); ctx.stroke();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) drawTile(ctx, G, x, y, t);

  const m = MISSIONS[G.mission];
  // objective marker
  const obj = m.seize || m.escape;
  if (obj) {
    const { px, py } = tileXY(obj[0], obj[1]);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(px + 32, py + 32, 24 + Math.sin(t * 4) * 3, 0, 7); ctx.stroke();
    text(ctx, m.seize ? 'SEIZE' : 'ESCAPE', px + 32, py + 10, 13, '#ffd166', 'center');
  }
  // movement overlay (brushy blue) + attack overlay (red rim)
  if (ui.reach) {
    for (const v of ui.reach.values()) {
      const { px, py } = tileXY(v.x, v.y);
      ctx.fillStyle = 'rgba(72,150,255,0.34)';
      rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(160,205,255,0.8)'; ctx.lineWidth = 1.6;
      rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 9); ctx.stroke();
    }
  }
  if (ui.path && ui.path.length > 1) {
    ctx.fillStyle = '#ffffff';
    for (const p of ui.path) {
      const { px, py } = tileXY(p.x, p.y);
      ctx.beginPath(); ctx.arc(px + 32, py + 32, 4.6, 0, 7); ctx.fill();
    }
  }
  if (ui.attackTiles) {
    for (const v of ui.attackTiles) {
      const foe = unitAt(G, v.x, v.y);
      if (!foe || foe.side === 'ally') continue;
      const { px, py } = tileXY(v.x, v.y);
      ctx.strokeStyle = 'rgba(255,70,70,0.95)'; ctx.lineWidth = 3.2;
      rr(ctx, px + 4, py + 4, TILE - 8, TILE - 8, 10); ctx.stroke();
      ctx.fillStyle = 'rgba(255,60,60,0.16)'; rr(ctx, px + 4, py + 4, TILE - 8, TILE - 8, 10); ctx.fill();
    }
  }
  for (const b of G.planted) drawBanner(ctx, b, t);

  const cur = currentUnit(G);
  const sorted = [...G.units].filter(u => u.alive).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const { px, py } = tileXY(u.x, u.y);
    const cx = px + 32, cy = py + 34;
    if (u === cur && G.screen === 'battle') {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.ellipse(cx, py + 57, 25, 8, 0, 0, 7); ctx.stroke();
      const bounce = Math.abs(Math.sin(t * 5)) * 6;
      ctx.fillStyle = '#ffd166'; ctx.beginPath();
      ctx.moveTo(cx - 8, py - 8 - bounce); ctx.lineTo(cx + 8, py - 8 - bounce);
      ctx.lineTo(cx, py + 3 - bounce); ctx.closePath(); ctx.fill();
    }
    if (bannerAura(G, u)) {
      ctx.fillStyle = 'rgba(255,209,102,0.20)';
      ctx.beginPath(); ctx.ellipse(cx, py + 56, 24, 7.4, 0, 0, 7); ctx.fill();
    }
    drawUnitFigure(ctx, u, cx, cy, 1.04, t, { idle: true, dim: u.acted && u !== cur });
    hpBar(ctx, u, cx, py + TILE - 11);
    // level + boss crown + status pips
    ctx.fillStyle = 'rgba(25,18,36,0.8)'; rr(ctx, px + 2, py + 2, 34, 18, 7); ctx.fill();
    text(ctx, 'Lv' + u.lvl, px + 19, py + 11.5, 12.5, '#ffe9b8', 'center');
    if (u.boss) text(ctx, '♛', px + TILE - 11, py + 12, 19, '#ffd166', 'center');
    let pip = 0;
    if (u.status.burn) { statusPip(ctx, px + 12 + pip * 16, py + 30, '#e2483d', 'B'); pip++; }
    if (u.status.root) { statusPip(ctx, px + 12 + pip * 16, py + 30, '#2a9d8f', 'R'); pip++; }
    if (u.cd === 0 && u.side === 'ally') {
      ctx.fillStyle = '#c77dff'; ctx.beginPath(); ctx.arc(px + TILE - 10, py + 30, 4.6, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
  for (const b of G.planted) drawBanner(ctx, b, t);
  // effects
  for (const e of G.effects) {
    const { px, py } = tileXY(e.x, e.y), cx = px + 32, cy = py + 32, k = e.t;
    if (e.kind === 'slash') {
      ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 22 + k * 10, cy - 24); ctx.lineTo(cx + 14 + k * 10, cy + 22); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,170,60,' + (1 - k) + ')'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(cx - 16 + k * 10, cy - 26); ctx.lineTo(cx + 20 + k * 10, cy + 18); ctx.stroke();
    } else if (e.kind === 'nova') {
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 90 * k + 10);
      g.addColorStop(0, 'rgba(255,243,207,' + (0.9 - k * 0.8) + ')');
      g.addColorStop(0.5, 'rgba(255,140,50,' + (0.65 - k * 0.6) + ')');
      g.addColorStop(1, 'rgba(200,50,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 90 * k + 10, 0, 7); ctx.fill();
    } else if (e.kind === 'heal') {
      ctx.fillStyle = 'rgba(149,213,178,' + (1 - k) + ')';
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + k * 2;
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 20, cy + 16 - k * 44 + Math.sin(a) * 6, 3.4, 0, 7); ctx.fill();
      }
    }
  }
  // floating combat text
  for (const f of G.floaters) {
    const { px, py } = tileXY(f.x, f.y);
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - f.t * 0.75);
    ctx.font = '700 ' + (f.text.length > 9 ? 17 : 21) + 'px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4.4; ctx.strokeStyle = 'rgba(30,18,40,0.85)';
    const fy = py + 6 - f.t * 34;
    ctx.strokeText(f.text, px + 32, fy); ctx.fillStyle = f.color; ctx.fillText(f.text, px + 32, fy);
    ctx.restore();
  }
}

function drawTurnStrip(ctx, G, t) {
  panel(ctx, 16, 10, 904, 72, 0.94);
  text(ctx, 'EMBERBANNER', 38, 30, 21, '#8a2e2e');
  const m = MISSIONS[G.mission];
  text(ctx, 'Mission ' + (G.mission + 1) + '/12 · ' + m.name, 38, 56, 15.5, '#6b4a26', 'left', 500);
  // initiative chips
  const cur = currentUnit(G);
  const order = G.queue.filter(u => u.alive);
  const startX = 292, chipW = Math.min(42, 428 / Math.max(1, order.length));
  order.forEach((u, i) => {
    const x = startX + i * chipW, y = 14;
    const isCur = u === cur, done = u.acted;
    ctx.fillStyle = isCur ? '#ffd166' : u.side === 'ally' ? '#dcefe2' : '#f3d9d9';
    if (done) ctx.fillStyle = '#cfc4ae';
    rr(ctx, x, y, chipW - 4, 40, 9); ctx.fill();
    ctx.strokeStyle = isCur ? '#b02e2e' : '#a88a5a'; ctx.lineWidth = isCur ? 3 : 1.6; ctx.stroke();
    ctx.save(); ctx.beginPath(); rr(ctx, x, y, chipW - 4, 40, 9); ctx.clip();
    drawUnitFigure(ctx, u, x + (chipW - 4) / 2, y + 27, 0.48, t, { dim: done });
    ctx.restore();
    if (isCur) text(ctx, '▼', x + (chipW - 4) / 2, y - 2, 13, '#b02e2e', 'center');
  });
  text(ctx, 'TURN ORDER →', startX + 214, 66, 11.5, '#6b4a26', 'center', 600);
  text(ctx, 'Round ' + G.round, 902, 30, 19, '#8a2e2e', 'right');
  text(ctx, objectiveText(G), 902, 56, 14.5, '#6b4a26', 'right', 500);
}
export function objectiveText(G) {
  const m = MISSIONS[G.mission];
  return { rout: 'Rout every foe', boss: 'Defeat commander ♛',
    defend: 'Hold ' + m.rounds + ' rounds (now ' + Math.min(G.round, m.rounds) + ')',
    seize: 'Seize the marked tile', escape: 'Sera: reach ESCAPE' }[m.objective];
}

function unitCard(ctx, G, u, x, y, w) {
  const c = CLASSES[u.cls];
  ctx.fillStyle = u.side === 'ally' ? 'rgba(42,157,143,0.14)' : 'rgba(226,72,61,0.14)';
  rr(ctx, x, y, w, 86, 11); ctx.fill();
  ctx.strokeStyle = u.side === 'ally' ? '#2a9d8f' : '#c0392b'; ctx.lineWidth = 1.8; ctx.stroke();
  drawUnitFigure(ctx, u, x + 34, y + 48, 0.8, 0, {});
  textFit(ctx, u.name, x + 66, y + 18, 20, '#4a2f18', 'left', 700, w - 82);
  textFit(ctx, (u.promoted ? c.promo : c.name) + ' · Lv' + u.lvl + ' · ' + c.affinity,
    x + 66, y + 39, 13.5, '#7a5a33', 'left', 500, w - 82);
  textFit(ctx, 'HP ' + u.hp + '/' + u.maxhp + ' ATK ' + effAtk(G, u) + ' DEF ' + effDef(G, u) +
    ' SPD ' + u.spd + ' MOV ' + u.mov, x + 66, y + 58, 12.5, '#4a2f18', 'left', 600, w - 82);
  textFit(ctx, itemById(u.weapon).name + (u.charm ? ' · ' + itemById(u.charm).name : '') +
    '  ·  ' + c.skill.name + (u.cd ? ' (' + u.cd + ')' : ' ready'),
    x + 66, y + 76, 12.5, '#7a5a33', 'left', 500, w - 82);
}

function drawSidePanel(ctx, G, ui, t) {
  const x = 940, w = 324;
  panel(ctx, x, 10, w, 700, 0.96);
  const cur = currentUnit(G);
  text(ctx, '⚑ Banners ' + G.bannersLeft + '   Gold ' + G.gold + 'g', x + 20, 34, 18, '#8a2e2e');
  text(ctx, G.permadeath ? 'PERMADEATH' : 'Casual', x + w - 20, 34, 14, '#7a5a33', 'right', 500);
  let y = 52;
  if (cur) { unitCard(ctx, G, cur, x + 18, y, w - 36); y += 96; }
  if (ui.hoverUnit && ui.hoverUnit !== cur) { unitCard(ctx, G, ui.hoverUnit, x + 18, y, w - 36); y += 96; }
  else if (ui.hoverTile) {
    const terr = terrainAt(G, ui.hoverTile.x, ui.hoverTile.y);
    text(ctx, terr.name, x + 20, y + 12, 17, '#4a2f18');
    text(ctx, (terr.avoid ? 'Avoid +' + terr.avoid + '  ' : '') + (terr.def ? 'DEF +' + terr.def + '  ' : '') +
      (terr.heal ? 'Heals ' + terr.heal + '/turn' : terr.move >= 99 ? 'Impassable' : 'Move cost ' + terr.move),
      x + 20, y + 34, 13.5, '#7a5a33', 'left', 500);
    y += 52;
  }
  // forecast / actions / hint zone
  if (G.mode === 'forecast' && G.forecast) {
    const f = G.forecast, att = cur, def = f.target;
    ctx.fillStyle = 'rgba(138,46,46,0.10)'; rr(ctx, x + 18, y, w - 36, 178, 12); ctx.fill();
    ctx.strokeStyle = '#b02e2e'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '⚔ FORECAST', x + w / 2, y + 20, 19, '#8a2e2e', 'center');
    text(ctx, att.name + '  →  ' + def.name, x + w / 2, y + 44, 17, '#4a2f18', 'center');
    const rows = [
      ['Damage', f.dmg + (f.kills ? '  ☠ KILL' : '')], ['Hit', f.hit + '%'], ['Crit', f.crit + '%'],
      ['Counter', f.counter ? f.counter.dmg + ' dmg · ' + f.counter.hit + '%' : 'none'],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, x + 34, y + 70 + i * 24, 15.5, '#7a5a33', 'left', 500);
      text(ctx, v, x + w - 34, y + 70 + i * 24, 16.5, k === 'Damage' && f.kills ? '#b02e2e' : '#4a2f18', 'right');
    });
    const notes = [];
    if (f.flank) notes.push('Flank +' + f.flank * 10 + ' hit');
    if (f.affinity > 0) notes.push('Affinity advantage +2');
    if (f.affinity < 0) notes.push('Affinity disadvantage −2');
    if (bannerAura(G, att)) notes.push('Banner aura +2 ATK');
    if (notes.length) textFit(ctx, notes.join(' · '), x + w / 2, y + 70 + 4 * 24, 13, '#1f6a4e', 'center', 600, w - 64);
    button(ctx, ui, x + 18, y + 188, 140, 46, 'Enter · STRIKE!', 'confirmAttack', { primary: true, size: 17 });
    button(ctx, ui, x + w - 158, y + 188, 140, 46, 'Esc · Back', 'cancelForecast');
    y += 246;
  } else if (G.mode === 'menu' && cur && cur.side === 'ally') {
    const c = CLASSES[cur.cls];
    const foesInRange = ui.attackTiles && ui.attackTiles.some(v => {
      const u = unitAt(G, v.x, v.y); return u && u.side === 'foe';
    });
    button(ctx, ui, x + 18, y, w - 36, 48, '1 · Attack', 'menuAttack',
      { primary: !!foesInRange, disabled: !foesInRange, sub: foesInRange ? 'choose a foe in red' : 'no foe in range' });
    y += 56;
    button(ctx, ui, x + 18, y, w - 36, 48, '2 · ' + c.skill.name, 'menuSkill',
      { disabled: cur.cd > 0, sub: cur.cd > 0 ? 'ready in ' + cur.cd + ' rounds' : c.skill.text });
    y += 56;
    button(ctx, ui, x + 18, y, (w - 44) / 2, 48, '3 · Banner', 'menuBanner',
      { disabled: G.bannersLeft <= 0, sub: G.bannersLeft + ' left · aura +2' });
    button(ctx, ui, x + 26 + (w - 44) / 2, y, (w - 44) / 2, 48, '4 · Draught', 'menuItem',
      { sub: 'heal & buffs' });
    y += 56;
    button(ctx, ui, x + 18, y, w - 36, 44, '5 · Wait  (end turn)', 'menuWait');
    y += 54;
  } else if (G.mode === 'item' && cur) {
    text(ctx, 'Choose a draught', x + w / 2, y + 14, 18, '#8a2e2e', 'center'); y += 34;
    for (const it of ITEMS.filter(i => i.kind === 'draught')) {
      const n = G.inventory[it.id] || 0;
      button(ctx, ui, x + 18, y, w - 36, 42, it.name + '  ×' + n, 'useItem:' + it.id,
        { disabled: n <= 0, sub: it.text, size: 16 });
      y += 48;
    }
    button(ctx, ui, x + 18, y, w - 36, 42, 'Back', 'menuBack'); y += 52;
  } else if (cur && cur.side === 'foe') {
    text(ctx, '☠ ' + cur.name + ' is moving…', x + w / 2, y + 22, 18, '#8a2e2e', 'center');
    y += 52;
  } else if (cur) {
    text(ctx, 'Click a blue tile to move ' + cur.name + ',', x + 20, y + 14, 15.5, '#6b4a26', 'left', 500);
    text(ctx, 'or click ' + cur.name + ' to act in place.', x + 20, y + 36, 15.5, '#6b4a26', 'left', 500);
    y += 56;
  }
  // objective progress fills the panel instead of dead space
  if (y < 548) {
    const foesLeft = G.units.filter(u => u.side === 'foe' && u.alive).length;
    const alliesUp = G.units.filter(u => u.side === 'ally' && u.alive).length;
    const cardY = y + 10, cardH = Math.min(118, 572 - cardY);
    if (cardH > 62) {
      ctx.fillStyle = 'rgba(138,90,43,0.10)'; rr(ctx, x + 18, cardY, w - 36, cardH, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(138,90,43,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
      text(ctx, 'Objective', x + 34, cardY + 22, 15, '#8a5a1d', 'left', 600);
      text(ctx, objectiveText(G), x + w - 34, cardY + 22, 15.5, '#4a2f18', 'right');
      text(ctx, 'Foes standing', x + 34, cardY + 50, 14.5, '#7a5a33', 'left', 500);
      text(ctx, '' + foesLeft, x + w - 34, cardY + 50, 15.5, '#b02e2e', 'right');
      if (cardH > 92) {
        text(ctx, 'Company standing', x + 34, cardY + 78, 14.5, '#7a5a33', 'left', 500);
        text(ctx, '' + alliesUp, x + w - 34, cardY + 78, 15.5, '#1f6a4e', 'right');
        text(ctx, 'Banners in hand', x + 34, cardY + 104, 14.5, '#7a5a33', 'left', 500);
        text(ctx, '' + G.bannersLeft, x + w - 34, cardY + 104, 15.5, '#4a2f18', 'right');
      }
    }
  }
  // battle log
  const logY = 596;
  ctx.strokeStyle = 'rgba(138,90,43,0.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x + 18, logY - 14); ctx.lineTo(x + w - 18, logY - 14); ctx.stroke();
  G.log.slice(-4).forEach((line, i) => {
    text(ctx, line.length > 44 ? line.slice(0, 43) + '…' : line, x + 20, logY + i * 21, 13, '#6b4a26', 'left', 500);
  });
  button(ctx, ui, x + 18, 668, 90, 34, ui.muted ? 'Sound off' : 'Sound on', 'mute', { size: 13.5 });
  button(ctx, ui, x + 116, 668, 90, 34, '? Help', 'help', { size: 15 });
  button(ctx, ui, x + 214, 668, 92, 34, '☰ Menu', 'toTitle', { size: 15 });
}

function drawTitle(ctx, G, ui, t) {
  paintSky(ctx, t);
  // valley floor + village silhouettes
  ctx.fillStyle = '#241a33';
  ctx.beginPath(); ctx.moveTo(0, 720); ctx.lineTo(0, 560);
  ctx.quadraticCurveTo(420, 500, 820, 556); ctx.quadraticCurveTo(1100, 590, 1280, 548);
  ctx.lineTo(1280, 720); ctx.fill();
  for (let i = 0; i < 9; i++) {
    const hx = 60 + i * 140 + hash(i * 7) * 40, hy = 596 + hash(i * 3) * 20, s = 0.8 + hash(i) * 0.5;
    ctx.fillStyle = '#1b1229';
    ctx.fillRect(hx, hy, 54 * s, 40 * s);
    ctx.beginPath(); ctx.moveTo(hx - 6 * s, hy); ctx.lineTo(hx + 27 * s, hy - 26 * s);
    ctx.lineTo(hx + 60 * s, hy); ctx.fill();
    ctx.fillStyle = 'rgba(255,205,110,0.95)';
    ctx.fillRect(hx + 12 * s, hy + 14 * s, 8 * s, 9 * s);
    ctx.fillRect(hx + 34 * s, hy + 14 * s, 8 * s, 9 * s);
  }
  // hero line with the great banner
  const fake = (cls, name) => ({ cls, name, side: 'ally', id: cls.length * 3, lvl: 5, hp: 1, maxhp: 1, status: {} });
  const line = ['knight', 'archer', 'bannerlord', 'mage', 'griffin'];
  line.forEach((cls, i) => {
    drawUnitFigure(ctx, fake(cls), 880 + (i - 2) * 118, 478, cls === 'griffin' ? 1.78 : 1.9, t, { idle: true });
  });
  ctx.font = '800 84px Cinzel, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  try { ctx.letterSpacing = '3px'; } catch (e) {}
  ctx.strokeStyle = 'rgba(90,30,30,0.65)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.strokeText('EMBERBANNER', 70, 118);
  ctx.fillStyle = '#fff3d6'; ctx.fillText('EMBERBANNER', 70, 118);
  try { ctx.letterSpacing = '0px'; } catch (e) {}
  text(ctx, 'every banner you plant turns the tide', 70, 178, 30, '#ffd9a0', 'left', 600);
  text(ctx, '14 classes · 12 missions · 36 arms & charms · 49 named foes', 70, 222, 21, '#f7ead2', 'left', 600);
  text(ctx, 'terrain, affinity, flanking, promotions — and a forecast before every strike', 70, 252, 18, '#e8cfae', 'left', 500);
  panel(ctx, 70, 280, 470, 360, 0.95);
  let y = 312;
  for (const line2 of LORE) { y = wrap(ctx, line2, 100, y, 410, 15.5, '#5a3d20', 21); }
  button(ctx, ui, 100, 532, 410, 50, '⚑  New Campaign', 'newCampaign', { primary: true, size: 23 });
  button(ctx, ui, 100, 590, 198, 42, ui.permadeath ? '☠ Permadeath: ON' : 'Casual: fallen return', 'togglePerma', { size: 15 });
  button(ctx, ui, 312, 590, 198, 42, '? How to play', 'help', { size: 16 });
  if (ui.hasSave) button(ctx, ui, 880, 588, 330, 52, 'Continue campaign →', 'continue', { primary: true, size: 21 });
  text(ctx, 'Mouse + keyboard · Enter new campaign · C continue · H help · P permadeath', 640, 694, 15, 'rgba(247,234,210,0.85)', 'center', 500);
}

function drawIntro(ctx, G, ui, t) {
  paintSky(ctx, t); drawBoard(ctx, G, { ...ui, reach: null, attackTiles: null, path: null }, t);
  ctx.fillStyle = 'rgba(26,16,40,0.55)'; ctx.fillRect(0, 0, 1280, 720);
  const m = MISSIONS[G.mission];
  const marching = new Set(G.units.filter(u => u.side === 'ally').map(u => u.name));
  const slots = Math.min(m.deploy.length, G.roster.filter(u => u.alive).length);
  panel(ctx, 205, 48, 870, 624, 0.98);
  text(ctx, 'MISSION ' + (G.mission + 1) + ' OF 12', 640, 84, 16, '#8a5a1d', 'center', 600);
  text(ctx, m.name, 640, 122, 42, '#8a2e2e', 'center');
  text(ctx, 'Objective: ' + objectiveText(G) + '   ·   Reward ' + m.gold + 'g', 640, 158, 18, '#6b4a26', 'center', 600);
  wrap(ctx, m.intro, 292, 192, 696, 19, '#5a3d20', 27);
  text(ctx, 'CHOOSE YOUR COMPANY — ' + marching.size + ' OF ' + slots + ' MARCH · TAP OR ARROWS + SPACE TO SWAP',
    640, 252, 16, '#8a5a1d', 'center', 600);
  G.roster.forEach((u, i) => {
    const x = 224 + (i % 7) * 120, y = 272 + Math.floor(i / 7) * 104;
    const selected = marching.has(u.name);
    const hover = ui.hover.x >= x && ui.hover.x <= x + 112 && ui.hover.y >= y && ui.hover.y <= y + 94;
    ctx.fillStyle = selected ? 'rgba(255,209,102,0.62)' : hover ? 'rgba(255,252,244,0.82)' : 'rgba(255,252,244,0.42)';
    rr(ctx, x, y, 112, 94, 11); ctx.fill();
    ctx.strokeStyle = selected ? '#b02e2e' : '#c8ab72'; ctx.lineWidth = selected ? 3 : 1.5; ctx.stroke();
    drawUnitFigure(ctx, u, x + 56, y + 35, 0.58, t, { dim: !selected || !u.alive });
    textFit(ctx, (u.name === 'Sera' ? '⚑ ' : '') + u.name + ' · Lv' + u.lvl, x + 56, y + 68, 14.5,
      selected ? '#4a2f18' : '#7a6a4d', 'center', 700, 96);
    textFit(ctx, u.alive ? (u.promoted ? CLASSES[u.cls].promo : CLASSES[u.cls].name) : 'Fallen',
      x + 56, y + 85, 11.5, selected ? '#7a5a33' : '#998763', 'center', 500, 96);
    if (ui.deployCursor === i) {
      ctx.strokeStyle = '#2a7a5e'; ctx.lineWidth = 3.4;
      rr(ctx, x - 2, y - 2, 116, 98, 13); ctx.stroke();
    }
    if (u.alive && u.name !== 'Sera') ui.buttons.push({ x, y, w: 112, h: 94, action: 'toggleDeploy:' + u.name });
  });
  text(ctx, '⚑ Plant banners: allies within 2 tiles gain +2 ATK/DEF and heal each round.', 640, 500, 16, '#1f6a4e', 'center', 600);
  text(ctx, 'The Court will tear them down if it can reach them. Use that.', 640, 524, 16, '#1f6a4e', 'center', 600);
  button(ctx, ui, 470, 548, 340, 56, '⚔  To Battle!', 'beginBattle',
    { primary: true, size: 24, disabled: marching.size !== slots });
}

function drawSummary(ctx, G, ui, t) {
  paintSky(ctx, t); drawBoard(ctx, G, { ...ui, reach: null, attackTiles: null, path: null }, t);
  ctx.fillStyle = 'rgba(26,16,40,0.55)'; ctx.fillRect(0, 0, 1280, 720);
  const s = G.summary, win = G.result === 'win';
  panel(ctx, 340, 130, 600, 470, 0.98);
  text(ctx, win ? '⚑ VICTORY' : '☠ DEFEAT', 640, 186, 52, win ? '#2a7a5e' : '#b02e2e', 'center');
  text(ctx, s.why, 640, 232, 19, '#6b4a26', 'center', 600);
  const rows = [['Rounds fought', s.rounds], ['Foes defeated', s.kills],
    ['Gold earned', s.gold + 'g'], ['Company gold', G.gold + 'g']];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 440, 286 + i * 36, 19, '#7a5a33', 'left', 500);
    text(ctx, '' + v, 840, 286 + i * 36, 20, '#4a2f18', 'right');
  });
  let y = 286 + rows.length * 36 + 8;
  if (s.fallen.length) {
    text(ctx, (G.permadeath ? 'Lost forever: ' : 'Carried from the field: ') + s.fallen.join(', '),
      640, y, 17, '#b02e2e', 'center', 600); y += 32;
  }
  if (s.recruit) { text(ctx, '✦ ' + s.recruit, 640, y, 18, '#2a7a5e', 'center'); y += 34; }
  if (win && G.mission === 11) {
    text(ctx, 'The Ashen Crown is broken. The valley keeps its names.', 640, y, 19, '#8a2e2e', 'center');
    button(ctx, ui, 470, 516, 340, 54, '⚑ Campaign complete', 'toTitle', { primary: true, size: 21 });
  } else if (win) {
    button(ctx, ui, 470, 516, 340, 54, 'To camp & market →', 'toShop', { primary: true, size: 21 });
  } else {
    button(ctx, ui, 400, 516, 220, 54, 'Retry mission', 'retry', { primary: true, size: 20 });
    button(ctx, ui, 640, 516, 220, 54, 'Abandon', 'toTitle', { size: 20 });
  }
}

function drawShop(ctx, G, ui, t) {
  paintSky(ctx, t);
  panel(ctx, 30, 24, 1220, 672, 0.97);
  text(ctx, 'Camp & Market', 64, 64, 34, '#8a2e2e');
  text(ctx, 'Mission ' + (G.cleared + 1) + ' awaits · Gold ' + G.gold + 'g · ⚑ banners ' + G.banners,
    1216, 64, 19, '#6b4a26', 'right', 600);
  // roster column
  text(ctx, 'COMPANY — click to select, then buy to equip', 64, 102, 15, '#8a5a1d', 'left', 600);
  G.roster.forEach((u, i) => {
    const x = 54 + (i % 2) * 296, y = 118 + Math.floor(i / 2) * 76;
    const sel = ui.shopSel === u;
    ctx.fillStyle = sel ? 'rgba(255,209,102,0.5)' : 'rgba(255,252,244,0.55)';
    rr(ctx, x, y, 286, 68, 11); ctx.fill();
    ctx.strokeStyle = sel ? '#b02e2e' : '#c8ab72'; ctx.lineWidth = sel ? 3 : 1.6; ctx.stroke();
    drawUnitFigure(ctx, u, x + 30, y + 40, 0.66, t, {});
    textFit(ctx, u.name + ' · Lv' + u.lvl, x + 58, y + 18, 17, '#4a2f18', 'left', 700, u.lvl >= 10 && !u.promoted ? 128 : 212);
    textFit(ctx, (u.promoted ? CLASSES[u.cls].promo : CLASSES[u.cls].name) + ' · HP ' + u.hp + '/' + u.maxhp,
      x + 58, y + 39, 13, '#7a5a33', 'left', 500, 212);
    textFit(ctx, itemById(u.weapon).name + (u.charm ? ' · ' + itemById(u.charm).name : ''),
      x + 58, y + 57, 12.5, '#7a5a33', 'left', 500, 212);
    ui.buttons.push({ x, y, w: 286, h: 68, action: 'shopSel:' + u.id });
    if (u.lvl >= 10 && !u.promoted) {
      button(ctx, ui, x + 196, y + 8, 82, 26, 'PROMOTE', 'promote:' + u.id, { primary: true, size: 13 });
    }
  });
  // market grid
  const mx = 652;
  text(ctx, 'MARKET — 36 arms, charms & draughts', mx, 102, 15, '#8a5a1d', 'left', 600);
  const sel = ui.shopSel;
  ITEMS.forEach((it, i) => {
    const x = mx + (i % 3) * 184, y = 118 + Math.floor(i / 3) * 42;
    const owned = it.kind === 'draught' ? (G.inventory[it.id] || 0) : 0;
    const fits = sel && (it.kind === 'charm' || it.kind === 'draught' || it.kind === CLASSES[sel.cls].weapon);
    const afford = G.gold >= it.price;
    const label = it.name + (owned ? ' ×' + owned : '');
    const sub = it.kind === 'charm' || it.kind === 'draught' ? it.text + ' · ' + it.price + 'g'
      : 'Mt ' + it.might + ' Hit ' + it.hit + ' Crit ' + it.crit + ' · ' + it.price + 'g';
    button(ctx, ui, x, y, 176, 38, label, 'buy:' + it.id,
      { disabled: !fits || !afford || it.price === 0, sub, size: 13.5 });
  });
  button(ctx, ui, 652, 632, 252, 48, '⚑ +1 banner charge · 500g', 'buyBanner', { disabled: G.gold < 500, size: 16 });
  button(ctx, ui, 920, 632, 276, 48, 'Next mission →', 'nextMission', { primary: true, size: 20 });
  text(ctx, ui.shopMsg || 'Weapons equip to the selected hero. Charms are passive. Draughts are used in battle.',
    64, 656, 15, '#6b4a26', 'left', 500);
}

function drawHelp(ctx, G, ui) {
  ctx.fillStyle = 'rgba(26,16,40,0.72)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 240, 60, 800, 600, 0.98);
  text(ctx, 'How to play EMBERBANNER', 640, 104, 32, '#8a2e2e', 'center');
  const lines = [
    ['Turn order', 'Every unit acts once per round, fastest first — see the strip at the top.'],
    ['Move & act', 'Click a blue tile to move, then Attack, use a Skill, plant a Banner, drink a Draught, or Wait.'],
    ['Forecast', 'Before any strike you see damage, hit, crit and the counter. No blind swings.'],
    ['Banners ⚑', 'Allies within 2 tiles of your banner: +2 ATK/DEF and heal 3 each round.'],
    ['', 'Foes who end their move on your banner tear it down — bait them with it.'],
    ['Terrain', 'Pinewood +20 avoid · Crag +25 avoid/+2 DEF · Fort heals · River blocks all but griffins.'],
    ['Affinity', 'Ember beats Gale, Gale beats Tide, Tide beats Ember (+2 damage).'],
    ['Flanking', 'Each ally beside your target adds +10 hit. Surround the big ones.'],
    ['Misses', 'The game tells you why: forest cover, too fast, a clean dodge.'],
    ['Growth', 'Kills grant EXP. At level 10, promote in camp for a stronger class form.'],
    ['Permadeath', 'Optional. Fallen heroes are gone for good. Sera falling ends the mission either way.'],
    ['Keys', 'Arrows/WASD cursor · 1–5 actions · Enter confirm · Esc back · M mute.'],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, 300, 152 + i * 36, 17, '#8a2e2e', 'left');
    text(ctx, v, 452, 152 + i * 36, 16, '#5a3d20', 'left', 500);
  });
  button(ctx, ui, 520, 592, 240, 48, 'Back to battle', 'closeHelp', { primary: true, size: 19 });
}

export function drawAll(ctx, G, ui, t) {
  ui.buttons = [];
  if (G.screen === 'title') drawTitle(ctx, G, ui, t);
  else if (G.screen === 'intro') drawIntro(ctx, G, ui, t);
  else if (G.screen === 'summary') drawSummary(ctx, G, ui, t);
  else if (G.screen === 'shop') drawShop(ctx, G, ui, t);
  else {
    paintSky(ctx, t);
    drawTurnStrip(ctx, G, t);
    drawBoard(ctx, G, ui, t);
    drawSidePanel(ctx, G, ui, t);
    text(ctx, 'Click blue tile = move · red foe = forecast · ⚑ banner aura heals & strengthens · hover any unit/tile for details',
      24, 696, 14.5, 'rgba(247,234,210,0.92)', 'left', 500);
    // keyboard cursor
    if (ui.cursor) {
      const { px, py } = tileXY(ui.cursor.x, ui.cursor.y);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
      rr(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 9); ctx.stroke();
    }
  }
  if (ui.help) drawHelp(ctx, G, ui);
}
