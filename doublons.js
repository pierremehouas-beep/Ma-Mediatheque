/* My Mediatheque — détection de doublons et fusion contrôlée.
   Principes : rien n'est jamais fusionné sans ton clic de validation ; une copie de secours complète est créée AVANT ; aucune information n'est perdue
   (commentaires, dates, nombre de visionnages, prêt, épisodes cochés, champs inconnus : tout est réuni ou, en cas de désaccord, c'est toi qui choisis).
   Une même œuvre en deux ÉDITIONS différentes (DVD / Blu-ray, steelbook, autre ISBN, autre pressage…) n'est PAS un doublon : elle est listée à part. */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const IGN = "mt_dup_ign";   /* paires « ce ne sont pas des doublons » : mémorisées sur cet appareil seulement */

/* ---------- normalisation ---------- */
const norm = s => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " et ").replace(/[^a-z0-9]+/g, " ").replace(/\bdirector s\b/g, "directors").trim();
const ART = new Set(["le", "la", "les", "l", "un", "une", "des", "du", "the", "a", "an"]);
/* mots qui décrivent une ÉDITION et non l'œuvre : retirés du titre pour comparer, mais comparés à part */
const EDI = new Set(["steelbook", "collector", "collectors", "edition", "editions", "ultimate", "directors", "cut", "integrale", "integral", "coffret", "remastered", "remasterise", "remasterisee", "remaster", "extended", "longue", "4k", "uhd", "bluray", "blu", "ray", "dvd", "anniversaire", "anniversary", "limited", "limitee", "deluxe", "reedition", "vinyle", "vinyl", "cd", "lp", "version"]);
function parse(x) {
  let t = norm(x.t).split(" ").filter(Boolean);
  if (t.length > 1 && ART.has(t[0])) t = t.slice(1);
  const base = t.filter(w => !EDI.has(w)), ed = [...new Set(t.filter(w => EDI.has(w)))].sort();
  return { k: x.k || "f", base: (base.length ? base : t).join(" "), ed: ed.join(" ") } }
const ctok = s => new Set(norm(s).split(" ").filter(w => w.length > 1));
const sameCreator = (a, b) => { const A = ctok(a.r), B = ctok(b.r); if (!A.size || !B.size) return true; for (const w of A) if (B.has(w)) return true; return false };
const isbn = x => String(x.isbn || "").replace(/[^0-9Xx]/g, "").toUpperCase();
const yr = x => parseInt(x.y, 10) || 0;
const pairId = (a, b) => [a.id, b.id].sort().join("|");

/* même œuvre ? renvoie null (pas liées), {dup:true} (même édition : doublon probable) ou {dup:false, reasons} (même œuvre, éditions différentes) */
function classify(a, b) {
  const A = parse(a), B = parse(b);
  if (A.k !== B.k || !A.base || A.base !== B.base) return null;
  const k = A.k, ya = yr(a), yb = yr(b), bothY = ya && yb;
  if (!sameCreator(a, b)) { if (k === "m" || k === "b") return null; if (!(bothY && ya === yb)) return null }   /* ex. deux « Greatest Hits » d'artistes différents */
  if ((k === "f" || k === "s") && bothY && Math.abs(ya - yb) > 1) return null;                                    /* remake ou autre série du même titre */
  const ia = isbn(a), ib = isbn(b);
  if (ia && ib && ia === ib) return { dup: true, reasons: [] };                                                   /* même ISBN = même livre */
  const r = [], sa = norm(a.s), sb = norm(b.s);
  if (ia && ib) r.push("ISBN différent (autre édition)");
  if (A.ed !== B.ed) r.push("édition différente (" + (A.ed || "standard") + " / " + (B.ed || "standard") + ")");
  if (sa && sb && sa !== sb) r.push("support différent (" + a.s + " / " + b.s + ")");
  if ((k === "m" || k === "b") && bothY && ya !== yb) r.push("année différente (" + ya + " / " + yb + ")");
  if (k === "m") { const ca = norm(a.cat), cb = norm(b.cat), pa = norm(a.pay), pb = norm(b.pay);
    if (ca && cb && ca !== cb) r.push("référence de pressage différente"); if (pa && pb && pa !== pb) r.push("pays de pressage différent") }
  return r.length ? { dup: false, reasons: r } : { dup: true, reasons: [] } }

function ignored() { try { const a = JSON.parse(localStorage.getItem(IGN) || "[]"); return new Set(Array.isArray(a) ? a.filter(v => typeof v === "string") : []) } catch (e) { return new Set() } }
function ignore(a, b) { const s = ignored(); s.add(pairId(a, b)); try { localStorage.setItem(IGN, JSON.stringify([...s])) } catch (e) {} }
function find(items, ign) {
  const ig = ign || new Set(), by = new Map(), dups = [], eds = [];
  for (const x of items) { if (!x || typeof x.t !== "string" || !x.id) continue; const p = parse(x); if (!p.base) continue; const key = p.k + "|" + p.base; if (!by.has(key)) by.set(key, []); by.get(key).push(x) }
  for (const g of by.values()) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
    if (ig.has(pairId(g[i], g[j]))) continue;
    const c = classify(g[i], g[j]); if (!c) continue;
    (c.dup ? dups : eds).push({ a: g[i], b: g[j], reasons: c.reasons }) }
  return { dups, eds } }

/* ---------- fusion sans perte ---------- */
const SC = ["t", "r", "y", "d", "g", "a", "p", "s", "n", "pi", "ov", "isbn", "sg", "pay", "cat", "etat", "pp", "vl"];
const HANDLED = new Set([...SC, "id", "mt", "c", "vu", "vc", "da", "wl", "l", "v", "k", "sw", "eps", "ns", "ne", "ownedSeasons", "seasonsOwned", "ownedEpisodes", "episodesTotal", "seasonEpisodes"]);
const emp = v => v === undefined || v === null || v === "" || v === "—" || (Array.isArray(v) && !v.length);
const clone = o => JSON.parse(JSON.stringify(o));
/* champs en désaccord (les deux remplis et différents) : c'est toi qui tranches */
function conflicts(keep, other) { return SC.filter(k => !emp(keep[k]) && !emp(other[k]) && JSON.stringify(keep[k]) !== JSON.stringify(other[k])) }
/* ch[champ] = "O" : on prend la valeur de l'autre fiche ; sinon celle de la fiche conservée */
function merge(keep, other, ch) {
  const m = clone(keep), b = other, c = ch || {};
  for (const k of SC) { if (emp(keep[k]) && !emp(b[k])) m[k] = clone(b[k]); else if (!emp(keep[k]) && !emp(b[k]) && c[k] === "O") m[k] = clone(b[k]) }
  /* commentaires : les deux sont gardés */
  const ca = String(keep.c || "").trim(), cb = String(b.c || "").trim();
  if (ca && cb && ca !== cb && !ca.includes(cb)) m.c = ca + "\n— commentaire de l'autre fiche —\n" + cb; else if (!ca && cb) m.c = cb;
  /* dates et visionnages : date la plus récente, compteurs additionnés (même date = même visionnage compté une fois) */
  const na = keep.vc || (keep.vu ? 1 : 0), nb = b.vc || (b.vu ? 1 : 0);
  if (keep.vu || b.vu) m.vu = [keep.vu, b.vu].filter(Boolean).sort().pop();
  const tot = keep.vu && b.vu && keep.vu === b.vu ? Math.max(na, nb) : na + nb;
  if (tot > 1) m.vc = tot; else delete m.vc;
  /* date d'ajout : la plus ancienne (celle d'import comprise) */
  const da = typeof dAdd === "function" ? dAdd : x => x.da || 0, d1 = da(keep), d2 = da(b), dm = Math.min(...[d1, d2].filter(v => v > 0));
  if (isFinite(dm)) m.da = dm;
  /* souhait : possédée dès que l'une des deux l'est */
  if (!(keep.wl && b.wl)) delete m.wl;
  /* prêt */
  if (!m.l && b.l) m.l = clone(b.l); else if (m.l && b.l && (m.l.n !== b.l.n || m.l.d !== b.l.d)) m.c = (m.c ? m.c + "\n" : "") + "Prêt noté sur l'autre fiche : à " + b.l.n + (b.l.d ? " depuis le " + b.l.d : "");
  if (!(keep.v && b.v)) delete m.v;
  /* séries : saisons possédées, épisodes cochés, saisons vues */
  if ((keep.k || "f") === "s") {
    for (const f of ["ns", "ne", "ownedEpisodes", "episodesTotal"]) { const v = Math.max(+keep[f] || 0, +b[f] || 0); if (keep[f] !== undefined || b[f] !== undefined) m[f] = v }
    if (Array.isArray(keep.seasonEpisodes) || Array.isArray(b.seasonEpisodes)) { const a1 = keep.seasonEpisodes || [], a2 = b.seasonEpisodes || []; m.seasonEpisodes = clone(a2.length > a1.length ? a2 : a1) }
    if (Array.isArray(keep.seasonsOwned) || Array.isArray(b.seasonsOwned)) {
      const L = x => Array.isArray(x.seasonsOwned) ? x.seasonsOwned : epSeasons(x).map(z => z.season);
      m.seasonsOwned = [...new Set([...L(keep), ...L(b)])].sort((p, q) => p - q) }
    else if (keep.ownedSeasons !== undefined || b.ownedSeasons !== undefined) m.ownedSeasons = Math.max(+keep.ownedSeasons || 0, +b.ownedSeasons || 0);
    const La = epSeasons(keep), Lb = epSeasons(b), Lm = epSeasons(m);
    if (Lm.length) {
      const sa = epSeen(keep, La), sb = epSeen(b, Lb), eps = {};
      Lm.forEach(z => { const s = new Set(); [sa, sb].forEach(S => { const q = S.find(y => y.season === z.season); if (q) q.set.forEach(n => { if (n <= z.episodes) s.add(n) }) }); if (s.size) eps[z.season] = [...s].sort((p, q) => p - q) });
      let run = 0; for (const z of Lm) { if (eps[z.season] && eps[z.season].length >= z.episodes) run++; else break }
      if (Object.keys(eps).length) m.eps = eps; else delete m.eps; if (run) m.sw = run; else delete m.sw }
    else { const sw = Math.max(keep.sw || 0, b.sw || 0); if (sw) m.sw = sw; else delete m.sw; delete m.eps; if (keep.eps || b.eps) m.eps = Object.assign({}, b.eps || {}, keep.eps || {}) } }
  /* tout champ inconnu de l'autre fiche est repris tel quel */
  for (const k of Object.keys(b)) if (!HANDLED.has(k) && !(k in m)) m[k] = clone(b[k]);
  return m }

/* ---------- affichage ---------- */
const LBL = { t: "Titre", r: "Auteur / réalisateur / artiste", y: "Année", d: "Durée / pages", g: "Genre / style", a: "Acteurs", p: "Production / label / éditeur", s: "Support", n: "Note", pi: "Image", ov: "Synopsis / titres / résumé", isbn: "ISBN", sg: "Saga", pay: "Pays", cat: "Référence", etat: "État", pp: "Prix payé", vl: "Valeur" };
const info = x => [x.y, x.s, x.r].filter(v => !emp(v)).join(" · ");
const sho = (k, v) => k === "pi" ? (typeof pimg === "function" && /^(data:image|https:|gb:|ol:|mb:|\/)/.test(String(v)) ? '<img class="dpi" alt="" src="' + esc(pimg(String(v), "w154")) + '">' : esc(String(v).slice(0, 40))) : esc(String(v).length > 90 ? String(v).slice(0, 90) + "…" : String(v));
let box = null, scan = null, say = "";
function shell() {
  if (box) return box;
  box = document.createElement("div"); box.id = "dpv"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Doublons");
  box.innerHTML = '<div class="dps"><div class="dph"><b id="dpt">Doublons</b><button type="button" id="dpx" aria-label="Fermer">✕</button></div><div id="dpb"></div></div>';
  document.body.appendChild(box); $("dpx").onclick = close;
  box.addEventListener("click", e => { if (e.target === box) close() }); return box }
function close() { if (box) box.hidden = true }
const card = x => '<div class="dpc"><b>' + esc(x.t) + '</b>' + (x.wl ? ' <span class="dpw">souhait</span>' : '') + '<div class="dpm">' + esc(info(x) || "—") + (x.n ? " · ★ " + esc(x.n) : "") + (x.vu ? " · vu le " + esc(x.vu) : "") + '</div></div>';
function listView() {
  const r = scan = find(D, ignored()), b = $("dpb"); $("dpt").textContent = "Doublons";
  let h = say ? '<p class="dpok">' + esc(say) + '</p>' : ""; say = "";
  h += '<p class="hint">' + (r.dups.length ? r.dups.length + " doublon" + (r.dups.length > 1 ? "s" : "") + " probable" + (r.dups.length > 1 ? "s" : "") : "Aucun doublon probable") + (r.eds.length ? " · " + r.eds.length + " œuvre" + (r.eds.length > 1 ? "s" : "") + " en éditions différentes (gardées)" : "") + ". Rien n'est fusionné sans ta validation.</p>";
  h += r.dups.map((p, i) => '<div class="dpp">' + card(p.a) + card(p.b) + '<div class="row"><button type="button" class="pri" data-m="d' + i + '" style="flex:1">Comparer et fusionner…</button><button type="button" data-i="d' + i + '" style="flex:1">Pas des doublons</button></div></div>').join("");
  if (r.eds.length) h += '<details class="dpe"><summary>Même œuvre, éditions différentes (' + r.eds.length + ') — à garder</summary>' + r.eds.map((p, i) => '<div class="dpp">' + card(p.a) + card(p.b) + '<p class="hint">' + esc(p.reasons.join(" ; ")) + '</p><div class="row"><button type="button" data-m="e' + i + '" style="flex:1">Ce sont les mêmes quand même…</button></div></div>').join("") + '</details>';
  b.innerHTML = h }
const pick = id => { const p = id[0] === "d" ? scan.dups[+id.slice(1)] : scan.eds[+id.slice(1)]; return p && D.some(z => z.id === p.a.id) && D.some(z => z.id === p.b.id) ? p : null };
const score = x => Object.keys(x).filter(k => !emp(x[k])).length;
let cur = null;   /* { p, keepIs: "a"|"b", ch } */
function mergeView() {
  const p = cur.p, K = cur.keepIs === "a" ? p.a : p.b, O = cur.keepIs === "a" ? p.b : p.a, cf = conflicts(K, O), m = merge(K, O, cur.ch);
  $("dpt").textContent = "Fusionner deux fiches";
  let h = '<p class="hint">La fiche conservée garde son identité ; l\'autre est retirée après la fusion. Une copie de secours complète est créée juste avant (Réglages → copies de secours).</p>';
  h += '<div class="dpq"><label><input type="radio" name="dpk" value="a"' + (cur.keepIs === "a" ? " checked" : "") + '> Conserver celle-ci' + card(p.a) + '</label><label><input type="radio" name="dpk" value="b"' + (cur.keepIs === "b" ? " checked" : "") + '> Conserver celle-ci' + card(p.b) + '</label></div>';
  if (cf.length) h += '<div class="mh">Informations différentes : tu choisis</div>' + cf.map(k => '<div class="dpf"><span>' + esc(LBL[k] || k) + '</span><label><input type="radio" name="dpf-' + k + '" value="K"' + (cur.ch[k] === "O" ? "" : " checked") + '>' + sho(k, K[k]) + '</label><label><input type="radio" name="dpf-' + k + '" value="O"' + (cur.ch[k] === "O" ? " checked" : "") + '>' + sho(k, O[k]) + '</label></div>').join("");
  const auto = [];
  if (K.c && O.c && K.c !== O.c) auto.push("Les deux commentaires sont gardés."); else if (!K.c && O.c) auto.push("Le commentaire de l'autre fiche est repris.");
  if (m.vu) auto.push("Dernière date : " + m.vu + (m.vc > 1 ? " · " + m.vc + " visionnages" : "") + ".");
  if (m.eps || (K.sw || O.sw)) auto.push("Épisodes et saisons vus : réunis.");
  if (m.l) auto.push("Prêt conservé : à " + m.l.n + ".");
  auto.push("Date d'ajout : la plus ancienne.");
  if (K.wl && !O.wl || !K.wl && O.wl) auto.push("Fiche possédée (plus un souhait).");
  h += '<div class="mh">Réuni sans perte</div><ul class="dpl">' + auto.map(t => "<li>" + esc(t) + "</li>").join("") + "</ul>";
  h += '<div class="row"><button type="button" id="dpc" style="flex:1">Annuler</button><button type="button" id="dpg" class="pri" style="flex:2">Fusionner (« ' + esc(O.t) + ' » sera retirée)</button></div><p class="hint" id="dpn"></p>';
  const b = $("dpb"); b.innerHTML = h;
  b.querySelectorAll('input[name="dpk"]').forEach(i => i.onchange = () => { cur.keepIs = i.value; cur.ch = {}; mergeView() });
  cf.forEach(k => b.querySelectorAll('input[name="dpf-' + k + '"]').forEach(i => i.onchange = () => { if (i.value === "O") cur.ch[k] = "O"; else delete cur.ch[k]; mergeView() }));
  $("dpc").onclick = listView; $("dpg").onclick = () => run(K, O, m) }
async function run(K, O, m) {
  const n = $("dpn"), say2 = t => { if (n) n.textContent = t };
  if (!confirm("Fusionner « " + K.t + " » et « " + O.t + " » ?\n\nUne copie de secours est créée d'abord ; la fiche « " + O.t + " » sera retirée.")) return;
  $("dpg").disabled = true; say2("Copie de secours…");
  if (typeof snap === "function" && !(await snap("avant fusion de doublons"))) { say2("Copie de secours impossible : fusion annulée, rien n'a été modifié."); $("dpg").disabled = false; return }
  if (!(await put(m))) { say2("Écriture impossible : fusion annulée, rien n'a été retiré."); $("dpg").disabled = false; return }
  const i = D.findIndex(z => z.id === m.id); if (i >= 0) D[i] = m;
  try { await idb("readwrite", s => { s.delete(O.id) }) }
  catch (e) { say = "La fiche conservée est à jour, mais « " + O.t + " » n'a pas pu être retirée (stockage). Rien n'est perdu : réessaie."; lists(); draw(); listView(); return }
  const j = D.findIndex(z => z.id === O.id); if (j >= 0) D.splice(j, 1);
  lists(); draw(); say = "Fusion faite. Copie de secours créée juste avant."; listView() }
function open() {
  const b = shell(); b.hidden = false; listView();
  $("dpb").onclick = e => { const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.m) { const p = pick(t.dataset.m); if (!p) { listView(); return } cur = { p, keepIs: score(p.a) >= score(p.b) ? "a" : "b", ch: {} }; mergeView() }
    else if (t.dataset.i) { const p = pick(t.dataset.i); if (p) ignore(p.a, p.b); listView() } } }
const btn = $("dupb"); if (btn) btn.onclick = open;
window.MTDup = { find, classify, merge, conflicts, pairId, parse };
})();
