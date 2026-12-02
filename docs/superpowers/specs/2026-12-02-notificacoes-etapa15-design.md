# Etapa 15 — Notificações: o envio de verdade + 3 primeiros avisos — design

Data: 2026-12-02 · Status: aguardando aprovação do Gustavo
Contexto: ele quer 9 avisos. Decidido com ele: notificação **nativa do app (Web Push)**; as regras ficam no **robô em Python** (testável com pytest); a entrega é dividida — **etapa 15** (esta: o envio + avisos 1–3) e **etapa 16** (avisos 4–9).

## 1. Intenção
Receber no Android, com o app fechado, avisos curtos e úteis sobre as próprias finanças, sem que nada passe por serviço de terceiros além do canal de push do próprio navegador (o conteúdo vai cifrado). Validar primeiro que a notificação chega de verdade no celular dele.

## 2. Objetivos / não-objetivos
Objetivos:
- Ativar as notificações no aparelho pelo Perfil (pede a permissão do Android) e ligar/desligar cada tipo.
- Robô diário (~8h de Brasília) decide e envia: **(1)** fatura vence em 3 dias e em 1 dia, com o que falta; **(2)** fatura fechou, com o valor final; **(3)** assinatura cobra amanhã, com nome e valor.
- Cada aviso sai **uma vez só**. Tocar na notificação abre o app na tela certa.
- Uma forma de testar o envio na hora (botão "Run workflow" com a rotina "teste").

Fora (etapa 16): avisos 4–9 (orçamento, saldo negativo, metas, última parcela, resumo do mês, cotação parada). Também fora: iPhone, horário silencioso configurável, histórico de avisos na tela, envio em tempo real.
Anti-objetivo: aviso repetido ou velho; vazar valores em log do GitHub (log do robô não imprime texto dos avisos nem chaves).

## 3. Como funciona
1. **App (Perfil → Notificações)**: botão "Ativar neste aparelho" → pede permissão → registra o aparelho no Push (chave pública VAPID no `config.js`) → grava a "assinatura" (endpoint e chaves) em `dispositivos_push`. Um liga/desliga por tipo (os 3 desta etapa; os outros entram na 16). Se a permissão for negada, mostra como liberar.
2. **Service worker (`sw.js`)**: evento `push` mostra a notificação (título, texto, ícone do app); `notificationclick` abre/foca o app na tela do aviso (faturas → Contas e cartões; assinatura → Transações).
3. **Banco** (`sql/11_notificacoes.sql`): `dispositivos_push`, `avisos_preferencias (tipo, ativo; sem linha = ligado)`, `avisos_enviados (chave única por aviso)`. RLS: o app lê/grava só o que é dele; o robô (`service_role`) ganha só os grants que usa, como no `07c`.
4. **Robô (`python/avisos/`, workflow `avisos.yml`, 11:00 UTC = 8h Brasília)**: lê faturas, assinaturas, aparelhos e preferências; as regras são funções puras (hoje em Brasília, fuso fixo −03:00) que devolvem os avisos do dia; o que já está em `avisos_enviados` é descartado; envia com `pywebpush`; grava em `avisos_enviados` só o que foi aceito pelo serviço de push; aparelho que responde 404/410 (desinstalado) é removido.
   - Fatura vence: dias até o vencimento = 3 ou 1 **e** falta pagar > 0. Chave `vence3|vence1:cartão:fatura`.
   - Fatura fechou: fechamento foi há 1 ou 2 dias (no próprio dia o total ainda pode mudar; tolera um dia de atraso do robô) e total > 0. Chave `fechou:cartão:fatura`.
   - Assinatura amanhã: ativa, ciclo seguinte ao último cobrado cai amanhã (dia do `inicio`, ajustado ao último dia do mês). Chave `assinatura:id:ciclo`.
5. **Chaves**: um par VAPID gerado por script (`python/gerar_vapid.py`); a pública vai para `config.js`, a privada para o Secret `VAPID_PRIVATE_KEY`. O contato exigido pelo protocolo é o endereço do site (não o e-mail dele).

## 4. Textos (exemplos, sentence case, sem "!")
- "Fatura Itaú Platinum vence em 3 dias" / "Faltam R$ 686,32. Vence dia 17."
- "Fatura Nubank Roxinho fechou" / "Valor final R$ 541,10. Vence dia 22."
- "Assinatura Claude cobra amanhã" / "R$ 116,00 no Itaú Platinum."

## 5. Abordagens consideradas
Canal: (A) Web Push nativo — **escolhido por ele**; (B) bot do Telegram/ntfy — mais simples mas passa por terceiro; (C) só painel no app. Onde ficam as regras: **robô em Python (escolhido)** vs função SQL única. Divisão da entrega: infra + 3 avisos primeiro (escolhida) vs tudo de uma vez.

## 6. Riscos e limites
- O GitHub pode atrasar o agendamento alguns minutos; e desliga workflows agendados de repositório sem atividade por 60 dias (o `cotacoes.yml` sofre do mesmo — o robô avisa quando parar? não; fica anotado no roteiro).
- No Android o app precisa estar instalado; Chrome/Edge com "economia de bateria" agressiva pode atrasar o push.
- `pywebpush` é a primeira dependência externa do robô (instalada no workflow, fixada em versão).

## 7. O que fica para o construtor
Estrutura interna de `python/avisos/`, nomes de funções, o texto exato dos avisos, estilo do bloco no Perfil.

## 8. Plano de trabalho (resumo)
1. SQL 11 + conferência (ele roda). 2. `regras.py` com pytest (3 avisos, dedupe, fusos, mês curto). 3. Banco/envio/robô + workflow + script VAPID. 4. App: Perfil + `notificacoes.js` + `sw.js` (push/click) + CASCA. 5. Conferência no navegador (permissão, registro, preferências) e no celular com o envio de teste. 6. Roteiro `docs/testes/etapa-15.md`; publicar só após o "pode".
