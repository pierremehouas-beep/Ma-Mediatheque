/* Tests de discogs-fill.js (récupération musique via Discogs) — lancer : node tests/test_discogs_fill.js */
globalThis.window = globalThis; globalThis.document = { getElementById: () => null };
let ok = 0, ko = 0; const t = (n, c) => { if (c) ok++; else { ko++; console.log("ÉCHEC :", n) } };
globalThis.fj = async () => { throw new Error("pas de réseau en test") };
require("../discogs.js"); require("../discogs-import.js"); const F = require("../discogs-fill.js");

/* ressemblance et choix du disque */
t("accents et casse ignorés", F._sim("Révolution", "revolution") === 100);
t("« The » en tête ignoré", F._sim("The Wall", "Wall") === 100);
t("titre contenu dans l'autre", F._sim("Thriller", "Thriller (Special Edition)") >= 80);
t("titres différents", F._sim("Thriller", "Bad") < 50);
const L = [
  { id: 1, t: "Discovery", r: "Daft Punk", y: 2001, cat: "V2940", s: "Vinyle" },
  { id: 2, t: "Discovery", r: "Daft Punk", y: 2001, cat: "7243 8 10278 2", s: "CD" },
  { id: 3, t: "Homework", r: "Daft Punk", y: 1997, cat: "", s: "Vinyle" },
  { id: 4, t: "Discovery", r: "Autre Groupe", y: 2001, cat: "", s: "CD" }];
t("bon artiste exigé", F._pick({ t: "Discovery", r: "Daft Punk" }, L).r === "Daft Punk");
t("le support départage", F._pick({ t: "Discovery", r: "Daft Punk", y: 2001, s: "CD" }, L).id === 2);
t("le n° de catalogue départage", F._pick({ t: "Discovery", r: "Daft Punk", y: 2001, s: "Vinyle", cat: "v2940" }, L).id === 1);
t("l'année départage", F._pick({ t: "Homework", r: "Daft Punk", y: 1997 }, L).id === 3);
t("rien de proche → null (pas de mauvais disque)", F._pick({ t: "Random Access Memories", r: "Daft Punk" }, L) === null);
t("mauvais artiste → null", F._pick({ t: "Discovery", r: "Justice" }, L) === null);
t("sans artiste : on accepte le titre", !!F._pick({ t: "Homework" }, L));
t("liste vide / invalide → null", F._pick({ t: "x", r: "y" }, []) === null && F._pick({ t: "x" }, null) === null);

/* index construit à partir de la collection Discogs (mêmes règles que l'import) */
const entry = { id: 11, instance_id: 5, basic_information: { id: 777, title: "Discovery", year: 2001, artists: [{ name: "Daft Punk" }], labels: [{ name: "Virgin", catno: "V2940" }], formats: [{ name: "Vinyl", descriptions: ["LP"] }], styles: ["House"], genres: ["Electronic"] } };
const ix = F._indexOf([entry, { id: 1 }, null, { basic_information: { id: 3 } }]);
t("index : une entrée valide, les autres ignorées", ix.length === 1);
t("index : id du disque Discogs, artiste, année, support, catno", ix[0].id === 777 && ix[0].r === "Daft Punk" && ix[0].y === 2001 && ix[0].s === "Vinyle" && ix[0].cat === "V2940");
t("la fiche retrouve son disque dans l'index", F._pick({ t: "Discovery", r: "Daft Punk", y: 2001 }, ix).id === 777);

/* lecture d'une fiche Discogs */
const rel = { year: 2001, styles: ["House", "Disco"], genres: ["Electronic", "House"],
  identifiers: [{ type: "Barcode", value: "7 24384 96612 3" }, { type: "Matrix / Runout", value: "ABC123" }, { type: "Barcode", value: "12" }],
  tracklist: [{ position: "A1", title: "One More Time", type_: "track" }, { position: "A2", title: "Aerodynamic", type_: "track" }, { position: "B1", title: "Digital Love", type_: "track" }] };
const p = F._parse(rel);
t("année lue", p.y === 2001);
t("styles et genres sans doublon, 3 au plus", p.g === "House / Disco / Electronic");
t("code-barres : chiffres seulement, trop courts ignorés, autres identifiants ignorés", JSON.stringify(p.bc) === JSON.stringify(["724384966123"]));
t("liste des titres par face", p.ov === "## Face A\nOne More Time\nAerodynamic\n## Face B\nDigital Love");
const cd = F._parse({ year: 0, tracklist: [{ position: "1-1", title: "A" }, { position: "1-2", title: "B" }, { position: "2-1", title: "C" }] });
t("2 CD : « Disque 1 / Disque 2 », année 0 ignorée", cd.ov === "## Disque 1\nA\nB\n## Disque 2\nC" && cd.y === "");
t("fiche vide : rien d'inventé", JSON.stringify(F._parse({})) === JSON.stringify({ ov: "", y: "", g: "", bc: [] }));
t("sans jeton : Discogs inactif", F.ready() === false);

console.log(ko ? ko + " ÉCHEC(S), " + ok + " réussis" : ok + " tests réussis, 0 échec");
process.exit(ko ? 1 : 0);
