'use strict';

// Windows: ship diagram, title menu, choice of ship and lift.

function show(next, title) {
  $('#field-game-over')?.remove();
  state = next;
  releaseMouse();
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
      content.append(graphicsControl(()=>showTitlePage('options',false)),viewControl(),frameMeterControl(),controlsPanel());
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
