-- 04_fatura_fixa.sql — a fatura de uma compra só muda quando muda a DATA ou o CARTÃO dela.
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 03_faturas.sql.
--
-- O problema que isto corrige: o app, ao salvar uma edição, manda todas as colunas (título,
-- valor...), e o gatilho da fatura recalculava a fatura com o dia de fechamento ATUAL do cartão.
-- Se o Gustavo tivesse mudado o fechamento do cartão, corrigir só o título de uma compra antiga
-- a mudava de fatura (e uma fatura já paga ficava com "crédito", a vizinha com "falta").
-- Agora: numa edição que não muda data nem conta, a fatura antiga é mantida.

create or replace function public.preencher_fatura()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  conta record;
begin
  select c.tipo, c.dia_fechamento into conta
    from public.contas c
   where c.id = new.conta_id and c.user_id = new.user_id;

  if new.parcelas > 1 and new.tipo = 'entrada' then
    raise exception 'Só uma saída pode ser parcelada.';
  end if;
  if conta.tipo is distinct from 'credito' and new.parcelas > 1 then
    raise exception 'Parcelar só em cartão de crédito.';
  end if;

  -- tg_op = qual operação disparou o gatilho ('INSERT' ou 'UPDATE').
  -- Mesma conta e mesma data: a compra fica na fatura em que já estava.
  if tg_op = 'UPDATE' and new.conta_id = old.conta_id and new.data_hora = old.data_hora then
    new.fatura := old.fatura;
    return new;
  end if;

  if conta.tipo = 'credito' then
    new.fatura := public.fatura_da_compra(new.data_hora, conta.dia_fechamento);
  else
    new.fatura := null;
  end if;
  return new;
end;
$$;

-- O gatilho passa a olhar também a coluna "fatura": se alguém tentar gravá-la direto,
-- o gatilho põe de volta o valor certo.
drop trigger if exists transacoes_fatura on public.transacoes;
create trigger transacoes_fatura
  before insert or update of conta_id, data_hora, parcelas, tipo, fatura on public.transacoes
  for each row execute function public.preencher_fatura();

revoke execute on function public.preencher_fatura() from public, anon;

-- Conferência (não altera nada): as duas linhas precisam dizer OK.
select 'gatilho da fatura existe' as item,
       case when (select count(*) from pg_trigger where tgname = 'transacoes_fatura') = 1
            then 'OK' else 'CONFERIR' end as resultado
union all
select 'gatilho mantém a fatura numa edição sem mudar data/conta',
       case when (select prosrc from pg_proc where proname = 'preencher_fatura') like '%new.fatura := old.fatura%'
            then 'OK' else 'CONFERIR' end;
