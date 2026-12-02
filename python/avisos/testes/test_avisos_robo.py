"""test_avisos_robo.py — o fluxo do robô de avisos com um banco e um envio de mentirinha.

Por quê: o que importa aqui é a ORDEM (só anotar "enviado" depois que o serviço de push aceitou),
não repetir aviso, respeitar o liga/desliga e limpar aparelho que não existe mais.
"""

from datetime import date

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
