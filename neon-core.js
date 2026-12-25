'use strict';

// The running game: decks, movement, fire, takeover and everything that happens in a tick.

const $ = selector => document.querySelector(selector);
const world = $('#world');
const modal = $('#modal');
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const centers = [[-6.5,-5.5],[6.5,-5.5],[-6.5,5.5],[6.5,5.5]];
const terminal = {x:-11.9, z:-5.8, w:.68, d:1.75, kind:'terminal'};
const bulkheads = [
  { x:-13.1,z:0,w:.35,d:22.4 }, { x:13.1,z:0,w:.35,d:22.4 },
  { x:0,z:-11.1,w:26.4,d:.35 }, { x:0,z:11.1,w:26.4,d:.35 }
];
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
    consoles:[{fixture:terminal,access:{x:terminal.x+1,z:terminal.z}}],
    zones:centers.map(([x,z]) => ({x,z,labelZ:z-4.25,w:13,spawn:{x:x+2.2,z:z-.4},
      patrol:[[2.3,-1.7],[2.3,1.7],[-2.3,1.7],[-2.3,-1.7]].map(([dx,dz]) => ({x:x+dx,z:z+dz}))})),
    furniture: [...props.map(([x,z,w,d,kind]) => ({x,z,w,d,kind})), terminal]
  };
}

const legacyShips = [
  {
    name:'USF Vigilant', type:'Bergungskreuzer', start:2,
    hull:[[53,105],[114,98],[153,31],[330,31],[378,66],[461,66],[512,103],[666,103],
      [724,139],[734,174],[699,182],[641,182],[613,218],[193,218],[173,178],[62,150]]
  },
  {
    name:'USF Meridian', type:'Forschungsschiff', start:0,
    hull:[[66,91],[143,68],[214,33],[528,33],[571,67],[676,73],[724,135],[708,171],
      [616,191],[554,218],[235,218],[179,180],[105,174],[67,146]],
    decks:[
      makeDeck('Pilotenzentrale',[204,45,338],['Empfang','Flugkontrolle','Messe','Sensorik'],
        [[1,1],[2,12],[3,7]],'#284456',[-7,null,-6.5,6.5],
        [[-6,-7.4,2.4,1.1,'console'],[6.2,-8.5,3,1.1,'console'],[-6.5,5.5,2.7,1.2,'table'],[6.7,8.6,2.6,1.2,'machinery']]),
      makeDeck('Versorgung',[121,86,544],['Verteilung','Lebenserhaltung','Material','Notversorgung'],
        [[0,9],[1,3],[3,8]],'#3b4336',[-5.5,7.2,-7,null],
        [[-6.5,-8.7,2.7,1.3,'cargo'],[6.5,-5.5,2.2,2.2,'reactor'],[-6.6,8,2.6,1.3,'cargo'],[6.2,8.7,2.7,1.2,'machinery']]),
      makeDeck('Laborverbund',[103,127,585],['Diagnostik','Probenraum','Prüfstand','Entwicklung'],
        [[0,13],[1,5],[2,18],[3,4]],'#3c354a',[-6.3,5.2,-5.4,7.3],
        [[-6.8,-8.7,2.5,1.1,'console'],[6,-7.7,2.2,1.4,'cargo'],[-6.5,5.5,2.2,2.2,'reactor'],[6.4,8.3,2.5,1.3,'console']]),
      makeDeck('Unterfracht',[228,168,383],['Schleuse','Frachtkontrolle','Container','Servicedepot'],
        [[1,15],[2,2],[3,20]],'#41403a',[null,5.5,-6.2,7.5],
        [[-6,-8.7,2.6,1.3,'machinery'],[6.5,-7.6,2.6,1.3,'console'],[-6.4,8.4,3,1.4,'cargo'],[6.2,8.3,3,1.4,'cargo']])
    ]
  }
];
const ships = createFleet(legacyShips);

const soloPlayer = { x: -8.5, z: -6.5, heading: 0, type: 0, hp: levels[0].hp, coreHp: levels[0].hp, hostExpiresAt: null, batteryBonus:0, cooldown: 0 };
// In a multiplayer round this points at whoever is being simulated or watched.
let player = soloPlayer;
const camera = { yaw: 0, pitch: 1.02, zoom: 16 };
const keys = new Set();
let shots = [];
const statistics = {destroyed:0, captured:0, rejected:0};
const disabledShafts = new Set();
let ship = ships[0];
let deckIndex = ship.start;
let state = 'intro';
let duel = null;
let doors = [];
let noticeTime = 0;
let libraryStep = null;
let shipPicker = null;
let leaveShipPicker = null;
let liftPicker = null;
let beam = null;
const BEAM_TIME = .75;
let chargeSession = null;
const RECHARGE_TIME = 15;
const BATTERY_PACK_TIME = 10;

function levelOf(body) { return levels[body.type]; }
function activeDeck() { return ship.decks[deckIndex]; }
function chargerOnDeck() { return activeDeck().charger ?? null; }
function foes() { return activeDeck().foes; }
function shaftsAt(index) { return ship.shafts.filter(shaft => shaft.stops.includes(index)); }
function shaftStop(shaft,index = deckIndex) { return shaft.locations?.[index] ?? shaft; }
function shaftColor(shaft) { return shaftColors[ship.shafts.indexOf(shaft)]; }
function stopEnabled(shaft,index) {
  return shaft.stops.includes(index) && !disabledShafts.has(shaft);
}

function setShaftEnabled(shaft,enabled) {
  if (enabled) disabledShafts.delete(shaft);
  else disabledShafts.add(shaft);
}
function roomAt(body,deck = activeDeck()) {
  if (!deck.zones[0].bounds) return Number(body.x >= 0) + 2 * Number(body.z >= 0);
  const index = deck.zones.findIndex(({bounds:[left,top,right,bottom]}) =>
    body.x >= left && body.x <= right && body.z >= top && body.z <= bottom);
  return Math.max(0,index);
}
function secured(deck) { return deck.foes.length === 0; }

function deckSection(deck, body) {
  if (deck.areaBoundary !== undefined) return Number(body.x>=deck.areaBoundary);
  if (deck.divideAt !== undefined) return Number(body.z>=deck.divideAt);
  return 0;
}

function deckSectionCount(deck) {
  return deck.areaBoundary !== undefined || deck.divideAt !== undefined ? 2 : 1;
}

function deckSectionNumber(index,deck,section) {
  return String(index+1) + (deckSectionCount(deck)===2 ? 'ab'[section] : '');
}

function distributeDroids(deck,entry) {
  const {free} = navigationFor(deck);
  const candidates = deck.zones.flatMap((zone,room)=>{
    if (zone.corridor || (entry && room===deck.entryRoom)) return [];
    return zone.patrol.filter(point=>free(point.x,point.z)).map(point=>({room,...point}));
  });
  const occupied = [];
  return deck.roster.map(([home,type],index)=>{
    const original = deck.zones[home];
    const section = deckSection(deck,original);
    const available = candidates.filter(point=>occupied.every(used=>distance(point,used)>=1.2));
    const sameSection = available.filter(point=>deckSection(deck,point)===section);
    let pool = sameSection.length ? sameSection : available;
    if (entry && home===deck.entryRoom) {
      pool = [...pool].sort((a,b)=>distance(a,deck.spawn)-distance(b,deck.spawn)).slice(0,5);
    }
    const position = pool[Math.floor(Math.random()*pool.length)];
    occupied.push(position);
    const {x,z,room} = position;
    return resetDroidBehavior({
      x,z,home:room,type,hp:levels[type].hp,heading:Math.random()*2*Math.PI,
      cooldown:.5+index*.2,waypoint:Math.floor(Math.random()*deck.zones[room].patrol.length),
      attacking:false,minesPlaced:0,mineReadyAt:0
    });
  });
}

function freshPilot(body, spot) {
  Object.assign(body, {x:spot.x,z:spot.z,heading:0,hull:0,type:0,hp:levels[0].hp,coreHp:levels[0].hp,
    cooldown:0,minesPlaced:0,mineReadyAt:0,hostExpiresAt:null,batteryBonus:0});
  return resetDroidBehavior(body);
}

function resetRun() {
  $('#field-game-over')?.remove();
  deckIndex = ship.start;
  disabledShafts.clear();
  missionTime = 0;
  Object.assign(statistics, {destroyed:0, captured:0, rejected:0});
  freshPilot(player,activeDeck().spawn ?? {x:-8.5,z:-6.5});
  const cabinets = ship.decks.flatMap(deck=>deck.cabinets ?? []);
  for (const cabinet of cabinets) {
    cabinet.hasPack = Math.random()<.20;
  }
  if (cabinets.length && !cabinets.some(cabinet=>cabinet.hasPack)) {
    cabinets[Math.floor(Math.random()*cabinets.length)].hasPack = true;
  }
  ship.decks.forEach(deck => {
    deck.wrecks = [];
    deck.puddles = [];
    deck.mines = [];
    deck.blasts = [];
    deck.foes = distributeDroids(deck,deck===activeDeck());
  });
  hideParts();
  resetDeck();
}

function doorPanels(door) {
  const {x,z,w,d,travel} = door;
  if (travel>=1) return [];
  const vertical = w<d;
  const span = vertical ? d : w;
  const panelSpan = span*(1-travel*travel*(3-2*travel))/2;
  const shift = (span-panelSpan)/2;
  return [-shift,shift].map(offset=>vertical
    ? {x,z:z+offset,w,d:panelSpan,open:false}
    : {x:x+offset,z,w:panelSpan,d,open:false});
}

function tickDoors(dt) {
  const bodies = [...crew(true),...foes()];
  for (const door of doors) {
    const near = bodies.some(body=>{
      const dx = Math.max(0,Math.abs(body.x-door.x)-door.w/2);
      const dz = Math.max(0,Math.abs(body.z-door.z)-door.d/2);
      return Math.hypot(dx,dz)<1.55;
    });
    const travel = clamp(door.travel+dt*(near ? 1/.27 : -1/.4),0,1);
    if (travel===door.travel) continue;
    door.travel = travel;
    door.panels = doorPanels(door);
  }
}

const closedDoors = deck => deck.doorways.map(door=>{
  const animated = {...door,travel:0};
  animated.panels = doorPanels(animated);
  return animated;
});

function resetDeck() {
  player.velocityX = player.velocityZ = player.roll = 0;
  chargeSession = null;
  doors = closedDoors(activeDeck());
  shots.length = 0;
  hud();
}

function hud() {
  if (audience) return;
  const level = levelOf(player);
  $('#ship-label').textContent = ship.name + ' · ' + t(ship.type);
  const deck = activeDeck();
  const number = deck.areaBoundary === undefined ? String(deckIndex+1) :
    deckSectionNumber(deckIndex,deck,deckSection(deck,player));
  $('#deck').textContent = number + ' · ' + t(deck.name);
  $('#chassis').textContent = t(level.name) + ' · ' + String(level.level).padStart(3,'0');
  $('#health').textContent = Math.ceil(player.hp) + ' / ' + level.hp;
  const timer = $('#host-time');
  const remaining = player.hostExpiresAt === null ? null : Math.max(0,Math.ceil(player.hostExpiresAt-missionTime));
  timer.textContent = remaining === null ? '—' : remaining + ' s';
  timer.classList.toggle('host-critical', remaining !== null && remaining <= 10);
  $('#battery-bonus').textContent = '+' + player.batteryBonus + ' s';
  const energy = $('#energy-bar');
  const integrity = player.hp/level.hp;
  const battery = player.hostExpiresAt===null ? 1 :
    (player.hostExpiresAt-missionTime)/(hostLifetime(level.level)+player.batteryBonus);
  const energyRemaining = clamp(Math.min(integrity,battery),0,1);
  energy.value = energyRemaining;
  energy.dataset.low = String(energyRemaining<.3);
  const charging = chargeSession && chargeSession.until > missionTime;
  $('#charging-status').textContent = charging ? t('Lädt · {seconds} s',{seconds:Math.ceil(chargeSession.until-missionTime)}) : '';
  if (ship.wideDecks) {
    const here = deckSection(deck,player);
    let total = 0, cleared = 0;
    for (const floor of ship.decks) {
      const areaCount = deckSectionCount(floor);
      const occupied = new Set(floor.foes.map(foe=>deckSection(floor,foe)));
      total += areaCount;
      cleared += areaCount-occupied.size;
    }
    $('#hostiles').textContent = t('{here} hier · {secured}/{total} Bereiche gesichert',{
      here:foes().filter(foe=>deckSection(deck,foe)===here).length,secured:cleared,total
    });
  } else {
    $('#hostiles').textContent = t('{here} hier · {secured}/{total} Decks gesichert',{
      here:foes().length,secured:ship.decks.filter(secured).length,total:ship.decks.length
    });
  }
  $('#room').textContent = t(activeDeck().rooms[roomAt(player)]);
}

// A function as message is translated separately for every player who gets to read it.
function notice(message) {
  if (audience) {
    tellAudience(message);
    return;
  }
  $('#notice').textContent = typeof message==='function' ? message() : message;
  noticeTime = 4;
}

function blocked(x, z, radius = .34) {
  function intersects(rect) {
    return Math.abs(x - rect.x) < rect.w / 2 + radius && Math.abs(z - rect.z) < rect.d / 2 + radius;
  }
  return activeDeck().walls.some(intersects) || activeDeck().furniture.some(intersects) ||
    doors.some(door=>door.panels.some(intersects));
}

function sightObstacles() {
  return [...activeDeck().walls, ...activeDeck().furniture, ...doors.flatMap(door=>door.panels)];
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
  const {sightRange,sightHalf} = levelOf(foe);
  const samples = 32;
  const offsets = Array.from({length: samples + 1}, (_, index) =>
    sightHalf * (2 * index / samples - 1));
  for (const rect of obstacles) {
    for (const x of [rect.x - rect.w / 2, rect.x + rect.w / 2]) {
      for (const z of [rect.z - rect.d / 2, rect.z + rect.d / 2]) {
        if (Math.hypot(x - foe.x, z - foe.z) > sightRange) continue;
        const offset = angleDelta(foe.heading, aimAt(foe, {x, z}));
        if (Math.abs(offset) < sightHalf) {
          // Samples on either side of a corner separate the wall from the view past it.
          offsets.push(clamp(offset - .0001, -sightHalf, sightHalf),
            clamp(offset + .0001, -sightHalf, sightHalf));
        }
      }
    }
  }
  offsets.sort((a,b) => a - b);
  return offsets.map(offset => {
    const angle = foe.heading + offset;
    const dx = Math.sin(angle), dz = Math.cos(angle);
    const depth = sightDistance(foe, dx, dz, sightRange, obstacles);
    return [foe.x + dx * depth, .041, foe.z + dz * depth];
  });
}

const droidTravel = new WeakMap();

function move(body, dx, dz, direction = 1) {
  const x = body.x, z = body.z;
  if (!blocked(body.x + dx, body.z)) body.x += dx;
  if (!blocked(body.x, body.z + dz)) body.z += dz;
  noteTravel(body,x,z,direction);
}

function noteTravel(body, x, z, direction) {
  const travelled = Math.hypot(body.x - x, body.z - z);
  if (!travelled) return;
  if (missionTime >= body.slipUntil) body.drift = {x:(body.x-x)/travelled,z:(body.z-z)/travelled,time:missionTime};

  const previous = droidTravel.get(body);
  const continuing = previous && missionTime - previous.time <= .08;
  droidTravel.set(body, {
    time:missionTime,
    total:(previous?.total ?? 0) + travelled*direction,
    stride:(continuing ? previous.stride : 0) + travelled
  });
}

// Wheels and tracks only roll along their own axis. A/D steer, the turret keeps following the aim.
function drive(body, forward, steering, dt) {
  const model = levelOf(body);
  body.hull = angleDelta(0,body.hull-steering*model.turnRate*.62*dt);
  body.roll = approach(body.roll,forward*model.speed*(forward<0 ? .7 : 1),model.inertia,dt);
  if (!body.roll) return;
  const stride = body.roll*dt;
  const direction = Math.sign(stride);
  const dx = Math.sin(body.hull)*stride, dz = Math.cos(body.hull)*stride;
  const wallX = blocked(body.x+dx,body.z), wallZ = blocked(body.x,body.z+dz);
  if (!wallX && !wallZ) {
    move(body,dx,dz,direction);
    return;
  }
  // Scraping along a wall turns the undercarriage parallel to it instead of sliding sideways.
  const along = wallX ? dz : dx;
  if (wallX && wallZ || Math.abs(along)<Math.abs(stride)*.2) {
    body.roll = 0;
    return;
  }
  const target = wallX ? (along*direction>0 ? 0 : Math.PI) : (along*direction>0 ? Math.PI/2 : -Math.PI/2);
  body.hull = angleDelta(0,body.hull+clamp(angleDelta(body.hull,target),-model.turnRate*dt,model.turnRate*dt));
}

function droidLegPoses(rig, travel) {
  if (!rig || !arena && state !== 'play' || travel?.time !== missionTime) return [];
  return rig.map(([hipY, hipZ, footZ, halfDepth, amplitude, offset, arm]) => {
    const phase = travel.stride * 2 * Math.PI / 1.15 + offset;
    const angle = -Math.sin(phase) * amplitude;
    const c = Math.cos(angle), s = Math.sin(angle);
    const edge = footZ + (angle < 0 ? halfDepth : -halfDepth);
    const footY = hipY + (.025 - hipY)*c + (edge - hipZ)*s;
    return {c, s, hipY, hipZ, lift:arm ? 0 : Math.max(0, .025 - footY)};
  });
}

function turn(body, target, step) {
  const delta = angleDelta(body.heading, target);
  body.heading = angleDelta(0, body.heading + clamp(delta, -step, step));
  return Math.abs(angleDelta(body.heading, target));
}

function nearbyShaft() { return shaftsAt(deckIndex).find(shaft => distance(player, shaftStop(shaft).platform) < 1.65); }
function localConsole(body,deck = activeDeck()) {
  return deck.consoles.find(({fixture}) => deck.divideAt === undefined ||
    (fixture.z > deck.divideAt) === (body.z > deck.divideAt));
}
function nearTerminal() { return distance(player, localConsole(player).fixture) < 1.65; }

function nearestFoe(range,forDuel=false) {
  let nearest = null;
  let best = range;
  for (const foe of foes()) {
    if (forDuel && missionTime<foe.retreatUntil) continue;
    const gap = distance(foe, player);
    if (gap < best && canSeeDroid(player,foe) && visible(player, foe)) {
      nearest = foe;
      best = gap;
    }
  }
  return nearest;
}

// The takeover bolt is as long as the droid itself and only reaches what it is facing.
const transferLength = body => 2*droidModelRadii.get(levelOf(body).level);

function transferTarget() {
  const own = transferLength(player);
  return foes().filter(foe => missionTime>=foe.retreatUntil && canSeeDroid(player,foe) &&
    distance(player,foe) < own*1.5+transferLength(foe)/2+.1 &&
    Math.abs(angleDelta(player.heading,aimAt(player,foe))) < .7 && visible(player,foe))
    .sort((a,b) => distance(player,a)-distance(player,b))[0] ?? null;
}

function startTransfer() {
  if (player.zap) return;
  if (viaHost({c:'zap'})) return;
  player.zap = {until:missionTime+.32,target:transferTarget()};
  revealDroid(player);
}

function tickTransfer() {
  if (!player.zap || missionTime < player.zap.until) return;
  const {target} = player.zap;
  player.zap = null;
  if (target && player.hp>0 && foes().includes(target)) {
    if (arena) beginArenaDuel(target);
    else openDuel(target);
  }
}

function currentEvent() {
  if (arena && arena.me.state!=='play') return arenaEvent();
  if (player.repair) {
    return {label:t('Reparatur abbrechen · {seconds} s',{seconds:Math.ceil(player.repair.readyAt-missionTime)}),
      action:toggleRepair};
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
  const foe = transferTarget();
  const shaft = nearbyShaft();
  if (foe) return {label:t('{droid} übernehmen',{droid:t(levelOf(foe).name)}),action:startTransfer};
  if (shaft) {
    const status = stopEnabled(shaft,deckIndex) ? '' : ' · ' + t('Halt aus');
    consider(shaftStop(shaft).platform,1.65,t('Schacht {shaft}',{shaft:shaft.label}) + status,useLift);
  }
  const core = deckIndex===coreFloor(ship) && foundParts.size===partKinds.length;
  consider(localConsole(player).fixture,1.65,t(core ? 'Hauptcomputer übernehmen' : 'Bordcomputer'),core ? takeOverCore : openConsole);
  const spot = nearestFurniture();
  if (spot) consider(spot,1.1,t(furnitureNames[spot.item.kind]),()=>searchFurniture(spot.item));
  const wreck = hasAbility(player,'helper') ? nearestWreck(player) : null;
  if (wreck) consider(wreck,1.6,t('{droid} reparieren',{droid:t(levelOf(wreck.body).name)}),toggleRepair);
  return nearest ?? (canLayMine(player) ? {
    label:t('Sprengladung legen · {count} verfügbar',{count:MINE_LIMIT-player.minesPlaced}),
    action:dropMine
  } : null);
}

function toggleRepair() {
  if (viaHost({c:'repair'})) return;
  if (player.repair) {
    cancelRepair(player);
    return;
  }
  const wreck = hasAbility(player,'helper') ? nearestWreck(player) : null;
  if (wreck && beginRepair(player,wreck)) notice(t('Reparatur läuft. Bleib 30 Sekunden beim Wrack.'));
}

function dropMine() {
  if (viaHost({c:'mine'})) return;
  if (layMine(player,true)) notice(t('Sprengladung gelegt.'));
}

function triggerEvent() {
  const interaction = currentEvent();
  if (interaction) interaction.action();
  else startTransfer();
}

function tickPlayerCharge(dt) {
  const pad = chargerOnDeck();
  if (!pad || Math.abs(player.x-pad.x)>.80 || Math.abs(player.z-pad.z)>.67) {
    chargeSession = null;
    return;
  }

  const model = levelOf(player);
  const hostCapacity = player.hostExpiresAt === null ? 0 : hostLifetime(model.level)+player.batteryBonus;
  player.hp = Math.min(model.hp,player.hp+model.hp*dt/RECHARGE_TIME);
  if (player.type===0) player.coreHp = player.hp;

  let batteryMissing = 0;
  if (hostCapacity) {
    const before = missionTime-dt;
    const hostRemaining = clamp(player.hostExpiresAt-before,0,hostCapacity);
    const charged = Math.min(hostCapacity,hostRemaining+hostCapacity*dt/RECHARGE_TIME);
    player.hostExpiresAt = missionTime+charged;
    batteryMissing = (hostCapacity-charged)/hostCapacity;
  }

  const remaining = Math.max(1-player.hp/model.hp,batteryMissing)*RECHARGE_TIME;
  chargeSession = remaining>1e-6 ? {until:missionTime+remaining} : null;
}

function fire(body, friendly) {
  if (body.cooldown > 0) return;
  const type = levelOf(body);
  const {weapon} = type;
  if (!weapon) {
    body.cooldown = 2;
    notice(body.type===0 ? controlText(t('Funke kann nicht schießen. Geh nah an einen Droiden heran und übernimm ihn mit E.')) :
      t('{droid} ist unbewaffnet.',{droid:t(type.name)}));
    return;
  }
  if (weapon.wipe) {
    body.cooldown = .5;
    if (startWiping(body)) notice(t('Wischwasser läuft zehn Sekunden.'));
    else if (missionTime >= body.wipeUntil) notice(t('Wischwasser füllt sich noch {seconds} s.',{seconds:Math.ceil(body.wipeReadyAt-missionTime)}));
    return;
  }
  body.cooldown = friendly || weapon.tray ? type.reload : .77 + type.reload*.95;
  revealDroid(body);
  if (weapon.parcel) {
    activeDeck().mines.push({x:body.x,z:body.z,friendly,parcel:true,owner:body,damage:type.damage,
      armAt:missionTime+1.1,fuse:missionTime+PARCEL_FUSE});
    return;
  }
  if (weapon.reach) {
    activeDeck().blasts.push({x:body.x,z:body.z,strike:body.heading,reach:weapon.reach,friendly,until:missionTime+.22});
    const target = targetsOf(friendly,body).filter(other => distance(body,other) < weapon.reach &&
      Math.abs(angleDelta(body.heading,aimAt(body,other))) < .75 && visible(body,other))
      .sort((a,b) => distance(body,a)-distance(body,b))[0];
    if (target) damageDroid(target,type.damage,body);
    return;
  }
  if (weapon.tray) body.trayBack = missionTime+type.reload;
  shots.push({x:body.x,z:body.z,angle:body.heading,friendly,owner:body,damage:type.damage,life:.85,tray:weapon.tray});
}

function removeFoe(foe, captured = false, report = true) {
  const index = foes().indexOf(foe);
  if (index < 0) return;
  cancelRepair(foe);
  if (!captured) activeDeck().wrecks.push({body:foe,x:foe.x,z:foe.z,repairer:null});
  statistics[captured ? 'captured' : 'destroyed']++;
  foes().splice(index,1);
  if (report) reportDeckProgress();
}

function reportDeckProgress() {
  hud();
  if (ship.decks.every(secured) && !arena?.versus) {
    if (arena) endArena({win:true});
    else finish(true);
  } else if (secured(activeDeck())) {
    notice(()=>t('Deck gesichert. Wähle im Fahrstuhl ein weiteres Deck.'));
  }
}

function aimAt(from, to) { return Math.atan2(to.x - from.x, to.z - from.z); }

function seesPlayer(foe) {
  return missionTime>=foe.retreatUntil && !outranks(player,foe) && (!arena || crew().includes(player)) && distance(foe, player) < levelOf(foe).sightRange && canSeeDroid(foe,player) &&
    Math.abs(angleDelta(foe.heading, aimAt(foe, player))) <= levelOf(foe).sightHalf &&
    visible(foe, player);
}

function hostLifetime(level) {
  // 320 seconds at level 1, 160 at level 500, and 80 at level 999.
  return 2 * Math.round(160 * Math.pow(.25,(level-1)/998));
}

function returnToFunke() {
  chargeSession = null;
  cancelRepair(player);
  Object.assign(player,{
    type:0,hp:player.coreHp,hostExpiresAt:null,cooldown:0,minesPlaced:0,mineReadyAt:0
  });
  resetDroidBehavior(player);
}

function droidBlast(body, duration=.62) {
  const until = missionTime+duration;
  activeDeck().blasts.push({x:body.x,z:body.z,until,duration});
  return until;
}

function tickHostWear() {
  if (player.hostExpiresAt === null || missionTime < player.hostExpiresAt) return;
  const name = levelOf(player).name;
  // Burnout adds a visual effect only. The discarded host never damages Funke.
  droidBlast(player);
  returnToFunke();
  notice(t('{droid} ausgebrannt. Du steuerst wieder {core} (001).',{droid:t(name),core:t(levels[0].name)}));
}

function tickShip(dt) {
  missionTime += dt;
  tickDroidTransit();
  if (noticeTime > 0 && (noticeTime -= dt) <= 0) $('#notice').textContent = '';
  tickHostWear();
  tickDoors(dt);
  tickPilot(dt,pilotInput());
  tickDroids(dt);
  tickMines();
  tickPuddles();
  if (state==='play') tickTransfer();
  if (state !== 'play') return;
  tickShots(dt);
  hud();
  updateContext();
}

function pilotInput() {
  return {keys,yaw:camera.yaw,pointer:aimWithPointer || steersByEye(),aim:pointerAim()};
}

// Returns whether the droid is slipping and cannot be controlled.
function steerPilot(dt, input) {
  const model = levelOf(player);
  const turnStep = model.turnRate*dt;
  if (tickSlip(player,dt)) return true;
  if (input.pointer && input.aim!==null) turn(player,input.aim,turnStep);
  const side = Number(input.keys.has('KeyD'))-Number(input.keys.has('KeyA'));
  const forward = Number(input.keys.has('KeyW'))-Number(input.keys.has('KeyS'));
  const length = Math.hypot(side,forward);
  if (rolls(player)) {
    drive(player,forward,side,dt);
    if (!input.pointer) turn(player,player.hull,turnStep*1.5);
    return false;
  }
  let x = 0, z = 0;
  if (length) {
    const heading = input.pointer ? player.heading : input.yaw;
    const across = (input.pointer ? -side : side)/length;
    const depth = (input.pointer ? forward : -forward)/length;
    x = Math.cos(heading)*across + Math.sin(heading)*depth;
    z = -Math.sin(heading)*across + Math.cos(heading)*depth;
    if (!input.pointer) turn(player,Math.atan2(x,z),turnStep);
  }
  player.velocityX = approach(player.velocityX,x*model.speed,model.inertia,dt);
  player.velocityZ = approach(player.velocityZ,z*model.speed,model.inertia,dt);
  const start = {x:player.x,z:player.z};
  if (player.velocityX || player.velocityZ) move(player,player.velocityX*dt,player.velocityZ*dt);
  if (player.x===start.x) player.velocityX = 0;
  if (player.z===start.z) player.velocityZ = 0;
  player.hull = player.heading;
  return false;
}

function tickPilot(dt, input) {
  const before = {x:player.x,z:player.z};
  const slipping = steerPilot(dt,input);
  tickPlayerCharge(dt);
  player.cooldown -= dt;
  if (input.keys.has('Space') && !slipping) fire(player,true);
  tickRepair(player,false);
  updateCloak(player,distance(before,player) > .001,dt);
}

function tickShots(dt) {
  for (let index = shots.length - 1; index >= 0; index--) {
    const shot = shots[index];
    shot.life -= dt;
    const stride = shotSpeed(shot) * dt;
    const steps = Math.ceil(stride / .15);
    let expired = shot.life <= 0;
    for (let step = 0; step < steps && !expired; step++) {
      shot.x += Math.sin(shot.angle) * stride / steps;
      shot.z += Math.cos(shot.angle) * stride / steps;
      if (blocked(shot.x, shot.z, .04)) {
        expired = true;
        break;
      }
      const parcel = activeDeck().mines.find(mine=>mine.parcel && distance(shot,mine)<.32);
      if (parcel) {
        parcel.fuse = parcel.armAt = missionTime;
        expired = true;
        break;
      }
      const hit = targetsOf(shot.friendly,shot.owner).find(body => distance(shot,body) < (shot.friendly ? .44 : .42));
      if (!hit) continue;
      expired = true;
      damageDroid(hit,shot.damage,shot.owner);
    }
    if (expired) shots.splice(index, 1);
    if (state !== 'play') break;
  }
}

const shotSpeed = shot => shot.tray ? 9 : shot.friendly ? 19 : 12;

function updateContext() {
  const context = $('#context');
  const interaction = state==='play' ? currentEvent() : null;
  context.hidden = !interaction;
  context.textContent = interaction ? (interaction.action ? keyLabel('KeyE') + ' · ' : '') + interaction.label : '';
}

function vectorCross(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }
function dot(a,b) { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
function normalize(vector) {
  const length = Math.hypot(...vector);
  return vector.map(value => value / length);
}
