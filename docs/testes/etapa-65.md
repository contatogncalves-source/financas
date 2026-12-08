# Roteiro de teste — Etapa 65 (conserto dos minigráficos: permissão do robô)

Os minigráficos da etapa 64 não apareciam: faltava dar ao robô permissão de escrever na tabela nova, e o robô escondia o erro.

- [ ] No Supabase → SQL Editor, rodar `sql/17_historico_precos.sql` **de novo**. As **três** linhas do fim dizem **OK**.
- [ ] No GitHub → Actions → **Cotações** → Run workflow (rotina **frequente**). Termina com ✓ verde.
      (Se a permissão ainda faltasse, a execução agora acusaria "Histórico de preços não gravou", e o app mostraria o aviso do robô.)
- [ ] Abrir **Investimentos** (feche e abra o app uma vez): cada ação e FII tem a linha de 30 dias, verde ou vermelha.
