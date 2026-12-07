# Roteiro de teste — etapa 55 (meta ligada a um CDB)

ANTES: rode o `sql/15_meta_investimento.sql` no Supabase (SQL Editor → colar → Run). As 3 linhas finais têm de dizer OK.
Depois feche e reabra o app (cache v53).

1. Metas → abra uma meta → Editar: aparece "Investimento ligado" com "Nenhum" e os seus CDBs. Escolha um CDB e salve.
2. No cartão da meta aparece o selo "CDB …" e a barra ganha uma faixa verde (o que está no CDB) depois da escura (o guardado à mão).
3. O "de R$ …" do cartão e o "Guardado" da meta aberta já incluem o valor do CDB; "Falta" e "Por mês" diminuem. Embaixo da barra: "À mão … · no CDB …".
4. Em Investimentos, o valor do CDB sobe com o tempo; ao reabrir Metas, a meta acompanha.
5. "Tirar" só considera o guardado à mão (o CDB não some da meta).
6. Se o CDB sozinho cobre a meta, ela aparece Concluída ("Concluída pelo CDB"), sem confete.
7. Outra meta não deixa escolher o mesmo CDB (ele não aparece na lista). Escolha "Nenhum" para desligar.
