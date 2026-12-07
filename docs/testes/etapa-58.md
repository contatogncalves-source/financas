# Roteiro de teste — etapa 58 (assinaturas previstas na fatura)

Não há SQL novo. Feche e reabra o app (cache v56).

1. Abra a fatura de um cartão que tenha assinatura ativa com cobrança ainda por vir até o fechamento (ex.: Spotify dia 10, hoje dia 7, fechamento dia 19).
2. Depois das compras da fatura aparece "Previstas (ainda não cobradas, fora do total)" com a assinatura (contorno tracejado, etiqueta "Prevista" e a data).
3. O total da fatura e o "Falta" NÃO mudam com as previstas.
4. No dia da cobrança (e depois de abrir o app), a assinatura vira cobrança normal e sai da lista de previstas, sem aparecer duas vezes.
5. Navegar para outras faturas (‹ ›): cada uma mostra só as previstas que caem nela. Assinatura desativada não aparece.
