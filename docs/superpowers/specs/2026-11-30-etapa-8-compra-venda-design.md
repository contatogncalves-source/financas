# Etapa 8 — Comprar e vender investimentos — design

Data: 2026-11-30 · Status: aguardando aprovação do Gustavo
Parte de: `docs/superpowers/specs/2026-11-29-app-financas-design.md` (seção 6.5, regras 2, 7 e 9) e da
etapa 7 (`docs/superpowers/specs/2026-11-29-etapa-7-robo-cotacoes-design.md`: ativos, preços do robô, CDI).

## 1. Intenção

O Gustavo quer ver a carteira inteira de investimentos — o que já tem e o que comprar daqui para frente —
com preço médio, quanto investiu, quanto vale hoje e quanto rendeu, sem digitar preço quando não precisa
(o robô já traz o preço do dia). E o saldo das contas no Início continua batendo com o banco.

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**
- Registrar compras e vendas de qualquer ativo acompanhado; aplicações e resgates na caixinha (CDB/LCI).
- Cadastrar a carteira que ele já tem (compras antigas) sem estragar o saldo das contas.
- Ver por ativo e no total: cotas, preço médio, valor investido, valor atual, valorização e rendimento.
- O saldo do Início passa a contar compras e vendas feitas com uma conta, sem mexer no "Entrou/Saiu".

**Não objetivos**
- Dividendos, JCP e outros proventos; lucro realizado na venda; imposto de renda e IOF.
- Histórico de preços e gráficos da carteira.
- Preço digitado para ativo sem cotação (fica para quando um caso real pedir, ex.: fundo bloqueado).

**Antiobjetivos**
- Saldo da conta errado por causa de compra antiga (dinheiro que já tinha saído antes do saldo inicial).
- Compra ou venda contando no "Entrou/Saiu" do mês (o dinheiro continua dele, só muda de lugar).
- Vender mais cotas do que tem.

## 3. Decisões do Gustavo (2026-11-30)

- Comprar = escolher o ativo e a quantidade; o preço vem do robô (decisão da etapa 7).
- Cadastrar também a carteira que ele já tem.
- Cada compra diz **de onde saiu o dinheiro**: uma conta corrente (desconta do saldo) **ou "Já estava na
  carteira"** (não mexe em conta nenhuma). A venda devolve para uma conta escolhida ou "não registrar entrada".
- Caminho 1: tabela própria de movimentos + visão SQL com as contas + `saldo_ate` atualizado.

## 4. Caminhos considerados

| Caminho | Prós | Contras |
|---|---|---|
| **1. Tabela de movimentos + visão SQL** ✅ | Não entra no "Entrou/Saiu"; carteira sempre bate com os movimentos; padrão do pagamento de fatura | Mexe em `saldo_ate` (etapa 5) |
| 2. Compras como transações "Investimento" | Reaproveita Transações | Contaria no "Saiu" (contra a regra 7) |
| 3. Carteira calculada no JS | Menos SQL | Limite de 1000 linhas; foge do padrão |

## 5. Regras (decisões do Claude, aceitas pelo Gustavo na conversa)

**Movimento** = compra ou venda de um ativo acompanhado, com: data e hora, quantidade, preço por unidade
(na moeda do ativo), **valor em R$** (o que saiu ou entrou de dinheiro, em centavos) e a conta (opcional:
vazia = "Já estava na carteira" / "não registrar entrada").

1. **Quantidade**: ações e FIIs, números inteiros; cripto, Tesouro, fundos e ações dos EUA aceitam frações
   (até 8 casas).
2. **Preço**: numa compra/venda de hoje, vem preenchido com o último preço do robô; sempre pode ser
   corrigido (ex.: pela nota da corretora, com as taxas somadas se ele quiser). Numa compra antiga, ele digita.
3. **Valor em R$**: para ativos em reais, = quantidade × preço (arredondado ao centavo). Ação dos EUA:
   vem preenchido com quantidade × preço em US$ × dólar mais recente do robô, e pode ser corrigido pelo
   valor que a corretora cobrou.
4. **Venda**: não pode passar das cotas que ele tem naquela data (o banco recusa com uma frase).
   Venda parcial mantém o preço médio.
5. **Preço médio** (na moeda do ativo) = soma de (quantidade × preço) das compras ÷ soma das quantidades
   compradas, ajustado pelas vendas (custo médio: vender X cotas tira X × preço médio do custo).
6. **Valor investido (R$)** = custo das cotas que ainda tem, pelo custo médio em R$ das compras.
7. **Valor atual (R$)** = cotas × último preço do robô em R$ (ação dos EUA convertida pelo dólar mais recente).
8. **Valorização %** = preço atual (moeda do ativo) ÷ preço médio − 1. **Rendimento %** = valor atual ÷ valor
   investido − 1 (na ação dos EUA inclui a variação do dólar).
9. **Caixinha (CDB/LCI)**: aplicação e resgate **em reais** (sem cotas nem preço). Valor atual = cada aplicação
   corrigida pelo CDI de cada dia útil desde a data dela, a "% do CDI" do ativo, menos os resgates corrigidos
   do mesmo jeito; etiqueta **ESTIMADO**; valor **bruto** (sem IR/IOF). Resgate não pode passar do valor atual.
   Valor investido = aplicações − resgates (em reais, sem correção). O robô passa a guardar o histórico do CDI
   desde a primeira aplicação (o SGS dá até 10 anos por pedido).
10. **Saldo (Início)**: `saldo_ate` passa a **descontar** compras e aplicações e **somar** vendas e resgates
    que têm conta corrente, com data antes do limite. Movimentos sem conta não mexem no saldo.
    Nada disso entra em "Entrou/Saiu" nem no gráfico por categoria.
11. **Excluir um ativo** com movimentos é bloqueado ("Este ativo tem compras ou vendas. Exclua-as antes.").
12. Movimento pode ser editado e excluído (com as mesmas conferências: excluir uma compra não pode deixar
    uma venda posterior sem cotas).

### Decisões do Claude depois da revisão do design

13. **Caixinha como "cotas" de um índice do CDI** (substitui o cálculo da regra 9, mesmo resultado para o
    valor atual): o índice da caixinha num dia = produto de (1 + CDI do dia × % do CDI) desde o início da
    série. Aplicar R$ v nesse dia = comprar v ÷ índice "cotas"; resgatar = vender cotas do mesmo jeito.
    Assim valem as mesmas regras das ações: o resgate tira do **valor investido** a parte proporcional
    (custo médio), o rendimento % faz sentido mesmo depois de resgatar, e "não resgatar mais do que tem"
    é a mesma conferência da venda. A tela mostra só reais (as "cotas" são internas).
14. **Ativo sem preço do robô** (ex.: fundo bloqueado, código com erro): a compra é aceita com o preço
    digitado. Enquanto não houver preço, o ativo mostra "—" no valor atual e fica **fora** dos totais do
    resumo, que avisa "N ativo(s) sem preço fora do total".
15. **Caixinha com aplicação antiga e CDI ainda sem histórico** até aquela data: mostra "Aguardando o CDI do
    robô" (fora do total) até a próxima execução diária, que busca o histórico desde a primeira aplicação.
16. **Limite da venda e do resgate** é o que ele tinha **naquela data**; editar ou excluir um movimento
    confere de novo os movimentos posteriores.
17. **Ação dos EUA**: valor atual pelo dólar mais recente; valor investido pelo R$ que ele pagou. É
    intencional: o rendimento inclui a variação do dólar.
18. **A conta do movimento só pode ser conta corrente** (seletor e banco). Cartão não compra investimento.

## 6. Tela

- **Investimentos** (etapa 7) ganha, no topo, o **resumo da carteira**: valor atual, valor investido e
  rendimento total.
- Cada ativo com movimentos mostra: cotas, preço médio, valor atual, valor investido, valorização e
  rendimento (verde quando positivo; "−" em tinta quando negativo), com a etiqueta COTAÇÃO ou ESTIMADO.
  Ativos sem movimentos continuam como na etapa 7 (só o preço).
- Tocar num ativo abre o **detalhe**: os números, os botões **Comprar** e **Vender** (na caixinha: **Aplicar** e
  **Resgatar**), o histórico de movimentos (tocar edita) e "Editar ativo".
- **Comprar/Vender**: data e hora (agora), quantidade, preço (preenchido pelo robô), valor em R$ (calculado,
  editável), e **"Saiu de"** / **"Entra em"**: as contas correntes + "Já estava na carteira" / "Não registrar entrada".
- O botão principal laranja continua "+ Ativo" na lista; nos formulários, "Salvar".
- Sem internet: mensagem de conexão e "Tentar de novo".

## 7. Restrições

- Mesmas das etapas anteriores (sem build, comentários de estudo, SQL comentado, centavos para dinheiro,
  RLS + grants explícitos — **incluindo o `service_role` só onde o robô precisar**, lição da etapa 7).
- Arquivo novo `sql/08_carteira.sql` + conferência que chama as funções e visões.
- Nenhum parâmetro de função com nome de coluna; "agora" pelo relógio do banco.
- O robô (Python) muda só no CDI: buscar o histórico desde a primeira aplicação da caixinha.

## 8. Fica a critério de quem constrói

Nomes de tabelas, colunas, visões e gatilhos; como a visão calcula o custo médio e o CDI acumulado; o
desenho fino da tela, validado no mockup `docs/mockups/etapa-8.html` antes do código.
