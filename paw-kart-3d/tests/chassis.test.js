import assert from "node:assert/strict";
import test from "node:test";
import * as T from "../dist/vendor/three.module.js";
import {fitAxles, rollAxles} from "../dist/chassis.js";

function sampleChassis(scale) {
  const body = new T.Group(), mount = new T.Group(), wheels = [];
  mount.scale.setScalar(scale);
  body.add(mount);
  for (const side of [-1,1]) for (const front of [true,false]) {
    const pivot = new T.Group(), mesh = new T.Group();
    pivot.position.set(side*.85, front ? .36 : .46, front ? .92 : -.76).divideScalar(scale);
    mount.add(pivot);
    pivot.add(mesh);
    wheels.push({mesh,pivot,front});
  }
  fitAxles(wheels);
  return {body,wheels};
}

test("both axle sizes keep rolling contact under braking, lean, countersteer and drift yaw", () => {
  for (const scale of [1,2.05]) {
    const {body,wheels} = sampleChassis(scale);
    for (const yaw of [-.57,0,.57]) for (const roll of [-.14,0,.14]) for (const pitch of [-.11,.07]) {
      body.position.y = .045;
      body.rotation.set(pitch,yaw,roll,"YXZ");
      rollAxles(body,wheels,38,1/60,.021,-.24,0,-.035);
      for (const w of wheels) {
        const p=w.pivot.getWorldPosition(new T.Vector3());
        const axle=new T.Vector3(1,0,0).transformDirection(w.pivot.matrixWorld);
        assert.ok(Math.abs(p.y-w.radius+.035)<1e-6);
        assert.ok(Math.abs(axle.y)<1e-6);
        assert.ok(Math.abs(Math.atan2(-axle.z,axle.x)-yaw+(w.front?.24:0))<1e-6);
      }
    }
  }
});

test("wheel spin integrates distance and differential travel independently of refresh rate", () => {
  for (const hz of [30,60,90,120]) {
    const {body,wheels} = sampleChassis(1);
    for (let i=0; i<hz; i++) rollAxles(body,wheels,35,1/hz,.025,0,0,0);
    const metres = wheels.map(w => w.mesh.rotation.x * (w.front ? .36 : .46));
    assert.ok(metres[0] > metres[2]);
    for (const [i,w] of wheels.entries()) assert.ok(Math.abs(metres[i]-35*(1-w.x*.025)) < 1e-6);
    assert.ok(Math.abs((metres[0]+metres[2])/2-35)<1e-6);
  }
});

test("landing does not pin the drift hop, a hover transformation or a re-used garage model", () => {
  const {body,wheels}=sampleChassis(2.05);
  body.position.y=.21;
  body.rotation.set(.13,.35,-.08,"YXZ");
  rollAxles(body,wheels,0,0,0,0,0,.29);
  for(const w of wheels) assert.ok(Math.abs(w.pivot.getWorldPosition(new T.Vector3()).y-w.radius-.29)<1e-6);
  rollAxles(body,wheels,0,0,0,0,1,0);
  for(const w of wheels) assert.equal(w.pivot.position.y,w.restY);
  body.rotation.set(0,0,0,"YXZ");
  body.position.y=.01;
  rollAxles(body,wheels,0,0,0,0,0,0);
  for(const w of wheels) assert.ok(Math.abs(w.pivot.getWorldPosition(new T.Vector3()).y-w.radius)<1e-6);
});
