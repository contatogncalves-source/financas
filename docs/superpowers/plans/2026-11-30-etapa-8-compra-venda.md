# Etapa 8 — Comprar e vender investimentos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O Gustavo registra compras e vendas (e aplicações e resgates na caixinha), inclusive da carteira que já tem, e vê, por ativo e no total, quanto investiu, quanto vale hoje e quanto rendeu. O saldo do Início conta só os movimentos feitos com uma conta.

**Architecture:**
- **Banco** (`sql/08_carteira.sql`):
  - **Tabela `movimentos`**:
    - cada linha é uma compra ou uma venda de um ativo;
    - na caixinha, a compra é uma aplicação e a venda é um resgate;
    - a conta corrente é opcional. Sem conta, o movimento significa "já estava na carteira" ou "não registrar entrada".
  - **Gatilhos**:
    - conferem a conta (só conta corrente);
    - conferem que a quantidade é inteira em ações e FIIs;
    - conferem que **as cotas nunca ficam negativas em nenhuma data**.
  - **Função `indice_cdi(taxa, dia)`**: o produto de (1 + CDI do dia × % do CDI), dia a dia. Ela transforma a caixinha em "cotas", como decidido na regra 13 do spec.
  - **Função `carteira()`**, em `plpgsql`: percorre os movimentos em ordem e calcula o custo médio, como o Gustavo faria à mão. Devolve uma linha por ativo, com cotas, preço médio, investido, valor atual, valorização e rendimento.
  - **`saldo_ate`** (etapa 5) ganha o termo dos movimentos com conta.
- **Robô:** passa a buscar o histórico do CDI desde a primeira aplicação na caixinha, em pedidos de no máximo 10 anos.
- **App:**
  - `javascript/carteira-regras.js` (puro, testado);
  - `javascript/carteira.js`: o detalhe do ativo e os formulários de compra e venda;
  - a tela de Investimentos (etapa 7) ganha o resumo e os números da carteira.

**Tech Stack:** HTML, CSS e JS sem build; PostgreSQL (Supabase) com `plpgsql`; Python 3.12 só com a biblioteca padrão; `node --test` e `pytest`.

**Spec:** `docs/superpowers/specs/2026-11-30-etapa-8-compra-venda-design.md` (a autoridade), que parte do design geral (6.5 e regras 2, 7 e 9) e do spec da etapa 7.

## Global Constraints

- **Regras das etapas anteriores:**
  - comentário de estudo em todo arquivo;
  - SQL comentado cláusula por cláusula;
  - dinheiro em centavos (`valor bigint`);
  - preço e quantidade em `numeric(24, 8)`;
  - `textContent` para os textos do banco;
  - laranja só em "+ Ativo" e em "Salvar".
- **Tabela nova:**
  - RLS com 4 políticas;
  - grants explícitos a `authenticated`;
  - `revoke all … from anon`;
  - `grant select on movimentos to service_role`, porque o robô precisa da data da primeira aplicação (lição da etapa 7).
- **Funções:**
  - `set search_path = ''`, `security invoker`;
  - nenhum parâmetro com nome de coluna (lição `contas.limite`);
  - "agora" e "hoje" pelo relógio do banco.
- **SQL:**
  - `sql/08_carteira.sql` pode ser rodado de novo;
  - a conferência **chama** `carteira()`, `indice_cdi()` e `saldo_ate()`.
- **Regras do spec, copiadas:**
  - a conta do movimento é **só conta corrente**; sem conta, "Já estava na carteira" ou "Não registrar entrada";
  - ação e FII com quantidade inteira; os outros tipos com até 8 casas;
  - na compra e na venda de hoje, o preço vem do robô e pode ser editado;
  - valor em R$ = quantidade × preço, arredondado. Na ação dos EUA, × o dólar mais recente, e pode ser editado;
  - venda e resgate não podem passar do que ele tinha **naquela data**. Editar ou excluir confere de novo os movimentos seguintes;
  - **custo médio**: vender X cotas tira do custo X × (custo ÷ cotas antes da venda);
  - **valorização** = preço atual ÷ preço médio − 1;
  - **rendimento** = valor atual em R$ ÷ investido em R$ − 1;
  - ação dos EUA: o valor atual usa o dólar mais recente, e o investido usa o R$ que ele pagou;
  - **caixinha**:
    - aplicar ou resgatar em R$;
    - cotas = valor ÷ `indice_cdi(taxa, dia)`;
    - valor atual = cotas × `indice_cdi(taxa, hoje)`;
    - etiqueta ESTIMADO, valor bruto;
    - sem o histórico do CDI que cubra a data: "Aguardando o CDI do robô", e fica fora do total;
  - ativo sem preço: aceita compra com preço digitado, mostra "—" e fica fora do total. O resumo avisa "N ativo(s) sem preço fora do total";
  - **saldo**: compras e aplicações com conta são descontadas, e vendas e resgates com conta são somados, quando a data é anterior ao limite. Nada disso entra no "Entrou/Saiu" nem no gráfico;
  - excluir um ativo que tem movimentos é bloqueado: "Este ativo tem compras ou vendas. Exclua-as antes.".

## Review Focus

1. **O saldo bate com o banco.**
   - Compra antiga sem conta: o "Saldo hoje" não muda.
   - Compra de hoje com conta: o "Saldo hoje" cai o valor.
   - Venda com conta: o saldo sobe.
   - Em nenhum dos casos o "Saiu" ou o "Entrou" do mês muda.
   - Verificação na Tarefa 5.
2. **Vender o que não tinha naquela data.**
   - Compra de 10 em 01/11 e venda de 10 em 05/11. Excluir a compra, ou mudar a data dela para 10/11, é recusado.
   - Uma venda de 11 é recusada.
   - Conferência da Tarefa 2 e verificação na Tarefa 5.
3. **Custo médio** (testado em SQL com casos fixos na conferência):
   - compra de 10 a R$ 10 e compra de 10 a R$ 20: preço médio 15 e investido R$ 300;
   - venda de 5: cotas 15, investido R$ 225 e preço médio 15;
   - venda de todas: cotas 0, e o ativo sai do resumo.
4. **Caixinha.**
   - CDI de 0,05% ao dia, 100%, 2 dias depois da aplicação de R$ 1.000: valor ≈ R$ 1.001,00 (1000 × 1,0005²).
   - Resgate de metade: o investido cai pela metade, e o rendimento % se mantém.
   - CDI ausente na data: "Aguardando o CDI do robô".
   - Conferência da Tarefa 2 (`indice_cdi` com valores fixos) e testes da Tarefa 4.
5. **Ação dos EUA e ativo sem preço.**
   - Valor atual = cotas × preço em US$ × o dólar mais recente.
   - Ativo com erro do robô e compra com preço digitado: aparece "—" e ele não entra nos totais.
   - Verificação na Tarefa 5.

---

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `sql/08_carteira.sql`, `sql/08_carteira_conferencia.sql` | `movimentos`, gatilhos, `indice_cdi`, `carteira()`, `saldo_ate` atualizado, grants e conferência |
| `javascript/carteira-regras.js` (+ teste) | Validar o movimento, sugerir o valor em R$, formatar o percentual, somar o resumo |
| `javascript/carteira.js` | Detalhe do ativo, formulário Comprar/Vender (Aplicar/Resgatar), histórico de movimentos |
| `javascript/investimentos.js` (modify) | Resumo da carteira no topo, números por ativo, tocar abre o detalhe |
| `python/cotacoes/robo.py`, `banco.py`, `leitores.py` (+ testes) | Histórico do CDI desde a primeira aplicação |
| `sw.js` (`VERSAO` `'v9'`), `css/estilo.css` | Casca e seção 14 do CSS |
| `docs/mockups/etapa-8.html`, `docs/testes/etapa-8.md` | Mockup e roteiro |

---

### Task 1: Mockup (aprovação do Gustavo)

**Files:** Create `docs/mockups/etapa-8.html`

- [ ] **Step 1: Montar o mockup** no visual real, no padrão de `docs/mockups/etapa-7.html`:
  - **Celular · Investimentos:**
    - o resumo no topo, com valor atual, investido e rendimento, e o aviso "1 ativo sem preço fora do total";
    - os ativos com cotas, preço médio, valor atual, investido, valorização e rendimento (verde quando positivo);
    - a caixinha com a etiqueta ESTIMADO;
    - um ativo sem movimentos, como na etapa 7.
  - **Celular · detalhe do ativo:**
    - os números;
    - os botões Comprar e Vender (Aplicar e Resgatar na caixinha);
    - o histórico de movimentos;
    - "Editar ativo".
  - **Celular · Comprar:**
    - data e hora;
    - quantidade;
    - preço já preenchido ("pelo robô às 14:30");
    - valor em R$;
    - "Saiu de", com as contas correntes e "Já estava na carteira".
  - **Celular · Vender:** "Entra em", com "Não registrar entrada", e o erro "Você tinha só 10 cotas nessa data.".
  - **Celular · Aplicar na caixinha:** só o valor em R$, a data e a conta.
  - **Computador.**
- [ ] **Step 2: Conferir** em 360 px. **Step 3: Pedir aprovação**, trocar o comentário e fazer o **commit**.

---

### Task 2: SQL — movimentos, carteira e saldo

**Files:** Create `sql/08_carteira.sql`, `sql/08_carteira_conferencia.sql`

**Interfaces:**
- Produces:
  - **constraint `ativos_id_dono unique (id, user_id)`** em `ativos`, se não existir.
  - **`movimentos`:**
    - colunas `id`, `user_id default auth.uid()`, `ativo_id uuid not null`, `tipo text in ('compra', 'venda')`, `data_hora timestamptz`, `quantidade numeric(24, 8) null` (null só na caixinha), `preco numeric(24, 8) null` (null só na caixinha), `valor bigint not null check (valor > 0)`, `conta_id uuid null`, `criado_em`;
    - FK `(ativo_id, user_id) → ativos (id, user_id) on delete restrict`;
    - FK `(conta_id, user_id) → contas (id, user_id) on delete restrict`;
    - check: na caixinha, quantidade e preço são nulos; nos outros tipos, os dois são `> 0`. Como depende do tipo do ativo, essa regra fica num gatilho.
  - **`indice_cdi(taxa_do_ativo numeric, dia date) returns numeric`**, `stable`:
    - `exp(sum(ln(1 + valor / 100 * taxa / 100)))` dos CDI com `data < dia`;
    - devolve null se não houver CDI anterior ao dia. Assim, uma aplicação no dia d rende a partir do CDI do próprio dia d, que entra no índice do dia seguinte;
    - também precisa do grant ao `service_role`? Não, o robô não a usa.
  - **`carteira()`**, `returns table (ativo_id uuid, cotas numeric, preco_medio numeric, investido bigint, valor_atual bigint, valorizacao numeric, rendimento numeric, sem_preco boolean)`:
    - `plpgsql`, `security invoker`;
    - percorre os movimentos de cada ativo do usuário por `data_hora, criado_em`;
    - na compra: `cotas += q`, `custo_brl += valor` e `custo_moeda += q × preço`;
    - na venda: `fração = q / cotas`, `custo_brl −= custo_brl × fração` e `custo_moeda −= custo_moeda × fração`, e depois `cotas −= q`;
    - na caixinha, `q = valor / indice_cdi(taxa, data)`;
    - preço médio = `custo_moeda / cotas`;
    - valor atual: `cotas × preco_brl` de `ativos_com_preco`; na caixinha, `cotas × indice_cdi(taxa, hoje)`;
    - `sem_preco` quando não há preço, ou, na caixinha, quando falta CDI;
    - ativos com cotas = 0 ficam de fora.
  - **Gatilhos em `movimentos`:**
    - BEFORE: a conta precisa ser `corrente` ("A conta precisa ser uma conta corrente.");
    - BEFORE: a quantidade é inteira em ação e FII ("Ações e FIIs usam quantidade inteira.");
    - BEFORE: valida o par quantidade/preço conforme o tipo do ativo;
    - AFTER insert/update/delete, para cada ativo afetado: o menor saldo acumulado de cotas, por data, não pode ficar < 0 ("Você não tinha essa quantidade nessa data."). Na caixinha, usa o índice; sem CDI, a conferência é pulada (`shortcut: sem CDI a conferência da caixinha espera o robô`).
  - **`saldo_ate`:** recriada com o mesmo corpo da etapa 5, mais o item **3e**: `− compras com conta + vendas com conta`, com `data_hora < limite`.
  - **Grants:**
    - `movimentos`: select, insert, update e delete para `authenticated`; select para `service_role`;
    - `carteira()` e `indice_cdi()`: execute para `authenticated`, revoke de `public` e `anon`.
- [ ] **Step 1: Escrever `08_carteira.sql`.**
- [ ] **Step 2: Conferência**:
  - RLS, grants e `anon`;
  - `indice_cdi` com uma lista fixa (usando `values` numa função de teste local à conferência, ou conferindo a fórmula sobre números fixos);
  - custo médio (Review Focus 3), reproduzido por um `select` que aplica a mesma fórmula a valores fixos;
  - `carteira()` e `saldo_ate()` rodam (zero linhas no SQL Editor);
  - os gatilhos existem.
- [ ] **Step 3: O Gustavo roda os dois arquivos.** Expected: todas "OK".
- [ ] **Step 4: Commit.**

---

### Task 3: Regras puras do app

**Files:** Create `javascript/carteira-regras.js`, `javascript/testes/carteira-regras.test.js`

**Interfaces:**
- **`validarMovimento(dados, { tipoAtivo, cotasNaData })`**:
  - `dados = { tipo, data, hora, quantidade, preco, valor, conta_id }`;
  - devolve `{ erros, registro }`;
  - erros:
    - 'Preencha este campo.';
    - 'Use um número inteiro.' (ação ou FII);
    - 'Use até 8 casas decimais.';
    - 'O valor precisa ser maior que zero.';
    - 'Você tinha só X nessa data.' (quando `cotasNaData` é passado);
  - na caixinha, só `valor` e a data;
  - o registro vai com `quantidade` e `preco` como texto decimal, `valor` em centavos e `conta_id` ou null.
- **`valorSugerido(quantidade, preco, moeda, dolar)`**: centavos, arredondado. Com USD, multiplica pelo dólar.
- **`formatarPercentual(x)`**: "+12,34%", "−5,10%" ou "0,00%".
- **`resumoDaCarteira(linhas)`**:
  - devolve `{ valorAtual, investido, rendimento, semPreco }`;
  - soma só as linhas com `sem_preco = false`;
  - `rendimento = valorAtual / investido − 1`, ou null se investido = 0.
- [ ] **Steps:** testes, ver falhar, implementar, ver passar e **commit**. Run: `npm test`.

---

### Task 4: Robô — histórico do CDI

**Files:** Modify `python/cotacoes/robo.py`, `banco.py`, `leitores.py` (se precisar) e os testes.

**Interfaces:**
- `Banco.inicio_do_cdi() -> date | None`: a data da primeira compra de um ativo `cdb`, lida de `movimentos` com `select=data_hora`, `order=data_hora` e `limit=1`, filtrando os ativos `cdb`.
- `Banco.primeiro_cdi() -> date | None`: a menor data com `nome = CDI` em `indicadores`.
- Na rotina diária:
  - se o `inicio_do_cdi` é anterior ao `primeiro_cdi`, ou se não há CDI nenhum, busca o intervalo que falta em pedidos de até 10 anos: `…/bcdata.sgs.12/dados?formato=json&dataInicial=dd/mm/aaaa&dataFinal=dd/mm/aaaa`;
  - depois, como hoje, `ultimos/20`.
- [ ] **Steps:** testes primeiro (`test_robo.py`):
  - a aplicação de 2019 sem CDI gera pedidos em blocos de 10 anos;
  - com o histórico já coberto, não pede nada além de `ultimos/20`.
  - Ver falhar, implementar e ver passar.
- [ ] Teste real sem gravar, buscando um intervalo de 1 mês no SGS. **Commit.**

---

### Task 5: A tela

**Files:** Create `javascript/carteira.js`. Modify `javascript/investimentos.js`, `sw.js` (`carteira.js` e `carteira-regras.js`, `VERSAO = 'v9'`), `css/estilo.css`.

**Interfaces:**
- `abrirDetalhe(ativo, linhaCarteira, contas, aoMudar)`, de `carteira.js`.
- `investimentos.js`:
  - carrega também `rpc('carteira')`, `movimentos` e `contas` com `tipo = 'corrente'`;
  - desenha o resumo;
  - mostra os números da carteira nos ativos;
  - tocar num ativo abre o detalhe. "Editar ativo" fica dentro do detalhe.
- [ ] **Step 1: Montar a tela** segundo o mockup:
  - **Comprar:** o preço vem preenchido com `preco` do robô quando a data é hoje, e o valor em R$ com `valorSugerido`; editar a quantidade ou o preço recalcula o valor, enquanto o valor não tiver sido editado à mão.
  - **Vender:** o app calcula `cotasNaData` com os movimentos do ativo, e o banco confere de novo.
  - **Editar e excluir** um movimento, tocando no histórico.
  - **Erros do banco:** P0001 mostra a frase dele; 23503 ao excluir um ativo mostra "Este ativo tem compras ou vendas. Exclua-as antes.".
- [ ] **Step 2: Verificar no navegador** com dados TESTE, em 375 px e 1280 px. O Gustavo precisa estar logado no navegador ao lado. Conferir os 5 pontos do Review Focus, sem internet e sem rolagem horizontal. Os dados TESTE são apagados, e os do Gustavo ficam intactos.
- [ ] **Step 3: Rodar** `npm test` e `python -m pytest python/cotacoes -q`. **Commit.**

---

### Task 6: Roteiro, revisão e publicação

- [ ] **Roteiro** `docs/testes/etapa-8.md`:
  - cadastrar a carteira atual com compras antigas e "Já estava na carteira";
  - conferir que o saldo do Início não mudou;
  - fazer uma compra de hoje com a conta e ver o saldo cair, sem mudar o "Saiu";
  - fazer uma venda parcial;
  - tentar vender demais;
  - aplicar e resgatar na caixinha;
  - comparar o valor da caixinha com o do app do banco;
  - modo avião;
  - computador.
- [ ] **Revisão final** do branch inteiro, com um revisor no modelo mais capaz, usando este Review Focus.
- [ ] **Publicar só depois do "pode"**:
  - merge, push e `VERSAO = 'v9'` no site;
  - rodar o workflow `diaria` para buscar o histórico do CDI.
