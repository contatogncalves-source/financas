# Etapa 15 — roteiro: notificações (envio + 3 avisos)

Antes: siga `docs/COMO-CONFIGURAR-AVISOS.md` (SQL 11, chaves, Secret `VAPID_PRIVATE_KEY`). Feche e abra o app.
Use o app **instalado na tela inicial** do Android.

- [ ] **Perfil → Notificações**: aparece "Receba avisos de fatura e assinatura…" e o botão **Ativar neste aparelho**.
- [ ] Tocar em **Ativar**: o Android pede permissão; aceitar. A tela passa a mostrar "Ativadas neste aparelho" e 3 opções ligadas (Fatura vence, Fatura fechou, Assinatura cobra amanhã).
- [ ] Desligar uma opção, fechar e abrir o Perfil de novo: ela continua desligada. Ligar de novo.
- [ ] GitHub → Actions → **Avisos** → **Run workflow** → rotina **teste**: a notificação "Notificações funcionando" chega no celular, **com o app fechado**.
- [ ] Tocar na notificação: o app abre no Perfil.
- [ ] **Desativar neste aparelho**: o botão volta a ser "Ativar…". Rodar o teste de novo: nada chega. Ativar outra vez para os próximos passos.
- [ ] Rodar **Avisos → diaria** em um dia com aviso (fatura vencendo em 3 ou 1 dia, fechando hoje/ontem, ou assinatura cobrando amanhã): chega 1 aviso por motivo, com os valores certos. Rodar de novo no mesmo dia: **não repete**.
- [ ] Nos dias seguintes, por volta das 8h (Brasília), os avisos do dia chegam sozinhos.

Lembrete: o GitHub desliga workflows agendados de um repositório sem atividade por 60 dias. Se um dia os avisos pararem, abra Actions → Avisos e reative.
