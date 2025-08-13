const CACHE_NAME='questboard-cache-v1';
const ASSETS=[
  './',
  './index.html',
  './style.css',
  './script.js',
  './audio/chap1.wav',
  './audio/chap2.wav',
  './audio/chap3.wav',
  './audio/chap4.wav',
  './audio/chap5.wav'
];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(ASSETS)));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE_NAME).map(k=>caches.delete(k)))));
});
self.addEventListener('fetch',e=>{
  e.respondWith(caches.match(e.request).then(res=>res||fetch(e.request)));
});
