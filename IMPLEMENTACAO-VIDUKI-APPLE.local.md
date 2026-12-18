# Integração do Viduki — NERO CINE

A Central de players agora oferece duas opções integradas: **EmbedMovies · padrão** e **Viduki · Para Apple**. O EmbedMovies continua como padrão; o Viduki é selecionável no mesmo menu. Ao selecioná-lo, aparece uma identificação visual “ Para Apple” ao lado do seletor e no cabeçalho do player.

## Endpoints documentados pelo Viduki

- Filmes: `https://www.viduki.net/1/movie/{id}`
- Séries: `https://www.viduki.net/1/tv/{id}/{season}/{episode}`

O código preenche ID, temporada e episódio usando os dados já obtidos pelo catálogo TMDB. A integração utiliza a API 1 (multi-server).

## Compatibilidade e direitos

O site do Viduki declara suporte a iPhone, AirPlay e Picture-in-Picture. Isso é uma declaração do fornecedor, não um teste físico realizado neste projeto; a reprodução precisa ser validada em um iPhone real. O Viduki informa que agrega fontes externas e não hospeda os arquivos de vídeo. Use somente conteúdos/fontes cuja incorporação e distribuição você esteja autorizado a oferecer.

Documentação: https://www.viduki.net/
