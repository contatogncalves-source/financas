-- 07b_cdb.sql — CDB e LCI no estilo da caixinha (pós-fixado, rende uma % do CDI).
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 07_cotacoes.sql. O fim do arquivo já é a conferência: as linhas precisam dizer OK.
--
-- O que muda: o tipo novo 'cdb' em ativos e a coluna taxa_cdi (ex.: 100 = 100% do CDI).
-- Num CDB, o "código" é o nome que o Gustavo deu (ex.: "Caixinha Nubank"). O robô não busca preço
-- para ele: a tela calcula a taxa ao ano com o CDI que o robô grava em "indicadores".

-- 1) Aceitar o tipo 'cdb'. Uma regra "check" não se edita: apaga e cria de novo.
alter table public.ativos drop constraint if exists ativos_tipo_check;
alter table public.ativos add constraint ativos_tipo_check
  check (tipo in ('acao', 'fii', 'acao_exterior', 'cripto', 'tesouro', 'fundo', 'cdb'));

-- 2) A taxa em % do CDI, com até 2 casas (ex.: 100, 110, 102.5).
alter table public.ativos add column if not exists taxa_cdi numeric(6, 2);

do $$
begin
  -- CDB tem taxa (de 1% a 1000% do CDI); os outros tipos não têm.
  if not exists (select 1 from pg_constraint where conname = 'ativos_taxa_so_no_cdb') then
    alter table public.ativos add constraint ativos_taxa_so_no_cdb
      check ((tipo = 'cdb') = (taxa_cdi is not null) and (taxa_cdi is null or taxa_cdi between 1 and 1000));
  end if;
end $$;

-- 3) O app grava a taxa ao criar e pode mudá-la depois (junto com o nome).
grant insert (tipo, codigo, nome, taxa_cdi) on public.ativos to authenticated;
grant update (nome, taxa_cdi) on public.ativos to authenticated;

-- 4) A visão que a tela lê passa a trazer a taxa (coluna nova no fim: "create or replace" permite).
create or replace view public.ativos_com_preco with (security_invoker = on) as
with dolar as (
  select i.valor, i.data from public.indicadores i where i.nome = 'USD' order by i.data desc limit 1
)
select a.id, a.tipo, a.codigo, a.nome, a.erro, a.criado_em,
       p.preco, p.moeda, p.cotado_em, p.fonte,
       case when p.moeda = 'USD' then p.preco * (select d.valor from dolar d) else p.preco end as preco_brl,
       (select d.data from dolar d) as dolar_data,
       a.taxa_cdi
  from public.ativos a
  left join public.precos p on p.ativo_id = a.id;

revoke all on public.ativos_com_preco from anon, authenticated;
grant select on public.ativos_com_preco to authenticated;

-- Conferência (não altera nada): as 3 linhas precisam dizer OK.
select 'tipo cdb aceito e taxa só no cdb' as item,
       case when (select count(*) from pg_constraint
                   where conname in ('ativos_tipo_check', 'ativos_taxa_so_no_cdb')) = 2
            then 'OK' else 'CONFERIR' end as resultado
union all
select 'o app grava e muda a taxa, mas não o erro',
       case when has_column_privilege('authenticated', 'public.ativos', 'taxa_cdi', 'insert')
             and has_column_privilege('authenticated', 'public.ativos', 'taxa_cdi', 'update')
             and not has_column_privilege('authenticated', 'public.ativos', 'erro', 'update')
            then 'OK' else 'CONFERIR' end
union all
select 'a visão traz a taxa e roda',
       case when (select count(*) >= 0 from public.ativos_com_preco where taxa_cdi is null or taxa_cdi > 0)
            then 'OK' else 'CONFERIR' end;
