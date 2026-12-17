# NERO TV — Guia rápido

## Catálogo RedeFlixAPI
A seção NERO TV carrega o catálogo público ao ser aberta e apresenta busca, categorias, logos e favoritos.

- Catálogo: `https://redeflixapi.my/list-channels-ids.json`
- Formato esperado: `{ "total": 137, "channels": [{ "name", "category", "logo", "embed" }] }`
- Player de canal: `https://redeflixapi.my/canal/{slug}`

Use **Atualizar catálogo API** para buscar novamente.

## Se a lista não carregar
Se aparecer um erro de rede/CORS, o navegador está impedido de ler o JSON de outro domínio. Como o Nero Cine é um Static Site, não possui proxy de backend. Peça ao administrador da API para liberar o cabeçalho:
`Access-Control-Allow-Origin: https://nero-cine.onrender.com`
ou o domínio personalizado de produção. Para desenvolvimento local, ele também pode liberar `http://localhost:5173`.

Não inclua chave secreta no frontend.

## Player
Ao clicar em um cartão RedeFlix, o Nero Cine incorpora a URL `embed` retornada pelo catálogo. O vídeo e o controle de reprodução permanecem dentro do player do fornecedor.

A compatibilidade com iOS e com o navegador webOS 5 da LG precisa ser testada com os canais ativos; a integração do iframe não garante que o fornecedor ou a proteção Cloudflare aceite todos os navegadores.

## Outras fontes
- **Importar lista M3U:** substitui o catálogo atual pela lista local selecionada.
- **Importar EPG:** carrega um XMLTV local para canais que tenham `tvg-id` correspondente.
- **Adicionar canal:** registra um MP4/HLS autorizado apenas na sessão atual.
- **Favoritos:** guardados localmente neste navegador.

A lista M3U e suas URLs não são enviadas ao Render ou ao Supabase.

## Direitos
A permissão do fornecedor da API para consultar seus endpoints não substitui as licenças necessárias para retransmitir canais de terceiros. Use somente transmissões que você esteja autorizado a incorporar e disponibilizar.
