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

// Read the form and work out whichever methods have enough input
function readForm() {
    const dept = document.getElementById('dept');
    const num = id => parseInt(document.getElementById(id).value, 10);
    return {
        deptLoad: dept.value === '-' ? null : parseInt(dept.value, 10),
        deptName: dept.value === '-' ? '' : dept.options[dept.selectedIndex].text,
        hours: num('hours'),
        status: document.getElementById('status').value,
        lecture: num('lecture'),
        lab: num('lab'),
        final: num('final')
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

function summaryHtml(f, result) {
    const { parity, hourly, winner } = result;
    if (!winner) {
        return null;
    }

    let kicker, amount, method;
    if (parity && hourly) {
        kicker = 'You’ll be paid';
        if (winner === 'tie') {
            amount = parity.amount;
            method = 'Parity and hourly pay are the same';
        } else {
            const best = winner === 'parity' ? parity : hourly;
            const other = winner === 'parity' ? hourly : parity;
            amount = best.amount;
            method = `${winner === 'parity' ? 'Parity pay' : 'Hourly pay'} — ${formatMoney(best.amount - other.amount)} more than ${winner === 'parity' ? 'hourly' : 'parity'} pay`;
        }
    } else if (parity) {
        kicker = 'Estimated parity pay';
        amount = parity.amount;
        method = 'Add your hourly-pay details to compare';
    } else {
        kicker = 'Estimated hourly pay';
        amount = hourly.amount;
        method = 'Add your department and contact hours to compare';
    }

    return `<p class="results-kicker">${kicker}</p>` +
        `<p class="results-amount">${formatMoney(amount)}</p>` +
        `<p class="results-method">${method}</p>`;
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

const EMPTY_SUMMARY = document.getElementById('results-summary').innerHTML;
let currentBar = null; // { label, amount } shown in the phone bar, or null

function update() {
    const f = readForm();
    const result = calculate(f);
    const summary = document.getElementById('results-summary');
    const detail = document.getElementById('results-detail');

    const html = summaryHtml(f, result);
    const newSummary = html || EMPTY_SUMMARY;
    // Only touch the live region when the text actually changes, so screen
    // readers aren't re-announcing the same total
    if (summary.innerHTML !== newSummary) {
        summary.innerHTML = newSummary;
    }
    summary.classList.toggle('is-empty', !html);

    detail.innerHTML = html
        ? `<div class="method-grid">${parityCardHtml(f, result)}${hourlyCardHtml(f, result)}</div>`
        : '';

    if (html) {
        const best = result.winner === 'hourly' ? result.hourly : result.parity;
        const label = result.winner === 'tie' ? 'Parity = hourly pay'
            : result.winner === 'parity' ? 'Parity pay' : 'Hourly pay';
        currentBar = { label, amount: formatMoney(best.amount) };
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
}, { rootMargin: '0px 0px -100px 0px', threshold: 0.6 }).observe(document.getElementById('results-summary'));

narrowScreen.addEventListener('change', updateResultsBar);

resultsBar.addEventListener('click', () => {
    resultsPanel.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    document.getElementById('results-title').focus({ preventScroll: true });
});

// ========== FORM EVENTS ==========

['dept', 'hours', 'status', 'lecture', 'lab', 'final'].forEach(id => {
    document.getElementById(id).addEventListener('change', update);
});

document.getElementById('resetBtn').addEventListener('click', () => {
    document.getElementById('dept').value = '-';
    document.getElementById('hours').value = '0';
    document.getElementById('status').value = '-';
    document.getElementById('lecture').value = '0';
    document.getElementById('lab').value = '0';
    document.getElementById('final').value = '0';
    update();

    document.getElementById('calculator-form').scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    document.getElementById('dept').focus({ preventScroll: true });
});

// Browsers can restore earlier selections on back/forward; show their result
update();
window.addEventListener('pageshow', update);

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
