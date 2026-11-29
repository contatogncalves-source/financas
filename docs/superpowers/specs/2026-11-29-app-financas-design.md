# App de finanças pessoais — design

Data: 2026-11-29 · Status: rascunho, aguardando aprovação do Gustavo

## 1. Intenção

App de controle financeiro **só para o Gustavo**, feito "do jeito dele".
Prioridade é o **Android**, mas também precisa abrir no **navegador do computador**,
com os mesmos dados nos dois. O projeto começa totalmente do zero e nada das
versões anteriores (Caderneta, React) é reaproveitado.

O código precisa ser **simples de estudar**, porque o Gustavo vai ler e aprender
com ele depois. Ele estuda Python e SQL. A construção vai em **etapas**:
cada funcionalidade é construída, testada por ele e refinada antes da próxima.
Mudanças nas funcionalidades durante o caminho são esperadas.

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**
- Ver em uma tela o saldo, o que entrou e saiu, os cartões, a fatura e as últimas transações.
- Lançar transações, inclusive parceladas e assinaturas, e filtrar o histórico.
- Cadastrar contas e cartões.
- Acompanhar metas, com quanto falta e quanto por mês é preciso guardar.
- Acompanhar investimentos com **cotação automática**.

**Não objetivos (fora desta versão)**
- Puxar dados dos bancos automaticamente (Open Finance).
- Vários usuários, compartilhamento, publicar na Play Store.
- Exportar e importar planilhas.

**Antiobjetivos (seria um fracasso, mesmo funcionando)**
- Código que o Gustavo não consegue ler: muitas camadas, ferramentas de build, abstrações.
- Telas densas e difíceis de usar no celular.
- Números errados: arredondamento, parcela no mês errado, saldo contando a mesma coisa duas vezes.

## 3. Restrições

- Usuário único, com login por e-mail e senha.
- Contas externas (Supabase, GitHub, brapi.dev) são **criadas pelo Gustavo**;
  o Claude só orienta e nunca digita senhas ou chaves.
- Custo zero: usar só planos gratuitos.
- Todo arquivo de código abre com um comentário em português dizendo **o que faz e por quê**.
  Conceitos novos são explicados na primeira vez em que aparecem, com comparação a Python
  quando ajudar. O SQL é comentado cláusula por cláusula. O óbvio não é comentado.
- Visual segue o `DESIGN.md` da raiz do projeto (ver seção 7).

## 4. Caminhos considerados

| Caminho | Prós | Contras |
|---|---|---|
| **1. Site instalável (HTML/CSS/JS puros) + Supabase + robô Python** ✅ escolhido | Menos código; uma base só para Android e desktop; usa SQL e Python, que ele estuda; login pronto | A tela fica em JavaScript, uma terceira linguagem |
| 2. Tudo em Python (Flask) + PostgreSQL hospedado | Lógica toda em Python | Servidor grátis "dorme" (30–60 s para abrir); login e segurança feitos na mão; ainda exige JS na tela |
| 3. App nativo Flutter + Supabase | Mais "app de verdade" | Linguagem nova (Dart), desktop fica em segundo plano, mais pesado de estudar |

O Gustavo escolheu o **caminho 1** em 2026-11-29. Para as cotações, ele escolheu a
**busca automática** em vez de digitar os preços à mão.

## 5. Arquitetura (o "cérebro")

```
 Celular / PC  ──►  Site (HTML+CSS+JS)  ──►  Supabase (PostgreSQL + login)
                    hospedado no                    ▲
                    GitHub Pages                    │ grava preços
                                         Robô Python (GitHub Actions, agendado)
                                         busca: brapi.dev · CoinGecko · Banco Central
```

- **Tela:** HTML, CSS e JavaScript puros, **sem build** (sem npm, sem bundler).
  Uma biblioteca só, o cliente oficial do Supabase, carregado por `<script>` de CDN.
  O app é um **PWA**: no Android, "Adicionar à tela inicial" pelo Chrome faz ele abrir como app.
- **Hospedagem da tela:** GitHub Pages, que é grátis e tem HTTPS (o PWA exige HTTPS).
- **Banco:** Supabase (PostgreSQL). Toda tabela tem `user_id` e **RLS**, para que cada linha
  só seja visível ao seu dono, e **`grant` explícito** para o papel `authenticated`.
  Os cálculos (saldo, fatura, resumo do mês) ficam em **funções e visões SQL** comentadas,
  para o Gustavo estudar SQL de verdade.
- **Chaves:** a chave pública do Supabase fica no site, o que é seguro por causa do RLS.
  A chave secreta do Supabase e o token da brapi ficam só nos *Secrets* do GitHub Actions
  e nunca aparecem no site.
- **Robô de cotações:** script Python rodado pelo GitHub Actions algumas vezes por dia
  (frequência exata decidida na etapa, conforme os limites gratuitos). Ele lê os ativos
  cadastrados, busca os preços e grava numa tabela `cotacoes`:
  - ações BR e FIIs na **brapi.dev** (precisa de token grátis);
  - cripto na **CoinGecko**;
  - CDI e dólar no **Banco Central (API SGS/PTAX)**, sem chave;
  - ações internacionais: fonte a confirmar na etapa (a brapi cobre parte delas).
  Os limites gratuitos de cada API são **reconfirmados antes** de construir essa etapa.
- **Testes:** as funções de cálculo em JS são puras e testadas com `node --test`, sem instalar nada.
  O SQL é testado com consultas de conferência num roteiro, e o robô com `pytest`.
  Cada etapa termina com um **roteiro de teste manual** que o Gustavo executa no celular e no PC.

## 6. Funcionalidades

Navegação: Início e quatro janelas (Transações, Contas e cartões, Metas, Investimentos).
Navegação aprovada no mockup da etapa 1 (`docs/mockups/etapa-1.html`): no celular, barra inferior com Início (esq.), botão de menu em destaque (centro, popup compacto com as 4 áreas) e **Perfil** (dir.); no computador, coluna lateral. Fontes: Bricolage Grotesque (títulos) + Inter (texto).

### 6.1 Início
- **Balanço:** saldo atual (soma dos saldos das contas correntes), quanto **entrou**
  e quanto **saiu** no mês corrente.
- **Carrossel de cartões de crédito:** banco, bandeira, 4 últimos dígitos, titular e validade.
- **Abaixo do carrossel:** fatura do cartão que está à vista, com valor, data de fechamento
  e data de vencimento.
- **Histórico de transações** (as mais recentes): categoria, título, valor, entrada/saída, data e hora.

### 6.2 Transações
- O botão **Nova transação** abre um formulário com: título, tipo (entrada/saída), valor, data e hora,
  **conta ou cartão** e categoria.
- **Assinatura** (opção extra): repete todo mês no mesmo cartão até ser **desativada** no app.
- **Parcelada** (opção extra): número de parcelas (ex.: 7x sem juros) e a data da compra, que pode
  ser antiga. Parcelas que já passaram aparecem nas faturas antigas, e as restantes nas futuras.
- **Histórico** com filtros: cartão/conta, data, mês, categoria e tipo.
- Tocar numa transação abre para **editar ou excluir**.

### 6.3 Contas e cartões
- Um cadastro só, com dois tipos:
  - **Conta corrente:** descrição, banco e saldo inicial.
  - **Cartão de crédito:** descrição, banco, bandeira, limite, 4 últimos dígitos, titular, validade,
    dia de fechamento e dia de vencimento.
- Lista com editar e excluir.

### 6.4 Metas
- **Nova meta:** nome, data para concluir, valor da meta, **categoria da meta** (ex.: Viagem,
  Reserva) e **forma de transação**, que é a conta ou o cartão de onde sai o dinheiro guardado
  (usada como padrão, podendo trocar a cada aporte).
- **Guardar dinheiro na meta (aporte):** funciona como uma compra. Sai da conta ou do cartão
  escolhido, desconta do saldo e aparece no histórico de transações como **saída** na categoria
  própria **"Meta"**. Se sair de um cartão de crédito, vale a mesma regra de fatura de uma compra.
- A lista mostra cada meta com uma **nota**: quanto falta e **quantos R$ por mês** é preciso guardar
  para chegar no prazo.
- **Tirar dinheiro da meta (retirada):** o valor volta para a **última conta ou cartão usado num
  aporte** dessa meta (decisão do Gustavo). Não pode passar do que está guardado. Aparece no histórico
  como **entrada** na categoria "Meta", que é o espelho do aporte. Se o último aporte veio de um
  cartão de crédito, a retirada vira um crédito na fatura aberta desse cartão (decisões do Claude).

### 6.5 Investimentos
- **Novo investimento:** tipo (CDB, Tesouro Direto, Fundo, Ação nacional, Ação internacional, LCI,
  FII, Cripto), ativo, valor investido (renda fixa) **ou** quantidade de cotas e preço (renda variável),
  data, hora, forma de transação e conta de origem.
- A **lista**, agrupada por tipo, mostra por ativo: % de valorização sobre o **preço médio**,
  % de rendimento, valor atual e valor investido.
  Cada valor tem uma etiqueta de origem: **COTAÇÃO** (automática), **ESTIMADO** (renda fixa pelo CDI)
  ou **DIGITADO** (quando não há fonte automática, como fundos e Tesouro).
- **Vender / resgatar:** informa o ativo, a quantidade de cotas ou o valor, o preço, a data e a
  **conta que recebe o dinheiro**. O valor volta para o saldo dessa conta. Venda parcial reduz as
  cotas e mantém o preço médio.
- **Filtros:** ativo, data, mês e cota.

## 7. Visual

A base é o `DESIGN.md`: fundo creme `#f9f7f3`, cartões brancos e `#f3f0e8`, tinta `#202020`,
laranja `#ea2804` **só no botão principal de cada tela**, títulos grandes e apertados,
botões e campos totalmente arredondados, cartões com raio 10 px.

Adaptações (decisões do Claude, o Gustavo pode trocar):
- As fontes do DESIGN.md (rb-freigeist-neue, basier-square) são pagas. Vamos usar as substitutas
  gratuitas parecidas do Google Fonts, escolhidas no mockup da etapa 1, com o ajuste de
  espaçamento que a nota de fontes do DESIGN.md recomenda.
- Os títulos de 72–128 px são de site de marketing. No celular, os títulos maiores ficam
  por volta de 30–48 px.
- **Laranja não indica gasto**, porque confundiria com o botão principal. Saídas aparecem com "−"
  em tinta escura, e entradas com "+" em verde `#2b9a66` (o `badge-success` do DESIGN.md).
- Tema claro apenas nesta versão.

## 8. Regras de cálculo

Todas são propostas do Claude (o Gustavo pode corrigir):
1. **Dinheiro em centavos inteiros** no banco (R$ 12,34 é guardado como 1234), para evitar
   erros de arredondamento. Horários no fuso America/Sao_Paulo.
2. **Saldo atual** = saldo inicial das contas + entradas − saídas pagas por conta corrente
   (inclusive aportes em metas) − pagamentos de fatura − aplicações em investimentos
   + vendas e resgates.
3. **Compra no crédito** entra na fatura pelo **dia de fechamento**: compra até o fechamento
   entra na fatura deste mês, depois dele entra na do mês seguinte. Ela **não** mexe no saldo até
   a fatura ser paga.
4. **Pagar fatura:** botão "Pagar fatura" na fatura, escolhendo a conta corrente. É registrado como
   transferência, que tira o valor do saldo, mas **não conta como "saiu"** no mês, porque os gastos
   já foram contados na compra.
5. **Parcelada:** o valor digitado é o **total**. As parcelas são divididas por igual, e a primeira
   fica com os centavos que sobram da divisão.
6. **Assinatura:** cobra todo mês no mesmo dia da primeira cobrança. Se o mês não tiver esse dia,
   cobra no último dia do mês.
7. **"Entrou / saiu" do Início:** contam só as transações do mês corrente. **Aportes em metas
   contam como saída** (decisão do Gustavo). Transferências entre contas próprias, pagamento de
   fatura, aplicações e resgates de investimentos não contam (decisão do Claude, porque o dinheiro
   continua seu, só muda de lugar).
8. **Meta, R$ por mês** = (valor da meta − (aportes − retiradas)) ÷ meses restantes até o prazo,
   com no mínimo 1 mês.
9. **Investimento:** preço médio = total pago ÷ cotas. Valorização % = (preço atual ÷ preço médio − 1).
   Ação internacional é convertida para R$ pelo dólar do dia (PTAX).
10. **Categorias:** começam com uma lista padrão, e é possível criar novas.

## 9. Ordem das etapas (proposta)

Cada etapa termina com teste do Gustavo no celular e no PC antes da próxima.
1. **Base:** projeto, Supabase, login, casca do app (navegação), visual e instalação no Android.
2. **Contas e cartões.**
3. **Transações simples** + histórico com filtros.
4. **Fatura, parceladas e assinaturas.**
5. **Início** completo.
6. **Metas.**
7. **Investimentos** (cadastro e cálculo, ainda com preço digitado).
8. **Robô de cotações** (Python + GitHub Actions) ligado aos investimentos.

## 10. Decisões do Gustavo na revisão (2026-11-29)

- O aporte em meta sai do saldo como uma compra, na categoria própria "Meta" (6.4).
- Venda ou resgate de investimento devolve o dinheiro para a conta escolhida (6.5).
- A categoria da meta é o tipo dela (Viagem etc.). A forma de transação é a conta ou o cartão debitado (6.4).
- A retirada de uma meta volta para a última conta ou cartão usado num aporte (6.4).
- Excluir uma conta ou cartão que tem transações é **bloqueado** com uma mensagem que diz quantas
  transações existem. Nada é apagado junto (decisão de 2026-11-29, etapa 3).

## 11. Fica a critério de quem constrói

Nomes de arquivos e tabelas, organização das pastas, textos de ajuda, ícones, a frequência exata do
robô (dentro dos limites gratuitos), e o desenho exato de cada tela, que é validado com um
mockup antes de cada etapa.
