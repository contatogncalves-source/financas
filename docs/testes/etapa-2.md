# Roteiro de teste — Etapa 2 (contas e cartões)

Endereço: <https://contatogncalves-source.github.io/financas/>

Marque `[x]` em cada item que funcionou. Se algum falhar, anote o que aconteceu (um print ajuda).

## Antes de começar

- [ ] Abrir o app instalado no celular, com internet. A área "Contas e cartões" mostra a tela nova,
      e não o "Em breve". Este é também o item que faltou na etapa 1: a versão nova chegou sozinha.

## No celular

- [ ] A lista vazia mostra "Nada cadastrado ainda" e o botão "Cadastrar o primeiro".
- [ ] **+ Novo → Conta corrente:** cadastrar sua conta de verdade, com descrição, banco e saldo inicial.
      Testar também um saldo negativo, como `-150,25`.
- [ ] **+ Novo → Cartão de crédito:** cadastrar seus cartões de verdade. O banco sugere nomes enquanto você digita.
- [ ] O teclado que aparece em "Limite" e em "Saldo inicial" tem vírgula e sinal de menos.
- [ ] Validade `13/27` mostra "Validade inválida (use MM/AA)." e não salva.
- [ ] Os valores aparecem certos na lista (ex.: `R$ 5.000,00 limite`, `•••• 1234`, `fecha dia 3 · vence dia 10`).
- [ ] Tocar num cartão abre o formulário preenchido. Mudar o limite e salvar atualiza a lista.
- [ ] Cancelar, tocar fora do formulário e o botão Voltar do Android fecham o formulário sem salvar.
- [ ] Excluir: "Cancelar" na pergunta mantém o item; "OK" apaga.
- [ ] Modo avião, tentar salvar: aparece "Sem conexão com a internet. Tente de novo." e o que você digitou continua lá.

## No computador

- [ ] Abrir o endereço e entrar: aparecem as mesmas contas e cartões cadastrados no celular.
- [ ] O formulário abre como um painel no centro da tela.

Resultado: ______ de 13 itens OK.
