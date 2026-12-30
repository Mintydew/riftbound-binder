/* On-device recognition: read the printed text with Tesseract, then match it to the card list. Nothing leaves the browser. */
const DeviceScan=(()=>{
 let worker=null,starting=null,idx=null;
 const TOTAL={298:'ogn','024':'ogs',221:'sfd',219:'unl',167:'rad',166:'ven'};
 const words=s=>[...new Set(String(s).toLowerCase().replace(/['’]/g,'').match(/[a-z]{4,}/g)||[])];
 const load=src=>new Promise((y,n)=>{const e=document.createElement('script');e.src=src;e.onload=y;e.onerror=()=>n(Error('load'));document.head.append(e)});
 function start(onp){return starting||=(async()=>{
  /* One blob worker holds the language data, the engine and its driver, so nothing loads from another site. */
  const simd=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));
  const get=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u);return r.text()};
  const[b,core,drive]=await Promise.all([get('eng.txt'),get(simd?'ocr-core-simd.js':'ocr-core.js'),get('ocr-worker.js')]);
  if(!window.Tesseract)await load('ocr.js');
  const boot=URL.createObjectURL(new Blob([`const engData=Uint8Array.from(atob("${b.trim()}"),c=>c.charCodeAt(0));self.fetch=async()=>new Response(engData);\n`,core,'\n;self.TesseractCore=TesseractCore;\n',drive],{type:'text/javascript'}));
  worker=await new Promise((y,n)=>{const t=setTimeout(()=>n(Error('slow')),90000);Tesseract.createWorker('eng',1,{workerPath:boot,workerBlobURL:false,langPath:'https://x',cacheMethod:'none',logger:m=>onp?.(m),errorHandler:n}).then(w=>{clearTimeout(t);y(w)},n)});
  return worker})().catch(e=>{starting=null;throw e})}
 function index(cards){const g=new Map();for(const c of cards){const k=c.n+'|'+c.t;let e=g.get(k);if(!e)g.set(k,e={cs:[],w:new Set});e.cs.push(c);for(const w of words((c.w||'')+' '+c.n+' '+c.k.join(' ')))e.w.add(w)}
  const df=new Map();for(const e of g.values())for(const w of e.w)df.set(w,(df.get(w)||0)+1);const N=g.size,idf=w=>Math.log(1+N/df.get(w));
  const by=new Map();for(const w of df.keys())for(const k of[w.slice(0,3)+w.length,w.slice(-3)+w.length])(by.get(k)||by.set(k,[]).get(k)).push(w);
  for(const e of g.values()){e.sum=0;for(const w of e.w)e.sum+=idf(w);e.nw=words(e.cs[0].n)}
  idx={g:[...g.values()],df,idf,by}}
 const near=(a,b)=>{let d=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i]&&++d>1+(a.length>8))return false;return true};
 function readCode(t){const s=t.toUpperCase().replace(/[|]/g,'/'),sets=[...new Set([...Object.values(TOTAL)])].join('|').toUpperCase();
  const fix=x=>x.replace(/O/g,'0').replace(/[IL]/g,'1').replace(/S/g,'5').replace(/B/g,'8');let m,set=null;
  const lead=new RegExp('('+sets+'|0GN|0GS|5FD)').exec(s);if(lead)set={'0GN':'ogn','0GS':'ogs','5FD':'sfd'}[lead[1]]||lead[1].toLowerCase();
  if(m=/([0-9OILSB]{3})\s*([A*]?)\s*\/\s*([0-9OILSB]{3})/.exec(s)){const tot=fix(m[3]);set=(set&&['ven','rad'].includes(set)&&/^16[67]$/.test(tot)?set:TOTAL[tot])||set;if(set)return set+'-'+fix(m[1])+(m[2]==='A'?'a':m[2]==='*'?'s':'')}
  if(m=new RegExp('('+sets+'|0GN|0GS|5FD)[^A-Z0-9]{0,4}([0-9OILSB]{3})([A*]?)(?![A-Z0-9])').exec(s))return set+'-'+fix(m[2])+(m[3]==='A'?'a':m[3]==='*'?'s':'');
  return null}
 function cut(src,x,y,w,h,W){const c=document.createElement('canvas');c.width=W;c.height=Math.round(W*h/w);const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.filter='grayscale(1) contrast(1.25)';g.drawImage(src,x,y,w,h,0,0,c.width,c.height);return c}
 function decide(text,foot){const code=readCode(foot)||readCode(text),seen=new Set;
  for(const w of words(text)){if(idx.df.has(w)){seen.add(w);continue}if(w.length>4)for(const k of[w.slice(0,3)+w.length,w.slice(-3)+w.length]){const v=(idx.by.get(k)||[]).find(v=>near(v,w));if(v){seen.add(v);break}}}
  const S=idx.g.map(e=>{let s=0;for(const w of e.w)if(seen.has(w))s+=idx.idf(w);const nm=e.nw.length?e.nw.filter(w=>seen.has(w)).length/e.nw.length:0;const hit=code&&e.cs.find(c=>c.id===code);return{e,hit,nm,raw:s,s:s/(e.sum+4)+nm*.45+(hit?.7:0)}}).sort((a,b)=>b.s-a.s);
  const[a,b]=S;if(!a||a.s<.42||(!a.hit&&a.raw<5))return{code,c:null};
  const gap=a.s-(b?.s||0),base=a.e.cs.find(c=>!c.v)||a.e.cs[0];
  const agree=a.hit&&(a.nm>=.5||a.raw>8),c=a.hit||base,alone=a.e.cs.length===1;
  let why='';if(gap<.14||(!agree&&a.nm<.5&&a.s<.8))why='Not certain. Check the name';else if(!a.hit&&!alone)why='Check which printing this is';
  else if(a.hit&&!agree)why='Matched by number only';
  return{code,c,why,sure:!why}}
 /* Printings can share a number apart from a trailing "a" or "*", so read that spot again, close up and several ways */
 function tone(c,mode){const g=c.getContext('2d',{willReadFrequently:true}),I=g.getImageData(0,0,c.width,c.height),d=I.data,W=c.width,H=c.height,L=new Float32Array(W*H);for(let i=0;i<L.length;i++)L[i]=d[4*i];
  const S=new Float64Array((W+1)*(H+1));for(let y=0;y<H;y++){let s=0;for(let x=0;x<W;x++){s+=L[y*W+x];S[(y+1)*(W+1)+x+1]=S[y*(W+1)+x+1]+s}}
  const R=Math.round(H*.45);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const x0=Math.max(0,x-R),x1=Math.min(W,x+R),y0=Math.max(0,y-R),y1=Math.min(H,y+R),m=(S[y1*(W+1)+x1]-S[y0*(W+1)+x1]-S[y1*(W+1)+x0]+S[y0*(W+1)+x0])/((x1-x0)*(y1-y0)),v=128+(L[y*W+x]-m)*3.2,o=Math.max(0,Math.min(255,mode==='light'?255-v:v)),k=4*(y*W+x);d[k]=d[k+1]=d[k+2]=o}
  g.putImageData(I,0,0);return c}
 const word=data=>{for(const b of data.blocks||[])for(const p of b.paragraphs)for(const l of p.lines)for(const w of l.words)if(/\d{2,}.{0,3}\/|\/\s*\d{2,}/.test(w.text))return w.bbox;return null};
 async function suffix(src,x,y,w,h,num,box,FW){const s=w/FW,F=box?[x+(box.x0-70)*s,y+h*.9+(box.y0-14)*s,(box.x1-box.x0+110)*s,(box.y1-box.y0+28)*s]:[x,y+h*.93,w*.5,h*.07],q=[Math.max(x,F[0]),Math.max(y,F[1]),F[2],F[3]];q[2]=Math.min(q[2],x+w-q[0]);q[3]=Math.min(q[3],y+h-q[1]);
  let plain=0,alt=0,star=0,odd=0;const sim={0:'0ODQ',1:'1IL',2:'2Z',5:'5S',6:'6G',8:'8B'},dig=[...num].map(n=>'['+(sim[n]||n)+']').join('');await worker.setParameters({tessedit_pageseg_mode:box?'7':'6',tessedit_char_whitelist:'0123456789/*aAOGNSFDULVERDP- '});
  try{for(const[m,W]of[[null,box?900:1500],['dark',box?900:1500],['light',box?900:1500],['light',box?620:2100]]){let c=cut(src,...q,W);if(m)c=tone(c,m);const t=(await worker.recognize(c)).data.text.replace(/\s+/g,' ');
   const k=new RegExp(dig+'\\s?([^\\s/]?)\\s?/').exec(t);if(!k)continue;if(!k[1])plain++;else if(k[1]==='*')star++;else if(/[aA]/.test(k[1]))alt++;else odd++}}
  finally{await worker.setParameters({tessedit_char_whitelist:''})}
  return{plain,alt,star,odd}}
 async function read(src,x,y,w,h){await start();if(!idx)throw Error('index');
  await worker.setParameters({tessedit_pageseg_mode:'11'});const t=(await worker.recognize(cut(src,x,y,w,h,1000))).data.text;
  await worker.setParameters({tessedit_pageseg_mode:'6'});const FW=1700,D=(await worker.recognize(cut(src,x,y+h*.9,w,h*.1,FW),{},{text:true,blocks:true})).data,f=D.text,out={...decide(t,f),text:t+'\n'+f};
  if(!out.c)return out;
  const root=i=>i.replace(/(\d)[as]$/,'$1'),g=idx.g.find(e=>e.cs.includes(out.c)),same=g.cs.filter(c=>root(c.id)===root(out.c.id));
  if(same.length>1){const v=await suffix(src,x,y,w,h,root(out.c.id).split('-')[1].replace(/\D/g,''),word(D),FW),pick=e=>same.find(c=>e?c.id===root(out.c.id)+e:c.id===root(out.c.id)),was=out.c;
   const c0=out.code||'',isR=root(c0)===root(was.id);if(isR&&/a$/.test(c0))v.alt++;else if(isR&&/s$/.test(c0))v.star++;else if(isR)v.plain++;
   /* a dropped "a" or "*" is common and an invented one is rare, so one clear sighting outweighs plain reads */
   const A=pick('a')?v.alt:0,S=pick('s')?v.star:0,sp=Math.max(A,S),ask=()=>{out.why='Two versions look alike. Pick yours';out.sure=false};
   if(sp){out.c=A>=S?pick('a'):pick('s');if(sp<2&&v.plain)ask();else if(/printing/.test(out.why)){out.why='';out.sure=true}}
   else{out.c=pick('')||was;if(v.odd||v.plain<2||pick('s'))ask();else if(/printing/.test(out.why)){out.why='';out.sure=true}}
   out.votes=v}
  return out}
 return{start,index,read,total:TOTAL}})();
