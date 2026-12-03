# Etapa 19 — Interruptores e contagem animada — design curto

Data: 2026-12-03 · Status: aprovado pelo Gustavo ("Aprovado, nativo e sem o anel, contagem e interruptores pode incluir")
Origem: referências de uiverse.io e microkit.co (licença MIT, entrega em CSS); mockup interativo aprovado.

## O que entra
1. **Interruptores** nas notificações do Perfil, no lugar dos checkboxes comuns. O `<input type="checkbox">` real continua (teclado e leitor de tela); só o desenho muda (`appearance: none`).
2. **Contagem animada** nos números do Início (Saldo hoje, Saldo em, Entrou, Saiu, Resultado, Saldo no fim do mês): sobe do valor anterior (ou zero) até o valor final em ~900 ms com frenagem.

## Fora (decidido por ele)
Anéis de progresso em Metas/Orçamento (ficam as barras de hoje). Contagem em outras telas.

## Decisões minhas
- A contagem só roda no Início (escolha mais conservadora); em troca de mês parte do valor anterior.
- Quem usa "reduzir movimento" vê o valor direto e os interruptores sem deslizar.
- Código escrito do zero a partir da ideia (sem colar código de terceiros).

## Como
`javascript/contagem.js` (conta pura `valorDaContagem` testada + `animarNumero`), ligação em `inicio.js`, CSS dos interruptores em `estilo.css`, `sw.js` v13. Sem SQL.
