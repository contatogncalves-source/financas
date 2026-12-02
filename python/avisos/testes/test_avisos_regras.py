"""test_avisos_regras.py — as regras dos 3 primeiros avisos: fatura vence, fatura fechou, assinatura amanhã.

Por quê: decidir QUANDO avisar é a parte frágil (um aviso repetido, velho ou no dia errado perde a
confiança). As regras são funções puras (sem banco, sem internet), testadas aqui com datas fixas.
Hoje = data em Brasília ('AAAA-MM-DD'); valores em centavos.
"""

from datetime import date

from avisos.regras import (avisos_de_assinaturas, avisos_de_faturas, filtrar, formatar_reais)

CARTOES = {"c1": "Itaú Platinum", "c2": "Nubank Roxinho"}
CONTAS = {"c1": "Itaú Platinum"}


def fatura(cartao="c1", mes="2026-12-01", total=68632, pago=0, fechamento="2026-12-11", vencimento="2026-12-17"):
    return {"cartao_id": cartao, "fatura": mes, "total": total, "pago": pago,
            "fechamento": fechamento, "vencimento": vencimento}


def test_formatar_reais_com_milhar():
    assert formatar_reais(68632) == "R$ 686,32"
    assert formatar_reais(123456789) == "R$ 1.234.567,89"
    assert formatar_reais(5) == "R$ 0,05"


def test_vence_em_3_dias_e_em_1_dia_com_o_que_falta():
    tres = avisos_de_faturas([fatura(pago=10000)], CARTOES, date(2026, 12, 14))
    assert [a["tipo"] for a in tres] == ["fatura_vence"]
    assert tres[0]["titulo"] == "Fatura Itaú Platinum vence em 3 dias"
    assert tres[0]["texto"] == "Faltam R$ 586,32. Vence dia 17."
    assert tres[0]["chave"] == "vence3:c1:2026-12-01"
    um = avisos_de_faturas([fatura()], CARTOES, date(2026, 12, 16))
    assert um[0]["titulo"] == "Fatura Itaú Platinum vence amanhã"
    assert um[0]["chave"] == "vence1:c1:2026-12-01"


def test_vence_nao_avisa_fora_dos_dias_nem_fatura_paga():
    # fechamento bem antes, para o aviso de "fechou" não entrar na conta
    def f(**extra):
        return fatura(fechamento="2026-12-01", **extra)
    assert avisos_de_faturas([f()], CARTOES, date(2026, 12, 13)) == []   # faltam 4 dias
    assert avisos_de_faturas([f()], CARTOES, date(2026, 12, 17)) == []   # vence hoje: já não é "aviso prévio"
    assert avisos_de_faturas([f(pago=68632)], CARTOES, date(2026, 12, 14)) == []
    assert avisos_de_faturas([f(total=0)], CARTOES, date(2026, 12, 14)) == []


def test_fechou_so_a_partir_do_dia_seguinte_quando_o_valor_ja_e_final():
    # compra feita ATÉ o dia do fechamento ainda entra na fatura: no próprio dia o total pode mudar
    assert avisos_de_faturas([fatura()], CARTOES, date(2026, 12, 11)) == []
    ontem = avisos_de_faturas([fatura()], CARTOES, date(2026, 12, 12))
    assert ontem[0]["tipo"] == "fatura_fechou"
    assert ontem[0]["titulo"] == "Fatura Itaú Platinum fechou"
    assert ontem[0]["texto"] == "Valor final R$ 686,32. Vence dia 17."
    assert ontem[0]["chave"] == "fechou:c1:2026-12-01"
    assert len(avisos_de_faturas([fatura()], CARTOES, date(2026, 12, 13))) == 1   # robô atrasou um dia
    assert [a["tipo"] for a in avisos_de_faturas([fatura()], CARTOES, date(2026, 12, 14))] == ["fatura_vence"]  # fechou: velho demais
    assert avisos_de_faturas([fatura()], CARTOES, date(2026, 12, 10)) == []        # ainda não fechou


def test_virada_de_ano_vence_e_assinatura():
    f = fatura(mes="2027-01-01", fechamento="2026-12-26", vencimento="2027-01-02")
    assert avisos_de_faturas([f], CARTOES, date(2026, 12, 30))[0]["chave"] == "vence3:c1:2027-01-01"
    a = assinatura(inicio="2026-12-31T15:00:00+00:00", ultimo_ciclo=0)  # 31/12; ciclo 1 = 31/01
    assert len(avisos_de_assinaturas([a], CONTAS, date(2027, 1, 30))) == 1


def test_cartao_desconhecido_e_ignorado():
    assert avisos_de_faturas([fatura(cartao="zz")], CARTOES, date(2026, 12, 14)) == []


def assinatura(inicio="2026-04-27T20:50:00+00:00", ultimo_ciclo=7, ativa=True, valor=11600):
    return {"id": "a1", "titulo": "Assinatura Claude", "valor": valor, "inicio": inicio,
            "ativa": ativa, "ultimo_ciclo": ultimo_ciclo, "conta_id": "c1"}


def test_assinatura_cobra_amanha():
    # inicio 27/04 17:50 em Brasília; ciclo 8 = 27/12; ultimo_ciclo 7 = ciclo de novembro já cobrado
    r = avisos_de_assinaturas([assinatura()], CONTAS, date(2026, 12, 26))
    assert len(r) == 1 and r[0]["tipo"] == "assinatura_amanha"
    assert r[0]["titulo"] == "Assinatura Claude cobra amanhã"
    assert r[0]["texto"] == "R$ 116,00 no Itaú Platinum."
    assert r[0]["chave"] == "assinatura:a1:8"


def test_assinatura_so_amanha_e_so_se_ativa_e_nao_cobrada():
    assert avisos_de_assinaturas([assinatura()], CONTAS, date(2026, 12, 25)) == []
    assert avisos_de_assinaturas([assinatura()], CONTAS, date(2026, 12, 27)) == []
    assert avisos_de_assinaturas([assinatura(ativa=False)], CONTAS, date(2026, 12, 26)) == []
    assert avisos_de_assinaturas([assinatura(ultimo_ciclo=8)], CONTAS, date(2026, 12, 26)) == []


def test_assinatura_dia_31_cai_no_ultimo_dia_do_mes():
    a = assinatura(inicio="2026-01-31T15:00:00+00:00", ultimo_ciclo=0)
    assert len(avisos_de_assinaturas([a], CONTAS, date(2027, 2, 27))) == 1     # cobra dia 28/02
    assert avisos_de_assinaturas([a], CONTAS, date(2027, 2, 28)) == []
    assert len(avisos_de_assinaturas([a], CONTAS, date(2027, 4, 29))) == 1     # cobra dia 30/04


def test_assinatura_dia_do_inicio_vem_do_fuso_de_brasilia():
    # 02:00 UTC do dia 28 ainda é dia 27 em Brasília (23:00): a cobrança é todo dia 27
    a = assinatura(inicio="2026-04-28T02:00:00+00:00")
    assert len(avisos_de_assinaturas([a], CONTAS, date(2026, 12, 26))) == 1


def test_filtrar_tira_enviados_e_tipos_desligados():
    avisos = [{"tipo": "fatura_vence", "chave": "k1"}, {"tipo": "fatura_fechou", "chave": "k2"},
              {"tipo": "assinatura_amanha", "chave": "k3"}]
    r = filtrar(avisos, enviados={"k1"}, desligados={"assinatura_amanha"})
    assert [a["chave"] for a in r] == ["k2"]
