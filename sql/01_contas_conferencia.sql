-- 01_contas_conferencia.sql — confere se o 01_contas.sql ficou certo. Não altera nada.
--
-- Como usar: no SQL Editor, cole tudo e clique em "Run". O Supabase mostra só o resultado
-- da ÚLTIMA consulta, então a conferência inteira vira uma tabela só, com uma linha por item:
-- "esperado" e "encontrado" precisam ser iguais em todas.

-- WITH ... AS (...): dá nome a uma consulta para usar logo abaixo (como uma variável).
with itens as (
  -- 1) RLS ligado? relrowsecurity vem do catálogo do Postgres (pg_class = lista de tabelas).
  select 1 as ordem, 'RLS ligado' as item, 'true' as esperado,
         (select relrowsecurity::text from pg_class where oid = 'public.contas'::regclass) as encontrado
  union all
  -- 2) Quantas políticas a tabela tem (pg_policies = lista de políticas).
  select 2, 'políticas', '4',
         (select count(*)::text from pg_policies where schemaname = 'public' and tablename = 'contas')
  union all
  -- 3) Permissões de quem fez login: exatamente SELECT, INSERT, UPDATE e DELETE, nada além.
  -- string_agg junta os nomes num texto só, em ordem alfabética.
  select 3, 'permissões authenticated', 'DELETE, INSERT, SELECT, UPDATE',
         (select string_agg(privilege_type, ', ' order by privilege_type)
            from information_schema.role_table_grants
           where table_schema = 'public' and table_name = 'contas' and grantee = 'authenticated')
  union all
  -- 4) Permissões de quem NÃO fez login (deve ser nenhuma).
  select 4, 'permissões anon', '0',
         (select count(*)::text from information_schema.role_table_grants
           where table_schema = 'public' and table_name = 'contas' and grantee = 'anon')
  union all
  -- 5) A regra de coerência existe? (cartão sem os 4 dígitos tem que ser recusado)
  select 5, 'regra conta x cartão', '1',
         (select count(*)::text from pg_constraint where conname = 'contas_campos_por_tipo')
)
-- order by = ordena as linhas do resultado.
select item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'CONFERIR' end as resultado
from itens
order by ordem;
