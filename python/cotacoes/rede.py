"""rede.py — busca uma página ou arquivo na internet, só com a biblioteca padrão (urllib).

Por quê separado: o robô recebe esta função por parâmetro. Nos testes, passamos uma "rede falsa"
que devolve as amostras; assim os testes rodam sem internet.
"""

import urllib.error
import urllib.request

# Nome genérico do robô para os sites (sem dados pessoais).
AGENTE = "cotacoes-robo/1.0 (+https://github.com)"


def baixar(url, cabecalhos=None, tempo=60):
    """Devolve o conteúdo (bytes) de uma URL.

    Respostas de erro "do cliente" (400–499, ex.: token errado, ativo inexistente) também voltam
    como conteúdo: as fontes explicam o problema no corpo, e os leitores decidem o que fazer.
    Erro do servidor (500+) ou de rede vira exceção (a fonte inteira "não respondeu").
    """
    pedido = urllib.request.Request(url, headers={"User-Agent": AGENTE, **(cabecalhos or {})})
    try:
        # "with" fecha a conexão sozinho no fim (como o with open(...) de arquivos)
        with urllib.request.urlopen(pedido, timeout=tempo) as resposta:
            return resposta.read()
    except urllib.error.HTTPError as erro:
        if 400 <= erro.code < 500:
            return erro.read()
        raise
