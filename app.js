
const $=i=>document.getElementById(i);
{const m=document.getElementById("manual");if(m)Object.defineProperty(m,"open",{configurable:true,get(){return m.classList.contains("op")},set(v){m.classList.toggle("op",!!v);const p=document.getElementById("pen");if(p)p.setAttribute("aria-pressed",String(!!v))}})}
const KEY="mt_gemini_key",MOD="mt_gemini_model",DEF_MOD="gemini-flash-lite-latest";
let D=[],db=null,asc=true,sup=new Set(),nn=false,G=[];
let quiet=0;const dus=new Set(),decs=new Set();let ownN=null;const bump=()=>{if(quiet)return;try{localStorage.setItem("mt_chg",(+localStorage.getItem("mt_chg")||0)+1)}catch(e){}};
/* ---------- IndexedDB (base créée vierge au premier lancement) ---------- */
const idb=(m,fn,nb)=>(m==="readwrite"&&!nb&&bump(),db)?new Promise((res,rej)=>{const tx=db.transaction("films",m),r=fn(tx.objectStore("films"));tx.oncomplete=()=>res(r&&r.result);tx.onerror=tx.onabort=()=>rej(tx.error)}):Promise.reject(new Error("Base de données indisponible"));
const openDB=()=>new Promise((res,rej)=>{const q=indexedDB.open("mediatheque",2);q.onupgradeneeded=()=>{const d=q.result;if(!d.objectStoreNames.contains("films"))d.createObjectStore("films",{keyPath:"id"});if(!d.objectStoreNames.contains("snap"))d.createObjectStore("snap",{keyPath:"id"})};q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
let wErrT=0;const storageWriteError=()=>{const n=$("n");if(n)n.textContent="Erreur de sauvegarde — vérifie tes réglages";if(Date.now()-wErrT>8000){wErrT=Date.now();try{alert("Erreur de sauvegarde : la dernière modification n'a PAS été enregistrée. Libère de l'espace ou exporte une sauvegarde (Réglages).")}catch(e){}}};
/* écriture échouée : on remet l'écran dans l'état réel de la base, pour ne jamais afficher une modification non enregistrée */
const resyncD=async()=>{try{const a=await idb("readonly",s=>s.getAll());if(Array.isArray(a)){D=a;lists();draw()}}catch(e){}};
const stamp=f=>{f.mt=(window.MTSync&&MTSync.now?MTSync.now():Date.now())};   /* heure de modification : sert à départager deux appareils qui ont modifié la même fiche */
const put=f=>{if(!quiet)stamp(f);return idb("readwrite",s=>{s.put(f)}).then(()=>true,()=>{storageWriteError();resyncD();return false})};
const putMany=(a,nb)=>{if(!quiet&&!nb)a.forEach(stamp);return idb("readwrite",s=>{a.forEach(f=>s.put(f))},nb).then(()=>true,()=>{storageWriteError();resyncD();return false})};
/* ---------- utilitaires ---------- */
const key=s=>String(s||"").toLowerCase().replace(/^(le |la |les |l['’]|un |une |the )/,"").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const sk=s=>key(s).replace(/[^a-z0-9]+/g," ").trim();
const fmt=m=>m?Math.floor(m/60)+"h"+String(m%60).padStart(2,"0"):"";
const nl=v=>v===undefined?"":(v===0?"0":(Math.floor(v)||"")+(v%1?"½":"")) +" ★";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const opt=(sel,v,t)=>{const o=document.createElement("option");o.value=v;o.textContent=t===undefined?v:t;sel.append(o)};
const yurl=t=>"https://www.allocine.fr/rechercher/?q="+encodeURIComponent(t).replace(/%20/g,"+");
const TR=["0h – 1h29","1h30 – 1h59","2h – 2h29","2h30 – 2h59","3h et +"];
const TRB=["Moins de 150 p.","150 – 299 p.","300 – 499 p.","500 p. et +"];
const tr=m=>(m===""||m==null||!(+m>0))?"Non renseignée":typ==="b"?(m<150?TRB[0]:m<300?TRB[1]:m<500?TRB[2]:TRB[3]):m<90?TR[0]:m<120?TR[1]:m<150?TR[2]:m<180?TR[3]:TR[4];
const dec=y=>y===""?"":Math.floor(y/10)*10;
const sp=v=>String(v||"").split(", ").map(t=>t.trim()).filter(t=>t&&t!=="—");
const uniq=f=>[...new Set(D.filter(isT).flatMap(f))].sort((a,b)=>a.localeCompare(b,"fr"));
const mkid=(t,y)=>t+"|"+(y||"");
[...TR,"Non renseignée"].forEach(t=>opt($("du"),t));
function lists(){G=[...new Set(D.filter(isT).flatMap(x=>x.g.split(" / ").filter(Boolean)))].sort((a,b)=>a.localeCompare(b,"fr"));
 const gv=$("g").value,dv=$("dc").value;
 $("g").innerHTML='<option value="">Tous les '+(typ==="m"?"styles":"genres")+'</option>';G.forEach(g=>opt($("g"),g));$("g").value=gv;{const sv=$("sgn").value;$("sgn").innerHTML='<option value="">Tous les '+(typ==="m"?"styles":"genres")+'</option>';G.forEach(g=>opt($("sgn"),g));$("sgn").value=sv}
 $("dc").innerHTML='<option value="">Toutes les années</option>';[...new Set(D.filter(isT).map(x=>dec(x.y)).filter(Boolean))].sort((a,b)=>a-b).forEach(d=>opt($("dc"),d,"Années "+d));$("dc").value=dv;dcbRefresh();
 [["lr",x=>sp(x.r)],["la",x=>sp(x.a)]].forEach(([id,f])=>{$(id).innerHTML="";uniq(f).forEach(v=>opt($(id),v))})}
/* noms de personnes : tri et regroupement par NOM DE FAMILLE puis prénom ("Steven Spielberg" → "Spielberg, Steven") */
const NOM_PART=new Set(["de","du","des","d'","van","von","der","den","di","da","del","della","la","le","el","al","ben","bin","ter","ten","dos","das","do"]),NOM_SUF=/^(jr|sr|ii|iii|iv)\.?$/i;
const NOM_MUSIQUE=false; /* true = inverser aussi les artistes de la musique (déconseillé : « Pink Floyd » deviendrait « Floyd, Pink ») */
const people=s=>String(s||"").split(/\s*[;,]\s*/).map(v=>v.trim()).filter(Boolean);
const nomFam=(n,k)=>{n=String(n||"").trim();if(!n||(k==="m"&&!NOM_MUSIQUE))return n;
 const w=n.split(/\s+/);let suf="";while(w.length>2&&NOM_SUF.test(w[w.length-1]))suf=" "+w.pop()+suf;
 if(w.length<2)return n;let i=w.length-1;while(i>1&&NOM_PART.has(w[i-1].toLowerCase()))i--;
 return w.slice(i).join(" ")+", "+w.slice(0,i).join(" ")+suf};
const cmp={t:x=>key(x.t),r:x=>sk(nomFam(people(x.r)[0],x.k)),y:x=>x.y,l:x=>x.d,g:x=>key(x.g),n:x=>x.n===undefined?"":x.n,a:x=>sk(nomFam(people(x.a)[0],x.k)),sg:x=>key(x.sg),p:x=>key(x.p),s:x=>key(x.s),da:x=>dAdd(x)};
const sortGroup=(x,k)=>k==="l"?(x.d?tr(x.d):(x.k==="b"?"Pages non renseignées":"Durée non renseignée")):k==="y"?(x.y||"Année non renseignée"):k==="n"?(x.n===undefined?"Sans note":x.n+" ★"):k==="r"?(nomFam(people(x.r)[0],x.k)||(x.k==="b"?"Auteur non renseigné":"Réalisateur / artiste non renseigné")):k==="sg"?(x.sg||"Saga non renseignée"):k==="g"?(x.g||"Genre non renseigné"):k==="a"?(nomFam(people(x.a)[0],x.k)||"Acteur / artiste non renseigné"):k==="p"?(x.p||(x.k==="b"?"Éditeur non renseigné":"Production / label non renseigné")):k==="s"?(x.s||"Support non renseigné"):k==="da"?("Ajouté le "+new Date(dAdd(x)).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"})):"";
/* clés de la glissière rapide pour les tris non alphabétiques (durée, année, note, date d'ajout) */
const RK={l:x=>{const m=+x.d;if(!(m>0))return"";if(x.k==="b")return m<150?"<150":m<300?"150":m<500?"300":"500+";return m<90?"<1h30":m<120?"1h30":m<150?"2h":m<180?"2h30":"3h+"},
 y:x=>{const y=+x.y;return y>0?"’"+String(Math.floor(y/10)*10).slice(-2):""},n:x=>x.n===undefined?"–":String(Math.floor(x.n)),
 da:x=>{const d=new Date(dAdd(x));return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")}};
const TRASH='<svg class="tri" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/></svg>';
const rt=v=>{v=v||0;let h="";for(let i=1;i<=5;i++){const d=Math.max(0,Math.min(1,v-(i-1)));h+=`<span class="st"><i class="bg">★</i><i class="fg" style="clip-path:inset(0 ${100-d*100}% 0 0)">★</i><b data-v="${i-.5}"></b><b data-v="${i}"></b></span>`}return '<button class="z" data-v="0" style="margin-left:0;margin-right:4px">0</button>'+h+'<button class="z zt" data-v="" aria-label="Effacer la note" title="Effacer la note">'+TRASH+'</button>'};
const count=()=>{const k=D.filter(x=>isT(x)&&x.n!==undefined).length;return k?" · "+k+" noté"+(k>1?"s":""):""};
const card=id=>[...$("l").children].find(c=>c.dataset.id===id);
let view="h",typ="f",grid=false;try{grid=localStorage.getItem("mt_grid")==="1"}catch(e){}
let gcols=3;try{gcols=Math.max(1,Math.min(5,parseInt(localStorage.getItem("mt_gcols"),10)||3))}catch(e){}
const gridOn=()=>grid&&(view==="c"||view==="w"),tq=new Set();
const OPA=$("s").querySelector("option[value=a]"),setOptA=v=>{const S=$("s");if(v){if(!OPA.isConnected)S.insertBefore(OPA,S.querySelector("option[value=p]"))}else if(OPA.isConnected){if(S.value==="a")S.value="t";OPA.remove()}};
const isT=x=>(x.k||"f")===typ,own=x=>x.seasonsOwned?x.seasonsOwned.length:(x.ownedSeasons!==undefined?x.ownedSeasons:(x.ns||0)),seen=x=>x.k==="s"?(own(x)>0&&(x.sw||0)>=own(x)):!!x.vu,prog=x=>x.k==="s"&&(x.sw||0)>0&&!seen(x);
const SUPF=["DVD","Blu-ray","4K UHD","Fichier numérique"],SUPM=["Vinyle","CD","K7","MP3"],SUPB=["Roman","BD","Manga","Comics","Jeunesse","Essai","Autre"];let SUP=SUPF;const SC={"DVD":"dv","Vinyle":"vi","CD":"cd","K7":"k7","MP3":"fn","Blu-ray":"br","4K UHD":"uh","Fichier numérique":"fn","Roman":"ro","BD":"bd","Manga":"mg","Comics":"cx","Jeunesse":"je","Essai":"es","Autre":"au"},IMG="https://image.tmdb.org/t/p/";
const pimg=(p,w)=>/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(p)||/^https:\/\//.test(p)?p:p.startsWith("gb:")?"https://books.google.com/books/content?id="+p.slice(3)+"&printsec=frontcover&img=1&zoom=1":p.startsWith("ol:")?"https://covers.openlibrary.org/b/id/"+p.slice(3)+(w==="w154"?"-M":"-L")+".jpg":p.startsWith("mb:")?"https://coverartarchive.org/release-group/"+p.slice(3)+"/front-250":IMG+w+p;
const supOf=v=>/^\s*roman/i.test(v)?"Roman":/^\s*(bd|bande)/i.test(v)?"BD":/^\s*manga/i.test(v)?"Manga":/^\s*comics?/i.test(v)?"Comics":/^\s*jeunesse/i.test(v)?"Jeunesse":/^\s*essai/i.test(v)?"Essai":/^\s*autre/i.test(v)?"Autre":/vinyl|33 ?t|45 ?t|\blp\b/i.test(v)?"Vinyle":/k7|cass/i.test(v)?"K7":/mp3|flac|stream/i.test(v)?"MP3":/\bcd\b/i.test(v)?"CD":/4k|uhd/i.test(v)?"4K UHD":/blu/i.test(v)?"Blu-ray":/num|fichier|digital/i.test(v)?"Fichier numérique":"DVD";
const fd=v=>v?String(v).split("-").reverse().join("/"):"";
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const tlHTML=ov=>{let n=0,h='<div class="tl">';String(ov).split(/\r?\n/).map(s=>s.trim()).filter(Boolean).forEach(s=>{if(s.startsWith("## ")){n=0;h+='<div class="tlh">'+esc(s.slice(3))+'</div>'}else{n++;h+='<div class="tk"><span>'+n+'.</span><div>'+esc(s.replace(/^\d+[.)]\s+/,""))+'</div></div>'}});return h+"</div>"};
const trlC=new Map(),trlQ=new Set();
const trlLink=x=>trlC.get(x.id)||"https://www.youtube.com/results?search_query="+encodeURIComponent("bande annonce "+x.t+(x.y?" "+x.y:""));
async function trlFind(f){if(!tkey())return"";const S=f.k==="s",kd=S?"tv":"movie",p={query:f.t,language:"fr-FR",include_adult:"false"};if(f.y)p[S?"first_air_date_year":"year"]=f.y;
 let r=(await tget("/search/"+kd,p)).results||[];if(!r.length&&f.y){delete p[S?"first_air_date_year":"year"];r=(await tget("/search/"+kd,p)).results||[]}
 const top=r.map(m=>({m,s:rank(f.t,f.y,S?[m.name,m.original_name]:[m.title,m.original_title],((S?m.first_air_date:m.release_date)||"").slice(0,4),m.vote_count,m.popularity,m.poster_path)})).sort((u,v)=>v.s-u.s)[0];
 if(!top)return"";
 const pick=vs=>{vs=vs.filter(v=>v.site==="YouTube"&&v.key);const t=vs.filter(v=>v.type==="Trailer"),pool=t.length?t:vs.filter(v=>v.type==="Teaser"),o=pool.find(v=>v.official)||pool[0];return o?o.key:""};
 for(const l of["fr-FR","en-US"]){const k=pick((await tget("/"+kd+"/"+top.m.id+"/videos",{language:l})).results||[]);if(k)return"https://www.youtube.com/watch?v="+encodeURIComponent(k)}
 return""}
function trlPrep(it,f){if(!f||f.k==="m"||f.k==="b"||trlC.has(f.id)||trlQ.has(f.id)||!tkey()||!it.querySelector(".trl"))return;trlQ.add(f.id);
 trlFind(f).then(u=>{if(!u)return;trlC.set(f.id,u);const c=card(f.id),b=c&&c.querySelector(".trl");if(b)b.href=u}).catch(()=>{}).then(()=>trlQ.delete(f.id))}
const moreOpen=new Set(),xpOpen=new Set();
function resetMore(){moreOpen.clear();xpOpen.clear();document.querySelectorAll("#l .it.xp").forEach(c=>c.classList.remove("xp"));document.querySelectorAll("#l details.more[open]").forEach(d=>{d.open=false})}
function rowHTML(x,open){
 const S=x.k==="s",M=x.k==="m",B=x.k==="b",sw=x.sw||0,ow=S?own(x):0;const vup=S?'<span class="sp">Saisons vues</span><button class="z sdn">−</button><b>'+esc(sw)+' / '+esc(x.ns||ow?ow:"?")+'</b><button class="z sin">+</button>'+(ow&&sw<ow?'<button class="z sall">Tout vu</button>':""):(x.vu?'<label class="vl">'+(M?"Dernière écoute":"Dernière lecture")+' <input type="date" class="vd" value="'+esc(x.vu)+'"></label>':"");const acts=x.l&&!x.wl?'<span class="w">Prêté à '+esc(x.l.n)+' depuis le '+esc(fd(x.l.d))+'</span>':"";
 const vlab=M?"Écouté":B?"Lu":"Vu",sv=S?(seen(x)?'<button type="button" class="b3b pri mre">✓ Terminée</button>':(ow?'<button type="button" class="b3b sall">✓ Tout vu</button>':'<button type="button" class="b3b" disabled>Tout vu</button>')):(x.vu?'<button type="button" class="b3b pri vub">✓ '+vlab+'</button>':'<button type="button" class="b3b vub">'+vlab+'</button>'),pr=x.l?'<button type="button" class="b3b pri lnb">Prêté à '+esc(x.l.n)+' · Rendu</button>':'<button type="button" class="b3b lnb">Prêter</button>';
 const ic=p=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>',vl2=M?"écouté":B?"lu":"vu",xpn=!!open&&xpOpen.has(x.id);
 const eyeB=(S?(seen(x)?'<button type="button" class="eye on sun" aria-pressed="true" aria-label="Série terminée : tout remettre à non vu">':(ow?'<button type="button" class="eye sall" aria-pressed="false" aria-label="Marquer toutes les saisons comme vues">':'<button type="button" class="eye" disabled aria-label="Aucune saison possédée">')):'<button type="button" class="eye vub'+(x.vu?" on":"")+'" aria-pressed="'+(x.vu?"true":"false")+'" aria-label="'+(x.vu?"Marqué "+vl2+" : retirer":"Marquer comme "+vl2)+'">')+ic('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>')+'</button>';
 const plB='<button type="button" class="pl lnb'+(x.l?" on":"")+'" aria-pressed="'+(x.l?"true":"false")+'" aria-label="'+(x.l?"Prêté à "+esc(x.l.n)+" : marquer comme rendu":"Prêter")+'">'+ic('<path d="M21 3L3 10.5l7 3 3 7z"/><path d="M21 3L10 13.5"/>')+'</button>';
 const xpB='<button type="button" class="xpb" aria-expanded="'+xpn+'" aria-label="Développer ou réduire la fiche">'+ic('<path d="M6 9l6 6 6-6"/>')+'</button>';
 const top=x.wl?'<div class="ib"><button type="button" class="pri own">✓ Je l\'ai ! Ajouter à ma collection</button>'+xpB+'</div>':'<div class="ib">'+eyeB+plB+xpB+'</div>';
 const has=v=>{const t=String(v==null?"":v).trim();return t!==""&&t!=="—"},ir=(ic,lb,v)=>'<div class="fi-r"><span class="fi-k" aria-hidden="true">'+ic+'</span><span class="fi-l">'+lb+'</span><span class="fi-v">'+v+'</span></div>';
 const infoRows=(has(x.g)?ir(M?"🎵":"🎭",M?"Style":"Genre",esc(x.g)):"")+(!M&&!B&&has(x.a)?ir("👥","Avec",esc(x.a)):"")+(has(x.p)?ir("🏢",M?"Label":B?"Éditeur":"Production",esc(x.p)):"")+(has(x.s)?ir("📀",B?"Format":"Support",esc(x.s)):"")+(M&&(x.pay||x.cat||x.etat)?ir("💿","Pressage",esc([x.pay,x.cat,x.etat].filter(Boolean).join(" · "))):"")+(M&&(x.pp!=null||x.vl!=null)?ir("💶","Prix",esc([x.pp!=null?"payé "+eur(x.pp):"",x.vl!=null?"valeur "+eur(x.vl):""].filter(Boolean).join(" · "))):"")+(!M&&has(x.sg)?ir("🔗",B?"Saga ou série de livres":"Partie de",'<button type="button" class="sgl" data-sg="'+esc(x.sg)+'">'+esc(x.sg)+'</button>'):"")+ir("📅","Ajouté le",esc(new Date(dAdd(x)).toLocaleDateString("fr-FR"))),infoBlock=infoRows?'<div class="fi-box">'+infoRows+'</div>':"";
 const ovBlock=x.ov?'<div class="more-t"><div class="mh">'+(M?"Liste des titres":B?"Résumé":"Synopsis")+'</div>'+(M?tlHTML(x.ov):'<p class="ov">'+esc(x.ov)+'</p>')+'</div>':"",ratingBlock=x.wl?"":'<div class="rt">'+rt(x.n)+'</div>';const rows2=(x.wl||(!S&&!vup))?"":'<div class="ac vr'+(S?"":" nw")+'">'+vup+'</div>'+(S?'<div class="ac vr"><span class="sp">Saisons possédées</span><b>'+esc(ow)+' / '+esc(x.ns||ow?x.ns||ow:"?")+'</b></div>':"");
 return `<div class="it ${Object.prototype.hasOwnProperty.call(SC,x.s)?SC[x.s]:""}${open?" open"+(xpOpen.has(x.id)?" xp":""):""}" data-id="${esc(x.id)}" tabindex="0"><div class="rw">${x.pi?`<img class="pz${M?" sq":""}" loading="lazy" alt="" onerror="this.remove()" src="${esc(pimg(x.pi,gridOn()?(gcols<=2?"w500":"w342"):"w154"))}">`:""}<div class="rb"><div class="top"><div class="t">${esc(x.t)}</div><span class="nt">${x.wl?"":nl(x.n)}</span></div><div class="m">${((pre,suf)=>esc(pre)+(x.s?(pre?", ":"")+'<span class="fm">'+esc(x.s)+'</span>':"")+esc(suf))([x.r,x.y,S?(x.ns?(own(x)+" / "+x.ns+" saison"+(x.ns>1?"s":"")):""):M?(x.d?x.d+" min":""):B?(x.d?x.d+" p.":""):fmt(x.d),S?(x.ownedEpisodes!==undefined?x.ownedEpisodes+" / "+(x.episodesTotal||x.ne||0)+" épisodes possédés":(x.ne?x.ne+" épisodes":"")):""].filter(Boolean).join(", "),(S?(seen(x)?" · ✓ terminée":prog(x)?" · en cours "+sw+"/"+own(x):""):(x.vu?(M?" · ✓ écouté":B?" · ✓ lu":" · ✓ vu"):""))+(x.l?" · prêté à "+x.l.n:""))}</div>${ratingBlock}</div></div>${top}<div class="d">${infoBlock}${acts?`<div class="ac">${acts}</div>`:""}${rows2}${ovBlock}<textarea class="cm" rows="2" placeholder="Commentaire, souvenir, état du disque…">${esc(x.c||"")}</textarea><p><a href="${esc(M?"https://musicbrainz.org/search?type=release_group&query="+encodeURIComponent(x.r+" "+x.t):B?"https://www.babelio.com/resrecherche.php?item_recherche=livres&Recherche="+encodeURIComponent((x.t+" "+(x.r||"")).trim()).replace(/%20/g,"+"):yurl(x.t))}" target="_blank" rel="noopener">${M?"MusicBrainz":B?"Babelio":"Allociné"}</a>${B?"":M?` · <a class="clp" href="${esc("https://www.youtube.com/results?search_query="+encodeURIComponent(((x.r||"")+" "+x.t+" clip officiel").trim()).replace(/%20/g,"+"))}" target="_blank" rel="noopener">▶ Clip</a> · <a class="clp" href="${esc("https://www.discogs.com/search/?type=all&q="+encodeURIComponent((x.cat||((x.r||"")+" "+x.t)).trim()))}" target="_blank" rel="noopener">Discogs</a>`:` · <a class="trl" href="${esc(trlLink(x))}" target="_blank" rel="noopener">▶ Bande annonce</a>`}</p>${x.v?'<p class="w">Ajouté depuis l\'appli : infos à vérifier <button class="z vfy">✓ C\'est vérifié</button></p>':""}<div class="fbar"><button class="z0 del" type="button" title="${x.wl?"Retirer de mes souhaits":"Retirer de la collection"}" aria-label="${x.wl?"Retirer de mes souhaits":"Retirer de la collection"}"><svg class="tri" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/></svg></button><button class="edit-item" type="button" title="Modifier la fiche" aria-label="Modifier la fiche"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H6.5A2.5 2.5 0 0 0 4 5.5v13A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V11"/><path d="M18.4 2.6a1.9 1.9 0 0 1 2.7 2.7L12 14.4 8.5 15.5l1.1-3.5z"/></svg></button></div></div></div>`}
function refresh(id,open){const f=D.find(x=>x.id===id),c=card(id);if(f&&c)c.outerHTML=rowHTML(f,open===undefined?c.classList.contains("open"):open)}
function draw(){
  {const qv=$("q").value,hasF=document.activeElement===$("q");if(qv&&$("q").hidden)qOpen(true);else if(!qv&&!$("q").hidden&&!hasF)qOpen(false)}
 const q=sk($("q").value.trim()),g=$("g").value,s=$("s").value,f=cmp[s],du=[...dus].join("|"),dc=[...decs].join("|"),nm=$("nm").value,fr=key($("fr").value.trim()),fa=key($("fa").value.trim()),st=$("st").value,W=view==="w";
 let r=D.filter(x=>isT(x)&&W===!!x.wl&&(!q||qHay(x).includes(q))&&(!g||x.g.split(" / ").includes(g))&&(!sup.size||sup.has(x.s))&&(!nn||x.n===undefined)&&(!dus.size||dus.has(tr(x.d)))&&(!decs.size||decs.has(String(dec(x.y))))&&(!nm||x.n>=+nm)&&(!fr||key(x.r).includes(fr))&&(!fa||key(x.a).includes(fa))&&(!st||(st==="vu"?seen(x):st==="nv"?!seen(x):st==="en"?prog(x):x.l)));
 r.sort((a,b)=>{let p=f(a),c=f(b);if(p===""&&c!=="")return 1;if(c===""&&p!=="")return -1;const z=typeof p==="number"?p-c:String(p).localeCompare(String(c),"fr");return (asc?z:-z)||(s==="sg"?(a.y||0)-(b.y||0):0)||key(a.t).localeCompare(key(b.t),"fr")});
 const na=[g,du,dc,nm,fr,fa,st,$("su").value].filter(Boolean).length+(nn?1:0);{const b=$("fbn");b.textContent=na||"";b.hidden=!na;$("fb").setAttribute("aria-label",na?"Filtres ("+na+" actifs)":"Filtres")}
 const T=D.filter(isT),N=T.filter(x=>!x.wl).length,tot=W?T.length-N:N,wd=typ==="s"?" série":typ==="m"?" album":typ==="b"?" livre":" film";
 $("n").textContent=tot?r.length+(W?" souhait":wd)+(r.length>1?"s":"")+" sur "+tot+(W?"":count()):"";
 const grouped=!!tot&&s!=="t";
 const rendered=grouped?(()=>{let html="",last=null;r.forEach(x=>{const label=sortGroup(x,s);if(label!==last){html+='<div class="sort-group"'+(RK[s]?' data-i="'+esc(RK[s](x))+'"':"")+'>'+esc(label)+'</div>';last=label}html+=rowHTML(x)});return html})():r.map(x=>rowHTML(x)).join("");
 $("l").innerHTML=!tot?(W?'<div class="e">Ta liste de souhaits est vide.<br>Appuie sur <b>+</b> pour noter '+(typ==="b"?"les livres":typ==="m"?"les albums":typ==="s"?"les séries":"les films")+' que tu cherches.</div>':(typ==="m"?'<div class="e">Aucun album pour l\'instant.<br>Appuie sur <b>+</b> pour en ajouter un.</div>':typ==="b"?'<div class="e">Aucun livre pour l\'instant.<br>Appuie sur <b>+</b> pour en ajouter un.</div>':typ==="s"?'<div class="e">Aucune série pour l\'instant.<br>Appuie sur <b>+</b> pour en ajouter une.</div>':'<div class="e">Ta médiathèque est vide.<br>Appuie sur <b>+</b> pour ajouter un film,<br>ou sur ⚙︎ pour importer un CSV.</div>')):r.length?rendered:'<div class="e">'+(typ==="s"?"Aucune série":"Aucun "+(typ==="m"?"album":typ==="b"?"livre":"film"))+' ne correspond.</div>';
 {const u=$("up");if(u)u.hidden=!(r.length&&(view==="c"||view==="w"))}if(view==="h")dash();if(view==="r")recents();bkCheck()}
/* ---------- notes, vu, prêts, commentaires ---------- */
function rate(id,v){const f=D.find(x=>x.id===id);if(!f)return;if(v===""||f.n===+v)delete f.n;else f.n=+v;put(f);
 const c=card(id);if(c){c.querySelector(".rt").innerHTML=rt(f.n);c.querySelector(".nt").textContent=nl(f.n)}
 $("n").textContent=$("n").textContent.replace(/ · \d+ notés?$/,"")+count()}
/* ---------- récupération des visuels et résumés (films, séries, livres, albums) ----------
   Règle d'or : on ne remplit QUE les champs vides, on n'écrase jamais ce que tu as saisi ou corrigé. */
const hasTxt=v=>v!==undefined&&v!==null&&String(v).trim()!=="";
const imgOK=u=>new Promise(r=>{const i=new Image(),t=setTimeout(()=>{i.src="";r(false)},10000);i.onload=()=>{clearTimeout(t);r(true)};i.onerror=()=>{clearTimeout(t);r(false)};i.src=u});
const sagaClean=s=>String(s||"").replace(/^\s*(saga|collection|trilogie|franchise)\s+(du\s+|de\s+la\s+|des\s+|de\s+|d['’]\s*|l['’]\s*)?/i,"").replace(/\s*[-–:]?\s*\(?\b(saga|collection|trilogie|franchise)\b\)?\s*$/i,"").trim();
function fillGaps(f,p){let n=0;for(const k of["pi","ov","r","y","d","g","a","p"])if(!hasTxt(f[k])&&hasTxt(p[k])){f[k]=p[k];n++}if(f.k!=="s"&&f.sg===undefined&&p.sg!==undefined){f.sg=p.sg;n++}return n}
/* films et séries : TMDB (clé perso) — affiche, synopsis, + genre, acteurs, réalisateur, durée, production si vides */
async function patchVideo(f){const S=f.k==="s",nms=x=>[x.title,x.original_title,x.name,x.original_name];
 const r=(await tget(S?"/search/tv":"/search/movie",{query:f.t,language:"fr-FR",include_adult:"false"})).results||[];
 /* on n'accepte qu'un titre vraiment proche : pas d'affiche plutôt qu'une mauvaise affiche */
 const sc=r.filter(x=>tmScore(f.t,nms(x))>=60).map(x=>({x,s:rank(f.t,f.y,nms(x),(x.release_date||x.first_air_date||"").slice(0,4),x.vote_count,x.popularity,x.poster_path)})).sort((a,b)=>b.s-a.s),m=(sc[0]||{}).x;
 if(!m)return null;
 let d=null;try{d=await tget((S?"/tv/":"/movie/")+m.id,{language:"fr-FR",append_to_response:"credits"})}catch(e){if(e&&e.status===401)throw e}
 const cr=(d&&d.credits)||{},z=d||m,yr=(z.release_date||z.first_air_date||"").slice(0,4),pc=S?((z.production_companies&&z.production_companies.length)?z.production_companies:(z.networks||[])):(z.production_companies||[]);
 return{pi:z.poster_path||m.poster_path||"",ov:z.overview||m.overview||"",
  r:S?(z.created_by||[]).map(x=>x.name).join(", "):(cr.crew||[]).filter(x=>x.job==="Director").map(x=>x.name).join(", "),
  g:(z.genres||[]).slice(0,3).map(x=>x.name).join(" / "),a:(cr.cast||[]).slice(0,5).map(x=>x.name).join(", "),
  p:pc.slice(0,3).map(x=>x.name).join(", "),d:S?((z.episode_run_time||[])[0]||(z.last_episode_to_air||{}).runtime||""):(z.runtime||""),y:+yr||"",sg:S?undefined:(d?sagaClean((d.belongs_to_collection||{}).name):undefined)}}
/* livres : Google Livres + Open Library (sans clé) — couverture, résumé, + auteur, année, pages, éditeur si vides */
async function patchBook(f){const t=f.t,au=f.r||"",n=f.isbn?isbnNorm(f.isbn):null,q=v=>String(v||"").replace(/"/g," ").replace(/\s+/g," ").trim();
 const rs=await Promise.allSettled([n?isbnGB(n):[],n?isbnOL(n):[],
  gbSearch('intitle:"'+q(t)+'"'+(au?' inauthor:"'+q(au)+'"':""),8),
  olSearch("title="+encodeURIComponent(q(t))+(au?"&author="+encodeURIComponent(q(au)):""))]);
 const bad=rs.filter(r=>r.status==="rejected");
 if(bad.length>=(n?4:2)&&rs.every((r,i)=>r.status==="rejected"||(!n&&i<2)))throw bad[0].reason;
 const val=i=>rs[i].status==="fulfilled"?rs[i].value:[],ln=sk(au).split(" ").filter(Boolean).pop()||"";
 const exact=[...val(0),...val(1)]; /* même ISBN = même édition */
 const near=rankBooks(t,dedupBooks([...val(2),...val(3)]),au).filter(x=>tmScore(t,[x.titre])>=60&&(!ln||!x.realisateur||sk(x.realisateur).includes(ln)));
 const p={},take=(k,v)=>{if(!hasTxt(p[k])&&hasTxt(v))p[k]=v};
 [...exact,...near].forEach(x=>{take("pi",x.affiche);take("ov",x.synopsis);take("r",x.realisateur);take("g",x.genre)});
 /* année, pages, éditeur : seulement la même édition (ISBN) ou la meilleure correspondance */
 [...exact,...near.slice(0,1)].forEach(x=>{take("y",+x.annee||"");take("d",+x.duree||"");take("p",x.production)});
 if(!hasTxt(f.ov)&&!p.ov){try{const r=await bookSyn(t,au,n);if(r.length)p.ov=r[0].synopsis}catch(e){}}
 return p}
/* albums : MusicBrainz + Cover Art Archive (sans clé) — pochette, liste des titres, + style, année si vides */
async function patchMusic(f){let rg=String(f.pi||"").startsWith("mb:")?f.pi.slice(3):"",p={};
 if(!rg||!hasTxt(f.g)||!hasTxt(f.y)){
  let list=await mbz(f.t,f.y||"",f.r||"");
  if(!list.length&&f.y){await sleep(1100);list=await mbz(f.t,"",f.r||"")}
  const x=list.find(z=>tmScore(f.t,[z.titre])>=60&&(!f.r||tmScore(f.r,[z.realisateur])>=50));
  if(x){const id=String(x.affiche).slice(3);
   if(!rg)rg=id;
   if(!f.pi&&await imgOK(pimg(x.affiche,"w154")))p.pi=x.affiche;
   p.g=x.genre;p.y=+x.annee||""}}
 if(rg&&!hasTxt(f.ov)){try{await sleep(1100);const t=await mbTracks(rg);if(t)p.ov=t}catch(e){}}
 return p}
/* une fiche : renvoie true (complétée), false (rien trouvé), null (erreur réseau, on pourra réessayer) */
async function enrich(f,bulk){
 if(!bulk&&(f.k==="m"||f.k==="b"))return false;
 if(f.eq&&!bulk)return false;
 const fn=f.k==="m"?patchMusic:f.k==="b"?patchBook:patchVideo;
 if(fn===patchVideo&&!tkey())return false;
 try{const p=await fn(f),n=p?fillGaps(f,p):0;
  if(n)delete f.eq;else f.eq=1;
  quiet=1;put(f);quiet=0;return n>0}
 catch(e){quiet=0;enrich.err=e;return null}}
let fOpen=false;
function toggleCard(it){const o=!it.classList.contains("open");
 if(o)$("l").querySelectorAll(".it.open").forEach(c=>{if(c!==it)c.classList.remove("open")});
 it.classList.toggle("open",o);resetMore();
 if(o){if(!fOpen){try{history.pushState({f:1},"");fOpen=true}catch(e){}}const h=document.querySelector("header").offsetHeight+(parseFloat(getComputedStyle(document.documentElement).paddingTop)||0);
  window.scrollTo({top:Math.max(0,it.getBoundingClientRect().top+window.scrollY-h-8),behavior:"smooth"})}
 else if(fOpen){fOpen=false;try{history.back()}catch(e){}}
 return o}
$("l").onclick=e=>{const it=e.target.closest(".it");if(!it)return;const id=it.dataset.id,f=D.find(x=>x.id===id);if(!f)return;
 if(e.target.closest(".edit-item")){e.stopPropagation();const f=D.find(x=>x.id===id);if(f)editItem(f);return}
 if(e.target.closest(".vfy")){delete f.v;put(f);refresh(id);return}
 if(e.target.closest(".del")){askDel(id);return}
 if(e.target.closest(".sdn,.sin,.sall")){const all=e.target.closest(".sall"),was=seen(f);let w=f.sw||0;w=all?own(f):Math.max(0,Math.min(own(f)||99,w+(e.target.closest(".sin")?1:-1)));w?f.sw=w:delete f.sw;if(f.k==="s"){if(seen(f)){if(!f.vu)f.vu=today();if(!was)f.vc=f.vc?f.vc+1:1}else{delete f.vu;if(was&&!f.vc)f.vc=1}}put(f);refresh(id);return}
 const h=e.target.closest(".rt [data-v]");if(h){rate(id,h.dataset.v);return}
 if(e.target.closest(".rt"))return;
 if(e.target.closest(".xpb")){const o=it.classList.toggle("xp");o?xpOpen.add(id):xpOpen.delete(id);const bx=it.querySelector(".xpb");if(bx)bx.setAttribute("aria-expanded",String(o));return}
 if(e.target.closest(".sun")){delete f.sw;delete f.vu;delete f.vc;put(f);refresh(id);return}
 if(e.target.closest(".vcp")){f.vc=(f.vc>1?f.vc:1)+1;f.vu=today();put(f);refresh(id);return}if(e.target.closest(".vcm")){if(f.vc>1){f.vc--;if(f.vc<2)delete f.vc}put(f);refresh(id);return}if(e.target.closest(".vub")){if(f.vu){delete f.vu;delete f.vc}else f.vu=today();put(f);refresh(id);return}
 if(e.target.closest(".lnb")){if(f.l)delete f.l;else{const n=(prompt("Prêté à qui ?")||"").trim();if(!n)return;f.l={n,d:today()}}put(f);refresh(id);return}
 if(e.target.closest(".own")){delete f.wl;f.da=Date.now();put(f);lists();draw();return}
 if(e.target.closest(".rw")){const o=toggleCard(it);if(o)trlPrep(it,f);if(o&&!f.pi&&!f.eq)enrich(f).then(ok=>{if(ok)refresh(id)});
  if(o&&f.k==="m"&&!f.ov&&(f.pi||"").startsWith("mb:")&&!tq.has(id)){tq.add(id);mbTracks(f.pi.slice(3)).then(t=>{if(t){f.ov=t;put(f);refresh(id)}}).catch(()=>{})}}};
$("l").onchange=e=>{const it=e.target.closest(".it");if(!it)return;const id=it.dataset.id,f=D.find(x=>x.id===id),t=e.target;if(!f)return;
 if(t.classList.contains("sup")){f.s=t.value;put(f);refresh(id)}
 else if(t.classList.contains("vd")){if(t.value){if(t.value!==f.vu)f.vc=(f.vc>1?f.vc:1)+1;f.vu=t.value}else{delete f.vu;delete f.vc}put(f);refresh(id)}
 else if(t.classList.contains("cm")){const v=t.value.trim();v?f.c=v:delete f.c;put(f)}};
$("l").onkeydown=e=>{if(e.key==="Enter"&&e.target.classList.contains("it"))toggleCard(e.target)};
window.addEventListener("popstate",()=>{if(fOpen){fOpen=false;$("l").querySelectorAll(".it.open").forEach(c=>c.classList.remove("open"));resetMore()}});
(()=>{let x0,y0,t0,it0=null;const L=$("l");
L.addEventListener("touchstart",e=>{const it=e.target.closest(".it.open");if(!it||e.touches.length>1||e.target.closest(".rt,textarea,select,input,button,a")){it0=null;return}it0=it;x0=e.touches[0].clientX;y0=e.touches[0].clientY;t0=Date.now()},{passive:true});
L.addEventListener("touchend",e=>{if(!it0)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0,it=it0;it0=null;
 if(Math.abs(dx)>90&&Math.abs(dy)<45&&Date.now()-t0<700&&it.classList.contains("open"))toggleCard(it)},{passive:true})})();
$("synA").onclick=()=>{const t=$("fT").value.trim();if(!t){$("synS").textContent="Mets d'abord un titre.";return}window.open(yurl(t),"_blank","noopener");$("synS").textContent="Allociné ne se laisse pas lire depuis l'appli : copie le synopsis là-bas, reviens ici et colle-le dans la case."};
$("upb").onclick=()=>window.scrollTo({top:0,behavior:"smooth"});
/* ---------- onglets, ce soir, stats ---------- */
/* ---------- accueil : dashboard (données réelles uniquement) ---------- */
/* date d'ajout : si elle manque (anciens imports), on prend la date du premier import CSV de l'appli (22 nov. 2026) */
const DA0=new Date(2026,10,22,12,0,0).getTime(),dAdd=x=>{const v=typeof x.da==="number"?x.da:Date.parse(x.da);return v||DA0};
const eur=v=>String(Math.round(v*100)/100).replace(".",",")+" €",nuM=v=>{v=String(v==null?"":v).trim().replace(/[€\s]/g,"").replace(",",".");if(!v)return undefined;const n=parseFloat(v);return isFinite(n)&&n>=0?n:undefined};
/* vocabulaire par média : film / série / album / livre (accord au féminin pour « série ») */
const NOM={f:{d:"ce film",e:""},s:{d:"cette série",e:"e"},m:{d:"cet album",e:""},b:{d:"ce livre",e:""}},nom=x=>NOM[(x&&x.k)||"f"]||NOM.f;
let rMode=null,rMonth=null,rFrom=null;
const CHEV='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
/* « Mon activité » : les 6 listes du mois en cours (tuiles du dashboard ET page liste) */
function actSet(ymX){const oc=D.filter(x=>!x.wl),ym=ymX||today().slice(0,7),tp=x=>x.k||"f",
 vuM=x=>typeof x.vu==="string"&&x.vu.slice(0,7)===ym,rd=dAdd,
 addM=x=>{const d=new Date(rd(x));return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")===ym},
 VB={f:"Vu le",s:"Terminée le",m:"Écouté le",b:"Lu le"},byT=k=>oc.filter(x=>tp(x)===k&&vuM(x)),vd=x=>Date.parse(x.vu)||0,
 mk=(id,lb,it,dt,vb)=>({id,lb,it:it.sort((p,q)=>dt(q)-dt(p)),dt,vb});
 return[mk("add","Nouveaux ajouts",oc.filter(addM),rd,()=>"Ajouté le"),
  mk("f","Films visionnés",byT("f"),vd,()=>VB.f),mk("s","Séries terminées",byT("s"),vd,()=>VB.s),
  mk("m","Albums écoutés",byT("m"),vd,()=>VB.m),mk("b","Livres terminés",byT("b"),vd,()=>VB.b)]}
function dash(){const el=$("hv");if(!el)return;
 const eye='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  star='<svg viewBox="0 0 24 24" class="st" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1L3.2 9.6l6.1-.8z"/></svg>',
  T=[["f","🎬","Films","vus"],["s","📺","Séries","terminées"],["m","🎵","Musique","écoutés"],["b","📚","Livres","lus"]],cnt={};
 const cards=T.map(([k,ic,nm,vl])=>{
  const C=D.filter(x=>(x.k||"f")===k&&!x.wl),n=C.length,vu=C.filter(seen).length,nt=C.filter(x=>x.n!==undefined),av=nt.length?(nt.reduce((t,x)=>t+x.n,0)/nt.length).toFixed(1).replace(".",","):"—";cnt[k]=n;
  return '<button type="button" class="dc" data-y="'+k+'" aria-label="'+nm+" : "+n+" ; "+vu+" "+vl+" ; note moyenne "+av+'"><span class="dcl"><span class="dci" aria-hidden="true">'+ic+'</span><span class="dcm">'+nm+'</span></span><span class="dcv"><b class="dcn">'+n+'</b><span class="dcr"><span class="dcs">'+eye+vu+'</span><span class="dcs">'+star+av+'</span></span></span></button>'}).join("");
 /* répartition : anneau + légende (couleurs fournies par le thème : --d1 à --d4) */
 const tot=T.reduce((t,[k])=>t+cnt[k],0),R=46,CI=2*Math.PI*R,order=T.filter(([k])=>cnt[k]>0).sort((a,b)=>cnt[b[0]]-cnt[a[0]]);let off=0;
 const segs=order.map(([k])=>{const len=CI*cnt[k]/tot,gap=order.length>1?Math.min(2,len*.4):0,dash_=Math.max(len-gap,.1);
  const s='<circle class="sg-'+k+'" cx="60" cy="60" r="'+R+'" fill="none" stroke-width="16" stroke-dasharray="'+dash_.toFixed(2)+" "+(CI-dash_).toFixed(2)+'" stroke-dashoffset="'+(-off).toFixed(2)+'" transform="rotate(-90 60 60)"/>';off+=len;return s}).join("");
 const leg=order.map(([k,ic,nm])=>'<li><i class="dzp bg-'+k+'"></i><span class="dzn">'+nm+'</span><span class="dzv"><b>'+cnt[k]+'</b><em>'+(cnt[k]/tot*100).toFixed(1).replace(".",",")+' %</em></span></li>').join("");
 const tm=dAdd,
  oc=D.filter(x=>!x.wl),AS=actSet(),left=T.map(([k,ic,nm])=>[ic,oc.filter(x=>(x.k||"f")===k&&!seen(x)).length,k,nm]),
  dec=oc.filter(seen).length,pile=oc.length-dec,pct=oc.length?Math.round(dec/oc.length*100):0,
  rec=T.map(([k,ic])=>{const L=D.filter(x=>(x.k||"f")===k&&!x.wl).sort((p,q)=>tm(q)-tm(p));return L.length?{x:L[0],ic}:null}).filter(Boolean);
 el.innerHTML='<div class="dg">'+cards+'</div>'
  +(tot?'<section class="dz"><div class="dzh"><h2>Ma Collection</h2><button type="button" class="dzar" data-go="t" aria-label="Ouvrir les statistiques de ma collection">'+CHEV+'</button></div>'
   +'<div class="dzr"><div class="dzd" role="img" aria-label="Répartition des '+tot+' éléments"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="dzt" cx="60" cy="60" r="46" fill="none" stroke-width="16"/>'+segs+'</svg><span class="dzc"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5L12 4.5l8 7M6 10.5V19.5h12V10.5"/><path d="M10.5 12.5v4l3.5-2z"/></svg><b>'+tot+'</b><span>éléments</span></span></div><ul class="dzl">'+leg+'</ul></div></section>':'')
  +'<section class="da"><div class="dar"><h2 class="dah">Mon activité</h2><button type="button" class="dzar" data-go="hist" aria-label="Historique de mon activité, mois par mois">'+CHEV+'</button></div><div class="dag">'+AS.map(t=>'<button type="button" class="dat" data-act="'+t.id+'" aria-label="'+t.lb+" ce mois : "+t.it.length+'"><b>'+t.it.length+'</b><span>'+t.lb+'</span></button>').join("")+'<div class="dac" aria-hidden="true"><svg viewBox="0 0 100 100"><polygon points="50,5 95,38 78,92 22,92 5,38"/></svg><b>'+new Date().toLocaleDateString("fr-FR",{month:"long"})+'</b><small>'+new Date().getFullYear()+'</small></div></div></section>'
  +(oc.length?'<section class="dp" data-go="s"><div class="dph"><span class="dpt">À découvrir</span><button type="button" class="dzar" data-go="s" aria-label="Ouvrir Ce soir : '+pile+' élément'+(pile>1?"s":"")+' à découvrir">'+CHEV+'</button></div><b class="dpn">'+pile+" élément"+(pile>1?"s":"")+'</b><span class="dpbar"><i style="width:'+pct+'%"></i></span><span class="dpr"><span>'+dec+" découvert"+(dec>1?"s":"")+'</span><span>'+oc.length+' au total</span></span><span class="dpm">'+left.map(([ic,n,k,nm])=>'<button type="button" class="dpb" data-nv="'+k+'" aria-label="'+({f:"Films pas encore vus",s:"Séries pas encore terminées",m:"Albums pas encore écoutés",b:"Livres pas encore lus"})[k]+' : '+n+'"><span aria-hidden="true">'+ic+" "+n+'</span></button>').join("")+'</span></section>':'')
  +(rec.length?'<section class="dl"><div class="dlh"><h2>Derniers ajouts</h2><button type="button" class="dzar" data-go="r" aria-label="Voir tous les derniers ajouts">'+CHEV+'</button></div><div class="dlr">'
   +rec.map(({x,ic})=>'<button type="button" class="dlc" data-y="'+(x.k||"f")+'" data-rc="1" aria-label="'+esc(x.t)+'">'+(x.pi?'<img alt="" loading="lazy" onerror="this.remove()" src="'+esc(pimg(x.pi,"w342"))+'">':'<span class="dlt">'+esc(x.t)+'</span>')+'<span class="dlk" aria-hidden="true">'+ic+'</span></button>').join("")+'</div></section>':'')}
/* ---------- page « Derniers ajouts » : les 5 dernières œuvres de chaque média ---------- */
function actList(){const el=$("rv"),A=actSet(rMonth).find(t=>t.id===rMode);if(!A){rMode=null;recents();return}
 const TI={f:"🎬",s:"📺",m:"🎵",b:"📚"},mo=(rMonth?new Date(+rMonth.slice(0,4),+rMonth.slice(5)-1,1):new Date()).toLocaleDateString("fr-FR",{month:"long",year:"numeric"}),fdm=ms=>new Date(ms).toLocaleDateString("fr-FR"),n=A.it.length,cur=!rMonth||rMonth===today().slice(0,7);
 el.innerHTML='<div class="rh"><button type="button" class="dzb" data-go="'+(rFrom==="hist"?"hist":"h")+'">‹ '+(rFrom==="hist"?"Historique":"Accueil")+'</button><h2>'+esc(A.lb)+'</h2></div>'
  +'<section class="dl rs"><div class="dlh"><h2>'+esc(mo)+" · "+n+" œuvre"+(n>1?"s":"")+'</h2></div>'
  +(n?'<ul class="rl">'+A.it.map(x=>{const k=x.k||"f";return'<li><button type="button" class="rr" data-y="'+k+'"'+(A.id==="add"?' data-rc="1"':"")+' aria-label="'+esc(x.t)+'"><span class="rth">'+(x.pi?'<img alt="" loading="lazy" onerror="this.remove()" src="'+esc(pimg(x.pi,"w154"))+'">':'<span class="rtx">'+TI[k]+'</span>')+'</span><span class="ri"><b>'+esc(x.t)+'</b><em>'+esc(TI[k]+" "+[x.y,String(x.r||"").split(/[,;/]/)[0].trim()].filter(Boolean).join(" · "))+'</em><small>'+A.vb(x)+" "+fdm(A.dt(x))+'</small></span></button></li>'}).join("")+'</ul>':'<p class="rn">'+(cur?"Rien ce mois-ci pour l’instant.":"Rien ce mois-là.")+'</p>')+'</section>'}
/* historique de « Mon activité » : un bloc par mois, les 6 compteurs, chacun ouvre sa liste */
function actHist(){const el=$("rv"),oc=D.filter(x=>!x.wl),cur=today().slice(0,7),mk=ms=>{const d=new Date(ms);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")};
 let lo=cur;oc.forEach(x=>{const m=mk(dAdd(x));if(m<lo)lo=m;if(typeof x.vu==="string"&&/^\d{4}-\d{2}/.test(x.vu)){const v=x.vu.slice(0,7);if(v<lo)lo=v}});
 const ms=[];let y=+lo.slice(0,4),m=+lo.slice(5);while((y+"-"+String(m).padStart(2,"0"))<=cur&&ms.length<60){ms.push(y+"-"+String(m).padStart(2,"0"));if(++m>12){m=1;y++}}
 const SL={add:"Ajouts",f:"Films",s:"Séries",m:"Albums",b:"Livres"},mn=k=>new Date(+k.slice(0,4),+k.slice(5)-1,1).toLocaleDateString("fr-FR",{month:"long",year:"numeric"});
 const blocks=ms.reverse().map(k=>{const S=actSet(k);if(k!==cur&&!S.some(t=>t.it.length))return"";
  return'<section class="dl rs"><div class="dlh"><h2>'+esc(mn(k))+'</h2></div><div class="hmg">'+S.map(t=>'<button type="button" class="hmc" data-hm="'+k+'" data-act="'+t.id+'"'+(t.it.length?"":" disabled")+' aria-label="'+esc(t.lb+" "+mn(k)+" : "+t.it.length)+'"><b>'+t.it.length+'</b><span>'+SL[t.id]+'</span></button>').join("")+'</div></section>'}).join("");
 el.innerHTML='<div class="rh"><button type="button" class="dzb" data-go="h">‹ Accueil</button><h2>Mon activité</h2></div>'+blocks}
function recents(){const el=$("rv");if(!el)return;if(rMode==="hist"){actHist();return}if(rMode){actList();return}
 const T=[["f","🎬","Films"],["s","📺","Séries"],["m","🎵","Musique"],["b","📚","Livres"]],fd=ms=>new Date(ms).toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"});
 el.innerHTML='<div class="rh"><button type="button" class="dzb" data-go="h">‹ Accueil</button><h2>Derniers ajouts</h2></div>'
  +T.map(([k,ic,nm])=>{const L=D.filter(x=>(x.k||"f")===k&&!x.wl).sort((p,q)=>dAdd(q)-dAdd(p)).slice(0,5);
   return '<section class="dl rs"><div class="dlh"><h2>'+ic+" "+nm+'</h2>'+(L.length?'<button type="button" class="dzb" data-y="'+k+'" data-rc="1">Voir tout ›</button>':'')+'</div>'
    +(L.length?'<ul class="rl">'+L.map(x=>'<li><button type="button" class="rr" data-y="'+k+'" data-rc="1" aria-label="'+esc(x.t)+'"><span class="rth">'+(x.pi?'<img alt="" loading="lazy" onerror="this.remove()" src="'+esc(pimg(x.pi,"w154"))+'">':'<span class="rtx">'+ic+'</span>')+'</span><span class="ri"><b>'+esc(x.t)+'</b><em>'+esc([x.y,String(x.r||"").split(/[,;/]/)[0].trim()].filter(Boolean).join(" · "))+'</em><small>Ajouté le '+fd(dAdd(x))+'</small></span></button></li>').join("")+'</ul>':'<p class="rn">Rien pour l’instant.</p>')+'</section>'}).join("")}
function resetSoir(){["sdu","sgn","sdir","sact"].forEach(i=>{const e=$(i);if(e)e.value=""});$("sst").selectedIndex=0;$("pick").innerHTML='<div class="e">Règle tes envies, puis tire au sort.<br>Les titres prêtés sont exclus.</div>';lp=null}
function setView(v){resetMore();if(view==="s"&&v!=="s")resetSoir();view=v;document.body.dataset.view=v;applyGrid();document.querySelectorAll("#tb button[data-t]").forEach(b=>b.classList.toggle("on",b.dataset.t===v));
 $("l").hidden=!(v==="c"||v==="w");$("hv").hidden=v!=="h";$("sv").hidden=v!=="s";$("tv").hidden=v!=="t";$("rv").hidden=v!=="r";
 if(v==="t")stats();draw();window.scrollTo(0,0)}
function setType(t){typ=t;resetMore();dus.clear();document.body.dataset.t=t;["du","dc","nm","fr","fa","q","g","su","st","sdu","sgn"].forEach(i=>{const e=$(i);if(e)e.value=""});$("sst").selectedIndex=0;$("s").value="t";asc=true;$("o").textContent=lab();$("pn").hidden=true;$("fb").setAttribute("aria-expanded","false");qOpen(false);qMode="*";window.scrollTo(0,0);sup.clear();nn=false;dus.clear();dubRefresh();decs.clear();dcbRefresh();document.querySelectorAll(".chip[data-k]").forEach(b=>b.setAttribute("aria-pressed","false"));$("v").setAttribute("aria-pressed","false");const S=t==="s";document.querySelectorAll("#ty button[data-y]").forEach(b=>b.classList.toggle("on",b.dataset.y===t));
 $("du").value="";$("sdu").value="";$("sdir").value="";$("sact").value="";$("q").value="";$("dice").textContent=S?"🎲 Tire-moi une série":"🎲 Tire-moi un film";
 $("sst").options[0].textContent=S?"Pas terminées":"Pas encore vus";$("sst").options[1].textContent="Vus ou non";$("st").innerHTML=S?'<option value="">Vues ou non</option><option value="vu">Terminées</option><option value="en">En cours</option><option value="nv">Pas terminées</option><option value="pr">Prêtées</option>':'<option value="">Vus ou non</option><option value="vu">Vus</option><option value="nv">Pas encore vus</option><option value="pr">Prêtés</option>';
 $("pick").innerHTML='<div class="e">Règle tes envies, puis tire au sort.<br>Les titres prêtés sont exclus.</div>';lp=null;musicUI(t==="m");bookUI(t==="b");sagaUI(t);lists();dubRefresh();draw();if(view==="t")stats()}
$("ty").onclick=e=>{const b=e.target.closest("button[data-y]");if(!b)return;if(b.dataset.y!==typ)setType(b.dataset.y);if(view==="h"||view==="r")setView("c")};
$("hm").onclick=()=>{if(view!=="h")setView("h")};$("rv").onclick=e=>$("hv").onclick(e);
$("hv").onclick=e=>{const hm=e.target.closest("[data-hm]");if(hm){rMode=hm.dataset.act;rMonth=hm.dataset.hm;rFrom="hist";setView("r");return}const nvb=e.target.closest("[data-nv]");if(nvb){setType(nvb.dataset.nv);$("st").value="nv";setView("c");draw();return}const ta=e.target.closest("[data-act]");if(ta){rMode=ta.dataset.act;rMonth=null;rFrom=null;setView("r");return}const g=e.target.closest("[data-go]");if(g){if(g.dataset.go==="t")setView("t");else if(g.dataset.go==="s")setView("s");else if(g.dataset.go==="h")setView("h");else if(g.dataset.go==="r"){rMode=null;rMonth=null;rFrom=null;setView("r")}else if(g.dataset.go==="hist"){rMode="hist";rMonth=null;rFrom=null;setView("r")}else{setType("f");$("s").value="da";$("s").onchange();setView("c")}return}const b=e.target.closest("button[data-y]");if(!b)return;if(b.dataset.y!==typ)setType(b.dataset.y);if(b.dataset.rc){$("s").value="da";$("s").onchange()}setView("c")};
$("tb").onclick=e=>{const b=e.target.closest("button[data-t]");if(b)setView(b.dataset.t)};
let lp=null;
const bigHTML=f=>`<div class="big">${f.pi?`<img${f.k==="m"?' class="sq"':""} src="${esc(pimg(f.pi,"w342"))}" alt="">`:""}<div><div class="t">${esc(f.t)}</div><div class="m">${esc([f.r,f.y,f.k==="s"?(f.ns?f.ns+" saison"+(f.ns>1?"s":""):""):f.k==="b"?(f.d?f.d+" p.":""):fmt(f.d),f.s].filter(Boolean).join(", "))}</div><div class="m">${esc(f.g||"")}</div>${f.ov?`<p class="ov" style="margin-top:8px">${esc(f.ov.length>240?f.ov.slice(0,237)+"…":f.ov)}</p>`:""}</div></div><div class="row"><button id="pw" class="pri" style="flex:1">${f.k==="s"?"▶ On la lance":f.k==="m"?"▶ On l'écoute":f.k==="b"?"📖 On le lit":"✓ On le regarde"}</button><button id="px" style="flex:1">🎲 Un autre</button></div><div class="row"><button id="po" class="z0" style="flex:1">Ouvrir la fiche</button></div>`;
function pickSoir(){const du=+$("sdu").value,g=$("sgn").value,nv=$("sst").value==="nv",dir=key($("sdir").value.trim()),act=key($("sact").value.trim());
 const p=D.filter(x=>isT(x)&&!x.wl&&!x.l&&(!nv||!seen(x))&&(!du||typ==="s"||(x.d&&x.d<du))&&(!g||x.g.split(" / ").includes(g))&&(!dir||key(x.r).includes(dir))&&(!act||key(x.a).includes(act)));
 if(!p.length){$("pick").innerHTML='<div class="e">Rien ne correspond : élargis un filtre.</div>';return}
 let f;do{f=p[Math.floor(Math.random()*p.length)]}while(p.length>1&&f.id===lp);lp=f.id;$("pick").innerHTML=bigHTML(f);
 if(!f.pi&&!f.eq)enrich(f).then(ok=>{if(ok&&lp===f.id)$("pick").innerHTML=bigHTML(f)})}
$("dice").onclick=()=>pickSoir();
["sdir","sact"].forEach(id=>$(id).addEventListener("input",()=>{if(view==="s")pickSoir()}));
$("pick").onclick=e=>{const f=D.find(x=>x.id===lp);if(!f)return;
 if(e.target.closest("#px"))pickSoir();
 else if(e.target.closest("#pw")){if(f.k==="s"){$("pick").innerHTML='<div class="e">Bonne séance ! 🍿<br>Pense à mettre à jour les saisons vues dans la fiche.</div>';return}f.vu=today();put(f);$("pick").innerHTML='<div class="e">'+(f.k==="m"?"Bonne écoute ! 🎧":f.k==="b"?"Bonne lecture ! 📖":"Bonne séance ! 🍿")+'<br>« '+esc(f.t)+' » est marqué comme '+(f.k==="m"?"écouté":f.k==="b"?"lu":"vu")+'.</div>'}
 else if(e.target.closest("#po")){setView("c");qMode="*";renderQm();$("q").value=f.t;draw();const c=card(f.id);if(c){c.classList.add("open");c.scrollIntoView()}}};
function stats(){const C=D.filter(x=>isT(x)&&!x.wl),n=C.length,S=typ==="s";if(!n){$("tv").innerHTML='<div class="e">Ajoute '+(typ==="m"?"des albums":typ==="b"?"des livres":S?"des séries":"des films")+' pour voir tes stats.</div>';return}
 const cnt=fn=>{const m={};C.forEach(x=>fn(x).forEach(k=>m[k]=(m[k]||0)+1));return Object.entries(m).sort((a,b)=>b[1]-a[1])};
 const bars=(t,a)=>a.length?"<h3>"+t+"</h3>"+a.map(([k,v])=>`<div class="br2"><span>${esc(k)}</span><i style="--w:${v/Math.max(...a.map(z=>z[1]))*100}%"></i><b>${v}</b></div>`).join(""):"";
 const mins=C.reduce((t,x)=>t+(x.d||0),0),vus=C.filter(seen).length,nt=C.filter(x=>x.n!==undefined),pr=C.filter(x=>x.l),av=nt.length?(nt.reduce((t,x)=>t+x.n,0)/nt.length).toFixed(1).replace(".",","):"—";
 const box=(v,l)=>`<div><b>${v}</b><small>${l}</small></div>`;
 $("tv").innerHTML='<div class="sts">'+(typ==="b"?box(n,"livres")+box(new Set(C.map(x=>key(x.r))).size,"auteurs")+box(vus+" / "+n,"lus")+box(av+" ★","note moyenne")+box(pr.length,"en prêt")+box(D.filter(x=>isT(x)&&x.wl).length,"souhaits"):typ==="m"?box(n,"albums")+box(new Set(C.map(x=>key(x.r))).size,"artistes")+box(vus+" / "+n,"écoutés")+box(av+" ★","note moyenne")+box(pr.length,"en prêt")+box(D.filter(x=>isT(x)&&x.wl).length,"souhaits"):S?box(n,"séries")+box(C.reduce((t,x)=>t+(x.ns||0),0),"saisons")+box(vus+" / "+n,"terminées")+box(C.filter(prog).length,"en cours")+box(av+" ★","note moyenne")+box(pr.length,"en prêt"):box(n,"films")+box(Math.round(mins/60)+" h","de cinéma")+box(vus+" / "+n,"vus")+box(av+" ★","note moyenne")+box(pr.length,"en prêt")+box(D.filter(x=>isT(x)&&x.wl).length,"souhaits"))+'</div>'
 +bars(typ==="b"?"Types":"Supports",cnt(x=>[x.s]))+bars("Décennies",cnt(x=>x.y?[dec(x.y)+"s"]:[]).sort((a,b)=>a[0].localeCompare(b[0])))
 +bars(typ==="m"?"Styles":"Genres",cnt(x=>x.g.split(" / ").filter(Boolean)).slice(0,8))
 +bars((typ==="b"?"Auteurs":typ==="m"?"Artistes":S?"Créateurs":"Réalisateurs")+" les plus présents",cnt(x=>sp(x.r)).filter(z=>z[1]>1).slice(0,6))+(typ==="m"||typ==="b"?"":bars("Acteurs les plus présents",cnt(x=>sp(x.a)).filter(z=>z[1]>1).slice(0,6)))
 +bars(({b:"Les plus lus",m:"Les plus écoutés"})[typ]||"Les plus vus",C.filter(x=>x.vc>1).sort((a,b)=>b.vc-a.vc||String(b.vu||"").localeCompare(String(a.vu||""))).slice(0,5).map(x=>[x.t,x.vc]))
 +recentHTML(C)+valueHTML(C)+(pr.length?"<h3>En prêt</h3>"+pr.map(x=>`<p class="m">${esc(x.t)} → <b>${esc(x.l.n)}</b> (depuis le ${esc(fd(x.l.d))})</p>`).join(""):"")}
/* ---------- sauvegarde : rappel + versions de secours ---------- */
const clean=a=>{const bad=[];a.forEach(f=>{if(f.n!==undefined&&!(typeof f.n==="number"&&f.n>=0&&f.n<=5)){delete f.n;bad.push(f)}});return bad};
const normSeasons=f=>{const nn=v=>typeof v==="number"&&isFinite(v)&&v>=0?v:typeof v==="string"&&/^\d{1,4}$/.test(v.trim())?+v:undefined;for(const k of["ns","ne","sw","ownedSeasons","ownedEpisodes","episodesTotal"])if(k in f){const v=nn(f[k]);if(v===undefined)delete f[k];else f[k]=v}if("seasonsOwned"in f){if(Array.isArray(f.seasonsOwned))f.seasonsOwned=f.seasonsOwned.map(nn).filter(v=>v!==undefined);else delete f.seasonsOwned}if("seasonEpisodes"in f){if(!Array.isArray(f.seasonEpisodes))delete f.seasonEpisodes;else f.seasonEpisodes=f.seasonEpisodes.map(z=>z&&typeof z==="object"&&!Array.isArray(z)?Object.assign({},z,{season:nn(z.season),episodes:nn(z.episodes)}):null).filter(z=>z&&z.season!==undefined&&z.episodes!==undefined)}return f};
/* restauration : les champs texte restent du texte, sans jamais supprimer un champ inconnu ni rejeter une ancienne fiche (même logique que sane() de sync.js) */
const normRestore=f=>{for(const k of["r","g","a","p","s","pi","ov","c","vu","isbn"])if(k in f&&typeof f[k]!=="string")f[k]=typeof f[k]==="number"&&isFinite(f[k])?String(f[k]):"";if(typeof f.g!=="string")f.g="";
 if("mt"in f&&!(typeof f.mt==="number"&&isFinite(f.mt)&&f.mt>0&&f.mt<Date.now()+36e5))delete f.mt;
 if("k"in f&&!["f","s","m","b"].includes(f.k))delete f.k;
 if("l"in f){const l=f.l;if(!l||typeof l!=="object"||Array.isArray(l)||typeof l.n!=="string"||!l.n)delete f.l;else f.l={n:l.n,d:typeof l.d==="string"?l.d:""}}return f};
const daysSince=v=>v?(Date.now()-new Date(v))/864e5:999;
function devHint(){const u=navigator.userAgent||"",ios=/iPhone|iPad|iPod/.test(u)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);return ios?"iPhone / iPad : le fichier va dans l'app Fichiers. Si on te propose « Remplacer », choisis-le.":/Android/i.test(u)?"Android : le fichier est enregistré dans le dossier Téléchargements du téléphone.":"Ordinateur : le fichier est enregistré dans ton dossier Téléchargements (ou là où ton navigateur te le demande)."}
function bkCheck(){const chg=+localStorage.getItem("mt_chg")||0,last=localStorage.getItem("mt_bk"),sn=localStorage.getItem("mt_bks");let first=localStorage.getItem("mt_first");
 if(!first){try{localStorage.setItem("mt_first",first=new Date().toISOString())}catch(e){}}
 const on=D.length&&!(sn&&daysSince(sn)<3)&&(chg>=10||(chg>0&&daysSince(last||first)>=14));
 $("bk").hidden=!on;if(on)$("bkt").textContent=chg+" modification"+(chg>1?"s":"")+" non sauvegardée"+(chg>1?"s":"")}
$("bkg").onclick=()=>{openSettings();$("exj").click()};
$("bkx").onclick=()=>{try{localStorage.setItem("mt_bks",new Date().toISOString())}catch(e){}$("bk").hidden=true};
const validRestore=R=>Array.isArray(R)&&R.every(f=>f&&typeof f==="object"&&!Array.isArray(f)&&f.id!==undefined&&typeof f.t==="string");
/* contrôle d'une copie AVANT de toucher à la collection : renvoie "" si elle est saine, sinon la raison du refus */
const restoreProblem=(R,x)=>{if(!validRestore(R))return"format inattendu";if(!R.length)return"copie vide";if(x&&x.n!==undefined&&x.n!==R.length)return"nombre de fiches incohérent : "+x.n+" annoncées, "+R.length+" trouvées";const ids=new Set();for(const f of R){if(typeof f.id!=="string"&&typeof f.id!=="number")return"identifiant invalide";const k=String(f.id);if(!k||ids.has(k))return"identifiant vide ou en double";ids.add(k);if(!f.t.trim())return"fiche sans titre"}return""};
const gS=z=>/^avant (synchro|changement de compte)/.test(z.why||"")?1:/^avant (import|restauration)/.test(z.why||"")?3:/^versions (du cloud|de cet appareil)/.test(z.why||"")?2:0;   /* les copies de première synchro ont leur propre quota (3) : elles ne sont plus chassées par les copies automatiques */
const snapOld=all=>{const s=[...all].sort((p,q)=>p.id-q.id),r=[];[0,1,2,3].forEach(g=>{const l=s.filter(z=>gS(z)===g);r.push(...l.slice(0,Math.max(0,l.length-(g?3:4))))});return r};
const sdb=(m,fn)=>db?new Promise((res,rej)=>{const tx=db.transaction("snap",m),r=fn(tx.objectStore("snap"));tx.oncomplete=()=>res(r&&r.result);tx.onerror=tx.onabort=()=>rej(tx.error)}):Promise.reject(new Error("Base de données indisponible"));
async function snap(why,rows){const R=rows||D;if(!R.length)return true;const id=Math.max(Date.now(),(snap.last||0)+1);snap.last=id;   /* deux copies créées dans la même milliseconde ne s'écrasent plus */
 try{const all=(await sdb("readonly",x=>x.getAll()))||[];
 await sdb("readwrite",x=>{x.put({id:id,why,n:R.length,data:JSON.stringify(R)});snapOld(all).forEach(z=>x.delete(z.id))});return true}catch(e){const s=$("sgs");if(s)s.textContent="Sauvegarde de secours impossible ("+why+") : espace insuffisant ou stockage indisponible.";return false}}
async function snapUI(){const a=((await sdb("readonly",x=>x.getAll()))||[]).sort((p,q)=>q.id-p.id);
 $("snl").innerHTML=a.length?a.map(x=>`<div class="row"><span style="flex:1;align-self:center;font-size:13.5px">${esc(new Date(x.id).toLocaleString("fr-FR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}))} · ${esc(x.n)} lignes · ${esc(x.why)}</span><button data-r="${esc(x.id)}">Restaurer</button></div>`).join(""):'<span class="hint">Aucune pour l\'instant.</span>'}
$("snl").onclick=async e=>{const b=e.target.closest("[data-r]");if(!b)return;
 try{const x=await sdb("readonly",z=>z.get(+b.dataset.r));if(!x)return;const R=JSON.parse(x.data);const pb=restoreProblem(R,x);if(pb){$("sgs").textContent="Restauration impossible : cette copie est abîmée ("+pb+"). Ta collection actuelle n'a pas été modifiée.";return}
  if(!confirm("Restaurer cette version ?\n\nCette copie contient "+R.length+" fiche"+(R.length>1?"s":"")+" ; ta collection en a "+D.length+".\nL'état actuel sera gardé en secours."))return;
  if(!(await snap("avant restauration"))&&!confirm("ATTENTION : la copie de secours de l'état actuel n'a pas pu être créée.\n\nSi tu continues, tu ne pourras PAS revenir en arrière.\n\nRestaurer quand même ?"))return;clean(R);R.forEach(normSeasons);R.forEach(normRestore);await idb("readwrite",z=>{z.clear();R.forEach(f=>z.put(f))});D=R;lists();draw();snapUI();$("sgs").textContent="Version restaurée : "+D.length+" lignes."}
 catch(err){$("sgs").textContent="Restauration impossible : ta collection actuelle n'a pas été modifiée."}};
/* ---------- réglages : récupération des visuels et résumés ---------- */
const EN={v:{n:"Films et séries",w:3},b:{n:"Livres",w:2},m:{n:"Musique",w:1}};
const enKind=f=>f.k==="m"?"m":f.k==="b"?"b":"v";
const enMiss=f=>{const k=enKind(f);return k==="v"?(!(f.pi&&f.ov&&hasTxt(f.g)&&hasTxt(f.a)&&hasTxt(f.r)&&hasTxt(f.d)&&hasTxt(f.p))||(f.k!=="s"&&f.sg===undefined)):k==="b"?!(f.pi&&f.ov&&hasTxt(f.r)&&hasTxt(f.y)&&hasTxt(f.d)&&hasTxt(f.p)):!(f.pi&&f.ov&&hasTxt(f.g)&&hasTxt(f.y))};
let enBusy=false,enStop=false;
async function runEnrich(kinds){
 if(enBusy)return;const S=$("enS"),retry=$("enR").checked,jobs=[],notes=[];
 kinds.forEach(k=>{
  if(k==="v"&&!tkey()){notes.push("Films et séries : il faut une clé TMDB (voir « Recherche de film »).");return}
  const todo=D.filter(f=>enKind(f)===k&&enMiss(f)&&(retry||!f.eq));
  if(todo.length)jobs.push({k,todo,i:0,done:0,ok:0,miss:0,err:0,run:0,stop:0,why:""});
  else notes.push(EN[k].n+" : rien à compléter"+(retry?"":" (ou déjà essayé : coche « Réessayer »)")+".")});
 if(!jobs.length){S.textContent=notes.join(" ");return}
 enBusy=true;enStop=false;const ids=["enb","enF","enB","enM"];ids.forEach(i=>$(i).disabled=true);$("enX").hidden=false;
 const show=()=>{S.textContent=jobs.map(j=>EN[j.k].n+" : "+j.done+" / "+j.todo.length).join(" · ")+"…"};show();
 const work=async j=>{while(!enStop&&!j.stop&&j.i<j.todo.length){const f=j.todo[j.i++],r=await enrich(f,1);j.done++;
   if(r===null){j.err++;j.run++;const e=enrich.err;if(e&&e.status===401){j.stop=1;j.why="clé TMDB refusée"}else if(j.run>=4){j.stop=1;j.why=netMsg(e)}}
   else{j.run=0;r?j.ok++:j.miss++}
   show();if(j.k==="m")await sleep(1100)}};
 try{await Promise.all(jobs.map(j=>Promise.all(Array.from({length:EN[j.k].w},()=>work(j)))))}
 finally{enBusy=false;ids.forEach(i=>$(i).disabled=false);$("enX").hidden=true;lists();draw()}
 S.textContent=(enStop?"Arrêté. ":"Terminé. ")+jobs.map(j=>EN[j.k].n+" : "+j.ok+" complétée"+(j.ok>1?"s":"")+" sur "+j.done+(j.miss?", "+j.miss+" introuvable"+(j.miss>1?"s":""):"")+(j.err?", "+j.err+" erreur"+(j.err>1?"s":"")+(j.why?" ("+j.why+")":""):"")+(j.stop?" — abandonné pour ne pas insister":"")).concat(notes).join(" · ")}
$("enb").onclick=()=>runEnrich(["v","b","m"]);$("enF").onclick=()=>runEnrich(["v"]);$("enB").onclick=()=>runEnrich(["b"]);$("enM").onclick=()=>runEnrich(["m"]);$("enX").onclick=()=>{enStop=true;$("enS").textContent="Arrêt en cours…"};
/* ---------- loupe : ouvre / ferme la barre de recherche ---------- */
function qOpen(o,focus){$("q").hidden=!o;if($("qm")){$("qm").hidden=!o;if(o)renderQm()}$("sb2").setAttribute("aria-pressed",o);if(o&&focus)$("q").focus()}
$("sb2").onclick=()=>{if($("q").hidden)qOpen(true,true);else{$("q").value="";qOpen(false);draw()}};
$("q").onkeydown=e=>{if(e.key==="Escape")$("sb2").click()};
/* ---------- thèmes ---------- */
const THM={"dark": ["Pop Sombre", "#0d1226", "#ff5fa8"], "light": ["Pop Clair", "#f7f5ff", "#d42a78"], "classiclight": ["Classique clair", "#f1ede4", "#d9ae63"], "classicdark": ["Classique sombre", "#1b1e24", "#d9b46a"], "hubert": ["Hubert", "#f3e9d2", "#e8571f"], "mario": ["Italian Plumber", "#0f2a7a", "#ffd400"], "metalgear": ["Serpent Solide", "#040a05", "#7dff6a"], "office": ["Le Bureau", "#d3e3f5", "#1f5fa8"], "batman": ["Bruce", "#07080c", "#ffd400"]};
function setTheme(t,save){if(!THM[t])t="dark";const R=document.documentElement;if(t==="dark")delete R.dataset.theme;else R.dataset.theme=t;
 document.querySelectorAll("#thg button").forEach(b=>{const on=b.dataset.t===t;b.setAttribute("aria-pressed",on);b.setAttribute("aria-selected",on)});
 {const n=$("thn"),sw=document.querySelectorAll("#thb .sw i");if(n)n.textContent=THM[t][0];if(sw.length){sw[0].style.background=THM[t][1];sw[1].style.background=THM[t][2]}}
 const m=document.querySelector("meta[name=theme-color]");if(m)m.content="#000000";
 if(save)try{localStorage.setItem("mt_theme",t)}catch(e){}
 paintTitle(t)}
/* titre « MY MEDIATHEQUE » : toujours sur une seule ligne (la taille se réduit si besoin) ; lettres colorées pour Mario */
function fitTitle(){const h1=document.querySelector("header h1"),s=$("ht");if(!h1||!s)return;h1.style.fontSize="";
 const cs=getComputedStyle(h1),av=h1.clientWidth-(parseFloat(cs.paddingRight)||0)-(parseFloat(cs.paddingLeft)||0);if(av<=0)return;
 let fs=parseFloat(cs.fontSize)||28,n=0;while(s.getBoundingClientRect().width>av&&fs>12&&n++<40){fs-=1;h1.style.fontSize=fs+"px"}}
function paintTitle(t){const s=$("ht");if(!s)return;const tx="My Mediatheque";
 if(t==="mario")s.innerHTML=[...tx].map(ch=>ch===" "?" ":"<i>"+ch+"</i>").join("");else s.textContent=tx;fitTitle()}
window.addEventListener("resize",fitTitle);window.addEventListener("orientationchange",fitTitle);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitTitle);
$("thg").innerHTML=Object.keys(THM).map(k=>'<button type="button" role="option" data-t="'+k+'" aria-pressed="false" aria-selected="false"><i style="background:'+THM[k][1]+'"></i><i style="background:'+THM[k][2]+'"></i>'+THM[k][0]+'</button>').join("");
function thList(o){$("thg").hidden=!o;$("thb").setAttribute("aria-expanded",o);if(o){const a=$("thg").querySelector("[aria-pressed=true]");if(a)a.scrollIntoView({block:"nearest"})}}
$("thb").onclick=()=>thList($("thg").hidden);
$("thg").onclick=e=>{const b=e.target.closest("button");if(b){setTheme(b.dataset.t,true);thList(false)}};
document.addEventListener("click",e=>{if(!$("thg").hidden&&!e.target.closest(".thd"))thList(false)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("thg").hidden){thList(false);$("thb").focus()}});
setTheme(document.documentElement.dataset.theme||"dark",false);
/* ---------- Apparence : densité d'affichage + pincement ---------- */
const pinchOn=()=>{try{return localStorage.getItem("mt_pinch")!=="0"}catch(e){return true}};
function setDens(d,save){if(d!=="c"&&d!=="a")d="n";const R=document.documentElement;if(d==="n")delete R.dataset.dens;else R.dataset.dens=d;
 document.querySelectorAll("#dsg button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.d===d));
 if(save)try{localStorage.setItem("mt_dens",d)}catch(e){}}
function setPinch(on,save){const b=$("pcb");if(b)b.setAttribute("aria-checked",on?"true":"false");if(save)try{localStorage.setItem("mt_pinch",on?"1":"0")}catch(e){}}
$("dsg").onclick=e=>{const b=e.target.closest("button");if(b)setDens(b.dataset.d,true)};
$("pcb").onclick=()=>setPinch(!pinchOn(),true);
{let d="n";try{d=localStorage.getItem("mt_dens")||"n"}catch(e){}setDens(d,false);setPinch(pinchOn(),false)}
/* ---------- tri / filtres ---------- */
const lab=()=>$("s").value=="da"?(asc?"Anciens d'abord":"Récents d'abord"):($("s").value=="y"||$("s").value=="l"||$("s").value=="n")?(asc?"Croissant":"Décroissant"):(asc?"A → Z":"Z → A");
$("q").oninput=draw;$("g").onchange=draw;$("s").onchange=()=>{asc=$("s").value!=="n"&&$("s").value!=="da";$("o").textContent=lab();draw()};
$("o").onclick=()=>{asc=!asc;$("o").textContent=lab();draw()};
/* menu « Trier » unique : choisir un critère ; retoucher le critère actif inverse le sens (réutilise le select et le bouton de sens existants) */
{const tb=$("tri"),tm=$("trm");if(tb&&tm){
 const close=()=>{tm.hidden=true;tb.setAttribute("aria-expanded","false")};
 const build=()=>{const S=$("s");tm.innerHTML="";[...S.options].forEach(op=>{const b=document.createElement("button"),on=op.value===S.value;b.type="button";b.dataset.v=op.value;b.setAttribute("aria-pressed",String(on));
  const l=document.createElement("span"),r=document.createElement("em");l.textContent=op.textContent;r.textContent=on?$("o").textContent:"";b.append(l,r);tm.append(b)})};
 tb.onclick=()=>{if(tm.hidden){build();tm.hidden=false;tb.setAttribute("aria-expanded","true")}else close()};
 tm.onclick=e=>{const b=e.target.closest("button[data-v]");if(!b)return;const S=$("s");if(b.dataset.v===S.value)$("o").click();else{S.value=b.dataset.v;S.onchange()}close()};
 document.addEventListener("click",e=>{if(!tm.hidden&&!e.target.closest("#trm,#tri"))close()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!tm.hidden)close()})}}
/* index alphabétique A–Z sur le côté : seulement en tri par titre, dans Collection / Souhaits, quand la liste est assez longue */
{const L=$("l");if(L&&document.body){
 const az=document.createElement("div");az.id="az";az.hidden=true;az.setAttribute("aria-label","Index alphabétique");
 const bub=document.createElement("div");bub.id="azb";bub.hidden=true;document.body.append(az,bub);
 const ABC="ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""),first=t=>{const c=key(t).replace(/^[^a-z0-9]+/,"").charAt(0).toUpperCase();return/[A-Z]/.test(c)?c:"#"};
 let first1={},order=[],raf=0;
 const labs={},build=()=>{raf=0;document.body.classList.remove("az-w");az.classList.remove("az-w");const s=$("s");const its=[...L.querySelectorAll(".it")];
   const byT=!!s&&s.value==="t",byG=!!s&&/^(r|a|g|p|s|sg)$/.test(s.value)&&!!L.querySelector(".sort-group");
   const byK=!!s&&!!RK[s.value]&&!!L.querySelector(".sort-group[data-i]");
   if(!(byT||byG||byK)||its.length<12){az.hidden=true;document.body.classList.remove("az-on");return}
   first1={};order=[];
   if(byK){[...L.querySelectorAll(".sort-group[data-i]")].forEach(h=>{const c=h.dataset.i;if(c&&!(c in first1)){first1[c]=h;order.push(c)}});
    if(order.length<2){az.hidden=true;document.body.classList.remove("az-on");return}
    const MO=["jan","fév","mar","avr","mai","jun","jul","aoû","sep","oct","nov","déc"],isD=s.value==="da",wide=isD&&new Set(order.map(k=>k.slice(0,4))).size>1;
    order.forEach(k=>{labs[k]=isD?(wide?k.slice(5)+"/"+k.slice(2,4):MO[+k.slice(5)-1]):k});
    az.innerHTML="";order.forEach(k=>{const b=document.createElement("button");b.type="button";b.tabIndex=-1;b.dataset.c=k;b.textContent=labs[k];az.append(b)});
    az.classList.toggle("az-w",wide);document.body.classList.toggle("az-w",wide);az.hidden=false;document.body.classList.add("az-on");return}
   const els=byT?its:[...L.querySelectorAll(".sort-group")].filter(h=>!/non renseign/i.test(h.textContent));
   els.forEach(it=>{const t=byT?it.querySelector(".t"):it,c=first(t?t.textContent:"");if(!(c in first1)){first1[c]=it;order.push(c)}});
   if(!order.length){az.hidden=true;document.body.classList.remove("az-on");return}
   const abc=asc?ABC:ABC.slice().reverse(),all=order.includes("#")?(asc?["#"].concat(abc):abc.concat(["#"])):abc;
   az.innerHTML="";all.forEach(c=>{const b=document.createElement("button");b.type="button";b.tabIndex=-1;b.dataset.c=c;b.textContent=c;if(!(c in first1))b.className="off";az.append(b)});
  az.hidden=false;document.body.classList.add("az-on")};
 const sched=()=>{if(!raf)raf=requestAnimationFrame(build)};
 new MutationObserver(sched).observe(L,{childList:true});
 const go=c=>{const it=first1[c];if(!it)return;const h=document.querySelector("header").offsetHeight+(parseFloat(getComputedStyle(document.documentElement).paddingTop)||0);
  window.scrollTo({top:Math.max(0,it.getBoundingClientRect().top+window.scrollY-h-8),behavior:"auto"});bub.textContent=labs[c]||c;bub.hidden=false};
 /* lettre sous le doigt : si elle est absente, on prend la suivante présente */
 const at=y=>{const bs=[...az.children];if(!bs.length)return"";const r=az.getBoundingClientRect(),i=Math.max(0,Math.min(bs.length-1,Math.floor((y-r.top)/r.height*bs.length)));
  for(let k=i;k<bs.length;k++)if(!bs[k].classList.contains("off"))return bs[k].dataset.c;for(let k=i;k>=0;k--)if(!bs[k].classList.contains("off"))return bs[k].dataset.c;return""};
 let down=false;const mv=e=>{const c=at(e.clientY);if(c)go(c)};
 az.addEventListener("pointerdown",e=>{down=true;try{az.setPointerCapture(e.pointerId)}catch(x){}e.preventDefault();mv(e)});
 az.addEventListener("pointermove",e=>{if(down){e.preventDefault();mv(e)}});
 const up=()=>{down=false;setTimeout(()=>{bub.hidden=true},350)};
 az.addEventListener("pointerup",up);az.addEventListener("pointercancel",up);
 $("s").addEventListener("change",sched);sched()}}
document.querySelectorAll(".chip[data-k]").forEach(b=>b.onclick=()=>{const k=b.dataset.k;sup.has(k)?sup.delete(k):sup.add(k);b.setAttribute("aria-pressed",sup.has(k));draw()});
$("fb").onclick=()=>{const o=$("pn").hidden;$("pn").hidden=!o;$("fb").setAttribute("aria-expanded",o)};
["du","dc","nm","st"].forEach(i=>$(i).onchange=draw);$("su").onchange=()=>{sup.clear();if($("su").value)sup.add($("su").value);draw()};["fr","fa"].forEach(i=>$(i).oninput=draw);
$("rz").onclick=()=>{["du","dc","nm","fr","fa","q","g","su","st"].forEach(i=>$(i).value="");sup.clear();nn=false;dus.clear();dubRefresh();decs.clear();dcbRefresh();document.querySelectorAll(".chip[data-k]").forEach(b=>b.setAttribute("aria-pressed","false"));$("v").setAttribute("aria-pressed","false");draw()};
$("v").onclick=()=>{nn=!nn;$("v").setAttribute("aria-pressed",nn);draw()};
/* ---------- retrait + annulation ---------- */
let pend=null,undo=null,utm;
function askDel(id){const x=D.find(f=>f.id===id);if(!x)return;pend=id;$("cf").querySelector("h2").textContent="Retirer "+nom(x).d+" ?";$("cp").textContent="« "+x.t+(x.y?" ("+x.y+")":"")+" » sera retiré"+nom(x).e+" de "+(x.wl?"tes souhaits":"ta collection")+". Tu pourras annuler juste après.";$("cf").hidden=false}
$("cn").onclick=()=>{$("cf").hidden=true;pend=null};
$("cy").onclick=()=>{$("cf").hidden=true;if(pend)delFilm(pend);pend=null};
async function delFilm(id){const i=D.findIndex(f=>f.id===id);if(i<0)return;const f=D[i];
 try{await idb("readwrite",s=>{s.delete(id)})}catch(e){storageWriteError();alert("Suppression impossible : « "+f.t+" » n'a pas été retirée (erreur de stockage).");return}
 const j=D.findIndex(z=>z.id===id);if(j>=0)D.splice(j,1);
 undo=f;$("tt").textContent="« "+f.t+" » retiré"+nom(f).e;$("ts").hidden=false;clearTimeout(utm);utm=setTimeout(()=>{$("ts").hidden=true;undo=null},8000);lists();draw()}
$("tu").onclick=async()=>{if(!undo)return;const f=undo;if(!(await put(f))){alert("Annulation impossible : « "+f.t+" » n'a pas pu être rétablie (erreur de stockage). Elle reste supprimée.");return}
 undo=null;$("ts").hidden=true;if(!D.some(z=>z.id===f.id))D.push(f);lists();draw()};
/* ---------- ajout : titre → TMDB puis Wikidata ; photo → Gemini (titre seulement) ---------- */
const msg=t=>{$("sm").textContent=t||""};
let cur={},editingId=null;
function editItem(f){editingId=f.id;cur={pi:f.pi||"",ov:f.ov||"",seasonEpisodes:f.seasonEpisodes||null,isbn:f.isbn||""};$("fO").value=f.ov||"";$("synS").textContent="";$("fT").value=f.t||"";$("fR").value=f.r||"";$("fY").value=f.y||"";$("fD").value=f.d||"";$("fG").value=f.g||"";$("fA").value=f.a||"";$("fP").value=f.p||"";{const sv=(i,v)=>{const e=$(i);if(e)e.value=v==null?"":v};sv("fMc",f.cat);sv("fMp",f.pay);sv("fMe",f.etat);sv("fMx",f.pp);sv("fMv",f.vl)}$("fSg").value=f.sg||"";$("fNs").value=f.ns||"";$("fNe").value=f.ne||"";if(SUP.includes(f.s))$("fS").value=f.s;$("manual").open=true;$("manual").hidden=false;$("ad").hidden=false;$("ad").querySelector("h2").textContent="Modifier la fiche";$("fok").textContent="Enregistrer les modifications";seasonEditor(f);coverUI(true);msg("Modifie les champs puis enregistre.");}
function fill(c){cur={pi:c.affiche||"",ov:c.synopsis||"",seasonEpisodes:c.seasonEpisodes||null,isbn:c.isbn||""};$("fO").value=c.synopsis||"";$("fT").value=c.titre||"";$("fR").value=c.realisateur||"";$("fY").value=c.annee||"";$("fD").value=c.duree||"";$("fG").value=c.genre||"";$("fA").value=c.acteurs||"";$("fP").value=c.production||"";$("fSg").value=c.saga||"";$("fNs").value=c.saisons||"";$("fNe").value=c.episodes||"";if(SUP.includes(c.support))$("fS").value=c.support;if(typ==="s")seasonEditor({seasonEpisodes:c.seasonEpisodes});coverUI(true);
 if(typ==="m"&&!c.synopsis&&(c.affiche||"").startsWith("mb:")){const pi=c.affiche;$("synS").textContent="Récupération des titres…";mbTracks(pi.slice(3)).then(t=>{if(cur.pi!==pi)return;if(t&&!$("fO").value.trim()){$("fO").value=t;cur.ov=t;$("synS").textContent="Titres récupérés sur MusicBrainz."}else $("synS").textContent=""}).catch(()=>{if(cur.pi===pi)$("synS").textContent=""})}
 if(typ==="b"&&!c.synopsis&&c.titre){const me=cur;$("synS").textContent="Recherche du résumé…";bookSyn(c.titre,c.realisateur||"",isbnNorm(c.isbn||"")).then(r=>{if(cur!==me)return;if(r.length&&!$("fO").value.trim()){$("fO").value=r[0].synopsis;cur.ov=r[0].synopsis;$("synS").textContent="Résumé récupéré ("+r[0].src+") : relis-le avant d'enregistrer."}else $("synS").textContent=r.length?"":"Pas de résumé trouvé : colle-le à la main."}).catch(()=>{if(cur===me)$("synS").textContent=""})}}
function seasonEditor(f){ownN=(f&&f.id&&f.ownedSeasons!==undefined&&!Array.isArray(f.seasonsOwned))?f.ownedSeasons:null;seasonEditor0(f);ownUI()}
const seasonChecked=(f,z,seasons)=>{if(Array.isArray(f.seasonsOwned))return f.seasonsOwned.includes(z.season);if(!f.id)return false;
 if(typeof f.ownedSeasons==="number"&&f.ownedSeasons>=0){/* ancienne fiche : on connaît le NOMBRE de saisons possédées, pas lesquelles -> les N premières */return seasons.filter(q=>q.season>=1).map(q=>q.season).sort((a,b)=>a-b).slice(0,f.ownedSeasons).includes(z.season)}
 return true};
function seasonEditor0(f){const seasons=f.seasonEpisodes||cur.seasonEpisodes||[];if(!seasons.length){$("seasonPick").innerHTML="";return}
 $("seasonPick").innerHTML='<div class="w2"><b>Saisons possédées</b><div class="hint">Coche uniquement les saisons que tu as.</div></div>'+seasons.map(z=>`<label class="season-choice"><input type="checkbox" value="${esc(z.season)}" ${seasonChecked(f,z,seasons)?"checked":""}> Saison ${esc(z.season)} · ${esc(z.episodes)} épisode${z.episodes>1?"s":""}</label>`).join("")}
function show(a,src,hdr){a=dedupC(a||[]);$("sc").innerHTML="";if(!a.length){msg("Rien trouvé : touche le crayon ✎ pour créer la fiche, ou relance une recherche par titre."+((typ==="f"||typ==="s")&&sqMode==="t"?" Tu cherchais une personne ? Choisis Réalisateur ou Acteur au-dessus de la barre.":""));$("manual").hidden=false;$("manual").open=true;return}
 const note="Fiche proposée par "+src+" : relis-la avant d'ajouter.";
 if(a.length===1){pick(a[0],note);return}
 msg(hdr||"Plusieurs possibilités, touche la bonne :");
 a.forEach(c=>{const b=document.createElement("button");b.className="cd";b.textContent=(c.titre||"?")+(c.annee?" ("+c.annee+")":"")+(c.realisateur?" · "+c.realisateur:"")+(c.titreOriginal&&sk(c.titreOriginal)!==sk(c.titre)?" · « "+c.titreOriginal+" »":"")+ownMark(c);b.onclick=()=>pick(c,note);$("sc").append(b)})}
/* ---------- réseau : délai maximal, une relance, erreurs lisibles ---------- */
let fseq=0;
async function fj(u,o,ms,tries){tries=tries===undefined?1:tries;
 for(let i=0;;i++){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms||12000);
  try{const r=await fetch(u,Object.assign({},o||{},{signal:c.signal}));
   if(r.ok)return await r.json();
   const e=new Error("HTTP "+r.status);e.status=r.status;
   if(i<tries&&(r.status===429||r.status>=500)){await sleep(900*(i+1));continue}
   throw e}
  catch(e){if(e&&e.status)throw e;
   if(i<tries){await sleep(700);continue}
   if(e&&e.name==="AbortError"){const x=new Error("Délai dépassé");x.timeout=1;throw x}
   throw e}
  finally{clearTimeout(t)}}}
const netMsg=e=>!navigator.onLine?"pas de connexion":e&&e.status===401?"clé TMDB refusée, vérifie-la dans les réglages":e&&e.status===403?"accès refusé par le service":e&&e.status===429?"service saturé, réessaie dans un instant":e&&e.timeout?"réponse trop lente":"service indisponible";
/* ---------- pertinence : score de ressemblance titre / requête, classement, doublons ---------- */
function tmScore(q,names){const Q=sk(q);if(!Q)return 0;const qt=Q.split(" ");let best=0;
 for(const n0 of names){const n=sk(n0);if(!n)continue;if(n===Q)return 100;
  const nt=n.split(" "),c=qt.filter(t=>nt.includes(t)).length;let s=c/Math.max(qt.length,nt.length)*80;
  if(n.startsWith(Q+" ")||Q.startsWith(n+" "))s=Math.max(s,70);else if((" "+n+" ").includes(" "+Q+" "))s=Math.max(s,60);
  best=Math.max(best,s)}
 return best}
function rank(q,y,names,yr,votes,pop,poster){let s=tmScore(q,names);
 if(y&&yr){const d=Math.abs(+yr-+y);s+=d===0?30:d===1?10:-15}
 return s+Math.min(15,Math.log10(1+(votes||0))*4)+Math.min(8,Math.log10(1+(pop||0))*3)+(poster?4:0)}
const dedupC=a=>{const s=new Set();return a.filter(x=>{const k=sk(x.titre)+"|"+(x.annee||"")+"|"+sk(x.realisateur||"");if(s.has(k))return false;s.add(k);return true})};
function splitYear(q,y){const m=String(q).match(/^(.+?)\s*[(\[]\s*((?:19|20)\d{2})\s*[)\]]\s*$/);return m?[m[1].trim(),y||m[2]]:[q,y]}
/* TMDB (clé perso dans les réglages) */
const TK="mt_tmdb_key";
const tkey=()=>(localStorage.getItem(TK)||"").trim();
async function tget(path,p){const k=tkey(),u=new URL("https://api.themoviedb.org/3"+path),h={};
 Object.entries(p||{}).forEach(([a,b])=>u.searchParams.set(a,b));
 if(k.length>40)h.Authorization="Bearer "+k;else u.searchParams.set("api_key",k);
 return fj(u,{headers:h})}
async function tmdb(q,y){const res=(await tget("/search/movie",{query:q,language:"fr-FR",include_adult:"false"})).results||[];
 const top=res.map(m=>({m,s:rank(q,y,[m.title,m.original_title],(m.release_date||"").slice(0,4),m.vote_count,m.popularity,m.poster_path)})).sort((a,b)=>b.s-a.s).slice(0,5);
 return Promise.all(top.map(async({m})=>{
  try{const d=await tget("/movie/"+m.id,{language:"fr-FR",append_to_response:"credits"}),cr=d.credits||{};
   return{titre:d.title||m.title,titreOriginal:d.original_title||"",realisateur:(cr.crew||[]).filter(x=>x.job==="Director").map(x=>x.name).join(", "),duree:d.runtime||"",genre:(d.genres||[]).slice(0,3).map(x=>x.name).join(" / "),annee:(d.release_date||"").slice(0,4),acteurs:(cr.cast||[]).slice(0,5).map(x=>x.name).join(", "),production:(d.production_companies||[]).slice(0,3).map(x=>x.name).join(", ")||"—",affiche:d.poster_path||"",synopsis:d.overview||""}}
  catch(e){return{titre:m.title,titreOriginal:m.original_title||"",realisateur:"",duree:"",genre:"",annee:(m.release_date||"").slice(0,4),acteurs:"",production:"—",affiche:m.poster_path||"",synopsis:m.overview||""}}}))}
/* Wikidata (sans clé, relais) : titres français ET originaux, films et séries */
async function wget(p){const u=new URL("https://www.wikidata.org/w/api.php");Object.entries(Object.assign({format:"json",origin:"*"},p)).forEach(([a,b])=>u.searchParams.set(a,b));
 return fj(u)}
async function wiki(q,y,kind){const S=kind==="s",
 re=S?/s[ée]rie|television series|tv series|web series|anim[ée]e?|miniseries/i:/film|long.m[ée]trage|t[ée]l[ée]film|movie/i,
 sr=l=>wget({action:"wbsearchentities",search:q,language:l,uselang:l,type:"item",limit:10}).then(j=>j.search||[]);
 const [f,e]=await Promise.all([sr("fr"),sr("en").catch(()=>[])]),seen=new Set(),all=[];
 [...f,...e].forEach(x=>{if(!seen.has(x.id)){seen.add(x.id);all.push(x)}});
 const ids=all.filter(x=>re.test(x.description||"")).map(x=>({x,s:rank(q,y,[x.label,x.match&&x.match.text],((String(x.description||"").match(/\b(?:19|20)\d{2}\b/)||[""])[0]),0,0,false)})).sort((a,b)=>b.s-a.s).slice(0,3).map(z=>z.x.id);
 if(!ids.length)return[];
 const E=(await wget({action:"wbgetentities",ids:ids.join("|"),props:"claims|labels",languages:"fr|en"})).entities||{};
 const val=(c,p)=>(c[p]||[]).map(z=>z.mainsnak&&z.mainsnak.datavalue&&z.mainsnak.datavalue.value).filter(Boolean);
 const qid=(c,p,n)=>val(c,p).filter(v=>v.id).slice(0,n).map(v=>v.id);
 const need=new Set(),rows=ids.filter(id=>E[id]).map(id=>{const e=E[id],c=e.claims||{},dir=S?[...qid(c,"P170",3),...qid(c,"P57",3)].slice(0,3):qid(c,"P57",3),prod=S?[...qid(c,"P449",3),...qid(c,"P272",3)].slice(0,3):qid(c,"P272",3),r={e,dir,gen:qid(c,"P136",3),act:qid(c,"P161",5),prod};
  [...r.dir,...r.gen,...r.act,...r.prod].forEach(i=>need.add(i));return r});
 const L={};if(need.size){const l=(await wget({action:"wbgetentities",ids:[...need].slice(0,50).join("|"),props:"labels",languages:"fr|en"})).entities||{};
  for(const k in l){const lb=l[k].labels||{};L[k]=(lb.fr||lb.en||{}).value||""}}
 const nm=a=>a.map(i=>L[i]).filter(Boolean),num=v=>{const z=v&&v.amount?parseInt(v.amount,10):0;return z>0?z:""};
 return rows.map(r=>{const c=r.e.claims||{},lb=r.e.labels||{},du=val(c,"P2047")[0];
  const yrs=[...val(c,S?"P580":"P577"),...(S?val(c,"P577"):[])].map(t=>t&&t.time?(t.time.match(/\d{4}/)||[""])[0]:"").filter(Boolean).map(Number);
  let min="";if(du&&du.amount){const u=du.unit||"",a=parseFloat(du.amount);min=Math.round(/Q25235$/.test(u)?a*60:/Q11574$/.test(u)?a/60:a)}
  const fr=(lb.fr||{}).value,en=(lb.en||{}).value;
  const o={titre:fr||en||q,titreOriginal:fr&&en&&sk(fr)!==sk(en)?en:"",realisateur:nm(r.dir).join(", "),duree:min,genre:nm(r.gen).join(" / "),annee:yrs.length?String(Math.min(...yrs)):"",acteurs:nm(r.act).join(", "),production:nm(r.prod).join(", ")||"—"};
  if(S){o.saisons=num(val(c,"P2437")[0]);o.episodes=num(val(c,"P1113")[0])}
  return o})}
async function tmdbTv(q,y){const res=(await tget("/search/tv",{query:q,language:"fr-FR",include_adult:"false"})).results||[];
 const top=res.map(m=>({m,s:rank(q,y,[m.name,m.original_name],(m.first_air_date||"").slice(0,4),m.vote_count,m.popularity,m.poster_path)})).sort((a,b)=>b.s-a.s).slice(0,4);
 return Promise.all(top.map(async({m},i)=>{
  try{const d=await tget("/tv/"+m.id,{language:"fr-FR",append_to_response:"credits"}),cr=d.credits||{},pc=d.production_companies&&d.production_companies.length?d.production_companies:(d.networks||[]);
   const reg=(d.seasons||[]).filter(z=>z.season_number>0).sort((a,b)=>a.season_number-b.season_number);
   const seasonEpisodes=await Promise.all(reg.map(async s=>{if(i>1)return{season:s.season_number,episodes:s.episode_count||0};
    try{const sd=await tget("/tv/"+m.id+"/season/"+s.season_number,{language:"fr-FR"});return{season:s.season_number,episodes:(sd.episodes||[]).length}}catch(e){return{season:s.season_number,episodes:s.episode_count||0}}}));
   return{titre:d.name||m.name,titreOriginal:d.original_name||"",realisateur:(d.created_by||[]).map(x=>x.name).join(", "),duree:(d.episode_run_time||[])[0]||(d.last_episode_to_air||{}).runtime||"",genre:(d.genres||[]).slice(0,3).map(x=>x.name).join(" / "),annee:(d.first_air_date||"").slice(0,4),acteurs:(cr.cast||[]).slice(0,5).map(x=>x.name).join(", "),production:pc.slice(0,3).map(x=>x.name).join(", ")||"—",affiche:d.poster_path||"",synopsis:d.overview||"",saisons:d.number_of_seasons||"",episodes:d.number_of_episodes||"",seasonEpisodes}}
  catch(e){return{titre:m.name,titreOriginal:m.original_name||"",realisateur:"",duree:"",genre:"",annee:(m.first_air_date||"").slice(0,4),acteurs:"",production:"—",affiche:m.poster_path||"",synopsis:m.overview||"",saisons:"",episodes:"",seasonEpisodes:null}}}))}
function sagaList(){const m=new Map();D.forEach(x=>{if(!isT(x)||typeof x.sg!=="string")return;const n=x.sg.trim(),k=key(n);if(!k)return;const e=m.get(k)||{};e[n]=(e[n]||0)+1;m.set(k,e)});return[...m.values()].map(e=>Object.entries(e).sort((a,b)=>b[1]-a[1])[0][0]).sort((a,b)=>a.localeCompare(b,"fr"))}
function sagaCanon(v){const k=key(v);return sagaList().find(n=>key(n)===k)||v}
function sagaMenu(open){const m=$("sgm"),b=$("sgd");if(!m||!b)return;if(!open){m.hidden=true;b.setAttribute("aria-expanded","false");return}
 const l=sagaList();m.innerHTML=l.length?l.map(n=>'<button type="button" class="sgi" data-sg="'+esc(n)+'">'+esc(n)+'</button>').join(""):'<div class="sge">Aucune saga enregistrée pour l\'instant : tape un nom.</div>';m.hidden=false;b.setAttribute("aria-expanded","true")}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("#sgd,#sgm .sgi");if(!b){if(!$("sgm").hidden&&!e.target.closest("#sgw"))sagaMenu(false);return}
 if(b.id==="sgd"){sagaMenu($("sgm").hidden);return}$("fSg").value=b.dataset.sg;sagaMenu(false);$("fSg").dispatchEvent(new Event("input",{bubbles:true}))});
function sagaUI(t){const M=t==="m",e=$("fSg"),S=$("s");sagaMenu(false);if(sagaUI.o===undefined)sagaUI.o=S.querySelector("option[value=sg]");const O=sagaUI.o;
 if(e){$("sgw").hidden=M;e.placeholder=t==="b"?"Saga ou série de livres (ex. Les aventures de Tintin)":"Partie de (saga, ex. Star Wars)"}
 if(O){if(M){if(O.isConnected){if(S.value==="sg")S.value="t";O.remove()}}else if(!O.isConnected)S.insertBefore(O,S.querySelector("option[value=s]"))}}
function musicUI(M){SUP=M?SUPM:SUPF;sup.clear();["fMc","fMp","fMe","fMx","fMv"].forEach(i=>{const e=$(i);if(e)e.hidden=!M});setOptA(!M);const o=a=>a.map(v=>"<option>"+v+"</option>").join("");
 $("su").innerHTML='<option value="">Tous les supports</option>'+o(SUP);$("fS").innerHTML=o(SUP);
 $("s").querySelector("option[value=r]").textContent=M?"Artiste":"Réalisateur";
 $("fr").placeholder=M?"Artiste":"Réalisateur";$("fP").placeholder=M?"Label":"Maison de production";
 $("fa").hidden=M;$("fA").hidden=M;$("fO").placeholder=M?"Liste des titres, un par ligne (## Disque 2 pour séparer les disques)":"Synopsis";$("synA").style.display=M?"none":"";
 ["sdir","sact"].forEach(i=>{const e=$(i);if(!e)return;const w=e.closest(".clear-wrap,.dd")||e;w.style.display=M?"none":"";if(M)e.value=""});$("bcr").hidden=false;$("fG").placeholder=M?"Style (ex. Rock / Rap / Électro)":"Genre (ex. Comédie / Action)";$("s").querySelector("option[value=g]").textContent=M?"Style":"Genre";$("q").placeholder=M?"Album, artiste ou label":"Titre, réalisateur, acteur ou production";
 $("cam").setAttribute("aria-label",M?"Photo de la pochette":"Photo de la jaquette");$("sq").placeholder=M?"Cherche par titre ou artiste":"Cherche par titre";
 if(M){$("dice").textContent="🎲 Tire-moi un album";$("sst").options[0].textContent="Pas encore écoutés";$("sst").options[1].textContent="Écoutés ou non";
  $("st").innerHTML='<option value="">Écoutés ou non</option><option value="vu">Écoutés</option><option value="nv">Pas encore écoutés</option><option value="pr">Prêtés</option>'}}

/* ---------- livres : Google Livres (sans clé), Open Library en secours ---------- */
const SDU0=$("sdu").innerHTML;
const GBC={"Fiction":"Fiction","Comics & Graphic Novels":"BD","Juvenile Fiction":"Jeunesse","Juvenile Nonfiction":"Jeunesse","Biography & Autobiography":"Biographie","History":"Histoire","Science":"Science","Humor":"Humour","Poetry":"Poésie","Drama":"Théâtre","Philosophy":"Philosophie","Cooking":"Cuisine","Travel":"Voyage","Art":"Art","Psychology":"Psychologie","Self-Help":"Développement personnel","Business & Economics":"Économie","Fantasy":"Fantasy","Science Fiction":"Science-fiction","Thrillers":"Thriller","Mystery & Detective":"Policier","Romance":"Romance","Horror":"Horreur"};
const htmlTxt=s=>{try{return new DOMParser().parseFromString(String(s||"").replace(/<br\s*\/?>|<\/p>/gi,"\n"),"text/html").body.textContent.replace(/[ \t]+/g," ").replace(/\n\s*\n+/g,"\n").trim()}catch(e){return String(s||"").replace(/<[^>]*>/g," ").trim()}};
const gbMap=v=>{const i=v.volumeInfo||{},cat=(i.categories||[]).join(" / "),low=cat.toLowerCase();
 const gen=[...new Set(cat.split(/\s*\/\s*/).map(c=>GBC[c]).filter(Boolean))].slice(0,3).join(" / ");
 const sup=/manga/.test(low)?"Manga":/comics|graphic/.test(low)?"BD":/juvenile|children/.test(low)?"Jeunesse":/fiction|novel|literary/.test(low)?"Roman":/biograph|history|science|philosoph|psycholog|business|self-help/.test(low)?"Essai":"";
 return{titre:(i.title||"")+(i.subtitle?" : "+i.subtitle:""),realisateur:(i.authors||[]).join(", "),annee:(i.publishedDate||"").slice(0,4),duree:i.pageCount||"",genre:gen,production:i.publisher||"",synopsis:htmlTxt(i.description),affiche:i.imageLinks&&v.id?"gb:"+v.id:"",support:sup,acteurs:""}};
const GBK="mt_gbooks_key";
const gbkey=()=>{try{return(localStorage.getItem(GBK)||"").trim()}catch(e){return""}};
/* Google Livres : avec ta clé si elle existe ; si Google la refuse (400/403), on retente sans clé plutôt que de planter */
async function gbJ(u,ms){const k=gbkey();if(!k)return fj(u,undefined,ms,1);try{return await fj(u+"&key="+encodeURIComponent(k),undefined,ms,1)}catch(e){if(e&&(e.status===400||e.status===403))return fj(u,undefined,ms,1);throw e}}
async function gbSearch(q,n){const j=await gbJ("https://www.googleapis.com/books/v1/volumes?printType=books&country=FR&maxResults="+(n||8)+"&q="+encodeURIComponent(q),9000);return(j.items||[]).map(gbMap).filter(x=>x.titre)}
async function olSearch(p,n){const j=await fj("https://openlibrary.org/search.json?limit="+(n||8)+"&fields=title,author_name,first_publish_year,number_of_pages_median,publisher,cover_i&"+p,undefined,9000,1);
 return(j.docs||[]).map(d=>({titre:d.title||"",realisateur:(d.author_name||[]).slice(0,3).join(", "),annee:d.first_publish_year?String(d.first_publish_year):"",duree:d.number_of_pages_median||"",genre:"",production:(d.publisher||[])[0]||"",synopsis:"",affiche:d.cover_i?"ol:"+d.cover_i:"",support:"",acteurs:""})).filter(x=>x.titre)}
/* doublons : même titre + même auteur (nom de famille) ; on fusionne les infos des deux sources */
const dedupBooks=a=>{const m=new Map();a.forEach(x=>{const pa=sk(String(x.realisateur||"").split(",")[0]).split(" ").filter(Boolean),au=(pa.pop()||"")+(pa.length?pa[0][0]:""),k=sk(x.titre)+"|"+au,o=m.get(k);
 if(!o)m.set(k,Object.assign({},x));else for(const f in x)if(!o[f]&&x[f])o[f]=x[f]});return[...m.values()]};
const rankBooks=(q,a,au)=>{const qt=sk(q+" "+(au||"")).split(" ").filter(Boolean);return a.map((x,i)=>{const hay=sk(x.titre+" "+x.realisateur).split(" "),cov=qt.filter(t=>hay.includes(t)).length/Math.max(1,qt.length);
 return{x,s:cov*60+tmScore(q,[x.titre])*.4+(au?tmScore(au,[x.realisateur])*.2:0)+(x.affiche?3:0)+(x.synopsis?2:0)+(x.duree?1:0)-i*.3}}).sort((p,r)=>r.s-p.s).map(z=>z.x)};
/* q = titre, au = auteur (facultatif) : on interroge « titre » ET « auteur » séparément, puis on élargit si rien */
/* q = titre, au = auteur (facultatif). Google Livres et Open Library sont interrogés EN MÊME TEMPS : si l'un est saturé ou lent, l'autre répond quand même */
async function findBook(q,au){$("sc").innerHTML="";const c=q.replace(/[\s-]/g,"");
 if(!au&&/^(\d{13}|\d{9}[\dXx])$/.test(c)){await lookupISBN(c);return}
 const my=++fseq,Q=q.replace(/"/g," ").replace(/\s+/g," ").trim(),A=String(au||"").replace(/"/g," ").replace(/\s+/g," ").trim();msg("Recherche en cours…");
 const okv=r=>r.status==="fulfilled"?r.value:[],erv=r=>r.status==="rejected"?r.reason:null;
 const both=async(g,o)=>{const rs=await Promise.allSettled([g(),o()]);return{a:okv(rs[0]),o:okv(rs[1]),ge:erv(rs[0]),oe:erv(rs[1])}};
 let r=A?await both(()=>gbSearch('intitle:"'+Q+'" inauthor:"'+A+'"',10),()=>olSearch("title="+encodeURIComponent(Q)+"&author="+encodeURIComponent(A)))
  :await both(()=>gbSearch(Q,10),()=>olSearch("q="+encodeURIComponent(Q)));
 if(A&&!r.a.length&&!r.o.length&&!(r.ge&&r.oe))r=await both(()=>gbSearch(Q+" "+A,10),()=>olSearch("q="+encodeURIComponent(Q+" "+A)));
 if(my!==fseq)return;
 if(r.ge&&r.oe){msg("Recherche impossible ("+netMsg(r.ge)+") : réessaie dans un instant, ou remplis la fiche à la main.");return}
 const src=r.a.length&&r.o.length?"Google Livres + Open Library":r.a.length?"Google Livres":"Open Library";
 show(rankBooks(Q,dedupBooks(r.a.concat(r.o)),A).slice(0,6),src)}
/* ISBN : nettoyage, ISBN-10 <-> ISBN-13, contrôle de la clé */
const isbn13c=d=>{let t=0;for(let i=0;i<12;i++)t+=(+d[i])*(i%2?3:1);return(10-t%10)%10};
const isbn10c=d=>{let t=0;for(let i=0;i<9;i++)t+=(+d[i])*(10-i);const r=(11-t%11)%11;return r===10?"X":String(r)};
function isbnNorm(v){const c=String(v||"").toUpperCase().replace(/[^0-9X]/g,"");
 if(/^\d{9}[\dX]$/.test(c)){let i13="978"+c.slice(0,9);i13+=isbn13c(i13);return{ok:isbn10c(c)===c[9],i10:c,i13}}
 if(/^\d{13}$/.test(c)){const ok=isbn13c(c)===+c[12];const i10=/^978/.test(c)?c.slice(3,12)+isbn10c(c.slice(3,12)):"";return{ok,i10,i13:c}}
 return null}
const gbVol=async id=>{try{return gbMap(await gbJ("https://www.googleapis.com/books/v1/volumes/"+encodeURIComponent(id)+"?country=FR",9000))}catch(e){return null}};
/* source 1 : Google Livres (ISBN-13 puis ISBN-10 ; le résumé complet est pris dans la fiche détaillée si la liste n'en a pas) */
async function isbnGB(n){let out=[],err=null;
 for(const q of [n.i13,n.i10].filter(Boolean)){try{const r=await gbSearch("isbn:"+q,3);if(r.length){out=r;break}}catch(e){err=e}}
 if(!out.length){if(err)throw err;return[]}
 if(!out[0].synopsis&&out[0].affiche){const d=await gbVol(out[0].affiche.slice(3));if(d&&d.synopsis)out[0].synopsis=d.synopsis}
 return out}
/* source 2 : Open Library (fiche de l'édition + fiche de l'œuvre pour le résumé et l'auteur) */
/* source 2 : Open Library (fiche de l'édition + fiche de l'œuvre pour le résumé et l'auteur) ; délai court, pas de relance : on ne bloque plus les autres sources */
const olKey=k=>/^\/(works|authors)\/OL\d+[A-Z]$/.test(String(k));
async function isbnOL(n){let ed=null,err=null;const f=u=>fj(u,undefined,7000,0);
 for(const q of [n.i13,n.i10].filter(Boolean)){try{ed=await f("https://openlibrary.org/isbn/"+q+".json");if(ed&&ed.title)break}catch(e){if(!(e&&e.status===404))err=e}}
 if(!ed||!ed.title){if(err)throw err;return[]}
 const tx=v=>v?(typeof v==="string"?v:(v.value||"")):"";let syn=tx(ed.description),au="";
 try{const wk=(ed.works||[])[0];if(wk&&olKey(wk.key)){const w=await f("https://openlibrary.org"+wk.key+".json");if(!syn)syn=tx(w.description);
  const ks=(w.authors||[]).map(z=>z.author&&z.author.key).filter(olKey).slice(0,2);
  au=(await Promise.all(ks.map(k=>f("https://openlibrary.org"+k+".json").then(z=>z.name||"").catch(()=>"")))).filter(Boolean).join(", ")}}catch(e){}
 const cov=(ed.covers||[]).find(z=>z>0);
 return[{titre:ed.title+(ed.subtitle?" : "+ed.subtitle:""),realisateur:au,annee:((ed.publish_date||"").match(/\d{4}/)||[""])[0],duree:ed.number_of_pages||"",genre:"",production:(ed.publishers||[])[0]||"",synopsis:htmlTxt(syn),affiche:cov?"ol:"+cov:"",support:"",acteurs:""}]}
/* source 3 : Open Library, interface « api/books » : un seul appel (titre, auteurs, éditeur, pages), répond vite même quand la source 2 traîne */
async function isbnOL2(n){const k=[n.i13,n.i10].filter(Boolean).map(v=>"ISBN:"+v).join(","),j=await fj("https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys="+k,undefined,8000,0),d=Object.values(j||{})[0];
 if(!d||!d.title)return[];
 return[{titre:d.title+(d.subtitle?" : "+d.subtitle:""),realisateur:(d.authors||[]).map(a=>a.name).filter(Boolean).join(", "),annee:((d.publish_date||"").match(/\d{4}/)||[""])[0],duree:d.number_of_pages||"",genre:"",production:((d.publishers||[])[0]||{}).name||"",synopsis:"",affiche:"",support:"",acteurs:""}]}
/* un même ISBN = une même édition : les 3 sources partent en parallèle, la fiche s'affiche dès la première réponse, les suivantes complètent seulement les champs encore vides */
const LATE={fT:"titre",fR:"realisateur",fY:"annee",fD:"duree",fG:"genre",fP:"production",fO:"synopsis"};
function lateFill(m){for(const id in LATE){const e=$(id),v=m[LATE[id]];if(e&&v&&!String(e.value).trim()){e.value=v;if(id==="fO"&&cur)cur.ov=v}}if(cur&&!cur.pi&&m.affiche)cur.pi=m.affiche;coverUI()}
async function lookupISBN(raw){const c=String(raw).replace(/[^0-9Xx]/g,""),n=isbnNorm(c);$("sq").value=c;$("sc").innerHTML="";$("ocrl").innerHTML="";
 if(!n){msg("« "+c+" » n'est pas un ISBN valide (10 ou 13 chiffres) : vérifie le code ou cherche par titre.");return false}
 const my=++fseq,warn=n.ok?"":" Attention : la clé de contrôle de cet ISBN est incorrecte, vérifie le code.",acc={},names=[],errs=[];let shown=false;
 const apply=(name,arr)=>{if(my!==fseq||!arr||!arr.length)return;
  for(const f in arr[0])if(!acc[f]&&arr[0][f])acc[f]=arr[0][f];
  acc.isbn=n.i13;if(!names.includes(name))names.push(name);
  if(!shown){shown=true;fill(acc);$("manual").hidden=false;$("manual").open=true;$("sc").innerHTML=""}else lateFill(acc);
  msg("Fiche proposée par "+names.join(" + ")+" (ISBN "+n.i13+") : relis-la avant d'ajouter."+warn)};
 const run=(name,fn)=>fn().then(r=>apply(name,r)).catch(e=>{errs.push(e)});
 msg("ISBN "+n.i13+" : recherche dans Google Livres et Open Library…");
 await Promise.all([run("Google Livres",()=>isbnGB(n)),run("Open Library",()=>isbnOL(n)),run("Open Library",()=>isbnOL2(n))]);
 if(my!==fseq)return shown;
 if(!shown){msg("ISBN "+n.i13+" : deuxième tentative…");
  await Promise.all([run("Google Livres",()=>gbSearch(n.i13,3)),run("Open Library",()=>olSearch("isbn="+n.i13)),run("Open Library",()=>olSearch("q="+n.i13))]);
  if(my!==fseq)return shown}
 if(!shown){cur=Object.assign({},cur,{isbn:n.i13});$("manual").hidden=false;$("manual").open=true;
  msg((errs.length>=4?"Recherche impossible ("+netMsg(errs[0])+")":"ISBN "+n.i13+" introuvable dans Google Livres et Open Library")+" : l'ISBN est déjà noté dans la fiche, tape le titre et l'auteur, ou lance une recherche par titre."+warn);return false}
 return true}
/* résumé d'un livre : ISBN (si connu) d'abord, puis recherche par titre ; plusieurs sources, on garde celles qui ont un texte */
async function bookSyn(t,au,is){const out=[],q=v=>String(v||"").replace(/"/g," ").trim(),jobs=[];
 if(is){jobs.push(isbnGB(is).then(r=>r.map(x=>[x,"Google Livres (ISBN)"])),isbnOL(is).then(r=>r.map(x=>[x,"Open Library (ISBN)"])))}
 jobs.push((async()=>{const r=await gbSearch('intitle:"'+q(t)+'"'+(au?' inauthor:"'+q(au)+'"':""),8),top=rankBooks(t,r,au).filter(x=>tmScore(t,[x.titre])>=50).slice(0,4),res=[];
  for(const x of top){if(!x.synopsis&&x.affiche){const d=await gbVol(x.affiche.slice(3));if(d)x.synopsis=d.synopsis}res.push([x,"Google Livres"])}return res})());
 jobs.push((async()=>{const j=await fj("https://openlibrary.org/search.json?limit=4&fields=key,title,first_publish_year&title="+encodeURIComponent(t)+(au?"&author="+encodeURIComponent(au):"")),res=[];
  for(const d of(j.docs||[]).filter(d=>tmScore(t,[d.title])>=60).slice(0,3)){try{const w=await fj("https://openlibrary.org"+d.key+".json"),v=w.description;res.push([{titre:d.title,annee:d.first_publish_year||"",synopsis:htmlTxt(v&&v.value?v.value:v)},"Open Library"])}catch(e){}}return res})());
 const rs=await Promise.allSettled(jobs);
 rs.forEach(r=>{if(r.status==="fulfilled")r.value.forEach(([x,src])=>{if(x&&x.synopsis&&x.synopsis.length>10&&!out.some(o=>o.synopsis===x.synopsis))out.push({...x,src})})});
 if(!out.length&&rs.every(r=>r.status==="rejected"))throw rs[0].reason;
 return out}
function bookUI(B){const o=a=>a.map(v=>"<option>"+v+"</option>").join(""),ov=a=>a.map(v=>'<option value="'+v+'">'+v+'</option>').join(""),sel=v=>$("s").querySelector("option[value="+v+"]");
 if(B){SUP=SUPB;sup.clear();$("su").innerHTML='<option value="">Tous les types</option>'+o(SUPB);$("fS").innerHTML=o(SUPB);$("su").setAttribute("aria-label","Type");
  sel("r").textContent="Auteur";sel("l").textContent="Pages";sel("s").textContent="Type";sel("p").textContent="Éditeur";setOptA(false)
  $("fr").placeholder="Auteur";$("fP").placeholder="Éditeur";$("fa").hidden=true;$("fA").hidden=true;
  $("fO").placeholder="Résumé";$("synA").style.display="none";
  $("fG").placeholder="Genre (ex. Polar / SF / Fantasy)";$("q").placeholder="Titre, auteur ou éditeur";
  $("cam").setAttribute("aria-label","Photo de la couverture");$("sq").placeholder="Titre, auteur ou ISBN";$("bcr").hidden=false;
  $("dice").textContent="🎲 Tire-moi un livre";$("sst").options[0].textContent="Pas encore lus";$("sst").options[1].textContent="Lus ou non";
  $("st").innerHTML='<option value="">Lus ou non</option><option value="vu">Lus</option><option value="nv">Pas encore lus</option><option value="pr">Prêtés</option>';
  $("du").innerHTML='<option value="">Toutes les longueurs</option>'+ov([...TRB,"Non renseignée"]);
  $("sdu").innerHTML='<option value="">Longueur : peu importe</option><option value="150">Moins de 150 pages</option><option value="300">Moins de 300 pages</option><option value="500">Moins de 500 pages</option>'}
 else{sel("l").textContent="Durée";sel("s").textContent="Support";sel("p").textContent="Production / label";setOptA(typ!=="m")
  $("su").setAttribute("aria-label","Support");$("du").innerHTML='<option value="">Toutes les durées</option>'+ov([...TR,"Non renseignée"]);$("sdu").innerHTML=SDU0}}
/* Scanner de code-barres : BarcodeDetector s'il existe ET lit tous les formats utiles, sinon ZXing (chargé à la demande) ; bascule automatique si un moteur échoue */
let bstream=null,bstop=null,bsess=0,bopen=false;
const BCF=["ean_13","ean_8","upc_a","upc_e"];
const bel=i=>$(i)||{};   /* tolère un index.html plus ancien (sans les nouveaux éléments du scanner) */
function bsClose(){bsess++;bopen=false;if(bstop){try{bstop()}catch(e){}bstop=null}
 if(bstream){bstream.getTracks().forEach(t=>{try{t.stop()}catch(e){}});bstream=null}
 const v=$("bv");try{v.pause()}catch(e){}v.srcObject=null;bel("bi").hidden=true;bel("bt").hidden=true;$("bs").hidden=true}
let zxp=null;
const loadZX=()=>window.ZXing?Promise.resolve():zxp||(zxp=new Promise((a,b)=>{const e=document.createElement("script"),t=setTimeout(()=>{e.remove();b(new Error("zxing-timeout"))},15000);e.src="https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js";e.onload=()=>{clearTimeout(t);a()};e.onerror=()=>{clearTimeout(t);e.remove();b(new Error("zxing-load"))};document.head.append(e)}).catch(e=>{zxp=null;throw e}));
const chk=c=>{const d=c.split("").map(Number),k=d.pop();let t=0;d.reverse().forEach((v,i)=>t+=v*(i%2?1:3));return(10-t%10)%10===k};
/* UPC-E (8 chiffres : système 0 ou 1 + 6 chiffres + clé) -> UPC-A (12 chiffres) ; "" si la clé ne correspond pas */
const upceToA=c=>{if(!/^[01]\d{7}$/.test(c))return"";const n=c[0],d=c.slice(1,7),k=c[7],m=d[5];let b;if(m<="2")b=d.slice(0,2)+m+"0000"+d.slice(2,5);else if(m==="3")b=d.slice(0,3)+"00000"+d.slice(3,5);else if(m==="4")b=d.slice(0,4)+"00000"+d[4];else b=d.slice(0,5)+"0000"+m;const a=n+b+k;return chk(a)?a:""};
const ean=c=>{c=String(c);if(!/^\d+$/.test(c))return false;if(c.length===13||c.length===12)return chk(c);if(c.length===8)return chk(c)||!!upceToA(c);return false};
const bcVars=c=>{c=String(c).replace(/\D/g,"");const o=[c];if(c.length===8){const a=upceToA(c);if(a){o.push(a);o.push("0"+a)}}if(c.length===12)o.push("0"+c);if(c.length===13&&c[0]==="0")o.push(c.slice(1));return[...new Set(o.filter(Boolean))]};
const camErr=e=>{const n=e&&e.name;
 if(e&&e.zx)return"Le lecteur de code-barres n'a pas pu se charger (connexion coupée ou bloqueur de contenu ?). La caméra n'est pas en cause : réessaie, ou tape le code dans la recherche.";
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return"Ce navigateur ne donne pas accès à la caméra ici (il faut une page en https). Tape le code dans la recherche.";
 if(n==="NotAllowedError"||n==="SecurityError")return"Accès à la caméra refusé : autorise-la dans les réglages de ton navigateur ou de ton téléphone, ou tape le code dans la recherche.";
 if(n==="NotFoundError"||n==="OverconstrainedError"||n==="DevicesNotFoundError")return"Aucune caméra utilisable sur cet appareil : tape le code dans la recherche.";
 if(n==="NotReadableError"||n==="TrackStartError")return"La caméra est utilisée par une autre appli : ferme-la, puis réessaie.";
 return"Le scanner n'a pas pu démarrer"+(n?" ("+n+")":"")+" : réessaie, ou tape le code dans la recherche."};
/* moteur natif : on ne l'utilise en premier que s'il lit les 4 formats ; sinon ZXing d'abord (natif partiel en second recours) */
async function bcNative(){if(!("BarcodeDetector"in window))return null;
 try{const B=window.BarcodeDetector;let f=BCF;if(B.getSupportedFormats){const s=await B.getSupportedFormats();f=BCF.filter(x=>s.includes(x))}
  if(!f.length)return null;return{d:new B({formats:f}),full:f.length===BCF.length}}catch(e){return null}}
async function bcZX(){const bad=()=>{const x=new Error("zx");x.zx=1;return x};
 try{await loadZX()}catch(e){throw bad()}
 const Z=window.ZXing;if(!Z||!Z.MultiFormatReader)throw bad();
 const h=new Map(),rd=new Z.MultiFormatReader();h.set(Z.DecodeHintType.POSSIBLE_FORMATS,[Z.BarcodeFormat.EAN_13,Z.BarcodeFormat.EAN_8,Z.BarcodeFormat.UPC_A,Z.BarcodeFormat.UPC_E]);h.set(Z.DecodeHintType.TRY_HARDER,true);rd.setHints(h);return{Z,rd}}
/* lampe torche : le bouton n'apparaît que si la caméra annonce vraiment la fonction ; s'il échoue, on le retire */
function bcTorch(tr,live){const b=bel("bt");let on=false;
 try{const cp=tr.getCapabilities?tr.getCapabilities():{};if(!cp.torch)return false}catch(e){return false}
 b.hidden=false;b.textContent="🔦 Lampe";
 b.onclick=async()=>{try{await tr.applyConstraints({advanced:[{torch:!on}]});on=!on;b.textContent=on?"🔦 Éteindre":"🔦 Lampe"}catch(e){b.hidden=true;if(live())bel("bm").textContent="La lampe n'est pas disponible sur cet appareil."}};return true}
async function scanCode(){if(bopen)return;bopen=true;
 const my=++bsess,live=()=>my===bsess,v=$("bv"),bm=$("bm"),seen=new Map();let done=false,bad=0,lastErr=null;
 bm.textContent="Autorise la caméra si on te le demande, puis place le code-barres dans le cadre.";$("bs").hidden=false;
 /* tous les codes de l'image sont examinés ; un code n'est accepté que s'il est valide (format + clé) ET lu deux fois à moins de 1,5 s d'écart */
 const ok=list=>{if(done||!live())return;const t=Date.now(),cs=(list||[]).map(x=>String(x==null?"":x).replace(/\s/g,"")).filter(c=>ean(c));
  if(!cs.length){if(list&&list.length&&++bad>=4){bad=0;bm.textContent="Lecture incertaine : évite les reflets, tiens le code bien à plat, à 10–20 cm."}return}
  for(const c of cs){const s=seen.get(c);if(s&&t-s.t<1500){s.n++;s.t=t}else seen.set(c,{n:1,t});
   if(seen.get(c).n>=2){done=true;bsClose();try{navigator.vibrate&&navigator.vibrate(40)}catch(e){}
    lookupBC(c).catch(e=>msg("La recherche par code a échoué : "+((e&&e.message)||e)));return}}};
 const gum=async()=>{const md=navigator.mediaDevices;
  try{return await md.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}},audio:false})}
  catch(e){const n=e&&e.name;if(n==="OverconstrainedError"||n==="ConstraintNotSatisfiedError"||n==="NotFoundError")return await md.getUserMedia({video:true,audio:false});throw e}};
 try{
  const s=await gum();
  if(!live()){s.getTracks().forEach(t=>t.stop());return}   /* fermé pendant la demande d'autorisation : on libère la caméra tout de suite */
  bstream=s;const tr=s.getVideoTracks()[0];
  if(tr){tr.addEventListener("ended",()=>{if(live()&&!done){bsClose();msg("La caméra s'est interrompue (autre appli, mise en veille…) : relance le scan.")}});
   try{const cp=tr.getCapabilities?tr.getCapabilities():{};if(cp.focusMode&&cp.focusMode.includes("continuous"))await tr.applyConstraints({advanced:[{focusMode:"continuous"}]})}catch(e){}}
  v.srcObject=s;await v.play();if(!live())return;
  bel("bi").hidden=false;const tor=tr?bcTorch(tr,live):false;
  bm.textContent="Place le code-barres dans le cadre, bien à plat et bien éclairé.";
  setTimeout(()=>{if(live()&&!done)bm.textContent="Rien de lu ? Recule un peu (10 à 20 cm), évite les reflets"+(tor?", ou allume la lampe":"")+". Sinon ferme et tape le code."},9000);
  const nat=await bcNative();if(!live())return;
  const order=nat&&nat.full?["n","z"]:nat?["z","n"]:["z"];
  const launch=async i=>{if(!live())return;
   if(i>=order.length){bsClose();msg(lastErr&&lastErr.zx?camErr(lastErr):"Le lecteur de code-barres ne fonctionne pas sur cet appareil : tape le code dans la recherche, ou prends le dos de la boîte en photo.");return}
   const r={on:true};bstop=()=>{r.on=false};
   const fail=e=>{if(!r.on||!live())return;r.on=false;lastErr=e;launch(i+1)};
   try{
    if(order[i]==="n"){const d=nat.d;let nf=0;
     const tick=async()=>{if(!r.on)return;try{if(v.readyState>=2){const res=await d.detect(v);nf=0;if(r.on)ok((res||[]).map(z=>z&&z.rawValue))}}catch(e){if(++nf>=3)return fail(e)}if(r.on)setTimeout(tick,150)};tick()}
    else{const zx=await bcZX();if(!r.on||!live())return;const{Z,rd}=zx,cv=document.createElement("canvas"),cx=cv.getContext("2d",{willReadFrequently:true}),Bn=[Z.HybridBinarizer,Z.GlobalHistogramBinarizer||Z.HybridBinarizer];let n=0,nf=0;
     /* on alterne : image entière / bande centrale, avec deux binariseurs (aide contre reflets et zones sombres) */
     const tick=()=>{if(!r.on)return;let t=null;
      try{if(v.videoWidth){const W=v.videoWidth,H=v.videoHeight,m=n++%4,crop=m%2===0,sw=crop?W*.8:W,sh=crop?H*.4:H,sx=(W-sw)/2,sy=(H-sh)/2,k=Math.min(1,1280/sw);cv.width=Math.round(sw*k);cv.height=Math.round(sh*k);cx.drawImage(v,sx,sy,sw,sh,0,0,cv.width,cv.height);
        try{t=rd.decode(new Z.BinaryBitmap(new Bn[m>>1](new Z.HTMLCanvasElementLuminanceSource(cv)))).getText()}catch(e){}   /* « rien trouvé » = cas normal */
        nf=0}}catch(e){if(++nf>=30)return fail(e)}
      if(t)ok([t]);if(r.on)setTimeout(tick,120)};tick()}
   }catch(e){fail(e)}};
  await launch(0);
 }catch(e){if(!live())return;bsClose();msg(camErr(e))}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function mbget(u,t=2){return fj(u,undefined,12000,t)}
/* films / séries : code-barres -> titre du produit (UPCitemdb, gratuit sans compte, quota journalier) -> recherche normale */
const cleanVT=v=>{let s=String(v).replace(/^\s*(movie|film|dvd|blu[ -]?ray|4k|uhd|ultra hd|video|vidéo)\s*[-–:|]\s*/i,"");
 s=s.replace(/[\[(][^\])]*[\])]/g," ").replace(/\b(blu[ -]?ray|dvd|4k|uhd|ultra hd|hd|steelbook|coffret|edition|édition|collector|widescreen|import|combo|disc|disque|digital copy|region\s*\d|vostfr|multilangues?)\b/gi," ").replace(/\b(19|20)\d{2}\b\s*$/,"").replace(/[-–:+|]+\s*$/,"").replace(/\s+/g," ").trim();
 return nice(s)};
/* « Au Bout De La Nuit » / « AU BOUT DE LA NUIT » -> « Au bout de la nuit » (prudent : on ne touche pas aux titres qui ont déjà une casse normale) */
const nice=s=>{s=String(s||"").trim();if(!s)return s;const w=s.split(" "),cap=x=>/^[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'’]+$/.test(x);
 if(w.length>1&&s===s.toUpperCase()&&/[A-ZÀ-Þ]/.test(s))s=s.toLowerCase();
 else if(w.length>1&&w.every(x=>cap(x)||/^[a-zà-öø-ÿ'’]+$/.test(x)||/^\d+$/.test(x))&&w.filter(cap).length>=Math.ceil(w.length/2))s=w.map((x,k)=>k&&cap(x)?x.toLowerCase():x).join(" ");
 return s.charAt(0).toUpperCase()+s.slice(1)};
async function lookupBC(c){if(typ==="b")return await lookupISBN(c);if(typ==="f"||typ==="s")return false;c=String(c).replace(/\D/g,"");$("sq").value=c;$("sc").innerHTML="";msg("Code "+c+" : recherche…");
 /* UPC (12) et EAN (13 avec 0 devant) sont le même code : on essaie les deux écritures */
 const vars=bcVars(c);
 try{let rs=[];
  for(const v of vars){const u=new URL("https://musicbrainz.org/ws/2/release/");u.searchParams.set("query",'barcode:"'+v+'"');u.searchParams.set("fmt","json");u.searchParams.set("limit","8");
   rs=(await mbget(u)).releases||[];if(rs.length)break;await sleep(1100)}
  if(!rs.length){msg("Code "+c+" absent de MusicBrainz (fréquent sur les éditions rares) : cherche par titre.");return false}
  const fm=x=>{const f=((x.media||[])[0]||{}).format||"";return/vinyl|12"|7"|10"/i.test(f)?"Vinyle":/cass/i.test(f)?"K7":/digital/i.test(f)?"MP3":"CD"},seenRG=new Set(),a=[];
  for(const x of rs){const g=x["release-group"]&&x["release-group"].id;if(g&&seenRG.has(g))continue;if(g)seenRG.add(g);
   a.push({titre:x.title,realisateur:(x["artist-credit"]||[]).map(z=>z.name).join(", "),annee:(x.date||"").slice(0,4),affiche:g?"mb:"+g:"",support:fm(x),genre:"",production:((x["label-info"]||[])[0]||{}).label?((x["label-info"]||[])[0].label.name||""):"",duree:"",acteurs:"",synopsis:"",g})}
  for(const c2 of a.slice(0,3)){if(!c2.g)continue;try{await sleep(1100);const t=await mbget("https://musicbrainz.org/ws/2/release-group/"+c2.g+"?inc=tags&fmt=json",1);c2.genre=(t.tags||[]).sort((p,q)=>q.count-p.count).slice(0,3).map(z=>z.name).join(" / ")}catch(e){}}
  show(a.slice(0,3),"MusicBrainz (code-barres)");return true}
 catch(e){msg(navigator.onLine?"MusicBrainz ne répond pas : réessaie dans un instant ou cherche par titre.":"Pas de connexion : remplis la fiche à la main.")}}
$("bc").onclick=scanCode;$("bx").onclick=bsClose;
/* le scanner se ferme (et libère la caméra) si l'appli passe en arrière-plan ou si on appuie sur Échap */
document.addEventListener("visibilitychange",()=>{if(document.hidden&&bopen)bsClose()});window.addEventListener("pagehide",()=>{if(bopen)bsClose()});document.addEventListener("keydown",e=>{if(e.key==="Escape"&&bopen)bsClose()});
/* MusicBrainz (sans clé) + pochettes Cover Art Archive */
async function mbTracks(rg){const j=await mbget("https://musicbrainz.org/ws/2/release-group/"+rg+"?inc=releases&fmt=json",1);
 const rs=(j.releases||[]).slice().sort((a,b)=>((a.status==="Official"?0:1)-(b.status==="Official"?0:1))||String(a.date||"9").localeCompare(String(b.date||"9")));
 for(const r of rs.slice(0,3)){await sleep(1100);const d=await mbget("https://musicbrainz.org/ws/2/release/"+r.id+"?inc=recordings&fmt=json",1),md=d.media||[];if(!md.some(m=>(m.tracks||[]).length))continue;
  return md.map((m,i)=>{const t=(m.tracks||[]).map(x=>x.title||(x.recording||{}).title||"").filter(Boolean);return(md.length>1?"## "+(m.title||"Disque "+(i+1))+"\n":"")+t.join("\n")}).join("\n")}
 return""}
const MBX=/live|compilation|soundtrack|remix|demo|mixtape|dj-mix|interview|spokenword|audiobook/i;
async function mbz(q,y,au){const cl=v=>String(v||"").replace(/[+\-&|!(){}\[\]^"~*?:\\\/]/g," ").replace(/\s+/g," ").trim(),c=cl(q),A=cl(au);if(!c)return[];
 const run=async query=>{const u=new URL("https://musicbrainz.org/ws/2/release-group/");u.searchParams.set("query",query+(y?" AND firstreleasedate:"+y:""));u.searchParams.set("fmt","json");u.searchParams.set("limit","15");return(await mbget(u))["release-groups"]||[]};
 let list=[];
 if(A){list=await run('releasegroup:("'+c+'") AND artist:("'+A+'")');if(!list.length)list=await run("(releasegroup:("+c+" "+A+") OR artist:("+c+" "+A+"))")}
 else list=await run("(releasegroup:("+c+") OR artist:("+c+"))");
 const full=(c+" "+A).trim(),qt=sk(full).split(" ").filter(Boolean);
 const rows=list.map(x=>{const art=(x["artist-credit"]||[]).map(a=>a.name).join(", "),hay=sk(x.title+" "+art).split(" "),cov=qt.filter(t=>hay.includes(t)).length/Math.max(1,qt.length),pt=x["primary-type"]||"",st=(x["secondary-types"]||[]).join(" "),yr=(x["first-release-date"]||"").slice(0,4);
  let s=(x.score||0)*.4+cov*50+(sk(x.title)===sk(c)?25:0)+(pt==="Album"?15:pt==="EP"?5:pt==="Single"?-12:0)-(st&&!MBX.test(full)?15:0);
  if(y&&yr)s+=+yr===+y?20:Math.abs(yr-y)===1?6:0;
  return{s,v:{titre:x.title,realisateur:art,annee:yr,genre:(x.tags||[]).sort((a,b)=>b.count-a.count).slice(0,3).map(t=>t.name).join(" / "),affiche:"mb:"+x.id,production:"",duree:"",acteurs:"",synopsis:""}}}).sort((a,b)=>b.s-a.s);
 return dedupC(rows.map(r=>r.v)).slice(0,6)}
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
 if(typ==="m"){let a;try{a=await mbz(q,y,au)}catch(e){ms2("Recherche impossible ("+netMsg(e)+") : remplis la fiche à la main.");return}sh2(a,"MusicBrainz");return}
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
const loadTess=()=>window.Tesseract?Promise.resolve():new Promise((a,b)=>{const e=document.createElement("script");e.src="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";e.onload=a;e.onerror=b;document.head.append(e)});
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
$("sh").onclick=async()=>{const base=/^https?:$/.test(location.protocol)?location.origin+location.pathname.replace(/index\.html$/,""):"https://pierremehouas-beep.github.io/Ma-Mediatheque/",
 full="My Mediatheque : catalogue tes films, séries, albums et livres, gratuit et sans compte. Ouvre ce lien sur ton smartphone ou ton PC, puis ajoute l'appli à ton écran d'accueil (iPhone : Partager → « Sur l'écran d'accueil » ; Android et PC : menu du navigateur → « Installer l'application ») :\n"+base;
 try{if(navigator.share){await navigator.share({title:"My Mediatheque",text:full});return}}catch(e){if(e&&e.name==="AbortError")return}
 try{await navigator.clipboard.writeText(full);$("sgs").textContent="Lien copié : colle-le dans un message."}catch(e){$("sgs").textContent="Lien à envoyer : "+base}};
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
/* ---------- démarrage ---------- */
(async()=>{
 try{db=await openDB()}catch(e){db=null;$("n").textContent="Stockage indisponible";const s=$("sgs");if(s)s.textContent="Attention : le navigateur ne permet pas d’ouvrir le stockage. Les modifications ne pourront pas être sauvegardées. Essaie un navigateur récent en HTTPS."}
 try{D=(await idb("readonly",s=>s.getAll()))||[]}catch(e){D=[];$("n").textContent="Erreur de stockage — données non chargées";alert("Impossible de lire ta collection. Ne vide pas les données du navigateur : vérifie le navigateur ou restaure une sauvegarde.")}
 try{const bad=clean(D);if(bad.length){let ok=0;const sn=((await sdb("readonly",z=>z.getAll()))||[]).sort((p,q)=>p.id-q.id).map(x=>{try{return new Map(JSON.parse(x.data).map(f=>[f.id,f]))}catch(e){return new Map()}});
  bad.forEach(f=>{for(const m of sn){const o=m.get(f.id);if(o&&typeof o.n==="number"&&o.n>=0&&o.n<=5){f.n=o.n;ok++;break}}});
  quiet=1;await putMany(bad);quiet=0;alert("Réparation des notes : "+ok+" notes retrouvées sur "+bad.length+" abîmées."+(ok<bad.length?" Les autres sont à refaire, ou réimporte ton dernier CSV (réglages).":""))}}catch(e){quiet=0}
 try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
 lists();draw();try{const a=(await sdb("readonly",z=>z.getAll()))||[];if(D.length&&(!a.length||Date.now()-Math.max(...a.map(z=>z.id))>864e5))snap("auto")}catch(e){}})();

/* ---------- installation (Android / PC) : le bouton n'apparaît que si le navigateur la propose ---------- */
let ipr=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();ipr=e;const b=$("instr");if(b)b.hidden=false});
window.addEventListener("appinstalled",()=>{ipr=null;const b=$("instr");if(b)b.hidden=true});
{const b=$("inst");if(b)b.onclick=async()=>{if(!ipr)return;try{ipr.prompt();await ipr.userChoice}catch(e){}ipr=null;$("instr").hidden=true}}
if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
const APP_VER="v70";   /* même numéro que le cache de sw.js (my-mediatheque-v70) : affiché en bas des Réglages pour savoir quelle version tourne */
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
  const c=e.target.closest&&e.target.closest("[data-copy]");
  if(c){const pre=document.getElementById("ip-cfcode")||ipb.querySelector("pre");if(!pre)return;const txt=pre.textContent;
   const ok=()=>{c.textContent="Code copié ✓";setTimeout(()=>{c.textContent="Copier le code du relais"},2000)};
   const sel=()=>{try{const r=document.createRange();r.selectNodeContents(pre);const s=getSelection();s.removeAllRanges();s.addRange(r);c.textContent="Code sélectionné : fais « Copier »"}catch(x){}};
   if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(ok,sel);else sel();return}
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
