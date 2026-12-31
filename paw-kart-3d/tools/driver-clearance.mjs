// Check the actual camera and steering mounts after changing a driver, a
// bonnet or a cockpit. Includes the three higher cowl families and every trim.
// Ray hits are against opaque vehicle geometry, not the glove, wheel or pilot.
import assert from "node:assert/strict";
import { launch, serve } from "../tests/e2e/browser.js";
import { KARTS, CHARACTERS } from "../dist/race.js";

const server = await serve(), browser = await launch(), failures = [];
let poses = 0, rays = 0, edge = Infinity, separation = Infinity;
try {
  const page = await browser.newPage();
  await page.route(server.url, route => route.fulfill({ contentType:"text/html", body:"<!doctype html>" }));
  await page.goto(server.url);
  await page.evaluate(async () => {
    const T = await import("./vendor/three.module.js");
    const { createKart, animateKart, modelsReady } = await import("./art.js");
    await modelsReady;
    const { framePortrait, GRIP_VIEW } = await import("./driver-view.js");
    const { CHARACTERS } = await import("./race.js");
    const ray = new T.Raycaster(), camera = new T.PerspectiveCamera(), dir = new T.Vector3();
    const aim = new T.Vector3(), world = new T.Vector3(), image = new T.Vector3();
    const hands = [new T.Vector3(),new T.Vector3()];
    // Portrait, compact landscape with safe margins, and tablet. Use the
    // live camera's projection, measuring pixels inside the gesture area.
    const sizes = [[390,844,12,68,366,614],[568,320,16,49,536,211],[1024,768,12,68,1000,542]];
    window.checkCockpit = body => {
      const result = { failed:[], poses:0, rays:0, edge:Infinity, separation:Infinity };
      for (const {id} of CHARACTERS) {
        const kart = createKart(id,1,body);
        const d = kart.userData, candidates = [];
        kart.position.y = .027;
        kart.rotation.y = GRIP_VIEW.yaw;
        d.flag.parent.visible = false;
        kart.traverseVisible(node => {
          if (!node.isMesh || node.material.transparent) return;
          for (let a=node; a; a=a.parent) {
            if (a===d.driver || a===d.wheel.mount || d.limbs.arms.some(b => b.sleeve===a || b.hand===a)) return;
          }
          candidates.push(node);
        });
        // Measure the centre of the actual bottom ring against the opaque
        // bonnet. A fixed-length column used to stop in mid air on low cars.
        kart.updateMatrixWorld(true);
        const {column} = d.wheel, g = column.geometry, count = g.parameters.segments;
        const foot = new T.Vector3();
        for (let j=0; j<count; j++)
          foot.add(world.fromBufferAttribute(g.attributes.position,j*g.parameters.points.length));
        column.localToWorld(foot.divideScalar(count));
        ray.far = 1;
        ray.set(aim.copy(foot).add(new T.Vector3(0,1,0)),dir.set(0,-1,0));
        if (!ray.intersectObjects(candidates,false).length) result.failed.push({id,body,detached:true});
        for (const steer of [-.96,-.48,0,.48,.96]) {
          d.vis.wheel = -steer*.85;
          animateKart(kart,.36,{steer,finish:null},.2,false,{reduced:true});
          kart.updateMatrixWorld(true);
          const hub = d.wheel.mount.position;
          for (const [w,h,left,top,width,height] of sizes) {
            const x = left+width/2, y = top+height/2;
            framePortrait(camera,{...GRIP_VIEW,grip:true,width,height,x,y},hub,w,h);
            camera.updateMatrixWorld(true);
            for (const [i,arm] of d.limbs.arms.entries()) {
              world.setFromMatrixPosition(arm.hand.matrixWorld);
              image.copy(world).project(camera);
              const room = Math.min(width/2-Math.abs(w*(1+image.x)/2-x),
                height/2-Math.abs(h*(1-image.y)/2-y));
              result.edge = Math.min(result.edge,room);
              if (room < 24) result.failed.push({id,body,steer,i,w,room});
              if (w !== sizes[0][0]) continue;
              hands[i].copy(world);
              // Stop at the near surface of the glove, not inside the palm.
              ray.far = dir.subVectors(world,camera.position).length()-.086;
              ray.set(camera.position,dir.normalize());
              if (ray.intersectObjects(candidates,false).length) result.failed.push({id,body,steer,i,obstruction:true});
              result.rays++;
            }
          }
          aim.set(0,hub.y+.11,hub.z-.05).applyMatrix4(kart.matrixWorld);
          dir.subVectors(camera.position,aim).normalize();
          const projected = hands[0].sub(hands[1]).projectOnPlane(dir).length();
          result.separation = Math.min(result.separation,projected);
          if (projected < .19) result.failed.push({id,body,steer,projected});
          result.poses++;
        }
      }
      return result;
    };
  });
  for (const {id} of Object.values(KARTS)) {
    const r = await page.evaluate(k => window.checkCockpit(k),id);
    console.log(id, r.poses, r.rays, r.failed.length, JSON.stringify(r.failed.slice(0,3)));
    poses += r.poses;
    rays += r.rays;
    edge = Math.min(edge,r.edge);
    separation = Math.min(separation,r.separation);
    failures.push(...r.failed);
  }
} finally {
  await browser.close();
  server.close();
}
console.log({poses,rays,edge,separation,failures:failures.length});
assert.equal(poses, CHARACTERS.length*Object.keys(KARTS).length*5);
assert.equal(rays,poses*2);
assert.deepEqual(failures,[]);
