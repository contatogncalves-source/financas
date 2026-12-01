-- 09_pagamento_sem_conta.sql — pagar uma fatura "já paga antes do app" (sem mexer em nenhuma conta).
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 08_carteira.sql. O fim do arquivo já é a conferência: as 3 linhas precisam dizer OK.
-- ATENÇÃO: não rode o 05_inicio.sql de novo depois deste: ele refaz o saldo_ate sem a mudança abaixo
-- (o 08_carteira.sql já traz a mudança, então pode ser rodado). Se precisar rodar o 05, rode este depois.
--
-- Por quê: as faturas de antes de o Gustavo usar o app já foram pagas com dinheiro que saiu do banco ANTES do
-- saldo inicial cadastrado. Registrar o pagamento numa conta tiraria esse dinheiro do saldo duas vezes.
-- Agora o pagamento pode ficar sem conta: a fatura vira paga, e nenhum saldo muda.

-- 1) A conta do pagamento pode ficar vazia. (A chave composta (conta_id, user_id) é ignorada quando
--    conta_id é vazio, então não há mais nada a mudar.)
alter table public.pagamentos_fatura alter column conta_id drop not null;

-- 2) saldo_ate: igual ao do 08_carteira.sql, com UMA mudança no item 3c — só desconta do saldo os
--    pagamentos que têm conta. Os sem conta continuam abatendo a fatura nas projeções (item 3d).
create or replace function public.saldo_ate(limite timestamptz default now())
returns bigint
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  saldo bigint;
begin
  -- 3a) Ponto de partida: o saldo inicial de todas as contas correntes.
  --     coalesce(x, 0) = 0 quando não há nada para somar (sum de nada dá vazio, não zero).
  select coalesce(sum(c.saldo_inicial), 0) into saldo
    from public.contas c
   where c.user_id = auth.uid() and c.tipo = 'corrente';

  -- 3b) + entradas − saídas lançadas nas contas correntes antes do limite.
  --     Compras no cartão ficam de fora: só o pagamento da fatura mexe no saldo.
  saldo := saldo + (
    select coalesce(sum(case when t.tipo = 'entrada' then t.valor else -t.valor end), 0)
      from public.transacoes t
      join public.contas c on c.id = t.conta_id and c.user_id = t.user_id
     where t.user_id = auth.uid() and c.tipo = 'corrente' and t.data_hora < saldo_ate.limite);

  -- 3c) − pagamentos de fatura feitos com as contas correntes antes do limite.
  --     Pagamento sem conta ("Já paga antes do app", etapa 9) não tira dinheiro de conta nenhuma:
  --     fica de fora daqui, mas continua abatendo a fatura (3d, mais abaixo).
  saldo := saldo - (
    select coalesce(sum(p.valor), 0)
      from public.pagamentos_fatura p
     where p.user_id = auth.uid() and p.conta_id is not null and p.data_hora < saldo_ate.limite);

  -- 3e) (etapa 8) Investimentos com conta: compra/aplicação tira, venda/resgate devolve.
  --     Sem conta ("Já estava na carteira" / "Não registrar entrada") não mexe no saldo.
  saldo := saldo + (
    select coalesce(sum(case when mv.tipo = 'venda' then mv.valor else -mv.valor end), 0)
      from public.movimentos mv
     where mv.user_id = auth.uid() and mv.conta_id is not null and mv.data_hora < saldo_ate.limite);

  -- 3d) Limite no futuro: desconta também o que já se sabe que vai sair.
  if saldo_ate.limite > now() then
    -- Assinaturas cobradas direto na conta corrente.
    saldo := saldo - (
      select coalesce(sum(pr.valor), 0)
        from public.cobrancas_previstas(saldo_ate.limite) pr
        join public.contas c on c.id = pr.conta_id
       where c.tipo = 'corrente');

    -- Faturas que vencem antes do limite: desconta o que falta pagar de cada uma.
    saldo := saldo - (
      -- itens = cada compra/estorno (uma linha por parcela) e cada cobrança prevista no cartão.
      -- union all = junta as duas listas, uma embaixo da outra.
      with itens as (
        select l.conta_id as cartao_id, l.fatura,
               case when l.tipo = 'saida' then l.valor else -l.valor end as valor
          from public.lancamentos l
         where l.user_id = auth.uid() and l.fatura is not null
        union all
        select pr.conta_id, pr.fatura, pr.valor
          from public.cobrancas_previstas(saldo_ate.limite) pr
         where pr.fatura is not null
      ), totais as (
        select i.cartao_id, i.fatura, sum(i.valor) as total
          from itens i
         group by i.cartao_id, i.fatura
      ), pagos as (
        -- Só os pagamentos ANTES do limite: um pagamento marcado para depois ainda não aconteceu
        -- nesse saldo (e também não foi descontado em 3c), então a fatura conta inteira.
        select p.cartao_id, p.fatura, sum(p.valor) as pago
          from public.pagamentos_fatura p
         where p.user_id = auth.uid() and p.data_hora < saldo_ate.limite
         group by p.cartao_id, p.fatura
      )
      -- greatest(x, 0) = o maior dos dois: fatura paga a mais não vira dinheiro de volta aqui.
      select coalesce(sum(greatest(t.total - coalesce(pg.pago, 0), 0)), 0)
        from totais t
        join public.contas c on c.id = t.cartao_id
        -- left join = mantém a fatura mesmo sem nenhum pagamento (pg fica vazio).
        left join pagos pg on pg.cartao_id = t.cartao_id and pg.fatura = t.fatura
       -- O vencimento (meia-noite em São Paulo) caiu antes do limite? Inclui as já vencidas e não pagas.
       where (public.vencimento_da_fatura(t.fatura, c.dia_fechamento, c.dia_vencimento)::timestamp
                at time zone 'America/Sao_Paulo') < saldo_ate.limite);
  end if;

  return saldo;
end;
$$;

-- Conferência (não altera nada): as 3 linhas precisam dizer OK.
select 'o pagamento aceita ficar sem conta' as item,
       case when (select is_nullable from information_schema.columns
                   where table_schema = 'public' and table_name = 'pagamentos_fatura' and column_name = 'conta_id') = 'YES'
            then 'OK' else 'CONFERIR' end as resultado
union all
select 'saldo_ate() roda',
       case when public.saldo_ate() = 0 then 'OK' else 'CONFERIR' end   -- 0: no SQL Editor ninguém está logado
union all
select 'saldo_ate só desconta pagamentos com conta',
       case when (select prosrc from pg_proc where proname = 'saldo_ate') like '%p.conta_id is not null%'
            then 'OK' else 'CONFERIR' end;
