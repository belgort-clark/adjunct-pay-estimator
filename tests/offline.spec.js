// The app has to keep working with no connection (that's the point of
// installing it). This loads it once, cuts the network, and reloads.
const { test, expect } = require('@playwright/test');

test('works offline after one visit', async ({ page, context }) => {
    await page.goto('/pay.html');

    // Wait until the service worker has saved everything for offline use
    const cacheName = await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
        const names = await caches.keys();
        return names.find(n => n.startsWith('clark-pay-estimator'));
    });
    const footerVersion = (await page.locator('footer').innerText()).match(/Version ([\d.]+)/)[1];
    expect(cacheName, 'offline copy is saved under the current version').toBe(`clark-pay-estimator-v${footerVersion}`);
    await expect.poll(() => page.evaluate(async name => {
        const cache = await caches.open(name);
        return (await cache.keys()).length;
    }, cacheName)).toBeGreaterThanOrEqual(9);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Adjunct Pay Estimator');
    await page.selectOption('#dept', { label: 'ACCT' });
    await page.fill('#hours', '5');
    await expect(page.locator('#results-amount')).toHaveText('$6,622.00');
    // The styles came from the offline copy too, not just the HTML
    const fontLoaded = await page.evaluate(() => document.fonts.check('16px "Atkinson Hyperlegible"'));
    expect(fontLoaded, 'self-hosted font available offline').toBe(true);
});
