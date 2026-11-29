-- 02_transacoes.sql — cria a tabela de transações e as travas na tabela de contas.
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 01_contas.sql (que já foi rodado na etapa 2).
--
-- Dinheiro em CENTAVOS e sempre POSITIVO: quem diz se o dinheiro entrou ou saiu é a coluna "tipo".

-- ---------------------------------------------------------------------------------------
-- 1) Uma "etiqueta" única (id, user_id) em contas, para a chave composta lá embaixo.
--    Como o id já é único, o par também é; o par só existe para a outra tabela apontar para ele.
--    "do $$ ... $$" roda um pequeno programa: aqui, só cria a regra se ela ainda não existir.
-- ---------------------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'contas_id_dono') then
    alter table public.contas add constraint contas_id_dono unique (id, user_id);
  end if;
end $$;

-- ---------------------------------------------------------------------------------------
-- 2) Tabela de transações
-- ---------------------------------------------------------------------------------------
create table if not exists public.transacoes (
  id uuid primary key default gen_random_uuid(),
  -- Dono: preenchido sozinho com o usuário logado.
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- De qual conta ou cartão saiu (ou em qual entrou) o dinheiro.
  conta_id uuid not null,
  titulo text not null check (char_length(titulo) between 1 and 60),
  tipo text not null check (tipo in ('entrada', 'saida')),
  -- Maior que zero e abaixo de R$ 1 trilhão (o mesmo limite de 12 dígitos do app).
  valor bigint not null check (valor > 0 and valor < 100000000000000),
  -- Quando aconteceu (instante com fuso; o app manda no horário de São Paulo).
  data_hora timestamptz not null,
  categoria text not null check (char_length(categoria) between 1 and 30),
  criado_em timestamptz not null default now(),

  -- CHAVE ESTRANGEIRA COMPOSTA: (conta_id, user_id) precisa existir em contas (id, user_id).
  -- Por que composta: a checagem da chave estrangeira NÃO passa pelo RLS. Com só conta_id,
  -- daria (em teoria) para apontar para a conta de outra pessoa sabendo o id dela.
  -- Exigindo o mesmo user_id, só dá para apontar para uma conta SUA.
  -- on delete restrict: o banco RECUSA apagar uma conta que tem transações (decisão do Gustavo).
  constraint transacoes_conta_do_dono foreign key (conta_id, user_id)
    references public.contas (id, user_id) on delete restrict
);

-- Índice: um "sumário" que deixa rápida a busca mais comum (minhas transações, mais novas primeiro).
create index if not exists transacoes_por_data on public.transacoes (user_id, data_hora desc);

-- ---------------------------------------------------------------------------------------
-- 3) Segurança por linha (RLS) e permissões — igual à tabela de contas
-- ---------------------------------------------------------------------------------------
alter table public.transacoes enable row level security;

drop policy if exists "transacoes: ver as minhas" on public.transacoes;
create policy "transacoes: ver as minhas" on public.transacoes
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "transacoes: criar as minhas" on public.transacoes;
create policy "transacoes: criar as minhas" on public.transacoes
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "transacoes: alterar as minhas" on public.transacoes;
create policy "transacoes: alterar as minhas" on public.transacoes
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "transacoes: apagar as minhas" on public.transacoes;
create policy "transacoes: apagar as minhas" on public.transacoes
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.transacoes to authenticated;
revoke all on public.transacoes from anon;
revoke truncate, references, trigger on public.transacoes from authenticated;

-- ---------------------------------------------------------------------------------------
-- 4) Trava: conta com transações não muda de tipo (conta corrente ↔ cartão)
--    Uma FUNÇÃO em plpgsql (a linguagem de programação do Postgres) + um GATILHO (trigger),
--    que roda a função sozinho antes de cada alteração do tipo de uma conta.
-- ---------------------------------------------------------------------------------------
create or replace function public.bloquear_troca_de_tipo()
returns trigger            -- funções de gatilho devolvem a linha (ou erro)
language plpgsql
-- search_path vazio: a função só enxerga nomes completos (public.transacoes), o que evita que
-- alguém "troque" a tabela por outra de mesmo nome. É a recomendação do próprio Supabase.
set search_path = ''
as $$
begin
  -- "new" = a linha como vai ficar; "old" = como estava.
  if new.tipo <> old.tipo
     and exists (select 1 from public.transacoes t where t.conta_id = old.id) then
    -- raise exception = cancela a alteração e devolve esta mensagem para o app.
    raise exception 'Esta conta já tem transações e não pode mudar de tipo.';
  end if;
  return new; -- tudo certo: segue com a alteração
end;
$$;

drop trigger if exists contas_tipo_fixo on public.contas;
create trigger contas_tipo_fixo
  before update of tipo on public.contas   -- só quando a coluna "tipo" é alterada
  for each row execute function public.bloquear_troca_de_tipo();
