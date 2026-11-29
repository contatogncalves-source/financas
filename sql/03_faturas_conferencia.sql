-- 03_faturas_conferencia.sql — confere o 03_faturas.sql. Não altera nada.
-- SQL Editor → cole tudo → "Run". Todas as linhas precisam dizer OK.
--
-- A segunda metade testa as funções de calendário com casos fixos: é o "teste automático" do SQL.

with itens as (
  -- ---------- estrutura e segurança ----------
  select 1 as ordem, 'RLS ligado em assinaturas' as item, 'true' as esperado,
         (select relrowsecurity::text from pg_class where oid = 'public.assinaturas'::regclass) as encontrado
  union all
  select 2, 'RLS ligado em pagamentos_fatura', 'true',
         (select relrowsecurity::text from pg_class where oid = 'public.pagamentos_fatura'::regclass)
  union all
  select 3, 'políticas (4 + 4)', '8',
         (select count(*)::text from pg_policies
           where schemaname = 'public' and tablename in ('assinaturas', 'pagamentos_fatura'))
  union all
  select 4, 'permissões authenticated nas 2 tabelas', 'DELETE, DELETE, INSERT, INSERT, SELECT, SELECT, UPDATE, UPDATE',
         (select coalesce(string_agg(privilege_type, ', ' order by privilege_type), 'nenhuma')
            from information_schema.role_table_grants
           where table_schema = 'public' and table_name in ('assinaturas', 'pagamentos_fatura')
             and grantee = 'authenticated')
  union all
  select 5, 'permissões authenticated nas 3 visões', 'SELECT, SELECT, SELECT',
         (select coalesce(string_agg(privilege_type, ', ' order by privilege_type), 'nenhuma')
            from information_schema.role_table_grants
           where table_schema = 'public' and table_name in ('lancamentos', 'faturas', 'categorias_usadas')
             and grantee = 'authenticated')
  union all
  select 6, 'permissões anon (2 tabelas + 3 visões)', 'nenhuma',
         (select coalesce(string_agg(privilege_type, ', ' order by privilege_type), 'nenhuma')
            from information_schema.role_table_grants
           where table_schema = 'public'
             and table_name in ('assinaturas', 'pagamentos_fatura', 'lancamentos', 'faturas', 'categorias_usadas')
             and grantee = 'anon')
  union all
  -- reloptions guarda as opções da visão; sem security_invoker ela ignoraria o RLS.
  select 7, 'visões respeitam o RLS (security_invoker)', '3',
         (select count(*)::text from pg_class
           where oid in ('public.lancamentos'::regclass, 'public.faturas'::regclass, 'public.categorias_usadas'::regclass)
             -- unnest abre a lista de opções em linhas; o Postgres pode guardar "on" ou "true"
             and exists (select 1 from unnest(reloptions) o where o in ('security_invoker=on', 'security_invoker=true')))
  union all
  select 8, 'anon não chama cobrar_assinaturas', 'false',
         has_function_privilege('anon', 'public.cobrar_assinaturas()', 'execute')::text
  union all
  select 9, 'logado chama cobrar_assinaturas', 'true',
         has_function_privilege('authenticated', 'public.cobrar_assinaturas()', 'execute')::text
  union all
  select 10, 'gatilhos (fatura e assinatura sem volta)', '2',
         (select count(*)::text from pg_trigger where tgname in ('transacoes_fatura', 'assinaturas_sem_volta'))
  union all
  select 11, 'regras novas em transações', '5',
         (select count(*)::text from pg_constraint
           where conname in ('transacoes_parcelas_validas', 'transacoes_valor_cobre_parcelas',
                             'transacoes_ciclo_junto', 'transacoes_ciclo_unico', 'transacoes_assinatura_do_dono'))
  union all
  select 12, 'compras de cartão sem fatura', '0',
         (select count(*)::text from public.transacoes t join public.contas c on c.id = t.conta_id
           where c.tipo = 'credito' and t.fatura is null)

  -- ---------- cálculos com casos fixos ----------
  union all
  select 20, 'fevereiro não tem dia 31', '2027-02-28', public.dia_no_mes('2027-02-01', 31)::text
  union all
  select 21, 'ano bissexto', '2028-02-29', public.dia_no_mes('2028-02-01', 31)::text
  union all
  select 22, 'dia que existe fica igual', '2026-11-10', public.dia_no_mes('2026-11-01', 10)::text
  union all
  select 23, 'parcela de 31/01 23:30 cai em 28/02 23:30', '2027-02-28 23:30:00',
         (public.somar_meses('2027-01-31 23:30-03', 1) at time zone 'America/Sao_Paulo')::text
  union all
  select 24, 'e volta para 31/03 23:30', '2027-03-31 23:30:00',
         (public.somar_meses('2027-01-31 23:30-03', 2) at time zone 'America/Sao_Paulo')::text
  union all
  select 25, 'compra no dia do fechamento (23:59) entra no mês', '2026-11-01',
         public.fatura_da_compra('2026-11-10 23:59-03', 10)::text
  union all
  select 26, 'compra no dia seguinte (00:00) vai para o próximo', '2026-12-01',
         public.fatura_da_compra('2026-11-11 00:00-03', 10)::text
  union all
  select 27, 'fechamento 31 em fevereiro', '2027-02-01',
         public.fatura_da_compra('2027-02-28 12:00-03', 31)::text
  union all
  select 28, 'virada do ano', '2027-01-01',
         public.fatura_da_compra('2026-12-31 22:00-03', 10)::text
  union all
  -- A mesma fórmula da visão "lancamentos", aplicada a R$ 100,00 em 3x.
  select 29, 'R$ 100,00 em 3x', '3334,3333,3333',
         (select string_agg((case when p = 1 then 10000 - 2 * (10000 / 3) else 10000 / 3 end)::text, ',' order by p)
            from generate_series(1, 3) p)
)
select item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'CONFERIR' end as resultado
from itens
order by ordem;
