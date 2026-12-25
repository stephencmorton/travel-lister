import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173';

export default defineConfig({
    testDir:   'tests/e2e',
    use:       { ...devices['Desktop Chrome'], baseURL: url },
    webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url, reuseExistingServer: false },
});
