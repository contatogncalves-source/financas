-- 15_meta_investimento.sql — liga uma meta a um CDB da carteira (etapa 55).
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS do 06_metas.sql e do 07b_cdb.sql. O fim do arquivo já é a conferência: as linhas precisam dizer OK.
--
-- O que muda: a meta ganha a coluna ativo_id (o CDB ligado). O valor de hoje do CDB vem da carteira() e a tela soma
-- ao que foi guardado à mão: o banco continua sabendo só do guardado à mão (aportes e retiradas).

-- 1) Coluna nova. Se o CDB for apagado de Investimentos, a meta só perde a ligação ("set null").
alter table public.metas add column if not exists ativo_id uuid references public.ativos (id) on delete set null;

-- 2) Um CDB só pode estar em uma meta (senão o mesmo dinheiro seria contado duas vezes).
create unique index if not exists metas_um_cdb_por_meta on public.metas (ativo_id) where ativo_id is not null;

-- 3) Só CDB: uma regra "check" não enxerga outra tabela, então usamos um gatilho.
create or replace function public.so_cdb_na_meta()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.ativo_id is not null
     and not exists (select 1 from public.ativos a where a.id = new.ativo_id and a.tipo = 'cdb') then
    raise exception 'Só um CDB pode ser ligado a uma meta.';
  end if;
  return new;
end;
$$;

drop trigger if exists metas_so_cdb on public.metas;
create trigger metas_so_cdb
  before insert or update of ativo_id on public.metas
  for each row execute function public.so_cdb_na_meta();

revoke execute on function public.so_cdb_na_meta() from public, anon;

-- Conferência (não altera nada): as 3 linhas precisam dizer OK.
select 'coluna ativo_id na meta' as item,
       case when exists (select 1 from information_schema.columns
                          where table_schema = 'public' and table_name = 'metas' and column_name = 'ativo_id')
            then 'OK' else 'ERRO' end as resultado
union all
select 'um CDB por meta',
       case when exists (select 1 from pg_indexes where indexname = 'metas_um_cdb_por_meta') then 'OK' else 'ERRO' end
union all
select 'só CDB na meta',
       case when exists (select 1 from pg_trigger where tgname = 'metas_so_cdb') then 'OK' else 'ERRO' end;
