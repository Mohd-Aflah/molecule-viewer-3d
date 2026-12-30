# 3D Molecule Viewer: documentation

## Files

| File | Purpose |
|---|---|
| `src/molecule.js` | File reader, formula, mass, distance, angle, torsion |
| `src/properties.js` | Rings, rotatable bonds, donors, acceptors, size, rule of five |
| `src/tables.js` | Lists of atoms and bonds, sorting, CSV and XYZ files |
| `src/measure.js` | Choosing atoms, measurements and the kept list |
| `src/charges.js` | Colours for partial charges |
| `src/library.js` | Built-in molecules, recent searches, links |
| `src/pubchem.js` | The search in PubChem |
| `src/viewer.js` | One 3D drawing |
| `src/main.js` | The page: connects the parts above |
| `src/style.css` | What only this site needs |
| `kit/`, `site/` | Shared frame and styles, and the script that writes the menu and the documentation pages |
| `documentation/` | The pages that script wrote |
| `molecules/` | Built-in structures from PubChem |
| `research/check.mjs`, `research/first.json`, `research/second.json` | The comparison with PubChem and its results |
| `docs/PAPER.md` | The research paper |
| `test/` | Tests |
| `vendor/` | Three.js |

## Opening a molecule

Type a name, such as ibuprofen, or a PubChem number, such as 2519 or CID 2519. The viewer asks PubChem for the 3D structure first and for the flat one if there is no 3D structure.

To open your own file, press **Open a file** or drop it on the page. Files up to 5 MB are read in the browser and are not sent anywhere.

A molecule you opened stays in the lists on the other pages until you close or reload the page. The one shown last is still there after a reload.

## Measuring

Press atoms in order, or type their numbers. Two atoms give a distance, three an angle and four a torsion. The angle is at the second atom. The torsion is around the bond between the second and third. Press empty space to clear.

Atoms are named by element and place in the file: C5 is the fifth atom, a carbon. **Keep this value** adds a measurement to a list that stays drawn in the 3D view. The list belongs to the molecule and can be saved as CSV.

## Properties

Each number is counted from the atoms and bonds in the file:

| Property | How it is counted |
|---|---|
| Mass | Sum of the standard atomic weights, in g/mol |
| Share of the mass | Atoms of an element times its atomic weight, divided by the mass |
| Rings | Bonds minus atoms plus separate parts. For ring systems like those of caffeine this is the usual number of rings |
| Rotatable bonds | Single bonds outside rings, whose two atoms each hold another atom besides hydrogen. Left out: bonds between nitrogen and the carbon of C=O, bonds beside a triple bond, and bonds to groups that look the same after a turn: three equal halogens on a carbon, or a nitro group |
| Hydrogen bond donors | N–H and O–H bonds, as Lipinski counted them |
| Hydrogen bond acceptors | Nitrogen and oxygen atoms, as Lipinski counted them |
| Total charge | Sum of the whole charges in the file |
| Longest distance | Between the centres of the two atoms farthest apart |
| Length, width, height | Extent along the main axes of the cloud of atoms, between atom centres |

PubChem counts donors and acceptors with other rules, so its numbers can be smaller. Dopamine has 4 donors here, because its NH₂ group has two hydrogens, and 3 when each atom counts once.

If a carbon atom has fewer than four bonds, the file leaves its hydrogens out. The page then warns that mass and donors are too low.

The tests compare these counts for all eight built-in molecules with values counted by hand from their formulas.

## Rule of five

Christopher Lipinski and colleagues described in 1997 what most medicines taken by mouth have in common: a mass of at most 500 g/mol, at most 5 donors, at most 10 acceptors and a logP of at most 5. Breaking more than one of these often means that a substance is taken up poorly.

logP says whether a substance prefers fat or water. It cannot be counted from the structure, so the page shows it only if the file holds PubChem's value (`PUBCHEM_XLOGP3` or `PUBCHEM_XLOGP3_AA`). Otherwise the page says that it was not checked.

## Partial charges

PubChem's 3D files hold a charge for each atom, computed with the MMFF94 force field (`PUBCHEM_MMFF94_PARTIAL_CHARGES`). With **Colour by: Partial charge**, red atoms are negative, pale grey ones neutral and blue ones positive. The scale ends at the largest charge in the molecule, so colours of two molecules cannot be compared. The numbers can.

## Links and what is kept

**Copy link** makes an address such as `https://molecules.aflah.xyz/?molecule=caffeine` or `?compound=ibuprofen`. A compound link repeats the search in PubChem when it is opened. There is no link for your own files.

The browser keeps your last eight searches, the theme and, until you close the tab, the molecule shown last. **Clear the list** removes the searches.

## Keyboard

Select the 3D view, then use the arrow keys to turn and `+` or `-` to zoom. Atoms can be measured by number, and rows of the tables are buttons, so nothing needs a mouse.

## File formats

- **Read:** SDF and MOL files in the V2000 format, first structure only. Positions, bonds, whole charges and named values are read
- **Written:** CSV for measurements, atoms and bonds. XYZ for atoms and their positions. PNG for pictures

## Adding a built-in molecule

Put `my-molecule.sdf` in `molecules/`, then add `My molecule` to `SAMPLES` in `src/library.js`. A space in the name becomes a dash in the file name.

## Support

support@aflah.xyz

Copyright © 2026 Mohammed Aflah
