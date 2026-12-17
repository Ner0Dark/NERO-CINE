# Publicar o Nero Cine no Render (gratuito para site estático)

Este pacote está pronto para ser enviado a um repositório GitHub e publicado como Static Site no Render. O arquivo `render.yaml` já define a instalação, o build, a pasta `dist`, o fallback da aplicação e alguns cabeçalhos de cache.

## 1. Envie o projeto ao GitHub

1. Extraia este ZIP. Abra no VS Code a pasta que contém `package.json` e `render.yaml`.
2. No GitHub, crie um repositório vazio chamado `nero-cine`. Pode deixá-lo **Private**. Não marque a opção de criar README, `.gitignore` ou licença.
3. Execute `PUBLICAR-GITHUB.bat` dentro desta pasta.
4. Cole a URL HTTPS do repositório quando o arquivo solicitar. Exemplo de formato: `https://github.com/SEU-USUARIO/nero-cine.git`.
5. Autorize o GitHub no navegador, caso o Git solicite.

> O `.gitignore` exclui `.env`, `node_modules` e `dist`. Não remova essas regras e nunca envie um `.env` com credenciais para o GitHub.

## 2. Publique no Render

1. Entre em https://dashboard.render.com/.
2. Clique em **New + → Blueprint**.
3. Conecte o GitHub, escolha o repositório `nero-cine` e confirme a configuração de `render.yaml`.
4. O Render criará um Static Site com build `npm ci && npm run build` e publicação da pasta `dist`.
5. Quando o deploy terminar, abra a URL `https://NOME-DO-SITE.onrender.com` fornecida pelo Render.

Também é possível criar **New + → Static Site** manualmente. Nesse caso, use:

- Build Command: `npm ci && npm run build`
- Publish Directory: `dist`
- Rewrite: `/*` → `/index.html`

## 3. Configure o catálogo TMDB

O catálogo real depende da variável `VITE_TMDB_API_KEY` durante o build.

1. Abra o arquivo `.env` que você já usava localmente no Nero Cine antigo.
2. Copie somente o valor de `VITE_TMDB_API_KEY`.
3. No Render, abra o serviço do Nero Cine → **Environment** → **Add Environment Variable**.
4. Cadastre `VITE_TMDB_API_KEY` com o valor copiado.
5. Salve e execute **Manual Deploy → Deploy latest commit**, porque variáveis `VITE_` são incorporadas ao site durante o build.

O projeto também aceita `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` para ativar o login. São opcionais para o primeiro teste. Se ativar Supabase, use somente a chave pública `anon`; nunca coloque `service_role` no frontend. Configure também a URL pública do site nas URLs autorizadas de autenticação do Supabase.

**Atenção:** variáveis com prefixo `VITE_` ficam disponíveis no JavaScript enviado ao navegador. A chave TMDB e a chave pública anon não devem ser tratadas como segredos de servidor. Nunca use senha de banco, `service_role` ou outra credencial privada com prefixo `VITE_`.

## 4. Teste na TV e no celular

1. Abra a URL HTTPS do Render no navegador do celular.
2. Abra a mesma URL no navegador da Smart TV ou no dispositivo conectado à TV.
3. Teste catálogo, busca, página de filme, seletor de temporada/episódio, player e tela cheia.
4. Para uma melhor comparação, teste primeiro no celular e depois no navegador da TV.

## O que esta hospedagem faz (e o que não faz)

- Hospeda a interface web do Nero Cine e entrega os arquivos pelo CDN do Render.
- Não hospeda um backend de streaming nem os catálogos/arquivos de filmes. Os players incorporados continuam dependendo dos provedores configurados no projeto.
- O arquivo `public/videos/teste-4k.mp4` é apenas um vídeo de demonstração incluído no projeto.
- Histórico e favoritos atuais usam armazenamento local do navegador; portanto, não são sincronizados automaticamente entre TV e celular.
- Alguns navegadores de Smart TV podem não suportar todos os codecs, tela cheia ou players externos. Isso depende do navegador e do servidor de vídeo.

O Render informa que Static Sites são gratuitos, recebem URL `onrender.com` e TLS gerenciado. O uso de banda de saída e minutos de build é contabilizado nos limites mensais do workspace; acompanhe o consumo no painel do Render.
