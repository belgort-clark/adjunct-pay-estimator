// script.js

// ========== PAY DATA ==========

// const qtr_pay = 18798.48;
const qtr_pay = 19362.48;
// const qtr_pay_nursing = 24720;


// Part-time faculty hourly rates, 2025-2027 contract
// (librarians and counselors are paid at the lecture rate for their status)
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

const WEEKS_PER_QUARTER = 10;
const STATUS_NAMES = { adjunct: 'Adjunct', affiliate: 'Affiliate / Moonlight', associate: 'Associate' };

// ========== HELPERS ==========

function formatNumber(num) {
    return num.toString().replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1,');
}

function formatMoney(amount) {
    return '$' + formatNumber(amount.toFixed(2));
}

function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function scrollBehavior() {
    return prefersReducedMotion() ? 'auto' : 'smooth';
}

function plural(n, one, many) {
    return n === 1 ? one : many;
}

// ========== CALCULATION ==========

const NUMBER_FIELDS = ['hours', 'lecture', 'lab', 'final'];

// Whole number within the field's min/max; blank or invalid counts as 0
function fieldValue(id) {
    const input = document.getElementById(id);
    const v = parseInt(input.value, 10);
    if (isNaN(v)) {
        return 0;
    }
    return Math.min(Math.max(v, parseInt(input.min, 10)), parseInt(input.max, 10));
}

function selectedStatus() {
    const checked = document.querySelector('input[name="status"]:checked');
    return checked ? checked.value : '-';
}

// Read the form and work out whichever methods have enough input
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

    // Compare rounded cents so the verdict matches the amounts shown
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

// Headline wording shared by the visual box and the screen-reader sentence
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

// Big number counts up/down to the new total (instant with reduced motion)
let shownAmount = 0;
let countFrame = null;
function animateAmount(el, to) {
    cancelAnimationFrame(countFrame);
    const from = shownAmount;
    if (prefersReducedMotion() || Math.abs(to - from) < 0.005) {
        el.textContent = formatMoney(to);
        shownAmount = to;
        return;
    }
    const start = performance.now();
    const duration = 550;
    const tick = now => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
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

// Numbered step circles turn into check marks as each step is completed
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
let lastSentence = '';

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

    // Screen readers get one short sentence, only when it actually changes
    const sentence = h ? `${h.kicker} ${formatMoney(h.amount)}. ${h.method}.` : (lastSentence ? 'Estimate cleared.' : '');
    if (sentence !== lastSentence) {
        document.getElementById('results-summary').textContent = sentence;
        const amountChanged = h && !lastSentence.includes(formatMoney(h.amount));
        lastSentence = sentence;
        if (amountChanged) {
            // Brief highlight so sighted users notice the update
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
        shownAmount = 0;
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

const resultsPanel = document.getElementById('results');
const resultsBar = document.getElementById('resultsBar');
// Only on phone/tablet-sized screens tall enough that the bar doesn't crowd the form
const narrowScreen = window.matchMedia('(max-width: 991.98px) and (min-height: 500px)');
let resultsInView = false;

function updateResultsBar() {
    const show = !!currentBar && narrowScreen.matches && !resultsInView;
    if (currentBar) {
        document.getElementById('resultsBarLabel').textContent = currentBar.label;
        document.getElementById('resultsBarAmount').textContent = currentBar.amount;
    }
    resultsBar.hidden = !show;
    document.body.classList.toggle('has-results-bar', show);
    document.documentElement.classList.toggle('has-results-bar', show);
}

// WCAG 2.4.11: never let the fixed bar or back-to-top button hide the focused control.
// (scroll-padding handles most browsers; this covers the rest.)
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

// Hide the bar only once the big total itself is on screen (above the bar's area)
new IntersectionObserver(entries => {
    resultsInView = entries[0].isIntersecting;
    updateResultsBar();
}, { rootMargin: '0px 0px -100px 0px', threshold: 0.6 }).observe(document.getElementById('results-hero'));

narrowScreen.addEventListener('change', updateResultsBar);

resultsBar.addEventListener('click', () => {
    resultsPanel.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    document.getElementById('results-title').focus({ preventScroll: true });
});

// ========== FORM EVENTS ==========

document.getElementById('dept').addEventListener('change', update);
document.querySelectorAll('input[name="status"]').forEach(radio => radio.addEventListener('change', update));

// Number fields: recalculate while typing; tidy the value when the field is left
NUMBER_FIELDS.forEach(id => {
    const input = document.getElementById(id);
    input.addEventListener('input', () => { update(); syncStepperButtons(id); });
    input.addEventListener('change', () => {
        input.value = fieldValue(id);
        update();
        syncStepperButtons(id);
    });
});

// − / + buttons. aria-disabled (not disabled) at the limits so keyboard focus isn't lost.
function syncStepperButtons(id) {
    const input = document.getElementById(id);
    const v = fieldValue(id);
    document.querySelectorAll(`.stepper-btn[data-target="${id}"]`).forEach(btn => {
        const atLimit = btn.dataset.delta === '-1' ? v <= parseInt(input.min, 10) : v >= parseInt(input.max, 10);
        btn.setAttribute('aria-disabled', atLimit ? 'true' : 'false');
    });
}

document.querySelectorAll('.stepper-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const id = btn.dataset.target;
        const input = document.getElementById(id);
        if (btn.getAttribute('aria-disabled') === 'true') {
            input.value = fieldValue(id); // e.g. a blank field shows 0
            return;
        }
        input.value = fieldValue(id) + parseInt(btn.dataset.delta, 10);
        input.value = fieldValue(id); // clamp
        syncStepperButtons(id);
        update();
        // Tell screen-reader users the new value (the button itself has no value)
        const label = document.querySelector(`label[for="${id}"]`).textContent.trim();
        document.getElementById('stepper-status').textContent = `${label}: ${input.value}`;
    });
});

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

// Browsers can restore earlier selections on back/forward; show their result
function refreshAll() {
    NUMBER_FIELDS.forEach(syncStepperButtons);
    update();
}
refreshAll();
window.addEventListener('pageshow', refreshAll);

// ========== SCROLL TO TOP ==========

const scrollTopBtn = document.getElementById('scrollTopBtn');

window.addEventListener('scroll', () => {
    scrollTopBtn.classList.toggle('show', window.scrollY > 300);
});

scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
});

// ========== INSTALL INSTRUCTIONS MODAL ==========
document.addEventListener('DOMContentLoaded', () => {
    const installHelpBtn = document.getElementById('installHelp');
    const installModal = document.getElementById('installModal');
    const closeModalBtn = document.getElementById('closeModal');
    // Everything behind the dialog; made inert while it is open
    const background = document.querySelectorAll('body > header, body > main, body > footer, #scrollTopBtn, #resultsBar');
    let opener = null;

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

    // Keep Tab inside the dialog (backup for browsers without `inert`)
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
