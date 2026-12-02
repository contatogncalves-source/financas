-- 11_notificacoes.sql — notificações: aparelhos cadastrados, o que cada tipo de aviso liga/desliga
-- e o registro do que já foi enviado (para nunca avisar duas vezes).
--
-- Como usar: SQL Editor do Supabase → cole tudo → "Run". Pode rodar de novo sem estragar nada.
-- Rode DEPOIS dos arquivos 01 a 10. Depois rode o 11_notificacoes_conferencia.sql.
--
-- Quem usa o quê:
--   o app (logado)  → cadastra o próprio aparelho, liga/desliga os tipos de aviso;
--   o robô de avisos (service_role) → lê aparelhos, preferências e as telas de faturas/assinaturas,
--                     anota o que enviou e apaga aparelhos que não existem mais.

-- =======================================================================================
-- 1) Aparelhos: a "assinatura" do Web Push que o navegador entrega ao app.
--    endpoint = o endereço do serviço de push do navegador; p256dh e auth = as chaves que cifram
--    o conteúdo (só o aparelho e o robô conseguem ler a mensagem).
-- =======================================================================================
create table if not exists public.dispositivos_push (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null check (char_length(endpoint) between 10 and 2000),
  p256dh text not null check (char_length(p256dh) between 10 and 200),
  auth text not null check (char_length(auth) between 10 and 100),
  criado_em timestamptz not null default now(),
  -- O mesmo aparelho cadastrado de novo vira a mesma linha (o app usa upsert por esta chave).
  constraint dispositivos_endpoint_unico unique (user_id, endpoint)
);

-- =======================================================================================
-- 2) Preferências: um liga/desliga por tipo. Sem linha = ligado.
-- =======================================================================================
create table if not exists public.avisos_preferencias (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Os tipos de aviso. A etapa 16 acrescenta os outros (rode este arquivo de novo depois dela).
  tipo text not null check (tipo in ('fatura_vence', 'fatura_fechou', 'assinatura_amanha')),
  ativo boolean not null,
  primary key (user_id, tipo)
);

-- =======================================================================================
-- 3) Avisos enviados: a chave identifica o aviso ("vence3:cartão:fatura"). Chave repetida = já foi.
-- =======================================================================================
create table if not exists public.avisos_enviados (
  user_id uuid not null references auth.users (id) on delete cascade,
  chave text not null check (char_length(chave) between 1 and 200),
  enviado_em timestamptz not null default now(),
  primary key (user_id, chave)
);

-- =======================================================================================
-- 4) Segurança (RLS): cada pessoa só enxerga e mexe no que é dela.
-- =======================================================================================
alter table public.dispositivos_push enable row level security;
alter table public.avisos_preferencias enable row level security;
alter table public.avisos_enviados enable row level security;

drop policy if exists "dispositivos: ver os meus" on public.dispositivos_push;
create policy "dispositivos: ver os meus" on public.dispositivos_push
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "dispositivos: criar os meus" on public.dispositivos_push;
create policy "dispositivos: criar os meus" on public.dispositivos_push
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "dispositivos: alterar os meus" on public.dispositivos_push;
create policy "dispositivos: alterar os meus" on public.dispositivos_push
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "dispositivos: apagar os meus" on public.dispositivos_push;
create policy "dispositivos: apagar os meus" on public.dispositivos_push
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "preferencias: ver as minhas" on public.avisos_preferencias;
create policy "preferencias: ver as minhas" on public.avisos_preferencias
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "preferencias: criar as minhas" on public.avisos_preferencias;
create policy "preferencias: criar as minhas" on public.avisos_preferencias
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "preferencias: alterar as minhas" on public.avisos_preferencias;
create policy "preferencias: alterar as minhas" on public.avisos_preferencias
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- avisos_enviados: só o robô usa (RLS ligado e nenhuma política = o app não enxerga nada).

-- =======================================================================================
-- 5) Permissões (grants) explícitas
-- =======================================================================================
grant select, insert, update, delete on public.dispositivos_push to authenticated;
grant select, insert, update on public.avisos_preferencias to authenticated;
revoke all on public.dispositivos_push, public.avisos_preferencias, public.avisos_enviados from anon;
revoke all on public.avisos_enviados from authenticated;
revoke truncate, references, trigger on public.dispositivos_push, public.avisos_preferencias from authenticated;

-- O robô (service_role passa por cima do RLS, mas não de um grant que não existe).
grant select, delete on public.dispositivos_push to service_role;
grant select on public.avisos_preferencias to service_role;
grant select, insert on public.avisos_enviados to service_role;
-- Leitura do que os avisos 1 a 3 precisam. A visão "faturas" lê "lancamentos", que lê "transacoes";
-- como as visões rodam com as permissões de quem pergunta (security_invoker), o robô precisa de
-- leitura em toda a cadeia, e nas funções de calendário que ela usa.
grant select on public.faturas, public.lancamentos, public.transacoes, public.pagamentos_fatura,
  public.contas, public.assinaturas to service_role;
grant execute on function public.dia_no_mes(date, int), public.somar_meses(timestamptz, int) to service_role;
