// The search in PubChem. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
const HOME = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/';
/** A number, or a number after "CID", is PubChem's own number for a compound. */
export const number = (q) => /^(?:cid\s*)?(\d{1,10})$/i.exec(q)?.[1] ?? null;
export const address = (q, kind) => {
  const cid = number(q);
  return `${HOME}${cid ? 'cid/' + cid : 'name/' + encodeURIComponent(q)}/SDF?record_type=${kind}`;
};
/** Asks for the 3D structure, then for the flat one. Returns the text of the file, or throws with a message for the page. */
export async function find(q, get = fetch) {
  let r;
  try {
    r = await get(address(q, '3d'));
    if (r.status === 404) r = await get(address(q, '2d'));
    if (r.ok) return await r.text();
  } catch {
    r = null;
  }
  if (r?.status === 404) throw new Error(`PubChem has no compound called "${q}". Check the spelling.`);
  if (r?.status === 503) throw new Error('PubChem is busy. Wait a few seconds and try again.');
  throw new Error('PubChem could not be reached. Check your connection, or choose a built-in molecule.');
}
