/*
  Relais code-barres pour My Mediatheque (Cloudflare Worker)
  Rôle : l'appli appelle CE relais, le relais appelle UPCitemdb (côté serveur,
  donc sans blocage CORS) et renvoie la réponse à l'appli avec les bons en-têtes.

  Appels :
    GET /?ping=1          -> {"ok":true}  (sert au bouton « Tester » des Réglages, ne consomme pas de quota)
    GET /?upc=3344428034467 -> réponse d'UPCitemdb telle quelle ({code,total,items:[...]})

  Codes HTTP renvoyés : 200 trouvé ou absent (items vide), 400 code invalide,
  429 quota atteint, 502 UPCitemdb injoignable.
*/

// Pour verrouiller le relais à ton site, remplace "*" par ton adresse GitHub Pages
// SANS chemin, par exemple : "https://monpseudo.github.io"
const ALLOWED_ORIGIN = "*";

const UPC_API = "https://api.upcitemdb.com/prod/trial/lookup";

function corsHeaders(request) {
  const h = {
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
  const origin = request.headers.get("Origin") || "";
  if (ALLOWED_ORIGIN === "*") h["Access-Control-Allow-Origin"] = "*";
  else if (origin === ALLOWED_ORIGIN) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

function reply(body, status, request) {
  return new Response(JSON.stringify(body), {
    status,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, corsHeaders(request)),
  });
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
    if (request.method !== "GET") return reply({ error: "method_not_allowed" }, 405, request);

    const url = new URL(request.url);
    if (url.searchParams.has("ping")) return reply({ ok: true, relay: "mmt-codebarres" }, 200, request);

    const upc = (url.searchParams.get("upc") || "").replace(/\D/g, "");
    if (!/^\d{8,14}$/.test(upc)) return reply({ error: "invalid_upc" }, 400, request);

    let r;
    try {
      r = await fetch(UPC_API + "?upc=" + upc, { headers: { Accept: "application/json" } });
    } catch (e) {
      return reply({ error: "upstream_unreachable" }, 502, request);
    }

    if (r.status === 429) return reply({ error: "quota", code: "EXCEED_LIMIT" }, 429, request);
    if (r.status === 404) return reply({ code: "NOT_FOUND", total: 0, items: [] }, 200, request);
    if (r.status === 400) return reply({ error: "invalid_upc" }, 400, request);

    let data;
    try { data = await r.json(); } catch (e) { return reply({ error: "upstream_bad_response" }, 502, request); }
    if (!r.ok) return reply({ error: "upstream_error", status: r.status }, 502, request);
    if (!Array.isArray(data.items)) data.items = [];
    return reply(data, 200, request);
  },
};
