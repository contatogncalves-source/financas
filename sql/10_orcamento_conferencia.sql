-- 10_orcamento_conferencia.sql — confere o 10_orcamento.sql. Não altera nada.
-- SQL Editor → cole tudo → "Run". Todas as linhas precisam dizer OK.

with itens as (
  select 1 as ordem, 'RLS ligado em orcamentos' as item, 'true' as esperado,
         (select relrowsecurity::text from pg_class where oid = 'public.orcamentos'::regclass) as encontrado
  union all
  select 2, 'anon não acessa orcamentos', 'false',
         (has_table_privilege('anon', 'public.orcamentos', 'select')
          or has_table_privilege('anon', 'public.orcamentos', 'insert'))::text
  union all
  select 3, 'quem está logado lê, cria, altera e apaga', 'true',
         (has_table_privilege('authenticated', 'public.orcamentos', 'select')
          and has_table_privilege('authenticated', 'public.orcamentos', 'insert')
          and has_table_privilege('authenticated', 'public.orcamentos', 'update')
          and has_table_privilege('authenticated', 'public.orcamentos', 'delete'))::text
  union all
  select 4, 'as 4 políticas existem', '4',
         (select count(*)::text from pg_policies where tablename = 'orcamentos')
  union all
  select 5, 'os 2 índices únicos existem', '2',
         (select count(*)::text from pg_indexes
           where tablename = 'orcamentos' and indexname in ('orcamentos_fixo_unico', 'orcamentos_mes_unico'))
)
select ordem, item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'ERRO' end as resultado
  from itens
 order by ordem;
