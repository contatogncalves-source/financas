# Roteiro de teste — Etapa 6 (Metas)

Endereço: <https://contatogncalves-source.github.io/financas/>

Marque `[x]` em cada item que funcionou. Se algum falhar, anote o que aconteceu (um print ajuda).

## No celular

- [ ] Fechar e abrir o app com internet: Metas mostra "Crie sua primeira meta" (não mais "Em breve").
- [ ] **+ Nova meta** com uma meta real (nome, tipo, valor, prazo, conta). Na lista aparece "Falta R$ X · R$ Y/mês até mmm aaaa".
- [ ] Abrir a meta e **Guardar** um valor da conta corrente: o guardado e a barra sobem. No Início, o "Saldo hoje" cai e o "Saiu" do mês sobe esse valor.
- [ ] **Guardar** pelo cartão: entra na fatura do cartão e o "Saldo hoje" não muda.
- [ ] **Tirar** mostra "Volta para: <conta do último aporte>". Tentar tirar mais do que está guardado: aparece "Só há R$ X guardados.".
- [ ] Tirar um valor certo: o guardado desce e a transação "Retirada · <meta>" aparece em Transações como entrada.
- [ ] Guardar até chegar no valor: a meta fica **Concluída**. Tirar tudo depois: continua Concluída.
- [ ] Editar uma meta com prazo no passado (ou criar uma): aparece **Atrasada** e só "Falta R$ X".
- [ ] **Excluir meta** com dinheiro guardado: aparece "Esta meta ainda tem R$ X guardados. Tire o dinheiro antes.". Sem dinheiro: a meta some e os aportes continuam em Transações.
- [ ] Em **Transações**, tocar num aporte: aviso "Aporte de meta…", categoria e Saída/Entrada travados; trocar a data salva.
- [ ] Em Transações, lançar uma transação nova com a categoria "Meta": aparece o aviso de categoria reservada.
- [ ] Modo avião e abrir Metas: aparece a mensagem de conexão com "Tentar de novo".

## No computador

- [ ] As mesmas metas aparecem, em três colunas; a meta abre como janela no centro.

Resultado: ______ de 13 itens OK.
