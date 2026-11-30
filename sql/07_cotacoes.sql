-- 07_cotacoes.sql — ativos acompanhados e os preços que o robô de cotações grava.
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS dos arquivos 01 a 06. Depois rode o 07_cotacoes_conferencia.sql.
-- ATENÇÃO: depois que o 07b_cdb.sql foi rodado, NÃO rode este de novo (ele refaria a visão e as
-- permissões sem o CDB). Se precisar, rode este e, em seguida, o 07b_cdb.sql outra vez.
--
-- Quem escreve o quê:
--   ativos           → o APP (só tipo, código e nome); o robô grava a coluna "erro"
--   precos           → só o ROBÔ (último preço de cada ativo)
--   indicadores      → só o ROBÔ (CDI e dólar, um valor por dia)
--   titulos_tesouro  → só o ROBÔ (a lista que o app oferece ao escolher um título)
--   robo_execucoes   → só o ROBÔ (quando rodou e se deu certo)
-- O robô usa a chave SECRETA do Supabase (guardada nos Secrets do GitHub), que passa por cima do
-- RLS. Por isso o app não ganha nenhuma permissão de escrita nas tabelas do robô.
--
-- Preço por unidade usa numeric(24, 8): cota de fundo (1,23456789) e cripto precisam de mais de
-- 2 casas. Valores de dinheiro (saldos, compras) continuam em centavos inteiros.

-- =======================================================================================
-- 1) Ativos acompanhados
-- =======================================================================================
create table if not exists public.ativos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('acao', 'fii', 'acao_exterior', 'cripto', 'tesouro', 'fundo')),
  -- ticker (PETR4, AAPL), símbolo (BTC), nome do título ("Tesouro IPCA+ 2035") ou CNPJ do fundo
  codigo text not null check (char_length(codigo) between 1 and 60),
  nome text check (char_length(nome) between 1 and 40),
  -- Frase do robô quando não acha o preço (ex.: "Código não encontrado na brapi"). Vazio = tudo certo.
  erro text,
  criado_em timestamptz not null default now(),
  constraint ativos_sem_repetir unique (user_id, tipo, codigo)
);

alter table public.ativos enable row level security;

drop policy if exists "ativos: ver os meus" on public.ativos;
create policy "ativos: ver os meus" on public.ativos
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "ativos: criar os meus" on public.ativos;
create policy "ativos: criar os meus" on public.ativos
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "ativos: alterar os meus" on public.ativos;
create policy "ativos: alterar os meus" on public.ativos
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "ativos: apagar os meus" on public.ativos;
create policy "ativos: apagar os meus" on public.ativos
  for delete to authenticated using (user_id = auth.uid());

-- Permissões POR COLUNA: o app cria só com tipo, código e nome, e depois só muda o nome.
-- (Trocar o código = excluir e cadastrar de novo; a coluna "erro" é do robô.)
revoke all on public.ativos from anon, authenticated;
grant select, delete on public.ativos to authenticated;
grant insert (tipo, codigo, nome) on public.ativos to authenticated;
grant update (nome) on public.ativos to authenticated;

-- =======================================================================================
-- 2) Último preço de cada ativo (o robô sobrescreve a cada execução)
-- =======================================================================================
create table if not exists public.precos (
  -- on delete cascade: excluir o ativo apaga o preço dele junto
  ativo_id uuid primary key references public.ativos (id) on delete cascade,
  preco numeric(24, 8) not null check (preco > 0),
  moeda text not null check (moeda in ('BRL', 'USD')),
  cotado_em timestamptz not null,   -- a hora da cotação na fonte (não a hora em que o robô rodou)
  fonte text not null,
  atualizado_em timestamptz not null default now()
);

alter table public.precos enable row level security;
-- Só lê o preço de ativo SEU ("exists" = existe um ativo meu com esse id).
drop policy if exists "precos: ver os meus" on public.precos;
create policy "precos: ver os meus" on public.precos
  for select to authenticated
  using (exists (select 1 from public.ativos a where a.id = ativo_id and a.user_id = auth.uid()));

-- =======================================================================================
-- 3) Indicadores (CDI e dólar), um valor por dia. Dado público: quem está logado lê todos.
-- =======================================================================================
create table if not exists public.indicadores (
  nome text not null check (nome in ('CDI', 'USD')),
  data date not null,
  -- CDI: % ao dia, como o Banco Central publica (ex.: 0.055131). USD: reais por dólar (PTAX venda).
  valor numeric(20, 8) not null,
  primary key (nome, data)
);
alter table public.indicadores enable row level security;
drop policy if exists "indicadores: quem está logado lê" on public.indicadores;
create policy "indicadores: quem está logado lê" on public.indicadores
  for select to authenticated using (true);

-- =======================================================================================
-- 4) Títulos do Tesouro disponíveis (a lista para escolher no app)
-- =======================================================================================
create table if not exists public.titulos_tesouro (
  nome text primary key,             -- ex.: "Tesouro IPCA+ 2035"
  vencimento date not null,
  preco numeric(24, 8) not null,
  data date not null                 -- dia do preço no arquivo oficial
);
alter table public.titulos_tesouro enable row level security;
drop policy if exists "titulos: quem está logado lê" on public.titulos_tesouro;
create policy "titulos: quem está logado lê" on public.titulos_tesouro
  for select to authenticated using (true);

-- =======================================================================================
-- 5) Execuções do robô (a última de cada rotina), para o app avisar se ele parou
-- =======================================================================================
create table if not exists public.robo_execucoes (
  rotina text primary key check (rotina in ('frequente', 'diaria')),
  inicio timestamptz not null,
  fim timestamptz not null,
  ok boolean not null,
  detalhe text
);
alter table public.robo_execucoes enable row level security;
drop policy if exists "execucoes: quem está logado lê" on public.robo_execucoes;
create policy "execucoes: quem está logado lê" on public.robo_execucoes
  for select to authenticated using (true);

-- As 4 tabelas do robô: o app só lê; anon nada.
revoke all on public.precos, public.indicadores, public.titulos_tesouro, public.robo_execucoes
  from anon, authenticated;
grant select on public.precos, public.indicadores, public.titulos_tesouro, public.robo_execucoes
  to authenticated;

-- =======================================================================================
-- 6) Visão que a tela lê: o ativo, o preço e o valor em reais (dólar convertido pelo PTAX)
-- =======================================================================================
create or replace view public.ativos_com_preco with (security_invoker = on) as
with dolar as (
  -- o dólar mais recente que o robô gravou ("limit 1" depois de ordenar da data maior para a menor)
  select i.valor, i.data from public.indicadores i where i.nome = 'USD' order by i.data desc limit 1
)
select a.id, a.tipo, a.codigo, a.nome, a.erro, a.criado_em,
       p.preco, p.moeda, p.cotado_em, p.fonte,
       case when p.moeda = 'USD' then p.preco * (select d.valor from dolar d) else p.preco end as preco_brl,
       (select d.data from dolar d) as dolar_data
  from public.ativos a
  -- left join = o ativo aparece mesmo sem preço ainda ("Aguardando o robô")
  left join public.precos p on p.ativo_id = a.id;

revoke all on public.ativos_com_preco from anon, authenticated;
grant select on public.ativos_com_preco to authenticated;
