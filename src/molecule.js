// Molecule parsing and geometry. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
// [name, standard atomic weight, colour, covalent radius (angstrom), van der Waals radius (angstrom)]
export const ELEMENTS = {
  H: ['Hydrogen', 1.008, '#f4f4f1', 0.31, 1.2],
  Li: ['Lithium', 6.94, '#b070d8', 1.28, 1.82],
  B: ['Boron', 10.81, '#f0a890', 0.84, 1.92],
  C: ['Carbon', 12.011, '#3b4246', 0.76, 1.7],
  N: ['Nitrogen', 14.007, '#3f6fe0', 0.71, 1.55],
  O: ['Oxygen', 15.999, '#e23d33', 0.66, 1.52],
  F: ['Fluorine', 18.998, '#8fd14f', 0.57, 1.47],
  Na: ['Sodium', 22.99, '#a565d6', 1.66, 2.27],
  Mg: ['Magnesium', 24.305, '#5f9e3a', 1.41, 1.73],
  Al: ['Aluminium', 26.982, '#b9a3a3', 1.21, 1.84],
  Si: ['Silicon', 28.085, '#d8b48a', 1.11, 2.1],
  P: ['Phosphorus', 30.974, '#f08a24', 1.07, 1.8],
  S: ['Sulfur', 32.06, '#f2cf3a', 1.05, 1.8],
  Cl: ['Chlorine', 35.45, '#3fbf5a', 1.02, 1.75],
  K: ['Potassium', 39.098, '#8b4fc7', 2.03, 2.75],
  Ca: ['Calcium', 40.078, '#6fb36a', 1.76, 2.31],
  Fe: ['Iron', 55.845, '#c96a34', 1.32, 2.04],
  Cu: ['Copper', 63.546, '#c88033', 1.32, 1.4],
  Zn: ['Zinc', 65.38, '#7d80b0', 1.22, 1.39],
  As: ['Arsenic', 74.922, '#bd80e3', 1.19, 1.85],
  Se: ['Selenium', 78.971, '#e0a100', 1.2, 1.9],
  Br: ['Bromine', 79.904, '#9c3b2a', 1.2, 1.85],
  Ag: ['Silver', 107.868, '#a9b1b8', 1.45, 1.72],
  I: ['Iodine', 126.904, '#7a3fa0', 1.39, 1.98],
  Pt: ['Platinum', 195.084, '#8d93a8', 1.36, 1.75],
  Au: ['Gold', 196.967, '#d9b12c', 1.36, 1.66],
  Hg: ['Mercury', 200.592, '#9aa0b8', 1.32, 1.55],
};
export const element = (s) => ELEMENTS[s] ?? [s, NaN, '#d77fb4', 1.2, 2];

/** Older files write the charge of an atom as a code in its line. */
const CODES = { 1: 3, 2: 2, 3: 1, 5: -1, 6: -2, 7: -3 };
/** The named values that can follow a structure in an SDF file, up to the end of the first structure. */
function readFields(lines) {
  const fields = {};
  for (let i = 0; i < lines.length && !lines[i].startsWith('$$$$'); i++) {
    const name = /^>.*<([^>]+)>/.exec(lines[i])?.[1];
    if (!name) continue;
    const value = [];
    while (lines[i + 1]?.trim() && !lines[i + 1].startsWith('$$$$')) value.push(lines[++i].trim());
    fields[name] = value.join('\n');
  }
  return fields;
}
/**
 * PubChem's MMFF94 partial charges: the number of lines, then "atom charge" on each line.
 * Atoms that are not listed have no partial charge. Returns null when the file has none or they do not fit.
 */
export function partialCharges(fields, count) {
  const lines = fields.PUBCHEM_MMFF94_PARTIAL_CHARGES?.split('\n').slice(1);
  if (!lines?.length) return null;
  const charges = new Array(count).fill(0);
  for (const line of lines) {
    const [atom, charge] = line.split(/\s+/).map(Number);
    if (!(atom >= 1 && atom <= count) || !Number.isFinite(charge)) return null;
    charges[atom - 1] = charge;
  }
  return charges;
}
/**
 * Read the first structure of an SDF / MOL V2000 file. `flat` is true for a 2D drawing, whose lengths and angles mean
 * nothing. `charges` holds partial charges when the file has them, `fields` every named value.
 */
export function parseSDF(text) {
  const lines = text.replace(/\r/g, '').split('\n'),
    counts = lines[3] ?? '';
  if (/V3000/.test(counts)) throw new Error('This file uses the V3000 format. Save it as V2000 and try again.');
  const nA = parseInt(counts.slice(0, 3)),
    nB = parseInt(counts.slice(3, 6));
  if (!(nA > 0) || !(nB >= 0) || lines.length < 4 + nA + nB)
    throw new Error('This does not look like an SDF or MOL file.');
  const atoms = lines.slice(4, 4 + nA).map((l) => ({
    el: l.slice(31, 34).trim(),
    pos: [0, 10, 20].map((i) => parseFloat(l.slice(i, i + 10))),
    charge: CODES[parseInt(l.slice(36, 39))] ?? 0,
  }));
  if (atoms.some((a) => !a.el || a.pos.some(Number.isNaN)))
    throw new Error('Some atoms in this file have no valid position.');
  const bonds = lines
    .slice(4 + nA, 4 + nA + nB)
    .map((l) => ({ a: parseInt(l.slice(0, 3)) - 1, b: parseInt(l.slice(3, 6)) - 1, order: parseInt(l.slice(6, 9)) }));
  if (bonds.some((b) => !atoms[b.a] || !atoms[b.b])) throw new Error('A bond in this file points to a missing atom.');
  const rest = lines.slice(4 + nA + nB),
    end = rest.findIndex((l) => l.startsWith('M  END')),
    listed = rest.slice(0, end < 0 ? rest.length : end).filter((l) => l.startsWith('M  CHG'));
  if (listed.length) for (const a of atoms) a.charge = 0; // these lines replace the codes
  for (const l of listed) {
    const n = l.slice(9).trim().split(/\s+/).map(Number);
    for (let i = 0; i + 1 < n.length; i += 2) if (atoms[n[i] - 1]) atoms[n[i] - 1].charge = n[i + 1];
  }
  const fields = readFields(end < 0 ? [] : rest.slice(end + 1)),
    kind = (lines[1] ?? '').slice(20, 22);
  return {
    atoms,
    bonds,
    fields,
    charges: partialCharges(fields, nA),
    flat: kind === '2D' || (kind !== '3D' && nA > 3 && atoms.every((a) => a.pos[2] === 0)),
  };
}
/** Formula in Hill order: carbon, hydrogen, then alphabetical. */
export function formula(atoms) {
  const n = {};
  for (const a of atoms) n[a.el] = (n[a.el] ?? 0) + 1;
  const keys = Object.keys(n).sort((a, b) => a.localeCompare(b));
  if (n.C) keys.sort((a, b) => 'CH'.includes(b) - 'CH'.includes(a) || a.localeCompare(b));
  return keys.map((k) => [k, n[k]]);
}
export const mass = (atoms) => atoms.reduce((s, a) => s + element(a.el)[1], 0);
const sub = (a, b) => a.map((x, i) => x - b[i]),
  dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0),
  len = (a) => Math.hypot(...a);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  DEG = 180 / Math.PI;
export const distance = (a, b) => len(sub(a, b));
export const angle = (a, b, c) => {
  const u = sub(a, b),
    v = sub(c, b);
  return Math.acos(Math.max(-1, Math.min(1, dot(u, v) / len(u) / len(v)))) * DEG;
};
export const torsion = (a, b, c, d) => {
  const b1 = sub(b, a),
    b2 = sub(c, b),
    b3 = sub(d, c),
    n1 = cross(b1, b2),
    n2 = cross(b2, b3);
  return Math.atan2(dot(cross(n1, n2), b2) / len(b2), dot(n1, n2)) * DEG;
};
