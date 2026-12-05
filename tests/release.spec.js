// Catches a half-finished release. Every release bumps the version in four
// places (the checklist is at the top of js/script.js). If one is missed,
// browsers can keep serving the old offline copy, so this fails the build.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('version number matches in all four places', () => {
    const pay = read('pay.html');
    const footer = pay.match(/Version (\d+\.\d+) - ([A-Z][a-z]+ \d{1,2}, \d{4})/);
    expect(footer, 'footer "Version X.Y - Month D, YYYY" in pay.html').toBeTruthy();
    const [, version, date] = footer;

    const cacheBusters = [...pay.matchAll(/\?version=([\d.]+)/g)].map(m => m[1]);
    expect(cacheBusters.length, '?version= links in pay.html').toBeGreaterThanOrEqual(2);
    for (const v of cacheBusters) expect(v, '?version= in pay.html').toBe(version);

    expect(read('service-worker.js'), 'CACHE_NAME in service-worker.js')
        .toContain(`const CACHE_NAME = 'clark-pay-estimator-v${version}';`);

    const lastLine = read('INSTALL.md').trim().split('\n').pop().trim();
    expect(lastLine, 'last line of INSTALL.md').toBe(`Version ${version} - ${date}`);
});

test('every file the service worker saves for offline use exists', () => {
    const sw = read('service-worker.js');
    const list = sw.match(/const urlsToCache = \[([\s\S]*?)\];/)[1];
    const local = [...list.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]);
    expect(local.length).toBeGreaterThan(0);
    for (const file of local) {
        expect(fs.existsSync(path.join(root, file)), `${file} (listed in urlsToCache)`).toBe(true);
    }
});
