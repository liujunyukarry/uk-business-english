// Render all chassis by default. Use --pilots for the six updated portraits.
// Leave the two unchanged legacy portraits in place.
// Run locally with CHROME_PATH set if Chrome is not on the standard channel.
import { writeFile } from "node:fs/promises";
import { launch, serve } from "../tests/e2e/browser.js";
import { KARTS } from "../dist/race.js";

if (process.env.PAWKART_URL) throw Error("Render from the local build with PAWKART_URL unset");
const pilots = process.argv.includes("--pilots");
const models = pilots ? ["gold","white","bear","bunny","nova","milo"] : Object.keys(KARTS);
const server = await serve();
let browser;
try {
  browser = await launch({ webgl: true });
  const page = await browser.newPage();
  await page.route(server.url, route => route.fulfill({ contentType:"text/html", body:"<!doctype html>" }));
  await page.goto(server.url);
  await page.evaluate(async pilots => {
    const T = await import("./vendor/three.module.js");
    const { RoomEnvironment } = await import("./vendor/RoomEnvironment.js");
    const { createShowroomKart, createKart, animateKart, setEnvironment, modelsReady } = await import("./art.js");
    await modelsReady;
    const renderer = new T.WebGLRenderer({ alpha:true, antialias:true });
    renderer.setSize(432,432,false);
    renderer.toneMapping = T.NeutralToneMapping;
    const scene = new T.Scene(), pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
    scene.environmentIntensity = .32;
    setEnvironment(scene.environment);
    pmrem.dispose();
    scene.add(new T.HemisphereLight(0xfff8ed,0x99a9b1,1.8));
    const key = new T.DirectionalLight(0xffedce,2.3);
    key.position.set(-3,6,4);
    scene.add(key);
    const camera = new T.PerspectiveCamera(35,1,.1,50);
    camera.position.set(3.75,2.51,4.61);
    camera.lookAt(0,.56,.09);
    if (pilots) {
      camera.position.set(3.55,2.8,5.94);
      camera.lookAt(0,1.16,.08);
    }
    const output = document.createElement("canvas");
    output.width = output.height = 180;
    const ctx = output.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    window.renderKart = id => {
      const model = pilots ? createKart(id,1,"classic") : createShowroomKart(id);
      model.rotation.y = -.35;
      scene.add(model);
      if (pilots) animateKart(model,.58,null,1/60,true,{camera});
      // Fit actual chassis vertices in clip space. Transparent underglow
      // planes have a much wider footprint than the wheels and winglets.
      camera.zoom=1;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      model.updateMatrixWorld(true);
      const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      const screen=new T.Matrix4(), point=new T.Vector3(), bounds=new T.Box3();
      model.traverseVisible(o=>{
        if (!o.isMesh || o.material.transparent) return;
        screen.multiplyMatrices(vp,o.matrixWorld);
        const verts = o.geometry.attributes.position;
        for(let i=0;i<verts.count;i++) bounds.expandByPoint(point.fromBufferAttribute(verts,i).applyMatrix4(screen));
      });
      const center=bounds.getCenter(new T.Vector3()), size=bounds.getSize(new T.Vector3());
      camera.zoom=1.84/Math.max(size.x,size.y);
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8]=center.x*camera.zoom;
      camera.projectionMatrix.elements[9]=center.y*camera.zoom;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      renderer.render(scene,camera);
      ctx.clearRect(0,0,180,180);
      ctx.drawImage(renderer.domElement,0,0,180,180);
      scene.remove(model);
      model.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
      return output.toDataURL("image/webp",.93).split(",")[1];
    };
  },pilots);
  const output = new Map();
  for (const id of models) {
    const data = await page.evaluate(id => window.renderKart(id),id);
    const bytes = Buffer.from(data, "base64");
    if (bytes.length < 1800 || bytes.toString("ascii",8,12)!=="WEBP") throw Error("Invalid render for "+id);
    output.set(id,bytes);
  }
  for (const [id,bytes] of output)
    await writeFile(new URL("../dist/assets/garage/"+id+".webp",import.meta.url),bytes);
  console.log(output.size+" "+(pilots?"pilot":"kart")+" renders. Run npm run stamp to update the build.");
} finally {
  await browser?.close();
  server.close();
}
