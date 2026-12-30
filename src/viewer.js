// One 3D drawing of a molecule. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { element } from './molecule.js';

const UP = new THREE.Vector3(0, 1, 0),
  FOV = 35,
  dark = () => document.documentElement.dataset.theme === 'dark';
/** Carbon and hydrogen change a little with the theme, so that they stand out from the background. */
export const colourOf = (el) =>
  el === 'C' ? (dark() ? '#89949b' : '#3b4246') : el === 'H' && !dark() ? '#ffffff' : element(el)[2];
export const styleOf = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const still = matchMedia('(prefers-reduced-motion: reduce)');

export class MoleculeView {
  #asked = false;
  #last = 0;
  #moved = false;
  #names = new Map();
  #mats = new Map();
  /** Throws when the browser has no WebGL. */
  constructor(canvas, { onPick, onTurn } = {}) {
    this.canvas = canvas;
    this.onTurn = onTurn;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.gl.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 2000);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = !still.matches;
    this.controls.enablePan = false;
    this.controls.autoRotateSpeed = 4;
    this.group = new THREE.Group();
    this.marks = new THREE.Group();
    const light = new THREE.DirectionalLight('#fff', 2.1);
    light.position.set(-3, 5, 4);
    this.camera.add(light);
    this.scene.add(new THREE.HemisphereLight('#fff', '#9aa5a5', 2.1), this.camera, this.group, this.marks);
    this.set(null);
    this.controls.addEventListener('start', () => (this.#moved = true));
    this.controls.addEventListener('change', () => {
      this.draw();
      this.onTurn?.(this);
    });
    new ResizeObserver(() => this.#fit()).observe(canvas.parentElement);
    addEventListener('themechange', () => this.set(this.mol, this.look));
    canvas.addEventListener('keydown', (e) => this.#key(e));
    let down = null;
    canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
    canvas.addEventListener('pointerup', (e) => {
      if (down && onPick && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) onPick(this.#at(e));
      down = null;
    });
    this.#fit();
  }

  /** look: { style, hydrogens, colour(atom index), label(atom index) } */
  set(mol, look = {}) {
    const fresh = mol !== this.mol;
    this.mol = mol;
    this.look = look;
    for (const m of [...this.group.children]) this.group.remove(m);
    this.names = [];
    if (mol) this.#build();
    if (fresh) {
      this.marked = { picked: [], lines: [] };
      if (mol) this.reset();
    }
    this.mark(this.marked);
  }

  shown(i) {
    const { atoms } = this.mol;
    return this.look.hydrogens !== false || atoms[i].el !== 'H' || this.onlyH;
  }

  /** The radius an atom is drawn with. */
  radius(i) {
    const e = element(this.mol.atoms[i].el),
      style = this.look.style ?? 'ball';
    return style === 'space' ? e[4] : style === 'stick' ? 0.16 : style === 'wire' ? 0.05 : 0.2 + e[3] * 0.32;
  }

  #mat(colour) {
    if (!this.#mats.has(colour))
      this.#mats.set(colour, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.42 }));
    return this.#mats.get(colour);
  }

  #build() {
    const { atoms, bonds } = this.mol,
      { style = 'ball', colour = (i) => colourOf(atoms[i].el), label } = this.look,
      fine = atoms.length < 150,
      ball =
        (this.ball ??= {})[fine] ?? (this.ball[fine] = new THREE.SphereGeometry(1, fine ? 40 : 18, fine ? 28 : 12)),
      rod = (this.rod ??= new THREE.CylinderGeometry(1, 1, 1, 16));
    this.onlyH = atoms.every((a) => a.el === 'H');
    const c = new THREE.Vector3();
    atoms.forEach((a) => c.add(new THREE.Vector3(...a.pos)));
    c.divideScalar(atoms.length);
    this.places = atoms.map((a) => new THREE.Vector3(...a.pos).sub(c));
    this.reach = Math.max(...this.places.map((p, i) => p.length() + (element(atoms[i].el)[4] || 1)));
    atoms.forEach((_, i) => {
      if (!this.shown(i)) return;
      const m = new THREE.Mesh(ball, this.#mat(colour(i)));
      m.scale.setScalar(this.radius(i));
      m.position.copy(this.places[i]);
      this.group.add(m);
      const text = label?.(i);
      if (text) this.names.push([this.#text(text), i]);
    });
    this.names.forEach(([s]) => this.group.add(s));
    if (style === 'space') return;
    const joined = atoms.map(() => []);
    for (const b of bonds) {
      joined[b.a].push(b.b);
      joined[b.b].push(b.a);
    }
    for (const b of bonds) {
      if (!this.shown(b.a) || !this.shown(b.b)) continue;
      const p = this.places[b.a],
        q = this.places[b.b],
        dir = q.clone().sub(p),
        long = dir.length();
      if (long < 1e-6) continue;
      dir.normalize();
      const n = style === 'stick' ? 1 : Math.min(3, b.order === 4 ? 2 : b.order),
        beside = [...joined[b.a], ...joined[b.b]].find((k) => k !== b.a && k !== b.b), // double bonds lie in the plane of a neighbour
        side = beside === undefined ? new THREE.Vector3(0.3, 0.5, 0.8) : this.places[beside].clone().sub(p);
      side.addScaledVector(dir, -side.dot(dir));
      if (side.length() < 0.01) side.set(dir.y, -dir.x, 0.01);
      side.normalize();
      const thick = style === 'stick' ? 0.16 : style === 'wire' ? 0.025 : n > 1 ? 0.06 : 0.1;
      for (let k = 0; k < n; k++)
        for (const [i, part] of [
          [b.a, 0.25],
          [b.b, 0.75],
        ]) {
          const m = new THREE.Mesh(rod, this.#mat(colour(i)));
          m.scale.set(thick, long / 2, thick);
          m.position
            .copy(p)
            .lerp(q, part)
            .addScaledVector(side, (k - (n - 1) / 2) * (style === 'wire' ? 0.13 : 0.2));
          m.quaternion.setFromUnitVectors(UP, dir);
          this.group.add(m);
        }
    }
  }

  /** A small text that always faces the reader. Kept, because the same few names come again and again. */
  #text(text, strong = false) {
    const ink = styleOf('--ink'),
      paper = styleOf('--surface'),
      id = [text, strong, ink].join('|');
    if (!this.#names.has(id)) {
      const c = document.createElement('canvas'),
        x = c.getContext('2d'),
        font = `650 44px ${styleOf('--sans') || 'sans-serif'}`;
      x.font = font;
      c.width = Math.ceil(x.measureText(text).width) + 36;
      c.height = 64;
      x.font = font;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = paper;
      x.globalAlpha = strong ? 1 : 0.86;
      x.beginPath();
      x.roundRect(0, 0, c.width, c.height, 14);
      x.fill();
      x.globalAlpha = 1;
      x.fillStyle = ink;
      x.fillText(text, c.width / 2, 35);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      this.#names.set(
        id,
        new THREE.SpriteMaterial({ map, depthTest: !strong, transparent: true, sizeAttenuation: false }),
      );
    }
    const material = this.#names.get(id),
      s = new THREE.Sprite(material),
      { width, height } = material.map.image;
    s.userData.shape = width / height;
    s.userData.strong = strong;
    s.renderOrder = strong ? 3 : 1;
    return s;
  }

  /** Marks atoms and draws measurements: { picked: [atom], lines: [{ atoms, text }] }. */
  mark(marked = { picked: [], lines: [] }) {
    this.marked = marked;
    for (const m of [...this.marks.children]) {
      this.marks.remove(m);
      if (m.isLine) m.geometry.dispose();
    }
    if (!this.mol) return this.draw();
    const brand = styleOf('--brand'),
      halo = (this.halo ??= new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.38, depthWrite: false })),
      line = (this.line ??= new THREE.LineBasicMaterial({ depthTest: false }));
    // the theme colour is a CSS colour of any kind, so a canvas turns it into numbers
    const x = (this.paint ??= new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }));
    x.fillStyle = brand;
    x.fillRect(0, 0, 1, 1);
    const [r, g, b] = x.getImageData(0, 0, 1, 1).data;
    for (const m of [halo, line]) m.color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    marked.picked.forEach((i) => {
      if (!this.shown(i)) return;
      const m = new THREE.Mesh(Object.values(this.ball)[0], halo);
      m.scale.setScalar(Math.max(this.radius(i) * 1.3, 0.24));
      m.position.copy(this.places[i]);
      m.renderOrder = 1;
      this.marks.add(m);
    });
    for (const { atoms, text } of marked.lines) {
      if (!atoms.every((i) => this.shown(i))) continue;
      const p = atoms.map((i) => this.places[i]),
        l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), line);
      l.renderOrder = 2;
      this.marks.add(l);
      if (!text) continue;
      const s = this.#text(text, true);
      s.center.set(0.5, -0.45); // above the line, so that it covers neither the line nor the atoms
      // a distance and a torsion are named at the middle of a bond, an angle at its corner
      s.position.copy(p.length === 3 ? p[1] : p[p.length / 2 - 1].clone().lerp(p[p.length / 2], 0.5));
      this.marks.add(s);
    }
    this.draw();
  }

  /** The atom under the pointer: the nearest one that the line of sight touches. A finger gets a little more room. */
  #at(e) {
    if (!this.mol) return null;
    const box = this.canvas.getBoundingClientRect(),
      ray = new THREE.Raycaster(),
      room = e.pointerType === 'touch' ? 0.45 : 0.24;
    ray.setFromCamera(
      new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2),
      this.camera,
    );
    let best = null,
      near = Infinity;
    this.places.forEach((p, i) => {
      if (!this.shown(i) || ray.ray.distanceToPoint(p) > Math.max(this.radius(i), room)) return;
      const d = p.distanceTo(ray.ray.origin);
      if (d < near) [best, near] = [i, d];
    });
    return best;
  }

  #key(e) {
    const turn = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key];
    if (turn) this.turn(...turn);
    else if (e.key === '+' || e.key === '=') this.zoom(0.85);
    else if (e.key === '-') this.zoom(1 / 0.85);
    else return;
    e.preventDefault();
  }
  turn(side, up) {
    const s = new THREE.Spherical().setFromVector3(this.camera.position);
    s.theta += side;
    s.phi = Math.min(3, Math.max(0.14, s.phi + up));
    this.camera.position.setFromSpherical(s);
    this.controls.update();
  }
  zoom(by) {
    this.#moved = true;
    this.camera.position.multiplyScalar(by).clampLength(2, 1500);
    this.controls.update();
  }

  /** The whole molecule from the front. `scale` can be the reach of a larger molecule, to show both at the same size. */
  reset(scale = this.reach) {
    this.scale = scale;
    this.#moved = false;
    this.#place(new THREE.Vector3(0, 0.14, 1).normalize());
  }
  #place(direction) {
    const far = (this.scale * 0.88) / Math.sin((FOV * Math.PI) / 360) / Math.min(1, this.camera.aspect);
    this.camera.position.copy(direction).multiplyScalar(far);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.draw();
  }
  /** Look from the same side and the same distance as another view. */
  follow(other) {
    if (this.camera.position.distanceTo(other.camera.position) < 1e-5) return;
    this.camera.position.copy(other.camera.position);
    this.controls.update();
    this.draw();
  }

  spin(on) {
    this.controls.autoRotate = on;
    this.#last = 0;
    this.draw();
  }
  get spinning() {
    return this.controls.autoRotate;
  }

  #fit() {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    if (!w || !h) return; // not on the screen
    this.gl.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.mol && !this.#moved) this.#place(this.camera.position.clone().normalize());
    this.#render();
    this.draw();
  }

  /** Draws once, soon. Nothing is drawn while the view is hidden or nothing changes. */
  draw() {
    if (this.#asked) return;
    this.#asked = true;
    requestAnimationFrame((now) => {
      this.#asked = false;
      if (!this.canvas.clientWidth) return;
      const past = this.#last ? Math.min(0.1, (now - this.#last) / 1000) : 0.016;
      this.#last = now;
      this.controls.update(past);
      this.#render();
      if (this.spinning) this.draw();
    });
  }
  #render() {
    // the names stand just in front of their atoms, at the same size at any distance
    const eye = this.camera.position,
      high = this.canvas.clientHeight || 1,
      tall = (px) => ((2 * Math.tan((FOV * Math.PI) / 360)) / high) * px,
      put = (s) => {
        const h = tall(s.userData.strong ? 24 : 18);
        s.scale.set(h * s.userData.shape, h, 1);
      };
    for (const [s, i] of this.names) {
      const p = this.places[i];
      s.position
        .copy(eye)
        .sub(p)
        .setLength(this.radius(i) * 1.08 + 0.05)
        .add(p);
      put(s);
    }
    for (const s of this.marks.children) if (s.isSprite) put(s);
    this.gl.render(this.scene, this.camera);
  }

  /** A picture with a background and the author's name. */
  picture(note) {
    this.#render();
    const from = this.canvas,
      c = document.createElement('canvas'),
      x = c.getContext('2d'),
      s = from.width / (from.clientWidth || from.width);
    c.width = from.width;
    c.height = from.height;
    x.fillStyle = getComputedStyle(from.parentElement).backgroundColor;
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(from, 0, 0);
    x.fillStyle = styleOf('--ink');
    x.font = `${14 * s}px ${styleOf('--sans') || 'sans-serif'}`;
    x.textAlign = 'right';
    x.fillText(note, c.width - 14 * s, c.height - 14 * s, c.width - 28 * s);
    return c.toDataURL('image/png');
  }
}
