'use strict';

// The ship computer with its maps, droid library and lift control.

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
