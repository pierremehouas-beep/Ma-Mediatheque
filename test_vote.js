/* Tests de la logique de « Soirée vote » (vote.js) — lancer : node tests/test_vote.js */
const V = require("../vote.js");
let ok = 0, ko = 0;
const t = (nom, cond) => { if (cond) ok++; else { ko++; console.log("ÉCHEC :", nom) } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* nombre d'éliminations par tour : au moins 2 (rythme), tour final direct à 3 films ou moins, jamais le dernier film */
t("30 films à 20 % → 6", V.elimCount(30, 20) === 6);
t("30 films à 30 % → 9", V.elimCount(30, 30) === 9);
t("20 films à 30 % → 6", V.elimCount(20, 30) === 6);
t("10 films à 20 % → 2 (minimum 2)", V.elimCount(10, 20) === 2);
t("6 films à 20 % → 2 (minimum 2)", V.elimCount(6, 20) === 2);
t("4 films → 2", V.elimCount(4, 20) === 2 && V.elimCount(4, 50) === 2);
t("3 films → 2 (tour final : on désigne le gagnant)", V.elimCount(3, 10) === 2);
t("2 films → 1", V.elimCount(2, 40) === 1);
t("1 film → 0", V.elimCount(1, 20) === 0);
t("0 film → 0", V.elimCount(0, 20) === 0);
t("pourcentage absent → 30 %", V.elimCount(20, undefined) === 6);
t("pourcentage 50 % sur 40 films → 20", V.elimCount(40, 50) === 20);
for (const pct of [20, 30, 40, 50]) for (let n = 2; n <= 200; n++) {
  const p = V.plan(n, pct), somme = p.reduce((a, b) => a + b, 0);
  t("plan " + n + "/" + pct + " finit à 1 film", somme === n - 1 && p.every(k => k >= 1));
  t("plan " + n + "/" + pct + " : jamais d'élimination d'un seul film avant l'avant-dernier tour", p.slice(0, -1).every(k => k >= 2) || n <= 3);
}
/* rythme : jamais plus de 8 tours pour 30 films à 30 %, 6 à 40 % */
t("30 films à 30 % → 7 tours", V.plan(30, 30).length === 7);
t("30 films à 40 % → 6 tours", V.plan(30, 40).length === 6);
t("26 films à 30 % = 8,5,4,3,2,2,1", eq(V.plan(26, 30), [8, 5, 4, 3, 2, 2, 1]));
t("plan 1 vide", eq(V.plan(1, 20), []));

/* noms */
t("noms vides → Joueur N", eq(V.cleanNames(["", "  ", "Marc"]), ["Joueur 1", "Joueur 2", "Marc"]));
t("doublons → numérotés", eq(V.cleanNames(["Marc", "marc", "Léa"]), ["Marc", "marc 2", "Léa"]));
t("noms limités à 20 caractères", V.cleanNames(["x".repeat(50)])[0].length === 20);
t("espaces multiples réduits", eq(V.cleanNames(["  Jean   Paul "]), ["Jean Paul"]));

/* regroupement des sélections */
const b = V.buildPool([["a", "b", "c"], ["c", "d"], ["a", "e"]]);
t("pool dédoublonné", eq(b.pool, ["a", "b", "c", "d", "e"]));
t("c choisi par 0 et 1", eq(b.by.get("c"), [0, 1]));
t("a choisi par 0 et 2", eq(b.by.get("a"), [0, 2]));
t("e choisi par 2 seul", eq(b.by.get("e"), [2]));
t("même film deux fois par la même personne compté une fois", eq(V.buildPool([["a", "a"]]).by.get("a"), [0]));

/* soirée complète : 3 joueurs, 10 films chacun, quelques doublons */
const mk = (n, d) => Array.from({ length: n }, (_, i) => "f" + (i + d));
const S = V.newState(["Pedro", "Charlie", "Léa"], 10, 20, []);
S.picks = [mk(10, 0), mk(10, 8), mk(10, 16)];     /* 26 films distincts (f0..f25) */
V.startVote(S);
t("26 films en lice", S.pool.length === 26 && S.phase === "vote");
t("pas d'élimination avec le mauvais nombre", V.eliminate(S, ["f0"]) === false && S.pool.length === 26);
t("pas d'élimination d'un film absent", V.eliminate(S, ["f0", "f1", "f2", "f3", "zz"]) === false && S.pool.length === 26);
t("pas de doublon dans l'élimination", V.eliminate(S, ["f0", "f0", "f1", "f2", "f3"]) === false && S.pool.length === 26);
t("5 éliminés au 1er tour (20 % de 26)", V.elimCount(26, 20) === 5 && S.pct === 20);
t("1re élimination OK", V.eliminate(S, ["f0", "f1", "f2", "f3", "f4"]) === true && S.pool.length === 21 && S.turn === 1);
t("l'historique retient qui", S.hist[0].who === 0);
t("2e tour : joueur suivant", (S.turn % 3) === 1);
t("annuler restaure tout", V.undoElim(S) === true && S.pool.length === 26 && S.turn === 0 && S.hist.length === 0);
t("annuler sans historique ne casse rien", V.undoElim(S) === false);

/* on joue jusqu'au bout, en prenant toujours les premiers films : doit finir avec exactement 1 film */
let garde = 0;
while (S.phase === "vote" && garde++ < 100) { const k = V.elimCount(S.pool.length, S.pct); if (!V.eliminate(S, S.pool.slice(0, k))) { t("élimination valide refusée", false); break } }
t("finit en phase win", S.phase === "win");
t("il reste exactement 1 film", S.pool.length === 1);
t("nombre de tours = plan", S.turn === V.plan(26, 20).length);
t("plus d'élimination une fois fini", V.eliminate(S, ["x"]) === false);
t("annuler après la victoire revient en vote (3 films, tour final)", V.undoElim(S) === true && S.phase === "vote" && S.pool.length === 3);
t("on peut rejouer la fin", V.eliminate(S, S.pool.slice(0, V.elimCount(S.pool.length, S.pct))) === true && S.phase === "win" && S.pool.length === 1);

/* cas limites */
const U = V.newState(["A", "B"], 3, 20, []); U.picks = [["x", "y", "z"], ["x", "y", "z"]]; V.startVote(U);
t("deux joueurs, mêmes films : 3 en lice", U.pool.length === 3 && U.phase === "vote");
const W = V.newState(["A", "B"], 1, 20, []); W.picks = [["x"], ["x"]]; V.startVote(W);
t("tous choisissent le même film → gagnant direct", W.phase === "win" && W.pool.length === 1);
const R = V.newState(["A", "B"], 1, 20, []); R.picks = [["x"], ["y"]]; V.startVote(R);
t("2 films : on en élimine 1", V.elimCount(R.pool.length, R.pct) === 1 && V.eliminate(R, ["x"]) && R.phase === "win" && R.pool[0] === "y");
t("rotation des joueurs sur 6 tours", (() => { const s = V.newState(["A", "B", "C"], 1, 10, []); s.picks = [mk(40, 0), [], []]; V.startVote(s); const qui = []; while (s.phase === "vote") { qui.push(s.turn % 3); V.eliminate(s, s.pool.slice(0, V.elimCount(s.pool.length, 10))) } return qui.slice(0, 6).join("") === "012012" })());

console.log(ko ? ko + " ÉCHEC(S), " + ok + " réussis" : ok + " tests réussis, 0 échec");
process.exit(ko ? 1 : 0);
