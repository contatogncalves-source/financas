# Etapa 14 — roteiro: orçamento por categoria

Antes: rode `sql/10_orcamento.sql` e depois `sql/10_orcamento_conferencia.sql` (todas as linhas OK).
Depois feche e abra o app para pegar a versão nova.

- [ ] **Início**: aparece o cartão **Orçamento** (entre o resumo do mês e o gráfico) com o convite **Definir orçamento ›**.
- [ ] Tocar nele: abre a janela **Orçamento** com um campo por categoria. Preencher Mercado `800` e Lazer `350` e **Salvar**.
- [ ] O cartão mostra uma barra por categoria, "Gasto X de Y" no topo e "Sobram R$ …" embaixo de cada barra.
- [ ] Barra verde abaixo de 80%, âmbar de 80% até o limite, vermelha acima ("Passou R$ …").
- [ ] **Editar orçamento ›** → **Ajustar só <mês> ›**: mudar o Mercado para `1100` e salvar. No cartão, o Mercado ganha a etiqueta "ajustado" e o novo limite.
- [ ] Navegar para o mês seguinte (‹ › no resumo): o Mercado volta ao limite fixo (800).
- [ ] No ajuste do mês, limpar o campo do Mercado (ou digitar o valor fixo) e salvar: o "ajustado" some.
- [ ] Nos limites fixos, esvaziar o campo de uma categoria e salvar: ela sai do cartão.
- [ ] Digitar `abc` num campo: aparece o aviso e nada é salvo.
- [ ] Uma assinatura prevista do mês entra no gasto da sua categoria (como já acontece no gráfico).
