// The pixel-art shading: every surface picks one of four hand-chosen tones from a palette row.
import * as THREE from 'three';
import look from '../../data/look.json' with { type: 'json' };

const names = Object.keys(look.ramps);
export const rampRow = (n: string): number => { const i = names.indexOf(n); if (i < 0) throw new Error('no ramp ' + n); return i; };

const hex = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
export const vec = (h: string): THREE.Vector3 => new THREE.Vector3(...hex(h).map((v) => v / 255) as [number, number, number]);

let tex: THREE.DataTexture | null = null;
function rampTexture(): THREE.DataTexture {
  if (tex) return tex;
  const data = new Uint8Array(4 * names.length * 4);
  names.forEach((n, y) => (look.ramps as Record<string, string[]>)[n].forEach((c, x) => { data.set([...hex(c), 255], (y * 4 + x) * 4); }));
  tex = new THREE.DataTexture(data, 4, names.length, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export const BAYER = `
float bayer(vec2 p){
  ivec2 q = ivec2(mod(floor(p), 4.0));
  mat4 m = mat4(0.,12.,3.,15., 8.,4.,11.,7., 2.,14.,1.,13., 10.,6.,9.,5.);
  return (m[q.x][q.y] + 0.5) / 16.0;
}`;

/** `solid`: a fighter, which gets outlines. `pool`: light falls off from the ring's centre. */
export function toonMaterial(solid: boolean, pool = 0): THREE.ShaderMaterial {
  const L = look.light;
  return new THREE.ShaderMaterial({
    uniforms: {
      ramps: { value: rampTexture() }, rows: { value: names.length }, dir: { value: new THREE.Vector3(...L.dir as [number, number, number]).normalize() },
      amb: { value: L.ambient }, gain: { value: L.gain }, wrap: { value: L.wrap }, rim: { value: solid ? L.rim : 0 }, solid: { value: solid ? 1 : 0 }, pool: { value: pool }, glow: { value: 0 },
    },
    vertexShader: `attribute float ramp; flat varying float vR; varying vec3 vN; varying vec3 vW; varying vec3 vV;
      void main(){ vR = ramp; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D ramps; uniform float rows, amb, gain, wrap, rim, solid, pool, glow; uniform vec3 dir; flat varying float vR; varying vec3 vN; varying vec3 vW; varying vec3 vV;
      ${BAYER}
      void main(){
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float l = amb + gain * max(0.0, (dot(n, dir) + wrap) / (1.0 + wrap));
        float edge = pow(1.0 - max(0.0, dot(n, vV)), 3.0);
        l += rim * edge * step(0.0, n.y + 0.35);
        float d = 0.10;
        if (pool > 0.0) { float r = length(vW.xz) / pool; l = 1.12 - r*r*0.95; d = 0.42; }
        l += glow;
        l += (bayer(gl_FragCoord.xy) - 0.5) * d;
        float t = clamp(floor(l * 4.0), 0.0, 3.0);
        gl_FragColor = vec4(texture2D(ramps, vec2((t + 0.5) / 4.0, (vR + 0.5) / rows)).rgb, solid);
      }`,
    side: THREE.DoubleSide,
  });
}
