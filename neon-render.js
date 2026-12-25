'use strict';

// Camera, picking and the 3D picture of the deck.

function rayBoxDistance(origin, direction, min, max) {
  let enter = 0, leave = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    if (Math.abs(direction[axis]) < 1e-8) {
      if (origin[axis] < min[axis] || origin[axis] > max[axis]) return Infinity;
      continue;
    }
    const a = (min[axis] - origin[axis]) / direction[axis];
    const b = (max[axis] - origin[axis]) / direction[axis];
    enter = Math.max(enter, Math.min(a,b));
    leave = Math.min(leave, Math.max(a,b));
    if (enter > leave) return Infinity;
  }
  return enter;
}

function droidHoverHeight(body) {
  const hover = levelOf(body).hover;
  return hover ? hover + .055*Math.sin(missionTime*3.1 + body.x*.4 + body.z*.3) : 0;
}

function droidUnderPointer(origin, direction, robots, obstacles) {
  let picked = null, nearest = Infinity;
  for (const body of robots) {
    const level = levelOf(body).level;
    const radius = .50 + level * .00010;
    const lift = droidHoverHeight(body);
    const min = [body.x-radius, .025 + lift, body.z-radius];
    const max = [body.x+radius, droidModelHeights.get(level) + lift, body.z+radius];
    const distance = rayBoxDistance(origin, direction, min, max);
    if (distance < nearest) {
      nearest = distance;
      picked = body;
    }
  }
  if (!picked) return null;
  for (const {x,z,w,d,kind,open} of obstacles) {
    const height = kind === 'reactor' ? 1.66 : kind === 'table' ? .63 : kind === 'terminal' ? 1.20 : kind === 'cabinet' ? 1.25 : kind ? .97 : open === false ? 1.17 : 1.38;
    if (rayBoxDistance(origin, direction, [x-w/2,0,z-d/2], [x+w/2,height,z+d/2]) < nearest) return null;
  }
  return picked;
}

function cameraBasis() {
  const {yaw,pitch,zoom} = mapCamera();
  const target = [player.x,.32,player.z];
  const horizontal = Math.cos(pitch) * zoom;
  const eye = [target[0]+Math.sin(yaw)*horizontal,
    target[1]+Math.sin(pitch)*zoom,target[2]+Math.cos(yaw)*horizontal];
  const back = normalize(eye.map((value, index) => value - target[index]));
  const right = normalize(vectorCross([0,1,0],back));
  const up = vectorCross(back,right);
  return {eye,right,up,back,focal:1/Math.tan(Math.PI/7)};
}

function pointerRay(view,point,width,height) {
  const horizontal = (2*point.x/width-1)*width/height/view.focal;
  const vertical = (1-2*point.y/height)/view.focal;
  return normalize(view.back.map((value,axis)=>-value+view.right[axis]*horizontal+view.up[axis]*vertical));
}

// The direction from the droid to whatever lies under the mouse pointer.
function pointerAim() {
  if (steersByEye()) return angleDelta(0,look.yaw);
  const point = aimWithPointer && hoverPoint && mapPoint(hoverPoint);
  if (!point?.w || !point.h) return null;
  const view = cameraBasis();
  const ray = pointerRay(view,point,point.w,point.h);
  const bodies = [...foes(),...(arena?.versus ? mates().map(mate=>mate.body) : [])];
  const target = droidUnderPointer(view.eye,ray,bodies.filter(foe=>canSeeDroid(player,foe)),sightObstacles());
  if (ray[1]>=0 && !target) return null;
  const depth = ray[1]<0 ? (.42-view.eye[1])/ray[1] : 0;
  const spot = target ?? {x:view.eye[0]+ray[0]*depth,z:view.eye[2]+ray[2]*depth};
  return distance(player,spot)>.10 ? aimAt(player,spot) : null;
}

// Collects corners of nine numbers each and keeps its memory from picture to picture.
class CornerBatch {
  constructor(room = 4096) {
    this.data = new Float32Array(room);
    this.length = 0;
  }
  push(a,b,c,d,e,f,g,h,i) {
    if (this.length+9>this.data.length) {
      const larger = new Float32Array(this.data.length*2);
      larger.set(this.data);
      this.data = larger;
    }
    const {data,length:at} = this;
    data[at] = a; data[at+1] = b; data[at+2] = c; data[at+3] = d; data[at+4] = e; data[at+5] = f; data[at+6] = g; data[at+7] = h; data[at+8] = i;
    this.length = at+9;
  }
  empty() {
    this.length = 0;
    return this;
  }
  get used() { return this.data.subarray(0,this.length); }
}

function makeRenderer() {
  const gl = world.getContext('webgl', {alpha:false, antialias:true});
  if (!gl) throw new Error(t('WebGL ist in diesem Browser nicht verfügbar.'));
  function compile(kind, source) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, `
    attribute vec3 position;
    attribute vec3 color;
    uniform mat4 viewProjection;
    varying vec3 shade;
    varying float depth;
    void main() {
      gl_Position = viewProjection * vec4(position, 1.0);
      depth = gl_Position.w;
      shade = color;
    }
  `));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec3 shade;
    varying float depth;
    uniform float opacity;
    void main() {
      float haze = smoothstep(13.0, 42.0, depth) * 0.58;
      gl_FragColor = vec4(mix(shade, vec3(0.037, 0.062, 0.083), haze), opacity);
    }
  `));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const neon = makeNeon();
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(.027,.047,.063,1);
  const classic = locate(program,['viewProjection','opacity']);
  let active = classic;

  const dynamicBuffer = gl.createBuffer();
  const cachedColors = new Map();
  let neonOn = false;

  function locate(linked, names) {
    const at = {program:linked,position:gl.getAttribLocation(linked,'position'),color:gl.getAttribLocation(linked,'color'),edges:gl.getAttribLocation(linked,'edges')};
    for (const name of names) at[name] = gl.getUniformLocation(linked,name);
    return at;
  }

  // Everything the neon look needs besides the geometry. Without shader derivatives there is only the classic look.
  function makeNeon() {
    if (!gl.getExtension('OES_standard_derivatives')) return null;
    const build = (vertex,fragment) => {
      const linked = gl.createProgram();
      gl.attachShader(linked,compile(gl.VERTEX_SHADER,vertex));
      gl.attachShader(linked,compile(gl.FRAGMENT_SHADER,fragment));
      gl.linkProgram(linked);
      if (!gl.getProgramParameter(linked,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(linked));
      return linked;
    };
    try {
      const main = locate(build(neonVertex,neonFragment),['viewProjection','opacity','mirrored','pass','eye','screen','origin','mapSize','time','standOut','lightMap','mirror','lampSpot','lampColor']);
      const glow = build(glowVertex,glowFragment);
      const corners = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,corners);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const empty = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,empty);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      return {main,glow,corners,empty,corner:gl.getAttribLocation(glow,'corner'),
        source:gl.getUniformLocation(glow,'source'),stride:gl.getUniformLocation(glow,'stride'),strength:gl.getUniformLocation(glow,'strength'),targets:{}};
    } catch (error) {
      console.warn(error);
      return null;
    }
  }

  function smoothTexture() {
    for (const [name,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D,name,value);
    }
  }

  function makeTarget(width, height, withDepth) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    smoothTexture();
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    let depth = null;
    if (withDepth) {
      depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return {width,height,texture,frame,depth};
  }

  // Map and 3D window each keep their own set of intermediate pictures.
  function neonTargets(slot, w, h) {
    const known = neon.targets[slot];
    if (known?.w===w && known.h===h) return known;
    for (const {texture,frame,depth} of known?.list ?? []) {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(frame);
      if (depth) gl.deleteRenderbuffer(depth);
    }
    const part = share => [Math.max(1,Math.round(w*share)),Math.max(1,Math.round(h*share))];
    const [mirror,glow,blur] = [makeTarget(...part(.5),true),makeTarget(...part(.25),true),makeTarget(...part(.25),false)];
    return neon.targets[slot] = {w,h,mirror,glow,blur,list:[mirror,glow,blur]};
  }

  // Draws the scene three times: as mirror image, as picture and only what shines.
  function drawNeon(view, scene, roof, count, pilots, {slot,x:left,y:low,w,h}) {
    const {main} = neon, {mirror,glow,blur} = neonTargets(slot,w,h);
    const aimAtWindow = target => target ? gl.viewport(0,0,target.width,target.height) : gl.viewport(left,low,w,h);
    gl.useProgram(main.program);
    active = main;
    gl.uniformMatrix4fv(main.viewProjection,false,view.matrix);
    gl.uniform1f(main.opacity,1);
    gl.uniform1f(main.time,missionTime%600);
    gl.uniform2f(main.mapSize,...scene.light.size);
    gl.uniform1i(main.lightMap,0);
    gl.uniform1i(main.mirror,1);
    const spots = new Float32Array(DYNAMIC_LIGHTS*4), colors = new Float32Array(DYNAMIC_LIGHTS*3);
    movingLights(pilots).forEach(({x,y,z,reach,tint,power},index)=>{
      spots.set([x,y,z,reach],index*4);
      colors.set(rgb(tint).map(channel=>channel*power),index*3);
    });
    gl.uniform4fv(main.lampSpot,spots);
    gl.uniform3fv(main.lampColor,colors);
    const texture = (unit,name) => {
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(gl.TEXTURE_2D,name);
    };
    texture(0,scene.light.texture);
    const draw = (target,pass,flip,reflection) => {
      texture(1,reflection);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target?.frame ?? null);
      aimAtWindow(target);
      gl.uniform2f(main.origin,target ? 0 : left,target ? 0 : low);
      gl.clearColor(...(pass===2 ? [0,0,0] : [.012,.012,.028]),1);
      if (!target) gl.enable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.SCISSOR_TEST);
      gl.uniform1i(main.pass,pass);
      gl.uniform1f(main.mirrored,flip);
      gl.uniform3f(main.eye,view.eye[0],view.eye[1]*flip,view.eye[2]);
      gl.uniform2f(main.screen,target?.width ?? w,target?.height ?? h);
      gl.uniform1f(main.standOut,1);
      drawBuffer(scene.buffer,scene.count);
      if (roof) drawBuffer(roof.buffer,roof.count);
      // Droids must stay easy to spot in dark corners.
      gl.uniform1f(main.standOut,2.0);
      drawBuffer(dynamicBuffer,count);
    };
    draw(mirror,1,-1,neon.empty);
    draw(glow,2,1,neon.empty);
    gl.useProgram(neon.glow);
    gl.disable(gl.DEPTH_TEST);
    gl.uniform1i(neon.source,1);
    const smear = (from,to,x,y,strength) => {
      texture(1,from.texture);
      gl.bindFramebuffer(gl.FRAMEBUFFER,to?.frame ?? null);
      aimAtWindow(to);
      gl.uniform2f(neon.stride,x/from.width,y/from.height);
      gl.uniform1f(neon.strength,strength);
      gl.bindBuffer(gl.ARRAY_BUFFER,neon.corners);
      gl.vertexAttribPointer(neon.corner,2,gl.FLOAT,false,0,0);
      gl.enableVertexAttribArray(neon.corner);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
    for (const reach of [1,2.2,4]) {
      smear(glow,blur,reach,0,1.06);
      smear(blur,glow,0,reach,1.06);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(main.program);
    draw(null,0,1,mirror.texture);
    gl.useProgram(neon.glow);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE);
    smear(glow,null,0,0,.95);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(main.program);
    gl.uniform1i(main.pass,3);
  }

  // Dark, used equipment. Every piece keeps the footprint of its plain counterpart.
  function neonFurniture(mesh, deck, {x,z,w,d,kind}) {
    const steel = '#3a424d', black = '#171a20', pale = '#6a747f', rust = '#70402c', red = '#ff2a3a', amber = '#ffb347';
    const seed = lightNumber(x,z), core = kind==='terminal' && deckIndex===coreFloor(ship);
    const part = (u,y,v,width,height,depth,tint) => box(mesh,x+u,y,z+v,width,height,depth,tint);
    // A body with sloping shoulders instead of a plain block.
    const body = (u,y,v,width,height,depth,slope,tint) => {
      const hw = width/2, hd = depth/2, top = y+height, low = top-slope;
      box(mesh,x+u,y,z+v,width,height-slope,depth,tint);
      const at = (a,b,level,cut) => [x+u+a*(hw-cut),level,z+v+b*(hd-cut)];
      const ring = [[-1,-1],[1,-1],[1,1],[-1,1]];
      quad(mesh,...ring.map(([a,b])=>at(a,b,top,slope*.8)),tint,1);
      ring.forEach(([a,b],side)=>{
        const [e,f] = ring[(side+1)%4];
        quad(mesh,at(a,b,low,0),at(e,f,low,0),at(e,f,top,slope*.8),at(a,b,top,slope*.8),tint,[.80,.90,.72,.94][side]);
      });
    };
    // A cable runs across the floor to the nearest wall.
    const nearest = deck.walls.map(wall=>{
      const wx = clamp(x,wall.x-wall.w/2,wall.x+wall.w/2), wz = clamp(z,wall.z-wall.d/2,wall.z+wall.d/2);
      return {wx,wz,far:Math.hypot(wx-x,wz-z)};
    }).sort((a,b)=>a.far-b.far)[0];
    if (kind!=='table' && kind!=='cargo' && nearest?.far<3.4) {
      const {wx,wz} = nearest, bend = (seed-.5)*.5;
      for (const shift of [-.07,.05]) {
        const mx = x+bend+shift, mz = z+bend-shift;
        box(mesh,(mx+wx)/2,.004,mz,Math.abs(mx-wx)+.05,.035,.05,shift<0 ? '#1d2027' : '#4a2a26');
        box(mesh,wx,.004,(mz+wz)/2,.05,.035,Math.abs(mz-wz)+.05,shift<0 ? '#1d2027' : '#4a2a26');
      }
    }
    if (kind!=='table') {
      part(0,.0,0,w+.16,.05,d+.16,black);
      for (const u of [-1,1]) for (const v of [-1,1]) part(u*(w/2+.02),.05,v*(d/2+.02),.10,.03,.10,pale);
    }
    if (kind==='cargo') {
      const tone = ['#5a3630','#39444f','#4d4a38'][Math.floor(seed*3)];
      body(0,.06,0,w,.80,d,.07,tone);
      for (const u of [-.46,-.23,0,.23,.46]) for (const v of [-1,1]) part(w*u,.10,v*d/2,.07,.66,.05,steel);
      for (const u of [-1,1]) for (const v of [-1,1]) part(u*(w/2-.03),.06,v*(d/2-.03),.12,.84,.12,black);
      part(-w*.12,.861,0,.10,.012,d*.94,black);
      part(w*.30,.861,-.12,.34,.010,.34,'#a8761c');
      part(w*.30,.871,-.12,.18,.008,.18,black);
      part(w*.38,.60,d/2+.03,.14,.07,.03,red);
      if (seed>.35) {
        body(-w*.24,.87,d*.10,.62,.34,.50,.05,seed>.7 ? '#39444f' : '#5a3630');
        part(-w*.24,1.02,d*.10+.26,.30,.03,.02,amber);
      }
    } else if (kind==='machinery') {
      body(-w*.12,.05,0,w*.72,.72,d*.86,.12,steel);
      for (let i=0;i<6;i++) part(-w*.38+i*.17,.76,0,.05,.13,d*.62,black);
      body(w*.36,.05,0,w*.24,.56,d*.70,.06,rust);
      prism(mesh,x+w*.36,.60,z-d*.16,.13,.34,pale,8);
      prism(mesh,x+w*.36,.60,z+d*.18,.09,.22,pale,8);
      part(w*.12,.86,-d*.16,w*.50,.09,.11,pale);
      for (const v of [-1,1]) {
        for (let i=0;i<4;i++) part(-w*.34+i*.20,.24,v*d*.43,.11,.30,.03,i%2 ? black : amber);
        part(w*.14,.42,v*d*.44,.16,.16,.03,'#20242b');
        part(w*.14,.47,v*d*.455,.06,.06,.02,red);
      }
    } else if (kind==='console') {
      body(0,.05,0,w,.52,d*.80,.05,steel);
      const slab = (from,to,width,tint,lift) => quad(mesh,[x-width/2,.60+lift,z+from],[x+width/2,.60+lift,z+from],[x+width/2,.98+lift,z+to],[x-width/2,.98+lift,z+to],tint,1);
      part(0,.55,-d*.28,w*.96,.45,d*.22,black);
      slab(d*.10,-d*.17,w*.92,'#20252d',0);
      for (const [i,tint] of ['#19d3ff',red,'#19d3ff'].entries()) {
        const middle = (i-1)*w*.30;
        for (let line=0;line<4;line++) {
          const length = .10+.28*lightNumber(seed,i,line), v = d*.055-line*.055, y = .60+(d*.10-v)/(d*.27)*.38+.012;
          part(middle-.19+length/2,y,v,length,.010,.022,tint);
        }
      }
      for (let i=0;i<9;i++) part(-w*.38+i*w*.095,.57,d*.24,.09,.035,.13,i===4 ? amber : '#535d69');
      for (const u of [-1,1]) part(u*w*.47,.05,0,.08,.98,d*.50,black);
    } else if (kind==='terminal') {
      body(0,.05,0,w*.92,.70,d*.80,.08,steel);
      part(0,.74,0,w*.60,.16,d*.46,black);
      part(-w*.14,.90,0,w*.34,.36,d*.92,black);
      quad(mesh,[x+w*.05,.95,z-d*.40],[x+w*.05,.95,z+d*.40],[x+w*.02,1.21,z+d*.40],[x+w*.02,1.21,z-d*.40],'#ffd18b',1);
      part(-w*.14,1.262,0,w*.20,.012,d*.74,'#ffd18b');
      for (const v of [-1,1]) {
        part(0,.16,v*d*.41,w*.56,.42,.05,black);
        part(0,.48,v*d*.445,w*.36,.035,.02,'#7adac3');
      }
      if (core) {
        // The main computer towers above every other console and carries five sockets.
        for (const side of [-1,1]) {
          body(0,0,side*(d/2+.20),w+.14,2.02,.32,.10,'#2b3040');
          for (let i=0;i<5;i++) part(0,.42+i*.28,side*(d/2+.37),w*.52,.06,.03,i%2 ? '#b9a4ff' : red);
          part(0,2.02,side*(d/2+.20),w*.55,.04,.10,'#b9a4ff');
        }
        part(0,1.72,0,w*.5,.30,d+.1,'#2b3040');
        partKinds.forEach((piece,index)=>part(0,2.02,(index-2)*d*.19,.30,.05,.16,circuitParts[piece].color));
      }
    } else if (kind==='cabinet') {
      body(0,.05,0,w,1.20,d,.06,steel);
      for (const u of [-.22,0,.22]) part(w*u,1.251,0,.07,.014,d*.62,black);
      for (const v of [-1,1]) {
        for (const u of [-1,1]) part(u*w*.235,.16,v*d/2,w*.43,.98,.03,'#272d36');
        for (let i=0;i<4;i++) part(-w*.235,.28+i*.07,v*(d/2+.016),w*.30,.025,.02,black);
        part(w*.05,.55,v*(d/2+.03),.045,.26,.05,pale);
        part(w*.27,.92,v*(d/2+.02),.17,.10,.02,black);
        part(w*.24,.945,v*(d/2+.032),.05,.05,.012,'#78cfe4');
        part(w*.31,.945,v*(d/2+.032),.05,.05,.012,seed>.5 ? red : amber);
        part(-w*.235,.96,v*(d/2+.018),w*.26,.06,.02,'#a8761c');
      }
    } else if (kind==='reactor') {
      prism(mesh,x,0,z,1.12,.22,black);
      prism(mesh,x,.22,z,.98,.16,steel);
      prism(mesh,x,.38,z,.46,1.10,'#7fe9ff',10);
      for (const [level,size] of [[.38,.66],[.78,.56],[1.16,.56],[1.46,.66]]) prism(mesh,x,level,z,size,.10,black,10);
      prism(mesh,x,1.56,z,.60,.20,steel,8,0,.40);
      for (let i=0;i<4;i++) {
        const angle = Math.PI/4+i*Math.PI/2, px = x+Math.sin(angle)*.86, pz = z+Math.cos(angle)*.86;
        box(mesh,px,.10,pz,.24,1.42,.30,steel,angle);
        box(mesh,x+Math.sin(angle)*.62,1.40,z+Math.cos(angle)*.62,.14,.14,.52,pale,angle);
        box(mesh,x+Math.sin(angle)*1.02,.70,z+Math.cos(angle)*1.02,.10,.34,.03,red,angle);
      }
    } else {
      body(0,.44,0,w,.12,d,.03,steel);
      for (const u of [-1,1]) for (const v of [-1,1]) part(u*w*.42,0,v*d*.38,.09,.45,.09,black);
      part(0,.12,0,w*.84,.05,.07,black);
      part(-w*.26,.561,.04,.46,.014,.32,black);
      part(-w*.26,.576,.04,.38,.008,.24,'#19d3ff');
      part(w*.14,.56,-d*.16,.12,.17,.12,rust);
      part(w*.28,.56,d*.14,.26,.10,.20,'#4d4a38');
      part(w*.30,.66,d*.14,.05,.03,.05,red);
      for (const [u,v] of [[-.30,-.66],[.30,-.66],[0,.66]]) {
        prism(mesh,x+w*u,0,z+d*v,.09,.30,black,6);
        prism(mesh,x+w*u,.30,z+d*v,.21,.07,rust,8);
      }
    }
  }

  // Strips, signs, pipes, cables and vents along the walls. None of it blocks the way.
  function neonDecoration(mesh, deck, {strips,vents}) {
    const place = (side,along,out,y,length,height,depth,tint) => {
      const x = side.x+(side.wide ? along : side.facing*out), z = side.z+(side.wide ? side.facing*out : along);
      box(mesh,x,y,z,side.wide ? length : depth,height,side.wide ? depth : length,tint);
    };
    for (const [index,side] of strips.entries()) {
      const {tint} = side;
      if (side.sign) {
        // Invented glyphs, no real letters.
        place(side,0,-.02,.52,2.3,.62,.06,'#14161f');
        place(side,0,.02,1.15,2.3,.035,.05,tint);
        place(side,0,.02,.50,2.3,.035,.05,tint);
        for (let i=0;i<5;i++) {
          const at = -.86+i*.43, form = Math.floor(lightNumber(index,i,side.x)*4);
          if (form!==1) place(side,at-.11,.03,.62,.045,.42,.03,tint);
          if (form!==2) place(side,at+.11,.03,.62,.045,.42,.03,tint);
          if (form!==3) place(side,at,.03,.80,.22,.045,.03,tint);
          if (form%2) place(side,at,.03,1.0,.22,.045,.03,tint);
        }
      } else {
        place(side,0,-.02,.86,2.9,.13,.05,'#14161f');
        place(side,0,.02,.90,2.7,.05,.05,tint);
      }
    }
    for (const {x,z,w,d} of deck.walls) {
      const wide = w>d, length = Math.max(w,d);
      if (length<1.4) continue;
      const half = Math.min(w,d)/2;
      for (const facing of [-1,1]) {
        const side = {x,z,wide,facing};
        place(side,0,half+.05,1.13,length-.1,.09,.09,'#5b4a44');
        place(side,0,half+.04,.06,length-.1,.10,.07,'#2c3340');
        for (let at=-length/2+.7;at<length/2-.4;at+=2.1) {
          place(side,at,half+.05,1.09,.13,.17,.13,'#3c4350');
          if (lightNumber(x,z,at,facing)<.45) place(side,at+.6,half+.03,.16,.07,.97,.06,'#4a3b38');
          if (lightNumber(z,at,facing,x)<.25) {
            place(side,at+1.1,half+.05,.34,.52,.44,.11,'#2b303c');
            place(side,at+.96,half+.11,.64,.05,.05,.02,lightNumber(at,x)<.5 ? '#ff4b3a' : '#24f0b4');
          }
        }
      }
    }
    for (const {x,z,w,d} of deck.doorways) {
      const vertical = w<d, span = Math.max(w,d);
      for (const side of [-1,1]) for (let i=0;i<7;i++) {
        const along = (i-3)*span/7, out = side*(Math.min(w,d)/2+.24);
        box(mesh,x+(vertical ? out : along),0,z+(vertical ? along : out),vertical ? .20 : span/7,.006,vertical ? span/7 : .20,i%2 ? '#17181c' : '#c98a1e');
      }
    }
    for (const {x,z} of vents) {
      box(mesh,x,0,z,1.5,.008,1.0,'#3a4350');
      for (let i=0;i<7;i++) box(mesh,x-.60+i*.20,.008,z,.11,.004,.84,'#090b10');
    }
  }

  function rgb(hex) {
    if (!cachedColors.has(hex)) {
      const num = Number.parseInt(hex.slice(1), 16);
      cachedColors.set(hex, [(num >> 16) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255]);
    }
    return cachedColors.get(hex);
  }

  // seams: bit 0, 1, 2 mean that the side opposite a, b, c only divides a larger surface.
  // Each corner carries its distance to the three sides, so the shader can draw worn edges and grooves.
  function triangle(mesh, a, b, c, tint, light, seams = 0) {
    // Two on top of the colour marks a surface that shines by itself.
    const shines = neonOn && shiningColors.has(tint);
    const [red,green,blue] = rgb(tint);
    const r = shines ? red+2 : red*light, g = shines ? green+2 : green*light, bv = shines ? blue+2 : blue*light;
    if (!neonOn) {
      for (const [x,y,z] of [a,b,c]) mesh.push(x,y,z,r,g,bv,0,0,0);
      return;
    }
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2], vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    const area = Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);
    const ea = area/(Math.hypot(vx-ux,vy-uy,vz-uz)+1e-9), eb = area/(Math.hypot(vx,vy,vz)+1e-9), ec = area/(Math.hypot(ux,uy,uz)+1e-9);
    // Small facets stay smooth, otherwise round shapes would look like a wire mesh.
    if (Math.min(ea,eb,ec)<.085) seams = 7;
    const fa = seams&1 ? 9 : 0, fb = seams&2 ? 9 : 0, fc = seams&4 ? 9 : 0;
    mesh.push(a[0],a[1],a[2],r,g,bv,ea+fa,fb,fc);
    mesh.push(b[0],b[1],b[2],r,g,bv,fa,eb+fb,fc);
    mesh.push(c[0],c[1],c[2],r,g,bv,fa,fb,ec+fc);
  }

  function quad(mesh, a, b, c, d, tint, light) {
    triangle(mesh, a,b,c,tint,light,2);
    triangle(mesh, a,c,d,tint,light,4);
  }

  function box(mesh, x, y, z, width, height, depth, tint, yaw = 0) {
    const dx = width / 2, dz = depth / 2;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const corners = [[-dx,-dz],[dx,-dz],[dx,dz],[-dx,dz]];
    const ring = h => corners.map(([u,v]) => [x + c*u+s*v, h, z-s*u+c*v]);
    const low = ring(y), high = ring(y + height);
    quad(mesh, high[0],high[1],high[2],high[3],tint,1);
    for (let side = 0; side < 4; side++) {
      const next = (side + 1) % 4;
      quad(mesh, low[side],low[next],high[next],high[side],tint,[.68,.78,.57,.84][side]);
    }
  }

  function prism(mesh, x, y, z, radius, height, tint, segments = 8, yaw = 0, upperRadius = radius) {
    for (let side = 0; side < segments; side++) {
      const a = yaw + side / segments * Math.PI * 2;
      const b = yaw + (side + 1) / segments * Math.PI * 2;
      const point = (angle, r, h) => [x + Math.sin(angle)*r, h, z+Math.cos(angle)*r];
      const topA = point(a, upperRadius, y+height), topB = point(b, upperRadius, y+height);
      triangle(mesh, [x,y+height,z], topA, topB, tint, 1, 6);
      quad(mesh, point(a,radius,y), point(b,radius,y), topB, topA, tint, .72 + .15*Math.sin(a));
    }
  }

  function architecture(deck) {
    const mesh = new CornerBatch(200000);
    const halfWidth = deck.halfWidth ?? 13;
    const {tint,lamp,floor} = ship.surface;
    shiningColors.add(lamp);
    const wall = mixHex('#40535c',tint,.45), cap = mixHex('#647982',tint,.6), frame = mixHex('#70888d',tint,.5);
    const tile = mixHex(deck.color,tint,.22), accentTile = mixHex(deck.color,tint,.5), corridorTile = mixHex('#334b57',tint,.3);
    box(mesh,0,-.17,0,2*halfWidth+.4,.15,22.4,'#102029');
    for (let col = 0; col < 2*halfWidth; col++) {
      for (let row = 0; row < 22; row++) {
        const isCorridor = deck.zones[roomAt({x:col-halfWidth+.5,z:row-10.5},deck)].corridor;
        const color = isCorridor ? corridorTile : floorPatterns[floor](col,row,halfWidth) ? accentTile : tile;
        box(mesh,col-halfWidth+.5,-.02,row-10.5,.974,.02,.974,color);
      }
    }
    deck.walls.forEach(({x,z,w,d}) => {
      box(mesh,x,0,z,w,1.27,d,wall);
      box(mesh,x,1.27,z,w+.07,.11,d+.07,cap);
    });
    deck.doorways.forEach(({x,z,w,d}) => {
      box(mesh,x,.01,z,w+.20,.025,d+.20,'#598677');
      const vertical = w < d;
      const frameOffset = Math.max(w,d)/2+.04;
      for (const offset of [-1,1]) {
        const px = x+(vertical ? 0 : offset*frameOffset);
        const pz = z+(vertical ? offset*frameOffset : 0);
        box(mesh,px,0,pz,.45,1.42,.45,frame);
        box(mesh,px,1.42,pz,.27,.12,.27,lamp);
      }
    });
    for (const shaft of shaftsAt(deckIndex)) {
      const {x,z} = shaftStop(shaft).platform;
      prism(mesh,x,.015,z,1.12,.10,'#4e6873');
      prism(mesh,x,.115,z,.99,.04,'#273b46');
    }
    const station = chargerOnDeck();
    if (station) {
      const {x,z} = station;
      box(mesh,x,.01,z,1.8,.10,1.55,'#486755');
      box(mesh,x,.11,z,1.58,.04,1.35,'#253f39');
      box(mesh,x,.15,z-.54,1.4,.046,.09,'#b4e68b');
      box(mesh,x,.15,z+.54,1.4,.046,.09,'#b4e68b');
      quad(mesh, [x-.34,.17,z-.12],[x+.34,.17,z-.38],[x+.15,.17,z-.05],[x-.16,.17,z+.13],'#b4e68b',1);
      quad(mesh, [x-.04,.17,z-.10],[x+.35,.17,z-.10],[x-.34,.17,z+.38],[x-.16,.17,z+.07],'#b4e68b',1);
    }
    for (const {x,z,w,d,kind} of deck.furniture) {
      if (neonOn) neonFurniture(mesh,deck,{x,z,w,d,kind});
      else if (kind === 'terminal') {
        box(mesh,x,0,z,w,1.12,d,'#9d7747');
        box(mesh,x,.76,z,w+.04,.13,d+.06,'#d4a970');
        box(mesh,x,1.12,z,w*.73,.055,d*.76,'#173440');
        box(mesh,x,1.175,z-.22,w*.47,.022,.78,'#ffd18b');
        box(mesh,x,1.175,z+.47,w*.54,.023,.24,'#7adac3');
        if (deckIndex===coreFloor(ship)) {
          // The main computer towers above every other console and carries five sockets.
          for (const side of [-1,1]) {
            box(mesh,x,0,z+side*(d/2+.16),w+.10,2.05,.26,'#39476b');
            box(mesh,x,2.05,z+side*(d/2+.16),w+.14,.08,.32,'#b9a4ff');
            box(mesh,x,.45,z+side*(d/2+.30),w*.55,1.25,.03,'#7fe9ff');
          }
          box(mesh,x,1.72,z,w*.5,.34,d+.1,'#39476b');
          partKinds.forEach((kind,index)=>box(mesh,x,2.06,z+(index-2)*d*.19,.30,.05,.20,circuitParts[kind].color));
        }
      } else if (kind === 'cabinet') {
        box(mesh,x,0,z,w,1.23,d,'#436776');
        box(mesh,x,1.23,z,w+.04,.07,d+.04,'#7796a1');
        for (const side of [-1,1]) {
          box(mesh,x,.29,z+side*d/2,w*.78,.83,.03,'#345261');
          box(mesh,x+w*.24,.61,z+side*(d/2+.03),.08,.24,.055,'#b4d7da');
          box(mesh,x-w*.25,.94,z+side*(d/2+.03),.13,.06,.025,'#78cfe4');
        }
      } else if (kind === 'reactor') {
        prism(mesh,x,0,z,1.08,.32,'#6d7890');
        prism(mesh,x,.32,z,.78,1.34,'#7fadda',8,0,.62);
        prism(mesh,x,1.10,z,.85,.13,'#a5e1f6');
      } else if (kind === 'table') {
        box(mesh,x,0,z,1.7,.47,.44,'#526368');
        box(mesh,x,.47,z,w,.16,d,'#b38763');
        for (const u of [-.85,0,.85]) {
          box(mesh,x+u,0,z-1,.52,.33,.51,'#6c5348');
          box(mesh,x+u,0,z+1,.52,.33,.51,'#6c5348');
        }
      } else {
        const outer = kind === 'cargo' ? '#9a7652' : '#647f8d';
        box(mesh,x,0,z,w,.74,d,outer);
        for (const u of [-.33,0,.33]) {
          box(mesh,x+w*u,.74,z,w*.14,.16,d+.05,kind === 'cargo' ? '#c39a6f' : '#87aaa9');
        }
        if (kind === 'console') box(mesh,x,.76,z-.24,w*.78,.20,.21,'#73ffe0');
      }
    }
    let light = null;
    if (neonOn) {
      const plan = decorateDeck(deck);
      neonDecoration(mesh,deck,plan);
      quad(mesh,[-90,-7,-90],[90,-7,-90],[90,-7,90],[-90,-7,90],'#10121c',1);
      const baked = bakeLight(deck,plan.lights);
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,baked.columns,baked.lines,0,gl.RGBA,gl.UNSIGNED_BYTE,baked.pixels);
      smoothTexture();
      light = {texture,size:baked.size};
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.used, gl.STATIC_DRAW);
    return {buffer, light, neon:neonOn, count:mesh.length / 9};
  }

  // Upper walls and ceiling. Only the view from inside needs them, the map looks through.
  function roofing(deck) {
    const mesh = new CornerBatch(60000), low = 1.38, top = 2.25;
    const {tint,lamp} = ship.surface, width = deck.halfWidth ?? 13;
    const wall = mixHex('#40535c',tint,.45), panel = mixHex('#38444e',tint,.35), beam = neonOn ? '#262c36' : mixHex('#2c3943',tint,.3);
    for (const {x,z,w,d} of deck.walls) {
      box(mesh,x,low,z,w,top-low,d,wall);
      box(mesh,x,top-.22,z,w+.16,.09,d+.16,beam);
    }
    for (const {x,z,w,d} of deck.doorways) {
      box(mesh,x,1.44,z,w+.10,top-1.44,d+.10,beam);
      box(mesh,x,1.415,z,w+.12,.03,d+.12,lamp);
    }
    for (let x=-width;x<width;x+=2) for (let z=-11;z<11;z+=2) box(mesh,x+1,top,z+1,1.98,.08,1.98,panel);
    for (let x=-width+2;x<width;x+=4) box(mesh,x,top-.13,0,.16,.13,22,beam);
    for (const [index,zone] of deck.zones.entries()) {
      const [left,upper,right,lower] = zoneBounds(zone);
      const across = right-left>lower-upper, length = across ? right-left : lower-upper;
      const count = Math.max(1,Math.round(length/3.4));
      for (let i=0;i<count;i++) {
        const along = -length/2+length*(i+.5)/count;
        const x = (left+right)/2+(across ? along : 0), z = (upper+lower)/2+(across ? 0 : along);
        box(mesh,x,top-.07,z,across ? 1.5 : .34,.07,across ? .34 : 1.5,beam);
        if (lightNumber(index,i,7)>.12) box(mesh,x,top-.085,z,across ? 1.3 : .12,.02,across ? .12 : 1.3,lamp);
      }
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,mesh.used,gl.STATIC_DRAW);
    return {buffer,count:mesh.length/9};
  }

  function drawBuffer(buffer, count) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(active.position, 3, gl.FLOAT, false, 36, 0);
    gl.vertexAttribPointer(active.color, 3, gl.FLOAT, false, 36, 12);
    if (active.edges>=0) {
      gl.vertexAttribPointer(active.edges, 3, gl.FLOAT, false, 36, 24);
      gl.enableVertexAttribArray(active.edges);
    }
    gl.enableVertexAttribArray(active.position);
    gl.enableVertexAttribArray(active.color);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  function cameraView(aspect, {eye,right,up,back,focal}, near = .15) {
    const far = 100;
    const depth = (far + near) / (near - far);
    const matrix = new Float32Array([
      right[0]*focal/aspect,up[0]*focal,back[0]*depth,-back[0],
      right[1]*focal/aspect,up[1]*focal,back[1]*depth,-back[1],
      right[2]*focal/aspect,up[2]*focal,back[2]*depth,-back[2],
      -dot(right,eye)*focal/aspect,-dot(up,eye)*focal,
      -dot(back,eye)*depth + 2*far*near/(near-far),dot(back,eye)
    ]);
    return {matrix, eye, right, up, back, focal};
  }

  function updateDroidTooltip(view, rect, obstacles) {
    const tooltip = $('#droid-tooltip');
    const byEye = steersByEye();
    const point = byEye ? {x:rect.w/2,y:rect.h/2} : hoverPoint && {x:hoverPoint.x-rect.x,y:hoverPoint.y-rect.y};
    if (!point || state !== 'play') {
      tooltip.hidden = true;
      return;
    }
    const x = point.x+rect.x, y = point.y+rect.y, width = world.clientWidth, height = world.clientHeight;
    const ray = pointerRay(view,point,rect.w,rect.h);
    const visibleFoes = foes().filter(foe => canSeeDroid(player,foe));
    const robots = player.hp > 0 && !byEye ? [player, ...visibleFoes] : visibleFoes;
    const picked = droidUnderPointer(view.eye, ray, robots, obstacles);
    tooltip.hidden = !picked;
    if (!picked) return;
    const type = levelOf(picked);
    const label = t('{droid} · Stärke {level}',{droid:t(type.name),level:type.level});
    if (tooltip.textContent !== label) tooltip.textContent = label;
    const left = clamp(x + 12, 4, Math.max(4, width - tooltip.offsetWidth - 4));
    const top = clamp(y - tooltip.offsetHeight - 8, 4, height - tooltip.offsetHeight - 4);
    tooltip.style.transform = 'translate(' + left + 'px, ' + top + 'px)';
  }

  // The triangles of a model in its own coordinates, grouped by what moves together. Colours and edge
  // distances never change, so every frame only has to place the corners.
  const droidTemplates = new Map();
  function droidTemplate(level, materials, key) {
    const name = level+'|'+key+'|'+neonOn;
    if (!droidTemplates.has(name)) {
      const groups = new Map();
      for (const {points,material,light,leg,wheel,spin,base,tray} of droidModels.get(level)) {
        const id = [leg,wheel?.radius,wheel?.y,wheel?.z,spin,base,tray].join();
        if (!groups.has(id)) groups.set(id,{leg,wheel,rotor:spin,onHull:base,tray,corners:new CornerBatch(512)});
        polygon(groups.get(id).corners,points,materials[material],light);
      }
      droidTemplates.set(name,[...groups.values()].map(group=>({...group,corners:group.corners.used.slice()})));
    }
    return droidTemplates.get(name);
  }

  function polygon(mesh, vertices, tint, light) {
    for (let index = 1; index < vertices.length - 1; index++) {
      triangle(mesh, vertices[0], vertices[index], vertices[index+1], tint, light,
        (index<vertices.length-2 ? 2 : 0)+(index>1 ? 4 : 0));
    }
  }

  function placeTemplate(mesh, body, template, legs, distance, upper, base, lift) {
    for (const {leg,wheel,rotor,onHull,tray,corners} of template) {
      if (tray && missionTime < body.trayBack) continue;
      const [c,s] = onHull ? base : upper, pose = legs[leg];
      const angle = wheel ? distance/wheel.radius : rotor ? missionTime*rotor[2] : 0;
      const ca = Math.cos(angle), sa = Math.sin(angle);
      for (let at=0;at<corners.length;at+=9) {
        let u = corners[at], y = corners[at+1], v = corners[at+2];
        if (wheel) {
          const height = y-wheel.y, depth = v-wheel.z;
          y = wheel.y+ca*height-sa*depth;
          v = wheel.z+sa*height+ca*depth;
        } else if (pose) {
          const height = y-pose.hipY, depth = v-pose.hipZ;
          y = pose.hipY+height*pose.c+depth*pose.s+pose.lift;
          v = pose.hipZ+depth*pose.c-height*pose.s;
        }
        if (rotor) {
          const du = u-rotor[0], dv = v-rotor[1];
          u = rotor[0]+ca*du+sa*dv;
          v = rotor[1]-sa*du+ca*dv;
        }
        mesh.push(body.x+c*u+s*v,y+lift,body.z-s*u+c*v,corners[at+3],corners[at+4],corners[at+5],corners[at+6],corners[at+7],corners[at+8]);
      }
    }
  }

  function robot(mesh, body, friendly) {
    const type = levelOf(body);
    const materials = neonOn ? grimMaterials(type,friendly,body.attacking) : droidMaterials(type, friendly, body.attacking);
    const {x,z,heading} = body;
    const upper = [Math.cos(heading),Math.sin(heading)];
    const hull = body.hull ?? heading;
    const base = [Math.cos(hull),Math.sin(hull)];
    const lift = droidHoverHeight(body);
    const travel = droidTravel.get(body);
    const distance = travel?.total ?? 0;
    const legs = droidLegPoses(droidLegRigs.get(type.level), travel);
    const mount = trackMounts.get(type.level);
    const gone = dissolved(body);
    let faces = gone ? droidModels.get(type.level) : [];
    if (!gone) placeTemplate(mesh,body,droidTemplate(type.level,materials,friendly+'|'+Boolean(body.attacking)),legs,distance,upper,base,lift);
    if (mount !== undefined) {
      let track = renderedTracks.get(body);
      if (track?.distance !== distance || track.mount !== mount) {
        track = {distance, mount, faces:droidTrackFaces(mount,distance)};
        renderedTracks.set(body, track);
      }
      faces = faces.concat(track.faces);
    }
    const wheelAngles = new Map();
    const modelHeight = droidModelHeights.get(type.level);
    for (const [faceIndex,{points, material, light, leg, wheel, spin:rotor, base:onHull, tray}] of faces.entries()) {
      // Every facet leaves on its own, starting at the feet.
      const noise = Math.abs(Math.sin(faceIndex*12.9898)*43758.5)%1;
      const loose = gone && clamp(gone*1.8-.5*clamp(points[0][1]/modelHeight,0,1)-.3*noise,0,1);
      if (loose===1) continue;
      if (tray && missionTime < body.trayBack) continue;
      const [c,s] = onHull ? base : upper;
      const turned = rotor && [Math.cos(missionTime*rotor[2]),Math.sin(missionTime*rotor[2])];
      const pose = legs[leg];
      if (wheel && !wheelAngles.has(wheel.radius)) {
        const angle = distance / wheel.radius;
        wheelAngles.set(wheel.radius, [Math.cos(angle), Math.sin(angle)]);
      }
      const spin = wheel && wheelAngles.get(wheel.radius);
      const vertices = points.map(([u,y,v]) => {
        if (spin) {
          const [cosine,sine] = spin;
          const height = y-wheel.y, depth = v-wheel.z;
          y = wheel.y + cosine*height - sine*depth;
          v = wheel.z + sine*height + cosine*depth;
        } else if (pose) {
          const height = y - pose.hipY, depth = v - pose.hipZ;
          y = pose.hipY + height*pose.c + depth*pose.s + pose.lift;
          v = pose.hipZ + depth*pose.c - height*pose.s;
        }
        if (turned) {
          const du = u-rotor[0], dv = v-rotor[1];
          u = rotor[0]+turned[0]*du+turned[1]*dv;
          v = rotor[1]-turned[1]*du+turned[0]*dv;
        }
        return [x+c*u+s*v,y+lift,z-s*u+c*v];
      });
      if (loose) {
        const centre = [0,1,2].map(axis=>vertices.reduce((sum,vertex)=>sum+vertex[axis],0)/vertices.length);
        const angle = noise*2*Math.PI+loose*3, reach = .32*Math.sin(Math.PI*loose);
        const drift = [Math.sin(angle)*reach,loose*loose*1.4,Math.cos(angle)*reach];
        for (const vertex of vertices) for (const axis of [0,1,2]) vertex[axis] = centre[axis]+(vertex[axis]-centre[axis])*(1-loose)+drift[axis];
      }
      const tint = loose ? mixHex(materials[material],'#c8fff2',Math.min(1,loose*1.6)) : materials[material];
      polygon(mesh,vertices,tint,loose ? 1 : light);
    }
    if (gone) {
      for (let i=0;i<22;i++) {
        const climb = (i*.618+gone*1.5)%1, angle = i*2.4+gone*7;
        const size = .055*Math.sin(Math.PI*climb)*Math.min(1,gone*4);
        box(mesh,x+Math.sin(angle)*.55,.1+climb*1.7,z+Math.cos(angle)*.55,size,size*3,size,i%3 ? '#8dffe0' : '#ffffff',angle);
      }
      return;
    }
    if (!friendly && missionTime < body.fleeUntil) {
      const markY = droidModelHeights.get(type.level) + lift + .24;
      box(mesh,x,markY,z,.07,.07,.07,'#ffd15c',billboardYaw);
      box(mesh,x,markY+.11,z,.08,.22,.08,'#ffd15c',billboardYaw);
    }
    if (!friendly && body.hp < type.hp) {
      const width = .77 * body.hp / type.hp;
      const barY = droidModelHeights.get(type.level) + lift + .09;
      box(mesh,x,barY,z,.80,.058,.10,'#2b3541',billboardYaw);
      box(mesh,x,barY+.06,z,width,.045,.095,materials.paint,billboardYaw);
    }
  }

  // Red dashes run along the edge of the sight cone while a droid is alarmed.
  function alarmOutline(mesh, path) {
    const dash = .55, period = .80;
    let phase = -missionTime*2.4 % period + period;
    for (let i=1;i<path.length;i++) {
      const [x0,,z0] = path[i-1], [x1,,z1] = path[i];
      const length = Math.hypot(x1-x0,z1-z0);
      if (length < .001) continue;
      const dx = (x1-x0)/length, dz = (z1-z0)/length;
      for (let at=0;at<length;) {
        const inDash = phase%period, bright = inDash < dash;
        const step = Math.max(.001,Math.min(length-at,(bright ? dash : period)-inDash));
        const half = bright ? .042 : .014;
        const point = (along,side) => [x0+dx*along-dz*side*half,.052,z0+dz*along+dx*side*half];
        quad(mesh,point(at,-1),point(at+step,-1),point(at+step,1),point(at,1),bright ? '#ff3b30' : '#b3251e',1);
        at += step;
        phase += step;
      }
    }
  }

  function transferBolt(mesh, body) {
    const length = transferLength(body);
    const {x,z,heading} = body;
    const y = droidHoverHeight(body)+droidModelHeights.get(levelOf(body).level)*.5;
    const steps = 6;
    for (const [strand,[width,tint]] of [[.085,'#4fc3ff'],[.05,'#b8f0ff'],[.03,'#ffffff']].entries()) {
      const spread = length*(.20-.05*strand);
      let from = null;
      for (let i=0;i<=steps;i++) {
        const along = length*(.5+i/steps);
        const across = i && i<steps ? (Math.random()-.5)*spread*2 : 0;
        const to = [x+Math.sin(heading)*along+Math.cos(heading)*across,
          y+(i && i<steps ? (Math.random()-.5)*spread : 0),z+Math.cos(heading)*along-Math.sin(heading)*across];
        if (from) {
          const dx = to[0]-from[0], dz = to[2]-from[2];
          box(mesh,(from[0]+to[0])/2,(from[1]+to[1])/2-width/2,(from[2]+to[2])/2,width,width+Math.abs(to[1]-from[1])*.6,Math.hypot(dx,dz)+width*.5,tint,Math.atan2(dx,dz));
        }
        from = to;
      }
      if (body.bound || body.zap.target) box(mesh,from[0],from[1]-.08,from[2],.16-.04*strand,.16-.04*strand,.16-.04*strand,tint,missionTime*20+strand);
    }
  }

  // Flying droids throw a smaller, displaced shadow. Everything else has its contact shadow below it.
  function droidShadow(mesh, body, platforms) {
    const lift = droidHoverHeight(body);
    const size = Math.min(.62,droidModelRadii.get(levelOf(body).level))*(1-lift*.3)*(1-dissolved(body));
    const x = body.x+lift*.34, z = body.z+lift*.26;
    const floor = platforms.some(point=>distance(point,{x,z})<.95) ? .24 : .012;
    for (const [layer,scale] of (lift ? [1,.78,.56] : [1.05,.92,.78]).entries()) {
      const rim = Array.from({length:14},(_,i)=>[x+Math.sin(i*Math.PI/7)*size*scale,floor+layer*.004,z+Math.cos(i*Math.PI/7)*size*scale]);
      for (let i=1;i<13;i++) triangle(mesh,rim[0],rim[i],rim[i+1],'#000000',1);
    }
  }

  function renderDroidBlast(mesh,blast) {
    const age = clamp(1-(blast.until-missionTime)/blast.duration,0,1);
    const {x,z} = blast;
    const ringRadius = .22+age*1.35;
    const ringWidth = .12*(1-age)+.008;
    const ringColor = age<.34 ? '#fff1aa' : age<.7 ? '#ff9c59' : '#9a523a';
    for (let segment=0;segment<18;segment++) {
      const start = segment*Math.PI/9;
      const end = (segment+1)*Math.PI/9;
      const at = (angle,radius)=>[x+Math.cos(angle)*radius,.075,z+Math.sin(angle)*radius];
      quad(mesh,at(start,ringRadius),at(end,ringRadius),
        at(end,ringRadius+ringWidth),at(start,ringRadius+ringWidth),ringColor,1);
    }
    if (age<.42) {
      const flash = 1-age/.42;
      prism(mesh,x,.18,z,.12+flash*.35,.72*flash+.07,'#ff9348',8,age*3,.22*flash);
      prism(mesh,x,.35,z,.12+flash*.16,.54*flash+.02,'#fff2b0',6,age*5,.08*flash);
    }
    for (let spark=0;spark<16;spark++) {
      const angle = spark*2.399963;
      const radius = .14+age*(.65+(spark%5)*.24);
      const lift = .10+Math.sin(age*Math.PI)*(.23+(spark%4)*.21);
      const size = .075*(1-age)+.018;
      const tint = age>.68 ? '#9c5944' : spark%3===0 ? '#fff5a9' : '#ffae61';
      box(mesh,x+Math.sin(angle)*radius,lift,z+Math.cos(angle)*radius,
        size,size,size*2.7,tint,angle);
    }
  }

  // Slow computers get a coarser neon picture instead of a jerky one.
  let detail = 2, slowTime = 0, slowFrames = 0, lastFrame = 0;
  function watchSpeed() {
    const now = performance.now(), step = now-lastFrame;
    lastFrame = now;
    if (!neonOn || step>400) return;
    slowTime += step;
    if (++slowFrames<50) return;
    if (slowTime/slowFrames>30 && detail>.6) detail = Math.max(.6,Math.min(detail,devicePixelRatio || 1)*.72);
    slowTime = slowFrames = 0;
  }

  const scenery = new Map();
  let billboardYaw = 0;
  const overlays = Object.fromEntries(['shadows','cones','alarmCones','outlines'].map(name=>[name,gl.createBuffer()]));
  const batches = Object.fromEntries(['mesh','shadows','cones','alarmCones','outlines'].map(name=>[name,new CornerBatch()]));
  return function render() {
    watchSpeed();
    const scale = Math.min(devicePixelRatio || 1, graphicsStyle==='neon' ? detail : 2);
    const w = Math.round(world.clientWidth * scale), h = Math.round(world.clientHeight * scale);
    if (!w || !h) return;
    if (world.width !== w || world.height !== h) {
      world.width = w;
      world.height = h;
    }
    billboardYaw = mapCamera().yaw;
    const obstacles = sightObstacles();
    neonOn = Boolean(neon) && graphicsStyle==='neon';
    const deck = activeDeck();
    if (scenery.get(deck)?.neon!==neonOn) {
      const old = scenery.get(deck);
      if (old) gl.deleteBuffer(old.buffer);
      if (old?.roof) gl.deleteBuffer(old.roof.buffer);
      if (old?.light) gl.deleteTexture(old.light.texture);
      scenery.set(deck,architecture(deck));
    }
    const scene = scenery.get(deck);
    const mesh = batches.mesh.empty();
    for (const shaft of shaftsAt(deckIndex)) {
      const {x,z} = shaftStop(shaft).platform;
      const color = stopEnabled(shaft,deckIndex) ? shaftColor(shaft) : '#637784';
      prism(mesh,x,.155,z,.90,.026,color);
      prism(mesh,x,.181,z,.76,.025,'#22424c');
      box(mesh,x,.206,z,.75,.026,.13,color);
      box(mesh,x,.206,z,.13,.026,.75,color);
    }
    for (const door of doors) {
      for (const {x,z,w,d} of door.panels) {
        if (neonOn) {
          box(mesh,x,.05,z,w,1.12,d,'#39424e');
          box(mesh,x,.30,z,w*.96+.03,.16,d*.96+.03,'#1b1f26');
          box(mesh,x,.88,z,w*.94+.03,.05,d*.94+.03,ship.surface.lamp);
          continue;
        }
        box(mesh,x,.05,z,w,1.12,d,'#647c88');
        box(mesh,x,.85,z,w*.98,.045,d*.98,'#a8c9cd');
      }
    }
    for (const wreck of deck.wrecks) {
      prism(mesh,wreck.x,.055,wreck.z,.44,.21,'#58616c',6,0,.32);
      box(mesh,wreck.x,.275,wreck.z,.52,.06,.10,'#91566a',.6);
      if (wreck.repairer?.repair) {
        const progress = clamp(1-(wreck.repairer.repair.readyAt-missionTime)/REPAIR_TIME,0,1);
        box(mesh,wreck.x,.43,wreck.z,.77,.038,.07,'#253f39',billboardYaw);
        box(mesh,wreck.x,.475,wreck.z,.77*progress,.035,.065,'#b4e68b',billboardYaw);
      }
    }
    for (const mine of deck.mines) {
      if (mine.parcel) {
        const left = Math.max(0,mine.fuse-missionTime);
        const lit = left<.9 ? Math.sin(missionTime*34)>0 : left%(left<2.5 ? .4 : 1)<(left<2.5 ? .2 : .3);
        box(mesh,mine.x,.01,mine.z,.44,.27,.38,'#b98552',.4);
        box(mesh,mine.x,.012,mine.z,.08,.275,.39,mine.friendly ? '#71edca' : '#3b2a20',.4);
        box(mesh,mine.x,.28,mine.z,.09,.06,.09,lit ? '#ff4b3a' : '#6b2620',.4);
        continue;
      }
      prism(mesh,mine.x,.045,mine.z,.25,.13,'#504151',6);
      const color = missionTime < mine.armAt ? '#b9a875' : mine.friendly ? '#71edca' : '#ff816d';
      box(mesh,mine.x,.175,mine.z,.13,.045,.13,color);
    }
    for (const blast of deck.blasts) {
      if (blast.duration) renderDroidBlast(mesh,blast);
      else if (blast.strike!==undefined) {
        const progress = 1-(blast.until-missionTime)/.22;
        for (let i=0;i<4;i++) {
          const angle = blast.strike-.75+1.5*progress-i*.16;
          const reach = blast.reach*.8;
          box(mesh,blast.x+Math.sin(angle)*reach,.42,blast.z+Math.cos(angle)*reach,.07,.12-.02*i,.30,blast.friendly ? '#a7ffe6' : '#ffc2a3',angle);
        }
      }
      else {
        const progress = 1-(blast.until-missionTime)/.32;
        prism(mesh,blast.x,.07,blast.z,.18+Math.max(0,progress)*(blast.parcel ? PARCEL_BLAST-.18 : 1.6),.035,'#ffc177',10);
      }
    }
    const visibleFoes = foes().filter(foe => canSeeDroid(player,foe));
    visibleFoes.forEach(foe => robot(mesh,foe,false));
    const pilots = [...mates().map(mate=>mate.body).filter(body=>canSeeDroid(player,body)),...(player.hp>0 ? [player] : [])];
    const drawPilot = body => {
      robot(mesh,body,body.paint ?? true);
      if (body.zap || body.bound) transferBolt(mesh,body);
    };
    pilots.filter(body=>body!==player).forEach(drawPilot);
    for (const shot of shots.filter(shot=>shot.tray)) {
      prism(mesh,shot.x,.62,shot.z,.23,.035,'#c3d2da',8,missionTime*16);
      box(mesh,shot.x+Math.sin(missionTime*16)*.1,.655,shot.z+Math.cos(missionTime*16)*.1,.08,.10,.08,'#e8574f');
    }
    shots.filter(shot=>!shot.tray).forEach(shot => box(mesh,shot.x,.42,shot.z,.075,.075,.38,shot.friendly ? '#a7ffe6' : '#ffc2a3',shot.angle));
    // The own droid comes last, the view through its eyes leaves it out.
    const withoutSelf = mesh.length/9;
    if (pilots.includes(player)) drawPilot(player);
    gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,mesh.used,gl.DYNAMIC_DRAW);
    const shadows = batches.shadows.empty();
    for (const {x,z,until} of deck.puddles) {
      const size = .50*Math.min(1,(until-missionTime)/4);
      const rim = Array.from({length:10},(_,i)=>{
        const reach = size*(1+.16*Math.sin(i*2.3+x*5+z*3));
        return [x+Math.sin(i*Math.PI/5)*reach,.008,z+Math.cos(i*Math.PI/5)*reach];
      });
      for (let i=1;i<9;i++) triangle(shadows,rim[0],rim[i],rim[i+1],'#b9ecff',1);
    }
    const platforms = shaftsAt(deckIndex).map(shaft=>shaftStop(shaft).platform);
    for (const body of [...visibleFoes,...pilots]) droidShadow(shadows,body,platforms);
    // A ring shows the reach of every parcel that is about to go off.
    const ticking = deck.mines.filter(mine=>mine.parcel && mine.fuse-missionTime<1.6);
    const cones = batches.cones.empty(), alarmCones = batches.alarmCones.empty(), outlines = batches.outlines.empty();
    for (const {x,z} of ticking) {
      alarmOutline(outlines,Array.from({length:41},(_,i)=>[x+Math.sin(i*Math.PI/20)*PARCEL_BLAST,.05,z+Math.cos(i*Math.PI/20)*PARCEL_BLAST]));
    }
    for (const foe of visibleFoes) {
      const rim = sightFan(foe, obstacles);
      const center = [foe.x, .041, foe.z];
      const alarm = alarmed(foe);
      if (alarm) alarmOutline(outlines,[center,...rim,center]);
      for (let index = 1; index < rim.length; index++) {
        triangle(alarm ? alarmCones : cones, center, rim[index - 1], rim[index], alarm ? '#ff2a1f' : '#ffffff', 1);
      }
    }
    for (const [name,batch] of Object.entries({shadows,cones,alarmCones,outlines})) {
      gl.bindBuffer(gl.ARRAY_BUFFER,overlays[name]);
      gl.bufferData(gl.ARRAY_BUFFER,batch.used,gl.DYNAMIC_DRAW);
    }

    // Draws one of the two pictures into its part of the playfield.
    const paint = (slot, rect, basis, near, roof, count) => {
      const left = Math.round(rect.x*scale), wide = Math.round(rect.w*scale), high = Math.round(rect.h*scale);
      const frame = {slot,x:left,y:h-Math.round(rect.y*scale)-high,w:wide,h:high};
      const view = cameraView(wide/high,basis,near);
      gl.scissor(frame.x,frame.y,wide,high);
      if (neonOn) drawNeon(view,scene,roof,count,pilots,frame);
      else {
        active = classic;
        gl.useProgram(program);
        gl.viewport(frame.x,frame.y,wide,high);
        gl.enable(gl.SCISSOR_TEST);
        gl.clearColor(.027,.047,.063,1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.SCISSOR_TEST);
        gl.uniformMatrix4fv(classic.viewProjection,false,view.matrix);
        gl.uniform1f(classic.opacity,1);
        drawBuffer(scene.buffer,scene.count);
        if (roof) drawBuffer(roof.buffer,roof.count);
        drawBuffer(dynamicBuffer,count);
      }
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      for (const [name,batch,opacity] of [['shadows',shadows,neonOn ? .42 : .30],['cones',cones,.11],['alarmCones',alarmCones,.24],
        ['outlines',outlines,.72+.23*Math.sin(missionTime*8)]]) {
        if (!batch.length) continue;
        gl.uniform1f(active.opacity,opacity);
        drawBuffer(overlays[name],batch.length/9);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      return view;
    };
    const {map,eye} = viewLayout();
    const byEye = steersByEye(), views = {};
    const showMap = () => { if (map) views.map = paint('map',map,cameraBasis(),.15,null,mesh.length/9); };
    const showEye = () => {
      if (!eye) return;
      scene.roof ??= roofing(deck);
      views.eye = paint('eye',eye,eyeBasis(),.05,scene.roof,withoutSelf);
    };
    // The smaller picture lies on top of the larger one.
    for (const show of byEye ? [showEye,showMap] : [showMap,showEye]) show();
    const [main,rect] = byEye ? [views.eye,eye] : [views.map,map];
    updateDroidTooltip(main,rect,obstacles);
    if (arena) updateNameTags(main.matrix,rect);
    updateEyeFrame();
  };
}
