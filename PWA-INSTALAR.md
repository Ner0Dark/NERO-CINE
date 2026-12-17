# NERO CINE — instalar como aplicativo (PWA)

O Nero Cine agora pode ser instalado como aplicativo web (PWA) em navegadores compatíveis.

## Publicação

- Publique o site em HTTPS (o endereço `onrender.com` já usa HTTPS).
- O Vite copia os arquivos da pasta `public/` para a raiz de `dist/`.
- O manifesto está em `public/manifest.webmanifest`.
- O service worker está em `public/service-worker.js`.
- Ícones Android/Chrome estão em `public/icons/`.

## Chrome no Android

1. Abra o Nero Cine no Chrome.
2. Toque em **Instalar app** dentro do site quando o botão estiver disponível, ou abra o menu ⋮.
3. Escolha **Instalar app** ou **Adicionar à tela inicial** e confirme.

O Chrome só dispara o prompt programático quando seus critérios de instalação e engajamento forem atendidos. Caso o prompt ainda não esteja disponível, o botão mostra o caminho pelo menu do navegador.

## Chrome no computador

1. Abra o Nero Cine no Chrome.
2. Use o ícone de instalação na barra de endereço ou o menu ⋮.
3. Selecione **Instalar NERO CINE** / **Instalar página como app**.

## iPhone e iPad

No iOS, o evento `beforeinstallprompt` do Chrome não é disponibilizado como no Android. Para instalar:

1. Abra o endereço do Nero Cine no Safari.
2. Toque em **Compartilhar**.
3. Selecione **Adicionar à Tela de Início**.
4. Ative **Abrir como App**, caso a opção apareça, e toque em **Adicionar**.

O botão do Nero Cine apresenta essas instruções automaticamente em dispositivos Apple.

## Smart TVs

A instalação PWA não é promovida no navegador da LG webOS nesta versão. O botão é ocultado nas TVs; o acesso normal ao site permanece disponível pelo navegador da televisão.

## Cache e funcionamento offline

O service worker guarda somente o app shell e os arquivos compilados com hash em `/assets/`. Ele não armazena chamadas TMDB, imagens externas, iframes ou streams de vídeo. Isso evita servir dados de catálogo/player antigos e evita ocupar o armazenamento do aparelho com mídia.

A instalação não transforma os vídeos em conteúdo offline: catálogo e reprodução continuam dependendo de conexão e da disponibilidade das fontes de vídeo.

## Depois de atualizar o site

O navegador verifica atualizações do service worker ao abrir o Nero Cine. Se um dispositivo continuar mostrando uma versão antiga, feche completamente o app instalado e abra novamente; no Chrome, também é possível limpar os dados do site nas configurações.
