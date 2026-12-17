# Atualização Smart TV + navegação de episódios

## O que mudou

- Ao selecionar um episódio, a janela de detalhes rola automaticamente até a Central de players.
- A navegação por controle remoto reconhece as quatro setas e procura o controle mais próximo na direção pressionada.
- O template de URL dos servidores não usa mais `String.replaceAll`, evitando incompatibilidade em navegadores antigos.
- As fileiras do catálogo continuam visíveis quando `IntersectionObserver` não existe.
- O carrossel horizontal tem fallback baseado em `scrollLeft`, sem depender do formato moderno de `scrollBy`.
- Os catálogos de Em alta, Filmes e Séries aparecem individualmente conforme cada consulta termina.
- Posters e backdrops usam tamanhos menores do TMDB; as imagens usam `decoding="async"`.
- A fonte externa do Google Fonts foi removida para evitar uma dependência de rede bloqueante durante a inicialização da TV.
- O build do Vite passa a gerar JavaScript e CSS com alvo `chrome68`, a versão do motor usada pelo webOS TV 5.x.
- Animações e efeitos de blur pesados são reduzidos em telas grandes sem hover, comuns em Smart TVs.

## Atualizar o projeto já conectado ao GitHub

1. Extraia este ZIP em uma pasta temporária.
2. Copie o conteúdo da pasta `nero-cine` por cima da pasta local do projeto.
3. Preserve a pasta `.git` e o arquivo `.env` que já existem no seu projeto. Eles não são incluídos neste ZIP.
4. Na pasta principal do projeto, execute:

```bash
git add -A
git commit -m "Melhora navegação e compatibilidade Smart TV"
git push origin main
```

5. O Render deverá detectar o novo commit e iniciar o deploy.

## Testes recomendados

- Abrir uma série, escolher um episódio e confirmar que a janela desce até a Central de players.
- Usar as setas do controle remoto para navegar entre cartões e botões; Enter/OK deve selecionar.
- Abrir filmes e séries e confirmar que os links do player continuam incluindo ID, temporada e episódio.
- Testar o site no celular e em uma TV física: o comportamento do navegador varia por fabricante e versão.

Observação: o código foi validado sintaticamente. A instalação das dependências para executar um build de produção excedeu o tempo disponível neste ambiente, então o build final deve ser confirmado pelo Render após o push.


Para o perfil específico da LG 50UN8000PSD, consulte `ATUALIZACAO-LG-UN8000.md`.
