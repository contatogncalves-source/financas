"""robo.py — o robô de avisos: olha as finanças e manda as notificações do dia.

Roda uma vez por dia (agendado em .github/workflows/avisos.yml, ~8h de Brasília). Para cada pessoa com
aparelho cadastrado: monta os avisos (regras.py), tira os já enviados e os tipos desligados no Perfil,
e envia para todos os aparelhos dela. Só depois que ALGUM aparelho aceita é que o aviso é anotado como
enviado; se nenhum aceitar, amanhã o robô tenta de novo.

Como rodar à mão (na pasta python/, com as variáveis de ambiente preenchidas):
    python -m avisos.robo diaria    # o dia normal
    python -m avisos.robo teste     # manda uma notificação de teste para todos os aparelhos

Privacidade: o log do GitHub é público para quem vê o repositório; o robô NÃO imprime títulos nem textos
dos avisos, só contagens.
"""

import os
import sys
from datetime import datetime

from avisos import regras
from avisos.banco import BancoAvisos
from avisos.envio import enviar_push

TESTE = {"tipo": "teste", "chave": "teste", "titulo": "Notificações funcionando",
         "texto": "Este é um aviso de teste do app Finanças.", "url": "#perfil"}


def rodar(banco, enviar, hoje):
    """O dia do robô. enviar(dispositivo, aviso) devolve 'ok', 'morto' (aparelho não existe mais) ou outra coisa."""
    dispositivos = banco.dispositivos()
    contas = banco.contas()
    faturas = banco.faturas()
    assinaturas = banco.assinaturas()
    enviados_agora = 0
    for user_id in sorted({d["user_id"] for d in dispositivos}):
        try:
            enviados_agora += _avisos_da_pessoa(banco, enviar, hoje, user_id, dispositivos, contas, faturas, assinaturas)
        except Exception as erro:  # um problema com uma pessoa não pode impedir os avisos das outras
            print(f"falha ao processar uma pessoa: {type(erro).__name__}")
    print(f"avisos enviados: {enviados_agora}")


def _avisos_da_pessoa(banco, enviar, hoje, user_id, dispositivos, contas, faturas, assinaturas):
    """Monta e envia os avisos de uma pessoa. Devolve quantos foram aceitos por algum aparelho."""
    enviados_agora = 0
    meus = [d for d in dispositivos if d["user_id"] == user_id]
    minhas_contas = {c["id"]: c["descricao"] for c in contas if c["user_id"] == user_id}
    cartoes = {c["id"]: c["descricao"] for c in contas if c["user_id"] == user_id and c["tipo"] == "credito"}
    avisos = (regras.avisos_de_faturas([f for f in faturas if f["cartao_id"] in cartoes], cartoes, hoje)
              + regras.avisos_de_assinaturas([a for a in assinaturas if a["user_id"] == user_id], minhas_contas, hoje))
    avisos = regras.filtrar(avisos, banco.enviados(user_id), banco.desligados(user_id))
    for aviso in avisos:
        aceito = False
        for d in list(meus):
            try:
                resultado = enviar(d, aviso)
            except Exception as erro:  # um aparelho com problema não pode parar os outros avisos
                print(f"falha ao enviar para um aparelho: {type(erro).__name__}")
                continue
            if resultado == "ok":
                aceito = True
            elif resultado == "morto":
                banco.apagar_dispositivo(d["id"])
                meus.remove(d)
        if aceito:
            banco.anotar_enviado(user_id, aviso["chave"])
            enviados_agora += 1
    return enviados_agora


def principal(argv):
    rotina = argv[1] if len(argv) > 1 else "diaria"
    banco = BancoAvisos(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SECRET_KEY"])
    chave = os.environ["VAPID_PRIVATE_KEY"]
    enviar = lambda d, a: enviar_push(d, a, chave)  # noqa: E731
    if rotina == "teste":
        for d in banco.dispositivos():
            print("teste:", enviar(d, TESTE))
        return
    rodar(banco, enviar, datetime.now(regras.FUSO).date())


if __name__ == "__main__":
    principal(sys.argv)
