# NERO TV — guia de uso

A seção NERO TV organiza fontes de televisão que você possui autorização para reproduzir. Ela não fornece canais, assinaturas ou credenciais.

## Importar uma lista M3U

1. Abra **NERO TV** na navegação do site.
2. Clique em **Importar lista M3U**.
3. Selecione um arquivo `.m3u` ou `.m3u8` fornecido pelo seu serviço autorizado.
4. Escolha um canal na grade para carregar o player.

O parser reconhece `tvg-id`, `tvg-name`, `tvg-logo` e `group-title` nos metadados `#EXTINF`.

## Importar a programação (EPG)

1. Clique em **Importar EPG**.
2. Selecione um arquivo XMLTV (`.xml` ou `.xmltv`).
3. Para relacionar a programação com os canais, a lista M3U deve trazer `tvg-id` igual ao `channel id` do XMLTV.

A programação mostra o programa atual e o próximo. O arquivo EPG é processado localmente nesta sessão.

## Adicionar um canal manualmente

Use **Adicionar canal** para informar nome, categoria e um endereço HTTPS/HTTP de vídeo que tenha autorização para usar. O player aceita MP4 e HLS (`.m3u8`).

- Safari/iOS tenta reproduzir HLS nativamente.
- Navegadores sem HLS nativo carregam hls.js sob demanda. A primeira carga pode depender de acesso ao CDN jsDelivr.
- HLS em navegadores baseados em Chromium depende de CORS permitido pela origem do stream.
- Em páginas HTTPS, fontes HTTP podem ser bloqueadas como conteúdo misto.

## Privacidade e armazenamento

- O arquivo M3U não é enviado ao Render, TMDB ou Supabase.
- URLs e credenciais da lista permanecem somente na memória da aba atual; ao recarregar, importe a lista novamente.
- A lista EPG importada também permanece apenas na sessão atual.
- Apenas os identificadores de favoritos são guardados no `localStorage` deste navegador.

## Limites conhecidos

- O Nero Cine não oferece canais por conta própria.
- A grade depende de uma lista M3U legítima fornecida pelo usuário.
- O EPG depende de um XMLTV compatível e de IDs correspondentes.
- Uma URL de vídeo pode falhar se exigir autenticação especial, cabeçalhos não configuráveis, DRM, tokens expirados ou autorização de domínio.
- O player não remove DRM nem contorna autenticação, geobloqueio ou controles de acesso.

## Sobre a RedeFlixAPI

A documentação pública da RedeFlixAPI descreve rotas de iframe para canais ao vivo, mas não foi localizada comprovação pública suficiente de direitos de retransmissão para os canais pagos listados. Por isso, esta edição não conecta seus embeds. A seção NERO TV fica pronta para fontes autorizadas e listas próprias.
