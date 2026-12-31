import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseSDF, partialCharges } from '../src/molecule.js';
import { lacksHydrogens, lipinski, logP, pieces, properties, ringBonds, rotatable, shares, size } from '../src/properties.js';
import { chargeColour, reach, signed } from '../src/charges.js';

const load = (n) => parseSDF(fs.readFileSync(new URL(`../molecules/${n}.sdf`, import.meta.url), 'utf8'));
const near = (a, b, t) => assert.ok(Math.abs(a - b) <= t, `${a} is not within ${t} of ${b}`);
/** Writes a small V2000 file: atoms as [element, x, y, z], bonds as [from, to, order]. */
const file = (atoms, bonds, after = '', kind = '3D') =>
  [
    'test',
    `  -OEChem-0101260000${kind}`,
    '',
    `${String(atoms.length).padStart(3)}${String(bonds.length).padStart(3)}  0     0  0  0  0  0  0999 V2000`,
    ...atoms.map(
      ([el, ...p]) =>
        p.map((v) => v.toFixed(4).padStart(10)).join('') + ` ${el.padEnd(3)} 0  0  0  0  0  0  0  0  0  0  0  0`,
    ),
    ...bonds.map((b) => b.map((v) => String(v).padStart(3)).join('') + '  0  0  0  0'),
    after || 'M  END',
  ].join('\n');

// Counted by hand from the drawn formulas. Donors are N-H and O-H bonds, acceptors are N and O atoms.
test('counts match the known structures', () => {
  for (const [name, atoms, heavy, bonds, rings, rotatable, donors, acceptors] of [
    ['water', 3, 1, 2, 0, 0, 2, 1],
    ['ethanol', 9, 3, 8, 0, 0, 1, 1],
    ['benzene', 12, 6, 12, 1, 0, 0, 0],
    ['caffeine', 24, 14, 25, 2, 0, 0, 6],
    ['aspirin', 21, 13, 21, 1, 3, 1, 4],
    ['glucose', 24, 12, 24, 1, 1, 5, 6],
    ['dopamine', 22, 11, 22, 1, 2, 4, 3],
    ['penicillin-g', 41, 23, 43, 3, 4, 2, 6],
  ]) {
    const p = properties(load(name));
    assert.deepEqual(
      [p.atoms, p.heavy, p.bonds, p.rings, p.rotatable, p.donors, p.acceptors, p.pieces, p.charge, p.lacksHydrogens],
      [atoms, heavy, bonds, rings, rotatable, donors, acceptors, 1, 0, false],
      name,
    );
  }
});
test('ring bonds of caffeine: the ten bonds of the fused rings', () => {
  assert.equal(ringBonds(load('caffeine')).filter(Boolean).length, 10); // nine ring atoms, one shared bond
  assert.equal(ringBonds(load('ethanol')).filter(Boolean).length, 0);
});
test('shares of the mass add up, water is 88.8% oxygen', () => {
  const water = shares(load('water'));
  assert.equal(water[0].el, 'O');
  near(water[0].share, 0.8881, 0.0002);
  for (const n of ['aspirin', 'penicillin-g'])
    near(
      shares(load(n)).reduce((s, x) => s + x.share, 0),
      1,
      1e-9,
    );
  assert.equal(shares(parseSDF(file([['Xx', 0, 0, 0]], []))), null);
});
test('size does not depend on how the molecule lies, and benzene is flat', () => {
  const m = load('benzene'),
    s = size(m);
  near(s.box[2], 0, 0.01);
  near(s.longest, 4.96, 0.02); // from one hydrogen to the opposite one
  const c = Math.cos(0.7),
    d = Math.sin(0.7),
    turned = { atoms: m.atoms.map(({ pos: [x, y, z] }) => ({ pos: [c * x - d * z + 3, y - 9, d * x + c * z] })) };
  size(turned).box.forEach((v, i) => near(v, s.box[i], 0.02));
  near(size(turned).longest, s.longest, 1e-9);
  const line = size({ atoms: [{ pos: [0, 0, 0] }, { pos: [1, 1, 1] }] });
  near(line.box[0], Math.sqrt(3), 1e-9);
  assert.equal(size({ atoms: [{ pos: [2, 2, 2] }] }).longest, 0);
});
test("rule of five uses Lipinski's limits and never guesses logP", () => {
  const p = properties(load('penicillin-g')),
    kept = lipinski(p).map((r) => r.kept);
  assert.deepEqual(kept, [true, true, true, null]);
  assert.deepEqual(
    lipinski({ mass: 501, donors: 6, acceptors: 11, logP: 5.1 }).map((r) => r.kept),
    [false, false, false, false],
  );
  assert.deepEqual(
    lipinski({ mass: 500, donors: 5, acceptors: 10, logP: 5 }).map((r) => r.kept),
    [true, true, true, true],
  );
});
test('values named in the file are read: charges and logP', () => {
  const water = [
      ['O', 0, 0, 0],
      ['H', 0.2774, 0.8929, 0.2544],
      ['H', 0.6068, -0.2383, -0.7169],
    ],
    bonds = [
      [1, 2, 1],
      [1, 3, 1],
    ],
    tags =
      'M  END\n> <PUBCHEM_MMFF94_PARTIAL_CHARGES>\n3\n1 -0.86\n2 0.43\n3 0.43\n\n> <PUBCHEM_XLOGP3>\n-0.5\n\n$$$$\n> <LATER>\nno\n';
  const m = parseSDF(file(water, bonds, tags));
  assert.deepEqual(m.charges, [-0.86, 0.43, 0.43]);
  assert.equal(logP(m), -0.5);
  assert.equal(m.fields.LATER, undefined);
  assert.equal(load('water').charges, null);
  assert.equal(logP(load('water')), null);
  assert.equal(partialCharges({ PUBCHEM_MMFF94_PARTIAL_CHARGES: '1\n7 0.1' }, 3), null);
  assert.deepEqual(partialCharges({ PUBCHEM_MMFF94_PARTIAL_CHARGES: '1\n2 0.1' }, 3), [0, 0.1, 0]);
});
test('whole charges and separate ions', () => {
  const salt = parseSDF(
    file(
      [
        ['Na', 0, 0, 0],
        ['Cl', 5, 0, 0],
      ],
      [],
      'M  CHG  2   1   1   2  -1\nM  END',
    ),
  );
  assert.deepEqual(
    salt.atoms.map((a) => a.charge),
    [1, -1],
  );
  assert.equal(pieces(salt), 2);
  assert.equal(properties(salt).charge, 0);
  assert.equal(properties(salt).rings, 0);
});
test('missing hydrogens and flat drawings are noticed', () => {
  const ethane = [
      ['C', 0, 0, 0],
      ['C', 1.5, 0, 0],
      ['O', 2.2, 1.2, 0],
      ['O', 2.2, -1.2, 0],
    ],
    m = parseSDF(
      file(
        ethane,
        [
          [1, 2, 1],
          [2, 3, 2],
          [2, 4, 1],
        ],
        '',
        '2D',
      ),
    );
  assert.equal(lacksHydrogens(m), true);
  assert.equal(m.flat, true);
  assert.equal(properties(m).size, null);
  assert.deepEqual(
    lipinski(properties(m)).map((r) => r.kept),
    [null, null, true, null],
  );
  assert.equal(load('benzene').flat, false);
});
test('amide and triple bond ends do not count as rotatable', () => {
  // N-methylacetamide without hydrogens: C-C(=O)-N-C
  const at = (n) => [n, 0, 0],
    amide = parseSDF(
      file(
        [
          ['C', ...at(0)],
          ['C', ...at(1)],
          ['O', ...at(2)],
          ['N', ...at(3)],
          ['C', ...at(4)],
        ],
        [
          [1, 2, 1],
          [2, 3, 2],
          [2, 4, 1],
          [4, 5, 1],
        ],
      ),
    );
  assert.equal(properties(amide).rotatable, 0);
  const chain = (order) =>
    parseSDF(
      file(
        [0, 1, 2, 3, 4, 5].map((n) => ['C', ...at(n)]),
        [
          [1, 2, 1],
          [2, 3, 1],
          [3, 4, order],
          [4, 5, 1],
          [5, 6, 1],
        ],
      ),
    );
  assert.equal(properties(chain(1)).rotatable, 3); // hexane
  assert.equal(properties(chain(3)).rotatable, 0); // 3-hexyne
});
test('charge colours: grey in the middle, red below, blue above', () => {
  assert.equal(chargeColour(0, 0.8), '#e2e2de');
  assert.equal(chargeColour(-0.8, 0.8), '#c4302b');
  assert.equal(chargeColour(5, 0.8), '#265cbe');
  assert.equal(reach([-0.86, 0.43]), 0.86);
  assert.equal(reach([0, 0]), 0.01);
  assert.deepEqual([signed(-0.861), signed(0.4), signed(-0.001)], ['−0.86', '+0.40', '0.00']);
});

test('bonds to CF3 and nitro groups do not count as rotatable', () => {
  const at = (list) => list.map((el) => ({ el, pos: [0, 0, 0] })),
    join = (list) => list.map(([a, b, order = 1]) => ({ a, b, order }));
  // F3C-CH2-CH2-NO2: only the bond in the middle turns something
  const chain = { atoms: at(['C', 'F', 'F', 'F', 'C', 'C', 'N', 'O', 'O']), bonds: join([[0, 1], [0, 2], [0, 3], [0, 4], [4, 5], [5, 6], [6, 7, 2], [6, 8]]) };
  assert.equal(rotatable(chain), 1);
  // One other halogen makes the turn visible
  chain.atoms[3].el = 'Cl';
  assert.equal(rotatable(chain), 2);
});
test('carbon monoxide, drawn with its charges as PubChem draws it, is not taken for a file without hydrogens', () => {
  const at = (el, charge) => ({ el, charge, pos: [0, 0, 0] }),
    monoxide = { atoms: [at('C', -1), at('O', 1)], bonds: [{ a: 0, b: 1, order: 3 }] };
  assert.equal(lacksHydrogens(monoxide), false);
  // an aromatic bond counts as one and a half: a ring carbon with two of them and no hydrogen is one bond short
  const ring = { atoms: [0, 1, 2, 3, 4, 5].map(() => at('C', 0)), bonds: [0, 1, 2, 3, 4, 5].map((a) => ({ a, b: (a + 1) % 6, order: 4 })) };
  assert.equal(lacksHydrogens(ring), true);
  ring.atoms.push(...ring.atoms.map(() => at('H', 0)));
  ring.bonds.push(...[0, 1, 2, 3, 4, 5].map((a) => ({ a, b: a + 6, order: 1 })));
  assert.equal(lacksHydrogens(ring), false);
});
