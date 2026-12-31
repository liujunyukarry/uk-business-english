// Detail for the small pit lane seen behind the garage. Everything here
// belongs to the lobby. The race scene does not need a second ground pass.
import { cloudStrip, skyVeil } from "./vista.js?v=a5aa460b";
import { blossom, boulder, clump, crown, fir, mound } from "./verdure.js?v=a5aa460b";
import { reefFish } from "./sealife.js?v=a5aa460b";
import * as T from "./vendor/three.module.js";

function surface(size) {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = size;
  const ctx = sheet.getContext("2d");
  ctx.translate(size / 2, size / 2);
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  return { ctx, map };
}

// Paint the service deck once. The metal joins, recessed grooves and
// alignment ticks are on one mipmapped face, so there are no coplanar decals.
export function serviceDeck(compact = false) {
  const { ctx, map } = surface(compact ? 512 : 1024);
  if (compact) ctx.scale(.5, .5);
  const tau = 2 * Math.PI;
  const ring = (r, width, color, a = 0, b = tau) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, a, b);
    ctx.stroke();
  };
  const gradient = ctx.createRadialGradient(0, -55, 20, 0, 0, 512);
  gradient.addColorStop(0, "#688581");
  gradient.addColorStop(0.5, "#526e67");
  gradient.addColorStop(0.91, "#3a5852");
  gradient.addColorStop(1, "#273f40");
  ctx.fillStyle = gradient;
  ctx.fillRect(-512, -512, 1024, 1024);
  ring(506, 14, "#a6bcb0");
  ring(495, 8, "#213d3b");
  ring(473, 38, "#6b8981");
  ring(456, 5, "#a0b4a1");
  ring(447, 7, "#203c3d");
  ring(442, 2, "#799b8f");
  ring(353, 3, "#2c4a47");
  ring(348, 2, "#69897e");
  ring(280, 5, "#97b2a2");
  ring(267, 2.5, "#385853");
  ctx.save();
  for (let i = 0; i < 60; i++) {
    const primary = i % 5 === 0;
    ctx.fillStyle = primary ? "#f78045" : "#c6d3c0";
    ctx.fillRect(primary ? -14 : -3, 461, primary ? 28 : 6, primary ? 28 : 15);
    if (primary) {
      ctx.fillStyle = "#244745";
      ctx.fillRect(-2, 355, 4, 85);
      ctx.fillStyle = "#6f9085";
      ctx.fillRect(2, 355, 2, 85);
      for (const x of [-33, 33]) {
        ctx.beginPath();
        ctx.arc(x, 417, 5, 0, tau);
        ctx.fillStyle = "#253c3b";
        ctx.fill();
        ctx.fillStyle = "#79998c";
        ctx.fillRect(x - 3, 416, 6, 2);
      }
    }
    ctx.rotate(tau / 60);
  }
  ctx.restore();
  for (let quarter = 0; quarter < 4; ++quarter) {
    const start = (quarter * tau) / 4 + 0.29;
    ring(280, 8, "#f0e6c2", start, start + 0.43);
    ring(280, 8, "#ee7841", start + 0.48, start + 0.56);
    ring(280, 8, "#ee7841", start + 0.6, start + 0.68);
  }
  // The orange centre and two pale flanks read from the normal phone view.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = "#bdcfb8";
    for (const z of [-1, 1]) {
      ctx.fillRect(163, z * 183 - 3, 56, 6);
      ctx.fillRect(213, z * 183 - (z > 0 ? 38 : 3), 6, 41);
    }
    ctx.restore();
  }
  for (let i = -1; i <= 1; ++i) {
    const cy = 307 + i * 13;
    ctx.beginPath();
    ctx.moveTo(-28, cy + 10);
    ctx.lineTo(0, cy);
    ctx.lineTo(28, cy + 10);
    ctx.strokeStyle = i === -1 ? "#ffc87a" : "#f08b55";
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  map.anisotropy = 4;
  const face = new T.Mesh(
    new T.CircleGeometry(1, 96),
    new T.MeshStandardMaterial({ map, roughness: 0.88, metalness: 0.025 })
  );
  face.name = "pit-turntable";
  face.rotation.x = -Math.PI / 2;
  face.scale.set(5.24, 4.22, 1);
  face.position.y = 0.004;
  face.receiveShadow = true;
  return face;
}

// One contact mask follows the preview as the player spins it. Derive the
// four patches from the actual wheels. Long and short wheelbases differ.
export function tyreContact() {
  const { ctx, map } = surface(192);
  const plane = new T.Mesh(
    new T.PlaneGeometry(4.8, 4.8),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
  );
  plane.name = "pit-contact";
  plane.rotation.order = "YXZ";
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.016;
  plane.renderOrder = -2;
  const footprint = (x, z, rx, rz, depth) => {
    ctx.save();
    ctx.translate(x * 40, z * 40);
    ctx.scale(rx * 40, rz * 40);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, "rgba(7,22,26," + depth + ")");
    g.addColorStop(0.52, "rgba(7,22,26," + depth * 0.66 + ")");
    g.addColorStop(1, "rgba(7,22,26,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  };
  const centre = new T.Vector3();
  let last = null;
  return {
    plane,
    follow(kart) {
      if (last !== kart) {
        last = kart;
        ctx.clearRect(-96, -96, 192, 192);
        footprint(0, 0, 1.52, 1.88, 0.55);
        for (const { mesh } of kart.userData.wheels) {
          mesh.updateWorldMatrix(true, false);
          if (mesh.geometry) {
            if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
            centre.copy(mesh.geometry.boundingSphere.center).applyMatrix4(mesh.matrixWorld);
          } else centre.setFromMatrixPosition(mesh.matrixWorld);
          kart.worldToLocal(centre);
          footprint(centre.x, centre.z, 0.44, 0.45, 0.7);
          footprint(centre.x, centre.z, 0.33, 0.16, 0.76);
        }
        map.needsUpdate = true;
      }
      plane.rotation.y = kart.rotation.y;
      plane.material.opacity = 1 - 0.52 * Math.min(1, kart.userData.vis.morph || 0);
    },
  };
}

// A theme switch replaces just the view beyond the pit wall. Build the
// selected skyline on demand, from the same primitives as the race scenery.
// Coordinates face the garage camera: positive x is right of the nameplate.
const SKY = {
  meadow: [0xffedb9, 0x8fdade, 0x55aed1],
  candy: [0xffd689, 0xf6a088, 0x846ea3],
  star: [0xdf828f, 0x534178, 0x161c49],
  snow: [0xffebd7, 0xaad5ef, 0x699bcc],
  desert: [0xffdfa1, 0x80d5da, 0x559fc9],
  harbour: [0xffe7af, 0x97d6dd, 0x5497ba],
  grove: [0xcee6b3, 0xb2dacf, 0x719fa4],
  citadel: [0xffc380, 0xe9876e, 0x834169],
  orbit: [0xfa8169, 0x633275, 0x12183e],
  mine: [0xffad43, 0xa74643, 0x361f43],
  reef: [0x105a78, 0x059da9, 0x5eddd5],
};

function skyGradient() {
  const geometry = new T.PlaneGeometry(230, 85, 1, 34);
  const position = geometry.attributes.position;
  const tint = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
  geometry.setAttribute("color", tint);
  const sky = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }));
  sky.position.set(0, 0, -86);
  sky.renderOrder = -5;
  const c = new T.Color();
  return {
    sky,
    set(key) {
      const [low, mid, high] = SKY[key].map((n) => new T.Color(n));
      for (let i = 0; i < position.count; i++) {
        // The camera is pitched down. Most of the visible sky is below
        // the true horizon. Only the upper quarter of the screen sees it.
        const h = T.MathUtils.clamp((position.getY(i) + 10) / 25, 0, 1);
        if (h < 0.46) c.copy(low).lerp(mid, h / 0.46);
        else c.copy(mid).lerp(high, (h - 0.46) / 0.54);
        tint.setXYZ(i, c.r, c.g, c.b);
      }
      tint.needsUpdate = true;
    },
  };
}

// The same painted clouds as over the circuits, on one strip of sky that is
// painted again when the world changes.
const CLOUDS = {
  meadow: [0xffffff, 0xb4d6ea], candy: [0xffeccf, 0xe291ac], snow: [0xffffff, 0xbdd5ec], desert: [0xfff4df, 0xe6b88c], harbour: [0xffffff, 0xb2cfe0],
  grove: [0xffffff, 0xb4d8c8], citadel: [0xffe0b4, 0xcb7389], mine: [0xffb877, 0x84404f], star: [0x7a6cb4, 0x3a2f6c],
};
function cloudBank() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048; canvas.height = 400;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const bank = new T.Mesh(new T.PlaneGeometry(118, 23), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  bank.position.set(6, 6.4, -84);
  bank.renderOrder = -4;
  return { bank, set(key, seeded) {
    bank.visible = !!CLOUDS[key] || key === "orbit" || key === "reef";
    if (key === "orbit" || key === "reef") {
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      skyVeil(ctx, canvas.width, 0, canvas.height, 2, key === "reef");
      map.needsUpdate = true;
      return;
    }
    if (!bank.visible) return;
    cloudStrip(canvas.getContext("2d"), canvas.width, canvas.height, ...CLOUDS[key], SKY[key][1], seeded(41));
    map.needsUpdate = true;
  } };
}

const rock = new T.DodecahedronGeometry(1, 0);
const twig = new T.CylinderGeometry(1, 1, 1, 7);
const leaf = new T.SphereGeometry(1, 7, 5);
const hoop = new T.TorusGeometry(1, 0.06, 6, 40);
const dot = new T.OctahedronGeometry(1);
const up = new T.Vector3(0, 1, 0);

export function paddockView({ box, ball, cyl, cone, mat, windmill, staticBatch, seeded, simple, apron, bamboo: cane }) {
  const { sky, set } = skyGradient(),
    group = new T.Group();
  group.name = "pit-horizon";
  group.rotation.y = 0.55;
  group.add(sky);
  const clouds = simple ? null : cloudBank();
  if (clouds) group.add(clouds.bank);
  let old,
    theme,
    animate,
    backdrop,
    time = 0;

  function build(key) {
    const out = new T.Group(),
      still = new T.Group();
    const rng = seeded(9127);
    const part = (parent, shape, color, p, s) => {
      const o = new T.Mesh(shape, mat(color));
      o.position.set(...p);
      o.scale.set(...s);
      parent.add(o);
      return o;
    };
    let cuts = 0;
    const facet = (color, p, s) => part(still, simple ? rock : boulder(cuts++), color, p, s);
    const bud = (parent, color, p, s) => part(parent, leaf, color, p, s);
    const rod = (parent, color, a, b, r) => {
      const v = new T.Vector3(...b).sub(new T.Vector3(...a));
      const o = part(parent, twig, color, a, [r, v.length(), r]);
      o.position.addScaledVector(v, 0.5);
      o.quaternion.setFromUnitVectors(up, v.normalize());
      return o;
    };
    const ellipse = (parent, color, p, s, tilt = 0) => {
      const m = part(parent, hoop, color, p, s);
      m.rotation.z = tilt;
      return m;
    };
    // All moving parts are batched in local space before positioning.
    const moving = (pieces, p) => {
      const object = staticBatch(pieces, false, true);
      object.position.set(...p);
      out.add(object);
      return object;
    };
    const hills = (far, near) => {
      for (let i = -5; i <= 5; i++) {
        const x = i * 10 + 2;
        if (!simple) {
          part(still, mound(i + 9), i % 2 ? far[0] : far[1], [x, -2.4, -37 - rng() * 7], [13.5, 5.2 + rng() * 3.4, 9]).rotation.y = i;
          part(still, mound(i + 8), i % 2 ? near[0] : near[1], [x - 1, -1.6, -28 - rng() * 4], [10.5, 2.9 + rng() * 2.2, 6]).rotation.y = i * 1.7;
          continue;
        }
        ball(still, i % 2 ? far[0] : far[1], [x, -4, -36 - rng() * 7], [10, 6 + rng() * 3, 9]);
        ball(still, i % 2 ? near[0] : near[1], [x - 1, -3.8, -28 - rng() * 4], [7.7, 4.8 + rng() * 2, 6]);
      }
    };
    const stars = () => {
      for (let i = 0; i < (simple ? 55 : 154); i++) {
        const x = (rng() - 0.5) * 90,
          y = rng() * 12,
          r = 0.025 + rng() * 0.057;
        part(
          still,
          i % 4 ? dot : leaf,
          i % 3 ? 0xfff9d4 : 0x8ebdfa,
          [x, y, -44 - rng() * 9],
          [r, r * (i % 4 ? 0.96 : 1.9), r]
        );
      }
    };
    const sea = () => {
      box(still, 0x348897, [0, -1.2, -44], [148, 3, 59]);
      for (let i = 0; i < 58; i++) {
        box(
          still,
          i % 2 ? 0xcfe2c6 : 0xffce8c,
          [(rng() - 0.5) * 74, 0.32, -22 - rng() * 43],
          [0.55 + rng() * 4, 0.035, 0.25 + rng() * 0.6]
        );
      }
      for (const [x, y, z] of [
        [-14, 1.3, -37],
        [-0.24, 1.03, -34],
        [18, 2.1, -46],
      ]) {
        const sail = new T.Group();
        rod(sail, 0x794d48, [0, 0, 0], [0, 2, 0], 0.032);
        cone(sail, 0xfff1d6, [0.34, 1, 0], [0.52, 1.75, 0.13]).rotation.z = 0.23;
        bud(sail, 0xc35343, [0, 0, 0], [1, 0.26, 0.36]);
        sail.position.set(x, 0.32, z);
        sail.scale.setScalar(y);
        still.add(sail);
      }
    };
    const pine = (x, z, h) => {
      if (!simple) {
        part(still, twig, 0x5e5550, [x, h * .1, z], [.12, h * .24, .12]);
        part(still, fir(cuts), 0x43867e, [x, h * .06, z], [h * .34, h, h * .34]).rotation.y = x;
        part(still, fir(cuts++), 0xf4fbfb, [x, h * .11, z], [h * .275, h * .985, h * .275]).rotation.y = x + .2;
        return;
      }
      cyl(still, 0x5e5550, [x, h * 0.27, z], [0.105, h * 0.6, 0.105]);
      for (let j = 0; j < 3; j++) {
        const r = h * (0.275 - j * 0.044),
          y = h * (0.47 + j * 0.2);
        cone(still, 0x498e8c, [x, y, z], [r, h * 0.41, r]);
        cone(still, 0xecf7f6, [x, y + 0.073 * h, z], [r * 0.96, h * 0.37, r * 0.98]);
      }
    };

    if (key === "meadow") {
      hills([0x7db8ad, 0x74b3ae], [0x96bc66, 0x82ae63]);
      for (let i = -10; i <= 10; i++) {
        const x = i * 3.6 + rng(),
          h = 1.5 + rng() * 1.7;
        if (x > -0.2 && x < 6.4) continue;
        cyl(still, 0x966950, [x, h * 0.41, -18], [0.13, h, 0.13]);
        if (!simple) {
          part(still, crown(i + 11), [0x6fb24c, 0x4f9f58, 0x8cc552][(i + 12) % 3], [x, h + .25, -18], [1.45, 1.4, 1.35]).rotation.y = i;
          part(still, clump(i + 11), [0x6fb24c, 0x4f9f58, 0x8cc552][(i + 12) % 3], [x + (i % 2 ? .95 : -.95), h - .3, -17.7], [.8, .7, .75]);
          continue;
        }
        for (const side of [-1, 0, 1]) {
          const c = side === 0 ? 0x83b650 : side > 0 ? 0x699d54 : 0x488765;
          bud(still, c, [x + 0.8 * side, h - 0.46 * Math.abs(side), -18 + Math.abs(side) * 0.3], [0.93, 1.27, 0.9]);
        }
      }
      for (let i = -18; i <= 18; i++) {
        const x = 1.25 * i;
        if (simple) {
          bud(still, i % 2 ? 0x5f9852 : 0x77ac58, [x, 0.43, -16.8], [1.12, 0.43 + 0.35 * rng(), 0.74]);
          continue;
        }
        part(still, clump(i + 19), i % 2 ? 0x5da650 : 0x7cbd54, [x, 0.36, -16.8], [1.08, 0.5 + 0.26 * rng(), 0.8]).rotation.y = i;
        // Open flowers that look out over the pit wall.
        for (let j = 0; j < 3; j++)
          part(still, blossom(1), [0xffc94d, 0xffffff, 0xff7d86, 0xb99bff][(i + j * 3 + 20) % 4], [x - 0.46 + j * 0.47, 0.62 + rng() * 0.36, -16.12 + .1 * rng()], [1.02, 0.9, 1.02]).rotation.set(1.05, rng() * 6, 0);
      }
      const tower = new T.Group(),
        rotor = windmill(tower);
      tower.position.set(3.32, -0.48, -21);
      tower.scale.setScalar(0.496);
      tower.rotation.y = -0.15;
      out.add(tower);
      animate = (t) => {
        rotor.rotation.z = 0.58 - t * 0.19;
      };
    }
    if (key === "orbit") {
      stars();
      ball(still, 0x6075b6, [0, -16, -56], [54, 12.5, 20]);
      ball(still, 0x343f7a, [0, -16.8, -55], [54, 12.5, 20]);
      // Tilt the ring planes through the planet. The planet itself
      // occludes the far arc, with no alpha sorting or screen-space glow.
      const planet = new T.Group();
      planet.position.set(5.02, 2.45, -42);
      planet.scale.setScalar(0.805);
      planet.rotation.set(0.3, 0.06, 0.34, "ZXY");
      ball(planet, 0xffa45d, [0, 0, 0], [2.96, 2.81, 2.96]);
      cyl(planet, 0xfd7646, [0, 0.34, 0], [2.964, 0.58, 2.964]);
      cyl(planet, 0xffce7a, [0, -0.52, 0], [2.93, 0.24, 2.93]);
      for (const [r, c] of [
        [4.0, 0xffba67],
        [4.49, 0xfce3ad],
        [5.03, 0xec8250],
      ]) {
        const ring = ellipse(planet, c, [0, 0, 0], [r, r, 1.3]);
        ring.rotation.x = Math.PI / 2;
      }
      still.add(planet);
      for (const [x, y, r] of [
        [-0.8, 6, 0.72],
        [-13, 2.8, 1.74],
        [19, 1.8, 1.2],
      ])
        ball(still, 0x9ba8e8, [x, y, -34], [r, r, r]);
      for (let i = -22; i <= 22; i++) {
        const x = i * 2.25,
          r = 0.3 + 0.76 * rng();
        if (x > 1.5 && x < 6.2) continue;
        facet(
          i % 2 ? 0x626eab : 0x445081,
          [x, 0.1 + rng() * 1.18, -30 - rng() * 5],
          [1.8 * r, 0.67 * r, r]
        ).rotation.y = rng();
      }
      const sat = new T.Group();
      box(sat, 0xe6c06d, [0, 0, 0], [0.6, 0.72, 0.58]);
      box(sat, 0xd3dcea, [0, 0.47, 0], [0.3, 0.23, 0.3]);
      for (const side of [-1, 1]) {
        box(sat, 0x9cacc8, [0.94 * side, 0, 0], [1.59, 0.07, 0.09]);
        for (let j = 0; j < 4; j++) box(sat, 0x446da9, [(0.62 + j * 0.33) * side, 0, 0], [0.3, 0.59, 0.14]);
      }
      const satellite = moving(sat, [1.04, 1.69, -24]);
      satellite.scale.setScalar(0.76);
      animate = (t) => {
        satellite.position.x = 2.17 + Math.sin(t * 0.22) * 0.68;
        satellite.position.y = 0.98 + 0.105 * Math.sin(t * 0.36);
        satellite.rotation.set(-0.37, t * 0.15, 0.27 + 0.06 * Math.sin(t * 0.2));
      };
    }
    if (key === "mine") {
      out.scale.setScalar(0.755);
      out.position.set(0.44, -0.59, -4.46);
      const steel = 0x433442,
        girder = 0x733d37;
      for (let i = -10; i <= 10; i++) {
        const x = i * 5.5;
        const h = 1.1 + Math.abs(i % 6) * 1.25 + rng();
        for (let j = 0; j < 3; j++) {
          facet([0xb95637, 0x7d3740, 0x593143][j], [x, -3, -42 + 8 * j], [4.74, 3 + h * (1 - j * 0.23), 4.3]);
        }
      }
      for (let i = -7; i <= 7; i++) {
        const x = i * 5.5;
        box(still, steel, [x, 1.2, -23], [0.24, 5.1, 0.26]);
        rod(still, girder, [x, 3.7, -23], [x + 5.5, -0.8, -23], 0.11);
        rod(still, girder, [x, -0.8, -23], [x + 5.5, 3.7, -23], 0.11);
        box(still, 0xc06237, [x, 3.9, -23], [5.52, 0.23, 0.54]);
        box(still, steel, [x, 4.08, -23], [5.52, 0.15, 0.6]);
        box(still, 0xffb650, [x + 0.46, 3.54, -22.8], [0.91, 0.16, 0.15]);
      }
      const x = 3.36;
      for (const sign of [-1, 1]) {
        const a = x + sign * 1.38,
          b = x + sign * 0.7;
        rod(still, steel, [a, 0, -19], [b, 5.92, -19], 0.19);
        rod(still, 0xd3723e, [a, 0.1, -18.85], [b, 5.75, -18.85], 0.084);
        box(still, 0xffb442, [a, 0.85, -19], [0.66, 0.91, 0.69]);
      }
      box(still, steel, [x, 4.49, -19], [3.08, 0.26, 0.78]);
      box(still, 0xe47a39, [x, 5.83, -19], [2.47, 0.22, 0.65]);
      for (const y of [1.23, 2.68]) {
        rod(still, girder, [x - 0.97, y, -19], [x + 0.95, y + 1.36, -19], 0.08);
        rod(still, girder, [x + 0.97, y, -19], [x - 0.95, y + 1.36, -19], 0.08);
      }
      const wheel = new T.Group();
      ellipse(wheel, steel, [0, 0, 0], [1.23, 1.23, 2.3]);
      ellipse(wheel, 0xffac45, [0, 0, 0.17], [1.13, 1.13, 1.17]);
      for (let i = 0; i < 4; i++) box(wheel, steel, [0, 0, 0], [2.46, 0.105, 0.21]).rotation.z = (i * Math.PI) / 4;
      cyl(wheel, 0xffc364, [0, 0, 0.11], [0.3, 0.35, 0.3]).rotation.x = Math.PI / 2;
      const pulley = moving(wheel, [x, 5.15, -18.34]);
      const load = new T.Group();
      for (const side of [-1, 1]) {
        rod(still, steel, [x + side * 1.235, 0.1, -18.34], [x + side * 1.235, 5.17, -18.34], 0.037);
        box(load, steel, [side * 0.62, 0, 0], [0.095, 0.78, 0.84]);
      }
      box(load, 0xff9a2a, [0, 0, 0], [1.34, 0.61, 0.78]);
      box(load, 0x482e38, [0, 0.36, 0], [1.49, 0.13, 0.84]);
      for (const offset of [-0.32, 0, 0.32])
        box(load, 0x583537, [offset, 0, 0.41], [0.118, 0.46, 0.04]).rotation.z = -0.5;
      const skip = moving(load, [x - 1.23, 2.18, -18.32]);
      animate = (t) => {
        const shift = 1.1 * Math.sin(0.54 * t);
        skip.position.y = 2.18 + shift;
        pulley.rotation.z = -shift / 1.23;
      };
    }
    if (key === "reef") {
      hills([0x2a8990, 0x2799a2], [0x24797a, 0x348b83]);
      for (let i = -11; i <= 11; i++) {
        const x = i * 3.05 + rng();
        const height = 0.69 + rng() * (x > 1 && x < 5 ? 0.34 : 1.14);
        const c = i % 2 ? 0xff806b : 0xf0ae49;
        facet(0x306567, [x, -0.24, -19], [1.95, 1.1, 1.51]);
        for (const sign of [-1, 1]) {
          const dx = 0.46 * sign;
          rod(still, c, [x, 0.33, -18], [x + dx, height, -18], 0.115);
          rod(still, c, [x + dx, height, -18], [x + dx * 1.9, height + 0.24, -18], 0.107);
          rod(still, c, [x + dx * 1.9, height + 0.24, -18], [x + dx * 1.9, height + 0.75, -18], 0.095);
          rod(still, c, [x + dx, height, -18], [x + dx * 0.97, height + 0.87, -18], 0.102);
          bud(still, c, [x + dx, height + 0.87, -18], [0.104, 0.106, 0.111]);
        }
      }
      const sub = new T.Group(),
        blue = 0x1b465d;
      ball(sub, 0xffb633, [0, 0, 0], [1.94, 1.05, 1.15]);
      box(sub, 0xf3982e, [0.16, 1, 0], [0.85, 0.72, 0.85]);
      box(sub, blue, [0.16, 1.36, 0], [0.97, 0.15, 0.87]);
      cyl(sub, 0xddd7b8, [0.16, 1.64, 0], [0.11, 0.58, 0.11]);
      rod(sub, blue, [0.29, 1.94, 0], [-0.4, 1.94, 0], 0.14);
      box(sub, 0xf68634, [1.64, 0.45, 0], [0.52, 1.08, 0.17]).rotation.z = -0.4;
      box(sub, blue, [1.88, 0, 0], [0.57, 0.3, 0.3]);
      const prop = new T.Group();
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * Math.PI) / 3;
        bud(prop, 0xd8e5ba, [0, Math.cos(a) * 0.37, Math.sin(a) * 0.37], [0.12, 0.44, 0.19]).rotation.x = a;
      }
      const screw = staticBatch(prop, false, true);
      screw.position.x = 2.23;
      for (const x of [-0.92, 0.06, 0.95]) {
        const z = x === 0.06 ? 1.15 : 0.99;
        cyl(sub, blue, [x, 0.04, z], [0.4, 0.13, 0.4]).rotation.x = Math.PI / 2;
        cyl(sub, 0x67d3ce, [x, 0.04, z + 0.09], [0.268, 0.1, 0.268]).rotation.x = Math.PI / 2;
        bud(sub, 0xf2ffee, [x - 0.077, 0.141, z + 0.15], [0.09, 0.054, 0.03]);
      }
      const diving = moving(sub, [2.82, 2.87, -22]);
      diving.scale.setScalar(0.84);
      diving.add(screw);
      const school = new T.Group();
      for (let i = 0; i < 6; i++) {
        const x = i * 0.63,
          y = Math.sin(i * 2) * 0.21,
          z = -i * 0.38;
        if (!simple) {
          part(school, reefFish(i % 3), 0xffffff, [x, y, z], [.42, .42, .42]).rotation.y = Math.PI / 2;
          continue;
        }
        bud(school, 0x80ebda, [x, y, z], [0.34, 0.135, 0.094]);
        cone(school, 0xffc562, [x - 0.35, y, z], [0.137, 0.27, 0.055]).rotation.z = -Math.PI / 2;
      }
      const fish = moving(school, [-2.0, 1.78, -25]);
      for (let i = 0; i < 22; i++) {
        const size = 0.034 + rng() * 0.091;
        bud(still, 0x8bdbd9, [(i % 2 ? -1 : 5.78) + rng() * 0.76, rng() * 6, -22 - rng() * 4], [size, size, size]);
      }
      animate = (t) => {
        screw.rotation.x = t * 3.4;
        diving.position.y = 2.81 + 0.17 * Math.sin(0.84 * t);
        diving.rotation.set(-0.05, -0.27, -0.04 + 0.067 * Math.cos(0.65 * t));
        fish.position.x = -2 + 1.26 * Math.sin(t * 0.27);
        fish.position.y = 1.53 + 0.17 * Math.cos(t * 1.32);
      };
    }
    if (key === "candy") {
      sea();
      // A sundae balloon casts past the confectionery promenade.
      const airship = new T.Group();
      ball(airship, 0xe87471, [0, 0, 0], [1.74, 1.86, 1.64]);
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5;
        bud(airship, k % 2 ? 0xffdda1 : 0xef796d, [Math.cos(a) * 1.14, 0.12, Math.sin(a) * 1.13], [0.74, 1.87, 0.72]);
      }
      cyl(airship, 0xa54b48, [0, -1.5, 0], [0.91, 0.26, 0.91]);
      cyl(airship, 0xffad52, [0, -1.74, 0], [0.72, 0.26, 0.72]);
      for (const side of [-1, 1]) rod(airship, 0x734051, [side * 0.69, -1.75, 0], [side * 0.5, -2.74, 0], 0.056);
      box(airship, 0xa54b48, [0, -2.92, 0], [1.19, 0.65, 0.9]);
      box(airship, 0xffbe55, [0, -2.69, 0], [1.31, 0.2, 1.02]);
      const balloon = moving(airship, [3.77, 3.25, -29]);
      balloon.scale.setScalar(0.775);
      animate = (t) => {
        balloon.position.y = 2.64 + 0.15 * Math.sin(0.58 * t);
        balloon.rotation.y = t * 0.13;
        balloon.rotation.z = 0.062 * Math.cos(0.55 * t);
      };
      ball(still, 0xffe192, [-2, -1, -67], [7, 7, 7]);
      for (let i = -10; i <= 10; i++) {
        const x = i * 3.15 + 0.72 + rng() * 0.62,
          h = 1.29 + rng() * 1.41;
        if (x > -2 && x < 6) continue;
        if (i % 3 === 0) {
          const k = i % 2 ? -1 : 1;
          rod(still, 0xffead4, [x, 0.1, -18], [x, h, -18], 0.113);
          for (let j = 0; j < 5; j++) {
            const a = (j * Math.PI) / 5,
              b = a + Math.PI / 5;
            rod(
              still,
              j % 2 ? 0xeb6666 : 0xffebc8,
              [x + k * 0.32 * (1 - Math.cos(a)), h + 0.32 * Math.sin(a), -18],
              [x + k * 0.32 * (1 - Math.cos(b)), h + 0.32 * Math.sin(b), -18],
              0.114
            );
          }
          for (let j = 0.3; j < h; j += 0.47) rod(still, 0xe95467, [x, j, -18], [x, j + 0.22, -18], 0.119);
          continue;
        }
        cyl(still, 0xffefd6, [x, h * 0.47, -18], [0.081, h, 0.081]);
        const candy = [0xf4939d, 0x74c7c1, 0xffb858][(i + 12) % 3];
        cyl(still, candy, [x, h, -18], [0.74, 0.34, 0.74]).rotation.x = Math.PI / 2;
        ellipse(still, 0xfff1d2, [x, h, -17.82], [0.56, 0.56, 1.58]);
        ellipse(still, 0xffeac4, [x, h, -17.82], [0.27, 0.27, 1.09]);
      }
    }
    if (key === "star") {
      stars();
      for (let i = -16; i <= 16; i++) {
        const h = 1.6 + rng() * 4.9,
          x = i * 3.46;
        box(still, i % 2 ? 0x3c3a70 : 0x253567, [x, h * 0.46 - 1, -39], [3.5, h + 2, 3]);
        box(still, 0x807ba3, [x, h * 0.96, -39], [3.52, 0.11, 3.04]);
        for (let y = 0; y < h - 1; y += 0.84) {
          const offset = rng() - 0.5;
          for (const dx of [-0.68, 0, 0.68]) {
            if (rng() < 0.27) continue;
            box(still, rng() > 0.45 ? 0xf1b65c : 0x728fcd, [x + offset + dx, y + 0.22, -37.43], [0.36, 0.25, 0.1]);
          }
        }
      }
      box(still, 0x39375a, [0, 0, -37], [117, 0.82, 45]);
      box(still, 0x373767, [0, 0.53, -18.4], [88, 0.4, 0.88]);
      for (let i = -22; i <= 22; i++) {
        box(still, i % 2 ? 0xec7d6b : 0xffd67a, [i * 1.94, 0.56, -17.87], [1.81, 0.102, 0.19]);
      }
      const spin = new T.Group();
      box(still, 0x615286, [3.47, 0.42, -24], [4.03, 0.29, 1.7]);
      box(still, 0xffb966, [3.47, 0.55, -23.11], [3.61, 0.09, 0.12]);
      for (const side of [-1, 1]) rod(still, 0x343259, [3.47 + side * 1.44, 0, -24], [3.47, 2.54, -24], 0.14);
      ellipse(spin, 0xf7be63, [0, 0, 0], [1.85, 1.85, 0.94]);
      ellipse(spin, 0xb7709c, [0, 0, 0], [1.47, 1.47, 0.85]);
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6,
          x = Math.sin(a),
          y = Math.cos(a);
        rod(spin, 0xef9d82, [0, 0, 0], [1.92 * x, 1.92 * y, 0], 0.035);
        bud(spin, [0x9adeff, 0xffd993, 0xff8096][k % 3], [1.92 * x, 1.92 * y, 0.02], [0.23, 0.23, 0.23]);
      }
      cyl(spin, 0xffd499, [0, 0, 0.04], [0.29, 0.23, 0.29]).rotation.x = Math.PI / 2;
      const ferris = moving(spin, [3.47, 2.44, -23.75]);
      ferris.scale.setScalar(0.93);
      animate = (t) => {
        ferris.rotation.z = t * 0.105;
      };
    }
    if (key === "snow") {
      hills([0x8eb4d5, 0xbacde2], [0xe1f3f3, 0xc2e4e7]);
      for (let i = -6; i <= 6; i++) {
        const h = 5 + rng() * 6;
        cone(still, 0x7399ba, [i * 9, -1, -48], [8, h * 1.95, 7]);
        cone(still, 0xfffaff, [i * 9, h * 0.73 - 1, -48], [2.22, h * 0.56, 2.14]);
      }
      for (let i = -10; i < 11; i++) {
        const x = i * 3.15 + rng() * 0.61;
        if (x > 1.1 && x < 5.46) continue;
        pine(x, -20 - rng() * 8, 2.6 + rng() * 1.36);
      }
      box(still, 0xb65d3f, [3.3, 1.19, -23], [3.06, 2.8, 2.16]);
      box(still, 0xb65d3f, [3.3, 2.39, -23], [1.99, 1.99, 2.15]).rotation.z = Math.PI / 4;
      box(still, 0xe99a5d, [3.3, 2.45, -21.87], [3.12, 0.16, 0.19]);
      box(still, 0xc0d7e4, [0, -0.04, -34], [117, 0.66, 39]);
      for (const s of [-1, 1]) {
        for (const [dy, c] of [
          [0, 0x774634],
          [0.33, 0xe1f8ff],
        ])
          box(still, c, [3.3 + s * 0.99, 3.03 + dy, -23], [dy ? 2.63 : 2.56, 0.31, dy ? 2.86 : 2.79]).rotation.z =
            -s * 0.54;
        box(still, 0x613d39, [3.3 + s * 0.74, 1.5, -21.88], [0.86, 1.04, 0.14]);
        box(still, 0xffcf75, [3.3 + s * 0.74, 1.5, -21.79], [0.68, 0.86, 0.05]);
        box(still, 0x885248, [3.3 + s * 0.74, 1.5, -21.74], [0.08, 0.86, 0.04]);
      }
      box(still, 0x975245, [4.48, 3.28, -23], [0.4, 1.18, 0.41]);
      box(still, 0xfff8e5, [4.48, 3.94, -23], [0.57, 0.18, 0.55]);
      for (let i = -9; i <= 9; i++) bud(still, 0xf2fffe, [i * 2.25, 0.09, -16.98], [1.84, 0.95 * rng() + 0.55, 1.07]);
    }
    if (key === "desert") {
      hills([0xe28b55, 0xe89a5f], [0xffb76d, 0xffc780]);
      box(still, 0xfcb472, [0, -0.1, -42], [136, 0.66, 55]);
      // A natural bridge with a clear opening, capped in lighter sandstone.
      for (const [x, z, height] of [
        [-44, -43, 6],
        [-21, -33, 8],
        [-15, -37, 5],
        [-7, -42, 3.5],
        [15, -46, 5.2],
        [24, -36, 6],
        [32, -47, 11],
        [49, -42, 4],
      ]) {
        for (let i = 0; i < 4; i++) {
          const r = (3.56 - i * 0.69) * (0.9 + (x % 5) * 0.058);
          facet(
            [0xb96345, 0xe68952, 0xcc6846, 0xffb46c][i],
            [x + 0.33 * Math.sin(i), height * i * 0.24, z],
            [r, height * 0.35, r * 0.88]
          );
        }
      }
      {
        const x = 3.83, slab = (color, p, s) => part(still, rock, color, p, s);
        for (const sign of [-1, 1]) {
          for (let layer = 0; layer < 4; layer++) {
            const w = 1.47 - layer * 0.129;
            slab(
              [0xb65540, 0xd7683d, 0xe5874c, 0xb55540][layer],
              [x + sign * (2.12 + 0.09 * Math.sin(layer)), layer * 1.14, -33],
              [w * 0.87, 1.32, w]
            );
          }
        }
        slab(0xd96c3c, [x, 3.45, -33], [3.35, 1.08, 2.26]);
        slab(0xffb468, [x, 4.01, -32.83], [2.88, 0.57, 2.45]);
      }
      for (let i = -11; i <= 11; i++) {
        const x = i * 3.48 + 0.35 + 0.95 * rng();
        if (Math.abs(i) % 3 === 2) {
          for (let k = 0; k < 3; k++)
            facet(
              k === 1 ? 0xe3804a : 0xb95939,
              [x + 0.47 * k, 0.29, -17 - 0.46 * k],
              [0.57, 0.34 + rng() * 0.52, 0.58]
            );
          continue;
        }
        if (x > 1.6 && x < 4.9) continue;
        const h = 1.45 + rng() * 1.42;
        const jade = i % 2 ? 0x397974 : 0x66a16d;
        rod(still, jade, [x, 0, -18], [x, h, -18], 0.21);
        bud(still, jade, [x, h, -18], [0.21, 0.24, 0.21]);
        for (const side of [-1, 1]) {
          const end = h * 0.73 + 0.25 * side;
          rod(still, jade, [x, end - 0.8, -18], [x + 0.54 * side, end - 0.56, -18], 0.13);
          rod(still, jade, [x + 0.54 * side, end - 0.63, -18], [x + 0.54 * side, end, -18], 0.13);
          bud(still, jade, [x + 0.54 * side, end, -18], [0.14, 0.14, 0.14]);
        }
        bud(still, 0xff6950, [x, h + 0.21, -18], [0.12, 0.11, 0.13]);
      }
    }
    if (key === "harbour") {
      sea();
      const x = 3.16;
      out.position.set(0.28, 0, -1.51);
      out.scale.setScalar(0.9);
      for (let i = 0; i < 6; i++) {
        const r = 0.9 - 0.053 * i;
        cyl(still, i % 2 ? 0xee5639 : 0xfff3cd, [x, i * 0.63 + 0.15, -24], [r, 0.65, r]);
      }
      cyl(still, 0x294455, [x, 3.72, -24], [0.92, 0.18, 0.92]);
      cyl(still, 0xffd57a, [x, 4.01, -24], [0.45, 0.52, 0.45]);
      cone(still, 0xd44137, [x, 4.55, -24], [0.76, 0.65, 0.76]);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        cyl(still, 0x345466, [x + 0.46 * Math.cos(a), 4.02, -24 + 0.46 * Math.sin(a)], [0.046, 0.56, 0.046]);
      }
      for (let i = -5; i <= 5; i++) {
        const r = rng() + 0.65;
        facet(0x607b7c, [x + i, 0.15, -23 + rng()], [1, r * 0.76, 1.2]);
      }
      for (const x of [-29, -12, 15, 31]) {
        box(still, 0x455664, [x, 0.68, -29], [2.4, 0.93, 2.58]);
        box(still, 0xffbe76, [x, 1.16, -29], [2.55, 0.16, 2.73]);
        box(still, 0xe39557, [x + 0.54, 4.36, -29], [1.4, 1.43, 1.04]);
        box(still, 0x1c5066, [x + 0.56, 4.38, -28.46], [1.13, 0.74, 0.13]);
        box(still, 0xcd6947, [x, 2.6, -29], [0.41, 6.55, 0.52]);
        box(still, 0xe48647, [x + 1.22, 5.38, -29], [7, 0.4, 0.59]);
        rod(still, 0xecaf6f, [x - 2, 5.5, -29], [x, 6.6, -29], 0.094);
        rod(still, 0xecaf6f, [x, 6.6, -29], [x + 4.47, 5.45, -29], 0.094);
        box(still, 0x446573, [x + 3.96, 3.25, -29], [0.05, 4, 0.05]);
        box(still, 0x4d7fa0, [x + 3.96, 1.32, -29], [2.4, 1.06, 1]);
        for (let i = -2; i <= 2; i++) box(still, 0x386480, [x + 3.96 + i * 0.44, 1.32, -28.48], [0.12, 0.91, 0.06]);
      }
    }
    if (key === "grove" || key === "citadel") {
      const bamboo = key === "grove";
      hills(bamboo ? [0x78a299, 0x91b9a6] : [0x985666, 0xb06768], bamboo ? [0x558b68, 0x639372] : [0xb87355, 0x804858]);
      if (bamboo) {
        box(still, 0x5d9b98, [0, -0.27, -33], [100, 0.9, 37]);
        for (const side of [-1, 1]) {
          box(still, 0x6b6355, [3.32 + side * 2.63, 0.65, -22], [0.39, 2.4, 1.73]);
          box(still, 0xd59461, [3.32 + side * 2.63, 0.91, -22], [0.62, 0.27, 1.9]);
          for (let j = 0; j < 3; j++)
            facet(0x638771, [3.32 + side * (3.87 + 0.65 * j), 0.1, -21.7], [0.97, 1.02, 0.95]).rotation.y = j;
        }
        for (let i = -25; i <= 25; i++) {
          const x = i * 1.33 + rng() * 0.85;
          if (x > 0.45 && x < 5.9) continue;
          const h = 4 + rng() * 4;
          if (!simple) { cane(still, [x, -.2, -20 - rng()], h + 1.4, .13, (rng() - .5) * .14, rng); continue; }
          const c = i % 2 ? 0x4d9168 : 0x597e47;
          rod(still, c, [x, 0, -20], [x, h, -20], 0.14);
          for (let j = 1; j < h; j += 1.55) {
            part(still, twig, 0x90ae58, [x, j, -20], [0.165, 0.11, 0.165]);
            const s = i % 2 ? 1 : -1;
            bud(still, c, [x + 0.4 * s, j + 0.38, -20], [0.66, 0.13, 0.15]).rotation.z = s * 0.65;
          }
        }
        // Segmented bridge deck, raised handrail and two gate lanterns.
        for (let i = -6; i <= 6; i++) {
          const x = 3.32 + i * 0.64,
            y = 1.56 - i * i * 0.035;
          box(still, 0xa64b33, [x, y, -22], [0.68, 0.49, 2]).rotation.z = -0.107 * i;
          box(still, 0xe96334, [x, y + 0.85, -21], [0.12, 1.22, 0.12]);
          box(still, 0xee8432, [x, y + 1.4, -21], [0.68, 0.14, 0.16]).rotation.z = -0.107 * i;
          if (Math.abs(i) === 3) {
            box(still, 0x573c35, [x, y + 2, -21], [0.14, 1.5, 0.12]);
            bud(still, 0xffb54d, [x, y + 2.7, -21], [0.27, 0.39, 0.3]);
            box(still, 0x35564a, [x, y + 3.1, -21], [0.64, 0.12, 0.65]);
          }
        }
      } else {
        box(still, 0x905a4f, [0, 0.075, -36], [118, 0.77, 43]);
        // One central tower, an old crenellated wall and a village behind it.
        box(still, 0x8c5149, [0, 0.97, -24], [113, 1.91, 1.05]);
        box(still, 0xbd805c, [0, 1.83, -24], [113, 0.17, 1.24]);
        for (let i = -31; i <= 31; i++) box(still, 0x875453, [i * 1.54, 2.03, -24], [0.92, 0.51, 1.04]);
        for (let i = -9; i <= 9; i++) {
          const x = i * 5.75 - 2.7,
            z = -28 - rng() * 6;
          const w = 1.93 + rng() * 0.84,
            h = rng() * 1.65 + 2.23;
          box(still, i % 2 ? 0xad6252 : 0xbf8865, [x, h * 0.5, z], [w * 1.87, h, w]);
          for (let k = -1; k <= 1; k++)
            box(still, k ? 0xffad59 : 0x793c36, [x + k * w * 0.62, h - 0.47, z + w * 0.52], [0.49, 0.75, 0.15]);
          const roof = cone(still, 0x414a5a, [x, h + 0.33, z], [1.34 * w, 1.16, w]);
          roof.rotation.y = 0.15;
          box(still, 0x283c49, [x, h - 0.1, z + w * 0.64], [2.2 * w, 0.26, 0.27]);
        }
        for (const x of [-23, -12, -5.5, 11, 18, 26, 33]) {
          const h = 2.15 + rng() * 1.22;
          cyl(still, 0x613a32, [x, h * 0.5, -18], [0.16, h, 0.16]);
          if (!simple) {
            part(still, crown(cuts), [0xe8663c, 0xf6a24a, 0xc94c3c][cuts++ % 3], [x, h + .2, -18], [1.75, 1.45, 1.4]).rotation.y = x;
            continue;
          }
          for (const s of [-1, 0, 1]) {
            const y = h - Math.abs(s) * 0.6;
            rod(still, 0x613a32, [x, h * 0.55, -18], [x + 0.87 * s, y, -18], 0.12);
            bud(still, s === 1 ? 0xe57341 : s === 0 ? 0xfb9c4b : 0xb64941, [x + 0.95 * s, y, -18], [1.01, 1.13, 0.88]);
          }
        }
        {
          const x = 3.28;
          box(still, 0x644950, [x, 0.57, -23], [5.27, 0.95, 4.4]);
          box(still, 0xb28968, [x, 0.92, -23], [5.39, 0.24, 4.46]);
          const timber = 0x8e3b33;
          for (let tier = 0; tier < 3; tier++) {
            const w = 1.77 - tier * 0.33,
              y = 1.0 + tier * 1.19;
            box(still, timber, [x, y, -23], [w * 1.56, 1.31, w * 1.43]);
            for (const k of [-1, 0, 1])
              box(still, 0xffcb73, [x + k * w * 0.45, y - 0.1, -22.97 + w * 0.72], [0.21, 0.44, 0.06]);
            const roof = cone(still, 0x294f59, [x, y + 0.78, -23], [w * 1.26, 0.86, w]);
            roof.rotation.y = 0.31;
            box(still, 0x24505c, [x, y + 0.46, -23 + w * 0.78], [w * 2, 0.23, 0.35]);
            for (const sign of [-1, 1])
              box(still, 0x31555e, [x + sign * w, y + 0.58, -23 + w * 0.77], [0.65, 0.19, 0.34]).rotation.z =
                sign * 0.4;
          }
          for (const side of [-1, 1]) {
            rod(still, timber, [x + side * 2.12, 0, -19], [x + side * 2.12, 2.4, -19], 0.08);
            bud(still, 0xe9422c, [x + side * 2.12, 2.37, -19], [0.31, 0.44, 0.34]);
            cyl(still, 0xffb849, [x + side * 2.12, 2.0, -19], [0.22, 0.16, 0.22]);
            cyl(still, 0x5c2c29, [x + side * 2.12, 2.78, -19], [0.22, 0.16, 0.22]);
          }
        }
      }
    }
    const scenery = staticBatch(still, false, true);
    out.add(scenery);
    // The software renderer can keep the motionless pixels and depth while
    // the kart rotates. A new array marks each change of sky and scenery.
    if (simple) backdrop = [apron, sky, scenery];
    // These props sit beyond the garage shadow camera. The only geometry
    // that moves is the single local batch for each mechanical assembly.
    out.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = false;
    });
    return out;
  }
  return {
    group,
    get backdrop() {
      return backdrop;
    },
    select(key) {
      if (theme === key) return;
      animate = null;
      if (old) {
        group.remove(old);
        // staticBatch owns its merged buffers. Its shared materials stay alive.
        old.traverse((o) => {
          if (o.isMesh) o.geometry.dispose();
        });
      }
      theme = key;
      set(key);
      clouds?.set(key, seeded);
      old = build(key);
      old.name = key;
      group.add(old);
      time = 0;
      animate?.(time);
    },
    step(dt) {
      time += dt;
      animate?.(time);
    },
  };
}
