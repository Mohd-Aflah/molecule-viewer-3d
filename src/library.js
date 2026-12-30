// Built-in molecules, recent searches and share links. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
export const SAMPLES = ['Water', 'Caffeine', 'Aspirin', 'Glucose', 'Ethanol', 'Benzene', 'Dopamine', 'Penicillin G'];
export const slug = (name) => name.toLowerCase().replaceAll(' ', '-');
export const sample = (text) => SAMPLES.find((n) => slug(n) === slug(text.trim()));

/** Newest first, each once whatever its capitals, at most eight. */
export const remember = (list, name) =>
  [name, ...list.filter((n) => n.toLowerCase() !== name.toLowerCase())].slice(0, 8);
/** Reads the list again. Whatever else is stored under that name is ignored. */
export function recall(text) {
  try {
    const list = JSON.parse(text);
    return Array.isArray(list) ? list.filter((n) => typeof n === 'string' && n && n.length <= 120).slice(0, 8) : [];
  } catch {
    return [];
  }
}
/** Only a built-in molecule or a PubChem compound has a link. A file of your own stays on your computer. */
export function shareLink(address, { source, query }) {
  if (source === 'file') return null;
  const u = new URL(address);
  u.search = '';
  u.hash = '';
  u.searchParams.set(source === 'sample' ? 'molecule' : 'compound', source === 'sample' ? slug(query) : query);
  return u.href;
}
/** What a link asks for: { source, query }, or null. */
export function readLink(address) {
  const p = new URL(address).searchParams,
    name = sample(p.get('molecule') ?? '');
  if (name) return { source: 'sample', query: name };
  const query = (p.get('compound') ?? '').trim().slice(0, 120);
  return query ? { source: 'pubchem', query } : null;
}
