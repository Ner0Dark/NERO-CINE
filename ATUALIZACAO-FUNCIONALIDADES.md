# NERO CINE — Atualização de funcionalidades

## Novidades incluídas

- Busca avançada TMDB: tipo, gênero, ano, nota mínima e ordenação.
- Descobrir por humor/gênero, recomendações baseadas nos favoritos e botão "Surpreenda-me" (roleta de títulos).
- Elenco, diretores e filmografia por pessoa, usando créditos TMDB.
- Coleções personalizadas locais; títulos podem ser salvos em uma coleção.
- Calendário de lançamentos com filmes próximos e séries atualmente no ar.
- Pedido de permissão para notificações do navegador. O aviso de estreias é local e funciona quando o app está aberto; notificações push em segundo plano ainda não estão implementadas.
- Nero Wrapped com estatísticas do histórico disponível neste dispositivo/conta.
- CineParty com salas e compartilhamento da seleção de filme/episódio via Supabase Realtime.
- Player próprio: velocidade de reprodução, saltos de 10 segundos, seleção de faixas de áudio/legenda quando o arquivo as expõe e tentativa de AirPlay/Remote Playback quando o navegador e a fonte HTML5 suportarem.
- Franquias/coleções oficiais da TMDB exibidas no detalhe do filme quando disponíveis.
- Sincronização de histórico, favoritos e coleções entre dispositivos quando o usuário entra com a mesma conta Supabase.

## Ativar sincronização e CineParty

1. No Supabase Dashboard, abra SQL Editor.
2. Execute `supabase/upgrade_features.sql`.
3. Confirme que `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` estão configuradas no Render.
4. Faça novo deploy do site.
5. Entre com a mesma conta em cada dispositivo para sincronizar histórico, favoritos e coleções.

CineParty utiliza Supabase Realtime Broadcast. Para testar, crie uma sala num dispositivo e entre pelo mesmo código em outro. O recurso compartilha a seleção do título/episódio; ele não controla play/pause dentro de iframes externos, porque o conteúdo desses players pertence a outro domínio.

## Limites importantes

- Cast/AirPlay direto aparece apenas para vídeos HTML5 próprios/gerenciados pelo player do Nero Cine. O navegador não permite controlar ou transmitir diretamente o conteúdo interno de um iframe cross-origin como o EmbedMovies. Para esse servidor, use o espelhamento nativo do dispositivo ou a função de transmissão oferecida pelo próprio provedor.
- Ajustes de velocidade e saltos de 10 segundos funcionam no player HTML5 próprio, não nos controles de players externos.
- As notificações não são push em segundo plano. Para isso seria necessário configurar Web Push, service worker com push, armazenamento de subscriptions e um backend/cron.
- O calendário e a filmografia dependem da disponibilidade da API TMDB e da chave.
- O histórico local e as coleções locais continuam funcionando sem Supabase, mas não sincronizam entre aparelhos.
- O Nero Wrapped calcula tempo somente quando o player próprio consegue enviar progresso. Iframes externos não expõem o tempo assistido.
- Franquias são carregadas a partir do campo `belongs_to_collection` da ficha TMDB de filmes; séries não possuem a mesma relação de coleção padrão.
- Pular abertura automaticamente ainda não foi ativado: a TMDB não fornece timestamps de abertura/recapitulação por episódio. O player próprio oferece avanço manual de 10 segundos.
- A seleção de áudio/legenda depende de o arquivo de vídeo fornecer faixas que o navegador exponha ao HTML5.

## Atualização

Preserve `.env` e `.git`. Depois de copiar os arquivos atualizados:

```bash
git add -A
git commit -m "Adiciona recursos de descoberta, colecoes e CineParty"
git push origin main
```

O Render executará o novo deploy automaticamente quando conectado ao GitHub.
