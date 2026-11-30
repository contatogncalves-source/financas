# Etapa 7 — Robô de cotações Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O Gustavo cadastra os ativos que acompanha, e um robô em Python, rodado pelo GitHub Actions, grava sozinho o preço de cada um, além do CDI e do dólar. O app mostra esses preços na tela de Investimentos.

**Architecture:**
- **Banco** (`sql/07_cotacoes.sql`):
  - `ativos`, escrita pelo app, com RLS;
  - `precos`, `indicadores`, `titulos_tesouro` e `robo_execucoes`, que o app só lê e o robô grava com a chave secreta;
  - a visão `ativos_com_preco`, que junta o ativo, o preço e a conversão de US$ para R$.
- **Robô** (`python/cotacoes/`):
  - `leitores.py`: funções puras que leem a resposta de cada fonte, testadas com `pytest` sobre amostras reais guardadas;
  - `rede.py`: os pedidos HTTP, só com a biblioteca padrão;
  - `banco.py`: um cliente mínimo do PostgREST;
  - `robo.py`: orquestra as rotinas "frequente" e "diaria". Cada fonte roda num `try` próprio.
- **Agendamento:** `.github/workflows/cotacoes.yml` roda o robô a cada 2 horas, uma vez por noite e também à mão.
- **App:** a tela `javascript/investimentos.js` lê `ativos_com_preco`, `indicadores`, `titulos_tesouro` e `robo_execucoes`. As regras puras ficam em `javascript/investimentos-regras.js`.

**Tech Stack:**
- Python 3.12 no GitHub Actions (o Gustavo tem 3.15 local), só com a biblioteca padrão, e `pytest`.
- GitHub Actions.
- PostgreSQL (Supabase) com RLS e grants por coluna.
- HTML, CSS e JS sem build; `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-29-etapa-7-robo-cotacoes-design.md` (a autoridade), que parte de `docs/superpowers/specs/2026-11-29-app-financas-design.md` (seções 5 e 6.5).

## Global Constraints

- **Regras das etapas anteriores:**
  - comentário de estudo em português em todo arquivo, **Python e YAML incluídos**;
  - SQL comentado cláusula por cláusula;
  - textos do banco entram na página com `textContent`;
  - laranja só em "+ Acompanhar ativo" e em "Salvar".
- **Chaves:**
  - nenhuma chave no app nem no repositório;
  - o robô lê do ambiente `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `BRAPI_TOKEN` e `FINNHUB_TOKEN`;
  - o Gustavo cria as contas e os Secrets; o Claude nunca vê nem digita uma chave.
- **Python:**
  - só a biblioteca padrão no robô (`urllib`, `json`, `csv`, `zipfile`, `io`, `datetime`, `decimal`);
  - `pytest` só para os testes;
  - preços como `Decimal`, nunca `float`.
- **Banco:**
  - `ativos.tipo in ('acao', 'fii', 'acao_exterior', 'cripto', 'tesouro', 'fundo')`;
  - preço por unidade `numeric(24, 8)`;
  - dinheiro continua em centavos.
- **Funções SQL:** `set search_path = ''`, e nenhum parâmetro com nome de coluna.
- **SQL:** `sql/07_cotacoes.sql` pode ser rodado de novo. A conferência **chama** a visão.
- **Valores do spec, copiados:**
  - a rotina **frequente** roda a cada 2 horas, todo dia, e busca na brapi, na Finnhub e na CoinGecko;
  - a rotina **diária** roda à noite e busca no Tesouro, na CVM, no CDI (SGS) e no dólar (PTAX);
  - uma fonte que falha não para as outras;
  - código não encontrado: o robô grava no ativo "Código não encontrado na <fonte>";
  - fundo: o CNPJ é procurado primeiro como o da classe e depois como o do fundo, e vale a data mais recente. Com mais de uma classe ou subclasse, o erro é "Este CNPJ tem mais de uma classe; use o CNPJ da classe que aparece no seu extrato";
  - "desatualizado":
    - ação, FII, ação internacional e Tesouro depois de 4 dias;
    - cripto depois de 1 dia;
    - fundo depois de 6 dias;
  - o aviso "O robô não roda desde <data>" aparece quando a última execução passa de 1 dia;
  - Tesouro é escolhido numa lista; os outros tipos são digitados (ticker, ticker dos EUA, símbolo da cripto, CNPJ);
  - sem preço ainda: "Aguardando o robô";
  - ação internacional mostra US$ e R$, convertido pelo PTAX mais recente.
- **Downloads no computador do Claude** (amostras do Tesouro e da CVM) **pedem permissão ao Gustavo**, com nome, origem e tamanho. No GitHub Actions o robô baixa sozinho.

## Review Focus

1. **Uma fonte quebrada não derruba o resto.**
   - A brapi devolve 401 (token errado) e a CoinGecko responde normal: as criptos são atualizadas e os ativos da brapi ganham o erro.
   - A execução é registrada com `ok = false` e o detalhe do erro.
   - Teste da Tarefa 5 (`robo.py` com uma rede falsa).
2. **Fundo com várias linhas.**
   - O mesmo CNPJ em vários dias: vale a data mais recente.
   - CNPJ de classe e de fundo: procurar a classe primeiro.
   - Duas subclasses: erro, sem escolher sozinho.
   - Testes da Tarefa 4 (`ler_cvm`).
3. **Números do jeito brasileiro.**
   - O CSV do Tesouro usa "1.234,56", com vírgula decimal e `;`.
   - A CVM usa ponto decimal.
   - O SGS usa "13,65" como texto.
   - Nada vira `float`, e um texto como "0,1" vira `Decimal('0.1')`.
   - Testes da Tarefa 4.
4. **Segurança das tabelas novas.**
   - O app não grava `precos`, `indicadores`, `titulos_tesouro` nem `robo_execucoes`.
   - No ativo, o app grava só `tipo`, `codigo` e `nome`, nunca `erro`.
   - `anon` não lê nada.
   - Conferência da Tarefa 2 e verificação na Tarefa 6.
5. **Preço velho e robô parado aparecem na tela.**
   - Cripto com 30 horas: "desatualizado".
   - Ação com 3 dias, num feriado: ainda não.
   - Última execução há 2 dias: aviso no topo.
   - Testes da Tarefa 3 (`situacaoDoPreco`, `roboParado`) e verificação na Tarefa 7.

---

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `sql/07_cotacoes.sql`, `sql/07_cotacoes_conferencia.sql` | Tabelas, RLS, grants por coluna, visão `ativos_com_preco` e conferência |
| `javascript/investimentos-regras.js` (+ teste) | Pura: validar e normalizar o ativo, exemplos por tipo, situação do preço, robô parado, agrupar, formatar o preço |
| `javascript/investimentos.js` | A tela de Investimentos |
| `javascript/app.js`, `sw.js` (`VERSAO` `'v8'`), `css/estilo.css` (modify) | Rota, casca e seção 13 do CSS |
| `python/cotacoes/__init__.py`, `leitores.py`, `rede.py`, `banco.py`, `robo.py` | O robô |
| `python/cotacoes/testes/test_leitores.py`, `test_robo.py`, `amostras/*` | Testes e amostras reais, cortadas para ficarem pequenas |
| `.github/workflows/cotacoes.yml` | O agendamento e o botão "Run workflow" |
| `docs/COMO-CONFIGURAR-ROBO.md` | O passo a passo do Gustavo: contas brapi e Finnhub, Secrets e primeira execução |
| `docs/mockups/etapa-7.html`, `docs/testes/etapa-7.md` | Mockup e roteiro |

---

### Task 1: Mockup (aprovação do Gustavo)

**Files:** Create `docs/mockups/etapa-7.html`

- [ ] **Step 1: Montar o mockup** no visual real, no padrão de `docs/mockups/etapa-6.html`:
  - **Celular · lista:**
    - a faixa do topo com "CDI 14,65% a.a. · Dólar R$ 5,42 · 28/11";
    - grupos "Ações", "FIIs", "Ações internacionais", "Cripto", "Tesouro Direto" e "Fundos";
    - cada ativo com código, nome, preço, a etiqueta COTAÇÃO e "atualizado às 14:30 de 29/11";
    - os estados "Aguardando o robô", "desatualizado" e o erro do robô;
    - o aviso "O robô não roda desde 26/11".
  - **Celular · Acompanhar ativo:**
    - o tipo em botões;
    - o código com um exemplo por tipo;
    - a lista do Tesouro quando o tipo é Tesouro;
    - o nome opcional.
  - **Celular · estado vazio**, sem nenhum ativo.
  - **Computador · lista.**
  - **Comentário no topo:** "Aguardando aprovação do Gustavo".
- [ ] **Step 2: Conferir** em 360 px, sem rolagem horizontal.
- [ ] **Step 3: Pedir aprovação** e trocar o comentário para "Aprovado pelo Gustavo em <data>".
- [ ] **Step 4: Commit** — `docs: mockup da etapa 7 aprovado`.

---

### Task 2: SQL — ativos, preços e indicadores

**Files:** Create `sql/07_cotacoes.sql`, `sql/07_cotacoes_conferencia.sql`

**Interfaces:**
- Produces:
  - `ativos`:
    - colunas `id`, `user_id default auth.uid()`, `tipo`, `codigo text` (1–60), `nome text null` (até 40), `erro text null`, `criado_em`;
    - `unique (user_id, tipo, codigo)`;
    - RLS com 4 políticas;
    - grants **por coluna**: `grant select on ativos`, `grant insert (tipo, codigo, nome)`, `grant update (nome)` e `grant delete` para `authenticated`. O app nunca grava `erro`.
  - `precos`:
    - `ativo_id uuid primary key references ativos on delete cascade`, `preco numeric(24, 8) > 0`, `moeda text in ('BRL', 'USD')`, `cotado_em timestamptz`, `fonte text`, `atualizado_em timestamptz default now()`;
    - RLS de leitura: `exists (select 1 from ativos a where a.id = ativo_id and a.user_id = auth.uid())`;
    - `grant select` para `authenticated`, sem nenhuma escrita.
  - `indicadores`: `nome text in ('CDI', 'USD')`, `data date`, `valor numeric(20, 8)`, `primary key (nome, data)`. Leitura para `authenticated` (é dado público).
  - `titulos_tesouro`: `nome text primary key` (ex.: "Tesouro IPCA+ 2035"), `vencimento date`, `preco numeric(24, 8)`, `data date`. Leitura para `authenticated`.
  - `robo_execucoes`: `rotina text primary key in ('frequente', 'diaria')`, `inicio`, `fim timestamptz`, `ok boolean`, `detalhe text`. Leitura para `authenticated`.
  - visão `ativos_com_preco` (`security_invoker`):
    - as colunas de `ativos` e de `precos`;
    - `preco_brl numeric`: para USD, `preco ×` o último `indicadores.valor` com `nome = 'USD'`; senão, o próprio `preco`;
    - `dolar_data`.
  - Em todas as tabelas novas: `revoke all … from anon` e `revoke truncate, references, trigger … from authenticated`.

- [ ] **Step 1: Escrever `07_cotacoes.sql`** com o que está acima.
- [ ] **Step 2: Escrever a conferência**, com linhas "OK" ou "CONFERIR":
  - RLS ligado nas 5 tabelas;
  - `anon` sem `select` nas 5 tabelas e na visão;
  - `authenticated` **sem** `insert` em `precos`, `indicadores`, `titulos_tesouro` e `robo_execucoes`;
  - `has_column_privilege('authenticated', 'public.ativos', 'erro', 'insert') = false` e o mesmo para `update`;
  - `has_column_privilege(…, 'codigo', 'update') = false`, porque trocar o código é excluir e cadastrar de novo;
  - `select count(*) from ativos_com_preco` roda.
- [ ] **Step 3: O Gustavo roda** os dois arquivos. Expected: todas "OK".
- [ ] **Step 4: Commit** — `feat: SQL do robô de cotações`.

---

### Task 3: Regras puras do app

**Files:** Create `javascript/investimentos-regras.js`, `javascript/testes/investimentos-regras.test.js`

**Interfaces:**
- Produces:
  - `TIPOS`: lista na ordem dos grupos, com `{ id, nome, exemplo }`:
    - `acao`: Ações, "PETR4";
    - `fii`: FIIs, "HGLG11";
    - `acao_exterior`: Ações internacionais, "AAPL";
    - `cripto`: Cripto, "BTC";
    - `tesouro`: Tesouro Direto;
    - `fundo`: Fundos, "00.000.000/0001-00".
  - `validarAtivo({ tipo, codigo, nome }): { erros, registro }`. Normaliza:
    - ticker e símbolo em maiúsculas, sem espaços;
    - CNPJ só com dígitos (14) e gravado como `00.000.000/0000-00`;
    - Tesouro como veio da lista.
    - Erros:
      - 'Escolha o tipo.';
      - 'Preencha este campo.';
      - 'Use até 40 caracteres.' (nome);
      - 'CNPJ com 14 números.';
      - 'Use só letras e números.' (ticker; cripto também aceita '-').
  - `situacaoDoPreco({ tipo, cotado_em }, agoraIso): 'sem-preco' | 'ok' | 'desatualizado'`, com os limites dos Global Constraints, em horas: 96, 24 e 144.
  - `roboParado(execucoes, agoraIso): string | null`:
    - devolve a data `dd/mm` da execução mais recente, se ela passou de 24 horas;
    - devolve `null` se não houver nenhuma execução;
    - a tela trata a lista vazia como "O robô ainda não rodou".
  - `agruparPorTipo(lista)`: `[{ tipo, nome, ativos }]` na ordem de `TIPOS`, só com os grupos que têm ativos, e ativos por código.
  - `formatarPreco(valor: string | number, moeda: 'BRL' | 'USD'): string`:
    - 2 casas para valores ≥ 1;
    - até 8 casas significativas para valores < 1;
    - com `R$` ou `US$`.
- [ ] **Step 1: Testes**, um por função, com os casos de borda do Review Focus 5:
  - cripto com 23 horas é `ok`; com 25 horas é `desatualizado`;
  - ação com 95 horas é `ok`; com 97 horas é `desatualizado`;
  - fundo com 143 horas é `ok`;
  - `null` é `sem-preco`.
- [ ] **Step 2: Rodar e ver falhar.** Run: `npm test`. Expected: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar.** Run: `npm test`. Expected: PASS na suíte inteira.
- [ ] **Step 5: Commit.**

---

### Task 4: Leitores de cada fonte (Python, pytest)

**Files:** Create `python/cotacoes/__init__.py`, `python/cotacoes/leitores.py`, `python/cotacoes/testes/test_leitores.py`, `python/cotacoes/testes/amostras/*`, `python/pytest.ini`

**Interfaces:**
- Produces, todas puras (recebem texto ou bytes e devolvem dados, sem rede):
  - `ler_brapi(texto_json) -> (Decimal preco, datetime cotado_em)`. Ticker inexistente: `ValueError('Código não encontrado na brapi')`.
  - `ler_finnhub(texto_json) -> (Decimal, datetime)`. Preço 0 com hora vazia, que é o jeito da Finnhub para um ticker inexistente: `ValueError('Código não encontrado na Finnhub')`.
  - `ler_coingecko(texto_json, simbolos) -> dict[simbolo, (Decimal, datetime) | ValueError]`.
  - `ler_tesouro(texto_csv) -> dict[nome, (vencimento, Decimal, data)]`. Fica só a data mais recente de cada título. O nome é `"<Tipo Titulo> <ano do vencimento>"`.
  - `ler_cvm(texto_csv, cnpjs) -> dict[cnpj, (Decimal, data) | ValueError]`, com as regras de fundo dos Global Constraints.
  - `ler_sgs(texto_json) -> list[(data, Decimal)]`, para o CDI.
  - `ler_ptax(texto_json) -> (data, Decimal)`, a cotação de venda.
- [ ] **Step 1: Ver as respostas reais.**
  - **JSON pequenos**, que são leitura de página e não download de arquivo:
    - brapi `/api/quote/PETR4`, que funciona sem token;
    - CoinGecko `simple/price`;
    - SGS série 12;
    - PTAX (Olinda).
  - **Arquivos grandes, só com a permissão do Gustavo** (nome, origem e tamanho):
    - o CSV de preços do Tesouro Transparente (~14 MB);
    - o zip do informe diário da CVM do mês (dezenas de MB).
  - **Finnhub:** pela documentação oficial, porque ainda não há chave.
  - **Amostras:** guardar só o pedaço necessário em `amostras/`, poucas linhas cada, mantendo o cabeçalho e o separador.
  - Se o Gustavo negar o download de um arquivo grande, a amostra é montada pelo dicionário de dados oficial, e isso vai para o ledger.
- [ ] **Step 2: Testes** (`test_leitores.py`), um ou mais por leitor:
  - os casos do Review Focus 2 e 3;
  - a amostra da CVM ganha linhas sintéticas para o mesmo CNPJ em 2 dias e para um CNPJ com 2 classes.
- [ ] **Step 3: Rodar e ver falhar.** Run: `python -m pytest python/cotacoes -q`. Expected: FAIL (o módulo não existe).
- [ ] **Step 4: Implementar `leitores.py`.**
- [ ] **Step 5: Rodar.** Run: `python -m pytest python/cotacoes -q`. Expected: PASS.
- [ ] **Step 6: Commit.**

---

### Task 5: O robô e o agendamento

**Files:** Create `python/cotacoes/rede.py`, `banco.py`, `robo.py`, `python/cotacoes/testes/test_robo.py`, `.github/workflows/cotacoes.yml`, `docs/COMO-CONFIGURAR-ROBO.md`

**Interfaces:**
- `rede.baixar(url, cabecalhos=None, tempo=30) -> bytes`, com `urllib.request` e um User-Agent genérico, sem dados pessoais.
- `banco.Banco(url, chave)`, com os métodos:
  - `ativos()`;
  - `gravar_preco(ativo_id, preco, moeda, cotado_em, fonte)`, um upsert;
  - `gravar_erro(ativo_id, texto | None)`;
  - `gravar_indicadores(lista)`, um upsert;
  - `gravar_titulos(dict)`;
  - `registrar(rotina, inicio, fim, ok, detalhe)`.
  - Usa o PostgREST com `apikey` e `Authorization: Bearer <chave secreta>`, `Prefer: resolution=merge-duplicates`.
  - `Decimal` vai como texto no JSON.
- `robo.rodar(rotina, banco, baixar, agora) -> dict` (resumo por fonte):
  - recebe a rede e o banco por parâmetro, para o teste usar versões falsas;
  - cada fonte num `try/except` próprio;
  - um erro por ativo vai para `gravar_erro`;
  - um erro da fonte inteira vai para todos os ativos dela e para o `detalhe`;
  - um sucesso limpa o erro do ativo.
- `python -m cotacoes.robo frequente|diaria [--sem-gravar]`:
  - lê as chaves do ambiente;
  - `--sem-gravar` só imprime, sem precisar da chave do Supabase.
- **Workflow:**
  - `schedule`: `'0 */2 * * *'` (frequente) e `'0 1 * * *'` (diária, 22h em Brasília);
  - `workflow_dispatch` com a entrada `rotina`;
  - os passos: checkout, setup-python 3.12, `pip install pytest`, `pytest`, rodar o robô;
  - os Secrets entram pelo `env`.
- [ ] **Step 1: Testes de `robo.rodar`**, com uma rede falsa que devolve as amostras e um banco falso que anota as chamadas:
  - Review Focus 1: a brapi com 401 e a CoinGecko ok;
  - um ticker inexistente grava o erro no ativo;
  - um sucesso depois de um erro limpa o erro;
  - a rotina diária grava o CDI, o dólar e os títulos;
  - `registrar` é chamado com `ok = False` quando alguma fonte falhou.
- [ ] **Step 2: Rodar e ver falhar.** Implementar `rede.py`, `banco.py` e `robo.py`. Rodar e ver passar.
- [ ] **Step 3: Rodar de verdade, sem gravar**, no computador do Claude, só com as fontes sem chave:
  - `python -m cotacoes.robo diaria --sem-gravar`, com os ativos de exemplo passados por `--ativos` para o teste;
  - conferir que o CDI, o dólar e os títulos do Tesouro aparecem;
  - o download da CVM pede permissão de novo, se for no computador do Claude.
- [ ] **Step 4: Escrever o workflow e `docs/COMO-CONFIGURAR-ROBO.md`**, o passo a passo para o Gustavo:
  - criar a conta na brapi.dev e copiar o token;
  - criar a conta na Finnhub e copiar a chave;
  - no Supabase, copiar a chave **secreta** (a service_role ou a "secret key");
  - no GitHub: Settings → Secrets and variables → Actions → New repository secret, quatro vezes;
  - depois da publicação, Actions → "Cotações" → Run workflow.
- [ ] **Step 5: Commit.**

---

### Task 6: A tela de Investimentos

**Files:** Create `javascript/investimentos.js`. Modify `javascript/app.js`, `sw.js` (`investimentos.js` e `investimentos-regras.js`, `VERSAO = 'v8'`), `css/estilo.css`.

**Interfaces:**
- Consumes: as regras da Tarefa 3, `ativos_com_preco`, `indicadores` (o último CDI e o último USD), `titulos_tesouro`, `robo_execucoes` e `formulario.js`.
- Produces: `desenharInvestimentos(tela)`.
- [ ] **Step 1: Montar a tela** segundo o mockup:
  - a faixa do CDI e do dólar;
  - o aviso de robô parado;
  - a lista agrupada;
  - "+ Acompanhar ativo", com o Tesouro escolhido da lista de `titulos_tesouro`; uma lista vazia mostra "A lista do Tesouro aparece depois da primeira execução noturna do robô.";
  - tocar num ativo abre a edição do nome e o Excluir, com confirmação;
  - um código repetido (23505) mostra "Você já acompanha este ativo.";
  - estado vazio;
  - sem internet: mensagem e "Tentar de novo".
- [ ] **Step 2: Rota** (`nome === 'investimentos'`), a casca e o CSS.
- [ ] **Step 3: Verificar no navegador** com ativos TESTE, em 375 px e 1280 px:
  - cadastrar, repetir, editar o nome e excluir;
  - o estado "Aguardando o robô";
  - pela API, tentar gravar `erro` num ativo e inserir em `precos`: os dois são recusados (Review Focus 4);
  - sem internet;
  - sem rolagem horizontal.
  - Os preços de verdade só aparecem depois da primeira execução do robô, na Tarefa 7.
- [ ] **Step 4: Rodar** `npm test` e `python -m pytest python/cotacoes -q`. **Commit.**

---

### Task 7: Roteiro, revisão, publicação e primeira execução

**Files:** Create `docs/testes/etapa-7.md`

- [ ] **Step 1: Escrever o roteiro:**
  - criar as contas e os Secrets, seguindo o passo a passo;
  - rodar o workflow à mão (frequente e diária) e ver ficar verde;
  - cadastrar um ativo real de cada tipo;
  - ver os preços chegando, com a hora;
  - comparar 2 preços com o app da corretora;
  - um código errado de propósito mostra o erro;
  - modo avião;
  - computador.
- [ ] **Step 2: Revisão final** do branch inteiro, com o pacote de revisão e um revisor no modelo mais capaz, usando este Review Focus.
- [ ] **Step 3: Publicar só depois do "pode"** do Gustavo:
  - merge na `main` e push;
  - o workflow só aparece no GitHub depois de estar na `main`;
  - conferir que o site serve `VERSAO = 'v8'`.
- [ ] **Step 4: Primeira execução, guiada.**
  - O Gustavo cria os Secrets e clica em "Run workflow" nas duas rotinas.
  - O Claude confere, pelo app logado:
    - os preços nos ativos de teste do Gustavo;
    - `robo_execucoes` com `ok`;
    - o CDI e o dólar.
  - Se uma fonte falhar no GitHub (bloqueio ou formato), o caso entra no ledger e é corrigido antes de fechar a etapa.
