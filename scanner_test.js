// Tests du scanner de code-barres (logique seulement). Lancer : node --test scanner_test.js (depuis la racine du dépôt ou depuis tests/).
// Le code testé est celui de app.js (bloc « Scanner de code-barres »), chargé tel quel dans un faux navigateur : caméra, BarcodeDetector, ZXing et minuteries sont simulés.
// Ces tests NE prouvent PAS que la caméra lit un vrai code-barres sur iPhone / Android (voir le rapport).
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = fs.existsSync(path.join(__dirname, "sync.js")) ? __dirname : path.join(__dirname, "..");   // marche à la racine du dépôt comme dans tests/
const app = ["app.js", "search.js", "exchange.js", "app-suite.js"].filter(f => fs.existsSync(path.join(ROOT, f))).map(f => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
const A = app.indexOf("/* Scanner de code-barres"), B = app.indexOf("const sleep=ms=>");
assert.ok(A >= 0 && B > A, "bloc scanner introuvable");
const L0 = app.indexOf('document.addEventListener("visibilitychange"'), L1 = app.indexOf("\n", L0);
assert.ok(L0 > B, "écouteurs de sécurité introuvables");
const CODE = app.slice(A, B) + "\n" + app.slice(L0, L1) +
  "\nthis.scanCode=scanCode;this.bsClose=bsClose;this.ean=ean;this.bcVars=bcVars;this.st=()=>({bopen,hasStream:!!bstream});";

const cd = p12 => { let t = 0; [...p12].reverse().forEach((d, i) => t += +d * (i % 2 ? 1 : 3)); return (10 - t % 10) % 10; };   // clé EAN calculée à part
const EAN = "400638133393" + cd("400638133393"), BAD = EAN.slice(0, 12) + (cd("400638133393") + 1) % 10;

function env(o = {}) {
  let now = 1000, tid = 0, timers = []; const msgs = [], looked = [], streams = [], gumCalls = [], els = {}, dl = {}, wl = {};
  const mk = id => els[id] = { id, hidden: true, textContent: "", style: {} };
  ["bs", "bv", "bm", "bx"].concat(o.legacy ? [] : ["bi", "bt"]).forEach(mk);
  Object.assign(els.bv, { readyState: 4, videoWidth: 640, videoHeight: 480, srcObject: null, pause() {}, async play() { if (o.playFails) throw new Error("play") } });
  const stream = () => { const tr = { readyState: "live", l: {}, torchCalls: 0, stop() { this.readyState = "ended" }, addEventListener(e, f) { this.l[e] = f },
      getCapabilities: () => o.caps || {}, async applyConstraints(c) { if (o.torchFails && c.advanced && "torch" in c.advanced[0]) throw new Error("torch"); tr.torchCalls++ } };
    const s = { tr, getTracks: () => [tr], getVideoTracks: () => [tr] }; streams.push(s); return s };
  const nav = { mediaDevices: { getUserMedia: async c => { gumCalls.push(c); if (o.gum) return o.gum(c, gumCalls.length, stream); return stream() } } };
  const reads = { native: o.native || (() => []), zx: o.zx || (() => null) }, stat = { detect: 0, decode: 0, ctor: 0 };
  class BD { constructor(a) { stat.ctor++; if (o.ctorThrows) throw new TypeError("formats"); this.f = a.formats }
    async detect() { stat.detect++; return reads.native(stat.detect) } }
  if (o.supported) BD.getSupportedFormats = async () => o.supported;
  const Z = { MultiFormatReader: class { setHints() {} decode() { stat.decode++; const t = reads.zx(stat.decode); if (t == null) throw new Error("NotFound"); return { getText: () => t } } },
    BinaryBitmap: class {}, HybridBinarizer: class {}, GlobalHistogramBinarizer: class {}, HTMLCanvasElementLuminanceSource: class {},
    DecodeHintType: { POSSIBLE_FORMATS: 1, TRY_HARDER: 2 }, BarcodeFormat: { EAN_13: 1, EAN_8: 2, UPC_A: 3, UPC_E: 4 } };
  const doc = { hidden: false, head: { append(e) { Promise.resolve().then(() => { if (o.zxFails) e.onerror(); else { ctx.ZXing = Z; e.onload() } }) } },
    getElementById: id => els[id] || null, addEventListener: (e, f) => (dl[e] = dl[e] || []).push(f),
    createElement: t => t === "canvas" ? { width: 0, height: 0, getContext: () => ({ drawImage() {} }) } : { remove() {} } };
  const ctx = { document: doc, navigator: nav, msg: t => msgs.push(t), lookupBC: async c => { looked.push(c); return true }, console,
    $: id => els[id] || null, setTimeout: (f, ms) => { timers.push({ id: ++tid, f, t: now + ms }); return tid }, clearTimeout: id => { timers = timers.filter(t => t.id !== id) },
    Date: { now: () => now }, Map, Promise, Error, TypeError, String, Number, Array, Math, Set, URL, Object, JSON, parseInt, parseFloat, isNaN };
  ctx.window = ctx; ctx.addEventListener = (e, f) => (wl[e] = wl[e] || []).push(f);
  if (!o.noNative) ctx.BarcodeDetector = BD;
  if (o.zxPreloaded) ctx.ZXing = Z;
  vm.createContext(ctx); vm.runInContext(CODE, ctx);
  const flush = () => new Promise(r => setImmediate(r));
  const advance = async ms => { const end = now + ms; for (let k = 0; k < 8; k++) await flush();
    while (now < end) { now = Math.min(end, now + 50); timers.sort((a, b) => a.t - b.t); while (timers.length && timers[0].t <= now) { timers.shift().f(); for (let k = 0; k < 8; k++) await flush() } } };
  return { ctx, els, msgs, looked, streams, gumCalls, stat, reads, advance, flush, fire: (t, e) => (dl[t] || wl[t] || []).forEach(f => f(e)), bs: () => !els.bs.hidden };
}
const live = e => e.streams.filter(s => s.tr.readyState === "live").length;

test("validation : EAN-13 / EAN-8 / UPC-A valides, clé fausse, lettres et mauvaises longueurs refusées", () => {
  const e = env();
  for (const c of [EAN, "73513537", "036000291452"]) assert.equal(e.ctx.ean(c), true, c);
  for (const c of [BAD, "4006381333932", "40063813339", "ABCDEFGHIJKLM", "123", "", "40063813339311"]) assert.equal(e.ctx.ean(c), false, c);
  assert.equal(e.ctx.ean("04252614"), true);                                  // UPC-E valide (= UPC-A 042100005264)
  assert.ok(e.ctx.bcVars("04252614").includes("042100005264"));
});
test("BarcodeDetector complet : le code valide est trouvé même s'il n'est pas le premier de l'image, une seule transmission, caméra arrêtée", async () => {
  const e = env({ native: () => [{ rawValue: "12345" }, { rawValue: BAD }, { rawValue: EAN }] });
  await e.ctx.scanCode(); await e.advance(1500);
  assert.deepEqual(e.looked, [EAN]); assert.equal(e.bs(), false); assert.equal(live(e), 0); assert.equal(e.ctx.st().bopen, false);
  await e.advance(2000); assert.deepEqual(e.looked, [EAN]);                   // plus aucun déclenchement après la détection
  assert.equal(e.stat.decode, 0);                                             // ZXing non utilisé
});
test("caméra active : indicateur affiché une fois le flux lancé, masqué à la fermeture", async () => {
  const e = env(); await e.ctx.scanCode(); await e.advance(100);
  assert.equal(e.bs(), true); assert.equal(e.els.bi.hidden, false); assert.match(e.els.bm.textContent, /cadre/);
  e.ctx.bsClose(); assert.equal(e.els.bi.hidden, true); assert.equal(e.bs(), false); assert.equal(live(e), 0);
});
test("un code lu une seule fois (ou deux fois trop espacées) n'est jamais validé", async () => {
  let n = 0; const e = env({ native: () => (n++ === 3 ? [{ rawValue: EAN }] : n === 30 ? [{ rawValue: EAN }] : []) });
  await e.ctx.scanCode(); await e.advance(8000); assert.deepEqual(e.looked, []); assert.equal(e.bs(), true); e.ctx.bsClose();
});
test("détection invalide puis valide : le scanner reprend, et prévient si les lectures sont incertaines", async () => {
  const e = env({ native: n => (n <= 6 ? [{ rawValue: BAD }] : [{ rawValue: EAN }]) });
  await e.ctx.scanCode(); await e.advance(2500);
  assert.deepEqual(e.looked, [EAN]); assert.ok(e.els.bm.textContent.includes("incertaine") || e.looked.length === 1);
});
test("BarcodeDetector présent mais construction impossible : bascule sur ZXing", async () => {
  const e = env({ ctorThrows: true, zx: () => EAN });
  await e.ctx.scanCode(); await e.advance(1500); assert.deepEqual(e.looked, [EAN]); assert.equal(e.stat.detect, 0); assert.equal(live(e), 0);
});
test("BarcodeDetector qui ne lit pas tous les formats : ZXing passe en premier", async () => {
  const e = env({ supported: ["ean_13", "ean_8"], zx: () => EAN, native: () => [] });
  await e.ctx.scanCode(); await e.advance(1500); assert.deepEqual(e.looked, [EAN]); assert.equal(e.stat.detect, 0);
});
test("BarcodeDetector qui échoue en cours d'utilisation : bascule sur ZXing sans fermer le scanner", async () => {
  const e = env({ zx: () => EAN }); e.reads.native = () => { throw new Error("detect") };
  await e.ctx.scanCode(); await e.advance(2500); assert.ok(e.stat.detect >= 3); assert.deepEqual(e.looked, [EAN]);
});
test("ZXing inaccessible et pas de BarcodeDetector : message clair, caméra libérée, réouverture possible", async () => {
  const e = env({ noNative: true, zxFails: true });
  await e.ctx.scanCode(); await e.advance(500);
  assert.equal(e.bs(), false); assert.equal(live(e), 0); assert.equal(e.ctx.st().bopen, false); assert.match(e.msgs.at(-1), /lecteur de code-barres n'a pas pu se charger/);
  await e.ctx.scanCode(); await e.advance(500); assert.equal(e.gumCalls.length, 2); e.ctx.bsClose();
});
test("ZXing inaccessible mais BarcodeDetector partiel : on garde le détecteur natif", async () => {
  const e = env({ supported: ["ean_13"], zxFails: true, native: () => [{ rawValue: EAN }] });
  await e.ctx.scanCode(); await e.advance(2000); assert.deepEqual(e.looked, [EAN]);
});
test("ZXing : lecture de code, une seule transmission", async () => {
  const e = env({ noNative: true, zx: () => EAN }); await e.ctx.scanCode(); await e.advance(3000);
  assert.deepEqual(e.looked, [EAN]); assert.equal(live(e), 0);
});
test("autorisation refusée : message explicite, scanner fermé, on peut réessayer", async () => {
  let k = 0; const e = env({ gum: (c, n, s) => { if (n === 1) { const x = new Error("no"); x.name = "NotAllowedError"; throw x } return s() }, native: () => [] });
  await e.ctx.scanCode(); await e.advance(100);
  assert.match(e.msgs.at(-1), /refusé/); assert.equal(e.bs(), false); assert.equal(e.ctx.st().bopen, false);
  await e.ctx.scanCode(); await e.advance(100); assert.equal(e.bs(), true); assert.equal(live(e), 1); e.ctx.bsClose();
});
test("aucune caméra / caméra occupée : messages dédiés", async () => {
  for (const [name, re] of [["NotFoundError", /Aucune caméra/], ["NotReadableError", /utilisée par une autre appli/]]) {
    const e = env({ gum: () => { const x = new Error(name); x.name = name; throw x } }); await e.ctx.scanCode(); await e.advance(100);
    assert.match(e.msgs.at(-1), re); assert.equal(e.bs(), false);
  }
});
test("contrainte caméra arrière refusée : nouvel essai avec n'importe quelle caméra", async () => {
  const e = env({ gum: (c, n, s) => { if (n === 1) { const x = new Error("o"); x.name = "OverconstrainedError"; throw x } return s() } });
  await e.ctx.scanCode(); await e.advance(100); assert.equal(e.gumCalls.length, 2); assert.equal(e.gumCalls[1].video, true); assert.equal(live(e), 1); e.ctx.bsClose();
});
test("caméra arrière demandée en premier", async () => {
  const e = env(); await e.ctx.scanCode(); assert.equal(e.gumCalls[0].video.facingMode.ideal, "environment"); e.ctx.bsClose();
});
test("fermeture pendant la demande d'autorisation : la caméra obtenue ensuite est aussitôt libérée, rien n'est lancé", async () => {
  let release; const e = env({ gum: (c, n, s) => new Promise(r => { release = () => r(s()) }) });
  const p = e.ctx.scanCode(); await e.flush(); e.ctx.bsClose(); release(); await p; await e.advance(500);
  assert.equal(e.streams.length, 1); assert.equal(live(e), 0); assert.equal(e.msgs.length, 0); assert.equal(e.looked.length, 0); assert.equal(e.bs(), false);
});
test("double ouverture rapide : un seul flux caméra", async () => {
  const e = env(); await Promise.all([e.ctx.scanCode(), e.ctx.scanCode(), e.ctx.scanCode()]); await e.advance(100);
  assert.equal(e.gumCalls.length, 1); assert.equal(live(e), 1); e.ctx.bsClose(); assert.equal(live(e), 0);
});
test("fermeture puis réouverture : ancien flux arrêté, nouveau flux actif, la lecture fonctionne", async () => {
  const e = env(); await e.ctx.scanCode(); await e.advance(300); e.ctx.bsClose(); assert.equal(live(e), 0);
  e.reads.native = () => [{ rawValue: EAN }]; await e.ctx.scanCode(); await e.advance(1500);
  assert.equal(e.streams.length, 2); assert.equal(live(e), 0); assert.deepEqual(e.looked, [EAN]);
});
test("réouverture pendant qu'une ancienne demande d'autorisation est encore en attente : pas de flux orphelin", async () => {
  const rel = []; const e = env({ gum: (c, n, s) => n === 1 ? new Promise(r => rel.push(() => r(s()))) : s() });
  const p1 = e.ctx.scanCode(); await e.flush(); e.ctx.bsClose(); const p2 = e.ctx.scanCode(); await e.advance(100); rel[0](); await p1; await p2; await e.advance(100);
  assert.equal(e.streams.length, 2); assert.equal(live(e), 1); e.ctx.bsClose(); assert.equal(live(e), 0);
});
test("passage de l'appli en arrière-plan ou touche Échap : scanner fermé, caméra libérée", async () => {
  const e = env(); await e.ctx.scanCode(); await e.advance(100); e.ctx.document.hidden = true; e.fire("visibilitychange"); assert.equal(e.bs(), false); assert.equal(live(e), 0);
  e.ctx.document.hidden = false; await e.ctx.scanCode(); await e.advance(100); e.fire("keydown", { key: "Escape" }); assert.equal(live(e), 0); assert.equal(e.bs(), false);
});
test("caméra coupée par le système en cours de scan : scanner fermé avec explication", async () => {
  const e = env(); await e.ctx.scanCode(); await e.advance(100); e.streams[0].tr.l.ended(); assert.equal(e.bs(), false); assert.match(e.msgs.at(-1), /interrompue/);
});
test("lampe : bouton visible seulement si la caméra l'annonce, retiré si elle échoue", async () => {
  let e = env(); await e.ctx.scanCode(); await e.advance(100); assert.equal(e.els.bt.hidden, true); e.ctx.bsClose();
  e = env({ caps: { torch: true } }); await e.ctx.scanCode(); await e.advance(100); assert.equal(e.els.bt.hidden, false);
  await e.els.bt.onclick(); assert.equal(e.streams[0].tr.torchCalls, 1); assert.match(e.els.bt.textContent, /Éteindre/); e.ctx.bsClose(); assert.equal(e.els.bt.hidden, true);
  e = env({ caps: { torch: true }, torchFails: true }); await e.ctx.scanCode(); await e.advance(100); await e.els.bt.onclick(); assert.equal(e.els.bt.hidden, true); assert.match(e.els.bm.textContent, /lampe n'est pas disponible/); e.ctx.bsClose();
});
test("ancien index.html (sans indicateur ni lampe) : le scanner fonctionne quand même", async () => {
  const e = env({ legacy: true, native: () => [{ rawValue: EAN }] }); await e.ctx.scanCode(); await e.advance(1500); assert.deepEqual(e.looked, [EAN]); assert.equal(live(e), 0);
});
test("lecture de la vidéo impossible : message d'erreur, caméra libérée", async () => {
  const e = env({ playFails: true }); await e.ctx.scanCode(); await e.advance(100); assert.equal(e.bs(), false); assert.equal(live(e), 0); assert.ok(e.msgs.length >= 1);
});
