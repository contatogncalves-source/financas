-- 01_contas.sql — cria a tabela de contas correntes e cartões de crédito.
--
-- Como usar: no painel do Supabase, abra "SQL Editor", cole este arquivo inteiro e clique em "Run".
-- Pode rodar de novo sem estragar nada: cada comando confere se a coisa já existe.
--
-- Por que uma tabela só para os dois tipos: conta e cartão aparecem juntos na mesma tela
-- e, nas próximas etapas, uma transação aponta para "uma conta ou um cartão". Com uma
-- tabela só, essa ligação é uma coluna só. A coluna "tipo" diz qual dos dois é.
--
-- Dinheiro em CENTAVOS (bigint = número inteiro grande): R$ 12,34 é guardado como 1234.

-- CREATE TABLE IF NOT EXISTS: cria a tabela só se ela ainda não existir.
-- "public" é o "esquema" (pasta) padrão onde ficam as tabelas do app.
create table if not exists public.contas (
  -- uuid = identificador único aleatório; gen_random_uuid() gera um a cada linha nova.
  -- primary key = é por ele que cada linha é encontrada.
  id uuid primary key default gen_random_uuid(),

  -- Dono da linha. default auth.uid() = o Supabase preenche sozinho com o usuário logado.
  -- references auth.users = precisa ser um usuário que existe.
  -- on delete cascade = se o usuário for apagado, as contas dele vão junto.
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,

  -- check (...) = regra que o banco confere antes de aceitar a linha.
  tipo text not null check (tipo in ('corrente', 'credito')),
  descricao text not null check (char_length(descricao) between 1 and 40),
  banco text not null check (char_length(banco) between 1 and 40),

  -- Só conta corrente: valor inicial da conta, pode ser negativo (cheque especial).
  saldo_inicial bigint,

  -- Só cartão de crédito:
  bandeira text check (bandeira in ('Visa', 'Mastercard', 'Elo', 'American Express', 'Hipercard', 'Outra')),
  limite bigint check (limite > 0),
  -- "~" = confere com uma expressão regular: exatamente 4 dígitos. NUNCA o número inteiro.
  ultimos_digitos text check (ultimos_digitos ~ '^\d{4}$'),
  titular text check (char_length(titular) between 1 and 40),
  -- MM/AA: mês 01 a 12, barra, dois dígitos do ano.
  validade text check (validade ~ '^(0[1-9]|1[0-2])/\d{2}$'),
  -- smallint = inteiro pequeno; basta para dias do mês.
  dia_fechamento smallint check (dia_fechamento between 1 and 31),
  dia_vencimento smallint check (dia_vencimento between 1 and 31),

  -- timestamptz = data e hora com fuso; now() = agora. Usado para ordenar a lista.
  criado_em timestamptz not null default now(),

  -- Regra de coerência entre colunas (o "constraint" ganha um nome para aparecer nos erros):
  -- conta corrente tem saldo e nenhum campo de cartão; cartão tem todos os seus campos e nenhum saldo.
  constraint contas_campos_por_tipo check (
    (tipo = 'corrente'
      and saldo_inicial is not null
      and bandeira is null and limite is null and ultimos_digitos is null
      and titular is null and validade is null
      and dia_fechamento is null and dia_vencimento is null)
    or
    (tipo = 'credito'
      and saldo_inicial is null
      and bandeira is not null and limite is not null and ultimos_digitos is not null
      and titular is not null and validade is not null
      and dia_fechamento is not null and dia_vencimento is not null)
  )
);

-- RLS (Row Level Security, "segurança por linha"): depois de ligado, NINGUÉM lê ou altera
-- linha nenhuma, a não ser que uma política (policy) abaixo permita.
alter table public.contas enable row level security;

-- Políticas: o usuário logado ("to authenticated") só enxerga e mexe nas linhas em que
-- user_id é ele mesmo (auth.uid()).
--   using (...)      = quais linhas existentes ele pode ver/alterar/apagar
--   with check (...) = como a linha precisa ficar depois de inserida/alterada
-- "drop policy if exists" antes de cada uma deixa o arquivo rodar de novo sem erro.
drop policy if exists "contas: ver as minhas" on public.contas;
create policy "contas: ver as minhas" on public.contas
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "contas: criar as minhas" on public.contas;
create policy "contas: criar as minhas" on public.contas
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "contas: alterar as minhas" on public.contas;
create policy "contas: alterar as minhas" on public.contas
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "contas: apagar as minhas" on public.contas;
create policy "contas: apagar as minhas" on public.contas
  for delete to authenticated using (user_id = auth.uid());

-- GRANT: dá ao papel "authenticated" (quem fez login) a permissão de usar a tabela.
-- Seu projeto não dá essa permissão sozinho (opção desligada ao criar), então é aqui.
grant select, insert, update, delete on public.contas to authenticated;

-- REVOKE: tira permissões. O Supabase ainda entrega sozinho TRUNCATE (esvaziar a tabela),
-- REFERENCES e TRIGGER a todo mundo. O app não usa nenhuma delas, então ficam só as 4 acima
-- para quem fez login, e nada para "anon" (quem não fez login): para ele a tabela nem existe.
revoke all on public.contas from anon;
revoke truncate, references, trigger on public.contas from authenticated;
