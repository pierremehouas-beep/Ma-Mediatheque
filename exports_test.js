// Tests des exports (PDF par média, liste de souhaits). Lancer : node --test exports_test.js (racine du dépôt ou tests/).
// Le vrai exports.js est exécuté ; le PDF produit est relu octet par octet (xref, longueurs, pages) et, si qpdf / pdftotext sont installés, par ces outils.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm"), path = require("path"), zlib = require("zlib"), cp = require("child_process"), os = require("os");
const ROOT = fs.existsSync(path.join(__dirname, "sync.js")) ? __dirname : path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "exports.js"), "utf8"), J = x => JSON.parse(JSON.stringify(x));
const has = c => { try { return cp.spawnSync(c, ["--version"]).status !== null && !cp.spawnSync(c, ["--version"]).error } catch (e) { return false } };

function env(o = {}) {
  const els = {}, log = { shared: [], clip: [], dl: [] };
  const mk = id => els[id] || (els[id] = { id, value: o.kind || "all", textContent: "", disabled: false, onclick: null });
  const ctx = { console, Date, Math, JSON, String, Array, Object, Set, Number, RegExp, Uint8Array, Promise, parseInt, isFinite, Error, setTimeout, D: o.D || [],
    Blob: class { constructor(p, op) { this.parts = p; this.type = op && op.type; this.size = p.reduce((a, b) => a + b.length, 0) } },
    File: class { constructor(p, n, op) { this.name = n; this.parts = p; this.type = op && op.type; this.size = p[0].size } },
    URL: { createObjectURL: () => "blob:x", revokeObjectURL() {} },
    navigator: { canShare: o.canShare === false ? undefined : () => true, share: o.share || (async a => { log.shared.push(a) }), clipboard: o.clip === false ? undefined : { writeText: async t => { log.clip.push(t) } } },
    document: { getElementById: id => ["xpt", "xpb", "xpw", "xps"].includes(id) ? mk(id) : null, createElement: () => ({ click() { log.dl.push(1) }, remove() {} }), body: { append() {} } } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(SRC, ctx); return { ctx, log, el: mk } }
const E0 = env().ctx.MTExport;
const zip = async u => new Uint8Array(zlib.deflateSync(u));

/* jeu de fiches réaliste */
const A = ["Amélie", "Œuvre noire (L’)", "Le Fabuleux Destin d’Amélie Poulain", "Léon : The Professional", "Ça", "Mad Max : Fury Road", "Autant en emporte le vent", "Les Évadés", "Été 85", "Intouchables"], R = ["Jean-Pierre Jeunet", "Luc Besson", "François Truffaut", "Éric Toledano & Olivier Nakache", "Hayao Miyazaki", "Björk", "Sigur Rós", "Mylène Farmer", "Jacques Brel", "東京事変"], S = ["DVD", "Blu-ray", "4K UHD", "Vinyle", "CD", "K7"];
function sample(per = 130) { const D = []; let i = 0; for (const k of ["f", "s", "m", "b"]) for (let n = 0; n < per; n++) { i++; const x = { id: "id" + i, k, t: A[n % 10] + (n > 9 ? " " + (n + 1) : ""), r: R[(n * 3) % 10], y: 1950 + (n * 7) % 75, s: S[n % 6] };
  if (n % 3 === 0) x.n = 1 + (n % 5); if (k === "s") { x.ns = 5; x.ownedSeasons = 3; x.sw = n % 4 } if (k === "m") { x.cat = "CAT-" + n; if (n % 2) x.vl = 10 + n } if (k === "b") { x.p = "Gallimard"; x.d = 200 + n } if (n % 11 === 0) x.wl = 1; D.push(x) } return D }

test("texte -> Windows-1252 : accents, typographie, lettres exotiques, idéogrammes, emoji", () => {
  const e = E0.enc;
  assert.deepEqual(J(e("Amélie")), [65, 109, 233, 108, 105, 101]); assert.deepEqual(J(e("Œuvre ’ – … €")), [0x8C, 117, 118, 114, 101, 32, 0x92, 32, 0x96, 32, 0x85, 32, 0x80]);
  assert.deepEqual(J(e("Ā")), [65]); assert.deepEqual(J(e("東京事変")), [63]); assert.deepEqual(J(e("a😀b")), [97, 63, 98]); assert.deepEqual(J(e("a\tb\u200Bc\n")), [97, 32, 98, 99, 32]); assert.deepEqual(J(e(null)), []); assert.deepEqual(J(e(42)), [52, 50]);
});
test("largeur et troncature : ne dépasse jamais la colonne, ajoute « … »", () => {
  const { fit, wid } = E0; for (const w of [10, 30, 80, 200]) for (const s of ["Le Fabuleux Destin d’Amélie Poulain", "WWWWWWWWWWWWWWWW", "    espaces   ", ""]) { const b = fit(s, w, 8.2, false); assert.ok(wid(b, 8.2, false) <= w + 0.001, s + " " + w) }
  assert.deepEqual(J(fit("Court", 200, 8, false)), J(E0.enc("Court"))); const t = fit("Le Fabuleux Destin d’Amélie Poulain", 60, 8.2, false); assert.equal(t[t.length - 1], 0x85);
  assert.ok(wid(E0.enc("Hello"), 10, true) > wid(E0.enc("Hello"), 10, false), "le gras est plus large"); assert.equal(Math.round(wid(E0.enc("A"), 1000, false)), 667);
});
test("contenu par type : colonnes, souhaits séparés, valeur seulement si renseignée", () => {
  const D = sample(), f = E0.spec("f", D, new Date("2026-12-09T10:00:00Z")), m = E0.spec("m", D), b = E0.spec("b", D), s = E0.spec("s", D), all = E0.spec("all", D), w = E0.spec("w", D);
  const own = k => D.filter(x => x.k === k && !x.wl).length; assert.equal(f.sections[0].rows.length, own("f")); assert.equal(all.sections.length, 4); assert.equal(w.sections[0].rows.length, D.filter(x => x.wl).length);
  assert.match(f.subtitle, /Films · \d+ fiches · 9 décembre 2026/); assert.equal(f.sections[0].heading, "Films (" + own("f") + ")");
  assert.deepEqual(J(f.sections[0].cols.map(c => c.label)), ["Titre", "Réalisateur", "Année", "Support", "Note"]); assert.deepEqual(J(s.sections[0].cols.map(c => c.label)), ["Titre", "Créateur", "Année", "Support", "Saisons", "Vues", "Note"]);
  assert.ok(m.sections[0].cols.some(c => c.label === "Valeur")); assert.match(m.sections[0].notes[0], /Valeur totale renseignée.*€/); assert.ok(!E0.spec("m", D.map(x => ({ ...x, vl: undefined }))).sections[0].cols.some(c => c.label === "Valeur"));
  for (const sp of [f, m, b, s, all, w]) for (const sec of sp.sections) { assert.equal(sec.cols.reduce((a, c) => a + c.w, 0), 523); sec.rows.forEach(r => assert.equal(r.length, sec.cols.length)) }
  assert.ok(!all.sections.some(sc => sc.rows.some(r => r === null))); assert.deepEqual(J(E0.spec("w", [{ id: "1", k: "f", t: "A" }]).sections), []);
});
test("séries : saisons possédées / total et saisons vues", () => {
  const sp = E0.spec("s", [{ id: "1", k: "s", t: "Dark", ns: 3, ownedSeasons: 3, sw: 2, y: 2017, n: 4.5 }, { id: "2", k: "s", t: "Seul", ns: 5, seasonsOwned: [1, 2] }, { id: "3", k: "s", t: "Rien" }]);
  assert.deepEqual(J(sp.sections[0].rows.map(r => r.slice(0, 1).concat(r.slice(4)))), [["Dark", "3/3", "2/3", "4,5/5"], ["Rien", "", "", ""], ["Seul", "2/5", "0/2", ""]]);
});
test("tri : sans accents, sans article, numérique (Rocky 2 avant Rocky 10), musique par artiste", () => {
  const f = E0.spec("f", [{ id: "1", t: "Rocky 10" }, { id: "2", t: "Les Évadés" }, { id: "3", t: "Rocky 2" }, { id: "4", t: "Amélie" }, { id: "5", t: "Zorro" }]).sections[0].rows.map(r => r[0]);
  assert.deepEqual(J(f), ["Amélie", "Les Évadés", "Rocky 2", "Rocky 10", "Zorro"]);
  const m = E0.spec("m", [{ id: "1", k: "m", t: "B", r: "Zaz", y: 2010 }, { id: "2", k: "m", t: "A", r: "Abba", y: 1980 }, { id: "3", k: "m", t: "C", r: "Abba", y: 1975 }]).sections[0].rows.map(r => r[0]); assert.deepEqual(J(m), ["C", "A", "B"]);
});

/* ---------- lecture octet par octet du fichier PDF ---------- */
function inspect(u8) {
  const s = Buffer.from(u8).toString("latin1"); assert.ok(s.startsWith("%PDF-1.4\n")); assert.ok(s.endsWith("%%EOF\n"));
  const sx = +/startxref\n(\d+)\n%%EOF\n$/.exec(s)[1]; assert.equal(s.slice(sx, sx + 5), "xref\n"); const size = +/trailer\n<< \/Size (\d+)/.exec(s)[1];
  const tab = s.slice(sx).split("\n").slice(3, 3 + size - 1).map(l => l.trim()); assert.equal(tab.length, size - 1);
  tab.forEach((l, i) => { assert.match(l, /^\d{10} 00000 n$/); const off = +l.slice(0, 10), n = i + 1; assert.equal(s.slice(off, off + (n + " 0 obj\n").length), n + " 0 obj\n", "objet " + n + " mal placé") });
  const streams = []; const re = /(\d+) 0 obj\n<< \/Length (\d+)( \/Filter \/FlateDecode)? >>\nstream\n/g; let m;
  while ((m = re.exec(s))) { const start = m.index + m[0].length, len = +m[2]; assert.equal(s.slice(start + len, start + len + 18), "\nendstream\nendobj\n", "longueur du flux " + m[1]); const raw = Buffer.from(s.slice(start, start + len), "latin1"); streams.push(m[3] ? zlib.inflateSync(raw).toString("latin1") : raw.toString("latin1")) }
  const count = +/\/Type \/Pages \/Count (\d+)/.exec(s)[1]; assert.equal(streams.length, count); assert.equal((s.match(/\/Type \/Page /g) || []).length, count); return { s, streams, count, compressed: s.includes("FlateDecode") } }
test("PDF compressé et PDF brut : structure valide, même contenu, le compressé est bien plus petit", async () => {
  const sp = E0.spec("all", sample(), new Date("2026-12-09T10:00:00Z")), raw = await E0.buildPdf(sp, { deflate: null, date: new Date("2026-12-09T10:00:00Z") }), z = await E0.buildPdf(sp, { deflate: zip, date: new Date("2026-12-09T10:00:00Z") });
  const a = inspect(raw), b = inspect(z); assert.equal(a.compressed, false); assert.equal(b.compressed, true); assert.deepEqual(J(a.streams), J(b.streams)); assert.ok(z.length < raw.length / 4, z.length + " vs " + raw.length);
  assert.match(a.s, /\/CreationDate \(D:20261209100000Z\)/); assert.match(a.s, /\/Title <FEFF004D00610020006D00E90064006900610074006800E8[0-9A-F]*>/);
  assert.ok(!/[\x80-\xff]/.test(a.streams.join("")), "contenu des pages en ASCII pur (caractères spéciaux échappés)");
});
test("poids : 500 fiches = quelques dizaines de ko compressé", async () => {
  const D = []; for (let i = 0; i < 520; i++) D.push({ id: "i" + i, k: "f", t: "Titre du film numéro " + i + " avec un titre assez long", r: "Réalisateur Numéro " + i, y: 1950 + i % 70, s: S[i % 6], n: 1 + i % 5 });
  const sp = E0.spec("f", D), z = await E0.buildPdf(sp, { deflate: zip }), raw = await E0.buildPdf(sp, { deflate: null }), i = inspect(z);
  assert.ok(z.length < 60 * 1024, "compressé " + z.length); assert.ok(raw.length < 400 * 1024, "brut " + raw.length); assert.ok(i.count >= 9 && i.count <= 14, "pages " + i.count);
});
test("mise en page : toutes les lignes présentes, rien hors marges, pied de page numéroté, titre de section jamais orphelin", async () => {
  const D = sample(60), sp = E0.spec("all", D), pages = E0.layout(sp), N = pages.length, rows = sp.sections.reduce((a, s) => a + s.rows.length, 0);
  let seen = 0; pages.forEach((p, i) => { assert.match(p, new RegExp("page " + (i + 1) + " / " + N + "\\)")); for (const m of p.matchAll(/ ([\d.]+) ([\d.]+) Td /g)) { const x = +m[1], y = +m[2]; assert.ok(x >= 30 && x <= 570, "x " + x); assert.ok(y >= 18 && y <= 830, "y " + y) } seen += (p.match(/0\.955 g/g) || []).length });
  assert.ok(seen >= Math.floor(rows / 2) - N && seen <= rows, "lignes grisées " + seen + " / " + rows);
  const pdf = await E0.buildPdf(sp, { deflate: null }), txt = inspect(pdf).streams;
  for (const h of ["Films (", "Séries (", "Musique (", "Livres ("]) { const hs = h.replace("é", "\\351").replace("(", "\\("), idx = txt.findIndex(t => t.includes(hs)); assert.ok(idx >= 0, h); const after = txt[idx].split(hs)[1].match(/ Td \(/g) || []; assert.ok(after.length >= 6, "titre " + h + " suivi de lignes") }
  assert.ok(E0.layout(E0.spec("f", [], new Date())).length === 1, "liste vide : une page sans plantage");
});
test("caractères dangereux dans les titres : le fichier reste valide", async () => {
  const bad = [{ id: "1", t: "((((", r: "))))" }, { id: "2", t: "\\\\ \\) \\(", r: "x" }, { id: "3", t: "a".repeat(5000), r: "é".repeat(500) }, { id: "4", t: "\u0000\u0001\u001f\u007f😀東京", r: "<< /Type /Page >> endstream endobj" }, { id: "5", t: "%PDF-1.4 stream\nendstream", r: "" }];
  const i = inspect(await E0.buildPdf(E0.spec("f", bad), { deflate: zip })); assert.equal(i.count, 1);
  /* chaque texte du PDF est une chaîne bien formée, et se relit à l'identique (parenthèses et antislash compris) */
  const all = i.streams.join("\n"), tj = (all.match(/ Tj ET/g) || []).length, good = [...all.matchAll(/\(((?:\\.|[^\\()])*)\) Tj ET/g)];
  assert.ok(tj > 10 && good.length === tj, "chaînes mal formées : " + good.length + " / " + tj);
  const dec = x => x.replace(/\\([0-7]{3}|.)/g, (m, g) => g.length === 3 ? String.fromCharCode(parseInt(g, 8)) : g), texts = good.map(m => dec(m[1]));
  assert.ok(texts.includes("(((("), "(((("); assert.ok(texts.includes("))))")); assert.ok(texts.includes("\\\\ \\) \\(")); assert.ok(texts.some(t => t.startsWith("%PDF-1.4 stream")));
});
test("PDF lu par des outils tiers (qpdf, pdftotext) quand ils sont présents : valide, accents corrects", { skip: !(has("qpdf") && has("pdftotext")) }, async () => {
  const f = path.join(os.tmpdir(), "mt_test_" + process.pid + ".pdf"), D = sample(40); fs.writeFileSync(f, await E0.buildPdf(E0.spec("all", D), { deflate: zip }));
  const q = cp.spawnSync("qpdf", ["--check", f], { encoding: "utf8" }); assert.equal(q.status, 0, q.stdout + q.stderr); assert.match(q.stdout, /No syntax or stream encoding errors/);
  const t = cp.spawnSync("pdftotext", [f, "-"], { encoding: "utf8" }).stdout; for (const w of ["Amélie", "Œuvre noire (L’)", "Les Évadés", "Éric Toledano", "Björk", "Ma médiathèque", "Valeur totale renseignée"]) assert.ok(t.includes(w), "absent du PDF : " + w); fs.unlinkSync(f);
});

test("liste de souhaits en texte : par média, formats lisibles, vide => rien", () => {
  const t = E0.wishText([{ id: "1", k: "f", t: "Heat", y: 1995, s: "Blu-ray", wl: 1 }, { id: "2", k: "m", t: "Homework", r: "Daft Punk", y: 1997, s: "Vinyle", wl: 1 }, { id: "3", k: "b", t: "Dune", r: "Frank Herbert", wl: 1 }, { id: "4", t: "Possédé" }, { id: "5", k: "s", t: "Dark", wl: 1 }], new Date("2026-12-09T10:00:00Z"));
  assert.equal(t, "Ma liste de souhaits (9 décembre 2026)\n\nFILMS\n• Heat (1995) · Blu-ray\n\nSÉRIES\n• Dark\n\nMUSIQUE\n• Daft Punk — Homework (1997) · Vinyle\n\nLIVRES\n• Dune — Frank Herbert"); assert.ok(!t.includes("Possédé")); assert.equal(E0.wishText([{ id: "4", t: "x" }]), ""); assert.equal(E0.wishText([]), "");
});

const tick = () => new Promise(r => setImmediate(r));
test("bouton PDF : crée, partage un vrai fichier .pdf, annonce la taille", async () => {
  const e = env({ D: sample(), kind: "f" }); await e.el("xpb").onclick(); const a = e.log.shared[0]; assert.ok(a && /^mediatheque-films-\d{4}-\d\d-\d\d\.pdf$/.test(a.files[0].name)); assert.equal(a.files[0].type, "application/pdf"); assert.match(e.el("xps").textContent, /^PDF prêt \(\d+ ko\) : mediatheque-films-/); assert.equal(e.el("xpb").disabled, false);
  const w = env({ D: sample(), kind: "all" }); await w.el("xpb").onclick(); assert.match(w.log.shared[0].files[0].name, /^mediatheque-collection-/);
  const s = env({ D: sample(), kind: "w" }); await s.el("xpb").onclick(); assert.match(s.log.shared[0].files[0].name, /^mediatheque-souhaits-/);
});
test("bouton PDF : catégorie vide, partage annulé, téléchargement de secours, erreur", async () => {
  let e = env({ D: [{ id: "1", k: "f", t: "A" }], kind: "m" }); await e.el("xpb").onclick(); assert.equal(e.el("xps").textContent, "Rien à exporter dans cette catégorie."); assert.equal(e.log.shared.length, 0);
  e = env({ D: [{ id: "1", k: "f", t: "A" }], kind: "w" }); await e.el("xpb").onclick(); assert.equal(e.el("xps").textContent, "Ta liste de souhaits est vide.");
  e = env({ D: sample(), kind: "f", share: async () => { throw Object.assign(new Error("x"), { name: "AbortError" }) } }); await e.el("xpb").onclick(); assert.equal(e.el("xps").textContent, "Partage annulé."); assert.equal(e.log.dl.length, 0);
  e = env({ D: sample(), kind: "f", canShare: false }); await e.el("xpb").onclick(); assert.equal(e.log.dl.length, 1); assert.match(e.el("xps").textContent, /^PDF prêt/);
  e = env({ D: sample(), kind: "f" }); e.ctx.Blob = class { constructor() { throw new Error("mémoire") } }; await e.el("xpb").onclick(); assert.match(e.el("xps").textContent, /Impossible de créer le PDF sur cet appareil : mémoire/); assert.equal(e.el("xpb").disabled, false);
});
test("bouton souhaits : partage, sinon copie, sinon message ; liste vide", async () => {
  const D = [{ id: "1", k: "f", t: "Heat", wl: 1 }];
  let e = env({ D }); await e.el("xpw").onclick(); assert.match(e.log.shared[0].text, /FILMS\n• Heat/); assert.equal(e.el("xps").textContent, "Liste partagée.");
  e = env({ D, share: async () => { throw new Error("pas de partage") } }); await e.el("xpw").onclick(); assert.equal(e.log.clip.length, 1); assert.match(e.el("xps").textContent, /Liste copiée/);
  e = env({ D, share: async () => { throw new Error("x") }, clip: false }); await e.el("xpw").onclick(); assert.match(e.el("xps").textContent, /Impossible de partager ou copier/);
  e = env({ D, share: async () => { throw Object.assign(new Error("x"), { name: "AbortError" }) } }); await e.el("xpw").onclick(); assert.equal(e.el("xps").textContent, "Partage annulé."); assert.equal(e.log.clip.length, 0);
  e = env({ D: [] }); await e.el("xpw").onclick(); assert.equal(e.el("xps").textContent, "Ta liste de souhaits est vide.");
});
test("fichiers : scripts, cache hors ligne, réglages, aucun accès réseau ni stockage dans exports.js", () => {
  const H = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), SW = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  for (const id of ["xpt", "xpb", "xpw", "xps", "dnb2", "acX"]) assert.equal(H.split('id="' + id + '"').length - 1, 1, id); assert.match(H, /<script src="\.\/exports\.js" defer><\/script>/); assert.match(SW, /"\.\/exports\.js"/);
  const code = SRC.replace(/\/\*[\s\S]*?\*\//g, ""); assert.ok(!/fetch\(|XMLHttpRequest|localStorage|indexedDB|idb\(|put\(|\bD\s*=[^=]|D\.push|D\.splice/.test(code), "exports.js lit D, n'écrit rien et n'appelle aucun serveur");
  for (const o of ["all", "f", "s", "m", "b", "w"]) assert.ok(H.includes('<option value="' + o + '"'), o);
});
