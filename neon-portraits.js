'use strict';

// Droid geometry and the portraits shown in windows.

function droidPartFaces(part) {
  const [x,y,z,w,h,d,taper,material,leg,{shift:[shiftX,shiftZ] = [0,0],spin,tray,round,plain,rod:line} = {}] = part;
  if (line) return rodFaces(line,{material,leg});
  const outline = round ? Array.from({length:12},(_,i)=>[.5*Math.sin(i*Math.PI/6-Math.PI),.5*Math.cos(i*Math.PI/6-Math.PI)]).reverse() :
    plain ? [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]] : [[-.32,-.5],[.32,-.5],[.5,-.32],[.5,.32],[.32,.5],[-.32,.5],[-.5,.32],[-.5,-.32]];
  const ring = (height, scale, dx, dz) => outline.map(([u,v]) => [x+dx+u*w*scale, height, z+dz+v*d*scale]);
  const bottom = ring(y, 1, 0, 0), top = ring(y+h, taper, shiftX, shiftZ);
  const faces = [
    {points:top, material, leg, spin, tray, light:1},
    {points:[...bottom].reverse(), material, leg, spin, tray, light:.49}
  ];
  bottom.forEach((point,index) => {
    const next = (index+1) % bottom.length;
    faces.push({
      points:[point,bottom[next],top[next],top[index]], material, leg, spin, tray,
      light:round ? .76+.17*Math.sin(index*Math.PI/6) : plain ? [.58,.76,.93,.67][index] : [.58,.65,.76,.85,.93,.76,.67,.59][index]
    });
  });
  return faces;
}

const renderedTracks = new WeakMap();

function droidWheelFaces([x,y,z,radius,width]) {
  const rim = (side, index) => {
    const angle = index * Math.PI / 5;
    return [x+side*width/2, y+radius*Math.cos(angle), z+radius*Math.sin(angle)];
  };
  return Array.from({length:10}, (_, index) => {
    const left = rim(-1,index), right = rim(1,index);
    const nextLeft = rim(-1,index+1), nextRight = rim(1,index+1);
    const wheel = {y,z,radius};
    const material = index % 2 ? 'metal' : 'dark';
    return [
      {points:[right,nextRight,nextLeft,left], material:'dark', light:.8, wheel, base:true},
      {points:[[x-width/2,y,z],left,nextLeft], material, light:.73, wheel, base:true},
      {points:[[x+width/2,y,z],nextRight,right], material, light:.91, wheel, base:true}
    ];
  }).flat();
}

const trackRadius = .128;
const trackStraight = .62;
const trackLoop = 2*trackStraight+2*Math.PI*trackRadius;
const trackLinks = 17;

function trackPosition(progress) {
  const arc = Math.PI*trackRadius;
  const half = trackStraight/2;
  const height = .025+trackRadius;
  if (progress < trackStraight) return [height+trackRadius, progress-half, 0];
  if (progress < trackStraight+arc) {
    const angle = (progress-trackStraight)/trackRadius;
    return [height+Math.cos(angle)*trackRadius, half+Math.sin(angle)*trackRadius, angle];
  }
  if (progress < 2*trackStraight+arc) {
    return [height-trackRadius, half-(progress-trackStraight-arc), Math.PI];
  }
  const angle = (progress-2*trackStraight-arc)/trackRadius+Math.PI;
  return [height+Math.cos(angle)*trackRadius, -half+Math.sin(angle)*trackRadius, angle];
}

const trackLinkFaces = droidPartFaces([0,-.009,0,.29,.018,.060,.92,'metal']);

function droidTrackFaces(mount, distance) {
  const faces = [];
  for (const side of [-1,1]) {
    const x = mount*side;
    for (let index = 0; index < trackLinks; index++) {
      const progress = ((index*trackLoop/trackLinks+distance) % trackLoop + trackLoop) % trackLoop;
      const [y,z,angle] = trackPosition(progress);
      const c = Math.cos(angle), s = Math.sin(angle);
      for (const face of trackLinkFaces) {
        faces.push({...face, base:true, points:face.points.map(([u,v,w]) => [x+u,y+c*v-s*w,z+s*v+c*w])});
      }
    }
  }
  return faces;
}

// The plain shapes decide about height and radius, the mechanical details only about the looks.
const droidShapes = new Map(droidParts.map(([level, parts]) => [
  level, parts.flatMap((part,index)=>
    droidPartFaces(part).map(face=>({...face,base:index<(chassisParts.get(level) ?? 0)}))).concat((wheelMounts.get(level) ?? []).flatMap(droidWheelFaces))
]));
const droidModels = new Map(droidParts.map(([level, parts]) => {
  if (!droidTech.has(level)) return [level,droidShapes.get(level)];
  const panels = parts.flatMap((part,index)=>panelFaces(part,droidPartFaces(part),level+index*7)
    .map(face=>({...face,base:index<(chassisParts.get(level) ?? 0)})));
  return [level,[...droidShapes.get(level),...panels,...droidTech.get(level).flatMap(droidPartFaces),...stencilFaces(level,parts)]];
}));
const droidPortraits = new Map([...droidModels].map(([level, faces]) => [
  level, trackMounts.has(level) ? faces.concat(droidTrackFaces(trackMounts.get(level),0)) : faces
]));

const droidSizes = new Map([...droidShapes].map(([level, faces]) => [
  level, trackMounts.has(level) ? faces.concat(droidTrackFaces(trackMounts.get(level),0)) : faces
]));

const droidModelHeights = new Map([...droidSizes].map(([level, faces]) => [
  level, Math.max(...faces.flatMap(face => face.points.map(([,y]) => y)))
]));

const droidModelRadii = new Map([...droidSizes].map(([level, faces]) => [
  level, Math.max(...faces.flatMap(face => face.points.map(([x,,z]) => Math.hypot(x,z))))
]));

function droidMaterials(type, friendly = false, attacking = false) {
  return {
    armor:'#4d6373', metal:'#93a9b4', dark:'#2f404d', glow:'#5fd8ff', stencil:'#e4ecef',
    accent:accentColors[type.level], paint:typeof friendly==='string' ? friendly : friendly ? '#71edca' : type.color,
    light:friendly ? '#edfff8' : attacking ? '#fff1aa' : '#d6f2ff'
  };
}

// One hidden WebGL canvas renders every droid portrait with a depth buffer.
let portraitRenderer = null;

function makePortraitRenderer() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl',{alpha:true,antialias:true});
  const program = gl.createProgram();
  for (const [kind,source] of [[gl.VERTEX_SHADER,`
    attribute vec3 position, normal, color;
    attribute vec4 joint;
    attribute float motion;
    uniform vec2 turn, scale, tilt;
    uniform float base, time, walk;
    varying vec3 tint, side;
    vec3 view(vec3 p) {
      vec3 q = vec3(turn.x*p.x+turn.y*p.z, p.y, turn.x*p.z-turn.y*p.x);
      return vec3(q.x, tilt.x*q.y-tilt.y*q.z, tilt.y*q.y+tilt.x*q.z);
    }
    // motion 1: limb around (y,z), 2: rotor around (x,z), 3: wheel around (y,z).
    vec3 animate(vec3 p, float anchor) {
      if (motion > 2.5 || (motion > .5 && motion < 1.5)) {
        float a = motion > 2.5 ? time*walk*2.4/joint.z : -sin(time*7.0+joint.w)*joint.z*walk;
        vec2 o = joint.xy*anchor, d = p.yz-o;
        return vec3(p.x, o+vec2(d.x*cos(a)+d.y*sin(a)*(motion>2.5?-1.0:1.0), d.y*cos(a)-d.x*sin(a)*(motion>2.5?-1.0:1.0)));
      }
      if (motion > 1.5) {
        float a = time*joint.z;
        vec2 o = joint.xy*anchor, d = p.xz-o;
        return vec3(o.x+d.x*cos(a)+d.y*sin(a), p.y, o.y+d.y*cos(a)-d.x*sin(a));
      }
      return p;
    }
    void main() {
      vec3 p = view(animate(position,1.0));
      tint = color;
      side = view(animate(normal,0.0));
      gl_Position = vec4(p.x*scale.x, p.y*scale.y+base, -p.z*.3, 1.0);
    }`],[gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying vec3 tint, side;
    void main() {
      vec3 n = normalize(side);
      if (n.z < 0.0) n = -n;
      float light = .50+.55*max(0.0,dot(n,normalize(vec3(-.45,.75,.55))));
      gl_FragColor = vec4(min(tint*light,1.0),1.0);
    }`]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  const uniforms = Object.fromEntries(['turn','scale','tilt','base','time','walk'].map(name=>[name,gl.getUniformLocation(program,name)]));
  const models = new Map();

  // bare leaves out what the droid has thrown away.
  function modelFor(type, friendly, bare) {
    const name = type.level+(friendly ? 'f' : '')+(bare ? 'b' : '');
    if (models.has(name)) return models.get(name);
    const materials = droidMaterials(type,friendly);
    const data = [];
    const rig = droidLegRigs.get(type.level);
    for (const {points,material,leg,spin,wheel,tray} of droidPortraits.get(type.level)) {
      if (tray && bare) continue;
      const limb = rig?.[leg];
      const joint = wheel ? [wheel.y,wheel.z,wheel.radius,0,3] : spin ? [...spin,0,2] :
        limb ? [limb[0],limb[1],limb[4],limb[5],1] : [0,0,0,0,0];
      const [p,q,r] = points;
      const normal = normalize(vectorCross(q.map((v,i)=>v-p[i]),r.map((v,i)=>v-p[i])));
      const color = hexParts(materials[material]).map(channel=>channel/255);
      for (let i=1;i<points.length-1;i++) {
        for (const point of [points[0],points[i],points[i+1]]) data.push(...point,...normal,...color,...joint);
      }
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    const model = {buffer,count:data.length/14};
    models.set(name,model);
    return model;
  }

  const layout = [['position',3],['normal',3],['color',3],['joint',4],['motion',1]];
  return (type,width,height,angle,time,walk,pitch,friendly,bare) => {
    if (canvas.width<width) canvas.width = width;
    if (canvas.height<height) canvas.height = height;
    const modelHeight = droidModelHeights.get(type.level)*.89;
    const radius = droidModelRadii.get(type.level);
    const scale = Math.min(width/(2*radius+.10),height/(modelHeight+radius*.92+.08));
    const {buffer,count} = modelFor(type,friendly,bare);
    gl.viewport(0,0,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uniforms.turn,Math.cos(angle),Math.sin(angle));
    gl.uniform2f(uniforms.scale,2*scale/width,2*scale/height);
    gl.uniform1f(uniforms.base,-modelHeight*scale/height);
    gl.uniform2f(uniforms.tilt,Math.cos(pitch),Math.sin(pitch));
    canvas.unit = scale;
    gl.uniform1f(uniforms.time,time);
    gl.uniform1f(uniforms.walk,walk);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    let offset = 0;
    for (const [name,size] of layout) {
      const location = gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location,size,gl.FLOAT,false,56,offset);
      offset += size*4;
    }
    gl.drawArrays(gl.TRIANGLES,0,count);
    return canvas;
  };
}

function drawDroidBadge(canvas, type, facing, yaw = 0, {time = 0, walk = 0, shiftX = 0, shiftY = 0, pitch = .473, friendly = false, bare = false} = {}) {
  portraitRenderer ??= makePortraitRenderer();
  const {width,height} = canvas;
  const source = portraitRenderer(type,width,height,facing*(.85-yaw),time,walk,pitch,friendly,bare);
  canvas.unit = source.unit;
  const ctx = canvas.getContext('2d');
  ctx.resetTransform();
  ctx.clearRect(0,0,width,height);
  ctx.drawImage(source,0,source.height-height,width,height,shiftX,shiftY,width,height);
}
