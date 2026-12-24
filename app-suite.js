/* image de fiche qui ne charge pas : on la retire (remplace l'ancien onerror="this.remove()" en ligne, incompatible avec une CSP stricte) */
document.addEventListener("error",e=>{const t=e.target;if(t&&t.tagName==="IMG"&&t.hasAttribute("data-rm"))t.remove()},true);
/* ---------- démarrage ---------- */
(async()=>{
 try{db=await openDB()}catch(e){db=null;$("n").textContent="Stockage indisponible";const s=$("sgs");if(s)s.textContent="Attention : le navigateur ne permet pas d’ouvrir le stockage. Les modifications ne pourront pas être sauvegardées. Essaie un navigateur récent en HTTPS."}
 try{D=(await idb("readonly",s=>s.getAll()))||[]}catch(e){D=[];$("n").textContent="Erreur de stockage — données non chargées";alert("Impossible de lire ta collection. Ne vide pas les données du navigateur : vérifie le navigateur ou restaure une sauvegarde.")}
 try{const bad=clean(D);if(bad.length){let ok=0;const sn=((await sdb("readonly",z=>z.getAll()))||[]).sort((p,q)=>p.id-q.id).map(x=>{try{return new Map(JSON.parse(x.data).map(f=>[f.id,f]))}catch(e){return new Map()}});
  bad.forEach(f=>{for(const m of sn){const o=m.get(f.id);if(o&&typeof o.n==="number"&&o.n>=0&&o.n<=5){f.n=o.n;ok++;break}}});
  quiet=1;await putMany(bad);quiet=0;alert("Réparation des notes : "+ok+" notes retrouvées sur "+bad.length+" abîmées."+(ok<bad.length?" Les autres sont à refaire, ou réimporte ton dernier CSV (réglages).":""))}}catch(e){quiet=0}
 try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
 lists();draw();try{let ids;try{ids=(await sdb("readonly",z=>z.getAllKeys()))||[]}catch(e){ids=((await sdb("readonly",z=>z.getAll()))||[]).map(z=>z.id)}   /* clés seules : léger. Repli sur l'ancienne lecture si le navigateur ne sait pas */
  if(D.length&&(!ids.length||Date.now()-Math.max(...ids)>864e5))setTimeout(()=>snap("auto"),6000)}catch(e){}})();   /* copie automatique différée de 6 s : elle ne concurrence plus l'affichage au lancement */

/* ---------- installation (Android / PC) : le bouton n'apparaît que si le navigateur la propose ---------- */
let ipr=null;
/* accordéon « Installer / Partager » : visible seulement s'il a quelque chose à montrer (installation possible, ou bouton Partager de l'administrateur) */
window.acpSync=()=>{const p=$("acP"),i=$("instr");if(!p)return;const sh=!!$("shw");p.hidden=!(sh||(i&&!i.hidden));const m=p.querySelector("summary");if(m)m.textContent=sh?"📤 Partager":"📲 Installer l'appli"};
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();ipr=e;const b=$("instr");if(b)b.hidden=false;acpSync()});
window.addEventListener("appinstalled",()=>{ipr=null;const b=$("instr");if(b)b.hidden=true;acpSync()});
{const b=$("inst");if(b)b.onclick=async()=>{if(!ipr)return;try{ipr.prompt();await ipr.userChoice}catch(e){}ipr=null;$("instr").hidden=true;acpSync()}}
if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
const APP_VER="v105";   /* même numéro que le cache de sw.js (my-mediatheque-v92) : affiché en bas des Réglages pour savoir quelle version tourne */
{const c=document.querySelector("p.cr");if(c)c.textContent+=" · version "+APP_VER}

/* ---------- valeur de la collection (musique) ---------- */
function valueHTML(C){if(typ!=="m")return"";const P=C.filter(x=>x.pp!=null),V=C.filter(x=>x.vl!=null);if(!P.length&&!V.length)return"";
 const sp=P.reduce((t,x)=>t+x.pp,0),sv=V.reduce((t,x)=>t+x.vl,0),top=V.slice().sort((p,q)=>q.vl-p.vl).slice(0,3),pl=n=>n+" disque"+(n>1?"s":"");
 return"<h3>Valeur de la collection</h3>"+(P.length?'<p class="m">Payé : <b>'+eur(sp)+'</b> · '+pl(P.length)+'</p>':"")+(V.length?'<p class="m">Valeur estimée : <b>'+eur(sv)+'</b> · '+pl(V.length)+'</p>':"")+(P.length&&V.length&&P.length===V.length?'<p class="m">Écart : <b>'+(sv-sp>=0?"+":"−")+eur(Math.abs(sv-sp))+'</b></p>':"")+top.map(x=>'<p class="m">'+esc(x.t)+' · <b>'+eur(x.vl)+'</b></p>').join("")}
/* ---------- derniers ajouts (stats) ---------- */
function recentHTML(C){const a=C.slice().sort((p,q)=>dAdd(q)-dAdd(p));if(!a.length)return"";const m=a.filter(x=>Date.now()-dAdd(x)<2592e6).length;return"<h3>Derniers ajouts</h3><p class=\"m\">"+m+" ajouté"+(m>1?"s":"")+" ces 30 derniers jours</p>"+a.slice(0,5).map(x=>`<p class="m">${esc(x.t)} · <b>${new Date(dAdd(x)).toLocaleDateString("fr-FR")}</b></p>`).join("")}
/* ---------- jaquette / pochette / couverture : changer, effacer ou ajouter sa propre image ---------- */
function coverUI(reset){const w=$("covW");if(!w)return;{const m=$("covM");if(m)m.hidden=true}if(reset&&$("covS"))$("covS").textContent="";w.className="covw"+(typ==="m"?" sq":"");w.textContent="";
 if(cur&&cur.pi){const im=document.createElement("img");im.alt="";im.src=pimg(cur.pi,"w342");im.onerror=()=>{im.style.visibility="hidden"};w.append(im);
  const x=document.createElement("button");x.type="button";x.className="covx";x.textContent="×";x.setAttribute("aria-label","Effacer l'image");x.onclick=()=>{cur.pi="";coverUI();$("covS").textContent="Image effacée : elle sera retirée à l'enregistrement."};w.append(x)}
 else{const b=document.createElement("button");b.type="button";b.className="covp";b.textContent="+";b.setAttribute("aria-label","Ajouter une image");b.setAttribute("aria-haspopup","true");b.setAttribute("aria-expanded","false");b.onclick=e=>{e.stopPropagation();const m=$("covM");m.hidden=!m.hidden;b.setAttribute("aria-expanded",String(!m.hidden))};w.append(b)}}
async function coverFromBlob(b){const s=$("covS");if(!b||!/^image\//.test(b.type||"")){s.textContent="Ce n'est pas une image.";return}
 try{s.textContent="Traitement de l'image…";let bm;try{bm=await createImageBitmap(b)}catch(e){bm=await new Promise((res,rej)=>{const u=URL.createObjectURL(b),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);res(i)};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error("img"))};i.src=u})}
  const W=bm.width||bm.naturalWidth,H=bm.height||bm.naturalHeight;if(!W||!H)throw new Error("size");const k=Math.min(1,480/Math.max(W,H)),cv=document.createElement("canvas");cv.width=Math.max(1,Math.round(W*k));cv.height=Math.max(1,Math.round(H*k));
  const c=cv.getContext("2d");c.fillStyle="#fff";c.fillRect(0,0,cv.width,cv.height);c.drawImage(bm,0,0,cv.width,cv.height);
  const url=cv.toDataURL("image/jpeg",0.8);if(!/^data:image\/jpeg;base64,/.test(url)||url.length>150000)throw new Error("big");
  cur.pi=url;coverUI();s.textContent="Image ajoutée : elle sera enregistrée avec la fiche."}catch(e){s.textContent="Image illisible ou trop lourde : essaie une autre image."}}
{const i=$("covI");if(i)i.onchange=()=>{const f=i.files[0];i.value="";if(f)coverFromBlob(f)}}
{const f=$("covF");if(f)f.onclick=()=>{$("covM").hidden=true;$("covI").click()}}
{const b=$("covP");if(b&&!(navigator.clipboard&&navigator.clipboard.read))b.hidden=true;if(b)b.onclick=async()=>{const s=$("covS");$("covM").hidden=true;try{if(!navigator.clipboard||!navigator.clipboard.read)throw 0;const its=await navigator.clipboard.read();for(const it of its){const t=it.types.find(x=>x.startsWith("image/"));if(t){await coverFromBlob(await it.getType(t));return}}s.textContent="Aucune image dans le presse-papiers : copie d'abord une image."}catch(e){s.textContent="Collage impossible ici : utilise « Choisir une image » (ou Ctrl+V sur PC)."}}}
document.addEventListener("click",e=>{const m=$("covM");if(m&&!m.hidden&&!(e.target.closest&&e.target.closest("#covM,.covp")))m.hidden=true});
document.addEventListener("paste",e=>{if($("ad").hidden||!$("manual").open)return;const it=[...((e.clipboardData&&e.clipboardData.items)||[])].find(z=>z.type&&z.type.startsWith("image/"));if(!it)return;const f=it.getAsFile();if(f){e.preventDefault();coverFromBlob(f)}});
/* ---------- saisons possédées : compteur + / − quand on n'a pas le détail des saisons ---------- */
function ownUI(){const w=$("ownS");if(!w)return;const has=cur&&cur.seasonEpisodes&&cur.seasonEpisodes.length,ns=parseInt($("fNs").value,10)||0,show=typ==="s"&&!has&&ns>0;w.hidden=!show;if(!show)return;if(ownN!==null)ownN=Math.min(ownN,ns);$("osv").textContent=(ownN===null?ns:ownN)+" / "+ns}
{const step=d=>()=>{const ns=parseInt($("fNs").value,10)||0;ownN=Math.max(0,Math.min(ns,(ownN===null?ns:ownN)+d));ownUI()};$("osm").onclick=step(-1);$("osp").onclick=step(1);$("fNs").addEventListener("input",ownUI)}
/* ---------- durée : cocher plusieurs tranches à la fois ---------- */
function dubRefresh(){const b=$("dub"),sel=$("du");if(!b)return;const v=[...sel.options].slice(1).map(o=>o.value);[...dus].forEach(x=>{if(!v.includes(x))dus.delete(x)});b.textContent=(dus.size?(dus.size===1?[...dus][0]:dus.size+" durées"):sel.options[0].text)+" ▾";b.classList.toggle("on",dus.size>0);const l=$("dul");if(l&&!l.hidden)dubList()}
function dubList(){const l=$("dul");l.innerHTML="";[...$("du").options].slice(1).forEach(o=>{const lb=document.createElement("label"),c=document.createElement("input");lb.className="ddi";c.type="checkbox";c.checked=dus.has(o.value);c.onchange=()=>{c.checked?dus.add(o.value):dus.delete(o.value);dubRefresh();draw()};lb.append(c,document.createTextNode(" "+o.text));l.append(lb)});const z=document.createElement("button");z.type="button";z.className="z0";z.textContent="Tout décocher";z.onclick=()=>{dus.clear();dubRefresh();draw()};l.append(z)}
$("dub").onclick=()=>{const l=$("dul");if(l.hidden){document.querySelectorAll(".ddl").forEach(p=>p.hidden=true);dubList();l.hidden=false}else l.hidden=true};
/* ---------- décennies : cocher plusieurs à la fois ---------- */
function dcbRefresh(){const b=$("dcb"),sel=$("dc");if(!b)return;const v=[...sel.options].slice(1).map(o=>o.value);[...decs].forEach(x=>{if(!v.includes(x))decs.delete(x)});b.textContent=(decs.size?(decs.size===1?"Années "+[...decs][0]:decs.size+" décennies"):sel.options[0].text)+" ▾";b.classList.toggle("on",decs.size>0);const l=$("dcl");if(l&&!l.hidden)dcbList()}
function dcbList(){const l=$("dcl");l.innerHTML="";[...$("dc").options].slice(1).forEach(o=>{const lb=document.createElement("label"),c=document.createElement("input");lb.className="ddi";c.type="checkbox";c.checked=decs.has(o.value);c.onchange=()=>{c.checked?decs.add(o.value):decs.delete(o.value);dcbRefresh();draw()};lb.append(c,document.createTextNode(" "+o.text));l.append(lb)});const z=document.createElement("button");z.type="button";z.className="z0";z.textContent="Tout décocher";z.onclick=()=>{decs.clear();dcbRefresh();draw()};l.append(z)}
$("dcb").onclick=()=>{const l=$("dcl");if(l.hidden){document.querySelectorAll(".ddl").forEach(p=>p.hidden=true);dcbList();l.hidden=false}else l.hidden=true};
/* ---------- flèche de liste déroulante sur téléphone (réalisateur, acteur) ---------- */
["fr","fa"].forEach(id=>{const inp=$(id),dl=$(inp.getAttribute("list"));if(!dl)return;const w=document.createElement("span"),b=document.createElement("button"),pop=document.createElement("div");w.className="dd";b.type="button";b.className="ddb";b.textContent="▾";b.setAttribute("aria-label","Voir toute la liste");pop.className="ddl";pop.hidden=true;inp.parentNode.insertBefore(w,inp);w.append(inp,b,pop);
 b.onclick=()=>{if(!pop.hidden){pop.hidden=true;return}document.querySelectorAll(".ddl").forEach(p=>p.hidden=true);pop.innerHTML="";[...dl.options].forEach(o=>{const v=document.createElement("button");v.type="button";v.textContent=o.value;v.onclick=()=>{inp.value=o.value;pop.hidden=true;draw()};pop.append(v)});if(!dl.options.length)pop.innerHTML='<div class="hint" style="padding:8px">Rien à proposer pour l\'instant.</div>';pop.hidden=false}});
document.addEventListener("click",e=>{document.querySelectorAll(".dd").forEach(w=>{const p=w.querySelector(".ddl");if(p&&!w.contains(e.target))p.hidden=true})});
dubRefresh();dcbRefresh();

/* pop-up d'aide « i » des Réglages : un seul panneau, le contenu vient des <template id="ip-…"> de index.html */
{const ip=$("ip");if(ip){const ipb=$("ipb"),ipt=$("ipt");let from=null;
 const close=()=>{ip.hidden=true;ipb.innerHTML="";if(from){try{from.focus()}catch(e){}from=null}};
 document.addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest(".inf[data-ip]");
  if(b){const t=document.getElementById(b.dataset.ip);if(!t)return;e.preventDefault();from=b;
   ipt.textContent=t.dataset.t||"Informations";ipb.innerHTML="";ipb.append(t.content.cloneNode(true));ip.hidden=false;ipb.scrollTop=0;return}
  if(e.target===ip||e.target.id==="ipx")close()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!ip.hidden){close();e.stopPropagation()}},true)}}

/* fiche : détails repliés (mémorisés), bouton « Terminée » des séries, lien « Partie de » (filtre sur la saga, par année) */
{const L=$("l");
 L.addEventListener("toggle",e=>{const d=e.target;if(!d||!d.matches||!d.matches("details.more"))return;const it=d.closest(".it");if(!it)return;d.open?moreOpen.add(it.dataset.id):moreOpen.delete(it.dataset.id)},true);
 L.addEventListener("click",e=>{
  const m=e.target.closest&&e.target.closest(".mre");
  if(m){const it=m.closest(".it"),r=it&&it.querySelector(".rt");if(r)r.scrollIntoView({block:"center",behavior:"smooth"});return}
  const g=e.target.closest&&e.target.closest(".sgl");
  if(g){e.stopPropagation();const sg=g.dataset.sg||"";if(!sg)return;
   qMode="*";renderQm();$("q").value=sg;if($("s")){$("s").value="sg";asc=true;$("o").textContent=lab()}draw();window.scrollTo(0,0)}})}

/* ---------- croix d'effacement : un tap sur la croix (à droite du champ) vide la saisie d'un coup ---------- */
(function(){const BAD=/^(checkbox|radio|range|file|date|time|month|color|button|submit|reset|image|hidden)$/,
 ok=t=>!!t&&((t.tagName==="INPUT"&&!BAD.test(t.type))||t.tagName==="TEXTAREA")&&!t.readOnly&&!t.disabled,
 arm=r=>{const l=[];if(ok(r))l.push(r);if(r.querySelectorAll)l.push(...r.querySelectorAll("input,textarea"));l.forEach(e=>{if(ok(e)&&!e.hasAttribute("placeholder"))e.setAttribute("placeholder"," ")})};
 arm(document);
 new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1)arm(n)}))).observe(document.body,{childList:true,subtree:true});
 let last=0;
 document.addEventListener("pointerdown",e=>{const t=e.target;if(!ok(t)||!t.value)return;const r=t.getBoundingClientRect(),hit=t.tagName==="TEXTAREA"?(e.clientX>r.right-40&&e.clientY<r.top+40):e.clientX>r.right-40;if(!hit)return;
  e.preventDefault();e.stopPropagation();last=Date.now();t.value="";t.dispatchEvent(new Event("input",{bubbles:true}));t.dispatchEvent(new Event("change",{bubbles:true}));t.focus()},true);
 document.addEventListener("click",e=>{if(Date.now()-last<600&&ok(e.target)){e.preventDefault();e.stopPropagation()}},true)})();

/* ---------- vraies durées des albums : ne remplit QUE le champ durée, et seulement s'il est vide ---------- */
/* minutes d'un disque, ou 0 si une durée manque ou si le nombre de morceaux ne colle pas avec la fiche */
function minutesAlbum(secs,n){return secs.length&&secs.every(s=>s>0)&&(!n||secs.length===n)?Math.round(secs.reduce((a,b)=>a+b,0)/60):0}
const secDiscogs=tl=>(tl||[]).filter(x=>x&&x.type_!=="heading"&&x.type_!=="index"||x&&x.sub_tracks).flatMap(x=>x.sub_tracks&&x.sub_tracks.length?x.sub_tracks:[x]).map(x=>String(x.duration||"").split(":").reduce((t,v)=>t*60+(+v||0),0));
async function dureeDiscogs(f,n){const G=window.MTDiscogs,F=window.MTDiscogsFill;if(!G||!G.ready()||!F)return 0;
 await sleep(1100);const j=await G.get("/database/search",{release_title:f.t,artist:f.r,type:"release",per_page:10});
 const e=F._pick(f,G._mapAll(j).map(m=>({id:m._dg,t:m.titre,r:m.realisateur,y:m.annee,s:m.support})));if(!e)return 0;
 await sleep(1100);return minutesAlbum(secDiscogs((await G.get("/releases/"+Number(e.id),{},12000,1)).tracklist),n)}
async function dureeMB(f,n){const F=window.MTDiscogsFill,q=v=>'"'+String(v).replace(/["\\]/g," ")+'"',u=new URL("https://musicbrainz.org/ws/2/release/");
 u.searchParams.set("query","release:"+q(f.t)+" AND artist:"+q(f.r));u.searchParams.set("fmt","json");u.searchParams.set("limit","10");
 const L=((await mbget(u)).releases||[]).filter(r=>!F||F._sim(f.t,r.title)>=80&&F._sim(f.r,(r["artist-credit"]||[]).map(a=>a.name).join(" "))>=60);
 for(const r of L.slice(0,2)){const d=await mbget("https://musicbrainz.org/ws/2/release/"+r.id+"?inc=recordings&fmt=json",1);
  const m=minutesAlbum((d.media||[]).flatMap(x=>x.tracks||[]).map(t=>(t.length||(t.recording||{}).length||0)/1000),n);if(m)return m}
 return 0}
{const cr=document.querySelector("p.cr");if(cr){const w=document.createElement("div"),b=document.createElement("button"),s=document.createElement("p");
 b.type="button";b.textContent="Récupérer les durées des albums";b.style.width="100%";s.className="m";w.id="gDur";w.append(b,s);cr.before(w);let run=false,stop=false;
 b.onclick=async()=>{if(run){stop=true;b.textContent="Arrêt…";return}
  const L=D.filter(x=>x.k==="m"&&!x.wl&&!+x.d&&x.t&&x.r);if(!L.length){s.textContent="Aucun album sans durée (avec titre et artiste).";return}
  run=true;stop=false;b.textContent="Arrêter";let ok=0,err=0,i=0;
  for(const f of L){if(stop)break;s.textContent=`${++i} / ${L.length} : ${ok} durée(s) trouvée(s). Garde l'appli ouverte.`;
   const n=nbPistes(f);let m=0,ko=false;
   for(const src of[dureeDiscogs,dureeMB]){try{m=await src(f,n)}catch(e){ko=true}if(m)break}
   const c=D.find(x=>x.id===f.id);
   if(m&&c&&!+c.d){c.d=m;if(await put(c))ok++;else break}else if(!m&&ko)err++}
  run=false;b.textContent="Récupérer les durées des albums";
  s.textContent=`${stop?"Arrêté":"Terminé"} : ${ok} durée(s) ajoutée(s) sur ${L.length}.`+(err?` ${err} en erreur de service, relance plus tard.`:"");draw()}}}

/* ---------- compléter les fiches existantes avec la collection Discogs (rien n'est écrit sans validation) ---------- */
const CHAMPS={y:"année",s:"support",g:"style",p:"label",cat:"référence"},PRESSAGE=["y","p","cat"];
const refN=v=>String(v||"").toLowerCase().replace(/[^a-z0-9]/g,"");
/* sûr = identifiant Discogs déjà connu, ou même référence + titre et artiste concordants ; sinon "à vérifier" */
function rapprocher(discs,fiches,sim){const C=[];
 for(const d of discs)for(const f of fiches){if(!f.wl!==!d.f.wl)continue;if(f.dg&&f.dg!==d.id)continue;
  const id=f.dg===d.id,ts=sim(f.t,d.f.t),as=f.r?sim(f.r,d.f.r):0,ref=refN(f.cat)&&refN(f.cat)===refN(d.f.cat);
  if(!id&&(ts<80||as<60||f.s&&d.f.s&&f.s!==d.f.s))continue;
  C.push({d,f,sur:id||!!ref,score:(id?1000:0)+(ref?500:0)+ts+as/2+(String(f.y)===String(d.f.y)?20:0)})}
 C.sort((a,b)=>b.score-a.score);const pd=new Set,pf=new Set,out=[];
 for(const c of C){if(pd.has(c.d.id)||pf.has(c.f.id))continue;
  if(C.some(o=>o!==c&&o.score===c.score&&(o.f===c.f||o.d===c.d)))c.sur=false; /* égalité : à toi de trancher */
  pd.add(c.d.id);pf.add(c.f.id);out.push(c)}
 return out}
/* champs à changer : les vides ; en plus année/label/référence si Discogs est prioritaire */
function apports(f,n,prio){const o={};for(const k in CHAMPS)if(n[k]&&(!f[k]||prio&&PRESSAGE.includes(k)&&String(f[k])!==String(n[k])))o[k]=n[k];return o}
{const cr=document.querySelector("p.cr");if(cr){const b=document.createElement("button"),s=document.createElement("p"),dl=document.createElement("dialog");
 b.type="button";b.textContent="Compléter mes fiches avec Discogs";b.style.width="100%";s.className="m";const gm=document.createElement("div");gm.id="gMix";gm.append(b,s);cr.before(gm);document.body.append(dl);
 dl.style.cssText="width:92vw;max-height:85vh;overflow:auto";
 b.onclick=async()=>{const G=window.MTDiscogs,I=window.MTDiscogsImport,F=window.MTDiscogsFill;
  if(!G||!G.ready()){s.textContent="Ajoute d'abord ton jeton Discogs dans les Réglages.";return}
  b.disabled=true;s.textContent="Lecture de ta collection Discogs…";
  try{const who=await G.identity(),M=new Map;
   for(const k of["c","w"])for(const e of await I.fetchAll(who,k)){const f=I.mapEntry(e,k==="w"?1:0),id=e.basic_information&&e.basic_information.id;if(f&&id&&!M.has(id))M.set(id,{id,f})}
   const R=rapprocher([...M.values()],D.filter(x=>x.k==="m"),F._sim).sort((a,b)=>b.sur-a.sur);
   s.textContent="";montrer(R)}catch(e){s.textContent="Lecture Discogs impossible : "+(G.msgOf?G.msgOf(e):e.message)}
  b.disabled=false};
 function montrer(R){let prio=false;
  const desc=x=>esc([x.y,x.s,x.p,x.cat].filter(Boolean).join(" · ")||"rien");
  const draw2=()=>{const L=R.filter(c=>!c.f.dg||Object.keys(apports(c.f,c.d.f,prio)).length);
   dl.innerHTML=`<h3>${L.length} fiche(s) à compléter</h3><label><input type="checkbox" id="mxP"${prio?" checked":""}> Discogs prioritaire pour le pressage (année, label, référence)</label>`
   +L.map(c=>{const a=apports(c.f,c.d.f,prio);return`<label style="display:block;margin:12px 0"><input type="checkbox" data-i="${R.indexOf(c)}"${c.sur?" checked":""}> <b>${esc(c.f.t)}</b> — ${esc(c.f.r||"")} ${c.sur?"✅ sûr":"❓ à vérifier"}<br><small>Toi : ${desc(c.f)}<br>Discogs : ${desc(c.d.f)}<br>Change : ${Object.keys(a).map(k=>CHAMPS[k]).join(", ")||"rien, juste le lien Discogs"}</small></label>`}).join("")
   +`<button type="button" class="pri" id="mxOk">Appliquer les cochées</button> <button type="button" id="mxNo">Annuler</button>`;
   dl.querySelector("#mxP").onchange=e=>{prio=e.target.checked;draw2()};
   dl.querySelector("#mxNo").onclick=()=>dl.close();
   dl.querySelector("#mxOk").onclick=async()=>{const sel=[...dl.querySelectorAll("[data-i]:checked")].map(i=>R[+i.dataset.i]);dl.close();if(!sel.length)return;
    if(!(await snap("avant mix Discogs"))){s.textContent="Copie de secours impossible : rien n'a été changé.";return}
    const recs=sel.map(c=>{const f=D.find(x=>x.id===c.f.id);return f&&{...f,...apports(f,c.d.f,prio),dg:c.d.id}}).filter(Boolean);
    const ok=await putMany(recs);await resyncD();draw();s.textContent=ok?recs.length+" fiche(s) complétée(s).":"Échec de l'enregistrement."}};
  draw2();dl.showModal()}}}

/* ---------- Réglages rangés par thème : on déplace les blocs existants, leurs identifiants ne changent pas ---------- */
{const cr=document.querySelector("#sg p.cr"),acc=id=>document.getElementById(id);if(cr&&acc("acA")){
 const fin=cr.parentNode.querySelector("#clr").previousElementSibling; /* la mention des sources reste en bas */
 for(const[ico,titre,ids]of[[ICO.b,"Ma collection",["acA","acX"]],[ICO.save,"Sauvegarde et synchro",["acS","acV","acC"]],[ICO.find,"Recherche et scan",["acT","acB","acD","acG"]],[ICO.app,"L'appli",["acTh","acP"]]]){
  const g=document.createElement("details"),t=document.createElement("summary"),i=document.createElement("span"),n=document.createElement("span"),c=document.createElement("div");
  g.className="acc grp";g.setAttribute("name","groupes");i.innerHTML=ico;i.setAttribute("aria-hidden","true");i.style.cssText="font-size:30px;width:44px;text-align:center";
  n.textContent=titre;n.style.cssText="flex:1;margin-left:12px;font-size:18px";t.style.minHeight="76px";t.append(i,n);c.style.cssText="padding:4px 0 8px 10px";g.append(t,c);g.style.marginTop="10px";fin.before(g);
  for(const id of ids){const d=acc(id);if(d){d.setAttribute("name","reglages");d.open=false;c.append(d);d.addEventListener("toggle",()=>{if(d.open)g.open=true})}}}
 const A=acc("acA"),box=A.querySelector(".accb"),aide=box.querySelector("p.hint");
 A.querySelector("summary").textContent="Compléter mes fiches";
 for(const t of document.querySelectorAll("#sg .accb"))if(t.previousElementSibling){const m=t.previousElementSibling;m.textContent=m.textContent.replace(/^[^\p{L}]+/u,"")}
 if(aide){const m=document.createElement("details"),t=document.createElement("summary");m.className="more";t.textContent="Qu'est-ce qui est récupéré ?";m.append(t,aide);box.prepend(m)}
 for(const id of["gDur","gMix"]){const g=acc(id);if(g){g.style.marginTop="10px";box.append(g)}}
 const dup=acc("dupb");if(dup){const r=dup.parentNode;box.append(r)}
 const S=acc("acS").querySelector(".accb");S.append(acc("clr"))}}

/* ---------- icônes dessinées pour le haut et la barre du bas ---------- */
{const svg=p=>'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
 const N={c:svg('<path d="M4 8h16v12H4zM4 8l2-4 14 4M9 5l3 3M14 6l3 3"/>'),s:svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 8.5h.01M12 12h.01M15.5 15.5h.01" stroke-width="3"/>'),w:svg('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9-4.3-4.1 5.9-.8z"/>'),t:svg('<path d="M5 20v-7M12 20V4M19 20v-11"/>')};
 const poser=(b,i)=>{if(!b||!i)return;for(const n of[...b.childNodes])if(n.nodeType===3)n.remove();b.insertAdjacentHTML("afterbegin",i)};
 for(const b of document.querySelectorAll("#ty button[data-y]"))poser(b,ICO[b.dataset.y]);
 for(const b of document.querySelectorAll("#tb button[data-t]"))poser(b,N[b.dataset.t]);
 poser(document.getElementById("gear"),svg('<circle cx="12" cy="12" r="3"/><path d="M19.3 9.9L21.9 10.4L21.9 13.6L19.3 14.1L18.6 15.7L20.1 17.9L17.9 20.1L15.7 18.6L14.1 19.3L13.6 21.9L10.4 21.9L9.9 19.3L8.3 18.6L6.1 20.1L3.9 17.9L5.4 15.7L4.7 14.1L2.1 13.6L2.1 10.4L4.7 9.9L5.4 8.3L3.9 6.1L6.1 3.9L8.3 5.4L9.9 4.7L10.4 2.1L13.6 2.1L14.1 4.7L15.7 5.4L17.9 3.9L20.1 6.1L18.6 8.3z"/>'))}

/* ---------- bouton d'affichage : montre le mode vers lequel on bascule (liste en mode grille, et inversement) ---------- */
{const b=document.getElementById("gv");if(b){const grille=b.innerHTML,liste='<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>';
 const maj=()=>{const g=b.getAttribute("aria-pressed")==="true";b.innerHTML=g?liste:grille;b.setAttribute("aria-label",g?"Passer en liste":"Passer en grille de jaquettes")};
 new MutationObserver(maj).observe(b,{attributes:true,attributeFilter:["aria-pressed"]});maj()}}

/* ---------- mot de bienvenue : une seule fois, puis relisible dans Réglages > L'appli ---------- */
{const d=document.createElement("dialog");d.style.cssText="width:90vw;max-width:420px;max-height:85vh;overflow:auto";
 const L=[["Ajouter","Le gros <b>+</b> en bas : tape un titre ou scanne le code-barres."],["Ranger","En haut : films, séries, musique ou livres. La maison ramène à l'accueil."],["Retrouver","Loupe, filtres, tri, et le bouton liste / grille."],["En bas","Ta collection, <b>Ce soir</b> pour tirer au sort, tes souhaits et tes stats."],["Réglages","L'engrenage : sauvegardes, synchro, clés des services et thèmes."]];
 d.innerHTML="<h2>Bienvenue dans ta médiathèque 👋</h2>"+L.map(([t,x])=>"<p><b>"+t+"</b><br>"+x+"</p>").join("")+"<p><b>Le bon réflexe :</b> fais une sauvegarde de temps en temps.</p><button type=\"button\" class=\"pri lg\">C’est parti</button>";
 document.body.append(d);
 d.querySelector("button").onclick=()=>d.close();
 d.addEventListener("close",()=>{try{localStorage.setItem("mm-bienvenue","1")}catch(e){}});
 let vu=false;try{vu=!!localStorage.getItem("mm-bienvenue")}catch(e){}
 if(!vu)d.showModal();
 const box=document.querySelector("#acTh .accb");if(box){const b=document.createElement("button");b.type="button";b.textContent="Revoir la prise en main";b.style.width="100%";b.onclick=()=>d.showModal();box.append(b)}}

/* ---------- cotes Discogs : estimation selon l'état du disque (sinon moyenne VG et VG+) ; ne remplace pas une valeur saisie à la main ---------- */
{const g=document.getElementById("gMix");if(g){const b=document.createElement("button"),s=document.createElement("p"),T="Récupérer les prix Discogs";
 b.type="button";b.textContent=T;b.style.width="100%";s.className="m";g.append(b,s);let run=false,stop=false;
 b.onclick=async()=>{if(run){stop=true;b.textContent="Arrêt…";return}
  const G=window.MTDiscogs;if(!G||!G.ready()){s.textContent="Ajoute d'abord ton jeton Discogs.";return}
  const M=D.filter(x=>x.k==="m"&&!x.wl),L=M.filter(x=>x.dg&&!(x.va!=null&&x.vl===x.va&&(x.ve==null||x.ve===(x.etat||"")))),sans=M.length-L.length,aide=sans?` ${sans} disque(s) sans lien Discogs : passe d'abord par « Compléter mes fiches avec Discogs ».`:"";
  if(!L.length){s.textContent="Aucun prix à chercher."+aide;return}
  run=true;stop=false;b.textContent="Arrêter";let ok=0,err=0,i=0,vide=0,dernier="";
  for(const f of L){if(stop)break;s.textContent=`${++i} / ${L.length} : ${ok} prix trouvé(s).`;
   for(let essai=1;essai<=3&&!stop;essai++){try{await sleep(2200);const sg=await G.get("/marketplace/price_suggestions/"+Number(f.dg));
    const val=k=>Number(sg&&sg[k]&&sg[k].value)||0,rond=x=>Math.round(x*100)/100;
    const P=[val("Very Good (VG)"),val("Very Good Plus (VG+)")].filter(v=>v>0),moy=P.length?rond(P.reduce((t,x)=>t+x,0)/P.length):0;
    const K={"Scellé (neuf)":"Mint (M)","Mint (M)":"Mint (M)","Near Mint (NM)":"Near Mint (NM or M-)","Very Good Plus (VG+)":"Very Good Plus (VG+)","Very Good (VG)":"Very Good (VG)","Good (G)":"Good (G)"}[f.etat];
    const v=K?rond(val(K)):moy; /* état renseigné : sa propre estimation ; sinon moyenne VG / VG+ */
    if(!v){vide++;break}
    let libre=f.vl==null||f.vl===f.va||f.vl===moy;
    if(!libre){await sleep(1100);const st=await G.get("/marketplace/stats/"+Number(f.dg),{curr_abbr:"EUR"}),lp=st&&st.lowest_price; /* valeur posée par le bouton « plus bas prix » */
     libre=Math.abs(Number(lp&&typeof lp==="object"?lp.value:lp)-f.vl)<0.01}
    const c=D.find(x=>x.id===f.id);if(libre&&c&&c.vl===f.vl){c.vl=v;c.va=v;c.ve=c.etat||"";if(await put(c))ok++;else stop=true}break}
    catch(e){if(essai===3){err++;dernier=G.msgOf?G.msgOf(e):e.message}else{s.textContent=`Discogs fait une pause : reprise dans 1 min (${i} / ${L.length}).`;await sleep(61000)}}}}
  run=false;b.textContent=T;s.textContent=`${stop?"Arrêté":"Terminé"} : ${ok} prix mis à jour sur ${L.length}.`+(vide?` ${vide} sans estimation.`:"")+(err?` ${err} en erreur (${dernier}).`:"")+aide;draw()}}}

/* ---------- tri « Prix » (valeur estimée), proposé pour la musique ; les disques sans prix restent à la fin ---------- */
{const S=document.getElementById("s"),tb=document.getElementById("tri");if(S&&tb){cmp.v=x=>x.vl==null?"":+x.vl;
 const op=new Option("Prix","v"),maj=()=>{if(typ==="m"){if(!op.isConnected)S.add(op)}else if(op.isConnected&&S.value!=="v")op.remove()};
 tb.addEventListener("click",maj,true);maj()}}
