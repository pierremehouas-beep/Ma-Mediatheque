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
const APP_VER="v82";   /* même numéro que le cache de sw.js (my-mediatheque-v82) : affiché en bas des Réglages pour savoir quelle version tourne */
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
