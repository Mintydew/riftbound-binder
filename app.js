const ls0=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const DOM=['Fury','Calm','Mind','Body','Chaos','Order'],TYPES=['Legend','Unit','Spell','Gear','Battlefield','Rune'],RAR=['Common','Uncommon','Rare','Epic','Showcase','Ultimate'];
const SETS={ogn:'Origins',ogs:'Proving Grounds',sfd:'Spiritforged',unl:'Unleashed',ven:'Vendetta',vnd:'Vendetta',rad:'Radiance',rdn:'Radiance'},SETORD=Object.keys(SETS);
const KEYS={domain:'Domain',type:'Card type',cost:'Energy cost',name:'Name',rarity:'Rarity',set:'Set',number:'Collector number',tag:'Champion or region',might:'Might',version:'Normal, then special art',qty:'Copies owned'};
const PRE={'By domain':{k:['domain','type','cost','name'],t:'Fury units, Fury spells, then Calm units…'},'By domain, cheapest first':{k:['domain','cost','name'],s:1,t:'All Fury cards from low to high cost, then all Calm cards…'},'By card type':{k:['type','domain','cost','name'],t:'All legends together, then units, then spells…'},'By set number':{k:['set','number'],s:1,t:'Origins 001, 002, 003… Good for completing sets'},'By rarity':{k:['rarity','domain','name'],s:1,rev:1,t:'Showcase and epics at the front, commons at the back'},'By champion or region':{k:['tag','type','cost','name'],s:1,t:'Everything for Jayce together, then Jinx…'}};
const DEF={levels:PRE['By domain'].k.map(k=>({k,d:1})),sec:2,domains:DOM,types:TYPES,keep:3,min:0,pockets:9,newPage:true,dual:'own',deck:'',wish:[]};
let cat=[],cards=new Map(),own=new Map(),cfg=structuredClone(DEF),queue=[],batch=null,ready=false,col=null,dls=null,ctl=null;
let week=null,day=null,recent=ls0('rb-recent')||[],mt='trend',auto=null,prices={},prDate='',missed=[],timer=null;
let view='binder',page=0,shown=60,lay=null,dcb=null,stream=null,shots2=null;
let rmMode=false;
const ls=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch{return null}};
const say=(t)=>{$('msg').hidden=!t;$('msg').textContent=t||''};
const norm=s=>String(s||'').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'');
const setOf=id=>id.split('-')[0],numOf=id=>id.split('-').slice(1).join('-');
const setName=s=>SETS[s]||(s==='x'?'No number':s.toUpperCase());
const code=c=>setOf(c.id)==='x'?'No number':setOf(c.id).toUpperCase()+'-'+numOf(c.id).replace(/^(sp|r|t)(?=\d)/,m=>m.toUpperCase()).replace(/s$/,'*');
const tint=d=>`color-mix(in srgb,var(--${d}) 62%,#0a0e17)`,colr=c=>!c.d.length?'var(--None)':c.d.length>1?`linear-gradient(115deg,var(--${c.d[0]}) 50%,var(--${c.d[1]}) 50%)`:`var(--${c.d[0]})`;
const special=c=>!!c.v;

/* recognising */
function parseCode(s){const m=/([A-Za-z]{2,4})[^A-Za-z0-9]{0,3}(SP|sp|[RTrt]?)(\d{1,3})\s*([a-z]?)(\*?)/.exec(String(s||''));if(!m)return null;
 return m[1].toLowerCase()+'-'+m[2].toLowerCase()+(/sp/i.test(m[2])?m[3]:m[3].padStart(m[2]?2:3,'0'))+(m[5]?'s':m[4]||'')}
const grams=s=>{const o=new Map();for(let i=0;i<s.length-1;i++){const g=s.slice(i,i+2);o.set(g,(o.get(g)||0)+1)}return o};
function like(a,b){if(a===b)return 1;if(!a||!b)return 0;if(a.length>5&&b.length>5&&(a.includes(b)||b.includes(a)))return .9;const A=grams(a),B=grams(b);let h=0;for(const[g,n]of A)h+=Math.min(n,B.get(g)||0);return 2*h/Math.max(1,a.length+b.length-2)}
function byName(name){const q=norm(name);let best=[],top=.78;for(const c of cards.values()){const s=like(q,norm(c.n));if(s>top){top=s;best=[c]}else if(s===top&&best.length)best.push(c)}return best.sort((a,b)=>special(a)-special(b))}
function fresh(o,id){const d=[].concat(o.domains||[]).filter(x=>DOM.includes(x)).slice(0,2),t=TYPES.find(x=>String(o.type||'').includes(x))||'Unit',num=v=>v===null||v===''||!isFinite(v)?undefined:+v;
 const c={id:id||'x-'+norm(o.name).slice(0,40),n:String(o.name||'Unnamed card').slice(0,80),t,r:RAR.includes(o.rarity)?o.rarity:'Common',d,c:num(o.energy)??0,k:[].concat(o.tags||[]).map(String).slice(0,4),own:1};
 const m=num(o.might);if(m!==undefined)c.m=m;const e=/\d(a|s)$/.exec(c.id);if(e)c.v=e[1]==='a'?'Alt art':'Signature';return c}
function match(o){const id=parseCode(o.code),hit=id&&cards.get(id),names=byName(o.name),nm=norm(o.name);
 if(hit){if(like(nm,norm(hit.n))>.6)return{c:hit,why:o.sure===false?'Hard to read':''};if(names.length)return{c:names.find(c=>setOf(c.id)===setOf(id))||names[0],why:"Name and number don't agree"};return{c:hit,why:'Name looked different'}}
 const known=id&&cat.some(c=>setOf(c.id)===setOf(id));
 if(names.length&&(!id||known))return{c:names[0],why:names.length>1?'Check which printing this is':'Matched by name only'};
 return{c:fresh(o,id),why:'New to your list. Check the details'}}
let prevUrl=null;function prev(b){if(prevUrl)URL.revokeObjectURL(prevUrl);prevUrl=b?URL.createObjectURL(b):null;$('prev').style.backgroundImage=prevUrl?`url("${prevUrl}")`:''}
const bar=v=>{$('pbar').firstChild.style.width=Math.round(100*v)+'%'};

/* sounds: cash register coin chime for a match, one low note when a card needs checking or wasn't read */
let ac=null,sndOn=ls0('rb-snd')!==false;
function wake(){if(!sndOn)return;try{ac||=new(window.AudioContext||window.webkitAudioContext)();if(ac.state!=='running')ac.resume().catch(()=>{})}catch{}}
async function beep(ok){if(!sndOn)return;wake();if(!ac)return;try{if(ac.state!=='running')await Promise.race([ac.resume(),new Promise(r=>setTimeout(r,400))]);if(ac.state!=='running')return;
 const t0=ac.currentTime+.01;
 if(ok){
  const notes=[[987.77,.20,.14,0],[1318.51,.28,.65,.065],[2637.02,.12,.45,.065],[3951.07,.07,.32,.07],[5274.04,.04,.22,.075]];
  notes.forEach(([f,v,len,off])=>{const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.setValueAtTime(f,t0+off);g.gain.setValueAtTime(0,t0+off);g.gain.linearRampToValueAtTime(v,t0+off+.003);g.gain.exponentialRampToValueAtTime(.0004,t0+off+len);o.connect(g).connect(ac.destination);o.start(t0+off);o.stop(t0+off+len+.04)});
 }else{
  const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=392;g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.28,t0+.004);g.gain.exponentialRampToValueAtTime(.0005,t0+.45);o.connect(g).connect(ac.destination);o.start(t0);o.stop(t0+.5);
 }}catch{}}

/* scanning on this device */
async function engine(){if(!cat.length)throw Error('index');$('busy').hidden=false;bar(.05);$('busyt').textContent='Getting the scanner ready. The first time takes a little longer.';await DeviceScan.start(m=>{if(m.status==='loading tesseract core')$('busyt').textContent='Loading the text reader…'})}
const devFail=()=>say("The scanner couldn't start here. Reload the page to try again, or add cards by name.");
async function devPhotos(list){say('');$('miss').hidden=true;missed=[];ctl=new AbortController();const sig=ctl.signal;$('shot').disabled=$('pick').disabled=true;const[gc,gr]=$('grid').value.split('x').map(Number);let done=0,read=0;
 prev(list[0]);try{await engine()}catch{$('busy').hidden=true;$('shot').disabled=$('pick').disabled=false;devFail();return}
 try{for(const f of list){prev(f);const b=await createImageBitmap(f),w=b.width/gc,h=b.height/gr;for(let y=0;y<gr;y++)for(let x=0;x<gc;x++){if(sig.aborted)break;{const T=list.length*gc*gr;bar((done+.3)/T);done++;$('busyt').textContent=T>1?`Reading card ${done} of ${T}`:'Reading your card'}const box=edges(b,x*w,y*h,w,h)||[x*w,y*h,w,h],r=await DeviceScan.read(b,...box);
   if(r.c){enqueue({c:r.c,why:r.why},1,0);read++;beep(!r.why);drawQueue()}else if(r.text.replace(/[^A-Za-z]/g,'').length>25){const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(b,-x*w,-y*h);missed.push(await new Promise(k=>c.toBlob(k,'image/jpeg',.9)))}}}}
 catch{say("One of those photos couldn't be read. Try a JPEG or PNG.")}
 $('busy').hidden=true;$('shot').disabled=$('pick').disabled=false;if(!read&&!sig.aborted)beep(false);if(missed.length){$('miss').hidden=false;$('misst').textContent=`${missed.length} ${missed.length===1?'card':'cards'} couldn't be matched. Try a sharper photo with less glare, or add it by name.`;}else if(!read&&!sig.aborted)say('No cards found. Fill the frame, avoid glare and check the cards-per-photo setting.');drawQueue()}
async function devLoop(){let last=null,gone=0,pre=null;try{await engine();$('busy').hidden=true}catch{$('busy').hidden=true;camOff();devFail();return}
 $('camt').textContent='Fit one card inside the frame';
 while(stream){const v=$('video');if(!v.videoWidth){await new Promise(r=>setTimeout(r,200));continue}
  const V=v.getBoundingClientRect(),G=$('guide').getBoundingClientRect(),k=Math.max(V.width/v.videoWidth,V.height/v.videoHeight),w=Math.min(v.videoWidth,G.width/k),h=Math.min(v.videoHeight,G.height/k),x=Math.max(0,Math.min(v.videoWidth-w,(G.left-V.left+(v.videoWidth*k-V.width)/2)/k)),y=Math.max(0,Math.min(v.videoHeight-h,(G.top-V.top+(v.videoHeight*k-V.height)/2)/k));
  const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(v,x,y,w,h,0,0,w,h);
  let r;try{r=await DeviceScan.read(c,...(edges(c,0,0,c.width,c.height)||[0,0,c.width,c.height]))}catch{break}if(!stream)break;
  if(!r.c){pre=null;if(++gone>1&&last){last=null;$('camt').textContent='Ready for the next card'}continue}gone=0;
  if(r.c.id===last||(last&&cards.get(last)?.n===r.c.n))continue;
  if(r.sure||pre===r.c.id){last=r.c.id;pre=null;enqueue({c:r.c,why:r.why},1,0);beep(!r.why);drawQueue();$('camt').textContent='Got it. Show the next card';$('guide').classList.add('hit');setTimeout(()=>$('guide').classList.remove('hit'),700);navigator.vibrate?.(60)}else pre=r.c.id;
  await new Promise(r=>setTimeout(r,60))}}
const sumSet=()=>{$('ssum').textContent=$('grid').selectedOptions[0].text.split(',')[0]+' per photo'+(sndOn?'':', sound off')};
function enqueue({c,why},n,f){const q=queue.find(q=>q.c.id===c.id);if(q){q.n+=n;q.f+=f;q.why=q.why||why}else queue.push({c,why,n,f});if(!bulk){lastId=c.id;recent=[c.id,...recent.filter(x=>x!==c.id)].slice(0,12);ls('rb-recent',recent)}}
let bulk=false;
function edges(src,x,y,w,h){const W=150,H=Math.max(20,Math.round(W*h/w)),c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,x,y,w,h,0,0,W,H);const d=g.getImageData(0,0,W,H).data,at=(i,j)=>{const k=4*(j*W+i);return[d[k],d[k+1],d[k+2]]},rim=[];
 for(let i=0;i<W;i+=2)rim.push(at(i,1),at(i,H-2));for(let j=0;j<H;j+=2)rim.push(at(1,j),at(W-2,j));
 const med=k=>rim.map(p=>p[k]).sort((a,b)=>a-b)[rim.length>>1],bg=[med(0),med(1),med(2)],off=p=>Math.abs(p[0]-bg[0])+Math.abs(p[1]-bg[1])+Math.abs(p[2]-bg[2]);
 if(rim.filter(p=>off(p)<70).length<rim.length*.7)return null;
 const col=Array(W).fill(0),row=Array(H).fill(0);for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(off(at(i,j))>60){col[i]++;row[j]++}
 const span=(a,n)=>{let s=a.findIndex(v=>v>n),e=a.findLastIndex(v=>v>n);return s<0?null:[s,e+1]},X=span(col,H*.3),Y=span(row,W*.3);if(!X||!Y)return null;
 const bw=(X[1]-X[0])/W*w,bh=(Y[1]-Y[0])/H*h,q=bw/bh;return q>.62&&q<.82&&bw*bh>w*h*.2?[x+X[0]/W*w,y+Y[0]/H*h,bw,bh]:null}

/* tcgplayer / tcgcsv card images (via product ID in prices.json) */
const imgUrl=id=>{const pid=prices[id]?.[2];return pid?`https://tcgplayer-cdn.tcgplayer.com/product/${pid}_200w.jpg`:null};
const hiResUrl=u=>u?u.replace(/_200w(\.\w+)$/i,'_in_1000x1000$1'):u;
const paint=(e,s)=>{e.classList.add('ph');e.style.backgroundImage=`url("${s}")`};
function preloadPage(pIndex,pagesArr=lay?.pages){
  const p=pagesArr?.[pIndex];
  if(!p)return;
  for(const e of p.it){
    const url=imgUrl(e.c.id);
    if(url){const i=new Image();i.src=url}
  }
}
function hydrate(){
  for(const e of document.querySelectorAll('[data-pic]:not(.ph)')){
    const url=imgUrl(e.dataset.pic);
    if(url)paint(e,url);
  }
}

/* prices */
const nice=d=>{const x=/^\d{4}-\d\d-\d\d$/.test(d)?new Date(d+'T00:00'):null;return x?x.toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric'}):d};
function usePrices(own){if(own?.p&&/^\d{4}-/.test(own.date)&&(!auto||own.date>auto.date)){prices=own.p;prDate=own.date}else if(auto){prices=JSON.parse(JSON.stringify(auto.p));prDate=auto.date}else if(own?.p){prices=own.p;prDate=own.date||''}}
let fx=null,cur=ls0('rb-cur')==='USD'?'USD':'AUD';const isAud=()=>cur==='AUD'&&!!fx,usd=v=>(isAud()?'A$':'US$')+(isAud()?v*fx.aud:v).toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2}),pOf=(id,f)=>{const p=prices[id];if(!p)return null;const v=f?p[1]??p[0]:p[0]??p[1];return v>0?v:null};
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function rcUrl(c){const s=setOf(c.id),t={ogn:'-298',sfd:'-221',unl:'-219',rad:'-167',ven:''}[s];return t===undefined||!/^\d{3}[as]?$/.test(numOf(c.id))?'https://riftcompare.com/browse':`https://riftcompare.com/card/${slug(c.n)}-${c.id}${t}`}
const tcgUrl=c=>prices[c.id]?.[2]?'https://www.tcgplayer.com/product/'+prices[c.id][2]:'https://www.tcgplayer.com/search/all/product?q='+encodeURIComponent('riftbound '+c.n);
const price=(c,n,f)=>{const a=pOf(c.id,0),b=pOf(c.id,1),two=prices[c.id]?.[0]>0&&prices[c.id]?.[1]>0;return`<span class="pr">${a?two?`${usd(a)}, foil ${usd(b)}`:usd(a):'No price yet'}<a href="${esc(tcgUrl(c))}" target="_blank" rel="noopener">TCGplayer</a><a href="${esc(rcUrl(c))}" target="_blank" rel="noopener">RiftCompare</a></span>`};
function sum(l){let t=0,miss=0;for(const[id,n,f]of l){const a=pOf(id,0),b=pOf(id,1);if(a===null&&n+f)miss+=n+f;t+=n*(a||0)+f*(b||0)}return{t,miss}}
const worth=(l,w)=>{if(!Object.keys(prices).length)return'';const{t,miss}=sum(l);return`${w}: ${usd(t)} at TCGplayer market price${prDate?' on '+nice(prDate):''}${isAud()?', converted from US dollars':''}${miss?`. ${miss} without a price`:''}`};
function listed(c){cat=cat.filter(x=>x.id!==c.id);cat.push(c);cards.set(c.id,c)}

/* sorting */
const ix=(a,v)=>{const i=a.indexOf(v);return i<0?99:i};
function val(k,c){switch(k){
 case'domain':return!c.d.length?900:c.d.length>1&&cfg.dual==='own'?100+ix(cfg.domains,c.d[0])*10+ix(cfg.domains,c.d[1]):Math.min(...c.d.map(d=>ix(cfg.domains,d)));
 case'type':return ix(cfg.types,c.t);case'cost':return c.c||0;case'name':return c.n.toLowerCase();case'rarity':return ix(RAR,c.r);
 case'set':{const s=setOf(c.id);return ix(SETORD,s)+(SETORD.includes(s)?'':s)};case'number':return numOf(c.id);case'tag':return(c.k[0]||'zzzz').toLowerCase();case'might':return c.m??-1;case'version':return+special(c);case'qty':{const o=own.get(c.id);return o?o.n+o.f:0}}}
function lab(k,c){switch(k){case'domain':return!c.d.length?'Colourless':cfg.dual==='own'?c.d.join(' / '):[...c.d].sort((a,b)=>ix(cfg.domains,a)-ix(cfg.domains,b))[0];case'type':return c.t;case'cost':return'Cost '+(c.c||0);case'name':return c.n[0].toUpperCase();case'rarity':return c.r;case'set':return setName(setOf(c.id));case'tag':return c.k[0]||'No tag';case'might':return c.m==null?'No might':'Might '+c.m;case'version':return special(c)?'Special art':'Normal art';case'qty':return val('qty',c)+' copies';default:return''}}
const cmp=(a,b)=>{for(const l of[...cfg.levels,{k:'name',d:1},{k:'set',d:1},{k:'number',d:1}]){const x=val(l.k,a),y=val(l.k,b),r=typeof x==='string'||typeof y==='string'?String(x).localeCompare(String(y),'en',{numeric:true}):x-y;if(r)return r*l.d}return 0};
const sortBy=(S,a,b)=>{
 if(S==='price')return best(b)-best(a)||cmp(a,b);
 if(S==='price_asc')return(best(a)||1e9)-(best(b)||1e9)||cmp(a,b);
 if(S==='qty')return qty(b.id)-qty(a.id)||cmp(a,b);
 if(S==='name')return a.n.localeCompare(b.n);
 if(S==='name_asc')return b.n.localeCompare(a.n);
 if(S==='cost')return(a.c||0)-(b.c||0)||cmp(a,b);
 if(S==='cost_desc')return(b.c||0)-(a.c||0)||cmp(a,b);
 if(S==='domain')return val('domain',a)-val('domain',b)||(a.c||0)-(b.c||0)||cmp(a,b);
 return cmp(a,b);
};
const secOf=c=>cfg.levels.slice(0,cfg.sec).map(l=>lab(l.k,c)).filter(Boolean).join(' · ')||'All cards';
function layout(own){const B=[],X=[],S=[];
 for(const[id,o]of own){const c=cards.get(id),t=o.n+o.f;if(!c||!t)continue;const lim=cfg.keep?(c.t==='Rune'?Math.max(12,cfg.keep):cfg.keep):1e9,k=Math.min(t,lim);(ix(RAR,c.r)>=cfg.min?B:X).push({c,q:k});if(t>k)S.push({c,q:t-k})}
 const pages=[],secs=[],at=new Map();let cur=null,name=null;
 for(const a of[B,X,S])a.sort((p,q)=>cmp(p.c,q.c));
 B.forEach((e,i)=>{const s=secOf(e.c);if(s!==name){name=s;if(cfg.newPage||!cur)cur=null}
  if(!cur||cur.it.length>=cfg.pockets){cur={s,it:[]};pages.push(cur)}
  if(!secs.length||secs.at(-1).s!==s)secs.push({s,p:pages.length-1,n:0});secs.at(-1).n+=e.q;cur.it.push(e);
  at.set(e.c.id,{w:'Binder',s,p:pages.length,k:cur.it.length,prev:B[i-1]&&secOf(B[i-1].c)===s?B[i-1].c.n:null})});
 X.forEach((e,i)=>at.set(e.c.id,{w:'Box',s:secOf(e.c),prev:X[i-1]&&secOf(X[i-1].c)===secOf(e.c)?X[i-1].c.n:null}));
 return{B,X,S,pages,secs,at,sp:new Map(S.map(e=>[e.c.id,e.q]))}}

/* saving (Supabase Realtime) */
const SUPABASE_URL = 'https://cqpvlyqakpfrwfvyeymo.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_4sRAJrPSIqPRXX1pjOQzlA_HFRbidni';
const sb = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let chain = Promise.resolve();
const pend = new Map(), failed = new Set();

function applyDoc(id, v) {
  if (id === 'settings') {
    if (!pend.has('settings')) takeCfg(JSON.parse(JSON.stringify(v.cfg || {})));
    return;
  }
  if (id === 'prices') {
    if (!pend.has('prices')) usePrices({ p: JSON.parse(JSON.stringify(v.p || {})), date: String(v.date || '') });
    return;
  }
  if (id.startsWith('list-')) {
    if (!pend.has(id)) for (const c of v.list || []) if (!cat.some(x => x.id === c.id)) listed({ ...c, d: [...c.d], k: [...c.k] });
    return;
  }
  if (id === 'players') {
    if (!pend.has('players') && v.list?.length) players = v.list.map(p => ({ id: String(p.id), name: String(p.name) }));
    return;
  }
  if (id.startsWith('deck-')) {
    if (!pend.has(id) && !failed.has(id)) decks.set(v.id, { id: v.id, name: String(v.name || 'Deck'), player: v.player, built: !!v.built, mine: v.mine !== false, list: String(v.list || '') });
    return;
  }
  if (id === 'cover') {
    setCover(v.img);
    return;
  }
  if (v?.id && !pend.has(id) && !failed.has(id)) takeCard(v);
}

function put(key, data) {
  if (!sb || !ready) {
    if (key === 'prices') ls('rb-prices', { p: prices, date: prDate });
    ls('rb-own', { own: [...own], cfg, players, decks: [...decks.values()], cards: Object.fromEntries([...own.keys()].map(i => [i, cards.get(i)]).filter(([, c]) => c?.own)) });
    return;
  }
  pend.set(key, (pend.get(key) || 0) + 1);
  chain = chain.then(async () => {
    if (pend.get(key) > 1) { pend.set(key, pend.get(key) - 1); return; }
    for (let t = 0; t < 4; t++) {
      try {
        const res = data
          ? await sb.from('kv_store').upsert({ key, data, updated_at: new Date().toISOString() })
          : await sb.from('kv_store').delete().eq('key', key);
        if (res.error) throw res.error;
        failed.delete(key);
        break;
      } catch (e) {
        if (t === 3) {
          failed.add(key);
          say("Some changes haven't saved. Check your connection, then change the card again.");
        } else await new Promise(r => setTimeout(r, 1500 * (t + 1)));
      }
    }
    pend.delete(key);
  });
}

function setOwn(id, n, f) {
  n = Math.max(0, n); f = Math.max(0, f);
  const c = cards.get(id);
  if (n + f) own.set(id, { n, f }); else own.delete(id);
  put('c-' + id, n + f ? { id, n, f, ...(c?.own ? { card: c } : {}) } : null);
}
const saveCfg = () => put('settings', { cfg: JSON.parse(JSON.stringify(cfg)) });
function takeCfg(x) {
  if (!x || typeof x !== 'object') return;
  cfg = { ...structuredClone(DEF), ...x };
  if (!Array.isArray(cfg.wish)) cfg.wish = [];
  cfg.levels = (cfg.levels || []).filter(l => KEYS[l.k]).map(l => ({ k: l.k, d: l.d }));
  if (!cfg.levels.length) cfg.levels = structuredClone(DEF.levels);
}
function takeCard(o) {
  if (o.card && !cards.has(o.id)) cards.set(o.id, { ...o.card, d: [...o.card.d || []], k: [...o.card.k || []] });
  if (cards.has(o.id)) own.set(o.id, { n: +o.n || 0, f: +o.f || 0 });
}

async function connect() {
  const s = ls('rb-own');
  if (s) {
    takeCfg(s.cfg);
    if (s.players?.length) players = s.players;
    for (const d of s.decks || []) decks.set(d.id, d);
    for (const [i, o] of s.own || []) takeCard({ id: i, ...o, card: s.cards?.[i] });
  }
  const lp = ls('rb-prices');
  if (lp) usePrices(lp);

  if (!sb) { ready = true; say(''); draw(); return; }

  const t = setTimeout(() => say('Still loading your collection. Check your connection if this continues.'), 10000);
  try {
    const { data, error } = await sb.from('kv_store').select('key,data');
    if (error) throw error;
    clearTimeout(t);
    const n0 = cat.length;
    const rows = (data || []).sort((a, b) => b.key.startsWith('list-') - a.key.startsWith('list-'));
    const seen = new Set(), ds = new Set();
    for (const row of rows) {
      if (row.key.startsWith('deck-') && row.data?.id) ds.add(row.data.id);
      if (row.key.startsWith('c-') && row.data?.id) seen.add(row.data.id);
      applyDoc(row.key, row.data);
    }
    for (const i of [...own.keys()]) if (!seen.has(i) && !pend.has('c-' + i) && !failed.has('c-' + i)) own.delete(i);
    for (const i of [...decks.keys()]) if (!ds.has(i) && !pend.has('deck-' + i) && !failed.has('deck-' + i)) decks.delete(i);
    if (cat.length !== n0) DeviceScan.index(cat);
    ready = true;
    say('');
    draw();

    sb.channel('kv-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_store' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const k = payload.old?.key;
          if (!k || pend.has(k) || failed.has(k)) return;
          if (k.startsWith('c-')) own.delete(k.slice(2));
          else if (k.startsWith('deck-')) decks.delete(k.slice(5));
          else if (k === 'cover') setCover(null);
        } else {
          const row = payload.new;
          if (!row?.key || pend.has(row.key) || failed.has(row.key)) return;
          applyDoc(row.key, row.data);
        }
        draw();
      })
      .subscribe();
  } catch (e) {
    clearTimeout(t);
    ready = true;
    say("Your collection couldn't be synced right now. Showing local copy.");
    draw();
  }
}

/* drawing */
const PAL={Fury:['#2b0909','#b91c1c','#f43f5e','#c8aa6e'],Calm:['#052119','#0f766e','#10b981','#c8aa6e'],Mind:['#081a24','#0e5f86','#06b6d4','#c8aa6e'],Body:['#1f120b','#9a3f0c','#f97316','#fbbf24'],Chaos:['#1a0b2e','#6d28d9','#a855f7','#0ac8b9'],Order:['#261704','#92600a','#f5b50b','#fef08a'],None:['#111827','#475569','#94a3b8','#c8aa6e']};
$('defs').innerHTML=Object.entries(PAL).map(([d,p])=>`<linearGradient id="b${d}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset=".55" stop-color="${p[1]}" stop-opacity=".7"/><stop offset="1" stop-color="#060911"/></linearGradient><radialGradient id="g${d}" cx="50%" cy="42%" r="58%"><stop offset="0" stop-color="${p[2]}" stop-opacity=".8"/><stop offset=".5" stop-color="${p[1]}" stop-opacity=".25"/><stop offset="1" stop-color="#060911" stop-opacity="0"/></radialGradient>`).join('')+'<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0e6d2"/><stop offset=".5" stop-color="#c8aa6e"/><stop offset="1" stop-color="#785a28"/></linearGradient>';
function wrap(s,n){const o=[''];for(const w of s.split(' ')){if((o.at(-1)+' '+w).trim().length>n&&o.at(-1))o.push(w);else o[o.length-1]=(o.at(-1)+' '+w).trim()}return o.slice(0,2).map((x,i)=>i===1&&o.length>2?x+'…':x)}
function face(c){return''}
const art=(c,x='')=>`<div class="art" ${x} data-pic="${esc(c.id)}"></div>`;
const sw=c=>`<div class="sw" data-pic="${esc(c.id)}"></div>`;
const sub=c=>esc([code(c),c.v,c.r,c.t,c.d.join(' / ')||'Colourless'].filter(Boolean).join(' · '));
const step=(id,n,f)=>`<div class="qty"><div><button data-s="n-" data-id="${esc(id)}" aria-label="One fewer normal">−</button><span>${n} normal</span><button data-s="n+" data-id="${esc(id)}" aria-label="One more normal">+</button></div><div><button data-s="f-" data-id="${esc(id)}" aria-label="One fewer foil">−</button><span>${f} foil</span><button data-s="f+" data-id="${esc(id)}" aria-label="One more foil">+</button></div></div>`;
const place=id=>{const a=lay.at.get(id);if(!a)return'';return`${a.w==='Binder'?`Page ${a.p}, pocket ${a.k}`:'Box'} · ${a.s} · ${a.prev?'after '+a.prev:'first in section'}`+(lay.sp.has(id)?` · ${lay.sp.get(id)} to spares`:'')};
const openQ=new Set();let lastId=null;
const info=c=>esc([code(c),c.v,c.r].filter(Boolean).join(' · ')),cost=c=>{const p=pOf(c.id,0);return p?usd(p):'No price yet'};
const prints=c=>[...cards.values()].filter(o=>o.n===c.n&&o.t===c.t&&!/-t\d/.test(o.id)).sort((a,b)=>ix(SETORD,setOf(a.id))-ix(SETORD,setOf(b.id))||a.id.localeCompare(b.id,'en',{numeric:true}));
const vers=c=>{const l=prints(c);return l.length<2?'':`<div class="vers" role="group" aria-label="Which version is it?">${l.slice(0,8).map(o=>`<button data-ver="${esc(o.id)}" data-from="${esc(c.id)}" class="${o.id===c.id?'pick':''}" aria-pressed="${o.id===c.id}">${esc(o.v||'Standard')}<small>${esc(code(o))} · ${cost(o)}</small></button>`).join('')}</div>`};
function drawLast(){const q=queue.find(q=>q.c.id===lastId),L=$('last'),X=$('llast');if(!q){L.innerHTML=X.innerHTML='';return}const c=q.c,n=q.n+q.f,k=c.id+'|'+q.why;
 const html=`<div class="last ${q.why?'chk':''}">${art(c)}<div><span class="pill">${q.why?'Check this one':'Scanned'}</span><h3>${esc(c.n)}</h3><p class="dim">${q.why?esc(q.why)+'. ':''}${info(c)}</p><p class="m">${cost(c)}${n>1?` <span class="dim">×${n}${q.f?` (${q.f} foil)`:''}</span>`:''}</p><div class="row">${q.why?`<button class="pri" data-ok="${esc(c.id)}">Looks right</button>`:`<button data-s="n+" data-id="${esc(c.id)}">+1 normal</button><button data-s="f+" data-id="${esc(c.id)}">+1 foil</button>`}<button data-chg="${esc(c.id)}">Wrong card</button></div></div>${prints(c).length>1?`<div style="grid-column:1/-1"><b>Which version is it?</b>${vers(c)}</div>`:''}</div>`;
 L.innerHTML=html;if(L.dataset.k===k)L.firstChild.style.animation='none';L.dataset.k=k;
 X.innerHTML=stream?`<div class="chip">${sw(c)}<span><b>${esc(c.n)}</b><small>${info(c)} · ${cost(c)}${q.why?' · Check later':''}</small></span><div class="row" style="gap:6px;flex-wrap:nowrap"><button data-s="n+" data-id="${esc(c.id)}" aria-label="Add another normal copy of ${esc(c.n)}">+1 (${q.n})</button><button data-s="f+" data-id="${esc(c.id)}" aria-label="Add another foil copy of ${esc(c.n)}">+1 foil (${q.f})</button></div></div>`:''}
function drawQueue(){ls('rb-q',queue);const n=queue.reduce((s,q)=>s+q.n+q.f,0),has=queue.length>0;$('shott').textContent=has?'Next photo':'Take a photo';$('camb').textContent=has?'Keep scanning':'Live camera';$('review').hidden=$('qbar').hidden=!has;$('scan').classList.toggle('q',has);
 $('qn').textContent=plural(n,'card');$('add').disabled=!n||!ready;const s=sum(queue.map(q=>[q.c.id,q.n,q.f]));$('revp').textContent=s.t?`${usd(s.t)}${s.miss?`, ${s.miss} without a price`:''}`:'';$('lcount').textContent=n?`${plural(n,'card')} scanned`:'';
 const bad=queue.filter(q=>q.why),good=queue.filter(q=>!q.why).reverse();$('revh').textContent=bad.length?`${plural(bad.length,'card')} to check`:'Ready to add';
 const row=q=>`<details class="rc" data-q="${esc(q.c.id)}" ${q.why||openQ.has(q.c.id)?'open':''}><summary>${sw(q.c)}<span><b>${esc(q.c.n)}</b><small>${info(q.c)}</small></span><span class="r"><b>×${q.n+q.f}</b><small>${cost(q.c)}</small></span></summary>${q.why?`<div class="note" style="margin-bottom:8px"><b>${esc(q.why)}</b><div class="row" style="margin-top:8px"><button class="pri" data-ok="${esc(q.c.id)}">Looks right</button><button data-chg="${esc(q.c.id)}">Change card</button></div></div>`:''}
 ${vers(q.c)}<div class="two3">${[['n','Normal copies',q.n],['f','Foil copies',q.f]].map(([k,t,v])=>`<div class="cnt"><span>${t}</span><button data-s="${k}-" data-id="${esc(q.c.id)}" ${v?'':'disabled'} aria-label="One fewer ${t.toLowerCase()}">−</button><b>${v}</b><button data-s="${k}+" data-id="${esc(q.c.id)}" aria-label="One more ${t.toLowerCase()}">+</button></div>`).join('')}</div>
 <div class="row" style="gap:0 4px"><a class="lnk" style="color:inherit" href="${esc(tcgUrl(q.c))}" target="_blank" rel="noopener">TCGplayer</a><a class="lnk" style="color:inherit" href="${esc(rcUrl(q.c))}" target="_blank" rel="noopener">RiftCompare</a>${q.why?'':`<button class="lnk" data-chg="${esc(q.c.id)}">Change card</button>`}<button class="lnk" data-rm="${esc(q.c.id)}">Remove</button></div></details>`;
 $('revl').innerHTML=bad.slice(0,60).map(row).join('')+(bad.length&&good.length?`<h2 style="margin:22px 0 4px">Ready to add</h2>`:'')+good.slice(0,60).map(row).join('')+(queue.length>120||bad.length>60||good.length>60?'<p class="dim" style="margin-top:10px">Long list, so only the first cards show here. All of them will be added.</p>':'');drawLast()}
function drawRecent(){const l=recent.map(i=>cards.get(i)).filter(Boolean);$('recent').hidden=!l.length;$('recl').innerHTML=l.map(c=>`<button data-open="${esc(c.id)}">${art(c)}<b>${esc(c.n)}</b><small>${cost(c)}</small></button>`).join('')}
function drawAway(){const b=batch?.filter(x=>own.has(x.id))||[];$('away').hidden=!b.length;if(b.length)$('awayl').innerHTML=b.map(x=>({...x,c:cards.get(x.id)})).sort((p,q)=>cmp(p.c,q.c)).map(x=>`<div class="it">${sw(x.c)}<div><b>${esc(x.c.n)}</b><small>${esc(place(x.id))}</small></div><b>×${x.n+x.f}</b></div>`).join('')}
const hits=c=>{const q=norm($('q').value);return(!q||norm(c.n).includes(q)||norm(c.k.join(' ')).includes(q)||norm(code(c)).includes(q))&&(!$('fset').value||setName(setOf(c.id))===$('fset').value)&&(!$('fdom').value||($('fdom').value==='None'?!c.d.length:c.d.includes($('fdom').value)))};
const chg7=(id,src=week)=>{const p=prices[id],w=src?.p?.[id];if(!p||!w)return null;const k=p[0]>0?0:1;return p[k]>0&&w[k]>0?{now:p[k],was:w[k],pct:100*(p[k]-w[k])/w[k],foil:k===1}:null};
const arrow=x=>x===null||Math.abs(x)<.05?'<small>No change</small>':`<small class="${x>0?'up':'dn'}">${x>0?'+':'−'}${Math.abs(x).toFixed(1)}%</small>`;
const best=c=>Math.max(pOf(c.id,0)||0,pOf(c.id,1)||0),qty=id=>{const o=own.get(id);return o?o.n+o.f:0},plural=(n,w)=>`${n.toLocaleString('en-AU')} ${w}${n===1?'':'s'}`;
const spot=id=>{const a=lay.at.get(id);return a?a.w==='Binder'?`Binder page ${a.p}, pocket ${a.k}`:'Box':''};
const line=c=>{const n=qty(c.id),p=best(c);return`<button class="ln" data-open="${esc(c.id)}" ${n?'data-own="1"':''}>${sw(c)}<span><b>${esc(c.n)}</b><small>${esc([code(c),c.v,c.t].filter(Boolean).join(' · '))}</small>${n?`<small>${esc(spot(c.id))}</small>`:''}</span><span class="r"><b>${n?'×'+n:'Missing'}</b><small>${p?usd(p):'No price'}</small></span></button>`};
const SET_ART = {
  ogn: 'https://otakura.com/cdn/shop/files/Group_14.webp?v=1777972565&width=800',
  ogs: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRih52O3Z-jE8LHjFdWcY8Mrnzh2l214CynKu_bK2eW0zDpjcoGpsOKzGE&s=10',
  sfd: 'https://cdn.shopify.com/s/files/1/0592/1606/8768/files/Spiritforged-Logo.png?v=1766614079',
  unl: 'https://otakura.com/cdn/shop/files/unleashed_set.webp?v=1777972856&width=800',
  ven: 'https://otakura.com/cdn/shop/files/Group_12.webp?v=1777970954&width=800',
  vnd: 'https://otakura.com/cdn/shop/files/Group_12.webp?v=1777970954&width=800',
  rad: 'https://pressreleases.triplepointpr.com/wp-content/uploads/Radiance_Wordmar_Color-scaled.png',
  rdn: 'https://pressreleases.triplepointpr.com/wp-content/uploads/Radiance_Wordmar_Color-scaled.png'
};

function setArtUrl(s, list) {
  if (SET_ART[s]) return SET_ART[s];
  const pick = list
    .filter(c => prices[c.id]?.[2])
    .sort((a, b) => best(b) - best(a))[0];
  return pick ? imgUrl(pick.id) : null;
}

function drawSetProgress() {
  const el = $('setprog');
  if (!el) return;
  const sets = [...new Set(cat.map(c => setOf(c.id)))].sort((a, b) => ix(SETORD, a) - ix(SETORD, b));
  el.innerHTML = sets.map(s => {
    const cardsInSet = cat.filter(c => setOf(c.id) === s && !c.v && /^\d/.test(numOf(c.id)));
    const total = [...new Set(cardsInSet.map(c => c.id))];
    const got = total.filter(id => own.has(id)).length;
    const pct = total.length ? Math.round(100 * got / total.length) : 0;
    const nm = setName(s);
    const art = setArtUrl(s, cardsInSet);
    return `<button class="setcard" data-setpick="${esc(nm)}" aria-label="${esc(nm)}: ${got} of ${total.length} unique cards">
      <span class="setart" ${art ? `style="background-image:url('${esc(art)}')"` : ''}></span>
      <span class="setmeta">
        <span class="sh"><b>${esc(nm)}</b><span class="pct">${pct}%</span></span>
        <small>${got} / ${total.length} unique</small>
        <span class="sbar"><i style="width:${pct}%"></i></span>
      </span>
    </button>`;
  }).join('');
}

function drawCol(){
  if(!own.size)rmMode=false;
  const rb=$('rmbtn');
  if(rb){rb.hidden=!own.size;rb.textContent=rmMode?'Done':'Remove cards';rb.classList.toggle('active',rmMode)}
  $('collection').classList.toggle('rm-on',rmMode);
  drawSetProgress();
  for(const b of $('where').children){const on=b.dataset.v===view;b.className=on?'pick':'';b.setAttribute('aria-pressed',on)}
  for(const v of['binder','cards'])$('v-'+v).hidden=v!==view;
  ({binder:drawBinder,cards:drawCards})[view]();
}

/* virtual binder with live sort, counts in dropdown & auto 2-page spread view */
let bSort='',bDom='',bTwo=ls0('rb-two');

function renderPageGrid(p,w){
  if(!p)return `<div class="pg" style="grid-template-columns:repeat(${w},minmax(0,1fr))">${Array.from({length:cfg.pockets},()=>'<div class="cd no"></div>').join('')}</div>`;
  return `<div class="pg" style="grid-template-columns:repeat(${w},minmax(0,1fr))">${Array.from({length:cfg.pockets},(_,i)=>{
    const e=p.it[i];
    return e
      ? `<button class="cd" aria-label="${esc(e.c.n)}, ${e.q}" data-open="${esc(e.c.id)}">${art(e.c)}${e.q>1?`<em>×${e.q}</em>`:''}</button>`
      : '<div class="cd no"></div>';
  }).join('')}</div>`;
}

function drawBinder(){
  const n=a=>a.reduce((s,e)=>s+e.q,0);
  const rest=[['X',n(lay.X),'in your box'],['S',n(lay.S),'in spares']]
    .filter(x=>x[1])
    .map(x=>`<button class="lnk" data-in="${x[0]}">${plural(x[1],'card')} ${x[2]}</button>`)
    .join('');

  const custom=!!(bSort||bDom);
  let pages=lay.pages, secs=lay.secs;

  if(custom){
    const items=lay.B
      .filter(e=>!bDom||(bDom==='None'?!e.c.d.length:e.c.d.includes(bDom)))
      .sort((a,b)=>sortBy(bSort,a.c,b.c));
    pages=[];
    secs=[];
    for(let i=0;i<items.length;i+=cfg.pockets){
      const chunk=items.slice(i,i+cfg.pockets);
      const pIdx=pages.length;
      pages.push({s:`Page ${pIdx+1}`,it:chunk});
      if(bSort==='domain'){
        const s=lab('domain',chunk[0].c);
        if(!secs.length||secs.at(-1).s!==s)secs.push({s,p:pIdx,n:0});
        secs.at(-1).n+=n(chunk);
      }
    }
  }

  const two=bTwo===null?pages.length>1:bTwo&&pages.length>1;
  const step=two?2:1;
  if(two)page=Math.floor(page/2)*2;
  page=Math.max(0,Math.min(page,Math.max(0,pages.length-1)));

  const p=pages[page], p2=two?pages[page+1]:null;
  const w={4:2,9:3,12:4}[cfg.pockets]||3;

  const controls=`<div class="row" style="max-width:${two?'1120px':'620px'};width:100%;margin:0 auto 10px;gap:8px;flex-wrap:wrap">
    <select id="bsort" aria-label="Sort binder" style="flex:1;min-width:150px">
      <option value="" ${bSort===''?'selected':''}>Binder order (default)</option>
      <option value="domain" ${bSort==='domain'?'selected':''}>Color / Domain</option>
      <option value="cost" ${bSort==='cost'?'selected':''}>Energy cost (low–high)</option>
      <option value="cost_desc" ${bSort==='cost_desc'?'selected':''}>Energy cost (high–low)</option>
      <option value="price" ${bSort==='price'?'selected':''}>Price (highest first)</option>
      <option value="price_asc" ${bSort==='price_asc'?'selected':''}>Price (lowest first)</option>
      <option value="name" ${bSort==='name'?'selected':''}>Name (A–Z)</option>
      <option value="name_asc" ${bSort==='name_asc'?'selected':''}>Name (Z–A)</option>
      <option value="qty" ${bSort==='qty'?'selected':''}>Copies owned</option>
    </select>
    <select id="bdom" aria-label="Filter binder by color" style="flex:1;min-width:130px">
      <option value="">Every color</option>
      ${DOM.map(d=>`<option value="${d}" ${bDom===d?'selected':''}>${d}</option>`).join('')}
      <option value="None" ${bDom==='None'?'selected':''}>Colourless</option>
    </select>
    ${pages.length>1?`<div class="seg" role="group" aria-label="Pages shown">
      <button data-two="0" class="${!two?'pick':''}" aria-pressed="${!two}">1 page</button>
      <button data-two="1" class="${two?'pick':''}" aria-pressed="${two}">2 pages</button>
    </div>`:''}
  </div>`;

  if(!p){
    $('v-binder').innerHTML=`${lay.B.length?controls:''}<div class="empty-binder">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M4 12h16"/></svg>
      <h3>${custom?'No cards match that color filter':own.size?'No cards match your binder rules':'Your binder is empty'}</h3>
      <p>${custom?'Try choosing Every color or switching back to Binder order.':own.size?'Adjust your sorting style to bring more cards into your binder.':'Scan your cards to fill these pages automatically in your sorting order.'}</p>
      <div class="row" style="justify-content:center">${custom?'<button class="pri" id="bclear">Reset binder filter</button>':`<button class="pri" data-go="${own.size?'sorting':'scan'}">${own.size?'Change sorting':'Scan cards'}</button>`}</div>
      ${rest?`<div style="margin-top:4px">${rest}</div>`:''}
    </div>`;
    return;
  }

  const cur=secs.length?(custom?lab('domain',p.it[0].c):secOf(p.it[0].c)):'';
  const pageLabel=two&&p2
    ? `Pages ${page+1}–${page+2} of ${pages.length}`
    : `Page ${page+1} of ${pages.length}`;

  const body=two
    ? `<div class="spread">${renderPageGrid(p,w)}<div class="spine" aria-hidden="true"><i></i><i></i><i></i><i></i></div>${renderPageGrid(p2,w)}</div>`
    : `<div class="pg" style="grid-template-columns:repeat(${w},minmax(0,1fr))"><div class="rings" aria-hidden="true"><i></i><i></i><i></i><i></i></div>${Array.from({length:cfg.pockets},(_,i)=>{
        const e=p.it[i];
        return e
          ? `<button class="cd" aria-label="${esc(e.c.n)}, ${e.q}" data-open="${esc(e.c.id)}">${art(e.c)}${e.q>1?`<em>×${e.q}</em>`:''}</button>`
          : '<div class="cd no"></div>';
      }).join('')}</div>`;

  $('v-binder').innerHTML=`${controls}
    ${secs.length>1?`<label class="ask" style="padding:0;max-width:${two?'1120px':'620px'};width:100%;margin:auto"><span class="dim">Jump to a section</span><select id="jump">${secs.map(s=>`<option value="${s.p}" ${s.s===cur?'selected':''}>${esc(s.s)} (${s.n})</option>`).join('')}</select></label>`:''}
    <div class="bar" style="max-width:${two?'1120px':'620px'}">
      <button data-p="${page-step}" ${page?'':'disabled'} aria-label="Previous page">←</button>
      <strong style="text-align:center;align-self:center">${pageLabel}</strong>
      <button data-p="${page+step}" ${page+step<pages.length?'':'disabled'} aria-label="Next page">→</button>
    </div>
    ${body}
    ${rest?`<div style="text-align:center">${rest}</div>`:''}`;

  preloadPage(page+step,pages);
  if(two)preloadPage(page+step+1,pages);
  preloadPage(page-step,pages);
}

function drawCards(){const W=$('fwhere').value,O=W?'1':$('fown').value,S=$('fsort').value,nf=[W,$('fset').value,$('fdom').value,S,$('fown').value!=='1'].filter(Boolean).length;
 let l=W?(W==='B'?lay.B:W==='X'?lay.X:lay.S).map(e=>e.c):[...cards.values()].filter(c=>O===''||own.has(c.id)===(O==='1'));l=l.filter(hits).sort((a,b)=>sortBy(S,a,b));
 $('fbtn').textContent=nf?`Filter (${nf})`:'Filter';$('fclear').hidden=!nf&&!$('q').value;$('ccount').textContent=`${plural(l.length,'different card')}${W==='S'?' in spares':W==='X'?' in your box':W==='B'?' in your binder':O==='1'?' you own':O==='0'?' missing':''}`;
 $('clist').innerHTML=l.slice(0,shown).map(line).join('')+(l.length>shown?'<button data-more="1" style="margin-top:12px;width:100%">Show more</button>':'')+(!l.length?`<p>${own.size||O!=='1'?'Nothing matches.':'You have no cards yet.'}</p>`+(O==='1'&&!W&&$('q').value?'<button data-every="1" style="margin-top:10px">Search every Riftbound card</button>':''):'')}
const mine=()=>[...own].map(([i,o])=>[i,o.n,o.f]);
function drawMarket(){const{t,miss}=sum(mine());let was=0,now=0;for(const[id,o]of own){const x=chg7(id),n=o.n+o.f;if(x){now+=x.now*n;was+=x.was*n}}
 $('mval').textContent=usd(t);$('mchg').innerHTML=was?`${arrow(100*(now-was)/was)} <span class="dim">over 7 days${Math.abs(now-was)>=.005?`, ${now>was?'up':'down'} ${usd(Math.abs(now-was))}`:''}</span>`:'';
 $('worth').textContent=prDate?`TCGplayer market price on ${nice(prDate)}${isAud()?`, converted at US$1 = A$${fx.aud.toFixed(4)}`:''}${miss?`. ${plural(miss,'card')} without a price`:''}.`:'Prices are unavailable right now.';
 for(const b of $('mtabs').children){const on=b.dataset.t===mt;b.className=on?'pick':'';b.setAttribute('aria-pressed',on);if(b.dataset.t==='wish')b.textContent=`Watchlist (${cfg.wish.length})`}
 const own1=$('mine').checked;$('mrc').hidden=mt!=='trend';if(mt==='trend'){drawTrend(own1);return}let l;if(mt==='wish')l=cfg.wish.map(i=>cards.get(i)).filter(Boolean);else l=[...cards.values()].map(c=>({c,x:chg7(c.id)})).filter(e=>e.x&&e.x.now>=2&&e.x.was>=2&&(mt==='up'?e.x.pct>.05:e.x.pct<-.05)).sort((a,b)=>mt==='up'?b.x.pct-a.x.pct:a.x.pct-b.x.pct).map(e=>e.c);
 if(own1)l=l.filter(c=>own.has(c.id));l=l.slice(0,mt==='wish'?200:25);
 $('mlist').innerHTML=l.map(c=>{const x=chg7(c.id),n=qty(c.id);return`<button class="ln" data-open="${esc(c.id)}">${sw(c)}<span><b>${esc(c.n)}</b><small>${info(c)}${x?.foil?' · foil price':''}</small>${n?`<small>You own ${n}</small>`:''}</span><span class="r"><b>${cost(c)}</b>${x?arrow(x.pct):''}</span></button>`}).join('')||`<p style="padding:14px 0">${mt==='wish'?own1&&cfg.wish.length?"You don't own any cards on your watchlist.":'Your watchlist is empty. Open any card and tap Watch to track its price.':week?own1?'None of your cards moved enough to show here this week.':'No movers this week.':'Weekly changes are unavailable until the next price refresh.'}</p>`;
 $('mnote').textContent=mt==='wish'||!week?'':`Change since ${nice(week.date)}, for cards worth at least ${usd(2)}.`}
function drawTrend(own1){const pool=[...cards.values()].filter(c=>!own1||own.has(c.id)).map(c=>({c,d:chg7(c.id,day),w:chg7(c.id)})).filter(e=>e.d&&e.d.now>=2&&e.d.was>=2),mv=pool.filter(e=>Math.abs(e.d.pct)>=.05),up=mv.filter(e=>e.d.pct>0).length,dn=mv.length-up,flat=pool.length-mv.length,T=pool.length||1;
 if(!day){$('mlist').innerHTML='<p style="padding:14px 0">Day-to-day changes are unavailable until the next price refresh.</p>';$('mnote').textContent='';return}
 const top=[...mv].sort((a,b)=>Math.abs(b.d.pct)-Math.abs(a.d.pct)).slice(0,10),big=Math.max(1,...top.map(e=>Math.abs(e.d.pct)));
 const S={};for(const c of cards.values()){const d=chg7(c.id,day),w=chg7(c.id);if(!d||!w||(own1&&!own.has(c.id)))continue;const s=S[setOf(c.id)]||=[0,0,0];s[0]+=d.now;s[1]+=d.was;s[2]+=w.was}
 $('mlist').innerHTML=`<div class="panel" style="margin-bottom:16px"><h3>${up>dn?'More cards rose than fell':dn>up?'More cards fell than rose':'Rises and falls were even'}</h3><div class="brd" role="img" aria-label="${up} up, ${flat} steady, ${dn} down"><i style="width:${100*up/T}%;background:var(--up)"></i><i style="width:${100*flat/T}%;background:#475569"></i><i style="width:${100*dn/T}%;background:var(--down)"></i></div><p class="row" style="justify-content:space-between;font-size:14px"><span class="up">${up} up</span><span class="dim">${flat} steady</span><span class="dn">${dn} down</span></p></div>
 <h3>Top 10 price changes in a day</h3>${top.map((e,i)=>`<button class="ln tr" data-open="${esc(e.c.id)}"><b class="rk">${i+1}</b>${sw(e.c)}<span><b>${esc(e.c.n)}</b><small>${info(e.c)}${e.d.foil?' · foil price':''}</small><span class="mvb"><i style="width:${100*Math.abs(e.d.pct)/big}%;background:var(--${e.d.pct>0?'up':'down'})"></i></span></span><span class="r">${arrow(e.d.pct).replace('<small','<small style="font-size:17px;font-weight:700"')}<small>${usd(e.d.was)} to ${usd(e.d.now)}</small>${e.w?`<small>7 days: <span class="${e.w.pct>0?'up':'dn'}">${e.w.pct>0?'+':'−'}${Math.abs(e.w.pct).toFixed(0)}%</span></small>`:''}</span></button>`).join('')||`<p style="padding:14px 0">${own1?'None of your cards worth tracking changed price in the last day.':'No cards changed price in the last day.'}</p>`}
 <div class="panel" style="margin-top:18px"><h3>By set</h3><table class="sett"><thead><tr><th>Set</th><th>1 day</th><th>7 days</th></tr></thead><tbody>${Object.entries(S).sort((a,b)=>ix(SETORD,a[0])-ix(SETORD,b[0])).map(([s,v])=>`<tr><td>${esc(setName(s))}</td><td>${arrow(100*(v[0]-v[1])/v[1])}</td><td>${arrow(100*(v[0]-v[2])/v[2])}</td></tr>`).join('')}</tbody></table><p class="dim" style="margin-top:8px">Change in the total price of one copy of ${own1?'each card you own':'every card'}.</p></div>`;
 $('mnote').textContent=`${nice(day.date)} to ${nice(prDate)}. The top 10 covers cards worth at least ${usd(2)}, rising or falling. These are TCGplayer's US market prices${isAud()?' converted to Australian dollars':''}, not Australian store prices.`}
function drawVault(){let n=0;for(const o of own.values())n+=o.n+o.f;$('nums').innerHTML=`<div>Value<b>${usd(sum(mine()).t)}</b></div><div>Cards<b>${n.toLocaleString('en-AU')}</b></div><div>Different<b>${own.size.toLocaleString('en-AU')}</b></div>`;
 const top=[...own.keys()].map(i=>cards.get(i)).filter(c=>c&&best(c)).sort((a,b)=>best(b)-best(a)).slice(0,5);$('topc').innerHTML=top.map(line).join('')||'<p class="dim" style="margin-top:8px">Your five most valuable cards show here once you add some.</p>';
 $('vcl').textContent=isAud()?'AUD':'USD';$('fxt').textContent=fx?`US$1 = A$${fx.aud.toFixed(4)} on ${nice(fx.date)}. Converted US prices, not Australian store prices`:'The exchange rate is unavailable';
 $('prt').textContent=Object.keys(prices).length?`${Object.keys(prices).length.toLocaleString('en-AU')} printings priced, last updated ${nice(prDate)}.`:'No prices loaded yet.';
 $('prog').innerHTML=[...new Set(cat.map(c=>setOf(c.id)))].sort((a,b)=>ix(SETORD,a)-ix(SETORD,b)).map(s=>{const b=cat.filter(c=>setOf(c.id)===s&&!c.v&&/^\d/.test(numOf(c.id))),g=b.filter(c=>own.has(c.id)).length;return`<div><span>${esc(setName(s))}</span><u><i style="width:${100*g/(b.length||1)}%"></i></u><span>${g} of ${b.length}</span></div>`}).join('')}

/* one card, opened from anywhere */
let openId=null;
function sheet(id){const c=cards.get(id);if(!c){$('sheet').close();return}openId=id;const o=own.get(id)||{n:0,f:0},a=pOf(id,0),b=pOf(id,1),P=prices[id]||[],ct=(k,t,v)=>`<div class="cnt"><span>${t}</span><button data-s="${k}-" aria-label="One fewer ${t.toLowerCase()}" ${v?'':'disabled'}>−</button><b>${v}</b><button data-s="${k}+" aria-label="One more ${t.toLowerCase()}">+</button></div>`;
 $('shb').innerHTML=`<div class="stackv"><div class="stage"><div id="tilt">${art(c,`id="tart"`)}</div></div><div><div><h2>${esc(c.n)}</h2><p class="dim" style="margin-top:6px">${sub(c)}<br>${esc(setName(setOf(id)))}${c.k.length?'<br>'+esc(c.k.join(', ')):''}</p><p style="margin-top:10px;font-weight:600">${P[0]>0&&P[1]>0?`${usd(a)}, foil ${usd(b)}`:a?usd(a)+(P[1]>0?' (foil)':''):'No price yet'}</p></div></div>
 ${(x=>x?`<p>${arrow(x.pct)} <span class="dim">since ${nice(week.date)}${x.foil?', foil price':''}</span></p>`:'')(chg7(id))}
 ${own.has(id)?`<p><b>${esc(spot(id))}</b><br><span class="dim">${esc(lay.at.get(id)?.s||'')}${lay.at.get(id)?.prev?', after '+esc(lay.at.get(id).prev):''}${lay.sp.has(id)?`. ${lay.sp.get(id)} in spares`:''}</span></p>`:''}
 ${(u=>u.length?`<p class="dim">In built decks: ${esc(u.join(', '))}</p>`:'')([...decks.values()].filter(d=>d.built&&d.mine).map(d=>[d,parseList(d.list).l.find(w=>w.k===norm(c.n))]).filter(x=>x[1]).map(([d,w])=>`${d.name} (${w.q})`))}
 <div>${ct('n','Normal copies',o.n)}${ct('f','Foil copies',o.f)}</div>
 <div class="row"><a class="btn" href="${esc(tcgUrl(c))}" target="_blank" rel="noopener">TCGplayer</a><a class="btn" href="${esc(rcUrl(c))}" target="_blank" rel="noopener">RiftCompare</a><button data-w="1" aria-pressed="${cfg.wish.includes(id)}" class="${cfg.wish.includes(id)?'pick':''}">${cfg.wish.includes(id)?'Watching':'Watch'}</button>${c.own?'<button data-edit="1">Edit details</button>':''}${own.has(id)?'<button class="btn-rm" data-rmall="1" style="margin-left:auto">Remove</button>':''}<button class="pri" data-x="1" ${own.has(id)?'':'style="margin-left:auto"'}>Done</button></div></div>`;$('tart').classList.toggle('foil',o.f>0||!!c.v);if(!$('sheet').open)$('sheet').showModal();hydrate();
 const hi=hiResUrl(imgUrl(id));
 if(hi&&$('tart'))$('tart').style.backgroundImage=`url("${hi}")`;}
const isPre=p=>p.k.length===cfg.levels.length&&p.k.every((k,i)=>cfg.levels[i].k===k&&cfg.levels[i].d===(p.rev&&!i?-1:1));
const LOW={domain:'domain',type:'card type',cost:'energy cost',name:'name',rarity:'rarity',set:'set',number:'collector number',tag:'champion or region',might:'might',version:'normal or special art',qty:'copies owned'};
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a.at(-1);
let hist=[],allSec=false;
function drawSort(){const L=cfg.levels,n=L.length,RB=['every card','uncommons and up','rares and up','epics and up','showcase cards only'];
 $('sayt').textContent=`Sorted by ${L.map(l=>LOW[l.k]).join(', then ')}. The binder holds ${RB[cfg.min]}${cfg.min?', and the rest go in a box':''}. ${cfg.keep?`Copies past ${cfg.keep} go to spares.`:'All copies stay together.'}`;
 $('sback').disabled=!hist.length;const any=Object.values(PRE).some(isPre);
 $('pre').innerHTML=Object.entries(PRE).map(([t,p])=>`<button data-pre="${t}" class="${isPre(p)?'on':''}" aria-pressed="${isPre(p)}"><i></i><span>${t}</span><small>${p.t}</small></button>`).join('')+(any?'':'<button class="on" aria-pressed="true" data-open="1"><i></i><span>Your own mix</span><small>You changed the rules under Fine-tune the order</small></button>');
 const q=(k,t,o)=>`<div class="ask"><b id="a-${k}">${t}</b><div class="seg" role="group" aria-labelledby="a-${k}">${o.map(([v,x])=>`<button data-o="${k}" data-val="${v}" class="${String(cfg[k])===String(v)?'pick':''}" aria-pressed="${String(cfg[k])===String(v)}">${x}</button>`).join('')}</div></div>`;
 $('opts').innerHTML=q('min','Which cards go in the binder?',[[0,'All'],[1,'Uncommon and up'],[2,'Rare and up'],[3,'Epic and up'],[4,'Showcase']])+q('pockets','Pockets on each page',[[4,'4'],[9,'9'],[12,'12']])+q('sec','Divide the binder by',[[0,'Nothing'],...L.slice(0,2).map((l,i)=>[i+1,L.slice(0,i+1).map((x,j)=>j?LOW[x.k]:KEYS[x.k]).join(' and ')])])+(cfg.sec?q('newPage','Where does each section start?',[[true,'On a new page'],[false,'Right after the last']]):'')+q('keep','Copies to keep before spares',[[1,'1'],[2,'2'],[3,'3 (playset)'],[4,'4'],[0,'All']])+q('dual','Cards with two domains',[['own','Their own section'],['first','With their first domain']]);
 const real=lay.pages.length>0,ex=real?lay:layout(new Map(cat.filter((c,i)=>i%9===0).map(c=>[c.id,{n:1,f:0}]))),S=ex.secs,m=allSec?S.length:7;
 $('landt').textContent=real?`${ex.pages.length} ${ex.pages.length===1?'page':'pages'} from your cards. Tap a section to open it.`:own.size?'None of your cards qualify for the binder yet, so this uses example cards.':'An example using sample cards. It will use yours once you add some.';
 $('land').innerHTML=S.slice(0,m).map((s,i)=>{const c=ex.pages[s.p].it.find(e=>secOf(e.c)===s.s)?.c,a=s.p+1,last=ex.pages.findLastIndex(p=>p.it.some(e=>secOf(e.c)===s.s))+1;
  return`<${real?`button data-jump="${s.p}" style="width:100%;border:0;border-bottom:1px solid var(--line);border-radius:0;text-align:left;padding-inline:0"`:'div'} class="sec2"><i style="background:${cfg.levels.slice(0,Math.max(1,cfg.sec)).some(l=>l.k==='domain')&&c?colr(c):'var(--ink)'}"></i><span>${esc(s.s)}<small>${s.n} ${s.n===1?'card':'cards'}</small></span><b>${last>a?`Pages ${a} to ${last}`:`Page ${a}`}</b></${real?'button':'div'}>`}).join('')+(S.length>7?`<button data-all="1" style="margin-top:10px">${allSec?'Show fewer':`Show all ${S.length} sections`}</button>`:'');
 const dir=l=>['name','tag'].includes(l.k)?(l.d>0?'A to Z':'Z to A'):['domain','type','set','version'].includes(l.k)?(l.d>0?'Normal order':'Reversed'):l.k==='rarity'?(l.d>0?'Common first':'Rarest first'):(l.d>0?'Low to high':'High to low');
 const arrows=(k,i,len,t)=>`<button data-mv="${k}:${i}:-1" ${i?'':'disabled'} aria-label="Move ${t} up">↑</button><button data-mv="${k}:${i}:1" ${i<len-1?'':'disabled'} aria-label="Move ${t} down">↓</button>`;
 $('lvs').innerHTML=L.map((l,i)=>`<div class="mv"><b>${i+1}</b><span>${KEYS[l.k]}</span><div class="row"><button class="dir" data-dir="${i}" aria-label="${KEYS[l.k]}: ${dir(l)}. Tap to flip">${dir(l)}</button>${arrows('levels',i,n,KEYS[l.k])}<button data-del="${i}" ${n>1?'':'disabled'} aria-label="Remove ${KEYS[l.k]}">×</button></div></div>`).join('');
 $('addl').innerHTML='<option value="">Add a rule…</option>'+Object.entries(KEYS).filter(([k])=>!L.some(l=>l.k===k)).map(([k,t])=>`<option value="${k}">${t}</option>`).join('');
 const ol=(k,f)=>cfg[k].map((d,i)=>`<div class="mv"><b>${i+1}</b><span>${f?`<i style="background:var(--${d})"></i>`:''}${d}</span><div class="row">${arrows(k,i,cfg[k].length,d)}</div></div>`).join('');$('od').innerHTML=ol('domains',1);$('ot').innerHTML=ol('types')}

/* decks and players */
let players=[{id:'p1',name:'Player 1'}],decks=new Map(),who='',dOpen=null,dEdit=null,pEdit=null,sure=false;const memo=new Map();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function findCard(name){const k=cards.size+norm(name);if(!memo.has(k))memo.set(k,byName(name)[0]||null);return memo.get(k)}
function parseList(t){const want=new Map(),bad=[];for(const l of String(t||'').split('\n')){const m=/^\s*(\d+)\s*x?\s+(.+?)\s*(\([^)]*\).*)?$/i.exec(l);if(!m){if(l.trim()&&!/^\W*(legend|champion|chosen champion|main ?deck|units?|spells?|gears?|runes?|rune ?pool|battlefields?|sideboard|deck)\b.{0,8}$/i.test(l))bad.push(l.trim());continue}
 const c=findCard(m[2]),k=norm(c?c.n:m[2]),w=want.get(k)||{k,n:c?c.n:m[2],q:0,c};w.q+=+m[1];want.set(k,w)}return{l:[...want.values()],bad}}
const legend=d=>parseList(d.list).l.find(w=>w.c?.t==='Legend')?.c;
const owned=()=>{const h=new Map();for(const[id,o]of own){const c=cards.get(id);if(c)h.set(norm(c.n),(h.get(norm(c.n))||0)+o.n+o.f)}return h};
function status(d,H=owned()){const used=new Map(),by=new Map();for(const x of decks.values())if(x.id!==d.id&&x.built&&x.mine)for(const w of parseList(x.list).l){used.set(w.k,(used.get(w.k)||0)+w.q);(by.get(w.k)||by.set(w.k,[]).get(w.k)).push(x.name)}
 const{l,bad}=parseList(d.list),L=l.map(w=>{const h=H.get(w.k)||0,free=Math.max(0,h-(used.get(w.k)||0)),short=d.mine?Math.max(0,w.q-free):0,buy=d.mine?Math.max(0,w.q-h):0;return{...w,h,free,short,buy,in:by.get(w.k)||[]}}),s=k=>L.reduce((a,w)=>a+w[k],0);
 let cost=0,un=0;for(const w of L)if(w.buy){const p=w.c&&[...cards.values()].filter(c=>c.n===w.c.n).map(c=>Math.min(pOf(c.id,0)||1e9,pOf(c.id,1)||1e9)).sort((a,b)=>a-b)[0];p<1e9?cost+=p*w.buy:un+=w.buy}
 return{L,bad,total:s('q'),short:s('short'),buy:s('buy'),cost,un}}
const pname=id=>players.find(p=>p.id===id)?.name||'No player',builtOf=id=>[...decks.values()].filter(d=>d.player===id&&d.built).length,planOf=id=>[...decks.values()].filter(d=>d.player===id&&!d.built).length;
const need=s=>s.short?s.buy?`Missing ${plural(s.buy,'card')}${s.short>s.buy?`, ${s.short-s.buy} in other decks`:''}`:`${plural(s.short,'card')} in other decks`:'';
function drawDeck(){const H=owned();if(who&&!players.some(p=>p.id===who))who='';
 $('players').innerHTML=players.map(p=>{const b=builtOf(p.id),n=planOf(p.id);return`<button data-who="${esc(p.id)}" class="${who===p.id?'pick':''}" aria-pressed="${who===p.id}"><span>${esc(p.name)}</span><b>${b}</b><small>built ${b===1?'deck':'decks'}${n?`, ${n} planned`:''}</small></button>`}).join('');
 const orphan=[...decks.values()].some(d=>!players.some(p=>p.id===d.player));
 $('dgroups').innerHTML=[...players.filter(p=>!who||p.id===who),...(orphan&&!who?[{id:null,name:'No player'}]:[])].map(p=>{const l=[...decks.values()].filter(d=>p.id?d.player===p.id:!players.some(x=>x.id===d.player)).sort((a,b)=>b.built-a.built||a.name.localeCompare(b.name));
  return`<div><div class="gh"><h3>${esc(p.name)}</h3>${p.id?`<button class="lnk" data-pe="${esc(p.id)}">Edit player</button>`:''}</div>${l.map(d=>{const s=status(d,H),c=legend(d);return`<button class="ln" data-dk="${esc(d.id)}">${c?sw(c):'<div class="sw" style="background:var(--None)">?</div>'}<span><b>${esc(d.name)}</b><small>${esc(c?c.n:'No legend in the list')}</small><small>${plural(s.total,'card')}${d.mine?need(s)?' · '+need(s):' · All cards ready':''}</small><span>${(c?.d||[]).map(x=>`<span class="dom" style="--c:var(--${x})">${x}</span>`).join('')}</span></span><span class="r"><span class="tag ${d.built?'b':''}">${d.built?'Built':'Planned'}</span></span></button>`}).join('')||`<p class="dim" style="padding:12px 0">No decks yet.</p>`}</div>`}).join('')}
function deckSheet(id){const d=decks.get(id);if(!d){$('dk').close();return}dOpen=id;const s=status(d),c=legend(d),cnt=t=>s.L.filter(w=>t(w.c?.t)).reduce((a,w)=>a+w.q,0),G=[['Legend',t=>t==='Legend'],['Main deck',t=>!['Legend','Rune','Battlefield'].includes(t)],['Runes',t=>t==='Rune'],['Battlefields',t=>t==='Battlefield']];
 $('dkb').innerHTML=`<div class="stackv"><div class="shd" style="grid-template-columns:84px minmax(0,1fr)">${c?sw(c):'<div class="sw" style="background:var(--None)">?</div>'}<div><h2>${esc(d.name)}</h2><p class="dim" style="margin-top:4px">${esc(pname(d.player))}${c?'<br>'+esc(c.n):''}</p><p style="margin-top:8px"><span class="tag ${d.built?'b':''}">${d.built?'Built':'Planned'}</span></p></div></div>
 ${d.mine?`<p><b>${need(s)||'You have every card for this deck.'}</b>${s.buy&&s.cost?`<br><span class="dim">About ${usd(s.cost)} to buy the cheapest printings${s.un?`, plus ${s.un} without a price`:''}</span>`:''}</p>`:'<p class="dim">This deck doesn\'t use your collection.</p>'}
 <div class="row"><button class="pri" data-a="built">${d.built?'Mark as planned':'Mark as built'}</button><button data-a="edit">Edit</button>${s.buy?'<button data-a="copy">Copy missing cards</button>':''}${s.L.some(w=>w.c&&!['Legend','Rune','Battlefield'].includes(w.c.t))?'<button data-a="hand">Sample hand</button>':''}</div>${d.mine&&s.total?`<div class="bars"><div style="grid-template-columns:minmax(0,1fr) auto"><u><i style="width:${100*(s.total-s.short)/s.total}%"></i></u><span>${s.total-s.short} of ${s.total} ready</span></div></div>`:''}<div id="hand"></div><p class="dim" id="dkm" role="status"></p>
 ${G.map(([t,f])=>{const l=s.L.filter(w=>f(w.c?.t)).sort((a,b)=>b.short-a.short||(a.c&&b.c?cmp(a.c,b.c):0));return l.length?`<div><h3>${t} (${cnt(f)})</h3>${l.map(w=>`<div class="cnt" style="grid-template-columns:34px minmax(0,1fr) auto;gap:10px;border-bottom:1px solid var(--line)"><b>${w.q}</b><span>${esc(w.n)}${w.short>w.buy?`<small class="dim" style="display:block">Also in ${esc([...new Set(w.in)].join(', '))}</small>`:''}</span><b style="text-align:right">${!d.mine?'':w.buy?`Need ${w.buy}`:w.short?'In use':'Ready'}</b></div>`).join('')}</div>`:''}).join('')||'<p>This deck has no cards yet. Choose Edit to add its list.</p>'}
 ${s.bad.length?`<p class="note">${plural(s.bad.length,'line')} couldn't be read: ${esc(s.bad.slice(0,3).join('; '))}</p>`:''}
 <div class="row" style="justify-content:space-between"><button data-a="del">${sure?'Yes, delete this deck':'Delete deck'}</button><button data-a="x">Done</button></div></div>`;if(!$('dk').open){$('dk').showModal();$('dk').scrollTop=0}hydrate()}
function listNote(){const{l,bad}=parseList($('dt').value),n=l.reduce((a,w)=>a+w.q,0),un=l.filter(w=>!w.c).map(w=>w.n);$('dst').textContent=n?`${plural(n,'card')} read.${un.length?` Not in the card list: ${un.slice(0,3).join(', ')}.`:''}${bad.length?` ${plural(bad.length,'line')} skipped.`:''}`:'Put one card on each line, starting with the number of copies.'}
function editDeck(d){if(!ready){say('Your collection is still loading. Try again in a moment.');return}dEdit=d?.id||null;const v=d||ls0('rb-draft')||{name:'',built:true,mine:true,list:cfg.deck||''};$('deh').textContent=d?'Edit deck':'New deck';$('dp').innerHTML=players.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');$('dn').value=v.name||'';$('dp').value=players.some(p=>p.id===v.player)?v.player:who||players[0].id;$('db').checked=v.built!==false;$('dm').checked=v.mine!==false;$('dt').value=v.list||'';listNote();$('de').showModal()}
const form=()=>({name:$('dn').value.trim().slice(0,60),player:$('dp').value,built:$('db').checked,mine:$('dm').checked,list:$('dt').value.slice(0,8000)});
const putDeck=d=>{decks.set(d.id,d);put('deck-'+d.id,{...d})},putPlayers=()=>put('players',{list:players.map(p=>({...p}))});
function editPlayer(p){if(!ready){say('Your collection is still loading. Try again in a moment.');return}pEdit=p?.id||null;$('peh').textContent=p?'Edit player':'Add a player';$('pn').value=p?.name||'';const n=p?[...decks.values()].filter(d=>d.player===p.id).length:0;$('pd').hidden=!p;$('pd').disabled=n>0||players.length<2;$('pw').textContent=!p?'':n?`${p.name} has ${plural(n,'deck')}. Move or delete them before deleting this player.`:players.length<2?'You need at least one player.':'';$('pe').showModal()}
function draw(){lay=layout(own);let n=0;const by={};for(const[id,o]of own){const c=cards.get(id);if(!c)continue;const t=o.n+o.f;n+=t;for(const d of c.d.length?c.d:['None'])by[d]=(by[d]||0)+t/(c.d.length||1)}
 {$('hcl').textContent=isAud()?'AUD':'USD';if(ready){$('tot').textContent=plural(n,'card');$('hval').textContent=usd(sum([...own].map(([i,o])=>[i,o.n,o.f])).t)}}
 $('mix').innerHTML=[...cfg.domains,'None'].map(d=>`<i style="background:var(--${d});width:${n?100*(by[d]||0)/n:0}%"></i>`).join('');
 const cur=tab();if(cur==='scan'){drawQueue();drawAway();drawRecent()}if(cur==='market')drawMarket();if(cur==='vault')drawVault();if(cur==='collection'){filters();drawCol()}if(cur==='sorting')drawSort();if(cur==='decks')drawDeck()}
const tab=()=>['collection','market','sorting','decks','vault'].find(t=>'#'+t===location.hash)||'scan';
function route(){for(const t of['scan','collection','market','sorting','decks','vault'])$(t).hidden=t!==tab();for(const a of $('nav').children)a.getAttribute('href')==='#'+(tab()==='sorting'?'collection':tab())?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');if(tab()!=='scan')camOff();draw();scrollTo(0,0)}
function filters(){const s=[...new Set([...cards.values()].map(c=>setName(setOf(c.id))))],k=s.join();if($('fset').dataset.k===k)return;const v=$('fset').value;$('fset').dataset.k=k;$('fset').innerHTML='<option value="">Every set</option>'+s.map(x=>`<option>${esc(x)}</option>`).join('');$('fset').value=v}

/* find or enter a card */
function ask(title,cb,edit){dcb=cb;$('dh').textContent=title;$('dfind').hidden=!!edit;$('df').hidden=!edit;$('dq').value='';$('dr').innerHTML='';if(edit)fill(edit);$('dlg').showModal()}
function fill(c){$('df').dataset.id=c?.id||'';$('xn').value=c?.n||'';$('xc').value=c&&setOf(c.id)!=='x'?code(c):'';$('xt').value=c?.t||'Unit';$('xd1').value=c?.d[0]||'';$('xd2').value=c?.d[1]||'';$('xe').value=c?.c??'';$('xr').value=c?.r||'Common'}
$('dq').oninput=()=>{const q=norm($('dq').value);$('dr').innerHTML=q.length<2?'':[...cards.values()].filter(c=>norm(c.n).includes(q)||norm(code(c)).includes(q)).slice(0,12).map(c=>`<button class="res" data-c="${esc(c.id)}">${sw(c)}<span>${esc(c.n)}<br><small class="dim">${sub(c)}</small></span></button>`).join('')||'<p class="dim">No match.</p>';hydrate()};
$('dr').onclick=e=>{const b=e.target.closest('[data-c]');if(b){$('dlg').close();dcb(cards.get(b.dataset.c))}};
$('dnew').onclick=()=>{$('dfind').hidden=true;$('df').hidden=false;fill({id:'x-',n:$('dq').value,d:[],t:'Unit',r:'Common',c:0})};
$('dx').onclick=()=>$('dlg').close();
$('df').onsubmit=e=>{e.preventDefault();const old=cards.get($('df').dataset.id),c=fresh({name:$('xn').value,type:$('xt').value,domains:[...new Set([$('xd1').value,$('xd2').value])],energy:$('xe').value,rarity:$('xr').value,tags:old?.k,might:old?.m??null},parseCode($('xc').value));$('dlg').close();dcb(cat.find(x=>x.id===c.id)||c)};

/* events */
const files=(inp,fn)=>{$(inp).onchange=()=>{const f=[...$(inp).files];$(inp).value='';if(f.length)fn(f)}};
new MutationObserver(hydrate).observe(document.body,{childList:true,subtree:true});
const okCover=s=>typeof s==='string'&&s.length<400000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
function setCover(s){const on=okCover(s);$('cover').hidden=$('covx').hidden=!on;$('cover').style.backgroundImage=on?`url("${s}")`:'';$('covt').textContent=on?'Change cover photo':'Add a cover photo'}
files('cov',async([f])=>{try{const b=await createImageBitmap(f),k=Math.min(1,1000/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);const s=c.toDataURL('image/jpeg',.75);if(!okCover(s))throw 0;setCover(s);put('cover',{img:s})}catch{say("That picture couldn't be read. Try a JPEG or PNG.")}});
$('covx').onclick=()=>{setCover(null);put('cover',null)};
$('hcur').onclick=$('vcur').onclick=()=>{if(!fx){say('The exchange rate is unavailable, so prices stay in US dollars.');return}cur=isAud()?'USD':'AUD';ls('rb-cur',cur);draw()};
const g0=ls0('rb-grid');if(g0)$('grid').value=g0;sumSet();$('grid').onchange=()=>{ls('rb-grid',$('grid').value);sumSet()};
for(const ev of['pointerdown','click','keydown'])addEventListener(ev,wake,true);
$('snd').checked=sndOn;$('snd').onchange=()=>{sndOn=$('snd').checked;ls('rb-snd',sndOn);sumSet();if(sndOn)beep(true)};
files('shot',devPhotos);
files('pick',f=>{if(f.length>10)say('Reading the first 10 photos.');devPhotos(f.slice(0,10))});
for(const[l,i]of[['shotl','shot'],['pickl','pick'],['impl','imp'],['impl2','imp2'],['covl','cov']])$(l).onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$(i).click()}};
$('stop').onclick=()=>ctl?.abort();
const camOff=()=>{stream?.getTracks().forEach(t=>t.stop());stream=null;$('live').hidden=true;$('llast').innerHTML=''};
$('cam').onclick=async()=>{try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:2560},height:{ideal:1920}}});$('video').srcObject=stream;$('live').hidden=false;$('camt').textContent='Getting the scanner ready…';drawLast();await $('video').play();devLoop()}catch(e){camOff();const n=e?.name;say(n==='NotAllowedError'?"The live camera is blocked here. It doesn't work inside the Claude app. In Safari, allow camera access for claude.ai and reload. Or tap Take a photo, which uses your phone's own camera.":n==='NotFoundError'?'No camera was found on this device. Use Choose photos instead.':n==='NotReadableError'?'Another app is using the camera. Close it and try again, or tap Take a photo.':"The live camera couldn't start here. Tap Take a photo instead.")}};
$('camoff').onclick=camOff;
$('missadd').onclick=()=>$('manual').click();
$('snap').hidden=true;
const bump=(o,s)=>{o[s[0]]=Math.max(0,o[s[0]]+(s[1]==='+'?1:-1))};
$('revl').addEventListener('toggle',e=>{const i=e.target.dataset?.q;if(i)e.target.open?openQ.add(i):openQ.delete(i)},true);
$('last').onclick=$('llast').onclick=$('revl').onclick=e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset,q=queue.find(q=>q.c.id===(D.id||D.chg||D.ok||D.rm||D.from));if(!q)return;
 if(D.ver){const c=cards.get(D.ver),at=queue.indexOf(q);if(!c)return;if(c.id===q.c.id){q.why='';drawQueue();return}queue=queue.filter(x=>x!==q);const o=queue.find(x=>x.c.id===c.id);if(o){o.n+=q.n;o.f+=q.f;o.why=''}else queue.splice(at,0,{...q,c,why:''});lastId=c.id;recent=recent.map(i=>i===q.c.id?c.id:i).filter((i,k,a)=>a.indexOf(i)===k);ls('rb-recent',recent);drawQueue();drawRecent();return}
 if(D.s)bump(q,D.s);if(D.ok)q.why='';if(D.rm)queue=queue.filter(x=>x!==q);
 if(D.chg){ask('Which card is it?',c=>{queue=queue.filter(x=>x!==q);enqueue({c,why:''},q.n,q.f);drawQueue()},cards.has(q.c.id)?null:q.c);return}drawQueue()};
$('clear').onclick=()=>{if(!queue.length)return;const old=queue;queue=[];lastId=null;drawQueue();say('Scanned cards discarded. ');const b=document.createElement('button');b.textContent='Undo';b.style.marginLeft='8px';b.onclick=()=>{queue=old;say('');drawQueue()};$('msg').append(b)};
$('add').onclick=()=>{batch=[];for(const q of queue){if(!(q.n+q.f))continue;if(!cards.has(q.c.id))cards.set(q.c.id,q.c);const o=own.get(q.c.id)||{n:0,f:0};setOwn(q.c.id,o.n+q.n,o.f+q.f);batch.push({id:q.c.id,n:q.n,f:q.f})}queue=[];lastId=null;openQ.clear();say('');draw();$('away').scrollIntoView({block:'start'})};
$('undo').onclick=()=>{for(const b of batch){const o=own.get(b.id);if(o)setOwn(b.id,o.n-b.n,o.f-b.f)}batch=null;draw()};
$('manual').onclick=()=>ask('Add a card',c=>{enqueue({c,why:''},1,0);drawQueue()});
$('where').onclick=e=>{const v=e.target.closest('[data-v]')?.dataset.v;if(v){view=v;shown=60;drawCol()}};
$('mtabs').onclick=e=>{const t=e.target.dataset.t;if(t){mt=t;drawMarket()}};$('mine').onchange=drawMarket;
for(const s of['market','vault','recent'])$(s).addEventListener('click',e=>{const D=e.target.closest('button')?.dataset;if(D?.open)sheet(D.open);else if(D?.go)location.hash=D.go});
$('rmbtn')?.addEventListener('click',()=>{rmMode=!rmMode;drawCol()});
$('collection').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const D=b.dataset;
  if(b.id==='bclear'){bSort='';bDom='';page=0;drawCol();return}
  if(D.two!==undefined){bTwo=D.two==='1';ls('rb-two',bTwo);drawCol();return}
  if(D.open){
    if(rmMode){
      const id=D.open,o=own.get(id);if(!o)return;
      const n=o.n>0?o.n-1:0,f=o.n>0?o.f:Math.max(0,o.f-1);
      const last=(n+f)===0;
      b.classList.add(last?'rm-out':'rm-pulse');
      setTimeout(()=>{setOwn(id,n,f);draw()},last?220:140);
      return;
    }
    sheet(D.open);
  }
  else if(D.go)location.hash=D.go;else if(D.p){page=+D.p;drawCol()}else if(D.more){shown+=60;drawCol()}
  else if(D.setpick){clearF();$('fset').value=D.setpick;$('fown').value='';view='cards';drawCol()}
  else if(D.in){clearF();$('fwhere').value=D.in;view='cards';drawCol()}else if(D.every){$('fown').value='';drawCol()}
});
$('v-binder').addEventListener('change',e=>{
 if(e.target.id==='jump'){page=+e.target.value;drawCol();$('jump')?.focus()}
 if(e.target.id==='bsort'){bSort=e.target.value;page=0;drawCol();$('bsort')?.focus()}
 if(e.target.id==='bdom'){bDom=e.target.value;page=0;drawCol();$('bdom')?.focus()}
});
const clearF=()=>{for(const i of['q','fset','fdom','fwhere','fsort'])$(i).value='';$('fown').value='1';shown=60};
$('fclear').onclick=()=>{clearF();drawCol()};
$('fbtn').onclick=()=>{const h=$('fbox').hidden=!$('fbox').hidden;$('fbtn').setAttribute('aria-expanded',!h)};
for(const i of['q','fset','fdom','fown','fwhere','fsort'])$(i).addEventListener('input',()=>{shown=60;if(i==='fown'&&$('fown').value!=='1')$('fwhere').value='';if(i==='fwhere'&&$('fwhere').value)$('fown').value='1';drawCol()});
$('sheet').addEventListener('pointermove',e=>{const s=e.target.closest('.stage'),t=$('tilt');if(!t)return;if(!s||matchMedia('(prefers-reduced-motion:reduce)').matches){t.style.transform='';return}const q=s.getBoundingClientRect(),x=(e.clientX-q.left)/q.width-.5,y=(e.clientY-q.top)/q.height-.5;t.style.transform=`rotateY(${x*24}deg) rotateX(${-y*20}deg)`});
for(const ev of['pointerleave','pointerup','pointercancel'])$('sheet').addEventListener(ev,()=>{const t=$('tilt');if(t)t.style.transform=''});
$('sheet').onclick=e=>{if(e.target===$('sheet')){$('sheet').close();return}
 if(e.target.closest('#tart')){const m=$('tart').style.backgroundImage.match(/url\("([^"]+)"\)/);if(m){$('zimg').src=m[1];$('zoom').showModal()}return}
 const b=e.target.closest('button');if(!b)return;const D=b.dataset;if(D.x){$('sheet').close();return}
 if(D.rmall){if(!ready)return;setOwn(openId,0,0);draw();$('sheet').close();return}
 if(D.w){if(!ready)return;cfg.wish=cfg.wish.includes(openId)?cfg.wish.filter(i=>i!==openId):[...cfg.wish,openId];saveCfg();draw();sheet(openId);return}
 if(D.s){if(!ready)return;const o={...(own.get(openId)||{n:0,f:0})};bump(o,D.s);setOwn(openId,o.n,o.f);draw();sheet(openId);($('sheet').querySelector(`[data-s="${D.s}"]:not(:disabled)`)||$('sheet').querySelector('[data-x]')).focus()}
 if(D.edit){const old=cards.get(openId);$('sheet').close();ask('Edit card',c=>{const o=own.get(old.id)||{n:0,f:0},t=c.id!==old.id&&own.get(c.id)||{n:0,f:0};if(c.id!==old.id){setOwn(old.id,0,0);cards.delete(old.id)}if(!cat.some(x=>x.id===c.id))cards.set(c.id,c);setOwn(c.id,o.n+t.n,o.f+t.f);draw()},old)}};
$('zoom').onclick=()=>$('zoom').close();
const chg=()=>{page=0;draw();if(ready)saveCfg()};
const snap=()=>{const{deck,wish,...x}=cfg;return JSON.stringify(x)};
$('sorting').onclick=e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset,L=cfg.levels,was=snap();
 if(D.open){$('fine').open=true;$('fine').scrollIntoView({block:'start'});return}
 if(D.jump){view='binder';page=+D.jump;const p=page;location.hash='collection';page=p;return}
 if(D.all){allSec=!allSec;drawSort();return}
 if(b.id==='sback'){takeCfg({...JSON.parse(hist.pop()),deck:cfg.deck,wish:cfg.wish});chg();return}
 if(b.id==='sreset')cfg={...structuredClone(DEF),deck:cfg.deck,wish:cfg.wish};
 else if(D.pre){const p=PRE[D.pre];cfg.levels=p.k.map((k,i)=>({k,d:p.rev&&!i?-1:1}));cfg.sec=p.s||2}
 else if(D.o)cfg[D.o]=D.o==='newPage'?D.val==='true':D.o==='dual'?D.val:+D.val;
 else if(D.dir)L[D.dir].d*=-1;else if(D.del){L.splice(D.del,1);cfg.sec=Math.min(cfg.sec,L.length)}
 else if(D.mv){const[k,i,d]=D.mv.split(':'),a=[...cfg[k]],j=+i+ +d;[a[i],a[j]]=[a[j],a[i]];cfg[k]=a}else return;
 const key=['pre','o','dir','del','mv'].find(k=>D[k]!==undefined),sel=key&&`[data-${key}="${D[key]}"]${D.val!==undefined?`[data-val="${D.val}"]`:''}`;
 if(snap()!==was){hist.push(was);hist=hist.slice(-20)}chg();if(sel)$('sorting').querySelector(sel)?.focus({preventScroll:true})};
$('addl').onchange=()=>{if($('addl').value){hist.push(snap());cfg.levels.push({k:$('addl').value,d:1});chg()}};
$('addd').onclick=()=>editDeck();$('addp').onclick=()=>editPlayer();$('dec').onclick=()=>$('de').close();$('pec').onclick=()=>$('pe').close();
$('players').onclick=e=>{const w=e.target.closest('[data-who]')?.dataset.who;if(w){who=who===w?'':w;drawDeck()}};
$('dgroups').onclick=e=>{const D=e.target.closest('button')?.dataset;if(D?.dk){sure=false;deckSheet(D.dk)}else if(D?.pe)editPlayer(players.find(p=>p.id===D.pe))};
$('def').oninput=e=>{if(e.target.id==='dt')listNote();if(!dEdit)ls('rb-draft',form())};
$('def').onsubmit=e=>{e.preventDefault();const f=form();if(!f.name)return;const id=dEdit||uid();putDeck({id,...f});if(!dEdit){ls('rb-draft',null);if(cfg.deck){cfg.deck='';saveCfg()}}$('de').close();if(who&&who!==f.player)who='';draw();if(dEdit)deckSheet(id)};
$('pef').onsubmit=e=>{e.preventDefault();const n=$('pn').value.trim();if(!n)return;if(pEdit)players=players.map(p=>p.id===pEdit?{...p,name:n}:p);else players=[...players,{id:uid(),name:n}];putPlayers();$('pe').close();draw()};
$('pd').onclick=()=>{players=players.filter(p=>p.id!==pEdit);putPlayers();$('pe').close();draw()};
$('dk').onclick=async e=>{if(e.target===$('dk')){$('dk').close();return}const a=e.target.closest('[data-a]')?.dataset.a,d=decks.get(dOpen);if(!a||!d)return;
 if(a==='hand'){const P=[];for(const w of status(d).L)if(w.c&&!['Legend','Rune','Battlefield'].includes(w.c.t))for(let i=0;i<w.q;i++)P.push(w.c);for(let i=P.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[P[i],P[j]]=[P[j],P[i]]}
  $('hand').innerHTML=`<div class="hand">${P.slice(0,4).map(c=>art(c)).join('')}</div><p class="dim" style="margin-top:8px">Four random cards from the main deck. Tap Sample hand to draw again.</p>`;hydrate();return}
 if(a==='x')$('dk').close();if(a==='edit'){$('dk').close();editDeck(d)}
 if(a==='built'){putDeck({...d,built:!d.built});draw();deckSheet(d.id)}
 if(a==='del'){if(!sure){sure=true;deckSheet(d.id);$('dk').querySelector('[data-a=del]').focus();return}sure=false;decks.delete(d.id);put('deck-'+d.id,null);$('dk').close();draw()}
 if(a==='copy'){const t=status(d).L.filter(w=>w.buy).map(w=>`${w.buy} ${w.n}`).join('\n');try{await navigator.clipboard.writeText(t);$('dkm').textContent='Missing cards copied.'}catch{$('dkm').textContent=t}}};

/* CSV */
function csv(t){const R=[[]];let v='',q=false;t=t.replace(/^\ufeff/,'');const sep=(t.split('\n')[0].match(/;/g)||[]).length>(t.split('\n')[0].match(/,/g)||[]).length?';':',';
 for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){v+='"';i++}else q=false}else v+=c}else if(c==='"')q=true;else if(c===sep){R.at(-1).push(v);v=''}else if(c==='\n'){R.at(-1).push(v.trim());v='';R.push([])}else v+=c}R.at(-1).push(v);return R.filter(r=>r.some(x=>x.trim()))}
const importCsv=async([f])=>{const R=csv(await f.text()),H=(R.shift()||[]).map(norm),at=(...w)=>H.findIndex(h=>w.includes(h));
 const n=at('name','cardname','card','productname'),k=at('code','cardcode','publiccode','id','cardid','cardnumber','number','collectornumber'),s=at('setcode','set','setname'),q=at('quantity','qty','count','amount','owned','totalquantity'),nn=at('normal','normalquantity','nonfoil'),ff=at('foil','foilquantity','printing','finish','variant','isfoil');
 if(n<0&&k<0){say("That file has no card name or number column, so it can't be read.");return}
 let done=0;bulk=true;lastId=null;for(const r of R){const num=(r[k]||'').trim(),sc=Object.keys(SETS).find(x=>norm(SETS[x])===norm(r[s])||x===norm(r[s])),fv=(r[ff]||'').trim();let a,b;
  if(nn>=0){a=parseInt(r[nn])||0;b=parseInt(fv)||0}else{const t=q<0?1:parseInt(r[q])||0,isf=/foil|true|yes/i.test(fv)&&!/non|not|normal/i.test(fv);a=isf?0:t;b=isf?t:0}
  if(a+b>0){enqueue(match({name:r[n]||num,code:/^[a-z]{2,4}[^a-z0-9]/i.test(num)?num:sc&&num?sc+'-'+num:null}),a,b);done+=a+b}}
 bulk=false;say(done?`${done} cards read from ${f.name}. Check them below, then add them.`:'No cards with a quantity were found in that file.');drawQueue()};files('imp',importCsv);files('imp2',async f=>{location.hash='scan';await importCsv(f)});
$('exp').onclick=async()=>{const c=v=>/[",\n]/.test(v)?`"${String(v).replace(/"/g,'""')}"`:v,l=[...own.keys()].map(i=>cards.get(i)).filter(Boolean).sort(cmp),t=[['Name','Code','Set','Type','Domain','Energy','Rarity','Normal','Foil','TCGplayer USD','Foil USD','TCGplayer AUD','Foil AUD','Location'],...l.map(x=>[x.n,code(x),setName(setOf(x.id)),x.t,x.d.join('/'),x.c,x.r,own.get(x.id).n,own.get(x.id).f,pOf(x.id,0)??'',pOf(x.id,1)??'',...[0,1].map(k=>{const v=pOf(x.id,k);return v&&fx?(v*fx.aud).toFixed(2):''}),place(x.id)])].map(r=>r.map(c).join(',')).join('\n');
 try{if(!dls)throw 0;await dls.save({filename:'riftbound-collection.csv',data:t})}catch(e){if(e===0)try{await navigator.clipboard.writeText(t);say('Copied as CSV. Paste it into a spreadsheet.')}catch{say("Export isn't available in this view.")}}};

const op=(i,a,z)=>$(i).innerHTML=(z!==undefined?`<option value="">${z}</option>`:'')+a.map(x=>`<option>${x}</option>`).join('');
op('fdom',DOM,'Every domain');$('fdom').insertAdjacentHTML('beforeend','<option value="None">Colourless</option>');op('xt',TYPES);op('xr',RAR);op('xd1',DOM,'None');op('xd2',DOM,'None');
addEventListener('hashchange',route);
(async()=>{try{cat=await(await fetch('cards.json')).json()}catch{say("The card list didn't load. Reload the page to try again.")}
 for(const c of cat)cards.set(c.id,c);try{for(const c of await(await fetch('sets.json')).json())if(!cards.has(c.id)){cat.push(c);cards.set(c.id,c)}}catch{}
 try{const f=await(await fetch('prices.json')).json();if(f.p){auto={p:f.p,date:f.date};{const ok=x=>x?.p&&Object.keys(x.p).length?x:null;week=ok(f.week);day=ok(f.day)}if(f.fx?.aud>1.1&&f.fx.aud<2.2)fx={aud:+f.fx.aud,date:String(f.fx.date)};Object.assign(DeviceScan.total,f.totals||{});usePrices(null)}}catch{}
 queue=(ls('rb-q')||[]).filter(q=>q?.c?.id&&q.c.d);DeviceScan.index(cat);sumSet();route();connect()})();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
