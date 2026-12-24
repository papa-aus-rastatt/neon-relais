'use strict';

// Part: center X, base height, center Z, width, height, depth, upper scale, material, limb, options.
// options.shift moves the upper face [x,z]; options.spin rotates around [x,z] at the given speed.
const both = make => [-1,1].flatMap((side,index)=>make(side,index));
const ball = (x,y,z,r,material,limb) => [
  [x,y-r,z,r*1.15,r*.55,r*1.15,1.55,material,limb],
  [x,y-r*.45,z,r*1.8,r*.8,r*1.8,1,material,limb],
  [x,y+r*.35,z,r*1.8,r*.62,r*1.8,.52,material,limb]
];
// Centre height, radius: seven round slices.
const sphere = (y,r,material) => Array.from({length:7},(_,i)=>{
  const low = -Math.cos(i*Math.PI/7)*r, high = -Math.cos((i+1)*Math.PI/7)*r;
  const width = Math.max(.02,2*Math.sin(i*Math.PI/7)*r), upper = Math.max(.02,2*Math.sin((i+1)*Math.PI/7)*r);
  return [0,y+low,0,width,high-low,width,upper/width,material,undefined,{round:true}];
});
const eyes = (y,z,gap,w,h=w) => both(side=>[[side*gap,y,z,w,h,.09,.86,'light']]);

// Two-legged droid. Limbs 0 and 1 are legs, 2 and 3 the arms swinging against them.
function walker(h,{chest:[w,d],limb,stance=.3,arms='arm',head}) {
  const shoulder = w/2+limb*.62;
  return [
    ...both((side,leg)=>{
      const x = side*w*stance;
      return [
        [x,.015,.05,limb*1.45,.07,limb*2.3,.78,'dark',leg],
        [x,.08,0,limb*1.2,.15*h,limb*1.35,.82,'paint',leg],
        [x,.08+.13*h,.02,limb*1.05,.07*h,limb*1.25,.9,'metal',leg],
        [x,.08+.18*h,0,limb*.95,.15*h,limb*1.05,1.12,'armor',leg]
      ];
    }),
    [0,.36*h,0,w*.72,.09*h,d*.85,1.1,'dark'],
    [0,.44*h,0,w*.5,.05*h,d*.6,1,'metal'],
    [0,.48*h,0,w*.72,.21*h,d*.86,1.32,'paint'],
    [0,.55*h,d*.50,w*.36,.08*h,.06,.85,'accent'],
    [0,.69*h,0,w*.66,.035*h,d*.72,.8,'armor'],
    ...(arms ? both((side,index)=>[
      [side*shoulder,.56*h,0,limb*1.75,.13*h,limb*2,.66,'armor',index+2],
      [side*shoulder,.42*h,0,limb*.9,.16*h,limb,1,'metal',index+2],
      [side*shoulder,.27*h,.04,limb*1.1,.17*h,limb*1.35,1.18,'paint',index+2],
      [side*shoulder,.21*h,.06,limb,.07*h,limb*1.15,1.1,'dark',index+2]
    ]) : []),
    ...head
  ];
}

const droidParts = [
  // 001: a small plain floating ball with a single eye.
  [1, [
    ...sphere(.23,.22,'paint'),
    [0,.21,.185,.15,.10,.08,.85,'light']
  ]],
  // 145: scout quadcopter carrying a camera ball.
  [145, [
    ...ball(0,.13,.10,.13,'dark'), [0,.09,.21,.11,.09,.08,.85,'light'],
    [0,.24,0,.33,.13,.55,.72,'paint'], [0,.37,-.05,.18,.05,.26,.6,'armor'],
    ...both(side=>[-.27,.27].flatMap(z=>[
      [side*.20,.27,z*.6,.24,.045,.08,.9,'metal',undefined,{shift:[side*.10,z*.25]}],
      [side*.36,.22,z,.11,.13,.11,.8,'armor'],
      [side*.36,.36,z,.40,.012,.045,1,'accent',undefined,{spin:[side*.36,z,22*side]}]
    ]))
  ]],
  // 123: floor polisher that has learned to fly, with brush skirt and dish.
  [123, [
    [0,.02,0,.28,.06,.28,1.5,'glow'], [0,.07,0,.72,.07,.72,1.22,'accent'], [0,.14,0,.88,.10,.88,.86,'paint'],
    [0,.24,0,.60,.09,.60,.62,'armor'], ...eyes(.17,.40,.14,.13,.08),
    [0,.33,-.08,.05,.14,.05,.8,'metal'], [0,.46,-.08,.10,.09,.10,3.2,'metal'], [0,.55,-.08,.05,.05,.05,.6,'light']
  ]],
  // 207: flying waiter with bow tie, tray and two cups.
  [207, [
    [0,.02,0,.18,.06,.18,1.7,'glow'], [0,.08,0,.30,.16,.28,1.25,'dark'], [0,.24,0,.38,.16,.34,.86,'paint'],
    ...both(side=>[[side*.07,.33,.17,.10,.07,.05,.8,'accent']]),
    [0,.40,0,.12,.04,.12,1,'metal'], ...ball(0,.55,0,.16,'paint'), ...eyes(.53,.14,.065,.075,.08),
    [-.24,.30,.06,.09,.10,.10,.9,'armor'], [-.24,.27,.10,.07,.07,.24,.9,'metal'],
    [.24,.30,.06,.09,.12,.10,.9,'armor'], [.27,.40,.12,.07,.16,.07,.9,'metal',undefined,{shift:[.04,.05]}],
    [.33,.56,.19,.42,.03,.42,1.08,'metal',undefined,{tray:true}], [.25,.59,.24,.09,.11,.09,1.2,'accent',undefined,{tray:true}], [.40,.59,.13,.09,.14,.09,1.2,'light',undefined,{tray:true}]
  ]],
  // 296: monocycle courier with cap and parcel.
  [296, [
    ...both(side=>[[side*.13,.20,0,.05,.30,.12,.9,'metal']]), [0,.46,0,.34,.07,.30,.9,'dark'],
    [0,.53,0,.30,.23,.27,1.28,'paint'], [0,.58,-.22,.34,.24,.16,.9,'accent'],
    ...both(side=>[[side*.25,.66,.02,.12,.11,.14,.7,'armor'],[side*.25,.56,.12,.08,.09,.28,.9,'metal']]),
    [0,.52,.33,.40,.22,.26,1,'accent'], [0,.525,.33,.06,.225,.27,1,'dark'],
    [0,.78,0,.27,.17,.26,.95,'armor'], ...eyes(.82,.13,.065,.08), [0,.95,0,.31,.07,.31,.75,'paint'], [0,.95,.17,.25,.025,.17,.8,'dark']
  ]],
  // 302: flying cargo claw.
  [302, [
    [0,.32,0,.62,.13,.50,.92,'paint'], [0,.45,0,.44,.09,.38,.7,'armor'], [0,.35,.26,.28,.08,.08,.85,'light'],
    ...both(side=>[
      [side*.40,.36,-.05,.24,.10,.30,1.1,'dark'], [side*.40,.31,-.05,.18,.05,.22,1.2,'glow'],
      [side*.34,.13,.10,.10,.22,.12,1,'metal',undefined,{shift:[-side*.12,0]}],
      [side*.22,0,.10,.09,.14,.16,1.15,'accent',undefined,{shift:[side*.12,0]}]
    ]),
    [0,.17,-.15,.12,.15,.12,1.2,'metal'], [0,.05,-.18,.10,.13,.18,1.1,'accent'], [0,.54,-.08,.07,.10,.07,.7,'light']
  ]],
  // 368: light guard tank with rotating turret.
  [368, [
    ...both(side=>[[side*.35,.06,0,.20,.17,.66,.95,'dark'],[side*.35,.30,0,.31,.045,.86,.9,'paint']]),
    [0,.12,0,.48,.20,.72,.92,'armor'], [0,.32,-.02,.62,.05,.62,.9,'dark'],
    [0,.37,-.04,.52,.17,.52,.80,'paint'], [0,.54,-.04,.34,.10,.34,.62,'armor'],
    [0,.42,.22,.32,.075,.12,.9,'light'], [0,.44,.38,.11,.09,.46,.95,'metal'], [0,.425,.60,.16,.12,.10,.95,'dark'],
    ...both(side=>[[side*.26,.45,-.10,.09,.20,.12,.7,'accent',undefined,{shift:[side*.06,-.04]}]])
  ]],
  // 415: moth with four wings and feelers.
  [415, [
    [0,.05,-.20,.13,.14,.34,.8,'dark'], [0,.09,-.05,.24,.17,.40,.8,'paint'], [0,.13,.22,.25,.18,.22,.8,'armor'],
    ...both(side=>[
      [side*.10,.17,.30,.14,.12,.12,.75,'light'],
      [side*.36,.19,.05,.56,.03,.34,.86,'paint',undefined,{shift:[side*.05,.06]}],
      [side*.29,.15,-.24,.40,.03,.27,.86,'accent',undefined,{shift:[side*.04,-.06]}],
      [side*.44,.222,.09,.15,.012,.15,1,'dark'], [side*.07,.30,.27,.025,.22,.025,.6,'metal',undefined,{shift:[side*.10,.14]}],
      [side*.17,.51,.41,.06,.04,.06,.8,'accent']
    ]), [0,.03,-.02,.12,.05,.20,1.2,'glow']
  ]],
  // 476: tall tripod with periscope eye.
  [476, [
    ...[[-.36,-.20],[.36,-.20],[0,.40]].flatMap(([x,z],leg)=>[
      [x,.015,z,.20,.06,.22,.7,'dark',leg], [x,.07,z,.09,.25,.10,1,'metal',leg,{shift:[-x*.22,-z*.22]}],
      [x*.78,.30,z*.78,.14,.08,.14,.9,'accent',leg], [x*.78,.37,z*.78,.11,.17,.12,1.1,'paint',leg,{shift:[-x*.38,-z*.38]}]
    ]),
    [0,.49,0,.38,.09,.38,1.45,'armor'], [0,.58,0,.55,.12,.55,.80,'paint'], [0,.70,0,.40,.05,.40,.6,'dark'],
    [0,.75,-.03,.10,.17,.10,1,'metal'], [0,.91,.02,.20,.15,.29,.88,'paint'], [0,.93,.17,.14,.11,.08,.9,'light']
  ]],
  // 512: deck pilot, slim with a tall forehead and sensor mast.
  [512, walker(.98,{chest:[.34,.24],limb:.09,head:[
    [0,.71,0,.10,.05,.10,1,'metal'], [0,.75,0,.24,.11,.24,1.15,'armor'], [0,.86,-.01,.28,.17,.28,.66,'paint'],
    [0,.80,.13,.24,.06,.07,.92,'light'], [.17,.84,-.02,.05,.10,.09,.9,'accent'], [.19,.94,-.02,.02,.17,.02,.8,'metal'], [.19,1.10,-.02,.05,.04,.05,.8,'light']
  ]})],
  // 612: lancer with crest, long lance and round shield.
  [612, walker(1.04,{chest:[.42,.27],limb:.11,head:[
    [0,.75,0,.13,.05,.13,1,'metal'], [0,.79,0,.27,.22,.28,.80,'armor'], [0,.89,.13,.26,.045,.06,.95,'light'],
    [0,.98,-.03,.05,.13,.34,.7,'accent'], [.33,.30,.26,.06,.06,.66,.9,'metal'], [.33,.29,.62,.11,.09,.14,.5,'light'],
    [-.36,.28,.15,.10,.36,.38,.9,'paint'], [-.42,.40,.15,.05,.13,.14,.8,'accent']
  ]})],
  // 614: young recruit with oversized round helmet and backpack.
  [614, walker(.90,{chest:[.40,.27],limb:.11,head:[
    [0,.64,0,.13,.04,.13,1,'metal'], ...ball(0,.83,0,.20,'paint'), [0,.78,.16,.29,.13,.10,.88,'dark'], ...eyes(.81,.18,.07,.075,.075),
    [0,.73,0,.42,.04,.42,1,'accent'], [0,.40,-.22,.32,.27,.18,.88,'accent'], [0,.67,-.24,.20,.05,.13,.8,'dark']
  ]})],
  // 640: four-wheeled workshop with dome and two tool arms.
  [640, [
    [0,.14,0,.50,.14,.74,.95,'dark'], [0,.28,0,.70,.07,.80,.92,'paint'],
    [0,.35,-.06,.54,.27,.50,1.02,'paint'], [0,.45,-.06,.58,.06,.54,1,'accent'], [0,.62,-.06,.50,.17,.46,.58,'armor'],
    [0,.64,.13,.30,.09,.11,.85,'light'], [-.13,.78,-.10,.04,.16,.04,.7,'metal'],
    ...both(side=>[[side*.35,.45,-.02,.14,.14,.18,.8,'armor'],[side*.35,.42,.21,.09,.09,.38,.9,'metal'],[side*.29,.41,.44,.05,.09,.16,.8,'accent'],[side*.41,.41,.44,.05,.09,.16,.8,'accent']])
  ]],
  // 683: two large wheels, upright body and binocular head.
  [683, [
    [0,.17,0,.44,.16,.34,.95,'dark'], [0,.10,-.31,.10,.14,.16,.9,'metal'], [0,.02,-.35,.09,.10,.13,.9,'dark'],
    [0,.33,0,.20,.08,.22,1,'metal'], [0,.40,0,.36,.26,.28,1.24,'paint'], [0,.46,.15,.18,.13,.07,.85,'accent'],
    [0,.66,-.03,.09,.13,.09,1,'metal'], ...both(side=>[[side*.11,.77,.02,.19,.17,.30,.92,'paint'],[side*.11,.79,.18,.14,.13,.07,.9,'light'],[side*.29,.53,0,.13,.13,.16,.75,'armor']]),
    [.30,.45,.24,.12,.11,.46,.92,'metal'], [.30,.44,.48,.15,.13,.09,.9,'dark'], [-.30,.42,.10,.09,.13,.24,.9,'metal']
  ]],
  // 729: heavy crawler with plough blade and twin cannon.
  [729, [
    ...both(side=>[[side*.40,.06,0,.22,.17,.66,.95,'dark'],[side*.40,.30,-.02,.35,.07,.90,.88,'paint']]),
    [0,.10,0,.56,.24,.82,.95,'armor'], [0,.04,.53,.98,.24,.07,.95,'metal',undefined,{shift:[0,-.05]}], [0,.12,.46,.70,.08,.12,1,'accent'],
    [0,.35,-.08,.66,.23,.60,.82,'paint'], [0,.58,-.12,.44,.13,.40,.72,'armor'], [0,.45,.23,.36,.07,.09,.9,'light'],
    ...both(side=>[[side*.24,.45,.27,.13,.12,.56,.95,'metal'],[side*.24,.44,.54,.17,.15,.10,.95,'dark'],[side*.21,.56,-.38,.10,.24,.10,.85,'dark']])
  ]],
  // 734: upright rescue pod with lit window and four fins.
  [734, [
    [0,.02,0,.22,.07,.22,1.6,'glow'], [0,.09,0,.36,.12,.36,1.5,'dark'], [0,.21,0,.54,.30,.50,1,'paint'], [0,.33,0,.57,.05,.53,1,'accent'],
    [0,.51,0,.54,.17,.50,.60,'paint'], [0,.68,0,.24,.06,.22,.6,'armor'], [0,.30,.235,.30,.27,.09,.86,'light'],
    ...both(side=>[-1,1].map(end=>[side*.27,.09,end*.24,.09,.27,.13,.55,'armor',undefined,{shift:[-side*.05,-end*.05]}]))
  ]],
  // 742: hunched giant with huge fists.
  [742, [...walker(1.10,{chest:[.58,.40],limb:.16,stance:.28,head:[
    [0,.74,.13,.25,.16,.25,.82,'armor'], [0,.80,.26,.22,.05,.06,.9,'light'], [0,.77,-.12,.62,.13,.32,.7,'paint'], [0,.60,-.28,.40,.25,.16,.85,'dark']
  ]}), ...both((side,index)=>[[side*.40,.17,.09,.29,.21,.33,.92,'accent',index+2],[side*.40,.72,0,.34,.09,.38,.65,'paint',index+2],[side*.40,.80,0,.08,.10,.08,.3,'metal',index+2]])]],
  // 821: planet with tilted ring and orbiting satellites.
  [821, [
    ...ball(0,.36,0,.30,'paint'), [0,.30,.26,.28,.13,.12,.85,'light'], [0,.62,0,.18,.06,.18,.6,'armor'], [0,.01,0,.16,.07,.16,1.6,'glow'],
    ...Array.from({length:12},(_,i)=>{
      const a = i*Math.PI/6;
      return [Math.sin(a)*.56,.345,Math.cos(a)*.56,.23,.035,.23,1,i%2 ? 'armor' : 'accent',undefined,{spin:[0,0,1.1]}];
    }),
    ...[0,2.1,4.2].flatMap(a=>[[Math.sin(a)*.56,.38,Math.cos(a)*.56,.13,.12,.13,.7,'light',undefined,{spin:[0,0,1.1]}]])
  ]],
  // 852: hooded wraith with folded blades.
  [852, [
    [0,.02,-.04,.66,.17,.58,.80,'dark'], [0,.19,-.04,.52,.26,.46,.78,'paint'], [0,.44,-.03,.52,.09,.38,.7,'armor'],
    [0,.52,.02,.30,.18,.30,.92,'dark'], [0,.56,-.06,.40,.25,.36,.42,'paint',undefined,{shift:[0,-.05]}], ...eyes(.60,.16,.07,.08,.045),
    ...both(side=>[[side*.32,.35,.03,.10,.12,.14,.8,'armor'],[side*.36,.14,.17,.06,.24,.13,1,'metal',undefined,{shift:[-side*.03,-.10]}],[side*.38,.05,.34,.035,.09,.44,.7,'light'],
      [side*.24,0,-.18,.12,.12,.16,1.4,'dark',undefined,{shift:[-side*.06,.06]}]])
  ]],
  // 910: engineer with four arms and a crane light.
  [910, [...walker(1.04,{chest:[.44,.30],limb:.12,head:[
    [0,.75,0,.13,.05,.13,1,'metal'], [0,.79,0,.34,.17,.27,.94,'paint'], [0,.96,0,.38,.06,.33,.7,'accent'], [0,.84,.14,.26,.08,.07,.9,'light'], [0,.79,-.02,.40,.05,.10,1,'dark']
  ]}), [0,.45,-.26,.34,.33,.20,.9,'dark'], ...both(side=>[
    [side*.21,.72,-.28,.09,.24,.10,.9,'metal',undefined,{shift:[side*.14,.04]}], [side*.36,.93,-.18,.13,.10,.16,.85,'armor'],
    [side*.37,.93,.05,.08,.08,.40,.85,'metal'], [side*.37,.90,.29,.18,.14,.12,.7,side<0 ? 'accent' : 'light']
  ])]],
  // 999: command cyborg with horned helm, mantle and arm cannon.
  [999, [...walker(1.20,{chest:[.54,.36],limb:.14,head:[
    [0,.86,0,.17,.06,.17,1,'metal'], [0,.91,.01,.32,.13,.32,1.05,'armor'], [0,1.04,-.01,.34,.15,.33,.66,'paint'], [0,.99,.16,.30,.055,.08,.94,'light'],
    [0,1.13,-.02,.06,.15,.30,.5,'accent'], ...both(side=>[[side*.20,1.00,-.02,.10,.09,.12,.8,'metal'],[side*.25,1.05,-.02,.07,.24,.07,.25,'accent',undefined,{shift:[side*.10,.05]}]])
  ]}), ...both((side,index)=>[[side*.39,.78,-.02,.36,.12,.42,.62,'paint',index+2],[side*.41,.87,-.04,.09,.14,.12,.3,'accent',index+2]]),
    [0,.22,-.25,.62,.56,.08,.86,'accent',undefined,{shift:[0,.07]}], [.37,.30,.27,.22,.20,.46,.9,'armor',3], [.37,.33,.52,.16,.14,.12,.9,'dark',3], [.37,.36,.58,.10,.08,.04,.9,'light',3]
  ]]
];

// Leading parts that belong to the undercarriage. They follow the driving direction, the rest follows the aim.
const chassisParts = new Map([[296,3],[368,6],[640,2],[683,3],[729,7]]);

// Limb rig: pivot height, pivot Z, foot Z, half foot depth, swing, phase offset, arm.
const legPair = (h,limb,swing,arm) => [
  ...[0,Math.PI].map(phase=>[.08+.33*h,0,.05,limb*1.15,swing,phase]),
  ...[Math.PI,0].map(phase=>[.63*h,0,0,0,arm,phase,true])
];
const droidLegRigs = new Map([
  [512,legPair(.98,.09,.40,.34)], [612,legPair(1.04,.11,.36,.10)], [614,legPair(.90,.11,.42,.40)],
  [742,legPair(1.10,.16,.30,.26)], [910,legPair(1.04,.12,.34,.26)], [999,legPair(1.20,.14,.36,.12)],
  [476,[[.54,-.1,-.20,.11,.20,0],[.54,-.1,-.20,.11,.20,2.1],[.54,.1,.40,.11,.20,4.2]]]
]);

// Wheel mounts use the lateral axle as their rotation axis: X, axle height, Z, radius, width.
const wheelMounts = new Map([
  [296,[[0,.23,0,.215,.17]]],
  [640,both(side=>[-.27,.27].map(z=>[side*.38,.165,z,.15,.18]))],
  [683,both(side=>[[side*.33,.25,0,.235,.15]])]
]);
const trackMounts = new Map([[368,.35],[729,.40]]);

const rollingLevels = new Set([...wheelMounts.keys(),...trackMounts.keys()]);
const rolls = body => rollingLevels.has(levelOf(body).level);

const accentColors = {
  1:'#f4fffb', 123:'#ffd479', 145:'#fff0c9', 207:'#e8574f', 296:'#c58a55', 302:'#4b5a66', 368:'#ffe08a', 415:'#7d4fb0',
  476:'#ff9d5c', 512:'#f7d774', 612:'#e2574c', 614:'#5a7fae', 640:'#ffc94f', 683:'#7a4a2c', 729:'#ff8a3c', 734:'#ff8f7a',
  742:'#f2c14e', 821:'#6fd3e8', 852:'#62e0c0', 910:'#4f86c6', 999:'#ffd36b'
};
