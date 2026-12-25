'use strict';

// The circuit duel: rules and opponent.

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
  direct: {name:'Leitung'},
  damp: {name:'Drossel'},
  coil: {name:'Spule'},
  split: {name:'Teiler'},
  join: {name:'Verbinder'},
  invert: {name:'Umkehrer (Converter)'},
  open: {name:'Blindkontakt'}
};
// One drawing per component for the duel and the help. The current enters on the left, half is the
// distance from the middle to the wires.
const componentArt = {
  damp:{color:'#ffce83',half:24,path:'M-24 0h9l4-10 7 20 7-20 7 20 4-10h10'},
  coil:{color:'#6fd3e8',half:24,path:'M-24 0h6c0-15 10-15 10 0 0-15 10-15 10 0 0-15 10-15 10 0h12'},
  split:{color:'#b4e68b',half:5,path:'M5 0a5 5 0 1 1-10 0a5 5 0 1 1 10 0'},
  join:{color:'#c6abff',half:13,path:'M-13-19v38h7c25 0 25-38 0-38z'},
  invert:{color:'#ff9aa8',half:20,path:'M-18-7h36l-7-7M18 7h-36l7 7'},
  open:{color:'#8798a1',half:0,path:'M0-10v20'}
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
