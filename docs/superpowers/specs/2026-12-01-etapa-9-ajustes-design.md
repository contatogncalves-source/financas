# Etapa 9 — Três ajustes pedidos pelo Gustavo — design curto

Data: 2026-12-01 · Status: aguardando aprovação do Gustavo
Parte de: etapa 4 (faturas), etapa 5 (`saldo_ate`) e etapa 6 (metas). Mudança pequena: design curto, sem revisão
de "construtor".

## 1. Intenção

Fechar três perguntas que ficaram abertas nas etapas anteriores, do jeito que o Gustavo escolheu (2026-12-01):
**1A**, **2B**, **3B**. A pergunta 4 (fundos da CVM) fica como está: nada a fazer.

## 2. As três decisões e como ficam

**1A — "Já paga antes do app" (faturas antigas do Carro).**
- Hoje, pagar uma fatura exige uma conta corrente e tira o dinheiro do saldo dela. Para as 8 faturas antigas
  do Carro (abr–nov, R$ 4.576,00 no total) isso deixaria o saldo errado para menos: o dinheiro já saiu do banco
  antes do saldo inicial cadastrado.
- "Pagar fatura" ganha, ao lado das contas correntes, a opção **"Já paga antes do app"**. O pagamento fica
  registrado (a fatura vira paga) e **nenhuma conta é mexida** — o mesmo padrão de "Já estava na carteira" da etapa 8.
- No banco, `pagamentos_fatura.conta_id` passa a aceitar vazio. A função `saldo_ate` (Início) só desconta do
  saldo os pagamentos **com conta**; os sem conta continuam abatendo a fatura nas projeções.
- Sem nenhuma conta corrente cadastrada, "Pagar fatura" deixa de ser bloqueado (a opção sem conta sempre existe).
- A lista de pagamentos da fatura mostra "Já paga antes do app" no lugar do nome da conta.

**2B — Escolher a conta ao tirar dinheiro de uma meta.**
- No formulário **Tirar**, o aviso fixo "Volta para: X" vira um **campo "Volta para"** com todas as contas e
  cartões. A conta do último aporte vem marcada, mas ele pode trocar.
- Devolver para um cartão continua valendo como crédito na fatura (regra da etapa 6). Tirar só exige haver
  dinheiro guardado (antes também exigia ter um aporte para saber a conta).

**3B — Pagamento a mais abate a próxima fatura.**
- Ao pagar mais do que falta, o app grava **dois pagamentos de uma vez** (um pedido só, tudo ou nada):
  o que falta, na fatura paga, e o **excedente na fatura seguinte**, com a mesma conta e a mesma data.
- O saldo cai o valor pago por inteiro (as duas linhas somam) e a fatura seguinte já aparece com esse valor
  abatido. Nenhuma visão nem função SQL muda.
- No formulário, enquanto ele digita, uma frase avisa: "R$ X a mais vão abater a fatura de <mês>."
- A linha do excedente, na fatura seguinte, aparece como pagamento normal. Excluir um pagamento exclui só aquele.

**Ajuste de passagem (decisão do Claude):** a faixa de fatura aberta (Contas e Início) passa a mostrar o que
**falta** pagar, não o total. Sem isso, uma fatura com R$ 50 já abatidos continuaria mostrando o valor cheio.

## 3. Caminhos considerados para o 3B

| Caminho | Prós | Contras |
|---|---|---|
| **Dividir o pagamento em duas linhas** ✅ | Nada novo em SQL; os números aparecem prontos nas visões; fácil de estudar | O crédito só passa para a fatura seguinte (se ela for menor que o excedente, sobra crédito nela) |
| Carregar o crédito automaticamente de fatura em fatura | Cobre qualquer crédito (também estorno) | Precisa de soma acumulada em SQL e em JS, nos dois lugares que calculam a fatura (visão e `saldo_ate`) |

## 4. Fora desta etapa

- Fundos da CVM (decisão: deixar como está).
- Crédito que vem de estorno (continua ficando na própria fatura).
- Excluir os dois pagamentos de um excedente com um toque só.

## 5. Como será conferido

- Testes puros em `faturas-regras.js` (como dividir o pagamento; o mês seguinte virando o ano).
- Arquivo `sql/09_pagamento_sem_conta.sql` com conferência que chama `saldo_ate()`; o Gustavo roda.
- No navegador com dados TESTE e o login dele: pagamento sem conta (saldo igual), pagamento com conta (saldo cai),
  pagamento a mais (duas linhas, fatura seguinte abatida), "Tirar" da meta com outra conta, faixa mostrando o que falta.
- Depois, com o "pode" dele: registrar as 8 faturas do Carro como "Já paga antes do app".
