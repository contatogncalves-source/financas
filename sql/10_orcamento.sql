-- 10_orcamento.sql — orçamento por categoria: limite fixo (mes vazio) e ajuste de um mês específico.
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Depois rode o 10_orcamento_conferencia.sql. Não altera nenhuma função das etapas anteriores.
--
-- Uma linha = um limite. mes vazio = limite FIXO (vale todo mês). mes = dia 1 de um mês = ajuste só
-- daquele mês (vale no lugar do fixo). O gasto não é guardado aqui: vem de saiu_por_categoria (05).

create table if not exists public.orcamentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  categoria text not null check (char_length(categoria) between 1 and 30),
  mes date check (mes is null or extract(day from mes) = 1),
  valor bigint not null check (valor > 0 and valor < 100000000000000),
  criado_em timestamptz not null default now()
);

-- Um fixo por categoria e um ajuste por categoria e mês (maiúsculas e minúsculas contam como a mesma).
-- Dois índices porque, no SQL, "vazio" nunca é igual a "vazio" num índice comum.
create unique index if not exists orcamentos_fixo_unico
  on public.orcamentos (user_id, lower(categoria)) where mes is null;
create unique index if not exists orcamentos_mes_unico
  on public.orcamentos (user_id, lower(categoria), mes) where mes is not null;

alter table public.orcamentos enable row level security;

drop policy if exists "orcamentos: ver os meus" on public.orcamentos;
create policy "orcamentos: ver os meus" on public.orcamentos
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "orcamentos: criar os meus" on public.orcamentos;
create policy "orcamentos: criar os meus" on public.orcamentos
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "orcamentos: alterar os meus" on public.orcamentos;
create policy "orcamentos: alterar os meus" on public.orcamentos
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "orcamentos: apagar os meus" on public.orcamentos;
create policy "orcamentos: apagar os meus" on public.orcamentos
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.orcamentos to authenticated;
revoke all on public.orcamentos from anon;
revoke truncate, references, trigger on public.orcamentos from authenticated;
