"""banco.py — o que o robô de avisos lê e grava no Supabase (reaproveita o cliente do robô de cotações).

Segurança: usa a chave SECRETA (service_role). Os grants que ele precisa estão em sql/11_notificacoes.sql
e sql/12_avisos_etapa16.sql.
"""

import urllib.parse
from datetime import datetime, timedelta, timezone

from cotacoes.banco import Banco


class BancoAvisos(Banco):
    def dispositivos(self):
        return self._pedir("GET", "dispositivos_push?select=id,user_id,endpoint,p256dh,auth")

    def contas(self):
        return self._pedir("GET", "contas?select=id,user_id,descricao,tipo")

    def faturas(self):
        return self._pedir("GET", "faturas?select=cartao_id,fatura,total,pago,fechamento,vencimento")

    def assinaturas(self):
        return self._pedir("GET", "assinaturas?select=id,user_id,titulo,valor,inicio,ativa,ultimo_ciclo,conta_id&ativa=eq.true")

    def orcamentos(self):
        return self._pedir("GET", "orcamentos?select=id,user_id,categoria,mes,valor")

    def metas(self):
        """As linhas da visão metas_resumo com o dono de cada meta (a visão não traz o user_id)."""
        donos = {m["id"]: m["user_id"] for m in self._pedir("GET", "metas?select=id,user_id")}
        resumo = self._pedir("GET", "metas_resumo?select=id,nome,valor,prazo,concluida_em,situacao,falta")
        return [{**m, "user_id": donos[m["id"]]} for m in resumo if m["id"] in donos]

    def execucao_cotacoes(self):
        """A última execução da rotina de cotações que roda a cada 2 horas (ou None se nunca rodou)."""
        linhas = self._pedir("GET", "robo_execucoes?select=rotina,fim,ok&rotina=eq.frequente")
        return linhas[0] if linhas else None

    def lancamentos(self, inicio, fim, user_id, tipo=None):
        """Parcelas e compras DA PESSOA com data de 'inicio' (incluso) até 'fim' (fora); datas em ISO com fuso.

        O Supabase entrega no máximo 1000 linhas por pedido: pedimos em páginas até vir uma incompleta
        (sem isso, um mês movimentado ficaria cortado e o gasto subestimado, sem erro nenhum).
        """
        de, ate = urllib.parse.quote(inicio, safe=""), urllib.parse.quote(fim, safe="")
        caminho = ("lancamentos?select=id,user_id,titulo,valor,tipo,categoria,parcela,parcelas,data_hora"
                   f"&user_id=eq.{user_id}&data_hora=gte.{de}&data_hora=lt.{ate}&order=data_hora,id")
        if tipo:
            caminho += f"&tipo=eq.{tipo}"
        linhas, comeco = [], 0
        while True:
            pagina = self._pedir("GET", caminho, extra={"Range-Unit": "items", "Range": f"{comeco}-{comeco + 999}"})
            linhas += pagina
            if len(pagina) < 1000:
                return linhas
            comeco += 1000

    def saldo(self, user_id, ate):
        """Saldo previsto das contas correntes até 'ate' (mesma conta do Início); função só do robô (sql/12)."""
        return self._pedir("POST", "rpc/saldo_do_usuario", {"usuario": user_id, "ate": ate})

    def desligados(self, user_id):
        """Os tipos de aviso que a pessoa desligou no Perfil (sem linha = ligado)."""
        linhas = self._pedir("GET", f"avisos_preferencias?select=tipo&ativo=eq.false&user_id=eq.{user_id}")
        return {linha["tipo"] for linha in linhas}

    def enviados(self, user_id):
        """Os avisos já enviados nos últimos 120 dias (mais antigos não importam: nenhuma chave dura tanto)."""
        desde = datetime.now(timezone.utc) - timedelta(days=120)
        desde = urllib.parse.quote(desde.isoformat(), safe="")
        linhas = self._pedir("GET", f"avisos_enviados?select=chave&user_id=eq.{user_id}&enviado_em=gte.{desde}")
        return {linha["chave"] for linha in linhas}

    def anotar_enviado(self, user_id, chave):
        # ignore-duplicates = INSERT que ignora chave repetida; só precisa de permissão de INSERT (o grant do
        # robô nesta tabela é select + insert), ao contrário do upsert, que também exigiria UPDATE.
        self._pedir("POST", "avisos_enviados", [{"user_id": user_id, "chave": chave}],
                    {"Prefer": "resolution=ignore-duplicates,return=minimal"})

    def apagar_dispositivo(self, id_):
        self._pedir("DELETE", f"dispositivos_push?id=eq.{id_}", extra={"Prefer": "return=minimal"})
