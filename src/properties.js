// What can be counted from a structure. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { distance, element, formula, mass } from './molecule.js';

/** For each atom, the atoms bonded to it: { to, order, bond }. */
export function neighbours(mol) {
  const list = mol.atoms.map(() => []);
  mol.bonds.forEach((b, bond) => {
    list[b.a].push({ to: b.b, order: b.order, bond });
    list[b.b].push({ to: b.a, order: b.order, bond });
  });
  return list;
}

/** The separate pieces of a file, for example the two ions of a salt. */
export function pieces(mol) {
  const next = neighbours(mol),
    piece = new Array(mol.atoms.length).fill(-1);
  let count = 0;
  for (let start = 0; start < piece.length; start++) {
    if (piece[start] >= 0) continue;
    const wait = [start];
    piece[start] = count;
    while (wait.length)
      for (const { to } of next[wait.pop()])
        if (piece[to] < 0) {
          piece[to] = count;
          wait.push(to);
        }
    count++;
  }
  return count;
}

/** Independent rings: how many bonds could be cut before no ring is left. */
export const rings = (mol) => mol.bonds.length - mol.atoms.length + pieces(mol);

/** For each bond, true when it is part of a ring: its two atoms stay connected without it. */
export function ringBonds(mol) {
  const next = neighbours(mol);
  return mol.bonds.map((b, skip) => {
    const seen = new Set([b.a]),
      wait = [b.a];
    while (wait.length)
      for (const { to, bond } of next[wait.pop()]) {
        if (bond === skip || seen.has(to)) continue;
        if (to === b.b) return true;
        seen.add(to);
        wait.push(to);
      }
    return false;
  });
}

const heavy = (mol, i) => mol.atoms[i].el !== 'H';
/** Single bonds outside rings, between two atoms that each hold another atom besides hydrogen. Amide and triple bond ends are left out,
    and so are ends that look the same after a turn: three equal halogens on a carbon, or a nitro group. */
export function rotatable(mol) {
  const next = neighbours(mol),
    ring = ringBonds(mol),
    others = (i) => next[i].filter((n) => heavy(mol, n.to)).length > 1,
    triple = (i) => next[i].some((n) => n.order === 3),
    carbonyl = (i) => mol.atoms[i].el === 'C' && next[i].some((n) => n.order === 2 && mol.atoms[n.to].el === 'O'),
    amide = (a, b) => mol.atoms[a].el === 'N' && carbonyl(b),
    even = (i, from) => {
      const rest = next[i].filter((n) => n.to !== from).map((n) => mol.atoms[n.to].el);
      return mol.atoms[i].el === 'C'
        ? rest.length === 3 && ['F', 'Cl', 'Br', 'I'].includes(rest[0]) && rest.every((x) => x === rest[0])
        : mol.atoms[i].el === 'N' && rest.length === 2 && rest.every((x) => x === 'O') && next[i].some((n) => n.order === 2);
    };
  return mol.bonds.filter(
    ({ a, b, order }, i) =>
      order === 1 &&
      !ring[i] &&
      heavy(mol, a) &&
      heavy(mol, b) &&
      others(a) &&
      others(b) &&
      !triple(a) &&
      !triple(b) &&
      !amide(a, b) &&
      !amide(b, a) &&
      !even(a, b) &&
      !even(b, a),
  ).length;
}

/** Lipinski's own way of counting: every N-H and O-H bond is one donor. */
export const donors = (mol) => {
  const polar = (i) => ['N', 'O'].includes(mol.atoms[i].el);
  return mol.bonds.filter(({ a, b }) => (!heavy(mol, a) && polar(b)) || (!heavy(mol, b) && polar(a))).length;
};
/** Lipinski's own way of counting: every N and O atom is one acceptor. */
export const acceptors = (mol) => mol.atoms.filter((a) => a.el === 'N' || a.el === 'O').length;

/** Carbon always has four bonds. A neutral carbon with fewer means the file leaves its hydrogens out. */
export function lacksHydrogens(mol) {
  const next = neighbours(mol);
  return mol.atoms.some(
    (a, i) => a.el === 'C' && !a.charge && next[i].reduce((s, n) => s + (n.order === 4 ? 1.5 : n.order), 0) < 3.5,
  );
}

/** Share of each element in the mass, largest first. Null when an element's mass is not in the table. */
export function shares(mol) {
  const all = mass(mol.atoms);
  if (Number.isNaN(all)) return null;
  return formula(mol.atoms)
    .map(([el, n]) => ({ el, n, share: (n * element(el)[1]) / all }))
    .sort((a, b) => b.share - a.share);
}

/** Directions of the main axes of a cloud of points, by turning the 3 by 3 spread matrix until it is diagonal (Jacobi). */
function axes(points) {
  const m = [0, 1, 2].map((i) => [0, 1, 2].map((j) => points.reduce((s, p) => s + p[i] * p[j], 0))),
    v = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
  for (let round = 0; round < 60; round++) {
    const [p, q] = [
      [0, 1],
      [0, 2],
      [1, 2],
    ].reduce((x, y) => (Math.abs(m[y[0]][y[1]]) > Math.abs(m[x[0]][x[1]]) ? y : x));
    if (Math.abs(m[p][q]) < 1e-12) break;
    const t = Math.atan2(2 * m[p][q], m[q][q] - m[p][p]) / 2,
      c = Math.cos(t),
      s = Math.sin(t);
    for (let k = 0; k < 3; k++) [m[k][p], m[k][q]] = [c * m[k][p] - s * m[k][q], s * m[k][p] + c * m[k][q]];
    for (let k = 0; k < 3; k++) [m[p][k], m[q][k]] = [c * m[p][k] - s * m[q][k], s * m[p][k] + c * m[q][k]];
    for (let k = 0; k < 3; k++) [v[k][p], v[k][q]] = [c * v[k][p] - s * v[k][q], s * v[k][p] + c * v[k][q]];
  }
  return [0, 1, 2].map((j) => [0, 1, 2].map((k) => v[k][j]));
}
/** Length, width and height along the molecule's own main axes, and the longest distance, between atom centres in angstrom. */
export function size(mol) {
  const p = mol.atoms.map((a) => a.pos),
    centre = [0, 1, 2].map((i) => p.reduce((s, q) => s + q[i], 0) / p.length),
    moved = p.map((q) => q.map((x, i) => x - centre[i]));
  let longest = 0;
  for (let i = 0; i < p.length; i++)
    for (let j = i + 1; j < p.length; j++) longest = Math.max(longest, distance(p[i], p[j]));
  const box = axes(moved)
    .map((axis) => {
      const along = moved.map((q) => q[0] * axis[0] + q[1] * axis[1] + q[2] * axis[2]);
      return Math.max(...along) - Math.min(...along);
    })
    .sort((a, b) => b - a);
  return { longest, box };
}

/** logP, the liking for fat over water, only when the file states it. */
export function logP(mol) {
  const key = ['PUBCHEM_XLOGP3', 'PUBCHEM_XLOGP3_AA'].find((k) => mol.fields?.[k]),
    value = key ? Number(mol.fields[key]) : NaN;
  return Number.isFinite(value) ? value : null;
}

export function properties(mol) {
  const m = mass(mol.atoms);
  return {
    formula: formula(mol.atoms),
    mass: Number.isNaN(m) ? null : m,
    atoms: mol.atoms.length,
    heavy: mol.atoms.filter((a) => a.el !== 'H').length,
    bonds: mol.bonds.length,
    pieces: pieces(mol),
    rings: rings(mol),
    rotatable: rotatable(mol),
    donors: donors(mol),
    acceptors: acceptors(mol),
    charge: mol.atoms.reduce((s, a) => s + (a.charge ?? 0), 0),
    logP: logP(mol),
    size: mol.flat ? null : size(mol),
    lacksHydrogens: lacksHydrogens(mol),
  };
}

/** Lipinski's four limits. `kept` is null where the value is not known. */
export function lipinski(p) {
  const row = (name, limit, value, unit = '') => ({
    name,
    limit,
    value,
    unit,
    kept: value === null ? null : value <= limit,
  });
  const gone = p.lacksHydrogens;
  return [
    row('Mass', 500, gone ? null : p.mass, ' g/mol'),
    row('Hydrogen bond donors', 5, gone ? null : p.donors),
    row('Hydrogen bond acceptors', 10, p.acceptors),
    row('logP', 5, p.logP),
  ];
}
