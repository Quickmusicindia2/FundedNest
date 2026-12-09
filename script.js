const prices={5000:{'Two-Step':39,'One-Step':49,'Instant':69},10000:{'Two-Step':79,'One-Step':89,'Instant':129},25000:{'Two-Step':149,'One-Step':179,'Instant':249},50000:{'Two-Step':299,'One-Step':349,'Instant':449},100000:{'Two-Step':569,'One-Step':649,'Instant':699}};
let cur='Two-Step';
function setProg(el,p){cur=p;document.querySelectorAll('.tabs button').forEach(b=>b.classList.remove('active'));el.classList.add('active');update();}
function update(){let s=document.getElementById('size').value;document.getElementById('price').innerText='$'+prices[s][cur];document.getElementById('progName').innerText=cur+' • $'+Number(s).toLocaleString();}
document.getElementById('size').addEventListener('change',update);update();
const payouts=[['Rahul S.','$919','5 Min'],['Aman K.','$1,499','12 Min'],['Priya M.','$546','8 Min'],['Vikram J.','$2,340','6 Min'],['Sneha R.','$874','9 Min'],['Arjun T.','$1,120','4 Min']];
document.getElementById('payoutList').innerHTML=payouts.map(p=>`<div class="pcard"><span style="color:#22c55e">✅ Payout Approved</span><h3 style="margin:12px 0">${p[1]}</h3><p>${p[0]} • Processed in ${p[2]}</p><small style="color:#888">Via Bank / UPI / Crypto</small></div>`).join('');
