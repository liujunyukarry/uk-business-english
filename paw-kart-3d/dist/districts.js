import { routeDecor, waterLanes } from "./routes.js?v=cece38c6";
import { clump } from "./verdure.js?v=cece38c6";
// Circuit-side villages, trade routes and crossing structures. Static pieces
// go through the same per-tile colour batch as the trees and safety rails.
import * as T from "./vendor/three.module.js";
const TAU=2*Math.PI;
const cream=0xfff1cc, ink=0x354257, timber=0x81463c, tile=0x30505b;
const pair=[-1,1];
function groupAt(parent,x,y,z) {
  const g=new T.Group();
  g.position.set(x,y,z);parent.add(g);return g;
}
const profiles = [
  [0xb44f41,0x5d8099,0xde794a,0x547f51], [0xf77f9f,0x7cd5c1,0xffb365,0xba7be1],
  [0x85d4fa,0xa998fc,0xf6a0c1,0x88f7e3], [0xd34e46,0x328393,0xe7894b,0x396194],
  [0x268689,0xcd5346,0x406e95,0xf19e41], [0x2a7889,0xca583e,0xe7a138,0x46617e],
  [0x638455,0x78a24a,0x3f8659,0x90b548], [0xc13f2c,0xd8a339,0x2b8488,0xa6454d]
];
export function districtScenery({track,group,decor,moving,clearOf,rng,box,ball,mat,neon,staticBatch,compatibility,springs,landmark,footing=()=>{},shape,bamboo}) {
  const {theme,id}=track.config, half=track.width/2, length=track.length;
  const variant=track.index, colors=profiles[theme];
  const accent=i=>colors[(variant+i)%colors.length];
  const blocked=[], shores=waterLanes(id);
  const space=(p,r)=>blocked.every(q=>(p.x-q.x)**2+(p.z-q.z)**2>(q.r+r)**2);
  const reserve=(p,r)=>blocked.push({x:p.x,z:p.z,r});
  const lit=c=>compatibility?c:neon(c,1.02);
  const geo=new Map();
  function form(g,c,x,y,z,sx,sy,sz,taper=1,n=10) {
    const key=taper*1000+n;
    if (!geo.has(key)) geo.set(key,new T.CylinderGeometry(taper,1,1,n,1,false,Math.PI/n));
    const m=new T.Mesh(geo.get(key),typeof c==="number"?mat(c):c);
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);
    m.castShadow=m.receiveShadow=true;
    g.add(m);return m;
  }
  function beam(g,c,a,b,w,depth=w) {
    const dir=new T.Vector3().subVectors(b,a),mid=a.clone().lerp(b,.5);
    const m=box(g,c,mid.toArray(),[w,dir.length()+.028,depth]);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return m;
  }
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  function hoop(g,c,p,r,w,steps=28) {
    const m=new T.Mesh(new T.TorusGeometry(r,w,5,steps),typeof c==="number"?mat(c):c);
    m.position.set(...p);g.add(m);return m;
  }
  function animate(root,parts,x,y,z,move) {
    root.updateWorldMatrix(true,false);
    const m=staticBatch(parts,false);
    const pivot=new T.Group();
    pivot.position.copy(root.localToWorld(V(x,y,z)));pivot.quaternion.copy(root.getWorldQuaternion(new T.Quaternion()));
    pivot.scale.copy(root.getWorldScale(new T.Vector3()));
    pivot.add(m);group.add(pivot);
    const run=t=>move(m,t);
    run(0);moving.push({type:"scenic",run});
  }
  // Facing +Z in local coordinates. Layers of lintels, shutters, fabric and
  // sill shadows give the facades depth even when real-time shadows are off.
  function awning(g,c,y,z,width,count=7) {
    const w=width/count;
    for(let i=0;i<count;i++){
      const x=(i+.5)*w-width/2, hue=i%2?cream:c;
      box(g,hue,[x,y,z],[w+.012,.16,2.4]).rotation.x=.29;
      box(g,hue,[x,y-.52,z+1.12],[w+.012,.38,.12]);
    }
  }
  function window(g,x,y,z,w,h,c,frame) {
    box(g,frame,[x,y,z],[w+.26,h+.24,.21]);
    box(g,c,[x,y,z+.113],[w,h,.096]);
    box(g,frame,[x,y,z+.18],[.11,h,.08]);
    box(g,frame,[x,y-h*.5-.16,z+.14],[w+.48,.16,.38]);
  }
  function cottage(g,i,snow) {
    const red=accent(i),wood=snow?0x68443e:0x935336;
    const wall=snow?0xd09a6e:[0xffe4ac,0xf3d4aa,0xe6eff0][i%3];
    box(g,wall,[0,1.75,0],[9,9.6,7]);
    box(g,wood,[0,.39,0],[9.4,1.6,7.4]);
    for (const x of [-4.4,4.4]) box(g,wood,[x,3.47,3.52],[.28,6.5,.21]);
    for(const x of [-2.9,0,2.9]) window(g,x,5,3.54,1.46,1.64,snow?0xffc975:0x428499,wood);
    box(g,wood,[0,3.55,0],[9.7,.35,8.1]);
    box(g,red,[0,1.88,3.58],[2,3.6,.33]);
    for (const x of [-2.91,2.91]) window(g,x,1.94,3.58,1.95,1.6,0x435c65,cream);
    for (const s of pair) {
      box(g,snow?0xf1f8ff:red,[0,7.87,s*2.1],[10.45,.67,5.43]).rotation.x=s*.56;
      box(g,snow?red:wood,[0,7.46,s*2.1],[10.55,.2,5.48]).rotation.x=s*.56;
    }
    box(g,wood,[0,6.95,0],[8.9,2,4.5]);
    box(g,0xaa6550,[-2.94,8.71,-.64],[1.25,3.3,1.2]);
    box(g,snow?0xfbfcff:cream,[-2.94,10.34,-.64],[1.61,.48,1.46]);
    if(snow){
      for (let j=-4;j<=4;j++) box(g,red,[j,3.99,4.06],[.25,1.07,.22]);
      box(g,red,[0,4.52,4.06],[9.3,.21,.34]);
    } else awning(g,red,3.23,4.45,8.7);
  }
  function patisserie(g,i) {
    const c=accent(i),fruit=accent(i+1);
    form(g,0xd69870,0,1,0,5.1,8,5.1,.95,12);
    for(const y of [1.3,4.36]) form(g,cream,0,y,0,5.17,.76,5.17,1,12);
    form(g,c,0,5.24,0,5.7,1.13,5.7,.86,12);
    form(g,cream,0,6.14,0,4.83,.95,4.83,.70,12);
    for(let j=0;j<10;j++) {
      const a=j*TAU/10;
      ball(g,cream,[4.63*Math.sin(a),4.64,4.63*Math.cos(a)],[1.05,.75+(j%2)*.54,1.02]);
    }
    ball(g,fruit,[0,6.11,0],[3.76,2.77,3.76]);
    ball(g,0xd93959,[0,9,0],[1.05,1.06,1.08]);
    form(g,0x739667,.41,10,0,.11,1.65,.11).rotation.z=-.5;
    for(const x of [-2.7,0,2.7]){
      const s=groupAt(g,x,0,x===0?4.95:4.06);
      s.rotation.y=x*.20;
      window(s,0,2.38,0,1.89,2.35,0x66455f,cream);
    }
  }
  function beacon(g,i) {
    const c=accent(i),light=lit(c),h=11+((i*13+variant)%19);
    const shell=i%2?0x43537c:0x505287;
    form(g,shell,0,(h-4)/2,0,5.32,h+4,5.32,.77,8);
    for(let j=0;j<3;j++) {
      const y=h-1-j*3.4,r=4.56+j*.29;
      form(g,0x222b4e,0,y,0,r,.97,r,1,8);
      form(g,j?c:light,0,y+.61,0,r,.23,r,1,8);
    }
    form(g,0x282953,0,h+.22,0,4.52,.91,4.52,.63,8);
    if(i%3) {
      form(g,0x6572ac,0,h+1.48,0,2.41,3,2.41,.52,8);
      form(g,c,0,h+4,0,.24,4.82,.24,.15,6);
      ball(g,light,[0,h+6.35,0],[.36,.37,.36]);
    } else {
      ball(g,0x95acd8,[0,h+.36,0],[3.64,3.78,3.64]);
      hoop(g,light,[0,h+1.51,0],4.28,.135).rotation.x=1.24;
    }
    for (const side of pair) box(g,c,[side*3.08,h*.42,3.48],[.22,h*.68,.26]);
    // Rooms with somebody in, wound up the tower floor by floor, between the bands.
    if(!compatibility) for(let y=1.4,k=0;y<h-4.6;y+=1.55,k++) for(let j=0;j<8;j++) {
      if((j*5+k*3+i*7)%8>2||[4.3,7.7].some(band=>Math.abs(h-band-y)<.95)) continue;
      const a=j*TAU/8+Math.PI/8, r=5.32*(1-.23*(y+2)/(h+4))*.93;
      box(g,lit((j+k)%5?0xffd991:0x9fe9ff),[Math.sin(a)*r,y,Math.cos(a)*r],[1.02,.66,.2]).rotation.y=a;
    }
  }
  function medina(g,i) {
    const c=accent(i),sand=i%2?0xe6a56a:0xecc48f;
    box(g,sand,[0,2.43,0],[10.4,11,8.2]);
    for (const y of [1.1,7.1,8]) box(g,y===7.1?c:0xb86b47,[0,y,0],[10.92,.52,8.7]);
    for(const x of [-3.7,0,3.7]) {
      box(g,0x814c3d,[x,3.02,4.1],[2.27,3.73,.32]);
      form(g,0x814c3d,x,4.9,4.1,1.17,.36,1.14,1,10).rotation.x=Math.PI/2;
      box(g,0xf6d091,[x-1.62,3.67,4.28],[.42,6.54,.48]);
    }
    for(let x=-4.5;x<5;x+=1.82)box(g,sand,[x,8.68,4],[.91,1.05,.86]);
    if(i%2) {
      form(g,sand,0,9.14,0,3.76,2.6,3.76,1,8);
      ball(g,c,[0,10.4,0],[3.69,3.54,3.69]);
      form(g,0xffd26e,0,14.28,0,.35,2.65,.35,.12,8);
    } else awning(g,c,5.8,5.18,10.6);
  }
  function containers(g,i) {
    const h=i%3+2;
    box(g,0x696d68,[0,-1.35,0],[13.2,4,7.5]);
    for (let j=0;j<h;j++) {
      const y=2.23+3.15*j, x=j%2*.47;
      box(g,accent(i+j),[x,y,0],[11.34,3.14,5.87]);
      for(let k=0;k<9;k++) box(g,accent(i+j),[x-5.42+k*1.35,y,2.96],[.22,2.73,.24]);
      box(g,0x4c5964,[x,y-1.42,0],[11.57,.24,6.14]);
      for (const side of pair) box(g,0xe1cdb1,[x+side*5.65,y,2.94],[.14,2.93,.19]);
      box(g,cream,[x+3.37,y+.33,3.09],[1.16,.78,.06]);
    }
  }
  function lantern(g,x,y,z,c) {
    form(g,0xf7bd62,x,y,z,.36,1.45,.36,1,8);
    ball(g,c,[x,y,z],[.63,.69,.63]);
    form(g,0xffc261,x,y-.94,z,.079,.52,.079);
  }
  function eaves(g,y,r,c) {
    form(g,c,0,y+.68,0,r*1.42,1.52,r*1.22,.56,4);
    form(g,0xe2af65,0,y-.15,0,r*1.42,.24,r*1.22,1,4);
    for(const s of pair){
      box(g,c,[0,y,s*r*.862],[r*2.07,.39,.28]);
      for(const j of pair) box(g,c,[j*r,y+.22,s*r*.862],[1.22,.31,.3]).rotation.z=j*.46;
    }
  }
  function pavilion(g,i,floors) {
    const grove=theme===6,wood=grove?0x735245:0x9a3830, roof=grove?0x42685d:tile;
    const base=grove?0xb4af91:0x997564;
    box(g,base,[0,-.77,0],[10.5,5.7,8.48]);
    for(let j=0;j<floors;j++) {
      const y=1.6+j*4.44,r=4.98-j*.42;
      box(g,wood,[0,y+1.83,0],[r*1.89,4.35,r*1.45]);
      for(const s of pair){
        box(g,0xf2d6a3,[s*r*.399,y+1.98,r*.728],[r*.66,2.22,.16]);
        for(const u of [-1,0,1]) box(g,wood,[s*r*.399+u*r*.192,y+1.98,r*.748],[.13,2.5,.18]);
        box(g,wood,[s*r*.9,y+1.74,r*.775],[.39,4.08,.48]);
        if(!grove || !j)lantern(g,s*r*.91,y+2.53,r*.94,grove?0xffbb5c:0xee4637);
      }
      box(g,wood,[0,y+2.33,r*.764],[r*1.66,.14,.1]);
      eaves(g,y+3.88,r+1.16,roof);
    }
    form(g,roof,0,1.83+floors*4.44,0,5.25,2.38,4.51,.19,4);
    box(g,0xcc9859,[0,3.03+floors*4.44,0],[4.89,.33,.51]);
    if(!grove && floors<3) awning(g,accent(i),2.78,5.16,8.8);
  }
  function wheel(g,i,water=false) {
    const accentColor=water?0xc9884b:accent(i), y=water?5.16:13.3, r=water?4.74:11.25;
    const support=water?timber:0xa9546b;
    for(const s of pair)beam(g,support,V(s*r*.6,-2.5,-.85),V(0,y,-.85),.96);
    const rotor=new T.Group();
    for(const z of [0,.92])hoop(rotor,water?timber:cream,[0,0,z],r,.29);
    for (let j=0;j<12;j++) {
      const a=TAU*j/12, x=r*Math.sin(a),u=r*Math.cos(a);
      if(j%2===0)beam(rotor,accentColor,V(-x,-u,.4),V(x,u,.4),.32,.24);
      if (water) box(rotor,accentColor,[x,u,.42],[1.3,.29,1.76]).rotation.z=-a;
      else {
        ball(rotor,accent(j),[x,u,.46],[1.74,1.78,1.43]);
        ball(rotor,cream,[x,u,1.29],[1.14,1.13,.61]);
        ball(rotor,0x719ba4,[x,u,1.42],[.9,.89,.62]);
      }
    }
    form(rotor,accentColor,0,0,.3,r*.17,3,r*.17,1,12).rotation.x=Math.PI/2;
    animate(g,rotor,0,y,0,(m,t)=>m.rotation.z=t*(water?.43:.105)+i);
    if(water) {
      box(g,0x8d9c8e,[0,-.3,0],[13,2.8,6.2]);
      box(g,0x479899,[0,1.15,.54],[12.1,.16,3.9]);
    }
  }
  function sails(g,i) {
    const color=accent(i), y=10.86;
    form(g,cream,0,4.97,0,4.98,15.2,4.98,.57,12);
    for(const j of [1,6.64,12.46]) form(g,color,0,j,0,4.99-.14*j,.63,4.99-.14*j,1,12);
    form(g,color,0,14.22,0,4,3.78,4,.06,12);
    for(const x of [-1.74,1.74])window(g,x,4.61,3.4,1.04,1.62,ink,timber);
    const rotor=new T.Group();
    for(let j=0;j<4;j++) {
      const vane=groupAt(rotor,0,0,0);
      vane.rotation.z=j*TAU/4;
      box(vane,timber,[0,4.2,0],[.32,8.4,.33]);
      box(vane,cream,[.96,5.38,0],[1.7,6.02,.19]);
      box(vane,color,[.96,7.92,.14],[1.72,.91,.12]);
      for(const u of [2.6,4.2,5.8,7.4]) box(vane,0xb78355,[.92,u,.13],[1.99,.1,.14]);
      box(vane,timber,[1.81,5.37,.08],[.14,6.19,.22]);
    }
    ball(rotor,color,[0,0,.03],[.92,.91,.83]);
    animate(g,rotor,0,y,4.64,(m,t)=>m.rotation.z=t*.34+i);
  }
  function orrery(g,i) {
    const tint=accent(i);
    form(g,0x434575,0,1.6,0,6.54,10,6.54,.72);
    form(g,tint,0,6.79,0,5.62,.67,5.62);
    const model=new T.Group();
    ball(model,tint,[0,0,0],[4.1,4.1,4.1]);
    for(const s of pair) {
      hoop(model,s<0?0xfcc177:0x80d6fa,[0,0,0],7+s*1.82,.21).rotation.x=1.36+s*.59;
      ball(model,s<0?0xfcc177:0x80d6fa,[s*(7+s*1.82),0,0],[1.12,1.12,1.12]);
    }
    animate(g,model,0,14.65,0,(m,t)=>{m.rotation.y=t*.37;m.rotation.z=.28;m.position.y=.59*Math.sin(t*.61+i)});
  }
  function crossing(g,i) {
    const R=half+3.64;
    if(theme===3) {
      // A cable loop with two cabins travelling in opposite directions.
      for (const side of pair) {
        const h=14+side*2;
        box(g,0x566476,[side*R,h*.5-1,0],[.88,h+2.35,.92]);
        box(g,0xaf4745,[side*R,h,0],[1.19,.63,5.42]);
      }
      for(const side of pair){
        beam(g,ink,V(-R,12,side*1.97),V(R,16,side*1.97),.116);
        const car=new T.Group();
        box(car,0x334556,[0,-1,0],[.21,2,.23]);
        box(car,accent(i+side+2),[0,-3.56,0],[3.42,2.86,2.63]);
        box(car,0x305275,[0,-3.01,0],[3.51,1.43,2.72]);
        box(car,cream,[0,-2.15,0],[3.77,.29,2.97]);
        for(const x of [-1.7,0,1.7])box(car,ink,[x,-3.02,0],[.17,1.51,2.78]);
        animate(g,car,0,0,0,(m,t)=>{
          const u=side*Math.sin(t*.25+i);
          m.position.set(u*(R-1.98),14+u*2*(1-1.98/R),side*1.97);
          m.rotation.z=Math.sin(t*1.56+i)*.034;
        });
      }
      return;
    }
    if(theme===5) {
      const red=i%2?0xcd5038:0xe79a32;
      for(const side of pair) {
        const x=side*R;
        box(g,red,[x,9,0],[1.53,23,2.2]);
        for(const h of [1,11,19.5])box(g,ink,[x,h,0],[1.86,1.15,2.64]);
        for(const z of pair){
          beam(g,0x536d7c,V(x,19,z*.66),V(0,10,z*.66),.22);
          beam(g,0x536d7c,V(x,19,z*.66),V(side*R*.56,10,z*.66),.22);
        }
        for(let j=0;j<4;j++)box(g,cream,[x,2.73+j*1.22,-1.12],[1.56,.55,.1]).rotation.z=side*.32;
      }
      box(g,red,[0,9.74,0],[2*R+3,.99,2.55]);
      box(g,ink,[0,9.15,0],[2*R+4,.32,1.95]);
      box(g,red,[0,19.4,0],[2*R+.66,.96,1.62]);
      const crane=new T.Group();
      box(crane,0xd68d38,[0,0,0],[3.1,2.34,2.59]);
      box(crane,0x3f596b,[0,.13,0],[3.15,1.16,2.68]);
      box(crane,0xf7dfb0,[0,1.31,0],[3.34,.36,2.92]);
      animate(g,crane,0,11.56,0,(m,t)=>m.position.x=Math.sin(.29*t+i)*(R-3));
      return;
    }
    if(theme===7||theme===6||theme===4) {
      const wood=theme===6?0x885341:theme===7?0xa33828:0xc3804b;
      for (const s of pair) {
        const x=s*(R-.4);
        box(g,wood,[x,3.82,0],[1.28,12.1,1.55]);
        box(g,0x827571,[x,.73,0],[1.94,3.3,1.95]);
        beam(g,wood,V(x,4.71,0),V(x-s*3.96,8.69,0),.49,.74);
      }
      if(theme!==4) {
        box(g,wood,[0,8.46,0],[2*R+1,1.77,2.27]);
        for (const s of pair) box(g,tile,[0,10.39,s*1.53],[2*R+4.4,.6,3.72]).rotation.x=s*.44;
        for(const x of [-R,-R*.64,0,R*.64,R]) {
          box(g,0xf2b35e,[x,9.31,0],[.92,.48,3.25]);
          if(theme===7)lantern(g,x,7.85,-1.37,0xef503b);
        }
        for(const s of pair)box(g,tile,[s*(R+2.66),10.11,0],[2.27,.51,6.31]).rotation.z=s*.5;
        box(g,0xf2b35e,[0,11.16,0],[2*R+4.85,.43,.79]);
        if(theme===6)for(let j=-6;j<7;j++)box(g,j%2?cream:0xe5ad5a,[j*1.52,7.57,0],[1.43,1.55,.11]);
      } else {
        box(g,0xd49758,[0,9,0],[2*R+2.1,1.87,2.15]);
        for(let j=-6;j<=6;j++){
          box(g,accent(i+2),[j*1.87,9,-1.13],[.86,.86,.18]).rotation.z=.785;
          box(g,0xe9b476,[j*1.87,10.63,0],[1.36,1.45,2.36]);
        }
      }
      return;
    }
    if(theme===2) return;
    // Fairground pennants droop on a continuous cable.
    const node=j=>V((j/8)*R,7.9+1.98*(j/8)**2,0);
    for(const side of pair)form(g,ink,side*R,4.48,0,.17,12,.17);
    for(let j=-8;j<8;j++) {
      const a=node(j), b=node(j+1), m=a.clone().lerp(b,.5);
      beam(g,ink,a,b,.078);
      const flag=form(g,accent(j+8+i),m.x,m.y-.71,0,.95,1.46,.1,0,4);
      flag.rotation.z=Math.PI+Math.atan2(b.y-a.y,b.x-a.x);
    }
  }
  function plot(d,side,offset,radius,facing) {
    if (shores.includes(side)) offset=Math.max(offset,12+radius);
    const s=track.sample(d,side*(half+offset));
    if(clearOf(s.p.x,s.p.z)<half+radius+2 || !space(s.p,radius)) return null;
    const g=groupAt(decor,s.p.x,s.p.y-.22,s.p.z);
    g.rotation.y=s.yaw+side*facing;
    reserve(g.position,radius);
    footing(g.position,radius*.92,radius*.8,g.rotation.y);
    return g;
  }
  // Reserve the pit area and feature buildings. Smaller shops can fill gaps
  // without ever being placed on an adjacent section of a switchback.
  for(const d of [-32,-18,-4])reserve(track.sample(d,half+13).p,10.7);
  if(id==="beacon")reserve(track.sample(149,half+14).p,7);
  if(id==="observatory")reserve(track.sample(153,-half-17).p,9);
  const gates = [], crossings = [];
  for(let j=0;j<7;j++) {
    if(theme===2 && j%2)continue;
    const nominal=length*(.106+j*.133)+(variant%5-2)*4;
    const d=[0,13,-13,26,-26,39,-39].map(off=>nominal+off)
      .find(x=>x>40 && x<length-40 && (!crossings.length || x-crossings.at(-1)>57) &&
        springs.every(p=>x<p.distance-13 || x>p.distance+54) &&
        (id!=="orchard" || x<65 || x>134));
    if (!d) continue;
    crossings.push(d);
    const at=track.sample(d);
    if (theme===2 || (j%2===1 && theme<5) || (j===3&&theme>=5)) gates.push(d);
    else {
      const g=groupAt(decor,at.p.x,at.p.y,at.p.z);
      g.rotation.y=at.yaw;
      crossing(g,j);
    }
    for(const side of pair)reserve(track.sample(d,side*(half+3.6)).p,2.1);
  }
  routeDecor({track,decor,clearOf,rng,box,ball,form,beam,hoop,lit,animate,groupAt,plot,reserve,lantern,eaves,awning,V,bamboo});
  // The tall landmarks are placed first, deliberately favouring the outside
  // of bends where they can be sighted while approaching an apex.
  for(let i=0;i<4;i++){
    const d=length*(.148+i*.213)+(variant%3)*9;
    const side=Math.sign(track.curvature(d-24)) || 1;
    const big=theme===1?13:8;
    let g=null;
    for(const sign of [side,-side]) {
      g=plot(d,sign,big+6,big,2.42);
      if(g)break;
    }
    if(!g) continue;
    if(theme===0) sails(g,i);
    else if(theme===1) wheel(g,i);
    else if(theme===2) orrery(g,i);
    else if(theme===3){g.scale.setScalar(1.39);cottage(g,i,true)}
    else if(theme===4){g.scale.setScalar(1.24);medina(g,i*2+1)}
    else if(theme===5) landmark(g,theme,variant+i);
    else if(theme===6) wheel(g,i,true);
    else pavilion(g,i,3+(i%2));
  }
  const density=[24,24,42,21,28,39,22,38][theme];
  for(let i=0;i<density;i++){
    const d=length*(i+.55)/density;
    for(const side of pair) {
      if (side<0 && ((i+variant)%3 || theme===6)) continue;
      if (["icecanyon","redrock","wadi","ridge","cloudpass","citadel"].includes(id) && i%3) continue;
      const dir=side*(i%6<3?1:-1);
      const scale=.86+rng()*.39, radius=7.4*scale;
      const offset=(i%3===0 && side>0 ? 22:11) + 6*rng();
      const g=plot(d,dir,offset,radius,1.69+rng()*.54);
      if(!g)continue;
      g.scale.setScalar(scale);
      if(theme===0||theme===3)cottage(g,i,theme===3);
      if(theme===1)patisserie(g,i);
      if(theme===2)beacon(g,i);
      if(theme===4)medina(g,i);
      if(theme===5)containers(g,i);
      if(theme===6||theme===7)pavilion(g,i,1+(i+variant)%2);
    }
  }
  if(theme===6) {
    // Contoured terraces, trimmed with different greens on each level.
    for(let i=0;i<34;i++) {
      const d=length*(i+.4)/34,side=i%4<2?-1:1;
      const g=plot(d,side,14,9,Math.PI/2);
      if(!g) continue;
      for(let j=0;j<4;j++) {
        const y=1.23*j,z=4.7-3.43*j;
        box(g,0xa28a68,[0,y-1.63,z],[13.93,4.85,3.54]);
        box(g,0x7fb052,[0,y+.8,z],[14.2,.16,3.7]);
        for(let k=0;k<5;k++)box(g,(k+j)%2?0x8d775a:0xb39c78,[-5.5+k*2.75,y-.55+(k%2)*.5,z+1.75],[2.1,.72,.12]);
        for(let k=0;k<4;k++)shape(g,clump(i+j+k),accent(i+j+(k%2)),[-5.1+k*3.4,y+1.02,z],[2,1,1.45],k);
      }
    }
  }
  return {gates,space};
}
