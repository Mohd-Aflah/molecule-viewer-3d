// Distances, angles and torsions between chosen atoms. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { angle, distance, torsion } from './molecule.js';
import { label } from './tables.js';

const KINDS = { 2: ['Distance', ' Å', 3], 3: ['Angle', '°', 1], 4: ['Torsion', '°', 1] };
/** Two atoms give a distance, three an angle at the second, four a torsion around the middle bond. Null for other numbers. */
export function measurement(mol, picked) {
  const kind = KINDS[picked.length];
  if (!kind) return null;
  const p = picked.map((i) => mol.atoms[i].pos),
    value = [distance, angle, torsion][p.length - 2](...p),
    names = picked.map((i) => label(mol, i)).join(', ');
  if (!Number.isFinite(value)) return null; // two atoms in the same place
  return {
    kind: kind[0],
    atoms: [...picked],
    names,
    value,
    text: value.toFixed(kind[2]) + kind[1],
    unit: kind[1].trim(),
  };
}
/** Reads atom numbers a person typed, for example "1 5, 6" or "O1 C5". Throws with a message that says what is wrong. */
export function readAtoms(mol, text) {
  const words = text.split(/[\s,;]+/).filter(Boolean);
  if (!words.length || words.length > 4) throw new Error('Type 2, 3 or 4 atom numbers, for example 1 5 6.');
  const list = words.map((w) => {
    const [, el, n] = /^([a-z]*)(\d+)$/i.exec(w) ?? [],
      atom = mol.atoms[n - 1];
    if (!atom) throw new Error(`There is no atom ${w}. This molecule has atoms 1 to ${mol.atoms.length}.`);
    if (el && el.toLowerCase() !== atom.el.toLowerCase())
      throw new Error(`Atom ${n} is ${label(mol, n - 1)}, not ${w}.`);
    return n - 1;
  });
  if (new Set(list).size < list.length) throw new Error('Each atom can be used once in a measurement.');
  return list;
}
/** The next choice after an atom is pressed: pressing it again takes it out, a fifth atom starts anew. */
export function pick(picked, i) {
  if (i === null) return [];
  if (picked.includes(i)) return picked.filter((k) => k !== i);
  return picked.length === 4 ? [i] : [...picked, i];
}
/** Adds a measurement to the kept ones, unless the same atoms are there already, also when named from the other end. */
export function keep(list, m) {
  const same = (k) => k.atoms.join() === m.atoms.join() || [...k.atoms].reverse().join() === m.atoms.join();
  return list.some(same) ? list : [...list, m];
}
