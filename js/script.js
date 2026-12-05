/*
 * Clark College Adjunct Pay Estimator — js/script.js
 * Written and maintained by Bruce Elgort (Clark College, Computer Technology)
 *
 * If you're picking this app up after me: welcome. Everything the page does
 * lives in this one file. It's plain JavaScript with no build step, no
 * framework and no dependencies (Bootstrap is only used for CSS). Edit it,
 * reload pay.html and you'll see your change.
 *
 * HOW IT WORKS
 *   There is no "Calculate" button. Every change to the form calls update(),
 *   which reads the form, works out both pay methods, and redraws the results.
 *   Faculty are paid the HIGHER of:
 *     - Parity pay  = (contact hours ÷ department full load) × qtr_pay
 *     - Hourly pay  = lecture hrs × 10 wks × lecture rate
 *                   + lab hrs × 10 wks × lab rate
 *                   + final exams × final-exam rate
 *
 * WHAT YOU'LL CHANGE EACH NEW CONTRACT
 *   1. qtr_pay (just below): the parity amount.
 *   2. The `rates` object (below): the hourly rates.
 *      The rates table that people SEE is a separate copy in pay.html.
 *      Update both, or the page will show one set of rates and calculate
 *      with another.
 *   3. Department full loads, if any change: the <option value="..."> numbers
 *      in the department list in pay.html. The value is the number of contact
 *      hours in a full load for that department.
 *
 * RELEASING A NEW VERSION
 *   Bump the version number in all of these so browsers and installed copies
 *   pick up the new files:
 *     - pay.html: the footer ("Version X.Y - date")
 *     - pay.html: ?version=X.Y on the style.css and script.js links
 *     - service-worker.js: CACHE_NAME (this is what clears the old offline copy)
 *     - INSTALL.md: the version line at the bottom
 *   Then run the automated tests (npm test). They also run on GitHub after
 *   every push. See tests/README.md.
 *
 * ACCESSIBILITY
 *   This app must meet WCAG 2.2 AA, so test after every change. A few things
 *   below look unusual and exist only for accessibility. Each one is commented
 *   where it happens. Please don't "simplify" them away without re-testing
 *   with a keyboard, a screen reader, a phone and a checker like WAVE or axe.
 *
 * LAYOUT OF THIS FILE
 *   Pay data → helpers → calculation → rendering → phone results bar →
 *   form events → scroll-to-top button → "Install as App" dialog →
 *   "Report a Bug" button
 *
 * BUG REPORTS
 *   The "Report a Bug" button in the footer emails the address stored,
 *   base64-encoded, in its data-to attribute in pay.html. The comment
 *   above the button explains how to change it.
 */

// ========== PAY DATA (update these each contract) ==========

// Parity pay: what a FULL-LOAD quarter pays a part-time faculty member.
// How to work it out from the contract:
//   1. Take the annual step A salary and divide by 3 quarters.
//   2. Multiply by 72% (parity).
//   2025-2027: $82,775 ÷ 3 = $27,591.67 a quarter × 0.72 = $19,866
// The calculator pro-rates it by the faculty member's share of a full load.
// Earlier contracts, kept for reference:
//   18798.48
//   19362.48
const qtr_pay = 19866; // 2025-2027 contract

// Nursing had its own (higher) rates under an earlier contract. There's no
// nursing option in the form today, and these figures are out of date. They're
// left commented out below so you can see where they'd go if it comes back.
// const qtr_pay_nursing = 24720;

// Hourly rates, 2025-2027 contract. Keep in step with the rates table in pay.html.
// "Other assignment" ($44.65/hr) appears only in that table; the calculator
// doesn't use it. Librarians and counselors are paid at the lecture rate for
// their status.
// The keys (adjunct, affiliate, associate) must match the value="" of the
// status radio buttons in pay.html.
const rates = {
    adjunct: {
        general: {
            lecture_rate: 85.48,
            lab_rate: 73.01,
            final_rate: 165.45
        }
        // ,
        // nursing: {
        //     lecture_rate: 118.97,
        //     lab_rate: 101.61,
        //     final_rate: 230.26
        // }
    },
    affiliate: {
        general: {
            lecture_rate: 96.64,
            lab_rate: 84.04,
            final_rate: 189.09
        }
        // ,
        // nursing: {
        //     lecture_rate: 134.50,
        //     lab_rate: 116.96,
        //     final_rate: 263.16
        // }
    },
    associate: {
        general: {
            lecture_rate: 98.22,
            lab_rate: 85.35,
            final_rate: 191.71
        }
        // ,
        // nursing: {
        //     lecture_rate: 136.69,
        //     lab_rate: 118.78,
        //     final_rate: 266.80
        // }
    },
    // Placeholder from older versions; nothing selects it now, but it's harmless.
    default: {
        general: {
            lecture_rate: 0,
            lab_rate: 0,
            final_rate: 0
        }
        // ,
        // nursing: {
        //     lecture_rate: 0,
        //     lab_rate: 0,
        //     final_rate: 0
        // }
    }
};

// Lecture and lab hours are entered PER WEEK; a quarter is 10 teaching weeks.
// Final exams are a flat amount each, not multiplied by weeks.
const WEEKS_PER_QUARTER = 10;

// How each status is named in the results ("Adjunct rates, 10-week quarter.")
const STATUS_NAMES = { adjunct: 'Adjunct', affiliate: 'Affiliate / Moonlight', associate: 'Associate' };

// ========== HELPERS ==========

// 1234567.5 → "1,234,567.5" (works on numbers or numeric strings)
function formatNumber(num) {
    return num.toString().replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1,');
}

// 1234.5 → "$1,234.50"
function formatMoney(amount) {
    return '$' + formatNumber(amount.toFixed(2));
}

// True when someone has asked their device to "reduce motion". Every animation
// in this file checks it and jumps straight to the end instead (WCAG 2.3.3).
function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function scrollBehavior() {
    return prefersReducedMotion() ? 'auto' : 'smooth';
}

// plural(1, 'hr', 'hrs') → 'hr'; plural(3, 'hr', 'hrs') → 'hrs'
function plural(n, one, many) {
    return n === 1 ? one : many;
}

// ========== CALCULATION ==========

// The ids of the four number boxes (each has − / + buttons) in pay.html
const NUMBER_FIELDS = ['hours', 'lecture', 'lab', 'final'];

// Returns a field's value as a whole number, kept within the min/max set on
// the <input> in pay.html. Blank or junk counts as 0. To change a limit
// (for example, the most final exams allowed), change min/max in pay.html.
function fieldValue(id) {
    const input = document.getElementById(id);
    const v = parseInt(input.value, 10);
    if (isNaN(v)) {
        return 0;
    }
    return Math.min(Math.max(v, parseInt(input.min, 10)), parseInt(input.max, 10));
}

// 'adjunct' | 'affiliate' | 'associate', or '-' if no status is picked yet
function selectedStatus() {
    const checked = document.querySelector('input[name="status"]:checked');
    return checked ? checked.value : '-';
}

// Snapshot of everything the person has entered. deptLoad is null until a
// department is chosen.
function readForm() {
    const dept = document.getElementById('dept');
    return {
        deptLoad: dept.value === '-' ? null : parseInt(dept.value, 10),
        deptName: dept.value === '-' ? '' : dept.options[dept.selectedIndex].text,
        hours: fieldValue('hours'),
        status: selectedStatus(),
        lecture: fieldValue('lecture'),
        lab: fieldValue('lab'),
        final: fieldValue('final')
    };
}

// Works out whichever methods have enough input. Returns:
//   parity: { amount } or null if department/contact hours are missing
//   hourly: { amount, lines: [{ text, amount }] } or null if status/hours are missing
//   winner: 'parity' | 'hourly' | 'tie', or null if neither can be calculated
// The `lines` are the "show the math" rows displayed under hourly pay.
function calculate(f) {
    let parity = null;
    if (f.deptLoad && f.hours > 0) {
        parity = { amount: (f.hours / f.deptLoad) * qtr_pay };
    }

    let hourly = null;
    if (f.status !== '-' && (f.lecture + f.lab + f.final) > 0) {
        const r = rates[f.status].general;
        const lines = [];
        if (f.lecture > 0) {
            lines.push({
                text: `${f.lecture} lecture ${plural(f.lecture, 'hr', 'hrs')} × ${WEEKS_PER_QUARTER} wks × ${formatMoney(r.lecture_rate)}`,
                amount: f.lecture * WEEKS_PER_QUARTER * r.lecture_rate
            });
        }
        if (f.lab > 0) {
            lines.push({
                text: `${f.lab} lab ${plural(f.lab, 'hr', 'hrs')} × ${WEEKS_PER_QUARTER} wks × ${formatMoney(r.lab_rate)}`,
                amount: f.lab * WEEKS_PER_QUARTER * r.lab_rate
            });
        }
        if (f.final > 0) {
            lines.push({
                text: `${f.final} final ${plural(f.final, 'exam', 'exams')} × ${formatMoney(r.final_rate)}`,
                amount: f.final * r.final_rate
            });
        }
        hourly = { amount: lines.reduce((sum, l) => sum + l.amount, 0), lines };
    }

    // Compare whole cents, not raw decimals. Otherwise two amounts that both
    // DISPLAY as $4,190.05 could still declare a "winner" by a fraction of a cent.
    let winner = null;
    if (parity && hourly) {
        const p = Math.round(parity.amount * 100);
        const h = Math.round(hourly.amount * 100);
        winner = p > h ? 'parity' : h > p ? 'hourly' : 'tie';
    } else if (parity) {
        winner = 'parity';
    } else if (hourly) {
        winner = 'hourly';
    }

    return { parity, hourly, winner };
}

// ========== RENDERING ==========

// The wording for the big navy results box: kicker ("You'll be paid"), the
// amount, and a line explaining which method won. The same words are used for
// the screen-reader announcement in update(), so the two never disagree.
// Returns null when there's nothing to show yet.
function headline(result) {
    const { parity, hourly, winner } = result;
    if (!winner) {
        return null;
    }
    if (parity && hourly) {
        if (winner === 'tie') {
            return { kicker: 'You’ll be paid', amount: parity.amount, method: 'Parity and hourly pay are the same' };
        }
        const best = winner === 'parity' ? parity : hourly;
        const other = winner === 'parity' ? hourly : parity;
        return {
            kicker: 'You’ll be paid',
            amount: best.amount,
            method: `${winner === 'parity' ? 'Parity pay' : 'Hourly pay'} — ${formatMoney(best.amount - other.amount)} more than ${winner === 'parity' ? 'hourly' : 'parity'} pay`
        };
    }
    if (parity) {
        return { kicker: 'Estimated parity pay', amount: parity.amount, method: 'Add your hourly-pay details to compare' };
    }
    return { kicker: 'Estimated hourly pay', amount: hourly.amount, method: 'Add your department and contact hours to compare' };
}

// The "Parity pay" card under the results box. Until there's enough input it
// shows a dashed placeholder telling the person what's still needed. The
// green "Higher" badge only appears when both methods can be compared.
// (Only numbers and our own department names go into this HTML, never free
// text typed by the user, so building it as a string is safe.)
function parityCardHtml(f, result) {
    const { parity, winner } = result;
    if (!parity) {
        return `<div class="method-card is-pending">
            <h3>Parity pay</h3>
            <p class="method-hint">Choose your department and the number of contact hours you teach.</p>
        </div>`;
    }
    const higher = winner === 'parity' && result.hourly;
    return `<div class="method-card${higher ? ' is-higher' : ''}">
        <h3>Parity pay${higher ? '<span class="badge-higher">Higher</span>' : ''}</h3>
        <p class="method-amount">${formatMoney(parity.amount)}</p>
        <ul class="math">
            <li><span>${f.hours} of ${f.deptLoad} contact hours</span><span class="math-note">full load for ${f.deptName}</span></li>
            <li><span>× ${formatMoney(qtr_pay)}</span><span class="math-note">full-load quarterly pay at 72% parity</span></li>
        </ul>
    </div>`;
}

// The "Hourly pay" card: same idea as the parity card, with one math line
// per kind of work (lecture, lab, finals).
function hourlyCardHtml(f, result) {
    const { hourly, winner } = result;
    if (!hourly) {
        const need = f.status === '-'
            ? 'Choose your status and enter your lecture hours, lab hours or final exams.'
            : 'Enter your lecture hours, lab hours or final exams.';
        return `<div class="method-card is-pending">
            <h3>Hourly pay</h3>
            <p class="method-hint">${need}</p>
        </div>`;
    }
    const higher = winner === 'hourly' && result.parity;
    const lines = hourly.lines
        .map(l => `<li><span>${l.text}</span><span class="math-amount">${formatMoney(l.amount)}</span></li>`)
        .join('');
    return `<div class="method-card${higher ? ' is-higher' : ''}">
        <h3>Hourly pay${higher ? '<span class="badge-higher">Higher</span>' : ''}</h3>
        <p class="method-amount">${formatMoney(hourly.amount)}</p>
        <ul class="math">${lines}</ul>
        <p class="math-footnote">${STATUS_NAMES[f.status]} rates, ${WEEKS_PER_QUARTER}-week quarter.</p>
    </div>`;
}

// The big dollar amount "counts" from its old value to the new one over about
// half a second. With reduce-motion on, it just shows the new value.
// Screen readers don't hear the counting: the box is aria-hidden in pay.html,
// and they get one sentence from #results-summary instead (see update()).
let shownAmount = 0;   // the number currently on screen, mid-count included
let countFrame = null; // pending animation frame, so a new count cancels the old one
function animateAmount(el, to) {
    cancelAnimationFrame(countFrame);
    const from = shownAmount;
    if (prefersReducedMotion() || Math.abs(to - from) < 0.005) {
        el.textContent = formatMoney(to);
        shownAmount = to;
        return;
    }
    const start = performance.now();
    const duration = 550; // ms
    const tick = now => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3); // fast start, gentle finish
        shownAmount = from + (to - from) * eased;
        el.textContent = formatMoney(t < 1 ? shownAmount : to);
        if (t < 1) {
            countFrame = requestAnimationFrame(tick);
        } else {
            shownAmount = to;
        }
    };
    countFrame = requestAnimationFrame(tick);
}

// The two comparison bars (parity vs hourly) inside the results box. They only
// appear once both methods have a number. The larger amount fills the track,
// and the smaller is scaled against it (never below 2% so it stays visible).
// The winning bar is drawn in mint via the .is-win class.
function renderBars(result) {
    const bars = document.getElementById('results-bars');
    if (!(result.parity && result.hourly)) {
        bars.hidden = true;
        return;
    }
    bars.hidden = false;
    const max = Math.max(result.parity.amount, result.hourly.amount);
    ['parity', 'hourly'].forEach(method => {
        const row = bars.querySelector(`[data-method="${method}"]`);
        const amount = result[method].amount;
        row.classList.toggle('is-win', result.winner === method);
        row.querySelector('.bar-fill').style.width = `${Math.max(2, (amount / max) * 100)}%`;
        row.querySelector('.bar-value').textContent = '$' + formatNumber(Math.round(amount).toString());
    });
}

// The numbered circles beside each step turn into green check marks when that
// step is filled in. Color and a check mark alone aren't enough for screen
// readers, so each step heading also gets hidden text: "(complete)".
function renderSteps(f) {
    const done = {
        1: !!f.deptLoad,
        2: f.hours > 0,
        3: f.status !== '-' && (f.lecture + f.lab + f.final) > 0
    };
    Object.entries(done).forEach(([n, complete]) => {
        document.querySelector(`.step-num[data-step="${n}"]`).classList.toggle('is-done', complete);
        document.querySelector(`#step${n}-title .step-state`).textContent = complete ? ' (complete)' : '';
    });
}

let currentBar = null; // { label, amount } shown in the phone bar, or null
let lastSentence = '';  // last thing announced to screen readers

// The heart of the app: called after EVERY change to the form. Reads the
// form, calculates, and redraws the results box, bars, cards and phone bar.
function update() {
    const f = readForm();
    const result = calculate(f);
    const h = headline(result);
    const hero = document.getElementById('results-hero');
    const visual = document.getElementById('results-visual');

    renderSteps(f);
    hero.classList.toggle('is-empty', !h);
    document.getElementById('results-empty').hidden = !!h;
    visual.hidden = !h;

    // Screen-reader announcement (WCAG 4.1.3). #results-summary is an
    // aria-live region, so anything written to it is read aloud. Only write
    // when the sentence actually changes; otherwise every keystroke would be
    // re-announced.
    const sentence = h ? `${h.kicker} ${formatMoney(h.amount)}. ${h.method}.` : (lastSentence ? 'Estimate cleared.' : '');
    if (sentence !== lastSentence) {
        document.getElementById('results-summary').textContent = sentence;
        const amountChanged = h && !lastSentence.includes(formatMoney(h.amount));
        lastSentence = sentence;
        if (amountChanged) {
            // Brief green glow so sighted users notice the total changed.
            // Removing the class and reading offsetWidth restarts the CSS
            // animation even if it's already running.
            hero.classList.remove('is-updated');
            void hero.offsetWidth;
            hero.classList.add('is-updated');
        }
    }

    if (h) {
        document.getElementById('results-kicker').textContent = h.kicker;
        document.getElementById('results-method').textContent = h.method;
        animateAmount(document.getElementById('results-amount'), h.amount);
        renderBars(result);
    } else {
        shownAmount = 0; // so the next result counts up from $0
    }

    document.getElementById('results-detail').innerHTML = h
        ? `<div class="method-grid">${parityCardHtml(f, result)}${hourlyCardHtml(f, result)}</div>`
        : '';

    if (h) {
        const label = result.winner === 'tie' ? 'Parity = hourly pay'
            : result.winner === 'parity' ? 'Parity pay' : 'Hourly pay';
        currentBar = { label, amount: formatMoney(h.amount) };
    } else {
        currentBar = null;
    }
    updateResultsBar();
}

// ========== PHONE RESULTS BAR ==========
// On phones the results are far below the form, so a small bar pinned to the
// bottom of the screen shows the current total while someone fills in the form.
// Tapping it jumps to the full results. It hides itself once the real results
// box scrolls into view.

const resultsPanel = document.getElementById('results');
const resultsBar = document.getElementById('resultsBar');
const scrollTopBtn = document.getElementById('scrollTopBtn');
// Only on phone/tablet-width screens that are tall enough. On a phone turned
// sideways the bar would cover too much of the form, so it stays hidden there.
// Keep these numbers in sync with the matching @media rule in css/style.css.
const narrowScreen = window.matchMedia('(max-width: 991.98px) and (min-height: 500px)');
let resultsInView = false;

function updateResultsBar() {
    const show = !!currentBar && narrowScreen.matches && !resultsInView;
    if (currentBar) {
        document.getElementById('resultsBarLabel').textContent = currentBar.label;
        document.getElementById('resultsBarAmount').textContent = currentBar.amount;
    }
    resultsBar.hidden = !show;
    // These classes add bottom padding and scroll-padding in the CSS so the
    // bar never sits on top of the footer or the field someone is using.
    document.body.classList.toggle('has-results-bar', show);
    document.documentElement.classList.toggle('has-results-bar', show);
}

// WCAG 2.4.11 (Focus Not Obscured): when someone Tabs to a field, it must not
// end up hidden behind the pinned bar or the back-to-top button. The CSS
// scroll-padding handles this in most browsers; this is the backup that
// scrolls the field up just enough to clear them.
document.addEventListener('focusin', e => {
    if (resultsBar.hidden || e.target === resultsBar || e.target === scrollTopBtn) {
        return;
    }
    const r = e.target.getBoundingClientRect();
    const tops = [resultsBar, scrollTopBtn]
        .filter(el => !el.hidden && getComputedStyle(el).display !== 'none')
        .map(el => el.getBoundingClientRect().top);
    const clearLine = Math.min(...tops) - 8;
    if (r.bottom > clearLine) {
        window.scrollBy({ top: r.bottom - clearLine, behavior: 'auto' });
    }
});

// Watch the big results box. The bar hides only once most of that box is on
// screen ABOVE where the bar sits (the -100px bottom margin), so the total is
// never missing from view during the hand-off.
new IntersectionObserver(entries => {
    resultsInView = entries[0].isIntersecting;
    updateResultsBar();
}, { rootMargin: '0px 0px -100px 0px', threshold: 0.6 }).observe(document.getElementById('results-hero'));

narrowScreen.addEventListener('change', updateResultsBar);

// Jump to the results and move keyboard/screen-reader focus to their heading,
// so focus doesn't stay stranded on a bar that has just disappeared.
resultsBar.addEventListener('click', () => {
    resultsPanel.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    document.getElementById('results-title').focus({ preventScroll: true });
});

// ========== FORM EVENTS ==========

document.getElementById('dept').addEventListener('change', update);
document.querySelectorAll('input[name="status"]').forEach(radio => radio.addEventListener('change', update));

// Number boxes: recalculate on every keystroke. When the person leaves the
// box, tidy what they typed (for example, 99 becomes the max, blank becomes 0).
NUMBER_FIELDS.forEach(id => {
    const input = document.getElementById(id);
    input.addEventListener('input', () => { update(); syncStepperButtons(id); });
    input.addEventListener('change', () => {
        input.value = fieldValue(id);
        update();
        syncStepperButtons(id);
    });
});

// Grays out − at the minimum and + at the maximum.
// This uses aria-disabled, NOT the disabled attribute, on purpose: a truly
// disabled button drops keyboard focus, so someone pressing − with Enter would
// suddenly lose their place on the page when they hit 0. The click handler
// below ignores presses while aria-disabled is "true".
function syncStepperButtons(id) {
    const input = document.getElementById(id);
    const v = fieldValue(id);
    document.querySelectorAll(`.stepper-btn[data-target="${id}"]`).forEach(btn => {
        const atLimit = btn.dataset.delta === '-1' ? v <= parseInt(input.min, 10) : v >= parseInt(input.max, 10);
        btn.setAttribute('aria-disabled', atLimit ? 'true' : 'false');
    });
}

// The − / + buttons. Each has data-target (the id of its number box) and
// data-delta (-1 or 1) in pay.html.
document.querySelectorAll('.stepper-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const id = btn.dataset.target;
        const input = document.getElementById(id);
        if (btn.getAttribute('aria-disabled') === 'true') {
            input.value = fieldValue(id); // e.g. a blank box shows 0
            return;
        }
        input.value = fieldValue(id) + parseInt(btn.dataset.delta, 10);
        input.value = fieldValue(id); // re-read to keep it within min/max
        syncStepperButtons(id);
        update();
        // A screen reader only hears "Increase lecture hours, button" on a
        // press, not the new number, so announce it: "Lecture hours: 3".
        const label = document.querySelector(`label[for="${id}"]`).textContent.trim();
        document.getElementById('stepper-status').textContent = `${label}: ${input.value}`;
    });
});

// Reset Form: clear everything, then put focus back on the first field so
// keyboard users start at the top (rather than being left on a button at the
// bottom of the form).
document.getElementById('resetBtn').addEventListener('click', () => {
    document.getElementById('dept').value = '-';
    NUMBER_FIELDS.forEach(id => {
        document.getElementById(id).value = '0';
        syncStepperButtons(id);
    });
    document.querySelectorAll('input[name="status"]').forEach(radio => { radio.checked = false; });
    update();

    document.getElementById('calculator-form').scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    document.getElementById('dept').focus({ preventScroll: true });
});

// Run once at startup. Browsers also refill the form with earlier entries when
// someone comes back with the Back button ("pageshow"), so recalculate then
// too, or the results would be blank next to a filled-in form.
function refreshAll() {
    NUMBER_FIELDS.forEach(syncStepperButtons);
    update();
}
refreshAll();
window.addEventListener('pageshow', refreshAll);

// ========== SCROLL TO TOP ==========
// (scrollTopBtn is defined up in the phone-results-bar section, which also uses it.)

window.addEventListener('scroll', () => {
    scrollTopBtn.classList.toggle('show', window.scrollY > 300);
});

scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
});

// ========== "INSTALL AS APP" DIALOG ==========
// The footer button opens a dialog with install steps for the person's device
// (iPhone/iPad, Android or desktop). It follows the standard accessible
// dialog pattern: focus moves into it, Tab stays inside it, Esc or the close
// button shuts it, and focus returns to the button that opened it.
document.addEventListener('DOMContentLoaded', () => {
    const installHelpBtn = document.getElementById('installHelp');
    const installModal = document.getElementById('installModal');
    const closeModalBtn = document.getElementById('closeModal');
    // Everything behind the dialog. It's made `inert` while the dialog is open
    // so screen readers and the keyboard can't wander into the page underneath.
    // If you add a new top-level element to pay.html, add it here too.
    const background = document.querySelectorAll('body > header, body > main, body > aside, body > footer, #scrollTopBtn, #resultsBar');
    let opener = null;

    // A best guess from the browser's user-agent string. If it guesses wrong,
    // the person just sees the instructions for the wrong device, so nothing breaks.
    function detectPlatform() {
        const userAgent = navigator.userAgent || navigator.vendor || window.opera;
        if (/iPad|iPhone|iPod/.test(userAgent) && !window.MSStream) {
            return 'ios';
        }
        if (/android/i.test(userAgent)) {
            return 'android';
        }
        return 'desktop';
    }

    function showInstallInstructions() {
        const platform = detectPlatform();
        document.getElementById('iosInstructions').style.display = platform === 'ios' ? 'block' : 'none';
        document.getElementById('androidInstructions').style.display = platform === 'android' ? 'block' : 'none';
        document.getElementById('desktopInstructions').style.display = platform === 'desktop' ? 'block' : 'none';

        opener = document.activeElement;
        installModal.classList.add('show');
        document.body.style.overflow = 'hidden';
        background.forEach(el => { el.inert = true; });
        closeModalBtn.focus();
    }

    function closeInstallModal() {
        installModal.classList.remove('show');
        document.body.style.overflow = '';
        background.forEach(el => { el.inert = false; });
        if (opener) {
            opener.focus();
        }
    }

    // Keeps Tab and Shift+Tab cycling inside the dialog. Modern browsers
    // already do this because of `inert`; this is the backup for older ones.
    function trapFocus(e) {
        const focusable = installModal.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])');
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    }

    installHelpBtn.addEventListener('click', showInstallInstructions);
    closeModalBtn.addEventListener('click', closeInstallModal);

    // Clicking the dimmed area outside the dialog also closes it
    installModal.addEventListener('click', (e) => {
        if (e.target === installModal) {
            closeInstallModal();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (!installModal.classList.contains('show')) {
            return;
        }
        if (e.key === 'Escape') {
            closeInstallModal();
        } else if (e.key === 'Tab') {
            trapFocus(e);
        }
    });
});

// ========== "REPORT A BUG" BUTTON ==========
// Opens the person's email app with a bug report addressed to me. The email
// body is filled in with what I need to reproduce a problem: the app version,
// the browser and screen, and what the person had entered. They see all of it
// in their email app and can edit or delete anything before sending.
//
// The address isn't written anywhere in the page. It's base64-encoded in the
// button's data-to attribute (see pay.html) and only decoded here, when the
// button is clicked, so bots that harvest email addresses from web pages
// don't find it.

// Builds the mailto: link for the current form, or returns null if data-to
// isn't set up. It's a separate function so the automated tests can check the
// email without actually opening an email app.
function bugReportUrl() {
    const reportBug = document.getElementById('reportBug');
    let to;
    try {
        to = atob(reportBug.dataset.to);
    } catch (err) {
        console.warn('Report a Bug: data-to in pay.html is not a base64-encoded address.');
        return null;
    }
    const f = readForm();
    const version = (document.querySelector('footer').textContent.match(/Version [^\n]+/) || ['Version unknown'])[0].trim();
    const installed = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const body = [
        'What happened?',
        '',
        '',
        'What did you expect to happen?',
        '',
        '',
        '----',
        'Details to help track it down (feel free to edit):',
        `App: ${version}`,
        `Page: ${location.href}`,
        `Browser: ${navigator.userAgent}`,
        `Screen: ${window.innerWidth} x ${window.innerHeight}`,
        `Installed as an app: ${installed ? 'yes' : 'no'}`,
        `Department: ${f.deptLoad === null ? 'not chosen' : `${f.deptName} (full load ${f.deptLoad})`}`,
        `Contact hours: ${f.hours}`,
        `Status: ${f.status === '-' ? 'not chosen' : f.status}`,
        `Lecture hours/week: ${f.lecture}, Lab hours/week: ${f.lab}, Final exams: ${f.final}`
    ].join('\r\n');
    const subject = `Adjunct Pay Estimator bug report (${version.split(' - ')[0]})`;
    return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('reportBug').addEventListener('click', () => {
        const url = bugReportUrl();
        if (url) {
            window.location.href = url;
        }
    });
});
