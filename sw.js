/* 《红线之上》离线缓存 Service Worker（build 2027-01-01.190）
   · 页面（index.html）：联网优先（绕过 HTTP 缓存），断网才回退本地缓存
   · 同源静态素材（图片/字体/样式/脚本）：缓存优先，首次用到时自动入缓存
   · 音频（music/ audio/）与 Range 请求不拦截，交给浏览器直连，兼容 iOS Safari 的分段播放
   · 缓存版本取自注册地址上的 ?v=<GAME_BUILD>，每次发版换版本并清掉旧缓存
*/
var SW_URL = self.location.href;
var QS = SW_URL.split("?")[1] || "";
var VM = QS.match(/(?:^|&)v=([^&]*)/);
var VER = "hx-sw-" + (VM && VM[1] ? VM[1] : "1");
var SCOPE = self.registration.scope;
var NAV = new URL("index.html", SCOPE).href;

function isAssetPath(rel) {
  return /\.(css|js|woff2?|ttf|otf|jpg|jpeg|png|webp|gif|svg|ico|json|txt|map)$/i.test(rel);
}

self.addEventListener("install", function (event) {
  self.skipWaiting();
  var precache = [NAV, new URL("assets/fonts/noto-serif-sc/fonts.css", SCOPE).href];
  event.waitUntil(
    caches.open(VER).then(function (cache) {
      return Promise.all(precache.map(function (u) {
        return fetch(new Request(u, { cache: "no-store" })).then(function (res) {
          if (res && res.ok) return cache.put(u, res);
        }).catch(function () { });
      }));
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf("hx-sw-") === 0 && k !== VER;
      }).map(function (k) {
        return caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (!req || req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  var scopePath = new URL(SCOPE).pathname;
  if (url.pathname.indexOf(scopePath) !== 0) return;
  var rel = url.pathname.slice(scopePath.length);
  /* 音频与分段请求直连：Safari 播放音频依赖 Range，不走缓存（古风曲库在 assets/audio/ 下，同理） */
  if (/^(music|audio|assets\/audio)\//.test(rel)) return;
  try { if (req.headers.get("range")) return; } catch (eR) { }

  var isNav = req.mode === "navigate" || rel === "" || rel === "index.html";

  if (isNav) {
    var cacheP = caches.open(VER);
    var putP = null;
    var servedCache = false;
    var oldEtag = "";
    var freshEtag = "";
    var oldP = cacheP.then(function (cache) { return cache.match(NAV); }).then(function (c) {
      if (c) oldEtag = c.headers.get("etag") || "";
    }).catch(function () { });
    var netP = oldP.then(function () {
      return fetch(req.url, { cache: "no-store", credentials: "same-origin" });
    }).then(function (res) {
      if (res && res.ok) {
        try {
          freshEtag = res.headers.get("etag") || "";
          var copy = res.clone();
          putP = cacheP.then(function (cache) { return cache.put(NAV, copy); });
        } catch (eC) { }
      }
      return res;
    });
    event.waitUntil(netP.then(function () { return putP; }).then(function () {
      if (servedCache && oldEtag && freshEtag && oldEtag !== freshEtag) {
        return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
          cs.forEach(function (c) { try { c.postMessage({ type: "HX_SW_UPDATE" }); } catch (e) { } });
        });
      }
    }).catch(function () { }));
    event.respondWith(new Promise(function (resolve) {
      var done = false;
      function finish(res) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(res);
      }
      function offlinePage() {
        return new Response(
          '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>红线之上</title></head><body style="margin:0;background:#F4F0E6;font-family:serif;display:grid;place-items:center;min-height:100vh;color:#27384B"><div style="text-align:center"><div style="font-size:24px;font-weight:700;letter-spacing:6px">红线之上</div><div style="margin-top:10px;font-size:13px;color:#545B63">网络不可用，请检查网络后刷新重试</div><button onclick="location.reload()" style="margin-top:16px;padding:8px 16px;border:1px solid #CFC5AC;border-radius:8px;background:#FCFAF3;color:#27384B">刷新</button></div></body></html>',
          { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
        );
      }
      function fromCache() {
        if (done) return;
        cacheP.then(function (cache) { return cache.match(NAV); }).then(function (cached) {
          if (cached) { servedCache = true; return finish(cached); }
          return netP.catch(function () { return null; }).then(function () {
            if (!done) finish(offlinePage());
          });
        });
      }
      var timer = setTimeout(fromCache, 3500);
      netP.then(function (res) {
        if (res && res.ok) finish(res);
        else fromCache();
      }).catch(function () {
        clearTimeout(timer);
        fromCache();
      });
    }));
    return;
  }

  if (!isAssetPath(rel)) return;

  event.respondWith(
    caches.open(VER).then(function (cache) {
      return cache.match(req).then(function (cached) {
        if (cached) return cached;
        return fetch(req).then(function (res) {
          if (res && res.ok && res.type === "basic") {
            try { cache.put(req, res.clone()); } catch (eP) { }
          }
          return res;
        }).catch(function () {
          return cache.match(req).then(function (again) {
            return again || Response.error();
          });
        });
      });
    })
  );
});
