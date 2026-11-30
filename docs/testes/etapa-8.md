# Roteiro de teste — Etapa 8 (comprar e vender investimentos)

Endereço: <https://contatogncalves-source.github.io/financas/>

Marque `[x]` em cada item que funcionou. Se algum falhar, anote o que aconteceu (um print ajuda).

## Antes

- [ ] GitHub → Actions → Cotações → **Run workflow** com `diaria` (busca o histórico do CDI para a caixinha).

## No celular

- [ ] Anotar o **Saldo hoje** do Início.
- [ ] Em Investimentos, tocar num ativo → **Comprar** uma compra **antiga** da sua carteira (data antiga, preço
      que você pagou) com **"Já estava na carteira"**. Voltar ao Início: o saldo **não mudou**.
- [ ] Cadastrar o resto da carteira do mesmo jeito. Conferir cotas e preço médio com o app da corretora.
- [ ] Uma compra **de hoje** com a sua conta: o preço vem preenchido pelo robô e o valor em R$ é calculado.
      No Início, o saldo cai esse valor e o **"Saiu" do mês não muda**.
- [ ] Vender parte de um ativo: as cotas diminuem e o preço médio continua o mesmo.
- [ ] Tentar vender mais cotas do que tem: aparece "Você tinha só X nessa data.".
- [ ] Caixinha: **Aplicar** um valor (pode ser antigo, com "Já estava na carteira"). Depois do robô `diaria`,
      o valor de hoje aparece com ESTIMADO. Comparar com o app do banco (o app mostra o valor bruto, sem IR).
- [ ] **Resgatar** parte da caixinha: o investido diminui na proporção e o rendimento % continua parecido.
- [ ] No topo, o resumo "Carteira hoje" soma tudo, com o rendimento total.
- [ ] Tocar num movimento: dá para editar e excluir.
- [ ] Modo avião: aparece a mensagem de conexão com "Tentar de novo".

## No computador

- [ ] A mesma carteira, com o detalhe abrindo como janela no centro.

Resultado: ______ de 13 itens OK.
