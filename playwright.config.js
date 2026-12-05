// Settings for the automated tests in tests/. See tests/README.md.
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
    testDir: './tests',
    fullyParallel: true,
    // A second try on GitHub, where a slow runner can occasionally time out
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
    use: {
        baseURL: 'http://localhost:8765',
        // Turns off the count-up animation so amounts can be read right away
        reducedMotion: 'reduce'
    },
    // Serves the app the same way GitHub Pages does: plain files, no build
    webServer: {
        command: 'node tests/server.js 8765',
        url: 'http://localhost:8765/pay.html',
        reuseExistingServer: !process.env.CI
    },
    projects: [{
        name: 'chrome',
        use: {
            ...devices['Desktop Chrome'],
            // On your Mac this uses the Google Chrome you already have, so
            // there's nothing extra to download. GitHub installs its own.
            channel: process.env.CI ? undefined : 'chrome'
        }
    }]
});
