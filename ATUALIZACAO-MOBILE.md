# NERO CINE — Mobile Edition

Esta atualização adiciona uma experiência de navegação dedicada a celulares, preservando o layout de desktop e o perfil de Smart TV.

## O que mudou

- Cabeçalho mobile compacto com busca expansível e acesso à conta.
- Navegação inferior fixa com Início, Filmes, Séries, Minha lista e Mais.
- Menu inferior para Continuar assistindo, Histórico, Animes, Doramas, Documentários, Reality e ferramentas administrativas quando disponíveis.
- Hero reorganizado para telas estreitas, com resumo reduzido e botões de toque maiores.
- Trilhos horizontais de catálogo com cards maiores e navegação por gesto.
- Grades de filmes e séries em duas colunas.
- Página de detalhes em tela cheia no celular.
- Guia de temporadas e episódios ajustado para uma coluna, com imagens e sinopses legíveis.
- Controles do player e botões dimensionados para toque.
- Espaçamento para safe areas de iPhone e para a barra de navegação inferior.
- Service worker atualizado para limpar o cache PWA anterior após a próxima ativação.

## Publicação

Preserve `.env` e `.git`. Substitua os arquivos do projeto pelos arquivos desta versão e publique:

```bash
git add -A
git commit -m "Cria layout mobile dedicado"
git push origin main
```

O Render deve iniciar o deploy pelo novo commit.

## Testes recomendados

1. Android: abrir busca, navegar por Filmes/Séries e abrir detalhes.
2. iPhone: adicionar à Tela de Início, usar a navegação inferior e abrir detalhes.
3. Episódios: escolher temporada e episódio e confirmar que a rolagem leva ao player.
4. Player: validar proporção, tela cheia e controles.
5. Desktop e LG webOS 5: confirmar que o layout anterior continua preservado.
