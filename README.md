# Sintonia

App (PWA) de músicas gratuitas por gênero (Audius e Internet Archive), rádios ao vivo (Radio Browser) e músicas do próprio aparelho. Publicado no GitHub Pages: https://ivonetto32.github.io/sintonia/

## Arquivos publicados

`index.html`, `sintonia.webmanifest`, `sw.js`, a fonte `figtree.woff2` (Figtree, licença OFL) e os ícones `.png`, todos na raiz.

## Publicar uma versão nova

1. Altere o `index.html`.
2. Na pasta do repositório, rode `node ferramentas/versao.js 1.3.3` (com o número da versão nova). O script troca `APP_VERSION` no `index.html` e `VERSAO` no `sw.js` (para os aparelhos trocarem a cópia guardada), recalcula o hash da CSP (sem ele, o app abre em branco) e confere que o endereço da biblioteca `jsmediatags` é o mesmo na CSP, no app e no `sw.js`. Sem número, ele só recalcula o hash.
3. Rode `node tests/comparativo.js` (precisa do Playwright com Chromium; as fontes são simuladas): ele percorre o app e termina com erro se algo quebrou. Se mexeu no som (Volume ou Equalizador), rode também `node tests/equalizador.js`. Para ver tudo o que mudou entre duas versões, rode `node tests/comparativo.js index-antigo.html antes.json` e `node tests/comparativo.js index.html depois.json`: as diferenças devem ser só as que a mudança pretendia.
4. Abra um pull request: o GitHub confere o hash da CSP e as versões e roda os dois testes. Ao juntar na `main`, tudo roda de novo e o site só é publicado se passar (`.github/workflows/testar-e-publicar.yml`). Se falhar, continua no ar a versão anterior.

A trava depende de **Settings > Pages > Source** estar em **GitHub Actions**. Só os arquivos do app vão para o site: arquivo novo na raiz (fora os `.png`) precisa entrar na lista do passo "Montar o site".

## Segurança

- Nada de chave, senha ou dado pessoal no código: o repositório e o site são públicos.
- Tudo o que vem de fora (respostas das APIs, backup e playlist importados) é tratado como dado: texto escapado, endereços só `https:` (links de site também `http:`), importação validada e limitada a 20 MB.
- A CSP no `index.html` libera só o script do app (pelo hash) e a biblioteca `jsmediatags` 3.9.7 do jsDelivr, carregada com `integrity` apenas quando o usuário adiciona músicas do aparelho.
