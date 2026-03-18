// script.js

// Inline error message functions
function showError(selectId, message) {
    const selectElement = document.querySelector(`#${selectId}`);
    const errorId = `${selectId}-error`;

    // Remove existing error if present
    const existingError = document.getElementById(errorId);
    if (existingError) {
        existingError.remove();
    }

    // Create and insert error message
    const errorDiv = document.createElement('div');
    errorDiv.id = errorId;
    errorDiv.className = 'error-message show';
    errorDiv.textContent = message;
    selectElement.classList.add('error');
    selectElement.parentNode.insertBefore(errorDiv, selectElement.nextSibling);

    // Scroll to and focus on the field
    selectElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    selectElement.focus();
}

function clearError(selectId) {
    const selectElement = document.querySelector(`#${selectId}`);
    const errorId = `${selectId}-error`;
    const errorDiv = document.getElementById(errorId);

    if (errorDiv) {
        errorDiv.remove();
    }
    if (selectElement) {
        selectElement.classList.remove('error');
    }
}

// Clear errors when user makes a selection
document.addEventListener('DOMContentLoaded', () => {
    const deptSelect = document.querySelector('#dept');
    const statusSelect = document.querySelector('#status');

    if (deptSelect) {
        deptSelect.addEventListener('change', () => clearError('dept'));
    }
    if (statusSelect) {
        statusSelect.addEventListener('change', () => clearError('status'));
    }

    // Button click handlers
    const calcBtn = document.querySelector('#calc');
    const bothBtn = document.querySelector('#both');

    if (calcBtn) {
        calcBtn.addEventListener('click', () => {
            if (document.querySelector('#dept').value === '-') {
                showError('dept', 'Please select a Department');
                return;
            }
            clearError('dept');
            const output = document.querySelector('#output');
            const hours = document.querySelector('#hours').value;

            const dept = parseInt(document.querySelector('#dept').value);
            const calculation = (hours / dept) * qtr_pay;

            output.innerHTML = '<h2 class="pt-3 font-weight-bold">Your Results</h2><h3>Parity-Pay Calculation</h3><div class="bg-light p-5 rounded mb-3 shadow border border-1">' + 'Your compensation at 72% parity pay would be: <strong>$' + formatNumber(calculation.toFixed(2)) + '</strong></div>';
        });
    }

    if (bothBtn) {
        bothBtn.addEventListener('click', () => {
            if (document.querySelector('#dept').value === '-') {
                showError('dept', 'Please select a Department');
                return;
            }
            clearError('dept');

            if (document.querySelector('#status').value === '-') {
                showError('status', 'Please select a Status');
                return;
            }
            clearError('status');

            let status = document.querySelector('#status').value;

            let output = document.querySelector('#output');
            let hours = document.querySelector('#hours').value;
            let dept = parseInt(document.querySelector('#dept').value);
            let parity_calculation = (parseFloat(hours) / dept) * qtr_pay;
            let output_str = '';
            let lecture_rate;
            let lab_rate;
            let final_rate;

            let department_name = document.querySelector('#dept');

            department_name = department_name.options[department_name.selectedIndex].getAttribute("name");

            output_str += '<h2 class="pt-3 font-weight-bold">Your Results</h2><h3>Parity-Pay Calculation</h3><div class="bg-light p-5 rounded mb-3 shadow border border-1">' + 'Your compensation at 72% parity pay would be: <strong>$' + formatNumber(parity_calculation.toFixed(2)) + '</strong></div>';

            lecture_rate = rates[status]["general"]["lecture_rate"];
            lab_rate = rates[status]["general"]["lab_rate"];
            final_rate = rates[status]["general"]["final_rate"];

            let lecture = parseInt(document.querySelector('#lecture').value);
            let lab = parseInt(document.querySelector('#lab').value);
            let final = parseInt(document.querySelector('#final').value);

            let hourly_calculation = (lecture * 10) * lecture_rate + (lab * 10) * lab_rate + (final * final_rate);

            output_str += '<h3 mt-3>Hourly Pay Calculation</h3><div class="bg-light p-5 text-dark rounded shadow border border-1">' + 'Your compensation using the hourly-pay method would be: <strong>$' + formatNumber(hourly_calculation.toFixed(2)) + '</strong>. This calculation is based on a 10-week quarter.</div>';

            if (parity_calculation > hourly_calculation) {
                output_str += '<div class="mt-4 alert alert-success shadow">Your parity pay is greater than your hourly pay. Hence, you will be compensated the parity pay.</div>';
            } else {
                output_str += '<div class="mt-4 alert alert-success shadow">Your hourly pay is greater than your parity pay. Hence, you will be compensated the hourly pay.</div>';
            }

            output.innerHTML = output_str;
        });
    }
});

// const qtr_pay = 18798.48;
const qtr_pay = 19362.48;
// const qtr_pay_nursing = 24720;


const rates = {
    adjunct: {
        general: {
            lecture_rate: 93.18,
            lab_rate: 79.59,
            final_rate: 180.36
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
            lecture_rate: 105.35,
            lab_rate: 91.61,
            final_rate: 206.13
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
            lecture_rate: 107.07,
            lab_rate: 93.04,
            final_rate: 208.98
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

// document.addEventListener('DOMContentLoaded', () => {
//     const chromeMessage = document.getElementById('extension');

//     // Check for Chrome-based browsers using the user agent
//     const isChromeBased = !!window.chrome && /chrome|chromium|crios/i.test(navigator.userAgent);

//     if (isChromeBased) {
//         chromeMessage.style.display = 'block'; // Show the <p> tag
//     }
// });

// ========== ADDITIONAL POLISH FEATURES ==========

// Scroll to Top Button
const scrollTopBtn = document.getElementById('scrollTopBtn');

window.addEventListener('scroll', () => {
    if (window.scrollY > 300) {
        scrollTopBtn.classList.add('show');
    } else {
        scrollTopBtn.classList.remove('show');
    }
});

scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
});

// Progress Step Tracking
function updateProgressStep(stepNumber) {
    const steps = document.querySelectorAll('.progress-step');
    steps.forEach((step, index) => {
        const stepNum = index + 1;
        step.classList.remove('active', 'completed');

        if (stepNum === stepNumber) {
            step.classList.add('active');
        } else if (stepNum < stepNumber) {
            step.classList.add('completed');
        }
    });
}

// Track form interactions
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

// Smooth scroll to results after calculation
function scrollToResults() {
    const output = document.getElementById('output');
    if (output.innerHTML !== '') {
        setTimeout(() => {
            output.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 300);
    }
}

// Update existing calculation functions to include scroll
const originalCalc = document.querySelector('#calc');
if (originalCalc) {
    originalCalc.addEventListener('click', () => {
        setTimeout(scrollToResults, 100);
    });
}

const originalBoth = document.querySelector('#both');
if (originalBoth) {
    originalBoth.addEventListener('click', () => {
        setTimeout(scrollToResults, 100);
    });
}

// Reset Form Functionality
const resetBtn = document.getElementById('resetBtn');
if (resetBtn) {
    resetBtn.addEventListener('click', () => {
        // Reset all form fields
        document.getElementById('dept').value = '-';
        document.getElementById('hours').value = '0';
        document.getElementById('status').value = '-';
        document.getElementById('lecture').value = '0';
        document.getElementById('lab').value = '0';
        document.getElementById('final').value = '0';

        // Clear results
        document.getElementById('output').innerHTML = '';

        // Reset progress tracker to step 1
        updateProgressStep(1);

        // Smooth scroll to top of form (progress breadcrumb)
        const progressTracker = document.querySelector('.progress-breadcrumb');
        if (progressTracker) {
            progressTracker.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
        setTimeout(() => {
            resetBtn.style.transform = 'rotate(0deg)';
        }, 300);
    });
}

// Install Instructions Modal
document.addEventListener('DOMContentLoaded', () => {
    const installHelpBtn = document.getElementById('installHelp');
    const installModal = document.getElementById('installModal');
    const closeModalBtn = document.getElementById('closeModal');

    // Detect platform
    function detectPlatform() {
        const userAgent = navigator.userAgent || navigator.vendor || window.opera;

        // iOS detection
        if (/iPad|iPhone|iPod/.test(userAgent) && !window.MSStream) {
            return 'ios';
        }

        // Android detection
        if (/android/i.test(userAgent)) {
            return 'android';
        }

        // Desktop
        return 'desktop';
    }

    // Show appropriate instructions based on platform
    function showInstallInstructions() {
        const platform = detectPlatform();

        // Hide all instructions first
        document.getElementById('iosInstructions').style.display = 'none';
        document.getElementById('androidInstructions').style.display = 'none';
        document.getElementById('desktopInstructions').style.display = 'none';

        // Show platform-specific instructions
        if (platform === 'ios') {
            document.getElementById('iosInstructions').style.display = 'block';
        } else if (platform === 'android') {
            document.getElementById('androidInstructions').style.display = 'block';
        } else {
            document.getElementById('desktopInstructions').style.display = 'block';
        }

        // Show modal
        installModal.classList.add('show');
        document.body.style.overflow = 'hidden'; // Prevent scrolling
    }

    // Close modal
    function closeInstallModal() {
        installModal.classList.remove('show');
        document.body.style.overflow = ''; // Restore scrolling
    }

    // Event listeners
    if (installHelpBtn) {
        installHelpBtn.addEventListener('click', showInstallInstructions);
    }

    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', closeInstallModal);
    }

    // Close modal when clicking outside
    if (installModal) {
        installModal.addEventListener('click', (e) => {
            if (e.target === installModal) {
                closeInstallModal();
            }
        });
    }

    // Close modal on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && installModal.classList.contains('show')) {
            closeInstallModal();
        }
    });
});