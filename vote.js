/* My Mediatheque — « Soirée vote » (onglet Ce soir).
   Principe : des potes se retrouvent, chacun choisit N films dans la vidéothèque, puis on élimine à tour de rôle
   (environ 20 % de la liste à chaque tour) jusqu'à ce qu'il n'en reste qu'un.
   Module autonome : il ne modifie AUCUNE donnée de la collection, sauf si tu appuies sur « On le regarde » à la fin
   (même effet que le bouton du même nom dans Ce soir : le film est marqué comme vu aujourd'hui).
   Tout l'état de la soirée reste en mémoire sur l'appareil : rien n'est enregistré, rien n'est envoyé. */
(() => {
"use strict";

/* ---------- logique pure (testée dans tests/test_vote.js) ---------- */
const MAXP = 8, MINP = 2, MAXPER = 40;
/* nombre de films à éliminer pour une liste de n, au taux pct % : au moins 2 par tour (pour ne pas traîner en fin de soirée),
   et à 3 films ou moins le tour final désigne directement le gagnant ; jamais le dernier film */
const elimCount = (n, pct) => { n = n | 0; if (n <= 1) return 0; if (n <= 3) return n - 1; const k = Math.max(2, Math.round(n * (+pct || 30) / 100)); return Math.min(k, n - 1) };
/* nombres éliminés à chaque tour jusqu'au film final : [5, 4, 3, 3, 2, 1, ...] */
const plan = (n, pct) => { const a = []; n = n | 0; while (n > 1 && a.length < 200) { const k = elimCount(n, pct); a.push(k); n -= k } return a };
/* noms propres : vides → « Joueur N », doublons → « Marc 2 » */
const cleanNames = list => { const cnt = new Map(), out = [];
  list.forEach((raw, i) => { const n = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim().slice(0, 20) || "Joueur " + (i + 1), b = n.toLowerCase(), c = (cnt.get(b) || 0) + 1; cnt.set(b, c); out.push(c > 1 ? n + " " + c : n) });
  return out };
/* réunit les sélections : un film choisi par plusieurs personnes n'apparaît qu'une fois, avec la liste de ceux qui l'ont choisi */
const buildPool = picks => { const by = new Map(), pool = [];
  picks.forEach((ids, p) => ids.forEach(id => { if (!by.has(id)) { by.set(id, []); pool.push(id) } const a = by.get(id); if (!a.includes(p)) a.push(p) }));
  return { pool, by } };
const newState = (names, per, pct, avail) => ({ names, per, pct, avail: avail || [], phase: "pick", p: 0, picks: names.map(() => []), pool: [], by: new Map(), turn: 0, hist: [] });
const startVote = S => { const b = buildPool(S.picks); S.pool = b.pool.slice(); S.by = b.by; S.turn = 0; S.hist = []; S.phase = S.pool.length > 1 ? "vote" : "win"; return S };
/* une élimination : exactement k films distincts, tous encore en lice ; sinon refusée sans rien changer */
const eliminate = (S, ids) => {
  if (!S || S.phase !== "vote") return false;
  const k = elimCount(S.pool.length, S.pct), set = new Set(ids);
  if (ids.length !== k || set.size !== k || ![...set].every(id => S.pool.includes(id))) return false;
  S.hist.push({ pool: S.pool.slice(), turn: S.turn, ids: [...set], who: S.turn % S.names.length });
  S.pool = S.pool.filter(id => !set.has(id)); S.turn++;
  if (S.pool.length <= 1) S.phase = "win";
  return true };
const undoElim = S => { const h = S && S.hist.pop(); if (!h) return false; S.pool = h.pool; S.turn = h.turn; S.phase = "vote"; return true };

if (typeof module !== "undefined" && module.exports) module.exports = { elimCount, plan, cleanNames, buildPool, newState, startVote, eliminate, undoElim, MAXP, MINP, MAXPER };
if (typeof document === "undefined") return;

/* ---------- interface ---------- */
const $ = id => document.getElementById(id);
const cfg = { names: ["", "", ""], per: 10, pct: 30, flt: true };   /* réglages gardés d'une soirée à l'autre (en mémoire) */
let S = null, ov = null, sel = new Set(), q = "";

const film = id => D.find(x => x.id === id);
const dur = f => f.d ? (typeof fmt === "function" ? fmt(f.d) : f.d + " min") : "";
const meta = f => [f.y, String(f.r || "").split(/[,;/]/)[0].trim(), dur(f)].filter(Boolean).join(" · ");
const thumb = f => '<span class="rth">' + (f.pi ? '<img alt="" loading="lazy" data-rm="1" src="' + esc(pimg(f.pi, "w154")) + '">' : '<span class="rtx">🎬</span>') + '</span>';
const plural = (n, s, p) => n + " " + (n > 1 ? (p || s + "s") : s);
const sortT = ids => ids.slice().sort((a, b) => key((film(a) || {}).t).localeCompare(key((film(b) || {}).t), "fr"));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a };

/* films qui peuvent entrer dans la soirée : jamais les souhaits ni les films prêtés ; en option, les mêmes réglages que « Tire-moi un film » */
function eligible(useFilters) {
  const du = +$("sdu").value || 0, g = $("sgn").value, nv = $("sst").value === "nv", dir = key($("sdir").value.trim()), act = key($("sact").value.trim());
  return D.filter(x => (x.k || "f") === "f" && !x.wl && !x.l && (!useFilters || ((!nv || !seen(x)) && (!du || (x.d && x.d < du)) && (!g || String(x.g || "").split(" / ").includes(g)) && (!dir || key(x.r).includes(dir)) && (!act || key(x.a).includes(act))))) }

function ensure() {
  if (ov) return;
  ov = document.createElement("div"); ov.id = "vt"; ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Soirée vote");
  ov.innerHTML = '<div class="sh"><div class="hd"><h2 id="vth"></h2><button type="button" data-vt="x">Fermer</button></div><div class="vtbd" id="vtbd"></div><div class="vtft" id="vtft"></div></div>';
  document.body.appendChild(ov);
  ov.addEventListener("click", onClick); ov.addEventListener("input", onInput); ov.addEventListener("change", onInput) }

const screen = (title, body, foot) => { $("vth").innerHTML = title; const b = $("vtbd"); b.innerHTML = body; b.scrollTop = 0; $("vtft").innerHTML = foot || "" };
const IC = '<span class="vtic" aria-hidden="true"></span> ';
const BIG = 'style="width:100%;min-height:52px;font-size:17px"';

/* ----- 1. réglages ----- */
function showSetup() {
  S = null; sel = new Set(); q = "";
  const rows = cfg.names.map((n, i) => '<div class="vtn"><input class="vtnm" data-i="' + i + '" maxlength="20" placeholder="Prénom ' + (i + 1) + '" autocomplete="off" value="' + esc(n) + '"><button type="button" data-vt="rm" data-i="' + i + '" aria-label="Retirer ce participant"' + (cfg.names.length <= MINP ? " disabled" : "") + '>×</button></div>').join("");
  screen(IC + "Soirée vote",
    '<p class="vtp">Chacun choisit ses films dans ta vidéothèque, puis on élimine à tour de rôle jusqu’au dernier.</p>'
    + '<h3 class="vts">Participants</h3>' + rows
    + '<button type="button" data-vt="add"' + (cfg.names.length >= MAXP ? " disabled" : "") + '>+ Ajouter un participant</button>'
    + '<div class="gr"><label class="vtlb">Films par personne<input id="vtper" type="number" inputmode="numeric" min="1" max="' + MAXPER + '" value="' + cfg.per + '"></label>'
    + '<label class="vtlb">Rythme (éliminés par tour)<select id="vtpct">' + [[20, "posé"], [30, "normal"], [40, "rapide"], [50, "express"]].map(([p, l]) => '<option value="' + p + '"' + (p === cfg.pct ? " selected" : "") + '>' + p + " % · " + l + '</option>').join("") + '</select></label></div>'
    + '<label class="vtck"><input type="checkbox" id="vtflt"' + (cfg.flt ? " checked" : "") + '><span>Appliquer les réglages de Ce soir (durée, genre, statut, réalisateur, acteur)</span></label>'
    + '<p class="vtp" id="vtinfo"></p>',
    '<button type="button" class="pri" data-vt="go" ' + BIG + '>Commencer les sélections</button>');
  info() }

function info() {
  const el = $("vtinfo"); if (!el) return;
  const avail = eligible(cfg.flt).length, per = Math.min(Math.max(1, cfg.per | 0), MAXPER, avail || 1), max = Math.min(per * cfg.names.length, avail);
  el.innerHTML = avail < 2 ? "<b>Seulement " + plural(avail, "film") + " disponible</b> : assouplis les réglages de Ce soir ou décoche la case ci-dessus."
    : "<b>" + plural(avail, "film") + "</b> disponible" + (avail > 1 ? "s" : "") + " (souhaits et films prêtés exclus). Jusqu’à <b>" + max + "</b> en jeu, environ " + plural(plan(max, cfg.pct).length, "tour") + " d’élimination." }

/* ----- 2. sélections ----- */
function showPick() {
  const next = S.p + 1 < S.names.length;
  screen(IC + esc(S.names[S.p]),
    '<div class="vtsr"><p class="vtp" id="vtcnt"></p><div class="row"><input id="vtq" type="search" placeholder="Chercher un titre, un réalisateur…" autocomplete="off" style="flex:1;min-width:0"><button type="button" data-vt="rand" aria-label="Compléter au hasard">🎲</button></div></div><ul class="vtl pk" id="vtl"></ul>',
    '<button type="button" class="pri" data-vt="ok" id="vtok" ' + BIG + '>' + (next ? "Valider et passer à " + esc(S.names[S.p + 1]) : "Valider et lancer les éliminations") + '</button>');
  pickList(); updPick() }
function pickList() {
  const nq = key(q.trim()), l = $("vtl"); if (!l) return;
  const ids = S.avail.filter(id => { if (!nq) return true; const f = film(id); return f && (key(f.t).includes(nq) || key(f.r).includes(nq) || key(f.a).includes(nq)) });
  l.innerHTML = ids.length ? ids.map(id => { const f = film(id); return f ? '<li><button type="button" class="vtr" data-vt="tog" data-id="' + esc(id) + '" aria-pressed="' + sel.has(id) + '">' + thumb(f) + '<span class="ri"><b>' + esc(f.t) + '</b><em>' + esc(meta(f)) + '</em></span><span class="vtm" aria-hidden="true">✓</span></button></li>' : "" }).join("") : '<li><p class="vtp">Aucun film ne correspond.</p></li>' }
function updPick() {
  const c = $("vtcnt"), ok = $("vtok"), per = S.per;
  if (c) c.innerHTML = "<b>" + esc(S.names[S.p]) + "</b>, choisis " + plural(per, "film") + " · <b>" + sel.size + "/" + per + "</b> (joueur " + (S.p + 1) + " sur " + S.names.length + ")";
  if (ok) ok.disabled = sel.size !== per }

/* ----- 3. éliminations ----- */
function showVote() {
  const n = S.pool.length, k = elimCount(n, S.pct), who = S.names[S.turn % S.names.length], last = S.hist[S.hist.length - 1];
  const recap = last ? '<p class="vtp">Tour précédent : <b>' + esc(S.names[last.who]) + "</b> a éliminé " + last.ids.map(id => "« " + esc((film(id) || {}).t || "?") + " »").join(", ") + ".</p>" : "";
  screen(IC + "Tour " + (S.turn + 1),
    '<div class="vtsr">' + recap + '<p class="vtp" id="vtcnt"></p></div><ul class="vtl el" id="vtl">'
    + sortT(S.pool).map(id => { const f = film(id); if (!f) return ""; const by = (S.by.get(id) || []).map(i => esc(S.names[i])).join(", ");
      return '<li><button type="button" class="vtr" data-vt="tog" data-id="' + esc(id) + '" aria-pressed="' + sel.has(id) + '">' + thumb(f) + '<span class="ri"><b>' + esc(f.t) + '</b><em>' + esc(meta(f)) + '</em><small>Choisi par ' + by + '</small></span><span class="vtm" aria-hidden="true">✕</span></button></li>' }).join("") + "</ul>",
    '<div class="row"><button type="button" data-vt="undo" aria-label="Annuler la dernière élimination"' + (S.hist.length ? "" : " disabled") + ' style="flex:none;min-height:52px">↩︎</button><button type="button" class="pri" data-vt="elim" id="vtok" style="flex:1;min-height:52px;font-size:17px">Éliminer</button></div>');
  updVote() }
function updVote() {
  const n = S.pool.length, k = elimCount(n, S.pct), who = S.names[S.turn % S.names.length], c = $("vtcnt"), ok = $("vtok"), left = plan(n, S.pct).length;
  if (c) c.innerHTML = "<b>" + esc(who) + "</b>, élimine <b>" + plural(k, "film") + "</b> · <b>" + sel.size + "/" + k + "</b> · " + n + " en lice, encore environ " + plural(left, "tour") + "." + (n - k === 1 ? " <b>Dernier tour : il n’en restera qu’un !</b>" : "");
  if (ok) { ok.disabled = sel.size !== k; ok.textContent = k > 1 ? "Éliminer ces " + k + " films" : "Éliminer ce film" } }

/* ----- 4. le gagnant ----- */
function showWin(watched) {
  const f = film(S.pool[0]); if (!f) { showSetup(); return }
  const by = (S.by.get(f.id) || []).map(i => esc(S.names[i])).join(", "), ovw = f.ov ? (f.ov.length > 280 ? f.ov.slice(0, 277) + "…" : f.ov) : "";
  const path = S.hist.map((h, i) => "<li><b>Tour " + (i + 1) + " · " + esc(S.names[h.who]) + "</b> : " + h.ids.map(id => esc((film(id) || {}).t || "?")).join(", ") + "</li>").join("");
  screen("🏆 On regarde…",
    '<div class="vtw">' + (f.pi ? '<img class="vtpo" alt="" data-rm="1" src="' + esc(pimg(f.pi, "w342")) + '">' : "") + '<h2 class="vtt">' + esc(f.t) + '</h2><p class="vtp">' + esc(meta(f)) + "</p>"
    + (by ? '<p class="vtp">Choisi par <b>' + by + "</b></p>" : "") + (ovw ? '<p class="vtp vtov">' + esc(ovw) + "</p>" : "")
    + (watched ? '<p class="vtp"><b>Bonne séance ! 🍿</b> « ' + esc(f.t) + " » est marqué comme vu.</p>" : "") + "</div>"
    + (path ? '<details class="vtdt"><summary>Qui a éliminé quoi</summary><ul class="vtpath">' + path + "</ul></details>" : ""),
    '<div class="row"><button type="button" class="pri" data-vt="watch" style="flex:1;min-height:52px;font-size:17px"' + (watched ? " disabled" : "") + '>✓ On le regarde</button><button type="button" data-vt="fiche" style="flex:1;min-height:52px">Ouvrir la fiche</button></div>'
    + '<div class="row"><button type="button" data-vt="undo" style="flex:1"' + (S.hist.length ? "" : " disabled") + '>↩︎ Annuler la dernière élimination</button><button type="button" data-vt="again" style="flex:1">Nouvelle soirée</button></div>') }

/* ---------- actions ---------- */
function start() {
  const names = cleanNames(cfg.names), av = eligible(cfg.flt);
  if (av.length < 2) { info(); return }
  const per = Math.min(Math.max(1, cfg.per | 0 || 1), MAXPER, av.length);
  S = newState(names, per, cfg.pct, sortT(av.map(x => x.id))); sel = new Set(); q = ""; showPick() }
function nextPlayer() {
  S.picks[S.p] = [...sel]; sel = new Set(); q = ""; S.p++;
  if (S.p < S.names.length) { showPick(); return }
  startVote(S); S.phase === "win" ? showWin() : showVote() }
function doElim() {
  if (!eliminate(S, [...sel])) return;
  sel = new Set(); S.phase === "win" ? showWin() : showVote() }
function doUndo() { if (undoElim(S)) { sel = new Set(); showVote() } }
function watch() {
  const f = S && film(S.pool[0]); if (!f) return;
  f.vu = today(); put(f); showWin(true) }
function openFiche() {
  const f = S && film(S.pool[0]); if (!f) return;
  close(true);
  try { if (typ !== "f") setType("f"); setView("c"); qMode = "*"; renderQm(); $("q").value = f.t; draw(); const c = card(f.id); if (c) { c.classList.add("open"); c.scrollIntoView() } } catch (e) { /* la soirée est déjà fermée : on ne casse rien */ } }

function onClick(e) {
  const b = e.target.closest("[data-vt]"); if (!b || b.disabled) return;
  const a = b.dataset.vt;
  if (a === "x") tryClose();
  else if (a === "add") { if (cfg.names.length < MAXP) { cfg.names.push(""); showSetup() } }
  else if (a === "rm") { if (cfg.names.length > MINP) { cfg.names.splice(+b.dataset.i, 1); showSetup() } }
  else if (a === "go") start();
  else if (a === "tog") {
    const id = b.dataset.id, cap = S.phase === "vote" ? elimCount(S.pool.length, S.pct) : S.per;
    if (sel.has(id)) sel.delete(id); else if (sel.size < cap) sel.add(id); else { S.phase === "vote" ? updVote() : updPick(); const c = $("vtcnt"); if (c) c.innerHTML += " <b>Complet : décoche un film d’abord.</b>"; return }
    b.setAttribute("aria-pressed", String(sel.has(id))); S.phase === "vote" ? updVote() : updPick() }
  else if (a === "rand") { const free = shuffle(S.avail.filter(id => !sel.has(id))); while (sel.size < S.per && free.length) sel.add(free.pop()); pickList(); updPick() }
  else if (a === "ok") { if (sel.size === S.per) nextPlayer() }
  else if (a === "elim") doElim();
  else if (a === "undo") doUndo();
  else if (a === "watch") watch();
  else if (a === "fiche") openFiche();
  else if (a === "again") showSetup() }

function onInput(e) {
  const t = e.target;
  if (t.id === "vtq") { q = t.value; pickList() }
  else if (t.classList.contains("vtnm")) cfg.names[+t.dataset.i] = t.value
  else if (t.id === "vtper") { cfg.per = Math.min(Math.max(1, parseInt(t.value, 10) || 1), MAXPER); info() }
  else if (t.id === "vtpct") { cfg.pct = +t.value || 30; info() }
  else if (t.id === "vtflt") { cfg.flt = t.checked; info() } }

function open() { ensure(); showSetup(); ov.hidden = false }
function close(force) { if (!ov || ov.hidden) return; ov.hidden = true; S = null; sel = new Set() }
function tryClose() {
  if (S && S.phase !== "win" && !confirm("Quitter la soirée vote ? Les sélections en cours seront perdues.")) return;
  close(true) }

function init() {
  try {
    const d = $("dice"); if (!d || $("vtb")) return;
    const b = document.createElement("button"); b.type = "button"; b.id = "vtb"; b.className = "vtbtn"; b.innerHTML = IC + "Soirée vote entre potes";
    b.addEventListener("click", open); d.insertAdjacentElement("afterend", b);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && ov && !ov.hidden) tryClose() })
  } catch (e) { /* le bouton n'apparaît pas, le reste de l'appli n'est pas touché */ } }
init();
})();
