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
 *   4. The "How is parity pay worked out?" note in pay.html quotes Step A
 *      and qtr_pay. A test fails if it stops matching qtr_pay.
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
 *   Pay data → helpers → calculation → rendering (including "How your pay
 *   grows" and "What one more would add") → phone results bar →
 *   shareable link → remembered department → light / dark mode →
 *   form events → scroll-to-top button → "Install as App" dialog →
 *   "Report a Bug" button → print / save as PDF → save as Word document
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
// The keys (adjunct, affiliate, associate, moonlight) must match the value=""
// of the status radio buttons in pay.html. Moonlight has no rates of its own:
// see rates.moonlight below.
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

// Full-time faculty teaching moonlight are paid the affiliate rate
// (contract Article VI.G), and only hourly: parity pay is for part-time
// faculty who don't hold another job at the College.
rates.moonlight = rates.affiliate;
const HOURLY_ONLY = ['moonlight'];

// Moonlight in these departments is paid at the lecture rate for every hour,
// labs included (contract Article VI.G names Nursing and Dental Hygiene).
// The names must match the department list in pay.html exactly. There's no
// Nursing option in that list today; if one comes back, add its name here.
const MOONLIGHT_LECTURE_RATE_DEPTS = ['DH'];

// True when this person's lab hours are paid at the lecture rate
function labAtLectureRate(f) {
    return f.status === 'moonlight' && MOONLIGHT_LECTURE_RATE_DEPTS.includes(f.deptName);
}

// Lecture and lab hours are entered PER WEEK; a quarter is 10 teaching weeks.
// Final exams are a flat amount each, not multiplied by weeks.
const WEEKS_PER_QUARTER = 10;

// How each status is named in the results and the printout
const STATUS_NAMES = { adjunct: 'Adjunct', affiliate: 'Affiliate', associate: 'Associate', moonlight: 'Moonlight' };

// The note under the hourly math: "Adjunct rates, 10-week quarter." For
// moonlight it also says the estimate is approximate: payroll works moonlight
// out from the person's whole load (in-load teaching, release time and all,
// contract Article VI.G), which this app doesn't ask for.
function ratesNote(f) {
    if (f.status !== 'moonlight') {
        return `${STATUS_NAMES[f.status]} rates, ${WEEKS_PER_QUARTER}-week quarter.`;
    }
    return [
        `Affiliate rates (used for moonlight), ${WEEKS_PER_QUARTER}-week quarter.`,
        labAtLectureRate(f) ? `${f.deptName} moonlight is paid at the lecture rate, labs included.` : '',
        'Payroll works moonlight pay out from your whole load, so its figure may differ.'
    ].filter(Boolean).join(' ');
}

// Why there's no parity pay for a status, or '' if parity applies
function noParityReason(status) {
    return HOURLY_ONLY.includes(status) ? 'Doesn’t apply: moonlight work is paid hourly only.' : '';
}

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

// 'adjunct' | 'affiliate' | 'associate' | 'moonlight', or '-' if no status
// is picked yet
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
//   parity: { amount } or null if department/contact hours are missing, or
//           the status is paid hourly only (moonlight)
//   hourly: { amount, lines: [{ text, amount }] } or null if status/hours are missing
//   winner: 'parity' | 'hourly' | 'tie', or null if neither can be calculated
// The `lines` are the "show the math" rows displayed under hourly pay.
function calculate(f) {
    let parity = null;
    if (f.deptLoad && f.hours > 0 && !HOURLY_ONLY.includes(f.status)) {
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
            const labRate = labAtLectureRate(f) ? r.lecture_rate : r.lab_rate;
            lines.push({
                text: `${f.lab} lab ${plural(f.lab, 'hr', 'hrs')} × ${WEEKS_PER_QUARTER} wks × ${formatMoney(labRate)}${labAtLectureRate(f) ? ' (lecture rate)' : ''}`,
                amount: f.lab * WEEKS_PER_QUARTER * labRate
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
function headline(result, f = readForm()) {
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
    if (HOURLY_ONLY.includes(f.status)) {
        return { kicker: 'You’ll be paid', amount: hourly.amount, method: 'Hourly pay — moonlight work is paid hourly only' };
    }
    return { kicker: 'Estimated hourly pay', amount: hourly.amount, method: 'Add your department and contact hours to compare' };
}

// The "Parity pay" card under the results box. Until there's enough input it
// shows a dashed placeholder telling the person what's still needed. The
// green "Higher" badge only appears when both methods can be compared.
// (Only numbers and our own department names go into this HTML, never free
// text typed by the user, so building it as a string is safe.)
// The amounts are <div>s, not <p>s: a short, big, bold paragraph looks like
// a heading to checkers such as WAVE ("Possible heading").
function parityCardHtml(f, result) {
    const { parity, winner } = result;
    if (noParityReason(f.status)) {
        return `<div class="method-card">
            <h3>Parity pay</h3>
            <p class="method-hint">${noParityReason(f.status)}</p>
        </div>`;
    }
    if (!parity) {
        return `<div class="method-card is-pending">
            <h3>Parity pay</h3>
            <p class="method-hint">Choose your department and the number of contact hours you teach.</p>
        </div>`;
    }
    const higher = winner === 'parity' && result.hourly;
    return `<div class="method-card${higher ? ' is-higher' : ''}">
        <h3>Parity pay${higher ? '<span class="badge-higher">Higher</span>' : ''}</h3>
        <div class="method-amount">${formatMoney(parity.amount)}</div>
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
        <div class="method-amount">${formatMoney(hourly.amount)}</div>
        <ul class="math">${lines}</ul>
        <p class="math-footnote">${ratesNote(f)}</p>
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
        // Math.max: the first frame's timestamp can be a hair before
        // `start`, which would briefly show a negative amount
        const t = Math.min(1, Math.max(0, (now - start) / duration));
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
        row.querySelector('.bar-value').textContent = wholeDollars(amount);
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

// "What one more would add": how the estimate would change with one more
// lecture hour, lab hour or final exam (or, with only parity pay so far, one
// more contact hour). Each row runs calculate() on the person's own entries
// with one number raised by 1, so it can never disagree with the main
// estimate. The contract decides parity on total contact hours (lecture +
// lab), so an extra lecture or lab hour also adds a contact hour.
// Returns [{ label, amount, gain, note }], or [] when there's no estimate.
function whatIfRows(f, result) {
    const now = headline(result, f);
    if (!now) {
        return [];
    }
    const extraContact = f.hours > 0 ? 1 : 0; // 0 when they skipped parity
    const options = result.hourly
        ? [
            { label: 'One more lecture hour a week', add: { lecture: 1, hours: extraContact } },
            { label: 'One more lab hour a week', add: { lab: 1, hours: extraContact } },
            { label: 'One more final exam', add: { final: 1 } }
        ]
        : [{ label: 'One more contact hour a week', add: { hours: 1 } }];
    const methodName = w => (w === 'parity' ? 'Parity pay' : 'Hourly pay');

    return options
        // Leave out anything already at its maximum (set in pay.html)
        .filter(o => Object.entries(o.add).every(([id, n]) => f[id] + n <= parseInt(document.getElementById(id).max, 10)))
        .map(o => {
            const more = { ...f };
            Object.entries(o.add).forEach(([id, n]) => { more[id] += n; });
            const r = calculate(more);
            const amount = headline(r, more).amount;
            const gain = amount - now.amount;
            let note = '';
            if (result.parity && result.hourly) {
                if (r.winner !== result.winner && r.winner !== 'tie') {
                    note = `${methodName(r.winner)} would become the higher one.`;
                } else if (Math.round(gain * 100) === 0) {
                    note = `${methodName(result.winner)} would still be higher.`;
                }
            }
            return { label: o.label, amount, gain, note };
        });
}

// "+$854.80", or "No change" for a gain that rounds to $0.00
function gainText(gain) {
    return Math.round(gain * 100) === 0 ? 'No change' : `+${formatMoney(gain)}`;
}

// The line under each row: "New estimate: $14,568.40." plus any note. With
// no change, just the note ("Parity pay would still be higher.").
function whatIfDetail(row) {
    if (Math.round(row.gain * 100) === 0) {
        return row.note || 'Your estimate would stay the same.';
    }
    return `New estimate: ${formatMoney(row.amount)}.${row.note ? ` ${row.note}` : ''}`;
}

// Shown under both method cards, and in the footnote of the Word document
function whatIfFootnote(result) {
    return result.parity && result.hourly
        ? 'An extra lecture or lab hour also counts as an extra contact hour for parity pay.'
        : '';
}

function whatIfCardHtml(f, result) {
    const rows = whatIfRows(f, result);
    if (!rows.length) {
        return '';
    }
    const items = rows.map(row => `<li><span>${row.label}</span><span class="math-amount">${gainText(row.gain)}</span>` +
        `<span class="math-note whatif-note">${whatIfDetail(row)}</span></li>`).join('');
    const footnote = whatIfFootnote(result);
    return `<div class="method-card whatif">
        <h3>What one more would add</h3>
        <ul class="math">${items}</ul>
        ${footnote ? `<p class="math-footnote">${footnote}</p>` : ''}
    </div>`;
}

// "How your pay grows": a line chart of parity and hourly pay at every
// number of contact hours, from 0 up to a full load, with a "You" marker.
// It only appears when both methods have a number and some lecture or lab
// hours are entered (the hourly line follows the person's own mix of lecture
// and lab). The chart is drawn as an SVG sized to the card. Screen readers
// skip the drawing and get the same information as a sentence and a table.

// Returns null when there's nothing to chart. Otherwise:
//   points: [{ hours, parity, hourly }] for 1..maxHours
//   lead: how the takeaway sentence starts ("With only lecture hours", …)
//   parityAt(n), hourlyAt(n): pay at n contact hours (straight lines)
//   you: the person's own contact hours, and lecture + lab hours
function growthModel(f, result) {
    const taught = f.lecture + f.lab;
    if (!result.parity || !result.hourly || taught === 0) {
        return null;
    }
    const r = rates[f.status].general;
    // Hourly pay for one more contact hour, at the person's lecture/lab mix
    const perHour = WEEKS_PER_QUARTER * (f.lecture * r.lecture_rate + f.lab * r.lab_rate) / taught;
    const finals = f.final * r.final_rate; // paid however many hours are taught
    const parityAt = n => (n / f.deptLoad) * qtr_pay;
    const hourlyAt = n => finals + perHour * n;
    const maxHours = Math.max(f.deptLoad, f.hours, taught);
    const points = [];
    for (let n = 1; n <= maxHours; n++) {
        points.push({ hours: n, parity: parityAt(n), hourly: hourlyAt(n) });
    }
    // How the takeaway sentence starts, matching what was entered
    const lead = f.lab === 0 ? 'With only lecture hours' : f.lecture === 0 ? 'With only lab hours' : 'With your mix of lecture and lab';
    return { points, parityAt, hourlyAt, maxHours, lead, you: { contact: f.hours, taught } };
}

// The one-sentence takeaway, e.g. "Hourly pay is higher up to 2 contact hours
// a week. From 3, parity pay is higher." Both lines are straight, so once
// parity pulls ahead it stays ahead.
function growthSentence(model) {
    const firstParity = model.points.find(p => Math.round(p.parity * 100) > Math.round(p.hourly * 100));
    const range = `from 1 to ${model.maxHours} contact hours a week`;
    if (!firstParity) {
        return `${model.lead}, hourly pay is higher at every load ${range}.`;
    }
    if (firstParity.hours === 1) {
        return `${model.lead}, parity pay is higher at every load ${range}.`;
    }
    const before = firstParity.hours - 1;
    return `${model.lead}, hourly pay is higher up to ${before} contact ${plural(before, 'hour', 'hours')} a week. From ${firstParity.hours}, parity pay is higher.`;
}

// A "nice" gridline step (1, 2, 2.5 or 5 × a power of 10) at least `raw`
function niceStep(raw) {
    const power = Math.pow(10, Math.floor(Math.log10(raw)));
    return [1, 2, 2.5, 5, 10].map(k => k * power).find(step => step >= raw);
}

// "$2.5k", or "$500" below a thousand
function shortMoney(v) {
    return v >= 1000 ? `$${v / 1000}k` : `$${v}`;
}

// The SVG itself, drawn at the card's real width so the text stays a
// readable size on a phone. Parity is a solid green line and hourly a dashed
// navy one, so they can be told apart without color.
function growthSvg(model, width) {
    const height = 210;
    const m = { top: 24, right: 14, bottom: 26, left: 46 };
    const w = width - m.left - m.right;
    const h = height - m.top - m.bottom;
    const last = model.points[model.points.length - 1];
    const step = niceStep(Math.max(last.parity, last.hourly) / 4);
    const top = Math.ceil(Math.max(last.parity, last.hourly) / step) * step;
    const x = n => m.left + (n / model.maxHours) * w;
    const y = v => m.top + h - (v / top) * h;
    const r = n => n.toFixed(1);

    let grid = '';
    for (let v = 0; v <= top + 0.001; v += step) {
        grid += `<line class="growth-grid" x1="${m.left}" x2="${m.left + w}" y1="${r(y(v))}" y2="${r(y(v))}"/>` +
            `<text x="${m.left - 6}" y="${r(y(v) + 4)}" text-anchor="end">${shortMoney(v)}</text>`;
    }
    // About one hour label per 40px, so they never crowd on a small phone
    const maxLabels = Math.min(7, Math.floor(w / 40));
    const xStep = [1, 2, 5, 10].find(s => model.maxHours / s <= maxLabels) || 10;
    for (let n = 0; n <= model.maxHours; n += xStep) {
        grid += `<text x="${r(x(n))}" y="${height - 6}" text-anchor="middle">${n}</text>`;
    }

    const line = (fn, cls) => `<line class="${cls}" x1="${r(x(0))}" y1="${r(y(fn(0)))}" x2="${r(x(model.maxHours))}" y2="${r(y(fn(model.maxHours)))}"/>`;
    const youX = x(model.you.contact);
    const anchor = youX > m.left + w - 20 ? 'end' : youX < m.left + 20 ? 'start' : 'middle';
    const dot = (n, fn, cls) => `<circle class="${cls}" cx="${r(x(n))}" cy="${r(y(fn(n)))}" r="5.5"/>`;

    return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" focusable="false">
        ${grid}
        <line class="growth-you" x1="${r(youX)}" x2="${r(youX)}" y1="${m.top - 4}" y2="${m.top + h}"/>
        <text class="growth-you-label" x="${r(youX)}" y="${m.top - 10}" text-anchor="${anchor}">You</text>
        ${line(model.hourlyAt, 'growth-hourly')}
        ${line(model.parityAt, 'growth-parity')}
        ${dot(model.you.taught, model.hourlyAt, 'growth-dot-hourly')}
        ${dot(model.you.contact, model.parityAt, 'growth-dot-parity')}
    </svg>`;
}

// "$13,244": whole dollars keep the table narrow enough for a small phone
function wholeDollars(amount) {
    return '$' + formatNumber(Math.round(amount).toString());
}

function growthCardHtml(model) {
    if (!model) {
        return '';
    }
    const rows = model.points.map(p => {
        const you = p.hours === model.you.contact ? ' (you)' : '';
        return `<tr${you ? ' class="is-you"' : ''}><th scope="row">${p.hours}${you}</th>` +
            `<td>${wholeDollars(p.parity)}</td><td>${wholeDollars(p.hourly)}</td></tr>`;
    }).join('');
    return `<div class="method-card growth">
        <h3>How your pay grows</h3>
        <p class="growth-sentence">${growthSentence(model)}</p>
        <div aria-hidden="true">
            <ul class="growth-legend">
                <li><span class="growth-swatch growth-swatch-parity"></span>Parity pay</li>
                <li><span class="growth-swatch growth-swatch-hourly"></span>Hourly pay</li>
            </ul>
            <div class="growth-plot" id="growth-plot"></div>
            <p class="growth-axis">Contact hours a week</p>
        </div>
        <details class="define" id="growth-table">
            <summary>Show as a table</summary>
            <div class="define-body">
                <table class="growth-table">
                    <caption class="visually-hidden">Parity and hourly pay at each number of contact hours a week</caption>
                    <thead><tr><th scope="col">Contact hours</th><th scope="col">Parity pay</th><th scope="col">Hourly pay</th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
                <p class="math-footnote">Rounded to the nearest dollar.</p>
            </div>
        </details>
    </div>`;
}

// Draws (or redraws) the chart into its card at the card's current width
let growthNow = null;  // the model on screen, for redrawing on resize
let growthWidth = 0;   // the width it was last drawn at
function drawGrowthChart() {
    const plot = document.getElementById('growth-plot');
    if (!plot || !growthNow) {
        return;
    }
    growthWidth = plot.clientWidth;
    plot.innerHTML = growthSvg(growthNow, Math.max(growthWidth, 240));
}

// Redraw when the card changes width (window resized, phone turned)
new ResizeObserver(() => {
    const plot = document.getElementById('growth-plot');
    if (plot && plot.clientWidth !== growthWidth) {
        drawGrowthChart();
    }
}).observe(document.getElementById('results-detail'));

let currentBar = null; // { label, amount } shown in the phone bar, or null
let lastSentence = '';  // last thing announced to screen readers
let lastDetailHtml = ''; // the cards currently under the results box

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

    // Print, Word and Copy link only make sense once there's an estimate
    document.getElementById('results-actions').hidden = !h;
    syncAddressBar(f);
    clearShareMessage();

    // Rebuild the cards only when what they say has changed. Leaving a
    // number box fires another update() with the same entries; rebuilding
    // then would swap out "Show as a table" under the mouse and swallow
    // the click that caused it.
    growthNow = h ? growthModel(f, result) : null;
    const detailHtml = h
        ? `<div class="method-grid">${parityCardHtml(f, result)}${hourlyCardHtml(f, result)}</div>` +
        growthCardHtml(growthNow) + whatIfCardHtml(f, result)
        : '';
    if (detailHtml !== lastDetailHtml) {
        // Keep "Show as a table" open if it was
        const tableOpen = !!document.querySelector('#growth-table[open]');
        document.getElementById('results-detail').innerHTML = detailHtml;
        lastDetailHtml = detailHtml;
        if (tableOpen && document.getElementById('growth-table')) {
            document.getElementById('growth-table').open = true;
        }
        drawGrowthChart();
    }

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

// ========== SHAREABLE LINK ==========
// The entries are kept in the page address, for example
//   pay.html?dept=CTEC&hours=10&status=adjunct&lecture=6&lab=4
// so a bookmark, a refresh or a shared link brings the same estimate back.
// The address itself carries the entries. (The department is also
// remembered on this device; see REMEMBERED DEPARTMENT below.)
// The department is saved by its name, not its full load, because several
// departments share the same full load.

// The query string for a set of entries ('' when nothing is entered)
function estimateQuery(f) {
    const params = new URLSearchParams();
    if (f.deptLoad !== null) {
        params.set('dept', f.deptName);
    }
    if (f.hours > 0) {
        params.set('hours', f.hours);
    }
    if (f.status !== '-') {
        params.set('status', f.status);
    }
    ['lecture', 'lab', 'final'].forEach(id => {
        if (f[id] > 0) {
            params.set(id, f[id]);
        }
    });
    return params.toString();
}

function estimateUrl(f) {
    const query = estimateQuery(f);
    return location.origin + location.pathname + (query ? `?${query}` : '');
}

// Keeps the address bar in step with the form. replaceState changes the
// address without adding a Back-button entry for every keystroke. Anything
// else in the address that isn't ours (such as ?utm_source=… on a link from
// an email) is left alone.
const LINK_KEYS = ['dept', 'hours', 'status', 'lecture', 'lab', 'final'];
let lastQuery = null;
function syncAddressBar(f) {
    const query = estimateQuery(f);
    if (query === lastQuery) {
        return;
    }
    lastQuery = query;
    const params = new URLSearchParams(location.search);
    LINK_KEYS.forEach(key => params.delete(key));
    new URLSearchParams(query).forEach((value, key) => params.set(key, value));
    const search = params.toString();
    try {
        history.replaceState(history.state, '', location.pathname + (search ? `?${search}` : '') + location.hash);
    } catch (e) {
        // Safari refuses if this happens too often in a short time. Not a
        // problem: the next change catches up, and Copy link builds its own.
    }
}

// On page load, fill the form in from the address. Anything that doesn't
// match (an unknown department, a number out of range) is ignored or kept
// within the limits, exactly as if it had been typed.
function applyLinkedEntries() {
    const params = new URLSearchParams(location.search);
    if (params.has('dept')) {
        selectDept(params.get('dept'));
    } else {
        selectDept(savedDept());
    }
    NUMBER_FIELDS.forEach(id => {
        if (params.has(id)) {
            const input = document.getElementById(id);
            input.value = params.get(id);
            input.value = fieldValue(id);
        }
    });
    const status = params.get('status');
    if (Object.keys(STATUS_NAMES).includes(status)) {
        document.getElementById(`status-${status}`).checked = true;
    }
}

// Picks a department by its name. Not dept.value = …: that would pick the
// FIRST department with the same full load. An unknown name changes nothing.
function selectDept(name) {
    const dept = document.getElementById('dept');
    const option = [...dept.options].find(o => o.value !== '-' && o.text === name);
    if (option) {
        dept.selectedIndex = option.index;
    }
}

const shareStatus = document.getElementById('share-status');
const shareFallback = document.getElementById('share-fallback');

// Called by update(): once the entries change, an old "Link copied" message
// (or a link shown for copying) no longer matches them.
function clearShareMessage() {
    if (shareStatus.textContent) {
        shareStatus.textContent = '';
    }
    shareFallback.hidden = true;
}

// On phones and tablets the button opens the device's own share menu
// (Messages, Mail, AirDrop…) instead of copying, and says so. On a computer
// it copies, since a share menu there is less familiar.
const useShareSheet = typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;
if (useShareSheet) {
    document.getElementById('copyLinkText').textContent = 'Share link to this estimate';
}

document.getElementById('copyLinkBtn').addEventListener('click', async () => {
    const url = estimateUrl(readForm());
    if (useShareSheet) {
        try {
            await navigator.share({ title: 'Clark College Adjunct Pay Estimator', url });
            return;
        } catch (e) {
            if (e.name === 'AbortError') {
                return; // they closed the share menu; nothing to do
            }
            // Anything else: fall back to copying, below
        }
    }
    let message;
    try {
        await navigator.clipboard.writeText(url);
        shareFallback.hidden = true;
        message = 'Link copied. Anyone who opens it will see these same entries.';
    } catch (e) {
        // Some browsers (or settings) block copying. Show the link instead,
        // selected, so it can be copied by hand.
        const input = document.getElementById('share-url');
        input.value = url;
        shareFallback.hidden = false;
        input.focus();
        input.select();
        message = 'Your browser didn’t allow copying. The link is in the box below, ready to copy.';
    }
    // Clear first, then write a moment later, so screen readers announce the
    // message again on a second press.
    shareStatus.textContent = '';
    setTimeout(() => { shareStatus.textContent = message; }, 100);
});

// ========== REMEMBERED DEPARTMENT ==========
// Most people pick the same department every time, so it's saved on this
// device (in localStorage) and already chosen on their next visit. Only the
// department's name is saved, never the hours, status or amounts, and it never
// leaves the device. It's saved only when the person picks it from the list
// (or clears it with Reset Form), not when it comes from a link, so opening a
// colleague's link doesn't replace their own department. A link's department
// wins over the saved one (see applyLinkedEntries above).
function savedDept() {
    try {
        return localStorage.getItem('dept');
    } catch (e) {
        return null; // storage blocked (some private-browsing modes)
    }
}

function rememberDept() {
    const f = readForm();
    try {
        if (f.deptLoad === null) {
            localStorage.removeItem('dept');
        } else {
            localStorage.setItem('dept', f.deptName);
        }
    } catch (e) {
        // Can't save; it just won't be remembered
    }
}

// ========== LIGHT / DARK MODE ==========
// The inline script in pay.html's <head> has already picked the theme (so
// the page doesn't flash). By default the page matches the device's light or
// dark setting, even if that changes while the page is open (for example,
// automatic dark mode at sunset). The "Dark mode" switch in the hero
// overrides it: the choice is saved in localStorage so it sticks on the next
// visit. Switching back to whatever the device uses clears the saved choice,
// so the page goes back to following the device. The colors themselves are
// in "LIGHT / DARK MODE" in style.css.
const themeSwitch = document.getElementById('themeSwitch');
const deviceDark = window.matchMedia('(prefers-color-scheme: dark)');

function savedTheme() {
    try {
        const theme = localStorage.getItem('theme');
        return theme === 'light' || theme === 'dark' ? theme : null;
    } catch (e) {
        return null; // storage blocked (some private-browsing modes)
    }
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    // Bootstrap's own dark styles (the arrow on the department list, etc.)
    document.documentElement.setAttribute('data-bs-theme', theme);
    themeSwitch.setAttribute('aria-checked', theme === 'dark' ? 'true' : 'false');
}

applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

themeSwitch.addEventListener('click', () => {
    const theme = themeSwitch.getAttribute('aria-checked') === 'true' ? 'light' : 'dark';
    const deviceTheme = deviceDark.matches ? 'dark' : 'light';
    try {
        if (theme === deviceTheme) {
            localStorage.removeItem('theme'); // back to matching the device
        } else {
            localStorage.setItem('theme', theme);
        }
    } catch (e) {
        // Can't save; it still switches for this visit
    }
    applyTheme(theme);
});

deviceDark.addEventListener('change', e => {
    if (!savedTheme()) {
        applyTheme(e.matches ? 'dark' : 'light');
    }
});

// ========== FORM EVENTS ==========

document.getElementById('dept').addEventListener('change', () => {
    rememberDept();
    update();
});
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
    rememberDept(); // forget the department too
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
applyLinkedEntries();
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

// ========== PRINT / SAVE AS PDF ==========
// The button just opens the browser's print dialog; every browser offers
// "Save as PDF" there, so no PDF library is needed. The print layout lives in
// the @media print section of style.css: it hides everything except the
// results and adds a summary of what the person entered. That summary is
// filled in here, right before printing, which also covers Ctrl+P / Cmd+P.

// What the person entered, as [label, value] rows. Shared by the printout and
// the Word document so they always match.
function entryRows(f) {
    return [
        ['Department', f.deptLoad === null ? 'Not chosen' : `${f.deptName} (full load: ${f.deptLoad} contact hours)`],
        ['Contact hours', String(f.hours)],
        ['Status', f.status === '-' ? 'Not chosen' : STATUS_NAMES[f.status]],
        ['Lecture hours per week', String(f.lecture)],
        ['Lab hours per week', String(f.lab)],
        ['Final exams', String(f.final)]
    ];
}

// "2025–2027 rates · Version 3.16 · belgort-clark.github.io/adjunct-pay-estimator/"
function reportFooterText() {
    const version = (document.querySelector('footer').textContent.match(/Version [\d.]+/) || [''])[0];
    const address = document.querySelector('link[rel="canonical"]').href.replace(/^https:\/\//, '').replace(/pay\.html$/, '');
    return `2025–2027 rates · ${version} · ${address}`;
}

function todayLong() {
    return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function fillPrintSummary() {
    const f = readForm();
    const h = headline(calculate(f));
    // If the total is still counting up, jump to the final amount so the
    // printout never shows an in-between number.
    if (h) {
        cancelAnimationFrame(countFrame);
        shownAmount = h.amount;
        document.getElementById('results-amount').textContent = formatMoney(h.amount);
    }

    document.getElementById('print-meta').textContent = `Printed ${todayLong()} · ${reportFooterText()}`;

    const list = document.getElementById('print-entries');
    list.replaceChildren(...entryRows(f).flatMap(([label, value]) => {
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.textContent = value;
        return [dt, dd];
    }));
}

window.addEventListener('beforeprint', fillPrintSummary);

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('printBtn').addEventListener('click', () => {
        fillPrintSummary();
        window.print();
    });
});

// ========== SAVE AS WORD DOCUMENT ==========
// Builds a real .docx file in the browser and downloads it. No library: a
// .docx is just a zip of a few XML files, so this writes those files and a
// minimal (uncompressed) zip around them. It has the same content as the
// printout, with real headings and a table so it works with screen readers
// and opens in Word, Pages, Google Docs and LibreOffice.
//
// If you change what the estimate says, change it here too. The Word XML
// format is documented at https://learn.microsoft.com/office/open-xml/

// Escapes text for XML
function xmlText(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// One run of text, optionally bold
function wRun(text, bold = false) {
    return `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${xmlText(text)}</w:t></w:r>`;
}

// A paragraph. style is a style id from WORD_STYLES (e.g. 'Heading1'); runs is
// a string of wRun()s or plain text.
function wPara(runs, style) {
    const content = runs.startsWith('<w:') ? runs : wRun(runs);
    return `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}${content}</w:p>`;
}

// A two-column table whose first row repeats as a header (for screen readers)
function wTable(header, rows) {
    const cell = (text, bold) => `<w:tc><w:tcPr><w:tcW w:w="4680" w:type="dxa"/></w:tcPr>${wPara(wRun(text, bold))}</w:tc>`;
    const headerRow = `<w:tr><w:trPr><w:tblHeader/></w:trPr>${cell(header[0], true)}${cell(header[1], true)}</w:tr>`;
    const bodyRows = rows.map(([a, b]) => `<w:tr>${cell(a)}${cell(b)}</w:tr>`).join('');
    return `<w:tbl><w:tblPr><w:tblStyle w:val="EntriesTable"/><w:tblW w:w="9360" w:type="dxa"/>` +
        `<w:tblCaption w:val="Your entries"/></w:tblPr><w:tblGrid><w:gridCol w:w="4680"/><w:gridCol w:w="4680"/></w:tblGrid>` +
        `${headerRow}${bodyRows}</w:tbl>`;
}

const WORD_STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:spacing w:after="60"/></w:pPr><w:rPr><w:b/><w:color w:val="002855"/><w:sz w:val="40"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="002855"/><w:sz w:val="30"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="002855"/><w:sz w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Amount"><w:name w:val="Amount"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="40"/></w:pPr><w:rPr><w:b/><w:sz w:val="44"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Small"><w:name w:val="Small"/><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="475569"/><w:sz w:val="19"/></w:rPr></w:style>
<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="0B4F8A"/><w:u w:val="single"/></w:rPr></w:style>
<w:style w:type="table" w:styleId="EntriesTable"><w:name w:val="Entries Table"/><w:tblPr><w:tblBorders>
<w:top w:val="single" w:sz="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:color="CBD5E1"/>
</w:tblBorders><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
</w:styles>`;

// The body of the document, mirroring the results panel
function estimateDocumentXml(f, result, contractUrl) {
    const h = headline(result);
    const parts = [
        wPara('Clark College Adjunct Pay Estimator', 'Title'),
        wPara(`Saved ${todayLong()} · ${reportFooterText()}`, 'Small'),
        wPara('Your entries', 'Heading1'),
        wTable(['Entry', 'Value'], entryRows(f)),
        wPara('Your estimate', 'Heading1'),
        wPara(h.kicker),
        wPara(formatMoney(h.amount), 'Amount'),
        wPara(wRun(h.method, true))
    ];

    const higherNote = method => (result.winner === method && result.parity && result.hourly ? ' (higher)' : '');
    if (result.parity) {
        parts.push(
            wPara(`Parity pay: ${formatMoney(result.parity.amount)}${higherNote('parity')}`, 'Heading2'),
            wPara(`${f.hours} of ${f.deptLoad} contact hours (full load for ${f.deptName})`),
            wPara(`× ${formatMoney(qtr_pay)} full-load quarterly pay at 72% parity`)
        );
    } else {
        parts.push(wPara('Parity pay', 'Heading2'), wPara(noParityReason(f.status) || 'Not calculated: no department or contact hours entered.'));
    }
    if (result.hourly) {
        parts.push(wPara(`Hourly pay: ${formatMoney(result.hourly.amount)}${higherNote('hourly')}`, 'Heading2'));
        result.hourly.lines.forEach(l => parts.push(wPara(`${l.text} = ${formatMoney(l.amount)}`)));
        parts.push(wPara(ratesNote(f), 'Small'));
    } else {
        parts.push(wPara('Hourly pay', 'Heading2'), wPara('Not calculated: no status or lecture, lab or final-exam hours entered.'));
    }

    const growth = growthModel(f, result);
    if (growth) {
        parts.push(wPara('How your pay grows', 'Heading2'), wPara(growthSentence(growth)));
    }

    const whatIf = whatIfRows(f, result);
    if (whatIf.length) {
        parts.push(wPara('What one more would add', 'Heading2'));
        whatIf.forEach(row => parts.push(wPara(
            wRun(`${row.label}: `) + wRun(gainText(row.gain), true) + wRun(`. ${whatIfDetail(row)}`))));
        if (whatIfFootnote(result)) {
            parts.push(wPara(whatIfFootnote(result), 'Small'));
        }
    }

    parts.push(wPara(
        wRun('This is an estimate. Your contract and Clark College payroll determine what you are actually paid. Rates are from the ') +
        `<w:hyperlink r:id="rIdContract"><w:r><w:rPr><w:rStyle w:val="Hyperlink"/></w:rPr><w:t xml:space="preserve">2025–2027 faculty contract</w:t></w:r></w:hyperlink>` +
        wRun(` (${contractUrl}).`), 'Small'));

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<w:body>${parts.join('')}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1440" w:bottom="1080" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body>
</w:document>`;
}

// CRC-32, which the zip format needs for each file
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    }
    return c >>> 0;
});
function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (const b of bytes) {
        c = CRC_TABLE[(c ^ b) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
}

// Packs { 'path/name.xml': 'text', ... } into an uncompressed zip (Uint8Array)
function makeZip(files) {
    const enc = new TextEncoder();
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const local = [];
    const central = [];
    let offset = 0;
    for (const [name, text] of Object.entries(files)) {
        const nameBytes = enc.encode(name);
        const data = enc.encode(text);
        const crc = crc32(data);
        const header = new DataView(new ArrayBuffer(30));
        header.setUint32(0, 0x04034b50, true);  // local file header
        header.setUint16(4, 20, true);          // version needed
        header.setUint16(8, 0, true);           // stored (no compression)
        header.setUint16(10, dosTime, true);
        header.setUint16(12, dosDate, true);
        header.setUint32(14, crc, true);
        header.setUint32(18, data.length, true);
        header.setUint32(22, data.length, true);
        header.setUint16(26, nameBytes.length, true);
        local.push(new Uint8Array(header.buffer), nameBytes, data);

        const entry = new DataView(new ArrayBuffer(46));
        entry.setUint32(0, 0x02014b50, true);   // central directory entry
        entry.setUint16(4, 20, true);
        entry.setUint16(6, 20, true);
        entry.setUint16(12, dosTime, true);
        entry.setUint16(14, dosDate, true);
        entry.setUint32(16, crc, true);
        entry.setUint32(20, data.length, true);
        entry.setUint32(24, data.length, true);
        entry.setUint16(28, nameBytes.length, true);
        entry.setUint32(42, offset, true);
        central.push(new Uint8Array(entry.buffer), nameBytes);
        offset += 30 + nameBytes.length + data.length;
    }
    const centralSize = central.reduce((n, part) => n + part.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);         // end of central directory
    end.setUint16(8, central.length / 2, true);
    end.setUint16(10, central.length / 2, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    const parts = [...local, ...central, new Uint8Array(end.buffer)];
    const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
    let pos = 0;
    for (const part of parts) {
        out.set(part, pos);
        pos += part.length;
    }
    return out;
}

// Everything that goes inside the .docx, as { path: xml }
function estimateDocxFiles() {
    const f = readForm();
    const result = calculate(f);
    const contractUrl = document.querySelector('.results-disclaimer a').href;
    const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    return {
        '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`,
        '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`,
        'docProps/core.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>Adjunct pay estimate</dc:title><dc:creator>Clark College Adjunct Pay Estimator</dc:creator><dc:language>en-US</dc:language>
<dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</dcterms:created>
</cp:coreProperties>`,
        'word/_rels/document.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rIdStyles" Type="${rel}/styles" Target="styles.xml"/>
<Relationship Id="rIdContract" Type="${rel}/hyperlink" Target="${xmlText(contractUrl)}" TargetMode="External"/>
</Relationships>`,
        'word/styles.xml': WORD_STYLES,
        'word/document.xml': estimateDocumentXml(f, result, contractUrl)
    };
}

// e.g. "adjunct-pay-estimate-2026-12-04.docx"
function docxFileName() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `adjunct-pay-estimate-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.docx`;
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('wordBtn').addEventListener('click', () => {
        if (!headline(calculate(readForm()))) {
            return; // the button is hidden until there's an estimate anyway
        }
        const blob = new Blob([makeZip(estimateDocxFiles())],
            { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = docxFileName();
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    });
});
