'use strict';

// Second way to win: find five computer boards in the furniture and take over the main computer.
// Every board is drawn on 64 x 48 units: base, golden edge contacts, then its own chips.
const circuitParts = {
  cpu:{name:'Prozessor',color:'#4fd08b',
    art:'<path class="trace" d="M8 12h12M8 20h12M8 28h12M44 12h12M44 20h12M44 28h12M26 4v6M32 4v6M38 4v6"/><rect class="chip" x="20" y="9" width="24" height="24" rx="2"/><rect class="metal" x="25" y="14" width="14" height="14" rx="1"/><path class="line" d="M29 18h6v6h-6z"/>'},
  memory:{name:'Speicherbank',color:'#5aa2f2',
    art:'<path class="trace" d="M6 33h52M12 27v6M25 27v6M38 27v6M51 27v6"/><rect class="chip" x="7" y="8" width="10" height="19" rx="1"/><rect class="chip" x="20" y="8" width="10" height="19" rx="1"/><rect class="chip" x="33" y="8" width="10" height="19" rx="1"/><rect class="chip" x="46" y="8" width="10" height="19" rx="1"/><path class="line" d="M9 12h6M22 12h6M35 12h6M48 12h6"/>'},
  power:{name:'Netzteil',color:'#f0a63c',
    art:'<path class="trace" d="M20 13h10v18H20M46 32v3M52 32v3"/><circle class="metal" cx="13" cy="13" r="6.5"/><circle class="metal" cx="13" cy="29" r="6.5"/><path class="line" d="M10 13h6M10 29h6"/><rect class="chip" x="33" y="8" width="23" height="24" rx="2"/><path class="bolt" d="M46 10l-7 11h5l-2 9 8-12h-5z"/>'},
  radio:{name:'Funkmodul',color:'#b28bff',
    art:'<path class="trace" d="M8 32h10V22h8M36 32h20"/><rect class="chip" x="24" y="18" width="14" height="14" rx="2"/><circle class="light" cx="31" cy="25" r="3"/><path class="wave" d="M42 28a5 5 0 0 0 0-8M46 32a11 11 0 0 0 0-16M50 36a17 17 0 0 0 0-24"/><path class="line" d="M10 8v14M10 8l-4 5M10 8l4 5"/>'},
  key:{name:'Schlüsselchip',color:'#ff7f8f',
    art:'<path class="trace" d="M6 10h10l6 6M6 32h10l6-6M58 10H48l-6 6M58 32H48l-6-6"/><circle class="metal" cx="32" cy="21" r="13"/><circle class="chip" cx="32" cy="21" r="10"/><circle class="light" cx="32" cy="17.5" r="3.6"/><path class="light" d="M30.4 19h3.2l1.6 8h-6.4z"/>'}
};
const partKinds = Object.keys(circuitParts);
let foundParts = new Set();
let searchedItems = new Set();
const furnitureNames = {cabinet:'Schrank durchsuchen',cargo:'Fracht durchsuchen',console:'Konsole durchsuchen',
  table:'Tisch durchsuchen',machinery:'Maschine durchsuchen',reactor:'Reaktor durchsuchen'};
const searchable = deck => deck.furniture.filter(item=>furnitureNames[item.kind]);

const partIcon = kind => '<svg viewBox="0 0 64 48" aria-hidden="true"><path class="base" d="M4 1h56a3 3 0 0 1 3 3v34H1V4a3 3 0 0 1 3-3z"/>'+
  '<path class="contacts" d="M5 38v8M11 38v8M17 38v8M23 38v8M29 38v8M35 38v8M41 38v8M47 38v8M53 38v8M59 38v8"/>'+circuitParts[kind].art+'</svg>';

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
  foundParts = new Set();
  searchedItems = new Set();
  const spots = [];
  for (const [floor,deck] of ship.decks.entries()) {
    for (const item of searchable(deck)) {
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
  return searchable(deck).filter(item=>!searchedItems.has(item) && roomAt(item)===room).map(item=>({
    item,x:clamp(player.x,item.x-item.w/2,item.x+item.w/2),z:clamp(player.z,item.z-item.d/2,item.z+item.d/2)
  })).sort((a,b)=>distance(player,a)-distance(player,b))[0];
}

function searchFurniture(item) {
  if (searchedItems.has(item)) return;
  if (viaHost({c:'search',item:activeDeck().furniture.indexOf(item)})) return;
  searchedItems.add(item);
  if (item.part) {
    foundParts.add(item.part);
    if (!audience) showParts(item.part);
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
  return ship.decks.flatMap((deck,floor)=>searchable(deck).filter(item=>item.part && !searchedItems.has(item))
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
  const list = document.createElement('div');
  list.className = 'help-parts';
  for (const kind of partKinds) {
    const figure = document.createElement('figure');
    const name = document.createElement('figcaption');
    name.textContent = t(circuitParts[kind].name);
    figure.append(partSocket(kind,true),name);
    list.append(figure);
  }
  group.append(steps,list);
}

function takeOverCore() {
  if (viaHost({c:'core'})) return;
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
