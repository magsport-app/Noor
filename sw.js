const CACHE = 'noor-v171';
const AUDIO_CACHE = 'noor-audio-v1';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './fonts/KFGQPC-HAFS.ttf', './icons/header-mark.png', './icons/notification-icon-192.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/notif-96.png', './icons/badge-96.png'];
self.addEventListener('install', function (e) {
  /* الإصدار الجديد بياخد المكان على طول، والملفات بتتجاب من الشبكة مش من كاش المتصفح */
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (u) {
      return fetch(new Request(u, { cache: 'reload' })).then(function (res) {
        if (res && res.ok) return c.put(u, res);
      }).catch(function () {});
    }));
  }).catch(function () {}));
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
  /* ملفات الصوت بتتشغّل من الشبكة مباشرة (بتتقطّع، مش بتتحمّل كلها) */
  if (u.pathname.indexOf('/audio/') >= 0) return;
  e.respondWith(caches.match(r).then(function (hit) {
    if (hit) return hit;
    return fetch(r).then(function (res) {
      /* مبنخزّنش الردود الفاشلة، عشان ملف ناقص ما يتخزنش 404 للأبد */
      if (res && res.ok && res.status === 200) {
        var cl = res.clone();
        caches.open(CACHE).then(function (c) { c.put(r, cl); });
      }
      return res;
    }).catch(function () { return caches.match('./index.html'); });
  }));
});

/* ---------- إشعار الأذان (Web Push) ---------- */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { try { d = { body: e.data.text() }; } catch (e2) { d = {}; } }
  var title = d.title || 'الأذان';
  var opts = {
    body: d.body || '',
    tag: d.tag || 'noor-adhan',
    renotify: true,
    requireInteraction: false,
    /* أيقونات الإشعار بروابط مطلقة: أندرويد بيرسم أيقونة الشريط (badge) كصورة وحيدة اللون،
       ولو الرابط نسبي أو الصورة مش موجودة بيطلع مربع أبيض */
    icon: (function () {
      var i = d.icon || '';
      if (/^https?:\/\//i.test(i)) return i;
      return new URL('./icons/notification-icon-192.png', self.registration.scope).href;
    })(),
    badge: new URL('./icons/badge-96.png', self.registration.scope).href,
    vibrate: [200, 100, 200, 100, 260],
    silent: false,
    lang: 'ar',
    dir: 'rtl',
    data: {
      /* الضغط على الإشعار بيفتح التطبيق على مواقيت الصلاة (مفيش صوت أذان جوه التطبيق) */
      url: (function () {
        var u = d.url || d.u || '';
        if (u) { try { return new URL(u, self.registration.scope).href; } catch (err) { return u; } }
        return self.registration.scope + '?adhan=' + encodeURIComponent(d.k || '') + '&at=' + (d.at || Date.now());
      })(),
      prayer: d.k || d.prayer || ''
    }
  };
  e.waitUntil(self.registration.showNotification(title, opts));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if ('focus' in list[i]) { try { list[i].navigate(url); } catch (err) {} return list[i].focus(); }
    }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  }));
});
