# Roteiro de teste — Etapa 73 (Já no cartão conta as parcelas que ainda vêm)

Antes, "Já no cartão" só somava o que já tinha data até o fim do mês. Agora soma a **próxima fatura de cada cartão** inteira: compras parceladas (as parcelas que ainda vão vencer) e assinaturas do cartão. Tem SQL novo (o mesmo `sql/18`, agora atualizado).

## Antes de testar

- [ ] No Supabase → SQL Editor, rodar de novo `sql/18_comprometido_cartao.sql`. As três linhas do fim precisam dizer **OK**.

## No app (conta da Kathleen, dezembro)

- [ ] Início → Resumo do mês de dezembro: **Já no cartão** deixa de ser R$ 0,00 e mostra a fatura de janeiro (parcelas 2 de Dentista, QueroBolsa, Cadeira, Câmera e Powerbank + Spotify): em torno de **R$ 537**.
- [ ] **Sobra de verdade** ≈ R$ 8.967 (saldo do fim do mês − Já no cartão). As assinaturas de janeiro da conta Itaú (Faculdade, Internet) **não** entram.
- [ ] Conta do Gustavo, dezembro: Já no cartão = a fatura de janeiro do Itaú Platinum, agora incluindo também as parcelas que ainda vêm nela.
- [ ] Mês de janeiro: Já no cartão passa a ser a fatura de fevereiro.
- [ ] Pagar a fatura que vence depois do mês faz o Já no cartão diminuir.
