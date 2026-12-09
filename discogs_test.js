// Tests de l'intégration Discogs (optionnelle). Lancer : node --test discogs_test.js (depuis la racine du dépôt ou tests/).
// Le code testé est celui des vrais fichiers (discogs.js, app.js, search.js, index.html, sw.js) ; le réseau Discogs est SIMULÉ avec des réponses
// au format documenté de l'API. Ces tests NE prouvent PAS que l'API réelle répond comme prévu (voir le rapport) : ils prouvent la logique,
// les chemins d'erreur, et que sans jeton l'appli se comporte exactement comme avant.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = fs.existsSync(path.join(__dirname, "sync.js")) ? __dirname : path.join(__dirname, "..");
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const APP = rd("app.js"), SEARCH = rd("search.js"), HTML = rd("index.html"), SW = rd("sw.js"), DG = rd("discogs.js");
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, "introuvable : " + a.slice(0, 50)); const j = s.indexOf(b, i); assert.ok(j > i, "fin introuvable : " + b.slice(0, 50)); return s.slice(i, j) };
const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcd";
const J = x => JSON.parse(JSON.stringify(x));

/* ---------- environnement simulé ---------- */
function env(o = {}) {
  const store = new Map(o.token ? [["mt_discogs_token", o.token]] : []), calls = [], els = {};
  const el = id => els[id] || (els[id] = { id, value: "", textContent: "", hidden: false, innerHTML: "", children: [], append(b) { this.children.push(b) } });
  const ctx = { console, URL, Promise, setTimeout, clearTimeout, Number, JSON, Array, Object, Set, String, RegExp, Error, isFinite, Math,
    window: {}, navigator: { onLine: o.online !== false }, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    document: { getElementById: el, createElement: () => ({ append() {} }) }, confirm: () => o.confirm !== false,
    fj: async (u, init, ms, tries) => { calls.push({ u: String(u), ms, tries }); return o.net(String(u), calls.length) } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(DG, ctx); return { ctx, calls, store, el } }
const err = (status, extra) => Object.assign(new Error("HTTP " + status), { status }, extra);

/* échantillons au format de l'API Discogs */
const S1 = { id: 1234567, type: "release", title: "Daft Punk - Homework", year: "1997", country: "France", format: ["Vinyl", "LP", "Album"], label: ["Soma Quality Recordings", "Virgin"], catno: "V2821", genre: ["Electronic"], style: ["House", "Techno"], barcode: ["724384960650"] };
const S2 = { id: 7654321, type: "release", title: "Daft Punk - Homework", year: "1997", country: "UK", format: ["CD", "Album"], label: ["Virgin (2)"], catno: "CDV 2821", genre: ["Electronic"], style: ["House"] };
const SMASTER = { id: 5, type: "master", title: "Daft Punk - Homework" };
const REL = { id: 1234567, tracklist: [{ position: "", type_: "heading", title: "Face un" }, { position: "A1", type_: "track", title: "Daftendirekt" }, { position: "A2", type_: "track", title: "WDPK 83.7 FM" },
  { position: "B1", type_: "track", title: "Revolution 909" }, { position: "B2", type_: "track", title: "Da Funk" }, { position: "C1", type_: "track", title: "Teachers" }, { position: "D1", type_: "track", title: "Alive" }] };

test("sans jeton : aucune requête, rien ne change", async () => {
  const e = env({ net: () => assert.fail("réseau appelé sans jeton") });
  assert.equal(e.ctx.MTDiscogs.ready(), false);
  assert.deepEqual(J(await e.ctx.MTDiscogs.byBarcode(["724384960650"])), []);
  assert.deepEqual(J(await e.ctx.MTDiscogs.search("daft punk")), []);
  assert.deepEqual(J(await e.ctx.MTDiscogs.release(1234567)), { tracks: "", price: "" });
  assert.equal(e.calls.length, 0);
});
test("un jeton de forme invalide n'active pas Discogs", () => {
  for (const bad of ["court", "a b c d e f g h i j k l m n o p q r s t", "é".repeat(30), "x".repeat(200)]) assert.equal(env({ token: bad, net: () => ({}) }).ctx.MTDiscogs.ready(), false);
});
test("transformation d'un résultat : artiste, titre, pressage, style, support", () => {
  const e = env({ token: TOKEN, net: () => ({}) }), r = e.ctx.MTDiscogs._map(S1);
  assert.equal(r.titre, "Homework"); assert.equal(r.realisateur, "Daft Punk"); assert.equal(r.annee, "1997"); assert.equal(r.support, "Vinyle");
  assert.equal(r.genre, "House / Techno / Electronic"); assert.equal(r.production, "Soma Quality Recordings"); assert.equal(r.cat, "V2821"); assert.equal(r.pays, "France");
  assert.equal(r._dg, 1234567); assert.equal(r.affiche, ""); assert.match(r.detail, /France · V2821 · Vinyl LP Album/);
  const c = e.ctx.MTDiscogs._map(S2); assert.equal(c.support, "CD"); assert.equal(c.production, "Virgin");   /* « Virgin (2) » = homonyme Discogs */
});
test("résultats inutilisables ignorés (master, sans id, sans titre)", () => {
  const e = env({ token: TOKEN, net: () => ({}) }), M = e.ctx.MTDiscogs;
  assert.equal(M._map(SMASTER), null); assert.equal(M._map({ title: "A - B" }), null); assert.equal(M._map({ id: 1, title: "" }), null); assert.equal(M._map(null), null);
  assert.equal(M._mapAll({}).length, 0); assert.equal(M._mapAll({ results: "oups" }).length, 0); assert.equal(M._mapAll(null).length, 0);
  assert.equal(M._map({ id: 2, type: "release", title: "Sans artiste" }).titre, "Sans artiste");
  assert.equal(M._map({ id: 2, type: "release", title: "A - B", year: "n/a", catno: "none" }).cat, "");
  assert.equal(M._mapAll({ results: Array.from({ length: 30 }, (_, i) => ({ ...S1, id: i + 1 })) }).length, 8);
});
test("support : vinyle, K7, CD, fichier, inconnu", () => {
  const s = env({ token: TOKEN, net: () => ({}) }).ctx.MTDiscogs._support;
  assert.equal(s(["Vinyl", '12"']), "Vinyle"); assert.equal(s(["Cassette"]), "K7"); assert.equal(s(["CD", "Album"]), "CD"); assert.equal(s(["File", "MP3"]), "MP3");
  assert.equal(s(["Box Set"]), ""); assert.equal(s(undefined), ""); assert.equal(s([{ name: "Vinyl" }]), "Vinyle");
});
test("liste des titres : par face, par disque, simple, vide", () => {
  const t = env({ token: TOKEN, net: () => ({}) }).ctx.MTDiscogs._tracks;
  assert.equal(t(REL.tracklist), "## Face A\nDaftendirekt\nWDPK 83.7 FM\n## Face B\nRevolution 909\nDa Funk\n## Face C\nTeachers\n## Face D\nAlive");
  assert.equal(t([{ position: "1", title: "Un" }, { position: "2", title: "Deux" }]), "Un\nDeux");
  assert.equal(t([{ position: "1-1", title: "a" }, { position: "1-2", title: "b" }, { position: "2-1", title: "c" }]), "## Disque 1\na\nb\n## Disque 2\nc");
  assert.equal(t([{ position: "A1", title: "x" }, { position: "", title: "sans position" }]), "x\nsans position");   /* mélange : liste simple, rien n'est perdu */
  assert.equal(t([{ position: "A", title: "x" }, { position: "B", title: "y" }]), "## Face A\nx\n## Face B\ny");
  assert.equal(t([{ position: "1", type_: "index", title: "Suite", sub_tracks: [{ position: "1a", title: "I" }, { position: "1b", title: "II" }] }]), "I\nII");
  assert.equal(t(undefined), ""); assert.equal(t([null, { title: "  " }]), "");
});
test("prix : indicatif, jamais inventé", () => {
  const p = env({ token: TOKEN, net: () => ({}) }).ctx.MTDiscogs._price;
  assert.match(p({ lowest_price: { value: 24.5, currency: "EUR" }, num_for_sale: 3 }), /24,50 € \(3 offres\)\. À titre indicatif/);
  assert.match(p({ lowest_price: { value: 9, currency: "USD" }, num_for_sale: 1 }), /9,00 USD \(1 offre\)/);
  const SG = { "Mint (M)": { currency: "EUR", value: 58 }, "Near Mint (NM or M-)": { currency: "EUR", value: 41.2 }, "Very Good Plus (VG+)": { currency: "EUR", value: 30 }, "Good (G)": { currency: "EUR", value: 12.5 }, "Poor (P)": { currency: "EUR", value: 6 } };
  assert.equal(p({ lowest_price: { value: 24.5, currency: "EUR" }, num_for_sale: 3 }, SG), "Prix le plus bas en vente sur Discogs : 24,50 € (3 offres). Estimation selon l'état : de 6,00 € à 58,00 €. À titre indicatif.");
  assert.equal(p(null, SG), "Estimation selon l'état : de 6,00 € à 58,00 €. À titre indicatif.");
  assert.equal(p({ lowest_price: { value: 9, currency: "USD" }, num_for_sale: 1 }, { a: { currency: "USD", value: 3 }, b: { currency: "USD", value: 20 } }), "Prix le plus bas en vente sur Discogs : 9,00 USD (1 offre). Estimation selon l'état : de 3,00 USD à 20,00 USD. À titre indicatif.");
  for (const bad of [null, {}, "x", { a: { value: 5 } }, { a: { value: 5 }, b: { value: 5 } }, { a: { value: "abc" }, b: { value: -1 } }, { a: null, b: 7 }]) assert.equal(p(null, bad), "", "fourchette invalide ignorée");
  for (const x of [null, {}, { lowest_price: null, num_for_sale: 0 }, { lowest_price: { value: 0 }, num_for_sale: 2 }, { lowest_price: { value: "abc" }, num_for_sale: 2 }, { lowest_price: { value: 5 }, num_for_sale: 0 }]) assert.equal(p(x), "");
});
test("code-barres : variantes essayées dans l'ordre, arrêt au premier résultat, jeton dans l'URL", async () => {
  const e = env({ token: TOKEN, net: u => u.includes("barcode=0724384960650") ? { results: [S1, S2] } : { results: [] } });
  const r = await e.ctx.MTDiscogs.byBarcode(["724384960650", "0724384960650", "724384960650"]);
  assert.equal(r.length, 2); assert.equal(e.calls.length, 2);                       /* doublon de variante ignoré, arrêt dès le 2e code */
  assert.ok(e.calls[0].u.startsWith("https://api.discogs.com/database/search?")); assert.match(e.calls[0].u, /type=release/); assert.match(e.calls[0].u, new RegExp("token=" + TOKEN));
});
test("recherche par titre : requête encodée, vide ignorée", async () => {
  const e = env({ token: TOKEN, net: () => ({ results: [S1] }) });
  assert.equal((await e.ctx.MTDiscogs.search("  Daft Punk   Homework & co ")).length, 1); assert.match(e.calls[0].u, /q=Daft\+Punk\+Homework\+%26\+co/);
  assert.deepEqual(J(await e.ctx.MTDiscogs.search("   ")), []); assert.equal(e.calls.length, 1);
});
test("fiche détaillée : titres + prix ; le prix en échec n'empêche pas les titres", async () => {
  let e = env({ token: TOKEN, net: u => u.includes("/marketplace/stats/") ? { lowest_price: { value: 30, currency: "EUR" }, num_for_sale: 2 } : REL });
  let r = await e.ctx.MTDiscogs.release(1234567); assert.match(r.tracks, /^## Face A/); assert.match(r.price, /30,00 €/); assert.match(e.calls[1].u, /curr_abbr=EUR/);
  e = env({ token: TOKEN, net: u => { if (u.includes("/marketplace/")) throw err(403); return REL } });
  r = await e.ctx.MTDiscogs.release(1234567); assert.match(r.tracks, /Da Funk/); assert.equal(r.price, "");
  for (const bad of [0, -3, 1.5, "abc", NaN, null]) assert.deepEqual(J(await e.ctx.MTDiscogs.release(bad)), { tracks: "", price: "" });
  e = env({ token: TOKEN, net: () => { throw err(404) } }); await assert.rejects(() => e.ctx.MTDiscogs.release(9), { status: 404 });
});
test("fiche détaillée : prix le plus bas + fourchette selon l'état ; sans réglages vendeur, tout le reste marche", async () => {
  const SG = { "Mint (M)": { currency: "EUR", value: 58 }, "Good (G)": { currency: "EUR", value: 12.5 }, "Poor (P)": { currency: "EUR", value: 6 } }, ST = { lowest_price: { value: 30, currency: "EUR" }, num_for_sale: 2 };
  let e = env({ token: TOKEN, net: u => u.includes("/marketplace/stats/") ? ST : u.includes("/price_suggestions/") ? SG : REL });
  let r = await e.ctx.MTDiscogs.release(1234567); assert.equal(r.price, "Prix le plus bas en vente sur Discogs : 30,00 € (2 offres). Estimation selon l'état : de 6,00 € à 58,00 €. À titre indicatif."); assert.match(r.tracks, /^## Face A/);
  assert.ok(e.calls.some(c => /\/marketplace\/price_suggestions\/1234567\?token=/.test(c.u)));
  e = env({ token: TOKEN, net: u => { if (u.includes("/price_suggestions/")) throw err(403); return u.includes("/marketplace/stats/") ? ST : REL } });
  r = await e.ctx.MTDiscogs.release(1234567); assert.equal(r.price, "Prix le plus bas en vente sur Discogs : 30,00 € (2 offres). À titre indicatif."); assert.match(r.tracks, /Da Funk/);
  e = env({ token: TOKEN, net: u => { if (u.includes("/marketplace/")) throw err(403); return REL } });
  r = await e.ctx.MTDiscogs.release(1234567); assert.equal(r.price, ""); assert.match(r.tracks, /Da Funk/);
  e = env({ token: TOKEN, net: u => u.includes("/price_suggestions/") ? SG : REL }); r = await e.ctx.MTDiscogs.release(1234567); assert.match(r.price, /^Estimation selon l'état : de 6,00 € à 58,00 €/);
});
test("messages d'erreur lisibles, sans jamais citer le jeton", () => {
  const M = env({ token: TOKEN, net: () => ({}) }).ctx.MTDiscogs, m = s => M.msgOf(err(s));
  assert.match(m(401), /jeton Discogs refusé/); assert.match(m(429), /saturé/); assert.match(m(404), /introuvable/); assert.match(m(403), /refusé/); assert.match(m(500), /indisponible/);
  assert.match(M.msgOf({ timeout: 1 }), /lentement/); assert.match(M.msgOf(new Error("x")), /indisponible/); assert.match(M.msgOf(null), /indisponible/);
  assert.match(env({ online: false, net: () => ({}) }).ctx.MTDiscogs.msgOf(err(500)), /pas de connexion/);
  for (const s of [401, 403, 404, 429, 500]) assert.ok(!m(s).includes(TOKEN));
});

/* ---------- Réglages : enregistrement du jeton ---------- */
const tick = () => new Promise(r => setImmediate(r));
test("Réglages : jeton valide enregistré et vérifié", async () => {
  const e = env({ net: u => { assert.match(u, /\/oauth\/identity\?token=/); return { username: "pedro_vinyl" } } });
  e.el("dgk").value = TOKEN; e.el("dgs").onclick && await e.el("dgs").onclick();
  assert.equal(e.store.get("mt_discogs_token"), TOKEN); assert.match(e.el("dgst").textContent, /valide : connecté comme pedro_vinyl/); assert.equal(e.el("dgk").value, ""); assert.equal(e.el("dgr").hidden, false);
});
test("Réglages : jeton refusé (401) non gardé, l'ancien est restauré", async () => {
  const OLD = "Z".repeat(40), e = env({ token: OLD, net: () => { throw err(401) } });
  e.el("dgk").value = TOKEN; await e.el("dgs").onclick();
  assert.equal(e.store.get("mt_discogs_token"), OLD); assert.match(e.el("dgst").textContent, /refusé par Discogs : il n'a pas été gardé/);
  const e2 = env({ net: () => { throw err(401) } }); e2.el("dgk").value = TOKEN; await e2.el("dgs").onclick();
  assert.equal(e2.store.has("mt_discogs_token"), false); assert.equal(e2.el("dgr").hidden, true);
});
test("Réglages : hors ligne, le jeton est gardé avec un message honnête ; forme invalide et champ vide refusés", async () => {
  const e = env({ net: () => { throw err(0, { status: undefined }) } }); e.el("dgk").value = TOKEN; await e.el("dgs").onclick();
  assert.equal(e.store.get("mt_discogs_token"), TOKEN); assert.match(e.el("dgst").textContent, /enregistré, mais Discogs n'a pas pu être joint/);
  const f = env({ net: () => assert.fail("pas de réseau") }); f.el("dgk").value = "pas un jeton !"; await f.el("dgs").onclick(); assert.equal(f.store.size, 0); assert.match(f.el("dgst").textContent, /bonne forme/);
  f.el("dgk").value = ""; await f.el("dgs").onclick(); assert.match(f.el("dgst").textContent, /Colle d'abord/);
});
test("Réglages : retirer le jeton demande confirmation", () => {
  const e = env({ token: TOKEN, net: () => ({}), confirm: false }); e.el("dgr").onclick(); assert.equal(e.store.has("mt_discogs_token"), true);
  const g = env({ token: TOKEN, net: () => ({}) }); g.el("dgr").onclick(); assert.equal(g.store.has("mt_discogs_token"), false); assert.match(g.el("dgst").textContent, /Pas de jeton/);
});

/* ---------- branchements dans l'appli (vrai code de app.js / search.js dans un faux navigateur) ---------- */
const LOOKUP = between(APP, "async function lookupBC(", '$("bc").onclick=scanCode'), BCVARS = APP.split("\n").find(l => l.startsWith("const bcVars=")),
  UPCE = APP.split("\n").find(l => /^(const|function) upceToA/.test(l));
function bcEnv(o) {
  const e = env(o), log = { shown: [], msgs: [], mb: 0 };
  Object.assign(e.ctx, { typ: "m", sleep: async () => {}, msg: t => log.msgs.push(t), show: (a, s) => log.shown.push({ a: J(a), s }),
    mbget: async () => { log.mb++; if (o.mb === "fail") throw err(503); return o.mb || { releases: [] } }, lookupISBN: async () => "isbn", $: id => e.el(id) });
  vm.runInContext((UPCE || "const upceToA=()=>null;") + "\n" + BCVARS + "\n" + LOOKUP + "\nthis.lookupBC=lookupBC;", e.ctx); return { e, log } }
const MBREL = { releases: [{ id: "r1", title: "Homework", date: "1997-01-20", "artist-credit": [{ name: "Daft Punk" }], "release-group": { id: "g1" }, media: [{ format: "Vinyl" }], "label-info": [{ label: { name: "Soma" } }] }] };

test("scan musique : Discogs d'abord, MusicBrainz non sollicité s'il répond", async () => {
  const { e, log } = bcEnv({ token: TOKEN, net: () => ({ results: [S1] }) });
  assert.equal(await e.ctx.lookupBC("724384960650"), true); assert.equal(log.mb, 0); assert.equal(log.shown[0].s, "Discogs (code-barres)"); assert.equal(log.shown[0].a[0].titre, "Homework");
});
test("scan musique : Discogs en panne ou vide => MusicBrainz prend le relais comme avant", async () => {
  for (const net of [() => { throw err(429) }, () => { throw err(401) }, () => ({ results: [] }), () => { throw new Error("réseau") }]) {
    const { e, log } = bcEnv({ token: TOKEN, net, mb: MBREL }); assert.equal(await e.ctx.lookupBC("724384960650"), true); assert.equal(log.shown[0].s, "MusicBrainz (code-barres)") } });
test("scan musique : les deux échouent => message clair, retourne false", async () => {
  let { e, log } = bcEnv({ token: TOKEN, net: () => ({ results: [] }) }); assert.equal(await e.ctx.lookupBC("724384960650"), false); assert.match(log.msgs.pop(), /absent de MusicBrainz et de Discogs/);
  ({ e, log } = bcEnv({ token: TOKEN, net: () => { throw err(429) } })); assert.equal(await e.ctx.lookupBC("724384960650"), false); assert.match(log.msgs.pop(), /absent de MusicBrainz \(Discogs est saturé/);
});
test("scan musique SANS jeton : comportement d'origine, zéro appel Discogs", async () => {
  const { e, log } = bcEnv({ net: () => assert.fail("Discogs appelé sans jeton"), mb: MBREL }); assert.equal(await e.ctx.lookupBC("724384960650"), true); assert.equal(log.shown[0].s, "MusicBrainz (code-barres)");
  const b = bcEnv({ net: () => assert.fail("x"), mb: { releases: [] } }); assert.equal(await b.e.ctx.lookupBC("724384960650"), false); assert.equal(b.log.msgs.pop(), "Code 724384960650 absent de MusicBrainz (fréquent sur les éditions rares) : cherche par titre.");
});
test("scan film / livre : jamais de Discogs", async () => {
  for (const t of ["f", "s", "b"]) { const { e, log } = bcEnv({ token: TOKEN, net: () => assert.fail("Discogs appelé hors musique") }); e.ctx.typ = t; await e.ctx.lookupBC("724384960650"); assert.equal(log.mb, 0) } });

const FINDSRC = between(SEARCH, 'if(typ==="m"){let a=[],er=null;', 'sh2(a,a.length&&a[0]._dg?"Discogs":"MusicBrainz");return}') + 'sh2(a,a.length&&a[0]._dg?"Discogs":"MusicBrainz");return}';
function findEnv(o) {
  const e = env(o), log = { shown: [], msgs: [] };
  Object.assign(e.ctx, { typ: "m", mbz: async () => { if (o.mb instanceof Error) throw o.mb; return o.mb || [] }, ms2: t => log.msgs.push(t), sh2: (a, s) => log.shown.push({ n: a.length, s }), netMsg: x => "net:" + (x.status || "?") });
  vm.runInContext("async function run(q,y,au){" + FINDSRC + "\n}\nthis.run=run;", e.ctx); return { e, log } }
test("recherche par titre : MusicBrainz suffit => Discogs non appelé", async () => {
  const { e, log } = findEnv({ token: TOKEN, mb: [{ titre: "x" }], net: () => assert.fail("appelé") }); await e.ctx.run("homework", "", "daft punk"); assert.deepEqual(log.shown, [{ n: 1, s: "MusicBrainz" }]);
});
test("recherche par titre : MusicBrainz vide => Discogs ; requête = artiste + titre", async () => {
  const { e, log } = findEnv({ token: TOKEN, mb: [], net: () => ({ results: [S1, S2] }) }); await e.ctx.run("homework", "", "daft punk");
  assert.deepEqual(log.shown, [{ n: 2, s: "Discogs" }]); assert.match(e.calls[0].u, /q=daft\+punk\+homework/);
});
test("recherche par titre : MusicBrainz en erreur + Discogs ok => résultats Discogs", async () => {
  const { e, log } = findEnv({ token: TOKEN, mb: err(503), net: () => ({ results: [S1] }) }); await e.ctx.run("homework", "", ""); assert.deepEqual(log.shown, [{ n: 1, s: "Discogs" }]);
});
test("recherche par titre : tout en erreur => message d'erreur d'origine", async () => {
  const { e, log } = findEnv({ token: TOKEN, mb: err(503), net: () => { throw err(429) } }); await e.ctx.run("homework", "", ""); assert.equal(log.shown.length, 0); assert.deepEqual(log.msgs, ["Recherche impossible (net:503) : remplis la fiche à la main."]);
});
test("recherche par titre SANS jeton : identique à l'ancien comportement", async () => {
  let { e, log } = findEnv({ mb: [], net: () => assert.fail("x") }); await e.ctx.run("homework", "", ""); assert.deepEqual(log.shown, [{ n: 0, s: "MusicBrainz" }]);
  ({ e, log } = findEnv({ mb: err(503), net: () => assert.fail("x") })); await e.ctx.run("homework", "", ""); assert.deepEqual(log.msgs, ["Recherche impossible (net:503) : remplis la fiche à la main."]); assert.equal(log.shown.length, 0);
});

const FILL = between(APP, "function fill(c){", "function seasonEditor(f){");
function fillEnv(o) {
  const e = env(o), vals = {}, $ = id => vals[id] || (vals[id] = { id, value: "", textContent: "" });
  Object.assign(e.ctx, { typ: o.typ || "m", SUP: ["Vinyle", "CD", "K7", "MP3"], $, coverUI() {}, seasonEditor() {}, mbTracks: async () => "", bookSyn: async () => [], isbnNorm: x => x, cur: null });
  vm.runInContext(FILL + "\nthis.fill=fill;this.getCur=()=>cur;this.setCur=v=>{cur=v};", e.ctx); return { e, vals } }
const CAND = () => ({ titre: "Homework", realisateur: "Daft Punk", annee: "1997", genre: "House", affiche: "", support: "Vinyle", production: "Soma", duree: "", acteurs: "", synopsis: "", cat: "V2821", pays: "France", detail: "x", _dg: 1234567 });
test("choix d'un résultat Discogs : n° de catalogue, pays, support, puis titres par face et prix indicatif", async () => {
  const { e, vals } = fillEnv({ token: TOKEN, net: u => u.includes("/marketplace/") ? { lowest_price: { value: 40, currency: "EUR" }, num_for_sale: 5 } : REL });
  e.ctx.fill(CAND()); assert.equal(vals.fMc.value, "V2821"); assert.equal(vals.fMp.value, "France"); assert.equal(vals.fS.value, "Vinyle"); assert.equal(vals.fT.value, "Homework"); assert.equal(vals.fR.value, "Daft Punk");
  assert.equal(vals.fMv ? vals.fMv.value : "", "", "la valeur n'est JAMAIS remplie toute seule");
  await tick(); await tick(); await tick(); assert.match(vals.fO.value, /^## Face A\nDaftendirekt/); assert.match(e.ctx.getCur().ov, /Da Funk/); assert.match(vals.synS.textContent, /Titres récupérés sur Discogs\. Prix le plus bas en vente sur Discogs : 40,00 €/);
});
test("titres Discogs : jamais écrasés si tu as déjà écrit, ni appliqués à une autre fiche", async () => {
  let { e, vals } = fillEnv({ token: TOKEN, net: () => REL }); e.ctx.fill(CAND()); vals.fO.value = "mes titres"; await tick(); await tick(); await tick(); assert.equal(vals.fO.value, "mes titres");
  ({ e, vals } = fillEnv({ token: TOKEN, net: () => REL })); e.ctx.fill(CAND()); e.ctx.setCur({ pi: "autre" }); await tick(); await tick(); await tick(); assert.equal(vals.fO.value, "", "fiche changée entre-temps");
});
test("titres Discogs : échec réseau => fiche utilisable, message effacé, rien de cassé", async () => {
  const { e, vals } = fillEnv({ token: TOKEN, net: () => { throw err(429) } }); e.ctx.fill(CAND()); await tick(); await tick(); await tick(); await tick(); assert.equal(vals.synS.textContent, ""); assert.equal(vals.fMc.value, "V2821");
});
test("choix d'un résultat MusicBrainz / film : aucun effet Discogs, champs pressage intacts", async () => {
  let { e, vals } = fillEnv({ token: TOKEN, net: () => assert.fail("Discogs appelé"), }); const c = CAND(); delete c._dg; delete c.cat; delete c.pays; vals.fMc = { value: "déjà là" }; e.ctx.fill(c); await tick(); assert.equal(vals.fMc.value, "déjà là");
  ({ e, vals } = fillEnv({ typ: "f", token: TOKEN, net: () => assert.fail("Discogs appelé pour un film") })); e.ctx.fill({ titre: "Film", realisateur: "R", _dg: 5 }); await tick();
});

const SHOWSRC = between(APP, "function show(a,src,hdr){", "/* ---------- réseau"), DEDUP = APP.split("\n").find(l => l.startsWith("const dedupC="));
function showEnv(o) {
  const e = env(o), log = { msgs: [], picked: [], kids: [] }, sc = { innerHTML: "", append: b => log.kids.push(b) };
  Object.assign(e.ctx, { typ: o.typ || "m", sqMode: "t", sk: s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), msg: t => log.msgs.push(t), pick: (c, n) => log.picked.push(c.titre), ownMark: () => "",
    $: id => id === "sc" ? sc : id === "sq" ? { value: o.q === undefined ? "daft punk" : o.q } : id === "manual" ? { hidden: true, open: false } : { value: "" },
    document: { createElement: () => ({ className: "", textContent: "", onclick: null }), getElementById: e.ctx.document.getElementById } });
  vm.runInContext(DEDUP + "\n" + SHOWSRC + "\nthis.show=show;this.dedupC=dedupC;", e.ctx); return { e, log } }
test("liste de résultats : deux pressages d'un même album restent distincts et affichent pays / catalogue", () => {
  const { e, log } = showEnv({ token: TOKEN, net: () => ({}) }), M = e.ctx.MTDiscogs;
  e.ctx.show([M._map(S1), M._map({ ...S1, id: 99, country: "UK", catno: "VST 1" }), M._map(S1)], "Discogs", "Choisis :");
  assert.equal(log.kids.filter(k => /Homework/.test(k.textContent)).length, 2); assert.match(log.kids[0].textContent, /Homework \(1997\) · Daft Punk · France · V2821/);
  assert.ok(!log.kids.some(k => /Chercher aussi sur Discogs/.test(k.textContent)), "pas de bouton quand la source est déjà Discogs");
});
test("liste de résultats MusicBrainz : bouton « Chercher aussi sur Discogs » seulement avec jeton, en musique", async () => {
  const mb = [{ titre: "A", annee: "1990", realisateur: "X" }, { titre: "B", annee: "1991", realisateur: "Y" }];
  let { e, log } = showEnv({ token: TOKEN, net: () => ({ results: [S1] }) }); e.ctx.show(mb, "MusicBrainz");
  const btn = log.kids.find(k => /Chercher aussi sur Discogs/.test(k.textContent)); assert.ok(btn); await btn.onclick(); assert.match(e.calls[0].u, /q=daft\+punk/);
  ({ e, log } = showEnv({ net: () => assert.fail("x") })); e.ctx.show(mb, "MusicBrainz"); assert.ok(!log.kids.some(k => /Discogs/.test(k.textContent)), "pas de jeton : pas de bouton");
  ({ e, log } = showEnv({ token: TOKEN, typ: "f", net: () => assert.fail("x") })); e.ctx.show(mb, "TMDB"); assert.ok(!log.kids.some(k => /Discogs/.test(k.textContent)), "films : jamais");
  ({ e, log } = showEnv({ token: TOKEN, q: "", net: () => assert.fail("x") })); e.ctx.show(mb, "MusicBrainz"); assert.ok(!log.kids.some(k => /Discogs/.test(k.textContent)), "recherche vide : pas de bouton");
});
test("bouton Discogs : erreur réseau => message, rien ne plante", async () => {
  const { e, log } = showEnv({ token: TOKEN, net: () => { throw err(429) } }); e.ctx.show([{ titre: "A" }, { titre: "B" }], "MusicBrainz");
  await log.kids.find(k => /Discogs/.test(k.textContent)).onclick(); assert.match(log.msgs.pop(), /Discogs : Discogs est saturé/);
});
test("dedupC : sans catalogue ni pays, même comportement qu'avant (films, livres, MusicBrainz)", () => {
  const { e } = showEnv({ net: () => ({}) }); const f = e.ctx.dedupC;
  assert.equal(f([{ titre: "A", annee: "1", realisateur: "x" }, { titre: "A", annee: "1", realisateur: "x" }, { titre: "A", annee: "2", realisateur: "x" }]).length, 2);
});

/* ---------- fichiers de l'appli ---------- */
test("CSP : Discogs autorisé en connexion, aucune autre ouverture", () => {
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(HTML)[1], cs = /connect-src ([^;]+)/.exec(csp)[1].split(" ");
  assert.ok(cs.includes("https://api.discogs.com")); assert.ok(!/api\.discogs\.com[^ ]/.test(cs.join(" ").replace("https://api.discogs.com", "")));
  assert.ok(!/script-src[^;]*discogs/.test(csp)); assert.ok(!/default-src[^;]*discogs/.test(csp));
});
test("index.html : réglages Discogs, fenêtre d'aide, script chargé, sans doublon d'identifiant", () => {
  for (const id of ["dgk", "dgs", "dgr", "dgst", "acD", "ip-discogs"]) assert.equal(HTML.split('id="' + id + '"').length - 1, 1, id);
  assert.match(HTML, /<script src="\.\/discogs\.js" defer><\/script>/); assert.match(HTML, /data-ip="ip-discogs"/);
  const ids = [...HTML.matchAll(/ id="([^"]+)"/g)].map(m => m[1]), dup = ids.filter((v, i) => ids.indexOf(v) !== i); assert.deepEqual(dup, []);
});
test("sw.js : discogs.js mis en cache, nouvelle version, tous les fichiers du cache existent", () => {
  assert.match(SW, /"\.\/discogs\.js"/); assert.match(SW, /my-mediatheque-v83/); assert.match(rd("app-suite.js"), /APP_VER="v83"/);
  const shell = [...SW.matchAll(/"\.\/([^"]+)"/g)].map(m => m[1]).filter(f => f && !f.endsWith("/")); for (const f of shell) assert.ok(fs.existsSync(path.join(ROOT, f)), f + " manquant");
  assert.ok(!/api\.discogs\.com/.test(SW.replace(/\/\/.*$/gm, "")), "le service worker ne met pas Discogs en cache");
});
test("discogs.js : ne touche ni aux fiches ni au stockage des données, aucune image Discogs enregistrée", () => {
  assert.ok(!/indexedDB|idb\(|put\(|snap\(|D\.push|D\[/.test(DG)); assert.ok(!/cover_image|thumb|(^|[^a-z])i\.discogs\.com/.test(DG.replace(/\/\*[\s\S]*?\*\//g, "")));
  assert.deepEqual([...new Set([...DG.matchAll(/localStorage\.(?:get|set|remove)Item\(([^,)]+)/g)].map(m => m[1]))].sort(), ["TKEY"]);
});
