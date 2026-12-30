# 3D Molecule Viewer

Find a compound and see its 3D structure in the browser. Measure it, read what can be counted from it, list its atoms and bonds, and compare it with another molecule.

![Caffeine with its measuring tools](docs/pictures/structure.png)

**Live:** https://molecules.aflah.xyz/ · **Documentation:** https://molecules.aflah.xyz/documentation/ · **Paper:** [docs/PAPER.md](docs/PAPER.md)

| Everything that can be counted, with its definition | Two molecules at the same scale |
|---|---|
| ![Everything that can be counted, with its definition](docs/pictures/properties.png) | ![Two molecules at the same scale](docs/pictures/compare.png) |

## Features

- Search PubChem's public database by name or by PubChem number, with your recent searches kept in the browser
- Eight built-in molecules that work without a connection
- Open your own SDF or MOL files, also by dropping them on the page. They never leave your computer
- Ball and stick, space filling, stick and wire styles, with or without hydrogens
- Colours by element, or by partial charge when the file holds PubChem's charges, always with the number beside the colour
- Distances, angles and torsions, by pressing atoms or typing their numbers. Keep a list and save it as CSV
- Properties: formula, mass, share of each element, rings, rotatable bonds, donors, acceptors and size, each with its definition
- Lipinski's rule of five, with a clear mark on what the file does not say
- Sortable tables of all atoms and bonds. A chosen row is marked in 3D. Save as CSV or XYZ
- Two molecules side by side, at the same scale and turned together
- Links that open a molecule, and pictures with the author's name

## What was measured

The counts were compared with PubChem on 1,433 compounds drawn by chance:

- Formula, atoms, charge and separate parts were equal for all of them
- The check found a weak rule for rotatable bonds. After the correction, 96.8% of 726 new compounds agree
- Donors and acceptors often differ, because the definitions differ. The page shows its own

Tables, method and limits are in the [research paper](docs/PAPER.md).

## Run it

It is a static site, so any web server works:

```bash
npx serve .
```

Then open the address it prints.

## Test it

```bash
npm test
```

The tests check formulas, masses and every count for all eight built-in molecules, water's bond length and angle, the file reader, the tables and saved files, the links, and error messages for bad files and failed searches. The search is tested with prepared answers, so the tests never contact PubChem.

## How it works

![Architecture of 3D Molecule Viewer](docs/architecture.svg)

`src/molecule.js` reads SDF files and does the geometry. `src/properties.js` treats the molecule as a network of atoms and bonds and counts rings, rotatable bonds and the rest. Neither uses any library. `src/viewer.js` draws one molecule with Three.js, and the page uses it four times: large, small beside the tables, and twice for comparing. It draws only when something changes, and never while its page is hidden.

## Limits

- PubChem has no 3D structure for some compounds, such as salts and very large molecules. The viewer then shows the flat 2D version, says so, and gives no size for it
- PubChem's 3D shapes are computed, not measured, so small differences from lab values are normal
- One shape is shown. Real molecules bend and turn all the time
- logP, one of Lipinski's four limits, is not computed here. It is shown only when the file states it, and PubChem's 3D files do not
- Partial charges are shown only when the file holds them. The built-in files do not
- Only V2000 SDF and MOL files are supported, and only the first structure of a file is read
- 27 elements have a mass and a colour here. Others are drawn in pink, without a mass. Heavy forms such as deuterium are given the usual mass
- Compound names you search for are sent to PubChem

## Documentation

| Page | What it answers |
|---|---|
| [Overview](https://molecules.aflah.xyz/documentation/overview/) | What the viewer does, and how its parts work together. |
| [Using it](https://molecules.aflah.xyz/documentation/use/) | Search, open files, measure, share and work with the keyboard. |
| [How the numbers are counted](https://molecules.aflah.xyz/documentation/numbers/) | The definition behind every property, and what was checked. |
| [Run and test it](https://molecules.aflah.xyz/documentation/run/) | Start it on your computer and run its tests. |
| [Code and files](https://molecules.aflah.xyz/documentation/code/) | Where everything is, and which file formats are read and written. |
| [Research paper](https://molecules.aflah.xyz/documentation/paper/) | How well the counts agree with PubChem on 1,433 compounds. |
| [Limits](https://molecules.aflah.xyz/documentation/limits/) | What it cannot do, and whose work it uses. |

The pages are built from this file and [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md) by `node site/build.mjs`, and the tests fail when they are out of date.

## Credits

- Typefaces: see `kit/FONTS.md`. Icons: [Phosphor](https://phosphoricons.com), MIT Licence
- Structures: [PubChem](https://pubchem.ncbi.nlm.nih.gov), US National Library of Medicine
- 3D rendering: [Three.js](https://threejs.org), MIT Licence (`vendor/THREE-LICENSE`)

## Support

Questions or bugs: [support@aflah.xyz](mailto:support@aflah.xyz)

## Licence and copyright

Copyright © 2026 Mohammed Aflah ([aflah.xyz](https://aflah.xyz)). Released under the [MIT Licence](LICENSE). Third-party parts keep their own licences.
