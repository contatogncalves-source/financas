"""test_avisos_regras16.py — as regras dos avisos 4 a 9: orçamento, saldo negativo, metas, última parcela,
resumo do mês e cotações paradas. Funções puras, datas fixas; valores em centavos.
"""

from datetime import date, datetime, timedelta, timezone

from avisos.regras import (aviso_de_cotacoes, aviso_de_resumo, avisos_de_metas, avisos_de_orcamento,
                           avisos_de_saldo, avisos_de_ultima_parcela, datas_para_saldo)

FUSO = timezone(timedelta(hours=-3))
HOJE = date(2026, 12, 14)


# ---------- orçamento ----------

def lim(categoria, valor, mes=None, id_="x"):
    return {"id": id_, "categoria": categoria, "mes": mes, "valor": valor}


def test_orcamento_80_por_cento_e_estourou():
    ls = [lim("Mercado", 80000)]
    assert avisos_de_orcamento(ls, {"Mercado": 63999}, HOJE) == []
    a = avisos_de_orcamento(ls, {"Mercado": 64000}, HOJE)
    assert [x["tipo"] for x in a] == ["orcamento"]
    assert a[0]["chave"] == "orc80:mercado:2026-12"
    assert a[0]["titulo"] == "Orçamento de Mercado em 80%"
    assert a[0]["texto"] == "Gasto R$ 640,00 de R$ 800,00. Sobram R$ 160,00."
    exato = avisos_de_orcamento(ls, {"Mercado": 80000}, HOJE)   # exatamente no limite ainda não estourou
    assert exato[0]["chave"] == "orc80:mercado:2026-12" and exato[0]["titulo"] == "Orçamento de Mercado em 100%"
    est = avisos_de_orcamento(ls, {"Mercado": 88000}, HOJE)
    assert len(est) == 1 and est[0]["chave"] == "orc100:mercado:2026-12"   # só o de 100: o de 80 já ficou para trás
    assert est[0]["titulo"] == "Orçamento de Mercado estourou"
    assert est[0]["texto"] == "Gasto R$ 880,00 de R$ 800,00 (110%)."


def test_orcamento_ajuste_do_mes_vence_o_fixo_e_outro_mes_e_ignorado():
    ls = [lim("Mercado", 80000, id_="a"), lim("Mercado", 110000, "2026-12-01", "b"), lim("Lazer", 10000, "2026-11-01", "c")]
    # com o ajuste (110000), 87999 ainda não é 80%; com o fixo (80000) já estaria estourado
    assert avisos_de_orcamento(ls, {"Mercado": 87999, "Lazer": 99999}, HOJE) == []
    a = avisos_de_orcamento(ls, {"Mercado": 88000, "Lazer": 99999}, HOJE)   # Lazer só tem ajuste de novembro: sem limite agora
    assert [x["chave"] for x in a] == ["orc80:mercado:2026-12"]


def test_orcamento_sem_gasto_ou_sem_limite_nao_avisa_e_ignora_maiusculas():
    assert avisos_de_orcamento([lim("Mercado", 80000)], {}, HOJE) == []
    assert avisos_de_orcamento([], {"Mercado": 99999}, HOJE) == []
    a = avisos_de_orcamento([lim("mercado", 80000)], {"MERCADO": 70000}, HOJE)
    assert len(a) == 1 and a[0]["chave"] == "orc80:mercado:2026-12"


# ---------- saldo negativo ----------

def fat(vencimento, total=50000, pago=0, cartao="c1"):
    return {"cartao_id": cartao, "fatura": "2026-12-01", "total": total, "pago": pago,
            "fechamento": "2026-12-01", "vencimento": vencimento}


def test_datas_para_saldo_so_vencimentos_em_1_a_3_dias_ainda_a_pagar():
    fs = [fat("2026-12-15"), fat("2026-12-17"), fat("2026-12-18"), fat("2026-12-14"), fat("2026-12-16", pago=50000),
          fat("2026-12-15", cartao="c2")]
    assert datas_para_saldo(fs, {"c1": "Itaú"}, HOJE) == [date(2026, 12, 15), date(2026, 12, 17)]


def test_saldo_negativo_avisa_so_quando_previsto_abaixo_de_zero():
    saldos = {date(2026, 12, 15): 1000, date(2026, 12, 17): -32000}
    a = avisos_de_saldo(saldos)
    assert len(a) == 1 and a[0]["tipo"] == "saldo_negativo"
    assert a[0]["chave"] == "negativo:2026-12-17"
    assert a[0]["titulo"] == "Saldo pode ficar negativo dia 17"
    assert a[0]["texto"] == "Previsto: −R$ 320,00 depois das faturas desse dia."
    assert avisos_de_saldo({date(2026, 12, 15): 0}) == []


# ---------- metas ----------

def meta(**extra):
    base = {"id": "m1", "nome": "Viagem", "valor": 300000, "prazo": "2026-12-21", "concluida_em": None,
            "situacao": "aberta", "falta": 50000}
    return {**base, **extra}


def test_meta_prazo_em_7_dias_e_em_1_dia():
    a = avisos_de_metas([meta()], HOJE)
    assert a[0]["tipo"] == "meta" and a[0]["chave"] == "meta7:m1"
    assert a[0]["titulo"] == "Meta Viagem vence em 7 dias"
    assert a[0]["texto"] == "Faltam R$ 500,00. Prazo dia 21/12."
    um = avisos_de_metas([meta(prazo="2026-12-15")], HOJE)
    assert um[0]["chave"] == "meta1:m1" and um[0]["titulo"] == "Meta Viagem vence amanhã"
    assert avisos_de_metas([meta(prazo="2026-12-20")], HOJE) == []
    assert avisos_de_metas([meta(situacao="atrasada", prazo="2026-12-15")], HOJE) == []
    assert avisos_de_metas([meta(situacao="concluida", concluida_em="2026-12-01T12:00:00+00:00", prazo="2026-12-15")], HOJE) == []


def test_meta_atingida_hoje_ou_ontem():
    a = avisos_de_metas([meta(situacao="concluida", concluida_em="2026-12-14T12:00:00+00:00", falta=0, prazo="2027-03-01")], HOJE)
    assert a[0]["chave"] == "meta_ok:m1" and a[0]["titulo"] == "Meta Viagem atingida"
    assert a[0]["texto"] == "Você guardou R$ 3.000,00."
    ontem = avisos_de_metas([meta(situacao="concluida", concluida_em="2026-12-13T12:00:00+00:00", falta=0, prazo="2027-03-01")], HOJE)
    assert len(ontem) == 1
    velha = avisos_de_metas([meta(situacao="concluida", concluida_em="2026-12-10T12:00:00+00:00", falta=0, prazo="2027-03-01")], HOJE)
    assert velha == []


# ---------- última parcela ----------

def parcela(**extra):
    base = {"id": "t1", "titulo": "Carro", "valor": 57216, "parcela": 12, "parcelas": 12, "tipo": "saida",
            "data_hora": "2026-12-15T20:39:00+00:00"}   # 17:39 em Brasília, amanhã
    return {**base, **extra}


def test_ultima_parcela_amanha():
    a = avisos_de_ultima_parcela([parcela()], HOJE)
    assert a[0]["tipo"] == "ultima_parcela" and a[0]["chave"] == "ultima:t1"
    assert a[0]["titulo"] == "Última parcela do Carro amanhã"
    assert a[0]["texto"] == "Parcela 12/12 de R$ 572,16. Depois disso, acaba."
    assert a[0]["url"] == "#transacoes"


def test_ultima_parcela_ignora_meio_do_parcelamento_a_vista_e_outro_dia():
    assert avisos_de_ultima_parcela([parcela(parcela=11)], HOJE) == []
    assert avisos_de_ultima_parcela([parcela(parcela=1, parcelas=1)], HOJE) == []
    assert avisos_de_ultima_parcela([parcela(data_hora="2026-12-16T20:39:00+00:00")], HOJE) == []
    assert avisos_de_ultima_parcela([parcela(tipo="entrada")], HOJE) == []


# ---------- resumo do mês ----------

def lanc(tipo, categoria, valor):
    return {"tipo": tipo, "categoria": categoria, "valor": valor}


def test_resumo_so_no_dia_1_e_2_e_com_dados():
    ls = [lanc("entrada", "Salário", 800000), lanc("saida", "Mercado", 400000), lanc("saida", "Lazer", 254000)]
    a = aviso_de_resumo(ls, date(2026, 12, 1))
    assert a[0]["tipo"] == "resumo_mes" and a[0]["chave"] == "resumo:2026-11"
    assert a[0]["titulo"] == "Resumo de novembro"
    assert a[0]["texto"] == "Entrou R$ 8.000,00, saiu R$ 6.540,00. Resultado +R$ 1.460,00. Maior gasto: Mercado."
    assert len(aviso_de_resumo(ls, date(2026, 12, 2))) == 1
    assert aviso_de_resumo(ls, date(2026, 12, 3)) == []
    assert aviso_de_resumo([], date(2026, 12, 1)) == []


def test_resumo_resultado_negativo_e_virada_de_ano():
    a = aviso_de_resumo([lanc("saida", "Mercado", 50000), lanc("entrada", "Salário", 10000)], date(2027, 1, 1))
    assert a[0]["chave"] == "resumo:2026-12" and a[0]["titulo"] == "Resumo de dezembro"
    assert "Resultado −R$ 400,00." in a[0]["texto"]


def test_resumo_sem_saidas_nao_cita_maior_gasto():
    a = aviso_de_resumo([lanc("entrada", "Salário", 10000)], date(2026, 12, 1))
    assert "Maior gasto" not in a[0]["texto"]


# ---------- cotações paradas ----------

def test_cotacoes_paradas_a_partir_de_48_horas():
    agora = datetime(2026, 12, 14, 8, 0, tzinfo=FUSO)
    parada = {"rotina": "frequente", "fim": "2026-12-11T10:00:00+00:00"}   # 11/12 07:00 em Brasília: ~3 dias
    a = aviso_de_cotacoes(parada, agora)
    assert a[0]["tipo"] == "cotacao_parada" and a[0]["chave"] == "cotacao:2026-12-11"
    assert a[0]["titulo"] == "Cotações sem atualizar"
    assert a[0]["texto"] == "A última atualização foi há 3 dias. Confira o robô no GitHub."
    assert a[0]["url"] == "#investimentos"
    recente = {"rotina": "frequente", "fim": "2026-12-13T12:00:00+00:00"}     # ~29 h
    assert aviso_de_cotacoes(recente, agora) == []
    assert aviso_de_cotacoes(None, agora) == []


def test_resumo_junta_categorias_sem_diferenciar_maiusculas():
    ls = [lanc("saida", "Mercado", 100), lanc("saida", "mercado", 100), lanc("saida", "Lazer", 150)]
    assert "Maior gasto: Mercado." in aviso_de_resumo(ls, date(2026, 12, 1))[0]["texto"]
