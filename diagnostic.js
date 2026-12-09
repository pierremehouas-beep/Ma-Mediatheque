/* My Mediatheque — diagnostic de la collection : liste, par type de média, les fiches incomplètes (sans année, sans pochette, sans support…).
   Lecture seule : rien n'est modifié tant que tu n'ouvres pas une fiche pour la compléter toi-même. Seules les fiches possédées sont examinées (pas les souhaits). */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const NAMES = { f: "Films", s: "Séries", m: "Musique", b: "Livres" };
const no = (k, v) => !(k in v) || v[k] === undefined || v[k] === null || v[k] === "" || (typeof v[k] === "number" && !(v[k] > 0));
/* [clé, libellé, test, facultatif] : « facultatif » = information personnelle, comptée à part dans le pourcentage de fiches complètes */
const COMMON = [["verif", "Fiches à vérifier (ajoutées automatiquement)", x => !!x.v, false]];
const CHECKS = {
  f: [["annee", "Sans année", x => no("y", x)], ["real", "Sans réalisateur", x => !String(x.r || "").trim()], ["genre", "Sans genre", x => !String(x.g || "").trim()], ["support", "Sans support", x => !x.s], ["pochette", "Sans pochette", x => !x.pi], ["synopsis", "Sans synopsis", x => !x.ov], ["note", "Sans note", x => x.n === undefined || x.n === null, true]],
  s: [["annee", "Sans année", x => no("y", x)], ["real", "Sans créateur", x => !String(x.r || "").trim()], ["genre", "Sans genre", x => !String(x.g || "").trim()], ["support", "Sans support", x => !x.s], ["pochette", "Sans pochette", x => !x.pi], ["synopsis", "Sans synopsis", x => !x.ov],
    ["episodes", "Suivi des épisodes indisponible (détail des saisons inconnu)", x => typeof epSeasons === "function" && typeof own === "function" && own(x) > 0 && epSeasons(x).length === 0], ["note", "Sans note", x => x.n === undefined || x.n === null, true]],
  m: [["annee", "Sans année", x => no("y", x)], ["real", "Sans artiste", x => !String(x.r || "").trim()], ["genre", "Sans style", x => !String(x.g || "").trim()], ["support", "Sans support", x => !x.s], ["pochette", "Sans pochette", x => !x.pi], ["titres", "Sans liste des titres", x => !x.ov],
    ["cat", "Vinyles sans n° de catalogue", x => x.s === "Vinyle" && !x.cat], ["valeur", "Vinyles sans valeur estimée", x => x.s === "Vinyle" && !(x.vl > 0)], ["note", "Sans note", x => x.n === undefined || x.n === null, true]],
  b: [["annee", "Sans année", x => no("y", x)], ["real", "Sans auteur", x => !String(x.r || "").trim()], ["genre", "Sans genre", x => !String(x.g || "").trim()], ["pochette", "Sans couverture", x => !x.pi], ["isbn", "Sans ISBN", x => !x.isbn], ["editeur", "Sans éditeur", x => !String(x.p || "").trim()], ["pages", "Sans nombre de pages", x => no("d", x)], ["note", "Sans note", x => x.n === undefined || x.n === null, true]] };

/* pur et testé : renvoie, par type, les fiches concernées par chaque manque */
function diagnose(D) {
  const owned = (Array.isArray(D) ? D : []).filter(x => x && !x.wl), types = []; let complete = 0;
  for (const k of ["f", "s", "m", "b"]) {
    const list = owned.filter(x => (x.k || "f") === k); if (!list.length) continue;
    const issues = []; let okN = 0, ok2 = new Set();
    for (const [key, label, test, soft] of COMMON.concat(CHECKS[k])) {
      const ids = list.filter(x => { try { return test(x) } catch (e) { return false } }).map(x => x.id);
      if (ids.length) issues.push({ key, label, soft: !!soft, ids }); if (!soft) ids.forEach(i => ok2.add(i)) }
    okN = list.length - ok2.size; complete += okN;
    types.push({ k, label: NAMES[k], total: list.length, complete: okN, issues }) }
  return { total: owned.length, complete, types } }

/* ---------- fenêtre ---------- */
let box = null;
const e2 = s => typeof esc === "function" ? esc(s) : String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function shell() {
  if (box) return box;
  box = document.createElement("div"); box.id = "dnv"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Diagnostic de la collection");
  box.innerHTML = '<div class="dps"><div class="dph"><b>Diagnostic de la collection</b><button type="button" id="dnx" aria-label="Fermer">✕</button></div><div id="dnb"></div></div>';
  document.body.appendChild(box); $("dnx").onclick = close; box.addEventListener("click", e => { if (e.target === box) close() });
  box.addEventListener("toggle", e => { const d = e.target; if (d && d.dataset && d.dataset.dk && d.open && !d.dataset.done) fill(d) }, true);
  return box }
function close() { if (box) box.hidden = true }
let R = null;
const lab = x => e2(x.t || "(sans titre)") + (x.y ? " (" + e2(x.y) + ")" : "") + (x.r ? " — " + e2(x.r) : "");
function fill(d) {
  const [k, key] = d.dataset.dk.split("|"), t = R.types.find(z => z.k === k), is = t && t.issues.find(z => z.key === key); if (!is) return;
  const rows = is.ids.slice(0, 150).map(id => D.find(x => x.id === id)).filter(Boolean);
  d.querySelector("ul").innerHTML = rows.map(x => '<li><button type="button" class="dgo" data-id="' + e2(x.id) + '">' + lab(x) + '</button></li>').join("") + (is.ids.length > 150 ? "<li class=\"hint\">… et " + (is.ids.length - 150) + " autres : complète ceux-ci, puis relance le diagnostic.</li>" : "");
  d.dataset.done = "1" }
function openItem(id) {
  const f = D.find(x => x.id === id); if (!f) return;
  close(); const sg = $("sg"); if (sg) sg.hidden = true;
  try { setType(f.k || "f"); setView(f.wl ? "w" : "c"); editItem(f) } catch (e) { try { $("q").value = f.t; draw() } catch (x) {} } }
function open() {
  shell(); box.hidden = false; R = diagnose(D); const b = $("dnb");
  if (!R.total) { b.innerHTML = '<p class="hint">Ta collection est vide : rien à examiner.</p>'; return }
  const pc = Math.round(R.complete * 100 / R.total);
  let nd = 0; try { if (window.MTDup) { const r = window.MTDup.find(D); nd = r.dups.length } } catch (e) { nd = 0 }
  let h = '<p class="' + (pc === 100 ? "dpok" : "hint") + '"><b>' + R.complete + ' fiche' + (R.complete > 1 ? "s" : "") + ' complète' + (R.complete > 1 ? "s" : "") + ' sur ' + R.total + '</b> (' + pc + ' %). Les notes sont facultatives : elles ne comptent pas. Touche une ligne pour voir les fiches, puis une fiche pour la compléter.</p>';
  if (nd) h += '<div class="dpp"><div class="dpc"><b>' + nd + ' doublon' + (nd > 1 ? "s" : "") + ' probable' + (nd > 1 ? "s" : "") + '</b></div><div class="row"><button type="button" id="dnd" style="flex:1">Voir les doublons</button></div></div>';
  for (const t of R.types) {
    h += '<div class="mh">' + e2(t.label) + ' · ' + t.total + ' fiche' + (t.total > 1 ? "s" : "") + ' (' + t.complete + ' complète' + (t.complete > 1 ? "s" : "") + ')</div>';
    h += t.issues.length ? t.issues.map(i => '<details class="dpe" data-dk="' + t.k + '|' + i.key + '"><summary>' + e2(i.label) + ' · <b>' + i.ids.length + '</b>' + (i.soft ? ' <span class="hint">(facultatif)</span>' : '') + '</summary><ul class="dpl"></ul></details>').join("") : '<p class="dpok">Rien à signaler.</p>' }
  b.innerHTML = h;
  b.onclick = e => { const o = e.target.closest && e.target.closest(".dgo"); if (o) { openItem(o.dataset.id); return }
    if (e.target.id === "dnd") { close(); const s = $("dupb"); if (s) s.click() } } }
const btn = $("dnb2"); if (btn) btn.onclick = open;
window.MTDiag = { diagnose, CHECKS };
})();
