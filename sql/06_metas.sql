-- 06_metas.sql — metas: guardar e tirar dinheiro, quanto falta e quanto guardar por mês.
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS dos arquivos 01 a 05. Depois rode o 06_metas_conferencia.sql.
--
-- Ideia central: guardar dinheiro (aporte) e tirar (retirada) são TRANSAÇÕES comuns, com a
-- categoria reservada "Meta" e a coluna nova meta_id dizendo de qual meta são. Por isso o saldo,
-- o "Saiu" do mês, o gráfico e a fatura (etapas 4 e 5) já contam com elas, sem mudar nada lá.
--   aporte   = saída  "Meta"  (sai da conta ou do cartão)
--   retirada = entrada "Meta" (volta para a conta do último aporte)
--   guardado = soma dos aportes − soma das retiradas
-- Os gatilhos garantem: guardado nunca negativo; a data de conclusão é gravada uma vez só e nunca
-- some; meta com dinheiro guardado não pode ser excluída.

-- =======================================================================================
-- 1) Tabela das metas
-- =======================================================================================
create table if not exists public.metas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 40),
  -- O tipo da meta (Viagem, Reserva, Compra...): texto livre, como as categorias.
  tipo text not null check (char_length(tipo) between 1 and 30),
  valor bigint not null check (valor > 0 and valor < 100000000000000),
  prazo date not null,
  -- De onde o dinheiro costuma sair (vem marcado no "Guardar", mas dá para trocar).
  conta_id uuid not null,
  -- Quando o guardado chegou ao valor pela primeira vez. Vazio = ainda não concluída.
  concluida_em timestamptz,
  criado_em timestamptz not null default now(),
  -- Etiqueta (id, dono) para a transação apontar só para meta SUA (como em contas e assinaturas).
  constraint metas_id_dono unique (id, user_id),
  constraint metas_conta_do_dono foreign key (conta_id, user_id)
    references public.contas (id, user_id) on delete restrict
);

alter table public.metas enable row level security;

drop policy if exists "metas: ver as minhas" on public.metas;
create policy "metas: ver as minhas" on public.metas
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "metas: criar as minhas" on public.metas;
create policy "metas: criar as minhas" on public.metas
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "metas: alterar as minhas" on public.metas;
create policy "metas: alterar as minhas" on public.metas
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "metas: apagar as minhas" on public.metas;
create policy "metas: apagar as minhas" on public.metas
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.metas to authenticated;
revoke all on public.metas from anon;
revoke truncate, references, trigger on public.metas from authenticated;

-- =======================================================================================
-- 2) Ligação transação → meta
-- =======================================================================================
alter table public.transacoes add column if not exists meta_id uuid;

do $$
begin
  -- A transação só aponta para meta do mesmo dono. Ao excluir a meta, só o meta_id vira vazio
  -- ("set null (meta_id)"): a transação continua no histórico como "Meta", sem ligação.
  if not exists (select 1 from pg_constraint where conname = 'transacoes_meta_do_dono') then
    alter table public.transacoes add constraint transacoes_meta_do_dono
      foreign key (meta_id, user_id) references public.metas (id, user_id) on delete set null (meta_id);
  end if;
  -- Ligada a uma meta ⇒ categoria "Meta" e à vista (aporte não é parcelado).
  if not exists (select 1 from pg_constraint where conname = 'transacoes_meta_reservada') then
    alter table public.transacoes add constraint transacoes_meta_reservada
      check (meta_id is null or (categoria = 'Meta' and parcelas = 1));
  end if;
end $$;

-- Índice: achar rápido as transações de uma meta (o guardado é calculado a cada leitura).
create index if not exists transacoes_por_meta on public.transacoes (meta_id) where meta_id is not null;

-- =======================================================================================
-- 3) Contas pequenas
-- =======================================================================================
-- Guardado de uma meta = aportes (saídas) − retiradas (entradas). "alvo" = a meta pedida
-- (nome que não existe como coluna, lição da etapa 5).
create or replace function public.guardado_da_meta(alvo uuid)
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(case when t.tipo = 'saida' then t.valor else -t.valor end), 0)::bigint
    from public.transacoes t
   where t.meta_id = alvo;
$$;

-- Meses do mês de "hoje" até o mês do prazo, contando os dois (prazo neste mês = 1; no próximo = 2).
-- Prazo já passado dá 0 ou menos (a meta é "atrasada" e não usa este número).
create or replace function public.meses_ate(prazo_meta date, hoje date)
returns int
language sql
immutable
set search_path = ''
as $$
  select ((extract(year from prazo_meta) * 12 + extract(month from prazo_meta))
        - (extract(year from hoje) * 12 + extract(month from hoje)))::int + 1;
$$;

-- =======================================================================================
-- 4) Gatilhos em transacoes
-- =======================================================================================
-- 4a) ANTES de editar: aporte continua aporte, retirada continua retirada, e da mesma meta.
create or replace function public.travar_transacao_da_meta()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.meta_id is not null then
    if new.tipo <> old.tipo then
      raise exception 'Aporte e retirada não mudam de tipo.';
    end if;
    -- O meta_id só pode mudar (para vazio) quando a meta foi excluída: é o "set null" da chave.
    if new.meta_id is distinct from old.meta_id
       and exists (select 1 from public.metas m where m.id = old.meta_id) then
      raise exception 'Aporte e retirada não mudam de meta.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists transacoes_trava_meta on public.transacoes;
create trigger transacoes_trava_meta
  before update on public.transacoes
  for each row execute function public.travar_transacao_da_meta();

-- 4b) DEPOIS de lançar, editar ou excluir: confere o guardado de cada meta envolvida.
create or replace function public.conferir_meta()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  metas_afetadas uuid[] := '{}';   -- lista (array) de ids; '{}' = lista vazia
  alvo uuid;
begin
  -- tg_op = qual operação disparou. "old" = a linha antes; "new" = depois.
  if tg_op in ('UPDATE', 'DELETE') and old.meta_id is not null then
    metas_afetadas := metas_afetadas || old.meta_id;   -- || acrescenta na lista
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.meta_id is not null then
    metas_afetadas := metas_afetadas || new.meta_id;
  end if;

  -- foreach ... in array = "for alvo in metas_afetadas:" do Python
  foreach alvo in array metas_afetadas loop
    -- Meta já excluída (o "set null" em andamento): nada a conferir.
    continue when not exists (select 1 from public.metas m where m.id = alvo);

    if public.guardado_da_meta(alvo) < 0 then
      raise exception 'Não dá para tirar mais do que está guardado na meta.';
    end if;

    -- Chegou ao valor pela primeira vez: grava a conclusão (e nunca mais apaga).
    update public.metas m
       set concluida_em = now()
     where m.id = alvo
       and m.concluida_em is null
       and public.guardado_da_meta(alvo) >= m.valor;
  end loop;
  return null;   -- gatilho "after": o valor devolvido é ignorado
end;
$$;

drop trigger if exists transacoes_confere_meta on public.transacoes;
create trigger transacoes_confere_meta
  after insert or update or delete on public.transacoes
  for each row execute function public.conferir_meta();

-- =======================================================================================
-- 5) Gatilhos em metas
-- =======================================================================================
-- 5a) A data de conclusão é do banco: quem usa o app não grava nem apaga.
--     pg_trigger_depth() = quantos gatilhos estão rodando um dentro do outro. 1 = a edição veio do
--     app; 2 ou mais = veio de outro gatilho (o conferir_meta acima, que é quem pode concluir).
create or replace function public.proteger_conclusao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.concluida_em := null;
  elsif pg_trigger_depth() = 1 then
    new.concluida_em := old.concluida_em;
  end if;
  -- Diminuir o valor até o guardado (ou abaixo) conclui na hora. Aumentar não reabre.
  if new.concluida_em is null and tg_op = 'UPDATE'
     and public.guardado_da_meta(new.id) >= new.valor then
    new.concluida_em := now();
  end if;
  return new;
end;
$$;

drop trigger if exists metas_conclusao on public.metas;
create trigger metas_conclusao
  before insert or update on public.metas
  for each row execute function public.proteger_conclusao();

-- 5b) Meta com dinheiro guardado não pode ser excluída (o dinheiro sumiria do controle).
create or replace function public.bloquear_exclusao_de_meta()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.guardado_da_meta(old.id) > 0 then
    raise exception 'Esta meta ainda tem dinheiro guardado. Tire o dinheiro antes.';
  end if;
  return old;
end;
$$;

drop trigger if exists metas_sem_dinheiro_para_excluir on public.metas;
create trigger metas_sem_dinheiro_para_excluir
  before delete on public.metas
  for each row execute function public.bloquear_exclusao_de_meta();

-- =======================================================================================
-- 6) Visão com os números de cada meta (é dela que a tela lê)
-- =======================================================================================
create or replace view public.metas_resumo with (security_invoker = on) as
with base as (
  select m.id, m.nome, m.tipo, m.valor, m.prazo, m.conta_id, m.concluida_em, m.criado_em,
         public.guardado_da_meta(m.id) as guardado,
         -- "hoje" pelo relógio do banco, no fuso de São Paulo (lição da etapa 5).
         (now() at time zone 'America/Sao_Paulo')::date as hoje
    from public.metas m
)
select b.id, b.nome, b.tipo, b.valor, b.prazo, b.conta_id, b.concluida_em, b.criado_em,
       b.guardado,
       -- greatest(x, 0) = nunca negativo: guardado acima da meta dá "falta 0".
       greatest(b.valor - b.guardado, 0) as falta,
       case when b.concluida_em is not null then 'concluida'
            when b.prazo < b.hoje then 'atrasada'
            else 'aberta'
       end as situacao,
       -- R$ por mês, só nas abertas: falta ÷ meses, arredondado PARA CIMA no centavo (ceil).
       -- ::numeric evita a divisão inteira (1000 / 3 daria 333, e não 333,33...).
       case when b.concluida_em is null and b.prazo >= b.hoje
            then ceil(greatest(b.valor - b.guardado, 0)::numeric
                      / greatest(public.meses_ate(b.prazo, b.hoje), 1))::bigint
       end as por_mes,
       -- "Volta para": a conta do aporte mais recente (empate: o lançado por último).
       (select t.conta_id
          from public.transacoes t
         where t.meta_id = b.id and t.tipo = 'saida'
         order by t.data_hora desc, t.criado_em desc
         limit 1) as volta_para
  from base b;

revoke all on public.metas_resumo from anon, authenticated;
grant select on public.metas_resumo to authenticated;

-- =======================================================================================
-- 7) Permissões das funções
-- =======================================================================================
-- As de conta (guardado, meses) precisam do grant: a visão as chama como quem está logado.
revoke execute on function public.guardado_da_meta(uuid), public.meses_ate(date, date) from public, anon;
grant execute on function public.guardado_da_meta(uuid), public.meses_ate(date, date) to authenticated;
-- As de gatilho só rodam pelos gatilhos.
revoke execute on function public.travar_transacao_da_meta(), public.conferir_meta(),
  public.proteger_conclusao(), public.bloquear_exclusao_de_meta() from public, anon;
