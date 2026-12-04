# Etapa 29 — roteiro: faixa de cotações que rola (tópico 8)

Só aparência: nenhuma regra, dado ou SQL mudou. Feche e abra o app (versão v24).

No topo de **Investimentos** aparece uma faixa que rola devagar com o **código e o preço** de cada ativo. Uma seta **▲ verde** ou **▼ vermelha** aparece se o preço mudou desde a última vez que você abriu a tela (a mesma regra do piscar). Só ativos com preço entram (CDB, ativos com erro ou sem preço ficam de fora), e só aparece com **3 ou mais** ativos.

- [ ] Abra **Investimentos** com 3 ou mais ativos com preço: a faixa aparece acima da lista e **rola sozinha**, sem pulo quando recomeça.
- [ ] **Encoste o dedo** (ou passe o mouse) na faixa: ela **para**. Solte: volta a rolar.
- [ ] As setas: depois de rodar o robô (Actions → Cotações → frequente) e reabrir a tela, os ativos que mudaram mostram ▲ ou ▼. Os que não mudaram, nada.
- [ ] Com menos de 3 ativos com preço, a faixa **não aparece**.
- [ ] Tocar na faixa não abre nada; tocar na lista abaixo abre o detalhe como antes.
- [ ] Com **"remover animações"** ligado, a faixa fica parada e dá para arrastar para o lado.
