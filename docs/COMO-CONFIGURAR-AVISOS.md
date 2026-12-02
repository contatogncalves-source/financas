# Como configurar as notificações (uma vez só)

Você precisa de 4 passos. Os passos 2 e 3 geram e guardam uma chave: **a chave privada nunca vai para o chat, para o código ou para um commit**.

## 1. Rodar o SQL
No SQL Editor do Supabase, rode `sql/11_notificacoes.sql` e depois `sql/11_notificacoes_conferencia.sql` (todas as 6 linhas OK).

## 2. Gerar o par de chaves (no seu computador, na pasta `python/`)
```powershell
pip install pywebpush==2.0.3
python gerar_vapid.py
```
O programa mostra duas linhas: a **PÚBLICA** e a **PRIVADA**.

## 3. Guardar as chaves
- **PRIVADA** → GitHub → repositório → Settings → Secrets and variables → Actions → **New repository secret** com o nome exato `VAPID_PRIVATE_KEY`.
- **PÚBLICA** → pode me mandar aqui no chat (ela é pública de propósito) para eu colocar em `javascript/config.js`.

## 4. Testar o envio
Depois que eu publicar: no app, **Perfil → Notificações → Ativar neste aparelho** e aceite a permissão. Depois, no GitHub → Actions → **Avisos** → **Run workflow** → rotina **teste**. A notificação "Notificações funcionando" deve chegar no celular em poucos segundos.
