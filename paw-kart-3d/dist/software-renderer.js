import * as T from "./vendor/three.module.js";
// A depth-buffered CPU renderer for browsers without WebGL2. Uses the actual
// sculptures, smooth normals, skeletons and perspective; no sprite replacement.
const vp = new T.Matrix4(),
  wm = new T.Matrix4(),
  im = new T.Matrix4(),
  mvp = new T.Matrix4(),
  nm = new T.Matrix3(),
  sphere = new T.Sphere(),
  frustum = new T.Frustum(),
  caches = new WeakMap();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  light = new T.Vector3(0.4, 0.8, 0.6).normalize();
// Static scenery is batched into vertex colours. Effects can also tint
// individual instances. Apply both in linear light, before fog and display gamma.
const instanceTint = new T.Color();
const displayRamp = Float32Array.from({ length: 4097 }, (_, i) => 255 * Math.pow(i / 4096, 1 / 2.2));
const displayValue = (linear) => displayRamp[Math.round(clamp(linear, 0, 1) * 4096)];
export class SoftwareRenderer {
  constructor(canvas) {
    this.domElement = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    if (!this.ctx) throw Error("No canvas rendering");
    this.ratio = 0.55;
    this.shadowMap = { enabled: false };
    this.software = true;
    this.last = 0;
  }
  setPixelRatio(r) {
    this.ratio = Math.min(r, 1);
  }
  setSize(w, h) {
    this.deckCache = null;
    this.w = Math.round(w * this.ratio);
    this.h = Math.round(h * this.ratio);
    this.domElement.width = this.w;
    this.domElement.height = this.h;
    this.frame = this.ctx.createImageData(this.w, this.h);
    this.depth = new Float32Array(this.w * this.h);
    this.last = 0;
  }
  render(scene, camera, backdrop) {
    const now = performance.now();
    if (now - this.last < 40) return;
    this.last = now;
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);
    const { w, h, depth, frame } = this,
      pixels = frame.data,
      fog = scene.fog;
    // The pit camera is steady except during a preview, a resize or a change
    // of orientation. Reuse one colour + depth pair only on phone-sized
    // surfaces (at most 8 MiB), and drop it on the first race frame.
    if (!backdrop || w * h > 1024 * 1024) {
      backdrop = null;
      this.deckCache = null;
    } else if (!this.deckCache) {
      this.deckCache = {
        matrix: new T.Matrix4(),
        pixels: new Uint8ClampedArray(pixels.length),
        depth: new Float32Array(depth.length),
        layers: null,
      };
    }
    const cache = this.deckCache;
    const reuse = cache && cache.layers === backdrop && cache.matrix.equals(vp);
    if (reuse) {
      depth.set(cache.depth);
      pixels.set(cache.pixels);
    } else {
      const sky = scene.background.clone().convertLinearToSRGB();
      depth.fill(Infinity);
      for (let i = 0; i < w * h; i++) {
        const j = i * 4;
        pixels[j] = sky.r * 255;
        pixels[j + 1] = sky.g * 255;
        pixels[j + 2] = sky.b * 255;
        pixels[j + 3] = 255;
      }
    }
    const draw = (mesh, matrix, tint = null) => {
      const geo = mesh.geometry;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (
        !mat?.visible ||
        mat.side === T.BackSide ||
        (mat.transparent && (mat.opacity < 0.5 || mat.blending === T.AdditiveBlending))
      )
        return;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      sphere.copy(geo.boundingSphere).applyMatrix4(matrix);
      if (!frustum.intersectsSphere(sphere) || sphere.center.distanceTo(camera.position) - sphere.radius > 140) return;
      let cached = caches.get(geo);
      if (!cached) {
        cached = { vertices: new Float32Array(geo.attributes.position.count * 7) };
        caches.set(geo, cached);
      }
      let tex = null,
        tw = 0,
        th = 0;
      const uv = geo.attributes.uv?.array;
      if (mat.map?.image) {
        if (!mat.map.userData.cpuPixels) {
          const image = mat.map.image,
            c = document.createElement("canvas");
          c.width = image.width;
          c.height = image.height;
          const cx = c.getContext("2d");
          cx.drawImage(image, 0, 0);
          mat.map.userData.cpuPixels = cx.getImageData(0, 0, c.width, c.height);
        }
        const image = mat.map.userData.cpuPixels;
        tex = image.data;
        tw = image.width;
        th = image.height;
      }
      const vertices = cached.vertices,
        p = geo.attributes.position.array,
        n = geo.attributes.normal?.array,
        ix = geo.index?.array,
        count = p.length / 3;
      mvp.multiplyMatrices(vp, matrix);
      nm.getNormalMatrix(matrix);
      const e = mvp.elements,
        ne = nm.elements,
        skin = mesh.isSkinnedMesh;
      if (skin) mesh.skeleton.update();
      const si = geo.attributes.skinIndex?.array,
        sw = geo.attributes.skinWeight?.array,
        bm = skin ? mesh.skeleton.boneMatrices : null,
        colors = mat.vertexColors ? geo.attributes.color : null;
      const cr = (mat.color?.r ?? 0) * (tint?.r ?? 1),
        cg = (mat.color?.g ?? 0) * (tint?.g ?? 1),
        cb = (mat.color?.b ?? 0) * (tint?.b ?? 1);
      for (let i = 0; i < count; i++) {
        let x = p[i * 3],
          y = p[i * 3 + 1],
          z = p[i * 3 + 2],
          nx = n ? n[i * 3] : 0,
          ny = n ? n[i * 3 + 1] : 1,
          nz = n ? n[i * 3 + 2] : 0;
        if (skin) {
          const bind = mesh.bindMatrix.elements,
            bx = bind[0] * x + bind[4] * y + bind[8] * z + bind[12],
            by = bind[1] * x + bind[5] * y + bind[9] * z + bind[13],
            bz = bind[2] * x + bind[6] * y + bind[10] * z + bind[14],
            bnx = bind[0] * nx + bind[4] * ny + bind[8] * nz,
            bny = bind[1] * nx + bind[5] * ny + bind[9] * nz,
            bnz = bind[2] * nx + bind[6] * ny + bind[10] * nz;
          x = bx;
          y = by;
          z = bz;
          nx = bnx;
          ny = bny;
          nz = bnz;
          let xx = 0,
            yy = 0,
            zz = 0,
            nnx = 0,
            nny = 0,
            nnz = 0;
          for (let k = 0; k < 4; k++) {
            const weight = sw[i * 4 + k];
            if (!weight) continue;
            const b = si[i * 4 + k] * 16;
            xx += (bm[b] * x + bm[b + 4] * y + bm[b + 8] * z + bm[b + 12]) * weight;
            yy += (bm[b + 1] * x + bm[b + 5] * y + bm[b + 9] * z + bm[b + 13]) * weight;
            zz += (bm[b + 2] * x + bm[b + 6] * y + bm[b + 10] * z + bm[b + 14]) * weight;
            nnx += (bm[b] * nx + bm[b + 4] * ny + bm[b + 8] * nz) * weight;
            nny += (bm[b + 1] * nx + bm[b + 5] * ny + bm[b + 9] * nz) * weight;
            nnz += (bm[b + 2] * nx + bm[b + 6] * ny + bm[b + 10] * nz) * weight;
          }
          const bi = mesh.bindMatrixInverse.elements;
          x = bi[0] * xx + bi[4] * yy + bi[8] * zz + bi[12];
          y = bi[1] * xx + bi[5] * yy + bi[9] * zz + bi[13];
          z = bi[2] * xx + bi[6] * yy + bi[10] * zz + bi[14];
          nx = bi[0] * nnx + bi[4] * nny + bi[8] * nnz;
          ny = bi[1] * nnx + bi[5] * nny + bi[9] * nnz;
          nz = bi[2] * nnx + bi[6] * nny + bi[10] * nnz;
        }
        const q = i * 7,
          ww = e[3] * x + e[7] * y + e[11] * z + e[15];
        vertices[q] = ((e[0] * x + e[4] * y + e[8] * z + e[12]) / ww) * w * 0.5 + w * 0.5;
        vertices[q + 1] = (-(e[1] * x + e[5] * y + e[9] * z + e[13]) / ww) * h * 0.5 + h * 0.5;
        vertices[q + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) / ww;
        vertices[q + 3] = ww;
        const nnx = ne[0] * nx + ne[3] * ny + ne[6] * nz,
          nny = ne[1] * nx + ne[4] * ny + ne[7] * nz,
          nnz = ne[2] * nx + ne[5] * ny + ne[8] * nz,
          len = Math.hypot(nnx, nny, nnz) || 1,
          shade = mat.isMeshBasicMaterial
            ? 1
            : 0.62 + (0.08 * nny) / len + 0.38 * Math.max(0, (nnx * light.x + nny * light.y + nnz * light.z) / len),
          f = fog ? clamp((ww - fog.near) / (fog.far - fog.near), 0, 1) : 0;
        const lit = shade * (1 - f);
        vertices[q + 4] = displayValue(cr * (colors ? colors.getX(i) : 1) * lit + (fog?.color.r || 0) * f);
        vertices[q + 5] = displayValue(cg * (colors ? colors.getY(i) : 1) * lit + (fog?.color.g || 0) * f);
        vertices[q + 6] = displayValue(cb * (colors ? colors.getZ(i) : 1) * lit + (fog?.color.b || 0) * f);
      }

      const mirrored = matrix.determinant() < 0,
        total = ix ? ix.length : count;
      for (let t = 0; t < total; t += 3) {
        const a = (ix ? ix[t] : t) * 7,
          b = (ix ? ix[t + 1] : t + 1) * 7,
          c = (ix ? ix[t + 2] : t + 2) * 7;
        if (vertices[a + 3] <= 0.1 || vertices[b + 3] <= 0.1 || vertices[c + 3] <= 0.1) continue;
        const ax = vertices[a],
          ay = vertices[a + 1],
          bx = vertices[b],
          by = vertices[b + 1],
          cx = vertices[c],
          cy = vertices[c + 1],
          area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (Math.abs(area) < 0.00001 || (mat.side !== T.DoubleSide && (mirrored ? area < 0 : area > 0))) continue;
        const minX = clamp(Math.floor(Math.min(ax, bx, cx)), 0, w - 1),
          maxX = clamp(Math.ceil(Math.max(ax, bx, cx)), 0, w - 1),
          minY = clamp(Math.floor(Math.min(ay, by, cy)), 0, h - 1),
          maxY = clamp(Math.ceil(Math.max(ay, by, cy)), 0, h - 1),
          inv = 1 / area,
          ka = (by - cy) * inv,
          la = (cx - bx) * inv,
          kb = (cy - ay) * inv,
          lb = (ax - cx) * inv;
        for (let yy = minY; yy <= maxY; yy++) {
          let aa = ((by - cy) * (minX + 0.5 - cx) + (cx - bx) * (yy + 0.5 - cy)) * inv,
            bb = ((cy - ay) * (minX + 0.5 - cx) + (ax - cx) * (yy + 0.5 - cy)) * inv;
          for (let xx = minX; xx <= maxX; xx++, aa += ka, bb += kb) {
            const cc = 1 - aa - bb;
            if (aa < -0.001 || bb < -0.001 || cc < -0.001) continue;
            const d = aa * vertices[a + 2] + bb * vertices[b + 2] + cc * vertices[c + 2],
              ii = yy * w + xx;
            if (d >= depth[ii] || d < -1 || d > 1) continue;
            depth[ii] = d;
            const j = ii * 4;
            pixels[j] = aa * vertices[a + 4] + bb * vertices[b + 4] + cc * vertices[c + 4];
            pixels[j + 1] = aa * vertices[a + 5] + bb * vertices[b + 5] + cc * vertices[c + 5];
            pixels[j + 2] = aa * vertices[a + 6] + bb * vertices[b + 6] + cc * vertices[c + 6];
            if (tex && uv) {
              const ai = (a / 7) * 2,
                bi = (b / 7) * 2,
                ci = (c / 7) * 2,
                invW = aa / vertices[a + 3] + bb / vertices[b + 3] + cc / vertices[c + 3],
                u =
                  ((aa * uv[ai]) / vertices[a + 3] +
                    (bb * uv[bi]) / vertices[b + 3] +
                    (cc * uv[ci]) / vertices[c + 3]) /
                  invW,
                v =
                  ((aa * uv[ai + 1]) / vertices[a + 3] +
                    (bb * uv[bi + 1]) / vertices[b + 3] +
                    (cc * uv[ci + 1]) / vertices[c + 3]) /
                  invW,
                ti =
                  (clamp(Math.floor((mat.map.flipY ? 1 - v : v) * th), 0, th - 1) * tw +
                    clamp(Math.floor(u * tw), 0, tw - 1)) *
                  4;
              pixels[j] *= tex[ti] / 255;
              pixels[j + 1] *= tex[ti + 1] / 255;
              pixels[j + 2] *= tex[ti + 2] / 255;
            }
          }
        }
      }
    };
    let skipBackdrop = false;
    const walk = (o) => {
      if (!o.visible || (skipBackdrop && backdrop.includes(o))) return;
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, im);
          wm.multiplyMatrices(o.matrixWorld, im);
          if (o.instanceColor) o.getColorAt(i, instanceTint);
          draw(o, wm, o.instanceColor ? instanceTint : null);
        }
      } else if (o.isMesh) draw(o, o.matrixWorld);
      for (const child of o.children) walk(child);
    };
    if (cache) {
      if (!reuse) {
        for (const layer of backdrop) walk(layer);
        cache.matrix.copy(vp);
        cache.pixels.set(pixels);
        cache.depth.set(depth);
        cache.layers = backdrop;
      }
      skipBackdrop = true;
    }
    walk(scene);
    this.ctx.putImageData(frame, 0, 0);
    document.documentElement.dataset.renderMs = String(Math.round(performance.now() - now));
  }
}
