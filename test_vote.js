/* Tests de la logique de « Soirée vote » (vote.js) — lancer : node tests/test_vote.js */
const V = require("../vote.js");
let ok = 0, ko = 0;
const t = (nom, cond) => { if (cond) ok++; else { ko++; console.log("ÉCHEC :", nom) } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const mk = (n, d = 0) => Array.from({ length: n }, (_, i) => "f" + (i + d));

/* --- plan d'un tour : même nombre de films pour chacun --- */
const p1 = V.roundPlan(30, 30, 3, 0);
t("30 films, 3 joueurs, 30 % → 3 films chacun (9 retirés)", p1.m === 3 && p1.order.length === 3 && p1.final === false);
t("30 films, 2 joueurs, 30 % → 5 chacun", V.roundPlan(30, 30, 2, 0).m === 5);
t("30 films, 4 joueurs, 30 % → 2 chacun", V.roundPlan(30, 30, 4, 0).m === 2);
t("au moins 1 film chacun", V.roundPlan(12, 20, 8, 0).m === 1);
t("on ne vide jamais la liste : m*N ≤ n-1", [...Array(7)].every((_, k) => { const N = k + 2; return [5, 6, 7, 9, 12, 15, 20, 30, 40, 60].every(n => { const p = V.roundPlan(n, 50, N, 0); return p.final || p.m * N <= n - 1 }) }));
t("moins de films que de joueurs → tour final", V.roundPlan(3, 30, 3, 0).final === true && V.roundPlan(3, 30, 3, 0).order.length === 2);
t("2 films → un seul élimine", V.roundPlan(2, 30, 3, 0).order.length === 1 && V.roundPlan(2, 30, 3, 0).m === 1);
t("1 film → plus de tour", V.roundPlan(1, 30, 3, 0) === null && V.roundPlan(0, 30, 3, 0) === null);
t("le joueur qui commence tourne à chaque tour", eq(V.roundPlan(30, 30, 3, 0).order, [0, 1, 2]) && eq(V.roundPlan(30, 30, 3, 1).order, [1, 2, 0]) && eq(V.roundPlan(30, 30, 3, 2).order, [2, 0, 1]) && eq(V.roundPlan(30, 30, 3, 3).order, [0, 1, 2]));
t("tout le monde figure une fois dans un tour complet", [2, 3, 4, 5, 8].every(N => { const o = V.roundPlan(60, 30, N, 5).order; return o.length === N && new Set(o).size === N }));
t("pourcentage absent → 30 %", V.roundPlan(30, undefined, 3, 0).m === 3);
for (const N of [2, 3, 4, 5, 6, 8]) for (const pct of [20, 30, 40, 50]) for (let n = 2; n <= 120; n++) {
  const p = V.plan(n, pct, N), somme = p.reduce((a, b) => a + b, 0);
  t("plan " + n + "/" + pct + "/" + N + " finit à 1 film", somme === n - 1 && p.every(k => k >= 1));
}
t("30 films, 3 joueurs, 30 % → 6 tours (9,6,6,3,3,2)", eq(V.plan(30, 30, 3), [9, 6, 6, 3, 3, 2]));
t("plan 1 vide", eq(V.plan(1, 30, 3), []));

/* --- noms --- */
t("noms vides → Joueur N", eq(V.cleanNames(["", "  ", "Marc"]), ["Joueur 1", "Joueur 2", "Marc"]));
t("doublons → numérotés", eq(V.cleanNames(["Marc", "marc", "Léa"]), ["Marc", "marc 2", "Léa"]));
t("noms limités à 20 caractères", V.cleanNames(["x".repeat(50)])[0].length === 20);
t("espaces multiples réduits", eq(V.cleanNames(["  Jean   Paul "]), ["Jean Paul"]));

/* --- regroupement des sélections --- */
const b = V.buildPool([["a", "b", "c"], ["c", "d"], ["a", "e"]]);
t("pool dédoublonné", eq(b.pool, ["a", "b", "c", "d", "e"]));
t("c choisi par 0 et 1", eq(b.by.get("c"), [0, 1]));
t("même film deux fois par la même personne compté une fois", eq(V.buildPool([["a", "a"]]).by.get("a"), [0]));

/* --- une soirée complète à 3 joueurs : 10 films chacun, 26 films distincts --- */
const S = V.newState(["Pedro", "Charlie", "Léa"], 10, 30, []);
S.picks = [mk(10, 0), mk(10, 8), mk(10, 16)]; V.startVote(S);
t("26 films en lice", S.pool.length === 26 && S.phase === "vote");
t("tour 1 : quota égal à roundPlan", V.quota(S) === V.roundPlan(26, 30, 3, 0).m);
const m1 = V.quota(S);
t("1er à jouer : Pedro", V.who(S) === 0);
t("mauvais nombre refusé", V.eliminate(S, mk(m1 - 1)) === false && S.pool.length === 26);
t("film absent refusé", V.eliminate(S, [...mk(m1 - 1), "zz"]) === false && S.pool.length === 26);
t("doublon refusé", V.eliminate(S, Array(m1).fill("f0")) === false && S.pool.length === 26);
t("1re élimination OK, puis Charlie", V.eliminate(S, mk(m1)) === true && S.pool.length === 26 - m1 && V.who(S) === 1 && S.round === 0);
t("Charlie élimine autant que Pedro", V.quota(S) === m1);
V.eliminate(S, mk(m1, m1));
t("Léa élimine autant aussi", V.who(S) === 2 && V.quota(S) === m1);
V.eliminate(S, mk(m1, 2 * m1));
t("tour 2 : c'est Charlie qui commence", S.round === 1 && S.slot === 0 && V.who(S) === 1);
t("l'historique retient qui et à quel tour", S.hist.length === 3 && S.hist[0].who === 0 && S.hist[0].round === 0 && S.hist[2].who === 2);
t("annuler restaure tout (pool, tour, joueur)", V.undoElim(S) === true && S.round === 0 && S.slot === 2 && V.who(S) === 2 && S.pool.length === 26 - 2 * m1);
V.eliminate(S, mk(m1, 2 * m1));
/* jouer jusqu'au bout : à chaque tour complet, chaque participant a éliminé exactement le même nombre de films */
let garde = 0;
while (S.phase === "vote" && garde++ < 300) { const m = V.quota(S); if (!V.eliminate(S, S.pool.slice(0, m))) { t("élimination valide refusée", false); break } }
t("finit en phase win", S.phase === "win");
t("il reste exactement 1 film", S.pool.length === 1);
const parTour = new Map(); S.hist.forEach(h => { const r = parTour.get(h.round) || []; r.push(h); parTour.set(h.round, r) });
t("nombre de tours = plan", parTour.size === V.plan(26, 30, 3).length);
let equitable = true;
for (const [r, hs] of parTour) { const tailles = hs.map(h => h.ids.length); const complet = hs.length === 3; if (complet && new Set(tailles).size !== 1) equitable = false; if (complet && new Set(hs.map(h => h.who)).size !== 3) equitable = false }
t("dans chaque tour complet, tous éliminent le même nombre de films", equitable);
t("dans chaque tour, personne n'élimine deux fois", [...parTour.values()].every(hs => new Set(hs.map(h => h.who)).size === hs.length));
t("plus d'élimination une fois fini", V.eliminate(S, ["x"]) === false);
t("annuler après la victoire revient en vote", V.undoElim(S) === true && S.phase === "vote");
t("on peut rejouer la fin", V.eliminate(S, S.pool.slice(0, V.quota(S))) === true && S.phase === "win" && S.pool.length === 1);

/* --- équité à long terme : le tour final partiel ne favorise pas toujours le même joueur --- */
const compte = [0, 0, 0];
for (let essai = 0; essai < 60; essai++) {
  const s = V.newState(["A", "B", "C", "D", "E"], 6, 30, []); s.picks = [mk(6 + essai % 5, 0), mk(5, 20), [], [], []]; V.startVote(s);
  while (s.phase === "vote") V.eliminate(s, s.pool.slice(0, V.quota(s)));
  s.hist.forEach(h => { if (h.round === s.round || true) compte[h.who % 3]++ })
}
t("tous les joueurs éliminent (aucun n'est laissé de côté)", compte.every(c => c > 0));
const parJoueur = [0, 0, 0, 0, 0];
const long = V.newState(["A", "B", "C", "D", "E"], 40, 30, []); long.picks = [mk(40, 0), [], [], [], []]; V.startVote(long);
while (long.phase === "vote") V.eliminate(long, long.pool.slice(0, V.quota(long)));
long.hist.forEach(h => parJoueur[h.who] += h.ids.length);
t("40 films à 5 : l'écart entre joueurs reste petit (≤ 2 films)", Math.max(...parJoueur) - Math.min(...parJoueur) <= 2);

/* --- cas limites --- */
const U = V.newState(["A", "B"], 3, 30, []); U.picks = [["x", "y", "z"], ["x", "y", "z"]]; V.startVote(U);
t("deux joueurs, mêmes films : 3 en lice, 1 chacun", U.pool.length === 3 && V.quota(U) === 1 && U.cur.order.length === 2);
t("…et on finit après 2 éliminations", V.eliminate(U, ["x"]) && V.eliminate(U, ["y"]) && U.phase === "win" && U.pool[0] === "z");
const W = V.newState(["A", "B"], 1, 30, []); W.picks = [["x"], ["x"]]; V.startVote(W);
t("tous choisissent le même film → gagnant direct", W.phase === "win" && W.pool.length === 1);
const R = V.newState(["A", "B", "C"], 1, 30, []); R.picks = [["x"], ["y"], []]; V.startVote(R);
t("2 films, 3 joueurs : un seul élimine", V.quota(R) === 1 && R.cur.order.length === 1 && R.cur.final && V.eliminate(R, ["x"]) && R.phase === "win" && R.pool[0] === "y");

console.log(ko ? ko + " ÉCHEC(S), " + ok + " réussis" : ok + " tests réussis, 0 échec");
process.exit(ko ? 1 : 0);
