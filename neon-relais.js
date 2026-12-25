'use strict';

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
    if (target) damageDroid(target,type.damage);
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
  return missionTime>=foe.retreatUntil && (!arena || crew().includes(player)) && distance(foe, player) < levelOf(foe).sightRange && canSeeDroid(foe,player) &&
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
  return {keys,yaw:camera.yaw,pointer:aimWithPointer,aim:pointerAim()};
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
      damageDroid(hit,shot.damage);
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

function show(next, title) {
  $('#field-game-over')?.remove();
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
  return paragraph;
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
  notice(ship.name + ' · ' + t('Übernimm alle Droiden oder finde die fünf Platinenteile.'));
}

function finish(win, byCore = false) {
  duel = null;
  show('end', win ? t('Raumschiff gesichert') : t('Signal verloren'));
  paragraph(byCore ? t('Du steuerst den Hauptcomputer der {ship}. Alle Droiden sind abgeschaltet.',{ship:ship.name}) :
    win ? t('Alle Decks der {ship} sind gesichert.',{ship:ship.name}) : t('Dein Servicedroide ist ausgefallen.'));
  dialogButton(t('Neuer Einsatz'), start).className = 'primary';
  dialogButton(t('Schiff wechseln'), ()=>selectShip());
}

function pause() {
  show('pause', t(arena ? 'Die Runde läuft weiter' : 'Einsatz pausiert'));
  const heading = document.createElement('div');
  heading.className = 'ship-picker-header';
  heading.append(modal.firstElementChild);
  const close = dialogButton('×',resume,heading);
  close.setAttribute('aria-label',t('Weiterspielen'));
  modal.append(heading);
  const continueButton = dialogButton(t('Weiterspielen'),resume);
  continueButton.className = 'primary';
  if (arena) dialogButton(t('Runde verlassen'),()=>leaveRound());
  continueButton.focus({preventScroll:true});
}

function shipDiagramX(vessel,x) {
  return vessel.schematic ? 152+(x-78)*.89 : x;
}

function layoutShipDiagram(vessel) {
  const width = 760;
  const deckHeight = 19;
  const step = 23;
  const sortedShafts = [...vessel.shafts].sort((a,b)=>a.x-b.x);
  const xByShaft = new Map(sortedShafts.map((shaft,index)=>[
    shaft, vessel.wideDecks ? shipDiagramX(vessel,shaft.x) : 108 + index*544/Math.max(1,sortedShafts.length-1)
  ]));
  const rows = [];
  const sections = [];
  for (const [index,deck] of vessel.decks.entries()) {
    const served = sortedShafts.filter(shaft=>shaft.stops.includes(index));
    const count = deckSectionCount(deck);
    const groups = Array.from({length:count},(_,section)=>
      served.filter(shaft=>deckSection(deck,shaftStop(shaft,index).platform)===section));
    const splitX = deck.areaBoundary !== undefined ? shipDiagramX(vessel,380+(deck.areaBoundary+deck.offset)*vigilantMapScale) :
      count===2 ? (xByShaft.get(groups[0].at(-1))+xByShaft.get(groups[1][0]))/2 : null;
    const spread = Math.round(deck.profile[2]*.23);
    const blocks = groups.map((shafts,section)=>{
      const number = deckSectionNumber(index,deck,section);
      if (vessel.wideDecks) {
        const [left,,span] = deck.profile;
        return {
          left:section===1 ? splitX : shipDiagramX(vessel,left),
          right:splitX !== null && section===0 ? splitX : shipDiagramX(vessel,left+span),
          section,number,shafts
        };
      }
      const firstX = xByShaft.get(shafts[0]);
      const lastX = xByShaft.get(shafts.at(-1));
      const skew = ((index % 5)-2)*8;
      const left = Math.max(26,section===1 ? splitX+9 : 26,firstX-spread-skew);
      const right = Math.min(width-26,splitX !== null && section === 0 ? splitX-9 : width-26,lastX+spread+skew);
      return {left,right,section,number,shafts};
    });
    let y = vessel.wideDecks ? 31+(vessel.look?.head ?? 0)+index*step : 31;
    for (const earlier of sections) {
      if (blocks.some(block=>block.left<earlier.right+5 && block.right>earlier.left-5)) {
        y = Math.max(y,earlier.y+step);
      }
    }
    const row = {index,deck,y,blocks};
    rows.push(row);
    sections.push(...blocks.map(block=>({...block,y})));
  }
  const height = Math.max(...rows.map(row=>row.y))+deckHeight+34+(vessel.look?.foot ?? 0);
  return {width,height,deckHeight,rows,sections,xByShaft};
}

function drawShipHull(ctx,diagram,vessel) {
  const bands = [...new Set(diagram.rows.map(row=>row.y))].sort((a,b)=>a-b);
  const outline = bands.map((y,index)=>{
    const occupied = diagram.sections.filter(block=>block.y===y);
    const outside = Math.round(index/Math.max(1,bands.length-1)*(vessel.hull.length-1));
    const flare = Math.round((vessel.hull[outside][0]-380)/38);
    return {
      y, left:Math.max(12,Math.min(diagram.width/2-24,...occupied.map(block=>block.left))-14-Math.max(0,-flare)),
      right:Math.min(diagram.width-12,Math.max(diagram.width/2+24,...occupied.map(block=>block.right))+14+Math.max(0,flare))
    };
  });
  const first = outline[0], last = outline.at(-1);
  ctx.beginPath();
  ctx.moveTo(first.left+11,first.y-14);
  ctx.lineTo(first.right-11,first.y-14);
  for (const {right,y} of outline) {
    ctx.lineTo(right,y-2);
    ctx.lineTo(right,y+diagram.deckHeight+2);
  }
  ctx.lineTo(last.right-11,last.y+diagram.deckHeight+13);
  ctx.lineTo(last.left+11,last.y+diagram.deckHeight+13);
  for (const {left,y} of [...outline].reverse()) {
    ctx.lineTo(left,y+diagram.deckHeight+2);
    ctx.lineTo(left,y-2);
  }
  ctx.closePath();
  ctx.fillStyle = '#1f3643';
  ctx.strokeStyle = vessel.accent || '#55757f';
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
}

function drawVigilantCutaway(ctx,width,height) {
  drawCutawaySpace(ctx,width,height);

  const hull = [[39,106],[75,96],[128,96],[143,62],[181,53],[196,30],
    [219,19],[349,19],[374,24],[502,24],[519,18],[588,18],[648,29],
    [674,53],[701,72],[726,101],[753,128],[753,143],[720,171],
    [701,201],[675,224],[665,254],[625,268],[333,274],[216,270],
    [186,257],[179,229],[139,204],[74,204],[39,190]];
  ctx.beginPath();
  hull.forEach(([x,y],index)=>index ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fillStyle = '#172856';
  ctx.fill();
  ctx.strokeStyle = '#637fdd';
  ctx.lineWidth = 2;
  ctx.stroke();

  // The cutaway leaves the engine outside the walkable deck rectangles.
  ctx.fillStyle = '#070f23';
  ctx.fillRect(40,109,108,77);
  const metal = ctx.createLinearGradient(0,112,0,184);
  metal.addColorStop(0,'#2a4160');
  metal.addColorStop(.24,'#7b9abb');
  metal.addColorStop(.48,'#d7e7f2');
  metal.addColorStop(.67,'#7899b8');
  metal.addColorStop(1,'#243653');
  ctx.fillStyle = metal;
  ctx.beginPath();
  ctx.moveTo(40,108);
  ctx.lineTo(66,123);
  ctx.lineTo(79,123);
  ctx.lineTo(89,114);
  ctx.lineTo(134,114);
  ctx.lineTo(146,123);
  ctx.lineTo(146,174);
  ctx.lineTo(134,183);
  ctx.lineTo(89,183);
  ctx.lineTo(79,173);
  ctx.lineTo(66,173);
  ctx.lineTo(40,189);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8faac5';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  for (const x of [70,84,105,126,140]) {
    const h = x===70 ? 50 : x===140 ? 54 : 67;
    ctx.fillStyle = '#243a5a';
    ctx.fillRect(x,148-h/2,4,h);
    ctx.fillStyle = '#b2c4dc';
    ctx.fillRect(x+4,148-h/2,1.3,h);
  }
  ctx.fillStyle = '#162749';
  ctx.fillRect(38,109,6,79);
  ctx.fillStyle = '#8cf1ff';
  ctx.fillRect(40,123,3,51);
  ctx.fillStyle = '#539dea55';
  ctx.fillRect(32,116,7,65);

  ctx.fillStyle = '#0b152d';
  ctx.fillRect(63,195,77,14);
  ctx.font = '650 9px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9db7d7';
  ctx.fillText(t('Heckantrieb'),101.5,202);
}

function drawCutawaySpace(ctx,width,height,seed=0) {
  ctx.fillStyle = '#070d1d';
  ctx.fillRect(0,0,width,height);
  for (let index=0;index<126;index++) {
    const x = (index*173+39+seed)%width;
    const y = (index*89+Math.floor(index/6)*13)%height;
    ctx.fillStyle = index%7===0 ? '#8596b2' : '#344764';
    ctx.fillRect(x,y,index%7===0 ? 1.5 : 1,1);
  }
}

function drawDrivePod(ctx,pod,x,y,width,height,light) {
  const metal = ctx.createLinearGradient(0,y-height/2,0,y+height/2);
  metal.addColorStop(0,'#263653');
  metal.addColorStop(.24,'#7291ad');
  metal.addColorStop(.51,'#c7dce9');
  metal.addColorStop(.78,'#5b7898');
  metal.addColorStop(1,'#24324e');
  const top = y-height/2, bottom = y+height/2, back = x+width;
  if (pod==='organic') {
    ctx.beginPath();
    ctx.ellipse(x+width*.53,y,width*.46,height*.49,-.13,0,Math.PI*2);
    ctx.fillStyle = '#653a96';
    ctx.fill();
    ctx.strokeStyle = light;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x+width*.39,y,width*.24,height*.35,-.18,0,Math.PI*2);
    ctx.fillStyle = light;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x+width*.39,y,width*.13,height*.22,-.18,0,Math.PI*2);
    ctx.fillStyle = '#7235a3';
    ctx.fill();
    return;
  }
  ctx.beginPath();
  const nose = pod==='ion' ? .22 : .14;
  [[x,top+height*.13],[x+width*nose,top+height*.23],[x+width*.34,top],
    [back-10,top],[back,top+height*.18],[back,bottom-height*.18],
    [back-10,bottom],[x+width*.34,bottom],[x+width*nose,bottom-height*.23],
    [x,bottom-height*.13]].forEach(([px,py],index)=>index ? ctx.lineTo(px,py) : ctx.moveTo(px,py));
  ctx.closePath();
  ctx.fillStyle = metal;
  ctx.fill();
  ctx.strokeStyle = '#8faac5';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (pod==='ion' || pod==='ring') {
    ctx.fillStyle = '#263d60';
    ctx.fillRect(x+width*.36,y-height*.30,width*.50,height*.60);
    ctx.fillStyle = light;
    ctx.fillRect(x+width*.39,y-height*.19,width*.44,height*.38);
  }
  const rings = pod==='armored' ? [.37,.73] : pod==='ring' ? [.27,.48,.69,.88] : [.29,.50,.77];
  for (const fraction of rings) {
    ctx.fillStyle = '#263653';
    ctx.fillRect(x+fraction*width,top+height*.04,4,height*.92);
    ctx.fillStyle = '#a4bed4';
    ctx.fillRect(x+fraction*width+4,top+height*.08,1.3,height*.84);
  }
  ctx.fillStyle = light;
  ctx.fillRect(x-2,y-height*.23,4,height*.46);
}

function drawCutawayGrid(ctx,block,y,height,cleared) {
  ctx.strokeStyle = cleared ? '#a7b3c322' : '#90b4ff38';
  ctx.lineWidth = .55;
  ctx.beginPath();
  for (let x = Math.ceil(block.left/4)*4; x<block.right; x+=4) {
    ctx.moveTo(x,y);
    ctx.lineTo(x,y+height);
  }
  for (let line = y+3; line<y+height; line+=4) {
    ctx.moveTo(block.left,line);
    ctx.lineTo(block.right,line);
  }
  ctx.stroke();
}

const shipContactClasses = [
  {name:'Klasse 1–3',color:'#81e593'},
  {name:'Klasse 4–6',color:'#82b7ff'},
  {name:'Klasse 7–9',color:'#ff827c'}
];

function shipContactGroups(deck, section, live) {
  const droids = live ? deck.foes : deck.roster.map(([room,type,spawn])=>({
    type,...(spawn ?? deck.zones[room].spawn)
  }));
  const counts = [0,0,0];
  for (const body of droids) {
    if (deckSection(deck,body)!==section) continue;
    const droidClass = levelOf(body).droidClass;
    if (droidClass>0) counts[Math.floor((droidClass-1)/3)]++;
  }
  return counts;
}

function shipProfile(parent, vessel, activeShaft = null, showStatus = true, selection = null) {
  const diagram = layoutShipDiagram(vessel);
  const {width,height,deckHeight,rows,xByShaft} = diagram;
  const profile = document.createElement('canvas');
  profile.className = 'ship-profile';
  profile.width = width;
  profile.height = height;
  profile.setAttribute('role','img');
  const showDisabled = showStatus && vessel === ship;
  const contacts = new Map(rows.flatMap(({deck,blocks})=>blocks.map((block,section)=>
    [block,shipContactGroups(deck,section,showDisabled)])));
  const stops = vessel.shafts.map(shaft => t('Schacht {shaft}',{shaft:shaft.label}) + ': ' +
    shaft.stops.map(index => {
      const area = rows[index].blocks.find(block=>block.shafts.includes(shaft));
      return area.number + ' ' + t(vessel.decks[index].name) +
        (showDisabled && !stopEnabled(shaft,index) ? ' (' + t('Halt aus') + ')' : '');
    }).join(', '));
  profile.setAttribute('aria-label', vessel.name + ' · ' + stops.join(' · '));
  const ctx = profile.getContext('2d');
  function draw(now = 0) {
    const cutaway = Boolean(vessel.schematic);
    if (vessel.schematic==='engine-cutaway') {
      drawVigilantCutaway(ctx,width,height);
    } else if (cutaway) {
      drawShipLook(ctx,diagram,vessel);
    } else {
      ctx.fillStyle = '#0a151d';
      ctx.fillRect(0,0,width,height);
      ctx.strokeStyle = '#182a34';
      ctx.lineWidth = 1;
      for (let x = 20; x < width; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x,0);
        ctx.lineTo(x,height);
        ctx.stroke();
      }
      for (let y = 12; y < height; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0,y);
        ctx.lineTo(width,y);
        ctx.stroke();
      }
      drawShipHull(ctx,diagram,vessel);
    }
    for (const {index,deck,y,blocks} of rows) {
      const current = showDisabled && index===deckIndex;
      for (const block of blocks) {
        const cleared = showDisabled && contacts.get(block).every(count=>count===0);
        const here = current && deckSection(deck,player)===block.section;
        const available = !activeShaft || block.shafts.includes(activeShaft) && stopEnabled(activeShaft,index);
        if (cutaway) {
          const base = vessel.look?.deck ?? '#253d85';
          ctx.fillStyle = cleared ? '#353e51' : available ? base : mixHex(base,'#0a1020',.5);
        } else {
          ctx.fillStyle = here ? '#345c62' : cleared ? '#49535a' : available ? '#304753' : '#263945';
        }
        if (selection && !activeShaft) ctx.fillStyle = sectionThreatColor(deck,block.section);
        ctx.fillRect(block.left,y,block.right-block.left,deckHeight);
        if (cutaway) drawCutawayGrid(ctx,block,y,deckHeight,cleared);
        ctx.strokeStyle = selection?.floor===index ? '#fff1aa' : current && selection ? '#b5fff1' : here ? '#b5fff1' : cleared ? '#8a999b' : cutaway ? vessel.look?.line ?? '#7898f4' : '#74909b';
        ctx.lineWidth = here || selection && (current || selection.floor===index) ? 2.5 : 1;
        ctx.strokeRect(block.left,y,block.right-block.left,deckHeight);
        if (vessel.wideDecks) {
          ctx.lineWidth = .65;
          ctx.strokeStyle = cutaway ? '#a2b8fc67' : '#52717f';
          for (const zone of deck.zones) {
            if (zone.corridor || deckSection(deck,zone)!==block.section) continue;
            const [left,top,right,bottom] = zone.bounds;
            const mapZ = z=>y+(z+11)/22*deckHeight;
            const leftX = shipDiagramX(vessel,380+(left+deck.offset)*vigilantMapScale);
            const rightX = shipDiagramX(vessel,380+(right+deck.offset)*vigilantMapScale);
            ctx.strokeRect(leftX,mapZ(top),rightX-leftX,mapZ(bottom)-mapZ(top));
          }
        }
      }
    }

    ctx.font = '700 13px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [index,shaft] of vessel.shafts.entries()) {
      const x = xByShaft.get(shaft);
      const yAt = stop => rows[stop].y+deckHeight/2;
      const first = yAt(shaft.stops[0]), last = yAt(shaft.stops.at(-1));
      const highlight = selection?.shaft===shaft || selection?.route?.includes(shaft);
      const offline = showDisabled && disabledShafts.has(shaft);
      const accent = offline ? '#929da4' : highlight ? '#80ff9f' : cutaway ? '#73e994' : shaftColors[index];
      ctx.globalAlpha = !activeShaft || activeShaft===shaft ? 1 : .40;
      if (highlight) {
        ctx.shadowColor = accent;
        ctx.shadowBlur = 7+5*Math.sin(now/180);
      }
      ctx.fillStyle = offline ? '#303941' : cutaway ? '#153a38' : '#111e26';
      ctx.fillRect(x-5,first,10,last-first);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.25;
      for (const offset of [-3,3]) {
        ctx.beginPath();
        ctx.moveTo(x+offset,first);
        ctx.lineTo(x+offset,last);
        ctx.stroke();
      }
      for (let y = first+5; y < last; y += 5) {
        ctx.beginPath();
        ctx.moveTo(x-3,y);
        ctx.lineTo(x+3,y);
        ctx.stroke();
      }
      for (const stop of shaft.stops) {
        ctx.fillStyle = accent;
        ctx.fillRect(x-6,yAt(stop)-3,12,6);
      }
      if (activeShaft===shaft && selection?.floor!=null) {
        const from = yAt(deckIndex), to = yAt(selection.floor);
        const progress = now ? ((now-selection.started)%1250)/1250 : 1;
        ctx.strokeStyle = '#fff1aa';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x,from);
        ctx.lineTo(x,to);
        ctx.stroke();
        ctx.fillStyle = '#fff1aa';
        ctx.fillRect(x-5,from+(to-from)*progress-3,10,6);
      }
      const labelY = rows[0].y-21;
      ctx.fillStyle = '#0a151d';
      ctx.fillRect(x-9,labelY-7,18,14);
      ctx.fillStyle = accent;
      ctx.fillText(shaft.label,x,labelY);
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }

    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e5f1f0';
    for (const {y,deck,blocks} of rows) {
      for (const block of blocks) {
        const pipes = vessel.shafts.filter(shaft=>{
          const x = xByShaft.get(shaft);
          return x>block.left && x<block.right && rows[shaft.stops[0]].y<=y && rows[shaft.stops.at(-1)].y>=y;
        });
        const edges = [block.left,...pipes.map(shaft=>xByShaft.get(shaft)).sort((a,b)=>a-b),block.right];
        let best = [block.left+8,0];
        for (let i=1;i<edges.length;i++) {
          const space = edges[i]-edges[i-1]-16;
          if (space>best[1]) best = [edges[i-1]+8,space];
        }
        const full = block.number + ' · ' + t(deck.name);
        const dots = contacts.get(block).flatMap((count,group)=>Array(count).fill(shipContactClasses[group].color));
        ctx.fillStyle = '#e5f1f0';
        ctx.fillText(ctx.measureText(full).width<=best[1] ? full : block.number,
          best[0],y+(dots.length ? 6.7 : deckHeight/2));
        if (!dots.length) continue;
        const spacing = Math.min(7,Math.max(4,best[1]/dots.length));
        for (const [index,color] of dots.entries()) {
          ctx.beginPath();
          ctx.arc(best[0]+spacing*(index+.5),y+14.2,Math.min(2.4,spacing*.36),0,Math.PI*2);
          ctx.fillStyle = color;
          ctx.fill();
        }
      }
    }
  }
  draw();
  parent.append(profile);
  if (selection) return draw;
  const markerKey = document.createElement('ul');
  markerKey.className = 'map-legend ship-contact-key';
  for (const {name,color} of shipContactClasses) {
    const item = document.createElement('li');
    const marker = document.createElement('span');
    marker.style.backgroundColor = color;
    item.append(marker,t(name));
    markerKey.append(item);
  }
  parent.append(markerKey);
  const legend = document.createElement('details');
  legend.className = 'ship-deck-key';
  const summary = document.createElement('summary');
  summary.textContent = t('Decknamen und Droiden');
  const list = document.createElement('ol');
  for (const {deck,blocks} of rows) {
    const item = document.createElement('li');
    const counts = blocks.map(block=>{
      const text = contacts.get(block).map((count,index)=>count ? count + ' × ' + t(shipContactClasses[index].name) : '')
        .filter(Boolean).join(', ');
      return (blocks.length===2 ? block.number + ' · ' : '') + (text || t('Keine Feinddroiden'));
    });
    item.textContent = t(deck.name) + ' · ' + counts.join(' / ');
    list.append(item);
  }
  legend.append(summary,list);
  parent.append(legend);
}

let menuParade = null;
const paradeModels = [999,729,683,821,742].map(level=>levels.find(type=>type.level===level));

function makeTitleParade() {
  const stage = document.createElement('div');
  stage.className = 'title-parade';
  stage.setAttribute('aria-hidden','true');
  const canvases = ['far','hero'].map(depth=>{
    const canvas = document.createElement('canvas');
    canvas.className = 'title-droid title-droid-' + depth;
    canvas.width = 700;
    canvas.height = 620;
    stage.append(canvas);
    return canvas;
  });
  return {stage,canvases,started:performance.now(),previous:-Infinity};
}

function renderTitleParade(now) {
  if (!menuParade?.stage.isConnected || now-menuParade.previous<42) return;
  const {canvases,started} = menuParade;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still && menuParade.still) return;
  menuParade.still = still;
  menuParade.previous = now;
  const elapsed = still ? 0 : (now-started)/1000;
  for (const [index,canvas] of canvases.entries()) {
    const far = index===0;
    const pass = elapsed/(far ? 12 : 9.5) + (far ? .21 : .54);
    const progress = pass%1;
    const model = paradeModels[(Math.floor(pass)+(far ? 1 : 0))%paradeModels.length];
    const x = far ? 117-155*progress : -42+201*progress;
    const yaw = far ? .8-progress*2.7 : -.95+progress*2.6;
    const bob = still ? 0 : Math.sin(elapsed*(model.hover ? 3 : 7))*(model.hover ? 13 : 3);
    canvas.style.left = x+'%';
    canvas.style.setProperty('--parade-bob',bob+'px');
    drawDroidBadge(canvas,model,1,yaw,{time:elapsed,walk:still ? 0 : 1});
  }
}

function showTitlePage(page = 'menu', focus = true) {
  if (page==='menu') closeMultiplayer();
  if (page==='multi') {
    showRoundBrowser();
    return;
  }
  const pages = {options:'Optionen',help:'Hilfe',host:'Neue Runde',room:'Spielrunde',quit:'Spiel beendet'};
  show(page==='menu' ? 'title' : 'title-'+page,t(pages[page] ?? 'Neon-Rebels'));
  modal.className = 'title-screen';
  if (!menuParade) menuParade = makeTitleParade();
  const heading = modal.firstElementChild;
  const content = document.createElement('section');
  content.className = 'title-content';
  content.append(heading);
  modal.prepend(menuParade.stage);
  modal.append(content);

  if (page==='menu') {
    heading.className = 'title-logo';
    const version = $('.version').cloneNode(true);
    version.className = 'title-version';
    content.append(version);
    const navigation = document.createElement('nav');
    navigation.className = 'title-nav';
    navigation.setAttribute('aria-label',t('Hauptmenü'));
    content.append(navigation);
    const startButton = dialogButton(t('Single Player'),()=>selectShip(),navigation);
    startButton.className = 'title-primary';
    dialogButton(t('Multiplayer'),()=>showTitlePage('multi'),navigation);
    dialogButton(t('Optionen'),()=>showTitlePage('options'),navigation);
    dialogButton(t('Hilfe'),()=>showTitlePage('help'),navigation);
    const quit = dialogButton('×',()=>showTitlePage('quit'));
    quit.className = 'title-quit';
    quit.setAttribute('aria-label',t('Ende'));
    if (focus) startButton.focus();
  } else {
    heading.className = 'title-page-heading';
    if (page==='options') {
      content.append(languageControl(()=>{
        hud();
        showTitlePage('options',false);
      }));
      content.append(graphicsControl(()=>showTitlePage('options',false)),frameMeterControl(),controlsPanel());
    }
    if (page==='help') renderGameHelp(content);
    if (page==='host') createRoundPage(content);
    if (page==='room') roomPage(content);
    if (page==='quit') {
      const message = document.createElement('p');
      message.textContent = t('Du kannst dieses Browserfenster schließen oder ins Hauptmenü zurückkehren.');
      content.append(message);
    }
    const back = page==='room' ? dialogButton(t('Runde verlassen'),()=>leaveRound(),content) :
      dialogButton(t('Zum Hauptmenü'),()=>showTitlePage(),content);
    if (focus && !content.contains(document.activeElement)) back.focus({preventScroll:true});
  }
  renderTitleParade(performance.now());
}

function selectShip(forRound = null) {
  show('ship-selection', t('Raumschiff wählen'));
  leaveShipPicker = () => forRound ? forRound(null) : showTitlePage();
  const heading = modal.firstElementChild;
  const header = document.createElement('div');
  header.className = 'ship-picker-header';
  header.append(heading);
  const close = dialogButton('×',()=>leaveShipPicker(),header);
  close.setAttribute('aria-label',t(forRound ? 'Zurück' : 'Zum Hauptmenü'));
  modal.append(header);

  modal.classList.add('ship-picker-dialog');
  const picker = document.createElement('div');
  picker.className = 'ship-picker';
  const menu = document.createElement('div');
  menu.className = 'ship-picker-menu';
  const list = document.createElement('div');
  list.className = 'lift-list ship-list';
  list.setAttribute('role','group');
  list.setAttribute('aria-label',t('Schiffstyp und Raumschiff'));
  const card = document.createElement('article');
  const hint = document.createElement('p');
  hint.textContent = controlText(t('W / S oder ↑ / ↓ wählen · Enter betritt das Schiff.'));
  menu.append(list,hint);
  picker.append(menu,card);
  modal.append(picker);

  let selected = ships.indexOf(ship);
  const areaCount = vessel => vessel.decks.reduce((sum,deck)=>sum+deckSectionCount(deck),0);
  const board = () => {
    if (forRound) {
      forRound(selected);
      return;
    }
    ship = ships[selected];
    start();
  };
  const entries = ships.map((vessel,index)=>{
    const entry = dialogButton(vessel.name,()=>select(index),list);
    const type = document.createElement('small');
    type.textContent = t(vessel.type)+' · '+t('{areas} Bereiche',{areas:areaCount(vessel)});
    entry.append(type);
    return entry;
  });
  const boardButton = dialogButton('',board,menu);
  boardButton.className = 'primary';

  function select(index) {
    entries[selected].removeAttribute('aria-current');
    selected = index;
    entries[index].setAttribute('aria-current','true');
    entries[index].focus({preventScroll:true});
    entries[index].scrollIntoView({block:'nearest'});
    const vessel = ships[index];
    const heading = document.createElement('h3');
    heading.textContent = vessel.name;
    const details = document.createElement('p');
    details.textContent = t('{decks} Stockwerke · {areas} Deckbereiche · {shafts} Schächte',{
      decks:vessel.decks.length,shafts:vessel.shafts.length,areas:areaCount(vessel)
    });
    card.replaceChildren(heading,details);
    boardButton.textContent = t(forRound ? '{ship} nehmen' : '{ship} betreten',{ship:vessel.name});
    shipProfile(card,vessel,null,false);
  }
  shipPicker = {
    step:direction=>select(clamp(selected+direction,0,ships.length-1)),
    board,
    ownsEnter:()=>list.contains(document.activeElement) || !modal.contains(document.activeElement) || document.activeElement===modal
  };
  select(selected);
}

function travel(shaft, destination) {
  if (state !== 'lift' || nearbyShaft() !== shaft || destination === deckIndex ||
      !stopEnabled(shaft,deckIndex) || !stopEnabled(shaft,destination)) return;
  if (viaHost({c:'lift',shaft:ship.shafts.indexOf(shaft),to:destination})) {
    resume();
    return;
  }
  followLift(shaft,destination);
  cancelRepair(player);
  revealDroid(player);
  resume();
  state = 'beam';
  beam = {shaft,destination,arriving:false,time:reducedMotion.matches ? BEAM_TIME : 0,from:{x:player.x,z:player.z}};
}

// The droid dissolves on the platform and is put together again on the deck it travels to.
function tickBeam(dt) {
  beam.time += dt;
  const {shaft,destination,from} = beam;
  if (!beam.arriving) {
    const {platform} = shaftStop(shaft);
    const pull = Math.min(1,beam.time/BEAM_TIME*2.5);
    player.x = from.x+(platform.x-from.x)*pull;
    player.z = from.z+(platform.z-from.z)*pull;
  }
  if (beam.time < BEAM_TIME) return;
  if (!beam.arriving) {
    deckIndex = destination;
    const {platform} = shaftStop(shaft,destination);
    Object.assign(player,{x:platform.x,z:platform.z});
    resetDeck();
    beam.arriving = true;
    beam.time = reducedMotion.matches ? BEAM_TIME : 0;
    return;
  }
  beam = null;
  state = 'play';
  notice(t(activeDeck().name) + ' · ' + t('Schacht {shaft}',{shaft:shaft.label}));
}

// 0 is solid, 1 completely dissolved.
function dissolved(body) {
  if (body.fade !== undefined) return body.fade;
  if (body===player) return beam ? (beam.arriving ? 1-beam.time/BEAM_TIME : beam.time/BEAM_TIME) : 0;
  if (missionTime < body.arriveUntil) return (body.arriveUntil-missionTime)/BEAM_TIME;
  return body.transit ? clamp(1-(body.transit.readyAt-missionTime)/BEAM_TIME,0,1) : 0;
}

function useLift() {
  const shaft = nearbyShaft();
  if (!shaft) {
    notice(t('Geh zu einer Fahrstuhlplattform. Der Bordcomputer zeigt die Standorte.'));
    return;
  }
  if (!stopEnabled(shaft,deckIndex)) {
    notice(t('Dieser Halt ist ausgeschaltet. Du kannst ihn am Bordcomputer einschalten.'));
    return;
  }
  show('lift', ship.name + ' · ' + t('Schacht {shaft}',{shaft:shaft.label}));
  paragraph(t('Aktuelles Deck · {deck}',{deck:t(activeDeck().name)}));
  const hint = paragraph(controlText(t('Klicke auf ein Stockwerk oder wähle mit W / S und fahre mit Enter.')));
  const selection = {floor:null,shaft,started:0};
  const draw = shipProfile(modal,ship,shaft,true,selection);
  const canvas = modal.querySelector('.ship-profile');
  const list = document.createElement('div');
  list.className = 'lift-list';
  list.tabIndex = 0;
  const destinations = new Map();
  for (const index of [...shaft.stops].sort((a,b)=>a-b)) {
    if (index===deckIndex || !stopEnabled(shaft,index)) continue;
    const floor = ship.decks[index];
    const status = secured(floor) ? t('Gesichert') :
      t(floor.foes.length===1 ? '{count} Feinddroide' : '{count} Feinddroiden',{count:floor.foes.length});
    const button = dialogButton((index+1)+' · '+t(floor.name)+' · '+status,()=>travel(shaft,index),list);
    destinations.set(index,button);
    button.addEventListener('focus',()=>{
      destinations.get(selection.floor)?.removeAttribute('aria-current');
      selection.floor = index;
      selection.started = performance.now();
      button.setAttribute('aria-current','true');
      draw(0);
    });
  }
  const choose = index => {
    destinations.get(index).focus({preventScroll:true});
    destinations.get(index).scrollIntoView({block:'nearest'});
  };
  liftPicker = {
    step(direction) {
      const ordered = [...destinations.keys()];
      if (direction<0) ordered.reverse();
      const current = selection.floor ?? deckIndex;
      const next = ordered.find(index=>direction<0 ? index<current : index>current);
      if (next!==undefined) choose(next);
    },
    go() { if (selection.floor!==null) travel(shaft,selection.floor); }
  };
  const {width,height,rows,deckHeight} = layoutShipDiagram(ship);
  const floorAt = event => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX-rect.left)*width/rect.width;
    const y = (event.clientY-rect.top)*height/rect.height;
    return rows.find(row=>y>=row.y-2 && y<=row.y+deckHeight+2 &&
      row.blocks.some(block=>x>=block.left-8 && x<=block.right+8))?.index;
  };
  canvas.addEventListener('pointermove',event=>{
    const floor = floorAt(event);
    canvas.style.cursor = destinations.has(floor) ? 'pointer' : '';
    if (destinations.has(floor) && floor!==selection.floor) choose(floor);
  });
  canvas.addEventListener('click',event=>{
    const floor = floorAt(event);
    if (destinations.has(floor)) travel(shaft,floor);
    else if (floor!==undefined && floor!==deckIndex) hint.textContent = t('Dieser Fahrstuhl hält dort nicht.');
  });
  modal.append(list);
  dialogButton(t('Schließen'), resume).className = 'lift-close';
  list.focus({preventScroll:true});

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let lastFrame = 0;
    function animateRoute(now) {
      if (state!=='lift' || !canvas.isConnected) return;
      if (selection.floor!==null && now-lastFrame>=32) {
        draw(now);
        lastFrame = now;
      }
      requestAnimationFrame(animateRoute);
    }
    requestAnimationFrame(animateRoute);
  }
}

const mapColors = { player:'#71edca', droid:'#ff9a79', lift:'#a3dcff', terminal:'#ffd18b', charge:'#b4e68b' };

function consoleDeckPlan(panel) {
  const plan = document.createElement('canvas');
  plan.className = 'deck-plan';
  plan.width = 520;
  plan.height = 416;
  plan.setAttribute('role', 'img');
  const deck = activeDeck();
  plan.setAttribute('aria-label', t('Plan für {deck} mit deiner Position, Fahrstühlen, Bordcomputern und aktiven Droiden',{deck:t(deck.name)}));
  const ctx = plan.getContext('2d');
  const halfWidth = deck.halfWidth ?? 13;
  const referenceWidth = ship.wideDecks ? Math.max(...ship.decks.map(floor=>floor.halfWidth)) : halfWidth;
  const scale = Math.min(17,(plan.width-28)/(2*referenceWidth));
  const x = value => plan.width / 2 + value * scale;
  const y = value => plan.height / 2 + value * scale;
  const map = document.createElement('div');
  map.className = 'deck-map';
  const tooltip = document.createElement('div');
  tooltip.className = 'droid-tooltip';
  tooltip.setAttribute('role','tooltip');
  tooltip.hidden = true;
  map.append(plan,tooltip);
  const markers = [];
  let pointer = null;
  function showMarker() {
    const marker = pointer && markers.findLast(({contains})=>contains(pointer.x,pointer.y));
    tooltip.hidden = !marker;
    if (!marker) return;
    if (tooltip.textContent!==marker.label) tooltip.textContent = marker.label;
    tooltip.style.left = pointer.x/plan.width*100+'%';
    tooltip.style.top = pointer.y/plan.height*100+'%';
    tooltip.style.transform = pointer.x>plan.width/2 ? 'translate(calc(-100% - 8px),-100%)' : 'translate(8px,-100%)';
  }
  function pointAt(event) {
    const bounds = plan.getBoundingClientRect();
    pointer = {
      x:(event.clientX-bounds.left)/bounds.width*plan.width,
      y:(event.clientY-bounds.top)/bounds.height*plan.height
    };
    showMarker();
  }
  plan.addEventListener('pointermove',pointAt);
  plan.addEventListener('pointerdown',pointAt);
  plan.addEventListener('pointerleave',()=>{
    pointer = null;
    showMarker();
  });
  function rect({x:cx,z,w,d}, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x(cx - w/2), y(z - d/2), w * scale, d * scale);
  }
  function dot(body, color, radius, label) {
    const cx = x(body.x), cy = y(body.z);
    markers.push({label,contains:(px,py)=>Math.hypot(px-cx,py-cy)<=Math.max(7,radius)+2});
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x(body.x), y(body.z), radius, 0, Math.PI * 2);
    ctx.fill();
  }
  function paint() {
    markers.length = 0;
    ctx.clearRect(0,0,plan.width,plan.height);
    rect({x:0,z:0,w:2*halfWidth,d:22}, '#172931');
    if (deck.areaBoundary !== undefined) {
      const boundary = deck.areaBoundary;
      rect({x:(boundary-halfWidth)/2,z:0,w:boundary+halfWidth,d:22},'#193743');
      rect({x:(boundary+halfWidth)/2,z:0,w:halfWidth-boundary,d:22},'#23303f');
      ctx.strokeStyle = '#b3c9cf';
      ctx.setLineDash([4,4]);
      ctx.beginPath();
      ctx.moveTo(x(boundary),y(-11));
      ctx.lineTo(x(boundary),y(11));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e5f1f0';
      ctx.fillText(deckSectionNumber(deckIndex,deck,0),x((boundary-halfWidth)/2),y(-12));
      ctx.fillText(deckSectionNumber(deckIndex,deck,1),x((boundary+halfWidth)/2),y(-12));
    }
    deck.furniture.forEach(item => rect(item, searchedItems.has(item) ? '#22343d' : furnitureNames[item.kind] ? '#7d6a50' : '#2b424d'));
    deck.walls.forEach(wall => rect(wall, '#63808a'));
    for (const door of doors) {
      const open = door.travel>.5;
      rect(door,open ? '#55c996' : '#687783');
      markers.push({
        label:t(open ? 'Tür offen' : 'Tür geschlossen'),
        contains:(px,py)=>Math.abs(px-x(door.x))<=door.w*scale/2+3 &&
          Math.abs(py-y(door.z))<=door.d*scale/2+3
      });
      door.panels.forEach(panel=>rect(panel,'#8a949d'));
    }
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d1e2e4';
    deck.zones.forEach((zone,index) => ctx.fillText(t(deck.rooms[index]),x(zone.x),y(zone.labelZ),(zone.w-.3)*scale));
    shaftsAt(deckIndex).forEach(shaft => {
      const {platform} = shaftStop(shaft);
      dot(platform, stopEnabled(shaft,deckIndex) ? shaftColor(shaft) : '#82949d', 8, t('Fahrstuhl')+' · '+t('Schacht {shaft}',{shaft:shaft.label}));
      ctx.fillStyle = '#13232a';
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.textBaseline = 'middle';
      ctx.fillText(shaft.label,x(platform.x),y(platform.z));
    });
    for (const cabinet of deck.cabinets ?? []) dot(cabinet,searchedItems.has(cabinet) ? '#677881' : '#ce9e71',4,t('Schrank'));
    for (const {fixture} of deck.consoles) dot(fixture, mapColors.terminal, 6, t(deckIndex===coreFloor(ship) ? 'Hauptcomputer' : 'Bordcomputer'));
    const station = chargerOnDeck();
    if (station) dot(station, mapColors.charge, 7, t('Ladestation'));
    foes().forEach(foe => dot(foe, mapColors.droid, 4, t(levelOf(foe).name)+' · Level '+levelOf(foe).level));
    for (const mate of mates()) dot(mate.body, mate.color, 5, mate.name);
    dot(player, mapColors.player, 5, t('Du'));
    showMarker();
  }
  paint();
  let lastFrame = performance.now();
  function trackDroids(now) {
    if (state!=='console' || !plan.isConnected) return;
    const dt = Math.min(.05,(now-lastFrame)/1000);
    lastFrame = now;
    if (!arena) tickDoors(dt);
    if (!arena) for (const foe of foes()) {
      if (!foe.repair) steerTo(foe,nextPatrolGoal(foe),dt,.36);
    }
    paint();
    requestAnimationFrame(trackDroids);
  }
  requestAnimationFrame(trackDroids);
  panel.append(map);
  if (deck.divideAt !== undefined) {
    const hint = document.createElement('p');
    const lifts = new Intl.ListFormat(language).format(shaftsAt(deckIndex).map(shaft=>shaft.label));
    hint.textContent = t('Getrennte Sektionen · Zugang über die Schächte {shafts}',{shafts:lifts});
    panel.append(hint);
  }

}

function typeDroidProfile(profile) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const walker = document.createTreeWalker(profile, NodeFilter.SHOW_TEXT);
  const fields = [];
  while (walker.nextNode()) {
    if (walker.currentNode.data.trim()) fields.push(walker.currentNode);
  }
  const lines = fields.map(node => {
    const letters = Array.from(node.data);
    const visible = document.createTextNode('');
    const pending = document.createElement('span');
    pending.className = 'droid-text-pending';
    pending.textContent = node.data;
    node.replaceWith(visible,pending);
    return {letters,visible,pending,shown:0};
  });

  // Limit the full readout to five seconds even for models with long ability descriptions.
  const total = lines.reduce((sum,line)=>sum+line.letters.length,0);
  const rate = Math.max(.075,total/5000);
  let index = 0;
  let previousCount = 0;
  return elapsed => {
    const count = Math.floor(elapsed*rate);
    let available = count-previousCount;
    while (index < lines.length && available > 0) {
      const line = lines[index];
      const {letters,visible,pending,shown} = line;
      const end = Math.min(letters.length,shown+available);
      visible.data = letters.slice(0,end).join('');
      pending.textContent = letters.slice(end).join('');
      available -= end-shown;
      line.shown = end;
      if (end === letters.length) {
        pending.remove();
        index++;
      }
    }
    previousCount = count;
    return index < lines.length;
  };
}

function activeDroidPictures(panel) {
  const types = [...new Set([...foes().map(foe => foe.type),player.type])];
  let index = 0;
  let rotationStart = performance.now();
  let typeProfile = null;
  const layout = document.createElement('div');
  layout.className = 'droid-library-layout';
  const gallery = document.createElement('div');
  gallery.className = 'droid-gallery';
  const title = document.createElement('h3');
  const portrait = document.createElement('canvas');
  portrait.className = 'droid-turntable';
  portrait.width = 380;
  portrait.height = 340;
  portrait.setAttribute('role','img');
  const profile = document.createElement('section');
  profile.className = 'droid-profile';
  profile.tabIndex = 0;
  profile.setAttribute('aria-label',t('Eigenschaften'));
  function drawPortrait() {
    const type = levels[types[index]];
    const level = String(type.level).padStart(3,'0');
    title.textContent = t(type.name);
    portrait.setAttribute('aria-label',t('{title} · Bild {index} von {total}',{
      title:t(type.name),index:index+1,total:types.length
    }));
    rotationStart = performance.now();
    drawDroidBadge(portrait,type,1);
    const table = document.createElement('table');
    const groups = [
      ['Level '+level, [
        [t('Klasse'),type.droidClass+' · '+t(droidClassNames[type.droidClass])],
        [t('Antrieb'),t(type.drive ?? type.technical?.drive ?? '—')],
        [t('Geschwindigkeit'),type.speed.toLocaleString(language)+' m/s'],
        [t('Wendigkeit'),type.turnRate.toLocaleString(language,{maximumFractionDigits:1})+' rad/s'],
        [t('Anfahrzeit'),type.inertia ? (type.inertia*2.3).toLocaleString(language,{maximumFractionDigits:1})+' s' : t('sofort')],
        [t('Intelligenz'),type.intelligence+' / 100']
      ]],
      [t('Bewaffnung'), [
        [t('Waffe'),t(type.weapon?.name ?? 'Unbewaffnet')+(type.weapon?.reach ? ' · '+t('Nahkampf') : '')],
        [t('Waffenstärke'),type.weapon && !type.weapon.wipe ? t('{damage} Schaden',{damage:type.damage}) : '—'],
        [t('Schild'),t(type.shield ? 'Schutzschild' : 'Kein Schild')],
        [t('Schildstärke'),t('{shield} % Schadensreduktion',{shield:Math.round(type.shield*100)})]
      ]],
      [t('Eigenschaften'), [
        [t('Sensoren'),t(type.sensor)],
        [t('Sichtweite'),type.sightRange.toLocaleString(language)+' m'],
        [t('Blickwinkel'),Math.round(type.sightHalf*360/Math.PI)+'°'],
        [t('Besondere Eigenschaft'),type.abilities.map(ability=>{
          const [name,description] = abilityLabels[ability];
          return t(name)+' – '+t(description);
        }).join(' · ') || '—'],
        [t('Suchzeit'),type.level>=500 ? t('{seconds} s · deckübergreifend',{seconds:Math.round(type.searchTime)}) : Math.round(type.searchTime)+' s']
      ]]
    ];
    for (const [heading,rows] of groups) {
      const group = table.createTBody();
      const header = document.createElement('th');
      header.colSpan = 2;
      header.scope = 'rowgroup';
      header.textContent = heading;
      group.insertRow().append(header);
      for (const [label,value] of rows) {
        const row = group.insertRow();
        const key = document.createElement('th');
        key.scope = 'row';
        key.textContent = label;
        row.append(key);
        row.insertCell().textContent = value;
      }
    }
    profile.replaceChildren(table);
    profile.scrollTop = 0;
    typeProfile = typeDroidProfile(profile);
  }
  libraryStep = direction => {
    index = (index + direction + types.length) % types.length;
    drawPortrait();
  };
  const controls = document.createElement('div');
  controls.className = 'library-controls';
  const previous = dialogButton('←', () => libraryStep(-1), controls);
  previous.setAttribute('aria-label', t('Vorheriger Droide'));
  const next = dialogButton('→', () => libraryStep(1), controls);
  next.setAttribute('aria-label', t('Nächster Droide'));
  previous.disabled = next.disabled = types.length < 2;
  gallery.append(title,portrait,controls);
  layout.append(gallery,profile);
  panel.append(layout);
  drawPortrait();

  // One idle turn takes 26 seconds. Dragging turns the droid, letting go gives it momentum.
  const idleSpin = 2*Math.PI/26;
  let yaw = 0, spin = idleSpin, dragX = null, lastTurn = performance.now(), lastDrag = 0;
  portrait.title = t('Mit der Maus ziehen, um den Droiden zu drehen');
  portrait.addEventListener('pointerdown',event=>{
    portrait.setPointerCapture(event.pointerId);
    dragX = event.clientX;
    lastDrag = event.timeStamp;
    spin = 0;
  });
  portrait.addEventListener('pointermove',event=>{
    if (dragX===null) return;
    const change = (dragX-event.clientX)*.012;
    yaw += change;
    spin = clamp(change/Math.max(.008,(event.timeStamp-lastDrag)/1000),-14,14);
    dragX = event.clientX;
    lastDrag = event.timeStamp;
  });
  for (const type of ['pointerup','pointercancel']) portrait.addEventListener(type,()=>{ dragX = null; });

  function rotatePortrait(now) {
    if (state !== 'console' || !portrait.isConnected) return;
    const elapsed = Math.max(0,now-rotationStart);
    if (typeProfile && !typeProfile(elapsed)) typeProfile = null;
    const step = Math.min(.25,(now-lastTurn)/1000);
    lastTurn = now;
    if (dragX===null) {
      yaw += spin*step;
      spin += (idleSpin-spin)*Math.min(1,step*.8);
    } else spin *= Math.max(0,1-step*8);
    drawDroidBadge(portrait, levels[types[index]], 1, yaw, {time:now/1000,walk:.8});
    requestAnimationFrame(rotatePortrait);
  }
  requestAnimationFrame(rotatePortrait);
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

const threatColors = ['#253d85','#247b8d','#428b56','#a08b36','#a65f33','#a23948'];

function sectionThreatColor(deck,section) {
  const highestLevel = deck.foes.reduce((maximum,foe)=>deckSection(deck,foe)===section
    ? Math.max(maximum,levelOf(foe).level) : maximum,0);
  return threatColors[Math.ceil(Math.floor(highestLevel/100)/2)];
}

function liftRoute(destination) {
  const queue = [{index:deckIndex,section:deckSection(activeDeck(),player),route:[]}];
  const visited = new Set();
  for (const {index,section,route} of queue) {
    const key = index+':'+section;
    if (visited.has(key)) continue;
    visited.add(key);
    if (index===destination) return route;
    for (const shaft of shaftsAt(index)) {
      if (!stopEnabled(shaft,index)) continue;
      const floor = ship.decks[index];
      if (floor.divideAt!==undefined && deckSection(floor,shaftStop(shaft,index).platform)!==section) continue;
      for (const next of shaft.stops) {
        if (next===index || !stopEnabled(shaft,next)) continue;
        queue.push({index:next,section:deckSection(ship.decks[next],shaftStop(shaft,next).exit),route:[...route,shaft]});
      }
    }
  }
  return null;
}

function consoleShipPanel(panel) {
  const selection = {floor:null,shaft:null,route:null};
  const map = document.createElement('div');
  map.className = 'console-ship-map';
  panel.append(map);
  const draw = shipProfile(map,ship,null,true,selection);
  const canvas = map.querySelector('canvas');
  const {width,height,rows,deckHeight,xByShaft} = layoutShipDiagram(ship);
  canvas.addEventListener('pointermove',event=>{
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX-rect.left)*width/rect.width;
    const y = (event.clientY-rect.top)*height/rect.height;
    const shaft = ship.shafts.find(item=>Math.abs(x-xByShaft.get(item))<8 &&
      y>=rows[item.stops[0]].y && y<=rows[item.stops.at(-1)].y+deckHeight);
    if (selection.shaft===shaft) return;
    selection.shaft = shaft;
    draw(performance.now());
  });
  canvas.addEventListener('pointerleave',()=>{
    selection.shaft = null;
    draw();
  });
  const floors = document.createElement('div');
  floors.className = 'ship-floor-list';
  const status = document.createElement('p');
  status.className = 'ship-route';
  const updateRoute = () => {
    selection.route = selection.floor===null ? null : liftRoute(selection.floor);
    status.textContent = selection.floor===null || selection.floor===deckIndex ? '' :
      selection.route ? selection.route.map(shaft=>shaft.label).join(' → ') : t('Kein aktiver Fahrstuhlweg');
  };

  function preview(element, callback) {
    const update = () => {
      callback(element.matches(':hover, :focus-visible'));
      draw(performance.now());
    };
    for (const event of ['pointerenter','pointerleave','focus','blur']) element.addEventListener(event,update);
  }

  for (const shaft of ship.shafts) {
    const button = dialogButton('',() => {
      const enable = disabledShafts.has(shaft);
      viaHost({c:'shaft',shaft:ship.shafts.indexOf(shaft),on:enable});
      setShaftEnabled(shaft,enable);
      updateStop();
      updateRoute();
      draw(performance.now());
    },map);
    button.className = 'shaft-switch';
    button.style.left = xByShaft.get(shaft)/width*100+'%';
    const first = rows[shaft.stops[0]].y;
    const last = rows[shaft.stops.at(-1)].y+deckHeight;
    button.style.top = first/height*100+'%';
    button.style.height = (last-first)/height*100+'%';
    function updateStop() {
      const enabled = !disabledShafts.has(shaft);
      button.title = t('Schacht {shaft}',{shaft:shaft.label})+' · '+t(enabled ? 'Fahrstuhl ein' : 'Fahrstuhl aus');
      button.setAttribute('aria-label',button.title);
      button.setAttribute('aria-pressed',String(enabled));
    }
    updateStop();
    preview(button, active=>{ selection.shaft = active ? shaft : null; });
  }
  ship.decks.forEach((deck,index)=>{
    const button = dialogButton((index+1)+' · '+t(deck.name),()=>{ button.focus(); },floors);
    if (index===deckIndex) button.setAttribute('aria-current','location');
    preview(button,active=>{
      selection.floor = active ? index : null;
      updateRoute();
    });
  });
  panel.append(floors,status);
  let frame = 0;
  function animateHighlight(now) {
    if (!canvas.isConnected || state!=='console') return;
    if ((selection.shaft || selection.route?.length) && now-frame>36) {
      draw(now);
      frame = now;
    }
    requestAnimationFrame(animateHighlight);
  }
  requestAnimationFrame(animateHighlight);
}

function openConsole() {
  if (!nearTerminal()) {
    notice(t('Geh zur goldfarbenen Konsole im ersten Raum.'));
    return;
  }
  show('console', t('Bordcomputer'));
  modal.className = 'computer-dialog';
  const heading = document.createElement('div');
  heading.className = 'console-heading';
  heading.append(modal.firstElementChild);
  const close = dialogButton('×',resume,heading);
  close.setAttribute('aria-label',t('Abmelden'));
  modal.append(heading);
  paragraph(ship.name + ' · ' + t('Stockwerk') + ' ' + (deckIndex + 1) + ' · ' + t(activeDeck().name));
  const links = document.createElement('nav');
  links.className = 'console-nav';
  links.setAttribute('aria-label', t('Bordcomputer'));
  const panel = document.createElement('section');
  panel.className = 'console-panel';
  const pages = [
    [t('Schiff'), () => consoleShipPanel(panel)],
    [t('Deck'), () => consoleDeckPlan(panel)],
    [t('Roboter'), () => activeDroidPictures(panel)],
    [t('Einsatzstatistik'), () => consoleRows(panel, [
      [t('Decks gesichert'), ship.decks.filter(secured).length + ' / ' + ship.decks.length],
      [t('Droiden ausgeschaltet'), statistics.destroyed],
      [t('Droiden übernommen'), statistics.captured],
      [t('Übernahmen abgewehrt'), statistics.rejected],
      [t('Aktuelles Chassis'), t(levelOf(player).name) + ' · Level ' + levelOf(player).level]
    ])],
    [t('Platine'), () => consolePartsPanel(panel)]
  ];
  const buttons = pages.map(([label, render], index) => dialogButton(label, () => {
    buttons.forEach((button, current) => button.setAttribute('aria-pressed', String(current === index)));
    panel.setAttribute('aria-label', label);
    panel.replaceChildren();
    libraryStep = null;
    render();
  }, links));
  modal.append(links, panel);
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
  const firstSide = Math.random()<.5 ? 0 : 1;
  const fieldColors = Array.from({length:FIELD_COUNT},(_,row)=>sides[(row+firstSide)%2]);
  const board = {
    left:makeSide(boostOnLeft,flip),right:makeSide(!boostOnLeft,!flip),
    fieldColors,fieldTime:-ORIENTATION
  };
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
  return port.fired + (port.component === 'damp' ? CHARGE_LIFE / 2 : CHARGE_LIFE);
}

function portPowered(port, time) {
  return port.fired <= time && time < expiresAt(port);
}

function portRemainingCharge(port,time) {
  if (!portPowered(port,time)) return 0;
  const expiration = expiresAt(port);
  return (expiration-time)/(expiration-port.fired);
}

function coilLatched(port,time) {
  return port.component==='coil' && port.fired!==UNFIRED && port.fired<=time;
}

function portAcceptsPulse(port,time) {
  return Boolean(port?.fields.length) && !portPowered(port,time) && !coilLatched(port,time);
}

function portOutput(side, row, time) {
  const port = side.ports[row];
  if (coilLatched(port,time)) return true;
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
    return left && right ? 'contested' : left ? 'left' : right ? 'right' : null;
  });
}

function rememberFields(game, time) {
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
      return field ?? game.fieldColors[row];
    });
  }
  game.fieldTime = time;
  return fields;
}

function pulse(side, row, time) {
  const port = side.ports[row];
  if (!side.ammo || time < 0 || time >= FIRING_TIME || !portAcceptsPulse(port,time)) return false;
  port.fired = time;
  side.ammo--;
  return true;
}

function fireContact(game, side, row, time) {
  rememberFields(game, time);
  if (!pulse(game[side], row, time)) return false;
  game[side].lastShotRow = row;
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
    const owner = field ?? game.fieldColors[row];
    return score + Number(owner === enemySide) - Number(owner === game.playerSide);
  }, 0);
  const current = margin();
  const enemyLevel = levelOf(game.target).level;
  const skill = enemyLevel / 999;
  const connected = team.ports.filter(port=>port.fields.length).length;
  // A large magazine needs some reusable contacts early enough to discharge twice.
  const earlyReload = charges(enemyLevel)>connected && time<FIRING_TIME-CHARGE_LIFE-.15;
  let bestRow = -1;
  let bestScore = -Infinity;
  let bestMate = null;
  team.ports.forEach((port, row) => {
    if (!portAcceptsPulse(port,time)) return;
    const mate = team.ports[port.mate];
    const needsMate = mate && portAcceptsPulse(mate,time) && team.ammo>=2 && time<FIRING_TIME-.4;

    const previous = port.fired;
    const matePrevious = mate?.fired;
    port.fired = time;
    if (needsMate) mate.fired = time;
    const gain = margin() - current;
    port.fired = previous;
    if (needsMate) mate.fired = matePrevious;

    const reuseBonus = earlyReload && port.component!=='coil' ? 8 : 0;
    const score = gain*(needsMate ? .39 : 1) + (port.component==='coil' ? .35 : 0)
      + reuseBonus + Math.random()*(.65-.5*skill);
    if (score > bestScore) {
      bestScore = score;
      bestRow = row;
      bestMate = needsMate ? port.mate : null;
    }
  });
  if (bestRow>=0) {
    fireContact(game,enemySide,bestRow,time);
    if (bestMate!==null) fireContact(game,enemySide,bestMate,time);
  }
  const timeLeft = FIRING_TIME - time;
  game.nextShot = time+clamp(timeLeft/(team.ammo+1)*.70,.065,earlyReload ? .55 : 3);
}

function animateDuelLetter(letter,entryDelay,won) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!letter.animate || reducedMotion.matches) return;
  const neutral = {translate:'0 0',scale:'1',rotate:'0deg',easing:'ease-in-out'};

  function pulseLetter(delay) {
    if (!letter.isConnected || reducedMotion.matches) return;
    const peak = won
      ? {translate:'0 -.06em',scale:'1.1',rotate:Math.random()<.5 ? '-10deg' : '10deg'}
      : {translate:'0 -.045em',scale:'1',rotate:'0deg'};
    const animation = letter.animate([
      neutral,
      {...peak,offset:.44+Math.random()*.12,easing:'ease-in-out'},
      neutral
    ],{
      duration:1850+Math.random()*850,
      delay
    });
    animation.finished.then(()=>pulseLetter(0),()=>{});
  }

  pulseLetter(entryDelay+Math.random()*250);
}

function duelResultLettering(text,won) {
  const lettering = document.createElement('div');
  lettering.setAttribute('aria-hidden','true');
  lettering.className = 'duel-result-lettering ' + (won ? 'duel-result-win player-side' : 'duel-result-loss enemy-side');
  Array.from(text).forEach((character,index)=>{
    const letter = document.createElement('span');
    letter.textContent = character;
    letter.style.setProperty('--letter-delay',index*52+'ms');
    lettering.append(letter);
  });
  return lettering;
}

function showDuelResult(game, fields) {
  const mine = fields.filter(field => field === game.playerSide).length;
  const theirs = fields.filter(field => field === opposite(game.playerSide)).length;
  const won = mine > theirs;
  const summary = mine + ' : ' + theirs;
  state = 'duel-result';
  keys.clear();
  const result = won ? t('Übernommen') : t('Abgewehrt');
  const overlay = document.createElement('div');
  overlay.className = 'duel-result-overlay';
  overlay.setAttribute('aria-hidden','true');
  const lettering = duelResultLettering(result,won);
  overlay.append(lettering);
  game.canvas.parentElement.append(overlay);
  Array.from(lettering.children).forEach((letter,index)=>animateDuelLetter(letter,780+index*52,won));
  game.status.textContent = t('{result} · {score}. Drücke eine Taste, um fortzufahren.',{result,score:summary});
  game.result = {won,summary,fields:[...fields]};
  game.actionButton.textContent = t('Weiter');
  game.actionButton.focus({preventScroll:true});
}

let duelLoss = null;
let battleEnd = null;

function finishAfterBlast(win,until) {
  if (battleEnd && !battleEnd.win) return;
  battleEnd = {win,until};
  state = 'battle-end-blast';
  hud();
}

function tickBattleEnd(dt) {
  missionTime += dt;
  if (missionTime<battleEnd.until) return;
  const {win} = battleEnd;
  battleEnd = null;
  finish(win);
}

function showFieldGameOver(summary) {
  state = 'end';
  const display = document.createElement('section');
  display.id = 'field-game-over';
  display.className = 'duel-result-overlay field-game-over';
  display.setAttribute('aria-label',t('Spielende'));
  const content = document.createElement('div');
  content.append(duelResultLettering(t('Spielende'),false));
  const score = document.createElement('p');
  score.textContent = t('{score} · Platinenkampf verloren.',{score:summary});
  content.append(score);
  const actions = document.createElement('div');
  actions.className = 'field-game-over-actions';
  const restart = dialogButton(t('Neuer Einsatz'),start,actions);
  restart.className = 'primary';
  dialogButton(t('Schiff wechseln'),()=>selectShip(),actions);
  content.append(actions);
  display.append(content);
  $('.viewport').append(display);
  restart.focus({preventScroll:true});
}

function tickDuelLoss(dt) {
  missionTime += dt;
  if (missionTime < duelLoss.until) return;
  const {summary} = duelLoss;
  duelLoss = null;
  showFieldGameOver(summary);
}

function applyDuelResult(game, won, summary) {
  if (state !== 'duel-result' || game !== duel) return;
  duel = null;
  if (arena) {
    resume();
    viaHost({c:'duel',won,summary});
  } else settleDuel(game.target,won,summary);
}

function settleDuel(target, won, summary) {
  if (!won) statistics.rejected++;
  if (won) {
    if (player.type === 0) player.coreHp = player.hp;
    cancelRepair(player);
    player.type = target.type;
    chargeSession = null;
    player.hostExpiresAt = missionTime + hostLifetime(levelOf(player).level) + player.batteryBonus;
    resetDroidBehavior(player);
    player.minesPlaced = target.minesPlaced;
    player.mineReadyAt = target.mineReadyAt;
    player.wipeReadyAt = target.wipeReadyAt;
    player.hp = Math.max(1,target.hp);
    player.x = target.x;
    player.z = target.z;
    player.heading = player.hull = target.heading;
    player.cooldown = 0;
    if (!arena) resume();
    removeFoe(target, true);
    if (state === 'play') notice(t('{score} · {droid} übernommen.',{score:summary,droid:t(levelOf(player).name)}) +
      (rolls(player) ? ' '+controlText(t('Fahrwerk: W / S fährt, A / D lenkt.')) : '') + (weaponOf(player) ? '' : ' '+t('Unbewaffnet')+'.'));
  } else if (player.type !== 0) {
    droidBlast(player);
    returnToFunke();
    if (!arena) resume();
    hud();
    notice(t('{score} · Übernahme verloren. Du steuerst wieder {core}.',{score:summary,core:t(levels[0].name)}));
  } else if (arena) {
    notice(t('{score} · Platinenkampf verloren.',{score:summary}));
    pilotDown(player);
  } else {
    duelLoss = {until:droidBlast(player),summary};
    player.hp = 0;
    state = 'duel-loss-blast';
    modal.close();
    hud();
  }
}

function duelTime(game, now = performance.now()) {
  return (now - game.firingAt) / 1000;
}

function sideClass(game, side) {
  return side === game.playerSide ? 'player-side' : 'enemy-side';
}

function droidPartFaces(part) {
  const [x,y,z,w,h,d,taper,material,leg,{shift:[shiftX,shiftZ] = [0,0],spin,tray,round} = {}] = part;
  const outline = round ? Array.from({length:12},(_,i)=>[.5*Math.sin(i*Math.PI/6-Math.PI),.5*Math.cos(i*Math.PI/6-Math.PI)]).reverse() : [[-.32,-.5],[.32,-.5],[.5,-.32],[.5,.32],[.32,.5],[-.32,.5],[-.5,.32],[-.5,-.32]];
  const ring = (height, scale, dx, dz) => outline.map(([u,v]) => [x+dx+u*w*scale, height, z+dz+v*d*scale]);
  const bottom = ring(y, 1, 0, 0), top = ring(y+h, taper, shiftX, shiftZ);
  const faces = [
    {points:top, material, leg, spin, tray, light:1},
    {points:[...bottom].reverse(), material, leg, spin, tray, light:.49}
  ];
  bottom.forEach((point,index) => {
    const next = (index+1) % bottom.length;
    faces.push({
      points:[point,bottom[next],top[next],top[index]], material, leg, spin, tray,
      light:round ? .76+.17*Math.sin(index*Math.PI/6) : [.58,.65,.76,.85,.93,.76,.67,.59][index]
    });
  });
  return faces;
}

const renderedTracks = new WeakMap();

function droidWheelFaces([x,y,z,radius,width]) {
  const rim = (side, index) => {
    const angle = index * Math.PI / 5;
    return [x+side*width/2, y+radius*Math.cos(angle), z+radius*Math.sin(angle)];
  };
  return Array.from({length:10}, (_, index) => {
    const left = rim(-1,index), right = rim(1,index);
    const nextLeft = rim(-1,index+1), nextRight = rim(1,index+1);
    const wheel = {y,z,radius};
    const material = index % 2 ? 'metal' : 'dark';
    return [
      {points:[right,nextRight,nextLeft,left], material:'dark', light:.8, wheel, base:true},
      {points:[[x-width/2,y,z],left,nextLeft], material, light:.73, wheel, base:true},
      {points:[[x+width/2,y,z],nextRight,right], material, light:.91, wheel, base:true}
    ];
  }).flat();
}

const trackRadius = .128;
const trackStraight = .62;
const trackLoop = 2*trackStraight+2*Math.PI*trackRadius;
const trackLinks = 17;

function trackPosition(progress) {
  const arc = Math.PI*trackRadius;
  const half = trackStraight/2;
  const height = .025+trackRadius;
  if (progress < trackStraight) return [height+trackRadius, progress-half, 0];
  if (progress < trackStraight+arc) {
    const angle = (progress-trackStraight)/trackRadius;
    return [height+Math.cos(angle)*trackRadius, half+Math.sin(angle)*trackRadius, angle];
  }
  if (progress < 2*trackStraight+arc) {
    return [height-trackRadius, half-(progress-trackStraight-arc), Math.PI];
  }
  const angle = (progress-2*trackStraight-arc)/trackRadius+Math.PI;
  return [height+Math.cos(angle)*trackRadius, -half+Math.sin(angle)*trackRadius, angle];
}

const trackLinkFaces = droidPartFaces([0,-.009,0,.29,.018,.060,.92,'metal']);

function droidTrackFaces(mount, distance) {
  const faces = [];
  for (const side of [-1,1]) {
    const x = mount*side;
    for (let index = 0; index < trackLinks; index++) {
      const progress = ((index*trackLoop/trackLinks+distance) % trackLoop + trackLoop) % trackLoop;
      const [y,z,angle] = trackPosition(progress);
      const c = Math.cos(angle), s = Math.sin(angle);
      for (const face of trackLinkFaces) {
        faces.push({...face, base:true, points:face.points.map(([u,v,w]) => [x+u,y+c*v-s*w,z+s*v+c*w])});
      }
    }
  }
  return faces;
}

const droidModels = new Map(droidParts.map(([level, parts]) => [
  level, parts.flatMap((part,index)=>
    droidPartFaces(part).map(face=>({...face,base:index<(chassisParts.get(level) ?? 0)}))).concat((wheelMounts.get(level) ?? []).flatMap(droidWheelFaces))
]));
const droidPortraits = new Map([...droidModels].map(([level, faces]) => [
  level, trackMounts.has(level) ? faces.concat(droidTrackFaces(trackMounts.get(level),0)) : faces
]));

const droidModelHeights = new Map([...droidPortraits].map(([level, faces]) => [
  level, Math.max(...faces.flatMap(face => face.points.map(([,y]) => y)))
]));

const droidModelRadii = new Map([...droidPortraits].map(([level, faces]) => [
  level, Math.max(...faces.flatMap(face => face.points.map(([x,,z]) => Math.hypot(x,z))))
]));

function droidMaterials(type, friendly = false, attacking = false) {
  return {
    armor:'#4d6373', metal:'#93a9b4', dark:'#2f404d', glow:'#5fd8ff',
    accent:accentColors[type.level], paint:typeof friendly==='string' ? friendly : friendly ? '#71edca' : type.color,
    light:friendly ? '#edfff8' : attacking ? '#fff1aa' : '#d6f2ff'
  };
}

// One hidden WebGL canvas renders every droid portrait with a depth buffer.
let portraitRenderer = null;

function makePortraitRenderer() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl',{alpha:true,antialias:true});
  const program = gl.createProgram();
  for (const [kind,source] of [[gl.VERTEX_SHADER,`
    attribute vec3 position, normal, color;
    attribute vec4 joint;
    attribute float motion;
    uniform vec2 turn, scale, tilt;
    uniform float base, time, walk;
    varying vec3 tint, side;
    vec3 view(vec3 p) {
      vec3 q = vec3(turn.x*p.x+turn.y*p.z, p.y, turn.x*p.z-turn.y*p.x);
      return vec3(q.x, tilt.x*q.y-tilt.y*q.z, tilt.y*q.y+tilt.x*q.z);
    }
    // motion 1: limb around (y,z), 2: rotor around (x,z), 3: wheel around (y,z).
    vec3 animate(vec3 p, float anchor) {
      if (motion > 2.5 || (motion > .5 && motion < 1.5)) {
        float a = motion > 2.5 ? time*walk*2.4/joint.z : -sin(time*7.0+joint.w)*joint.z*walk;
        vec2 o = joint.xy*anchor, d = p.yz-o;
        return vec3(p.x, o+vec2(d.x*cos(a)+d.y*sin(a)*(motion>2.5?-1.0:1.0), d.y*cos(a)-d.x*sin(a)*(motion>2.5?-1.0:1.0)));
      }
      if (motion > 1.5) {
        float a = time*joint.z;
        vec2 o = joint.xy*anchor, d = p.xz-o;
        return vec3(o.x+d.x*cos(a)+d.y*sin(a), p.y, o.y+d.y*cos(a)-d.x*sin(a));
      }
      return p;
    }
    void main() {
      vec3 p = view(animate(position,1.0));
      tint = color;
      side = view(animate(normal,0.0));
      gl_Position = vec4(p.x*scale.x, p.y*scale.y+base, -p.z*.3, 1.0);
    }`],[gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying vec3 tint, side;
    void main() {
      vec3 n = normalize(side);
      if (n.z < 0.0) n = -n;
      float light = .50+.55*max(0.0,dot(n,normalize(vec3(-.45,.75,.55))));
      gl_FragColor = vec4(min(tint*light,1.0),1.0);
    }`]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  const uniforms = Object.fromEntries(['turn','scale','tilt','base','time','walk'].map(name=>[name,gl.getUniformLocation(program,name)]));
  const models = new Map();

  // bare leaves out what the droid has thrown away.
  function modelFor(type, friendly, bare) {
    const name = type.level+(friendly ? 'f' : '')+(bare ? 'b' : '');
    if (models.has(name)) return models.get(name);
    const materials = droidMaterials(type,friendly);
    const data = [];
    const rig = droidLegRigs.get(type.level);
    for (const {points,material,leg,spin,wheel,tray} of droidPortraits.get(type.level)) {
      if (tray && bare) continue;
      const limb = rig?.[leg];
      const joint = wheel ? [wheel.y,wheel.z,wheel.radius,0,3] : spin ? [...spin,0,2] :
        limb ? [limb[0],limb[1],limb[4],limb[5],1] : [0,0,0,0,0];
      const [p,q,r] = points;
      const normal = normalize(vectorCross(q.map((v,i)=>v-p[i]),r.map((v,i)=>v-p[i])));
      const color = hexParts(materials[material]).map(channel=>channel/255);
      for (let i=1;i<points.length-1;i++) {
        for (const point of [points[0],points[i],points[i+1]]) data.push(...point,...normal,...color,...joint);
      }
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    const model = {buffer,count:data.length/14};
    models.set(name,model);
    return model;
  }

  const layout = [['position',3],['normal',3],['color',3],['joint',4],['motion',1]];
  return (type,width,height,angle,time,walk,pitch,friendly,bare) => {
    if (canvas.width<width) canvas.width = width;
    if (canvas.height<height) canvas.height = height;
    const modelHeight = droidModelHeights.get(type.level)*.89;
    const radius = droidModelRadii.get(type.level);
    const scale = Math.min(width/(2*radius+.10),height/(modelHeight+radius*.92+.08));
    const {buffer,count} = modelFor(type,friendly,bare);
    gl.viewport(0,0,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uniforms.turn,Math.cos(angle),Math.sin(angle));
    gl.uniform2f(uniforms.scale,2*scale/width,2*scale/height);
    gl.uniform1f(uniforms.base,-modelHeight*scale/height);
    gl.uniform2f(uniforms.tilt,Math.cos(pitch),Math.sin(pitch));
    canvas.unit = scale;
    gl.uniform1f(uniforms.time,time);
    gl.uniform1f(uniforms.walk,walk);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    let offset = 0;
    for (const [name,size] of layout) {
      const location = gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location,size,gl.FLOAT,false,56,offset);
      offset += size*4;
    }
    gl.drawArrays(gl.TRIANGLES,0,count);
    return canvas;
  };
}

function drawDroidBadge(canvas, type, facing, yaw = 0, {time = 0, walk = 0, shiftX = 0, shiftY = 0, pitch = .473, friendly = false, bare = false} = {}) {
  portraitRenderer ??= makePortraitRenderer();
  const {width,height} = canvas;
  const source = portraitRenderer(type,width,height,facing*(.85-yaw),time,walk,pitch,friendly,bare);
  canvas.unit = source.unit;
  const ctx = canvas.getContext('2d');
  ctx.resetTransform();
  ctx.clearRect(0,0,width,height);
  ctx.drawImage(source,0,source.height-height,width,height,shiftX,shiftY,width,height);
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Both opponents fidget during the duel, kick with every shot and react to the result.
function animateDuelists(game, now) {
  if (reducedMotion.matches) return;
  const time = now/1000;
  for (const side of sides) {
    const team = game[side];
    const own = side===game.playerSide;
    const type = levelOf(own ? player : game.target);
    const facing = side==='left' ? 1 : -1;
    if (team.ammo<team.poseAmmo) team.shotAt = now;
    team.poseAmmo = team.ammo;
    const kick = team.shotAt ? Math.max(0,1-(now-team.shotAt)/260) : 0;
    const lost = game.result && game.result.won!==own;
    const won = game.result && !lost;
    team.portrait.style.filter = lost ? 'grayscale(.85) brightness(.55)' : '';
    const phase = side==='left' ? 0 : 1.7;
    drawDroidBadge(team.portrait,type,facing,lost ? .1 : .30*Math.sin(time*1.5+phase),{
      time:lost ? 0 : time, walk:lost ? 0 : won ? 1 : .35,
      shiftX:facing*11*kick, shiftY:won ? -9*Math.abs(Math.sin(time*6)) : lost ? 5 : type.hover ? 4*Math.sin(time*3+phase) : 0
    });
  }
}

function skipDuelOrientation(game,now = performance.now()) {
  if (duel !== game || duelTime(game,now) >= 0) return;
  game.firingAt = now;
  tickDuel(now);
}

function escapeDuel(game) {
  if (state !== 'duel' || duel !== game || duelTime(game)<0) return;
  if (arena) {
    duel = null;
    resume();
    viaHost({c:'duel',flee:true});
    return;
  }
  Object.assign(game.target,{
    retreatUntil:missionTime+1,attacking:false,lastKnown:null,route:null,searchUntil:missionTime
  });
  duel = null;
  resume();
  notice(t('Flucht gelungen. Du hast eine Sekunde Vorsprung.'));
}

function duelAction(game) {
  if (duel !== game) return;
  if (state==='duel-result') {
    applyDuelResult(game,game.result.won,game.result.summary);
  } else if (duelTime(game)<0) {
    skipDuelOrientation(game);
  } else {
    escapeDuel(game);
  }
}

function updateDuelSideChoice(game) {
  for (const side of sides) {
    game[side].choice.setAttribute('aria-pressed',String(side===game.playerSide));
  }
}

function chooseSide(game, playerSide, now = performance.now()) {
  if (duel !== game || duelTime(game,now)>=0) return;
  assignDuelSide(game,playerSide);
}

function assignDuelSide(game,playerSide) {
  game.playerSide = playerSide;
  modal.style.setProperty('--duel-player',game.sideColors[playerSide]);
  modal.style.setProperty('--duel-enemy',game.sideColors[opposite(playerSide)]);
  game.selectedRow = game[playerSide].ports.findIndex(port => port.fields.length);
  for (const side of sides) {
    const team = game[side];
    const own = side === playerSide;
    const type = levelOf(own ? player : game.target);
    team.ammo = team.poseAmmo = charges(type.level);
    team.header.className = 'duelist ' + sideClass(game, side);
    team.title.textContent = t(type.name);
    team.level.textContent = 'Level ' + String(type.level).padStart(3,'0');
    drawDroidBadge(team.portrait, type, side === 'left' ? 1 : -1);
    team.meter.classList.toggle('enemy-meter', !own);
    team.buttons.forEach((button, row) => {
      button.className = 'port ' + sideClass(game, side);
      button.classList.toggle('disconnected', !team.ports[row].fields.length);
    });
  }
  updateDuelSideChoice(game);
}

function duelPlayerColor(enemyColor) {
  const enemy = Number.parseInt(enemyColor.slice(1),16);
  const contrast = Math.hypot((enemy>>16)-113,((enemy>>8)&255)-237,(enemy&255)-202);
  return contrast<100 ? '#f0a5ff' : '#71edca';
}

function openDuel(target = nearestFoe(2.15,true)) {
  if (!target) {
    notice(t('Geh in Sichtweite näher an einen Feinddroiden heran.'));
    return;
  }
  show('duel', t('Platinenkampf'));
  const started = performance.now();
  const enemyColor = levelOf(target).color;
  const playerColor = duelPlayerColor(enemyColor);
  const game = {
    ...makeBoard(),target,sideColors:{left:playerColor,right:enemyColor},started,firingAt:started+ORIENTATION*1000,
    nextShot:1.2,playerSide:'left',renderedPhase:null
  };
  modal.style.setProperty('--duel-board-accent',enemyColor);
  duel = game;
  const head = document.createElement('div');
  head.className = 'duel-head';
  game.head = head;
  const choices = document.createElement('div');
  choices.className = 'side-choices';
  choices.setAttribute('role', 'group');
  choices.setAttribute('aria-label', t('Platinenseite wählen'));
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
      game.tesla = document.createElement('canvas');
      game.tesla.className = 'duel-tesla';
      game.tesla.width = 300;
      game.tesla.height = 88;
      game.tesla.setAttribute('role','img');
      head.append(game.tesla);
      board.append(document.createElement('div'));
    }
    team.header = document.createElement('div');
    team.portrait = document.createElement('canvas');
    team.portrait.className = 'droid-badge';
    team.portrait.width = 180;
    team.portrait.height = 144;
    team.portrait.setAttribute('aria-hidden','true');
    const identity = document.createElement('div');
    identity.className = 'duel-identity';
    team.title = document.createElement('strong');
    team.level = document.createElement('small');
    identity.append(team.title,team.level);
    team.header.append(team.portrait,identity);
    head.append(team.header);
    const label = isLeft ? t('Links') : t('Rechts');
    const choiceLabel = label + (team.boosted ? ' · ' + t('Dreifachabzweig + Spule') : '');
    team.choice = dialogButton('',()=>chooseSide(game,side),choices);
    team.choice.setAttribute('aria-label',choiceLabel);
    team.choice.style.setProperty('--shot-color',game.sideColors[side]);
    team.choiceText = document.createElement('span');
    team.choiceText.textContent = choiceLabel;
    team.ammoElement = document.createElement('span');
    team.ammoElement.className = 'ammo';
    team.ammoElement.hidden = true;
    team.ammoElement.setAttribute('role','img');
    team.choice.append(team.choiceText,team.ammoElement);
    team.meter = document.createElement('div');
    team.meter.className = 'duel-meter meter-' + side;
    if (isLeft) {
      team.meter.setAttribute('role', 'progressbar');
      team.meter.setAttribute('aria-label', t('Zeitskala'));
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
    ports.className = 'ports ports-' + side;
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
      const fields = port.fields.map(field => field + 1).join(', ');
      control.title = label + ' · ' + t('Kontakt {number}',{number:row+1}) + ' · ' + t(component.name) +
        (port.fields.length ? ' · ' + t(port.fields.length===1 ? 'Feld {fields}' : 'Felder {fields}',{fields}) : ' · ' + t('Nicht angeschlossen')) +
        (port.component === 'invert' ? ' · ' + t('Speist die Gegenseite') : '');
      control.setAttribute('aria-label', control.title);
      ports.append(control);
      return control;
    });
    board.append(ports);
  }
  assignDuelSide(game,'left');
  game.status = document.createElement('p');
  game.status.className = 'duel-status';
  game.status.setAttribute('role', 'status');
  modal.append(head,choices,board,game.status);
  game.actionButton = dialogButton(t('Beginnen'),()=>duelAction(game));
  game.actionButton.className = 'primary duel-action';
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

function drawTrace(ctx,tint,powered,points,flowOffset = null) {
  ctx.strokeStyle = tint;
  ctx.lineWidth = powered ? 2 : 1;
  ctx.beginPath();
  points.forEach(([x,y],index) => index ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.stroke();
  if (!powered || flowOffset === null) return;

  ctx.save();
  ctx.setLineDash([9,17]);
  ctx.lineDashOffset = flowOffset;
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#eafff5c2';
  ctx.shadowColor = tint;
  ctx.shadowBlur = 5;
  ctx.stroke();
  ctx.restore();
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

function teslaStrength(fields) {
  const left = fields.filter(field=>field==='left').length;
  const right = fields.filter(field=>field==='right').length;
  const difference = left-right;
  return {left,right,meeting:150+96*difference/(Math.abs(difference)+3.5)};
}

function drawDuelTesla(game,fields,time,motion) {
  const {left,right,meeting:balance} = teslaStrength(fields);
  const settleAt = Math.max(FIRING_TIME,...sides.flatMap(side=>game[side].ports.map(expiresAt)));
  const overload = clamp((time-(FIRING_TIME-1.6))/(settleAt-FIRING_TIME+1.6),0,1);
  const loser = left===right ? (game.playerSide==='left' ? 29 : 271) : left>right ? 271 : 29;
  const meeting = balance+(loser-balance)*overload;
  const mark = left+':'+right;
  if (game.tesla.dataset.score!==mark) {
    game.tesla.dataset.score = mark;
    game.tesla.setAttribute('aria-label',t('Kontrollfelder · Links {left}, rechts {right}',{left,right}));
  }
  const beat = motion ? Math.floor(time*15) : 0;
  if (game.teslaBeat===beat && game.teslaScore===mark && game.teslaOverload===overload) return;
  game.teslaOverload = overload;
  game.teslaBeat = beat;
  game.teslaScore = mark;
  const ctx = game.tesla.getContext('2d');
  ctx.clearRect(0,0,300,88);
  const crest = 24;
  const meetingY = crest+Math.sin(beat*.92)*5;
  for (const [side,x,strength] of [['left',29,left],['right',271,right]]) {
    const color = game.sideColors[side];
    ctx.fillStyle = '#283b4b';
    ctx.fillRect(x-7,crest,14,41);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    for (let ring=0;ring<5;ring++) {
      ctx.beginPath();
      ctx.ellipse(x,35+ring*6,10,2.4,0,0,Math.PI*2);
      ctx.stroke();
    }
    ctx.fillStyle = '#688297';
    ctx.fillRect(x-17,64,34,6);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x,crest,15,7,0,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle = '#ecfaff';
    ctx.fillRect(x-7,crest-3,14,1.5);
    if (x===loser && overload>.84) {
      ctx.save();
      ctx.strokeStyle = '#fff2bd';
      ctx.globalAlpha = (overload-.84)/.16 * (.55+.45*Math.sin(beat*2.2)**2);
      ctx.shadowColor = '#fff2a1';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x,crest,18,8,0,0,Math.PI*2);
      ctx.stroke();
      ctx.restore();
    }

    const direction = side==='left' ? 1 : -1;
    const source = x+direction*14;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillText(String(strength),x,85);
    if (overload>=1 && x===loser) continue;
    ctx.save();
    const power = strength/12;
    ctx.globalAlpha = (.26+.70*power) * (x===loser ? 1-overload : 1);
    ctx.shadowColor = color;
    ctx.shadowBlur = 3+power*7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(source,crest);
    for (let segment=1;segment<10;segment++) {
      const along = segment/10;
      const wobble = Math.sin(beat*2.7+segment*15.3+direction*6)*Math.sin(Math.PI*along)*(4+power*8);
      ctx.lineTo(source+(meeting-source)*along,crest+(meetingY-crest)*along+wobble);
    }
    ctx.lineTo(meeting,meetingY);
    ctx.lineWidth = .8+power*3.1;
    ctx.stroke();
    ctx.shadowBlur = 1;
    ctx.strokeStyle = '#ffffffce';
    ctx.lineWidth = .33+power*.8;
    ctx.stroke();
    ctx.restore();

  }
  ctx.save();
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  for (let spark=0;spark<9;spark++) {
    const angle = spark*2.399963+beat*.24;
    const length = 6+Math.abs(Math.sin(spark*11.7+beat*.81))*(12+overload*12);
    const radius = 3+spark%3;
    ctx.strokeStyle = spark%3===0 ? '#f6ffff' : spark%2===0 ? game.sideColors.left : game.sideColors.right;
    ctx.globalAlpha = .38+length/30;
    ctx.beginPath();
    ctx.moveTo(meeting+Math.cos(angle)*radius,meetingY+Math.sin(angle)*radius);
    ctx.lineTo(meeting+Math.cos(angle)*length,meetingY+Math.sin(angle)*length);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f6ffff';
  ctx.beginPath();
  ctx.moveTo(meeting-4,meetingY);
  ctx.lineTo(meeting,meetingY-5);
  ctx.lineTo(meeting+4,meetingY);
  ctx.lineTo(meeting,meetingY+5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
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
  const palette = game.sideColors;
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  drawDuelTesla(game,fields,time,motion);
  for (const side of sides) {
    const team = game[side];
    const sign = side === 'left' ? -1 : 1;
    const color = palette[side];
    const contacts = team.contacts.getBoundingClientRect();
    const startX = (side === 'left' ? contacts.right : contacts.left) - canvasLeft;
    const endX = middle + sign * lamp * .65;
    const componentX = startX + (endX - startX) * .4;
    const trace = (tint,powered,points) => {
      const flowOffset = motion ? Math.abs(points[0][0]-startX)-time*92 : null;
      drawTrace(ctx,tint,powered,points,flowOffset);
    };
    const rows = team.ports.map((port, row) => ({port, row, active:portOutput(team, row, time)}));
    rows.sort((a, b) => Number(a.active) - Number(b.active));
    rows.forEach(({port, row, active}) => {
      if (!port.fields.length) {
        const length = clamp(Math.abs(endX - startX) * .17, 7, 30);
        drawDeadEnd(ctx, startX, y(row), -sign, length, '#667e82');
        return;
      }
      const restColor = color + '64';
      const powered = portPowered(port, time);
      const incomingColor = powered ? color : restColor;
      const isConverter = port.component === 'invert';
      const outputColor = isConverter ? palette[opposite(side)] : color;

      if (port.mate !== null) {
        if (row > port.mate) return;
        const centerY = (y(row) + y(port.mate)) / 2;
        for (const input of [row, port.mate]) {
          const lit = portPowered(team.ports[input], time);
          trace(lit ? color : restColor, lit, [
            [startX, y(input)], [componentX + sign * 22, y(input)], [componentX, centerY]
          ]);
        }
        trace(active ? color : restColor, active, [
          [componentX, centerY], [endX + sign * 22, y(port.fields[0])], [endX, y(port.fields[0])]
        ]);
        drawJunction(ctx, componentX, centerY, sign, 2, active ? color : '#a9b5b5');
        return;
      }

      trace(incomingColor, powered, [[startX, y(row)], [componentX, y(row)]]);
      const wireColor = active ? outputColor : restColor;
      const markerColor = active ? color : '#a9b5b5';
      const [first, second, third] = port.fields;
      if (third !== undefined) {
        const secondNodeX = componentX + (endX - componentX) * .49;
        const secondNodeY = (y(second) + y(third)) / 2;
        const bend = Math.min(20, Math.abs(endX - secondNodeX) * .4);
        trace(wireColor, active, [[componentX, y(row)], [endX, y(first)]]);
        trace(wireColor, active, [
          [componentX, y(row)], [secondNodeX + sign * bend, secondNodeY], [secondNodeX, secondNodeY]
        ]);
        for (const field of [second, third]) {
          trace(wireColor, active, [
            [secondNodeX, secondNodeY], [endX + sign * bend, y(field)], [endX, y(field)]
          ]);
        }
        drawJunction(ctx, secondNodeX, secondNodeY, -sign, 2, markerColor);
      } else {
        for (const field of port.fields) {
          const bend = field === row ? 0 : 24;
          trace(wireColor, active, [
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

function renderDuelAmmo(team) {
  if (team.shownAmmo===team.ammo) return;
  team.shownAmmo = team.ammo;
  team.ammoElement.setAttribute('aria-label',
    t(team.ammo===1 ? '{count} Schuss' : '{count} Schüsse',{count:team.ammo}));
  team.ammoElement.replaceChildren(...Array.from({length:team.ammo},()=>{
    const cartridge = document.createElement('span');
    cartridge.className = 'ammo-cartridge';
    cartridge.setAttribute('aria-hidden','true');
    return cartridge;
  }));
}

function tickDuel(now) {
  const game = duel;
  if (!game) return;
  const time = duelTime(game, now);
  const preparing = time < 0;
  const firing = !preparing && time < FIRING_TIME;
  rememberFields(game, time);
  if (firing) planEnemy(game, time);

  const phase = preparing ? t('Orientierung') : firing ? t('Duell') : t('Entladen');
  if (game.renderedPhase !== phase) {
    game.renderedPhase = phase;
    const instruction = preparing ? controlText(t('A / D oder ← / → zur Seitenwahl. Feuer überspringt den Starttimer.')) : firing ?
      controlText(t('W / S oder ↑ / ↓ Kontakt wählen · Leertaste feuern. Zweifarbige Felder sind umkämpft.')) :
      t('Es wird gewertet, sobald alle gewöhnlichen Ladungen erloschen sind. Spulen bleiben an.');
    game.status.textContent = phase + ' · ' + instruction;
    for (const side of sides) {
      const team = game[side];
      team.choice.disabled = !preparing;
      team.choiceText.hidden = !preparing;
      team.ammoElement.hidden = preparing;
    }
    game.actionButton.textContent = preparing ? t('Beginnen') : t('Flucht');
  }

  const fraction = preparing ? (time + ORIENTATION) / ORIENTATION : (FIRING_TIME - time) / FIRING_TIME;
  const lit = clamp(Math.ceil(TIMER_LIGHTS * fraction), 0, TIMER_LIGHTS);
  game.left.meter.setAttribute('aria-valuenow', String(lit));
  let chargeRemaining = false;
  for (const side of sides) {
    const team = game[side];
    team.lights.forEach((light, index) => light.classList.toggle('lit', index < lit));
    renderDuelAmmo(team);
    team.buttons.forEach((button, row) => {
      const port = team.ports[row];
      const remaining = portRemainingCharge(port,time);
      const active = remaining>0;
      const isPlayer = side===game.playerSide;
      if (active) chargeRemaining = true;
      button.style.setProperty('--charge',remaining);
      button.classList.toggle('live',active);
      button.classList.toggle('current-contact',firing &&
        (isPlayer ? row===game.selectedRow : active && row===team.lastShotRow));
      button.disabled = !firing || !isPlayer || !team.ammo || !portAcceptsPulse(port,time);
    });
  }
  const fields = rememberFields(game, time);
  drawCircuit(game, fields, time);
  animateDuelists(game, now);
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

function droidHoverHeight(body) {
  const hover = levelOf(body).hover;
  return hover ? hover + .055*Math.sin(missionTime*3.1 + body.x*.4 + body.z*.3) : 0;
}

function droidUnderPointer(origin, direction, robots, obstacles) {
  let picked = null, nearest = Infinity;
  for (const body of robots) {
    const level = levelOf(body).level;
    const radius = .50 + level * .00010;
    const lift = droidHoverHeight(body);
    const min = [body.x-radius, .025 + lift, body.z-radius];
    const max = [body.x+radius, droidModelHeights.get(level) + lift, body.z+radius];
    const distance = rayBoxDistance(origin, direction, min, max);
    if (distance < nearest) {
      nearest = distance;
      picked = body;
    }
  }
  if (!picked) return null;
  for (const {x,z,w,d,kind,open} of obstacles) {
    const height = kind === 'reactor' ? 1.66 : kind === 'table' ? .63 : kind === 'terminal' ? 1.20 : kind === 'cabinet' ? 1.25 : kind ? .97 : open === false ? 1.17 : 1.38;
    if (rayBoxDistance(origin, direction, [x-w/2,0,z-d/2], [x+w/2,height,z+d/2]) < nearest) return null;
  }
  return picked;
}

function vectorCross(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }
function dot(a,b) { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
function normalize(vector) {
  const length = Math.hypot(...vector);
  return vector.map(value => value / length);
}

function cameraBasis() {
  const target = [player.x,.32,player.z];
  const horizontal = Math.cos(camera.pitch) * camera.zoom;
  const eye = [target[0]+Math.sin(camera.yaw)*horizontal,
    target[1]+Math.sin(camera.pitch)*camera.zoom,target[2]+Math.cos(camera.yaw)*horizontal];
  const back = normalize(eye.map((value, index) => value - target[index]));
  const right = normalize(vectorCross([0,1,0],back));
  const up = vectorCross(back,right);
  return {eye,right,up,back,focal:1/Math.tan(Math.PI/7)};
}

function pointerRay(view,point,width,height) {
  const horizontal = (2*point.x/width-1)*width/height/view.focal;
  const vertical = (1-2*point.y/height)/view.focal;
  return normalize(view.back.map((value,axis)=>-value+view.right[axis]*horizontal+view.up[axis]*vertical));
}

// The direction from the droid to whatever lies under the mouse pointer.
function pointerAim() {
  if (!aimWithPointer || !hoverPoint || !world.clientWidth || !world.clientHeight) return null;
  const view = cameraBasis();
  const ray = pointerRay(view,hoverPoint,world.clientWidth,world.clientHeight);
  const bodies = [...foes(),...(arena?.versus ? mates().map(mate=>mate.body) : [])];
  const target = droidUnderPointer(view.eye,ray,bodies.filter(foe=>canSeeDroid(player,foe)),sightObstacles());
  if (ray[1]>=0 && !target) return null;
  const depth = ray[1]<0 ? (.42-view.eye[1])/ray[1] : 0;
  const point = target ?? {x:view.eye[0]+ray[0]*depth,z:view.eye[2]+ray[2]*depth};
  return distance(player,point)>.10 ? aimAt(player,point) : null;
}

function makeRenderer() {
  const gl = world.getContext('webgl', {alpha:false, antialias:true});
  if (!gl) throw new Error(t('WebGL ist in diesem Browser nicht verfügbar.'));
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
  const neon = makeNeon();
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(.027,.047,.063,1);
  const classic = locate(program,['viewProjection','opacity']);
  let active = classic;

  const dynamicBuffer = gl.createBuffer();
  const cachedColors = new Map();
  let neonOn = false;

  function locate(linked, names) {
    const at = {program:linked,position:gl.getAttribLocation(linked,'position'),color:gl.getAttribLocation(linked,'color'),edges:gl.getAttribLocation(linked,'edges')};
    for (const name of names) at[name] = gl.getUniformLocation(linked,name);
    return at;
  }

  // Everything the neon look needs besides the geometry. Without shader derivatives there is only the classic look.
  function makeNeon() {
    if (!gl.getExtension('OES_standard_derivatives')) return null;
    const build = (vertex,fragment) => {
      const linked = gl.createProgram();
      gl.attachShader(linked,compile(gl.VERTEX_SHADER,vertex));
      gl.attachShader(linked,compile(gl.FRAGMENT_SHADER,fragment));
      gl.linkProgram(linked);
      if (!gl.getProgramParameter(linked,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(linked));
      return linked;
    };
    try {
      const main = locate(build(neonVertex,neonFragment),['viewProjection','opacity','mirrored','pass','eye','screen','mapSize','time','standOut','lightMap','mirror','lampSpot','lampColor']);
      const glow = build(glowVertex,glowFragment);
      const corners = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,corners);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const empty = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,empty);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      return {main,glow,corners,empty,corner:gl.getAttribLocation(glow,'corner'),
        source:gl.getUniformLocation(glow,'source'),stride:gl.getUniformLocation(glow,'stride'),strength:gl.getUniformLocation(glow,'strength'),targets:null};
    } catch (error) {
      console.warn(error);
      return null;
    }
  }

  function smoothTexture() {
    for (const [name,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D,name,value);
    }
  }

  function makeTarget(width, height, withDepth) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    smoothTexture();
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    let depth = null;
    if (withDepth) {
      depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return {width,height,texture,frame,depth};
  }

  function neonTargets(w, h) {
    if (neon.targets?.w===w && neon.targets.h===h) return neon.targets;
    for (const {texture,frame,depth} of neon.targets?.list ?? []) {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(frame);
      if (depth) gl.deleteRenderbuffer(depth);
    }
    const part = share => [Math.max(1,Math.round(w*share)),Math.max(1,Math.round(h*share))];
    const [mirror,glow,blur] = [makeTarget(...part(.5),true),makeTarget(...part(.25),true),makeTarget(...part(.25),false)];
    neon.targets = {w,h,mirror,glow,blur,list:[mirror,glow,blur]};
    return neon.targets;
  }

  // Draws the scene three times: as mirror image, as picture and only what shines.
  function drawNeon(view, scene, count, pilots, w, h) {
    const {main} = neon, {mirror,glow,blur} = neonTargets(w,h);
    gl.useProgram(main.program);
    active = main;
    gl.uniformMatrix4fv(main.viewProjection,false,view.matrix);
    gl.uniform1f(main.opacity,1);
    gl.uniform1f(main.time,missionTime%600);
    gl.uniform2f(main.mapSize,...scene.light.size);
    gl.uniform1i(main.lightMap,0);
    gl.uniform1i(main.mirror,1);
    const spots = new Float32Array(DYNAMIC_LIGHTS*4), colors = new Float32Array(DYNAMIC_LIGHTS*3);
    movingLights(pilots).forEach(({x,y,z,reach,tint,power},index)=>{
      spots.set([x,y,z,reach],index*4);
      colors.set(rgb(tint).map(channel=>channel*power),index*3);
    });
    gl.uniform4fv(main.lampSpot,spots);
    gl.uniform3fv(main.lampColor,colors);
    const texture = (unit,name) => {
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(gl.TEXTURE_2D,name);
    };
    texture(0,scene.light.texture);
    const draw = (target,pass,flip,reflection) => {
      texture(1,reflection);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target?.frame ?? null);
      gl.viewport(0,0,target?.width ?? w,target?.height ?? h);
      gl.clearColor(...(pass===2 ? [0,0,0] : [.012,.012,.028]),1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(main.pass,pass);
      gl.uniform1f(main.mirrored,flip);
      gl.uniform3f(main.eye,view.eye[0],view.eye[1]*flip,view.eye[2]);
      gl.uniform2f(main.screen,target?.width ?? w,target?.height ?? h);
      gl.uniform1f(main.standOut,1);
      drawBuffer(scene.buffer,scene.count);
      // Droids must stay easy to spot in dark corners.
      gl.uniform1f(main.standOut,1.65);
      drawBuffer(dynamicBuffer,count);
    };
    draw(mirror,1,-1,neon.empty);
    draw(glow,2,1,neon.empty);
    gl.useProgram(neon.glow);
    gl.disable(gl.DEPTH_TEST);
    gl.uniform1i(neon.source,1);
    const smear = (from,to,x,y,strength) => {
      texture(1,from.texture);
      gl.bindFramebuffer(gl.FRAMEBUFFER,to?.frame ?? null);
      gl.viewport(0,0,to?.width ?? w,to?.height ?? h);
      gl.uniform2f(neon.stride,x/from.width,y/from.height);
      gl.uniform1f(neon.strength,strength);
      gl.bindBuffer(gl.ARRAY_BUFFER,neon.corners);
      gl.vertexAttribPointer(neon.corner,2,gl.FLOAT,false,0,0);
      gl.enableVertexAttribArray(neon.corner);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
    for (const reach of [1,2.2,4]) {
      smear(glow,blur,reach,0,1.06);
      smear(blur,glow,0,reach,1.06);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(main.program);
    draw(null,0,1,mirror.texture);
    gl.useProgram(neon.glow);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE);
    smear(glow,null,0,0,.95);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(main.program);
    gl.uniform1i(main.pass,3);
  }

  // Dark, used equipment. Every piece keeps the footprint of its plain counterpart.
  function neonFurniture(mesh, deck, {x,z,w,d,kind}) {
    const steel = '#3a424d', black = '#171a20', pale = '#6a747f', rust = '#70402c', red = '#ff2a3a', amber = '#ffb347';
    const seed = lightNumber(x,z), core = kind==='terminal' && deckIndex===coreFloor(ship);
    const part = (u,y,v,width,height,depth,tint) => box(mesh,x+u,y,z+v,width,height,depth,tint);
    // A body with sloping shoulders instead of a plain block.
    const body = (u,y,v,width,height,depth,slope,tint) => {
      const hw = width/2, hd = depth/2, top = y+height, low = top-slope;
      box(mesh,x+u,y,z+v,width,height-slope,depth,tint);
      const at = (a,b,level,cut) => [x+u+a*(hw-cut),level,z+v+b*(hd-cut)];
      const ring = [[-1,-1],[1,-1],[1,1],[-1,1]];
      quad(mesh,...ring.map(([a,b])=>at(a,b,top,slope*.8)),tint,1);
      ring.forEach(([a,b],side)=>{
        const [e,f] = ring[(side+1)%4];
        quad(mesh,at(a,b,low,0),at(e,f,low,0),at(e,f,top,slope*.8),at(a,b,top,slope*.8),tint,[.80,.90,.72,.94][side]);
      });
    };
    // A cable runs across the floor to the nearest wall.
    const nearest = deck.walls.map(wall=>{
      const wx = clamp(x,wall.x-wall.w/2,wall.x+wall.w/2), wz = clamp(z,wall.z-wall.d/2,wall.z+wall.d/2);
      return {wx,wz,far:Math.hypot(wx-x,wz-z)};
    }).sort((a,b)=>a.far-b.far)[0];
    if (kind!=='table' && kind!=='cargo' && nearest?.far<3.4) {
      const {wx,wz} = nearest, bend = (seed-.5)*.5;
      for (const shift of [-.07,.05]) {
        const mx = x+bend+shift, mz = z+bend-shift;
        box(mesh,(mx+wx)/2,.004,mz,Math.abs(mx-wx)+.05,.035,.05,shift<0 ? '#1d2027' : '#4a2a26');
        box(mesh,wx,.004,(mz+wz)/2,.05,.035,Math.abs(mz-wz)+.05,shift<0 ? '#1d2027' : '#4a2a26');
      }
    }
    if (kind!=='table') {
      part(0,.0,0,w+.16,.05,d+.16,black);
      for (const u of [-1,1]) for (const v of [-1,1]) part(u*(w/2+.02),.05,v*(d/2+.02),.10,.03,.10,pale);
    }
    if (kind==='cargo') {
      const tone = ['#5a3630','#39444f','#4d4a38'][Math.floor(seed*3)];
      body(0,.06,0,w,.80,d,.07,tone);
      for (const u of [-.46,-.23,0,.23,.46]) for (const v of [-1,1]) part(w*u,.10,v*d/2,.07,.66,.05,steel);
      for (const u of [-1,1]) for (const v of [-1,1]) part(u*(w/2-.03),.06,v*(d/2-.03),.12,.84,.12,black);
      part(-w*.12,.861,0,.10,.012,d*.94,black);
      part(w*.30,.861,-.12,.34,.010,.34,'#a8761c');
      part(w*.30,.871,-.12,.18,.008,.18,black);
      part(w*.38,.60,d/2+.03,.14,.07,.03,red);
      if (seed>.35) {
        body(-w*.24,.87,d*.10,.62,.34,.50,.05,seed>.7 ? '#39444f' : '#5a3630');
        part(-w*.24,1.02,d*.10+.26,.30,.03,.02,amber);
      }
    } else if (kind==='machinery') {
      body(-w*.12,.05,0,w*.72,.72,d*.86,.12,steel);
      for (let i=0;i<6;i++) part(-w*.38+i*.17,.76,0,.05,.13,d*.62,black);
      body(w*.36,.05,0,w*.24,.56,d*.70,.06,rust);
      prism(mesh,x+w*.36,.60,z-d*.16,.13,.34,pale,8);
      prism(mesh,x+w*.36,.60,z+d*.18,.09,.22,pale,8);
      part(w*.12,.86,-d*.16,w*.50,.09,.11,pale);
      for (const v of [-1,1]) {
        for (let i=0;i<4;i++) part(-w*.34+i*.20,.24,v*d*.43,.11,.30,.03,i%2 ? black : amber);
        part(w*.14,.42,v*d*.44,.16,.16,.03,'#20242b');
        part(w*.14,.47,v*d*.455,.06,.06,.02,red);
      }
    } else if (kind==='console') {
      body(0,.05,0,w,.52,d*.80,.05,steel);
      const slab = (from,to,width,tint,lift) => quad(mesh,[x-width/2,.60+lift,z+from],[x+width/2,.60+lift,z+from],[x+width/2,.98+lift,z+to],[x-width/2,.98+lift,z+to],tint,1);
      part(0,.55,-d*.28,w*.96,.45,d*.22,black);
      slab(d*.10,-d*.17,w*.92,'#20252d',0);
      for (const [i,tint] of ['#19d3ff',red,'#19d3ff'].entries()) {
        const middle = (i-1)*w*.30;
        for (let line=0;line<4;line++) {
          const length = .10+.28*lightNumber(seed,i,line), v = d*.055-line*.055, y = .60+(d*.10-v)/(d*.27)*.38+.012;
          part(middle-.19+length/2,y,v,length,.010,.022,tint);
        }
      }
      for (let i=0;i<9;i++) part(-w*.38+i*w*.095,.57,d*.24,.09,.035,.13,i===4 ? amber : '#535d69');
      for (const u of [-1,1]) part(u*w*.47,.05,0,.08,.98,d*.50,black);
    } else if (kind==='terminal') {
      body(0,.05,0,w*.92,.70,d*.80,.08,steel);
      part(0,.74,0,w*.60,.16,d*.46,black);
      part(-w*.14,.90,0,w*.34,.36,d*.92,black);
      quad(mesh,[x+w*.05,.95,z-d*.40],[x+w*.05,.95,z+d*.40],[x+w*.02,1.21,z+d*.40],[x+w*.02,1.21,z-d*.40],'#ffd18b',1);
      part(-w*.14,1.262,0,w*.20,.012,d*.74,'#ffd18b');
      for (const v of [-1,1]) {
        part(0,.16,v*d*.41,w*.56,.42,.05,black);
        part(0,.48,v*d*.445,w*.36,.035,.02,'#7adac3');
      }
      if (core) {
        // The main computer towers above every other console and carries five sockets.
        for (const side of [-1,1]) {
          body(0,0,side*(d/2+.20),w+.14,2.02,.32,.10,'#2b3040');
          for (let i=0;i<5;i++) part(0,.42+i*.28,side*(d/2+.37),w*.52,.06,.03,i%2 ? '#b9a4ff' : red);
          part(0,2.02,side*(d/2+.20),w*.55,.04,.10,'#b9a4ff');
        }
        part(0,1.72,0,w*.5,.30,d+.1,'#2b3040');
        partKinds.forEach((piece,index)=>part(0,2.02,(index-2)*d*.19,.30,.05,.16,circuitParts[piece].color));
      }
    } else if (kind==='cabinet') {
      body(0,.05,0,w,1.20,d,.06,steel);
      for (const u of [-.22,0,.22]) part(w*u,1.251,0,.07,.014,d*.62,black);
      for (const v of [-1,1]) {
        for (const u of [-1,1]) part(u*w*.235,.16,v*d/2,w*.43,.98,.03,'#272d36');
        for (let i=0;i<4;i++) part(-w*.235,.28+i*.07,v*(d/2+.016),w*.30,.025,.02,black);
        part(w*.05,.55,v*(d/2+.03),.045,.26,.05,pale);
        part(w*.27,.92,v*(d/2+.02),.17,.10,.02,black);
        part(w*.24,.945,v*(d/2+.032),.05,.05,.012,'#78cfe4');
        part(w*.31,.945,v*(d/2+.032),.05,.05,.012,seed>.5 ? red : amber);
        part(-w*.235,.96,v*(d/2+.018),w*.26,.06,.02,'#a8761c');
      }
    } else if (kind==='reactor') {
      prism(mesh,x,0,z,1.12,.22,black);
      prism(mesh,x,.22,z,.98,.16,steel);
      prism(mesh,x,.38,z,.46,1.10,'#7fe9ff',10);
      for (const [level,size] of [[.38,.66],[.78,.56],[1.16,.56],[1.46,.66]]) prism(mesh,x,level,z,size,.10,black,10);
      prism(mesh,x,1.56,z,.60,.20,steel,8,0,.40);
      for (let i=0;i<4;i++) {
        const angle = Math.PI/4+i*Math.PI/2, px = x+Math.sin(angle)*.86, pz = z+Math.cos(angle)*.86;
        box(mesh,px,.10,pz,.24,1.42,.30,steel,angle);
        box(mesh,x+Math.sin(angle)*.62,1.40,z+Math.cos(angle)*.62,.14,.14,.52,pale,angle);
        box(mesh,x+Math.sin(angle)*1.02,.70,z+Math.cos(angle)*1.02,.10,.34,.03,red,angle);
      }
    } else {
      body(0,.44,0,w,.12,d,.03,steel);
      for (const u of [-1,1]) for (const v of [-1,1]) part(u*w*.42,0,v*d*.38,.09,.45,.09,black);
      part(0,.12,0,w*.84,.05,.07,black);
      part(-w*.26,.561,.04,.46,.014,.32,black);
      part(-w*.26,.576,.04,.38,.008,.24,'#19d3ff');
      part(w*.14,.56,-d*.16,.12,.17,.12,rust);
      part(w*.28,.56,d*.14,.26,.10,.20,'#4d4a38');
      part(w*.30,.66,d*.14,.05,.03,.05,red);
      for (const [u,v] of [[-.30,-.66],[.30,-.66],[0,.66]]) {
        prism(mesh,x+w*u,0,z+d*v,.09,.30,black,6);
        prism(mesh,x+w*u,.30,z+d*v,.21,.07,rust,8);
      }
    }
  }

  // Strips, signs, pipes, cables and vents along the walls. None of it blocks the way.
  function neonDecoration(mesh, deck, {strips,vents}) {
    const place = (side,along,out,y,length,height,depth,tint) => {
      const x = side.x+(side.wide ? along : side.facing*out), z = side.z+(side.wide ? side.facing*out : along);
      box(mesh,x,y,z,side.wide ? length : depth,height,side.wide ? depth : length,tint);
    };
    for (const [index,side] of strips.entries()) {
      const {tint} = side;
      if (side.sign) {
        // Invented glyphs, no real letters.
        place(side,0,-.02,.52,2.3,.62,.06,'#14161f');
        place(side,0,.02,1.15,2.3,.035,.05,tint);
        place(side,0,.02,.50,2.3,.035,.05,tint);
        for (let i=0;i<5;i++) {
          const at = -.86+i*.43, form = Math.floor(lightNumber(index,i,side.x)*4);
          if (form!==1) place(side,at-.11,.03,.62,.045,.42,.03,tint);
          if (form!==2) place(side,at+.11,.03,.62,.045,.42,.03,tint);
          if (form!==3) place(side,at,.03,.80,.22,.045,.03,tint);
          if (form%2) place(side,at,.03,1.0,.22,.045,.03,tint);
        }
      } else {
        place(side,0,-.02,.86,2.9,.13,.05,'#14161f');
        place(side,0,.02,.90,2.7,.05,.05,tint);
      }
    }
    for (const {x,z,w,d} of deck.walls) {
      const wide = w>d, length = Math.max(w,d);
      if (length<1.4) continue;
      const half = Math.min(w,d)/2;
      for (const facing of [-1,1]) {
        const side = {x,z,wide,facing};
        place(side,0,half+.05,1.13,length-.1,.09,.09,'#5b4a44');
        place(side,0,half+.04,.06,length-.1,.10,.07,'#2c3340');
        for (let at=-length/2+.7;at<length/2-.4;at+=2.1) {
          place(side,at,half+.05,1.09,.13,.17,.13,'#3c4350');
          if (lightNumber(x,z,at,facing)<.45) place(side,at+.6,half+.03,.16,.07,.97,.06,'#4a3b38');
          if (lightNumber(z,at,facing,x)<.25) {
            place(side,at+1.1,half+.05,.34,.52,.44,.11,'#2b303c');
            place(side,at+.96,half+.11,.64,.05,.05,.02,lightNumber(at,x)<.5 ? '#ff4b3a' : '#24f0b4');
          }
        }
      }
    }
    for (const {x,z,w,d} of deck.doorways) {
      const vertical = w<d, span = Math.max(w,d);
      for (const side of [-1,1]) for (let i=0;i<7;i++) {
        const along = (i-3)*span/7, out = side*(Math.min(w,d)/2+.24);
        box(mesh,x+(vertical ? out : along),0,z+(vertical ? along : out),vertical ? .20 : span/7,.006,vertical ? span/7 : .20,i%2 ? '#17181c' : '#c98a1e');
      }
    }
    for (const {x,z} of vents) {
      box(mesh,x,0,z,1.5,.008,1.0,'#3a4350');
      for (let i=0;i<7;i++) box(mesh,x-.60+i*.20,.008,z,.11,.004,.84,'#090b10');
    }
  }

  function rgb(hex) {
    if (!cachedColors.has(hex)) {
      const num = Number.parseInt(hex.slice(1), 16);
      cachedColors.set(hex, [(num >> 16) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255]);
    }
    return cachedColors.get(hex);
  }

  // seams: bit 0, 1, 2 mean that the side opposite a, b, c only divides a larger surface.
  // Each corner carries its distance to the three sides, so the shader can draw worn edges and grooves.
  function triangle(mesh, a, b, c, tint, light, seams = 0) {
    // Two on top of the colour marks a surface that shines by itself.
    const shines = neonOn && shiningColors.has(tint);
    const [r,g,bv] = rgb(tint).map(channel => shines ? channel+2 : channel*light);
    if (!neonOn) {
      for (const [x,y,z] of [a,b,c]) mesh.push(x,y,z,r,g,bv,0,0,0);
      return;
    }
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2], vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    const area = Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);
    const ea = area/(Math.hypot(vx-ux,vy-uy,vz-uz)+1e-9), eb = area/(Math.hypot(vx,vy,vz)+1e-9), ec = area/(Math.hypot(ux,uy,uz)+1e-9);
    // Small facets stay smooth, otherwise round shapes would look like a wire mesh.
    if (Math.min(ea,eb,ec)<.085) seams = 7;
    const fa = seams&1 ? 9 : 0, fb = seams&2 ? 9 : 0, fc = seams&4 ? 9 : 0;
    mesh.push(a[0],a[1],a[2],r,g,bv,ea+fa,fb,fc, b[0],b[1],b[2],r,g,bv,fa,eb+fb,fc, c[0],c[1],c[2],r,g,bv,fa,fb,ec+fc);
  }

  function quad(mesh, a, b, c, d, tint, light) {
    triangle(mesh, a,b,c,tint,light,2);
    triangle(mesh, a,c,d,tint,light,4);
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
      triangle(mesh, [x,y+height,z], topA, topB, tint, 1, 6);
      quad(mesh, point(a,radius,y), point(b,radius,y), topB, topA, tint, .72 + .15*Math.sin(a));
    }
  }

  function architecture(deck) {
    const mesh = [];
    const halfWidth = deck.halfWidth ?? 13;
    const {tint,lamp,floor} = ship.surface;
    shiningColors.add(lamp);
    const wall = mixHex('#40535c',tint,.45), cap = mixHex('#647982',tint,.6), frame = mixHex('#70888d',tint,.5);
    const tile = mixHex(deck.color,tint,.22), accentTile = mixHex(deck.color,tint,.5), corridorTile = mixHex('#334b57',tint,.3);
    box(mesh,0,-.17,0,2*halfWidth+.4,.15,22.4,'#102029');
    for (let col = 0; col < 2*halfWidth; col++) {
      for (let row = 0; row < 22; row++) {
        const isCorridor = deck.zones[roomAt({x:col-halfWidth+.5,z:row-10.5},deck)].corridor;
        const color = isCorridor ? corridorTile : floorPatterns[floor](col,row,halfWidth) ? accentTile : tile;
        box(mesh,col-halfWidth+.5,-.02,row-10.5,.974,.02,.974,color);
      }
    }
    deck.walls.forEach(({x,z,w,d}) => {
      box(mesh,x,0,z,w,1.27,d,wall);
      box(mesh,x,1.27,z,w+.07,.11,d+.07,cap);
    });
    deck.doorways.forEach(({x,z,w,d}) => {
      box(mesh,x,.01,z,w+.20,.025,d+.20,'#598677');
      const vertical = w < d;
      const frameOffset = Math.max(w,d)/2+.04;
      for (const offset of [-1,1]) {
        const px = x+(vertical ? 0 : offset*frameOffset);
        const pz = z+(vertical ? offset*frameOffset : 0);
        box(mesh,px,0,pz,.45,1.42,.45,frame);
        box(mesh,px,1.42,pz,.27,.12,.27,lamp);
      }
    });
    for (const shaft of shaftsAt(deckIndex)) {
      const {x,z} = shaftStop(shaft).platform;
      prism(mesh,x,.015,z,1.12,.10,'#4e6873');
      prism(mesh,x,.115,z,.99,.04,'#273b46');
    }
    const station = chargerOnDeck();
    if (station) {
      const {x,z} = station;
      box(mesh,x,.01,z,1.8,.10,1.55,'#486755');
      box(mesh,x,.11,z,1.58,.04,1.35,'#253f39');
      box(mesh,x,.15,z-.54,1.4,.046,.09,'#b4e68b');
      box(mesh,x,.15,z+.54,1.4,.046,.09,'#b4e68b');
      quad(mesh, [x-.34,.17,z-.12],[x+.34,.17,z-.38],[x+.15,.17,z-.05],[x-.16,.17,z+.13],'#b4e68b',1);
      quad(mesh, [x-.04,.17,z-.10],[x+.35,.17,z-.10],[x-.34,.17,z+.38],[x-.16,.17,z+.07],'#b4e68b',1);
    }
    for (const {x,z,w,d,kind} of deck.furniture) {
      if (neonOn) neonFurniture(mesh,deck,{x,z,w,d,kind});
      else if (kind === 'terminal') {
        box(mesh,x,0,z,w,1.12,d,'#9d7747');
        box(mesh,x,.76,z,w+.04,.13,d+.06,'#d4a970');
        box(mesh,x,1.12,z,w*.73,.055,d*.76,'#173440');
        box(mesh,x,1.175,z-.22,w*.47,.022,.78,'#ffd18b');
        box(mesh,x,1.175,z+.47,w*.54,.023,.24,'#7adac3');
        if (deckIndex===coreFloor(ship)) {
          // The main computer towers above every other console and carries five sockets.
          for (const side of [-1,1]) {
            box(mesh,x,0,z+side*(d/2+.16),w+.10,2.05,.26,'#39476b');
            box(mesh,x,2.05,z+side*(d/2+.16),w+.14,.08,.32,'#b9a4ff');
            box(mesh,x,.45,z+side*(d/2+.30),w*.55,1.25,.03,'#7fe9ff');
          }
          box(mesh,x,1.72,z,w*.5,.34,d+.1,'#39476b');
          partKinds.forEach((kind,index)=>box(mesh,x,2.06,z+(index-2)*d*.19,.30,.05,.20,circuitParts[kind].color));
        }
      } else if (kind === 'cabinet') {
        box(mesh,x,0,z,w,1.23,d,'#436776');
        box(mesh,x,1.23,z,w+.04,.07,d+.04,'#7796a1');
        for (const side of [-1,1]) {
          box(mesh,x,.29,z+side*d/2,w*.78,.83,.03,'#345261');
          box(mesh,x+w*.24,.61,z+side*(d/2+.03),.08,.24,.055,'#b4d7da');
          box(mesh,x-w*.25,.94,z+side*(d/2+.03),.13,.06,.025,'#78cfe4');
        }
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
    let light = null;
    if (neonOn) {
      const plan = decorateDeck(deck);
      neonDecoration(mesh,deck,plan);
      quad(mesh,[-90,-7,-90],[90,-7,-90],[90,-7,90],[-90,-7,90],'#10121c',1);
      const baked = bakeLight(deck,plan.lights);
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,baked.columns,baked.lines,0,gl.RGBA,gl.UNSIGNED_BYTE,baked.pixels);
      smoothTexture();
      light = {texture,size:baked.size};
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
    return {buffer, light, neon:neonOn, count:mesh.length / 9};
  }

  function drawBuffer(buffer, count) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(active.position, 3, gl.FLOAT, false, 36, 0);
    gl.vertexAttribPointer(active.color, 3, gl.FLOAT, false, 36, 12);
    if (active.edges>=0) {
      gl.vertexAttribPointer(active.edges, 3, gl.FLOAT, false, 36, 24);
      gl.enableVertexAttribArray(active.edges);
    }
    gl.enableVertexAttribArray(active.position);
    gl.enableVertexAttribArray(active.color);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  function cameraView(aspect) {
    const {eye,right,up,back,focal} = cameraBasis();
    const near = .15, far = 100;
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
    const ray = pointerRay(view,{x,y},width,height);
    const visibleFoes = foes().filter(foe => canSeeDroid(player,foe));
    const robots = player.hp > 0 ? [player, ...visibleFoes] : visibleFoes;
    const picked = droidUnderPointer(view.eye, ray, robots, obstacles);
    tooltip.hidden = !picked;
    if (!picked) return;
    const type = levelOf(picked);
    const label = t('{droid} · Stärke {level}',{droid:t(type.name),level:type.level});
    if (tooltip.textContent !== label) tooltip.textContent = label;
    const left = clamp(x + 12, 4, Math.max(4, width - tooltip.offsetWidth - 4));
    const top = clamp(y - tooltip.offsetHeight - 8, 4, height - tooltip.offsetHeight - 4);
    tooltip.style.transform = 'translate(' + left + 'px, ' + top + 'px)';
  }

  function robot(mesh, body, friendly) {
    const type = levelOf(body);
    const materials = neonOn ? grimMaterials(type,friendly,body.attacking) : droidMaterials(type, friendly, body.attacking);
    const {x,z,heading} = body;
    const upper = [Math.cos(heading),Math.sin(heading)];
    const hull = body.hull ?? heading;
    const base = [Math.cos(hull),Math.sin(hull)];
    const lift = droidHoverHeight(body);
    const travel = droidTravel.get(body);
    const distance = travel?.total ?? 0;
    const legs = droidLegPoses(droidLegRigs.get(type.level), travel);
    const mount = trackMounts.get(type.level);
    let faces = droidModels.get(type.level);
    if (mount !== undefined) {
      let track = renderedTracks.get(body);
      if (track?.distance !== distance || track.mount !== mount) {
        track = {distance, mount, faces:droidTrackFaces(mount,distance)};
        renderedTracks.set(body, track);
      }
      faces = faces.concat(track.faces);
    }
    const wheelAngles = new Map();
    const gone = dissolved(body);
    const modelHeight = droidModelHeights.get(type.level);
    for (const [faceIndex,{points, material, light, leg, wheel, spin:rotor, base:onHull, tray}] of faces.entries()) {
      // Every facet leaves on its own, starting at the feet.
      const noise = Math.abs(Math.sin(faceIndex*12.9898)*43758.5)%1;
      const loose = gone && clamp(gone*1.8-.5*clamp(points[0][1]/modelHeight,0,1)-.3*noise,0,1);
      if (loose===1) continue;
      if (tray && missionTime < body.trayBack) continue;
      const [c,s] = onHull ? base : upper;
      const turned = rotor && [Math.cos(missionTime*rotor[2]),Math.sin(missionTime*rotor[2])];
      const pose = legs[leg];
      if (wheel && !wheelAngles.has(wheel.radius)) {
        const angle = distance / wheel.radius;
        wheelAngles.set(wheel.radius, [Math.cos(angle), Math.sin(angle)]);
      }
      const spin = wheel && wheelAngles.get(wheel.radius);
      const vertices = points.map(([u,y,v]) => {
        if (spin) {
          const [cosine,sine] = spin;
          const height = y-wheel.y, depth = v-wheel.z;
          y = wheel.y + cosine*height - sine*depth;
          v = wheel.z + sine*height + cosine*depth;
        } else if (pose) {
          const height = y - pose.hipY, depth = v - pose.hipZ;
          y = pose.hipY + height*pose.c + depth*pose.s + pose.lift;
          v = pose.hipZ + depth*pose.c - height*pose.s;
        }
        if (turned) {
          const du = u-rotor[0], dv = v-rotor[1];
          u = rotor[0]+turned[0]*du+turned[1]*dv;
          v = rotor[1]-turned[1]*du+turned[0]*dv;
        }
        return [x+c*u+s*v,y+lift,z-s*u+c*v];
      });
      if (loose) {
        const centre = [0,1,2].map(axis=>vertices.reduce((sum,vertex)=>sum+vertex[axis],0)/vertices.length);
        const angle = noise*2*Math.PI+loose*3, reach = .32*Math.sin(Math.PI*loose);
        const drift = [Math.sin(angle)*reach,loose*loose*1.4,Math.cos(angle)*reach];
        for (const vertex of vertices) for (const axis of [0,1,2]) vertex[axis] = centre[axis]+(vertex[axis]-centre[axis])*(1-loose)+drift[axis];
      }
      const tint = loose ? mixHex(materials[material],'#c8fff2',Math.min(1,loose*1.6)) : materials[material];
      for (let index = 1; index < vertices.length - 1; index++) {
        triangle(mesh, vertices[0], vertices[index], vertices[index+1], tint, loose ? 1 : light,
          (index<vertices.length-2 ? 2 : 0)+(index>1 ? 4 : 0));
      }
    }
    if (gone) {
      for (let i=0;i<22;i++) {
        const climb = (i*.618+gone*1.5)%1, angle = i*2.4+gone*7;
        const size = .055*Math.sin(Math.PI*climb)*Math.min(1,gone*4);
        box(mesh,x+Math.sin(angle)*.55,.1+climb*1.7,z+Math.cos(angle)*.55,size,size*3,size,i%3 ? '#8dffe0' : '#ffffff',angle);
      }
      return;
    }
    if (!friendly && missionTime < body.fleeUntil) {
      const markY = droidModelHeights.get(type.level) + lift + .24;
      box(mesh,x,markY,z,.07,.07,.07,'#ffd15c',camera.yaw);
      box(mesh,x,markY+.11,z,.08,.22,.08,'#ffd15c',camera.yaw);
    }
    if (!friendly && body.hp < type.hp) {
      const width = .77 * body.hp / type.hp;
      const barY = droidModelHeights.get(type.level) + lift + .09;
      box(mesh,x,barY,z,.80,.058,.10,'#2b3541',camera.yaw);
      box(mesh,x,barY+.06,z,width,.045,.095,materials.paint,camera.yaw);
    }
  }

  // Red dashes run along the edge of the sight cone while a droid is alarmed.
  function alarmOutline(mesh, path) {
    const dash = .55, period = .80;
    let phase = -missionTime*2.4 % period + period;
    for (let i=1;i<path.length;i++) {
      const [x0,,z0] = path[i-1], [x1,,z1] = path[i];
      const length = Math.hypot(x1-x0,z1-z0);
      if (length < .001) continue;
      const dx = (x1-x0)/length, dz = (z1-z0)/length;
      for (let at=0;at<length;) {
        const inDash = phase%period, bright = inDash < dash;
        const step = Math.max(.001,Math.min(length-at,(bright ? dash : period)-inDash));
        const half = bright ? .042 : .014;
        const point = (along,side) => [x0+dx*along-dz*side*half,.052,z0+dz*along+dx*side*half];
        quad(mesh,point(at,-1),point(at+step,-1),point(at+step,1),point(at,1),bright ? '#ff3b30' : '#b3251e',1);
        at += step;
        phase += step;
      }
    }
  }

  function transferBolt(mesh, body) {
    const length = transferLength(body);
    const {x,z,heading} = body;
    const y = droidHoverHeight(body)+droidModelHeights.get(levelOf(body).level)*.5;
    const steps = 6;
    for (const [strand,[width,tint]] of [[.085,'#4fc3ff'],[.05,'#b8f0ff'],[.03,'#ffffff']].entries()) {
      const spread = length*(.20-.05*strand);
      let from = null;
      for (let i=0;i<=steps;i++) {
        const along = length*(.5+i/steps);
        const across = i && i<steps ? (Math.random()-.5)*spread*2 : 0;
        const to = [x+Math.sin(heading)*along+Math.cos(heading)*across,
          y+(i && i<steps ? (Math.random()-.5)*spread : 0),z+Math.cos(heading)*along-Math.sin(heading)*across];
        if (from) {
          const dx = to[0]-from[0], dz = to[2]-from[2];
          box(mesh,(from[0]+to[0])/2,(from[1]+to[1])/2-width/2,(from[2]+to[2])/2,width,width+Math.abs(to[1]-from[1])*.6,Math.hypot(dx,dz)+width*.5,tint,Math.atan2(dx,dz));
        }
        from = to;
      }
      if (body.bound || body.zap.target) box(mesh,from[0],from[1]-.08,from[2],.16-.04*strand,.16-.04*strand,.16-.04*strand,tint,missionTime*20+strand);
    }
  }

  // Flying droids throw a smaller, displaced shadow. Everything else has its contact shadow below it.
  function droidShadow(mesh, body, platforms) {
    const lift = droidHoverHeight(body);
    const size = Math.min(.62,droidModelRadii.get(levelOf(body).level))*(1-lift*.3)*(1-dissolved(body));
    const x = body.x+lift*.34, z = body.z+lift*.26;
    const floor = platforms.some(point=>distance(point,{x,z})<.95) ? .24 : .012;
    for (const [layer,scale] of (lift ? [1,.78,.56] : [1.05,.92,.78]).entries()) {
      const rim = Array.from({length:14},(_,i)=>[x+Math.sin(i*Math.PI/7)*size*scale,floor+layer*.004,z+Math.cos(i*Math.PI/7)*size*scale]);
      for (let i=1;i<13;i++) triangle(mesh,rim[0],rim[i],rim[i+1],'#000000',1);
    }
  }

  function renderDroidBlast(mesh,blast) {
    const age = clamp(1-(blast.until-missionTime)/blast.duration,0,1);
    const {x,z} = blast;
    const ringRadius = .22+age*1.35;
    const ringWidth = .12*(1-age)+.008;
    const ringColor = age<.34 ? '#fff1aa' : age<.7 ? '#ff9c59' : '#9a523a';
    for (let segment=0;segment<18;segment++) {
      const start = segment*Math.PI/9;
      const end = (segment+1)*Math.PI/9;
      const at = (angle,radius)=>[x+Math.cos(angle)*radius,.075,z+Math.sin(angle)*radius];
      quad(mesh,at(start,ringRadius),at(end,ringRadius),
        at(end,ringRadius+ringWidth),at(start,ringRadius+ringWidth),ringColor,1);
    }
    if (age<.42) {
      const flash = 1-age/.42;
      prism(mesh,x,.18,z,.12+flash*.35,.72*flash+.07,'#ff9348',8,age*3,.22*flash);
      prism(mesh,x,.35,z,.12+flash*.16,.54*flash+.02,'#fff2b0',6,age*5,.08*flash);
    }
    for (let spark=0;spark<16;spark++) {
      const angle = spark*2.399963;
      const radius = .14+age*(.65+(spark%5)*.24);
      const lift = .10+Math.sin(age*Math.PI)*(.23+(spark%4)*.21);
      const size = .075*(1-age)+.018;
      const tint = age>.68 ? '#9c5944' : spark%3===0 ? '#fff5a9' : '#ffae61';
      box(mesh,x+Math.sin(angle)*radius,lift,z+Math.cos(angle)*radius,
        size,size,size*2.7,tint,angle);
    }
  }

  // Slow computers get a coarser neon picture instead of a jerky one.
  let detail = 2, slowTime = 0, slowFrames = 0, lastFrame = 0;
  function watchSpeed() {
    const now = performance.now(), step = now-lastFrame;
    lastFrame = now;
    if (!neonOn || step>400) return;
    slowTime += step;
    if (++slowFrames<50) return;
    if (slowTime/slowFrames>30 && detail>.6) detail = Math.max(.6,Math.min(detail,devicePixelRatio || 1)*.72);
    slowTime = slowFrames = 0;
  }

  const scenery = new Map();
  return function render() {
    watchSpeed();
    const scale = Math.min(devicePixelRatio || 1, graphicsStyle==='neon' ? detail : 2);
    const w = Math.round(world.clientWidth * scale), h = Math.round(world.clientHeight * scale);
    if (!w || !h) return;
    if (world.width !== w || world.height !== h) {
      world.width = w;
      world.height = h;
    }
    const view = cameraView(w/h);
    const obstacles = sightObstacles();
    neonOn = Boolean(neon) && graphicsStyle==='neon';
    const deck = activeDeck();
    if (scenery.get(deck)?.neon!==neonOn) {
      const old = scenery.get(deck);
      if (old) gl.deleteBuffer(old.buffer);
      if (old?.light) gl.deleteTexture(old.light.texture);
      scenery.set(deck,architecture(deck));
    }
    const scene = scenery.get(deck);
    const mesh = [];
    for (const shaft of shaftsAt(deckIndex)) {
      const {x,z} = shaftStop(shaft).platform;
      const color = stopEnabled(shaft,deckIndex) ? shaftColor(shaft) : '#637784';
      prism(mesh,x,.155,z,.90,.026,color);
      prism(mesh,x,.181,z,.76,.025,'#22424c');
      box(mesh,x,.206,z,.75,.026,.13,color);
      box(mesh,x,.206,z,.13,.026,.75,color);
    }
    for (const door of doors) {
      for (const {x,z,w,d} of door.panels) {
        if (neonOn) {
          box(mesh,x,.05,z,w,1.12,d,'#39424e');
          box(mesh,x,.30,z,w*.96+.03,.16,d*.96+.03,'#1b1f26');
          box(mesh,x,.88,z,w*.94+.03,.05,d*.94+.03,ship.surface.lamp);
          continue;
        }
        box(mesh,x,.05,z,w,1.12,d,'#647c88');
        box(mesh,x,.85,z,w*.98,.045,d*.98,'#a8c9cd');
      }
    }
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
      if (mine.parcel) {
        const left = Math.max(0,mine.fuse-missionTime);
        const lit = left<.9 ? Math.sin(missionTime*34)>0 : left%(left<2.5 ? .4 : 1)<(left<2.5 ? .2 : .3);
        box(mesh,mine.x,.01,mine.z,.44,.27,.38,'#b98552',.4);
        box(mesh,mine.x,.012,mine.z,.08,.275,.39,mine.friendly ? '#71edca' : '#3b2a20',.4);
        box(mesh,mine.x,.28,mine.z,.09,.06,.09,lit ? '#ff4b3a' : '#6b2620',.4);
        continue;
      }
      prism(mesh,mine.x,.045,mine.z,.25,.13,'#504151',6);
      const color = missionTime < mine.armAt ? '#b9a875' : mine.friendly ? '#71edca' : '#ff816d';
      box(mesh,mine.x,.175,mine.z,.13,.045,.13,color);
    }
    for (const blast of deck.blasts) {
      if (blast.duration) renderDroidBlast(mesh,blast);
      else if (blast.strike!==undefined) {
        const progress = 1-(blast.until-missionTime)/.22;
        for (let i=0;i<4;i++) {
          const angle = blast.strike-.75+1.5*progress-i*.16;
          const reach = blast.reach*.8;
          box(mesh,blast.x+Math.sin(angle)*reach,.42,blast.z+Math.cos(angle)*reach,.07,.12-.02*i,.30,blast.friendly ? '#a7ffe6' : '#ffc2a3',angle);
        }
      }
      else {
        const progress = 1-(blast.until-missionTime)/.32;
        prism(mesh,blast.x,.07,blast.z,.18+Math.max(0,progress)*(blast.parcel ? PARCEL_BLAST-.18 : 1.6),.035,'#ffc177',10);
      }
    }
    const visibleFoes = foes().filter(foe => canSeeDroid(player,foe));
    visibleFoes.forEach(foe => robot(mesh,foe,false));
    const pilots = [...mates().map(mate=>mate.body).filter(body=>canSeeDroid(player,body)),...(player.hp>0 ? [player] : [])];
    for (const body of pilots) {
      robot(mesh,body,body.paint ?? true);
      if (body.zap || body.bound) transferBolt(mesh,body);
    }
    for (const shot of shots.filter(shot=>shot.tray)) {
      prism(mesh,shot.x,.62,shot.z,.23,.035,'#c3d2da',8,missionTime*16);
      box(mesh,shot.x+Math.sin(missionTime*16)*.1,.655,shot.z+Math.cos(missionTime*16)*.1,.08,.10,.08,'#e8574f');
    }
    shots.filter(shot=>!shot.tray).forEach(shot => box(mesh,shot.x,.42,shot.z,.075,.075,.38,shot.friendly ? '#a7ffe6' : '#ffc2a3',shot.angle));
    gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.DYNAMIC_DRAW);
    if (neonOn) drawNeon(view,scene,mesh.length/9,pilots,w,h);
    else {
      active = classic;
      gl.useProgram(program);
      gl.viewport(0,0,w,h);
      gl.clearColor(.027,.047,.063,1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(classic.viewProjection,false,view.matrix);
      gl.uniform1f(classic.opacity,1);
      drawBuffer(scene.buffer,scene.count);
      drawBuffer(dynamicBuffer,mesh.length/9);
    }
    updateDroidTooltip(view, obstacles, world.clientWidth, world.clientHeight);
    if (arena) updateNameTags(view.matrix,world.clientWidth,world.clientHeight);
    const shadows = [];
    for (const {x,z,until} of deck.puddles) {
      const size = .50*Math.min(1,(until-missionTime)/4);
      const rim = Array.from({length:10},(_,i)=>{
        const reach = size*(1+.16*Math.sin(i*2.3+x*5+z*3));
        return [x+Math.sin(i*Math.PI/5)*reach,.008,z+Math.cos(i*Math.PI/5)*reach];
      });
      for (let i=1;i<9;i++) triangle(shadows,rim[0],rim[i],rim[i+1],'#b9ecff',1);
    }
    const platforms = shaftsAt(deckIndex).map(shaft=>shaftStop(shaft).platform);
    for (const body of [...visibleFoes,...pilots]) droidShadow(shadows,body,platforms);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.uniform1f(active.opacity,neonOn ? .42 : .30);
    gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(shadows),gl.DYNAMIC_DRAW);
    drawBuffer(dynamicBuffer,shadows.length / 9);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    // A ring shows the reach of every parcel that is about to go off.
    const ticking = deck.mines.filter(mine=>mine.parcel && mine.fuse-missionTime<1.6);
    if (!visibleFoes.length && !ticking.length) return;
    const cones = [], outlines = [];
    for (const {x,z} of ticking) {
      alarmOutline(outlines,Array.from({length:41},(_,i)=>[x+Math.sin(i*Math.PI/20)*PARCEL_BLAST,.05,z+Math.cos(i*Math.PI/20)*PARCEL_BLAST]));
    }
    for (const foe of visibleFoes) {
      const rim = sightFan(foe, obstacles);
      const center = [foe.x, .041, foe.z];
      if (alarmed(foe)) alarmOutline(outlines,[center,...rim,center]);
      for (let index = 1; index < rim.length; index++) {
        triangle(cones, center, rim[index - 1], rim[index], '#ffffff', 1);
      }
    }
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.uniform1f(active.opacity,.11);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(cones),gl.DYNAMIC_DRAW);
    drawBuffer(dynamicBuffer,cones.length / 9);
    if (outlines.length) {
      gl.uniform1f(active.opacity,.72+.23*Math.sin(missionTime*8));
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(outlines),gl.DYNAMIC_DRAW);
      drawBuffer(dynamicBuffer,outlines.length / 9);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  };
}

function adjustCamera(yaw = 0, pitch = 0, zoom = 0) {
  camera.yaw = angleDelta(0, camera.yaw + yaw);
  camera.pitch = clamp(camera.pitch + pitch, .36, 1.51);
  camera.zoom = clamp(camera.zoom + zoom, 6, 31);
}

let drag = null;
let hoverPoint = null;
let aimWithPointer = false;

world.addEventListener('pointerdown', event => {
  if (state !== 'play' || event.button !== 0 || drag) return;
  hoverPoint = null;
  drag = {id:event.pointerId, x:event.clientX, y:event.clientY};
  world.setPointerCapture(event.pointerId);
});
world.addEventListener('pointermove', event => {
  if (!drag) {
    if (event.pointerType!=='touch' && state==='play') {
      hoverPoint = {x:event.offsetX,y:event.offsetY};
      aimWithPointer = true;
    }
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
  const action = actionOf(event);
  if (event.code==='Escape' && (state==='play' || state==='pause')) {
    event.preventDefault();
    if (!event.repeat) {
      if (state==='pause') resume();
      else pause();
    }
    return;
  }
  if (state === 'ship-selection' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const step = {KeyW:-1,ArrowUp:-1,KeyS:1,ArrowDown:1}[action];
    if (step) {
      event.preventDefault();
      shipPicker.step(step);
    } else if (['Enter','NumpadEnter'].includes(event.code) && shipPicker.ownsEnter()) {
      event.preventDefault();
      if (!event.repeat) shipPicker.board();
    }
    return;
  }
  if (state === 'lift' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const step = {KeyW:-1,ArrowUp:-1,KeyS:1,ArrowDown:1}[action];
    if (step) {
      event.preventDefault();
      liftPicker.step(step);
    } else if (['Enter','NumpadEnter','KeyE','Space'].includes(action) && !document.activeElement.matches('.lift-close')) {
      event.preventDefault();
      if (!event.repeat) liftPicker.go();
    }
    return;
  }
  if (state==='title-multi' && !document.activeElement.matches('input') && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const step = {KeyW:-1,ArrowUp:-1,KeyS:1,ArrowDown:1}[action];
    if (step) {
      event.preventDefault();
      stepRound(step);
    } else if (['Enter','NumpadEnter'].includes(event.code) && !document.activeElement.matches('button')) {
      event.preventDefault();
      if (!event.repeat) askToJoin();
    }
    return;
  }
  if ((state === 'pause' || state.startsWith('title')) && !document.activeElement.matches('select,input')) {
    const step = {KeyW:-1,ArrowUp:-1,KeyS:1,ArrowDown:1}[action];
    if (step) {
      const buttons = [...modal.querySelectorAll('button')];
      event.preventDefault();
      buttons[clamp(buttons.indexOf(document.activeElement)+step,0,buttons.length-1)].focus();
    }
    return;
  }
  if (state === 'console' && libraryStep && ['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(action)) {
    if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      libraryStep(['ArrowLeft','KeyA'].includes(action) ? -1 : 1);
    }
    return;
  }
  if (state === 'duel') {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const time = duelTime(duel);
    const key = action;
    if (time < 0) {
      if (['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(key)) {
        event.preventDefault();
        chooseSide(duel,key==='ArrowLeft'||key==='KeyA' ? 'left' : 'right');
      } else if (key==='Space') {
        event.preventDefault();
        if (!event.repeat) skipDuelOrientation(duel);
      }
    } else if (time < FIRING_TIME) {
      if (['ArrowUp','ArrowDown','KeyW','KeyS'].includes(key)) {
        event.preventDefault();
        moveContactSelection(duel,key==='ArrowUp'||key==='KeyW' ? -1 : 1);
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
    duel.actionButton.click();
    return;
  }
  if (state !== 'play') return;
  if (movement.has(action)) {
    event.preventDefault();
    keys.add(action);
  } else if (!event.repeat) {
    if (action === 'KeyE') {
      event.preventDefault();
      triggerEvent();
    }
    if (action === 'KeyQ') adjustCamera(-.22);
    if (action === 'KeyR') adjustCamera(.22);
    if (action === 'KeyF') showFrameMeter(!frameMeter.on);
  }
});
window.addEventListener('keyup', event => keys.delete(actionOf(event)));
window.addEventListener('blur', () => keys.clear());
modal.addEventListener('cancel', event => {
  event.preventDefault();
  if (capturedAction) return;
  if (state==='title-room' && naming!==null) {
    naming = null;
    redrawRoom();
  } else if (['pause','lift','console','name'].includes(state)) resume();
  else if (state==='ship-selection') leaveShipPicker();
  else if (state==='title-host') showTitlePage('multi');
  else if (state==='title-room') leaveRound();
  else if (state.startsWith('title-')) showTitlePage();
});
document.querySelectorAll('[data-key]').forEach(button => {
  button.addEventListener('pointerdown', event => {
    if (state !== 'play') return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    if (event.pointerType==='touch') aimWithPointer = false;
    keys.add(button.dataset.key);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    button.addEventListener(type, () => keys.delete(button.dataset.key));
  }
});
const fullscreenButton = $('#fullscreen');
fullscreenButton.hidden = !document.fullscreenEnabled;
fullscreenButton.onclick = () => {
  const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  change.catch(()=>{ fullscreenButton.hidden = true; });
  fullscreenButton.blur();
};
$('#pause').onclick = () => { if (state === 'play') pause(); };
$('[data-action="event"]').onclick = () => { if (state === 'play') triggerEvent(); };

function boot() {
  applyLanguage();
  resetRun();
  let render;
  try {
    render = makeRenderer();
  } catch (error) {
    show('error', t('3D-Ansicht nicht verfügbar'));
    paragraph(t(error.message));
    return;
  }
  showFrameMeter(frameMeter.on);
  showTitlePage();
  let previous = performance.now();
  function frame(now) {
    const dt = clamp((now - previous) / 1000, 0, .04);
    previous = now;
    const begun = performance.now();
    if (arena) tickArena(now);
    else if (state === 'play') tickShip(dt);
    if (state === 'beam') tickBeam(dt);
    if (state === 'duel') tickDuel(now);
    if (state === 'duel-result') {
      drawCircuit(duel,duel.result.fields,duelTime(duel,now));
      animateDuelists(duel,now);
    }
    if (state === 'duel-loss-blast') tickDuelLoss(dt);
    if (state === 'battle-end-blast') tickBattleEnd(dt);
    if (state.startsWith('title') && state!=='title-multi') renderTitleParade(now);
    else render();
    measureFrame(now,performance.now()-begun);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
