/**
 * Shared funding program tiers, fees, and rules for FundedNest.
 * Single source of truth used by both index.html (script.js) and programs.html.
 */
window.FUNDEDNEST_PROGRAMS = {
  "Instant": {
    5000: { fee: 49, rows: [["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["CONSISTENCY RULE", "N/A"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    10000: { fee: 99, rows: [["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["CONSISTENCY RULE", "N/A"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    25000: { fee: 199, rows: [["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["CONSISTENCY RULE", "N/A"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    50000: { fee: 299, rows: [["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["CONSISTENCY RULE", "N/A"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    100000: { fee: 499, rows: [["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["CONSISTENCY RULE", "N/A"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] }
  },
  "One-Step": {
    5000: { fee: 59, rows: [["TARGET", "5%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    10000: { fee: 99, rows: [["TARGET", "5%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    25000: { fee: 199, rows: [["TARGET", "5%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    50000: { fee: 299, rows: [["TARGET", "5%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    100000: { fee: 459, rows: [["TARGET", "5%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] }
  },
  "Two-Step": {
    5000: { fee: 29, rows: [["STEP 1 TARGET", "5%"], ["STEP 2 TARGET", "3%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    10000: { fee: 49, rows: [["STEP 1 TARGET", "5%"], ["STEP 2 TARGET", "3%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    25000: { fee: 99, rows: [["STEP 1 TARGET", "5%"], ["STEP 2 TARGET", "3%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    50000: { fee: 199, rows: [["STEP 1 TARGET", "5%"], ["STEP 2 TARGET", "3%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    100000: { fee: 399, rows: [["STEP 1 TARGET", "5%"], ["STEP 2 TARGET", "3%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] }
  }
};

window.loadLiveFundedNestPrograms = function (onUpdate) {
  fetch('https://fundednest.fundednestsupport.workers.dev/api/programs', { method: 'GET' })
    .then(function (r) { return r.json(); })
    .then(function (res) {
      if (res && res.ok && res.programs) {
        ['Instant', 'One-Step', 'Two-Step'].forEach(function (k) {
          if (res.programs[k]) window.FUNDEDNEST_PROGRAMS[k] = res.programs[k];
        });
        if (typeof onUpdate === 'function') onUpdate(window.FUNDEDNEST_PROGRAMS);
      }
    })
    .catch(function () {});
};
