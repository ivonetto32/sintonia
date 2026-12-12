# Sintonia

App (PWA) de músicas gratuitas por gênero (Audius e Internet Archive), rádios ao vivo (Radio Browser) e músicas do próprio aparelho. Publicado no GitHub Pages: https://ivonetto32.github.io/sintonia/

## Arquivos publicados

`index.html`, `sintonia.webmanifest`, `sw.js` e os ícones `.png`, todos na raiz.

## Publicar uma versão nova

1. Altere o `index.html` e aumente `APP_VERSION` nele.
2. Aumente `VERSAO` no `sw.js`, para os aparelhos trocarem a cópia guardada.
3. **Se o script do app mudou, recalcule o hash da CSP**, senão o app abre em branco. Na pasta do repositório:

   ```sh
   node -e "const fs=require('fs'),c=require('crypto');let h=fs.readFileSync('index.html','utf8');const m=h.match(/<script>(\n'use strict';[\s\S]*?)<\/script>/);const s='sha256-'+c.createHash('sha256').update(m[1],'utf8').digest('base64');fs.writeFileSync('index.html',h.replace(/'sha256-[^']*'/,\"'\"+s+\"'\"));console.log(s)"
   ```

## Segurança

- Nada de chave, senha ou dado pessoal no código: o repositório e o site são públicos.
- Tudo o que vem de fora (respostas das APIs, backup e playlist importados) é tratado como dado: texto escapado, endereços só `https:` (links de site também `http:`), importação validada e limitada a 20 MB.
- A CSP no `index.html` libera só o script do app (pelo hash) e a biblioteca `jsmediatags` 3.9.7 do jsDelivr, carregada com `integrity` apenas quando o usuário adiciona músicas do aparelho.
