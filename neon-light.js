'use strict';

// The dark neon look: baked coloured light with shadows, wet reflecting floors, glow and haze.
const graphicsStorageKey = 'neon-rebels.graphics';
const DYNAMIC_LIGHTS = 8;
const LIGHT_TEXELS = 6;
let graphicsStyle = 'neon';
try {
  if (localStorage.getItem(graphicsStorageKey)==='classic') graphicsStyle = 'classic';
} catch {
  // Without storage the neon look applies.
}

const shaftColors = ['#a3dcff','#ffce83','#c6abff','#90e5b3','#ff9aa8','#b1adee','#f5e488'];
const signColors = ['#ff2f92','#19d3ff','#ff7a2e','#9a5bff','#ff2a3a'];
// Everything painted in one of these colours shines by itself.
const shiningColors = new Set([...signColors,...shaftColors,'#73ffe0','#ffd18b','#7adac3','#7fe9ff','#b9a4ff','#b4e68b','#78cfe4','#a5e1f6',
  '#5fd8ff','#d6f2ff','#fff1aa','#edfff8','#4fc3ff','#b8f0ff','#a7ffe6','#ffc2a3','#ff9348','#fff2b0','#ff9c59','#fff5a9','#ffae61',
  '#ffc177','#8dffe0','#ffd15c','#ff4b3a','#ff816d','#ffb347','#ff5a2a','#ff2030','#24f0b4']);

const lightNumber = (...values) => Math.abs(Math.sin(values.reduce((sum,value,index)=>sum+value*(12.9898+index*65.233),1.7))*43758.5453)%1;
const colorChannels = hex => [1,3,5].map(at=>Number.parseInt(hex.slice(at,at+2),16)/255);

const neonVertex = `
  attribute vec3 position;
  attribute vec3 color;
  attribute vec3 edges;
  uniform mat4 viewProjection;
  uniform float mirrored;
  varying vec3 shade;
  varying vec3 world;
  varying vec3 rims;
  varying float depth;
  void main() {
    rims = edges;
    gl_Position = viewProjection * vec4(position.x, position.y*mirrored, position.z, 1.0);
    depth = gl_Position.w;
    shade = color;
    world = position;
  }
`;

// pass: 0 picture, 1 mirror image for the floor, 2 only what shines, 3 plain overlay
const neonFragment = `
  #extension GL_OES_standard_derivatives : enable
  precision highp float;
  varying vec3 shade;
  varying vec3 world;
  varying vec3 rims;
  varying float depth;
  uniform float opacity;
  uniform int pass;
  uniform vec3 eye;
  uniform vec2 screen;
  uniform vec2 mapSize;
  uniform float time;
  uniform float standOut;
  uniform sampler2D lightMap;
  uniform sampler2D mirror;
  uniform vec4 lampSpot[${DYNAMIC_LIGHTS}];
  uniform vec3 lampColor[${DYNAMIC_LIGHTS}];

  float hash(vec2 p) {
    p = fract(p*vec2(123.34,456.21));
    p += dot(p,p+45.32);
    return fract(p.x*p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  float cloud(vec2 p) {
    return noise(p)*.55+noise(p*2.1+7.3)*.29+noise(p*4.7+1.9)*.16;
  }

  void main() {
    bool shines = shade.r > 1.5;
    vec3 base = shines ? shade-2.0 : shade;
    if (pass==3) {
      gl_FragColor = vec4(base,opacity);
      return;
    }
    if (pass==2) {
      gl_FragColor = vec4(shines ? base*base : vec3(0),1.0);
      return;
    }
    if (pass==1 && world.y<.03) discard;
    if (world.y<-3.0) {
      // Far below the deck lie the lights of the lower hull.
      vec2 block = floor(world.xz/2.6), inside = fract(world.xz/2.6);
      float tall = hash(block);
      vec2 cell = floor(inside*7.0), dotted = abs(fract(inside*7.0)-.5);
      float lit = step(.80,hash(block*7.0+cell))*step(max(dotted.x*1.0,dotted.y*2.2),.30)*step(.35,tall);
      vec3 tone = tall>.82 ? vec3(1.0,.20,.55) : tall>.62 ? vec3(.10,.72,1.0) : vec3(1.0,.55,.22);
      float street = smoothstep(.06,.0,min(inside.x,inside.y));
      float away = 1.0-smoothstep(14.0,46.0,length(world.xz-eye.xz));
      vec3 deep = vec3(.014,.014,.032)*(1.0+tall)+tone*lit*(.16+.10*sin(time*.7+tall*40.0))+vec3(.10,.05,.13)*street*.5;
      gl_FragColor = vec4(deep*away+vec3(.010,.010,.024),1.0);
      return;
    }
    vec3 toEye = normalize(eye-world);
    vec3 normal = normalize(cross(dFdx(world),dFdy(world)));
    if (dot(normal,toEye)<0.0) normal = -normal;
    vec3 own = base;
    base = pow(base,vec3(1.35));

    vec2 spot = (world.xz+normal.xz*.32)/mapSize+.5;
    vec4 baked = texture2D(lightMap,spot);
    float rim = min(rims.x,min(rims.y,rims.z));
    vec3 neon = baked.rgb*2.4*mix(1.0,.55,clamp(world.y/1.5,0.0,1.0));
    vec3 shine = vec3(0);
    for (int i=0;i<${DYNAMIC_LIGHTS};i++) {
      vec3 way = lampSpot[i].xyz-world;
      float far = length(way);
      float near = max(0.0,1.0-far/max(.001,lampSpot[i].w));
      vec3 dir = way/max(far,.001);
      neon += lampColor[i]*near*near*(.35+.65*max(dot(normal,dir),0.0));
      shine += lampColor[i]*near*pow(max(dot(normal,normalize(dir+toEye)),0.0),24.0);
    }
    vec3 ambient = mix(vec3(.13,.14,.21),vec3(.27,.31,.42),normal.y*.5+.5)*standOut;
    bool floorPart = normal.y>.9 && world.y<.02;
    vec3 result;
    if (floorPart && pass==0) {
      float dirt = cloud(world.xz*1.3);
      float scratch = smoothstep(.80,.95,noise(vec2(world.x*1.7+world.z*9.0,world.z*1.1-world.x*2.0)));
      float wet = smoothstep(.44,.60,cloud(world.xz*.42+3.7));
      base *= mix(.45,1.15,dirt)+scratch*.18;
      base *= mix(.55,1.0,smoothstep(0.0,.05,rim));
      result = base*(ambient+neon*1.25)*(1.0-.45*wet);
      vec2 ripple = (vec2(noise(world.xz*7.0+time*.25),noise(world.zx*7.0-time*.2))-.5)*mix(.030,.007,wet);
      vec3 seen = texture2D(mirror,gl_FragCoord.xy/screen+ripple).rgb;
      result += seen*mix(.14,.78,wet)+neon*wet*.045;
      // Dirt and darkness gather where something stands on the floor.
      result *= mix(.22,1.0,baked.a);
    } else {
      bool droid = standOut>1.5;
      float dirt = droid ? .72 : cloud(vec2(world.x+world.z,world.y*2.0-world.x)*1.9);
      base *= mix(.60,1.12,dirt);
      if (!droid) base *= mix(.45,1.0,smoothstep(0.0,.50,world.y));
      // Grooves run along the edges, and the edges themselves are worn down to bare metal.
      float fine = max(.004,fwidth(rim)*1.2);
      base *= mix(droid ? .62 : .42,1.0,smoothstep(fine,fine*2.0+.006,abs(rim-.050)));
      float worn = 1.0-smoothstep(.010,.018+fine,rim);
      worn *= droid ? .30 : smoothstep(.34,.62,cloud(world.xz*3.1+world.y*4.0));
      float glancing = pow(1.0-max(dot(normal,toEye),0.0),3.0);
      vec3 bounce = reflect(-toEye,normal);
      vec3 around = texture2D(lightMap,spot+bounce.xz*1.5/mapSize).rgb*2.4;
      result = base*(ambient+neon*1.15)+shine*.45;
      // Metal picks up the colour of the lamps around it.
      result += around*(.055+.45*glancing);
      result += worn*(neon*.30+around*.20+ambient*.30);
      if (droid) result += glancing*vec3(.10,.12,.16);
    }
    if (shines) result = own*own*1.9+.10;
    float mist = cloud(world.xz*.35+vec2(time*.05,-time*.03));
    if (!shines) result += neon*mist*.05;
    result = mix(result,vec3(.018,.016,.040),smoothstep(12.0,40.0,depth)*.75);
    if (pass==0) {
      vec2 centre = gl_FragCoord.xy/screen-.5;
      result = 1.0-exp(-result*2.15);
      result = mix(vec3(dot(result,vec3(.3,.55,.15))),result,1.18);
      result *= 1.0-dot(centre,centre)*.75;
      result += (hash(gl_FragCoord.xy+fract(time)*61.0)-.5)*.018;
    }
    gl_FragColor = vec4(result,opacity);
  }
`;

const glowVertex = `
  attribute vec2 corner;
  varying vec2 at;
  void main() {
    at = corner*.5+.5;
    gl_Position = vec4(corner,0.0,1.0);
  }
`;
const glowFragment = `
  precision mediump float;
  varying vec2 at;
  uniform sampler2D source;
  uniform vec2 stride;
  uniform float strength;
  void main() {
    vec3 sum = texture2D(source,at).rgb*.227;
    sum += (texture2D(source,at+stride*1.38).rgb+texture2D(source,at-stride*1.38).rgb)*.316;
    sum += (texture2D(source,at+stride*3.23).rgb+texture2D(source,at-stride*3.23).rgb)*.0703;
    gl_FragColor = vec4(sum*strength,1.0);
  }
`;

// Droids wear the same dark metal as the ship. Paint is worn, only eyes and lamps shine.
const grimCache = new Map();
function grimMaterials(type, friendly, attacking) {
  const key = type.level+'|'+friendly+'|'+Boolean(attacking);
  if (!grimCache.has(key)) {
    const plain = droidMaterials(type,friendly,attacking);
    grimCache.set(key,{armor:'#313944',metal:'#666f7a',dark:'#181b22',glow:friendly ? plain.glow : '#ff5a2a',
      paint:mixHex(plain.paint,'#20242c',friendly ? .25 : .62),accent:mixHex(plain.accent,'#20242c',.58),
      light:friendly ? '#edfff8' : attacking ? '#ff2030' : '#ffb347'});
  }
  return grimCache.get(key);
}

const zoneBounds = zone => zone.bounds ?? [zone.x<0 ? -13 : 0,zone.z<0 ? -11 : 0,zone.x<0 ? 0 : 13,zone.z<0 ? 0 : 11];

// Decides where strips, signs, pipes and vents go. The same deck always gets the same decoration.
function decorateDeck(deck) {
  const seed = ships.indexOf(ship)*31+deckIndex*7;
  const {lamp} = ship.surface;
  const strips = [], vents = [], lights = [];
  const free = (x,z,reach) => deck.doorways.every(door=>Math.hypot(door.x-x,door.z-z)>reach) &&
    deck.furniture.every(item=>Math.abs(item.x-x)>item.w/2+.35 || Math.abs(item.z-z)>item.d/2+.35);
  deck.zones.forEach((zone,index)=>{
    const [left,top,right,bottom] = zoneBounds(zone);
    const chance = lightNumber(seed,index);
    const main = chance<.36 ? lamp : signColors[Math.floor(chance*97)%signColors.length];
    const second = signColors[Math.floor(lightNumber(seed,index,3)*signColors.length)];
    const sides = [];
    for (const [wide,fixed,from,to,facing] of [[true,top,left,right,1],[true,bottom,left,right,-1],[false,left,top,bottom,1],[false,right,top,bottom,-1]]) {
      const length = to-from;
      const count = Math.max(1,Math.round(length/5.5));
      for (let i=0;i<count;i++) {
        const along = from+length*(i+.5)/count;
        const x = wide ? along : fixed+facing*.21, z = wide ? fixed+facing*.21 : along;
        const inside = {x:wide ? x : x+facing*.45,z:wide ? z+facing*.45 : z};
        const onWall = deck.walls.some(wall=>Math.abs(wall.x-(wide ? along : fixed))<=wall.w/2+.12 && Math.abs(wall.z-(wide ? fixed : along))<=wall.d/2+.12);
        if (onWall && free(inside.x,inside.z,1.9)) sides.push({x,z,wide,facing,inside,order:lightNumber(seed,x,z)});
      }
    }
    sides.sort((a,b)=>a.order-b.order);
    const wanted = zone.corridor ? Math.max(1,Math.round((right-left+bottom-top)/9)) : Math.min(4,2+Math.floor((right-left)*(bottom-top)/70));
    sides.slice(0,wanted).forEach((side,i)=>{
      const tint = i%2 ? second : main;
      strips.push({...side,tint,sign:!zone.corridor && i<2});
      lights.push({...side.inside,tint,reach:zone.corridor ? 4.6 : 6.4,power:zone.corridor ? .62 : .90});
    });
    if (!zone.corridor) {
      const x = left+(right-left)*(.25+.5*lightNumber(seed,index,5)), z = top+(bottom-top)*(.25+.5*lightNumber(seed,index,6));
      if (free(x,z,1.5) && Math.abs(x-zone.x)+Math.abs(z-zone.z)>.8) vents.push({x,z});
    }
  });
  for (const {x,z} of deck.doorways) lights.push({x,z,tint:lamp,reach:2.8,power:.42});
  for (const {x,z,w,kind} of deck.furniture) {
    if (kind==='terminal') lights.push({x,z,tint:deckIndex===coreFloor(ship) ? '#b9a4ff' : '#ffd18b',reach:3.6,power:.65});
    if (kind==='reactor') lights.push({x,z,tint:'#7fe9ff',reach:6,power:1});
    if (kind==='console') lights.push({x,z,tint:'#73ffe0',reach:2.6,power:.5});
  }
  for (const shaft of shaftsAt(deckIndex)) lights.push({...shaftStop(shaft).platform,tint:shaftColor(shaft),reach:3.4,power:.6});
  const station = chargerOnDeck();
  if (station) lights.push({x:station.x,z:station.z,tint:'#b4e68b',reach:3.2,power:.6});
  return {strips,vents,lights};
}

// Spreads every light over the floor plan. Walls and furniture cast real shadows.
function bakeLight(deck, lights) {
  const width = 2*(deck.halfWidth ?? 13)+1, height = 23;
  const columns = Math.round(width*LIGHT_TEXELS), lines = Math.round(height*LIGHT_TEXELS);
  const sum = new Float32Array(columns*lines*3);
  const boxes = [...deck.walls,...deck.furniture].map(({x,z,w,d})=>[x-w/2,z-d/2,x+w/2,z+d/2]);
  const within = ([l,t,r,b],x,z) => x>l && x<r && z>t && z<b;
  for (const {x,z,tint,reach,power} of lights) {
    const color = colorChannels(tint).map(channel=>channel**1.6*power);
    const near = boxes.filter(([l,t,r,b])=>Math.max(l-x,x-r)<reach && Math.max(t-z,z-b)<reach);
    for (const [ox,oz] of [[.16,.10],[-.13,.15],[0,-.18]]) {
      const lx = x+ox, lz = z+oz;
      const others = near.filter(box=>!within(box,lx,lz) && !within(box,x,z));
      const c0 = Math.max(0,Math.floor((x-reach+width/2)*LIGHT_TEXELS)), c1 = Math.min(columns-1,Math.ceil((x+reach+width/2)*LIGHT_TEXELS));
      const l0 = Math.max(0,Math.floor((z-reach+height/2)*LIGHT_TEXELS)), l1 = Math.min(lines-1,Math.ceil((z+reach+height/2)*LIGHT_TEXELS));
      for (let line=l0;line<=l1;line++) for (let column=c0;column<=c1;column++) {
        const px = (column+.5)/LIGHT_TEXELS-width/2, pz = (line+.5)/LIGHT_TEXELS-height/2;
        const dx = px-lx, dz = pz-lz, away = Math.hypot(dx,dz);
        if (away>=reach) continue;
        let open = true;
        for (const [l,t,r,b] of others) {
          const x1 = (l-lx)/(dx || 1e-9), x2 = (r-lx)/(dx || 1e-9), z1 = (t-lz)/(dz || 1e-9), z2 = (b-lz)/(dz || 1e-9);
          const enter = Math.max(0,Math.min(x1,x2),Math.min(z1,z2)), leave = Math.min(1,Math.max(x1,x2),Math.max(z1,z2));
          // What a wall or a box itself catches is not its own shadow.
          if (enter<leave && !(px>=l && px<=r && pz>=t && pz<=b)) {
            open = false;
            break;
          }
        }
        if (!open) continue;
        const fade = (1-away/reach)**2/(1+away*away*.10)/3;
        const at = (line*columns+column)*3;
        for (let c=0;c<3;c++) sum[at+c] += color[c]*fade;
      }
    }
  }
  // The fourth channel darkens the floor next to walls and furniture.
  const pixels = new Uint8Array(columns*lines*4).fill(255);
  for (let i=0;i<columns*lines;i++) for (let c=0;c<3;c++) pixels[i*4+c] = 255*Math.min(1,sum[i*3+c]/1.2);
  const spread = .55;
  for (const [l,t,r,b] of boxes) {
    const c0 = Math.max(0,Math.floor((l-spread+width/2)*LIGHT_TEXELS)), c1 = Math.min(columns-1,Math.ceil((r+spread+width/2)*LIGHT_TEXELS));
    const l0 = Math.max(0,Math.floor((t-spread+height/2)*LIGHT_TEXELS)), l1 = Math.min(lines-1,Math.ceil((b+spread+height/2)*LIGHT_TEXELS));
    for (let line=l0;line<=l1;line++) for (let column=c0;column<=c1;column++) {
      const px = (column+.5)/LIGHT_TEXELS-width/2, pz = (line+.5)/LIGHT_TEXELS-height/2;
      const away = Math.hypot(Math.max(l-px,0,px-r),Math.max(t-pz,0,pz-b));
      const at = (line*columns+column)*4+3;
      pixels[at] = Math.min(pixels[at],255*Math.min(1,away/spread)**.7);
    }
  }
  return {columns,lines,pixels,size:[width,height]};
}

// Shots, blasts and pilots light up their surroundings.
function movingLights(pilots) {
  const list = [];
  for (const blast of activeDeck().blasts) {
    const left = clamp((blast.until-missionTime)/(blast.duration ?? .32),0,1);
    if (blast.strike===undefined) list.push({x:blast.x,y:.7,z:blast.z,reach:5.5,tint:'#ff9348',power:2.4*left});
  }
  for (const body of pilots) {
    list.push({x:body.x,y:.8,z:body.z,reach:2.7,tint:body.paint ?? '#71edca',power:.55*(1-dissolved(body))});
    if (body.zap || body.bound) list.push({x:body.x+Math.sin(body.heading)*.8,y:.6,z:body.z+Math.cos(body.heading)*.8,reach:4,tint:'#4fc3ff',power:1.2+Math.random()*.8});
  }
  for (const shot of shots) if (!shot.tray) list.push({x:shot.x,y:.45,z:shot.z,reach:3,tint:shot.friendly ? '#5fffd0' : '#ff7a4a',power:1.1});
  return list.sort((a,b)=>distance(a,player)-distance(b,player)).slice(0,DYNAMIC_LIGHTS);
}

function graphicsControl(onChange) {
  const control = document.createElement('div');
  control.className = 'language-control';
  control.setAttribute('role','group');
  control.setAttribute('aria-label',t('Grafik'));
  const caption = document.createElement('span');
  caption.textContent = t('Grafik');
  const choices = document.createElement('div');
  control.append(caption,choices);
  for (const [style,name] of [['neon','Neon'],['classic','Klassisch (schneller)']]) {
    const button = dialogButton(t(name),()=>{
      graphicsStyle = style;
      try {
        localStorage.setItem(graphicsStorageKey,style);
      } catch {
        // The choice still applies to this session.
      }
      onChange();
      document.querySelector('[data-graphics="'+style+'"]')?.focus();
    },choices);
    button.dataset.graphics = style;
    button.setAttribute('aria-pressed',graphicsStyle===style);
  }
  return control;
}

// ---------------------------------------------------------------- Frame meter

const frameMeterStorageKey = 'neon-rebels.frame-meter';
const FRAME_SAMPLES = 120;
const frameMeter = {on:false,last:0,shownAt:0,frames:[]};
try {
  frameMeter.on = localStorage.getItem(frameMeterStorageKey)==='1';
} catch {
  // Without storage the meter starts hidden.
}

function showFrameMeter(on) {
  Object.assign(frameMeter,{on,last:0,shownAt:0,frames:[]});
  $('#frame-meter').hidden = !on;
  try {
    localStorage.setItem(frameMeterStorageKey,on ? '1' : '0');
  } catch {
    // The choice still applies to this session.
  }
}

// now is the time of the picture, work the milliseconds our own code needed for it.
function measureFrame(now, work) {
  if (!frameMeter.on) return;
  const step = now-frameMeter.last;
  frameMeter.last = now;
  // A hidden window draws nothing, that is not a slow picture.
  if (step<=0 || step>1000) return;
  const {frames} = frameMeter;
  frames.push([step,work]);
  if (frames.length>FRAME_SAMPLES) frames.shift();
  if (now-frameMeter.shownAt<250) return;
  frameMeter.shownAt = now;
  const mean = part => frames.reduce((sum,frame)=>sum+frame[part],0)/frames.length;
  const number = (value,digits) => value.toLocaleString(language,{minimumFractionDigits:digits,maximumFractionDigits:digits});
  const meter = $('#frame-meter');
  const [headline,graph,details] = meter.children;
  headline.textContent = t('{count} Bilder/s',{count:Math.round(1000/mean(0))});
  const share = Math.round(world.width/Math.max(1,world.clientWidth*Math.min(devicePixelRatio || 1,2))*100);
  details.textContent = [
    t('Bildzeit {mean} ms, längste {worst} ms',{mean:number(mean(0),1),worst:number(Math.max(...frames.map(([step])=>step)),1)}),
    t('Rechenzeit {work} ms',{work:number(mean(1),1)}),
    t('Auflösung {size} ({share} %)',{size:world.width+' × '+world.height,share})
  ].join('\n');
  const pen = graph.getContext('2d'), {width,height} = graph, bar = width/FRAME_SAMPLES, scale = height/50;
  pen.clearRect(0,0,width,height);
  frames.forEach(([step],index)=>{
    pen.fillStyle = step<18.5 ? '#71edca' : step<35 ? '#ffb347' : '#ff4b3a';
    const tall = Math.min(height,step*scale);
    pen.fillRect(index*bar,height-tall,bar-.5,tall);
  });
  pen.fillStyle = '#ffffff80';
  pen.fillRect(0,height-1000/60*scale,width,1);
}

function frameMeterControl() {
  const control = document.createElement('div');
  control.className = 'language-control';
  const button = dialogButton('',()=>{
    showFrameMeter(!frameMeter.on);
    label();
  },control);
  const label = () => {
    button.textContent = t(frameMeter.on ? 'Framemeter ausschalten' : 'Framemeter einschalten');
    button.setAttribute('aria-pressed',frameMeter.on);
  };
  label();
  button.style.justifySelf = 'start';
  return control;
}
