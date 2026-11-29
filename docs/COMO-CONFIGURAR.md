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

<!-- Partes 2 (GitHub Pages) e 3 (instalar no Android) entram na Tarefa 5. -->
