// EMBERBANNER engine: campaign state, movement, forecast combat, skills, banners, enemy AI.
import { CLASSES, ITEMS, MISSIONS, HEROES, RECRUITS, FOE_NAMES, TERRAIN, AFFINITY_BEATS } from './data.js';

export const W = 14, H = 9;
let uid = 1;
export const itemById = id => ITEMS.find(i => i.id === id);
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const key = (x, y) => x + ',' + y;

export function makeUnit(name, cls, lvl, side, x, y, ai) {
  const c = CLASSES[cls];
  const grow = lvl - 1;
  const u = {
    id: uid++, name, cls, lvl, side, x, y, ai: ai || (side === 'foe' ? 'chase' : null),
    maxhp: c.hp + grow * 2, hp: c.hp + grow * 2,
    atk: c.atk + Math.floor(grow * 0.8), def: c.def + Math.floor(grow * 0.6),
    spd: c.spd + Math.floor(grow * 0.5), mov: c.mov,
    exp: 0, weapon: ITEMS.find(i => i.kind === c.weapon && i.price === 0).id,
    charm: null, cd: 0, status: {}, acted: false, alive: true, promoted: false,
    buffAtk: 0, buffDef: 0, draughts: {}, boss: ai === 'boss',
  };
  if (side === 'ally') { u.maxhp += 5; u.hp += 5; u.atk += 1; u.def += 1; }
  if (u.boss) { u.maxhp += 14; u.hp += 14; u.atk += 2; u.def += 2; }
  return u;
}

export function newCampaign(permadeath) {
  return {
    screen: 'title', permadeath: !!permadeath, gold: 900, mission: 0,
    roster: HEROES.map(h => makeUnit(h.name, h.cls, h.lvl, 'ally', 0, 0)),
    deployNames: HEROES.map(h => h.name),
    inventory: { d01: 3, d02: 1 }, banners: 3, cleared: 0, fallen: [],
    log: [], kills: 0, turns: 0,
  };
}

// The player chooses the company on the mission card. Sera always marches;
// recruits can replace any other hero, so every class is fieldable.
export function deployment(G, idx) {
  const slots = MISSIONS[idx].deploy.length;
  const alive = G.roster.filter(u => u.alive);
  const byName = new Map(alive.map(u => [u.name, u]));
  const chosen = [];
  const add = u => { if (u && !chosen.includes(u) && chosen.length < slots) chosen.push(u); };
  add(byName.get('Sera'));
  for (const name of G.deployNames || []) add(byName.get(name));
  for (const u of alive) add(u);
  return chosen;
}

export function startMission(G, idx, deployNames) {
  const m = MISSIONS[idx];
  if (deployNames) G.deployNames = [...deployNames];
  G.mission = idx; G.screen = 'intro'; G.round = 1; G.bannersLeft = G.banners;
  G.units = []; G.planted = []; G.floaters = []; G.effects = [];
  G.result = null; G.summary = null; G.missionKills = 0; G.missionGold = 0;
  const deploy = m.deploy;
  deployment(G, idx).forEach((u, i) => {
    u.x = deploy[i][0]; u.y = deploy[i][1]; u.hp = Math.max(u.hp, Math.ceil(u.maxhp * 0.6));
    if (G.cleared === idx && idx === 0) u.hp = u.maxhp;
    u.cd = 0; u.status = {}; u.buffAtk = 0; u.buffDef = 0; u.draughts = {}; u.acted = false;
    G.units.push(u);
  });
  // foes may plant their own standard on boss missions
  m.foes.forEach((f, i) => {
    const foeLvl = Math.max(1, f[3] - (idx >= 6 ? 2 : 0));
    const u = makeUnit(FOE_NAMES[(idx * 7 + i) % FOE_NAMES.length], f[0], foeLvl, 'foe', f[1], f[2], f[4]);
    // foes carry mid-tier arms as the campaign deepens
    const arms = ITEMS.filter(it => it.kind === CLASSES[f[0]].weapon);
    u.weapon = arms[Math.min(arms.length - 1, Math.floor(idx / 6))].id;
    u.atk -= 1;
    G.units.push(u);
  });
  if (m.objective === 'boss') {
    const boss = G.units.find(u => u.boss);
    if (boss) G.planted.push({ x: boss.x, y: boss.y, side: 'foe' });
  }
  buildQueue(G);
  G.phase = 'player'; G.selected = null; G.mode = 'idle'; G.forecast = null;
  return m;
}

export function terrainAt(G, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return TERRAIN['#'];
  return TERRAIN[MISSIONS[G.mission].map[y][x]];
}
export function unitAt(G, x, y) { return G.units.find(u => u.alive && u.x === x && u.y === y); }

// initiative: every living unit acts once per round, fastest first
export function buildQueue(G) {
  G.queue = G.units.filter(u => u.alive).sort((a, b) => (b.spd + (b.draughts.spd || 0)) - (a.spd + (a.draughts.spd || 0)) || a.id - b.id);
  G.queue.forEach(u => { u.acted = false; });
  G.qi = 0;
}
export function currentUnit(G) {
  while (G.qi < G.queue.length && !G.queue[G.qi].alive) G.qi++;
  return G.queue[G.qi] || null;
}

export function bannerAura(G, u) {
  return G.planted.some(b => b.side === u.side && Math.abs(b.x - u.x) + Math.abs(b.y - u.y) <= 2);
}
export function effAtk(G, u) {
  const charm = u.charm ? itemById(u.charm) : null;
  return u.atk + u.buffAtk + (u.draughts.atk || 0) + (charm && charm.atk || 0) + (bannerAura(G, u) ? 2 : 0);
}
export function effDef(G, u) {
  const charm = u.charm ? itemById(u.charm) : null;
  return u.def + u.buffDef + (u.draughts.def || 0) + (charm && charm.def || 0) + (bannerAura(G, u) ? 2 : 0);
}
export function effMov(u) {
  const charm = u.charm ? itemById(u.charm) : null;
  return u.status.root ? 0 : u.mov + (charm && charm.mov || 0);
}

// Dijkstra movement over terrain costs; foes block, allies pass through
export function reachable(G, u) {
  const budget = effMov(u), seen = new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0, from: null }]]);
  const frontier = [{ x: u.x, y: u.y, cost: 0 }];
  const fly = CLASSES[u.cls].fly;
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const t = terrainAt(G, x, y);
      const step = fly ? 1 : t.move;
      if (step >= 99 && !fly) continue;
      if (fly && MISSIONS[G.mission].map[y][x] === '#') continue;
      const occ = unitAt(G, x, y);
      if (occ && occ.side !== u.side) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(x, y);
      if (!seen.has(k) || seen.get(k).cost > cost) {
        seen.set(k, { x, y, cost, from: key(cur.x, cur.y) });
        frontier.push({ x, y, cost });
      }
    }
  }
  // cannot end on an occupied tile (except own)
  for (const [k, v] of [...seen]) {
    const occ = unitAt(G, v.x, v.y);
    if (occ && occ !== u) seen.delete(k);
  }
  return seen;
}
export function pathTo(reach, x, y) {
  const path = []; let k = key(x, y);
  while (k && reach.has(k)) { const n = reach.get(k); path.unshift({ x: n.x, y: n.y }); k = n.from; }
  return path;
}
export function attackTiles(G, u, fromX = u.x, fromY = u.y) {
  const [lo, hi] = CLASSES[u.cls].range, out = [];
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= lo && d <= hi) out.push({ x, y });
  }
  return out;
}

// full forecast: damage, hit, crit, counter — and WHY a shot may miss
export function forecast(G, att, def, opts = {}) {
  const w = itemById(att.weapon), c = CLASSES[att.cls], dc = CLASSES[def.cls];
  const t = terrainAt(G, def.x, def.y);
  let affinity = 0;
  if (AFFINITY_BEATS[c.affinity] === dc.affinity) affinity = 2;
  if (AFFINITY_BEATS[dc.affinity] === c.affinity) affinity = -2;
  const flank = G.units.filter(u => u.alive && u.side === att.side && u !== att && dist(u, def) === 1).length;
  const charm = att.charm ? itemById(att.charm) : null;
  const ignoreDef = opts.ignoreDef ? 0 : t.def;
  const dmg = Math.max(0, effAtk(G, att) + w.might + affinity + (opts.power || 0) - effDef(G, def) - ignoreDef);
  let hit = w.hit + (charm && charm.hit || 0) + flank * 10 - t.avoid - Math.max(0, def.spd - att.spd) * 2;
  hit = Math.max(15, Math.min(100, hit));
  const crit = Math.min(80, w.crit + (charm && charm.crit || 0) + Math.max(0, att.spd - def.spd) + (opts.crit || 0));
  const [lo, hi] = dc.range, d = dist(att, def);
  let counter = null;
  if (!opts.noCounter && d >= lo && d <= hi && def.hp > dmg) {
    const cw = itemById(def.weapon), at = terrainAt(G, att.x, att.y);
    counter = {
      dmg: Math.max(0, effAtk(G, def) + cw.might - affinity - effDef(G, att) - at.def),
      hit: Math.max(15, Math.min(100, cw.hit - at.avoid - Math.max(0, att.spd - def.spd) * 2)),
    };
  }
  const missWhy = t.avoid >= 20 ? terrainName(G, def) + ' cover' : (def.spd > att.spd + 2 ? 'too fast' : 'dodged');
  return { dmg, hit, crit, counter, flank, affinity, missWhy, kills: dmg >= def.hp };
}
export function terrainName(G, u) { return terrainAt(G, u.x, u.y).name; }

function floater(G, x, y, text, color) { G.floaters.push({ x, y, text, color, t: 0 }); }
function gainExp(G, u, amount) {
  if (u.side !== 'ally' || !u.alive) return;
  u.exp += amount;
  while (u.exp >= 100 && u.lvl < 20) {
    u.exp -= 100; u.lvl++;
    u.maxhp += 2; u.hp = Math.min(u.maxhp, u.hp + 4);
    u.atk += 1; if (u.lvl % 2 === 0) u.def += 1; if (u.lvl % 3 === 0) u.spd += 1;
    floater(G, u.x, u.y, 'LEVEL ' + u.lvl + '!', '#ffd166');
    G.log.push(u.name + ' reached level ' + u.lvl + '.');
    if (u.lvl >= 10 && !u.promoted) G.log.push(u.name + ' can promote to ' + CLASSES[u.cls].promo + ' in camp.');
  }
}

export function applyDamage(G, src, dst, amount, label) {
  dst.hp -= amount;
  floater(G, dst.x, dst.y, label || ('-' + amount), dst.side === 'foe' ? '#ffb703' : '#ff6b6b');
  G.effects.push({ kind: 'slash', x: dst.x, y: dst.y, t: 0 });
  if (dst.hp <= 0 && dst.alive) {
    dst.hp = 0; dst.alive = false;
    floater(G, dst.x, dst.y, 'FALLEN', '#ffffff');
    G.log.push(dst.name + ' has fallen.');
    if (dst.side === 'foe') {
      G.missionKills++; G.kills++;
      const loot = 40 + dst.lvl * 12; G.missionGold += loot;
      if (src) gainExp(G, src, 34 + Math.max(0, dst.lvl - src.lvl) * 4);
    } else if (src) gainExp(G, src, 10);
  }
}

export function resolveAttack(G, att, def, opts = {}, rng = Math.random) {
  const f = forecast(G, att, def, opts);
  const events = [];
  if (rng() * 100 < f.hit) {
    const crit = rng() * 100 < f.crit;
    const dmg = crit ? Math.floor(f.dmg * 1.8) : f.dmg;
    applyDamage(G, att, def, dmg, crit ? 'CRIT -' + dmg : '-' + dmg);
    events.push(att.name + ' hits ' + def.name + ' for ' + dmg + (crit ? ' (critical)' : '') + '.');
    gainExp(G, att, 12);
    if (opts.root && def.alive) { def.status.root = true; floater(G, def.x, def.y, 'ROOTED', '#95d5b2'); }
    if (opts.burn && def.alive && rng() < 0.5) { def.status.burn = 2; floater(G, def.x, def.y, 'BURNING', '#ff8500'); }
    if (opts.steal) { G.missionGold += 60; floater(G, att.x, att.y, '+60 gold', '#ffd166'); }
  } else {
    floater(G, def.x, def.y, 'MISS — ' + f.missWhy, '#caf0f8');
    events.push(att.name + ' misses ' + def.name + ' (' + f.missWhy + ').');
    gainExp(G, att, 4);
  }
  if (def.alive && f.counter && !opts.noCounter) {
    if (rng() * 100 < f.counter.hit) {
      applyDamage(G, def, att, f.counter.dmg, '-' + f.counter.dmg);
      events.push(def.name + ' counters for ' + f.counter.dmg + '.');
    } else {
      floater(G, att.x, att.y, 'MISS — ' + terrainName(G, att) + ' cover', '#caf0f8');
      events.push(def.name + ' counter misses.');
    }
  }
  G.log.push(...events);
  return events;
}

export function useSkill(G, u, target, tile, rng = Math.random) {
  const sk = CLASSES[u.cls].skill;
  u.cd = sk.cd + 1;
  const events = [u.name + ' uses ' + sk.name + '.'];
  floater(G, u.x, u.y, sk.name.toUpperCase(), '#ffd6ff');
  if (sk.kind === 'strike' && target) {
    events.push(...resolveAttack(G, u, target, {
      power: sk.power, ignoreDef: u.cls === 'lancer', root: u.cls === 'ranger',
      steal: u.cls === 'thief', crit: u.cls === 'griffin' ? 20 : 0, noCounter: u.cls === 'griffin',
    }, rng));
  } else if (sk.kind === 'aoe') {
    const cx = u.cls === 'berserker' ? u.x : tile.x, cy = u.cls === 'berserker' ? u.y : tile.y;
    G.effects.push({ kind: 'nova', x: cx, y: cy, t: 0 });
    for (const v of G.units.filter(v => v.alive && v.side !== u.side &&
      (u.cls === 'berserker' ? dist(u, v) === 1 : Math.abs(v.x - cx) + Math.abs(v.y - cy) <= 1))) {
      const dmg = Math.max(1, sk.power + Math.floor(effAtk(G, u) / 2) - effDef(G, v));
      applyDamage(G, u, v, dmg, '-' + dmg);
      if (u.cls === 'mage' && v.alive && rng() < 0.5) v.status.burn = 2;
      gainExp(G, u, 10);
    }
  } else if (sk.kind === 'heal' && target) {
    if (u.cls === 'dancer') {
      target.acted = false;
      const qi = G.queue.indexOf(target);
      if (qi >= 0 && qi < G.qi) { G.queue.splice(qi, 1); G.queue.splice(G.qi, 0, target); }
      floater(G, target.x, target.y, 'ENCORE!', '#ffe5ec');
    } else {
      const amt = Math.min(sk.power, target.maxhp - target.hp);
      target.hp += amt; floater(G, target.x, target.y, '+' + amt, '#95d5b2');
      G.effects.push({ kind: 'heal', x: target.x, y: target.y, t: 0 });
      gainExp(G, u, 16);
    }
  } else if (sk.kind === 'drain' && target) {
    const dmg = Math.min(sk.power, target.hp);
    applyDamage(G, u, target, dmg, '-' + dmg);
    u.hp = Math.min(u.maxhp, u.hp + dmg);
    floater(G, u.x, u.y, '+' + dmg, '#a2d2ff');
    gainExp(G, u, 14);
  } else if (sk.kind === 'buff') {
    if (u.cls === 'bannerlord') {
      for (const v of G.units.filter(v => v.alive && v.side === u.side && dist(u, v) <= 2)) {
        v.buffAtk = Math.max(v.buffAtk, sk.power); floater(G, v.x, v.y, '+ATK', '#ffd166');
      }
    } else if (u.cls === 'knight') {
      u.buffDef = Math.max(u.buffDef, sk.power); u.status.taunt = true;
      floater(G, u.x, u.y, 'BULWARK', '#dbe7f5');
    } else if (u.cls === 'engineer') {
      u.status.barricade = true; u.buffDef = Math.max(u.buffDef, 3);
      floater(G, u.x, u.y, 'BARRICADE', '#ffe8d6');
    }
    gainExp(G, u, 10);
  }
  G.log.push(...events);
  return events;
}

export function plantBanner(G, u) {
  if (u.side === 'ally') {
    if (G.bannersLeft <= 0) return false;
    G.bannersLeft--;
  }
  G.planted = G.planted.filter(b => !(b.x === u.x && b.y === u.y));
  G.planted.push({ x: u.x, y: u.y, side: u.side });
  floater(G, u.x, u.y, 'BANNER PLANTED', u.side === 'ally' ? '#ffd166' : '#ff6b6b');
  G.log.push(u.name + ' plants a banner. Allies within 2 tiles: +2 ATK/DEF, heal each round.');
  return true;
}

// capture: ending a move on an enemy banner tears it down
export function checkBannerCapture(G, u) {
  const i = G.planted.findIndex(b => b.x === u.x && b.y === u.y && b.side !== u.side);
  if (i >= 0) {
    G.planted.splice(i, 1);
    floater(G, u.x, u.y, 'BANNER TORN DOWN', '#ffffff');
    G.log.push(u.name + ' tears down the enemy banner!');
    if (u.side === 'ally') { G.missionGold += 150; gainExp(G, u, 20); }
    return true;
  }
  return false;
}

export function endActivation(G, u) {
  u.acted = true;
  const t = terrainAt(G, u.x, u.y);
  if (t.heal && u.alive && u.hp < u.maxhp) {
    const amt = Math.min(t.heal, u.maxhp - u.hp); u.hp += amt;
    floater(G, u.x, u.y, t.name + ' +' + amt, '#95d5b2');
  }
  checkBannerCapture(G, u);
  G.qi++;
  advanceRound(G);
}

export function advanceRound(G) {
  if (checkEnd(G)) return;
  if (currentUnit(G)) return;
  // new round: burn, banner healing, cooldowns, buffs fade
  G.round++; G.turns++;
  for (const u of G.units) {
    if (!u.alive) continue;
    if (u.status.burn) { u.status.burn--; applyDamage(G, null, u, 4, 'BURN -4'); }
    if (bannerAura(G, u) && u.hp < u.maxhp) u.hp = Math.min(u.maxhp, u.hp + 3);
    if (u.cd > 0) u.cd--;
    u.buffAtk = 0; if (!u.status.barricade) u.buffDef = 0;
    u.status.root = false; u.status.taunt = false;
  }
  buildQueue(G);
  G.log.push('— Round ' + G.round + ' —');
  checkEnd(G);
}

export function checkEnd(G) {
  if (G.result) return true;
  const m = MISSIONS[G.mission];
  const allies = G.units.filter(u => u.side === 'ally');
  const foes = G.units.filter(u => u.side === 'foe' && u.alive);
  const sera = allies.find(u => u.cls === 'bannerlord');
  let win = false, lose = false, why = '';
  if (sera && !sera.alive) { lose = true; why = 'Sera has fallen. The banner falls with her.'; }
  else if (!allies.some(u => u.alive)) { lose = true; why = 'The company is wiped out.'; }
  else if (m.objective === 'rout' && foes.length === 0) { win = true; why = 'The field is yours.'; }
  else if (m.objective === 'boss' && !foes.some(u => u.boss)) { win = true; why = 'The Ashen commander is defeated.'; }
  else if (m.objective === 'defend' && G.round > m.rounds) { win = true; why = 'You held until relief arrived.'; }
  else if (m.objective === 'seize' && allies.some(u => u.alive && u.x === m.seize[0] && u.y === m.seize[1])) {
    win = true; why = 'The gatehouse is seized.';
  } else if (m.objective === 'escape' && sera && sera.x === m.escape[0] && sera.y === m.escape[1]) {
    win = true; why = 'Sera reached the trailhead.';
  }
  if (win || lose) {
    G.result = win ? 'win' : 'lose';
    G.summary = { why, kills: G.missionKills, gold: win ? m.gold + G.missionGold : G.missionGold,
      rounds: G.round, fallen: allies.filter(u => !u.alive).map(u => u.name) };
    if (win) {
      G.gold += G.summary.gold; G.cleared = Math.max(G.cleared, G.mission + 1);
      const rec = RECRUITS[G.mission];
      if (rec && !G.roster.some(u => u.name === rec.name)) {
        const nu = makeUnit(rec.name, rec.cls, rec.lvl, 'ally', 0, 0);
        G.roster.push(nu); G.summary.recruit = rec.name + ' the ' + CLASSES[rec.cls].name + ' joins the company!';
      }
    }
    // fallen heroes: permadeath removes them, casual brings them back wounded
    for (const u of allies) {
      if (!u.alive) {
        if (G.permadeath && u.cls !== 'bannerlord') { G.fallen.push(u.name); }
        else { u.alive = true; u.hp = Math.max(1, Math.floor(u.maxhp / 3)); }
      }
    }
    if (G.permadeath) G.roster = G.roster.filter(u => u.alive || u.cls === 'bannerlord');
    G.screen = 'summary';
    return true;
  }
  return false;
}

// ---------- enemy AI: scores every reachable tile x target, picks the best plan ----------
export function aiPlan(G, u) {
  const reach = reachable(G, u);
  const foes = G.units.filter(v => v.alive && v.side !== u.side);
  const allies = G.units.filter(v => v.alive && v.side === u.side);
  const sk = CLASSES[u.cls].skill;
  let best = null;
  const consider = (score, plan) => { if (!best || score > best.score) best = { score, ...plan }; };

  // healers mend the most wounded ally in reach
  if ((u.cls === 'cleric' || u.cls === 'paladin') && u.cd === 0) {
    for (const a of allies.filter(a => a.hp < a.maxhp * 0.75)) {
      for (const t of reach.values()) {
        const d = Math.abs(a.x - t.x) + Math.abs(a.y - t.y);
        if (d <= sk.range) consider(60 + (a.maxhp - a.hp), { move: t, skill: a });
      }
    }
    if (best) return best;
  }
  // taunting knight pulls nearby foes
  const taunter = foes.find(v => v.status.taunt && dist(u, v) <= 3);
  const targets = taunter ? [taunter] : foes;
  for (const t of reach.values()) {
    const terr = terrainAt(G, t.x, t.y);
    let score = terr.def * 4 + terr.avoid * 0.15;
    // tearing down a player banner is worth blood
    if (G.planted.some(b => b.side !== u.side && b.x === t.x && b.y === t.y)) score += 55;
    // standing in own banner aura
    if (G.planted.some(b => b.side === u.side && Math.abs(b.x - t.x) + Math.abs(b.y - t.y) <= 2)) score += 8;
    const ghost = { ...u, x: t.x, y: t.y };
    for (const v of targets) {
      const d = Math.abs(v.x - t.x) + Math.abs(v.y - t.y);
      const [lo, hi] = CLASSES[u.cls].range;
      if (d < lo || d > hi) continue;
      const f = forecast(G, ghost, v);
      let s = score + f.dmg * (f.hit / 100) * 3 + f.crit * 0.2;
      if (f.kills) s += 70;                       // confirm the kill
      if (v.cls === 'cleric' || v.cls === 'dancer') s += 20;  // silence support first
      if (v.cls === 'bannerlord') s += 16;        // hunt Sera
      if (f.counter) s -= f.counter.dmg * (f.counter.hit / 100) * 1.6;
      if (u.hp <= f.dmg) s -= 10;
      consider(s, { move: t, attack: v });
      if (u.cd === 0 && sk.kind === 'strike' && d <= sk.range) {
        consider(s + sk.power * 2.4, { move: t, skill: v });
      }
    }
    if (u.cd === 0 && sk.kind === 'aoe') {
      for (const v of targets) {
        const d = Math.abs(v.x - t.x) + Math.abs(v.y - t.y);
        if (d <= sk.range) {
          const splash = foes.filter(w => Math.abs(w.x - v.x) + Math.abs(w.y - v.y) <= 1).length;
          consider(score + splash * 34, { move: t, skillTile: { x: v.x, y: v.y } });
        }
      }
    }
    // allies hunt the objective tile on seize/escape missions
    const objTile = MISSIONS[G.mission].seize || MISSIONS[G.mission].escape;
    if (u.side === 'ally' && objTile && (u.cls === 'bannerlord' || MISSIONS[G.mission].seize)) {
      const od = Math.abs(objTile[0] - t.x) + Math.abs(objTile[1] - t.y);
      consider(score + (24 - od) * (MISSIONS[G.mission].escape ? 7 : 3), { move: t });
    }
    // no target: advance toward the nearest foe (guards stay home)
    if (u.ai !== 'guard' || dist(u, foes[0] || u) <= 4) {
      const nearest = Math.min(...foes.map(v => Math.abs(v.x - t.x) + Math.abs(v.y - t.y)), 99);
      consider(score + (20 - nearest) * 1.4 - t.cost * 0.2, { move: t });
    } else {
      consider(score - t.cost, { move: t });
    }
  }
  return best || { move: { x: u.x, y: u.y } };
}

export function aiAct(G, u, rng = Math.random) {
  const plan = aiPlan(G, u);
  const path = pathTo(reachable(G, u), plan.move.x, plan.move.y);
  u.x = plan.move.x; u.y = plan.move.y;
  checkBannerCapture(G, u);
  let events = [];
  if (plan.attack && plan.attack.alive) events = resolveAttack(G, u, plan.attack, {}, rng);
  else if (plan.skill) events = useSkill(G, u, plan.skill, null, rng);
  else if (plan.skillTile) events = useSkill(G, u, null, plan.skillTile, rng);
  else if (u.cd === 0 && CLASSES[u.cls].skill.kind === 'buff' && rng() < 0.6) events = useSkill(G, u, null, null, rng);
  return { path, events };
}

export function promote(G, u) {
  if (u.promoted || u.lvl < 10) return false;
  u.promoted = true;
  u.maxhp += 6; u.hp += 6; u.atk += 3; u.def += 2; u.spd += 2; u.mov += 1;
  G.log.push(u.name + ' promotes to ' + CLASSES[u.cls].promo + '!');
  return true;
}
