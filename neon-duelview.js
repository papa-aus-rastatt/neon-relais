'use strict';

// The circuit duel: window, board and animation.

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
  provoke(game.target,player);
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
