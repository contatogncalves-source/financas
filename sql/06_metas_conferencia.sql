-- 06_metas_conferencia.sql — confere o 06_metas.sql. Não altera nada.
-- SQL Editor → cole tudo → "Run". Todas as linhas precisam dizer OK.
--
-- Os valores de cada meta dependem de quem está logado (o SQL Editor não está), então eles são
-- conferidos na tela com dados de teste. Aqui: estrutura, segurança, contas com casos fixos e
-- chamadas de verdade às funções e à visão (para pegar erro que só aparece ao rodar).

with itens as (
  -- ---------- estrutura e segurança ----------
  select 1 as ordem, 'RLS ligado em metas' as item, 'true' as esperado,
         (select relrowsecurity::text from pg_class where oid = 'public.metas'::regclass) as encontrado
  union all
  select 2, 'anon não lê metas nem metas_resumo', 'false',
         (has_table_privilege('anon', 'public.metas', 'select')
          or has_table_privilege('anon', 'public.metas_resumo', 'select'))::text
  union all
  select 3, 'quem está logado lê metas_resumo', 'true',
         has_table_privilege('authenticated', 'public.metas_resumo', 'select')::text
  union all
  select 4, 'regra "Meta" reservada e ligação com o dono existem', '2',
         (select count(*)::text from pg_constraint
           where conname in ('transacoes_meta_reservada', 'transacoes_meta_do_dono'))
  union all
  select 5, 'os 4 gatilhos existem', '4',
         (select count(*)::text from pg_trigger
           where tgname in ('transacoes_trava_meta', 'transacoes_confere_meta',
                            'metas_conclusao', 'metas_sem_dinheiro_para_excluir'))
  union all
  select 6, 'anon não executa as funções de conta', 'false',
         (has_function_privilege('anon', 'public.guardado_da_meta(uuid)', 'execute')
          or has_function_privilege('anon', 'public.meses_ate(date, date)', 'execute'))::text
  -- ---------- meses até o prazo ----------
  union all
  select 7, 'prazo neste mês = 1', '1', public.meses_ate('2026-11-30', '2026-11-29')::text
  union all
  select 8, 'prazo no mês seguinte = 2', '2', public.meses_ate('2026-12-01', '2026-11-29')::text
  union all
  select 9, 'prazo em junho de 2027 = 8', '8', public.meses_ate('2027-06-15', '2026-11-29')::text
  union all
  select 10, 'prazo no mês passado = 0', '0', public.meses_ate('2026-10-31', '2026-11-29')::text
  union all
  select 11, 'R$ 10,00 em 3 meses = R$ 3,34 (para cima)', '334',
         ceil(1000::numeric / 3)::bigint::text
  -- ---------- as funções e a visão rodam de verdade ----------
  union all
  select 12, 'guardado de uma meta que não existe = 0', '0',
         public.guardado_da_meta(gen_random_uuid())::text
  union all
  select 13, 'metas_resumo roda', 'ok',
         (select case when count(*) >= 0 then 'ok' end from public.metas_resumo)
)
select item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'CONFERIR' end as resultado
from itens
order by ordem;
