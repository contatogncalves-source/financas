"""test_avisos_banco.py — anotar o aviso enviado só precisa de INSERT (e ignora chave repetida)."""

from avisos.banco import BancoAvisos


def test_anotar_enviado_ignora_duplicata_sem_precisar_de_update():
    pedidos = []
    banco = BancoAvisos("https://abc.supabase.co", "sb_secret_x")
    banco._pedir = lambda metodo, caminho, corpo=None, extra=None: pedidos.append((metodo, caminho, corpo, extra))
    banco.anotar_enviado("u1", "vence3:c1:2026-12-01")
    metodo, caminho, corpo, extra = pedidos[0]
    assert (metodo, caminho) == ("POST", "avisos_enviados")
    assert corpo == [{"user_id": "u1", "chave": "vence3:c1:2026-12-01"}]
    assert "ignore-duplicates" in extra["Prefer"]
