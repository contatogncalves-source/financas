# Etapa 6 — Metas — design

Data: 2026-11-29 · Status: aguardando aprovação do Gustavo
Parte de: `docs/superpowers/specs/2026-11-29-app-financas-design.md` (seção 6.4, regras 7 e 8 da seção 8 e decisões da seção 10).

## 1. Intenção

O Gustavo quer separar dinheiro para objetivos (viagem, reserva…) e saber, a cada momento, quanto já
guardou, quanto falta e quanto precisa guardar por mês para chegar no prazo. Guardar dinheiro numa meta
é tratado como um gasto: sai do saldo e aparece no histórico. Hoje a tela de Metas mostra "Em breve".

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**
- Criar, editar e excluir metas.
- Guardar (aporte) e tirar (retirada) dinheiro de uma meta, com o efeito certo no saldo, no "Saiu" do mês e na fatura.
- Ver em cada meta: guardado, falta, R$ por mês até o prazo e a situação (aberta, atrasada, concluída).

**Não objetivos**
- Rendimento do dinheiro guardado (juros, CDI). Investimentos são a etapa 7.
- Aporte automático todo mês (como assinatura).
- A pergunta das faturas antigas do Carro (etapa 5) — continua em aberto, fora desta etapa.

**Antiobjetivos**
- Dinheiro que some: excluir uma meta não pode apagar nem esconder aportes.
- Guardado que não bate com o histórico: o valor guardado sempre é calculado das transações.
- Uma meta concluída que "desconclui" quando o Gustavo usa o dinheiro.

## 3. Decisões do Gustavo

Do design geral (seção 10): o aporte sai do saldo como uma compra, na categoria própria "Meta"; a
categoria da meta é o tipo dela (Viagem etc.); a "forma de transação" é a conta ou o cartão de onde o
dinheiro costuma sair; a retirada volta para a última conta ou cartão usado num aporte; aportes contam
como "saiu".

Nesta conversa (2026-11-29):
- **Concluída**: quando o guardado chega ao valor da meta, ela fica guardada como concluída.
- **Concluída fica concluída**: tirar o dinheiro depois (ex.: pagar a viagem) não reabre a meta.
- **Prazo vencido sem chegar ao valor**: a meta continua aberta, com o dinheiro lá, e uma indicação "Atrasada".
- **Excluir meta com dinheiro guardado é bloqueado** (como contas com transações).
- **Caminho 1**: aporte e retirada são transações comuns ligadas à meta; as contas ficam no banco.

## 4. Caminhos considerados

| Caminho | Prós | Contras |
|---|---|---|
| **1. Transações com `meta_id` + visão SQL** ✅ escolhido | Saldo, "Saiu", gráfico e fatura da etapa 5 já contam os aportes sem mudança; guardado sempre bate com o histórico | Transações ganha uma coluna e regras a mais |
| 2. Tabela separada de aportes | Meta isolada do resto | Aportes fora do histórico (contra a decisão dele); funções de saldo da etapa 5 refeitas |
| 3. Guardado calculado no JS | Menos SQL | Limite de 1000 linhas do Supabase; foge do padrão "contas no banco" |

## 5. Dados e regras

**Meta**: nome (até 40), prazo (data), valor (centavos, > 0), tipo (até 30, ex.: Viagem, Reserva),
conta ou cartão padrão, e a data em que foi concluída (vazia até concluir).

**Aporte** = transação de **saída**, categoria **"Meta"**, ligada à meta, saindo da conta ou do cartão
escolhido (o padrão da meta vem marcado, mas pode trocar). No cartão, cai na fatura pela regra normal.
À vista (sem parcelas).

**Retirada** = transação de **entrada**, categoria **"Meta"**, ligada à meta, na **última conta ou cartão
usado num aporte** dessa meta (a tela mostra "Volta para: Itaú"). Não pode passar do guardado. No cartão,
vira crédito na fatura pela data (regra de estorno da etapa 4).

1. **Guardado** = soma dos aportes − soma das retiradas da meta (todas as transações ligadas a ela).
2. **Falta** = valor − guardado, nunca menos que zero.
3. **Meses restantes** = meses do mês atual até o mês do prazo, contando os dois
   (prazo neste mês = 1; no mês seguinte = 2). Decisão do Claude.
4. **R$ por mês** = falta ÷ meses restantes, arredondado para cima no centavo.
5. **Situação**:
   - **Concluída**: tem data de conclusão. A data é gravada na **primeira vez** que o guardado chega ao
     valor (ao lançar ou editar um aporte, ou ao diminuir o valor da meta) e nunca é apagada.
   - **Atrasada**: não concluída e o prazo já passou (dia do prazo < hoje). Mostra "Falta R$ X", sem R$ por mês
     (decisão do Claude: dividir por "1 mês" pareceria uma cobrança).
   - **Aberta**: o resto.
6. **Guardado nunca negativo**: o banco recusa uma retirada (nova ou editada), ou a edição/exclusão de um
   aporte, que deixe o guardado abaixo de zero, com uma frase em português.
7. **Excluir meta**: bloqueado se o guardado for maior que zero ("Esta meta ainda tem R$ X guardados. Tire o
   dinheiro antes."). Com guardado zero, a meta é excluída e as transações dela continuam no histórico como
   "Meta", sem ligação (decisão do Claude, para uma meta usada poder ser excluída sem sumir nada).
8. **Editar meta** muda nome, prazo, valor, tipo e conta padrão. Aumentar o valor de uma meta concluída não
   a reabre (decisão do Claude: para juntar de novo, cria-se outra meta).
9. **Em Transações**, aportes e retiradas aparecem como qualquer transação ("Meta", com o nome da meta).
   Editar ou excluir por lá muda o guardado, respeitando a regra 6. Decisão do Claude: ao editar, a categoria
   "Meta" e o tipo (saída/entrada) ficam travados, com o aviso "Aporte da meta X" / "Retirada da meta X".
10. Saldo, "Entrou/Saiu", gráfico e fatura (etapas 4 e 5): **nada muda** — aportes e retiradas já são transações.

Decisões do Claude depois da revisão do design:
11. **Data do aporte e da retirada** começa em "agora", mas pode ser trocada (passada ou futura), como em
    qualquer transação. O guardado conta todas as transações ligadas, de qualquer data.
12. **"Última conta usada"** = a conta do aporte com a data mais recente (empate: o lançado por último),
    calculada na hora de tirar. Se esse aporte for editado ou excluído, vale o novo "mais recente".
    Meta sem nenhum aporte não mostra "Tirar".
13. **Passar do valor** é permitido: o guardado pode ficar acima do valor; "Falta" fica em zero e a barra
    para em 100%.
14. **Diminuir o valor** de uma meta aberta até o guardado (ou abaixo) a conclui na hora, pelo banco.
15. **"Meta" é categoria reservada**: o banco exige categoria "Meta" e à vista (1 parcela) em toda transação
    ligada a uma meta; o formulário de Transações não deixa escolher "Meta" numa transação nova comum.
16. **Em Transações**, numa transação ligada a uma meta, ficam travados categoria, tipo e parcelas; a conta e
    a data podem mudar (e o "Volta para" acompanha a regra 12). Depois que a meta é excluída, as transações
    soltas "Meta" podem ser editadas normalmente.

## 6. Tela de Metas

- Título "Metas" e o botão principal **"+ Nova meta"** (laranja).
- **Lista**: abertas e atrasadas primeiro (pelo prazo mais próximo), concluídas no fim. Cada meta mostra
  nome, tipo, uma barra de progresso (guardado ÷ valor), "R$ guardado de R$ valor" e a nota:
  - aberta: "Falta R$ X · R$ Y/mês até mmm/aaaa";
  - atrasada: etiqueta "Atrasada" e "Falta R$ X";
  - concluída: etiqueta "Concluída" e o guardado que sobrou.
  Sem metas: estado vazio convidando a criar a primeira.
- **Tocar numa meta** abre a meta: os números, os botões **Guardar** e **Tirar** (Tirar só com guardado > 0),
  **Editar**, **Excluir** e o histórico de aportes e retiradas dela.
- **Guardar**: valor, data e hora (agora), conta ou cartão (o padrão da meta vem marcado).
- **Tirar**: valor (até o guardado), data e hora; mostra "Volta para: <conta>".
- **Nova / Editar meta**: nome, tipo (sugestões: Viagem, Reserva, Compra, Outros; aceita texto livre),
  valor, prazo, conta ou cartão padrão.
- Celular e computador como as outras telas (folha embaixo no celular, janela no centro no computador).
- Sem internet: mensagem de conexão e "Tentar de novo", como nas outras telas.

## 7. Restrições

- Mesmas das etapas anteriores: sem build, comentário de estudo em cada arquivo, SQL comentado
  cláusula por cláusula, centavos, RLS + grants explícitos, `security_invoker` nas visões,
  `search_path = ''` nas funções, chaves estrangeiras compostas `(…, user_id)`.
- Arquivo novo `sql/06_metas.sql` + conferência que **chama** as funções (lição da etapa 5).
- Nenhum parâmetro de função SQL com nome de coluna (lição da etapa 5: `contas.limite`).
- "Hoje" e "agora" pelo relógio do banco nas contas do SQL (lição da etapa 5).
- Laranja só em "+ Nova meta" (lista) e "Salvar" (formulários).

## 8. Fica a critério de quem constrói

Nomes de tabelas, colunas, visões e gatilhos; como o banco impede guardado negativo (gatilho ou checagem);
como a ligação da transação com a meta é desfeita ao excluir (ex.: `on delete set null (meta_id)`);
o desenho exato da lista e da meta aberta, validado no mockup `docs/mockups/etapa-6.html` antes do código.
