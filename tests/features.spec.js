// The smaller features around the calculator.
const { test, expect } = require('@playwright/test');

test('the bare address forwards to pay.html, keeping ?query and #hash', async ({ page }) => {
    await page.goto('/index.html?from=test#results');
    await expect(page).toHaveURL(/\/pay\.html\?from=test#results$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Adjunct Pay Estimator');
});

test('estimate note links to the contract', async ({ page }) => {
    await page.goto('/pay.html');
    const note = page.locator('.results-disclaimer');
    await expect(note).toContainText('This is an estimate.');
    await expect(note.getByRole('link', { name: /2025–2027 faculty contract/ })).toHaveAttribute('href', /^https:\/\//);
});

test('Install as App dialog opens, traps focus and closes with Esc', async ({ page }) => {
    await page.goto('/pay.html');
    await page.click('#installHelp');
    const dialog = page.locator('#installModal');
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
    expect(await dialog.evaluate(d => d.contains(document.activeElement)), 'focus stays inside the dialog').toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('#installHelp')).toBeFocused();
});

// These never open a real email: bugReportUrl() builds the link without
// following it, and the click test swaps it for a harmless #link.
test('Report a Bug email has the right address and details', async ({ page }) => {
    await page.goto('/pay.html');
    await page.selectOption('#dept', { label: 'ACCT' });
    await page.fill('#hours', '5');
    const url = await page.evaluate(() => bugReportUrl());
    // The address is base64-encoded in data-to (see pay.html). Decode it here
    // to compare, without ever printing it.
    const expectedTo = await page.$eval('#reportBug', b => atob(b.dataset.to));
    expect(/^[^@\s]+@[^@\s]+\.[a-z]+$/.test(expectedTo), 'data-to decodes to an email address').toBe(true);

    const [to, query] = url.replace(/^mailto:/, '').split('?');
    expect(to === expectedTo, 'email goes to the address in data-to').toBe(true);
    const params = new URLSearchParams(query.replace(/\+/g, '%2B'));
    const version = (await page.locator('footer').innerText()).match(/Version [\d.]+/)[0];
    expect(params.get('subject')).toBe(`Adjunct Pay Estimator bug report (${version})`);
    expect(params.get('body')).toContain('Contact hours: 5');
    expect(params.get('body')).toContain('Department: ACCT (full load 15)');
});

test('Report a Bug button works from the keyboard', async ({ page }) => {
    await page.goto('/pay.html');
    await page.evaluate(() => { window.bugReportUrl = () => '#report-bug-clicked'; });
    await page.focus('#reportBug');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#report-bug-clicked$/);
});

test('More tools section: every link is secure and says which extension it is for', async ({ page }) => {
    await page.goto('/pay.html');
    const section = page.getByRole('complementary', { name: 'More free tools for Clark College' });
    await expect(section).toBeVisible();
    const tools = section.locator('li.tool');
    expect(await tools.count()).toBeGreaterThan(0);
    for (const tool of await tools.all()) {
        const name = await tool.locator('.tool-name').innerText();
        const links = tool.locator('.tool-links a');
        expect(await links.count(), `${name} has store links`).toBeGreaterThan(0);
        for (const link of await links.all()) {
            await expect(link).toHaveAttribute('href', /^https:\/\//);
            // Screen readers should hear "Clark College News for Firefox", not just "Firefox"
            expect(await link.evaluate(a => a.textContent.replace(/\s+/g, ' ').trim()), 'link names the extension').toContain(name);
        }
    }
});

test('Install as App dialog hides everything behind it, including More tools', async ({ page }) => {
    await page.goto('/pay.html');
    await page.click('#installHelp');
    for (const selector of ['body > header', 'body > main', 'body > aside', 'body > footer']) {
        expect(await page.locator(selector).evaluate(el => el.inert), `${selector} is inert`).toBe(true);
    }
});

test('More tools screenshots load and have alt text', async ({ page }) => {
    await page.goto('/pay.html');
    const shots = page.locator('.tool-shot');
    expect(await shots.count()).toBe(await page.locator('li.tool').count());
    for (const shot of await shots.all()) {
        await shot.scrollIntoViewIfNeeded();
        await expect(shot).toHaveAttribute('alt', /^.{20,}$/);
        await expect.poll(() => shot.evaluate(img => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    }
});
