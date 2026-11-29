# Como configurar o app

Passo a passo para você fazer uma vez só. As contas são suas: o Claude só orienta
e nunca digita suas senhas ou chaves.

## Parte 1 — Supabase (banco de dados e login)

O Supabase guarda seus dados na nuvem e cuida do login. O plano gratuito é suficiente.

1. **Crie o projeto.** Entre em <https://supabase.com>, faça login e clique em **New project**.
   - Nome: `financas` (ou o que preferir).
   - Senha do banco: gere uma forte e guarde no seu gerenciador de senhas
     (o app não usa essa senha, mas você pode precisar dela no futuro).
   - Região: **South America (São Paulo)**, a mais perto de você, para o app ficar mais rápido.
   - Espere uns 2 minutos até o projeto ficar pronto.

2. **Crie o seu usuário.** No menu da esquerda: **Authentication → Users → Add user → Create new user**.
   - Digite seu e-mail e a senha que você vai usar para entrar no app.
   - Marque **Auto Confirm User**, para não precisar confirmar por e-mail.

3. **Desligue novos cadastros**, para que ninguém mais consiga criar conta no seu app.
   Vá em **Authentication → Sign In / Providers** (em algumas versões, **Authentication → Settings**)
   e desligue **Allow new users to sign up**. Salve.

4. **Copie o endereço e a chave pública.** Vá em **Project Settings → API Keys** (ou **Data API**).
   - **Project URL**: algo como `https://abcdefgh.supabase.co`.
   - **Publishable key**: começa com `sb_publishable_…`. Se o painel mostrar só as chaves antigas,
     use a **anon public**.

5. **Cole os dois em `javascript/config.js`:**

   ```js
   export const SUPABASE_URL = 'https://abcdefgh.supabase.co';
   export const SUPABASE_CHAVE_PUBLICA = 'sb_publishable_...';
   ```

> ⚠️ **Nunca** cole a chave **secret** (`sb_secret_…`) nem a **service_role** neste arquivo.
> Ela dá acesso total ao banco, e este arquivo vai ficar público no site.
> A chave pública pode ficar visível: quem protege seus dados é o login.

6. **Teste no computador.** Abra o app em `http://localhost:8000` (o Claude deixa o servidor rodando)
   e entre com o e-mail e a senha do passo 2.

## Parte 2 — GitHub Pages (colocar o site no ar)

O GitHub guarda o código e, com o **GitHub Pages**, publica o site de graça com HTTPS.
O HTTPS é obrigatório para o celular aceitar instalar o app.

1. **Crie a conta** em <https://github.com>, se ainda não tiver.
2. **Crie o repositório:** botão **+** (canto superior direito) → **New repository**.
   - Repository name: `financas`.
   - Visibilidade: **Public**. O Pages gratuito só funciona em repositório público.
     Isso deixa público só o **código** e os documentos da pasta `docs/`. Seus dados financeiros
     ficam no Supabase, protegidos pelo login, e nunca vão para o GitHub.
   - **Não** marque "Add a README", ".gitignore" nem "license": o repositório precisa nascer vazio.
   - Clique em **Create repository** e copie o endereço que aparece, algo como
     `https://github.com/SEU-USUARIO/financas.git`.
3. **Envie o código.** Passe o endereço para o Claude. Com o seu "pode", ele roda:

   ```powershell
   git remote add origin https://github.com/SEU-USUARIO/financas.git
   git push -u origin main
   ```

   Na primeira vez, o Windows abre uma janela do **Git Credential Manager** para você
   entrar na sua conta do GitHub pelo navegador. Quem faz esse login é você.
4. **Ligue o Pages:** no repositório, **Settings → Pages**. Em *Build and deployment*,
   escolha **Deploy from a branch**, branch **main**, pasta **/ (root)**, e clique em **Save**.
   Em 1 a 2 minutos, o site fica no ar em `https://SEU-USUARIO.github.io/financas/`.

## Parte 3 — Instalar no Android

1. No celular, abra `https://SEU-USUARIO.github.io/financas/` no **Chrome**.
2. Toque no menu **⋮** → **Instalar app** (em alguns aparelhos, **Adicionar à tela inicial**).
3. O ícone laranja aparece na tela inicial. Abrindo por ele, o app ocupa a tela inteira,
   sem a barra do navegador.

No computador, é só abrir o mesmo endereço. Pelo Chrome ou pelo Edge, dá para instalar também,
pelo ícone de instalar na barra de endereço.
