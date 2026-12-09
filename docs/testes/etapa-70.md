# Roteiro de teste — Etapa 70 (saldo do fim do mês mostra o que já está no cartão)

O **Saldo no fim do mês** continua sendo o dinheiro que estará na conta, e ganha embaixo duas linhas:
**Já no cartão (faturas seguintes)** e **Sobra de verdade**. Tem SQL novo.

## Antes de testar

- [ ] No Supabase → SQL Editor, rodar `sql/18_comprometido_cartao.sql`. As **três** linhas do fim precisam dizer **OK**.

## No app

- [ ] No **Início**, em **Resumo do mês** de dezembro: abaixo do Saldo no fim do mês aparecem **Já no cartão (faturas seguintes)** (valor negativo, em vermelho) e **Sobra de verdade**.
- [ ] **Já no cartão** = o que você gastou no cartão até 31/12 em faturas que só vencem depois (aqui: Seguro Carro, Claude, Spotify e a parcela do Carro, que caem na fatura de janeiro do Itaú Platinum).
- [ ] **Sobra de verdade** = Saldo no fim do mês − Já no cartão.
- [ ] O **Saldo no fim do mês** em si **não mudou** (continua só descontando faturas que vencem até o fim do mês).
- [ ] Trocar o mês com ‹ ›: os valores acompanham. Mês sem nada no cartão para depois: **Já no cartão** mostra **R$ 0,00** e a sobra é igual ao saldo. Se a busca falhar, as duas mostram **—**.
- [ ] Ligar o **olho**: os valores das duas linhas viram bolinhas.
- [ ] Pagar uma fatura que vence depois (ex.: a de janeiro) faz o **Já no cartão** diminuir pelo valor pago.
