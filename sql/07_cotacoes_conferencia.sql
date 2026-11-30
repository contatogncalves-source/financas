-- 07_cotacoes_conferencia.sql — confere o 07_cotacoes.sql. Não altera nada.
-- SQL Editor → cole tudo → "Run". Todas as linhas precisam dizer OK.

with itens as (
  select 1 as ordem, 'RLS ligado nas 5 tabelas' as item, '5' as esperado,
         (select count(*)::text from pg_class
           where relrowsecurity and oid in ('public.ativos'::regclass, 'public.precos'::regclass,
             'public.indicadores'::regclass, 'public.titulos_tesouro'::regclass, 'public.robo_execucoes'::regclass)) as encontrado
  union all
  select 2, 'anon não lê nenhuma tabela nem a visão', 'false',
         (has_table_privilege('anon', 'public.ativos', 'select')
          or has_table_privilege('anon', 'public.precos', 'select')
          or has_table_privilege('anon', 'public.indicadores', 'select')
          or has_table_privilege('anon', 'public.titulos_tesouro', 'select')
          or has_table_privilege('anon', 'public.robo_execucoes', 'select')
          or has_table_privilege('anon', 'public.ativos_com_preco', 'select'))::text
  union all
  select 3, 'o app não grava nas tabelas do robô', 'false',
         (has_table_privilege('authenticated', 'public.precos', 'insert')
          or has_table_privilege('authenticated', 'public.precos', 'update')
          or has_table_privilege('authenticated', 'public.indicadores', 'insert')
          or has_table_privilege('authenticated', 'public.titulos_tesouro', 'insert')
          or has_table_privilege('authenticated', 'public.robo_execucoes', 'insert'))::text
  union all
  select 4, 'o app não grava a coluna "erro" do ativo', 'false',
         (has_column_privilege('authenticated', 'public.ativos', 'erro', 'insert')
          or has_column_privilege('authenticated', 'public.ativos', 'erro', 'update'))::text
  union all
  select 5, 'o app não troca o código de um ativo', 'false',
         has_column_privilege('authenticated', 'public.ativos', 'codigo', 'update')::text
  union all
  select 6, 'o app cria ativo com tipo, código e nome', 'true',
         (has_column_privilege('authenticated', 'public.ativos', 'tipo', 'insert')
          and has_column_privilege('authenticated', 'public.ativos', 'codigo', 'insert')
          and has_column_privilege('authenticated', 'public.ativos', 'nome', 'insert'))::text
  union all
  select 7, 'o app lê as tabelas do robô e a visão', 'true',
         (has_table_privilege('authenticated', 'public.precos', 'select')
          and has_table_privilege('authenticated', 'public.indicadores', 'select')
          and has_table_privilege('authenticated', 'public.ativos_com_preco', 'select'))::text
  union all
  select 8, 'a visão ativos_com_preco roda', 'ok',
         (select case when count(*) >= 0 then 'ok' end from public.ativos_com_preco)
)
select item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'CONFERIR' end as resultado
from itens
order by ordem;
