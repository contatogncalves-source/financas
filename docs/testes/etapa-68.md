# Roteiro de teste — Etapa 68 (valor líquido da Caixinha)

A Caixinha (CDB/LCI) agora mostra o valor **líquido estimado**: o rendimento bruto menos IOF e IR, como o banco. Nenhum SQL novo.

- [ ] Em **Investimentos**, a Caixinha Turbo mostra um valor **menor** que antes (o líquido) e o selo **LÍQUIDO**.
      Com os R$ 300 de 13/11, deve ficar perto do saldo que o **Nubank** mostra (diferença de poucos centavos).
- [ ] Tocar na Caixinha: o detalhe mostra **Valor líquido**, **Investido**, **IR + IOF estimados** e **Rendimento** (já líquido).
- [ ] O **Rendimento %** da lista e do detalhe bate com (líquido ÷ investido − 1).
- [ ] **Carteira hoje**, no topo, usa o líquido da Caixinha (o total diminuiu na mesma quantia do imposto).
- [ ] Nos próximos dias o IOF cai e o valor se aproxima do bruto; depois do 30º dia fica só o IR (22,5% do rendimento).
- [ ] Os outros ativos (ações, FIIs) **não mudam**.

Observação: é uma **estimativa de resgate hoje**. O imposto de verdade só é cobrado no resgate.
