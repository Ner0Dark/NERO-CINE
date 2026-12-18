# NERO CINE — atualização Mobile 2.0

## O que mudou

- Nova faixa de descoberta logo abaixo do cabeçalho, com atalhos funcionais para Para você, Surpreenda-me, Filtros, Descobrir e Estreias.
- Destaque principal vertical no celular, com imagem de fundo, gradiente cinematográfico, título e sinopse limitados para leitura confortável e ações maiores.
- Trilhos de catálogo com cartões maiores, encaixe de rolagem horizontal e indicação visual para deslizar.
- Refinamento de Continuar assistindo, Novidades na plataforma e navegação inferior.
- Ajustes para áreas seguras do iOS (notch e indicador inferior) e telas estreitas.
- Layout desktop e regras específicas para LG webOS mantidos separados.

## Como testar

1. Extraia o ZIP e mantenha os arquivos `.env` locais, caso já tenha um.
2. Na pasta do projeto, execute `npm ci` e depois `npm run dev`.
3. Teste em largura de celular (320, 375, 390 e 430 px), tablet e desktop.
4. No celular, confira a faixa de atalhos, o destaque, o deslize dos trilhos, a navegação inferior, detalhes e player.
5. Publique no GitHub/Render somente depois de testar a build local.

## Limite conhecido — reprodução no iPhone

Esta atualização melhora a interface e a área do iframe no Safari/WebKit, mas não pode obrigar um player de terceiros a reproduzir. A origem externa pode bloquear incorporação, autoplay, codecs ou políticas de cookies. A reprodução real no iPhone precisa ser validada no aparelho e no provedor escolhido; não é correto afirmar que está resolvida apenas porque o iframe aparece no layout.

## Validação desta entrega

O código JSX/CSS foi atualizado e os arquivos foram revisados. A instalação de dependências (`npm ci`) excedeu o tempo disponível neste ambiente; portanto, a compilação Vite não pôde ser concluída aqui. Faça `npm ci` e `npm run build` no seu computador antes de publicar.
