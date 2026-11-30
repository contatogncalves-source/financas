"""test_banco.py — o endereço do Supabase pode vir de vários jeitos no Secret SUPABASE_URL.

Por quê: o painel do Supabase mostra tanto a "Project URL" (https://xxx.supabase.co) quanto o endereço
da API (https://xxx.supabase.co/rest/v1/). Na 1ª execução real, o Secret veio com /rest/v1 e o robô
montou ".../rest/v1/rest/v1/ativos" (erro 404 PGRST125). Os dois jeitos precisam funcionar.
"""

from cotacoes.banco import Banco


def test_endereco_com_ou_sem_rest_v1():
    for url in ("https://abc.supabase.co", "https://abc.supabase.co/",
                "https://abc.supabase.co/rest/v1", "https://abc.supabase.co/rest/v1/",
                " https://abc.supabase.co/rest/v1/ \n"):
        assert Banco(url, "sb_secret_x").base == "https://abc.supabase.co/rest/v1/"


def test_chave_nova_so_no_apikey_e_antiga_tambem_no_bearer():
    assert "Authorization" not in Banco("https://abc.supabase.co", "sb_secret_x").cabecalhos
    assert Banco("https://abc.supabase.co", "eyJabc").cabecalhos["Authorization"] == "Bearer eyJabc"
