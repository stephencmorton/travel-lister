# travel-lister
A template-based travel packing list generation tool.

Pick one or more templates, generate a combined list, then print it or check items off on a phone. See the [specification](docs/travel-lister.md) and the [implementation plan](docs/implementation-plan.md).

## Your data
Everything stays in your browser; there is no server and no account. To keep it safe or move it to another device:

- the Backup page exports and restores everything (JSON);
- *Export my templates* on the Templates page writes your own and changed templates (YAML);
- *Export* on a list writes just that list (YAML).

On iPhone or iPad, add the app to the home screen before importing, because it is stored separately from Safari.

## Development
    npm install
    npm run dev                        # local server
    npm run check                      # type check
    npm test                           # unit and component tests with coverage
    npx playwright install chromium    # once, before the first end-to-end run
    npm run test:e2e                   # browser tests against a production build

Logic lives in `src/lib`, screens in `src/routes`, and the default templates in `src/lib/defaults.yaml`. Ids in that file are stored in user data, so never change or reuse one.

## Deployment
Pushing to `main` runs all tests and publishes to GitHub Pages. In the repository settings, set the Pages source to *GitHub Actions* first.
