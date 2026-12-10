// FundedNest - uses shared program pricing & rules from programs-data.js
const DATA = window.FUNDEDNEST_PROGRAMS;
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
if(window.loadLiveFundedNestPrograms){window.loadLiveFundedNestPrograms(function(){render();});}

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
let forgotOtpSent=false;

function setAuthMessage(text, isSuccess){
  let msg=document.getElementById('authMsg');
  if(!msg) return;
  msg.style.color = isSuccess ? '#16a34a' : '#dc2626';
  msg.innerText = text || '';
}

function togglePassVisibility(inputId, btnId){
  let el=document.getElementById(inputId || 'authPass');
  let btn=document.getElementById(btnId || 'togglePassBtn');
  if(!el || !btn) return;
  let show = el.type==='password';
  el.type = show ? 'text' : 'password';
  btn.innerText = show ? 'Hide' : 'Show';
}

function switchAuth(mode){
  authMode = mode==='signup' ? 'signup' : (mode==='forgot' ? 'forgot' : 'login');
  let isForgot = authMode==='forgot';
  let isSignup = authMode==='signup';
  let isLogin = authMode==='login';

  let loginFields=document.getElementById('loginFields');
  let signupFields=document.getElementById('signupFields');
  let forgotFields=document.getElementById('forgotFields');
  let createWrap=document.getElementById('createAccountWrap');
  let backLoginWrap=document.getElementById('backToLoginWrap');

  if(loginFields) loginFields.style.display = isLogin ? 'block' : 'none';
  if(signupFields) signupFields.style.display = isSignup ? 'block' : 'none';
  if(forgotFields) forgotFields.style.display = isForgot ? 'block' : 'none';
  if(createWrap) createWrap.style.display = isLogin ? 'block' : 'none';
  if(backLoginWrap) backLoginWrap.style.display = isSignup ? 'block' : 'none';

  let titleEl=document.getElementById('authTitle');
  let subEl=document.getElementById('authSub');
  let btnEl=document.getElementById('authBtn');

  if(isForgot){
    forgotOtpSent = false;
    let otpSec=document.getElementById('forgotOtpSection');
    let resendBtn=document.getElementById('resendOtpBtn');
    let emailSrc=document.getElementById('authEmail');
    let forgotEmailEl=document.getElementById('forgotEmail');
    let otpEl=document.getElementById('forgotOtp');
    let newPassEl=document.getElementById('forgotNewPass');
    if(otpSec) otpSec.style.display = 'none';
    if(resendBtn) resendBtn.style.display = 'none';
    if(forgotEmailEl && emailSrc && emailSrc.value && !forgotEmailEl.value){
      forgotEmailEl.value = emailSrc.value;
    }
    if(otpEl) otpEl.value = '';
    if(newPassEl) newPassEl.value = '';
    if(titleEl) titleEl.innerText = 'Reset your password';
    if(subEl) subEl.innerText = 'Email par 6-digit OTP mangwa kar password reset karein';
    if(btnEl){ btnEl.disabled = false; btnEl.innerText = 'Send OTP →'; }
  } else if(isSignup){
    ['authName','authDob','signupEmail','signupPass'].forEach(function(id){
      let el=document.getElementById(id);
      if(el) el.value='';
    });
    let sPassEl=document.getElementById('signupPass');
    let sBtnEl=document.getElementById('toggleSignupPassBtn');
    if(sPassEl) sPassEl.type='password';
    if(sBtnEl) sBtnEl.innerText='Show';
    if(titleEl) titleEl.innerText = 'Create an Account';
    if(subEl) subEl.innerText = 'Naya FundedNest account banayein';
    if(btnEl){ btnEl.disabled = false; btnEl.innerText = 'Sign Up →'; }
  } else {
    if(titleEl) titleEl.innerText = 'Welcome to FundedNest';
    if(subEl) subEl.innerText = 'Apne account mein login karein';
    if(btnEl){ btnEl.disabled = false; btnEl.innerText = 'Login →'; }
  }

  setAuthMessage('', false);
}

async function resendForgotOtp(){
  let email = document.getElementById('forgotEmail') ? document.getElementById('forgotEmail').value : '';
  let btn = document.getElementById('resendOtpBtn');
  if(btn){ btn.disabled = true; btn.innerText = 'Sending...'; }
  let res = await FundedNestAuth.requestPasswordReset(email);
  if(btn){ btn.disabled = false; btn.innerText = 'Resend OTP'; }
  setAuthMessage(res.ok ? res.message : res.error, !!res.ok);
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

async function handleAuth(){
  let btn=document.getElementById('authBtn');
  let prevLabel=btn ? btn.innerText : '';

  if(authMode==='forgot'){
    let forgotEmail = document.getElementById('forgotEmail') ? document.getElementById('forgotEmail').value : '';
    if(!forgotOtpSent){
      if(btn){ btn.disabled=true; btn.innerText='Sending OTP...'; }
      let otpRes = await FundedNestAuth.requestPasswordReset(forgotEmail);
      if(!otpRes.ok){
        if(btn){ btn.disabled=false; btn.innerText=prevLabel; }
        setAuthMessage(otpRes.error, false);
        return;
      }
      forgotOtpSent = true;
      let otpSec=document.getElementById('forgotOtpSection');
      let resendBtn=document.getElementById('resendOtpBtn');
      if(otpSec) otpSec.style.display='block';
      if(resendBtn) resendBtn.style.display='inline-block';
      if(btn){ btn.disabled=false; btn.innerText='Reset Password →'; }
      setAuthMessage(otpRes.message, true);
      return;
    }

    let otpVal = document.getElementById('forgotOtp') ? document.getElementById('forgotOtp').value : '';
    let newPassVal = document.getElementById('forgotNewPass') ? document.getElementById('forgotNewPass').value : '';
    if(btn){ btn.disabled=true; btn.innerText='Resetting...'; }
    let resetRes = await FundedNestAuth.confirmPasswordReset({ email: forgotEmail, otp: otpVal, newPass: newPassVal });
    if(!resetRes.ok){
      if(btn){ btn.disabled=false; btn.innerText=prevLabel; }
      setAuthMessage(resetRes.error, false);
      return;
    }

    let authEmailEl = document.getElementById('authEmail');
    if(authEmailEl) authEmailEl.value = forgotEmail.trim().toLowerCase();
    switchAuth('login');
    setAuthMessage(resetRes.message, true);
    return;
  }

  let isSignup = authMode==='signup';
  let email=document.getElementById(isSignup ? 'signupEmail' : 'authEmail').value;
  let pass=document.getElementById(isSignup ? 'signupPass' : 'authPass').value;
  let name=document.getElementById('authName') ? document.getElementById('authName').value : '';
  let dob=document.getElementById('authDob') ? document.getElementById('authDob').value : '';

  if(btn){ btn.disabled=true; btn.innerText='Please wait...'; }
  let res = isSignup
    ? await FundedNestAuth.register({ name: name, dob: dob, email: email, pass: pass })
    : await FundedNestAuth.login({ email: email, pass: pass });

  if(!res.ok){
    if(btn){ btn.disabled=false; btn.innerText=prevLabel; }
    setAuthMessage(res.error, false);
    if(authMode==='login' && /Sign Up/i.test(res.error)){
      setAuthMessage('Account nahi mila — neeche Create an Account par click karein.', false);
    }
    return;
  }

  FundedNestAuth.setSelectedPlan(prog, amt);
  setAuthMessage(
    authMode==='signup' ? 'Account ban gaya! Dashboard khul raha hai ✅' : 'Login successful! Dashboard khul raha hai ✅',
    true
  );
  updateAuthUI();
  setTimeout(()=>{ window.location.href='dashboard.html'; }, 400);
}

function updateAuthUI(){
  let user = window.FundedNestAuth ? FundedNestAuth.getCurrentUser() : null;
  let menuAuthBtn=document.getElementById('menuAuthBtn');
  let menuLogoutBtn=document.getElementById('menuLogoutBtn');

  if(window.FundedNestAuth && FundedNestAuth.syncMenuAuth) FundedNestAuth.syncMenuAuth();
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
  terms:{
    emoji:'📄',
    title:'Terms & Conditions',
    tag:'FUNDEDNEST TERMS OF USE',
    sections:[
      {h:'1. Binding Agreement & Eligibility',t:'By accessing FundedNest or enrolling in any evaluation program, you agree to these Terms of Use. Traders must be at least 18 years old and provide accurate account details.'},
      {h:'2. Simulated Environment & Non-Investment Advice',t:'FundedNest operates as an educational and trader evaluation platform using simulated accounts and virtual capital. Services do not constitute investment advice, portfolio management, or regulated brokerage services.'},
      {h:'3. Trading Rules & Prohibited Practices',t:'All accounts must follow Max Daily Loss, Max Total Loss, and Minimum Trading Days parameters. Toxic trading practices — including latency arbitrage, tick scalping, internal/cross-account hedging, and restricted funded news-window trading — are strictly prohibited.'},
      {h:'4. Payouts & Reward Split',t:'Qualified traders who satisfy program criteria and compliance reviews may request reward payouts under the applicable reward split (up to 90%) and payout schedule.'},
      {h:'5. Modifications & Account Enforcement',t:'FundedNest reserves the right to amend these Terms at any time and to suspend or terminate accounts that violate risk or behavioral rules. Continued platform use constitutes acceptance of updated Terms.'}
    ],
    btnText:'View Trading Rules →',
    action:function(){window.location.href='rules.html';}
  },
  privacy:{
    emoji:'🔒',
    title:'Privacy Policy',
    tag:'LAST UPDATED: 12/9/2026',
    sections:[
      {h:'Introduction',t:'Welcome to FundedNest Trading Platform. We are committed to protecting your personal information and your right to privacy. If you have any questions or concerns about our policy or practices regarding your personal information, please contact us at fundednestsupport@gmail.com.'},
      {h:'Information We Collect',t:'We collect personal information that you voluntarily provide when registering on the platform, expressing interest in our products or services, participating in platform activities, or contacting us:\n• Personal Information: Name, email address, phone number, birthday, and other contact information.\n• Financial Information: Payment information, trading account details, and transaction history.\n• Usage Data: Information on how you use our platform, including IP address, browser type, and access times.'},
      {h:'How We Use Your Information',t:'We use personal information collected via our platform for business purposes including:\n• To facilitate account creation and logon process.\n• To administer your trading activities and manage your account.\n• To send administrative information to you.\n• To protect our platform from fraud and other illegal activities.\n• For data analysis, identifying usage trends, and evaluating and improving our platform.'},
      {h:'Sharing Your Information',t:'We may process or share data based on the following legal bases:\n• Consent: When you have given specific consent to use your personal information for a specific purpose.\n• Legitimate Interests: When reasonably necessary to achieve our legitimate business interests.\n• Performance of a Contract: To fulfill the terms of a contract we have entered into with you.\n• Legal Obligations: Where legally required to comply with applicable law, governmental requests, judicial proceedings, court orders, or legal processes.'},
      {h:'Data Security',t:'We have implemented appropriate technical and organizational security measures designed to protect the security of any personal information we process. However, please remember that no internet transmission can be guaranteed 100% secure.'},
      {h:'Your Privacy Rights',t:'In some regions, you may have rights under applicable data protection laws, including requesting access to and a copy of your personal information, rectification or erasure, restricting processing, and data portability where applicable. To make such a request, contact us at fundednestsupport@gmail.com.'},
      {h:'Cookies and Tracking Technologies',t:'We may use cookies and similar tracking technologies (like web beacons and pixels) to access or store information. Specific details on how we use these technologies and how you can refuse certain cookies are set out in our Cookie Policy.'},
      {h:'Updates to This Policy',t:'We may update this privacy policy from time to time to reflect changes to our practices or for other operational, legal, or regulatory reasons.'},
      {h:'Contact Us',t:'If you have questions or comments about this policy, you may email us at fundednestsupport@gmail.com.'}
    ],
    btnText:'Got It',
    action:function(){closeInfoModal();}
  },
  affiliates:{
    emoji:'🤝',
    title:'Affiliates Program',
    tag:'PARTNER WITH FNEST',
    body:'Refer traders to FundedNest and earn commissions on qualified challenge registrations. For partner onboarding and custom referral links, reach out to fundednestsupport@gmail.com.',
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
  let bodyEl=document.getElementById('infoBody');
  bodyEl.innerHTML='';
  if(item.sections && item.sections.length){
    item.sections.forEach(function(sec){
      let card=document.createElement('div');
      card.style.cssText='background:#f5f3ff;border-radius:12px;padding:10px 12px;margin-bottom:8px';
      let title=document.createElement('div');
      title.style.cssText='font-weight:700;color:#1e1b4b;margin-bottom:3px;font-size:13px';
      title.textContent=sec.h;
      let text=document.createElement('div');
      text.style.cssText='color:#4b5563;font-size:13px;line-height:1.5;white-space:pre-line';
      text.textContent=sec.t;
      card.appendChild(title);
      card.appendChild(text);
      bodyEl.appendChild(card);
    });
  } else {
    bodyEl.textContent=item.body || '';
  }
  bodyEl.scrollTop=0;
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
