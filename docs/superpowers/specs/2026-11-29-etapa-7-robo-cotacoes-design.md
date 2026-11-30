# Etapa 7 — Robô de cotações — design

Data: 2026-11-29 · Status: aguardando aprovação do Gustavo
Parte de: `docs/superpowers/specs/2026-11-29-app-financas-design.md` (seções 5 e 6.5, regra 9).

## 1. Intenção

O Gustavo quer que investir seja "escolher o ativo e a quantidade de cotas": o preço vem sozinho, puxado
por um robô, e o app calcula preço médio e valor atual. Por isso a ordem das etapas mudou (decisão dele,
2026-11-29): **primeiro o robô** (esta etapa), **depois** comprar/vender (etapa 8).

Esta etapa entrega: a lista dos ativos que ele acompanha, um robô em Python que busca os preços sozinho
algumas vezes por dia, e uma tela no app para ver os preços chegando.

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**
- Cadastrar os ativos acompanhados, de todos os tipos do escopo: ação nacional, FII, ação internacional,
  cripto, Tesouro Direto e fundo; e **CDB e LCI no estilo da caixinha** (pós-fixado, % do CDI), que não têm
  preço público: nesta etapa mostram a taxa ("100% do CDI = 14,65% a.a. hoje"); o valor em reais vem na etapa 8.
- Robô que grava o último preço de cada ativo, o CDI do dia e o dólar (PTAX).
- Tela "Investimentos" mostrando cada ativo com o preço, de onde veio e quando foi atualizado.

**Não objetivos (etapa 8)**
- Comprar, vender, quantidade, preço médio, valorização, valor da carteira.
- Mexer no saldo do Início (a mudança em `saldo_ate` vai junto com as compras, na etapa 8).
- Histórico de preços e gráficos de ativos.

**Antiobjetivos**
- Qualquer chave (brapi, Finnhub, chave secreta do Supabase) no app ou no repositório.
- Robô que para tudo quando uma fonte falha.
- Preço velho mostrado como se fosse de agora.

## 3. Decisões do Gustavo (2026-11-29)

- Comprar será só escolher o ativo e a quantidade; o preço vem do robô.
- Ordem: robô primeiro (etapa 7), compra e venda depois (etapa 8).
- Acompanhar todos os tipos do escopo inicial.
- Ele cria as contas grátis na **brapi.dev** e na **Finnhub** e coloca os tokens nos *Secrets* do GitHub.

## 4. Caminhos considerados

| Caminho | Prós | Contras |
|---|---|---|
| **1. Python no GitHub Actions gravando no Supabase** ✅ | Previsto no design geral; Python para estudar; grátis; chaves só nos Secrets | Agendamento do GitHub pode atrasar alguns minutos |
| 2. Edge Function do Supabase + agendamento | Tudo no Supabase | TypeScript (4ª linguagem), sem Python |
| 3. O app busca os preços direto | Sem robô | Exporia tokens; bloqueios de CORS dos sites |

## 5. Fontes (limites conferidos em 2026-11-29)

| Tipo | Fonte | Chave | Limite grátis |
|---|---|---|---|
| Ação nacional, FII | brapi.dev | token (Gustavo) | 15.000 pedidos/mês, 1 ativo por pedido, ~30 min de atraso |
| Ação internacional | Finnhub | chave (Gustavo) | ~60 pedidos/min, uso pessoal; preço em US$ |
| Cripto | CoinGecko (sem chave) | — | ~5 pedidos/min; 1 pedido traz todas as moedas; preço em R$ |
| Tesouro Direto | Tesouro Transparente (CSV oficial diário) | — | — |
| Fundo | CVM, informe diário (zip mensal) | — | cota com 1–2 dias de atraso |
| CDI, dólar PTAX | Banco Central (SGS / PTAX) | — | — |

## 6. Como funciona

**Ativos acompanhados** (tabela própria, por usuário, com RLS): tipo, código e um nome opcional.
O código de cada tipo (decisões do Claude):
- ação nacional / FII: o ticker (PETR4, HGLG11);
- ação internacional: o ticker dos EUA (AAPL);
- cripto: o símbolo (BTC, ETH);
- Tesouro Direto: **escolhido numa lista** dos títulos que o robô encontrou no arquivo oficial
  (ex.: "Tesouro IPCA+ 2035"), para não depender de digitar o nome exato;
- fundo: o CNPJ.

**Robô** (Python, `python/cotacoes/`, rodado pelo GitHub Actions):
- Lê os ativos de todos os usuários (só existe o Gustavo) com a chave secreta do Supabase, que fica nos Secrets.
- Duas rotinas (decisão do Claude, dentro dos limites):
  - **a cada 2 horas, todo dia**: brapi, Finnhub e CoinGecko (ações só mudam em dia útil, mas o custo é pequeno);
  - **uma vez por dia, à noite**: Tesouro, CVM, CDI e dólar (fontes diárias).
- Grava o último preço de cada ativo (sobrescreve), com a data e a hora da cotação e a fonte.
- Ação internacional: guarda o preço em US$; o app converte pelo dólar PTAX mais recente.
- **Uma fonte falhando não para as outras.** Se um código não for encontrado (ex.: ticker errado), o robô
  grava no ativo a frase "Código não encontrado na <fonte>", e o app mostra no lugar do preço.
- Também grava a lista de títulos do Tesouro disponíveis (para o app oferecer na escolha).
- Testes com `pytest`: as funções que leem a resposta de cada fonte recebem exemplos fixos de resposta
  (sem internet) e devolvem os preços; o envio ao Supabase fica separado.

**Preços com muitas casas** (decisão do Claude): cota de fundo (ex.: 1,23456789) e cripto não cabem em
centavos inteiros. O preço por unidade é guardado como número decimal com 8 casas (`numeric`), em reais
(ou dólares, para ação internacional). Valores de dinheiro (saldos, compras) continuam em centavos.
Na etapa 8, valor = quantidade × preço é arredondado para centavos.

## 7. Tela "Investimentos" (nesta etapa)

- Título "Investimentos" e o botão principal **"+ Acompanhar ativo"** (laranja).
- No topo, uma faixa com o **CDI** do dia (% ao ano) e o **dólar** (PTAX), com a data.
- Lista **agrupada por tipo**. Cada ativo mostra: código, nome, preço (R$; ação internacional mostra
  US$ e o valor em R$), a etiqueta **COTAÇÃO** e "atualizado às 14:30 de 29/11".
  - Ainda sem preço (o robô não rodou desde o cadastro): "Aguardando o robô".
  - Preço velho (mais de 3 dias sem atualizar, para dar conta de feriados — decisão do Claude): a hora
    aparece com o aviso "desatualizado".
  - Erro do robô: a frase dele no lugar do preço.
- **+ Acompanhar ativo**: tipo (os 6 com preço) e código, com um exemplo por tipo; Tesouro mostra a lista;
  nome opcional. Não deixa cadastrar o mesmo ativo duas vezes.
- Tocar num ativo: editar o nome ou **excluir** (nesta etapa, excluir é livre; na etapa 8 será bloqueado se
  houver compras).
- Sem internet: mensagem de conexão e "Tentar de novo".
- O app **não** chama nenhuma fonte de preço: só lê do Supabase.

## 8. Restrições

- Sem build no app; Python com o mínimo de bibliotecas (preferência pela biblioteca padrão; `requests` ou
  `pytest` só se fizer falta). Comentários de estudo em português em todo arquivo, Python incluído.
- Tabelas novas com RLS e grants explícitos; o robô grava pela chave secreta (que ignora o RLS) só nas
  tabelas de preço; o app só lê os preços.
- Chaves só nos Secrets do GitHub. O Gustavo cria as contas e cadastra os Secrets; o Claude guia e nunca
  vê nem digita chaves.
- Arquivo novo `sql/07_cotacoes.sql` + conferência que chama o que criar.
- Rodar o robô também à mão (botão "Run workflow" do GitHub), para testar sem esperar o horário.

## 9. Decisões do Claude depois da revisão do design

1. **Repositório público** (conferido): o GitHub Actions é grátis e sem limite de minutos. Os nomes de
   tabelas ficarem visíveis no código não é problema: quem protege os dados é o RLS, e as chaves ficam nos Secrets.
2. **Tabelas separadas**: preços dos ativos (último preço por ativo); indicadores (CDI e dólar, um valor por
   dia, guardando o histórico — o CDI diário será usado na etapa 8 para estimar CDB e LCI); títulos do
   Tesouro disponíveis (a lista que o app oferece). As três são só leitura para o app.
3. **Fonte que não responde** (ex.: o GitHub bloqueado pelo site do Tesouro ou da CVM, ou um arquivo que
   mudou de formato): o robô grava o erro nos ativos daquela fonte e segue com as outras. Quem constrói
   escolhe a URL e o formato exatos de cada fonte oficial.
4. **Cota do fundo**: o CNPJ digitado é procurado como o CNPJ da classe do fundo (o que aparece no extrato
   da corretora) e, se não achar, como o CNPJ do fundo; vale a linha da data mais recente. Se o CNPJ tiver
   mais de uma classe ou subclasse, o robô grava o erro "Este CNPJ tem mais de uma classe; use o CNPJ da
   classe que aparece no seu extrato" em vez de escolher uma sozinho.
5. **Quando um preço é "desatualizado"** (considerando feriados e o atraso de cada fonte): ações, FIIs e
   ações internacionais depois de 4 dias; cripto depois de 1 dia; Tesouro depois de 4 dias; fundos depois de
   6 dias.
6. **Se o robô inteiro parar** (ex.: token vencido): o GitHub manda e-mail ao Gustavo quando uma execução
   falha. Além disso, o robô grava a hora da última execução e o app mostra no topo "O robô não roda desde
   <data>" quando isso passar de 1 dia. Isso também avisa se o GitHub desligar o agendamento por falta de
   atividade no repositório (ele faz isso depois de 60 dias sem commits; reativar é um clique em "Enable workflow").
7. A pasta `.github/workflows/` e a configuração de testes Python são novas nesta etapa.

## 10. CDB e LCI estilo caixinha (decisão do Gustavo, 2026-11-29: opção A)

- Tipo novo `cdb` ("CDB e LCI"): o Gustavo dá um nome (ex.: "Caixinha Nubank") e a taxa em **% do CDI**
  (ex.: 100 ou 110). Prefixado e IPCA+ ficam de fora por enquanto.
- O robô não busca nada para eles; a tela mostra "100% do CDI · 14,65% a.a. hoje", usando o CDI mais recente.
- CDI ao ano = ((1 + CDI do dia ÷ 100 × % do CDI ÷ 100) ^ 252 − 1) × 100 (252 dias úteis): a % do CDI vale
  sobre o CDI de cada dia, como os bancos calculam (110% de 0,050788%/dia dá 15,11% a.a., e não 1,1 × 13,65%).
- A taxa pode ser editada depois (o nome também). O valor em reais e o rendimento dia a dia entram na etapa 8.
- Taxa aceita de 1% a 1000% do CDI, com até 2 casas.

## 11. Fica a critério de quem constrói

Nomes das tabelas e colunas; formato exato dos pedidos a cada fonte; como o robô acha o título do Tesouro
e a cota do fundo dentro dos arquivos; os horários exatos das rotinas (dentro do que está acima); o desenho
fino da tela, validado no mockup `docs/mockups/etapa-7.html` antes do código.
