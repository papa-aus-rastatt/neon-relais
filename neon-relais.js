'use strict';

const $ = selector => document.querySelector(selector);
const world = $('#world');
const modal = $('#modal');
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const centers = [[-6.5,-5.5],[6.5,-5.5],[-6.5,5.5],[6.5,5.5]];
const terminal = {x:-11.9, z:-5.8, w:.68, d:1.75, kind:'terminal'};
const chargeStation = {x:-9.6, z:-2.7};
const bulkheads = [
  { x:-13.1,z:0,w:.35,d:22.4 }, { x:13.1,z:0,w:.35,d:22.4 },
  { x:0,z:-11.1,w:26.4,d:.35 }, { x:0,z:11.1,w:26.4,d:.35 }
];
const shaftColors = ['#a3dcff','#ffce83','#c6abff'];

function makeDeck(name, profile, rooms, roster, color, passages, props) {
  const doorways = [];
  const walls = [...bulkheads];
  for (const [axis, extent, positions] of [
    ['z',11,passages.slice(0,2)], ['x',13,passages.slice(2)]
  ]) {
    const vertical = axis === 'z';
    const panel = (center, length) => vertical ?
      {x:0,z:center,w:.34,d:length} : {x:center,z:0,w:length,d:.34};
    let from = -extent;
    for (const center of positions.filter(value => value !== null)) {
      const start = center - 1.4;
      walls.push(panel((from + start) / 2, start - from));
      doorways.push(panel(center, 2.8));
      from = center + 1.4;
    }
    walls.push(panel((from + extent) / 2, extent - from));
  }
  return {
    name, profile, rooms, roster, color, walls, doorways,
    furniture: [...props.map(([x,z,w,d,kind]) => ({x,z,w,d,kind})), terminal]
  };
}

const ships = [
  {
    name:'USF Vigilant', start:2,
    hull:[[53,105],[114,98],[153,31],[330,31],[378,66],[461,66],[512,103],[666,103],
      [724,139],[734,174],[699,182],[641,182],[613,218],[193,218],[173,178],[62,150]],
    shafts:[
      {label:'A', x:228, stops:[0,1,2], platform:{x:-9.6,z:-8.3}, exit:{x:-9.6,z:-7.3}},
      {label:'B', x:395, stops:[1,3,4], platform:{x:9.6,z:-8.3}, exit:{x:9.6,z:-7.3}},
      {label:'C', x:536, stops:[2,3], platform:{x:9.6,z:7.5}, exit:{x:9.6,z:6.4}}
    ],
    decks:[
      makeDeck('Kommandodeck',[160,37,206],['Messe','Navigation','Bereitschaft','Brücke'],
        [[0,2],[1,3],[2,2],[3,4]],'#293f54',[-5.5,6.5,-6.5,null],
        [[-6.5,-5.5,2.7,1.2,'table'],[6.5,-8.7,2.8,1.2,'console'],[-6.5,8.5,2.5,1.2,'cargo'],[6.5,8.5,3.8,1.3,'console']]),
      makeDeck('Kommunikation',[170,73,325],['Leitstelle','Funkraum','Relais','Archiv'],
        [[1,2],[2,1],[3,2]],'#263e4d',[-6.5,null,-7,7],
        [[-6,-8.5,2.8,1.1,'console'],[6,-7.8,2.5,1.2,'machinery'],[-6,7.8,2.8,1.4,'machinery'],[6,8.7,2.5,1.4,'cargo']]),
      makeDeck('Hangar',[70,109,593],['Frachthalle','Wartung','Andockkontrolle','Lager'],
        [[1,1],[2,1],[3,2]],'#25434a',[-5.5,5.5,-6.5,6.5],
        [[-6.5,-8.7,2.1,1.3,'cargo'],[6.5,-8.7,2.5,1.1,'machinery'],[-6.5,8.5,2.3,1.1,'console'],[6.5,8.5,2.6,1.3,'cargo']]),
      makeDeck('Maschinendeck',[267,145,443],['Kühlwerk','Reaktorkammer','Pumpenraum','Werkstatt'],
        [[0,1],[1,3],[2,2],[3,2]],'#3b3546',[-5,5.8,null,6.5],
        [[-6.5,-8.7,2.5,1.2,'machinery'],[6.5,-5.5,2.2,2.2,'reactor'],[-6.5,8.5,2.5,1.3,'machinery'],[6.5,8.5,2.5,1.2,'console']]),
      makeDeck('Frachtkiel',[210,181,394],['Frachtbüro','Staukammer','Palettenlager','Schleuse'],
        [[1,2],[2,2],[3,3]],'#463b32',[null,6.2,-6.5,6.5],
        [[-6.6,-7.8,2.4,1.3,'console'],[6,-8.3,2.8,1.4,'cargo'],[-6.4,8.4,3.4,1.2,'cargo'],[6.1,8.5,2.8,1.1,'machinery']])
    ]
  },
  {
    name:'USF Meridian', start:0,
    hull:[[66,91],[143,68],[214,33],[528,33],[571,67],[676,73],[724,135],[708,171],
      [616,191],[554,218],[235,218],[179,180],[105,174],[67,146]],
    shafts:[
      {label:'A', x:274, stops:[0,2], platform:{x:-9.6,z:-8.3}, exit:{x:-9.6,z:-7.3}},
      {label:'B', x:497, stops:[1,2,3], platform:{x:9.6,z:-8.3}, exit:{x:9.6,z:-7.3}}
    ],
    decks:[
      makeDeck('Pilotenzentrale',[204,45,338],['Empfang','Flugkontrolle','Messe','Sensorik'],
        [[1,1],[2,2],[3,2]],'#284456',[-7,null,-6.5,6.5],
        [[-6,-7.4,2.4,1.1,'console'],[6.2,-8.5,3,1.1,'console'],[-6.5,5.5,2.7,1.2,'table'],[6.7,8.6,2.6,1.2,'machinery']]),
      makeDeck('Versorgung',[121,86,544],['Verteilung','Lebenserhaltung','Material','Notversorgung'],
        [[0,2],[1,3],[3,2]],'#3b4336',[-5.5,7.2,-7,null],
        [[-6.5,-8.7,2.7,1.3,'cargo'],[6.5,-5.5,2.2,2.2,'reactor'],[-6.6,8,2.6,1.3,'cargo'],[6.2,8.7,2.7,1.2,'machinery']]),
      makeDeck('Laborverbund',[103,127,585],['Diagnostik','Probenraum','Prüfstand','Entwicklung'],
        [[0,1],[1,3],[2,2],[3,4]],'#3c354a',[-6.3,5.2,-5.4,7.3],
        [[-6.8,-8.7,2.5,1.1,'console'],[6,-7.7,2.2,1.4,'cargo'],[-6.5,5.5,2.2,2.2,'reactor'],[6.4,8.3,2.5,1.3,'console']]),
      makeDeck('Unterfracht',[228,168,383],['Schleuse','Frachtkontrolle','Container','Servicedepot'],
        [[1,2],[2,2],[3,3]],'#41403a',[null,5.5,-6.2,7.5],
        [[-6,-8.7,2.6,1.3,'machinery'],[6.5,-7.6,2.6,1.3,'console'],[-6.4,8.4,3,1.4,'cargo'],[6.2,8.3,3,1.4,'cargo']])
    ]
  }
];

const player = { x: -8.5, z: -6.5, heading: 0, type: 0, hp: levels[0].hp, coreHp: levels[0].hp, cooldown: 0 };
const camera = { yaw: 0, pitch: 1.02, zoom: 16 };
const keys = new Set();
const shots = [];
const statistics = {destroyed:0, captured:0, rejected:0};
const disabledStops = new Set();
let ship = ships[0];
let deckIndex = ship.start;
let state = 'intro';
let duel = null;
let doors = [];
let noticeTime = 0;
let libraryStep = null;

function levelOf(body) { return levels[body.type]; }
function activeDeck() { return ship.decks[deckIndex]; }
function chargerOnDeck() { return deckIndex === ship.start ? chargeStation : null; }
function foes() { return activeDeck().foes; }
function shaftsAt(index) { return ship.shafts.filter(shaft => shaft.stops.includes(index)); }
function shaftColor(shaft) { return shaftColors[ship.shafts.indexOf(shaft)]; }
function stopKey(shaft, index) { return shaft.label + '-' + index; }
function stopEnabled(shaft, index) {
  return shaft.stops.includes(index) && !disabledStops.has(stopKey(shaft,index));
}

function setCurrentStop(shaft, enabled) {
  if (!shaft.stops.includes(deckIndex)) return;
  const key = stopKey(shaft,deckIndex);
  if (enabled) disabledStops.delete(key);
  else disabledStops.add(key);
}
function roomAt(body) { return Number(body.x >= 0) + 2 * Number(body.z >= 0); }
function secured(deck) { return deck.foes.length === 0; }

function resetRun() {
  deckIndex = ship.start;
  disabledStops.clear();
  missionTime = 0;
  Object.assign(statistics, {destroyed:0, captured:0, rejected:0});
  Object.assign(player, {x:-8.5,z:-6.5,heading:0,type:0,hp:levels[0].hp,coreHp:levels[0].hp,
    cooldown:0,minesPlaced:0,mineReadyAt:0});
  resetDroidBehavior(player);
  ship.decks.forEach(deck => {
    deck.wrecks = [];
    deck.mines = [];
    deck.blasts = [];
    deck.foes = deck.roster.map(([room,type], index) => {
      const [x,z] = centers[room];
      return resetDroidBehavior({
        x:x+2.2,z:z-.4,home:room,type,hp:levels[type].hp,heading:index*1.7,
        cooldown:.5+index*.2,waypoint:index%4,attacking:false,minesPlaced:0,mineReadyAt:0
      });
    });
  });
  resetDeck();
}

function resetDeck() {
  doors = activeDeck().doorways.map(door => ({ ...door, open: false }));
  shots.length = 0;
  hud();
}

function hud() {
  const level = levelOf(player);
  $('#ship-label').textContent = ship.name + ' · Bergungseinsatz';
  $('#deck').textContent = (deckIndex + 1) + ' · ' + activeDeck().name;
  $('#chassis').textContent = level.name + ' · ' + level.level;
  $('#health').textContent = Math.ceil(player.hp) + ' / ' + level.hp;
  $('#hostiles').textContent = foes().length + ' hier · ' + ship.decks.filter(secured).length + '/' + ship.decks.length + ' Decks gesichert';
  $('#room').textContent = activeDeck().rooms[roomAt(player)];
}

function notice(message) {
  $('#notice').textContent = message;
  noticeTime = 4;
}

function blocked(x, z, radius = .34) {
  function intersects(rect) {
    return Math.abs(x - rect.x) < rect.w / 2 + radius && Math.abs(z - rect.z) < rect.d / 2 + radius;
  }
  return activeDeck().walls.some(intersects) || activeDeck().furniture.some(intersects) ||
    doors.some(door => !door.open && intersects(door));
}

const SIGHT_RANGE = 8.5;
const SIGHT_HALF_ANGLE = Math.PI / 4;

function sightObstacles() {
  return [...activeDeck().walls, ...activeDeck().furniture, ...doors.filter(door => !door.open)];
}

function sightDistance(origin, dx, dz, range, obstacles) {
  const inverseX = 1 / (dx || Number.EPSILON);
  const inverseZ = 1 / (dz || Number.EPSILON);
  let nearest = range;
  for (const rect of obstacles) {
    const x1 = (rect.x - rect.w / 2 - origin.x) * inverseX;
    const x2 = (rect.x + rect.w / 2 - origin.x) * inverseX;
    const z1 = (rect.z - rect.d / 2 - origin.z) * inverseZ;
    const z2 = (rect.z + rect.d / 2 - origin.z) * inverseZ;
    const enter = Math.max(0, Math.min(x1, x2), Math.min(z1, z2));
    const leave = Math.min(nearest, Math.max(x1, x2), Math.max(z1, z2));
    if (enter <= leave) nearest = enter;
  }
  return nearest;
}

function visible(from, to) {
  const range = distance(from, to);
  if (!range) return true;
  return sightDistance(from, (to.x - from.x) / range, (to.z - from.z) / range, range, sightObstacles()) >= range;
}

function sightFan(foe, obstacles) {
  const samples = 32;
  const offsets = Array.from({length: samples + 1}, (_, index) =>
    SIGHT_HALF_ANGLE * (2 * index / samples - 1));
  for (const rect of obstacles) {
    for (const x of [rect.x - rect.w / 2, rect.x + rect.w / 2]) {
      for (const z of [rect.z - rect.d / 2, rect.z + rect.d / 2]) {
        if (Math.hypot(x - foe.x, z - foe.z) > SIGHT_RANGE) continue;
        const offset = angleDelta(foe.heading, aimAt(foe, {x, z}));
        if (Math.abs(offset) < SIGHT_HALF_ANGLE) {
          // Samples on either side of a corner separate the wall from the view past it.
          offsets.push(clamp(offset - .0001, -SIGHT_HALF_ANGLE, SIGHT_HALF_ANGLE),
            clamp(offset + .0001, -SIGHT_HALF_ANGLE, SIGHT_HALF_ANGLE));
        }
      }
    }
  }
  offsets.sort((a,b) => a - b);
  return offsets.map(offset => {
    const angle = foe.heading + offset;
    const dx = Math.sin(angle), dz = Math.cos(angle);
    const depth = sightDistance(foe, dx, dz, SIGHT_RANGE, obstacles);
    return [foe.x + dx * depth, .041, foe.z + dz * depth];
  });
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

function nearbyShaft() { return shaftsAt(deckIndex).find(shaft => distance(player, shaft.platform) < 1.65); }
function nearTerminal() { return distance(player, terminal) < 1.65; }

function nearestFoe(range) {
  let nearest = null;
  let best = range;
  for (const foe of foes()) {
    const gap = distance(foe, player);
    if (gap < best && canSeeDroid(player,foe) && visible(player, foe)) {
      nearest = foe;
      best = gap;
    }
  }
  return nearest;
}

function currentEvent() {
  if (player.repair) {
    return {label:'Reparatur abbrechen · ' + Math.ceil(player.repair.readyAt-missionTime) + ' s',
      action:() => cancelRepair(player)};
  }
  let nearest = null, limit = Infinity;
  function consider(point, range, label, action) {
    if (!point) return;
    const gap = distance(player,point);
    if (gap < range && gap < limit) {
      nearest = {label,action};
      limit = gap;
    }
  }
  const foe = nearestFoe(2.15);
  const shaft = nearbyShaft();
  if (foe) consider(foe,2.15,levelOf(foe).name + ' übernehmen',openDuel);
  if (shaft) {
    const status = stopEnabled(shaft,deckIndex) ? '' : ' · Halt aus';
    consider(shaft.platform,1.65,'Schacht ' + shaft.label + status,useLift);
  }
  consider(terminal,1.65,'Bordcomputer',openConsole);
  consider(chargerOnDeck(),1.65,'Aufladen',rechargeChassis);
  const wreck = hasAbility(player,'helper') ? nearestWreck(player) : null;
  if (wreck) consider(wreck,1.6,levelOf(wreck.body).name + ' reparieren',() => {
    if (beginRepair(player,wreck)) notice('Reparatur läuft. Bleib 30 Sekunden beim Wrack.');
  });
  return nearest ?? (canLayMine(player) ? {
    label:'Sprengladung legen · ' + (MINE_LIMIT-player.minesPlaced) + ' verfügbar',
    action:() => { if (layMine(player,true)) notice('Sprengladung gelegt.'); }
  } : null);
}

function triggerEvent() {
  const interaction = currentEvent();
  if (interaction) interaction.action();
  else notice('Hier ist kein Ereignis in Reichweite.');
}

function rechargeChassis() {
  const maxHealth = levelOf(player).hp;
  if (player.hp >= maxHealth) {
    notice('Integrität ist bereits vollständig geladen.');
    return;
  }
  player.hp = maxHealth;
  if (player.type === 0) player.coreHp = maxHealth;
  hud();
  notice('Chassis vollständig aufgeladen.');
}

function fire(body, angle, friendly) {
  if (body.cooldown > 0) return;
  const type = levelOf(body);
  body.cooldown = friendly ? type.reload : .77 + type.reload*.95;
  revealDroid(body);
  shots.push({x:body.x,z:body.z,angle,friendly,damage:type.damage,life:.85});
}

function removeFoe(foe, captured = false) {
  const index = foes().indexOf(foe);
  if (index < 0) return;
  cancelRepair(foe);
  if (!captured) activeDeck().wrecks.push({body:foe,x:foe.x,z:foe.z,repairer:null});
  statistics[captured ? 'captured' : 'destroyed']++;
  foes().splice(index,1);
  hud();
  if (ship.decks.every(secured)) {
    finish(true);
  } else if (secured(activeDeck())) {
    notice('Deck gesichert. Wähle im Fahrstuhl ein weiteres Deck.');
  }
}

function aimAt(from, to) { return Math.atan2(to.x - from.x, to.z - from.z); }

function seesPlayer(foe) {
  return distance(foe, player) < SIGHT_RANGE && canSeeDroid(foe,player) &&
    Math.abs(angleDelta(foe.heading, aimAt(foe, player))) <= SIGHT_HALF_ANGLE &&
    visible(foe, player);
}

function tickShip(dt) {
  missionTime += dt;
  tickDroidTransit();
  if (noticeTime > 0 && (noticeTime -= dt) <= 0) $('#notice').textContent = '';
  for (const door of doors) {
    door.open = [player, ...foes()].some(body => distance(body, door) < 1.45);
  }
  const before = {x:player.x,z:player.z};
  let x = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  let z = Number(keys.has('KeyS')) - Number(keys.has('KeyW'));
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
  tickRepair(player,false);
  updateCloak(player,distance(before,player) > .001,dt);
  tickDroids(dt);
  tickMines();
  if (state !== 'play') return;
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
      damageDroid(hit,shot.damage);
    }
    if (expired) shots.splice(index, 1);
    if (state !== 'play') break;
  }
  hud();
  const context = $('#context');
  const interaction = currentEvent();
  context.hidden = !interaction;
  context.textContent = interaction ? 'E · ' + interaction.label : '';
}

function show(next, title) {
  state = next;
  keys.clear();
  modal.className = next === 'duel' ? 'duel' :
    ['ship-selection','lift','console'].includes(next) ? 'ship-dialog' : '';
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
  libraryStep = null;
  keys.clear();
  modal.close();
  $('#pause').blur();
}

function start() {
  resetRun();
  resume();
  notice(ship.name + ' · Die Bordcomputer zeigen alle Schachtverbindungen.');
}

function finish(win) {
  duel = null;
  show('end', win ? 'Raumschiff gesichert' : 'Signal verloren');
  paragraph(win ? 'Alle Decks der ' + ship.name + ' sind gesichert.' : 'Dein Servicedroide ist ausgefallen.');
  dialogButton('Neuer Einsatz', start).className = 'primary';
  dialogButton('Schiff wechseln', selectShip);
}

function pause() {
  show('pause', 'Einsatz pausiert');
  dialogButton('Weiterspielen', resume).className = 'primary';
}

function shipProfile(parent, vessel, activeShaft = null, showStatus = true) {
  const profile = document.createElement('canvas');
  profile.className = 'ship-profile';
  profile.width = 760;
  profile.height = 242;
  profile.setAttribute('role','img');
  const showDisabled = showStatus && vessel === ship;
  const stops = vessel.shafts.map(shaft => 'Schacht ' + shaft.label + ': ' +
    shaft.stops.map(index => vessel.decks[index].name +
      (showDisabled && !stopEnabled(shaft,index) ? ' (Halt aus)' : '')).join(', '));
  profile.setAttribute('aria-label', vessel.name + ' · ' + stops.join(' · '));
  const ctx = profile.getContext('2d');
  ctx.fillStyle = '#0a151d';
  ctx.fillRect(0,0,760,242);
  ctx.strokeStyle = '#182a34';
  ctx.lineWidth = 1;
  for (let x = 20; x < 760; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 242);
    ctx.stroke();
  }
  for (let y = 12; y < 242; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0,y);
    ctx.lineTo(760,y);
    ctx.stroke();
  }
  ctx.beginPath();
  vessel.hull.forEach(([x,y], index) => index ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fillStyle = '#23353f';
  ctx.strokeStyle = '#55757f';
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
  const deckHeight = 28;
  vessel.decks.forEach((deck, index) => {
    const [x,y,width] = deck.profile;
    const here = showStatus && vessel === ship && index === deckIndex;
    ctx.fillStyle = here ? '#345c62' : '#3a4b55';
    ctx.strokeStyle = here ? '#85ead0' : '#617884';
    ctx.lineWidth = here ? 2 : 1;
    ctx.fillRect(x,y,width,deckHeight);
    ctx.strokeRect(x,y,width,deckHeight);
  });
  vessel.shafts.forEach((shaft, index) => {
    const yAt = stop => vessel.decks[stop].profile[1] + deckHeight / 2;
    const first = yAt(shaft.stops[0]);
    const last = yAt(shaft.stops.at(-1));
    const accent = shaftColors[index];
    const focused = !activeShaft || activeShaft === shaft;
    ctx.globalAlpha = focused ? 1 : .40;
    ctx.strokeStyle = '#111e26';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(shaft.x,first);
    ctx.lineTo(shaft.x,last);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    for (const offset of [-4,4]) {
      ctx.beginPath();
      ctx.moveTo(shaft.x+offset, first);
      ctx.lineTo(shaft.x+offset, last);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    for (let y = first + 5; y < last; y += 7) {
      ctx.beginPath();
      ctx.moveTo(shaft.x-4,y);
      ctx.lineTo(shaft.x+4,y);
      ctx.stroke();
    }
    ctx.fillStyle = accent;
    for (const stop of shaft.stops) {
      if (showDisabled && !stopEnabled(shaft,stop)) {
        ctx.fillStyle = '#283945';
        ctx.fillRect(shaft.x - 7, yAt(stop) - 3, 14, 6);
        ctx.strokeStyle = '#92a0a9';
        ctx.strokeRect(shaft.x - 7, yAt(stop) - 3, 14, 6);
      } else {
        ctx.fillStyle = accent;
        ctx.fillRect(shaft.x - 7, yAt(stop) - 3, 14, 6);
      }
    }
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 13px ui-monospace, monospace';
    ctx.fillText(shaft.label, shaft.x, Math.min(last+20,232));
    ctx.globalAlpha = 1;
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  vessel.decks.forEach((deck,index) => {
    const [x,y,width] = deck.profile;
    const isReachable = !activeShaft || stopEnabled(activeShaft,index);
    const label = (index + 1) + ' · ' + deck.name;
    const pipes = vessel.shafts.filter(shaft =>
      shaft.stops[0] <= index && shaft.stops.at(-1) >= index && shaft.x > x && shaft.x < x+width)
      .map(shaft => shaft.x).sort((a,b) => a-b);
    const edges = [x, ...pipes, x+width];
    let bestLeft = x, bestRight = x;
    for (let gap = 1; gap < edges.length; gap++) {
      const left = edges[gap-1] + 11;
      const right = edges[gap] - 11;
      if (right-left > bestRight-bestLeft) {
        bestLeft = left;
        bestRight = right;
      }
    }
    ctx.font = '600 14px system-ui, sans-serif';
    const center = (bestLeft+bestRight) / 2;
    ctx.fillStyle = isReachable ? '#e5f1f0' : '#9aabb1';
    ctx.fillText(label,center,y+deckHeight/2,bestRight-bestLeft);
  });
  parent.append(profile);
}

function selectShip() {
  show('ship-selection', 'Raumschiff wählen');
  const list = document.createElement('div');
  list.className = 'ship-picker';
  ships.forEach(vessel => {
    const card = document.createElement('article');
    const heading = document.createElement('h3');
    heading.textContent = vessel.name;
    const details = document.createElement('p');
    details.textContent = vessel.decks.length + ' Decks · ' + vessel.shafts.length + ' Schächte';
    card.append(heading, details);
    shipProfile(card, vessel, null, false);
    dialogButton(vessel.name + ' betreten', () => {
      ship = vessel;
      start();
    }, card);
    list.append(card);
  });
  modal.append(list);
}

function travel(shaft, destination) {
  if (state !== 'lift' || nearbyShaft() !== shaft || destination === deckIndex ||
      !stopEnabled(shaft,deckIndex) || !stopEnabled(shaft,destination)) return;
  followLift(shaft,destination);
  cancelRepair(player);
  revealDroid(player);
  deckIndex = destination;
  Object.assign(player, shaft.exit);
  resetDeck();
  resume();
  notice(activeDeck().name + ' · Schacht ' + shaft.label);
}

function useLift() {
  const shaft = nearbyShaft();
  if (!shaft) {
    notice('Geh zu einer Fahrstuhlplattform. Der Bordcomputer zeigt die Standorte.');
    return;
  }
  if (!stopEnabled(shaft,deckIndex)) {
    notice('Dieser Halt ist ausgeschaltet. Du kannst ihn am Bordcomputer einschalten.');
    return;
  }
  show('lift', ship.name + ' · Schacht ' + shaft.label);
  paragraph('Aktuelles Deck · ' + activeDeck().name);
  shipProfile(modal, ship, shaft);
  const list = document.createElement('div');
  list.className = 'lift-list';
  ship.decks.forEach((deck, index) => {
    const available = stopEnabled(shaft,index);
    const current = index === deckIndex;
    const status = current ? 'Hier' : !shaft.stops.includes(index) ? 'Kein Halt' :
      !available ? 'Halt aus' : secured(deck) ? 'Gesichert' : deck.foes.length + ' Feinddroiden';
    const button = dialogButton((index + 1) + ' · ' + deck.name + ' · ' + status, () => travel(shaft,index), list);
    button.disabled = current || !available;
  });
  modal.append(list);
  dialogButton('Schließen', resume);
}

const mapColors = { player:'#71edca', droid:'#ff9a79', lift:'#a3dcff', terminal:'#ffd18b', charge:'#b4e68b' };

function consoleDeckPlan(panel) {
  const plan = document.createElement('canvas');
  plan.className = 'deck-plan';
  plan.width = 520;
  plan.height = 416;
  plan.setAttribute('role', 'img');
  const deck = activeDeck();
  plan.setAttribute('aria-label', 'Plan für ' + deck.name + ' mit deiner Position, Fahrstuhl, Bordcomputer und aktiven Droiden');
  const ctx = plan.getContext('2d');
  const scale = 17;
  const x = value => plan.width / 2 + value * scale;
  const y = value => plan.height / 2 + value * scale;
  function rect({x:cx,z,w,d}, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x(cx - w/2), y(z - d/2), w * scale, d * scale);
  }
  function dot(body, color, radius) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x(body.x), y(body.z), radius, 0, Math.PI * 2);
    ctx.fill();
  }
  rect({x:0,z:0,w:26,d:22}, '#172931');
  deck.furniture.forEach(item => rect(item, '#2b424d'));
  deck.walls.forEach(wall => rect(wall, '#63808a'));
  doors.forEach(door => rect(door, door.open ? '#355d55' : '#719691'));
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d1e2e4';
  centers.forEach(([cx,cz], index) => ctx.fillText(deck.rooms[index], x(cx), y(cz - 4.25)));
  shaftsAt(deckIndex).forEach(shaft => {
    dot(shaft.platform, stopEnabled(shaft,deckIndex) ? shaftColor(shaft) : '#82949d', 8);
    ctx.fillStyle = '#13232a';
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(shaft.label,x(shaft.platform.x),y(shaft.platform.z));
  });
  dot(terminal, mapColors.terminal, 6);
  if (chargerOnDeck()) dot(chargeStation, mapColors.charge, 7);
  foes().forEach(foe => dot(foe, mapColors.droid, 4));
  dot(player, mapColors.player, 5);
  panel.append(plan);

  const legend = document.createElement('ul');
  legend.className = 'map-legend';
  const entries = [
    ['Du', mapColors.player], ['Feinddroiden', mapColors.droid],
    ['Fahrstuhl', mapColors.lift], ['Bordcomputer', mapColors.terminal]
  ];
  if (chargerOnDeck()) entries.push(['Ladestation', mapColors.charge]);
  for (const [label, color] of entries) {
    const item = document.createElement('li');
    const marker = document.createElement('span');
    marker.style.backgroundColor = color;
    item.append(marker, label);
    legend.append(item);
  }
  panel.append(legend);
}

function activeDroidPictures(panel) {
  const types = [...new Set(foes().map(foe => foe.type))];
  if (!types.length) {
    panel.textContent = 'Auf diesem Deck sind keine Feinddroiden mehr aktiv.';
    return;
  }

  let index = 0;
  const gallery = document.createElement('div');
  gallery.className = 'droid-gallery';
  const portrait = document.createElement('canvas');
  portrait.width = 224;
  portrait.height = 116;
  portrait.setAttribute('role', 'img');
  const profile = document.createElement('section');
  profile.className = 'droid-profile';
  function drawPortrait() {
    const type = levels[types[index]];
    portrait.setAttribute('aria-label', type.name + ' · Level ' + type.level + ' · Bild ' + (index + 1) + ' von ' + types.length);
    drawDroidBadge(portrait, type, 1);
    profile.replaceChildren();
    const title = document.createElement('h3');
    title.textContent = type.name + ' · Level ' + type.level;
    profile.append(title);
    consoleRows(profile,[
      ['Waffenstärke',type.damage + ' Schaden'],
      ['Schildstärke',Math.round(type.shield*100) + ' % Schadensreduktion'],
      ['Geschwindigkeit',type.speed.toLocaleString('de-DE') + ' m/s'],
      ['Wendigkeit',type.turnRate.toFixed(1).replace('.',',') + ' rad/s'],
      ['Intelligenz',type.intelligence + ' / 100'],
      ['Suche nach Sichtverlust',Math.round(type.searchTime) + ' s' + (type.level >= 500 ? ' · deckübergreifend' : '')]
    ]);
    if (type.abilities.length) {
      const list = document.createElement('ul');
      list.className = 'droid-abilities';
      for (const ability of type.abilities) {
        const [name, description] = abilityLabels[ability];
        const item = document.createElement('li');
        const label = document.createElement('strong');
        label.textContent = name;
        item.append(label,' – ' + description);
        list.append(item);
      }
      profile.append(list);
    }
  }
  libraryStep = direction => {
    index = (index + direction + types.length) % types.length;
    drawPortrait();
  };
  const previous = dialogButton('←', () => libraryStep(-1), gallery);
  previous.setAttribute('aria-label', 'Vorheriger Droide');
  gallery.append(portrait);
  const next = dialogButton('→', () => libraryStep(1), gallery);
  next.setAttribute('aria-label', 'Nächster Droide');
  previous.disabled = next.disabled = types.length < 2;
  panel.append(gallery,profile);
  drawPortrait();
}

function consoleRows(panel, rows) {
  const list = document.createElement('dl');
  list.className = 'console-data';
  for (const [label, value] of rows) {
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    list.append(term, detail);
  }
  panel.append(list);
}

function consoleStops(panel) {
  const hint = document.createElement('p');
  hint.textContent = 'Haltestellen auf ' + activeDeck().name + '. Ausgeschaltete Halte werden durchfahren.';
  const list = document.createElement('div');
  list.className = 'stop-list';
  for (const shaft of shaftsAt(deckIndex)) {
    const row = document.createElement('label');
    row.className = 'stop-switch';
    const name = document.createElement('span');
    name.textContent = 'Schacht ' + shaft.label + ' hält hier';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = stopEnabled(shaft,deckIndex);
    checkbox.addEventListener('change', () => setCurrentStop(shaft,checkbox.checked));
    row.append(name,checkbox);
    list.append(row);
  }
  panel.append(hint,list);
}

function openConsole() {
  if (!nearTerminal()) {
    notice('Geh zur goldfarbenen Konsole im ersten Raum.');
    return;
  }
  show('console', 'Bordcomputer');
  paragraph(ship.name + ' · Deck ' + (deckIndex + 1) + ' · ' + activeDeck().name);
  const links = document.createElement('nav');
  links.className = 'console-nav';
  links.setAttribute('aria-label', 'Bordcomputer');
  const panel = document.createElement('section');
  panel.className = 'console-panel';
  const pages = [
    ['Schiffsdaten', () => {
      shipProfile(panel, ship);
      consoleRows(panel, ship.decks.map((deck, index) => [
        (index + 1) + ' · ' + deck.name,
        shaftsAt(index).map(shaft => shaft.label + (stopEnabled(shaft,index) ? '' : ' aus')).join(' / ') + ' · ' + (secured(deck) ? 'Gesichert' : deck.foes.length + ' aktiv')
      ]));
    }],
    ['Deckdaten', () => consoleDeckPlan(panel)],
    ['Haltestellen', () => consoleStops(panel)],
    ['Droidenbibliothek', () => activeDroidPictures(panel)],
    ['Einsatzstatistik', () => consoleRows(panel, [
      ['Decks gesichert', ship.decks.filter(secured).length + ' / ' + ship.decks.length],
      ['Droiden ausgeschaltet', statistics.destroyed],
      ['Droiden übernommen', statistics.captured],
      ['Übernahmen abgewehrt', statistics.rejected],
      ['Aktuelles Chassis', levelOf(player).name + ' · Level ' + levelOf(player).level]
    ])]
  ];
  const buttons = pages.map(([label, render], index) => dialogButton(label, () => {
    buttons.forEach((button, current) => button.setAttribute('aria-pressed', String(current === index)));
    panel.setAttribute('aria-label', label);
    panel.replaceChildren();
    libraryStep = null;
    render();
  }, links));
  modal.append(links, panel);
  dialogButton('Abmelden', resume);
  buttons[0].click();
  buttons[0].focus();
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
// A block owns consecutive rows, including the empty rows needed by branches.
const circuitBlocks = {
  direct: [['direct', [0]]],
  damp: [['damp', [0]]],
  coil: [['coil', [0]]],
  invert: [['invert', [0]]],
  open: [['open', []]],
  split: [['split', [0,1]], ['open', []]],
  triple: [['split', [0,1,2]], ['open', []], ['open', []]],
  join: [['join', [0], 1], ['join', [0], 0]]
};
let previousBoardLayout = null;

function mirrorPorts(ports) {
  const oppositeRow = row => FIELD_COUNT - 1 - row;
  return [...ports].reverse().map(port => ({
    ...port,
    fields: port.fields.map(oppositeRow),
    mate: port.mate === null ? null : oppositeRow(port.mate)
  }));
}

function makeSide(boosted, flip) {
  const middle = boosted ?
    ['damp', 'triple', 'join', 'invert', 'split', 'coil'] :
    ['direct', 'split', 'join', 'direct', 'invert', 'open', 'damp', 'direct'];
  for (let index = middle.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [middle[index], middle[other]] = [middle[other], middle[index]];
  }

  const ports = [];
  for (const block of ['coil', ...middle, 'coil']) {
    const start = ports.length;
    for (const [component, fields, mate] of circuitBlocks[block]) {
      ports.push({
        component, fields: fields.map(field => start + field),
        mate: mate === undefined ? null : start + mate, fired: UNFIRED
      });
    }
  }
  return {boosted, ammo: 0, ports: flip ? mirrorPorts(ports) : ports};
}

function makeBoard() {
  const boostOnLeft = Math.random() < .5;
  const flip = Math.random() < .5;
  const board = {left:makeSide(boostOnLeft, flip), right:makeSide(!boostOnLeft, !flip)};
  const signature = () => sides.map(side => board[side].ports.map(port =>
    [port.component, port.fields, port.mate]));
  if (JSON.stringify(signature()) === previousBoardLayout) {
    const boosted = boostOnLeft ? board.left : board.right;
    boosted.ports = mirrorPorts(boosted.ports);
  }
  previousBoardLayout = JSON.stringify(signature());
  return board;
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
  if (!won) statistics.rejected++;
  if (won) {
    if (player.type === 0) player.coreHp = player.hp;
    cancelRepair(player);
    player.type = game.target.type;
    resetDroidBehavior(player);
    player.minesPlaced = game.target.minesPlaced;
    player.mineReadyAt = game.target.mineReadyAt;
    player.hp = Math.max(1,game.target.hp);
    player.x = game.target.x;
    player.z = game.target.z;
    player.cooldown = 0;
    resume();
    removeFoe(game.target, true);
    if (state === 'play') notice(summary + ' · ' + levelOf(player).name + ' übernommen.');
  } else if (player.type !== 0) {
    cancelRepair(player);
    player.type = 0;
    resetDroidBehavior(player);
    player.minesPlaced = 0;
    player.mineReadyAt = 0;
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
  ctx.scale(facing * canvas.width / 70, canvas.height / 36);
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
  const game = {
    ...makeBoard(),
    target, started: performance.now(), nextShot: 1.2, playerSide: 'left', renderedPhase: null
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
    team.meter.className = 'duel-meter meter-' + side;
    if (isLeft) {
      team.meter.setAttribute('role', 'progressbar');
      team.meter.setAttribute('aria-label', 'Zeitskala');
      team.meter.setAttribute('aria-valuemin', '0');
      team.meter.setAttribute('aria-valuemax', String(TIMER_LIGHTS));
    } else {
      team.meter.setAttribute('aria-hidden', 'true');
    }
    team.lights = Array.from({length: TIMER_LIGHTS}, () => {
      const light = document.createElement('span');
      light.setAttribute('aria-hidden', 'true');
      team.meter.append(light);
      return light;
    });
    board.append(team.meter);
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
      control.textContent = port.component === 'coil' && !isLeft ? '◂' : component.symbol;
      const fields = port.fields.map(field => field + 1).join(', ');
      control.title = label + ' · Kontakt ' + (row + 1) + ' · ' + component.name +
        (port.fields.length ? ' · ' + (port.fields.length === 1 ? 'Feld ' : 'Felder ') + fields : ' · nicht angeschlossen') +
        (port.component === 'invert' ? ' · speist die Gegenseite' : '');
      control.setAttribute('aria-label', control.title);
      ports.append(control);
      return control;
    });
    board.append(ports);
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
    neutral: '#314853'
  };
  for (const side of sides) {
    const team = game[side];
    const sign = side === 'left' ? -1 : 1;
    const color = palette[side];
    const contacts = team.contacts.getBoundingClientRect();
    const startX = (side === 'left' ? contacts.right : contacts.left) - canvasLeft;
    const endX = middle + sign * lamp * .65;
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
    const top = y(row) - lamp / 2;
    const halfWidth = lamp * .65;
    ctx.fillStyle = field === 'contested' ? palette.left : palette[field];
    ctx.fillRect(middle - halfWidth, top, halfWidth, lamp);
    ctx.fillStyle = field === 'contested' ? palette.right : palette[field];
    ctx.fillRect(middle, top, halfWidth, lamp);
    if (field === 'contested') {
      ctx.fillStyle = '#10232a';
      ctx.fillRect(middle - .6, top, 1.2, lamp);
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
      '↑ / ↓ Kontakt wählen · Leertaste feuern. Zweifarbige Felder sind umkämpft.' :
      'Es wird gewertet, sobald alle gewöhnlichen Ladungen erloschen sind. Spulen bleiben an.';
    sides.forEach(side => game[side].choice.disabled = !preparing);
  }

  const fraction = preparing ? (time + ORIENTATION) / ORIENTATION : (FIRING_TIME - time) / FIRING_TIME;
  const lit = clamp(Math.ceil(TIMER_LIGHTS * fraction), 0, TIMER_LIGHTS);
  game.left.meter.setAttribute('aria-valuenow', String(lit));
  let chargeRemaining = false;
  for (const side of sides) {
    const team = game[side];
    team.lights.forEach((light, index) => light.classList.toggle('lit', index < lit));
    team.ammoElement.textContent = team.ammo + (team.ammo === 1 ? ' Schuss' : ' Schüsse');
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

function rayBoxDistance(origin, direction, min, max) {
  let enter = 0, leave = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    if (Math.abs(direction[axis]) < 1e-8) {
      if (origin[axis] < min[axis] || origin[axis] > max[axis]) return Infinity;
      continue;
    }
    const a = (min[axis] - origin[axis]) / direction[axis];
    const b = (max[axis] - origin[axis]) / direction[axis];
    enter = Math.max(enter, Math.min(a,b));
    leave = Math.min(leave, Math.max(a,b));
    if (enter > leave) return Infinity;
  }
  return enter;
}

function droidUnderPointer(origin, direction, robots, obstacles) {
  let picked = null, nearest = Infinity;
  for (const body of robots) {
    const radius = .50 + levelOf(body).level * .00010;
    const min = [body.x-radius, .04, body.z-radius];
    const max = [body.x+radius, .76, body.z+radius];
    const distance = rayBoxDistance(origin, direction, min, max);
    if (distance < nearest) {
      nearest = distance;
      picked = body;
    }
  }
  if (!picked) return null;
  for (const {x,z,w,d,kind,open} of obstacles) {
    const height = kind === 'reactor' ? 1.66 : kind === 'table' ? .63 : kind === 'terminal' ? 1.20 : kind ? .97 : open === false ? 1.17 : 1.38;
    if (rayBoxDistance(origin, direction, [x-w/2,0,z-d/2], [x+w/2,height,z+d/2]) < nearest) return null;
  }
  return picked;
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
    uniform float opacity;
    void main() {
      float haze = smoothstep(13.0, 42.0, depth) * 0.58;
      gl_FragColor = vec4(mix(shade, vec3(0.037, 0.062, 0.083), haze), opacity);
    }
  `));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(.027,.047,.063,1);
  const position = gl.getAttribLocation(program, 'position');
  const color = gl.getAttribLocation(program, 'color');
  const projection = gl.getUniformLocation(program, 'viewProjection');
  const opacity = gl.getUniformLocation(program, 'opacity');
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

  function architecture(deck) {
    const mesh = [];
    box(mesh,0,-.17,0,26.4,.15,22.4,'#102029');
    for (let col = 0; col < 26; col++) {
      for (let row = 0; row < 22; row++) {
        const color = (col + row * 3) % 11 === 0 ? '#334e54' : deck.color;
        box(mesh,col-12.5,-.02,row-10.5,.974,.02,.974,color);
      }
    }
    deck.walls.forEach(({x,z,w,d}) => {
      box(mesh,x,0,z,w,1.27,d,'#40535c');
      box(mesh,x,1.27,z,w+.07,.11,d+.07,'#647982');
    });
    deck.doorways.forEach(({x,z,w,d}) => {
      box(mesh,x,.01,z,w+.20,.025,d+.20,'#598677');
      const vertical = w < d;
      for (const offset of [-1,1]) {
        const px = x + (vertical ? 0 : offset * 1.44);
        const pz = z + (vertical ? offset * 1.44 : 0);
        box(mesh,px,0,pz,.45,1.42,.45,'#70888d');
        box(mesh,px,1.42,pz,.27,.12,.27,'#86ddbb');
      }
    });
    for (const shaft of shaftsAt(deckIndex)) {
      const {x,z} = shaft.platform;
      prism(mesh,x,.015,z,1.12,.10,'#4e6873');
      prism(mesh,x,.115,z,.99,.04,'#273b46');
    }
    if (chargerOnDeck()) {
      const {x,z} = chargeStation;
      box(mesh,x,.01,z,1.8,.10,1.55,'#486755');
      box(mesh,x,.11,z,1.58,.04,1.35,'#253f39');
      box(mesh,x,.15,z-.54,1.4,.046,.09,'#b4e68b');
      box(mesh,x,.15,z+.54,1.4,.046,.09,'#b4e68b');
      quad(mesh, [x-.34,.17,z-.12],[x+.34,.17,z-.38],[x+.15,.17,z-.05],[x-.16,.17,z+.13],'#b4e68b',1);
      quad(mesh, [x-.04,.17,z-.10],[x+.35,.17,z-.10],[x-.34,.17,z+.38],[x-.16,.17,z+.07],'#b4e68b',1);
    }
    for (const {x,z,w,d,kind} of deck.furniture) {
      if (kind === 'terminal') {
        box(mesh,x,0,z,w,1.12,d,'#9d7747');
        box(mesh,x,.76,z,w+.04,.13,d+.06,'#d4a970');
        box(mesh,x,1.12,z,w*.73,.055,d*.76,'#173440');
        box(mesh,x,1.175,z-.22,w*.47,.022,.78,'#ffd18b');
        box(mesh,x,1.175,z+.47,w*.54,.023,.24,'#7adac3');
      } else if (kind === 'reactor') {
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

  function cameraView(aspect) {
    const target = [player.x,.32,player.z];
    const horizontal = Math.cos(camera.pitch) * camera.zoom;
    const eye = [target[0]+Math.sin(camera.yaw)*horizontal,
      target[1]+Math.sin(camera.pitch)*camera.zoom,target[2]+Math.cos(camera.yaw)*horizontal];
    const back = normalize(eye.map((value, index) => value - target[index]));
    const right = normalize(vectorCross([0,1,0],back));
    const up = vectorCross(back,right);
    const near = .15, far = 100, focal = 1 / Math.tan(Math.PI / 7);
    const depth = (far + near) / (near - far);
    const matrix = new Float32Array([
      right[0]*focal/aspect,up[0]*focal,back[0]*depth,-back[0],
      right[1]*focal/aspect,up[1]*focal,back[1]*depth,-back[1],
      right[2]*focal/aspect,up[2]*focal,back[2]*depth,-back[2],
      -dot(right,eye)*focal/aspect,-dot(up,eye)*focal,
      -dot(back,eye)*depth + 2*far*near/(near-far),dot(back,eye)
    ]);
    return {matrix, eye, right, up, back, focal};
  }

  function updateDroidTooltip(view, obstacles, width, height) {
    const tooltip = $('#droid-tooltip');
    if (!hoverPoint || state !== 'play') {
      tooltip.hidden = true;
      return;
    }
    const {x,y} = hoverPoint;
    const horizontal = (2 * x / width - 1) * width / height / view.focal;
    const vertical = (1 - 2 * y / height) / view.focal;
    const ray = normalize(view.back.map((value, axis) =>
      -value + view.right[axis] * horizontal + view.up[axis] * vertical));
    const visibleFoes = foes().filter(foe => canSeeDroid(player,foe));
    const robots = player.hp > 0 ? [player, ...visibleFoes] : visibleFoes;
    const picked = droidUnderPointer(view.eye, ray, robots, obstacles);
    tooltip.hidden = !picked;
    if (!picked) return;
    const type = levelOf(picked);
    const label = type.name + ' · Stärke ' + type.level;
    if (tooltip.textContent !== label) tooltip.textContent = label;
    const left = clamp(x + 12, 4, Math.max(4, width - tooltip.offsetWidth - 4));
    const top = clamp(y - tooltip.offsetHeight - 8, 4, height - tooltip.offsetHeight - 4);
    tooltip.style.transform = 'translate(' + left + 'px, ' + top + 'px)';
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

  const scenery = new Map();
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
    const view = cameraView(w/h);
    const obstacles = sightObstacles();
    gl.uniformMatrix4fv(projection,false,view.matrix);
    gl.uniform1f(opacity,1);
    const deck = activeDeck();
    if (!scenery.has(deck)) scenery.set(deck,architecture(deck));
    const scene = scenery.get(deck);
    drawBuffer(scene.buffer, scene.count);
    const mesh = [];
    for (const shaft of shaftsAt(deckIndex)) {
      const {x,z} = shaft.platform;
      const color = stopEnabled(shaft,deckIndex) ? shaftColor(shaft) : '#637784';
      prism(mesh,x,.155,z,.90,.026,color);
      prism(mesh,x,.181,z,.76,.025,'#22424c');
      box(mesh,x,.206,z,.75,.026,.13,color);
      box(mesh,x,.206,z,.13,.026,.75,color);
    }
    doors.filter(door => !door.open).forEach(({x,z,w,d}) => box(mesh,x,.05,z,w,1.12,d,'#647c88'));
    for (const wreck of deck.wrecks) {
      prism(mesh,wreck.x,.055,wreck.z,.44,.21,'#58616c',6,0,.32);
      box(mesh,wreck.x,.275,wreck.z,.52,.06,.10,'#91566a',.6);
      if (wreck.repairer?.repair) {
        const progress = clamp(1-(wreck.repairer.repair.readyAt-missionTime)/REPAIR_TIME,0,1);
        box(mesh,wreck.x,.43,wreck.z,.77,.038,.07,'#253f39',camera.yaw);
        box(mesh,wreck.x,.475,wreck.z,.77*progress,.035,.065,'#b4e68b',camera.yaw);
      }
    }
    for (const mine of deck.mines) {
      prism(mesh,mine.x,.045,mine.z,.25,.13,'#504151',6);
      const color = missionTime < mine.armAt ? '#b9a875' : mine.friendly ? '#71edca' : '#ff816d';
      box(mesh,mine.x,.175,mine.z,.13,.045,.13,color);
    }
    for (const blast of deck.blasts) {
      const progress = 1-(blast.until-missionTime)/.32;
      prism(mesh,blast.x,.07,blast.z,.18+Math.max(0,progress)*1.6,.035,'#ffc177',10);
    }
    const visibleFoes = foes().filter(foe => canSeeDroid(player,foe));
    visibleFoes.forEach(foe => robot(mesh,foe,false));
    if (player.hp > 0) robot(mesh,player,true);
    shots.forEach(shot => box(mesh,shot.x,.42,shot.z,.075,.075,.38,shot.friendly ? '#a7ffe6' : '#ffc2a3',shot.angle));
    gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.DYNAMIC_DRAW);
    drawBuffer(dynamicBuffer,mesh.length / 6);
    updateDroidTooltip(view, obstacles, world.clientWidth, world.clientHeight);
    if (!visibleFoes.length) return;
    const cones = [];
    for (const foe of visibleFoes) {
      const rim = sightFan(foe, obstacles);
      const center = [foe.x, .041, foe.z];
      const tint = foe.attacking ? '#ff795f' : '#f0be71';
      for (let index = 1; index < rim.length; index++) {
        triangle(cones, center, rim[index - 1], rim[index], tint, 1);
      }
    }
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.uniform1f(opacity,.19);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(cones),gl.DYNAMIC_DRAW);
    drawBuffer(dynamicBuffer,cones.length / 6);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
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
let hoverPoint = null;
world.addEventListener('pointerdown', event => {
  if (state !== 'play' || event.button !== 0 || drag) return;
  hoverPoint = null;
  drag = {id:event.pointerId, x:event.clientX, y:event.clientY};
  world.setPointerCapture(event.pointerId);
});
world.addEventListener('pointermove', event => {
  if (!drag) {
    if (event.pointerType !== 'touch') hoverPoint = {x:event.offsetX, y:event.offsetY};
    return;
  }
  if (drag.id !== event.pointerId) return;
  adjustCamera((event.clientX - drag.x) * .007, (event.clientY - drag.y) * .006);
  drag.x = event.clientX;
  drag.y = event.clientY;
});
world.addEventListener('pointerleave', () => { hoverPoint = null; });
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

const movement = new Set(['KeyW','KeyA','KeyS','KeyD','Space']);
window.addEventListener('keydown', event => {
  if (state === 'console' && libraryStep && ['ArrowLeft','ArrowRight'].includes(event.code)) {
    if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      libraryStep(event.code === 'ArrowLeft' ? -1 : 1);
    }
    return;
  }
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
    event.preventDefault();
    keys.add(event.code);
  } else if (!event.repeat) {
    if (event.code === 'KeyE') {
      event.preventDefault();
      triggerEvent();
    }
    if (event.code === 'Escape') pause();
    if (event.code === 'KeyQ') adjustCamera(-.22);
    if (event.code === 'KeyR') adjustCamera(.22);
  }
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());
modal.addEventListener('cancel', event => {
  event.preventDefault();
  if (state === 'pause' || state === 'lift' || state === 'console') resume();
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
$('[data-action="event"]').onclick = () => { if (state === 'play') triggerEvent(); };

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
  selectShip();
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
