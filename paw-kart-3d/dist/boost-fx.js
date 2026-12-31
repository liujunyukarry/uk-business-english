// Two-tone exhaust only for nitro. Other boosts keep their gameplay cues
// (blue/orange/pink drift charge, the mint spring and the rainbow star).
import * as T from "./vendor/three.module.js";

const colours = {
  classic: [0x19ddff, 0x2761ff], classic2: [0xffaa50, 0xfd3952],
  classic3: [0x48ffd0, 0x008eb0], classic4: [0xffd157, 0xff5a21],
  thunder: [0xffb243, 0xf61e41], thunder2: [0xffdc6e, 0xff661f],
  thunder3: [0x52eaff, 0x365aff], thunder4: [0x5ffff0, 0x17a878],
  jet: [0xffd046, 0xff3c24], jet2: [0xff942c, 0xeb1455],
  jet3: [0x83eaff, 0x9d42ff], jet4: [0xffed59, 0xff770d],
  phantom: [0x43faff, 0x8146ff], phantom2: [0xff59e4, 0x5635ff],
  phantom3: [0x71ffb2, 0x00b5ed], phantom4: [0xffcc63, 0x08bcca],
  puff: [0xffa7dc, 0xef3999], puff2: [0x95ffd7, 0x22a6f1],
  puff3: [0xffade6, 0x844dff], puff4: [0xebff70, 0x36d07f],
  rally: [0xffc255, 0xfa4a1b], rally2: [0x51ffd9, 0x0099cb],
  rally3: [0xb3ffff, 0x2188ec], rally4: [0xffad57, 0xfa2745],
  enduro: [0x75eeff, 0x286aff], enduro2: [0x92ffed, 0x04bb9f],
  enduro3: [0xffbe87, 0xff3874], enduro4: [0xffcc3c, 0xff5108],
  steam: [0xffd977, 0xf76318], steam2: [0xffbf67, 0xec2753],
  steam3: [0xd9fbff, 0x23adf1], steam4: [0x79f6ff, 0x096dff],
};
export const exhaustColours = id => colours[id] || colours.classic;

// A single axial quad per nozzle. The pressure cells stay attached to the
// engine, while the fringes stream aft. Alpha blending preserves colour on
// sunlit asphalt. The very small hot core is the only near-white area.
export function plumeMaterial() {
  return new T.ShaderMaterial({
    transparent: true, side: T.DoubleSide, forceSinglePass: true, depthWrite: false, toneMapped: false,
    uniforms: {
      time: {value: 0}, intensity: {value: 1}, primary: {value: new T.Color()}, edge: {value: new T.Color()},
    },
    vertexShader: `
      varying vec2 nozzleUV;
      void main() {
        nozzleUV = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 primary, edge;
      uniform float time, intensity;
      varying vec2 nozzleUV;
      void main() {
        float y = nozzleUV.y;
        float phase = 22.0*y - time*13.0;
        float x = 2.0*nozzleUV.x - 1.0 + y*y*(0.085*sin(phase) + 0.05*sin(phase*1.78));
        float cell = abs(fract(y*3.55 + 0.17) - 0.5)*2.0;
        float r = abs(x) / (0.07 + (1.0-y)*(0.56 + 0.12*cell + 0.036*sin(phase*2.0)));
        float outer = 1.0-smoothstep(0.66,1.28,r);
        float hot = (1.0-smoothstep(0.12,0.53,r + cell*0.34)) * (1.0-smoothstep(0.14,0.78,y));
        float core = 1.0-smoothstep(0.0,0.35,abs(x) + y*0.46);
        vec3 rgb = mix(primary, edge, smoothstep(0.28,1.04,r*0.69 + 0.71*y));
        rgb = mix(rgb, vec3(1.0,1.0,0.97), clamp(hot + core,0.0,1.0));
        float fringe = (1.0-smoothstep(0.03,0.15,abs(r-1.23))) * (0.5+0.5*sin(phase+sign(x)));
        float alpha = (outer+fringe*0.45)*(1.0-smoothstep(0.48,1.0,y))*intensity;
        gl_FragColor = vec4(rgb, alpha);
        #include <colorspace_fragment>
      }`,
  });
}

// One streaming vertex buffer per *player* nozzle. In the nozzle's rotating
// camera plane, +Y runs down the jet. Analytic trajectories keep density
// independent of frame rate, with no timers, random allocations or pools to
// drain when switching karts. The initial fan of shards does not loop.
const MOTES = 16, BURST = 12, COUNT = MOTES + BURST;
const seeds = Array.from({length: COUNT}, (_,i) => ({
  lane: i % 2 === 0 ? 1 : -1, offset: (i * .618034) % 1,
  speed: 1.72 + ((i * .7231) % 1) * 1.42, reach: .4 + (i * .419) % .6,
}));
export function jetParticles() {
  const geometry = new T.BufferGeometry(), xyz = new Float32Array(COUNT * 12),
    rgba = new Float32Array(COUNT * 16), indices = [];
  for (let i=0; i<COUNT*4; i+=4) indices.push(i,i+1,i+2,i+2,i+3,i);
  geometry.setIndex(indices);
  geometry.setAttribute("position", new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute("color", new T.BufferAttribute(rgba,4).setUsage(T.DynamicDrawUsage));
  const mesh = new T.Mesh(geometry,new T.MeshBasicMaterial({
    vertexColors:true, transparent:true, side:T.DoubleSide, forceSinglePass:true,
    depthWrite:false, fog:false, toneMapped:false,
  }));
  mesh.name = "jet-embers";
  mesh.visible = mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  const colour = new T.Color();
  function update(t, age, width, length, primary, edge, intensity, light) {
    const stream = light ? 7 : MOTES, burst = age >= .32 ? 0 : light ? 6 : BURST;
    const n = stream + burst;
    mesh.visible = intensity > .04;
    if (!mesh.visible) return;
    for (let i=0;i<n;i++) {
      const flash = i >= stream, s = seeds[flash ? MOTES + i-stream : i];
      const a = flash ? Math.min(1,age/.32) : (t*s.speed+s.offset)%1;
      const spread = flash ? .22 + 1.85*(1-(1-a)**2) : .16 + a*.71;
      const x = s.lane * width * s.reach * spread,
        y = length * (flash ? (.16 + s.offset*.73)*a : .05 + a*(.64 + s.reach*.58)),
        z = width * (s.offset-.5) * a * .63;
      const r = width * (flash ? .069 : .042) * (1-.66*a),
        h = flash ? (1-a)*.30 : (.05 + .11*s.offset)*(1-.46*a),
        dx = s.lane * h * (flash ? .75 : .18) * s.reach;
      const j = i * 12;
      xyz[j] = x-dx; xyz[j+1] = y-h; xyz[j+2] = z;
      xyz[j+3] = x-r; xyz[j+4] = y; xyz[j+5] = z;
      xyz[j+6] = x+dx; xyz[j+7] = y+h; xyz[j+8] = z;
      xyz[j+9] = x+r; xyz[j+10] = y; xyz[j+11] = z;
      colour.copy(primary).lerp(edge,s.offset);
      if (i%3===1) colour.lerp(WHITE,.88);
      const alpha = intensity * Math.min(1, (1-a)*2.5, a*10);
      for (let k=i*16;k<(i+1)*16;k+=4) {
        rgba[k]=colour.r; rgba[k+1]=colour.g; rgba[k+2]=colour.b;
        rgba[k+3]=k%16===0 ? alpha*.06 : alpha;
      }
    }
    geometry.setDrawRange(0,n*6);
    geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true;
  }
  return {mesh,update};
}
const WHITE = new T.Color(0xfffcef);

const UP = new T.Vector3(0,1,0);
// A white-hot seam between two translucent borders, emitted at each rear
// wheel. The head follows every rendered frame. Its *sample* time must not
// be reset by sub-frame updates or 90/120 Hz displays never create a trail.
export function speedTrail({ points = 26, life = .39, width = .185 } = {}) {
  const pos = new Float32Array(points*15), col = new Float32Array(points*20);
  const geo = new T.BufferGeometry(), index = [];
  for (let i=0; i<points-1; i++) for (let k=0; k<4; k++) {
    const a = i*5+k;
    index.push(a,a+1,a+5,a+1,a+6,a+5);
  }
  geo.setIndex(index);
  geo.setAttribute("position",new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute("color",new T.BufferAttribute(col,4).setUsage(T.DynamicDrawUsage));
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, side:T.DoubleSide, forceSinglePass:true,
    toneMapped:false, fog:false,
  }));
  mesh.renderOrder = 4;
  mesh.frustumCulled = mesh.visible = false;
  const pool = Array.from({length:points},()=>({p:new T.Vector3(),t:0,c:new T.Color(),edge:new T.Color()}));
  const tangent = new T.Vector3(), side = new T.Vector3(), tone = new T.Color();
  const at = i => pool[(head+i)%points];
  let count = 0, head = 0, lastSample = -Infinity, emitting = false;
  return {
    mesh,
    clear() {
      count = 0;
      mesh.visible = emitting = false;
    },
    update(anchor, active, colour, now, edge=colour) {
      if (count && (at(0).p.distanceToSquared(anchor)>400 || now < at(0).t)) this.clear();
      if (active) {
        if (!emitting) count = 0;
        if (!count || now-lastSample >= 1/60-1e-6) {
          head = (head+points-1)%points;
          count = Math.min(points,count+1);
          lastSample = now;
        }
        const point = at(0);
        point.p.copy(anchor);
        point.t = now;
        point.c.setHex(colour);
        point.edge.setHex(edge);
      }
      emitting = active;
      while (count && now-at(count-1).t >= life) count--;
      mesh.visible = count>1;
      if (!mesh.visible) return;
      geo.setDrawRange(0,(count-1)*24);
      for (let i=0; i<count; i++) {
        const h=at(i), age=(now-h.t)/life, fade=(1-age)**2,
          w=width * Math.min(1,.28+age*6) * (1-age);
        tangent.subVectors(at(Math.max(0,i-1)).p,at(Math.min(count-1,i+1)).p);
        side.crossVectors(tangent,UP).normalize().multiplyScalar(w);
        for (let k=0; k<5; k++) {
          const idx = i*5+k, off = k===0 ? -1 : k===4 ? 1 : (k-2)*.34;
          pos[idx*3] = h.p.x+side.x*off;
          pos[idx*3+1] = h.p.y;
          pos[idx*3+2] = h.p.z+side.z*off;
          tone.copy(h.c).lerp(h.edge,Math.min(1,age*1.7+Math.abs(off)*.68));
          if (k===2) tone.lerp(WHITE,.37*fade);
          tone.toArray(col,idx*4);
          col[idx*4+3] = k===2 ? .8*fade : k===1 || k===3 ? .41*fade : 0;
        }
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    },
  };
}

// Thin tapered shock fronts split left and right, leaving a clear window
// over the car and road. A single draw, even for the secondary arcs.
export function boostRing() {
  const geo = new T.BufferGeometry(), pos = [], col = [], idx = [];
  for (const side of [-1,1]) for (const outer of [0,1]) {
    for (let j=0;j<=32;j++) {
      const a = (j/32-.5)*(outer ? 1.52 : 2.36), w = Math.sin(Math.PI*j/32);
      const base = pos.length/3;
      for (const k of [-1,0,1]) {
        const radius = 1+outer*.14+k*w*(outer ? .021 : .082);
        pos.push(side*Math.cos(a)*radius,Math.sin(a)*radius*.62,0);
        col.push(1,1,1,k===0 ? w*(outer ? .74 : 1) : 0);
      }
      if (j) for (const i of [base-3,base-2]) idx.push(i,i+1,i+3,i+1,i+4,i+3);
    }
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("color", new T.Float32BufferAttribute(col,4));
  geo.setIndex(idx);
  const mesh = new T.Mesh(geo,new T.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, side:T.DoubleSide, forceSinglePass:true,
    blending:T.AdditiveBlending, toneMapped:false, fog:false,
  }));
  mesh.renderOrder=6;
  mesh.visible=false;
  let t=1, size=1;
  return {
    mesh,
    fire(colour,strength=1) {
      t=0;
      size=strength;
      mesh.material.color.setHex(colour);
    },
    update(at,facing,dt) {
      t=Math.min(1,t+dt/.37);
      mesh.visible=t<1;
      if (!mesh.visible) return;
      mesh.position.copy(at);
      mesh.quaternion.copy(facing);
      mesh.scale.setScalar(.8+2.4*(1-(1-t)**2)*size);
      mesh.material.opacity=.84*(1-t)**1.4;
    },
  };
}

// Overlapping metal petals extend from the moving exhaust itself. One draw
// per assembly, with paired closed/open vertex buffers. No per-frame geometry
// allocation and no separate skinning pass. Local +Y follows the exhaust.
export function exhaustIris(id,edition=1) {
  const [hot,cold]=exhaustColours(id), square=id.startsWith("phantom");
  const count=square?4:edition>=3?10:8, positions=[], extended=[], rgb=[];
  const dark=0x213145, silver=0xccd8e0, titanium=0x526476;
  function vertex(i,slot,u,v,deploy) {
    const a=(i+slot)*2*Math.PI/count;
    const flare=v*v;
    const size=(square?1.1:1)*(.207+.025*Math.sin(Math.PI*v)+u + flare*(deploy*.084-.05));
    const reach=.143+deploy*(.116+.02*edition);
    return [size*Math.cos(a),-.081+v*reach,size*Math.sin(a)*(square?.71:1)];
  }
  function strip(i,color,u,v,x,y,lo=-.466,hi=.466) {
    const col=new T.Color(color);
    for (const [slot,r,h] of [[lo,u,v],[lo,x,y],[hi,u,v],[hi,u,v],[lo,x,y],[hi,x,y]]) {
      positions.push(...vertex(i,slot,r,h,0));
      extended.push(...vertex(i,slot,r,h,1));
      rgb.push(col.r,col.g,col.b);
    }
  }
  for(let i=0;i<count;i++) {
    strip(i,titanium,0,0,0,.26);
    strip(i,dark,0,.26,.009,.78);
    strip(i,hot,.009,.78,.008,.87);
    strip(i,titanium,.008,.87,-.004,1);
    strip(i,silver,-.004,1,-.036,1);
    strip(i,cold,-.036,1,-.045,.81);
    strip(i,dark,-.045,.81,-.033,0);
    if(edition>1) strip(i,i%2?hot:silver,.012,.34,.018,.71,-.09,.09);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  geo.computeVertexNormals();
  const end=new T.BufferGeometry();
  const target=new T.Float32BufferAttribute(extended,3);
  end.setAttribute("position",target);
  end.computeVertexNormals();
  geo.morphAttributes.position=[target];
  geo.morphAttributes.normal=[end.attributes.normal];
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.32,side:T.DoubleSide}));
  mesh.name="Variable exhaust";
  return mesh;
}

// Two narrow sections of the shear layer wrap the jet. Their tails thin
// toward zero before reaching the tyre trails, leaving an unobstructed centre.
export function jetVortices() {
  const geo=new T.BufferGeometry(), xyz=[], rgba=[], faces=[];
  for(const side of [-1,1]) {
    for(let j=0;j<=46;j++) {
      const u=j/46, a=u*4.65, taper=Math.sin(Math.PI*u), r=.36+.117*taper-.206*u;
      const start=xyz.length/3;
      for(const k of [-1,0,1]) {
        const w=.063*taper*k;
        xyz.push(side*Math.cos(a)*(r+w),.026+.674*u,side*Math.sin(a)*(r+w));
        rgba.push(1,1,1,k===0?taper**.65*(.99-u*.37):0);
      }
      if(j>0)for(let i=start-3;i<start-1;i++)faces.push(i,i+1,i+3,i+1,i+4,i+3);
    }
  }
  geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(rgba,4));geo.setIndex(faces);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.82,
    side:T.DoubleSide,forceSinglePass:true,depthWrite:false,toneMapped:false,fog:false}));
  mesh.renderOrder=6;mesh.visible=false;
  return mesh;
}

// Red stores contact density and green stores the footprint of the exhaust.
// Both fit in one small, linear mask per layout and share a single road pass.
export function kartContact(wheels, exhaust) {
  const width = 96, height = 144;
  const image = new Uint8Array(width * height * 4);
  function patch(x, z, rx, rz, amount, channel) {
    const cx = (x + 2) * 24, cy = (2 - z) * 24;
    rx *= 24;
    rz *= 24;
    for (let y = Math.max(0, Math.floor(cy-rz)); y < Math.min(height, cy+rz); y++)
      for (let i = Math.max(0, Math.floor(cx-rx)); i < Math.min(width, cx+rx); i++) {
        const q = 1 - ((i+.5-cx)/rx)**2 - ((y+.5-cy)/rz)**2;
        if (q <= 0) continue;
        const offset = (y*width+i)*4+channel;
        image[offset] += (255 - image[offset]) * q*q * amount;
      }
  }
  patch(0, -.08, 1.77, 1.98, .85, 0);
  const centre = new T.Vector3();
  for (const { mesh } of wheels) {
    if (mesh.geometry) {
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      centre.copy(mesh.geometry.boundingSphere.center);
      mesh.localToWorld(centre);
    } else mesh.getWorldPosition(centre);
    patch(centre.x, centre.z, .57, .61, .85, 0);
    patch(centre.x, centre.z, .38, .24, .96, 0);
  }
  for (const { nozzle } of exhaust) {
    nozzle.getWorldPosition(centre);
    const z = Math.max(-2.48, centre.z - .67);
    patch(centre.x, z, .86, 1.52, .63, 1);
    patch(centre.x, z+.15, .32, 1.08, .61, 1);
  }
  const mask = new T.DataTexture(image, width, height);
  mask.minFilter = mask.magFilter = T.LinearFilter;
  mask.needsUpdate = true;
  mask.userData.cpuPixels = mask.image;
  const mat = new T.MeshBasicMaterial({ map: mask, transparent: true, depthWrite: false, opacity: .26 });
  const contact = mat.userData.contact = { weight: { value: 1 }, power: { value: 0 }, tint: { value: new T.Color() } };
  mat.customProgramCacheKey = () => "kart-contact";
  mat.onBeforeCompile = shader => {
    shader.uniforms.tyreWeight = contact.weight;
    shader.uniforms.jetPower = contact.power;
    shader.uniforms.jetTint = contact.tint;
    shader.fragmentShader = "uniform float tyreWeight;\nuniform float jetPower;\nuniform vec3 jetTint;\n" + shader.fragmentShader.replace(
      "#include <map_fragment>", `
      vec2 maskRG = texture2D(map, vMapUv).rg;
      float bounce = jetPower * maskRG.g;
      float density = maskRG.r * 2.1 * tyreWeight + bounce;
      diffuseColor = vec4(mix(vec3(.003,.008,.015), jetTint, bounce/max(.001,density)), opacity*density);
      `);
  };
  const plane = new T.Mesh(new T.PlaneGeometry(4, 6).translate(0, 1, 0), mat);
  plane.rotation.set(-Math.PI / 2, 0, 0, "YXZ");
  plane.position.y = .015;
  plane.renderOrder = -2;
  return plane;
}
