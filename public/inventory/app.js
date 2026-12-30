// Inventory System (nexusmediaph.com/inventory): sales, stock and customer credit for sari-sari stores and warehouses.
// The saving, login, archive, printing, Excel and tax code started as a copy of public/pos/index.html. Fix shared bugs in both.
// ONLINE switches sign-up and login on. Set it to false to go back to guest mode only.
const ONLINE=true;
const APPLOGO='logo.svg';
const phParts=d=>{const o={};new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(d||new Date()).forEach(p=>{o[p.type]=p.value});return o};
const lday=()=>{const p=phParts();return p.year+'-'+p.month+'-'+p.day};
const EMPTY=()=>({shifts:[],buys:[],refunds:[],moves:[],rcpt:[],rno:0,cust:[],led:[],brand:{},staff:[],products:[],sales:[],expenses:[],set:{cur:'₱',rentOn:false,rent:0,staffOn:false}});
let S=EMPTY(),tab='dash',month=lday().slice(0,7),timer=null;
const $=s=>document.querySelector(s),uid=()=>Math.random().toString(36).slice(2,9);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cs=()=>'₱',cd=()=>2;
const m=n=>{n=+n||0;const d=cd();return(n<0?'-':'')+cs()+Math.abs(n).toLocaleString('en-PH',{minimumFractionDigits:d,maximumFractionDigits:d})};
const pct=(a,b)=>b>0?(a/b*100).toFixed(1)+'%':'–';
// Gross margin under the profit, for phones only: the Gross margin column is hidden there.
const pmS=(a,b)=>`<span class="sub po">${pct(a,b)}</span>`,pmH='<th>Profit<span class="sub po">Margin</span></th><th class="hm">Gross margin</th>';
const cls=n=>n>=0?'pos':'neg';
const SUPABASE_URL='https://oytgbzaukedyfifavvlq.supabase.co',SUPABASE_KEY='sb_publishable_Anms_YAih0GhtNJ3fVYEnA_wMsv8TA9';
let sb=null,uidU=null,dirty=null,syncing=false,guest=false,uEmail='';
const rj=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const wj=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
// inv-srv-<id>: the server's updated_at that this browser's saved copy matches. On page load, if it still
// matches the server, the full download is skipped. Cleared whenever the local copy changes or fails to save.
const wjOk=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const sameT=(a,b)=>!!a&&!!b&&new Date(a).getTime()===new Date(b).getTime();
const setM=v=>{try{v?localStorage.setItem('inv-srv-'+uidU,v):localStorage.removeItem('inv-srv-'+uidU)}catch(e){}};
let lok=false;
const setD=v=>{dirty=v;try{v?localStorage.setItem('inv-dirty-'+uidU,v):localStorage.removeItem('inv-dirty-'+uidU)}catch(e){}};
function status(t){const s=$('#sync');if(!s)return;if(guest&&!t){s.textContent='';return}const off=!navigator.onLine;s.textContent=(t||(dirty?(off?'Offline. Changes are saved on this device and will sync when you are online.':'Saving…'):(off?'Offline. You can keep working.':'Saved to your account.')))+(arMiss&&!t?' Some older months could not load. Connect to the internet to see them.':'')}
function save(){if(guest){status();return}if(!uidU)return;setM(null);lok=wjOk('inv-'+uidU,S);setD(new Date().toISOString());status();clearTimeout(timer);timer=setTimeout(trySync,600)}
// entering: true while enter() is loading an account. S is still the blank EMPTY() then, so nothing may be uploaded
// (an upload in that window once replaced a customer's whole account with a blank one).
let entering=false;
async function trySync(){if(entering||!uidU||!dirty||syncing||!navigator.onLine)return;syncing=true;const ts=dirty,u=uidU;let pull=false;
 try{const r=await sb.from('inv_data').upsert({user_id:u,data:S,updated_at:ts}).select('updated_at').maybeSingle();
  if(!r.error&&dirty===ts&&u===uidU){setD(null);
   // The server stored something different from what was sent (it merged in records this phone did not have): load it.
   if(r.data&&r.data.updated_at&&!sameT(r.data.updated_at,ts))pull=true;else if(lok)setM(ts)}}catch(e){}
 if(pull)await pullServer(u);
 syncing=false;status();if(dirty&&dirty!==ts){clearTimeout(timer);timer=setTimeout(trySync,600)}else if(!dirty)archRun()}
async function pullServer(u){try{const r=await sb.from('inv_data').select('data,updated_at').eq('user_id',u).maybeSingle();
 if(r.error||!r.data||!r.data.data||u!==uidU||dirty)return;const pal=curPal();S=Object.assign(EMPTY(),r.data.data);S.set=S.set||{};S.set.pal=pal;
 lok=wjOk('inv-'+u,S);setM(lok?r.data.updated_at:null);render()}catch(e){}}
// ===== Archive: sales, refunds, receipts and stock-outs older than this month + the 3 before it move to inv_archive (one row per month) =====
// inv_data stays small. Reports load archived months when needed (cached on this phone in IndexedDB).
const ARK=['sales','refunds','rcpt','moves'],KEEPM=3;
let AC={},AM=null,AQ=new Set(),AF={},arRun=false,arDone=false,arMiss=false;
const arCut=()=>ymAdd(lday().slice(0,7),-KEEPM),ymOf=x=>String(x&&x.date||'').slice(0,7);
function H(k,M){const a=S[k]||[],hy=S.hy||[],ms=M?[M]:Object.keys(AC);let o=a,ids=null;
 for(const m of ms){const c=AC[m];if(!c||!c[k]||!c[k].length||hy.includes(m))continue;if(!ids)ids=new Set(a.map(x=>x.id));o=o.concat(c[k].filter(x=>!ids.has(x.id)))}return o}
let idbP=null;
function idb(){if(!idbP)idbP=new Promise((ok,no)=>{try{const r=indexedDB.open('inv-arch',1);r.onupgradeneeded=()=>r.result.createObjectStore('m');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}catch(e){no(e)}}).catch(()=>null);return idbP}
async function idbDo(mode,fn){const d=await idb();if(!d)return null;return new Promise(ok=>{try{const t=d.transaction('m',mode),r=fn(t.objectStore('m'));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>ok(null)}catch(e){ok(null)}})}
const idbGet=M=>idbDo('readonly',s=>s.get(uidU+'|'+M)),idbPut=(M,v)=>idbDo('readwrite',s=>s.put(v,uidU+'|'+M)),idbClear=()=>idbDo('readwrite',s=>s.clear());
function arReset(){AC={};AM=null;AQ=new Set();AF={};arDone=false;arMiss=false}
async function arIndex(){if(AM)return AM;if(!sb||!uidU||!navigator.onLine)return null;const u=uidU;
 try{const r=await sb.from('inv_archive').select('month,updated_at').eq('user_id',u);if(r.error||u!==uidU)return null;const o={};(r.data||[]).forEach(x=>o[x.month]=x.updated_at);AM=o;return AM}catch(e){return null}}
function arNeedView(){if(guest||!uidU)return;const ms=[0,-1,-2,-3,-4,-5].map(k=>ymAdd(month,k));for(let i=1;i<=+month.slice(5,7);i++)ms.push(month.slice(0,4)+'-'+String(i).padStart(2,'0'));
 if(rsOpen){const r=rsRange();ms.push(r.f.slice(0,7),r.t.slice(0,7))}arNeed(ms)}
function arNeed(ms){const cut=arCut(),hy=S.hy||[],now=Date.now();ms=[...new Set(ms)].filter(M=>M&&M<cut&&!(M in AC)&&!AQ.has(M)&&!hy.includes(M)&&!(AF[M]>now));if(!ms.length)return;
 const u=uidU;ms.forEach(M=>AQ.add(M));arLoad(ms).catch(()=>{}).finally(()=>{if(u!==uidU)return;ms.forEach(M=>{AQ.delete(M);if(!(M in AC))AF[M]=Date.now()+30000});arMiss=ms.some(M=>!(M in AC));render();status()})}
async function arLoad(ms){const u=uidU,got={};for(const M of ms){const c=await idbGet(M);if(c&&c.data)got[M]=c}
 const ix=await arIndex();if(u!==uidU)return;
 if(!ix){ms.forEach(M=>{if(got[M])AC[M]=got[M].data});return}
 const miss=ms.filter(M=>ix[M]&&(!got[M]||got[M].at!==ix[M]));
 if(miss.length){const r=await sb.from('inv_archive').select('month,data,updated_at').eq('user_id',u).in('month',miss);if(u!==uidU)return;
  if(!r.error)(r.data||[]).forEach(x=>{got[x.month]={at:x.updated_at,data:x.data||{}};idbPut(x.month,got[x.month])})}
 ms.forEach(M=>{if(M in AC)return;if(!ix[M])AC[M]={};else if(got[M]&&got[M].at===ix[M])AC[M]=got[M].data})}
// Move old months out of S. The archive row is saved first; records leave S only after the server confirms.
async function archRun(){if(entering||arRun||arDone||guest||!uidU||!sb||dirty||!navigator.onLine)return;arRun=true;const u=uidU;
 try{const cut=arCut(),ms=new Set((S.hy||[]).filter(M=>M<cut));ARK.forEach(k=>(S[k]||[]).forEach(x=>{const M=ymOf(x);if(/^\d{4}-\d{2}$/.test(M)&&M<cut)ms.add(M)}));
  for(const M of [...ms].sort()){
   const rep=(S.hy||[]).includes(M),mine={},data={};ARK.forEach(k=>{mine[k]=(S[k]||[]).filter(x=>ymOf(x)===M);data[k]=mine[k].slice()});
   if(!rep){const r=await sb.from('inv_archive').select('data').eq('user_id',u).eq('month',M).maybeSingle();if(r.error||u!==uidU)return;const old=(r.data&&r.data.data)||{};
    ARK.forEach(k=>{const ids=new Set(mine[k].map(x=>x.id));data[k]=(old[k]||[]).filter(x=>!ids.has(x.id)).concat(mine[k])})}
   const w=await sb.from('inv_archive').upsert({user_id:u,month:M,data,updated_at:new Date().toISOString()}).select('updated_at').single();
   if(w.error||!w.data||u!==uidU)return;
   AC[M]=data;if(AM)AM[M]=w.data.updated_at;idbPut(M,{at:w.data.updated_at,data});
   ARK.forEach(k=>{const ids=new Set(mine[k].map(x=>x.id));S[k]=(S[k]||[]).filter(x=>!ids.has(x.id))});
   if(S.hy){S.hy=S.hy.filter(x=>x!==M);if(!S.hy.length)delete S.hy}
   save()}
  arDone=true}catch(e){}finally{arRun=false}}
// Bring archived months back into S (to reset sales in them). They are archived again, replacing the old row, on the next sync.
async function arPull(ms){const cut=arCut();ms=[...new Set(ms)].filter(M=>M<cut&&!(S.hy||[]).includes(M));if(!ms.length)return true;
 if(guest||!uidU||!navigator.onLine)return false;const u=uidU;AM=null;const ix=await arIndex();if(!ix)return false;ms=ms.filter(M=>ix[M]);if(!ms.length)return true;
 let r;try{r=await sb.from('inv_archive').select('month,data').eq('user_id',u).in('month',ms)}catch(e){return false}if(r.error||u!==uidU||(r.data||[]).length!==ms.length)return false;
 r.data.forEach(x=>{const d=x.data||{};ARK.forEach(k=>{const ids=new Set((S[k]||[]).map(y=>y.id));S[k]=(S[k]||[]).concat((d[k]||[]).filter(y=>!ids.has(y.id)))});delete AC[x.month]});
 S.hy=(S.hy||[]).concat(ms);arDone=false;return true}
function regSW(){if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})}
async function start(){regSW();applyPal();
 const g0=new URLSearchParams(location.search).get('start');
 if(!ONLINE){document.body.classList.add('offl');if(g0==='guest')startGuest();else showLogin('');return}
 if(!window.supabase){showLogin('Could not load. Connect to the internet and reload the page.');return}
 // Own storage key: /pos is on the same address, and the two logins must not sign each other in or out.
 sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{storageKey:'inv-auth'}});
 sb.auth.onAuthStateChange((ev)=>{if(ev==='PASSWORD_RECOVERY'){recovering=true;showReset()}});
 if(/error(_code)?=/.test(location.hash)){history.replaceState(null,'',location.pathname);showLogin('That link has expired or was already used. Please ask for a new one.');return}
 if(location.search.includes('paid=1')){history.replaceState(null,'',location.pathname);try{fbq('track','Purchase',{value:PRICE,currency:'PHP'},{eventID:localStorage.getItem('inv-eid')||undefined})}catch(x){}showLogin('Thank you! Your payment is being confirmed. Please wait a minute, then log in with your email and password.');return}
 let ss=null;try{const r=await sb.auth.getSession();ss=r.data&&r.data.session}catch(e){}
 if(recovering)return;if(ss)return enter(ss.user);
 const last=rj('inv-last');if(last&&rj('inv-'+last.id)&&!navigator.onLine)return enter(last);
 const go=new URLSearchParams(location.search).get('start');
 if(go==='guest'||go==='signup'){history.replaceState(null,'',location.pathname);startGuest();if(go==='signup'){dClose();openPackage()}return}
 showLogin('')}
async function enter(u){entering=true;try{await enterLoad(u)}finally{entering=false}if(uidU){trySync();archRun()}}
async function enterLoad(u){guest=false;arReset();clearTimeout(promoT);uidU=u.id;S=EMPTY();const lc=rj('inv-'+uidU);let paid=null;
 try{const pr=await sb.from('profiles').select('inv_paid').eq('user_id',uidU).maybeSingle();if(!pr.error)paid=!!(pr.data&&pr.data.inv_paid)}catch(e){}
 if(paid===false){try{await sb.auth.signOut({scope:'local'})}catch(e){}uidU=null;showLogin('This account does not have the Inventory System yet. If you just paid, wait a minute and log in again. If not, sign up with the same email and password.');return}
 if(paid===null&&!lc){uidU=null;showLogin(navigator.onLine?DOWN:'Could not check your account. Connect to the internet and try again.');return}
 try{dirty=localStorage.getItem('inv-dirty-'+uidU)}catch(e){dirty=null}
 let row=null,err=false;
 let mk=null;try{mk=localStorage.getItem('inv-srv-'+uidU)}catch(e){}
 try{
  // Saved copy already matches the server? Ask only for the date, not the whole data.
  if(lc&&!dirty&&mk){const h=await sb.from('inv_data').select('updated_at').eq('user_id',uidU).maybeSingle();err=!!h.error;if(!err&&h.data&&sameT(h.data.updated_at,mk))row={data:lc,updated_at:h.data.updated_at}}
  if(!err&&!row){const r=await sb.from('inv_data').select('data,updated_at').eq('user_id',uidU).maybeSingle();err=!!r.error;row=r.data}
 }catch(e){err=true}
 let useLocal=false,src=lc;
 if(err){if(!lc){uidU=null;showLogin('Could not reach the server. Connect to the internet once to load your data.');return}useLocal=true}
 else if(row&&row.data)useLocal=!!(dirty&&lc&&new Date(dirty)>new Date(row.updated_at));
 else useLocal=!!lc;
 if(useLocal){S=Object.assign(S,src);if(!err&&!dirty)setD(new Date().toISOString())}
 else{S=Object.assign(S,row?row.data:{});if(dirty)setD(null)}
 S.set=S.set||{};S.set.pal=curPal();
 const wok=wjOk('inv-'+uidU,S);wj('inv-last',{id:u.id,email:u.email});
 if(!err){if(!useLocal&&row&&row.updated_at&&wok)setM(row.updated_at);else setM(null)}
 $('#login').style.display='none';$('#shell').style.display='';uEmail=u.email||'';render();status()}
let recovering=false;
let promoT=null,promoN=0;
function schedulePromo(){clearTimeout(promoT);if(guest&&ONLINE)promoT=setTimeout(()=>{if(!guest)return;const a=document.activeElement;if(document.querySelector('dialog[open]')||sOpen||(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName))){clearTimeout(promoT);promoT=setTimeout(()=>schedulePromo(),30000);return}promoN++;openPackage();schedulePromo()},(promoN>=2?30:promoN?15:8)*60000)}
const POLICY_VERSION='inv-2026-12-19';
function openPolicy(){$('#pol').showModal()}
function closePolicy(agree){$('#pol').close();if(agree){$('#sagree').checked=true;$('#sgo').disabled=false}}
function openPackage(){if(ONLINE)$('#pk').showModal()}
function closePackage(){$('#pk').close()}
async function doForgot(){const e=$('#fe').value.trim(),mm=$('#lmsg');if(!sb){mm.textContent='Not connected yet.';return}
 if(!e){mm.textContent='Enter your email first.';return}
 if(!navigator.onLine){mm.textContent='You need internet to do this.';return}
 mm.textContent='Sending…';
 try{await sb.auth.resetPasswordForEmail(e,{redirectTo:location.origin+location.pathname})}catch(x){}
 mm.textContent='If that email has an account, we have sent a link. Check your inbox and your spam folder.'}
function showReset(){$('#shell').style.display='none';$('#login').style.display='none';$('#reset').style.display=''}
async function doReset(){const p=$('#rp1').value,q=$('#rp2').value,mm=$('#rmsg');
 if(p.length<8){mm.textContent='Use at least 8 characters.';return}
 if(p!==q){mm.textContent='The two passwords do not match.';return}
 mm.textContent='Saving…';
 const r=await sb.auth.updateUser({password:p});
 if(r.error){mm.textContent=r.error.message||'Could not save. Please ask for a new link.';return}
 recovering=false;history.replaceState(null,'',location.pathname);$('#reset').style.display='none';
 const s=await sb.auth.getSession();if(s.data&&s.data.session)await enter(s.data.session.user);else showLogin('Password changed. Please log in.')}
// ===== Reset sales (owner passcode). Removes sales, refunds, receipts and closed shifts in a period; items, credit and expenses stay. =====
let rsOpen=false,rsP='day',rsD='',rsM='',rsConf=false,rsForgot=false,rsChg=false,rsTries=0,rsUntil=0;
async function pinHash(pin,salt){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+pin));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function pinStore(a){const salt=uid()+uid()+uid();S.set.pinS=salt;S.set.pinH=await pinHash(a,salt);save()}
function pinOk(a,b,mm){if(!/^\d{6}$/.test(a)){mm.textContent='The passcode must be exactly 6 digits.';return false}if(a!==b){mm.textContent='The two passcodes do not match.';return false}return true}
const addDay=(d,k)=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+k);return t.toISOString().slice(0,10)};
const fmtD=d=>new Date(d+'T00:00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'});
const shDate=x=>{const p=phParts(new Date(x.openTs));return p.year+'-'+p.month+'-'+p.day};
function rsRange(){const d=rsD||lday(),mo=rsM||lday().slice(0,7);if(rsP==='month')return{f:mo+'-01',t:mo+'-31',lab:mName(mo,1)};if(rsP==='week'){const f=addDay(d,-6);return{f,t:d,lab:fmtD(f)+' – '+fmtD(d)}}return{f:d,t:d,lab:fmtD(d)}}
function rsPick(){const r=rsRange(),inR=d=>!!d&&d>=r.f&&d<=r.t;return{r,sales:H('sales').filter(s=>inR(s.date)),refunds:H('refunds').filter(x=>inR(x.date)),rcpt:H('rcpt').filter(x=>inR(x.date)),shifts:(S.shifts||[]).filter(x=>x.closeTs&&inR(shDate(x)))}}
const pinIn=(id,ph,ac,ent)=>`<input id="${id}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="${ac}" placeholder="${ph}" aria-label="${ph}" style="margin-bottom:8px"${ent?` onkeydown="if(event.key==='Enter')${ent}"`:''}>`;
function resetCard(){const s=S.set,h='<h2>Reset sales</h2>',out='<div class="note" id="rsm" style="margin-top:8px"></div>',ghost='class="btn ghost"';
 if(!s.pinH)return `<div class="card">${h}<div class="note" style="margin-bottom:12px">Set a 6-digit owner passcode first. Only someone who knows it can reset sales. This does not delete utang. For that, open Credit (Utang).</div>${pinIn('rp_a','New 6-digit passcode','new-password')}${pinIn('rp_b','Repeat passcode','new-password',"pinSet()")}<button class="btn" onclick="pinSet()">Save passcode</button>${out}</div>`;
 if(rsForgot){if(guest||!uidU)return `<div class="card">${h}<div class="note" style="margin-bottom:12px">Guest mode has no account password. Your guest data and this passcode are erased when you leave the page.</div><button ${ghost} onclick="rsForgot=false;render()">Back</button></div>`;
  return `<div class="card">${h}<div class="note" style="margin-bottom:12px">Enter your account password to set a new owner passcode.</div><input id="rp_o" type="password" autocomplete="current-password" placeholder="Account password" style="margin-bottom:8px">${pinIn('rp_a','New 6-digit passcode','new-password')}${pinIn('rp_b','Repeat passcode','new-password',"pinRecover()")}<div class="row"><button class="btn" onclick="pinRecover()">Set new passcode</button><button ${ghost} onclick="rsForgot=false;render()">Cancel</button></div>${out}</div>`}
 if(!rsOpen)return `<div class="card">${h}<div class="note" style="margin-bottom:12px">Enter the owner passcode to reset sales for a day, the last 7 days or a month. This does not delete utang. For that, open Credit (Utang).</div>${pinIn('rp_u','Owner passcode','off',"rsUnlock()")}<button class="btn" onclick="rsUnlock()">Unlock</button><div class="note" style="margin-top:8px"><a href="#" onclick="rsForgot=true;render();return false" style="color:var(--ac)">Forgot passcode?</a></div>${out}</div>`;
 if(rsChg)return `<div class="card">${h}<div class="note" style="margin-bottom:12px">Choose a new 6-digit owner passcode.</div>${pinIn('rp_a','New 6-digit passcode','new-password')}${pinIn('rp_b','Repeat passcode','new-password',"pinSet()")}<div class="row"><button class="btn" onclick="pinSet()">Save passcode</button><button ${ghost} onclick="rsChg=false;render()">Cancel</button></div>${out}</div>`;
 const k=rsPick(),tot=k.sales.reduce((a,x)=>{return a+sAmt(x)},0),n=k.sales.length+k.refunds.length+k.rcpt.length+k.shifts.length;
 return `<div class="card" style="border-color:var(--bad)">${h}<div class="note" style="margin-bottom:12px">Items, expenses and what customers owe are not touched, and stock is not put back.</div>
 <div class="row"><select onchange="rsP=this.value;rsConf=false;render()">${[['day','One day'],['week','Last 7 days'],['month','One month']].map(o=>`<option value="${o[0]}" ${rsP===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>${rsP==='month'?`<input type="month" value="${rsM||lday().slice(0,7)}" onchange="rsM=this.value;rsConf=false;render()">`:`<input type="date" value="${rsD||lday()}" onchange="rsD=this.value;rsConf=false;render()">`}</div>
 <div class="li"><span>Period</span><b>${k.r.lab}</b></div><div class="li"><span>Sales</span><b>${k.sales.length} · ${m(tot)}</b></div><div class="li"><span>Refunds</span><b>${k.refunds.length}</b></div><div class="li"><span>Receipts</span><b>${k.rcpt.length}</b></div><div class="li"><span>Closed shifts</span><b>${k.shifts.length}</b></div>
 ${!n?'<div class="note" style="margin-top:10px">Nothing to remove in this period.</div>':''}
 ${rsConf?`<div class="neg" style="margin:12px 0 8px;font-weight:700">This removes ${n} record${n===1?'':'s'} for ${k.r.lab}. Are you sure?</div><div class="row"><button class="btn" style="background:var(--bad)" onclick="rsDo()">Yes, remove them</button><button ${ghost} onclick="rsConf=false;render()">Cancel</button></div>`
 :`<div class="row" style="margin-top:12px"><button class="btn" style="background:var(--bad)" ${n?'':'disabled'} onclick="rsConf=true;render()">Reset sales</button><button ${ghost} onclick="rsOpen=false;render()">Lock</button></div>`}
 <div class="note" style="margin-top:8px"><a href="#" onclick="rsChg=true;rsConf=false;render();return false" style="color:var(--ac)">Change passcode</a></div></div>`}
async function pinSet(){const a=$('#rp_a').value,b=$('#rp_b').value,mm=$('#rsm');if(S.set.pinH&&!rsOpen)return;if(!pinOk(a,b,mm))return;
 if(!window.crypto||!crypto.subtle){mm.textContent='This browser cannot save a passcode securely.';return}
 await pinStore(a);rsChg=false;render();msg('Owner passcode saved.')}
async function rsUnlock(){const mm=$('#rsm'),v=$('#rp_u').value;if(Date.now()<rsUntil){mm.textContent='Too many wrong tries. Wait a minute, then try again.';return}
 if(/^\d{6}$/.test(v)&&await pinHash(v,S.set.pinS)===S.set.pinH){rsOpen=true;rsTries=0;rsConf=false;render();return}
 rsTries++;if(rsTries>=5){rsUntil=Date.now()+60000;rsTries=0}$('#rp_u').value='';mm.textContent='Wrong passcode.'}
async function pinRecover(){const o=$('#rp_o').value,a=$('#rp_a').value,b=$('#rp_b').value,mm=$('#rsm');if(!o){mm.textContent='Enter your account password.';return}if(!pinOk(a,b,mm))return;
 if(!navigator.onLine){mm.textContent='You need internet to check your password.';return}mm.textContent='Checking…';
 let em=null;try{const w=await sb.auth.getUser();em=w.data&&w.data.user&&w.data.user.email}catch(e){}
 let c={error:1};try{if(em)c=await sb.auth.signInWithPassword({email:em,password:o})}catch(e){}
 if(c.error){mm.textContent='Your account password is not correct.';return}
 await pinStore(a);rsForgot=false;rsOpen=true;rsTries=0;render();msg('New owner passcode saved.')}
async function rsDo(){const rr=rsRange();if(!await arPull([rr.f.slice(0,7),rr.t.slice(0,7)])){msg('Connect to the internet to reset sales older than 3 months.');return}const k=rsPick(),ids=a=>new Set(a.map(x=>x.id)),A=ids(k.sales),B=ids(k.refunds),C=ids(k.rcpt),E=ids(k.shifts);undoS=JSON.stringify(S);
 S.sales=S.sales.filter(x=>!A.has(x.id));S.refunds=S.refunds.filter(x=>!B.has(x.id));S.rcpt=S.rcpt.filter(x=>!C.has(x.id));S.shifts=S.shifts.filter(x=>!E.has(x.id));
 rsConf=false;sLast=null;save();render();msg('Sales reset for '+k.r.lab+'.',1)}
function acctCard(){if(guest||!uidU)return '';return `<div class="card"><h2>Account</h2><div class="note" style="margin:-4px 0 8px">Change your password</div><input id="cp0" type="password" placeholder="Current password" autocomplete="current-password" style="margin-bottom:8px"><input id="cp1" type="password" placeholder="New password (8+ characters)" autocomplete="new-password" style="margin-bottom:8px"><input id="cp2" type="password" placeholder="Repeat new password" autocomplete="new-password" style="margin-bottom:8px"><button class="btn" onclick="doChange()">Change password</button><div class="note" id="cmsg" style="margin-top:8px"></div></div>`}
async function doChange(){const o=$('#cp0').value,p=$('#cp1').value,q=$('#cp2').value,mm=$('#cmsg');
 if(!o||p.length<8){mm.textContent='Enter your current password and a new one with at least 8 characters.';return}
 if(p!==q){mm.textContent='The two new passwords do not match.';return}
 if(!navigator.onLine){mm.textContent='You need internet to change your password.';return}
 mm.textContent='Saving…';
 const w=await sb.auth.getUser(),em=w.data&&w.data.user&&w.data.user.email;
 const c=await sb.auth.signInWithPassword({email:em,password:o});
 if(c.error){mm.textContent='Your current password is not correct.';return}
 const r=await sb.auth.updateUser({password:p});
 mm.textContent=r.error?(r.error.message||'Could not change the password.'):'Your password has been changed.';
 if(!r.error){$('#cp0').value='';$('#cp1').value='';$('#cp2').value=''}}
function fmtTs(t){const d=new Date(t);if(isNaN(d))return '';return d.toLocaleDateString('en-PH',{timeZone:'Asia/Manila',year:'numeric',month:'short',day:'numeric'})+', '+d.toLocaleTimeString('en-PH',{timeZone:'Asia/Manila',hour:'numeric',minute:'2-digit',second:'2-digit'})+' PHT'}
function fmtTm(t){const d=new Date(t);return isNaN(d)?'':d.toLocaleTimeString('en-PH',{timeZone:'Asia/Manila',hour:'numeric',minute:'2-digit'})}
// ===== Items, stock and selling units =====
// Item:   {id,name,cat,u,price,cost,qty,low,code,sup,loc,exp,wq,wp,units:[{id,n,q,price,code}]}. qty and cost are per one u (1 pc, 1 kg).
// Bundle: {id,name,cat,price,items:[{pid,q}],box}. It has no stock of its own: selling one takes its items out of stock.
// Sale line: {pid,n,qty,un,uq,amt,cost,use:{itemId:qty}}. n, amt and cost are kept as they were at the time of the sale.
const UN=['pc','pack','sachet','bottle','can','box','case','sack','tray','roll','kg','g','L','ml','m'],FR=['kg','g','L','ml','m'];
const n2=v=>+(+v||0).toFixed(2),n3=v=>+(+v||0).toFixed(3),qf=v=>n3(v).toLocaleString('en-PH',{maximumFractionDigits:3});
const gp=id=>S.products.find(x=>x.id===id),IT=()=>S.products.filter(p=>!p.items),isF=p=>FR.includes(p.u);
const unitOf=(p,k)=>k&&p&&(p.units||[]).find(x=>x.id===k)||null;
function sync(p){if(p.items)p.cost=+(p.items.reduce((a,i)=>{const c=gp(i.pid);return a+(c&&!c.items?(+c.cost||0)*i.q:0)},0)+(+p.box||0)).toFixed(4)}
function useOf(p,q){const o={};if(p.items)p.items.forEach(i=>{const c=gp(i.pid);if(c&&!c.items)o[c.id]=n3((o[c.id]||0)+q*i.q)});else o[p.id]=n3(q);return o}
function move(use,dir){Object.keys(use||{}).forEach(k=>{const v=gp(k);if(v)v.qty=n3((+v.qty||0)+dir*use[k])})}
// A cart line is {pid,k,qty}: k is the selling unit (pack, case), empty for one piece.
const lBase=l=>{const x=unitOf(gp(l.pid),l.k);return l.qty*(x?x.q:1)};
const lWh=l=>{const p=gp(l.pid);return !l.k&&p.wq>0&&p.wp>0&&l.qty>=p.wq};
const lPrice=l=>{const p=gp(l.pid),x=unitOf(p,l.k);return x?x.price:lWh(l)?p.wp:p.price};
const lAmt=l=>n2(lPrice(l)*l.qty);
const lName=l=>{const p=gp(l.pid),x=unitOf(p,l.k);return p.name+(x?' ('+x.n+' of '+qf(x.q)+')':'')};
function mkSale(l,date,ts,disc,o){const p=gp(l.pid),x=unitOf(p,l.k),q=lBase(l);sync(p);
 const s={id:uid(),date,ts,pid:p.id,n:lName(l),qty:l.qty,amt:n2(lAmt(l)-(disc||0)),cost:+((+p.cost||0)*q).toFixed(4),use:useOf(p,q),...o};
 if(x){s.un=x.n;s.uq=x.q}if(disc>0)s.disc=disc;move(s.use,-1);S.sales.push(s);return s}
const sName=s=>s.n||(gp(s.pid)||{}).name||'(deleted item)',sAmt=s=>+s.amt||0;
const stOf=p=>p.qty<=0?'out':p.low>0&&p.qty<=p.low?'low':'ok',stLab={ok:'In stock',low:'Low',out:'Out'};
const exDays=p=>p.exp?Math.round((new Date(p.exp+'T00:00:00Z')-new Date(lday()+'T00:00:00Z'))/864e5):null;
const expSoon=()=>IT().filter(p=>p.exp&&p.qty>0&&exDays(p)<=30).sort((a,b)=>a.exp.localeCompare(b.exp));
const stVal=()=>IT().reduce((a,p)=>a+Math.max(0,p.qty)*(+p.cost||0),0);
// The same UPC barcode can arrive as 12 digits or as 13 with a 0 in front, depending on the scanner.
const bcN=v=>{v=String(v||'').trim().toLowerCase();return /^0\d{12}$/.test(v)?v.slice(1):v};
const findCode=v=>{v=bcN(v);if(!v)return null;for(const p of S.products){if(p.code&&bcN(p.code)===v)return{pid:p.id,k:''};const u=(p.units||[]).find(x=>x.code&&bcN(x.code)===v);if(u)return{pid:p.id,k:u.id}}return null};
const findName=v=>{v=String(v||'').trim().toLowerCase();return v?IT().find(p=>p.name.toLowerCase()===v)||null:null};
const hit=(p,q)=>{q=bcN(q);return !q||[p.name,p.code,p.sup,p.loc,p.cat,...(p.units||[]).map(u=>u.code)].some(v=>v&&String(v).toLowerCase().includes(q))};
const CATS=['Snacks','Drinks','Canned & instant','Rice & basics','Soap & toiletries','Household'];
const catList=()=>Array.isArray(S.set.cats)?S.set.cats:CATS,pCat=p=>p.cat&&catList().includes(p.cat)?p.cat:'No category';

// ===== Stock received and stock out =====
// Receiving updates the average cost. c0/q0/c1 remember the cost before and after, so fixing the newest delivery also fixes the cost.
function recvStock(d){const p=gp(d.pid),x=unitOf(p,d.k),q=n3(d.qty*(x?x.q:1)),q0=Math.max(0,p.qty),c0=+p.cost||0,amt=n2(d.amt);
 const c1=amt>0?+((q0*c0+amt)/(q0+q)).toFixed(4):c0,b={id:uid(),date:d.date,ts:new Date().toISOString(),pid:p.id,name:p.name,u:p.u,qty:q,amt,q0,c0,c1};
 if(x)b.un=qf(d.qty)+' '+x.n;if(d.sup){b.sup=d.sup;p.sup=d.sup}if(d.exp)p.exp=p.exp&&p.qty>0&&p.exp<d.exp?p.exp:d.exp;
 p.cost=c1;p.qty=n3((+p.qty||0)+q);S.buys.push(b);return b}
function fixBuy(b,q,amt){const p=gp(b.pid);if(p){p.qty=n3(p.qty+q-b.qty);if(b.c1!=null&&Math.abs(p.cost-b.c1)<1e-6){p.cost=q>0&&amt>0?+((b.q0*b.c0+amt)/(b.q0+q)).toFixed(4):b.c0;b.c1=p.cost}}b.qty=q;b.amt=amt}
// Reasons with 1 are a loss and come out of profit. Moves, returns and count corrections do not.
const WHY=[['dmg','Damaged',1],['exp','Expired',1],['own','Used by the owner or store',1],['lost','Lost or stolen',1],['move','Moved to another branch',0],['ret','Returned to supplier',0],['count','Stock count correction',0]];
const whyOf=k=>WHY.find(w=>w[0]===k)||['','Stock out',0];
function logMove(p,q,why,note,date){S.moves.push({id:uid(),date:date||lday(),ts:new Date().toISOString(),pid:p.id,n:p.name,u:p.u,qty:n3(q),why,note:note||'',cost:+(Math.abs(q)*(+p.cost||0)).toFixed(2)})}

// ===== Customer credit (utang). S.led: k = sale | add (they owe more), pay | ref (they owe less). Kept in full, never archived. =====
const ledSign=x=>x.k==='sale'||x.k==='add'?1:-1;
const balOf=id=>n2(S.led.filter(x=>x.cid===id).reduce((a,x)=>a+ledSign(x)*x.amt,0));
function bals(){const o={};S.led.forEach(x=>o[x.cid]=(o[x.cid]||0)+ledSign(x)*x.amt);return o}
const owed=()=>n2(Object.values(bals()).reduce((a,b)=>a+Math.max(0,b),0));
const custBy=n=>{n=String(n||'').trim().toLowerCase();return n?S.cust.find(c=>c.name.toLowerCase()===n):null};
// Remove credit entries. Cash already collected in the open shift is kept on the shift, so the drawer count stays right.
function ledDrop(hit){const sh=curShift();if(sh){const c=n2(S.led.filter(x=>hit(x)&&x.k==='pay'&&x.pay==='cash'&&x.ts>=sh.openTs).reduce((a,x)=>a+x.amt,0));if(c)sh.colX=n2((sh.colX||0)+c)}S.led=S.led.filter(x=>!hit(x))}
function addLed(cid,k,amt,o){S.led.push({id:uid(),date:lday(),ts:new Date().toISOString(),cid,k,amt:n2(amt),...o})}

// ===== Selling =====
let sQ='',sCat='',sCart=[],sOpen=false,sMore=false,sCust='',sType='',sNote='',sDate='',sDK='none',sDV='',sDno='',sPay='cash',sPayNote='',sCash='',sDown='',sLast=null,sErr='';
const PAY=[['cash','Cash'],['gcash','GCash'],['paymaya','Maya'],['utang','Credit'],['other','Other']],payLbl=s=>s.pay==='other'?(s.payNote||'Other'):(PAY.find(p=>p[0]===(s.pay||'cash'))||PAY[0])[1];
const OT={pickup:'PICK-UP',deliver:'DELIVERY'};
// 5% is the Senior/PWD discount on basic necessities and prime commodities. The 20% one is for restaurants and medicine.
function discAmt(k,v,sub){if(k==='pwd')return n2(sub*.05);v=+v||0;if(k==='pct')return n2(sub*Math.min(Math.max(v,0),100)/100);if(k==='amt')return n2(Math.min(Math.max(v,0),sub));return 0}
const discName=(k,v)=>k==='pwd'?'Senior/PWD discount (5%)':k==='pct'&&v!=null?'Discount ('+(+v||0)+'%)':'Discount';
const sLines=()=>sCart.filter(l=>gp(l.pid)&&l.qty>0),sSub=()=>n2(sLines().reduce((a,l)=>a+lAmt(l),0)),sDisc=()=>discAmt(sDK,sDV,sSub()),sTot=()=>n2(sSub()-sDisc());
function sShort(){const u={};sLines().forEach(l=>{const o=useOf(gp(l.pid),lBase(l));Object.keys(o).forEach(k=>u[k]=(u[k]||0)+o[k])});return Object.keys(u).map(k=>({p:gp(k),need:n3(u[k])})).filter(x=>x.p&&x.need>x.p.qty)}
function sAdd(pid,k){sErr='';const x=sCart.find(l=>l.pid===pid&&(l.k||'')===(k||''));if(x)x.qty=n3(x.qty+1);else sCart.push({pid,k:k||'',qty:1});sLast=null;upSell()}
function sSetQ(i,q){const l=sCart[i];if(!l)return;q=!l.k&&isF(gp(l.pid))?n3(q):Math.floor(+q||0);if(q>0)l.qty=q;else sCart.splice(i,1);upSell()}
function sClear(){sCart=[];sCust='';sType='';sNote='';sDate='';sDK='none';sDV='';sDno='';sPay='cash';sPayNote='';sCash='';sDown='';sErr='';sMore=false}
function addSale(){const L=sLines();sErr='';const bad=t=>{sErr=t;upSell();const e=$('#serr');if(e)e.scrollIntoView({block:'nearest'})};if(!L.length)return;
 const tot=sTot(),sub=sSub(),disc=sDisc(),date=sDate||lday(),ts=new Date().toISOString(),oid=uid(),sh=sShort();
 if(S.set.strict&&sh.length)return bad('Not enough stock: '+sh.map(x=>x.p.name+' ('+qf(Math.max(0,x.p.qty))+' '+x.p.u+' left)').join(', ')+'.');
 let cash=null,down=0;if(sPay==='cash'&&sCash!==''){cash=+sCash;if(!(cash>=0))return bad('Cash received is not a valid amount.');if(cash<tot)return bad('Cash received is short by '+m(tot-cash)+'.')}
 let c=custBy(sCust);const cn=sCust.trim();if(sPay==='utang'){if(!cn)return bad('Type the name of the customer who will pay later.');down=n2(sDown);if(down<0||down>tot)return bad('“Paid now” must be between 0 and the total.');if(!c){c={id:uid(),name:cn,ph:''};S.cust.push(c)}}
 let left=disc;const made=L.map((l,i)=>{const a=lAmt(l),d=i===L.length-1?n2(left):sub?n2(disc*a/sub):0;left-=d;const o={oid,pay:sPay};
  if(cn)o.cust=cn;if(c)o.cid=c.id;if(sType)o.ot=sType;if(sNote.trim())o.note=sNote.trim();if(sPay==='other')o.payNote=sPayNote.trim();if(disc>0)o.dk=sDK;if(sDK==='pwd'&&sDno.trim())o.dno=sDno.trim();if(cash!=null&&!i){o.cash=cash;o.chg=n2(cash-tot)}
  return mkSale(l,date,ts,d,o)});
 if(sPay==='utang'){addLed(c.id,'sale',tot,{oid,date});if(down>0)addLed(c.id,'pay',down,{oid,date,pay:'cash'})}
 const r=S.set.autoRc?rcMake(made):null;month=date.slice(0,7);sLast={oid,tot,chg:cash!=null?n2(cash-tot):null,cust:sPay==='utang'?c.name:'',bal:sPay==='utang'?balOf(c.id):0,no:r&&r.no};
 sClear();sOpen=false;save();render();scrollTo(0,0);if(r&&S.set.autoPrint&&S.set.btName&&btOk())btPrintR(r,false,S.set.kOn?'both':'rc')}
function orders(ym){const G={};H('sales',ym||month).filter(s=>ym?s.date.startsWith(ym):inM(s.date)).forEach(s=>{const k=s.oid||s.id;(G[k]=G[k]||{k,date:s.date,ts:s.ts||'',L:[]}).L.push(s)});return Object.values(G).sort((a,b)=>b.date.localeCompare(a.date)||b.ts.localeCompare(a.ts))}
function orderBy(k){const L=S.sales.filter(s=>(s.oid||s.id)===k);if(L.length)return{k,date:L[0].date,ts:L[0].ts||'',L};return orders().find(o=>o.k===k)}
const oTot=o=>n2(o.L.reduce((a,s)=>a+sAmt(s),0)),rfDone=sid=>H('refunds').filter(r=>r.sid===sid).reduce((a,r)=>a+r.qty,0);
const rcOf=o=>H('rcpt').find(r=>r.kind!=='rf'&&r.sids&&o.L.some(x=>r.sids.includes(x.id)));
function rcMake(L){const f=L[0],d=new Date(f.ts||Date.now()),ph=phParts(isNaN(d)?new Date():d),disc=n2(L.reduce((a,s)=>a+(s.disc||0),0)),tot=n2(L.reduce((a,s)=>a+sAmt(s),0));S.rno=(S.rno||0)+1;
 const r={id:uid(),no:'R-'+String(S.rno).padStart(6,'0'),date:f.date,time:ph.hour+':'+ph.minute+':'+ph.second,cust:f.cust||'',msg:S.set.rmsg||'Thank you!',items:L.map(s=>({n:sName(s),q:s.qty,a:n2(sAmt(s)+(s.disc||0))})),total:tot,sids:L.map(s=>s.id)};
 if(disc>0){r.sub=n2(tot+disc);r.disc=disc;r.dk=f.dk;if(f.dno)r.dno=f.dno}if(f.cash!=null){r.cash=f.cash;r.chg=f.chg}if(f.ot)r.ot=f.ot;if(f.note)r.note=f.note;
 if(f.pay&&f.pay!=='cash')r.pay=payLbl(f);if(f.pay==='utang'){const dn=S.led.find(x=>x.oid===f.oid&&x.k==='pay');r.down=dn?dn.amt:0;r.due=n2(tot-r.down)}
 S.rcpt=[r].concat(S.rcpt||[]);return r}
function rfSlip(L,orig){const f=L[0],ph=phParts();let no;if(orig)no=orig.no;else{S.rfno=(S.rfno||0)+1;no='RF-'+String(S.rfno).padStart(6,'0')}
 const r={id:uid(),kind:'rf',no,date:f.date,time:ph.hour+':'+ph.minute+':'+ph.second,cust:f.cust||'',msg:S.set.rmsg||'Thank you!',items:L.map(x=>({n:x.n,q:x.qty,a:x.amt})),total:n2(L.reduce((a,x)=>a+x.amt,0)),rids:L.map(x=>x.id)};if(orig)r.ref=orig.no;if(f.reason)r.reason=f.reason;S.rcpt=[r].concat(S.rcpt||[]);return r}
// Is this credit order still in the utang list? No once the owner has deleted that utang.
const utOn=o=>S.led.some(x=>x.k==='sale'&&(x.oid||'')===(o.L[0].oid||o.k));
// Q: {saleId: qty}. back=false keeps the goods out of stock (they came back damaged), so their cost stays as a cost.
function doRefund(o,Q,reason,back){const ts=new Date().toISOString(),out=[];let ut=0;
 o.L.forEach(s=>{const left=n3(s.qty-rfDone(s.id)),q=Math.min(+Q[s.id]||0,left);if(!(q>0))return;const a=n2(sAmt(s)/s.qty*q),use={};if(back)Object.keys(s.use||{}).forEach(k=>use[k]=n3(s.use[k]*q/s.qty));
  const r={id:uid(),date:lday(),ts,pid:s.pid,n:sName(s),qty:q,uq:s.uq||1,amt:a,use,cost:back?+((s.cost||0)*q/s.qty).toFixed(4):0,reason,sid:s.id,oid:o.k};if(s.cust)r.cust=s.cust;if(s.pay==='utang'){r.ut=1;ut+=a}move(use,1);out.push(r)});
 if(!out.length)return null;if(ut>0&&o.L[0].cid&&utOn(o))addLed(o.L[0].cid,'ref',ut,{oid:o.k});S.refunds=out.concat(S.refunds);return rfSlip(out,rcOf(o))}

// ===== Shift. Non-cash and credit sales are worked out from the sales, so only the drawer has to be counted. =====
let shClose=false;
const curShift=()=>{const a=S.shifts||[];return a.length&&!a[0].closeTs?a[0]:null};
function shTot(o,c){const end=c||new Date().toISOString(),inn=x=>x.ts&&x.ts>=o&&x.ts<=end;let g=0,rf=0,nc=0,col=+((S.shifts||[]).find(x=>x.openTs===o)||{}).colX||0;const os=new Set();
 S.sales.forEach(s=>{if(!inn(s))return;g+=sAmt(s);os.add(s.oid||s.id);if((s.pay||'cash')!=='cash')nc+=sAmt(s)});S.refunds.forEach(x=>{if(!inn(x))return;rf+=x.amt;if(x.ut)nc-=x.amt});
 S.led.forEach(x=>{if(x.k==='pay'&&x.pay==='cash'&&inn(x))col+=x.amt});return{g:n2(g),rf:n2(rf),net:n2(g-rf),nc:n2(nc),col:n2(col),n:os.size}}
function openShift(){const v=$('#sc0').value;if(v===''||+v<0){msg('Type your opening cash. Use 0 if the drawer is empty.');return}S.shifts=[{id:uid(),openTs:new Date().toISOString(),openCash:+v}].concat(S.shifts||[]).slice(0,100);save();render()}
function closeShift(){const sh=curShift(),v=$('#sc1').value;if(!sh)return;if(v===''||+v<0){msg('Type the cash you counted.');return}const end=new Date().toISOString(),t=shTot(sh.openTs,end),nc=n2($('#sc2').value);
 Object.assign(sh,{closeTs:end,counted:+v,nonCash:nc,credit:t.col,gross:t.g,refunds:t.rf,net:t.net,count:t.n});sh.expected=n2(sh.openCash+t.net-nc+t.col);sh.diff=n2(sh.counted-sh.expected);shClose=false;save();render();shView(sh.id)}
const shWord=d=>d===0?'Balanced':d>0?'Over':'Short';

// ===== Totals =====
const inM=d=>String(d||'').startsWith(month);
function calc(){const per={},P=(id,n)=>per[id]||(per[id]={id,n,u:0,r:0,c:0});let rev=0,cogs=0,disc=0;const os=new Set();
 H('sales',month).forEach(s=>{if(!inM(s.date))return;const a=sAmt(s),c=+s.cost||0,x=P(s.pid,(gp(s.pid)||{}).name||sName(s));x.u+=s.qty*(s.uq||1);x.r+=a;x.c+=c;rev+=a;cogs+=c;disc+=s.disc||0;os.add(s.oid||s.id)});
 const sold=rev;let refunds=0,loss=0;H('refunds',month).forEach(r=>{if(!inM(r.date))return;const x=P(r.pid,r.n),c=+r.cost||0;x.u-=r.qty*(r.uq||1);x.r-=r.amt;x.c-=c;refunds+=r.amt;cogs-=c});rev-=refunds;
 H('moves',month).forEach(x=>{if(inM(x.date)&&whyOf(x.why)[2])loss+=x.cost});
 const ops=S.expenses.filter(e=>inM(e.date)).reduce((a,e)=>a+e.amt,0),rent=S.set.rentOn?+S.set.rent||0:0,staff=S.set.staffOn?S.staff.reduce((a,x)=>a+x.pay,0):0,gross=rev-cogs,buys=S.buys.filter(b=>inM(b.date)).reduce((a,b)=>a+b.amt,0);
 return{rev,cogs,gross,loss,ops,rent,staff,net:gross-loss-ops-rent-staff,per:Object.values(per),refunds,soldTotal:sold,disc,buys,n:os.size}}
function daily(){const n=new Date(+month.slice(0,4),+month.slice(5,7),0).getDate(),r=Array(n).fill(0),g=Array(n).fill(0),c=Array(n).fill(0);
 H('sales',month).forEach(s=>{if(!inM(s.date))return;const d=+s.date.slice(8,10)-1;r[d]+=sAmt(s);g[d]+=sAmt(s)-(s.cost||0);c[d]++});H('refunds',month).forEach(x=>{if(!inM(x.date))return;const d=+x.date.slice(8,10)-1;r[d]-=x.amt;g[d]-=x.amt-(x.cost||0)});
 return{n,r,g,c,last:month===lday().slice(0,7)?+lday().slice(8,10)-1:n-1,has:c.some(Boolean)||r.some(Boolean)}}
// ===== Receipts, packing slips and printing =====
function rcHTML(r){const b=S.brand||{},z=rcLz(308);return `<div id="rcp">${b.logo?`<img src="${b.logo}" alt="" style="max-height:${z[0]}px;max-width:${z[1]}px${z[2]>1?';min-height:'+Math.min(z[0],80)+'px;object-fit:contain':''}">`:''}${S.set.rcNoName?'':`<div class="c"><b style="font-size:16px">${esc(rcTitle())}</b></div>`}${(S.set.rcHead||'').split('\n').filter(l=>l.trim()).map(l=>`<div class="c" style="font-size:12px">${esc(l)}</div>`).join('')}<div class="c">${r.no}</div><div class="c">${r.date} ${r.time}</div>${r.ot?`<div class="c"><b>${OT[r.ot]||''}</b></div>`:''}${r.kind==='rf'?`<div class="c"><b style="font-size:15px">REFUND</b></div>${r.ref&&r.ref!==r.no?`<div class="c">For receipt ${r.ref}</div>`:''}${r.reason?`<div class="c">Reason: ${esc(r.reason)}</div>`:''}`:''}${r.cust?`<div class="c">Customer: ${esc(r.cust)}</div>`:''}<hr>${r.items.map(i=>`<div class="r"><span>${esc(i.n)} × ${qf(i.q)}</span><span>${m(i.a)}</span></div>`).join('')}<hr>${r.disc?`<div class="r"><span>Subtotal</span><span>${m(r.sub)}</span></div>${r.disc?`<div class="r"><span>${discName(r.dk)}</span><span>−${m(r.disc)}</span></div>`:''}${r.dno?`<div class="r"><span>Senior/PWD ID</span><span>${esc(r.dno)}</span></div>`:''}`:''}<div class="r"><b>${r.kind==='rf'?'TOTAL REFUND':'TOTAL'}</b><b>${m(r.total)}</b></div>${r.cash!=null?`<div class="r"><span>Cash</span><span>${m(r.cash)}</span></div><div class="r"><b>Change</b><b>${m(r.chg)}</b></div>`:''}${r.pay?`<div class="r"><span>Payment</span><span>${esc(r.pay)}</span></div>`:''}${r.due!=null?`${r.down?`<div class="r"><span>Paid now</span><span>${m(r.down)}</span></div>`:''}<div class="r"><b>To pay later</b><b>${m(r.due)}</b></div>`:''}<hr><div class="c">${esc(r.msg||'').replace(/\n/g,'<br>')}</div><div class="c" style="font-size:11px;color:#666;margin-top:6px">This is a simple receipt, not an official receipt.</div></div>`}
const kLbl=r=>OT[r.ot]||'';
function kHTML(r){return `<div id="rcp" style="font-size:17px"><div class="c"><b style="font-size:15px;letter-spacing:2px">PACKING SLIP</b></div><div class="c"><b style="font-size:26px">${r.no}</b></div><div class="c">${r.date} ${r.time}</div>${kLbl(r)?`<div class="c"><b style="font-size:20px">${kLbl(r)}</b></div>`:''}${r.cust?`<div class="c">For: <b>${esc(r.cust)}</b></div>`:''}<hr>${r.items.map(i=>`<div style="font-size:17px;font-weight:700;margin:6px 0">☐ ${qf(i.q)} × ${esc(i.n)}</div>`).join('')}${r.note?`<hr><div style="font-size:17px"><b>Note:</b> ${esc(r.note)}</div>`:''}<hr></div>`}
function kWrap(x,s,mw){const w=String(s).split(/\s+/),L=[];let c='';w.forEach(t=>{const n=c?c+' '+t:t;if(x.measureText(n).width>mw&&c){L.push(c);c=t}else c=n});if(c)L.push(c);return L}
function kDraw(x,W,r){let y=26;const t=(s,sz,bold)=>{x.font=(bold?'bold ':'')+sz+'px sans-serif';x.fillStyle='#000';x.textAlign='center';x.fillText(s,W/2,y);y+=sz+8};
 const dash=()=>{y+=2;x.fillStyle='#000';for(let i=16;i<W-16;i+=8)x.fillRect(i,y,5,2);y+=16};
 t('PACKING SLIP',15,true);t(r.no,28,true);t(r.date+' '+r.time,14);if(kLbl(r))t(kLbl(r),22,true);if(r.cust)t('For: '+r.cust,16,true);dash();
 r.items.forEach(i=>{x.font='bold 22px sans-serif';x.fillStyle='#000';x.textAlign='left';kWrap(x,'[ ] '+qf(i.q)+' × '+i.n,W-32).forEach((ln,k)=>{x.fillText(k?'   '+ln:ln,16,y+6);y+=30})});
 if(r.note){dash();x.font='bold 17px sans-serif';x.textAlign='left';kWrap(x,'Note: '+r.note,W-32).forEach(ln=>{x.fillText(ln,16,y+4);y+=24})}
 dash();return y+6}
function rcLz(W){const z=S.set.rcLogo||'s';return z==='l'?[150,W-40,9]:z==='m'?[100,Math.min(240,W-40),9]:[60,200,1]}
function rcTitle(){const b=S.brand||{};return (S.set.rcName||'').trim()||b.name||'Receipt'}
function rcDraw(x,W,r,im,fmt){const b=S.brand||{};let y=24;x.textAlign='center';x.fillStyle='#111';
 if(im){const z=rcLz(W),k=Math.min(z[0]/im.height,z[1]/im.width,z[2]),w=im.width*k,hh=im.height*k;x.drawImage(im,(W-w)/2,y,w,hh);y+=hh+14}
 const t=(s,sz,bold,col)=>{x.font=(bold?'bold ':'')+sz+'px sans-serif';x.fillStyle=col||'#111';x.textAlign='center';x.fillText(s,W/2,y);y+=sz+7};
 const tw=(s,sz,bold)=>{String(s||'').split('\n').forEach(l=>{if(!l.trim())return;x.font=(bold?'bold ':'')+sz+'px sans-serif';kWrap(x,l,W-40).forEach(q=>t(q,sz,bold))})};
 if(!S.set.rcNoName)t(rcTitle(),20,true);tw(S.set.rcHead,13);t(r.no,14);t(r.date+' '+r.time,14);if(r.ot)t(OT[r.ot]||'',15,true);if(r.kind==='rf'){t('REFUND',16,true);if(r.ref&&r.ref!==r.no)t('For receipt '+r.ref,14);if(r.reason)t('Reason: '+r.reason,13)}if(r.cust)t('Customer: '+r.cust,14);
 const dash=()=>{y+=2;x.fillStyle='#999';for(let i=20;i<W-20;i+=8)x.fillRect(i,y,4,1);y+=14};dash();
 r.items.forEach(i=>{x.font='14px sans-serif';x.fillStyle='#111';x.textAlign='left';let n=i.n+' × '+qf(i.q);const a=fmt(i.a),room=W-40-x.measureText(a).width-12;while(n.length>3&&x.measureText(n).width>room)n=n.slice(0,-2);x.fillText(n,20,y);x.textAlign='right';x.fillText(a,W-20,y);y+=22});
 dash();if(r.disc){const row=(a,b)=>{x.font='14px sans-serif';x.fillStyle='#111';x.textAlign='left';x.fillText(a,20,y);x.textAlign='right';x.fillText(b,W-20,y);y+=22};row('Subtotal',fmt(r.sub));if(r.disc)row(discName(r.dk),'−'+fmt(r.disc));if(r.dno)row('Senior/PWD ID',r.dno);}x.font='bold 16px sans-serif';x.fillStyle='#111';x.textAlign='left';x.fillText(r.kind==='rf'?'TOTAL REFUND':'TOTAL',20,y);x.textAlign='right';x.fillText(fmt(r.total),W-20,y);y+=r.cash!=null?24:12;if(r.cash!=null){const row=(a,b,bd)=>{x.font=(bd?'bold ':'')+'14px sans-serif';x.fillStyle='#111';x.textAlign='left';x.fillText(a,20,y);x.textAlign='right';x.fillText(b,W-20,y);y+=22};row('Cash',fmt(r.cash));row('Change',fmt(r.chg),1);y-=10}
 if(r.pay){y+=r.cash!=null?10:12;const row=(a,b,bd)=>{x.font=(bd?'bold ':'')+'14px sans-serif';x.fillStyle='#111';x.textAlign='left';x.fillText(a,20,y);x.textAlign='right';x.fillText(b,W-20,y);y+=22};row('Payment',r.pay);if(r.due!=null){if(r.down)row('Paid now',fmt(r.down));row('To pay later',fmt(r.due),1)}y-=10}dash();
 tw(r.msg||'',14);t('This is a simple receipt, not an official receipt.',11,false,'#666');return y+10}
function rcImage(id){const r=H('rcpt').find(x=>x.id===id);if(!r)return;const b=S.brand||{},W=380,sc=2;
 const go=im=>{const probe=document.createElement('canvas').getContext('2d'),H=Math.ceil(rcDraw(probe,W,r,im,m));
  const c=document.createElement('canvas');c.width=W*sc;c.height=H*sc;const x=c.getContext('2d');x.scale(sc,sc);x.fillStyle='#fff';x.fillRect(0,0,W,H);rcDraw(x,W,r,im,m);
  c.toBlob(bl=>{const f=new File([bl],r.no+'.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:'Receipt '+r.no}).catch(()=>{})}else{const a=document.createElement('a');a.href=URL.createObjectURL(bl);a.download=r.no+'.png';a.click()}})};
 if(b.logo){const im=new Image();im.onload=()=>go(im);im.onerror=()=>go(null);im.src=b.logo}else go(null)}
function rcSetCard(){return `<div class="card"><h2>Receipts</h2><label class="t"><input type="checkbox" ${S.set.autoRc?'checked':''} onchange="S.set.autoRc=this.checked;save();render()"> Make a receipt automatically for every sale</label><div class="note" style="margin:-4px 0 8px">${S.set.autoRc?'On: every sale gets a receipt you can print or share.':'Off: make a receipt only when a customer asks. Open the sale, then press Make receipt.'}</div><h3 style="margin:14px 0 6px;font-size:15px">Receipt design</h3>
 <div class="k">Logo size${(S.brand||{}).logo?'':' <span class="note">(add a logo in Business profile)</span>'}</div><select aria-label="Logo size" onchange="S.set.rcLogo=this.value;save();render()" style="margin-bottom:8px">${[['s','Small'],['m','Medium'],['l','Large (full width)']].map(o=>`<option value="${o[0]}" ${(S.set.rcLogo||'s')===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>
 <label class="t"><input type="checkbox" ${S.set.rcNoName?'':'checked'} onchange="S.set.rcNoName=!this.checked;save();render()"> Show the store name under the logo</label>
 ${S.set.rcNoName?'':`<input aria-label="Store name on receipts" value="${esc(S.set.rcName||'')}" placeholder="Store name on receipts (blank = ${esc((S.brand||{}).name||'Receipt')})" onchange="S.set.rcName=this.value;save();render()" style="margin-bottom:8px">`}
 <div class="k">Lines under the name (address, phone, Facebook page, one per line)</div><textarea aria-label="Receipt header lines" rows="3" placeholder="e.g. 123 Rizal St., Quezon City&#10;0917 123 4567&#10;fb.com/yourshop" onchange="S.set.rcHead=this.value.split('\\n').slice(0,6).join('\\n');save();render()" style="margin-bottom:8px;width:100%;font:inherit">${esc(S.set.rcHead||'')}</textarea>
 <div class="k">Message at the bottom</div><textarea aria-label="Receipt message" rows="2" placeholder="Message at the bottom of receipts" onchange="S.set.rmsg=this.value;save();render()" style="margin-bottom:8px;width:100%;font:inherit">${esc(S.set.rmsg||'Thank you!')}</textarea>
 <label class="t"><input type="checkbox" ${S.set.rcBig?'checked':''} onchange="S.set.rcBig=this.checked;save();render()"> Bigger text on printed receipts</label>
 <div class="k" style="margin-top:6px">Preview</div><div id="rcpvw" style="margin-bottom:6px">${rcPrevH()}</div><div class="note" style="margin-bottom:8px">New receipts use these settings. The line "This is a simple receipt, not an official receipt." always stays, because only BIR-registered receipts can be official.</div></div><div class="card">${prnSet()}</div>`}
function rcPrevH(){const ph=phParts();return rcHTML({no:'R-000001',date:ph.year+'-'+ph.month+'-'+ph.day,time:ph.hour+':'+ph.minute,items:[{n:'Sardines 155g',q:2,a:48}],total:48,msg:(S.set&&S.set.rmsg)||'Thank you!'}).replace('id="rcp"','id="rcpv" class="rcpv"')}
function prnSet(){const w=S.set.paper==='80'?'80':'58';return `<h2 style="margin-bottom:12px">Bluetooth receipt printer</h2>
 <select aria-label="Paper width" onchange="S.set.paper=this.value;save()" style="margin-bottom:8px"><option value="58" ${w==='58'?'selected':''}>58 mm paper (small printer)</option><option value="80" ${w==='80'?'selected':''}>80 mm paper (wide printer)</option></select>
 ${btOk()?`<div class="li" style="align-items:center;gap:8px"><span>${S.set.btName?'Printer: <b>'+esc(S.set.btName)+'</b><br>'+btStat():'No printer connected yet'}</span><span style="display:flex;gap:6px;flex:0 0 auto"><button class="btn" style="width:auto;padding:6px 12px" onclick="btTest(${S.set.btName?'false':'true'})">${S.set.btName?'Print test':'Connect printer'}</button>${S.set.btName?`<button class="btn" style="width:auto;padding:6px 12px;background:transparent;color:var(--ac);border:1px solid var(--ac)" onclick="btTest(true)">Change</button>`:''}</span></div>
 <label class="t" style="margin-top:8px"><input type="checkbox" ${S.set.autoPrint?'checked':''} onchange="S.set.autoPrint=this.checked;save();render()"> Print automatically after each sale (needs automatic receipt on)</label>
 <label class="t"><input type="checkbox" ${S.set.kOn?'checked':''} onchange="S.set.kOn=this.checked;save();render()"> Also print a packing slip after the receipt (items to prepare, no prices)</label>
 <div class="note">Turn on the printer and Bluetooth first. Tap Connect printer and choose it from the list. Works in Chrome on Android and on computers.${isAndroid()?' If your printer is not in the list, install the free RawBT app, pair the printer there, then use Print with RawBT app on the receipt.':''}</div>`
 :`<div class="note">Direct Bluetooth printing needs Chrome on Android or a computer. On iPhone or iPad, use Save or share picture on the receipt and open it in your printer's app.</div>`}`}
let btDev=null,btCh=null,btBusy=false,btWait=false;
function btStat(){const on=btDev&&btDev.gatt.connected;return btWait?'<span class="note">Connecting…</span>':on?'<span class="note" style="color:var(--ok);font-weight:600">Connected, ready to print</span>':'<span class="note">Not connected right now. It connects again on its own when you print. Tap Print test to check.</span>'}
function btRe(){if(tab==='set')render()}
const BTS=['000018f0-0000-1000-8000-00805f9b34fb','e7810a71-73ae-499d-8c15-faa9aef0c3f2','49535343-fe7d-4ae5-8fa9-9fafd205e455','0000ff00-0000-1000-8000-00805f9b34fb','0000ffe0-0000-1000-8000-00805f9b34fb','0000fee7-0000-1000-8000-00805f9b34fb','0000ae30-0000-1000-8000-00805f9b34fb','0000af30-0000-1000-8000-00805f9b34fb','0000ae00-0000-1000-8000-00805f9b34fb','0000ff80-0000-1000-8000-00805f9b34fb','0000fff0-0000-1000-8000-00805f9b34fb'];
const btOk=()=>!!(navigator.bluetooth&&window.isSecureContext),isAndroid=()=>/Android/i.test(navigator.userAgent);
async function btFind(dev){const g=dev.gatt.connected?dev.gatt:await dev.gatt.connect();const sv=await g.getPrimaryServices(),rk=u=>{const i=BTS.indexOf(u);return i<0?99:i};sv.sort((a,b)=>rk(a.uuid)-rk(b.uuid));
 for(const sr of sv){let cs=[];try{cs=await sr.getCharacteristics()}catch(e){continue}const c=cs.find(c=>c.properties.write||c.properties.writeWithoutResponse);if(c)return c}throw new Error('nochar')}
async function btConnect(pick){if(!pick&&btCh&&btDev&&btDev.gatt.connected)return btCh;
 if(!pick&&!btDev&&S.set.btId&&navigator.bluetooth.getDevices){try{btDev=(await navigator.bluetooth.getDevices()).find(d=>d.id===S.set.btId)||null}catch(e){}}
 if(pick||!btDev){btCh=null;btDev=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:BTS});btDev.addEventListener('gattserverdisconnected',()=>{btCh=null;btRe()})}
 btCh=await btFind(btDev);S.set.btId=btDev.id;S.set.btName=btDev.name||'Printer';save();return btCh}
function escBytes(r,im,dr){dr=dr||rcDraw;const w80=S.set.paper==='80',big=S.set.rcBig&&dr===rcDraw,D=w80?576:384,W=w80?(big?310:380):(big?260:320),k=D/W;
 const H=Math.ceil(dr(document.createElement('canvas').getContext('2d'),W,r,im,m)*k);
 const c=document.createElement('canvas');c.width=D;c.height=H;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,D,H);x.scale(k,k);dr(x,W,r,im,m);
 const px=x.getImageData(0,0,D,H).data,bw=D/8,out=[0x1b,0x40];
 for(let y0=0;y0<H;y0+=128){const h=Math.min(128,H-y0);out.push(0x1d,0x76,0x30,0,bw&255,bw>>8,h&255,h>>8);
  for(let y=y0;y<y0+h;y++)for(let b=0;b<bw;b++){let v=0;for(let i=0;i<8;i++){const q=(y*D+b*8+i)*4;if(px[q]*.3+px[q+1]*.59+px[q+2]*.11<175)v|=128>>i}out.push(v)}}
 out.push(0x1b,0x64,4);return new Uint8Array(out)}
function rcBytes(r,dr){return new Promise(res=>{const b=S.brand||{},go=im=>{try{res(escBytes(r,im,dr))}catch(e){res(escBytes(r,null,dr))}};if(dr){go(null);return}
 if(b.logo){const im=new Image();im.crossOrigin='anonymous';im.onload=()=>go(im);im.onerror=()=>go(null);im.src=b.logo}else go(null)})}
async function btSend(ch,d){const wr=!!ch.properties.write;let n=180;
 for(let i=0;i<d.length;){const part=d.slice(i,i+n);
  try{if(wr)await(ch.writeValueWithResponse?ch.writeValueWithResponse(part):ch.writeValue(part));else await(ch.writeValueWithoutResponse?ch.writeValueWithoutResponse(part):ch.writeValue(part));i+=part.length}
  catch(e){if(n>20){n=20;continue}throw e}
  if(!wr)await new Promise(z=>setTimeout(z,10))}}
async function jobBytes(r,mode){const k=()=>rcBytes(r,kDraw);if(mode==='k')return k();const a=await rcBytes(r);if(mode!=='both')return a;const b=await k(),c=new Uint8Array(a.length+b.length);c.set(a);c.set(b,a.length);return c}
async function btPrintR(r,pick,mode){if(!btOk()){msg('Bluetooth printing needs Chrome on Android or a computer. Use Save or share picture instead.');return}if(btBusy)return;btBusy=true;btWait=true;btRe();msg('Connecting to the printer…');
 try{const ch=await btConnect(pick);btWait=false;btRe();msg('Connected to '+S.set.btName+'. Printing…');const d=await jobBytes(r,mode||'rc');await btSend(ch,d);msg('Printed on '+S.set.btName+'. If nothing came out, check the paper and that the printer is on.')}
 catch(e){btCh=null;const n=e&&e.name;msg(n==='NotFoundError'?'No printer chosen.':e&&e.message==='nochar'?'This printer cannot be reached from the browser.'+(isAndroid()?' Use Print with RawBT app instead.':''):'Could not print. Check that the printer is on and close by, then try again.')}
 finally{btBusy=false;btWait=false;btRe()}}
function btPrint(id,mode){const r=H('rcpt').find(x=>x.id===id);if(r)btPrintR(r,false,mode)}
function btTest(pick){const ph=phParts();btPrintR({no:'TEST PRINT',date:ph.year+'-'+ph.month+'-'+ph.day,time:ph.hour+':'+ph.minute,items:[{n:'Sample item',q:1,a:0}],total:0,msg:'Your printer is working!'},pick)}
async function rawbtPrint(id,mode){const r=H('rcpt').find(x=>x.id===id);if(!r)return;const d=await jobBytes(r,mode||'rc');let t='';for(let i=0;i<d.length;i+=8192)t+=String.fromCharCode.apply(null,d.subarray(i,i+8192));
 location.href='intent:base64,'+btoa(t)+'#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;'}
function fixedCard(){const s=S.set;return `<div class="card"><h2>Monthly fixed costs</h2>
 <label class="t"><input type="checkbox" ${s.rentOn?'checked':''} onchange="S.set.rentOn=this.checked;save();render()"> I rent a place</label>
 ${s.rentOn?`<input type="number" value="${s.rent}" placeholder="Rent per month" onchange="S.set.rent=+this.value;save()" style="margin-bottom:10px">`:''}
 <label class="t"><input type="checkbox" ${s.staffOn?'checked':''} onchange="S.set.staffOn=this.checked;save();render()"> I have staff</label>
 ${s.staffOn?staffUI():''}
 <div class="note" style="margin-top:6px">Turn these on or off anytime. They come out of the profit of every month.</div></div>`}
function ck(n){const m=document.cookie.match('(?:^|; )'+n+'=([^;]*)');return m?decodeURIComponent(m[1]):''}
async function doSignup(){const e=$('#se').value.trim(),p=$('#sp1').value,q=$('#sp2').value,sm=$('#smsg');
 if(!e||p.length<8){sm.textContent='Enter your email and a password of at least 8 characters.';return}
 if(p!==q){sm.textContent='The two passwords do not match.';return}
 if(!$('#sagree').checked){sm.textContent='Please read the Terms of Use and Privacy Policy and tick the box to continue.';return}
 sm.textContent='Starting payment…';
 try{const r=await fetch(SUPABASE_URL+'/functions/v1/signup',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_KEY},body:JSON.stringify({app:'inventory',email:e,password:p,agreed:POLICY_VERSION,fbp:ck('_fbp'),fbc:ck('_fbc')})});const j=await r.json();
  if(j.url){try{if(j.eid)localStorage.setItem('inv-eid',j.eid)}catch(x){}try{fbq('track','InitiateCheckout',{value:PRICE,currency:'PHP'})}catch(x){}setTimeout(()=>{location.href=j.url},300);return}sm.textContent=j.error||'Something went wrong. Please try again.'}catch(x){sm.textContent='Could not connect. Check your internet and try again.'}}
function showLogin(t){applyPal();document.body.style.overflow='';$('#shell').style.display='none';$('#login').style.display='';$('#lmsg').textContent=t}
// Only a 4xx answer means the email/password was checked. No answer or a 5xx means our server is down, so do not blame the password.
const DOWN='Our server is not responding right now. Your account and data are safe. Please try again in a little while.';
function loginErr(er){if(!navigator.onLine)return 'You need internet to log in.';const st=+er.status||0;
 if(st===429)return 'Too many tries. Wait a few minutes and try again.';
 if(st>=400&&st<500)return 'Wrong email or password, or your access is turned off.';return DOWN}
async function doLogin(){const e=$('#le').value.trim(),p=$('#lp').value;if(!e||!p)return;$('#lmsg').textContent='Signing in…';
 let r;try{r=await sb.auth.signInWithPassword({email:e,password:p})}catch(x){r={error:{}}}
 if(r.error){$('#lmsg').textContent=loginErr(r.error);return}
 $('#lp').value='';await enter(r.data.user)}
async function doLogout(){if(dirty){msg('You have changes waiting to sync. Connect to the internet and wait for “Saved” before logging out.');return}
 try{await sb.auth.signOut({scope:'local'})}catch(e){}
 try{localStorage.removeItem('inv-'+uidU);localStorage.removeItem('inv-srv-'+uidU);localStorage.removeItem('inv-last')}catch(e){}
 idbClear();arReset();uidU=null;S=EMPTY();sClear();sLast=null;showLogin('')}
const ymAdd=(ym,k)=>{let y=+ym.slice(0,4),mo=+ym.slice(5,7)+k;while(mo<1){mo+=12;y--}while(mo>12){mo-=12;y++}return y+'-'+String(mo).padStart(2,'0')};
const mName=(ym,f)=>new Date(+ym.slice(0,4),+ym.slice(5,7)-1,1).toLocaleDateString('en-PH',f?{month:'long',year:'numeric'}:{month:'short'});
const km=n=>{const a=Math.abs(n),s=n<0?'−':'';return s+cs()+(a>=1e6?+(a/1e6).toFixed(1)+'M':a>=1e3?+(a/1e3).toFixed(1)+'k':+a.toFixed(a%1?1:0))};
function nice(x){const e=10**Math.floor(Math.log10(x)),f=x/e;return(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*e}
// bar path with rounded data-end, anchored at the baseline y0
function bp(x,w,y0,y1){const h=Math.abs(y1-y0);if(h<.5)return '';const r=Math.min(4,w/2,h),e=y1<y0?y1+r:y1-r;return `M${x},${y0}V${e}Q${x},${y1} ${x+r},${y1}H${x+w-r}Q${x+w},${y1} ${x+w},${e}V${y0}Z`}
// o:{lab:[],bars:[{n,c,v:[]}],line:{n,c,v:[]},tip:i=>'Title|line|line',show:i=>bool,bw,aria}
function chart(o){const W=o.sm||innerWidth<640?380:720,H=250,L=58,R=10,T=12,B=28,n=o.lab.length,bs=o.bars||[],vals=[0];bs.forEach(b=>vals.push(...b.v));if(o.line)vals.push(...o.line.v.filter(v=>v!=null));
 let mx=Math.max(...vals),mn=Math.min(...vals);const st=nice((mx-mn)/4||1);mx=Math.ceil(mx/st)*st||st;mn=Math.floor(mn/st)*st;
 const y=v=>T+(mx-v)/(mx-mn)*(H-T-B),sp=(W-L-R)/n,nb=bs.length,gap=2,bw=Math.max(2,Math.min(o.bw||22,(sp*.7-gap*(nb-1))/Math.max(nb,1))),y0=y(0);
 let g='',cols='',xl='',ln='';
 for(let v=mn;v<=mx+st/2;v+=st){const yy=+y(v).toFixed(1),z=Math.abs(v)<st/1e6;g+=`<line class="gl${z?' z':''}" x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}"/><text x="${L-8}" y="${yy+4}" text-anchor="end">${km(z?0:v)}</text>`}
 for(let i=0;i<n;i++){const x0=L+i*sp,tw=nb*bw+gap*(nb-1);let b='';bs.forEach((s,j)=>{const bx=+(x0+(sp-tw)/2+j*(bw+gap)).toFixed(1),d=bp(bx,bw,y0,y(s.v[i]));if(d)b+=`<path d="${d}" fill="${s.c}"/>`});
  cols+=`<g class="col" data-tip="${esc(o.tip(i))}"><rect class="bgc" x="${x0.toFixed(1)}" y="${T}" width="${sp.toFixed(1)}" height="${H-T-B}" rx="4"/>${b}</g>`;
  if(!o.show||o.show(i))xl+=`<text x="${(x0+sp/2).toFixed(1)}" y="${H-8}" text-anchor="middle">${esc(o.lab[i])}</text>`}
 if(o.line){const P=o.line.v.map((v,i)=>v==null?null:[(L+i*sp+sp/2).toFixed(1),y(v).toFixed(1)]).filter(Boolean);ln=`<polyline class="ln" points="${P.map(p=>p.join(',')).join(' ')}" style="stroke:${o.line.c}"/>`+P.map(p=>`<circle class="dt" cx="${p[0]}" cy="${p[1]}" r="4" style="fill:${o.line.c}"/>`).join('')}
 const lg=bs.map(s=>`<span><i style="background:${s.c}"></i>${s.n}</span>`).join('')+(o.line?`<span><i class="lnk" style="background:${o.line.c}"></i>${o.line.n}</span>`:'');
 return `<div class="lg2">${lg}</div><div class="ch"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria||'')}">${g}${cols}${ln}${xl}</svg></div>`}
function hbars(R){const mx=Math.max(...R.map(r=>Math.abs(r.v)),0)||1;return R.map(r=>`<div class="hb"><div class="hbl"><span>${esc(r.n)}</span><b class="${r.k||''}">${r.t}</b></div><div class="hbt"><i style="width:${(Math.abs(r.v)/mx*100).toFixed(1)}%;background:${r.c||'var(--c1)'}"></i></div>${r.s?`<div class="note">${r.s}</div>`:''}</div>`).join('')}
document.addEventListener('mousemove',e=>{const tp=$('#tip'),t=e.target.closest&&e.target.closest('[data-tip]');if(!t){tp.style.display='none';return}
 const p=t.dataset.tip.split('|');tp.innerHTML='<b>'+esc(p[0])+'</b>'+p.slice(1).map(esc).join('<br>');tp.style.display='block';
 const r=tp.getBoundingClientRect();let x=e.clientX+14,y=e.clientY+14;if(x+r.width>innerWidth-8)x=e.clientX-r.width-14;if(y+r.height>innerHeight-8)y=e.clientY-r.height-14;tp.style.left=x+'px';tp.style.top=y+'px'});
addEventListener('scroll',()=>{$('#tip').style.display='none'},{passive:true});document.addEventListener('mouseleave',()=>{$('#tip').style.display='none'});
const dlOn=()=>!!(S.set&&S.set.dlock&&S.set.pinH);
function dlCard(){const s=S.set,on=dlOn(),h='<h2>Staff mode</h2>',out='<div class="note" id="dlm" style="margin-top:8px;min-height:16px"></div>',
 info='<div class="note" style="margin-bottom:12px">Hide your profit, costs and stock from staff. When it is on, the Home, Stock and Items pages stay closed until the owner types the passcode. Selling still works.</div>',
 st=`<div class="li"><span>Status</span><b class="${on?'pos':''}">${on?'On (locked)':'Off'}</b></div>`;
 if(on)return `<div class="card">${h}${info}${st}<div style="margin-top:12px">${pinIn('dl_u','Owner passcode','off',"dlOff()")}<button class="btn" onclick="dlOff()">Turn Staff mode off</button></div><div class="note" style="margin-top:8px">Forgot the passcode? Use “Forgot passcode?” in the Reset sales box.</div>${out}</div>`;
 if(!s.pinH)return `<div class="card">${h}${info}${st}<div class="note" style="margin:10px 0">Set a 6-digit owner passcode to turn Staff mode on. The same passcode is used to reset sales.</div>${pinIn('dl_a','New 6-digit passcode','new-password')}${pinIn('dl_b','Repeat passcode','new-password',"dlNew()")}<button class="btn" onclick="dlNew()">Save passcode and turn Staff mode on</button>${out}</div>`;
 return `<div class="card">${h}${info}${st}<div style="margin-top:12px"><button class="btn" onclick="dlTurn()">Turn Staff mode on</button></div>${out}</div>`}
function dlTurn(){S.set.dlock=true;save();render();msg('Staff mode is on.')}
async function dlNew(){const a=$('#dl_a').value,b=$('#dl_b').value,mm=$('#dlm');if(!pinOk(a,b,mm))return;
 if(!window.crypto||!crypto.subtle){mm.textContent='This browser cannot save a passcode securely.';return}
 S.set.dlock=true;await pinStore(a);render();msg('Owner passcode saved. Staff mode is on.')}
async function dlOff(){const mm=$('#dlm'),v=$('#dl_u').value;if(Date.now()<rsUntil){mm.textContent='Too many wrong tries. Wait a minute, then try again.';return}
 if(/^\d{6}$/.test(v)&&await pinHash(v,S.set.pinS)===S.set.pinH){S.set.dlock=false;rsTries=0;save();render();msg('Staff mode is off.');return}
 rsTries++;if(rsTries>=5){rsUntil=Date.now()+60000;rsTries=0}$('#dl_u').value='';mm.textContent='Wrong passcode.'}
// ---- Excel (.xlsx) export: no library, plain zip (stored) + SpreadsheetML
let xlBusy=false,xlCrcT=null;
function xlEsc(v){return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function xlCol(i){let s='';i++;while(i>0){const r=(i-1)%26;s=String.fromCharCode(65+r)+s;i=Math.floor((i-1)/26)}return s}
function xlSheet(rows){const w=[];rows.forEach(r=>r.forEach((v,i)=>{const n=Math.min(60,String(v==null?'':v).length+2);if(!(w[i]>=n))w[i]=n}));
 const cols=w.length?'<cols>'+w.map((n,i)=>`<col min="${i+1}" max="${i+1}" width="${Math.max(9,n)}" customWidth="1"/>`).join('')+'</cols>':'';
 const body=rows.map((r,y)=>`<row r="${y+1}">`+r.map((v,x)=>{const ref=xlCol(x)+(y+1),st=y===0?' s="1"':'';if(v==null||v==='')return '';if(typeof v==='number'&&isFinite(v))return `<c r="${ref}"${st}><v>${v}</v></c>`;return `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${xlEsc(v)}</t></is></c>`}).join('')+'</row>').join('');
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+cols+'<sheetData>'+body+'</sheetData></worksheet>'}
function xlCrc(b){if(!xlCrcT){xlCrcT=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;xlCrcT[n]=c>>>0}}let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=xlCrcT[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function xlZip(files){const te=new TextEncoder(),parts=[],cd=[];let off=0;
 files.forEach(f=>{const nm=te.encode(f[0]),d=te.encode(f[1]),crc=xlCrc(d),h=new DataView(new ArrayBuffer(30));
  h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,0,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true);
  parts.push(new Uint8Array(h.buffer),nm,d);
  const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,0,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,d.length,true);c.setUint32(24,d.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
  cd.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+d.length});
 const cdl=cd.reduce((a,b)=>a+b.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cdl,true);e.setUint32(16,off,true);
 return new Blob(parts.concat(cd,[new Uint8Array(e.buffer)]),{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
function xlBook(sheets){const X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',CT='application/vnd.openxmlformats-officedocument.spreadsheetml.';
 return xlZip([
  ['[Content_Types].xml',X+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+CT+'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="'+CT+'styles+xml"/>'+sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${CT}worksheet+xml"/>`).join('')+'</Types>'],
  ['_rels/.rels',X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+R+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml',X+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="'+R+'"><sheets>'+sheets.map((s,i)=>`<sheet name="${xlEsc(s[0])}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+'</sheets></workbook>'],
  ['xl/_rels/workbook.xml.rels',X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="${R}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')+`<Relationship Id="rId${sheets.length+1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
  ['xl/styles.xml',X+'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']
 ].concat(sheets.map((s,i)=>[`xl/worksheets/sheet${i+1}.xml`,xlSheet(s[1])])))}
function xlTime(t){const d=new Date(t);return !t||isNaN(d)?'':d.toLocaleTimeString('en-PH',{timeZone:'Asia/Manila',hour:'numeric',minute:'2-digit'})}
function xlDT(t){return t?fmtTs(t).replace(' PHT',''):''}
const xlM=(a,b)=>b>0?xlN(a/b*100):'';
function xlN(v){return v==null||v===''||isNaN(+v)?'':+(+v).toFixed(2)}
// Current data plus archived months (older sales, refunds, receipts kept on the server)
async function xlAll(){const o={miss:false};ARK.forEach(k=>o[k]=(S[k]||[]).slice());
 const add=d=>ARK.forEach(k=>{const ids=new Set(o[k].map(y=>y.id));o[k]=o[k].concat(((d||{})[k]||[]).filter(y=>!ids.has(y.id)))});
 if(!guest&&uidU&&sb){let ok=false;if(navigator.onLine){try{const r=await sb.from('inv_archive').select('month,data').eq('user_id',uidU);if(!r.error){(r.data||[]).forEach(x=>add(x.data));ok=true}}catch(e){}}
  if(!ok){Object.values(AC).forEach(add);o.miss=true}}
 return o}
async function xlDown(){if(dlOn()){msg('Turn off Staff mode first (owner passcode) to download your data.');return}if(xlBusy)return;xlBusy=true;
 const bt=$('#xlb'),lbl=bt?bt.textContent:'';if(bt){bt.disabled=true;bt.textContent='Preparing your file…'}
 try{const A=await xlAll(),by=(a,b)=>String(b.ts||b.date||'').localeCompare(String(a.ts||a.date||''));
  const sh=[],nc=x=>(S.cust.find(c=>c.id===x)||{}).name||'(deleted customer)',b=bals();
  sh.push(['Sales',[['Date','Time','Item','Qty','Pieces or units per qty','Amount paid','Discount','Cost','Profit','Gross margin %','Payment','Customer','Order type','Note','Senior/PWD ID']].concat(A.sales.slice().sort(by).map(s=>[s.date||'',xlTime(s.ts),sName(s),s.qty,s.uq||1,xlN(sAmt(s)),xlN(s.disc||0),xlN(s.cost||0),xlN(sAmt(s)-(s.cost||0)),xlM(sAmt(s)-(s.cost||0),sAmt(s)),payLbl(s),s.cust||'',s.ot==='deliver'?'Delivery':s.ot==='pickup'?'Pick-up':'',s.note||'',s.dno||'']))]);
  sh.push(['Refunds',[['Date','Time','Item','Qty','Amount refunded','Back in stock','Reason']].concat(A.refunds.slice().sort(by).map(r=>[r.date||'',xlTime(r.ts),r.n||'',r.qty,xlN(r.amt),Object.keys(r.use||{}).length?'Yes':'No',r.reason||'']))]);
  sh.push(['Receipts',[['Receipt no.','Date','Time','Type','Customer','Items','Subtotal','Discount','Total']].concat(A.rcpt.slice().sort((a,c)=>String(c.date+' '+c.time).localeCompare(String(a.date+' '+a.time))).map(r=>[r.no||'',r.date||'',r.time||'',r.kind==='rf'?'Refund slip':'Receipt',r.cust||'',(r.items||[]).map(i=>i.n+' × '+i.q).join(', '),xlN(r.sub!=null?r.sub:r.total),xlN(r.disc||0),xlN(r.total)]))]);
  sh.push(['Items and stock',[['Item','Category','Sold per','Selling price','Cost','Profit each','Gross margin %','On hand','Low-stock alert at','Status','Stock value','Barcode','Supplier','Location','Expiry','Wholesale from','Wholesale price','Pack sizes']].concat(IT().map(p=>[p.name,pCat(p),p.u,xlN(p.price),xlN(p.cost),xlN(p.price-p.cost),xlM(p.price-p.cost,p.price),n3(p.qty),n3(p.low),stLab[stOf(p)],xlN(Math.max(0,p.qty)*p.cost),p.code||'',p.sup||'',p.loc||'',p.exp||'',p.wq||'',p.wp?xlN(p.wp):'',(p.units||[]).map(u=>u.n+' of '+u.q+' at '+u.price+(u.code?' ['+u.code+']':'')).join(', ')]))]);
  const BD=S.products.filter(p=>p.items);if(BD.length)sh.push(['Bundles',[['Bundle','Price','Cost','Contents']].concat(BD.map(p=>[p.name,xlN(p.price),xlN(p.cost),p.items.map(i=>i.q+' × '+((gp(i.pid)||{}).name||'')).join(', ')]))]);
  sh.push(['Stock received',[['Date','Item','Qty','Unit','Total paid','Supplier']].concat(S.buys.slice().sort(by).map(x=>[x.date||'',x.name||'',n3(x.qty),x.u||'',xlN(x.amt),x.sup||'']))]);
  sh.push(['Stock out and counts',[['Date','Time','Item','Change','Unit','Reason','Note','Cost']].concat(A.moves.slice().sort(by).map(x=>[x.date||'',xlTime(x.ts),x.n||'',n3(x.qty),x.u||'',whyOf(x.why)[1],x.note||'',xlN(x.cost)]))]);
  sh.push(['Credit balances',[['Customer','Phone','Owes']].concat(S.cust.map(c=>[c.name,c.ph||'',xlN(b[c.id]||0)]))]);
  sh.push(['Credit history',[['Date','Customer','Entry','Amount','Paid by','Note']].concat(S.led.slice().sort(by).map(x=>[x.date||'',nc(x.cid),LK[x.k],xlN(ledSign(x)*x.amt),x.k==='pay'?payLbl(x):'',x.note||'']))]);
  sh.push(['Expenses',[['Date','Type','Note','Amount']].concat(S.expenses.slice().sort(by).map(e=>[e.date||'',e.cat||'',e.desc||'',xlN(e.amt)]))]);
  sh.push(['Shifts',[['Opened','Closed','Opening cash','Sales','Refunds','Net sales','Non-cash sales','Credit collected in cash','Expected cash','Counted cash','Difference']].concat((S.shifts||[]).map(s=>[xlDT(s.openTs),s.closeTs?xlDT(s.closeTs):'Still open',xlN(s.openCash),xlN(s.gross),xlN(s.refunds),xlN(s.net),xlN(s.nonCash),xlN(s.credit),xlN(s.expected),xlN(s.counted),xlN(s.diff)]))]);
  if(S.staff.length)sh.push(['Staff',[['Name','Role','Monthly pay']].concat(S.staff.map(s=>[s.name||'',s.role||'',xlN(s.pay)]))]);
  const nm=((S.brand||{}).name||'Inventory').replace(/[\\/:*?"<>|#%&{}$!'@+`=]+/g,'').trim().replace(/\s+/g,'-')||'Inventory',fn=nm+'-data-'+lday()+'.xlsx';
  const bl=xlBook(sh),a=document.createElement('a');a.href=URL.createObjectURL(bl);a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  msg(A.miss?'Saved '+fn+'. Sales older than 3 months could not be added while offline. Connect to the internet and download again to include them.':'Saved '+fn+' (check your Downloads).')}
 catch(e){msg('Could not make the file. Please try again.')}
 finally{xlBusy=false;const b2=$('#xlb');if(b2){b2.disabled=false;b2.textContent=lbl||'Download Excel file (.xlsx)'}}}
function xlCard(){return `<div class="card"><h2>Download your data</h2><p class="note" style="margin-bottom:12px">One Excel file with your sales, refunds, receipts, items, stock, customer credit, expenses and shifts. Keep it as a backup or use it for your own reports.${guest?' <b>Guest mode erases everything when you close the page, so download it first.</b>':''}</p>${dlOn()?'<p class="note">Turn off Staff mode first to download.</p>':'<button class="btn" id="xlb" onclick="xlDown()">Download Excel file (.xlsx)</button>'}</div>`}
function staffUI(){const L=S.staff.map(x=>`<div class="card" style="margin:8px 0;padding:8px"><div class="row" style="margin-bottom:6px;align-items:center"><label class="av" style="flex:0 0 44px">${x.ph?`<img src="${x.ph}" alt="">`:esc((x.name||'?').trim().slice(0,1).toUpperCase())}<input type="file" accept="image/*" hidden onchange="stPhoto('${x.id}',this)"></label><b style="flex:1">${esc(x.name)}</b>${x.ph?`<a href="#" onclick="stEdit('${x.id}','ph','');return false" class="note" style="flex:0 0 auto;color:var(--ac)">Remove photo</a>`:''}<button class="x" onclick="del('staff','${x.id}')">${I('trash')}</button></div><div class="row" style="margin:0"><input value="${esc(x.role)}" placeholder="Role" aria-label="Role" onchange="stEdit('${x.id}','role',this.value)"><input type="number" value="${x.pay}" placeholder="Monthly salary" aria-label="Monthly salary" onchange="stEdit('${x.id}','pay',this.value)"></div></div>`).join('');
 return `<div style="margin-top:8px">${L||'<div class="note">No staff yet.</div>'}
 <div class="row" style="margin-top:8px"><input id="sn" placeholder="Name" aria-label="Name"><input id="sr" list="roles" placeholder="Role (you decide)"></div><datalist id="roles"><option>Cashier</option><option>Store helper</option><option>Stock clerk</option><option>Warehouse helper</option><option>Driver</option></datalist>
 <div class="row"><input id="ss" type="number" placeholder="Monthly salary" aria-label="Monthly salary" inputmode="decimal"><button class="btn ghost" onclick="addStaff()">Add staff</button></div>
 <div class="note" style="margin-top:6px">Tap a box to add a photo (optional).</div><div class="li"><b>Total staff pay per month</b><b>${m(S.staff.reduce((a,x)=>a+x.pay,0))}</b></div></div>`}
function addStaff(){const n=$('#sn').value.trim();if(!n)return;S.staff.push({id:uid(),name:n,role:$('#sr').value.trim(),pay:+$('#ss').value||0});save();render()}
function stEdit(id,f,v){const x=S.staff.find(a=>a.id===id);if(!x)return;x[f]=f==='pay'?(+v||0):v;save();render()}
const PAL={green:['Stock green','#047857','#34d399','#04261b'],indigo:['Indigo','#4338ca','#a5b4fc','#14123d'],rust:['Rust','#9a3412','#fdba74','#3b1404']};
// The colour last picked on this device wins. The account copy only fills in on a new device.
function curPal(){let k=null;try{k=localStorage.getItem('inv-pal')}catch(e){}if(!PAL[k])k=S.set&&S.set.pal;return PAL[k]?k:'green'}
function applyPal(){const st=document.documentElement.style,p=PAL[curPal()],d=effTheme()==='dark';st.setProperty('--ac',p[d?2:1]);st.setProperty('--on',d?p[3]:'#fff')}
function setPal(k){if(!PAL[k])return;S.set.pal=k;try{localStorage.setItem('inv-pal',k)}catch(e){}save();render()}
function palCard(){const cur=curPal(),d=effTheme()==='dark';return `<div class="card"><h2>Appearance</h2><div class="sws" role="group" aria-label="Colour">${Object.keys(PAL).map(k=>`<button class="sw ${cur===k?'on':''}" aria-pressed="${cur===k}" onclick="setPal('${k}')"><i style="background:${PAL[k][d?2:1]}"></i>${PAL[k][0]}</button>`).join('')}</div><button class="btn ghost" style="margin-top:12px" onclick="toggleTheme()">${I('moon')}${d?'Use light mode':'Use dark mode'}</button></div>`}
function effTheme(){return document.documentElement.dataset.theme==='dark'?'dark':'light'}
function toggleTheme(){const t=effTheme()==='dark'?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('inv-theme',t)}catch(e){}applyPal();if($('#shell').style.display!=='none')render()}
const BR=[[0,0,0],[250000,0,.15],[400000,22500,.20],[800000,102500,.25],[2000000,402500,.30],[8000000,2202500,.35]];
function grad(t){let r=0;for(const b of BR)if(t>b[0])r=b[1]+(t-b[0])*b[2];return r}
function calcFor(ym){const o=month;month=ym;const c=calc();month=o;return c}
function ytd(ym){const y=ym.slice(0,4),mm=+ym.slice(5,7);let rev=0,net=0;for(let k=1;k<=mm;k++){const c=calcFor(y+'-'+String(k).padStart(2,'0'));rev+=c.rev;net+=c.net}return{rev,net}}
function taxOf(y){const k=S.set.tax||'none';if(k==='8')return Math.max(0,y.rev-(S.set.allow===false?0:250000))*.08;if(k==='grad')return grad(Math.max(0,y.net))+.03*y.rev;if(k==='osd')return grad(y.rev*.6)+.03*y.rev;return 0}
function taxCard(c){if((S.set.tax||'none')==='none')return '';const y=month.slice(0,4),mm=+month.slice(5,7),a=ytd(month),pm=mm>1?ytd(y+'-'+String(mm-1).padStart(2,'0')):{rev:0,net:0};const ty=taxOf(a),tm=Math.max(0,ty-taxOf(pm));
 return `<div class="card"><h2>Estimated tax</h2><div class="li"><span>This month</span><b>${m(tm)}</b></div><div class="li"><span>Year to date (${y})</span><b>${m(ty)}</b></div><div class="li"><b>Net profit after tax (this month)</b><b class="${cls(c.net-tm)}">${m(c.net-tm)}</b></div><div class="note">Rough estimate only, not a tax return. Check with the BIR or an accountant.</div></div>`}
function taxSet(){const k=S.set.tax||'none';return `<div class="card"><h2>Tax estimate (Philippines)</h2><select onchange="S.set.tax=this.value;save();render()">${[['none','No tax estimate'],['8','8% flat on gross sales'],['grad','Graduated rates, itemized (uses net profit) + 3% percentage tax'],['osd','Graduated rates, 40% standard deduction + 3% percentage tax']].map(o=>`<option value="${o[0]}" ${k===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>${k==='8'?`<label class="t" style="margin-top:8px"><input type="checkbox" ${S.set.allow===false?'':'checked'} onchange="S.set.allow=this.checked;save();render()"> Business is my only income (₱250,000 of yearly sales is not taxed)</label>`:''}<div class="note" style="margin-top:6px">Estimates only. Rates and rules can change, so confirm with the BIR or an accountant. The 8% option replaces the percentage tax. VAT (at ₱3,000,000 sales) is not included.</div></div>`}
function appCard(){const I=window.insInfo&&window.insInfo();if(I&&I.standalone)return `<div class="card"><h2>Make this an app</h2><div class="note" style="font-size:14px">✓ You are already using it as an app.</div></div>`;
 return `<div class="card"><h2>Make this an app</h2><div class="note" style="margin:-4px 0 12px;font-size:14px">Add it to your phone's home screen. It opens full screen like a normal app, no app store needed.</div><div class="row" style="margin:0"><button class="btn" onclick="insOpen()">Make this an app</button></div></div>`}
function brandCard(){const b=S.brand||{};return `<div class="card"><h2>Store profile</h2><label class="shl" for="bnm">Store name</label><input id="bnm" value="${esc(b.name||'')}" placeholder="e.g. Aling Nena’s Store" onchange="bSet('name',this.value)"><div class="row" style="margin-top:8px;align-items:center"><label class="av">${b.logo?`<img src="${b.logo}" alt="">`:'Logo'}<input type="file" accept="image/*" hidden onchange="bLogo(this)"></label><div class="note">Tap the box to add your logo (optional). It shows in the app and on receipts.${b.logo?` <a href="#" onclick="bSet('logo','');return false" style="color:var(--ac)">Remove logo</a>`:''}</div></div></div>`}
function bSet(k,v){S.brand=S.brand||{};S.brand[k]=v;save();render()}
function shrink(file,sz,sq,cb){const rd=new FileReader();rd.onload=()=>{const im=new Image();im.onload=()=>{let sx=0,sy=0,sw=im.width,sh=im.height,cw,ch;
 if(sq){const m=Math.min(sw,sh);sx=(sw-m)/2;sy=(sh-m)/2;sw=sh=m;cw=ch=sz}else{const k=Math.min(1,sz/Math.max(sw,sh));cw=Math.round(sw*k);ch=Math.round(sh*k)}
 const c=document.createElement('canvas');c.width=cw;c.height=ch;c.getContext('2d').drawImage(im,sx,sy,sw,sh,0,0,cw,ch);cb(c.toDataURL(sq?'image/jpeg':'image/webp',0.85))};im.onerror=()=>msg('That file could not be read as a picture.');im.src=rd.result};rd.readAsDataURL(file)}
function bLogo(i){const f=i.files[0];if(f)shrink(f,320,false,d=>{if(d.length<=150000){bSet('logo',d);return}shrink(f,160,false,e=>{if(e.length>150000){msg('That image is too detailed. Try a simpler or smaller logo.');return}bSet('logo',e)})})}
function stPhoto(id,i){const f=i.files[0];if(f)shrink(f,96,true,d=>stEdit(id,'ph',d))}
// ===== Building blocks =====
const ICO={cam:'<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 8.5v7M11 8.5v7M13.5 8.5v7M16 8.5v7"/>',home:'<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',cart:'<circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/><path d="M2 3h3l2.6 12h11l2.4-8.5H6"/>',box:'<path d="M12 3l9 4.8v8.4L12 21l-9-4.8V7.8z"/><path d="M3 7.8l9 4.8 9-4.8M12 12.6V21"/>',tag:'<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><path d="M7.5 7.5h.01"/>',users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6"/>',wallet:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',gear:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.2 1-1.2 1.8M12 16.8h.01"/>',more:'<path d="M4 6h16M4 12h16M4 18h16"/>',search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',plus:'<path d="M12 5v14M5 12h14"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',down:'<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',up:'<path d="M12 16V5M7 9l5-5 5 5M4 20h16"/>',alert:'<path d="M12 4L2.5 20h19z"/><path d="M12 10v4M12 17h.01"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',moon:'<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',next:'<path d="M9 5l7 7-7 7"/>',print:'<path d="M7 9V3h10v6M7 17H4v-8h16v8h-3"/><path d="M7 14h10v7H7z"/>'};
const I=k=>`<svg viewBox="0 0 24 24" class="i" aria-hidden="true">${ICO[k]}</svg>`;
const f=(l,h,hint)=>`<label class="f"><span>${l}</span>${h}${hint?`<small>${hint}</small>`:''}</label>`,OP='<em> (optional)</em>';
const inp=(id,v,o)=>`<input id="${id}" value="${esc(v??'')}" ${o||''}>`,num=(id,v,o)=>`<input id="${id}" type="number" min="0" step="any" inputmode="decimal" value="${esc(v??'')}" ${o||''}>`;
const opt=(L,v)=>L.map(o=>Array.isArray(o)?o:[o,o]).map(o=>`<option value="${esc(o[0])}" ${String(v??'')===String(o[0])?'selected':''}>${esc(o[1])}</option>`).join('');
const li=(a,b,c)=>`<div class="li"><span>${a}</span><span class="num ${c||''}">${b}</span></div>`;
const chd=(t,s)=>`<div class="chd"><h2>${t}</h2><span>${s||''}</span></div>`;
const empty=(t,s,b)=>`<div class="empty">${I('box')}<h2>${t}</h2><p>${s||''}</p>${b||''}</div>`;
const go=(t,s)=>{tab=t;if(s)sub[t]=s;render();scrollTo(0,0)};
const monthSel=()=>`<input type="month" aria-label="Month" value="${month}" onchange="month=this.value||month;render()">`;
const head=(t,s,act)=>`<div class="ph"><div><h1>${t}</h1>${s?`<p class="note">${s}</p>`:''}</div>${act?`<div class="act">${act}</div>`:''}</div>`;
let sub={sell:'new',stock:'hand',items:'items',set:'store'};
const seg=(t,L)=>`<div class="seg" role="tablist">${L.map(x=>`<button role="tab" aria-selected="${sub[t]===x[0]}" class="${sub[t]===x[0]?'on':''}" onclick="sub.${t}='${x[0]}';render()">${x[1]}</button>`).join('')}</div>`;
const srch=(id,ph,fn,v,cam)=>`<div class="srch ${cam?'wc':''}">${I('search')}<input id="${id}" type="search" autocomplete="off" placeholder="${ph}" aria-label="${ph}" value="${esc(v)}" ${fn}>${cam?camB(cam):''}</div>`;

// Every form opens in one window (#dlg). D.body() draws it; D.ok() saves it and returns an error text, or nothing when it worked.
let D=null,undoS=null,undoT=null;
function dlg(title,body,ok,okT,extra){D={title,body,ok,okT,extra};dErr('');paintD();const d=$('#dlg');if(!d.open)d.showModal();$('.db').scrollTop=0}
function paintD(){$('#dt').textContent=D.title;$('.db').innerHTML=D.body();$('.df').innerHTML=(D.extra?D.extra():'')+(D.ok?`<button class="btn" onclick="dOk()">${D.okT||'Save'}</button>`:'')}
const dErr=t=>{$('.err').textContent=t||''};
function dOk(){const e=D.ok();if(typeof e==='string'){dErr(e);return}if(e!==false)dClose()}
function dClose(){const d=$('#dlg');if(d.open)d.close()}
function msg(t,un){const u=$('#toast');u.innerHTML=esc(t)+(un?' <a href="#" onclick="undo();return false">Undo</a>':'');clearTimeout(undoT);undoT=setTimeout(()=>{u.textContent=''},un?12000:6000)}
function act(t,fn){undoS=JSON.stringify(S);fn();save();render();msg(t,1)}
function undo(){if(!undoS)return;S=JSON.parse(undoS);undoS=null;save();render();$('#toast').textContent=''}
function del(k,id){if(k==='staff'){const x=S.staff.find(a=>a.id===id);if(x)act('Removed '+x.name+'.',()=>S.staff=S.staff.filter(a=>a!==x))}}

// ===== Barcode scanning: USB/Bluetooth scanners type like a keyboard, phones use the camera =====
// Chrome on Android reads barcodes by itself. iPhones and computers use zxing/ (zxing-wasm 3.1.9, MIT), loaded the first time it is needed.
// Pictures are read on the device and never uploaded.
let camS=null,bcEng=null;
const loadJs=s=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=s;e.onload=ok;e.onerror=()=>{e.remove();no(new Error('load'))};document.head.append(e)});
async function bcReader(){if(window.BarcodeDetector){try{const want=['ean_13','ean_8','upc_a','upc_e','code_128','code_39','itf','qr_code'],has=await BarcodeDetector.getSupportedFormats(),F=want.filter(x=>has.includes(x));
   if(F.includes('ean_13')){const d=new BarcodeDetector({formats:F});return async c=>{const r=await d.detect(c);return r.length?r[0].rawValue:''}}}catch(e){}}
 if(!window.ZXingWASM)await loadJs('zxing/reader.js');
 await ZXingWASM.prepareZXingModule({overrides:{locateFile:p=>p.endsWith('.wasm')?'zxing/'+p:p},fireImmediately:true});
 return async c=>{const r=await ZXingWASM.readBarcodes(c.getContext('2d').getImageData(0,0,c.width,c.height),{formats:['EAN13','EAN8','UPCA','UPCE','Code128','Code39','ITF','QRCode'],tryHarder:true,maxNumberOfSymbols:1});const g=r.find(x=>x.isValid!==false&&x.text);return g?g.text:''}}
function beep(){try{const a=beep.a||(beep.a=new (window.AudioContext||window.webkitAudioContext)()),o=a.createOscillator(),g=a.createGain();g.gain.value=.08;o.frequency.value=1200;o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+.09)}catch(e){}try{navigator.vibrate&&navigator.vibrate(60)}catch(e){}}
const camSay=(t,c)=>{const e=$('#camt');e.className=c||'';e.innerHTML=t};
// hit(code) runs once per barcode. Return true to close the camera, or leave it open for the next item.
async function camOpen(title,hit){const d=$('#cam'),v=$('#camv'),my=camS={};$('#camh').textContent=title;camSay('Starting the camera…');if(!d.open)d.showModal();
 const on=()=>camS===my;try{
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw Object.assign(new Error(),{name:'NoApi'});
  const [st,read]=await Promise.all([navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}}).then(s=>{if(!on())s.getTracks().forEach(t=>t.stop());else my.st=s;return s}),(bcEng=bcEng||bcReader())]);
  if(!on())return;v.srcObject=st;await v.play();camSay('Hold the barcode inside the frame.');
  const c=document.createElement('canvas');let last='',n=0,done='',seen=0;
  while(on()){let t='';if(v.videoWidth){// Read only the part of the picture that shows on screen.
    const vw=v.videoWidth,vh=v.videoHeight,k=Math.max(v.clientWidth/vw,v.clientHeight/vh),w=Math.min(vw,v.clientWidth/k),h=Math.min(vh,v.clientHeight/k);c.width=Math.round(Math.min(1280,w));c.height=Math.round(c.width*h/w);
    c.getContext('2d',{willReadFrequently:true}).drawImage(v,(vw-w)/2,(vh-h)/2,w,h,0,0,c.width,c.height);try{t=String(await read(c)||'').trim()}catch(e){}}
   if(!on())return;const now=Date.now();
   // Two equal reads in a row guard against misreads. The same barcode counts again only after it has left the picture.
   if(t){n=t===last?n+1:1;last=t;if(t===done)seen=now;else if(n>=2){done=t;seen=now;beep();if(hit(t)===true){camClose();return}}}else if(done&&now-seen>1200){done='';last='';n=0}
   await new Promise(r=>setTimeout(r,120))}
 }catch(e){if(!on())return;if(e.message==='load')bcEng=null;const N=e.name;camSay(N==='NotAllowedError'?'<b>The camera is blocked.</b> Allow the camera for nexusmediaph.com in your browser or phone settings, then try again.':N==='NotFoundError'||N==='OverconstrainedError'?'<b>No camera found</b> on this device. Type the barcode number, or use a USB or Bluetooth scanner.':N==='NotReadableError'?'<b>Another app is using the camera.</b> Close it and try again.':N==='NoApi'?'<b>This browser cannot use the camera.</b> Open the page in Chrome or Safari.':'<b>The scanner could not start.</b> Check your internet connection and try again.','neg');bcEng=my.st?bcEng:null}}
function camStop(){const s=camS;camS=null;if(s&&s.st)s.st.getTracks().forEach(t=>t.stop());$('#camv').srcObject=null}
function camClose(){const d=$('#cam');if(d.open)d.close();else camStop()}
// Sell: the camera stays open so a whole basket can be scanned.
function camSell(){camOpen('Scan items to sell',v=>{const c=findCode(v);if(c){sAdd(c.pid,c.k);const l=sCart.find(x=>x.pid===c.pid&&(x.k||'')===(c.k||''));camSay(`<b>${esc(lName(l))}</b> added, ${qf(l.qty)} in order. Total ${m(sTot())}.<br>Scan the next item, or close when done.`,'pos')}
  else camSay(`No item has barcode <b>${esc(v)}</b>.<br><button class="btn sm ghost" style="margin-top:8px" data-c="${esc(v)}" onclick="newWith(this.dataset.c)">Add it as a new item</button>`,'neg')})}
function newWith(c){camClose();go('items','items');itemD();E.code=c;eOpen.m=true;paintD()}
// Any other box: put the barcode in it, as if it had been typed.
function camTo(id,ev){camOpen('Scan a barcode',v=>{const e=$('#'+id);if(e){e.value=v;e.dispatchEvent(new Event(ev||'input'))}return true})}
const camB=fn=>`<button type="button" class="ib cam" aria-label="Scan with camera" title="Scan with camera" onclick="${fn}">${I('cam')}</button>`,wCam=(h,id,ev)=>`<span class="wc">${h}${camB(`camTo('${id}','${ev||'input'}')`)}</span>`;

// Settings: test box. A scanner types a whole code in a few milliseconds and then presses Enter.
let stT=[],stW=null;
function scIn(e){const now=performance.now();if(!e.value)stT=[];else stT.push(now);clearTimeout(stW);if(stT.length)stW=setTimeout(()=>{if(scFast(e))scSay('wrn','<b>Almost there.</b> The numbers arrive, but your scanner does not press Enter. Look in its manual for “Add Enter” or “CR suffix”, scan that code, then test again.')},500)}
// Some phones deliver the whole code in one go, so a long code with few input events also counts as fast.
const scFast=e=>{const n=e.value.length,k=stT.length;return n>=4&&(k<=2||(stT[k-1]-stT[0])/(k-1)<60)};
function scKey(ev,e){if(ev.key!=='Enter')return;ev.preventDefault();clearTimeout(stW);const v=e.value.trim(),fast=scFast(e);stT=[];if(!v)return;e.value='';scRes(v,fast?'<b>Your scanner works.</b>':'<b>That looks typed by hand.</b> Scan a product to test the scanner.',fast)}
function scRes(v,t,ok){const c=findCode(v);scSay(ok?'pos':'wrn',`${t}<br>Read: <b>${esc(v)}</b>. ${c?'This is <b>'+esc(lName({pid:c.pid,k:c.k}))+'</b>.':'It is not saved on any item yet.'}${!c&&ok?`<br><button class="btn sm ghost" style="margin-top:8px" data-c="${esc(v)}" onclick="newWith(this.dataset.c)">Add it as a new item</button>`:''}`)}
const scSay=(c,t)=>{const e=$('#scr');if(e){e.className='lines '+c;e.style.padding='12px 14px';e.innerHTML=t}};
function camTest(){camOpen('Test the camera',v=>{scRes(v,'<b>Your camera works.</b>',true);return true})}
const stp=L=>`<ol class="steps">${L.map((x,i)=>`<li><span class="n">${i+1}</span><span>${x}</span></li>`).join('')}</ol>`;
const scanSet=()=>`<div class="cols half"><div><section class="card"><h2>Test your scanner</h2><p class="note" style="margin-bottom:12px">There is nothing to switch on. A connected scanner types the barcode like a keyboard.</p>${f('Tap here, then scan any product','<input id="sct" autocomplete="off" autocapitalize="off" spellcheck="false" oninput="scIn(this)" onkeydown="scKey(event,this)">')}<div id="scr" role="status"></div><h3 style="margin:16px 0 8px">No scanner?</h3><p class="note" style="margin-bottom:12px">Use the camera of this phone, tablet or computer. Look for the camera button beside the search and barcode boxes.</p><button class="btn" onclick="camTest()">${I('cam')}Test the camera</button></section></div>
 <div><section class="card"><h2>Connect a scanner</h2><h3 style="margin:12px 0 4px">USB</h3>${stp(['Plug it into the computer and wait a few seconds. A phone may need a small USB (OTG) adapter.','Test it in the box on this page.'])}<h3 style="margin:16px 0 4px">Bluetooth</h3>${stp(['Turn the scanner on and put it in pairing mode.','Open the Bluetooth settings of your phone or computer and tap the name of the scanner.','Test it in the box on this page.'])}<details><summary>The scanner does nothing</summary><p class="note" style="padding-bottom:12px">Make sure it is connected and in keyboard mode. The manual calls this “HID” or “keyboard” mode. Tap the box before you scan, because the numbers go where the cursor is.</p></details><details><summary>The keyboard of my phone disappeared</summary><p class="note" style="padding-bottom:12px">That is normal while a Bluetooth scanner is connected. It comes back when you turn the scanner off.</p></details></section>
 <section class="card"><h2>Save barcodes on your items</h2><p class="note">Open Items, tap an item, then “Barcode, supplier, location, expiry”. Scan into the barcode box and save. Do this once per item. A case with its own barcode goes under “Also sell by the pack, case or sack”.</p></section></div></div>`;

// ===== Home =====
let dsv='day';
function setup(){const b=S.brand||{},L=[[!!b.name,'Add your store name','Settings',"go('set','store')"],[!!S.products.length,'Add the items you sell','Add item',"go('items','items');itemD()"],[!!S.sales.length||H('sales').length>0,'Make your first sale','Open Sell',"go('sell','new')"]];
 if(L.every(x=>x[0]))return '';return `<section class="card"><h2>Get started</h2><ol class="steps">${L.map((x,i)=>`<li class="${x[0]?'done':''}"><span class="n">${x[0]?I('check'):i+1}</span><span>${x[1]}</span>${x[0]?'':`<button class="btn sm ghost" onclick="${x[3]}">${x[2]}</button>`}</li>`).join('')}</ol></section>`}
function attention(){const L=[],A=IT().filter(p=>stOf(p)!=='ok').sort((a,b)=>a.qty-b.qty);
 A.slice(0,6).forEach(p=>L.push(`<div class="li"><span><b>${esc(p.name)}</b><span class="sub">${p.qty<0?'Sold '+qf(-p.qty)+' '+p.u+' more than you had':qf(p.qty)+' '+p.u+' left'}${p.sup?' · '+esc(p.sup):''}</span></span><span><span class="tag ${stOf(p)}">${stLab[stOf(p)]}</span></span></div>`));
 expSoon().slice(0,4).forEach(p=>{const d=exDays(p);L.push(`<div class="li"><span><b>${esc(p.name)}</b><span class="sub">${qf(p.qty)} ${p.u} on hand</span></span><span class="tag ${d<0?'out':'low'}">${d<0?'Expired':d===0?'Expires today':'Expires in '+d+' day'+(d===1?'':'s')}</span></div>`)});
 return `<section class="card">${chd('Needs attention',A.length?A.length+' to restock':'')}${L.length?L.join('')+(A.length>6?`<p class="note" style="margin-top:8px">and ${A.length-6} more</p>`:'')+`<button class="btn ghost" style="width:100%;margin-top:12px" onclick="invF='${A.length?'low':'exp'}';go('stock','hand')">Open stock list</button>`:'<p class="note">Nothing is low, out of stock or about to expire.</p>'}</section>`}
function trend(a,b,pn){if(!b)return 'No data for '+pn;const r=(a-b)/Math.abs(b)*100;return `<span class="${r>=0?'pos':'neg'}">${r>=0?'Up':'Down'} ${Math.abs(r).toFixed(0)}%</span> vs ${pn}`}
function chartCard(){const x=salesSeries(dsv),wk=dsv==='week';
 return `<section class="card">${chd('Sales',mName(month,1))}<div class="chips" role="group" aria-label="Group by">${[['day','By day'],['week','By week'],['hour','By hour']].map(o=>`<button class="${dsv===o[0]?'on':''}" aria-pressed="${dsv===o[0]}" onclick="dsv='${o[0]}';render()">${o[1]}</button>`).join('')}</div>${x.has?chart({lab:x.lab,show:x.show,bars:[{n:'Sales',c:'var(--c1)',v:x.r}],line:dsv==='hour'?null:{n:'Gross profit',c:'var(--c2)',v:x.g.map((v,i)=>i<=x.last?v:null)},bw:wk?46:20,tip:i=>`${x.tip(i)}|Sales: ${m(x.r[i])}${dsv==='hour'?'':'|Gross profit: '+m(x.g[i])}`,aria:x.aria}):`<p class="note" style="padding:32px 0;text-align:center">No sales in ${mName(month,1)} yet.</p>`}</section>`}
function salesSeries(mode){const d=daily(),n=d.n,mn=mName(month),today=d.last+1;
 if(mode==='day')return{lab:d.r.map((_,i)=>String(i+1)),show:i=>i===0||(i+1)%5===0,r:d.r,g:d.g,last:d.last,tip:i=>mn+' '+(i+1),aria:'Daily sales for '+mName(month,1),has:d.has};
 if(mode==='week'){const w=Math.ceil(n/7),r=Array(w).fill(0),g=Array(w).fill(0);for(let i=0;i<n;i++){const k=Math.floor(i/7);r[k]+=d.r[i];g[k]+=d.g[i]}return{lab:r.map((_,i)=>'Week '+(i+1)),show:null,r,g,last:Math.floor((today-1)/7),tip:i=>mn+' '+(i*7+1)+'–'+Math.min(n,i*7+7),aria:'Weekly sales for '+mName(month,1),has:d.has}}
 const r=Array(24).fill(0);H('sales',month).forEach(s=>{if(inM(s.date)&&s.ts)r[+phParts(new Date(s.ts)).hour]+=sAmt(s)});const hl=h=>(h%12||12)+(h%24<12?'am':'pm');return{lab:r.map((_,h)=>hl(h)),show:i=>i%4===0,r,g:r,last:23,tip:i=>hl(i)+' – '+hl(i+1),aria:'Sales by hour for '+mName(month,1),has:r.some(Boolean)}}
const V={};
V.dash=()=>{const c=calc(),pm=ymAdd(month,-1),pc=calcFor(pm),pn=mName(pm),td=lday(),day=n2(H('sales').filter(s=>s.date===td).reduce((a,s)=>a+sAmt(s),0)-S.refunds.filter(r=>r.date===td).reduce((a,r)=>a+r.amt,0)),ow=owed();
 const k=(l,v,n,cl)=>`<div class="kpi"><div class="kl">${l}</div><div class="v ${cl||''}">${v}</div><div class="note">${n}</div></div>`;
 const ms=[-5,-4,-3,-2,-1,0].map(x=>ymAdd(month,x)),cs6=ms.map(calcFor),per=c.per.filter(x=>x.u||x.r).sort((a,b)=>b.r-a.r);
 return head('Home',(S.brand||{}).name?esc(S.brand.name):'Your store at a glance',monthSel())+setup()
 +`<div class="kpis">${k('Sales today',m(day),'All payment types')}${k('Sales, '+pnm(month),m(c.rev),trend(c.rev,pc.rev,pn))}${k('Net profit, '+pnm(month),m(c.net),trend(c.net,pc.net,pn),c.net<0?'neg':'')}${k('Credit to collect',m(ow),ow?'<a href="#" onclick="go(\'credit\');return false">See customers</a>':'Nobody owes you')}</div>`
 +`<div class="cols"><div>${chartCard()}<section class="card tbl">${chd('Best sellers',mName(month,1))}${per.length?`<div class="ov"><table><thead><tr><th>Item</th><th>Sold</th><th>Sales</th><th class="hm">Cost</th>${pmH}</tr></thead><tbody>${per.slice(0,perAll?500:8).map(x=>`<tr><td>${esc(x.n)}</td><td>${qf(x.u)}</td><td>${m(x.r)}</td><td class="hm">${m(x.c)}</td><td class="${cls(x.r-x.c)}">${m(x.r-x.c)}${pmS(x.r-x.c,x.r)}</td><td class="hm">${pct(x.r-x.c,x.r)}</td></tr>`).join('')}</tbody></table></div>${per.length>8?`<div class="pad" style="padding-bottom:8px"><button class="lk" onclick="perAll=!perAll;render()">${perAll?'Show fewer':'Show all '+per.length}</button></div>`:''}`:'<p class="note end">Your best sellers show here after your first sale.</p>'}</section></div>
 <div>${attention()}<section class="card">${chd('Where the money goes',mName(month,1))}${c.refunds?li('Sales',m(c.soldTotal))+li('Refunds','−'+m(c.refunds),'neg'):''}${li(c.refunds?'Net sales':'Sales','<b>'+m(c.rev)+'</b>')}${li('Cost of items sold','−'+m(c.cogs))}${li('<b>Gross profit</b>','<b>'+m(c.gross)+'</b>',cls(c.gross))}${li('Gross margin',pct(c.gross,c.rev))}${c.loss?li('Damaged, expired or lost','−'+m(c.loss)):''}${li('Expenses','−'+m(c.ops))}${S.set.rentOn?li('Rent','−'+m(c.rent)):''}${S.set.staffOn?li('Staff','−'+m(c.staff)):''}${li('<b>Net profit</b>','<b>'+m(c.net)+'</b>',cls(c.net))}<div class="lines" style="margin:12px 0 0">${li('Stock you bought',m(c.buys))}${li('Value of stock on hand',m(stVal()))}</div></section>${taxCard(c)}
 <section class="card">${chd('Last 6 months','')}${chart({lab:ms.map(x=>mName(x)),bars:[{n:'Sales',c:'var(--c1)',v:cs6.map(x=>x.rev)},{n:'Net profit',c:'var(--c2)',v:cs6.map(x=>x.net)}],bw:34,sm:1,tip:i=>`${mName(ms[i],1)}|Sales: ${m(cs6[i].rev)}|Net profit: ${m(cs6[i].net)}`,aria:'Sales and net profit for the last 6 months'})}</section></div></div>`};
let perAll=false;const pnm=x=>x===lday().slice(0,7)?'this month':mName(x);

// ===== Sell =====
V.sell=()=>head('Sell','',sub.sell==='orders'?monthSel():'')+seg('sell',[['new','New sale'],['orders','Sales & refunds'],['shift','Shift'+(curShift()?' (open)':'')]])+(sub.sell==='orders'?ordersV():sub.sell==='shift'?shiftV():newV());
const upSell=()=>{if(!$('#sg')){render();return}$('#sg').innerHTML=gridH();$('.order').innerHTML=orderH();$('#cb').innerHTML=barH();$('#lst').innerHTML=lastH()};
function newV(){if(!S.products.length)return `<div class="card">${empty('No items to sell yet','Add the items in your store first. You can start with just a few.',`<button class="btn" onclick="go('items','items');itemD()">${I('plus')}Add an item</button>`)}</div>`;
 const C=catList().concat('No category').filter(c=>S.products.some(p=>pCat(p)===c));if(sCat&&!C.includes(sCat))sCat='';
 return `<div id="lst">${lastH()}</div><div class="sell"><section>${srch('sq','Search or scan a barcode',`oninput="sQ=this.value;$('#sg').innerHTML=gridH()" onkeydown="if(event.key==='Enter'){event.preventDefault();scan(this)}"`,sQ,'camSell()')}
 ${C.length>1?`<div class="chips" role="group" aria-label="Category"><button class="${sCat?'':'on'}" onclick="sCat='';render()">All</button>${C.map(c=>`<button class="${sCat===c?'on':''}" data-c="${esc(c)}" onclick="sCat=this.dataset.c;render()">${esc(c)}</button>`).join('')}</div>`:''}<div id="sg">${gridH()}</div></section>
 <aside class="order ${sOpen?'open':''}" aria-label="Current order">${orderH()}</aside></div><div id="cb">${barH()}</div>`}
const sList=()=>S.products.filter(p=>(!sCat||pCat(p)===sCat)&&hit(p,sQ));
function gridH(){const L=sList(),X=L.slice(0,60);if(!L.length)return `<p class="note" style="padding:24px 0;text-align:center">No item matches “${esc(sQ)}”.</p>`;
 return `<div class="grid">${X.map(p=>{const n=sCart.filter(l=>l.pid===p.id).reduce((a,l)=>a+l.qty,0),s=p.items?'':stOf(p);return `<button class="pt ${n?'on':''}" onclick="tap('${p.id}')"><b>${esc(p.name)}</b><span class="bt"><span class="pr">${m(p.price)}</span><span class="sub ${s==='out'?'neg':s==='low'?'wrn':''}">${p.items?'Bundle':s==='out'?'Out of stock':qf(p.qty)+' '+p.u+' left'}</span></span>${n?`<i>${qf(n)}</i>`:''}</button>`}).join('')}</div>${L.length>60?`<p class="note" style="margin-top:12px">Showing 60 of ${L.length}. Type in the search box to find the rest.</p>`:''}`}
function tap(id){const p=gp(id);if(!(p.units||[]).length){sAdd(id,'');return}
 dlg(p.name,()=>`<p class="note" style="margin-bottom:12px">How are you selling it?</p><div class="more"><button onclick="dClose();sAdd('${id}','')"><span><b>1 ${esc(p.u)}</b></span><b class="go" style="color:var(--tx)">${m(p.price)}</b></button>${p.units.map(x=>`<button onclick="dClose();sAdd('${id}','${x.id}')"><span><b>1 ${esc(x.n)}</b><span class="sub">${qf(x.q)} ${esc(p.u)}</span></span><b class="go" style="color:var(--tx)">${m(x.price)}</b></button>`).join('')}</div>`)}
function scan(e){const v=e.value.trim();if(!v)return;const c=findCode(v),L=sList(),one=c||(L.length===1?{pid:L[0].id}:null);if(!one){msg('No item has that barcode or name.');e.select();return}sQ='';e.value='';if(c||!(L[0].units||[]).length)sAdd(one.pid,one.k);else{tap(one.pid);upSell()}e.focus()}
function barH(){const L=sLines();return L.length&&!sOpen?`<button class="cartbar" onclick="sOpen=true;render()"><span>${qf(L.reduce((a,l)=>a+l.qty,0))} in order</span><span class="num">Review · ${m(sTot())}</span></button>`:''}
function lastH(){const l=sLast;return l?`<div class="ban good" role="status"><span><b>Sale saved, ${m(l.tot)}.</b> ${l.chg!=null?`Change: <b>${m(l.chg)}</b>.`:''}${l.cust?`${esc(l.cust)} now owes <b>${m(l.bal)}</b>.`:''}</span><button class="btn sm ghost" onclick="oRc('${l.oid}')">${l.no?'View receipt':'Make receipt'}</button></div>`:''}
const cashH=()=>{const t=sTot();if(sCash==='')return '<span class="note">Type the cash you received to see the change.</span>';const d=n2(+sCash-t);return d>=0?`<div class="tot"><span>Change</span><span class="pos">${m(d)}</span></div>`:`<div class="tot"><span>Short by</span><span class="neg">${m(-d)}</span></div>`};
const totH=()=>{const d=sDisc();return (d?li('Subtotal',m(sSub()))+li(discName(sDK,sDV),'−'+m(d),'neg'):'')+`<div class="tot"><span>Total</span><span class="num">${m(sTot())}</span></div>`};
const upTot=()=>{$('#tot').innerHTML=totH();const c=$('#chg');if(c)c.innerHTML=cashH();$('#pay').textContent='Complete sale · '+m(sTot())};
function orderH(){const L=sCart.filter(l=>gp(l.pid)),sh=sShort(),top=`<div class="oh"><h2>Order</h2><span>${L.length?`<button class="lk" onclick="sClear();upSell()">Clear</button>`:''}<button class="ib cl" aria-label="Back to items" onclick="sOpen=false;render()">${I('x')}</button></span></div>`;
 if(!L.length)return top+`<p class="note" style="padding:24px 0">Tap an item to add it here. Tap it again to add one more.</p>`;
 return top+sCart.map((l,i)=>{if(!gp(l.pid))return '';const n=esc(lName(l)),st=!l.k&&isF(gp(l.pid))?'any':1;return `<div class="ol"><span><b>${n}</b><span class="sub">${m(lPrice(l))} each${lWh(l)?' · wholesale price':''}</span></span><span class="am num">${m(lAmt(l))}</span><span class="qb"><button aria-label="One less ${n}" onclick="sSetQ(${i},${n3(l.qty-1)})">−</button><input type="number" min="0" step="${st}" inputmode="decimal" aria-label="Quantity of ${n}" value="${l.qty}" onchange="sSetQ(${i},this.value)"><button aria-label="One more ${n}" onclick="sSetQ(${i},${n3(l.qty+1)})">+</button></span><button class="ib" style="justify-self:end" aria-label="Remove ${n}" onclick="sSetQ(${i},0)">${I('trash')}</button></div>`}).join('')
 +(sh.length?`<div class="ban" style="margin:12px 0"><span>More than your stock: ${sh.map(x=>`${esc(x.p.name)} (${qf(Math.max(0,x.p.qty))} ${x.p.u} left)`).join(', ')}.</span></div>`:'')
 +`<div style="height:16px"></div><div class="k" id="pl">Payment</div><div class="pick3" role="group" aria-labelledby="pl">${PAY.map(p=>`<button class="${sPay===p[0]?'on':''}" aria-pressed="${sPay===p[0]}" onclick="sPay='${p[0]}';upSell()">${p[1]}</button>`).join('')}</div>`
 +(sPay==='cash'?f('Cash received'+OP,num('scash',sCash,`placeholder="0.00" oninput="sCash=this.value;upTot()"`))+`<div class="chips"><button onclick="sCash=String(sTot());upSell()">Exact</button>${[20,50,100,200,500,1000].filter(v=>v>=sTot()).slice(0,4).map(v=>`<button onclick="sCash='${v}';upSell()">₱${v}</button>`).join('')}</div>`:'')
 +(sPay==='other'?f('What kind of payment?',inp('spn',sPayNote,`maxlength="40" placeholder="e.g. bank transfer" oninput="sPayNote=this.value"`)):'')
 +(sPay==='utang'?f('Customer',inp('scu',sCust,`list="cul" maxlength="60" autocomplete="off" placeholder="Who will pay later?" oninput="sCust=this.value" onchange="upSell()"`),custBy(sCust)?'Owes '+m(balOf(custBy(sCust).id))+' before this order':sCust.trim()?'New customer. They will be added to your credit list.':'')+f('Paid now'+OP,num('sdn',sDown,`placeholder="0.00" oninput="sDown=this.value"`)):'')
 +`<details ${sMore?'open':''} ontoggle="sMore=this.open"><summary>Discount, customer, delivery, date</summary>${f('Discount',`<select onchange="sDK=this.value;sDV='';upSell()">${opt([['none','No discount'],['pwd','Senior/PWD, 5% (basic goods)'],['pct','Percent off'],['amt','Peso amount off']],sDK)}</select>`)}
 ${sDK==='pct'||sDK==='amt'?f(sDK==='pct'?'Percent off':'Amount off (₱)',num('sdv',sDV,`oninput="sDV=this.value;upTot()"`)):''}${sDK==='pwd'?f('Senior/PWD ID number'+OP,inp('sdo',sDno,`oninput="sDno=this.value"`)):''}
 ${sPay!=='utang'?f('Customer name'+OP,inp('scu',sCust,`list="cul" maxlength="60" autocomplete="off" oninput="sCust=this.value"`)):''}${f('Order type',`<select onchange="sType=this.value">${opt([['','Bought in store'],['pickup','Pick-up'],['deliver','Delivery']],sType)}</select>`)}${f('Note'+OP,inp('sno',sNote,`maxlength="160" placeholder="e.g. delivery address" oninput="sNote=this.value"`))}${f('Date of sale',`<input type="date" max="${lday()}" value="${sDate||lday()}" onchange="sDate=this.value">`)}</details>
 <datalist id="cul">${S.cust.map(c=>`<option value="${esc(c.name)}">`).join('')}</datalist><div id="tot" style="border-top:1px solid var(--ln)">${totH()}</div>${sPay==='cash'?`<div id="chg" aria-live="polite" style="margin:4px 0 12px">${cashH()}</div>`:'<div style="height:12px"></div>'}<div class="err" id="serr" role="alert" style="padding:0 0 8px">${esc(sErr)}</div><button class="btn big" id="pay" onclick="addSale()">Complete sale · ${m(sTot())}</button>`}

let oQ='',oLim=60;
function ordersV(){const c=calc();return `<div class="kpis">${[['Orders',c.n,''],['Sales',m(c.soldTotal),'Before refunds'],['Refunds',m(c.refunds),''],['Discounts given',m(c.disc),'']].map(x=>`<div class="kpi"><div class="kl">${x[0]}</div><div class="v">${x[1]}</div><div class="note">${x[2]}</div></div>`).join('')}</div>
 <section class="card tbl"><div class="pad">${srch('oq','Search receipt no., item or customer',`oninput="oQ=this.value;$('#ot').innerHTML=oRows()"`,oQ)}</div><div id="ot">${oRows()}</div></section><button class="lk" onclick="otherRf()">Refund an item that is not in the list</button>`}
function oRows(){const q=oQ.trim().toLowerCase(),L=orders().map(o=>({o,r:rcOf(o)})).filter(x=>!q||[x.r&&x.r.no,x.o.L[0].cust,...x.o.L.map(sName)].some(v=>v&&v.toLowerCase().includes(q)));if(!L.length)return `<p class="note end" style="padding-bottom:32px">${q?'Nothing matches your search.':'No sales in '+mName(month,1)+' yet.'}</p>`;
 let d='';return `<div class="ov"><table><thead><tr><th>Sale</th><th class="l hm">Payment</th><th class="l hm">Customer</th><th>Amount</th></tr></thead><tbody>${L.slice(0,oLim).map(({o,r})=>{const s=o.L[0],rf=n2(H('refunds').filter(x=>x.oid===o.k).reduce((a,x)=>a+x.amt,0)),day=o.date!==d?(d=o.date,`<tr><th colspan="4" class="l">${dayName(o.date)}</th></tr>`):'';return day+`<tr class="go" onclick="orderD('${o.k}')"><td><button class="nb">${o.L.slice(0,3).map(x=>esc(sName(x))+' × '+qf(x.qty)).join(', ')}${o.L.length>3?' +'+(o.L.length-3)+' more':''}</button><span class="sub">${fmtTm(o.ts)}${r?' · '+r.no:''}</span></td><td class="l hm">${esc(payLbl(s))}</td><td class="l hm">${esc(s.cust||'')}</td><td><b>${m(oTot(o))}</b>${rf?`<span class="sub neg">−${m(rf)} refunded</span>`:''}</td></tr>`}).join('')}</tbody></table></div>${L.length>oLim?`<div class="pad" style="padding-bottom:12px"><button class="lk" onclick="oLim+=100;$('#ot').innerHTML=oRows()">Show more (${L.length-oLim})</button></div>`:''}`}
const dayName=d=>(d===lday()?'Today, ':d===addDay(lday(),-1)?'Yesterday, ':'')+new Date(d+'T00:00:00').toLocaleDateString('en-PH',{weekday:'short',month:'short',day:'numeric'});
function orderD(k){const o=orderBy(k);if(!o)return;const s=o.L[0],rs=H('refunds').filter(r=>r.oid===k),disc=o.L.reduce((a,x)=>a+(x.disc||0),0),can=S.sales.includes(s)&&o.L.some(x=>x.qty-rfDone(x.id)>0);
 dlg('Sale, '+m(oTot(o)),()=>`<p class="note">${dayName(o.date)} ${fmtTm(o.ts)} · ${esc(payLbl(s))}${s.cust?' · '+esc(s.cust):''}${s.ot?' · '+(s.ot==='deliver'?'Delivery':'Pick-up'):''}</p>${s.note?`<p class="note">Note: ${esc(s.note)}</p>`:''}<div class="lines" style="margin-top:12px">${o.L.map(x=>li(esc(sName(x))+' × '+qf(x.qty),m(sAmt(x)+(x.disc||0)))).join('')}${disc?li(discName(s.dk),'−'+m(disc),'neg'):''}${li('<b>Total</b>','<b>'+m(oTot(o))+'</b>')}${s.cash!=null?li('Cash received',m(s.cash))+li('Change',m(s.chg)):''}</div>${rs.length?`<h3>Refunds</h3>${rs.map(r=>li(esc(r.n)+' × '+qf(r.qty)+`<span class="sub">${fmtTs(r.ts)}${r.reason?' · '+esc(r.reason):''}</span>`,`−${m(r.amt)}<button class="lk" style="margin-left:12px" onclick="rcD(H('rcpt').find(x=>x.rids&&x.rids.includes('${r.id}')))">Slip</button>`,'neg')).join('')}`:''}`,
 ()=>{oRc(k);return false},rcOf(o)?'View receipt':'Make receipt',()=>can?`<button class="btn danger" onclick="refundD('${k}')">Refund</button>`:'')}
function oRc(k){const o=orderBy(k);if(!o)return;let r=rcOf(o);if(!r){r=rcMake(o.L);save();if(sLast)sLast.no=r.no;render()}rcD(r)}
function refundD(k){const o=orderBy(k),Q={};if(!o)return;o.L.forEach(s=>Q[s.id]=n3(s.qty-rfDone(s.id)));let back=true,why='';const left=s=>n3(s.qty-rfDone(s.id)),tot=()=>n2(o.L.reduce((a,s)=>a+n2(sAmt(s)/s.qty*Q[s.id]),0));window.rfS=(id,v)=>{const s=o.L.find(x=>x.id===id);Q[id]=Math.min(left(s),Math.max(0,s.uq||!Number.isInteger(left(s))?n3(v):Math.floor(+v||0)));paintD()};window.rfB=v=>{back=v};window.rfW=v=>{why=v};
 dlg('Refund',()=>`<p class="note" style="margin-bottom:8px">Set to 0 anything the customer is keeping.</p>${o.L.map(s=>`<div class="ol"><span><b>${esc(sName(s))}</b><span class="sub">${left(s)?'Sold '+qf(s.qty):'Already refunded'}</span></span><span class="am num">${m(sAmt(s)/s.qty*Q[s.id])}</span>${left(s)?`<span class="qb"><button aria-label="Less" onclick="rfS('${s.id}',${n3(Q[s.id]-1)})">−</button><input type="number" aria-label="Quantity to refund" value="${Q[s.id]}" onchange="rfS('${s.id}',this.value)"><button aria-label="More" onclick="rfS('${s.id}',${n3(Q[s.id]+1)})">+</button></span>`:''}</div>`).join('')}<div class="tot" style="margin-bottom:16px"><span>Refund</span><span class="neg">${m(tot())}</span></div><label class="t"><input type="checkbox" ${back?'checked':''} onchange="rfB(this.checked)"><span>Put the items back in stock<span class="sub">Turn this off if they came back damaged or opened.</span></span></label>${f('Reason'+OP,inp('rfw',why,'maxlength="100" oninput="rfW(this.value)"'))}<p class="note">${o.L[0].pay==='utang'?(utOn(o)?'This order was on credit, so the refund is taken off what the customer owes.':'This order was on credit and its utang was already deleted, so no balance changes.'):'A refund cannot be deleted once it is saved.'}</p>`,
 ()=>{const r=doRefund(o,Q,why.trim(),back);if(!r)return 'Choose at least one item to refund.';month=lday().slice(0,7);save();render();rcD(r);msg('Refund saved.');if(S.set.autoPrint&&S.set.btName&&btOk())btPrintR(r,false);return false},'Save refund')}
function otherRf(){dlg('Refund another item',()=>pickF('rfi','')+`<div class="g2">${f('Quantity',num('rfq',1))}${f('Amount returned (₱)',num('rfa',''),'Blank = full selling price')}</div>${f('Reason'+OP,inp('rfr',''))}<p class="note">Use this only when the sale was not recorded here. The item goes back into your stock.</p>`,
 ()=>{const p=pickV('rfi'),q=+$('#rfq').value;if(!p)return 'Choose an item from the list.';if(!(q>0))return 'Type the quantity.';const a=$('#rfa').value===''?p.price*q:+$('#rfa').value;if(!(a>0))return 'Type an amount above zero.';const use=useOf(p,q),r={id:uid(),date:lday(),ts:new Date().toISOString(),pid:p.id,n:p.name,qty:q,amt:n2(a),use,cost:+(p.cost*q).toFixed(4),reason:$('#rfr').value.trim()};move(use,1);S.refunds=[r].concat(S.refunds);const sl=rfSlip([r]);month=lday().slice(0,7);save();render();rcD(sl);return false},'Save refund')}
function rcD(r,slip){if(!r)return;const b=(t,fn,c)=>`<button class="btn ${c||'ghost'}" onclick="${fn}">${t}</button>`,md=slip?'k':'rc';
 dlg(slip?'Packing slip '+r.no:r.kind==='rf'?'Refund slip':'Receipt '+r.no,()=>(slip?kHTML(r):rcHTML(r))+`<div class="more" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">${btOk()?b(I('print')+'Bluetooth printer',`btPrint('${r.id}','${md}')`):''}${isAndroid()?b('RawBT app',`rawbtPrint('${r.id}','${md}')`):''}${b('Print or save as PDF','prnt()')}${slip?b('Back to receipt',`rcD(S.rcpt.find(x=>x.id==='${r.id}')||H('rcpt').find(x=>x.id==='${r.id}'))`):b('Save or share picture',`rcImage('${r.id}')`)}${!slip&&r.kind!=='rf'?b('Packing slip',`rcD(H('rcpt').find(x=>x.id==='${r.id}'),1)`):''}</div>`,()=>true,'Done')}
function prnt(){const e=$('.db #rcp');if(!e)return;$('#prn').innerHTML=e.innerHTML;print()}

function shiftV(){const sh=curShift(),C=(S.shifts||[]).filter(x=>x.closeTs);
 const top=sh?(()=>{const t=shTot(sh.openTs);return `<section class="card"><div class="shh"><h2>Shift is open</h2><span class="tag ok">Open</span></div><p class="note" style="margin-bottom:8px">Since ${fmtTs(sh.openTs)}</p>${li('Opening cash',m(sh.openCash))}${li('Sales ('+t.n+' orders)',m(t.g))}${li('Refunds','−'+m(t.rf))}${li('GCash, Maya, credit and other','−'+m(t.nc))}${li('Credit payments collected in cash','+'+m(t.col))}${li('<b>Cash that should be in the drawer</b>','<b>'+m(sh.openCash+t.net-t.nc+t.col)+'</b>')}<div style="height:16px"></div>${shClose?`<div class="g2">${f('Cash you counted (₱)',num('sc1','','placeholder="0.00"'))}${f('Non-cash sales (₱)',num('sc2',t.nc),'Worked out for you')}</div><div class="row"><button class="btn" onclick="closeShift()">Close shift</button><button class="btn ghost" onclick="shClose=false;render()">Cancel</button></div>`:`<button class="btn" onclick="shClose=true;render()">Count the cash and close</button>`}</section>`})()
 :`<section class="card"><h2>Start a shift</h2><p class="note" style="margin-bottom:16px">Optional. Count the cash in your drawer when you start, then again when you close, and see if it matches your sales.</p>${f('Opening cash (₱)',num('sc0','','placeholder="0.00"'))}<button class="btn" onclick="openShift()">Open shift</button></section>`;
 return `<div class="cols half"><div>${top}</div><section class="card"><h2>Past shifts</h2>${C.slice(0,15).map(x=>`<div class="li"><span>${fmtTs(x.closeTs)}<span class="sub">Net sales ${m(x.net)}</span></span><button class="btn sm ghost ${x.diff<0?'neg':''}" onclick="shView('${x.id}')">${shWord(x.diff)}${x.diff?' '+m(Math.abs(x.diff)):''}</button></div>`).join('')||'<p class="note">Closed shifts show here.</p>'}</section></div>`}
function shView(id){const x=S.shifts.find(a=>a.id===id);if(x)dlg('Shift report',()=>`<p class="note" style="margin-bottom:8px">${fmtTs(x.openTs)} to ${fmtTs(x.closeTs)}</p>${li('Opening cash',m(x.openCash))}${li('Sales ('+x.count+' orders)',m(x.gross))}${li('Refunds','−'+m(x.refunds))}${li('Non-cash sales','−'+m(x.nonCash))}${li('Credit collected in cash','+'+m(x.credit||0))}${li('Should be in the drawer',m(x.expected))}${li('Cash counted',m(x.counted))}${li('<b>'+shWord(x.diff)+'</b>','<b>'+m(x.diff)+'</b>',x.diff<0?'neg':'')}`,()=>true,'Done')}

// ===== Stock =====
let invQ='',invF='all',invLim=100,hisF='all',hisQ='';
const pickF=(id,v,on)=>f('Item',wCam(inp(id,v,`list="itl" autocomplete="off" placeholder="Type a name or scan a barcode" ${on?`onchange="${on}"`:''}`),id,'change'))+`<datalist id="itl">${IT().map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist>`;
const pickV=id=>{const v=$('#'+id).value,c=findCode(v);return findName(v)||(c&&!gp(c.pid).items?gp(c.pid):null)};
V.stock=()=>head('Stock','',(sub.stock==='his'?monthSel():'')+`<button class="btn ghost" onclick="outD()">${I('up')}Stock out</button><button class="btn" onclick="recvD()">${I('down')}Receive stock</button>`)+seg('stock',[['hand','On hand'],['his','History']])+(sub.stock==='his'?hisV():handV());
const FL={all:()=>true,low:p=>stOf(p)!=='ok',out:p=>stOf(p)==='out',exp:p=>p.exp&&p.qty>0&&exDays(p)<=30};
function handV(){const A=IT();if(!A.length)return `<div class="card">${empty('No items in stock yet','Add an item, then receive stock whenever you buy more.',`<button class="btn" onclick="go('items','items');itemD()">${I('plus')}Add an item</button>`)}</div>`;
 const n=k=>A.filter(FL[k]).length;
 return `<div class="kpis"><div class="kpi"><div class="kl">Items</div><div class="v">${A.length}</div></div><div class="kpi"><div class="kl">Stock value</div><div class="v">${m(stVal())}</div><div class="note">At your cost</div></div><div class="kpi"><div class="kl">If all sold</div><div class="v">${m(A.reduce((a,p)=>a+Math.max(0,p.qty)*p.price,0))}</div><div class="note">At selling price</div></div><div class="kpi"><div class="kl">Bought, ${pnm(month)}</div><div class="v">${m(S.buys.filter(b=>inM(b.date)).reduce((a,b)=>a+b.amt,0))}</div></div></div>
 ${srch('iq','Search name, barcode, supplier or location',`oninput="invQ=this.value;$('#it').innerHTML=handRows()"`,invQ,"camTo('iq')")}<div class="chips" role="group" aria-label="Filter">${[['all','All'],['low','Needs restocking'],['out','Out of stock'],['exp','Expiring soon']].map(x=>`<button class="${invF===x[0]?'on':''}" aria-pressed="${invF===x[0]}" onclick="invF='${x[0]}';render()">${x[1]} (${n(x[0])})</button>`).join('')}</div><section class="card tbl" id="it">${handRows()}</section>`}
function handRows(){const L=IT().filter(p=>FL[invF](p)&&hit(p,invQ)).sort((a,b)=>a.name.localeCompare(b.name));if(!L.length)return `<p class="note end" style="padding:32px 16px">No items here.</p>`;
 return `<div class="ov"><table><thead><tr><th>Item</th><th>On hand</th><th class="l">Status</th><th class="l hm">Location</th><th class="l hm">Supplier</th><th class="hm">Value</th><th class="hm"><span class="sr">Actions</span></th></tr></thead><tbody>${L.slice(0,invLim).map(p=>{const s=stOf(p),d=exDays(p);return `<tr class="go" onclick="histD('${p.id}')"><td><button class="nb">${esc(p.name)}</button>${d!=null&&p.qty>0&&d<=30?`<span class="sub ${d<0?'neg':'wrn'}">${d<0?'Expired':'Expires'} ${fmtD(p.exp)}</span>`:''}</td><td><b>${qf(p.qty)}</b> ${p.u}</td><td class="l"><span class="tag ${s}">${stLab[s]}</span></td><td class="l hm">${esc(p.loc||'')}</td><td class="l hm">${esc(p.sup||'')}</td><td class="hm">${m(Math.max(0,p.qty)*p.cost)}</td><td class="hm"><button class="btn sm ghost" onclick="event.stopPropagation();countD('${p.id}')">Count</button></td></tr>`}).join('')}</tbody></table></div>${L.length>invLim?`<div class="pad" style="padding-bottom:12px"><button class="lk" onclick="invLim+=200;$('#it').innerHTML=handRows()">Show more (${L.length-invLim})</button></div>`:''}`}
function recvD(pid){const d={pid:pid||'',k:'',qty:'',amt:'',sup:'',date:lday(),exp:''};const c0=gp(d.pid);if(c0)d.sup=c0.sup||'';window.rvS=(k,v)=>{d[k]=v;const e=$('#rvp');if(e)e.innerHTML=pv()};window.rvI=()=>{const p=pickV('rvi'),cd=findCode($('#rvi').value);d.pid=p?p.id:'';d.k=p&&cd&&cd.pid===p.id?cd.k:'';if(p&&!d.sup)d.sup=p.sup||'';const tv=$('#rvi').value.trim();dErr(p?'':tv?'No item has the name or barcode “'+tv+'”. Add it first on the Items page.':'Choose an item from the list.');paintD()};
 const pv=()=>{const p=gp(d.pid);if(!p||!(d.qty>0))return '';const x=unitOf(p,d.k),q=d.qty*(x?x.q:1),q0=Math.max(0,p.qty),c=d.amt>0?(q0*p.cost+ +d.amt)/(q0+q):p.cost;return `<div class="lines">${li('New stock',qf(p.qty+q)+' '+p.u)}${d.amt>0?li('Cost of this delivery',m(d.amt/q)+' per '+p.u):''}${li('Average cost',m(c)+' per '+p.u)}${li('Profit at '+m(p.price),m(p.price-c),cls(p.price-c))}</div>`};
 dlg('Receive stock',()=>{const p=gp(d.pid);return pickF('rvi',p?p.name:'','rvI()')+`<div class="g2">${f('Quantity',num('rvq',d.qty,`oninput="rvS('qty',+this.value)"`))}${f('Counted in',`<select onchange="rvS('k',this.value)">${opt(p?[['',p.u]].concat((p.units||[]).map(x=>[x.id,x.n+' of '+qf(x.q)])):[['','pc']],d.k)}</select>`)}</div>${f('Total you paid (₱)',num('rva',d.amt,`oninput="rvS('amt',+this.value)"`),'For the whole delivery. Leave blank to keep the same cost.')}<div id="rvp">${pv()}</div><div class="g2">${f('Supplier'+OP,inp('rvs',d.sup,`list="sul" oninput="rvS('sup',this.value)"`))}${f('Date',`<input type="date" max="${lday()}" value="${d.date}" onchange="rvS('date',this.value)">`)}</div>${f('Expiry date'+OP,`<input type="date" value="${d.exp}" onchange="rvS('exp',this.value)">`)}${supL()}`},
 ()=>{if(!gp(d.pid))return 'Choose an item from the list.';if(!(d.qty>0))return 'Type how many you received.';d.sup=d.sup.trim();d.date=d.date||lday();const b=recvStock(d);month=d.date.slice(0,7);save();render();msg('Added '+qf(b.qty)+' '+b.u+' of '+b.name+'.')},'Add to stock')}
const supL=()=>`<datalist id="sul">${[...new Set(S.products.map(p=>p.sup).filter(Boolean))].map(s=>`<option value="${esc(s)}">`).join('')}</datalist>`;
function outD(pid){dlg('Stock out',()=>`<p class="note" style="margin-bottom:16px">For items that left your stock without being sold.</p>${pickF('oui',pid?gp(pid).name:'')}<div class="g2">${f('Quantity',num('ouq',''),'Per piece, kilo or other base unit')}${f('Date',`<input id="oud" type="date" max="${lday()}" value="${lday()}">`)}</div>${f('Reason',`<select id="ouw">${opt(WHY.filter(w=>w[0]!=='count').map(w=>[w[0],w[1]]))}</select>`,'Damaged, expired, used and lost items come out of your profit. Moves and returns do not.')}${f('Note'+OP,inp('oun','','maxlength="100"'))}`,
 ()=>{const p=pickV('oui'),q=n3($('#ouq').value);if(!p)return 'Choose an item from the list.';if(!(q>0))return 'Type the quantity.';if(q>p.qty)return 'You only have '+qf(Math.max(0,p.qty))+' '+p.u+' of this item.';const w=$('#ouw').value,n=$('#oun').value.trim(),dt=$('#oud').value||lday();month=dt.slice(0,7);act('Took out '+qf(q)+' '+p.u+' of '+p.name+'.',()=>{logMove(p,-q,w,n,dt);p.qty=n3(p.qty-q)})},'Save stock out')}
function countD(id){const p=gp(id);dlg('Count '+p.name,()=>`<p class="note" style="margin-bottom:16px">The app says you have <b>${qf(p.qty)} ${p.u}</b>. Count what is really there and type it below.</p>${f('Actual count ('+p.u+')',num('ctq',p.qty))}<p class="note">This corrects your stock only. If the missing items were damaged, expired or lost, use Stock out so your profit stays right.</p>`,
 ()=>{const v=$('#ctq').value;if(v===''||+v<0)return 'Type the count.';const q=n3(v);if(q===p.qty)return;act('Stock of '+p.name+' is now '+qf(q)+' '+p.u+'.',()=>{logMove(p,q-p.qty,'count','Was '+qf(p.qty));p.qty=q})},'Save count',()=>`<button class="btn ghost" onclick="recvD('${id}')">Receive</button><button class="btn ghost" onclick="outD('${id}')">Stock out</button>`)}
function hisRows(id){const L=[];const add=(t,x,n,q,u,s,fn)=>L.push({t,d:x.date,ts:x.ts||'',n,q,u,s,fn});
 S.buys.filter(b=>inM(b.date)&&(!id||b.pid===id)).forEach(b=>add('in',b,(gp(b.pid)||{}).name||b.name,b.qty,b.u,['Received',b.un,b.sup&&esc(b.sup),b.amt?m(b.amt):''].filter(Boolean).join(' · '),`buyD('${b.id}')`));
 H('moves',month).filter(x=>inM(x.date)&&(!id||x.pid===id)).forEach(x=>add(x.why==='count'?'count':'out',x,(gp(x.pid)||{}).name||x.n,x.qty,x.u,whyOf(x.why)[1]+(x.note?' · '+esc(x.note):''),S.moves.includes(x)?`moveD('${x.id}')`:''));
 const us=(R,t,lb,dir)=>R.forEach(s=>{if(!inM(s.date))return;Object.keys(s.use||{}).forEach(k=>{if(id&&k!==id)return;const p=gp(k);add(t,s,p?p.name:sName(s),dir*s.use[k],p?p.u:'',lb+(s.cust?' · '+esc(s.cust):''),S.sales.includes(s)||t==='ref'?`orderD('${s.oid||s.id}')`:'')})});us(H('sales',month),'sold','Sold',-1);us(H('refunds',month),'ref','Refund, back in stock',1);
 return L.sort((a,b)=>b.d.localeCompare(a.d)||b.ts.localeCompare(a.ts))}
function hisT(L){return L.length?`<div class="ov"><table><thead><tr><th>Item</th><th class="l">What happened</th><th>Change</th></tr></thead><tbody>${L.slice(0,200).map(x=>`<tr ${x.fn?`class="go" onclick="${x.fn}"`:''}><td>${x.fn?`<button class="nb">${esc(x.n)}</button>`:esc(x.n)}<span class="sub">${fmtD(x.d)}${x.ts?', '+fmtTm(x.ts):''}</span></td><td class="l">${x.s}</td><td><b class="${x.q>0?'pos':''}">${x.q>0?'+':'−'}${qf(Math.abs(x.q))}</b> ${x.u}</td></tr>`).join('')}</tbody></table></div>${L.length>200?'<p class="note end">Showing the latest 200.</p>':''}`:`<p class="note end" style="padding:32px 16px">Nothing in ${mName(month,1)}.</p>`}
const hisL=()=>hisRows().filter(x=>(hisF==='all'||x.t===hisF)&&(!hisQ||x.n.toLowerCase().includes(hisQ.trim().toLowerCase())));
function hisV(){return srch('hq','Search item',`oninput="hisQ=this.value;$('#ht').innerHTML=hisT(hisL())"`,hisQ)+`<div class="chips" role="group" aria-label="Filter">${[['all','Everything'],['in','Received'],['sold','Sold'],['out','Stock out'],['ref','Refunds'],['count','Counts']].map(x=>`<button class="${hisF===x[0]?'on':''}" aria-pressed="${hisF===x[0]}" onclick="hisF='${x[0]}';render()">${x[1]}</button>`).join('')}</div><section class="card tbl" id="ht">${hisT(hisL())}</section>`}
function histD(id){const p=gp(id);dlg(p.name,()=>`<div class="lines">${li('On hand','<b>'+qf(p.qty)+' '+p.u+'</b>')}${li('Cost',m(p.cost))}${li('Selling price',m(p.price))}${p.exp?li('Expiry',fmtD(p.exp)):''}</div><h3 style="margin-bottom:8px">${mName(month,1)}</h3><div class="card tbl" style="margin:0">${hisT(hisRows(id))}</div>`,()=>{itemD(id);return false},'Edit item',()=>`<button class="btn ghost" onclick="countD('${id}')">Count</button><button class="btn ghost" onclick="recvD('${id}')">Receive</button>`)}
function buyD(id){const b=S.buys.find(x=>x.id===id);if(!b)return;dlg('Delivery of '+b.name,()=>`<div class="g2">${f('Quantity ('+b.u+')',num('byq',b.qty))}${f('Total paid (₱)',num('bya',b.amt))}</div>${f('Date',`<input id="byd" type="date" value="${b.date}">`)}<p class="note">Changing this also corrects your stock.</p>`,()=>{const q=n3($('#byq').value),a=n2($('#bya').value);if(!(q>0))return 'Type the quantity.';act('Delivery updated.',()=>{fixBuy(b,q,a);b.date=$('#byd').value||b.date})},'Save',()=>`<button class="btn danger" onclick="dClose();act('Delivery deleted.',()=>{const b=S.buys.find(x=>x.id==='${id}');fixBuy(b,0,0);S.buys=S.buys.filter(x=>x!==b)})">Delete</button>`)}
function moveD(id){const x=S.moves.find(a=>a.id===id);if(!x)return;dlg(whyOf(x.why)[1],()=>li('Item',esc(x.n))+li('Change',(x.qty>0?'+':'−')+qf(Math.abs(x.qty))+' '+x.u)+li('Date',fmtD(x.date))+(x.note?li('Note',esc(x.note)):'')+(whyOf(x.why)[2]?li('Taken out of profit',m(x.cost)):''),()=>true,'Done',()=>`<button class="btn danger" onclick="dClose();act('Entry deleted and stock put back.',()=>{const x=S.moves.find(a=>a.id==='${id}'),p=gp(x.pid);if(p)p.qty=n3(p.qty-x.qty);S.moves=S.moves.filter(a=>a!==x)})">Delete</button>`)}

// ===== Items =====
let pQ='',pLim=100;
V.items=()=>head('Items','Everything you sell, with its price and cost',`<button class="btn ghost" onclick="catD()">Categories</button><button class="btn ghost" onclick="bundleD()">Add bundle</button><button class="btn" onclick="itemD()">${I('plus')}Add item</button>`)+(S.products.length?srch('pq','Search name, barcode or category',`oninput="pQ=this.value;$('#pt').innerHTML=itemRows()"`,pQ,"camTo('pq')")+`<section class="card tbl" id="pt">${itemRows()}</section>`:`<div class="card">${empty('Add your first item','You need its name, your selling price and what it costs you.',`<button class="btn" onclick="itemD()">${I('plus')}Add item</button>`)}</div>`);
function itemRows(){const L=S.products.filter(p=>hit(p,pQ)).sort((a,b)=>a.name.localeCompare(b.name));if(!L.length)return '<p class="note end" style="padding:32px 16px">No item matches your search.</p>';
 return `<div class="ov"><table><thead><tr><th>Item</th><th class="l hm">Category</th><th>Price</th><th class="hm">Cost</th>${pmH}<th class="hm">On hand</th></tr></thead><tbody>${L.slice(0,pLim).map(p=>{const g=p.price-p.cost;return `<tr class="go" onclick="${p.items?'bundleD':'itemD'}('${p.id}')"><td><button class="nb">${esc(p.name)}</button><span class="sub">${p.items?'Bundle: '+p.items.filter(i=>gp(i.pid)).map(i=>i.q+' × '+esc(gp(i.pid).name)).join(', '):[...(p.units||[]).map(u=>esc(u.n)+' '+m(u.price)),p.wq>0&&p.wp>0?p.wq+'+ at '+m(p.wp):''].filter(Boolean).join(' · ')}</span></td><td class="l hm">${esc(pCat(p))}</td><td>${m(p.price)}</td><td class="hm">${m(p.cost)}</td><td class="${cls(g)}">${m(g)}${pmS(g,p.price)}</td><td class="hm">${pct(g,p.price)}</td><td class="hm">${p.items?'':qf(p.qty)+' '+p.u}</td></tr>`}).join('')}</tbody></table></div>${L.length>pLim?`<div class="pad" style="padding-bottom:12px"><button class="lk" onclick="pLim+=200;$('#pt').innerHTML=itemRows()">Show more (${L.length-pLim})</button></div>`:''}`}
let E=null,eOpen={};
const eS=(k,v)=>{E[k]=v;const e=$('#epv');if(e)e.innerHTML=eP()},eN=(k,v)=>eS(k,v===''?'':+v);
const eP=()=>E.price>0?`<div class="lines">${li('You earn per '+esc(E.u),m(E.price-(E.cost||0)),cls(E.price-(E.cost||0)))}${li('Gross margin',pct(E.price-(E.cost||0),E.price))}</div>`:'';
function ePack(){const q=+$('#ekq').value,c=+$('#ekc').value;if(q>0&&c>0){E.cost=+(c/q).toFixed(4);$('#eco').value=n2(E.cost);eS('cost',E.cost)}}
function itemD(id,keep){const o=id&&gp(id);if(!keep){E=o?JSON.parse(JSON.stringify(o)):{name:'',cat:'',u:'pc',price:'',cost:'',qty:'',low:'',code:'',sup:'',loc:'',exp:''};E.units=E.units||[];eOpen={u:E.units.length>0,w:E.wq>0,m:false}}
 const det=(k,t,h)=>`<details ${eOpen[k]?'open':''} ontoggle="eOpen.${k}=this.open"><summary>${t}</summary>${h}</details>`;
 dlg(o?'Edit item':'Add item',()=>`${f('Item name',inp('en',E.name,`maxlength="80" placeholder="e.g. Sardines 155g" oninput="E.name=this.value"`))}<div class="g2">${f('Category',`<select onchange="E.cat=this.value">${opt([['','No category']].concat(catList().map(c=>[c,c])),E.cat)}</select>`)}${f('Sold per',`<select onchange="E.u=this.value;paintD()">${opt(UN,E.u)}</select>`)}</div>
 <div class="g2">${f('Selling price (₱)',num('epr',E.price,`oninput="eN('price',this.value)"`),'For 1 '+esc(E.u))}${f('Your cost (₱)',num('eco',E.cost===''?'':n2(E.cost),`oninput="eN('cost',this.value)"`),'For 1 '+esc(E.u))}</div>
 ${det('k','Buy it by the case? Work out the cost',`<div class="g2">${f('How many '+esc(E.u)+' in a case',num('ekq','','oninput="ePack()"'))}${f('Price of the case (₱)',num('ekc','','oninput="ePack()"'))}</div>`)}<div id="epv" style="margin-top:12px">${eP()}</div>
 <div class="g2">${o?'':f('Stock on hand now ('+esc(E.u)+')',num('eq',E.qty,`oninput="eN('qty',this.value)"`))}${f('Warn me when stock is at',num('el',E.low,`oninput="eN('low',this.value)"`))}</div>${o?`<p class="note" style="margin:-4px 0 12px">On hand: <b>${qf(o.qty)} ${o.u}</b>. Change it from the Stock page.</p>`:''}
 ${det('u','Also sell by the pack, case or sack',`<p class="note" style="margin-bottom:12px">Selling a pack takes the right number of ${esc(E.u)} out of the same stock.</p>${E.units.map((x,i)=>`<div class="lines" style="padding:12px 14px 0"><div class="g2">${f('Name',inp('un'+i,x.n,`placeholder="e.g. Case" oninput="E.units[${i}].n=this.value"`))}${f('How many '+esc(E.u)+' inside',num('uq'+i,x.q,`oninput="E.units[${i}].q=+this.value"`))}${f('Price (₱)',num('up'+i,x.price,`oninput="E.units[${i}].price=+this.value"`))}${f('Barcode'+OP,wCam(inp('uc'+i,x.code||'',`oninput="E.units[${i}].code=this.value"`),'uc'+i))}</div><button class="lk" onclick="E.units.splice(${i},1);paintD()">Remove this one</button></div>`).join('')}<button class="btn ghost" style="margin-bottom:12px" onclick="E.units.push({id:uid(),n:'',q:'',price:''});paintD()">${I('plus')}Add a pack size</button>`)}
 ${det('w','Wholesale price',`<div class="g2">${f('Buy this many or more',num('ewq',E.wq||'',`oninput="E.wq=+this.value"`))}${f('Price each (₱)',num('ewp',E.wp||'',`oninput="E.wp=+this.value"`))}</div>`)}
 ${det('m','Barcode, supplier, location, expiry',`${f('Barcode or item code'+OP,wCam(inp('ecd',E.code||'',`placeholder="Scan or type it" oninput="E.code=this.value" onkeydown="if(event.key==='Enter')event.preventDefault()"`),'ecd'))}<div class="g2">${f('Supplier'+OP,inp('esu',E.sup||'',`list="sul" oninput="E.sup=this.value"`))}${f('Shelf or location'+OP,inp('elo',E.loc||'',`placeholder="e.g. Rack A2" oninput="E.loc=this.value"`))}</div>${f('Nearest expiry date'+OP,`<input type="date" value="${E.exp||''}" onchange="E.exp=this.value">`)}${supL()}`)}`,
 ()=>{const n=E.name.trim(),cd=v=>String(v||'').trim();if(!n)return 'Type the item name.';if(S.products.some(p=>p.id!==id&&p.name.toLowerCase()===n.toLowerCase()))return 'You already have an item with that name.';if(!(E.price>0))return 'Type the selling price.';if(E.cost<0||E.qty<0)return 'Cost and stock cannot be below zero.';
  E.units=E.units.filter(x=>x.n.trim()||x.q||x.price);const bad=E.units.find(x=>!x.n.trim()||!(x.q>0)||!(x.price>0));if(bad){eOpen.u=true;paintD();return 'Each pack size needs a name, how many are inside, and a price.'}if((E.wq>0)!==(E.wp>0)){eOpen.w=true;paintD();return 'Fill in both the wholesale quantity and price, or leave both blank.'}
  E.code=cd(E.code);E.units.forEach(x=>{x.n=x.n.trim();x.code=cd(x.code)});const codes=[E.code,...E.units.map(x=>x.code)].filter(Boolean).map(bcN);if(new Set(codes).size<codes.length)return 'Two sizes of this item have the same barcode.';for(const c of codes){const h=findCode(c);if(h&&h.pid!==id)return 'That barcode already belongs to '+gp(h.pid).name+'.'}
  E.name=n;E.cost=+E.cost||0;E.low=+E.low||0;E.sup=cd(E.sup);E.loc=cd(E.loc);if(o){E.qty=o.qty;Object.keys(o).forEach(k=>delete o[k]);Object.assign(o,E)}else{E.qty=n3(E.qty);E.id=uid();S.products.push(E)}save();render();msg(o?'Saved.':n+' added.')},o?'Save':'Add item',
 ()=>o?`<button class="btn danger" onclick="delItem('${id}')">Delete</button>`:'')}
function delItem(id){const p=gp(id),b=S.products.find(x=>x.items&&x.items.some(i=>i.pid===id));if(b){dErr('This item is in the bundle “'+b.name+'”. Remove it from the bundle first.');return}dClose();act(p.name+' deleted. Its past sales stay in your reports.',()=>{S.products=S.products.filter(x=>x!==p);sCart=sCart.filter(l=>l.pid!==id)})}
let B=null;
function bundleD(id){if(!IT().length){msg('Add your items first, then group them into a bundle.');return}const o=id&&gp(id);B=o?JSON.parse(JSON.stringify(o)):{name:'',cat:'',price:'',box:'',items:[{pid:'',q:1}]};const P=IT().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>[p.id,p.name+' ('+m(p.price)+')']);
 window.bdP=()=>{const V=B.items.filter(i=>gp(i.pid)),sep=V.reduce((a,i)=>a+gp(i.pid).price*i.q,0),c=V.reduce((a,i)=>a+gp(i.pid).cost*i.q,0)+(+B.box||0);return li('If bought one by one',m(sep))+li('Your cost',m(c))+li('You earn per bundle',m((+B.price||0)-c),cls((+B.price||0)-c))};window.bdU=()=>{$('#bdp').innerHTML=bdP()};
 dlg(o?'Edit bundle':'Add bundle',()=>`<p class="note" style="margin-bottom:16px">Several items sold together at one price, like a grocery pack or gift set.</p>${f('Bundle name',inp('bn',B.name,`maxlength="80" placeholder="e.g. Noche Buena pack" oninput="B.name=this.value"`))}<div class="k">What is inside</div>${B.items.map((x,i)=>`<div class="row"><select aria-label="Item ${i+1}" style="flex:3" onchange="B.items[${i}].pid=this.value;bdU()">${opt([['','Choose an item']].concat(P),x.pid)}</select><input type="number" min="0" step="any" aria-label="Quantity" value="${x.q}" style="flex:1" oninput="B.items[${i}].q=+this.value;bdU()"><button class="ib" style="flex:none" aria-label="Remove item ${i+1}" onclick="B.items.splice(${i},1);if(!B.items.length)B.items.push({pid:'',q:1});paintD()">${I('trash')}</button></div>`).join('')}<button class="btn ghost" style="margin-bottom:16px" onclick="B.items.push({pid:'',q:1});paintD()">${I('plus')}Add another</button><div class="g2">${f('Bundle price (₱)',num('bp',B.price,`oninput="B.price=+this.value;bdU()"`))}${f('Packaging cost (₱)'+OP,num('bb',B.box,`oninput="B.box=+this.value;bdU()"`))}</div>${f('Category',`<select onchange="B.cat=this.value">${opt([['','No category']].concat(catList().map(c=>[c,c])),B.cat)}</select>`)}<div class="lines" id="bdp">${bdP()}</div>`,
 ()=>{const n=B.name.trim();if(!n)return 'Type the bundle name.';if(S.products.some(p=>p.id!==id&&p.name.toLowerCase()===n.toLowerCase()))return 'You already have an item with that name.';const L=B.items.filter(i=>gp(i.pid)&&i.q>0);if(!L.length)return 'Choose at least one item.';if(!(B.price>0))return 'Type the bundle price.';B.name=n;B.items=L;B.box=+B.box||0;sync(B);if(o)Object.assign(o,B);else{B.id=uid();S.products.push(B)}save();render();msg(o?'Saved.':n+' added.')},o?'Save':'Add bundle',()=>o?`<button class="btn danger" onclick="delItem('${id}')">Delete</button>`:'')}
function catD(){dlg('Categories',()=>`${catList().map((c,i)=>`<div class="li"><span>${esc(c)}<span class="sub">${S.products.filter(p=>p.cat===c).length} items</span></span><button class="ib" aria-label="Remove ${esc(c)}" onclick="catX(${i})">${I('trash')}</button></div>`).join('')||'<p class="note">No categories yet.</p>'}<div style="height:16px"></div>${f('New category',inp('cn','',`maxlength="30" onkeydown="if(event.key==='Enter'){event.preventDefault();dOk()}"`))}`,()=>{const v=$('#cn').value.trim().replace(/\s+/g,' ');if(!v)return 'Type a name.';if(catList().concat('No category').some(c=>c.toLowerCase()===v.toLowerCase()))return 'That category already exists.';S.set.cats=catList().concat(v);save();dErr('');paintD();render();return false},'Add category')}
function catX(i){const L=catList().slice(),n=L[i];S.products.forEach(p=>{if(p.cat===n)p.cat=''});L.splice(i,1);S.set.cats=L;save();render();paintD()}

// ===== Credit =====
let cQ='';
V.credit=()=>{const b=bals(),n=S.cust.filter(c=>n2(b[c.id])>0).length;return head('Credit (Utang)','Who owes you, and how much',`<button class="btn ghost" onclick="custD()">Add customer</button>`)+`<div class="kpis" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="kpi"><div class="kl">To collect</div><div class="v">${m(owed())}</div></div><div class="kpi"><div class="kl">Customers who owe</div><div class="v">${n}</div></div></div>`+(S.cust.length?srch('cq','Search customer',`oninput="cQ=this.value;$('#ct').innerHTML=custRows()"`,cQ)+`<section class="card tbl" id="ct">${custRows()}</section>${S.led.length?`<button class="btn danger" style="margin-top:16px" onclick="duD()">Delete all utang</button>`:''}`:`<div class="card">${empty('No customers yet','When someone will pay later, choose Credit as the payment on the Sell page. Their name and balance show up here.')}</div>`)};
function custRows(){const b=bals(),L=S.cust.filter(c=>!cQ||(c.name+' '+(c.ph||'')).toLowerCase().includes(cQ.trim().toLowerCase())).sort((x,y)=>(b[y.id]||0)-(b[x.id]||0)||x.name.localeCompare(y.name));if(!L.length)return '<p class="note end" style="padding:32px 16px">No customer matches your search.</p>';
 return `<div class="ov"><table><thead><tr><th>Customer</th><th class="l hm">Last entry</th><th>Owes</th></tr></thead><tbody>${L.map(c=>{const v=n2(b[c.id]),l=S.led.filter(x=>x.cid===c.id).pop();return `<tr class="go" onclick="custV('${c.id}')"><td><button class="nb">${esc(c.name)}</button><span class="sub">${esc(c.ph||'')}</span></td><td class="l hm">${l?fmtD(l.date):''}</td><td><b class="${v>0?'neg':''}">${v<0?'Has '+m(-v)+' extra':m(v)}</b></td></tr>`}).join('')}</tbody></table></div>`}
function custD(id){const c=id&&S.cust.find(x=>x.id===id);dlg(c?'Edit customer':'Add customer',()=>f('Name',inp('cun',c?c.name:'','maxlength="60"'))+f('Phone'+OP,inp('cup',c?c.ph||'':'','type="tel" maxlength="30"'))+(c?'':f('What they already owe (₱)'+OP,num('cub',''),'From your old list or notebook')),()=>{const n=$('#cun').value.trim(),o=custBy(n);if(!n)return 'Type the name.';if(o&&o!==c)return 'You already have a customer with that name.';const ph=$('#cup').value.trim();if(c){c.name=n;c.ph=ph}else{const x={id:uid(),name:n,ph};S.cust.push(x);const v=+$('#cub').value;if(v>0)addLed(x.id,'add',v,{note:'Old balance'})}save();render();msg('Saved.')},'Save',()=>c?`<button class="btn danger" onclick="custX('${id}')">Delete</button>`:'')}
function custX(id){const c=S.cust.find(x=>x.id===id);if(balOf(id)!==0){dErr('This customer still has a balance. Save their payment, or use Delete utang on their page.');return}dClose();act(c.name+' deleted.',()=>{S.cust=S.cust.filter(x=>x!==c);ledDrop(x=>x.cid===id)})}
// Delete utang (owner passcode): one customer (id) or everyone (no id). Sales, stock and expenses stay.
let duN=false;
function duD(id){const c=id&&S.cust.find(x=>x.id===id);if(id&&!c)return;duN=false;const v=id?balOf(id):owed(),k=id?0:new Set(S.led.map(x=>x.cid)).size;
 dlg(id?'Delete utang of '+c.name:'Delete all utang',()=>`${id?li(v<0?'Extra payment they have with you':'Owes you',m(Math.abs(v))):li('Customers with utang records',String(k))+li('Total to collect',m(v))}<p class="note" style="margin:12px 0">This removes ${id?'this customer’s':'every customer’s'} utang and payment history. Your sales, stock and expenses stay the same.${id?'':' Want a copy first? Download your Excel file in Settings, Data &amp; security.'}</p><label class="t" style="margin-bottom:12px"><input type="checkbox" ${duN?'checked':''} onchange="duN=this.checked"><span>${id?'Also delete the customer’s name':'Also delete all customer names'}</span></label>${S.set.pinH?pinIn('du_u','Owner passcode','off',"dOk()")+'<p class="note">Forgot it? Go to Settings, Data &amp; security, Reset sales.</p>':'<p class="note" style="margin-bottom:8px">Set a 6-digit owner passcode first, so staff cannot delete utang.</p>'+pinIn('du_a','New 6-digit passcode','new-password')+pinIn('du_b','Repeat passcode','new-password',"dOk()")}`,()=>{duGo(id);return false},id?'Delete utang':'Delete all utang',()=>`<button class="btn ghost" onclick="${id?`custV('${id}')`:'dClose()'}">Cancel</button>`)}
let duBusy=false;
async function duGo(id){if(duBusy)return;duBusy=true;const d=D,open=()=>D===d&&$('#dlg').open;dErr('');
 try{if(!window.crypto||!crypto.subtle){dErr('This browser cannot check a passcode securely.');return}
  if(S.set.pinH){if(Date.now()<rsUntil){dErr('Too many wrong tries. Wait a minute, then try again.');return}
   const v=$('#du_u').value,good=/^\d{6}$/.test(v)&&await pinHash(v,S.set.pinS)===S.set.pinH;if(!open())return;
   if(!good){rsTries++;if(rsTries>=5){rsUntil=Date.now()+60000;rsTries=0}$('#du_u').value='';dErr('Wrong passcode.');return}rsTries=0}
  else{const e={};if(!pinOk($('#du_a').value,$('#du_b').value,e)){dErr(e.textContent);return}await pinStore($('#du_a').value);if(!open())return}
  const c=id&&S.cust.find(x=>x.id===id),names=duN;dClose();
  act(id?'Utang of '+(c?c.name:'customer')+' deleted.':'All utang deleted.',()=>{ledDrop(x=>!id||x.cid===id);if(names)S.cust=id?S.cust.filter(x=>x.id!==id):[]})}finally{duBusy=false}}
const LK={sale:'Bought on credit',add:'Added to balance',pay:'Payment',ref:'Refund'};
function custV(id){const c=S.cust.find(x=>x.id===id);if(!c)return;const v=balOf(id),L=S.led.filter(x=>x.cid===id).slice().reverse();dlg(c.name,()=>`<div class="kpis" style="grid-template-columns:1fr"><div class="kpi"><div class="kl">${v<0?'Extra payment they have with you':'Owes you'}</div><div class="v">${m(Math.abs(v))}</div>${c.ph?`<div class="note"><a href="tel:${esc(c.ph.replace(/[^+\d]/g,''))}">${esc(c.ph)}</a></div>`:''}</div></div><div class="g2">${f('Payment received (₱)',num('lpa','',`placeholder="${v>0?v.toFixed(2):'0.00'}"`))}${f('Paid by',`<select id="lpm">${opt([['cash','Cash'],['gcash','GCash'],['paymaya','Maya'],['other','Other']])}</select>`)}</div><h3 style="margin:8px 0">History</h3>${L.map(x=>`<div class="li"><span>${LK[x.k]}${x.note?' · '+esc(x.note):''}<span class="sub">${fmtD(x.date)}${x.k==='pay'&&x.pay?' · '+payLbl(x):''}</span></span><span class="num ${ledSign(x)<0?'pos':''}">${ledSign(x)>0?'+':'−'}${m(x.amt)}</span></div>`).join('')||'<p class="note">Nothing yet.</p>'}${L.length?`<button class="lk neg" style="margin-top:8px" onclick="duD('${id}')">Delete utang</button>`:''}`,
 ()=>{const a=n2($('#lpa').value),p=$('#lpm').value;if(!(a>0))return 'Type the amount they paid.';act('Payment of '+m(a)+' from '+c.name+' saved.',()=>addLed(id,'pay',a,{pay:p}));custV(id);return false},'Save payment',()=>`<button class="btn ghost" onclick="custD('${id}')">Edit</button><button class="btn ghost" onclick="owesD('${id}')">Add to balance</button>`)}
function owesD(id){dlg('Add to balance',()=>f('Amount (₱)',num('owa',''))+f('What for?'+OP,inp('own','','maxlength="80"'))+'<p class="note">Use this for credit that was not a sale in this app. It is not counted as sales.</p>',()=>{const a=n2($('#owa').value),n=$('#own').value.trim();if(!(a>0))return 'Type the amount.';act('Added to balance.',()=>addLed(id,'add',a,{note:n}));custV(id);return false},'Add')}

// ===== Expenses =====
V.exp=()=>{const L=S.expenses.filter(e=>inM(e.date)).sort((a,b)=>b.date.localeCompare(a.date)||(b.ts||'').localeCompare(a.ts||'')),by={},c=calc();L.forEach(e=>by[e.cat]=(by[e.cat]||0)+e.amt);const C=Object.entries(by).sort((a,b)=>b[1]-a[1]);
 return head('Expenses','Costs of running the store',monthSel()+`<button class="btn" onclick="expD()">${I('plus')}Add expense</button>`)+`<div class="cols"><section class="card tbl">${chd('This month’s list'.replace('This month',mName(month)),m(c.ops))}${L.length?`<div class="ov"><table><thead><tr><th>Expense</th><th class="l hm">Note</th><th>Amount</th></tr></thead><tbody>${L.map(e=>`<tr class="go" onclick="expD('${e.id}')"><td><button class="nb">${esc(e.cat)}</button><span class="sub">${fmtD(e.date)}</span></td><td class="l hm">${esc(e.desc||'')}</td><td>${m(e.amt)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="note end" style="padding-bottom:32px">No expenses yet. The stock you buy is already counted as cost when it sells, so do not add it here.</p>'}</section><div>${C.length?`<section class="card">${chd('By type','')}${hbars(C.map(x=>({n:x[0],v:x[1],t:m(x[1])})))}</section>`:''}${fixedCard()}</div></div>`};
const EC=['Electricity & water','Transport & delivery','Plastic bags & packaging','Load & internet','Repairs & equipment','Permits & fees','Marketing','Other'];
function expD(id){const e=id&&S.expenses.find(x=>x.id===id);dlg(e?'Edit expense':'Add expense',()=>f('Type',`<select id="xc">${opt(e&&!EC.includes(e.cat)?EC.concat(e.cat):EC,e?e.cat:'')}</select>`)+`<div class="g2">${f('Amount (₱)',num('xa',e?e.amt:''))}${f('Date',`<input id="xd" type="date" value="${e?e.date:lday()}">`)}</div>`+f('Note'+OP,inp('xn',e?e.desc:'','maxlength="100"')),()=>{const a=n2($('#xa').value);if(!(a>0))return 'Type the amount.';const o={cat:$('#xc').value,amt:a,date:$('#xd').value||lday(),desc:$('#xn').value.trim()};if(e)Object.assign(e,o);else S.expenses.push({id:uid(),ts:new Date().toISOString(),...o});month=o.date.slice(0,7);save();render();msg('Expense saved.')},'Save',()=>e?`<button class="btn danger" onclick="dClose();act('Expense deleted.',()=>S.expenses=S.expenses.filter(x=>x.id!=='${id}'))">Delete</button>`:'')}

// ===== Settings, help, menu =====
V.set=()=>{const s=sub.set;return head('Settings')+seg('set',[['store','Store'],['scan','Barcode scanner'],['rc','Receipts & printer'],['tax','Tax'],['data','Data & security']])+(s==='scan'?scanSet():s==='rc'?`<div class="cols half">${rcSetCard()}</div>`:s==='tax'?`<div class="cols half">${taxSet()}</div>`:s==='data'?`<div class="cols half"><div>${xlCard()}${dlCard()}</div><div>${resetCard()}${acctCard()}</div></div>`:`<div class="cols half"><div>${brandCard()}${sellSet()}</div><div>${palCard()}${appCard()}${guest||!uidU?'':`<section class="card"><h2>Account</h2><p class="note">Signed in as <b>${esc(uEmail)}</b></p><button class="btn ghost" style="margin-top:12px" onclick="doLogout()">Log out</button></section>`}</div></div>`)};
const sellSet=()=>`<section class="card"><h2>Selling</h2><label class="t" style="margin:0"><input type="checkbox" ${S.set.strict?'checked':''} onchange="S.set.strict=this.checked;save()"><span>Stop a sale when there is not enough stock<span class="sub">When off, you only get a warning.</span></span></label></section>`;
const HELP=[['Add your items','Open Items and press Add item. Type the name, your selling price and your cost. If you buy by the case, the app works out the cost of one piece.'],['Sell by piece or by case','Inside an item, open “Also sell by the pack, case or sack”. Both come out of the same stock, so tingi and wholesale always match.'],['Use barcodes','Save the barcode on each item once: open Items, tap the item, then “Barcode, supplier, location, expiry”. After that, scan on the Sell page with your phone camera or a USB or Bluetooth scanner. Test your scanner in Settings, Barcode scanner.'],['Make a sale','Open Sell and tap the items, or scan a barcode with the camera button or a scanner. Choose the payment, type the cash received, and the change shows.'],['Sell on credit (utang)','Choose Credit as the payment and type the customer’s name. Record their payments on the Credit page.'],['Delete utang','On the Credit page, tap a customer, then Delete utang. To clear everyone, press Delete all utang below the list. You need the owner passcode.'],['Receive a delivery','Open Stock and press Receive stock. Type how many came in and the total you paid. Your stock and average cost update.'],['Record damaged or expired items','On the Stock page, press Stock out and choose the reason. Losses come out of your profit.'],['Count your stock','On the Stock page, tap an item, press Count, and type what is really on the shelf.'],['Check your cash','On Sell, open Shift. Type your opening cash, then count the drawer when you close.'],['Give a refund','On Sell, open Sales & refunds, tap the sale, then Refund.'],['Hide profit from staff','In Settings, Data & security, turn on Staff mode with a 6-digit passcode.']];
V.help=()=>head('How to use','Short answers for everyday tasks')+`<section class="card" style="max-width:760px">${HELP.map((h,i)=>`<details ${i?'':'open style="border-top:0"'}><summary>${h[0]}</summary><p style="padding-bottom:12px;max-width:65ch">${h[1]}</p></details>`).join('')}</section>`;
const NAV=[['dash','Home','home'],['sell','Sell','cart'],['stock','Stock','box'],['items','Items','tag'],['credit','Credit (Utang)','users'],['exp','Expenses','wallet'],['set','Settings','gear'],['help','How to use','help']];
V.more=()=>head('More')+`<div class="more">${NAV.filter(n=>['items','exp','set','help'].includes(n[0])).map(n=>`<button onclick="go('${n[0]}')">${I(n[2])}<b>${n[1]}</b><span class="go">${I(lkd(n[0])?'lock':'next')}</span></button>`).join('')}${guest?`<button class="need" onclick="openPackage()">${I('check')}<b>Sign up to save online</b><span class="go">${I('next')}</span></button><button onclick="leaveGuest()">${I('x')}<b>Leave guest mode</b></button>`:`<button onclick="doLogout()">${I('x')}<b>Log out</b></button>`}</div>`;
const lkd=t=>dlOn()&&['dash','stock','items'].includes(t);
const locked=()=>`<div class="card"><div class="empty">${I('lock')}<h2>Staff mode is on</h2><p>The owner has hidden this page. Selling still works.</p><button class="btn" onclick="go('set','data');setTimeout(()=>{const e=$('#dl_u');if(e)e.focus()},60)">Unlock in Settings</button></div></div>`;
function banH(){return guest?`<div class="ban"><span><b>Guest mode.</b> Nothing is saved. Closing or refreshing the page erases your data.</span><button class="btn sm need" onclick="openPackage()">Sign up to save</button></div>`:''}
function render(){if(tab!=='set'){rsOpen=false;rsConf=false;rsForgot=false;rsChg=false}if(tab!=='sell')sOpen=false;applyPal();arNeedView();S.products.forEach(sync);
 const b=S.brand||{},nm=esc(b.name||'Inventory System'),im=`<img alt="" src="${b.logo||APPLOGO}">`,low=lkd('stock')?0:IT().filter(p=>stOf(p)!=='ok').length;
 $('#top').innerHTML=`${im}<b>${nm}</b><button class="ib" aria-label="Switch light or dark mode" onclick="toggleTheme()">${I('moon')}</button>`;
 $('#side').innerHTML=`<div class="sbb">${im}<div><b>${nm}</b><span>${b.name?'Inventory System':'by NEXUSMEDIA'}</span></div></div>${NAV.map((n,i)=>(i===0?'<div class="sbh">Every day</div>':i===3?'<div class="sbh">Manage</div>':'')+`<button class="nv ${tab===n[0]?'on':''}" ${tab===n[0]?'aria-current="page"':''} onclick="go('${n[0]}')">${I(n[2])}${n[1]}${lkd(n[0])?`<span style="margin-left:auto">${I('lock')}</span>`:n[0]==='stock'&&low?`<em title="Items to restock">${low}</em>`:''}</button>`).join('')}<div class="ft">${guest?`<b>Guest mode</b>Nothing is saved.<button class="btn need" onclick="openPackage()">Sign up to save online</button><button class="btn ghost" onclick="leaveGuest()">Leave guest mode</button>`:`Signed in as<b>${esc(uEmail)}</b><button class="btn ghost" onclick="doLogout()">Log out</button>`}<button class="nv" style="margin-top:8px;padding-left:4px" role="switch" aria-checked="${effTheme()==='dark'}" onclick="toggleTheme()">${I('moon')}Dark mode: ${effTheme()==='dark'?'on':'off'}</button></div>`;
 const mt=['items','exp','set','help'].includes(tab)?'more':tab;$('#nav').innerHTML=[['dash','Home','home'],['sell','Sell','cart'],['stock','Stock','box'],['credit','Credit','users'],['more','More','more']].map(n=>`<button class="${mt===n[0]?'on':''}" ${mt===n[0]?'aria-current="page"':''} onclick="go('${n[0]}')">${I(n[2])}${n[1]}</button>`).join('');
 document.body.style.overflow=sOpen&&innerWidth<1024?'hidden':'';$('#tip').style.display='none';$('#app').innerHTML=banH()+(lkd(tab)?locked():V[tab]());status()}

// ===== Guest start =====
const SAMPLE={sari:[['Sardines 155g','Canned & instant','can',24,19.5,38,10,['Case',100,2150]],['Instant noodles','Canned & instant','pack',15,11.8,60,20,['Case',72,960]],['3-in-1 coffee','Drinks','sachet',10,7.9,90,30,['Pack',10,92]],['Shampoo sachet','Soap & toiletries','sachet',8,6.2,12,15,['Strip',12,88]],['Rice, regular milled','Rice & basics','kg',48,41,32,10,['Sack',25,1150]],['Softdrink 290ml','Drinks','bottle',20,15.5,0,12,['Case',24,440]],['Candy','Snacks','pc',1,0.7,180,50,null],['Laundry powder 70g','Soap & toiletries','sachet',12,9.3,26,12,null]],
 ware:[['Cooking oil 1L','Rice & basics','bottle',98,82,240,60,['Case',12,1080],'Rack A1'],['Bottled water 500ml','Drinks','bottle',14,8.5,960,240,['Case',24,285],'Rack B2'],['White sugar','Rice & basics','kg',78,66,420,100,['Sack',50,3600],'Floor 1'],['Canned tuna 180g','Canned & instant','can',42,34,180,200,['Case',48,1890],'Rack A3'],['Toilet paper','Household','roll',14,9.8,576,144,['Pack',12,150],'Rack C1'],['Dishwashing liquid 250ml','Household','bottle',38,29,0,48,['Case',24,840],'Rack C2'],['Powdered milk 320g','Drinks','pack',148,126,84,24,['Case',24,3360],'Rack B1']]};
let gBiz='sari';
function welcome(){dlg('Welcome',()=>`<p style="margin-bottom:16px">Try the whole app now. You are in guest mode, so nothing is saved when you close the page.</p>${f('Store name'+OP,inp('gnm',(S.brand||{}).name||'','maxlength="60"'))}<div class="k" id="gbl">What do you run?</div><div class="pick3" role="group" aria-labelledby="gbl">${[['sari','Sari-sari or mini grocery'],['ware','Warehouse or wholesale']].map(x=>`<button aria-pressed="${gBiz===x[0]}" class="${gBiz===x[0]?'on':''}" onclick="(S.brand=S.brand||{}).name=$('#gnm').value.trim();gBiz='${x[0]}';paintD()">${x[1]}</button>`).join('')}</div>`,()=>{(S.brand=S.brand||{}).name=$('#gnm').value.trim();loadSample();render();msg('Sample items added. Tap Sell to try a sale.')},'Try with sample items',()=>`<button class="btn ghost" onclick="(S.brand=S.brand||{}).name=$('#gnm').value.trim();render();go('items');itemD()">Add my own</button>`)}
function loadSample(){S.products=SAMPLE[gBiz].map(r=>({id:uid(),name:r[0],cat:r[1],u:r[2],price:r[3],cost:r[4],qty:r[5],low:r[6],units:r[7]?[{id:uid(),n:r[7][0],q:r[7][1],price:r[7][2],code:''}]:[],code:'',sup:'',loc:r[8]||'',exp:'',...(gBiz==='ware'?{wq:10,wp:n2(r[3]*.95)}:{})}))}
function startGuest(){guest=true;uidU=null;S=EMPTY();sClear();sLast=null;$('#login').style.display='none';$('#shell').style.display='';promoN=0;schedulePromo();tab='dash';render();welcome()}
function leaveGuest(){if(S.products.length&&!confirm('Leave guest mode? Everything you entered will be erased.'))return;dClose();guest=false;S=EMPTY();sClear();sLast=null;clearTimeout(promoT);showLogin('')}
$('#cam').addEventListener('close',camStop);document.addEventListener('visibilitychange',()=>{if(document.hidden)camClose()});
$('#dlg').addEventListener('close',()=>{if($('#dlg').open)return;D=null;$('.db').innerHTML=''});
// Crossing the phone/computer width redraws the page so the order panel lands in the right place.
matchMedia('(min-width:1024px)').addEventListener('change',()=>{if($('#shell').style.display!=='none')render()});
setInterval(trySync,20000);addEventListener('online',()=>{trySync();status()});addEventListener('offline',()=>status());
start();
