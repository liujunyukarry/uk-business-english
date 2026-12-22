// Surveyed chainages along each centre line. Place the three distinct
// silhouettes on open approaches, clear of the racing gates and jump arcs.
import * as T from "./vendor/three.module.js";

// Absolute value is distance in metres. Sign chooses the local X side of
// the road frame. The sight lines were checked at 393x852 from both sides.
const sites = {
  orbital: [241,404,698], luna: [-109,-446,-832], relaymoon: [-80,-521,747],
  comets: [-216,-530,-857], eventide: [327,563,1042],
  lode: [134,440,713], shaft: [221,452,785], geode: [65,479,827],
  furnace: [176,446,875], bottom: [74,464,854],
  reef: [189,479,-694], rays: [238,517,-856], tide: [-228,416,786],
  kelp: [-227,-455,-787], trench: [-336,596,810],
};

export const landmarkDistances = id => (sites[id] || []).map(Math.abs);

// Keep the older satellite docks, fan wheels and observation domes from
// occupying the same space as a new structure across a hairpin.
export function reservedPlots(track) {
  const {theme,id}=track.config, span=track.width*.5+4.3;
  const reserved=(sites[id] || []).map((mark,k)=>{
    const x=span+(theme===8?6:theme===10?(k===2?6.65:2.65):0);
    const radius=theme===9?span+3:theme===10?7.4:8;
    const p=track.sample(Math.abs(mark),theme===9?0:-Math.sign(mark)*x).p;
    return {p,radius};
  });
  return (pos,r)=>reserved.some(({p,radius})=>
    (pos.x-p.x)**2+(pos.z-p.z)**2 < (r+radius)**2);
}
export const timberRoof = (i,v) => (i+5*v)%36 < 7+v*2 && i>2 && i<105;

const tau = Math.PI * 2;
const pool = x => {
  const k = Math.max(0, 1 - x*x);
  return k*k;
};

// Bake light into the existing road mesh in linear space. The tunnel mask
// uses the same frame positions as the roof. No screen overlays, point
// lights or additional texture fetches. A circuit always joins at a seam.
export function deckLighting(track) {
  const {theme,variant:v,id} = track.config, L = track.length;
  const sites = landmarkDistances(id);
  const tone = [[1.12,1.01,.91],[.78,1.10,1.25],[.86,.94,1.65],[1.19,.93,.90],[.53,.96,1.76]][v];
  const glow = [[.22,.13,.025],[.012,.16,.20],[.12,.03,.32],[.29,.052,.0],[.0,.12,.30]][v];
  return (d,x,out) => {
    const u=d/L, a=tau*u;
    if (theme===9) {
      const q=u*108, i=Math.round(q);
      let shade=0;
      for(let j=i-2;j<=i+2;j++) {
        if(timberRoof(j,v)) shade=Math.max(shade,pool((q-j)/2.28));
      }
      const light=shade*(.35+.65*pool(x*.95));
      const value=(1-.42*shade) * (1+.038*shade*Math.cos(q*tau));
      for(let j=0;j<3;j++)out.push(value*tone[j]+light*glow[j]);
    } else if(theme===8) {
      const near = Math.max(pool((d-sites[0])/22),pool((d-sites[1])/22),pool((d-sites[2])/22));
      const rail=x*x*(.5+.5*Math.sin(12*a));
      out.push(1-.15*near,1+.16*near+.11*rail,1+.35*near+.16*rail);
    } else {
      // Long shafts refract diagonally across the road. Keep the colour
      // changes broad so fast camera motion does not produce a flicker.
      const shaft = (.5+.5*Math.cos(19*a+2.3*x+.6*Math.sin(a*3)))**3;
      const deep = .86 + .09*Math.sin(7*a+.8*x)+.05*Math.cos(5*a-2*x);
      out.push(deep+.11*shaft,deep+.22*shaft,deep+.25*shaft);
    }
  };
}

const ideas = [
  ["shuttle","centrifuge","antenna"],
  ["hoist","ore","wheel"],
  ["sub","beacon","habitat"],
];

export function expeditionLandmarks({track,decor,group,moving,box,ball,cyl,mat,staticBatch}) {
  const {theme,variant:v,id}=track.config;
  if(!sites[id])return;
  const mine=theme===9, space=theme===8;
  const ink=mine?0x30283b:space?0x252c56:0x134263;
  const white=mine?0xffedc4:0xe0f4ff, alloy=mine?0x97654b:space?0x62749b:0x367398;
  const accent=(mine?[0xffb82e,0x74eac3,0xf18afe,0xff6436,0x70d9ff]:
    space?[0xff9c46,0x60d9d0,0xfa7697,0x999aff,0xffbd33]:
    [0xfbac24,0xf06e65,0xf5a332,0xf1bb35,0xff9236])[v];
  const glass=mine?0xffcc70:space?0x69dafb:0x64e7e3;
  const span=track.width*.5+4.3;
  const steel=(g,c,x,y,z,w,h,b)=>box(g,c,[x,y,z],[w,h,b]);
  function tube(g,c,x,y,z,r,h) {return cyl(g,c,[x,y,z],[r,h,r]);}
  function brace(g,c,x,y,u,v,z,w=.18) {
    const m=steel(g,c,(x+u)/2,(y+v)/2,z,w,Math.hypot(x-u,y-v),w);
    m.rotation.z=-Math.atan2(u-x,v-y);
  }
  function ring(g,c,x,y,z,r,t,segments=24) {
    const m=new T.Mesh(new T.TorusGeometry(r,t,5,segments),mat(c));
    m.position.set(x,y,z);g.add(m);return m;
  }
  function joint(parent,x,y,z,build,run) {
    const pivot=new T.Group();
    pivot.name="Moving landmark";
    pivot.position.copy(parent.position);
    pivot.rotation.copy(parent.rotation);
    const pieces=new T.Group();
    build(pieces);
    // Batch every articulated assembly into a single colour draw.
    const part=staticBatch(pieces,false);
    part.position.set(x,y,z);pivot.add(part);group.add(pivot);
    const update=t=>run(part,t);
    update(0);
    moving.push({type:"scenic",run:update});
  }
  function sign(g,x,y,z,n) {
    steel(g,ink,x,y,z,3.15,1.43,.25);
    for(let j=0;j<n;j++)steel(g,accent,x+(j-(n-1)/2)*.74,y,z-.16,.4,.87,.14).rotation.z=-.34;
  }
  function gantry(g,k) {
    // A steel truss carries a travelling trolley. It runs past two
    // towers with no part below 8 m over the driveable strip.
    const h=k===1?14.2:12.8;
    for(const s of [-1,1]) {
      const x=span*s;
      // Each tower reaches into the truss, whatever its height.
      steel(g,ink,x,(h-1)/2,0,1.4,h+1.4,2.05);
      steel(g,alloy,x,h/2,-1,.68,h+.3,.4);
      steel(g,accent,x,3.7,-1.29,.47,2.04,.23);
      for(let i=0;i<2;i++){
        const y=7+i*2.35;
        steel(g,ink,x,y,-1.08,1.59,.79,.64);
        steel(g,white,x,y,-1.46,1.38,.23,.16);
      }
      brace(g,alloy,x,8.2,x-3.8*s,h,0,.58);
      steel(g,accent,x,h+1.2,0,1.63,2.43,2.29);
      steel(g,ink,x,h+2.64,0,1.27,.56,1.83);
    }
    for(const lift of [0,1.84])steel(g,ink,0,h+lift,0,span*2,.46,1.48);
    const count=10, spacing=(2*span)/count;
    for(let j=0;j<count;j++){
      const x=-span+j*spacing;
      brace(g,alloy,x,h+(j%2)*1.84,x+spacing,h+((j+1)%2)*1.84,-.25,.29);
    }
    steel(g,accent,0,h-.21,-.53,span*2,.18,.44);
    sign(g,0,h+.95,-.91,k+1);
    if(k===2){
      joint(g,0,h+3.1,0,w=>{
        ring(w,accent,0,0,0,3.12,.34);
        ring(w,ink,0,0,.27,3.19,.38);
        for(let n=0;n<4;n++)steel(w,alloy,0,0,0,.28,6,.36).rotation.z=n*Math.PI/4;
        tube(w,white,0,0,0,.63,1.21).rotation.x=1.571;
      },(m,t)=>m.rotation.z=.53*t);
      return;
    }
    if(k===1) {
      // At the sorting mill a wide hopper feeds a pair of rollers.
      for(const side of [-1,1]){
        steel(g,alloy,side*3.13,h-1.18,0,3.59,2.66,3.3);
        brace(g,accent,side*4.97,h-.18,side*2.53,h-3.93,-1.71,.38);
        steel(g,ink,side*2.53,h-1.51,-1.79,2.95,2.2,.36);
        for(let n=-1;n<=1;n++)
          steel(g,n?accent:white,side*2.53+n*.76,h-1.51,-2.03,.32,1.39,.21).rotation.z=-side*.34;
        tube(g,alloy,side*1.37,h-3.17,0,1.19,3.49).rotation.x=1.57;
      }
      steel(g,ink,0,h-4.06,0,5.58,.52,3.64);
      steel(g,white,0,h-4.09,-1.85,3.83,.16,.22);
      joint(g,0,h+2.35,-.16,w=>{
        for(let n=0;n<7;n++){
          const ore=new T.Mesh(new T.OctahedronGeometry(1),mat(n%2===1?accent:white));
          ore.position.set((n-3)*1.4,.08,0);
          ore.scale.set(.94,1.3+((n+1)%3)*.61,.98);
          ore.rotation.z=.32*Math.sin(n*2.9);w.add(ore);
        }
      },(m,t)=>{m.position.y=h+2.35+.09*Math.sin(3.4*t);});
      return;
    }
    const phase=v*.73;
    joint(g,0,h-.53,0,w=>{
      w.scale.setScalar(1.14);
      steel(w,ink,0,0,0,3.1,.62,1.51);
      for(const s of [-1,1]) {
        tube(w,accent,s*1.02,.05,-.8,.31,.29).rotation.x=1.57;
        brace(w,ink,s*.7,-.15,s*1.72,-2.06,0,.21);
        steel(w,alloy,s*1.32,-2.76,0,.29,1.33,2.28).rotation.z=-s*.26;
      }
      steel(w,accent,0,-2.72,0,3.03,1.43,2.19);
      steel(w,ink,0,-2.07,0,3.59,.36,2.51);
      steel(w,ink,0,-3.48,0,2.9,.28,2.22);
      for(let j=-1;j<=1;j++) {
        steel(w,ink,j*.71,-2.75,-1.13,.31,.68,.11).rotation.z=-.38;
        const ore=new T.Mesh(new T.OctahedronGeometry(.74),mat(j?accent:white));
        ore.position.set(j*.83,-1.92,0);ore.scale.y=j?.95:1.44;ore.rotation.z=-.34*j;w.add(ore);
      }
    },(m,t)=>{m.position.x=(span-3.5)*Math.sin(.50*t+phase);});
  }
  function dock(g,k,side) {
    const x=(span+6)*side;
    tube(g,ink,x,-2.8,0,5.05,6.9);
    for (const [y,r,c] of [[.35,6.23,alloy],[.9,5.8,accent],[1.46,5.33,ink],[1.77,4.3,white]])
      tube(g,c,x,y,0,r,.56);
    if (k===0) {
      // Launch pad: build the hull from a turned profile. The diagonal
      // service arm reaches the collar at the base of the nose.
      const px=x+side*3.4;
      steel(g,alloy,px,9.5,1.6,1.83,16.8,2.45);
      for (let n=0;n<5;n++) {
        steel(g,ink,px,4.8+2.6*n,1.6,2.21,1,2.84);
        steel(g,n%2?white:accent,px,4.76+2.6*n,.1,1.9,.4,.22);
      }
      steel(g,ink,x+side*2.1,13.31,1.6,5,.69,1.18);
      const hull=new T.Mesh(new T.LatheGeometry([[1.25,2.5],[1.97,4.8],[2.1,10.8],[2,14.1],
        [1.67,15.66],[1.13,17.13],[.52,18.21],[0,18.94]].map(p=>new T.Vector2(...p)),16),mat(white));
      hull.position.x=x;g.add(hull);
      for(const [y,w,h,c]of [[2.59,1.7,1.47,ink],[5.95,2.04,.7,accent],[12.51,2.11,.61,ink],[13.13,2.11,.48,accent]])
        tube(g,c,x,y,0,w,h);
      for (const s of [-1,1]){
        tube(g,alloy,x+s*2.17,5.52,0,.85,6.93);
        ball(g,accent,[x+s*2.17,8.88,0],[.87,1.93,.87]);
        tube(g,ink,x+s*2.17,3.76,0,.86,.76);
      }
      ring(g,ink,x,10.21,-2.01,.98,.23);
      ball(g,glass,[x,10.21,-2],[.95,.95,.28]);
    } else {
      const y=k===1?11.8:9.9;
      steel(g,alloy,x,(y+1)/2,0,2,y-1,2.22);
      steel(g,ink,x,(y+2)/2,-.43,.79,y-1,1.88);
      for(const s of [-1,1])brace(g,white,x+2*s,2.14,x,y-1,0,.83);
      if(k===1) {
        // Six passenger pods on a slowly turning observation wheel.
        joint(g,x,y,-1.92,w=>{
          ring(w,alloy,0,0,0,6.35,.57,32);
          ring(w,white,0,0,-.36,6.1,.29,32);
          for(let j=0;j<3;j++)steel(w,alloy,0,0,0,.39,12.12,.5).rotation.z=j*Math.PI/3;
          for(let j=0;j<6;j++){
            const angle=j*Math.PI/3,px=6.36*Math.sin(angle),py=6.36*Math.cos(angle);
            steel(w,j%3?white:accent,px,py,0,3.84,1.76,2.22).rotation.z=-angle;
            steel(w,ink,px,py,-1.1,2.97,.71,.22).rotation.z=-angle;
            steel(w,glass,px,py,-1.22,2.25,.33,.12).rotation.z=-angle;
          }
          tube(w,ink,0,0,0,1.48,2.37).rotation.x=1.57;
          tube(w,accent,0,0,-1.21,1.14,.38).rotation.x=1.57;
        },(m,t)=>m.rotation.z=.18*t+v*.71);
      } else {
        const bowl=new T.Group();g.add(bowl);bowl.position.set(x,y,0);
        bowl.rotation.set(.63,-side*.61,0,"YXZ");
        const dish=new T.Mesh(new T.LatheGeometry(
          [[0,-1.69],[2.4,-1.26],[4.33,-.41],[5.36,.41],[5.22,.77],[4.14,.15],[2.48,-.64],[0,-1.16]]
            .map(p=>new T.Vector2(...p)),24),mat(white));
        dish.rotation.x=-Math.PI/2;bowl.add(dish);
        ring(bowl,accent,0,0,-.58,5.26,.28);
        for(let n=0;n<3;n++) {
          const arm = new T.Group();arm.rotation.z=2.0944*n;bowl.add(arm);
          steel(arm,alloy,0,2.18,-2.1,.24,5.36,.24).rotation.x=.62;
        }
        ball(bowl,glass,[0,0,-3.9],[.83,.83,.83]);
      }
    }
  }

  function dive(g,k,side) {
    const x=side*(span+2.65);
    if(k===0){
      // An observation craft beside the course. The hull is slightly
      // turned into the bend so its portholes read from the road.
      const yaw=-side*.53;
      joint(g,x,7.7,0,w=>{
        ball(w,accent,[0,0,0],[5.58,2.59,2.43]);
        steel(w,ink,0,2.15,0,3.3,1.81,1.93);
        steel(w,white,0,3.17,0,3.61,.51,2.11);
        tube(w,alloy,.8,4.02,0,.23,1.49);
        steel(w,ink,.55,4.74,0,.96,.51,.51);
        for(let j=-1;j<=1;j++){
          const sx=j*2.29,z=j===0?-2.34:-2.12;
          ring(w,ink,sx,.08,z,.79,.21,16);
          ball(w,glass,[sx,.08,z],[.77,.77,.29]);
          ball(w,white,[sx-.19,.29,z-.26],[.19,.19,.09]);
        }
        ring(w,alloy,side*5.71,0,0,1.88,.38,16).rotation.y=1.57;
        steel(w,ink,side*5.29,0,0,1.12,.8,.8);
        steel(w,alloy,0,-2.48,0,4.8,.32,1.62);
        ball(w,white,[-side*4.25,-.98,-.85],[.51,.54,.69]);
      },(m,t)=>{
        m.rotation.y=yaw+.07*Math.sin(.48*t);
        m.rotation.z=.037*Math.sin(t*.77+v);
        m.position.y=7.7+.44*Math.sin(.71*t+v);
        m.position.z=Math.sin(.41*t)*1.46;
      });
    } else if(k===1) {
      // The field of listening buoys measures the current.
      for(let j=-1;j<=1;j++){
        const sx=x+side*(1+Math.abs(j)),z=j*6.4,h=j===0?12.6:7.6;
        tube(g,ink,sx,(h-2)/2,z,.43,h+3);
        tube(g,accent,sx,h-1,z,2,3.15);
        ball(g,accent,[sx,h+.51,z],[2.01,1.49,2.01]);
        tube(g,ink,sx,h-.2,z,2.06,.84);
        for(let s=-1;s<=1;s++)ball(g,glass,[sx-side*(1.9-.38*Math.abs(s)),h-.2,z+s*.94],[.34,.3,.3]);
        tube(g,white,sx,h-2.8,z,1.82,.59);
        ring(g,glass,sx,h+1.55,z,2.5,.23).rotation.x=1.57;
        if(!j) {
          tube(g,ink,sx,h+2.3,z,.21,2.45);
          ball(g,white,[sx,h+3.62,z],[.61,.6,.61]);
        }
      }
    } else {
      const sx=x+side*4;
      for(let j=0;j<3;j++) {
        const px=sx+(j-1)*4.25, y=j===1?10.42:6.07;
        tube(g,alloy,px,y/2-1,j,2,y+2);
        tube(g,white,px,y,j,3.08,1.91);
        tube(g,ink,px,y+.34,j,3.14,1.21);
        for(let n=0;n<6;n++) {
          const a=n*Math.PI/5;
          steel(g,glass,px+Math.cos(a)*3.13,y+.34,j-Math.sin(a)*3.13,.22,.57,1.14).rotation.y=a;
        }
        ball(g,0x43c2d4,[px,y+1.05,j],[2.97,2.87,2.97]);
        tube(g,accent,px,y+1,j,3.12,.39);
      }
    }
  }

  group.userData.sites=sites[id].map((mark,k)=>{
    const d=Math.abs(mark), s=Math.sign(mark), pose=track.sample(d), anchor=new T.Group();
    anchor.position.copy(pose.p);anchor.rotation.y=pose.yaw;decor.add(anchor);
    if(mine)gantry(anchor,k);
    else if(space)dock(anchor,k,s);
    else dive(anchor,k,s);
    return {d,side:mine?0:s,kind:ideas[theme-8][k]};
  });
}
