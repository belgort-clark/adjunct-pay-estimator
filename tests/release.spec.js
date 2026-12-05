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

// The install manifest and the page point at icons by size. Checks each file
// exists and really is that size (a PNG stores its width and height at bytes
// 16–23), and that Android gets a maskable icon.
test('every icon exists at the size it says', () => {
    const pngSize = file => {
        const data = fs.readFileSync(path.join(root, file));
        return `${data.readUInt32BE(16)}x${data.readUInt32BE(20)}`;
    };
    const manifest = JSON.parse(read('manifest-pwa.json'));
    for (const icon of manifest.icons) {
        expect(fs.existsSync(path.join(root, icon.src)), `${icon.src} (in manifest-pwa.json)`).toBe(true);
        expect(pngSize(icon.src), icon.src).toBe(icon.sizes);
    }
    expect(manifest.icons.some(i => i.purpose === 'maskable' && i.sizes === '512x512'), 'a 512px maskable icon').toBe(true);
    const pay = read('pay.html');
    for (const [, sizes, href] of pay.matchAll(/<link rel="(?:icon|apple-touch-icon)" (?:type="image\/png" )?sizes="(\d+x\d+)"\s+href="([^"]+)"/g)) {
        expect(pngSize(href), `${href} (in pay.html)`).toBe(sizes);
    }
    expect([...pay.matchAll(/rel="apple-touch-icon"/g)].length, 'an apple-touch-icon in pay.html').toBe(1);
});
