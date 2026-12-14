// Local landmarks turn the route names into visual navigation cues. The
// colour script stays within the time of day of the parent championship.
import * as T from "./vendor/three.module.js";
const sides=[-1,1], ink=0x314453, cream=0xffefd5, timber=0x7a4231, ochre=0xd5994e;
const waterfront={
  candy:[-1],pier:[1,-1],beacon:[-1],sorbet:[1,-1],quay:[-1,1],gantry:[1],drydock:[-1],
  canal:[-1,1],brook:[1],fjord:[-1,1]
};
export const waterLanes=id=>waterfront[id]||[];
const skies={
  pier:["#ffcfad","#de82ac","#8a76bd"],beacon:["#ffcd92","#ed8167","#a85e91"],
  sorbet:["#fff1c6","#fea69e","#b375da"],orchard:["#ffe2b4","#a6d5e3","#71aaa2"],
  clover:["#e4f4c9","#a7d6e5","#3b97e5"],terrace:["#ffefad","#acd6db","#6592e7"],
  fjord:["#bacfeb","#9aafdd","#665a9e"],icecanyon:["#bbfff3","#7bcbec","#4263a5"],
  firn:["#ecdcfa","#b7ceff","#6c80d0"],redrock:["#ffae76","#ee845a","#975576"],
  wadi:["#ffd8a2","#f2af75","#977791"],dune:["#ffe2b3","#e9b899","#75a4c3"],
  canal:["#f7dec3","#fa9f88","#b38ca8"],belfry:["#ffce95","#dc7f79","#83558d"],
  citadel:["#ffbb91","#d96961","#613964"],brook:["#d4efd4","#9ccbc1","#5ca3af"],
  ridge:["#e0dec3","#add1c9","#7eaaaa"],cloudpass:["#dee8cb","#b4cfca","#6676a2"],
  quay:["#f1ebc4","#96d0e4","#4c87b4"],gantry:["#fbca8f","#e49d79","#ac7892"],
  freight:["#d4dbc5","#88b7b7","#688898"],drydock:["#f8c3b0","#b48790","#645487"],
  ladder:["#43389a","#16428a","#071641"],observatory:["#6f447c","#40306f","#100e3c"],
  luna:["#718ab7","#3b4c82","#101738"],relaymoon:["#c6709b","#663a76","#20133a"],
  comets:["#396987","#153c6e","#12143a"],eventide:["#ad5248","#632d51","#1b1237"],
  shaft:["#b8c4b8","#70a7a4","#667795"],geode:["#a37fb4","#73538f","#3f365f"],
  furnace:["#ef8460","#bc5946","#743856"],bottom:["#6676a2","#445673","#262339"],
  rays:["#177dab","#1b95c9","#60c8da"],tide:["#4d84b9","#3876a6","#67b6df"],
  kelp:["#2b907d","#22a691","#63c4ab"],trench:["#19416c","#194979","#2477a2"],
  zenith:["#45578a","#1d456b","#062144"],eclipse:["#82385d","#501d4f","#160d34"]
};
// In the expansion worlds the safety rails echo the landmark colour.
// Keep the driving surface and the luminous pickups legible in all variants.
const accents={
  luna:0xb5e9fb,relaymoon:0xff91a7,comets:0xaaaffd,eventide:0xffc057,
  shaft:0x5ed8d4,geode:0xd698ee,furnace:0xff7431,bottom:0x6dd6ff,
  rays:0xb8b6ff,tide:0xffbc59,kelp:0xffe38a,trench:0x7de5f6
};
export function routeSky(base,id) {
  const colours=skies[id];
  if(!colours)return base;
  const [horizon,middle,zenith]=colours;
  const tint=new T.Color(horizon), accent=accents[id];
  const blend=(x,k)=>new T.Color(x).lerp(tint,k).getHex();
  const district=accent?{
    curb:accent,rail:[accent,base.rail[1]],
    hemi:[blend(base.hemi[0],.24),blend(base.hemi[1],.26),base.hemi[2]],
    ...(base.name==="mine"?{cloud:[middle,zenith,4]}:{}),
    ...(base.ranges?{ranges:base.ranges.map(col=>blend(col,.69))}:{}),
  }:{};
  return {...base,...district,
    sky:[[-6,horizon],[0,horizon],[10,middle],[30,zenith],[70,base.sky.at(-1)[1]]],
    fog:[blend(base.fog[0],accent?.82:.46),...base.fog.slice(1)],
    sun:{...base.sun,colour:blend(base.sun.colour,.24)},
  };
}

export function canalTexture(ctx,w,h,rng,theme) {
  const edge=ctx.createLinearGradient(0,0,w,0);
  const tint=theme===7?"#569596":theme===6?"#52998a":theme===3?"#608fbd":theme===1?"#4fb4b3":"#337a94";
  edge.addColorStop(0,"#9be1dd");edge.addColorStop(.11,tint);
  edge.addColorStop(.76,tint);edge.addColorStop(1,"#95cada");
  ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
  for(let i=0;i<245;i++) {
    ctx.fillStyle=i%3?"rgba(208,251,248,.37)":"rgba(24,51,96,.18)";
    const x=rng()*w,y=rng()*h;
    ctx.fillRect(x,y,1+rng()*3,2+rng()*29);
    if(i%11===0)ctx.fillRect(x+4,y-11,2,9);
  }
}

export function routeDecor({track,decor,clearOf,rng,box,ball,form,beam,hoop,lit,animate,groupAt,plot,reserve,lantern,eaves,awning,V}) {
  const {id,theme}=track.config, L=track.length, half=track.width/2;
  function harbour() {
    const winter=theme===3, orient=theme===1 || theme===5;
    for(const side of waterLanes(id))for(let j=0;j<(winter?28:15);j++){
      const d=(.048+.9*(j+.22)/(winter?28:15))*L;
      if(Math.abs(track.curvature(d))>.032)continue;
      const s=track.sample(d,side*(half+7.14));
      if(clearOf(s.p.x,s.p.z)<half+4.9)continue;
      const g=groupAt(decor,s.p.x,s.p.y,s.p.z);
      g.rotation.set(-Math.asin(s.t.y),s.yaw,0,"YXZ");
      reserve(s.p,3.7);
      if(winter) {
        const radius=1.2+rng()*1.48;
        form(g,0x83cbe4,0,.06,0,radius,.95,1.43*radius,.92,7);
        form(g,0xebf9fc,0,.55,0,radius*.92,.38,1.33*radius,.92,7);
        if(j%3===0)form(g,0xb9e6f2,.41,2.11,-.7,1.46,3.8,1.49,.19,5).rotation.z=.19;
        continue;
      }
      if((j+side)%3===0) {
        if(!orient) {
          const c=theme===7?0xab4432:0x9f592e;
          form(g,timber,0,.44,0,1.32,.91,4,1.2,8);
          box(g,c,[0,1.26,-.26],[2.48,1.12,4.39]);
          for(const x of sides)for(const z of [-1.52,0,1.52])box(g,cream,[x*1.24,1.33,z],[.088,.58,1.12]);
          for(const x of sides)box(g,0x3c6960,[x*.82,2.36,-.21],[1.93,.21,5.35]).rotation.z=-x*.48;
          for(const x of sides)lantern(g,x,1.68,2.21,c);
        } else {
          const c=[0xe94d3d,0xffad3f,0x48b8b4][Math.floor(j/3)%3];
          form(g,ink,0,.59,0,1.66,1.41,4.32,1.17,8);
          form(g,c,0,1.09,0,1.93,.38,4.91,1.02,8);
          box(g,cream,[0,1.84,-.36],[2.63,1.35,4.65]);
          box(g,0x457486,[0,2.21,-.36],[2.74,.63,4.72]);
          box(g,c,[0,2.64,-.36],[3.1,.23,4.89]);
          form(g,ink,0,3.46,-1.42,.32,1.72,.32);
          form(g,cream,0,4.03,-1.42,.35,.29,.35);
          if(theme===1) {
            box(g,cream,[0,4.54,1.52],[.12,6.46,.12]);
            for(const k of sides)form(g,k===1?c:cream,k*.91,5.21,1.5,1.14,4.9,.25,.015,4).rotation.z=k*.3;
          }
        }
      } else {
        for(const k of sides) {
          if(orient) {
            form(g,j%2?0xcf5542:0xfdb44e,k,.52,0,.42,1.19,.42,.72);
            form(g,cream,k,.72,0,.42,.23,.42);
          } else {
            form(g,0x66a66a,k,.12,k*.6,.81,.094,1.45);
            ball(g,0xfba0a0,[k,.41,k*.6],[.33,.32,.33]);
          }
        }
      }
    }
  }
  function clock(g) {
    box(g,0x8b5144,[0,6.6,0],[8.03,20,8.09]);
    for (const y of [2,9,16.1]) {
      box(g,0xb7804e,[0,y,0],[8.74,.61,8.75]);
      eaves(g,y+.37,6.3,0x3d5868);
    }
    for(let side=0;side<4;side++) {
      const wall=groupAt(g,0,0,0);wall.rotation.y=side*Math.PI/2;
      for(const x of [-2.4,0,2.4])box(wall,0xfbc373,[x,6.52,4.06],[1.16,2.78,.24]);
      const face=groupAt(wall,0,13.31,4.2);
      form(face,cream,0,0,0,2.42,.24,2.42,1,24).rotation.x=Math.PI/2;
      hoop(face,0xce9442,[0,0,.19],2.43,.21);
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6;
        box(face,ink,[Math.sin(a)*2.07,Math.cos(a)*2.07,.13],[.18,.34,.09]).rotation.z=-a;
      }
      beam(face,ink,V(0,0,.28),V(1,1.43,.28),.21);
      beam(face,ink,V(0,0,.28),V(-.81,.59,.28),.29);
      ball(face,0x9c4633,[0,0,.44],[.22,.22,.13]);
    }
    form(g,0x30616b,0,19.6,0,5,4.31,5,.12,4);
    form(g,ochre,0,22.76,0,.41,3.65,.41,.1);
  }
  function fortress(g,i) {
    box(g,0x866f68,[0,4.43,0],[12.6,16,9.5]);
    for(const h of [1.42,9.48,12])box(g,0xb19177,[0,h,0],[13.28,.72,10.4]);
    for(let j=-3;j<=3;j++) {
      box(g,0x83685b,[j*1.89,12.93,4.51],[1.15,1.45,.95]);
      box(g,0x4e4245,[j*1.89,8,4.77],[.46,1.18,.18]);
    }
    for (const x of sides) {
      box(g,0xad3025,[x*4.59,6.43,5.11],[1.89,6.76,.28]);
      box(g,0xffc46a,[x*4.59,7,5.29],[1.13,1.13,.08]).rotation.z=.785;
      box(g,0x3a4045,[x*4,16.48,1.08],[.18,8.91,.18]);
      box(g,0xd4442b,[x*4+1.18,19.56,1.08],[2.35,2.87,.17]);
    }
    form(g,ink,0,13.86,0,1.49,2.86,1.49,1.34,8);
    const fire=new T.Group();
    for(let j=0;j<7;j++) {
      const a=j*2*Math.PI/7;
      form(fire,j%2?lit(0xffdc68):0xff6939,1.11*Math.cos(a),.94,1.11*Math.sin(a),.93,j%2?3.49:4.76,.92,.02,6).rotation.z=.38*Math.cos(a);
    }
    animate(g,fire,0,15.1,0,(m,t)=>m.scale.y=1+.09*Math.sin(t*5+i)+.05*Math.cos(t*7));
  }
  function cliffs() {
    const ice=theme===3;
    const tints=ice?[0x80b3d1,0xb6d4ef,0xa8e4f6,0xf1fbff]:
      id==="wadi"?[0xbf6748,0xda9765,0xeab275,0xc77047]:[0x843f39,0xb55140,0xcd6b4a,0xf29965];
    for(let j=0;j<66;j++) {
      const d=L*(.045+.91*(j+.4)/66);
      if(Math.cos(d*.036)<-.49)continue;
      for(const side of sides) {
        const size=.7+.6*rng(), radius=size*(id==="wadi"?3.34:5.72);
        const g=plot(d,side,radius+5+rng()*3,radius,.8);
        if(!g)continue;
        const h=(ice?14:8)+rng()*15;
        if(ice) {
          for(let k=-1;k<=1;k++) {
            const rise=h*(k?.69:1);
            const slab=form(g,tints[(k+1)%3],k*radius*.52,rise*.44,0,radius*.58,rise*1.2,radius*.64,.31,5);
            slab.rotation.z=-k*.19;
            form(g,tints[3],k*radius*.52-k*rise*.095,rise,0,radius*.24,1.36,radius*.28,.76,5);
          }
        } else {
          for(let k=0;k<4;k++){
            const neck=(id==="wadi"?[1,.67,.56,.88]:[1,.92,.81,.73])[k];
            form(g,tints[k],.29*k,h*(k*.25+.073)-.81,.09*k,radius*neck,h*.30,radius*.89*neck,.92,7);
          }
        }
      }
    }
  }
  function observatory(g,i) {
    form(g,0xc9cec8,0,4.68,0,5.85,15.46,5.85,.93,10);
    for(const y of [4.6,9.1,11.1])form(g,y===9.1?0xee6441:ink,0,y,0,6,.67,6);
    const head=new T.Group();
    form(head,ink,0,1.46,0,1.43,3.8,1.43,.76);
    const dish=groupAt(head,0,3.96,0);
    dish.rotation.x=.71;
    form(dish,0xdbeaff,0,0,0,1.96,2.7,1.96,3,20);
    form(dish,0x8da9c4,0,1.39,0,5.64,.14,5.64,1,20);
    for (let j=0;j<3;j++){
      const a=j*2*Math.PI/3;
      beam(dish,ink,V(4.57*Math.cos(a),1.44,4.57*Math.sin(a)),V(0,4.78,0),.18);
    }
    ball(dish,0xff9158,[0,4.78,0],[.63,.63,.63]);
    animate(g,head,0,12.29,0,(m,t)=>m.rotation.y=.68*Math.sin(t*.34+i));
  }
  function trellis(g,i) {
    if (id==="clover") {
      box(g,0xae483a,[0,2.04,0],[10.4,8.74,8.93]);
      for(const s of sides){
        box(g,0xf4dcad,[s*4.86,3.27,4.54],[.4,6.4,.25]);
        box(g,timber,[0,2.81,4.57],[5.8,5.56,.19]);
        box(g,cream,[0,2.81,4.85],[.27,7.61,.26]).rotation.z=s*.821;
        box(g,ink,[s*2.99,7.7,0],[6.99,.77,10.15]).rotation.z=-s*.49;
      }
      box(g,0xbc5a45,[0,6.56,0],[6.48,2.65,8.93]);
      form(g,0xffebb9,8,5.17,0,2.25,15,2.25);
      ball(g,0x638299,[8,12.49,0],[2.45,2.1,2.45]);
      for(const m of [-1,0,1])form(g,0xf0b44e,5.82+m*2.53,1.21,5.33,1.38,2.13,1.38,1,12).rotation.x=Math.PI/2;
    } else {
      for(let step=0;step<4;step++) {
        const y=step*2.16,z=-step*3.25;
        box(g,0xb8865b,[0,y-1.77,z],[16.12,5.32,3.52]);
        box(g,step%2?0x729e35:0x84af46,[0,y+1.03,z],[16.25,.39,3.65]);
        for(let j=0;j<11;j++) {
          const x=j*1.46-7.24;
          box(g,0x679044,[x,y+1.48,z],[.09,1.5,.11]);
          ball(g,[0xe97e48,0xffc357,0xf7e2d2,0xe78787][step],[x,y+2.07,z],[.49,.52,.63]);
        }
      }
    }
  }
  function millHouse(g,i) {
    // The market colonnade has a different awning and produce on each bay.
    for(const x of [-3.8,3.8])box(g,timber,[x,1.72,0],[.29,7.26,.28]);
    awning(g,[0x398e83,0xd99631,0xb94a30][i%3],4.68,.28,8.67,9);
    box(g,0xb2764d,[0,.16,.4],[7.88,2.94,2.37]);
    box(g,timber,[0,1.84,1.51],[8.1,.53,.34]);
    for(let j=0;j<3;j++) {
      const x=(j-1)*2.49;
      box(g,ochre,[x,1.89,.4],[2.34,.31,2.6]);
      for(let k=-1;k<=1;k++)
        ball(g,[0xf4993b,0xd65336,0x739540][(i+j)%3],[x+k*.72,2.36,.96],[.42,.46,.53]);
    }
    lantern(g,-3.56,3.69,1.41,0xdd4235);
  }
  function crossingStars() {
    for(let i=0;i<3;i++) {
      const d=L*(.162+i*.347);
      for(let k=0;k<5;k++){
        const s=track.sample(d+k*10.38),g=groupAt(decor,s.p.x,s.p.y+.38,s.p.z);
        g.rotation.y=s.yaw;
        const c=[0x599acc,0x947ce0,0x75cdd1][(i+k)%3];
        for(const side of sides) {
          const x=side*(half+3.54);
          const rise=10.77+k*.46;
          box(g,0x4b568e,[x,rise/2-1,0],[.77,rise+2,.86]);
          box(g,c,[x,rise*.58,-.46],[.32,rise*.64,.1]);
          const end=side*(1.76+(4-k)*.69);
          beam(g,0x586896,V(x,rise,0),V(end,rise-2.12,0),.61,.96);
          beam(g,lit(c),V(x,rise-.31,-.55),V(end,rise-2.43,-.55),.104);
        }
      }
    }
  }
  function grove() {
    for(let i=0;i<52;i++) {
      const d=L*(.04+.91*i/52);
      if(Math.sin(d*.023) < -.31)continue;
      const side=i%2?1:-1,s=track.sample(d,side*(half+5.6));
      const g=groupAt(decor,s.p.x,s.p.y-.84,s.p.z);
      g.rotation.y=s.yaw;
      for(let k=0;k<3;k++){
        const height=15+rng()*13;
        const f=groupAt(g,(k-1)*1.2,0,k*.94);
        f.rotation.z=-side*(.15+.19*rng());
        form(f,0x467359,0,height*.5,0,.27,height+1.6,.27,.51,7);
        for(const j of [1,2,3,4]){
          const y=height*j*.21;
          form(f,0x98b667,0,y,0,.31,.21,.31,1,7);
          if(j>=2){
            const b=ball(f,j%2?0x6c9150:0x4f835c,[.53*side,y+.51,0],[1.82,.44,.95]);
            b.rotation.z=side*.32;
          }
        }
      }
    }
  }
  harbour();
  if(["icecanyon","wadi","redrock"].includes(id))cliffs();
  if(id==="ladder")crossingStars();
  if(id==="ridge" || id==="cloudpass")grove();
  const landmark={
    belfry:clock,citadel:fortress,market:millHouse,
    firn:observatory,zenith:observatory,clover:trellis,terrace:trellis,
  }[id];
  if(landmark) {
    const count=id==="market"?22:landmark===trellis?9:id==="citadel"?8:5;
    const radius=id==="market"?5:landmark===trellis?11:8;
    for(let i=0;i<count;i++) {
      const d=(.122+.781*i/count)*L, side=Math.sign(track.curvature(d-22))||1;
      const g=plot(d,side,radius+5,radius,2.27)||plot(d,-side,radius+5,radius,2.27);
      if(g)landmark(g,i);
    }
  }
}
