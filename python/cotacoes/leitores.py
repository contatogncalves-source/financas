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
from datetime import date, datetime, timedelta, timezone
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
    item = resultados[0] if resultados else {}
    # Preço zero, ou sem preço ou sem hora: é problema deste ativo (o banco recusaria preço ≤ 0).
    if not item.get("regularMarketPrice") or item["regularMarketPrice"] <= 0 or not item.get("regularMarketTime"):
        raise ValueError("Código não encontrado na brapi")
    # fromisoformat entende "2026-11-29T06:59:39.000Z" (o Z = horário UTC) a partir do Python 3.11.
    return Decimal(item["regularMarketPrice"]), datetime.fromisoformat(item["regularMarketTime"])


# ---------- Yahoo Finance (segunda fonte para ações e FIIs da B3) ----------

def ler_yahoo(texto):
    """Resposta de /v8/finance/chart/<TICKER>.SA → (preço em R$, hora). Fonte não oficial, só quando a brapi falha.

    Ativo parado (sem negócio, preço de agora 0): vale o último fechamento com preço, com a hora dele.
    """
    resultados = (_json(texto).get("chart") or {}).get("result") or []
    if not resultados:
        raise ValueError("Código não encontrado no Yahoo")
    dado = resultados[0]
    meta = dado.get("meta") or {}
    if meta.get("regularMarketPrice") and meta["regularMarketPrice"] > 0 and meta.get("regularMarketTime"):
        return Decimal(meta["regularMarketPrice"]), datetime.fromtimestamp(meta["regularMarketTime"], tz=timezone.utc)
    fechamentos = ((dado.get("indicators") or {}).get("quote") or [{}])[0].get("close") or []
    for hora, preco in reversed(list(zip(dado.get("timestamp") or [], fechamentos))):
        if preco and preco > 0:
            return Decimal(preco), datetime.fromtimestamp(hora, tz=timezone.utc)
    raise ValueError("Código não encontrado no Yahoo")


def ler_yahoo_serie(texto):
    """Resposta de /v8/finance/chart/<TICKER>.SA?range=1mo → [(dia, fechamento)], do mais antigo ao mais novo.

    O dia é o de Brasília. Dia sem fechamento (null: sem negócio) fica de fora. Alimenta o minigráfico da carteira.
    """
    resultados = (_json(texto).get("chart") or {}).get("result") or []
    if not resultados:
        raise ValueError("Código não encontrado no Yahoo")
    dado = resultados[0]
    fechamentos = ((dado.get("indicators") or {}).get("quote") or [{}])[0].get("close") or []
    return [(datetime.fromtimestamp(hora, tz=timezone(timedelta(hours=-3))).date(), Decimal(str(preco)))
            for hora, preco in zip(dado.get("timestamp") or [], fechamentos) if preco and preco > 0]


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
        if not moeda or not moeda.get("brl") or moeda["brl"] <= 0:
            resultado[simbolo] = ValueError("Código não encontrado na CoinGecko")
        else:
            quando = datetime.fromtimestamp(int(moeda["last_updated_at"]), tz=timezone.utc)
            resultado[simbolo] = (Decimal(moeda["brl"]), quando)
    return resultado


# ---------- Banco Central ----------

def ler_sgs(texto):
    """Série 12 do SGS (CDI, % ao dia) → [(data, valor)]. O valor vem como texto: "0.050788"."""
    dados = _json(texto)
    # Em erro, o Banco Central devolve {"erro": {"detail": "..."}} em vez da lista.
    if not isinstance(dados, list):
        raise ValueError(f"resposta inesperada do Banco Central: {str(dados)[:150]}")
    # strptime = lê uma data num formato: %d/%m/%Y = "24/11/2026"
    return [(datetime.strptime(item["data"], "%d/%m/%Y").date(), Decimal(item["valor"]))
            for item in dados]


def ler_ptax(texto):
    """Cotações PTAX de um período → (dia mais recente, cotação de venda)."""
    cotacoes = _json(texto).get("value") or []
    if not cotacoes:
        raise ValueError("Sem cotação do dólar no período")
    # max com key = a de maior data/hora ("2026-11-27 13:21:50" compara certo como texto)
    ultima = max(cotacoes, key=lambda c: c["dataHoraCotacao"])
    return date.fromisoformat(ultima["dataHoraCotacao"][:10]), Decimal(ultima["cotacaoVenda"])


# ---------- Tesouro Direto (CSV oficial do Tesouro Transparente) ----------

def _decimal_br(texto):
    """"20355,49" → Decimal("20355.49") (o arquivo usa vírgula decimal)."""
    return Decimal(texto.replace(".", "").replace(",", "."))


def _data_br(texto):
    """"27/11/2026" → date(2026, 11, 27)."""
    return datetime.strptime(texto, "%d/%m/%Y").date()


def ler_tesouro(texto):
    """CSV de preços e taxas → {nome: (vencimento, preço de venda, dia do preço)}.

    O arquivo traz todo o histórico desde 2002; ficam só os títulos da data mais recente
    (os vencidos não aparecem nela). Nome = "<Tipo Titulo> <ano>"; se dois títulos do mesmo tipo
    vencem no mesmo ano, os dois ganham o mês ("Tesouro Educa+ 12/2030").
    """
    # csv.DictReader = lê cada linha como um dicionário {nome da coluna: valor}
    linhas = list(csv.DictReader(io.StringIO(texto), delimiter=";"))
    if not linhas or "PU Venda Manha" not in linhas[0]:
        raise FonteFalhou("Tesouro: o arquivo não veio no formato esperado")
    ultima = max(_data_br(l["Data Base"]) for l in linhas)
    atuais = [(l["Tipo Titulo"], _data_br(l["Data Vencimento"]),
               _decimal_br(l["PU Venda Manha"]) or _decimal_br(l["PU Base Manha"]))
              for l in linhas if _data_br(l["Data Base"]) == ultima]
    return _titulos_por_nome(atuais, ultima)


def _titulos_por_nome(atuais, dia):
    """[(tipo, vencimento, preço)] → {nome: (vencimento, preço, dia)}, a mesma regra para as duas fontes.

    Nome = "<tipo> <ano>"; se dois títulos do mesmo tipo vencem no mesmo ano, os dois ganham o mês.
    Título sem preço no dia fica fora da lista (o banco recusaria preço zero).
    """
    def chave(tipo, venc, com_mes):
        return f"{tipo} {venc:%m/%Y}" if com_mes else f"{tipo} {venc.year}"

    # Quantos títulos teriam o mesmo nome "<tipo> <ano>"? (contagem como um Counter do Python)
    repetidos = {}
    for tipo, venc, _ in atuais:
        repetidos[chave(tipo, venc, False)] = repetidos.get(chave(tipo, venc, False), 0) + 1

    titulos = {}
    for tipo, venc, preco in atuais:
        if not preco or preco <= 0:
            continue
        titulos[chave(tipo, venc, repetidos[chave(tipo, venc, False)] > 1)] = (venc, preco, dia)
    return titulos


# ---------- bolsai (Tesouro Direto por API) ----------
# Por quê: o site do Tesouro recusa conexões de fora do Brasil, e o GitHub roda nos EUA.

def ler_bolsai_tesouro(texto):
    """Resposta de GET /api/v1/tesouro/ → {nome: (vencimento, preço, dia)}, igual a ler_tesouro."""
    dados = _json(texto)
    if not isinstance(dados, dict) or "bonds" not in dados:
        raise FonteFalhou(f"bolsai: resposta inesperada {str(dados)[:150]}")
    dia = date.fromisoformat(dados["reference_date"])
    # Preço de venda (resgate); sem ele, o preço base; sem nenhum (null), o título fica de fora.
    atuais = [(b["bond_type"], date.fromisoformat(b["maturity_date"]),
               b.get("sell_price") or b.get("base_price"))
              for b in dados["bonds"]]
    return _titulos_por_nome([(t, v, Decimal(p) if p else None) for t, v, p in atuais], dia)


# ---------- CVM (informe diário dos fundos) ----------

def ler_cvm(texto, cnpjs):
    """CSV do informe diário → {cnpj: (cota, dia) ou erro}, para os CNPJs pedidos.

    Vale a linha da data mais recente. CNPJ com mais de uma subclasse: erro, em vez de escolher
    uma sozinho (as cotas das subclasses são parecidas, mas não iguais).
    """
    pedidos = set(cnpjs)
    linhas = {}   # cnpj → lista de linhas desse CNPJ
    for l in csv.DictReader(io.StringIO(texto), delimiter=";"):
        if "VL_QUOTA" not in l:
            raise FonteFalhou("CVM: o arquivo não veio no formato esperado")
        if l["CNPJ_FUNDO_CLASSE"] in pedidos:
            linhas.setdefault(l["CNPJ_FUNDO_CLASSE"], []).append(l)

    resultado = {}
    for cnpj in cnpjs:
        do_cnpj = linhas.get(cnpj)
        if not do_cnpj:
            resultado[cnpj] = ValueError("Código não encontrado na CVM")
        elif len({l["ID_SUBCLASSE"] for l in do_cnpj}) > 1:
            resultado[cnpj] = ValueError(
                "Este CNPJ tem mais de uma classe; use o CNPJ da classe que aparece no seu extrato")
        else:
            # A CVM usa ponto decimal e data AAAA-MM-DD; texto nesse formato ordena como data.
            ultima = max(do_cnpj, key=lambda l: l["DT_COMPTC"])
            cota = Decimal(ultima["VL_QUOTA"])
            resultado[cnpj] = (ValueError("A CVM informou cota zero para este fundo") if cota <= 0
                               else (cota, date.fromisoformat(ultima["DT_COMPTC"])))
    return resultado
