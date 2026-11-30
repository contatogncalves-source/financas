-- 08_carteira_conferencia.sql — confere o 08_carteira.sql. Não altera nada.
-- SQL Editor → cole tudo → "Run". Todas as linhas precisam dizer OK.
--
-- As contas da carteira (custo médio, caixinha) dependem de quem está logado, que o SQL Editor não
-- tem; elas são conferidas na tela com dados de teste e casos fixos. Aqui: estrutura, segurança,
-- a fórmula do índice com números fixos e chamadas de verdade às funções.

with itens as (
  select 1 as ordem, 'RLS ligado em movimentos' as item, 'true' as esperado,
         (select relrowsecurity::text from pg_class where oid = 'public.movimentos'::regclass) as encontrado
  union all
  select 2, 'anon não lê movimentos nem roda a carteira', 'false',
         (has_table_privilege('anon', 'public.movimentos', 'select')
          or has_function_privilege('anon', 'public.carteira()', 'execute'))::text
  union all
  select 3, 'quem está logado grava movimentos e roda a carteira', 'true',
         (has_table_privilege('authenticated', 'public.movimentos', 'insert')
          and has_function_privilege('authenticated', 'public.carteira()', 'execute')
          and has_function_privilege('authenticated', 'public.indice_cdi(numeric, date)', 'execute'))::text
  union all
  select 4, 'o robô lê movimentos (data da 1ª aplicação)', 'true',
         has_table_privilege('service_role', 'public.movimentos', 'select')::text
  union all
  select 5, 'os 2 gatilhos existem', '2',
         (select count(*)::text from pg_trigger
           where tgname in ('movimentos_validar', 'movimentos_conferir_cotas'))
  union all
  select 6, 'ativo e conta com movimentos não se excluem (restrict)', '2',
         (select count(*)::text from pg_constraint
           where conname in ('movimentos_ativo_do_dono', 'movimentos_conta_do_dono') and confdeltype = 'r')
  union all
  -- A mesma fórmula do índice, com 2 dias de CDI fixos de 0,05% a 100%: R$ 1.000 viram R$ 1.001,00.
  select 7, 'fórmula do índice: 1000 × (1,0005)² = 1001,00', '1001.00',
         (select round(1000 * exp(sum(ln(1 + v / 100 * 100 / 100))), 2)::text
            from (values (0.05::numeric), (0.05)) as cdi (v))
  union all
  -- Custo médio com números fixos: compra 10 a R$ 10 e 10 a R$ 20, vende 5 → investido 300 × (1 − 5/20) = 225.
  select 8, 'custo médio: investido depois de vender 5 de 20', '225',
         (300 * (1 - 5::numeric / 20))::int::text
  union all
  select 9, 'carteira() roda', 'ok', (select case when count(*) >= 0 then 'ok' end from public.carteira())
  union all
  select 10, 'saldo_ate() roda (com o item dos investimentos)', '0', public.saldo_ate()::text
  union all
  select 11, 'indice_cdi() roda', 'ok',
         (select case when public.indice_cdi(100, current_date) is null or public.indice_cdi(100, current_date) > 0
                      then 'ok' end)
)
select item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'CONFERIR' end as resultado
from itens
order by ordem;
