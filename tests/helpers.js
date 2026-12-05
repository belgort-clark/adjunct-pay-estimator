// Shared helpers for the tests.

// Fills in the form like a person would. Leave out anything you want blank.
//   dept:   the department as it appears in the list, e.g. 'ACCT'
//   status: 'adjunct' | 'affiliate' | 'associate' | 'moonlight'
async function fillForm(page, { dept, hours, status, lecture, lab, final }) {
    if (dept) await page.selectOption('#dept', { label: dept });
    if (hours !== undefined) await page.fill('#hours', String(hours));
    if (status) await page.click(`label[for="status-${status}"]`);
    if (lecture !== undefined) await page.fill('#lecture', String(lecture));
    if (lab !== undefined) await page.fill('#lab', String(lab));
    if (final !== undefined) await page.fill('#final', String(final));
}

// The sentence screen readers hear, e.g.
// "You'll be paid $6,622.00. Parity pay — $2,431.95 more than hourly pay."
function summary(page) {
    return page.locator('#results-summary');
}

// The axe rules that cover WCAG 2.2 level A and AA
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

module.exports = { fillForm, summary, WCAG_TAGS };
