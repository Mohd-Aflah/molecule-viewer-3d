# Contributing

Thank you for helping. Small, tested changes are the easiest to take in.

## Set it up

You need Node.js. The workflow on GitHub uses version 22.

```bash
npm ci --ignore-scripts
```

This installs one package, `marked`, which builds the documentation pages. The site itself needs nothing.

## Check your change

The workflow runs these two commands on every push and pull request. Run them before you open a pull request:

```bash
npm run site -- --check
npm test
```

- `npm test` runs the tests in `test/` with the test runner of Node.js. They need no network and no keys. The search is tested with prepared answers, so the tests never contact PubChem.
- `npm run site -- --check` fails when the documentation pages are out of date.

There is no lint command. `.prettierrc` holds the settings for formatting: lines of up to 120 characters and single quotes.

## If you change the README or the documentation

The pages in `documentation/` are built from `README.md` and `docs/DOCUMENTATION.md`. Build them again and commit what changes:

```bash
npm run site
```

## If you change how something is read or counted

- The file reader and the geometry are in `src/molecule.js`, the counts in `src/properties.js`. Neither uses a library, and both run in Node.js, so they can be tested without a browser.
- Add a test that fails without your change. Check against a known value where there is one, and say in the test where the value comes from.
- `research/check.mjs` compares the counts with PubChem. It asks PubChem for the compounds, so it is not part of the tests. Say in the pull request if a change could move its numbers.

## Pull requests

- Keep one change to one pull request, and describe what it does and how you checked it.
- Note the change under "Unreleased" in `CHANGELOG.md`.
- For a security problem, do not open a pull request or a public issue. See [SECURITY.md](SECURITY.md).
