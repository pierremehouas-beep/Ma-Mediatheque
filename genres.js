/* My Mediatheque — genres à cocher (plusieurs à la fois) dans les filtres de la Collection et dans « Tire-moi un film ».
   Même principe que les durées et les décennies : la liste déroulante d'origine (#g et #sgn) reste en coulisses comme source des genres,
   et un bouton ouvre la liste à cocher. Un film passe le filtre s'il a AU MOINS UN des genres cochés (on élargit, on ne restreint pas). */
(() => {
"use strict";
const $ = id => document.getElementById(id);
if (!$("gnb") || !$("sgnb")) return;
const W = [
  { sel: "g", btn: "gnb", list: "gnl", set: () => gnSet, after: () => draw() },
  { sel: "sgn", btn: "sgnb", list: "sgnl", set: () => sgnSet, after: () => {} }
];
const word = () => (typeof typ !== "undefined" && typ === "m") ? "styles" : "genres";
/* combien de titres de la collection ont chaque genre (liste du rayon en cours, souhaits exclus) */
const counts = () => { const c = new Map(); D.filter(x => isT(x) && !x.wl).forEach(x => String(x.g || "").split(" / ").filter(Boolean).forEach(g => c.set(g, (c.get(g) || 0) + 1))); return c };
function label(w) {
  const sel = $(w.sel), set = w.set(), first = sel.options[0] ? sel.options[0].text : "Tous les genres";
  return (set.size ? (set.size === 1 ? [...set][0] : set.size + " " + word()) : first) + " ▾" }
function refresh(w) {
  const b = $(w.btn), sel = $(w.sel), set = w.set(); if (!b || !sel) return;
  const valid = [...sel.options].slice(1).map(o => o.value);
  [...set].forEach(g => { if (!valid.includes(g)) set.delete(g) });          /* un genre qui n'existe plus dans ce rayon est décoché */
  b.textContent = label(w); b.classList.toggle("on", set.size > 0);
  const l = $(w.list); if (l && !l.hidden) fill(w) }
function fill(w) {
  const l = $(w.list), set = w.set(), cnt = counts(); l.innerHTML = "";
  [...$(w.sel).options].slice(1).forEach(o => {
    const lb = document.createElement("label"), c = document.createElement("input"), n = document.createElement("span");
    lb.className = "ddi"; c.type = "checkbox"; c.checked = set.has(o.value);
    n.className = "gnc"; n.textContent = cnt.get(o.value) || 0;
    c.onchange = () => { c.checked ? set.add(o.value) : set.delete(o.value); refresh(w); w.after() };
    lb.append(c, document.createTextNode(" " + o.text), n); l.append(lb) });
  const z = document.createElement("button"); z.type = "button"; z.className = "z0"; z.textContent = "Tout décocher";
  z.onclick = () => { set.clear(); refresh(w); w.after() }; l.append(z) }
W.forEach(w => { $(w.btn).onclick = () => {
  const l = $(w.list);
  if (l.hidden) { document.querySelectorAll(".ddl").forEach(p => p.hidden = true); fill(w); l.hidden = false } else l.hidden = true } });
window.genRefresh = () => W.forEach(refresh);
window.genRefresh();
})();
