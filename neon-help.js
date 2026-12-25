'use strict';

// Help page. Every topic has its own block with a small 3D scene in which droids act it out.
const RIGHT = Math.PI/2, LEFT = -Math.PI/2;
const ramp = (time,from,to) => { const part = clamp((time-from)/(to-from),0,1); return part*part*(3-2*part); };

function helpScene({length,keys:used,play,look = {}}) {
  const element = document.createElement('div');
  element.className = 'help-demo';
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 350;
  canvas.setAttribute('aria-hidden','true');
  const caption = document.createElement('div');
  caption.className = 'help-keys';
  const caps = used.map(key=>{
    const cap = document.createElement('kbd');
    cap.textContent = bindings[key] ? keyLabel(key) : t(key);
    caption.append(cap);
    return [key,cap];
  });
  const text = document.createElement('span');
  caption.append(text);
  element.append(canvas,caption);
  const ctx = canvas.getContext('2d');
  const view = {yaw:.12,pitch:.70,zoom:1,...look};
  let queue = [], overlays = [], time = 0, shownKey = null, shownText = null;

  const nearness = (x,z) => x*Math.sin(view.yaw)+z*Math.cos(view.yaw);
  function project(x,y,z) {
    const across = x*Math.cos(view.yaw)-z*Math.sin(view.yaw), near = nearness(x,z);
    const size = 1000*view.zoom/(8.5-y*Math.sin(view.pitch)-near*Math.cos(view.pitch));
    return {x:canvas.width/2+across*size,y:canvas.height*.56-(y*Math.cos(view.pitch)-near*Math.sin(view.pitch))*size,size};
  }
  function shape(points,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const point of points) { const at = project(...point); ctx.lineTo(at.x,at.y); }
    ctx.fill();
  }
  function line(points,color,width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const point of points) { const at = project(...point); ctx.lineTo(at.x,at.y); }
    ctx.stroke();
  }
  function disc(x,z,radius,color,y = 0) {
    const at = project(x,y,z);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(at.x,at.y,radius*at.size,radius*at.size*Math.sin(view.pitch),0,0,Math.PI*2);
    ctx.fill();
  }
  function ring(x,z,radius,color,width = 3) {
    line(Array.from({length:41},(_,i)=>[x+Math.sin(i*Math.PI/20)*radius,0,z+Math.cos(i*Math.PI/20)*radius]),color,width);
  }
  const scene = {
    ctx,view,project,shape,line,disc,ring,
    get time() { return time; },
    over(paint) { overlays.push(paint); },
    say(key,message) {
      if (key!==shownKey) for (const [name,cap] of caps) cap.classList.toggle('pressed',name===key);
      if (message!==shownText) text.textContent = message;
      shownKey = key;
      shownText = message;
    },
    // A block standing on the floor. Faces turned away from the camera are skipped.
    block(x,z,w,d,h,color,y = 0) {
      queue.push([nearness(x,z),()=>{
        const [a,b,c,e] = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+u*w/2,z+v*d/2]);
        for (const [from,to,shade] of [[a,b,.5],[b,c,.62],[c,e,.78],[e,a,.62]]) {
          const face = [[from[0],y,from[1]],[to[0],y,to[1]],[to[0],y+h,to[1]],[from[0],y+h,from[1]]];
          const [p,q,r] = face.map(point=>project(...point));
          if ((q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x) > 0) shape(face,mixHex('#000000',color,shade));
        }
        shape([a,b,c,e].map(([u,v])=>[u,y+h,v]),color);
      }]);
    },
    droid(level,x,z,heading,{friendly = false,alpha = 1,bare = false,walk = 0,hp = null,mark = false,stretch = 1} = {}) {
      const type = levels.find(model=>model.level===level);
      const lift = type.hover ? .34+.04*Math.sin(time*3+level) : 0;
      if (alpha<=0) return;
      disc(x+lift*.3,z+lift*.2,Math.min(.5,droidModelRadii.get(level)*.9),'rgba(0,0,0,'+.45*alpha+')');
      queue.push([nearness(x,z),()=>{
        const sprite = helpSprite;
        drawDroidBadge(sprite,type,1,.85-(heading-view.yaw),{time,walk,pitch:view.pitch,friendly,bare});
        const at = project(x,lift,z), scale = at.size/sprite.unit;
        const foot = sprite.height/2+droidModelHeights.get(level)*.89*sprite.unit/2;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite,at.x-sprite.width/2*scale/stretch,at.y-foot*scale*stretch,sprite.width*scale/stretch,sprite.height*scale*stretch);
        ctx.globalAlpha = 1;
        const top = project(x,lift+droidModelHeights.get(level)+.16,z);
        if (hp!==null) {
          ctx.fillStyle = '#2b3541';
          ctx.fillRect(top.x-32,top.y-4,64,8);
          ctx.fillStyle = type.color;
          ctx.fillRect(top.x-31,top.y-3,62*hp,6);
        }
        if (mark) {
          ctx.fillStyle = '#ffd15c';
          ctx.font = '800 44px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('!',top.x,top.y);
        }
      }]);
    },
    bolt(x,z,y,length) {
      overlays.push(()=>{
        for (const [color,width] of [['#4fc3ff',7],['#ffffff',3]]) line(Array.from({length:7},(_,i)=>
          [x+length*i/6,y+(i%6 ? (Math.random()-.5)*.14 : 0),z+(i%6 ? (Math.random()-.5)*.2 : 0)]),color,width);
      });
    },
    burst(x,z,part,radius,color = '#ffc177') {
      if (part<=0 || part>=1) return;
      overlays.push(()=>{
        ctx.globalAlpha = 1-part;
        ring(x,z,radius*Math.sqrt(part),color,8*(1-part)+1);
        for (let i=0;i<14;i++) {
          const angle = i*2.4, reach = radius*part*(.5+(i%5)*.12);
          const at = project(x+Math.sin(angle)*reach,.2+Math.sin(Math.PI*part)*(.4+i%4*.2),z+Math.cos(angle)*reach);
          ctx.fillStyle = i%3 ? color : '#ffffff';
          ctx.fillRect(at.x-4,at.y-4,8,8);
        }
        ctx.globalAlpha = 1;
      });
    }
  };
  return {element,canvas,scene,draw(seconds) {
    time = seconds;
    queue = [];
    overlays = [];
    ctx.fillStyle = '#0a1620';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    shape([[-7,0,-5],[7,0,-5],[7,0,5],[-7,0,5]],'#1b313d');
    for (let i=-7;i<=7;i++) {
      line([[i,0,-5],[i,0,5]],'#0f212b',2);
      if (Math.abs(i)<=5) line([[-7,0,i],[7,0,i]],'#0f212b',2);
    }
    play(scene,seconds%length);
    queue.sort((a,b)=>a[0]-b[0]).forEach(([,paint])=>paint());
    overlays.forEach(paint=>paint());
  }};
}

const helpSprite = document.createElement('canvas');
helpSprite.width = helpSprite.height = 320;

function drawPointer({ctx},x,y,pressed) {
  ctx.fillStyle = pressed ? '#ffe08a' : '#ffffff';
  ctx.strokeStyle = '#0a1620';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const [u,v] of [[0,0],[0,34],[9,26],[15,40],[22,37],[16,23],[28,23]]) ctx.lineTo(x+u,y+v);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
}

const helpTopics = {
  camera:{length:10,keys:['Maus ziehen','Mausrad','KeyQ','KeyR'],play(s,time) {
    const drag = time<4 ? Math.sin(time*Math.PI/2) : 0, tilt = time<4 ? Math.sin(time*Math.PI/4) : 0;
    const roll = time>=4 && time<7 ? Math.sin((time-4)*Math.PI/1.5) : 0;
    const key = time>=7 ? ramp(time,7.2,7.9)-ramp(time,8.7,9.4) : 0;
    s.view.yaw = s.offset.yaw+.12+drag*.7+key*.6;
    s.view.pitch = clamp(s.offset.pitch+.70+tilt*.35,.36,1.4);
    s.view.zoom = clamp(s.offset.zoom+.95+roll*.35,.6,2.3);
    s.block(-1.6,-1.2,1.6,.8,.7,'#7d9aa8');
    s.block(1.7,-.9,.9,.6,1.1,'#9d7747');
    s.droid(1,0,.2,.6,{friendly:true});
    if (time<4) {
      s.say('Maus ziehen',t('Drehen und neigen'));
      s.over(()=>drawPointer(s,360-drag*170,250+tilt*50,true));
    } else if (time<7) s.say('Mausrad',t('Heranzoomen und herauszoomen'));
    else s.say(time<8.4 ? 'KeyQ' : 'KeyR',t('Kamera drehen'));
  }},
  move:{length:17,keys:['KeyW','KeyS','KeyA','KeyD','Maus'],play(s,time) {
    const tank = time>=10;
    const at = tank ? time-10 : time;
    const ahead = ramp(at,.1,1.5)-ramp(at,1.9,3.3);
    if (!tank) {
      const aside = ramp(at,3.7,5.1)-ramp(at,5.5,6.9), aim = at>7.2 ? Math.sin((at-7.2)*Math.PI/1.35) : 0;
      const heading = RIGHT-aim*.9, x = -1+ahead*2, z = .4-aside*1.4;
      s.droid(1,x,z,heading,{friendly:true});
      if (at<7.2) s.say(at<1.7 ? 'KeyW' : at<3.5 ? 'KeyS' : at<5.3 ? 'KeyA' : 'KeyD',
        t(at<1.7 ? 'Vorwärts' : at<3.5 ? 'Rückwärts' : at<5.3 ? 'Seitwärts nach links' : 'Seitwärts nach rechts'));
      else {
        s.say('Maus',t('Der Droide zielt auf den Mauszeiger'));
        s.over(()=>{ const point = s.project(x+Math.sin(heading)*2,.2,z+Math.cos(heading)*2); drawPointer(s,point.x,point.y,false); });
      }
    } else {
      const turn = ramp(at,3.6,4.8)-ramp(at,5.2,6.4);
      s.droid(368,-1+ahead*2,.3,RIGHT+turn*1.1,{friendly:true});
      s.say(at<1.7 ? 'KeyW' : at<3.5 ? 'KeyS' : at<5 ? 'KeyA' : 'KeyD',
        t(at<1.7 ? 'Ketten und Räder: vorwärts' : at<3.5 ? 'Ketten und Räder: rückwärts' : at<5 ? 'Ketten und Räder: links lenken' : 'Ketten und Räder: rechts lenken'));
    }
  }},
  takeover:{length:9.5,keys:['KeyW','KeyE'],look:{zoom:1.2},play(s,time) {
    const x = -2.1+ramp(time,.2,2)*1.55, taken = time>5.4, walk = ramp(time,6.6,8.8);
    if (!taken) s.droid(1,x,.3,RIGHT,{friendly:true});
    else s.droid(1,x+ramp(time,5.4,5.9)*.9,.3,RIGHT,{friendly:true,alpha:1-ramp(time,5.4,5.9)});
    s.droid(614,.5+walk*1.2,.3,RIGHT,{friendly:taken,walk:time>6.6 && time<8.8 ? 1 : 0});
    if (time>2.3 && time<3.1) s.bolt(x+.2,.3,.45,.6);
    s.burst(.5,.3,(time-5.4)/.8,1.1,'#71edca');
    if (time>3.1 && time<5.4) s.over(()=>{
      const {ctx} = s, won = Math.floor((time-3.1)/2.1*7);
      ctx.fillStyle = '#0b141bee';
      ctx.strokeStyle = '#71edca';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(210,22,300,62,10);
      ctx.fill();
      ctx.stroke();
      for (let i=0;i<7;i++) {
        ctx.fillStyle = i<won || i%3===0 ? '#71edca' : '#ff8f9f';
        ctx.beginPath();
        ctx.arc(246+i*38,53,12,0,Math.PI*2);
        ctx.fill();
      }
    });
    if (time<2.2) s.say('KeyW',t('Von hinten anschleichen'));
    else if (time<3.1) s.say('KeyE',t('Der Blitz muss den Droiden treffen'));
    else if (time<5.4) s.say(null,t('Platinenkampf: Hol dir die meisten Felder'));
    else s.say(time>6.6 ? 'KeyW' : null,t('Jetzt steuerst du den neuen Droiden'));
  }}
};

const helpEvents = [
  ['Laser','Wächter, Kadett, Sentinal, Raupe, Orbit und Kommando',{length:4.5,keys:['Space'],play(s,time) {
    const shot = time>.8 && time<3 ? (time-.8)%1.1 : 2, hits = Math.max(0,Math.floor((time-.8-.55)/1.1)+1);
    s.droid(368,-1.7,.3,RIGHT,{friendly:true});
    s.droid(614,1.6,.3,LEFT,{hp:clamp(1-hits*.5,0,1),alpha:time<3 ? 1 : 1-ramp(time,3,3.3)});
    if (shot<.55) s.over(()=>s.line([[-.9+shot*4.2,.47,.3],[-.5+shot*4.2,.47,.3]],'#a7ffe6',8));
    s.burst(1.6,.3,(time-3)/.8,1.1);
    s.say(time>.7 && time<3 ? 'Space' : null,t('Feuert in Zielrichtung'));
  }}],
  ['Nahkampf','Greifer, Dreifuß, Lanze, Bastion, Koloss, Schatten und Werkarm',{length:4.5,keys:['Space'],play(s,time) {
    const near = ramp(time,.1,1.2), strike = [1.4,2.4].find(at=>time>=at && time<at+.35);
    s.droid(742,-1.8+near*1.5,.3,RIGHT+(strike ? Math.sin((time-strike)/.35*Math.PI)*.7 : 0),{friendly:true,walk:near<1 ? 1 : 0});
    s.droid(614,.85,.3,LEFT,{hp:time<1.6 ? 1 : time<2.6 ? .45 : 0,alpha:1-ramp(time,2.7,3)});
    if (strike) s.over(()=>{
      const sweep = (time-strike)/.35*1.8-.9;
      s.line(Array.from({length:9},(_,i)=>{ const angle = RIGHT+sweep-i*.12; return [-.3+Math.sin(angle)*1.05,.5,.3+Math.cos(angle)*1.05]; }),'#a7ffe6',7);
    });
    s.burst(.85,.3,(time-2.7)/.8,1.1);
    s.say(strike ? 'Space' : null,t('Nah herangehen und zuschlagen'));
  }}],
  ['Tablett','Puck',{length:6.5,keys:['Space'],play(s,time) {
    const flight = (time-.9)/.7, thrown = time>.9 && time<5.6;
    s.droid(207,-1.6,.3,RIGHT,{friendly:true,bare:thrown});
    s.droid(614,1.5,.3,LEFT+(time>1.6 ? Math.sin((time-1.6)*9)*Math.max(0,.5-(time-1.6)*.6) : 0),{hp:time<1.6 ? 1 : .8});
    if (flight>0 && flight<1) s.over(()=>{
      s.disc(-1.2+flight*2.5,.3,.27,'#c3d2da',.75);
      const spin = flight*22;
      s.disc(-1.2+flight*2.5+Math.sin(spin)*.12,.3+Math.cos(spin)*.12,.07,'#e8574f',.85);
    });
    s.say(time>.7 && time<1.2 ? 'Space' : null,t(time<1.8 ? 'Wirft das Tablett' : time<5.6 ? 'Fünf Sekunden ohne Tablett' : 'Neues Tablett bereit'));
  }}],
  ['Bombenpaket','Kurier',{length:7,keys:['Space','KeyW'],play(s,time) {
    const boom = 4.4, away = ramp(time,1.2,3.4), follow = ramp(time,1.8,4.1);
    s.droid(296,-.9+away*3.2,.3,RIGHT,{friendly:true});
    s.droid(614,-3.4+follow*2.1,.3,RIGHT,{hp:time<boom ? 1 : 0,walk:follow>0 && follow<1 ? 1 : 0,alpha:1-ramp(time,boom,boom+.2)});
    if (time>.8 && time<boom) {
      const left = boom-time, lit = Math.sin(time*(left<.9 ? 34 : left<2 ? 14 : 6))>0;
      s.block(-.9,.3,.42,.36,.26,'#c08c57');
      s.block(-.9,.31,.10,.08,.07,lit ? '#ff4b3a' : '#6b2620',.26);
      if (left<1.3) s.ring(-.9,.3,1.55,'#ff3b30',4);
    }
    s.burst(-.9,.3,(time-boom)/.9,1.6);
    s.say(time>.6 && time<1.2 ? 'Space' : time>=1.2 && time<3.4 ? 'KeyW' : null,t(time<1.2 ? 'Paket ablegen' : time<boom ? 'Weglaufen, bevor es explodiert' : 'Trifft alle im Umkreis, auch dich'));
  }}],
  ['Nasse Spur','Relais',{length:7,keys:['Space','KeyW'],play(s,time) {
    const drive = ramp(time,.6,3.2), x = -1.4+drive*3.7, slip = clamp((time-3.3)/1.1,0,1);
    for (let i=0;i<9;i++) {
      const spot = -1.2+i*.42;
      if (spot<x-.1) s.disc(spot,.3+Math.sin(i*2)*.07,.33,'rgba(143,220,255,.38)');
    }
    const chase = -3.3+ramp(time,1.6,3.3)*2.2+slip*1.3;
    s.droid(123,x,.3,RIGHT,{friendly:true});
    s.droid(614,chase,.3+Math.sin(slip*3)*.25,RIGHT+slip*7.5,{walk:time>1.6 && slip===0 ? 1 : 0});
    s.say(time>.4 && time<.9 ? 'Space' : time>=.9 && time<3.2 ? 'KeyW' : null,t(time<3.3 ? 'Wischt zehn Sekunden pro Minute' : 'Beine und Räder rutschen aus'));
  }}],
  ['Durchsuchen','Jeder Droide',{length:5,keys:['KeyE'],play(s,time) {
    const x = -1.9+ramp(time,.1,1.3)*1.5, rise = ramp(time,1.8,2.6);
    s.block(.8,.1,1,.7,1.15,time>1.7 ? '#50636c' : '#6d8f9e');
    s.droid(1,x,.3,RIGHT,{friendly:true});
    if (time>1.8) s.over(()=>{
      const at = s.project(.8,.85+rise*.5,.1), {ctx} = s;
      ctx.fillStyle = '#23694a';
      ctx.strokeStyle = '#4fd08b';
      ctx.lineWidth = 3;
      ctx.fillRect(at.x-38,at.y-28,76,48);
      ctx.strokeRect(at.x-38,at.y-28,76,48);
      ctx.fillStyle = '#aebdc6';
      ctx.fillRect(at.x-14,at.y-18,28,28);
      ctx.fillStyle = '#f2cf73';
      for (let i=0;i<7;i++) ctx.fillRect(at.x-34+i*10,at.y+20,6,9);
    });
    s.say(time>1.4 && time<2 ? 'KeyE' : null,t(time<1.8 ? 'Nah an ein Möbelstück gehen' : 'Platinenteil gefunden'));
  }}],
  ['Fahrstuhl','Jeder Droide',{length:5.5,keys:['KeyE'],play(s,time) {
    const gone = time<2.9 ? ramp(time,1.7,2.6) : 1-ramp(time,3.1,4), upper = time>=2.85;
    s.disc(.2,.2,.98,'#4e6873');
    s.disc(.2,.2,.86,upper ? '#ffce83' : '#a3dcff',.02);
    s.disc(.2,.2,.72,'#1f3a44',.03);
    s.droid(1,-1.8+ramp(time,.1,1.3)*2,.2,RIGHT,{friendly:true,alpha:1-gone,stretch:1+gone*1.4});
    if (gone>0 && gone<1) s.over(()=>{
      for (let i=0;i<20;i++) {
        const climb = (i*.618+gone*1.4)%1, angle = i*2.4+gone*7, at = s.project(.2+Math.sin(angle)*.55,.1+climb*1.6,.2+Math.cos(angle)*.55);
        s.ctx.fillStyle = i%3 ? '#8dffe0' : '#ffffff';
        s.ctx.fillRect(at.x-3,at.y-8,6,16*Math.sin(Math.PI*climb));
      }
    });
    s.say(time>1.4 && time<1.9 ? 'KeyE' : null,t(time<1.7 ? 'Auf die Plattform gehen' : upper ? 'Ankunft auf dem neuen Deck' : 'Stockwerk wählen und auflösen'));
  }}],
  ['Alarm','Unbewaffnete Gegner',{length:6,keys:['KeyW'],play(s,time) {
    const seen = time>1.5, run = ramp(time,1.9,4), help = ramp(time,2.6,4.8);
    s.droid(1,-2.6+ramp(time,.1,1.5)*1.1,.4,RIGHT,{friendly:true});
    s.droid(145,.2+run*1.7,.4-run*1.1,seen ? LEFT+ramp(time,1.7,2)*Math.PI : LEFT,{mark:seen});
    s.droid(368,4.3-help*2.9,1,LEFT);
    s.say(time<1.5 ? 'KeyW' : null,t(time<1.5 ? 'Ein Droide ohne Waffe sieht dich' : 'Er flieht und ruft bewaffnete Droiden'));
  }}],
  ['Rangfolge','Niedrigere Nummern',{length:7,keys:['KeyW','Space'],play(s,time) {
    const x = -2.8+ramp(time,.1,1.9)*1.5, hit = time>3.1, turned = ramp(time,3.1,3.8), back = time-4.2;
    s.droid(614,x,.3,RIGHT,{friendly:true,walk:time<1.9 ? 1 : 0,hp:back>.5 ? .75 : 1});
    s.droid(368,1.9,.3,LEFT+(hit ? Math.sin(turned*Math.PI)*.35 : 0),{hp:hit ? .6 : 1,mark:hit});
    const shot = time-2.6;
    if (shot>0 && shot<.5) s.over(()=>s.line([[-.9+shot*5.2,.47,.3],[-.5+shot*5.2,.47,.3]],'#a7ffe6',8));
    if (back>0 && back<.5) s.over(()=>s.line([[1.4-back*5.2,.47,.3],[1.0-back*5.2,.47,.3]],'#ffc2a3',8));
    s.say(time<1.9 ? 'KeyW' : time>2.4 && time<2.9 ? 'Space' : null,
      t(time<2.4 ? 'Ein niedrigerer Droide lässt dich in Ruhe' : time<3.1 ? 'Du greifst ihn an' : 'Jetzt wehrt er sich'));
  }}]
];

// Animated example per component: contact on the left, control fields on the right.
// Timing of the lit parts: long and short charge, latched, second input.
function circuitExample(kind) {
  const own = '#71edca', other = '#ff8f9f';
  const wire = (path,timing,color=own) => '<path class="wire" d="'+path+'"/>'+(timing ? '<path class="flow '+timing+'" stroke="'+color+'" d="'+path+'"/>' : '');
  const contact = (y,timing) => '<rect class="contact" x="3" y="'+(y-7)+'" width="14" height="14" rx="2"/>'+
    (timing ? '<rect class="lit '+timing+'" fill="'+own+'" x="3" y="'+(y-7)+'" width="14" height="14" rx="2"/>' : '');
  const field = (y,timing,color=own) => '<circle class="field" cx="173" cy="'+y+'" r="8"/>'+
    (timing ? '<circle class="lit '+timing+'" fill="'+color+'" cx="173" cy="'+y+'" r="8"/>' : '');
  const part = (name,x) => '<path class="part" stroke="'+componentArt[name].color+'" transform="translate('+x+' 24)" d="'+componentArt[name].path+'"/>';
  const examples = {
    direct:wire('M17 24h148','long')+contact(24,'long')+field(24,'long'),
    damp:wire('M17 24h49','long')+wire('M114 24h51','short')+part('damp',90)+contact(24,'long')+field(24,'short'),
    coil:wire('M17 24h49','short')+wire('M114 24h51','latched')+part('coil',90)+contact(24,'short')+field(24,'latched'),
    split:wire('M17 24h65','long')+wire('M82 24l14-13h69','long')+wire('M82 24l14 13h69','long')+part('split',82)+
      contact(24,'long')+field(11,'long')+field(37,'long'),
    join:wire('M17 11h64','long')+wire('M17 37h64','second')+wire('M107 24h58','second')+part('join',94)+
      contact(11,'long')+contact(37,'second')+field(24,'second'),
    invert:wire('M17 24h53','long')+wire('M111 24h54','long',other)+part('invert',91)+contact(24,'long')+field(24,'long',other),
    open:wire('M17 24h50')+part('open',67)+contact(24)+field(24)
  };
  return '<svg class="circuit-example" viewBox="0 0 184 48" aria-hidden="true">'+examples[kind]+'</svg>';
}

function renderGameHelp(content) {
  content.classList.add('help-content');
  const help = document.createElement('div');
  help.className = 'game-help';
  const scenes = [];
  function section(title, wide = false) {
    const group = document.createElement('section');
    if (wide) group.className = 'help-wide';
    const heading = document.createElement('h3');
    heading.textContent = t(title);
    group.append(heading);
    help.append(group);
    return group;
  }
  function stage(group, topic) {
    const item = helpScene(topic);
    item.scene.offset = {yaw:0,pitch:0,zoom:0};
    group.append(item.element);
    scenes.push(item);
    return item;
  }

  partsHelp(section('Aufgabe'));

  const windowGroup = section('Fenster und Kamera');
  const {scene} = stage(windowGroup,helpTopics.camera);
  const camera = document.createElement('div');
  camera.className = 'help-camera';
  for (const [symbol,label,part,change] of [
    ['↶','Nach links drehen','yaw',-.4],['↷','Nach rechts drehen','yaw',.4],
    ['↑','Kamera anheben','pitch',.15],['↓','Kamera absenken','pitch',-.15],
    ['+','Heranzoomen','zoom',.2],['−','Herauszoomen','zoom',-.2]
  ]) {
    const button = dialogButton(symbol,()=>{ scene.offset[part] = clamp(scene.offset[part]+change,part==='yaw' ? -9 : -.5,part==='yaw' ? 9 : .9); },camera);
    button.title = t(label);
    button.setAttribute('aria-label',t(label));
  }
  windowGroup.append(camera);
  consoleRows(windowGroup,[['Esc',t('Pause')],[t('Vollbild'),t('Knopf oben rechts')],...Object.entries(viewNames).map(([mode,name])=>[mode,t(name)])]);
  const viewHint = document.createElement('p');
  viewHint.className = 'help-legend';
  viewHint.textContent = t('In den Ansichten 4 und 5 dreht die Maus den Droiden, die linke Maustaste feuert. Rote Pfeile zeigen alarmierte Droiden außerhalb des Bildes.');
  windowGroup.append(viewHint);

  stage(section('Bewegen'),helpTopics.move);
  const takeover = section('Übernehmen');
  stage(takeover,helpTopics.takeover);
  const hint = document.createElement('p');
  hint.className = 'help-legend';
  hint.textContent = t('Funke hat keine Waffe. Er wird stärker, indem er andere Droiden übernimmt.');
  takeover.append(hint);

  const wiring = section('Platinenkampf');
  const examples = {
    direct:'Leitet den Impuls direkt zum Feld.',
    damp:'Halbiert die Dauer: Das Feld erlischt früher.',
    coil:'Ein Impuls genügt, danach leuchtet das Feld dauerhaft.',
    split:'Ein Impuls versorgt mehrere Felder.',
    join:'Das Feld leuchtet nur, solange beide Eingänge Strom haben.',
    invert:'Das Feld erhält die Farbe der Gegenseite.',
    open:'Endet blind. Hier kannst du keinen Impuls abgeben.'
  };
  const legend = document.createElement('p');
  legend.className = 'help-legend';
  legend.textContent = t('Links dein Kontakt, rechts das Kontrollfeld. Du gewinnst, wenn am Ende die meisten Felder deine Farbe haben.');
  wiring.append(legend);
  const library = document.createElement('dl');
  library.className = 'help-wiring';
  for (const [kind,component] of Object.entries(components)) {
    const name = document.createElement('dt');
    name.innerHTML = circuitExample(kind);
    const title = document.createElement('strong');
    title.textContent = t(component.name);
    const explanation = document.createElement('dd');
    explanation.append(title,t(examples[kind]));
    library.append(name,explanation);
  }
  wiring.append(library);

  const team = section('Multiplayer');
  const rules = document.createElement('ul');
  rules.className = 'help-steps';
  for (const rule of [
    'Eine Runde fasst bis zu vier Spieler. Sie läuft auf dem Rechner des Gastgebers. Schließt er das Spiel, endet sie für alle.',
    'Gemeinsam: Alle kämpfen gegen die Schiffsdroiden, gefundene Platinenteile zählen für alle.',
    'Gegeneinander: Jeder sucht seine eigenen fünf Teile. Wer zuerst den Hauptcomputer übernimmt, gewinnt. Waffen treffen auch Mitspieler.',
    'Jeder hat drei Leben. Danach schaust du den anderen zu.',
    'Pause, Bordcomputer und Fahrstuhlfenster halten das Spiel nicht an. Im Platinenkampf bist du geschützt.'
  ]) {
    const item = document.createElement('li');
    item.textContent = t(rule);
    rules.append(item);
  }
  team.append(rules);

  const events = section('Ereignisse und Fähigkeiten',true);
  const cards = document.createElement('div');
  cards.className = 'help-cards';
  for (const [title,droids,topic] of helpEvents) {
    const card = document.createElement('article');
    const heading = document.createElement('h4');
    heading.textContent = t(title);
    const who = document.createElement('p');
    who.textContent = t(droids);
    card.append(heading,who);
    stage(card,topic);
    cards.append(card);
  }
  events.append(cards);
  content.append(help);

  // One loop draws only the scenes in view, at about 30 images per second.
  const visibleScenes = new Set();
  const observer = new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) {
      const item = scenes.find(other=>other.canvas===target);
      if (isIntersecting) visibleScenes.add(item);
      else visibleScenes.delete(item);
    }
  });
  scenes.forEach(item=>observer.observe(item.canvas));
  const began = performance.now();
  let last = -Infinity;
  function animate(now) {
    if (!help.isConnected) {
      observer.disconnect();
      return;
    }
    if (now-last>30) {
      last = now;
      for (const item of visibleScenes) item.draw(reducedMotion.matches ? 1 : Math.max(0,now-began)/1000);
    }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
