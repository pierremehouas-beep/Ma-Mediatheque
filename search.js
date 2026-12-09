/* ---------- modes de recherche : titre / réalisateur (auteur, artiste) / acteur ---------- */
var sqMode="t",qMode="*",pickSeq=0;
const MODE_R=()=>typ==="m"?"Artiste":typ==="b"?"Auteur":typ==="s"?"Créateur":"Réalisateur";
/* barre de recherche de l'ajout (et des souhaits) : on choisit sur quoi on cherche */
function renderSqm(){const w=$("sqm");if(!w)return;
 const L=[["t",typ==="m"?"Album":"Titre"],["r",MODE_R()]];if(typ==="f"||typ==="s")L.push(["a","Acteur"]);
 if(!L.some(m=>m[0]===sqMode))sqMode="t";
 w.innerHTML="";L.forEach(([k,lab])=>{const b=document.createElement("button");b.type="button";b.textContent=lab;b.setAttribute("aria-pressed",String(k===sqMode));b.onclick=()=>{sqMode=k;renderSqm();$("sc").innerHTML="";msg("");$("sq").focus()};w.append(b)});
 const ph={t:typ==="m"?"Titre de l'album":typ==="b"?"Titre, auteur ou ISBN":"Cherche par titre",
  r:typ==="m"?"Nom de l'artiste (ex. Daft Punk)":typ==="b"?"Nom de l'auteur (ex. Stephen King)":typ==="s"?"Nom du créateur":"Nom du réalisateur (ex. Steven Spielberg)",
  a:"Nom de l'acteur (ex. Tom Hanks)"};
 $("sq").placeholder=ph[sqMode]}
/* barre de recherche de la collection : portée Tout / Titre / Réalisateur / Acteur / Production */
function QMODES(){const r=MODE_R(),p=typ==="m"?"Label":typ==="b"?"Éditeur":"Prod.";
 return[["*","Tout"],["t","Titre"],["r",r==="Réalisateur"?"Réal.":r],...(typ==="f"||typ==="s"?[["a","Acteur"]]:[]),["p",p]]}
function renderQm(){const w=$("qm");if(!w)return;const L=QMODES();if(!L.some(m=>m[0]===qMode))qMode="*";
 w.innerHTML="";L.forEach(([k,lab])=>{const b=document.createElement("button");b.type="button";b.textContent=lab;b.setAttribute("aria-pressed",String(k===qMode));b.onclick=()=>{qMode=k;renderQm();draw()};w.append(b)});
 const cur=L.find(m=>m[0]===qMode);if(qMode!=="*")$("q").placeholder="Rechercher dans « "+cur[1]+" »";
 else $("q").placeholder=typ==="m"?"Album, artiste ou label":typ==="b"?"Titre, auteur ou éditeur":"Titre, réalisateur, acteur ou production"}
function qHay(x){const m=qMode||"*";return sk(m==="t"?x.t:m==="r"?x.r:m==="a"?x.a:m==="p"?x.p:x.t+" "+x.r+" "+x.a+" "+x.p+" "+(x.sg||""))}
/* « déjà chez toi » dans les listes de résultats (films et séries) */
function ownMark(c){if(typ!=="f"&&typ!=="s")return"";const t=sk(c.titre),y=+c.annee||0;if(!t)return"";
 const x=D.find(z=>(z.k||"f")===typ&&sk(z.t)===t&&(!z.y||!y||Math.abs(z.y-y)<=1));return x?(x.wl?"  ★ dans tes souhaits":"  ✓ dans ta collection"):""}
/* choix d'un résultat : si la liste ne donne que le titre (filmographie), on va chercher la fiche complète */
async function pick(c,note){const t=++pickSeq;
 if(c&&c._tmdb){msg("Chargement de la fiche…");c=await hydrate(c);if(t!==pickSeq)return}
 fill(c);$("manual").hidden=false;$("manual").open=true;$("sc").innerHTML="";msg(note)}
async function hydrate(c){try{const S=c._kind==="tv",d=await tget((S?"/tv/":"/movie/")+c._tmdb,{language:"fr-FR",append_to_response:"credits"}),cr=d.credits||{};
 if(!S)return{titre:d.title||c.titre,titreOriginal:d.original_title||"",realisateur:(cr.crew||[]).filter(x=>x.job==="Director").map(x=>x.name).join(", "),duree:d.runtime||"",genre:(d.genres||[]).slice(0,3).map(x=>x.name).join(" / "),annee:(d.release_date||"").slice(0,4)||c.annee,acteurs:(cr.cast||[]).slice(0,5).map(x=>x.name).join(", "),production:(d.production_companies||[]).slice(0,3).map(x=>x.name).join(", ")||"—",affiche:d.poster_path||c.affiche||"",synopsis:d.overview||c.synopsis||"",saga:sagaClean((d.belongs_to_collection||{}).name)};
 const pc=d.production_companies&&d.production_companies.length?d.production_companies:(d.networks||[]),reg=(d.seasons||[]).filter(z=>z.season_number>0).sort((a,b)=>a.season_number-b.season_number);
 const seasonEpisodes=await Promise.all(reg.map(async s=>{try{const sd=await tget("/tv/"+c._tmdb+"/season/"+s.season_number,{language:"fr-FR"});return{season:s.season_number,episodes:(sd.episodes||[]).length}}catch(e){return{season:s.season_number,episodes:s.episode_count||0}}}));
 return{titre:d.name||c.titre,titreOriginal:d.original_name||"",realisateur:(d.created_by||[]).map(x=>x.name).join(", "),duree:(d.episode_run_time||[])[0]||(d.last_episode_to_air||{}).runtime||"",genre:(d.genres||[]).slice(0,3).map(x=>x.name).join(" / "),annee:(d.first_air_date||"").slice(0,4)||c.annee,acteurs:(cr.cast||[]).slice(0,5).map(x=>x.name).join(", "),production:pc.slice(0,3).map(x=>x.name).join(", ")||"—",affiche:d.poster_path||c.affiche||"",synopsis:d.overview||c.synopsis||"",saisons:d.number_of_seasons||"",episodes:d.number_of_episodes||"",seasonEpisodes}}
 catch(e){return c}}
/* crédits TMDB -> liste de films/séries : réalisateur = vrais crédits de réalisation (pas producteur, scénariste…), acteur = rôles (sans « soi-même » ni archives) */
function filmoFrom(cr,role,S){const dt=v=>(S?v.first_air_date:v.release_date)||"";
 const src=role==="a"?(cr.cast||[]).filter(v=>!/\b(self|himself|herself|themselves|archive footage)\b/i.test(v.character||"")&&!(v.genre_ids||[]).some(g=>g===10767||g===10763||g===10764)):(cr.crew||[]).filter(v=>S?(v.job==="Director"||v.job==="Creator"):v.job==="Director");
 const seen=new Set(),out=[];
 src.forEach(v=>{if(!v||seen.has(v.id)||!dt(v))return;seen.add(v.id);out.push(v)});
 out.sort((a,b)=>dt(b).localeCompare(dt(a)));
 return out.slice(0,300).map(v=>({titre:v.title||v.name||"?",titreOriginal:v.original_title||v.original_name||"",annee:dt(v).slice(0,4),realisateur:"",acteurs:"",genre:"",affiche:v.poster_path||"",synopsis:v.overview||"",_tmdb:v.id,_kind:S?"tv":"movie"}))}
async function findPerson(q,role){const my=++fseq,S=typ==="s",ms2=t=>{if(my===fseq)msg(t)},who=role==="a"?"acteur":S?"créateur":"réalisateur";
 $("sc").innerHTML="";
 if(!tkey()){ms2("La recherche par "+who+" utilise TMDB : ajoute ta clé gratuite dans Réglages → Recherche de film.");return}
 ms2("Recherche de la personne…");
 let people;try{people=(await tget("/search/person",{query:q,language:"fr-FR",include_adult:"false"})).results||[]}catch(e){ms2("Recherche impossible ("+netMsg(e)+") : réessaie dans un instant.");return}
 if(my!==fseq)return;
 const cand=people.map(z=>({z,s:tmScore(q,[z.name])})).filter(o=>o.s>=60).sort((a,b)=>(b.z.popularity||0)-(a.z.popularity||0)).map(o=>o.z);
 if(!cand.length){ms2("Aucune personne trouvée pour « "+q+" ». Vérifie l'orthographe, ou cherche par titre.");return}
 const go=async p=>{if(my!==fseq)return;$("sc").innerHTML="";ms2("Filmographie de "+p.name+"…");
  let cr;try{cr=await tget("/person/"+p.id+(S?"/tv_credits":"/movie_credits"),{language:"fr-FR"})}catch(e){ms2("Recherche impossible ("+netMsg(e)+") : réessaie dans un instant.");return}
  if(my!==fseq)return;
  const list=filmoFrom(cr,role,S);
  if(!list.length){ms2(p.name+" n'a aucun "+(S?"programme":"film")+" comme "+who+" dans TMDB. Essaie "+(role==="a"?MODE_R():"Acteur")+".");return}
  show(list,"TMDB",p.name+" : "+list.length+(S?" séries":" films")+" ("+(role==="a"?"en tant qu'acteur":S?"en tant que créateur ou réalisateur":"en tant que réalisateur")+"), du plus récent au plus ancien. Touche celui à ajouter :")};
 const top=cand[0],sec=cand[1];
 if(!sec||(top.popularity||0)>=2*(sec.popularity||0)){await go(top);return}
 ms2("Plusieurs personnes correspondent, touche la bonne :");
 cand.slice(0,6).forEach(p=>{const b=document.createElement("button");b.className="cd";const kf=(p.known_for||[]).map(k=>k.title||k.name).filter(Boolean).slice(0,2).join(", ");
  b.textContent=p.name+(p.known_for_department?" · "+p.known_for_department:"")+(kf?" · "+kf:"");b.onclick=()=>go(p);$("sc").append(b)})}
/* musique : discographie complète d'un artiste (albums et EP) */
async function findArtist(q){const my=++fseq,ms2=t=>{if(my===fseq)msg(t)};$("sc").innerHTML="";ms2("Recherche de l’artiste…");
 try{const ar=await mbget("https://musicbrainz.org/ws/2/artist/?query="+encodeURIComponent(q)+"&fmt=json&limit=5"),list=ar.artists||[],artist=list.find(z=>sk(z.name)===sk(q))||list[0];
  if(!artist){ms2("Aucun artiste trouvé pour « "+q+" ».");return}
  const rg=await mbget("https://musicbrainz.org/ws/2/release-group/?artist="+artist.id+"&type="+encodeURIComponent("album|ep")+"&fmt=json&limit=100");
  if(my!==fseq)return;
  const works=(rg["release-groups"]||[]).slice().sort((a,b)=>String(b["first-release-date"]||"").localeCompare(String(a["first-release-date"]||""))).map(v=>({titre:v.title,annee:(v["first-release-date"]||"").slice(0,4),realisateur:artist.name,genre:(v.tags||[]).slice(0,3).map(z=>z.name).join(" / "),affiche:"mb:"+v.id,synopsis:"",support:"CD"}));
  if(!works.length){ms2("Aucun album trouvé pour "+artist.name+".");return}
  show(works,"MusicBrainz","Albums et EP de "+artist.name+" ("+works.length+"), du plus récent au plus ancien. Touche celui à ajouter :")}
 catch(e){ms2("Recherche impossible ("+netMsg(e)+") : réessaie dans un instant.")}}
/* livres : tous les livres d'un auteur (Google Livres + Open Library) */
async function findAuthor(q){const my=++fseq,A=q.replace(/"/g," ").replace(/\s+/g," ").trim();$("sc").innerHTML="";msg("Recherche des livres de l’auteur…");
 const rs=await Promise.allSettled([gbSearch('inauthor:"'+A+'"',40),olSearch("author="+encodeURIComponent(A),60)]);
 if(my!==fseq)return;
 if(rs[0].status==="rejected"&&rs[1].status==="rejected"){msg("Recherche impossible ("+netMsg(rs[0].reason)+") : réessaie dans un instant.");return}
 const ta=sk(A).split(" ").filter(Boolean),ok=x=>{const w=sk(x.realisateur).split(" ");return ta.every(t=>w.includes(t))};
 const all=dedupBooks([].concat(rs[0].status==="fulfilled"?rs[0].value:[],rs[1].status==="fulfilled"?rs[1].value:[]).filter(ok));
 all.sort((a,b)=>(+a.annee||9999)-(+b.annee||9999)||sk(a.titre).localeCompare(sk(b.titre)));
 if(!all.length){msg("Aucun livre trouvé pour « "+A+" ». Vérifie l'orthographe, ou cherche par titre.");return}
 show(all.slice(0,80),"Google Livres / Open Library","Livres de "+A+" ("+Math.min(all.length,80)+"), du plus ancien au plus récent. Touche celui à ajouter :")}
/* aiguillage du bouton « Chercher » */
async function findMode(q){const digits=/^[\d\s-]{8,17}[\dXx]?$/.test(q);
 if(sqMode==="t"||digits){await find(q);return}
 if(typ==="m"){await findArtist(q);return}
 if(typ==="b"){await findAuthor(q);return}
 await findPerson(q,sqMode)}
async function find(q,y,au){const my=++fseq,ms2=t=>{if(my===fseq)msg(t)},sh2=(a,s)=>{if(my===fseq)show(a,s)};
 if(typ==="f"||typ==="s"){const r=splitYear(q,y);q=r[0];y=r[1]}
 if(typ==="b"||typ==="m"){au=String(au||"").trim();if(!au){const m=q.split(/\s+[·|—]\s+/);if(m.length===2&&m[0].trim()&&m[1].trim()){q=m[0].trim();au=m[1].trim()}}}
 if(typ==="b"){await findBook(q,au);return}
 if(typ==="m"&&/^[\d\s-]{8,16}$/.test(q)&&ean(q.replace(/\D/g,""))){await lookupBC(q);return}
 if(typ==="m"&&/^[\d\s-]{8,16}$/.test(q)&&ean(q.replace(/\D/g,""))){lookupBC(q);return}
 ms2("Recherche en cours…");$("sc").innerHTML="";
 if(typ==="m"){let a=[],er=null;try{a=await mbz(q,y,au)}catch(e){er=e}
  if(!a.length&&window.MTDiscogs&&MTDiscogs.ready()){try{a=await MTDiscogs.search((au?au+" ":"")+q)}catch(e){er=er||e}}   /* Discogs prend le relais (optionnel, avec jeton) */
  if(!a.length&&er){ms2("Recherche impossible ("+netMsg(er)+") : remplis la fiche à la main.");return}sh2(a,a.length&&a[0]._dg?"Discogs":"MusicBrainz");return}
 let a=[],src="",te=null;
 if(tkey()){try{a=await(typ==="s"?tmdbTv:tmdb)(q,y);src="TMDB"}catch(e){a=[];te=e}}
 if(!a.length){try{a=await wiki(q,y,typ==="s"?"s":"f");src="Wikidata"}catch(e){ms2("Recherche impossible ("+netMsg(e)+") : remplis la fiche à la main.");return}}
 sh2(a,src);
 if(te&&my===fseq)$("sm").textContent+=" (TMDB indisponible : "+netMsg(te)+")"}
/* Scan photo : Gemini ne renvoie que le titre (1 petit appel), la fiche vient de TMDB/Wikidata */
async function scan(blob){const k=localStorage.getItem(KEY);if(!k){await ocrScan(blob);return}
 msg("Lecture de la jaquette…");$("sc").innerHTML="";
 try{const mod=localStorage.getItem(MOD)||DEF_MOD,txt=typ==="b"?"Voici la photo d'une couverture de livre ou de BD. Lis le titre, en général le texte le plus grand (sans le nom de l'auteur, la collection, les bandeaux ni les citations) et le nom de l'auteur (prénom et nom). Réponds uniquement en JSON : {\"titre\":\"titre du livre\",\"artiste\":\"auteur\",\"annee\":0,\"support\":\"Roman, BD, Manga, Comics, Jeunesse ou Essai si évident, sinon vide\"}":typ==="m"?"Voici la photo d'une pochette d'album (vinyle, CD ou K7). Lis le titre de l'album, en général le texte le plus grand (sans le nom de l'artiste ni les mentions techniques) et le nom de l'artiste. Réponds uniquement en JSON : {\"titre\":\"titre de l'album\",\"artiste\":\"artiste\",\"annee\":année si visible sinon 0,\"support\":\"Vinyle, CD ou K7 si visible, sinon vide\"}":"Voici la photo d'une jaquette de DVD ou Blu-ray. Le titre est en général le texte le plus grand ou le plus visible : ignore les noms d'acteurs et de réalisateur, les slogans, critiques, récompenses, logos de studios et mentions techniques. Si le texte est ambigu, aide-toi aussi du visuel de l'affiche pour reconnaître le film ou la série, et donne son titre officiel en français. Réponds uniquement en JSON : {\"titre\":\"titre lu sur la jaquette\",\"annee\":année si visible sinon 0,\"support\":\"DVD ou Blu-ray si visible, sinon vide\"}";
  const r=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(mod)+":generateContent?key="+encodeURIComponent(k),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{inline_data:{mime_type:"image/jpeg",data:await b64(blob)}},{text:txt+CODEQ}]}],generationConfig:{responseMimeType:"application/json",temperature:0,maxOutputTokens:1024}}),signal:AbortSignal.timeout?AbortSignal.timeout(45000):undefined});
  if(!r.ok){let d="";try{const e=await r.json();d=(e.error&&e.error.message)||""}catch(_){}
   msg((r.status===429?"Quota Google épuisé":"Erreur Google ("+r.status+")")+" : lecture locale de la photo à la place…");await ocrScan(blob);return}
  const j=await r.json(),c=(j.candidates||[])[0];
  let t=c?((c.content||{}).parts||[]).filter(p=>!p.thought).map(p=>p.text||"").join("").replace(/```json|```/g,"").trim():"",o;
  try{o=JSON.parse(t)}catch(_){const i=t.indexOf("{"),e=t.lastIndexOf("}");try{o=JSON.parse(t.slice(i,e+1))}catch(__){o=null}}
  if(Array.isArray(o))o=o[0];
  if(o&&o.code){const cc=String(o.code).replace(/\D/g,"");if(ean(cc)&&await lookupBC(cc))return}
  if(!o||!o.titre){await ocrScan(blob);return}
  const au=(typ==="m"||typ==="b")?String(o.artiste||"").trim():"",ti=String(o.titre).trim();$("sq").value=ti+(au?" · "+au:"");await find(ti,typ==="m"||typ==="b"?"":(parseInt(o.annee,10)||""),au);
  if(SUP.includes(o.support))$("fS").value=o.support}
 catch(e){if(!navigator.onLine){msg("Pas de connexion : remplis la fiche à la main.");return}
  if(e&&(e.name==="TimeoutError"||e.name==="AbortError"||e.name==="TypeError")){msg("Google n'a pas répondu : lecture locale de la photo…");await ocrScan(blob)}else msg("Échec : "+((e&&e.message)||e))}}
const CODEQ=' Si un code-barres (EAN ou ISBN, 8 à 13 chiffres) est visible avec ses chiffres, ajoute aussi le champ "code" (chiffres seulement), sinon "".';
async function bitmapOf(file,max){const u=URL.createObjectURL(file);try{const im=new Image();await new Promise((a,b)=>{im.onload=a;im.onerror=b;im.src=u});const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);return c}finally{URL.revokeObjectURL(u)}}
/* code-barres lisible sur la photo (dos de la boîte) = édition exacte ; BarcodeDetector si dispo, sinon ZXing */
async function readBarcodeImg(file){try{const base=await bitmapOf(file,2000);
 for(const rot of [0,90]){let cv=base;if(rot){cv=document.createElement("canvas");cv.width=base.height;cv.height=base.width;const x=cv.getContext("2d");x.translate(cv.width/2,cv.height/2);x.rotate(Math.PI/2);x.drawImage(base,-base.width/2,-base.height/2)}
  if("BarcodeDetector"in window){try{const d=new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e"]}),h=(await d.detect(cv)).map(z=>z.rawValue).find(ean);if(h)return h}catch(e){}}
  try{await loadZX();const Z=window.ZXing,h=new Map(),rd=new Z.MultiFormatReader();h.set(Z.DecodeHintType.POSSIBLE_FORMATS,[Z.BarcodeFormat.EAN_13,Z.BarcodeFormat.EAN_8,Z.BarcodeFormat.UPC_A,Z.BarcodeFormat.UPC_E]);h.set(Z.DecodeHintType.TRY_HARDER,true);rd.setHints(h);
   const t=rd.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText();if(ean(t))return t}catch(e){}}}catch(e){}return""}
/* lecture locale du texte de la photo (Tesseract, gratuit, sans compte, tourne sur l'appareil) */
const loadTess=()=>window.Tesseract?Promise.resolve():new Promise((a,b)=>{const e=document.createElement("script");e.src="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";e.integrity="sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F";e.crossOrigin="anonymous";e.onload=a;e.onerror=b;document.head.append(e)});
function ocrLines(d){const bad=/^(blu[ -]?ray|dvd|4k|uhd|hd|ultra hd|disc|disque|collector|edition|édition|version|steelbook|import|vf|vostfr|stereo|dolby|dts|cd|lp|vinyl|vinyle|nouveau|new)$/i,
 cl=v=>String(v||"").replace(/[^\p{L}\p{N}'’:!&.,\- ]/gu," ").replace(/\s+/g," ").trim(),
 ok=v=>{const n=(v.match(/\p{L}/gu)||[]).length;return v.length>=3&&n>=3&&n/v.length>=.6&&!bad.test(v)&&!/^(un film de|a film by|avec|starring|réalisé|d'après|présenté)\b|oscars?|césars?|festival|©|www\.|https?:/i.test(v)};
 let ls=(d.lines||[]).map(l=>({s:cl(l.text),h:l.bbox?l.bbox.y1-l.bbox.y0:0,y:l.bbox?l.bbox.y0:0,c:l.confidence||0})).filter(l=>ok(l.s)&&l.c>=35);
 if(!ls.length)ls=String(d.text||"").split(/\r?\n/).map(v=>({s:cl(v),h:0,y:0,c:50})).filter(l=>ok(l.s));
 ls.sort((a,b)=>(b.h*b.h*b.c||b.s.length)-(a.h*a.h*a.c||a.s.length));
 const out=[],a=ls[0];if(a&&a.h){const b=ls.slice(1).find(z=>Math.abs(z.h-a.h)<=a.h*.3&&Math.abs(z.y-a.y)<=a.h*2.2);if(b)out.push(a.y<=b.y?a.s+" "+b.s:b.s+" "+a.s)}
 ls.forEach(l=>out.push(l.s));return[...new Set(out)].slice(0,5)}
async function ocrScan(blob){msg("Lecture locale de la photo (gratuite, sans compte)… la 1ʳᵉ fois, quelques Mo à télécharger.");$("sc").innerHTML="";$("ocrl").innerHTML="";
 try{await loadTess();
  const r=await window.Tesseract.recognize(blob,"fra+eng",{logger:m=>{if(m&&m.status==="recognizing text")msg("Lecture du texte… "+Math.round((m.progress||0)*100)+" %")}}),d=(r&&r.data)||{},L=ocrLines(d);
  if(!L.length){msg("Aucun texte lisible sur la photo : rapproche-toi, évite les reflets, ou tape le titre.");return}
  $("sq").value=L[0];await find(L[0],"");
  if(typ==="f"||typ==="s"){const T=d.text||"",su=/4k|ultra ?hd/i.test(T)?"4K UHD":/blu[ -]?ray/i.test(T)?"Blu-ray":/dvd/i.test(T)?"DVD":"";if(su&&SUP.includes(su))$("fS").value=su}
  if(L.length>1){const o=$("ocrl");o.innerHTML='<div class="hint">Lu sur la photo. Ce n\'est pas le bon titre ? Essaie une autre ligne :</div>';L.slice(1).forEach(v=>{const b=document.createElement("button");b.className="cd";b.textContent=v;b.onclick=()=>{$("sq").value=v;$("sc").innerHTML="";find(v,"")};o.append(b)})}}
 catch(e){msg("Lecture locale impossible ("+(navigator.onLine?"module indisponible":"pas de connexion")+") : tape le titre dans la recherche.")}}
const b64=b=>new Promise((a,r)=>{const f=new FileReader();f.onload=()=>a(String(f.result).split(",")[1]);f.onerror=r;f.readAsDataURL(b)});
async function shrink(file){const u=URL.createObjectURL(file);const im=new Image();await new Promise((a,b)=>{im.onload=a;im.onerror=b;im.src=u});
 const k=Math.min(1,1280/Math.max(im.width,im.height));const c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
 c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);return new Promise(r=>c.toBlob(r,"image/jpeg",.82))}
$("add").onclick=()=>{if(view==="h"||view==="s"||view==="t"||view==="r")setView("c");editingId=null;cur={};coverUI(true);$("fO").value="";$("synS").textContent="";$("ad").querySelector("h2").textContent=view==="w"?"Ajouter un souhait":"Ajouter un film";$("fok").textContent=view==="w"?"+ Ajouter à mes souhaits":"+ Ajouter à ma collection";$("manual").open=false;$("manual").hidden=false;$("cam").hidden=view==="w";$("bcr").hidden=(typ==="f"||typ==="s");$("sq").placeholder=view==="w"?(typ==="b"?"Titre ou auteur":"Titre, réalisateur, artiste ou acteur"):typ==="b"?"Titre, auteur ou ISBN":"Cherche par titre";$("ad").querySelector("h2").textContent=view==="w"?"Ajouter un souhait":typ==="m"?"Ajouter un album":typ==="b"?"Ajouter un livre":typ==="s"?"Ajouter une série":"Ajouter un film";$("fR").placeholder=typ==="s"?"Créateur":typ==="m"?"Artiste":typ==="b"?"Auteur":"Réalisateur";$("fD").placeholder=typ==="s"?"Durée d'un épisode (min)":typ==="b"?"Nombre de pages":"Durée (min)";$("fok").textContent=view==="w"?"+ Ajouter à mes souhaits":"+ Ajouter à ma collection";$("ad").hidden=false;msg("");$("sc").innerHTML="";$("ocrl").innerHTML="";ownN=null;setTimeout(ownUI,0);["fT","fR","fY","fD","fG","fA","fP","fSg","fNs","fNe","sq"].forEach(i=>$(i).value="");["fMc","fMp","fMe","fMx","fMv"].forEach(i=>{const e=$(i);if(e)e.value=""});$("fS").selectedIndex=0};
$("ax").onclick=()=>{sagaMenu(false);$("ad").hidden=true;$("manual").open=false;editingId=null;$("fok").textContent="+ Ajouter à ma collection";$("ad").querySelector("h2").textContent="Ajouter un film"};
$("cam").onclick=()=>$("ph").click();
$("pen").onclick=()=>{$("manual").open=!$("manual").open;if($("manual").open)$("manual").scrollIntoView({block:"nearest",behavior:"smooth"})};
$("ph").onchange=async()=>{const f=$("ph").files[0];$("ph").value="";if(!f)return;
 try{$("sc").innerHTML="";$("ocrl").innerHTML="";const vid=typ==="f"||typ==="s";msg(vid?"Lecture de la jaquette…":"Recherche d'un code-barres sur la photo…");const code=vid?null:await readBarcodeImg(f);
  if(code){msg("Code-barres lu : "+code+" — recherche de l'édition exacte…");if(await lookupBC(code))return}
  const b=await shrink(f);await scan(b)}catch(e){msg("Photo illisible : réessaie ou cherche par titre.")}};
{const _add=$("add").onclick;$("add").onclick=function(){const r=_add.apply(this,arguments);sqMode="t";renderSqm();return r}}
$("sb").onclick=()=>{const q=$("sq").value.trim();if(q)findMode(q)};
$("sq").onkeydown=e=>{if(e.key==="Enter")$("sb").click()};
document.querySelectorAll(".clear-wrap input").forEach(i=>{const sync=()=>i.parentElement.classList.toggle("has-value",!!i.value);i.addEventListener("input",sync);sync()});
document.querySelectorAll("[data-clear]").forEach(b=>b.onclick=()=>{const i=$(b.dataset.clear);i.value="";i.dispatchEvent(new Event("input",{bubbles:true}));i.focus()});
["q","fr","fa","sdir","sact"].forEach(id=>{const el=$(id);if(!el)return;const wrap=document.createElement("span");wrap.className="clear-wrap";el.parentNode.insertBefore(wrap,el);wrap.append(el);const b=document.createElement("button");b.type="button";b.className="clear-search";b.textContent="×";b.setAttribute("aria-label","Effacer");b.onclick=()=>{el.value="";el.dispatchEvent(new Event("input",{bubbles:true}));el.focus()};wrap.append(b);const sync=()=>wrap.classList.toggle("has-value",!!el.value);el.addEventListener("input",sync);sync()});
$("fok").onclick=async()=>{if(view==="w"&&!$("manual").open){$("manual").open=true;return}const t=$("fT").value.trim();if(!t){msg("Il faut au moins un titre.");return}
 const n=v=>{const k=parseInt(v,10);return k>0?k:""};
 const y=n($("fY").value),id=editingId||mkid(typ==="m"||typ==="b"?t+" · "+$("fR").value.trim():t,y)+(typ==="s"?"|s":typ==="m"?"|m":typ==="b"?"|b":"");
 if(!editingId&&D.some(x=>x.id===id)){msg("Ce titre est déjà dans ta collection.");return}
 const nk=q=>sk(String(q).replace(/\s*[,(]\s*(le|la|les|l'|l’|un|une|the)\s*\)?\s*$/i,"")),isS=typ==="s";
 const dup=editingId?null:D.find(x=>(x.k||"f")===typ&&nk(x.t)===nk(t)&&((typ!=="m"&&typ!=="b")||key(x.r)===key($("fR").value))&&(!x.y||!y||Math.abs(x.y-y)<=1));
 if(dup&&!confirm("« "+dup.t+(dup.y?" ("+dup.y+")":"")+" » est déjà "+(dup.wl?"dans tes souhaits":"dans ta collection")+". L'ajouter quand même ?"))return;
 const old=editingId?D.find(x=>x.id===editingId):null;
 const f={...(old||{}),id,t,r:$("fR").value.trim(),y,d:n($("fD").value),g:$("fG").value.trim(),a:$("fA").value.trim(),s:$("fS").value,p:$("fP").value.trim(),v:old?undefined:1};if(!old)f.da=Date.now();if(typ==="m"){const g=i=>{const e=$(i);return e?String(e.value||"").trim():""};f.cat=g("fMc")||undefined;f.pay=g("fMp")||undefined;f.etat=g("fMe")||undefined;f.pp=nuM(g("fMx"));f.vl=nuM(g("fMv"))}if(typ==="s"){f.k="s";const a=n($("fNs").value),b=n($("fNe").value);if(a)f.ns=a;if(b)f.ne=b;if(cur.seasonEpisodes){f.seasonEpisodes=cur.seasonEpisodes;f.episodesTotal=cur.seasonEpisodes.reduce((sum,z)=>sum+z.episodes,0);const selected=[...$("seasonPick").querySelectorAll('input[type="checkbox"]:checked')].map(z=>+z.value);f.seasonsOwned=selected;f.ns=cur.seasonEpisodes.length;f.ne=cur.seasonEpisodes.reduce((sum,z)=>sum+(selected.includes(z.season)?z.episodes:0),0);f.ownedSeasons=selected.length;f.ownedEpisodes=f.ne;}else{const n2=f.ns||0;if(ownN!==null)f.ownedSeasons=n2?Math.min(ownN,n2):ownN;else if(f.ownedSeasons!==undefined&&n2)f.ownedSeasons=Math.min(f.ownedSeasons,n2)}}if(typ==="m")f.k="m";if(typ==="b")f.k="b";if(view==="w")f.wl=1;if(cur.pi)f.pi=cur.pi;else delete f.pi;if(cur.isbn)f.isbn=cur.isbn;{const sgv=$("fSg").value.trim();if(sgv)f.sg=sagaCanon(sgv);else if(old&&old.sg!==undefined)f.sg="";else delete f.sg}{const o=$("fO").value.trim();if(o)f.ov=o;else delete f.ov}
 if(!(await put(f))){msg("Enregistrement impossible (erreur de stockage) : rien n'a été modifié. Ta saisie est toujours là.");return}
 {const o2=D.find(x=>x.id===f.id);if(o2){for(const q of Object.keys(o2))if(!(q in f))delete o2[q];Object.assign(o2,f)}else D.push(f)}editingId=null;lists();$("ad").hidden=true;$("manual").open=false;$("fok").textContent="+ Ajouter à ma collection";$("ad").querySelector("h2").textContent="Ajouter un film";qMode="*";renderQm();$("q").value=t;draw();const c=card(id);if(c)c.classList.add("open")};
