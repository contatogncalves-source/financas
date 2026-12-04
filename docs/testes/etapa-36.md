# Etapa 36 — roteiro: desfazer exclusão com pavio

Muda só a exclusão de **compras em Transações**: agora ela espera ~5 s antes de apagar de verdade. Nenhum SQL mudou. Feche e abra o app (versão v33).

Ao excluir uma compra (segurando o botão): a compra some da lista e aparece um aviso embaixo com **Desfazer**. O contorno do botão é um **pavio que vai queimando** (5 s). Se acabar, a exclusão é concluída.

- [ ] Exclua uma compra: ela some da lista e o aviso "Compra excluída" aparece com o pavio queimando.
- [ ] Toque em **Desfazer** antes do pavio acabar: a compra volta para a lista, no mesmo lugar.
- [ ] Deixe o pavio acabar: o aviso some e a compra continua excluída (confira recarregando a tela).
- [ ] Exclua uma compra **parcelada**: o aviso diz "Compra parcelada excluída"; Desfazer traz todas as parcelas de volta.
- [ ] Exclua duas compras seguidas: a primeira é concluída na hora e o aviso passa a valer para a segunda.
- [ ] Exclua e troque de tela logo em seguida: a exclusão é concluída (a compra não volta).
- [ ] Segure o dedo no botão Desfazer: o pavio pausa.
- [ ] Com **"remover animações"** ligado, o pavio fica invisível, mas o tempo (5 s) continua valendo.
- [ ] Limite conhecido: se você **fechar o app à força** durante os 5 s, a compra pode voltar na próxima abertura.
