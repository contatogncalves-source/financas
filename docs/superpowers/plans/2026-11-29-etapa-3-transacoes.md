# Etapa 3 — Transações simples Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Na área "Transações", o Gustavo lança entradas e saídas numa conta ou cartão, vê o histórico com filtros e edita ou exclui cada lançamento. Uma conta com transações não pode mais ser excluída nem trocar de tipo.

**Architecture:** Uma tabela `transacoes` ligada a `contas` por uma chave estrangeira composta `(conta_id, user_id)`, que só aceita contas do próprio dono. A exclusão de uma conta com transações é barrada no banco (`on delete restrict`) e avisada antes na tela. A troca de tipo é barrada por um gatilho (trigger). As regras puras (validar o formulário e montar intervalos de datas no fuso de São Paulo) ficam em módulos testados com `node --test`. Os ajudantes de formulário que hoje estão em `contas.js` passam para `formulario.js` e são usados pelas duas telas.

**Tech Stack:** HTML, CSS, JS (módulos ES, sem build), supabase-js 2.45.4, PostgreSQL (Supabase), `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-29-app-financas-design.md` (seções 6.2, 8 regras 1 e 10, seção 10; etapa 3 da seção 9)

## Global Constraints

- Mesmas regras das etapas 1 e 2: sem build, comentário de estudo em português em cada arquivo, **SQL comentado cláusula por cláusula**, laranja só no botão principal ("Salvar" no formulário, "+ Nova" no topo).
- **Dinheiro em centavos.** O `valor` é sempre **positivo**: o sinal vem do `tipo` (`entrada` ou `saida`).
- **Fuso America/Sao_Paulo.** O Brasil não tem horário de verão desde 2019, então o deslocamento é fixo em `-03:00`. Isso fica num comentário `shortcut:` no código.
- Tabela nova: `user_id default auth.uid()`, RLS, 4 políticas, `grant select, insert, update, delete … to authenticated`, `revoke all … from anon` e `revoke truncate, references, trigger … from authenticated`. Mudanças na tabela `contas` vão num arquivo novo (`02_…`), porque `create table if not exists` não altera tabela existente.
- O Gustavo roda o SQL no SQL Editor e manda o print da conferência.
- Arquivos novos da casca entram em `CASCA` no `sw.js`, com `VERSAO = 'v4'`.
- Decisão do Gustavo: **excluir conta com transações é bloqueado**, com a mensagem `Esta conta tem N transações. Exclua ou mova as transações antes.` (`N` = número; com 1, "1 transação").
- Fora desta etapa: parcelado, assinatura e fatura (etapa 4); totais e saldo (etapa 5).

## Review Focus

1. **Lançamento perto da meia-noite e da virada do mês:** uma saída de 30/11 às 23:30 aparece em novembro e no dia 30, nunca em dezembro. Ao editar, mostra 30/11 23:30 de novo. Testes de `intervaloDoMes`, `intervaloDoDia` e `paraDataHora`/`deDataHora` na Tarefa 2.
2. **Excluir conta com transações:** aparece a mensagem com a quantidade e nada é apagado. Se a corrida passar da contagem e o banco recusar (erro `23503`), aparece a mesma mensagem sem o número. Verificação na Tarefa 5.
3. **Transação apontando para conta de outra pessoa:** o banco recusa, pela chave composta. Conferência na Tarefa 3.
4. **Filtro sem resultado e primeiro uso:** sem nenhuma transação, aparece o convite "Nenhuma transação ainda". Com filtro e sem resultado, aparece "Nada encontrado neste filtro" e o botão "Limpar filtros". Sem nenhuma conta cadastrada, "+ Nova" avisa para cadastrar uma conta primeiro. Verificação na Tarefa 6.
5. **Falha de rede ao salvar ou excluir:** aparece a mensagem de conexão, o formulário fica preenchido e travado durante o envio. É o mesmo comportamento da etapa 2, agora no ajudante compartilhado. Verificação na Tarefa 6.

---

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `javascript/datas.js` | Puras: datas e horas no fuso de São Paulo (intervalos de filtro, montar e desmontar `data_hora`, formatar) |
| `javascript/transacoes-regras.js` | Pura: `validarTransacao` e `CATEGORIAS_PADRAO` |
| `javascript/formulario.js` | Ajudantes de formulário em `<dialog>` vindos de `contas.js` (`elemento`, erros por campo, travar durante o envio, mensagem de erro) |
| `javascript/transacoes.js` | Tela "Transações": filtros, lista, formulário, salvar, editar e excluir |
| `javascript/testes/datas.test.js`, `javascript/testes/transacoes-regras.test.js` | Testes |
| `sql/02_transacoes.sql`, `sql/02_transacoes_conferencia.sql` | Tabela, chave composta, gatilho de tipo, RLS, grants e conferência |
| `docs/mockups/etapa-3.html`, `docs/testes/etapa-3.md` | Mockup e roteiro |
| Modify: `javascript/contas.js`, `javascript/app.js`, `css/estilo.css`, `sw.js` | Integração |

---

### Task 1: Mockup de Transações (aprovação do Gustavo)

**Files:** Create `docs/mockups/etapa-3.html`, que usa `../../css/estilo.css` como o mockup da etapa 2.

- [ ] **Step 1: Montar o mockup** em 360 px e 1280 px:
  - **Topo** com "Transações" e o botão laranja "+ Nova".
  - **Barra de filtros:** mês (padrão: mês atual), conta/cartão, categoria, tipo e dia específico. No celular, mostra só o mês e um botão "Filtros (2)" que abre o resto.
  - **Lista agrupada por dia** ("Hoje", "Ontem", "Sex, 27 nov"). Em cada item: categoria na sigla, título, valor (`+ R$ 50,00` em verde para entrada, `− R$ 32,90` em tinta para saída) e, embaixo, "Mercado · Nubank roxinho · 14:30".
  - **Estados vazios:** primeiro uso, filtro sem resultado e sem contas cadastradas.
  - **Formulário** (mesmo `<dialog>` da etapa 2): segmento Saída/Entrada (Saída por padrão), título, valor, data e hora (começam com agora), conta ou cartão (lista com as contas cadastradas) e categoria (texto com sugestões). Na edição, aparece "Excluir". Um erro de exemplo.
- [ ] **Step 2: Mostrar ao Gustavo e ajustar até aprovar.** Registrar as escolhas no comentário do topo.
- [ ] **Step 3: Commit.** `git commit -m "docs: mockup da etapa 3 aprovado"`.

---

### Task 2: Datas no fuso de São Paulo

**Files:** Create `javascript/datas.js`, `javascript/testes/datas.test.js`

**Interfaces:**
- Produces:
  - `intervaloDoMes(mes: 'AAAA-MM'): { inicio: string, fim: string }`. Devolve ISO com `-03:00`, com `fim` exclusivo. Ex.: `'2026-11'` → `{ inicio: '2026-11-01T00:00:00-03:00', fim: '2026-12-01T00:00:00-03:00' }`. Dezembro vira o ano.
  - `intervaloDoDia(dia: 'AAAA-MM-DD'): { inicio, fim }`, no mesmo formato (o fim é o dia seguinte; o último dia do mês e o de dezembro viram o mês e o ano).
  - `paraDataHora(data: 'AAAA-MM-DD', hora: 'HH:MM'): string`, que devolve `'AAAA-MM-DDTHH:MM:00-03:00'`.
  - `deDataHora(iso: string): { data: 'AAAA-MM-DD', hora: 'HH:MM', mes: 'AAAA-MM' }`, lido no fuso `America/Sao_Paulo` com `Intl.DateTimeFormat` e `formatToParts`. Aceita o formato que o Supabase devolve (`2026-12-01T02:30:00+00:00`).
  - `agora(): { data, hora, mes }`, igual a `deDataHora(new Date().toISOString())`.

- [ ] **Step 1: Escrever o teste que falha:**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { intervaloDoMes, intervaloDoDia, paraDataHora, deDataHora } from '../datas.js';

test('intervalo do mês, inclusive dezembro', () => {
  assert.deepEqual(intervaloDoMes('2026-11'), { inicio: '2026-11-01T00:00:00-03:00', fim: '2026-12-01T00:00:00-03:00' });
  assert.deepEqual(intervaloDoMes('2026-12'), { inicio: '2026-12-01T00:00:00-03:00', fim: '2027-01-01T00:00:00-03:00' });
});
test('intervalo do dia, inclusive último dia do mês e do ano', () => {
  assert.deepEqual(intervaloDoDia('2026-11-30'), { inicio: '2026-11-30T00:00:00-03:00', fim: '2026-12-01T00:00:00-03:00' });
  assert.deepEqual(intervaloDoDia('2026-12-31'), { inicio: '2026-12-31T00:00:00-03:00', fim: '2027-01-01T00:00:00-03:00' });
  assert.deepEqual(intervaloDoDia('2028-02-28'), { inicio: '2028-02-28T00:00:00-03:00', fim: '2028-02-29T00:00:00-03:00' });
});
test('monta data_hora no fuso de São Paulo', () => {
  assert.equal(paraDataHora('2026-11-30', '23:30'), '2026-11-30T23:30:00-03:00');
});
test('23:30 de 30/11 em São Paulo continua sendo 30/11 (no UTC já é 01/12)', () => {
  assert.deepEqual(deDataHora('2026-12-01T02:30:00+00:00'), { data: '2026-11-30', hora: '23:30', mes: '2026-11' });
});
test('ida e volta', () => {
  assert.deepEqual(deDataHora(paraDataHora('2027-01-01', '00:05')), { data: '2027-01-01', hora: '00:05', mes: '2027-01' });
});
```

- [ ] **Step 2: Rodar e ver falhar.** Run: `npm test`. Expected: FAIL (módulo não encontrado).
- [ ] **Step 3: Implementar.** Para virar o dia, o mês e o ano, use `Date.UTC(ano, mes - 1, dia + 1)` lido de volta com `getUTC…`, nunca o fuso da máquina. Coloque o comentário `// shortcut: fuso fixo -03:00 (Brasil sem horário de verão desde 2019); se voltar, usar o deslocamento do Intl por data.`
- [ ] **Step 4: Rodar e ver passar.** Run: `npm test`. Expected: todos passando.
- [ ] **Step 5: Commit.** `git commit -m "feat: datas e horas no fuso de São Paulo"`.

---

### Task 3: Tabela `transacoes` e travas em `contas`

**Files:** Create `sql/02_transacoes.sql`, `sql/02_transacoes_conferencia.sql`

**Interfaces:**
- Produces:
  - `alter table public.contas add constraint contas_id_dono unique (id, user_id)`. É idempotente: só cria se não existir, por um bloco `do $$ … $$` que consulta `pg_constraint`.
  - Tabela `public.transacoes`:
    - `id uuid pk default gen_random_uuid()`;
    - `user_id uuid not null default auth.uid() references auth.users on delete cascade`;
    - `conta_id uuid not null`;
    - `titulo text not null` (1 a 60);
    - `tipo text not null check (tipo in ('entrada','saida'))`;
    - `valor bigint not null check (valor > 0 and valor < 100000000000000)`;
    - `data_hora timestamptz not null`;
    - `categoria text not null` (1 a 30);
    - `criado_em timestamptz not null default now()`;
    - `constraint transacoes_conta_do_dono foreign key (conta_id, user_id) references public.contas (id, user_id) on delete restrict`.
  - Índice `transacoes_por_data on public.transacoes (user_id, data_hora desc)`.
  - RLS, 4 políticas, grants e revokes, como em `01_contas.sql`.
  - Função `public.bloquear_troca_de_tipo()` (`plpgsql`) e o gatilho `contas_tipo_fixo` (`before update of tipo on public.contas`). Quando `new.tipo <> old.tipo` e existe transação da conta, a função faz `raise exception 'Esta conta já tem transações e não pode mudar de tipo.'`. O gatilho usa `create or replace function` e `drop trigger if exists`.
  - Conferência no mesmo formato de tabela da etapa 2: RLS da `transacoes`, 4 políticas, permissões exatas de `authenticated` (`DELETE, INSERT, SELECT, UPDATE`) e de `anon` (esperado `'nenhuma'`, via `coalesce(string_agg(...), 'nenhuma')`), a FK `transacoes_conta_do_dono` com `confdeltype = 'r'`, a unique `contas_id_dono` e o gatilho `contas_tipo_fixo`.

- [ ] **Step 1: Escrever os dois arquivos**, comentados cláusula por cláusula. Explique o porquê da chave composta: "a chave estrangeira não passa pelo RLS; com (conta_id, user_id), só dá para apontar para uma conta sua".
- [ ] **Step 2: Pausa com o Gustavo:** ele roda `02_transacoes.sql` e a conferência e manda o print. Expected: todas as linhas **OK**.
- [ ] **Step 3: Conferir o acesso sem login** pelo navegador (`fetch …/rest/v1/transacoes` só com a chave pública). Expected: 401.
- [ ] **Step 4: Commit.** `git commit -m "feat: tabela de transações ligada às contas do dono"`.

---

### Task 4: Regras do formulário de transação

**Files:** Create `javascript/transacoes-regras.js`, `javascript/testes/transacoes-regras.test.js`

**Interfaces:**
- Consumes: `lerReais` (etapa 2) e `paraDataHora` (Tarefa 2).
- Produces:
  - `CATEGORIAS_PADRAO = ['Mercado','Restaurante','Transporte','Moradia','Saúde','Lazer','Educação','Salário','Outros']`.
  - `validarTransacao(dados): { erros, registro }`. `dados` são textos crus: `tipo`, `titulo`, `valor`, `data`, `hora`, `conta_id`, `categoria`. `registro` = `{ tipo, titulo, valor, data_hora, conta_id, categoria }`, com textos aparados e `valor` em centavos.

- [ ] **Step 1: Escrever o teste que falha:**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarTransacao } from '../transacoes-regras.js';

const ok = { tipo: 'saida', titulo: ' Mercado do mês ', valor: '432,10', data: '2026-11-30',
  hora: '23:30', conta_id: 'abc-123', categoria: ' Mercado ' };

test('transação válida vira registro', () => {
  assert.deepEqual(validarTransacao(ok), { erros: {}, registro: { tipo: 'saida', titulo: 'Mercado do mês',
    valor: 43210, data_hora: '2026-11-30T23:30:00-03:00', conta_id: 'abc-123', categoria: 'Mercado' } });
});
test('obrigatórios vazios', () => {
  const { erros, registro } = validarTransacao({ tipo: 'entrada', titulo: '', valor: '', data: '', hora: '', conta_id: '', categoria: '' });
  assert.equal(registro, null);
  assert.deepEqual(Object.keys(erros).sort(), ['categoria', 'conta_id', 'data', 'hora', 'titulo', 'valor']);
  assert.equal(erros.conta_id, 'Escolha a conta ou o cartão.');
});
test('valor zero ou negativo', () => {
  assert.equal(validarTransacao({ ...ok, valor: '0' }).erros.valor, 'O valor precisa ser maior que zero.');
  assert.equal(validarTransacao({ ...ok, valor: '-5' }).erros.valor, 'O valor precisa ser maior que zero.');
  assert.equal(validarTransacao({ ...ok, valor: 'abc' }).erros.valor, 'Valor inválido.');
});
test('data e hora impossíveis', () => {
  assert.equal(validarTransacao({ ...ok, data: '2026-02-30' }).erros.data, 'Data inválida.');
  assert.equal(validarTransacao({ ...ok, hora: '24:00' }).erros.hora, 'Hora inválida.');
});
test('limites de tamanho e tipo', () => {
  assert.equal(validarTransacao({ ...ok, titulo: 'x'.repeat(61) }).erros.titulo, 'Use até 60 caracteres.');
  assert.equal(validarTransacao({ ...ok, categoria: 'x'.repeat(31) }).erros.categoria, 'Use até 30 caracteres.');
  assert.equal(validarTransacao({ ...ok, tipo: 'transferencia' }).erros.tipo, 'Escolha entrada ou saída.');
});
```

- [ ] **Step 2: Rodar e ver falhar.** Run: `npm test`. Expected: FAIL.
- [ ] **Step 3: Implementar.** Vazio dá `'Preencha este campo.'`, exceto `conta_id`, que tem a mensagem do teste. Uma data válida segue `^\d{4}-\d{2}-\d{2}$` e precisa existir no calendário: confira com `Date.UTC` e compare o dia de volta. A hora segue `^([01]\d|2[0-3]):[0-5]\d$`.
- [ ] **Step 4: Rodar e ver passar.** Run: `npm test`.
- [ ] **Step 5: Commit.** `git commit -m "feat: regras de validação de transações"`.

---

### Task 5: Ajudantes de formulário compartilhados + travas em Contas

**Files:** Create `javascript/formulario.js`. Modify `javascript/contas.js`.

**Interfaces:**
- Produces (`formulario.js`), movidos de `contas.js` sem mudar o comportamento e com `dialogo` passado como parâmetro:
  - `elemento(etiqueta, classe?, texto?)`;
  - `mensagemErro(error, padrao): string`;
  - `mostrarErroGeral(dialogo, texto)`;
  - `mostrarErrosDosCampos(dialogo, erros)`;
  - `limparErros(dialogo)`;
  - `enquantoEspera(dialogo, chamada): Promise`;
  - `ligarFechamento(dialogo)`, que liga o toque no fundo e o `cancel` respeitando `dataset.ocupado`.
- Modify (`contas.js`):
  - Usa `formulario.js`.
  - **Na edição, esconde o segmento de tipo**, porque o tipo não muda depois de criado.
  - **Antes de excluir, conta as transações** com `banco.from('transacoes').select('id', { count: 'exact', head: true }).eq('conta_id', id)`. Se `count > 0`, mostra `mostrarErroGeral` com `Esta conta tem N transações. Exclua ou mova as transações antes.` ("1 transação" no singular) e não pergunta nada.
  - Se o `delete` voltar com `error.code === '23503'`, mostra `Esta conta tem transações. Exclua ou mova as transações antes.`.

- [ ] **Step 1: Extrair os ajudantes** e rodar `npm test`. Expected: todos passando (os testes não cobrem a tela).
- [ ] **Step 2: Verificar a etapa 2 no navegador** (localhost, logado): criar, editar, erro de campo, falha de rede, toque na borda e excluir continuam como antes.
- [ ] **Step 3: Implementar as duas travas e verificar.** Inserir uma transação de teste pelo console (`banco.from('transacoes').insert(…)`). Excluir a conta mostra "Esta conta tem 1 transação…" e a conta continua lá. Na edição, o segmento de tipo não aparece. Apagar a transação de teste e conferir que o excluir volta a funcionar.
- [ ] **Step 4: Commit.** `git commit -m "refactor: ajudantes de formulário compartilhados; contas com transações não são excluídas"`.

---

### Task 6: Tela "Transações"

**Files:** Create `javascript/transacoes.js`. Modify `javascript/app.js`, `css/estilo.css` e `sw.js` (`datas.js`, `transacoes-regras.js`, `formulario.js` e `transacoes.js` em `CASCA`; `VERSAO = 'v4'`).

**Interfaces:**
- Consumes: `banco`, `formatarReais`, `validarTransacao` e `CATEGORIAS_PADRAO`, `intervaloDoMes`, `intervaloDoDia`, `deDataHora`, `agora`, e os ajudantes de `formulario.js`.
- Produces: `export async function desenharTransacoes(tela: HTMLElement): Promise<void>`. O `app.js` chama em `mostrarTela('transacoes')`.

- [ ] **Step 1: Implementar seguindo o mockup aprovado:**
  - Carrega as contas (`id, descricao, tipo`) para o filtro e o formulário.
  - Monta a consulta com `.gte('data_hora', inicio).lt('data_hora', fim)` do mês, ou do dia se ele estiver escolhido. Acrescenta `.eq('conta_id')`, `.eq('categoria')` e `.eq('tipo')` quando escolhidos, e ordena por `data_hora` decrescente.
  - Agrupa por `deDataHora(...).data`, com o rótulo "Hoje", "Ontem" ou `Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Sao_Paulo' })`.
  - Entrada mostra `+ R$` em `--verde` e saída mostra `− R$` em `--tinta`.
  - As sugestões de categoria são `CATEGORIAS_PADRAO` mais as categorias distintas já usadas (`select('categoria')`).
  - O formulário segue o padrão da etapa 2, com `formulario.js`. Abre com Saída, a data e hora de `agora()` e a última conta usada na sessão.
  - Nos três estados vazios, usar os textos do Review Focus 4.
  - O filtro escolhido fica guardado só durante a sessão, numa variável do módulo. Nada no `localStorage`.
- [ ] **Step 2: Verificar no navegador** (logado):
  - criar uma saída e uma entrada;
  - uma saída de 30/11 às 23:30 aparece em novembro, no grupo do dia 30;
  - editar mantém a data e a hora;
  - filtros combinados;
  - "Limpar filtros";
  - lista vazia nos três estados;
  - falha de rede (simulada em `banco.rest.fetch`);
  - 360 px sem rolagem lateral, com título de 60 caracteres;
  - por fim, apagar os dados de teste.
- [ ] **Step 3: Rodar a suíte.** Run: `npm test`.
- [ ] **Step 4: Commit.** `git commit -m "feat: tela de transações com histórico e filtros"`.

---

### Task 7: Roteiro, revisão e publicação

- [ ] **Step 1:** Escrever `docs/testes/etapa-3.md` no formato da etapa 2. Itens:
  - lançar uma entrada e uma saída reais;
  - lançar uma de ontem à noite;
  - filtros;
  - editar e excluir;
  - tentar excluir uma conta com transações;
  - modo avião ao salvar;
  - os mesmos dados no PC.
- [ ] **Step 2:** Revisão final do branch (revisor novo, mais o fix pass).
- [ ] **Step 3:** Publicar com o "pode" do Gustavo (juntar no `main` e rodar `git push`) e conferir o site.
- [ ] **Step 4:** O Gustavo executa o roteiro, e as falhas são corrigidas antes de fechar.
