# Roteiro de teste — Etapa 9 (três ajustes)

Endereço: <https://contatogncalves-source.github.io/financas/>

Marque `[x]` em cada item que funcionou. Se algum falhar, anote o que aconteceu (um print ajuda).

## No celular

- [ ] Anotar o **Saldo hoje** do Início e a faixa "Fatura aberta" do Itaú Platinum em Contas.
- [ ] Contas → Itaú Platinum → **Fatura ›** → ‹ até **abril de 2026** → **Pagar fatura**. Escolher **"Já paga antes do app"**
      (o valor já vem com o que falta) → Salvar. A fatura fica **Paga** e o pagamento aparece na lista como "Já paga antes do app".
- [ ] Voltar ao Início: o **Saldo hoje não mudou**.
- [ ] Repetir para maio, junho, julho, agosto, setembro, outubro e novembro (as 8 faturas do Carro).
- [ ] Depois da 8ª: no Início, o **Saldo em** o último dia do mês e o **Saldo no fim do mês** **subiram R$ 4.576,00**
      (o app deixou de descontar essas faturas como se estivessem em aberto).
- [ ] Numa fatura que **ainda falta pagar**, pagar com uma conta **a mais** do que falta (ex.: R$ 10,00 a mais):
      aparece o aviso "R$ 10,00 a mais vão abater a fatura de <mês>". Salvar. A fatura paga fica Paga, a seguinte
      mostra "Pago R$ 10,00", e o Saldo hoje cai o valor **inteiro** que você digitou (pode levar até 1 minuto).
- [ ] Pagar **exatamente** o que falta: sem aviso e uma linha só.
- [ ] Contas: a faixa "Fatura aberta" mostra o que **falta** (não o total) quando já houve pagamento parcial.
- [ ] Metas → uma meta com dinheiro guardado → **Tirar**: o campo **"Volta para"** lista as contas e os cartões, com a
      conta do último aporte marcada. Tirar para **outra conta**: a transação "Retirada" aparece em Transações nessa conta.
- [ ] Modo avião e abrir uma fatura: aparece a mensagem de conexão com "Tentar de novo".

## No computador

- [ ] O formulário de pagamento abre como janela no centro, com as mesmas opções.

Resultado: ______ de 12 itens OK.
