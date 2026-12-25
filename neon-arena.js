'use strict';

// Multiplayer simulation. The host computes every occupied deck for all players. Guests send their
// keys and receive the state of the deck they are looking at. Only their own steps are predicted.
const ARENA_LIVES = 3;
const RESPAWN_TIME = 3;
const SNAPSHOT_TIME = .05;
const VIEW_DELAY = .1;
const DUEL_LIMIT = 90;
const PILOT_COLORS = ['#71edca','#ffcf5a','#ff8fd0','#8fb4ff'];
const pilotStates = ['play','beam','duel','down','out'];
const inputKeys = ['KeyW','KeyA','KeyS','KeyD','Space'];

let arena = null;
// While the host computes something for certain players, this lists who gets to read the messages.
let audience = null;

const memberOf = body => arena.members.find(member=>member.body===body);
const present = member => member.state!=='down' && member.state!=='out';
const isPilot = body => arena ? Boolean(memberOf(body)) : body===player;

function crew(all = false) {
  if (!arena) return [player];
  return arena.members.filter(member=>member.floor===deckIndex && (all ? present(member) : member.state==='play'))
    .map(member=>member.body);
}

function mates() {
  return arena ? arena.members.filter(member=>member.body!==player && member.floor===deckIndex && present(member)) : [];
}

function targetsOf(friendly, owner) {
  if (!friendly) return crew();
  return arena?.versus ? [...foes(),...crew().filter(body=>body!==owner)] : [...foes()];
}

function untouchable(body) {
  const member = memberOf(body);
  return member ? member.state!=='play' || missionTime<member.safeUntil : body.retreatUntil===Infinity;
}

function chooseRival(foe) {
  const near = crew().sort((a,b)=>distance(foe,a)-distance(foe,b));
  if (!near.length) return;
  player = near.find(body=>{
    player = body;
    return seesPlayer(foe);
  }) ?? near[0];
}

// Runs a function as if the given deck and player were the only ones.
function inContext(context, action) {
  const saved = [player,deckIndex,doors,shots,foundParts,searchedItems,chargeSession,audience,state];
  const live = liveDeck(context.floor);
  player = context.body;
  deckIndex = context.floor;
  doors = live.doors;
  shots = live.shots;
  audience = context.audience;
  state = 'play';
  const {member} = context;
  if (member) {
    foundParts = member.found;
    searchedItems = member.searched;
    chargeSession = member.charge;
  }
  try {
    action();
  } finally {
    if (member) member.charge = chargeSession;
    [player,deckIndex,doors,shots,foundParts,searchedItems,chargeSession,audience,state] = saved;
  }
}

const asMember = (member,action) => inContext({body:member.body,floor:member.floor,member,audience:[member]},action);

function onFloor(floor, action) {
  const here = arena.members.filter(member=>viewedBy(member).floor===floor);
  const lead = arena.members.find(member=>member.floor===floor && present(member));
  inContext({body:lead?.body ?? player,floor,audience:here},action);
}

function liveDeck(floor) {
  return ship.decks[floor].live ??= {doors:closedDoors(ship.decks[floor]),shots:[]};
}

function tellAudience(message) {
  const own = language;
  for (const member of audience) {
    language = member.lang;
    const text = typeof message==='function' ? message() : message;
    language = own;
    if (member===arena.me) arena.later.push(()=>notice(text));
    else member.link.send({c:'note',text});
  }
}

// ---------------------------------------------------------------- Host

// Without a name of their own, players are called by number, in the language of whoever reads it.
const playerLabel = slot => t('Spieler {number}',{number:slot+1});

function makeMember({id,slot,name,lang,link}) {
  const color = PILOT_COLORS[slot];
  return {id,slot,custom:name,get name() { return this.custom || playerLabel(slot); },lang,link,color,body:{paint:color},floor:0,state:'play',lives:ARENA_LIVES,safeUntil:0,
    input:{keys:new Set(),yaw:0,pointer:false,aim:null},seq:0,ack:null,charge:null,found:null,searched:null,duel:null,beam:null,watch:null};
}

function openArena(round) {
  arena = null;
  ship = ships[round.ship];
  for (const deck of ship.decks) delete deck.live;
  player = soloPlayer;
  resetRun();
  arena = {host:true,versus:round.versus,members:[],later:[],last:performance.now(),sentAt:0,countedAt:0,lead:foundParts,looked:searchedItems};
  round.players.forEach(admitMember);
  arena.me = arena.members[0];
  Object.assign(arena.me,{link:null,lang:language});
  for (const member of arena.members.slice(1)) sendBegin(member);
  syncView();
  showParts();
  resume();
  notice(ship.name+' · '+arenaGoal());
}

const arenaGoal = () => t(arena.versus ? 'Wer zuerst den Hauptcomputer übernimmt, gewinnt.' :
  'Übernimm alle Droiden oder finde die fünf Platinenteile.');

function admitMember(entry) {
  const member = makeMember(entry);
  member.found = arena.versus ? new Set() : arena.lead;
  member.searched = arena.versus ? new Set() : arena.looked;
  arena.members.push(member);
  land(member);
  return member;
}

function joinArena(entry) {
  const member = admitMember(entry);
  sendBegin(member);
  sendCrew();
  announce(()=>t('{name} ist dabei.',{name:member.name}));
}

function announce(message) {
  const saved = audience;
  audience = arena.members;
  tellAudience(message);
  audience = saved;
}

const crewList = () => arena.members.map(({id,slot,custom,lang})=>[id,slot,custom,lang]);
const itemKey = item => {
  const floor = ship.decks.findIndex(deck=>deck.furniture.includes(item));
  return floor+':'+ship.decks[floor].furniture.indexOf(item);
};
const itemAt = key => {
  const [floor,index] = key.split(':');
  return ship.decks[floor]?.furniture[index];
};

function sendBegin(member) {
  const parts = ship.decks.flatMap((deck,floor)=>deck.furniture.flatMap((item,index)=>item.part ? [[floor+':'+index,item.part]] : []));
  member.link.send({c:'begin',ship:ships.indexOf(ship),versus:arena.versus,you:member.id,crew:crewList(),parts,
    found:[...member.found],searched:[...member.searched].map(itemKey)});
}

function sendCrew() {
  for (const member of arena.members) member.link?.send({c:'crew',crew:crewList()});
}

// Everybody starts on the entry deck, side by side.
function land(member) {
  const deck = ship.decks[ship.start];
  const spawn = deck.spawn ?? {x:-8.5,z:-6.5};
  const {free} = navigationFor(deck);
  const taken = arena.members.filter(other=>other!==member && other.floor===ship.start && present(other) && other.body.hp>0).map(other=>other.body);
  const spots = [[0,0],[1.2,0],[-1.2,0],[0,1.2],[0,-1.2],[1.2,1.2],[-1.2,1.2],[1.2,-1.2],[-1.2,-1.2]]
    .map(([x,z])=>({x:spawn.x+x,z:spawn.z+z})).filter(spot=>free(spot.x,spot.z) && clearDroidWalk(spawn,spot,free));
  freshPilot(member.body,spots.find(spot=>taken.every(other=>distance(other,spot)>.9)) ?? spawn);
  Object.assign(member,{floor:ship.start,state:'play',charge:null,safeUntil:missionTime+(member.lives<ARENA_LIVES ? 3 : 0)});
  member.body.fade = 0;
  member.body.bound = false;
}

function viewedBy(member) {
  if (member.state!=='out') return member;
  const alive = arena.members.filter(other=>other.state!=='out');
  return alive.find(other=>other.id===member.watch) ?? alive[0] ?? member;
}

function syncView() {
  const view = viewedBy(arena.me);
  if (view.floor!==deckIndex) noticeTime = Math.min(noticeTime,4);
  player = view.body;
  deckIndex = view.floor;
  const live = liveDeck(view.floor);
  doors = live.doors;
  shots = live.shots;
  foundParts = arena.me.found;
  searchedItems = arena.me.searched;
  chargeSession = view.charge;
}

function hostStep(dt) {
  missionTime += dt;
  tickDroidTransit();
  for (const member of arena.members) tickMember(member,dt);
  const floors = new Set(arena.members.filter(present).map(member=>member.floor));
  for (const floor of floors) onFloor(floor,()=>{
    const here = arena.members.filter(member=>member.floor===floor && member.state==='play');
    tickDoors(dt);
    for (const member of here) if (member.state==='play') asMember(member,()=>{
      tickHostWear();
      tickPilot(dt,member.input);
    });
    tickDroids(dt);
    tickMines();
    tickPuddles();
    for (const member of here) if (member.state==='play') asMember(member,tickTransfer);
    tickShots(dt);
  });
}

function tickMember(member, dt) {
  if (member.state==='down' && missionTime>=member.until) {
    land(member);
    asMember(member,()=>notice(()=>t('Neuer Droide. Du hast noch {count} Leben.',{count:member.lives})));
  }
  if (member.state==='duel' && missionTime>member.duel.since+DUEL_LIMIT) {
    asMember(member,()=>finishArenaDuel(member,{flee:true}));
    if (member===arena.me) arena.later.push(closeDialogs);
  }
  if (member.state!=='beam') return;
  const {beam:ride,body} = member;
  ride.time += dt;
  const progress = Math.min(1,ride.time/BEAM_TIME);
  body.fade = ride.arriving ? 1-progress : progress;
  if (!ride.arriving) {
    const {platform} = shaftStop(ride.shaft,member.floor);
    const pull = Math.min(1,progress*2.5);
    body.x = ride.from.x+(platform.x-ride.from.x)*pull;
    body.z = ride.from.z+(platform.z-ride.from.z)*pull;
  }
  if (progress<1) return;
  if (!ride.arriving) {
    member.floor = ride.destination;
    const {platform} = shaftStop(ride.shaft,member.floor);
    Object.assign(body,{x:platform.x,z:platform.z,velocityX:0,velocityZ:0,roll:0});
    member.charge = null;
    ride.arriving = true;
    ride.time = 0;
    return;
  }
  member.state = 'play';
  member.beam = null;
  asMember(member,()=>notice(()=>t(activeDeck().name)+' · '+t('Schacht {shaft}',{shaft:ride.shaft.label})));
}

function beginArenaDuel(target) {
  const member = memberOf(player);
  if (target.retreatUntil===Infinity) return;
  target.retreatUntil = Infinity;
  target.attacking = false;
  member.duel = {target,since:missionTime};
  member.state = 'duel';
  Object.assign(member.body,{bound:true,velocityX:0,velocityZ:0,roll:0});
  if (member===arena.me) arena.later.push(()=>openDuel(target));
  else member.link.send({c:'duel',id:foeId(target),type:target.type});
}

function releaseDuel(member) {
  const target = member.duel?.target;
  member.duel = null;
  member.body.bound = false;
  if (target) target.retreatUntil = 0;
  return target;
}

// Runs in the context of the player who fought.
function finishArenaDuel(member, {won,summary,flee}) {
  if (member.state!=='duel') return;
  const target = releaseDuel(member);
  member.state = 'play';
  if (!foes().includes(target)) return;
  if (flee) {
    Object.assign(target,{retreatUntil:missionTime+1,attacking:false,lastKnown:null,route:null,searchUntil:missionTime});
    provoke(target,player);
    notice(()=>t('Flucht gelungen. Du hast eine Sekunde Vorsprung.'));
  } else settleDuel(target,Boolean(won),String(summary).slice(0,12));
}

function pilotDown(body) {
  const member = memberOf(body);
  if (!present(member)) return;
  releaseDuel(member);
  cancelRepair(body);
  body.hp = 0;
  body.zap = null;
  member.beam = null;
  member.lives--;
  member.state = member.lives>0 ? 'down' : 'out';
  member.until = missionTime+RESPAWN_TIME;
  if (member===arena.me) arena.later.push(closeDialogs);
  announce(()=>member.lives>0 ? t('{name} verliert einen Droiden.',{name:member.name}) :
    t('{name} ist ausgeschieden.',{name:member.name}));
  if (arena.members.every(other=>other.state==='out')) endArena({win:false});
}

function dropMember(id) {
  const member = arena?.members.find(other=>other.id===id);
  if (!member) return;
  releaseDuel(member);
  cancelRepair(member.body);
  arena.members.splice(arena.members.indexOf(member),1);
  sendCrew();
  announce(()=>t('{name} hat die Runde verlassen.',{name:member.name}));
  if (!arena.over && arena.members.every(other=>other.state==='out')) endArena({win:false});
}

function endArena({win, winner = null}) {
  if (arena.over) return;
  arena.over = true;
  const result = {c:'end',win,id:winner?.id ?? null,slot:winner?.slot ?? null,name:winner?.custom};
  arena.later.push(()=>{
    for (const member of arena.members) member.link?.send(result);
    showArenaEnd(result);
  });
}

// Everything a player asks for arrives here, no matter on which computer it was pressed.
function perform(member, message) {
  if (arena.over || !present(member) && message.c!=='watch') return;
  const {c} = message;
  if (c==='watch') {
    member.watch = String(message.id);
    return;
  }
  if (c==='shaft') {
    const shaft = ship.shafts[message.shaft];
    if (shaft) setShaftEnabled(shaft,Boolean(message.on));
    return;
  }
  asMember(member,()=>{
    if (c==='duel') finishArenaDuel(member,message);
    if (member.state!=='play') return;
    if (c==='zap') startTransfer();
    if (c==='repair') toggleRepair();
    if (c==='mine') dropMine();
    if (c==='search') {
      const item = activeDeck().furniture[message.item];
      if (item && furnitureNames[item.kind] && !searchedItems.has(item) &&
        Math.abs(player.x-item.x)<item.w/2+1.7 && Math.abs(player.z-item.z)<item.d/2+1.7) {
        searchFurniture(item);
        shareLoot(member,item.part);
      }
    }
    if (c==='core' && deckIndex===coreFloor(ship) && foundParts.size===partKinds.length &&
      distance(player,localConsole(player).fixture)<2.2) endArena({win:true,winner:member});
    if (c==='lift') {
      const shaft = ship.shafts[message.shaft];
      const destination = message.to;
      if (!shaft || nearbyShaft()!==shaft || destination===deckIndex || !stopEnabled(shaft,deckIndex) || !stopEnabled(shaft,destination)) return;
      followLift(shaft,destination);
      cancelRepair(player);
      revealDroid(player);
      player.zap = null;
      member.state = 'beam';
      member.beam = {shaft,destination,arriving:false,time:0,from:{x:player.x,z:player.z}};
    }
  });
  flushLater();
}

function shareLoot(finder, newest) {
  for (const member of arena.versus ? [finder] : arena.members) {
    if (member===arena.me) arena.later.push(()=>{ if (newest) showParts(newest); });
    else member.link.send({c:'loot',found:[...member.found],searched:[...member.searched].map(itemKey),newest});
  }
}

function viaHost(message) {
  if (!arena || audience) return false;
  if (arena.host) {
    perform(arena.me,message);
    syncView();
  } else arena.link.send(message);
  return true;
}

let foeCounter = 0;
const foeId = foe => foe.id ??= ++foeCounter;
const round2 = value => Math.round(value*100)/100;
const round3 = value => Math.round(value*1000)/1000;
const flags = (...values) => values.reduce((sum,value,index)=>sum+(value ? 1<<index : 0),0);

function snapshotFor(member) {
  const view = viewedBy(member);
  const deck = ship.decks[view.floor];
  return {
    t:round3(missionTime),v:view.id,f:view.floor,
    s:ship.shafts.reduce((sum,shaft,index)=>sum+(disabledShafts.has(shaft) ? 2**index : 0),0),
    q:[statistics.destroyed,statistics.captured,statistics.rejected],
    k:member.ack,
    m:arena.members.map(({id,floor,state:phase,lives,body,charge,until})=>[id,floor,pilotStates.indexOf(phase),lives,body.type,
      round3(body.x),round3(body.z),round2(body.heading),round2(body.hull),round2(body.hp),round2(body.coreHp),
      body.hostExpiresAt===null ? -1 : round2(body.hostExpiresAt),body.batteryBonus,round2(body.fade),
      flags(body.cloaked,body.zap,body.zap?.target,body.bound),round2(body.slipUntil),round2(charge?.until ?? 0),
      round2(body.repair?.readyAt ?? 0),body.minesPlaced,round2(body.mineReadyAt),round2(until ?? 0)]),
    d:deck.foes.map(foe=>[foeId(foe),foe.type,round2(foe.x),round2(foe.z),round2(foe.heading),round2(foe.hp),round2(dissolved(foe)),
      flags(foe.attacking,foe.cloaked,missionTime<foe.retreatUntil,missionTime<foe.fleeUntil,missionTime<foe.trayBack,alarmed(foe))]),
    b:deck.blasts.map(({x,z,until,duration,strike,reach,friendly,parcel})=>[round2(x),round2(z),round3(until),duration ?? 0,
      strike===undefined ? null : round2(strike),reach ?? 0,flags(friendly,parcel)]),
    i:deck.mines.map(({x,z,friendly,parcel,armAt,fuse})=>[round2(x),round2(z),flags(friendly,parcel),round2(armAt),round2(fuse ?? 0)]),
    w:deck.wrecks.map(({body,x,z,repairer})=>[body.type,round2(x),round2(z),round2(repairer?.repair?.readyAt ?? 0)]),
    p:deck.puddles.map(({x,z,until})=>[round2(x),round2(z),round2(until)]),
    h:liveDeck(view.floor).shots.map(({x,z,angle,friendly,tray})=>[round2(x),round2(z),round3(angle),flags(friendly,tray)])
  };
}

// The ship map also shows the droids on all other decks. This changes rarely, so it is sent separately.
function shareCensus() {
  const census = JSON.stringify(ship.decks.map(deck=>deck.foes.map(foe=>[foe.type,deckSection(deck,foe)])));
  for (const member of arena.members) {
    if (!member.link || member.census===census) continue;
    member.census = census;
    member.link.send({c:'census',decks:JSON.parse(census)});
  }
}

function receiveInput(member, [seq,mask,yaw,pointer,aim]) {
  if (!(seq>member.seq) || !Number.isFinite(yaw)) return;
  member.seq = seq;
  const {x,z,heading,hull} = member.body;
  member.ack = [seq,round3(x),round3(z),round3(heading),round3(hull)];
  member.input = {keys:new Set(inputKeys.filter((_,index)=>mask & 1<<index)),yaw,pointer:Boolean(pointer),
    aim:Number.isFinite(aim) ? aim : null};
}

function flushLater() {
  while (arena?.later.length) arena.later.shift()();
}

function tickHostArena(now) {
  const passed = clamp((now-arena.last)/1000,0,.3);
  arena.last = now;
  if (arena.over) {
    flushLater();
    return;
  }
  arena.me.input = pilotInput();
  const steps = Math.ceil(passed/.034);
  for (let step=0; step<steps && !arena.over; step++) hostStep(passed/steps);
  if (now-arena.countedAt>=300) {
    arena.countedAt = now;
    shareCensus();
  }
  if (now-arena.sentAt>=SNAPSHOT_TIME*1000-4) {
    arena.sentAt = now;
    for (const member of arena.members) member.link?.sendFast(snapshotFor(member));
  }
  syncView();
  flushLater();
  if (arena) refreshArena(passed);
}

// ---------------------------------------------------------------- Guest

function enterArena(message, link) {
  const vessel = ships[message.ship];
  if (!vessel) return;
  ship = vessel;
  arena = null;
  player = soloPlayer;
  resetRun();
  for (const deck of ship.decks) {
    delete deck.live;
    for (const item of deck.furniture) item.part = null;
  }
  for (const [key,kind] of message.parts) if (itemAt(key) && circuitParts[kind]) itemAt(key).part = kind;
  arena = {host:false,versus:message.versus,link,members:[],later:[],last:performance.now(),frames:[],history:[],seq:0,sentAt:0,
    pressed:0,census:[],foes:new Map(),id:message.you,arrival:performance.now()};
  updateCrew(message.crew);
  takeLoot(message);
  resume();
  notice(ship.name+' · '+arenaGoal());
}

function updateCrew(list) {
  arena.members = list.slice(0,PILOT_COLORS.length).map(([id,slot,name,code])=>{
    const lang = languageCode(code);
    const custom = cleanName(name);
    const known = arena.members.find(member=>member.id===id);
    if (known) return Object.assign(known,{custom});
    const body = freshPilot({paint:PILOT_COLORS[slot] ?? PILOT_COLORS[0]},ship.decks[ship.start].spawn ?? {x:-8.5,z:-6.5});
    body.fade = 0;
    return {id,slot,custom,lang,get name() { return this.custom || playerLabel(slot); },color:body.paint,body,floor:ship.start,state:'play',lives:ARENA_LIVES};
  });
  arena.me = arena.members.find(member=>member.id===arena.id);
  if (!arena.members.some(member=>member.body===player)) player = arena.me.body;
}

function takeLoot({found,searched,newest}) {
  foundParts = new Set(found.filter(kind=>circuitParts[kind]));
  searchedItems = new Set(searched.map(itemAt).filter(Boolean));
  showParts(newest ?? null);
}

function receiveFrame(frame) {
  const newest = arena.frames.at(-1);
  if (newest && frame.t<=newest.t) return;
  arena.frames.push(frame);
  if (arena.frames.length>12) arena.frames.shift();
  arena.arrival = performance.now();
  const own = frame.m.find(([id])=>id===arena.id);
  if (own) reconcile(frame,own);
}

// Compares where the host saw us when a certain key press arrived with where we thought we were.
function reconcile(frame, own) {
  const {body} = arena.me;
  const phase = pilotStates[own[2]];
  const changed = body.type!==own[4] || arena.me.floor!==own[1] || arena.me.state!==phase;
  if (arena.me.state!=='out' && !present({state:phase})) arena.later.push(closeDialogs);
  applyPilot(arena.me,own);
  // Slipping is not predicted, the host shows it.
  body.slipUntil = -1;
  arena.predicting = phase==='play' && own[15]<=frame.t;
  if (changed || !arena.predicting) {
    [,,,,,body.x,body.z,body.heading,body.hull] = own;
    if (changed) body.velocityX = body.velocityZ = body.roll = 0;
    arena.history = [];
    return;
  }
  if (!frame.k) return;
  const [seq,x,z,heading,hull] = frame.k;
  const at = arena.history.findIndex(entry=>entry.seq===seq);
  if (at<0) return;
  const past = arena.history[at];
  arena.history.splice(0,at+1);
  const gap = {x:x-past.x,z:z-past.z};
  const share = Math.hypot(gap.x,gap.z)>1.5 ? 1 : .2;
  const turned = angleDelta(past.heading,heading)*share, swung = angleDelta(past.hull,hull)*share;
  for (const spot of [body,...arena.history]) {
    spot.x += gap.x*share;
    spot.z += gap.z*share;
    spot.heading = angleDelta(0,spot.heading+turned);
    spot.hull = angleDelta(0,spot.hull+swung);
  }
}

function applyPilot(member, row) {
  const {body} = member;
  const [,floor,phase,lives,type,,,,,hp,coreHp,expires,bonus,fade,bits,slipUntil,charge,repair,placed,mineReady,until] = row;
  Object.assign(member,{floor,state:pilotStates[phase],lives,until,charge:charge ? {until:charge} : null});
  Object.assign(body,{type,hp,coreHp,hostExpiresAt:expires<0 ? null : expires,batteryBonus:bonus,fade,slipUntil,
    cloaked:Boolean(bits&1),zap:bits&2 ? {until:Infinity,target:Boolean(bits&4)} : null,bound:Boolean(bits&8),
    repair:repair ? {readyAt:repair} : null,minesPlaced:placed,mineReadyAt:mineReady});
}

function glide(body, from, to, part) {
  const {x,z} = body;
  const far = Math.hypot(to[0]-from[0],to[1]-from[1])>2;
  const share = far ? Math.round(part) : part;
  body.x = from[0]+(to[0]-from[0])*share;
  body.z = from[1]+(to[1]-from[1])*share;
  body.heading = angleDelta(0,from[2]+angleDelta(from[2],to[2])*share);
  if (to.length>3) body.hull = angleDelta(0,from[3]+angleDelta(from[3],to[3])*share);
  const facing = body.hull ?? body.heading;
  if (!far) noteTravel(body,x,z,Math.sin(facing)*(body.x-x)+Math.cos(facing)*(body.z-z)<0 ? -1 : 1);
}

function applyFrames() {
  const {frames} = arena;
  let index = frames.findLastIndex(frame=>frame.t<=missionTime);
  if (index<0) index = 0;
  const a = frames[index], b = frames[index+1] ?? a;
  const part = b===a ? 0 : clamp((missionTime-a.t)/(b.t-a.t),0,1);
  const view = arena.members.find(member=>member.id===a.v) ?? arena.me;
  if (arena.me.state!=='out') player = arena.me.body;
  else player = view.body;
  const floor = arena.me.state!=='out' ? arena.me.floor : a.f;
  if (floor!==deckIndex) {
    deckIndex = floor;
    resetDeck();
  }
  const newest = frames.at(-1);
  for (const row of a.m) {
    const member = arena.members.find(other=>other.id===row[0]);
    if (!member || member===arena.me) continue;
    const next = b.m.find(([id])=>id===row[0]) ?? row;
    applyPilot(member,row);
    glide(member.body,row.slice(5,9),next.slice(5,9),row[1]===next[1] ? part : 0);
  }
  if (!arena.predicting) {
    const row = newest.m.find(([id])=>id===arena.id);
    if (row) glide(arena.me.body,row.slice(5,9),row.slice(5,9),0);
  }
  const player_ = arena.members.find(member=>member.body===player);
  chargeSession = player_?.charge ?? null;
  ship.shafts.forEach((shaft,position)=>setShaftEnabled(shaft,Math.floor(newest.s/2**position)%2===0));
  [statistics.destroyed,statistics.captured,statistics.rejected] = newest.q;
  ship.decks.forEach((deck,position)=>{
    if (position!==deckIndex) deck.foes = arena.census[position] ?? [];
  });
  const deck = activeDeck();
  // Right after a lift ride the older frames still show the other deck.
  if (a.f!==deckIndex) {
    deck.foes = [];
    deck.blasts = deck.mines = deck.wrecks = deck.puddles = [];
    shots = [];
    return;
  }
  deck.foes = a.d.map(row=>{
    const [id,type,x,z,heading,hp,fade,bits] = row;
    let foe = arena.foes.get(id);
    if (!foe) {
      foe = resetDroidBehavior({id,home:0,x,z,heading});
      arena.foes.set(id,foe);
    }
    const next = b.f===a.f && b.d.find(other=>other[0]===id) || row;
    Object.assign(foe,{type,hp,fade,attacking:Boolean(bits&1),cloaked:Boolean(bits&2),retreatUntil:bits&4 ? Infinity : 0,
      fleeUntil:bits&8 ? Infinity : 0,trayBack:bits&16 ? Infinity : 0,alarm:Boolean(bits&32)});
    glide(foe,[x,z,heading],next.slice(2,5),part);
    return foe;
  });
  deck.blasts = a.b.map(([x,z,until,duration,strike,reach,bits])=>({x,z,until,duration:duration || undefined,
    strike:strike ?? undefined,reach,friendly:Boolean(bits&1),parcel:Boolean(bits&2)})).filter(blast=>blast.until>missionTime);
  deck.mines = a.i.map(([x,z,bits,armAt,fuse])=>({x,z,friendly:Boolean(bits&1),parcel:Boolean(bits&2),armAt,fuse}));
  deck.wrecks = a.w.map(([type,x,z,readyAt])=>({body:{type},x,z,repairer:readyAt ? {repair:{readyAt}} : null}));
  deck.puddles = a.p.map(([x,z,until])=>({x,z,until})).filter(puddle=>puddle.until>missionTime);
  shots = a.h.map(([x,z,angle,bits])=>{
    const shot = {x,z,angle,friendly:Boolean(bits&1),tray:Boolean(bits&2)};
    const ahead = shotSpeed(shot)*clamp(missionTime-a.t,0,.12);
    shot.x += Math.sin(angle)*ahead;
    shot.z += Math.cos(angle)*ahead;
    return shot;
  }).filter(shot=>!blocked(shot.x,shot.z,.04));
}

function tickGuestArena(now) {
  const passed = clamp((now-arena.last)/1000,0,.3);
  arena.last = now;
  if (arena.over || !arena.frames.length) {
    flushLater();
    return;
  }
  const aimed = arena.frames.at(-1).t+Math.min(.25,(now-arena.arrival)/1000)-VIEW_DELAY;
  const drift = aimed-(missionTime+passed);
  missionTime = Math.abs(drift)>.5 ? aimed : missionTime+passed+drift*.1;
  applyFrames();
  const steps = Math.max(1,Math.ceil(passed/.034));
  const input = pilotInput();
  for (let step=0; step<steps; step++) {
    tickDoors(passed/steps);
    if (arena.predicting) steerPilot(passed/steps,input);
  }
  inputKeys.forEach((key,index)=>{ if (keys.has(key)) arena.pressed |= 1<<index; });
  if (now-arena.sentAt>=30) {
    arena.sentAt = now;
    const {x,z,heading,hull} = arena.me.body;
    const seq = ++arena.seq;
    // A short tap on the fire button must not get lost between two messages.
    const held = inputKeys.reduce((mask,key,index)=>mask|(keys.has(key) ? 1<<index : 0),0) | arena.pressed & 16;
    arena.pressed = 0;
    arena.history.push({seq,x,z,heading,hull});
    if (arena.history.length>90) arena.history.shift();
    arena.link.sendFast([seq,held,round3(input.yaw),Number(input.pointer),input.aim===null ? null : round3(input.aim)]);
  }
  flushLater();
  if (arena) refreshArena(passed);
}

function guestMessage(message) {
  const {c} = message;
  if (c==='note') notice(String(message.text));
  if (c==='crew') updateCrew(message.crew);
  if (c==='census') arena.census = message.decks.map(list=>list.filter(([type])=>levels[type])
    .map(([type,side])=>({type,x:side ? 99 : -99,z:side ? 99 : -99})));
  if (c==='loot') takeLoot(message);
  if (c==='duel' && levels[message.type]) {
    openDuel(arena.foes.get(message.id) ?? resetDroidBehavior({type:message.type,home:0,x:player.x,z:player.z,heading:0}));
  }
  if (c==='end') {
    arena.over = true;
    showArenaEnd(message);
  }
}

// ---------------------------------------------------------------- Both sides

function tickArena(now) {
  if (arena.host) tickHostArena(now);
  else tickGuestArena(now);
}

function refreshArena(dt) {
  if (noticeTime>0 && (noticeTime-=dt)<=0) $('#notice').textContent = '';
  hud();
  updateContext();
  updateSquad();
}

function closeDialogs() {
  if (!['lift','console','duel','duel-result'].includes(state)) return;
  duel = null;
  resume();
}

function arenaEvent() {
  const {me} = arena;
  if (me.state==='down') return {label:t('Neuer Droide in {seconds} s',{seconds:Math.max(0,Math.ceil(me.until-missionTime))})};
  if (me.state!=='out') return null;
  const alive = arena.members.filter(member=>member.state!=='out');
  const at = alive.findIndex(member=>member.body===player);
  if (at<0) return null;
  const label = t('Du schaust {name} zu',{name:alive[at].name});
  if (alive.length<2) return {label};
  return {label:label+' · '+t('nächster Spieler'),action:()=>viaHost({c:'watch',id:alive[(at+1)%alive.length].id})};
}

function updateSquad() {
  const list = $('#squad');
  const rows = [...arena.members].sort((a,b)=>a.slot-b.slot).map(member=>({own:member===arena.me,lang:member.lang,color:member.color,out:member.state==='out',
    text:member.name+(member===arena.me ? ' ('+t('du')+')' : '')+' '+'●'.repeat(member.lives)+'○'.repeat(ARENA_LIVES-member.lives)+' · '+
      (member.state==='out' ? t('ausgeschieden') : t('Deck')+' '+(member.floor+1))}));
  const signature = JSON.stringify(rows);
  if (list.dataset.rows===signature) return;
  list.dataset.rows = signature;
  list.hidden = false;
  list.replaceChildren(...rows.map(({own,lang,color,out,text})=>{
    const row = document.createElement('li');
    row.style.color = color;
    row.classList.toggle('out',out);
    if (own) {
      const button = dialogButton(text,showNameDialog,row);
      button.title = t('Name ändern');
      button.tabIndex = -1;
      button.addEventListener('mousedown',event=>event.preventDefault());
    } else row.textContent = text;
    row.prepend(flagIcon(lang));
    return row;
  }));
}

function updateNameTags(matrix, {x:left,y:top,w:width,h:height}) {
  const tags = $('#name-tags');
  Object.assign(tags.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
  const shown = state==='play' ? mates().filter(({body})=>canSeeDroid(player,body)) : [];
  while (tags.children.length>shown.length) tags.lastChild.remove();
  while (tags.children.length<shown.length) tags.append(document.createElement('span'));
  shown.forEach(({name,color,body},index)=>{
    const point = [body.x,droidModelHeights.get(levelOf(body).level)+droidHoverHeight(body)+.35,body.z,1];
    const [x,y,,w] = [0,1,2,3].map(row=>point.reduce((sum,value,column)=>sum+value*matrix[column*4+row],0));
    const tag = tags.children[index];
    if (tag.textContent!==name) tag.textContent = name;
    tag.style.color = color;
    tag.hidden = w<=0;
    tag.style.transform = 'translate('+(x/w+1)*width/2+'px,'+(1-y/w)*height/2+'px) translate(-50%,-100%)';
  });
}

function showArenaEnd({win,id,slot,name}) {
  const winner = id===null ? null : cleanName(name) || playerLabel(slot);
  duel = null;
  const mine = id===arena.me.id;
  show('end',!win ? t('Signal verloren') : arena.versus ? t(mine ? 'Du hast gewonnen' : '{name} hat gewonnen',{name:winner}) : t('Raumschiff gesichert'));
  paragraph(!win ? t('Alle Spieler sind ausgeschieden.') : winner ? t('{name} steuert den Hauptcomputer der {ship}.',{name:winner,ship:ship.name}) :
    t('Alle Decks der {ship} sind gesichert.',{ship:ship.name}));
  if (arena.host) dialogButton(t('Neue Runde mit allen'),backToRoom).className = 'primary';
  else paragraph(t('Der Gastgeber kann eine neue Runde mit allen starten.'));
  dialogButton(t('Runde verlassen'),()=>leaveRound());
}

function closeArena() {
  if (!arena) return;
  for (const deck of ship.decks) delete deck.live;
  arena = null;
  player = soloPlayer;
  $('#squad').hidden = true;
  $('#squad').dataset.rows = '';
  $('#name-tags').replaceChildren();
  $('#context').hidden = true;
  resetRun();
}
