// Check both near-rail lanes as well as the centre. Test the geometry in a
// browser, not a list of prop positions: tilted roofs, rocks and the far
// side of a hairpin can intrude even if their origin is outside the road.
import assert from "node:assert/strict";
import {launch,serve} from "../tests/e2e/browser.js";
import { TRACKS } from "../dist/race.js";

const server=await serve(), browser=await launch();
const failures=[];
let checked=0, sites=0, poses=0;
try {
  const page=await browser.newPage();
  await page.route(server.url,r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));
  await page.goto(server.url);
  await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {Track}=await import("./race.js"), {createWorld}=await import("./art.js");
    window.inspectTrack=index=>{
      const track=new Track(index), world=createWorld(track), cells=new Map(), probes=[];
      const bin=x=>Math.floor(x/4), key=(x,z)=>x+z*8192;
      const edge=track.width/2-.92;
      for(let d=0;d<track.length;d+=2) for(let j=-3;j<=3;j++){
        const lane=edge*j/3, p=track.sample(d,lane).p, k=key(bin(p.x),bin(p.z));
        const probe={d,lane,p,y:-100};
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(probe);
        probes.push(probe);
      }
      // Bin the downward probes. Visit each triangle once and use barycentric
      // coordinates for the height at all probes within its projection.
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
      const seen=new Set();
      let bytes=0,meshes=0;
      world.group.updateMatrixWorld(true);
      // Inspect the actual batched geometry. A moving cargo carrier can
      // swing over the road even when both support towers are off-road.
      const landmarks=world.group.children.filter(o=>o.name==="Moving landmark");
      function inspect(o, animated=false) {
        const geo=o.geometry;
        if(!geo) return;
        if(!animated)meshes++;
        if(!seen.has(geo)){
          bytes+=(geo.index?.array.byteLength||0)+Object.values(geo.attributes).reduce((s,v)=>s+v.array.byteLength,0);
          seen.add(geo);
        }
        if(!o.isMesh || o===world.sky || o.name==="Distant ridges")return;
        const pos=geo.attributes.position,ix=geo.index?.array;
        const vertex=(p,i)=>p.fromBufferAttribute(pos,ix?ix[i]:i).applyMatrix4(o.matrixWorld);
        for(let i=0;i<(ix?.length??pos.count);i+=3){
          vertex(a,i);vertex(b,i+1);vertex(c,i+2);
          if(animated && !Number.isFinite(a.x+a.y+a.z+b.x+b.y+b.z+c.x+c.y+c.z))
            throw Error("Non-finite landmark on course "+index);
          const xx=b.x-a.x,xz=b.z-a.z,zx=c.x-a.x,zz=c.z-a.z,den=xx*zz-xz*zx;
          if(Math.abs(den)<1e-10)continue;
          const maxX=bin(Math.max(a.x,b.x,c.x)),maxZ=bin(Math.max(a.z,b.z,c.z));
          for(let x=bin(Math.min(a.x,b.x,c.x));x<=maxX;x++)
            for(let z=bin(Math.min(a.z,b.z,c.z));z<=maxZ;z++) {
              const cell=cells.get(key(x,z));
              if(!cell)continue;
              for(const probe of cell) {
                const dx=probe.p.x-a.x,dz=probe.p.z-a.z;
                const u=(dx*zz-dz*zx)/den,v=(dz*xx-dx*xz)/den;
                if(u< -1e-5 || v< -1e-5 || u+v>1.00001)continue;
                const y=a.y+u*(b.y-a.y)+v*(c.y-a.y)-probe.p.y;
                if(y<(animated ? 6 : 4.4) && y>probe.y)probe.y=y;
              }
            }
        }
      }
      world.group.traverseVisible(o=>inspect(o));
      const sites=world.group.userData.sites || [];
      let poses=0;
      if (track.config.theme >= 8) {
        if (sites.length!==3 || !landmarks.length) throw Error("Incomplete scenery on course "+index);
        // 36 seconds covers a whole revolution of the slowest observation wheel.
        for(let i=0;i<=48;i++) {
          for(const o of world.moving) if(o.type==="scenic")o.run(i*.75);
          for(const root of landmarks) {
            root.updateMatrixWorld(true);
            root.traverseVisible(o=>inspect(o,true));
            poses++;
          }
        }
      }
      for(const geo of seen)if(!geo.userData.shared)geo.dispose();
      const bad=probes.filter(p=>p.y<-.04 || p.y>.35);
      return {sites:sites.length,poses,checks:probes.length,kib:Math.round(bytes/1024),meshes,count:bad.length,
        bad:bad.slice(0,4).map(v=>[v.d,+v.lane.toFixed(2),+v.y.toFixed(2)])};
    };
  });
  const ids=process.argv[2]?process.argv[2].split(",").map(Number):TRACKS.map((_,i)=>i);
  for(const i of ids){
    const r=await page.evaluate(index=>window.inspectTrack(index),i);
    console.log(i,TRACKS[i].name,r.checks,r.kib,r.meshes,r.count,JSON.stringify(r.bad));
    checked+=r.checks; sites+=r.sites; poses+=r.poses;
    if(r.count)failures.push(i);
  }
} finally {await browser.close();server.close()}
console.log("Sampled",checked,"road positions,",sites,"landmarks and",poses,"moving poses.");
assert.deepEqual(failures,[],"Tracks with missing road or obstructed driving lanes");
