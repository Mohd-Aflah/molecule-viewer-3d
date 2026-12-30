// 3D Molecule Viewer: the page. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { parseSDF, element, formula } from './molecule.js';
import { chargeColour, reach, signed } from './charges.js';
import { SAMPLES, readLink, recall, remember, sample, shareLink, slug } from './library.js';
import { keep, measurement, pick, readAtoms } from './measure.js';
import { lipinski, properties, shares } from './properties.js';
import { find, number } from './pubchem.js';
import { atomRows, bondRows, label, sortRows, toCSV, toXYZ } from './tables.js';
import { MoleculeView, colourOf, styleOf } from './viewer.js';

const $ = (id) => document.getElementById(id),
  MARK = '© Mohammed Aflah, support@aflah.xyz',
  store = {
    get: (where, key) => {
      try {
        return window[where].getItem(key);
      } catch {
        return null; // the browser keeps nothing for this page
      }
    },
    set: (where, key, value) => {
      try {
        window[where].setItem(key, value);
      } catch {
        // nothing is kept then, and everything else still works
      }
    },
  },
  /** el('td', { className: 'num' }, 'text', node, ...) */
  el = (tag, set = {}, ...inside) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(set)) k.includes('-') ? e.setAttribute(k, v) : (e[k] = v);
    e.append(...inside.filter((x) => x !== null && x !== undefined));
    return e;
  },
  tell = (id, text, bad = false) => {
    $(id).textContent = text;
    $(id).hidden = !text;
    if (id === 'msg') $(id).className = bad ? 'note bad' : 'note';
  },
  save = (name, content, type = 'text/plain') => {
    const href = content.startsWith('data:') ? content : URL.createObjectURL(new Blob([content], { type }));
    el('a', { href, download: name }).click();
    if (!content.startsWith('data:')) setTimeout(() => URL.revokeObjectURL(href), 10_000);
  },
  formulaNodes = (parts) => parts.flatMap(([e, n]) => (n > 1 ? [e, el('sub', {}, String(n))] : [e]));

/** Every molecule opened in this visit: key to { key, name, source, query, text, mol, kept }. */
const opened = new Map();
let now = null,
  picked = [],
  job = 0,
  recent = recall(store.get('localStorage', 'recent-molecules'));

/** A 3D view in its frame, or null with a message in the frame when the browser cannot draw. */
function stage(box, options) {
  try {
    return new MoleculeView(box.querySelector('canvas'), options);
  } catch {
    box.replaceChildren(
      el(
        'p',
        {},
        'The 3D view needs WebGL, which is turned off or missing in this browser. Turn on hardware acceleration or try another browser. The tables on the other pages still work.',
      ),
    );
    return null;
  }
}

// Structure
const main = stage($('stage'), {
  onPick: (i) => {
    picked = pick(picked, i);
    tell('wrong', '');
    measure();
  },
});

function look() {
  const { mol } = now,
    byCharge = $('colour').value === 'charge' && mol.charges,
    max = mol.charges && reach(mol.charges),
    names = {
      element: (i) => mol.atoms[i].el,
      number: (i) => label(mol, i),
      charge: mol.charges && ((i) => signed(mol.charges[i])),
    };
  return {
    style: $('style').value,
    hydrogens: $('h').checked,
    colour: byCharge ? (i) => chargeColour(mol.charges[i], max) : undefined,
    // the colour of a charge never stands alone: its number is always beside it
    label: byCharge ? names.charge : names[$('labels').value],
  };
}
function legend() {
  const { mol } = now,
    wants = $('colour').value === 'charge',
    key = (colour, text) => {
      const i = el('i');
      i.style.background = colour;
      return el('li', {}, i, text);
    };
  if ((wants || $('labels').value === 'charge') && !mol.charges)
    return $('legend').replaceChildren(
      el(
        'p',
        { className: 'note' },
        'This file holds no partial charges, so elements are shown. The built-in files leave them out. Search the compound in PubChem: its 3D files hold them.',
      ),
    );
  if (!wants)
    return $('legend').replaceChildren(
      el(
        'ul',
        { className: 'keys' },
        ...formula(mol.atoms).map(([e, n]) => key(colourOf(e), `${element(e)[0]}, ${n}`)),
      ),
    );
  const max = reach(mol.charges);
  $('legend').replaceChildren(
    el(
      'ul',
      { className: 'keys' },
      ...[-1, -0.5, 0, 0.5, 1].map((t) => key(chargeColour(t * max, max), signed(t * max))),
    ),
    el(
      'p',
      { className: 'quiet small' },
      'Partial charge in units of the charge of one proton, computed by PubChem with the MMFF94 force field. Red atoms attract electrons and are slightly negative, blue atoms are slightly positive. The number on each atom says the same.',
    ),
  );
}
function draw() {
  if (!now) return;
  main?.set(now.mol, look());
  legend();
  measure();
}
function measure() {
  const { mol, kept } = now,
    m = measurement(mol, picked),
    names = picked.map((i) => label(mol, i)).join(', ');
  $('measure').replaceChildren(
    ...(m
      ? [el('b', {}, m.text), ` ${m.kind.toLowerCase()} of ${m.names}`]
      : [
          picked.length === 1
            ? `${names} chosen. Press another atom for the distance.`
            : picked.length
              ? `${names} are in the same place, so there is nothing to measure.`
              : 'Press 2 atoms for a distance, 3 for an angle, 4 for a torsion.',
        ]),
  );
  $('keep').disabled = !m;
  $('clear').disabled = !picked.length;
  main?.mark({ picked, lines: m ? [...kept.filter((k) => k.names !== m.names), m] : kept });
  $('kept').replaceChildren(
    ...(kept.length
      ? [
          el(
            'div',
            { className: 'scroll' },
            el(
              'table',
              {},
              el(
                'thead',
                {},
                el('tr', {}, ...['Kept', 'Atoms', 'Value', 'Remove'].map((t) => el('th', { scope: 'col' }, t))),
              ),
              el(
                'tbody',
                {},
                ...kept.map((k) =>
                  el(
                    'tr',
                    {},
                    el('td', {}, k.kind),
                    el('td', {}, k.names),
                    el('td', {}, k.text),
                    el(
                      'td',
                      {},
                      el(
                        'button',
                        {
                          type: 'button',
                          className: 'plain',
                          'aria-label': `Remove ${k.kind.toLowerCase()} of ${k.names}`,
                          onclick: () => {
                            now.kept = now.kept.filter((x) => x !== k);
                            measure();
                          },
                        },
                        'Remove',
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
          el(
            'button',
            {
              type: 'button',
              onclick: () =>
                save(
                  `${slug(now.name)}-measurements.csv`,
                  toCSV(
                    now.kept.map((k) => ({ ...k, molecule: now.name, value: Number(k.value.toFixed(4)) })),
                    [
                      ['molecule', 'Molecule'],
                      ['kind', 'Kind'],
                      ['names', 'Atoms'],
                      ['value', 'Value'],
                      ['unit', 'Unit'],
                    ],
                  ),
                  'text/csv',
                ),
            },
            'Save the list as CSV',
          ),
        ]
      : []),
  );
}

/** Reads a file and keeps it for this visit. Throws with a message when it cannot be read. */
function admit(text, name, source, query) {
  const key = `${source}:${slug(query)}`,
    entry = { key, name, source, query, text, mol: parseSDF(text), kept: opened.get(key)?.kept ?? [] };
  opened.set(key, entry);
  return entry;
}
function show(entry) {
  now = entry;
  picked = [];
  const p = properties(entry.mol);
  $('name').textContent = entry.name;
  $('summary').replaceChildren(
    ...formulaNodes(p.formula),
    `${p.mass === null ? '' : `, ${p.mass.toFixed(2)} g/mol`}, ${p.atoms} atoms, ${p.bonds} bonds`,
  );
  $('flat').hidden = !entry.mol.flat;
  for (const b of $('samples').children)
    b.setAttribute('aria-pressed', String(entry.source === 'sample' && b.textContent === entry.name));
  tell('done', '');
  tell('wrong', '');
  store.set('sessionStorage', 'molecule', JSON.stringify([entry.text, entry.name, entry.source, entry.query]));
  draw();
  lists();
  showProperties();
  showRows();
}
async function getSample(name) {
  const have = opened.get(`sample:${slug(name)}`);
  if (have) return have;
  const r = await fetch(new URL(`../molecules/${slug(name)}.sdf`, import.meta.url)).catch(() => null);
  if (!r?.ok) throw new Error(`${name} could not be loaded. Check your connection and try again.`);
  return admit(await r.text(), name, 'sample', name);
}
/** Opens a molecule. Only the last request counts, so a slow answer never replaces a newer choice. */
async function openMolecule(work, wait) {
  const id = ++job;
  if (wait) tell('msg', wait);
  try {
    const entry = await work();
    if (id !== job) return false;
    tell('msg', '');
    show(entry);
    return true;
  } catch (e) {
    if (id === job) tell('msg', e.message, true);
    return false;
  }
}
const openSample = (name) => openMolecule(() => getSample(name));
async function search(q) {
  const cid = number(q),
    name = cid ? `PubChem compound ${cid}` : q[0].toUpperCase() + q.slice(1);
  if (
    await openMolecule(
      async () => opened.get(`pubchem:${slug(q)}`) ?? admit(await find(q), name, 'pubchem', q),
      `Looking up ${q} in PubChem`,
    )
  ) {
    recent = remember(recent, q);
    store.set('localStorage', 'recent-molecules', JSON.stringify(recent));
    showRecent();
  }
}
function openFile(file) {
  if (!file) return;
  return openMolecule(async () => {
    if (file.size > 5_000_000) throw new Error('This file is larger than 5 MB, which is too much for one molecule.');
    return admit(await file.text(), file.name.replace(/\.(sdf|mol)$/i, ''), 'file', file.name);
  });
}
function showRecent() {
  $('recent').hidden = !recent.length;
  $('recent').replaceChildren(
    el('span', { className: 'quiet small' }, 'Recent searches'),
    ...recent.map((q) => el('button', { type: 'button', onclick: () => search(q) }, q)),
    el(
      'button',
      {
        type: 'button',
        className: 'plain',
        onclick: () => {
          recent = [];
          store.set('localStorage', 'recent-molecules', '[]');
          showRecent();
          $('q').focus();
        },
      },
      'Clear the list',
    ),
  );
}

$('samples').append(
  ...SAMPLES.map((n) => el('button', { type: 'button', onclick: () => openSample(n), 'aria-pressed': 'false' }, n)),
);
$('find').onsubmit = (e) => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (q) void search(q);
};
$('open').onclick = () => $('file').click();
$('file').onchange = async (e) => {
  await openFile(e.target.files[0]);
  e.target.value = '';
};
addEventListener('dragover', (e) => {
  if (!e.dataTransfer?.types.includes('Files')) return;
  e.preventDefault();
  $('stage').classList.add('over');
});
addEventListener('dragleave', (e) => !e.relatedTarget && $('stage').classList.remove('over'));
addEventListener('drop', (e) => {
  if (!e.dataTransfer?.files.length) return;
  e.preventDefault();
  $('stage').classList.remove('over');
  void openFile(e.dataTransfer.files[0]);
  location.hash = 'structure';
});
$('style').onchange = $('colour').onchange = $('labels').onchange = draw;
$('h').onchange = () => {
  if (!$('h').checked) picked = picked.filter((i) => now.mol.atoms[i].el !== 'H');
  draw();
};
$('near').onclick = () => main?.zoom(0.8);
$('far').onclick = () => main?.zoom(1.25);
$('reset').onclick = () => main?.reset();
$('spin').onclick = () => {
  const on = $('spin').getAttribute('aria-pressed') !== 'true';
  $('spin').setAttribute('aria-pressed', String(on));
  main?.spin(on);
};
$('save').onclick = () => main && now && save(`${slug(now.name)}.png`, main.picture(MARK));
$('share').onclick = async () => {
  const link = now && shareLink(location.href, now);
  if (!link) return tell('done', 'This molecule came from your own file, so there is no link to it.');
  try {
    await navigator.clipboard.writeText(link);
    tell('done', `Copied: ${link}`);
  } catch {
    tell('done', `Copy this link: ${link}`);
  }
};
$('by').onsubmit = (e) => {
  e.preventDefault();
  try {
    picked = readAtoms(now.mol, $('numbers').value);
    if (picked.some((i) => now.mol.atoms[i].el === 'H') && !$('h').checked) {
      $('h').checked = true;
      draw();
    }
    tell('wrong', '');
    measure();
  } catch (err) {
    tell('wrong', err.message);
  }
};
$('keep').onclick = () => {
  now.kept = keep(now.kept, measurement(now.mol, picked));
  picked = [];
  measure();
};
$('clear').onclick = () => {
  picked = [];
  measure();
};

// Properties
const MEANING = [
  ['atoms', 'Atoms', 'All atoms in the file, with hydrogens.'],
  ['heavy', 'Atoms other than hydrogen', 'Often called heavy atoms.'],
  ['bonds', 'Bonds', 'Pairs of bonded atoms. A double or triple bond counts once.'],
  ['rings', 'Rings', 'Independent rings: how many bonds would have to be cut until no ring is left.'],
  [
    'rotatable',
    'Rotatable bonds',
    'Single bonds outside rings that can turn freely. Both atoms must hold another atom besides hydrogen. Bonds from nitrogen to C=O are left out, as they hardly turn, and so are bonds beside a triple bond and to groups that look the same after a turn, such as CF₃.',
  ],
  ['donors', 'Hydrogen bond donors', "Hydrogens bonded to nitrogen or oxygen, which is Lipinski's way of counting."],
  [
    'acceptors',
    'Hydrogen bond acceptors',
    "All nitrogen and oxygen atoms, again Lipinski's way. PubChem uses narrower rules and can give a smaller number.",
  ],
  ['pieces', 'Separate parts', 'Groups of atoms with no bond between them, for example the two ions of a salt.'],
  ['charge', 'Total charge', 'The sum of the whole charges written in the file.'],
];
const fixed = (v, digits) => (v === null ? 'Not known' : v.toFixed(digits));
function showProperties() {
  const { mol } = now,
    p = properties(mol),
    part = shares(mol),
    fact = (name, ...value) => el('div', {}, el('dt', {}, name), el('dd', {}, ...value));
  $('warnings').replaceChildren(
    ...[
      p.lacksHydrogens &&
        'This file leaves hydrogens out. The formula, mass, shares and donors below are counted from what the file holds, so they are too low.',
      mol.flat && 'This file holds a flat drawing, so the size of the molecule is not known.',
      p.mass === null && 'The mass is not known, because this site has no atomic weight for one of the elements.',
    ]
      .filter(Boolean)
      .map((t) => el('p', { className: 'note warn' }, t)),
  );
  $('facts').replaceChildren(
    fact('Formula', ...formulaNodes(p.formula)),
    fact('Mass', p.mass === null ? 'Not known' : p.mass.toFixed(2), p.mass === null ? null : el('small', {}, ' g/mol')),
    fact('Longest distance', p.size ? p.size.longest.toFixed(1) : 'Not known', p.size ? el('small', {}, ' Å') : null),
    fact('Rings', String(p.rings)),
  );
  const row = (name, value, meaning) =>
    el('tr', {}, el('th', { scope: 'row' }, name, el('span', {}, meaning)), el('td', { className: 'num' }, value));
  $('counts').replaceChildren(
    ...MEANING.map(([k, name, text]) =>
      row(name, k === 'charge' && p.charge ? signed(p.charge, 0) : String(p[k]), text),
    ),
    row(
      'Length, width, height',
      p.size ? p.size.box.map((v) => v.toFixed(1)).join(' × ') + ' Å' : 'Not known',
      'Along the main directions of the molecule, from atom centre to atom centre. In this one shape: a real molecule bends and turns.',
    ),
  );
  $('shares').replaceChildren(
    part
      ? el(
          'table',
          {},
          el(
            'thead',
            {},
            el(
              'tr',
              {},
              ...['Element', 'Atoms', 'Share'].map((t, i) => el('th', { scope: 'col', className: i ? 'num' : '' }, t)),
            ),
          ),
          el(
            'tbody',
            {},
            ...part.map(({ el: e, n, share }) => {
              const b = el('b');
              b.style.width = `${share * 100}%`;
              return el(
                'tr',
                {},
                el('th', { scope: 'row' }, element(e)[0], el('span', { className: 'bar', 'aria-hidden': 'true' }, b)),
                el('td', { className: 'num' }, String(n)),
                el('td', { className: 'num' }, `${(share * 100).toFixed(1)}%`),
              );
            }),
          ),
        )
      : el('p', {}, 'Not known, because the mass of one element is missing.'),
  );
  const rule = lipinski(p),
    known = rule.filter((r) => r.kept !== null),
    broken = known.filter((r) => !r.kept),
    open = rule.filter((r) => r.kept === null).map((r) => r.name);
  $('verdict').textContent =
    `${known.length - broken.length} of the ${known.length} limits that can be checked are kept.${open.length ? ` Not known from this file: ${open.join(', ')}.` : ''}`;
  $('rule').replaceChildren(
    ...rule.map((r) =>
      el(
        'tr',
        {},
        el('th', { scope: 'row' }, `${r.name}, at most ${r.limit}${r.unit}`),
        el(
          'td',
          { className: 'num' },
          r.value === null ? 'Not known' : r.name === 'Mass' ? r.value.toFixed(1) : String(r.value),
        ),
        el(
          'td',
          {},
          el(
            'span',
            { className: `status ${r.kept === null ? '' : r.kept ? 'good' : 'warn'}` },
            r.kept === null ? 'Not checked' : r.kept ? 'Kept' : 'Over the limit',
          ),
        ),
      ),
    ),
  );
}

// Atoms and bonds
const small = stage($('small'), {
  onPick: (i) => {
    if (table === 'atoms') chooseRow(i === null ? null : i + 1, true);
  },
});
const COLUMNS = {
  atoms: [
    ['label', 'Atom'],
    ['element', 'Element'],
    ['x', 'x', 4],
    ['y', 'y', 4],
    ['z', 'z', 4],
    ['neighbours', 'Bonded to'],
  ],
  bonds: [
    ['label', 'Bond'],
    ['kind', 'Kind'],
    ['length', 'Length', 3],
    ['ring', 'In a ring'],
  ],
};
let table = 'atoms',
  sorted = { key: 'n', down: false },
  row = null;
const columns = () =>
    table === 'atoms' && now.mol.charges ? [...COLUMNS.atoms, ['charge', 'Partial charge', 2]] : COLUMNS[table],
  rows = () => sortRows(table === 'atoms' ? atomRows(now.mol) : bondRows(now.mol), sorted.key, sorted.down);
function showRows(keepRow = false) {
  if (!keepRow) row = null;
  const heads = columns().map(([key, text, digits]) => {
      // the first column names each row by its number, so it sorts in the order of the file
      const by = key === 'label' ? 'n' : key,
        on = sorted.key === by;
      return el(
        'th',
        {
          scope: 'col',
          className: digits ? 'num' : '',
          'aria-sort': on ? (sorted.down ? 'descending' : 'ascending') : 'none',
        },
        el(
          'button',
          {
            type: 'button',
            className: 'plain',
            onclick: () => {
              sorted = { key: by, down: on && !sorted.down };
              showRows(true);
              $('rows').querySelector(`[aria-sort]:not([aria-sort="none"]) button`)?.focus();
            },
          },
          text + (on ? (sorted.down ? ' ↓' : ' ↑') : ''),
        ),
      );
    }),
    list = rows();
  $('rows').replaceChildren(
    el('thead', {}, el('tr', {}, ...heads)),
    el(
      'tbody',
      {},
      ...list.map((r) => {
        const tr = el(
          'tr',
          { onclick: () => chooseRow(row === r.n ? null : r.n) },
          ...columns().map(([key, , digits], i) =>
            i
              ? el('td', { className: digits ? 'num' : '' }, digits ? r[key].toFixed(digits) : r[key])
              : el(
                  'th',
                  { scope: 'row' },
                  el('button', { type: 'button', className: 'plain', 'aria-pressed': 'false' }, r[key]),
                ),
          ),
        );
        tr.dataset.n = r.n;
        return tr;
      }),
      ...(list.length ? [] : [el('tr', {}, el('td', { colSpan: 6 }, 'This molecule has no bonds in its file.'))]),
    ),
  );
  small?.set(now.mol, { style: 'ball' });
  chooseRow(row);
}
function chooseRow(n, scroll = false) {
  row = n;
  let on = null;
  for (const tr of $('rows').tBodies[0].rows) {
    const me = n !== null && Number(tr.dataset.n) === n;
    tr.classList.toggle('on', me);
    tr.querySelector('button')?.setAttribute('aria-pressed', String(me));
    if (me) on = tr;
  }
  if (scroll) on?.scrollIntoView({ block: 'nearest' });
  const r = n === null ? null : rows().find((x) => x.n === n);
  small?.mark({
    picked: r?.atoms ?? [],
    lines: r?.length ? [{ atoms: r.atoms }] : [], // its length stands below the picture
  });
  $('chosen').textContent = !r
    ? 'Nothing chosen. Choose a row, or press an atom here.'
    : table === 'atoms'
      ? `${r.label} is ${r.element.toLowerCase()}, bonded to ${r.neighbours || 'nothing'}.`
      : `${r.label}: ${r.kind.toLowerCase()} bond, ${r.length.toFixed(3)} Å.`;
}
for (const b of document.querySelectorAll('[data-table]'))
  b.onclick = () => {
    table = b.dataset.table;
    sorted = { key: 'n', down: false };
    for (const o of document.querySelectorAll('[data-table]')) o.setAttribute('aria-pressed', String(o === b));
    showRows();
  };
$('csv').onclick = () =>
  save(
    `${slug(now.name)}-${table}.csv`,
    toCSV(
      rows().map((r) => (r.length ? { ...r, length: Number(r.length.toFixed(4)) } : r)),
      columns(),
    ),
    'text/csv',
  );
$('xyz').onclick = () => save(`${slug(now.name)}.xyz`, toXYZ(now.mol, now.name));

// Compare
const boxes = [...document.querySelectorAll('.pair .stage')],
  pair = [];
boxes.forEach((box, k) =>
  pair.push(
    stage(box, { onTurn: (v) => location.hash === '#compare' && !pair[1 - k]?.spinning && pair[1 - k]?.follow(v) }),
  ),
);
const sides = [$('first'), $('second')];
let versus = 0;
async function compare() {
  const id = ++versus;
  try {
    const two = await Promise.all(sides.map((s) => opened.get(s.value) ?? getSample(sample(s.value.split(':')[1]))));
    if (id !== versus) return;
    tell('trouble', '');
    two.forEach((e, k) => pair[k]?.set(e.mol, { style: 'ball' }));
    level();
    const [a, b] = two.map((e) => properties(e.mol)),
      line = (name, x, y, difference = '') =>
        el(
          'tr',
          {},
          el('th', { scope: 'row' }, name),
          ...[x, y, difference].map((v) => el('td', { className: 'num' }, ...[v].flat())),
        ),
      numbers = (name, x, y, digits) =>
        line(
          name,
          fixed(x, digits),
          fixed(y, digits),
          x === null || y === null ? '' : Math.abs(y - x) < 10 ** -digits / 2 ? 'Same' : signed(y - x, digits),
        ),
      box = (p) => (p.size ? p.size.box.map((v) => v.toFixed(1)).join(' × ') : 'Not known');
    $('versus').replaceChildren(
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          ...['Property', two[0].name, two[1].name, 'Difference'].map((t, i) =>
            el('th', { scope: 'col', className: i ? 'num' : '' }, t),
          ),
        ),
      ),
      el(
        'tbody',
        {},
        line('Formula', formulaNodes(a.formula), formulaNodes(b.formula)),
        numbers('Mass, g/mol', a.mass, b.mass, 2),
        ...MEANING.map(([k, name]) => numbers(name, a[k], b[k], 0)),
        numbers('Longest distance, Å', a.size?.longest ?? null, b.size?.longest ?? null, 1),
        line('Length, width, height, Å', box(a), box(b)),
        numbers('logP', a.logP, b.logP, 1),
      ),
    );
  } catch (e) {
    if (id === versus) tell('trouble', e.message);
  }
}
/** Both from the front, at the scale of the larger one. */
function level() {
  const most = Math.max(...pair.map((v) => v?.reach ?? 0));
  pair.forEach((v) => v?.mol && v.reset(most));
}
sides.forEach((s) => (s.onchange = compare));
$('both').onclick = level;
$('swap').onclick = () => {
  [sides[0].value, sides[1].value] = [sides[1].value, sides[0].value];
  void compare();
};
$('turning').onclick = () => {
  const on = $('turning').getAttribute('aria-pressed') !== 'true';
  $('turning').setAttribute('aria-pressed', String(on));
  pair[0]?.spin(on);
};

/** The lists of molecules on the other pages: the built-in ones and those opened in this visit. */
function lists() {
  const own = [...opened.values()].filter((e) => e.source !== 'sample'),
    fill = (select, value) => {
      select.replaceChildren(
        el('optgroup', { label: 'Built in' }, ...SAMPLES.map((n) => el('option', { value: `sample:${slug(n)}` }, n))),
        ...(own.length
          ? [
              el(
                'optgroup',
                { label: 'Opened in this visit' },
                ...own.map((e) => el('option', { value: e.key }, e.name)),
              ),
            ]
          : []),
      );
      select.value = value;
    };
  for (const s of document.querySelectorAll('[data-choose]')) fill(s, now.key);
  const other = now.key === 'sample:aspirin' ? 'sample:caffeine' : 'sample:aspirin';
  fill(sides[0], now.key);
  fill(sides[1], sides[1].dataset.set === 'yes' && sides[1].value !== now.key ? sides[1].value : other);
  if (location.hash === '#compare') void compare();
}
sides[1].addEventListener('change', () => (sides[1].dataset.set = 'yes'));
addEventListener('hashchange', () => {
  if (location.hash === '#compare' && now) void compare();
});
for (const s of document.querySelectorAll('[data-choose]'))
  s.onchange = () => {
    const entry = opened.get(s.value);
    if (entry) show(entry);
    else void openSample(sample(s.value.split(':')[1]));
  };
addEventListener('themechange', () => now && legend());

// Start: a link, then the molecule of this visit, then caffeine
showRecent();
await document.fonts.load(`650 16px ${styleOf('--sans') || 'sans-serif'}`).catch(() => {}); // the labels in 3D use it
const asked = readLink(location.href);
if (location.search) history.replaceState(null, '', location.pathname + location.hash);
if (asked?.source === 'sample') await openSample(asked.query);
else if (asked) await search(asked.query);
else
  try {
    const [text, name, source, query] = JSON.parse(store.get('sessionStorage', 'molecule'));
    show(admit(text, name, source, query));
  } catch {
    // nothing kept, or nothing that can be read
  }
if (!now) {
  const why = $('msg').textContent;
  try {
    show(await getSample('Caffeine'));
    tell('msg', why, true);
  } catch (e) {
    $('name').textContent = 'No molecule';
    tell('msg', why || e.message, true);
  }
}
document.body.dataset.ready = 'yes';
