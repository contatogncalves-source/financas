# Etapa 40 — roteiro: abas do Perfil e ícones de categoria

**Antes de abrir o app (uma vez só):** no Supabase → SQL Editor, cole o conteúdo de `sql/14_categoria_icones.sql` e clique **Run**. Depois cole `sql/14_categoria_icones_conferencia.sql` e **Run**: todas as linhas precisam dizer **OK**.

Depois feche e abra o app (versão v38).

**Perfil com abas**
- [ ] Em **Perfil**, abaixo de Nome e E-mail, aparecem as abas **Notificações** e **Categorias**; a pílula desliza de uma para a outra.
- [ ] Na aba **Notificações** está tudo o que antes ficava solto na página (ativar/desativar neste aparelho e as opções de avisos). Ligar e desligar um aviso continua salvando.
- [ ] O botão **Sair da conta** continua no final, nas duas abas.

**Ícones de categoria**
- [ ] Na aba **Categorias** aparecem as categorias que você já usou, com as iniciais (AL, CA…).
- [ ] Toque numa categoria: abre a grade de 18 ícones. Escolha um: a categoria passa a mostrar o ícone e o botão vira "Trocar".
- [ ] Vá em **Transações**: as compras dessa categoria mostram o ícone no lugar das letras, com o selo do banco no canto como antes. O mesmo vale nas compras da **fatura** e nas **assinaturas**.
- [ ] Categorias sem ícone continuam com as iniciais.
- [ ] Toque em "Sem ícone (usar iniciais)": volta às letras.
- [ ] A escolha vale também no outro aparelho (celular e computador).
- [ ] Mercado e mercado (maiúscula/minúscula) usam o mesmo ícone.
