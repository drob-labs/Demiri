import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { skyVert, skyFrag, lakeVert, lakeFrag, moteVert, moteFrag, GrainShader } from './shaders.js';
import { sample, methodState, DEFAULTS } from './keys.js';
import { ProjectPlanes } from './planes.js';
import { config } from '../config.js';

const C = (hex) => new THREE.Color(hex);
const WARM = C('#ffcf87');

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

export class Scene3D {
  constructor(canvas, { reduced = false } = {}) {
    this.canvas = canvas;
    this.reduced = reduced;
    this.mobile = matchMedia('(max-width: 860px)').matches || matchMedia('(pointer: coarse)').matches;
    this.maxDpr = this.mobile ? config.maxDprMobile : config.maxDpr;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    this.f = 0.5; // current section position
    this.mouse = new THREE.Vector2();
    this.mouseS = new THREE.Vector2();
    this.state = { ...DEFAULTS };
    this.motionT = 0;
    this.slow = 0;
    this.ema = 16;
    this.running = true;

    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }));
    r.setPixelRatio(this.dpr);
    r.setSize(innerWidth, innerHeight, false);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.setClearColor(0x0b0e11, 1);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0d1114, 0.008);
    this.camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 600);

    this.buildSky();
    this.buildLake();
    this.buildShore();
    this.buildPavilion();
    this.buildCity();
    this.buildWall();
    this.buildMotes();
    this.buildLights();
    this.buildPost();

    this.planes = new ProjectPlanes(r, { reduced });

    this.onResize = this.onResize.bind(this);
    addEventListener('resize', this.onResize);
    this.onMouse = (e) => { this.mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
    if (!reduced && !this.mobile) addEventListener('pointermove', this.onMouse, { passive: true });
    this.onResize();
  }

  /* ---------------- sky ---------------- */
  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: C('#101a26') }, uHor: { value: C('#26313f') }, uNight: { value: 1 } },
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), this.skyMat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.scene.add(sky);
  }

  /* ---------------- lake ---------------- */
  buildLake() {
    this.lakeMat = new THREE.ShaderMaterial({
      vertexShader: lakeVert, fragmentShader: lakeFrag,
      uniforms: {
        uTime: { value: 0 }, uWave: { value: 0.5 }, uGlow: { value: 1 }, uGlowColor: { value: WARM.clone() },
        uTop: this.skyMat.uniforms.uTop, uHor: this.skyMat.uniforms.uHor, uNight: this.skyMat.uniforms.uNight,
        uFogColor: { value: C('#0d1114') }, uFog: { value: 0.008 },
      },
    });
    const seg = this.mobile ? 160 : 256;
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(320, 320, seg, seg).rotateX(-Math.PI / 2), this.lakeMat);
    lake.frustumCulled = false;
    lake.visible = false; // replaced by the city
    this.scene.add(lake);
  }

  /* ---------------- shore + instanced pines ---------------- */
  buildShore() {
    this.shoreMat = new THREE.MeshBasicMaterial({ color: 0x060809 });
    const mk = (w, d, x, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), this.shoreMat);
      m.position.set(x, 0.25, z);
      m.visible = false;
      this.scene.add(m);
    };
    mk(400, 120, 0, -125); // far shore
    mk(120, 400, -105, 0); // left bank
    mk(120, 400, 105, 0); // right bank

    // pine = 3 stacked cones merged
    const parts = [];
    for (let i = 0; i < 3; i++) {
      const c = new THREE.ConeGeometry(1.6 - i * 0.35, 3.2, 6, 1, true);
      c.translate(0, 1.6 + i * 1.9, 0);
      parts.push(c);
    }
    parts.push(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 5).translate(0, 0.4, 0));
    const geo = mergeGeometries(parts);
    this.pineMat = new THREE.MeshBasicMaterial({ color: 0x05080a, side: THREE.DoubleSide });
    const n = this.mobile ? 500 : 1100;
    const pines = new THREE.InstancedMesh(geo, this.pineMat, n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const zone = rnd();
      if (zone < 0.6) p.set((rnd() - 0.5) * 300, 0.2, -62 - rnd() * 55);
      else p.set((rnd() < 0.5 ? -1 : 1) * (48 + rnd() * 40), 0.2, -50 + rnd() * 90);
      const h = 1.2 + rnd() * 1.6;
      s.set(h * 0.9, h * (1.1 + rnd() * 0.6), h * 0.9);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28);
      m4.compose(p, q, s);
      pines.setMatrixAt(i, m4);
    }
    pines.frustumCulled = false;
    pines.visible = false;
    this.scene.add(pines);
  }

  /* ---------------- house (modelled in Blender: assets-src/build_house.py -> public/assets/house.glb) ---------------- */
  buildPavilion() {
    const g = (this.pavilion = new THREE.Group());
    this.scene.add(g);
    new GLTFLoader().load('/assets/house.glb?v=10', (gltf) => {
      gltf.scene.traverse((o) => {
        if (o.isMesh) {
          const m = o.material;
          if (m.name === 'Glass') { m.transparent = true; m.opacity = 0.25; m.depthWrite = false; o.renderOrder = 3; }
          if (m.emissiveIntensity !== undefined && m.emissive && m.emissive.r > 0.01) m.emissiveIntensity = Math.max(m.emissiveIntensity, 1);
        }
      });
      g.add(gltf.scene);
      this.addRoofLogo(g);
      if (this.reduced) this.renderOnce();
    }, undefined, (e) => console.warn('house.glb failed', e));
  }

  /* ---------------- city + branded vans (Blender: build_city.py / build_van.py) ---------------- */
  buildCity() {
    const loader = new GLTFLoader();
    loader.load('/assets/city.glb?v=2', (g) => { this.scene.add(g.scene); if (this.reduced) this.renderOnce(); }, undefined, (e) => console.warn('city.glb failed', e));
    // van routes: down each side road, turn into the cross street behind the house and vanish behind it
    const route = (s) => {
      const lane = s < 0 ? -12.25 : 15.75;      // right-hand traffic, heading -z
      const cz = s < 0 ? -10.4 : -13.6;          // lane on the cross street
      const pts = [];
      for (let z = 4; z > -7.4; z -= 0.5) pts.push([lane, z]);
      const A = [lane, -7.4], C = [lane + (s < 0 ? 3 : -3), cz], B = [lane, cz];
      for (let i = 0; i <= 12; i++) { const u = i / 12, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u; pts.push([a * A[0] + b * B[0] + c * C[0], a * A[1] + b * B[1] + c * C[1]]); }
      for (let x = C[0]; s < 0 ? x < -0.8 : x > 0.8; x += s < 0 ? 0.5 : -0.5) pts.push([x, cz]);
      const len = [0];
      for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      return { pts, len, total: len[len.length - 1] };
    };
    this.routes = { '-1': route(-1), '1': route(1) };
    loader.load('/assets/van.glb?v=4', (g) => {
      this.vans = [-1, 1].map((s) => { const v = g.scene.clone(true); v.scale.setScalar(1.4); v.userData.s = s; v.visible = false; this.scene.add(v); return v; });
    }, undefined, (e) => console.warn('van.glb failed', e));
  }

  updateVans() {
    if (!this.vans) return;
    const t = Math.min(1, Math.max(0, (this.f - 0.3) / 1.65));
    for (const v of this.vans) {
      const r = this.routes[v.userData.s];
      v.visible = this.f < 2.3 && t < 0.999;
      if (!v.visible) continue;
      const d = t * r.total;
      let i = 1; while (i < r.len.length - 1 && r.len[i] < d) i++;
      const u = (d - r.len[i - 1]) / Math.max(1e-6, r.len[i] - r.len[i - 1]);
      const p0 = r.pts[i - 1], p1 = r.pts[i];
      v.position.set(p0[0] + (p1[0] - p0[0]) * u, 0.03, p0[1] + (p1[1] - p0[1]) * u);
      const target = Math.atan2(-(p1[0] - p0[0]), -(p1[1] - p0[1]));
      if (v.userData.ry === undefined) v.userData.ry = target;
      let dlt = target - v.userData.ry; dlt = Math.atan2(Math.sin(dlt), Math.cos(dlt));
      v.userData.ry += dlt * 0.25;
      v.rotation.y = v.userData.ry;
    }
  }

  /** Company logo billboard standing on the ridge. */
  addRoofLogo(group) {
    new GLTFLoader().load('/assets/logo3d.glb?v=4', (gltf) => {
      const logo = gltf.scene;
      logo.position.set(0, 6.92, 0.5); // stands on the ridge cap
      group.add(logo);
      if (this.reduced) this.renderOnce();
    }, undefined, (e) => console.warn('logo3d.glb failed', e));
  }

  /* ---------------- exploded wall system ---------------- */
  buildWall() {
    const W = 3.4, H = 1.1;
    const root = (this.wall = new THREE.Group());
    root.position.set(3.5, 2.0, 7.5);
    root.rotation.y = -0.38;
    this.layers = [];
    const mats = [];
    const std = (o) => { const mt = new THREE.MeshStandardMaterial({ roughness: 0.8, emissive: 0x5b8def, emissiveIntensity: 0, ...o }); mats.push(mt); return mt; };
    const mk = (i) => { const gr = new THREE.Group(); root.add(gr); this.layers[i] = gr; return gr; };

    // 0: Unterkonstruktion – UW tracks + CW studs
    const l0 = mk(0);
    const steel = std({ color: 0xa4adb5, metalness: 0.85, roughness: 0.35 });
    for (const y of [-H / 2 + 0.02, H / 2 - 0.02]) { const t = new THREE.Mesh(new THREE.BoxGeometry(W, 0.04, 0.06), steel); t.position.set(0, y, 0); l0.add(t); }
    const studs = Math.round(W / 0.3125) + 1;
    for (let i = 0; i < studs; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, H - 0.08, 0.06), steel); s.position.set(-W / 2 + 0.025 + (i / (studs - 1)) * (W - 0.05), 0, 0); l0.add(s); }
    // 1: Dämmung – mineral wool batts
    const l1 = mk(1);
    const wool = std({ color: 0xd9bf62, roughness: 1 });
    const batts = 5;
    for (let i = 0; i < batts; i++) { const b = new THREE.Mesh(new RoundedBoxGeometry((W - 0.2) / batts - 0.04, H - 0.1, 0.055, 2, 0.012), wool); b.position.set(-W / 2 + 0.1 + (i + 0.5) * ((W - 0.2) / batts), 0, 0); l1.add(b); }
    // 2: Beplankung – 2 layers gypsum board (offset joints)
    const l2 = mk(2);
    const board = std({ color: 0xd8d4ca, roughness: 0.95 });
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.03), board); b1.position.z = 0.06; l2.add(b1);
    const b2a = new THREE.Mesh(new THREE.BoxGeometry(W * 0.5 - 0.01, H, 0.03), board); b2a.position.set(-W * 0.25 - 0.1, 0, 0.095); l2.add(b2a);
    const b2b = new THREE.Mesh(new THREE.BoxGeometry(W * 0.5 - 0.01, H, 0.03), board); b2b.position.set(W * 0.25 - 0.1, 0, 0.095); l2.add(b2b);
    // 3: Oberfläche – skim coat
    const l3 = mk(3);
    const skim = std({ color: 0xf1eee8, roughness: 0.7 });
    const sk = new THREE.Mesh(new RoundedBoxGeometry(W, H, 0.014, 2, 0.006), skim); sk.position.z = 0.125; l3.add(sk);

    this.wallMats = [[steel], [wool], [board], [skim]];
    this.wallLight = new THREE.PointLight(0xffe3b8, 0, 16, 2);
    this.wallLight.position.set(5.5, 3.5, 11);
    this.scene.add(this.wallLight);
    root.visible = false;
    this.scene.add(root);
  }

  /* ---------------- motes ---------------- */
  buildMotes() {
    const n = this.mobile ? 200 : 450;
    const pos = new Float32Array(n * 3), seed = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 60, 0.5 + Math.random() * 9, -25 + Math.random() * 55], i * 3);
      seed.set([Math.random(), Math.random(), Math.random()], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    this.moteMat = new THREE.ShaderMaterial({
      vertexShader: moteVert, fragmentShader: moteFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uNoise: { value: 1 }, uSize: { value: this.mobile ? 3 : 5 }, uPx: { value: this.dpr }, uColor: { value: C('#d9cfc0') }, uAlpha: { value: 0.35 } },
    });
    const pts = new THREE.Points(geo, this.moteMat);
    pts.frustumCulled = false;
    this.scene.add(pts);
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0x9db6d2, 0x0a0d10, 0.9);
    this.scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0x9db6d2, 1.3);
    this.moon.position.set(-10, 14, 24);
    this.scene.add(this.moon);
    this.warm = new THREE.PointLight(0xffcf87, 40, 34, 2);
    this.warm.position.set(0, 3.2, 1.5);
    this.scene.add(this.warm);
  }

  /* ---------------- post ---------------- */
  buildPost() {
    const size = new THREE.Vector2(innerWidth, innerHeight);
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.dpr);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(size, 0.35, 0.6, 0.85);
    this.composer.addPass(this.bloom);
    this.grain = new ShaderPass(GrainShader);
    this.grain.uniforms.uGrainAmount.value = 0.035;
    this.composer.addPass(this.grain);
    this.composer.addPass(new OutputPass());
  }

  /* ---------------- loop ---------------- */
  onResize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    // narrower screens: widen fov a bit so the pavilion stays in frame
    this.portrait = w / h < 0.8;
    this.camera.fov = this.portrait ? 66 : w / h < 1.2 ? 48 : 40;
    // phones: push the scene up a little so the house sits above the hero text
    if (this.portrait) this.camera.setViewOffset(w, h, 0, Math.round(h * 0.09), w, h); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    if (this.moteMat) this.moteMat.uniforms.uPx.value = this.dpr;
    this.planes?.resize(w, h);
    if (this.reduced) this.renderOnce();
  }

  setF(f) { this.f = f; }

  update(dt, time) {
    const s = sample(this.f, this.state);
    const st = s;
    this.updateVans();
    // sky + fog colours from time of day (0 = deep stillness, 1 = cool dawn)
    const deepTop = C('#070b10'), dawnTop = C('#2b3b4e');
    const deepHor = C('#16222d'), dawnHor = C('#6e8ca8');
    const top = this.skyMat.uniforms.uTop.value.copy(deepTop).lerp(dawnTop, st.dawn);
    const hor = this.skyMat.uniforms.uHor.value.copy(deepHor).lerp(dawnHor, st.dawn);
    this.skyMat.uniforms.uNight.value = 1 - st.dawn;
    this.scene.fog.color.copy(hor).multiplyScalar(0.9);
    this.scene.fog.density = st.fog;
    this.lakeMat.uniforms.uFogColor.value.copy(this.scene.fog.color);
    this.lakeMat.uniforms.uFog.value = st.fog;
    this.lakeMat.uniforms.uWave.value = st.wave;
    this.lakeMat.uniforms.uGlow.value = 1 - st.dawn * 0.45;
    this.lakeMat.uniforms.uTime.value = this.reduced ? 3 : time;
    this.pineMat.color.copy(this.scene.fog.color).multiplyScalar(0.12);
    this.shoreMat.color.copy(this.pineMat.color);

    this.warm.intensity = 40 * (1 - st.dawn * 0.35);

    // motes: Brownian speed proportional to noise (dB)
    this.motionT += dt * st.noise;
    this.moteMat.uniforms.uT.value = this.reduced ? 0 : this.motionT;
    this.moteMat.uniforms.uNoise.value = st.noise;
    this.moteMat.uniforms.uAlpha.value = 0.12 + 0.28 * st.noise + 0.1 * st.dawn;

    // exploded wall
    const ms = methodState(this.f);
    const show = st.wall;
    this.wall.visible = show > 0.01;
    this.wall.scale.setScalar(0.4 + 0.6 * show);
    this.wallLight.intensity = 26 * show;
    this.layers.forEach((gr, i) => {
      gr.position.y = (1.5 - i) * 1.15 * ms.explode;
      const active = ms.step === i;
      this.wallMats[i].forEach((mt) => { mt.emissiveIntensity += ((active ? 0.28 : 0) - mt.emissiveIntensity) * Math.min(1, dt * 8); });
    });

    // camera with subtle mouse parallax
    this.mouseS.lerp(this.mouse, Math.min(1, dt * 2));
    const px = this.mouseS.x * 0.35, py = -this.mouseS.y * 0.18;
    // portrait screens are narrow: pull exterior shots back (and a little up) so house, roads and vans fit; interior shots stay put
    if (this.portrait) { // wall chapter: the text list fills the top, so slide the scene down to put the wall below it
      const b = Math.min(1, Math.max(0, 1 - Math.abs(this.f - 3.5) / 0.6)), sm = b * b * (3 - 2 * b);
      const off = Math.round(innerHeight * (0.09 - 0.34 * sm));
      if (off !== this._vo) { this._vo = off; this.camera.setViewOffset(innerWidth, innerHeight, 0, off, innerWidth, innerHeight); }
    }
    let cp = st.pos;
    if (this.portrait) {
      const t = Math.min(1, Math.max(0, (this.f - 6.6) / 0.9)), m = 1 - t * t * (3 - 2 * t), k = 1 + 0.55 * m;
      cp = [
        st.look[0] + (st.pos[0] - st.look[0]) * k,
        st.pos[1] + 2.0 * m + (st.pos[1] - st.look[1]) * (k - 1),
        st.look[2] + (st.pos[2] - st.look[2]) * k,
      ];
    }
    this.camera.position.set(cp[0] + px, cp[1] + py, cp[2]);
    this.camera.lookAt(st.look[0], st.look[1], st.look[2]);
    this.grain.uniforms.uTime.value = this.reduced ? 0 : time;
    this.grain.uniforms.uGrainAmount.value = this.reduced ? 0.02 : 0.035;
  }

  render(dt, time) {
    if (!this.running) return;
    this.update(dt, time);
    this.composer.render(dt);
    this.planes.render(time);
    // adaptive quality
    if (!this.reduced) {
      this.ema = this.ema * 0.95 + dt * 1000 * 0.05;
      if (this.ema > 20) this.slow++; else this.slow = Math.max(0, this.slow - 1);
      if (this.slow > 90) { this.slow = 0; this.degrade(); }
    }
  }

  renderOnce() { this.update(0.016, 0); this.composer.render(0.016); this.planes.render(0); }

  degrade() {
    if (this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.25); this.onResize(); }
    else if (this.bloom.enabled) { this.bloom.enabled = false; }
    else if (this.dpr > 0.75) { this.dpr = 0.75; this.onResize(); }
  }

  setRunning(v) { this.running = v; }

  dispose() {
    removeEventListener('resize', this.onResize);
    removeEventListener('pointermove', this.onMouse);
    this.planes.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose?.();
      const m = o.material;
      if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
    });
    this.composer.dispose();
    this.renderer.dispose();
  }
}
