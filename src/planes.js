import * as THREE from 'three';
import { planeVert, planeFrag } from './shaders.js';

/** WebGL image planes with hover displacement, drawn in an overlay pass at the DOM rects of `.frame[data-plane]`.
 *  Falls back to plain CSS <img> on touch / reduced motion. */
export class ProjectPlanes {
  constructor(renderer, { reduced = false } = {}) {
    this.renderer = renderer;
    this.enabled = !reduced && matchMedia('(hover: hover) and (pointer: fine)').matches;
    this.items = [];
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
    this.geo = new THREE.PlaneGeometry(1, 1);
    this.w = innerWidth;
    this.h = innerHeight;
    this.placeholderTex = this.makePlaceholder();
    const frames = [...document.querySelectorAll('.frame[data-plane]')];
    frames.forEach((el) => this.add(el));
    this.resize(this.w, this.h);
  }

  makePlaceholder() {
    const c = document.createElement('canvas');
    c.width = 400; c.height = 500;
    const x = c.getContext('2d');
    x.fillStyle = '#14181c'; x.fillRect(0, 0, 400, 500);
    x.strokeStyle = '#1c2227'; x.lineWidth = 14;
    for (let i = -500; i < 900; i += 28) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 500, 500); x.stroke(); }
    const t = new THREE.CanvasTexture(c);
    return t;
  }

  add(el) {
    const img = el.querySelector('img');
    const missing = () => el.classList.add('is-missing');
    if (img && img.complete && img.naturalWidth === 0) missing();
    img?.addEventListener('error', missing);
    if (!this.enabled) return;

    const mat = new THREE.ShaderMaterial({
      vertexShader: planeVert, fragmentShader: planeFrag, transparent: true, depthTest: false,
      uniforms: {
        uTex: { value: this.placeholderTex }, uScale: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uHover: { value: 0 }, uTime: { value: 0 }, uOpacity: { value: 1 },
      },
    });
    const mesh = new THREE.Mesh(this.geo, mat);
    this.scene.add(mesh);
    const item = { el, mesh, mat, target: 0, mouse: new THREE.Vector2(0.5, 0.5), imgRatio: 0.8 };
    el.classList.add('has-gl');
    new THREE.TextureLoader().load(
      el.dataset.plane,
      (tex) => { tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; item.imgRatio = tex.image.width / tex.image.height; mat.uniforms.uTex.value = tex; item.tex = tex; },
      undefined,
      () => { item.imgRatio = 0.8; }
    );
    el.addEventListener('pointerenter', () => (item.target = 1));
    el.addEventListener('pointerleave', () => (item.target = 0));
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      item.mouse.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
    });
    this.items.push(item);
  }

  resize(w, h) {
    this.w = w; this.h = h;
    this.cam.left = -w / 2; this.cam.right = w / 2; this.cam.top = h / 2; this.cam.bottom = -h / 2;
    this.cam.updateProjectionMatrix();
  }

  render(time) {
    if (!this.items.length) return;
    const r = this.renderer;
    let any = false;
    for (const it of this.items) {
      const b = it.el.getBoundingClientRect();
      const vis = b.bottom > 0 && b.top < this.h && b.width > 0;
      it.mesh.visible = vis;
      if (!vis) continue;
      any = true;
      it.mesh.scale.set(b.width, b.height, 1);
      it.mesh.position.set(b.left + b.width / 2 - this.w / 2, -(b.top + b.height / 2 - this.h / 2), 0);
      const u = it.mat.uniforms;
      const boxRatio = b.width / b.height;
      u.uScale.value.set(boxRatio > it.imgRatio ? 1 : boxRatio / it.imgRatio, boxRatio > it.imgRatio ? it.imgRatio / boxRatio : 1);
      u.uHover.value += (it.target - u.uHover.value) * 0.08;
      u.uMouse.value.lerp(it.mouse, 0.15);
      u.uTime.value = time;
      u.uOpacity.value = parseFloat(getComputedStyle(it.el.parentElement).opacity);
    }
    if (!any) return;
    const ac = r.autoClear;
    r.autoClear = false;
    r.clearDepth();
    r.render(this.scene, this.cam);
    r.autoClear = ac;
  }

  dispose() {
    this.items.forEach((i) => { i.mat.dispose(); i.tex?.dispose(); });
    this.geo.dispose();
    this.placeholderTex.dispose();
  }
}
