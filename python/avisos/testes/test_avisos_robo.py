"""test_avisos_robo.py — o fluxo do robô de avisos com um banco e um envio de mentirinha.

Por quê: o que importa aqui é a ORDEM (só anotar "enviado" depois que o serviço de push aceitou),
não repetir aviso, respeitar o liga/desliga e limpar aparelho que não existe mais.
"""

from datetime import date, datetime, timedelta, timezone

from avisos.robo import rodar


class BancoFalso:
    def __init__(self, enviados=(), desligados=()):
        self.anotados, self.apagados = [], []
        self._enviados, self._desligados = set(enviados), set(desligados)

    def dispositivos(self):
        return [{"id": "d1", "user_id": "u1", "endpoint": "https://p/1", "p256dh": "x", "auth": "y"},
                {"id": "d2", "user_id": "u1", "endpoint": "https://p/2", "p256dh": "x", "auth": "y"}]

    def contas(self):
        return [{"id": "c1", "user_id": "u1", "descricao": "Itaú Platinum", "tipo": "credito"}]

    def faturas(self):
        return [{"cartao_id": "c1", "fatura": "2026-12-01", "total": 68632, "pago": 0,
                 "fechamento": "2026-12-11", "vencimento": "2026-12-17"}]

    def assinaturas(self):
        return []

    # --- avisos da etapa 16 (por padrão, nada para avisar) ---
    orcamentos_ = ()
    metas_ = ()
    execucao = None
    saldo_ = 1_000_000
    lanc_por_inicio = {}   # início do intervalo ('2026-12-01T00:00:00-03:00') → linhas devolvidas

    def orcamentos(self):
        return list(self.orcamentos_)

    def metas(self):
        return list(self.metas_)

    def execucao_cotacoes(self):
        return self.execucao

    def lancamentos(self, inicio, fim, user_id, tipo=None):
        return [x for x in self.lanc_por_inicio.get(inicio, []) if x["user_id"] == user_id]

    def saldo(self, user_id, ate):
        self.saldo_pedidos = getattr(self, "saldo_pedidos", []) + [(user_id, ate)]
        return self.saldo_

    def desligados(self, user_id):
        return self._desligados

    def enviados(self, user_id):
        return self._enviados

    def anotar_enviado(self, user_id, chave):
        self.anotados.append((user_id, chave))

    def apagar_dispositivo(self, id_):
        self.apagados.append(id_)


def test_envia_para_todos_os_aparelhos_e_anota_uma_vez():
    banco, mandados = BancoFalso(), []
    rodar(banco, lambda d, a: mandados.append((d["id"], a["chave"])) or "ok", date(2026, 12, 14))
    assert mandados == [("d1", "vence3:c1:2026-12-01"), ("d2", "vence3:c1:2026-12-01")]
    assert banco.anotados == [("u1", "vence3:c1:2026-12-01")]


def test_nao_repete_o_que_ja_foi_enviado_nem_tipo_desligado():
    banco = BancoFalso(enviados={"vence3:c1:2026-12-01"})
    mandados = []
    rodar(banco, lambda d, a: mandados.append(a) or "ok", date(2026, 12, 14))
    assert mandados == []
    banco = BancoFalso(desligados={"fatura_vence"})
    rodar(banco, lambda d, a: mandados.append(a) or "ok", date(2026, 12, 14))
    assert mandados == []


def test_se_nenhum_aparelho_aceitou_nao_anota_e_tenta_amanha():
    banco = BancoFalso()
    rodar(banco, lambda d, a: "falhou", date(2026, 12, 14))
    assert banco.anotados == []


def test_aparelho_morto_e_apagado_e_o_outro_ainda_recebe():
    banco = BancoFalso()
    respostas = {"d1": "morto", "d2": "ok"}
    rodar(banco, lambda d, a: respostas[d["id"]], date(2026, 12, 14))
    assert banco.apagados == ["d1"]
    assert banco.anotados == [("u1", "vence3:c1:2026-12-01")]


def test_erro_inesperado_no_envio_nao_derruba_o_robo():
    banco = BancoFalso()

    def explode(d, a):
        raise RuntimeError("rede caiu")

    rodar(banco, explode, date(2026, 12, 14))
    assert banco.anotados == []


def test_erro_de_banco_com_um_usuario_nao_impede_o_outro():
    class DoisUsuarios(BancoFalso):
        def dispositivos(self):
            return [{"id": "d1", "user_id": "u1", "endpoint": "https://p/1", "p256dh": "x", "auth": "y"},
                    {"id": "d2", "user_id": "u2", "endpoint": "https://p/2", "p256dh": "x", "auth": "y"}]

        def contas(self):
            return [{"id": "c1", "user_id": "u1", "descricao": "Itaú", "tipo": "credito"},
                    {"id": "c2", "user_id": "u2", "descricao": "Nubank", "tipo": "credito"}]

        def faturas(self):
            f = super().faturas()[0]
            return [f, {**f, "cartao_id": "c2"}]

        def enviados(self, user_id):
            if user_id == "u1":
                raise RuntimeError("Supabase caiu")
            return set()

    banco = DoisUsuarios()
    rodar(banco, lambda d, a: "ok", date(2026, 12, 14))
    assert banco.anotados == [("u2", "vence3:c2:2026-12-01")]


def test_falha_ao_anotar_nao_derruba_o_robo():
    class NaoAnota(BancoFalso):
        def anotar_enviado(self, user_id, chave):
            raise RuntimeError("Supabase caiu")

    rodar(NaoAnota(), lambda d, a: "ok", date(2026, 12, 14))  # não pode levantar exceção


def test_um_aparelho_ok_e_outro_falhou_anota_e_nao_apaga():
    banco = BancoFalso()
    respostas = {"d1": "ok", "d2": "falhou"}
    rodar(banco, lambda d, a: respostas[d["id"]], date(2026, 12, 14))
    assert banco.anotados == [("u1", "vence3:c1:2026-12-01")] and banco.apagados == []


# ---------- avisos da etapa 16 no fluxo ----------

def chaves(banco):
    return {chave for _, chave in banco.anotados}


def rodar_com(banco, hoje=date(2026, 12, 14), agora=None):
    rodar(banco, lambda d, a: "ok", hoje, agora)
    return chaves(banco)


def test_orcamento_usa_so_o_gasto_ja_feito_do_mes():
    banco = BancoFalso()
    banco.orcamentos_ = [{"id": "o1", "user_id": "u1", "categoria": "Mercado", "mes": None, "valor": 80000}]
    banco.lanc_por_inicio = {"2026-12-01T00:00:00-03:00": [
        {"user_id": "u1", "tipo": "saida", "categoria": "Mercado", "valor": 70000, "data_hora": "2026-12-10T15:00:00+00:00"},
        {"user_id": "u1", "tipo": "saida", "categoria": "Mercado", "valor": 90000, "data_hora": "2026-12-27T15:00:00+00:00"},  # parcela futura
        {"user_id": "u2", "tipo": "saida", "categoria": "Mercado", "valor": 90000, "data_hora": "2026-12-10T15:00:00+00:00"},  # de outra pessoa
    ]}
    agora = datetime(2026, 12, 14, 8, 0, tzinfo=timezone(timedelta(hours=-3)))
    assert "orc80:mercado:2026-12" in rodar_com(banco, agora=agora)


def test_saldo_negativo_confere_o_fim_do_dia_do_vencimento():
    banco = BancoFalso()
    banco.saldo_ = -5000
    assert "negativo:2026-12-17" in rodar_com(banco)
    assert banco.saldo_pedidos == [("u1", "2026-12-18T00:00:00-03:00")]


def test_saldo_positivo_nao_avisa():
    banco = BancoFalso()
    assert not any(c.startswith("negativo") for c in rodar_com(banco))


def test_meta_com_prazo_em_7_dias():
    banco = BancoFalso()
    banco.metas_ = [{"id": "m1", "user_id": "u1", "nome": "Viagem", "valor": 300000, "prazo": "2026-12-21",
                     "concluida_em": None, "situacao": "aberta", "falta": 50000}]
    assert "meta7:m1" in rodar_com(banco)


def test_ultima_parcela_amanha():
    banco = BancoFalso()
    banco.lanc_por_inicio = {"2026-12-15T00:00:00-03:00": [
        {"id": "t1", "user_id": "u1", "titulo": "Carro", "valor": 57216, "parcela": 12, "parcelas": 12, "tipo": "saida",
         "data_hora": "2026-12-15T20:39:00+00:00", "categoria": "Carro"}]}
    assert "ultima:t1" in rodar_com(banco)


def test_resumo_so_no_dia_1_com_o_mes_anterior():
    banco = BancoFalso()
    banco.lanc_por_inicio = {"2026-11-01T00:00:00-03:00": [
        {"user_id": "u1", "tipo": "entrada", "categoria": "Salário", "valor": 800000, "data_hora": "2026-11-05T12:00:00+00:00"},
        {"user_id": "u1", "tipo": "saida", "categoria": "Mercado", "valor": 400000, "data_hora": "2026-11-06T12:00:00+00:00"}]}
    assert "resumo:2026-11" in rodar_com(banco, hoje=date(2026, 12, 1))
    assert "resumo:2026-11" not in rodar_com(BancoFalso(), hoje=date(2026, 12, 10))


def test_cotacoes_paradas_vai_para_todos_com_aparelho():
    banco = BancoFalso()
    banco.execucao = {"rotina": "frequente", "fim": "2026-12-10T10:00:00+00:00"}
    agora = datetime(2026, 12, 14, 8, 0, tzinfo=timezone(timedelta(hours=-3)))
    assert "cotacao:2026-12-10" in rodar_com(banco, agora=agora)


def test_falha_no_saldo_nao_impede_os_avisos_de_fatura():
    class SaldoQuebrado(BancoFalso):
        def saldo(self, user_id, ate):
            raise RuntimeError("rpc falhou")

    banco = SaldoQuebrado()
    assert "vence3:c1:2026-12-01" in rodar_com(banco)


def test_leitura_nova_que_falha_nao_derruba_os_avisos_antigos():
    class SemSql12(BancoFalso):
        def orcamentos(self):
            raise RuntimeError("permission denied")

        def metas(self):
            raise RuntimeError("permission denied")

        def execucao_cotacoes(self):
            raise RuntimeError("permission denied")

    assert "vence3:c1:2026-12-01" in rodar_com(SemSql12())
