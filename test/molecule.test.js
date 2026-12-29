import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseSDF, formula, mass, distance, angle, torsion } from '../src/molecule.js';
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
