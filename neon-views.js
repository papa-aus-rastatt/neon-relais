'use strict';

// Five ways to share the playfield between the map from above and the view through the droid's own eyes.
const viewNames = {1:'Nur Karte',2:'Karte und kleines 3D-Fenster',3:'Halb und halb',4:'Großes 3D-Fenster und kleine Karte',5:'Nur 3D-Sicht'};
const viewStorageKey = 'neon-rebels.view';
const EYE_FOCAL = 1/Math.tan(35*Math.PI/180);
const LOOK_LEAD = 1.1;
let viewMode = 1;
try {
  const saved = Number(localStorage.getItem(viewStorageKey));
  if (viewNames[saved]) viewMode = saved;
} catch {
  // Without storage the map is shown first.
}
// Where the player wants to look in 3D. The droid follows as fast as its chassis can turn.
const look = {yaw:0,pitch:0,locked:false,releasing:false,refused:false};
// In views 4 and 5 the mouse steers the droid instead of pointing at the map.
const steersByEye = () => viewMode>=4;

function setView(mode) {
  if (!viewNames[mode]) return;
  viewMode = mode;
  Object.assign(look,{yaw:player.heading,pitch:0});
  hoverPoint = null;
  if (steersByEye()) aimWithPointer = true;
  else releaseMouse();
  try {
    localStorage.setItem(viewStorageKey,String(mode));
  } catch {
    // The choice still applies to this session.
  }
}

function catchMouse() {
  if (look.locked || !world.requestPointerLock) return;
  try {
    // Embedded pages may refuse. Then the distance from the middle steers.
    world.requestPointerLock()?.catch?.(()=>{ look.refused = true; });
  } catch {
    look.refused = true;
  }
}

function releaseMouse() {
  if (!look.locked) return;
  look.releasing = true;
  document.exitPointerLock();
}

document.addEventListener('pointerlockerror',()=>{ look.refused = true; });
document.addEventListener('pointerlockchange',()=>{
  look.locked = document.pointerLockElement===world;
  hoverPoint = null;
  keys.delete('Space');
  // Escape frees the mouse without telling the page about the key.
  if (!look.locked && !look.releasing && state==='play') pause();
  look.releasing = false;
});

function moveLook(dx, dy) {
  look.yaw -= dx*.0026;
  look.pitch = clamp(look.pitch-dy*.0022,-.6,.5);
}

function tickLook(dt) {
  if (!steersByEye() || state!=='play') return;
  if (!look.locked && hoverPoint) {
    const {eye} = viewLayout();
    const across = clamp((hoverPoint.x-eye.x)/eye.w*2-1,-1,1), down = clamp((hoverPoint.y-eye.y)/eye.h*2-1,-1,1);
    look.yaw -= Math.sign(across)*Math.max(0,Math.abs(across)-.12)*3.2*dt;
    look.pitch = -down*.35;
  }
  look.yaw = player.heading+clamp(angleDelta(player.heading,look.yaw),-LOOK_LEAD,LOOK_LEAD);
}

// Rectangles in page pixels from the upper left corner of the playfield.
function viewLayout() {
  const w = world.clientWidth, h = world.clientHeight, full = {x:0,y:0,w,h};
  if (viewMode===1) return {map:full,eye:null};
  if (viewMode===5) return {map:null,eye:full};
  if (viewMode===3) {
    const upright = w<h*1.1;
    const [a,b] = upright ? [Math.round(h/2),0] : [0,Math.round(w/2)];
    return upright ? {map:{x:0,y:a,w,h:h-a},eye:{x:0,y:0,w,h:a-2}} : {map:{x:0,y:0,w:b-1,h},eye:{x:b+1,y:0,w:w-b-1,h}};
  }
  const width = Math.round(clamp(w*.31,150,620)), height = Math.round(Math.min(width*.60,h*.42));
  // The tray with the circuit parts takes the middle of the lower edge.
  const small = {x:w-width-10,y:h-height-(w/2-width<175 ? 98 : 10),w:width,h:height};
  return viewMode===2 ? {map:full,eye:small,small} : {map:small,eye:full,small};
}

const mapPoint = point => {
  const {map} = viewLayout();
  return map && {x:point.x-map.x,y:point.y-map.y,w:map.w,h:map.h};
};

// The map in view 4 turns with the droid, so that ahead is always up.
function mapCamera() {
  return viewMode===4 ? {yaw:player.heading+Math.PI,pitch:1.30,zoom:clamp(camera.zoom,10,24)} : camera;
}

const eyeHeight = body => droidModelHeights.get(levelOf(body).level)*.82+droidHoverHeight(body);

function eyeBasis() {
  const pitch = steersByEye() ? look.pitch : 0;
  const forward = [Math.sin(player.heading)*Math.cos(pitch),Math.sin(pitch),Math.cos(player.heading)*Math.cos(pitch)];
  const back = forward.map(value=>-value);
  const right = normalize(vectorCross([0,1,0],back));
  return {eye:[player.x,Math.max(.34,eyeHeight(player)),player.z],right,up:vectorCross(back,right),back,focal:EYE_FOCAL};
}

// Frame, crosshair and warnings on top of the 3D view.
function updateEyeFrame() {
  const frame = $('#eye'), layout = viewLayout(), rect = layout.eye;
  frame.hidden = !rect || state==='title' || player.hp<=0;
  const border = $('#view-border');
  border.hidden = !layout.small;
  const fit = (element,{x,y,w,h}) => Object.assign(element.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  if (layout.small) fit(border,layout.small);
  world.classList.toggle('steering',steersByEye());
  if (frame.hidden) return;
  fit(frame,rect);
  frame.classList.toggle('large',steersByEye());
  const [label,cross,wish,dangers,hint] = frame.children;
  const type = levelOf(player);
  const text = t('Sicht')+' '+String(type.level).padStart(3,'0')+' · '+t(type.name);
  if (label.textContent!==text) label.textContent = text;
  label.hidden = rect.w<(steersByEye() ? 700 : 240);
  frame.style.setProperty('--fade',String(dissolved(player)));
  cross.hidden = !steersByEye();
  // The small ring runs ahead while a heavy droid is still turning.
  const lead = steersByEye() ? angleDelta(player.heading,look.yaw) : 0;
  wish.hidden = Math.abs(lead)<.03;
  wish.style.transform = 'translate('+clamp(-Math.tan(clamp(lead,-1.1,1.1))*EYE_FOCAL*rect.h/2,-rect.w/2+16,rect.w/2-16)+'px,0)';
  hint.hidden = !steersByEye() || matchMedia('(hover: none)').matches || look.locked || look.refused || !world.requestPointerLock || state!=='play';
  if (!hint.hidden) hint.textContent = t('Klick fängt die Maus');

  // Alarmed droids outside the picture appear as arrows at its edge. The map shows them anyway.
  const half = Math.atan(rect.w/rect.h/EYE_FOCAL)*.92;
  const warned = steersByEye() && state==='play' ? foes().filter(foe=>alarmed(foe) && canSeeDroid(player,foe) && distance(foe,player)<14)
    .map(foe=>angleDelta(player.heading,aimAt(player,foe))).filter(angle=>Math.abs(angle)>half).slice(0,6) : [];
  while (dangers.children.length>warned.length) dangers.lastChild.remove();
  while (dangers.children.length<warned.length) dangers.append(document.createElement('i'));
  const reach = Math.min(rect.w,rect.h)*.27;
  warned.forEach((angle,index)=>{ dangers.children[index].style.transform = 'rotate('+-angle+'rad) translateY('+-reach+'px)'; });
}

function viewControl() {
  const control = document.createElement('div');
  control.className = 'language-control view-control';
  control.setAttribute('role','group');
  control.setAttribute('aria-label',t('Ansicht'));
  const caption = document.createElement('span');
  caption.textContent = t('Ansicht')+' · '+t('im Spiel mit den Tasten 1 bis 5');
  const choices = document.createElement('div');
  control.append(caption,choices);
  for (const [mode,name] of Object.entries(viewNames)) {
    const button = dialogButton(mode+' · '+t(name),()=>{
      setView(Number(mode));
      for (const other of choices.children) other.setAttribute('aria-pressed',other===button);
    },choices);
    button.setAttribute('aria-pressed',viewMode===Number(mode));
  }
  return control;
}
