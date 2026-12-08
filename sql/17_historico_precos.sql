-- 17_historico_precos.sql — fechamento diário dos ativos, para o minigráfico da carteira (etapa 64).
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 07_cotacoes.sql. O fim do arquivo já é a conferência: as linhas precisam dizer OK.
--
-- Quem escreve: só o ROBÔ (chave secreta; precisa do grant abaixo, o RLS ele já ignora), a cada rodada da rotina frequente:
-- ele busca os últimos ~30 dias de ações e FIIs e grava um preço por dia (o mesmo dia é sobrescrito).
-- O app só lê.

create table if not exists public.precos_historico (
  -- on delete cascade: excluir o ativo apaga o histórico dele junto
  ativo_id uuid not null references public.ativos (id) on delete cascade,
  dia date not null,
  preco numeric(24, 8) not null check (preco > 0),
  primary key (ativo_id, dia)
);

alter table public.precos_historico enable row level security;
-- Só lê o histórico de ativo SEU (igual à tabela precos).
drop policy if exists "historico: ver os meus" on public.precos_historico;
create policy "historico: ver os meus" on public.precos_historico
  for select to authenticated
  using (exists (select 1 from public.ativos a where a.id = ativo_id and a.user_id = auth.uid()));

revoke all on public.precos_historico from anon, authenticated;
grant select on public.precos_historico to authenticated;
-- O robô entra como "service_role": passa por cima do RLS, mas não de um grant que não existe (igual ao 07c).
grant select, insert, update on public.precos_historico to service_role;

-- Conferência (não altera nada): as linhas precisam dizer OK.
select 'tabela precos_historico' as item,
       case when to_regclass('public.precos_historico') is not null then 'OK' else 'ERRO' end as resultado
union all
select 'app só lê (sem escrita)',
       case when has_table_privilege('authenticated', 'public.precos_historico', 'select')
             and not has_table_privilege('authenticated', 'public.precos_historico', 'insert')
            then 'OK' else 'ERRO' end
union all
select 'robô grava o histórico',
       case when has_table_privilege('service_role', 'public.precos_historico', 'insert')
             and has_table_privilege('service_role', 'public.precos_historico', 'update')
            then 'OK' else 'ERRO' end;
