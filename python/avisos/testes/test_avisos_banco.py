"""test_avisos_banco.py — o que o robô de avisos pede ao Supabase (com o "pedir" trocado por um de mentirinha)."""

from avisos.banco import BancoAvisos


def banco_falso(respostas=None):
    """Um BancoAvisos que não faz internet: guarda os pedidos e devolve a resposta combinada pelo começo do caminho."""
    banco = BancoAvisos("https://abc.supabase.co", "sb_secret_x")
    banco.pedidos = []

    def pedir(metodo, caminho, corpo=None, extra=None):
        banco.pedidos.append((metodo, caminho, corpo, extra))
        for comeco, resposta in (respostas or {}).items():
            if caminho.startswith(comeco):
                return resposta
        return []

    banco._pedir = pedir
    return banco


def test_anotar_enviado_ignora_duplicata_sem_precisar_de_update():
    banco = banco_falso()
    banco.anotar_enviado("u1", "vence3:c1:2026-12-01")
    metodo, caminho, corpo, extra = banco.pedidos[0]
    assert (metodo, caminho) == ("POST", "avisos_enviados")
    assert corpo == [{"user_id": "u1", "chave": "vence3:c1:2026-12-01"}]
    assert "ignore-duplicates" in extra["Prefer"]


def test_enviados_so_dos_ultimos_120_dias():
    banco = banco_falso({"avisos_enviados": [{"chave": "a"}, {"chave": "b"}]})
    assert banco.enviados("u1") == {"a", "b"}
    assert "enviado_em=gte." in banco.pedidos[0][1] and "user_id=eq.u1" in banco.pedidos[0][1]


def test_lancamentos_pede_so_da_pessoa_em_ordem_e_com_o_fuso_codificado():
    banco = banco_falso({"lancamentos": [{"id": "t1"}]})
    assert banco.lancamentos("2026-12-01T00:00:00-03:00", "2027-01-01T00:00:00-03:00", "u1", tipo="saida") == [{"id": "t1"}]
    caminho = banco.pedidos[0][1]
    assert "data_hora=gte.2026-12-01T00%3A00%3A00-03%3A00" in caminho
    assert "data_hora=lt.2027-01-01T00%3A00%3A00-03%3A00" in caminho
    assert "user_id=eq.u1" in caminho and "tipo=eq.saida" in caminho and "order=data_hora" in caminho


def test_lancamentos_le_todas_as_paginas_de_1000():
    paginas = [[{"id": i} for i in range(1000)], [{"id": 1000}, {"id": 1001}]]
    banco = BancoAvisos("https://abc.supabase.co", "sb_secret_x")
    pedidos = []

    def pedir(metodo, caminho, corpo=None, extra=None):
        pedidos.append(extra["Range"])
        return paginas[len(pedidos) - 1]

    banco._pedir = pedir
    assert len(banco.lancamentos("2026-12-01T00:00:00-03:00", "2027-01-01T00:00:00-03:00", "u1")) == 1002
    assert pedidos == ["0-999", "1000-1999"]   # sem isto, o Supabase entregaria só as primeiras 1000 linhas


def test_saldo_chama_a_funcao_do_robo_e_devolve_o_numero():
    banco = banco_falso({"rpc/saldo_do_usuario": -32000})
    assert banco.saldo("u1", "2026-12-18T00:00:00-03:00") == -32000
    metodo, caminho, corpo, _ = banco.pedidos[0]
    assert (metodo, caminho) == ("POST", "rpc/saldo_do_usuario")
    assert corpo == {"usuario": "u1", "ate": "2026-12-18T00:00:00-03:00"}


def test_metas_junta_o_dono_a_cada_linha_da_visao():
    banco = banco_falso({"metas?": [{"id": "m1", "user_id": "u1"}],
                         "metas_resumo": [{"id": "m1", "nome": "Viagem"}, {"id": "m2", "nome": "Sem dono"}]})
    assert banco.metas() == [{"id": "m1", "nome": "Viagem", "user_id": "u1"}]


def test_execucao_das_cotacoes_e_a_da_rotina_frequente():
    banco = banco_falso({"robo_execucoes": [{"rotina": "frequente", "fim": "2026-12-10T10:00:00+00:00"}]})
    assert banco.execucao_cotacoes()["fim"] == "2026-12-10T10:00:00+00:00"
    assert "rotina=eq.frequente" in banco.pedidos[0][1]
    assert banco_falso().execucao_cotacoes() is None
