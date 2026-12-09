// FundedNest - EXACT pricing & rules as per reference video
const DATA={
"Instant":{
  5000:{fee:69,rows:[["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["CONSISTENCY RULE","N/A"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  10000:{fee:129,rows:[["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["CONSISTENCY RULE","N/A"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  25000:{fee:249,rows:[["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["CONSISTENCY RULE","N/A"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  50000:{fee:449,rows:[["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["CONSISTENCY RULE","N/A"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]},
  100000:{fee:699,rows:[["MAX DAILY LOSS","3%"],["MAX TOTAL LOSS","15%"],["MIN TRADING DAYS","3"],["CONSISTENCY RULE","N/A"],["TRADING PERIOD","Unlimited"],["MAX LEVERAGE","1:100"],["REWARD SPLIT","90%"]]}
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
  let user=window.FundedNestAuth && FundedNestAuth.getCurrentUser();
  document.getElementById('ctaBtn').innerText = user ? 'Go to Dashboard →' : (prog==='Instant' ? 'Get Funded Instantly' : 'Start Evaluation');
}
function setProg(el){prog=el.dataset.p;document.querySelectorAll('.tab').forEach(b=>b.classList.remove('active'));el.classList.add('active');render();}
function setAmt(v){amt=v;render();}
render();

const SUN_SVG='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';
const MOON_SVG='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>';
function renderThemeIcon(isLight){
  let ic=document.getElementById('themeIcon');
  if(ic) ic.innerHTML=isLight?MOON_SVG:SUN_SVG;
}
function toggleTheme(){
  let isLight=document.body.classList.toggle('light');
  renderThemeIcon(isLight);
  try{localStorage.setItem('fn-theme',isLight?'light':'dark')}catch(e){}
}
(function(){try{let isLight=localStorage.getItem('fn-theme')==='light';if(isLight)document.body.classList.add('light');renderThemeIcon(isLight);}catch(e){}})();

// ===== LOCAL AUTH UI (delegates to FundedNestAuth in auth.js) =====
let authMode='login';

function setAuthMessage(text, isSuccess){
  let msg=document.getElementById('authMsg');
  if(!msg) return;
  msg.style.color = isSuccess ? '#16a34a' : '#dc2626';
  msg.innerText = text || '';
}

function switchAuth(mode){
  authMode=mode==='signup'?'signup':'login';
  let signupFields=document.getElementById('signupFields');
  if(signupFields) signupFields.style.display = authMode==='signup'?'block':'none';
  document.getElementById('authTitle').innerText = authMode==='signup' ? 'Create your account' : 'Welcome to FundedNest';
  document.getElementById('authBtn').innerText = authMode==='signup' ? 'Sign Up →' : 'Login →';
  document.getElementById('tabLogin').style.background = authMode==='login' ? '#7c3aed' : 'transparent';
  document.getElementById('tabLogin').style.color = authMode==='login' ? '#fff' : '#111';
  document.getElementById('tabSignup').style.background = authMode==='signup' ? '#7c3aed' : 'transparent';
  document.getElementById('tabSignup').style.color = authMode==='signup' ? '#fff' : '#111';
  setAuthMessage('', false);
}

function goToDashboard(){
  if(window.FundedNestAuth) FundedNestAuth.setSelectedPlan(prog, amt);
  window.location.href = 'dashboard.html';
}

function handleAuthAction(){
  let menu=document.getElementById('menu');
  if(menu) menu.classList.remove('open');
  if(window.FundedNestAuth){
    FundedNestAuth.setSelectedPlan(prog, amt);
    if(FundedNestAuth.getCurrentUser()){
      goToDashboard();
      return;
    }
  }
  showLogin('login');
}

function showLogin(mode){
  let menu=document.getElementById('menu');
  if(menu) menu.classList.remove('open');
  let modal=document.getElementById('loginModal');
  if(!modal) return;
  let btn=document.getElementById('authBtn');
  if(btn) btn.disabled=false;
  let passEl=document.getElementById('authPass');
  if(passEl) passEl.value='';
  switchAuth(mode || 'login');
  modal.classList.add('show');
  modal.style.display='flex';
  modal.style.zIndex='9999';
}

function hideLogin(){
  let modal=document.getElementById('loginModal');
  if(modal){
    modal.classList.remove('show');
    modal.style.display='none';
  }
}

function handleAuth(){
  let email=document.getElementById('authEmail').value;
  let pass=document.getElementById('authPass').value;
  let name=document.getElementById('authName') ? document.getElementById('authName').value : '';
  let dob=document.getElementById('authDob') ? document.getElementById('authDob').value : '';
  let btn=document.getElementById('authBtn');

  let res = authMode==='signup'
    ? FundedNestAuth.register({ name: name, dob: dob, email: email, pass: pass })
    : FundedNestAuth.login({ email: email, pass: pass });

  if(!res.ok){
    setAuthMessage(res.error, false);
    return;
  }

  FundedNestAuth.setSelectedPlan(prog, amt);
  if(btn) btn.disabled=true;
  setAuthMessage(
    authMode==='signup' ? 'Account ban gaya! Dashboard khul raha hai ✅' : 'Login successful! Dashboard khul raha hai ✅',
    true
  );
  updateAuthUI();
  setTimeout(()=>{ window.location.href='dashboard.html'; }, 500);
}

function updateAuthUI(){
  let user = window.FundedNestAuth ? FundedNestAuth.getCurrentUser() : null;
  let menuAuthBtn=document.getElementById('menuAuthBtn');
  let menuLogoutBtn=document.getElementById('menuLogoutBtn');

  if(menuAuthBtn) menuAuthBtn.innerText = user ? 'Dashboard →' : 'Sign In →';
  if(menuLogoutBtn) menuLogoutBtn.style.display = user ? 'block' : 'none';
  render();
}

function logoutUser(){
  if(window.FundedNestAuth) FundedNestAuth.logout();
  let menu=document.getElementById('menu');
  if(menu) menu.classList.remove('open');
  updateAuthUI();
}

const INFO_CONTENT={
  battle:{
    emoji:'🏆',
    title:'Battle Clash • December',
    tag:'LIVE COMPETITION',
    body:'Compete in FundedNest Battle Clash on simulated accounts across Forex, Gold, Indices, and Crypto. Top-ranked traders win funded evaluation accounts and cash prizes with zero entry hassle.',
    btnText:'Join Battle Clash →',
    action:function(){closeInfoModal();handleAuthAction();}
  },
  terms:{
    emoji:'📄',
    title:'Terms & Conditions',
    tag:'PLATFORM AGREEMENT',
    body:'FundedNest provides simulated trading evaluations using virtual capital. Traders must be 18+, follow all program risk parameters (daily loss, max total loss, and prohibited strategies), and maintain accurate account details.',
    btnText:'View Trading Rules →',
    action:function(){window.location.href='rules.html';}
  },
  privacy:{
    emoji:'🔒',
    title:'Privacy Policy',
    tag:'DATA & SECURITY',
    body:'In this demo setup, your account name, birthday, email, and session preferences are stored locally in your browser (localStorage) and are never sold or shared with third parties.',
    btnText:'Got It',
    action:function(){closeInfoModal();}
  },
  affiliates:{
    emoji:'🤝',
    title:'Affiliates Program',
    tag:'PARTNER WITH FNEST',
    body:'Refer traders to FundedNest and earn commissions on qualified challenge registrations. For partner onboarding and custom referral links, reach out to support@fundednest.com.',
    btnText:'Start Referring →',
    action:function(){closeInfoModal();handleAuthAction();}
  }
};

function openInfoModal(key){
  let item=INFO_CONTENT[key];
  let modal=document.getElementById('infoModal');
  if(!item || !modal) return;
  document.getElementById('infoEmoji').textContent=item.emoji;
  document.getElementById('infoTitle').textContent=item.title;
  document.getElementById('infoTag').textContent=item.tag;
  document.getElementById('infoBody').textContent=item.body;
  let btn=document.getElementById('infoActionBtn');
  btn.textContent=item.btnText;
  btn.onclick=item.action;
  modal.classList.add('show');
  modal.style.display='flex';
}

function closeInfoModal(){
  let modal=document.getElementById('infoModal');
  if(modal){modal.classList.remove('show');modal.style.display='none';}
}

(function bindModalEvents(){
  let modal=document.getElementById('loginModal');
  if(modal){
    modal.addEventListener('click', function(e){
      if(e.target===modal) hideLogin();
    });
  }
  let infoModal=document.getElementById('infoModal');
  if(infoModal){
    infoModal.addEventListener('click', function(e){
      if(e.target===infoModal) closeInfoModal();
    });
  }
  let dobEl=document.getElementById('authDob');
  if(dobEl) dobEl.max=new Date().toISOString().split('T')[0];
  ['authName','authDob','authEmail','authPass'].forEach(function(id){
    let el=document.getElementById(id);
    if(el){
      el.addEventListener('keydown', function(e){
        if(e.key==='Enter') handleAuth();
      });
    }
  });
  let menu=document.getElementById('menu');
  if(menu){
    menu.querySelectorAll('a').forEach(function(link){
      link.addEventListener('click', function(){
        menu.classList.remove('open');
      });
    });
    document.addEventListener('click', function(e){
      if(menu.classList.contains('open') && !menu.contains(e.target) && !e.target.closest('.menu-btn')){
        menu.classList.remove('open');
      }
    });
  }
})();

updateAuthUI();
