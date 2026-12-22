// What drifts through the air of each world: snow and sand, petals, leaves,
// sugar sparkles, fireflies, embers, bubbles. One draw of a few hundred
// points, placed by the shader in a box that travels with the camera.
import * as T from "./vendor/three.module.js";
import { seeded } from "./race.js?v=cece38c6";

const ROUND = 0, LEAF = 1, SPARK = 2, BUBBLE = 3;
// n, box [across, high], size in metres, wind, two colours, opacity, sway
const KINDS = {
  snow: { n: 900, box: [70, 34], size: .17, wind: [1.1, -2.4, .6], colours: [0xffffff, 0xffffff], opacity: .92, sway: .7, shape: ROUND },
  sand: { n: 560, box: [70, 34], size: .1, wind: [7.5, -.3, 2.2], colours: [0xf8e2b8, 0xf8e2b8], opacity: .38, sway: .7, shape: ROUND },
  petals: { n: 150, box: [48, 17], size: .3, wind: [1.7, -.62, .9], colours: [0xffb3cf, 0xfff4f7], opacity: .96, sway: 1.1, shape: LEAF, slim: .62 },
  sugar: { n: 150, box: [48, 17], size: .3, wind: [.5, .32, .3], colours: [0xfff2c4, 0xffd0ea], opacity: .8, sway: .8, shape: SPARK },
  fireflies: { n: 170, box: [52, 19], size: .32, wind: [.3, .12, .2], colours: [0x9ff4ff, 0xffb6f2], opacity: .85, sway: 1.8, shape: SPARK },
  bamboo: { n: 130, box: [48, 17], size: .36, wind: [1.5, -.85, .7], colours: [0xb9d85a, 0x7fbf52], opacity: .96, sway: 1.2, shape: LEAF, slim: .3 },
  maple: { n: 130, box: [48, 17], size: .34, wind: [1.6, -.8, .8], colours: [0xf2803c, 0xf6bb45], opacity: .96, sway: 1.3, shape: LEAF, slim: .72 },
  stardust: { n: 190, box: [64, 26], size: .17, wind: [.2, .05, -.3], colours: [0xd9f4ff, 0xc9b8ff], opacity: .75, sway: .4, shape: SPARK },
  embers: { n: 150, box: [48, 17], size: .15, wind: [.6, 1.5, .4], colours: [0xffb04a, 0xff7a3a], opacity: .85, sway: 1, shape: ROUND },
  bubbles: { n: 150, box: [48, 19], size: .36, wind: [.25, 1.15, .15], colours: [0xe9fffb, 0xbdf6ff], opacity: .8, sway: .6, shape: BUBBLE },
};
const VERT = `
uniform float time; uniform vec3 centre; uniform vec3 box; uniform float size; uniform float scale; uniform vec3 wind; uniform float sway;
attribute vec4 seed;
varying float vAlpha; varying float vSeed; varying vec2 vSpin; varying float vFlip;
void main(){
  vec3 p = seed.xyz * box + wind * time * ( .7 + .6 * seed.w );
  p.x += sin(time * 0.9 + seed.w * 6.283) * sway;
  p.z += cos(time * 0.7 + seed.w * 6.283) * sway;
  p = mod(p - centre, box) - box * 0.5 + centre; // wrapped round the camera
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z, turn = time * ( 1.2 + seed.y * 1.6 ) * ( seed.x > .5 ? 1. : -1. ) + seed.w * 40.;
  gl_PointSize = size * (0.55 + seed.w * 0.9) * scale / max(d, 0.5);
  vSeed = seed.w; vSpin = vec2( cos( turn ), sin( turn ) ); vFlip = .35 + .65 * abs( sin( turn * .83 + seed.z * 9. ) );
  // Fade out right at the lens and towards the edge of the box.
  vAlpha = smoothstep(0.8, 3.2, d) * (1.0 - smoothstep(box.z * 0.32, box.z * 0.48, d));
}`;
const FRAG = `
uniform vec3 warm; uniform vec3 cool; uniform float opacity; uniform float slim; uniform float time; uniform int shape;
varying float vAlpha; varying float vSeed; varying vec2 vSpin; varying float vFlip;
void main(){
  vec2 q = gl_PointCoord - .5;
  vec3 colour = mix( warm, cool, step( .5, fract( vSeed * 7.3 ) ) );
  float a = 0.;
  if ( shape == 0 ) a = smoothstep( .5, .12, length( q ) );
  else if ( shape == 1 ) {
    // A curled leaf: it tapers at both ends, and turns edge-on as it tumbles.
    q = vec2( q.x * vSpin.x - q.y * vSpin.y, q.x * vSpin.y + q.y * vSpin.x );
    float w = slim * .46 * vFlip * ( 1. - 3.6 * q.y * q.y );
    a = smoothstep( w, w - .06, abs( q.x ) ) * step( abs( q.y ), .47 );
    colour *= .78 + .34 * smoothstep( -.2, .2, q.x / max( w, .05 ) * .2 + q.y ) - .14 * smoothstep( .03, .0, abs( q.x ) );
  } else if ( shape == 2 ) {
    float r = length( q ), star = max( 0., 1. - 26. * abs( q.x * q.y ) - 2. * r ), pulse = .35 + .65 * pow( .5 + .5 * sin( time * ( 1.6 + 2. * vSeed ) + vSeed * 50. ), 2. );
    a = ( .55 * star + .8 * smoothstep( .2, .0, r ) ) * pulse;
  } else {
    float r = length( q );
    a = smoothstep( .5, .46, r ) * ( .13 + .75 * smoothstep( .33, .48, r ) ) + .9 * smoothstep( .1, .05, length( q - vec2( -.17, -.19 ) ) );
  }
  a *= vAlpha * opacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4( colour, a );
  #include <colorspace_fragment>
}`;
export const AIR = ["petals", "sugar", "fireflies", "snow", "sand", null, "bamboo", "maple", "stardust", "embers", "bubbles"];
export function weather(kind) {
  const spec = KINDS[kind], rng = seeded(71 + Object.keys(KINDS).indexOf(kind)), seeds = new Float32Array(spec.n * 4), geo = new T.BufferGeometry();
  for (let i = 0; i < seeds.length; i++) seeds[i] = rng();
  geo.setAttribute("position", new T.BufferAttribute(new Float32Array(spec.n * 3), 3)); // (placed by the shader)
  geo.setAttribute("seed", new T.BufferAttribute(seeds, 4));
  const uniforms = {
    time: { value: 0 }, centre: { value: new T.Vector3() }, box: { value: new T.Vector3(spec.box[0], spec.box[1], spec.box[0]) }, size: { value: spec.size }, scale: { value: 800 },
    wind: { value: new T.Vector3(...spec.wind) }, sway: { value: spec.sway }, warm: { value: new T.Color(spec.colours[0]) }, cool: { value: new T.Color(spec.colours[1]) },
    opacity: { value: spec.opacity }, slim: { value: spec.slim || 1 }, shape: { value: spec.shape },
  };
  const mesh = new T.Points(geo, new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return {
    mesh, type: "weather",
    // `pixels`: drawing-buffer pixels per unit of point size at 1 m. Snow and
    // sand belong to their course; the rest steps aside for reduced motion.
    update(camera, t, pixels, still = false) {
      mesh.visible = !still || kind === "snow" || kind === "sand";
      uniforms.time.value = t; uniforms.centre.value.copy(camera.position); uniforms.scale.value = pixels;
    },
  };
}
