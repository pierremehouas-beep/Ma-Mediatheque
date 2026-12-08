/* ---------- réglages, export / import CSV ---------- */
function openSettings(m){$("sg").hidden=false;{const bh=$("bkh");if(bh)bh.textContent=devHint()}snapUI();$("kk").value=localStorage.getItem(KEY)||"";$("km").value=localStorage.getItem(MOD)||"";$("km").placeholder="Modèle (défaut : "+DEF_MOD+")";$("sgs").textContent=m||"";$("km2").textContent=localStorage.getItem(KEY)?"Clé enregistrée sur cet appareil.":"";$("tk").value=localStorage.getItem(TK)||"";$("tk2").textContent=localStorage.getItem(TK)?"Clé TMDB enregistrée sur cet appareil.":"Pas de clé TMDB : la recherche passe par Wikidata.";$("gbk").value=localStorage.getItem(GBK)||"";$("gbk2").textContent=localStorage.getItem(GBK)?"Clé Google Livres enregistrée sur cet appareil.":"Pas de clé : l'appli utilise le quota partagé de Google (parfois saturé).";if(m){$("acG").open=true;$("kk").focus()}}
function applyGrid(){if(gridOn())document.body.dataset.g="1";else delete document.body.dataset.g;document.body.dataset.gc=String(gcols);document.documentElement.style.setProperty("--gc",gcols);const b=$("gv");if(b)b.setAttribute("aria-pressed",grid?"true":"false")}
{const b=$("gv");if(b)b.onclick=()=>{grid=!grid;try{localStorage.setItem("mt_grid",grid?"1":"0")}catch(e){}applyGrid();draw();window.scrollTo(0,0)}}
applyGrid();
/* zoom / dézoom de la grille : pincer (ou Ctrl + molette) = de 1 à 5 jaquettes par ligne */
(()=>{const L=$("l");let d0=0,lt;
 const flash=n=>{let e=$("gzl");if(!e){e=document.createElement("div");e.id="gzl";document.body.append(e)}e.textContent=n+(n>1?" jaquettes par ligne":" jaquette par ligne");e.classList.add("on");clearTimeout(lt);lt=setTimeout(()=>e.classList.remove("on"),900)};
 const setCols=n=>{n=Math.max(1,Math.min(5,n));if(n===gcols)return;const big=gcols<=2;gcols=n;try{localStorage.setItem("mt_gcols",String(n))}catch(e){}applyGrid();if(big!==(n<=2))draw();flash(n)};
 const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
 L.addEventListener("touchstart",e=>{d0=gridOn()&&pinchOn()&&e.touches.length===2?dist(e.touches):0},{passive:true});
 L.addEventListener("touchmove",e=>{if(!d0||!gridOn()||e.touches.length!==2)return;e.preventDefault();const r=dist(e.touches)/d0;if(r>1.3){setCols(gcols-1);d0=dist(e.touches)}else if(r<.77){setCols(gcols+1);d0=dist(e.touches)}},{passive:false});
 L.addEventListener("touchend",()=>{d0=0},{passive:true});
 document.addEventListener("gesturestart",e=>{if(gridOn()&&e.target.closest&&e.target.closest("#l"))e.preventDefault()});
 L.addEventListener("wheel",e=>{if(!gridOn()||!pinchOn()||!e.ctrlKey)return;e.preventDefault();const now=Date.now();if(Math.abs(e.deltaY)<2||now-(L._wt||0)<180)return;L._wt=now;setCols(gcols+(e.deltaY>0?1:-1))},{passive:false})})();
document.querySelectorAll("#sg details.acc").forEach(d=>d.addEventListener("toggle",()=>{if(d.open)document.querySelectorAll("#sg details.acc").forEach(o=>{if(o!==d)o.open=false})}));
$("gear").onclick=()=>openSettings();
$("gx").onclick=()=>{$("sg").hidden=true;document.querySelectorAll("#sg details.acc[open]").forEach(d=>{d.open=false})};
$("ks").onclick=()=>{const k=$("kk").value.trim(),m=$("km").value.trim();
 try{k?localStorage.setItem(KEY,k):localStorage.removeItem(KEY);m?localStorage.setItem(MOD,m):localStorage.removeItem(MOD)}catch(e){$("sgs").textContent="Impossible d'enregistrer sur cet appareil.";return}
 $("sgs").textContent=k?"Clé enregistrée.":"Clé retirée.";$("km2").textContent=k?"Clé enregistrée sur cet appareil.":""};
$("tks").onclick=()=>{const k=$("tk").value.trim();
 try{k?localStorage.setItem(TK,k):localStorage.removeItem(TK)}catch(e){$("sgs").textContent="Impossible d'enregistrer sur cet appareil.";return}
 $("sgs").textContent=k?"Clé TMDB enregistrée.":"Clé TMDB retirée.";$("tk2").textContent=k?"Clé TMDB enregistrée sur cet appareil.":"Pas de clé TMDB : la recherche passe par Wikidata."};
$("gbks").onclick=()=>{const k=$("gbk").value.trim();
 try{k?localStorage.setItem(GBK,k):localStorage.removeItem(GBK)}catch(e){$("sgs").textContent="Impossible d'enregistrer sur cet appareil.";return}
 $("sgs").textContent=k?"Clé Google Livres enregistrée.":"Clé Google Livres retirée.";$("gbk2").textContent=k?"Clé Google Livres enregistrée sur cet appareil.":"Pas de clé : l'appli utilise le quota partagé de Google (parfois saturé).";};
const shareApp=async()=>{if(!(window.MTSync&&MTSync.admin&&MTSync.admin()))return;   /* réservé à l'administrateur vérifié par le serveur */
const base=/^https?:$/.test(location.protocol)?location.origin+location.pathname.replace(/index\.html$/,""):"https://pierremehouas-beep.github.io/Ma-Mediatheque/",
 full="My Mediatheque : catalogue tes films, séries, albums et livres, gratuit et sans compte. Ouvre ce lien sur ton smartphone ou ton PC, puis ajoute l'appli à ton écran d'accueil (iPhone : Partager → « Sur l'écran d'accueil » ; Android et PC : menu du navigateur → « Installer l'application ») :\n"+base;
 try{if(navigator.share){await navigator.share({title:"My Mediatheque",text:full});return}}catch(e){if(e&&e.name==="AbortError")return}
 try{await navigator.clipboard.writeText(full);$("sgs").textContent="Lien copié : colle-le dans un message."}catch(e){$("sgs").textContent="Lien à envoyer : "+base}};
document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("#sh"))shareApp()});
const COLS=["Titre","Réalisateur","Durée (min)","Genre","Année de sortie","Acteurs principaux","Support","Maison de production","Note","Vu le","Prêté à","Prêté le","Commentaire","Liste","Affiche","Synopsis","Type","Saisons","Épisodes","Saisons vues","Saisons possédées","Épisodes possédés","Détail épisodes par saison","Total épisodes","ISBN","Nb saisons possédées","Ajouté le","Saga","Catalogue","Pays de pressage","État du disque","Prix payé","Valeur estimée","Visionnages"];
const cell=v=>{v=String(v===undefined||v===null?"":v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return /[;"\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
async function out(name,text,type){const js=type==="json";const blob=new Blob([js?text:"\uFEFF"+text],{type:js?"application/json":"text/csv;charset=utf-8"});const file=new File([blob],name,{type:js?"application/json":"text/csv"});
 try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:name});return true}}catch(e){if(e&&e.name==="AbortError")return false}
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);return true}
$("ex").onclick=async()=>{if(!D.length){$("sgs").textContent="Rien à exporter pour l'instant.";return}
 const rows=[...D].sort((a,b)=>key(a.t).localeCompare(key(b.t),"fr")).map(x=>[x.t,x.r,x.d,x.g,x.y,x.a,x.s,x.p,x.n===undefined?"":String(x.n).replace(".",","),x.vu||"",x.l?x.l.n:"",x.l?x.l.d:"",x.c||"",x.wl?"souhait":"",x.pi||"",x.ov||"",x.k==="s"?"série":x.k==="m"?"musique":x.k==="b"?"livre":"",x.ns||"",x.ne||"",x.sw||"",x.seasonsOwned?x.seasonsOwned.join(","):"",x.ownedEpisodes===undefined?"":x.ownedEpisodes,x.seasonEpisodes?JSON.stringify(x.seasonEpisodes):"",x.episodesTotal||"",x.isbn||"",x.ownedSeasons===undefined?"":x.ownedSeasons,new Date(dAdd(x)).toISOString(),x.sg||"",x.cat||"",x.pay||"",x.etat||"",x.pp==null?"":String(x.pp).replace(".",","),x.vl==null?"":String(x.vl).replace(".",","),x.vc>1?x.vc:""].map(cell).join(";"));
 const stamp=new Date().toISOString().replace(/[:.]/g,"-").slice(0,19);if(await out("mediatheque.csv",[COLS.map(cell).join(";"),...rows].join("\r\n"))){$("sgs").textContent=D.length+" lignes exportées. "+devHint();bkCheck()}};
/* Sauvegarde complète : toutes les fiches telles quelles (rien n'est perdu comme dans un CSV), avec nombre de fiches et somme de contrôle pour détecter un fichier abîmé ou modifié */
const fnv=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(16)};
if($("exj")&&$("imj")&&$("imjf")){   /* garde : un ancien index.html sans ces boutons ne doit pas faire planter tout le script */
$("exj").onclick=async()=>{if(!D.length){$("sgs").textContent="Rien à sauvegarder pour l'instant.";return}
 const items=JSON.stringify(JSON.parse(JSON.stringify(D))),env='{"app":"ma-mediatheque","version":1,"exportedAt":'+JSON.stringify(new Date().toISOString())+',"count":'+D.length+',"checksum":"'+fnv(items)+'","items":'+items+'}';
 if(await out("mediatheque-"+new Date().toISOString().slice(0,10)+".json",env,"json")){try{localStorage.setItem("mt_bk",new Date().toISOString());localStorage.setItem("mt_chg","0")}catch(e){}$("sgs").textContent=D.length+" fiches sauvegardées (fichier complet). "+devHint();bkCheck()}};
$("imj").onclick=()=>$("imjf").click();
$("imjf").onchange=async()=>{const file=$("imjf").files[0];$("imjf").value="";if(!file)return;const sg=$("sgs"),stop=m=>{sg.textContent="Restauration impossible : "+m+" Ta collection actuelle n'a pas été modifiée."};
 try{if(file.size>200e6)return stop("fichier trop gros.");
  let env;try{env=JSON.parse(await file.text())}catch(e){return stop("fichier illisible ou incomplet.")}
  if(!env||env.app!=="ma-mediatheque"||env.version!==1||!Array.isArray(env.items))return stop("ce fichier n'est pas une sauvegarde complète de Ma Médiathèque (ou vient d'une version inconnue).");
  const R=env.items;if(env.count!==R.length)return stop("nombre de fiches incohérent ("+env.count+" annoncées, "+R.length+" trouvées).");
  if(env.checksum!==fnv(JSON.stringify(R)))return stop("le contenu a été modifié ou abîmé (somme de contrôle différente).");
  const pb=restoreProblem(R,{n:env.count});if(pb)return stop("fichier abîmé ("+pb+").");
  const sy=!!(window.MTSync&&MTSync.active&&MTSync.active());
  if(!confirm("Restaurer cette sauvegarde ?\n\nLe fichier contient "+R.length+" fiche"+(R.length>1?"s":"")+" ; ta collection en a "+D.length+".\nL'état actuel sera gardé en secours."+(sy?"\n\nSi tu synchronises, les fiches absentes de cette sauvegarde seront supprimées sur tes autres appareils (une confirmation te sera redemandée).":"")))return;
  if(!(await snap("avant restauration"))&&!confirm("ATTENTION : la copie de secours de l'état actuel n'a pas pu être créée.\n\nSi tu continues, tu ne pourras PAS revenir en arrière.\n\nRestaurer quand même ?"))return;
  clean(R);R.forEach(normSeasons);R.forEach(normRestore);await idb("readwrite",z=>{z.clear();R.forEach(f=>z.put(f))});D=R;lists();draw();snapUI();sg.textContent="Sauvegarde restaurée : "+D.length+" fiche"+(D.length>1?"s":"")+"."}
 catch(e){sg.textContent="Restauration impossible : erreur de stockage. Ta collection actuelle n'a pas été modifiée."}};
}
function parseCSV(t){t=t.replace(/^\uFEFF/,"");const first=t.split(/\r?\n/)[0].replace(/"[^"]*"/g,""),dl=(first.match(/;/g)||[]).length>=(first.match(/,/g)||[]).length?";":",";
 const rows=[];let r=[],c="",q=false,fs=true,qrow=0;   /* fs = on est au début d'un champ : seul endroit où un guillemet ouvre une citation (ailleurs, c'est du texte : 12" Single) */
 for(let i=0;i<t.length;i++){const ch=t[i];
  if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
  else if(ch==='"'&&fs){q=true;fs=false;qrow=rows.length+1}
  else if(ch===dl){r.push(c);c="";fs=true}
  else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&t[i+1]==="\n")i++;r.push(c);c="";rows.push(r);r=[];fs=true}else{c+=ch;fs=false}}
 if(c!==""||r.length||q){r.push(c);rows.push(r)}const out=rows.filter(x=>x.some(v=>v.trim()));out.unclosed=q;out.unclosedRow=qrow;return out}
const hk=s=>key(s).replace(/[^a-z0-9]/g,"");
const pn=v=>{v=String(v||"").trim().replace("½",".5").replace("★","").replace(",",".").trim();if(!v)return undefined;const n=parseFloat(v);return isNaN(n)?undefined:Math.max(0,Math.min(5,Math.round(n*2)/2))};
const pi=v=>{const k=parseInt(v,10);return k>0?k:""};
const cl=v=>{v=String(v||"").trim();return v==="—"||v==="-"?"":v};
$("im").onclick=()=>$("imf").click();
$("imf").onchange=async()=>{const file=$("imf").files[0];$("imf").value="";if(!file)return;
 try{if(file.size>20e6){$("sgs").textContent="Fichier trop gros (plus de 20 Mo) : import annulé, rien n'a été modifié.";return}
  const rows=parseCSV(await file.text());if(rows.length<2)throw 0;
  if(rows.unclosed){$("sgs").textContent="Import annulé : un guillemet n'est jamais refermé (vers la rangée "+rows.unclosedRow+"). Rien n'a été modifié. Corrige ce passage du fichier puis réessaie.";return}
  const H=rows[0].map(hk),ix=p=>H.findIndex(h=>p.some(q=>h===q||h.startsWith(q)));
  const I={t:ix(["titre"]),r:ix(["realisateur"]),d:ix(["duree"]),g:ix(["genre"]),y:ix(["annee"]),a:ix(["acteurs"]),s:ix(["support"]),p:ix(["maisondeproduction","production"]),n:ix(["note"]),vu:ix(["vule"]),lo:ix(["pretea"]),ld:ix(["pretele"]),c:ix(["commentaire"]),wl:ix(["liste"]),po:ix(["affiche"]),ov:ix(["synopsis"]),k:ix(["type"]),ns:ix(["saisons"]),ne:ix(["episodes"]),sw:ix(["saisonsvues"]),owned:ix(["saisonspossedees"]),oe:ix(["episodespossedes"]),se:ix(["detailepisodesparsaison"]),et:ix(["totalepisodes"]),isbn:ix(["isbn"]),nbo:ix(["nbsaisonspossedees"]),da:ix(["ajoutele"]),sg:ix(["saga"]),mc:ix(["catalogue"]),mp:ix(["paysdepressage"]),me:ix(["etatdudisque"]),mx:ix(["prixpaye"]),mv:ix(["valeurestimee"]),vc:ix(["visionnages"])};
  if(I.t<0)throw 0;
  const g=(r,k)=>I[k]<0?"":String(r[I[k]]||"").replace(/^'(?=[=+\-@\t\r])/,"");const build=()=>{const work=D.map(x=>({...x}));const byId=new Map(work.map(x=>[x.id,x]));const canonical=x=>[(x.k||"f"),sk(x.t),x.k==="m"||x.k==="b"?key(x.r):"",x.y||""].join("|");const byCanonical=new Map(work.map(x=>[canonical(x),x]));let add=0,upd=0;const batch=[],skipT=[],skipW=[];
  rows.slice(1).forEach((r,ri)=>{if(r.length>H.length&&r.slice(H.length).some(v=>String(v).trim())){skipW.push(ri+2);return}const t=cl(g(r,"t"));if(!t){skipT.push(ri+2);return}const y=pi(g(r,"y"));const ks=/s[ée]rie/i.test(g(r,"k")),km=/musique/i.test(g(r,"k")),kb=/livre/i.test(g(r,"k"));let id=mkid(km||kb?t+" · "+cl(g(r,"r")):t,y)+(ks?"|s":km?"|m":kb?"|b":"");
   const f={id,t,r:cl(g(r,"r")),d:pi(g(r,"d")),g:cl(g(r,"g")),y,a:cl(g(r,"a")),s:supOf(g(r,"s")),p:cl(g(r,"p"))};{const vu=cl(g(r,"vu")),lo=cl(g(r,"lo")),ld=cl(g(r,"ld")),cm=g(r,"c").trim(),po=cl(g(r,"po")),ov=g(r,"ov").trim();if(vu)f.vu=vu;if(lo)f.l={n:lo,d:ld||today()};if(cm)f.c=cm;if(/souhait/i.test(g(r,"wl")))f.wl=1;if(po)f.pi=po;{const ib=cl(g(r,"isbn"));if(ib)f.isbn=ib}{const sg=cl(g(r,"sg"));if(sg)f.sg=sg}{const mc=cl(g(r,"mc")),mp=cl(g(r,"mp")),me=cl(g(r,"me")),mx=nuM(g(r,"mx")),mv=nuM(g(r,"mv"));if(mc)f.cat=mc;if(mp)f.pay=mp;if(me)f.etat=me;if(mx!==undefined)f.pp=mx;if(mv!==undefined)f.vl=mv}{const vc=parseInt(cl(g(r,"vc")),10);if(vc>1)f.vc=vc}if(ov)f.ov=ov;{const dd=Date.parse(cl(g(r,"da")));if(dd)f.da=dd}if(ks){f.k="s";const a=pi(g(r,"ns")),b=pi(g(r,"ne")),c=pi(g(r,"sw"));if(a)f.ns=a;if(b)f.ne=b;if(c)f.sw=c;const owned=cl(g(r,"owned")),oe=pi(g(r,"oe")),se=cl(g(r,"se"));if(owned)f.seasonsOwned=owned.split(",").map(Number).filter(Number.isFinite);{const nb=g(r,"nbo").trim();if(nb!==""&&!f.seasonsOwned&&/^\d+$/.test(nb))f.ownedSeasons=+nb}if(oe)f.ownedEpisodes=oe;if(se){try{f.seasonEpisodes=JSON.parse(se)}catch(e){}}const et=pi(g(r,"et"));if(et)f.episodesTotal=et;}if(km)f.k="m";if(kb)f.k="b";normSeasons(f)}
   const n=pn(g(r,"n")),old=byId.get(id)||byCanonical.get(canonical(f));if(old)f.id=old.id;
   if(old){if(n===undefined&&old.n!==undefined)f.n=old.n;if(old.v)f.v=old.v;const imported=Object.fromEntries(Object.entries(f).filter(([k,v])=>k==="id"||(v!==""&&v!==undefined&&v!==null)));Object.assign(old,imported);if(n!==undefined)old.n=n;batch.push(old);upd++}
   else{if(n!==undefined)f.n=n;work.push(f);byId.set(f.id,f);byCanonical.set(canonical(f),f);batch.push(f);add++}});return{batch,add,upd,skipT,skipW}};
  const pv=build();if(!pv.add&&!pv.upd){$("sgs").textContent="Rien à importer : aucune ligne exploitable. Rien n'a été modifié.";return}
  const rg=a=>a.slice(0,5).join(", ")+(a.length>5?"…":""),pl=a=>a.length>1?"s":"",pb=[];if(pv.skipT.length)pb.push(pv.skipT.length+" sans titre (rangée"+pl(pv.skipT)+" "+rg(pv.skipT)+")");if(pv.skipW.length)pb.push(pv.skipW.length+" avec trop de colonnes, donc décalée"+pl(pv.skipW)+" (rangée"+pl(pv.skipW)+" "+rg(pv.skipW)+")");
  if(!confirm("Import du fichier : "+(rows.length-1)+" ligne"+(rows.length>2?"s":"")+" lue"+(rows.length>2?"s":"")+".\n\n• "+pv.add+" à ajouter\n• "+pv.upd+" à mettre à jour"+(pb.length?"\n• IGNORÉES : "+pb.join(" ; "):"")+"\n\nUne copie de secours est faite avant. Continuer ?")){$("sgs").textContent="Import annulé : rien n'a été modifié.";return}
  if(!(await snap("avant import"))&&!confirm("ATTENTION : la copie de secours n'a pas pu être créée.\n\nSi tu continues, tu ne pourras PAS revenir en arrière.\n\nImporter quand même ?"))return;
  const R=build(),okW=await putMany(R.batch),ign=R.skipT.length+R.skipW.length;
  if(!okW){await resyncD();$("sgs").textContent="Import NON enregistré (erreur de stockage) : ta collection est restée telle qu'avant. Libère de l'espace puis réessaie."}
  else{await resyncD();$("sgs").textContent="Import terminé : "+R.add+" ajouté"+(R.add>1?"s":"")+", "+R.upd+" mis à jour"+(ign?", "+ign+" ignorée"+(ign>1?"s":"")+" (détail annoncé avant l'import)":"")+"."}}
 catch(e){$("sgs").textContent="Fichier illisible : il faut un CSV avec au moins une colonne « Titre »."}};
$("clr").onclick=async()=>{if(!D.length)return;const sy=!!(window.MTSync&&MTSync.active&&MTSync.active());
 if(!confirm(sy?"Vider toute la collection ? Elle sera AUSSI supprimée sur tes autres appareils synchronisés. Une version de secours est gardée sur cet appareil.":"Vider toute la collection de cet appareil ? Une version de secours sera gardée."))return;
 if(!(await snap("avant vidage"))){$("sgs").textContent="Copie de secours impossible : collection NON vidée.";return}
 try{await idb("readwrite",s=>{s.clear()});D=[];lists();draw();if(sy)MTSync.wipe();$("sgs").textContent="Collection vidée."+(sy?" Suppression en cours sur tes autres appareils.":"")}catch(e){$("sgs").textContent="Impossible de vider la collection (erreur de stockage) : rien n'a été supprimé."}};
{const p=$("spl");if(p){p.addEventListener("animationend",e=>{if(e.animationName==="splo")p.remove()});p.onclick=()=>p.remove();setTimeout(()=>p.remove(),3000)}}
