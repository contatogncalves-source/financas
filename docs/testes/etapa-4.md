# Roteiro de teste — Etapa 4 (faturas, parceladas e assinaturas)

Endereço: <https://contatogncalves-source.github.io/financas/>

Marque `[x]` em cada item que funcionou. Se algum falhar, anote o que aconteceu (um print ajuda).

## No celular

- [ ] Fechar e abrir o app com internet: em "+ Nova" aparece "Repetir: Não · Parcelada · Assinatura".
- [ ] Escolher a **conta corrente**: "Parcelada" some. Escolher o **cartão**: "Parcelada" aparece.
- [ ] Lançar uma compra **parcelada real**, de preferência uma **antiga** (ex.: comprada há 2 meses).
      O valor é o **total**. No histórico, cada mês mostra a parcela ("2/7") com o valor dividido.
- [ ] Tocar numa parcela: abre a compra toda, com "Parcela N de M. Salvar muda a compra toda.".
- [ ] Lançar uma **assinatura real** (ex.: streaming) com a primeira cobrança num mês passado:
      aparecem as cobranças de cada mês até hoje, com a etiqueta "Assinatura".
- [ ] Fechar e abrir o app de novo: nenhuma cobrança aparece duplicada.
- [ ] Em **Assinaturas** (ao lado de "Filtros"), a assinatura mostra "todo dia N".
      Mudar o valor vale só para as próximas cobranças.
- [ ] Em **Contas e cartões**, abaixo do cartão: "Fatura aberta R$ X · vence dd/mm".
- [ ] Abrir a **fatura**: comparar o total, o fechamento e o vencimento com o app do banco.
      As setas ‹ › mostram as faturas antigas (com as parcelas que já passaram) e as futuras.
- [ ] **Pagar fatura** com a conta corrente: a fatura mostra "Pago" e "Falta" (ou fica "Paga").
- [ ] Tocar no pagamento e confirmar: o pagamento é excluído.
- [ ] Modo avião, tentar pagar uma fatura: aparece a mensagem de conexão e o valor continua lá.

## No computador

- [ ] As mesmas parcelas, assinaturas e faturas aparecem; a fatura abre como janela no centro.

Resultado: ______ de 13 itens OK.
