# Correção do player para iOS e navegadores de TV

Esta atualização faz três mudanças principais:

1. Substitui `String.prototype.replaceAll()` na montagem dos endereços dos players por uma substituição baseada em `split().join()`, mais compatível com navegadores antigos de Smart TV e WebViews.
2. O indicador de carregamento do iframe deixa de bloquear o vídeo indefinidamente. Após 15 segundos, ele sai da frente do player e mostra um aviso de demora.
3. Adiciona a opção **Abrir fora** para abrir diretamente o endereço do servidor em uma nova aba. Isso permite testar o servidor como página principal no Safari do iPhone, em vez de dentro de um iframe.

## Como atualizar o repositório já publicado

1. Extraia o ZIP.
2. Copie os arquivos da pasta `nero-cine` para a pasta local do repositório, substituindo os arquivos existentes.
3. Preserve a pasta `.git` e seu arquivo `.env` local. Este pacote não inclui nenhum dos dois.
4. Execute na raiz do projeto:

```bash
git add src/App.jsx src/EmbedPlayer.jsx src/style.css vite.config.js CORRECAO-IOS.md
git commit -m "Corrige compatibilidade do player com iOS e TVs"
git push origin main
```

O Render deverá iniciar o deploy após receber o commit.

## Teste específico no iPhone

Depois do deploy, abra um filme ou episódio no Nero Cine. Se o player ficar carregando por mais de 15 segundos, use **Abrir fora**.

- Se o vídeo funcionar na nova aba, mas não incorporado, o bloqueio está relacionado ao player externo dentro de iframe/WebKit. O Nero Cine não consegue alterar o código interno do provedor.
- Se também não funcionar na nova aba, o problema está no servidor externo, na rede, na compatibilidade do player ou no conteúdo escolhido. Nesse caso, o link direto ajuda a separar isso de um erro do Nero Cine.

No iOS, toque no botão Reproduzir dentro do player. A reprodução automática com áudio pode ser bloqueada pelo Safari.

## Limitação de validação

Os arquivos JSX/JS foram analisados pelo parser Babel e não há mais chamadas a `replaceAll` no código-fonte. O build completo não foi executado aqui porque o ZIP enviado continha `node_modules` instalados para Windows; o ambiente de teste é Linux e não possui os binários nativos correspondentes do Rollup/esbuild. O Render fará uma instalação limpa das dependências durante o próximo build.
