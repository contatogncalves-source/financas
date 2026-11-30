# Etapa 5 — Início — design

Data: 2026-11-29 · Status: aguardando aprovação do Gustavo
Parte de: `docs/superpowers/specs/2026-11-29-app-financas-design.md` (seção 6.1 e regras 2, 4 e 7 da seção 8).

## 1. Intenção

O Início é a tela que o Gustavo abre para saber **como está agora** e **como vai o mês**, sem
precisar entrar em Transações ou Contas. Hoje ela só mostra "Em breve".

Duas perguntas guiam a tela:
- "Quanto dinheiro eu tenho hoje, e quanto vou ter num certo dia?"
- "Neste mês, quanto entrou, quanto saiu e para onde foi?"

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**
- Saldo de hoje que bate com o app do banco.
- Saldo projetado para uma data que ele escolhe.
- Resumo de um mês (navegável) com entrou, saiu, resultado, saldo no fim do mês e gráfico por categoria.
- Cartões com a fatura de cada um e as últimas transações.

**Não objetivos**
- Editar transações pelo Início (isso continua em Transações).
- Metas e investimentos no saldo (entram nas etapas 6 e 7).
- Crédito de pagamento a mais abatendo a próxima fatura (pergunta de produto da etapa 4, ainda aberta; nada muda aqui).

**Antiobjetivos**
- Número errado: contar a compra no cartão e o pagamento da fatura como dois gastos; parcela no mês errado;
  saldo que muda conforme quantas transações existem (limite de 1000 linhas do Supabase).
- Tela lenta ou densa no celular.

## 3. Decisões do Gustavo (2026-11-29)

- **Dois saldos.** "Saldo hoje" só conta o que já aconteceu (data ≤ agora). "Saldo em [data]" conta também
  o que está lançado até o fim daquele dia.
- **Visão do mês** com tudo: entrou, saiu, resultado (entrou − saiu), saldo no fim do mês e gráfico por categoria.
  Conta o mês **inteiro**, inclusive o que ainda vai acontecer nele.
- **Parcelada conta só a parcela** no mês dela (decisão da etapa 4).
- **Previsões contam** (decisão de 2026-11-29, depois da revisão): o saldo projetado e os meses futuros
  incluem as **faturas ainda não pagas** (no dia do vencimento) e as **próximas cobranças das assinaturas
  ativas**. O "Saldo hoje" continua só com o que já aconteceu.
- **Ordem da tela** (mockup aprovado em conversa, versão 2):
  1. Saldo hoje + Saldo em [data]
  2. Carrossel de cartões + fatura do cartão à vista
  3. Últimas transações
  4. Resumo do mês (‹ mês ›)
  5. Gráfico "Saiu por categoria" do mesmo mês
- **Gráfico com Chart.js**, já nesta etapa (é a 2ª biblioteca do app; a 1ª é o Supabase).

## 4. Caminhos considerados

| Caminho | Prós | Contras |
|---|---|---|
| **A. Cálculos no banco (funções SQL)** ✅ escolha do Claude | Segue o design geral ("cálculos em funções e visões SQL"); certo com qualquer quantidade de dados; o Gustavo estuda SQL | Mais um `.sql` para ele rodar |
| B. Cálculos no JavaScript | Menos SQL | Supabase devolve no máximo 1000 linhas: o saldo sairia errado sem aviso depois de um ou dois anos |

Para o gráfico: Chart.js (escolha do Gustavo) em vez de barras em HTML/CSS, Frappe, ApexCharts ou ECharts.
Motivo: é a mais usada e fácil de estudar, e servirá também para a linha de patrimônio na etapa 7.

## 5. Regras de cálculo

Valores em centavos; "fim do dia" e "mês" em hora de Brasília (`America/Sao_Paulo`), como nas etapas anteriores.

1. **Saldo de uma conta corrente num momento T** =
   saldo inicial
   + entradas dessa conta com data ≤ T
   − saídas dessa conta com data ≤ T
   − pagamentos de fatura feitos **com** essa conta, com data ≤ T.
   (Conta corrente não tem parcelas, então tanto faz ler de `transacoes` ou de `lancamentos`.)
2. **Saldo total em T** = soma do item 1 em todas as contas correntes. Compras no cartão **não** mexem no
   saldo; só o pagamento da fatura mexe (regra 3 e 4 do design geral).
3. **Saldo hoje** = saldo total em agora. **Saldo em [data]** = saldo total no último instante daquele dia.
4. **Entrou / saiu do mês** = soma das linhas de `lancamentos` (uma por parcela) com data dentro do mês,
   em **todas** as contas e cartões. Pagamento de fatura **não** conta como saiu.
   - Decisão do Claude: uma entrada no cartão (estorno) conta como "entrou".
5. **Resultado** = entrou − saiu. **Saldo no fim do mês** = saldo total no último instante do mês.
6. **Saiu por categoria** = as saídas do item 4 somadas por categoria, sem diferença entre maiúsculas e
   minúsculas (mesma regra de `categorias_usadas`).
7. **Previsões** (só para momentos T depois de agora):
   - **Cobranças previstas de assinatura**: para cada assinatura ativa, os ciclos ainda não lançados
     (acima de `ultimo_ciclo`) com data ≤ T, usando a mesma regra de data de `cobrar_assinaturas`
     (`somar_meses`). Valem como uma saída comum da conta da assinatura: entram em "saiu", no gráfico
     e, se a conta for corrente, no saldo; se for cartão, entram na fatura certa (`fatura_da_compra`).
   - **Faturas a pagar**: o saldo projetado em T desconta, de cada fatura com vencimento ≤ T, o que falta
     pagar dela (total, já com as cobranças previstas, − pago), quando for maior que zero. Isso inclui
     faturas já vencidas e não pagas. O que já foi pago entra pela regra 1, então nada conta duas vezes.
     A fatura não entra em "saiu" (as compras já entraram).
   - **Saldo no fim do mês** de um mês que ainda não terminou usa o saldo projetado; de um mês passado,
     o saldo real.
   - Na tela, uma linha pequena "Inclui faturas e assinaturas previstas" abaixo do "Saldo em" e no
     resumo de meses que têm previsões.
8. Decisão do Claude: o **saldo inicial** vale como ponto de partida, como se existisse desde sempre
   (a conta não tem data de abertura). Um mês anterior ao cadastro da conta pode mostrar um "saldo no fim
   do mês" que não aconteceu de verdade; aceitável, porque o app começa agora.
9. Todas as contas correntes entram no saldo (o app não tem conta arquivada).
10. Decisão do Claude: como o estorno no cartão conta como "entrou" (item 4) mas não mexe no saldo,
   o "Resultado" do mês não é igual à variação do saldo. São duas perguntas diferentes, e a tela mostra as duas.

## 6. Tela

- **Saldo hoje** em destaque. Abaixo, "Saldo em" com um campo de data (`input type="date"`).
  Decisão do Claude: começa no último dia do mês corrente.
- **Carrossel de cartões** (só cartões de crédito): banco (logo), descrição, bandeira, •••• 4 dígitos,
  titular e validade. Passa com o dedo (rolagem lateral com encaixe); bolinhas mostram qual está à vista.
  Abaixo, a faixa da fatura do cartão à vista — mesmo texto e mesmo toque da faixa de Contas
  ("Fatura aberta R$ X · vence dd/mm" → abre a fatura da etapa 4).
  Sem cartão: o bloco some e aparece "Cadastre um cartão em Contas ›".
- **Últimas transações**: as 5 linhas de `lancamentos` (uma por parcela, como em Transações) mais recentes
  com data ≤ agora, por data e hora decrescente (decisão do Claude: as futuras ficariam sempre no topo), com categoria, título, valor, entrada/saída, data e hora, no mesmo visual de Transações.
  "Ver todas ›" abre Transações. Decisão do Claude: aqui a lista é só para ver.
- **Resumo do mês**: ‹ Mês Ano › e quatro números (Entrou, Saiu, Resultado, Saldo no fim do mês).
  Começa no mês corrente.
- **Gráfico**: barras deitadas do Chart.js, da categoria com mais saída para a com menos, cor da tinta
  (`#202020`); tocar numa barra mostra o valor. Decisão do Claude: com mais de 7 categorias, as menores
  viram "Outras". Mês sem saídas: "Nada saiu neste mês." no lugar do gráfico.
- **Sem internet**: o app abre (casca offline, Chart.js incluído na cópia do service worker) e mostra a
  mesma mensagem de conexão das outras telas.
- No computador: os blocos podem ficar em duas colunas; a ordem de leitura continua a mesma.

## 7. Restrições

- Chart.js com versão fixa (ex.: 4.4.x UMD) carregado por `<script>` de CDN, como o Supabase,
  e incluído na lista `CASCA` do `sw.js` (com `VERSAO` aumentada).
- Funções SQL `security invoker`, `set search_path = ''`, `revoke` de `public`/`anon`, grant só para
  `authenticated`, comentadas cláusula por cláusula. Arquivo novo `sql/05_inicio.sql` + conferência.
- Regras puras em JS (ex.: datas do mês, montar "Outras") testadas com `node --test`.
- Todo arquivo com o comentário de estudo em português.
- Tema claro; laranja só no botão principal; saídas "−" em tinta, entradas "+" em verde `#2b9a66`.

## 8. Fica a critério de quem constrói

Nomes e assinaturas das funções SQL e dos arquivos JS, como o carrossel detecta o cartão à vista,
o layout de duas colunas no computador, textos de ajuda e o desenho fino, validado no mockup
`docs/mockups/etapa-5.html` antes do código.
