// "What one more would add", the shareable link, the remembered department,
// and the "What's this?" definitions.
const { test, expect } = require('@playwright/test');
const { fillForm, summary } = require('./helpers');

// The rows of the "What one more would add" card, as plain text
function whatIfRows(page) {
    return page.locator('.whatif .math li');
}

test.describe('What one more would add', () => {
    test('counts an extra lecture or lab hour as an extra contact hour', async ({ page }) => {
        await page.goto('/pay.html');
        // Parity: 10/15 × $19,866 = $13,244.00 (higher)
        // Hourly: 6 × 10 × $85.48 + 4 × 10 × $73.01 = $8,049.20
        await fillForm(page, { dept: 'ACCT', hours: 10, status: 'adjunct', lecture: 6, lab: 4 });
        const rows = whatIfRows(page);
        await expect(rows).toHaveCount(3);
        // One more lecture or lab hour: 11/15 × $19,866 = $14,568.40
        await expect(rows.nth(0)).toContainText('One more lecture hour a week');
        await expect(rows.nth(0)).toContainText('+$1,324.40');
        await expect(rows.nth(0)).toContainText('New estimate: $14,568.40.');
        await expect(rows.nth(1)).toContainText('One more lab hour a week');
        await expect(rows.nth(1)).toContainText('+$1,324.40');
        // A final exam only adds to hourly pay, which is still lower
        await expect(rows.nth(2)).toContainText('One more final exam');
        await expect(rows.nth(2)).toContainText('No change');
        await expect(rows.nth(2)).toContainText('Parity pay would still be higher.');
        await expect(rows.nth(2)).not.toContainText('New estimate');
        await expect(page.locator('.whatif')).toContainText('also counts as an extra contact hour');
    });

    test('says when one more would switch which method pays more', async ({ page }) => {
        await page.goto('/pay.html');
        // Parity: 1/15 × $19,866 = $1,324.40 (higher)
        // Hourly: $854.80 + 2 × $165.45 = $1,185.70
        // One more final: hourly $1,351.15, now higher by $26.75 over today
        await fillForm(page, { dept: 'ACCT', hours: 1, status: 'adjunct', lecture: 1, final: 2 });
        const finalRow = whatIfRows(page).nth(2);
        await expect(finalRow).toContainText('+$26.75');
        await expect(finalRow).toContainText('New estimate: $1,351.15.');
        await expect(finalRow).toContainText('Hourly pay would become the higher one.');
    });

    test('with only parity pay, shows one more contact hour', async ({ page }) => {
        await page.goto('/pay.html');
        await fillForm(page, { dept: 'ACCT', hours: 5 });
        const rows = whatIfRows(page);
        await expect(rows).toHaveCount(1);
        await expect(rows.first()).toContainText('One more contact hour a week');
        await expect(rows.first()).toContainText('+$1,324.40');
        await expect(page.locator('.whatif .math-footnote')).toHaveCount(0);
    });

    test('leaves out anything already at its maximum', async ({ page }) => {
        await page.goto('/pay.html');
        await fillForm(page, { status: 'adjunct', lecture: 20, final: 1 });
        const rows = whatIfRows(page);
        await expect(rows).toHaveCount(2);
        await expect(page.locator('.whatif')).not.toContainText('lecture hour');
    });

    test('appears in the Word document too', async ({ page }) => {
        await page.goto('/pay.html');
        await fillForm(page, { dept: 'ACCT', hours: 10, status: 'adjunct', lecture: 6, lab: 4 });
        const xml = await page.evaluate(() => estimateDocumentXml(readForm(), calculate(readForm()), 'https://example.com/'));
        expect(xml).toContain('What one more would add');
        expect(xml).toContain('One more lecture hour a week: ');
        expect(xml).toContain('+$1,324.40');
    });
});

test.describe('Shareable link', () => {
    test('the address bar keeps up with the form, and Reset clears it', async ({ page }) => {
        await page.goto('/pay.html');
        await fillForm(page, { dept: 'ENGL/PTWR', hours: 10, status: 'affiliate', lecture: 6, lab: 4 });
        await expect(page).toHaveURL(/\/pay\.html\?dept=ENGL%2FPTWR&hours=10&status=affiliate&lecture=6&lab=4$/);
        await page.click('#resetBtn');
        await expect(page).toHaveURL(/\/pay\.html$/);
    });

    test('opening a link fills in the form and shows the estimate', async ({ page }) => {
        // DH shares its full load (16) with ART Studio, which comes first in
        // the list, so this also checks the right department is picked.
        await page.goto('/pay.html?dept=DH&hours=8&status=associate&lab=4&final=99');
        await expect(page.locator('#dept option:checked')).toHaveText('DH');
        await expect(page.locator('#hours')).toHaveValue('8');
        await expect(page.locator('#status-associate')).toBeChecked();
        await expect(page.locator('#lab')).toHaveValue('4');
        await expect(page.locator('#final')).toHaveValue('8'); // kept within the maximum
        // Parity: 8/16 × $19,866 = $9,933.00
        await expect(summary(page)).toContainText('$9,933.00');
        // The address is tidied to match what's actually in the form
        await expect(page).toHaveURL(/\?dept=DH&hours=8&status=associate&lab=4&final=8$/);
    });

    test('anything in a link that doesn\'t fit is ignored', async ({ page }) => {
        await page.goto('/pay.html?dept=NOPE&hours=abc&status=boss&lecture=-3');
        await expect(page.locator('#dept')).toHaveValue('-');
        await expect(page.locator('#hours')).toHaveValue('0');
        await expect(page.locator('input[name="status"]:checked')).toHaveCount(0);
        await expect(page.locator('#lecture')).toHaveValue('0');
        await expect(page).toHaveURL(/\/pay\.html$/);
    });

    test('Copy link copies the address and says so', async ({ page, context }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await page.goto('/pay.html');
        await fillForm(page, { dept: 'ACCT', hours: 5 });
        await page.click('#copyLinkBtn');
        const status = page.locator('#share-status');
        await expect(status).toHaveText(/^Link copied\./);
        await expect(status).toHaveAttribute('role', 'status');
        const copied = await page.evaluate(() => navigator.clipboard.readText());
        expect(copied).toMatch(/^http:\/\/localhost:\d+\/pay\.html\?dept=ACCT&hours=5$/);
        // A change to the entries clears the old message
        await page.fill('#hours', '6');
        await expect(status).toHaveText('');
    });

    test('if copying is blocked, the link is shown to copy by hand', async ({ page }) => {
        await page.goto('/pay.html');
        await page.evaluate(() => {
            navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'));
        });
        await fillForm(page, { dept: 'ACCT', hours: 5 });
        await page.click('#copyLinkBtn');
        await expect(page.locator('#share-fallback')).toBeVisible();
        const box = page.getByLabel('Copy this link:');
        await expect(box).toBeFocused();
        await expect(box).toHaveValue(/\/pay\.html\?dept=ACCT&hours=5$/);
        await expect(page.locator('#share-status')).toContainText('didn’t allow copying');
    });
});

test.describe('Remembered department', () => {
    test('the department picked is chosen again on the next visit', async ({ page }) => {
        await page.goto('/pay.html');
        // DH shares its full load with ART Studio, so this also checks the
        // right one comes back
        await fillForm(page, { dept: 'DH', hours: 8 });
        await page.goto('/pay.html'); // a fresh visit, with nothing in the address
        await expect(page.locator('#dept option:checked')).toHaveText('DH');
        await expect(page.locator('#hours')).toHaveValue('0'); // only the department
        await expect(page).toHaveURL(/\/pay\.html\?dept=DH$/);
        // Nothing but the department's name is saved
        const saved = await page.evaluate(() => ({ ...localStorage }));
        expect(saved).toEqual({ dept: 'DH' });
    });

    test('a link\'s department wins, and doesn\'t replace the saved one', async ({ page }) => {
        await page.goto('/pay.html');
        await fillForm(page, { dept: 'ACCT' });
        await page.goto('/pay.html?dept=DH&hours=8');
        await expect(page.locator('#dept option:checked')).toHaveText('DH');
        await page.goto('/pay.html');
        await expect(page.locator('#dept option:checked')).toHaveText('ACCT');
    });

    test('Reset Form forgets it', async ({ page }) => {
        await page.goto('/pay.html');
        await fillForm(page, { dept: 'ACCT' });
        await page.click('#resetBtn');
        await page.goto('/pay.html');
        await expect(page.locator('#dept')).toHaveValue('-');
    });
});

test.describe('What\'s this? definitions', () => {
    const SUMMARIES = [
        'How is parity pay worked out?',
        'What’s a full load?',
        'What are contact hours?',
        'Which status am I?',
        'Lecture or lab?'
    ];

    test('each opens and closes from the keyboard', async ({ page }) => {
        await page.goto('/pay.html');
        await expect(page.locator('details.define summary')).toHaveText(SUMMARIES);
        for (const text of SUMMARIES) {
            const details = page.locator('details.define', { has: page.getByText(text, { exact: true }) });
            const body = details.locator('.define-body');
            await expect(body).toBeHidden();
            await details.locator('summary').focus();
            await page.keyboard.press('Enter');
            await expect(body).toBeVisible();
            await page.keyboard.press('Space');
            await expect(body).toBeHidden();
        }
    });

    test('the Step A explanations match qtr_pay', async ({ page }) => {
        await page.goto('/pay.html');
        const qtrPay = await page.evaluate(() => qtr_pay);
        const dollars = n => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
        const annual = Number((await page.locator('#step-a-annual').textContent()).replace(/[$,]/g, ''));
        expect(Math.round(annual / 3 * 0.72), 'Step A ÷ 3 × 72%').toBe(qtrPay);
        // Every copy on the page (the intro, the note and the glossary) agrees
        for (const text of await page.locator('[data-step-a]').allTextContents()) {
            expect(text, 'Step A').toBe(dollars(annual));
        }
        const quarterCopies = page.locator('[data-qtr-pay]');
        await expect(quarterCopies).toHaveCount(3);
        for (const text of await quarterCopies.allTextContents()) {
            expect(text, 'full-load quarterly pay').toBe(dollars(qtrPay));
        }
        // The worked example: 10 of a 15-hour full load
        await expect(page.locator('.info-card .define-body')).toContainText(dollars(qtrPay * 10 / 15));
    });
});

test.describe('How your pay grows', () => {
    test('charts both methods up to a full load, with a table version', async ({ page }) => {
        await page.goto('/pay.html');
        await fillForm(page, { dept: 'ACCT', hours: 10, status: 'adjunct', lecture: 6, lab: 4 });
        const card = page.locator('.growth');
        await expect(card.locator('.growth-sentence')).toHaveText('With your mix of lecture and lab, parity pay is higher at every load from 1 to 15 contact hours a week.');
        await expect(card.locator('svg .growth-parity')).toHaveCount(1);
        await expect(card.locator('svg .growth-hourly')).toHaveCount(1);
        // The drawing is hidden from screen readers; the table carries the numbers
        await expect(card.locator('.growth-plot').locator('xpath=..')).toHaveAttribute('aria-hidden', 'true');
        await card.getByText('Show as a table').click();
        await expect(card.locator('.growth-table')).toBeVisible();
        const rows = card.locator('.growth-table tbody tr');
        await expect(rows).toHaveCount(15);
        await expect(rows.nth(9)).toHaveText(/10 \(you\)\s*\$13,244\s*\$8,049/);
        // Rows still line up with the main estimate at 15 hours: 15/15 × $19,866
        await expect(rows.nth(14)).toContainText('$19,866');
        // The table stays open while entries change
        await page.fill('#lab', '3');
        await expect(card.locator('.growth-table')).toBeVisible();
    });

    test('says where hourly pay stops being higher', async ({ page }) => {
        await page.goto('/pay.html');
        // Hourly: 8 finals = $1,323.60 plus $854.80 an hour; parity $1,324.40 an hour
        await fillForm(page, { dept: 'ACCT', hours: 1, status: 'adjunct', lecture: 1, final: 8 });
        await expect(page.locator('.growth-sentence')).toHaveText('With only lecture hours, hourly pay is higher up to 2 contact hours a week. From 3, parity pay is higher.');
    });

    test('says "only lab hours" when there are no lecture hours', async ({ page }) => {
        await page.goto('/pay.html');
        // Parity $1,324.40 an hour beats hourly's $730.10 (lab rate × 10) at every load
        await fillForm(page, { dept: 'ACCT', hours: 5, status: 'adjunct', lab: 5 });
        await expect(page.locator('.growth-sentence')).toHaveText('With only lab hours, parity pay is higher at every load from 1 to 15 contact hours a week.');
    });

    test('in a department with a big full load, hourly can be higher all the way', async ({ page }) => {
        await page.goto('/pay.html');
        // LIBR's full load is 35, so parity pays $567.60 an hour against $854.80
        await fillForm(page, { dept: 'LIBR', hours: 5, status: 'adjunct', lecture: 5 });
        await expect(page.locator('.growth-sentence')).toHaveText('With only lecture hours, hourly pay is higher at every load from 1 to 35 contact hours a week.');
    });

    test('only appears once both methods can be compared', async ({ page }) => {
        await page.goto('/pay.html');
        await fillForm(page, { dept: 'ACCT', hours: 5 });
        await expect(page.locator('.growth')).toHaveCount(0);
        await fillForm(page, { status: 'adjunct', final: 1 }); // no lecture or lab hours yet
        await expect(page.locator('.growth')).toHaveCount(0);
        await page.fill('#lecture', '5');
        await expect(page.locator('.growth')).toHaveCount(1);
    });

    test('redraws to fit when the window changes size', async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto('/pay.html');
        await fillForm(page, { dept: 'ACCT', hours: 5, status: 'adjunct', lecture: 5 });
        await page.setViewportSize({ width: 390, height: 844 });
        await expect.poll(() => page.evaluate(() => {
            const plot = document.getElementById('growth-plot');
            return Math.abs(plot.querySelector('svg').getAttribute('width') - plot.clientWidth);
        })).toBe(0);
    });
});

test.describe('Share on phones', () => {
    // A phone: touch screen, and a share menu we can watch instead of a real one
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    test.beforeEach(async ({ page }) => {
        await page.addInitScript(() => {
            window.sharedWith = null;
            navigator.share = async data => {
                if (window.shareFails) {
                    throw new DOMException(window.shareFails, window.shareFails);
                }
                window.sharedWith = data;
            };
        });
    });

    test('the button opens the share menu with the estimate link', async ({ page }) => {
        await page.goto('/pay.html');
        await fillForm(page, { dept: 'ACCT', hours: 5 });
        const button = page.locator('#copyLinkBtn');
        await expect(button).toHaveText('Share link to this estimate');
        await button.click();
        const shared = await page.evaluate(() => window.sharedWith);
        expect(shared.title).toBe('Clark College Adjunct Pay Estimator');
        expect(shared.url).toMatch(/\/pay\.html\?dept=ACCT&hours=5$/);
    });

    test('closing the share menu does nothing; other failures fall back to copying', async ({ page, context }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await page.goto('/pay.html');
        await fillForm(page, { dept: 'ACCT', hours: 5 });
        await page.evaluate(() => { window.shareFails = 'AbortError'; });
        await page.click('#copyLinkBtn');
        await page.waitForTimeout(200);
        await expect(page.locator('#share-status')).toHaveText('');
        await page.evaluate(() => { window.shareFails = 'NotAllowedError'; });
        await page.click('#copyLinkBtn');
        await expect(page.locator('#share-status')).toHaveText(/^Link copied\./);
    });
});

test('the glossary defines every term, and the intro links to it', async ({ page }) => {
    await page.goto('/pay.html');
    const terms = await page.locator('.glossary dt').allTextContents();
    for (const term of ['Adjunct', 'Affiliate', 'Associate', 'Moonlight', 'Contact hours', 'Full load', 'FTE (full-time equivalent)',
        'Lecture', 'Lab', 'Quarter', 'Step A', 'Parity pay', 'Hourly pay', 'Final exam rate', 'Other Assignment rate']) {
        expect(terms, term).toContain(term);
    }
    await page.getByRole('link', { name: 'See what they mean' }).click();
    await expect(page).toHaveURL(/#glossary-title$/);
    await expect(page.getByRole('heading', { name: 'What the terms mean' })).toBeInViewport();
});
