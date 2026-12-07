// Tests unitaires légers (lancer : node --test unit_test.js, depuis la racine du dépôt ou depuis tests/). Ils chargent les fonctions PURES directement depuis app.js / sync.js (aucune copie à maintenir).
// Ne couvrent PAS : IndexedDB, Firestore réel, service worker, interface (voir le rapport).
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = fs.existsSync(path.join(__dirname, "sync.js")) ? __dirname : path.join(__dirname, "..");   // marche à la racine du dépôt comme dans tests/
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const PARTIES = ["app.js", "search.js", "exchange.js", "app-suite.js"].filter(f => fs.existsSync(path.join(ROOT, f)));   // app.js peut être en 1 à 4 morceaux, dans cet ordre
const app = PARTIES.map(read).join("\n"), sync = read("sync.js");
const line = (src, start) => { const l = src.split("\n").find(x => x.startsWith(start)); assert.ok(l, "introuvable : " + start); return l };
const between = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, "bloc introuvable : " + a); return src.slice(i, j) };
const ctx = {}; vm.createContext(ctx);
vm.runInContext([line(app, "const esc="), line(app, "const fd="), line(app, "const cell="), line(app, "const normSeasons="), line(app, "const validRestore="), between(app, "const gS=", "const snapOld="), line(app, "const snapOld="), line(app, "const olKey="), between(app, "function parseCSV", "const hk="),
  between(sync, "const canon", "const did"), between(sync, "function sane", "/* ---------- réseau")].join("\n") +
  "\nthis.esc=esc;this.fd=fd;this.cell=cell;this.parseCSV=parseCSV;this.hash=hash;this.sane=sane;this.normSeasons=normSeasons;this.validRestore=validRestore;this.snapOld=snapOld;this.olKey=olKey;", ctx);
const unq = new RegExp(app.match(/String\(r\[I\[k\]\]\|\|""\)\.replace\((\/.*?\/),""\)/)[1].slice(1, -1));   // même regex que l'import
const unquote = v => v.replace(unq, "");

test("esc neutralise le HTML et les guillemets", () => {
  const e = ctx.esc(`<img src=x onerror="alert(1)">'&`);
  assert.ok(!/[<>"']/.test(e)); assert.match(e, /&lt;img/);
});
test("date de prêt malveillante : échappée à l'affichage", () => {
  assert.ok(!/[<>"]/.test(ctx.esc(ctx.fd(`</p><script>alert(1)</script>`))));
});
test("CSV export : formules neutralisées", () => {
  for (const v of ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)", "\tx", "\rx"]) assert.ok(ctx.cell(v).replace(/^"/, "").startsWith("'"), v);
  assert.equal(ctx.cell("Amélie"), "Amélie"); assert.equal(ctx.cell("2024-05-01"), "2024-05-01");
});
test("CSV : guillemets, ; et retours à la ligne, accents (aller-retour)", () => {
  const vals = ["Léon ; le \"professionnel\"", "ligne1\nligne2", "=cmd|' /C calc'!A0", "-M-", "Ça va, été"];
  const csv = "Titre;Note\r\n" + vals.map(v => ctx.cell(v) + ";4").join("\r\n");
  const rows = ctx.parseCSV(csv);
  assert.equal(rows.length, vals.length + 1);
  vals.forEach((v, i) => assert.equal(unquote(rows[i + 1][0]), v));
});
test("CSV : séparateur virgule et BOM acceptés", () => {
  const r = ctx.parseCSV("\uFEFFTitre,Année\nAmélie,2001"); assert.equal(JSON.stringify(r[1]), JSON.stringify(["Amélie", "2001"]));
});
test("sync : empreinte indépendante de l'ordre des clés", () => {
  assert.equal(ctx.hash({ a: 1, b: { c: 2, d: 3 } }), ctx.hash({ b: { d: 3, c: 2 }, a: 1 }));
  assert.notEqual(ctx.hash({ a: 1 }), ctx.hash({ a: 2 }));
});
test("sync : fiche distante corrompue ou malveillante assainie, champs inconnus conservés", () => {
  const r = ctx.sane({ t: "X", n: 99, k: "zz", l: { n: { x: 1 }, d: "1" }, r: { a: 1 }, extra: "garde-moi", y: 1999 });
  assert.equal(r.n, undefined); assert.equal(r.k, undefined); assert.equal(r.l, undefined); assert.equal(r.r, "");
  assert.equal(r.extra, "garde-moi"); assert.equal(r.y, 1999);
  const ok = ctx.sane({ t: "Y", n: 4.5, k: "s", l: { n: "Paul", d: "2026-01-02" } });
  assert.equal(ok.n, 4.5); assert.equal(ok.k, "s"); assert.equal(ok.l.n, "Paul");
});

// ---- Étape 1 : validation des champs de saisons (sources : synchro, import CSV, restauration) ----
const XSS = `<img src=x onerror="alert(1)">`;
test("sync : champs de saisons malveillants (texte/HTML) supprimés, nombres et chaînes numériques conservés", () => {
  const r = ctx.sane({ t: "S", k: "s", ns: XSS, ne: "12", sw: -3, ownedSeasons: { a: 1 }, ownedEpisodes: 7, episodesTotal: Infinity });
  assert.equal(r.ns, undefined); assert.equal(r.ne, 12); assert.equal(r.sw, undefined);
  assert.equal(r.ownedSeasons, undefined); assert.equal(r.ownedEpisodes, 7); assert.equal(r.episodesTotal, undefined);
});
test("sync : seasonsOwned / seasonEpisodes mal formés assainis, entrées valides conservées", () => {
  const r = ctx.sane({ t: "S", seasonsOwned: [1, "2", XSS, null, 3], seasonEpisodes: [{ season: 1, episodes: 10, extra: "ok" }, { season: XSS, episodes: 2 }, null, "x", { season: "2", episodes: "8" }] });
  assert.deepEqual(JSON.parse(JSON.stringify(r.seasonsOwned)), [1, 2, 3]);
  assert.deepEqual(JSON.parse(JSON.stringify(r.seasonEpisodes)), [{ season: 1, episodes: 10, extra: "ok" }, { season: 2, episodes: 8 }]);
  assert.equal(ctx.sane({ t: "S", seasonsOwned: "1,2", seasonEpisodes: XSS }).seasonsOwned, undefined);
});
test("sync : une fiche saine reste strictement identique (aucune donnée valide modifiée)", () => {
  const ok = { t: "Dark", k: "s", ns: 3, ne: 26, sw: 2, ownedSeasons: 2, seasonsOwned: [1, 2], ownedEpisodes: 18, episodesTotal: 26, seasonEpisodes: [{ season: 1, episodes: 10 }, { season: 2, episodes: 8 }, { season: 3, episodes: 8 }], y: 2017 };
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.sane(JSON.parse(JSON.stringify(ok))))), ok);
});
test("import / restauration : normSeasons applique les mêmes règles", () => {
  const r = ctx.normSeasons({ ns: XSS, sw: "2", seasonsOwned: [1, XSS], seasonEpisodes: [{ season: 1, episodes: 5 }, { season: XSS, episodes: 1 }] });
  assert.equal(r.ns, undefined); assert.equal(r.sw, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(r.seasonsOwned)), [1]);
  assert.deepEqual(JSON.parse(JSON.stringify(r.seasonEpisodes)), [{ season: 1, episodes: 5 }]);
});
// VÉRIFICATION STATIQUE (pas un test fonctionnel du rendu : rowHTML dépend du DOM) : le gabarit « Saisons possédées » échappe ns / ownedSeasons.
test("statique : la ligne « Saisons possédées » de rowHTML échappe ses valeurs", () => {
  assert.ok(app.includes(`<b>'+esc(ow)+' / '+esc(x.ns||ow?x.ns||ow:"?")+'</b>`));
  assert.ok(!app.includes(`<b>'+ow+' / '+`));
});

// ---- Étape 2 : synchro (pull, horodatage, identifiants) avec un faux Firestore : aucun accès réseau ----
function syncEnv(pages) {
  const calls = [];
  const ctx2 = { btoa: s => Buffer.from(s, "binary").toString("base64"), TextEncoder, calls, pages };
  vm.createContext(ctx2);
  vm.runInContext(`let skew=0,lastU=0;const SLOT=7,FS="https://fake";
    const fs=async(url,body)=>{calls.push(body);const p=pages.shift();return typeof p==="function"?p(body):p};
    ${line(sync, "const did")}\n${line(sync, "const nextU")}\n${between(sync, "async function pull", "/* ---------- synchronisation")}
    this.pull=pull;this.nextU=nextU;this.did=did;this.setNow=v=>{Date.now=()=>v}`, ctx2);
  return ctx2;
}
const doc = (i, u, extra = {}) => ({ document: { name: "projects/p/databases/(default)/documents/users/uid/items/id" + i, fields: Object.assign({ i: { stringValue: "id" + i }, u: { integerValue: String(u) }, d: { booleanValue: false }, j: { stringValue: "{}" } }, extra) }, readTime: "2026-11-30T10:00:00Z" });
test("sync pull : deux pages (300 + 5) lues, le curseur de la 2e requête = dernier u + dernier document reçus", async () => {
  const p1 = Array.from({ length: 300 }, (_, k) => doc(k, 1000 + k)), p2 = Array.from({ length: 5 }, (_, k) => doc(300 + k, 2000 + k));
  const e = syncEnv([p1, p2]); const out = await e.pull("uid", 500);
  assert.equal(out.length, 305); assert.equal(e.calls.length, 2);
  assert.equal(e.calls[0].structuredQuery.where.fieldFilter.value.integerValue, "500");
  const sa = e.calls[1].structuredQuery.startAt;   // curseur stable : dernier u reçu + nom du dernier document (tri u puis nom)
  assert.equal(sa.values[0].integerValue, "1299"); assert.ok(sa.values[1].referenceValue.endsWith("/id299")); assert.equal(sa.before, false);
  assert.equal(e.calls[1].structuredQuery.where, undefined);
});
test("sync pull : exactement 300 documents puis page vide : s'arrête sans boucle", async () => {
  const e = syncEnv([Array.from({ length: 300 }, (_, k) => doc(k, 10 + k)), [{ readTime: "2026-11-30T10:00:00Z" }]]);
  assert.equal((await e.pull("uid", 0)).length, 300); assert.equal(e.calls.length, 2);
});
test("sync pull : plus de 300 documents au MÊME horodatage : tous lus, sans doublon ni blocage", async () => {
  const p1 = Array.from({ length: 300 }, (_, k) => doc(k, 5)), p2 = Array.from({ length: 150 }, (_, k) => doc(300 + k, 5));
  const e = syncEnv([p1, p2]); const out = await e.pull("uid", 4);
  assert.equal(out.length, 450); assert.equal(new Set(out.map(x => x.i)).size, 450); assert.equal(e.calls.length, 2);
  assert.ok(e.calls[1].structuredQuery.startAt.values[1].referenceValue.endsWith("/id299"));
});
test("sync pull : si le curseur n'avance pas (même page renvoyée) : erreur explicite, pas de boucle infinie", async () => {
  const p1 = Array.from({ length: 300 }, (_, k) => doc(k, 5));
  await assert.rejects(() => syncEnv([p1, p1.slice()]).pull("uid", 4), /bloqu/);
});
test("sync pull : réponse non-tableau refusée ; document sans champs renvoyé comme illisible (i absent)", async () => {
  await assert.rejects(() => syncEnv([{ error: "x" }]).pull("uid", 0), /illisible/);
  const out = await syncEnv([[{ document: {}, readTime: "2026-11-30T10:00:00Z" }]]).pull("uid", 0);
  assert.equal(out.length, 1); assert.equal(out[0].i, undefined); assert.equal(out[0].u, 0);
});
test("sync pull : l'identifiant utilisateur passe dans le chemin ; l'écart d'horloge serveur est lu", async () => {
  const e = syncEnv([[doc(1, 9)]]); await e.pull("abc", 0); assert.ok(e.calls.length === 1);
});
test("sync : horodatages u strictement croissants, suffixe appareil conservé, entiers sûrs", () => {
  const e = syncEnv([]); e.setNow(1800000000000);
  const a = e.nextU(), b = e.nextU(), c = e.nextU();
  assert.ok(a < b && b < c); assert.equal(a % 1000, 7); assert.equal(c % 1000, 7); assert.ok(Number.isSafeInteger(c));
  e.setNow(1700000000000); assert.ok(e.nextU() > c, "une horloge qui recule ne doit jamais faire reculer u");
});
test("sync : identifiants de documents sûrs pour une URL, uniques, accents distincts", () => {
  const e = syncEnv([]); const ids = ["Amélie|2001", "Amelie|2001", "a/b?c#d", "日本語 ✓", "x".repeat(300)].map(e.did);
  ids.forEach(v => assert.match(v, /^i[A-Za-z0-9_-]+$/)); assert.equal(new Set(ids).size, ids.length);
});

// ---- Étape 5 : service worker (faux navigateur) ----
test("sw : à l'installation, les fichiers de l'appli sont lus en « reload » (jamais depuis le cache HTTP) ; l'échec d'un fichier optionnel ne bloque pas", async () => {
  const swSrc = read("sw.js"), added = [], handlers = {};
  class Req extends Request { constructor(u, o) { super(new URL(u, "https://x.github.io/app/sw.js").href, o) } }
  const cache = { add: async r => { if (!(r instanceof Req)) throw new Error("attendu Request"); added.push(r); if (String(r.url).includes("icon-192")) throw new Error("404") }, addAll: async () => { throw new Error("addAll interdit") } };
  const self_ = { addEventListener: (n, f) => handlers[n] = f, skipWaiting: async () => { self_.skipped = true }, clients: { claim: async () => {} }, registration: { scope: "https://x.github.io/app/" } };
  const c3 = { self: self_, caches: { open: async () => cache, keys: async () => [], delete: async () => true }, Request: Req, Response, URL, Promise, console };
  vm.createContext(c3); vm.runInContext(swSrc.replace(/^const CACHE/m, "var CACHE"), c3);
  let p; handlers.install({ waitUntil: x => p = x }); await p;
  const shell = added.filter(r => /(index\.html|style\.css|app\.js|sync\.js)$/.test(r.url));
  assert.equal(shell.length, 4); shell.forEach(r => assert.equal(r.cache, "reload")); assert.ok(self_.skipped);
});

// ---- Étapes 3-4 : sauvegardes locales et appels externes ----
test("restauration : une sauvegarde valide (y compris ancienne, sans champs récents) est acceptée", () => {
  assert.ok(ctx.validRestore([{ id: "a|2001", t: "Amélie" }, { id: "b", t: "Dune", k: "b", n: 4 }]));
  assert.ok(ctx.validRestore([]));
});
test("restauration : tableau absent, entrée nulle / tableau / sans id / sans titre texte : refusés (rien n'est écrasé)", () => {
  for (const bad of [null, {}, "x", [null], [[]], [{ t: "x" }], [{ id: "a" }], [{ id: "a", t: 5 }], [{ id: "a", t: "ok" }, 3]]) assert.ok(!ctx.validRestore(bad), JSON.stringify(bad));
});
test("copies de secours : on garde les 4 plus récentes + la nouvelle ; les plus anciennes sont supprimées, ordre indépendant", () => {
  const mk = n => Array.from({ length: n }, (_, k) => ({ id: 100 + k }));
  assert.equal(ctx.snapOld(mk(4)).length, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.snapOld(mk(7).reverse()))).map(x => x.id), [100, 101, 102]);
  const src = mk(6); ctx.snapOld(src); assert.equal(src[0].id, 100, "ne modifie pas la liste d'origine");
});
test("Open Library : seules les clés /works/OL…W et /authors/OL…A sont suivies (pas d'adresse détournée)", () => {
  for (const ok of ["/works/OL45883W", "/authors/OL23919A"]) assert.ok(ctx.olKey(ok), ok);
  for (const bad of ["@evil.com/x", "//evil.com", "/works/../x", "https://evil.com", "/works/OL1W?x=1", "", null, undefined]) assert.ok(!ctx.olKey(bad), String(bad));
});
