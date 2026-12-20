/* My Mediatheque — Discogs pour la « Récupération » de la musique (OPTIONNEL : il faut le jeton Discogs des Réglages ; sans jeton ce fichier ne fait RIEN).
   Pour un album qui manque de liste des titres, d'année ou de style :
   1. on retrouve le disque dans TA collection / wantlist Discogs (lue une seule fois par récupération : 100 disques par requête) — c'est le bon pressage ;
   2. sinon, recherche Discogs par artiste et titre ;
   3. on lit la fiche du disque : liste des titres (par face ou par disque), année, style, code-barres (le code-barres aide ensuite MusicBrainz à trouver la pochette).
   Rien n'est jamais écrasé (les champs déjà remplis sont gardés) et aucune image Discogs n'est enregistrée : les pochettes viennent de Cover Art Archive. */
(() => {
"use strict";
const W = typeof window !== "undefined" ? window : globalThis;
const DG = () => W.MTDiscogs, IMP = () => W.MTDiscogsImport;

/* ---------- ressemblance (pur, testé) ---------- */
const norm = s => String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/^(the|le|la|les|l|un|une) /, "").trim();
function sim(a, b) {
  const A = norm(a), B = norm(b); if (!A || !B) return 0; if (A === B) return 100;
  const ta = A.split(" "), tb = B.split(" "), c = ta.filter(t => tb.includes(t)).length;
  let s = c / Math.max(ta.length, tb.length) * 80;
  if ((" " + B + " ").includes(" " + A + " ") || (" " + A + " ").includes(" " + B + " ")) s = Math.max(s, 80);
  return s }
const yr = v => { const n = parseInt(v, 10); return n > 1800 && n < 2200 ? n : 0 };
/* meilleur candidat pour une fiche : { id, t, r, y, cat, s } ; null si rien de assez proche (mieux vaut rien qu'un mauvais disque) */
function pick(f, list) {
  let best = null, bs = -1;
  for (const e of Array.isArray(list) ? list : []) {
    if (!e || !e.id) continue;
    const ts = sim(f.t, e.t), as = f.r ? sim(f.r, e.r) : 60;
    if (ts < 80 || as < 60) continue;
    let s = ts + as * .5;
    const fy = yr(f.y), ey = yr(e.y); if (fy && ey) s += fy === ey ? 20 : Math.abs(fy - ey) === 1 ? 5 : -10;
    if (f.cat && e.cat && norm(f.cat) === norm(e.cat)) s += 30;
    if (f.s && e.s && f.s === e.s) s += 10;
    if (s > bs) { bs = s; best = e } }
  return best }

/* ---------- index de ta collection Discogs (une seule lecture par récupération) ---------- */
let idx = null, idxP = null, off = false;
const reset = () => { idx = null; idxP = null; off = false };
const ready = () => !off && !!(DG() && DG().ready());
function indexOf(entries) {
  return (Array.isArray(entries) ? entries : []).map(e => {
    const bi = e && e.basic_information; if (!bi || !bi.id) return null;
    const m = IMP() && IMP().mapEntry(e, 0); if (!m) return null;
    return { id: bi.id, t: m.t, r: m.r, y: m.y, cat: m.cat || "", s: m.s || "" } }).filter(Boolean) }
async function loadIndex() {
  if (idx) return idx; if (idxP) return idxP;
  idxP = (async () => {
    const out = [];
    try {
      const who = await DG().identity();
      for (const kind of ["c", "w"]) {                                                          /* collection puis wantlist : si l'une manque, l'autre sert quand même */
        try { out.push(...indexOf(await IMP().fetchAll(who, kind))) } catch (e) { if (e && (e.status === 401 || e.status === 403)) { off = true; break } } } }
    catch (e) { if (e && (e.status === 401 || e.status === 403)) off = true }                   /* collection illisible : on cherchera disque par disque */
    idx = out; return idx })();
  return idxP }

/* ---------- appels Discogs : au plus une requête par seconde (limite : 60 par minute) ---------- */
let last = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function slot() { const w = last + 1100 - Date.now(); if (w > 0) await sleep(w); last = Date.now() }
async function searchId(f) {
  await slot();
  const j = await DG().get("/database/search", f.r ? { release_title: f.t, artist: f.r, type: "release", per_page: 10 } : { q: f.t, type: "release", per_page: 10 });
  const list = DG()._mapAll(j).map(m => ({ id: m._dg, t: m.titre, r: m.realisateur, y: m.annee, cat: m.cat, s: m.support }));
  return pick(f, list) }

/* ---------- lecture d'un disque (pur, testé) ---------- */
function parse(rel) {
  rel = rel || {};
  const sty = [...new Set([...(Array.isArray(rel.styles) ? rel.styles : []), ...(Array.isArray(rel.genres) ? rel.genres : [])].map(v => String(v).trim()).filter(Boolean))].slice(0, 3);
  const bc = [...new Set((Array.isArray(rel.identifiers) ? rel.identifiers : []).filter(x => x && /barcode/i.test(x.type || "")).map(x => String(x.value || "").replace(/\D/g, "")).filter(v => v.length >= 8 && v.length <= 14))];
  return { ov: DG()._tracks(rel.tracklist), y: yr(rel.year) || "", g: sty.join(" / "), bc } }

/* fiche -> { ov, y, g, bc } ou null (disque introuvable sur Discogs) */
async function info(f) {
  if (!ready()) return null;
  let e = pick(f, await loadIndex());
  if (!e && !off) e = await searchId(f);
  if (!e) return null;
  await slot();
  return parse(await DG().get("/releases/" + Number(e.id), {}, 12000, 1)) }
/* une erreur d'identification (jeton refusé) coupe Discogs pour le reste de la récupération ; les autres (réseau, saturation) laissent MusicBrainz prendre le relais */
const fail = e => { if (e && (e.status === 401 || e.status === 403)) off = true };

W.MTDiscogsFill = { ready, info, fail, reset, _pick: pick, _sim: sim, _norm: norm, _indexOf: indexOf, _parse: parse };
if (typeof module !== "undefined" && module.exports) module.exports = W.MTDiscogsFill;
})();
