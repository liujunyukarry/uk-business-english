// The grandstand crowd: small animals in coloured shirts, one draw for all
// of them. They hop and wave in the vertex shader, each to its own beat.
import * as T from "./vendor/three.module.js";

export const crowdTime = { value: 0 };
const FUR = [[0xf1c88e, 0xc98a55], [0xfdf0f0, 0xf4a9bb], [0xb7825a, 0xe9c6a2], [0xf0a55c, 0xfbe0bd], [0xf7f5ef, 0x2f3340], [0xffd95e, 0xff9a3d], [0xa9b2c4, 0xf4dfe0]];
const head = new T.SphereGeometry(1, 9, 6), drop = new T.SphereGeometry(1, 5, 4), chip = new T.OctahedronGeometry(1), bead = new T.SphereGeometry(1, 5, 3), peak = new T.ConeGeometry(1, 1, 5, 1, true), torso = new T.CylinderGeometry(.62, 1, 1, 8, 1, true), stick = new T.CylinderGeometry(1, 1, 1, 5, 1, true), sheet = new T.BoxGeometry(1, 1, 1);

export function crowd(seats) {
  const pos = [], normal = [], rgb = [], beat = [], index = [];
  const at = new T.Matrix4(), turn = new T.Quaternion(), euler = new T.Euler(), nm = new T.Matrix3(), v = new T.Vector3(), c = new T.Color();
  for (const { x, y, z, shirt, kind, up, sign, phase } of seats) {
    const [coat, trim] = FUR[kind];
    // Parts are placed for an animal that looks along -x, at the road.
    const part = (geo, colour, p, s, r = [0, 0, 0], arm = 0) => {
      at.compose(v.set(x + p[0], y + p[1], z + p[2]), turn.setFromEuler(euler.set(...r)), new T.Vector3(...s)); nm.getNormalMatrix(at); c.set(colour);
      const base = pos.length / 3, a = geo.attributes, n = a.position.count;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(a.position, i); const shade = .84 + .16 * v.y;
        v.applyMatrix4(at); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyNormalMatrix(nm); normal.push(v.x, v.y, v.z);
        rgb.push(c.r * shade, c.g * shade, c.b * shade); beat.push(phase, arm);
      }
      for (const i of geo.index?.array || Array.from({ length: n }, (_, i) => i)) index.push(base + i);
    };
    part(torso, shirt, [0, .36, 0], [.33, .74, .37]);
    part(head, coat, [-.02, 1.02, 0], [.37, .35, .39]);
    part(drop, trim, [-.33, .95, 0], [.1, .1, .15]);
    part(chip, kind === 5 ? 0xff8b3d : 0x2b2f3a, [-.43, .985, 0], [.05, .045, .065]);
    for (const s of [-1, 1]) {
      if (kind === 4) part(drop, trim, [-.31, 1.1, s * .16], [.05, .1, .085]);
      part(bead, 0x20242e, [-.355, 1.1, s * .155], [.035, .062, .046]);
      if (kind === 0) part(drop, trim, [.02, 1.0, s * .37], [.12, .24, .08], [s * .22, 0, 0]);
      else if (kind === 1) { part(drop, coat, [.02, 1.55, s * .15], [.085, .34, .1], [s * .16, 0, 0]); part(drop, trim, [-.05, 1.55, s * .15], [.04, .26, .055], [s * .16, 0, 0]); }
      else if (kind === 3 || kind === 6) part(peak, kind === 3 ? 0xd8843a : 0x8b95aa, [0, 1.4, s * .22], [.13, .26, .13], [s * .25, 0, 0]);
      else if (kind !== 5) part(drop, kind === 4 ? trim : coat, [.02, 1.32, s * .27], [.09, .14, .14]);
      // Paws up on one side, on both, or resting.
      const raised = up === 2 || (up === 1 && s === 1);
      if (raised) { part(stick, shirt, [-.05, .84, s * .45], [.085, .5, .085], [-s * .42, 0, 0], .5); part(drop, coat, [-.05, 1.12, s * .56], [.1, .11, .1], [0, 0, 0], 1); }
      else { part(stick, shirt, [-.12, .44, s * .36], [.085, .42, .085], [s * .5, 0, -.5]); part(drop, coat, [-.24, .27, s * .42], [.1, .1, .1]); }
    }
    if (kind === 5) part(peak, trim, [0, 1.42, 0], [.07, .16, .07]);
    if (sign) { part(stick, 0xf7ecd2, [-.05, 1.36, .56], [.025, .6, .025], [0, 0, 0], 1); part(sheet, sign, [-.05, 1.72, .56], [.05, .42, .66], [0, 0, 0], 1.4); part(sheet, 0xfffaf0, [-.082, 1.72, .56], [.02, .27, .5], [0, 0, 0], 1.4); part(chip, sign, [-.1, 1.72, .56], [.02, .12, .12], [0, 0, 0], 1.4); }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(normal, 3)); geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3)); geo.setAttribute("beat", new T.Float32BufferAttribute(beat, 2)); geo.setIndex(index);
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .75 });
  m.onBeforeCompile = shader => {
    shader.uniforms.crowd = crowdTime;
    shader.vertexShader = "uniform float crowd;\nattribute vec2 beat;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
	float hop = max( 0., sin( crowd * ( 5.2 + 1.6 * fract( beat.x * 3.7 ) ) + beat.x * 6.283 ) ) * step( .42, fract( beat.x * 5.3 + crowd * .11 ) );
	transformed.y += .26 * hop;
	transformed.z += beat.y * .14 * sin( crowd * 7.4 + beat.x * 6.283 );`);
  };
  m.customProgramCacheKey = () => "crowd";
  const mesh = new T.Mesh(geo, m);
  mesh.receiveShadow = true;
  return mesh;
}
