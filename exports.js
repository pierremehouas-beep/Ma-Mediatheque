/* My Mediatheque — exports : PDF léger par type de média (ou liste de souhaits) et liste de souhaits à envoyer en texte.
   Le PDF est fabriqué ici, sans bibliothèque ni image : texte seul, polices standard (Helvetica), compressé quand le navigateur sait le faire.
   Ordre de grandeur : 500 fiches = environ 15 pages et quelques dizaines de ko. Rien n'est envoyé sur Internet : tout se passe sur ton appareil. */
(() => {
"use strict";
const $ = id => document.getElementById(id);
/* largeurs des caractères Helvetica / Helvetica-Gras (codes 32 à 255, en millièmes de corps) */
const W1 = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,278,222,556,333,1000,556,556,333,1000,667,333,1000,278,611,278,278,222,222,333,333,350,556,1000,333,1000,500,333,944,278,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500], W2 = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,278,278,556,500,1000,556,556,333,1000,667,333,1000,278,611,278,278,278,278,500,500,350,556,1000,333,1000,556,333,944,278,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];
const CP = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F };

/* texte -> octets Windows-1252 (accents français compris) ; ce que la police ne sait pas écrire devient « ? » plutôt que de casser le PDF */
function enc(s) {
  const o = []; let q = false;   /* q : le caractère précédent était déjà illisible (une suite d'idéogrammes ne donne qu'un seul « ? ») */
  for (const ch of String(s == null ? "" : s)) {
    const c = ch.codePointAt(0);
    if ((c >= 32 && c < 127) || (c >= 160 && c < 256)) { o.push(c); q = false }
    else if (CP[c]) { o.push(CP[c]); q = false }
    else if (c === 9 || c === 10 || c === 13) o.push(32);
    else if (c < 32 || c === 127 || (c >= 0x200B && c <= 0x200F) || c === 0xFEFF || (c >= 0x0300 && c <= 0x036F)) continue;
    else { const d = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), c2 = d.codePointAt(0); if (d.length === 1 && c2 >= 32 && c2 < 127) { o.push(c2); q = false } else if (!q) { o.push(63); q = true } } }
  return o }
const wid = (b, size, bold) => { const T = bold ? W2 : W1; let w = 0; for (const c of b) w += T[(c >= 32 && c <= 255 ? c : 32) - 32]; return w * size / 1000 };
function fit(s, maxW, size, bold) {
  let b = enc(s).filter((c, i, a) => !(c === 32 && (i === 0 || a[i - 1] === 32)));
  if (wid(b, size, bold) <= maxW) return b;
  while (b.length && wid(b.concat([0x85]), size, bold) > maxW) b.pop();
  while (b.length && b[b.length - 1] === 32) b.pop();
  return b.concat([0x85]) }
const lit = b => "(" + b.map(c => c === 40 ? "\\(" : c === 41 ? "\\)" : c === 92 ? "\\\\" : c < 32 || c > 126 ? "\\" + ("00" + c.toString(8)).slice(-3) : String.fromCharCode(c)).join("") + ")";
const n2 = v => (Math.round(v * 100) / 100).toString();

/* ---------- mise en page ---------- */
const PW = 595, PH = 842, ML = 36, MR = 36, MT = 44, MB = 40, CW = PW - ML - MR, RH = 13.4, FS = 8.2;
function layout(spec) {
  const pages = []; let ops = [], y = PH - MT;
  const newPage = () => { pages.push(ops); ops = []; y = PH - MT };
  const text = (b, x, yy, size, bold, gray) => ops.push("BT " + (gray === undefined ? "0.1" : gray) + " g /" + (bold ? "F2" : "F1") + " " + size + " Tf " + n2(x) + " " + n2(yy) + " Td " + lit(b) + " Tj ET");
  /* titre */
  text(enc(spec.title), ML, y - 14, 20, true, 0.08); y -= 22;
  text(enc(spec.subtitle || ""), ML, y - 8, 9, false, 0.4); y -= 14;
  ops.push("0.80 G 0.7 w " + ML + " " + n2(y) + " m " + (PW - MR) + " " + n2(y) + " l S"); y -= 14;
  for (const sec of spec.sections) {
    const cols = sec.cols; let x0 = ML; const xs = cols.map(c => { const x = x0; x0 += c.w; return x });
    const head = () => { text(enc(sec.heading), ML, y - 11, 12, true, 0.1); y -= 20;
      cols.forEach((c, i) => { const b = fit(c.label.toUpperCase(), c.w - 6, 6.8, true); text(b, c.align === "r" ? xs[i] + c.w - 4 - wid(b, 6.8, true) : xs[i] + 3, y - 8, 6.8, true, 0.45) });
      y -= 12; ops.push("0.75 G 0.5 w " + ML + " " + n2(y) + " m " + (PW - MR) + " " + n2(y) + " l S"); y -= 2 };
    if (y - 20 - 12 - 3 * RH < MB) newPage(); head();
    sec.rows.forEach((r, ri) => {
      if (y - RH < MB) { newPage(); head() }
      if (ri % 2 === 0) ops.push("0.955 g " + ML + " " + n2(y - RH) + " " + CW + " " + n2(RH) + " re f");
      cols.forEach((c, i) => { const b = fit(r[i], c.w - 6, FS, i === 0 && sec.boldFirst); if (!b.length) return;
        text(b, c.align === "r" ? xs[i] + c.w - 4 - wid(b, FS, false) : xs[i] + 3, y - RH + 3.9, FS, i === 0 && sec.boldFirst, i === 0 ? 0.08 : 0.3) });
      y -= RH });
    y -= 12;
    for (const l of sec.notes || []) { if (y - 12 < MB) newPage(); text(enc(l), ML + 3, y - 9, 8.4, false, 0.25); y -= 13 }
    y -= 6 }
  pages.push(ops);
  const N = pages.length;
  return pages.map((p, i) => { const t = enc((spec.footer || "My Mediatheque") + " · page " + (i + 1) + " / " + N), b = t;
    return p.concat(["BT 0.5 g /F1 7.5 Tf " + n2(PW / 2 - wid(b, 7.5, false) / 2) + " 22 Td " + lit(b) + " Tj ET"]).join("\n") }) }

/* ---------- assemblage du fichier PDF ---------- */
const ascii = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u };
async function buildPdf(spec, opt) {
  const o = opt || {}, streams = layout(spec), def = o.deflate !== undefined ? o.deflate : (typeof CompressionStream === "function" ? async u8 => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer()) : null);
  const parts = [], offs = []; let len = 0; const push = u => { parts.push(u); len += u.length };
  const obj = (n, body) => { offs[n] = len; push(ascii(n + " 0 obj\n" + body + "\nendobj\n")) };
  push(Uint8Array.from([37, 80, 68, 70, 45, 49, 46, 52, 10, 37, 0xE2, 0xE3, 0xCF, 0xD3, 10]));
  const np = streams.length, firstPage = 6, kids = streams.map((_, i) => (firstPage + 2 * i) + " 0 R").join(" ");
  const d = o.date instanceof Date ? o.date : new Date(), p2 = v => ("0" + v).slice(-2), cd = "D:" + d.getUTCFullYear() + p2(d.getUTCMonth() + 1) + p2(d.getUTCDate()) + p2(d.getUTCHours()) + p2(d.getUTCMinutes()) + p2(d.getUTCSeconds()) + "Z";
  const ti = "FEFF" + [...String(spec.title || "")].map(ch => ("0000" + ch.charCodeAt(0).toString(16)).slice(-4)).join("").toUpperCase();
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Count " + np + " /Kids [" + kids + "] >>");
  obj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  obj(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  obj(5, "<< /Title <" + ti + "> /Producer (My Mediatheque) /CreationDate (" + cd + ") >>");
  for (let i = 0; i < np; i++) {
    const pn = firstPage + 2 * i, cn = pn + 1; let data = ascii(streams[i]), filt = "";
    if (def) { try { const z = await def(data); if (z && z.length < data.length) { data = z; filt = " /Filter /FlateDecode" } } catch (e) { /* PDF non compressé : toujours valide */ } }
    obj(pn, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PW + " " + PH + "] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + cn + " 0 R >>");
    offs[cn] = len; push(ascii(cn + " 0 obj\n<< /Length " + data.length + filt + " >>\nstream\n")); push(data); push(ascii("\nendstream\nendobj\n")) }
  const total = firstPage + 2 * np, xr = len;
  let x = "xref\n0 " + total + "\n0000000000 65535 f \n"; for (let i = 1; i < total; i++) x += ("0000000000" + offs[i]).slice(-10) + " 00000 n \n";
  push(ascii(x + "trailer\n<< /Size " + total + " /Root 1 0 R /Info 5 0 R >>\nstartxref\n" + xr + "\n%%EOF\n"));
  const out = new Uint8Array(len); let p = 0; for (const u of parts) { out.set(u, p); p += u.length } return out }

/* ---------- contenu : colonnes et lignes par type de média ---------- */
const NAMES = { f: ["Films", "film"], s: ["Séries", "série"], m: ["Musique", "disque"], b: ["Livres", "livre"] };
const cmpN = (a, b) => a.localeCompare(b, "fr", { numeric: true });   /* « Rocky 2 » avant « Rocky 10 » */
const nk = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^(le |la |les |l'|l’|un |une |the |a |an )/, "").replace(/[^a-z0-9]+/g, " ").trim();
const ownN = x => Array.isArray(x.seasonsOwned) ? x.seasonsOwned.length : (x.ownedSeasons !== undefined ? x.ownedSeasons : (x.ns || 0));
const note = x => x.n === undefined || x.n === null ? "" : String(x.n).replace(".", ",") + "/5";
const money = v => typeof v === "number" && isFinite(v) ? String(Math.round(v * 100) / 100).replace(".", ",") + " €" : "";
function cols(k, items) {
  const hasV = k === "m" && items.some(x => typeof x.vl === "number" && x.vl > 0);
  const L = {
    f: [["Titre", 215], ["Réalisateur", 140], ["Année", 40], ["Support", 80], ["Note", 48, "r"]],
    s: [["Titre", 181], ["Créateur", 105], ["Année", 34], ["Support", 58], ["Saisons", 55], ["Vues", 50], ["Note", 40, "r"]],
    m: [["Titre", 165 + (hasV ? 0 : 47)], ["Artiste", 115], ["Année", 34], ["Support", 52], ["Réf.", 70], ...(hasV ? [["Valeur", 47, "r"]] : []), ["Note", 40, "r"]],
    b: [["Titre", 190], ["Auteur", 125], ["Année", 34], ["Éditeur", 105], ["Pages", 35, "r"], ["Note", 34, "r"]],
    w: [["Titre", 200], ["Artiste / réalisateur / auteur", 140], ["Année", 36], ["Support", 70], ["Type", 77]] }[k];
  return L.map(a => ({ label: a[0], w: a[1], align: a[2] || "l" })) }
function row(k, x, hasV) {
  const y = x.y || "", t = x.t || "";
  if (k === "f") return [t, x.r, y, x.s, note(x)];
  if (k === "s") { const o = ownN(x); return [t, x.r, y, x.s, o ? o + "/" + (x.ns || o) : "", o ? (x.sw || 0) + "/" + o : "", note(x)] }
  if (k === "m") return hasV ? [t, x.r, y, x.s, x.cat, money(x.vl), note(x)] : [t, x.r, y, x.s, x.cat, note(x)];
  if (k === "b") return [t, x.r, y, x.p, x.d, note(x)];
  return [t, x.r, y, x.s, NAMES[x.k || "f"][0]] }
const sortBy = (k, a) => a.slice().sort((p, q) => (k === "m" || k === "b") ? cmpN(nk(p.r), nk(q.r)) || (p.y || 0) - (q.y || 0) || cmpN(nk(p.t), nk(q.t))
  : k === "w" ? ((p.k || "f") < (q.k || "f") ? -1 : (p.k || "f") > (q.k || "f") ? 1 : 0) || cmpN(nk(p.t), nk(q.t)) : cmpN(nk(p.t), nk(q.t)));
const frDate = d => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const plural = (n, w) => n + " " + w + (n > 1 ? "s" : "");
/* kind : "f" | "s" | "m" | "b" | "all" (collection, hors souhaits) | "w" (souhaits, tous médias) */
function spec(kind, D, now) {
  const d = now || new Date(), own = D.filter(x => !x.wl), items = {};
  const sec = (k, list, heading, cl) => { const hasV = k === "m" && list.some(x => typeof x.vl === "number" && x.vl > 0), s = { heading, cols: cols(cl || k, list), rows: sortBy(cl || k, list).map(x => row(cl || k, x, hasV)), boldFirst: true, notes: [] };
    if (k === "m" && hasV) { const tot = list.reduce((a, x) => a + (typeof x.vl === "number" && x.vl > 0 ? x.vl : 0), 0); s.notes.push("Valeur totale renseignée (champ « valeur estimée » des fiches) : " + money(tot)) } return s };
  if (kind === "w") { const list = D.filter(x => x.wl); return { title: "Ma liste de souhaits", subtitle: plural(list.length, "titre") + " · " + frDate(d), footer: "Ma liste de souhaits", sections: list.length ? [sec("w", list, "Souhaits (" + list.length + ")", "w")] : [] } }
  const ks = kind === "all" ? ["f", "s", "m", "b"] : [kind], sections = []; let tot = 0;
  for (const k of ks) { const list = own.filter(x => (x.k || "f") === k); if (!list.length) continue; tot += list.length; sections.push(sec(k, list, NAMES[k][0] + " (" + list.length + ")")) }
  return { title: "Ma médiathèque", subtitle: (kind === "all" ? "Toute la collection" : NAMES[kind][0]) + " · " + plural(tot, "fiche") + " · " + frDate(d), footer: "My Mediatheque", sections } }

/* ---------- liste de souhaits à envoyer (texte) ---------- */
function wishText(D, now) {
  const list = D.filter(x => x.wl), d = now || new Date(); if (!list.length) return "";
  const out = ["Ma liste de souhaits (" + frDate(d) + ")", ""];
  for (const k of ["f", "s", "m", "b"]) { const a = sortBy(k === "m" || k === "b" ? k : "f", list.filter(x => (x.k || "f") === k)); if (!a.length) continue;
    out.push(NAMES[k][0].toUpperCase());
    for (const x of a) out.push("• " + (k === "m" ? [x.r, x.t].filter(Boolean).join(" — ") : k === "b" ? [x.t, x.r].filter(Boolean).join(" — ") : x.t) + (x.y ? " (" + x.y + ")" : "") + (x.s ? " · " + x.s : ""));
    out.push("") }
  return out.join("\n").trim() }

/* ---------- envoi du fichier (feuille de partage sur téléphone, sinon téléchargement) ---------- */
async function outFile(name, bytes) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  try { const file = new File([blob], name, { type: "application/pdf" }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return true } } catch (e) { if (e && e.name === "AbortError") return false }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true }
async function shareText(text) {
  try { if (navigator.share) { await navigator.share({ title: "Ma liste de souhaits", text }); return "shared" } } catch (e) { if (e && e.name === "AbortError") return "cancel" }
  try { await navigator.clipboard.writeText(text); return "copied" } catch (e) { return "fail" } }

function wire() {
  const sel = $("xpt"), go = $("xpb"), wish = $("xpw"), st = $("xps"); if (!go || !st) return;
  const say = t => { st.textContent = t };
  go.onclick = async () => {
    const kind = sel ? sel.value : "all", sp = spec(kind, D);
    if (!sp.sections.length) { say(kind === "w" ? "Ta liste de souhaits est vide." : "Rien à exporter dans cette catégorie."); return }
    go.disabled = true; say("Création du PDF…");
    try { const bytes = await buildPdf(sp), name = "mediatheque-" + (kind === "all" ? "collection" : kind === "w" ? "souhaits" : NAMES[kind][0].toLowerCase()) + "-" + new Date().toISOString().slice(0, 10) + ".pdf";
      const ok = await outFile(name, bytes); say(ok ? "PDF prêt (" + Math.max(1, Math.round(bytes.length / 1024)) + " ko) : " + name : "Partage annulé.") }
    catch (e) { say("Impossible de créer le PDF sur cet appareil : " + (e && e.message ? e.message : "erreur inconnue")) }
    go.disabled = false };
  if (wish) wish.onclick = async () => {
    const t = wishText(D); if (!t) { say("Ta liste de souhaits est vide."); return }
    const r = await shareText(t); say(r === "shared" ? "Liste partagée." : r === "copied" ? "Liste copiée : colle-la dans un message." : r === "cancel" ? "Partage annulé." : "Impossible de partager ou copier ici : utilise plutôt le PDF des souhaits.") } }
if (typeof document !== "undefined" && document.getElementById) wire();
window.MTExport = { buildPdf, spec, wishText, layout, enc, fit, wid, cols, row };
})();
