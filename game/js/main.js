// EMBERBANNER main: screens, input (mouse + keyboard), turn flow, enemy pacing, saves.
import { CLASSES, ITEMS, MISSIONS, RECRUITS } from './data.js';
import {
  newCampaign, startMission, currentUnit, reachable, attackTiles, forecast, resolveAttack,
  useSkill, plantBanner, endActivation, aiAct, promote, unitAt, itemById, checkEnd, makeUnit, W, H,
} from './engine.js';
import { drawAll, TILE, BX, BY } from './render.js';
import { initAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let G = newCampaign(false);
const ui = {
  buttons: [], hover: { x: -1, y: -1 }, hoverUnit: null, hoverTile: null,
  reach: null, attackTiles: null, path: null, cursor: null,
  permadeath: false, help: false, muted: false, shopSel: null, shopMsg: '', deployCursor: 1, pressedAction: null,
  hasSave: !!localStorage.getItem('emberbanner-save'),
};
let aiTimer = null, staged = false;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function save() {
  try {
    localStorage.setItem('emberbanner-save', JSON.stringify({
      permadeath: G.permadeath, gold: G.gold, cleared: G.cleared, banners: G.banners,
      inventory: G.inventory, fallen: G.fallen, deployNames: G.deployNames,
      roster: G.roster.map(u => ({ name: u.name, cls: u.cls, lvl: u.lvl, exp: u.exp, hp: u.hp,
        maxhp: u.maxhp, atk: u.atk, def: u.def, spd: u.spd, mov: u.mov, weapon: u.weapon,
        charm: u.charm, promoted: u.promoted, alive: u.alive })),
    }));
    ui.hasSave = true;
  } catch (e) { /* private mode */ }
}
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem('emberbanner-save'));
    if (!s) return false;
    G = newCampaign(s.permadeath);
    Object.assign(G, { gold: s.gold, cleared: s.cleared, banners: s.banners,
      inventory: s.inventory, fallen: s.fallen || [], deployNames: s.deployNames || [] });
    G.roster = s.roster.map(r => ({ ...r, id: Math.floor(Math.random() * 1e9), side: 'ally',
      x: 0, y: 0, cd: 0, status: {}, acted: false, buffAtk: 0, buffDef: 0, draughts: {}, ai: null, boss: false }));
    return true;
  } catch (e) { return false; }
}

function beginMission(idx) {
  startMission(G, idx);
  ui.reach = null; ui.attackTiles = null; ui.path = null;
}
function enterBattle() {
  G.screen = 'battle'; G.mode = 'idle';
  G.log = ['Mission ' + (G.mission + 1) + ': ' + MISSIONS[G.mission].name + ' — round 1.'];
  refreshTurn();
}
function refreshTurn() {
  ui.reach = null; ui.attackTiles = null; ui.path = null; G.forecast = null;
  if (G.screen !== 'battle' || staged) return;
  const cur = currentUnit(G);
  if (!cur) { refreshTurn(); return; }
  if (cur.side === 'foe') {
    G.mode = 'enemy';
    clearTimeout(aiTimer);
    aiTimer = setTimeout(() => {
      if (G.screen !== 'battle') return;
      const before = G.units.filter(u => u.alive).length;
      aiAct(G, cur);
      sfx.hit();
      if (G.units.filter(u => u.alive).length < before) sfx.fall();
      endActivation(G, cur);
      if (G.screen === 'battle') refreshTurn(); else save();
    }, 820);
  } else {
    G.mode = 'idle';
    ui.reach = reachable(G, cur);
    sfx.turn();
  }
}
function finishPlayerTurn(u) {
  endActivation(G, u);
  if (G.screen === 'battle') refreshTurn(); else save();
}
function openMenu() {
  G.mode = 'menu';
  const cur = currentUnit(G);
  ui.attackTiles = attackTiles(G, cur);
  ui.reach = null; ui.path = null;
}

function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (1280 / r.width);
  const my = (e.clientY - r.top) * (720 / r.height);
  ui.hover = { x: mx, y: my };
  const tx = Math.floor((mx - BX) / TILE), ty = Math.floor((my - BY) / TILE);
  if (tx >= 0 && tx < W && ty >= 0 && ty < H && G.units) {
    ui.hoverTile = { x: tx, y: ty };
    ui.hoverUnit = unitAt(G, tx, ty) || null;
    return { x: tx, y: ty, mx, my };
  }
  ui.hoverTile = null; ui.hoverUnit = null;
  return { x: -1, y: -1, mx, my };
}

function clickTile(tx, ty) {
  if (G.screen !== 'battle') return;
  const cur = currentUnit(G);
  if (!cur || cur.side !== 'ally') return;
  const clicked = unitAt(G, tx, ty);
  if (G.mode === 'idle') {
    const k = tx + ',' + ty;
    if (ui.reach && ui.reach.has(k)) {
      cur.x = tx; cur.y = ty; sfx.move(); openMenu();
    } else if (clicked === cur) openMenu();
  } else if (G.mode === 'target') {
    if (clicked && clicked.side === 'foe' &&
        ui.attackTiles.some(v => v.x === tx && v.y === ty)) {
      G.forecast = { ...forecast(G, cur, clicked), target: clicked };
      G.mode = 'forecast'; sfx.select();
    }
  } else if (G.mode === 'skillTarget') {
    const sk = CLASSES[cur.cls].skill;
    const d = Math.abs(tx - cur.x) + Math.abs(ty - cur.y);
    if (sk.kind === 'strike' && clicked && clicked.side === 'foe' && d <= sk.range) {
      useSkill(G, cur, clicked, null); sfx.hit(); finishPlayerTurn(cur);
    } else if (sk.kind === 'heal' && clicked && clicked.side === 'ally' && d <= sk.range) {
      useSkill(G, cur, clicked, null); sfx.heal(); finishPlayerTurn(cur);
    } else if (sk.kind === 'drain' && clicked && clicked.side === 'foe' && d <= sk.range) {
      useSkill(G, cur, clicked, null); sfx.hit(); finishPlayerTurn(cur);
    } else if (sk.kind === 'aoe' && d <= sk.range) {
      useSkill(G, cur, null, { x: tx, y: ty }); sfx.crit(); finishPlayerTurn(cur);
    }
  } else if (G.mode === 'reviveTarget') {
    if (clicked && clicked.side === 'ally' && !clicked.alive) { /* fallen units are not clickable */ }
    const fallen = G.units.find(u => u.side === 'ally' && !u.alive && u.x === tx && u.y === ty);
    if (fallen) {
      fallen.alive = true; fallen.hp = 12; fallen.acted = true;
      G.inventory.d06--; sfx.heal();
      G.log.push(cur.name + ' revives ' + fallen.name + '!');
      finishPlayerTurn(cur);
    }
  }
}

function doAction(action) {
  initAudio();
  const cur = G.units ? currentUnit(G) : null;
  if (action === 'newCampaign') {
    G = newCampaign(ui.permadeath); beginMission(0); sfx.banner();
  } else if (action === 'togglePerma') { ui.permadeath = !ui.permadeath; sfx.select(); }
  else if (action === 'continue') {
    if (loadSave()) { beginMission(Math.min(G.cleared, 11)); sfx.banner(); }
  } else if (action === 'beginBattle') { enterBattle(); sfx.banner(); }
  else if (action.startsWith('toggleDeploy:')) {
    const name = action.slice(13);
    if (name !== 'Sera' && G.screen === 'intro') {
      const slots = MISSIONS[G.mission].deploy.length;
      const selected = new Set(G.units.filter(u => u.side === 'ally').map(u => u.name));
      selected.add('Sera');
      if (selected.has(name)) selected.delete(name);
      else if (selected.size < slots) selected.add(name);
      else {
        // Tapping a benched hero at a full company swaps out the last
        // non-Sera pick, so trying a new recruit is always one click.
        const order = [...selected].filter(n => n !== 'Sera');
        selected.delete(order[order.length - 1]);
        selected.add(name);
      }
      G.deployNames = G.roster.map(u => u.name).filter(n => selected.has(n));
      startMission(G, G.mission, G.deployNames);
      sfx.select(); save();
    }
  }
  else if (action === 'help') { ui.help = true; }
  else if (action === 'closeHelp') { ui.help = false; }
  else if (action === 'mute') { ui.muted = toggleMute(); }
  else if (action === 'toTitle') {
    clearTimeout(aiTimer); G.screen = 'title'; ui.help = false;
    ui.hasSave = !!localStorage.getItem('emberbanner-save');
  } else if (action === 'toShop') {
    G.screen = 'shop'; ui.shopSel = G.roster[0]; ui.shopMsg = ''; save();
  } else if (action === 'retry') { beginMission(G.mission); }
  else if (action === 'nextMission') { save(); beginMission(Math.min(G.cleared, 11)); sfx.banner(); }
  else if (action === 'buyBanner') {
    if (G.gold >= 500) { G.gold -= 500; G.banners++; ui.shopMsg = 'Banner charge added: ' + G.banners + ' per mission.'; sfx.coin(); }
  } else if (action.startsWith('shopSel:')) {
    ui.shopSel = G.roster.find(u => u.id === +action.slice(8)); sfx.select();
  } else if (action.startsWith('promote:')) {
    const u = G.roster.find(v => v.id === +action.slice(8));
    if (u && promote(G, u)) { ui.shopMsg = u.name + ' promotes to ' + CLASSES[u.cls].promo + '!'; sfx.level(); save(); }
  } else if (action.startsWith('buy:')) {
    const it = itemById(action.slice(4)), sel = ui.shopSel;
    if (!sel || G.gold < it.price) return;
    G.gold -= it.price;
    if (it.kind === 'draught') { G.inventory[it.id] = (G.inventory[it.id] || 0) + 1; }
    else if (it.kind === 'charm') {
      sel.charm = it.id;
      if (it.hp) { sel.maxhp += it.hp; sel.hp += it.hp; }
      if (it.banner) G.banners++;
    } else sel.weapon = it.id;
    ui.shopMsg = sel.name + ' takes the ' + it.name + '.';
    sfx.coin(); save();
  } else if (!cur) return;
  else if (action === 'menuAttack') { G.mode = 'target'; sfx.select(); }
  else if (action === 'menuSkill') {
    const sk = CLASSES[cur.cls].skill;
    if (sk.kind === 'buff' || (sk.kind === 'aoe' && cur.cls === 'berserker')) {
      useSkill(G, cur, null, null); sfx.heal(); finishPlayerTurn(cur);
    } else {
      G.mode = 'skillTarget';
      ui.attackTiles = [];
      for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
        if (Math.abs(x - cur.x) + Math.abs(y - cur.y) <= sk.range) ui.attackTiles.push({ x, y });
      }
      G.log.push('Choose a target for ' + sk.name + '.');
      sfx.select();
    }
  } else if (action === 'menuBanner') {
    if (plantBanner(G, cur)) { sfx.banner(); finishPlayerTurn(cur); }
  } else if (action === 'menuItem') { G.mode = 'item'; sfx.select(); }
  else if (action === 'menuBack') { openMenu(); }
  else if (action === 'menuWait') { finishPlayerTurn(cur); }
  else if (action === 'cancelForecast') { G.mode = 'target'; G.forecast = null; }
  else if (action === 'confirmAttack') {
    const target = G.forecast.target;
    const hpBefore = target.hp;
    resolveAttack(G, cur, target);
    if (!target.alive) sfx.fall(); else if (target.hp < hpBefore) sfx.hit(); else sfx.miss();
    G.forecast = null;
    finishPlayerTurn(cur);
  } else if (action.startsWith('useItem:')) {
    const it = itemById(action.slice(8));
    if (!(G.inventory[it.id] > 0)) return;
    if (it.revive) { G.mode = 'reviveTarget'; G.log.push('Click a fallen ally to revive them.'); return; }
    G.inventory[it.id]--;
    if (it.heal) { cur.hp = Math.min(cur.maxhp, cur.hp + it.heal); sfx.heal(); }
    if (it.atk) cur.draughts.atk = (cur.draughts.atk || 0) + it.atk;
    if (it.def) cur.draughts.def = (cur.draughts.def || 0) + it.def;
    if (it.spd) cur.draughts.spd = (cur.draughts.spd || 0) + it.spd;
    if (it.banner) G.bannersLeft++;
    G.floaters.push({ x: cur.x, y: cur.y, text: it.name, color: '#95d5b2', t: 0 });
    G.log.push(cur.name + ' drinks a ' + it.name + '.');
    sfx.coin();
    finishPlayerTurn(cur);
  }
}

canvas.addEventListener('mousemove', e => {
  const { x, y } = tileFromEvent(e);
  if (G.screen === 'battle' && G.mode === 'idle' && ui.reach && x >= 0) {
    // path preview dots
    const k = x + ',' + y;
    if (ui.reach.has(k)) {
      const path = []; let kk = k;
      while (kk && ui.reach.has(kk)) { const n = ui.reach.get(kk); path.unshift({ x: n.x, y: n.y }); kk = n.from; }
      ui.path = path;
    } else ui.path = null;
  }
});
canvas.addEventListener('mousedown', e => {
  const { mx, my } = tileFromEvent(e);
  const b = [...ui.buttons].reverse().find(b => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
  ui.pressedAction = b ? b.action : null;
});
window.addEventListener('mouseup', () => { ui.pressedAction = null; });
canvas.addEventListener('click', e => {
  initAudio();
  const { x, y, mx, my } = tileFromEvent(e);
  if (ui.help) {
    const b = ui.buttons.find(b => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
    if (b) doAction(b.action);
    return;
  }
  const b = [...ui.buttons].reverse().find(b => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
  if (b) { doAction(b.action); return; }
  if (x >= 0) clickTile(x, y);
});
window.addEventListener('keydown', e => {
  initAudio();
  const cur = G.units ? currentUnit(G) : null;
  if (!ui.cursor && cur) ui.cursor = { x: cur.x, y: cur.y };
  const k = e.key.toLowerCase();
  if (ui.help && (k === 'enter' || k === ' ')) { e.preventDefault(); ui.help = false; return; }
  if (G.screen === 'title') {
    if (k === 'enter') doAction('newCampaign');
    else if (k === 'c' && ui.hasSave) doAction('continue');
    else if (k === 'h') doAction('help');
    else if (k === 'p') doAction('togglePerma');
    return;
  }
  if (G.screen === 'intro') {
    const n = G.roster.length;
    if (k === 'arrowleft' || k === 'a') ui.deployCursor = (ui.deployCursor + n - 1) % n;
    else if (k === 'arrowright' || k === 'd') ui.deployCursor = (ui.deployCursor + 1) % n;
    else if (k === 'arrowup' || k === 'w') ui.deployCursor = (ui.deployCursor + n - 7) % n;
    else if (k === 'arrowdown' || k === 's') ui.deployCursor = (ui.deployCursor + 7) % n;
    else if (k === ' ' && G.roster[ui.deployCursor]) {
      e.preventDefault(); doAction('toggleDeploy:' + G.roster[ui.deployCursor].name);
    } else if (k === 'enter') doAction('beginBattle');
    return;
  }
  if (G.screen === 'summary' && k === 'enter') {
    doAction(G.result === 'win' ? (G.mission === 11 ? 'toTitle' : 'toShop') : 'retry');
    return;
  }
  if (G.screen === 'shop') {
    const idx = Math.max(0, G.roster.indexOf(ui.shopSel));
    if (k === 'arrowleft' || k === 'a') ui.shopSel = G.roster[(idx + G.roster.length - 1) % G.roster.length];
    else if (k === 'arrowright' || k === 'd') ui.shopSel = G.roster[(idx + 1) % G.roster.length];
    else if (k === 'enter') doAction('nextMission');
    return;
  }
  if (G.screen === 'battle' && cur && cur.side === 'ally') {
    if (G.mode === 'forecast' && k === 'enter') { doAction('confirmAttack'); return; }
    if (G.mode === 'menu') {
      const acts = { 1: 'menuAttack', 2: 'menuSkill', 3: 'menuBanner', 4: 'menuItem', 5: 'menuWait' };
      if (acts[k]) { doAction(acts[k]); return; }
    }
    if (G.mode === 'item') {
      const draughts = ITEMS.filter(i => i.kind === 'draught');
      const pick = draughts[Number(k) - 1];
      if (pick) { doAction('useItem:' + pick.id); return; }
    }
  }
  if (k === 'escape') {
    if (ui.help) ui.help = false;
    else if (G.mode === 'forecast') doAction('cancelForecast');
    else if (G.mode === 'target' || G.mode === 'skillTarget' || G.mode === 'item') openMenu();
  } else if (k === 'm') doAction('mute');
  else if (k === ' ' && G.screen === 'battle' && cur && cur.side === 'ally') {
    e.preventDefault(); finishPlayerTurn(cur);
  } else if (ui.cursor) {
    if (k === 'arrowleft' || k === 'a') ui.cursor.x = Math.max(0, ui.cursor.x - 1);
    if (k === 'arrowright' || k === 'd') ui.cursor.x = Math.min(W - 1, ui.cursor.x + 1);
    if (k === 'arrowup' || k === 'w') ui.cursor.y = Math.max(0, ui.cursor.y - 1);
    if (k === 'arrowdown' || k === 's') ui.cursor.y = Math.min(H - 1, ui.cursor.y + 1);
    if (k === 'enter') clickTile(ui.cursor.x, ui.cursor.y);
    ui.hoverUnit = G.units ? unitAt(G, ui.cursor.x, ui.cursor.y) || null : null;
    ui.hoverTile = { ...ui.cursor };
  }
});

// ---------- staged screenshot scenes (?scene=cover|skill|shop|boss) ----------
function stageScene(name) {
  staged = true;
  G = newCampaign(false);
  if (name === 'shop') {
    G.cleared = 5; G.gold = 2840; G.banners = 4;
    G.roster.forEach((u, i) => { u.lvl = 8 + (i % 4); u.hp = u.maxhp - i * 2; });
    G.roster[0].lvl = 10;
    G.inventory = { d01: 4, d02: 2, d06: 1 };
    G.screen = 'shop'; ui.shopSel = G.roster[0];
    ui.shopMsg = 'Sera can promote! Weapons equip to the selected hero.';
    return;
  }
  const idx = name === 'boss' ? 11 : name === 'skill' ? 9 : 7;
  G.cleared = idx; G.gold = 1730;
  G.roster.forEach(u => { u.lvl += 6; u.maxhp += 12; u.hp = u.maxhp; u.atk += 4; });
  if (name === 'boss') {
    for (const rec of Object.values(RECRUITS)) {
      const u = makeUnit(rec.name, rec.cls, rec.lvl + 3, 'ally', 0, 0);
      u.maxhp += 10; u.hp = u.maxhp; u.atk += 3;
      G.roster.push(u);
    }
    G.deployNames = ['Sera', 'Bram', 'Yuna', 'Caspian', 'Mira', 'Vesper', 'Piotr', 'Kite'];
  }
  beginMission(idx);
  if (name === 'boss') return; // intro card over the final map
  G.screen = 'battle'; G.round = 3;
  const allies = G.units.filter(u => u.side === 'ally');
  const foes = G.units.filter(u => u.side === 'foe');
  if (name === 'cover') {
    // mid-battle: banner planted, Sera forecasting a strike on the enemy knight
    const spots = [[5, 4], [4, 3], [4, 5], [3, 4], [3, 6], [6, 2], [6, 6], [2, 4]];
    allies.forEach((u, i) => { u.x = spots[i][0]; u.y = spots[i][1]; });
    allies[1].hp -= 9; allies[3].hp -= 6;
    G.planted = [{ x: 5, y: 4, side: 'ally' }, { x: 11, y: 4, side: 'foe' }];
    G.bannersLeft = 2;
    const sera = allies[0];
    const knight = foes.find(u => u.cls === 'knight');
    knight.x = 6; knight.y = 4; knight.hp -= 11;
    foes.find(u => u.cls === 'lancer').x = 8; foes.find(u => u.cls === 'lancer').y = 3;
    G.queue = [sera, ...G.units.filter(u => u !== sera).sort((a, b) => b.spd - a.spd)];
    G.qi = 0; G.mode = 'forecast';
    ui.reach = reachable(G, sera);
    ui.attackTiles = attackTiles(G, sera);
    G.forecast = { ...forecast(G, sera, knight), target: knight };
    G.log = ['— Round 3 —', 'Bram holds the bridge of banners.', 'Yuna flanked the knight: +10 hit.', 'Sera readies Emberbrand…'];
  } else if (name === 'skill') {
    const spots = [[5, 4], [4, 3], [4, 6], [6, 5], [3, 5], [7, 3], [7, 6], [2, 4]];
    allies.forEach((u, i) => { u.x = spots[i][0]; u.y = spots[i][1]; });
    const mage = allies.find(u => u.cls === 'mage');
    mage.x = 6; mage.y = 4;
    G.planted = [{ x: 5, y: 4, side: 'ally' }];
    G.bannersLeft = 2;
    foes[0].x = 9; foes[0].y = 4; foes[0].hp -= 13; foes[0].status.burn = 2;
    foes[1].x = 10; foes[1].y = 3; foes[1].hp -= 8;
    G.effects = [{ kind: 'nova', x: 9, y: 4, t: 0.6 }, { kind: 'heal', x: 4, y: 3, t: 0.4 }];
    G.floaters = [
      { x: 9, y: 4, text: 'CINDER NOVA -17', color: '#ffb703', t: 0.25 },
      { x: 10, y: 3, text: 'BURNING', color: '#ff8500', t: 0.4 },
      { x: 4, y: 3, text: '+16', color: '#95d5b2', t: 0.3 },
    ];
    G.queue = [mage, ...G.units.filter(u => u !== mage).sort((a, b) => b.spd - a.spd)];
    G.qi = 0; G.mode = 'menu';
    ui.attackTiles = attackTiles(G, mage);
    G.log = ['— Round 3 —', 'Caspian unleashes Cinder Nova!', 'Mira mends Bram for 16.', 'The banner aura steadies the line.'];
  }
}
const scene = new URLSearchParams(location.search).get('scene');
if (scene) stageScene(scene);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.floaters) {
    for (const f of G.floaters) f.t += dt * (staged ? 0.02 : 0.85);
    G.floaters = G.floaters.filter(f => f.t < 1.4);
  }
  if (G.effects) {
    for (const e of G.effects) e.t += dt * (staged ? 0.02 : 1.7);
    G.effects = G.effects.filter(e => e.t < 1);
  }
  drawAll(ctx, G, ui, reducedMotion ? 0 : now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
