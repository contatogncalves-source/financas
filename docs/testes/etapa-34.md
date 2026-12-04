# Etapa 34 — roteiro: foco animado nos campos

Só aparência: nenhuma regra, dado ou SQL mudou. Feche e abra o app (versão v31).

Ao tocar num campo, a **borda fica branca**, um **anel suave** se abre ao redor (em ~0,25 s) e o **nome do campo clareia**. O tamanho do campo não muda.

- [ ] Transações → **Novo**: toque em Título, Valor, Categoria: o anel aparece em cada campo, e o anterior volta ao normal.
- [ ] Os campos de **lista** (Conta ou cartão, Tipo) também ganham a borda branca e o anel.
- [ ] Os campos de **data e hora** e os filtros também.
- [ ] **Erro:** deixe um campo obrigatório vazio e salve: o campo com erro continua com **borda vermelha**, e ao tocar nele o anel fica **vermelho**.
- [ ] Nada **pula** de lugar quando o foco entra ou sai.
- [ ] Teclado (se testar no computador): Tab entre os campos mostra o mesmo foco, bem visível.
- [ ] Com "remover animações" ligado, a mudança é instantânea.
