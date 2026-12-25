// The hall, the ring, the camera, and the low-resolution picture that comes out.
import * as THREE from 'three';
import look from '../../data/look.json' with { type: 'json' };
import type { Look } from '../sim/build.ts';
import type { Body, Cam, Frame } from './animator.ts';
import { FighterMesh } from './fighterMesh.ts';
import type { Build, Joints } from './rig.ts';
import { BAYER, rampRow, toonMaterial, vec } from './toon.ts';

export interface Shot { zoom: number; shake: number; flash: number; tape: boolean; time: number; focus?: number; close?: Close | null; dark?: number }
export interface Close { pos: [number, number, number]; look: [number, number, number]; fov: number }

const HALF = 2.95;

function ramped(g: THREE.BufferGeometry, ramp: string): THREE.BufferGeometry {
  g.setAttribute('ramp', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(rampRow(ramp)), 1));
  return g;
}

export class Stage {
  readonly canvas: HTMLCanvasElement;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(look.camera.fov, 1, 0.5, 40);
  private gl: THREE.WebGLRenderer;
  private rt: THREE.WebGLRenderTarget;
  private post: THREE.ShaderMaterial;
  private quad = new THREE.Scene();
  private qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private sides: { mesh: THREE.Object3D; n: [number, number] }[] = [];
  private shadows: THREE.Mesh[] = [];
  private crowd!: THREE.InstancedMesh;
  private seats: { x: number; y: number; z: number; p: number; s: number }[] = [];
  private stool: THREE.Object3D;
  fighters: [FighterMesh, FighterMesh] | null = null;
  joints: [Joints, Joints] | null = null;
  scale = 2;
  w = 1; h = 1;
  excite = 0;
  hideMe = false; hideOpp = false;

  constructor(canvas: HTMLCanvasElement, keep = false) {
    this.canvas = canvas;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, preserveDrawingBuffer: keep });
    this.gl.setPixelRatio(1);
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.autoClear = false;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.post = this.makePost();
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    q.frustumCulled = false;
    this.quad.add(q);
    this.buildRing();
    this.buildCrowd();
    this.stool = new THREE.Mesh(ramped(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10), 'red'), toonMaterial(false));
    this.scene.add(this.stool);
    this.stool.visible = false;
  }

  setFighters(looks: [Look, Look], builds: [Build, Build]): void {
    if (this.fighters) for (const f of this.fighters) { this.scene.remove(f.mesh); f.mesh.geometry.dispose(); }
    this.fighters = [new FighterMesh(looks[0], builds[0]), new FighterMesh(looks[1], builds[1])];
    for (const f of this.fighters) this.scene.add(f.mesh);
  }

  /** Fit to a CSS box. The picture is drawn small and scaled up by a whole number. */
  resize(cssW: number, cssH: number): void {
    const px = look.pixel;
    this.scale = Math.max(1, Math.round((cssH > 620 ? px.wide : px.phone)));
    const w = Math.max(8, Math.ceil(cssW / this.scale)); const h = Math.max(8, Math.ceil(cssH / this.scale));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.gl.setSize(w, h, false);
    this.rt.setSize(w, h);
    this.canvas.style.width = `${w * this.scale}px`;
    this.canvas.style.height = `${h * this.scale}px`;
    (this.post.uniforms.size.value as THREE.Vector2).set(w, h);
  }

  private buildRing(): void {
    const canvasMat = toonMaterial(false, 3.4);
    const floor = new THREE.Mesh(ramped(new THREE.PlaneGeometry(HALF * 2 + 0.7, HALF * 2 + 0.7, 1, 1).rotateX(-Math.PI / 2), 'canvas'), canvasMat);
    this.scene.add(floor);
    // A faded centre mark, so circling reads against the canvas.
    const mark = new THREE.Mesh(ramped(new THREE.RingGeometry(0.86, 0.95, 28).rotateX(-Math.PI / 2), 'apron'), toonMaterial(false, 3.0));
    mark.position.y = 0.004;
    this.scene.add(mark);
    for (let k = -1; k <= 1; k += 2) {
      const seam = new THREE.Mesh(ramped(new THREE.PlaneGeometry(0.03, HALF * 2).rotateX(-Math.PI / 2), 'grey'), toonMaterial(false, 3.2));
      seam.position.set(k * 1.55, 0.003, 0);
      this.scene.add(seam);
    }
    const m = toonMaterial(false);
    const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const Rx = HALF;
    for (const [nx, nz] of dirs) {
      const g = new THREE.Group();
      for (let r = 0; r < 4; r++) {
        const rope = new THREE.Mesh(ramped(new THREE.CylinderGeometry(0.020, 0.020, HALF * 2, 6).rotateZ(Math.PI / 2), r === 1 ? 'ropeRed' : 'rope'), m);
        rope.position.set(nx * Rx, 0.42 + r * 0.31, nz * Rx);
        if (nx) rope.rotation.y = Math.PI / 2;
        g.add(rope);
      }
      const skirt = new THREE.Mesh(ramped(new THREE.BoxGeometry(HALF * 2 + 0.7, 0.9, 0.05), 'apron'), m);
      skirt.position.set(nx * (HALF + 0.35), -0.46, nz * (HALF + 0.35));
      if (nx) skirt.rotation.y = Math.PI / 2;
      g.add(skirt);
      this.scene.add(g);
      this.sides.push({ mesh: g, n: [nx, nz] });
    }
    for (const [cx, cz, col] of [[1, 1, 'white'], [-1, -1, 'white'], [1, -1, 'blue'], [-1, 1, 'ropeRed']] as [number, number, string][]) {
      const g = new THREE.Group();
      const post = new THREE.Mesh(ramped(new THREE.CylinderGeometry(0.05, 0.05, 1.55, 8), 'grey'), m);
      post.position.set(cx * (Rx + 0.1), 0.78, cz * (Rx + 0.1));
      const pad = new THREE.Mesh(ramped(new THREE.BoxGeometry(0.17, 1.06, 0.17), col), m);
      pad.position.set(cx * (Rx + 0.0), 0.86, cz * (Rx + 0.0));
      pad.rotation.y = Math.PI / 4;
      g.add(post, pad);
      this.scene.add(g);
      this.sides.push({ mesh: g, n: [cx * 0.72, cz * 0.72] });
    }
    for (let i = 0; i < 6; i++) {
      const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: false, depthWrite: false, uniforms: { col: { value: vec(look.ramps.canvas[0]) } },
        vertexShader: 'varying vec2 u; void main(){ u = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `varying vec2 u; uniform vec3 col; ${BAYER} void main(){ if (1.0 - length(u) < bayer(gl_FragCoord.xy)*0.75) discard; gl_FragColor = vec4(col, 0.0); }`,
      }));
      sh.position.y = 0.008 + i * 0.0008;
      this.shadows.push(sh);
      this.scene.add(sh);
    }
  }

  private buildCrowd(): void {
    const g = new THREE.SphereGeometry(0.17, 6, 5);
    const body = new THREE.CylinderGeometry(0.20, 0.30, 0.62, 6);
    const pos: number[] = []; const nor: number[] = []; const idx: number[] = [];
    for (const [geo, dy] of [[g, 0.52], [body, 0.05]] as [THREE.BufferGeometry, number][]) {
      const base = pos.length / 3;
      const p = geo.attributes.position; const n = geo.attributes.normal;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i) + dy, p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
      for (const i of Array.from(geo.index!.array)) idx.push(base + i);
    }
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    m.setIndex(idx);
    ramped(m, 'crowd');
    // Rows of seats all round. A fixed hash, not Math.random, so every run looks the same.
    let h = 7;
    const r = (): number => { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h % 1000) / 1000; };
    for (let row = 0; row < 5; row++) {
      const R = HALF + 2.0 + row * 0.95;
      const n = Math.floor((R * 8) / 0.62);
      for (let i = 0; i < n; i++) {
        const t = (i + r() * 0.3) / n * 4;
        const e = Math.floor(t); const k = (t - e) * 2 - 1;
        const [x, z] = e === 0 ? [k * R, R] : e === 1 ? [R, -k * R] : e === 2 ? [-k * R, -R] : [-R, k * R];
        if (r() < 0.10) { h++; continue; }
        this.seats.push({ x, y: -0.62 + row * 0.24 + r() * 0.12, z, p: r() * 6.28, s: 0.9 + r() * 0.25 });
        h++;
      }
    }
    const mat = toonMaterial(false);
    mat.vertexShader = mat.vertexShader.replace('modelMatrix * vec4(position,1.0)', 'modelMatrix * instanceMatrix * vec4(position,1.0)');
    mat.uniforms.amb.value = 0.12; mat.uniforms.gain.value = 0.62;
    this.crowd = new THREE.InstancedMesh(m, mat, this.seats.length);
    this.crowd.frustumCulled = false;
    this.scene.add(this.crowd);
  }

  private makePost(): THREE.ShaderMaterial {
    const H = look.hall;
    return new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        col: { value: this.rt.texture }, dep: { value: this.rt.depthTexture }, size: { value: new THREE.Vector2(4, 4) },
        near: { value: 0.5 }, far: { value: 40 }, line: { value: vec(look.outline) }, thr: { value: look.outlineDepth },
        top: { value: vec(H.top) }, mid: { value: vec(H.mid) }, low: { value: vec(H.low) }, smoke: { value: vec(H.smoke) }, lamp: { value: vec(H.lamp) },
        flash: { value: 0 }, tape: { value: 0 }, time: { value: 0 }, yaw: { value: 0 }, dark: { value: 0 }, clear: { value: 0 },
      },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 u; uniform sampler2D col, dep; uniform vec2 size; uniform float near, far, thr, flash, tape, time, yaw, dark, clear; uniform vec3 line, top, mid, low, smoke, lamp;
        ${BAYER}
        float lin(float d){ float z = d*2.0-1.0; return 2.0*near*far/(far+near-z*(far-near)); }
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        vec3 hall(vec2 p){
          float b = (bayer(gl_FragCoord.xy) - 0.5);
          float y = p.y + b*0.10;
          vec3 c = y > 0.86 ? top : y > 0.62 ? mid : low;
          // Lamps over the ring, with smoke hanging in the light.
          for (int i = -1; i <= 1; i++) {
            vec2 l = vec2(0.5 + float(i)*0.36 - yaw*0.10, 1.03);
            vec2 q = (p - l) * vec2(size.x/size.y, 1.0);
            float cone = 1.0 - abs(q.x) / (0.05 + max(0.0, -q.y)*0.55);
            float a = cone * (1.0 - smoothstep(0.0, 0.75, -q.y)) * 0.62;
            a += 0.10*sin(p.x*9.0 + p.y*7.0 + time*0.25 + float(i));
            if (a + b*0.45 > 0.34) c = mix(c, smoke, 0.42);
            if (a + b*0.45 > 0.56) c = mix(c, smoke, 0.7);
            if (length(q*vec2(1.0,2.2)) < 0.055) c = lamp;
          }
          return c;
        }
        void main(){
          vec2 uv = u;
          if (tape > 0.5) {
            float row = floor(uv.y*size.y);
            float tear = step(0.992, hash(vec2(floor(row/3.0), floor(time*8.0))));
            uv.x += tear * 0.02 + sin(uv.y*30.0 + time*5.0)*0.0012;
          }
          vec2 px = 1.0/size;
          vec4 c = texture2D(col, uv);
          float raw = texture2D(dep, uv).r;
          float d = lin(raw);
          vec3 o = c.rgb;
          if (raw >= 0.99999) o = hall(uv);
          float e = 0.0;
          for (int i = 0; i < 4; i++) {
            vec2 k = i==0 ? vec2(1,0) : i==1 ? vec2(-1,0) : i==2 ? vec2(0,1) : vec2(0,-1);
            float solid = texture2D(col, uv + k*px).a;
            float nd = lin(texture2D(dep, uv + k*px).r);
            if (solid > 0.5 && d - nd > thr) e = max(e, c.a > 0.5 ? 0.55 : 1.0);
          }
          if (clear > 0.5) { gl_FragColor = vec4(e > 0.9 ? line : e > 0.0 ? mix(o, line, 0.62) : o, (c.a > 0.5 || e > 0.9) ? 1.0 : 0.0); return; }
          if (e > 0.9) o = line; else if (e > 0.0) o = mix(o, line, 0.62);
          o = mix(o, line, dark * (c.a > 0.5 || e > 0.9 ? 0.0 : 1.0));
          if (flash > 0.0) { float f = flash; if (c.a > 0.5) o = mix(o, vec3(1.0,0.96,0.84), f*0.85); else if (e < 0.9) o = mix(o, vec3(0.02,0.015,0.05), f*0.8); }
          if (tape > 0.5) {
            float g = dot(o, vec3(0.32,0.56,0.12));
            o = mix(vec3(g), o, 0.52);
            o = o*vec3(1.02,1.03,0.90) + vec3(0.035,0.045,0.055);
            o *= mod(floor(gl_FragCoord.y), 2.0) < 1.0 ? 0.88 : 1.02;
            o += (hash(gl_FragCoord.xy + floor(time*24.0)) - 0.5) * 0.06;
            float roll = fract(uv.y + time*0.07); o += smoothstep(0.985, 1.0, roll)*0.07;
            vec2 v = uv - 0.5; o *= 1.0 - dot(v,v)*0.55;
          }
          gl_FragColor = vec4(o, 1.0);
        }`,
    });
  }

  private place(cam: Cam, shot: Shot): void {
    if (shot.close) {
      const c = shot.close;
      this.camera.fov = c.fov; this.camera.position.set(...c.pos); this.camera.lookAt(...c.look);
    } else {
      const C = shot.tape ? { ...look.camera, ...look.tapeCamera } : look.camera;
      const aspect = this.w / this.h;
      const a = (cam.swing * Math.PI) / 180;
      const ax: [number, number] = [Math.cos(cam.th), Math.sin(cam.th)];
      const pe: [number, number] = [-ax[1], ax[0]];
      const dir: [number, number] = [pe[0] * Math.cos(a) + ax[0] * Math.sin(a), pe[1] * Math.cos(a) + ax[1] * Math.sin(a)];
      const tan = Math.tan((C.fov * Math.PI) / 360);
      // Wide enough for both men, tall enough for their heads.
      const dist = Math.max(cam.w / 2 / (tan * aspect), look.camera.vertical / 2 / tan) / shot.zoom;
      this.camera.fov = C.fov;
      const sx = Math.sin(shot.time * 71) * shot.shake; const sy = Math.cos(shot.time * 57) * shot.shake;
      const f = shot.focus ?? 0;
      const cx = cam.x + ax[0] * f; const cz = cam.z + ax[1] * f;
      const ly = look.camera.lookY + (shot.zoom - 1) * 0.55;
      this.camera.position.set(cx + dir[0] * dist, C.height + (dist - 5) * 0.12 + sy, cz + dir[1] * dist);
      this.camera.lookAt(cx + sx, ly + sy, cz);
    }
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
  }

  render(fr: Frame, shot: Shot): void {
    if (!this.fighters) return;
    this.joints = [this.fighters[0].update(fr.f[0]), this.fighters[1].update(fr.f[1])];
    this.fighters[0].mesh.visible = !this.hideMe; this.fighters[1].mesh.visible = !this.hideOpp;
    this.place(fr.cam, shot);
    const p = this.camera.position;
    const cx = p.x; const cz = p.z;
    for (const s of this.sides) s.mesh.visible = s.n[0] * cx + s.n[1] * cz < 1.4;
    fr.f.forEach((b: Body, i) => {
      const j = this.joints![i];
      const y = Math.max(0, j.pelvis[1] - 0.2);
      const S = this.shadows;
      S[i * 3].position.set(j.pelvis[0], S[i * 3].position.y, j.pelvis[2]); S[i * 3].scale.set(0.46 - y * 0.05, 1, 0.40 - y * 0.05);
      for (let n = 0; n < 2; n++) { const f = b.feet[n].at; S[i * 3 + 1 + n].position.set(f[0], S[i * 3 + 1 + n].position.y, f[2]); S[i * 3 + 1 + n].scale.set(0.19, 1, 0.19); }
      for (let n = 0; n < 3; n++) S[i * 3 + n].visible = i === 0 ? !this.hideMe : !this.hideOpp;
    });
    const M = new THREE.Matrix4();
    this.seats.forEach((s, i) => {
      const b = Math.max(0, Math.sin(shot.time * (3 + this.excite * 7) + s.p)) * (0.012 + this.excite * 0.16);
      M.makeScale(s.s, s.s, s.s).setPosition(s.x, s.y + b, s.z);
      this.crowd.setMatrixAt(i, M);
    });
    this.crowd.instanceMatrix.needsUpdate = true;
    this.crowd.visible = !shot.tape;
    const u = this.post.uniforms;
    u.flash.value = shot.flash; u.tape.value = shot.tape ? 1 : 0; u.time.value = shot.time; u.yaw.value = Math.sin(fr.cam.th * 2); u.dark.value = shot.dark ?? 0;
    this.gl.setRenderTarget(this.rt);
    this.gl.setClearColor(0x000000, 0);
    this.gl.clear();
    this.gl.render(this.scene, this.camera);
    this.gl.setRenderTarget(null);
    this.gl.clear();
    this.gl.render(this.quad, this.qcam);
  }

  /** Transparent background, for sprite sheets. */
  cutout(on: boolean): void { this.post.uniforms.clear.value = on ? 1 : 0; for (const c of this.scene.children) if (!this.fighters?.some((f) => f.mesh === c)) c.visible = !on && c !== this.stool; }
  showStool(at: [number, number] | null): void { this.stool.visible = !!at; if (at) this.stool.position.set(at[0], 0.46, at[1]); }
  dispose(): void { this.gl.dispose(); this.rt.dispose(); }
}
