# Etapa 5 — Início Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A tela de Início mostra o saldo de hoje, o saldo projetado numa data, os cartões com a fatura, as últimas transações e o resumo de um mês com o gráfico "Saiu por categoria".

**Architecture:** Todos os números saem de **funções SQL** novas (`sql/05_inicio.sql`), para não depender do limite de 1000 linhas do Supabase e para o Gustavo estudar SQL:
- `cobrancas_previstas(limite)` gera as próximas cobranças das assinaturas ativas, sem gravar nada;
- `saldo_ate(limite)` soma o saldo das contas correntes até um instante e, se o instante for futuro, desconta as cobranças previstas e o que falta pagar das faturas que vencem antes dele;
- `resumo_do_mes(mes)` devolve entrou, saiu e o saldo no fim do mês;
- `saiu_por_categoria(mes)` devolve as saídas do mês por categoria.

A tela (`javascript/inicio.js`) só pede os números prontos e desenha. O gráfico usa **Chart.js** por `<script>` de CDN, como o Supabase, guardado também na cópia offline do service worker. As regras puras da tela (meses vizinhos, juntar "Outras", quando mostrar o aviso de previsão) ficam em `javascript/inicio-regras.js`, testadas no Node.

**Tech Stack:** HTML, CSS e JS (módulos ES, sem build), supabase-js 2.45.4, Chart.js 4.4.1 (UMD), PostgreSQL (Supabase) com funções `sql`/`plpgsql`, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-29-etapa-5-inicio-design.md` (a autoridade desta etapa), que parte de `docs/superpowers/specs/2026-11-29-app-financas-design.md` (seção 6.1 e regras 2, 4 e 7 da seção 8).

## Global Constraints

- As mesmas regras das etapas 1 a 4: sem build; comentário de estudo em português em cada arquivo; **SQL comentado cláusula por cláusula**; dinheiro em centavos; `valor` sempre positivo e o sinal vem do `tipo`.
- **Laranja só no botão principal.** O Início não tem botão principal: nada laranja nesta tela. Saídas "−" em tinta, entradas "+" em verde `#2b9a66`.
- **Fuso:** SQL com `at time zone 'America/Sao_Paulo'`; JS com `FUSO`/`FUSO_FIXO` de `datas.js`. Os limites que o JS manda ao banco são instantes ISO com `-03:00` (ex.: `intervaloDoDia('2026-12-10').fim`).
- **Funções SQL novas:** `security invoker`, `set search_path = ''`, `stable` quando só leem, `revoke execute … from public, anon` e `grant execute … to authenticated` só nas que o app chama. Arquivo pode ser rodado de novo (`create or replace`).
- **"Tudo antes do limite":** as funções de saldo usam `data_hora < limite` (limite fora). "Saldo hoje" = `saldo_ate(now())`; "Saldo em [dia]" = `saldo_ate(meia-noite do dia seguinte)`; "Saldo no fim do mês" = `saldo_ate(meia-noite do dia 1º do mês seguinte)`.
- **Previsões só para limite > `now()`.** O "Saldo hoje" nunca desconta fatura nem cobrança prevista.
- Regras do spec, copiadas:
  - saldo de uma conta corrente = "saldo inicial + entradas dessa conta − saídas dessa conta − pagamentos de fatura feitos **com** essa conta";
  - "Compras no cartão **não** mexem no saldo; só o pagamento da fatura mexe";
  - entrou/saiu = linhas de `lancamentos` do mês "em **todas** as contas e cartões. Pagamento de fatura **não** conta como saiu";
  - estorno no cartão conta como "entrou";
  - faturas a pagar: "de cada fatura com vencimento ≤ T, o que falta pagar dela (total, já com as cobranças previstas, − pago), quando for maior que zero", incluindo as já vencidas;
  - categoria sem diferença entre maiúsculas e minúsculas;
  - mais de 7 categorias: as menores viram "Outras"; mês sem saídas: "Nada saiu neste mês.";
  - "Saldo em" começa no último dia do mês corrente;
  - últimas transações: as 5 linhas de `lancamentos` mais recentes com data ≤ agora;
  - aviso "Inclui faturas e assinaturas previstas" abaixo do "Saldo em" e no resumo de meses com previsões.
- Ordem da tela (decisão do Gustavo): 1) Saldo hoje + Saldo em; 2) carrossel de cartões + faixa da fatura; 3) últimas transações; 4) resumo do mês ‹ › ; 5) gráfico "Saiu por categoria" do mesmo mês.
- O Gustavo roda o SQL no SQL Editor e manda o print da conferência. Push só depois do "pode" dele.

## Review Focus

1. **Compra no cartão contada duas vezes.** Uma compra de R$ 100 no cartão e o pagamento de R$ 100 da fatura: "Saiu" do mês = R$ 100 (não 200); "Saldo hoje" cai R$ 100 só no dia do pagamento. Verificação na Tarefa 5.
2. **Assinatura já cobrada aparecendo de novo como prevista.** `cobrancas_previstas` só gera ciclos acima de `ultimo_ciclo`; uma cobrança lançada e depois excluída também não volta como prevista. Conferência da Tarefa 2 e verificação na Tarefa 5.
3. **Pagamento de fatura com data futura.** Ele só entra no saldo projetado a partir da data dele, e o "pago" que abate a fatura no cálculo de `saldo_ate(limite)` conta só pagamentos antes do limite. Assim, um saldo projetado para antes do pagamento desconta a fatura inteira, e um depois não desconta nada. Verificação na Tarefa 5.
4. **Virada do mês perto da meia-noite.** Uma saída em 31/12 às 23:30 conta em dezembro, não em janeiro; uma em 01/01 às 00:00 conta em janeiro. Conferência da Tarefa 2 (limites de `resumo_do_mes`) e verificação na Tarefa 5.
5. **Data escolhida no passado ou longe demais.** "Saldo em" um dia passado mostra o saldo real daquele dia, sem previsões e sem o aviso. Uma data absurda (ano 9999) é recusada pelo banco com uma frase em português, mostrada na tela, em vez de travar. Teste da Tarefa 3 (`temPrevisao`) e verificação na Tarefa 5.

---

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `sql/05_inicio.sql`, `sql/05_inicio_conferencia.sql` | `vencimento_da_fatura`, `cobrancas_previstas`, `saldo_ate`, `resumo_do_mes`, `saiu_por_categoria`, grants e conferência |
| `javascript/inicio-regras.js` | Pura: mês vizinho, último dia do mês, juntar "Outras", quando há previsão |
| `javascript/inicio.js` | A tela de Início |
| `javascript/faturas.js` (modify) | Passa a exportar `faixaDaFatura` (movida de `contas.js`) |
| `javascript/contas.js` (modify) | Usa `faixaDaFatura` de `faturas.js` |
| `javascript/transacoes.js` (modify) | Exporta `itemDaTransacao` (o desenho de um item, sem o toque) |
| `javascript/app.js` (modify) | Rota `inicio` → `desenharInicio` |
| `index.html`, `sw.js` (modify) | `<script>` do Chart.js; CASCA com a biblioteca e os arquivos novos, `VERSAO` `'v6'` |
| `css/estilo.css` (modify) | Seção 11: Início |
| `javascript/testes/inicio-regras.test.js` | Testes |
| `docs/mockups/etapa-5.html`, `docs/testes/etapa-5.md` | Mockup e roteiro |

---

### Task 1: Mockup (aprovação do Gustavo)

**Files:**
- Create: `docs/mockups/etapa-5.html`

**Interfaces:**
- Produces: o desenho aprovado que as Tarefas 4 e 5 seguem.

- [ ] **Step 1: Montar o mockup** a partir do desenho aprovado na conversa (versão 2), no visual real do app (`css/estilo.css`, fontes Bricolage Grotesque + Inter), com dados de exemplo:
  - celular (360 px) com os 5 blocos na ordem dos Global Constraints;
  - computador (1280 px) com a coluna lateral e os blocos em duas colunas (esquerda: saldo, cartões, últimas transações; direita: resumo e gráfico);
  - carrossel com 2 cartões e bolinhas; a faixa da fatura muda com o cartão à vista;
  - o gráfico com Chart.js 4.4.1 (barras deitadas, cor `#202020`), ‹ › trocando o mês;
  - estados: sem cartão ("Cadastre um cartão em Contas ›"), mês sem saídas ("Nada saiu neste mês."), aviso "Inclui faturas e assinaturas previstas".
  - Comentário no topo: o que o mockup mostra e "Aguardando aprovação do Gustavo".
- [ ] **Step 2: Conferir no navegador** em 360 px e 1280 px: sem rolagem horizontal (`document.documentElement.scrollWidth <= innerWidth`), o carrossel encaixa um cartão por vez.
- [ ] **Step 3: Pedir aprovação.** Depois do "aprovado", trocar o comentário para "Aprovado pelo Gustavo em <data>".
- [ ] **Step 4: Commit**

```bash
git add docs/mockups/etapa-5.html
git commit -m "docs: mockup da etapa 5 aprovado"
```

---

### Task 2: SQL — saldo, previsões e resumo do mês

**Files:**
- Create: `sql/05_inicio.sql`, `sql/05_inicio_conferencia.sql`

**Interfaces:**
- Consumes (da etapa 4): `somar_meses(timestamptz, int)`, `dia_no_mes(date, int)`, `fatura_da_compra(timestamptz, int)`, tabela `assinaturas` (`inicio`, `ativa`, `ultimo_ciclo`, `conta_id`, `titulo`, `valor`, `categoria`), visão `lancamentos` (`conta_id`, `tipo`, `categoria`, `valor`, `data_hora`, `fatura`), tabela `pagamentos_fatura` (`cartao_id`, `fatura`, `conta_id`, `valor`, `data_hora`), `contas` (`tipo in ('corrente','credito')`, `saldo_inicial`, `dia_fechamento`, `dia_vencimento`).
- Produces (o app chama por `banco.rpc`):
  - `saldo_ate(limite timestamptz) returns bigint`
  - `resumo_do_mes(mes date) returns table (entrou bigint, saiu bigint, saldo_fim bigint)` — `mes` = dia 1º do mês; uma linha.
  - `saiu_por_categoria(mes date) returns table (categoria text, total bigint)` — ordenado por `total desc`.
- Produces (internas, sem grant ao app): `vencimento_da_fatura(fatura date, dia_fechamento int, dia_vencimento int) returns date`, `cobrancas_previstas(limite timestamptz) returns table (conta_id uuid, categoria text, valor bigint, data_hora timestamptz, fatura date)`.

- [ ] **Step 1: Escrever `vencimento_da_fatura`** com a mesma regra da visão `faturas` (vence no mês do fechamento quando `dia_vencimento > dia_fechamento`; senão no mês seguinte; dia que não existe vira o último, via `dia_no_mes`). `immutable`. A visão `faturas` não muda.
- [ ] **Step 2: Escrever `cobrancas_previstas(limite)`**, `stable`, `security invoker`:
  - para cada assinatura ativa de `auth.uid()`, os ciclos `k` de `ultimo_ciclo + 1` até os meses entre `inicio` e `limite` (mesma conta de meses de `cobrar_assinaturas`), com `somar_meses(inicio, k) < limite`;
  - `fatura` = `fatura_da_compra(data, c.dia_fechamento)` quando a conta é cartão; senão `null`;
  - se `limite > now() + interval '50 years'`: `raise exception 'Escolha uma data mais próxima.'` (P0001, a tela mostra a frase).
- [ ] **Step 3: Escrever `saldo_ate(limite)`**, `stable`, `security invoker`. Soma, só para contas `tipo = 'corrente'` do usuário:
  - `saldo_inicial` de todas;
  - `+ valor` das entradas e `− valor` das saídas de `transacoes` dessas contas com `data_hora < limite`;
  - `− valor` dos `pagamentos_fatura` com `conta_id` dessas contas e `data_hora < limite`.
  - Se `limite > now()`, também:
    - `− valor` das `cobrancas_previstas(limite)` em contas correntes;
    - `− greatest(total − pago, 0)` de cada fatura (cartão, fatura) com `vencimento_da_fatura(...)` anterior ao limite (comparando a meia-noite local do vencimento com o limite), onde `total` = soma de `lancamentos` daquela fatura (saída soma, entrada diminui) + as `cobrancas_previstas(limite)` naquele cartão e fatura, e `pago` = soma dos `pagamentos_fatura` daquela fatura **com `data_hora < limite`**.
  - Usar `coalesce(…, 0)` em cada soma: sem contas, o saldo é 0.
- [ ] **Step 4: Escrever `resumo_do_mes(mes)`**, `stable`, `security invoker`:
  - `inicio` = `mes::timestamp at time zone 'America/Sao_Paulo'`; `fim` = `(mes + interval '1 month')::timestamp at time zone 'America/Sao_Paulo'`;
  - `entrou` = soma das entradas de `lancamentos` com `inicio <= data_hora < fim`;
  - `saiu` = soma das saídas de `lancamentos` no mesmo intervalo + as `cobrancas_previstas(fim)` com `data_hora >= inicio`;
  - `saldo_fim` = `saldo_ate(fim)`.
- [ ] **Step 5: Escrever `saiu_por_categoria(mes)`**: as mesmas saídas do Step 4 (lançadas + previstas), agrupadas por `lower(categoria)`; o nome mostrado é o da linha mais recente do grupo; `order by total desc`.
- [ ] **Step 6: Permissões (todas as 5).** `revoke execute … from public, anon` nas 5 e `grant execute … to authenticated` nas 5. As internas também precisam do grant: como tudo é `security invoker`, `saldo_ate` chama `cobrancas_previstas` com as permissões de quem está logado. Elas só leem os dados do próprio usuário pelo RLS, então não há o que esconder.

- [ ] **Step 7: Escrever `sql/05_inicio_conferencia.sql`** (não altera nada; cada linha "OK"/"CONFERIR"):
  - as 5 funções existem e são `security invoker` (`pg_proc.prosecdef = false`);
  - `anon` não executa nenhuma (`has_function_privilege('anon', …, 'execute') = false`);
  - `vencimento_da_fatura('2026-11-01', 5, 12) = '2026-11-12'`; `('2026-11-01', 28, 5) = '2026-12-05'`; `('2027-02-01', 31, 31)` vence em `'2027-03-31'`;
  - `vencimento_da_fatura` bate com a visão `faturas` em todas as linhas existentes (`count(*) filter (where diferente) = 0`);
  - limites do mês: `('2026-12-01'::timestamp at time zone 'America/Sao_Paulo')` = `'2026-12-01 03:00:00+00'` e o `fim` de dezembro = `'2027-01-01 03:00:00+00'`.
- [ ] **Step 8: O Gustavo roda** `05_inicio.sql` e depois `05_inicio_conferencia.sql` no SQL Editor.
  Expected: todas as linhas "OK".
- [ ] **Step 9: Commit**

```bash
git add sql/05_inicio.sql sql/05_inicio_conferencia.sql
git commit -m "feat: funções SQL do Início (saldo, previsões, resumo do mês)"
```

---

### Task 3: Regras puras do Início

**Files:**
- Create: `javascript/inicio-regras.js`, `javascript/testes/inicio-regras.test.js`

**Interfaces:**
- Produces:
  - `mesVizinho(mes: 'AAAA-MM', passo: number): 'AAAA-MM'`
  - `ultimoDiaDoMes(mes: 'AAAA-MM'): 'AAAA-MM-DD'`
  - `juntarOutras(lista: {categoria, total}[], maximo = 7): {categoria, total}[]` — já vem ordenada por total desc; até `maximo` itens ficam iguais; acima disso, ficam os `maximo` primeiros + `{ categoria: 'Outras', total: soma do resto }`.
  - `temPrevisao(dia: 'AAAA-MM-DD', hoje: 'AAAA-MM-DD'): boolean` — `true` quando `dia >= hoje` (o "Saldo em" inclui o dia inteiro; hoje ainda tem horas pela frente). Para o resumo, a tela chama com `ultimoDiaDoMes(mes)`.

- [ ] **Step 1: Escrever os testes**

```js
test('mês vizinho vira o ano', () => {
  assert.equal(mesVizinho('2026-12', 1), '2027-01');
  assert.equal(mesVizinho('2027-01', -1), '2026-12');
  assert.equal(mesVizinho('2026-11', 0), '2026-11');
});
test('último dia do mês, com fevereiro bissexto', () => {
  assert.equal(ultimoDiaDoMes('2026-11'), '2026-11-30');
  assert.equal(ultimoDiaDoMes('2026-12'), '2026-12-31');
  assert.equal(ultimoDiaDoMes('2028-02'), '2028-02-29');
  assert.equal(ultimoDiaDoMes('2027-02'), '2027-02-28');
});
test('até 7 categorias ficam como estão; acima disso, o resto vira Outras', () => {
  const sete = Array.from({ length: 7 }, (_, i) => ({ categoria: `C${i}`, total: 70 - i }));
  assert.deepEqual(juntarOutras(sete), sete);
  const nove = [...sete, { categoria: 'C7', total: 5 }, { categoria: 'C8', total: 4 }];
  assert.deepEqual(juntarOutras(nove), [...sete, { categoria: 'Outras', total: 9 }]);
  assert.deepEqual(juntarOutras([]), []);
});
test('previsão: hoje e dias futuros sim, passado não', () => {
  assert.equal(temPrevisao('2026-11-29', '2026-11-29'), true);
  assert.equal(temPrevisao('2026-12-31', '2026-11-29'), true);
  assert.equal(temPrevisao('2026-11-28', '2026-11-29'), false);
});
```

- [ ] **Step 2: Rodar e ver falhar.** Run: `npm test` — Expected: FAIL (módulo `inicio-regras.js` não existe).
- [ ] **Step 3: Implementar `javascript/inicio-regras.js`** (datas como texto, com `Date.UTC` para as viradas, como em `datas.js`).
- [ ] **Step 4: Rodar.** Run: `npm test` — Expected: PASS, suíte inteira verde (51 + 4).
- [ ] **Step 5: Commit**

```bash
git add javascript/inicio-regras.js javascript/testes/inicio-regras.test.js
git commit -m "feat: regras puras do Início"
```

---

### Task 4: Peças reaproveitadas e o Chart.js

**Files:**
- Modify: `javascript/faturas.js`, `javascript/contas.js`, `javascript/transacoes.js`, `index.html`, `sw.js`

**Interfaces:**
- Consumes: `situacoesDasFaturas` (etapa 4), `abrirFatura(cartao, contasCorrentes, aoMudar)`.
- Produces:
  - `faixaDaFatura(cartao, faturasDoCartao, correntes, aoMudar): HTMLButtonElement` exportada de `faturas.js` (movida de `contas.js` sem mudar o texto; o 4º parâmetro substitui o `carregar` fixo).
  - `itemDaTransacao(t, conta, hora): HTMLButtonElement` exportada de `transacoes.js` — o mesmo desenho de `itemDaLista` **sem** o `addEventListener`; `itemDaLista` passa a chamar `itemDaTransacao` e acrescentar o toque que abre a compra.
  - `window.Chart` disponível em todas as telas.

- [ ] **Step 1: Mover `faixaDaFatura`** para `faturas.js` e importar em `contas.js` (`faixaDaFatura(c, …, correntes, carregar)`). `contas.js` deixa de importar o que só a faixa usava.
- [ ] **Step 2: Extrair `itemDaTransacao`** em `transacoes.js`.
- [ ] **Step 3: Chart.js.** Em `index.html`, antes de `app.js`: `<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js"></script>`. Em `sw.js`:
  - trocar a constante única por `const BIBLIOTECAS = [<supabase>, <chart.js>]`, usada na CASCA (`...BIBLIOTECAS`) e no `fetch` (`BIBLIOTECAS.includes(pedido.url)`);
  - acrescentar `javascript/inicio-regras.js` à CASCA (em ordem alfabética, sem repetir). `javascript/inicio.js` só entra na Tarefa 5, quando o arquivo existir: `cache.addAll` falha inteiro com um 404;
  - `VERSAO = 'v6'`.
- [ ] **Step 4: Verificar.** Run: `npm test` — Expected: PASS. No navegador (`preview_start` "site"): Contas mostra a faixa da fatura e abre a fatura como antes; Transações abre uma compra ao tocar; `typeof Chart === 'function'`; no console, nenhum erro do service worker.
- [ ] **Step 5: Commit**

```bash
git add javascript/faturas.js javascript/contas.js javascript/transacoes.js index.html sw.js
git commit -m "refactor: faixa da fatura e item da transação reaproveitáveis; Chart.js na casca"
```

---

### Task 5: A tela de Início

**Files:**
- Create: `javascript/inicio.js`
- Modify: `javascript/app.js`, `css/estilo.css`, `sw.js` (acrescentar `javascript/inicio.js` à CASCA)

**Interfaces:**
- Consumes: as 3 funções RPC da Tarefa 2; as 4 regras da Tarefa 3; `faixaDaFatura` e `itemDaTransacao` da Tarefa 4; `cobrarAssinaturas()`, `logoDoBanco`, `formatarReais`, `agora`, `deDataHora`, `intervaloDoDia`, `elemento`, `mensagemErro`, visões `faturas` e `lancamentos`.
- Produces: `desenharInicio(tela: HTMLElement): Promise<void>`.

- [ ] **Step 1: Montar a tela** seguindo o mockup aprovado:
  - ao abrir: `await cobrarAssinaturas()`; depois, em paralelo (`Promise.all`): `contas`, `faturas`, as 5 últimas de `lancamentos` (`.lte('data_hora', agora em ISO).order('data_hora', { ascending: false }).limit(5)`) e `rpc('saldo_ate', { limite: new Date().toISOString() })`;
  - **Saldo em**: `<input type="date">` com `ultimoDiaDoMes(agora().mes)`; a cada mudança, `rpc('saldo_ate', { limite: intervaloDoDia(dia).fim })` e o aviso de previsão conforme `temPrevisao(dia, hoje)`; campo vazio não consulta;
  - **Carrossel**: só cartões (`tipo = 'credito'`); rolagem lateral com `scroll-snap`; o cartão à vista (o mais perto do centro, ao parar a rolagem) troca as bolinhas e a `faixaDaFatura(cartao, faturas do cartão, correntes, recarregar)` abaixo; sem cartão: link "Cadastre um cartão em Contas ›" para `#contas`;
  - **Últimas transações**: `itemDaTransacao` para cada uma; tocar em qualquer item ou em "Ver todas ›" vai para `#transacoes`; vazio: "Nenhuma transação ainda.";
  - **Resumo do mês**: ‹ Mês Ano › (`mesVizinho`), começa em `agora().mes`; a cada troca, em paralelo, `rpc('resumo_do_mes', { mes: \`${mes}-01\` })` e `rpc('saiu_por_categoria', …)`; Resultado = entrou − saiu (com "+"/"−"); aviso de previsão com `temPrevisao(ultimoDiaDoMes(mes), hoje)`; respostas atrasadas de um mês anterior são descartadas (contador de pedido, como em `transacoes.js`);
  - **Gráfico**: `juntarOutras(...)`; `new Chart(canvas, { type: 'bar', options: { indexAxis: 'y', … } })`, cor `#202020`, sem legenda, valores com `formatarReais` no eixo e no toque; destruir o gráfico anterior antes de criar outro (`grafico?.destroy()`); sem saídas: "Nada saiu neste mês." no lugar do `<canvas>`; sem `window.Chart` (CDN fora do ar na 1ª abertura): mostrar a lista de categorias e valores como texto;
  - **Falhas**: cada bloco mostra a mensagem de `mensagemErro` no próprio lugar (sem internet: a frase de conexão das outras telas), com "Tentar de novo".
- [ ] **Step 2: Ligar a rota** em `app.js` (`nome === 'inicio'` → `desenharInicio(tela)`) e apagar o aviso "Em breve" que não é mais usado pelo Início.
- [ ] **Step 3: CSS** — seção `/* 11) Início (mockup da etapa 5) */`: carrossel, bolinhas, os 4 números do resumo, o bloco do gráfico com altura fixa no wrapper (o `<canvas>` sem altura própria), duas colunas a partir de 1024 px.
- [ ] **Step 4: Verificar no navegador** com dados TESTE (apagar no fim; os dados do Gustavo ficam intactos), em 375 px e 1280 px:
  - os 5 casos do Review Focus;
  - uma assinatura em conta corrente e outra no cartão: o "Saldo em" do fim do mês seguinte desconta as duas (a do cartão pela fatura, no vencimento);
  - "Saldo hoje" bate com a conta à mão (saldo inicial + entradas − saídas − pagamentos);
  - meses passados sem aviso de previsão; mês corrente com aviso;
  - 9 categorias num mês → 7 barras + "Outras";
  - modo offline (`navigator.onLine` falso / rede cortada): o app abre e cada bloco mostra a mensagem de conexão;
  - sem rolagem horizontal (`scrollWidth <= innerWidth`) nos dois tamanhos.
- [ ] **Step 5: Rodar.** Run: `npm test` — Expected: PASS.
- [ ] **Step 6: Commit**

```bash
git add javascript/inicio.js javascript/app.js css/estilo.css sw.js
git commit -m "feat: tela de Início com saldo, cartões, resumo do mês e gráfico"
```

---

### Task 6: Roteiro, revisão e publicação

**Files:**
- Create: `docs/testes/etapa-5.md`

- [ ] **Step 1: Escrever o roteiro** no formato de `docs/testes/etapa-4.md` (celular e computador), cobrindo: comparar o "Saldo hoje" com o app do banco; "Saldo em" no dia de um aluguel futuro e no fim do mês; o aviso de previsão; passar os cartões e abrir a fatura pela faixa; últimas transações e "Ver todas"; trocar de mês no resumo e conferir o gráfico; modo avião.
- [ ] **Step 2: Commit**

```bash
git add docs/testes/etapa-5.md
git commit -m "test: roteiro de teste manual da etapa 5"
```

- [ ] **Step 3: Revisão final** do branch inteiro (pacote de revisão + revisor no modelo mais capaz), com este Review Focus.
- [ ] **Step 4: Publicar só depois do "pode"** do Gustavo: merge de `etapa-5` na `main`, push, conferir que o site serve `sw.js` com `VERSAO = 'v6'` e o `chart.umd.js` em 200.
