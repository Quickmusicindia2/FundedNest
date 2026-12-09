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

// ===== EMAIL AUTH (No Google) - V9 =====
let authMode='login';
function switchAuth(mode){
  authMode=mode;
  document.getElementById('signupNameWrap').style.display = mode==='signup'?'block':'none';
  document.getElementById('authTitle').innerText = mode==='signup' ? 'Create your account' : 'Welcome to FundedNest';
  document.getElementById('authBtn').innerText = mode==='signup' ? 'Sign Up →' : 'Login →';
  document.getElementById('tabLogin').style.background = mode==='login' ? '#7c3aed' : 'transparent';
  document.getElementById('tabLogin').style.color = mode==='login' ? '#fff' : '#111';
  document.getElementById('tabSignup').style.background = mode==='signup' ? '#7c3aed' : 'transparent';
  document.getElementById('tabSignup').style.color = mode==='signup' ? '#fff' : '#111';
  document.getElementById('authMsg').innerText='';
}
function getUsers(){try{return JSON.parse(localStorage.getItem('fn-users')||'{}')}catch(e){return {}}}
function saveUsers(u){localStorage.setItem('fn-users',JSON.stringify(u))}
function handleAuth(){
  let email=document.getElementById('authEmail').value.trim().toLowerCase();
  let pass=document.getElementById('authPass').value;
  let name=document.getElementById('authName') ? document.getElementById('authName').value.trim() : '';
  let msg=document.getElementById('authMsg');
  if(!email || !email.includes('@')){msg.innerText='Sahi email daalo';return;}
  if(!pass || pass.length<6){msg.innerText='Password kam se kam 6 character ka hona chahiye';return;}
  let users=getUsers();
  if(authMode==='signup'){
    if(!name){msg.innerText='Apna naam daalo';return;}
    if(users[email]){msg.innerText='Ye email pehle se registered hai. Login karo.';return;}
    users[email]={name:name,pass:pass,created:Date.now()};
    saveUsers(users);
    localStorage.setItem('fn-session',email);
    msg.style.color='#16a34a'; msg.innerText='Account ban gaya! Login ho gaya ✅';
    setTimeout(()=>{hideLogin();updateAuthUI();},800);
  } else {
    if(!users[email]){msg.innerText='Account nahi mila. Pehle Sign Up karo.';return;}
    if(users[email].pass!==pass){msg.innerText='Galat password hai.';return;}
    localStorage.setItem('fn-session',email);
    msg.style.color='#16a34a'; msg.innerText='Login successful ✅';
    setTimeout(()=>{hideLogin();updateAuthUI();},600);
  }
}
function updateAuthUI(){
  let email=localStorage.getItem('fn-session');
  let badge=document.getElementById('userBadge');
  if(email && badge){badge.style.display='inline-block';document.getElementById('userEmail').innerText=email.split('@')[0];}
}
function logoutUser(){
  localStorage.removeItem('fn-session');
  document.getElementById('userBadge').style.display='none';
  alert('Logged out!');
}
updateAuthUI();

// ===== V10 FIX: Sign In button fix =====
function showLogin(){
  // menu band karo pehle, warna modal uske peeche chhup jata hai
  let m=document.getElementById('menu');
  if(m) m.classList.remove('open');
  let modal=document.getElementById('loginModal');
  if(modal){
    modal.classList.add('show');
    modal.style.display='flex';
    modal.style.zIndex='9999';
  } else {
    alert('Login modal nahi mila - index.html purani hai, nayi index.html upload karo');
  }
}
function hideLogin(){
  let modal=document.getElementById('loginModal');
  if(modal){modal.classList.remove('show'); modal.style.display='none';}
}
