// Generate all course cards from the same scenery, lighting and road sampler
// as the race. Override individual camera locations after inspecting the sheet.
import {writeFile} from "node:fs/promises";
import {launch,serve} from "../tests/e2e/browser.js";
import {TRACKS} from "../dist/race.js";

if(process.env.PAWKART_URL)throw Error("Use a local build for thumbnails");
const locations=[
  .08,.076,.345,.318,.346,.33,.66,.68,.136,.074,.119,.106,
  .347,.701,.345,.091,.389,.285,.686,.063,.389,.483,.485,.389,
  .389,.105,.576,.52,.75,.193,.845,.332,.575,
  // Distinct views through the launch, mine and reef landmarks by tier.
  .229,.445,.121, .873,.782,.123, .495,.435,.345,
  .789,.118,.124, .473,.028,.126
];
if(locations.length!==TRACKS.length) throw Error("Specify a camera location for each track");
const ids=process.argv[2]?process.argv[2].split(",").map(Number):TRACKS.map((_,i)=>i);
const server=await serve(),browser=await launch({webgl:true});
try{
  const page=await browser.newPage();
  await page.route(server.url,r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));
  await page.goto(server.url);
  await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {createWorld,springRig,boostPad}=await import("./art.js");
    const {Race,SPRING}=await import("./race.js");
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(540,255,false);
    renderer.toneMapping=T.NeutralToneMapping;
    const out=document.createElement("canvas"),ctx=out.getContext("2d");
    out.width=360;out.height=170;
    window.renderCourse=([index,fraction])=>{
      const race=new Race({track:index,format:"trial"}), track=race.track;
      const scene=new T.Scene(),world=createWorld(track),a=world.atmos;
      const sun=new T.DirectionalLight(a.sun.colour,a.sun.intensity);
      sun.position.set(...a.sun.dir);
      scene.background=new T.Color(a.fog[0]);scene.fog=new T.Fog(...a.fog);
      scene.add(world.group,new T.HemisphereLight(...a.hemi),sun);
      for(const plate of race.springs){
        const rig=springRig(track,plate,SPRING.gate);
        rig.update({time:0,gap:()=>0},0,true); // raise the deck to its rest height
        scene.add(rig.root);
      }
      for(const pad of race.pads) {
        const s=track.sample(pad.distance,pad.lane),g=boostPad();
        g.position.copy(s.p);g.position.y+=.09;
        g.rotation.set(-Math.asin(s.t.y),s.yaw,s.roll,"YXZ");scene.add(g);
      }
      const d=fraction*track.length, turn=Math.sign(track.curvature(d+16));
      const camera=new T.PerspectiveCamera(55,360/170,.1,900);
      camera.position.copy(track.sample(d,turn*2.35).p);
      camera.position.y+=index%3===0?3.82:3.35;
      const aim=track.sample(d+24).p;
      aim.y+=2.91;camera.lookAt(aim);
      world.sky.position.copy(camera.position);
      renderer.render(scene,camera);
      ctx.imageSmoothingQuality="high";
      ctx.drawImage(renderer.domElement,0,0,360,170);
      scene.traverse(o=>{if(o.geometry&&!o.geometry.userData.shared)o.geometry.dispose()});
      return out.toDataURL("image/webp",.91).split(",")[1];
    };
  });
  for(const i of ids){
    const data=await page.evaluate(pair=>window.renderCourse(pair),[i,locations[i]]);
    const b=Buffer.from(data,"base64");
    if(b.toString("ascii",8,12)!=="WEBP"||b.length<1500)throw Error("Empty course "+i);
    await writeFile(new URL("../dist/assets/courses/"+i+".webp",import.meta.url),b);
    console.log(i,TRACKS[i].name,b.length);
  }
}finally{await browser.close();server.close()}
