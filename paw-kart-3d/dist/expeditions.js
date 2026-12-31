// Scenery for the three legs of a cross-world race. The barriers, surface,
// shortcuts through corners and boost pads use the ordinary track sampler.
import { reservedPlots, timberRoof } from "./landmarks.js?v=a5aa460b";
import { skyVeil } from "./vista.js?v=a5aa460b";
import { boulder } from "./verdure.js?v=a5aa460b";
import { manta, whale, turtle, reefFish, swimTime } from "./sealife.js?v=a5aa460b";
import * as T from "./vendor/three.module.js";

const grade = (gain, contrast = .18) => ({
  bloom: .12, threshold: 1.35, exposure: 1, saturation: 1.04, contrast,
  vignette: .15, gain, lift: [.002, .003, .006],
});
export const expeditionSkies = [
  {
    name: "orbit", sky: [[-6,"#45396f"],[0,"#685b9f"],[9,"#363866"],[30,"#13183a"],[70,"#090f22"]],
    fog: [0x514d8b,115,435], sun: { dir:[-.58,.72,.53], colour:0xffebdf, intensity:2.22 },
    hemi: [0xb7dfff,0x7779cc,1.46], cloud: [null,null,0], ground:0x111534,
    verge: ["#333651","#34395a"], shoulder:0x445776, road:0x39395b, curb:0x60c9ec,
    rail:[0xa2ecff,0x6686bb], water:0x171738, smoke:0x9aace7, look:grade([.99,1,1.02]),
  },
  {
    name: "mine", sky: [[-6,"#99604f"],[0,"#fcc58e"],[11,"#dd8860"],[34,"#835567"],[70,"#412c47"]],
    fog: [0xb67861,90,356], sun: {dir:[-.62,.59,.51],colour:0xffd5a5,intensity:2.03},
    hemi:[0xffe5c6,0x9d7884,1.36], cloud:["#ffe4b3","#cab09b",7], ranges:[0x794953,0x976053,0x693d50],
    ground:0x9b6350, verge:["#9a6642","#80513d"], shoulder:0x543736, road:0x795654, curb:0xf7a537,
    rail:[0xfbb642,0x4b3631], water:0xa05646, smoke:0xd9a071, look:grade([1.02,.99,.98],.21),
  },
  {
    name: "reef", sky: [[-6,"#0b6b87"],[0,"#1b91ab"],[12,"#179fb8"],[28,"#46cfd1"],[70,"#c9ffea"]],
    fog:[0x2babc2,52,267], sun:{dir:[.42,.86,-.19],colour:0xe6fff5,intensity:2.04},
    hemi:[0xbef6ff,0x75a4b5,1.45], cloud:[null,null,0], ranges:[0x176784,0x2e91aa,0x357798],
    ground:0xb3ba97, verge:["#ffdcab","#ccaa94"], shoulder:0xb3b296, road:0x356378, curb:0xf69069,
    rail:[0x97fff2,0x377387], water:0x0d7184, smoke:0xb1e8ef, look:grade([1,1,1.02]),
  },
];

// Paint a distant, banded planet into the wraparound sky. Split the ring
// behind and in front of the sphere to preserve its silhouette at the horizon.
function planet(ctx, x, y, r, colors, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const rings = half => {
    for (const [scale, w, c] of [[1.55,.20,"#ffe7baab"],[1.78,.035,"#fffde2df"],[1.91,.045,"#deacf8ad"]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w*r;
      ctx.beginPath();
      ctx.ellipse(0,0,r*scale,r*scale*.21,0,half,half+Math.PI);
      ctx.stroke();
    }
  };
  if (tilt) rings(Math.PI);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0,0,r,0,Math.PI*2); ctx.clip();
  const g = ctx.createRadialGradient(-r*.65,-r*.65,0,-r*.42,-r*.44,r*1.53);
  colors.forEach((c,i)=>g.addColorStop([0,.56,.83,1][i],c));
  ctx.fillStyle = g; ctx.fillRect(-r,-r,2*r,2*r);
  for(let i=-6;i<=6;i++) {
    ctx.fillStyle = i%2 ? "#fff7e420" : "#32155019";
    ctx.beginPath(); ctx.ellipse(0,i*r*.145,r*1.18,r*.048,-.06,0,2*Math.PI);ctx.fill();
  }
  ctx.restore();
  if (tilt) rings(0);
  ctx.restore();
}

function orbitalLandmark(ctx, x, y, variant, rand) {
  const rose = ["#fff5c2","#ee896b","#894279","#3b305d"];
  const ice = ["#efffff","#85dbf2","#5b6abc","#392856"];
  if (variant === 0) return planet(ctx,x,y,105,rose,-.30);
  if (variant === 1) {
    planet(ctx,x,y,130,["#fffce9","#cdd6d6","#737e9c","#393967"],0);
    ctx.fillStyle = "#3031633a";
    for (let i=0;i<53;i++) {
      const a=rand()*Math.PI*2, d=Math.sqrt(rand())*111, r=3+rand()**2*15;
      ctx.beginPath();
      ctx.ellipse(x+d*Math.cos(a),y+d*Math.sin(a),r*.84,r,0,0,Math.PI*2);
      ctx.fill();
    }
  } else if (variant === 2) {
    planet(ctx,x-85,y-6,82,ice,-.43);
    planet(ctx,x+88,y+32,56,rose,0);
  } else if (variant === 3) {
    // A diagonal comet train stretching away from the hairpins.
    for (const [dx,dy,r] of [[90,10,16],[-95,23,9],[147,-108,8],[-25,-95,6]]) {
      const X=x+dx, Y=y+dy;
      const tail=ctx.createLinearGradient(X,Y,X-330,Y-138);
      tail.addColorStop(0,"#e6fffe"); tail.addColorStop(.12,"#74e6ffcd"); tail.addColorStop(1,"#7967ff00");
      ctx.fillStyle=tail;
      ctx.beginPath(); ctx.moveTo(X+5,Y-r*.94); ctx.lineTo(X-337,Y-138-r*2);
      ctx.lineTo(X-337,Y-138+r*2); ctx.lineTo(X-5,Y+r*.94); ctx.fill();
      ctx.fillStyle="#eeffff";
      ctx.beginPath(); ctx.arc(X,Y,r,0,2*Math.PI); ctx.fill();
    }
  } else {
    ctx.save(); ctx.translate(x,y); ctx.rotate(.26);
    const halo=ctx.createRadialGradient(0,0,76,0,0,164);
    for (const [u,c] of [[0,"#080821"],[.07,"#ffebb9"],[.15,"#fc894e"],[.46,"#d35a685e"],[1,"#642c9500"]]) halo.addColorStop(u,c);
    ctx.fillStyle=halo; ctx.fillRect(-166,-166,332,332);
    // The far half of the accretion disc bends around the shadow.
    // Vary the heat and spacing so the near band reads as a single disc.
    const rim = ctx.createLinearGradient(-220,0,220,0);
    for (const [pos,c] of [[0,"#dc446000"],[.26,"#ff7c47"],[.57,"#fff4c4"],[.8,"#ff9651"],[1,"#dc446000"]])
      rim.addColorStop(pos,c);
    ctx.strokeStyle=rim;
    for (let i=0; i<34; i++) {
      const f=i/33, r=99+f*132;
      ctx.globalAlpha=(.39+.49*Math.cos(f*8)**2)*(1-f*f);
      ctx.lineWidth=i===6?4:1.6;
      ctx.beginPath();
      ctx.moveTo(-r,0);
      ctx.bezierCurveTo(-r*.84,-6,-101,-6,-84,-34);
      ctx.bezierCurveTo(-56,-103-f*12,56,-103-f*12,84,-34);
      ctx.bezierCurveTo(101,-6,r*.84,-6,r,0);
      ctx.bezierCurveTo(r,12+20*f,-r,12+20*f,-r,0);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function expeditionSky(ctx, w, h, theme, skyY, rand, variant) {
  if (theme === 8) {
    skyVeil(ctx, w, skyY(42), skyY(1), variant);
    for (let i=0; i<1650; i++) {
      const x=rand()*w, y=rand()*h, size=.5+rand()**7*2.3;
      ctx.fillStyle= i%6 ? "#d4eeffb8" : "#ffdfa5da";
      ctx.fillRect(x,y,size,size);
      if (i%38===0) {
        ctx.fillRect(x-3,y,7,1);
        ctx.fillRect(x,y-3,1,7);
      }
    }
    // Place the signature above the first long approach as well as the
    // back straight. The two views cover opposite halves of the sky.
    orbitalLandmark(ctx,w*.22,skyY(11),variant,rand);
    planet(ctx,w*.44,skyY(6),53,["#d3fffa","#5dccd1","#4971ad","#20385f"],0);
    if(variant===0)planet(ctx,w*.71,skyY(13),142,["#e6ffff","#8fbde9","#7560b7","#302d6a"],.18);
    else orbitalLandmark(ctx,w*.71,skyY(13),variant,rand);
    planet(ctx,w*.924,skyY(7),69,["#fff1d9","#e9af67","#c16672","#553766"],0);
  }
  if (theme === 10) {
    ctx.save();
    skyVeil(ctx, w, skyY(42), skyY(3), variant, true);
    ctx.globalAlpha=variant===4?.33:.68;
    const shafts=ctx.createLinearGradient(0,0,0,skyY(0));
    shafts.addColorStop(0,"#edfff8aa"); shafts.addColorStop(1,"#c6fff000");
    ctx.fillStyle=shafts;
    for(let i=0; i<68; i++) {
      const at=rand()*w, width=16+rand()*65;
      // Drawn again a full turn on, so no shaft is cut where the sky meets itself.
      for(const x of [at,at+w]) {
        ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x+width,0);
        ctx.lineTo(x+width*1.5-265,h); ctx.lineTo(x-265,h); ctx.fill();
      }
      if(at+width>w) { const x=at-w; ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x+width,0); ctx.lineTo(x+width*1.5-265,h); ctx.lineTo(x-265,h); ctx.fill(); }
    }
    ctx.restore();
    ctx.fillStyle="#cdfbff70";
    for(let i=0;i<400;i++) ctx.fillRect(rand()*w,rand()*h,2,2);
  }
}

export function expeditionScenery({ track, group, decor, moving, clearOf, rng, box, ball, cyl, mat, neon, staticBatch, compatibility }) {
  const {theme, variant: v} = track.config, L = track.length, half = track.width/2;
  const orbit = theme === 8, mine = theme === 9;
  const reserved=reservedPlots(track);
  // Keep all solid geometry outside the playable strip. A second test
  // catches the other side of a switchback, including its grade changes.
  function at(d, lane = 0, clearance = 0, pitch = false, footprint = 0) {
    const s = track.sample(d,lane);
    if (footprint && reserved(s.p,footprint)) return null;
    if (clearance && clearOf(s.p.x,s.p.z)<half+clearance+1) return null;
    const node = new T.Group();
    node.position.copy(s.p);
    node.rotation.set(pitch ? -Math.asin(s.t.y) : 0,s.yaw,pitch ? s.roll : 0,"YXZ");
    decor.add(node);
    return node;
  }
  const lit = c => compatibility ? c : neon(c, 1.06);
  let rocks = 0;
  const shardGeo = new T.CylinderGeometry(.018,1,1,5);
  function stone(root,color,xyz,size,gem = false) {
    const m = new T.Mesh(gem ? shardGeo : boulder(rocks++), typeof color==="number" ? mat(color) : color);
    m.position.set(...xyz); m.scale.set(...size); m.rotation.y=rng()*6;
    m.rotation.z=(rng()-.5)*(gem ? .76 : .29);
    root.add(m);
    return m;
  }
  function torus(root,c,xyz,r,t,arc=Math.PI*2) {
    const mesh=new T.Mesh(new T.TorusGeometry(r,t,5,36,arc),typeof c==="number" ? mat(c) : c);
    mesh.position.set(...xyz); root.add(mesh); return mesh;
  }
  function animated(s, parts, animate, small=false) {
    const m = staticBatch(parts,false,small);
    m.position.copy(s.position); m.rotation.copy(s.rotation); group.add(m);
    animate(m,0); moving.push({type:"scenic", run:time=>animate(m,time)});
  }
  const glow = lit(orbit ? 0x89f3fc : mine ? 0xffdf87 : 0xbdfff1);
  if (orbit) {
    // Suspension ribs, bank markers, and directional airlocks.
    const casing = new T.Shape();
    casing.moveTo(-1.25,-.36);
    for (const [x,y] of [[-.93,-.67],[.87,-.67],[1.22,-.45],[1.22,.45],[.87,.67],[-.93,.67],[-1.25,.36]])
      casing.lineTo(x,y);
    casing.closePath();
    const shell = new T.ExtrudeGeometry(casing,{depth:1.52,bevelSegments:1,bevelSize:.095,bevelThickness:.12});
    shell.translate(0,0,-.76);
    const panels = [0xf9b06b,0x8af2ed,0xfd92a0,0xad9eff,0xffc659];
    const edge=panels[v], ink=0x313356;
    for(let i=0;i<24;i++) {
      const d=L*(i+.5)/24;
      const g=at(d,0,0,true);
      for(const side of [-1,1]) {
        const x=side*(half+3.5);
        box(g,ink,[x,.33,0],[1.8,1,5.5]);
        box(g,edge,[x,.87,0],[1.72,.14,3.5]);
        box(g,glow,[x,1.03,.65],[.19,.21,2.3]);
      }
      if ((i+v)%4===1 || (v>=2 && i%9===2)) {
        const r=half+4.25;
        torus(g,ink,[0,0,0],r,.94,Math.PI);
        torus(g,0xa1b1c9,[0,0,-.48],r,.64,Math.PI);
        torus(g,glow,[0,0,-.81],r-.36,.27,Math.PI);
        for(let j=1;j<8;j++) {
          const a=j*Math.PI/8;
          const block = new T.Group();
          block.position.set(Math.cos(a)*r, Math.sin(a)*r,-.37);
          block.rotation.z = a;
          g.add(block);
          block.add(new T.Mesh(shell,mat(j%2 ? edge : 0xe3eefa)));
          // Recessed running lights share the rib's luminous batch.
          box(block,ink,[-.14,0,-.895],[1.59,.78,.07]);
          box(block,glow,[-.52,0,-.946],[.53,.37,.04]);
          if (!compatibility) {
            for (let k=0;k<3;k++) box(block,0x778aa7,[.01+.22*k,0,-.95],[.095,.49,.05]).rotation.z=-.23;
            box(block,ink,[.92,0,0],[.15,1.31,1.79]);
          }
        }
      }
    }
    // Recessed docks with paired solar wings and survey satellites.
    for(let i=0;i<12;i++) {
      const p=at((i+.65)*L/12,(i%2?-1:1)*(half+13),6,false,7);
      if(!p) continue;
      cyl(p,ink,[0,-3,0],[4.6,8.5,4.6]);
      cyl(p,0xa8b8d7,[0,1.5,0],[5.3,.8,5.3]);
      cyl(p,edge,[0,2.1,0],[4,.5,4]);
      cyl(p,0xbdd3ed,[0,4.8,0],[1.8,5.3,1.8]);
      const sat = new T.Group();
      box(sat,0xf5eedf,[0,0,0],[2.9,3.2,2.7]);
      cyl(sat,ink,[0,2.05,0],[.48,1.1,.48]);
      ball(sat,edge,[0,2.8,0],[.7,.7,.7]);
      for(const side of [-1,1]) {
        box(sat,0x9caac5,[side*4,0,0],[6,.28,.25]);
        for(let j=0;j<3;j++) {
          const x=side*(3.35+j*2.1);
          box(sat,0xc3e4ed,[x,0,0],[2.1,3.8,.22]);
          box(sat,0x354c9d,[x,0,0],[1.93,3.57,.28]);
          box(sat,0x5b81c9,[x,0,0],[1.96,.09,.32]);
        }
      }
      const y=10+rng()*7, yaw=p.rotation.y+.56;
      animated(p,sat,(m,t)=>{m.position.y=p.position.y+y+Math.sin(t*.72+i)*.65;m.rotation.y=yaw+Math.sin(t*.34+i)*.4;});
    }
    for(let i=0;i<95;i++) {
      const p=track.sample(i*L/95, (i%2?-1:1)*(24+rng()*63)).p;
      const r=1+rng()*4.4;
      if(clearOf(p.x,p.z)<half+r+3 || reserved(p,r))continue;
      stone(decor,[0x8e7eab,0x655f93,0xc49d87][i%3],[p.x,p.y-9+rng()*34,p.z],[r,r*.8,r*1.2]);
    }
    return;
  }
  if (mine) {
    const cliff=[
      [0x764c45,0x583a3c,0x956449,0xad7246],[0x625449,0x394c55,0x84665a,0x86857b],
      [0x57406e,0x433967,0x746190,0x755581],[0x653538,0x4c3334,0xa6503b,0xb7593f],
      [0x3b4966,0x272a43,0x5d6078,0x4e6889]
    ][v], timber=v>=3?0x45333b:0x603732;
    const jewel=[0xffbe35,0x66e8dc,0xc68af5,0xff7537,0x6dcbfe][v];
    // Landmark colours stay legible at driving speed in the shaded cuts.
    const lamp=lit(jewel);
    // Dense sections are under timber and rock. Leave bright openings for
    // sighting the next apex; roof panels follow the local elevation.
    for(let i=0;i<108;i++) {
      const d=L*i/108, roof = timberRoof(i,v);
      if(roof || i%9===3) {
        const g=at(d,0,0,true);
        const span=half+2.75;
        for(const side of [-1,1]) {
          const x=side*span;
          box(g,timber,[x,4.3,0],[.74,9,1.1]);
          box(g,0x93613d,[x-side*1.4,7.1,0],[.46,4.3,.59]).rotation.z=side*.74;
          box(g,0x362e36,[x,2.4,0],[.86,.58,1.23]);
          box(g,lamp,[x-side*.5,3.9,0],[.23,1.06,.42]);
        }
        box(g,0x875536,[0,8.97,0],[span*2+.7,.95,1.2]);
        // Split timber, iron straps and a caged work light. Keep the lower
        // silhouette of the fixture clear of the springs and racing gates.
        box(g,timber,[0,8.75,-.612],[span*2+.65,.055,.042]);
        box(g,0x353039,[0,8.18,0],[2.68,.65,.89]);
        box(g,0xab7143,[0,8.29,-.48],[2.38,.08,.16]);
        box(g,glow,[0,7.98,-.32],[2.16,.31,.46]);
        for (const side of [-1,1]) {
          const x = side * (span-2.8);
          box(g,0x423b45,[x,8.97,0],[.71,1.08,1.34]);
          box(g,0x9b755f,[x,8.97,-.686],[.34,.61,.07]);
          box(g,0x40303a,[side*.71,8.02,-.57],[.08,.43,.12]);
          if (!compatibility) {
            for (const y of [8.79,9.16]) box(g,0x433741,[x,y,-.74],[.13,.13,.08]).rotation.z=.78;
            box(g,0xb37649,[side*span*.5,9.23,-.615],[span*.7,.06,.045]);
            box(g,0x392f37,[side*1.07,8.11,-.51],[.12,.47,.27]);
          }
        }
        if(roof) {
          box(g,cliff[1],[0,10.5,0],[span*2+3,1.7,13.4]);
          if(v===4 || v===2)for(const side of [-1,1]){
            // A continuous seam of ore through the deepest tunnels, in short
            // lengths that follow the bend instead of cutting across it.
            const x=side*(span-.17), bay=L/324;
            for(let k=-1;k<=1;k++) {
              const wall=at(d+k*bay,0,0,true);
              box(wall,0x392f49,[x,5.42,0],[.32,.81,bay+.6]);
              box(wall,lamp,[x-side*.18,5.41,0],[.09,.16,bay+.5]);
            }
            if(i%2===0)stone(g,jewel,[x-side*1.47,8.71,0],[.85,3.73,.77],true).rotation.x=Math.PI;
          }
        }
      }
      for(const side of [-1,1]) {
        const b=at(d,side*(half+8+rng()*2),4.9);
        if(!b)continue;
        const h = roof ? 16 : 4+rng()*12;
        // In a tight bend the next stretch of road is near: smaller rocks there.
        const room=T.MathUtils.clamp((clearOf(b.position.x,b.position.z)-half-2.6)/6.6,.45,1);
        stone(b,cliff[i%4],[0,h*.27-1.6,0],[5.8*room,h*.83,7.2*room]);
        if (v===3 && (i+side)%9===0 && !roof) {
          const chimney=at(d,side*(half+4.5),2.6);
          if (chimney) {
            cyl(chimney,0x42313a,[0,6,0],[2,13,2]);
            for (const y of [2,3.2,10.5,12.5]) cyl(chimney,y<12 ? lamp:0x262336,[0,y,0],[2.13,.71,2.13]);
            for (let k=-1;k<2;k++) stone(chimney,k ? 0xff6937 : lit(0xffc653),[k*.66,13.45,0],[.84,k?3:5,.94],true);
          }
        }
        if((i+side)%(v===2 ? 2 : 4)===0) {
          for(let j=-1;j<=1;j++) {
            const height=(v===2 ? 5 : 2.2)+rng()*3;
            const crystal=at(d+j*1.6, side*(half+3.9+Math.abs(j)*.9),1.8);
            if (crystal) {
              const shard=stone(crystal,j===0 ? lamp : jewel,[0,height*.47,0],[1.12,height,1.13],true);
              shard.rotation.z=-side*(.06+Math.abs(j)*.24);
            }
          }
        }
      }
    }
    for (let i=0;i<8;i++) {
      const b=at((i+.42)*L/8,(i%2?-1:1)*(half+4.5),2.6);
      if(!b) continue;
      for(const x of [-.71,.71]) {
        box(b,0x483338,[x,.25,0],[.16,.21,9.6]);
        for(const z of [-1.2,1.2]) cyl(b,0x342b32,[x,.66,z],[.5,.34,.5]).rotation.z=Math.PI/2;
      }
      box(b,0xaf6631,[0,1.42,0],[2.5,1.31,4.1]);
      box(b,0x443b39,[0,2.14,0],[2.77,.27,4.4]);
      for(let j=-1;j<=1;j++)stone(b,jewel,[.35*j,2.6,j],[.95,1.3,.88],true);
      if((i%2===0 || v===1) && !reserved(b.position,5)) {
        for(const x of [-1.3,1.3])box(b,0x473135,[x,6,3],[.54,14,.7]);
        const fan=new T.Group();
        torus(fan,0x462b33,[0,0,0],3.3,.36);
        torus(fan,0xe59643,[0,0,-.33],3.2,.12);
        for(let j=0;j<6;j++)box(fan,0xbf7040,[0,0,0],[.31,6.4,.41]).rotation.z=j*Math.PI/6;
        cyl(fan,glow,[0,0,0],[.45,1.1,.45]).rotation.x=Math.PI/2;
        animated(b,fan,(m,t)=>{m.position.y=b.position.y+11;m.rotation.z=t*.6;});
      }
    }
    return;
  }
  // A folded blade has a broad curved face, a shiny ridge and a narrow tip.
  // One six-sided profile replaces hundreds of stretched scenery spheres.
  // Bake the colour gradient into the same static tiles as the coral.
  const blade = new T.BufferGeometry();
  const positions=[], indices=[], daylight=[];
  const profile = Array.from({length:10},(_,j)=>{
    const u=j/9, y=2*u-1;
    return [y,.05+.95*Math.sin(Math.PI*Math.min(1,.07+u*.93))**.8,.42*Math.sin(u*4.6-1.1)*(.25+.75*u)];
  });
  for (const [j,[y,r,bend]] of profile.entries()) {
    for(let i=0;i<6;i++) {
      const a = Math.PI*i/3+.32*y;
      positions.push(bend+r*Math.cos(a), y, .56*r*Math.sin(a)+.16*y*y);
      daylight.push(.7 + .29*y + .1*Math.cos(a)*(1-y*y));
      if (j===profile.length-1) continue;
      const left=j*6+i, right=j*6+(i+1)%6;
      indices.push(left,left+6,right,right,left+6,right+6);
    }
  }
  blade.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  blade.setIndex(indices);
  blade.computeVertexNormals();
  blade.userData.daylight=daylight;
  const branch = new T.LatheGeometry(
    [[.83,-.52],[1,-.28],[.91,.29],[1,.48],[.72,.55],[0,.58]].map(p=>new T.Vector2(...p)), 6);
  branch.userData.daylight=Array.from({length:branch.attributes.position.count},(_,i)=>
    .8+.32*branch.attributes.position.getY(i));
  const sprout=(b,geo,c,p,s)=>{
    const m=new T.Mesh(geo,mat(c));
    m.position.set(...p);
    m.scale.set(...s);
    b.add(m);
    return m;
  };
  // One arch per course, so a glimpse of the next one says which sea this is:
  // living coral, a string of pearls, a tide gate, a kelp bower, whale bone.
  function seaArch(gate,r,i,lift) {
    // Put a part on the curve with its own +Y pointing away from the road.
    const on=(make,a,out=0,z=0,lean=0)=>{
      const m=make([Math.cos(a)*(r+out),Math.sin(a)*(r+out),z]);
      m.rotation.z=a-Math.PI/2+lean;
      return m;
    };
    const arc=(c,radius,thick,from,to,z=0)=>{
      const m=torus(gate,c,[0,0,z],radius,thick,to-from);
      m.rotation.z=from;
      return m;
    };
    const each=(n,run)=>{ for(let j=0;j<n;j++) run(Math.PI*(j+.5)/n,j); };
    if (v===0) {
      arc(0xd9583f,r,.5,0,Math.PI);
      arc(0xff9c78,r-.14,.36,0,Math.PI,-.3);
      each(19,(a,j)=>{
        const h=1.15+.95*((j*7+i*3)%5)/4, c=[0xff8a63,0xffc152,0xf2708f][(j+i)%3];
        const z=(j%3-1)*.34, lean=(j%2?1:-1)*.24, fork=lean+(j%2?-.72:.72), twig=h*.6;
        // Each stem forks part of the way up. Follow the lean along the curve.
        on(p=>sprout(gate,branch,c,p,[.27,h,.27]),a+Math.sin(lean)*h*.5/r,.3+Math.cos(lean)*h*.5,z,lean);
        on(p=>sprout(gate,branch,c,p,[.19,twig,.19]),a+(Math.sin(lean)*h*.5+Math.sin(fork)*twig*.5)/r,
          .3+Math.cos(lean)*h*.5+Math.cos(fork)*twig*.5,z,fork);
      });
      // A scallop shell for a keystone.
      for(let j=-3;j<=3;j++) {
        const rib=ball(gate,j%2?0xffe9d2:0xffb9a3,[j*.27,r+.78-Math.abs(j)*.09,-.52],[.21,.86,.2]);
        rib.rotation.z=-j*.23;
      }
      ball(gate,glow,[0,r+.16,-.72],[.27,.27,.2]);
    } else if (v===1) {
      arc(0x1f4f74,r,.27,0,Math.PI);
      arc(0xe7b25e,r+.44,.1,0,Math.PI,-.12);
      each(15,(a,j)=>{
        const big=j%3===1;
        on(p=>cyl(gate,0xe7b25e,p,[.2,.34,.2]),a,-.42);
        on(p=>ball(gate,big?glow:0xf4f7ee,p,big?[.44,.44,.44]:[.3,.3,.3]),a,big?-.92:-.78);
      });
      // Wings spread over the lane, in the outline of the rays above.
      for(const side of [-1,1]) {
        const wing=stone(gate,0x2d6c9b,[side*1.62,r+.92,0],[1.05,3.5,.34],true);
        wing.rotation.set(0,0,-side*(Math.PI/2-.24));
      }
      ball(gate,0x2d6c9b,[0,r+.74,0],[.98,.5,1.2]);
      ball(gate,0xace8df,[0,r+.5,-.24],[.82,.3,.98]);
    } else if (v===2) {
      for(let j=0;j<13;j++) arc(j%2?0xf4f1e2:0xffa63f,r,.47,Math.PI*j/13,Math.PI*(j+1)/13);
      arc(0x1d4964,r-.62,.15,0,Math.PI,.1);
      each(12,(a,j)=>{
        on(p=>box(gate,0x1d4964,p,[.3,1.3,1.12]),a,-.05);
        if(j%2===0) on(p=>ball(gate,glow,p,[.23,.23,.23]),a,-.72,-.42);
      });
      cyl(gate,0x1d4964,[0,r+1,0],[.92,1,.92]);
      cyl(gate,glow,[0,r+1.72,0],[.62,.62,.62]);
      cyl(gate,0xffa63f,[0,r+2.18,0],[.86,.3,.86]);
    } else if (v===3) {
      arc(0x1f7f62,r,.3,0,Math.PI);
      arc(0x35b083,r+.34,.17,0,Math.PI,.4);
      each(26,(a,j)=>{
        // Leaves trail away from the crown on both sides.
        const side=a<Math.PI/2?-1:1, h=1.15+.55*((j*5+i)%4)/3;
        on(p=>sprout(gate,blade,[0x5ed696,0x32a67d,0x8fdc7b][(j+i)%3],p,[.36,h,.27]),a,j%2?.98:-.62,(j%3-1)*.42,
          side*(j%2?.86:Math.PI-.7));
      });
      each(9,(a,j)=>on(p=>ball(gate,glow,p,[.2,.27,.2]),a,j%2?-.52:.66,-.5));
    } else {
      arc(0xe2e6d2,r,.6,0,Math.PI);
      arc(0xa8bfba,r-.24,.4,0,Math.PI,1.5);
      each(15,(a,j)=>{
        on(p=>ball(gate,0xf0f0dc,p,[.52,.44,1.05]),a,.52,.5);
        on(p=>stone(gate,0xd9e0cd,p,[.27,1.5,.42],true),a,1.02,.5);
        if(j%2===0) on(p=>ball(gate,glow,p,[.2,.2,.2]),a,-.66,-.22);
      });
    }
    // The ends rest on rocks that lift the arch clear of the chase camera.
    for(const side of [-1,1]) {
      stone(gate,0x3b7686,[side*(r+.2),.3-lift,0],[1.75,lift+.55,2.1]);
      stone(gate,v===4?0x274c70:0x6fa39b,[side*(r+1.2),-lift,1.6],[1.25,1.3,1.35]);
    }
  }
  // Submerged observatories, reef fans and shoals at alternating depths.
  const reef=[0xf37361,0xfab642,0xad76c6,0xd06180,0xff9956];
  for(let i=0;i<78;i++) {
    const side=i%2?-1:1;
    const b=at((i+.21)*L/78,side*(half+6+rng()*3),3.6);
    if(!b)continue;
    stone(b,i%3?0x458394:0x92b8a6,[0,-.5,0],[3.9,2.25,3.8]);
    for(let j=-1;j<=1;j++) {
      const c=reef[(i+j+v+1)%5], h=1.8+2.8*rng();
      const stem=sprout(b,branch,c,[j*1.2,1.1+h*.5,j*.6],[.31,h,.31]);
      stem.rotation.z=-.19*j;
      const twig=sprout(b,branch,c,[j*1.2+.4,1.3+h*.59,j*.6],[.2,h*.63,.2]);
      twig.rotation.z=-.63;
    }
    if (v===3) {
      // Tall fans grow away from the driving line, around a curved stem.
      for (let j=0;j<5;j++) {
        const leaf=sprout(b,blade,j%2 ? 0x3cbd89 : 0x248e73,
          [side*(Math.sin(j*.95)+1),2+j*2,-1.5],[.69,2.35,.36]);
        leaf.rotation.z=-side*Math.cos(j*.95)*.46;
      }
    }
    for(let j=0; j<3; j++) {
      const frond = sprout(b,blade,j%2?0x5ed696:0x32967d,
        [j-1,1.6,1.6],[.39,2.3+rng()*(v===3?5:1.5),.32]);
      frond.rotation.z=(1-j)*.33;
      frond.rotation.y=(i%3-1)*.38+j*1.27;
    }
    if(i%5===2){
      const shoal = new T.Group();
      for(let j=0;j<6;j++) {
        const fish=new T.Mesh(reefFish((i+Math.floor(j/2))%3),mat(0xffffff,.5));
        fish.position.set(rng()*4-2,rng()*2.1,j*1.23-3);
        fish.rotation.y=(rng()-.5)*.5;
        fish.scale.setScalar(.82+.3*rng());
        shoal.add(fish);
      }
      const y=b.position.y+4.2+rng()*2.5;
      // They circle on the far side of their coral, away from the road.
      const far=new T.Object3D(); far.rotation.copy(b.rotation);
      far.position.copy(b.position).add(new T.Vector3(-Math.cos(b.rotation.y),0,Math.sin(b.rotation.y)).multiplyScalar(side*4.4));
      animated(far,shoal,(m,t)=>{m.position.y=y+Math.sin(.82*t+i)*.8;m.rotation.y=b.rotation.y+.67+.35*Math.sin(.41*t+i);},true);
    }
  }
  for(let i=0;i<9;i++) {
    const d=(i+.36)*L/9;
    const site=at(d), hoop=new T.Group();
    hoop.position.y=1.9;
    site.add(hoop);
    seaArch(hoop,half+3.4,i,1.9);
    const p=at(d+16,(i%2?-1:1)*(half+12),6,false,7);
    if(!p)continue;
    cyl(p,0x336481,[0,1,0],[4.6,5.8,4.6]);
    ball(p,0x86dce4,[0,4,0],[4.9,4.2,4.9]);
    for(const h of [2.4,3.6])cyl(p,0xffddab,[0,h,0],[5,.53,5]);
    cyl(p,0x30577d,[0,2.98,0],[4.93,1.08,4.93]);
    cyl(p,0x306277,[0,8,0],[.18,4,.18]);
    ball(p,glow,[0,10,0],[.45,.45,.45]);
    if (v===2) {
      // The observatories connect to tide measurement buoys.
      for (const side of [-1,1]) {
        const x=side*3.4;
        cyl(p,0x21526e,[x,8,0],[.28,10,.28]);
        cyl(p,0xffb254,[x,12,0],[1.4,2.7,1.4]);
        cyl(p,glow,[x,12,0],[1.48,.64,1.48]);
        ball(p,0x366582,[x,13,0],[1.39,1.14,1.39]);
      }
      torus(p,0xeee5ce,[0,6.4,0],5.2,.35).rotation.x=1.57;
    }
  }
  if (v===4) {
    // Partially buried whale ribs, adjacent rather than crossing the road.
    // Their spacing compresses as the driver descends into each cutting.
    for (const start of [.13,.52,.84])for(let i=0;i<9;i++){
      const d=start*L+i*(6.7-.17*i);
      const h=8+Math.sin(i*.38)*6;
      for(const side of [-1,1]){
        const rib=at(d,side*(half+8.9),5.7);
        if(!rib)continue;
        const path=new T.CatmullRomCurve3([
          new T.Vector3(-side*1.65,-2,0), new T.Vector3(side*1.4,h*.43,0),
          new T.Vector3(side*.55,h*.77,-.4), new T.Vector3(-side*4.63,h,-2.27)
        ]);
        const bone=new T.Mesh(new T.TubeGeometry(path,11,.68,6,false),mat(0xa8c9cc));
        rib.add(bone);
        ball(rib,0xbdd8d4,[-side*4.63,h,-2.27],[.71,.73,.71]);
        stone(rib,0x274c70,[0,-.5,.2],[3.04,3.43,2.31]);
        for(let j=0;j<3;j++) ball(rib,j===1?glow:0x7ba7e7,[j-.76,1.87+.36*j,.79],[.32,.4,.32]);
      }
    }
    // Whales cruise above the trench, crossing the road at a slow angle.
    for (const d of [46,L*.43,L*.78]) {
      const s=track.sample(d), giant=whale(compatibility), course=s.yaw+1.28;
      group.add(giant);
      const run=t=>{
        swimTime.value=t;
        const drift=Math.sin(t*.16)*6;
        giant.position.set(s.p.x+Math.sin(course)*drift,s.p.y+15.4+Math.sin(t*.43)*1.1,s.p.z+Math.cos(course)*drift);
        giant.rotation.set(-.05*Math.cos(t*.43),course+.08*Math.sin(t*.2),.07*Math.sin(t*.31));
      };
      run(0); moving.push({type:"scenic",run});
    }
  }
  // Mantas glide high above the road, each on its own slow loop, banking
  // into the turn.
  for(let i=0;i<(v===1?8:4);i++) {
    const s=track.sample((i+.25)*L/(v===1?8:4)), ray=manta(compatibility), course=s.yaw+1.8;
    ray.scale.setScalar(.92+.16*(i%3)); group.add(ray);
    const run=t=>{
      swimTime.value=t;
      const a=t*.16+i*1.7, drift=5.5*Math.sin(a), across=2.4*Math.sin(a*2);
      ray.position.set(s.p.x+Math.sin(course)*drift+Math.cos(course)*across,s.p.y+11.6+Math.sin(.61*t+i)*1.15,s.p.z+Math.cos(course)*drift-Math.sin(course)*across);
      ray.rotation.set(-.09*Math.cos(.61*t+i),course+.22*Math.cos(a*2),.26*Math.sin(a*2),"YXZ");
    };
    run(0); moving.push({type:"scenic",run});
  }
  // Turtles keep to the side of the road, just above the coral.
  for(let i=0;i<5;i++) {
    const d=(i+.62)*L/5, side=i%2?-1:1, b=at(d,side*(half+9),4.4);
    if(!b)continue;
    const swimmer=turtle(compatibility), y=b.position.y+5.4+(i%3)*.8;
    swimmer.scale.setScalar(1.05); swimmer.position.copy(b.position); group.add(swimmer);
    const run=t=>{
      swimmer.position.y=y+Math.sin(t*.7+i)*.5;
      swimmer.rotation.set(-.14*Math.cos(t*.7+i),b.rotation.y+.4*side+.3*Math.sin(t*.3+i),.12*Math.sin(t*.5+i));
    };
    run(0); moving.push({type:"scenic",run});
  }
}
