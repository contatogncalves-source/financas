# Etapa 20 — roteiro: segurar para excluir e confete ao concluir meta

Só aparência e jeito de confirmar: nenhuma regra, dado ou SQL mudou. Feche e abra o app para pegar a versão nova (v14).

**Segurar para excluir (Transações)**
- [ ] Toque numa transação para editar. Embaixo do formulário há um botão vermelho em pílula **"Segure para excluir"** e, abaixo, a frase "Segure por 1 segundo. Isso não pode ser desfeito." (numa compra parcelada: "Exclui a compra inteira (N parcelas)").
- [ ] **Toque rápido** no botão: nada acontece (não exclui).
- [ ] **Segure** o dedo: o botão vai enchendo de vermelho da esquerda para a direita e o texto vira "Segurando…". **Solte antes do fim**: o botão volta ao começo e a transação continua lá.
- [ ] **Segure até o fim** (~1 segundo): a transação é excluída e a lista se atualiza. (Teste numa transação de teste que você criou só para isso.)
- [ ] Segurar o botão **não abre o menu** de "toque longo" do Android.

**Segurar para desativar (Assinaturas)**
- [ ] Em **Filtros → Assinaturas** (ou tocando numa cobrança "Futura"), abra uma assinatura. O botão agora é **"Segure para desativar"**, com a frase "As próximas cobranças não serão lançadas".
- [ ] Mesmo comportamento: toque rápido não faz nada; segurar até o fim desativa. (Use uma assinatura de teste.)

**Confete (Metas)**
- [ ] Crie uma **meta de teste** com valor pequeno (ex.: R$ 10). Abra e toque em **Guardar** com o valor total.
- [ ] Ao salvar, uma **rajada de confete** (branco, cinza e um toque de verde) sai do meio da tela, cai e some em cerca de 2 segundos. Os toques continuam funcionando durante o confete.
- [ ] A meta aparece como **Concluída**. O confete roda **uma vez só**: abrir a tela de Metas de novo, ou guardar mais dinheiro numa meta já concluída, não repete.
- [ ] Apague a meta de teste.

**Acessibilidade**
- [ ] Com **"remover animações"** ligado (Acessibilidade do Android), não aparece confete; no teclado, segurar **Enter** ou **Espaço** no botão vermelho também exclui.
