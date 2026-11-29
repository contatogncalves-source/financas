-- 02_transacoes_conferencia.sql — confere o 02_transacoes.sql. Não altera nada.
-- SQL Editor → cole tudo → "Run". Todas as linhas precisam dizer OK.

with itens as (
  select 1 as ordem, 'RLS ligado' as item, 'true' as esperado,
         (select relrowsecurity::text from pg_class where oid = 'public.transacoes'::regclass) as encontrado
  union all
  select 2, 'políticas', '4',
         (select count(*)::text from pg_policies where schemaname = 'public' and tablename = 'transacoes')
  union all
  -- string_agg junta os nomes das permissões em ordem; coalesce troca "nada" (null) pela palavra 'nenhuma'.
  select 3, 'permissões authenticated', 'DELETE, INSERT, SELECT, UPDATE',
         (select coalesce(string_agg(privilege_type, ', ' order by privilege_type), 'nenhuma')
            from information_schema.role_table_grants
           where table_schema = 'public' and table_name = 'transacoes' and grantee = 'authenticated')
  union all
  select 4, 'permissões anon', 'nenhuma',
         (select coalesce(string_agg(privilege_type, ', ' order by privilege_type), 'nenhuma')
            from information_schema.role_table_grants
           where table_schema = 'public' and table_name = 'transacoes' and grantee = 'anon')
  union all
  -- confdeltype 'r' = "restrict": apagar a conta é recusado se houver transações.
  select 5, 'transação só aponta para conta sua (e trava exclusão)', 'r',
         (select confdeltype::text from pg_constraint where conname = 'transacoes_conta_do_dono')
  union all
  select 6, 'etiqueta (id, dono) em contas', '1',
         (select count(*)::text from pg_constraint where conname = 'contas_id_dono')
  union all
  select 7, 'trava de troca de tipo', '1',
         (select count(*)::text from pg_trigger where tgname = 'contas_tipo_fixo')
)
select item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'CONFERIR' end as resultado
from itens
order by ordem;
