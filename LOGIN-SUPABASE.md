# Login e cadastro — NERO CINE

Esta etapa ativa autenticação e perfis gratuitos com Supabase Auth. O catálogo permanece público. Não inclui pagamentos, planos, assinaturas, Pix, cobrança ou acesso VIP.

## 1. Configurar o Supabase

1. Abra seu projeto no Supabase (ou crie um projeto).
2. Em **Project Settings → API**, copie a **Project URL** e a chave pública **anon** (ou `publishable`, conforme a interface do Supabase).
3. No SQL Editor, execute `supabase/profile_customization.sql`. Esse script prepara autenticação, perfis personalizados e armazenamento de foto/banner. Ele não cria tabelas de pagamentos, assinaturas ou planos. O script `supabase/auth_only.sql` também foi atualizado para conter a mesma estrutura completa.
4. Em **Authentication → URL Configuration**, defina a URL publicada do NERO CINE como **Site URL** e adicione também `http://localhost:5200` em **Redirect URLs** para testes locais. Adicione a URL publicada e as URLs de preview que você realmente utiliza.
5. Em **Authentication → Providers → Email**, mantenha Email habilitado. Se a confirmação de e-mail estiver ligada, o usuário precisará clicar no link recebido antes de entrar. Para envio confiável em produção, configure SMTP próprio no Supabase.

## 2. Configurar o ambiente local

Copie `.env.example` para `.env` e preencha:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=SUA_CHAVE_PUBLICA_ANON
```

Mantenha também `VITE_TMDB_API_KEY` preenchida para carregar o catálogo. Reinicie `npm run dev` depois de alterar o `.env`.

## 3. Configurar no Render

Em **Render → serviço do NERO CINE → Environment**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com os mesmos valores públicos. Salve e faça um novo deploy, pois as variáveis `VITE_` são incorporadas durante o build.

## 4. O que o login oferece

- Criar conta com e-mail e senha.
- Entrar e sair da conta.
- Mensagens de erro mais claras para credenciais inválidas, e-mail não confirmado e limite de tentativas.
- Solicitar link de recuperação de senha por e-mail.
- Manter a sessão usando o Supabase Auth.
- Criar automaticamente perfil básico para novos usuários.
- Personalizar nome, foto, banner em imagem/vídeo e senha na página Meu perfil.

Para limites dos arquivos e detalhes das políticas de Storage, consulte `PERFIL-SUPABASE.md`.

A biblioteca sincronizada já existente depende também de `supabase/upgrade_features.sql`; isso é separado do funcionamento básico de entrar e criar conta.

## Segurança

- No frontend, use somente a URL do projeto e a chave pública `anon`/`publishable`.
- Nunca coloque `service_role`, senha do banco ou segredo privado em variáveis `VITE_`.
- Não atribua papel de administrador a usuários comuns. O perfil criado automaticamente recebe `role = 'user'`.
