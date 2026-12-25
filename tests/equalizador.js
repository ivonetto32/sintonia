/* Teste do equalizador e do volume reforçado, com fontes simuladas de outra origem (com e sem CORS). Na pasta do repositório:
     node tests/equalizador.js
   Mede o som que sai do app em tons graves (80 Hz), médios (1500 Hz) e agudos (9000 Hz). Dados fictícios; nada sai para a internet. */
"use strict";
const {chromium}=require("playwright");const http=require("http"),fs=require("fs"),path=require("path"),assert=require("assert");
const RAIZ=path.resolve(__dirname,".."),PORTA=8794;const FOTOS=process.argv[2];
/* 60 s com os três tons juntos; "alto" chega perto do máximo, para conferir que não distorce */
function wav(amp){const tx=44100,n=tx*60,b=Buffer.alloc(44+n*2);b.write("RIFF",0);b.writeUInt32LE(36+n*2,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(tx,24);b.writeUInt32LE(tx*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++){const t=2*Math.PI*i/tx;b.writeInt16LE(Math.round(32767*amp*(Math.sin(80*t)+Math.sin(1500*t)+Math.sin(9000*t))/3),44+i*2)}return b}
const baixo=wav(.06),alto=wav(.95);
const srv=http.createServer((q,r)=>{const p=q.url.split("?")[0]==="/"?"/index.html":q.url.split("?")[0],f=path.join(RAIZ,p);if(!f.startsWith(RAIZ)||!fs.existsSync(f)){r.writeHead(404);return r.end()}
  r.writeHead(200,{"content-type":{".html":"text/html",".js":"text/javascript"}[path.extname(f)]||"application/octet-stream"});r.end(fs.readFileSync(f))});
/* Outra origem de verdade: ?cors=1 libera o som */
const fonte=http.createServer((q,r)=>{const b=q.url.includes("alto")?alto:baixo,h={"content-type":"audio/wav","accept-ranges":"bytes"};if(q.url.includes("cors=1"))h["access-control-allow-origin"]="*";
  const m=/bytes=(\d+)-(\d*)/.exec(q.headers.range||"");if(m){const a=+m[1],z=m[2]?+m[2]:b.length-1;r.writeHead(206,{...h,"content-range":`bytes ${a}-${z}/${b.length}`,"content-length":z-a+1});return r.end(b.subarray(a,z+1))}
  r.writeHead(200,{...h,"content-length":b.length});r.end(b)});
(async()=>{
  await new Promise(r=>srv.listen(PORTA,"127.0.0.1",r));await new Promise(r=>fonte.listen(PORTA+1,"127.0.0.1",r));
  const b=await chromium.launch({args:["--autoplay-policy=no-user-gesture-required"]});
  async function abrir(guardado={},opc={}){const ctx=await b.newContext({serviceWorkers:"block",bypassCSP:true,viewport:{width:360,height:740},...opc});await ctx.route(/^https:/,x=>x.abort());const p=await ctx.newPage();p.erros=[];p.on("pageerror",e=>p.erros.push(e.message));
    await p.addInitScript(g=>{for(const [k,v] of Object.entries(g))if(localStorage.getItem("sintonia."+k)===null)localStorage.setItem("sintonia."+k,JSON.stringify(v));
      /* Mede o que chega à saída */
      const c=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...a){if(d===this.context.destination){const x=this.context;if(!x._an){x._an=x.createAnalyser();x._an.fftSize=16384;x._an.smoothingTimeConstant=0;c.call(x._an,d);window._an=x._an}return c.call(this,x._an)}return c.call(this,d,...a)}},guardado);
    await p.goto(`http://127.0.0.1:${PORTA}/`);await p.waitForSelector("#genreGrid .gcard",{timeout:10000});return p}
  const tocar=(p,o={})=>p.evaluate(({o,P})=>{playList([faixa({id:o.id||"x1",kind:o.kind||"audius",title:"Faixa Exemplo",artist:"Artista Exemplo",url:`http://127.0.0.1:${P}/${o.som||"baixo"}?cors=${o.cors??1}&n=${o.id||1}`,duration:60})],0);openNP()},{o,P:PORTA+1});
  const medir=async p=>{await p.waitForTimeout(1500);return p.evaluate(()=>{const a=window._an;if(!a)return null;const f=new Float32Array(a.frequencyBinCount),t=new Float32Array(a.fftSize);a.getFloatFrequencyData(f);a.getFloatTimeDomainData(t);
    const pico=h=>{const i=Math.round(h*a.fftSize/a.context.sampleRate);return Math.max(...f.slice(i-3,i+4))};return {tons:[80,1500,9000].map(pico),pico:Math.max(...t.map(Math.abs))}})};
  const st=p=>p.evaluate(()=>({preso:som.preso===audio,rota:som.rota,tocando:!audio.paused,pos:audio.currentTime,lbl:$("eqLbl").textContent,vol:$("volLbl").textContent,eq:S.eq,toast:$("toast").textContent}));
  const preset=(p,n)=>p.locator("#eqBox .presets button",{hasText:n}).click();
  const ok=m=>console.log("ok  "+m);
  /* Os blocos não dependem um do outro: rodam ao mesmo tempo, cada um no seu navegador limpo */
  await Promise.all([(async()=>{let s;const p=await abrir();
  await tocar(p);await p.waitForTimeout(800);s=await st(p);assert(!s.preso&&s.tocando&&s.lbl==="Equalizador");ok("Normal: elemento comum, sem Web Audio");
  await p.click("#btnEq");await p.waitForTimeout(400);if(FOTOS)await p.screenshot({path:path.join(FOTOS,"eq-normal.png")});
  await preset(p,"Mais graves");const g=await medir(p);s=await st(p);assert(s.preso&&s.rota==="eq"&&s.tocando&&s.pos>1&&s.lbl==="Mais graves",JSON.stringify(s));
  assert(Math.abs((g.tons[0]-g.tons[1])-6)<1.5&&Math.abs(g.tons[2]-g.tons[1])<1.5,JSON.stringify(g));ok("Mais graves: +"+(g.tons[0]-g.tons[1]).toFixed(1)+" dB nos graves, do mesmo ponto da música");
  await preset(p,"Mais agudos");const a=await medir(p);assert(a.tons[2]-a.tons[1]>4);ok("Mais agudos: +"+(a.tons[2]-a.tons[1]).toFixed(1)+" dB nos agudos");
  await preset(p,"Voz");const v=await medir(p);assert(v.tons[1]-v.tons[0]>7&&v.tons[1]-v.tons[2]>1);ok("Voz: médios acima dos graves ("+(v.tons[1]-v.tons[0]).toFixed(1)+" dB) e dos agudos ("+(v.tons[1]-v.tons[2]).toFixed(1)+" dB)");
  if(FOTOS){await p.waitForTimeout(3000);await p.screenshot({path:path.join(FOTOS,"eq-voz.png")})}
  const antes=await p.evaluate(()=>audio.currentTime);await p.locator('[data-eqf="0"]').fill("-10");await p.waitForTimeout(300);s=await st(p);assert(s.lbl==="Meu ajuste"&&s.eq[0]===-10&&s.pos>=antes);ok("Ajuste manual vale na hora, sem recomeçar a música");
  assert.deepStrictEqual(await p.evaluate(()=>JSON.parse(localStorage["sintonia.eq"])),[-10,4,1]);
  await p.reload();await p.waitForSelector("#genreGrid .gcard");s=await st(p);assert.deepStrictEqual(s.eq,[-10,4,1]);ok("Ajuste guardado depois de reabrir");
  await tocar(p,{id:"x2"});await p.waitForTimeout(800);await p.click("#btnEq");await preset(p,"Normal");await p.waitForTimeout(300);s=await st(p);assert(s.rota==="direto"&&s.tocando);
  await p.goBack();assert(!await p.evaluate(()=>$("menu").classList.contains("open"))&&await p.evaluate(()=>np.classList.contains("open")));ok("Voltar fecha só o painel");
  await tocar(p,{id:"x3"});await p.waitForTimeout(800);s=await st(p);assert(!s.preso&&s.tocando);ok("De volta a Normal: som direto e, na próxima faixa, elemento comum");
  assert.deepStrictEqual(p.erros,[]);await p.context().close()})(),
  /* Som no limite: não passa do máximo */
  (async()=>{let p,s;for(const [eq,reforco] of [[[10,10,10],"normal"],[[6,0,0],"normal"],[[10,0,10],"maximo"]]){p=await abrir({eq,reforco});await tocar(p,{som:"alto"});const m=await medir(p);s=await st(p);assert(m.pico>.3&&m.pico<=1,JSON.stringify([eq,reforco,m]));assert(s.rota===(reforco==="normal"?"eq":"reforco"));ok(`Sem cortar: ${eq} com volume ${reforco}, pico ${m.pico.toFixed(2)}`);await p.context().close()}})(),
  /* Fonte sem CORS */
  (async()=>{let p,s;for(const [guardado,txt] of [[{eq:[6,0,0]},"o equalizador: tocando no som normal"],[{eq:[6,0,0],reforco:"alto"},"o volume reforçado nem o equalizador"],[{reforco:"alto"},"o volume reforçado: tocando no volume normal"]]){
    p=await abrir(guardado);await tocar(p,{kind:"radio",cors:0});await p.waitForTimeout(1500);s=await st(p);assert(s.tocando&&!s.preso&&s.toast.includes("Esta rádio não aceita "+txt),JSON.stringify(s));
    assert.strictEqual(s.lbl,guardado.eq?"Sem ajuste":"Equalizador");assert.strictEqual(s.vol,guardado.reforco?"Sem reforço":"Volume");
    if(guardado.eq&&guardado.reforco){await p.click("#btnEq");assert(await p.isVisible("#eqAviso"));if(FOTOS){await p.waitForTimeout(3000);await p.screenshot({path:path.join(FOTOS,"eq-sem.png")})}}
    ok("Rádio que não libera o som toca no normal, com aviso: "+txt);await p.context().close()}})(),
  /* Valor guardado inesperado e iPhone */
  (async()=>{let p,s;for(const eq of [[99,0,0],"x",[1,2],{},[null,0,0]]){p=await abrir({eq});s=await st(p);assert.deepStrictEqual(s.eq,[0,0,0]);assert.deepStrictEqual(p.erros,[]);await p.context().close()}ok("Valor guardado inesperado vira Normal");
  p=await abrir({eq:[6,0,0]},{userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"});assert(await p.evaluate(()=>$("btnEq").hidden&&!eqLigado()));ok("iPhone: opção não aparece");await p.context().close()})(),
  /* Botões cabem na tela estreita, com os textos mais longos */
  ...[320,360,412].map(async width=>{const p=await abrir({eq:[6,0,0],reforco:"alto"},{viewport:{width,height:700}});await tocar(p);await p.evaluate(()=>{S.ctx={type:"genre",g:GENRES[0],page:0};S.infinite=false;updateModeIcons();setSleep("end")});await p.waitForTimeout(500);
    const l=await p.evaluate(()=>{const x=[...document.querySelectorAll(".np-extra .ib")].map(e=>e.getBoundingClientRect());return {n:x.length,esq:x[0].left,dir:Math.max(...x.map(r=>r.right)),sobra:[...document.querySelectorAll(".np-extra .ib")].some(e=>e.scrollWidth>e.clientWidth+1)}});
    if(FOTOS){await p.waitForTimeout(3000);await p.screenshot({path:path.join(FOTOS,`botoes-${width}.png`)})}
    assert(l.n===6&&l.esq>=0&&l.dir<=width&&!l.sobra,JSON.stringify(l));ok("Botões cabem em "+width+" px");await p.context().close()})]);
  await b.close();srv.close();fonte.close();console.log("Tudo certo");
})().catch(e=>{console.error(e);process.exit(1)});
