import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseSDF } from '../src/molecule.js';
import { SAMPLES, readLink, recall, remember, sample, shareLink, slug } from '../src/library.js';
import { keep, measurement, pick, readAtoms } from '../src/measure.js';
import { address, find, number } from '../src/pubchem.js';
import { atomRows, bondRows, sortRows, toCSV, toXYZ } from '../src/tables.js';

const load = (n) => parseSDF(fs.readFileSync(new URL(`../molecules/${n}.sdf`, import.meta.url), 'utf8')),
  water = load('water');

test('every built-in molecule has its file', () => {
  for (const n of SAMPLES) assert.ok(load(slug(n)).atoms.length, n);
  assert.equal(sample('penicillin-g'), 'Penicillin G');
  assert.equal(sample('../secret'), undefined);
});
test('two, three and four atoms give a distance, an angle and a torsion', () => {
  assert.equal(measurement(water, [0]), null);
  assert.equal(measurement(water, [0, 1]).text, '0.969 Å');
  const a = measurement(water, [1, 0, 2]);
  assert.equal(a.kind, 'Angle');
  assert.equal(a.names, 'H2, O1, H3');
  assert.ok(Math.abs(a.value - 104) < 2);
  // four neighbours on a benzene ring lie in one plane
  const t = measurement(load('benzene'), [1, 0, 2, 4]);
  assert.equal(t.kind, 'Torsion');
  assert.ok(Math.abs(t.value) < 1);
});
test('an angle at two atoms in the same place is not measured', () => {
  const at = (...pos) => ({ el: 'C', pos }),
    mol = { atoms: [at(0, 0, 0), at(0, 0, 0), at(1, 0, 0)] };
  assert.equal(measurement(mol, [0, 1, 2]), null);
  assert.equal(measurement(mol, [0, 2, 1]).text, '0.0°');
});
test('atoms typed by number', () => {
  assert.deepEqual(readAtoms(water, '2 1, 3'), [1, 0, 2]);
  assert.deepEqual(readAtoms(water, 'O1 h2'), [0, 1]);
  assert.throws(() => readAtoms(water, '1 9'), /no atom 9.*1 to 3/);
  assert.throws(() => readAtoms(water, 'C1 2'), /Atom 1 is O1/);
  assert.throws(() => readAtoms(water, '1 1'), /once/);
  assert.throws(() => readAtoms(water, ''), /Type 2, 3 or 4/);
});
test('choosing atoms, and keeping each measurement once', () => {
  assert.deepEqual(pick([1, 2], 2), [1]);
  assert.deepEqual(pick([1, 2, 3, 4], 5), [5]);
  assert.deepEqual(pick([1], null), []);
  const one = keep([], measurement(water, [0, 1]));
  assert.equal(keep(one, measurement(water, [1, 0])), one);
  assert.equal(keep(one, measurement(water, [0, 2])).length, 2);
});
test('tables of atoms and bonds', () => {
  const [o] = atomRows(water);
  assert.deepEqual([o.label, o.element, o.neighbours, o.count], ['O1', 'Oxygen', 'H2 H3', 2]);
  const bonds = bondRows(load('aspirin'));
  assert.equal(bonds.length, 21);
  assert.equal(bonds.filter((b) => b.ring === 'Yes').length, 6);
  assert.equal(bonds.filter((b) => b.kind === 'Double').length, 5);
  for (const b of bonds) assert.ok(b.length > 0.9 && b.length < 1.6, b.label);
});
test('sorting keeps equal rows in order and counts numbers as numbers', () => {
  const rows = [
    { n: 1, a: 'C10', v: 2 },
    { n: 2, a: 'C2', v: 2 },
    { n: 3, a: 'C1', v: -1 },
  ];
  const order = (...x) => sortRows(rows, ...x).map((r) => r.n);
  assert.deepEqual(order('a'), [3, 2, 1]);
  assert.deepEqual(order('v'), [3, 1, 2]);
  assert.deepEqual(order('v', true), [1, 2, 3]);
  assert.deepEqual(
    rows.map((r) => r.n),
    [1, 2, 3],
  );
});
test('CSV and XYZ files', () => {
  assert.equal(
    toCSV(
      [{ a: 'x, "y"', b: -1.5 }, { a: '=1+1' }],
      [
        ['a', 'First'],
        ['b', 'Second'],
      ],
    ),
    'First,Second\n"x, ""y""",-1.5\n\'=1+1,\n',
  );
  const lines = toXYZ(water, 'Two\nlines').split('\n');
  assert.deepEqual(lines.slice(0, 2), ['3', 'Two lines']);
  assert.deepEqual(lines[3].split(/\s+/), ['H', '0.2774', '0.8929', '0.2544']);
});
test('recent searches: newest first, once, eight at most', () => {
  let list = [];
  for (const n of ['a', 'b', 'A', 'c', 'd', 'e', 'f', 'g', 'h', 'i']) list = remember(list, n);
  assert.deepEqual(list, ['i', 'h', 'g', 'f', 'e', 'd', 'c', 'A']);
  assert.deepEqual(recall(JSON.stringify(list)), list);
  for (const bad of [null, '{', '{"a":1}', '[1,"",null]']) assert.deepEqual(recall(bad), []);
});
test('share links open what they were made for, and own files have none', () => {
  const at = 'https://molecules.aflah.xyz/?old=1#atoms';
  for (const m of [
    { source: 'sample', query: 'Penicillin G' },
    { source: 'pubchem', query: 'vitamin b12 & co' },
  ])
    assert.deepEqual(readLink(shareLink(at, m)), m);
  assert.equal(shareLink(at, { source: 'sample', query: 'Water' }), 'https://molecules.aflah.xyz/?molecule=water');
  assert.equal(shareLink(at, { source: 'file', query: 'x.sdf' }), null);
  assert.equal(readLink('https://molecules.aflah.xyz/?molecule=nothing'), null);
});
test('the PubChem search: names, numbers, flat structures and errors', async () => {
  assert.equal(number('CID 2519'), '2519');
  assert.equal(number('2-propanol'), null);
  assert.match(address('2519', '3d'), /\/compound\/cid\/SDF\?cid=2519&record_type=3d$/);
  assert.match(address('a/b?c', '2d'), /\/compound\/name\/SDF\?name=a%2Fb%3Fc&record_type=2d$/);
  const answer = (...status) => {
    const asked = [];
    const get = async (u) => {
      asked.push(u.slice(-2));
      const s = status.shift();
      if (!s) throw new TypeError('offline');
      return { status: s, ok: s === 200, text: async () => 'file' };
    };
    return { get, asked };
  };
  const flat = answer(404, 200);
  assert.equal(await find('x', flat.get), 'file');
  assert.deepEqual(flat.asked, ['3d', '2d']);
  await assert.rejects(find('zzz', answer(404, 404).get), /no compound called "zzz"/);
  await assert.rejects(find('x', answer(503).get), /busy/);
  await assert.rejects(find('x', answer().get), /could not be reached/);
});
