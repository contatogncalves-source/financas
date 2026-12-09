-- 18_comprometido_cartao.sql — quanto já está comprometido no cartão num dia (etapa 70).
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 05_inicio.sql. O fim do arquivo já é a conferência: as linhas precisam dizer OK.
--
-- (Etapa 73: conta também as parcelas que ela já tem pela frente e só a PRÓXIMA fatura de cada cartão.)
-- O saldo_ate só desconta uma fatura no dia em que ela VENCE. Esta função devolve o que já foi gasto no cartão
-- (compras, parcelas e assinaturas previstas) até o limite, mas que fica em faturas que vencem DEPOIS dele,
-- menos o que dessas faturas já foi pago. O Início mostra "Já no cartão" e "Sobra de verdade" (= saldo − isto).

create or replace function public.comprometido_ate(limite timestamptz default now())
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  with itens as (
    -- tudo que já foi comprado no cartão até o limite, com TODAS as parcelas (as que ainda vão vencer também)
    select l.conta_id as cartao_id, l.fatura,
           case when l.tipo = 'saida' then l.valor else -l.valor end as valor
      from public.lancamentos l
     where l.user_id = auth.uid() and l.fatura is not null and l.data_compra < comprometido_ate.limite
    union all
    -- e as assinaturas no cartão que cobram até 2 meses depois do limite (só a próxima fatura vai contar, abaixo)
    select pr.conta_id, pr.fatura, pr.valor
      from public.cobrancas_previstas(public.somar_meses(comprometido_ate.limite, 2)) pr
     where pr.fatura is not null
  ), totais as (
    select i.cartao_id, i.fatura, sum(i.valor) as total from itens i group by i.cartao_id, i.fatura
  ), pagos as (
    select p.cartao_id, p.fatura, sum(p.valor) as pago
      from public.pagamentos_fatura p
     where p.user_id = auth.uid() and p.data_hora < comprometido_ate.limite
     group by p.cartao_id, p.fatura
  ), seguintes as (
    -- só as faturas que vencem DEPOIS do limite (as que vencem antes o saldo_ate já descontou)
    select t.cartao_id, t.fatura, t.total
      from totais t
      join public.contas c on c.id = t.cartao_id
     where (public.vencimento_da_fatura(t.fatura, c.dia_fechamento, c.dia_vencimento)::timestamp
              at time zone 'America/Sao_Paulo') >= comprometido_ate.limite
  )
  -- de cada cartão, só a PRÓXIMA fatura a vencer (a primeira depois do limite), menos o que dela já foi pago
  select coalesce(sum(greatest(s.total - coalesce(pg.pago, 0), 0)), 0)::bigint
    from seguintes s
    left join pagos pg on pg.cartao_id = s.cartao_id and pg.fatura = s.fatura
   where s.fatura = (select min(x.fatura) from seguintes x where x.cartao_id = s.cartao_id);
$$;

revoke execute on function public.comprometido_ate(timestamptz) from public, anon;
grant execute on function public.comprometido_ate(timestamptz) to authenticated;

-- Conferência (não altera nada): os valores dependem de quem está logado, então aqui só a estrutura e que roda.
select 'comprometido_ate existe, roda como quem chama' as item,
       case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                          where n.nspname = 'public' and p.proname = 'comprometido_ate' and not p.prosecdef)
            then 'OK' else 'ERRO' end as resultado
union all
select 'comprometido_ate roda (sem login = 0)',
       case when public.comprometido_ate('2026-12-31') = 0 then 'OK' else 'ERRO' end
union all
select 'só quem está logado executa',
       case when has_function_privilege('authenticated', 'public.comprometido_ate(timestamptz)', 'execute')
             and not has_function_privilege('anon', 'public.comprometido_ate(timestamptz)', 'execute')
            then 'OK' else 'ERRO' end;
