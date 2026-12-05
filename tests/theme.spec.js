// Light / dark mode: follows the device until someone flips the switch,
// then remembers their choice. Printouts are always light.
const { test, expect } = require('@playwright/test');

const theme = page => page.evaluate(() => document.documentElement.dataset.theme);

test('follows the device setting when nothing has been chosen', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/pay.html');
    expect(await theme(page)).toBe('dark');
    await expect(page.getByRole('switch', { name: 'Dark mode' })).toHaveAttribute('aria-checked', 'true');
    // The device switches back to light while the page is open
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => theme(page)).toBe('light');
    await expect(page.getByRole('switch', { name: 'Dark mode' })).toHaveAttribute('aria-checked', 'false');
});

test('the switch changes the theme and remembers it on the next visit', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/pay.html');
    const darkMode = page.getByRole('switch', { name: 'Dark mode' });
    await expect(darkMode).toHaveAttribute('aria-checked', 'false');
    await darkMode.focus();
    await page.keyboard.press('Enter');
    await expect(darkMode).toHaveAttribute('aria-checked', 'true');
    expect(await theme(page)).toBe('dark');
    // (Polled: colors change over a 0.01ms transition in reduced-motion mode)
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
        .toBe('rgb(11, 18, 32)'); // the dark page color

    // Comes back dark, even though the device is set to light
    await page.reload();
    expect(await theme(page)).toBe('dark');
    await expect(darkMode).toHaveAttribute('aria-checked', 'true');
    // A saved choice beats the device setting changing, too
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.emulateMedia({ colorScheme: 'light' });
    expect(await theme(page)).toBe('dark');

    // Switching back to what the device uses goes back to following the
    // device, rather than saving "light" forever
    await darkMode.click();
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
    await page.reload();
    expect(await theme(page)).toBe('light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => theme(page)).toBe('dark');
});

test('printing in dark mode still gives black on white', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/pay.html?dept=ACCT&hours=5');
    await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
    // (Polled: colors change over a 0.01ms transition in reduced-motion mode)
    await expect.poll(() => page.evaluate(() => ({
        page: getComputedStyle(document.body).backgroundColor,
        card: getComputedStyle(document.querySelector('.method-card')).backgroundColor,
        amount: getComputedStyle(document.querySelector('.method-amount')).color
    }))).toEqual({ page: 'rgb(255, 255, 255)', card: 'rgb(255, 255, 255)', amount: 'rgb(0, 40, 85)' });
});
