"""banco.py — o que o robô de avisos lê e grava no Supabase (reaproveita o cliente do robô de cotações).

Segurança: usa a chave SECRETA (service_role). Os grants que ele precisa estão em sql/11_notificacoes.sql.
"""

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

    def desligados(self, user_id):
        """Os tipos de aviso que a pessoa desligou no Perfil (sem linha = ligado)."""
        linhas = self._pedir("GET", f"avisos_preferencias?select=tipo&ativo=eq.false&user_id=eq.{user_id}")
        return {linha["tipo"] for linha in linhas}

    def enviados(self, user_id):
        linhas = self._pedir("GET", f"avisos_enviados?select=chave&user_id=eq.{user_id}")
        return {linha["chave"] for linha in linhas}

    def anotar_enviado(self, user_id, chave):
        # ignore-duplicates = INSERT que ignora chave repetida; só precisa de permissão de INSERT (o grant do
        # robô nesta tabela é select + insert), ao contrário do upsert, que também exigiria UPDATE.
        self._pedir("POST", "avisos_enviados", [{"user_id": user_id, "chave": chave}],
                    {"Prefer": "resolution=ignore-duplicates,return=minimal"})

    def apagar_dispositivo(self, id_):
        self._pedir("DELETE", f"dispositivos_push?id=eq.{id_}", extra={"Prefer": "return=minimal"})
