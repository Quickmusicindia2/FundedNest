/**
 * Shared funding program tiers, fees, and rules for FundedNest.
 * Single source of truth used by both index.html (script.js) and programs.html.
 */
window.FUNDEDNEST_PROGRAMS = {
  "Instant": {
    5000: { fee: 69, rows: [["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["CONSISTENCY RULE", "N/A"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    10000: { fee: 129, rows: [["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["CONSISTENCY RULE", "N/A"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    25000: { fee: 249, rows: [["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["CONSISTENCY RULE", "N/A"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    50000: { fee: 449, rows: [["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["CONSISTENCY RULE", "N/A"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    100000: { fee: 699, rows: [["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["CONSISTENCY RULE", "N/A"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] }
  },
  "One-Step": {
    5000: { fee: 79, rows: [["TARGET", "10%"], ["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    10000: { fee: 139, rows: [["TARGET", "10%"], ["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    25000: { fee: 249, rows: [["TARGET", "10%"], ["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    50000: { fee: 359, rows: [["TARGET", "10%"], ["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    100000: { fee: 629, rows: [["TARGET", "10%"], ["MAX DAILY LOSS", "3%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] }
  },
  "Two-Step": {
    5000: { fee: 39, rows: [["STEP 1 TARGET", "8%"], ["STEP 2 TARGET", "5%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    10000: { fee: 69, rows: [["STEP 1 TARGET", "8%"], ["STEP 2 TARGET", "5%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    25000: { fee: 179, rows: [["STEP 1 TARGET", "8%"], ["STEP 2 TARGET", "5%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    50000: { fee: 299, rows: [["STEP 1 TARGET", "8%"], ["STEP 2 TARGET", "5%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] },
    100000: { fee: 569, rows: [["STEP 1 TARGET", "8%"], ["STEP 2 TARGET", "5%"], ["MAX DAILY LOSS", "5%"], ["MAX TOTAL LOSS", "15%"], ["MIN TRADING DAYS", "3"], ["TRADING PERIOD", "Unlimited"], ["MAX LEVERAGE", "1:100"], ["REWARD SPLIT", "90%"]] }
  }
};
