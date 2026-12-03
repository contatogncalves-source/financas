-- 13_saldo_por_dia.sql — o saldo no fim de cada dia de um mês (a linha do saldo no Início).
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS dos arquivos 01 a 12. Depois rode o 13_saldo_por_dia_conferencia.sql.
--
-- Por quê: o Início desenha a linha do saldo dia a dia. Em vez de o app pedir saldo_ate() 31 vezes,
-- uma função devolve o mês inteiro de uma vez. Cada dia usa a MESMA conta do "Saldo hoje" e do
-- "Saldo em" (saldo_ate, etapa 9): dias que já passaram são saldo real; dias futuros incluem o que já
-- se sabe que vai sair (faturas e assinaturas previstas).
--
-- security invoker = roda com as permissões de quem pergunta (como as outras), então só enxerga o que é
-- da pessoa logada. Parâmetro "mes" = o dia 1 do mês desejado (como em resumo_do_mes).

create or replace function public.saldo_por_dia(mes date)
returns table (dia date, saldo bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  -- generate_series devolve um timestamp por dia; ::date tira a hora.
  -- O saldo é o do FIM do dia: o limite é a meia-noite do dia seguinte, em São Paulo.
  select d::date,
         public.saldo_ate(((d::date + 1)::timestamp at time zone 'America/Sao_Paulo'))
    from generate_series(saldo_por_dia.mes, (saldo_por_dia.mes + interval '1 month' - interval '1 day')::date,
                         interval '1 day') as d
   order by 1;
$$;

revoke execute on function public.saldo_por_dia(date) from public, anon;
grant execute on function public.saldo_por_dia(date) to authenticated;
