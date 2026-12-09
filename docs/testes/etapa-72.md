# Roteiro de teste — Etapa 72 (editar cartão e dia da cobrança da assinatura)

Sem SQL novo. Ao editar uma assinatura (Início/Transações → Assinaturas → tocar numa), agora dá para trocar o **cartão/conta** e o **dia da cobrança**, além de título, valor e categoria.

## No app

- [ ] Abrir uma assinatura: aparecem **Conta ou cartão** (com a atual escolhida) e **Dia da cobrança** (com o dia atual).
- [ ] Trocar o **cartão** (ex.: de Itaú Platinum para Nubank) e salvar. Na lista, a linha mostra o novo cartão.
- [ ] Trocar o **dia** (ex.: de 20 para 25) e salvar. Na lista, aparece "todo dia 25".
- [ ] Em **Transações**, a cobrança futura do mês aparece no novo dia e no novo cartão.
- [ ] As cobranças **já lançadas** (passadas) continuam no cartão e no dia antigos.
- [ ] Dia **0**, **29**, **31** ou texto: aparece "Dia de 1 a 28." e não salva.
- [ ] Salvar mudando só o valor (sem mexer no dia) funciona mesmo em assinatura antiga com dia 29, 30 ou 31.
- [ ] Trocar o dia para um dia que **já passou neste mês** (e a cobrança do mês ainda não tinha sido lançada): ela é lançada na hora.
- [ ] No Início, o **Já no cartão** do Resumo do mês acompanha a troca de cartão (a fatura muda conforme o fechamento do novo cartão).
