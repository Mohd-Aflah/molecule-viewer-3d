# Changelog

All notable changes to this project are written here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

No release has been tagged yet. The earlier entries are grouped by the day of their commits, as `git log` gives them. `package.json` has said version 1.0.0 since the first commit.

## [Unreleased]

### Added

- Tests of the geometry against known values: benzene as a regular hexagon, the bond lengths of ethanol and the chair shape of the ring of glucose.
- Tests of the sign of a torsion, of three atoms in one line and of an angle at two atoms in the same place.
- Tests of the file reader: charges written as codes, `M  CHG` lines, damaged files and files with more than one structure.
- Tests of the Hill order of formulas and of the check for missing hydrogens.
- `CHANGELOG.md`, `CONTRIBUTING.md` and `SECURITY.md`.

## 2026-12-31

### Added

- A check of the counts against PubChem on compounds drawn by chance, in `research/`.
- A research paper, `docs/PAPER.md`.

### Changed

- A new look.
- The search text is sent to PubChem as a parameter, so it cannot change the path of the address.

### Fixed

- The rule for rotatable bonds. Bonds to a carbon with three equal halogens and to a nitro group are left out.

## 2026-12-30

### Added

- Properties counted from the structure, with their definitions, and Lipinski's rule of five.
- Sortable tables of atoms and bonds, saved as CSV or XYZ.
- Two molecules side by side.
- A kept list of measurements.
- Recent searches, links to a molecule and colours by partial charge.
- Documentation pages, built from `README.md` and `docs/DOCUMENTATION.md` by `site/build.mjs`. The workflow fails when they are out of date.

### Changed

- The page code was split into one file for each task, with tests for properties and tools.

## 2026-12-29

### Added

- A workflow that runs the tests on every push and pull request.
- `CNAME`, so the site has its own address, https://molecules.aflah.xyz/.

### Changed

- The code is formatted.
- Formula elements are sorted explicitly, and the page waits for the first molecule.
- The README links to the project's own address.

## 2026-12-28

### Added

- First version: 3D molecule viewer with PubChem search and measuring.
