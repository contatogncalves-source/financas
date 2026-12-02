# Etapa 16 — roteiro: avisos 4 a 9

Antes (e antes de publicar o robô novo): rode `sql/12_avisos_etapa16.sql` e depois `sql/12_avisos_etapa16_conferencia.sql` (as 5 linhas OK).
Sem o SQL 12, ligar ou desligar os tipos novos no Perfil dá erro. Depois feche e abra o app.

- [ ] **Perfil → Notificações**: aparecem **9** opções (as 3 antigas e Orçamento, Saldo negativo previsto, Metas, Última parcela, Resumo do mês, Cotações paradas). Desligue "Resumo do mês", feche e abra o Perfil: continua desligada. Ligue de novo.
- [ ] **Orçamento** (fácil de provocar): no Início, defina um limite baixo para uma categoria que já tem gasto no mês, de modo que o gasto passe de 80% (ex.: gasto R$ 100, limite R$ 110). GitHub → Actions → **Avisos → Run workflow → diaria**. Chega "Orçamento de … em 9x%". Rodar de novo: **não repete**. Baixe o limite abaixo do gasto: no dia seguinte (ou rodando de novo), chega "estourou" uma vez. Depois apague o limite de teste.
- [ ] **Metas** (fácil de provocar): crie uma meta com prazo daqui a 7 dias (ou 1 dia) e rode **diaria**: chega "Meta … vence em 7 dias" com o que falta. Guarde o valor todo da meta e rode de novo: chega "Meta … atingida". Apague a meta de teste.
- [ ] **Saldo negativo**: quando uma fatura vence em até 3 dias e o saldo previsto das contas correntes ao fim desse dia fica negativo, chega "Saldo pode ficar negativo dia dd" com o valor previsto (o mesmo cálculo do Início). Se o saldo estiver positivo, nada chega.
- [ ] **Última parcela**: na véspera da última parcela de uma compra parcelada, chega "Última parcela do … amanhã".
- [ ] **Resumo do mês**: no dia 1 (ou 2), chega "Resumo de <mês anterior>" com entrou, saiu, resultado e maior gasto.
- [ ] **Cotações paradas**: se o robô de cotações ficar 48 horas ou mais sem registrar execução, chega "Cotações sem atualizar". (Se o repositório for desligado por inatividade, o robô de avisos para junto e esse aviso não chega.)
- [ ] Desligue um tipo no Perfil e provoque o aviso dele: **não chega**.
