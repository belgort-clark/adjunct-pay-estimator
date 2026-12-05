// WCAG 2.2 AA checks. axe catches most problems automatically; the other
// tests cover things axe can't see (reflow, text spacing, covered focus).
// Passing these doesn't replace a quick check with a keyboard and a
// screen reader, but a failure here always means something to fix.
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { fillForm, WCAG_TAGS } = require('./helpers');

async function expectNoAxeViolations(page) {
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    const readable = violations.map(v => `${v.id}: ${v.help} (${v.nodes.map(n => n.target.join(' ')).join(', ')})`);
    expect(readable).toEqual([]);
}

const SCREENS = [['desktop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]];
const THEMES = ['light', 'dark'];
// Every check runs in light mode and dark mode, on a computer and a phone
for (const [screen, viewport] of SCREENS) {
    for (const colorScheme of THEMES) test.describe(`${screen}, ${colorScheme} mode`, () => {
        test.use({ viewport, colorScheme });

        test('empty form has no WCAG violations', async ({ page }) => {
            await page.goto('/pay.html');
            await expectNoAxeViolations(page);
        });

        test('filled-in form has no WCAG violations', async ({ page }) => {
            await page.goto('/pay.html');
            await fillForm(page, { dept: 'ACCT', hours: 5, status: 'adjunct', lecture: 3, lab: 2, final: 1 });
            // Open every "What's this?" definition so axe checks those too
            await page.$$eval('details', all => all.forEach(d => { d.open = true; }));
            await expectNoAxeViolations(page);
        });

        test('Install as App dialog has no WCAG violations', async ({ page }) => {
            await page.goto('/pay.html');
            await page.click('#installHelp');
            await expect(page.locator('#installModal')).toBeVisible();
            await expectNoAxeViolations(page);
        });
    });
}

test('index.html fallback page has no WCAG violations', async ({ page }) => {
    // index.html normally forwards straight to pay.html. Strip the forwarding
    // so we can check the "go to the Adjunct Pay Estimator" fallback text.
    await page.route('**/index.html', async route => {
        const body = (await (await route.fetch()).text())
            .replace(/<meta http-equiv="refresh"[^>]*>/, '')
            .replace(/<script>[\s\S]*?<\/script>/, '');
        await route.fulfill({ body, contentType: 'text/html' });
    });
    await page.goto('/index.html');
    await expectNoAxeViolations(page);
});

// WAVE's "Possible heading" alert: a short <p> in big or bold text looks
// like a heading that wasn't marked up as one. Real headings should be <h2>/<h3>;
// big numbers and labels should be <div>s.
test('no paragraphs that look like headings (WAVE "Possible heading")', async ({ page }) => {
    await page.goto('/pay.html');
    await fillForm(page, { dept: 'ACCT', hours: 10, status: 'adjunct', lecture: 6, lab: 4 });
    await page.$$eval('details', all => all.forEach(d => { d.open = true; }));
    const lookLikeHeadings = await page.$$eval('p', ps => ps.filter(p => {
        const style = getComputedStyle(p);
        const size = parseFloat(style.fontSize);
        const bold = parseInt(style.fontWeight, 10) >= 600;
        const text = p.textContent.trim();
        return text && text.length < 50 && p.getClientRects().length && (size > 20 || (size >= 16 && bold));
    }).map(p => p.textContent.trim()));
    expect(lookLikeHeadings).toEqual([]);
});

// WAVE's "Redundant link" alert: two links in a row that go to the same
// place make keyboard and screen-reader users hear the same link twice.
test('no two links in a row go to the same place (WAVE "Redundant link")', async ({ page }) => {
    await page.goto('/pay.html');
    await fillForm(page, { dept: 'ACCT', hours: 10, status: 'adjunct', lecture: 6, lab: 4 });
    const repeats = await page.$$eval('a[href]', links => links
        .filter((link, i) => i > 0 && link.href === links[i - 1].href)
        .map(link => `${link.textContent.trim()} → ${link.href}`));
    expect(repeats).toEqual([]);
});

// WCAG 1.4.10 Reflow + 1.4.12 Text Spacing: at 320px wide, with the text
// spacing people may force on with a browser extension, nothing should
// need sideways scrolling.
test('320px wide with extra text spacing: no sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/pay.html');
    await page.addStyleTag({
        content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }'
    });
    await fillForm(page, { dept: 'ACCT', hours: 5, status: 'associate', lecture: 3, lab: 2, final: 1 });
    await page.$$eval('details', all => all.forEach(d => { d.open = true; }));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, 'pixels of sideways scrolling').toBeLessThanOrEqual(0);
});

// WCAG 2.4.11 Focus Not Obscured: the fixed scroll-to-top button and the
// phone results bar must never cover the "What's this?" definitions, the
// buttons under the results, or the links and buttons near the bottom of the
// page when they have focus.
for (const filled of [false, true]) test(`nothing you can tab to is covered on a phone (${filled ? 'filled-in' : 'empty'} form)`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/pay.html');
    if (filled) {
        await fillForm(page, { dept: 'ACCT', hours: 5 });
    } else {
        // Scrolled down far enough for the "Back to top" button to show
        await page.evaluate(() => window.scrollTo(0, 400));
    }
    const targets = await page.$$eval('a[href], button:not([hidden]), input:not([type="hidden"]), select, summary', els => els.filter(el => el.offsetParent !== null && !el.closest('.install-modal') && el.id !== 'scrollTopBtn' && el.id !== 'resultsBar').map((el, i) => {
        el.dataset.focusCheck = i;
        return i;
    }));
    for (const i of targets) {
        const id = `[data-focus-check="${i}"]`;
        await page.focus(id);
        const covered = await page.evaluate(id => {
            const box = document.querySelector(id).getBoundingClientRect();
            const overlaps = el => {
                if (!el || el.hidden || getComputedStyle(el).display === 'none' || getComputedStyle(el).opacity === '0') return false;
                const r = el.getBoundingClientRect();
                return !(r.right <= box.left || r.left >= box.right || r.bottom <= box.top || r.top >= box.bottom);
            };
            return { scrollTop: overlaps(document.getElementById('scrollTopBtn')), resultsBar: overlaps(document.getElementById('resultsBar')) };
        }, id);
        // The − and + buttons have no text, only an aria-label
        const label = await page.locator(id).evaluate(el => el.getAttribute('aria-label') || el.innerText || el.id);
        expect(covered, `"${label.trim()}" covered by`).toEqual({ scrollTop: false, resultsBar: false });
    }
});
