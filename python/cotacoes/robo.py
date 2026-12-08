"""robo.py — o robô de cotações: busca os preços nas fontes e grava no Supabase.

Duas rotinas (agendadas em .github/workflows/cotacoes.yml):
- "frequente" (a cada 2 horas): ações e FIIs (brapi, com o Yahoo de segunda fonte), ações dos EUA (Finnhub) e cripto (CoinGecko);
- "diaria" (à noite): Tesouro Direto, fundos (CVM), CDI e dólar (Banco Central).

Regra principal: uma fonte que falha não para as outras. Cada fonte roda dentro do seu próprio
try/except, que segura QUALQUER erro (except Exception): um formato novo que ninguém previu também
não pode derrubar o robô. O que deu errado vai para o ativo (gravar_erro) e para o registro da execução.

Como rodar à mão (na pasta python/):
    python -m cotacoes.robo frequente
    python -m cotacoes.robo diaria --sem-gravar --ativos acao:PETR4,cripto:BTC
(--sem-gravar só imprime; não precisa da chave do Supabase.)
"""

import io
import os
import sys
import zipfile
from datetime import datetime, time, timedelta, timezone

from cotacoes import leitores
from cotacoes.leitores import FonteFalhou

FUSO_SP = timezone(timedelta(hours=-3))
URL_TESOURO = ("https://www.tesourotransparente.gov.br/ckan/dataset/df56aa42-484a-4a59-8184-7676580c81e3/"
               "resource/796d2059-14e9-44e3-80c9-2d9e30b405c1/download/PrecoTaxaTesouroDireto.csv")


class _Execucao:
    """Junta o que deu errado na rotina, para registrar no fim."""

    def __init__(self, banco):
        self.banco = banco
        self.problemas = []

    def preco(self, ativo, preco, moeda, cotado_em, fonte):
        try:
            self.banco.gravar_preco(ativo["id"], preco, moeda, cotado_em, fonte)
        except Exception as erro:   # o banco recusou ESTE preço: vira erro do ativo, a rotina segue
            self.banco.gravar_erro(ativo["id"], str(erro)[:200])
            return
        self.banco.gravar_erro(ativo["id"], None)   # deu certo: limpa um erro antigo

    def erro_do_ativo(self, ativo, texto):
        self.banco.gravar_erro(ativo["id"], texto)

    def fonte_falhou(self, fonte, ativos, motivo):
        """A fonte inteira falhou: todos os ativos dela ganham o aviso."""
        texto = f"{fonte} não respondeu: {motivo}"
        for ativo in ativos:
            self.banco.gravar_erro(ativo["id"], texto[:200])
        self.problemas.append(texto[:200])


def _do_tipo(ativos, *tipos):
    return [a for a in ativos if a["tipo"] in tipos]


# ---------------- rotina frequente ----------------

def _brapi(ex, ativos, baixar, tokens):
    lista = _do_tipo(ativos, "acao", "fii")
    if not lista:
        return
    try:
        # O token vai no cabeçalho (não na URL), para não aparecer em nenhum log.
        cabecalho = {"Authorization": f"Bearer {tokens['BRAPI_TOKEN']}"} if tokens.get("BRAPI_TOKEN") else {}
        for ativo in lista:
            texto = baixar(f"https://brapi.dev/api/quote/{ativo['codigo']}", cabecalho)
            try:
                preco, quando = leitores.ler_brapi(texto)
                ex.preco(ativo, preco, "BRL", quando, "brapi")
            except ValueError as erro:
                _yahoo(ex, ativo, baixar, str(erro))
    except Exception as erro:  # qualquer falha da fonte
        ex.fonte_falhou("brapi", lista, str(erro))


def _yahoo(ex, ativo, baixar, erro_da_brapi):
    """Segunda fonte: a brapi não achou o ativo; tenta o Yahoo (código + ".SA"). Se também falhar, fica o erro da brapi."""
    try:
        texto = baixar(f"https://query1.finance.yahoo.com/v8/finance/chart/{ativo['codigo']}.SA?range=5d&interval=1d")
        preco, quando = leitores.ler_yahoo(texto)
    except Exception:   # Yahoo fora do ar, bloqueio ou formato novo: não pode derrubar nem trocar o erro real
        ex.erro_do_ativo(ativo, erro_da_brapi)
        return
    ex.preco(ativo, preco, "BRL", quando, "Yahoo")


def _historico(ex, ativos, baixar):
    """Últimos ~30 dias de fechamento de cada ação e FII (Yahoo), para o minigráfico. É um extra.

    Yahoo fora do ar ou sem o ativo: só fica sem linha, em silêncio. Mas se o BANCO recusar a gravação
    (ex.: falta permissão), isso é problema nosso e vai para o registro da execução.

    shortcut: só B3 (Yahoo); ações dos EUA e cripto ficam sem minigráfico, até haver fonte de histórico para elas.
    """
    for ativo in _do_tipo(ativos, "acao", "fii"):
        try:
            texto = baixar(f"https://query1.finance.yahoo.com/v8/finance/chart/{ativo['codigo']}.SA?range=1mo&interval=1d")
            serie = leitores.ler_yahoo_serie(texto)
        except Exception:   # a fonte não respondeu ou não tem o ativo
            continue
        try:
            ex.banco.gravar_historico(ativo["id"], serie)
        except Exception as erro:
            ex.problemas.append(f"Histórico de preços não gravou: {str(erro)[:150]}")
            return   # o mesmo motivo vale para os outros ativos: um aviso só


def _finnhub(ex, ativos, baixar, tokens):
    lista = _do_tipo(ativos, "acao_exterior")
    if not lista:
        return
    if not tokens.get("FINNHUB_TOKEN"):
        ex.fonte_falhou("Finnhub", lista, "falta o token FINNHUB_TOKEN")
        return
    try:
        for ativo in lista:
            texto = baixar(f"https://finnhub.io/api/v1/quote?symbol={ativo['codigo']}",
                           {"X-Finnhub-Token": tokens["FINNHUB_TOKEN"]})
            try:
                preco, quando = leitores.ler_finnhub(texto)
                ex.preco(ativo, preco, "USD", quando, "Finnhub")
            except ValueError as erro:
                ex.erro_do_ativo(ativo, str(erro))
    except Exception as erro:  # qualquer falha da fonte
        ex.fonte_falhou("Finnhub", lista, str(erro))


def _coingecko(ex, ativos, baixar):
    lista = _do_tipo(ativos, "cripto")
    if not lista:
        return
    try:
        simbolos = [a["codigo"] for a in lista]
        # Um pedido só, com todas as moedas (a CoinGecko sem chave aceita poucos pedidos por minuto).
        texto = baixar("https://api.coingecko.com/api/v3/simple/price?vs_currencies=brl"
                       "&include_last_updated_at=true&symbols=" + ",".join(s.lower() for s in simbolos))
        resultado = leitores.ler_coingecko(texto, simbolos)
    except Exception as erro:  # qualquer falha da fonte
        ex.fonte_falhou("CoinGecko", lista, str(erro))
        return
    for ativo in lista:
        item = resultado[ativo["codigo"]]
        if isinstance(item, ValueError):
            ex.erro_do_ativo(ativo, str(item))
        else:
            ex.preco(ativo, item[0], "BRL", item[1], "CoinGecko")


# ---------------- rotina diária ----------------

def _no_fim_do_dia(dia):
    """Preços diários (Tesouro, CVM) não têm hora: usamos 18h em Brasília daquele dia."""
    return datetime.combine(dia, time(18), FUSO_SP)


def _tesouro(ex, ativos, baixar, tokens):
    lista = _do_tipo(ativos, "tesouro")
    try:
        # O site do Tesouro bloqueia o GitHub (fora do Brasil): com a chave da bolsai, os preços vêm
        # de lá. Sem chave (ex.: rodando no Brasil), lê o arquivo oficial direto.
        if tokens.get("BOLSAI_TOKEN"):
            texto = baixar("https://api.usebolsai.com/api/v1/tesouro/", {"X-API-Key": tokens["BOLSAI_TOKEN"]})
            titulos, fonte = leitores.ler_bolsai_tesouro(texto), "bolsai"
        else:
            titulos, fonte = leitores.ler_tesouro(baixar(URL_TESOURO).decode("utf-8")), "Tesouro Direto"
        ex.banco.gravar_titulos(titulos)   # a lista para o app oferecer, mesmo sem ativos
    except Exception as erro:  # qualquer falha da fonte
        ex.fonte_falhou("Tesouro", lista, str(erro))
        return
    for ativo in lista:
        if ativo["codigo"] in titulos:
            _, preco, dia = titulos[ativo["codigo"]]
            ex.preco(ativo, preco, "BRL", _no_fim_do_dia(dia), fonte)
        else:
            ex.erro_do_ativo(ativo, "Título não encontrado no arquivo do Tesouro")


def _cvm(ex, ativos, baixar, agora):
    lista = _do_tipo(ativos, "fundo")
    if not lista:
        return   # o arquivo tem ~9 MB: só baixa se houver fundo para acompanhar
    try:
        # No começo do mês o arquivo novo pode ainda não existir: tenta o mês atual e depois o anterior.
        conteudo = None
        mes = agora.astimezone(FUSO_SP).date().replace(day=1)
        for tentativa in (mes, (mes - timedelta(days=1)).replace(day=1)):
            dados = baixar("https://dados.cvm.gov.br/dados/FI/DOC/INF_DIARIO/DADOS/"
                           f"inf_diario_fi_{tentativa:%Y%m}.zip")
            if dados[:2] == b"PK":   # todo arquivo zip começa com "PK"
                conteudo = dados
                break
        if conteudo is None:
            raise FonteFalhou("arquivo do mês não encontrado")
        with zipfile.ZipFile(io.BytesIO(conteudo)) as z:
            texto = z.read(z.namelist()[0]).decode("utf-8")
        resultado = leitores.ler_cvm(texto, [a["codigo"] for a in lista])
    except Exception as erro:  # qualquer falha da fonte
        ex.fonte_falhou("CVM", lista, str(erro))
        return
    for ativo in lista:
        item = resultado[ativo["codigo"]]
        if isinstance(item, ValueError):
            ex.erro_do_ativo(ativo, str(item))
        else:
            ex.preco(ativo, item[0], "BRL", _no_fim_do_dia(item[1]), "CVM")


URL_SGS = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados"


def _blocos_do_historico(inicio, fim):
    """Intervalos [de, até] de no máximo 10 anos (o limite do SGS por pedido), de inicio até fim."""
    blocos = []
    de = inicio
    while de <= fim:
        # 3650 dias (pouco menos de 10 anos): o limite do SGS, sem quebrar num 29 de fevereiro
        ate = min(de + timedelta(days=3649), fim)
        blocos.append((de, ate))
        de = ate + timedelta(days=1)
    return blocos


def _historico_do_cdi(ex, baixar, agora):
    """Etapa 8: a caixinha precisa do CDI desde a 1ª aplicação. Busca só o pedaço que falta
    (15 dias antes da aplicação, para o índice do próprio dia ter CDI anterior)."""
    inicio = ex.banco.inicio_do_cdi()
    if not inicio:
        return []
    de = inicio - timedelta(days=15)
    mais_antigo = ex.banco.primeiro_cdi()
    if mais_antigo and mais_antigo <= de:
        return []                       # o histórico já cobre
    ate = (mais_antigo - timedelta(days=1)) if mais_antigo else agora.astimezone(FUSO_SP).date()
    dias = []
    for bloco_de, bloco_ate in _blocos_do_historico(de, ate):
        texto = baixar(f"{URL_SGS}?formato=json&dataInicial={bloco_de:%d/%m/%Y}&dataFinal={bloco_ate:%d/%m/%Y}")
        dias += leitores.ler_sgs(texto)
    return dias


def _banco_central(ex, baixar, agora):
    indicadores = []
    # O histórico tem o seu próprio try: se ele falhar, o CDI do dia (abaixo) chega mesmo assim.
    try:
        indicadores += [("CDI", dia.isoformat(), valor) for dia, valor in _historico_do_cdi(ex, baixar, agora)]
    except Exception as erro:  # qualquer falha da fonte
        ex.problemas.append(f"Histórico do CDI não respondeu: {erro}"[:200])
    try:
        texto = baixar(f"{URL_SGS}/ultimos/20?formato=json")
        indicadores += [("CDI", dia.isoformat(), valor) for dia, valor in leitores.ler_sgs(texto)]
    except Exception as erro:  # qualquer falha da fonte
        ex.problemas.append(f"CDI não respondeu: {erro}"[:200])
    try:
        # PTAX dos últimos 10 dias (o formato de data da API é MM-DD-AAAA)
        fim = agora.astimezone(FUSO_SP).date()
        inicio = fim - timedelta(days=10)
        texto = baixar("https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/"
                       "CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)"
                       f"?@dataInicial='{inicio:%m-%d-%Y}'&@dataFinalCotacao='{fim:%m-%d-%Y}'&$format=json")
        dia, valor = leitores.ler_ptax(texto)
        indicadores.append(("USD", dia.isoformat(), valor))
    except Exception as erro:  # qualquer falha da fonte
        ex.problemas.append(f"Dólar não respondeu: {erro}"[:200])
    ex.banco.gravar_indicadores(indicadores)


# ---------------- entrada ----------------

def rodar(rotina, banco, baixar, agora, tokens):
    """Roda uma rotina inteira. banco e baixar vêm de fora (nos testes, versões falsas)."""
    inicio = datetime.now(timezone.utc)
    ex = _Execucao(banco)
    ativos = banco.ativos()
    if rotina == "frequente":
        _brapi(ex, ativos, baixar, tokens)
        _historico(ex, ativos, baixar)
        _finnhub(ex, ativos, baixar, tokens)
        _coingecko(ex, ativos, baixar)
    elif rotina == "diaria":
        _tesouro(ex, ativos, baixar, tokens)
        _cvm(ex, ativos, baixar, agora)
        _banco_central(ex, baixar, agora)
    else:
        raise ValueError(f"rotina desconhecida: {rotina}")
    detalhe = "; ".join(ex.problemas) or None
    banco.registrar(rotina, inicio, datetime.now(timezone.utc), not ex.problemas, detalhe)
    return ex.problemas


class _BancoQueImprime:
    """Para --sem-gravar: em vez de gravar, imprime (útil para testar as fontes de verdade)."""

    def __init__(self, ativos):
        self._ativos = ativos

    def ativos(self):
        return self._ativos

    def __getattr__(self, nome):
        # qualquer outro método (gravar_preco, gravar_erro...) só imprime o que receberia
        return lambda *args: print(nome, *args)


def main(argumentos):
    from cotacoes.rede import baixar   # só aqui: os testes não precisam da rede de verdade
    rotina = argumentos[0] if argumentos else "frequente"
    tokens = {n: os.environ.get(n, "") for n in ("BRAPI_TOKEN", "FINNHUB_TOKEN", "BOLSAI_TOKEN")}
    if "--sem-gravar" in argumentos:
        texto = argumentos[argumentos.index("--ativos") + 1] if "--ativos" in argumentos else ""
        ativos = [{"id": f"teste{i}", "tipo": t, "codigo": c}
                  for i, (t, c) in enumerate(par.split(":", 1) for par in texto.split(",") if par)]
        banco = _BancoQueImprime(ativos)
    else:
        from cotacoes.banco import Banco
        banco = Banco(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SECRET_KEY"])
    problemas = rodar(rotina, banco, baixar, datetime.now(timezone.utc), tokens)
    print(f"Rotina {rotina}: {'tudo certo' if not problemas else '; '.join(problemas)}")
    # Fonte que falhou (token vencido, site fora do ar): o robô já gravou o que deu e registrou o
    # problema; terminar com código 1 deixa a execução vermelha no GitHub, que manda e-mail.
    # (Erro só de um ativo, como um ticker digitado errado, não conta: ele aparece no app.)
    return 1 if problemas else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
