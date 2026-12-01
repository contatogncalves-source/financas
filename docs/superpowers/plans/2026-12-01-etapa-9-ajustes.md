# Etapa 9 — Três ajustes (fatura antiga, meta, pagamento a mais) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pagar uma fatura "já paga antes do app" sem mexer em conta nenhuma; pagar a mais abatendo a fatura seguinte; escolher a conta ao tirar dinheiro de uma meta; e a faixa de fatura mostrando o que falta.

**Architecture:**
- **Banco:** `pagamentos_fatura.conta_id` passa a aceitar vazio. A função `saldo_ate` (Início) desconta do saldo **só** os pagamentos com conta. A visão `faturas` não muda: um pagamento sem conta continua abatendo a fatura.
- **Pagamento a mais:** a tela divide o pagamento em duas linhas gravadas num pedido só: o que falta, na fatura paga, e o excedente na fatura seguinte. A regra é uma função pura, `dividirPagamento`, em `faturas-regras.js`.
- **Meta:** o formulário "Tirar" ganha o campo "Volta para". Não precisa de SQL.

**Tech Stack:** HTML, CSS e JS sem build; PostgreSQL (Supabase); `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-01-etapa-9-ajustes-design.md` (a autoridade).

## Global Constraints

- Regras das etapas anteriores: comentário de estudo em português, SQL comentado cláusula por cláusula, dinheiro em centavos, `textContent` para textos do banco, laranja só nos botões principais (aqui nenhum botão novo).
- `sql/09_pagamento_sem_conta.sql` pode ser rodado de novo. A função `saldo_ate` do 09 é **a do `sql/08_carteira.sql` com uma única mudança** no item 3c. Para não divergir, o corpo é copiado por script do 08 já corrigido.
- Rodar o `05` ou o `08` de novo depois do `09` desfaria a mudança: o 09 leva esse aviso no cabeçalho.
- Valores do spec, copiados:
  - o pagamento sem conta **não** mexe em nenhuma conta, mas **abate** a fatura (também nas projeções do `saldo_ate`, item 3d);
  - pagar a mais grava duas linhas de uma vez (tudo ou nada): o que falta na fatura paga e o excedente na **fatura seguinte**, com a mesma conta e a mesma data; o saldo cai o total digitado;
  - pagar até o que falta (ou menos) grava uma linha só;
  - "Tirar" da meta: o campo "Volta para" lista contas e cartões, com a conta do último aporte marcada; só exige guardado > 0;
  - a faixa "Fatura aberta" mostra o que **falta** (restante), não o total;
  - sem conta corrente cadastrada, "Pagar fatura" não é bloqueado.

## Review Focus

1. **Saldo.** Pagamento sem conta: "Saldo hoje" igual. Pagamento com conta: cai o valor. "Entrou/Saiu" do mês não muda em nenhum dos dois. Verificação na Tarefa 4.
2. **Pagamento a mais.** Duas linhas que somam o digitado; o saldo cai o total; a fatura seguinte aparece com o excedente abatido; se a seguinte ainda não existe, aparece como fatura só com pagamento ("Crédito"), sem quebrar a tela. Teste da Tarefa 1 e verificação na Tarefa 4.
3. **Virada do ano.** Excedente de uma fatura de dezembro vai para janeiro do ano seguinte. Teste da Tarefa 1.
4. **Meta.** "Tirar" para outra conta e para um cartão (crédito na fatura); o botão Tirar aparece com guardado > 0. Verificação na Tarefa 4.
5. **Sem conta corrente.** "Pagar fatura" abre e só oferece "Já paga antes do app". Verificação na Tarefa 4.

---

### Task 1: Regra pura — dividir o pagamento

**Files:** Modify `javascript/faturas-regras.js`, `javascript/testes/faturas-regras.test.js`

**Interfaces:**
- Produces: `dividirPagamento(valor, restante, fatura): { fatura: 'AAAA-MM-01', valor: number }[]`.
  - `valor` e `restante` em centavos; `fatura` = o dia 1º do mês da fatura paga.
  - Se `restante <= 0` ou `valor <= restante`: `[{ fatura, valor }]`.
  - Senão: `[{ fatura, valor: restante }, { fatura: <1º do mês seguinte>, valor: valor − restante }]`.
  - Reaproveita `mesVizinho` de `inicio-regras.js` para o mês seguinte.

- [ ] **Step 1: Testes** (RED primeiro):
  - valor menor e valor igual ao restante: uma linha;
  - valor maior: duas linhas que somam o digitado (ex.: 15000 sobre restante 10000 → 10000 + 5000);
  - `fatura: '2026-12-01'` com excedente → segunda linha em `'2027-01-01'`;
  - `restante` zero ou negativo: uma linha com o valor todo.
- [ ] **Step 2: Rodar e ver falhar.** Run: `npm test`. Expected: FAIL.
- [ ] **Step 3: Implementar. Step 4: rodar** (`npm test`, tudo verde). **Step 5: Commit.**

---

### Task 2: SQL — pagamento sem conta

**Files:** Create `sql/09_pagamento_sem_conta.sql`. Modify `sql/08_carteira.sql` (item 3c) e `sql/03_faturas.sql` (definição de `conta_id`).

- [ ] **Step 1: Item 3c do `saldo_ate` no `08`** passa a somar só `p.conta_id is not null`, com comentário. No `03`, `conta_id uuid` sem `not null` e o comentário "vazio = já paga antes do app".
- [ ] **Step 2: Escrever o 09** (por script, copiando o corpo de `saldo_ate` do 08 já corrigido):
  - `alter table public.pagamentos_fatura alter column conta_id drop not null;` (a chave composta com `conta_id` vazio é ignorada pelo PostgreSQL, então não há mais nada a mudar);
  - `create or replace function public.saldo_ate(...)` igual ao do 08;
  - cabeçalho com o aviso de rodar depois do 08 e não rodar o 05 ou o 08 de novo;
  - no fim, a conferência (3 linhas "OK"): `conta_id` aceita vazio (`information_schema.columns.is_nullable = 'YES'`); `saldo_ate()` roda; o corpo da função tem o filtro (`prosrc like '%p.conta_id is not null%'`).
- [ ] **Step 3: O Gustavo roda o 09.** Expected: 3 linhas "OK".
- [ ] **Step 4: Commit.**

---

### Task 3: As telas

**Files:** Modify `javascript/faturas.js`, `javascript/metas.js`

- [ ] **Step 1: `faturas.js`:**
  - `abrirPagamento`: apaga o bloqueio "Cadastre uma conta corrente"; o select lista as contas correntes e, no fim, a opção **"Já paga antes do app"** (valor vazio); sem contas correntes, ela vem marcada. Frase de ajuda fixa sob o select: "Já paga antes do app" registra o pagamento sem mexer no saldo de nenhuma conta.
  - Frase de excedente (`.ajuda-excedente`), atualizada a cada tecla no valor: se `dividirPagamento` devolve duas linhas, "R$ X a mais vão abater a fatura de <mês>."; senão, vazia.
  - `salvarPagamento`: `validarTransacao` exige conta, então, no caso sem conta, passa um valor de enchimento só para a validação e grava `conta_id: null`. Faz **um** `insert` com o array de `dividirPagamento(valor, f.restante, f.fatura)` (tudo ou nada).
  - `itemDoPagamento`: conta vazia mostra "Já paga antes do app"; conta que não é mais corrente continua mostrando "?".
  - `faixaDaFatura`: `aberta.total` → `aberta.restante`.
- [ ] **Step 2: `metas.js`:** no "Tirar", mostrar o select (rótulo "Volta para", conta do último aporte marcada, ou a conta padrão da meta se não houver), esconder o parágrafo "Volta para: X", ajuda "A conta do último aporte vem marcada. No cartão, vira crédito na fatura."; o botão Tirar fica visível com `guardado > 0`.
- [ ] **Step 3: Rodar** `npm test`. **Commit.**

---

### Task 4: Verificar no navegador (login do Gustavo)

- [ ] Com dados TESTE (conta corrente e cartão), apagados no fim e deixando os do Gustavo intactos:
  - os 5 pontos do Review Focus;
  - conferir os saldos por diferença antes e depois;
  - sem internet: as mensagens de sempre;
  - 375 px sem rolagem horizontal.
- [ ] **Commit** das correções que a verificação pedir.

---

### Task 5: Roteiro, revisão e publicação

- [ ] `docs/testes/etapa-9.md`: registrar as faturas antigas do Carro como "Já paga antes do app" (e conferir que o saldo e a projeção do Início voltam ao normal); pagar a mais uma fatura de teste; "Tirar" de uma meta para outra conta; a faixa mostrando o que falta; modo avião; computador. **Commit.**
- [ ] **Revisão final** do branch com um revisor no modelo mais capaz, usando este Review Focus.
- [ ] **Publicar só depois do "pode"** do Gustavo: merge na `main`, push e conferir o site no ar.
