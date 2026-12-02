-- 12_avisos_etapa16.sql — os avisos 4 a 9: novos tipos no liga/desliga, leituras do robô e o saldo previsto.
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 11_notificacoes.sql. Depois rode o 12_avisos_etapa16_conferencia.sql.

-- =======================================================================================
-- 1) Os 9 tipos de aviso (o "check" da etapa 15 só conhecia 3)
-- =======================================================================================
alter table public.avisos_preferencias drop constraint if exists avisos_preferencias_tipo_check;
alter table public.avisos_preferencias add constraint avisos_preferencias_tipo_check
  check (tipo in ('fatura_vence', 'fatura_fechou', 'assinatura_amanha',
                  'orcamento', 'saldo_negativo', 'meta', 'ultima_parcela', 'resumo_mes', 'cotacao_parada'));

-- =======================================================================================
-- 2) O que o robô passa a ler (o service_role passa por cima do RLS, mas precisa do grant)
-- =======================================================================================
-- Orçamentos e metas (a visão metas_resumo chama as duas funções, e lê as transações, que já são dele).
grant select on public.orcamentos, public.metas, public.metas_resumo to service_role;
grant execute on function public.guardado_da_meta(uuid), public.meses_ate(date, date) to service_role;
-- robo_execucoes (a rotina de cotações) já é lida pelo robô desde o 07c.

-- =======================================================================================
-- 3) Saldo previsto de uma pessoa (para o aviso "saldo pode ficar negativo")
--    saldo_ate() calcula o saldo de QUEM ESTÁ LOGADO (usa auth.uid()). O robô não está logado: ele
--    entra com a chave secreta. Esta função informa de quem é o saldo (set_config no lugar do login,
--    vale só dentro da chamada) e repete a mesma conta do Início. Só o robô pode executá-la.
--    O parâmetro se chama "ate" (e não "limite") porque a tabela contas tem uma coluna "limite".
-- =======================================================================================
create or replace function public.saldo_do_usuario(usuario uuid, ate timestamptz)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('request.jwt.claim.sub', usuario::text, true);
  return public.saldo_ate(ate);
end;
$$;

revoke execute on function public.saldo_do_usuario(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.saldo_do_usuario(uuid, timestamptz) to service_role;
