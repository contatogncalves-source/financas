"""test_leitores.py — testes dos leitores de cada fonte de preço (python/cotacoes/leitores.py).

Por quê: cada fonte responde num formato diferente. As amostras em testes/amostras/ são respostas
reais (cortadas) ou montadas pela documentação oficial; os testes rodam sem internet.

Como rodar (na pasta Finance App):  python -m pytest python/cotacoes -q
"""

from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path

import pytest

from cotacoes.leitores import (
    FonteFalhou, ler_brapi, ler_finnhub, ler_coingecko, ler_sgs, ler_ptax, ler_tesouro, ler_cvm,
    ler_bolsai_tesouro, ler_yahoo,
)

AMOSTRAS = Path(__file__).parent / "amostras"


def amostra(nome):
    """Lê uma amostra como texto (como chegaria da internet)."""
    return (AMOSTRAS / nome).read_text(encoding="utf-8")


# ---------- brapi (ações e FIIs) ----------

def test_brapi_preco_e_hora():
    preco, quando = ler_brapi(amostra("brapi.json"))
    assert preco == Decimal("42.14")
    assert quando == datetime(2026, 11, 29, 6, 59, 39, tzinfo=timezone.utc)


def test_brapi_codigo_inexistente_e_erro_do_ativo():
    with pytest.raises(ValueError, match="Código não encontrado na brapi"):
        ler_brapi(amostra("brapi_nao_encontrado.json"))


def test_brapi_sem_token_e_falha_da_fonte_inteira():
    # Token errado ou faltando não é culpa do ativo: todos os ativos da brapi ficam sem preço.
    with pytest.raises(FonteFalhou):
        ler_brapi(amostra("brapi_sem_token.json"))


# ---------- Finnhub (ações internacionais) ----------

def test_finnhub_preco_em_dolar():
    preco, quando = ler_finnhub(amostra("finnhub.json"))
    assert preco == Decimal("231.4")
    assert quando == datetime.fromtimestamp(1795982400, tz=timezone.utc)


def test_finnhub_codigo_inexistente():
    # A Finnhub não dá erro: devolve tudo zerado.
    with pytest.raises(ValueError, match="Código não encontrado na Finnhub"):
        ler_finnhub(amostra("finnhub_nao_encontrado.json"))


# ---------- CoinGecko (cripto) ----------

def test_coingecko_varias_moedas_num_pedido():
    resultado = ler_coingecko(amostra("coingecko.json"), ["BTC", "ETH", "NAOEXISTE"])
    assert resultado["BTC"] == (Decimal("331538"), datetime.fromtimestamp(1796002833, tz=timezone.utc))
    assert resultado["ETH"][0] == Decimal("9138.77")
    assert isinstance(resultado["NAOEXISTE"], ValueError)
    assert str(resultado["NAOEXISTE"]) == "Código não encontrado na CoinGecko"


# ---------- Banco Central: CDI (SGS) e dólar (PTAX) ----------

def test_sgs_cdi_por_dia_sem_float():
    dias = ler_sgs(amostra("sgs.json"))
    assert dias[0] == (date(2026, 11, 24), Decimal("0.050788"))
    assert len(dias) == 3
    assert all(isinstance(valor, Decimal) for _, valor in dias)


def test_ptax_pega_o_dia_mais_recente_e_a_venda():
    assert ler_ptax(amostra("ptax.json")) == (date(2026, 11, 27), Decimal("5.54300"))


def test_ptax_vazio_e_erro():
    with pytest.raises(ValueError):
        ler_ptax('{"value": []}')


# ---------- Tesouro Direto (CSV oficial: ";" e vírgula decimal) ----------

def test_tesouro_so_titulos_da_data_mais_recente():
    titulos = ler_tesouro(amostra("tesouro.csv"))
    # O título vencido em 2015 aparece numa data antiga: fica de fora.
    assert sorted(titulos) == ["Tesouro Selic 2027", "Tesouro Selic 2029", "Tesouro Selic 2031"]
    vencimento, preco, dia = titulos["Tesouro Selic 2029"]
    assert vencimento == date(2029, 3, 1)
    assert preco == Decimal("20355.49")        # PU de venda (resgate), "20355,49" no arquivo
    assert dia == date(2026, 11, 27)            # a data mais recente, não a de 26/11


def test_tesouro_mesmo_tipo_e_ano_ganha_o_mes():
    texto = ("Tipo Titulo;Data Vencimento;Data Base;Taxa Compra Manha;Taxa Venda Manha;"
             "PU Compra Manha;PU Venda Manha;PU Base Manha\n"
             "Tesouro Educa+;15/01/2030;27/11/2026;6,1;6,2;1,00;3500,10;3500,10\n"
             "Tesouro Educa+;15/12/2030;27/11/2026;6,1;6,2;1,00;3400,20;3400,20\n")
    assert sorted(ler_tesouro(texto)) == ["Tesouro Educa+ 01/2030", "Tesouro Educa+ 12/2030"]


def test_tesouro_arquivo_estranho_e_falha_da_fonte():
    with pytest.raises(FonteFalhou):
        ler_tesouro("<html>manutenção</html>")


# ---------- CVM (informe diário dos fundos) ----------

def test_cvm_data_mais_recente_do_cnpj():
    r = ler_cvm(amostra("cvm.csv"), ["00.017.024/0001-53"])
    assert r["00.017.024/0001-53"] == (Decimal("45.634919400000"), date(2026, 11, 26))


def test_cvm_cnpj_com_subclasses_e_erro():
    r = ler_cvm(amostra("cvm.csv"), ["00.832.435/0001-00"])
    assert isinstance(r["00.832.435/0001-00"], ValueError)
    assert str(r["00.832.435/0001-00"]) == (
        "Este CNPJ tem mais de uma classe; use o CNPJ da classe que aparece no seu extrato")


def test_cvm_cnpj_que_nao_existe():
    r = ler_cvm(amostra("cvm.csv"), ["99.999.999/0001-99"])
    assert str(r["99.999.999/0001-99"]) == "Código não encontrado na CVM"


def test_sgs_resposta_de_erro_do_banco_central():
    # Visto de verdade: pedir mais de 20 valores devolve um objeto de erro, não uma lista.
    texto = '{"erro":{"statusCode":400,"detail":"A quantidade máxima de valores deve ser 20"}}'
    with pytest.raises(ValueError, match="máxima de valores"):
        ler_sgs(texto)


# ---------- preço zero ou faltando é problema do ATIVO (o banco recusaria preço ≤ 0) ----------

def test_preco_zero_ou_faltando_e_erro_do_ativo():
    with pytest.raises(ValueError):
        ler_brapi('{"results":[{"regularMarketPrice":0,"regularMarketTime":"2026-11-29T06:59:39Z"}]}')
    with pytest.raises(ValueError):
        ler_brapi('{"results":[{"regularMarketPrice":10.5,"regularMarketTime":null}]}')
    r = ler_coingecko('{"btc":{"brl":0,"last_updated_at":1796002833}}', ["BTC"])
    assert isinstance(r["BTC"], ValueError)
    texto = ("Tipo Titulo;Data Vencimento;Data Base;Taxa Compra Manha;Taxa Venda Manha;"
             "PU Compra Manha;PU Venda Manha;PU Base Manha\n"
             "Tesouro Selic;01/03/2029;27/11/2026;0,1;0,1;0,00;0,00;0,00\n"
             "Tesouro Selic;01/03/2031;27/11/2026;0,1;0,1;1,00;20280,90;20280,90\n")
    assert list(ler_tesouro(texto)) == ["Tesouro Selic 2031"]   # o de preço zero fica de fora
    cvm = ("TP_FUNDO_CLASSE;CNPJ_FUNDO_CLASSE;ID_SUBCLASSE;DT_COMPTC;VL_TOTAL;VL_QUOTA;VL_PATRIM_LIQ;"
           "CAPTC_DIA;RESG_DIA;NR_COTST\nX;11.111.111/0001-11;;2026-11-26;0;0.000000;0;0;0;0\n")
    assert isinstance(ler_cvm(cvm, ["11.111.111/0001-11"])["11.111.111/0001-11"], ValueError)


# ---------- bolsai (Tesouro Direto por API; o site do Tesouro bloqueia o GitHub) ----------
# Amostra montada pela documentação da bolsai (a 1ª execução real confirma o formato).

def test_bolsai_tesouro_mesmo_formato_do_csv():
    titulos = ler_bolsai_tesouro(amostra("bolsai_tesouro.json"))
    assert titulos["Tesouro Selic 2029"] == (date(2029, 3, 1), Decimal("20355.49"), date(2026, 11, 27))
    assert titulos["Tesouro IPCA+ 2035"][1] == Decimal("2690.12")
    # sem preço de venda: usa o preço base; sem nenhum preço: fica de fora
    assert titulos["Tesouro Educa+ 2030"][1] == Decimal("3500.10")
    assert "Tesouro Renda+ Aposentadoria Extra 2045" not in titulos


def test_bolsai_resposta_estranha_e_falha_da_fonte():
    with pytest.raises(FonteFalhou):
        ler_bolsai_tesouro('{"detail": "Invalid API key"}')


# ---------- Yahoo Finance (segunda fonte para ações e FIIs da B3) ----------

def test_yahoo_preco_e_hora():
    preco, quando = ler_yahoo(amostra("yahoo.json"))
    assert preco == Decimal("68.45")
    assert quando == datetime.fromtimestamp(1796414400, tz=timezone.utc)


def test_yahoo_sem_negocio_usa_o_ultimo_fechamento():
    # ativo parado (preço de agora 0): vale o último fechamento com preço, com a hora dele
    preco, quando = ler_yahoo(amostra("yahoo_parado.json"))
    assert preco == Decimal("63.0")
    assert quando == datetime.fromtimestamp(1796305200, tz=timezone.utc)


def test_yahoo_codigo_inexistente_e_erro_do_ativo():
    with pytest.raises(ValueError, match="Código não encontrado no Yahoo"):
        ler_yahoo(amostra("yahoo_nao_encontrado.json"))


# ---------- Yahoo: série de fechamentos (minigráfico da carteira, etapa 64) ----------

def test_yahoo_serie_dia_e_fechamento():
    from cotacoes.leitores import ler_yahoo_serie
    assert ler_yahoo_serie(amostra("yahoo.json")) == [(date(2026, 12, 3), Decimal("68.1")), (date(2026, 12, 4), Decimal("68.45"))]


def test_yahoo_serie_pula_dia_sem_fechamento():
    from cotacoes.leitores import ler_yahoo_serie
    # o último dia da amostra vem com close nulo (sem negócio): não entra
    assert [d for d, _ in ler_yahoo_serie(amostra("yahoo_parado.json"))] == [date(2026, 12, 2), date(2026, 12, 3)]


def test_yahoo_serie_ativo_inexistente():
    from cotacoes.leitores import ler_yahoo_serie
    with pytest.raises(ValueError):
        ler_yahoo_serie(amostra("yahoo_nao_encontrado.json"))
