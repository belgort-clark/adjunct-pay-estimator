# Clark College Adjunct Pay Estimator

[![Tests](https://github.com/belgort-clark/adjunct-pay-estimator/actions/workflows/tests.yml/badge.svg)](https://github.com/belgort-clark/adjunct-pay-estimator/actions/workflows/tests.yml)

**Use it:** https://belgort-clark.github.io/adjunct-pay-estimator/

Part-time faculty at Clark College are paid the higher of two amounts: **parity
pay** or **hourly pay**. This app works out both from a few answers and shows
which one applies, with the math behind each. It uses the 2025–2027 contract
rates.

![Adjunct Pay Estimator: parity pay versus hourly pay](social/social-card.png)

- **Live results:** there's no Calculate button. The estimate updates as you
  type.
- **Shows its work:** every line of the calculation is listed, so faculty can
  check it against the contract.
- **How your pay grows:** a chart of parity and hourly pay at every load up
  to a full one, with a "You" marker and a one-line takeaway (for example,
  "hourly pay is higher up to 2 contact hours a week"). It can also be shown
  as a table, which is what screen readers use.
- **What one more would add:** how the estimate would change with one more
  lecture hour, lab hour or final exam, including when that would switch
  which method pays more.
- **Shareable link:** the entries are kept in the page address, so a
  bookmark or a copied link brings the same estimate back. "Copy link to
  this estimate" copies it; on phones it opens the phone's share menu.
- **Plain-language definitions:** "What's this?" notes explain full load,
  contact hours, each status, lecture versus lab, and how parity pay is
  worked out, in words taken from the contract.
- **Glossary:** "What the terms mean" defines all the contract vocabulary
  (adjunct, affiliate, FTE, Step A, Other Assignment rate and more) in one
  place.
- **Remembers the department:** the department picked is already chosen on
  the next visit (saved on that device only). Reset Form forgets it.
- **Light and dark mode:** matches the device's setting, with a "Dark mode"
  switch that's remembered. Printouts are always black on white.
- **Print, save as PDF or save as a Word document:** a one-page summary of
  the entries, the estimate and the math, to keep or to check against a
  paycheck. The Word file is built in the browser, with no add-ons.
- **Works offline:** it can be installed on a phone or computer like an app
  (see [INSTALL.md](INSTALL.md)).
- **Accessible:** built to meet WCAG 2.2 AA, and checked automatically on every
  change.
- **Private:** nothing anyone enters is sent anywhere. The entries live only
  in the page address, and are shared only if someone shares the link. The
  only things saved are the department and the light / dark choice, on the
  device itself.

The result is an estimate. The faculty contract and Clark College payroll
determine what anyone is actually paid.

## How pay is calculated

- **Parity pay** = (contact hours ÷ department full load) × full-load quarterly
  pay. For 2025–2027 the full-load quarterly pay is $19,866: annual step A
  salary of $82,775 ÷ 3 quarters × 72%.
- **Hourly pay** = lecture hours × 10 weeks × lecture rate + lab hours × 10
  weeks × lab rate + final exams × final-exam rate. The rates depend on
  status (adjunct, affiliate or associate).
- **Moonlight** (full-time faculty teaching beyond their load) is paid hourly
  pay only, at the affiliate rate. Parity doesn't apply. In Dental Hygiene
  every moonlight hour, labs included, is paid at the lecture rate. Payroll
  works moonlight out from the whole load, so the app says its moonlight
  figure is approximate.

## How it's built

Plain HTML, CSS and JavaScript, with no framework and no build step. Bootstrap
is used for its CSS only. The site is hosted on GitHub Pages straight from the
`main` branch, so anything pushed to `main` goes live within a minute or two.

| File | What it is |
|---|---|
| `pay.html` | The app. Also holds the rates table people see and the department list with each department's full load. |
| `js/script.js` | All the logic. **Start here:** the comment at the top explains how it works and what to change each contract. |
| `css/style.css` | All the styling. |
| `service-worker.js` | Offline support. |
| `index.html` | Forwards the bare address to `pay.html`. |
| `manifest-pwa.json`, `icons/` | What makes it installable. `node icons/make-icons.cjs` makes every icon size, plus `favicon.ico`, from one design. |
| `fonts/` | Atkinson Hyperlegible, self-hosted (SIL Open Font License, see `fonts/OFL.txt`). |
| `social/` | The preview image shown when the link is shared, and the page it was made from. |
| `tests/` | Automated tests (see below). |

## Running it locally

Any static web server works. For example, from this folder:

```
python3 -m http.server 8000
```

Then open http://localhost:8000/pay.html. Offline support only works over
`http://localhost` or HTTPS, not when `pay.html` is opened as a file.

## Updating for a new contract

The steps are in the comment at the top of `js/script.js`. In short:

1. Change `qtr_pay` (annual step A ÷ 3 × 0.72) and the `rates` in
   `js/script.js`.
2. Change the rates table in `pay.html` to match. The page shows one copy of
   the rates and calculates with the other, and a test checks they agree.
   Also update the Step A and full-load figures in the intro, "How is
   parity pay worked out?" and the glossary in `pay.html` (marked
   `data-step-a` and `data-qtr-pay`); a test checks those against `qtr_pay`
   too.
3. Update any department full loads in `pay.html`.
4. Release a new version (below) and update the expected amounts in
   `tests/calculations.spec.js`.

## Releasing a new version

Bump the version number in four places, so browsers and installed copies pick
up the new files:

1. the footer in `pay.html` ("Version X.Y - date")
2. `?version=X.Y` on the `style.css` and `script.js` links in `pay.html`
3. `CACHE_NAME` in `service-worker.js`
4. the last line of `INSTALL.md`

Then run the tests. One of them fails if the four don't match.

## Tests

70 browser tests cover the pay math, WCAG 2.2 AA in light and dark mode
(with axe), working offline, and the release checklist above. They run on
GitHub after every push; the badge at the top shows the latest result. To run them yourself (needs Node.js
and Google Chrome):

```
npm install
npm test
```

[tests/README.md](tests/README.md) has the details.

## Accessibility

Every change has to meet WCAG 2.2 AA. The tests catch most problems, but after
any visible change also try the page with only a keyboard, with a screen
reader, on a phone and zoomed to 400%. Some code looks unusual because it's
there for accessibility. It's commented where it happens, so please don't
"simplify" it away without re-testing.

## Reporting a problem

Use the **Report a Bug** button at the bottom of the app. It starts an email
with the details needed to track the problem down. Or open an
[issue](https://github.com/belgort-clark/adjunct-pay-estimator/issues) here.

## Credits

Created by Professor Emeritus [Bruce Elgort](https://bruceelgort.com), Clark
College Computer Technology Department.
