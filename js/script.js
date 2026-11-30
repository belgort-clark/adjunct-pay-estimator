// script.js

// ========== FORM VALIDATION ==========

// Show an inline error, link it to the field for screen readers, and move focus there
function showError(fieldId, message) {
    const field = document.getElementById(fieldId);
    const errorId = `${fieldId}-error`;

    clearError(fieldId);

    const errorDiv = document.createElement('div');
    errorDiv.id = errorId;
    errorDiv.className = 'error-message show';
    errorDiv.textContent = message;
    field.parentNode.insertBefore(errorDiv, field.nextSibling);

    field.classList.add('error');
    field.setAttribute('aria-invalid', 'true');
    const describedBy = field.getAttribute('aria-describedby');
    field.setAttribute('aria-describedby', describedBy ? `${errorId} ${describedBy}` : errorId);

    field.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    field.focus();
}

function clearError(fieldId) {
    const field = document.getElementById(fieldId);
    const errorId = `${fieldId}-error`;
    const errorDiv = document.getElementById(errorId);

    if (errorDiv) {
        errorDiv.remove();
    }
    if (field) {
        field.classList.remove('error');
        field.removeAttribute('aria-invalid');
        const describedBy = (field.getAttribute('aria-describedby') || '')
            .split(' ')
            .filter(id => id && id !== errorId)
            .join(' ');
        if (describedBy) {
            field.setAttribute('aria-describedby', describedBy);
        } else {
            field.removeAttribute('aria-describedby');
        }
    }
}

function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function formatMoney(amount) {
    return '$' + formatNumber(amount.toFixed(2));
}

function parityHtml(amount) {
    return '<h2 class="pt-3 font-weight-bold">Your Results</h2>' +
        '<h3>Parity-Pay Calculation</h3>' +
        '<div class="bg-light p-5 rounded mb-3 shadow border border-1">' +
        'Your compensation at 72% parity pay would be: <strong>' + formatMoney(amount) + '</strong></div>';
}

function showResults(html) {
    const output = document.getElementById('output');
    output.innerHTML = html;
    setTimeout(() => {
        output.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
    }, 100);
}

// ========== CALCULATIONS ==========

document.addEventListener('DOMContentLoaded', () => {
    ['dept', 'hours', 'status', 'lecture', 'lab', 'final'].forEach(id => {
        document.getElementById(id).addEventListener('change', () => clearError(id));
    });

    // Parity pay only
    document.getElementById('calc').addEventListener('click', () => {
        const dept = document.getElementById('dept').value;
        const hours = parseInt(document.getElementById('hours').value, 10);

        if (dept === '-') {
            showError('dept', 'Please select a Department');
            return;
        }
        if (hours === 0) {
            showError('hours', 'Please select the number of contact hours you teach');
            return;
        }

        const parity = (hours / parseInt(dept, 10)) * qtr_pay;
        showResults(parityHtml(parity));
    });

    // Parity pay and hourly pay
    document.getElementById('both').addEventListener('click', () => {
        const dept = document.getElementById('dept').value;
        const hours = parseInt(document.getElementById('hours').value, 10);
        const status = document.getElementById('status').value;
        const lecture = parseInt(document.getElementById('lecture').value, 10);
        const lab = parseInt(document.getElementById('lab').value, 10);
        const final = parseInt(document.getElementById('final').value, 10);

        if (dept === '-') {
            showError('dept', 'Please select a Department');
            return;
        }
        if (status === '-') {
            showError('status', 'Please select a Status');
            return;
        }
        if (hours === 0 && lecture === 0 && lab === 0 && final === 0) {
            showError('hours', 'Please select your contact hours, or your lecture hours, lab hours or final exams');
            return;
        }

        const parity = (hours / parseInt(dept, 10)) * qtr_pay;
        const r = rates[status].general;
        const hourly = (lecture * 10) * r.lecture_rate + (lab * 10) * r.lab_rate + (final * r.final_rate);

        let html = parityHtml(parity);
        html += '<h3 class="mt-3">Hourly Pay Calculation</h3>' +
            '<div class="bg-light p-5 text-dark rounded shadow border border-1">' +
            'Your compensation using the hourly-pay method would be: <strong>' + formatMoney(hourly) +
            '</strong>. This calculation is based on a 10-week quarter.</div>';

        // Compare rounded cents so the message matches the amounts shown
        const parityCents = Math.round(parity * 100);
        const hourlyCents = Math.round(hourly * 100);
        let verdict;
        if (parityCents > hourlyCents) {
            verdict = 'Your parity pay is greater than your hourly pay. Hence, you will be compensated the parity pay.';
        } else if (hourlyCents > parityCents) {
            verdict = 'Your hourly pay is greater than your parity pay. Hence, you will be compensated the hourly pay.';
        } else {
            verdict = 'Your parity pay and hourly pay are the same.';
        }
        html += '<div class="mt-4 alert alert-success shadow">' + verdict + '</div>';

        showResults(html);
    });
});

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

function formatNumber(num) {
    return num.toString().replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1,');
}

// ========== ADDITIONAL POLISH FEATURES ==========

// Scroll to Top Button
const scrollTopBtn = document.getElementById('scrollTopBtn');

window.addEventListener('scroll', () => {
    scrollTopBtn.classList.toggle('show', window.scrollY > 300);
});

scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
});

// Progress Step Tracking (visual state + screen-reader state)
function updateProgressStep(stepNumber) {
    document.querySelectorAll('.progress-step').forEach((step, index) => {
        const stepNum = index + 1;
        const statusText = step.querySelector('.step-status');
        step.classList.remove('active', 'completed');
        step.removeAttribute('aria-current');
        statusText.textContent = '';

        if (stepNum === stepNumber) {
            step.classList.add('active');
            step.setAttribute('aria-current', 'step');
            statusText.textContent = ' (current step)';
        } else if (stepNum < stepNumber) {
            step.classList.add('completed');
            statusText.textContent = ' (completed)';
        }
    });
}

document.getElementById('dept').addEventListener('change', function () {
    if (this.value !== '-') {
        updateProgressStep(2);
    }
});

document.getElementById('hours').addEventListener('change', function () {
    if (this.value !== '0') {
        updateProgressStep(3);
    }
});

document.getElementById('status').addEventListener('change', function () {
    if (this.value !== '-') {
        updateProgressStep(4);
    }
});

// Reset Form Functionality
document.getElementById('resetBtn').addEventListener('click', () => {
    ['dept', 'hours', 'status', 'lecture', 'lab', 'final'].forEach(id => clearError(id));

    document.getElementById('dept').value = '-';
    document.getElementById('hours').value = '0';
    document.getElementById('status').value = '-';
    document.getElementById('lecture').value = '0';
    document.getElementById('lab').value = '0';
    document.getElementById('final').value = '0';

    document.getElementById('output').innerHTML = '';
    updateProgressStep(1);

    const progressTracker = document.querySelector('.progress-breadcrumb');
    progressTracker.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    document.getElementById('dept').focus({ preventScroll: true });
});

// ========== INSTALL INSTRUCTIONS MODAL ==========
document.addEventListener('DOMContentLoaded', () => {
    const installHelpBtn = document.getElementById('installHelp');
    const installModal = document.getElementById('installModal');
    const closeModalBtn = document.getElementById('closeModal');
    // Everything behind the dialog; made inert while it is open
    const background = document.querySelectorAll('body > header, body > main, body > footer, #scrollTopBtn');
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
