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
        // WAVE flags alt text over 100 characters as "long alternative text"
        const alt = await shot.getAttribute('alt');
        expect(alt.length, `alt text: "${alt}"`).toBeGreaterThanOrEqual(20);
        expect(alt.length, `alt text: "${alt}"`).toBeLessThanOrEqual(100);
        await expect.poll(() => shot.evaluate(img => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    }
});

test('footer has the accessibility statement linking to WCAG 2.2', async ({ page }) => {
    await page.goto('/pay.html');
    const statement = page.locator('footer .footer-a11y');
    await expect(statement).toContainText('WCAG) 2.2, level AA');
    await expect(statement.getByRole('link', { name: /WCAG\) 2\.2/ })).toHaveAttribute('href', 'https://www.w3.org/TR/WCAG22/');
});

test('Print or save as PDF appears with an estimate and opens the print dialog', async ({ page }) => {
    await page.goto('/pay.html');
    const button = page.getByRole('button', { name: 'Print or save as PDF' });
    await expect(button, 'hidden until there is an estimate').toBeHidden();
    await page.selectOption('#dept', { label: 'ACCT' });
    await page.fill('#hours', '5');
    await expect(button).toBeVisible();
    // Swap window.print for a flag, so no real print dialog opens
    await page.evaluate(() => { window.print = () => { window.printed = true; }; });
    await button.click();
    expect(await page.evaluate(() => window.printed)).toBe(true);
});

test('printed page shows only the entries, the estimate and the math', async ({ page }) => {
    await page.goto('/pay.html');
    await page.selectOption('#dept', { label: 'ACCT' });
    await page.fill('#hours', '5');
    await page.click('label[for="status-adjunct"]');
    await page.fill('#lecture', '3');
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await page.emulateMedia({ media: 'print' });

    const summary = page.locator('#print-summary');
    await expect(summary).toBeVisible();
    await expect(summary).toContainText('ACCT (full load: 15 contact hours)');
    await expect(summary).toContainText('Adjunct');
    await expect(page.locator('#results-amount')).toHaveText('$6,622.00');
    await expect(page.locator('.results-disclaimer')).toBeVisible();
    for (const hidden of ['.hero', '#calculator-form', '.tools', 'footer', '#printBtn']) {
        await expect(page.locator(hidden), `${hidden} is left off the printout`).toBeHidden();
    }
});

test('Save as Word document downloads a .docx with the entries and estimate', async ({ page }) => {
    await page.goto('/pay.html');
    const button = page.getByRole('button', { name: 'Save as Word document' });
    await expect(button, 'hidden until there is an estimate').toBeHidden();
    await page.selectOption('#dept', { label: 'ACCT' });
    await page.fill('#hours', '5');
    await page.click('label[for="status-adjunct"]');
    await page.fill('#lecture', '3');
    await page.fill('#lab', '2');
    await page.fill('#final', '1');

    const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
    expect(download.suggestedFilename()).toMatch(/^adjunct-pay-estimate-\d{4}-\d{2}-\d{2}\.docx$/);
    const bytes = require('fs').readFileSync(await download.path());
    // A .docx is a zip; the files inside are stored uncompressed, so the text can be read directly
    expect(bytes.subarray(0, 4).toString('hex'), 'zip signature').toBe('504b0304');
    const text = bytes.toString('utf8');
    for (const part of ['[Content_Types].xml', 'word/document.xml', 'word/styles.xml', 'docProps/core.xml']) {
        expect(text, `contains ${part}`).toContain(part);
    }
    expect(text).toContain('ACCT (full load: 15 contact hours)');
    expect(text).toContain('$6,622.00');
    expect(text).toContain('Parity pay: $6,622.00 (higher)');
    expect(text).toContain('3 lecture hrs × 10 wks × $85.48 = $2,564.40');
    expect(text).toContain('<w:tblHeader/>');
});
