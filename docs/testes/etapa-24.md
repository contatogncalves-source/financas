# Etapa 24 — roteiro: piscar de preço nos Investimentos (tópico 3)

Só aparência: nenhuma regra, dado ou SQL mudou. Feche e abra o app para pegar a versão nova (a mesma v16; o arquivo alterado já é buscado na rede).

Como funciona: o app guarda **neste aparelho** o último preço que você viu de cada ativo. Ao abrir **Investimentos**, se o robô atualizou o preço desde a sua última visita, o valor **pisca por ~2 segundos**: **verde** se subiu, **vermelho** se caiu. Preço igual ao da última visita não pisca, e a **primeira** vez que você vê um ativo também não.

- [ ] Abra **Investimentos** uma vez (isso guarda os preços atuais). Nada pisca.
- [ ] Feche e abra de novo logo depois: nada pisca (os preços não mudaram).
- [ ] Para provocar: no GitHub, **Actions → Cotações → Run workflow → frequente** (ou espere a próxima rodada, a cada 2 horas). Quando o job ficar verde, abra **Investimentos** de novo: os ativos cujo preço mudou **piscam** (verde = subiu, vermelho = caiu); os que não mudaram, não.
- [ ] O piscar também vale para o valor de hoje dos ativos que você tem na carteira (quando o preço da cota mudou).
- [ ] CDB (que só mostra uma taxa estimada) e ativos com erro ou sem preço **não** piscam.
- [ ] Depois de ~2 segundos a cor volta ao normal. Com **"remover animações"** ligado, não há piscar.
