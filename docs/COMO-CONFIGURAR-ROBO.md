# Como configurar o robô de cotações

O robô roda no GitHub Actions e precisa de 5 "Secrets" (chaves guardadas no GitHub, que ninguém vê
depois de salvar). Você cria as contas e cola as chaves; o Claude nunca vê nem digita nenhuma delas.

## 1. Conta na brapi.dev (ações e FIIs)

1. Abra <https://brapi.dev> e crie uma conta grátis.
2. No painel (Dashboard), copie o **token**.
3. Guarde para o passo 4 com o nome `BRAPI_TOKEN`.

## 2. Conta na Finnhub (ações dos EUA)

1. Abra <https://finnhub.io> e crie uma conta grátis.
2. No painel, copie a **API key**.
3. Guarde para o passo 4 com o nome `FINNHUB_TOKEN`.

## 2b. Conta na bolsai (Tesouro Direto)

O site oficial do Tesouro recusa conexões de fora do Brasil, e o GitHub roda nos EUA. Por isso os
preços do Tesouro vêm da bolsai (plano grátis: 200 pedidos por dia; o robô usa 1).

1. Abra <https://usebolsai.com>, entre com a conta Google e vá ao painel (Dashboard).
2. Crie uma chave de API e copie.
3. Guarde para o passo 4 com o nome `BOLSAI_TOKEN`.

## 3. Chave secreta do Supabase

1. No Supabase: Project Settings → API Keys.
2. Copie a chave **secreta** ("secret key", começa com `sb_secret_`; ou, se só houver as antigas,
   a `service_role`). **Não é** a chave publicável que está no `javascript/config.js`.
3. Copie também a **Project URL** (ex.: `https://xxxx.supabase.co`).
4. Essa chave passa por cima do RLS: ela só pode ficar nos Secrets do GitHub, nunca no código.

## 4. Cadastrar os 4 Secrets no GitHub

No repositório `financas`: **Settings → Secrets and variables → Actions → New repository secret**,
uma vez para cada (são 5):

| Name | Value |
|---|---|
| `SUPABASE_URL` | a Project URL do Supabase |
| `SUPABASE_SECRET_KEY` | a chave secreta do Supabase |
| `BRAPI_TOKEN` | o token da brapi |
| `FINNHUB_TOKEN` | a API key da Finnhub |
| `BOLSAI_TOKEN` | a chave da bolsai |

## 5. Primeira execução (depois que a etapa 7 for publicada)

1. No repositório: **Actions → Cotações → Run workflow**, escolha `diaria` e clique em **Run workflow**.
2. Espere ficar verde (1–2 minutos). Repita com `frequente`.
3. Abra o app em Investimentos: o CDI e o dólar aparecem no topo, e os ativos ganham preço.

Se ficar vermelho, o GitHub mostra o motivo em cada passo (o robô nunca imprime as chaves).
O GitHub também manda e-mail quando uma execução agendada falha.

## Se o robô parar

- O app mostra "O robô não roda desde <data>".
- Em Actions → Cotações, veja a última execução. Se o GitHub tiver desligado o agendamento (ele faz isso
  depois de 60 dias sem nenhum commit no repositório), aparece o botão **Enable workflow**: um clique religa.
- Token vencido ou trocado: atualize o Secret com o mesmo nome (Update secret).
