# Etapa 25 — roteiro: rótulo flutuante nos formulários (tópico 4)

Só aparência: nenhuma regra, dado ou SQL mudou. Feche e abra o app (versão v17).

O nome do campo (Título, Valor, Data…) agora fica **dentro** do campo e **sobe e encolhe** quando você toca nele ou há texto. Campos de escolha (listas) continuam com o nome em cima.

- [ ] Transações → **+ Novo**: "Título" aparece dentro do campo; ao tocar, sobe e encolhe. Digite algo, toque fora: continua em cima. Apague: desce de novo.
- [ ] "Valor" (com 0,00 visível), "Data", "Hora" e "Categoria": o nome já fica em cima, sem sobrepor o texto.
- [ ] Contas → novo cartão: Banco, Limite, 4 últimos dígitos, Validade, Fecha/Vence dia: tudo legível, nada sobreposto.
- [ ] Editar um item existente (valores já preenchidos): os nomes ficam em cima, sem sobrepor o valor.
- [ ] Errar de propósito (salvar vazio): a mensagem de erro aparece abaixo do campo, e o campo fica com borda vermelha.
- [ ] Investimentos → novo ativo (Código, Nome) e comprar/vender (Quantidade, Preço): mesmo efeito.
- [ ] Com "remover animações" ligado, o nome troca de posição sem deslizar.
- [ ] A tela de login e o filtro "Saldo em" do Início não mudaram (ficam como antes, de propósito).
