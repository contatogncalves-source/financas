-- 14_categoria_icones.sql — o ícone escolhido para cada categoria (aba "Categorias" do Perfil).
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Depois rode o 14_categoria_icones_conferencia.sql. Não altera nada das etapas anteriores.
--
-- Uma linha = uma categoria com ícone. "icone" é o nome do ícone (ex.: 'mercado'); os desenhos ficam no app.
-- "categoria_chave" é a categoria em minúsculas (calculada pelo banco): "Mercado" e "mercado" são a mesma.

create table if not exists public.categoria_icones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  categoria text not null check (char_length(categoria) between 1 and 30),
  categoria_chave text generated always as (lower(categoria)) stored,
  icone text not null check (char_length(icone) between 1 and 20),
  criado_em timestamptz not null default now(),
  unique (user_id, categoria_chave)
);

alter table public.categoria_icones enable row level security;

drop policy if exists "categoria_icones: ver os meus" on public.categoria_icones;
create policy "categoria_icones: ver os meus" on public.categoria_icones
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "categoria_icones: criar os meus" on public.categoria_icones;
create policy "categoria_icones: criar os meus" on public.categoria_icones
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "categoria_icones: alterar os meus" on public.categoria_icones;
create policy "categoria_icones: alterar os meus" on public.categoria_icones
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "categoria_icones: apagar os meus" on public.categoria_icones;
create policy "categoria_icones: apagar os meus" on public.categoria_icones
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.categoria_icones to authenticated;
revoke all on public.categoria_icones from anon;
revoke truncate, references, trigger on public.categoria_icones from authenticated;
