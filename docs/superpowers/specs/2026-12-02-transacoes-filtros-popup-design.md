# Transações — popup de "Filtros" e botão "Futuras" — design curto (com o plano)

Data: 2026-12-02 · Status: aguardando aprovação do Gustavo
Parte de: etapa 3 (Transações) e etapa 10 (modo "Por fatura"). Mudança só de layout: sem SQL, sem regra nova.

## 1. Intenção

A tela de Transações tem muitos controles soltos (modo, conta, categoria, tipo, dia, limpar). O Gustavo pediu
(2026-12-02): um botão **Filtros** com todos eles dentro de um popup, e as assinaturas continuando na tela
principal, mas com o nome **"Futuras"**. Respostas dele: "Futuras" só renomeia o botão; o mês fica fora do popup.

## 2. Como fica

```
Transações                                        [ + Nova ]
[ dezembro de 2026 ]  [ Filtros (2) ]  [ Futuras ]
 ... lista (ou o resumo da fatura + a lista) ...
```

Popup "Filtros" (folha que sobe no celular, janela no centro no computador, como os outros formulários):

```
Filtros
Mostrar        [ Por data ▾ ]        ← "Fatura · <cartão>" só se houver cartão
Conta          [ Todas as contas ▾ ] ← desligado no modo "Por fatura"
Categoria      [ Todas as categorias ▾ ]
Tipo           [ Entradas e saídas ▾ ]
Dia            [ dd/mm/aaaa ]        ← desligado no modo "Por fatura"
[ Limpar filtros ]            [ Pronto ]
```

- Os filtros valem **na hora**, como hoje (a lista muda por trás do popup). "Pronto" só fecha; tocar fora ou
  apertar Esc também fecha.
- O botão mostra quantos filtros estão ligados ("Filtros (2)"), contando agora também o modo "Por fatura".
  Sem nenhum ligado, fica só "Filtros".
- O **mês** continua na linha principal, ao lado do botão (no modo "Por fatura" ele navega as faturas).
- **"Futuras"** é o antigo botão "Assinaturas": fica na linha principal, fora do popup, e abre a mesma
  janela de hoje (a janela continua se chamando "Assinaturas" por dentro: valor, dia da cobrança, desativar).
- O botão "Filtros" aparece também no computador (hoje some e os filtros ficam soltos numa linha).

## 3. Fora desta etapa

- Qualquer mudança no que "Futuras" mostra (decisão: só renomear). Se quiser depois uma lista das próximas
  cobranças, é outro pedido.
- A tela Início e as regras de filtro (mesmas de antes).

## 4. Como será feito

1. `javascript/transacoes.js`, função `desenharFiltros`: a linha principal passa a ter o campo do mês, o botão
   "Filtros" e o botão "Futuras". Os campos de modo, conta, categoria, tipo e dia, e "Limpar filtros", vão
   para um `<dialog class="folha">` com o botão "Pronto". O popup é recriado a cada desenho da tela (o antigo
   é removido), para não duplicar. A contagem do botão passa a incluir `filtro.fatura`.
2. `css/estilo.css`: sai o painel antigo (`.filtros-extra` e a regra que escondia o botão no computador);
   entram os poucos estilos do popup (uma linha por filtro, com o rótulo em cima).
3. Conferência no navegador, só lendo, com o login dele: botão na tela larga e no celular; o popup abre e
   fecha (Pronto, fora, Esc); cada filtro funciona e a contagem acompanha; "Limpar filtros" zera e fecha o
   modo "Por fatura"; no modo "Por fatura" conta e dia aparecem desligados; "Futuras" abre as assinaturas;
   o mês fora do popup continua mudando a lista; 375 px sem rolagem lateral.
4. Roteiro curto `docs/testes/etapa-11.md`; publicação só depois do "pode" dele.
