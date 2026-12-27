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
 home:'<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
 wifi:'<path d="M3 9.500a13 13 0 0 1 18 0M6 13a8.500 8.500 0 0 1 12 0M9 16.300a4.300 4.300 0 0 1 6 0"/><circle cx="12" cy="19.300" r=".7"/>',
 game:'<path d="M7.500 7h9a5 5 0 0 1 5 5.500l-.4 3.500a2.500 2.500 0 0 1-4.500 1.200L15 15H9l-1.600 2.200A2.500 2.500 0 0 1 2.900 16l-.4-3.500a5 5 0 0 1 5-5.500zM8 9.500v3M6.500 11h3M15.500 10v.01M17.500 12v.01"/>',
 chat:'<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
 star:'<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>',
 heart:'<path d="M12 20s-8-4.700-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15.300 12 20 12 20z"/>',
 pin:'<path d="M12 21s7-6.300 7-11.500a7 7 0 0 0-14 0C5 14.700 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
 clock:'<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
 phone:'<path d="M5 4h4l1.500 5-2.300 1.500a12 12 0 0 0 5.300 5.300L15 13.500l5 1.500v4a1.500 1.500 0 0 1-1.600 1.500A15.500 15.500 0 0 1 3.500 5.600 1.500 1.500 0 0 1 5 4z"/>',
 phone2:'<rect x="6.500" y="3" width="11" height="18" rx="2.500"/><path d="M11 18h2"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.500 7l8.500 6 8.500-6"/>',
 brush:'<path d="M20 4L10.500 13.500M9 13a3.500 3.500 0 0 0-3.500 3.500c0 1.500-1 2.500-2.500 3 1.500 1 6 1.500 8-1a3.500 3.500 0 0 0-2-5.500z"/>',
 eye:'<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
 spark:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>'
};
const I=(n,cls='i')=>`<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${P[n]}</svg>`;

const ERR={not_paid:'Your café account is not active yet. Finish the payment first.',bad_phone:'Enter a valid mobile number, like 0917 123 4567.',bad_name:'Enter your name.',bad_pin:'Your PIN is 4 digits.',
 phone_taken:'This number already has an account. Sign in with your PIN instead.',no_account:'No account uses this number yet. Create your card first.',
 wrong_pin:'Wrong PIN. After 5 tries the number locks for 15 minutes.',locked:'Too many wrong PINs. Try again in 15 minutes.',
 signed_out:'You were signed out. Sign in again.',no_shop:'This café was not found. Scan the QR code at the counter again.',
 no_card:'That card is not from your café, or the code is wrong.',too_many:'That is more stamps than this card can hold.',
 not_enough:'Not enough stamps for a reward yet.',cant_undo:'That can no longer be undone (15 minutes have passed).',bad_qty:'Choose 1 to 10 stamps.',
 bad_code:'That code is wrong or has expired. Check your mobile number, or ask the café for a new code.',wait:'A code was just made. Wait a minute before making another.',
 wrong_mode:'The loyalty setting was changed on another device. Reload this page.',bad_amount:'Enter the bill in pesos, like 250.',small_amount:'That bill is too small for a point.',
 bad_logo:'That logo could not be saved. Try another picture.',bad_link:'One of the links does not look right. Links start with https://',too_long:'That is too long. Shorten it and try again.',
 bad_rating:'Tap a star first.',busy:'Too many messages right now. Try again later.'};
const errMsg=e=>{const m=String(e&&e.message||'').match(/LOY:(\w+)/);if(m)return ERR[m[1]]||'Something went wrong.';
 if(!navigator.onLine)return 'You are offline. Connect to the internet and try again.';
 if(/Invalid login/i.test(e&&e.message))return 'Wrong email or password.';
 if(/check constraint|violates/i.test(e&&e.message))return 'Please check the details and try again.';
 if(/Could not find the function/i.test(e&&e.message))return 'This part is being updated. Try again in a few minutes.';
 return (e&&e.message)||'Something went wrong. Try again.'};

let sb=null,token=localStorage.getItem('loy-token'),me=null,pollT=0,shop=null,session=null,ov=null;
const app=$('#app');
async function rpc(fn,args){if(guest)return guestRpc(fn,args);const{data,error}=await sb.rpc(fn,args||{});if(error)throw error;if(data&&data.error)throw new Error('LOY:'+data.error);return data}
const render=h=>{app.innerHTML=(guest?guestBar():'')+h;const nv=app.querySelector('.nav');if(nv)app.append(nv);if(app.dataset.still){delete app.dataset.still;app.firstElementChild?.classList.remove('fade');window.scrollTo({top:0,behavior:'smooth'})}else window.scrollTo(0,0)};
const go=h=>{if(decodeURIComponent(location.hash.slice(1))===h)route();else location.hash=h};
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
 if(s.mode!=='points')for(let i=0;i<n;i++){const on=i<f,gift=i===n-1,fresh=o.fresh&&i>=o.fresh[0]&&i<o.fresh[1];
  dots+=`<span class="st${on?' on':''}${gift?' gift':''}${fresh?' new':''}" style="--rot:${((i*37)%17)-8}deg${fresh?`;animation-delay:${(i-o.fresh[0])*.12}s`:''}">${I(gift?'gift':'cup','')}</span>`}
 const pts=s.mode==='points',ac=accentHex(s)?`--c-stamp:${readable(accentHex(s))};--c-stamp-ink:#fff;--c-bg:color-mix(in srgb,var(--c-stamp) 26%,#FFFCF7);--c-bg2:color-mix(in srgb,var(--c-stamp) 7%,#FFFCF7);--c-ink:color-mix(in srgb,var(--c-stamp) 45%,#1d140e);--c-soft:color-mix(in srgb,var(--c-ink) 78%,transparent)`:'';
 return `<div class="card${o.mini?' mini':''}${ready?' ready':''}" data-theme="${esc(s.theme||'espresso')}" style="${ac}">
  <div class="card-h">${logoOf(s)?`<span class="card-logo">${logoImg(s)}</span>`:''}<div class="grow"><div class="card-name">${esc(s.name)}</div>${s.tagline?`<div class="card-tag">${esc(s.tagline)}</div>`:''}</div>
  <span class="card-count" aria-label="${f} of ${n} ${pts?'points':'stamps'}">${f}/${n}${extra?` +${extra}`:''}</span></div>
  ${pts?`<div class="pts"><b>${stamps.toLocaleString('en-PH')}</b> points<div class="progress"><i style="width:${f/n*100}%"></i></div></div>`:`<div class="stamps n${n}" aria-hidden="true">${dots}</div>`}
  <div class="card-f"><span>Reward<br><b>${esc(s.reward)}</b></span><span style="text-align:right">${ready?`<b>Reward ready</b><br>Show the barista`:`<b>${n-f} more</b><br>to go`}</span></div></div>`}

const unit=(s,n)=>s&&s.mode==='points'?(n===1?'point':'points'):(n===1?'stamp':'stamps');
const isRedeem=e=>e.kind==='redeem'||e.kind==='redeem_points';
const evText=e=>e.kind==='points'?`+${e.qty} ${e.qty===1?'point':'points'}`:`+${e.qty} ${e.qty===1?'stamp':'stamps'}`;

// ---------- routing ----------
const Q=()=>new URLSearchParams(location.search);
async function route(){clearInterval(pollT);const h=decodeURIComponent(location.hash.slice(1));
 if($('#sheet').open)$('#sheet').close();
 if(h.startsWith('staff'))return staffRoute(h.split('/')[1]||'stamp');
 const slug=Q().get('shop')||pageSlug;
 if(h==='signin')return signinView(slug);
 if(h==='reset')return resetView(slug);
 if(token&&h.startsWith('card/'))return cardView(h.slice(5));
 if(slug)return pageRoute(slug,h);
 if(token)return walletView();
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
 <div class="stack" style="margin-top:12px"><a class="btn" href="#signin">Open my cards</a><a class="btn ghost" href="#staff">${I('store')} I own a café</a><button class="btn soft" onclick="guestChooser()">Try it as a guest</button></div>
 <p class="foot">© 2026 NEXUSMEDIA · <a href="/">nexusmediaph.com</a></p></div>`)}

// ---------- customer sign up / sign in ----------
const phoneF=(id,v='')=>`<label class="f"><span>Mobile number</span><input id="${id}" type="tel" inputmode="tel" autocomplete="tel" placeholder="0917 123 4567" value="${esc(v)}" required></label>`;
const pinF=(id,label,help)=>`<label class="f"><span>${label}</span><input id="${id}" class="pin" type="password" inputmode="numeric" pattern="\\d{4}" maxlength="4" autocomplete="${id==='rp'?'new-password':'current-password'}" required>${help?`<small>${help}</small>`:''}</label>`;
async function joinView(slug){render(`<div class="wrap"><div class="top"><a class="brand" href="./"><img src="logo.svg" alt="">Loyalty</a></div><div class="skel"></div></div>`);
 let s;try{s=await rpc('loy_shop_public',{p_slug:slug})}catch(e){s=undefined}
 if(!s)return render(`<div class="wrap fade"><div class="top"><a class="brand" href="./"><img src="logo.svg" alt="">Loyalty</a></div>
  <h1>Café <em>not found</em></h1><p class="lead">${s===undefined?esc(errMsg({})):'This QR code does not open a café card anymore. Ask the staff for the current one.'}</p><a class="btn" style="margin-top:24px" href="./">Go to Loyalty</a></div>`);
 let mode='new';
 const paged=!!(s.page&&s.page.on);
 const paint=()=>render(`<div class="wrap fade${paged?' has-nav':''}" ${paged?`style="${brandCss(s)}"`:''}>
  ${paged?subTop('Rewards'):`<div class="top"><a class="brand" href="./" onclick="cleanUrl()"><img src="logo.svg" alt="">Loyalty</a></div>`}
  <p class="eyebrow">Your ${s.mode==='points'?'points':'stamp'} card</p><h1 style="margin:10px 0 20px">${esc(s.name)}</h1>
  ${cardHTML(s,0)}
  <p class="lead" style="margin:18px 0 24px">Collect <b>${s.needed} ${unit(s,2)}</b> and get a <b>${esc(s.reward.toLowerCase())}</b>. ${s.mode==='points'?`Every ₱100 you spend gives you ${s.per100} ${unit(s,s.per100)}.`:'One stamp for every drink.'}</p>
  <div class="seg" role="group" aria-label="Choose"><button type="button" aria-pressed="${mode==='new'}" onclick="joinMode('new')">New card</button><button type="button" aria-pressed="${mode==='old'}" onclick="joinMode('old')">I have an account</button></div>
  <form class="stack" style="margin-top:20px" novalidate onsubmit="event.preventDefault();joinSubmit(this)">
   ${mode==='new'?`<label class="f"><span>Your name</span><input id="rn" autocomplete="given-name" maxlength="40" placeholder="What should the barista call you?" required></label>${phoneF('rph')}${pinF('rp','Choose a 4-digit PIN','You need it to open your cards on a new phone.')}`
    :`${phoneF('rph')}${pinF('rp','Your 4-digit PIN')}<button type="button" class="link" onclick="go('reset')">Forgot your PIN?</button>`}
   <p class="alert" id="jerr" role="alert"></p>
   <button class="btn accent">${mode==='new'?'Get my card':'Sign in and add this card'}</button>
   <p class="small muted">${esc(s.name)} sees your name, mobile number and visits, so they can contact you about your card. Other cafés can't see them unless you get their card too.</p></form>${paged?pageNav('join'):''}</div>`);
 window.joinMode=m=>{mode=m;paint();$('#rn,#rph')?.focus()};
 window.joinSubmit=async f=>{const b=f.querySelector('.btn');$('#jerr').textContent='';busy(b,true);
  try{const r=mode==='new'?await rpc('loy_register',{p_phone:$('#rph').value,p_name:$('#rn').value,p_pin:$('#rp').value,p_slug:slug})
    :await rpc('loy_login',{p_phone:$('#rph').value,p_pin:$('#rp').value,p_slug:slug});
   setToken(r.token);if(!paged)cleanUrl();await loadMe();const c=me.cards.find(c=>c.shop.slug===s.slug);vib([30,40,30]);if(mode==='new')burst();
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
 <p class="alert" id="serr" role="alert"></p><button class="btn accent">Sign in</button><button type="button" class="link" onclick="go('reset')">Forgot your PIN?</button></form>
 <p class="small muted" style="margin-top:20px">New here? Scan the QR code at your café's counter to make your first card.</p></div>`);
 window.signinSubmit=async f=>{const b=f.querySelector('.btn');$('#serr').textContent='';busy(b,true);
  try{const r=await rpc('loy_login',{p_phone:$('#sph').value,p_pin:$('#sp').value,p_slug:slug||''});setToken(r.token);cleanUrl();await loadMe();toast(`${hello()}, ${first(me.name)}.`);location.replace('#')}
  catch(e){busy(b,false);$('#serr').textContent=errMsg(e)}}}
// New PIN with the code the café texted.
function resetView(slug){render(`<div class="wrap fade">
 <div class="top"><button class="ib" aria-label="Back" onclick="history.length>1?history.back():go('signin')">${I('back')}</button><span></span></div>
 <p class="eyebrow">Forgot your PIN</p><h1 style="margin:10px 0 8px">Choose a <em>new PIN</em></h1><p class="lead">Ask the staff at your café for a code. They text it to your number, and it works for 10 minutes.</p>
 <form class="stack" style="margin-top:28px" novalidate onsubmit="event.preventDefault();resetSubmit(this)">${phoneF('fph')}
 <label class="f"><span>6-digit code</span><input id="fcd" class="pin" inputmode="numeric" maxlength="7" autocomplete="one-time-code" required></label>${pinF('rp','New 4-digit PIN')}
 <p class="alert" id="ferr" role="alert"></p><button class="btn accent">Save new PIN</button></form>
 <p class="small muted" style="margin-top:20px">Your stamps and rewards stay the same. Other phones using your account are signed out.</p></div>`);
 window.resetSubmit=async f=>{const b=f.querySelector('.btn'),say=t=>{$('#ferr').textContent=t},c=$('#fcd').value.replace(/\D/g,'');say('');if(c.length!==6)return say('The code has 6 digits.');
  busy(b,true);try{const r=await rpc('loy_reset_pin',{p_phone:$('#fph').value,p_reset:c,p_pin:$('#rp').value,p_slug:slug||''});me=null;setToken(r.token);await loadMe();toast(`New PIN saved. Welcome back, ${first(me.name)}.`);location.replace('#')}
  catch(e){busy(b,false);say(errMsg(e))}}}
function setToken(t){if(guest)return;token=t;if(t)localStorage.setItem('loy-token',t);else{localStorage.removeItem('loy-token');me=null}}
async function loadMe(){try{me=await rpc('loy_me',{p_token:token});if(!guest)localStorage.setItem('loy-me',JSON.stringify(me));return me}
 catch(e){if(/signed_out/.test(e.message)){setToken(null);localStorage.removeItem('loy-me');throw e}
  const c=localStorage.getItem('loy-me');if(c&&!me){me=JSON.parse(c);return me}throw e}}

// ---------- wallet ----------
async function walletView(){if(!me&&!guest){const c=localStorage.getItem('loy-me');if(c)me=JSON.parse(c)}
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
window.custOut=async()=>{if(guest)return exitGuest();try{await rpc('loy_logout',{p_token:token})}catch(e){}setToken(null);localStorage.removeItem('loy-me');closeSheet();go('')};

// ---------- one card, with the QR the barista scans ----------
async function cardView(code){if(!me){const m=guest?null:localStorage.getItem('loy-me');if(m)me=JSON.parse(m);else{try{await loadMe()}catch(e){return go('')}}}let c=me.cards.find(x=>x.code===code);if(!c)return go('');
 const paint=fresh=>{const s=c.shop,ready=c.stamps>=s.needed,left=Math.max(0,s.needed-c.stamps);
  render(`<div class="wrap fade">
  <div class="top"><button class="ib" aria-label="Back" onclick="go('')">${I('back')}</button><span class="small muted">Card · ${esc(c.code)}</span><span style="width:44px"></span></div>
  ${cardHTML(s,c.stamps,{fresh})}
  <div style="margin:20px 0 26px"><div class="row" style="justify-content:space-between;margin-bottom:8px"><b>${ready?'Your reward is ready':`${left} more ${unit(s,left)} to your reward`}</b><span class="small muted">${c.rewards} redeemed</span></div>
   <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${s.needed}" aria-valuenow="${Math.min(c.stamps,s.needed)}"><i style="width:${Math.min(100,c.stamps/s.needed*100)}%"></i></div></div>
  <div class="panel" style="text-align:center"><p class="eyebrow">${ready?'Claim your '+esc(s.reward.toLowerCase()):'Show this to the barista'}</p>
   <div class="qr-box" style="margin-top:16px">${qrSvg(SITE+'?c='+c.code)}</div><div class="code" aria-label="Card code ${esc(c.code.split('').join(' '))}">${esc(c.code.slice(0,4))} ${esc(c.code.slice(4))}</div>
   <p class="small muted" style="margin-top:10px">${s.mode==='points'?'Points':'Stamps'} appear here the moment they're added.</p></div>
  ${s.page?.on?`<button class="btn ghost" style="margin-top:16px" onclick="openPage('${esc(s.slug)}')">${I('store')} Wi-Fi, games and more</button>`:''}
  ${guest?`<button class="btn soft" style="margin-top:16px" onclick="guestStamp('${esc(c.code)}')">${I('cup')} ${ready?'Pretend the barista gives your reward':'Pretend the barista stamps it'}</button>`:''}
  ${installSlot('customer','margin-top:20px')}
  <h3 style="margin:28px 0 4px">History</h3>
  <ul class="list">${c.history.map(e=>`<li><span class="dot${isRedeem(e)?' ok':''}">${I(isRedeem(e)?'gift':e.kind==='join'?'spark':'cup')}</span>
   <span class="t"><b>${e.kind==='stamp'||e.kind==='points'?evText(e):isRedeem(e)?esc(s.reward)+' claimed':'Card created'}</b><span>${ago(e.at)}</span></span></li>`).join('')||'<li class="muted">Nothing yet.</li>'}</ul>
  <p class="small muted" style="margin-top:20px">${s.mode==='points'?'Member of':c.lifetime+' stamps collected at'} ${esc(s.name)} since ${new Date(c.since).toLocaleDateString('en-PH',{month:'long',year:'numeric'})}.</p></div>`)};
 paint();
 const tick=window.cardTick=async()=>{if(document.hidden)return;const was=c.stamps,wasR=c.rewards;try{await loadMe()}catch(e){return}const n=me.cards.find(x=>x.code===code);if(!n)return;
  if(n.stamps!==was||n.rewards!==wasR){c=n;const s=c.shop;app.dataset.still='1';
   if(n.stamps>was){const a=Math.min(was,s.needed),b=Math.min(n.stamps,s.needed);paint(b>a?[a,b]:null);vib([40,60,40]);toast(`+${n.stamps-was} ${unit(s,n.stamps-was)} from ${s.name}`);if(n.stamps>=s.needed&&was<s.needed){burst();toast('Your reward is ready! Show the QR code.')}}
   else{paint();if(n.rewards>wasR){burst();toast(`Enjoy your ${s.reward.toLowerCase()}!`)}}}};
 pollT=setInterval(tick,3500)}

// ---------- "Install app" card, only for people who haven't installed it ----------
// Android Chrome: one tap opens the phone's own install box. iPhone and in-app browsers (Messenger, Facebook,
// Instagram, TikTok) can't be installed from a button, so the card opens a short step-by-step guide instead.
const UA=navigator.userAgent,isIOS=/iPhone|iPad|iPod/.test(UA)||(/Macintosh/.test(UA)&&navigator.maxTouchPoints>1),isAndroid=/Android/.test(UA),
 inApp=/FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger|Line\/|musical_ly|Bytedance|TikTok|; wv\)/.test(UA);
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let bip=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();bip=e;refreshInstall()});
addEventListener('appinstalled',()=>{bip=null;localStorage.setItem('loy-installed','1');refreshInstall();closeSheet();toast('Installed. Open Loyalty from your home screen.')});
function installHTML(who){if(guest||installed()||localStorage.getItem('loy-installed'))return '';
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

// ---------- guest mode: the whole app with sample data in memory. Nothing is sent or saved. ----------
let guest=null,G=null;
function guestData(){const now=Date.now(),t=(h)=>new Date(now-h*3600e3).toISOString();
 const shop={slug:'sample-cafe',name:'Kape Kanto',tagline:'Sample café · Guest mode',stamps_needed:10,reward:'Free drink of your choice',theme:'espresso',mode:'stamps',points_needed:100,points_per_100:10,page:samplePage()};
 const m=[['Ana Reyes','4567','ANAR2345',7,27,2,.1,900],['Paolo Cruz','1188','PAOL7KQ3',10,40,3,3,1500],['Mika Santos','3021','MIKA9WX4',2,2,0,20,30],
  ['Joy Lim','7710','JOYL4HN8',5,15,1,26,600],['Carlo Dizon','6402','CARL3MP6',9,19,1,50,700],['Bea Ramos','5536','BEAR8TZ2',1,1,0,70,72],
  ['Nico Tan','2290','NICO5RV7',4,24,2,120,1100],['Liza Uy','9143','LIZA6DF9',3,13,1,200,800]]
  .map(([name,phone_end,code,stamps,lifetime,rewards,lv,cr])=>({name,phone:'63917555'+phone_end,phone_end,code,stamps,points:stamps*11,lifetime,rewards,last_visit:t(lv),created_at:t(cr)}));
 const events=m.slice().sort((a,b)=>new Date(b.last_visit)-new Date(a.last_visit)).map(x=>({kind:'stamp',qty:1,at:x.last_visit,name:x.name,code:x.code}));
 const card=(code,sh,stamps,lifetime,rewards,hist)=>({code,stamps,lifetime,rewards,since:t(2000),last_visit:t(2),shop:sh,history:hist});
 const me={name:'Guest',phone_end:'0000',cards:[
  card('GUES7K2A',{slug:'sample-cafe',name:'Kape Kanto',tagline:'Single origin · Cubao',needed:10,reward:'Free drink of your choice',theme:'espresso',page:{on:true}},6,16,1,[{kind:'stamp',qty:1,at:t(2)},{kind:'stamp',qty:1,at:t(50)},{kind:'redeem',qty:10,at:t(300)},{kind:'join',qty:0,at:t(2000)}]),
  card('GUES3M8B',{slug:'leaf',name:'Leaf & Bean',tagline:'Slow bar · Makati',needed:8,reward:'Free matcha latte',theme:'matcha'},3,3,0,[{kind:'stamp',qty:2,at:t(30)},{kind:'join',qty:0,at:t(31)}]),
  card('GUES9P4C',{slug:'rose',name:'Rosé Roasters',tagline:'Since 2019',needed:8,reward:'Free pastry',theme:'berry'},8,8,0,[{kind:'stamp',qty:1,at:t(5)},{kind:'join',qty:0,at:t(400)}])]};
 return {shop,members:m,events,me,last:null,fb:sampleFeedback(t)}}
function guestRpc(fn,a){const S=G.shop,pm=S.mode==='points',B=pm?'points':'stamps',need_=pm?S.points_needed:S.stamps_needed,now=new Date().toISOString(),code=String(a?.p_code||'').toUpperCase().replace(/[\s-]/g,''),m=G.members.find(x=>x.code===code);
 const card=x=>({code:x.code,mode:S.mode,stamps:x[B],lifetime:x.lifetime,rewards:x.rewards,name:x.name,phone:x.phone,phone_end:x.phone_end,needed:need_,reward:S.reward,last_stamp_undoable:G.last?.code===x.code});
 const ev=(x,kind,qty)=>G.events.unshift({kind,qty,at:now,name:x.name,code:x.code});
 const need=()=>{if(!m)throw new Error('LOY:no_card')};
 switch(fn){
  case 'loy_is_paid':return true;
  case 'loy_save_shop':Object.assign(S,{name:a.p_name.trim(),tagline:a.p_tagline.trim()||null,stamps_needed:a.p_needed,reward:a.p_reward.trim(),theme:a.p_theme});return {...S};
  case 'loy_save_mode':Object.assign(S,{mode:a.p_mode,points_needed:a.p_points_needed,points_per_100:a.p_points_per_100});return {...S};
  case 'loy_save_logo':S.logo=a.p_logo||null;return {...S};
  case 'loy_save_page':S.page=a.p_page;return {...S};
  case 'loy_shop_public':return {slug:S.slug,name:S.name,tagline:S.tagline,mode:S.mode,needed:need_,per100:S.points_per_100,reward:S.reward,theme:S.theme,logo:S.logo,page:S.page};
  case 'loy_send_feedback':G.fb.unshift({id:Date.now(),rating:a.p_rating,message:a.p_message.trim(),contact:a.p_contact,seen:false,at:now});return null;
  case 'loy_staff_feedback':{const list=G.fb.map(x=>({...x}));G.fb.forEach(x=>x.seen=true);return {count:list.length,avg:list.length?(list.reduce((n,x)=>n+x.rating,0)/list.length).toFixed(1):null,list}}
  case 'loy_delete_feedback':G.fb=G.fb.filter(x=>x.id!==a.p_id);return null;
  case 'loy_staff_points':{need();const p=Math.floor(a.p_amount*S.points_per_100/100);if(!(a.p_amount>0))throw new Error('LOY:bad_amount');if(p<1)throw new Error('LOY:small_amount');m.points+=p;m.last_visit=now;G.last={code:m.code,kind:'points',qty:p};ev(m,'points',p);return card(m)}
  case 'loy_staff_reset_pin':need();return {reset:'482913',name:m.name,phone:m.phone};
  case 'loy_staff_card':need();return card(m);
  case 'loy_staff_stamp':need();m.stamps+=a.p_qty;m.lifetime+=a.p_qty;m.last_visit=now;G.last={code:m.code,kind:'stamp',qty:a.p_qty};ev(m,'stamp',a.p_qty);return card(m);
  case 'loy_staff_redeem':need();if(m[B]<need_)throw new Error('LOY:not_enough');m[B]-=need_;m.rewards++;m.last_visit=now;G.last={code:m.code,kind:'redeem',qty:need_};ev(m,'redeem',need_);return card(m);
  case 'loy_staff_undo':{need();const L=G.last;if(!L||L.code!==m.code)throw new Error('LOY:cant_undo');
   if(L.kind==='stamp'){m.stamps-=L.qty;m.lifetime-=L.qty}else if(L.kind==='points')m.points-=L.qty;else{m[B]+=L.qty;m.rewards--}G.last=null;G.events.shift();return card(m)}
  case 'loy_staff_overview':{const d0=new Date();d0.setHours(0,0,0,0);const st=G.events.filter(e=>e.kind===(pm?'points':'stamp'));
   return {members:G.members.length,new_7d:G.members.filter(x=>Date.now()-new Date(x.created_at)<7*864e5).length,
    stamps_today:st.filter(e=>new Date(e.at)>=d0).reduce((n,e)=>n+e.qty,0),feedback_new:G.fb.filter(x=>!x.seen).length,page_7d:{open:148,wifi:61,review:12,game:33},stamps_30d:(pm?0:212)+st.filter(e=>Date.now()-new Date(e.at)<30*864e5).reduce((n,e)=>n+e.qty,0),
    rewards_total:G.members.reduce((n,x)=>n+x.rewards,0),ready:G.members.filter(x=>x[B]>=need_).length,activity:G.events.slice(0,30),
    members_list:G.members.map(x=>({...x,stamps:x[B]})).sort((x,y)=>new Date(y.last_visit)-new Date(x.last_visit))}}
  case 'loy_me':return JSON.parse(JSON.stringify(G.me));
  case 'loy_logout':case 'loy_join':return null}
 throw new Error('That is not available in guest mode. Sign up to use it.')}
function guestChooser(){sheet(`<div class="sheet-h"><h2 id="sheet-t">Try it as a guest</h2><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div>
 <p class="muted" style="margin-bottom:18px">Look around with sample data. Nothing is saved.</p>
 <button class="opt" onclick="startGuest('cafe')"><span class="dot">${I('store')}</span><span class="t"><b>Café owner</b><span>Stamp cards, build your café page, print your QR.</span></span>${I('back','i chev')}</button>
 <button class="opt" onclick="startGuest('customer')"><span class="dot">${I('cup')}</span><span class="t"><b>Customer</b><span>See the café page and stamp cards, and watch a stamp arrive.</span></span>${I('back','i chev')}</button>`)}
window.startGuest=kind=>{closeSheet();clearInterval(pollT);guest=kind;G=guestData();ov=null;pub=null;pageSlug='';if(location.search)history.replaceState(null,'',location.pathname);
 if(kind==='cafe'){session={guest:true,user:{email:'guest'}};shop=G.shop;paidOk=true;go('staff')}
 else{token='guest';me=null;go('')}};
// Always a full reload, so no sample data stays in memory.
window.exitGuest=()=>{history.replaceState(null,'',location.pathname);location.reload()};
window.guestSignup=()=>{sessionStorage.setItem('loy-mode','up');history.replaceState(null,'',location.pathname+'#staff');location.reload()};
const guestBar=()=>`<div class="guestbar" role="status"><span class="t"><b>Guest mode</b>Nothing is saved.</span>
 ${guest==='cafe'?'<button class="btn sm accent" onclick="guestSignup()">Sign up</button>':''}<button class="btn sm ghost" onclick="exitGuest()">Exit</button></div>`;
window.guestStamp=code=>{const c=G.me.cards.find(x=>x.code===code);if(!c)return;if(c.stamps>=c.shop.needed){c.stamps-=c.shop.needed;c.rewards++;c.history.unshift({kind:'redeem',qty:c.shop.needed,at:new Date().toISOString()})}
 else{c.stamps++;c.lifetime++;c.history.unshift({kind:'stamp',qty:1,at:new Date().toISOString()})}window.cardTick&&window.cardTick()};

// ---------- sheet ----------
function sheet(h){const d=$('#sheet');$('#sheet-b').innerHTML=h;if(!d.open)d.showModal()}
function closeSheet(){const d=$('#sheet');if(d.open)d.close()}
$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
$('#sheet').addEventListener('close',()=>{camStop();$('#sheet-b').innerHTML=''});

// =====================================================================
// Café owner dashboard (#staff)
// =====================================================================
async function getShop(){if(guest)return shop=G.shop;const{data,error}=await sb.from('loy_shops').select('*').maybeSingle();if(error)throw error;shop=data;return shop}
async function staffRoute(tab){
 if(!session)return staffAuth();
 if(!paidOk){render(`<div class="wrap"><div class="top"><span class="brand"><img src="logo.svg" alt="">Loyalty for cafés</span></div><div class="skel"></div></div>`);
  try{paidOk=await rpc('loy_is_paid')}catch(e){return render(`<div class="wrap"><p class="alert">${esc(errMsg(e))}</p><button class="btn" style="margin-top:16px" onclick="route()">Try again</button></div>`)}
  if(!paidOk)return unpaidView()}
 if(!shop){render(`<div class="wrap"><div class="top"><span class="brand"><img src="logo.svg" alt="">Loyalty for cafés</span></div><div class="skel"></div></div>`);
  try{await getShop()}catch(e){return render(`<div class="wrap"><p class="alert">${esc(errMsg(e))}</p><button class="btn" style="margin-top:16px" onclick="route()">Try again</button></div>`)}}
 if(!shop)return shopForm(true);
 adoptPosLogo();
 ({stamp:stampTab,members:membersTab,insights:insightsTab,shop:shopTab,design:()=>shopForm(false),page:pageTab,brand:brandTab,links:linksTab,feedback:feedbackTab}[tab]||stampTab)();
 const c=Q().get('c');if(c){cleanUrl();openCard(c)}}
const nav=cur=>`<nav class="nav" aria-label="Dashboard">${[['stamp','scan','Stamp'],['members','users','Members'],['insights','chart','Insights'],['shop','store','My café']].map(([k,i,l])=>
 `<button type="button" ${k===cur?'aria-current="page"':''} onclick="go('staff${k==='stamp'?'':'/'+k}')">${I(i)}${l}</button>`).join('')}</nav>`;
// 639171234567 -> 0917 123 4567, tap to call. Falls back to the last 4 digits.
const phoneText=m=>{const p=String(m.phone||'');return /^639\d{9}$/.test(p)?`0${p.slice(2,5)} ${p.slice(5,8)} ${p.slice(8)}`:p?'+'+p:'•••• '+m.phone_end};
// Sample numbers in guest mode could belong to someone, so they are never links there.
const phoneLink=m=>m.phone&&!guest?`<a class="tel" href="tel:+${esc(m.phone)}" aria-label="Call ${esc(m.name)}, ${esc(phoneText(m))}">${esc(phoneText(m))}</a>`:`<span class="tel">${esc(phoneText(m))}</span>`;
const needN=()=>shop.mode==='points'?shop.points_needed:shop.stamps_needed;
const shopCard=(n,o)=>cardHTML({...shop,needed:needN()},n,o);
const staffTop=t=>`<div class="top"><span class="brand"><img src="logo.svg" alt="">${esc(shop.name)}</span><span class="pill">${t}</span></div>`;

// --- café sign in / paid sign-up ---
// Café accounts are made by the signup edge function (app "loyalty"), which starts a SikatPay payment.
// The project has public sign-ups turned off on purpose, so sb.auth.signUp is never used.
// P199 until 28 Feb 2027 PH time: year-end sale until 31 Dec 2026, New Year Sale from 1 Jan 2027. Same dates as /pos and the signup function.
const SALE_ENDS=Date.parse('2027-03-01T00:00:00+08:00'),NY=()=>Date.now()>=Date.parse('2027-01-01T00:00:00+08:00'),ONSALE=()=>Date.now()<SALE_ENDS,PRICE=()=>ONSALE()?199:399;
// Keep in sync with ACCEPTED for "loyalty" in supabase/functions/signup.
const POLICY_VERSION='loy-2026-12-28';
let paidOk=false,paidReturn=false,lastPw='';
const priceBox=()=>`<div class="price"><div><span class="small muted">One-time payment</span><div class="row" style="gap:8px;margin-top:6px;align-items:baseline"><b>₱${PRICE()}</b>${ONSALE()?'<s>₱399</s>':''}</div></div>${ONSALE()?'<span class="pill">'+(NY()?'New Year Sale until Feb 28':'Sale until Dec 31')+'</span>':''}</div>`;
const agreeBox=()=>`<label class="check"><input type="checkbox" id="agree"><span>I agree to the <button type="button" class="link inline" onclick="openTerms()">Terms of Use and Privacy Policy</button>.</span></label>`;
// Meta Pixel, same as /pos, to see which ads bring café sign-ups and payments. Loaded only on the café owner's sign-in, sign-up
// and payment screens, never on customers' cards. Never with ?c=CODE in the address: that is a customer's card. disablePushState stops
// it from reporting the screens opened afterwards, and autoConfig off means it never reads form fields.
const PIXEL='1068020629590907';
function pixel(){if(window.fbq||guest||Q().get('c')||/token|code=/.test(location.hash+location.search))return;
 const n=window.fbq=window._fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];n.disablePushState=true;
 const t=document.createElement('script');t.async=true;t.src='https://connect.facebook.net/en_US/fbevents.js';document.head.append(t);
 fbq('set','autoConfig',false,PIXEL);fbq('init',PIXEL);fbq('track','PageView')}
const track_=(...a)=>{try{if(window.fbq)fbq('track',...a)}catch(e){}};
const ck=n=>{const m=document.cookie.match('(?:^|; )'+n+'=([^;]*)');return m?decodeURIComponent(m[1]):''};
// Back from paying: report the sale once. The server reports it too, with the same event ID, so Meta counts it one time.
function pixelPaid(){let e='';try{e=localStorage.getItem('loy-eid')||'';localStorage.removeItem('loy-eid')}catch(x){}if(!e)return;pixel();track_('Purchase',{value:PRICE(),currency:'PHP'},{eventID:e})}
async function startPayment(email,password){
 const r=await fetch(SUPABASE_URL+'/functions/v1/signup',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_KEY},body:JSON.stringify({app:'loyalty',email,password,agreed:POLICY_VERSION,fbp:ck('_fbp'),fbc:ck('_fbc')})});
 const j=await r.json().catch(()=>({}));if(!j.url)throw new Error(j.error||'Could not start the payment. Please try again.');
 try{if(j.eid)localStorage.setItem('loy-eid',j.eid)}catch(e){}track_('InitiateCheckout',{value:PRICE(),currency:'PHP'});setTimeout(()=>{location.href=j.url},300)}
function staffAuth(){pixel();let mode=sessionStorage.getItem('loy-mode')||'in';sessionStorage.removeItem('loy-mode');
 const paint=()=>{render(`<div class="wrap fade">
 <div class="top"><a class="brand" href="./"><img src="logo.svg" alt="">Loyalty for cafés</a></div>
 ${paidReturn?`<div class="panel flat" style="margin-bottom:20px"><b>Thank you for paying!</b><p class="small muted" style="margin-top:4px">Your café account switches on about a minute after payment. Sign in below with the email and password you just made.</p></div>`:''}
 <div class="hero-cards" style="padding-top:0" aria-hidden="true">${cardHTML({name:'Your Café',tagline:'Your tagline',needed:10,reward:'Free drink',theme:'espresso'},6)}</div>
 <p class="eyebrow">For coffee shops</p><h1 style="margin:10px 0 8px">Turn first visits into <em>regulars.</em></h1>
 <p class="lead">One QR code on the counter opens your own café page.</p>
 <ul class="feats">${[['gift','Stamp or points card'],['wifi','Guest Wi-Fi'],['star','Google reviews'],['chat','Private feedback'],['game','Mini games'],['pin','Map and contact']].map(([i,t])=>`<li>${I(i)}${t}</li>`).join('')}</ul>
 <div class="seg" style="margin-top:24px" role="group" aria-label="Choose"><button type="button" aria-pressed="${mode==='in'}" onclick="authMode('in')">Sign in</button><button type="button" aria-pressed="${mode==='up'}" onclick="authMode('up')">Create account</button></div>
 <form class="stack" style="margin-top:20px" novalidate onsubmit="event.preventDefault();authSubmit(this)">
  ${mode==='up'?priceBox():''}
  <label class="f"><span>Email</span><input id="ae" type="email" autocomplete="${mode==='up'?'email':'username'}" required></label>
  <label class="f"><span>Password</span><input id="ap" type="password" minlength="8" autocomplete="${mode==='up'?'new-password':'current-password'}" required>${mode==='up'?'<small>8 or more characters. Have our POS or Inventory System? Use that same email and password. Loyalty Cards is a separate payment.</small>':''}</label>
  ${mode==='up'?`<label class="f"><span>Confirm password</span><input id="ap2" type="password" autocomplete="new-password" required></label>${agreeBox()}`:''}
  <p class="alert" id="aerr" role="alert"></p><button class="btn accent">${mode==='up'?`Continue to payment · ₱${PRICE()}`:'Sign in'}</button>
  ${mode==='in'?'<p class="small muted">Have our POS or Inventory System? Sign in with the same email and password. Loyalty Cards is a separate payment.</p><button type="button" class="link" onclick="authForgot()">Forgot your password?</button>':'<p class="small muted">You pay on SikatPay with GCash, Maya or QR Ph. The recipient shows as PMP BONGGOT TECH. Your café account is ready about a minute after paying.</p>'}</form>
 <div class="or">or</div>
 <button class="btn ghost" onclick="guestChooser()">Try it as a guest first</button>
 <p class="foot">© 2026 NEXUSMEDIA · <a href="/">nexusmediaph.com</a></p></div>`)};
 window.authMode=m=>{mode=m;paint()};
 window.authSubmit=async f=>{const b=f.querySelector('.btn'),e=$('#ae').value.trim(),p=$('#ap').value,say=t=>{$('#aerr').textContent=t};say('');
  if(!/^\S+@\S+\.\S+$/.test(e))return say('Enter your email address.');if(p.length<8)return say('Your password needs 8 or more characters.');
  if(mode==='up'){if(p!==$('#ap2').value)return say('The two passwords are not the same.');if(!$('#agree').checked)return say('Tick the box to agree to the Terms of Use and Privacy Policy.')}
  busy(b,true);try{if(mode==='up')return await startPayment(e,p);
   lastPw=p;const{error}=await sb.auth.signInWithPassword({email:e,password:p});if(error)throw error}
  catch(x){busy(b,false);say(errMsg(x))}};
 window.authForgot=async()=>{const e=$('#ae').value.trim();if(!/^\S+@\S+\.\S+$/.test(e))return $('#aerr').textContent='Type your email above first.';
  const{error}=await sb.auth.resetPasswordForEmail(e,{redirectTo:SITE+'#staff'});toast(error?errMsg(error):'Check your email for a reset link.')};
 paint()}

// Signed in, but the café account isn't paid yet (or the payment is still being confirmed).
function unpaidView(){pixel();let tries=0,t=0;const email=session?.user?.email||'';
 const paint=checking=>{render(`<div class="wrap fade">
 <div class="top"><span class="brand"><img src="logo.svg" alt="">Loyalty for cafés</span><button class="ib" aria-label="Sign out" onclick="staffOut()">${I('out')}</button></div>
 <p class="eyebrow">${checking?'Almost there':'One more step'}</p><h1 style="margin:10px 0 8px">${checking?'Confirming your <em>payment</em>':'Activate your <em>café</em>'}</h1>
 <p class="lead">${checking?'This usually takes about a minute. This page opens your dashboard by itself.':`Signed in as <b>${esc(email)}</b>. Your café dashboard opens after the one-time payment for Loyalty Cards.`}</p>
 ${checking?'':'<div id="sep"></div>'}
 ${checking?'<div class="progress" style="margin-top:24px"><i class="indet"></i></div>':`<form class="stack" style="margin-top:24px" novalidate onsubmit="event.preventDefault();payNow(this)">
  ${priceBox()}
  ${lastPw?'':'<label class="f"><span>Your password</span><input id="pp" type="password" autocomplete="current-password" required><small>The one you just signed in with.</small></label>'}
  ${agreeBox()}<p class="alert" id="perr2" role="alert"></p>
  <button class="btn accent">Pay ₱${PRICE()} for Loyalty Cards</button><p class="small muted" style="text-align:center">With GCash, Maya or QR Ph</p></form><div id="chk"></div>`}
 </div>`);if(!checking)fill()};
 // Same login as the POS and Inventory, but a separate payment: say so to people who paid for those. "Check my payment" is only for
 // someone who started a Loyalty payment, so a POS customer never wonders which payment it means. If we can't tell, show it.
 let prof;const fill=()=>{if(prof===undefined||!$('#sep'))return;const own=prof?[prof.paid&&'POS',prof.inv_paid&&'Inventory System'].filter(Boolean).join(' and '):'';
  $('#sep').innerHTML=own?`<div class="panel flat" style="margin-top:20px"><b>Loyalty Cards is a separate app</b><p class="small muted" style="margin-top:4px">You already have our ${own}, and nothing changes there. That payment doesn't include Loyalty Cards. You pay ₱${PRICE()} once for it and keep using this same login.</p></div>`:'';
  $('#chk').innerHTML=!prof||prof.loy_checkout_id?`<p class="small muted" style="text-align:center;margin-top:20px">Paid for Loyalty Cards, but it's still locked?</p><button type="button" class="link" style="display:block;margin:0 auto" onclick="checkPaid(true)">Check my Loyalty payment</button>`:''};
 sb.from('profiles').select('paid,inv_paid,loy_checkout_id').eq('user_id',session.user.id).maybeSingle().then(({data,error})=>{prof=error?null:data||{};fill()});
 window.payNow=async f=>{const b=f.querySelector('.btn'),p=lastPw||$('#pp').value,say=x=>{$('#perr2').textContent=x};say('');
  if(p.length<8)return say('Enter your password.');if(!$('#agree').checked)return say('Tick the box to agree to the Terms of Use and Privacy Policy.');
  busy(b,true);try{await startPayment(email,p)}catch(x){busy(b,false);say(errMsg(x))}};
 window.checkPaid=async manual=>{clearTimeout(t);try{paidOk=await rpc('loy_is_paid')}catch(e){}
  if(paidOk){paidReturn=false;toast('Your café account is active.');burst();return route()}
  if(manual){toast('No Loyalty payment yet. If you just paid, wait a minute and try again.');return}
  if(++tries<30)t=setTimeout(()=>checkPaid(false),3000);else{paidReturn=false;paint(false);toast('Still not confirmed. If you already paid, wait a minute and tap Check my Loyalty payment.')}};
 if(paidReturn){paint(true);checkPaid(false)}else paint(false)}

function openTerms(){sheet(`<div class="sheet-h"><h2 id="sheet-t">Terms of Use and Privacy Policy</h2><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div>
 <div class="terms"><p class="small muted">Loyalty Cards by NEXUSMEDIA · Version ${POLICY_VERSION} · Effective December 28, 2026</p>
 <p>We wrote this in plain words. By ticking the box and paying, you agree to all of it. If you don't agree, please don't sign up. You can still try everything in guest mode.</p>
 <h3>1. Who we are</h3><p>Loyalty Cards ("the app") is made and run by NEXUSMEDIA ("we"), a small business in the Philippines (nexusmediaph.com). "You" means the person who makes the café account and the café it is for. "Customers" are the people who collect stamps at your café.</p>
 <h3>2. Beta and the one-time payment</h3><ul><li>The app is in <b>beta</b>: features may be added, changed or removed.</li><li>A café account costs a <b>one-time payment of ₱399</b> (₱199 during the ${NY()?'New Year Sale, until 28 February 2027':'year-end sale, until 31 December 2026'}, Philippine time). No automatic renewal, no hidden fee.</li><li>If running costs ever make us change how we charge (for example a monthly plan), we will announce it <b>at least 30 days before</b>, and we will never charge you automatically.</li></ul>
 <h3>3. Payments and refunds</h3><ul><li>Payments go through <b>SikatPay</b> (Bonggot Tech). Your GCash, Maya or bank app shows the recipient as <b>PMP BONGGOT TECH</b>.</li><li>We never see your GCash, Maya, bank or card details.</li><li>If you were charged twice, charged the wrong amount, or paid but your account never switched on, email us and we will fix it or refund you. Otherwise the payment is <b>non-refundable</b> once your account is active, except where Philippine law says otherwise.</li></ul>
 <h3>4. Your rewards are your promise</h3><p>You decide the stamps and the reward, and you give the reward. We only keep count. Make sure your staff stamp fairly. We are not part of any deal between you and your customers.</p>
 <h3>5. What we collect</h3><ul><li><b>Cafés:</b> your email, password (stored scrambled), café name, tagline and card settings.</li><li><b>Customers:</b> their name, mobile number and a 4-digit PIN (stored scrambled), plus the date and number of each stamp, point and reward.</li><li><b>Café page</b> (added December 23, 2026): what the café puts on it (logo, colour, text, Wi-Fi, links), daily totals of how often it is opened, and any feedback a visitor sends, with their contact details only if they type them. Everything on the page, including the guest Wi-Fi password, can be seen by anyone with the link.</li><li><b>Ad measurement, café owners only</b> (added December 28, 2026): on the café sign-in, sign-up and payment screens we use the Meta Pixel to count visits, sign-ups started and payments, so we can see which of our Facebook and Instagram ads work. Meta receives your browser and device details and these events, and may use cookies. When you pay, our server also tells Meta about the payment (amount, time, your IP address and browser details) with your email in hashed form: a scrambled code Meta can only use to match it to an account you already have. Meta never receives your password.</li><li><b>Customers' names, numbers, PINs, cards and stamps are never sent to Meta</b> or used for ads.</li><li>We do not sell any of this data.</li></ul>
 <h3>6. Who sees what</h3><p>A café sees only its own customers, and of each one the name, mobile number, stamps or points, and visits. A café may use the number only for its loyalty program, such as telling a customer about a reward, and must not sell or share it. Customers see only their own cards. The data is kept with our database provider, Supabase. Meta receives only the café owner's ad measurement described in section 5.</p>
 <h3>7. Your rights over your data</h3><p>Under the Philippine Data Privacy Act you and your customers can ask what we keep, ask us to correct it, or ask us to delete it. Email us and we will reply within 15 days.</p>
 <h3>8. Keeping your account safe</h3><p>Keep your password private. Anything done while signed in to your café account counts as done by you. Tell us right away if you think someone else got in. If a customer forgets their PIN, a café that has their card can make a one-time code for them. Cafés must send it only to that customer's own number.</p>
 <h3>9. Using the app fairly</h3><p>Don't use the app to mislead customers, to collect data for other purposes, or to try to break or overload it. We may close accounts that do.</p>
 <h3>10. Beta service "as is"</h3><p>We work hard to keep the app running and the counts correct, but we can't promise it will never be down or never have a bug.</p>
 <h3>11. Limits on our responsibility</h3><p>To the fullest extent allowed by Philippine law, we are not responsible for indirect losses such as lost sales, and our total responsibility is limited to what you paid us. Nothing here limits rights the law says can't be taken away.</p>
 <h3>12. Stopping, or if the app closes</h3><p>You can stop anytime. If we ever shut the app down, we will tell you <b>at least 30 days before</b>.</p>
 <h3>13. Changes, law and contact</h3><p>If these terms change, we will show the new version in the app. These terms follow the laws of the Philippines. If something goes wrong, email us first: most problems are fixed quickly.</p>
 <p>NEXUSMEDIA · nexusmediaphilippines@gmail.com · nexusmediaph.com. For privacy requests, write "Privacy" in the subject.</p></div>
 <div class="inst-a" style="margin-top:20px"><button class="btn sm ghost" onclick="closeSheet()">Close</button><button class="btn sm accent" onclick="closeSheet();const a=$('#agree');if(a)a.checked=true">I agree</button></div>`)}
function newPasswordSheet(){sheet(`<div class="sheet-h"><h2 id="sheet-t">Set a new password</h2></div><form class="stack" novalidate onsubmit="event.preventDefault();savePw(this)">
 <label class="f"><span>New password</span><input id="np" type="password" autocomplete="new-password" minlength="8"><small>8 or more characters.</small></label><p class="alert" id="perr"></p><button class="btn accent">Save password</button></form>`);
 window.savePw=async f=>{const p=$('#np').value;if(p.length<8)return $('#perr').textContent='Use 8 or more characters.';const b=f.querySelector('.btn');busy(b,true);
  const{error}=await sb.auth.updateUser({password:p});busy(b,false);if(error)return $('#perr').textContent=errMsg(error);closeSheet();toast('Password saved.')}}

// --- shop setup / settings, with a live card preview ---
function shopForm(first_){const s=shop||{name:'',tagline:'',stamps_needed:10,reward:'Free drink of your choice',theme:'espresso'};let v={mode:'stamps',points_needed:100,points_per_100:10,...s};
 const prev=()=>{const n=v.mode==='points'?v.points_needed||100:v.stamps_needed;return cardHTML({name:v.name||'Your café',tagline:v.tagline,needed:n,reward:v.reward||'Free drink',theme:v.theme,mode:v.mode,page:v.page,logo:v.logo},Math.round(n*.6))};
 render(`<div class="wrap fade${first_?'':' has-nav'}">
 ${first_?`<div class="top"><span class="brand"><img src="logo.svg" alt="">Loyalty for cafés</span><button class="ib" aria-label="Sign out" onclick="staffOut()">${I('out')}</button></div><p class="eyebrow">Step 1 of 1</p><h1 style="margin:10px 0 20px">Design your <em>card</em></h1>`
  :`<div class="top"><button class="ib" aria-label="Back" onclick="go('staff/shop')">${I('back')}</button><span class="pill">My café</span></div><h2 style="margin-bottom:18px">Loyalty card</h2>`}
 <div id="prev">${prev()}</div>
 <form class="stack" style="margin-top:24px" novalidate onsubmit="event.preventDefault();saveShop(this)">
  <label class="f"><span>Café name</span><input id="sn" maxlength="40" value="${esc(v.name)}" placeholder="Kape Kanto" required></label>
  <label class="f"><span>Tagline <span class="muted" style="font-weight:400">(optional)</span></span><input id="stg" maxlength="60" value="${esc(v.tagline||'')}" placeholder="Single-origin coffee, Cubao"></label>
  <div class="f"><span>Card colour</span><div class="swatches" role="group" aria-label="Card colour">${Object.entries(THEMES).map(([k,[l,c]])=>`<button type="button" class="sw" style="background:${c}" aria-label="${l}" aria-pressed="${v.theme===k}" data-t="${k}"></button>`).join('')}</div></div>
  ${accentHex(v)?'<p class="small muted">Your main colour from “Logo, colour and about” is used instead of the card colour.</p>':''}
  <div class="f"><span>How customers earn</span><div class="seg" role="group" aria-label="How customers earn">${[['stamps','Stamps'],['points','Points'],['off','Off']].map(([k,l])=>`<button type="button" data-m="${k}" aria-pressed="${v.mode===k}">${l}</button>`).join('')}</div><small id="mhelp"></small></div>
  <div id="mpts" class="stack"><label class="f"><span>Points for every ₱100 spent</span><input id="spp" type="number" inputmode="numeric" min="1" max="1000" value="${v.points_per_100}"></label><label class="f"><span>Points for a reward</span><input id="spn" type="number" inputmode="numeric" min="10" max="100000" value="${v.points_needed}"><small id="spx"></small></label></div>
  <div class="f" id="mst"><span>Stamps for a reward</span><div class="row"><div class="stepper"><button type="button" aria-label="Fewer stamps" data-d="-1">−</button><output id="sneed" aria-live="polite">${v.stamps_needed}</output><button type="button" aria-label="More stamps" data-d="1">+</button></div><small class="grow" style="margin:0">Most cafés use 8 or 10.</small></div></div>
  <label class="f"><span>Reward</span><input id="srw" maxlength="40" value="${esc(v.reward)}" placeholder="Free drink of your choice" required></label>
  <p class="alert" id="sherr" role="alert"></p>
  <button class="btn accent">${first_?'Create my card':'Save changes'}</button></form>
 ${first_?'':nav('shop')}</div>`);
 const up=()=>{$('#prev').innerHTML=prev()};
 $('#sn').oninput=e=>{v.name=e.target.value;up()};$('#stg').oninput=e=>{v.tagline=e.target.value;up()};$('#srw').oninput=e=>{v.reward=e.target.value;up()};
 app.querySelectorAll('.sw').forEach(b=>b.onclick=()=>{v.theme=b.dataset.t;app.querySelectorAll('.sw').forEach(x=>x.setAttribute('aria-pressed',x===b));up()});
 const modeUp=()=>{$('#mpts').hidden=v.mode!=='points';$('#mst').hidden=v.mode!=='stamps';$('#mhelp').textContent=v.mode==='off'?'Customers see no card and no sign-up. Cards they already have are kept.':v.mode==='points'?'You type the bill, the app adds the points.':'One stamp for every drink.';
  app.querySelectorAll('[data-m]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.m===v.mode));$('#spx').textContent=v.points_per_100>0&&v.points_needed>0?`A customer spends about ₱${Math.ceil(v.points_needed/v.points_per_100*100).toLocaleString('en-PH')} to get the reward.`:'';up()};
 app.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{v.mode=b.dataset.m;modeUp()});$('#spp').oninput=e=>{v.points_per_100=Math.floor(+e.target.value);modeUp()};$('#spn').oninput=e=>{v.points_needed=Math.floor(+e.target.value);modeUp()};modeUp();
 app.querySelectorAll('.stepper button').forEach(b=>b.onclick=()=>{v.stamps_needed=Math.max(4,Math.min(20,v.stamps_needed+ +b.dataset.d));$('#sneed').textContent=v.stamps_needed;up()});
 // First card of a POS customer: start from the business name and logo they already have.
 if(first_)posBrand().then(p=>{const n=$('#sn');if(!n||shop)return;if(p.logo)v.logo=p.logo;if(p.name&&!n.value){n.value=p.name;v.name=p.name}up()});
 window.saveShop=async f=>{const b=f.querySelector('.btn');$('#sherr').textContent='';
  if(v.name.trim().length<2)return $('#sherr').textContent='Enter your café name.';if(v.reward.trim().length<2)return $('#sherr').textContent='Enter the reward.';
  if(v.mode==='points'&&!(v.points_per_100>=1&&v.points_per_100<=1000&&v.points_needed>=10&&v.points_needed<=100000))return $('#sherr').textContent='Use 1 to 1,000 points for every ₱100, and 10 to 100,000 points for a reward.';
  if(v.mode!=='points'){v.points_needed=s.points_needed||100;v.points_per_100=s.points_per_100||10}
  busy(b,true);try{shop=await rpc('loy_save_shop',{p_name:v.name,p_tagline:v.tagline||'',p_needed:v.stamps_needed,p_reward:v.reward,p_theme:v.theme});
   if(v.mode!==(s.mode||'stamps')||v.points_needed!==(s.points_needed||100)||v.points_per_100!==(s.points_per_100||10))shop=await rpc('loy_save_mode',{p_mode:v.mode,p_points_needed:v.points_needed,p_points_per_100:v.points_per_100});pub=null;ov=null;
   toast(guest?'Saved for this visit only.':first_?'Your card is ready. Set up your café page next.':'Saved.');if(first_){burst();if(v.logo)try{shop=await rpc('loy_save_logo',{p_logo:v.logo})}catch(e){}}go('staff/shop')}catch(e){busy(b,false);$('#sherr').textContent=errMsg(e)}}}
window.staffOut=async()=>{if(guest)return exitGuest();await sb.auth.signOut();shop=null;posP=null;ov=null;paidOk=false;lastPw='';go('staff')};

// --- tabs ---
async function loadOv(){try{ov=await rpc('loy_staff_overview')}catch(e){if(!ov)throw e}return ov}
async function stampTab(){const paint=()=>render(`<div class="wrap has-nav fade">${staffTop('Stamp')}
 <p class="eyebrow">${hello()}</p><h1 style="margin:10px 0 22px">Ready to <em>stamp.</em></h1>
 ${shop.mode==='off'?`<p class="panel flat" style="margin-bottom:16px">Loyalty is switched off. <button class="link inline" onclick="go('staff/design')">Switch it on</button></p>`:''}<button class="scan-hero" onclick="scanCard()"><span class="ring">${I('scan')}</span><b>Scan a card</b><span class="small muted">Point the camera at the customer's QR</span></button>
 <div class="or">or type the card code</div>
 <form class="row" onsubmit="event.preventDefault();openCard($('#cc').value)"><label class="f grow"><span class="sr">Card code</span><input id="cc" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" placeholder="ABCD 2345" style="text-transform:uppercase;letter-spacing:.14em;font-family:ui-monospace,Menlo,Consolas,monospace"></label><button class="btn sm" style="min-height:54px">Open</button></form>
 ${guest?'<p class="small muted" style="margin-top:10px">Guest mode: type <b>ANAR 2345</b>, or tap a name under Latest.</p>':''}
 ${ov?`<div class="stats" style="margin-top:24px"><div class="stat"><b>${ov.stamps_today}</b><span>${shop.mode==='points'?'Points':'Stamps'} today</span></div><div class="stat"><b>${ov.ready}</b><span>Rewards waiting</span></div></div>
  <h3 style="margin:26px 0 4px">Latest</h3><ul class="list">${actRows(ov.activity.slice(0,5))||'<li class="muted small">No activity yet. Print your QR code from the “My café” tab.</li>'}</ul>`:''}
 ${nav('stamp')}</div>`);
 paint();try{await loadOv();if(location.hash==='#staff'||location.hash===''){const o=$('#cc'),v=o?.value,f=document.activeElement===o;paint();if(v||f){$('#cc').value=v||'';if(f)$('#cc').focus()}}}catch(e){}}
const actRows=a=>a.map(e=>`<li><button class="dot${isRedeem(e)?' ok':''}" style="border:0" aria-label="Open ${esc(e.name)}'s card" onclick="openCard('${esc(e.code)}')">${I(isRedeem(e)?'gift':e.kind==='join'?'spark':'cup')}</button>
 <span class="t"><b>${esc(e.name)}</b><span>${e.kind==='stamp'||e.kind==='points'?evText(e):isRedeem(e)?'Claimed a reward':'Joined'} · ${ago(e.at)}</span></span></li>`).join('');

async function membersTab(){let term='';const paint=()=>{const L=(ov?.members_list||[]).filter(m=>!term||m.name.toLowerCase().includes(term)||m.code.toLowerCase().includes(term.replace(/[\s-]/g,''))||(/^\+?[\d\s-]+$/.test(term)&&String(m.phone||m.phone_end).includes(term.replace(/\D/g,'').replace(/^0/,''))));
 $('#ml').innerHTML=L.map(m=>{const r=m.stamps>=needN();return `<li><span class="dot">${esc((m.name[0]||'?').toUpperCase())}</span><span class="t"><b>${esc(m.name)}</b>${phoneLink(m)}<span>${m.last_visit?'Last visit '+ago(m.last_visit):'Joined '+ago(m.created_at)}</span></span>
  <button class="pill${r?' ok':''}" style="border:0;min-height:44px" onclick="openCard('${esc(m.code)}')" aria-label="Open ${esc(m.name)}'s card">${r?'Reward ready':`${m.stamps}/${needN()}`}</button></li>`}).join('')||`<li class="muted small">${ov?term?'No one matches.':'No members yet.':'Loading…'}</li>`};
 render(`<div class="wrap has-nav fade">${staffTop('Members')}<h2 style="margin-bottom:16px">Members${ov?` <span class="muted" style="font:500 16px var(--sans)">${ov.members}</span>`:''}</h2>
 <label class="f"><span class="sr">Search members</span><input id="ms" type="search" placeholder="Search name, number or code"></label>
 <ul class="list" id="ml" style="margin-top:8px"></ul>${nav('members')}</div>`);
 $('#ms').oninput=e=>{term=e.target.value.trim().toLowerCase();paint()};paint();try{await loadOv();if(location.hash==='#staff/members'){paint();const h=app.querySelector('h2');if(h)h.innerHTML=`Members <span class="muted" style="font:500 16px var(--sans)">${ov.members}</span>`}}catch(e){}}

async function insightsTab(){const paint=()=>render(`<div class="wrap has-nav fade">${staffTop('Insights')}<h2 style="margin-bottom:16px">How it's going</h2>
 ${ov?`<div class="stats"><div class="stat"><b>${ov.members}</b><span>Members</span></div><div class="stat"><b>${ov.new_7d}</b><span>New this week</span></div>
  <div class="stat"><b>${ov.stamps_today}</b><span>${shop.mode==='points'?'Points':'Stamps'} today</span></div><div class="stat"><b>${ov.stamps_30d}</b><span>${shop.mode==='points'?'Points':'Stamps'}, last 30 days</span></div>
  <div class="stat"><b>${ov.rewards_total}</b><span>Rewards given</span></div><div class="stat"><b>${ov.ready}</b><span>Rewards waiting</span></div></div>
  ${shop.page?.on&&ov.page_7d?`<h3 style="margin:26px 0 12px">Café page, last 7 days</h3><div class="stats">${[['open','Page visits'],['wifi','Wi-Fi taps'],['review','Google review taps'],['game','Game plays']].map(([k,l])=>`<div class="stat"><b>${+ov.page_7d[k]||0}</b><span>${l}</span></div>`).join('')}<button class="stat" onclick="go('staff/feedback')"><b>${ov.feedback_new||0}</b><span>New feedback</span></button></div><p class="small muted" style="margin-top:8px">A review tap means they opened Google, not that they posted a review.</p>`:''}
  <h3 style="margin:26px 0 4px">Activity</h3><ul class="list">${actRows(ov.activity)||'<li class="muted small">Nothing yet.</li>'}</ul>`:'<div class="skel" style="aspect-ratio:2"></div>'}${nav('insights')}</div>`);
 paint();try{await loadOv();if(location.hash==='#staff/insights')paint()}catch(e){toast(errMsg(e))}}

function shopTab(){const url=SITE+'?shop='+shop.slug;
 render(`<div class="wrap has-nav fade">${staffTop('My café')}${shopHub()}<h2 style="margin:32px 0 6px">Your counter QR</h2><p class="muted" style="margin-bottom:18px">Print it and put it by the register or on the tables. The code stays the same when you change your page.</p>
 <div class="poster" id="poster">${posterHTML(url)}</div>
 <div class="stack" style="margin-top:16px"><button class="btn accent" onclick="printPoster()">${I('print')} Print the poster</button>
  <div class="row"><button class="btn ghost grow" onclick="copyLink()">${I('link')} Copy link</button>${navigator.share?`<button class="btn ghost grow" onclick="navigator.share({title:'${esc(shop.name).replace(/'/g,'')}',text:'Get your ${esc(shop.name).replace(/'/g,'')} stamp card',url:'${url}'}).catch(()=>{})">${I('share')} Share</button>`:''}</div></div>
 ${installSlot('staff','margin-top:20px')}
 <div class="panel flat" style="margin-top:28px"><h3>Tips for the counter</h3><ul class="small muted" style="padding-left:18px;margin-top:8px;line-height:1.7">
  <li>Use one phone or tablet for stamping and stay signed in on it.</li><li>Stamp after payment. Wrong stamp? Tap <b>Undo</b> within 15 minutes.</li><li>Changing the number of stamps applies to every card right away.</li><li>Have NFC tags? Write your copied link on them, and a tap opens the same page.</li></ul></div>
 <button class="btn ghost" style="margin-top:20px" onclick="staffOut()">${I('out')} Sign out</button>
 <p class="foot">Loyalty by <a href="/">NEXUSMEDIA</a></p>${nav('shop')}</div>`)}
const posterHTML=url=>shop.page?.on?`${logoOf(shop)?`<span class="logo">${logoImg(shop)}</span>`:''}<div class="p-name">${esc(shop.name)}</div><div class="p-big">One scan, everything.</div>
 <div class="qr-box">${qrSvg(url)}</div><div class="p-ic">${[['wifi','Wi-Fi',has(shop,'wifi')&&shop.page.wifi?.ssid],['gift','Rewards',shop.mode!=='off'],['star','Review',has(shop,'review')&&shop.page.review_url],['game','Games',has(shop,'games')]].filter(x=>x[2]).map(([i,l])=>`<span>${I(i)}${l}</span>`).join('')}</div><p style="font-weight:600;margin-top:18px">Scan with your phone camera</p><p style="color:#6E5F53;font-size:13px;margin-top:4px">No app needed · ${esc(url.replace(/^https?:\/\//,''))}</p>`:`<p class="eyebrow" style="color:#9A4A12">Loyalty card</p><div class="p-name" style="margin-top:8px">${esc(shop.name)}</div>
 <div class="p-big">Every cup counts.</div><p style="color:#4A3B30">Collect ${needN()} ${unit(shop,2)}, get a ${esc(shop.reward.toLowerCase())}.</p>
 <div class="qr-box">${qrSvg(url)}</div><p style="font-weight:600">Scan with your phone camera</p><p style="color:#6E5F53;font-size:13px;margin-top:4px">No app needed · ${esc(url.replace(/^https?:\/\//,''))}</p>`;
window.printPoster=()=>{$('#print').innerHTML=`<div class="poster">${posterHTML(SITE+'?shop='+shop.slug)}</div>`;window.print()};
window.copyLink=async()=>{try{await navigator.clipboard.writeText(SITE+'?shop='+shop.slug);toast('Link copied.')}catch(e){toast(SITE+'?shop='+shop.slug)}};

// --- the customer's card, opened by the barista ---
let qty=1,lastK=null;
async function openCard(raw){const code=parseCode(raw);if(!code){toast('That is not a card code. Codes have 8 letters and numbers.');return}
 sheet(`<div class="skel" style="aspect-ratio:1.8"></div>`);qty=1;
 try{paintStaffCard(await rpc('loy_staff_card',{p_code:code}),code)}catch(e){sheet(`<div class="sheet-h"><h2 id="sheet-t">Card not found</h2><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div><p class="muted">${esc(errMsg(e))}</p><button class="btn" style="margin-top:20px" onclick="scanCard()">Scan again</button>`)}}
function paintStaffCard(k,code,fresh){lastK=k;const ready=k.stamps>=k.needed;
 sheet(`<div class="sheet-h"><div><h2 id="sheet-t">${esc(k.name)}</h2><p class="small muted">${phoneLink(k)} · ${k.mode==='points'?'':k.lifetime+' lifetime stamps · '}${k.rewards} rewards</p></div><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div>
 ${cardHTML({...shop,mode:k.mode||'stamps',needed:k.needed,reward:k.reward},k.stamps,{mini:true,fresh})}
 ${ready?`<button class="btn ok" style="margin-top:18px" onclick="redeem('${code}',this)">${I('gift')} Give the free reward</button>`:''}
 ${k.mode==='points'?`<form class="stack" style="margin-top:18px" novalidate onsubmit="event.preventDefault();addPoints('${code}',this)"><label class="f"><span>Bill in pesos</span><input id="amt" inputmode="decimal" autocomplete="off" placeholder="250"><small id="amtp">${shop.points_per_100} ${unit(shop,shop.points_per_100)} for every ₱100</small></label><button class="btn accent">${I('plus')} Add points</button></form>`:k.mode==='off'?'<p class="muted" style="margin-top:18px">Loyalty is switched off.</p>':`<div class="row" style="margin-top:18px;justify-content:space-between"><span style="font-weight:600">Stamps to add</span><div class="stepper"><button type="button" aria-label="Fewer" onclick="setQty(-1)">−</button><output id="q" aria-live="polite">${qty}</output><button type="button" aria-label="More" onclick="setQty(1)">+</button></div></div>
 <button class="btn accent" style="margin-top:14px" id="addb" onclick="addStamps('${code}',this)">${I('plus')} Add ${qty} ${qty===1?'stamp':'stamps'}</button>`}
 ${k.last_stamp_undoable?`<button class="btn ghost" style="margin-top:10px" onclick="undo('${code}',this)">${I('undo')} Undo last</button>`:''}
 <button class="link" style="display:block;margin:10px auto 0" onclick="pinSheet('${code}')">Forgot PIN? Reset it</button>`);
 const am=$('#amt');if(am)am.oninput=()=>{const p=Math.floor(am.value.replace(/[₱,\s]/g,'')*shop.points_per_100/100);$('#amtp').textContent=p>0?`Adds ${p} ${unit(shop,p)}`:`${shop.points_per_100} ${unit(shop,shop.points_per_100)} for every ₱100`}}
window.addPoints=async(code,f)=>{const b=f.querySelector('.btn'),a=+$('#amt').value.replace(/[₱,\s]/g,'');if(!(a>0))return toast(ERR.bad_amount);busy(b,true);try{const was=lastK.stamps,k=await rpc('loy_staff_points',{p_code:code,p_amount:a});paintStaffCard(k,code);vib(40);ov=null;if(k.stamps>=k.needed&&was<k.needed)burst();toast(`Added ${k.stamps-was} ${unit(k,k.stamps-was)} for ${first(k.name)}`,'Undo',()=>undo(code))}catch(e){busy(b,false);toast(errMsg(e))}};
window.setQty=d=>{qty=Math.max(1,Math.min(10,qty+d));$('#q').textContent=qty;$('#addb').innerHTML=`${I('plus')} Add ${qty} ${qty===1?'stamp':'stamps'}`};
window.addStamps=async(code,b)=>{busy(b,true);try{const before=lastK||{stamps:0},k=await rpc('loy_staff_stamp',{p_code:code,p_qty:qty});
  const a=Math.min(before.stamps,k.needed),z=Math.min(k.stamps,k.needed),n=qty;qty=1;paintStaffCard(k,code,z>a?[a,z]:null);vib(40);ov=null;
  if(k.stamps>=k.needed&&before.stamps<k.needed)burst();toast(`Added ${n} ${n===1?'stamp':'stamps'} for ${first(k.name)}`,'Undo',()=>undo(code))}
 catch(e){busy(b,false);toast(errMsg(e))}};
window.redeem=async(code,b)=>{busy(b,true);try{const k=await rpc('loy_staff_redeem',{p_code:code});paintStaffCard(k,code);burst();vib([40,60,40]);ov=null;toast(`Reward given to ${first(k.name)}`,'Undo',()=>undo(code))}catch(e){busy(b,false);toast(errMsg(e))}};
window.undo=async(code,b)=>{busy(b,true);try{const k=await rpc('loy_staff_undo',{p_code:code});ov=null;if($('#sheet').open)paintStaffCard(k,code);toast('Undone.')}catch(e){busy(b,false);toast(errMsg(e))}};
// Forgotten PIN: make a code and text it from this phone. No link in the text, because networks can block texts with links.
window.pinSheet=code=>{const k=lastK,head=`<div class="sheet-h"><h2 id="sheet-t">Reset ${esc(first(k.name))}'s PIN</h2><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div>`;
 sheet(`${head}<p class="muted">This makes a one-time code for <b>${esc(phoneText(k))}</b>. Do it only when ${esc(first(k.name))} asks.</p><p class="alert" id="pnerr" role="alert" style="margin-top:14px"></p>
  <button class="btn accent" style="margin-top:18px" id="pnb">Make a code</button><button class="btn ghost" style="margin-top:10px" onclick="openCard('${code}')">Back to the card</button>`);
 $('#pnb').onclick=async e=>{const b=e.currentTarget;busy(b,true);try{const r=await rpc('loy_staff_reset_pin',{p_code:code}),msg=`${shop.name}: your code is ${r.reset}. On the loyalty sign-in page, tap "Forgot your PIN?" and enter it within 10 minutes.`;
  sheet(`${head}<div class="code big" aria-label="Code ${r.reset.split('').join(' ')}">${esc(r.reset.slice(0,3))} ${esc(r.reset.slice(3))}</div><p class="small muted" style="text-align:center;margin-top:8px">Works once, for 10 minutes.</p>
   ${guest?`<button class="btn accent" style="margin-top:18px" id="pnt">${I('chat')} Text it to ${esc(phoneText(k))}</button>`:`<a class="btn accent" style="margin-top:18px" id="pnt" href="sms:+${esc(r.phone)}?&body=${encodeURIComponent(msg)}">${I('chat')} Text it to ${esc(phoneText(k))}</a>`}
   <button class="btn ghost" style="margin-top:10px" id="pnc">${I('link')} Copy the message</button>
   <p class="small muted" style="margin-top:14px">The text is sent from this phone and uses its load. Send it only to this number, so nobody else can open the account.</p>`);
  if(guest)$('#pnt').onclick=()=>toast('Guest mode: no text is sent.');
  $('#pnc').onclick=async()=>{try{await navigator.clipboard.writeText(msg);toast('Message copied.')}catch(x){toast('Could not copy. Type the code in a text instead.')}}}
 catch(x){busy(b,false);$('#pnerr').textContent=errMsg(x)}}};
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
 // Back from SikatPay after paying for a café account.
 if(Q().get('paid')==='1'){paidReturn=true;history.replaceState(null,'',location.pathname+'#staff');pixelPaid()}
 // A barista scanning a card with the phone's own camera lands on ?c=CODE: send it to the dashboard.
 const{data}=await sb.auth.getSession();session=data.session;
 if(Q().get('c')&&!location.hash.startsWith('#staff'))history.replaceState(null,'',location.pathname+location.search+'#staff');
 sb.auth.onAuthStateChange((ev,s)=>{const had=!!session;session=s;if(ev==='PASSWORD_RECOVERY'){location.hash='staff';setTimeout(newPasswordSheet,300)}
  else if(ev==='SIGNED_OUT'){shop=null;ov=null;posP=null}else if(ev==='SIGNED_IN'&&!had&&location.hash.startsWith('#staff'))setTimeout(route,0)});
 route();
 if('serviceWorker'in navigator){
  // When a newer version takes over, reload once so the new screens show right away.
  const had=!!navigator.serviceWorker.controller;let done=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!done&&!guest){done=true;location.reload()}});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{})}
})();
