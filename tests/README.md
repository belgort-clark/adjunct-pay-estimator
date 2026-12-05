# Automated tests

These check the Adjunct Pay Estimator in a real browser, so you know a change
hasn't broken anything before (or right after) it goes live. They run
automatically on GitHub every time something is pushed, and you can run them
on your own computer too.

## What they check

| File | What it covers |
|---|---|
| `calculations.spec.js` | Parity pay, hourly pay and which one wins, using amounts worked out by hand from the contract. Also checks the rates table people **see** matches the rates the calculator **uses**. |
| `accessibility.spec.js` | WCAG 2.2 AA with axe in light and dark mode (desktop, phone, the install dialog, the index.html fallback), 320px reflow with extra text spacing, with every "What's this?" definition open, and that the fixed "Back to top" button and phone results bar never cover anything you can tab to, with the form empty or filled in. |
| `features.spec.js` | index.html forwarding, the "estimate" note and contract link, the install dialog's keyboard behaviour, the Report a Bug email (no real email is ever opened), the print / PDF layout, and the Word document download. |
| `insights.spec.js` | The "How your pay grows" chart and its table, "What one more would add" (including when one more would switch which method pays more), the shareable link (address bar, opening a link, Copy link and its fallback, the share menu on phones), the remembered department (saved on the device, a link's department wins, Reset forgets it), the "What's this?" definitions and the glossary, including that every Step A and full-load amount on the page matches `qtr_pay`. |
| `theme.spec.js` | Light / dark mode: follows the device, the switch works from the keyboard and is remembered, switching back to the device's mode goes back to following it, and printing in dark mode is still black on white. |
| `offline.spec.js` | The app still loads and calculates after the network is cut. |
| `release.spec.js` | The version number matches in all four places, every file the service worker saves for offline use exists, and every icon exists at the size the manifest and page say. |

Passing tests don't replace a quick check with a keyboard and a screen reader
after a visible change, but a failing test always means something to fix.

## Running them on your computer

You need [Node.js](https://nodejs.org) (version 20 or newer) and Google Chrome.

```
npm install     # first time only
npm test
```

All tests should pass in under a minute. `npm run test:report` opens a report
of the last run, with screenshots of anything that failed.

## When a new contract comes out

1. Update `qtr_pay` and the `rates` in `js/script.js`, and the rates table in
   `pay.html` (the steps are at the top of `js/script.js`).
2. Run the tests. The three "wins" tests in `calculations.spec.js` will fail,
   because the pay amounts have changed. Work the new amounts out by hand (the
   comment above each test shows the math) and update the expected text.
3. If the rates table and `rates` don't match, the "rates table" test tells you
   which rate is wrong.

## On GitHub

The **Actions** tab on the repository shows each run. A red ✗ means a test
failed; open the run to see which one. A failed run doesn't stop GitHub Pages
from publishing the change, so fix it promptly.

`tests/server.js` is a tiny web server used only by the tests.
