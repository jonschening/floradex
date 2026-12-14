'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let species=[], emb=null, currentPhoto=null, currentBlob=null, enrich={};
/* ---------- sound: synthesized homage, no Nintendo assets ---------- */
let AC=null; const ac=()=>AC??=new (window.AudioContext||window.webkitAudioContext)();
function tone(f,t=.12,type='square',when=0,vol=.12){try{const a=ac(),o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,a.currentTime+when);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+when+t);o.connect(g).connect(a.destination);o.start(a.currentTime+when);o.stop(a.currentTime+when+t);}catch(e){}}
const sfx={activate:()=>[880,1318,1760].forEach((f,i)=>tone(f,.14,'square',i*.09)),
 scan:()=>tone(1568,.07,'square',0,.06), unlock:()=>[659,784,988,1318].forEach((f,i)=>tone(f,.16,'triangle',i*.11,.16)),
 error:()=>tone(196,.3,'sawtooth',0,.1), click:()=>tone(1046,.05,'square',0,.05)};
document.addEventListener('pointerdown',()=>{if(!window._act){window._act=1;sfx.activate();}},{once:false});
/* ---------- IndexedDB ---------- */
function db(){return new Promise((res,rej)=>{const r=indexedDB.open('floradex',1);
 r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('obs',{keyPath:'id'});d.createObjectStore('voice',{keyPath:'dex'});d.createObjectStore('meta',{keyPath:'k'});};
 r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
async function store(name,mode,fn){const d=await db();return new Promise((res,rej)=>{const tx=d.transaction(name,mode),st=tx.objectStore(name);const out=fn(st);tx.oncomplete=()=>res(out&&out.result);tx.onerror=()=>rej(tx.error);});}
const getAll=n=>store(n,'readonly',st=>st.getAll());
const put=(n,v)=>store(n,'readwrite',st=>st.put(v));
const del=(n,k)=>store(n,'readwrite',st=>st.delete(k));
/* ---------- data ---------- */
async function loadData(){
 species=await (await fetch('data/species.json')).json();
 try{const j=await (await fetch('data/taxa-enrichment.json')).json();enrich=j.taxa||j;}catch(e){}
 const buf=await (await fetch('data/embeddings.f16')).arrayBuffer();
 const u=new Uint16Array(buf); emb=new Float32Array(u.length);
 for(let i=0;i<u.length;i++)emb[i]=f16(u[i]);
 renderAll();
}
function f16(h){const s=(h>>15)&1,e=(h>>10)&31,f=h&1023;
 if(e===0)return (s?-1:1)*f/1024*Math.pow(2,-14); if(e===31)return f?NaN:(s?-Infinity:Infinity);
 return (s?-1:1)*(1+f/1024)*Math.pow(2,e-15);}
const entryText=sp=>{const e=enrich[sp.taxonId]||{};
 const kind={houseplant:'houseplant',herb:'culinary or medicinal herb',patio:'patio plant','patio fruit':'patio fruit plant'}[sp.category]||'cultivated plant';
 const where=sp.cultivated?`A cultivated ${kind} in the Houston Florádex.`:`A ${sp.rarity.toLowerCase()} find in the Houston Florádex, recorded ${sp.count.toLocaleString()} times locally.`;
 return `${sp.common}. ${sp.scientific}${e.family?', family '+e.family:''}. ${where} ${e.summary?e.summary.split('. ').slice(0,2).join('. ')+'.':''}`;};
const fields=sp=>{const e=enrich[sp.taxonId]||{};return [
 ['Family',e.family||'—'],['Native status (Texas)',e.establishment_means?e.establishment_means[0].toUpperCase()+e.establishment_means.slice(1):(e.establishment_means_us?'Native to US; Texas status unverified':'Not yet verified in pack')],
 ['Habitat',e.habitat||'Houston area — refine from your finds'],['Bloom months',e.bloom||'See observation log phenology'],
 ['Pollen / allergy',e.pollen||'Not yet verified in pack'],['Toxicity',e.toxicity||'Unknown — do not eat'],
 ['Edibility',e.edibility||'Not established — do not eat wild plants'],
 ['Local records',sp.count.toLocaleString()+' research-grade iNaturalist observations (40 km)'],['Reference photo',e.photo_attribution||'—']];};
/* ---------- views ---------- */
function show(v){$$('.view').forEach(x=>x.classList.toggle('on',x.id==='v-'+v));
 $$('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
 if(v==='map')drawMap(); if(v==='log')renderLog(); if(v==='dex')renderDex();}
$$('#tabs button').forEach(b=>b.onclick=()=>{sfx.click();show(b.dataset.v);});
$('#backBtn').onclick=()=>show('dex');
/* ---------- GBA pixel filter ---------- */
function pixelate(canvas,img){const W=160,H=Math.max(1,Math.round(160*img.height/img.width));
 const t=document.createElement('canvas');t.width=W;t.height=H;const c=t.getContext('2d');
 c.drawImage(img,0,0,W,H);const d=c.getImageData(0,0,W,H),p=d.data;
 for(let i=0;i<p.length;i+=4){for(let j=0;j<3;j++){p[i+j]=Math.round(p[i+j]/51)*51;} // 6 levels/channel, GBA-ish
  const mx=Math.max(p[i],p[i+1],p[i+2]);for(let j=0;j<3;j++)p[i+j]=Math.min(255,p[i+j]*1.12+(mx-p[i+j])*.08);}
 c.putImageData(d,0,0);canvas.width=W;canvas.height=H;canvas.classList.add('pixel');
 canvas.getContext('2d').imageSmoothingEnabled=false;canvas.getContext('2d').drawImage(t,0,0);}
function drawPreview(){const cv=$('#preview');if(!currentPhoto)return;
 if($('#gba').checked)pixelate(cv,currentPhoto);
 else{cv.classList.remove('pixel');const sc=Math.min(1,900/currentPhoto.width);cv.width=Math.round(currentPhoto.width*sc);cv.height=Math.round(currentPhoto.height*sc);cv.getContext('2d').drawImage(currentPhoto,0,0,cv.width,cv.height);}}
$('#gba').onchange=drawPreview; $('#gba2').onchange=renderDex;
/* ---------- photo + inference ---------- */
$('#photo').onchange=async e=>{const f=e.target.files[0];if(!f)return;currentBlob=f;
 /* Downscale before anything else: a full-res iPhone photo decoded into a
    canvas is ~50 MB and contributed to the v1 iOS tab kill. */
 try{currentPhoto=await createImageBitmap(f,{resizeWidth:1024,resizeQuality:'high',imageOrientation:'from-image'});}
 catch(err){try{currentPhoto=await createImageBitmap(f,{resizeWidth:1024,resizeQuality:'high'});}
  catch(err2){currentPhoto=await new Promise((res,rej)=>{const img=new Image();
   img.onload=()=>res(img);img.onerror=rej;img.src=URL.createObjectURL(f);});}}
 $('#previewWrap').hidden=false;drawPreview();$('#results').innerHTML='';
 $('#status').textContent='Ready to identify.';};
/* ---------- model worker (download / load / inference off main thread) ---------- */
const modelWorker=new Worker('worker.js');
let rpcId=0;const rpcPending=new Map();
modelWorker.onmessage=e=>{const m=e.data||{};const p=rpcPending.get(m.id);if(!p)return;
 if(m.type==='progress'){if(p.onProgress)p.onProgress(m);}
 else{rpcPending.delete(m.id);if(m.ok)p.resolve(m);else p.reject(new Error(m.error||'Worker error'));}};
modelWorker.onerror=e=>{for(const p of rpcPending.values())p.reject(new Error('Model worker crashed — reload the page and try again.'));rpcPending.clear();};
function workerCall(type,onProgress,input){
 return new Promise((resolve,reject)=>{const id=++rpcId;
  rpcPending.set(id,{resolve,reject,onProgress});
  modelWorker.postMessage({id,type,input},input?[input.buffer]:[]);});}
const fmtMB=n=>Math.round(n/1048576)+' MB';
function progressText(m){
 if(m.phase==='download')return 'Downloading model (int8, 307 MB)… '+fmtMB(m.loaded)+' of '+fmtMB(m.total)+' ('+Math.floor(100*m.loaded/m.total)+'%). Keep this tab open; it resumes if interrupted.';
 if(m.phase==='load')return 'Loading model…';
 return 'Scanning…';}
async function refreshModelState(){
 try{const st=await workerCall('status');
  if(st.bytes>=st.total){$('#modelState').textContent='Model ready (307 MB int8, on-device). Identification works offline.';
   $('#dlModel').textContent='Model downloaded ✓';$('#dlModel').disabled=true;}
  else if(st.bytes>0){$('#modelState').textContent='Model partly downloaded ('+fmtMB(st.bytes)+' of '+fmtMB(st.total)+'). Tap to resume.';
   $('#dlModel').textContent='Resume model download';}
 }catch(e){}}
$('#dlModel').onclick=async()=>{const btn=$('#dlModel');btn.disabled=true;
 try{await workerCall('download',m=>{$('#modelState').textContent=progressText(m);
   const bar=$('#modelProgress');if(bar){bar.hidden=false;bar.value=m.loaded;bar.max=m.total;}});
  /* Deliberately do NOT load the session here (v1 crash): download and
     load are separate steps; loading happens on first Identify. */
  $('#modelState').textContent='Model downloaded (307 MB). Tap Identify on a photo to load it.';
  sfx.unlock();refreshModelState();}
 catch(e){$('#modelState').textContent='Download failed: '+e.message;sfx.error();btn.disabled=false;}};
function preprocess(img){const S=224,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d');
 const scale=Math.max(S/img.width,S/img.height),w=img.width*scale,h=img.height*scale;
 x.drawImage(img,(S-w)/2,(S-h)/2,w,h);const d=x.getImageData(0,0,S,S).data;
 const mean=[.48145466,.4578275,.40821073],std=[.26862954,.26130258,.27577711];
 const out=new Float32Array(3*S*S);
 for(let i=0;i<S*S;i++)for(let ch=0;ch<3;ch++)out[ch*S*S+i]=(d[i*4+ch]/255-mean[ch])/std[ch];
 return out;}
$('#identify').onclick=async()=>{if(!currentPhoto)return;const st=$('#status');
 try{const beep=setInterval(sfx.scan,450);
  let res;
  try{res=await workerCall('infer',m=>{st.textContent=progressText(m);},preprocess(currentPhoto));}
  finally{clearInterval(beep);}
  const v=res.embedding;let n=0;for(const x of v)n+=x*x;n=Math.sqrt(n);
  const scores=species.map((sp,i)=>{if(!sp.hasEmb)return{sp,score:-1};let dot=0;
   for(let j=0;j<768;j++)dot+=v[j]/n*emb[i*768+j];return{sp,score:dot};})
   .sort((a,b)=>b.score-a.score).slice(0,5);
  const margin=scores[0].score-scores[1].score;
  const band=scores[0].score<0.62?'Not in dex / not sure':margin>=.03?'Very likely':margin>=.015?'Likely — check top 5':'Not sure';
  st.innerHTML=`<span class="band">${band}</span>`;
  if(band.startsWith('Not in'))sfx.error();
  $('#results').innerHTML=scores.map(({sp,score})=>`<div class="cand">
   ${sp.photo?`<img src="${sp.photo}" alt="">`:''}<div class="grow"><b>#${String(sp.dex).padStart(3,'0')} ${sp.common}</b>
   <span class="rar ${sp.rarity}">${sp.rarity}</span><div class="sci">${sp.scientific}</div>
   <div class="bar"><i style="width:${Math.max(0,Math.min(100,(score-.4)*220))}%"></i></div><small>match ${score.toFixed(3)}</small></div>
   <button data-confirm="${sp.dex}">This one ✓</button></div>`).join('')
   +`<button id="mysteryBtn">None of these → mystery tray</button>`;
  $$('#results [data-confirm]').forEach(b=>b.onclick=()=>confirmID(+b.dataset.confirm,true));
  $('#mysteryBtn').onclick=async()=>{await saveObs(null);st.textContent='Saved to mystery tray.';sfx.click();renderAll();};
 }catch(e){st.textContent='Identification failed: '+e.message+' (model downloaded? see More tab)';sfx.error();}};
function gps(){return new Promise(res=>{if(!navigator.geolocation)return res(null);
 navigator.geolocation.getCurrentPosition(p=>res({lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy}),
 ()=>res(null),{timeout:6000,maximumAge:60000});});}
async function photoDataURL(){if(!currentBlob)return null;
 const img=currentPhoto,c=document.createElement('canvas');const scale=Math.min(1,1024/Math.max(img.width,img.height));
 c.width=img.width*scale;c.height=img.height*scale;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
 return c.toDataURL('image/jpeg',.82);}
async function saveObs(dex){const obs={id:Date.now()+'-'+Math.random().toString(36).slice(2,7),dex,
 date:new Date().toISOString(),gps:await gps(),photo:await photoDataURL(),notes:'',best:false};
 await put('obs',obs);return obs;}
async function confirmID(dex,autoVoice){const before=new Set((await getAll('obs')).filter(o=>o.dex).map(o=>o.dex));
 await saveObs(dex);sfx.unlock();renderAll();openCard(dex);
 $('#status').textContent=before.has(dex)?'Seen again — added to log.':'New species added to Florádex!';
 if(autoVoice)speak(dex);}
/* ---------- voice ---------- */
async function speak(dex){const sp=species[dex-1];const pack=await store('voice','readonly',st=>st.get(dex));
 if(pack&&pack.blob){new Audio(URL.createObjectURL(pack.blob)).play();return;}
 if(!('speechSynthesis' in window))return;speechSynthesis.cancel();
 const u=new SpeechSynthesisUtterance(entryText(sp));u.rate=.92;u.pitch=.55; // robotic Dexter homage fallback
 const v=speechSynthesis.getVoices().find(v=>/en[-_]US/i.test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u);}
async function unzipVoicePack(file){
 const buf=await file.arrayBuffer(),v=new DataView(buf),u8=new Uint8Array(buf);
 let eocd=-1;for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-66000);i--){if(v.getUint32(i,true)===0x06054b50){eocd=i;break;}}
 if(eocd<0)throw new Error('Not a zip file.');
 const count=v.getUint16(eocd+10,true);let off=v.getUint32(eocd+16,true);const out=[];
 for(let k=0;k<count;k++){
  if(v.getUint32(off,true)!==0x02014b50)break;
  const method=v.getUint16(off+10,true),csize=v.getUint32(off+20,true),nlen=v.getUint16(off+28,true),elen=v.getUint16(off+30,true),clen=v.getUint16(off+32,true),lho=v.getUint32(off+42,true);
  const name=new TextDecoder().decode(u8.subarray(off+46,off+46+nlen));off+=46+nlen+elen+clen;
  const m=name.match(/(?:^|\/)(\d{1,3})\.(m4a|mp3|wav|ogg)$/i);if(!m)continue;
  const lnlen=v.getUint16(lho+26,true),lelen=v.getUint16(lho+28,true),start=lho+30+lnlen+lelen;
  const comp=u8.subarray(start,start+csize);let blob;
  if(method===0)blob=new Blob([comp],{type:'audio/mp4'});
  else if(method===8){const ds=new DecompressionStream('deflate-raw');blob=await new Response(new Blob([comp]).stream().pipeThrough(ds)).blob();blob=new Blob([blob],{type:'audio/mp4'});}
  else continue;
  out.push({dex:+m[1],blob});
 }
 return out;
}
$('#voiceFiles').onchange=async e=>{let n=0;try{
 for(const f of e.target.files){
  if(/\.zip$/i.test(f.name)){for(const ent of await unzipVoicePack(f)){await put('voice',ent);n++;}}
  else{const m=f.name.match(/(\d{1,3})/);if(m){await put('voice',{dex:+m[1],blob:f});n++;}}
 }
 alert(n+' voice entries imported.');
}catch(err){alert('Voice import failed: '+err.message);}e.target.value='';};
/* ---------- dex / card / badges ---------- */
async function collection(){const obs=await getAll('obs');const byDex={};
 obs.filter(o=>o.dex).forEach(o=>{(byDex[o.dex]??=[]).push(o);});return{obs,byDex};}
async function renderAll(){const{byDex}=await collection();
 $('#count').textContent=`${Object.keys(byDex).length} / ${species.length}`;renderDex();renderLog();}
async function renderDex(){if(!species.length)return;const{byDex}=await collection();
 const q=$('#search').value.toLowerCase(),r=$('#rarityF').value,owned=$('#ownedF').checked,gba=$('#gba2').checked;
 const total=Object.keys(byDex).length;
 $('#badges').innerHTML=[1,10,25,50,100,200,300,400,500].map(n=>
  `<span class="${total>=n?'':'off'}">🏅 ${n} IDs</span>`).join('')
  +['Common','Uncommon','Rare','Legendary'].map(t=>{const c=Object.keys(byDex).filter(d=>species[d-1].rarity===t).length;
   return `<span class="${c?'':'off'}">${t} ×${c}</span>`;}).join('');
 $('#grid').innerHTML=species.filter(sp=>(!r||sp.rarity===r)&&(!owned||byDex[sp.dex])
  &&(!q||(sp.common+' '+sp.scientific).toLowerCase().includes(q))).map(sp=>{
  const mine=byDex[sp.dex],best=mine&&(mine.find(o=>o.best)||mine[mine.length-1]);
  const src=best&&best.photo?best.photo:sp.photo;
  return `<div class="cell ${mine?'':'locked'}" data-dex="${sp.dex}">
   ${src?`<img loading="lazy" class="${gba?'pixel':''}" src="${src}" alt="">`:'<div style="height:72px;font-size:40px">?</div>'}
   <div>#${String(sp.dex).padStart(3,'0')} ${mine?sp.common:'???'}</div>
   <span class="rar ${sp.rarity}">${sp.rarity}</span>${mine?`<div>Seen ×${mine.length}</div>`:''}</div>`;}).join('');
 $$('#grid .cell').forEach(c=>c.onclick=()=>{sfx.click();openCard(+c.dataset.dex);});}
['search','rarityF','ownedF'].forEach(id=>$('#'+id).oninput=renderDex);
async function openCard(dex){const sp=species[dex-1],{byDex}=await collection(),mine=byDex[dex]||[];
 const best=mine.find(o=>o.best)||mine[mine.length-1];
 $('#card').innerHTML=`<h2>#${String(dex).padStart(3,'0')} ${mine.length?sp.common:'???'}
 <span class="rar ${sp.rarity}">${sp.rarity}</span></h2><div class="sci">${sp.scientific}</div>
 ${best&&best.photo?`<img class="hero ${$('#gba2').checked?'pixel':''}" src="${best.photo}">`:sp.photo?`<img class="hero" src="${sp.photo}">`:''}
 <p>${entryText(sp)}</p><button id="speakBtn">▶ Play entry</button>
 ${sp.wiki?`<a href="${sp.wiki}" target="_blank" rel="noopener"><button>Wikipedia</button></a>`:''}
 <table>${fields(sp).map(([k,v])=>`<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
 ${mine.length?`<h3>Your finds (${mine.length})</h3><div class="thumbs">${mine.map(o=>
   o.photo?`<img src="${o.photo}" data-best="${o.id}" title="${o.date.slice(0,10)} — tap to make card photo">`:'').join('')}</div>
  <p class="hint">First ${mine[0].date.slice(0,10)} · last ${mine[mine.length-1].date.slice(0,10)}. Tap a photo to make it the card photo.</p>`
  :'<p class="hint">Not collected yet. Reference photo shown if available.</p>'}`;
 $('#speakBtn').onclick=()=>speak(dex);
 $$('#card [data-best]').forEach(im=>im.onclick=async()=>{const obs=await getAll('obs');
  for(const o of obs)if(o.dex===dex){o.best=o.id===im.dataset.best;await put('obs',o);}openCard(dex);renderDex();});
 show('card');}
/* ---------- map (offline canvas plot, no tiles needed) ---------- */
let mapPts=[];
async function drawMap(){const{obs}=await collection();const pts=obs.filter(o=>o.gps);
 const cv=$('#mapCanvas'),x=cv.getContext('2d');x.fillStyle='#e7f5e1';x.fillRect(0,0,cv.width,cv.height);
 x.strokeStyle='#b2d8a7';for(let i=0;i<cv.width;i+=64){x.beginPath();x.moveTo(i,0);x.lineTo(i,cv.height);x.stroke();}
 for(let i=0;i<cv.height;i+=64){x.beginPath();x.moveTo(0,i);x.lineTo(cv.width,i);x.stroke();}
 if(!pts.length){x.fillStyle='#343a40';x.font='20px Verdana';x.fillText('No GPS finds yet — confirm an ID outdoors.',30,60);mapPts=[];return;}
 let la=pts.map(p=>p.gps.lat),lo=pts.map(p=>p.gps.lng);
 let [a,b,c,d]=[Math.min(...la),Math.max(...la),Math.min(...lo),Math.max(...lo)];
 const pad=.002;a-=pad;b+=pad;c-=pad;d+=pad;
 mapPts=pts.map(o=>({o,x:30+(o.gps.lng-c)/(d-c)*(cv.width-60),y:cv.height-30-(o.gps.lat-a)/(b-a)*(cv.height-60)}));
 for(const p of mapPts){x.fillStyle=p.o.dex?'#c8102e':'#868e96';x.beginPath();x.arc(p.x,p.y,9,0,7);x.fill();
  x.strokeStyle='#fff';x.lineWidth=3;x.stroke();}
 x.fillStyle='#343a40';x.font='15px Verdana';
 x.fillText(`${pts.length} finds · ${a.toFixed(4)}–${b.toFixed(4)}°N, ${Math.abs(d).toFixed(4)}–${Math.abs(c).toFixed(4)}°W`,14,24);}
$('#mapCanvas').onclick=e=>{const r=e.target.getBoundingClientRect();
 const mx=(e.clientX-r.left)*e.target.width/r.width,my=(e.clientY-r.top)*e.target.height/r.height;
 const p=mapPts.sort((p,q)=>(p.x-mx)**2+(p.y-my)**2-((q.x-mx)**2+(q.y-my)**2))[0];
 if(p)$('#mapInfo').innerHTML=`<b>${p.o.dex?species[p.o.dex-1].common:'Mystery'}</b> · ${p.o.date.slice(0,16).replace('T',' ')} · ${p.o.gps.lat.toFixed(5)}, ${p.o.gps.lng.toFixed(5)} <a target="_blank" rel="noopener" href="https://maps.apple.com/?q=${p.o.gps.lat},${p.o.gps.lng}">Open in Maps</a>`;};
/* ---------- log / export / import ---------- */
async function renderLog(){const{obs}=await collection();const sorted=[...obs].sort((a,b)=>b.date.localeCompare(a.date));
 const item=o=>`<div class="logitem">${o.photo?`<img src="${o.photo}">`:''}<div class="grow">
  <b>${o.dex?species[o.dex-1].common:'Mystery plant'}</b><div>${o.date.slice(0,16).replace('T',' ')}</div>
  <div>${o.gps?o.gps.lat.toFixed(5)+', '+o.gps.lng.toFixed(5):'no GPS'}</div></div>
  <button data-del="${o.id}">Delete</button></div>`;
 $('#logList').innerHTML=sorted.filter(o=>o.dex).map(item).join('')||'<p class="hint">No observations yet.</p>';
 $('#mysteryList').innerHTML=sorted.filter(o=>!o.dex).map(item).join('')||'<p class="hint">Empty.</p>';
 $$('[data-del]').forEach(b=>b.onclick=async()=>{await del('obs',b.dataset.del);renderAll();});}
$('#exportBtn').onclick=async()=>{const obs=await getAll('obs');
 const blob=new Blob([JSON.stringify({app:'floradex',version:1,exported:new Date().toISOString(),obs},null,1)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='floradex-collection.json';a.click();};
$('#importFile').onchange=async e=>{const data=JSON.parse(await e.target.files[0].text());
 for(const o of data.obs||[])await put('obs',o);renderAll();alert('Imported '+(data.obs||[]).length+' observations.');};
/* ---------- boot ---------- */
$('#netState').textContent=navigator.onLine?'online':'offline — fully functional';
addEventListener('online',()=>$('#netState').textContent='online');
addEventListener('offline',()=>$('#netState').textContent='offline — fully functional');
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
if(window.caches)caches.delete('floradex-model-v1'); /* purge v1 609 MB fp16 cache */
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
refreshModelState();
loadData().catch(e=>{$('#status').textContent='Pack load failed: '+e.message;});
