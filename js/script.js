// script.js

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


document.querySelector('#calc').addEventListener('click', () => {
    if (document.querySelector('#dept').value === '-') {
        alert('Please select a Department');
        return false;
    }
    const output = document.querySelector('#output');
    const hours = document.querySelector('#hours').value;

    const dept = parseInt(document.querySelector('#dept').value);
    const calculation = (hours / dept) * qtr_pay;

    output.innerHTML = '<h2 class="pt-3 font-weight-bold">Your Results</h2><h3>Parity-Pay Calculation</h3><div class="bg-light p-5 rounded mb-3 shadow border border-1">' + 'Your compensation at 72% parity pay would be: <strong>$' + formatNumber(calculation.toFixed(2)) + '</strong></div>';
});


document.querySelector('#both').addEventListener('click', () => {
    let status;
    if (document.querySelector('#dept').value === '-') {
        alert('Please select a Department');
        return false;
    }

    if (document.querySelector('#status').value === '-') {
        alert('Please select a Status');
        return false;
    } else {
        status = document.querySelector('#status').value;
    }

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

    // if (department_name === 'nursing') {
    //     lecture_rate = rates[status]["nursing"]["lecture_rate"];
    //     lab_rate = rates[status]["nursing"]["lab_rate"];
    //     final_rate = rates[status]["nursing"]["final_rate"];
    // } else {
    lecture_rate = rates[status]["general"]["lecture_rate"];
    lab_rate = rates[status]["general"]["lab_rate"];
    final_rate = rates[status]["general"]["final_rate"];
    // }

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

// document.addEventListener('DOMContentLoaded', () => {
//     const chromeMessage = document.getElementById('extension');

//     // Check for Chrome-based browsers using the user agent
//     const isChromeBased = !!window.chrome && /chrome|chromium|crios/i.test(navigator.userAgent);

//     if (isChromeBased) {
//         chromeMessage.style.display = 'block'; // Show the <p> tag
//     }
// });