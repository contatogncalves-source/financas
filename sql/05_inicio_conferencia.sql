-- 05_inicio_conferencia.sql — confere o 05_inicio.sql. Não altera nada.
-- SQL Editor → cole tudo → "Run". Todas as linhas precisam dizer OK.
--
-- Os saldos em si dependem de quem está logado (auth.uid()), que o SQL Editor não tem;
-- por isso eles são conferidos na tela, com dados de teste. Aqui ficam a estrutura,
-- a segurança e os cálculos de data com casos fixos.

with itens as (
  -- ---------- estrutura e segurança ----------
  select 1 as ordem, 'as 5 funções existem e rodam como quem chama (security invoker)' as item,
         '5' as esperado,
         (select count(*)::text from pg_proc
           where pronamespace = 'public'::regnamespace and not prosecdef
             and proname in ('vencimento_da_fatura', 'cobrancas_previstas', 'saldo_ate',
                             'resumo_do_mes', 'saiu_por_categoria')) as encontrado
  union all
  select 2, 'anon não executa nenhuma', 'false',
         (has_function_privilege('anon', 'public.vencimento_da_fatura(date, int, int)', 'execute')
          or has_function_privilege('anon', 'public.cobrancas_previstas(timestamptz)', 'execute')
          or has_function_privilege('anon', 'public.saldo_ate(timestamptz)', 'execute')
          or has_function_privilege('anon', 'public.resumo_do_mes(date)', 'execute')
          or has_function_privilege('anon', 'public.saiu_por_categoria(date)', 'execute'))::text
  union all
  select 3, 'quem está logado executa as 5', 'true',
         (has_function_privilege('authenticated', 'public.vencimento_da_fatura(date, int, int)', 'execute')
          and has_function_privilege('authenticated', 'public.cobrancas_previstas(timestamptz)', 'execute')
          and has_function_privilege('authenticated', 'public.saldo_ate(timestamptz)', 'execute')
          and has_function_privilege('authenticated', 'public.resumo_do_mes(date)', 'execute')
          and has_function_privilege('authenticated', 'public.saiu_por_categoria(date)', 'execute'))::text
  -- ---------- vencimento da fatura ----------
  union all
  select 4, 'fecha 5, vence 12: mesmo mês', '2026-11-12',
         public.vencimento_da_fatura('2026-11-01', 5, 12)::text
  union all
  select 5, 'fecha 28, vence 5: mês seguinte', '2026-12-05',
         public.vencimento_da_fatura('2026-11-01', 28, 5)::text
  union all
  select 6, 'fecha 31, vence 31 em fevereiro: vence em março', '2027-03-31',
         public.vencimento_da_fatura('2027-02-01', 31, 31)::text
  union all
  select 7, 'vencimento igual ao da visão "faturas" em todas as faturas', '0',
         (select count(*)::text
            from public.faturas f
            join public.contas c on c.id = f.cartao_id
           where public.vencimento_da_fatura(f.fatura, c.dia_fechamento, c.dia_vencimento) <> f.vencimento)
  -- ---------- limites do mês (hora de São Paulo) ----------
  union all
  select 8, 'dezembro começa às 03:00 UTC do dia 1º', '2026-12-01 03:00:00+00',
         to_char(('2026-12-01'::date::timestamp at time zone 'America/Sao_Paulo') at time zone 'UTC',
                 'YYYY-MM-DD HH24:MI:SS') || '+00'
  union all
  select 9, 'dezembro termina às 03:00 UTC de 1º/01', '2027-01-01 03:00:00+00',
         to_char((('2026-12-01'::date + interval '1 month')::timestamp at time zone 'America/Sao_Paulo') at time zone 'UTC',
                 'YYYY-MM-DD HH24:MI:SS') || '+00'
  -- ---------- as funções rodam de verdade ----------
  -- No SQL Editor ninguém está logado (auth.uid() vazio), então nada é somado: tudo dá zero.
  -- O que importa é rodar sem erro, inclusive o caminho das previsões (limite no futuro).
  union all
  select 10, 'saldo_ate com limite no futuro roda', '0',
         public.saldo_ate(now() + interval '1 year')::text
  union all
  select 13, 'saldo_ate sem limite (Saldo hoje) roda', '0',
         public.saldo_ate()::text
  union all
  select 11, 'resumo_do_mes roda', '(0,0,0)',
         (select r::text from public.resumo_do_mes('2026-12-01') r)
  union all
  select 12, 'saiu_por_categoria roda', '0',
         (select count(*)::text from public.saiu_por_categoria('2026-12-01'))
)
select item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'CONFERIR' end as resultado
from itens
order by ordem;
