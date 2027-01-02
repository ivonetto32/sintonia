/* Prepara o Sintonia para publicar. Na pasta do repositório:
     node ferramentas/versao.js          recalcula o hash da CSP (depois de mudar o script do index.html)
     node ferramentas/versao.js 1.3.2    também troca APP_VERSION (index.html) e VERSAO (sw.js)
     node ferramentas/versao.js --confere   não muda nada; termina com erro se o hash ou as versões não batem
   E confere que o endereço da jsmediatags é o mesmo na CSP, em TAGS_LIB e no sw.js. */
"use strict";
const fs=require("fs"),path=require("path"),crypto=require("crypto");
const raiz=path.resolve(__dirname,".."),pIndex=path.join(raiz,"index.html"),pSw=path.join(raiz,"sw.js");
let html=fs.readFileSync(pIndex,"utf8"),sw=fs.readFileSync(pSw,"utf8");
const falha=m=>{console.error("Erro: "+m);process.exit(1)};
const conferir=process.argv[2]==="--confere",nova=conferir?"":process.argv[2];
if(nova){
  if(!/^\d+\.\d+\.\d+$/.test(nova))falha("versão no formato 1.2.3");
  if(!/const APP_VERSION = '[^']*';/.test(html))falha("APP_VERSION não encontrado no index.html");
  if(!/const VERSAO = 'sintonia-v[^']*';/.test(sw))falha("VERSAO não encontrado no sw.js");
  html=html.replace(/const APP_VERSION = '[^']*';/,`const APP_VERSION = '${nova}';`);
  sw=sw.replace(/const VERSAO = 'sintonia-v[^']*';/,`const VERSAO = 'sintonia-v${nova}';`);
}
const m=html.match(/<script>(\n'use strict';[\s\S]*?)<\/script>/);if(!m)falha("script do app não encontrado no index.html");
const hash="sha256-"+crypto.createHash("sha256").update(m[1],"utf8").digest("base64");
if((html.match(/'sha256-[^']*'/g)||[]).length!==1)falha("a CSP deveria ter um só hash");
if(conferir){
  if(!html.includes(`'${hash}'`))falha("o hash da CSP não é o do script: o app abriria em branco. Rode node ferramentas/versao.js");
  const a=(html.match(/const APP_VERSION = '([^']*)';/)||[])[1],b=(sw.match(/const VERSAO = 'sintonia-v([^']*)';/)||[])[1];
  if(!a||a!==b)falha(`versões diferentes: index.html ${a}, sw.js ${b}`);
}
html=html.replace(/'sha256-[^']*'/,`'${hash}'`);
/* jsmediatags: o mesmo endereço nos três lugares */
const lib=(html.match(/TAGS_LIB = \{ src: '([^']+)'/)||[])[1],csp=(html.match(/https:\/\/cdn\.jsdelivr\.net\/npm\/jsmediatags@[^ ;"]+/)||[])[0],extra=(sw.match(/const EXTRA = '([^']+)'/)||[])[1];
if(!lib||!extra||!csp)falha("endereço da jsmediatags não encontrado em TAGS_LIB, na CSP ou no sw.js");
if(lib!==extra)falha("TAGS_LIB e EXTRA (sw.js) apontam para endereços diferentes");
if(!lib.startsWith(csp))falha("a CSP não libera o endereço de TAGS_LIB");
if(conferir){console.log("Hash da CSP, versões e endereço da jsmediatags conferem");process.exit(0)}
fs.writeFileSync(pIndex,html);fs.writeFileSync(pSw,sw);
console.log((nova?"Versão "+nova+". ":"")+"Hash da CSP: "+hash);
