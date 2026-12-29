// 3D Molecule Viewer. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { parseSDF, formula, mass, element, distance, angle, torsion } from './molecule.js';
const $ = (id) => document.getElementById(id),
  SAMPLES = ['Water', 'Caffeine', 'Aspirin', 'Glucose', 'Ethanol', 'Benzene', 'Dopamine', 'Penicillin G'];
const renderer = new THREE.WebGLRenderer({
  canvas: $('view'),
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500),
  controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
scene.add(new THREE.HemisphereLight('#fff', '#31766a', 2.4));
const key = new THREE.DirectionalLight('#fff', 2.2);
camera.add(key);
key.position.set(-3, 5, 4);
scene.add(camera);
const group = new THREE.Group();
scene.add(group);
let mol = null,
  title = '',
  picked = [],
  request = 0;
const ball = new THREE.SphereGeometry(1, 40, 28),
  rod = new THREE.CylinderGeometry(1, 1, 1, 20),
  mats = new Map(),
  UP = new THREE.Vector3(0, 1, 0);
const mat = (c) => mats.get(c) ?? mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.32 })).get(c);
function build() {
  group.clear();
  if (!mol) return;
  const style = $('style').value,
    showH = $('h').checked,
    visible = (a) => showH || a.el !== 'H' || mol.atoms.every((x) => x.el === 'H');
  const c = new THREE.Vector3();
  mol.atoms.forEach((a) => c.add(new THREE.Vector3(...a.pos)));
  c.divideScalar(mol.atoms.length);
  mol.center = c;
  mol.atoms.forEach((a, i) => {
    if (!visible(a)) return;
    const e = element(a.el),
      r = style === 'space' ? e[4] : style === 'stick' ? 0.16 : 0.2 + e[3] * 0.32,
      m = new THREE.Mesh(ball, mat(e[2]));
    m.scale.setScalar(r);
    m.position.set(...a.pos).sub(c);
    m.userData.i = i;
    group.add(m);
    if (picked.includes(i)) {
      const halo = new THREE.Mesh(
        ball,
        new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.45, depthWrite: false }),
      );
      halo.scale.setScalar(r * 1.25);
      halo.position.copy(m.position);
      halo.raycast = () => {};
      group.add(halo);
    }
  });
  if (style !== 'space')
    for (const b of mol.bonds) {
      const A = mol.atoms[b.a],
        B = mol.atoms[b.b];
      if (!visible(A) || !visible(B)) continue;
      const p = new THREE.Vector3(...A.pos).sub(c),
        q = new THREE.Vector3(...B.pos).sub(c),
        dir = q.clone().sub(p),
        L = dir.length();
      dir.normalize();
      const n = style === 'stick' ? 1 : Math.min(3, b.order === 4 ? 2 : b.order),
        nb = mol.bonds.find((x) => x !== b && [x.a, x.b].some((k) => k === b.a || k === b.b)); // offset double bonds within the plane of a neighbour
      let side = new THREE.Vector3(0.3, 0.5, 0.8);
      if (nb) {
        const s = [nb.a, nb.b].find((k) => k !== b.a && k !== b.b);
        if (s !== undefined) side = new THREE.Vector3(...mol.atoms[s].pos).sub(c).sub(p);
      }
      side.addScaledVector(dir, -side.dot(dir));
      if (side.length() < 0.01) side.set(dir.y, -dir.x, 0.01);
      side.normalize();
      for (let k = 0; k < n; k++) {
        const off = side.clone().multiplyScalar((k - (n - 1) / 2) * 0.2);
        [
          [A, 0.25],
          [B, 0.75],
        ].forEach(([at, f]) => {
          const m = new THREE.Mesh(rod, mat(element(at.el)[2])),
            w = style === 'stick' ? 0.16 : n > 1 ? 0.06 : 0.1;
          m.scale.set(w, L / 2, w);
          m.position.copy(p).lerp(q, f).add(off);
          m.quaternion.setFromUnitVectors(UP, dir);
          m.raycast = () => {};
          group.add(m);
        });
      }
    }
}
function frame() {
  const r = Math.max(...mol.atoms.map((a) => new THREE.Vector3(...a.pos).distanceTo(mol.center))) + 1.7,
    fit = Math.min(1, camera.aspect);
  camera.position.set(0, r * 0.5, (r / Math.sin((17.5 * Math.PI) / 180) / fit) * 1.02);
  controls.target.set(0, 0, 0);
}
function show(text, name) {
  mol = parseSDF(text);
  title = name;
  picked = [];
  build();
  frame();
  measure();
  $('name').textContent = name;
  $('formula').replaceChildren(
    ...formula(mol.atoms).flatMap(([e, n]) => {
      const s = document.createElement('sub');
      s.textContent = n > 1 ? n : '';
      return [e, s];
    }),
  );
  const m = mass(mol.atoms);
  $('mass').textContent = `${Number.isNaN(m) ? '' : m.toFixed(2) + ' g/mol, '}${mol.atoms.length} atoms`;
  $('legend').replaceChildren(
    ...formula(mol.atoms).map(([e]) => {
      const li = document.createElement('li'),
        i = document.createElement('i');
      i.style.background = element(e)[2];
      li.append(i, element(e)[0]);
      return li;
    }),
  );
  for (const b of $('samples').children) b.setAttribute('aria-pressed', b.textContent === name);
}
function measure() {
  const a = picked.map((i) => mol.atoms[i]),
    p = a.map((x) => x.pos),
    n = a.map((x) => x.el).join('–');
  $('measure').textContent = [
    'Click atoms to measure',
    `${element(a[0]?.el)[0]} selected. Click another atom for the distance.`,
    `${n} distance: ${p[1] && distance(p[0], p[1]).toFixed(3)} Å`,
    `${n} angle: ${p[2] && angle(p[0], p[1], p[2]).toFixed(1)}°`,
    `${n} torsion: ${p[3] && torsion(...p).toFixed(1)}°`,
  ][p.length];
}
async function sample(n) {
  const id = ++request;
  try {
    const r = await fetch(`molecules/${n.toLowerCase().replace(' ', '-')}.sdf`);
    if (!r.ok) throw 0;
    const t = await r.text();
    if (id === request) {
      $('msg').textContent = '';
      show(t, n);
    }
  } catch {
    $('msg').textContent = `${n} could not be loaded. Reload the page and try again.`;
  }
}
$('samples').append(
  ...SAMPLES.map((n) => {
    const b = document.createElement('button');
    b.textContent = n;
    b.type = 'button';
    b.onclick = () => sample(n);
    return b;
  }),
);
$('find').onsubmit = async (e) => {
  e.preventDefault();
  const q = $('q').value.trim(),
    id = ++request;
  if (!q) return;
  $('msg').textContent = `Looking up ${q}…`;
  const url = (d) =>
    `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(q)}/SDF?record_type=${d}`;
  try {
    let flat = false,
      r = await fetch(url('3d'));
    if (r.status === 404) {
      r = await fetch(url('2d'));
      flat = true;
    }
    if (id !== request) return;
    if (r.status === 404) return ($('msg').textContent = `PubChem has no compound called "${q}". Check the spelling.`);
    if (!r.ok) throw 0;
    const t = await r.text();
    if (id !== request) return;
    show(t, q[0].toUpperCase() + q.slice(1));
    $('msg').textContent = flat ? 'Only a flat 2D structure exists for this one.' : '';
  } catch {
    if (id === request)
      $('msg').textContent = 'PubChem could not be reached. Check your connection, or pick a molecule below.';
  }
};
$('file').onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  request++;
  try {
    show(await f.text(), f.name.replace(/\.(sdf|mol)$/i, ''));
    $('msg').textContent = '';
  } catch (err) {
    $('msg').textContent = err.message;
  }
  e.target.value = '';
};
$('style').onchange = $('h').onchange = () => {
  if (!$('h').checked) picked = picked.filter((i) => mol.atoms[i].el !== 'H');
  build();
  measure();
};
$('save').onclick = () => {
  // exported pictures carry the watermark
  const g = renderer.domElement,
    c = document.createElement('canvas');
  c.width = g.width;
  c.height = g.height;
  const x = c.getContext('2d'),
    s = g.width / innerWidth;
  x.fillStyle = '#1d5a50';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(g, 0, 0);
  x.fillStyle = '#d9efe6';
  x.font = `${15 * s}px sans-serif`;
  x.textAlign = 'right';
  x.fillText('© Mohammed Aflah, support@aflah.xyz', c.width - 16 * s, c.height - 16 * s);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `${title || 'molecule'}.png`;
  a.click();
};
const ray = new THREE.Raycaster();
let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down || !mol || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
  const hit = ray.intersectObjects(group.children)[0]?.object.userData.i;
  if (hit === undefined) picked = [];
  else if (picked.includes(hit)) picked = picked.filter((i) => i !== hit);
  else picked = picked.length === 4 ? [hit] : [...picked, hit];
  build();
  measure();
});
function resize() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.setViewOffset(w, h, w > 900 ? -w * 0.08 : 0, w > 900 ? 25 : 0, w, h);
  camera.updateProjectionMatrix();
  if (mol) frame();
}
addEventListener('resize', resize);
resize();
let last = 0;
renderer.setAnimationLoop((t) => {
  if ($('spin').checked) group.rotation.y += Math.min(0.05, (t - last) / 1000) * 0.6;
  last = t;
  controls.update();
  renderer.render(scene, camera);
});
await sample('Caffeine');
