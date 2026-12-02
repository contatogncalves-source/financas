"""regras.py — QUANDO avisar: as regras dos 3 primeiros avisos (fatura vence, fatura fechou, assinatura amanhã).

Por quê separado do resto: são funções puras (recebem dados e uma data, devolvem a lista de avisos),
sem banco nem internet. Assim cada regra é testada com datas fixas (testes/test_avisos_regras.py).

Cada aviso é um dicionário: tipo (liga/desliga do Perfil), chave (identifica o aviso para nunca mandar
duas vezes), titulo, texto e url (a tela que abre ao tocar). Valores em centavos; "hoje" é a data em
Brasília (fuso fixo -03:00, como no resto do projeto).
"""

import calendar
from datetime import date, datetime, timedelta, timezone

FUSO = timezone(timedelta(hours=-3))


def formatar_reais(centavos):
    """68632 → 'R$ 686,32'; 123456789 → 'R$ 1.234.567,89'."""
    inteiro, resto = divmod(centavos, 100)
    return f"R$ {inteiro:,}".replace(",", ".") + f",{resto:02d}"


def _dia_mes(texto):
    """'2026-12-17' → '17' (o dia, para o texto do aviso)."""
    return texto[8:10]


def avisos_de_faturas(faturas, cartoes, hoje):
    """Avisos 'vence em 3 dias / amanhã' e 'fechou'.

    faturas: linhas da visão "faturas" (cartao_id, fatura, total, pago, fechamento, vencimento);
    cartoes: {id: nome}. 'vence' só quando ainda falta pagar; 'fechou' vale a partir do dia SEGUINTE ao
    fechamento (compra feita até o dia do fechamento ainda entra na fatura, então só depois o valor é final) e
    tolera um dia de atraso do robô. Fora disso, nada: aviso velho não ajuda.
    """
    avisos = []
    for f in faturas:
        nome = cartoes.get(f["cartao_id"])
        if nome is None:
            continue  # cartão que não existe mais
        restante = f["total"] - f["pago"]
        dias = (date.fromisoformat(f["vencimento"]) - hoje).days
        if restante > 0 and dias in (3, 1):
            quando = "em 3 dias" if dias == 3 else "amanhã"
            avisos.append({
                "tipo": "fatura_vence", "chave": f"vence{dias}:{f['cartao_id']}:{f['fatura']}",
                "titulo": f"Fatura {nome} vence {quando}",
                "texto": f"Faltam {formatar_reais(restante)}. Vence dia {_dia_mes(f['vencimento'])}.",
                "url": "#contas",
            })
        atraso = (hoje - date.fromisoformat(f["fechamento"])).days
        if f["total"] > 0 and atraso in (1, 2):
            avisos.append({
                "tipo": "fatura_fechou", "chave": f"fechou:{f['cartao_id']}:{f['fatura']}",
                "titulo": f"Fatura {nome} fechou",
                "texto": f"Valor final {formatar_reais(f['total'])}. Vence dia {_dia_mes(f['vencimento'])}.",
                "url": "#contas",
            })
    return avisos


def avisos_de_assinaturas(assinaturas, contas, hoje):
    """Aviso 'cobra amanhã': o ciclo seguinte ao último cobrado cai amanhã.

    O ciclo k de uma assinatura cai no mesmo dia do início (em Brasília), ou no último dia do mês
    quando ele não existe (31 → 30/04, 28/02). contas: {id: nome}.
    """
    amanha = hoje + timedelta(days=1)
    avisos = []
    for a in assinaturas:
        if not a["ativa"]:
            continue
        inicio = datetime.fromisoformat(a["inicio"]).astimezone(FUSO).date()
        k = (amanha.year - inicio.year) * 12 + amanha.month - inicio.month  # número do ciclo no mês de amanhã
        if k < 0 or k <= a["ultimo_ciclo"]:
            continue
        dia = min(inicio.day, calendar.monthrange(amanha.year, amanha.month)[1])
        if dia != amanha.day:
            continue
        avisos.append({
            "tipo": "assinatura_amanha", "chave": f"assinatura:{a['id']}:{k}",
            "titulo": f"{a['titulo']} cobra amanhã",
            "texto": f"{formatar_reais(a['valor'])} no {contas.get(a['conta_id'], 'cartão')}.",
            "url": "#transacoes",
        })
    return avisos


def filtrar(avisos, enviados, desligados):
    """Tira o que já foi enviado (chave repetida) e os tipos que o Gustavo desligou no Perfil."""
    return [a for a in avisos if a["chave"] not in enviados and a["tipo"] not in desligados]
