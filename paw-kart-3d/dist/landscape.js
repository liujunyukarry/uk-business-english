// One continuous backdrop draw. Each skyline uses its own profile, with
// folds, local light and atmospheric perspective baked into the vertices.
import * as T from "./vendor/three.module.js";

const TAU = 2*Math.PI;
export function mountainBelt(track, atmosphere, random) {
  const {theme} = track.config, {ranges, sun, sky} = atmosphere;
  const mid = track.points.reduce((s,p)=>s.add(p),new T.Vector3()).divideScalar(track.points.length);
  const horizon = new T.Color(sky[1][1]), sunAngle = Math.atan2(sun.dir[2],sun.dir[0]);
  const xyz=[], rgb=[], count=172;
  const face = (a,b,c,color,gain) => {
    for (const p of [a,b,c]) {
      xyz.push(p.x,p.y,p.z);
      const col = color.clone().multiplyScalar(gain*p.shade).lerp(horizon,p.haze);
      rgb.push(col.r,col.g,col.b);
    }
  };
  const crags = [3,4,6,9].includes(theme), mesa=theme===4 || theme===9;
  const height = [95,57,53,148,87,44,122,83,0,128,110][theme];
  for (let layer=0;layer<3;layer++) {
    const r=320+layer*61, phase=random()*TAU;
    const profile = Array.from({length:count},(_,i)=>{
      const a=TAU*i/count, q=a+phase;
      const waves = .49*Math.sin(q*6) + .24*Math.cos(11*q+phase) + .15*Math.sin(19*q) + .12*Math.cos(28*q-phase);
      const crest = mesa ? .22+.7*Math.min(1,Math.max(0,waves*2.6+.55)) :
        theme===6 ? .25+.87*Math.pow(.5+.5*Math.cos(16*q),.37)*(.55+.5*waves) :
        .60+.47*waves+(crags?.24:.09)*random();
      const h=height*crest*(.68+layer*.38), rad=r+18*Math.sin(q*6)+6*random();
      const fog = .12+.206*layer;
      const vertex=(radius,y,shade,haze,angle=a)=>({
        x:mid.x+radius*Math.cos(angle),y,z:mid.z+radius*Math.sin(angle),shade,haze
      });
      return [
        vertex(rad-64,-45,.68,fog+.28),
        vertex(rad-(mesa?13:28),h*.38,.83,fog+.15,a+.011*Math.sin(q*8)),
        vertex(rad-(mesa?4:12),h*(mesa?.87:.64+random()*.18),.95,fog+.04,a+.008*Math.cos(q*15)),
        vertex(rad,h,1,fog)
      ];
    });
    for(let i=0;i<count;i++) {
      const left=profile[i],right=profile[(i+1)%count], angle=TAU*i/count;
      const col=new T.Color(ranges[layer]);
      const light = .94+.13*Math.sin(8*angle+phase)+.11*Math.cos(angle-sunAngle);
      for (let j=0;j<3;j++) {
        const snow=theme===3 && j===2 && Math.min(left[3].y,right[3].y)>56;
        const tone=snow?new T.Color(0xe9f6ff):mesa && j===2?col.clone().lerp(new T.Color(0xf0a258),.35):col;
        const slope=Math.tanh((right[j+1].y-left[j+1].y)/13);
        const shade=light+slope*(crags?.14:.07)*Math.sin(angle-sunAngle);
        face(left[j],left[j+1],right[j],tone,shade);
        face(right[j],left[j+1],right[j+1],tone,shade+(crags?.06:.02));
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide}));
  mesh.name="Distant ridges";
  return mesh;
}

// A wider, seamless road tile. Four surfaces share the same edge language
// so the player can always read the available width before a corner.
export function pavement(ctx,w,h,theme,rng) {
  const panels = [2,5,8,9,10].includes(theme), stone=[4,6,7].includes(theme);
  const tint = ["#ffeab6","#ffddeb","#8deaff","#c0efff","#ffe1a3","#ffcb63",
    "#bbefb6","#ffcb86","#86f6ff","#ffb760","#9ff4ed"][theme];
  const fill=(color,x,y,sx,sy)=>{ctx.fillStyle=color;ctx.fillRect(x,y,sx,sy)};
  if (panels || stone) {
    const dy=panels?h/2:h/8, dx=panels?w*.42:w*.14;
    for(let y=0;y<h;y+=dy) {
      const start = w*.08 - (!panels && (y/dy)%2 ? dx*.5 : 0);
      fill("rgba(18,22,38,0.22)",0,y,w,panels?2:1);
      fill("rgba(255,239,228,0.10)",0,y+(panels?2:1),w,1);
      for(let x=start;x<w*.92;x+=dx) {
        fill("rgba(26,24,46,0.15)",x,y,panels?2:1,dy);
        fill("rgba(255,248,215,"+rng()*.043+")",x+1,y+2,dx-1,dy-2);
        if(panels) for(const side of [1,-1]) {
          const j=x+(side>0?6:dx-8);
          fill("rgba(10,15,34,0.32)",j,y+6,3,3);
          fill("rgba(248,235,207,0.15)",j,y+9,3,1);
        }
      }
    }
  }
  const width=w*.10;
  for(const side of [-1,1]) {
    ctx.save();
    if(side===1){ctx.translate(w,0);ctx.scale(-1,1)}
    const shadow=ctx.createLinearGradient(0,0,width,0);
    shadow.addColorStop(0,"rgba(12,22,32,.29)");
    shadow.addColorStop(1,"rgba(16,18,30,0)");
    fill(shadow,0,0,width,h);
    fill("rgba(245,249,255,.52)",w*.016,0,1.7,h);
    fill("rgba(19,31,42,.32)",w*.055,0,2,h);
    if(panels) {
      fill("rgba(5,12,35,.26)",w*.067,0,w*.032,h);
      for(const y of [12,32,52]) {
        ctx.save();
        ctx.transform(1,.5,0,1,w*.068,y);
        fill(tint,0,0,w*.029,9);ctx.restore();
      }
      fill(tint,w*.071,110,2,94);
    } else {
      fill(tint,w*.024,0,3,h*.28);
      fill("rgba(240,239,222,.7)",w*.071,32,3,10);
    }
    ctx.restore();
  }
}
