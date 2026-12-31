// Wheel poses are entirely visual. The race integrates one velocity per
// kart, irrespective of tyre size, chassis roll or animation frame rate.
import * as T from "./vendor/three.module.js";

const hub = new T.Vector3();
const up = new T.Vector3(0, 1, 0);
const level = new T.Quaternion(), steer = new T.Quaternion(), aim = new T.Quaternion();

export function fitAxles(wheels) {
  // The original models place the pivot at the inside edge of the tyre,
  // under a scaled parent. The newer wheels pivot through the centre.
  for (const w of wheels) {
    w.pivot.getWorldPosition(hub);
    w.radius = hub.y;
    w.restY = w.pivot.position.y;
    w.scale = w.radius / w.restY;
    w.x = hub.x;
    w.z = hub.z;
    w.trackX = hub.x;
    if (w.mesh.geometry) {
      if (!w.mesh.geometry.boundingBox) w.mesh.geometry.computeBoundingBox();
      w.mesh.geometry.boundingBox.getCenter(hub);
      w.trackX = w.mesh.localToWorld(hub).x;
    }
  }
}

// Work in the road frame. The parent kart already carries the gradient
// and bank of the track. Stabilise the axle against only the *extra*
// pitch and roll of the sprung mass. Leave hops and hover travel intact.
export function rollAxles(body, wheels, speed, dt, curve, turn, unload, rise) {
  body.updateMatrix();
  const e = body.matrix.elements, grip = 1 - unload;
  level.setFromAxisAngle(up, body.rotation.y);
  level.premultiply(aim.copy(body.quaternion).invert());
  for (const w of wheels) {
    const y = e[1]*w.x + e[5]*w.radius + e[9]*w.z + e[13];
    w.pivot.position.y = w.restY + grip * (w.radius + rise - y) / (e[5] * w.scale);
    steer.setFromAxisAngle(up, w.front ? turn : 0);
    w.pivot.quaternion.copy(steer).slerp(aim.copy(level).multiply(steer), grip);
    // On a left bend (+yaw), the +x wheel follows the shorter arc.
    const advance = Math.max(.65, Math.min(1.35, 1 - curve * w.trackX));
    w.mesh.rotation.x += speed * dt * advance / w.radius;
  }
}

// The lower steering joint drops into the dashboard. Extending the hub
// axis in a straight line would run above low bonnets and out of the nose.
// All drivers share the same two meshes, including the ribbed outer boot.
export const WHEEL_TILT = .52;
export function steeringColumn(detail) {
  const sin = Math.sin(WHEEL_TILT), cos = Math.cos(WHEEL_TILT);
  // In body space, from the mounting foot to the steering shaft.
  const rings = [[.109,-.71,.37,0],[.092,-.285,.37,0],[.085,-.206,.346,.54]];
  const shaft = (t,r) => rings.push([r,-sin*t,cos*t,Math.PI/2-WHEEL_TILT]);
  shaft(.335,.078);
  if (detail) {
    shaft(.32,.084);
    shaft(.299,.084);
    shaft(.292,.061);
    shaft(.264,.061);
    shaft(.256,.067);
    shaft(.236,.067);
  }
  shaft(.225,.038);
  shaft(.016,.031);
  const segments = detail ? 12 : 7;
  const geo = new T.LatheGeometry(rings.map(([r,y]) => new T.Vector2(r,y)),segments);
  const pos = geo.attributes.position;
  for (let i=0; i<pos.count; i++) {
    const [,y,z,a] = rings[i%rings.length], offset = pos.getZ(i);
    pos.setXYZ(i,pos.getX(i),y+Math.sin(a)*offset,z+Math.cos(a)*offset);
  }
  geo.rotateX(-WHEEL_TILT);
  geo.computeVertexNormals();
  // The wrap has split vertices. Average both normals for a continuous highlight.
  const normal = geo.attributes.normal, n = new T.Vector3(), tail = segments*rings.length;
  for (let i=0; i<rings.length; i++) {
    n.fromBufferAttribute(normal,i).add(new T.Vector3().fromBufferAttribute(normal,i+tail)).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
    normal.setXYZ(i+tail,n.x,n.y,n.z);
  }
  geo.userData.shared = true;
  return geo;
}
