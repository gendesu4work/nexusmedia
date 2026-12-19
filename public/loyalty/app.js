'use strict';
// Loyalty stamp cards for coffee shops. Database: supabase/loyalty-schema.sql (project oytgbzaukedyfifavvlq).
// Customers: name + mobile + 4-digit PIN, session token in localStorage (they are not Supabase users).
// Café owners: Supabase email login (same logins as /pos and /inventory), dashboard at #staff.
const SUPABASE_URL='https://oytgbzaukedyfifavvlq.supabase.co',SUPABASE_KEY='sb_publishable_Anms_YAih0GhtNJ3fVYEnA_wMsv8TA9';
const SITE=location.origin+'/loyalty/';
const THEMES={espresso:['Mocha','#A86E45'],latte:['Caramel','#C08552'],matcha:['Matcha','#6F8F5C'],berry:['Rose','#C0647F'],ocean:['Sky','#4F8AA4'],noir:['Classic','#4A433D']};

const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P={
 cup:'<path d="M4.5 9h12v4.5A5.5 5.5 0 0 1 11 19h-1a5.5 5.5 0 0 1-5.5-5.5z"/><path d="M16.5 10.5h1.25a2.75 2.75 0 0 1 0 5.5H16"/><path d="M8.5 3.5c-.8 1 .8 1.8 0 3M12.5 3.5c-.8 1 .8 1.8 0 3"/>',
 gift:'<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M12 8v12.5M5.5 12v7.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V12M8 8a2.5 2.5 0 1 1 0-5c2.5 0 4 5 4 5s1.5-5 4-5a2.5 2.5 0 1 1 0 5"/>',
 scan:'<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
 users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6"/>',
 chart:'<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
 store:'<path d="M4 10v10h16V10M3 10l1.5-6h15L21 10a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 20v-5h4v5"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',
 check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
 share:'<path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
 print:'<path d="M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
 link:'<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>',
 out:'<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
 plussq:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
 dots:'<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
 vdots:'<circle cx="12" cy="6" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18" r="1.3"/>',
 spark:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>'
};
const I=(n,cls='i')=>`<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${P[n]}</svg>`;

const ERR={bad_phone:'Enter a valid mobile number, like 0917 123 4567.',bad_name:'Enter your name.',bad_pin:'Your PIN is 4 digits.',
 phone_taken:'This number already has an account. Sign in with your PIN instead.',no_account:'No account uses this number yet. Create your card first.',
 wrong_pin:'Wrong PIN. After 5 tries the number locks for 15 minutes.',locked:'Too many wrong PINs. Try again in 15 minutes.',
 signed_out:'You were signed out. Sign in again.',no_shop:'This café was not found. Scan the QR code at the counter again.',
 no_card:'That card is not from your café, or the code is wrong.',too_many:'That is more stamps than this card can hold.',
 not_enough:'Not enough stamps for a reward yet.',cant_undo:'That can no longer be undone (15 minutes have passed).',bad_qty:'Choose 1 to 10 stamps.'};
const errMsg=e=>{const m=String(e&&e.message||'').match(/LOY:(\w+)/);if(m)return ERR[m[1]]||'Something went wrong.';
 if(!navigator.onLine)return 'You are offline. Connect to the internet and try again.';
 if(/Invalid login/i.test(e&&e.message))return 'Wrong email or password.';
 if(/check constraint|violates/i.test(e&&e.message))return 'Please check the details and try again.';
 return (e&&e.message)||'Something went wrong. Try again.'};

let sb=null,token=localStorage.getItem('loy-token'),me=null,pollT=0,shop=null,session=null,ov=null;
const app=$('#app');
async function rpc(fn,args){const{data,error}=await sb.rpc(fn,args||{});if(error)throw error;if(data&&data.error)throw new Error('LOY:'+data.error);return data}
const render=h=>{app.innerHTML=h;const nv=app.querySelector('.nav');if(nv)app.append(nv);if(app.dataset.still){delete app.dataset.still;app.firstElementChild?.classList.remove('fade');window.scrollTo({top:0,behavior:'smooth'})}else window.scrollTo(0,0)};
const go=h=>{if(location.hash==='#'+h)route();else location.hash=h};
const cleanUrl=()=>history.replaceState(null,'',location.pathname+location.hash);
const vib=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
function busy(btn,on){if(!btn)return;btn.classList.toggle('busy',on);btn.disabled=on}
let toastT;function toast(msg,action,fn){const t=$('#toast');clearTimeout(toastT);t.classList.toggle('top',$('#sheet').open);t.innerHTML=`<span>${esc(msg)}</span>${action?`<button type="button">${esc(action)}</button>`:''}`;
 const hide=()=>{t.classList.remove('show');setTimeout(()=>{if(!t.classList.contains('show'))try{t.hidePopover()}catch(e){}},300)};
 if(action)t.querySelector('button').onclick=()=>{hide();fn()};try{if(t.matches(':popover-open'))t.hidePopover();t.showPopover()}catch(e){}requestAnimationFrame(()=>t.classList.add('show'));toastT=setTimeout(hide,action?6000:3200)}
function burst(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const b=document.createElement('div');b.className='burst';
 const C=['#D9A066','#9A4A12','#F4B6C6','#BFD49A','#9CD3E3','#F6EBDD'];for(let i=0;i<60;i++){const e=document.createElement('i');e.style.left=Math.random()*100+'%';e.style.background=C[i%C.length];
  e.style.setProperty('--dx',(Math.random()*160-80)+'px');e.style.setProperty('--r',(Math.random()*720-360)+'deg');e.style.animationDelay=Math.random()*.4+'s';e.style.animationDuration=1.2+Math.random()*1+'s';b.append(e)}
 document.body.append(b);setTimeout(()=>b.remove(),3000)}
const ago=t=>{if(!t)return 'never';const s=(Date.now()-new Date(t))/1000;if(s<60)return 'just now';if(s<3600)return Math.floor(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';
 const d=Math.floor(s/86400);return d===1?'yesterday':d<30?d+' days ago':new Date(t).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'})};
const hello=()=>{const h=new Date().getHours();return h<12?'Good morning':h<18?'Good afternoon':'Good evening'};
const first=n=>String(n||'').trim().split(/\s+/)[0];

// ---------- QR code (qrcode-generator, MIT) drawn as an SVG ----------
function qrSvg(text){if(!window.qrcode)return '<p class="small muted">The QR code could not load. Use the code below.</p>';
 const q=qrcode(0,'M');q.addData(text);q.make();const n=q.getModuleCount(),m=2;let d='';
 const finder=(r,c)=>(r<7&&c<7)||(r<7&&c>=n-7)||(r>=n-7&&c<7);
 for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c)&&!finder(r,c))d+=`M${c+m+.5},${r+m+.08}a.42.42 0 1 1 0 .84a.42.42 0 1 1 0-.84z`;
 const eye=(x,y)=>`<rect x="${x+.5}" y="${y+.5}" width="6" height="6" rx="1.8" fill="none" stroke="#241A13" stroke-width="1"/><rect x="${x+2}" y="${y+2}" width="3" height="3" rx=".9" fill="#241A13"/>`;
 return `<svg viewBox="0 0 ${n+m*2} ${n+m*2}" role="img" aria-label="QR code"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#241A13"/>${eye(m,m)}${eye(m+n-7,m)}${eye(m,m+n-7)}</svg>`}

// ---------- the stamp card ----------
function cardHTML(s,stamps,o={}){const n=s.needed,f=Math.min(stamps,n),ready=stamps>=n,extra=Math.max(0,stamps-n);let dots='';
 for(let i=0;i<n;i++){const on=i<f,gift=i===n-1,fresh=o.fresh&&i>=o.fresh[0]&&i<o.fresh[1];
  dots+=`<span class="st${on?' on':''}${gift?' gift':''}${fresh?' new':''}" style="--rot:${((i*37)%17)-8}deg${fresh?`;animation-delay:${(i-o.fresh[0])*.12}s`:''}">${I(gift?'gift':'cup','')}</span>`}
 return `<div class="card${o.mini?' mini':''}${ready?' ready':''}" data-theme="${esc(s.theme||'espresso')}">
  <div class="card-h"><div><div class="card-name">${esc(s.name)}</div>${s.tagline?`<div class="card-tag">${esc(s.tagline)}</div>`:''}</div>
  <span class="card-count" aria-label="${f} of ${n} stamps">${f}/${n}${extra?` +${extra}`:''}</span></div>
  <div class="stamps n${n}" aria-hidden="true">${dots}</div>
  <div class="card-f"><span>Reward<br><b>${esc(s.reward)}</b></span><span style="text-align:right">${ready?`<b>Reward ready</b><br>Show the barista`:`<b>${n-f} more</b><br>to go`}</span></div></div>`}

// ---------- routing ----------
const Q=()=>new URLSearchParams(location.search);
async function route(){clearInterval(pollT);const h=decodeURIComponent(location.hash.slice(1));
 if($('#sheet').open)$('#sheet').close();
 if(h.startsWith('staff'))return staffRoute(h.split('/')[1]||'stamp');
 const slug=Q().get('shop');
 if(h==='signin')return signinView(slug);
 if(token){if(slug)return joinWithToken(slug);if(h.startsWith('card/'))return cardView(h.slice(5));return walletView()}
 if(slug)return joinView(slug);
 return landingView()}
addEventListener('hashchange',route);

// ---------- landing ----------
function landingView(){const demo=(t,name,tag,n,k)=>cardHTML({name,tagline:tag,needed:n,reward:'Free drink',theme:t},k);
 render(`<div class="wrap fade">
 <div class="top"><span class="brand"><img src="logo.svg" alt="">Loyalty</span><a class="btn sm ghost" href="#signin">Sign in</a></div>
 <div class="hero-cards" aria-hidden="true">${demo('matcha','Leaf &amp; Bean','Slow bar',10,4)}${demo('berry','Rosé Roasters','Since 2019',10,6)}${demo('espresso','Kape Kanto','Single origin',10,7)}</div>
 <p class="eyebrow">Digital stamp card</p><h1 style="margin-top:10px">Every cup <em>counts.</em></h1>
 <p class="lead">Your café stamp cards, on your phone. No paper to lose, no app to install.</p>
 <ol class="steps" style="margin-top:24px">
  <li><div><b>Scan the QR at the counter</b><span>Your café has a QR code by the register.</span></div></li>
  <li><div><b>Make your card in 20 seconds</b><span>Just your name, mobile number and a 4-digit PIN.</span></div></li>
  <li><div><b>Show your card, get stamped</b><span>The barista scans it with every cup. Fill it up for a free drink.</span></div></li></ol>
 <div class="stack" style="margin-top:12px"><a class="btn" href="#signin">Open my cards</a><a class="btn ghost" href="#staff">${I('store')} I own a café</a></div>
 <p class="foot">© 2026 NEXUSMEDIA · <a href="/">nexusmediaph.com</a></p></div>`)}

// ---------- customer sign up / sign in ----------
const phoneF=(id,v='')=>`<label class="f"><span>Mobile number</span><input id="${id}" type="tel" inputmode="tel" autocomplete="tel" placeholder="0917 123 4567" value="${esc(v)}" required></label>`;
const pinF=(id,label,help)=>`<label class="f"><span>${label}</span><input id="${id}" class="pin" type="password" inputmode="numeric" pattern="\\d{4}" maxlength="4" autocomplete="${id==='rp'?'new-password':'current-password'}" required>${help?`<small>${help}</small>`:''}</label>`;
async function joinView(slug){render(`<div class="wrap"><div class="top"><a class="brand" href="./"><img src="logo.svg" alt="">Loyalty</a></div><div class="skel"></div></div>`);
 let s;try{s=await rpc('loy_shop_public',{p_slug:slug})}catch(e){s=undefined}
 if(!s)return render(`<div class="wrap fade"><div class="top"><a class="brand" href="./"><img src="logo.svg" alt="">Loyalty</a></div>
  <h1>Café <em>not found</em></h1><p class="lead">${s===undefined?esc(errMsg({})):'This QR code does not open a café card anymore. Ask the staff for the current one.'}</p><a class="btn" style="margin-top:24px" href="./">Go to Loyalty</a></div>`);
 let mode='new';
 const paint=()=>render(`<div class="wrap fade">
  <div class="top"><a class="brand" href="./" onclick="cleanUrl()"><img src="logo.svg" alt="">Loyalty</a></div>
  <p class="eyebrow">Your stamp card</p><h1 style="margin:10px 0 20px">${esc(s.name)}</h1>
  ${cardHTML(s,0)}
  <p class="lead" style="margin:18px 0 24px">Collect <b>${s.needed} stamps</b> and get a <b>${esc(s.reward.toLowerCase())}</b>. One stamp for every drink.</p>
  <div class="seg" role="group" aria-label="Choose"><button type="button" aria-pressed="${mode==='new'}" onclick="joinMode('new')">New card</button><button type="button" aria-pressed="${mode==='old'}" onclick="joinMode('old')">I have an account</button></div>
  <form class="stack" style="margin-top:20px" novalidate onsubmit="event.preventDefault();joinSubmit(this)">
   ${mode==='new'?`<label class="f"><span>Your name</span><input id="rn" autocomplete="given-name" maxlength="40" placeholder="What should the barista call you?" required></label>${phoneF('rph')}${pinF('rp','Choose a 4-digit PIN','You need it to open your cards on a new phone.')}`
    :`${phoneF('rph')}${pinF('rp','Your 4-digit PIN')}`}
   <p class="alert" id="jerr" role="alert"></p>
   <button class="btn accent">${mode==='new'?'Get my card':'Sign in and add this card'}</button>
   <p class="small muted">${esc(s.name)} sees your name and the last 4 digits of your number, and nothing else.</p></form></div>`);
 window.joinMode=m=>{mode=m;paint();$('#rn,#rph')?.focus()};
 window.joinSubmit=async f=>{const b=f.querySelector('.btn');$('#jerr').textContent='';busy(b,true);
  try{const r=mode==='new'?await rpc('loy_register',{p_phone:$('#rph').value,p_name:$('#rn').value,p_pin:$('#rp').value,p_slug:slug})
    :await rpc('loy_login',{p_phone:$('#rph').value,p_pin:$('#rp').value,p_slug:slug});
   setToken(r.token);cleanUrl();await loadMe();const c=me.cards.find(c=>c.shop.slug===s.slug);vib([30,40,30]);if(mode==='new')burst();
   toast(mode==='new'?`Welcome, ${first(me.name)}! Your card is ready.`:'Card added to your wallet.');go(c?'card/'+c.code:'')}
  catch(e){busy(b,false);$('#jerr').textContent=errMsg(e)}};
 paint()}
async function joinWithToken(slug){try{await rpc('loy_join',{p_token:token,p_slug:slug});cleanUrl();await loadMe();const c=me.cards.find(c=>c.shop.slug===slug.toLowerCase());
  if(c){toast(c.lifetime?`Welcome back to ${c.shop.name}.`:`${c.shop.name} card added.`);location.replace('#card/'+c.code)}else go('')}
 catch(e){if(/signed_out/.test(e.message)){setToken(null);return joinView(slug)}cleanUrl();toast(errMsg(e));walletView()}}
function signinView(slug){render(`<div class="wrap fade">
 <div class="top"><button class="ib" aria-label="Back" onclick="history.length>1?history.back():go('')">${I('back')}</button><span></span></div>
 <p class="eyebrow">Welcome back</p><h1 style="margin:10px 0 8px">Open your <em>cards</em></h1><p class="lead">Use the number and PIN you made your card with.</p>
 <form class="stack" style="margin-top:28px" novalidate onsubmit="event.preventDefault();signinSubmit(this)">${phoneF('sph')}${pinF('sp','4-digit PIN')}
 <p class="alert" id="serr" role="alert"></p><button class="btn accent">Sign in</button></form>
 <p class="small muted" style="margin-top:20px">New here? Scan the QR code at your café's counter to make your first card. Forgot your PIN? Ask us at <a href="/">nexusmediaph.com</a>.</p></div>`);
 window.signinSubmit=async f=>{const b=f.querySelector('.btn');$('#serr').textContent='';busy(b,true);
  try{const r=await rpc('loy_login',{p_phone:$('#sph').value,p_pin:$('#sp').value,p_slug:slug||''});setToken(r.token);cleanUrl();await loadMe();toast(`${hello()}, ${first(me.name)}.`);location.replace('#')}
  catch(e){busy(b,false);$('#serr').textContent=errMsg(e)}}}
function setToken(t){token=t;if(t)localStorage.setItem('loy-token',t);else{localStorage.removeItem('loy-token');me=null}}
async function loadMe(){try{me=await rpc('loy_me',{p_token:token});localStorage.setItem('loy-me',JSON.stringify(me));return me}
 catch(e){if(/signed_out/.test(e.message)){setToken(null);localStorage.removeItem('loy-me');throw e}
  const c=localStorage.getItem('loy-me');if(c&&!me){me=JSON.parse(c);return me}throw e}}

// ---------- wallet ----------
async function walletView(){if(!me){const c=localStorage.getItem('loy-me');if(c)me=JSON.parse(c)}
 if(!me)render(`<div class="wrap"><div class="top"><span class="brand"><img src="logo.svg" alt="">Loyalty</span></div><div class="skel"></div></div>`);else paintWallet();
 try{await loadMe();paintWallet()}catch(e){if(!token)return go('signin');if(!me)render(`<div class="wrap"><p class="alert">${esc(errMsg(e))}</p></div>`)}
 pollT=setInterval(async()=>{if(document.hidden||location.hash.length>1)return;const old=JSON.stringify(me.cards.map(c=>c.stamps));try{await loadMe();if(JSON.stringify(me.cards.map(c=>c.stamps))!==old)paintWallet()}catch(e){}},8000)}
function paintWallet(){const ready=me.cards.filter(c=>c.stamps>=c.shop.needed).length;
 render(`<div class="wrap fade">
 <div class="top"><span class="brand"><img src="logo.svg" alt="">Loyalty</span><button class="ib" aria-label="Account" onclick="accountSheet()">${I('user')}</button></div>
 <p class="eyebrow">${hello()}</p><h1 style="margin:10px 0 6px">Hi, <em>${esc(first(me.name))}</em></h1>
 <p class="lead" style="margin-bottom:24px">${me.cards.length?ready?`You have <b>${ready} free ${ready>1?'drinks':'drink'}</b> waiting. Show the card at the counter.`:'Tap a card to show it at the counter.':'You have no cards yet.'}</p>
 ${installSlot('customer','margin-bottom:24px')}
 ${me.cards.length?`<div class="stack">${me.cards.map(c=>`<button class="card-btn" onclick="go('card/${esc(c.code)}')" aria-label="${esc(c.shop.name)} card, ${Math.min(c.stamps,c.shop.needed)} of ${c.shop.needed} stamps">${cardHTML(c.shop,c.stamps)}</button>`).join('')}</div>
  <p class="small muted" style="text-align:center;margin-top:24px">Visiting another café? Scan its QR code to add its card here.</p>`
 :`<div class="panel flat" style="text-align:center;padding:32px 20px"><div class="dot" style="margin:0 auto 14px;width:56px;height:56px">${I('scan')}</div><h3>Scan your café's QR code</h3><p class="muted small" style="margin-top:6px">It's by the register. Your card appears here right away.</p></div>`}
 <p class="foot">Loyalty by <a href="/">NEXUSMEDIA</a></p></div>`)}
function accountSheet(){sheet(`<div class="sheet-h"><h2 id="sheet-t">${esc(me.name)}</h2><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div>
 <p class="muted">Mobile number ending in <b>${esc(me.phone_end)}</b> · ${me.cards.length} ${me.cards.length===1?'card':'cards'}</p>
 <p class="small muted" style="margin-top:12px">To open your cards on another phone, sign in there with the same number and PIN.</p>
 <button class="btn ghost" style="margin-top:20px" onclick="custOut()">${I('out')} Sign out on this phone</button>`)}
window.custOut=async()=>{try{await rpc('loy_logout',{p_token:token})}catch(e){}setToken(null);localStorage.removeItem('loy-me');closeSheet();go('')};

// ---------- one card, with the QR the barista scans ----------
async function cardView(code){if(!me){const m=localStorage.getItem('loy-me');if(m)me=JSON.parse(m);else{try{await loadMe()}catch(e){return go('')}}}let c=me.cards.find(x=>x.code===code);if(!c)return go('');
 const paint=fresh=>{const s=c.shop,ready=c.stamps>=s.needed,left=Math.max(0,s.needed-c.stamps);
  render(`<div class="wrap fade">
  <div class="top"><button class="ib" aria-label="Back to all cards" onclick="go('')">${I('back')}</button><span class="small muted">Card · ${esc(c.code)}</span><span style="width:44px"></span></div>
  ${cardHTML(s,c.stamps,{fresh})}
  <div style="margin:20px 0 26px"><div class="row" style="justify-content:space-between;margin-bottom:8px"><b>${ready?'Your reward is ready':`${left} more ${left===1?'stamp':'stamps'} to your reward`}</b><span class="small muted">${c.rewards} redeemed</span></div>
   <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${s.needed}" aria-valuenow="${Math.min(c.stamps,s.needed)}"><i style="width:${Math.min(100,c.stamps/s.needed*100)}%"></i></div></div>
  <div class="panel" style="text-align:center"><p class="eyebrow">${ready?'Claim your '+esc(s.reward.toLowerCase()):'Show this to the barista'}</p>
   <div class="qr-box" style="margin-top:16px">${qrSvg(SITE+'?c='+c.code)}</div><div class="code" aria-label="Card code ${esc(c.code.split('').join(' '))}">${esc(c.code.slice(0,4))} ${esc(c.code.slice(4))}</div>
   <p class="small muted" style="margin-top:10px">Stamps appear here the moment they're added.</p></div>
  ${installSlot('customer','margin-top:20px')}
  <h3 style="margin:28px 0 4px">History</h3>
  <ul class="list">${c.history.map(e=>`<li><span class="dot${e.kind==='redeem'?' ok':''}">${I(e.kind==='redeem'?'gift':e.kind==='join'?'spark':'cup')}</span>
   <span class="t"><b>${e.kind==='stamp'?`+${e.qty} ${e.qty===1?'stamp':'stamps'}`:e.kind==='redeem'?esc(s.reward)+' claimed':'Card created'}</b><span>${ago(e.at)}</span></span></li>`).join('')||'<li class="muted">Nothing yet.</li>'}</ul>
  <p class="small muted" style="margin-top:20px">${c.lifetime} stamps collected at ${esc(s.name)} since ${new Date(c.since).toLocaleDateString('en-PH',{month:'long',year:'numeric'})}.</p></div>`)};
 paint();
 pollT=setInterval(async()=>{if(document.hidden)return;const was=c.stamps,wasR=c.rewards;try{await loadMe()}catch(e){return}const n=me.cards.find(x=>x.code===code);if(!n)return;
  if(n.stamps!==was||n.rewards!==wasR){c=n;const s=c.shop;app.dataset.still='1';
   if(n.stamps>was){const a=Math.min(was,s.needed),b=Math.min(n.stamps,s.needed);paint(b>a?[a,b]:null);vib([40,60,40]);toast(`+${n.stamps-was} ${n.stamps-was===1?'stamp':'stamps'} from ${s.name}`);if(n.stamps>=s.needed&&was<s.needed){burst();toast('Your free drink is ready! Show the QR code.')}}
   else{paint();if(n.rewards>wasR){burst();toast(`Enjoy your ${s.reward.toLowerCase()}!`)}}}},3500)}

// ---------- "Install app" card, only for people who haven't installed it ----------
// Android Chrome: one tap opens the phone's own install box. iPhone and in-app browsers (Messenger, Facebook,
// Instagram, TikTok) can't be installed from a button, so the card opens a short step-by-step guide instead.
const UA=navigator.userAgent,isIOS=/iPhone|iPad|iPod/.test(UA)||(/Macintosh/.test(UA)&&navigator.maxTouchPoints>1),isAndroid=/Android/.test(UA),
 inApp=/FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger|Line\/|musical_ly|Bytedance|TikTok|; wv\)/.test(UA);
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let bip=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();bip=e;refreshInstall()});
addEventListener('appinstalled',()=>{bip=null;localStorage.setItem('loy-installed','1');refreshInstall();closeSheet();toast('Installed. Open Loyalty from your home screen.')});
function installHTML(who){if(installed()||localStorage.getItem('loy-installed'))return '';
 const later=+localStorage.getItem('loy-inst-later')||0;if(Date.now()-later<7*864e5)return '';
 if(!bip&&!isIOS&&!isAndroid)return '';
 const staff=who==='staff';
 return `<div class="inst"><div class="inst-h"><img src="icon-192.png" alt=""><div><b>${staff?'Put Loyalty on this phone':'Add your card to your phone'}</b>
  <span>${staff?'Open the stamp screen in one tap.':'Opens in one tap, like an app.'}</span></div></div>
  <div class="inst-a"><button class="btn sm accent" onclick="doInstall('${who}')">${I('plussq')} Install</button><button class="btn sm ghost" onclick="installLater()">Not now</button></div></div>`}
const installSlot=(who,style)=>`<div id="inst" data-who="${who}" style="${style||''}">${installHTML(who)}</div>`;
function refreshInstall(){const e=$('#inst');if(e)e.innerHTML=installHTML(e.dataset.who)}
window.installLater=()=>{localStorage.setItem('loy-inst-later',Date.now());refreshInstall()};
window.doInstall=async who=>{if(bip){const p=bip;bip=null;p.prompt();try{const r=await p.userChoice;if(r.outcome!=='accepted')refreshInstall()}catch(e){}return}installGuide(who)};
function installGuide(who){const step=(t,d)=>`<li><div><b>${t}</b>${d?`<span>${d}</span>`:''}</div></li>`,
 signin=who==='staff'?'':step('Open it and sign in once','Use your mobile number and PIN. Your cards are all there.'),
 key=`<span class="key">`,end=`</span>`;let body;
 if(inApp&&isAndroid)body=`<p class="muted">This page is open inside another app, which can't install it. Open it in Chrome first.</p>
  <a class="btn accent" style="margin-top:18px" href="intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end">Open in Chrome</a>
  <p class="small muted" style="margin-top:12px">Then tap <b>Install</b> on the card there.${who==='staff'?'':' You\'ll sign in once with your number and PIN.'}</p>`;
 else if(inApp)body=`<p class="muted">This page is open inside another app, which can't install it. Open it in Safari first.</p>
  <ol class="steps" style="margin-top:12px">${step(`Tap ${key}${I('dots')}${end} or ${key}${I('share')}${end}`,'At the top or bottom corner of the screen.')}${step('Tap “Open in Safari”','Or “Open in external browser”.')}${step('Tap “Show me how” again there','')}</ol>
  <button class="btn ghost" style="margin-top:8px" onclick="copyHere()">${I('link')} Copy this page's link</button>`;
 else if(isIOS)body=`<ol class="steps">${step(`Tap Share ${key}${I('share')}${end}`,`In Safari's toolbar. On newer iPhones, tap ${key}${I('dots')}${end} first.`)}
  ${step(`Tap “Add to Home Screen” ${key}${I('plussq')}${end}`,'Scroll down the list a little if you don\'t see it.')}${step('Tap “Add”','The Loyalty icon appears on your home screen.')}${signin}</ol>`;
 else body=`<ol class="steps">${step(`Tap the menu ${key}${I('vdots')}${end}`,'At the top right of Chrome.')}${step('Tap “Add to Home screen”','It may say “Install app”.')}${step('Tap “Install” or “Add”','The Loyalty icon appears on your home screen.')}</ol>`;
 sheet(`<div class="sheet-h"><h2 id="sheet-t">Add to home screen</h2><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div>${body}
  <button class="btn ghost" style="margin-top:16px" onclick="closeSheet()">Got it</button>`)}
window.copyHere=async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname);toast('Link copied. Paste it in Safari.')}catch(e){toast(location.origin+location.pathname)}};

// ---------- sheet ----------
function sheet(h){const d=$('#sheet');$('#sheet-b').innerHTML=h;if(!d.open)d.showModal()}
function closeSheet(){const d=$('#sheet');if(d.open)d.close()}
$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
$('#sheet').addEventListener('close',()=>{camStop();$('#sheet-b').innerHTML=''});

// =====================================================================
// Café owner dashboard (#staff)
// =====================================================================
async function getShop(){const{data,error}=await sb.from('loy_shops').select('*').maybeSingle();if(error)throw error;shop=data;return shop}
async function staffRoute(tab){
 if(!session)return staffAuth();
 if(!shop){render(`<div class="wrap"><div class="top"><span class="brand"><img src="logo.svg" alt="">Loyalty for cafés</span></div><div class="skel"></div></div>`);
  try{await getShop()}catch(e){return render(`<div class="wrap"><p class="alert">${esc(errMsg(e))}</p><button class="btn" style="margin-top:16px" onclick="route()">Try again</button></div>`)}}
 if(!shop)return shopForm(true);
 ({stamp:stampTab,members:membersTab,insights:insightsTab,shop:shopTab,design:()=>shopForm(false)}[tab]||stampTab)();
 const c=Q().get('c');if(c){cleanUrl();openCard(c)}}
const nav=cur=>`<nav class="nav" aria-label="Dashboard">${[['stamp','scan','Stamp'],['members','users','Members'],['insights','chart','Insights'],['shop','store','My café']].map(([k,i,l])=>
 `<button type="button" ${k===cur?'aria-current="page"':''} onclick="go('staff${k==='stamp'?'':'/'+k}')">${I(i)}${l}</button>`).join('')}</nav>`;
const staffTop=t=>`<div class="top"><span class="brand"><img src="logo.svg" alt="">${esc(shop.name)}</span><span class="pill">${t}</span></div>`;

function staffAuth(){let mode='in';
 const paint=()=>render(`<div class="wrap fade">
 <div class="top"><a class="brand" href="./"><img src="logo.svg" alt="">Loyalty for cafés</a></div>
 <div class="hero-cards" style="padding-top:0" aria-hidden="true">${cardHTML({name:'Your Café',tagline:'Your tagline',needed:10,reward:'Free drink',theme:'espresso'},6)}</div>
 <p class="eyebrow">For coffee shops</p><h1 style="margin:10px 0 8px">Turn first visits into <em>regulars.</em></h1>
 <p class="lead">Print one QR code. Customers make a card on their phone, you stamp it with yours.</p>
 <div class="seg" style="margin-top:24px" role="group" aria-label="Choose"><button type="button" aria-pressed="${mode==='in'}" onclick="authMode('in')">Sign in</button><button type="button" aria-pressed="${mode==='up'}" onclick="authMode('up')">Create account</button></div>
 <form class="stack" style="margin-top:20px" novalidate onsubmit="event.preventDefault();authSubmit(this)">
  <label class="f"><span>Email</span><input id="ae" type="email" autocomplete="username" required></label>
  <label class="f"><span>Password</span><input id="ap" type="password" minlength="8" autocomplete="${mode==='up'?'new-password':'current-password'}" required>${mode==='up'?'<small>8 or more characters. Have our POS or Inventory System? Sign in with that account instead.</small>':''}</label>
  <p class="alert" id="aerr" role="alert"></p><button class="btn accent">${mode==='up'?'Create my café account':'Sign in'}</button>
  ${mode==='in'?'<button type="button" class="link" onclick="authForgot()">Forgot your password?</button>':''}</form>
 <p class="foot">© 2026 NEXUSMEDIA · <a href="/">nexusmediaph.com</a></p></div>`);
 window.authMode=m=>{mode=m;paint()};
 window.authSubmit=async f=>{const b=f.querySelector('.btn'),e=$('#ae').value.trim(),p=$('#ap').value;$('#aerr').textContent='';
  if(!/^\S+@\S+\.\S+$/.test(e))return $('#aerr').textContent='Enter your email address.';if(p.length<8)return $('#aerr').textContent='Your password needs 8 or more characters.';
  busy(b,true);try{if(mode==='up'){const{data,error}=await sb.auth.signUp({email:e,password:p,options:{emailRedirectTo:SITE+'#staff'}});if(error)throw error;
    if(!data.session){busy(b,false);return render(`<div class="wrap fade"><div class="top"><a class="brand" href="./"><img src="logo.svg" alt="">Loyalty for cafés</a></div><p class="eyebrow">Almost there</p><h1 style="margin:10px 0 8px">Check your <em>email</em></h1><p class="lead">We sent a link to <b>${esc(e)}</b>. Open it on this phone to finish making your café account.</p></div>`)}}
   else{const{error}=await sb.auth.signInWithPassword({email:e,password:p});if(error)throw error}}
  catch(x){busy(b,false);$('#aerr').textContent=errMsg(x)}};
 window.authForgot=async()=>{const e=$('#ae').value.trim();if(!/^\S+@\S+\.\S+$/.test(e))return $('#aerr').textContent='Type your email above first.';
  const{error}=await sb.auth.resetPasswordForEmail(e,{redirectTo:SITE+'#staff'});toast(error?errMsg(error):'Check your email for a reset link.')};
 paint()}
function newPasswordSheet(){sheet(`<div class="sheet-h"><h2 id="sheet-t">Set a new password</h2></div><form class="stack" novalidate onsubmit="event.preventDefault();savePw(this)">
 <label class="f"><span>New password</span><input id="np" type="password" autocomplete="new-password" minlength="8"><small>8 or more characters.</small></label><p class="alert" id="perr"></p><button class="btn accent">Save password</button></form>`);
 window.savePw=async f=>{const p=$('#np').value;if(p.length<8)return $('#perr').textContent='Use 8 or more characters.';const b=f.querySelector('.btn');busy(b,true);
  const{error}=await sb.auth.updateUser({password:p});busy(b,false);if(error)return $('#perr').textContent=errMsg(error);closeSheet();toast('Password saved.')}}

// --- shop setup / settings, with a live card preview ---
function shopForm(first_){const s=shop||{name:'',tagline:'',stamps_needed:10,reward:'Free drink of your choice',theme:'espresso'};let v={...s};
 const prev=()=>cardHTML({name:v.name||'Your café',tagline:v.tagline,needed:v.stamps_needed,reward:v.reward||'Free drink',theme:v.theme},Math.round(v.stamps_needed*.6));
 render(`<div class="wrap fade${first_?'':' has-nav'}">
 ${first_?`<div class="top"><span class="brand"><img src="logo.svg" alt="">Loyalty for cafés</span><button class="ib" aria-label="Sign out" onclick="staffOut()">${I('out')}</button></div><p class="eyebrow">Step 1 of 1</p><h1 style="margin:10px 0 20px">Design your <em>card</em></h1>`
  :`<div class="top"><button class="ib" aria-label="Back" onclick="go('staff/shop')">${I('back')}</button><span class="pill">Card design</span></div><h2 style="margin-bottom:18px">Card design</h2>`}
 <div id="prev">${prev()}</div>
 <form class="stack" style="margin-top:24px" novalidate onsubmit="event.preventDefault();saveShop(this)">
  <label class="f"><span>Café name</span><input id="sn" maxlength="40" value="${esc(v.name)}" placeholder="Kape Kanto" required></label>
  <label class="f"><span>Tagline <span class="muted" style="font-weight:400">(optional)</span></span><input id="stg" maxlength="60" value="${esc(v.tagline||'')}" placeholder="Single-origin coffee, Cubao"></label>
  <div class="f"><span>Card colour</span><div class="swatches" role="group" aria-label="Card colour">${Object.entries(THEMES).map(([k,[l,c]])=>`<button type="button" class="sw" style="background:${c}" aria-label="${l}" aria-pressed="${v.theme===k}" data-t="${k}"></button>`).join('')}</div></div>
  <div class="f"><span>Stamps for a reward</span><div class="row"><div class="stepper"><button type="button" aria-label="Fewer stamps" data-d="-1">−</button><output id="sneed" aria-live="polite">${v.stamps_needed}</output><button type="button" aria-label="More stamps" data-d="1">+</button></div><small class="grow" style="margin:0">Most cafés use 8 or 10.</small></div></div>
  <label class="f"><span>Reward</span><input id="srw" maxlength="40" value="${esc(v.reward)}" placeholder="Free drink of your choice" required></label>
  <p class="alert" id="sherr" role="alert"></p>
  <button class="btn accent">${first_?'Create my card':'Save changes'}</button></form>
 ${first_?'':nav('shop')}</div>`);
 const up=()=>{$('#prev').innerHTML=prev()};
 $('#sn').oninput=e=>{v.name=e.target.value;up()};$('#stg').oninput=e=>{v.tagline=e.target.value;up()};$('#srw').oninput=e=>{v.reward=e.target.value;up()};
 app.querySelectorAll('.sw').forEach(b=>b.onclick=()=>{v.theme=b.dataset.t;app.querySelectorAll('.sw').forEach(x=>x.setAttribute('aria-pressed',x===b));up()});
 app.querySelectorAll('.stepper button').forEach(b=>b.onclick=()=>{v.stamps_needed=Math.max(4,Math.min(20,v.stamps_needed+ +b.dataset.d));$('#sneed').textContent=v.stamps_needed;up()});
 window.saveShop=async f=>{const b=f.querySelector('.btn');$('#sherr').textContent='';
  if(v.name.trim().length<2)return $('#sherr').textContent='Enter your café name.';if(v.reward.trim().length<2)return $('#sherr').textContent='Enter the reward.';
  busy(b,true);try{shop=await rpc('loy_save_shop',{p_name:v.name,p_tagline:v.tagline||'',p_needed:v.stamps_needed,p_reward:v.reward,p_theme:v.theme});
   toast(first_?'Your card is ready. Print the QR code next.':'Saved.');if(first_)burst();go(first_?'staff/shop':'staff/shop')}catch(e){busy(b,false);$('#sherr').textContent=errMsg(e)}}}
window.staffOut=async()=>{await sb.auth.signOut();shop=null;ov=null;go('staff')};

// --- tabs ---
async function loadOv(){try{ov=await rpc('loy_staff_overview')}catch(e){if(!ov)throw e}return ov}
async function stampTab(){const paint=()=>render(`<div class="wrap has-nav fade">${staffTop('Stamp')}
 <p class="eyebrow">${hello()}</p><h1 style="margin:10px 0 22px">Ready to <em>stamp.</em></h1>
 <button class="scan-hero" onclick="scanCard()"><span class="ring">${I('scan')}</span><b>Scan a card</b><span class="small muted">Point the camera at the customer's QR</span></button>
 <div class="or">or type the card code</div>
 <form class="row" onsubmit="event.preventDefault();openCard($('#cc').value)"><label class="f grow"><span class="sr">Card code</span><input id="cc" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" placeholder="ABCD 2345" style="text-transform:uppercase;letter-spacing:.14em;font-family:ui-monospace,Menlo,Consolas,monospace"></label><button class="btn sm" style="min-height:54px">Open</button></form>
 ${ov?`<div class="stats" style="margin-top:24px"><div class="stat"><b>${ov.stamps_today}</b><span>Stamps today</span></div><div class="stat"><b>${ov.ready}</b><span>Rewards waiting</span></div></div>
  <h3 style="margin:26px 0 4px">Latest</h3><ul class="list">${actRows(ov.activity.slice(0,5))||'<li class="muted small">No activity yet. Print your QR code from the “My café” tab.</li>'}</ul>`:''}
 ${nav('stamp')}</div>`);
 paint();try{await loadOv();if(location.hash==='#staff'||location.hash==='')paint()}catch(e){}}
const actRows=a=>a.map(e=>`<li><button class="dot${e.kind==='redeem'?' ok':''}" style="border:0" aria-label="Open ${esc(e.name)}'s card" onclick="openCard('${esc(e.code)}')">${I(e.kind==='redeem'?'gift':e.kind==='join'?'spark':'cup')}</button>
 <span class="t"><b>${esc(e.name)}</b><span>${e.kind==='stamp'?`+${e.qty} ${e.qty===1?'stamp':'stamps'}`:e.kind==='redeem'?'Claimed a reward':'Joined'} · ${ago(e.at)}</span></span></li>`).join('');

async function membersTab(){let term='';const paint=()=>{const L=(ov?.members_list||[]).filter(m=>!term||m.name.toLowerCase().includes(term)||m.code.toLowerCase().includes(term)||m.phone_end.includes(term));
 $('#ml').innerHTML=L.map(m=>{const r=m.stamps>=shop.stamps_needed;return `<li><span class="dot">${esc((m.name[0]||'?').toUpperCase())}</span><span class="t"><b>${esc(m.name)}</b><span>•••• ${esc(m.phone_end)} · ${m.last_visit?'last visit '+ago(m.last_visit):'joined '+ago(m.created_at)}</span></span>
  <button class="pill${r?' ok':''}" style="border:0;min-height:44px" onclick="openCard('${esc(m.code)}')" aria-label="Open ${esc(m.name)}'s card">${r?'Reward ready':`${m.stamps}/${shop.stamps_needed}`}</button></li>`}).join('')||`<li class="muted small">${ov?term?'No one matches.':'No members yet.':'Loading…'}</li>`};
 render(`<div class="wrap has-nav fade">${staffTop('Members')}<h2 style="margin-bottom:16px">Members${ov?` <span class="muted" style="font:500 16px var(--sans)">${ov.members}</span>`:''}</h2>
 <label class="f"><span class="sr">Search members</span><input id="ms" type="search" placeholder="Search name, code or last 4 digits"></label>
 <ul class="list" id="ml" style="margin-top:8px"></ul>${nav('members')}</div>`);
 $('#ms').oninput=e=>{term=e.target.value.trim().toLowerCase();paint()};paint();try{await loadOv();if(location.hash==='#staff/members'){paint();const h=app.querySelector('h2');if(h)h.innerHTML=`Members <span class="muted" style="font:500 16px var(--sans)">${ov.members}</span>`}}catch(e){}}

async function insightsTab(){const paint=()=>render(`<div class="wrap has-nav fade">${staffTop('Insights')}<h2 style="margin-bottom:16px">How it's going</h2>
 ${ov?`<div class="stats"><div class="stat"><b>${ov.members}</b><span>Members</span></div><div class="stat"><b>${ov.new_7d}</b><span>New this week</span></div>
  <div class="stat"><b>${ov.stamps_today}</b><span>Stamps today</span></div><div class="stat"><b>${ov.stamps_30d}</b><span>Stamps, last 30 days</span></div>
  <div class="stat"><b>${ov.rewards_total}</b><span>Rewards given</span></div><div class="stat"><b>${ov.ready}</b><span>Rewards waiting</span></div></div>
  <h3 style="margin:26px 0 4px">Activity</h3><ul class="list">${actRows(ov.activity)||'<li class="muted small">Nothing yet.</li>'}</ul>`:'<div class="skel" style="aspect-ratio:2"></div>'}${nav('insights')}</div>`);
 paint();try{await loadOv();if(location.hash==='#staff/insights')paint()}catch(e){toast(errMsg(e))}}

function shopTab(){const url=SITE+'?shop='+shop.slug;
 render(`<div class="wrap has-nav fade">${staffTop('My café')}<h2 style="margin-bottom:6px">Your counter QR</h2><p class="muted" style="margin-bottom:18px">Print it and put it by the register. Customers scan it to make their card.</p>
 <div class="poster" id="poster">${posterHTML(url)}</div>
 <div class="stack" style="margin-top:16px"><button class="btn accent" onclick="printPoster()">${I('print')} Print the poster</button>
  <div class="row"><button class="btn ghost grow" onclick="copyLink()">${I('link')} Copy link</button>${navigator.share?`<button class="btn ghost grow" onclick="navigator.share({title:'${esc(shop.name).replace(/'/g,'')}',text:'Get your ${esc(shop.name).replace(/'/g,'')} stamp card',url:'${url}'}).catch(()=>{})">${I('share')} Share</button>`:''}</div></div>
 ${installSlot('staff','margin-top:20px')}
 <h3 style="margin:30px 0 12px">Your card</h3>${cardHTML({name:shop.name,tagline:shop.tagline,needed:shop.stamps_needed,reward:shop.reward,theme:shop.theme},Math.round(shop.stamps_needed*.6))}
 <button class="btn ghost" style="margin-top:14px" onclick="go('staff/design')">Change card design</button>
 <div class="panel flat" style="margin-top:28px"><h3>Tips for the counter</h3><ul class="small muted" style="padding-left:18px;margin-top:8px;line-height:1.7">
  <li>Use one phone or tablet for stamping and stay signed in on it.</li><li>Stamp after payment. Wrong stamp? Tap <b>Undo</b> within 15 minutes.</li><li>Changing the number of stamps applies to every card right away.</li></ul></div>
 <button class="btn ghost" style="margin-top:20px" onclick="staffOut()">${I('out')} Sign out</button>
 <p class="foot">Loyalty by <a href="/">NEXUSMEDIA</a></p>${nav('shop')}</div>`)}
const posterHTML=url=>`<p class="eyebrow" style="color:#9A4A12">Loyalty card</p><div class="p-name" style="margin-top:8px">${esc(shop.name)}</div>
 <div class="p-big">Every cup counts.</div><p style="color:#4A3B30">Collect ${shop.stamps_needed} stamps, get a ${esc(shop.reward.toLowerCase())}.</p>
 <div class="qr-box">${qrSvg(url)}</div><p style="font-weight:600">Scan with your phone camera</p><p style="color:#6E5F53;font-size:13px;margin-top:4px">No app needed · ${esc(url.replace(/^https?:\/\//,''))}</p>`;
window.printPoster=()=>{$('#print').innerHTML=`<div class="poster">${posterHTML(SITE+'?shop='+shop.slug)}</div>`;window.print()};
window.copyLink=async()=>{try{await navigator.clipboard.writeText(SITE+'?shop='+shop.slug);toast('Link copied.')}catch(e){toast(SITE+'?shop='+shop.slug)}};

// --- the customer's card, opened by the barista ---
let qty=1,lastK=null;
async function openCard(raw){const code=parseCode(raw);if(!code){toast('That is not a card code. Codes have 8 letters and numbers.');return}
 sheet(`<div class="skel" style="aspect-ratio:1.8"></div>`);qty=1;
 try{paintStaffCard(await rpc('loy_staff_card',{p_code:code}),code)}catch(e){sheet(`<div class="sheet-h"><h2 id="sheet-t">Card not found</h2><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div><p class="muted">${esc(errMsg(e))}</p><button class="btn" style="margin-top:20px" onclick="scanCard()">Scan again</button>`)}}
function paintStaffCard(k,code,fresh){lastK=k;const ready=k.stamps>=k.needed;
 sheet(`<div class="sheet-h"><div><h2 id="sheet-t">${esc(k.name)}</h2><p class="small muted">•••• ${esc(k.phone_end)} · ${k.lifetime} lifetime stamps · ${k.rewards} rewards</p></div><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div>
 ${cardHTML({name:shop.name,tagline:shop.tagline,needed:k.needed,reward:k.reward,theme:shop.theme},k.stamps,{mini:true,fresh})}
 ${ready?`<button class="btn ok" style="margin-top:18px" onclick="redeem('${code}',this)">${I('gift')} Give the free reward</button>`:''}
 <div class="row" style="margin-top:18px;justify-content:space-between"><span style="font-weight:600">Stamps to add</span><div class="stepper"><button type="button" aria-label="Fewer" onclick="setQty(-1)">−</button><output id="q" aria-live="polite">${qty}</output><button type="button" aria-label="More" onclick="setQty(1)">+</button></div></div>
 <button class="btn accent" style="margin-top:14px" id="addb" onclick="addStamps('${code}',this)">${I('plus')} Add ${qty} ${qty===1?'stamp':'stamps'}</button>
 ${k.last_stamp_undoable?`<button class="btn ghost" style="margin-top:10px" onclick="undo('${code}',this)">${I('undo')} Undo last</button>`:''}`)}
window.setQty=d=>{qty=Math.max(1,Math.min(10,qty+d));$('#q').textContent=qty;$('#addb').innerHTML=`${I('plus')} Add ${qty} ${qty===1?'stamp':'stamps'}`};
window.addStamps=async(code,b)=>{busy(b,true);try{const before=lastK||{stamps:0},k=await rpc('loy_staff_stamp',{p_code:code,p_qty:qty});
  const a=Math.min(before.stamps,k.needed),z=Math.min(k.stamps,k.needed),n=qty;qty=1;paintStaffCard(k,code,z>a?[a,z]:null);vib(40);ov=null;
  if(k.stamps>=k.needed&&before.stamps<k.needed)burst();toast(`Added ${n} ${n===1?'stamp':'stamps'} for ${first(k.name)}`,'Undo',()=>undo(code))}
 catch(e){busy(b,false);toast(errMsg(e))}};
window.redeem=async(code,b)=>{busy(b,true);try{const k=await rpc('loy_staff_redeem',{p_code:code});paintStaffCard(k,code);burst();vib([40,60,40]);ov=null;toast(`Reward given to ${first(k.name)}`,'Undo',()=>undo(code))}catch(e){busy(b,false);toast(errMsg(e))}};
window.undo=async(code,b)=>{busy(b,true);try{const k=await rpc('loy_staff_undo',{p_code:code});ov=null;if($('#sheet').open)paintStaffCard(k,code);toast('Undone.')}catch(e){busy(b,false);toast(errMsg(e))}};
function parseCode(raw){let t=String(raw||'').trim();try{const u=new URL(t);if(u.searchParams.get('shop')&&!u.searchParams.get('c'))return 'SHOPQR';t=u.searchParams.get('c')||''}catch(e){}
 t=t.toUpperCase().replace(/[\s-]/g,'');return /^[A-Z0-9]{8}$/.test(t)?t:''}

// --- camera: Android Chrome reads QR itself; iPhone and others use /inventory/zxing (zxing-wasm, MIT). Pictures stay on the device. ---
let camS=null,qrEng=null;
const loadJs=s=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=s;e.onload=ok;e.onerror=()=>{e.remove();no(new Error('load'))};document.head.append(e)});
async function qrReader(){if(window.BarcodeDetector){try{if((await BarcodeDetector.getSupportedFormats()).includes('qr_code')){const d=new BarcodeDetector({formats:['qr_code']});return async c=>{const r=await d.detect(c);return r.length?r[0].rawValue:''}}}catch(e){}}
 if(!window.ZXingWASM)await loadJs('/inventory/zxing/reader.js');
 await ZXingWASM.prepareZXingModule({overrides:{locateFile:p=>p.endsWith('.wasm')?'/inventory/zxing/'+p:p},fireImmediately:true});
 return async c=>{const r=await ZXingWASM.readBarcodes(c.getContext('2d').getImageData(0,0,c.width,c.height),{formats:['QRCode'],tryHarder:true,maxNumberOfSymbols:1});const g=r.find(x=>x.isValid!==false&&x.text);return g?g.text:''}}
async function scanCard(){const my=camS={};
 sheet(`<div class="sheet-h"><h2 id="sheet-t">Scan the customer's card</h2><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div><div class="cam"><video id="camv" muted playsinline></video><i></i></div><p id="camt" class="small muted" role="status" style="text-align:center;margin-top:14px">Starting the camera…</p>`);
 const on=()=>camS===my,say=t=>{const e=$('#camt');if(e)e.innerHTML=t};
 try{if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(new Error(),{name:'NoApi'});
  const [st,read]=await Promise.all([navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}}).then(s=>{if(!on())s.getTracks().forEach(t=>t.stop());else my.st=s;return s}),(qrEng=qrEng||qrReader())]);
  if(!on())return;const v=$('#camv');v.srcObject=st;await v.play();say('Hold the QR code inside the frame.');const c=document.createElement('canvas');
  while(on()){let t='';if(v.videoWidth){const w=Math.min(960,v.videoWidth);c.width=w;c.height=Math.round(w*v.videoHeight/v.videoWidth);c.getContext('2d',{willReadFrequently:true}).drawImage(v,0,0,c.width,c.height);try{t=String(await read(c)||'').trim()}catch(e){}}
   if(!on())return;if(t){const code=parseCode(t);if(code==='SHOPQR')say('<b>That is your café\'s sign-up QR.</b> Scan the QR on the customer\'s phone.');else if(code){vib(50);camStop();return openCard(code)}else say('That QR is not a loyalty card.')}
   await new Promise(r=>setTimeout(r,140))}}
 catch(e){if(!on())return;if(e.message==='load')qrEng=null;const N=e.name;
  say(N==='NotAllowedError'?'<b>The camera is blocked.</b> Allow the camera for this site in your browser settings, then try again.':N==='NotFoundError'||N==='OverconstrainedError'?'<b>No camera found.</b> Type the card code instead.':N==='NotReadableError'?'<b>Another app is using the camera.</b> Close it and try again.':N==='NoApi'?'<b>This browser cannot use the camera.</b> Open the page in Chrome or Safari.':'<b>The scanner could not start.</b> Check your connection and try again.')}}
function camStop(){const s=camS;camS=null;if(s&&s.st)s.st.getTracks().forEach(t=>t.stop())}


// ---------- start ----------
(async()=>{
 if(!window.supabase)return render(`<div class="wrap"><h1>Can't <em>connect</em></h1><p class="lead">Connect to the internet and reload the page.</p><button class="btn" style="margin-top:20px" onclick="location.reload()">Reload</button></div>`);
 sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{storageKey:'loy-auth',detectSessionInUrl:true}});
 // A barista scanning a card with the phone's own camera lands on ?c=CODE: send it to the dashboard.
 const{data}=await sb.auth.getSession();session=data.session;
 if(Q().get('c')&&!location.hash.startsWith('#staff'))history.replaceState(null,'',location.pathname+location.search+'#staff');
 sb.auth.onAuthStateChange((ev,s)=>{const had=!!session;session=s;if(ev==='PASSWORD_RECOVERY'){location.hash='staff';setTimeout(newPasswordSheet,300)}
  else if(ev==='SIGNED_OUT'){shop=null;ov=null}else if(ev==='SIGNED_IN'&&!had&&location.hash.startsWith('#staff'))setTimeout(route,0)});
 route();
 if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
