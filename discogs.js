/* My Mediatheque — Discogs (OPTIONNEL, musique seulement).
   Tant qu'aucun jeton Discogs n'est enregistré, ce fichier ne fait RIEN : aucune requête, aucun changement de comportement.
   Avec un jeton personnel (gratuit, stocké sur l'appareil uniquement) :
   - code-barres musique : Discogs est interrogé d'abord, MusicBrainz reste le plan B ;
   - recherche par titre : Discogs prend le relais quand MusicBrainz ne trouve rien, et un bouton « Chercher aussi sur Discogs » s'ajoute à la liste ;
   - une fois un pressage choisi : n° de catalogue, pays, label, liste des titres (par face) ; le prix le plus bas actuellement en vente est AFFICHÉ à titre indicatif, jamais enregistré tout seul.
   Aucune image Discogs n'est enregistrée (la pochette reste gérée par MusicBrainz / ton image perso). Aucun nouveau champ n'est ajouté aux fiches. */
(() => {
"use strict";
const API = "https://api.discogs.com", TKEY = "mt_discogs_token", FORM = /^[A-Za-z0-9]{20,80}$/;
const $ = id => document.getElementById(id);
const tok = () => { try { return (localStorage.getItem(TKEY) || "").trim() } catch (e) { return "" } };
const ready = () => FORM.test(tok());
const url = (path, params) => { const u = new URL(API + path); for (const k of Object.keys(params || {})) u.searchParams.set(k, String(params[k])); u.searchParams.set("token", tok()); return u.toString() };
const get = (path, params, ms, tries) => fj(url(path, params), undefined, ms || 12000, tries === undefined ? 1 : tries);   /* fj : délai maximal + une relance (app.js) */

function msgOf(e) {
  return typeof navigator !== "undefined" && navigator.onLine === false ? "pas de connexion"
    : e && e.status === 401 ? "jeton Discogs refusé, vérifie-le dans les réglages"
    : e && e.status === 403 ? "accès refusé par Discogs"
    : e && e.status === 404 ? "introuvable sur Discogs"
    : e && e.status === 429 ? "Discogs est saturé (limite de 60 requêtes par minute), réessaie dans une minute"
    : e && e.timeout ? "Discogs répond trop lentement" : "Discogs indisponible" }

/* ---------- transformation des réponses (fonctions pures, testées) ---------- */
const clean = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
const noNum = s => clean(s).replace(/\s*\(\d+\)$/, "");              /* « Artiste (2) » : numéro d'homonyme de Discogs */
function support(fm) {
  const a = (Array.isArray(fm) ? fm : [fm]).map(v => typeof v === "string" ? v : (v && v.name) || "").join(" ").toLowerCase();
  return /\bvinyl\b|\blp\b|\b(7|10|12)"/.test(a) ? "Vinyle" : /cassette/.test(a) ? "K7" : /\b(cd|cdr|sacd|hdcd)\b/.test(a) ? "CD" : /\bfile\b|mp3|flac|aac|wav/.test(a) ? "MP3" : "" }
function map(r) {
  if (!r || !r.id || typeof r.title !== "string" || (r.type && r.type !== "release")) return null;
  const raw = clean(r.title), i = raw.indexOf(" - "), artist = i > 0 ? noNum(raw.slice(0, i)) : "", titre = noNum(i > 0 ? raw.slice(i + 3) : raw);
  if (!titre) return null;
  const sty = [...(Array.isArray(r.style) ? r.style : []), ...(Array.isArray(r.genre) ? r.genre : [])].map(clean).filter(Boolean);
  const cat = clean(Array.isArray(r.catno) ? r.catno[0] : r.catno), pays = clean(r.country), fmt = Array.isArray(r.format) ? r.format.map(clean).filter(Boolean) : [];
  const lab = Array.isArray(r.label) ? r.label : [];
  return { titre, realisateur: artist, annee: /^\d{4}$/.test(String(r.year)) ? String(r.year) : "", genre: [...new Set(sty)].slice(0, 3).join(" / "), affiche: "", support: support(fmt),
    production: noNum(lab[0]), duree: "", acteurs: "", synopsis: "", cat: cat === "none" ? "" : cat, pays, detail: [pays, cat === "none" ? "" : cat, fmt.slice(0, 3).join(" ")].filter(Boolean).join(" · "), _dg: Number(r.id) } }
const mapAll = j => (Array.isArray(j && j.results) ? j.results : []).map(map).filter(Boolean).slice(0, 8);

/* liste des titres : par face (A, B…) pour vinyles et K7, par disque (1-, 2-…) pour les CD ; sinon une simple liste */
function tracks(tl) {
  const rows = [];
  const add = (p, t) => { t = clean(t); if (t) rows.push({ p: clean(p), t }) };
  for (const x of Array.isArray(tl) ? tl : []) { if (!x || x.type_ === "heading") continue;
    if (Array.isArray(x.sub_tracks) && x.sub_tracks.length) x.sub_tracks.forEach(s => s && add(s.position || x.position, s.title)); else add(x.position, x.title) }
  const grp = p => { const m = /^([A-Za-z])\d*/.exec(p); if (m) return "Face " + m[1].toUpperCase(); const d = /^(\d+)\s*[-.]\s*\d+/.exec(p); return d ? "Disque " + d[1] : "" };
  const groups = [...new Set(rows.map(r => grp(r.p)))].filter(Boolean);
  if (groups.length < 2 || rows.some(r => !grp(r.p))) return rows.map(r => r.t).join("\n");
  return groups.map(g => "## " + g + "\n" + rows.filter(r => grp(r.p) === g).map(r => r.t).join("\n")).join("\n") }

const eur = (v, cur) => v.toFixed(2).replace(".", ",") + (cur && cur !== "EUR" ? " " + cur : " €");
/* fourchette selon l'état du disque : Discogs ne publie le prix de vente le plus HAUT nulle part ; la suggestion par état (Poor → Mint) est la meilleure estimation disponible.
   Elle n'existe que pour les comptes dont les réglages vendeur sont remplis : sinon rien n'est affiché. */
function range(sg) {
  if (!sg || typeof sg !== "object") return null; const v = []; let cur = "";
  for (const k of Object.keys(sg)) { const e = sg[k], x = e && typeof e === "object" ? Number(e.value) : NaN; if (isFinite(x) && x > 0) { v.push(x); cur = cur || (e.currency || "") } }
  return v.length >= 2 ? { min: Math.min(...v), max: Math.max(...v), currency: cur || "EUR" } : null }
function price(st, sg) {
  const lp = st && st.lowest_price, v = lp && typeof lp === "object" ? Number(lp.value) : Number(lp), n = Number(st && st.num_for_sale) || 0, r = range(sg), o = [];
  if (isFinite(v) && v > 0 && n) o.push("Prix le plus bas en vente sur Discogs : " + eur(v, lp && lp.currency) + " (" + n + " offre" + (n > 1 ? "s" : "") + ").");
  if (r && r.max > r.min) o.push("Estimation selon l'état : de " + eur(r.min, r.currency) + " à " + eur(r.max, r.currency) + ".");
  return o.length ? o.join(" ") + " À titre indicatif." : "" }

/* ---------- appels réseau ---------- */
async function byBarcode(codes) {
  if (!ready()) return [];
  for (const c of [...new Set((codes || []).map(v => String(v).replace(/\D/g, "")).filter(Boolean))]) {
    const a = mapAll(await get("/database/search", { barcode: c, type: "release", per_page: 10 })); if (a.length) return a }
  return [] }
async function search(q) {
  q = clean(q); if (!ready() || !q) return [];
  return mapAll(await get("/database/search", { q, type: "release", per_page: 12 })) }
async function release(id) {
  id = Number(id); if (!ready() || !Number.isInteger(id) || id <= 0) return { tracks: "", price: "" };
  const d = await get("/releases/" + id, {}, 12000, 1);
  const [st, sg] = await Promise.all([get("/marketplace/stats/" + id, { curr_abbr: "EUR" }, 8000, 0).catch(() => null), get("/marketplace/price_suggestions/" + id, {}, 8000, 0).catch(() => null)]);   /* facultatifs */
  let p = ""; try { p = price(st, sg) } catch (e) { p = "" }
  return { tracks: tracks(d && d.tracklist), price: p } }

/* ---------- Réglages : jeton personnel ---------- */
function wire() {
  const i = $("dgk"), b = $("dgs"), r = $("dgr"), s = $("dgst"); if (!i || !b || !s) return;
  const state = () => { s.textContent = ready() ? "Jeton enregistré sur cet appareil : Discogs est utilisé pour les disques." : "Pas de jeton : Discogs n'est pas utilisé."; if (r) r.hidden = !ready() };
  b.onclick = async () => {
    const v = i.value.trim(); if (!v) { s.textContent = "Colle d'abord ton jeton."; return }
    if (!FORM.test(v)) { s.textContent = "Ce jeton n'a pas la bonne forme (lettres et chiffres seulement, sans espace)."; return }
    const old = tok();
    try { localStorage.setItem(TKEY, v) } catch (e) { s.textContent = "Impossible d'enregistrer sur cet appareil."; return }
    i.value = ""; s.textContent = "Vérification…"; if (r) r.hidden = false;
    try { const j = await fj(url("/oauth/identity"), undefined, 10000, 0); s.textContent = "Jeton valide : connecté comme " + clean(j && j.username || "?") + "." }
    catch (e) {
      if (e && e.status === 401) { try { old ? localStorage.setItem(TKEY, old) : localStorage.removeItem(TKEY) } catch (x) {} s.textContent = "Jeton refusé par Discogs : il n'a pas été gardé."; if (r) r.hidden = !ready() }
      else s.textContent = "Jeton enregistré, mais Discogs n'a pas pu être joint (" + msgOf(e) + ") : réessaie plus tard." } };
  if (r) r.onclick = () => { if (!confirm("Retirer le jeton Discogs de cet appareil ?")) return; try { localStorage.removeItem(TKEY) } catch (e) {} state() };
  state() }
if (typeof document !== "undefined" && document.getElementById) wire();

async function identity() { const j = await get("/oauth/identity", {}, 10000, 0), u = clean(j && j.username); if (!u) throw Object.assign(new Error("identité"), { shape: 1 }); return u }
window.MTDiscogs = { ready, byBarcode, search, release, msgOf, get, identity, _map: map, _mapAll: mapAll, _tracks: tracks, _price: price, _range: range, _support: support, _url: url };
})();
