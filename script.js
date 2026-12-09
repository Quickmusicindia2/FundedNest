// FundedNest - EXACT pricing & rules as per reference video
const DATA={
"Instant":{
  5000:{fee:69,rows:[["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["CONSISTENCY RULE","15%"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  10000:{fee:129,rows:[["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["CONSISTENCY RULE","15%"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  25000:{fee:249,rows:[["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["CONSISTENCY RULE","15%"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  50000:{fee:449,rows:[["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["CONSISTENCY RULE","15%"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  100000:{fee:699,rows:[["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["CONSISTENCY RULE","15%"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]}
},
"One-Step":{
  5000:{fee:79,rows:[["TARGET","10%"],["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  10000:{fee:139,rows:[["TARGET","10%"],["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  25000:{fee:249,rows:[["TARGET","10%"],["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  50000:{fee:359,rows:[["TARGET","10%"],["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  100000:{fee:629,rows:[["TARGET","10%"],["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]}
},
"Two-Step":{
  5000:{fee:39,rows:[["STEP 1 TARGET","8%"],["STEP 2 TARGET","5%"],["MAX DAILY LOSS","5%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  10000:{fee:69,rows:[["STEP 1 TARGET","8%"],["STEP 2 TARGET","5%"],["MAX DAILY LOSS","5%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  25000:{fee:179,rows:[["STEP 1 TARGET","8%"],["STEP 2 TARGET","5%"],["MAX DAILY LOSS","5%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  50000:{fee:299,rows:[["STEP 1 TARGET","8%"],["STEP 2 TARGET","5%"],["MAX DAILY LOSS","5%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  100000:{fee:569,rows:[["STEP 1 TARGET","8%"],["STEP 2 TARGET","5%"],["MAX DAILY LOSS","5%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]}
}
};
let prog='Instant', amt=5000;
function render(){
  document.getElementById('sizes').innerHTML=[5000,10000,25000,50000,100000].map(v=>`<button class="size-btn ${v===amt?'active':''}" onclick="setAmt(${v})">$${v.toLocaleString()}</button>`).join('');
  let d=DATA[prog][amt];
  document.getElementById('cap').innerText='$'+amt.toLocaleString();
  document.getElementById('fee').innerText='$'+d.fee;
  document.getElementById('rulesBox').innerHTML=d.rows.map(r=>`<div><span>${r[0]}</span><b class="${r[1]==='Unlimited'||r[1]==='90%'?'green':''}">${r[1]}</b></div>`).join('');
  document.getElementById('ctaBtn').innerText = prog==='Instant' ? 'Get Funded Instantly' : 'Start Evaluation';
}
function setProg(el){prog=el.dataset.p;document.querySelectorAll('.tab').forEach(b=>b.classList.remove('active'));el.classList.add('active');render();}
function setAmt(v){amt=v;render();}
function showLogin(){document.getElementById('loginModal').classList.add('show')}
function hideLogin(){document.getElementById('loginModal').classList.remove('show')}
render();

function toggleTheme(){
  let isLight=document.body.classList.toggle('light');
  let ic=document.getElementById('themeIcon'); if(ic) ic.innerText=isLight?'🌙':'☀️';
  try{localStorage.setItem('fn-theme',isLight?'light':'dark')}catch(e){}
}
(function(){try{if(localStorage.getItem('fn-theme')==='light'){document.body.classList.add('light');let el=document.getElementById('themeIcon');if(el)el.innerText='🌙';}}catch(e){}})();

// V5: default DARK - do not auto-enable light
