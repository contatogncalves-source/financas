# Etapa 6 — Metas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O Gustavo cria metas, guarda e tira dinheiro delas, e vê em cada uma o guardado, o que falta, o R$ por mês até o prazo e a situação (aberta, atrasada, concluída).

**Architecture:**
- **Aporte e retirada são transações comuns.** São linhas de `transacoes` com a coluna nova `meta_id` e a categoria reservada "Meta". Por isso, o saldo, o "Saiu", o gráfico e a fatura das etapas 4 e 5 já contam com elas sem mudança.
- **Os números ficam no banco** (`sql/06_metas.sql`):
  - a tabela `metas`;
  - a visão `metas_resumo`, com guardado, falta, R$ por mês, situação e "volta para";
  - gatilhos que impedem guardado negativo, gravam a data de conclusão uma única vez e bloqueiam excluir uma meta com dinheiro.
- **A tela** (`javascript/metas.js`) lê `metas_resumo` e grava em `metas` e `transacoes`.
- **Regras puras** em `javascript/metas-regras.js`, testadas no Node:
  - validar a meta e o movimento;
  - ordenar a lista;
  - escrever a nota.

**Tech Stack:** HTML, CSS e JS (módulos ES, sem build), supabase-js 2.45.4, PostgreSQL (Supabase) com gatilhos `plpgsql` e visão `security_invoker`, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-29-etapa-6-metas-design.md` (a autoridade desta etapa), que parte de `docs/superpowers/specs/2026-11-29-app-financas-design.md` (seção 6.4 e regra 8).

## Global Constraints

- **Regras das etapas 1 a 5 continuam valendo:**
  - sem build;
  - comentário de estudo em português em cada arquivo;
  - **SQL comentado cláusula por cláusula**;
  - dinheiro em centavos;
  - `valor` sempre positivo, e o sinal vem do `tipo`;
  - textos do banco entram na página com `textContent`.
- **Laranja** só em "+ Nova meta" (na lista) e em "Salvar" (nos formulários).
- **Tabela nova** segue o padrão:
  - `user_id default auth.uid()`;
  - RLS com 4 políticas;
  - `grant select, insert, update, delete … to authenticated`;
  - `revoke all … from anon`;
  - `revoke truncate, references, trigger … from authenticated`;
  - FK composta `(conta_id, user_id) → contas (id, user_id) on delete restrict`.
- **Visão nova** usa `with (security_invoker = on)`, com `revoke all` de `anon` e `authenticated` e depois só `grant select … to authenticated`.
- **Funções e gatilhos:**
  - `set search_path = ''`;
  - nenhum parâmetro com nome de coluna, que foi a lição de `contas.limite`;
  - "hoje" pelo relógio do banco: `(now() at time zone 'America/Sao_Paulo')::date`.
- **SQL:**
  - `sql/06_metas.sql` pode ser rodado de novo (`if not exists`, `create or replace`, `drop … if exists`);
  - a conferência **chama** as funções e a visão;
  - o Gustavo roda os dois arquivos e manda o resultado.
- **Regras do spec, copiadas:**
  - guardado = aportes − retiradas da meta, contando todas as datas;
  - falta = valor − guardado, nunca menos que zero;
  - meses restantes = do mês atual ao mês do prazo, contando os dois;
  - R$ por mês = falta ÷ meses, arredondado para cima no centavo;
  - **concluída**: a data é gravada na primeira vez que guardado ≥ valor (ao lançar ou editar um aporte, ou ao diminuir o valor) e nunca é apagada;
  - **atrasada**: não concluída e prazo < hoje; mostra só "Falta R$ X";
  - **aberta**: o resto;
  - guardado nunca negativo: o banco recusa com uma frase em português;
  - excluir uma meta com guardado > 0 é bloqueado com "Esta meta ainda tem R$ X guardados. Tire o dinheiro antes.";
  - com guardado 0, a meta é excluída e as transações dela ficam sem ligação;
  - aumentar o valor de uma meta concluída não a reabre;
  - "Meta" é uma categoria reservada: transação ligada a uma meta ⇒ categoria "Meta" e 1 parcela;
  - o formulário de Transações não aceita "Meta" numa transação **nova** comum;
  - numa transação ligada, a categoria, o tipo e as parcelas ficam travados, mas a conta e a data podem mudar;
  - transações soltas (de meta excluída) podem ser editadas normalmente;
  - "volta para" = a conta do aporte com a `data_hora` mais recente (no empate, o `criado_em` mais recente); uma meta sem aporte não mostra "Tirar";
  - a data do aporte e da retirada começa em "agora" e pode ser trocada.

## Review Focus

1. **Retirada maior que o guardado, por qualquer caminho.** Pode ser uma retirada nova, a edição de uma retirada para mais, ou a exclusão ou edição para menos de um aporte em Transações. O banco recusa com a frase, e a tela mostra a frase. Verificação na Tarefa 4 e na Tarefa 5.
2. **"Concluída fica concluída".**
   - Tirar tudo depois de concluir: a meta continua concluída.
   - Diminuir o valor até o guardado: conclui na hora.
   - Aumentar o valor de uma concluída: não reabre.
   - Gravar `concluida_em` direto pela API: ignorado.
   - Conferência da Tarefa 2 e verificação na Tarefa 4.
3. **Excluir meta.**
   - Com guardado > 0: bloqueado.
   - Com guardado 0: a meta some, e os aportes e as retiradas continuam em Transações, sem ligação e editáveis. O gatilho de trava precisa deixar o `meta_id` virar nulo pela FK.
   - Verificação na Tarefa 4.
4. **Aporte no cartão.**
   - Cai na fatura pela regra normal e não mexe no "Saldo hoje" até a fatura ser paga.
   - A retirada para o cartão vira crédito (estorno) na fatura.
   - "Saiu" do mês conta o aporte.
   - Verificação na Tarefa 4.
5. **Contas de mês e centavo.**
   - Falta R$ 10,00 em 3 meses: R$ 3,34 por mês, arredondando para cima.
   - Prazo neste mês: 1 mês.
   - Prazo no mês seguinte: 2 meses.
   - Prazo passado: "atrasada", sem R$ por mês.
   - Guardado acima do valor: falta 0 e barra em 100%.
   - Conferência da Tarefa 2 (`meses_ate`) e testes da Tarefa 3.

---

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `sql/06_metas.sql`, `sql/06_metas_conferencia.sql` | Tabela `metas`, coluna `transacoes.meta_id`, gatilhos, `meses_ate`, visão `metas_resumo`, grants e conferência |
| `javascript/metas-regras.js` | Pura: validar a meta e o movimento, ordenar, escrever a nota |
| `javascript/metas.js` | A tela de Metas: lista, meta aberta, formulários |
| `javascript/transacoes-regras.js` (modify) | "Meta" reservada numa transação nova |
| `javascript/transacoes.js` (modify) | Travas e aviso ao editar um aporte ou uma retirada |
| `javascript/app.js`, `sw.js`, `css/estilo.css` (modify) | Rota, casca (`VERSAO` `'v7'`) e seção 12 do CSS |
| `javascript/testes/metas-regras.test.js`, `javascript/testes/transacoes-regras.test.js` | Testes |
| `docs/mockups/etapa-6.html`, `docs/testes/etapa-6.md` | Mockup e roteiro |

---

### Task 1: Mockup (aprovação do Gustavo)

**Files:**
- Create: `docs/mockups/etapa-6.html`

- [ ] **Step 1: Montar o mockup** no visual real (`../../css/estilo.css`), seguindo o padrão de `docs/mockups/etapa-5.html`:
  - **Celular · lista**, com 3 metas:
    - aberta: barra, "R$ 1.200 de R$ 5.000" e "Falta R$ 3.800 · R$ 634/mês até jun 2027";
    - atrasada: etiqueta "Atrasada" e "Falta R$ X";
    - concluída: etiqueta "Concluída" e o guardado que sobrou.
  - **Celular · meta aberta**: os números, os botões Guardar, Tirar e Editar, Excluir e o histórico de aportes e retiradas.
  - **Celular · Guardar**: valor, data e hora, conta ou cartão (com o padrão marcado).
  - **Celular · Tirar**: valor, data e hora, e "Volta para: Itaú".
  - **Celular · Nova meta**: nome, tipo com sugestões, valor, prazo e conta padrão.
  - **Celular · estado vazio**, sem nenhuma meta.
  - **Computador · lista**.
  - **Comentário no topo:** "Aguardando aprovação do Gustavo".
- [ ] **Step 2: Conferir no navegador** em 360 px: os quadros sem rolagem horizontal, laranja só em "+ Nova meta" e "Salvar".
- [ ] **Step 3: Pedir aprovação.** Depois do "aprovado", trocar o comentário para "Aprovado pelo Gustavo em <data>".
- [ ] **Step 4: Commit** — `git add docs/mockups/etapa-6.html && git commit -m "docs: mockup da etapa 6 aprovado"`

---

### Task 2: SQL — metas, ligação com transações e resumo

**Files:**
- Create: `sql/06_metas.sql`, `sql/06_metas_conferencia.sql`

**Interfaces:**
- Consumes:
  - `transacoes` (`id`, `user_id`, `conta_id`, `tipo`, `valor`, `data_hora`, `categoria`, `parcelas`, `criado_em`);
  - `contas`, com a constraint `contas_id_dono unique (id, user_id)`.
- Produces:
  - tabela `metas`: `id uuid`, `user_id`, `nome text` (1–40), `tipo text` (1–30), `valor bigint` (> 0 e < 10^14), `prazo date`, `conta_id uuid`, `concluida_em timestamptz null`, `criado_em`, e `unique (id, user_id)`;
  - coluna `transacoes.meta_id uuid null`, com FK `(meta_id, user_id) → metas (id, user_id) on delete set null (meta_id)` e índice;
  - constraint `transacoes_meta_reservada`: `meta_id is null or (categoria = 'Meta' and parcelas = 1)`;
  - função `guardado_da_meta(alvo uuid) returns bigint`, `stable`: soma das saídas − soma das entradas com `meta_id = alvo`;
  - função `meses_ate(prazo_meta date, hoje date) returns int`, `immutable`: `(ano·12 + mês do prazo) − (ano·12 + mês de hoje) + 1`;
  - visão `metas_resumo`, `security_invoker`, com as colunas de `metas` mais:
    - `guardado bigint`;
    - `falta bigint`;
    - `situacao text` (`'aberta' | 'atrasada' | 'concluida'`);
    - `por_mes bigint`: preenchido só em `aberta`, `ceil(falta / meses_ate(prazo, hoje))`;
    - `volta_para uuid`: a conta do aporte mais recente, ou null.

- [ ] **Step 1: Tabela `metas`** com o padrão dos Global Constraints.
- [ ] **Step 2: Coluna `meta_id`** em `transacoes`, com a FK, `on delete set null (meta_id)`, o índice e `transacoes_meta_reservada`.
- [ ] **Step 3: `guardado_da_meta` e `meses_ate`.**
- [ ] **Step 4: Gatilhos em `transacoes`.**
  - `BEFORE UPDATE`, numa linha que tinha `meta_id`:
    - recusa trocar o `tipo` ("Aporte e retirada não mudam de tipo.");
    - recusa trocar o `meta_id` para outra meta;
    - deixa o `meta_id` virar nulo **só se a meta não existir mais**, que é o caso da FK `set null` ao excluir a meta.
  - `AFTER INSERT/UPDATE/DELETE`, para cada meta afetada (`old.meta_id` e `new.meta_id`):
    - se `guardado_da_meta < 0`: `raise exception 'Não dá para tirar mais do que está guardado na meta.'`;
    - se `guardado ≥ valor` e `concluida_em is null`: grava `concluida_em = now()`.
- [ ] **Step 5: Gatilhos em `metas`.**
  - `BEFORE INSERT`: `concluida_em := null`.
  - `BEFORE UPDATE`:
    - `concluida_em := old.concluida_em`, porque a API não muda esse campo;
    - se ainda estiver nula e `guardado_da_meta(new.id) >= new.valor`, grava `now()`.
  - `BEFORE DELETE`: se `guardado_da_meta(old.id) > 0`, `raise exception 'Esta meta ainda tem dinheiro guardado. Tire o dinheiro antes.'`. A tela mostra antes a frase com o valor, a partir de `metas_resumo`.
- [ ] **Step 6: Visão `metas_resumo`** com "hoje" pelo relógio do banco. Grants:
  - `revoke execute` das funções para `public` e `anon`;
  - `grant execute` para `authenticated`, porque a visão chama as funções como quem está logado.
- [ ] **Step 7: `sql/06_metas_conferencia.sql`** com linhas "OK" ou "CONFERIR":
  - RLS ligado em `metas`;
  - `anon` sem acesso à tabela nem à visão;
  - constraint e gatilhos existem;
  - `meses_ate`:
    - `('2026-11-30', '2026-11-29') = 1`;
    - `('2026-12-01', '2026-11-29') = 2`;
    - `('2027-06-15', '2026-11-29') = 8`;
    - `('2026-10-31', '2026-11-29') = 0`;
  - `ceil(1000 / 3.0) = 334`, a mesma expressão da visão;
  - `select count(*) from metas_resumo` roda sem erro;
  - `guardado_da_meta(gen_random_uuid()) = 0`.
- [ ] **Step 8: O Gustavo roda** `06_metas.sql` e depois a conferência. Expected: todas "OK".
- [ ] **Step 9: Commit** — `git add sql/06_metas.sql sql/06_metas_conferencia.sql && git commit -m "feat: SQL das metas"`

---

### Task 3: Regras puras

**Files:**
- Create: `javascript/metas-regras.js`, `javascript/testes/metas-regras.test.js`
- Modify: `javascript/transacoes-regras.js`, `javascript/testes/transacoes-regras.test.js`

**Interfaces:**
- Produces:
  - `TIPOS_DE_META = ['Viagem', 'Reserva', 'Compra', 'Outros']`.
  - `validarMeta(dados: { nome, tipo, valor, prazo, conta_id }): { erros, registro }`:
    - `registro = { nome, tipo, valor (centavos), prazo, conta_id }`;
    - erros: 'Preencha este campo.', 'Use até 40 caracteres.' (nome), 'Use até 30 caracteres.' (tipo), 'O valor precisa ser maior que zero.', 'Data inválida.', 'Escolha a conta ou o cartão.'.
  - `validarMovimento(dados: { valor, data, hora, conta_id }, { tipo: 'aporte' | 'retirada', guardado: number }): { erros, valor }`:
    - numa retirada com valor > guardado: `erros.valor = 'Só há R$ X guardados.'`, com `formatarReais(guardado)`.
  - `ordenarMetas(lista)`: abertas e atrasadas primeiro, por `prazo` crescente, e concluídas no fim, por `concluida_em` decrescente. Não muda a lista recebida.
  - `notaDaMeta(m: { situacao, falta, por_mes, prazo, guardado }): string`:
    - aberta: `Falta R$ X · R$ Y/mês até <mmm aaaa>`;
    - atrasada: `Falta R$ X`;
    - concluída: `Concluída · R$ X guardados`;
    - aberta com falta 0, guardado acima do valor antes do gatilho: `Falta R$ 0,00`.
  - `progresso(guardado, valor): number`: de 0 a 100, limitado a 100.
  - Em `validarTransacao`: com `dados.nova === true` e `categoria.trim().toLowerCase() === 'meta'`, `erros.categoria = 'A categoria "Meta" é só para guardar ou tirar dinheiro de uma meta.'`.

- [ ] **Step 1: Escrever os testes.**
  - `validarMeta`: vazio, nome com 41 caracteres, valor "0", tudo certo.
  - `validarMovimento`: retirada de 50,01 com guardado 5000 (erro); retirada de 50,00 (ok); aporte sem limite.
  - `ordenarMetas`: 4 metas misturadas.
  - `notaDaMeta`: os 4 casos.
  - `progresso(15000, 10000) === 100` e `progresso(2500, 10000) === 25`.
  - `validarTransacao`:
    - nova com categoria "meta": erro;
    - edição (`nova` ausente) com "Meta": ok;
    - o teste `deepEqual` existente continua passando.
- [ ] **Step 2: Rodar e ver falhar.** Run: `npm test`. Expected: FAIL (o módulo não existe e "meta" é aceita).
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar.** Run: `npm test`. Expected: PASS, com a suíte inteira verde.
- [ ] **Step 5: Commit.**

---

### Task 4: A tela de Metas

**Files:**
- Create: `javascript/metas.js`
- Modify: `javascript/app.js`, `sw.js`, `css/estilo.css`

**Interfaces:**
- Consumes:
  - `metas_resumo`, `metas` e `transacoes` (com `meta_id`);
  - as regras da Tarefa 3;
  - `formulario.js`: `elemento`, `campo`, `mensagemErro`, `mostrarErroGeral`, `mostrarErrosDosCampos`, `limparErros`, `enquantoEspera`, `ligarFechamento`, `centavosParaCampo`, `seloDaConta`;
  - `itemDaTransacao` (etapa 5);
  - `agora` e `paraDataHora`.
- Produces: `desenharMetas(tela: HTMLElement): Promise<void>`.

- [ ] **Step 1: Montar a tela** seguindo o mockup aprovado.
  - **Lista:** `metas_resumo` + `contas`, passando por `ordenarMetas`. Cada meta é um `<button>` com nome, tipo, barra (`progresso`) e `notaDaMeta`.
    - Estado vazio: convite para criar a primeira.
    - Falha: mensagem e "Tentar de novo".
  - **Meta aberta** (`<dialog>`):
    - os números;
    - Guardar;
    - Tirar, só com `guardado > 0` e `volta_para`;
    - Editar e Excluir;
    - o histórico da meta (`transacoes` com `meta_id`, por data decrescente, desenhado com `itemDaTransacao`).
  - **Guardar:** insere em `transacoes`:
    - `{ tipo: 'saida', categoria: 'Meta', titulo: 'Aporte · <nome>', valor, data_hora, conta_id, meta_id, parcelas: 1 }`;
    - a conta vem com a `conta_id` da meta marcada.
  - **Tirar:** insere `{ tipo: 'entrada', categoria: 'Meta', titulo: 'Retirada · <nome>', …, conta_id: volta_para }` e mostra "Volta para: <descrição da conta>".
    - O título é cortado em 60 caracteres, porque `nome` tem até 40.
  - **Nova e Editar meta:** grava em `metas` com `validarMeta`.
  - **Excluir:**
    - com `guardado > 0`, mostra "Esta meta ainda tem R$ X guardados. Tire o dinheiro antes." sem chamar o banco;
    - senão, pede confirmação e faz `delete`.
  - **Erros do banco** passam por `mensagemErro`, que mostra a frase do P0001.
  - Depois de cada gravação, redesenha a lista e a meta aberta.
- [ ] **Step 2: Rota e casca.**
  - Em `app.js`: `nome === 'metas'` → `desenharMetas(tela)`.
  - Em `sw.js`: `javascript/metas.js` e `javascript/metas-regras.js` em ordem alfabética, sem repetir, e `VERSAO = 'v7'`.
- [ ] **Step 3: CSS**, seção `/* 12) Metas (mockup da etapa 6) */`: a barra de progresso e as etiquetas, usando `.etiqueta` da etapa 4.
- [ ] **Step 4: Verificar no navegador** com dados TESTE, em 375 px e 1280 px. Os dados TESTE são apagados no fim, e os do Gustavo ficam intactos.
  - Os casos 1 a 4 do Review Focus.
  - Concluir uma meta pelo aporte, tirar tudo e ver que continua concluída.
  - Diminuir o valor até o guardado: conclui.
  - O "Saiu" do Início conta o aporte, e o "Saldo hoje" cai com um aporte da conta corrente.
  - Sem internet: mensagem e "Tentar de novo".
  - Sem rolagem horizontal.
- [ ] **Step 5: Rodar.** Run: `npm test`. Expected: PASS.
- [ ] **Step 6: Commit.**

---

### Task 5: Transações — travas do aporte e da retirada

**Files:**
- Modify: `javascript/transacoes.js`

**Interfaces:**
- Consumes: `validarTransacao` com `nova` (Tarefa 3) e `transacoes.meta_id`.

- [ ] **Step 1:** No formulário de Transações:
  - ao salvar, passar `nova: !emEdicao` para `validarTransacao`;
  - ao editar uma transação com `meta_id`:
    - aviso "Aporte de meta. Categoria e tipo não mudam aqui." (ou "Retirada de meta…");
    - os botões Saída e Entrada desabilitados;
    - o campo categoria só para leitura;
    - "Repetir" escondido, como em toda edição.
  - Erros do banco (P0001) aparecem com a frase, como já acontece hoje.
- [ ] **Step 2: Verificar no navegador** com dados TESTE:
  - uma transação nova com categoria "meta": erro no campo;
  - editar um aporte: as travas e o aviso aparecem; trocar a conta e a data salva;
  - excluir um aporte com retirada depois: o banco recusa com a frase;
  - meta excluída: as transações dela editam normalmente.
- [ ] **Step 3: Rodar** `npm test` e **commit**.

---

### Task 6: Roteiro, revisão e publicação

**Files:**
- Create: `docs/testes/etapa-6.md`

- [ ] **Step 1: Escrever o roteiro** no formato de `docs/testes/etapa-5.md`:
  - criar uma meta real;
  - guardar da conta e do cartão;
  - conferir o Início (saldo e "Saiu");
  - tirar e ver o "Volta para";
  - tentar tirar mais do que tem;
  - concluir, tirar tudo e ver que continua concluída;
  - prazo passado ("Atrasada");
  - excluir com e sem dinheiro;
  - editar um aporte em Transações;
  - modo avião;
  - computador.
- [ ] **Step 2: Commit.**
- [ ] **Step 3: Revisão final** do branch inteiro, com o pacote de revisão e um revisor no modelo mais capaz, usando este Review Focus.
- [ ] **Step 4: Publicar só depois do "pode"** do Gustavo:
  - merge de `etapa-6` na `main`;
  - push;
  - conferir que o site serve `sw.js` com `VERSAO = 'v7'` e `javascript/metas.js` com 200.
