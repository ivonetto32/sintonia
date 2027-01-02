/* Teste do Sintonia. Na pasta do repositório (precisa do Playwright com Chromium):
     node tests/comparativo.js                         confere o index.html e termina com erro se algo quebrou
     node tests/comparativo.js arquivo.html saida.json também grava o que aconteceu, para comparar duas versões (cmp)
                                                       e ver se a mudança só alterou o que devia
   O que reprova está em "Conferência", no fim. Mudança de propósito que altere uma delas: ajustar a conferência.
   Audius, Internet Archive e Radio Browser são simulados, com dados fictícios; nada sai para a internet. */
"use strict";
const {chromium}=require("playwright");const http=require("http"),fs=require("fs"),path=require("path"),zlib=require("zlib");
const RAIZ=path.resolve(__dirname,".."),ARQ=path.resolve(process.argv[2]||path.join(RAIZ,"index.html")),SAIDA=process.argv[3],PORTA=8792;
const TIPOS={".html":"text/html",".js":"text/javascript",".webmanifest":"application/manifest+json",".png":"image/png",".json":"application/json"};
/* Áudio de 2 min em silêncio (WAV: a música não acaba durante o teste) e imagem de 1 ponto (PNG) */
function wav(){const n=8000*120,b=Buffer.alloc(44+n);b.write("RIFF",0);b.writeUInt32LE(36+n,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(8000,28);b.writeUInt16LE(1,32);b.writeUInt16LE(8,34);b.write("data",36);b.writeUInt32LE(n,40);b.fill(128,44);return b}
const PNG=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==","base64");
/* Dados fictícios */
const faixasAu=n=>Array.from({length:n},(_,i)=>({id:"t"+(i+1),title:"Faixa de teste "+(i+1),user:{name:"Artista Exemplo "+(i%3+1)},duration:120+i,genre:"",permalink:"/exemplo/faixa-"+(i+1),artwork:{"480x480":"https://img.exemplo/capa"+(i+1)+".png"}}));
const radios=n=>Array.from({length:n},(_,i)=>({stationuuid:"r"+(i+1),name:"Rádio Exemplo "+(i+1),state:"Estado Exemplo",country:"Brasil",countrycode:"BR",favicon:"https://img.exemplo/radio.png",url_resolved:"https://stream.exemplo/radio"+(i+1),hls:0,lastcheckok:1,tags:"pop,rock",homepage:"https://radio.exemplo"}));
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split("?")[0]);if(p==="/")p="/index.html";
  if(p==="/index.html"){r.writeHead(200,{"content-type":"text/html","cache-control":"no-cache"});return r.end(fs.readFileSync(ARQ))}
  const f=path.join(RAIZ,p);if(!f.startsWith(RAIZ)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
  r.writeHead(200,{"content-type":TIPOS[path.extname(f)]||"application/octet-stream"});r.end(fs.readFileSync(f))});
const SOM=wav();
async function rotas(ctx){await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/,async rt=>{const u=new URL(rt.request().url());
  if(u.hostname==="api.audius.co"){if(u.pathname==="/"||u.pathname==="")return rt.fulfill({json:{data:["https://api.audius.co"]}});
    if(/\/stream$/.test(u.pathname))return rt.fulfill({body:SOM,contentType:"audio/wav"});
    if(u.pathname==="/v1/tracks/trending"){const g=(u.searchParams.get("genre")||"").replace(/\W+/g,""),pg=(u.searchParams.get("time")||"")+(u.searchParams.get("offset")||"");return rt.fulfill({json:{data:faixasAu(12).map(x=>({...x,id:g+"-"+pg+"-"+x.id}))}})}
    if(u.pathname==="/v1/tracks/search")return rt.fulfill({json:{data:faixasAu(6).map(t=>({...t,id:"s"+t.id,title:"Busca "+u.searchParams.get("query")+" "+t.id}))}})}
  if(u.hostname==="archive.org"){if(u.pathname==="/advancedsearch.php")return rt.fulfill({json:{response:{docs:[{identifier:"item-exemplo-1",title:"Item 1",creator:"Criador Exemplo"},{identifier:"item-exemplo-2",title:"Item 2",creator:"Criador Exemplo"}]}}});
    if(u.pathname.startsWith("/metadata/"))return rt.fulfill({json:{metadata:{creator:"Criador Exemplo",subject:"rock"},files:[1,2,3].map(i=>({name:"faixa"+i+".mp3",format:"VBR MP3",title:"Arquivo "+i,length:"180"}))}});
    if(u.pathname.startsWith("/download/"))return rt.fulfill({body:SOM,contentType:"audio/wav"});
    if(u.pathname.startsWith("/services/img/"))return rt.fulfill({body:PNG,contentType:"image/png"})}
  if(/radio-browser\.info$/.test(u.hostname)){if(u.pathname==="/json/stations/search")return rt.fulfill({json:radios(8)});if(u.pathname.startsWith("/json/url/"))return rt.fulfill({json:{ok:true}});return rt.fulfill({json:[]})}
  if(u.hostname==="stream.exemplo")return rt.fulfill({body:SOM,contentType:"audio/wav"});
  if(u.hostname==="img.exemplo")return rt.fulfill({body:PNG,contentType:"image/png"});
  return rt.abort()})}
const limpa=x=>JSON.parse(JSON.stringify(x).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g,"<hora>").replace(/"(at|ts|t|when|added|played)":\d{12,}/g,"\"$1\":0"));
(async()=>{
  await new Promise(r=>srv.listen(PORTA,"127.0.0.1",r));const b=await chromium.launch();const res={};
  async function abrir(nome,guardado,sw="block"){const ctx=await b.newContext({serviceWorkers:sw,acceptDownloads:true});await rotas(ctx);const p=await ctx.newPage();const erros=[];
    if(guardado)await p.addInitScript(g=>{for(const [k,v] of Object.entries(g))localStorage.setItem("sintonia."+k,JSON.stringify(v))},guardado);
    p.on("pageerror",e=>erros.push(String(e.message)));p.on("console",m=>{if(m.type()==="error"&&!/Failed to load resource|NotSupportedError|play\(\)/.test(m.text()))erros.push(m.text())});
    await p.addInitScript(()=>{let s=7;Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647};const D=Date,fixo=new D("2026-12-12T12:00:00").getTime();let passo=0;
      window.Date=class extends D{constructor(...a){super(...(a.length?a:[fixo+passo]))}static now(){return fixo+passo}};setInterval(()=>{passo+=1000},1000)});
    await p.goto(`http://127.0.0.1:${PORTA}/`);await p.waitForFunction(()=>document.querySelectorAll("#genreGrid .gcard").length>0,null,{timeout:10000}).catch(()=>{});
    res[nome]={erros};return {p,ctx,r:res[nome]}}
  const ocioso=async p=>{let a="",n=0;for(let i=0;i<80&&n<5;i++){const x=await p.evaluate(()=>document.body.innerText.length+"|"+(window.S?S.queue.length:0));if(x===a)n++;else{n=0;a=x}await p.waitForTimeout(200)}};
  const tela=async(p,sel)=>((await p.textContent(sel).catch(()=>""))||"").replace(/\s+/g," ").trim();
  const estado=p=>p.evaluate(()=>({fila:S.queue.map(t=>t.id),atual:S.qi,favs:lib.favs.map(t=>t.id),pls:lib.pls.map(x=>({nome:x.name,faixas:x.tracks.map(t=>t.id)})),hist:lib.hist.map(h=>h.t.id),ls:Object.keys(localStorage).sort(),
    gravado:Object.fromEntries(Object.keys(localStorage).sort().map(k=>{let v;try{v=JSON.parse(localStorage.getItem(k))}catch{v=localStorage.getItem(k)}return [k,v]}))}));
  const fim=async x=>{x.r.estado=limpa(await estado(x.p));await x.ctx.close()};
  /* 1. Abre na Início */
  {const x=await abrir("abre");x.r.inicio=await tela(x.p,"#v-inicio");await fim(x)}
  /* 2. Rádio infinita de um gênero, favorita a faixa e abre a Biblioteca */
  {const x=await abrir("genero");const p=x.p;await p.click("#genreGrid .gcard");await ocioso(p);x.r.tocando=[await tela(p,"#npTitle"),await tela(p,"#npArtist"),await tela(p,"#npSrc")];await p.click("#npClose");await ocioso(p);x.r.mini=await tela(p,"#mini");
    await p.click("#miniFav");await ocioso(p);await p.click('#tabs [data-tab="bib"]');await ocioso(p);x.r.bib=await tela(p,"#v-bib");
    await p.click('#tabs [data-tab="inicio"]');await ocioso(p);x.r.inicio=await tela(p,"#v-inicio");await fim(x)}
  /* 3. Busca */
  {const x=await abrir("busca");const p=x.p;await p.click('#tabs [data-tab="buscar"]');await p.fill("#q","rock");await p.press("#q","Enter");await ocioso(p);
    x.r.resultado=await tela(p,"#v-buscar");await fim(x)}
  /* 4. Rádios: lista e toca a primeira */
  {const x=await abrir("radios");const p=x.p;await p.click('#tabs [data-tab="radios"]');await ocioso(p);x.r.lista=await tela(p,"#rList");
    await p.click("#rList li >> nth=0").catch(()=>{});await ocioso(p);if(await p.evaluate(()=>document.querySelector("#np").classList.contains("open")))await p.click("#npClose");await ocioso(p);x.r.mini=await tela(p,"#mini");await fim(x)}
  /* 5. Backup: baixa, apaga tudo e restaura; e um arquivo que não é do Sintonia */
  {const x=await abrir("backup");const p=x.p;await p.click("#genreGrid .gcard");await ocioso(p);await p.click("#npClose");await ocioso(p);await p.click("#miniFav");await ocioso(p);
    const [dl]=await Promise.all([p.waitForEvent("download",{timeout:10000}).catch(()=>null),p.evaluate(()=>exportBackup())]);
    const txt=dl?fs.readFileSync(await dl.path(),"utf8"):"";x.r.backup=limpa(txt?JSON.parse(txt):null);
    const tmp=path.join(require("os").tmpdir(),"sintonia-teste-backup.json");fs.writeFileSync(tmp,txt||"{}");
    await p.evaluate(()=>{lib.favs.length=0});await p.setInputFiles("#pickBackup",tmp);await ocioso(p);x.r.toast1=await tela(p,"#toast");
    fs.writeFileSync(tmp,JSON.stringify({app:"outro",favs:[]}));await p.setInputFiles("#pickBackup",tmp);await ocioso(p);x.r.toast2=await tela(p,"#toast");await fim(x)}
  /* 6. Rádio infinita: a fila acaba enquanto a busca de mais músicas ainda está em andamento */
  {const x=await abrir("fimDaFila");const p=x.p;await p.click("#genreGrid .gcard");await ocioso(p);await p.click("#npClose");await ocioso(p);
    x.r.resultado=await p.evaluate(async()=>{S.idx=S.queue.length-1;const n=S.queue.length;maybeRefill();await next(true);return {cresceu:S.queue.length>n,posicao:S.idx-(n-1),parou:audio.paused}});await fim(x)}
  /* 7. Outro gênero escolhido enquanto a rádio infinita do primeiro busca mais músicas */
  {const x=await abrir("trocaGenero");const p=x.p;await p.click("#genreGrid .gcard");await ocioso(p);await p.click("#npClose");await ocioso(p);
    x.r.resultado=await p.evaluate(async()=>{const ga=S.ctx.g.audius.replace(/\W+/g,""),gb=GENRES[1].audius.replace(/\W+/g,"");const busca=refill();startGenre(GENRES[1]);await busca;await new Promise(r=>setTimeout(r,1500));
      return {doPrimeiro:S.queue.filter(t=>t.id.startsWith("au:"+ga+"-")).length,doSegundo:S.queue.filter(t=>t.id.startsWith("au:"+gb+"-")).length}});await ocioso(p);await fim(x)}
  /* 8. Busca, troca de fonte para só Audius e a mesma busca de novo */
  {const x=await abrir("buscaFonte");const p=x.p;await p.click('#tabs [data-tab="buscar"]');await p.fill("#q","rock");await p.press("#q","Enter");await ocioso(p);
    await p.click('#tabs [data-tab="inicio"]');await p.click('#srcChips [data-src="audius"]');await ocioso(p);
    await p.click('#tabs [data-tab="buscar"]');await p.click('#searchTabs [data-st="radios"]');await ocioso(p);await p.click('#searchTabs [data-st="musicas"]');await ocioso(p);
    x.r.resultado=await tela(p,"#searchOut");x.r.doArchive=await p.evaluate(()=>[...document.querySelectorAll("#searchOut li")].filter(li=>/Internet Archive/.test(li.textContent)).length);await fim(x)}
  /* 9. Arrastar para tirar da fila uma música, e a fila muda antes de a linha sumir */
  {const x=await abrir("arrastar");const p=x.p;await p.click("#genreGrid .gcard");await ocioso(p);await p.click("#npClose");await ocioso(p);
    await p.evaluate(()=>{renderQueue();document.querySelector("#queue").classList.add("open")});
    x.r.resultado=await p.evaluate(async()=>{const alvo=S.idx+3,id=S.queue[alvo].id,li=document.querySelector(`#qList li[data-i="${alvo}"]`),r=li.getBoundingClientRect(),y=r.top+r.height/2;
      const toque=(tipo,xx)=>{const t=new Touch({identifier:1,target:li,clientX:xx,clientY:y});li.dispatchEvent(new TouchEvent(tipo,{touches:tipo==="touchend"?[]:[t],changedTouches:[t],bubbles:true,cancelable:true}))};
      toque("touchstart",300);toque("touchmove",250);toque("touchmove",150);toque("touchend",150);
      S.queue.splice(S.idx+1,0,{...S.queue[0],id:"extra"});await new Promise(r=>setTimeout(r,500));return {saiuAArrastada:!S.queue.some(t=>t.id===id),tamanho:S.queue.length}});await fim(x)}
  /* 10. Valores inesperados guardados no aparelho (modo de repetir e fonte) */
  {const x=await abrir("guardados",{repeat:"xyz",src:"outra"});const p=x.p;await p.click("#genreGrid .gcard");await ocioso(p);
    x.r.resultado=await p.evaluate(()=>{const antes={repeat:S.repeat,src:S.src};$("btnRepeat").click();return {antes,depois:S.repeat,titulo:$("btnRepeat").title}});
    await p.click("#npClose");await ocioso(p);x.r.inicio=await tela(p,"#v-inicio");await fim(x)}
  /* 11. Sem espaço no aparelho: favoritar, apagar o histórico e importar; e tirar uma música do aparelho que falha */
  {const x=await abrir("semEspaco");const p=x.p;await p.click("#genreGrid .gcard");await ocioso(p);await p.click("#npClose");await ocioso(p);
    const toasts=[];await p.exposeFunction("__toast",t=>toasts.push(t));
    await p.evaluate(()=>{new MutationObserver(()=>{const t=document.querySelector("#toast").textContent.trim();if(t)window.__toast(t)}).observe(document.querySelector("#toast"),{childList:true,characterData:true,subtree:true});
      const orig=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(/^sintonia\.(favs|pls|hist)$/.test(k))throw new DOMException("cheio","QuotaExceededError");return orig.call(this,k,v)}});
    await p.click("#miniFav");await ocioso(p);await p.evaluate(()=>clearHistory());await ocioso(p);
    const tmp=path.join(require("os").tmpdir(),"sintonia-teste-espaco.json");fs.writeFileSync(tmp,JSON.stringify({app:"sintonia",type:"backup",version:1,favs:[],pls:[],hist:[]}));
    await p.setInputFiles("#pickBackup",tmp);await ocioso(p);
    await p.evaluate(()=>{const t={id:"local:teste",kind:"local",title:"Música do aparelho",artist:"Artista Exemplo",url:"",duration:60,genre:"",source:"Aparelho"};local.map.set(t.id,{t});local.list.push(t);idb.del=async()=>{throw new Error("falhou")};
      trackMenu(t,{list:"locais"})});await p.click("#menuBox .item.danger");await ocioso(p);
    x.r.avisos=toasts;x.r.locais=await p.evaluate(()=>local.list.map(t=>t.id));await fim(x)}
  /* 12. Rádio tocada da Busca, do Histórico e dos quadros da Início: sozinha ou com as outras rádios da lista */
  {const x=await abrir("radiosListas");const p=x.p;const fila=()=>p.evaluate(()=>({fila:S.queue.map(t=>t.id),atual:S.idx}));
    const fecha=async()=>{await ocioso(p);if(await p.evaluate(()=>document.querySelector("#np").classList.contains("open")))await p.click("#npClose");await ocioso(p)};
    await p.click('#tabs [data-tab="buscar"]');await p.click('#searchTabs [data-st="radios"]');await p.fill("#q","exemplo");await p.press("#q","Enter");await ocioso(p);
    await p.click('#searchOut li >> nth=1 >> [data-act="play"]');await fecha();x.r.busca=await fila();
    await p.click('#tabs [data-tab="radios"]');await ocioso(p);await p.click('#rList li >> nth=2 >> [data-act="play"]');await fecha();await p.click('#rList li >> nth=3 >> [data-act="play"]');await fecha();
    await p.click('#tabs [data-tab="inicio"]');await p.evaluate(()=>renderHome());await ocioso(p);await p.click('#recent [data-tile] >> nth=1');await fecha();x.r.inicio=await fila();
    await p.click('#tabs [data-tab="bib"]');await p.evaluate(()=>bibGo("historico"));await ocioso(p);await p.click('#histList li >> nth=1 >> [data-act="play"]').catch(e=>{});await fecha();x.r.historico=await fila();await fim(x)}
  /* 13. Abre de novo sem internet, com a cópia guardada pelo sw.js */
  {const x=await abrir("semInternet",undefined,"allow");const p=x.p;
    x.r.guardou=await p.evaluate(()=>Promise.race([navigator.serviceWorker.ready.then(()=>true),new Promise(r=>setTimeout(()=>r(false),10000))]));
    await x.ctx.setOffline(true);x.r.abriu=await p.reload({timeout:10000}).then(()=>p.waitForFunction(()=>document.querySelectorAll("#genreGrid .gcard").length>0,null,{timeout:10000})).then(()=>true,()=>false);
    if(x.r.abriu)await fim(x);else await x.ctx.close()}
  if(SAIDA)fs.writeFileSync(SAIDA,JSON.stringify(res,null,1));

  /* Conferência: o que tem de valer em qualquer versão. Cada linha falha sozinha, sem parar as outras. */
  let falhas=0,certas=0;
  const confere=(nome,f)=>{let v=false,e="";try{v=f()}catch(x){e=" ("+x.message+")"}if(v){certas++}else{falhas++;console.log("FALHOU  "+nome+e)}};
  const R=res,semErro=(k,v)=>confere(k+": sem erro de JavaScript "+v.erros.slice(0,2).join(" | ").slice(0,300),()=>!v.erros.length);
  for(const [k,v] of Object.entries(R))semErro(k,v);
  confere("abre: a Início mostra os gêneros",()=>/Rock/.test(R.abre.inicio)&&/Jazz/.test(R.abre.inicio));
  confere("gênero: toca uma música e enche a fila",()=>R.genero.tocando[0]&&R.genero.mini.includes(R.genero.tocando[0])&&R.genero.estado.fila.length>=12);
  confere("gênero: favorito e histórico gravados",()=>R.genero.estado.gravado["sintonia.favs"].length===1&&R.genero.estado.gravado["sintonia.hist"].length===1);
  confere("busca: mostra os resultados das duas fontes",()=>/Artista Exemplo/.test(R.busca.resultado)&&/Internet Archive/.test(R.busca.resultado));
  confere("rádios: lista e toca a primeira, com as outras na fila",()=>/Rádio Exemplo 8/.test(R.radios.lista)&&/Rádio Exemplo 1/.test(R.radios.mini)&&R.radios.estado.fila.length===8);
  confere("backup: baixa com o favorito e restaura",()=>R.backup.backup.app==="sintonia"&&R.backup.backup.favs.length===1&&R.backup.estado.favs.length===1);
  confere("backup: recusa arquivo de outro app",()=>/não é do Sintonia/.test(R.backup.toast2));
  confere("rádio infinita: segue quando a fila acaba",()=>R.fimDaFila.resultado.cresceu&&R.fimDaFila.resultado.posicao===1&&!R.fimDaFila.resultado.parou);
  confere("rádio infinita: nada do gênero antigo na fila do novo",()=>R.trocaGenero.resultado.doPrimeiro===0&&R.trocaGenero.resultado.doSegundo>0);
  confere("busca: respeita a troca de fonte",()=>R.buscaFonte.doArchive===0&&/Artista Exemplo/.test(R.buscaFonte.resultado));
  confere("fila: arrastar tira a música arrastada",()=>R.arrastar.resultado.saiuAArrastada);
  confere("valores guardados estranhos não quebram",()=>R.guardados.resultado.antes.repeat==="off"&&R.guardados.resultado.antes.src==="all"&&R.guardados.resultado.depois==="all");
  confere("sem espaço: só avisos de falha, e a música continua na lista",()=>R.semEspaco.avisos.length===4&&R.semEspaco.avisos.every(t=>/^Não foi possível/.test(t))&&R.semEspaco.locais.length===1);
  confere("rádios: tocam com as outras da Busca, da Início e do Histórico",()=>["busca","inicio","historico"].every(k=>R.radiosListas[k].fila.length>1&&R.radiosListas[k].fila.every(id=>id.startsWith("rb:"))));
  confere("sem internet: a cópia guardada abre",()=>R.semInternet.guardou&&R.semInternet.abriu);
  await b.close();srv.close();console.log(`${certas} ok, ${falhas} falha(s)`);process.exit(falhas?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
