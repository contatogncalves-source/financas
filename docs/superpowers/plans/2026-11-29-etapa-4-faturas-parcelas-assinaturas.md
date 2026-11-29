# Etapa 4 — Faturas, parceladas e assinaturas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O Gustavo lança compras parceladas e assinaturas, vê a fatura de cada cartão (itens, fechamento, vencimento e situação) e registra o pagamento da fatura usando uma conta corrente.

**Architecture:** As regras de calendário ficam no SQL, para ele estudar:
- a fatura de uma compra;
- o dia que não existe no mês;
- somar meses no fuso de São Paulo.

Elas são escritas como funções pequenas, conferidas com casos fixos na conferência. Uma compra parcelada continua sendo **uma linha** em `transacoes`, com a coluna `parcelas`. Uma **visão** chamada `lancamentos` abre essa linha em uma parcela por mês, e é dela que o histórico lê. Assim, editar ou excluir uma compra é sempre uma única operação.

A fatura de uma compra no cartão é calculada por um **gatilho** e guardada na coluna `fatura`. Por isso, mudar o dia de fechamento do cartão depois não mexe nas faturas que já existem.

As assinaturas ficam numa tabela própria. Uma função `cobrar_assinaturas()`, chamada pelo app ao abrir as telas, cria as cobranças que estão faltando. Ela não duplica nada, porque cada ciclo é único.

Os pagamentos de fatura ficam na tabela `pagamentos_fatura`. Eles não são transações e, por isso, não contam como "saiu".

**Tech Stack:** HTML, CSS e JS (módulos ES, sem build), supabase-js 2.45.4, PostgreSQL (Supabase) com funções em `sql` e `plpgsql`, gatilhos e visões `security_invoker`, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-29-app-financas-design.md`. Seções 6.2, 6.3, regras 3, 4, 5 e 6 da seção 8, etapa 4 da seção 9.

## Global Constraints

- As mesmas regras das etapas 1 a 3:
  - sem build;
  - comentário de estudo em português em cada arquivo;
  - **SQL comentado cláusula por cláusula**;
  - laranja só no botão principal de cada tela ("+ Nova" em Transações, "Salvar" nos formulários, "Pagar fatura" na fatura).
- **Dinheiro em centavos** e `valor` sempre positivo; o sinal vem do `tipo`.
- **Fuso:** no SQL, use `at time zone 'America/Sao_Paulo'`, que já considera o horário de verão antigo. No JS continuam valendo `FUSO`/`FUSO_FIXO` de `datas.js`.
- Tabelas novas seguem o padrão:
  - `user_id default auth.uid()`;
  - RLS com 4 políticas;
  - `grant select, insert, update, delete … to authenticated`;
  - `revoke all … from anon`;
  - `revoke truncate, references, trigger … from authenticated`;
  - chaves estrangeiras compostas `(…, user_id) → contas (id, user_id) on delete restrict`.
- Visões novas usam `with (security_invoker = on)`, porque sem isso uma visão **ignora o RLS**. Elas recebem `grant select … to authenticated` e `revoke all … from anon`.
- Funções novas:
  - usam `set search_path = ''`;
  - recebem `revoke execute … from public, anon` e `grant execute … to authenticated`, só nas que o app chama.
- Todo o SQL fica num arquivo novo, `sql/03_faturas.sql`. Ele pode ser rodado de novo sem estragar nada (`if not exists`, `create or replace`, `drop … if exists`).
- O Gustavo roda o SQL no SQL Editor e manda o print da conferência.
- Decisão do Gustavo (2026-11-29): a parcelada aparece **uma parcela por mês** no histórico (ex.: "Notebook 2/7"). O "saiu no mês" da etapa 5 vai contar só a parcela.
- Regras do spec, copiadas:
  - "compra até o fechamento entra na fatura deste mês, depois dele entra na do mês seguinte" (a compra feita no próprio dia do fechamento entra);
  - "o valor digitado é o **total**. As parcelas são divididas por igual, e a primeira fica com os centavos que sobram";
  - assinatura: "cobra todo mês no mesmo dia da primeira cobrança. Se o mês não tiver esse dia, cobra no último dia do mês";
  - o pagamento da fatura "tira o valor do saldo, mas **não conta como 'saiu'**".
- Decisões do Claude, que o Gustavo pode trocar:
  - Parcelas: de 2 a 48, só em cartão de crédito e só em saída.
  - Assinatura: só saída. Pode ser em conta corrente ou em cartão.
    - Desativada, não volta a ser ativada. Para voltar a cobrar, cria-se uma nova, para não cobrar de uma vez os meses em que ficou parada.
    - Editar uma assinatura muda o título, o valor e a categoria só das próximas cobranças.
    - Cada cobrança já lançada é uma transação comum, que pode ser editada sozinha.
  - O dia em que a fatura fecha é o dia de fechamento do cartão. Se esse dia não existir no mês, vale o último dia.
    - O vencimento cai no mesmo mês do fechamento quando `dia_vencimento > dia_fechamento`. Senão, cai no mês seguinte.
  - Situações da fatura:
    - `paga`: o restante é ≤ 0;
    - `aberta`: a primeira fatura com fechamento ≥ hoje;
    - `futura`: as faturas com fechamento depois da aberta;
    - `fechada`: já fechou e ainda não venceu;
    - `vencida`: já venceu e não foi paga.
- Fora desta etapa:
  - saldo e totais (etapa 5);
  - pagamento de fatura no histórico de Transações (ele aparece só dentro da fatura);
  - transferência entre contas.
- Arquivos novos entram em `CASCA` no `sw.js`, com `VERSAO = 'v5'`.

## Review Focus

1. **Parcela no fim do mês e perto da meia-noite.**
   - Uma compra de 31/01 às 23:30 em 3x tem parcelas em 31/01, 28/02 (ou 29/02 em ano bissexto) e 31/03, todas às 23:30.
   - A soma dos meses é feita na hora local, nunca em UTC.
   - Conferência da Tarefa 2 (`somar_meses`).
2. **Fatura no dia do fechamento e em meses curtos.**
   - Fechamento no dia 10: uma compra em 10/11 às 23:59 entra na fatura de novembro; uma em 11/11 às 00:00, na de dezembro.
   - Fechamento no dia 31: uma compra em 28/02 entra na fatura de fevereiro.
   - Vencimento no dia 5 com fechamento no dia 28: vence no mês seguinte.
   - Conferência da Tarefa 2.
3. **Centavos da divisão.**
   - R$ 100,00 em 3x dá 33,34 + 33,33 + 33,33, e a soma das parcelas na visão é igual ao total.
   - O banco recusa um valor menor que o número de parcelas (ex.: R$ 0,02 em 3x), e o formulário avisa antes.
   - Conferência da Tarefa 2 e teste da Tarefa 3.
4. **Assinatura sem cobrança dupla.**
   - Chamar `cobrar_assinaturas()` duas vezes, ou de dois aparelhos, não duplica nada, porque `unique (assinatura_id, ciclo)` segura.
   - Mudar a data de uma cobrança não faz a função lançar aquela cobrança de novo.
   - Uma assinatura que começou no dia 31 cobra em 30/04 e volta para 31/05.
   - Depois de desativada, não cobra mais.
   - Verificação na Tarefa 4.
5. **Fatura com estorno, pagamento parcial e pagamento a mais.**
   - Uma entrada no cartão diminui o total.
   - Pagar só uma parte deixa a fatura "fechada" ou "vencida", com o restante certo.
   - Pagar a mais deixa a fatura "paga", e o restante negativo aparece como crédito.
   - Um pagamento continua aparecendo mesmo se todas as compras daquela fatura forem excluídas.
   - Testes da Tarefa 3 e verificação na Tarefa 5.

---

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `sql/03_faturas.sql`, `sql/03_faturas_conferencia.sql` | Funções de calendário, colunas novas, gatilho da fatura, `assinaturas`, `pagamentos_fatura`, as visões `lancamentos`, `faturas` e `categorias_usadas`, o índice e a conferência |
| `javascript/transacoes-regras.js` (modify) | Validar a opção "Repetir" (Não / Parcelada / Assinatura) e o número de parcelas |
| `javascript/faturas-regras.js` | Pura: a situação de cada fatura e qual fatura mostrar primeiro |
| `javascript/assinaturas.js` | `cobrarAssinaturas()` e o diálogo "Assinaturas" (lista, editar, desativar) |
| `javascript/faturas.js` | O diálogo da fatura de um cartão: navegar entre faturas, itens, pagamentos e "Pagar fatura" |
| `javascript/transacoes.js` (modify) | Ler de `lancamentos`, mostrar "2/7" e "Assinatura", o campo "Repetir", categorias de `categorias_usadas` |
| `javascript/contas.js` (modify) | Botão "Fatura" nos cartões e a mensagem de exclusão para assinaturas e pagamentos |
| `javascript/testes/faturas-regras.test.js`, `javascript/testes/transacoes-regras.test.js` | Testes |
| `docs/mockups/etapa-4.html`, `docs/testes/etapa-4.md` | Mockup e roteiro |
| Modify: `css/estilo.css`, `sw.js` | Estilo e casca |

---

### Task 1: Mockup (aprovação do Gustavo)

**Files:** Create `docs/mockups/etapa-4.html`, usando `../../css/estilo.css`, como nos mockups anteriores.

- [ ] **Step 1: Montar o mockup**, em 360 px e em 1280 px:
  - **Formulário de transação.** Abaixo da conta, um segmento "Repetir: Não · Parcelada · Assinatura".
    - "Parcelada" só aparece quando a conta escolhida é um cartão. Ela mostra o campo "Parcelas" (2 a 48) e o texto "Valor total da compra".
    - "Assinatura" mostra "Cobra todo dia 15 até você desativar". O dia vem da data escolhida.
    - Na edição de uma parcelada aparece "Parcela 2 de 7. Salvar muda a compra toda.", e o segmento some.
  - **Histórico.** O item de parcela mostra "Notebook" com a etiqueta "2/7". O item de assinatura mostra a etiqueta "Assinatura".
  - **Transações.** No topo, um botão secundário "Assinaturas" abre um diálogo:
    - cada assinatura com valor, conta e "todo dia N";
    - as ativas primeiro e as desativadas apagadas;
    - tocar abre a edição (título, valor e categoria) com o botão "Desativar".
  - **Contas e cartões.** Cada cartão ganha uma linha "Fatura aberta R$ 320,00 · vence 10/12" e um botão "Fatura".
  - **Diálogo da fatura.**
    - Topo: "‹ dez 2026 ›" com uma etiqueta de situação (Aberta, Futura, Fechada, Vencida ou Paga).
    - Total, "Fecha 05/12 · Vence 10/12", "Pago R$ X" e "Falta R$ Y" (ou "Crédito R$ Y").
    - Lista de itens no formato do histórico (com "2/7").
    - Lista de pagamentos.
    - Botão laranja "Pagar fatura", que abre o formulário de pagamento: conta corrente, valor (com o que falta já preenchido), data e hora.
  - **Estados vazios:**
    - cartão sem compras: "Nenhuma compra neste cartão ainda.";
    - pagar sem ter conta corrente cadastrada: "Cadastre uma conta corrente para pagar a fatura.".
- [ ] **Step 2: Mostrar ao Gustavo e ajustar até ele aprovar.** Registrar as escolhas no comentário do topo.
- [ ] **Step 3: Commit:** `git commit -m "docs: mockup da etapa 4 aprovado"`.

---

### Task 2: SQL — calendário, faturas, assinaturas e pagamentos

**Files:** Create `sql/03_faturas.sql` e `sql/03_faturas_conferencia.sql`.

**Interfaces:**
- **Produces (funções)**, todas `immutable` ou `stable` e com `set search_path = ''`:
  - `public.dia_no_mes(mes date, dia int) returns date`: o dia `dia` do mês de `mes`, ou o último dia desse mês se ele for menor.
  - `public.somar_meses(quando timestamptz, meses int) returns timestamptz`: soma os meses na hora local, com `((quando at time zone 'America/Sao_Paulo') + make_interval(months => meses)) at time zone 'America/Sao_Paulo'`. O `timestamp` sem fuso já corta 31/01 + 1 mês para 28/02.
  - `public.fatura_da_compra(quando timestamptz, dia_fechamento int) returns date`: devolve o 1º dia do mês em que a fatura fecha. Se a data local for ≤ `dia_no_mes(mês dela, dia_fechamento)`, é o mês da compra; senão, o mês seguinte.
- **Produces (`transacoes`)**:
  - Colunas novas:
    - `parcelas smallint not null default 1 check (parcelas between 1 and 48)`;
    - `fatura date`, preenchida pelo gatilho; é a fatura da 1ª parcela;
    - `assinatura_id uuid`;
    - `ciclo smallint`.
  - `check (valor >= parcelas)`.
  - `unique (assinatura_id, ciclo)`.
  - FK composta `(assinatura_id, user_id) → assinaturas (id, user_id) on delete restrict`.
  - Índice `transacoes_por_conta on (conta_id, data_hora)`.
- **Produces (gatilho `transacoes_fatura`)**: roda `before insert or update of conta_id, data_hora, parcelas, tipo` e chama a função `public.preencher_fatura()`. Ela lê `tipo` e `dia_fechamento` da conta, filtrando por `id` e `user_id`:
  - Se for cartão: `new.fatura := fatura_da_compra(new.data_hora, dia_fechamento)`.
  - Senão: `new.fatura := null`. Se `new.parcelas > 1`, faz `raise exception 'Parcelar só em cartão de crédito.'`.
  - Se `new.parcelas > 1` e `new.tipo = 'entrada'`, faz `raise exception 'Só uma saída pode ser parcelada.'`.
  - Logo depois de criar o gatilho, o arquivo preenche as linhas antigas: `update public.transacoes set data_hora = data_hora where fatura is null;`. O update aciona o gatilho.
- **Produces (tabela `assinaturas`)**:
  - Colunas:
    - `id`;
    - `user_id`;
    - `conta_id`;
    - `titulo` (1 a 60);
    - `valor` (> 0 e < 10^14);
    - `categoria` (1 a 30);
    - `inicio timestamptz not null`, que é a 1ª cobrança;
    - `ativa boolean not null default true`;
    - `criado_em`.
  - FK composta para `contas` com `restrict`.
  - `unique (id, user_id)`.
  - Gatilho que recusa `ativa` voltando de `false` para `true` (`'Assinatura desativada não volta; crie uma nova.'`).
- **Produces (função `public.cobrar_assinaturas() returns integer`)**:
  - Roda como `security invoker`, então o RLS vale.
  - Para cada assinatura ativa com `user_id = auth.uid()`, insere uma cobrança para cada `k` de `0` até o número de meses entre `inicio` e agora (em hora local) em que `somar_meses(inicio, k) <= now()`.
  - Cada cobrança é: `tipo 'saida'`, `data_hora = somar_meses(inicio, k)`, `assinatura_id`, `ciclo = k`, com título, valor, categoria e conta tirados da assinatura.
  - Usa `on conflict (assinatura_id, ciclo) do nothing` e devolve quantas inseriu.
  - O app pode chamá-la (`grant execute`).
- **Produces (tabela `pagamentos_fatura`)**:
  - Colunas:
    - `id`;
    - `user_id`;
    - `cartao_id`;
    - `fatura date not null`;
    - `conta_id`;
    - `valor` (> 0 e < 10^14);
    - `data_hora timestamptz not null`;
    - `criado_em`.
  - Duas FKs compostas para `contas` com `restrict`.
  - `shortcut: o tipo (cartão / conta corrente) é conferido só no app; se aparecer pagamento errado, pôr um gatilho.`
- **Produces (visão `lancamentos`)**: `transacoes` cruzada com `generate_series(1, parcelas) as parcela`. Colunas:
  - `id`, `user_id`, `conta_id`, `titulo`, `tipo`, `categoria`, `assinatura_id`;
  - `parcela`, `parcelas`;
  - `data_compra` (a `data_hora` original);
  - `data_hora = somar_meses(data_hora, parcela - 1)`;
  - `fatura = (fatura + make_interval(months => parcela - 1))::date`;
  - `valor`: na parcela 1, `valor - (parcelas - 1) * (valor / parcelas)`; nas outras, `valor / parcelas` (divisão inteira).
  - `shortcut: filtro por data_hora calculada não usa índice; se ficar lento com muitos anos de dados, guardar as parcelas como linhas.`
- **Produces (visão `faturas`)**: une as chaves `(user_id, cartao_id, fatura)` de `lancamentos` (só onde `fatura is not null`) e de `pagamentos_fatura`, num `full join` de duas CTEs agrupadas. Colunas:
  - `cartao_id`, `fatura`;
  - `total`: saídas − entradas, ou 0;
  - `pago`, ou 0;
  - `fechamento = dia_no_mes(fatura, dia_fechamento)`;
  - `vencimento`: `dia_no_mes(fatura, dia_vencimento)` se `dia_vencimento > dia_fechamento`; senão, `dia_no_mes(fatura + 1 mês, dia_vencimento)`.
- **Produces (visão `categorias_usadas`)**: `select distinct on (lower(categoria)) categoria from transacoes order by lower(categoria), criado_em desc`.
- **Modify (`public.bloquear_troca_de_tipo()`)**: também barra a troca de tipo quando existem `assinaturas` ou `pagamentos_fatura` daquela conta (`cartao_id` ou `conta_id`).

- [ ] **Step 1: Escrever `03_faturas.sql`** na ordem: funções → `assinaturas` → colunas, FK e índice em `transacoes` → gatilhos → preenchimento das linhas antigas → `pagamentos_fatura` → visões → grants. Comentar cláusula por cláusula. Explicar:
  - por que `security_invoker`: "sem isso, a visão vê as linhas de todo mundo";
  - por que a fatura fica guardada: "mudar o fechamento do cartão não muda faturas passadas";
  - por que `ciclo`: "editar a data de uma cobrança não faz ela ser cobrada de novo".
- [ ] **Step 2: Escrever a conferência** no formato de `02_transacoes_conferencia.sql`: `item`, `esperado`, `encontrado`, `OK`/`CONFERIR`. Itens de estrutura:
  - RLS e 4 políticas em `assinaturas` e em `pagamentos_fatura`;
  - permissões de `anon` = `'nenhuma'` nas duas tabelas e nas três visões;
  - `security_invoker` nas três visões: `reloptions` de `pg_class` contém `'security_invoker=on'`;
  - os gatilhos `transacoes_fatura` e o de `assinaturas` existem;
  - `select count(*) from transacoes t join contas c on c.id = t.conta_id where c.tipo = 'credito' and t.fatura is null` = `'0'`.

  Itens de cálculo, com os valores exatos:

```sql
dia_no_mes('2027-02-01', 31)                                         = '2027-02-28'
dia_no_mes('2028-02-01', 31)                                         = '2028-02-29'
somar_meses('2027-01-31 23:30-03', 1) at time zone 'America/Sao_Paulo' = '2027-02-28 23:30:00'
somar_meses('2027-01-31 23:30-03', 2) at time zone 'America/Sao_Paulo' = '2027-03-31 23:30:00'
fatura_da_compra('2026-11-10 23:59-03', 10)                          = '2026-11-01'
fatura_da_compra('2026-11-11 00:00-03', 10)                          = '2026-12-01'
fatura_da_compra('2027-02-28 12:00-03', 31)                          = '2027-02-01'
fatura_da_compra('2026-12-31 22:00-03', 10)                          = '2027-01-01'
-- divisão: 10000 em 3 → 3334, 3333, 3333 (mesma fórmula da visão, aplicada a valores fixos)
(select string_agg(case when p = 1 then 10000 - 2 * (10000 / 3) else 10000 / 3 end::text, ',' order by p)
   from generate_series(1, 3) p)                                    = '3334,3333,3333'
```

- [ ] **Step 3: Pausa com o Gustavo.** Ele roda `03_faturas.sql` e depois a conferência, e manda o print. Expected: todas as linhas **OK**.
- [ ] **Step 4: Conferir o acesso sem login** com `fetch …/rest/v1/assinaturas`, `…/pagamentos_fatura` e `…/lancamentos`, só com a chave pública. Expected: 401 ou lista vazia, nunca dados.
- [ ] **Step 5: Commit:** `git commit -m "feat: SQL de faturas, parceladas e assinaturas"`.

---

### Task 3: Regras puras — "Repetir" e situação da fatura

**Files:**
- Modify `javascript/transacoes-regras.js` e `javascript/testes/transacoes-regras.test.js`.
- Create `javascript/faturas-regras.js` e `javascript/testes/faturas-regras.test.js`.

**Interfaces:**
- **Produces:** `validarTransacao(dados)`.
  - `dados` ganha três campos:
    - `repetir`: `'nao'` | `'parcelada'` | `'assinatura'`, padrão `'nao'`;
    - `parcelas`: texto;
    - `tipoConta`: `'corrente'` | `'credito'`.
  - O retorno continua sendo `{ erros, registro }`.
  - `registro` ganha `parcelas` (número, 1 quando não é parcelada) e `repetir`.
  - Para assinatura, a tela monta a linha de `assinaturas` a partir do registro, com `inicio = data_hora`. `tipo` e `parcelas` não vão para essa tabela.
- **Produces:** `situacoesDasFaturas(faturas, hoje)`.
  - `faturas`: lista de `{ fatura: 'AAAA-MM-DD', fechamento: 'AAAA-MM-DD', vencimento: 'AAAA-MM-DD', total, pago }`, em qualquer ordem.
  - `hoje`: `'AAAA-MM-DD'`.
  - Devolve a lista em ordem crescente de `fatura`, e cada item ganha `restante = total - pago` e `situacao`, conforme as Global Constraints.
- **Produces:** `faturaParaMostrar(lista): number`.
  - `lista` é a saída de `situacoesDasFaturas`.
  - Devolve o índice da `'aberta'`. Se não houver, o da última `'vencida'` ou `'fechada'`. Senão, o último. Lista vazia devolve `-1`.

- [ ] **Step 1: Escrever os testes que falham** (a constante `ok` já existe no arquivo de teste):

```js
test('parcelada válida', () => {
  const r = validarTransacao({ ...ok, repetir: 'parcelada', parcelas: '7', tipoConta: 'credito', valor: '3.500,00' });
  assert.deepEqual(r.erros, {});
  assert.equal(r.registro.parcelas, 7);
  assert.equal(r.registro.valor, 350000);
});
test('parcelada: regras', () => {
  const p = { ...ok, repetir: 'parcelada', tipoConta: 'credito' };
  assert.equal(validarTransacao({ ...p, parcelas: '1' }).erros.parcelas, 'De 2 a 48 parcelas.');
  assert.equal(validarTransacao({ ...p, parcelas: '49' }).erros.parcelas, 'De 2 a 48 parcelas.');
  assert.equal(validarTransacao({ ...p, parcelas: '2,5' }).erros.parcelas, 'De 2 a 48 parcelas.');
  assert.equal(validarTransacao({ ...p, parcelas: '3', valor: '0,02' }).erros.valor, 'Valor pequeno demais para 3 parcelas.');
  assert.equal(validarTransacao({ ...p, parcelas: '3', tipoConta: 'corrente' }).erros.repetir, 'Parcelar só em cartão de crédito.');
  assert.equal(validarTransacao({ ...p, parcelas: '3', tipo: 'entrada' }).erros.repetir, 'Só uma saída pode ser parcelada.');
});
test('assinatura só de saída; sem repetir = 1 parcela', () => {
  assert.equal(validarTransacao({ ...ok, repetir: 'assinatura', tipo: 'entrada' }).erros.repetir, 'Assinatura é sempre uma saída.');
  assert.equal(validarTransacao({ ...ok, repetir: 'assinatura', tipoConta: 'corrente' }).registro.repetir, 'assinatura');
  assert.equal(validarTransacao(ok).registro.parcelas, 1);
});
```

```js
// faturas-regras.test.js
const f = (fatura, fechamento, vencimento, total, pago = 0) => ({ fatura, fechamento, vencimento, total, pago });
test('situações em volta de hoje', () => {
  const lista = situacoesDasFaturas([
    f('2027-01-01', '2027-01-05', '2027-01-12', 9000),
    f('2026-10-01', '2026-10-05', '2026-10-12', 5000, 5000),
    f('2026-11-01', '2026-11-05', '2026-11-12', 7000, 2000),
    f('2026-12-01', '2026-12-05', '2026-12-12', 8000),
  ], '2026-11-29');
  assert.deepEqual(lista.map((x) => x.situacao), ['paga', 'vencida', 'aberta', 'futura']);
  assert.equal(lista[1].restante, 5000);
  assert.equal(faturaParaMostrar(lista), 2);
});
test('fechada antes do vencimento; o dia do fechamento ainda é aberta', () => {
  assert.equal(situacoesDasFaturas([f('2026-11-01', '2026-11-25', '2026-12-02', 100)], '2026-11-29')[0].situacao, 'fechada');
  assert.equal(situacoesDasFaturas([f('2026-11-01', '2026-11-29', '2026-12-06', 100)], '2026-11-29')[0].situacao, 'aberta');
});
test('pagar a mais ou estorno maior deixam paga, com restante negativo', () => {
  const [x] = situacoesDasFaturas([f('2026-10-01', '2026-10-05', '2026-10-12', 5000, 6000)], '2026-11-29');
  assert.deepEqual([x.situacao, x.restante], ['paga', -1000]);
  assert.equal(situacoesDasFaturas([f('2026-12-01', '2026-12-05', '2026-12-12', -300)], '2026-11-29')[0].situacao, 'paga');
});
test('sem aberta mostra a última não paga; vazia = -1', () => {
  const lista = situacoesDasFaturas([f('2026-09-01', '2026-09-05', '2026-09-12', 100),
    f('2026-10-01', '2026-10-05', '2026-10-12', 100, 100)], '2026-11-29');
  assert.equal(faturaParaMostrar(lista), 0);
  assert.equal(faturaParaMostrar([]), -1);
});
```

- [ ] **Step 2: Rodar e ver falhar.** Run: `npm test`. Expected: FAIL.
- [ ] **Step 3: Implementar.**
  - As datas `'AAAA-MM-DD'` são comparadas como texto, o que funciona porque o formato é fixo.
  - O erro de parcelas vai na chave `repetir` quando depende do tipo de conta ou do tipo de transação, e na chave `parcelas` quando é sobre o número em si.
  - Para conferir o número de parcelas, use `^\d+$`.
- [ ] **Step 4: Rodar e ver passar.** Run: `npm test`. Expected: todos passando (43 + os novos).
- [ ] **Step 5: Commit:** `git commit -m "feat: regras de parcelada, assinatura e situação da fatura"`.

---

### Task 4: Transações com parcelas e assinaturas

**Files:**
- Create `javascript/assinaturas.js`.
- Modify `javascript/transacoes.js`, `css/estilo.css` e `sw.js` (adicionar `assinaturas.js`, `faturas.js` e `faturas-regras.js` em `CASCA`; `VERSAO = 'v5'`).

**Interfaces:**
- **Consumes:** as visões e funções da Tarefa 2, `validarTransacao` da Tarefa 3 e os ajudantes de `formulario.js`.
- **Produces (`assinaturas.js`):**
  - `export async function cobrarAssinaturas(): Promise<void>`:
    - chama `banco.rpc('cobrar_assinaturas')`;
    - se der erro, só faz `console.warn`, porque a próxima abertura tenta de novo;
    - guarda numa variável do módulo a promessa em andamento, para duas telas não chamarem ao mesmo tempo.
  - `export function abrirAssinaturas(aoMudar: () => void): void`: abre o diálogo da lista. Depois de salvar ou desativar, chama `aoMudar` para a tela redesenhar.
  - Desativar: chama `cobrarAssinaturas()` antes, para lançar o que já venceu, e depois `update({ ativa: false })`.

- [ ] **Step 1: Mudar a leitura do histórico.**
  - `carregar()` passa a ler de `banco.from('lancamentos')`, com os mesmos filtros. A contagem do estado vazio continua em `transacoes`.
  - `desenharTransacoes` chama `await cobrarAssinaturas()` antes de carregar.
  - As sugestões de categoria vêm de `banco.from('categorias_usadas').select('categoria')`. Elas se juntam a `CATEGORIAS_PADRAO` sem repetir, comparando em minúsculas.
  - A chave de cada item na lista é `id + '-' + parcela`.
- [ ] **Step 2: Mostrar as etiquetas no item:** `"2/7"` quando `parcelas > 1` e `"Assinatura"` quando há `assinatura_id`. Use a classe `.etiqueta`, nova em `estilo.css`, em tinta sobre `#f3f0e8`, nunca em laranja.
- [ ] **Step 3: Adaptar o formulário, seguindo o mockup.**
  - O segmento "Repetir" envia `repetir`.
  - "Parcelada" só aparece quando a conta escolhida é `credito`. Trocar a conta para uma corrente volta o segmento para "Não".
  - O campo `parcelas` só é enviado quando o segmento está em "Parcelada".
  - `tipoConta` vem da conta escolhida.
  - Ao salvar com "Assinatura": `insert` em `assinaturas` (`conta_id`, `titulo`, `valor`, `categoria`, `inicio`) → `cobrarAssinaturas()` → redesenha.
  - Ao salvar sem assinatura: `insert` ou `update` em `transacoes`, com `parcelas`.
  - Tocar numa parcela busca a linha inteira em `transacoes` pelo `id` e abre a compra toda, com o aviso do mockup. Excluir apaga a compra inteira, e o `confirm` diz isso: "Excluir a compra inteira (7 parcelas)?".
  - Na edição, o segmento "Repetir" fica escondido. Na edição de uma parcelada, o campo `parcelas` continua visível.
  - Erros do banco mostram a mensagem do próprio banco quando ela vem de um `raise exception` nosso (código `P0001`). Fora isso, mostram a mensagem padrão de salvar.
- [ ] **Step 4: Diálogo "Assinaturas"**, aberto pelo botão do topo. Segue o padrão `<dialog>` e `formulario.js` da etapa 2, com o conteúdo descrito no mockup.
- [ ] **Step 5: Verificar no navegador** (localhost, logado, só com dados TESTE):
  - Uma compra de R$ 100,00 em 3x, em 31/01/2027 às 23:30, mostra 1/3 R$ 33,34 em jan, 2/3 R$ 33,33 em 28/02 às 23:30 e 3/3 em 31/03.
  - Editar a compra para 4x refaz as parcelas.
  - Excluir apaga as 4.
  - Uma assinatura com início no dia 31 de três meses atrás gera as cobranças com os dias certos (ex.: 31/08, 30/09, 31/10).
  - Recarregar a página duas vezes não duplica nada.
  - Mudar a data de uma cobrança e recarregar não traz a cobrança antiga de volta.
  - Desativar e recarregar não gera cobrança nova.
  - Parcelar numa conta corrente pelo console (`insert` direto) é recusado com "Parcelar só em cartão de crédito.".
  - Em 360 px não há rolagem lateral.
  - Por fim, apagar os dados TESTE. Uma assinatura TESTE só sai depois de apagar as cobranças dela (o `restrict` segura), por meio do console.
- [ ] **Step 6: Rodar a suíte.** Run: `npm test`. Expected: tudo passando.
- [ ] **Step 7: Commit:** `git commit -m "feat: parceladas e assinaturas nas transações"`.

---

### Task 5: Fatura do cartão e pagamento

**Files:**
- Create `javascript/faturas.js`.
- Modify `javascript/contas.js` e `css/estilo.css`.

**Interfaces:**
- **Consumes:** as visões `faturas` e `lancamentos`, a tabela `pagamentos_fatura`, `situacoesDasFaturas` e `faturaParaMostrar` da Tarefa 3, `cobrarAssinaturas()` da Tarefa 4, `agora()` e `formatarReais`.
- **Produces:** `export async function abrirFatura(cartao: { id, descricao, banco }, contasCorrentes: Array<{ id, descricao }>, aoMudar: () => void): Promise<void>`.

- [ ] **Step 1: Implementar `abrirFatura`.**
  - Chama `cobrarAssinaturas()`.
  - Lê `faturas` com `eq('cartao_id', id)` e passa o resultado por `situacoesDasFaturas(…, agora().data)`.
  - Começa no índice de `faturaParaMostrar`. "‹ ›" anda pela lista; nas pontas, o botão fica desligado.
  - Para a fatura escolhida, lê `lancamentos` com `eq('conta_id', id).eq('fatura', fatura)` e `pagamentos_fatura` com `eq('cartao_id', id).eq('fatura', fatura)`.
  - "Pagar fatura" abre o formulário de pagamento:
    - o valor vem preenchido com o restante, se ele for > 0;
    - o valor é validado com `lerReais` (> 0);
    - a data e a hora são montadas com `paraDataHora`;
    - salvar faz `insert` em `pagamentos_fatura`, com `cartao_id`, `fatura`, `conta_id`, `valor` e `data_hora`.
  - Sem conta corrente cadastrada, mostra o aviso do mockup no lugar do formulário.
  - Tocar num pagamento abre um `confirm('Excluir este pagamento de R$ X?')` e depois faz o `delete`.
  - Depois de cada mudança, lê de novo e fica na mesma fatura.
- [ ] **Step 2: Mudar `contas.js`.**
  - Nos cartões, mostrar a linha "Fatura aberta R$ X · vence dd/mm". Ela vem de uma única leitura de `faturas` para todos os cartões, passada por `situacoesDasFaturas`. Sem fatura aberta, a linha não aparece.
  - O botão "Fatura" chama `abrirFatura`.
  - O erro `23503` passa a mostrar `'Esta conta tem transações, assinaturas ou pagamentos ligados a ela. Exclua-os antes.'`.
- [ ] **Step 3: Verificar no navegador** (logado, com dados TESTE num cartão TESTE com fechamento no dia 5 e vencimento no dia 12):
  - Uma compra em 3x aparece em três faturas seguidas.
  - Um estorno (entrada) diminui o total.
  - Um pagamento parcial deixa a fatura com "Falta R$ Y".
  - Pagar o resto deixa a fatura "Paga".
  - Pagar a mais mostra "Crédito R$ Y".
  - Excluir as compras deixa a fatura aparecendo só com o pagamento.
  - Excluir o pagamento.
  - Simular falha de rede (`banco.rest.fetch`) ao pagar: aparece a mensagem de conexão e o formulário continua preenchido.
  - Tentar excluir um cartão que tem pagamento mostra a mensagem nova.
  - Em 360 px não há rolagem lateral.
  - Por fim, apagar tudo que é TESTE. As contas reais do Gustavo ficam intactas.
- [ ] **Step 4: Rodar a suíte.** Run: `npm test`.
- [ ] **Step 5: Commit:** `git commit -m "feat: fatura do cartão com pagamento"`.

---

### Task 6: Roteiro, revisão e publicação

- [ ] **Step 1:** Escrever `docs/testes/etapa-4.md` no formato da etapa 3. Itens:
  - uma compra parcelada real, inclusive uma antiga (com parcelas já passadas aparecendo em faturas antigas);
  - uma assinatura real;
  - abrir a fatura do cartão e conferir com o app do banco;
  - pagar a fatura;
  - "Parcelada" sumindo numa conta corrente;
  - modo avião ao pagar;
  - os mesmos dados no PC.
- [ ] **Step 2:** Revisão final do branch (revisor novo, mais o fix pass).
- [ ] **Step 3:** Publicar com o "pode" do Gustavo (`merge` no `main` e `git push`) e conferir que o site serve o sw `v5`.
- [ ] **Step 4:** O Gustavo executa o roteiro. O que falhar é corrigido antes de fechar a etapa.
