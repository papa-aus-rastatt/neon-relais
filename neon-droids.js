'use strict';

const abilityLabels = {
  hunter: ['Hunter', 'Patrouilliert durch alle Räume des Decks.'],
  cloak: ['Tarner', 'Wird im Stillstand unsichtbar, bis er sich bewegt, feuert, getroffen wird oder du ihm sehr nahe kommst.'],
  technician: ['Techniker', 'Kann ausgeschaltete Fahrstuhlhalte am Bordcomputer reaktivieren und Ladestationen nutzen.'],
  miner: ['Miner', 'Kann insgesamt bis zu drei Annäherungsladungen legen.'],
  helper: ['Helfer', 'Kann einen Droiden am Wrack nach 30 Sekunden wieder instand setzen.']
};

const droidClassNames = [
  'Beeinflussung', 'Reinigung', 'Bedienung', 'Nachrichten', 'Reparatur',
  'Mannschaft', 'Bewachung', 'Kampf', 'Sicherheit', 'Kommando-Cyborg'
];

const levels = [
  {level:1, name:'Funke', hp:82, shield:0, speed:5.4, damage:21, reload:.36, color:'#71edca', drive:'Schwebefeld', hover:.15, abilities:[]},
  {level:145, name:'Späher', hp:92, shield:.10, speed:6.3, damage:24, reload:.34, color:'#d9ac68', drive:'Schwebefeld', hover:.19, abilities:['cloak']},
  {level:368, name:'Wächter', hp:116, shield:.25, speed:4.9, damage:47, reload:.53, color:'#ff9878', drive:'Ketten', abilities:['miner']},
  {level:640, name:'Bastion', hp:145, shield:.90, speed:4.2, damage:76, reload:.86, color:'#c4a0f4', drive:'Räder', abilities:['technician','helper']},
  {level:999, name:'Kommando', hp:172, shield:.45, speed:5.8, damage:180, reload:1.55, color:'#ff789f', drive:'Zweibein', abilities:['hunter','cloak','miner']},
  {
    level:683, name:'Sentinal', hp:134, shield:.35, speed:4.7, damage:95,
    reload:1.05, color:'#dcb559', abilities:[],
    technical:{class:'Droid', sensors:'visual', brain:'neutronic', armament:'Exterminator', drive:'Wheels'}
  },
  {level:123, name:'Relais', hp:88, shield:0.07, speed:6.1, damage:19, reload:0.49, color:'#749ff3', drive:'Schwebefeld', hover:0.22, abilities:[]},
  {level:207, name:'Puck', hp:94, shield:0.12, speed:5.6, damage:26, reload:0.55, color:'#af9f80', drive:'Schwebefeld', hover:0.26, abilities:[]},
  {level:296, name:'Kurier', hp:102, shield:0.13, speed:5.7, damage:30, reload:0.59, color:'#66c4ab', drive:'Monorad', abilities:[]},
  {level:302, name:'Greifer', hp:106, shield:0.18, speed:4.8, damage:36, reload:0.65, color:'#efac52', drive:'Schwebefeld', hover:0.18, abilities:[]},
  {level:415, name:'Motte', hp:104, shield:0.18, speed:6.0, damage:39, reload:0.63, color:'#d39cd6', drive:'Schwebefeld', hover:0.31, abilities:['cloak']},
  {level:476, name:'Dreifuß', hp:118, shield:0.23, speed:4.6, damage:51, reload:0.74, color:'#bfc96d', drive:'Dreibein', abilities:[]},
  {level:512, name:'Lotse', hp:122, shield:0.28, speed:5.2, damage:57, reload:0.76, color:'#abc8f1', drive:'Zweibein', abilities:['technician']},
  {level:612, name:'Lanze', hp:130, shield:0.26, speed:5.2, damage:68, reload:0.83, color:'#a1aabc', drive:'Zweibein', abilities:['hunter']},
  {level:614, name:'Kadett', hp:131, shield:0.29, speed:5.1, damage:65, reload:0.8, color:'#f3c677', drive:'Zweibein', abilities:['helper']},
  {level:729, name:'Raupe', hp:153, shield:0.55, speed:4.3, damage:96, reload:1.12, color:'#ba9b57', drive:'Ketten', abilities:['miner']},
  {level:734, name:'Kapsel', hp:137, shield:0.38, speed:5.3, damage:85, reload:0.97, color:'#a3c8c0', drive:'Schwebefeld', hover:0.23, abilities:['cloak']},
  {level:742, name:'Koloss', hp:164, shield:0.62, speed:4.1, damage:109, reload:1.25, color:'#958deb', drive:'Zweibein', abilities:['hunter']},
  {level:821, name:'Orbit', hp:148, shield:0.39, speed:5.4, damage:126, reload:1.3, color:'#f89d68', drive:'Schwebefeld', hover:0.34, abilities:['hunter']},
  {level:852, name:'Schatten', hp:143, shield:0.36, speed:6.2, damage:117, reload:1.12, color:'#9b8cb5', drive:'Schwebefeld', hover:0.39, abilities:['cloak']},
  {level:910, name:'Werkarm', hp:155, shield:0.49, speed:4.7, damage:121, reload:1.2, color:'#f2a574', drive:'Zweibein', abilities:['technician', 'helper']}
].map(model => ({
  ...model,
  droidClass: Math.floor(model.level / 100),
  intelligence: Math.max(1, Math.round(model.level / 10)),
  searchTime: 3 + model.level / 45,
  turnRate: 6.05 - model.speed * .68
}));

const REPAIR_TIME = 30;
const MINE_LIMIT = 3;
let missionTime = 0;
const staticNavigation = new WeakMap();

function hasAbility(body, ability) {
  return levelOf(body).abilities.includes(ability);
}

function resetDroidBehavior(body) {
  Object.assign(body, {
    lastKnown:null, searchUntil:0, route:null, transit:null, stillTime:0, cloaked:false,
    revealedUntil:0, patrolPause:0, patrolRoom:body.home, repair:null, retreatUntil:0
  });
  return body;
}

function revealDroid(body) {
  body.cloaked = false;
  body.stillTime = 0;
  body.revealedUntil = missionTime + .85;
}

function updateCloak(body, moved, dt) {
  if (!hasAbility(body,'cloak')) return;
  body.stillTime = moved ? 0 : body.stillTime + dt;
  body.cloaked = body.stillTime >= .7 && missionTime >= body.revealedUntil && !body.repair;
}

function canSeeDroid(observer, body) {
  return !body.cloaked || distance(observer,body) < 1.65;
}

function damageDroid(body,amount) {
  const pending = [[body,amount]];
  let lastBlast = 0, destroyedFoe = false;
  for (const [target,damage] of pending) {
    if (target.hp<=0) continue;
    target.hp = Math.max(0,target.hp-damage*(1-levelOf(target).shield));
    revealDroid(target);
    if (target.hp>0) continue;
    cancelRepair(target);
    lastBlast = droidBlast(target);
    if (target!==player) {
      removeFoe(target,false,false);
      destroyedFoe = true;
    }
    for (const neighbor of [player,...foes()]) {
      if (neighbor===target || neighbor.hp<=0) continue;
      const gap = distance(neighbor,target);
      if (gap<1.6 && visible(target,neighbor)) pending.push([neighbor,38*(1-gap/1.6)]);
    }
  }
  if (player.hp<=0) finishAfterBlast(false,lastBlast);
  else if (destroyedFoe && ship.decks.every(secured)) finishAfterBlast(true,lastBlast);
  else if (destroyedFoe) reportDeckProgress();
}

function canLayMine(body) {
  return hasAbility(body,'miner') && body.minesPlaced < MINE_LIMIT &&
    body.mineReadyAt <= missionTime && !activeDeck().mines.some(mine => distance(body,mine) < 1.5);
}

function layMine(body, friendly) {
  if (!canLayMine(body)) return false;
  body.minesPlaced++;
  body.mineReadyAt = missionTime + 4;
  activeDeck().mines.push({x:body.x,z:body.z, friendly, armAt:missionTime + .8});
  revealDroid(body);
  return true;
}

function tickMines() {
  const deck = activeDeck();
  deck.blasts = deck.blasts.filter(blast => blast.until > missionTime);
  for (let index = deck.mines.length - 1; index >= 0; index--) {
    const mine = deck.mines[index];
    if (missionTime < mine.armAt) continue;
    const opponents = mine.friendly ? [...foes()] : [player];
    if (!opponents.some(body => distance(body,mine) < .85)) continue;
    deck.mines.splice(index,1);
    deck.blasts.push({...mine,until:missionTime+.32});
    for (const body of opponents) {
      if (distance(body,mine) < 1.8 && visible(mine,body)) damageDroid(body,72);
      if (state !== 'play') return;
    }
  }
}

function cancelRepair(body) {
  if (!body.repair) return;
  body.repair.wreck.repairer = null;
  body.repair = null;
}

function beginRepair(body, wreck) {
  if (!hasAbility(body,'helper') || wreck.repairer || distance(body,wreck) >= 1.6) return false;
  cancelRepair(body);
  body.repair = {wreck, readyAt:missionTime + REPAIR_TIME};
  wreck.repairer = body;
  revealDroid(body);
  return true;
}

function tickRepair(body, interrupted) {
  const job = body.repair;
  if (!job) return false;
  if (interrupted || distance(body,job.wreck) >= 1.6 || !activeDeck().wrecks.includes(job.wreck)) {
    cancelRepair(body);
    return false;
  }
  if (missionTime < job.readyAt) return true;
  const {wreck} = job;
  const revived = wreck.body;
  cancelRepair(body);
  activeDeck().wrecks.splice(activeDeck().wrecks.indexOf(wreck),1);
  resetDroidBehavior(revived);
  Object.assign(revived,{x:wreck.x,z:wreck.z,hp:levelOf(revived).hp,cooldown:1.2,attacking:false});
  foes().push(revived);
  if (body === player) notice(t('{droid} wieder instand gesetzt.',{droid:t(levelOf(revived).name)}));
  return false;
}

function nearestWreck(body) {
  let nearest = null, gap = Infinity;
  for (const wreck of activeDeck().wrecks) {
    const range = distance(body,wreck);
    if (!wreck.repairer && range < gap) {
      nearest = wreck;
      gap = range;
    }
  }
  return nearest;
}

function navigationFor(deck) {
  if (staticNavigation.has(deck)) return staticNavigation.get(deck);
  const xLimit = (deck.halfWidth ?? 13)-1;
  const columns = xLimit*2+1, rows = 21;
  const obstacles = [...deck.walls, ...deck.furniture];
  const free = (x,z) => !obstacles.some(rect =>
    Math.abs(x-rect.x) < rect.w/2+.34 && Math.abs(z-rect.z) < rect.d/2+.34);
  const nodes = Array.from({length:columns*rows}, (_,index) => {
    const x = index % columns - xLimit;
    const z = Math.floor(index / columns) - 10;
    return {x,z,open:free(x,z)};
  });
  const result = {nodes, columns, rows, free};
  staticNavigation.set(deck,result);
  return result;
}

function clearDroidWalk(from, to, free) {
  const steps = Math.max(1,Math.ceil(distance(from,to)/.35));
  for (let step = 1; step <= steps; step++) {
    const t = step / steps;
    if (!free(from.x+(to.x-from.x)*t,from.z+(to.z-from.z)*t)) return false;
  }
  return true;
}

function droidRoute(from, to, deck) {
  const {nodes,columns,rows,free} = navigationFor(deck);
  if (clearDroidWalk(from,to,free)) return [to];

  function nearestNode(point, mustConnect) {
    let candidate = -1, best = Infinity;
    nodes.forEach((node,index) => {
      if (!node.open) return;
      const gap = distance(node,point);
      if (gap < best && (!mustConnect || clearDroidWalk(point,node,free))) {
        candidate = index;
        best = gap;
      }
    });
    return candidate;
  }

  const start = nearestNode(from,true);
  const goal = nearestNode(to,false);
  if (start < 0 || goal < 0) return [];
  const previous = new Int16Array(nodes.length).fill(-1);
  const queue = [start];
  previous[start] = start;
  for (let head = 0; head < queue.length && previous[goal] < 0; head++) {
    const index = queue[head];
    const column = index % columns, row = Math.floor(index/columns);
    const neighbors = [
      column > 0 ? index-1 : -1,
      column+1 < columns ? index+1 : -1,
      row > 0 ? index-columns : -1,
      row+1 < rows ? index+columns : -1
    ];
    for (const next of neighbors) {
      if (next < 0 || previous[next] >= 0 || !nodes[next].open || !clearDroidWalk(nodes[index],nodes[next],free)) continue;
      previous[next] = index;
      queue.push(next);
    }
  }
  if (previous[goal] < 0) return [];
  const route = [nodes[goal]];
  for (let at = goal; at !== start;) {
    at = previous[at];
    route.push(nodes[at]);
  }
  route.reverse();
  if (clearDroidWalk(nodes[goal],to,free)) route.push(to);
  return route;
}

function steerTo(foe, goal, dt, pace, stopAt = .28) {
  const model = levelOf(foe);
  const navigation = navigationFor(activeDeck());
  let waypoint = goal;
  if (!clearDroidWalk(foe,goal,navigation.free)) {
    if (!foe.route || missionTime >= foe.route.until || distance(foe.route.goal,goal) > 1.3) {
      foe.route = {goal:{x:goal.x,z:goal.z}, until:missionTime+.85, path:droidRoute(foe,goal,activeDeck())};
    }
    const route = foe.route.path;
    while (route.length && distance(foe,route[0]) < .29) route.shift();
    waypoint = route[0];
    if (!waypoint) return;
  } else {
    foe.route = null;
  }
  if (distance(foe,waypoint) < .03) return;
  const error = turn(foe,aimAt(foe,waypoint),model.turnRate * dt);
  if (error < .52 && distance(foe,goal) > stopAt) {
    const stride = Math.min(model.speed*pace*dt,distance(foe,waypoint));
    move(foe,Math.sin(foe.heading)*stride,Math.cos(foe.heading)*stride);
  }
}

function nextPatrolGoal(foe) {
  const {zones,divideAt} = activeDeck();
  const patrol = zones[foe.patrolRoom].patrol;
  const goal = patrol[foe.waypoint % patrol.length];
  if (distance(foe,goal) < .45) {
    foe.waypoint = (foe.waypoint+1)%patrol.length;
    if (!foe.waypoint && hasAbility(foe,'hunter')) {
      do {
        foe.patrolRoom = (foe.patrolRoom+1)%zones.length;
      } while (divideAt !== undefined &&
        (zones[foe.patrolRoom].z>divideAt) !== (foe.z>divideAt));
    }
    if (hasAbility(foe,'cloak')) foe.patrolPause = missionTime + 1.45;
  }
  return goal;
}

function useDroidDevices(foe, dt) {
  if (!hasAbility(foe,'technician')) return false;
  const station = chargerOnDeck();
  const model = levelOf(foe);
  if (station && foe.hp < model.hp*.45) {
    if (distance(foe,station) < 1.6) foe.hp = model.hp;
    else steerTo(foe,station,dt,.52,1.4);
    return true;
  }
  const offline = shaftsAt(deckIndex).find(shaft => !stopEnabled(shaft,deckIndex));
  if (!offline) return false;
  const {fixture,access} = localConsole(foe);
  if (distance(foe,fixture) < 1.6) setShaftEnabled(offline,true);
  else steerTo(foe,access,dt,.52);
  return true;
}

function tickDroids(dt) {
  for (const foe of [...foes()]) {
    if (missionTime<foe.retreatUntil) continue;
    const model = levelOf(foe);
    const before = {x:foe.x,z:foe.z};
    foe.cooldown -= dt;
    foe.attacking = seesPlayer(foe);
    if (foe.attacking) {
      foe.transit = null;
      foe.lastKnown = {x:player.x,z:player.z};
      foe.searchUntil = missionTime + model.searchTime;
    }
    if (!tickRepair(foe,foe.attacking)) {
      if (foe.attacking) {
        steerTo(foe,player,dt,.61,2.4);
        const heading = aimAt(foe,player);
        if (Math.abs(angleDelta(foe.heading,heading)) < .15 && seesPlayer(foe)) fire(foe,false);
        const range = distance(foe,player);
        if (range > 2.8 && range < 6.0) layMine(foe,false);
      } else if (foe.lastKnown && missionTime < foe.searchUntil) {
        if (distance(foe,foe.lastKnown) > .45) steerTo(foe,foe.lastKnown,dt,.58);
        else if (hasAbility(foe,'hunter')) steerTo(foe,nextPatrolGoal(foe),dt,.54);
        else turn(foe,foe.heading+1,model.turnRate * dt*.65);
      } else if (!useDroidDevices(foe,dt)) {
        const wreck = hasAbility(foe,'helper') ? nearestWreck(foe) : null;
        if (wreck) {
          if (!beginRepair(foe,wreck)) steerTo(foe,wreck,dt,.49,1.3);
        } else if (missionTime >= foe.patrolPause) {
          steerTo(foe,nextPatrolGoal(foe),dt,hasAbility(foe,'hunter') ? .56 : .39);
        }
      }
    }
    updateCloak(foe,distance(before,foe) > .001,dt);
  }
}

function followLift(shaft, destination) {
  const {platform,exit} = shaftStop(shaft);
  for (const foe of foes()) {
    if (levelOf(foe).level < 500) continue;
    const aware = seesPlayer(foe) || (foe.lastKnown && missionTime < foe.searchUntil &&
      distance(foe.lastKnown,platform) < 3.2);
    if (!aware) continue;
    const path = droidRoute(foe,exit,activeDeck());
    if (!path.length) continue;
    let length = distance(foe,path[0]);
    for (let index = 1; index < path.length; index++) length += distance(path[index-1],path[index]);
    cancelRepair(foe);
    foe.transit = {shaft,destination,readyAt:missionTime + 2.2 + length/(levelOf(foe).speed*.62)};
  }
}

function tickDroidTransit() {
  for (const [source, deck] of ship.decks.entries()) {
    for (let index = deck.foes.length - 1; index >= 0; index--) {
      const foe = deck.foes[index];
      const plan = foe.transit;
      if (!plan || plan.readyAt > missionTime) continue;
      foe.transit = null;
      if (!stopEnabled(plan.shaft,source) || !stopEnabled(plan.shaft,plan.destination)) continue;
      const destination = ship.decks[plan.destination];
      deck.foes.splice(index,1);
      const {exit} = shaftStop(plan.shaft,plan.destination);
      const room = roomAt(exit,destination);
      Object.assign(foe, exit, {
        home:room, patrolRoom:room, route:null, waypoint:0,
        lastKnown:{...exit}, searchUntil:missionTime+levelOf(foe).searchTime,
        attacking:false, cloaked:false, cooldown:1
      });
      destination.foes.push(foe);
      if (deckIndex === plan.destination) notice(t('{droid} folgt durch Schacht {shaft}.',{droid:t(levelOf(foe).name),shaft:plan.shaft.label}));
    }
  }
}
