// Compares the numbers of src/properties.js with those of PubChem on compounds drawn by chance. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
//   node research/check.mjs       the compounds that the rules were corrected on: research/first.json
//   node research/check.mjs 2     new compounds, drawn after the correction: research/second.json
// It asks PubChem for the compounds, which takes about a minute.
import { writeFileSync } from 'node:fs';
import { parseSDF, formula } from '../src/molecule.js';
import { properties } from '../src/properties.js';

const API = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/',
  WANT = 1000,
  RANGE = 200000,
  BATCH = 100;
// A fixed list of numbers that look random, so everyone draws the same compounds
const round = process.argv[2] === '2' ? 2 : 1;
let seed = 2025 + round;
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const drawn = new Set();
while (drawn.size < WANT) drawn.add(1 + Math.floor(random() * RANGE));
const cids = [...drawn],
  ask = async (url) => {
    for (let tries = 0; ; tries++) {
      const r = await fetch(url);
      if (r.ok) return r.text();
      if (r.status === 404 || tries === 3) return null;
      await new Promise((ok) => setTimeout(ok, 2000));
    }
  };
const theirs = new Map(),
  files = [];
for (let i = 0; i < cids.length; i += BATCH) {
  const part = cids.slice(i, i + BATCH).join(',');
  const table = await ask(`${API}${part}/property/MolecularFormula,MolecularWeight,HBondDonorCount,HBondAcceptorCount,RotatableBondCount,HeavyAtomCount,Charge,CovalentUnitCount/JSON`);
  for (const p of JSON.parse(table ?? '{"PropertyTable":{"Properties":[]}}').PropertyTable.Properties) theirs.set(p.CID, p);
  await new Promise((ok) => setTimeout(ok, 400)); // PubChem asks for at most five requests a second
  files.push(...((await ask(`${API}${part}/SDF?record_type=3d`)) ?? '').split(/^\$\$\$\$\r?\n/m).filter((t) => t.trim()));
  await new Promise((ok) => setTimeout(ok, 400));
}
const rows = [],
  unread = [];
for (const text of files) {
  const cid = Number(text.split(/\r?\n/)[0]),
    p = theirs.get(cid);
  if (!p) continue;
  try {
    const mol = parseSDF(text),
      mine = properties(mol),
      polar = new Set();
    for (const { a, b } of mol.bonds)
      for (const [h, x] of [[a, b], [b, a]]) if (mol.atoms[h].el === 'H' && ['N', 'O', 'S'].includes(mol.atoms[x].el)) polar.add(x);
    rows.push({ cid, mine, p, formula: hill(mine.formula), donorAtoms: polar.size });
  } catch (error) {
    unread.push({ cid, error: error.message });
  }
}
function hill(list) {
  const n = Object.fromEntries(list),
    names = Object.keys(n).sort((a, b) => (a < b ? -1 : 1)),
    order = n.C ? ['C', ...(n.H ? ['H'] : []), ...names.filter((x) => x !== 'C' && x !== 'H')] : names;
  return order.map((x) => x + (n[x] > 1 ? n[x] : '')).join('');
}
const sameNumber = (a, b) => (r) => r.mine[a] === r.p[b],
  tests = {
    Formula: (r) => r.formula === r.p.MolecularFormula.replace(/[+-]\d*$/, ''),
    // PubChem rounds the mass, to one place for many compounds, so only the places it shows are compared.
    'Mass, as far as it is shown': (r) => {
      const places = r.p.MolecularWeight.split('.')[1]?.length ?? 0;
      return r.mine.mass !== null && Math.abs(r.mine.mass - Number(r.p.MolecularWeight)) <= 0.6 * 10 ** -places + 0.01;
    },
    'Atoms other than hydrogen': sameNumber('heavy', 'HeavyAtomCount'),
    'Total charge': sameNumber('charge', 'Charge'),
    'Separate parts': sameNumber('pieces', 'CovalentUnitCount'),
    'Hydrogen bond donors': sameNumber('donors', 'HBondDonorCount'),
    'Donors, counted as atoms': (r) => r.donorAtoms === r.p.HBondDonorCount,
    'Hydrogen bond acceptors': sameNumber('acceptors', 'HBondAcceptorCount'),
    'Rotatable bonds': sameNumber('rotatable', 'RotatableBondCount'),
  };
const spread = (mine, their) => {
  const d = rows.map((r) => r.mine[mine] - r.p[their]);
  return { equal: d.filter((x) => x === 0).length, higher: d.filter((x) => x > 0).length, lower: d.filter((x) => x < 0).length, largest: d.reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m), 0) };
};
const rule = (r) => [r.mine.mass > 500, r.mine.donors > 5, r.mine.acceptors > 10].filter(Boolean).length,
  ruleTheirs = (r) => [Number(r.p.MolecularWeight) > 500, r.p.HBondDonorCount > 5, r.p.HBondAcceptorCount > 10].filter(Boolean).length;
const results = {
  drawn: cids.length,
  with3D: rows.length + unread.length,
  unread,
  agree: Object.fromEntries(Object.entries(tests).map(([name, f]) => [name, rows.filter(f).length])),
  donors: spread('donors', 'HBondDonorCount'),
  acceptors: spread('acceptors', 'HBondAcceptorCount'),
  rotatable: spread('rotatable', 'RotatableBondCount'),
  ruleSame: rows.filter((r) => rule(r) === ruleTheirs(r)).length,
  different: Object.fromEntries(Object.entries(tests).map(([name, f]) => [name, rows.filter((r) => !f(r)).slice(0, 12).map((r) => r.cid)])),
};
writeFileSync(new URL(round === 2 ? 'second.json' : 'first.json', import.meta.url), JSON.stringify(results, null, 1) + '\n');
console.log(JSON.stringify(results));
if (process.argv[3])
  for (const r of rows.filter((r) => !tests[process.argv[3]](r)).slice(0, 25)) console.log(r.cid, r.formula, r.p.MolecularFormula, r.mine.mass, r.p.MolecularWeight, r.mine.donors, r.p.HBondDonorCount, r.mine.acceptors, r.p.HBondAcceptorCount, r.mine.rotatable, r.p.RotatableBondCount);
