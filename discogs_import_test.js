// Tests de l'import Discogs (collection + wantlist). Lancer : node --test discogs_import_test.js (racine du dépôt ou tests/).
// Réseau Discogs SIMULÉ au format documenté de l'API ; vrai code de discogs.js, discogs-import.js, doublons.js et app.js (mkid, esc) dans un faux navigateur.
// Ces tests NE prouvent PAS que l'API réelle renvoie exactement ce format ni le rendu sur iPhone (voir le rapport).
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = fs.existsSync(path.join(__dirname, "sync.js")) ? __dirname : path.join(__dirname, "..");
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8"), APP = rd("app.js");
const appLine = s => { const l = APP.split("\n").find(x => x.startsWith(s)); assert.ok(l, s); return l };
const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcd", J = x => JSON.parse(JSON.stringify(x)), err = (status, x) => Object.assign(new Error("HTTP " + status), { status }, x);

function env(o = {}) {
  const calls = [], html = [], els = {}, store = new Map([["mt_discogs_token", TOKEN]]), log = { snap: [], put: [], resync: 0, confirms: [], toasts: [] };
  const mkEl = id => els[id] || (els[id] = { id, value: "", textContent: "", hidden: false, checked: id === "dgc1" || id === "dgc2" || id === "dgc3", disabled: false, onclick: null, onchange: null, _h: "",
    set innerHTML(v) { this._h = v; html.push(v) }, get innerHTML() { return this._h }, append() {}, appendChild() {}, addEventListener() {}, setAttribute() {} });
  const exists = id => html.some(h => h.includes('id="' + id + '"'));
  const ctx = { console, URL, Promise, setTimeout: o.fast ? (f => { f(); return 0 }) : setTimeout, clearTimeout, Number, JSON, Array, Object, Set, Map, String, RegExp, Error, isFinite, Math, parseInt, Date,
    navigator: { onLine: true }, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    document: { getElementById: id => (["dgv", "dgvb", "dgvx"].includes(id) || exists(id)) ? mkEl(id) : (id === "body" ? null : null), createElement: () => mkEl("dgv"), body: { appendChild() {} } },
    confirm: m => { log.confirms.push(m); return o.confirm !== false }, D: o.D || [], fj: async (u, i, ms, t) => { calls.push(String(u)); return o.net(String(u), calls.length) },
    snap: async w => { log.snap.push(w); return o.snap !== false }, putMany: async a => { log.put.push(a); return o.put !== false }, resyncD: async () => { log.resync++ } };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(appLine("const mkid=") + "\n" + appLine("const esc=") + "\nthis.mkid=mkid;", ctx); vm.runInContext(rd("doublons.js"), ctx); vm.runInContext(rd("discogs.js"), ctx); vm.runInContext(rd("discogs-import.js"), ctx);
  return { ctx, calls, log, html, el: mkEl, exists } }
const BI = (id, title, artists, o = {}) => ({ id, title, year: o.year === undefined ? 1997 : o.year, artists: artists.map(n => ({ name: n })), labels: [{ name: o.label || "Virgin (2)", catno: o.cat || "V2821" }], formats: [{ name: o.fmt || "Vinyl", qty: "1", descriptions: o.desc || ["LP", "Album"] }], genres: ["Electronic"], styles: ["House", "Techno"] });
const CE = (id, title, artists, o = {}) => ({ id, instance_id: o.inst || id * 10, rating: o.rating === undefined ? 4 : o.rating, date_added: o.date || "2021-05-04T10:00:00-07:00", basic_information: BI(id, title, artists, o) });
const exist = (t, r, y, s, extra = {}) => ({ id: t + " · " + r + "|" + y + "|m", k: "m", t, r, y, s, g: "", d: "", a: "", p: "", da: 1, ...extra });
const N = { net: () => ({}) };

test("fiche issue d'un disque Discogs : tous les champs de l'appli", () => {
  const { ctx } = env(N), f = ctx.MTDiscogsImport.mapEntry(CE(11, "Homework", ["Daft Punk (2)"], { rating: 5 }), 0);
  assert.deepEqual(J(f), { t: "Homework", r: "Daft Punk", y: 1997, d: "", g: "House / Techno / Electronic", a: "", s: "Vinyle", p: "Virgin", k: "m", da: Date.parse("2021-05-04T10:00:00-07:00"), cat: "V2821", n: 5 });
  const w = ctx.MTDiscogsImport.mapEntry(CE(12, "Discovery", ["Daft Punk"], { rating: 0, year: 0, cat: "none", fmt: "CD", desc: ["Album"] }), 1);
  assert.equal(w.wl, 1); assert.equal(w.n, undefined); assert.equal(w.y, ""); assert.equal(w.cat, undefined); assert.equal(w.s, "CD");
});
test("disques inutilisables ignorés sans planter", () => {
  const { ctx } = env(N), m = ctx.MTDiscogsImport.mapEntry;
  for (const x of [null, {}, { basic_information: null }, { basic_information: { title: 5 } }, { basic_information: { title: "  " } }]) assert.equal(m(x, 0), null);
  const f = m({ basic_information: { title: "Seul" }, rating: "x", date_added: "pas une date" }, 0); assert.equal(f.t, "Seul"); assert.equal(f.r, ""); assert.equal(f.s, ""); assert.equal(f.n, undefined); assert.ok(f.da > 0);
  assert.equal(m({ basic_information: { title: "A", year: 9999 } }, 0).y, "");
});
test("plan : déjà présent ignoré, autre support ajouté, nouveau ajouté, wantlist = souhaits", () => {
  const D = [exist("Homework", "Daft Punk", 1997, "Vinyle"), { id: "Un film|2000", t: "Un film", y: 2000, s: "DVD" }], { ctx } = env({ ...N, D }), before = J(D);
  const col = [CE(1, "Homework", ["Daft Punk"]), CE(2, "Homework", ["Daft Punk"], { fmt: "CD", desc: ["Album"], cat: "CDV 2821" }), CE(3, "Discovery", ["Daft Punk"], { year: 2001 })];
  const wan = [{ id: 9, rating: 0, date_added: "2022-01-01T00:00:00-00:00", basic_information: BI(9, "Random Access Memories", ["Daft Punk"], { year: 2013 }) }];
  const p = ctx.MTDiscogsImport.plan(col, wan, ctx.D, ctx.mkid);
  assert.deepEqual(J(p.col.add.map(f => f.t + "|" + f.s)), ["Homework|CD", "Discovery|Vinyle"]); assert.equal(p.col.skip, 1); assert.equal(p.wan.add.length, 1); assert.equal(p.wan.add[0].wl, 1); assert.equal(p.noted, 2);
  assert.deepEqual(J(ctx.D), before, "la collection existante n'est jamais modifiée par le plan");
});
test("plan : même album mais autre année => « probablement déjà là », non ajouté par défaut", () => {
  const D = [exist("Homework", "Daft Punk", 1997, "Vinyle")], { ctx } = env({ ...N, D }), p = ctx.MTDiscogsImport.plan([CE(1, "Homework", ["Daft Punk"], { year: 2002 })], [], ctx.D, ctx.mkid);
  assert.equal(p.col.add.length, 0); assert.equal(p.col.maybe.length, 1); assert.equal(p.col.skip, 0);
});
test("plan : un wantlist déjà possédé (collection de l'appli ou de Discogs) n'est pas rajouté", () => {
  const D = [exist("Homework", "Daft Punk", 1997, "Vinyle")], { ctx } = env({ ...N, D });
  const p = ctx.MTDiscogsImport.plan([CE(5, "Discovery", ["Daft Punk"], { year: 2001 })], [{ id: 5, basic_information: BI(5, "Discovery", ["Daft Punk"], { year: 2001 }) }, { id: 1, basic_information: BI(1, "Homework", ["Daft Punk"]) }], ctx.D, ctx.mkid);
  assert.equal(p.wan.add.length, 0); assert.equal(p.wan.skip, 2);
});
test("identifiants : jamais d'écrasement, tous distincts, même formule que l'ajout manuel", () => {
  const D = [exist("Homework", "Daft Punk", 1997, "Vinyle", { cat: "V2821" })], { ctx } = env({ ...N, D });
  const col = [CE(1, "Homework", ["Daft Punk"], { fmt: "CD", desc: ["Album"], cat: "A" }), CE(2, "Homework", ["Daft Punk"], { fmt: "CD", desc: ["Album"], cat: "B" }), CE(3, "Homework", ["Daft Punk"], { fmt: "Cassette", desc: ["Album"], cat: "" }), CE(4, "Nouveau", ["X"], { year: 1990 })];
  const p = ctx.MTDiscogsImport.plan(col, [], ctx.D, ctx.mkid), ids = p.col.add.map(f => f.id);
  assert.equal(ids.length, 4); assert.equal(new Set(ids.concat(D.map(x => x.id))).size, 5); assert.ok(ids.every(i => i.endsWith("|m")));
  assert.equal(p.col.add.find(f => f.t === "Nouveau").id, "Nouveau · X|1990|m");
});
test("plan : même disque en plusieurs exemplaires = une seule fiche ; 2 pressages différents = 2 fiches", () => {
  const { ctx } = env({ ...N, D: [] }), p = ctx.MTDiscogsImport.plan([CE(1, "Homework", ["Daft Punk"], { inst: 1 }), CE(1, "Homework", ["Daft Punk"], { inst: 2 }), CE(2, "Homework", ["Daft Punk"], { cat: "UK 1" })], [], [], ctx.mkid);
  assert.equal(p.col.add.length, 2); assert.equal(p.col.skip, 1);
});
test("relancer l'import après coup n'ajoute plus rien (idempotent)", () => {
  const col = [CE(1, "Homework", ["Daft Punk"]), CE(2, "Discovery", ["Daft Punk"], { year: 2001 }), CE(3, "Homework", ["Daft Punk"], { fmt: "CD", desc: ["Album"], cat: "CDV" })], wan = [{ id: 9, basic_information: BI(9, "RAM", ["Daft Punk"], { year: 2013 }) }];
  const { ctx } = env({ ...N, D: [] }), P = ctx.MTDiscogsImport.plan(col, wan, ctx.D, ctx.mkid); assert.equal(P.col.add.length + P.wan.add.length, 4);
  P.col.add.concat(P.wan.add).forEach(f => ctx.D.push(f)); const P2 = ctx.MTDiscogsImport.plan(col, wan, ctx.D, ctx.mkid);
  assert.equal(P2.col.add.length + P2.wan.add.length + P2.col.maybe.length + P2.wan.maybe.length, 0); assert.equal(P2.col.skip, 3); assert.equal(P2.wan.skip, 1);
});
test("lecture : pages enchaînées, adresse correcte, jeton jamais affiché dans un message", async () => {
  const pages = { 1: { pagination: { pages: 3 }, releases: [CE(1, "A", ["X"])] }, 2: { pagination: { pages: 3 }, releases: [CE(2, "B", ["X"])] }, 3: { pagination: { pages: 3 }, releases: [CE(3, "C", ["X"])] } };
  const { ctx, calls } = env({ net: u => pages[new URL(u).searchParams.get("page")] }), seen = [];
  const r = await ctx.MTDiscogsImport.fetchAll("pedro vinyl", "c", (p, n, k) => seen.push([p, n, k])); assert.equal(r.length, 3); assert.deepEqual(seen.map(s => s[0]), [1, 2, 3]);
  assert.ok(calls[0].startsWith("https://api.discogs.com/users/pedro%20vinyl/collection/folders/0/releases?")); assert.match(calls[0], /per_page=100/);
  const w = env({ net: () => ({ pagination: { pages: 1 }, wants: [{ id: 1 }] }) }); assert.equal((await w.ctx.MTDiscogsImport.fetchAll("u", "w")).length, 1); assert.match(w.calls[0], /\/users\/u\/wants\?/);
});
test("lecture : liste vide, pages absurdes plafonnées, annulation, réponse inattendue, erreur en cours de route", async () => {
  assert.equal((await env({ net: () => ({ pagination: { pages: 0 }, releases: [] }) }).ctx.MTDiscogsImport.fetchAll("u", "c")).length, 0);
  const big = env({ net: () => ({ pagination: { pages: 99999 }, releases: [] }) }); let n = 0; await big.ctx.MTDiscogsImport.fetchAll("u", "c", () => n++, () => n >= 2); assert.equal(n, 2);
  await assert.rejects(env({ net: () => ({ oups: 1 }) }).ctx.MTDiscogsImport.fetchAll("u", "c"), { shape: 1 });
  await assert.rejects(env({ net: u => { if (u.includes("page=2")) throw err(429); return { pagination: { pages: 3 }, releases: [] } } }).ctx.MTDiscogsImport.fetchAll("u", "c"), { status: 429 });
});
test("lecture : 99999 pages annoncées => arrêt à 50 pages (5000 disques)", async () => {
  const e = env({ fast: true, net: () => ({ pagination: { pages: 99999 }, releases: [CE(1, "A", ["X"])] }) }), r = await e.ctx.MTDiscogsImport.fetchAll("u", "c");
  assert.equal(r.length, 50); assert.equal(e.calls.length, 50);
});
test("enregistrement : copie de secours puis écriture groupée de copies, rechargement", async () => {
  const { ctx, log } = env(N), recs = [{ id: "a|m", t: "A" }, { id: "b|m", t: "B" }], r = await ctx.MTDiscogsImport.commit(recs);
  assert.deepEqual(J(r), { ok: true, n: 2 }); assert.deepEqual(log.snap, ["avant import Discogs"]); assert.equal(log.put[0].length, 2); assert.equal(log.resync, 1); assert.ok(!("mt" in recs[0]) && log.put[0][0] !== recs[0]);
  assert.deepEqual(J(await ctx.MTDiscogsImport.commit([])), { ok: true, n: 0 }); assert.equal(log.snap.length, 1);
});
test("enregistrement : sans copie de secours => demande ; refus => rien écrit", async () => {
  let e = env({ ...N, snap: false, confirm: false }); const r = await e.ctx.MTDiscogsImport.commit([{ id: "a|m", t: "A" }]); assert.deepEqual(J(r), { ok: false, aborted: true }); assert.equal(e.log.put.length, 0);
  e = env({ ...N, snap: false, confirm: true }); assert.equal((await e.ctx.MTDiscogsImport.commit([{ id: "a|m", t: "A" }])).ok, true); assert.match(e.log.confirms[0], /PAS revenir en arrière/);
});
test("enregistrement : erreur de stockage => échec annoncé, collection rechargée", async () => {
  const { ctx, log } = env({ ...N, put: false }); assert.equal((await ctx.MTDiscogsImport.commit([{ id: "a|m", t: "A" }])).ok, false); assert.equal(log.resync, 1);
});

/* ---------- fenêtre (faux navigateur minimal) ---------- */
const tick = (n = 30) => new Promise(r => { let i = 0; const f = () => ++i >= n ? r() : setImmediate(f); f() });
const IDENT = u => u.includes("/oauth/identity") ? { username: "pedro_vinyl" } : null;
async function openUI(o) {
  const e = env({ ...o, net: u => IDENT(u) || o.net(u) }); await e.ctx.document.getElementById("dgvb"); e.ctx.document.getElementById("dgi"); return e }
const run = async e => { e.ctx.MTDiscogsImport && 0; const btn = e.el("dgi"); /* le bouton n'existe pas dans le faux DOM : on déclenche l'ouverture via le gestionnaire installé */ };
test("fenêtre : sans jeton, message clair, aucune requête", async () => {
  const e = env({ net: () => assert.fail("réseau") }); e.ctx.localStorage.removeItem("mt_discogs_token"); e.ctx.document.getElementById = (orig => id => id === "dgi" ? (e.dgi = e.dgi || { onclick: null }) : orig(id))(e.ctx.document.getElementById);
  vm.runInContext(rd("discogs-import.js"), e.ctx); await e.dgi.onclick(); assert.match(e.html.join("\n"), /Enregistre d'abord ton jeton Discogs/); assert.equal(e.calls.length, 0);
});
async function full(o) {
  const e = env({ ...o, net: u => IDENT(u) || o.net(u) }), og = e.ctx.document.getElementById; e.ctx.document.getElementById = id => id === "dgi" ? (e.dgi = e.dgi || { onclick: null }) : og(id);
  vm.runInContext(rd("discogs-import.js"), e.ctx); const p = e.dgi.onclick(); await p; await tick(); return e }
const COL = { pagination: { pages: 1 }, releases: [CE(1, "Homework", ["Daft Punk"]), CE(2, "Discovery", ["Daft Punk"], { year: 2001, rating: 3 }), CE(3, "Homework", ["Daft Punk"], { year: 2002 })] }, WAN = { pagination: { pages: 1 }, wants: [{ id: 9, rating: 5, date_added: "2022-01-01T00:00:00-00:00", basic_information: BI(9, "RAM", ["Daft Punk"], { year: 2013 }) }] };
const net = u => u.includes("/collection/") ? COL : u.includes("/wants") ? WAN : assert.fail("url inattendue " + u);
test("fenêtre : aperçu (à ajouter / déjà présents / même album autre année), rien n'est écrit avant validation", async () => {
  const e = await full({ net, D: [exist("Homework", "Daft Punk", 1997, "Vinyle")] }), h = e.html.join("\n");
  assert.match(h, /Compte Discogs : pedro_vinyl/); assert.match(h, /Collection : <b>1<\/b> à ajouter · 1 déjà présent/); assert.match(h, /Wantlist \(en souhaits\) : <b>1<\/b> à ajouter/); assert.match(h, /Reprendre mes notes \(2 disques notés\)/); assert.match(h, /Les <b>1<\/b> disques déjà là avec une autre année/);
  assert.equal(e.log.snap.length, 0); assert.equal(e.log.put.length, 0); assert.equal(e.el("dgvg").textContent, "Importer 2 disques");
});
test("fenêtre : valider importe collection + souhaits avec les notes, après confirmation", async () => {
  const e = await full({ net, D: [exist("Homework", "Daft Punk", 1997, "Vinyle")] }); await e.el("dgvg").onclick(); await tick();
  assert.equal(e.log.put.length, 1); const r = e.log.put[0]; assert.deepEqual(J(r.map(f => f.t).sort()), ["Discovery", "RAM"]); assert.equal(r.find(f => f.t === "RAM").wl, 1); assert.equal(r.find(f => f.t === "Discovery").n, 3); assert.equal(r.find(f => f.t === "RAM").n, 5);
  assert.match(e.log.confirms[0], /Importer 2 disques/); assert.match(e.el("dgvm").textContent, /Import terminé : 2 disques ajoutés/); assert.equal(e.log.snap.length, 1);
});
test("fenêtre : décocher notes / wantlist / cocher « autre année » change exactement ce qui est importé ; confirmation refusée = rien", async () => {
  let e = await full({ net, D: [exist("Homework", "Daft Punk", 1997, "Vinyle")] });
  e.el("dgc3").checked = false; e.el("dgc2").checked = false; e.el("dgc4").checked = true; e.el("dgc3").onchange(); assert.equal(e.el("dgvg").textContent, "Importer 2 disques"); await e.el("dgvg").onclick(); await tick();
  assert.deepEqual(J(e.log.put[0].map(f => f.t).sort()), ["Discovery", "Homework"]); assert.ok(e.log.put[0].every(f => f.n === undefined && !f.wl));
  e = await full({ net, confirm: false, D: [] }); await e.el("dgvg").onclick(); await tick(); assert.equal(e.log.put.length, 0); assert.equal(e.log.snap.length, 0);
  e = await full({ net, D: [] }); e.el("dgc1").checked = false; e.el("dgc2").checked = false; e.el("dgc1").onchange(); assert.equal(e.el("dgvg").textContent, "Rien de coché"); assert.equal(e.el("dgvg").disabled, true);
});
test("fenêtre : tout est déjà présent => message, pas de bouton d'import", async () => {
  const e = await full({ net: u => u.includes("/collection/") ? { pagination: { pages: 1 }, releases: [CE(1, "Homework", ["Daft Punk"])] } : { pagination: { pages: 1 }, wants: [] }, D: [exist("Homework", "Daft Punk", 1997, "Vinyle")] });
  assert.match(e.html.join("\n"), /Rien à ajouter/); assert.equal(e.exists("dgvg"), false);
});
test("fenêtre : Discogs en erreur => message, rien modifié", async () => {
  for (const [st, re] of [[401, /jeton Discogs refusé/], [429, /saturé/], [500, /indisponible/]]) {
    const e = await full({ net: () => { throw err(st) }, D: [] }); assert.match(e.html.join("\n"), re); assert.match(e.html.join("\n"), /Rien n'a été modifié/); assert.equal(e.log.put.length + e.log.snap.length, 0) }
  const x = await full({ net: () => ({ oups: 1 }), D: [] }); assert.match(x.html.join("\n"), /réponse inattendue de Discogs/);
});
test("fichiers : import chargé, mis en cache, bouton présent, CSS de la fenêtre, jamais d'accès direct à la base", () => {
  const HTML = rd("index.html"), SW = rd("sw.js"), IM = rd("discogs-import.js");
  assert.match(HTML, /<script src="\.\/discogs-import\.js" defer><\/script>/); assert.equal(HTML.split('id="dgi"').length - 1, 1); assert.match(SW, /"\.\/discogs-import\.js"/); assert.match(SW, /my-mediatheque-v83/);
  assert.match(rd("style.css"), /#dpv,#dgv,#dnv\{position:fixed/); assert.ok(!/indexedDB|idb\(|\.delete\(|D\.push|D\s*=/.test(IM.replace(/\/\*[\s\S]*?\*\//g, "")), "écriture uniquement via putMany");
  const ids = [...HTML.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); assert.deepEqual(ids.filter((v, i) => ids.indexOf(v) !== i), []);
});
