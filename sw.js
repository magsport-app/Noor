const CACHE = 'noor-v74';
const AUDIO_CACHE = 'noor-audio-v1';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './fonts/KFGQPC-HAFS.ttf', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).catch(function () {}));
});
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE && k !== AUDIO_CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u;
  try { u = new URL(r.url); } catch (err) { return; }
  if (u.origin !== location.origin) {
    /* تلاوة الورد: تتخزن أول مرة على الجهاز، فالتشغيل التاني بيشتغل بدون نت */
    if (u.hostname === 'cdn.islamic.network' && u.pathname.indexOf('/quran/audio/') === 0) {
      e.respondWith(caches.open(AUDIO_CACHE).then(function (c) {
        return c.match(r).then(function (hit) {
          if (hit) return hit;
          return fetch(r).then(function (res) {
            if (res && (res.status === 200 || res.type === 'opaque')) { try { c.put(r, res.clone()); } catch (err) {} }
            return res;
          });
        });
      }).catch(function () { return fetch(r); }));
    }
    return;
  }
  e.respondWith(caches.match(r).then(function (hit) {
    if (hit) return hit;
    return fetch(r).then(function (res) {
      var cl = res.clone();
      caches.open(CACHE).then(function (c) { c.put(r, cl); });
      return res;
    }).catch(function () { return caches.match('./index.html'); });
  }));
});
