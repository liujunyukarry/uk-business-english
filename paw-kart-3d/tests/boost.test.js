import assert from "node:assert/strict";
import test from "node:test";
import * as T from "../dist/vendor/three.module.js";
import { KARTS } from "../dist/race.js";
import { boostRing, exhaustColours, jetParticles, speedTrail } from "../dist/boost-fx.js";

test("each kart has a distinct pair of nitro colours, independent of the driver", () => {
  const palettes = Object.keys(KARTS).map(exhaustColours);
  assert.equal(new Set(palettes.map(p => p.join(","))).size,32);
  assert.ok(palettes.every(([a,b]) => a !== b && a >= 0 && b <= 0xffffff));
  assert.deepEqual(exhaustColours("missing"),exhaustColours("classic"));
});

test("trails form at 30, 60, 90, 120 and 144 Hz, freeze on pause and clear after a rescue", () => {
  for (const hz of [30,60,90,120,144]) {
    const tr = speedTrail(), anchor = new T.Vector3();
    const update = t => tr.update(anchor.set(2,0,38*t),true,0x61f3ff,t,0x2756ff);
    for (let i=0;i<=hz;i++) update(i/hz);
    const geo = tr.mesh.geometry;
    assert(tr.mesh.visible, "no light trail at "+hz+" Hz");
    assert(geo.drawRange.count>=10*24 && geo.drawRange.count<=25*24);
    const pos = geo.attributes.position.array;
    assert(pos.every(Number.isFinite));
    assert.equal(pos[8],38);
    assert(pos[(geo.drawRange.count/24)*15+8]<26);
    const before = pos.slice();
    for (let i=0;i<8;i++) update(1);
    assert.deepEqual(pos,before);
    tr.update(anchor,false,0x61f3ff,1.5);
    assert.equal(tr.mesh.visible,false);
    update(2);
    update(2.05);
    assert(tr.mesh.visible);
    update(4);
    assert(!tr.mesh.visible);
    tr.clear();
    assert(!tr.mesh.visible);
  }
});

test("ignition shards settle into a bounded stream, with a lighter budget on low quality", () => {
  const jet = jetParticles();
  const geo = jet.mesh.geometry, pos = geo.attributes.position.array;
  const draw = (age,low=false,drive=1) => {
    jet.update(25+age,age,.74,2.6,new T.Color(0xffffaa),new T.Color(0xff6500),drive,low);
    return geo.drawRange.count;
  };
  const burst = draw(.1), stream = draw(.6);
  assert(burst > stream && burst<=geo.index.count);
  assert(draw(.1,true)<burst && draw(.6,true)<stream);
  assert.equal(draw(.06),burst);
  assert(pos.every(Number.isFinite) && geo.attributes.color.array.every(Number.isFinite));
  const first = pos.slice();
  draw(.06);
  assert.deepEqual(pos,first);
  draw(1,true,0);
  assert.equal(jet.mesh.visible,false);
  assert.equal(geo.attributes.position.array,pos);
});

test("the two ignition arcs leave the central sight line clear and fade within a short boost", () => {
  const ring = boostRing(), at = new T.Vector3(), q = new T.Quaternion();
  const pos = ring.mesh.geometry.attributes.position;
  for (let i=0;i<pos.count;i++) assert(Math.abs(pos.getX(i))>.32);
  ring.fire(0x35faff,1.25);
  ring.update(at,q,.06);
  assert.ok(ring.mesh.visible);
  const alpha=ring.mesh.material.opacity;
  ring.update(at,q,0);
  assert.equal(ring.mesh.material.opacity,alpha);
  ring.update(at,q,.16);
  assert.ok(ring.mesh.material.opacity < alpha);
  ring.update(at,q,.2);
  assert.equal(ring.mesh.visible,false);
});
