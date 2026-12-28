> Histórico. A integração foi removida da NERO TV. Consulte o guia atual em NERO-TV-GUIA.md.

# Avaliação da integração RedeFlixAPI

A documentação pública consultada descreve o endpoint `GET /canal/{slug}` e um modelo de incorporação via iframe. Também publica um JSON de canais com nomes, categorias, logos e URLs de embed.

O catálogo inclui redes comerciais como ESPN, Cartoon Network, Discovery, Globo, Space e SporTV. A documentação consultada também exibe links de parceria para sites conhecidos por retransmissão não oficial.

Não foi encontrada, na documentação pública consultada, comprovação verificável de que a API possui autorização dos titulares para retransmitir esses canais ou sublicenciar os embeds para sites terceiros.

Por isso, a integração de reprodução da RedeFlixAPI não foi ativada nesta versão. A NERO TV foi implementada com importação local de M3U/EPG e fontes próprias ou licenciadas, sem usar endpoints de reprodução da RedeFlixAPI.

Para reconsiderar a integração, solicite ao fornecedor documentos de autorização para retransmissão, sublicenciamento e incorporação em sites/aplicativos, incluindo a lista de canais cobertos, territórios e plataformas permitidas.
