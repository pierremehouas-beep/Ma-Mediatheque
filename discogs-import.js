/* My Mediatheque — import de ta collection et de ta wantlist Discogs (nécessite le jeton Discogs des Réglages).
   Sécurité : la lecture de Discogs ne modifie RIEN ; tu vois un aperçu (à ajouter / déjà présents) et tu valides ; une copie de secours est créée avant ;
   un disque déjà dans l'appli (même artiste, titre et édition) n'est jamais ajouté deux fois ni écrasé ; relancer l'import ne crée donc pas de doublons.
   Collection → ta collection ; wantlist → souhaits ; notes Discogs (1 à 5 étoiles) → notes de l'appli (au choix). Pas de pochettes : elles viennent de la « Récupération » habituelle. */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const M = () => window.MTDiscogs;
const PAGE = 100, MAXP = 50;   /* 100 par page, 5000 disques maximum par liste */
const clean = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
const noNum = s => clean(s).replace(/\s*\(\d+\)$/, "");

/* ---------- transformation d'un disque Discogs en fiche de l'appli (pur, testé) ---------- */
function mapEntry(e, wl) {
  const bi = e && e.basic_information; if (!bi || typeof bi.title !== "string") return null;
  const t = noNum(bi.title); if (!t) return null;
  const r = (Array.isArray(bi.artists) ? bi.artists : []).map(a => noNum(a && a.name)).filter(Boolean).join(", ");
  const fm = (Array.isArray(bi.formats) ? bi.formats : []).flatMap(f => f ? [f.name, ...(Array.isArray(f.descriptions) ? f.descriptions : [])] : []).map(clean).filter(Boolean);
  const sty = [...new Set([...(Array.isArray(bi.styles) ? bi.styles : []), ...(Array.isArray(bi.genres) ? bi.genres : [])].map(clean).filter(Boolean))].slice(0, 3);
  const lab = (Array.isArray(bi.labels) ? bi.labels : [])[0] || {}, cat = clean(lab.catno), y = parseInt(bi.year, 10), ra = Number(e.rating), da = Date.parse(e.date_added);
  const f = { t, r, y: y > 1800 && y < 2200 ? y : "", d: "", g: sty.join(" / "), a: "", s: M()._support(fm), p: noNum(lab.name), k: "m", da: isFinite(da) ? da : Date.now() };
  if (cat && cat.toLowerCase() !== "none") f.cat = cat;
  if (Number.isInteger(ra) && ra >= 1 && ra <= 5) f.n = ra;
  if (wl) f.wl = 1;
  return f }

/* ---------- plan d'import (pur, testé) : qui est déjà là, qui est nouveau, quels identifiants ---------- */
function idFor(f, used, mkid) {
  let id = mkid(f.t + " · " + f.r, f.y) + "|m";                                              /* même formule que l'ajout manuel */
  if (!used.has(id)) return id;
  const tag = [f.s, f.cat].filter(Boolean).join(" ");
  id = mkid(f.t + " · " + f.r + (tag ? " · " + tag : ""), f.y) + "|m";                       /* autre édition du même album/année : identifiant distinct */
  for (let i = 2; used.has(id); i++) id = mkid(f.t + " · " + f.r + (tag ? " · " + tag : "") + " #" + i, f.y) + "|m";
  return id }
function plan(colEntries, wanEntries, D, mkid) {
  const dup = window.MTDup, used = new Set(D.map(x => x.id)), known = D.filter(x => (x.k || "f") === "m").map(x => ({ ...x })), seen = new Set();
  const part = (entries, wl) => { const add = [], maybe = []; let skip = 0, bad = 0;
    for (const e of Array.isArray(entries) ? entries : []) {
      const key = e && (e.instance_id || e.id) != null ? wl + "|" + (e.basic_information && e.basic_information.id || e.id) : "";
      const f = mapEntry(e, wl); if (!f) { bad++; continue }
      if (key && seen.has(key)) { skip++; continue } if (key) seen.add(key);                 /* même disque en plusieurs exemplaires : une seule fiche */
      f.id = "tmp"; let same = false, near = false;
      for (const x of known) { const c = dup.classify(x, f); if (!c) continue; if (c.dup) { same = true; break }
        if (c.reasons.length && c.reasons.every(q => /^année différente/.test(q))) near = true }   /* même album, seule l'année change : probablement déjà là */
      if (same) { skip++; continue }
      f.id = idFor(f, used, mkid); used.add(f.id);
      if (near) { maybe.push(f); continue }                                                   /* non ajouté par défaut, mais proposé */
      known.push({ ...f }); add.push(f) }
    return { add, maybe, skip, bad } };
  const col = part(colEntries, 0), wan = part(wanEntries, 1);
  return { col, wan, noted: col.add.concat(wan.add).filter(f => f.n !== undefined).length } }

/* ---------- lecture de Discogs (lecture seule) ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function fetchAll(username, kind, onPage, isCancelled) {
  const path = "/users/" + encodeURIComponent(username) + (kind === "c" ? "/collection/folders/0/releases" : "/wants"), key = kind === "c" ? "releases" : "wants", out = [];
  let page = 1, pages = 1;
  do { const j = await M().get(path, { per_page: PAGE, page }, 15000, 1), a = j && j[key];
    if (!Array.isArray(a)) throw Object.assign(new Error("réponse inattendue"), { shape: 1 });
    out.push(...a); pages = Math.min(Math.max(Number(j.pagination && j.pagination.pages) || 1, 1), MAXP); if (onPage) onPage(page, pages, out.length);
    page++; if (page <= pages) await sleep(300) } while (page <= pages && !(isCancelled && isCancelled()));
  return out }

/* ---------- enregistrement (comme l'import CSV : copie de secours, écriture groupée, rechargement) ---------- */
async function commit(recs) {
  if (!recs.length) return { ok: true, n: 0 };
  if (!(await snap("avant import Discogs")) && !confirm("ATTENTION : la copie de secours n'a pas pu être créée.\n\nSi tu continues, tu ne pourras PAS revenir en arrière.\n\nImporter quand même ?")) return { ok: false, aborted: true };
  const ok = await putMany(recs.map(f => ({ ...f })));
  await resyncD(); return ok ? { ok: true, n: recs.length } : { ok: false } }

/* ---------- fenêtre d'import ---------- */
let box = null, cancel = false;
const esc2 = s => (typeof esc === "function" ? esc(s) : String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
function shell() {
  if (box) return box;
  box = document.createElement("div"); box.id = "dgv"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Import Discogs");
  box.innerHTML = '<div class="dps"><div class="dph"><b>Import Discogs</b><button type="button" id="dgvx" aria-label="Fermer">✕</button></div><div id="dgvb"></div></div>';
  document.body.appendChild(box); $("dgvx").onclick = close; box.addEventListener("click", e => { if (e.target === box) close() }); return box }
function close() { cancel = true; if (box) box.hidden = true }
const line = f => esc2(f.t) + (f.r ? " — " + esc2(f.r) : "") + (f.y ? " (" + f.y + ")" : "") + (f.s ? " · " + esc2(f.s) : "") + (f.cat ? " · " + esc2(f.cat) : "") + (f.n ? " · ★ " + f.n : "");
async function open() {
  shell(); cancel = false; box.hidden = false; const b = $("dgvb");
  if (!M() || !M().ready()) { b.innerHTML = '<p class="hint">Enregistre d\'abord ton jeton Discogs (Réglages → Recherche de disque).</p>'; return }
  b.innerHTML = '<p class="hint" id="dgvp">Connexion à Discogs…</p><div class="row"><button type="button" id="dgvc">Annuler</button></div>'; $("dgvc").onclick = close;
  const p = t => { const e = $("dgvp"); if (e) e.textContent = t };
  let col, wan, who;
  try {
    who = await M().identity(); if (cancel) return;
    col = await fetchAll(who, "c", (pg, n, k) => p("Ta collection : page " + pg + " sur " + n + " (" + k + " disques lus)…"), () => cancel); if (cancel) return;
    wan = await fetchAll(who, "w", (pg, n, k) => p("Ta wantlist : page " + pg + " sur " + n + " (" + k + " disques lus)…"), () => cancel); if (cancel) return }
  catch (e) { if (!cancel) b.innerHTML = '<p class="hint">Lecture impossible (' + esc2(e && e.shape ? "réponse inattendue de Discogs" : M().msgOf(e)) + '). Rien n\'a été modifié dans ton appli.</p>'; return }
  const pl = plan(col, wan, D, mkid), nm = pl.col.maybe.length + pl.wan.maybe.length, tot = pl.col.add.length + pl.wan.add.length;
  if (!tot && !nm) { b.innerHTML = '<p class="dpok">Rien à ajouter : tout ce qui est sur Discogs (' + col.length + ' en collection, ' + wan.length + ' en wantlist) est déjà dans ton appli.</p>'; return }
  b.innerHTML = '<p class="hint">Compte Discogs : ' + esc2(who) + '. Rien n\'est ajouté tant que tu ne valides pas.</p>' +
    '<label class="dgl"><input type="checkbox" id="dgc1" checked> Collection : <b>' + pl.col.add.length + '</b> à ajouter · ' + pl.col.skip + ' déjà présent' + (pl.col.skip > 1 ? "s" : "") + '</label>' +
    '<label class="dgl"><input type="checkbox" id="dgc2" checked> Wantlist (en souhaits) : <b>' + pl.wan.add.length + '</b> à ajouter · ' + pl.wan.skip + ' déjà présent' + (pl.wan.skip > 1 ? "s" : "") + '</label>' +
    '<label class="dgl"><input type="checkbox" id="dgc3" checked> Reprendre mes notes (' + pl.noted + ' disque' + (pl.noted > 1 ? "s" : "") + ' noté' + (pl.noted > 1 ? "s" : "") + ')</label>' +
    (nm ? '<label class="dgl"><input type="checkbox" id="dgc4"> Les <b>' + nm + '</b> disques déjà là avec une autre année (probablement le même album) : les ajouter quand même</label>' : "") +
    '<details class="dpe"><summary>Voir la liste des disques à ajouter</summary><ul class="dpl">' + pl.col.add.concat(pl.wan.add).sort((x, y) => x.t.localeCompare(y.t, "fr")).slice(0, 400).map(f => "<li>" + line(f) + (f.wl ? " <span class=\"dpw\">souhait</span>" : "") + "</li>").join("") + (tot > 400 ? "<li>… et " + (tot - 400) + " autres</li>" : "") + '</ul></details>' +
    '<div class="row"><button type="button" id="dgvn" style="flex:1">Annuler</button><button type="button" id="dgvg" class="pri" style="flex:2"></button></div><p class="hint" id="dgvm">Une copie de secours est créée juste avant. Pas de pochettes : lance ensuite la « Récupération » des Réglages.</p>';
  const pick = () => { const mx = $("dgc4") && $("dgc4").checked, a = ($("dgc1").checked ? pl.col.add.concat(mx ? pl.col.maybe : []) : []).concat($("dgc2").checked ? pl.wan.add.concat(mx ? pl.wan.maybe : []) : []), keep = $("dgc3").checked; return a.map(f => { const c = { ...f }; if (!keep) delete c.n; return c }) };
  const label = () => { const n = pick().length, g = $("dgvg"); g.textContent = n ? "Importer " + n + " disque" + (n > 1 ? "s" : "") : "Rien de coché"; g.disabled = !n };
  ["dgc1", "dgc2", "dgc3", "dgc4"].forEach(i => { if ($(i)) $(i).onchange = label }); label(); $("dgvn").onclick = close;
  $("dgvg").onclick = async () => {
    const recs = pick(); if (!recs.length) return;
    if (!confirm("Importer " + recs.length + " disque" + (recs.length > 1 ? "s" : "") + " depuis Discogs ?\n\nUne copie de secours est faite avant.")) return;
    $("dgvg").disabled = true; $("dgvm").textContent = "Copie de secours et import en cours…";
    const r = await commit(recs);
    $("dgvm").textContent = r.aborted ? "Import annulé : rien n'a été modifié." : r.ok ? "Import terminé : " + r.n + " disque" + (r.n > 1 ? "s" : "") + " ajouté" + (r.n > 1 ? "s" : "") + ". Copie de secours créée juste avant." : "Import NON enregistré (erreur de stockage) : ta collection est restée telle qu'avant.";
    if (!r.ok) $("dgvg").disabled = false } }
const btn = $("dgi"); if (btn) btn.onclick = open;
window.MTDiscogsImport = { mapEntry, plan, idFor, fetchAll, commit };
})();
