import * as T from "./vendor/three.module.js";

// The bundled characters also contain two fixed, forward-pointing arms.
// Find their connected components in the unmodified source mesh. Only the
// seated instance uses the moving rig in their place. Never edit a shared GLB.
const seated = new WeakMap();
function seatedGeometry(source) {
  if (seated.has(source)) return seated.get(source);
  const p = source.attributes.position, list = source.index.array;
  const parent = Array.from({length:p.count}, (_,i) => i);
  function find(i) {
    while (i !== parent[i]) i = parent[i] = parent[parent[i]];
    return i;
  }
  // Position, not index, defines adjacency across the UV seams.
  const unique = new Map(), vertex = new T.Vector3();
  for (let i=0; i<p.count; i++) {
    const key = vertexKey(vertex.fromBufferAttribute(p,i));
    if (unique.has(key)) parent[i] = unique.get(key);
    else unique.set(key,i);
  }
  for (let i=0; i<list.length; i+=3) {
    const a = find(list[i]);
    parent[find(list[i+1])] = a;
    parent[find(list[i+2])] = a;
  }
  const bounds = new Map();
  for (let i=0; i<p.count; i++) {
    const root = find(i);
    if (!bounds.has(root)) bounds.set(root, new T.Box3());
    bounds.get(root).expandByPoint(vertex.fromBufferAttribute(p,i));
  }
  // These tests are in the two models' shared local units. The fixed arms
  // stay below the chin and reach furthest forward on either side.
  const arms = new Set(), shell = new Set();
  for (const [root,{min,max}] of bounds) {
    if (max.y < .34 && max.z > .4 && (min.x > 0 || max.x < 0)) arms.add(root);
    if (max.y > 1 && min.x < -.42 && max.x > .42) shell.add(root);
  }
  if (arms.size !== 2 || shell.size !== 1) return source;
  const base = source.clone();
  base.setIndex(Array.from(list).filter(i => !arms.has(find(i))));
  // Keep the low-poly lining just inside the outer helmet at grazing angles.
  const inner = base.attributes.position;
  for (let i=0; i<p.count; i++) if (shell.has(find(i))) {
    vertex.fromBufferAttribute(p,i);
    inner.setXYZ(i,vertex.x*.961,.604+(vertex.y-.604)*.961,.055+(vertex.z-.055)*.961);
  }
  base.userData.shared = true;
  seated.set(source,base);
  return base;
}
function vertexKey(p) {
  return Math.round(p.x*1e6)+":"+Math.round(p.y*1e6)+":"+Math.round(p.z*1e6);
}

// Subdivide the original pilots' curved faces once for close shots. Each
// edge midpoint is projected onto the two endpoint tangent planes. A seam
// keeps its own UVs/normals but shares the same new position on both sides.
const smoothed = new WeakMap();
function portraitGeometry(source) {
  if (smoothed.has(source)) return smoothed.get(source);
  const {position, normal, uv} = source.attributes;
  if (!source.index || !normal || !uv) return source;
  const points = [], normals = [], uvs = [], indices = [], original = [];
  const pa = new T.Vector3(), pb = new T.Vector3(), na = new T.Vector3(), nb = new T.Vector3();
  const delta = new T.Vector3(), middle = new T.Vector3();
  const weld = new Map(), edgePositions = new Map(), edges = new Map();
  for (let i=0; i<position.count; i++) {
    pa.fromBufferAttribute(position, i);
    points.push(pa.x, pa.y, pa.z);
    na.fromBufferAttribute(normal, i);
    normals.push(na.x, na.y, na.z);
    uvs.push(uv.getX(i), uv.getY(i));
    const key = vertexKey(pa);
    if (!weld.has(key)) weld.set(key,i);
    original.push(weld.get(key));
  }
  const key = (a,b) => Math.min(a,b)*position.count + Math.max(a,b);
  function split(a,b) {
    const edge = key(a,b);
    if (edges.has(edge)) return edges.get(edge);
    const index = points.length/3, pair = key(original[a],original[b]);
    edges.set(edge,index);
    na.fromBufferAttribute(normal,a);
    nb.fromBufferAttribute(normal,b);
    if (edgePositions.has(pair)) {
      middle.fromArray(points,edgePositions.get(pair));
    } else {
      edgePositions.set(pair,points.length);
      pa.fromBufferAttribute(position,a);
      pb.fromBufferAttribute(position,b);
      delta.subVectors(pb,pa);
      middle.lerpVectors(pa,pb,.5);
      if (na.dot(nb) > .24 && delta.lengthSq() < .065) {
        middle.addScaledVector(na,-.19*delta.dot(na)).addScaledVector(nb,.19*delta.dot(nb));
      }
    }
    points.push(middle.x, middle.y, middle.z);
    na.add(nb).normalize();
    normals.push(na.x,na.y,na.z);
    uvs.push((uv.getX(a)+uv.getX(b))*.5,(uv.getY(a)+uv.getY(b))*.5);
    return index;
  }
  const list = source.index.array;
  for (let i=0;i<list.length;i+=3) {
    const a=list[i], b=list[i+1], c=list[i+2], ab=split(a,b), bc=split(b,c), ca=split(c,a);
    indices.push(a,ab,ca, ab,b,bc, ca,bc,c, ca,ab,bc);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geo.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uvs,2));
  geo.setIndex(indices);
  geo.userData.shared = true;
  smoothed.set(source,geo);
  return geo;
}

// The two original single-mesh drivers share an opening pitched back by
// about ten degrees. A fitted shell sits over their own helmet, so the face,
// pose and texture can stay in the source GLB. Coordinates are seat-relative.
export function racingHelmet(driver,kind,accent,{mat,box,ball,cyl,staticBatch,detail}) {
  if (driver.isMesh) {
    const mesh = seatedGeometry(driver.geometry);
    driver.geometry = detail ? portraitGeometry(mesh) : mesh;
  }
  const parts=new T.Group(), cap=new T.Group(), captain=kind==="nova";
  const ink=0x232f45, rim=0x52657b, accent2=captain?0xe57c34:0x478fbf;
  const pearl=captain?0xfff4d6:0xeaf6ff, piping=captain?0xffc33d:0x6ce7ed;
  cap.position.set(0,1.804,-.027);cap.rotation.x=-.173;
  parts.add(cap);
  const shell=new T.Mesh(new T.SphereGeometry(.966,detail?44:30,detail?26:17,0,2*Math.PI,1.023,Math.PI-1.023),mat(pearl,.39));
  shell.rotation.x=Math.PI/2;
  cap.add(shell);
  function ring(radius,width,z,c) {
    const m=new T.Mesh(new T.TorusGeometry(radius,width,detail?7:6,detail?52:36),mat(c));
    m.position.z=z;cap.add(m);
  }
  ring(.814,.071,.481,ink);
  ring(.823,.037,.531,accent);
  ring(.737,.036,.48,rim);
  ring(.706,.021,.465,ink);
  // The lining ends in a pale, ragged edge just inside the last ring. This
  // seal lies on that edge, so the opening keeps the width it always had.
  ring(.664,.025,.452,ink);
  // Conformal inlaid stripes run continuously from the brow to the back.
  function stripe(x0,x1,r,color,end) {
    const p=[],faces=[], across=Math.max(1,Math.ceil((x1-x0)/.045)), row=across+1;
    for(let i=0;i<=46;i++) {
      const t=1.047+(end-1.047)*i/46;
      // Follow the shell across the stripe as well as along it. A single
      // flat strip sinks below the dome in the middle and saws at the edge.
      for(let j=0;j<=across;j++) {
        const x=x0+(x1-x0)*j/across, w=Math.sqrt(r*r-x*x);
        p.push(x,Math.sin(t)*w,Math.cos(t)*w);
      }
      if(i<46)for(let j=0;j<across;j++){const k=row*i+j;faces.push(k,k+1,k+row,k+row,k+1,k+row+1);}
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(p,3));geo.setIndex(faces);geo.computeVertexNormals();
    cap.add(new T.Mesh(geo,mat(color)));
  }
  stripe(-.143,.143,.972,ink,4.94);
  stripe(-.075,.075,.976,accent,4.93);
  for(const s of [-1,1]){
    stripe(s*.206-.02,s*.206+.02,.97,accent2,4.9);
    const side=new T.Group();side.position.set(s*.867,-.034,-.095);
    side.rotation.y=s*Math.PI/2;cap.add(side);
    for(const [z,r,c] of [[.019,.413,ink],[.081,.365,accent],[.134,.293,rim],[.18,.247,pearl]]) {
      const m=cyl(side,c,[0,0,z],[r,.089,r]);m.rotation.x=Math.PI/2;
    }
    ball(side,accent2,[0,0,.228],[.157,.154,.039]);
    for(const a of [0,2.094,4.189])ball(side,pearl,[.327*Math.cos(a),.327*Math.sin(a),.125],[.031,.031,.021]);
    for(let i=0;i<3;i++) {
      const a=s*(.32+i*.103);
      const vent=ball(cap,ink,[a,.831-i*.052,.348],[.042,.075,.128]);
      vent.rotation.x=.34;vent.rotation.z=-s*.29;
    }
    // Rear exhaust slots with an accent lip, visible even on a small phone.
    const cheek=new T.Group();cheek.position.set(s*.508,-.134,-.8);
    cheek.rotation.set(-.124,-s*.57,-s*.19,"YXZ");cap.add(cheek);
    ball(cheek,ink,[0,0,0],[.238,.167,.061]);
    for(let j=-1;j<2;j++)box(cheek,j===1?accent:rim,[0,j*.069,-.056],[.33-j*j*.058,.025,.023]);
  }
  // A star medallion and a bubble constellation distinguish the two pilots
  // from behind without changing their original silhouettes.
  const badge=new T.Group();badge.position.set(0,.035,-.947);cap.add(badge);
  for(const [r,z,c] of [[.273,0,ink],[.22,-.035,accent]])cyl(badge,c,[0,0,z],[r,.067,r]).rotation.x=Math.PI/2;
  if(captain) {
    const star=new T.Shape();
    for(let i=0;i<=10;i++){
      const a=i*Math.PI/5,r=i%2?.078:.168;
      star[i?"lineTo":"moveTo"](r*Math.sin(a),r*Math.cos(a));
    }
    const mark=new T.Mesh(new T.ShapeGeometry(star),mat(pearl));
    mark.position.z=-.075;mark.rotation.y=Math.PI;badge.add(mark);
  } else for(const [x,y,r] of [[-.046,-.034,.115],[.094,.084,.059],[-.097,.124,.032]]) {
    ball(badge,piping,[x,y,-.077],[r,r,.019]);
    ball(badge,pearl,[x-.26*r,y+.27*r,-.098],[r*.26,r*.26,.013]);
  }
  for(const s of [-1,1]){
    const liner=ball(cap,ink,[s*.556,-.327,.357],[.123,.205,.102]);
    liner.rotation.z=-s*.5;
  }
  for(const s of [-1,1]) {
    ball(parts,0xfffdf4,[s*.21-.032,1.609,.529],[.035,.033,.014]);
    ball(parts,0xb5d7eb,[s*.21+.027,1.568,.528],[.014,.013,.009]);
  }
  if (!captain)ball(parts,0xfffdf4,[-.03,1.817,.552],[.032,.031,.015]);
  const kit=staticBatch(parts,false);
  kit.name="Pilot shell";
  kit.scale.setScalar(1/2.05);
  kit.position.set(0,-.27658,.06802);
  driver.add(kit);
}

// A single connected surface running from each shoulder to its glove. The
// elbow follows a bent two-bone chain. Round the bend and keep a continuous
// profile so that a side view never sees space between two spherical caps.
// Each rig owns its mutable buffers. Nothing is allocated during animation.
const SPOKES = 10;
const rings = [
  // distance along the chain, cross-section radius, end-cap normal
  [-.82,0,-1],[-.71,.5,-.87],[-.38,.91,-.48],[0,1.03,0],
  [.125,1.02,0],[.25,.99,0],[.34,.96,0],[.42,.93,0],[.50,.93,0],
  [.58,.94,0],[.65,.96,0],[.69,.97,0],[.7,1.02,0],[.75,1.03,0],[.76,1.04,0],
  [.87,1.01,0],[.88,.99,0],[.92,.97,0],[.93,.95,0],[1,.82,0],
  [1.36,.65,.52],[1.6,.32,.9],[1.65,0,1],
];
const cos = Array.from({length:SPOKES}, (_, i) => Math.cos(i * 2*Math.PI/SPOKES));
const sin = Array.from({length:SPOKES}, (_, i) => Math.sin(i * 2*Math.PI/SPOKES));
const n = new T.Vector3(), binormal = new T.Vector3(), tangent = new T.Vector3(),
  start = new T.Vector3(), finish = new T.Vector3(), centre = new T.Vector3();

export function sleeve(space, material, radius, shoulder, color, accent, leg = false) {
  const geo = new T.BufferGeometry(), indices = [];
  for (let i=0; i<rings.length-1; i++) for (let j=0; j<SPOKES; j++) {
    const a = i*SPOKES+j, b = i*SPOKES+(j+1)%SPOKES;
    if (i > 0) indices.push(a,b,a+SPOKES);
    if (i < rings.length-2) indices.push(b,b+SPOKES,a+SPOKES);
  }
  geo.setIndex(indices);
  for (const key of ["position","normal"]) {
    const values = new Float32Array(rings.length*SPOKES*3);
    geo.setAttribute(key, new T.BufferAttribute(values,3).setUsage(T.DynamicDrawUsage));
  }
  if (material.vertexColors) {
    // The stitched cuff follows the forearm rather than spinning through
    // it at full lock. Per-vertex colours keep it in the same draw call.
    const coat = typeof color === "number" ? new T.Color(color) : color.color;
    const stripe = new T.Color(accent), leather = new T.Color(leg ? 0x594236 : 0x524743), piping = new T.Color(0xffedcb);
    const colors = new T.BufferAttribute(new Float32Array(rings.length*SPOKES*3),3);
    for (let i=0;i<rings.length;i++) {
      const u=rings[i][0];
      const c = leg
        ? u < .65 ? coat : u < .70 ? piping : u < .76 ? stripe : leather
        : u < .70 ? coat : u < .76 ? leather : u < .88 ? stripe : u < .93 ? piping : leather;
      for(let j=0;j<SPOKES;j++)colors.setXYZ(i*SPOKES+j,c.r,c.g,c.b);
    }
    geo.setAttribute("color",colors);
  }
  // Enclose the full range of the wave, including the native helmet rig.
  geo.boundingSphere = new T.Sphere(shoulder.clone(), 1.65);
  const mesh = new T.Mesh(geo, material);
  mesh.userData.radius = radius;
  mesh.castShadow = mesh.receiveShadow = true;
  space.add(mesh);
  return mesh;
}

export function bendSleeve(mesh, a, joint, b) {
  const {position,normal} = mesh.geometry.attributes, radius = mesh.userData.radius;
  start.subVectors(joint,a);
  finish.subVectors(b,joint);
  binormal.crossVectors(start,finish);
  if (binormal.lengthSq() < 1e-10) {
    // Fully extended arm. Keep the fallback axis perpendicular as well.
    binormal.set(0,1,0);
    if (Math.abs(start.y) > Math.abs(start.z)) binormal.set(0,0,1);
    binormal.cross(start);
  }
  binormal.normalize();
  let k = 0;
  for (let i=0; i<rings.length; i++) {
    const [u,r,cap] = rings[i];
    if (u <= .25) {
      tangent.copy(start).normalize();
      centre.copy(a);
      if (u < 0) centre.addScaledVector(tangent,u*radius);
      else centre.addScaledVector(start,u*2);
    } else if (u >= .75) {
      tangent.copy(finish).normalize();
      centre.copy(b);
      if (u > 1) centre.addScaledVector(tangent,(u-1)*radius);
      else centre.addScaledVector(finish,(u-1)*2);
    } else {
      const t = 2*u-.5;
      centre.copy(joint).addScaledVector(start,-.5*(1-t)*(1-t)).addScaledVector(finish,.5*t*t);
      tangent.lerpVectors(start,finish,t).normalize();
    }
    n.crossVectors(binormal,tangent);
    const radial = Math.sqrt(1-cap*cap);
    for (let j=0; j<SPOKES; j++,k++) {
      const x = n.x*cos[j]+binormal.x*sin[j],
        y = n.y*cos[j]+binormal.y*sin[j],
        z = n.z*cos[j]+binormal.z*sin[j];
      position.setXYZ(k, centre.x+radius*r*x, centre.y+radius*r*y, centre.z+radius*r*z);
      normal.setXYZ(k, radial*x+cap*tangent.x, radial*y+cap*tangent.y, radial*z+cap*tangent.z);
    }
  }
  position.needsUpdate = normal.needsUpdate = true;
}
