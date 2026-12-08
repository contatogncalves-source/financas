# Roteiro de teste — Etapa 64 (minigráficos na carteira)

Endereço: <https://contatogncalves-source.github.io/financas/>

Cada ação e FII de **Investimentos** ganha uma linha dos últimos ~30 dias entre o nome e o preço. Tem SQL novo e o robô muda.

## Antes de testar (nesta ordem)

- [ ] No Supabase → SQL Editor, rodar `sql/17_historico_precos.sql`. As **três** linhas do fim precisam dizer **OK** (a do robô é a que faltava na primeira versão; pode rodar de novo sem problema).
- [ ] No GitHub → Actions → **cotações** (rotina frequente) → **Run workflow**. Esperar terminar com ✓ verde.
      (O robô busca o histórico no Yahoo e grava um preço por dia. Depois disso ele repete sozinho a cada 2 horas.)

## No app

- [ ] Abrir **Investimentos** (se a versão antiga aparecer, feche e abra o app uma vez).
- [ ] Cada **ação e FII** mostra uma linha pequena entre o nome e o preço, que se desenha ao abrir.
- [ ] A linha é **verde** se o preço terminou acima do começo do período e **vermelha** se terminou abaixo.
- [ ] **CDB, Tesouro, fundos, cripto e ações dos EUA não têm linha** (por enquanto só B3).
- [ ] Ativo com erro de preço ou sem histórico fica como antes, sem linha e sem quebrar a lista.
- [ ] Tocar no ativo continua abrindo o detalhe normalmente.
- [ ] No celular a linha fica um pouco mais curta e o preço não é cortado.
