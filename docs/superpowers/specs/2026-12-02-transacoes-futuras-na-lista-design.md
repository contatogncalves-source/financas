# Transações — sem modo "Por fatura"; assinaturas futuras na lista — design curto (com o plano)

Data: 2026-12-02 · Status: aguardando aprovação do Gustavo
Parte de: etapa 3 (Transações), etapa 10 (modo "Por fatura") e etapa 11 (popup de Filtros).

## 1. Intenção

Pedido do Gustavo: "Deixe sem a aba de faturas ali, e mostre as assinaturas na página inicial de transações".
Interpretação:

1. Sai o seletor **Mostrar (Por data / Fatura · cartão)** do popup de Filtros, e com ele o modo "Por fatura".
   As faturas continuam em **Contas e cartões → Fatura ›** e na tela **Início**.
2. As **assinaturas que ainda vão ser cobradas** aparecem na própria lista de Transações, com a etiqueta
   **"Futura"**, no dia em que serão cobradas (resolve também "a assinatura não aparece em dezembro":
   a cobrança real só nasce no dia dela).

## 2. Como fica

```
Transações                                        [ + Nova ]
[ dezembro de 2026 ]  [ Filtros ]  [ Futuras ]
Sex, 18 dez
  Assinatura Claude   [Assinatura] [Futura]      − R$ 100,00   (apagada)
Hoje
  Aliança 4/6 ...
```

- Item futuro: mesmo desenho dos outros, esmaecido, com a etiqueta "Futura". Tocar nele abre a janela de
  assinaturas (onde se muda valor/dia ou se desativa). **Não** entra em totais nem em saldo.
- Respeita os filtros: mês, dia, conta/cartão, categoria e tipo (some em "Só entradas").
- Vale para o mês escolhido, inclusive meses futuros (ex.: janeiro mostra a próxima cobrança).
- O botão **Futuras** continua (abre o gerenciador de assinaturas).
- Regra da data da cobrança: mesmo dia de `inicio`, ajustado ao último dia do mês quando não existe
  (31 → 30/04, 28/02), mesma hora; só se a assinatura está ativa, o ciclo é depois do último já cobrado
  e a data ainda não passou.

## 3. Fora desta etapa

Sem SQL. Cobrança real continua igual (`cobrar_assinaturas`). Sem mexer em Início nem em faturas.

## 4. Como será feito

1. `javascript/assinaturas-regras.js` (novo, função pura, TDD): `cobrancasDoMes(assinaturas, mes, agoraIso)`.
   Testes: mês normal, dia 31 em abril e fevereiro, ciclo já cobrado, inativa, antes do início,
   já passou, mês distante.
2. `transacoes.js`: buscar assinaturas ativas em `carregar()`, gerar as futuras, aplicar filtros, juntar
   com os itens reais por data (mais novo primeiro), desenhar com a etiqueta "Futura" e classe `.futura`.
3. Remover código morto do modo "Por fatura" (`filtro.fatura`, `carregarPorFatura`, `resumoDaFatura`,
   `mesDaFaturaAtual` e seus testes, 4º parâmetro de `abrirFatura`).
4. `css/estilo.css` (`.item.futura`), `sw.js` (novo arquivo na CASCA → `v10`).
5. Conferência no navegador só lendo, com o login dele; roteiro `docs/testes/etapa-12.md`
   (e ajuste dos roteiros 10 e 11); publicação só após o "pode" dele.
