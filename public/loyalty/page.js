'use strict';
// The café page a customer sees after scanning the counter QR (menu, Wi-Fi, rewards, games, feedback, links),
// and the screens in "My café" that fill it. Loaded before app.js, which has the shared helpers ($, esc, I, rpc, render, go, sheet...).

const FEATURES={menu:['Menu','Your menu with photos and prices. Display only, no ordering.','book'],wifi:['Guest Wi-Fi','Network name, with the password shown on tap.','wifi'],
 games:['Mini games','Four quick games while they wait for their order.','game'],feedback:['Private feedback','A rating and a message that only you can read.','chat'],
 review:['Google review','A button to your Google review page, shown to everyone.','star'],social:['Social links','Facebook, Instagram, TikTok and more.','heart'],
 contact:['Contact and location','Call, map, opening hours and address.','pin']};
const TYPES=['Coffee shop','Milk tea shop','Restaurant','Food stall','Bakery','Bar','Shop'];
const SOCIAL={facebook:['Facebook','https://facebook.com/yourpage'],instagram:['Instagram','https://instagram.com/yourname'],tiktok:['TikTok','https://tiktok.com/@yourname'],
 youtube:['YouTube','https://youtube.com/@yourname'],x:['X','https://x.com/yourname']};

const safeUrl=u=>/^https:\/\/[^\s"'<>]+$/i.test(u||'')?u:'';
const safeImg=u=>safeUrl(u)||(guest&&/^data:image\//.test(u||'')?u:'');
const has=(s,k)=>!!(s.page&&s.page.on&&s.page.features&&s.page.features[k]===true);
const peso=n=>n===''||n==null||isNaN(n)?'':'₱'+Number(n).toLocaleString('en-PH',{minimumFractionDigits:Number(n)%1?2:0,maximumFractionDigits:2});
const accentHex=s=>/^#[0-9a-f]{6}$/i.test(s.page?.accent||'')?s.page.accent:'';
// Any colour the café picks is darkened until white text on it (and it on white) is readable: 4.5 to 1.
function readable(hex){let c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));const lum=a=>{const[r,g,b]=a.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
 while(1.05/(lum(c)+.05)<4.9)c=c.map(v=>Math.floor(v*.94));return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')}
const brandCss=s=>{const a=readable(accentHex(s)||(THEMES[s.theme]||THEMES.espresso)[1]);return `--accent:${a};--accent-soft:color-mix(in srgb,${a} 13%,#FFFCF7)`};
const logoHTML=(s,cls='logo')=>{const u=safeImg(s.page?.logo);return `<span class="${cls}">${u?`<img src="${esc(u)}" alt="">`:I('cup')}</span>`};

// Drawn stand-ins: the banner for cafés without a photo, and the sample drinks in guest mode.
const svgUri=s=>'data:image/svg+xml,'+encodeURIComponent(s);
function sceneSvg(hex){const lamp=x=>`<path d="M${x} 0v46" stroke="#fff" stroke-opacity=".5" stroke-width="2"/><path d="M${x-20} 64a20 20 0 0 1 40 0z" fill="#fff" fill-opacity=".85"/><circle cx="${x}" cy="68" r="6" fill="#FFE9B8"/><circle cx="${x}" cy="72" r="46" fill="#FFE9B8" opacity=".16"/>`;
 const cup=(x,y)=>`<path d="M${x} ${y}h22v10a10 10 0 0 1-10 10h-2a10 10 0 0 1-10-10z" fill="#fff" fill-opacity=".8"/><path d="M${x+22} ${y+3}h3a5 5 0 0 1 0 10h-4" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3"/>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 270" preserveAspectRatio="xMidYMid slice"><rect width="480" height="270" fill="${hex}"/><rect width="480" height="270" fill="#1d120a" opacity=".22"/>${lamp(110)}${lamp(240)}${lamp(370)}<path d="M40 142h170M290 142h150" stroke="#fff" stroke-opacity=".35" stroke-width="5"/>${cup(62,119)}${cup(108,119)}${cup(154,119)}${cup(312,119)}${cup(358,119)}<rect x="398" y="104" width="22" height="36" rx="4" fill="#fff" fill-opacity=".45"/><rect y="196" width="480" height="74" fill="#1d120a" opacity=".3"/><rect y="190" width="480" height="9" fill="#fff" fill-opacity=".55"/></svg>`}
const drinkSvg=(bg,a,b,hot)=>svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".15" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/></linearGradient></defs><rect width="200" height="200" fill="${bg}"/><ellipse cx="100" cy="168" rx="58" ry="9" fill="#000" opacity=".1"/>${hot?`<path d="M52 82h84v36a36 36 0 0 1-36 36h-12a36 36 0 0 1-36-36z" fill="#fff"/><path d="M136 92h8a15 15 0 0 1 0 30h-9" fill="none" stroke="#fff" stroke-width="9"/><ellipse cx="94" cy="84" rx="42" ry="11" fill="${b}"/><path d="M94 90c-13-7-9-14 0-9 9-5 13 2 0 9z" fill="${a}"/>`
 :`<path d="M66 52h68l-8 114H74z" fill="url(#g)"/><path d="M66 52h68l-8 114H74z" fill="none" stroke="#fff" stroke-width="5"/><rect x="60" y="42" width="80" height="12" rx="6" fill="#fff"/><path d="M106 42l9-30" stroke="${b}" stroke-width="7" stroke-linecap="round"/><g fill="#fff" opacity=".55"><rect x="78" y="66" width="20" height="20" rx="4" transform="rotate(12 88 76)"/><rect x="104" y="72" width="18" height="18" rx="4" transform="rotate(-14 113 81)"/></g>`}</svg>`);
const samplePage=()=>({on:true,type:'Coffee shop',about:'A small neighbourhood café in Cubao. We roast every Tuesday, and the quiet table by the window is always free before 9.',logo:'',banner:'',accent:'',
 features:{menu:true,wifi:true,games:true,feedback:true,review:true,social:true,contact:true},review_url:'https://www.google.com/maps',wifi:{ssid:'KapeKanto-Guest',pw:'kapetayo2026'},
 social:{facebook:'https://facebook.com',instagram:'https://instagram.com',tiktok:'https://tiktok.com'},contact:{phone:'0917 555 0142',address:'12 Sample St., Cubao, Quezon City',hours:'Monday to Sunday, 7 AM to 10 PM'}});
const sampleMenu=()=>[['Iced Spanish Latte',120,'Double shot, milk and condensed milk over ice.','Iced coffee',drinkSvg('#F0DFC8','#F3E3CC','#9A5B2C'),1],['Iced Caramel Macchiato',130,'Vanilla milk, espresso, caramel drizzle.','Iced coffee',drinkSvg('#F4E6D2','#7A431D','#F0DDBF'),1],
 ['Iced Americano',90,'Espresso and cold water. Strong and clean.','Iced coffee',drinkSvg('#E6DDD3','#6B4025','#3A2214'),0],['Cappuccino',110,'Equal parts espresso, milk and foam.','Hot coffee',drinkSvg('#E9D6C2','#FFF3E0','#A66A3C',1),1],['Kapeng Barako',80,'Batangas beans, brewed the old way.','Hot coffee',drinkSvg('#DCD3C8','#7A5238','#3B2416',1),0],
 ['Matcha Latte',140,'Stone-ground matcha and fresh milk.','Not coffee',drinkSvg('#E2EAD3','#7F9F5B','#EEF2DD'),1],['Ube Milk',125,'Real ube halaya, milk and ice.','Not coffee',drinkSvg('#E8DDF0','#F4EEF8','#8659A5'),0]]
 .map(([name,price,desc,cat,img,popular],i)=>({id:'s'+i,name,price,desc,cat,img,popular:!!popular}));
const sampleFeedback=t=>[{id:3,rating:5,message:'Ang bait ng barista, natandaan niya order ko!',contact:'',seen:false,at:t(4)},{id:2,rating:3,message:'Masarap ang kape, pero mahina ang aircon sa taas.',contact:'0917 555 0123',seen:false,at:t(28)},{id:1,rating:4,message:'Sana may decaf din.',contact:'',seen:true,at:t(120)}];

// =====================================================================
// What the customer sees
// =====================================================================
let pub=null,pageSlug='';
const myCard=()=>me&&pub&&me.cards.find(c=>c.shop.slug===pub.slug);
function track(kind){if(guest||session||!pub)return;const k='loy-t-'+pub.slug+'-'+kind;if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1');rpc('loy_track',{p_slug:pub.slug,p_kind:kind}).catch(()=>{})}
window.openPage=slug=>{if(guest){pageSlug=slug;go('')}else location.href='./?shop='+encodeURIComponent(slug)};

async function pageRoute(slug,h){
 if(!pub||pub.slug!==slug.toLowerCase()){render('<div class="wrap"><div class="skel"></div></div>');try{pub=await rpc('loy_shop_public',{p_slug:slug})}catch(e){pub=null}}
 // A café without a page keeps the plain sign-up screen.
 if(!pub||!(pub.page&&pub.page.on||pub.mode==='off'))return token?joinWithToken(slug):joinView(slug);
 const[tab,arg]=h.split('/');
 if(tab==='join'&&pub.mode!=='off'&&!token)return joinView(slug);
 track('open');
 const v={menu:has(pub,'menu')&&menuView,play:has(pub,'games')&&(()=>playView(arg)),feedback:has(pub,'feedback')&&feedbackView}[tab]||homeView;v();
 // Signed in already: add the card quietly, the same as scanning did before there was a page.
 if(token&&pub.mode!=='off'&&!myCard()){try{await loadMe();if(!myCard()){await rpc('loy_join',{p_token:token,p_slug:slug});await loadMe()}}catch(e){}if(v===homeView&&location.hash.length<2){app.dataset.still='1';homeView()}}}

function pageNav(cur){const c=myCard(),L=[['','home','Home',1],['menu','book','Menu',has(pub,'menu')],[token&&c?'card/'+c.code:'join','gift','Rewards',pub.mode!=='off'],['play','game','Play',has(pub,'games')],['feedback','chat','Feedback',has(pub,'feedback')]].filter(x=>x[3]);
 return L.length<2?'':`<nav class="nav" aria-label="${esc(pub.name)}" style="${brandCss(pub)}">${L.map(([k,i,l])=>`<button type="button" ${k===cur?'aria-current="page"':''} onclick="go('${esc(k)}')">${I(i)}${l}</button>`).join('')}</nav>`}
const subTop=(t)=>`<div class="top"><button class="ib" aria-label="Back to ${esc(pub.name)}" onclick="go('')">${I('back')}</button><div class="grow"><b class="top-t">${t}</b><span class="small muted">${esc(pub.name)}</span></div></div>`;
const pageWrap=(cur,h,cls='')=>render(`<div class="wrap has-nav fade ${cls}" style="${brandCss(pub)}">${h}${pageNav(cur)}</div>`);

const itemPic=m=>{const u=safeImg(m.img);return u?`<img src="${esc(u)}" alt="" loading="lazy">`:I('cup')};
function homeView(){const s=pub,p=s.page||{},c=myCard(),pop=(s.menu||[]).filter(m=>m.popular),show=(pop.length?pop:s.menu||[]).slice(0,8),ban=safeImg(p.banner),ct=p.contact||{},
  soc=has(s,'social')?Object.keys(SOCIAL).filter(k=>safeUrl(p.social?.[k])):[],rev=has(s,'review')&&safeUrl(p.review_url),wifi=has(s,'wifi')&&p.wifi?.ssid,
  map=safeUrl(ct.map)||(ct.address?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.name+' '+ct.address):''),info=has(s,'contact')&&(ct.phone||ct.email||ct.address||ct.hours||ct.website||ct.map);
 const tile=(i,t,d,act,out)=>`<${out?`a href="${esc(out)}" target="_blank" rel="noopener" onclick="${act}"`:`button type="button" onclick="${act}"`} class="tile"><span class="dot">${I(i)}</span><b>${t}</b><span>${d}</span></${out?'a':'button'}>`;
 const line=(i,l,v,href)=>`<li><span class="dot">${I(i)}</span><span class="t"><span>${l}</span>${href?`<a href="${esc(href)}" ${/^https/.test(href)?'target="_blank" rel="noopener"':''}>${esc(v)}</a>`:`<b class="full">${esc(v)}</b>`}</span></li>`;
 pageWrap('',`<div class="banner">${ban?`<img src="${esc(ban)}" alt="">`:sceneSvg(accentHex(s)||(THEMES[s.theme]||THEMES.espresso)[1])}${guest==='cafe'?`<button class="btn sm soft to-dash" onclick="pageSlug='';go('staff/shop')">${I('back')} Dashboard</button>`:''}</div>
 <div class="panel head">${logoHTML(s)}<p class="eyebrow">${esc(p.type||'Welcome')}</p><h1>${esc(s.name)}</h1>${s.tagline?`<p class="muted">${esc(s.tagline)}</p>`:''}
  ${has(s,'menu')&&s.menu.length?`<button class="btn accent" style="margin-top:18px" onclick="go('menu')">${I('book')} View menu</button>`:''}</div>
 ${s.mode!=='off'?`<button class="card-btn" onclick="go('${c?'card/'+esc(c.code):'join'}')" aria-label="${c?'Open your loyalty card':'Get your loyalty card'}">${cardHTML(s,c?c.stamps:0)}</button>
  <button class="link under" onclick="go('${c?'card/'+esc(c.code):'join'}')">${c?'Show my card at the counter':'Get this card, free'}</button>`:''}
 ${show.length?`<div class="sec-h"><h2>${pop.length?'Popular here':'On the menu'}</h2><button class="link" onclick="go('menu')">See all</button></div>
  <div class="pops">${show.map(m=>`<button class="pop" onclick="itemSheet('${esc(m.id)}')"><span class="pic">${itemPic(m)}</span><b>${esc(m.name)}</b><span>${peso(m.price)}</span></button>`).join('')}</div>`:''}
 ${has(s,'games')?`<button class="opt games" onclick="go('play')"><span class="dot">${I('game')}</span><span class="t"><b>Mini games</b><span>Four quick games while you wait</span></span><span class="emo" aria-hidden="true">⭕🥭🧠</span></button>`:''}
 ${wifi||rev||has(s,'feedback')?`<div class="tiles">${wifi?tile('wifi','Wi-Fi','See the network and password','wifiSheet()'):''}${rev?tile('star','Google review','Opens Google. Optional.',"track('review')",rev):''}${has(s,'feedback')?tile('chat','Feedback','Only the café reads it',"go('feedback')"):''}</div>`:''}
 ${p.about?`<div class="panel flat"><h2>About</h2><p class="muted pre" style="margin-top:8px">${esc(p.about)}</p></div>`:''}
 ${info?`<div class="panel flat"><h2>Visit us</h2><ul class="list lines">${ct.hours?line('clock','Open',ct.hours):''}${ct.phone?line('phone','Call',ct.phone,'tel:'+ct.phone.replace(/[^\d+]/g,'')):''}${ct.address||map?line('pin','Location',ct.address||'Open the map',map):''}${ct.email?line('mail','Email',ct.email,'mailto:'+ct.email):''}${safeUrl(ct.website)?line('link','Website',ct.website.replace(/^https:\/\/|\/$/g,''),ct.website):''}</ul></div>`:''}
 ${soc.length?`<div class="soc"><span class="small muted">Follow us</span>${soc.map(k=>`<a class="pill" href="${esc(p.social[k])}" target="_blank" rel="noopener">${SOCIAL[k][0]}</a>`).join('')}</div>`:''}
 <p class="foot">${token&&!guest?'<a href="./">All my cards</a> · ':''}Page by <a href="/">NEXUSMEDIA</a></p>`,'page')}

function menuView(){track('menu');const L=pub.menu||[],cats=[...new Set(L.map(m=>m.cat||'Menu'))];
 pageWrap('menu',`${subTop('Menu')}${cats.length>1?`<div class="chips">${cats.map((c,i)=>`<button type="button" onclick="document.getElementById('cat${i}').scrollIntoView({behavior:'smooth'})">${esc(c)}</button>`).join('')}</div>`:''}
 ${cats.map((c,i)=>`<section id="cat${i}" class="cat"><h2>${esc(c)}</h2>${L.filter(m=>(m.cat||'Menu')===c).map(m=>`<button class="item" onclick="itemSheet('${esc(m.id)}')"><span class="pic">${itemPic(m)}</span><span class="t"><b>${esc(m.name)}</b>${m.desc?`<span>${esc(m.desc)}</span>`:''}</span><span class="pr">${peso(m.price)}</span></button>`).join('')}</section>`).join('')||'<p class="lead">The menu is coming soon.</p>'}
 ${L.length?'<p class="small muted" style="margin-top:24px;text-align:center">Order at the counter. Prices can change.</p>':''}`)}
window.itemSheet=id=>{const m=pub.menu.find(x=>x.id===id);if(!m)return;sheet(`<div style="${brandCss(pub)}"><div class="big-pic">${itemPic(m)}</div><div class="sheet-h" style="margin:18px 0 6px;align-items:flex-start"><h2 id="sheet-t">${esc(m.name)}</h2><b class="price-b">${peso(m.price)}</b></div>
 ${m.desc?`<p class="muted pre">${esc(m.desc)}</p>`:''}<button class="btn ghost" style="margin-top:20px" onclick="closeSheet()">Close</button></div>`)};

window.wifiSheet=()=>{track('wifi');const w=pub.page.wifi;sheet(`<div style="${brandCss(pub)}"><div class="sheet-h"><h2 id="sheet-t">Guest Wi-Fi</h2><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div>
 <div class="kv"><span><small>Network</small><b>${esc(w.ssid)}</b></span></div>
 ${w.pw?`<div class="kv"><span><small>Password</small><b id="wpw">••••••••</b></span><button class="btn sm soft" id="wsh">Show</button></div><button class="btn accent" style="margin-top:14px" id="wcp">${I('link')} Copy password</button>`:'<p class="muted">No password needed.</p>'}
 <p class="small muted" style="margin-top:14px">Open your phone's Wi-Fi settings, choose the network and paste the password.</p></div>`);
 if(w.pw){$('#wsh').onclick=e=>{const on=e.target.textContent==='Show';$('#wpw').textContent=on?w.pw:'••••••••';e.target.textContent=on?'Hide':'Show'};
  $('#wcp').onclick=async()=>{try{await navigator.clipboard.writeText(w.pw);toast('Password copied.')}catch(e){$('#wpw').textContent=w.pw;toast('Could not copy. The password is shown above.')}}}};

function feedbackView(){let r=0;const rev=has(pub,'review')&&safeUrl(pub.page.review_url),W=['','Bad','Not great','Okay','Good','Loved it'];
 const google=rev?`<div class="panel flat" style="margin-top:20px;text-align:center"><p>Want to share it publicly too?</p><a class="btn ghost" style="margin-top:12px" href="${esc(rev)}" target="_blank" rel="noopener" onclick="track('review')">${I('star')} Write a Google review</a></div>`:'';
 pageWrap('feedback',`${subTop('Tell us how we did')}<form class="panel stack" novalidate id="fbf"><p class="muted">This goes privately to ${esc(pub.name)}. You can stay anonymous.</p>
 <fieldset class="stars"><legend>Your rating</legend><div>${[1,2,3,4,5].map(n=>`<label><input class="sr" type="radio" name="r" value="${n}">${I('star')}<span class="sr">${n} of 5, ${W[n]}</span></label>`).join('')}</div><p class="small muted" id="fbw" aria-live="polite">Tap a star</p></fieldset>
 <label class="f"><span>Anything to share? <span class="muted" style="font-weight:400">(optional)</span></span><textarea id="fbm" maxlength="1000" rows="4"></textarea></label>
 <label class="check"><input type="checkbox" id="fbc"><span>I'd like a reply</span></label>
 <label class="f" id="fbcw" hidden><span>Mobile number or email</span><input id="fbct" maxlength="120" autocomplete="off"></label>
 <p class="alert" id="fberr" role="alert"></p><button class="btn accent">Send feedback</button></form>${google}`);
 app.querySelectorAll('.stars input').forEach(i=>i.onchange=()=>{r=+i.value;app.querySelectorAll('.stars label').forEach((l,x)=>l.classList.toggle('on',x<r));$('#fbw').textContent=W[r];$('#fberr').textContent=''});
 $('#fbc').onchange=e=>{$('#fbcw').hidden=!e.target.checked;if(e.target.checked)$('#fbct').focus()};
 $('#fbf').onsubmit=async e=>{e.preventDefault();const say=t=>{$('#fberr').textContent=t},b=e.target.querySelector('.btn.accent');say('');if(!r)return say('Tap a star first.');
  const ct=$('#fbc').checked?$('#fbct').value.trim():'';if($('#fbc').checked&&!ct)return say('Type a number or email so the café can reply.');
  busy(b,true);try{await rpc('loy_send_feedback',{p_slug:pub.slug,p_rating:r,p_message:$('#fbm').value,p_contact:ct});
   pageWrap('feedback',`${subTop('Tell us how we did')}<div class="panel" style="text-align:center;padding:36px 20px"><div class="dot ok" style="margin:0 auto 14px;width:56px;height:56px">${I('check')}</div><h2>Thank you!</h2><p class="muted" style="margin-top:6px">${esc(pub.name)} has your message.</p></div>${google}<button class="btn ghost" style="margin-top:16px" onclick="go('')">Back to ${esc(pub.name)}</button>`)}
  catch(x){busy(b,false);say(errMsg(x))}}}

// ---------- mini games: all on the phone, no prizes, no sign-in ----------
const GAMES={ttt:['Tic tac toe','Against the computer or a friend.','⭕'],memory:['Memory match','Find the pairs of Pinoy favourites.','🥭'],word:['Hulaan ang salita','Four pictures, one Tagalog word.','🖼️'],quiz:['Pinoy quick quiz','8 quick questions.','🧠']};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function playView(g){if(!GAMES[g])return pageWrap('play',`${subTop('Games')}<h1>Play while you <em>wait</em></h1><p class="lead">Just for fun. No prizes, no sign-in.</p><div class="tiles" style="margin-top:22px">${Object.entries(GAMES).map(([k,[t,d,e]])=>`<button class="tile" onclick="go('play/${k}')"><span class="dot emo1" aria-hidden="true">${e}</span><b>${t}</b><span>${d}</span></button>`).join('')}</div>`);
 track('game');pageWrap('play',`<div class="top"><button class="ib" aria-label="All games" onclick="go('play')">${I('back')}</button><b class="top-t grow">${GAMES[g][0]}</b></div><div id="g"></div>`);({ttt:gTtt,memory:gMemory,word:gWord,quiz:gQuiz})[g]($('#g'))}
const again=(t,fn)=>{window.gAgain=fn;return `<div class="panel" style="text-align:center;margin-top:18px" role="status"><h2>${t}</h2><button class="btn accent" style="margin-top:14px" onclick="gAgain()">Play again</button></div>`};
function gTtt(el){const L=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];let b,turn,duo=false,wait=0;const win=()=>{for(const l of L)if(b[l[0]]&&l.every(i=>b[i]===b[l[0]]))return l};
 const start=()=>{b=Array(9).fill('');turn='X';wait++;paint()};
 const paint=()=>{const w=win(),full=b.every(Boolean),done=w||full,M={X:'✕',O:'◯'};el.innerHTML=`<div class="seg" role="group" aria-label="Play against"><button aria-pressed="${!duo}" data-d="">Computer</button><button aria-pressed="${duo}" data-d="1">A friend</button></div>
  <p class="g-say" aria-live="polite">${done?'':duo?`${M[turn]} to move`:turn==='X'?'Your move':'Thinking…'}</p><div class="ttt">${b.map((v,i)=>`<button data-i="${i}" class="${v}${w&&w.includes(i)?' w':''}" aria-label="Square ${i+1}${v?', '+v:''}" ${v||done?'disabled':''}>${M[v]||''}</button>`).join('')}</div>${done?again(w?duo?`${M[b[w[0]]]} wins!`:b[w[0]]==='X'?'You win!':'The computer wins':'It\'s a draw',start):''}`;
  if(w&&(duo||b[w[0]]==='X'))burst();el.querySelectorAll('.seg button').forEach(x=>x.onclick=()=>{duo=!!x.dataset.d;start()});el.querySelectorAll('.ttt button').forEach(x=>x.onclick=()=>{if(duo||turn==='X')move(+x.dataset.i)})};
 const move=i=>{if(b[i]||win())return;b[i]=turn;turn=turn==='X'?'O':'X';paint();if(!duo&&turn==='O'&&!win()&&!b.every(Boolean)){const my=wait;setTimeout(()=>{if(my===wait&&el.isConnected)move(pick())},450)}};
 // Wins or blocks when it can, but takes a random square now and then so people can beat it.
 const pick=()=>{const free=b.map((v,i)=>v?-1:i).filter(i=>i>=0);for(const p of['O','X'])for(const i of free){b[i]=p;const w=win();b[i]='';if(w)return i}return !b[4]&&Math.random()<.6?4:shuffle(free)[0]};
 start()}
function gMemory(el){const start=()=>{const N={'🥭':'mangga','🍌':'saging','🥥':'buko','🦐':'hipon','☕':'kape','🍧':'halo-halo','🚌':'bus','🌴':'palma'},S=shuffle(Object.keys(N)).slice(0,6),D=shuffle([...S,...S]);let open=[],got=new Set(),tries=0,lock=false;
  el.innerHTML=`<p class="g-say" aria-live="polite" id="ms">Find 6 pairs</p><div class="mem">${D.map((e,i)=>`<button data-i="${i}" aria-label="Card ${i+1}, face down"><span>${e}</span></button>`).join('')}</div><div id="me"></div>`;
  const B=[...el.querySelectorAll('.mem button')],face=(i,on)=>{B[i].classList.toggle('on',on);B[i].setAttribute('aria-label',`Card ${i+1}, ${on?N[D[i]]:'face down'}`)};
  B.forEach((x,i)=>x.onclick=()=>{if(lock||open.includes(i)||got.has(D[i]))return;face(i,true);open.push(i);if(open.length<2)return;tries++;const[a,c]=open;
   if(D[a]===D[c]){got.add(D[a]);open=[];B[a].classList.add('ok');B[c].classList.add('ok');vib(30)}else{lock=true;setTimeout(()=>{face(a,false);face(c,false);open=[];lock=false},800)}
   $('#ms').textContent=`${got.size} of 6 pairs · ${tries} ${tries===1?'try':'tries'}`;if(got.size===6){burst();$('#me').innerHTML=again(`Done in ${tries} tries!`,start)}})};start()}
function gWord(el){const W=shuffle([['KAPE','☕🫘🥛🌅'],['DAGAT','🌊🐠🏖️🚤'],['ULAN','🌧️☔🐸⛈️'],['PASKO','🎄🎁⭐🎶'],['ISDA','🐟🎣🐠🍣'],['PUSO','❤️💘💓💌'],['GUBAT','🌳🦌🍃🐒'],['TINAPAY','🍞🥐🥖🥪'],['BAHAY','🏠🔑🛏️🚪'],['HALAMAN','🌱🪴🌿🌵'],['PRUTAS','🍎🍌🍇🥭'],['BITUIN','⭐🌟✨🌌']]);let n=0,score=0;
 const next=()=>{const[w,p]=W[n%W.length];let used=[];const tiles=shuffle([...w,...shuffle([...'AEIOBDGKLMNPRSTY']).slice(0,Math.max(3,12-w.length))]);
  const paint=msg=>{el.innerHTML=`<p class="g-say" aria-live="polite">${msg||`${score} solved · ${w.length} letters`}</p><div class="pics">${[...new Intl.Segmenter('en',{granularity:'grapheme'}).segment(p)].map(x=>`<span>${x.segment}</span>`).join('')}</div>
   <div class="slots">${[...w].map((_,i)=>`<button data-s="${i}" aria-label="Letter ${i+1}">${used[i]!=null?tiles[used[i]]:''}</button>`).join('')}</div><div class="keys">${tiles.map((t,i)=>`<button data-k="${i}" ${used.includes(i)?'disabled':''}>${t}</button>`).join('')}</div><button class="link" style="display:block;margin:10px auto 0" id="skip">Skip this one</button>`;
   el.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{used.splice(+b.dataset.s,1);paint()});$('#skip').onclick=()=>{n++;next()};
   el.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{if(used.length>=w.length)return;used.push(+b.dataset.k);if(used.length<w.length)return paint();
    if(used.map(i=>tiles[i]).join('')===w){score++;n++;burst();vib(40);paint(`Tama! ${w}`);el.querySelectorAll('button').forEach(x=>x.disabled=true);setTimeout(()=>el.isConnected&&next(),1300)}else paint('Not that one. Tap a letter to take it out.')})};paint()};next()}
function gQuiz(el){const start=()=>{const Q8=shuffle([['Ano ang pambansang bulaklak ng Pilipinas?','Sampaguita','Gumamela','Rosas'],['Saang probinsya kilala ang kapeng barako?','Batangas','Cebu','Palawan'],['Ano ang pinakamataas na bundok sa Pilipinas?','Mount Apo','Mount Pulag','Mayon'],['Nasaan ang Chocolate Hills?','Bohol','Iloilo','Batanes'],['Saan galing ang tablea?','Cacao','Kape','Niyog'],['Aling lungsod ang tinatawag na City of Pines?','Baguio','Tagaytay','Davao'],['Nasaan ang Bulkang Mayon?','Albay','Laguna','Bukidnon'],['Ano ang ube?','Purple yam','Purple corn','Isang uri ng saging'],['Ano ang kabisera ng Pilipinas?','Manila','Cebu City','Davao City'],['Ilan ang sinag ng araw sa ating watawat?','8','3','7'],['Anong prutas ang tinatawag na buko kapag bata pa?','Niyog','Langka','Papaya'],['Sino ang sumulat ng Noli Me Tangere?','Jose Rizal','Andres Bonifacio','Apolinario Mabini']]).slice(0,8);let n=0,score=0;
  const ask=()=>{if(n>=8){if(score>=6)burst();el.innerHTML=again(`${score} of 8 ${score>=6?'Ang galing!':score>=4?'Pwede na!':'Bawi next cup!'}`,start);return}const[q,a,...x]=Q8[n];
   el.innerHTML=`<div class="progress"><i style="width:${n/8*100}%"></i></div><p class="g-say">Question ${n+1} of 8</p><h2 style="margin:4px 0 18px">${q}</h2><div class="ans">${shuffle([a,...x]).map(o=>`<button>${o}</button>`).join('')}</div><p class="g-say" aria-live="polite" id="qs"></p>`;
   el.querySelectorAll('.ans button').forEach(b=>b.onclick=()=>{const ok=b.textContent===a;if(ok)score++;el.querySelectorAll('.ans button').forEach(z=>{z.disabled=true;if(z.textContent===a)z.classList.add('ok')});if(!ok)b.classList.add('no');$('#qs').textContent=ok?'Tama!':'Ang sagot: '+a;n++;setTimeout(()=>el.isConnected&&ask(),1300)})};ask()};start()}

// =====================================================================
// "My café" screens that fill the page
// =====================================================================
async function savePage(patch){shop=await rpc('loy_save_page',{p_page:{...(shop.page||{}),...patch}});pub=null;return shop}
const editTop=(t,d)=>`<div class="top"><button class="ib" aria-label="Back to My café" onclick="go('staff/shop')">${I('back')}</button><span class="pill">My café</span></div><h2>${t}</h2><p class="muted" style="margin:6px 0 20px">${d}</p>`;
const editWrap=h=>render(`<div class="wrap has-nav fade">${h}${nav('shop')}</div>`);
const field=(id,l,v,o={})=>`<label class="f"><span>${l}</span><input id="${id}" value="${esc(v||'')}" maxlength="${o.max||200}" placeholder="${esc(o.ph||'')}" type="${o.type||'text'}" ${o.mode?`inputmode="${o.mode}"`:''} autocomplete="off" autocapitalize="${o.type==='url'?'off':'sentences'}">${o.help?`<small>${o.help}</small>`:''}</label>`;
// People paste "facebook.com/kape" or an http link: make it https. Returns null when it is not a link at all.
const fixUrl=v=>{v=v.trim();if(!v)return '';v=v.replace(/^http:\/\//i,'https://');if(!/^https:\/\//i.test(v))v='https://'+v;return safeUrl(v)&&/^https:\/\/[^/]+\.[a-z]{2,}/i.test(v)?v:null};
const previewBtn=()=>guest?`<button class="btn ghost" onclick="openPage('${esc(shop.slug)}')">${I('eye')} See it as a customer</button>`:`<a class="btn ghost" href="./?shop=${esc(shop.slug)}" target="_blank" rel="noopener">${I('eye')} See it as a customer</a>`;

function setupList(){const p=shop.page||{},f=p.features||{};return [[p.on,'Turn on your café page','page'],[p.logo,'Add your logo','brand'],[p.banner,'Add a photo of your café','brand'],[(shop.menu||[]).length||f.menu===false,'Add your menu','menu'],[p.wifi?.ssid||f.wifi===false,'Add your guest Wi-Fi','links'],[p.review_url||f.review===false,'Add your Google review link','links']]}
function shopHub(){const p=shop.page||{},todo=setupList(),done=todo.filter(x=>x[0]).length,n=(shop.menu||[]).length,m=shop.mode||'stamps';
 const row=(to,i,t,d,b)=>`<button class="opt row-opt" onclick="go('staff/${to}')"><span class="dot">${I(i)}</span><span class="t"><b>${t}</b><span>${d}</span></span>${b?`<span class="pill ok">${b}</span>`:''}${I('back','i chev')}</button>`;
 return `${done<todo.length?`<div class="panel" style="margin-bottom:20px"><div class="row" style="justify-content:space-between"><h3>Set up your café page</h3><span class="small muted">${done} of ${todo.length}</span></div><div class="progress" style="margin:12px 0 6px"><i style="width:${done/todo.length*100}%"></i></div>
  <ul class="todo">${todo.map(([ok,t,to])=>`<li class="${ok?'ok':''}">${ok?`<span>${I('check')}${t}<span class="sr">, done</span></span>`:`<button onclick="go('staff/${to}')"><i></i>${t}</button>`}</li>`).join('')}</ul></div>`:''}
 <div class="hub">${row('page','phone2','Café page',p.on?'On. Customers see it when they scan.':'Off. The QR opens only the stamp card.')}
 ${row('brand','brush','Logo, photo and colour','Make the page look like your café')}
 ${row('menu','book','Menu',n?`${n} ${n===1?'item':'items'}`:'Add photos and prices')}
 ${row('design','gift','Loyalty card',m==='off'?'Off':m==='points'?`Points: ${shop.points_needed} for a reward`:`Stamps: ${shop.stamps_needed} for a reward`)}
 ${row('links','wifi','Wi-Fi, reviews and links','Google review, socials, contact')}
 ${row('feedback','chat','Feedback','Private messages from customers',ov?.feedback_new?ov.feedback_new+' new':'')}</div><div style="margin-top:14px">${p.on?previewBtn():''}</div>`}

function pageTab(){const p=shop.page||{},f=p.features||{},on=!!p.on;
 editWrap(`${editTop('Café page','One QR code opens everything you switch on here.')}<form class="stack" id="pf"><label class="tog main"><span class="t"><b>Show my café page</b><span>When off, the QR opens only the stamp card.</span></span><input type="checkbox" role="switch" id="pon" ${on?'checked':''}></label>
 <div class="togs">${Object.entries(FEATURES).map(([k,[t,d,i]])=>`<label class="tog"><span class="dot">${I(i)}</span><span class="t"><b>${t}</b><span>${d}</span></span><input type="checkbox" role="switch" data-k="${k}" ${f[k]!==false?'checked':''}></label>`).join('')}</div>
 <p class="small muted">Wi-Fi, reviews and links show only after you fill them in. Switch loyalty on or off under Loyalty card.</p><p class="alert" id="perr3" role="alert"></p><button class="btn accent">Save</button>${on?previewBtn():''}</form>`);
 $('#pf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('.btn.accent'),nf={};app.querySelectorAll('[data-k]').forEach(x=>nf[x.dataset.k]=x.checked);busy(b,true);
  try{await savePage({on:$('#pon').checked,features:nf});toast(shop.page.on?'Your café page is on.':'Saved. The page is off.');go('staff/shop')}catch(x){busy(b,false);$('#perr3').textContent=errMsg(x)}}}

// Photos are cropped and shrunk on the phone before upload, so they stay small and load fast.
async function shrink(file,w,h){let bm;try{bm=await createImageBitmap(file)}catch(e){throw new Error('That photo could not be opened. Try a JPG or PNG.')}
 const k=Math.max(w/bm.width,h/bm.height),s=Math.min(1,1/k),c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
 const dw=bm.width*k*s,dh=bm.height*k*s;x.drawImage(bm,(c.width-dw)/2,(c.height-dh)/2,dw,dh);return c}
async function upload(file,w,h){const c=await shrink(file,w,h);if(guest)return c.toDataURL('image/jpeg',.8);
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.82)),path=`${session.user.id}/${crypto.randomUUID()}.jpg`,{error}=await sb.storage.from('loy').upload(path,blob,{contentType:'image/jpeg',cacheControl:'31536000'});
 if(error)throw error;return sb.storage.from('loy').getPublicUrl(path).data.publicUrl}
const dropPhoto=u=>{const m=!guest&&String(u||'').match(/\/public\/loy\/(.+)$/);if(m)sb.storage.from('loy').remove([decodeURIComponent(m[1])]).catch(()=>{})};
const photoF=(id,l,u,cls,help)=>`<div class="f"><span id="${id}-l">${l}</span><div class="ph ${cls}" id="${id}-v">${u?`<img src="${esc(u)}" alt="">`:I('image')}</div><div class="row" style="margin-top:10px"><label class="btn sm soft">${I('image')} Choose photo<input class="sr" type="file" accept="image/*" id="${id}" aria-labelledby="${id}-l"></label><button type="button" class="link" id="${id}-x" ${u?'':'hidden'}>Remove</button></div><small>${help}</small></div>`;
// Uploads right away, and tells cb the new address ('' when removed).
function bindPhoto(id,w,h,cb,say){const v=$('#'+id+'-v'),x=$('#'+id+'-x');$('#'+id).onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;say('');v.classList.add('load');try{const u=await upload(f,w,h);v.innerHTML=`<img src="${esc(u)}" alt="">`;x.hidden=false;cb(u)}catch(err){say(errMsg(err))}v.classList.remove('load')};
 x.onclick=()=>{v.innerHTML=I('image');x.hidden=true;cb('')}}

function brandTab(){const p=shop.page||{};let v={logo:p.logo||'',banner:p.banner||'',accent:accentHex(shop)};const base=()=>v.accent||(THEMES[shop.theme]||THEMES.espresso)[1];
 editWrap(`${editTop('Logo, photo and colour','This is the first thing customers see.')}<form class="stack" id="bf" style="--gap:22px">${photoF('blg','Logo',safeImg(v.logo),'sq','Square works best.')}${photoF('bbn','Photo of your café',safeImg(v.banner),'wide','A wide photo of your counter or front. Without one, we show a drawing in your colour.')}
 <label class="f"><span>Main colour</span><div class="row"><input type="color" id="bac" value="${base()}"><button type="button" class="link" id="bacx">Use the card colour</button></div><small>For buttons and your loyalty card. Very light colours are darkened a little so text stays readable.</small></label>
 <label class="f"><span>Type of business</span><select id="bty">${TYPES.map(t=>`<option ${t===p.type?'selected':''}>${t}</option>`).join('')}</select></label>
 <label class="f"><span>About <span class="muted" style="font-weight:400">(optional)</span></span><textarea id="bab" rows="4" maxlength="600" placeholder="A short story about your café">${esc(p.about||'')}</textarea></label>
 <p class="small muted">Change your café name and tagline under <button type="button" class="link inline" onclick="go('staff/design')">Loyalty card</button>.</p><p class="alert" id="berr" role="alert"></p><button class="btn accent">Save</button></form>`);
 const say=t=>{$('#berr').textContent=t};bindPhoto('blg',256,256,u=>v.logo=u,say);bindPhoto('bbn',1200,675,u=>v.banner=u,say);$('#bac').oninput=e=>v.accent=e.target.value;$('#bacx').onclick=()=>{v.accent='';$('#bac').value=base()};
 $('#bf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('.btn.accent:not(label)');busy(b,true);try{await savePage({...v,type:$('#bty').value,about:$('#bab').value.trim()});for(const k of['logo','banner'])if(p[k]&&p[k]!==v[k])dropPhoto(p[k]);toast('Saved.');go('staff/shop')}catch(x){busy(b,false);say(errMsg(x))}}}

function linksTab(){const p=shop.page||{},w=p.wifi||{},s=p.social||{},c=p.contact||{};
 editWrap(`${editTop('Wi-Fi, reviews and links','Leave anything empty and it stays hidden.')}<form class="stack" id="lf"><h3>Guest Wi-Fi</h3>${field('lws','Network name',w.ssid,{max:32,ph:'KapeKanto-Guest'})}${field('lwp','Password',w.pw,{max:63,help:'Anyone who opens your page can see it. Use a separate guest network, not the one your POS uses.'})}
 <h3 class="mt">Google review</h3>${field('lrv','Your review link',p.review_url,{type:'url',ph:'https://g.page/r/.../review',help:'In your Google Business Profile, tap “Ask for reviews” and copy the link. Google does not allow giving rewards for reviews.'})}
 <h3 class="mt">Social pages</h3>${Object.entries(SOCIAL).map(([k,[l,ph]])=>field('ls-'+k,l,s[k],{type:'url',ph})).join('')}
 <h3 class="mt">Contact and location</h3>${field('lch','Opening hours',c.hours,{max:120,ph:'Monday to Sunday, 7 AM to 10 PM'})}${field('lcp','Phone',c.phone,{max:30,type:'tel',ph:'0917 123 4567'})}${field('lce','Email',c.email,{max:120,type:'email'})}${field('lca','Address',c.address,{max:160})}${field('lcm','Google Maps link',c.map,{type:'url',help:'Optional. Without it, the map searches your address.'})}${field('lcw','Website',c.website,{type:'url'})}
 <p class="alert" id="lerr" role="alert"></p><button class="btn accent">Save</button></form>`);$('#lf').noValidate=true;
 $('#lf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('.btn.accent'),g=i=>$('#'+i).value.trim(),bad=[],U=(i,l)=>{const u=fixUrl(g(i));if(u===null){bad.push(l);$('#'+i).closest('.f').classList.add('err')}else $('#'+i).closest('.f').classList.remove('err');return u||''};
  const patch={wifi:{ssid:g('lws'),pw:g('lwp')},review_url:U('lrv','Google review'),social:Object.fromEntries(Object.entries(SOCIAL).map(([k,[l]])=>[k,U('ls-'+k,l)])),contact:{hours:g('lch'),phone:g('lcp'),email:g('lce'),address:g('lca'),map:U('lcm','Google Maps'),website:U('lcw','Website')}};
  if(bad.length)return $('#lerr').textContent='Check this link: '+bad.join(', ')+'.';$('#lerr').textContent='';busy(b,true);try{await savePage(patch);toast('Saved.');go('staff/shop')}catch(x){busy(b,false);$('#lerr').textContent=errMsg(x)}}}

async function saveMenu(L){shop=await rpc('loy_save_menu',{p_menu:L});pub=null;if(location.hash==='#staff/menu')menuTab()}
function menuTab(){const L=shop.menu||[],cats=[...new Set(L.map(m=>m.cat||'Menu'))];
 editWrap(`${editTop('Menu','Customers see photos and prices. They still order at the counter.')}<button class="btn accent" onclick="itemForm()">${I('plus')} Add an item</button>
 ${cats.map(c=>`<section class="cat"><h3>${esc(c)}</h3>${L.filter(m=>(m.cat||'Menu')===c).map(m=>`<button class="item${m.hidden?' off':''}" onclick="itemForm('${esc(m.id)}')"><span class="pic">${itemPic(m)}</span><span class="t"><b>${esc(m.name)}</b><span>${m.hidden?'Hidden':m.popular?'Popular':'Tap to edit'}</span></span><span class="pr">${peso(m.price)}</span></button>`).join('')}</section>`).join('')||'<div class="panel flat" style="text-align:center;margin-top:20px;padding:32px 20px"><h3>No items yet</h3><p class="small muted" style="margin-top:6px">Start with your three best sellers and mark them popular.</p></div>'}`)}
window.itemForm=id=>{const L=shop.menu||[],o=L.find(m=>m.id===id),m={...(o||{id:crypto.randomUUID().slice(0,8),name:'',price:'',desc:'',cat:L.at(-1)?.cat||'',img:'',popular:false,hidden:false})},cats=[...new Set(L.map(x=>x.cat).filter(Boolean))];
 sheet(`<div class="sheet-h"><h2 id="sheet-t">${o?'Edit item':'New item'}</h2><button class="ib" aria-label="Close" onclick="closeSheet()">${I('x')}</button></div><form class="stack" id="mf" novalidate>${photoF('mph','Photo',safeImg(m.img),'sq','Optional. Square works best.')}
 ${field('mn','Name',m.name,{max:60,ph:'Iced Spanish Latte'})}${field('mp','Price in pesos',m.price===''?'':String(m.price??''),{mode:'decimal',max:9,ph:'120'})}<label class="f"><span>Category</span><input id="mc" list="mcl" maxlength="40" value="${esc(m.cat||'')}" placeholder="Iced coffee" autocomplete="off"><datalist id="mcl">${cats.map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
 ${field('md','Description',m.desc,{max:200})}<label class="check"><input type="checkbox" id="mpo" ${m.popular?'checked':''}><span>Popular: show it on the first screen</span></label><label class="check"><input type="checkbox" id="mhi" ${m.hidden?'checked':''}><span>Hide for now (sold out)</span></label>
 <p class="alert" id="merr" role="alert"></p><button class="btn accent" id="msv">Save item</button>${o?`<div class="row"><button type="button" class="btn sm ghost grow" id="mup">Move up</button><button type="button" class="btn sm ghost grow" id="mdn">Move down</button><button type="button" class="btn sm ghost grow" id="mrm">Remove</button></div>`:''}</form>`);
 const say=t=>{$('#merr').textContent=t};bindPhoto('mph',640,640,u=>m.img=u,say);
 const run=async(btn,N,msg,act,fn)=>{busy(btn,true);try{await saveMenu(N);closeSheet();toast(msg,act,fn)}catch(x){busy(btn,false);say(errMsg(x))}};
 $('#mf').onsubmit=e=>{e.preventDefault();say('');const pr=$('#mp').value.replace(/[₱,\s]/g,'');m.name=$('#mn').value.trim();if(!m.name)return say('Enter the name.');if(pr&&!/^\d+(\.\d{1,2})?$/.test(pr))return say('The price is a number, like 120.');
  Object.assign(m,{price:pr?+pr:'',cat:$('#mc').value.trim(),desc:$('#md').value.trim(),popular:$('#mpo').checked,hidden:$('#mhi').checked});
  run($('#msv'),o?L.map(x=>x.id===m.id?m:x):[...L,m],'Saved.').then(()=>{if(o?.img&&o.img!==m.img&&!$('#sheet').open)dropPhoto(o.img)})};
 if(o){const mv=d=>()=>{const same=L.filter(x=>(x.cat||'')===(o.cat||'')),t=same[same.indexOf(o)+d];if(!t)return toast(d<0?'Already first.':'Already last.');const N=[...L],a=N.indexOf(o),b=N.indexOf(t);[N[a],N[b]]=[N[b],N[a]];run($(d<0?'#mup':'#mdn'),N,'Moved.')};
  $('#mup').onclick=mv(-1);$('#mdn').onclick=mv(1);$('#mrm').onclick=()=>run($('#mrm'),L.filter(x=>x!==o),`${o.name} removed.`,'Undo',()=>saveMenu(L).catch(e=>toast(errMsg(e))))}};

async function feedbackTab(){const top=editTop('Feedback','Only you can read these. Customers never see them.');editWrap(top+'<div class="skel" style="aspect-ratio:2"></div>');let d;
 try{d=await rpc('loy_staff_feedback')}catch(e){return editWrap(top+`<p class="alert">${esc(errMsg(e))}</p>`)}if(ov)ov.feedback_new=0;if(location.hash!=='#staff/feedback')return;
 const st=n=>`<span class="st5" role="img" aria-label="${n} of 5">${'★'.repeat(n)}<i>${'★'.repeat(5-n)}</i></span>`;
 const paint=()=>{editWrap(`${top}${d.count?`<div class="stats"><div class="stat"><b>${d.avg}</b><span>Average of 5</span></div><div class="stat"><b>${d.count}</b><span>Messages</span></div></div>`:''}
 ${d.list.map(f=>`<div class="panel flat fb"><div class="row" style="justify-content:space-between">${st(f.rating)}<span class="small muted">${f.seen?'':'<span class="pill">New</span> '}${ago(f.at)}</span></div>${f.message?`<p class="pre">${esc(f.message)}</p>`:'<p class="muted">No message.</p>'}<div class="row" style="justify-content:space-between"><span class="small">${f.contact?'Reply to: <b>'+esc(f.contact)+'</b>':'<span class="muted">Anonymous</span>'}</span><button class="link" data-del="${+f.id}">Delete</button></div></div>`).join('')||`<div class="panel flat" style="text-align:center;padding:32px 20px"><h3>No feedback yet</h3><p class="small muted" style="margin-top:6px">${shop.page?.on?'It appears here when a customer sends one.':'Turn on your café page first.'}</p></div>`}`);
  // First tap asks, second tap deletes: there is no undo for this one.
  app.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(b.textContent==='Delete'){b.textContent='Delete for good?';setTimeout(()=>{b.textContent='Delete'},4000);return}b.disabled=true;try{await rpc('loy_delete_feedback',{p_id:+b.dataset.del});const i=d.list.findIndex(x=>x.id===+b.dataset.del);d.list.splice(i,1);d.count--;paint()}catch(e){b.disabled=false;toast(errMsg(e))}})};paint()}
