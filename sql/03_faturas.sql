-- 03_faturas.sql — faturas de cartão, compras parceladas, assinaturas e pagamento de fatura.
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 02_transacoes.sql.
--
-- Ideias principais (para estudar):
-- - Uma compra parcelada continua sendo UMA linha em "transacoes", com a coluna "parcelas".
--   Uma VISÃO ("lancamentos") abre essa linha em uma parcela por mês. Editar ou excluir a compra
--   mexe numa linha só.
-- - A fatura de uma compra no cartão é calculada por um GATILHO e fica GUARDADA na coluna "fatura".
--   Assim, mudar o dia de fechamento do cartão depois não bagunça faturas passadas.
-- - Assinaturas ficam numa tabela própria; a função cobrar_assinaturas() lança as cobranças
--   que faltam como transações comuns.
-- - O pagamento da fatura fica em "pagamentos_fatura": não é transação, então não conta como "saiu".
--
-- Fuso: "at time zone 'America/Sao_Paulo'" converte um instante para a hora de São Paulo
-- (o Postgres conhece o horário de verão antigo; não precisamos de atalho aqui).

-- =======================================================================================
-- 1) Funções de calendário (pequenas, sem efeito colateral: dá para testar com um SELECT)
-- =======================================================================================

-- O dia "dia" do mês de "mes"; se o mês não tiver esse dia, o último dia do mês.
-- Ex.: dia_no_mes('2027-02-10', 31) = 2027-02-28.
-- language sql = o corpo é uma consulta só. immutable = mesma entrada, mesma saída, sempre.
create or replace function public.dia_no_mes(mes date, dia int)
returns date
language sql
immutable
set search_path = ''
as $$
  -- make_date monta o 1º dia do mês; (1º do mês seguinte − 1º deste mês) = quantos dias o mês tem.
  -- least = o menor dos dois (como min() do Python). date + número = soma dias.
  with p as (
    select make_date(extract(year from mes)::int, extract(month from mes)::int, 1) as primeiro
  )
  select primeiro + least(dia, (primeiro + interval '1 month')::date - primeiro) - 1
  from p;
$$;

-- Soma meses NA HORA DE SÃO PAULO. Por quê não somar direto: o banco guarda em UTC, e
-- 30/01 22:00 em São Paulo já é 31/01 01:00 em UTC; somando 1 mês em UTC a parcela cairia
-- em 27/02 no horário daqui. Convertendo antes, 31/01 23:30 + 1 mês = 28/02 23:30.
-- (timestamp sem fuso + 1 mês já corta para o último dia quando o mês é mais curto.)
create or replace function public.somar_meses(quando timestamptz, meses int)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select ((quando at time zone 'America/Sao_Paulo') + make_interval(months => meses))
         at time zone 'America/Sao_Paulo';
$$;

-- Em qual fatura entra uma compra: devolve o 1º dia do mês em que essa fatura FECHA.
-- Regra do spec: compra ATÉ o dia do fechamento (inclusive) entra na fatura deste mês;
-- depois dele, na do mês seguinte.
create or replace function public.fatura_da_compra(quando timestamptz, dia_fechamento int)
returns date
language sql
stable
set search_path = ''
as $$
  with c as (
    -- ::date = fica só com o dia (na hora de São Paulo)
    select (quando at time zone 'America/Sao_Paulo')::date as dia
  ), m as (
    select dia, make_date(extract(year from dia)::int, extract(month from dia)::int, 1) as mes from c
  )
  -- case when ... then ... else ... end = o "if/else" do SQL
  select case
           when dia <= public.dia_no_mes(mes, dia_fechamento) then mes
           else (mes + interval '1 month')::date
         end
  from m;
$$;

-- =======================================================================================
-- 2) Assinaturas
-- =======================================================================================
create table if not exists public.assinaturas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conta_id uuid not null,
  titulo text not null check (char_length(titulo) between 1 and 60),
  valor bigint not null check (valor > 0 and valor < 100000000000000),
  categoria text not null check (char_length(categoria) between 1 and 30),
  -- A primeira cobrança. As próximas caem no mesmo dia (ou no último dia de um mês mais curto).
  inicio timestamptz not null,
  ativa boolean not null default true,
  -- Até qual ciclo (0 = primeira cobrança) já foi lançado. Por quê guardar: se o Gustavo
  -- EXCLUIR uma cobrança, ela não pode voltar na próxima vez que o app cobrar.
  ultimo_ciclo smallint not null default -1,
  criado_em timestamptz not null default now(),
  -- Etiqueta (id, dono) para a transação apontar só para assinatura SUA (como em contas).
  constraint assinaturas_id_dono unique (id, user_id),
  constraint assinaturas_conta_do_dono foreign key (conta_id, user_id)
    references public.contas (id, user_id) on delete restrict
);

alter table public.assinaturas enable row level security;

drop policy if exists "assinaturas: ver as minhas" on public.assinaturas;
create policy "assinaturas: ver as minhas" on public.assinaturas
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "assinaturas: criar as minhas" on public.assinaturas;
create policy "assinaturas: criar as minhas" on public.assinaturas
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "assinaturas: alterar as minhas" on public.assinaturas;
create policy "assinaturas: alterar as minhas" on public.assinaturas
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "assinaturas: apagar as minhas" on public.assinaturas;
create policy "assinaturas: apagar as minhas" on public.assinaturas
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.assinaturas to authenticated;
revoke all on public.assinaturas from anon;
revoke truncate, references, trigger on public.assinaturas from authenticated;

-- Trava: assinatura desativada não volta a ficar ativa. Se voltasse, a próxima cobrança
-- lançaria de uma vez todos os meses em que ficou parada. Para voltar, cria-se uma nova.
create or replace function public.assinatura_nao_volta()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.ativa = false and new.ativa = true then
    raise exception 'Assinatura desativada não volta; crie uma nova.';
  end if;
  return new;
end;
$$;

drop trigger if exists assinaturas_sem_volta on public.assinaturas;
create trigger assinaturas_sem_volta
  before update of ativa on public.assinaturas
  for each row execute function public.assinatura_nao_volta();

-- =======================================================================================
-- 3) Colunas novas em transações
-- =======================================================================================
-- add column if not exists = só cria se ainda não existir (rodar de novo não dá erro).
alter table public.transacoes add column if not exists parcelas smallint not null default 1;
-- A fatura da 1ª parcela (1º dia do mês em que ela fecha). Só cartão de crédito; nas contas, null.
alter table public.transacoes add column if not exists fatura date;
-- Cobrança de assinatura: de qual assinatura e qual ciclo (0, 1, 2...).
alter table public.transacoes add column if not exists assinatura_id uuid;
alter table public.transacoes add column if not exists ciclo smallint;

-- Regras novas, cada uma só criada se ainda não existir (o mesmo truque do 02_transacoes.sql).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'transacoes_parcelas_validas') then
    alter table public.transacoes add constraint transacoes_parcelas_validas check (parcelas between 1 and 48);
  end if;
  -- Cada parcela precisa de pelo menos 1 centavo (R$ 0,02 em 3x não dá).
  if not exists (select 1 from pg_constraint where conname = 'transacoes_valor_cobre_parcelas') then
    alter table public.transacoes add constraint transacoes_valor_cobre_parcelas check (valor >= parcelas);
  end if;
  -- assinatura_id e ciclo andam juntos: os dois preenchidos ou os dois vazios.
  if not exists (select 1 from pg_constraint where conname = 'transacoes_ciclo_junto') then
    alter table public.transacoes add constraint transacoes_ciclo_junto
      check ((assinatura_id is null) = (ciclo is null));
  end if;
  -- Cada ciclo de uma assinatura só existe uma vez: segura cobrança dupla (ex.: dois aparelhos).
  if not exists (select 1 from pg_constraint where conname = 'transacoes_ciclo_unico') then
    alter table public.transacoes add constraint transacoes_ciclo_unico unique (assinatura_id, ciclo);
  end if;
  -- Só aponta para assinatura SUA. on delete restrict: assinatura com cobranças não é apagada.
  if not exists (select 1 from pg_constraint where conname = 'transacoes_assinatura_do_dono') then
    alter table public.transacoes add constraint transacoes_assinatura_do_dono
      foreign key (assinatura_id, user_id) references public.assinaturas (id, user_id) on delete restrict;
  end if;
end $$;

-- Índice para "transações desta conta" (filtro por conta, fatura do cartão).
create index if not exists transacoes_por_conta on public.transacoes (conta_id, data_hora);

-- =======================================================================================
-- 4) Gatilho da fatura: antes de gravar, calcula em qual fatura a compra entra
-- =======================================================================================
create or replace function public.preencher_fatura()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  -- record = uma "linha" com os campos que o select trouxer (como um dict no Python)
  conta record;
begin
  select c.tipo, c.dia_fechamento into conta
    from public.contas c
   where c.id = new.conta_id and c.user_id = new.user_id;

  if new.parcelas > 1 and new.tipo = 'entrada' then
    raise exception 'Só uma saída pode ser parcelada.';
  end if;

  if conta.tipo = 'credito' then
    -- ":=" = atribuição no plpgsql (o "=" do Python)
    new.fatura := public.fatura_da_compra(new.data_hora, conta.dia_fechamento);
  else
    if new.parcelas > 1 then
      raise exception 'Parcelar só em cartão de crédito.';
    end if;
    new.fatura := null;
  end if;
  return new;
end;
$$;

drop trigger if exists transacoes_fatura on public.transacoes;
create trigger transacoes_fatura
  before insert or update of conta_id, data_hora, parcelas, tipo on public.transacoes
  for each row execute function public.preencher_fatura();

-- Transações de cartão lançadas na etapa 3 ainda não têm fatura. "set data_hora = data_hora"
-- não muda nada, mas aciona o gatilho acima, que preenche a fatura.
update public.transacoes t
   set data_hora = t.data_hora
 where t.fatura is null
   and exists (select 1 from public.contas c where c.id = t.conta_id and c.tipo = 'credito');

-- =======================================================================================
-- 5) Pagamentos de fatura
-- =======================================================================================
create table if not exists public.pagamentos_fatura (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Qual cartão e qual fatura (1º dia do mês em que ela fecha, como em transacoes.fatura).
  cartao_id uuid not null,
  fatura date not null check (extract(day from fatura) = 1),
  -- De qual conta corrente saiu o dinheiro. Vazio = "já paga antes do app" (etapa 9): abate a fatura
  -- sem mexer em nenhuma conta. (Quem já rodou o 03 ganha isso pelo sql/09_pagamento_sem_conta.sql.)
  -- shortcut: o tipo (cartão / conta corrente) é conferido só no app; se aparecer pagamento errado, pôr um gatilho.
  conta_id uuid,
  valor bigint not null check (valor > 0 and valor < 100000000000000),
  data_hora timestamptz not null,
  criado_em timestamptz not null default now(),
  constraint pagamentos_cartao_do_dono foreign key (cartao_id, user_id)
    references public.contas (id, user_id) on delete restrict,
  constraint pagamentos_conta_do_dono foreign key (conta_id, user_id)
    references public.contas (id, user_id) on delete restrict
);

alter table public.pagamentos_fatura enable row level security;

drop policy if exists "pagamentos: ver os meus" on public.pagamentos_fatura;
create policy "pagamentos: ver os meus" on public.pagamentos_fatura
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "pagamentos: criar os meus" on public.pagamentos_fatura;
create policy "pagamentos: criar os meus" on public.pagamentos_fatura
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "pagamentos: alterar os meus" on public.pagamentos_fatura;
create policy "pagamentos: alterar os meus" on public.pagamentos_fatura
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "pagamentos: apagar os meus" on public.pagamentos_fatura;
create policy "pagamentos: apagar os meus" on public.pagamentos_fatura
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.pagamentos_fatura to authenticated;
revoke all on public.pagamentos_fatura from anon;
revoke truncate, references, trigger on public.pagamentos_fatura from authenticated;

-- A trava de troca de tipo (do 02_transacoes.sql) agora também olha assinaturas e pagamentos:
-- um cartão com fatura paga não pode virar conta corrente.
create or replace function public.bloquear_troca_de_tipo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.tipo <> old.tipo and (
       exists (select 1 from public.transacoes t where t.conta_id = old.id)
    or exists (select 1 from public.assinaturas a where a.conta_id = old.id)
    or exists (select 1 from public.pagamentos_fatura p where p.cartao_id = old.id or p.conta_id = old.id)
  ) then
    raise exception 'Esta conta já tem transações e não pode mudar de tipo.';
  end if;
  return new;
end;
$$;

-- =======================================================================================
-- 6) Cobrar assinaturas: lança as cobranças que já venceram e ainda não foram lançadas
-- =======================================================================================
-- security invoker (o padrão): roda com as permissões de quem chama, então o RLS vale.
create or replace function public.cobrar_assinaturas()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  inseridas integer;
begin
  -- "with ... as (insert ... returning ...)" = um insert cujo resultado é usado logo abaixo.
  with novas as (
    insert into public.transacoes
      (user_id, conta_id, titulo, tipo, valor, data_hora, categoria, assinatura_id, ciclo)
    select a.user_id, a.conta_id, a.titulo, 'saida', a.valor,
           public.somar_meses(a.inicio, k), a.categoria, a.id, k
      from public.assinaturas a
      -- generate_series(0, n) = os números 0, 1, ..., n (como range(n + 1) no Python).
      -- n = quantos meses do início até hoje (na hora de São Paulo).
      -- cross join lateral = para cada assinatura, junta a sua própria série de números.
      cross join lateral generate_series(
        a.ultimo_ciclo + 1,
        ((extract(year from now() at time zone 'America/Sao_Paulo')
          - extract(year from a.inicio at time zone 'America/Sao_Paulo')) * 12
         + extract(month from now() at time zone 'America/Sao_Paulo')
         - extract(month from a.inicio at time zone 'America/Sao_Paulo'))::int
      ) as k
     where a.user_id = auth.uid()
       and a.ativa
       and public.somar_meses(a.inicio, k) <= now()   -- a cobrança deste mês já chegou?
    -- Se outro aparelho já lançou o mesmo ciclo, ignora em vez de dar erro.
    on conflict (assinatura_id, ciclo) do nothing
    returning assinatura_id, ciclo
  ), marcadas as (
    -- Anota até onde cada assinatura já foi cobrada.
    update public.assinaturas a
       set ultimo_ciclo = greatest(a.ultimo_ciclo, (select max(n.ciclo) from novas n where n.assinatura_id = a.id))
     where a.id in (select assinatura_id from novas)
    returning 1
  )
  select count(*) into inseridas from novas;
  return inseridas;
end;
$$;

-- =======================================================================================
-- 7) Visões (consultas guardadas com nome; o app lê delas como se fossem tabelas)
-- =======================================================================================
-- security_invoker = on: a visão respeita o RLS de quem consulta. SEM isso, uma visão
-- enxerga as linhas de todo mundo (ela rodaria com as permissões de quem a criou).

-- Uma linha por parcela. Compra à vista (parcelas = 1) vira uma linha só, igual à transação.
create or replace view public.lancamentos with (security_invoker = on) as
select t.id, t.user_id, t.conta_id, t.titulo, t.tipo, t.categoria, t.assinatura_id,
       p.parcela, t.parcelas,
       t.data_hora as data_compra,
       -- parcela 1 no dia da compra, parcela 2 um mês depois...
       public.somar_meses(t.data_hora, p.parcela - 1) as data_hora,
       (t.fatura + make_interval(months => p.parcela - 1))::date as fatura,
       -- Divisão por igual (divisão inteira: 10000 / 3 = 3333); a 1ª fica com os centavos que sobram.
       case when p.parcela = 1 then t.valor - (t.parcelas - 1) * (t.valor / t.parcelas)
            else t.valor / t.parcelas
       end as valor
  from public.transacoes t
  cross join lateral generate_series(1, t.parcelas) as p (parcela);
-- shortcut: filtro por data_hora calculada não usa índice; se ficar lento com muitos anos de dados, guardar as parcelas como linhas.

-- Uma linha por fatura de cada cartão: total, pago, fechamento e vencimento.
create or replace view public.faturas with (security_invoker = on) as
with itens as (
  -- saídas somam, entradas (estornos) diminuem. group by 1, 2, 3 = agrupa pelas 3 primeiras colunas.
  select user_id, conta_id as cartao_id, fatura,
         sum(case when tipo = 'saida' then valor else -valor end)::bigint as total
    from public.lancamentos
   where fatura is not null
   group by 1, 2, 3
), pagos as (
  select user_id, cartao_id, fatura, sum(valor)::bigint as pago
    from public.pagamentos_fatura
   group by 1, 2, 3
), juntas as (
  -- full join = junta as duas listas e mantém quem só aparece numa delas
  -- (ex.: fatura que só tem pagamento, depois de as compras serem excluídas).
  -- coalesce(a, b) = o primeiro que não for vazio.
  select coalesce(i.user_id, p.user_id) as user_id,
         coalesce(i.cartao_id, p.cartao_id) as cartao_id,
         coalesce(i.fatura, p.fatura) as fatura,
         coalesce(i.total, 0) as total,
         coalesce(p.pago, 0) as pago
    from itens i
    full join pagos p on p.user_id = i.user_id and p.cartao_id = i.cartao_id and p.fatura = i.fatura
)
select j.cartao_id, j.fatura, j.total, j.pago,
       public.dia_no_mes(j.fatura, c.dia_fechamento) as fechamento,
       -- vencimento depois do fechamento no mesmo mês; senão, no mês seguinte
       case when c.dia_vencimento > c.dia_fechamento
            then public.dia_no_mes(j.fatura, c.dia_vencimento)
            else public.dia_no_mes((j.fatura + interval '1 month')::date, c.dia_vencimento)
       end as vencimento
  from juntas j
  join public.contas c on c.id = j.cartao_id and c.user_id = j.user_id;

-- Categorias já usadas, sem repetir maiúsculas/minúsculas ("Mercado" e "mercado" viram uma).
-- distinct on (x) = fica com a primeira linha de cada x; o order by escolhe a mais recente.
create or replace view public.categorias_usadas with (security_invoker = on) as
select distinct on (lower(categoria)) categoria
  from public.transacoes
 order by lower(categoria), criado_em desc;

-- Visões: só leitura para quem está logado; nada para anon.
revoke all on public.lancamentos, public.faturas, public.categorias_usadas from anon, authenticated;
grant select on public.lancamentos, public.faturas, public.categorias_usadas to authenticated;

-- =======================================================================================
-- 8) Quem pode chamar as funções
-- =======================================================================================
-- Por padrão o Postgres deixa QUALQUER UM (public) executar uma função nova; fechamos isso.
-- As de calendário são usadas pelas visões e pelo gatilho, que rodam como o usuário logado,
-- então "authenticated" precisa delas. cobrar_assinaturas é chamada pelo app.
revoke execute on function public.dia_no_mes(date, int), public.somar_meses(timestamptz, int),
  public.fatura_da_compra(timestamptz, int), public.cobrar_assinaturas(),
  public.preencher_fatura(), public.assinatura_nao_volta() from public, anon;
grant execute on function public.dia_no_mes(date, int), public.somar_meses(timestamptz, int),
  public.fatura_da_compra(timestamptz, int), public.cobrar_assinaturas() to authenticated;
