# Roteiro de teste — Etapa 7 (robô de cotações)

Endereço: <https://contatogncalves-source.github.io/financas/>

Marque `[x]` em cada item que funcionou. Se algum falhar, anote o que aconteceu (um print ajuda).

## Configurar (uma vez)

- [ ] Seguir `docs/COMO-CONFIGURAR-ROBO.md`: contas na brapi e na Finnhub, e os 4 Secrets no GitHub.
- [ ] GitHub → Actions → Cotações → **Run workflow** com `diaria`: fica verde.
- [ ] De novo com `frequente`: fica verde.

## No celular

- [ ] Fechar e abrir o app: Investimentos mostra a faixa com o **CDI** e o **dólar** (não mais "Em breve").
- [ ] **+ Ativo** → cadastrar um ativo real de cada tipo que você tem (ação, FII, ação dos EUA, cripto,
      Tesouro escolhido na lista, fundo pelo CNPJ do extrato, e a caixinha como **CDB/LCI** com a % do CDI).
- [ ] Rodar o workflow `frequente` e depois o `diaria` (ou esperar o horário): cada ativo ganha preço,
      a etiqueta COTAÇÃO e "atualizado às …".
- [ ] Comparar 2 preços com o app da corretora (ações têm uns 30 minutos de atraso; fundos, 1–2 dias).
- [ ] A ação dos EUA mostra o preço em US$ e o valor em R$.
- [ ] A caixinha mostra "100% do CDI" e a taxa ao ano de hoje.
- [ ] Cadastrar um código errado de propósito (ex.: ação "XYZ99"): depois do robô, aparece
      "Código não encontrado na brapi". Depois, excluir esse ativo.
- [ ] Tocar num ativo: dá para mudar o nome (ou a % do CDI da caixinha) e excluir.
- [ ] Modo avião e abrir Investimentos: aparece a mensagem de conexão com "Tentar de novo".

## No computador

- [ ] Os mesmos ativos e preços, em duas colunas.

Resultado: ______ de 14 itens OK.
