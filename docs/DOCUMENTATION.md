# 3D Molecule Viewer: documentation

## Files

| File | Purpose |
|---|---|
| `src/molecule.js` | File reader, formula, mass, distance, angle, torsion |
| `src/main.js` | 3D scene, search and controls |
| `src/style.css` | Styles |
| `molecules/` | Built-in structures from PubChem |
| `test/molecule.test.js` | Tests |
| `vendor/` | Three.js |

## Measuring

Click atoms in order. The angle is at the second atom you click. The torsion is around the bond between the second and third. Click empty space to clear.

## Adding a built-in molecule

Put `my-molecule.sdf` in `molecules/`, then add `My molecule` to `SAMPLES` in `src/main.js`. A space in the name becomes a dash in the file name.

## Support

support@aflah.xyz

Copyright © 2026 Mohammed Aflah
