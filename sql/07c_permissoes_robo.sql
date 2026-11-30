-- 07c_permissoes_robo.sql — as permissões do robô de cotações (o papel "service_role").
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 07_cotacoes.sql e do 07b_cdb.sql. O fim do arquivo já é a conferência.
--
-- Por quê: a chave secreta do robô entra como "service_role", que passa por cima do RLS, mas não
-- de uma permissão (grant) que não existe. Neste projeto as tabelas só dão permissões explícitas
-- (desde a etapa 1, só para quem está logado no app). Na 1ª execução real o robô recebeu
-- "permission denied for table ativos" (42501). Aqui ele ganha exatamente o que usa, nada mais.

-- Ler os ativos e gravar só a coluna "erro" (o resto do ativo é do app).
grant select on public.ativos to service_role;
grant update (erro) on public.ativos to service_role;

-- "Upsert" (inserir ou atualizar) dos preços, indicadores e execuções.
grant select, insert, update on public.precos, public.indicadores, public.robo_execucoes to service_role;

-- Lista do Tesouro: o robô também apaga os títulos que venceram.
grant select, insert, update, delete on public.titulos_tesouro to service_role;

-- Conferência (não altera nada): as 3 linhas precisam dizer OK.
select 'robô lê os ativos e grava só o erro' as item,
       case when has_table_privilege('service_role', 'public.ativos', 'select')
             and has_column_privilege('service_role', 'public.ativos', 'erro', 'update')
             and not has_column_privilege('service_role', 'public.ativos', 'codigo', 'update')
            then 'OK' else 'CONFERIR' end as resultado
union all
select 'robô grava preços, indicadores e execuções',
       case when has_table_privilege('service_role', 'public.precos', 'insert')
             and has_table_privilege('service_role', 'public.precos', 'update')
             and has_table_privilege('service_role', 'public.indicadores', 'insert')
             and has_table_privilege('service_role', 'public.robo_execucoes', 'update')
            then 'OK' else 'CONFERIR' end
union all
select 'robô atualiza a lista do Tesouro',
       case when has_table_privilege('service_role', 'public.titulos_tesouro', 'delete')
            then 'OK' else 'CONFERIR' end;
