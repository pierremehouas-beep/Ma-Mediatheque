// Tests du diagnostic de collection. Lancer : node --test diagnostic_test.js (racine du dépôt ou tests/).
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = fs.existsSync(path.join(__dirname, "sync.js")) ? __dirname : path.join(__dirname, "..");
const rd = f => fs.readFileSync(path.join(ROOT, f), "utf8"), APP = rd("app.js"), J = x => JSON.parse(JSON.stringify(x));
const line = s => { const l = APP.split("\n").find(x => x.startsWith(s)); assert.ok(l, s); return l };
const FNS = [line("const esc="), line("const isT=").replace(/const isT=x=>\(x.k\|\|"f"\)===typ,/, "const "), APP.slice(APP.indexOf("const epOpen"), APP.indexOf("const epHTML")), "const today=()=>'2026-12-09';"].join("\n");

function env(D, o = {}) {
  const log = { calls: [], clicks: [] }, els = {}, html = [], handlers = {};
  const mk = id => els[id] || (els[id] = { id, value: "", hidden: false, onclick: null, click() { log.clicks.push(id) } });
  const box = { id: "", hidden: true, _h: "", set innerHTML(v) { this._h = v; html.push(v) }, get innerHTML() { return this._h }, setAttribute() {}, addEventListener(t, f, c) { handlers[t] = f } };
  const body = { _h: "", set innerHTML(v) { this._h = v; html.push(v) }, get innerHTML() { return this._h }, onclick: null };
  const ctx = { console, Array, Object, Set, String, Number, JSON, Math, isFinite, Error, Date, D, MTDup: o.dup, window: {}, typ: "f", draw() { log.calls.push("draw") },
    setType: t => log.calls.push("setType:" + t), setView: v => log.calls.push("setView:" + v), editItem: f => { log.calls.push("edit:" + f.id); if (o.editFails) throw new Error("x") },
    document: { getElementById: id => id === "dnb" ? body : id === "dnx" || id === "sg" || id === "dupb" || id === "q" ? mk(id) : id === "dnb2" ? (o.noBtn ? null : mk(id)) : null, createElement: () => box, body: { appendChild() {} } } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(FNS, ctx); ctx.window.MTDup = o.dup; vm.runInContext(rd("diagnostic.js"), ctx);
  return { ctx, log, box, body, html, el: mk, handlers } }

const film = (id, o = {}) => ({ id, k: "f", t: "Film " + id, r: "Réal", y: 2000, g: "Drame", s: "DVD", pi: "/x.jpg", ov: "Résumé", n: 4, ...o });
test("fiche complète : aucun manque ; les souhaits ne sont jamais examinés", () => {
  const d = env([film("1"), film("2", { wl: 1, y: "", pi: "" })]).ctx.MTDiag.diagnose([film("1"), film("2", { wl: 1, y: "", pi: "" })]);
  assert.equal(d.total, 1); assert.equal(d.complete, 1); assert.equal(d.types[0].issues.length, 0);
});
test("films : chaque manque est repéré, la note est facultative et ne compte pas dans « complètes »", () => {
  const D = [film("1", { y: "" }), film("2", { r: "  " }), film("3", { g: "" }), film("4", { s: "" }), film("5", { pi: "" }), film("6", { ov: "" }), film("7", { n: undefined }), film("8", { v: 1 }), film("9"), film("10", { y: 0 })], d = env(D).ctx.MTDiag.diagnose(D), t = d.types[0], is = k => (t.issues.find(i => i.key === k) || { ids: [] }).ids;
  assert.deepEqual(J(is("annee")), ["1", "10"]); assert.deepEqual(J(is("real")), ["2"]); assert.deepEqual(J(is("genre")), ["3"]); assert.deepEqual(J(is("support")), ["4"]); assert.deepEqual(J(is("pochette")), ["5"]); assert.deepEqual(J(is("synopsis")), ["6"]); assert.deepEqual(J(is("note")), ["7"]); assert.deepEqual(J(is("verif")), ["8"]);
  assert.equal(t.issues.find(i => i.key === "note").soft, true); assert.equal(t.total, 10); assert.equal(t.complete, 2, "seules les fiches 7 (note manquante, facultative) et 9 sont complètes"); 
});
test("séries : suivi des épisodes indisponible repéré seulement si le détail des saisons manque", () => {
  const ok = { id: "a", k: "s", t: "A", r: "R", y: 2000, g: "g", s: "DVD", pi: "p", ov: "o", n: 3, ns: 2, ownedSeasons: 2, seasonEpisodes: [{ season: 1, episodes: 8 }, { season: 2, episodes: 8 }] };
  const bad = { ...ok, id: "b", seasonEpisodes: undefined }, none = { ...ok, id: "c", ns: 0, ownedSeasons: 0, seasonEpisodes: undefined }, D = [ok, bad, none], d = env(D).ctx.MTDiag.diagnose(D);
  assert.deepEqual(J(d.types[0].issues.find(i => i.key === "episodes").ids), ["b"]);
});
test("musique : n° de catalogue et valeur ne sont réclamés que pour les vinyles", () => {
  const m = (id, o) => ({ id, k: "m", t: "T" + id, r: "A", y: 1990, g: "Rock", s: "Vinyle", pi: "p", ov: "o", n: 3, cat: "C1", vl: 20, ...o }), D = [m("1"), m("2", { cat: "" }), m("3", { vl: 0 }), m("4", { s: "CD", cat: "", vl: undefined }), m("5", { ov: "" })], d = env(D).ctx.MTDiag.diagnose(D), is = k => (d.types[0].issues.find(i => i.key === k) || { ids: [] }).ids;
  assert.deepEqual(J(is("cat")), ["2"]); assert.deepEqual(J(is("valeur")), ["3"]); assert.deepEqual(J(is("titres")), ["5"]);
});
test("livres : ISBN, éditeur, pages", () => {
  const b = (id, o) => ({ id, k: "b", t: "L" + id, r: "Auteur", y: 2001, g: "Roman", pi: "p", isbn: "9782070360024", p: "Gallimard", d: 300, n: 5, ...o }), D = [b("1"), b("2", { isbn: "" }), b("3", { p: "" }), b("4", { d: "" })], d = env(D).ctx.MTDiag.diagnose(D), is = k => d.types[0].issues.find(i => i.key === k).ids;
  assert.deepEqual(J(is("isbn")), ["2"]); assert.deepEqual(J(is("editeur")), ["3"]); assert.deepEqual(J(is("pages")), ["4"]); assert.equal(d.types[0].complete, 1);
});
test("robuste : fiches bizarres, collection vide ou invalide, aucune modification des données", () => {
  const D = [null, undefined, {}, { id: "x" }, { id: "y", t: 5, y: "abc", r: null }, film("ok")], before = J(D), M = env(D).ctx.MTDiag;
  const d = M.diagnose(D); assert.ok(d.total >= 2); assert.deepEqual(J(D), before); for (const bad of [null, undefined, "x", 5, {}, []]) assert.deepEqual(J(M.diagnose(bad)), { total: 0, complete: 0, types: [] });
});

/* ---------- fenêtre ---------- */
test("fenêtre : résumé, pourcentage, lignes par type, liste remplie seulement à l'ouverture d'une ligne", () => {
  const D = [film("1"), film("2", { y: "" }), film("3", { y: "" }), film("4", { pi: "" })], e = env(D); e.el("dnb2").onclick();
  const h = e.html.join("\n"); assert.match(h, /<b>1 fiche complète sur 4<\/b> \(25 %\)/); assert.match(h, /Films · 4 fiches \(1 complète\)/); assert.match(h, /data-dk="f\|annee"><summary>Sans année · <b>2<\/b>/); assert.match(h, /Sans pochette · <b>1<\/b>/);
  assert.ok(!h.includes('class="dgo"'), "pas de liste avant ouverture");
  const ul = { innerHTML: "" }, d = { dataset: { dk: "f|annee" }, open: true, querySelector: () => ul }; e.handlers.toggle({ target: d });
  assert.equal((ul.innerHTML.match(/class="dgo"/g) || []).length, 2); assert.match(ul.innerHTML, /Film 2 — Réal/); assert.equal(d.dataset.done, "1");
  const ul2 = { innerHTML: "" }; e.handlers.toggle({ target: { dataset: { dk: "f|annee" }, open: false, querySelector: () => ul2 } }); assert.equal(ul2.innerHTML, "");
});
test("fenêtre : 100 % => message de félicitations ; collection vide => message ; titres HTML neutralisés", () => {
  let e = env([film("1")]); e.el("dnb2").onclick(); assert.match(e.html.join("\n"), /class="dpok"><b>1 fiche complète sur 1<\/b> \(100 %\)/); assert.match(e.html.join("\n"), /Rien à signaler/);
  e = env([]); e.el("dnb2").onclick(); assert.match(e.html.join("\n"), /Ta collection est vide/);
  e = env([film("1", { t: "<img src=x onerror=alert(1)>", y: "" })]); e.el("dnb2").onclick(); const ul = { innerHTML: "" }; e.handlers.toggle({ target: { dataset: { dk: "f|annee" }, open: true, querySelector: () => ul } }); assert.ok(!ul.innerHTML.includes("<img"), ul.innerHTML); assert.match(ul.innerHTML, /&lt;img/);
});
test("fenêtre : au plus 150 fiches listées par ligne, le reste annoncé", () => {
  const D = Array.from({ length: 400 }, (_, i) => film("f" + i, { y: "" })), e = env(D); e.el("dnb2").onclick(); const ul = { innerHTML: "" }; e.handlers.toggle({ target: { dataset: { dk: "f|annee" }, open: true, querySelector: () => ul } });
  assert.equal((ul.innerHTML.match(/class="dgo"/g) || []).length, 150); assert.match(ul.innerHTML, /… et 250 autres/);
});
test("fenêtre : toucher une fiche ferme tout et ouvre son édition dans le bon type et la bonne vue", () => {
  const D = [film("1", { y: "" }), { id: "m1", k: "m", t: "Disque", wl: 0, s: "" }, { id: "w1", k: "b", t: "Souhait", wl: 1 }], e = env(D); e.el("dnb2").onclick();
  const tap = id => { e.log.calls.length = 0; e.body.onclick({ target: { closest: s => s === ".dgo" ? { dataset: { id } } : null, id: "" } }) };
  tap("1"); assert.deepEqual(J(e.log.calls), ["setType:f", "setView:c", "edit:1"]); assert.equal(e.box.hidden, true); assert.equal(e.el("sg").hidden, true);
  tap("m1"); assert.deepEqual(J(e.log.calls), ["setType:m", "setView:c", "edit:m1"]); tap("w1"); assert.deepEqual(J(e.log.calls), ["setType:b", "setView:w", "edit:w1"]); tap("inexistante"); assert.deepEqual(J(e.log.calls), []);
});
test("fenêtre : si l'ouverture de la fiche échoue, repli sur la recherche du titre", () => {
  const e = env([film("1", { y: "" })], { editFails: true }); e.el("dnb2").onclick(); e.body.onclick({ target: { closest: s => s === ".dgo" ? { dataset: { id: "1" } } : null, id: "" } }); assert.equal(e.el("q").value, "Film 1"); assert.ok(e.log.calls.includes("draw"));
});
test("fenêtre : lien vers les doublons seulement s'il y en a, et il ouvre l'outil existant", () => {
  const dup = { find: () => ({ dups: [{}, {}], eds: [] }) }; let e = env([film("1")], { dup }); e.el("dnb2").onclick(); assert.match(e.html.join("\n"), /2 doublons probables/); e.body.onclick({ target: { closest: () => null, id: "dnd" } }); assert.deepEqual(J(e.log.clicks), ["dupb"]); assert.equal(e.box.hidden, true);
  e = env([film("1")], { dup: { find: () => ({ dups: [], eds: [] }) } }); e.el("dnb2").onclick(); assert.ok(!e.html.join("\n").includes("doublon")); e = env([film("1")], { dup: { find: () => { throw new Error("x") } } }); e.el("dnb2").onclick(); assert.ok(!e.html.join("\n").includes("doublons probables"));
});
test("fichiers : diagnostic chargé, en cache hors ligne, lecture seule (aucune écriture)", () => {
  const H = rd("index.html"), SW = rd("sw.js"), C = rd("diagnostic.js").replace(/\/\*[\s\S]*?\*\//g, ""); assert.match(H, /<script src="\.\/diagnostic\.js" defer><\/script>/); assert.match(SW, /"\.\/diagnostic\.js"/); assert.match(SW, /my-mediatheque-v83/);
  assert.ok(!/put\(|putMany|idb\(|indexedDB|localStorage|fetch\(|D\.push|D\.splice|D\s*=[^=]|delete /.test(C)); assert.match(rd("style.css"), /#dpv,#dgv,#dnv\{position:fixed/);
  const ids = [...H.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); assert.deepEqual(ids.filter((v, i) => ids.indexOf(v) !== i), []); for (const dyn of ["dnb", "dnx", "dnd", "dnv"]) assert.ok(!ids.includes(dyn), "identifiant déjà pris : " + dyn);
});
