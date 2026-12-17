-- Execute uma vez no SQL Editor do Supabase para ativar
-- a seção "Novidades na plataforma" para visitantes e usuários.
-- A inserção continua restrita a administradores.

drop policy if exists "Admins can read custom titles" on public.custom_titles;
drop policy if exists "Everyone can view platform additions" on public.custom_titles;

create policy "Everyone can view platform additions"
on public.custom_titles
for select
to anon, authenticated
using (true);
