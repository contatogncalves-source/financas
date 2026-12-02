# Etapa 14 — Orçamento por categoria — design curto (com o plano)

Data: 2026-12-02 · Status: desenho aprovado pelo Gustavo ("Aprovado, nativo"; mockup de 3 telas)

## 1. Intenção
Definir quanto gastar por categoria e ver, no Início, quanto já foi usado no mês. Notificações ficam para depois.

## 2. Decisões dele
- Limite **fixo** (vale todo mês), com **ajuste só de um mês** quando precisar.
- Cartão "Orçamento" no **Início**, com barra por categoria: verde, âmbar a partir de 80%, vermelha ao passar; "Sobram R$ X" / "Passou R$ X".
- Editar por "Editar orçamento ›"; dentro, o botão "Ajustar só <mês> ›".

## 3. Calls minhas
- O gasto vem da função que já alimenta o gráfico "Saiu por categoria" (`saiu_por_categoria`): parcelas pela data, saídas reais **e assinaturas previstas** do mês. Pagamento de fatura não entra (fica em outra tabela). Depósito em meta é a categoria "Meta": basta não pôr limite nela.
- Categoria sem limite não aparece no cartão.
- No ajuste do mês, campo vazio ou igual ao fixo = volta a seguir o fixo.
- Sem nenhum limite: um convite "Definir orçamento ›".

## 4. Como será feito
1. `sql/10_orcamento.sql` (+ conferência): tabela `orcamentos(categoria, mes nulo = fixo, valor)` com RLS e permissões; ele roda no SQL Editor.
2. `javascript/orcamento-regras.js` (puro, TDD): `limitesDoMes`, `situacaoDoGasto`, `linhasDoOrcamento`, `mudancasDoOrcamento`.
3. `javascript/orcamento.js`: cartão e janela de edição. `inicio.js` chama o cartão junto com o resumo do mês. CSS e `sw.js` (v11).
4. Conferência no navegador com o login dele, roteiro `docs/testes/etapa-14.md`, publicação só após o "pode".
