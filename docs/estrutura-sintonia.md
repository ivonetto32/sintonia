# Estrutura: Sintonia

Levantamento de 12/12/2026, sobre a versão 1.3.1 (depois da limpeza de `4c10724`). O app é o script dentro do `index.html` (cerca de 1.150 linhas) e o `sw.js`.
A busca automática não achou nada sem uso e quase nenhuma cópia literal; os achados abaixo vieram de uma revisão independente (subagente), conferidos no código antes de cada correção.

Teste comparativo (`tests/comparativo.js`): roda o mesmo roteiro em duas versões do `index.html`, com Audius, Internet Archive e Radio Browser simulados (dados fictícios), e grava a tela, a fila, os favoritos, as playlists, o histórico e o backup. Cenários: abrir; rádio infinita de um gênero, favoritar e abrir a Biblioteca; busca; rádios; backup baixado e restaurado, e arquivo de outro app. O original deu o mesmo resultado em 3 rodadas.

## Correções

- [técnica] Defeitos da rádio infinita (fila):
  - `index.html:932` `next()` espera `refill()`, mas `refill()` (943) volta na hora se já houver uma busca em andamento: a fila acaba, volta ao começo ou para, mesmo com a rádio infinita ligada.
  - `index.html:946-949` `refill()` não confere se o gênero mudou enquanto buscava: as músicas do gênero antigo entram na fila do novo.
- [técnica] `index.html:1396` a busca guarda os resultados por aba e texto, sem a fonte escolhida (Audius, Internet Archive ou todas): depois de trocar a fonte, a mesma busca mostra os resultados da fonte antiga.
- [técnica] `index.html:1620` arrastar para tirar da fila guarda a posição da linha e tira 200 ms depois: se a fila mudou nesse tempo, sai outra música.
- [técnica] Controles do sistema (Media Session) copiam os do tocador e deixam partes de fora: `index.html:1157` tocar/pausar sem o tratamento de `togglePlay` (924); `index.html:1161` avançar para um ponto sem considerar a posição pendente (`S.pending`, 1149-1151).
- [técnica] A mesma regra em vários lugares:
  - Limite do histórico, 300, em `index.html:808, 822, 1311`.
  - Qual fonte buscar (`S.src !== 'ia'`, `S.src !== 'audius'`) em `index.html:850-851` e `1410`.
  - Tamanho da página de rádios, 60, em `index.html:710` e `1443`.
  - "Artista desconhecido" em `index.html:600, 628, 673, 783`.
  - Plurais escritos à mão em `index.html:790` e `1424`, em vez de `pl()` (563).
- [técnica] Sobras: `audiusByGenre` (640) só repassa para `audiusByGenreAt`; parâmetros que ninguém passa (`page` de `audiusSearch`/`iaSearch`, `max` de `cleanTracks`).
- [técnica] `index.html:830-831` fonte e modo de repetir lidos do aparelho sem conferir: um valor inesperado quebra o botão de repetir e o título da Início.
- [técnica] Publicar versão nova pede mudar à mão `APP_VERSION`, `VERSAO` do `sw.js` e o hash da CSP, e o endereço da jsmediatags está em três lugares (CSP, `TAGS_LIB`, `sw.js`). Um script faz e confere tudo.

## Perguntas ao usuário [uso]


## Para depois


## Casos especiais mantidos

- `S.failed` (958): `play()` recusado e o evento `error` chegam os dois; a marca evita pular duas músicas.

## Feito

12/12/2026 — todas as correções [técnica] da lista, versão 1.3.2.
- Rádio infinita: `refill()` devolve a busca em andamento, e `next()` espera por ela; o resultado é descartado se outro gênero começou. Teste: fila no fim com a busca em andamento (antes parava; agora segue para a música nova) e troca de gênero durante a busca (antes entravam 12 músicas do gênero antigo; agora nenhuma).
- Busca: a fonte entra na chave dos resultados guardados. Teste: busca, troca para só Audius e volta à aba Músicas (antes mostrava 6 do Internet Archive; agora nenhuma).
- Arrastar para tirar da fila: tira a música arrastada pelo id. Teste: a fila muda antes de a linha sumir (antes ficava a arrastada e saía outra).
- Valores guardados: `lido()` confere a fonte e o modo de repetir. Teste: valores inesperados (antes o botão de repetir ficava "undefined").
- Controles do sistema: tocar usa `togglePlay`; avançar para um ponto usa `irPara`, a mesma função da barra do tocador.
- Num lugar só: `HIST_MAX`, `usaAudius`/`usaIA`, `RADIOS_POR_PAGINA`, `SEM_ARTISTA`, plurais com `pl()`; sem os parâmetros que ninguém passava.
- `ferramentas/versao.js`: troca a versão nos dois arquivos, recalcula o hash da CSP e confere o endereço da jsmediatags. README atualizado.
- `tests/comparativo.js`: 10 cenários. Nos 5 cenários de uso comum, a versão nova dá o mesmo resultado que a 1.3.1; nos 5 de defeito, só muda o que foi corrigido. Estável em várias rodadas.

12/12/2026 — decisão do usuário: quando a gravação falha, aparece só o aviso de falha, versão 1.3.3.
- `store.set` e `lib.save` dizem se gravaram; a mensagem de sucesso (favoritar, apagar o histórico, criar e apagar playlist, adicionar e tirar da playlist, importar) só aparece quando gravou. O aviso passa a ser "Não foi possível salvar: sem espaço no aparelho."
- `removeLocal` diz se tirou: se a exclusão no aparelho falha, a música continua na lista e o aviso é "Não foi possível remover a música do aparelho. Tente de novo."
- Teste comparativo, cenário 11 (sem espaço no aparelho): antes, "Histórico apagado", "Importado…" e "Removida do app" cobriam a falha; agora só aparecem os avisos de falha. Os outros 10 cenários continuam iguais.

12/12/2026 — decisão do usuário: a rádio toca com as outras rádios da mesma lista em todo lugar, versão 1.3.4.
- Antes tocava sozinha na Busca, no Histórico (e nas outras listas comuns) e nos quadros da Início; com as outras, só na aba Rádios e nos Favoritos. Agora a lista comum e os quadros usam `playSameKind`, como os Favoritos. As músicas não mudam (no Histórico, continuam tocando sozinhas).
- Teste comparativo, cenário 12: rádio tocada da Busca, dos quadros da Início e do Histórico; antes a fila tinha só a rádio tocada, agora tem as rádios da lista. Os outros 11 cenários continuam iguais. O teste também passou a registrar o histórico pelo código de cada música (antes saía vazio).

12/12/2026 — decisão do usuário: a Ajuda (Configuração e privacidade, "Para quem publica") passa a dizer para rodar `node ferramentas/versao.js` com o número novo e enviar o index.html e o sw.js, com os detalhes no README. Versão 1.3.5. Teste comparativo: os 12 cenários iguais à 1.3.4.

12/12/2026 — as três melhorias de "Para depois", versão 1.3.6 (sem mudança na tela).
- Gravar só o que mudou: `lib.save('favs' | 'pls' | 'hist')`; sem nome, as três (importação). Antes, cada música tocada regravava também favoritos e playlists. Conferido que toda mudança nas listas grava a sua lista no mesmo lugar. Teste: o que fica gravado é igual, contando como vazia a lista que nunca mudou e por isso não é gravada (o app já a lê como vazia).
- Desenhar sem mudar o estado: `filaMudou()` grava a sessão e redesenha a fila onde a fila ou a posição mudam; `renderQueue()` só desenha (abrir a fila não grava mais a sessão à toa). `renderBib()` não navega mais: playlist que não existe mais mostra a lista de playlists.
- Formato da faixa: `faixa()` define os campos e os valores padrão; `cleanTrack`, `mapAudius`, `iaExpand`, `mapRadio` e `localTrack` usam a função. Conferido: as cinco devolvem o mesmo para 15 entradas de teste, inclusive a ordem dos campos gravados.
- Teste comparativo: passa a registrar também o que fica gravado no aparelho. Nos cenários 6 e 7 (corridas da rádio infinita), a ordem da fila depende de qual fonte simulada responde primeiro e às vezes varia entre rodadas, na versão antiga e na nova; o resultado conferido nesses cenários é o que o teste mede (a fila segue; nada do gênero antigo).

20/12/2026 — pedido do usuário: som baixo na caixa de som (bom nos fones), versão 1.4.0.
- Novo botão **Volume** em Tocando agora: Normal, Reforçado (+6 dB antes do compressor) e Máximo (+12 dB). O som passa por ganho, compressor e limitador (Web Audio). Medido no Chromium com quatro músicas reais (Audius e Internet Archive): de 3 a 7,5 dB a mais em Reforçado e de 4 a 9 dB em Máximo, sem nenhuma amostra cortada.
- Só com fonte que libera o som (CORS): Audius e Internet Archive liberam; das rádios mais ouvidas, cerca de 4 em 5. A que não libera dá erro com `crossOrigin` e toca de novo, num elemento de áudio comum, no volume normal, com aviso (uma vez por rádio na sessão). Se o Web Audio não rodar, idem.
- Em Normal nada muda: elemento comum, sem `crossOrigin` e sem Web Audio. Um elemento ligado ao Web Audio não toca mais direto, por isso `trocarElemento()` põe um novo com os mesmos ouvintes (`ouvirAudio`). `S.carga` faz o `play()` recusado de uma faixa já trocada ser ignorado.
- No iPhone a opção não aparece (o iOS para o Web Audio com a tela bloqueada).
- Testes: comparativo (12 cenários iguais à 1.3.6); teste próprio com fontes simuladas de outra origem, com e sem CORS (nível de saída, troca no meio da música, rádio sem CORS, timer, pausa, preferência gravada, iPhone).

20/12/2026 — o usuário não notou diferença numa rádio ao vivo, versão 1.4.1.
- Conferido com 16 rádios brasileiras populares: nas que abriram, o reforço liga e sobe o som (3,5 a 7 dB nas gravações). Causa provável: a rádio dele não libera o som (CORS), toca no volume normal, e o botão continuava escrito "Reforçado".
- Agora o botão mostra **Sem reforço** enquanto toca uma faixa que não aceitou o reforço, e o menu explica. Teste do reforço e teste comparativo (12 cenários iguais à 1.4.0).

25/12/2026 — pedido do usuário: equalizador, versão 1.5.0.
- Novo botão **Equalizador** em Tocando agora: Normal, Mais graves, Mais agudos, Voz e ajuste manual de graves (200 Hz), médios (1500 Hz) e agudos (4000 Hz), de −10 a +10 dB. A escolha fica em `sintonia.eq` (conferida ao ler) e não entra no backup, como o Volume.
- Usa o mesmo caminho do volume reforçado (Web Audio), antes do ganho; sem reforço, passa só pelo limitador. Mesmos limites: fonte sem CORS toca no som normal, com aviso e o botão em **Sem ajuste**; no iPhone não aparece. Com os dois em Normal, nada muda (elemento comum).
- Testes: `tests/equalizador.js` (nível medido em cada faixa, pico abaixo do máximo, rádio sem CORS, valor guardado, iPhone, botões em 320, 360 e 412 px); comparativo com os 12 cenários iguais à 1.4.1. Falta ouvir no celular.

31/12/2026 — pedido do usuário: melhorar o visual, versão 1.6.0. Só aparência.
- Mostrador de rádio: topo laranja (a cor do ícone) com escala e um ponteiro que corre até a aba escolhida (`body[data-aba]`, em `setTab`); cada gênero é uma estação, com a sua escala; a posição da música (`#npSeek`) usa a mesma escala, com o ponteiro para arrastar.
- `--accent` é cor de fundo e `--accent-t`, de texto: o laranja claro sobre branco não dava leitura. Letras de 13 px ou mais, toques de 44 px. Fonte Figtree no próprio site (`figtree.woff2`, guardada pelo `sw.js`).
- Com Tocando agora ou a Fila abertas, os avisos aparecem no alto, sem cobrir os botões. Em tela de até 380 px, os seis botões de baixo ficam em duas fileiras.
- Testes: comparativo com os 12 cenários e `tests/equalizador.js`; telas conferidas em 340, 390 e 1200 px, claro e escuro (contraste, letra e corte de texto).
