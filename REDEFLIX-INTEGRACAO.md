> Histórico. A integração foi removida da NERO TV. Consulte o guia atual em NERO-TV-GUIA.md.

# Integração NERO TV — RedeFlixAPI

## O que foi implementado
- Ao abrir a seção NERO TV, o site consulta `https://redeflixapi.my/list-channels-ids.json`.
- Lê `total` e `channels[]`.
- Normaliza `name`, `category`, `logo` e `embed`.
- Valida que os endereços `embed` sejam HTTPS e pertençam a `redeflixapi.my`, no caminho `/canal/{slug}`.
- Exibe os canais na grade existente, com busca, categorias e favoritos.
- Ao selecionar um canal RedeFlix, incorpora a URL `embed` em um iframe com permissões de autoplay, mídia criptografada, fullscreen e picture-in-picture, conforme a documentação do fornecedor.
- Mantém compatibilidade com importação local de M3U, EPG XMLTV e canais manuais. Essas fontes continuam separadas do catálogo carregado por API.

## Rotas documentadas
- Catálogo: `GET https://redeflixapi.my/list-channels-ids.json`
- Player de canal: `GET https://redeflixapi.my/canal/{slug}`

O catálogo documentado retorna `{ total, channels: [{ name, category, logo, embed }] }`.

## CORS
O catálogo é solicitado diretamente pelo navegador, pois o Nero Cine é hospedado como Static Site no Render e não possui backend/proxy próprio. Se o navegador bloquear a solicitação por CORS, o administrador da API precisará permitir o domínio do Nero Cine em `Access-Control-Allow-Origin` (ou publicar uma cópia estática JSON com CORS habilitado). Não é possível corrigir um bloqueio CORS apenas no React.

## EPG
A rota de canais documentada não inclui dados de programação (EPG). A NERO TV mantém importação XMLTV para listas que tragam `tvg-id`. O EPG não será inventado nem preenchido com dados fictícios.

## Reprodução
As rotas `embed` são páginas de player externas, não URLs HLS diretas. O Nero Cine não extrai nem contorna a página externa: ele incorpora a URL de player que o fornecedor documentou. O controle de qualidade, disponibilidade, autenticação/Cloudflare e compatibilidade do stream permanecem sob responsabilidade da fonte.

## Segurança e direitos
A API não exige chave no frontend para esse endpoint público. Ainda assim, o uso do player deve respeitar os direitos de distribuição e incorporação de cada canal. A autorização para consultar a API não substitui eventuais licenças dos titulares das emissoras.
