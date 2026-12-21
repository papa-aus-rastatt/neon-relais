'use strict';

const hullProfiles = {
  lab: [[48,108],[128,86],[194,47],[247,35],[484,35],[530,60],[669,60],[718,115],[697,173],[548,173],[486,207],[249,207],[190,179],[96,165]],
  explorer: [[42,121],[147,91],[231,48],[292,34],[471,34],[503,68],[645,80],[724,120],[687,158],[529,172],[472,207],[291,207],[228,182],[108,157]],
  carrier: [[35,85],[117,85],[161,43],[540,43],[585,74],[699,74],[730,117],[699,169],[584,169],[530,203],[160,203],[122,160],[35,160]],
  battleship: [[30,123],[119,87],[200,67],[256,33],[448,33],[512,54],[603,54],[646,85],[730,103],[744,137],[669,159],[592,160],[549,181],[445,207],[261,207],[204,181],[119,159]],
  raider: [[67,119],[153,64],[222,64],[269,33],[474,33],[539,71],[674,87],[725,112],[693,128],[728,151],[651,171],[519,181],[470,206],[265,206],[213,178],[153,178]],
  transport: [[34,109],[111,83],[183,83],[214,43],[573,43],[619,70],[705,70],[726,101],[726,151],[705,178],[619,178],[573,203],[215,203],[185,165],[110,165]],
  colony: [[43,121],[115,102],[182,58],[280,32],[478,32],[574,58],[646,93],[722,121],[647,151],[575,184],[478,210],[280,210],[180,184],[113,143]],
  industrial: [[40,97],[129,97],[190,52],[267,35],[517,35],[556,63],[664,63],[736,96],[736,148],[666,185],[555,185],[517,207],[265,207],[192,182],[128,152],[40,152]],
  alien: [[23,122],[99,109],[173,58],[282,31],[476,31],[564,58],[639,94],[738,122],[640,147],[557,186],[476,212],[281,212],[174,185],[98,138]]
};

// Ship type, hull family, deck names, deck furnishings, and droid classes by level.
const fleetProfiles = [
  ['USF Axiom','Science lab','lab','#77e5c4',
    [['Diagnostik','lab'],['Experimentierdeck','lab'],['Probenarchiv','cryo']],
    [[123,302,512],[302,512,640],[296,614,734]]],
  ['USF Far Horizon','Exploration','explorer','#79c8ff',
    [['Kartografie','bridge'],['Expeditionshangar','hangar'],['Langstreckensensorik','lab']],
    [[145,123,296],[145,476,612],[415,512,734]]],
  ['USF Vanguard','Military troop','carrier','#e6b983',
    [['Truppenquartiere','habitat'],['Ausbildungsdeck','security'],['Ausrüstung','cargo']],
    [[614,368,612],[612,742,614],[368,683,729]]],
  ['USF Kestrel','Military hangar','carrier','#f0b575',
    [['Flugleitstand','bridge'],['Haupthangar','hangar'],['Wartungsbuchten','works'],['Startschleusen','hangar']],
    [[123,512,368],[145,821,683],[296,640,910],[476,729,821]]],
  ['USF Bulwark','Military battle','battleship','#ff8a86',
    [['Einsatzleitung','bridge'],['Geschützdeck','security'],['Reaktor','works'],['Taktikzentrum','security'],['Magazin','cargo']],
    [[612,614,683],[742,821,368],[640,683,910],[612,742,999],[729,476,683]]],
  ['Red Wake','Raider','raider','#ed8db0',
    [['Enterdeck','hangar'],['Gefechtsstand','security'],['Beutedepot','cargo']],
    [[145,415,368],[612,821,852],[296,729,683]]],
  ['USF Lockward','Prison','transport','#f0c181',
    [['Aufnahme','security'],['Zellentrakt','cells'],['Sicherheitskern','security']],
    [[368,614,123],[476,683,368],[612,640,742]]],
  ['USF Haven','Habitat','colony','#b3dc90',
    [['Gemeinschaftsdeck','habitat'],['Wohnringe','habitat'],['Lebenserhaltung','works']],
    [[123,296,207],[614,207,512],[302,640,910]]],
  ['USF Long Dawn','Generation','colony','#adbbff',
    [['Siedlungsverwaltung','bridge'],['Gärten','habitat'],['Schlafarchive','cryo'],['Kreislaufanlagen','works'],['Vorräte','cargo']],
    [[123,512,296],[207,302,614],[296,640,734],[512,640,910],[296,476,302]]],
  ['USF Permafrost','Cryo cargo','transport','#8de5fa',
    [['Kühlkontrolle','bridge'],['Kryofracht','cryo'],['Kältemaschinen','works']],
    [[123,296,512],[207,302,734],[296,640,683]]],
  ['USF Blue Orchard','Exotic life cargo','lab','#bcd487',
    [['Bioquarantäne','lab'],['Habitattanks','cryo'],['Tierpflege','habitat']],
    [[123,302,614],[415,476,734],[296,512,910]]],
  ['Night Manifest','Slave cargo','transport','#dca58d',
    [['Abfertigung','bridge'],['Gefangenendeck','cells'],['Wachzentrale','security']],
    [[145,296,368],[368,476,683],[612,729,852]]],
  ['USF Pallet Star','Crate cargo','transport','#e3bf89',
    [['Frachtbüro','bridge'],['Stückgutlager','cargo'],['Verladebucht','hangar']],
    [[123,296,207],[296,302,368],[302,476,640]]],
  ['USF Hazard Line','Dangerous cargo','industrial','#f7a963',
    [['Sicherheitsfreigabe','security'],['Isolierlager','cryo'],['Entschärfungsdeck','works']],
    [[368,512,614],[415,683,734],[640,729,910]]],
  ['USF Deep Quarry','Mine','industrial','#cba78b',
    [['Leitstand','bridge'],['Erzaufbereitung','works'],['Schürfgeräte','hangar']],
    [[145,296,512],[302,476,729],[368,640,910]]],
  ['USF Foundry','Factory','industrial','#e0a5ae',
    [['Werksteuerung','bridge'],['Montagelinie','works'],['Prüfstände','lab'],['Versand','cargo']],
    [[123,512,296],[302,640,910],[614,683,742],[296,476,729]]],
  ['Eidolon','Alien','alien','#bc9bf4',
    [['Außenmembran','alien'],['Resonanzkammer','alien'],['Tiefenkern','alien']],
    [[415,734,476],[734,821,852],[852,742,999]]]
];

const fleetRooms = {
  lab:     [['Analyse','Schleuse','Messraum','Probenpflege'],['console','machinery','table','reactor']],
  cryo:    [['Überwachung','Kühlbucht','Kammern','Aufbereitung'],['console','machinery','cargo','reactor']],
  bridge:  [['Empfang','Flugkontrolle','Kommunikation','Navigation'],['table','console','machinery','console']],
  hangar:  [['Andockkontrolle','Hangarbucht','Geräte','Startbahn'],['console','cargo','machinery','cargo']],
  habitat: [['Aufenthalt','Versorgung','Quartiere','Gemeinschaft'],['table','machinery','cargo','table']],
  works:   [['Kontrolle','Betriebsanlagen','Werkbank','Energie'],['console','machinery','table','reactor']],
  cargo:   [['Erfassung','Lager A','Lager B','Verladung'],['console','cargo','cargo','machinery']],
  security:[['Posten','Ausrüstung','Sicherung','Leitstelle'],['console','cargo','machinery','console']],
  cells:   [['Registratur','Zellenblock A','Zellenblock B','Wache'],['table','cargo','cargo','console']],
  alien:   [['Membranschleuse','Impulsknoten','Gewebespeicher','Resonanzorgan'],['machinery','reactor','cargo','reactor']]
};

// Each band is [far edge, interior room cuts]. An uncut middle band is a corridor.
const fleetFloorplans = [
  ['z',[[-2,[-5,4]],[2,[]],[11,[-2,6]]]],
  ['x',[[-3,[-2,5]],[1,[]],[13,[-4,3]]]],
  ['z',[[-3,[-6,0,6]],[1,[]],[11,[0]]]],
  ['x',[[-7,[-3,4]],[-3,[]],[13,[3]]]],
  ['z',[[-4,[-3,5]],[-.5,[]],[4,[-7,3]],[11,[-1,6]]]],
  ['x',[[-5,[1]],[-1,[-4,4]],[3,[]],[13,[-2]]]],
  ['z',[[-3,[-8,-3,3,8]],[1,[]],[11,[-5,0,5]]]],
  ['z',[[-4,[0]],[-.5,[-7,7]],[4,[-7,7]],[11,[0]]]],
  ['x',[[-7,[-3,4]],[-3,[]],[3,[-3,4]],[7,[]],[13,[-3,4]]]],
  ['x',[[-4,[-5,0,5]],[0,[]],[13,[-5,0,5]]]],
  ['z',[[-4,[-6,2]],[0,[]],[4,[-7,4]],[11,[-4,3]]]],
  ['x',[[-6,[-4,1,6]],[-2,[]],[13,[-3,4]]]],
  ['z',[[-3,[-4,5]],[1,[]],[11,[]]]],
  ['x',[[-4,[-3,4]],[0,[]],[5,[-4,3]],[13,[-5,0,5]]]],
  ['x',[[-6,[-4,4]],[-2,[]],[4,[-2]],[8,[]],[13,[-4,4]]]],
  ['z',[[-6,[-2,6]],[-2,[]],[3,[-6,3]],[7,[]],[11,[-4,5]]]],
  ['x',[[-7,[-2]],[-3,[-5,5]],[3,[-5,5]],[7,[-5,5]],[13,[2]]]]
];

// Additional departments use the ship's own vocabulary and deck functions.
const fleetDepartments = [
  [['Spektrometrie','lab'],['Vakuumlabor','lab'],['Sterilschleusen','security'],['Tiefkühlarchiv','cryo'],['Laborversorgung','works']],
  [['Sondenbucht','hangar'],['Astrometrie','lab'],['Expeditionslager','cargo'],['Sternwarte','bridge'],['Feldwerkstatt','works']],
  [['Mannschaftsmesse','habitat'],['Bereitschaftszellen','security'],['Sanitätsstation','lab'],['Landefahrzeuge','hangar'],['Nachschub','cargo']],
  [['Startkatapult','hangar'],['Bergungsrampe','hangar'],['Triebwerksprüfung','works'],['Ersatzflügel','cargo'],['Flugüberwachung','bridge']],
  [['Schildgeneratoren','works'],['Torpedolager','cargo'],['Batteriestellung','security'],['Feuerleitzentrale','bridge'],['Gefechtsreserve','hangar']],
  [['Störsender','works'],['Versteckte Fracht','cargo'],['Prisenkammern','cells'],['Enterkapseln','hangar'],['Beuteteilung','habitat']],
  [['Besucherschleusen','security'],['Zellentrakt West','cells'],['Zellentrakt Ost','cells'],['Versorgungshof','habitat'],['Sperrzone','security']],
  [['Hydroponik','lab'],['Gemeinschaftsküche','habitat'],['Wohnmodule','habitat'],['Klinik','lab'],['Luftgärten','habitat']],
  [['Saatgutbank','cryo'],['Schulquartiere','habitat'],['Wasseraufbereitung','works'],['Klinikring','lab'],['Kolonieausrüstung','cargo']],
  [['Kühlkreislauf','works'],['Kryopods','cryo'],['Temperaturprüfung','lab'],['Kaltverladung','hangar'],['Reservekühlung','cryo']],
  [['Sporenkammern','lab'],['Aquatische Fracht','cryo'],['Futteraufbereitung','works'],['Artenarchiv','lab'],['Bioschleusen','security']],
  [['Abriegelung','security'],['Gefangenentrakt West','cells'],['Gefangenentrakt Ost','cells'],['Transferbucht','hangar'],['Versorgungsstelle','habitat']],
  [['Frachtregistratur','bridge'],['Palettenregale','cargo'],['Kistenstapel','cargo'],['Sortierstrecke','works'],['Lastschleuse','hangar']],
  [['Schutzschleuse','security'],['Strahlungslager','cargo'],['Reaktivstoffe','cryo'],['Dekontamination','lab'],['Havariebucht','hangar']],
  [['Bohrköpfe','hangar'],['Erzpuffer','cargo'],['Brecherwerk','works'],['Gesteinsprüfung','lab'],['Schürfschleuse','security']],
  [['Gießerei','works'],['Roboterzellen','works'],['Qualitätskontrolle','lab'],['Baugruppenlager','cargo'],['Verladerampe','hangar']],
  [['Nervenleitbahn','alien'],['Membrannest','alien'],['Resonanzader','alien'],['Sporenknoten','alien'],['Pulsgewebe','alien']],
  [['Andockschleusen','hangar'],['Sekundärbrücke','bridge'],['Crewdecks','habitat'],['Versorgungsring','cargo'],['Reaktorschutz','works']],
  [['Forschungsschleuse','lab'],['Antriebsdiagnostik','works'],['Labortrakt','lab'],['Pilotentraining','hangar'],['Gerätedepot','cargo']]
];

// Four local shafts each serve four decks; these are the inter-district connections.
const fleetTrunks = [
  [[1,5,9,13],[3,7,11,15]], [[0,6,9,15],[2,11]], [[2,5,8,13],[0,7,14]],
  [[0,4,8,12],[3,7,11,15]], [[1,5,9,13],[3,7,12],[2,10,14]],
  [[3,4,10,13],[1,8,15]], [[2,6,10,14],[0,4,8]],
  [[1,4,11,14],[3,5,9,12]], [[0,5,10,15],[2,7,8,13],[3,6,11,12]],
  [[2,5,9,14],[1,8,13]], [[1,5,9,13],[3,7,10]],
  [[0,6,11,12],[2,8,15]], [[0,4,8,12],[3,6,11,14]],
  [[2,6,9,15],[0,4,10,12]], [[3,7,8,12],[1,6,10,14]],
  [[0,5,8,13],[2,6,11,15]], [[2,5,11,14],[0,7,9,12]],
  [[2,6,10,14],[0,4,8,12],[3,7,11,15]], [[0,5,10,15],[2,7,8,13]]
];

const fleetMissionLayouts = {
  lab: ['z',[[-3,[-5,4]],[1,[]],[5,[-8,2]],[11,[-4,5]]]],
  cryo: ['x',[[-5,[-5,0,5]],[-1,[]],[6,[-5,0,5]],[13,[-3,4]]]],
  bridge: ['z',[[-5,[-3,5]],[-1,[]],[11,[-6,6]]]],
  hangar: ['x',[[-7,[-4,3]],[-3,[]],[13,[4]]]],
  habitat: ['z',[[-5,[-6,2]],[-1,[]],[4,[-7,7]],[11,[-2,5]]]],
  works: ['x',[[-6,[-4,3]],[-2,[]],[4,[-3,4]],[8,[]],[13,[-4,4]]]],
  cargo: ['z',[[-3,[-4,4]],[1,[]],[11,[-8,0,8]]]],
  security: ['z',[[-5,[-6,4]],[-1,[]],[4,[-7,2]],[11,[-5,5]]]],
  cells: ['z',[[-3,[-8,-3,3,8]],[1,[]],[11,[-8,-3,3,8]]]],
  alien: ['x',[[-7,[-2]],[-3,[-5,5]],[3,[-5,5]],[7,[-5,5]],[13,[2]]]]
};
const fleetDeckColors = {
  cryo:'#294253', lab:'#2b4649', bridge:'#273e4f', hangar:'#354456',
  habitat:'#354639', works:'#443942', cargo:'#443c33', security:'#413742',
  cells:'#3d3f49', alien:'#47364f'
};

function fleetZones([axis,bands], mirror, names, title, halfWidth = 13) {
  const horizontal = axis === 'z';
  let near = horizontal ? -11 : -halfWidth;
  let room = 0;
  let corridorCount = 0;
  return bands.flatMap(([far,cuts], band) => {
    const min = horizontal ? -halfWidth : -11;
    const max = -min;
    const edges = [min,...cuts,max];
    const corridor = band > 0 && band < bands.length-1 && !cuts.length;
    const row = edges.slice(1).map((right,index) => {
      const left = edges[index];
      const rect = horizontal ? [left,near,right,far] : [near,left,far,right];
      if (mirror) [rect[0],rect[2]] = [-rect[2],-rect[0]];
      const [x0,z0,x1,z1] = rect;
      const name = corridor ? 'Verbindungsgang ' + ++corridorCount :
        (names[room] ?? title + ' ' + (room+1));
      if (!corridor) room++;
      return {bounds:rect,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,labelZ:z0+.8,corridor,name,band};
    });
    near = far;
    return row;
  });
}

function fleetWalls(zones, variant, divideAt, individualCells, halfWidth) {
  const extension = halfWidth-13;
  const walls = bulkheads.map(wall=>wall.x===0 ? {...wall,w:wall.w+extension*2} :
    {...wall,x:wall.x+Math.sign(wall.x)*extension});
  const doorways = [];
  for (const [index,a] of zones.entries()) {
    for (const [offset,b] of zones.slice(index+1).entries()) {
      const [ax,az,bx,bz] = a.bounds, [cx,cz,dx,dz] = b.bounds;
      const vertical = bx === cx || dx === ax;
      const horizontal = bz === cz || dz === az;
      if (!vertical && !horizontal) continue;
      const fixed = vertical ? (bx === cx ? bx : ax) : (bz === cz ? bz : az);
      const from = vertical ? Math.max(az,cz) : Math.max(ax,cx);
      const to = vertical ? Math.min(bz,dz) : Math.min(bx,dx);
      if (to <= from) continue;
      const segment = (lo,hi) => vertical ?
        {x:fixed,z:(lo+hi)/2,w:.34,d:hi-lo} : {x:(lo+hi)/2,z:fixed,w:hi-lo,d:.34};
      if (to-from < 2.75 || (horizontal && fixed === divideAt) ||
          (individualCells && a.band === b.band)) {
        walls.push(segment(from,to));
        continue;
      }
      const center = (from+to)/2 + Math.min(.95,(to-from-2.75)*.26)*(((variant+index+offset)%3)-1);
      const half = 1.28;
      walls.push(segment(from,center-half),segment(center+half,to));
      doorways.push(segment(center-half,center+half));
    }
  }
  return {walls,doorways};
}

function fleetDeck(name,profile,role,color,layout,variant,crews,modelIndex,stops,halfWidth,areaBoundary,entry=false) {
  const [names,kinds] = fleetRooms[role];
  const zones = fleetZones(layout,variant%2===1,names,name,halfWidth);
  const {walls,doorways} = fleetWalls(zones,variant,undefined,role==='cells',halfWidth);
  const rooms = zones.filter(zone=>!zone.corridor);
  const mainRoom = entry ? [...rooms].sort((a,b)=>b.w*b.d-a.w*a.d)[0] : rooms[variant%rooms.length];
  if (entry) mainRoom.name = 'Einstiegsschleuse';
  const furniture = [];
  const obstacles = [...walls];
  const reserved = [];
  const free = (p,padding=.46) => !obstacles.some(rect =>
    Math.abs(p.x-rect.x)<rect.w/2+padding && Math.abs(p.z-rect.z)<rect.d/2+padding);
  function spot(zone, xOffset, zOffset, gap=1.65) {
    const [left,top,right,bottom] = zone.bounds;
    const targetX = zone.x+xOffset, targetZ = zone.z+zOffset;
    let best = null, bestScore = Infinity;
    for (let x = left+.8; x <= right-.8; x += .35) {
      for (let z = top+.8; z <= bottom-.8; z += .35) {
        const score = (x-targetX)**2+(z-targetZ)**2;
        if (score >= bestScore || reserved.some(p=>(x-p.x)**2+(z-p.z)**2<gap**2)) continue;
        const candidate = {x,z};
        if (!free(candidate)) continue;
        best = candidate;
        bestScore = score;
      }
    }
    if (!best) throw new Error('Kein freier Platz auf Deck ' + name);
    reserved.push(best);
    return best;
  }

  const spawn = spot(mainRoom,-mainRoom.w*.27,mainRoom.d*.22);
  const orderedStops = [...stops].sort((a,b)=>a.shaft.x-b.shaft.x);
  const servedRooms = new Set();
  for (const stop of orderedStops) {
    const targetX = halfWidth>13 ? (stop.shaft.x-380)/vigilantMapScale : (stop.shaft.x-380)/9;
    const targetZ = variant%2 ? 3.2 : -3.2;
    const candidates = rooms.filter(room=>!servedRooms.has(room) &&
      (areaBoundary === undefined || (room.x>=areaBoundary)===(targetX>=areaBoundary)));
    const metric = room => Math.abs(room.x-targetX) + .42*Math.abs(room.z-targetZ);
    const room = candidates.sort((a,b)=>metric(a)-metric(b))[0];
    servedRooms.add(room);
    const platform = spot(room,halfWidth>13 ? targetX-room.x : room.w*.22,-room.d*.20,2.1);
    stop.location = {platform,exit:platform};
  }

  const consoles = [];
  function placeConsole(room) {
    const access = spot(room,room.w*.20,-room.d*.25);
    for (const [dx,dz] of [[-1.05,0],[1.05,0],[0,1.05],[0,-1.05]]) {
      const fixture = {x:access.x+dx,z:access.z+dz,w:.65,d:1.04,kind:'terminal'};
      if (!free(fixture,.58) || reserved.some(p=>Math.hypot(p.x-fixture.x,p.z-fixture.z)<=.92)) continue;
      furniture.push(fixture);
      obstacles.push(fixture);
      consoles.push({fixture,access});
      return;
    }
    throw new Error('Kein Platz für den Bordcomputer auf Deck ' + name);
  }
  placeConsole(mainRoom);

  const charger = spot(mainRoom,-mainRoom.w*.18,-mainRoom.d*.14);
  const chosenRooms = rooms.filter(zone=>zone!==mainRoom);
  const wings = areaBoundary === undefined ? null : [
    chosenRooms.filter(room=>room.x<areaBoundary),chosenRooms.filter(room=>room.x>=areaBoundary)
  ];
  const roster = crews.map((level,index) => {
    const roomsForDroid = wings ? wings[index%2] : chosenRooms;
    const position = variant+(wings ? Math.floor(index/2) : index);
    const room = roomsForDroid[position%roomsForDroid.length];
    const positionOnDeck = spot(room,room.w*.18,room.d*.12);
    return [zones.indexOf(room),modelIndex.get(level),positionOnDeck];
  });
  const entryRoom = entry ? zones.indexOf(mainRoom) : null;
  if (entry) {
    for (const side of [-1,1]) {
      const position = spot(mainRoom,spawn.x-mainRoom.x+side*1.25,spawn.z-mainRoom.z-1.6);
      roster.unshift([entryRoom,modelIndex.get(123),position]);
    }
  }
  for (const [index,room] of rooms.entries()) {
    if (room.w<4.2 || room.d<4.1) continue;
    const kind = kinds[index%kinds.length];
    const item = {x:room.x-room.w*.27,z:room.z-room.d*.25,w:kind==='reactor'?2.15:1.8,d:kind==='reactor'?2.15:1.1,kind};
    const clearThreshold = doorways.every(door =>
      Math.abs(item.x-door.x)>(item.w+door.w)/2+1.05 ||
      Math.abs(item.z-door.z)>(item.d+door.d)/2+1.05);
    if (clearThreshold && free(item,1.1) && reserved.every(p=>Math.abs(p.x-item.x)>item.w/2+.78 || Math.abs(p.z-item.z)>item.d/2+.78)) {
      furniture.push(item);
      obstacles.push(item);
    }
  }
  const cabinets = [];
  for (const [index,room] of rooms.entries()) {
    if (cabinets.length>=2 || room.w<3.8 || room.d<4) continue;
    const candidate = {
      x:room.x+room.w*.21,z:room.z+room.d*.25*(index%2 ? 1 : -1),
      w:.92,d:.52,kind:'cabinet'
    };
    const clearThreshold = doorways.every(door =>
      Math.abs(candidate.x-door.x)>(candidate.w+door.w)/2+.95 ||
      Math.abs(candidate.z-door.z)>(candidate.d+door.d)/2+.95);
    if (!clearThreshold || !free(candidate,1.02) ||
        reserved.some(p=>Math.abs(p.x-candidate.x)<1.32 && Math.abs(p.z-candidate.z)<1.20)) continue;
    cabinets.push(candidate);
    furniture.push(candidate);
    obstacles.push(candidate);
  }
  for (const zone of zones) {
    zone.patrol = [[-.25,-.25],[.25,-.25],[.25,.25],[-.25,.25],[0,0]]
      .map(([dx,dz])=>({x:zone.x+dx*zone.w,z:zone.z+dz*zone.d})).filter(p=>free(p));
    if (!zone.patrol.length) zone.patrol.push(spot(zone,0,0,0));
  }
  return {name,profile,halfWidth,areaBoundary,rooms:zones.map(zone=>zone.name),zones,spawn,consoles,entryRoom,charger,cabinets,roster,color,walls,doorways,furniture};
}

function fleetCrew(pool, preferred, index, roomCount, role) {
  const others = pool.filter(level=>level!==999);
  const desired = ['lab','cryo','habitat'].includes(role) ? 3 :
    ['security','cells','alien'].includes(role) ? 5 : 4;
  const count = Math.min(desired,roomCount-1);
  const strength = Math.min(1,index/12);
  const offset = Math.floor(strength*Math.max(0,others.length-count));
  const candidates = [...new Set([...preferred.filter(level=>level!==999),...others.slice(offset),...others])];
  const roster = Array.from({length:count},(_,i)=>candidates[i%candidates.length]);
  if (index===15 && pool.includes(999)) roster[roster.length-1] = 999;
  return roster;
}

const vigilantMapScale = 11.6;

const vigilantDeckSpecs = [
  ['Kommandodeck','bridge',20,[[-7,-1,6,13],[-12,-5,2,9,15]],[123,512,614,612]],
  ['Kommunikation','lab',22,[[-14,-7,0,8,15],[-16,-9,-2,6,13]],[123,302,512,640]],
  ['Hangar','hangar',26,[[-18,-9,4,16],[-16,-5,8,19]],[145,296,476,368,683]],
  ['Maschinendeck','works',24,[[-16,-8,0,8,16],[-17,-10,-3,4,12,18]],[302,476,640,910,729]],
  ['Frachtkiel','cargo',26,[[-18,-10,-2,6,14,20],[-19,-11,0,9,18]],[296,302,368,476,729]],
  ['Andockschleusen','hangar',22,[[-16,-8,0,8,15],[-14,-6,4,13]],[145,368,476,683,821]],
  ['Sekundärbrücke','bridge',20,[[-14,-7,0,7,14],[-12,-5,2,9,15]],[512,614,612,742]],
  ['Crewdecks','habitat',24,[[-18,-10,-2,6,14,19],[-17,-9,-1,7,15]],[123,207,296,614,612]],
  ['Versorgungsring','works',24,[[-17,-8,0,8,16],[-18,-10,-3,4,12,19]],[302,476,640,729,910]],
  ['Reaktorschutz','security',22,[[-16,-8,0,8,16],[-15,-7,1,9,16]],[368,683,742,821,999]]
];

const vigilantAreaBoundaries = new Map([[0,-3],[1,3],[2,-3],[3,3],[4,-3],[8,3]]);

function createVigilant(legacy,modelIndex) {
  const shaftSpecs = [[159,[0,1,2,4]],[270,[2,3,5,7]],[380,[0,3,6,8]],
    [500,[1,4,5,8,9]],[600,[5,6,7,9]]];
  const shafts = shaftSpecs.map(([x,stops],index)=>({
    label:'ABCDE'[index],x,stops,locations:[]
  }));
  const decks = vigilantDeckSpecs.map(([name,role,halfWidth,[north,south],crew],index)=>{
    const stops = shafts.filter(shaft=>shaft.stops.includes(index)).map(shaft=>({shaft}));
    const boundary = vigilantAreaBoundaries.get(index);
    const layoutBoundary = index%2===1 ? -boundary : boundary;
    const roomCuts = cuts => boundary === undefined ? cuts :
      [...cuts.filter(cut=>Math.abs(cut-layoutBoundary)>=3.1),layoutBoundary].sort((a,b)=>a-b);
    const layout = ['z',[[-2,roomCuts(north)],[2,[]],[11,roomCuts(south)]]];
    const profile = [380-halfWidth*vigilantMapScale,0,2*halfWidth*vigilantMapScale];
    const isEntry = index===legacy.start;
    const foes = isEntry ? [145,296,207] : crew;
    const deck = fleetDeck(name,profile,role,fleetDeckColors[role],layout,index,foes,modelIndex,stops,halfWidth,boundary,isEntry);
    for (const {shaft,location} of stops) shaft.locations[index] = location;
    return deck;
  });
  return {...legacy,wideDecks:true,schematic:'engine-cutaway',shafts,decks};
}

const fleetFloorCounts = [11,10,12,8,11,8,12,10,12,9,10,9,8,11,9,10,8,10,11];

function widerFleetLayout([axis,bands],halfWidth,boundary,mirrored) {
  const horizontal = axis==='z';
  if (boundary===undefined) {
    return horizontal ? ['z',bands.map(([far,cuts])=>[far,cuts.map(cut=>cut*halfWidth/13)])] :
      ['x',bands.map(([far,cuts])=>[far*halfWidth/13,cuts])];
  }
  const split = mirrored ? -boundary : boundary;
  const adjust = horizontal ? halfWidth/13 : halfWidth/11;
  return ['z',bands.map(([far,cuts],index)=>{
    const corridor = index>0 && index<bands.length-1 && !cuts.length;
    return [
      horizontal ? far : index===bands.length-1 ? 11 : far*11/13,
      corridor ? [] : [...cuts.map(cut=>cut*adjust).filter(cut=>Math.abs(cut-split)>=4),
        split].sort((a,b)=>a-b)
    ];
  })];
}

function fleetShaftNetwork(shipIndex,floorCount) {
  const districtCount = floorCount>=11 ? 4 : 3;
  const districts = Array.from({length:districtCount},(_,index)=>{
    const first = Math.floor(index*floorCount/districtCount);
    const end = Math.floor((index+1)*floorCount/districtCount);
    return Array.from({length:end-first},(_,i)=>first+i);
  });
  const patterns = fleetTrunks[shipIndex];
  const transfers = districts.map((stops,index)=>stops[patterns[0][index%patterns[0].length]%stops.length]);
  const express = patterns.slice(1).map((pattern,index)=>{
    const groups = index===0 && (shipIndex%3===0) ? [0,districtCount-1] : districts.map((_,i)=>i);
    return groups.map((group,i)=>{
      const stops = districts[group];
      const choices = stops.filter(stop=>stop!==transfers[group]);
      return choices[pattern[i%pattern.length]%choices.length];
    });
  });
  const lanes = [186,282,471,560,377,430,330];
  return [...districts,transfers,...express].map((stops,index)=>({
    label:'ABCDEFG'[index],x:lanes[index],stops,locations:[]
  }));
}

// Drive silhouette, nozzle layout, light color and the longitudinal position of the bow.
const fleetCutaways = {
  'Science lab':   {drive:'Ionenantrieb',     pod:'ion',       units:2, light:'#7fdbff', nose:.30, prow:25},
  'Exploration':   {drive:'Langstreckenantrieb',pod:'ring',    units:1, light:'#a9eaff', nose:.39, prow:68},
  'Military troop':{drive:'Doppeltriebwerk',  pod:'armored',   units:2, light:'#ffb278', nose:.48, prow:30},
  'Military hangar':{drive:'Triebwerksbank',  pod:'armored',   units:3, light:'#ffdc92', nose:.60, prow:19},
  'Military battle':{drive:'Schwerer Antrieb',pod:'armored',   units:2, light:'#ffa893', nose:.41, prow:60},
  'Raider':        {drive:'Offenes Triebwerk',pod:'exposed',   units:2, light:'#ff8a7b', nose:.30, prow:60},
  'Prison':        {drive:'Geschützter Antrieb',pod:'armored', units:1, light:'#a7c7ed', nose:.52, prow:36},
  'Habitat':       {drive:'Ringantrieb',      pod:'ring',      units:2, light:'#bdf0ac', nose:.51, prow:19},
  'Generation':    {drive:'Langzeitantrieb', pod:'ring',      units:3, light:'#b2bbff', nose:.53, prow:39},
  'Cryo cargo':    {drive:'Kühltriebwerke',   pod:'ion',       units:2, light:'#76e3f7', nose:.57, prow:20},
  'Exotic life cargo':{drive:'Entkoppelter Antrieb',pod:'ring',units:2, light:'#bbf5a1', nose:.67, prow:31},
  'Slave cargo':   {drive:'Abgeschirmter Antrieb',pod:'armored',units:2,light:'#e5b6a2', nose:.35, prow:57},
  'Crate cargo':   {drive:'Frachttriebwerke', pod:'exposed',   units:2, light:'#ffd18b', nose:.49, prow:17},
  'Dangerous cargo':{drive:'Isolierter Antrieb',pod:'armored', units:1, light:'#ffaf62', nose:.60, prow:44},
  'Mine':          {drive:'Schubdüsen',       pod:'exposed',   units:3, light:'#f6b49b', nose:.36, prow:22},
  'Factory':       {drive:'Industrieantrieb', pod:'exposed',   units:1, light:'#f2a9c5', nose:.59, prow:33},
  'Alien':         {drive:'Impulsorgan',      pod:'organic',   units:1, light:'#d8a1ff', nose:.48, prow:72},
  'Forschungsschiff':{drive:'Plasmaantrieb',  pod:'ion',       units:1, light:'#9ec5ff', nose:.44, prow:43}
};

function createFleet(legacyShips) {
  const modelIndex = new Map(levels.map(({level}, index) => [level,index]));
  const legacyProfiles = legacyShips.map(vessel=>[
    vessel.name,vessel.type,null,null,(vessel.decks ?? []).map(deck=>[deck.name,'bridge']),
    (vessel.decks ?? []).map(deck=>deck.roster.map(([,model])=>levels[model].level))
  ]);
  const fleet = [...fleetProfiles,...legacyProfiles].map(([name,type,shape,accent,deckSpecs,crews], shipIndex) => {
    const legacy = legacyShips[shipIndex-fleetProfiles.length];
    if (legacy?.name==='USF Vigilant') return createVigilant(legacy,modelIndex);

    const namedHangar = deckSpecs.findIndex(([,role])=>role==='hangar');
    const start = namedHangar<0 ? 0 : namedHangar;
    const floorCount = fleetFloorCounts[shipIndex];
    const shafts = fleetShaftNetwork(shipIndex,floorCount);
    const pool = [...new Set(crews.flat())].sort((a,b)=>a-b);
    const departments = fleetDepartments[shipIndex];
    const paired = new Set([start]);
    const splitOrder = Array.from({length:floorCount},(_,i)=>i)
      .sort((a,b)=>((a*3+shipIndex)%floorCount)-((b*3+shipIndex)%floorCount));
    for (const floor of splitOrder) {
      if (paired.size===16-floorCount) break;
      paired.add(floor);
    }
    const decks = Array.from({length:floorCount},(_,i)=>{
      const extra = i-deckSpecs.length;
      const isEntry = i===start;
      const [department,baseRole] = extra<0 ? deckSpecs[i] : departments[extra%departments.length];
      const role = isEntry ? 'hangar' : baseRole;
      const deckName = isEntry && namedHangar<0 ? 'Hangar' : extra<departments.length ? department :
        department + ' ' + ['II','III'][Math.floor(extra/departments.length)-1];
      const stops = shafts.filter(shaft=>shaft.stops.includes(i)).map(shaft=>({shaft}));
      const boundary = paired.has(i) ? (i%2===0 ? -3 : 3) : undefined;
      const halfWidth = 19 + (shipIndex+i*2)%4 + (boundary===undefined ? 0 : 2);
      const signature = fleetFloorplans[shipIndex] ?? fleetMissionLayouts[role];
      const base = isEntry ? fleetMissionLayouts.hangar : role==='cells' ? fleetMissionLayouts.cells :
        i<deckSpecs.length || i%3===0 ? signature : fleetMissionLayouts[role];
      const layout = widerFleetLayout(base,halfWidth,boundary,i%2===1);
      const zoneCount = fleetZones(layout,false,fleetRooms[role][0],deckName,halfWidth).filter(zone=>!zone.corridor).length;
      const roster = isEntry ? [145,207,296] : fleetCrew(pool,crews[i] ?? [],Math.round(i*15/(floorCount-1)),zoneCount,role);
      const profile = [380-halfWidth*vigilantMapScale,0,2*halfWidth*vigilantMapScale];
      const deck = fleetDeck(deckName,profile,role,fleetDeckColors[role],layout,i,
        roster,modelIndex,stops,halfWidth,boundary,isEntry);
      for (const {shaft,location} of stops) shaft.locations[i] = location;
      return deck;
    });
    return {
      name,type,accent,start,hull:legacy?.hull ?? hullProfiles[shape],
      wideDecks:true,schematic:'fleet-cutaway',cutaway:fleetCutaways[type],shafts,decks
    };
  });
  return [...fleet.slice(-legacyShips.length),...fleet.slice(0,-legacyShips.length)];
}
