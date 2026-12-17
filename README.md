# NERO CINE
## Iniciar
Windows: clique duas vezes em INICIAR.bat. Ou no terminal, nesta pasta: `npm install` e `npm run dev`.
Abre em http://localhost:5200. Precisa do Node.js 18 ou mais novo. Deixe o terminal aberto.
## Catálogo real
Copie .env.example para .env, preencha VITE_TMDB_API_KEY e reinicie.
## Login
Preencha as variáveis do Supabase no .env e execute supabase/schema.sql no SQL Editor.
## Players
Cadastre no Admin apenas fontes que você tem direito de usar. Em séries, a página de detalhes busca na TMDB as temporadas e os episódios, incluindo imagens, datas e sinopses. Selecione um episódio para atualizar o player automaticamente. A opção “Próximo episódio” avança na temporada e, ao chegar ao fim, pula para a próxima temporada disponível.

## Continuar assistindo e histórico
O Nero Cine registra os títulos e episódios abertos em “Continuar” e “Histórico”, usando o armazenamento local do navegador. Nos vídeos próprios reproduzidos no player interno, também salva o tempo assistido e retoma do ponto salvo; ao terminar, remove o título de “Continuar” e marca como concluído no histórico.

Em players externos incorporados por iframe, o navegador não permite ler o progresso nem detectar quando o vídeo terminou. Nesses casos, o Nero Cine lembra o filme ou episódio selecionado e permite avançar com o botão “Próximo episódio”, mas o ponto exato de reprodução depende do player externo. O histórico fica neste navegador/dispositivo e não sincroniza entre aparelhos.

## Seus vídeos
Coloque o arquivo em public/videos e cadastre em src/meus-videos.js.

## Qualidade de imagem
O player interno de vídeos próprios permite selecionar Original, 1080p (Full HD) ou 4K (Ultra HD). O processamento é feito pela GPU com interpolação e nitidez espacial; não é IA e não cria detalhes que não existam na fonte. Players externos incorporados por iframe controlam a própria qualidade e não podem ser processados pelo upscale do Nero Cine.


## Central de reprodução
O player de fontes externas agora tem uma moldura de cinema responsiva, modo cinema (largura ampliada), tela cheia, recarregamento do servidor e indicador de carregamento. Em celulares, os controles se reorganizam para caber na tela. A resolução real continua sendo definida pelo servidor incorporado; escolha a maior opção disponível nos controles do próprio vídeo.

## Hospedagem gratuita para teste

O projeto inclui `render.yaml` para publicar o frontend como Static Site no Render. Consulte `DEPLOY-RENDER.md` para enviar ao GitHub, publicar no Render e configurar as variáveis TMDB/Supabase. Não envie seu `.env` ao GitHub.


## Perfil de Smart TV LG

Esta atualização inclui um perfil de compatibilidade para LG webOS TV 5.x / Chromium 68, usado como alvo de referência na LG 50UN8000PSD. Consulte `ATUALIZACAO-LG-UN8000.md` para detalhes e testes.

## Instalar como aplicativo (PWA)

O Nero Cine inclui um manifesto PWA, ícones de instalação e um service worker leve. Consulte [PWA-INSTALAR.md](./PWA-INSTALAR.md) para as instruções de instalação no Chrome (Android/desktop) e na Tela de Início do iPhone/iPad.

## Recursos adicionados nesta edição

Consulte `ATUALIZACAO-FUNCIONALIDADES.md` para a lista de novidades, limites e instruções para habilitar sincronização e CineParty pelo Supabase. Para sincronizar histórico, favoritos e coleções, execute `supabase/upgrade_features.sql` no SQL Editor do projeto Supabase e mantenha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` configuradas no serviço de hospedagem.

## NERO TV

A seção **NERO TV** permite importar listas M3U/M3U8 e guias EPG XMLTV de serviços e fontes que o usuário esteja autorizado a acessar. O player aceita links diretos MP4 e HLS; o suporte HLS é nativo no Safari quando disponível e usa hls.js como fallback nos demais navegadores compatíveis.

Veja `NERO-TV-GUIA.md` para instruções e limitações. As URLs importadas ficam apenas na memória da aba atual e não são enviadas ao Render ou ao Supabase.
