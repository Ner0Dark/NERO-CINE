# Nero Cine — otimização para LG 50UN8000PSD (webOS 5.x)

Esta edição usa como primeiro alvo a LG 50UN8000PSD, confirmada pela LG como webOS 5.0. A documentação de desenvolvimento da LG informa que webOS TV 5.x usa Chromium 68.

## Alterações

- Build direcionado a `chrome68` (JS e CSS), em vez de ES2017 genérico.
- Perfil de execução `nero-webos-tv` detectado pelo user-agent webOS.
- Foco visível forte para navegação pelo Magic Remote.
- Navegação espacial pelas setas com `keyCode` e `key`; suporte à tecla Back (461/10009) e OK (23).
- Ao focar um controle, o elemento é trazido para a área visível, inclusive em carrosséis e no modal de detalhes.
- Fallbacks CSS para `aspect-ratio`, `clamp()` e `min()` que não existem no Chromium 68.
- Margens em substituição ao `gap` de Flexbox, que não é suportado por essa geração do Chromium.
- Imagens de posters, episódios e logos carregadas perto do viewport por um `IntersectionObserver` compartilhado.
- Removidas quatro pesquisas TMDB redundantes da inicialização do catálogo de obras abertas.
- Rotação automática de banners pausada no navegador webOS para evitar trocas de imagem e trabalho gráfico desnecessários.
- Timeout não bloqueante no overlay do iframe: se a página externa não sinalizar `onLoad`, a camada de carregamento deixa de cobrir o player após 15 segundos.
- Escritas em `localStorage` protegidas contra restrições do navegador.

## Atualização do projeto

1. Extraia o ZIP em uma pasta temporária.
2. Copie o conteúdo de `nero-cine` para a pasta local já conectada ao GitHub.
3. Preserve `.git` e seu `.env` local.
4. Execute:

```bash
git add -A
git commit -m "Otimiza Nero Cine para LG webOS 5"
git push origin main
```

O Render deve iniciar um novo deploy após o push.

## Testes na LG 50UN8000PSD

- Abrir o site e conferir se as fileiras não surgem uma a uma com animações.
- Navegar com setas do Smart Magic entre menu, carrosséis e cartões.
- Pressionar OK em um filme e abrir os detalhes.
- Abrir uma série, selecionar uma temporada e um episódio; confirmar rolagem até a Central de players.
- Testar botão Voltar do controle para fechar o modal.
- Testar Recarregar e Tela cheia no player.
- Confirmar que posters fora da tela carregam conforme a navegação.

O navegador webOS 5.x é baseado em Chromium 68. O teste final de reprodução e comportamento do controle precisa ocorrer na TV física; o código não foi executado nesse aparelho.
