# Roteiro de teste — Etapa 10 (Transações "Por fatura")

Endereço: <https://contatogncalves-source.github.io/financas/>

Marque `[x]` em cada item que funcionou. Se algum falhar, anote o que aconteceu (um print ajuda).

## No celular

- [ ] Fechar e abrir o app. Em **Transações**, ao lado do mês aparece um seletor com **"Por data"** e uma opção **"Fatura · <cartão>"** para cada cartão.
- [ ] Com **"Por data"**, tudo igual a antes (a lista do mês pela data da compra).
- [ ] Escolher **"Fatura · Itaú Platinum"**: abre na fatura atual do cartão. No topo, o resumo com o total,
      "Fecha dd/mm · Vence dd/mm", pago e falta. O **total é o mesmo da fatura no app do banco**.
- [ ] A lista da fatura de dezembro mostra as parcelas com a **numeração do banco** (Carro 8/12) e as assinaturas
      do ciclo, com as datas de cada compra.
- [ ] Passar o mês para janeiro: a fatura de janeiro, com a parcela seguinte (Carro 9/12) e a etiqueta "Futura".
- [ ] Tocar em **Abrir fatura ›**: abre a tela da fatura (de onde se paga), com o mesmo total. Fechar e conferir que
      a lista de Transações continua no modo "Por fatura".
- [ ] Os filtros de **dia** e de **conta** ficam desligados no modo; **categoria** e **tipo** continuam funcionando.
- [ ] Escolher o outro cartão: se ele ainda não tem faturas, aparece "Nada nesta fatura.".
- [ ] **Limpar filtros** (dentro de "Filtros") volta para "Por data".
- [ ] Modo avião no modo "Por fatura": aparece a mensagem de conexão com "Tentar de novo".

## No computador

- [ ] O seletor aparece na mesma linha do mês, e o resumo e a lista ficam legíveis.

Resultado: ______ de 11 itens OK.
