-- 11_notificacoes_conferencia.sql — confere o 11_notificacoes.sql. Não altera nada.
-- SQL Editor → cole tudo → "Run". Todas as linhas precisam dizer OK.

with itens as (
  select 1 as ordem, 'RLS ligado nas 3 tabelas' as item, '3' as esperado,
         (select count(*)::text from pg_class
           where oid in ('public.dispositivos_push'::regclass, 'public.avisos_preferencias'::regclass,
                         'public.avisos_enviados'::regclass) and relrowsecurity) as encontrado
  union all
  select 2, 'anon não acessa nenhuma das 3', 'false',
         (has_table_privilege('anon', 'public.dispositivos_push', 'select')
          or has_table_privilege('anon', 'public.avisos_preferencias', 'select')
          or has_table_privilege('anon', 'public.avisos_enviados', 'select'))::text
  union all
  select 3, 'o app (logado) não lê avisos_enviados', 'false',
         has_table_privilege('authenticated', 'public.avisos_enviados', 'select')::text
  union all
  select 4, 'o app cadastra e apaga aparelhos e liga/desliga avisos', 'true',
         (has_table_privilege('authenticated', 'public.dispositivos_push', 'insert')
          and has_table_privilege('authenticated', 'public.dispositivos_push', 'delete')
          and has_table_privilege('authenticated', 'public.avisos_preferencias', 'insert')
          and has_table_privilege('authenticated', 'public.avisos_preferencias', 'update'))::text
  union all
  select 5, 'as 7 políticas existem', '7',
         (select count(*)::text from pg_policies
           where tablename in ('dispositivos_push', 'avisos_preferencias'))
  union all
  select 6, 'o robô lê faturas, assinaturas e aparelhos e anota o enviado', 'true',
         (has_table_privilege('service_role', 'public.faturas', 'select')
          and has_table_privilege('service_role', 'public.lancamentos', 'select')
          and has_table_privilege('service_role', 'public.assinaturas', 'select')
          and has_table_privilege('service_role', 'public.dispositivos_push', 'select')
          and has_table_privilege('service_role', 'public.avisos_enviados', 'insert')
          and has_function_privilege('service_role', 'public.somar_meses(timestamptz, int)', 'execute')
          and has_function_privilege('service_role', 'public.dia_no_mes(date, int)', 'execute'))::text
)
select ordem, item, esperado, encontrado,
       case when esperado = encontrado then 'OK' else 'ERRO' end as resultado
  from itens
 order by ordem;
