/* My Cash service worker - app shell cache. Bump CACHE when the shell changes. */
var CACHE = 'mycash-v2-spending';
var SCOPE = self.registration.scope;
var SHELL = ['index.html','manifest.json','icon-192.png','icon-512.png','icon-512-maskable.png','apple-touch-icon.png']
  .map(function(p){ return new URL(p, SCOPE).href; });
var ROOT = SCOPE;
var HOME = new URL('index.html', SCOPE).href;

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){ return c.addAll([ROOT].concat(SHELL)); }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k.indexOf('mycash-') === 0 && k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never touch the gold/FX API calls
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function(res){
        if(!res.ok) throw new Error('offline fallback');
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(HOME, copy); });
        return res;
      }).catch(function(){
        return caches.match(HOME).then(function(r){ return r || caches.match(ROOT); });
      })
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(function(hit){
      if (hit) return hit;
      return fetch(req).then(function(res){
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
