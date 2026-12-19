/* عامل الخدمة لتطبيق متابعة أوامر الشغل
   يحفظ ملفات الواجهة على الموبايل حتى يفتح التطبيق بسرعة.
   بيانات العملاء لا تمر من هنا: تأتي من خادم Google مباشرة. */
var CACHE = 'wo-shell-v4';
var SHELL = [
  './', './index.html', './app.css?v=4', './app.js?v=4', './api.js?v=4', './core.js?v=4', './config.js?v=4',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/icon-64.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('wo-shell-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || req.url.indexOf(self.location.origin) !== 0) return;
  // الشبكة أولا حتى تظهر أي نسخة جديدة فورا، والنسخة المحفوظة لو مفيش إنترنت
  e.respondWith(
    fetch(req).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (r) { return r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined); });
    })
  );
});
