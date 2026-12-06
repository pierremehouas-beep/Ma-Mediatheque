// Tests automatiques de Ma Médiathèque (étape 8). Lancer : node tests/etape8/run.js
// Ils lisent les vrais fichiers app.js et sync.js à la racine du dépôt. Aucun test de caméra ni de vrai Firestore.
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..", "..");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8"), sync = fs.readFileSync(path.join(root, "sync.js"), "utf8");
const appL = app.split("\n"), syncL = sync.split("\n");
let ok = 0, ko = 0;
const test = async (nom, fn) => { try { await fn(); ok++; console.log("  OK  " + nom) } catch (e) { ko++; console.log("  ECHEC  " + nom + "\n        " + e.message) } };

// ---------- 1. Pagination Firestore (vrai code de pull(), Firestore simulé) ----------
const a = syncL.findIndex(l => l.startsWith("async function pull("));
let b = a; while (b < syncL.length && !/^\s*cur = nx \} \}/.test(syncL[b])) b++;
if (a < 0 || b >= syncL.length) { console.log("ECHEC : la fonction pull() n'a pas la forme attendue (curseur stable absent)"); process.exit(1) }
const pullSrc = syncL.slice(a, b + 1).join("\n");
const NAME = i => "projects/p/databases/(default)/documents/users/u/items/" + i;
const fakeFs = docs => async (url, body) => {
  const q = body.structuredQuery; let r = docs.slice().sort((x, y) => x.u - y.u || (x.i < y.i ? -1 : 1));
  if (!(q.orderBy.length === 2 && q.orderBy[1].field.fieldPath === "__name__")) throw new Error("tri incomplet");
  if (q.where) r = r.filter(d => d.u > +q.where.fieldFilter.value.integerValue);
  if (q.startAt) { const [u, nm] = q.startAt.values; r = r.filter(d => d.u > +u.integerValue || (d.u === +u.integerValue && NAME(d.i) > nm.referenceValue)) }
  r = r.slice(0, q.limit);
  return r.length ? r.map(d => ({ document: { name: NAME(d.i), fields: { i: { stringValue: d.i }, u: { integerValue: String(d.u) }, j: { stringValue: "{}" } } }, readTime: new Date().toISOString() })) : [{ readTime: new Date().toISOString() }];
};
const pullOn = async (docs, last = 0) => { const fs = fakeFs(docs), FS = "x"; let skew = 0;   /* « fs » : le nom attendu par le vrai code de pull() */ const P = eval("(()=>{" + pullSrc.replace("async function pull", "const P=async function") + ";return P})()"); return P("u", last) };
const mk = (n, fn) => Array.from({ length: n }, (_, k) => ({ i: "d" + String(k).padStart(5, "0"), u: fn(k) }));
const toutRecu = async (docs, last = 0) => { const out = await pullOn(docs, last), att = docs.filter(d => d.u > last).length; assert.strictEqual(out.length, att, "reçu " + out.length + " au lieu de " + att); assert.strictEqual(new Set(out.map(o => o.i)).size, att, "doublons") };

(async () => {
  console.log("Pagination Firestore");
  await test("1000 fiches, horodatages différents", () => toutRecu(mk(1000, k => 1e12 + k * 1000)));
  await test("299 fiches, même horodatage", () => toutRecu(mk(299, () => 1e12)));
  await test("450 fiches, même horodatage", () => toutRecu(mk(450, () => 1e12)));
  await test("2000 fiches, même horodatage", () => toutRecu(mk(2000, () => 1e12)));
  await test("300 + 300 (2 horodatages)", () => toutRecu(mk(600, k => k < 300 ? 1e12 : 2e12)));
  await test("400 identiques + 250 autres", () => toutRecu(mk(650, k => k < 400 ? 1e12 : 1e12 + k * 1000)));
  await test("300 fiches pile", () => toutRecu(mk(300, k => 1e12 + k * 1000)));
  await test("aucune fiche", () => toutRecu([]));
  await test("reprise après un point connu (last)", () => toutRecu(mk(900, () => 1e12), 1e12 - 1));
  await test("tout déjà reçu (rien de nouveau)", () => toutRecu(mk(900, () => 1e12), 1e12));

  // ---------- 2. Taille UTF-8 ----------
  console.log("Taille des fiches (octets UTF-8)");
  const m = /ops\[i\]\.j\.length < (\d+) \?/.exec(sync); assert(m, "ligne de contrôle introuvable");
  const seuil = +m[1], mesure = j => j.length < seuil ? j.length : new TextEncoder().encode(j).length, reel = j => new TextEncoder().encode(j).length;
  await test("seuil <= 316666 (3 octets max par caractère)", () => assert(seuil <= 316666, "seuil actuel : " + seuil));
  for (const [nom, v] of Object.entries({ "ASCII": "a".repeat(399999), "accents": "é".repeat(399999), "chinois 399 999": "日".repeat(399999), "chinois 330 000": "日".repeat(330000), "emojis": "😀".repeat(199999) }))
    await test("mesure correcte : " + nom, () => assert(!(reel(v) > 950000 && mesure(v) <= 950000), "fiche trop lourde non détectée"));

  // ---------- 3. Sauvegarde : le CSV n'est pas une sauvegarde complète ----------
  console.log("Rappel de sauvegarde");
  const lcsv = appL.find(l => l.includes('"mediatheque.csv"')); assert(lcsv);
  await test("l'export CSV ne remet pas le rappel à zéro", () => assert(!/mt_chg|mt_bk/.test(lcsv)));
  await test("le bouton du rappel lance l'export JSON", () => assert(app.includes('$("bkg").onclick=()=>{openSettings();$("exj").click()}')));
  const ljson = appL.find(l => l.includes("mediatheque-") && l.includes('"json"')); 
  await test("l'export JSON remet bien le rappel à zéro", () => assert(ljson && /mt_chg/.test(ljson)));

  // ---------- 4. Restauration : fiches malformées ----------
  console.log("Restauration");
  const ligne = nom => { const l = appL.find(x => x.startsWith("const " + nom + "=")); assert(l, nom + " introuvable"); return l };
  const i1 = app.indexOf("const normRestore="), i2 = app.indexOf("const daysSince="); assert(i1 > 0 && i2 > i1, "normRestore introuvable");
  const R = eval("(()=>{" + ["validRestore", "restoreProblem", "clean", "normSeasons"].map(ligne).join("\n") + "\n" + app.slice(i1, i2) + "\nreturn {restoreProblem,clean,normSeasons,normRestore}})()");
  const passe = f => { const arr = [JSON.parse(JSON.stringify(f))]; const pb = R.restoreProblem(arr, { n: 1 }); if (!pb) { R.clean(arr); arr.forEach(R.normSeasons); arr.forEach(R.normRestore) } return { pb, f: arr[0] } };
  const textes = ["r", "a", "p", "s", "pi", "ov", "c", "vu", "isbn"];
  const sain = f => typeof f.g === "string" && textes.every(x => !(x in f) || typeof f[x] === "string") && (!("l" in f) || typeof f.l.n === "string") && (!("k" in f) || "fsmb".includes(f.k));
  const cas = { "fiche complète": { id: "1", t: "Alien", g: "SF", r: "R", pi: "/x.jpg", k: "f", l: { n: "Paul", d: "" } }, "ancienne fiche (id + titre)": { id: "2", t: "Vieux" }, "g nombre": { id: "3", t: "T", g: 5 }, "g objet": { id: "4", t: "T", g: { a: 1 } }, "pi nombre": { id: "5", t: "T", pi: 42 }, "r tableau": { id: "6", t: "T", r: ["a"] }, "k inconnu": { id: "7", t: "T", k: "zzz" }, "l texte": { id: "9", t: "T", l: "Paul" }, "ov objet": { id: "11", t: "T", ov: { x: 1 } }, "vu nombre": { id: "12", t: "T", vu: 20250101 } };
  for (const [nom, f] of Object.entries(cas)) await test("fiche acceptée et nettoyée : " + nom, () => { const r = passe(f); assert(!r.pb, "refusée : " + r.pb); assert(sain(r.f), "champ mal formé : " + JSON.stringify(r.f)) });
  await test("une fiche saine reste identique", () => { const f = cas["fiche complète"], r = passe(f); assert.deepStrictEqual(r.f, f) });
  await test("un champ inconnu est conservé", () => assert.deepStrictEqual(passe({ id: "1", t: "T", g: "", truc: { a: 1 } }).f.truc, { a: 1 }));
  await test("fiche sans titre refusée", () => assert(passe({ id: "1", t: "  " }).pb));
  await test("identifiants en double refusés", () => assert(R.restoreProblem([{ id: "1", t: "A" }, { id: "1", t: "B" }])));

  // ---------- 5. Messages avant restauration/import sans copie de secours ----------
  console.log("Avertissements");
  await test("3 avertissements « tu ne pourras PAS revenir en arrière »", () => assert.strictEqual((app.match(/tu ne pourras PAS revenir en arrière/g) || []).length, 3));

  console.log("\n" + ok + " tests réussis, " + ko + " en échec");
  console.log("Non couvert : vrai Firestore, caméra/scanner, affichage dans un navigateur.");
  process.exit(ko ? 1 : 0);
})();
