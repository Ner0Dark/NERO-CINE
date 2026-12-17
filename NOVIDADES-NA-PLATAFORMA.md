# Novidades na plataforma

A seção antiga "Assista agora no NERO CINE" foi removida da página inicial.
Agora a seção "Novidades na plataforma" exibe somente títulos cadastrados pela Central de conteúdo (tabela `custom_titles`), ordenados do mais recente para o mais antigo.

## Ativação no Supabase

Se você já tem o Supabase configurado, execute o arquivo `supabase/upgrade_platform_novelties.sql` no SQL Editor do projeto. Ele libera a leitura pública dos títulos cadastrados; a política de inserção continua restrita aos administradores.

Em uma instalação nova, o `supabase/schema.sql` já contém a política atualizada.

Depois, cadastre um título na Central de conteúdo. Ele aparecerá no início em **Novidades na plataforma**. Os visitantes verão o título e a data de cadastro; ao clicar, o link cadastrado será aberto em uma nova aba.

Se ainda não houver títulos cadastrados, a seção exibirá uma mensagem informando que as novidades aparecerão quando houver novas adições.
