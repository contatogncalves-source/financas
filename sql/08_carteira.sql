-- 08_carteira.sql — comprar e vender investimentos: movimentos, a carteira e o saldo.
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS dos arquivos 01 a 07c. Depois rode o 08_carteira_conferencia.sql.
--
-- Ideia central:
--   movimentos = cada compra ou venda de um ativo (na caixinha: aplicação ou resgate, só em reais).
--   conta_id vazio = "Já estava na carteira" (compra antiga) ou "Não registrar entrada": não mexe no saldo.
--   carteira() = percorre os movimentos em ordem e calcula cotas, preço médio (custo médio), quanto foi
--                investido, quanto vale hoje, valorização e rendimento.
--   Caixinha (CDB/LCI) vira "cotas" de um índice do CDI: aplicar R$ v no dia d = comprar v ÷ índice(d).
--   Assim o resgate tira do investido só a parte proporcional, igual à venda de uma ação.
--   saldo_ate (etapa 5) passa a descontar compras e somar vendas QUE TÊM CONTA; nada entra no "Entrou/Saiu".

-- =======================================================================================
-- 1) Movimentos
-- =======================================================================================
-- Etiqueta (id, dono) em ativos, para o movimento apontar só para ativo SEU (como em contas e metas).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ativos_id_dono') then
    alter table public.ativos add constraint ativos_id_dono unique (id, user_id);
  end if;
end $$;

create table if not exists public.movimentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ativo_id uuid not null,
  tipo text not null check (tipo in ('compra', 'venda')),
  data_hora timestamptz not null,
  -- Cotas e preço por cota (na moeda do ativo). Na caixinha ficam vazios: só o valor importa.
  quantidade numeric(24, 8) check (quantidade > 0),
  preco numeric(24, 8) check (preco > 0),
  -- Quanto saiu (compra) ou entrou (venda) de dinheiro, em centavos.
  valor bigint not null check (valor > 0 and valor < 100000000000000),
  -- De qual conta corrente saiu ou para qual entrou. Vazio = não mexe em conta nenhuma.
  conta_id uuid,
  criado_em timestamptz not null default now(),
  -- on delete restrict: ativo ou conta com movimentos não pode ser excluído.
  constraint movimentos_ativo_do_dono foreign key (ativo_id, user_id)
    references public.ativos (id, user_id) on delete restrict,
  constraint movimentos_conta_do_dono foreign key (conta_id, user_id)
    references public.contas (id, user_id) on delete restrict
);

create index if not exists movimentos_por_ativo on public.movimentos (ativo_id, data_hora);

alter table public.movimentos enable row level security;

drop policy if exists "movimentos: ver os meus" on public.movimentos;
create policy "movimentos: ver os meus" on public.movimentos
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "movimentos: criar os meus" on public.movimentos;
create policy "movimentos: criar os meus" on public.movimentos
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "movimentos: alterar os meus" on public.movimentos;
create policy "movimentos: alterar os meus" on public.movimentos
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "movimentos: apagar os meus" on public.movimentos;
create policy "movimentos: apagar os meus" on public.movimentos
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.movimentos to authenticated;
revoke all on public.movimentos from anon;
revoke truncate, references, trigger on public.movimentos from authenticated;
-- O robô lê a data da primeira aplicação na caixinha (para buscar o histórico do CDI).
grant select on public.movimentos to service_role;

-- =======================================================================================
-- 2) Índice do CDI da caixinha
-- =======================================================================================
-- Produto de (1 + CDI do dia × % do CDI) de todos os dias ANTES de "dia". Vazio se não houver CDI
-- anterior (o robô ainda não buscou o histórico até aquela data → a tela mostra "Aguardando o CDI").
-- exp(sum(ln(x))) = produto dos x (o SQL não tem "product", mas tem soma de logaritmos).
create or replace function public.indice_cdi(taxa_do_ativo numeric, dia date)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select exp(sum(ln(1 + i.valor / 100 * taxa_do_ativo / 100)))
    from public.indicadores i
   where i.nome = 'CDI' and i.data < dia;
$$;

-- =======================================================================================
-- 3) Gatilhos em movimentos
-- =======================================================================================
-- 3a) ANTES de gravar: conta corrente, quantidade e preço conforme o tipo do ativo.
create or replace function public.validar_movimento()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  tipo_ativo text;
  tipo_conta text;
begin
  if tg_op = 'UPDATE' and new.ativo_id <> old.ativo_id then
    raise exception 'O movimento não muda de ativo.';
  end if;
  select a.tipo into tipo_ativo from public.ativos a where a.id = new.ativo_id;
  if new.conta_id is not null then
    select c.tipo into tipo_conta from public.contas c where c.id = new.conta_id;
    if tipo_conta is distinct from 'corrente' then
      raise exception 'A conta precisa ser uma conta corrente.';
    end if;
  end if;
  if tipo_ativo = 'cdb' then
    if new.quantidade is not null or new.preco is not null then
      raise exception 'Na caixinha, informe só o valor.';
    end if;
  else
    if new.quantidade is null or new.preco is null then
      raise exception 'Informe a quantidade e o preço.';
    end if;
    -- trunc = tira as casas decimais; se mudou, não era inteiro.
    if tipo_ativo in ('acao', 'fii') and new.quantidade <> trunc(new.quantidade) then
      raise exception 'Ações e FIIs usam quantidade inteira.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists movimentos_validar on public.movimentos;
create trigger movimentos_validar
  before insert or update on public.movimentos
  for each row execute function public.validar_movimento();

-- 3b) DEPOIS de gravar ou excluir: as cotas nunca podem ficar negativas em nenhuma data.
--     (Vender 11 tendo 10; excluir uma compra que uma venda depois usava; mudar a compra de data.)
create or replace function public.conferir_cotas()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  ativo_alvo uuid := coalesce(new.ativo_id, old.ativo_id);
  tipo_ativo text;
  menor numeric;
  folga numeric;
begin
  select a.tipo into tipo_ativo from public.ativos a where a.id = ativo_alvo;
  -- Folga para arredondamentos: um centavo na caixinha, quase nada nas cotas.
  folga := case when tipo_ativo = 'cdb' then 0.01 else 0.00000001 end;
  -- Soma acumulada das cotas na ordem do tempo ("over (order by ...)" = soma corrida).
  -- Na caixinha, cotas = valor ÷ índice do CDI do dia; sem CDI, a soma fica vazia e a conferência
  -- espera o robô (shortcut: sem CDI a conferência da caixinha espera o histórico do robô).
  select min(s.acumulado) into menor
    from (select sum(case when mv.tipo = 'compra' then q.cotas else -q.cotas end)
                   over (order by mv.data_hora, mv.criado_em) as acumulado
            from public.movimentos mv
            join public.ativos a on a.id = mv.ativo_id
            cross join lateral (
              select case when a.tipo = 'cdb'
                          then mv.valor / 100.0
                               / public.indice_cdi(a.taxa_cdi, (mv.data_hora at time zone 'America/Sao_Paulo')::date)
                          else mv.quantidade
                     end as cotas) q
           where mv.ativo_id = ativo_alvo) s;
  -- Caixinha com algum movimento sem CDI ainda (ex.: aplicação de 2023, CDI só desde o robô):
  -- não dá para conferir em cotas; espera a próxima execução noturna do robô buscar o histórico.
  if tipo_ativo = 'cdb' and exists (
       select 1 from public.movimentos mv
        where mv.ativo_id = ativo_alvo
          and public.indice_cdi((select a.taxa_cdi from public.ativos a where a.id = ativo_alvo),
                                (mv.data_hora at time zone 'America/Sao_Paulo')::date) is null) then
    return null;
  end if;
  if menor < -folga then
    raise exception 'Você não tinha essa quantidade nessa data.';
  end if;
  return null;
end;
$$;

drop trigger if exists movimentos_conferir_cotas on public.movimentos;
create trigger movimentos_conferir_cotas
  after insert or update or delete on public.movimentos
  for each row execute function public.conferir_cotas();

-- =======================================================================================
-- 4) A carteira: uma linha por ativo com cotas
-- =======================================================================================
-- Percorre os movimentos de cada ativo em ordem, como se faz à mão numa planilha:
--   compra: cotas += q;  custo em R$ += valor;  custo na moeda += q × preço
--   venda:  tira do custo a mesma fração das cotas vendidas (custo médio), depois cotas −= q
create or replace function public.carteira()
returns table (ativo_id uuid, cotas numeric, preco_medio numeric, investido bigint, valor_atual bigint,
               valorizacao numeric, rendimento numeric, sem_preco boolean)
language plpgsql
stable
security invoker
set search_path = ''
as $$
-- As colunas de saída têm nomes de colunas (ativo_id...): num nome repetido, vale a COLUNA da tabela.
#variable_conflict use_column
declare
  a record;
  m record;
  q numeric;
  idx numeric;
  c_cotas numeric;
  c_brl numeric;
  c_moeda numeric;
  fracao numeric;
  faltou_cdi boolean;
  idx_hoje numeric;
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  for a in
    select ap.id, ap.tipo, ap.taxa_cdi, ap.preco, ap.preco_brl
      from public.ativos_com_preco ap
     where exists (select 1 from public.movimentos mv where mv.ativo_id = ap.id)
  loop
    c_cotas := 0; c_brl := 0; c_moeda := 0; faltou_cdi := false;
    for m in
      select mv.tipo, mv.quantidade, mv.preco, mv.valor, mv.data_hora
        from public.movimentos mv
       where mv.ativo_id = a.id
       order by mv.data_hora, mv.criado_em
    loop
      if a.tipo = 'cdb' then
        idx := public.indice_cdi(a.taxa_cdi, (m.data_hora at time zone 'America/Sao_Paulo')::date);
        if idx is null then
          faltou_cdi := true;
          q := m.valor / 100.0;          -- sem CDI: conta em reais só para não parar (fica "sem preço")
        else
          q := m.valor / 100.0 / idx;
        end if;
      else
        q := m.quantidade;
      end if;

      if m.tipo = 'compra' then
        c_cotas := c_cotas + q;
        c_brl := c_brl + m.valor;
        c_moeda := c_moeda + coalesce(m.quantidade * m.preco, 0);
      else
        -- least(x, 1) = no máximo 1 (vender tudo zera o custo, sem ficar negativo)
        fracao := case when c_cotas > 0 then least(q / c_cotas, 1) else 1 end;
        c_brl := c_brl * (1 - fracao);
        c_moeda := c_moeda * (1 - fracao);
        c_cotas := greatest(c_cotas - q, 0);
      end if;
    end loop;

    continue when c_cotas <= 0.00000001;   -- vendeu tudo: o ativo sai da carteira
    -- Caixinha resgatada inteira: o resgate é digitado em centavos, então sobra um "pó" de cotas.
    -- Menos de meio centavo hoje = resgatou tudo (senão ficaria para sempre com R$ 0,00).
    continue when a.tipo = 'cdb' and not faltou_cdi
                  and c_cotas * coalesce(public.indice_cdi(a.taxa_cdi, hoje), 1) < 0.005;

    ativo_id := a.id;
    cotas := c_cotas;
    investido := round(c_brl)::bigint;
    if a.tipo = 'cdb' then
      preco_medio := null;
      idx_hoje := public.indice_cdi(a.taxa_cdi, hoje);
      sem_preco := faltou_cdi or idx_hoje is null;
      valor_atual := case when sem_preco then null else round(c_cotas * idx_hoje * 100)::bigint end;
      valorizacao := null;
    else
      preco_medio := c_moeda / c_cotas;
      sem_preco := a.preco_brl is null;
      valor_atual := round(c_cotas * a.preco_brl * 100)::bigint;   -- vazio quando não há preço
      valorizacao := case when a.preco is not null then a.preco / preco_medio - 1 end;
    end if;
    rendimento := case when valor_atual is not null and investido > 0
                       then valor_atual::numeric / investido - 1 end;
    return next;   -- "return next" = acrescenta esta linha ao resultado e continua
  end loop;
end;
$$;

-- =======================================================================================
-- 5) saldo_ate (etapa 5) com o item 3e dos investimentos. O resto é igual ao 05_inicio.sql.
-- =======================================================================================
create or replace function public.saldo_ate(limite timestamptz default now())
returns bigint
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  saldo bigint;
begin
  -- 3a) Ponto de partida: o saldo inicial de todas as contas correntes.
  --     coalesce(x, 0) = 0 quando não há nada para somar (sum de nada dá vazio, não zero).
  select coalesce(sum(c.saldo_inicial), 0) into saldo
    from public.contas c
   where c.user_id = auth.uid() and c.tipo = 'corrente';

  -- 3b) + entradas − saídas lançadas nas contas correntes antes do limite.
  --     Compras no cartão ficam de fora: só o pagamento da fatura mexe no saldo.
  saldo := saldo + (
    select coalesce(sum(case when t.tipo = 'entrada' then t.valor else -t.valor end), 0)
      from public.transacoes t
      join public.contas c on c.id = t.conta_id and c.user_id = t.user_id
     where t.user_id = auth.uid() and c.tipo = 'corrente' and t.data_hora < saldo_ate.limite);

  -- 3c) − pagamentos de fatura feitos com as contas correntes antes do limite.
  --     Pagamento sem conta ("Já paga antes do app", etapa 9) não tira dinheiro de conta nenhuma:
  --     fica de fora daqui, mas continua abatendo a fatura (3d, mais abaixo).
  saldo := saldo - (
    select coalesce(sum(p.valor), 0)
      from public.pagamentos_fatura p
     where p.user_id = auth.uid() and p.conta_id is not null and p.data_hora < saldo_ate.limite);

  -- 3e) (etapa 8) Investimentos com conta: compra/aplicação tira, venda/resgate devolve.
  --     Sem conta ("Já estava na carteira" / "Não registrar entrada") não mexe no saldo.
  saldo := saldo + (
    select coalesce(sum(case when mv.tipo = 'venda' then mv.valor else -mv.valor end), 0)
      from public.movimentos mv
     where mv.user_id = auth.uid() and mv.conta_id is not null and mv.data_hora < saldo_ate.limite);

  -- 3d) Limite no futuro: desconta também o que já se sabe que vai sair.
  if saldo_ate.limite > now() then
    -- Assinaturas cobradas direto na conta corrente.
    saldo := saldo - (
      select coalesce(sum(pr.valor), 0)
        from public.cobrancas_previstas(saldo_ate.limite) pr
        join public.contas c on c.id = pr.conta_id
       where c.tipo = 'corrente');

    -- Faturas que vencem antes do limite: desconta o que falta pagar de cada uma.
    saldo := saldo - (
      -- itens = cada compra/estorno (uma linha por parcela) e cada cobrança prevista no cartão.
      -- union all = junta as duas listas, uma embaixo da outra.
      with itens as (
        select l.conta_id as cartao_id, l.fatura,
               case when l.tipo = 'saida' then l.valor else -l.valor end as valor
          from public.lancamentos l
         where l.user_id = auth.uid() and l.fatura is not null
        union all
        select pr.conta_id, pr.fatura, pr.valor
          from public.cobrancas_previstas(saldo_ate.limite) pr
         where pr.fatura is not null
      ), totais as (
        select i.cartao_id, i.fatura, sum(i.valor) as total
          from itens i
         group by i.cartao_id, i.fatura
      ), pagos as (
        -- Só os pagamentos ANTES do limite: um pagamento marcado para depois ainda não aconteceu
        -- nesse saldo (e também não foi descontado em 3c), então a fatura conta inteira.
        select p.cartao_id, p.fatura, sum(p.valor) as pago
          from public.pagamentos_fatura p
         where p.user_id = auth.uid() and p.data_hora < saldo_ate.limite
         group by p.cartao_id, p.fatura
      )
      -- greatest(x, 0) = o maior dos dois: fatura paga a mais não vira dinheiro de volta aqui.
      select coalesce(sum(greatest(t.total - coalesce(pg.pago, 0), 0)), 0)
        from totais t
        join public.contas c on c.id = t.cartao_id
        -- left join = mantém a fatura mesmo sem nenhum pagamento (pg fica vazio).
        left join pagos pg on pg.cartao_id = t.cartao_id and pg.fatura = t.fatura
       -- O vencimento (meia-noite em São Paulo) caiu antes do limite? Inclui as já vencidas e não pagas.
       where (public.vencimento_da_fatura(t.fatura, c.dia_fechamento, c.dia_vencimento)::timestamp
                at time zone 'America/Sao_Paulo') < saldo_ate.limite);
  end if;

  return saldo;
end;
$$;

-- =======================================================================================
-- 6) Permissões das funções
-- =======================================================================================
revoke execute on function public.indice_cdi(numeric, date), public.carteira() from public, anon;
grant execute on function public.indice_cdi(numeric, date), public.carteira() to authenticated;
revoke execute on function public.validar_movimento(), public.conferir_cotas() from public, anon;
