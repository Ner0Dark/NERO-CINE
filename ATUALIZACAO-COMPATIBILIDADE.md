# NERO CINE — atualização de compatibilidade

## Correções incluídas
- Substituída a chamada `String.prototype.replaceAll()` por substituição compatível com WebViews antigos de Smart TV.
- Validação dos modelos de players salvos no armazenamento local para evitar falhas com registros incompletos.
- Build do Vite configurado para ES2017, reduzindo sintaxe moderna no JavaScript gerado.
- Home agora preenche cada faixa assim que sua própria chamada ao TMDB termina, sem esperar a mais lenta.
- Backdrops usam a variante TMDB `w1280` em vez de `original`, reduzindo o peso das imagens.
- Fontes externas deixam de bloquear o primeiro desenho da página; conexões com TMDB e Google Fonts são antecipadas.
- Ajustes de navegação horizontal e espaçamento em telas pequenas.

## Publicação
1. Copie os arquivos desta pasta para o repositório do Nero Cine, substituindo os existentes.
2. Não envie `.env` nem chaves privadas ao GitHub.
3. Faça commit e push para `main`.
4. O Render Static Site deve iniciar um novo deploy automaticamente.

Build:
- Comando: `npm ci && npm run build`
- Diretório publicado: `dist`

## Nota de compatibilidade
O erro `replaceAll is not a function` foi corrigido na origem. A compatibilidade final ainda depende do suporte do navegador da TV a módulos JavaScript/ES2017, `fetch` e reprodução de iframes. Se a TV continuar com falhas, será necessário saber a marca, modelo e ano para avaliar uma camada adicional de compatibilidade.
