// A short, brushed pile for the toy drivers. Shape, colours and faces stay
// exactly as they were sculpted: the pile only breaks up the light on them.
// Fine strands run down the coat, and the outline catches light the way
// velvet does, which also lifts the driver off the road from behind.
import * as T from "./vendor/three.module.js";

let strands = null;
function pile() {
  if (strands) return strands;
  const size = 256, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
  canvas.width = canvas.height = size;
  ctx.fillStyle = "#808080"; ctx.fillRect(0, 0, size, size);
  let s = 90417;
  const random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  ctx.lineCap = "round";
  for (let i = 0; i < 2600; i++) {
    const x = random() * size, y = random() * size, long = 9 + random() * 17, lean = (random() - .5) * 7 + 2.5 * Math.sin(y / size * Math.PI * 2);
    ctx.strokeStyle = i % 2 ? "rgba(255,255,255," + (.12 + random() * .2) + ")" : "rgba(0,0,0," + (.1 + random() * .2) + ")";
    ctx.lineWidth = 1 + random() * 1.5;
    // Drawn again one tile over, so that the coat has no seams.
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      if (x + ox < -20 || x + ox > size + 20 || y + oy < -40 || y + oy > size + 20) continue;
      ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.quadraticCurveTo(x + ox + lean * .2, y + oy + long * .5, x + ox + lean, y + oy + long); ctx.stroke();
    }
  }
  strands = new T.CanvasTexture(canvas);
  strands.wrapS = strands.wrapT = T.RepeatWrapping;
  strands.anisotropy = 2;
  return strands;
}
export function plushPatch(shader) {
  shader.uniforms.pile = { value: pile() };
  // Measured in metres along the part's own axes: ears and cheeks get the
  // same strands as the head, and nothing slides when they move.
  shader.vertexShader = "varying vec3 vPile;\nvarying vec3 vPileFacing;\n" + shader.vertexShader.replace("#include <begin_vertex>",
    "#include <begin_vertex>\n\tvPile = position * vec3( length( modelMatrix[0].xyz ), length( modelMatrix[1].xyz ), length( modelMatrix[2].xyz ) );\n\tvPileFacing = normal;");
  shader.fragmentShader = "uniform sampler2D pile;\nvarying vec3 vPile;\nvarying vec3 vPileFacing;\n" + shader.fragmentShader
    .replace("#include <color_fragment>", `#include <color_fragment>
	vec3 lay = pow( abs( normalize( vPileFacing ) ), vec3( 5. ) );
	lay /= lay.x + lay.y + lay.z;
	float strand = texture2D( pile, vPile.zy * 1.9 ).r * lay.x + texture2D( pile, vPile.xz * 1.9 ).r * lay.y + texture2D( pile, vPile.xy * 1.9 ).r * lay.z;
	diffuseColor.rgb *= .80 + .40 * strand;`)
    .replace("#include <opaque_fragment>", `float graze = 1. - saturate( dot( normal, normalize( vViewPosition ) ) );
	outgoingLight *= .95 + .5 * graze * graze * ( .4 + 1.2 * ( strand - .3 ) );
	#include <opaque_fragment>`);
}
const coats = new Map();
export function plush(source) {
  if (coats.has(source)) return coats.get(source);
  const m = source.clone();
  m.onBeforeCompile = plushPatch;
  m.customProgramCacheKey = () => "paw-plush";
  m.userData.plush = true;
  coats.set(source, m);
  return m;
}
