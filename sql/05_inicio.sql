-- 05_inicio.sql — as contas da tela de Início: saldo, previsões, resumo do mês e saídas por categoria.
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 03_faturas.sql e do 04_fatura_fixa.sql. Depois rode o 05_inicio_conferencia.sql.
--
-- Por que no banco e não no app: o Supabase devolve no máximo 1000 linhas por pedido. Se o app
-- baixasse as transações para somar, o saldo sairia errado (sem aviso) depois de um ou dois anos.
-- Aqui o banco soma tudo e devolve só o número.
--
-- Ideia central: "tudo ANTES do limite". O app pede o saldo até um instante:
--   Saldo hoje             → sem limite (o banco usa o próprio relógio: default now())
--   Saldo em 10/12         → limite = meia-noite de 11/12 (o dia 10 inteiro entra)
--   Saldo no fim do mês    → limite = meia-noite do dia 1º do mês seguinte
-- Se o limite está no futuro, o saldo também desconta o que já se sabe que vai sair:
-- as próximas cobranças das assinaturas e as faturas que vencem antes do limite.

-- =======================================================================================
-- 1) Vencimento de uma fatura. Mesma regra da visão "faturas" (03_faturas.sql): vence no mês
--    do fechamento quando o dia de vencimento vem depois do dia de fechamento; senão, no mês seguinte.
--    immutable = mesma entrada, mesma saída, sempre (não lê tabela nenhuma).
create or replace function public.vencimento_da_fatura(fatura date, dia_fechamento int, dia_vencimento int)
returns date
language sql
immutable
set search_path = ''
as $$
  select case when dia_vencimento > dia_fechamento
              then public.dia_no_mes(fatura, dia_vencimento)
              else public.dia_no_mes((fatura + interval '1 month')::date, dia_vencimento)
         end;
$$;

-- =======================================================================================
-- 2) Cobranças PREVISTAS das assinaturas: as que ainda não foram lançadas e cairão antes do limite.
--    Não grava nada; só calcula. Usa as mesmas regras de cobrar_assinaturas (03_faturas.sql).
--    stable = só lê, e dentro de uma mesma consulta dá sempre a mesma resposta.
create or replace function public.cobrancas_previstas(limite timestamptz)
returns table (conta_id uuid, categoria text, valor bigint, data_hora timestamptz, fatura date)
language plpgsql
stable
security invoker
set search_path = ''
as $$
-- As colunas de saída (conta_id, valor...) têm o mesmo nome de colunas das tabelas.
-- Esta linha diz ao PostgreSQL: num nome repetido, entenda a COLUNA da tabela.
-- Por isso o parâmetro aparece como cobrancas_previstas.limite: contas também tem uma coluna "limite".
#variable_conflict use_column
begin
  -- Uma data absurda (ano 9999) geraria milhares de meses; a tela mostra esta frase.
  if cobrancas_previstas.limite > now() + interval '50 years' then
    raise exception 'Escolha uma data mais próxima.';
  end if;

  -- "return query" = devolve as linhas deste select.
  return query
  select a.conta_id, a.categoria, a.valor,
         public.somar_meses(a.inicio, k),
         -- No cartão, a cobrança cai na fatura certa; em conta corrente não há fatura.
         case when c.tipo = 'credito'
              then public.fatura_da_compra(public.somar_meses(a.inicio, k), c.dia_fechamento)
         end
    from public.assinaturas a
    join public.contas c on c.id = a.conta_id and c.user_id = a.user_id
    -- Para cada assinatura, os ciclos depois do último já lançado (ultimo_ciclo) até o mês do limite.
    -- Uma cobrança lançada e depois excluída também não volta aqui, porque ultimo_ciclo não desce.
    cross join lateral generate_series(
      a.ultimo_ciclo + 1,
      ((extract(year from cobrancas_previstas.limite at time zone 'America/Sao_Paulo')
        - extract(year from a.inicio at time zone 'America/Sao_Paulo')) * 12
       + extract(month from cobrancas_previstas.limite at time zone 'America/Sao_Paulo')
       - extract(month from a.inicio at time zone 'America/Sao_Paulo'))::int
    ) as k
   where a.user_id = auth.uid()
     and a.ativa
     and public.somar_meses(a.inicio, k) < cobrancas_previstas.limite;   -- só as que caem antes do limite
end;
$$;

-- =======================================================================================
-- 3) Saldo das contas correntes ANTES do limite.
--    Atenção: a tabela contas tem uma coluna "limite" (o limite do cartão). Por isso o parâmetro é
--    escrito sempre como saldo_ate.limite ("o limite desta função"), nunca só "limite".
--    default now(): chamada sem limite = "Saldo hoje" pelo relógio do BANCO. Se o app mandasse a hora
--    do celular, um relógio adiantado alguns segundos viraria "futuro" e o saldo de hoje descontaria
--    previsões (faturas vencidas, assinaturas) que só valem para datas futuras.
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
  saldo := saldo - (
    select coalesce(sum(p.valor), 0)
      from public.pagamentos_fatura p
     where p.user_id = auth.uid() and p.data_hora < saldo_ate.limite);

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
-- 4) Resumo de um mês: quanto entrou, quanto saiu e o saldo no fim do mês.
--    "mes" = dia 1º do mês (ex.: '2026-12-01'). Conta o mês inteiro, inclusive o que ainda vai
--    acontecer nele. Pagamento de fatura NÃO conta como saiu (as compras já contaram).
create or replace function public.resumo_do_mes(mes date)
returns table (entrou bigint, saiu bigint, saldo_fim bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  -- Os limites do mês na hora de São Paulo: do dia 1º (incluso) ao dia 1º seguinte (fora).
  with limites as (
    select (mes::timestamp at time zone 'America/Sao_Paulo') as inicio,
           ((mes + interval '1 month')::timestamp at time zone 'America/Sao_Paulo') as fim
  )
  select
    -- Entradas do mês (inclusive estornos no cartão).
    (select coalesce(sum(l.valor), 0)
       from public.lancamentos l
      where l.user_id = auth.uid() and l.tipo = 'entrada'
        and l.data_hora >= lim.inicio and l.data_hora < lim.fim)::bigint,
    -- Saídas do mês (cada parcela no seu mês) + cobranças previstas de assinatura no mês.
    ((select coalesce(sum(l.valor), 0)
        from public.lancamentos l
       where l.user_id = auth.uid() and l.tipo = 'saida'
         and l.data_hora >= lim.inicio and l.data_hora < lim.fim)
     + (select coalesce(sum(pr.valor), 0)
          from public.cobrancas_previstas(lim.fim) pr
         where pr.data_hora >= lim.inicio))::bigint,
    public.saldo_ate(lim.fim)
  from limites lim;
$$;

-- =======================================================================================
-- 5) Saídas do mês por categoria (as mesmas do "saiu" acima), da maior para a menor.
--    "Mercado" e "mercado" viram uma categoria só.
create or replace function public.saiu_por_categoria(mes date)
returns table (categoria text, total bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with limites as (
    select (mes::timestamp at time zone 'America/Sao_Paulo') as inicio,
           ((mes + interval '1 month')::timestamp at time zone 'America/Sao_Paulo') as fim
  ), saidas as (
    select l.categoria, l.valor, l.data_hora
      from public.lancamentos l, limites lim
     where l.user_id = auth.uid() and l.tipo = 'saida'
       and l.data_hora >= lim.inicio and l.data_hora < lim.fim
    union all
    select pr.categoria, pr.valor, pr.data_hora
      from limites lim, public.cobrancas_previstas(lim.fim) pr
     where pr.data_hora >= lim.inicio
  )
  -- array_agg(... order by ...)[1] = o nome escrito na saída mais recente do grupo.
  select (array_agg(s.categoria order by s.data_hora desc))[1], sum(s.valor)::bigint
    from saidas s
   group by lower(s.categoria)
   order by 2 desc;
$$;

-- =======================================================================================
-- Permissões: ninguém de fora (anon) executa; quem está logado executa as 5.
-- As internas (1 e 2) também precisam: tudo é "security invoker", então saldo_ate chama
-- cobrancas_previstas com as permissões de quem está logado. Elas só veem os dados dele (RLS).
revoke execute on function public.vencimento_da_fatura(date, int, int), public.cobrancas_previstas(timestamptz),
  public.saldo_ate(timestamptz), public.resumo_do_mes(date), public.saiu_por_categoria(date)
  from public, anon;
grant execute on function public.vencimento_da_fatura(date, int, int), public.cobrancas_previstas(timestamptz),
  public.saldo_ate(timestamptz), public.resumo_do_mes(date), public.saiu_por_categoria(date)
  to authenticated;
