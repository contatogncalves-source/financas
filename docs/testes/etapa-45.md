# Etapa 45 — roteiro: brilho no saldo, frases que giram, ocultar saldo, escudo no pagamento

Nenhum SQL novo. Feche e abra o app (versão v43).

**1) Brilho no valor do saldo (Início)**
- [ ] Um reflexo percorre o número do "Saldo hoje" de tempos em tempos, sem mudar o valor nem atrapalhar a contagem/rolo dos dígitos.

**2) Frase que gira no topo do Início**
- [ ] Com uma fatura de cartão **fechada vencendo em até 3 dias** (ou vencida) e/ou uma categoria do **orçamento** em 80% ou mais, aparece uma linha abaixo do título com frases como "Fatura do Itaú vence em 3 dias" e "Mercado: 85% do orçamento", trocando a cada 2,5 s.
- [ ] Sem nada a avisar, a linha não aparece.

**3) Ocultar saldo**
- [ ] No canto do bloco de saldo há um **olho**. Toque: "Saldo hoje" e "Saldo em" viram "R$ ••••••" com os dígitos embaralhando.
- [ ] Toque de novo: os valores voltam, também com o embaralhar.
- [ ] Feche e abra o app: continua do jeito que você deixou (oculto ou visível).
- [ ] Trocar a data de "Saldo em" com o saldo oculto não revela nada; ao mostrar, o valor aparece atualizado.

**4) Escudo no pagamento**
- [ ] Em **Pagar fatura**, deslize para pagar: enquanto grava, ondas de pontos passam pelo trilho; ao gravar, o botão vira um **escudo verde com ✓** e o texto "Pago" por um instante, e então a janela fecha.
- [ ] Se der erro ao pagar, o trilho volta ao começo e a mensagem aparece como antes.

- [ ] Com **"remover animações"** ligado: sem brilho, as frases trocam sem deslizar, o saldo troca direto e o escudo aparece sem animação.
