'use strict';

// Mechanical details on top of the basic droid shapes: joints, pistons, hoses, aerials, hatches and
// stencilled numbers. None of it counts towards the size of a droid, so the rules stay the same.
const detail = {detail:true};
const rod = (a,b,r,material,limb,sides = 5) => [0,0,0,0,0,0,1,material,limb,{...detail,rod:[a,b,r,sides]}];
const hose = (points,r,material,limb) => points.slice(1).map((point,i)=>rod(points[i],point,r,material,limb,4));
const bar = (x,y,z,w,h,d,material,limb,options) => [x,y,z,w,h,d,.92,material,limb,{...detail,plain:true,...options}];
const axle = (x,y,z,r,length,limb,material = 'metal') => [
  rod([x-length/2,y,z],[x+length/2,y,z],r,'dark',limb,6),
  ...both(side=>[rod([x+side*length/2,y,z],[x+side*(length/2+.012),y,z],r*.62,material,limb,6)])
];
// A cylinder with a thinner bright rod sliding inside.
const piston = (a,b,r,limb) => {
  const middle = a.map((value,axis)=>value+(b[axis]-value)*.55);
  return [rod(a,middle,r,'dark',limb),rod(middle,b,r*.55,'metal',limb)];
};
const aerial = (x,y,z,h,lean = 0) => [bar(x,y,z,.05,.03,.05,'dark'),rod([x,y+.02,z],[x+lean,y+h,z-h*.12],.007,'metal',undefined,3),
  bar(x+lean,y+h,z-h*.12,.022,.022,.022,'light')];
const fins = (x,y,z,w,h,d,count,material = 'dark') => Array.from({length:count},(_,i)=>bar(x-w/2+w*(i+.5)/count,y,z,w/count*.45,h,d,material));

function walkerTech(h, {chest:[w,d],limb,stance = .3,arms = true}) {
  const shoulder = w/2+limb*.62;
  return [
    ...both((side,leg)=>{
      const x = side*w*stance;
      return [
        ...axle(x,.215*h+.08,.0,limb*.42,limb*1.35,leg), ...axle(x,.36*h+.05,0,limb*.40,limb*1.2,leg),
        ...piston([x,.11,-limb*.85],[x,.30*h+.05,-limb*.75],limb*.24,leg),
        ...both(edge=>[bar(x+edge*limb*.42,.02,limb*1.25,limb*.5,.055,limb*.7,'metal',leg)]),
        bar(x,.13+.02*h,limb*.70,limb*.62,.09*h,.02,'dark',leg), bar(x,.15+.03*h,limb*.72,limb*.32,.03*h,.02,'light',leg)
      ];
    }),
    ...(arms ? both((side,index)=>{
      const x = side*shoulder, limbs = index+2;
      return [
        ...axle(x,.425*h,.02,limb*.42,limb*1.25,limbs),
        ...piston([x+side*limb*.35,.33*h,-limb*.55],[x+side*limb*.35,.55*h,-limb*.45],limb*.2,limbs),
        bar(x+side*limb*.88,.585*h,0,.02,.07*h,limb*1.1,'dark',limbs), bar(x+side*limb*.90,.60*h,0,.02,.035*h,limb*.5,'accent',limbs),
        ...both(edge=>[bar(x+edge*limb*.32,.175*h,.08+limb*.3,limb*.26,.055*h,limb*.5,'metal',limbs)])
      ];
    }) : []),
    // Back: cooling block, two hoses to the waist and a cable loom at the neck.
    bar(0,.50*h,-d*.50,w*.46,.15*h,d*.16,'dark'), ...fins(0,.515*h,-d*.585,w*.40,.12*h,.02,5,'metal'),
    ...both(side=>[
      ...hose([[side*w*.20,.64*h,-d*.46],[side*w*.36,.60*h,-d*.60],[side*w*.38,.48*h,-d*.55],[side*w*.22,.40*h,-d*.38]],limb*.16,'dark'),
      ...hose([[side*w*.12,.70*h,-d*.18],[side*w*.17,.755*h,-d*.22],[side*w*.10,.80*h,-d*.14]],limb*.12,'metal'),
      rod([side*w*.26,.38*h,d*.20],[side*w*.30,.50*h,d*.34],limb*.16,'metal'),
      bar(side*w*.30,.665*h,d*.30,w*.14,.03*h,d*.18,'dark')
    ])
  ];
}

const droidTech = new Map([
  [145, [
    ...both(side=>[-.27,.27].flatMap(z=>[rod([side*.13,.30,z*.45],[side*.36,.25,z],.016,'metal'),
      rod([side*.36,.20,z],[side*.36,.40,z],.030,'dark',undefined,6), bar(side*.36,.195,z,.05,.03,.05,'light')])),
    ...both(side=>[...hose([[side*.09,.40,-.14],[side*.15,.38,-.24],[side*.10,.28,-.29]],.014,'dark'),
      rod([side*.14,.24,.12],[side*.10,.14,.12],.018,'metal'), bar(side*.17,.27,.02,.02,.06,.20,'dark')]),
    ...aerial(.05,.42,-.12,.17,.02), bar(0,.27,-.285,.18,.07,.03,'dark'), ...fins(0,.275,-.30,.16,.055,.02,4,'metal'), rod([0,.13,.19],[0,.13,.262],.052,'dark',undefined,8)
  ]],
  [123, [
    ...Array.from({length:8},(_,i)=>{ const a = i*Math.PI/4+Math.PI/8; return bar(Math.sin(a)*.385,.155,Math.cos(a)*.385,.09,.075,.09,i%2 ? 'dark' : 'metal'); }),
    ...both(side=>[...hose([[side*.16,.32,-.12],[side*.30,.33,-.20],[side*.34,.24,-.26]],.020,'dark'),rod([side*.20,.30,.12],[side*.30,.23,.22],.020,'metal'),
      rod([side*.24,.24,-.04],[side*.24,.36,-.04],.045,'metal',undefined,8), bar(side*.24,.36,-.04,.06,.02,.06,'dark')]),
    rod([0,.36,.16],[0,.36,.24],.05,'dark',undefined,8), rod([0,.36,.24],[0,.36,.25],.032,'light',undefined,8), ...aerial(.13,.32,-.18,.20,.02)
  ]],
  [207, [
    ...both(side=>[...axle(side*.235,.35,.06,.045,.07),rod([side*.12,.25,-.02],[side*.16,.10,-.02],.018,'metal'),
      ...hose([[side*.07,.41,-.08],[side*.12,.36,-.19],[side*.08,.24,-.17]],.013,'dark')]),
    rod([.24,.36,.08],[.31,.55,.17],.018,'metal'), rod([-.24,.30,.13],[-.24,.30,.24],.028,'dark'),
    ...both(edge=>[bar(-.24+edge*.022,.285,.245,.015,.035,.06,'metal')]),
    bar(0,.27,-.165,.18,.09,.03,'dark'), ...fins(0,.28,-.18,.15,.07,.02,4,'metal'), bar(0,.265,.165,.05,.05,.03,'dark'),
    rod([-.165,.55,0],[-.185,.55,0],.055,'dark',undefined,8), rod([.165,.55,0],[.185,.55,0],.055,'dark',undefined,8), ...aerial(-.18,.58,0,.16,-.02)
  ]],
  [296, [
    ...both(side=>[...axle(side*.13,.23,0,.05,.05),...piston([side*.17,.24,-.02],[side*.16,.50,-.04],.022),
      ...axle(side*.25,.61,.03,.045,.13), rod([side*.25,.60,.05],[side*.21,.60,.27],.020,'metal'),
      ...hose([[side*.10,.80,-.10],[side*.17,.76,-.16],[side*.14,.66,-.20]],.013,'dark'), bar(side*.205,.56,.33,.02,.13,.20,'dark'), bar(side*.18,.62,-.24,.02,.14,.12,'metal')]),
    bar(0,.62,-.305,.24,.15,.03,'dark'), ...fins(0,.63,-.32,.20,.12,.02,5,'metal'), bar(0,.60,.465,.20,.06,.02,'dark'), bar(0,.62,.475,.12,.02,.02,'light'), ...aerial(-.12,.84,-.10,.19,-.03)
  ]],
  [302, [
    ...both(side=>[...axle(side*.31,.33,.10,.040,.12),...piston([side*.30,.32,.02],[side*.22,.12,.05],.020),...axle(side*.23,.13,.10,.035,.10),
      rod([side*.29,.40,-.05],[side*.34,.42,-.05],.04,'metal',undefined,6), bar(side*.40,.46,-.05,.15,.03,.20,'metal'), ...fins(side*.40,.475,-.05,.14,.02,.18,4),
      ...hose([[side*.14,.52,-.10],[side*.27,.52,-.16],[side*.37,.47,-.14]],.016,'dark')]),
    ...piston([0,.32,-.18],[0,.08,-.20],.026), rod([-.12,.50,.08],[.12,.50,.08],.035,'dark',undefined,6),
    bar(0,.36,-.255,.30,.08,.03,'dark'), ...fins(0,.37,-.27,.26,.06,.02,6,'metal'), ...aerial(.16,.52,-.12,.18,.03)
  ]],
  [368, [
    ...both(side=>[
      bar(side*.35,.345,.20,.24,.02,.22,'armor'), bar(side*.35,.345,-.18,.24,.02,.26,'armor'), ...fins(side*.35,.36,-.18,.18,.012,.20,4),
      ...[-.22,0,.22].map(z=>rod([side*.455,.145,z],[side*.47,.145,z],.05,'metal',undefined,6)),
      rod([side*.26,.35,-.30],[side*.26,.44,-.42],.030,'dark',undefined,6), ...hose([[side*.10,.50,-.28],[side*.19,.47,-.36],[side*.23,.38,-.30]],.018,'dark'),
      ...piston([side*.09,.42,.14],[side*.055,.47,.36],.018), bar(side*.275,.42,.05,.03,.09,.20,'armor')
    ]),
    rod([0,.485,.46],[0,.485,.52],.062,'metal',undefined,8), rod([-.09,.62,-.10],[-.09,.66,-.10],.075,'dark',undefined,8), rod([.10,.63,.02],[.10,.67,.02],.035,'metal',undefined,6),
    bar(.10,.655,.04,.05,.04,.05,'light'), ...aerial(-.17,.55,-.20,.30,-.03), ...aerial(.18,.55,-.20,.18,.02), bar(0,.41,-.305,.34,.09,.03,'dark'), ...fins(0,.42,-.32,.30,.07,.02,6,'metal')
  ]],
  [415, [
    ...both(side=>[
      rod([side*.10,.21,.05],[side*.60,.225,.12],.014,'metal'), rod([side*.10,.20,-.02],[side*.52,.215,-.06],.010,'metal'), rod([side*.10,.17,-.18],[side*.45,.185,-.32],.012,'metal'),
      ...axle(side*.13,.205,.04,.035,.06), ...hose([[side*.06,.27,.02],[side*.13,.26,-.08],[side*.09,.18,-.20]],.012,'dark'), rod([side*.10,.23,.355],[side*.10,.23,.375],.045,'dark',undefined,8)
    ]),
    ...[-.10,-.18,-.26,-.33].map(z=>bar(0,.145-.02,z,.12+z*.12,.035,.03,'metal')), rod([0,.10,-.36],[0,.13,-.46],.012,'metal'), bar(0,.12,-.47,.03,.03,.03,'light')
  ]],
  [476, [
    ...[[-.36,-.20],[.36,-.20],[0,.40]].flatMap(([x,z],leg)=>[
      ...piston([x*1.02,.09,z*1.02+.0],[x*.70,.44,z*.70],.020,leg), ...axle(x*.78,.34,z*.78,.050,.16,leg), rod([x*.95,.07,z*.95],[x*.95,.10,z*.95],.075,'metal',leg,8),
      ...both(side=>[bar(x+side*.07,.012,z+.09,.05,.035,.08,'metal',leg)])
    ]),
    ...both(side=>[...hose([[side*.15,.68,-.10],[side*.12,.84,-.14],[side*.06,.92,-.10]],.014,'dark'), rod([side*.27,.64,0],[side*.30,.64,0],.05,'dark',undefined,8),
      rod([side*.08,.76,.02],[side*.06,.92,.05],.014,'metal'), bar(side*.105,.94,.02,.02,.07,.16,'dark')]),
    bar(0,.60,-.25,.24,.08,.03,'dark'), ...fins(0,.61,-.27,.20,.06,.02,5,'metal'), rod([0,.985,.20],[0,.985,.225],.050,'dark',undefined,8), ...aerial(.07,1.04,-.05,.13,.02)
  ]],
  [512, [...walkerTech(.98,{chest:[.34,.24],limb:.09}), ...both(side=>[rod([side*.125,.88,0],[side*.145,.88,0],.045,'dark',undefined,8)]),
    rod([-.05,1.00,-.02],[-.05,1.04,-.02],.035,'dark',undefined,6), ...hose([[.17,.90,-.05],[.12,.96,-.12],[.05,.90,-.14]],.011,'dark')]],
  [612, [...walkerTech(1.04,{chest:[.42,.27],limb:.11}), ...both(side=>[rod([side*.13,.89,0],[side*.155,.89,0],.05,'metal',undefined,6)]),
    rod([.33,.33,-.05],[.33,.33,.10],.045,'dark',undefined,6), rod([.33,.33,.20],[.33,.33,.26],.050,'accent',undefined,6), rod([.33,.33,.42],[.33,.33,.46],.044,'dark',undefined,6),
    ...hose([[.33,.37,.02],[.27,.46,-.06],[.18,.52,-.16]],.014,'dark'), bar(-.415,.33,.15,.02,.24,.06,'dark'), bar(-.415,.42,.15,.02,.06,.26,'dark')]],
  [614, [...walkerTech(.90,{chest:[.40,.27],limb:.11}), ...both(side=>[rod([side*.19,.84,0],[side*.215,.84,0],.055,'dark',undefined,8),
    rod([side*.10,.44,-.32],[side*.10,.64,-.32],.035,'metal',undefined,6), ...hose([[side*.10,.65,-.32],[side*.15,.74,-.22],[side*.10,.76,-.12]],.013,'dark')]), ...aerial(.13,.68,-.24,.30,.02)]],
  [640, [
    ...both(side=>[
      ...axle(side*.35,.47,.10,.050,.12), ...piston([side*.41,.52,.02],[side*.40,.47,.36],.020), ...axle(side*.35,.455,.40,.040,.14),
      ...hose([[side*.24,.60,.08],[side*.31,.56,.20],[side*.33,.49,.32]],.015,'dark'), bar(side*.355,.30,0,.02,.04,.50,'dark'),
      rod([side*.20,.36,-.32],[side*.20,.58,-.34],.045,'metal',undefined,8), rod([side*.20,.58,-.34],[side*.20,.63,-.36],.030,'dark',undefined,6),
      rod([side*.28,.24,.27],[side*.20,.30,.12],.018,'metal'), rod([side*.28,.24,-.27],[side*.20,.30,-.12],.018,'metal')
    ]),
    bar(0,.38,-.325,.26,.16,.03,'dark'), ...fins(0,.39,-.34,.22,.13,.02,5,'metal'), rod([.13,.77,-.10],[.13,.82,-.10],.05,'dark',undefined,8), bar(.13,.82,-.10,.05,.03,.05,'light'), ...aerial(-.13,.93,-.10,.10,-.02)
  ]],
  [683, [
    ...both(side=>[
      ...axle(side*.24,.25,0,.060,.05), ...piston([side*.14,.20,-.16],[side*.13,.42,-.10],.024), rod([side*.11,.855,.215],[side*.11,.855,.245],.060,'dark',undefined,8),
      rod([side*.11,.96,-.06],[side*.11,.98,-.06],.040,'dark',undefined,6), ...hose([[side*.10,.64,-.12],[side*.15,.74,-.18],[side*.11,.82,-.14]],.014,'dark'), ...axle(side*.29,.52,.06,.045,.12), bar(side*.205,.80,.02,.02,.09,.18,'dark')
    ]),
    rod([.30,.505,.30],[.30,.505,.40],.068,'dark',undefined,8), rod([.30,.50,.52],[.30,.50,.56],.040,'metal',undefined,8), ...hose([[.36,.52,.10],[.38,.60,-.02],[.24,.62,-.14]],.015,'dark'),
    bar(0,.44,-.16,.24,.17,.04,'dark'), ...fins(0,.45,-.18,.20,.14,.02,5,'metal'), ...aerial(.10,.64,-.10,.36,.05)
  ]],
  [729, [
    ...both(side=>[
      ...[-.24,-.08,.08,.24].map(z=>rod([side*.515,.145,z],[side*.53,.145,z],.045,'metal',undefined,6)),
      ...piston([side*.24,.20,.30],[side*.32,.18,.48],.026), rod([side*.21,.78,-.38],[side*.21,.86,-.40],.052,'dark',undefined,8), ...hose([[side*.10,.68,-.24],[side*.16,.76,-.34],[side*.21,.70,-.40]],.018,'dark'),
      bar(side*.40,.37,.18,.26,.02,.24,'armor'), bar(side*.40,.37,-.22,.26,.02,.30,'armor'), ...fins(side*.40,.385,-.22,.20,.014,.24,4), rod([side*.24,.51,.68],[side*.24,.51,.72],.050,'metal',undefined,8),
      bar(side*.34,.42,-.08,.02,.10,.34,'dark')
    ]),
    ...[-.36,-.18,0,.18,.36].map(x=>bar(x,.06,.555,.03,.19,.03,'dark')), rod([.08,.70,-.10],[.08,.75,-.10],.085,'dark',undefined,8), bar(-.12,.70,-.06,.07,.05,.07,'light'), ...aerial(-.17,.70,-.24,.26,-.03),
    bar(0,.40,-.39,.36,.12,.03,'dark'), ...fins(0,.41,-.405,.32,.09,.02,6,'metal')
  ]],
  [734, [
    ...both(side=>[...[-1,1].flatMap(end=>[...piston([side*.27,.12,end*.24],[side*.21,.36,end*.19],.018),rod([side*.27,.08,end*.24],[side*.27,.11,end*.24],.050,'metal',undefined,8)]),
      rod([side*.275,.42,0],[side*.295,.42,0],.075,'dark',undefined,8), ...hose([[side*.20,.55,-.18],[side*.24,.46,-.27],[side*.17,.30,-.27]],.016,'dark'), bar(side*.165,.33,.265,.02,.22,.03,'metal')]),
    bar(0,.30,.272,.30,.02,.02,'metal'), bar(0,.555,.272,.30,.02,.02,'metal'), bar(0,.28,-.255,.26,.16,.03,'dark'), ...fins(0,.29,-.27,.22,.13,.02,5,'metal'), rod([0,.73,0],[0,.77,0],.06,'dark',undefined,8), ...aerial(.09,.70,-.08,.22,.03)
  ]],
  [742, [...walkerTech(1.10,{chest:[.58,.40],limb:.16,stance:.28}),
    ...both((side,index)=>[...both(edge=>[bar(side*.40+edge*.075,.20,.265,.09,.13,.05,'metal',index+2)]), bar(side*.40,.36,.09,.24,.03,.26,'dark',index+2),
      ...piston([side*.36,.42,-.10],[side*.38,.70,-.12],.034,index+2), ...hose([[side*.16,.86,-.18],[side*.30,.90,-.20],[side*.40,.82,-.14]],.022,'dark')]),
    ...fins(0,.64,-.37,.32,.17,.02,6,'metal'), ...both(side=>[rod([side*.15,.84,-.32],[side*.15,.98,-.36],.040,'dark',undefined,8)])]],
  [821, [
    ...Array.from({length:6},(_,i)=>{ const a = i*Math.PI/3+.5; return rod([Math.sin(a)*.27,.36,Math.cos(a)*.27],[Math.sin(a)*.33,.36,Math.cos(a)*.33],.035,'metal',undefined,6); }),
    ...both(side=>[...hose([[side*.10,.66,-.06],[side*.24,.60,-.16],[side*.26,.44,-.20]],.018,'dark'), rod([side*.12,.60,.12],[side*.19,.52,.22],.018,'metal'), rod([side*.10,.08,0],[side*.17,.18,0],.022,'metal')]),
    rod([0,.36,.29],[0,.36,.335],.085,'dark',undefined,8), rod([0,.36,.335],[0,.36,.345],.050,'light',undefined,8), bar(0,.22,-.255,.26,.12,.05,'dark'), ...fins(0,.23,-.285,.22,.09,.02,5,'metal'), ...aerial(0,.67,-.04,.24,.03)
  ]],
  [852, [
    ...both(side=>[
      ...axle(side*.32,.42,.05,.045,.10), ...piston([side*.33,.42,-.02],[side*.35,.20,.06],.018), rod([side*.36,.37,.10],[side*.38,.12,.30],.014,'metal'),
      ...hose([[side*.10,.70,-.16],[side*.20,.60,-.24],[side*.16,.44,-.24]],.015,'dark'), ...[.24,.30,.36].map(y=>bar(side*.255,y,-.02,.02,.025,.26,'metal')), bar(side*.27,.485,-.03,.03,.025,.24,'dark')
    ]),
    bar(0,.24,-.275,.24,.17,.04,'dark'), ...fins(0,.25,-.295,.20,.14,.02,5,'metal'), bar(0,.30,.195,.12,.10,.03,'dark'), bar(0,.33,.205,.05,.04,.02,'glow')
  ]],
  [910, [...walkerTech(1.04,{chest:[.44,.30],limb:.12}),
    ...both(side=>[...axle(side*.36,.98,-.08,.050,.14), ...piston([side*.30,.90,-.24],[side*.34,1.00,.06],.022), rod([side*.12,.50,-.37],[side*.12,.76,-.37],.045,'metal',undefined,8),
      ...hose([[side*.12,.77,-.37],[side*.25,.92,-.36],[side*.34,1.03,-.22]],.017,'dark'), ...both(edge=>[bar(side*.37+edge*.055,.92,.38,.03,.07,.09,'metal')])]), ...aerial(-.12,1.01,-.08,.16,-.02)]],
  [999, [...walkerTech(1.20,{chest:[.54,.36],limb:.14}),
    rod([.37,.40,.30],[.37,.40,.50],.125,'dark',3,8), rod([.37,.40,.58],[.37,.40,.64],.070,'metal',3,8), ...hose([[.44,.46,.24],[.50,.60,.08],[.42,.74,-.06]],.020,'dark',3),
    ...both((side,index)=>[bar(side*.39,.795,.17,.26,.05,.03,'dark',index+2), rod([side*.39,.88,.02],[side*.39,.91,.02],.05,'dark',index+2,8), rod([side*.175,.97,0],[side*.20,.97,0],.055,'dark',undefined,8),
      ...hose([[side*.10,.92,-.14],[side*.17,.86,-.20],[side*.12,.80,-.18]],.016,'metal')])]]
]);

// Faces around a straight rod in any direction.
function rodFaces([a,b,r,sides], shared) {
  const way = normalize([0,1,2].map(axis=>b[axis]-a[axis]));
  const across = normalize(vectorCross(way,Math.abs(way[1])>.9 ? [1,0,0] : [0,1,0]));
  const other = vectorCross(way,across);
  const ring = centre => Array.from({length:sides},(_,i)=>{
    const angle = i/sides*Math.PI*2, c = Math.cos(angle)*r, s = Math.sin(angle)*r;
    return [0,1,2].map(axis=>centre[axis]+across[axis]*c+other[axis]*s);
  });
  const start = ring(a), end = ring(b);
  const brightness = normal => clamp(.74+.24*normal[1]+.10*normal[2],.48,1);
  const faces = start.map((point,i)=>{
    const next = (i+1)%sides, angle = (i+.5)/sides*Math.PI*2;
    const normal = [0,1,2].map(axis=>across[axis]*Math.cos(angle)+other[axis]*Math.sin(angle));
    return {...shared,points:[point,start[next],end[next],end[i]],light:brightness(normal)};
  });
  if (sides>5) faces.push({...shared,points:end,light:brightness(way)},{...shared,points:[...start].reverse(),light:brightness(way.map(value=>-value))});
  return faces;
}

// Shrinks a face towards its middle and lifts it slightly off the surface.
function insetFace(face, across, along, lift, material) {
  const {points} = face;
  const centre = [0,1,2].map(axis=>points.reduce((sum,point)=>sum+point[axis],0)/points.length);
  const edge = (from,to) => [0,1,2].map(axis=>points[to][axis]-points[from][axis]);
  const normal = normalize(vectorCross(edge(0,1),edge(0,points.length-1)));
  const outward = Math.sign(dot(normal,centre.map((value,axis)=>value-(face.middle?.[axis] ?? 0)))) || 1;
  return {...face,material,points:points.length===4 ? [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
    const s = (1+u*across)/2, q = (1+v*along)/2;
    return [0,1,2].map(axis=>(points[0][axis]*(1-s)+points[1][axis]*s)*(1-q)+(points[3][axis]*(1-s)+points[2][axis]*s)*q+normal[axis]*outward*lift);
  }) : points.map(point=>[0,1,2].map(axis=>centre[axis]+(point[axis]-centre[axis])*across+normal[axis]*outward*lift))};
}

// Hatches, vents and seams for the larger surfaces of a part. The first face of a part is its top.
function panelFaces(part, faces, seed) {
  const [x,y,z,w,h,d,taper,material,,options = {}] = part;
  if (options.spin || options.tray || options.round || options.detail || !['paint','armor','accent'].includes(material)) return [];
  const extra = [], middle = [x,y+h/2,z];
  const add = (face,...rest) => extra.push(insetFace({...face,middle},...rest));
  if (Math.min(w,d)*taper>.19) {
    add(faces[0],.86,.86,.003,'dark');
    add(faces[0],.78,.78,.006,material);
  }
  for (const [index,length] of [[2,w],[4,d],[6,w],[8,d]]) {
    if (h<.09 || length*.64<.13) continue;
    const side = faces[index], style = lightNumber(seed,index,3);
    add(side,.80,.74,.003,'dark');
    if (style<.40) for (let i=0;i<3;i++) {
      const strip = insetFace({...side,middle},.66,.12,.006,'metal'), shift = (i-1)*.42;
      const rise = [0,1,2].map(axis=>(side.points[3][axis]-side.points[0][axis])*shift*.5);
      extra.push({...strip,points:strip.points.map(point=>point.map((value,axis)=>value+rise[axis]))});
    } else add(side,.70,.60,.006,style<.75 ? material : 'armor');
  }
  return extra;
}

// The model number, painted on the largest surface that faces up. It is read from behind.
const digitSegments = ['abcdef','bc','abged','abgcd','fgbc','afgcd','afgedc','abc','abcdefg','abcdfg'];
function stencilFaces(level, parts) {
  const candidates = parts.map((part,index)=>({part,index})).filter(({part:[,,,,,,,material,leg,options]})=>
    leg===undefined && !options && (material==='paint' || material==='armor'));
  const covered = ({part:[x,y,z,,h]}) => parts.some(([ox,oy,oz,ow,,od])=>oy>=y+h-.02 && Math.abs(ox-x)<ow*.4 && Math.abs(oz-z)<od*.4);
  const area = ({part:[,,,w,,d,taper]}) => w*d*taper*taper;
  const best = candidates.filter(entry=>!covered(entry)).sort((a,b)=>area(b)-area(a))[0];
  if (!best) return [];
  const {part:[x,y,z,w,h,d,taper]} = best;
  const size = Math.min(w*taper*.72/2.9,d*taper*.62/1.7), top = y+h+.009;
  const text = String(level).padStart(3,'0');
  const faces = [];
  [...text].forEach((digit,place)=>{
    const left = x+(1-place)*size, width = size*.62, tall = size*1.35, line = size*.16;
    const boxes = {a:[0,-tall/2,width,line],g:[0,0,width,line],d:[0,tall/2,width,line],f:[-width/2,-tall/4,line,tall/2],b:[width/2,-tall/4,line,tall/2],
      e:[-width/2,tall/4,line,tall/2],c:[width/2,tall/4,line,tall/2]};
    for (const segment of digitSegments[digit]) {
      const [u,v,bw,bd] = boxes[segment], cx = left-u, cz = z-v;
      faces.push({material:'stencil',light:1,base:best.index<(chassisParts.get(level) ?? 0),
        points:[[cx-bw/2,top,cz-bd/2],[cx+bw/2,top,cz-bd/2],[cx+bw/2,top,cz+bd/2],[cx-bw/2,top,cz+bd/2]]});
    }
  });
  return faces;
}
