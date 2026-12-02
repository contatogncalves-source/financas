# Etapa 17 — Novo visual no estilo Polar — design curto

Data: 2026-12-02 · Status: aprovado pelo Gustavo ("Aprovado, nativo", depois de ver o mockup de Início e Transações)

## Intenção
O Gustavo quis o app inteiro no estilo do Polar (polar.sh). O catálogo do getdesign.md não tem o Polar (a página era um pedido de análise sob encomenda), então o estilo foi lido **do CSS real de polar.sh** com o navegador do app.

## O que foi lido do Polar
Fundo `#090909`; cartões `#111111` e `#181818`; contornos `#212121`; texto branco, cinzas `#858585` e `#757575`; botão principal pílula branca com texto preto, secundário em pílula só com contorno; cantos de 12 a 16 px; fonte PP Neue Montreal (paga), corpo em peso 450, títulos em 400, letras levemente espaçadas; sem cor de destaque.

## Decisões minhas (o Gustavo viu e aprovou)
- Fonte **Inter** no lugar da PP Neue Montreal (paga e não embutível), pesos 450 e 550.
- Só escuro (como o site do Polar); some o laranja; o tema creme antigo sai.
- Cores com significado, que o Polar não tem: verde `#3ecf8e` (entrada), âmbar `#e0a030` (atenção), vermelho `#f0605a` (estourou/erro).
- Assinatura futura: contorno tracejado, sem opacidade (para manter o contraste).

## Como foi feito
Só aparência: valores das variáveis em `css/estilo.css` (os nomes antigos ficaram, com comentário), pesos de fonte, raios, cores de estado, cores do gráfico em `inicio.js`, `theme-color` em `index.html` e no `manifest`, fonte Inter variável no link do Google Fonts. Nenhuma regra, dado ou SQL mudou.

## Conferência
Todas as telas e janelas no navegador (celular e computador); auditoria automática de contraste nos textos de todas as telas: 134 textos, nenhum abaixo de 4,5:1 (3:1 para texto grande). Itens desativados/apagados ficam fora do critério por serem inativos.

## Fora desta etapa
Versão clara; ícones e logo novos; animações.
