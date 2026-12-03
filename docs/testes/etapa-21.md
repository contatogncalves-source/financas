# Etapa 21 — roteiro: segurar para excluir nas outras exclusões

Só o jeito de confirmar mudou: nenhuma regra, dado ou SQL. Feche e abra o app para pegar a versão nova (v14 ou mais nova).
**Use itens de teste** (criados só para isso): excluir é sem volta.

Em todos os casos o botão vermelho **"Segure para excluir"** se comporta igual: toque rápido não faz nada; segurar enche o botão; soltar antes cancela; segurar até o fim (~1 segundo) exclui. A caixa "OK / Cancelar" do navegador não aparece mais em lugar nenhum do app.

- [ ] **Contas e cartões**: abra uma conta de teste **sem transações**. O botão "Segure para excluir" e a frase "Só dá para excluir uma conta sem transações" aparecem. Segurar até o fim exclui. Numa conta **com** transações, ao segurar até o fim aparece o aviso "Esta conta tem N transações. Exclua ou mova as transações antes." (nada é excluído).
- [ ] Em **+ Novo** (conta nova), o botão de excluir e a frase **não** aparecem.
- [ ] **Metas**: abra uma meta de teste **sem dinheiro guardado** e segure "Excluir". Numa meta **com** dinheiro guardado, aparece "Tire o dinheiro antes" e nada é excluído.
- [ ] **Investimentos**: abra um ativo de teste **sem compras ou vendas** e segure "Excluir". Num ativo com movimentos, aparece o aviso e nada é excluído.
- [ ] **Investimentos → movimento**: abra um movimento (compra ou venda) de teste e segure "Excluir".
- [ ] **Fatura**: abra a fatura de um cartão de teste, toque num **pagamento** da lista. Agora abre uma janelinha "Excluir pagamento" com o valor e a data. Segurar "Excluir" apaga o pagamento e a fatura volta a mostrar o valor em aberto. **Cancelar** fecha sem apagar.
- [ ] Nenhum desses botões abre o menu de "toque longo" do Android.
