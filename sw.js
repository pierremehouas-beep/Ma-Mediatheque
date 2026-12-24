/* My Mediatheque — cache limité à cette application */
const CACHE = "my-mediatheque-v105";  // à incrémenter à chaque déploiement : les anciennes versions sont supprimées à l'activation
// app.js, search.js, exchange.js, app-suite.js, doublons.js et sync.js sont installés ensemble : jamais deux versions différentes mélangées hors ligne.
const APP_SHELL = ["./", "./index.html", "./style.css", "./app.js", "./search.js", "./exchange.js", "./app-suite.js", "./doublons.js", "./discogs.js", "./discogs-import.js", "./exports.js", "./genres.js", "./discogs-fill.js", "./vote.js", "./diagnostic.js", "./sync.js"];
const OPTIONAL = ["./manifest.json", "./icon-192.png", "./icon-512.png"];
const IMG_MAX = 400;       // nombre maximal d'images (affiches, pochettes, couvertures) gardées sur l'appareil
// Hôtes d'images mis en cache : une pochette déjà vue s'affiche tout de suite. (Google Books n'en fait pas partie : il n'autorise pas la lecture croisée, on ne le touche pas.)
const IMG_HOSTS = ["image.tmdb.org", "coverartarchive.org", "covers.openlibrary.org"];
const noCors = new Set();   // hôte qui a refusé la lecture croisée : on ne réessaie plus, on laisse le navigateur faire comme avant
const NET_TIMEOUT = 4000;  // réseau trop lent : on sert la copie en cache

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // « reload » : on ignore le cache HTTP du navigateur (GitHub Pages garde les fichiers ~10 min), sinon un ancien app.js pourrait être figé dans le nouveau cache.
    await Promise.all(APP_SHELL.map(u => cache.add(new Request(u, { cache: "reload" }))));
    // Ressources secondaires : un échec ici ne doit jamais bloquer l'installation.
    await Promise.allSettled(OPTIONAL.map(u => cache.add(u)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    // Ne supprime que les anciennes versions de CE service worker.
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("my-mediatheque-") && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function trimImages(cache) {
  const keys = await cache.keys();
  const imgs = keys.filter(r => IMG_HOSTS.includes(new URL(r.url).hostname));
  for (const r of imgs.slice(0, Math.max(0, imgs.length - IMG_MAX))) await cache.delete(r);
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);

  // Affiches, pochettes et couvertures : gardées sur l'appareil (taille plafonnée), servies tout de suite à la 2e vue.
  if (IMG_HOSTS.includes(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      let response = null, tried = false;
      if (!noCors.has(url.hostname)) {
        tried = true;
        // En mode CORS la réponse est lisible (pas « opaque ») : elle ne gonfle pas le quota de stockage.
        try { response = await fetch(url.href, { mode: "cors", credentials: "omit" }) } catch (e) { response = null }
      }
      if (!response) {
        // Lecture croisée refusée (ou hors ligne) : comportement d'origine, sans mise en cache.
        try {
          const plain = await fetch(request);
          if (tried) noCors.add(url.hostname);   // la 2e tentative a marché alors que la 1re non : cet hôte refuse la lecture croisée, on n'insiste plus
          return plain;
        } catch (e2) { return new Response("", { status: 504, statusText: "Hors ligne" }) }
      }
      if (response.ok) {
        event.waitUntil(cache.put(request, response.clone()).then(() => trimImages(cache)).catch(() => {}));
      }
      return response;
    })());
    return;
  }

  // Ne traite que les fichiers servis dans le sous-dossier de cette application.
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const isPage = request.mode === "navigate" || (request.headers.get("accept") || "").includes("text/html");
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(request).then(response => {
      // On ne garde que les vraies réponses complètes de notre site (pas d'erreur, pas de réponse partielle).
      if (response.ok && response.status === 200 && response.type === "basic") cache.put(request, response.clone()).catch(() => {});
      return response;
    });
    event.waitUntil(net.catch(() => {}));
    try {
      // Réseau d'abord ; s'il traîne (mauvaise connexion), on sert la copie locale.
      return await Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), NET_TIMEOUT))]);
    } catch (error) {
      const hit = await cache.match(request, { ignoreSearch: true });
      if (hit) return hit;
      // index.html n'est un repli valable que pour une PAGE ; jamais pour un script, une feuille de style ou une image.
      if (isPage) { const shell = (await cache.match("./index.html")) || (await cache.match("./")); if (shell) return shell }
      try { return await net } catch (e) {}
      return new Response("", { status: 504, statusText: "Hors ligne", headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
  })());
});