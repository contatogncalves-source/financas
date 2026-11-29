# Etapa 2 — Contas e cartões Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Na área "Contas e cartões", o Gustavo cadastra, vê, edita e exclui contas correntes e cartões de crédito, e os dados ficam salvos no Supabase.

**Architecture:** Uma tabela `contas` no Postgres guarda os dois tipos (coluna `tipo`), protegida por RLS. As regras puras (ler e formatar dinheiro, validar o formulário) ficam em módulos JS sem navegador, testados com `node --test`. A tela fica num módulo próprio, chamado pelo `app.js` quando o hash é `#contas`, e fala com o banco pelo cliente `banco` da etapa 1.

**Tech Stack:** HTML, CSS, JS (módulos ES, sem build), supabase-js 2.45.4 (já carregado), PostgreSQL (Supabase), `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-29-app-financas-design.md` (seções 6.3, 7 e 8, regra 1; etapa 2 da seção 9)

## Global Constraints

- Mesmas regras da etapa 1: sem build, comentário de estudo em português no topo de cada arquivo (o que faz e por quê) e conceitos novos explicados na primeira vez. **SQL comentado cláusula por cláusula.**
- **Dinheiro em centavos inteiros** no banco (R$ 12,34 = `1234`, tipo `bigint`). A tela mostra no formato `R$ 1.234,56`.
- Toda tabela nova tem `user_id uuid not null default auth.uid()`, **RLS ligado**, políticas que limitam cada linha ao dono e **`grant` explícito** para `authenticated`. O projeto foi criado com o grant automático desligado.
- O Gustavo roda o SQL no **SQL Editor** do painel do Supabase. O Claude não tem acesso ao painel.
- Cartão guarda **só os 4 últimos dígitos**, nunca o número inteiro nem o CVV.
- Visual: o DESIGN.md e o mockup aprovado desta etapa. O laranja aparece só no botão principal de cada tela (aqui, "Salvar" no formulário).
- Ao adicionar arquivos à casca, incluí-los em `CASCA` no `sw.js` e subir `VERSAO`.
- Textos em português do Brasil.

## Review Focus

1. **Valor digitado de jeitos diferentes** ("1.234,56", "1234,5", "R$ 50", "-30", "12,345", "abc"): os valores válidos viram os centavos certos, e o resto mostra o erro "Valor inválido" sem salvar. Testes de `lerReais` na Tarefa 2.
2. **Cartão com campos impossíveis** (validade "13/27", dia 0 ou 32, 3 dígitos, limite zero): o erro aparece no campo certo e nada é salvo. Testes de `validarConta` na Tarefa 3. O banco recusa os mesmos casos (checks da Tarefa 4).
3. **Outra pessoa logada ou chamada sem login:** não vê nem altera as contas do Gustavo. Conferência de RLS no roteiro da Tarefa 4.
4. **Falha de rede ao salvar ou excluir:** aparece a mensagem "Sem conexão com a internet. Tente de novo.", o formulário mantém o que foi digitado e o botão volta a funcionar. Verificação na Tarefa 5.
5. **Lista vazia, descrição longa e muitos cartões:** a lista vazia mostra um convite para cadastrar, um texto longo quebra a linha sem rolagem horizontal em 360 px, e 10 itens ou mais rolam normalmente. Verificação na Tarefa 5.

---

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `javascript/dinheiro.js` | `formatarReais` e `lerReais` (puras) |
| `javascript/contas-regras.js` | `validarConta` (pura): formulário → erros ou registro para o banco |
| `javascript/contas.js` | Tela "Contas e cartões": lista, formulário, salvar, editar e excluir |
| `javascript/testes/dinheiro.test.js`, `javascript/testes/contas-regras.test.js` | Testes |
| `sql/01_contas.sql` | Tabela, checks, RLS, políticas e grants |
| `sql/01_contas_conferencia.sql` | Consultas que o Gustavo roda para conferir o banco |
| `docs/mockups/etapa-2.html` | Mockup aprovado |
| `docs/testes/etapa-2.md` | Roteiro de teste manual |
| Modify: `javascript/app.js`, `css/estilo.css`, `sw.js`, `index.html` (se o formulário precisar de marcação fixa) | Integração |

---

### Task 1: Mockup de Contas e cartões (aprovação do Gustavo)

**Files:**
- Create: `docs/mockups/etapa-2.html`

**Interfaces:**
- Produces: layout que a Tarefa 5 copia (lista, formulário e exclusão).

- [ ] **Step 1: Montar o mockup** em 360 px e 1280 px, com os mesmos tokens e fontes da etapa 1, mostrando:
  - a **lista** em duas seções, "Contas" (descrição, banco e saldo inicial) e "Cartões" (descrição, banco, bandeira, final `•••• 1234`, limite, "fecha dia X · vence dia Y");
  - a **lista vazia** com convite para cadastrar;
  - um botão laranja **"+ Novo"** no topo da área;
  - o **formulário**, numa folha que sobe de baixo no celular e num painel centralizado no computador, com uma escolha "Conta corrente / Cartão de crédito" no topo que troca os campos. Conta: descrição, banco e saldo inicial. Cartão: descrição, banco, bandeira, limite, 4 últimos dígitos, titular, validade (MM/AA) e dias de fechamento e vencimento. Botões "Salvar" (laranja) e "Cancelar";
  - um exemplo de erro de campo ("Validade inválida");
  - **editar**: tocar num item abre o mesmo formulário preenchido, com o botão "Excluir" embaixo e confirmação antes de apagar.
  O banco é um campo de texto com sugestões (Nubank, Itaú, Bradesco, Banco do Brasil, Caixa, Santander, Inter, C6 Bank, BTG Pactual, Mercado Pago, PicPay, XP). A bandeira é uma lista de escolha (Visa, Mastercard, Elo, American Express, Hipercard, Outra).
- [ ] **Step 2: Mostrar ao Gustavo e ajustar até aprovar.** Registrar as escolhas no comentário do topo do arquivo.
- [ ] **Step 3: Commit.** `git add docs/mockups/etapa-2.html` e `git commit -m "docs: mockup da etapa 2 aprovado"`.

---

### Task 2: Dinheiro (ler e formatar)

**Files:**
- Create: `javascript/dinheiro.js`, `javascript/testes/dinheiro.test.js`

**Interfaces:**
- Produces:
  - `formatarReais(centavos: number): string`, que usa `Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'})` e devolve, por exemplo, `"R$ 1.234,56"`. O espaço depois de "R$" é um espaço fixo (` `), como o `Intl` gera.
  - `lerReais(texto: string): number | null`, que devolve centavos inteiros, ou `null` se o texto não for um valor válido.

- [ ] **Step 1: Escrever o teste que falha:**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatarReais, lerReais } from '../dinheiro.js';

const R = (s) => s.replace(' ', ' ');
test('formata centavos', () => {
  assert.equal(formatarReais(123456), R('R$ 1.234,56'));
  assert.equal(formatarReais(0), R('R$ 0,00'));
  assert.equal(formatarReais(5), R('R$ 0,05'));
  assert.equal(formatarReais(-3000), '-' + R('R$ 30,00'));
});
test('lê valores válidos em centavos', () => {
  assert.equal(lerReais('1.234,56'), 123456);
  assert.equal(lerReais('1234,5'), 123450);
  assert.equal(lerReais('1234'), 123400);
  assert.equal(lerReais('R$ 50'), 5000);
  assert.equal(lerReais('  0,99 '), 99);
  assert.equal(lerReais('-30'), -3000);
  assert.equal(lerReais('1.000.000'), 100000000);
});
test('recusa valores inválidos', () => {
  for (const t of ['', '   ', 'abc', '12,345', '1,2,3', '1.23', '12a', ',50', '--5'])
    assert.equal(lerReais(t), null, t);
});
```

- [ ] **Step 2: Rodar e ver falhar.** Run: `npm test`. Expected: FAIL (módulo `../dinheiro.js` não encontrado).
- [ ] **Step 3: Implementar.** `lerReais`: tira espaços e um "R$" opcional e aceita só o padrão `^-?\d{1,3}(\.\d{3})*(,\d{1,2})?$` ou `^-?\d+(,\d{1,2})?$`. Depois tira os pontos, troca a vírgula por ponto e converte para centavos com `Math.round(numero * 100)`. Ponto sozinho com 1 ou 2 casas (`'1.23'`) é recusado, porque no Brasil o ponto é separador de milhar.
- [ ] **Step 4: Rodar e ver passar.** Run: `npm test`. Expected: todos passando (15 anteriores + 3).
- [ ] **Step 5: Commit.** `git commit -m "feat: ler e formatar valores em reais (centavos)"`.

---

### Task 3: Regras do formulário de conta/cartão

**Files:**
- Create: `javascript/contas-regras.js`, `javascript/testes/contas-regras.test.js`

**Interfaces:**
- Consumes: `lerReais` (Tarefa 2).
- Produces: `validarConta(dados: object): { erros: object, registro: object | null }`.
  - `dados` contém os textos crus do formulário: `tipo` (`'corrente'` | `'credito'`), `descricao`, `banco`, `saldo_inicial`, `bandeira`, `limite`, `ultimos_digitos`, `titular`, `validade`, `dia_fechamento`, `dia_vencimento`.
  - `erros` mapeia nome do campo → mensagem. Quando há erro, `registro` é `null`.
  - Sem erros, `registro` traz as colunas da tabela (Tarefa 4) com os tipos do banco: textos aparados (`trim`), valores em centavos e dias como números. Conta corrente: `{tipo, descricao, banco, saldo_inicial}` e os campos de cartão como `null`. Cartão: `{tipo, descricao, banco, bandeira, limite, ultimos_digitos, titular, validade, dia_fechamento, dia_vencimento}` com `saldo_inicial: null`.

- [ ] **Step 1: Escrever o teste que falha:**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarConta } from '../contas-regras.js';

const cartao = { tipo: 'credito', descricao: ' Nubank roxinho ', banco: 'Nubank', bandeira: 'Mastercard',
  limite: '5.000,00', ultimos_digitos: '1234', titular: 'Gustavo', validade: '08/31',
  dia_fechamento: '3', dia_vencimento: '10' };
const conta = { tipo: 'corrente', descricao: 'Conta Itaú', banco: 'Itaú', saldo_inicial: '-150,25' };

test('cartão válido vira registro do banco', () => {
  const { erros, registro } = validarConta(cartao);
  assert.deepEqual(erros, {});
  assert.deepEqual(registro, { tipo: 'credito', descricao: 'Nubank roxinho', banco: 'Nubank',
    bandeira: 'Mastercard', limite: 500000, ultimos_digitos: '1234', titular: 'Gustavo',
    validade: '08/31', dia_fechamento: 3, dia_vencimento: 10, saldo_inicial: null });
});
test('conta corrente válida aceita saldo negativo', () => {
  const { registro } = validarConta(conta);
  assert.deepEqual(registro, { tipo: 'corrente', descricao: 'Conta Itaú', banco: 'Itaú',
    saldo_inicial: -15025, bandeira: null, limite: null, ultimos_digitos: null, titular: null,
    validade: null, dia_fechamento: null, dia_vencimento: null });
});
test('campos obrigatórios vazios', () => {
  const { erros, registro } = validarConta({ tipo: 'corrente', descricao: '', banco: ' ', saldo_inicial: '' });
  assert.equal(registro, null);
  assert.deepEqual(Object.keys(erros).sort(), ['banco', 'descricao', 'saldo_inicial']);
});
test('cartão com campos impossíveis', () => {
  const { erros } = validarConta({ ...cartao, validade: '13/27', dia_fechamento: '0',
    dia_vencimento: '32', ultimos_digitos: '123', limite: '0' });
  assert.equal(erros.validade, 'Validade inválida (use MM/AA).');
  assert.equal(erros.dia_fechamento, 'Dia entre 1 e 31.');
  assert.equal(erros.dia_vencimento, 'Dia entre 1 e 31.');
  assert.equal(erros.ultimos_digitos, 'Digite os 4 últimos números.');
  assert.equal(erros.limite, 'O limite precisa ser maior que zero.');
});
test('valor inválido e descrição longa', () => {
  const { erros } = validarConta({ ...conta, saldo_inicial: 'abc', descricao: 'x'.repeat(41) });
  assert.equal(erros.saldo_inicial, 'Valor inválido.');
  assert.equal(erros.descricao, 'Use até 40 caracteres.');
});
test('tipo desconhecido', () => {
  assert.equal(validarConta({ ...conta, tipo: 'poupanca' }).erros.tipo, 'Escolha conta ou cartão.');
});
```

- [ ] **Step 2: Rodar e ver falhar.** Run: `npm test`. Expected: FAIL (módulo não encontrado).
- [ ] **Step 3: Implementar `validarConta`.** Mensagens exatas: vazio → `'Preencha este campo.'`; descrição, banco e titular com mais de 40 caracteres → `'Use até 40 caracteres.'`; valor inválido → `'Valor inválido.'`; e as mensagens do teste acima. A validade segue `^(0[1-9]|1[0-2])\/\d{2}$`. Os dias são inteiros de 1 a 31. A bandeira precisa ser uma de `['Visa','Mastercard','Elo','American Express','Hipercard','Outra']`; senão, `'Escolha a bandeira.'`.
- [ ] **Step 4: Rodar e ver passar.** Run: `npm test`. Expected: todos passando.
- [ ] **Step 5: Commit.** `git commit -m "feat: regras de validação de contas e cartões"`.

---

### Task 4: Tabela `contas` no Supabase

**Files:**
- Create: `sql/01_contas.sql`, `sql/01_contas_conferencia.sql`

**Interfaces:**
- Produces: tabela `public.contas` com as colunas `id uuid pk default gen_random_uuid()`, `user_id uuid not null default auth.uid() references auth.users on delete cascade`, `tipo text not null check (tipo in ('corrente','credito'))`, `descricao text not null` (1 a 40 caracteres), `banco text not null` (1 a 40), `saldo_inicial bigint`, `bandeira text`, `limite bigint check (limite > 0)`, `ultimos_digitos text check (ultimos_digitos ~ '^\d{4}$')`, `titular text` (até 40), `validade text check (validade ~ '^(0[1-9]|1[0-2])/\d{2}$')`, `dia_fechamento smallint check (between 1 and 31)`, `dia_vencimento smallint check (between 1 and 31)` e `criado_em timestamptz not null default now()`.
  - Um check de coerência: `corrente` exige `saldo_inicial` e todos os campos de cartão nulos; `credito` exige todos os campos de cartão e `saldo_inicial` nulo.
  - RLS ligado. Quatro políticas (`select`, `insert`, `update`, `delete`) `to authenticated` com `user_id = auth.uid()`: `using` nas de leitura, alteração e exclusão, e `with check` nas de inserção e alteração.
  - `grant select, insert, update, delete on public.contas to authenticated;` e nenhum grant para `anon`.

- [ ] **Step 1: Escrever `sql/01_contas.sql`** com tudo acima, comentado cláusula por cláusula, e idempotente onde for simples (`create table if not exists`; `drop policy if exists` antes de cada `create policy`).
- [ ] **Step 2: Escrever `sql/01_contas_conferencia.sql`** com consultas que o Gustavo roda e o resultado esperado de cada uma, em comentário:
  - `select relrowsecurity from pg_class where relname='contas'` → `true`;
  - lista das políticas em `pg_policies` → 4 linhas;
  - grants em `information_schema.role_table_grants` para `authenticated` (4) e `anon` (0);
  - dentro de `begin … rollback`, um `insert` inválido que precisa falhar (`tipo='credito'` sem `ultimos_digitos`).
- [ ] **Step 3: Pausa com o Gustavo.** Ele cola e roda `01_contas.sql` e depois `01_contas_conferencia.sql` no SQL Editor e manda o resultado. Se algo divergir do esperado, corrigir antes de seguir.
- [ ] **Step 4: Conferir o acesso sem login,** que é a defesa de RLS do Review Focus 3. No navegador, rodar `fetch('<URL>/rest/v1/contas?select=*', {headers:{apikey:'<chave pública>'}})`. Expected: lista vazia `[]` ou erro de permissão, nunca linhas.
- [ ] **Step 5: Commit.** `git commit -m "feat: tabela de contas e cartões com RLS"`.

---

### Task 5: Tela "Contas e cartões"

**Files:**
- Create: `javascript/contas.js`
- Modify: `javascript/app.js`, `css/estilo.css`, `sw.js` (incluir `javascript/dinheiro.js`, `javascript/contas-regras.js` e `javascript/contas.js` em `CASCA`; `VERSAO = 'v3'`)

**Interfaces:**
- Consumes: `banco` (etapa 1), `formatarReais` e `lerReais` (Tarefa 2), `validarConta` (Tarefa 3), `mensagemDeErro` (etapa 1) e a tabela `contas` (Tarefa 4).
- Produces: `export async function desenharContas(tela: HTMLElement): Promise<void>`. O `app.js` chama essa função em `mostrarTela('contas')` no lugar do "Em breve". As próximas etapas usam a tabela, não este módulo.

- [ ] **Step 1: Implementar `desenharContas`** seguindo o mockup aprovado:
  - Lê com `banco.from('contas').select('*').order('criado_em')` e mostra "Carregando…" enquanto espera.
  - Separa contas e cartões, com os valores formatados por `formatarReais`.
  - "+ Novo" abre o formulário vazio. Tocar num item abre o formulário preenchido, com os centavos convertidos de volta para texto pelo `formatarReais` sem o "R$".
  - "Salvar" roda `validarConta`. Com erros, mostra cada mensagem abaixo do seu campo (`aria-describedby`) e põe o foco no primeiro campo com erro. Sem erros, faz `insert`, ou `update … eq('id', id)` na edição, desabilitando o botão e mostrando "Salvando…".
  - "Excluir" pede `confirm('Excluir "<descrição>"? Isso não pode ser desfeito.')` e faz `delete … eq('id', id)`.
  - Toda falha do banco mostra `mensagemDeErro(error)` no topo do formulário, mantém os dados digitados e volta o botão ao normal.
  - Depois de salvar ou excluir, fecha o formulário e recarrega a lista.
  - Todo texto vindo do banco é inserido com `textContent`, nunca com `innerHTML`.
- [ ] **Step 2: Ajustar `mensagemDeErro`?** Não. A frase de fallback dela é "Não foi possível entrar…", que é específica do login. Em `contas.js`, se a mensagem não for a de falta de conexão, usar `'Não foi possível salvar. Tente de novo.'`.
- [ ] **Step 3: Verificar no navegador** (localhost, logado como o Gustavo, depois de ele entrar):
  - criar uma conta e um cartão;
  - editar o limite;
  - excluir a conta;
  - recarregar a página e conferir que os dados persistem;
  - tentar salvar com validade "13/27" e ver o erro no campo;
  - forçar a falha de rede, trocando temporariamente `fetch` por um que rejeita no console, e ver a mensagem de conexão sem perder o formulário;
  - lista vazia mostra o convite;
  - descrição de 40 caracteres e 10 itens em 360 px sem rolagem horizontal (`scrollWidth <= innerWidth`).
- [ ] **Step 4: Rodar a suíte.** Run: `npm test`. Expected: todos passando.
- [ ] **Step 5: Commit.** `git commit -m "feat: tela de contas e cartões (listar, criar, editar, excluir)"`.

---

### Task 6: Roteiro, revisão e publicação

**Files:**
- Create: `docs/testes/etapa-2.md`

- [ ] **Step 1: Escrever o roteiro** no formato do `docs/testes/etapa-1.md`. Itens:
  - criar 1 conta corrente com saldo negativo e 2 cartões;
  - conferir a formatação dos valores;
  - editar e excluir;
  - erros de campo;
  - abrir no PC e ver os mesmos dados (mesma nuvem);
  - item pendente da etapa 1: a versão nova chega ao celular na próxima abertura.
- [ ] **Step 2: Revisão final do branch** (executing-plans: revisor novo, mais o fix pass).
- [ ] **Step 3: Publicar com o "pode" do Gustavo:** juntar no `main` e rodar `git push`. Esse envio leva junto o roteiro da etapa 1 que ainda não foi enviado.
- [ ] **Step 4: O Gustavo executa o roteiro** no celular e no PC. As falhas são corrigidas antes de fechar a etapa.
- [ ] **Step 5: Commit** do roteiro marcado.
