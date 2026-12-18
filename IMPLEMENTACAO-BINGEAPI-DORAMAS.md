# BingeAPI e Doramas — NERO CINE

## O que foi integrado

- A categoria **Doramas** já existia no catálogo e continua usando a TMDB para listar séries com idioma original coreano (`ko`).
- Ao abrir uma série coreana, a Central de players seleciona automaticamente o **BingeAPI · Doramas**.
- Para os demais títulos, o **EmbedMovies** continua como padrão.
- O BingeAPI usa o ID TMDB da série, temporada e episódio selecionados.
- O player recebe `sub_lang=pob` e `sub_os=1` para priorizar legendas em português brasileiro e recorrer ao OpenSubtitles quando necessário.
- Cor roxa e reprodução automática são configuradas pela URL do embed.

## Endpoints

- Filme: `https://bingeapi.st/embed/movie/{id}`
- Episódio: `https://bingeapi.st/embed/tv/{id}/{season}/{episode}`

## Limitações importantes

A documentação do fornecedor descreve suporte a legendas, seleção de servidores e qualidade até 4K em fontes compatíveis. Ela não garante que todo título tenha fonte disponível, áudio dublado em português ou reprodução sem falhas em todos os dispositivos. O seletor de áudio e a dublagem dependem das faixas que a fonte daquele título oferece. A compatibilidade com Safari/iPhone ainda precisa ser validada em aparelho real.

O NERO CINE não hospeda nem controla os vídeos carregados dentro do iframe. Use somente fontes e conteúdos cuja incorporação e distribuição você esteja autorizado a oferecer.

Documentação do fornecedor: https://bingeapi.com/docs/
