-- 14_categoria_icones_conferencia.sql — confere o 14_categoria_icones.sql. Não altera nada.
-- SQL Editor → cole tudo → "Run". Todas as linhas precisam dizer OK.

with itens as (
  select 1 as ordem, 'RLS ligado em categoria_icones' as item, 'true' as esperado,
         (select relrowsecurity::text from pg_class where oid = 'public.categoria_icones'::regclass) as encontrado
  union all
  select 2, 'anon não acessa categoria_icones', 'false',
         (has_table_privilege('anon', 'public.categoria_icones', 'select')
          or has_table_privilege('anon', 'public.categoria_icones', 'insert'))::text
  union all
  select 3, 'quem está logado lê, cria, altera e apaga', 'true',
         (has_table_privilege('authenticated', 'public.categoria_icones', 'select')
          and has_table_privilege('authenticated', 'public.categoria_icones', 'insert')
          and has_table_privilege('authenticated', 'public.categoria_icones', 'update')
          and has_table_privilege('authenticated', 'public.categoria_icones', 'delete'))::text
  union all
  select 4, 'as 4 políticas existem', '4',
         (select count(*)::text from pg_policies where tablename = 'categoria_icones')
)
select ordem, item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'ERRO' end as resultado
  from itens order by ordem;
