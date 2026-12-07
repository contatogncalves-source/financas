-- 16_excluir_assinatura.sql — excluir uma assinatura DESATIVADA (etapa 57).
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 03_faturas.sql. O fim do arquivo já é a conferência: as linhas precisam dizer OK.
--
-- O que muda: ao excluir uma assinatura, as cobranças que ela já lançou NÃO somem: viram transações comuns
-- (assinatura_id e ciclo ficam vazios, juntos, como a regra da tabela exige). Só dá para excluir desativada.

create or replace function public.preparar_exclusao_de_assinatura()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.ativa then
    raise exception 'Desative a assinatura antes de excluir.';
  end if;
  -- Sem isto, a chave "on delete restrict" recusaria a exclusão de quem já teve cobranças.
  update public.transacoes t set assinatura_id = null, ciclo = null where t.assinatura_id = old.id;
  return old;
end;
$$;

drop trigger if exists assinaturas_antes_de_excluir on public.assinaturas;
create trigger assinaturas_antes_de_excluir
  before delete on public.assinaturas
  for each row execute function public.preparar_exclusao_de_assinatura();

revoke execute on function public.preparar_exclusao_de_assinatura() from public, anon;

-- Conferência (não altera nada): a linha precisa dizer OK.
select 'gatilho de exclusão de assinatura' as item,
       case when exists (select 1 from pg_trigger where tgname = 'assinaturas_antes_de_excluir')
            then 'OK' else 'ERRO' end as resultado;
