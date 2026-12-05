// Checks the pay math. The expected amounts were worked out by hand from the
// 2025-2027 contract. When the contract changes, update qtr_pay and the rates
// (see the top of js/script.js), then work out new expected amounts here.
const { test, expect } = require('@playwright/test');
const { fillForm, summary } = require('./helpers');

test.beforeEach(async ({ page }) => {
    await page.goto('/pay.html');
});

test('parity pay wins: adjunct, 5 of 15 hours', async ({ page }) => {
    // Parity: 5/15 x $19,866 = $6,622.00
    // Hourly: 3 x 10 x $85.48 + 2 x 10 x $73.01 + 1 x $165.45 = $4,190.05
    await fillForm(page, { dept: 'ACCT', hours: 5, status: 'adjunct', lecture: 3, lab: 2, final: 1 });
    await expect(summary(page)).toHaveText('You’ll be paid $6,622.00. Parity pay — $2,431.95 more than hourly pay.');
    await expect(page.locator('#results-detail')).toContainText('$4,190.05');
});

test('hourly pay wins: associate, 2 of 15 hours', async ({ page }) => {
    // Parity: 2/15 x $19,866 = $2,648.80
    // Hourly: 8 x 10 x $98.22 + 3 x 10 x $85.35 + 2 x $191.71 = $10,801.52
    await fillForm(page, { dept: 'ACCT', hours: 2, status: 'associate', lecture: 8, lab: 3, final: 2 });
    await expect(summary(page)).toHaveText('You’ll be paid $10,801.52. Hourly pay — $8,152.72 more than parity pay.');
});

test('16-hour full load: affiliate, 4 of 16 hours', async ({ page }) => {
    // Parity: 4/16 x $19,866 = $4,966.50
    // Hourly: 2 x 10 x $96.64 + 2 x 10 x $84.04 = $3,613.60
    await fillForm(page, { dept: 'ART Studio', hours: 4, status: 'affiliate', lecture: 2, lab: 2 });
    await expect(summary(page)).toHaveText('You’ll be paid $4,966.50. Parity pay — $1,352.90 more than hourly pay.');
});

test('moonlight: hourly only, at the affiliate rate, never parity', async ({ page }) => {
    // Full-time faculty teaching moonlight get hourly pay only (no parity),
    // at the affiliate rate: 3 x 10 x $96.64 + 1 x $189.09 = $3,088.29.
    // Parity would have been 10/15 x $19,866 = $13,244.00, so this also
    // checks it isn't used.
    await fillForm(page, { dept: 'ACCT', hours: 10, status: 'moonlight', lecture: 3, final: 1 });
    await expect(summary(page)).toHaveText('You’ll be paid $3,088.29. Hourly pay — moonlight work is paid hourly only.');
    const detail = page.locator('#results-detail');
    await expect(detail).toContainText('Doesn’t apply: moonlight work is paid hourly only.');
    await expect(detail).toContainText('Affiliate rates (used for moonlight)');
    await expect(detail).toContainText('Payroll works moonlight pay out from your whole load');
    await expect(detail).not.toContainText('$13,244.00');
    await expect(page.locator('#results-bars')).toBeHidden();
    await expect(page.locator('.growth')).toHaveCount(0);
    // A link keeps the status
    await expect(page).toHaveURL(/status=moonlight/);
});

test('moonlight in Dental Hygiene: labs at the lecture rate', async ({ page }) => {
    // Article VI.G: Dental Hygiene moonlight is all at the (affiliate) lecture
    // rate: 2 x 10 x $96.64 + 3 x 10 x $96.64 = $1,932.80 + $2,899.20 = $4,832.00
    // (At the lab rate the labs would be 3 x 10 x $84.04 = $2,521.20.)
    await fillForm(page, { dept: 'DH', status: 'moonlight', lecture: 2, lab: 3 });
    await expect(page.locator('#results-amount')).toHaveText('$4,832.00');
    const detail = page.locator('#results-detail');
    await expect(detail).toContainText('3 lab hrs × 10 wks × $96.64 (lecture rate)');
    await expect(detail).toContainText('DH moonlight is paid at the lecture rate, labs included.');
    // Any other department, and any other status in DH, still uses the lab
    // rate: in ACCT, $1,932.80 + $2,521.20 = $4,454.00
    await fillForm(page, { dept: 'ACCT' });
    await expect(page.locator('#results-amount')).toHaveText('$4,454.00');
    await fillForm(page, { dept: 'DH', status: 'affiliate' });
    await expect(detail).toContainText('3 lab hrs × 10 wks × $84.04');
});

test('parity only, before hourly details are entered', async ({ page }) => {
    await fillForm(page, { dept: 'ACCT', hours: 5 });
    await expect(page.locator('#results-amount')).toHaveText('$6,622.00');
    await expect(page.locator('#results-method')).toHaveText('Add your hourly-pay details to compare');
});

test('hourly only, before a department is chosen', async ({ page }) => {
    await fillForm(page, { status: 'adjunct', lecture: 3, lab: 2, final: 1 });
    await expect(page.locator('#results-amount')).toHaveText('$4,190.05');
    await expect(page.locator('#results-method')).toHaveText('Add your department and contact hours to compare');
});

test('Reset Form clears the estimate', async ({ page }) => {
    await fillForm(page, { dept: 'ACCT', hours: 5, status: 'adjunct', lecture: 3 });
    await page.getByRole('button', { name: 'Reset Form' }).click();
    await expect(page.locator('#results-empty')).toBeVisible();
    await expect(page.locator('#hours')).toHaveValue('0');
});

// The rates people SEE (the table in pay.html) and the rates the calculator
// USES (the rates object in js/script.js) are two separate copies. This makes
// sure nobody updates one and forgets the other.
test('rates table on the page matches the rates used in the math', async ({ page }) => {
    const shown = await page.$$eval('.rates-table tbody tr', rows => rows.map(r =>
        [...r.querySelectorAll('td')].map(td => td.textContent.trim())));
    const used = await page.evaluate(() => rates);
    const money = n => '$' + n.toFixed(2);
    const statuses = ['adjunct', 'affiliate', 'associate']; // table column order
    const rows = { Lecture: 'lecture_rate', Lab: 'lab_rate', 'Final Exam': 'final_rate' };
    for (const [label, key] of Object.entries(rows)) {
        const row = shown.find(cells => cells[0].startsWith(label));
        expect(row, `"${label}" row in the rates table`).toBeTruthy();
        statuses.forEach((status, i) => {
            expect(row[i + 1], `${label} rate for ${status}`).toBe(money(used[status].general[key]));
        });
    }
});

test('parity amount shown in the breakdown matches qtr_pay', async ({ page }) => {
    await fillForm(page, { dept: 'ACCT', hours: 5 });
    const qtrPay = await page.evaluate(() => qtr_pay);
    const formatted = qtrPay.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
    await expect(page.locator('#results-detail')).toContainText(`× ${formatted}`);
});
