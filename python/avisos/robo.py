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
from datetime import datetime, timedelta

from avisos import regras
from avisos.banco import BancoAvisos
from avisos.envio import enviar_push

TESTE = {"tipo": "teste", "chave": "teste", "titulo": "Notificações funcionando",
         "texto": "Este é um aviso de teste do app Finanças.", "url": "#perfil"}


def _meia_noite(dia):
    """date → '2026-12-14T00:00:00-03:00' (o começo do dia em Brasília, no formato que o banco entende)."""
    return f"{dia.isoformat()}T00:00:00-03:00"


def rodar(banco, enviar, hoje, agora=None):
    """O dia do robô. enviar(dispositivo, aviso) devolve 'ok', 'morto' (aparelho não existe mais) ou outra coisa."""
    agora = agora or datetime.now(regras.FUSO)
    dispositivos = banco.dispositivos()
    dados = {"contas": banco.contas(), "faturas": banco.faturas(), "assinaturas": banco.assinaturas(),
             "orcamentos": banco.orcamentos(), "metas": banco.metas(), "execucao": banco.execucao_cotacoes()}
    enviados_agora = 0
    for user_id in sorted({d["user_id"] for d in dispositivos}):
        try:
            enviados_agora += _avisos_da_pessoa(banco, enviar, hoje, agora, user_id, dispositivos, dados)
        except Exception as erro:  # um problema com uma pessoa não pode impedir os avisos das outras
            print(f"falha ao processar uma pessoa: {type(erro).__name__}")
    print(f"avisos enviados: {enviados_agora}")


def _avisos_da_pessoa(banco, enviar, hoje, agora, user_id, dispositivos, dados):
    """Monta e envia os avisos de uma pessoa. Devolve quantos foram aceitos por algum aparelho."""
    meus = [d for d in dispositivos if d["user_id"] == user_id]
    desligados = banco.desligados(user_id)
    minhas_contas = {c["id"]: c["descricao"] for c in dados["contas"] if c["user_id"] == user_id}
    cartoes = {c["id"]: c["descricao"] for c in dados["contas"] if c["user_id"] == user_id and c["tipo"] == "credito"}
    faturas = [f for f in dados["faturas"] if f["cartao_id"] in cartoes]
    avisos = (regras.avisos_de_faturas(faturas, cartoes, hoje)
              + regras.avisos_de_assinaturas([a for a in dados["assinaturas"] if a["user_id"] == user_id],
                                             minhas_contas, hoje)
              + regras.avisos_de_metas([m for m in dados["metas"] if m["user_id"] == user_id], hoje)
              + regras.aviso_de_cotacoes(dados["execucao"], agora))

    # Orçamento: só o que já foi gasto no mês (sem as parcelas e assinaturas que ainda vão cair).
    meus_orcamentos = [o for o in dados["orcamentos"] if o["user_id"] == user_id]
    if meus_orcamentos and "orcamento" not in desligados:
        primeiro = hoje.replace(day=1)
        seguinte = (primeiro + timedelta(days=32)).replace(day=1)
        gastos = {}
        for x in banco.lancamentos(_meia_noite(primeiro), _meia_noite(seguinte)):
            if x["user_id"] == user_id and x["tipo"] == "saida" and datetime.fromisoformat(x["data_hora"]) <= agora:
                gastos[x["categoria"]] = gastos.get(x["categoria"], 0) + x["valor"]
        avisos += regras.avisos_de_orcamento(meus_orcamentos, gastos, hoje)

    # Saldo previsto ao fim de cada dia de vencimento nos próximos 3 dias.
    if "saldo_negativo" not in desligados:
        saldos = {dia: banco.saldo(user_id, _meia_noite(dia + timedelta(days=1)))
                  for dia in regras.datas_para_saldo(faturas, cartoes, hoje)}
        avisos += regras.avisos_de_saldo(saldos)

    amanha = hoje + timedelta(days=1)
    if "ultima_parcela" not in desligados:
        parcelas = [x for x in banco.lancamentos(_meia_noite(amanha), _meia_noite(amanha + timedelta(days=1)))
                    if x["user_id"] == user_id]
        avisos += regras.avisos_de_ultima_parcela(parcelas, hoje)

    if hoje.day in (1, 2) and "resumo_mes" not in desligados:
        anterior = (hoje.replace(day=1) - timedelta(days=1)).replace(day=1)
        mes_anterior = [x for x in banco.lancamentos(_meia_noite(anterior), _meia_noite(hoje.replace(day=1)))
                        if x["user_id"] == user_id]
        avisos += regras.aviso_de_resumo(mes_anterior, hoje)

    enviados_agora = 0
    for aviso in regras.filtrar(avisos, banco.enviados(user_id), desligados):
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
