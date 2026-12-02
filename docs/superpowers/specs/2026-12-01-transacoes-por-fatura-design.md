# Transações — modo "Por fatura" para cartões — design curto

Data: 2026-12-01 · Status: aguardando aprovação do Gustavo
Parte de: etapa 3 (Transações) e etapa 4 (faturas). Mudança pequena, sem SQL: design curto, sem revisão de "construtor".

## 1. Intenção

Hoje a lista de Transações mostra cada lançamento no mês da **data dele**. O banco mostra os cartões por
**fatura**. Resultado (caso real, 2026-12-01): no mês de dezembro a lista mostra "Carro 9/12" (parcela de 27/12),
enquanto o banco, e a fatura aberta, mostram "Carro 8/12". O app está certo nos dois lugares, mas a lista
confunde. O Gustavo escolheu (B): um modo **"Por fatura"** nos cartões.

## 2. Como fica

Na linha de cima de Transações entra um seletor ao lado do mês, só se houver cartão de crédito cadastrado:

```
[ dez/2026 ] [ Por data ▾ ] [ Filtros ] [ Assinaturas ]          ← como é hoje (padrão)
[ dez/2026 ] [ Fatura · Itaú Platinum ▾ ] [ Filtros ] [ Assinaturas ]   ← modo "Por fatura"

┌ Fatura de dez 2026 · Aberta ────────────────┐
│ R$ 989,78            Fecha 11/12 · Vence 17/12 │
│ Pago R$ 0,00 · Falta R$ 989,78                  │
│ [ Abrir fatura › ]                              │
└─────────────────────────────────────────────────┘
 Qui, 27 nov
   Carro  8/12                      − R$ 572,16
 ...
```

- O seletor tem "Por data" (padrão) e uma opção **"Fatura · <cartão>"** para cada cartão.
- No modo "Por fatura", o campo de mês passa a significar o **mês da fatura**: dezembro = a fatura que fecha em
  dezembro. A lista mostra os itens dessa fatura daquele cartão (parcelas, assinaturas, compras e estornos),
  com os filtros de categoria e de tipo continuando a valer. Os filtros de **dia** e de **conta** ficam
  desligados (a conta já é o cartão).
- **Mês ao entrar no modo** (decisão do Claude): a fatura que o app já considera a "atual" daquele cartão (a
  aberta; senão a última fechada ou vencida), a mesma regra da tela da fatura. Cartão sem nenhuma fatura: o mês de hoje.
- **Resumo no topo**: total, pago e falta, fechamento, vencimento e a situação (Aberta, Fechada, Vencida, Futura,
  Paga). "Abrir fatura ›" abre a mesma tela da etapa 4 (de onde se paga). Fatura sem itens: "Nada nesta fatura."
- O modo escolhido vale enquanto o app está aberto (como os outros filtros). "Limpar filtros" volta para "Por data".
- Tocar num item continua abrindo a compra para editar (a parcela aparece com o aviso de sempre).

## 3. Fora desta etapa

- Mudar o modo padrão ou a regra de datas das parcelas (continua uma parcela por mês, na data da compra).
- Contas correntes (o modo é só para cartões).
- Marcar como paga as faturas antigas do Carro (é um passo dele, já explicado: "Já paga antes do app").

## 4. Como será conferido

- Teste puro da regra "qual mês abrir ao entrar no modo" (aberta, fechada/vencida, sem faturas).
- No navegador com o login dele (só leitura, sem criar dados): dezembro por fatura mostra **Carro 8/12**,
  Aliança 4/6, Seguro e Assinatura Claude, e o total bate com a tela da fatura; janeiro por fatura mostra Carro 9/12.
- Modo "Por data" continua exatamente como era; sem internet; 375 px sem rolagem lateral.
