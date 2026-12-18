# Perfil do usuário — NERO CINE

O perfil é opcional: o catálogo continua público. Somente pessoas autenticadas podem editar o próprio nome, foto, banner ou senha.

## 1. Atualizar o Supabase

1. Abra o projeto no Supabase.
2. Acesse **SQL Editor → New query**.
3. Abra `supabase/profile_customization.sql`, copie o arquivo inteiro e execute.
4. O script é idempotente: pode ser executado novamente sem duplicar a tabela, o bucket ou as políticas.

Ele prepara os campos `display_name`, `avatar_path`, `banner_path` e `banner_type` em `public.profiles`, atualiza o gatilho de novos usuários, preenche perfis de contas existentes e cria o bucket privado `profile-media`.

O bucket é privado. O banco guarda somente os caminhos (`avatar_path` e `banner_path`); o site gera links assinados temporários para exibir as mídias. As políticas de leitura, gravação, substituição, listagem e remoção exigem autenticação e limitam cada usuário à pasta cujo primeiro segmento é seu UUID. As permissões SQL de atualização da tabela liberam somente os campos de personalização — o campo `role` continua sem permissão de alteração pelo usuário.

## 2. Recursos e limites

- Foto de perfil: JPG, PNG, WebP ou AVIF, até 5 MB.
- Banner estático: JPG, PNG, WebP ou AVIF, até 8 MB.
- Banner animado: MP4, WebM ou MOV, até 20 MB e até 15 segundos.
- Vídeo de banner: reprodução automática, em loop, sem áudio e com `playsinline`.
- Nome de exibição: 2 a 32 caracteres.
- Alteração de senha: confirma primeiro a senha atual e depois grava a nova senha no Supabase Auth.

A checagem da duração do vídeo é feita no navegador antes do envio. O Supabase reforça no bucket o limite de tamanho e os tipos MIME permitidos; a duração não é revalidada no servidor.

## 3. Variáveis de ambiente

Mantenha no `.env` local e no ambiente do Render:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=SUA_CHAVE_PUBLICA_ANON_OU_PUBLISHABLE
```

Não use `service_role`, chave `secret` nem senha do banco no frontend.

## 4. Fluxo no site

- O catálogo permanece livre para visitantes.
- A pessoa pode navegar sem conta.
- Depois de entrar, acessa **Meu perfil** pelo botão de usuário, pelo menu lateral no desktop ou pelo menu **Mais** no celular.
- O botão de usuário abre o perfil; sair da conta fica dentro da página de perfil (e também no menu Mais do celular).

Após executar o SQL, publique um novo build no Render para ativar a interface e os recursos de perfil.
