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
    FonteFalhou, ler_brapi, ler_finnhub, ler_coingecko, ler_sgs, ler_ptax,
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
