'use strict';

// Silhouette, deck stack and materials per ship.
// areas: deck areas in total; every floor holds one or two of them.
// decks: [half width, offset towards the bow] per floor, in deck units.
// freeDrives: engines without a mount to the nearest deck.
// head/foot: extra room above and below the deck stack in the side view.
// drives: [x, height fraction, width, height] of each engine.
// surface: tint and floor pattern of the 3D decks.
const hullUnit = 11.6*.89;
const hullX = unit => 420.78+unit*hullUnit;
const same = (count,halfWidth,offset=0) => Array.from({length:count},()=>[halfWidth,offset]);

function hullPoly(points) {
  const path = new Path2D();
  points.forEach(([x,y],index)=>index ? path.lineTo(x,y) : path.moveTo(x,y));
  path.closePath();
  return path;
}
function hullSmooth(points) {
  const path = new Path2D();
  const middle = (a,b) => [(a[0]+b[0])/2,(a[1]+b[1])/2];
  path.moveTo(...middle(points.at(-1),points[0]));
  points.forEach((point,index)=>path.quadraticCurveTo(...point,...middle(point,points[(index+1)%points.length])));
  path.closePath();
  return path;
}
function hullOval(x,y,rx,ry=rx) {
  const path = new Path2D();
  path.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  return path;
}
function hullBox(x,y,w,h) {
  const path = new Path2D();
  path.rect(x,y,w,h);
  return path;
}
function paintHull(ctx,path,fill,stroke,width=1.5) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(path); }
}
function hullLine(ctx,points,color,width=2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x,y],index)=>index ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.stroke();
}
function hullBall(ctx,x,y,r,light,dark,rim) {
  const shade = ctx.createRadialGradient(x-r*.35,y-r*.4,r*.1,x,y,r);
  shade.addColorStop(0,light);
  shade.addColorStop(1,dark);
  paintHull(ctx,hullOval(x,y,r),shade,rim);
}
function hullStripes(ctx,x,y,w,h,color,step=14) {
  ctx.save();
  ctx.clip(hullBox(x,y,w,h));
  for (let sx=x-h; sx<x+w; sx+=step) hullLine(ctx,[[sx,y+h],[sx+h,y]],color,step*.42);
  ctx.restore();
}

const shipLooks = {
  'USF Meridian': {   // flat saucer around a slim core
    areas:10, decks:[[14,0],[16,0],[23,0],[26,0],[23,0],[16,0],[14,0]],
    head:34, foot:8, hull:'#24405f', deck:'#2f6791', line:'#9ec5ff', drives:[[196,.13,68,38],[196,.87,68,38]],
    surface:{tint:'#4c7fa8',lamp:'#9ec5ff',floor:'rings'},
    shapes:h=>[hullSmooth([[118,h.mid],[210,h.mid-62],[420,h.mid-76],[632,h.mid-62],[726,h.mid],[632,h.mid+62],[420,h.mid+76],[210,h.mid+62]])],
    back(ctx,h) {
      hullLine(ctx,[[420,h.top],[420,h.top-34]],'#9ec5ff',3);
      hullLine(ctx,[[396,h.top-16],[444,h.top-16]],'#9ec5ff',2);
      hullLine(ctx,[[404,h.top-25],[436,h.top-25]],'#9ec5ff',2);
    }
  },
  'USF Axiom': {      // two laboratory rings on a spindle
    areas:9, decks:[[15,0],[24,0],[15,0],[14,0],[15,0],[24,0],[15,0]],
    head:8, foot:8, hull:'#e0ece8', deck:'#2b6b65', line:'#77e5c4', edge:'smooth', drives:[[150,.5,96,36]],
    surface:{tint:'#a9cfc6',lamp:'#77e5c4',floor:'plain'},
    shapes:h=>[hullBox(236,h.mid-20,60,40),
      hullOval(h.left(1)-4,h.midRow(1),22,26),hullOval(h.right(1)+4,h.midRow(1),22,26),
      hullOval(h.left(5)-4,h.midRow(5),22,26),hullOval(h.right(5)+4,h.midRow(5),22,26)],
    detail(ctx,h) {
      for (const row of [1,5]) for (const x of [h.left(row)-15,h.right(row)+15]) hullBall(ctx,x,h.midRow(row),7,'#ffffff','#34b594');
    }
  },
  'USF Far Horizon': { // long needle with sensor dish and swept fins
    areas:7, decks:[[14,-4],[19,-1],[22,1],[19,-1],[14,-4]],
    head:34, foot:34, hull:'#1d4a6b', deck:'#2a6fa0', line:'#79c8ff', drives:[[30,.5,112,54]],
    surface:{tint:'#4f8fb8',lamp:'#a9eaff',floor:'lanes'},
    shapes:h=>[hullPoly([[620,h.mid-34],[690,h.mid-15],[752,h.mid],[690,h.mid+15],[620,h.mid+34]]),
      hullPoly([[320,h.top+6],[178,h.top-34],[128,h.top-34],[222,h.mid-20]]),
      hullPoly([[320,h.bottom-6],[178,h.bottom+34],[128,h.bottom+34],[222,h.mid+20]]),
      hullBox(136,h.mid-20,90,40)],
    back(ctx,h) {
      hullLine(ctx,[[560,h.mid-40],[612,h.top+2]],'#79c8ff',4);
      ctx.save();
      ctx.translate(620,h.top-2);
      ctx.rotate(-.6);
      paintHull(ctx,hullOval(0,0,13,38),'#b8e2f7','#79c8ff',2);
      paintHull(ctx,hullOval(5,0,7,27),'#477d9c');
      ctx.restore();
    }
  },
  'USF Vanguard': {   // slab-sided landing craft with bow ramp and drop pods
    areas:12, decks:Array.from({length:9},(_,i)=>[20,-4+Math.round(i*.85)]),
    head:4, foot:50, hull:'#58513a', deck:'#776a3c', line:'#e6b983', pad:9, drives:[[34,.24,104,56],[60,.7,104,56]],
    surface:{tint:'#8d8152',lamp:'#ffb278',floor:'plates'},
    shapes:h=>[hullPoly([[h.right(4)+4,h.rowTop(4)],[738,h.bottom-22],[738,h.bottom],[600,h.bottom]])],
    back(ctx,h) {
      for (let i=0;i<7;i++) {
        const x = 268+i*58;
        hullLine(ctx,[[x,h.bottom-4],[x,h.bottom+12]],'#e6b983',4);
        paintHull(ctx,hullPoly([[x-17,h.bottom+10],[x+17,h.bottom+10],[x+17,h.bottom+27],[x,h.bottom+44],[x-17,h.bottom+27]]),'#7d734f','#e6b983');
      }
    },
    detail(ctx,h) { hullStripes(ctx,664,h.bottom-13,72,10,'#e6b983'); }
  },
  'USF Kestrel': {    // carrier: flight deck overhangs a narrow keel, island on top
    areas:14, decks:[[26,0],[24,0],[20,-1],[18,-1],[18,-1],[17,-1],[16,-2],[15,-2]],
    head:66, foot:8, hull:'#46515f', deck:'#56708c', line:'#f0b575', drives:[[96,.42,96,34],[112,.64,96,34],[128,.86,96,34]],
    surface:{tint:'#75899c',lamp:'#ffdc92',floor:'runway'},
    shapes:h=>[hullPoly([[62,h.top-4],[690,h.top-4],[750,h.top-20],[750,h.top-9],[694,h.rowTop(1)],[90,h.rowTop(1)]])],
    back(ctx,h) {
      paintHull(ctx,hullPoly([[470,h.top],[480,h.top-34],[500,h.top-34],[500,h.top-50],[560,h.top-50],[572,h.top]]),'#5c6a7b','#f0b575',2);
      hullLine(ctx,[[530,h.top-50],[530,h.top-66]],'#f0b575',2);
      for (let i=0;i<5;i++) {
        const x = 130+i*62;
        paintHull(ctx,hullPoly([[x,h.top-6],[x-4,h.top-20],[x+6,h.top-14],[x+42,h.top-7]]),'#a9bccd','#f0b575',1);
      }
    },
    detail(ctx,h) { for (let x=486;x<556;x+=11) paintHull(ctx,hullBox(x+16,h.top-43,6,5),'#ffdc92'); }
  },
  'USF Bulwark': {    // stepped citadel with gun turrets and a ram bow
    areas:18, decks:[[14,-4],[15,-4],[17,-3],[17,-3],[20,-2],[20,-2],[23,-1],[23,-1],[25,0],[25,0],[22,-1]],
    head:30, foot:6, hull:'#4a3037', deck:'#7a3f49', line:'#ff8a86', pad:9, drives:[[36,.58,110,58],[36,.86,110,58]],
    surface:{tint:'#8a555d',lamp:'#ffa893',floor:'plates'},
    shapes:h=>[hullPoly([[660,h.rowTop(7)],[750,h.rowTop(9)+4],[742,h.rowTop(10)],[650,h.bottom]])],
    back(ctx,h) {
      const gun = (x,y,side)=>{
        paintHull(ctx,hullPoly([[x-19,y+11],[x-13,y-6],[x+13,y-6],[x+19,y+11]]),'#8c5a60','#ff8a86',1.5);
        hullLine(ctx,[[x,y-2],[x+side*56,y-8]],'#d9a4a4',5);
      };
      gun(360,h.top-9,1); gun(h.right(1)+24,h.rowTop(2)-8,1); gun(h.right(3)+28,h.rowTop(4)-8,1); gun(h.right(5)+27,h.rowTop(6)-8,1);
      gun(h.left(3)-22,h.rowTop(4)-8,-1);
    }
  },
  'Red Wake': {       // crescent claw with blades
    areas:7, decks:[[22,5],[17,0],[14,-3],[17,0],[22,5]],
    head:26, foot:26, hull:'#3d1a2b', deck:'#7d2a4d', line:'#ff5f8c', drives:[[70,.3,120,36],[70,.7,120,36]],
    surface:{tint:'#7d3a55',lamp:'#ff5f8c',floor:'scars'},
    shapes:h=>[hullPoly([[600,h.top],[752,h.top+20],[694,h.rowTop(1)-1],[600,h.rowTop(1)-1]]),
      hullPoly([[600,h.bottom],[752,h.bottom-20],[694,h.rowTop(4)-3],[600,h.rowTop(4)-3]]),
      hullPoly([[440,h.top+4],[250,h.top-34],[330,h.top+16]]),hullPoly([[440,h.bottom-4],[250,h.bottom+34],[330,h.bottom-16]]),
      hullPoly([[230,h.mid-50],[180,h.mid-24],[180,h.mid+24],[230,h.mid+50]])],
    detail(ctx,h) {
      for (const [y,s] of [[h.top+22,1],[h.bottom-22,-1]]) for (let i=0;i<3;i++)
        paintHull(ctx,hullPoly([[706+i*13,y+s*2],[713+i*13,y+s*2],[709+i*13,y+s*13]]),'#ffd3df');
    }
  },
  'USF Lockward': {   // fortress block between four watch towers
    areas:14, decks:same(10,18), head:22, foot:8, hull:'#3a4148', deck:'#59616b', line:'#f0c181', pad:8, drives:[[34,.5,104,96]],
    surface:{tint:'#747d84',lamp:'#f0c181',floor:'bars'},
    shapes:h=>[hullBox(172,h.top-14,54,h.height+22),hullBox(616,h.top-14,54,h.height+22),hullBox(136,h.mid-36,40,72)],
    detail(ctx,h) {
      for (const x of [172,616]) {
        for (let i=0;i<4;i++) paintHull(ctx,hullBox(x+i*15,h.top-24,9,11),'#59616b','#f0c181',1);
        for (let y=h.top+8;y<h.bottom-10;y+=26) paintHull(ctx,hullBox(x+13,y,28,4),'#ffdf9e');
        hullLine(ctx,[[x+27,h.top-22],[x+(x<400 ? -70 : 95),h.top-8]],'#f0c18166',7);
      }
    }
  },
  'USF Haven': {      // garden dome above a shallow bowl
    areas:12, decks:[[15,0],[20,0],[23,0],[25,0],[25,0],[23,0],[20,0],[15,0]],
    head:34, foot:4, hull:'#294a38', deck:'#3c7350', line:'#b3dc90', edge:'smooth', drives:[[158,.86,78,30],[194,1,78,30]],
    surface:{tint:'#6d9668',lamp:'#d5f5a5',floor:'garden'},
    back(ctx,h) {
      const y = h.rowTop(4);
      const dome = new Path2D();
      dome.ellipse(420.8,y,318,y-h.top+36,0,Math.PI,0);
      dome.closePath();
      paintHull(ctx,dome,'#7fd3a53d','#d5f5c6',2.5);
      for (const [x,s] of [[134,1],[158,1.35],[186,1.1],[654,1.15],[684,1.35],[708,1]]) {
        hullLine(ctx,[[x,y],[x,y-22*s]],'#80633f',3);
        hullBall(ctx,x,y-28*s,11*s,'#b8ec8b','#2f7c45');
      }
      paintHull(ctx,hullBox(98,y-2,646,12),'#4d7d58','#b3dc90');
    }
  },
  'USF Long Dawn': {  // cylinder carried by three rotating rings
    areas:20, decks:same(12,19,1), head:26, foot:26, hull:'#2b2f5c', deck:'#474f93', line:'#adbbff', freeDrives:true, drives:[[44,.22,96,54],[44,.5,96,54],[44,.78,96,54]],
    surface:{tint:'#6d74a8',lamp:'#ffd890',floor:'lanes'},
    shapes:h=>[hullBox(136,h.top+20,90,h.height-40),hullPoly([[620,h.top],[690,h.top+38],[690,h.bottom-38],[620,h.bottom]])],
    back(ctx,h) {
      for (const x of [186,664]) {
        paintHull(ctx,hullOval(x,h.mid,34,h.height/2+30),'#161a3a','#7e8de6',12);
        paintHull(ctx,hullOval(x,h.mid,34,h.height/2+30),null,'#d9dfff',2);
      }
    },
    detail(ctx,h) {
      for (const x of [186,664]) {
        const front = new Path2D();
        front.ellipse(x,h.mid,34,h.height/2+30,0,-Math.PI/2,Math.PI/2);
        paintHull(ctx,front,null,'#7e8de6',12);
        ctx.setLineDash([5,9]);
        paintHull(ctx,front,null,'#ffe3a3',4);
        ctx.setLineDash([]);
      }
    }
  },
  'USF Permafrost': { // spherical cryo tanks behind a compact bow section
    areas:7, decks:same(5,15,11), head:12, foot:12, hull:'#d5eaf2', deck:'#2c7896', line:'#8de5fa', freeDrives:true, drives:[[20,.28,78,38],[20,.72,78,38]],
    surface:{tint:'#a6cfdd',lamp:'#8de5fa',floor:'plain'},
    shapes:h=>[hullBox(96,h.mid-9,300,18),hullPoly([[680,h.top],[724,h.top+22],[742,h.mid],[724,h.bottom-22],[680,h.bottom]]),
      hullBox(94,h.top+12,14,h.height-24)],
    back(ctx,h) {
      for (const x of [170,290]) {
        hullBall(ctx,x,h.mid,58,'#ffffff','#3b9fc4','#c8f4ff');
        hullLine(ctx,[[x-57,h.mid],[x+57,h.mid]],'#e9fbffaa',4);
      }
    }
  },
  'USF Blue Orchard': { // seed pod with stalked biospheres
    areas:8, decks:[[14,-2],[19,0],[23,2],[23,2],[19,0],[14,-2]],
    head:62, foot:46, hull:'#28502f', deck:'#467a37', line:'#d1ee7e', edge:'smooth', drives:[[62,.36,92,36],[62,.64,92,36]],
    surface:{tint:'#758f4e',lamp:'#d8ff80',floor:'garden'},
    shapes:h=>[hullSmooth([[640,h.mid-46],[690,h.mid-20],[752,h.mid],[690,h.mid+20],[640,h.mid+46]]),hullBox(148,h.mid-32,60,64)],
    back(ctx,h) {
      for (const [x,y,r,rootX,rootY,color] of [[214,h.top-8,34,300,h.top+30,'#66d8c9'],[318,h.top-34,30,350,h.top+8,'#d6a3ec'],
        [470,h.top-32,32,440,h.top+8,'#f3c56b'],[590,h.top+2,34,520,h.top+44,'#66d8c9'],
        [230,h.bottom+6,34,310,h.bottom-30,'#f3c56b'],[560,h.bottom+8,34,500,h.bottom-30,'#d6a3ec']]) {
        hullLine(ctx,[[rootX,rootY],[x,y]],'#7fa550',7);
        hullBall(ctx,x,y,r,'#f7ffe9',color,'#e9ffc4');
        hullBall(ctx,x-7,y+9,8,'#a5d86b','#376d35');
        hullBall(ctx,x+9,y+11,6,'#a5d86b','#376d35');
      }
    }
  },
  'Night Manifest': { // black wedge without lights
    areas:5, decks:[[24,0],[21,-3],[18,-6],[14,-10]],
    head:6, foot:6, hull:'#0f1013', deck:'#3b3130', line:'#8d6a58', pad:9, drives:[[62,.29,92,34],[62,.69,92,34]],
    surface:{tint:'#4b4442',lamp:'#b5543f',floor:'bars'},
    shapes:h=>[hullPoly([[420,h.top],[752,h.top+5],[700,h.rowTop(1)],[h.right(3)+20,h.bottom],[300,h.bottom]]),
      hullPoly([[240,h.bottom-20],[156,h.bottom+16],[250,h.bottom]])],
    detail(ctx,h) {
      hullLine(ctx,[[744,h.top+8],[700,h.rowTop(1)-2],[h.right(3)+20,h.bottom-3]],'#c2513e',2);
    }
  },
  'USF Pallet Star': { // stern castle, long keel stacked with containers
    areas:7, decks:[[14,-10],[14,-10],[14,-10],[14,-10],[24,0],[25,1]],
    head:24, foot:6, hull:'#7b3f2a', deck:'#96603a', line:'#e3bf89', pad:8, drives:[[44,.56,112,36],[44,.86,112,36]],
    surface:{tint:'#a5774c',lamp:'#ffd18b',floor:'plates'},
    shapes:h=>[hullPoly([[670,h.rowTop(4)-5],[750,h.rowTop(4)-14],[718,h.bottom],[660,h.bottom]]),hullBox(230,h.top-16,170,20)],
    back(ctx,h) {
      const colors = ['#c65b46','#3f86b0','#d9a441','#5e9b62','#8b6bb1','#c9c4b4'];
      const base = h.rowTop(4)-6;
      for (let column=0;column<5;column++) for (let level=0;level<(column===4 ? 3 : 5);level++) {
        const x = 480+column*48, y = base-(level+1)*22;
        paintHull(ctx,hullBox(x,y,46,20),colors[(column*2+level*5)%6],'#23150e',1.2);
        for (let rib=6;rib<44;rib+=7) hullLine(ctx,[[x+rib,y+3],[x+rib,y+17]],'#00000033',2);
      }
    },
    detail(ctx,h) { for (let x=242;x<390;x+=15) paintHull(ctx,hullBox(x,h.top-11,9,6),'#ffe2a0'); }
  },
  'USF Hazard Line': { // dumbbell hull, striped tanks held in the waist
    areas:9, decks:[[24,0],[22,0],[14,0],[14,0],[14,0],[22,0],[24,0]],
    head:4, foot:4, hull:'#5a4a1c', deck:'#8a6a22', line:'#ffc02e', pad:8, drives:[[44,.12,104,42],[44,.88,104,42]],
    surface:{tint:'#98803e',lamp:'#ffc02e',floor:'hazard'},
    shapes:h=>[hullPoly([[660,h.top],[716,h.top+18],[716,h.rowTop(1)],[660,h.rowTop(2)-6]]),hullPoly([[660,h.bottom],[716,h.bottom-18],[716,h.rowTop(6)],[660,h.rowTop(5)+4]])],
    back(ctx,h) {
      for (const x of [186,622]) {
        hullLine(ctx,[[x+16,h.mid],[x+16,h.top+50]],'#ffc02e',5);
        hullLine(ctx,[[x+16,h.mid],[x+16,h.bottom-50]],'#ffc02e',5);
      }
    },
    detail(ctx,h) {
      for (const x of [176,590]) {
        const y = h.rowTop(2)+2, height = h.rowTop(5)-h.rowTop(2)-9;
        const tank = new Path2D();
        tank.roundRect(x,y,78,height,22);
        paintHull(ctx,tank,'#d4cfbd','#ffc02e',2);
        ctx.fillStyle = '#ffc02e';
        ctx.fillRect(x+2,h.mid-10,74,20);
        hullStripes(ctx,x+2,h.mid-10,74,20,'#1c1a14');
      }
    }
  },
  'USF Deep Quarry': { // drill bow on crawler tracks
    areas:9, decks:[[16,-5],[19,-4],[20,-3],[20,-3],[19,-4],[18,-4]],
    head:8, foot:40, hull:'#51402f', deck:'#7b5e42', line:'#cba78b', pad:9, drives:[[40,.16,100,34],[34,.48,100,34],[40,.8,100,34]],
    surface:{tint:'#80694f',lamp:'#ffb45e',floor:'scars'},
    back(ctx,h) {
      paintHull(ctx,hullPoly([[590,h.top+18],[612,h.top+18],[612,h.bottom-12],[590,h.bottom-12]]),'#96806a','#e8c7a5');
      const tip = [752,h.mid+4];
      paintHull(ctx,hullPoly([[612,h.top+22],tip,[612,h.bottom-16]]),'#a9a49b','#f0dfc8',2);
      for (let i=0;i<6;i++) {
        const near = i/6, far = Math.min(1,near+.13), half = h.mid-h.top-20;
        hullLine(ctx,[[612+140*near,h.mid+4-half*(1-near)],[612+140*far,h.mid+4+half*(1-far)]],'#544c42',5);
      }
      for (const x of [196,404]) {
        const track = new Path2D();
        track.roundRect(x,h.bottom+2,184,34,17);
        paintHull(ctx,track,'#29241f','#cba78b',3);
        for (let i=0;i<5;i++) hullBall(ctx,x+20+i*36,h.bottom+19,11,'#a59888','#4c443b');
      }
      paintHull(ctx,hullBox(230,h.bottom-6,320,12),'#51402f','#cba78b');
    }
  },
  'USF Foundry': {    // stepped works with chimneys and glowing furnaces
    areas:11, decks:[[14,10],[14,10],[17,7],[17,7],[21,3],[21,3],[24,0],[24,0]],
    head:22, foot:6, hull:'#4b3440', deck:'#7a4a58', line:'#e0a5ae', pad:8, drives:[[44,.86,118,50]],
    surface:{tint:'#855d66',lamp:'#ff8a4a',floor:'plates'},
    shapes:h=>[hullPoly([[670,h.top+30],[728,h.top+58],[728,h.bottom-22],[670,h.bottom]])],
    back(ctx,h) {
      for (const [x,top,base] of [[198,h.top+34,6],[252,h.top+8,4],[294,h.top-4,4],[338,h.top-18,2]]) {
        const y = h.rowTop(base)+4;
        paintHull(ctx,hullPoly([[x-13,top],[x+13,top],[x+17,y],[x-17,y]]),'#6d525c','#e0a5ae');
        paintHull(ctx,hullBox(x-13,top+10,26,7),'#c9574a');
        paintHull(ctx,hullOval(x,top,13,5),'#ff9b4a','#ffd08a');
        ctx.fillStyle = '#b9a4ab33';
        for (const [dx,dy,r] of [[-6,-13,8],[-16,-25,12],[-32,-37,15]]) ctx.fill(hullOval(x+dx,top+dy,r));
      }
    },
    detail(ctx,h) { for (let y=h.top+72;y<h.bottom-26;y+=22) paintHull(ctx,hullBox(700,y,18,12),'#ff8a4a','#ffd08a',1); }
  },
  Eidolon: {          // curled organism with tentacles
    areas:8, decks:[[16,5],[22,4],[23,1],[19,-3],[14,-6]],
    head:36, foot:44, hull:'#3a1f55', deck:'#6a3a96', line:'#d8a1ff', edge:'smooth', freeDrives:true, drives:[[92,.5,84,64]],
    surface:{tint:'#7a4d99',lamp:'#8dffd0',floor:'veins'},
    shapes:h=>[hullSmooth([[600,h.top-6],[700,h.top+16],[752,h.mid-10],[690,h.mid+30],[600,h.mid+40]]),hullSmooth([[250,h.mid-46],[170,h.mid-30],[160,h.mid+34],[250,h.mid+60]])],
    back(ctx,h) {
      ctx.lineCap = 'round';
      const tentacle = (x,y,cx,cy,ex,ey)=>{
        for (const [width,color] of [[13,'#8a55b8'],[8,'#3a1f55']]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(x,y);
          ctx.quadraticCurveTo(cx,cy,ex,ey);
          ctx.stroke();
        }
        hullBall(ctx,ex,ey,6,'#e5ffef','#46c998');
      };
      tentacle(260,h.mid-40,150,h.top-40,40,h.top+10); tentacle(230,h.mid+40,110,h.mid+40,28,h.bottom-22);
      tentacle(280,h.bottom-20,200,h.bottom+60,70,h.bottom+26); tentacle(400,h.bottom-10,420,h.bottom+60,300,h.bottom+34);
      tentacle(470,h.bottom-40,560,h.bottom+50,660,h.bottom+18);
      ctx.lineCap = 'butt';
      for (let i=0;i<6;i++) paintHull(ctx,hullPoly([[350+i*46,h.top+8],[318+i*48,h.top-30+Math.abs(i-2)*3],[380+i*46,h.top+8]]),'#643a87','#d8a1ff');
    },
    detail(ctx,h) {
      hullBall(ctx,714,h.mid-24,14,'#e5ffef','#2ba57a','#d8a1ff');
      paintHull(ctx,hullOval(718,h.mid-24,3,10),'#1d0f2b');
    }
  },
  'USF Grand Seam': { // bucket-wheel bow, conveyor and open ore bunkers
    areas:22, decks:[[14,-12],[15,-11],[17,-9],[19,-7],[19,-7],[19,-7],[20,-6],[20,-6],[19,-7],[19,-7],[18,-8],[17,-9]],
    head:48, foot:8, hull:'#4a3a22', deck:'#80602a', line:'#ffb347', pad:8, drives:[[24,.2,104,58],[24,.5,104,58],[24,.8,104,58]],
    surface:{tint:'#8f7040',lamp:'#ffb347',floor:'hazard'},
    shapes:h=>[hullPoly([[540,h.rowTop(5)],[660,h.mid+6],[660,h.mid+34],[540,h.rowTop(9)]])],
    back(ctx,h) {
      for (const [x,color] of [[196,'#7fb0b8'],[272,'#c98a4a'],[348,'#a59a8c']]) {
        for (const [dx,dy,size] of [[-18,-20,13],[0,-28,16],[18,-19,13]]) hullBall(ctx,x+dx,h.top+dy,size,'#f3e6cf',color);
        paintHull(ctx,hullPoly([[x-36,h.top-24],[x+36,h.top-24],[x+28,h.top+4],[x-28,h.top+4]]),'#64502f','#ffb347');
      }
      hullLine(ctx,[[652,h.mid-62],[384,h.top-32]],'#ffb347',11);
      hullLine(ctx,[[652,h.mid-62],[384,h.top-32]],'#2b2216',7);
      for (let i=1;i<14;i++) hullBall(ctx,652-268*i/14,h.mid-68-(h.mid-68-h.top+38)*i/14,4,'#f3e6cf','#a0733c');
    },
    detail(ctx,h) {
      const x = 656, y = h.mid+20;
      for (let i=0;i<12;i++) {
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(i*Math.PI/6);
        hullLine(ctx,[[16,0],[72,0]],'#a98345',4);
        paintHull(ctx,hullPoly([[74,-13],[95,-10],[90,11],[74,9]]),'#d9a050','#ffe0a8',1.2);
        ctx.restore();
      }
      paintHull(ctx,hullOval(x,y,73),null,'#ffb347',7);
      paintHull(ctx,hullOval(x,y,54),null,'#a98345',3);
      hullBall(ctx,x,y,19,'#ffe7bd','#80602a','#ffb347');
    }
  }
};

function hullFrame({rows,deckHeight}) {
  const top = rows[0].y-13, bottom = rows.at(-1).y+deckHeight+13;
  return {
    top,bottom,mid:(top+bottom)/2,height:bottom-top,
    left:row=>rows[row].blocks[0].left, right:row=>rows[row].blocks.at(-1).right,
    rowTop:row=>rows[row].y, midRow:row=>rows[row].y+deckHeight/2
  };
}

function drawShipLook(ctx,diagram,vessel) {
  const {look,cutaway:{pod,light,drive}} = vessel;
  const h = hullFrame(diagram);
  const pad = look.pad ?? 12;
  const edge = side => diagram.rows.flatMap(({y},row)=>{
    const x = side<0 ? h.left(row)-pad : h.right(row)+pad;
    return look.edge==='smooth' ? [[x+side*6,y+diagram.deckHeight/2]] : [[x,y-3],[x,y+diagram.deckHeight+1]];
  });
  const right = edge(1), left = edge(-1).reverse();
  const outline = [[left.at(-1)[0]+12,h.top],[right[0][0]-12,h.top],...right,
    [right.at(-1)[0]-12,h.bottom],[left[0][0]+12,h.bottom],...left];
  const mounts = look.freeDrives ? [] : look.drives.map(([x,at,width,height])=>{
    const y = h.top+at*h.height;
    const row = diagram.rows.reduce((best,item,index)=>Math.abs(item.y+9-y)<Math.abs(h.midRow(best)-y) ? index : best,0);
    return hullBox(x+width-6,y-height*.2,Math.max(0,h.left(row)-x-width+6),height*.4);
  });
  const shapes = [look.edge==='smooth' ? hullSmooth(outline) : hullPoly(outline),...mounts,...(look.shapes?.(h) ?? [])];

  drawCutawaySpace(ctx,diagram.width,diagram.height,vessel.name.length*37);
  look.back?.(ctx,h);
  for (const [x,at,width,height] of look.drives) drawDrivePod(ctx,pod,x,h.top+at*h.height,width,height,light);
  // Stroke everything first, so the fills leave one common outline.
  for (const shape of shapes) paintHull(ctx,shape,null,look.line,4);
  for (const shape of shapes) paintHull(ctx,shape,look.hull);
  look.detail?.(ctx,h);
  ctx.font = '650 9px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#a9bedb';
  ctx.fillText(t(drive),10,diagram.height-9);
}

// Shafts stay vertical, so each lane has to lie inside every deck it serves.
function placeShafts(shafts,decks,seed) {
  const placed = [];
  shafts.forEach((shaft,index)=>{
    const low = Math.max(...shaft.stops.map(i=>decks[i][1]-decks[i][0]))+3;
    const high = Math.min(...shaft.stops.map(i=>decks[i][1]+decks[i][0]))-3;
    const wish = low+(high-low)*((index*.382+seed*.17+.12)%1);
    const clearance = x => Math.min(...placed.filter(other=>other.last>=shaft.stops[0]-1 && other.first<=shaft.stops.at(-1)+1)
      .map(other=>Math.abs(other.x-x)),6);
    let best = wish, bestScore = -Infinity;
    for (let x=low; x<=high; x+=.5) {
      const score = clearance(x)*4-Math.abs(x-wish);
      if (score>bestScore) { best = x; bestScore = score; }
    }
    placed.push({x:best,first:Math.min(...shaft.stops),last:Math.max(...shaft.stops)});
    shaft.x = 380+best*vigilantMapScale;
  });
}

const hexParts = hex => [1,3,5].map(i=>Number.parseInt(hex.slice(i,i+2),16));
function mixHex(a,b,share) {
  const other = hexParts(b);
  return '#'+hexParts(a).map((value,i)=>Math.round(value+(other[i]-value)*share).toString(16).padStart(2,'0')).join('');
}

// Returns true where the 3D floor carries the ship's accent tile.
const floorPatterns = {
  plain:  (x,z)=>x%6===0 && z%6===0,
  rings:  (x,z,w)=>Math.round(Math.hypot(x-w,z-10.5))%5===0,
  lanes:  (x,z)=>z%5===2,
  plates: (x,z)=>(Math.floor(x/3)+Math.floor(z/3))%2===0,
  runway: (x,z)=>z%7===3 && x%4<2,
  scars:  (x,z)=>(x*7+z*13)%17<3,
  bars:   (x,z)=>x%4===0,
  garden: (x,z)=>(x*x+z*3)%7<2,
  hazard: (x,z)=>(x+z)%6<2,
  veins:  (x,z)=>Math.abs(Math.sin(x*.55)*4+Math.sin(z*.4)*3)<.9
};
