# Etapa 18 — roteiro: layout tipográfico + gráficos

Antes: rode `sql/13_saldo_por_dia.sql` e depois `sql/13_saldo_por_dia_conferencia.sql` (as 4 linhas OK).
Sem o SQL 13 o app funciona, só que a linha do saldo no Início não aparece. Feche e abra o app para pegar a versão nova (v13).

- [ ] **Layout em linhas**: nas telas Início, Transações, Contas e cartões, Metas, Investimentos e Perfil não há mais cartões com caixa: tudo em linhas finas, com números grandes e rótulos pequenos cinza.
- [ ] **Início**: "Saldo hoje" grande e, logo abaixo, a **linha do saldo no mês**: contínua até hoje (real) e tracejada daí em diante (previsto), com um pontinho em hoje. "Saldo em [data]" continua funcionando.
- [ ] **Início → Cartões**: os cartões viram linhas (nome, "fecha dia X · vence dia Y", fatura aberta e "Fatura ›"). Tocar abre a fatura como antes.
- [ ] **Transações**: acima da lista, o gráfico de **barras de gasto por dia** do mês (o dia de maior gasto em branco). Ao lado de cada dia aparece o **resultado do dia** (entradas menos saídas). Assinatura futura (tracejada) não entra nas barras nem no total.
- [ ] Em Transações, filtrar por um **Dia** esconde as barras; o modo **Fatura** (Filtros → Mostrar) não mostra as barras, só a lista com o resumo.
- [ ] Orçamento, metas, investimentos e as janelas (Nova transação, Filtros, Fatura) seguem funcionando e legíveis.
- [ ] No computador (tela larga) as duas colunas do Início continuam, agora em linhas.
