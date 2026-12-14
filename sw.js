const C='floradex-v6'; /* v1.2.3 zip voice import: 513 species */
const ORT='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
const ASSETS=['./','index.html','style.css','app.js','worker.js','manifest.json','data/species.json','data/embeddings.f16','data/taxa-enrichment.json','icons/icon-192.png','icons/icon-512.png',
ORT+'ort.wasm.min.js',ORT+'ort-wasm-simd-threaded.mjs',ORT+'ort-wasm-simd-threaded.wasm'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(
 caches.keys().then(keys=>Promise.all(keys
  .filter(k=>k!==C&&k!=='floradex-model-int8') /* drops v1 shell + 609 MB fp16 model cache */
  .map(k=>caches.delete(k))))
 .then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(u.hostname.includes('huggingface')||u.hostname.includes('cdn-lfs')||u.hostname.includes('cdn.hf.co'))return; // model streamed to OPFS by worker
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(resp=>{
  if(e.request.method==='GET'&&resp.ok){const cp=resp.clone();caches.open(C).then(c=>c.put(e.request,cp));}return resp;})));});
