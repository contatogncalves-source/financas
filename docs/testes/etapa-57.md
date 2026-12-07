# Roteiro de teste — etapa 57 (excluir assinatura desativada)

ANTES: rode o `sql/16_excluir_assinatura.sql` no Supabase (SQL Editor → colar → Run). A linha final tem de dizer OK.
Depois feche e reabra o app (cache v55).

1. Transações → Assinaturas → na seção "Desativadas", cada assinatura tem o botão "Segure para excluir".
2. Segure por 1 segundo: a assinatura some da lista.
3. As cobranças que ela já lançou continuam em Transações (e na fatura), agora como transações comuns.
4. Soltar antes de 1 segundo não exclui nada.
5. Assinaturas ativas não têm o botão (primeiro é preciso desativar).
