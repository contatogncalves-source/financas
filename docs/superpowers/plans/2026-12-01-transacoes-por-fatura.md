# Transações — modo "Por fatura" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Em Transações, escolher um cartão no modo "Por fatura" e ver exatamente o que está na fatura de cada mês, com um resumo (total, pago, falta, fechamento, vencimento, situação) e o botão "Abrir fatura ›".

**Architecture:** Sem SQL. A lista passa a ter um segundo jeito de consultar `lancamentos`: no modo "Por fatura", `conta_id = cartão` e `fatura = 'AAAA-MM-01'` (a coluna `fatura` já existe na visão, uma por parcela). O resumo vem da visão `faturas`, com a situação de `situacoesDasFaturas`. A regra "qual mês abrir ao entrar no modo" é uma função pura, testada.

**Tech Stack:** HTML, CSS e JS sem build; `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-01-transacoes-por-fatura-design.md` (a autoridade).

## Global Constraints

- Regras das etapas anteriores: comentário de estudo em português, `textContent` para texto do banco, laranja só nos botões principais (nenhum novo aqui).
- O modo "Por data" fica **exatamente** como é hoje.
- Valores do spec, copiados:
  - o seletor só aparece se houver cartão de crédito; tem "Por data" (padrão) e "Fatura · <cartão>" para cada cartão;
  - no modo "Por fatura" o mês é o **mês da fatura** (dezembro = a que fecha em dezembro); os filtros de dia e de conta ficam desligados; categoria e tipo continuam;
  - ao entrar no modo, o mês é o da fatura "atual" do cartão (a aberta; senão a última fechada ou vencida; senão a última), a mesma regra de `faturaParaMostrar`; cartão sem faturas: o mês de hoje;
  - resumo no topo: total, pago, falta, fecha/vence, situação, e "Abrir fatura ›"; sem itens: "Nada nesta fatura.";
  - "Limpar filtros" volta para "Por data"; o modo vale enquanto o app está aberto.

## Review Focus

1. **Fatura certa.** Dezembro por fatura traz o que está na fatura de dezembro (parcela 8/12 do Carro), e janeiro traz a 9/12; o total do resumo bate com o da tela da fatura. Verificação na Tarefa 2.
2. **Modo "Por data" intacto.** Mesma lista de antes; "Limpar filtros" e voltar à tela não deixam o modo "Por fatura" preso com o mês errado. Verificação na Tarefa 2.
3. **Cartão sem faturas, fatura sem itens, sem internet.** Nenhum erro na tela; as mensagens de sempre. Verificação na Tarefa 2.
4. **Respostas atrasadas.** Trocar de cartão ou de mês rápido não mistura listas (o contador de pedido já existente vale também para o resumo).

---

### Task 1: Regra pura — mês da fatura atual

**Files:** Modify `javascript/faturas-regras.js`, `javascript/testes/faturas-regras.test.js`

**Interfaces:**
- Produces: `mesDaFaturaAtual(faturasDoCartao, hoje, mesDeHoje): 'AAAA-MM'`.
  - `faturasDoCartao` = linhas da visão `faturas` (`fatura`, `fechamento`, `vencimento`, `total`, `pago`); `hoje` = 'AAAA-MM-DD'; `mesDeHoje` = 'AAAA-MM'.
  - Usa `situacoesDasFaturas` e `faturaParaMostrar`. Lista vazia: devolve `mesDeHoje`. Senão: o `fatura.slice(0, 7)` da escolhida.

- [ ] **Step 1: Testes** (RED primeiro): com uma aberta → o mês dela; sem aberta e com uma vencida → o mês da última vencida; todas pagas → o mês da última; lista vazia → `mesDeHoje`.
- [ ] **Step 2: Rodar e ver falhar** (`npm test`). **Step 3: Implementar. Step 4: rodar. Step 5: Commit.**

---

### Task 2: A tela

**Files:** Modify `javascript/transacoes.js`, `css/estilo.css`

- [ ] **Step 1: Estado e seletor.** Em `filtro`, o campo novo `fatura` ('' = por data, ou o id do cartão). Em `desenharFiltros`, o `<select class="filtro-visao">` na linha principal (depois do mês), só se houver cartão; mudar de opção:
  - define `filtro.fatura`, zera `filtro.dia` e `filtro.conta_id`;
  - se escolheu um cartão, busca as faturas dele (visão `faturas`) e define `filtro.mes` com `mesDaFaturaAtual`;
  - desliga (`disabled`) os campos de dia e de conta enquanto o modo estiver ligado, e chama `carregar()`.
  - `limparFiltros` zera também `filtro.fatura`.
  - A condição do começo de `desenharTransacoes` (voltar ao mês de hoje quando não há filtro) passa a considerar `filtro.fatura`, para o modo não perder o mês ao voltar à tela.
- [ ] **Step 2: Consulta.** Em `carregar()`, no modo "Por fatura": `lancamentos` com `.eq('conta_id', filtro.fatura).eq('fatura', `${filtro.mes}-01`)`, ordenado por `data_hora` decrescente, mais os filtros de categoria e de tipo; busca junto a visão `faturas` do cartão para o resumo. Os dois pedidos passam pelo mesmo `pedido` que descarta respostas atrasadas.
- [ ] **Step 3: Resumo no topo.** Função `desenharResumoDaFatura` (reaproveitando as classes `.resumo`, `.total`, `.linha` da etapa 4): título "Fatura de <mês> · <situação>", total, "Fecha dd/mm · Vence dd/mm", "Pago … · Falta …", botão "Abrir fatura ›" (chama `abrirFatura(cartão, contas correntes, carregar)` de `faturas.js`). Fatura sem itens e sem linha na visão: só "Nada nesta fatura.". Lista vazia no modo usa essa mensagem em vez dos avisos do modo "Por data".
- [ ] **Step 4: Rodar** `npm test`. **Commit.**

---

### Task 3: Verificar no navegador (login do Gustavo, só leitura)

- [ ] Sem criar nem apagar dados, com os cartões dele:
  - Review Focus 1: dezembro por fatura do Itaú Platinum mostra o Carro 8/12; janeiro, o 9/12; o total do resumo é o da tela da fatura;
  - Review Focus 2: "Por data" igual ao de antes (mesmos itens de dezembro por data); "Limpar filtros"; sair e voltar à tela;
  - Review Focus 3: cartão sem faturas (Nubank Roxinho), fatura sem itens, sem internet;
  - 375 px sem rolagem horizontal.
- [ ] **Commit** das correções que a verificação pedir.

---

### Task 4: Roteiro, revisão e publicação

- [ ] `docs/testes/etapa-10.md` curto (escolher o cartão, comparar a fatura com o banco, o botão "Abrir fatura ›", "Por data" igual, celular e computador). **Commit.**
- [ ] **Revisão final** do branch por um revisor no modelo mais capaz, com este Review Focus.
- [ ] **Publicar só depois do "pode"** do Gustavo: merge na `main`, push e conferir os arquivos no site.
