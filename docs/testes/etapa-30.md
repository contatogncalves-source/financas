# Etapa 30 — roteiro: deslizar para pagar a fatura (tópico 9)

Nenhuma regra do banco mudou. Feche e abra o app (versão v27).

No formulário **Pagar fatura**, o botão "Salvar" foi trocado por um **trilho**: arraste o botão redondo até o fim para pagar. Soltar antes volta ao começo e nada é pago.

- [ ] Contas → um cartão → **Pagar fatura**: o formulário mostra o trilho verde-escuro "Deslize para pagar" ao lado de Cancelar.
- [ ] Arraste **só um pedaço** e solte: o botão **volta ao começo**, nada é pago.
- [ ] Arraste **até o fim**: o trilho enche de verde, aparece "Pagando…" e o pagamento é salvo (o formulário fecha e a fatura mostra o pagamento).
- [ ] **Erro:** apague o valor e deslize até o fim: aparece a mensagem de erro do campo e o trilho **volta ao começo** para tentar de novo.
- [ ] Pagar **mais** do que falta continua avisando "… a mais vão abater a fatura seguinte" e gravando as duas linhas como antes.
- [ ] Teclado: nos campos, **Enter** continua enviando o pagamento. No botão redondo, **Enter/Espaço** também paga.
- [ ] Rolar o formulário na vertical continua normal.
- [ ] Reabrir **Pagar fatura** depois de pagar: o trilho aparece de volta no começo.
