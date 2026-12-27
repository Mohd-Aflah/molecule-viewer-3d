# 3D Molecule Viewer

Type a compound's name and get its 3D structure in the browser. Turn it, change how it is drawn, and measure distances and angles between atoms.

![3D Molecule Viewer screenshot](docs/screenshot.png)

**Live demo:** https://mohd-aflah.github.io/molecule-viewer-3d/

## Features

- Search by name, using PubChem's public database
- Eight built-in molecules that work without a connection
- Ball and stick, space filling and stick styles
- Click 2 atoms for distance, 3 for angle, 4 for torsion
- Open your own SDF or MOL files, which never leave your computer
- Save a watermarked PNG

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

The tests check formulas and masses for all eight built-in molecules, water's bond length and angle, and error messages for bad files.

## How it works

`src/molecule.js` reads SDF files and does the geometry, with no dependencies. `src/main.js` fetches structures from PubChem and draws them with Three.js.

More detail is in [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md).

## Limits

- PubChem has no 3D structure for some compounds, such as salts and very large molecules. The viewer then shows the flat 2D version
- PubChem's 3D shapes are computed, not measured, so small differences from lab values are normal
- Only V2000 SDF and MOL files are supported
- Compound names you search for are sent to PubChem

## Credits

- Structures: [PubChem](https://pubchem.ncbi.nlm.nih.gov), US National Library of Medicine
- 3D rendering: [Three.js](https://threejs.org), MIT Licence (`vendor/THREE-LICENSE`)

## Support

Questions or bugs: [support@aflah.xyz](mailto:support@aflah.xyz)

## Licence and copyright

Copyright © 2026 Mohammed Aflah ([aflah.xyz](https://aflah.xyz)). Released under the [MIT Licence](LICENSE). Third-party parts keep their own licences.
