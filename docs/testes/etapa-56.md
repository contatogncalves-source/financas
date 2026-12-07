# Roteiro de teste — etapa 56 (Yahoo como segunda fonte de preços)

Não há SQL novo. O robô é o do GitHub Actions: depois de publicar, rode-o à mão.

1. GitHub → Actions → Cotações → Run workflow (rotina "frequente"). A execução precisa ficar verde, incluindo os testes do robô.
2. Feche e reabra o app (cache v54) e abra Investimentos.
3. O RBRR11 passa a ter preço (R$ 63,00, o último fechamento: o fundo está sem negociação hoje) e entra no total da carteira.
4. Se algum ativo continuar sem preço, o motivo aparece junto de "sem preço · fora do total".
5. Os outros ativos seguem com o preço da brapi, como antes.
