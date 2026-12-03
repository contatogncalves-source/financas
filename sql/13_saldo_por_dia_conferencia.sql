-- 13_saldo_por_dia_conferencia.sql — confere o 13_saldo_por_dia.sql. Não altera nada.
-- SQL Editor → cole tudo → "Run". Todas as linhas precisam dizer OK.
-- (No SQL Editor ninguém está logado, então os saldos valem 0: aqui se confere a estrutura e a segurança;
-- os valores de verdade são conferidos na tela do Início.)

with itens as (
  select 1 as ordem, 'a função existe e devolve um dia por dia do mês (31 em dezembro)' as item, '31' as esperado,
         (select count(*)::text from public.saldo_por_dia('2026-12-01')) as encontrado
  union all
  select 2, 'fevereiro de 2027 tem 28 dias', '28',
         (select count(*)::text from public.saldo_por_dia('2027-02-01'))
  union all
  select 3, 'o primeiro e o último dia são 01/12 e 31/12', '2026-12-01 2026-12-31',
         (select min(dia)::text || ' ' || max(dia)::text from public.saldo_por_dia('2026-12-01'))
  union all
  select 4, 'quem está logado executa; anon não', 'true false',
         has_function_privilege('authenticated', 'public.saldo_por_dia(date)', 'execute')::text || ' '
         || has_function_privilege('anon', 'public.saldo_por_dia(date)', 'execute')::text
)
select ordem, item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'ERRO' end as resultado
  from itens
 order by ordem;
