-- 12_avisos_etapa16_conferencia.sql — confere o 12_avisos_etapa16.sql. Não altera nada.
-- SQL Editor → cole tudo → "Run". Todas as linhas precisam dizer OK.

with itens as (
  select 1 as ordem, 'o check aceita os 9 tipos de aviso' as item, '9' as esperado,
         (select count(*)::text from unnest(array['fatura_vence', 'fatura_fechou', 'assinatura_amanha',
            'orcamento', 'saldo_negativo', 'meta', 'ultima_parcela', 'resumo_mes', 'cotacao_parada']) t
           where (select pg_get_constraintdef(oid) from pg_constraint
                   where conname = 'avisos_preferencias_tipo_check') like '%''' || t || '''%') as encontrado
  union all
  select 2, 'o robô lê orçamentos, metas e a visão de metas', 'true',
         (has_table_privilege('service_role', 'public.orcamentos', 'select')
          and has_table_privilege('service_role', 'public.metas', 'select')
          and has_table_privilege('service_role', 'public.metas_resumo', 'select')
          and has_function_privilege('service_role', 'public.guardado_da_meta(uuid)', 'execute')
          and has_function_privilege('service_role', 'public.meses_ate(date, date)', 'execute'))::text
  union all
  select 3, 'só o robô executa saldo_do_usuario', 'true',
         (has_function_privilege('service_role', 'public.saldo_do_usuario(uuid, timestamptz)', 'execute')
          and not has_function_privilege('anon', 'public.saldo_do_usuario(uuid, timestamptz)', 'execute')
          and not has_function_privilege('authenticated', 'public.saldo_do_usuario(uuid, timestamptz)', 'execute'))::text
  union all
  select 4, 'saldo_do_usuario devolve um número para a sua conta', 'true',
         coalesce((select (public.saldo_do_usuario(u.id, now()) is not null)::text
                     from auth.users u order by u.created_at limit 1), 'sem usuário') as encontrado
)
select ordem, item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'ERRO' end as resultado
  from itens
 order by ordem;
