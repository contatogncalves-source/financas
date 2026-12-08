"""banco.py — um cliente mínimo da API do Supabase (PostgREST) para o robô gravar os preços.

Por quê não usar a biblioteca oficial do Supabase: para o robô bastam 6 operações simples, e com
urllib dá para ver exatamente o que vai para o banco (bom para estudar), sem instalar nada.

Segurança: a chave usada aqui é a SECRETA do Supabase (passa por cima do RLS). Ela vem da variável
de ambiente SUPABASE_SECRET_KEY, preenchida pelos Secrets do GitHub, e nunca é impressa.
"""

import json
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal


def _para_json(valor):
    """Decimal vai como texto ("42.14") para não perder casas; datas vão no formato ISO."""
    if isinstance(valor, Decimal):
        return str(valor)
    if isinstance(valor, date):   # inclui datetime (que é um tipo de date)
        return valor.isoformat()
    raise TypeError(f"não sei mandar {type(valor)} para o banco")


class Banco:
    def __init__(self, url, chave):
        # Aceita a "Project URL" (https://xxx.supabase.co) ou o endereço da API (…/rest/v1/),
        # com ou sem barra e espaços sobrando: os dois aparecem no painel do Supabase.
        url = url.strip().rstrip("/").removesuffix("/rest/v1")
        self.base = url + "/rest/v1/"
        chave = chave.strip()
        self.cabecalhos = {"apikey": chave, "Content-Type": "application/json"}
        # Chave antiga (service_role, formato JWT "eyJ..."): também vai no Authorization.
        # Chave nova ("sb_secret_..."): só no apikey (o Supabase não aceita ela como Bearer).
        if not chave.startswith("sb_"):
            self.cabecalhos["Authorization"] = f"Bearer {chave}"

    def _pedir(self, metodo, caminho, corpo=None, extra=None):
        dados = None if corpo is None else json.dumps(corpo, default=_para_json).encode()
        pedido = urllib.request.Request(self.base + caminho, data=dados, method=metodo,
                                        headers={**self.cabecalhos, **(extra or {})})
        try:
            with urllib.request.urlopen(pedido, timeout=60) as resposta:
                texto = resposta.read()
        except urllib.error.HTTPError as erro:
            # Mostra a explicação do Supabase (nunca a chave) para achar o problema no log do GitHub.
            raise RuntimeError(f"Supabase recusou {metodo} {caminho.split('?')[0]}: "
                               f"{erro.code} {erro.read()[:300]!r}") from None
        return json.loads(texto) if texto else None

    # "upsert" = insere, ou atualiza se a chave já existe (Prefer: resolution=merge-duplicates)
    def _upsert(self, tabela, linhas):
        self._pedir("POST", tabela, linhas, {"Prefer": "resolution=merge-duplicates,return=minimal"})

    def ativos(self):
        return self._pedir("GET", "ativos?select=id,tipo,codigo")

    def inicio_do_cdi(self):
        """Data (em Brasília) da 1ª aplicação numa caixinha (CDB/LCI), ou None se não houver."""
        caixinhas = [a["id"] for a in self._pedir("GET", "ativos?select=id&tipo=eq.cdb")]
        if not caixinhas:
            return None
        ids = ",".join(caixinhas)
        primeiro = self._pedir("GET", f"movimentos?select=data_hora&tipo=eq.compra&ativo_id=in.({ids})"
                                      "&order=data_hora&limit=1")
        if not primeiro:
            return None
        return datetime.fromisoformat(primeiro[0]["data_hora"]).astimezone(timezone(timedelta(hours=-3))).date()

    def primeiro_cdi(self):
        """O dia mais antigo de CDI já guardado, ou None."""
        linha = self._pedir("GET", "indicadores?select=data&nome=eq.CDI&order=data&limit=1")
        return date.fromisoformat(linha[0]["data"]) if linha else None

    def gravar_preco(self, ativo_id, preco, moeda, cotado_em, fonte):
        self._upsert("precos", [{"ativo_id": ativo_id, "preco": preco, "moeda": moeda,
                                 "cotado_em": cotado_em, "fonte": fonte,
                                 "atualizado_em": datetime.now(timezone.utc)}])

    def gravar_historico(self, ativo_id, serie):
        """serie = [(dia, preço)] → tabela precos_historico (sql/17); o mesmo dia é sobrescrito."""
        if serie:
            self._upsert("precos_historico", [{"ativo_id": ativo_id, "dia": d, "preco": p} for d, p in serie])

    def gravar_erro(self, ativo_id, texto):
        # quote = deixa o id seguro dentro da URL
        self._pedir("PATCH", f"ativos?id=eq.{urllib.parse.quote(ativo_id)}", {"erro": texto},
                    {"Prefer": "return=minimal"})

    def gravar_indicadores(self, lista):
        """lista = [(nome, 'AAAA-MM-DD', valor)]"""
        if lista:
            self._upsert("indicadores", [{"nome": n, "data": d, "valor": v} for n, d, v in lista])

    def gravar_titulos(self, titulos):
        """titulos = {nome: (vencimento, preço, dia)}. Também apaga os que saíram da lista (venceram)."""
        if not titulos:
            return
        linhas = [{"nome": nome, "vencimento": venc.isoformat(), "preco": preco, "data": dia.isoformat()}
                  for nome, (venc, preco, dia) in titulos.items()]
        self._upsert("titulos_tesouro", linhas)
        dia = max(d for _, _, d in titulos.values())
        self._pedir("DELETE", f"titulos_tesouro?data=lt.{dia.isoformat()}", extra={"Prefer": "return=minimal"})

    def registrar(self, rotina, inicio, fim, ok, detalhe):
        self._upsert("robo_execucoes", [{"rotina": rotina, "inicio": inicio, "fim": fim,
                                         "ok": ok, "detalhe": detalhe}])
