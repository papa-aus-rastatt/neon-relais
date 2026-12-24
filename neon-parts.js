'use strict';

// Second way to win: find five circuit parts in the furniture and take over the main computer.
const circuitParts = {
  damp:{name:'Drossel',color:'#ffce83',effect:'Bremst die Abwehrimpulse des Hauptcomputers.',
    icon:'<path d="M2 16h9l3-8 6 16 6-16 6 16 3-8h11"/>'},
  coil:{name:'Spule',color:'#6fd3e8',effect:'Hält die Platine dauerhaft unter Strom.',
    icon:'<path d="M2 20h7c0-14 9-14 9 0 0-14 9-14 9 0 0-14 9-14 9 0h10"/>'},
  split:{name:'Teiler',color:'#b4e68b',effect:'Verteilt den Impuls auf alle Decks.',
    icon:'<path d="M2 16h16l10-9h18M18 16l10 9h18"/><circle cx="18" cy="16" r="3.5"/>'},
  join:{name:'Verbinder',color:'#c6abff',effect:'Bündelt die Signale beider Leiterbahnen.',
    icon:'<path d="M2 7h14M2 25h14M32 16h14"/><path d="M16 3v26h5c15 0 15-26 0-26z"/>'},
  invert:{name:'Umkehrer (Converter)',color:'#ff9aa8',effect:'Dreht die Steuerung der Droiden auf deine Seite.',
    icon:'<path d="M2 9h32l-6-6m6 6-6 6M46 23H14l6-6m-6 6 6 6"/>'}
};
const partKinds = Object.keys(circuitParts);
const foundParts = new Set();
const furnitureNames = {cabinet:'Schrank durchsuchen',cargo:'Fracht durchsuchen',console:'Konsole durchsuchen',
  table:'Tisch durchsuchen',machinery:'Maschine durchsuchen',reactor:'Reaktor durchsuchen'};
const searchable = deck => deck.furniture.filter(item=>furnitureNames[item.kind]);

const partIcon = kind => '<svg viewBox="0 0 48 32" aria-hidden="true">'+circuitParts[kind].icon+'</svg>';

function partSocket(kind, found) {
  const socket = document.createElement('span');
  socket.className = 'part-socket';
  socket.dataset.part = kind;
  socket.dataset.found = String(found);
  socket.style.setProperty('--part',circuitParts[kind].color);
  socket.innerHTML = partIcon(kind);
  socket.setAttribute('role','img');
  socket.setAttribute('aria-label',t(circuitParts[kind].name)+' · '+t(found ? 'gefunden' : 'fehlt'));
  return socket;
}

// The main computer stands on the floor farthest from the start.
const coreFloor = vessel => vessel.start < vessel.decks.length/2 ? vessel.decks.length-1 : 0;
const coreLocation = () => t('Stockwerk')+' '+(coreFloor(ship)+1)+' · '+t(ship.decks[coreFloor(ship)].name);

function hideParts() {
  foundParts.clear();
  const spots = [];
  for (const [floor,deck] of ship.decks.entries()) {
    for (const item of searchable(deck)) {
      item.searched = false;
      item.part = null;
      if (floor!==ship.start || roomAt(item,deck)!==deck.entryRoom) spots.push({item,floor,area:floor+'-'+deckSection(deck,item),order:Math.random()});
    }
  }
  spots.sort((a,b)=>a.order-b.order);
  // One part per floor. Small ships fall back to one per area, then to any furniture.
  const chosen = [];
  for (const differs of [(a,b)=>a.floor!==b.floor,(a,b)=>a.area!==b.area,(a,b)=>a.item!==b.item]) {
    for (const spot of spots) {
      if (chosen.length<partKinds.length && chosen.every(other=>differs(spot,other))) chosen.push(spot);
    }
  }
  partKinds.forEach((kind,index)=>{ chosen[index].item.part = kind; });
  showParts();
}

function showParts(newest = null) {
  $('#parts-sockets').replaceChildren(...partKinds.map(kind=>{
    const socket = partSocket(kind,foundParts.has(kind));
    socket.classList.toggle('new',kind===newest);
    return socket;
  }));
  $('#parts-goal').textContent = foundParts.size===partKinds.length ? t('Hauptcomputer')+': '+coreLocation() :
    t('Platinenteile {found}/{total}',{found:foundParts.size,total:partKinds.length});
  $('#parts').classList.toggle('complete',foundParts.size===partKinds.length);
}

function nearestFurniture() {
  const deck = activeDeck(), room = roomAt(player);
  return searchable(deck).filter(item=>!item.searched && roomAt(item)===room).map(item=>({
    item,x:clamp(player.x,item.x-item.w/2,item.x+item.w/2),z:clamp(player.z,item.z-item.d/2,item.z+item.d/2)
  })).sort((a,b)=>distance(player,a)-distance(player,b))[0];
}

function searchFurniture(item) {
  if (item.searched) return;
  item.searched = true;
  if (item.part) {
    foundParts.add(item.part);
    showParts(item.part);
    notice(foundParts.size===partKinds.length ? t('Alle Platinenteile gefunden! Bring sie zum Hauptcomputer: {place}.',{place:coreLocation()}) :
      t('Platinenteil gefunden: {part}. Noch {count}.',{part:t(circuitParts[item.part].name),count:partKinds.length-foundParts.size}));
  } else if (item.hasPack) {
    player.batteryBonus += BATTERY_PACK_TIME;
    if (player.hostExpiresAt !== null) player.hostExpiresAt += BATTERY_PACK_TIME;
    notice(t('Akkupack gefunden · +{seconds} s Wirtszeit.',{seconds:BATTERY_PACK_TIME}));
  } else notice(t('Hier ist nichts versteckt.'));
  hud();
}

// Areas that still hide a part, as they are numbered on the ship map.
function partSignals() {
  return ship.decks.flatMap((deck,floor)=>searchable(deck).filter(item=>item.part && !item.searched)
    .map(item=>deckSectionNumber(floor,deck,deckSection(deck,item))));
}

function consolePartsPanel(panel) {
  const board = document.createElement('div');
  board.className = 'parts-board';
  board.append(...partKinds.map(kind=>partSocket(kind,foundParts.has(kind))));
  panel.append(board);
  consoleRows(panel,[
    [t('Gefunden'),foundParts.size+' / '+partKinds.length],
    [t('Signale'),partSignals().join(', ') || '—'],
    [t('Hauptcomputer'),coreLocation()]
  ]);
  const hint = document.createElement('p');
  hint.textContent = t('Die Signale nennen die Deckbereiche, in deren Möbeln noch ein Teil versteckt ist.');
  panel.append(hint);
}

function partsHelp(group) {
  group.className = 'help-wide';
  const steps = document.createElement('ol');
  steps.className = 'help-steps';
  for (const step of [
    'Du sicherst das Schiff auf zwei Wegen: Schalte alle feindlichen Droiden aus oder übernimm sie. Oder finde die fünf Platinenteile und übernimm den Hauptcomputer.',
    'Im Bordcomputer nennt die Seite „Platine“ die Deckbereiche mit einem versteckten Teil und den Standort des Hauptcomputers.',
    'Geh dort nah an Schränke, Fracht, Tische, Konsolen und Maschinen und durchsuche sie mit E. Gefundene Teile erscheinen unten im Spielfeld.',
    'Bring alle fünf Teile zum leuchtenden Hauptcomputer und drücke E. Er schaltet alle feindlichen Droiden ab.'
  ]) {
    const item = document.createElement('li');
    item.textContent = controlText(t(step));
    steps.append(item);
  }
  const list = document.createElement('dl');
  list.className = 'help-parts';
  for (const kind of partKinds) {
    const name = document.createElement('dt');
    name.append(partSocket(kind,true),t(circuitParts[kind].name));
    const effect = document.createElement('dd');
    effect.textContent = t(circuitParts[kind].effect);
    list.append(name,effect);
  }
  group.append(steps,list);
}

function takeOverCore() {
  show('core',t('Hauptcomputer'));
  const board = document.createElement('div');
  board.className = 'parts-board core-board';
  partKinds.forEach((kind,index)=>{
    const socket = partSocket(kind,true);
    socket.style.animationDelay = index*.45+'s';
    board.append(socket);
  });
  modal.append(board);
  const status = paragraph(t('Die Platine wird eingesetzt …'));
  status.setAttribute('role','status');
  setTimeout(()=>{ if (state==='core') status.textContent = t('Zugriff erteilt. Alle Droiden werden abgeschaltet.'); },2600);
  setTimeout(()=>{
    if (state!=='core') return;
    for (const deck of ship.decks) deck.foes = [];
    hud();
    finish(true,true);
  },4000);
}
