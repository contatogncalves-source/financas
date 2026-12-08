"""test_robo.py — testes da orquestração do robô (python/cotacoes/robo.py), sem internet e sem banco.

Por quê: o robô junta várias fontes. O que mais importa aqui é que uma fonte quebrada não derrube
as outras, que o erro de um ativo vá para ele, e que cada execução fique registrada.
A "rede" e o "banco" são falsos: a rede devolve as amostras; o banco só anota o que receberia.
"""

from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

from cotacoes.robo import rodar

AMOSTRAS = Path(__file__).parent / "amostras"
AGORA = datetime(2026, 11, 29, 15, 0, tzinfo=timezone.utc)


class BancoFalso:
    """Guarda tudo o que o robô mandaria gravar, para os testes conferirem."""

    def __init__(self, ativos):
        self._ativos = ativos
        self.precos, self.erros, self.indicadores, self.titulos, self.execucoes = {}, {}, [], {}, []
        self.historico = {}

    def ativos(self):
        return self._ativos

    # Etapa 8: data da 1ª aplicação na caixinha e o CDI mais antigo já guardado (None = não há).
    inicio_cdi = None
    cdi_mais_antigo = None

    def inicio_do_cdi(self):
        return self.inicio_cdi

    def primeiro_cdi(self):
        return self.cdi_mais_antigo

    def gravar_preco(self, ativo_id, preco, moeda, cotado_em, fonte):
        self.precos[ativo_id] = (preco, moeda, fonte)

    def gravar_erro(self, ativo_id, texto):
        self.erros[ativo_id] = texto

    def gravar_historico(self, ativo_id, serie):
        self.historico[ativo_id] = serie

    def gravar_indicadores(self, lista):
        self.indicadores.extend(lista)

    def gravar_titulos(self, titulos):
        self.titulos = titulos

    def registrar(self, rotina, inicio, fim, ok, detalhe):
        self.execucoes.append((rotina, ok, detalhe))


def rede_falsa(respostas):
    """respostas = {pedaço da URL: nome da amostra ou Exception}. Devolve a função "baixar"."""
    def baixar(url, cabecalhos=None):
        for pedaco, resposta in respostas.items():
            if pedaco in url:
                if isinstance(resposta, Exception):
                    raise resposta
                return (AMOSTRAS / resposta).read_bytes()
        raise AssertionError(f"URL inesperada: {url}")
    return baixar


ATIVOS = [
    {"id": "a1", "tipo": "acao", "codigo": "PETR4"},
    {"id": "a2", "tipo": "cripto", "codigo": "BTC"},
    {"id": "a3", "tipo": "cripto", "codigo": "NAOEXISTE"},
    {"id": "a4", "tipo": "acao_exterior", "codigo": "AAPL"},
    {"id": "a5", "tipo": "cdb", "codigo": "Caixinha Nubank"},
]


def test_fonte_quebrada_nao_derruba_as_outras():
    banco = BancoFalso(ATIVOS)
    baixar = rede_falsa({"brapi.dev": "brapi_sem_token.json", "coingecko": "coingecko.json",
                         "finnhub": "finnhub.json"})
    rodar("frequente", banco, baixar, AGORA, {"BRAPI_TOKEN": "x", "FINNHUB_TOKEN": "y"})
    # brapi falhou inteira: o ativo dela fica sem preço e com o erro
    assert "a1" not in banco.precos
    assert banco.erros["a1"].startswith("brapi não respondeu")
    # CoinGecko e Finnhub seguiram normalmente
    assert banco.precos["a2"] == (Decimal("331538"), "BRL", "CoinGecko")
    assert banco.precos["a4"] == (Decimal("231.4"), "USD", "Finnhub")
    # moeda desconhecida: erro só nela; a que deu certo tem o erro limpo
    assert banco.erros["a3"] == "Código não encontrado na CoinGecko"
    assert banco.erros["a2"] is None
    # CDB não tem preço de robô: não é tocado
    assert "a5" not in banco.precos and "a5" not in banco.erros
    # a execução fica registrada como "não ok", com o motivo
    rotina, ok, detalhe = banco.execucoes[-1]
    assert rotina == "frequente" and ok is False and "brapi" in detalhe


def test_fonte_fora_do_ar():
    banco = BancoFalso(ATIVOS[:2])
    baixar = rede_falsa({"brapi.dev": "brapi.json", "coingecko": OSError("tempo esgotado")})
    rodar("frequente", banco, baixar, AGORA, {"BRAPI_TOKEN": "x"})
    assert banco.precos["a1"][0] == Decimal("42.14")
    assert banco.erros["a2"].startswith("CoinGecko não respondeu")
    assert banco.execucoes[-1][1] is False


def test_tudo_certo_registra_ok():
    banco = BancoFalso(ATIVOS[:2])
    baixar = rede_falsa({"brapi.dev": "brapi.json", "coingecko": "coingecko.json"})
    rodar("frequente", banco, baixar, AGORA, {"BRAPI_TOKEN": "x"})
    assert banco.execucoes[-1] == ("frequente", True, None)


def test_sem_token_da_finnhub_avisa_no_ativo():
    banco = BancoFalso([{"id": "a4", "tipo": "acao_exterior", "codigo": "AAPL"}])
    rodar("frequente", banco, rede_falsa({}), AGORA, {})
    assert banco.erros["a4"] == "Finnhub não respondeu: falta o token FINNHUB_TOKEN"


def test_rotina_diaria_grava_cdi_dolar_titulos_e_precos():
    ativos = [{"id": "t1", "tipo": "tesouro", "codigo": "Tesouro Selic 2029"},
              {"id": "t2", "tipo": "tesouro", "codigo": "Tesouro Velho 2015"},
              {"id": "f1", "tipo": "fundo", "codigo": "00.017.024/0001-53"}]
    banco = BancoFalso(ativos)
    baixar = rede_falsa({"tesourotransparente": "tesouro.csv", "dados.cvm.gov.br": "cvm.zip",
                         "bcdata.sgs.12": "sgs.json", "olinda": "ptax.json"})
    rodar("diaria", banco, baixar, AGORA, {})
    assert ("CDI", "2026-11-24", Decimal("0.050788")) in banco.indicadores
    assert ("USD", "2026-11-27", Decimal("5.54300")) in banco.indicadores
    assert "Tesouro Selic 2029" in banco.titulos
    assert banco.precos["t1"] == (Decimal("20355.49"), "BRL", "Tesouro Direto")
    assert banco.erros["t2"] == "Título não encontrado no arquivo do Tesouro"
    assert banco.precos["f1"] == (Decimal("45.634919400000"), "BRL", "CVM")
    assert banco.execucoes[-1] == ("diaria", True, None)


def test_formato_inesperado_numa_fonte_nao_derruba_o_robo():
    # O CDI veio num formato estranho (ex.: HTML de manutenção); o dólar segue e o registro acontece.
    banco = BancoFalso([])
    baixar = rede_falsa({"tesourotransparente": "tesouro.csv", "bcdata.sgs.12": "brapi.json",
                         "olinda": "ptax.json"})
    rodar("diaria", banco, baixar, AGORA, {})
    assert ("USD", "2026-11-27", Decimal("5.54300")) in banco.indicadores
    rotina, ok, detalhe = banco.execucoes[-1]
    assert ok is False and detalhe.startswith("CDI não respondeu")


def test_cdi_pede_no_maximo_20_valores():
    urls = []
    banco = BancoFalso([])
    def baixar(url, cabecalhos=None):
        urls.append(url)
        return (AMOSTRAS / ("sgs.json" if "sgs" in url else "ptax.json" if "olinda" in url else "tesouro.csv")).read_bytes()
    rodar("diaria", banco, baixar, AGORA, {})
    assert any("/ultimos/20?" in u for u in urls)


class BancoQueRecusaUm(BancoFalso):
    """O Supabase recusa gravar o preço de um ativo (ex.: valor inválido)."""

    def gravar_preco(self, ativo_id, preco, moeda, cotado_em, fonte):
        if ativo_id == "a2":
            raise RuntimeError("Supabase recusou POST precos: 400")
        super().gravar_preco(ativo_id, preco, moeda, cotado_em, fonte)


def test_banco_recusar_um_preco_nao_derruba_a_rotina():
    banco = BancoQueRecusaUm([{"id": "a2", "tipo": "cripto", "codigo": "BTC"},
                              {"id": "t1", "tipo": "tesouro", "codigo": "Tesouro Selic 2029"}])
    baixar = rede_falsa({"coingecko": "coingecko.json", "tesourotransparente": "tesouro.csv",
                         "bcdata.sgs.12": "sgs.json", "olinda": "ptax.json"})
    rodar("frequente", banco, baixar, AGORA, {})
    assert banco.erros["a2"].startswith("Supabase recusou")
    assert banco.execucoes[-1][0] == "frequente"          # a execução foi registrada
    rodar("diaria", banco, baixar, AGORA, {})
    assert "t1" in banco.precos and banco.indicadores      # a diária seguiu até o fim


def test_tesouro_pela_bolsai_quando_ha_token():
    urls = []
    banco = BancoFalso([{"id": "t1", "tipo": "tesouro", "codigo": "Tesouro Selic 2029"}])
    def baixar(url, cabecalhos=None):
        urls.append((url, cabecalhos))
        nome = ("bolsai_tesouro.json" if "usebolsai" in url else "sgs.json" if "sgs" in url
                else "ptax.json" if "olinda" in url else None)
        assert nome, f"não devia pedir {url}"   # com token, o site do Tesouro nem é chamado
        return (AMOSTRAS / nome).read_bytes()
    rodar("diaria", banco, baixar, AGORA, {"BOLSAI_TOKEN": "k"})
    assert banco.precos["t1"] == (Decimal("20355.49"), "BRL", "bolsai")
    assert ("https://api.usebolsai.com/api/v1/tesouro/", {"X-API-Key": "k"}) in urls


# ---------- etapa 8: histórico do CDI para a caixinha ----------

from datetime import date


def _diaria_com(banco):
    urls = []
    def baixar(url, cabecalhos=None):
        urls.append(url)
        nome = ("sgs.json" if "bcdata.sgs.12" in url else "ptax.json" if "olinda" in url else "tesouro.csv")
        return (AMOSTRAS / nome).read_bytes()
    rodar("diaria", banco, baixar, AGORA, {})
    return [u for u in urls if "bcdata.sgs.12" in u]


def test_aplicacao_antiga_busca_o_historico_em_blocos_de_10_anos():
    banco = BancoFalso([])
    banco.inicio_cdi = date(2014, 1, 15)
    pedidos = _diaria_com(banco)
    # 15 dias antes da 1ª aplicação até hoje, em blocos de no máximo 10 anos, e depois os últimos 20
    assert pedidos[0].endswith("dataInicial=31/12/2013&dataFinal=28/12/2023")
    assert pedidos[1].endswith("dataInicial=29/12/2023&dataFinal=29/11/2026")
    assert "/ultimos/20?" in pedidos[2] and len(pedidos) == 3


def test_historico_ja_coberto_nao_busca_de_novo():
    banco = BancoFalso([])
    banco.inicio_cdi = date(2026, 11, 20)
    banco.cdi_mais_antigo = date(2026, 10, 1)
    assert len(_diaria_com(banco)) == 1          # só os últimos 20


def test_historico_parcial_busca_so_o_que_falta():
    banco = BancoFalso([])
    banco.inicio_cdi = date(2026, 6, 16)
    banco.cdi_mais_antigo = date(2026, 10, 28)
    pedidos = _diaria_com(banco)
    assert pedidos[0].endswith("dataInicial=01/06/2026&dataFinal=27/10/2026")


def test_blocos_comecando_num_29_de_fevereiro():
    from cotacoes.robo import _blocos_do_historico
    blocos = _blocos_do_historico(date(2016, 2, 29), date(2026, 11, 29))
    assert blocos[0][0] == date(2016, 2, 29) and blocos[-1][1] == date(2026, 11, 29)
    assert all((ate - de).days < 3650 for de, ate in blocos)


def test_falha_no_historico_nao_derruba_o_cdi_do_dia():
    banco = BancoFalso([])
    banco.inicio_cdi = date(2014, 1, 15)
    def baixar(url, cabecalhos=None):
        if "dataInicial" in url:
            raise OSError("404 sem valores no período")
        nome = ("sgs.json" if "bcdata.sgs.12" in url else "ptax.json" if "olinda" in url else "tesouro.csv")
        return (AMOSTRAS / nome).read_bytes()
    rodar("diaria", banco, baixar, AGORA, {})
    assert ("CDI", "2026-11-24", Decimal("0.050788")) in banco.indicadores   # o do dia chegou
    assert banco.execucoes[-1][2].startswith("Histórico do CDI não respondeu")


def test_brapi_nao_acha_e_o_yahoo_serve_de_segunda_fonte():
    banco = BancoFalso([{"id": "f1", "tipo": "fii", "codigo": "RBRR11"}])
    baixar = rede_falsa({"brapi.dev": "brapi_nao_encontrado.json", "yahoo": "yahoo_parado.json"})
    rodar("frequente", banco, baixar, AGORA, {"BRAPI_TOKEN": "x"})
    assert banco.precos["f1"] == (Decimal("63.0"), "BRL", "Yahoo")
    assert banco.erros["f1"] is None


def test_se_o_yahoo_tambem_falha_fica_o_erro_da_brapi():
    banco = BancoFalso([{"id": "f1", "tipo": "fii", "codigo": "XXXX11"}])
    baixar = rede_falsa({"brapi.dev": "brapi_nao_encontrado.json", "yahoo": OSError("fora do ar")})
    rodar("frequente", banco, baixar, AGORA, {"BRAPI_TOKEN": "x"})
    assert "f1" not in banco.precos
    assert banco.erros["f1"] == "Código não encontrado na brapi"


def test_historico_de_acao_e_fii_vem_do_yahoo():
    banco = BancoFalso([{"id": "f1", "tipo": "fii", "codigo": "HFOF11"}, {"id": "c1", "tipo": "cripto", "codigo": "BTC"}])
    baixar = rede_falsa({"brapi.dev": "brapi.json", "yahoo": "yahoo.json", "coingecko": "coingecko.json"})
    rodar("frequente", banco, baixar, AGORA, {"BRAPI_TOKEN": "x"})
    assert [p for _, p in banco.historico["f1"]] == [Decimal("68.1"), Decimal("68.45")]
    assert "c1" not in banco.historico   # só ações e FIIs da B3 têm histórico por enquanto


def test_historico_que_falha_nao_estraga_o_preco_nem_a_execucao():
    banco = BancoFalso([{"id": "f1", "tipo": "fii", "codigo": "HFOF11"}])
    baixar = rede_falsa({"brapi.dev": "brapi.json", "yahoo": OSError("fora do ar")})
    problemas = rodar("frequente", banco, baixar, AGORA, {"BRAPI_TOKEN": "x"})
    assert "f1" in banco.precos and "f1" not in banco.historico
    assert problemas == []


def test_historico_que_o_banco_recusa_aparece_nos_problemas():
    # Yahoo respondeu, mas o Supabase recusou a gravação (ex.: falta permissão): isso é um problema real e não pode ficar calado
    class BancoQueRecusa(BancoFalso):
        def gravar_historico(self, ativo_id, serie):
            raise RuntimeError("Supabase recusou POST precos_historico: 403")
    banco = BancoQueRecusa([{"id": "f1", "tipo": "fii", "codigo": "HFOF11"}])
    baixar = rede_falsa({"brapi.dev": "brapi.json", "yahoo": "yahoo.json"})
    problemas = rodar("frequente", banco, baixar, AGORA, {"BRAPI_TOKEN": "x"})
    assert any("histórico" in p.lower() for p in problemas)
    assert "f1" in banco.precos   # o preço continua gravado
