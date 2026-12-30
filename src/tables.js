// Lists of atoms and bonds, sorting and files to take away. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { distance, element } from './molecule.js';
import { neighbours, ringBonds } from './properties.js';

/** Atoms are named by element and place in the file, for example C5. */
export const label = (mol, i) => mol.atoms[i].el + (i + 1);
export const ORDERS = { 1: 'Single', 2: 'Double', 3: 'Triple', 4: 'Aromatic' };

export function atomRows(mol) {
  const next = neighbours(mol);
  return mol.atoms.map((a, i) => ({
    n: i + 1,
    label: label(mol, i),
    element: element(a.el)[0],
    x: a.pos[0],
    y: a.pos[1],
    z: a.pos[2],
    neighbours: next[i].map((k) => label(mol, k.to)).join(' '),
    count: next[i].length,
    charge: mol.charges?.[i] ?? null,
    atoms: [i],
  }));
}
export function bondRows(mol) {
  const ring = ringBonds(mol);
  return mol.bonds.map((b, i) => ({
    n: i + 1,
    label: `${label(mol, b.a)} to ${label(mol, b.b)}`,
    order: b.order,
    kind: ORDERS[b.order] ?? 'Other',
    ring: ring[i] ? 'Yes' : 'No',
    length: distance(mol.atoms[b.a].pos, mol.atoms[b.b].pos),
    atoms: [b.a, b.b],
  }));
}
/** Sorts by a column. Equal rows stay in file order, names are sorted as people count: C2 before C10. */
export function sortRows(rows, key, down = false) {
  const way = down ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = a[key],
      y = b[key];
    return (
      way *
        (typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), 'en', { numeric: true })) || a.n - b.n
    );
  });
}
const cell = (v) => {
  const s = String(v ?? ''),
    safe = typeof v !== 'number' && /^[=+\-@\t]/.test(s) ? `'${s}` : s; // a spreadsheet would run it as a formula
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};
/** columns: [key, heading] pairs. */
export const toCSV = (rows, columns) =>
  [columns.map(([, h]) => cell(h)), ...rows.map((r) => columns.map(([k]) => cell(r[k])))]
    .map((r) => r.join(','))
    .join('\n') + '\n';
/** The XYZ format: number of atoms, a title, then element and position on each line. */
export const toXYZ = (mol, title) =>
  [
    mol.atoms.length,
    String(title).replace(/\s+/g, ' '),
    ...mol.atoms.map((a) => a.el.padEnd(3) + a.pos.map((v) => v.toFixed(4).padStart(11)).join('')),
  ].join('\n') + '\n';
