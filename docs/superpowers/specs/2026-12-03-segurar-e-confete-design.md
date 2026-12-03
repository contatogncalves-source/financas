# Etapa 20 — Segurar para excluir e confete ao concluir meta — design curto

Data: 2026-12-03 · Status: aprovado pelo Gustavo ("Aprovado, nativo, em Transações e assinaturas"; mockup interativo visto)

## O que entra
1. **Segurar para excluir** em Transações (excluir transação) e **segurar para desativar** em Assinaturas, no lugar da caixa `confirm()` do navegador. O botão enche por ~1,1 s; soltar antes cancela.
2. **Confete** (branco, cinza e um toque de verde, ~2 s) quando um aporte conclui uma meta, na tela de Metas.

## Decisões minhas
- Confete só em Metas e só na hora em que o aporte conclui a meta (compara antes e depois); não repete ao abrir a tela.
- Acessibilidade: teclado segura Enter/Espaço; leitor de tela (clique sem segurar) cai no `confirm()` de antes; "reduzir movimento" desliga o confete (o aviso em texto, para leitor de tela, fica).
- Fora desta etapa: outras exclusões (contas, metas, pagamentos, movimentos de carteira, ativos) continuam com `confirm()`; podem receber o mesmo botão depois.
- Código escrito do zero a partir da ideia (referências MicroKit e React Bits), sem colar código de terceiros.

## Como
`javascript/segurar.js` e `javascript/confete.js` (contas puras testadas), ligação em `transacoes.js`, `assinaturas.js` e `metas.js`, CSS no fim de `estilo.css`, `sw.js` v14. Sem SQL.
