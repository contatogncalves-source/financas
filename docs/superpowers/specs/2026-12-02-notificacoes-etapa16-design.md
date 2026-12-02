# Etapa 16 — Notificações: os avisos 4 a 9 — design curto (com o plano)

Data: 2026-12-02 · Status: aguardando aprovação do Gustavo
Continua a etapa 15 (envio Web Push, robô `python/avisos/`, liga/desliga no Perfil). Aqui só entram **regras novas**; o envio, o cadastro do aparelho e o workflow não mudam.

## 1. Os 6 avisos (regras e textos)

| Tipo (liga/desliga) | Quando avisa | Texto (exemplo) | Abre |
|---|---|---|---|
| `orcamento` | A categoria **chegou a 80%** do limite do mês, e de novo ao **passar de 100%** | "Orçamento de Mercado em 85%" / "Gasto R$ 680,00 de R$ 800,00. Sobram R$ 120,00." · "Orçamento de Mercado estourou" / "Gasto R$ 880,00 de R$ 800,00 (110%)." | Início |
| `saldo_negativo` | Uma fatura vence nos **próximos 3 dias** e o saldo previsto das contas correntes ao fim desse dia fica **negativo** | "Saldo pode ficar negativo dia 17" / "Previsto: −R$ 320,00 depois das faturas desse dia." | Início |
| `meta` | Meta **atingida** (concluída hoje ou ontem); ou **prazo em 7 dias e em 1 dia** com a meta ainda aberta | "Meta Viagem atingida" · "Meta Viagem vence em 7 dias" / "Faltam R$ 500,00. Prazo dia 10/12." | Metas |
| `ultima_parcela` | A **última parcela** de uma compra parcelada cai **amanhã** | "Última parcela do Carro amanhã" / "Parcela 12/12 de R$ 572,16. Depois disso, acaba." | Transações |
| `resumo_mes` | **Dia 1** (tolera o dia 2) com o resumo do mês anterior | "Resumo de novembro" / "Entrou R$ 8.000,00, saiu R$ 6.540,00. Resultado +R$ 1.460,00. Maior gasto: Mercado." | Início |
| `cotacao_parada` | A rotina de cotações **não registra execução há 48 h ou mais** | "Cotações sem atualizar" / "A última atualização foi há 3 dias. Confira o robô no GitHub." | Investimentos |

Cada aviso sai **uma vez só** (chave: `orc80:categoria:mês`, `orc100:…`, `negativo:data`, `meta_ok:id`, `meta7|meta1:id`, `ultima:id`, `resumo:mês`, `cotacao:data da última execução`). Cada tipo ganha seu liga/desliga no Perfil.

## 2. Calls minhas (corrija se quiser)
- **Orçamento: conta só o que já foi gasto** (até agora), sem as assinaturas previstas. O cartão do Início inclui as previstas; aqui um aviso "80%" causado por algo que ainda nem foi cobrado confundiria. O limite do mês é o mesmo do app (ajuste do mês vence o fixo).
- **Saldo negativo** usa a mesma conta do Início (`saldo_ate`, que já desconta faturas e assinaturas previstas). Como essa função depende de quem está logado, entra uma função de apoio no SQL (`saldo_do_usuario`), executável **só pelo robô**. Avisa uma vez por data de vencimento.
- **Resumo do mês** soma as mesmas saídas e entradas da lista de Transações (inclui depósitos em metas, como o "Saiu" do Início).
- **Cotações paradas** olha o registro `robo_execucoes` da rotina "frequente". Se o repositório for desligado por inatividade, o próprio robô de avisos também para: nesse caso o aviso não chega, e o roteiro já avisa disso.
- O robô passa a só olhar os avisos enviados nos **últimos 120 dias** (a tabela de enviados ia crescer para sempre; corrige um menor da revisão da etapa 15).

## 3. Fora desta etapa
Horário silencioso configurável, histórico de avisos na tela, outros canais.

## 4. Como será feito
1. `sql/12_avisos_etapa16.sql` (+ conferência): amplia o `check` dos tipos em `avisos_preferencias` para os 9 tipos; grants do robô (orçamentos, metas e funções que a visão usa); função `saldo_do_usuario(uid, limite)` só para `service_role`. Ele roda no SQL Editor.
2. `python/avisos/regras.py`: seis funções puras novas (+ pytest com datas fixas: virada de mês/ano, limite ajustado, meta no dia do prazo, parcela 1/1 ignorada, dia 1 e 2).
3. `python/avisos/banco.py` e `robo.py`: leituras novas (orçamentos, lançamentos do mês, metas, última execução do robô de cotações, saldo previsto) e a ligação com as regras.
4. App: `notificacoes-regras.js` e Perfil ganham os 6 tipos.
5. Conferência (testes + leitura do Perfil no navegador), roteiro `docs/testes/etapa-16.md`, revisão independente, publicação só após o "pode".
