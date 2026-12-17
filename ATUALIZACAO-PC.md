# NERO CINE — Desktop Experience

Esta atualização adiciona uma experiência desktop própria para telas grandes e navegadores com ponteiro (mouse/trackpad). O layout mobile e o perfil LG webOS continuam independentes.

## O que mudou

- Sidebar fixa com navegação por biblioteca, descoberta e ferramentas.
- Cabeçalho desktop com contexto da seção, pesquisa e acesso rápido aos comandos.
- Central de cinema na página inicial, com atalhos para Roleta de filmes, Busca inteligente, Noite de suspense e CineParty.
- Resumo rápido da biblioteca local: continuar assistindo, favoritos, coleções e histórico.
- Paleta de comandos pesquisável, aberta por `Ctrl + K` (Windows/Linux) ou `Cmd + K` (macOS).
- Ações da paleta: início, filmes, séries, favoritos, continuar assistindo, busca avançada, descobrir, suspense, roleta, lançamentos, coleções, Wrapped, CineParty e histórico.
- Identidade visual desktop com mais profundidade, estados de foco, cartões interativos e melhor aproveitamento horizontal.

## Compatibilidade

- Desktop: experiência dedicada ativada em larguras a partir de 1200 px em dispositivos com mouse/trackpad.
- Mobile: mantém o layout Mobile Edition existente.
- LG webOS: não exibe a sidebar desktop; mantém o perfil de navegação por controle remoto existente.

## Dados e serviços

Os indicadores da Central de cinema usam o armazenamento local já presente no projeto. A sincronização entre aparelhos continua dependendo da configuração e da migração do Supabase; esta atualização não exige executar SQL adicional.

As ferramentas utilizam as funções e integrações que já existem no projeto. Não foi adicionada uma nova fonte de streaming nem foi alterado o funcionamento do player EmbedMovies.

## Atualização no GitHub / Render

1. Extraia o ZIP e copie os arquivos para a pasta atual do projeto.
2. Preserve `.git` e seu `.env` local.
3. Execute:

```bash
git add -A
git commit -m "Cria experiencia desktop do Nero Cine"
git push origin main
```

O Render deve iniciar um novo deploy após receber o commit.
