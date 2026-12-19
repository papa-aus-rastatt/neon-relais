'use strict';

const $ = selector => document.querySelector(selector);
const world = $('#world');
const modal = $('#modal');
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const levels = [
  { level: 1, name: 'Funke', hp: 82, speed: 5.4, damage: 21, reload: .36, color: '#71edca' },
  { level: 145, name: 'Späher', hp: 92, speed: 5.9, damage: 24, reload: .32, color: '#d9ac68' },
  { level: 368, name: 'Wächter', hp: 116, speed: 4.9, damage: 32, reload: .43, color: '#ff9878' },
  { level: 640, name: 'Bastion', hp: 145, speed: 4.3, damage: 43, reload: .56, color: '#c4a0f4' },
  { level: 999, name: 'Kommando', hp: 172, speed: 5.1, damage: 51, reload: .48, color: '#ff789f' }
];
const decks = [
  { name: 'Hangar', rooms: ['Frachthalle', 'Wartung', 'Andockkontrolle', 'Lager'], roster: [[1,1],[2,1],[3,2]], color: '#25434a' },
  { name: 'Maschinendeck', rooms: ['Kühlwerk', 'Reaktorkammer', 'Pumpenraum', 'Werkstatt'], roster: [[0,1],[1,3],[2,2],[3,2]], color: '#3b3546' },
  { name: 'Kommandodeck', rooms: ['Messe', 'Navigation', 'Bereitschaft', 'Brücke'], roster: [[0,2],[1,3],[2,2],[3,4]], color: '#293f54' }
];
const centers = [[-6.5,-5.5],[6.5,-5.5],[-6.5,5.5],[6.5,5.5]];
const lifts = centers.map(([x,z], room) => ({ x: x + (x < 0 ? -3.1 : 3.1), z: z - 2.8, room }));
const doorways = [
  { x: 0, z: -5.5, w: .34, d: 2.8 }, { x: 0, z: 5.5, w: .34, d: 2.8 },
  { x: -6.5, z: 0, w: 2.8, d: .34 }, { x: 6.5, z: 0, w: 2.8, d: .34 }
];
const walls = [
  { x: -13.1,z: 0,w: .35,d: 22.4 }, { x: 13.1,z: 0,w: .35,d: 22.4 },
  { x: 0,z: -11.1,w: 26.4,d: .35 }, { x: 0,z: 11.1,w: 26.4,d: .35 },
  { x: 0,z: -8.95,w: .34,d: 4.1 }, { x: 0,z: 0,w: .34,d: 8.2 }, { x: 0,z: 8.95,w: .34,d: 4.1 },
  { x: -10.45,z: 0,w: 5.1,d: .34 }, { x: 0,z: 0,w: 10.2,d: .34 }, { x: 10.45,z: 0,w: 5.1,d: .34 }
];
const furniture = [
  [[-6.5,-8.7,2.1,1.3,'cargo'],[6.5,-8.7,2.5,1.1,'machinery'],[-6.5,8.5,2.3,1.1,'console'],[6.5,8.5,2.6,1.3,'cargo']],
  [[-6.5,-8.7,2.5,1.2,'machinery'],[6.5,-5.5,2.2,2.2,'reactor'],[-6.5,8.5,2.5,1.3,'machinery'],[6.5,8.5,2.5,1.2,'console']],
  [[-6.5,-5.5,2.7,1.2,'table'],[6.5,-8.7,2.8,1.2,'console'],[-6.5,8.5,2.5,1.2,'cargo'],[6.5,8.5,3.8,1.3,'console']]
].map(deck => deck.map(([x,z,w,d,kind]) => ({x,z,w,d,kind})));

const player = { x: -8.5, z: -6.5, heading: 0, type: 0, hp: levels[0].hp, coreHp: levels[0].hp, cooldown: 0 };
const camera = { yaw: 0, pitch: 1.02, zoom: 16 };
const keys = new Set();
const shots = [];
let deckIndex = 0;
let state = 'intro';
let duel = null;
let doors = [];
let noticeTime = 0;

function levelOf(body) { return levels[body.type]; }
function foes() { return decks[deckIndex].foes; }
function roomAt(body) { return Number(body.x >= 0) + 2 * Number(body.z >= 0); }
function secured(deck) { return deck.foes.length === 0; }

function resetRun() {
  deckIndex = 0;
  Object.assign(player, {x: -8.5, z: -6.5, heading: 0, type: 0, hp: levels[0].hp, coreHp: levels[0].hp, cooldown: 0});
  decks.forEach(deck => {
    deck.foes = deck.roster.map(([room,type], index) => {
      const [x,z] = centers[room];
      return { x: x + 2.2, z: z - .4, home: room, type, hp: levels[type].hp,
        heading: index * 1.7, cooldown: .5 + index * .2, waypoint: index % 4, attacking: false };
    });
  });
  resetDeck();
}

function resetDeck() {
  doors = doorways.map(door => ({ ...door, open: false }));
  shots.length = 0;
  hud();
}

function hud() {
  const level = levelOf(player);
  $('#deck').textContent = (deckIndex + 1) + ' · ' + decks[deckIndex].name;
  $('#chassis').textContent = level.name + ' · ' + level.level;
  $('#health').textContent = Math.max(0, player.hp) + ' / ' + level.hp;
  $('#hostiles').textContent = foes().length + ' hier · ' + decks.filter(secured).length + '/' + decks.length + ' Decks gesichert';
  $('#room').textContent = decks[deckIndex].rooms[roomAt(player)];
}

function notice(message) {
  $('#notice').textContent = message;
  noticeTime = 4;
}

function blocked(x, z, radius = .34) {
  function intersects(rect) {
    return Math.abs(x - rect.x) < rect.w / 2 + radius && Math.abs(z - rect.z) < rect.d / 2 + radius;
  }
  return walls.some(intersects) || furniture[deckIndex].some(intersects) ||
    doors.some(door => !door.open && intersects(door));
}

function visible(from, to) {
  const steps = Math.ceil(distance(from, to) / .12);
  for (let step = 1; step < steps; step++) {
    const fraction = step / steps;
    if (blocked(from.x + (to.x - from.x) * fraction, from.z + (to.z - from.z) * fraction, 0)) return false;
  }
  return true;
}

function move(body, dx, dz) {
  if (!blocked(body.x + dx, body.z)) body.x += dx;
  if (!blocked(body.x, body.z + dz)) body.z += dz;
}

function turn(body, target, step) {
  const delta = angleDelta(body.heading, target);
  body.heading = angleDelta(0, body.heading + clamp(delta, -step, step));
  return Math.abs(angleDelta(body.heading, target));
}

function nearestLift() { return lifts.find(lift => distance(player, lift) < 1.65); }

function nearestFoe(range) {
  let nearest = null;
  let best = range;
  for (const foe of foes()) {
    const gap = distance(foe, player);
    if (gap < best && visible(player, foe)) {
      nearest = foe;
      best = gap;
    }
  }
  return nearest;
}

function fire(body, angle, friendly) {
  if (body.cooldown > 0) return;
  const type = levelOf(body);
  body.cooldown = friendly ? type.reload : 1.05 - type.level * .00033;
  shots.push({x: body.x, z: body.z, angle, friendly, damage: friendly ? type.damage : 6 + Math.floor(type.level / 95), life: .85});
}

function removeFoe(foe) {
  foes().splice(foes().indexOf(foe), 1);
  hud();
  if (decks.every(secured)) {
    finish(true);
  } else if (secured(decks[deckIndex])) {
    notice('Deck gesichert. Wähle im Fahrstuhl ein weiteres Deck.');
  }
}

function aimAt(from, to) { return Math.atan2(to.x - from.x, to.z - from.z); }

function seesPlayer(foe) {
  return distance(foe, player) < 8.5 &&
    Math.abs(angleDelta(foe.heading, aimAt(foe, player))) <= Math.PI * .35 &&
    visible(foe, player);
}

function tickShip(dt) {
  if (noticeTime > 0 && (noticeTime -= dt) <= 0) $('#notice').textContent = '';
  for (const door of doors) {
    door.open = [player, ...foes()].some(body => distance(body, door) < 1.45);
  }
  let x = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  let z = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
  const length = Math.hypot(x, z);
  if (length) {
    const side = x / length, forward = z / length;
    x = Math.cos(camera.yaw) * side + Math.sin(camera.yaw) * forward;
    z = -Math.sin(camera.yaw) * side + Math.cos(camera.yaw) * forward;
    player.heading = Math.atan2(x, z);
    move(player, x * levelOf(player).speed * dt, z * levelOf(player).speed * dt);
  }
  player.cooldown -= dt;
  if (keys.has('Space')) {
    const target = nearestFoe(8.5);
    fire(player, target ? aimAt(player, target) : player.heading, true);
  }
  for (const foe of foes()) {
    const type = levelOf(foe);
    foe.cooldown -= dt;
    foe.attacking = seesPlayer(foe);
    const [centerX, centerZ] = centers[foe.home];
    const corners = [[2.3,-1.7],[2.3,1.7],[-2.3,1.7],[-2.3,-1.7]];
    const [dx,dz] = corners[foe.waypoint];
    const goal = foe.attacking ? player : {x: centerX + dx, z: centerZ + dz};
    const gap = distance(foe, goal);
    if (!foe.attacking && gap < .42) {
      foe.waypoint = (foe.waypoint + 1) % corners.length;
      continue;
    }
    const error = turn(foe, aimAt(foe, goal), (1.3 + type.level * .0014) * dt);
    if (error < .55 && (!foe.attacking || gap > 2.8)) {
      const pace = type.speed * (foe.attacking ? .61 : .39) * dt;
      const before = {x: foe.x, z: foe.z};
      move(foe, Math.sin(foe.heading) * pace, Math.cos(foe.heading) * pace);
      if (!foe.attacking && distance(foe, before) < pace * .1) foe.waypoint = (foe.waypoint + 1) % corners.length;
    }
    if (foe.attacking && error < .15 && seesPlayer(foe)) fire(foe, aimAt(foe, player), false);
  }
  for (let index = shots.length - 1; index >= 0; index--) {
    const shot = shots[index];
    shot.life -= dt;
    const stride = (shot.friendly ? 19 : 12) * dt;
    const steps = Math.ceil(stride / .15);
    let expired = shot.life <= 0;
    for (let step = 0; step < steps && !expired; step++) {
      shot.x += Math.sin(shot.angle) * stride / steps;
      shot.z += Math.cos(shot.angle) * stride / steps;
      if (blocked(shot.x, shot.z, .04)) {
        expired = true;
        break;
      }
      const hit = shot.friendly ? foes().find(foe => distance(shot, foe) < .44) : distance(shot, player) < .42 ? player : null;
      if (!hit) continue;
      expired = true;
      hit.hp -= shot.damage;
      if (hit.hp <= 0) {
        if (hit === player) finish(false);
        else removeFoe(hit);
      }
    }
    if (expired) shots.splice(index, 1);
    if (state !== 'play') break;
  }
  hud();
  const context = $('#context');
  const target = nearestFoe(2.15);
  const lift = nearestLift();
  context.hidden = !target && !lift;
  context.textContent = [target && 'E · ' + levelOf(target).name + ' übernehmen', lift && 'F · Fahrstuhl'].filter(Boolean).join('   /   ');
}

function show(next, title) {
  state = next;
  keys.clear();
  modal.className = next === 'duel' ? 'duel' : '';
  modal.replaceChildren();
  const heading = document.createElement('h2');
  heading.id = 'modal-title';
  heading.textContent = title;
  modal.append(heading);
  if (!modal.open) modal.showModal();
}

function paragraph(content) {
  const paragraph = document.createElement('p');
  paragraph.textContent = content;
  modal.append(paragraph);
}

function dialogButton(label, action, parent = modal) {
  const button = document.createElement('button');
  button.textContent = label;
  button.addEventListener('click', action);
  parent.append(button);
  return button;
}

function resume() {
  state = 'play';
  keys.clear();
  modal.close();
  $('#pause').blur();
}

function start() {
  resetRun();
  resume();
  notice('Sichere die drei Decks. In jedem Raum findest du einen Fahrstuhl.');
}

function finish(win) {
  duel = null;
  show('end', win ? 'Raumschiff gesichert' : 'Signal verloren');
  paragraph(win ? 'Auf allen Decks sind die Feinddroiden neutralisiert.' : 'Dein Servicedroide ist ausgefallen.');
  dialogButton('Neuer Einsatz', start).className = 'primary';
}

function pause() {
  show('pause', 'Einsatz pausiert');
  dialogButton('Weiterspielen', resume).className = 'primary';
}

function useLift() {
  const lift = nearestLift();
  if (!lift) {
    notice('Geh zur leuchtenden Fahrstuhlplattform.');
    return;
  }
  show('lift', 'Schiffsübersicht');
  paragraph(decks[deckIndex].name + ' · ' + decks[deckIndex].rooms[lift.room]);
  const list = document.createElement('div');
  list.className = 'lift-list';
  decks.forEach((deck, index) => {
    const status = secured(deck) ? 'gesichert' : deck.foes.length + ' Feinddroiden';
    const button = dialogButton('0' + (index + 1) + ' · ' + deck.name + ' · ' + status, () => {
      deckIndex = index;
      player.x = lift.x;
      player.z = lift.z + 1;
      resetDeck();
      resume();
      notice(deck.name);
    }, list);
    if (index === deckIndex) {
      button.disabled = true;
      button.textContent += ' · Hier';
    }
  });
  modal.append(list);
  dialogButton('Schließen', resume);
}

const FIELD_COUNT = 12;
const ORIENTATION = 15;
const TIMER_LIGHTS = 20;
const FIRING_TIME = 20;
const CHARGE_LIFE = 15;
const UNFIRED = -Infinity;
const charges = level => 3 + Math.floor(level / 100);
const sides = ['left', 'right'];
const opposite = side => side === 'left' ? 'right' : 'left';
const components = {
  direct: {symbol:'—', name:'Leitung'},
  damp: {symbol:'½', name:'Drossel'},
  coil: {symbol:'▸', name:'Spule'},
  split: {symbol:'⑂', name:'Teiler'},
  join: {symbol:'&', name:'Verbinder'},
  invert: {symbol:'⇄', name:'Umkehrer (Converter)'},
  open: {symbol:'×', name:'Blindkontakt'}
};
const portLayouts = {
  boost: [
    ['coil', [0]], ['open', []], ['split', [2,3,4]], ['damp', [3]],
    ['join', [5], 5], ['join', [5], 4], ['split', [6,7]], ['invert', [7]],
    ['split', [8,9]], ['open', []], ['coil', [10]], ['coil', [11]]
  ],
  standard: [
    ['coil', [0]], ['direct', [1]], ['split', [2,3]], ['open', []],
    ['join', [4], 5], ['join', [4], 4], ['direct', [6]], ['invert', [7]],
    ['open', []], ['damp', [9]], ['direct', [10]], ['coil', [11]]
  ]
};

function makeSide(boosted, flip) {
  const layout = portLayouts[boosted ? 'boost' : 'standard'];
  const position = index => flip ? FIELD_COUNT - 1 - index : index;
  return {
    boosted,
    ammo: 0,
    ports: layout.map((_, row) => {
      const [component, fields, mate] = layout[position(row)];
      return {component, fields: fields.map(position), mate: mate === undefined ? null : position(mate), fired: UNFIRED};
    })
  };
}

function expiresAt(port) {
  if (port.fired === UNFIRED) return UNFIRED;
  if (port.component === 'coil') return Infinity;
  return port.fired + (port.component === 'damp' ? CHARGE_LIFE / 2 : CHARGE_LIFE);
}

function portPowered(port, time) {
  return port.fired <= time && time < expiresAt(port);
}

function portOutput(side, row, time) {
  const port = side.ports[row];
  return portPowered(port, time) && (port.mate === null || portPowered(side.ports[port.mate], time));
}

function ownership(game, time) {
  const feeds = {left: new Set(), right: new Set()};
  for (const side of sides) {
    const team = game[side];
    team.ports.forEach((port, row) => {
      if (!portOutput(team, row, time)) return;
      const owner = port.component === 'invert' ? opposite(side) : side;
      port.fields.forEach(field => feeds[owner].add(field));
    });
  }
  return Array.from({length: FIELD_COUNT}, (_, field) => {
    const left = feeds.left.has(field), right = feeds.right.has(field);
    return left && right ? 'contested' : left ? 'left' : right ? 'right' : 'neutral';
  });
}

function rememberFields(game, time) {
  if (!game.fieldColors) {
    game.fieldColors = Array(FIELD_COUNT).fill('neutral');
    game.fieldTime = -ORIENTATION;
  }
  time = Math.max(time, game.fieldTime);
  const moments = new Set([time]);
  for (const side of sides) {
    for (const port of game[side].ports) {
      const expiration = expiresAt(port);
      if (game.fieldTime < expiration && expiration < time) moments.add(expiration);
    }
  }
  let fields;
  for (const moment of [...moments].sort((a,b) => a - b)) {
    fields = ownership(game, moment).map((field, row) => {
      if (sides.includes(field)) game.fieldColors[row] = field;
      return field === 'neutral' ? game.fieldColors[row] : field;
    });
  }
  game.fieldTime = time;
  return fields;
}

function pulse(side, row, time) {
  const port = side.ports[row];
  if (!port?.fields.length || !side.ammo || time < 0 || time >= FIRING_TIME || portPowered(port, time)) return false;
  port.fired = time;
  side.ammo--;
  return true;
}

function fireContact(game, side, row, time) {
  rememberFields(game, time);
  if (!pulse(game[side], row, time)) return false;
  rememberFields(game, time);
  return true;
}

function moveContactSelection(game, direction) {
  const ports = game[game.playerSide].ports;
  for (let step = 1; step <= ports.length; step++) {
    const row = (game.selectedRow + ports.length + direction * step) % ports.length;
    if (ports[row].fields.length) {
      game.selectedRow = row;
      return;
    }
  }
}

function planEnemy(game, time) {
  const enemySide = opposite(game.playerSide);
  const team = game[enemySide];
  if (team.ammo <= 0 || time < game.nextShot) return;
  const margin = () => ownership(game, time).reduce((score, field, row) => {
    const owner = field === 'neutral' ? game.fieldColors[row] : field;
    return score + Number(owner === enemySide) - Number(owner === game.playerSide);
  }, 0);
  const current = margin();
  const skill = levelOf(game.target).level / 999;
  let bestRow = -1;
  let bestScore = 0;
  team.ports.forEach((port, row) => {
    if (!port.fields.length || portPowered(port, time)) return;
    const mate = team.ports[port.mate];
    const needsMate = mate && !portPowered(mate, time);
    if (needsMate && (team.ammo < 2 || time > FIRING_TIME - 1)) return;

    const previous = port.fired;
    const matePrevious = mate?.fired;
    port.fired = time;
    if (needsMate) mate.fired = time;
    const gain = margin() - current;
    port.fired = previous;
    if (needsMate) mate.fired = matePrevious;
    if (gain <= 0) return;

    const score = gain * (needsMate ? .39 : 1) + (port.component === 'coil' ? .35 : 0) + Math.random() * (.65 - .5 * skill);
    if (score > bestScore) {
      bestScore = score;
      bestRow = row;
    }
  });
  if (bestRow >= 0) fireContact(game, enemySide, bestRow, time);
  const timeLeft = FIRING_TIME - time;
  game.nextShot = time + clamp(timeLeft / (team.ammo + 1) * .79, .37, 4);
}

function showDuelResult(game, fields) {
  const mine = fields.filter(field => field === game.playerSide).length;
  const theirs = fields.filter(field => field === opposite(game.playerSide)).length;
  const won = mine > theirs;
  const summary = mine + ' : ' + theirs;
  state = 'duel-result';
  keys.clear();
  game.phase.textContent = won ? 'Übernommen' : 'Abgewehrt';
  game.phase.classList.add(won ? 'player-side' : 'enemy-side');
  game.status.textContent = game.phase.textContent + ' · ' + summary + ' (Du : KI). Drücke eine Taste, um fortzufahren.';
  game.continueButton = dialogButton('Weiter', () => applyDuelResult(game, won, summary));
  game.continueButton.className = 'primary';
  game.continueButton.focus();
}

function applyDuelResult(game, won, summary) {
  if (state !== 'duel-result' || game !== duel) return;
  duel = null;
  if (won) {
    if (player.type === 0) player.coreHp = player.hp;
    player.type = game.target.type;
    player.hp = Math.max(1, game.target.hp);
    player.x = game.target.x;
    player.z = game.target.z;
    player.cooldown = 0;
    resume();
    removeFoe(game.target);
    if (state === 'play') notice(summary + ' · ' + levelOf(player).name + ' übernommen.');
  } else if (player.type !== 0) {
    player.type = 0;
    player.hp = player.coreHp;
    player.cooldown = 0;
    resume();
    hud();
    notice(summary + ' · Übernahme verloren. Du steuerst wieder Funke.');
  } else {
    finish(false);
    paragraph(summary + ' · Platinenkampf verloren.');
  }
}

function duelTime(game, now = performance.now()) {
  return (now - game.started) / 1000 - ORIENTATION;
}

function sideClass(game, side) {
  return side === game.playerSide ? 'player-side' : 'enemy-side';
}

function drawDroidBadge(canvas, type, facing) {
  const ctx = canvas.getContext('2d');
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(facing, 1);
  function polygon(fill, points) {
    ctx.beginPath();
    points.forEach(([x,y], index) => index ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  const span = 15 + type.level * .009;
  polygon('#09141b', [[-span-4,9],[-span-1,15],[span,14],[span+8,8],[span,4]]);
  polygon('#405965', [[-span,-5],[-span,6],[-span/2,13],[span/2,13],[span,5],[span,-5]]);
  polygon(type.color, [[-span,-5],[-span/2,-15],[span/2,-15],[span,-5],[span/2,5],[-span/2,5]]);
  polygon('#d2e8e5', [[-span/2,-14],[span/2,-14],[span-5,-7],[-span/2,-8]]);
  polygon('#19333b', [[span/2,-5],[span+6,-5],[span+6,3],[span/2,3]]);
  polygon(type.color, [[span,-4],[span+6,-4],[span+6,-1],[span,-1]]);
}

function chooseSide(game, playerSide, now = performance.now()) {
  if (duel !== game || duelTime(game, now) >= 0) return;
  game.playerSide = playerSide;
  game.selectedRow = game[playerSide].ports.findIndex(port => port.fields.length);
  for (const side of sides) {
    const team = game[side];
    const own = side === playerSide;
    const type = levelOf(own ? player : game.target);
    team.ammo = charges(type.level);
    team.header.className = 'duelist ' + sideClass(game, side);
    team.title.textContent = type.name + ' · Level ' + type.level;
    team.role.textContent = own ? 'Du' : 'KI';
    drawDroidBadge(team.portrait, type, side === 'left' ? 1 : -1);
    team.choice.setAttribute('aria-pressed', String(own));
    team.meter.classList.toggle('enemy-meter', !own);
    team.meter.setAttribute('aria-hidden', String(!own));
    team.buttons.forEach((button, row) => {
      button.className = 'port ' + sideClass(game, side);
      button.classList.toggle('disconnected', !team.ports[row].fields.length);
    });
  }
}

function openDuel() {
  const target = nearestFoe(2.15);
  if (!target) {
    notice('Geh in Sichtweite näher an einen Feinddroiden heran.');
    return;
  }
  show('duel', 'Platinenkampf');
  const boostOnLeft = Math.random() < .5;
  const flip = Math.random() < .5;
  const game = {
    target, started: performance.now(), nextShot: 1.2, playerSide: 'left',
    left: makeSide(boostOnLeft, flip), right: makeSide(!boostOnLeft, !flip),
    renderedPhase: null
  };
  duel = game;
  const head = document.createElement('div');
  head.className = 'duel-head';
  const choices = document.createElement('div');
  choices.className = 'side-choices';
  choices.setAttribute('role', 'group');
  choices.setAttribute('aria-label', 'Platinenseite wählen');
  const board = document.createElement('div');
  board.className = 'board';
  game.canvas = document.createElement('canvas');
  game.canvas.id = 'circuit';
  game.canvas.setAttribute('aria-hidden', 'true');
  board.append(game.canvas);

  for (const side of sides) {
    const team = game[side];
    const isLeft = side === 'left';
    if (!isLeft) {
      game.phase = document.createElement('span');
      game.phase.className = 'duel-phase';
      head.append(game.phase);
      board.append(document.createElement('div'));
    }
    team.header = document.createElement('div');
    team.portrait = document.createElement('canvas');
    team.portrait.className = 'droid-badge';
    team.portrait.width = 70;
    team.portrait.height = 36;
    team.portrait.setAttribute('aria-hidden', 'true');
    team.title = document.createElement('strong');
    team.role = document.createElement('span');
    team.role.className = 'duel-role';
    team.ammoElement = document.createElement('span');
    team.ammoElement.className = 'ammo';
    team.header.append(team.portrait, team.title, team.role, team.ammoElement);
    head.append(team.header);
    const label = isLeft ? 'Links' : 'Rechts';
    team.choice = dialogButton(label + (team.boosted ? ' · Dreifachabzweig + Spule' : ''), () => chooseSide(game, side), choices);
    team.meter = document.createElement('div');
    team.meter.className = 'duel-meter';
    team.meter.setAttribute('role', 'progressbar');
    team.meter.setAttribute('aria-label', 'Zeitskala');
    team.meter.setAttribute('aria-valuemin', '0');
    team.meter.setAttribute('aria-valuemax', String(TIMER_LIGHTS));
    team.lights = Array.from({length: TIMER_LIGHTS}, () => {
      const light = document.createElement('span');
      light.setAttribute('aria-hidden', 'true');
      team.meter.append(light);
      return light;
    });
    if (isLeft) board.append(team.meter);
    const ports = document.createElement('div');
    ports.className = 'ports';
    team.contacts = ports;
    team.buttons = team.ports.map((port, row) => {
      const component = components[port.component];
      const control = document.createElement('button');
      control.addEventListener('focus', () => {
        if (duel === game && game.playerSide === side) game.selectedRow = row;
      });
      control.addEventListener('click', () => {
        if (duel !== game || game.playerSide !== side) return;
        game.selectedRow = row;
        fireContact(game, side, row, duelTime(game));
      });
      let symbol = component.symbol;
      if (port.fields.length === 3) symbol = '⑂×3';
      if (port.component === 'coil' && !isLeft) symbol = '◂';
      control.textContent = (row + 1) + ' ' + symbol;
      const fields = port.fields.map(field => field + 1).join(', ');
      control.title = label + ' · Kontakt ' + (row + 1) + ' · ' + component.name +
        (port.fields.length ? ' · ' + (port.fields.length === 1 ? 'Feld ' : 'Felder ') + fields : ' · nicht angeschlossen') +
        (port.component === 'invert' ? ' · speist die Gegenseite' : '');
      control.setAttribute('aria-label', control.title);
      ports.append(control);
      return control;
    });
    board.append(ports);
    if (!isLeft) board.append(team.meter);
  }
  chooseSide(game, 'left', game.started);
  const legend = document.createElement('div');
  legend.className = 'legend';
  Object.values(components).forEach(({symbol,name}) => {
    const item = document.createElement('span');
    item.textContent = symbol + ' ' + name;
    legend.append(item);
  });
  game.status = document.createElement('p');
  game.status.className = 'duel-status';
  game.status.setAttribute('role', 'status');
  modal.append(head, choices, board, legend, game.status);
  tickDuel(game.started);
}

function drawDeadEnd(ctx, x, y, direction, length, tint) {
  const end = x + direction * length;
  ctx.lineWidth = 2;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = tint;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(end, y);
  ctx.moveTo(end, y - 5);
  ctx.lineTo(end, y + 5);
  ctx.stroke();
  ctx.fillStyle = '#09141b';
  ctx.fillRect(end - 2, y - 2, 4, 4);
  ctx.strokeRect(end - 2, y - 2, 4, 4);
}

function drawCoilMarker(ctx, x, y, direction, tint, active) {
  ctx.fillStyle = '#09141b';
  ctx.fillRect(x - 9, y - 7, 18, 14);
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.moveTo(x + direction * 7, y);
  ctx.lineTo(x - direction * 2, y - 5);
  ctx.lineTo(x - direction * 2, y - 2);
  ctx.lineTo(x - direction * 7, y - 2);
  ctx.lineTo(x - direction * 7, y + 2);
  ctx.lineTo(x - direction * 2, y + 2);
  ctx.lineTo(x - direction * 2, y + 5);
  ctx.closePath();
  if (active) {
    ctx.shadowColor = tint;
    ctx.shadowBlur = 7;
  }
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawTrace(ctx, tint, powered, points) {
  ctx.strokeStyle = tint;
  ctx.lineWidth = powered ? 2 : 1;
  ctx.beginPath();
  points.forEach(([x,y], index) => index ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.stroke();
}

function drawJunction(ctx, x, y, direction, size, tint) {
  const branch = x + direction * 5;
  ctx.fillStyle = '#09141b';
  ctx.fillRect(x - 9, y - 8, 18, 16);
  ctx.strokeStyle = tint;
  ctx.lineWidth = 1.3;
  for (let index = 0; index < size; index++) {
    const branchY = y + (index - (size - 1) / 2) * 5;
    ctx.beginPath();
    ctx.moveTo(x - direction * 7, y);
    ctx.lineTo(x - direction * 2, y);
    ctx.lineTo(branch, branchY);
    ctx.lineTo(x + direction * 8, branchY);
    ctx.stroke();
  }
  ctx.fillStyle = tint;
  ctx.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
}

function drawConverter(ctx, x, y, direction, input, output) {
  ctx.fillStyle = '#09141b';
  ctx.fillRect(x - 10, y - 8, 20, 16);
  for (const [sign,tint] of [[-direction,input],[direction,output]]) {
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x + sign * 8, y);
    ctx.lineTo(x, y + 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#09141b';
  ctx.fillRect(x - 1, y - 5, 2, 10);
}

function drawCircuit(game, fields, time) {
  const canvas = game.canvas;
  const ctx = canvas.getContext('2d');
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const step = height / FIELD_COUNT;
  const middle = width / 2;
  const y = row => step * (row + .5);
  const lamp = clamp(step * .68, 11, 22);
  const canvasLeft = canvas.getBoundingClientRect().left;
  const palette = {
    [game.playerSide]: '#71edca', [opposite(game.playerSide)]: '#ff9a79',
    contested: '#e0bd79', neutral: '#314853'
  };
  for (const side of sides) {
    const team = game[side];
    const sign = side === 'left' ? -1 : 1;
    const color = palette[side];
    const contacts = team.contacts.getBoundingClientRect();
    const startX = (side === 'left' ? contacts.right : contacts.left) - canvasLeft;
    const endX = middle + sign * lamp * .72;
    const componentX = startX + (endX - startX) * .4;
    const rows = team.ports.map((port, row) => ({port, row, active:portOutput(team, row, time)}));
    rows.sort((a, b) => Number(a.active) - Number(b.active));
    rows.forEach(({port, row, active}) => {
      if (!port.fields.length) {
        const length = clamp(Math.abs(endX - startX) * .17, 7, 30);
        drawDeadEnd(ctx, startX, y(row), -sign, length, '#667e82');
        return;
      }
      const restColor = side === game.playerSide ? '#315951' : '#65443d';
      const powered = portPowered(port, time);
      const incomingColor = powered ? color : restColor;
      const isConverter = port.component === 'invert';
      const outputColor = isConverter ? palette[opposite(side)] : color;

      if (port.mate !== null) {
        if (row > port.mate) return;
        const centerY = (y(row) + y(port.mate)) / 2;
        for (const input of [row, port.mate]) {
          const lit = portPowered(team.ports[input], time);
          drawTrace(ctx, lit ? color : restColor, lit, [
            [startX, y(input)], [componentX + sign * 22, y(input)], [componentX, centerY]
          ]);
        }
        drawTrace(ctx, active ? color : restColor, active, [
          [componentX, centerY], [endX + sign * 22, y(port.fields[0])], [endX, y(port.fields[0])]
        ]);
        drawJunction(ctx, componentX, centerY, sign, 2, active ? color : '#a9b5b5');
        return;
      }

      drawTrace(ctx, incomingColor, powered, [[startX, y(row)], [componentX, y(row)]]);
      const wireColor = active ? outputColor : restColor;
      const markerColor = active ? color : '#a9b5b5';
      const [first, second, third] = port.fields;
      if (third !== undefined) {
        const secondNodeX = componentX + (endX - componentX) * .49;
        const secondNodeY = (y(second) + y(third)) / 2;
        const bend = Math.min(20, Math.abs(endX - secondNodeX) * .4);
        drawTrace(ctx, wireColor, active, [[componentX, y(row)], [endX, y(first)]]);
        drawTrace(ctx, wireColor, active, [
          [componentX, y(row)], [secondNodeX + sign * bend, secondNodeY], [secondNodeX, secondNodeY]
        ]);
        for (const field of [second, third]) {
          drawTrace(ctx, wireColor, active, [
            [secondNodeX, secondNodeY], [endX + sign * bend, y(field)], [endX, y(field)]
          ]);
        }
        drawJunction(ctx, secondNodeX, secondNodeY, -sign, 2, markerColor);
      } else {
        for (const field of port.fields) {
          const bend = field === row ? 0 : 24;
          drawTrace(ctx, wireColor, active, [
            [componentX, y(row)], [endX + sign * bend, y(field)], [endX, y(field)]
          ]);
        }
      }
      if (port.component === 'split') {
        drawJunction(ctx, componentX, y(row), -sign, 2, markerColor);
      } else if (isConverter) {
        drawConverter(ctx, componentX, y(row), -sign, color, outputColor);
      } else if (port.component === 'coil') {
        drawCoilMarker(ctx, componentX, y(row), -sign, markerColor, active);
      } else if (port.component === 'damp') {
        ctx.fillStyle = '#09141b';
        ctx.fillRect(componentX - 6, y(row) - 6, 12, 12);
        ctx.fillStyle = markerColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(components.damp.symbol, componentX, y(row));
      }
    });
  }
  fields.forEach((field, row) => {
    ctx.fillStyle = palette[field];
    ctx.fillRect(middle - lamp * .65, y(row) - lamp / 2, lamp * 1.3, lamp);
    if (field === 'contested') {
      ctx.fillStyle = '#10232a';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×', middle, y(row));
    }
  });
}

function tickDuel(now) {
  const game = duel;
  if (!game) return;
  const time = duelTime(game, now);
  const preparing = time < 0;
  const firing = !preparing && time < FIRING_TIME;
  rememberFields(game, time);
  if (firing) planEnemy(game, time);

  const phase = preparing ? 'Orientierung' : firing ? 'Duell' : 'Entladen';
  if (game.renderedPhase !== phase) {
    game.renderedPhase = phase;
    game.phase.textContent = phase;
    game.status.textContent = preparing ? 'Wähle deine Seite mit ← oder → oder über die Schaltflächen.' : firing ?
      '↑ / ↓ Kontakt wählen · Leertaste feuern. × markiert umkämpfte Felder.' :
      'Es wird gewertet, sobald alle gewöhnlichen Ladungen erloschen sind. Spulen bleiben an.';
    sides.forEach(side => game[side].choice.disabled = !preparing);
  }

  const fraction = preparing ? (time + ORIENTATION) / ORIENTATION : (FIRING_TIME - time) / FIRING_TIME;
  const lit = clamp(Math.ceil(TIMER_LIGHTS * fraction), 0, TIMER_LIGHTS);
  let chargeRemaining = false;
  for (const side of sides) {
    const team = game[side];
    team.meter.setAttribute('aria-valuenow', String(lit));
    team.lights.forEach((light, index) => light.classList.toggle('lit', index < lit));
    team.ammoElement.textContent = '▸'.repeat(team.ammo) + ' ' + team.ammo;
    team.ammoElement.setAttribute('aria-label', team.ammo + ' Impulse');
    team.buttons.forEach((button, row) => {
      const port = team.ports[row];
      const active = portPowered(port, time);
      if (active && port.component !== 'coil') chargeRemaining = true;
      button.classList.toggle('live', active);
      button.classList.toggle('current-contact', firing && side === game.playerSide && row === game.selectedRow);
      button.disabled = !firing || side !== game.playerSide || !port.fields.length || !team.ammo || active;
    });
  }
  const fields = rememberFields(game, time);
  drawCircuit(game, fields, time);
  if (!preparing && !firing && !chargeRemaining) showDuelResult(game, fields);
}

function makeRenderer() {
  const gl = world.getContext('webgl', {alpha:false, antialias:true});
  if (!gl) throw new Error('WebGL ist in diesem Browser nicht verfügbar.');
  function compile(kind, source) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, `
    attribute vec3 position;
    attribute vec3 color;
    uniform mat4 viewProjection;
    varying vec3 shade;
    varying float depth;
    void main() {
      gl_Position = viewProjection * vec4(position, 1.0);
      depth = gl_Position.w;
      shade = color;
    }
  `));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec3 shade;
    varying float depth;
    void main() {
      float haze = smoothstep(13.0, 42.0, depth) * 0.58;
      gl_FragColor = vec4(mix(shade, vec3(0.037, 0.062, 0.083), haze), 1.0);
    }
  `));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.027,.047,.063,1);
  const position = gl.getAttribLocation(program, 'position');
  const color = gl.getAttribLocation(program, 'color');
  const projection = gl.getUniformLocation(program, 'viewProjection');
  const dynamicBuffer = gl.createBuffer();
  const cachedColors = new Map();

  function rgb(hex) {
    if (!cachedColors.has(hex)) {
      const num = Number.parseInt(hex.slice(1), 16);
      cachedColors.set(hex, [(num >> 16) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255]);
    }
    return cachedColors.get(hex);
  }

  function triangle(mesh, a, b, c, tint, light) {
    const [r,g,bv] = rgb(tint).map(channel => channel * light);
    for (const point of [a,b,c]) mesh.push(...point, r,g,bv);
  }

  function quad(mesh, a, b, c, d, tint, light) {
    triangle(mesh, a,b,c,tint,light);
    triangle(mesh, a,c,d,tint,light);
  }

  function box(mesh, x, y, z, width, height, depth, tint, yaw = 0) {
    const dx = width / 2, dz = depth / 2;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const corners = [[-dx,-dz],[dx,-dz],[dx,dz],[-dx,dz]];
    const ring = h => corners.map(([u,v]) => [x + c*u+s*v, h, z-s*u+c*v]);
    const low = ring(y), high = ring(y + height);
    quad(mesh, high[0],high[1],high[2],high[3],tint,1);
    for (let side = 0; side < 4; side++) {
      const next = (side + 1) % 4;
      quad(mesh, low[side],low[next],high[next],high[side],tint,[.68,.78,.57,.84][side]);
    }
  }

  function prism(mesh, x, y, z, radius, height, tint, segments = 8, yaw = 0, upperRadius = radius) {
    for (let side = 0; side < segments; side++) {
      const a = yaw + side / segments * Math.PI * 2;
      const b = yaw + (side + 1) / segments * Math.PI * 2;
      const point = (angle, r, h) => [x + Math.sin(angle)*r, h, z+Math.cos(angle)*r];
      const topA = point(a, upperRadius, y+height), topB = point(b, upperRadius, y+height);
      triangle(mesh, [x,y+height,z], topA, topB, tint, 1);
      quad(mesh, point(a,radius,y), point(b,radius,y), topB, topA, tint, .72 + .15*Math.sin(a));
    }
  }

  function architecture(deck, index) {
    const mesh = [];
    box(mesh,0,-.17,0,26.4,.15,22.4,'#102029');
    for (let col = 0; col < 26; col++) {
      for (let row = 0; row < 22; row++) {
        const color = (col + row * 3) % 11 === 0 ? '#334e54' : deck.color;
        box(mesh,col-12.5,-.02,row-10.5,.974,.02,.974,color);
      }
    }
    walls.forEach(({x,z,w,d}) => {
      box(mesh,x,0,z,w,1.27,d,'#40535c');
      box(mesh,x,1.27,z,w+.07,.11,d+.07,'#647982');
    });
    doorways.forEach(({x,z,w,d}) => {
      box(mesh,x,.01,z,w+.20,.025,d+.20,'#598677');
      const vertical = w < d;
      for (const offset of [-1,1]) {
        const px = x + (vertical ? 0 : offset * 1.44);
        const pz = z + (vertical ? offset * 1.44 : 0);
        box(mesh,px,0,pz,.45,1.42,.45,'#70888d');
        box(mesh,px,1.42,pz,.27,.12,.27,'#86ddbb');
      }
    });
    for (const lift of lifts) {
      prism(mesh,lift.x,.015,lift.z,1.12,.10,'#4e8c82');
      prism(mesh,lift.x,.115,lift.z,.90,.04,'#71edca');
      prism(mesh,lift.x,.155,lift.z,.77,.03,'#224c4a');
      box(mesh,lift.x,.19,lift.z,.75,.03,.13,'#9bffe7');
      box(mesh,lift.x,.19,lift.z,.13,.03,.75,'#9bffe7');
    }
    for (const {x,z,w,d,kind} of furniture[index]) {
      if (kind === 'reactor') {
        prism(mesh,x,0,z,1.08,.32,'#6d7890');
        prism(mesh,x,.32,z,.78,1.34,'#7fadda',8,0,.62);
        prism(mesh,x,1.10,z,.85,.13,'#a5e1f6');
      } else if (kind === 'table') {
        box(mesh,x,0,z,1.7,.47,.44,'#526368');
        box(mesh,x,.47,z,w,.16,d,'#b38763');
        for (const u of [-.85,0,.85]) {
          box(mesh,x+u,0,z-1,.52,.33,.51,'#6c5348');
          box(mesh,x+u,0,z+1,.52,.33,.51,'#6c5348');
        }
      } else {
        const outer = kind === 'cargo' ? '#9a7652' : '#647f8d';
        box(mesh,x,0,z,w,.74,d,outer);
        for (const u of [-.33,0,.33]) {
          box(mesh,x+w*u,.74,z,w*.14,.16,d+.05,kind === 'cargo' ? '#c39a6f' : '#87aaa9');
        }
        if (kind === 'console') box(mesh,x,.76,z-.24,w*.78,.20,.21,'#73ffe0');
      }
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
    return {buffer, count:mesh.length / 6};
  }

  function drawBuffer(buffer, count) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(color, 3, gl.FLOAT, false, 24, 12);
    gl.enableVertexAttribArray(position);
    gl.enableVertexAttribArray(color);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  function vectorCross(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }
  function dot(a,b) { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
  function normalize(vector) {
    const length = Math.hypot(...vector);
    return vector.map(value => value / length);
  }

  function cameraMatrix(aspect) {
    const target = [player.x,.32,player.z];
    const horizontal = Math.cos(camera.pitch) * camera.zoom;
    const eye = [target[0]+Math.sin(camera.yaw)*horizontal,
      target[1]+Math.sin(camera.pitch)*camera.zoom,target[2]+Math.cos(camera.yaw)*horizontal];
    const back = normalize(eye.map((value, index) => value - target[index]));
    const right = normalize(vectorCross([0,1,0],back));
    const up = vectorCross(back,right);
    const near = .15, far = 100, focal = 1 / Math.tan(Math.PI / 7);
    const depth = (far + near) / (near - far);
    return new Float32Array([
      right[0]*focal/aspect,up[0]*focal,back[0]*depth,-back[0],
      right[1]*focal/aspect,up[1]*focal,back[1]*depth,-back[1],
      right[2]*focal/aspect,up[2]*focal,back[2]*depth,-back[2],
      -dot(right,eye)*focal/aspect,-dot(up,eye)*focal,
      -dot(back,eye)*depth + 2*far*near/(near-far),dot(back,eye)
    ]);
  }

  function robot(mesh, body, friendly) {
    const tint = friendly ? '#71edca' : levelOf(body).color;
    const {x,z,heading} = body;
    const size = .40 + levelOf(body).level * .00013;
    prism(mesh,x,.015,z,size+.15,.012,'#13232a');
    prism(mesh,x,.07,z,size,.31,'#334651',8,heading,.94*size);
    prism(mesh,x,.38,z,.94*size,.29,tint,8,heading,.59*size);
    box(mesh,x+Math.sin(heading)*.32,.37,z+Math.cos(heading)*.32,.17,.13,.49,tint,heading);
    prism(mesh,x,.67,z,.11,.08,friendly ? '#edfff8' : body.attacking ? '#fff1aa' : '#593b51',6);
    if (!friendly && body.hp < levelOf(body).hp) {
      const width = .77 * body.hp / levelOf(body).hp;
      box(mesh,x,.83,z,.80,.058,.10,'#2b3541',camera.yaw);
      box(mesh,x,.89,z,width,.045,.095,tint,camera.yaw);
    }
  }

  const scenery = decks.map(architecture);
  return function render() {
    const scale = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(world.clientWidth * scale), h = Math.round(world.clientHeight * scale);
    if (!w || !h) return;
    if (world.width !== w || world.height !== h) {
      world.width = w;
      world.height = h;
    }
    gl.viewport(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(projection,false,cameraMatrix(w/h));
    const scene = scenery[deckIndex];
    drawBuffer(scene.buffer, scene.count);
    const mesh = [];
    doors.filter(door => !door.open).forEach(({x,z,w,d}) => box(mesh,x,.05,z,w,1.12,d,'#647c88'));
    foes().forEach(foe => robot(mesh,foe,false));
    if (player.hp > 0) robot(mesh,player,true);
    shots.forEach(shot => box(mesh,shot.x,.42,shot.z,.075,.075,.38,shot.friendly ? '#a7ffe6' : '#ffc2a3',shot.angle));
    gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.DYNAMIC_DRAW);
    drawBuffer(dynamicBuffer,mesh.length / 6);
  };
}

function adjustCamera(yaw = 0, pitch = 0, zoom = 0) {
  camera.yaw = angleDelta(0, camera.yaw + yaw);
  camera.pitch = clamp(camera.pitch + pitch, .36, 1.51);
  camera.zoom = clamp(camera.zoom + zoom, 6, 31);
}

const cameraMoves = {
  left:[-.22,0,0], right:[.22,0,0], up:[0,.13,0],
  down:[0,-.13,0], near:[0,0,-1.7], far:[0,0,1.7]
};
document.querySelectorAll('[data-camera]').forEach(button => {
  button.onclick = () => adjustCamera(...cameraMoves[button.dataset.camera]);
});
let drag = null;
world.addEventListener('pointerdown', event => {
  if (state !== 'play' || event.button !== 0 || drag) return;
  drag = {id:event.pointerId, x:event.clientX, y:event.clientY};
  world.setPointerCapture(event.pointerId);
});
world.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId) return;
  adjustCamera((event.clientX - drag.x) * .007, (event.clientY - drag.y) * .006);
  drag.x = event.clientX;
  drag.y = event.clientY;
});
for (const type of ['pointerup','pointercancel','lostpointercapture']) {
  world.addEventListener(type, event => {
    if (drag?.id === event.pointerId) drag = null;
  });
}
world.addEventListener('wheel', event => {
  if (state !== 'play') return;
  event.preventDefault();
  adjustCamera(0,0,Math.sign(event.deltaY)*1.3);
}, {passive:false});

const movement = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space']);
window.addEventListener('keydown', event => {
  if (state === 'duel') {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const time = duelTime(duel);
    const key = event.key === ' ' ? 'Space' : event.key?.startsWith('Arrow') ? event.key : event.code;
    if (time < 0 && ['ArrowLeft', 'ArrowRight'].includes(key)) {
      event.preventDefault();
      chooseSide(duel, key === 'ArrowLeft' ? 'left' : 'right');
    } else if (time >= 0 && time < FIRING_TIME) {
      if (key === 'ArrowUp' || key === 'ArrowDown') {
        event.preventDefault();
        moveContactSelection(duel, key === 'ArrowUp' ? -1 : 1);
      } else if (key === 'Space') {
        event.preventDefault();
        if (!event.repeat) fireContact(duel, duel.playerSide, duel.selectedRow, time);
      }
    }
    return;
  }
  if (state === 'duel-result') {
    if (event.repeat || ['Shift','Control','Alt','Meta','Tab','CapsLock'].includes(event.key)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    duel.continueButton.click();
    return;
  }
  if (state !== 'play') return;
  if (movement.has(event.code)) {
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    keys.add(event.code);
  } else if (!event.repeat) {
    if (event.code === 'KeyE') openDuel();
    if (event.code === 'KeyF') useLift();
    if (event.code === 'Escape') pause();
    if (event.code === 'KeyQ') adjustCamera(-.22);
    if (event.code === 'KeyR') adjustCamera(.22);
  }
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());
modal.addEventListener('cancel', event => {
  event.preventDefault();
  if (state === 'pause' || state === 'lift') resume();
});
document.querySelectorAll('[data-key]').forEach(button => {
  button.addEventListener('pointerdown', event => {
    if (state !== 'play') return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    keys.add(button.dataset.key);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    button.addEventListener(type, () => keys.delete(button.dataset.key));
  }
});
$('#pause').onclick = () => { if (state === 'play') pause(); };
$('[data-action="transfer"]').onclick = () => { if (state === 'play') openDuel(); };
$('[data-action="lift"]').onclick = () => { if (state === 'play') useLift(); };

function boot() {
  resetRun();
  let render;
  try {
    render = makeRenderer();
  } catch (error) {
    show('error', '3D-Ansicht nicht verfügbar');
    paragraph(error.message);
    return;
  }
  show('intro', 'Einsatz an Bord');
  paragraph('Sichere drei Decks. Neutralisiere Feinddroiden mit der Bordwaffe oder übernimm einen Droiden aus der Nähe im Platinenkampf.');
  paragraph('WASD oder Pfeile zum Bewegen, Leertaste zum Feuern, E für die Übernahme, F für den Fahrstuhl. Ziehen dreht und neigt die Kamera.');
  dialogButton('Einsatz starten', start).className = 'primary';
  let previous = performance.now();
  function frame(now) {
    const dt = clamp((now - previous) / 1000, 0, .04);
    previous = now;
    if (state === 'play') tickShip(dt);
    if (state === 'duel') tickDuel(now);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
