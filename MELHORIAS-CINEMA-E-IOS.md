# NERO CINE — experiência cinematográfica e ajustes iOS

## O que mudou

### Página de detalhes cinematográfica
- Busca metadados completos do filme na TMDB (gêneros, duração, status, nota, tagline e sinopse).
- Usa os dados já carregados da série para exibir gêneros, duração média e quantidade de temporadas.
- Adiciona o atalho **Ir para reprodução**, que leva o usuário diretamente à central de players.
- Mantém elenco, equipe, franquias, temporadas, episódios, trailer e coleções.

### Continuar assistindo e histórico
- Cada card mostra o título e, quando os dados do player próprio estão disponíveis, porcentagem assistida e tempo restante estimado.
- Séries mostram temporada, episódio e nome do episódio salvo.
- O usuário pode remover um título individualmente do histórico sem apagar toda a lista.
- Ao selecionar um card, a página reabre usando os dados salvos de retomada.

Observação: players externos em iframe não expõem tempo/duração ao NERO CINE por restrição de origem. Nesses casos, a seção registra que o título foi aberto e retoma o filme/episódio, mas não inventa porcentagem nem tempo restante.

### Safari/WebKit no iPhone e iPad
- Detecta iOS/iPadOS para aplicar um fallback de proporção 16:9 compatível com WebKit.
- Reforça a rolagem interna da página de detalhes em dispositivos Apple.
- Declara permissões do iframe para mídia, fullscreen e picture-in-picture.
- Mantém controles manuais de recarregar; no iPhone, o controle de tela cheia fica a cargo do próprio player externo.
- O aviso de demora deixa claro que uma falha persistente pode estar na compatibilidade do provedor externo.

## Limitação importante do player externo

O EmbedMovies é carregado por iframe. O NERO CINE não controla o HTML, os scripts, os codecs ou os servidores de mídia dentro desse iframe. Se o endereço do player também apresentar tela preta quando aberto diretamente no Safari, o provedor precisa corrigir ou confirmar suporte a Safari/WebKit. Nenhuma alteração no CSS do site consegue corrigir um erro interno do servidor de vídeo.

## Como testar

1. Instale as dependências com `npm install`.
2. Execute `npm run dev`.
3. Abra um filme e confira a nova ficha cinematográfica e o botão **Ir para reprodução**.
4. Abra um vídeo próprio controlado pelo player HTML5 e confira a barra/tempo restante em **Continuar assistindo**.
5. Remova um item pelo botão `×` do card e confirme que ele desaparece sem apagar o restante do histórico.
6. Publique em um ambiente de teste e teste em um iPhone real, no Safari. Verifique se o iframe aparece e se o vídeo inicia após toque manual.

## Arquivos alterados

- `src/App.jsx`
- `src/EmbedPlayer.jsx`
- `src/style.css`
