// Premium kart bodies (车型) for the garage: 闪电 GT, 喷射火箭 and 幻影星舰.
// The classic body is the Kenney kart (kart-assets.js). These are built from
// extruded profiles, lathes and primitives, then merged per material so each
// body costs a handful of draw calls. Body space matches the Kenney kart:
// +z forward, y up, ground at y = 0, the seat around z = -0.2 and the steering
// column near (0, 0.9, 0.2), so every driver fits every body. (+x is the
// kart's left side.)
//
// v2.6: every body transforms for a boost (变形). Its moving parts are built
// as their own small merged groups with a folded pose and a deployed pose
// (`rig.parts`), plus spinners (`rig.spin`), wheels that fold flat for hover
// mode (`rig.tilt`) and a ride-height change (`rig.lift`); animateKart blends
// between the poses with a springy 0..1 transform amount. Exhaust flames have
// a moving parent, so they follow the actual pipe during deployment.
import * as T from "./vendor/three.module.js";
import { mergeGeometries } from "./vendor/utils/BufferGeometryUtils.js";

const cache = new Map();
// Reflections (v2.6): paint and metal reflect the scene's environment map
// at their own strength (the scene default is a faint 0.24), so the bodies
// read as glossy car paint and chrome rather than flat plastic.
let environment = null;
export function setEnvironment(texture) {
  environment = texture;
  for (const m of cache.values())
    if (m.userData.reflect) {
      m.envMap = texture;
      m.needsUpdate = true;
    }
}
const std = (key, opts, reflect = 0) => {
  if (!cache.has(key)) {
    const m = new T.MeshStandardMaterial(opts);
    if (reflect) {
      m.userData.reflect = true;
      m.envMap = environment;
      m.envMapIntensity = reflect;
    }
    cache.set(key, m);
  }
  return cache.get(key);
};
// Car paint: a clear coat over a metallic base.
const paint = (key, color, { metalness = 0.45, roughness = 0.34, reflect = 1.1 } = {}) => {
  if (!cache.has(key)) {
    const m = new T.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat: 0.76, clearcoatRoughness: 0.23 });
    m.userData.reflect = true;
    m.envMap = environment;
    m.envMapIntensity = reflect;
    cache.set(key, m);
  }
  return cache.get(key);
};
// Neon parts glow brighter during a boost: each body keeps its own copies of
// its glowing materials so one kart's boost does not light up the others.
const glowing = (colour, extra = {}) => {
  const m = new T.MeshBasicMaterial({ color: colour, toneMapped: false, ...extra });
  m.userData.noShadow = true;
  return m;
};
// Independent of paint and nitro trim. Keep the lenses in one batch per
// moving part, so the light travels with a folding wing. No point lights.
function stopLens() {
  const m = glowing(0x982132);
  m.userData.stopLens = true;
  return m;
}
// Soft oval light pool for the neon underglow (shared texture).
let poolTexture = null;
function pool() {
  if (!poolTexture) {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 128;
    const x = c.getContext("2d"),
      grad = x.createRadialGradient(32, 64, 0, 32, 64, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.55, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    x.setTransform(1, 0, 0, 2, 0, -64); // stretch the circle into an oval
    x.fillStyle = grad;
    x.fillRect(0, 0, 64, 128);
    poolTexture = new T.CanvasTexture(c);
  }
  return poolTexture;
}
const underglow = (colour, opacity) =>
  glowing(colour, { map: pool(), transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false });

const M = (p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) =>
  new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s));

// The player and showroom use the original high-resolution surfaces.
// Synchronous builds of the seven small rivals use fewer edge loops but
// preserve the edition, paint, silhouette, wheel pivots and moving pieces.
let compact=false;
function resolution(geo) {
  if(!compact) return geo;
  if(geo===unitSphere) return smallOrb;
  if(geo===unitCyl) return smallTube;
  if(geo===softBox) return unitBox;
  const p=geo.parameters;
  if(geo.type==="TorusGeometry" && p.tubularSegments>12)
    return new T.TorusGeometry(p.radius,p.tube,4,Math.min(14,p.tubularSegments),p.arc);
  if(geo.type==="SphereGeometry" && p.widthSegments>12)
    return new T.SphereGeometry(p.radius,12,8,p.phiStart,p.phiLength,p.thetaStart,p.thetaLength);
  return geo;
}

// Index every part before merging. Smooth rims share vertices instead of
// sending a separate copy of each position, normal and UV per triangle.
class Parts {
  constructor() {
    this.sets = new Map();
  }
  add(geo, mat, matrix = null) {
    const g = resolution(geo).clone();
    if(!g.index) {
      const n=g.attributes.position.count;
      const index=n>=65535?new Uint32Array(n):new Uint16Array(n);
      for(let i=0;i<n;i++)index[i]=i;
      g.setIndex(new T.BufferAttribute(index,1));
    }
    if (matrix) g.applyMatrix4(matrix);
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((g.attributes.position.count * 2) | 0), 2));
    if (!this.sets.has(mat)) this.sets.set(mat, []);
    this.sets.get(mat).push(g);
    return this;
  }
  // The complete pivot still steers, folds and spins. Keep the coloured
  // spoke pattern and hub in one draw on each of the 28 rival wheels.
  compactWheel(group) {
    const parts = [];
    for (const [material, geometries] of this.sets) {
      const { r, g, b } = material.color;
      for (const geometry of geometries) {
        const rgb = new Uint16Array(geometry.attributes.position.count * 3);
        for (let i = 0; i < rgb.length; i += 3) {
          rgb[i] = Math.round(Math.min(1,r)*65535);
          rgb[i+1] = Math.round(Math.min(1,g)*65535);
          rgb[i+2] = Math.round(Math.min(1,b)*65535);
        }
        geometry.setAttribute("color", new T.BufferAttribute(rgb,3,true));
        geometry.deleteAttribute("uv");
        parts.push(geometry);
      }
    }
    const mesh = new T.Mesh(mergeGeometries(parts),
      std("compact-wheel", {vertexColors:true, metalness:.14, roughness:.59}, .38));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  build(group, { shadows = true } = {}) {
    for (const [mat, geos] of this.sets) {
      const geometry=geos.length===1?geos[0]:mergeGeometries(geos);
      if(!mat.map) geometry.deleteAttribute("uv");
      const mesh = new T.Mesh(geometry, mat);
      mesh.castShadow = shadows && !mat.userData.noShadow;
      mesh.receiveShadow = !mat.userData.noShadow;
      group.add(mesh);
    }
    return group;
  }
}

// A side profile (z, y pairs) extruded across x, centred, with rounded edges.
function profile(points, width, bevel = 0.05) {
  const shape = new T.Shape(points.map(([z, y]) => new T.Vector2(z, y)));
  const g = new T.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, width - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: compact ? 1 : 4,
    curveSegments: 14,
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2); // shape x -> body z, extrusion -> body x
  g.computeVertexNormals();
  return g;
}
// A smooth profile from a spline through the points.
function smoothProfile(points, width, bevel = 0.05, samples = 56) {
  const curve = new T.SplineCurve(points.map(([z, y]) => new T.Vector2(z, y)));
  return profile(
    curve.getPoints(compact ? Math.min(18,samples) : samples).map((v) => [v.x, v.y]),
    width,
    bevel,
  );
}
// A flat plate seen from above: an (x, z) outline, `thick` tall, centred on
// y = 0, with softened edges. For wings and fins that lie in the x-z plane.
function plate(points, thick, bevel = 0.012) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, z)));
  const g = new T.ExtrudeGeometry(shape, {
    depth: Math.max(0.004, thick - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: compact ? 1 : 2,
    curveSegments: 8,
  });
  g.rotateX(Math.PI / 2); // shape y -> body z; extrusion -> -y
  g.translate(0, thick / 2 - bevel, 0);
  g.computeVertexNormals();
  return g;
}
// Solid of revolution about the z axis (radius, z pairs).
function lathe(points, segments = 36) {
  const g = new T.LatheGeometry(
    points.map(([r, z]) => new T.Vector2(Math.max(0.0001, r), z)),
    compact ? Math.min(14,segments) : segments,
  );
  g.rotateX(Math.PI / 2); // lathe axis y -> body z
  return g;
}
const unitBox = new T.BoxGeometry(1, 1, 1),
  unitCyl = new T.CylinderGeometry(1, 1, 1, 28),
  unitSphere = new T.SphereGeometry(1, 24, 16),
  smallTube = new T.CylinderGeometry(1,1,1,10),
  smallOrb = new T.SphereGeometry(1,10,7);
// A box with rounded edges (unit size, scaled by the matrix).
const softBox = (() => {
  const s = new T.Shape(),
    r = 0.18;
  s.moveTo(-0.5 + r, -0.5);
  s.lineTo(0.5 - r, -0.5);
  s.quadraticCurveTo(0.5, -0.5, 0.5, -0.5 + r);
  s.lineTo(0.5, 0.5 - r);
  s.quadraticCurveTo(0.5, 0.5, 0.5 - r, 0.5);
  s.lineTo(-0.5 + r, 0.5);
  s.quadraticCurveTo(-0.5, 0.5, -0.5, 0.5 - r);
  s.lineTo(-0.5, -0.5 + r);
  s.quadraticCurveTo(-0.5, -0.5, -0.5 + r, -0.5);
  const g = new T.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -0.4);
  g.computeVertexNormals();
  return g;
})();

// --- Transformation rig ----------------------------------------------------------
// A moving part: its own merged group at `at`, built by `build(parts)`, posed
// between `from` (folded) and `to` (deployed): { p: offset, r: euler, s: scale }.
// `span` staggers it within the transform (0..1), so parts unfold in sequence.
function piece(g, at, build, from = {}, to = {}, span = [0, 1]) {
  const obj = new T.Group();
  obj.position.set(...at);
  g.add(obj);
  const parts = new Parts();
  build(parts);
  parts.build(obj, { shadows: false }); // small moving parts: no shadow pass draw calls
  const pose = (o) => ({
    p: new T.Vector3(...(o.p || [0, 0, 0])).add(obj.position),
    r: o.r || [0, 0, 0],
    s: o.s || [1, 1, 1],
  });
  const part = { obj, from: pose(from), to: pose(to), span };
  poseRig({ parts: [part], spin: [], tilt: 0, lift: 0 }, 0);
  return part;
}
const smooth = (x) => x * x * (3 - 2 * x);
// Pose a rig at transform amount m (0 folded .. 1 deployed; a little more
// while the spring overshoots, which every part follows past its pose).
export function poseRig(rig, m) {
  for (const part of rig.parts) {
    const [a, b] = part.span,
      k = m <= 1 ? smooth(Math.min(1, Math.max(0, (m - a) / (b - a)))) : 1 + (m - 1) * 1.4,
      { from, to, obj } = part;
    obj.position.lerpVectors(from.p, to.p, k);
    obj.rotation.set(from.r[0] + (to.r[0] - from.r[0]) * k, from.r[1] + (to.r[1] - from.r[1]) * k, from.r[2] + (to.r[2] - from.r[2]) * k);
    obj.scale.set(from.s[0] + (to.s[0] - from.s[0]) * k, from.s[1] + (to.s[1] - from.s[1]) * k, from.s[2] + (to.s[2] - from.s[2]) * k);
    obj.visible = !part.hideFolded || k > 0.02;
  }
}

// Ribbed rubber on the lathed surface. The two shoulders are mirror
// images and the tread crosses the longitude seam. Mipmaps soften the
// grooves at speed. Only the local driver's detailed tyre samples the map.
function treadRubber() {
  if (cache.has("tread")) return cache.get("tread");
  const tile = document.createElement("canvas");
  tile.width = 512;
  tile.height = 256;
  const c = tile.getContext("2d");
  c.fillStyle = "#303643";
  c.fillRect(0,0,512,256);
  for (const side of [0,1]) {
    c.save();
    if (side) { c.translate(0,256); c.scale(1,-1); }
    c.fillStyle="#242934";
    c.fillRect(0,0,512,48);
    c.fillStyle="#171d29";
    c.fillRect(0,85,512,14);
    c.fillRect(0,126,512,2);
    c.fillStyle="#434957";
    c.fillRect(0,47,512,2);
    c.fillRect(0,81,512,2);
    for(let i=-1;i<=32;i++) {
      const x=16*i+side*8;
      for(const [offset,ink] of [[2,"#474d58"],[0,"#171b24"]]) {
        c.strokeStyle=ink;
        c.lineWidth=2.5;
        c.beginPath();
        c.moveTo(x+offset,39);
        c.lineTo(x+offset+1.5,58);
        c.lineTo(x+offset+8,86);
        c.moveTo(x+offset+9,98);
        c.lineTo(x+offset+12,118);
        c.stroke();
      }
    }
    c.fillStyle="#adb2ae";
    for (let x=0;x<512;x+=256) for (let i=0;i<3;i++) c.fillRect(x+36+i*10,21,6,10);
    c.restore();
  }
  const map = new T.CanvasTexture(tile);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.userData.shared = true;
  return std("tread", {map,roughness:.78,bumpMap:map,bumpScale:.003});
}

// --- Wheels -------------------------------------------------------------------
// A racing wheel: rounded tyre, rim with spokes, hub cap; the axle is along x
// so animateKart can spin it about x.
function wheel({ r, w, rim, spokes = 5, hub, glow = null, side, edition = 1 }) {
  const g = new T.Group(),
    parts = new Parts(),
    rIn = r * 0.66,
    e = Math.min(0.07, w * 0.18);
  const tyre = new T.LatheGeometry(
    [
      [rIn, -w / 2],
      [r - e, -w / 2],
      [r - e * 0.25, -w / 2 + e * 0.35],
      [r, -w / 2 + e],
      ...(compact?[]:[-.19,.19]).flatMap(t=>[[r,w*t-.016],[r*.97,w*t-.010],[r*.97,w*t+.010],[r,w*t+.016]]),
      [r, w / 2 - e],
      [r - e * 0.25, w / 2 - e * 0.35],
      [r - e, w / 2],
      [rIn, w / 2],
    ].map(([a, b]) => new T.Vector2(a, b)),
    compact ? 16 : 36,
  );
  tyre.rotateZ(Math.PI / 2);
  // The backplate needs to be recessed AND dark. Previously the solid
  // metal axle ran flush with the face, visually filling every spoke gap.
  const rubber = std("tyre", {color:0x242934, roughness:.78});
  const face = side*(w/2-.012);
  const centred = (x,y,z) => M([x,y,z],[0,Math.PI/2,0]);
  parts.add(tyre,compact ? rubber : treadRubber());
  parts.add(new T.CylinderGeometry(rIn,rIn,w*.36,24),rubber,M([side*.035,0,0],[0,0,Math.PI/2]));
  parts.add(new T.TorusGeometry(rIn*.96,.018,5,32),rim,centred(face,0,0));
  // Staggered split spokes and inset hub. All bolts are in the same batch.
  for (let i=0; i<spokes; i++) {
    const a=i*2*Math.PI/spokes;
    for (const branch of compact ? [1] : [1,-1]) {
      const theta=a+branch*.12;
      parts.add(unitBox,rim,M([face,Math.cos(theta)*rIn*.56,Math.sin(theta)*rIn*.56],
        [theta+branch*.19,0,0],[.046,rIn*.83,.032]));
    }
    if(!compact) parts.add(new T.CylinderGeometry(.014,.014,.018,6),rubber,
      M([face+side*.045,Math.cos(a)*rIn*.26,Math.sin(a)*rIn*.26],[0,0,Math.PI/2]));
  }
  parts.add(new T.CylinderGeometry(rIn*.35,rIn*.35,.084,12),hub||rim,M([face,0,0],[0,0,Math.PI/2]));
  parts.add(new T.CylinderGeometry(rIn*.18,rIn*.18,.028,8),rubber,M([face+side*.04,0,0],[0,0,Math.PI/2]));
  if (edition>=2) {
    // Machined outer lip, then a ventilated turbine hub and locking ring.
    parts.add(new T.TorusGeometry(rIn*1.16,.013,4,28),hub||rim,centred(face+side*.014,0,0));
    if(edition>=3) {
      for(let j=0;j<spokes;j++) {
        const a=j*Math.PI*2/spokes;
        parts.add(unitBox,hub||rim,M([face+side*.026,Math.cos(a)*rIn*.685,Math.sin(a)*rIn*.685],
          [a+side*.54,0,0],[.025,.131,.052]));
      }
    }
    if(edition===4) {
      parts.add(new T.TorusGeometry(rIn*.49,.015,4,24),rim,centred(face+side*.046,0,0));
      parts.add(new T.CylinderGeometry(.037,.037,.046,6),hub||rim,M([face+side*.062,0,0],[0,0,Math.PI/2]));
    }
  }
  if (compact) parts.compactWheel(g);
  else parts.build(g);
  if (glow) {
    const ring = new T.Mesh(new T.TorusGeometry(rIn * 0.9, 0.03, compact ? 4 : 8, compact ? 16 : 40), glow);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = face + side * .019;
    g.add(ring);
  }
  return g;
}
// Four wheels on pivots (front ones steer); returns the animateKart format.
// Each wheel sits in a tilt group so a hover body can fold it flat.
function mountWheels(body, spec) {
  const wheels = [];
  for (const [front, x, y, z, r, w] of spec.layout) {
    for (const side of [-1, 1]) {
      const pivot = new T.Group(),
        tilt = new T.Group();
      pivot.position.set(side * x, y, z);
      body.add(pivot);
      pivot.add(tilt);
      const mesh = wheel({ r, w, side, ...spec.style });
      tilt.add(mesh);
      wheels.push({ pivot, tilt, mesh, front, side });
    }
  }
  return wheels;
}

// Outline panels are mirrored by their control points, not negative mesh
// scales. The bevel catches sunlight, including on the moving wing tips.
function foil(p, mat, side, outline, y, thickness=.044, pitch=0, bank=0, z=0) {
  p.add(plate(outline.map(([x,z]) => [side*x,z]),thickness,Math.min(.014,thickness*.33)),
    mat,M([0,y,z],[pitch,0,side*bank]));
}
function edge(p, mat, a, b, width, height=width) {
  const from=new T.Vector3(...a), to=new T.Vector3(...b), axis=to.clone().sub(from);
  const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),axis.clone().normalize());
  p.add(unitBox,mat,new T.Matrix4().compose(from.lerp(to,.5),rotation,new T.Vector3(width,height,axis.length())));
}
// Recessed side vents, fluted splitters and inset light blades share the
// paint batches already on the car, including in the software renderer.
function sill(p,s,x,finish,lining,trim) {
  foil(p,lining,s,[[.43,.56],[x,.36],[x+.06,-.43],[.6,-.65]],.226,.09);
  p.add(profile([[-.45,.24],[.34,.25],[.47,.42],[.2,.56],[-.39,.65]],.115,.018),finish,M([s*(x-.05),0,0]));
  p.add(profile([[-.35,.34],[.24,.33],[.34,.43],[-.28,.565]],.033,.008),lining,M([s*(x+.016),0,0]));
  for(let i=0;i<3;i++) edge(p,trim,[s*(x+.038),.36,i*.11-.24],[s*(x+.038),.515-i*.02,i*.11-.17],.036,.035);
  edge(p,trim,[s*(x+.035),.255,-.39],[s*(x+.017),.255,.31],.033,.035);
}
function splitter(p,s,dark,trim,z,w=1.04) {
  foil(p,dark,s,[[0,.08],[w*.72,0],[w,-.24],[w,-.46],[.53,-.30],[0,-.32]],.19,.082,0,0,z);
  edge(p,trim,[s*.12,.201,z+.082],[s*w*.72,.205,z+.004],.041,.037);
  edge(p,trim,[s*w*.72,.205,z+.004],[s*w,.207,z-.24],.04,.04);
  p.add(profile([[-.48,.18],[-.26,.18],[-.135,.26],[-.43,.4]],.044,.012),trim,M([s*(w-.015),0,z]));
}
function diffuser(p, dark, light, z) {
  p.add(profile([[.26,.17],[0,.24],[0,.34],[.28,.36]],1.27,.028), dark, M([0,0,z]));
  for (const x of [-.56,-.29,0,.29,.56])
    p.add(profile([[.21,.15],[-.09,.16],[-.09,.28],[.27,.29]],.03,.008),dark,M([x,0,z]));
  for (const s of [-1,1]) edge(p,light,[s*.06,.332,z-.026],[s*.56,.354,z-.026],.034,.033);
}

// Edition hardware. These go into the existing per-paint batches, including
// the articulated ones. All positions are in chassis/hinge space. Keep the
// central view above the rear axle open for the driver and the racing line.
function sportsFloor(p,n,body,dark,trim,z,width) {
  if(n < 2) return;
  for(const s of [-1,1]) {
    // A double-skin front lip with a return on the outer edge and a low sill.
    foil(p,dark,s,[[.06,.03],[.55,.03],[width,-.135],[width+.025,-.45],[.55,-.30],[.07,-.26]],.157,.075,0,0,z);
    edge(p,trim,[s*.49,.17,z+.025],[s*width,.17,z-.139],.052,.061);
    foil(p,trim,s,[[.65,.326],[1.064,.182],[1.159,-.298],[.708,-.505]],.212,.062);
    if(n < 3) continue;
    // Layered dive planes taper back into the bumper.
    for(let j=0;j<n-2;j++) {
      const outer=width+.066*j, y=.293+j*.139;
      foil(p,j?trim:body,s,[[.39,.038],[outer,-.162],[outer+.012,-.358],[.63,-.242]],y,.059,.19,0,z-.065);
      edge(p,dark,[s*.494,y-.018,z-.057],[s*outer,y+.038,z-.215],.032,.053);
    }
    p.add(profile([[-.438,.224],[.316,.22],[.001,.397],[-.39,.476]],.09,.014),body,M([s*1.08,0,0]));
    edge(p,trim,[s*1.13,.45,-.394],[s*1.13,.29,.16],.038);
    if(n<4) continue;
    p.add(profile([[-.53,.166],[-.133,.151],[-.175,.409],[-.477,.629]],.073,.017),dark,M([s*(width+.023),0,z]));
    edge(p,trim,[s*(width+.065),.412,z-.169],[s*(width+.065),.614,z-.476],.046,.047);
  }
}

// Staggered upper plane with hollow end fences. Mounting in the parent's
// local frame keeps it joined to the telescopic struts through the overshoot.
function upperPlane(q,n,half,body,dark,trim) {
  if(n<3) return;
  for(const s of [-1,1]) {
    const x=half-.08;
    q.add(profile([[-.50,.018],[-.134,.003],[-.37,.195],[-.618,.209]],.068,.012),dark,M([s*x,0,0]));
    foil(q,body,s,[[.062,-.303],[x+.199,-.369],[x+.207,-.616],[.47,-.559],[.062,-.434]],.189,.068,.067);
    edge(q,trim,[s*.45,.224,-.567],[s*(x+.2),.234,-.627],.043,.04);
    if(n===4) {
      q.add(profile([[-.644,.165],[-.337,.151],[-.596,.386],[-.763,.403]],.075,.014),body,M([s*(x+.156),0,0]));
      edge(q,trim,[s*(x+.198),.179,-.365],[s*(x+.198),.379,-.612],.04);
      foil(q,dark,s,[[x+.136,-.42],[x+.436,-.722],[x+.317,-.73],[x+.012,-.521]],.195,.073);
    }
  }
}

// Flight surfaces hinge to the sides on boost. They can be seen at rest,
// in the preview and looking forward from the chase camera.
function outriggers(g,parts,anchor,shape,panel,lining,lights,bank) {
  for(const s of [-1,1]) {
    const [x,y,z]=anchor, [reach,sweep]=shape;
    const wing=piece(g,[x*s,y,z],q=>{
      foil(q,panel,s,[[-.1,.138],[.28,.156],[reach,-sweep],[reach-.142,-sweep-.052],[.135,-.175],[-.093,-.16]],0,.091);
      foil(q,lining,s,[[.11,.093],[.255,.101],[reach-.073,-sweep+.026],[reach-.223,-sweep+.06]],.051,.018);
      edge(q,lights,[s*.128,.008,-.183],[s*(reach-.14),.008,-sweep-.072],.04,.034);
      q.add(profile([[-.167,-.034],[.082,-.004],[-.116,.189],[-.225,.217]],.06,.009),lining,M([s*(reach-.129),.012,-sweep+.094]));
    },{r:[.045,s*.17,s*bank]}, {p:[s*.045,.06,-.124],r:[.08,-s*.132,s*.16]},[.29,.98]);
    parts.push(wing);
  }
}

// --- 闪电 GT: a low red sports kart with a big rear wing ------------------------
// Transforms: the rear wing rises on telescoping struts and tilts into attack,
// carbon blades slide out of the side pods, the front wing's endplates flip
// out like canards, and the tail pipes extend.
// Liveries (v2.8 series): each body takes a `trim` of colours; the default
// is the original look. Materials are cached per colour.
const hex = (n) => n.toString(16);
function thunder(trim = {}) {
  const t = { paint: 0xd42a3c, stripe: 0xf5f3ee, tail: 0xff3046, under: 0xff4d6a, rim: 0xe3e8ee, metal: 0.5, ...trim };
  const g = new T.Group(),
    p = new Parts(),
    red = paint("gt-paint-" + hex(t.paint), t.paint, { metalness: t.metal, roughness: 0.3 }),
    pearl = paint("gt-pearl-" + hex(t.stripe), t.stripe, { metalness: 0.2 + (t.stripe === 0xf5f3ee ? 0 : 0.5), roughness: 0.28, reflect: 0.9 }),
    carbon = std("carbon", { color: 0x24282d, metalness: 0.35, roughness: 0.42 }, 0.6),
    chrome = t.rim === 0xe3e8ee ? std("chrome", { color: 0xe3e8ee, metalness: 1, roughness: 0.14 }, 1.5) : std("rim-" + hex(t.rim), { color: t.rim, metalness: 0.9, roughness: 0.2 }, 1.3),
    lights = glowing(0xfff6d8),
    tail = glowing(t.tail), brake = stopLens(),
    under = underglow(t.under, 0.5);
  // Nose: a wedge rising to the cowl in front of the driver.
  p.add(smoothProfile([[0.25, 0.24], [1.0, 0.2], [1.62, 0.2], [1.86, 0.3], [1.66, 0.42], [1.1, 0.55], [0.55, 0.74], [0.25, 0.74]], 0.92, 0.08), red);
  // Twin tapered stripes, split front intakes and a faceted LED brow.
  for (const side of [-1,1]) {
    foil(p,pearl,side,[[.084,.51],[.223,.48],[.188,-.55],[.09,-.55]],.605,.018,.277,0,1.144);
    foil(p,pearl,side,[[.088,.4],[.19,.4],[.18,-.1],[.09,-.1]],.785,.018,.225,0,.356);
    foil(p,red,side,[[.32,1.84],[.88,1.58],[.94,1.34],[.38,1.21]],.353,.114);
    foil(p,carbon,side,[[.47,1.71],[1,1.51],[1,1.34],[.45,1.48]],.434,.09);
    edge(p,carbon,[side*.5,.449,1.681],[side*.888,.491,1.524],.073,.1);
    edge(p,lights,[side*.48,.474,1.722],[side*.892,.515,1.56],.048,.047);
    edge(p,tail,[side*.86,.311,1.619],[side*.49,.27,1.79],.038,.03);
    edge(p,pearl,[side*.32,.185,1.893],[side*.979,.185,1.893],.04,.034);
    sill(p,side,1.043,red,carbon,pearl);
  }
  sportsFloor(p,t.edition,red,carbon,pearl,1.958,1.108);
  if(t.edition>=2) for(const s of [-1,1]) {
    // The roadster grows a shoulder, then a full vented front fender.
    const f=t.edition>=3, w=f ? .464 : .207;
    p.add(profile([[.576,.573],[.614,.839],[.983,.893],[1.408,.631],[1.568,.404],[1.448,.446],[1.094,.77],[.68,.784]],w,.025),
      red,M([s*(f?.877:.671),0,0]));
    if(f) {
      for(let j=0;j<3;j++) edge(p,carbon,[s*.736,.881+.012*j,.746+.076*j],[s*1.025,.881+.012*j,.746+.076*j],.044,.047);
      edge(p,lights,[s*.694,.719,1.321],[s*1.066,.719,1.321],.056,.05);
      p.add(profile([[-1.365,.565],[-1.118,.917],[-.754,.992],[-.337,.863],[-.243,.519],[-.641,.914],[-1.04,.852]],.353,.016),red,M([s*.741,0,0]));
    }
    if(t.edition===4) {
      p.add(profile([[-.52,.903],[-.247,.96],[.147,.603],[-.35,.561],[-.76,.92]],.246,.036),pearl,M([s*.676,0,0]));
      edge(p,carbon,[s*.66,.919,-.241],[s*.66,.715,-.01],.171,.092);
    }
  }
  // Side pods between the wheels, with black intakes and a neon slit (the
  // blades come out of it).
  for (const s of [-1, 1]) {
    p.add(smoothProfile([[-0.34, 0.22], [0.48, 0.22], [0.5, 0.42], [0.2, 0.6], [-0.34, 0.64]], 0.5, 0.07), red, M([s * 0.7, 0, 0]));
    p.add(softBox, carbon, M([s * 0.7, 0.36, 0.5], [0, 0, 0], [0.4, 0.2, 0.05]));
    p.add(unitBox, pearl, M([s * 0.955, 0.42, 0.06], [0, 0, 0], [0.02, 0.06, 0.66]));
    p.add(unitBox, tail, M([s * 0.957, 0.45, 0.1], [0, 0, 0], [0.012, 0.018, 0.5]));
  }
  // Floor and seat back / engine cover sloping to the tail.
  p.add(unitBox, carbon, M([0, 0.24, -0.08], [0, 0, 0], [0.92, 0.08, 1.0]));
  p.add(smoothProfile([[-1.22, 0.3], [-0.5, 0.28], [-0.48, 0.8], [-0.56, 1.02], [-0.78, 1.0], [-1.0, 0.82], [-1.24, 0.6]], 0.98, 0.08), red);
  p.add(unitBox, carbon, M([0, 0.3, -1.2], [0, 0, 0], [1.1, 0.16, 0.12]));
  // Rear diffuser fins and a full-width LED bar under the wing.
  for (const x of [-0.36, -0.12, 0.12, 0.36]) p.add(unitBox, carbon, M([x, 0.2, -1.22], [0, 0, 0], [0.03, 0.14, 0.22]));
  p.add(unitBox, tail, M([0, 0.88, -1.235], [0, 0, 0], [0.9, 0.05, 0.02]));
  // Strut sleeves (the struts telescope out of them).
  for (const s of [-1, 1]) p.add(unitCyl, carbon, M([s * 0.38, 0.95, -1.08], [0, 0, 0], [0.06, 0.32, 0.06]));
  // Front wing with its centre section (the endplates move).
  p.add(softBox, carbon, M([0, 0.16, 1.7], [0, 0, 0], [2.0, 0.05, 0.36]));
  // Exhaust shrouds, headlights, taillights, neon underglow.
  for (const s of [-1, 1]) {
    p.add(lathe([[0.11, 0.0], [0.12, -0.12], [0.11, -0.3]]), carbon, M([s * 0.56, 0.6, -1.06], [-0.42, 0, 0]));
    p.add(unitBox, lights, M([s * 0.28, 0.34, 1.82], [0, 0, 0], [0.18, 0.05, 0.02]));
    p.add(unitBox, tail, M([s * 0.32, 0.5, -1.27], [0, 0, 0], [0.26, 0.06, 0.02]));
  }
  p.add(new T.PlaneGeometry(2.6, 4.2), under, M([0, 0.04, 0.2], [-Math.PI / 2, 0, 0]));
  p.build(g);
  const parts = [];
  // Rear wing: struts, the wing, endplates and stripes, rising and tilting.
  parts.push(
    piece(
      g,
      [0, 1.33, -1.08],
      (q) => {
        upperPlane(q,t.edition,1,red,carbon,pearl);
        for (const s of [-1, 1]) q.add(unitCyl, chrome, M([s * 0.38, -0.3, 0], [0, 0, 0], [0.035, 0.5, 0.035]));
        q.add(smoothProfile([[-0.24, -0.03], [-0.1, 0.03], [0.18, 0.07], [0.26, 0.04], [0.08, -0.01], [-0.22, -0.06]], 2.0, 0.02), red);
        for (const s of [-1, 1]) {
          q.add(profile([[-.36,-.12],[.27,-.113],[.18,.11],[-.27,.21]],.06,.014),pearl,M([s,0,0]));
          // Dark return behind the paired lenses on the GT wing.
          edge(q,carbon,[s*.066,-.029,-.265],[s*.946,-.029,-.265],.083,.103);
          edge(q,brake,[s*.093,-.04,-.312],[s*.644,-.014,-.312],.035,.058);
          edge(q,brake,[s*.695,-.014,-.312],[s*.89,-.014,-.312],.035,.058);
          q.add(unitBox, pearl, M([s * 0.62, 0.075, 0.02], [0, 0, 0], [0.16, 0.012, 0.42]));
          q.add(unitBox, carbon, M([s * 1.031, 0.008, 0], [0.14, 0, 0], [0.018, 0.105, 0.43]));
        }
      },
      {},
      { p: [0, 0.3, -0.06], r: [-0.26, 0, 0] },
      [0, 0.7],
    ),
  );
  if(t.edition===4) outriggers(g,parts,[.795,1.052,-.777],[.80,.57],red,pearl,tail,.95);
  // Rear blades: carbon wings with a red neon edge that slide out of the
  // engine cover over the rear wheels.
  for (const s of [-1, 1]) {
    const blade = piece(
      g,
      [s * 0.22, 0.98, -0.9],
      (q) => {
        q.add(plate([[s * -0.2, 0.22], [s * 0.42, 0.12], [s * 0.46, -0.2], [s * -0.2, -0.26]], 0.04), carbon);
        foil(q,red,s,[[.15,.163],[.656,-.07],[.698,-.31],[.086,-.19]],.029,.046);
        edge(q,tail,[s*.125,.038,-.205],[s*.696,.043,-.32],.052);
        q.add(profile([[-.31,-.12],[.01,.016],[-.25,.198],[-.37,.19]],.049,.012),pearl,M([s*.66,0,0]));
        q.add(unitBox, tail, M([s * 0.45, 0, -0.04], [0, 0, 0], [0.025, 0.05, 0.32]));
        q.add(unitBox, tail, M([s * 0.1, 0.022, -0.02], [0, 0, 0], [0.5, 0.008, 0.03]));
      },
      { s: [0.23, .6, 0.9] },
      { p: [s * .65, .007, -.13], r: [0, s*.13, s*.156] },
      [0.2, 0.85],
    );
    blade.hideFolded = true;
    parts.push(blade);
  }
  // Front wing endplates flip out like canards.
  for (const s of [-1, 1])
    parts.push(
      piece(
        g,
        [s * 0.98, 0.16, 1.7],
        (q) => {
          q.add(softBox, red, M([s * 0.02, 0.06, 0], [0, Math.PI / 2, 0], [0.42, 0.16, 0.04]));
        },
        {},
        { r: [0, 0, -s * 1.1], p: [s * 0.04, 0.03, 0] },
        [0.35, 1],
      ),
    );
  // Tail pipes slide out of their shrouds.
  const pipeDir = [0, .051, -.998];
  const pipes = piece(
      g,
      [0, 0.6, -1.06],
      (q) => {
        for (const s of [-1, 1]) {
          q.add(unitCyl, chrome, M([s*.56,.082,-.2],[1.63,0,0],[.133,.34,.133]));
          q.add(unitCyl, carbon, M([s*.56,.102,-.365],[Math.PI/2,0,0],[.119,.028,.119]));
          q.add(new T.TorusGeometry(.094,.018,6,20), tail, M([s*.56,.102,-.386]));
        }
      },
      {},
      { p: pipeDir.map((v) => v * 0.2) },
      [0.1, 0.6],
    );
  parts.push(pipes);
  return {
    group: g,
    wheels: mountWheels(g, {
      layout: [
        [true, 0.86, 0.4, 0.9, 0.4, 0.38],
        [false, 0.88, 0.46, -0.76, 0.46, 0.5],
      ],
      style: { edition:t.edition, rim: chrome, spokes: 5 },
    }),
    exhaust: [-1, 1].map((s) => ({
      parent: pipes.obj, tip: new T.Vector3(s*.56,.102,-.4),
      dir: new T.Vector3(s*.063, .01, -1).normalize(),
      size: 1.12,
    })),
    glow: [under, tail, brake],
    rig: { parts, spin: [], tilt: 0, lift: 0.04 },
    plate: [0, 0.31, 1.88],
    antenna: [-0.7, 0.62, -1.0],
  };
}

// --- 喷射火箭: twin side rockets and a glowing turbine behind the seat ---------
// Transforms: delta wings swing out from upright fins, the side rockets slide
// outward on their pylons, the tail fins spread, and the turbine spools up.
function jet(trim = {}) {
  const t = { body: 0xe9ebee, accent: 0xff7a1a, fire: 0xff9a3a, under: 0xff8a3a, rim: 0xf0b543, ...trim };
  const g = new T.Group(),
    p = new Parts(),
    white = paint("jet-white-" + hex(t.body), t.body, { metalness: .19, roughness: .34, reflect: .64 }),
    orange = paint("jet-orange-" + hex(t.accent), t.accent, { metalness: 0.4, roughness: 0.3 }),
    steel = std("jet-steel", { color: 0x9aa3ad, metalness: 0.9, roughness: 0.26 }, 1.3),
    carbon = std("carbon", { color: 0x24282d, metalness: 0.35, roughness: 0.42 }, 0.6),
    chrome = std("chrome", { color: 0xe3e8ee, metalness: 1, roughness: 0.14 }, 1.5),
    fire = glowing(t.fire),
    under = underglow(t.under, 0.45);
  // Central tub with a pointed nose.
  p.add(smoothProfile([[-0.62, 0.24], [0.6, 0.22], [1.45, 0.24], [1.95, 0.34], [1.5, 0.5], [0.8, 0.66], [0.32, 0.72], [-0.62, 0.62]], 0.86, 0.1), white);
  for (const side of [-1,1]) {
    foil(p,orange,side,[[.001,.69],[.115,.42],[.241,-.66],[.001,-.62]],.605,.052,.288,0,1.291);
    foil(p,carbon,side,[[.05,1.986],[.69,1.655],[1.029,1.38],[.797,1.31],[.27,1.48]],.222,.067);
    foil(p,orange,side,[[.38,1.75],[1.06,1.441],[1.014,1.29],[.36,1.457]],.267,.055);
    edge(p,fire,[side*.436,.289,1.739],[side*1.052,.291,1.44],.045);
    p.add(profile([[1.46,.25],[1.25,.35],[1.176,.654],[1.38,.533]],.077,.02),white,M([side*1.014,0,0]));
    // Pods sit between front and rear axles, with a black turbine throat.
    p.add(unitCyl,carbon,M([side*.647,.594,.305],[Math.PI/2,0,0],[.202,.135,.202]));
    p.add(new T.TorusGeometry(.187,.032,6,24),orange,M([side*.647,.594,.386]));
    p.add(new T.TorusGeometry(.116,.018,5,20),fire,M([side*.647,.594,.388]));
    p.add(profile([[-.27,.245],[.47,.254],[.425,.45],[-.19,.52]],.56,.044),carbon,M([side*.666,0,0]));
  }
  // Pylon roots on the tub (the rockets slide out along them).
  for (const s of [-1, 1]) p.add(softBox, white, M([s * 0.47, 0.44, -0.3], [0, 0, 0], [0.12, 0.09, 0.9]));
  if(t.edition>=2) for(const s of [-1,1]) {
    // Shoulder scoops feed the side thrusters. A retracting swept fin
    // clears the wider shoulder on the top edition.
    foil(p,white,s,[[.445,.411],[.951,.213],[1.042,-.298],[.394,-.453]],.622,.116,.06,.086);
    edge(p,orange,[s*.469,.682,.413],[s*.942,.735,.215],.067);
    if(t.edition>=3) {
      p.add(profile([[.142,.711],[.784,.9],[1.116,.894],[1.596,.425],[1.245,.502],[.993,.781],[.404,.753]],.314,.022),white,M([s*.819,0,0]));
      edge(p,carbon,[s*.836,.915,1.123],[s*.836,.519,1.552],.169,.06);
      edge(p,fire,[s*.836,.851,1.237],[s*.836,.736,1.357],.13,.031);
      foil(p,orange,s,[[.24,1.424],[1.168,1.08],[1.216,.76],[.37,1.093]],1.078,.044,.191);
    }
    if(t.edition===4) {
      p.add(lathe([[.111,.14],[.145,.11],[.164,-.153],[.094,-.412]],16),carbon,M([s*.613,.761,.15]));
      p.add(new T.TorusGeometry(.11,.024,5,20),orange,M([s*.613,.761,.283]));
      p.add(new T.CircleGeometry(.108,18),steel,M([s*.613,.761,.259]));
      edge(p,fire,[s*.994,.89,1.052],[s*1.188,.952,.758],.059);
    }
  }
  // Seat back and the turbine: housing, intake ring, glowing exhaust.
  p.add(smoothProfile([[-0.95, 0.3], [-0.5, 0.3], [-0.46, 0.86], [-0.6, 1.0], [-0.95, 0.88]], 0.84, 0.08), white);
  p.add(lathe([[0.36, 0.26], [0.42, 0.18], [0.44, 0], [0.42, -0.38], [0.34, -0.5]], 40), steel, M([0, 0.86, -1.0]));
  p.add(new T.TorusGeometry(0.39, 0.05, 12, 36), chrome, M([0, 0.86, -0.74]));
  p.add(unitCyl,carbon,M([0,.86,-1.5],[Math.PI/2,0,0],[.313,.095,.313]));
  p.add(new T.TorusGeometry(.254,.024,7,28),fire,M([0,.86,-1.553]));
  p.add(new T.CircleGeometry(.14,20),fire,M([0,.86,-1.565],[0,Math.PI,0]));
  diffuser(p,carbon,orange,-1.38);
  const brake = stopLens();
  // The crown stays above the turbine iris even when the pods extend.
  for (const a of [.24, 1.68]) {
    p.add(new T.TorusGeometry(.384,.049,5,10,1.21), carbon, M([0,.86,-1.489],[0,0,a]));
    p.add(new T.TorusGeometry(.385,.033,5,10,1.16), brake, M([0,.86,-1.535],[0,0,a+.025]));
  }
  p.add(new T.TorusGeometry(0.33, 0.04, 10, 36), chrome, M([0, 0.86, -1.5]));
  p.add(unitBox, carbon, M([0, 0.24, -0.1], [0, 0, 0], [0.86, 0.08, 1.0]));
  p.add(new T.PlaneGeometry(2.5, 4.2), under, M([0, 0.04, 0.15], [-Math.PI / 2, 0, 0]));
  p.build(g);
  const parts = [],
    spin = [];
  // Side rockets slide outward on their pylons.
  const sideExhaust = [];
  for (const s of [-1, 1]) {
    const pod = piece(
        g,
        [s * 0.6, 0.56, 0],
        (q) => {
          q.add(lathe([[0, 0.62], [0.07, 0.55], [0.15, 0.4], [0.2, 0.18], [0.21, -0.2], [0.21, -0.95], [0.18, -1.08]]), steel);
          q.add(lathe([[0.215, 0.12], [0.22, -0.05], [0.215, -0.1]]), orange);
          q.add(lathe([[0.215, -0.6], [0.22, -0.72], [0.215, -0.76]]), orange);
          q.add(new T.TorusGeometry(0.17, 0.04, 10, 28), steel, M([0, 0, -1.08]));
          q.add(new T.CircleGeometry(0.15, 24), fire, M([0, 0, -1.09], [0, Math.PI, 0]));
          q.add(softBox, steel, M([s * -0.18, -0.1, -0.3], [0, 0, 0], [0.3, 0.06, 0.5]));
        },
        {},
        { p: [s * 0.23, 0, -0.12], r: [0,-s * .085, 0] },
        [0, 0.6],
    );
    parts.push(pod);
    sideExhaust.push({ parent: pod.obj, tip: new T.Vector3(0, 0, -1.09), dir: new T.Vector3(0, 0, -1), size: 0.75 });
  }
  if(t.edition===4) outriggers(g,parts,[.639,.823,.104],[.924,.53],white,orange,fire,.63);
  // Swing wings, F-14 style: swept back along the rockets when folded,
  // swinging out wide for a boost.
  for (const s of [-1, 1])
    parts.push(
      piece(
        g,
        [s * .4, .986, -.42],
        (q) => {
          q.add(profile([[-.2,-.05],[.055,.013],[-.334,.288],[-.44,.282]],.058,.011),orange,M([s*1.106,0,0]));
          foil(q,carbon,s,[[.06,.189],[.74,.012],[.821,-.206],[.051,-.268]],.032,.02);
          edge(q,fire,[s*.05,0,-.365],[s*1.147,0,-.258],.038);
          q.add(plate([[0, 0.3], [s * 1.12, -0.02], [s * 1.16, -0.24], [0, -0.36]], 0.045), white);
          q.add(plate([[s * 0.82, 0.03], [s * 1.13, -0.03], [s * 1.16, -0.24], [s * 0.82, -0.27]], 0.05), orange);
          q.add(unitBox, fire, M([s * 0.58, 0, 0.145], [0, s * -0.29, 0], [1.2, 0.03, 0.025]));
          q.add(lathe([[0, 0.16], [0.045, 0.1], [0.05, -0.14], [0.03, -0.18]], 16), orange, M([s * 1.16, 0, -0.08]));
        },
        { r: [0, s * 1.32, 0], s: [0.85, 1, 1] },
        { r: [0, s * .256, s * .13] },
        [0.12, 1],
      ),
    );
  // Tail fins spread.
  for (const s of [-1, 1])
    parts.push(
      piece(
        g,
        [s * 0.3, 1.18, 0],
        (q) => q.add(profile([[-0.9, 0.0], [-0.55, 0.0], [-1.25, 0.55], [-1.38, 0.55]], 0.05, 0.015), orange),
        { r: [0, 0, -s * .16] },
        { r: [0, 0, -s * .93] },
        [.31,.99],
      ),
    );
  // Turbine fan: spins all the time, much faster while boosting.
  const fan = new T.Group();
  fan.position.set(0,.86,-1.57);
  g.add(fan);
  const fp = new Parts();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    fp.add(unitBox,steel,M([Math.cos(a)*.181,Math.sin(a)*.181,0],[0,0,a+.5],[.141,.047,.015]));
  }
  fp.add(unitCyl, carbon, M([0, 0, 0.01], [Math.PI / 2, 0, 0], [0.07, 0.04, 0.07]));
  fp.build(fan, { shadows: false });
  spin.push({ obj: fan, axis: "z", idle: 3, boost: 42 });
  return {
    group: g,
    wheels: mountWheels(g, {
      layout: [
        [true, 0.9, 0.38, 0.95, 0.38, 0.34],
        [false, 0.98, 0.45, -0.78, 0.45, 0.46],
      ],
      style: { edition:t.edition, hub:t.edition===4?white:orange, rim: std("rim-" + hex(t.rim), { color: t.rim, metalness: 0.9, roughness: 0.22 }, 1.3), spokes: 6 },
    }),
    exhaust: [
      { tip: new T.Vector3(0,.86,-1.603), dir: new T.Vector3(0,-.078,-1).normalize(), size: 1.43 },
      ...sideExhaust,
    ],
    glow: [fire, under, brake],
    rig: { parts, spin, tilt: 0, lift: 0.06 },
    plate: [0, 0.36, 1.86],
    antenna: [-0.42, 0.66, -0.5],
  };
}

// --- 幻影星舰: a black glossy body traced with neon -------------------------------
// Transforms into hover mode: the wheels fold flat into glowing hover pads and
// the body rises, the wing foils split into an X, and the thrusters extend.
function phantom(trim = {}) {
  const t = { paint: 0x15171c, graphite: 0x2b2f38, glass: 0x1f3b5a, neon: 0x3ff4ff, neon2: 0xb46bff, ...trim };
  const g = new T.Group(),
    p = new Parts(),
    black = paint("ph-black-" + hex(t.paint), t.paint, { metalness: .58, roughness: .315, reflect: .71 }),
    graphite = std("ph-graphite-" + hex(t.graphite), { color: t.graphite, metalness: 0.6, roughness: 0.33 }, 0.9),
    glass = std("ph-glass-" + hex(t.glass), { color: t.glass, metalness: 0.4, roughness: 0.04 }, 1.6),
    cyan = glowing(t.neon),
    violet = glowing(t.neon2),
    under = underglow(t.neon, 0.5);
  // Long low nose, flowing into the cowl; a windscreen arc above it.
  p.add(smoothProfile([[0.25, 0.24], [1.2, 0.2], [1.75, 0.22], [1.95, 0.28], [1.7, 0.36], [1.05, 0.5], [0.55, 0.68], [0.25, 0.7]], 0.96, 0.09), black);
  p.add(new T.CylinderGeometry(0.5, 0.5, 0.06, 32, 1, true, -1.0, 2.0), glass, M([0, 0.62, 0.42], [Math.PI / 2 - 0.75, 0, 0], [1, 1, 0.55]));
  // Blade-like side pods with a neon edge.
  for (const s of [-1, 1]) {
    p.add(smoothProfile([[-0.4, 0.22], [0.5, 0.22], [0.42, 0.4], [0.05, 0.58], [-0.4, 0.6]], 0.42, 0.06), graphite, M([s * 0.68, 0, 0]));
    p.add(unitBox, cyan, M([s * 0.9, 0.5, 0.04], [0.36, 0, 0], [0.02, 0.025, 0.86]));
    p.add(unitBox, cyan, M([s * 0.47, 0.6, 1.1], [0.29, 0, 0], [0.02, 0.025, 1.12]));
  }
  for (const side of [-1,1]) {
    foil(p,graphite,side,[[.13,1.85],[.912,1.50],[1.143,1.13],[.613,1.33],[.22,1.02]],.254,.073);
    foil(p,black,side,[[.258,1.888],[.928,1.546],[1.096,1.087],[.552,.671]],.855,.143,.291,0,0);
    edge(p,graphite,[side*.429,.323,1.859],[side*.905,.423,1.567],.096,.114);
    edge(p,graphite,[side*.91,.427,1.544],[side*1.062,.66,1.123],.119,.11);
    edge(p,graphite,[side*.675,.614,1.148],[side*1.077,.66,1.119],.118,.079);
    edge(p,cyan,[side*.38,.357,1.87],[side*.911,.453,1.581],.044,.048);
    edge(p,violet,[side*.381,.275,1.812],[side*.96,.308,1.414],.033);
    edge(p,cyan,[side*.911,.453,1.581],[side*1.095,.704,1.138],.041);
    // Narrow split dorsal chevrons and flush shutters.
    edge(p,violet,[side*.04,.559,1.314],[side*.278,.772,.61],.064,.039);
    for (let i=0;i<3;i++) {
      foil(p,i===0?cyan:graphite,side,[[.637,.44],[1.056,.126],[1.127,-.034],[.53,.222]],.421+.098*i,.042,.08,.116,-i*.126);
    }
    p.add(profile([[-1.16,.57],[-.7,.8],[-.82,1.134],[-1.39,1.29]],.12,.018),graphite,M([side*.674,0,0]));
    edge(p,violet,[side*.683,1.289,-1.39],[side*.683,.824,-.63],.079,.055);
  }
  if(t.edition>=2) for(const s of [-1,1]) {
    // Recessed glass channels, then paired front stabilisers with light guides.
    foil(p,glass,s,[[.537,1.738],[.933,1.47],[1.198,1.065],[.87,1.147]],.918,.059,.293);
    edge(p,cyan,[s*.996,.542,1.343],[s*1.18,.645,1.077],.038);
    if(t.edition>=3) {
      foil(p,black,s,[[.427,1.276],[1.221,.879],[1.392,.441],[.561,.823]],1.064,.107,.216);
      edge(p,graphite,[s*.496,.814,1.231],[s*1.223,.901,.889],.102,.085);
      edge(p,violet,[s*.524,.839,1.229],[s*1.236,.935,.873],.039,.044);
      p.add(profile([[.56,.846],[.921,.879],[.377,1.272],[.242,1.272]],.082,.016),graphite,M([s*.986,0,0]));
      edge(p,cyan,[s*.988,.875,.907],[s*.988,1.27,.377],.092,.05);
    }
    if(t.edition===4) {
      foil(p,graphite,s,[[.493,.182],[1.223,-.068],[1.49,-.689],[.507,-.251]],.669,.09,.033,.09);
      edge(p,violet,[s*.737,.748,.104],[s*1.208,.781,-.076],.066,.054);
      edge(p,cyan,[s*1.213,.781,-.071],[s*1.47,.848,-.67],.041);
    }
  }
  diffuser(p,graphite,violet,-1.398);
  // Seat back and tail.
  p.add(smoothProfile([[-1.25, 0.3], [-0.5, 0.28], [-0.47, 0.84], [-0.58, 1.0], [-0.85, 0.96], [-1.28, 0.62]], 0.96, 0.08), black);
  for (const s of [-1, 1]) {
    // Vertical tail fins traced in neon.
    p.add(profile([[-0.7, 0], [-0.95, 0], [-1.3, 0.55], [-1.12, 0.55]], 0.05, 0.012), black, M([s * 0.7, 0.62, 0]));
    p.add(unitBox, cyan, M([s * 0.7, 0.9, -1.12], [0.57, 0, 0], [0.06, 0.025, 0.62]));
  }
  // A split chevron follows the rear cowl between the two stabilisers.
  const brake = stopLens();
  for (const s of [-1,1]) {
    edge(p,graphite,[s*.018,.715,-1.29],[s*.495,.837,-1.114],.124,.17);
    edge(p,brake,[s*.047,.716,-1.362],[s*.475,.844,-1.188],.074,.074);
  }
  // Full-width light bar across the tail and a cyan strip under it.
  p.add(unitBox, cyan, M([0, 0.95, -0.98], [0, 0, 0], [0.94, 0.035, 0.03]));
  p.add(unitBox, cyan, M([0, 0.5, -1.33], [0, 0, 0], [0.62, 0.03, 0.02]));
  p.add(unitBox, graphite, M([0, 0.24, -0.1], [0, 0, 0], [0.92, 0.08, 1.0]));
  p.add(new T.PlaneGeometry(2.6, 4.3), under, M([0, 0.04, 0.2], [-Math.PI / 2, 0, 0]));
  p.build(g);
  const parts = [];
  // Wing foils over the rear wheels: two per side, lying flat together,
  // splitting into an X, each with a neon edge and an emitter at its tip.
  for (const s of [-1, 1])
    for (const up of [1, -1])
      parts.push(
        piece(
          g,
          [s * 0.46, 0.86, -0.62],
          (q) => {
            const skin = up > 0 ? black : graphite,
              neon = up > 0 ? cyan : violet;
            foil(q,skin,s,[[0,.34],[.727,.113],[1.23,-.622],[.654,-.362],[0,-.321]],0,.066);
            foil(q,neon,s,[[.18,-.014],[.669,-.092],[1.208,-.6],[.561,-.202]],.039,.018);
            edge(q,neon,[s*.038,0,-.308],[s*.672,0,-.376],.048,.052);
            edge(q,neon,[s*.672,0,-.376],[s*1.231,0,-.628],.045,.048);
            q.add(unitBox, neon, M([s * 0.88, 0, -0.07], [0, 0, 0], [0.025, 0.045, 0.3]));
            q.add(unitCyl, skin, M([s * 0.9, 0, 0.0], [Math.PI / 2, 0, 0], [0.035, 0.42, 0.035]));
            q.add(new T.SphereGeometry(0.05, 10, 8), neon, M([s * 0.9, 0, 0.22]));
          },
          { p:[0,.094+up*.05,0],r:[0,s*.61,s*.10],s:[.64,1,1] },
          { p:[0,.076+up*.06,-.07], r:[0,s*.029,s*up*(up>0 ? .555 : .316)] },
          up>0 ? [.105,.825] : [.331,1],
        ),
      );
  if(t.edition===4) outriggers(g,parts,[.64,1.11,-.894],[.978,.71],black,graphite,violet,.64);
  // Twin square thrusters slide back and open up.
  const thrusters = piece(
      g,
      [0, 0.68, -1.2],
      (q) => {
        for (const s of [-1, 1]) {
          q.add(softBox, graphite, M([s * 0.46, 0, 0], [0, 0, 0], [0.36, 0.28, 0.3]));
          q.add(unitBox, violet, M([s * 0.46, 0, -0.16], [0, 0, 0], [0.28, 0.18, 0.02]));
          q.add(new T.TorusGeometry(0.12, 0.022, 6, 4), violet, M([s * 0.46, 0, -0.17], [0, 0, Math.PI / 4], [1.2, 0.8, 1]));
        }
      },
      {},
      { p: [0, 0.02, -0.26], s: [1.06, 1.12, 1] },
      [0, 0.55],
    );
  parts.push(thrusters);
  return {
    group: g,
    wheels: mountWheels(g, {
      layout: [
        [true, 0.84, 0.39, 0.92, 0.39, 0.36],
        [false, 0.88, 0.44, -0.78, 0.44, 0.46],
      ],
      style: { edition:t.edition, rim: graphite, spokes: 3, glow: cyan },
    }),
    exhaust: [-1, 1].map((s) => ({
      parent: thrusters.obj, tip: new T.Vector3(s * 0.46, 0, -0.17),
      dir: new T.Vector3(0, 0, -1),
      size: 1.1,
    })),
    glow: [cyan, violet, under, brake],
    rig: { parts, spin: [], tilt: 1.2, lift: 0.2 },
    plate: [0, 0.31, 1.94],
    antenna: [-0.68, 0.62, -0.95],
  };
}

// --- 经典卡丁 (Kenney kart) add-ons ------------------------------------------------
// The classic kart gets its own transformation: a spoiler in the driver's
// colour flips up off the rear deck, and two mini boosters slide out from
// between the wheels.
export function classicRig(accent = 0xeeae55, closeUp = true) {
  const g = new T.Group(),
    accentPaint = paint("classic-accent-" + accent, accent, { metalness: 0.3, roughness: 0.3, reflect: 0.9 }),
    chrome = std("chrome", { color: 0xe3e8ee, metalness: 1, roughness: 0.14 }, 1.5),
    carbon = std("carbon", { color: 0x24282d, metalness: 0.35, roughness: 0.42 }, 0.6),
    neon = glowing(0x8ff3ff),
    flame = glowing(0xffb14a), brake = stopLens();
  const parts = [], exhaust = [], frame = new Parts();
  const alloy = std("satin-alloy", { color: 0x909da1, metalness: 0.58, roughness: 0.44 }, 0.68);
  const pearl = paint("classic-pearl",0xdbe2f0,{metalness:.17,roughness:.35,reflect:.57});
  // Keep the original tub and cockpit. A wing-shaped front apron and a
  // two-piece lens wrap around its blunt bumper and leave the number clear.
  frame.add(profile([[1.38,.24],[1.73,.27],[1.78,.45],[1.66,.53],[1.39,.63]],1.36,.032),carbon);
  frame.add(profile([[1.51,.24],[1.78,.27],[1.8,.51],[1.52,.61]],.42,.025),pearl);
  frame.add(softBox,carbon,M([0,.66,-1.27],[0,0,0],[1.37,.36,.24]));
  frame.add(softBox,accentPaint,M([0,.87,-1.19],[0,0,0],[1.36,.13,.36]));
  diffuser(frame,carbon,neon,-1.38);
  if (closeUp) {
    // Work in the inclined bonnet plane. Keep the number plate and the
    // original livery visible. All parts join existing material batches.
    const panel = M([0,.920,1.091],[Math.atan(.75),0,0]);
    const stamp = (shape,paint,x,y,z,w,h,l) =>
      frame.add(shape,paint,panel.clone().multiply(M([x,y,z],[0,0,0],[w,h,l])));
    for(const side of [-1,1]) {
      stamp(unitBox,carbon,side*.208,.001,0,.016,.017,.582);
      stamp(unitBox,accentPaint,side*.18,.005,0,.017,.017,.581);
      for(let j=0;j<3;j++) {
        const z=-.165+.113*j;
        // Keep the vent on the original sloped panel. The shoulder falls
        // another 0.51 units per unit of width beyond x = 0.255.
        const from=[side*.391,.887-.75*z,1.045+z],to=[side*.271,.927-.75*z,1.076+z];
        edge(frame,carbon,from,to,.029,.03);
        edge(frame,alloy,[from[0],from[1]+.015,from[2]],[to[0],to[1]+.015,to[2]],.010,.014);
      }
      // Alloy fasteners on the lip beneath the headlamp.
      frame.add(smallTube,alloy,M([side*.685,.385,1.846],[Math.PI/2,0,0],[.022,.043,.022]));
    }
    const disk=new T.CylinderGeometry(1,1,1,24);
    stamp(disk,alloy,0,.007,.01,.135,.017,.135);
    stamp(disk,carbon,0,.023,.01,.118,.014,.118);
    stamp(smallOrb,pearl,0,.036,.042,.059,.017,.041);
    for(const side of [-1,1]) {
      stamp(smallOrb,pearl,.027*side,.036,-.046,.021,.014,.028);
      stamp(smallOrb,pearl,.073*side,.036,-.014,.017,.014,.021);
    }
  }
  for (const side of [-1,1]) {
    splitter(frame,side,carbon,accentPaint,1.79,1.055);
    // The outer return of the lip is outboard of the nose. Tie the lip
    // into the headlamp pods so it holds up in a low side view.
    frame.add(profile([[1.432,.216],[1.686,.212],[1.783,.375],[1.521,.411]],.098,.016),
      carbon,M([side*.644,0,0]));
    edge(frame,alloy,[side*.726,.213,1.737],[side*.704,.395,1.664],.034,.037);
    frame.add(profile([[1.12,.41],[1.5,.4],[1.76,.46],[1.73,.56],[1.19,.72]],.34,.034),pearl,M([side*.71,0,0]));
    frame.add(profile([[1.32,.355],[1.794,.342],[1.827,.563],[1.721,.622],[1.35,.577]],.49,.022),carbon,M([side*.5,0,0]));
    edge(frame,neon,[side*.294,.46,1.855],[side*.62,.551,1.851],.049,.055);
    edge(frame,neon,[side*.62,.551,1.851],[side*.715,.54,1.853],.045,.054);
    edge(frame,pearl,[side*.44,.415,1.859],[side*.64,.474,1.859],.028);
    // Floating eyebrows over the wheel arches, side vents and a high brake light.
    frame.add(profile([[.47,.89],[.64,.941],[.9,.86],[1.27,.63],[1.35,.58],[1.29,.72],[.85,.975],[.6,.999]],.43,.018),accentPaint,M([side*.74,0,0]));
    edge(frame,carbon,[side*.96,.94,.85],[side*.96,.677,1.29],.058,.067);
    edge(frame,pearl,[side*.962,.93,.902],[side*.962,.695,1.29],.064,.024);
    frame.add(profile([[-1.34,.78],[-1.04,.95],[-.64,.99],[-.37,.85],[-.46,.78],[-.77,.912],[-1.31,.68]],.43,.021),accentPaint,M([side*.812,0,0]));
    edge(frame,carbon,[side*1.031,.897,-1.129],[side*1.031,.955,-.664],.05,.065);
    sill(frame,side,1.036,accentPaint,carbon,pearl);
    edge(frame,flame,[side*.12,.804,-1.423],[side*.66,.863,-1.421],.043,.058);
    frame.add(lathe([[0.15, 0.19], [0.18, 0.11], [0.18, -0.21], [0.14, -0.23]], 28),
      alloy, M([side * 0.40, 0.62, -1.02]));
    frame.add(unitCyl, alloy, M([side * 0.42, 1.04, -1.12], [0, 0, Math.PI / 2], [0.10, 0.21, 0.10]));
    for (let i = 0; i < 3; i++) {
      frame.add(softBox, carbon, M([side * 0.68, 0.53, 0.15 - i * 0.13], [0.25, 0, side * 0.16], [0.20, 0.07, 0.065]));
    }
  }
  frame.build(g);
  // Telescoping side planes are nested inside the centre section. They
  // slide out only after the wing has cleared the rear arches.
  const wing = piece(
    g,
    [0, 1.02, -1.12],
    (q) => {
      for (const s of [-1, 1]) q.add(softBox, carbon, M([s * 0.42, 0.36, -0.05], [0.12, 0, 0], [0.07, 0.74, 0.12]));
      q.add(smoothProfile([[-0.26, 0.7], [-0.04, 0.78], [0.22, 0.8], [0.27, 0.76], [0.02, 0.71], [-0.24, 0.66]], 1.72, 0.025), accentPaint);
      q.add(smoothProfile([[-0.25, 0.69], [0.0, 0.66], [0.26, 0.73], [0.0, 0.69]], 1.66, 0.01), carbon, M([0, -0.035, 0]));
      for (const s of [-1, 1]) {
        q.add(profile([[-.35,.55],[.23,.65],[.26,.83],[-.22,.9]],.055,.015),carbon,M([s*.855,0,0]));
        // Follow the convex wing surface so the two inlays don't vanish
        // into its centre when seen from the chase camera.
        const band=[[-.216,.75],[-.13,.782],[.024,.818],[.208,.827],[.208,.79],[.024,.78],[-.13,.752],[-.216,.719]];
        q.add(profile(band,.135,.006),pearl,M([s*.595,0,0]));
        q.add(profile(band,.048,.006),carbon,M([s*.477,0,0]));
        q.add(unitBox, neon, M([s * 0.895, 0.71, -0.01], [0, 0, 0], [0.012, 0.038, 0.38]));
      }
      // The folded wing is also the starter kart's tail panel. Letterbox
      // inlays sit on its convex skin and rotate clear with the main foil.
      for (const side of [-1,1]) {
        foil(q,carbon,side,[[.09,-.13],[.29,-.143],[.793,-.099],[.78,.095],[.22,.036]],.825,.036,-.173);
        foil(q,brake,side,[[.183,-.08],[.321,-.093],[.644,-.069],[.652,.008],[.255,-.008]],.852,.025,-.173);
        foil(q,brake,side,[[.684,-.064],[.752,-.053],[.743,.024],[.697,.012]],.852,.025,-.173);
        foil(q,pearl,side,[[.148,.071],[.326,.082],[.799,.134],[.789,.163],[.269,.109]],.843,.022,-.173);
      }
      // Cast badge with a recessed surround and four toes. Shapes are
      // modelled in wing space, never billboarded onto the camera.
      const disk = new T.CylinderGeometry(1,1,1,14);
      q.add(disk,pearl,M([0,.842,-.005],[-.173,0,0],[.182,.028,.181]));
      q.add(disk,carbon,M([0,.865,-.01],[-.173,0,0],[.153,.028,.154]));
      for (const [x,z,w,h] of [[0,-.052,.077,.052],[-.085,.017,.025,.035],[.085,.017,.025,.035],[-.035,.062,.025,.035],[.035,.062,.025,.035]])
        q.add(disk,pearl,M([x,.889+.17*z,z-.014],[-.173,0,0],[w,.024,h]));
      q.add(unitBox, neon, M([0, 0.7, -0.27], [0, 0, 0], [1.6, 0.022, 0.02]));
    },
    { r: [-1.03, 0, 0] },
    { r: [-.19, 0, 0] },
    [.045,.73],
  );

  parts.push(wing);
  for (const s of [-1,1]) {
    const tip=piece(wing.obj,[s*.65,.708,-.016],q=>{
      foil(q,carbon,s,[[-.04,.19],[.69,-.08],[.75,-.37],[-.04,-.16]],0,.064);
      foil(q,accentPaint,s,[[.06,.16],[.67,-.08],[.71,-.23],[.057,.016]],.038,.04);
      edge(q,neon,[s*.07,0,-.2],[s*.744,0,-.383],.046,.045);
      q.add(profile([[-.3,-.062],[-.055,-.007],[-.32,.238],[-.44,.273]],.06,.011),accentPaint,M([s*.697,0,0]));
    },{s:[.18,.74,.48]},{r:[.09,0,s*.22]},[.41,.995]);
    tip.hideFolded=true;
    parts.push(tip);
  }
  // Twin rear boosters: slide back out of the bumper and spread apart.
  for (const s of [-1, 1]) {
    const pod = piece(
      g,
      [s * 0.4, 0.62, -1.0],
      (q) => {
        q.add(unitCyl,carbon,M([0,0,-.08],[Math.PI/2,0,0],[.149,.52,.149]));
        for (let i=0;i<3;i++) q.add(new T.TorusGeometry(.15,.017,5,16),i===1?neon:chrome,M([0,0,-.09-.082*i]));
        q.add(new T.TorusGeometry(0.11, 0.025, 8, 24), chrome, M([0, 0, -0.34]));
        q.add(new T.CircleGeometry(0.095, 22), flame, M([0, 0, -0.365], [0, Math.PI, 0]));
        q.add(softBox, chrome, M([s * -0.14, -0.06, 0], [0, 0, 0], [0.2, 0.06, 0.2]));
      },
      {},
      { p: [s * 0.13, 0.02, -0.36], r: [.037, -s * .095, 0] },
      [0.02, 0.7],
    );
    exhaust.push({ parent: pod.obj, tip: new T.Vector3(0, 0, -0.37), dir: new T.Vector3(0, 0, -1), size: 0.97 });
    parts.push(pod);
  }
  return { group: g, exhaust, glow: [neon, flame, brake], rig: { parts, spin: [], tilt: 0, lift: 0.03 } };
}

// --- 棉花糖 (v2.8): a round sweet-shop kart --------------------------------------
// A glossy rounded tub with a cream rim, a button nose and chunky wheels.
// Transforms: two cotton-candy clouds puff out at its sides, a pair of candy
// rockets slide out of the tail, and a lollipop swirl turns behind the seat.
function puff(trim = {}) {
  const t = { shell: 0xffa9c2, cream: 0xfff4ea, accent: 0xff6f9f, glow: 0xffc1dc, under: 0xff8fbd, ...trim };
  const g = new T.Group(),
    p = new Parts(),
    shell = paint("puff-shell-" + hex(t.shell), t.shell, { metalness: 0.15, roughness: 0.22, reflect: 0.8 }),
    // (The tub is seen from inside too: both faces drawn, lit the right way.)
    tubPaint = (() => {
      const key = "puff-tub-" + hex(t.shell);
      if (!cache.has(key)) {
        const m = shell.clone();
        m.side = T.DoubleSide;
        cache.set(key, m);
      }
      return cache.get(key);
    })(),
    seat = std("puff-seat-" + hex(t.shell), { color: new T.Color(t.shell).multiplyScalar(0.78), roughness: 0.6 }, 0.3),
    cream = std("puff-cream-" + hex(t.cream), { color: t.cream, metalness: 0, roughness: 0.55 }, 0.4),
    accent = paint("puff-accent-" + hex(t.accent), t.accent, { metalness: 0.3, roughness: 0.25, reflect: 0.9 }),
    carbon = std("carbon", { color: 0x24282d, metalness: 0.35, roughness: 0.42 }, 0.6),
    chrome = std("chrome", { color: 0xe3e8ee, metalness: 1, roughness: 0.14 }, 1.5),
    lights = glowing(0xfff6e8),
    sweet = glowing(t.glow), brake = stopLens(),
    under = underglow(t.under, 0.45);
  // The tub: the lower half of a squashed egg, open at the top (the driver
  // sits in it), with a floor inside; and a cream rim round its edge.
  const tub = new T.SphereGeometry(1, 40, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  p.add(tub, tubPaint, M([0, 0.82, 0.1], [0, 0, 0], [0.86, 0.6, 1.55]));
  p.add(new T.CircleGeometry(1, 40), seat, M([0, 0.5, 0.1], [-Math.PI / 2, 0, 0], [0.8, 1.45, 1]));
  // A rounded hood over the front half, like a scoop of ice cream.
  const dome = new T.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  p.add(dome, shell, M([0, 0.8, 0.98], [0, 0, 0], [0.8, 0.34, 0.66]));
  p.add(new T.TorusGeometry(1, 0.075, 10, 64), cream, M([0, 0.83, 0.1], [Math.PI / 2, 0, 0], [0.86, 1.55, 1]));
  // Recessed candy lenses follow the curved rim, above the sliding pods.
  const dropLens = new T.SphereGeometry(1,10,6);
  for (const s of [-1,1]) {
    p.add(dropLens,cream,M([s*.416,.834,-1.298],[0,-s*.72,s*.1],[.221,.116,.094]));
    p.add(dropLens,brake,M([s*.445,.848,-1.346],[0,-s*.72,s*.1],[.163,.079,.063]));
    p.add(dropLens,lights,M([s*.423,.879,-1.407],[0,-s*.72,s*.1],[.052,.02,.023]));
  }
  // Cream drips over the rim, and a row of sprinkles on the nose.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2,
      x = Math.sin(a) * 0.86,
      z = 0.1 + Math.cos(a) * 1.55;
    p.add(unitSphere, cream, M([x * 1.01, 0.76, z], [0, 0, 0], [0.09, 0.13 + (i % 3) * 0.03, 0.09]));
  }
  for (let i = 0; i < 6; i++) p.add(unitBox, [accent, cream, sweet][i % 3], M([(i - 2.5) * 0.12, 0.62 + Math.abs(i - 2.5) * -0.012, 1.58 - Math.abs(i - 2.5) * 0.02], [0.4, i * 0.7, 0.3], [0.035, 0.035, 0.11]));
  p.add(unitCyl,cream,M([0,1.15,-.92],[0,0,0],[.026,.76,.026]));
  // Fluted cream skirt, fruit piping, and a pair of inset headlight rings.
  const drop = new T.SphereGeometry(1,12,8);
  for(const side of [-1,1]) {
    for(let i=0;i<5;i++) p.add(drop, i%2 ? cream : shell,
      M([side*(.16+.147*i),.367+Math.abs(i-2)*.025,1.58-i*i*.018],[0,0,0],[.148,.108,.18]));
    p.add(new T.TorusGeometry(.132,.04,7,20),accent,M([side*.45,.68,1.487],[0,side*.4,0]));
    p.add(drop,lights,M([side*.45,.68,1.5],[0,0,0],[.119,.122,.08]));
    edge(p,accent,[side*.83,.67,.59],[side*.941,.623,-.425],.104,.143);
    for(let j=0;j<3;j++) p.add(drop,cream,M([side*(.867+j*.035),.654,.386-.2*j],[0,0,0],[.067,.053,.052]));
    for(let j=0;j<3;j++) p.add(drop,j%2?accent:cream,M([side*(.09+j*.145),1.114-.027*j,.96+.087*j],[0,side*.42,.08],[.04,.052,.144]));
  }
  // Candy editions keep the rounded language. A bonnet bow becomes
  // paired wafer fenders; the final model unfurls a pair of sugar wings.
  if(t.edition>=2) {
    for(const s of [-1,1]) {
      edge(p,cream,[s*.343,.909,-.982],[s*.632,1.209,-1.16],.06);
      p.add(drop,accent,M([s*.651,1.205,-1.155],[.2,s*.56,-s*.32],[.178,.16,.11]));
      p.add(drop,cream,M([s*.669,1.245,-1.079],[.2,s*.56,-s*.32],[.056,.048,.04]));
      p.add(drop,accent,M([s*.162,1.166,1.113],[0,s*.24,s*.354],[.199,.107,.093]));
      p.add(drop,cream,M([s*.192,1.18,1.177],[0,s*.24,s*.354],[.107,.051,.054]));
      if(t.edition>=3) {
        for(let i=0;i<4;i++) {
          const z=1.31-.207*i;
          p.add(drop,i%2?cream:shell,M([s*.797,.808-.024*(i-1.5)**2,z],[0,0,s*.18],[.227,.141,.155]));
        }
        p.add(drop,shell,M([s*.75,.862,-1.06],[.4,0,s*.28],[.421,.112,.377]));
        p.add(drop,accent,M([s*.759,.911,-1.013],[.4,0,s*.28],[.429,.096,.381]));
      }
      if(t.edition===4) {
        p.add(drop,cream,M([s*.7,1.019,-.97],[0,0,.3*s],[.163,.149,.127]));
        for(let i=0;i<5;i++) {
          const a=Math.PI*2*i/5;
          p.add(drop,i%2?accent:cream,M([s*(.912+.143*Math.sin(a)),.631+.136*Math.cos(a),.006],
            [0,0,-s*a],[.106,.135,.122]));
        }
      }
    }
    p.add(drop,cream,M([0,1.12,1.135],[0,0,0],[.122,.106,.104]));
  }
  // Button nose bumper and round headlights.
  p.add(unitSphere, accent, M([0, 0.5, 1.68], [0, 0, 0], [0.22, 0.18, 0.14]));
  for (const s of [-1, 1]) p.add(unitSphere, lights, M([s * 0.42, 0.68, 1.45], [0, 0, 0], [0.11, 0.09, 0.06]));
  // Seat cushion, and two round tail lights.
  p.add(softBox, cream, M([0, 0.98, -0.68], [-0.2, 0, 0], [0.82, 0.5, 0.22]));
  for (const s of [-1, 1]) p.add(unitSphere, sweet, M([s * 0.34, 0.66, -1.42], [0, 0, 0], [0.12, 0.1, 0.05]));
  p.add(new T.PlaneGeometry(2.4, 4), under, M([0, 0.04, 0.1], [-Math.PI / 2, 0, 0]));
  p.build(g);
  const parts = [],
    spin = [];
  if(t.edition===4) for(const s of [-1,1]) {
    const fan=piece(g,[s*.591,1.021,-1.086],q=>{
      for(let i=0;i<3;i++) {
        const a=.06+i*.344;
        q.add(drop,i===1?accent:cream,M([s*(.315-.033*i),.071+i*.168,-.14],[0,s*.392,s*a],[.439,.122,.116]));
      }
      q.add(drop,shell,M([0,.042,0],[0,0,0],[.171,.203,.184]));
    },{r:[0,s*.12,s*.273]},{r:[.39,-s*.28,s*-.123],p:[s*.145,.064,-.16]},[.163,.94]);
    parts.push(fan);
  }
  // Cotton-candy clouds puff out at the sides.
  for (const s of [-1, 1]) {
    const cloud = piece(
      g,
      [s * 0.7, 0.86, -0.35],
      (q) => {
        for (const [x, y, z, r] of [[0.32, 0.05, 0.1, 0.3], [0.62, 0.12, -0.12, 0.26], [0.45, 0.3, -0.05, 0.24], [0.85, 0.02, -0.3, 0.2], [0.2, 0.22, -0.25, 0.2]])
          q.add(unitSphere, cream, M([s * x, y, z], [0, 0, 0], [r, r * 0.85, r]));
        for(let j=0;j<3;j++) q.add(drop,accent,M([s*(.303+.252*j),.1, -.433-.029*j],[0,0,.55],[.046,.118,.062]));
        q.add(unitSphere, sweet, M([s * 0.98, 0.0, -0.4], [0, 0, 0], [0.08, 0.08, 0.08]));
      },
      { s: [0.15, 0.15, 0.15] },
      { p: [s * 0.08, 0.06, 0] },
      [0.1, 0.9],
    );
    cloud.hideFolded = true;
    parts.push(cloud);
  }
  // Candy rockets slide out of the tail.
  const exhaust = [];
  for (const s of [-1, 1]) {
    const rocket = piece(
      g,
      [s * 0.36, 0.62, -1.1],
      (q) => {
        q.add(lathe([[0, 0.3], [0.08, 0.24], [0.13, 0.1], [0.13, -0.22], [0.11, -0.28]], 20), accent);
        q.add(lathe([[0.132, 0.02], [0.135, -0.08], [0.132, -0.1]], 20), cream);
        q.add(new T.TorusGeometry(0.1, 0.022, 8, 20), chrome, M([0, 0, -0.28]));
        q.add(new T.CircleGeometry(0.09, 18), sweet, M([0, 0, -0.29], [0, Math.PI, 0]));
      },
      { s: [0.5, 0.5, 0.5] },
      { p: [s * 0.18, 0.02, -0.3] },
      [0.2, 0.85],
    );
    rocket.hideFolded = true;
    parts.push(rocket);
    exhaust.push({ parent: rocket.obj, tip: new T.Vector3(0, 0, -0.29), dir: new T.Vector3(0, 0, -1), size: 0.9 });
  }
  // Spin the candy disk independently of its supporting stalk.
  const swirl = new T.Group();
  swirl.position.set(0, 1.55, -0.92);
  g.add(swirl);
  const sp = new Parts();
  for(let i=0;i<3;i++) sp.add(new T.TorusGeometry(.07+i*.07,.022,5,22,Math.PI*1.6),[accent,sweet,accent][i],M([0,0,-.036],[0,0,i*1.2]));
  sp.add(new T.CylinderGeometry(0.26, 0.26, 0.06, 28), cream, M([0, 0, 0], [Math.PI / 2, 0, 0]));
  for (let i = 0; i < 3; i++) sp.add(new T.TorusGeometry(0.07 + i * 0.07, 0.022, 6, 24, Math.PI * 1.6), [accent, sweet, accent][i], M([0, 0, 0.035], [0, 0, i * 1.2]));
  sp.build(swirl, { shadows: false });
  spin.push({ obj: swirl, axis: "z", idle: 1.2, boost: 14 });
  return {
    group: g,
    wheels: mountWheels(g, {
      layout: [
        [true, 0.86, 0.36, 0.98, 0.36, 0.34],
        [false, 0.9, 0.42, -0.82, 0.42, 0.44],
      ],
      style: { edition:t.edition, rim: cream, spokes: 4, hub: accent },
    }),
    exhaust,
    glow: [sweet, under, brake],
    rig: { parts, spin, tilt: 0, lift: 0.05 },
    plate: [0, 0.44, 1.66],
    antenna: [-0.62, 0.86, -0.9],
  };
}

// Club racers, rally buggies, endurance prototypes and steam roadsters
// share their seat, axles and attachment points. Their silhouettes and
// moving hardware are built in body coordinates, the same as the driver.
function coachbuilt(family, trim) {
  const g = new T.Group(), p = new Parts(), parts = [], spin = [];
  const { shell, accent, edition } = trim;
  const finish = paint("coach-" + hex(shell), shell), detail = paint("inlay-" + hex(accent), accent);
  const dark = std("coach-graphite", { color: 0x354044, roughness: 0.58, metalness: 0.32 });
  const alloy = std("coach-alloy", { color: 0xb9b7a1, roughness: 0.34, metalness: 0.68 }, 0.7);
  const lens = glowing(0xffefcb), brake = stopLens(), exhaust = [];
  const block = (material, x,y,z, w,h,d) => p.add(softBox, material, M([x,y,z],[0,0,0],[w,h,d]));
  const barrel = (material, x,y,z, radius,length, angle = Math.PI/2) =>
    p.add(unitCyl, material, M([x,y,z],[angle,0,0],[radius,length,radius]));
  const beam = (material, a, b, radius) => {
    const from = new T.Vector3(...a), to = new T.Vector3(...b);
    const vector = to.clone().sub(from);
    const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),vector.clone().normalize());
    p.add(unitCyl,material,new T.Matrix4().compose(from.lerp(to,0.5),rotation,new T.Vector3(radius,vector.length(),radius)));
  };
  const rally = family === "rally", racer = family === "enduro", steam = family === "steam";
  const front = racer ? 1.84 : 1.58, base = rally ? 0.39 : 0.27;
  block(dark,0,base,0,1.51,0.25,2.82);
  p.add(smoothProfile([[0.32,base],[front-0.1,base-0.04],[front,base+0.12],[front-0.35,base+0.24],[0.65,base+0.48],[0.28,base+0.43]],racer?1.12:0.94,0.06),finish);
  for (const side of [-1,1]) {
    block(finish,side*0.69,base+0.21,-0.18,0.39,0.40,1.03);
    if (!steam) {
      foil(p,detail,side,[[.09,.5],[.18,.49],[.257,-.457],[.08,-.457]],
        base+.423,.022,racer ? .339 : .376,0,racer?1.081:.966);
    }
    block(finish,side*.38,base+.43,-.944,.36,.42,.75);
    block(dark,side*.366,base+.441,-1.329,.342,.151,.096);
    for(let j=0;j<3;j++) edge(p,brake,[side*(.244+.096*j),base+.397,-1.38],
      [side*(.274+.096*j),base+.487,-1.38],.044,.042);
    const pod = piece(g,[side*0.52,0.57,-0.92],q=>{
      q.add(unitCyl,dark,M([0,0,-0.16],[Math.PI/2,0,0],[0.135,0.54,0.135]));
      q.add(new T.TorusGeometry(.129,.025,6,20),detail,M([0,0,-.433]));
      q.add(new T.TorusGeometry(.097,.014,5,16),lens,M([0,0,-.439]));
      for (const z of [-.19,-.26,-.33]) q.add(new T.TorusGeometry(.137,.014,5,16),detail,M([0,0,z]));
    },{}, {p:[side*0.1,0.04,-0.24]},[0,0.64]);
    parts.push(pod);
    exhaust.push({parent:pod.obj,tip:new T.Vector3(0,0,-0.44),dir:new T.Vector3(0,0,-1),size:0.86});
  }
  diffuser(p,dark,detail,racer?-1.64:-1.44);
  if (rally) {
    block(dark,0,.543,1.498,1.43,.355,.249);
    for (let j=-3;j<=3;j++) block(alloy,j*.089,.54,1.647,.029,.235,.052);
    for(const side of [-1,1]) {
      beam(dark,[side*0.67,0.48,0.5],[side*0.79,1.535,-1.159],0.067);
      beam(dark,[side*0.79,1.535,-1.159],[side*0.62,0.48,-1.27],0.067);
      // Raised wheel arches, a skid plate and encased driving lights.
      for (const [z,y] of [[.94,.96],[-.88,1.01]]) {
        p.add(profile([[-.514,-.24],[-.264,.065],[.237,.065],[.496,-.164],[.49,-.299],[.174,-.051],[-.222,-.052],[-.502,-.35]],.544,.021),
          finish,M([side*.91,y,z]));
        edge(p,dark,[side*1.184,y-.014,z-.253],[side*1.184,y-.016,z+.207],.049,.075);
      }
      beam(detail,[side*.746,.34,.654],[side*.792,.35,-.544],.064);
      beam(alloy,[side*.681,.546,.448],[side*.719,.61,-.48],.034);
      barrel(dark,side*.484,.613,1.627,.184,.136);
      barrel(lens,side*.484,.613,1.712,.119,.046);
      p.add(new T.TorusGeometry(.131,.022,6,18),detail,M([side*.484,.613,1.741]));
      beam(detail,[side*.68,.389,1.69],[side*.692,.707,1.598],.046);
      const shutter=piece(g,[side*.806,1.106,-.905],q=>{
        for(let j=0;j<3;j++) q.add(unitBox,j===0?detail:dark,
          M([side*.123,j*.025,-.12+j*.139],[-.26,0,0],[.514,.047,.129]));
      },{},{r:[-.53,0,side*.432],p:[side*.173,.033,-.088]},[.33,1]);
      parts.push(shutter);
    }
    beam(alloy,[-0.79,1.535,-1.159],[0.79,1.535,-1.159],0.07);
    for(let i=0;i<edition+2;i++){
      const x=(i-(edition+1)*.5)*.253;
      barrel(dark,x,1.642,-1.156,.124,.161);
      barrel(lens,x,1.642,-1.064,.093,.037);
    }
    beam(alloy,[-.71,.389,1.718],[.71,.389,1.718],.067);
    if(edition>=2) {
      block(detail,0,.332,1.579,1.94,.135,.393);
      for(const side of [-1,1]) {
        beam(dark,[side*.872,.34,1.683],[side*1.09,.56,1.29],.062);
        block(finish,side*.966,.416,1.52,.29,.222,.264);
        block(lens,side*.957,.476,1.664,.247,.059,.029);
        if(edition<3) continue;
        // Arched brush bar, hood intake, mud flaps and caged lamps.
        beam(detail,[side*.296,.359,1.763],[side*.336,.86,1.664],.048);
        barrel(dark,side*.148,.717,1.695,.137,.183);
        barrel(lens,side*.148,.717,1.79,.097,.032);
        block(dark,side*.95,.423,-1.392,.459,.552,.055);
        block(detail,side*.95,.189,-1.431,.429,.081,.039);
        for(const z of [-.88,.94]) for(let i=0;i<3;i++)
          edge(p,detail,[side*1.185,z<0?1.001:.968,z-.214+.13*i],[side*1.185,z<0?1.091:1.032,z-.124+.13*i],.066);
        if(edition===4) {
          beam(dark,[side*.968,.94,.769],[side*.983,1.351,-.709],.036);
          beam(detail,[side*.809,1.51,-1.032],[side*1.102,1.032,-.697],.07);
          p.add(profile([[-1.448,1.041],[-.821,1.112],[-1.162,1.574],[-1.491,1.481]],.089,.021),finish,M([side*.821,0,0]));
          edge(p,detail,[side*.878,1.488,-1.428],[side*.878,1.115,-.909],.048);
        }
      }
      if(edition>=3) {
        beam(detail,[-.335,.862,1.66],[.335,.862,1.66],.045);
        block(finish,0,.967,.782,.692,.171,.43);
        block(dark,0,.953,1.007,.592,.117,.056);
      }
      if(edition===4) {
        block(finish,0,1.441,-1.232,1.864,.097,.613);
        block(brake,0,1.431,-1.558,1.657,.076,.059);
      }
    }
  } else if (racer) {
    for(const side of [-1,1]) {
      splitter(p,side,dark,detail,1.87,1.132);
      sill(p,side,1.084,finish,dark,detail);
      // A continuous flared roof over the wheel, with a visible tyre below.
      p.add(profile([[-1.56,.586],[-1.273,.745],[-1.016,.867],[-.74,.859],[-.43,.659],[.414,.519],[.8,.796],[1.10,.818],[1.52,.566],
        [1.638,.373],[1.463,.44],[1.101,.7],[.788,.7],[.413,.409],[-.408,.465],[-.799,.738],[-1.127,.703],[-1.52,.431]],.515,.031),
        finish,M([side*.865,0,0]));
      for (let j=0;j<3;j++) edge(p,dark,[side*.73,.894,-1.025+.091*j],[side*1.042,.896,-1.025+.091*j],.05,.029);
      block(dark,side*.83,.497,1.579,.418,.209,.147);
      for (let j=0;j<3;j++) edge(p,lens,[side*(.717+j*.108),.421,1.677],
        [side*(.75+j*.108),.573,1.658],.049,.043);
      edge(p,detail,[side*.565,.377,1.685],[side*.928,.664,1.413],.059,.036);
      p.add(smoothProfile([[-1.57,0.33],[1.58,0.25],[1.54,0.48],[0.97,0.73],[0.47,0.48],[-1.24,0.71],[-1.61,0.63]],.213,.048),finish,M([side*.65,0,0]));
      block(detail,side*0.86,0.73,-0.87,0.13,0.05,0.61);
      block(dark,side*0.73,0.55,-1.48,0.36,0.14,0.24);
    }
    sportsFloor(p,edition,finish,dark,detail,1.955,1.129);
    if(edition>=2) for(const side of [-1,1]) {
      edge(p,detail,[side*.997,.851,.858],[side*1.062,.626,1.444],.066,.042);
      if(edition<3) continue;
      // Over-axle intake snorkels and aero fences.
      p.add(profile([[-1.471,.649],[-.311,.832],[-.244,1.031],[-.695,1.12],[-1.036,.935]],.29,.035),finish,M([side*.754,0,0]));
      block(dark,side*.754,.966,-.269,.228,.126,.098);
      edge(p,detail,[side*.917,1.11,-.67],[side*.917,.731,-1.356],.046,.05);
      if(edition===4) {
        p.add(profile([[.344,.552],[1.47,.563],[1.042,.926],[.663,.993]],.102,.02),dark,M([side*1.09,0,0]));
        edge(p,lens,[side*1.09,.992,.644],[side*1.09,.928,1.067],.103,.026);
        for(let j=0;j<4;j++) edge(p,dark,[side*.647,.828,.848+.066*j],[side*1.028,.836,.866+.066*j],.035,.069);
      }
    }
    block(dark,0,0.23,1.60,1.93,0.08,0.48);
    p.add(plate([[-0.03,-1.5],[0.03,-1.5],[0.03,-0.60],[-0.03,-0.60]],0.48),detail,M([0,0.85,0]));
  } else if (steam) {
    if(edition>=2) {
      for(const side of [-1,1]) {
        // Brass steam lines arc over the wheels. The last pair of stacks
        // flank the boiler instead of obscuring the driver's face.
        p.add(profile([[.38,.56],[.54,.83],[1.018,.876],[1.374,.664],[1.581,.339],[1.51,.311],[1.253,.64],[.911,.787],[.594,.769]],.436,.017),finish,M([side*.864,0,0]));
        beam(detail,[side*1.074,.878,.525],[side*1.074,.917,1.021],.032);
        if(edition<3) continue;
        beam(detail,[side*.526,.856,1.391],[side*.639,1.008,.445],.058);
        beam(detail,[side*.639,1.008,.445],[side*.673,.654,.153],.058);
        p.add(profile([[-1.405,.521],[-.888,.915],[-.428,.763],[-.619,.992],[-.974,1.022],[-1.361,.799]],.373,.025),finish,M([side*.937,0,0]));
        for(let j=0;j<3;j++) {
          beam(detail,[side*1.124,.821+j*.052,-.755],[side*1.124,.829+j*.053,-1.152],.021);
        }
        if(edition===4) {
          barrel(dark,side*.614,.999,.682,.104,.568,0);
          for(const y of [.901,1.128,1.257]) barrel(detail,side*.614,y,.682,.147,.064,0);
          barrel(lens,side*.614,1.289,.682,.092,.02,0);
          for(let j=0;j<3;j++) {
            foil(p,j===1?finish:detail,side,[[.246,1.59],[.552,1.614],[.946-j*.112,1.267],[.439,1.281]],
              .757+.09*j,.054,.028,.177);
          }
        }
      }
      if(edition>=3) {
        p.add(new T.TorusGeometry(.281,.027,6,24),detail,M([0,.71,1.65]));
        for(let j=0;j<12;j++) {
          const a=2*Math.PI*j/12;
          block(lens,.246*Math.cos(a),.71+.246*Math.sin(a),1.649,.031,.031,.038);
        }
      }
    }
    barrel(finish,0,0.71,1.01,0.38,1.06);
    barrel(dark,0,.71,1.552,.354,.074);
    barrel(detail,0,.71,1.596,.247,.046);
    barrel(finish,0,.71,1.625,.192,.045);
    for(let i=0;i<10;i++) barrel(detail,.297*Math.cos(.628*i),.71+.297*Math.sin(.628*i),1.596,.022,.047);
    for(let i=-3;i<=3;i++) beam(detail,[i*.112,.44,1.472],[i*.127,.206,1.81],.032);
    for(const z of [0.59,0.92,1.29,1.5]) p.add(new T.TorusGeometry(0.38,0.036,8,28),detail,M([0,0.71,z]));
    barrel(dark,0,1.18,1.1,0.115,0.46,0);
    barrel(detail,0,1.39,1.1,0.16,0.10,0);
    for(const side of [-1,1]) {
      barrel(detail,side*.67,.68,.3,.082,.98);
      barrel(detail,side*.538,.653,1.408,.148,.228);
      barrel(lens,side*.538,.653,1.544,.105,.054);
      beam(detail,[side*.454,.738,1.141],[side*.711,.777,.34],.051);
      p.add(profile([[-1.21,.373],[-.51,.354],[.204,.49],[.366,.279],[-.478,.204],[-1.3,.228]],.31,.031),detail,M([side*.809,0,0]));
      const valve=piece(g,[side*.644,.79,-.907],q=>{
        q.add(unitCyl,dark,M([0,.143,0],[0,0,0],[.103,.44,.103]));
        for(const y of [.023,.126,.316]) q.add(unitCyl,detail,M([0,y,0],[0,0,0],[.129,.044,.129]));
        q.add(unitCyl,lens,M([0,.277,0],[0,0,0],[.105,.039,.105]));
      },{r:[-.542,0,0]},{r:[-.388,0,-side*.837],p:[0,.198,0]},[.07,.754]);
      parts.push(valve);
      const rotor=new T.Group(); rotor.position.set(side*0.88,0.70,-0.36);
      const disk = new Parts();
      disk.add(new T.TorusGeometry(0.30,0.047,8,26),detail,M([0,0,0],[0,Math.PI/2,0]));
      for(let n=0;n<3;n++)disk.add(unitBox,alloy,M([0,0,0],[n*Math.PI/3,0,0],[0.08,0.56,0.064]));
      disk.build(rotor);g.add(rotor);spin.push({obj:rotor,axis:"x",idle:1.3,boost:18});
    }
  } else {
    sportsFloor(p,edition,finish,dark,detail,1.742,1.005);
    block(dark,0,.416,1.58,.649,.213,.134);
    block(dark,0,.834,-.641,.814,.559,.162);
    block(detail,0,1.052,-.642,.819,.059,.179);
    for (let j=-2;j<=2;j++) block(alloy,j*.104,.421,1.657,.022,.105,.031);
    for (const side of [-1,1]) {
      // A taller two-post deck and painted cowl tie the club editions to
      // the starter's silhouette; the race cars add flared arches and LEDs.
      block(dark,side*.469,.858,-1.208,.124,.35,.147);
      if (edition>=3) {
        p.add(profile([[.52,.736],[.884,.942],[1.234,.832],[1.546,.553],[1.508,.417],[1.184,.741],[.831,.773]],.46,.028),
          finish,M([side*.729,0,0]));
        edge(p,detail,[side*.887,.965,.887],[side*.887,.839,1.232],.081,.033);
        edge(p,lens,[side*.59,.65,1.486],[side*.9,.65,1.486],.087,.056);
        edge(p,dark,[side*.59,.577,1.521],[side*.9,.577,1.521],.105,.065);
      }
    }
    for(const side of [-1,1]) {
      if(edition>=3) {
        p.add(profile([[-1.23,.662],[-.883,.977],[-.453,.912],[-.184,.534],[-.582,.861],[-.942,.83]],.408,.024),finish,M([side*.861,0,0]));
        edge(p,detail,[side*.874,.979,-.861],[side*.874,.916,-.426],.133,.059);
        if(edition===4) {
          p.add(profile([[.304,.572],[.512,.873],[.967,.939],[1.362,.719],[1.45,.416],[1.031,.806],[.589,.804]],.338,.017),finish,M([side*.934,0,0]));
          edge(p,lens,[side*.757,.731,1.348],[side*1.11,.73,1.35],.043,.056);
          for(let j=0;j<3;j++) edge(p,detail,[side*.783,.95-.014*j,.946-j*.115],[side*1.043,.95-.014*j,.946-j*.115],.039,.029);
          p.add(profile([[-.52,.59],[-.116,.793],[.289,.628],[-.34,.367]],.19,.035),dark,M([side*.864,0,0]));
        }
      }
      sill(p,side,1.00,finish,dark,detail);
      splitter(p,side,dark,detail,1.679,.902);
      p.add(profile([[1.543,.257],[1.446,.591],[1.196,.769],[.894,.881],[.52,.798],[.744,.715],[1.16,.564],[1.356,.315]],.33,.025),finish,M([side*.692,0,0]));
      block(detail,side*.58,.47,.68,.20,.16,.78);
      if (edition===2) {
        barrel(dark,side*.436,.55,1.54,.14,.10);
        barrel(lens,side*.436,.55,1.61,.1,.035);
      } else {
        block(detail,side*.489,.464,1.536,.312,.153,.216);
        block(dark,side*.484,.481,1.643,.243,.09,.039);
      }
    }
  }
  p.build(g);
  const club = family === "club";
  const rise = club ? .213 + (edition-1)*.051 : rally ? 0 : (edition-1)*(steam ? .066 : .107);
  const wing = piece(g,[0,rally ? .94:.86+rise,-1.24],q=>{
    const w = (racer ? 2.14 : steam ? 1.25 : 1.60) + .073*(edition-1);
    if(!rally) upperPlane(q,edition,w*.5,finish,dark,detail);
    if(club) {
      q.add(profile([[-.433,-.085],[-.087,-.091],[.091,.016],[-.384,.048]],w-.056,.017),dark);
      for(const side of [-1,1]) {
        edge(q,detail,[side*.057,.062,-.35],[side*(w*.5-.072),.062,-.35],.051);
        q.add(unitBox,finish,M([side*w*.437,.053,-.177],[0,0,0],[.077,.033,.386]));
      }
    }
    q.add(profile([[-.39,-.066],[.047,.017],[.029,.074],[-.38,.023]],w,.018),detail);
    // Layer the blade over the rear edge rather than burying it inside
    // the folded second wing. The inboard signature follows the edition.
    q.add(unitBox,dark,M([0,-.024,-.443],[0,0,0],[w*.883,.11,.075]));
    for (const side of [-1,1]) {
      const count = rally ? 3 : steam ? 2 : 1;
      for (let i=0;i<count;i++) {
        const lo=(.077+i*.34/count)*w, hi=(.077+(i+1)*.34/count)*w-.024;
        edge(q,brake,[side*lo,-.032,-.487],[side*hi,-.007,-.487],.035,.064);
      }
      edge(q,detail,[side*.046,.012,-.486],[side*.018,-.052,-.486],.029,.029);
    }
    for(const side of [-1,1]) {
      q.add(profile([[-.48,-.18],[.109,-.03],[.033,.091],[-.395,.196]],.076,.016),finish,M([side*w*.5,0,0]));
      if(racer) {
        foil(q,dark,side,[[.046,-.088],[.971,-.097],[1.232,-.62],[.446,-.523]],-.102,.035);
        edge(q,lens,[side*.682,-.11,-.574],[side*1.229,-.109,-.638],.026,.026);
      }
      q.add(unitCyl,dark,M([side*w*0.30,-.176-rise*.5,0],[0,0,0],[.049,.41+rise,.049]));
    }
  },{r:[club || (edition>=3 && !rally) ? -.035 : -.312,0,0]},{p:[0,racer ? .32 : .216,-.14],r:[.12,0,0]},[.25,1]);
  parts.push(wing);
  if (racer || family==="club") {
    // For the fixed biplane, deploy the third flap *below* the main
    // deck instead of passing through the upper wing.
    const below = edition>=3;
    const plane=piece(wing.obj,[0,0,-.296],q=>{
      const span=racer?1.28:1.023;
      q.add(profile([[-.222,-.032],[.144,.008],[.151,.037],[-.213,.014]],span*2,.013),finish);
      for(const s of [-1,1]) {
        q.add(unitBox,detail,M([s*.52,below ? .074 : -.071,.056],[below ? -.42 : .42,0,0],[.041,.198,.032]));
        edge(q,lens,[s*.06,.005,-.232],[s*span,.006,-.232],.027);
      }
    },{s:[.52,1,.32]},{p:[0,below ? -.138 : .176,-.141],r:[.142,0,0]},[.51,.99]);
    plane.hideFolded=true;
    parts.push(plane);
  }
  if(edition===4) {
    if(rally) outriggers(g,parts,[.806,1.401,-1.292],[.648,.394],finish,dark,brake,.47);
    else if(steam) outriggers(g,parts,[.752,.922,-.865],[.697,.65],finish,detail,lens,.929);
    else if(racer) outriggers(g,parts,[.801,1.011,-.646],[.866,.796],finish,detail,lens,.279);
    else outriggers(g,parts,[.778,.935,-.63],[.697,.541],finish,dark,detail,.969);
  }
  const r = rally ? 0.46 : 0.39;
  return {group:g,wheels:mountWheels(g,{layout:[[true,0.90,r,0.94,r,rally?0.47:0.35],[false,0.93,r+0.025,-0.88,r+0.025,0.43]],
    style:{edition,rim:alloy,spokes:edition+3,hub:detail}}),rig:{parts,spin,tilt:0,lift:0.04},
    exhaust,glow:[lens,brake],plate:[0,steam ? .71 : base+.12,steam?1.662:rally?1.665:front+.072],antenna:[-0.64,0.86,-1.06]};
}

const BUILDERS = { thunder, jet, phantom, puff, ...Object.fromEntries(["club","rally","enduro","steam"].map(id => [id, trim => coachbuilt(id,trim)])) };
export const PREMIUM_BODIES = Object.keys(BUILDERS);
// Build a premium body: { group, wheels, exhaust: [{parent?, tip, dir, size}],
// glow, rig, plate, antenna }. Glowing materials are fresh per kart (they
// pulse with that kart's boosts); everything else is shared. `trim`: the
// livery's colours (v2.8).
export function buildBody(id, trim, opponent=false) {
  const make = BUILDERS[id], previous=compact;
  compact=opponent;
  try { return make ? make({edition:1,...trim}) : null; }
  finally { compact=previous; }
}
