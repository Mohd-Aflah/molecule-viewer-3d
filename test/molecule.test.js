import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseSDF, formula, mass, distance, angle, torsion } from '../src/molecule.js';
import { ringBonds } from '../src/properties.js';
const load = (n) => parseSDF(fs.readFileSync(new URL(`../molecules/${n}.sdf`, import.meta.url), 'utf8')),
  text = (m) =>
    formula(m.atoms)
      .map(([e, n]) => e + (n > 1 ? n : ''))
      .join('');
const near = (a, b, t) => assert.ok(Math.abs(a - b) <= t, `${a} is not within ${t} of ${b}`);
test('formula and mass match reference values', () => {
  for (const [n, f, w] of [
    ['water', 'H2O', 18.015],
    ['caffeine', 'C8H10N4O2', 194.19],
    ['aspirin', 'C9H8O4', 180.16],
    ['glucose', 'C6H12O6', 180.16],
    ['ethanol', 'C2H6O', 46.07],
    ['benzene', 'C6H6', 78.11],
    ['dopamine', 'C8H11NO2', 153.18],
    ['penicillin-g', 'C16H18N2O4S', 334.4],
  ]) {
    const m = load(n);
    assert.equal(text(m), f);
    near(mass(m.atoms), w, 0.03);
  }
});
test('water has the right shape', () => {
  const { atoms } = load('water'),
    o = atoms.find((a) => a.el === 'O').pos,
    [h1, h2] = atoms.filter((a) => a.el === 'H').map((a) => a.pos);
  near(distance(o, h1), 0.96, 0.03);
  near(angle(h1, o, h2), 104.5, 2);
});
test('torsion angles', () => {
  near(torsion([1, 0, 0], [0, 0, 0], [0, 1, 0], [-1, 1, 0]), 180, 1e-9);
  near(Math.abs(torsion([1, 0, 0], [0, 0, 0], [0, 1, 0], [0, 1, 1])), 90, 1e-9);
});
test('bad files give a clear error', () => {
  assert.throws(() => parseSDF('hello'), /does not look like/);
  assert.throws(() => parseSDF('\n\n\n  0  0  0 V3000\n'), /V3000/);
});
test('benzene is a regular hexagon and ethanol has the textbook bond lengths', () => {
  const benzene = load('benzene'),
    length = (m, b) => distance(m.atoms[b.a].pos, m.atoms[b.b].pos),
    carbons = benzene.atoms.map((a, i) => i).filter((i) => benzene.atoms[i].el === 'C');
  for (const b of benzene.bonds) near(length(benzene, b), carbons.includes(b.a) && carbons.includes(b.b) ? 1.395 : 1.087, 0.01);
  for (const c of carbons) {
    const [x, y] = benzene.bonds.filter((b) => [b.a, b.b].includes(c)).map((b) => (b.a === c ? b.b : b.a)).filter((i) => carbons.includes(i));
    near(angle(benzene.atoms[x].pos, benzene.atoms[c].pos, benzene.atoms[y].pos), 120, 0.1);
  }
  // Measured in the gas: C-C 1.512, C-O 1.431, O-H 0.971 angstrom
  const ethanol = load('ethanol'),
    bond = (x, y) => length(ethanol, ethanol.bonds.find((b) => [x, y].join() === [ethanol.atoms[b.a].el, ethanol.atoms[b.b].el].sort().join()));
  near(bond('C', 'C'), 1.512, 0.02);
  near(bond('C', 'O'), 1.431, 0.02);
  near(bond('H', 'O'), 0.971, 0.02);
});
test('a torsion is positive when the far atom is turned clockwise, seen along the middle bond', () => {
  const along = (d) => torsion([1, 0, 0], [0, 0, 0], [0, 0, 1], d);
  near(along([0, 1, 1]), 90, 1e-9);
  near(along([0, -1, 1]), -90, 1e-9);
  near(along([1, 0, 1]), 0, 1e-9);
  // named from the other end it is the same turn
  near(torsion([0, 1, 1], [0, 0, 1], [0, 0, 0], [1, 0, 0]), 90, 1e-9);
});
test('the ring of glucose is a chair: its torsions go up and down by about 55 degrees', () => {
  const m = load('glucose'),
    inRing = m.bonds.filter((b, i) => ringBonds(m)[i]),
    ring = [inRing[0].a];
  assert.equal(inRing.length, 6);
  while (ring.length < 6) {
    const at = ring.at(-1),
      other = (b) => (b.a === at ? b.b : b.a);
    ring.push(other(inRing.find((b) => [b.a, b.b].includes(at) && !ring.includes(other(b)))));
  }
  const turns = ring.map((_, k) => torsion(...[0, 1, 2, 3].map((j) => m.atoms[ring[(k + j) % 6]].pos)));
  turns.forEach((t, k) => {
    near(Math.abs(t), 55, 10);
    assert.ok(t * turns[(k + 1) % 6] < 0, 'neighbouring torsions have opposite signs');
  });
});
test('three atoms in one line give 180 degrees, also when rounding puts the cosine past -1', () => {
  assert.equal(angle([1, 2, 3], [2, 4, 6], [3, 6, 9]), 180);
});
test('formulas follow the Hill order: carbon, hydrogen, then by the alphabet, and without carbon all by the alphabet', () => {
  const of = (...els) => formula(els.map((el) => ({ el }))).map(([e, n]) => e + (n > 1 ? n : '')).join('');
  assert.equal(of('H', 'Cl'), 'ClH');
  assert.equal(of('H', 'O', 'S', 'O', 'O', 'O', 'H'), 'H2O4S');
  assert.equal(of('Br', 'C', 'F', 'Cl', 'F', 'H'), 'CHBrClF2');
  assert.equal(of('O', 'Ca', 'C', 'O', 'O'), 'CCaO3');
});
const lines = (...l) => l.join('\n'),
  atom = (el, x, code = 0) => `${x.toFixed(4).padStart(10)}    0.0000    0.0000 ${el.padEnd(3)} 0${String(code).padStart(3)}  0  0  0  0  0  0  0  0  0  0`,
  head = (atoms, bonds) => ['by hand', '  test', '', `${String(atoms).padStart(3)}${String(bonds).padStart(3)}  0  0  0  0  0  0  0  0999 V2000`];
test('whole charges are read from the codes of older files, and M  CHG lines replace them', () => {
  const salt = [...head(2, 0), atom('N', 0, 3), atom('Cl', 3, 5)];
  assert.deepEqual(parseSDF(lines(...salt, 'M  END')).atoms.map((a) => a.charge), [1, -1]);
  assert.deepEqual(parseSDF(lines(...salt, 'M  CHG  1   1   2', 'M  END')).atoms.map((a) => a.charge), [2, 0]);
});
test('damaged files say what is wrong with them', () => {
  assert.throws(() => parseSDF(lines(...head(2, 0), atom('O', 0), '    1.0000    0.00', 'M  END')), /no valid position/);
  assert.throws(() => parseSDF(lines(...head(2, 1), atom('O', 0), atom('H', 1), '  1  9  1  0', 'M  END')), /points to a missing atom/);
  assert.throws(() => parseSDF(lines(...head(5, 4), atom('O', 0), 'M  END')), /does not look like/);
});
test('only the first structure of a file is read, also with the line ends of Windows', () => {
  const one = lines(...head(2, 1), atom('O', 0), atom('H', 1), '  1  2  1  0', 'M  END', '> <NAME>', 'first', '', '$$$$'),
    two = lines(...head(1, 0), atom('Fe', 0), 'M  END', '> <NAME>', 'second', '', '$$$$', ''),
    m = parseSDF(lines(one, two).replaceAll('\n', '\r\n'));
  assert.deepEqual(m.atoms.map((a) => a.el), ['O', 'H']);
  assert.deepEqual(m.bonds, [{ a: 0, b: 1, order: 1 }]);
  assert.equal(m.fields.NAME, 'first');
});
