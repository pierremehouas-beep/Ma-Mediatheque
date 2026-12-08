// Tests du suivi d'épisodes et des doublons. Lancer : node --test doublons_test.js (depuis la racine du dépôt ou tests/)
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm"),path=require("path");
const ROOT=fs.existsSync(path.join(__dirname,"sync.js"))?__dirname:path.join(__dirname,"..");
const read=f=>fs.readFileSync(path.join(ROOT,f),"utf8"),app=read("app.js");
const line=s=>{const l=app.split("\n").find(x=>x.startsWith(s));assert.ok(l,s);return l};
const ctx={window:{},document:{getElementById:()=>null}};vm.createContext(ctx);
const code=[line("const esc="),line("const isT=").replace(/const isT=x=>\(x.k\|\|"f"\)===typ,/,"const "),
 app.slice(app.indexOf("const epOpen"),app.indexOf("const epHTML")),"const today=()=>'2026-12-08';"].join("\n");
vm.runInContext(code.replace(/^const own=/,"const own=")+"\nthis.T={own,seen,prog,epSeasons,epTrack,epNext,epToggle,epAlign,epAny};",ctx);
vm.runInContext(read("doublons.js"),ctx);
const de=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const T=ctx.T,M=ctx.window.MTDup;
const serie=(o={})=>({id:"s1",k:"s",t:"Show",ns:3,seasonEpisodes:[{season:0,episodes:2},{season:1,episodes:3},{season:2,episodes:2},{season:3,episodes:2}],ownedSeasons:3,...o});
test("épisodes : cocher, prochain, restants",()=>{const f=serie();assert.ok(T.epToggle(f,1,1,"one"));assert.ok(T.epToggle(f,1,2,"one"));
 const t=T.epTrack(f);de(T.epNext(t),{s:1,e:3});assert.equal(t.reduce((a,z)=>a+z.done,0),2);assert.ok(T.prog(f));});
test("épisodes : saison complète => saisons vues, série terminée à la fin",()=>{const f=serie();T.epToggle(f,1,0,"all");assert.equal(f.sw,1);T.epToggle(f,2,0,"all");T.epToggle(f,3,0,"all");assert.equal(f.sw,3);assert.ok(T.seen(f));assert.ok(f.vu&&f.vc===1);
 T.epToggle(f,2,1,"one");assert.equal(f.sw,1);assert.ok(!T.seen(f));assert.ok(!f.vu);});
test("épisodes : ancien compteur « saisons vues » conservé (matérialisé sans perte)",()=>{const f=serie({sw:2});assert.equal(T.epTrack(f)[1].done,2);T.epToggle(f,3,1,"one");assert.equal(f.sw,2);de(f.eps[1],[1,2,3]);de(f.eps[3],[1]);});
test("épisodes : sans détail des saisons, rien ne change",()=>{const f={id:"x",k:"s",t:"A",ns:2,sw:1};assert.equal(T.epTrack(f),null);assert.equal(T.epToggle(f,1,1,"one"),false);assert.equal(f.sw,1);});
test("épisodes : alignement après +/−",()=>{const f=serie();T.epToggle(f,1,2,"one");f.sw=1;T.epAlign(f);de(f.eps[1],[1,2,3]);f.sw=0;T.epAlign(f);assert.ok(!f.eps);});
test("doublons : même édition = doublon ; DVD/Blu-ray = éditions différentes",()=>{
 const L=[{id:"1",t:"Le Parrain",y:"1972",s:"DVD"},{id:"2",t:"Parrain",y:"1972",s:"DVD"},{id:"3",t:"Le Parrain",y:"1972",s:"Blu-ray"},{id:"4",t:"Le Parrain (steelbook)",y:"1972",s:"DVD"},{id:"5",t:"Heat",y:"1995"}];
 const r=M.find(L);assert.equal(r.dups.length,1);de([r.dups[0].a.id,r.dups[0].b.id],["1","2"]);assert.ok(r.eds.length>=2);});
test("doublons : remake et artistes différents ne sont pas liés",()=>{assert.equal(M.classify({id:"a",t:"Scarface",y:"1932"},{id:"b",t:"Scarface",y:"1983"}),null);
 assert.equal(M.classify({id:"a",k:"m",t:"Greatest Hits",r:"Queen"},{id:"b",k:"m",t:"Greatest Hits",r:"ABBA"}),null);});
test("doublons : même ISBN = doublon, ISBN différent = édition",()=>{const b=(i,x)=>({id:i,k:"b",t:"Dune",r:"Frank Herbert",isbn:x});assert.equal(M.classify(b("1","978-2-266-1"),b("2","9782266 1")).dup,true);assert.equal(M.classify(b("1","111"),b("2","222")).dup,false);});
test("doublons : paire ignorée n'est plus proposée",()=>{const L=[{id:"1",t:"Alien"},{id:"2",t:"Alien"}];assert.equal(M.find(L,new Set([M.pairId(L[0],L[1])])).dups.length,0);});
test("fusion : aucune information perdue",()=>{
 const A={id:"1",t:"Alien",y:"1979",s:"DVD",n:4,c:"Super",vu:"2024-01-01",vc:2,da:2000,l:{n:"Paul",d:"2025-01-01"},custom:"x"};
 const B={id:"2",t:"Alien",y:"1979",s:"DVD",g:"Horreur",c:"Culte",vu:"2025-05-05",da:1000,wl:true,extra:{z:1},n:5};
 const m=M.merge(A,B,{});assert.equal(m.id,"1");assert.equal(m.g,"Horreur");assert.equal(m.n,4);assert.match(m.c,/Super[\s\S]*Culte/);assert.equal(m.vu,"2025-05-05");assert.equal(m.vc,3);assert.equal(m.da,1000);
 assert.ok(!m.wl);assert.equal(m.l.n,"Paul");assert.equal(m.custom,"x");de(m.extra,{z:1});de(M.conflicts(A,B),["n"]);assert.equal(M.merge(A,B,{n:"O"}).n,5);
 assert.equal(A.c,"Super");});
test("fusion séries : épisodes cochés réunis",()=>{const A=serie({id:"1"}),B=serie({id:"2"});T.epToggle(A,1,1,"one");T.epToggle(B,1,2,"one");T.epToggle(B,2,0,"all");
 const m=M.merge(A,B,{});de(m.eps[1],[1,2]);de(m.eps[2],[1,2]);assert.ok(!m.sw);});
