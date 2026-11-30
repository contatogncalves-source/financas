"""leitores.py — transforma a resposta de cada fonte de preço em números que o robô grava.

Por quê separado: estas funções são "puras". Recebem o texto que a fonte devolveu e devolvem
preço e data, sem internet e sem banco. Assim dá para testar cada uma com amostras fixas (pytest).

Dois tipos de problema, tratados de jeitos diferentes:
- ValueError     → problema de UM ativo (ex.: ticker digitado errado). O robô grava a frase no ativo.
- FonteFalhou    → problema da FONTE inteira (ex.: token errado). Todos os ativos dela ficam sem preço.

Dinheiro nunca vira float: json.loads(..., parse_float=Decimal) lê "42.14" direto como Decimal.
(float guarda 0.1 de forma aproximada; Decimal guarda exato, como os centavos do app.)
"""

import csv
import io
import json
from datetime import date, datetime, timezone
from decimal import Decimal


class FonteFalhou(Exception):
    """A fonte inteira não respondeu direito (token, fora do ar, formato novo)."""


def _json(texto):
    """Lê um JSON com números decimais exatos."""
    return json.loads(texto, parse_float=Decimal)


# ---------- brapi.dev (ações e FIIs da B3) ----------

# Códigos de erro da brapi que são culpa do token, não do ativo.
_ERROS_DE_TOKEN = {"MISSING_TOKEN", "INVALID_TOKEN", "UNAUTHORIZED", "TOKEN_EXPIRED"}


def ler_brapi(texto):
    """Resposta de /api/quote/<TICKER> → (preço em R$, hora da cotação)."""
    dados = _json(texto)
    if dados.get("error"):
        if dados.get("code") in _ERROS_DE_TOKEN:
            raise FonteFalhou(f"brapi: {dados.get('message')}")
        raise ValueError("Código não encontrado na brapi")
    resultados = dados.get("results") or []
    if not resultados or resultados[0].get("regularMarketPrice") is None:
        raise ValueError("Código não encontrado na brapi")
    item = resultados[0]
    # fromisoformat entende "2026-11-29T06:59:39.000Z" (o Z = horário UTC) a partir do Python 3.11.
    return Decimal(item["regularMarketPrice"]), datetime.fromisoformat(item["regularMarketTime"])


# ---------- Finnhub (ações dos EUA, preço em dólar) ----------

def ler_finnhub(texto):
    """Resposta de /quote?symbol=<TICKER> → (preço em US$, hora). c = preço atual, t = hora (Unix)."""
    dados = _json(texto)
    # Ticker inexistente não dá erro: a Finnhub devolve tudo zerado.
    if not dados.get("c") or not dados.get("t"):
        raise ValueError("Código não encontrado na Finnhub")
    return Decimal(dados["c"]), datetime.fromtimestamp(int(dados["t"]), tz=timezone.utc)


# ---------- CoinGecko (cripto, preço em reais) ----------

def ler_coingecko(texto, simbolos):
    """Resposta de /simple/price?symbols=btc,eth&vs_currencies=brl → {símbolo: (preço, hora) ou erro}.

    Um pedido só traz todas as moedas. Moeda que a CoinGecko não conhece simplesmente não vem;
    para ela devolvemos um ValueError (o robô grava a frase no ativo).
    """
    dados = _json(texto)
    resultado = {}
    for simbolo in simbolos:
        moeda = dados.get(simbolo.lower())
        if not moeda or moeda.get("brl") is None:
            resultado[simbolo] = ValueError("Código não encontrado na CoinGecko")
        else:
            quando = datetime.fromtimestamp(int(moeda["last_updated_at"]), tz=timezone.utc)
            resultado[simbolo] = (Decimal(moeda["brl"]), quando)
    return resultado


# ---------- Banco Central ----------

def ler_sgs(texto):
    """Série 12 do SGS (CDI, % ao dia) → [(data, valor)]. O valor vem como texto: "0.050788"."""
    # strptime = lê uma data num formato: %d/%m/%Y = "24/11/2026"
    return [(datetime.strptime(item["data"], "%d/%m/%Y").date(), Decimal(item["valor"]))
            for item in _json(texto)]


def ler_ptax(texto):
    """Cotações PTAX de um período → (dia mais recente, cotação de venda)."""
    cotacoes = _json(texto).get("value") or []
    if not cotacoes:
        raise ValueError("Sem cotação do dólar no período")
    # max com key = a de maior data/hora ("2026-11-27 13:21:50" compara certo como texto)
    ultima = max(cotacoes, key=lambda c: c["dataHoraCotacao"])
    return date.fromisoformat(ultima["dataHoraCotacao"][:10]), Decimal(ultima["cotacaoVenda"])
