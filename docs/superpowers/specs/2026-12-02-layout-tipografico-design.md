# Etapa 18 — Layout tipográfico (mockup 1) + gráficos — design curto

Data: 2026-12-02 · Status: pedido e aprovado pelo Gustavo ("Implemente o primeiro mockup, e o gráfico na página inicial"; resposta "Os dois" sobre os gráficos)

## O que muda
1. **Layout 1 em todas as telas:** sem cartões; linhas com divisória fina, números grandes, rótulos pequenos em cinza. As janelas de formulário ficam como estão.
2. **Início:** a lista de cartões de crédito deixa de ser um carrossel de cartões visuais e vira linhas ("Itaú Platinum · fecha dia 11 · vence dia 17" + fatura aberta). Abaixo do saldo grande entra a **linha do saldo do mês** (contínua até hoje, tracejada no previsto).
3. **Transações:** **barras de gasto por dia** acima da lista e o **resultado de cada dia** ao lado do nome do dia (as capturas que o Gustavo enviou).

## Como
- Contas dos gráficos em `javascript/graficos-regras.js` (puro, testado): `gastoPorDia`, `totalDoDia`, `pontosDoSaldo`. Desenho em SVG puro em `javascript/graficos.js` (sem biblioteca nova).
- Saldo dia a dia: função SQL `saldo_por_dia(mes)` (`sql/13_saldo_por_dia.sql`), que repete a conta do "Saldo hoje" (`saldo_ate`) para cada dia do mês. Se a função não existir, o Início só não mostra a linha.
- Barras de gasto por dia: calculadas no app a partir da lista já carregada (sem SQL).
- Visual: seção 18 nova no fim de `css/estilo.css` (sobrescreve o "cartão" das seções antigas); some o CSS do carrossel; `sw.js` v13.

## Decisões minhas
- Assinaturas futuras (tracejadas) ficam fora das barras e dos totais do dia; o que é só previsão não conta como gasto.
- As barras não aparecem quando a lista é de um dia só nem no modo Fatura.
- Mesma lista, mesma escolha de mês: o gráfico segue o mês selecionado em Transações; a linha do saldo é sempre do mês atual.

## Fora desta etapa
As outras 4 direções de layout; ícones novos; gráficos nas demais telas.
