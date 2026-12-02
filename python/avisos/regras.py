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


# ======================= avisos 4 a 9 (etapa 16) =======================

MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro",
         "novembro", "dezembro"]


def _com_sinal(centavos):
    """146000 → '+R$ 1.460,00'; −40000 → '−R$ 400,00'."""
    return ("+" if centavos >= 0 else "−") + formatar_reais(abs(centavos))


def _dia_local(iso):
    """Instante vindo do banco (timestamptz em texto) → a data em Brasília."""
    return datetime.fromisoformat(iso).astimezone(FUSO).date()


def avisos_de_orcamento(orcamentos, gastos, hoje):
    """Categoria chegou a 80% do limite do mês (aviso 'orc80') ou passou de 100% ('orc100').

    orcamentos: linhas da tabela (categoria, mes nulo = limite fixo, mes 'AAAA-MM-01' = ajuste só desse mês);
    gastos: {categoria: centavos} do mês até agora (só o que já foi gasto). O ajuste do mês vence o fixo.
    """
    mes = f"{hoje.year}-{hoje.month:02d}-01"
    limites = {}  # categoria em minúsculas → (nome, limite)
    for o in sorted(orcamentos, key=lambda o: o["mes"] is not None):  # fixos primeiro, ajustes por cima
        if o["mes"] is None or o["mes"] == mes:
            limites[o["categoria"].lower()] = (o["categoria"], o["valor"])
    gasto_por = {}
    for categoria, total in gastos.items():
        gasto_por[categoria.lower()] = gasto_por.get(categoria.lower(), 0) + total
    avisos = []
    for chave_cat, (nome, limite) in limites.items():
        gasto = gasto_por.get(chave_cat, 0)
        pct = gasto * 100 // limite
        if gasto > limite:
            avisos.append({"tipo": "orcamento", "chave": f"orc100:{chave_cat}:{mes[:7]}",
                           "titulo": f"Orçamento de {nome} estourou",
                           "texto": f"Gasto {formatar_reais(gasto)} de {formatar_reais(limite)} ({pct}%).", "url": "#inicio"})
        elif gasto * 100 >= limite * 80:
            avisos.append({"tipo": "orcamento", "chave": f"orc80:{chave_cat}:{mes[:7]}",
                           "titulo": f"Orçamento de {nome} em {pct}%",
                           "texto": f"Gasto {formatar_reais(gasto)} de {formatar_reais(limite)}. "
                                    f"Sobram {formatar_reais(limite - gasto)}.", "url": "#inicio"})
    return avisos


def datas_para_saldo(faturas, cartoes, hoje):
    """Os dias (1 a 3 dias à frente) em que vence alguma fatura ainda a pagar: é neles que se confere o saldo."""
    datas = set()
    for f in faturas:
        if f["cartao_id"] not in cartoes or f["total"] - f["pago"] <= 0:
            continue
        venc = date.fromisoformat(f["vencimento"])
        if 1 <= (venc - hoje).days <= 3:
            datas.add(venc)
    return sorted(datas)


def avisos_de_saldo(saldos):
    """saldos: {data de vencimento: saldo previsto ao fim desse dia}. Avisa os que ficam abaixo de zero."""
    return [{"tipo": "saldo_negativo", "chave": f"negativo:{dia.isoformat()}",
             "titulo": f"Saldo pode ficar negativo dia {dia.day:02d}",
             "texto": f"Previsto: −{formatar_reais(-saldo)} depois das faturas desse dia.", "url": "#inicio"}
            for dia, saldo in sorted(saldos.items()) if saldo < 0]


def avisos_de_metas(metas, hoje):
    """Meta atingida (hoje ou ontem) e prazo daqui a 7 dias ou 1 dia com a meta ainda aberta (linhas de metas_resumo)."""
    avisos = []
    for m in metas:
        if m["situacao"] == "concluida" and m["concluida_em"]:
            if (hoje - _dia_local(m["concluida_em"])).days in (0, 1):
                avisos.append({"tipo": "meta", "chave": f"meta_ok:{m['id']}", "titulo": f"Meta {m['nome']} atingida",
                               "texto": f"Você guardou {formatar_reais(m['valor'])}.", "url": "#metas"})
        elif m["situacao"] == "aberta":
            prazo = date.fromisoformat(m["prazo"])
            dias = (prazo - hoje).days
            if dias in (7, 1):
                quando = "em 7 dias" if dias == 7 else "amanhã"
                avisos.append({"tipo": "meta", "chave": f"meta{dias}:{m['id']}",
                               "titulo": f"Meta {m['nome']} vence {quando}",
                               "texto": f"Faltam {formatar_reais(m['falta'])}. Prazo dia {prazo.day:02d}/{prazo.month:02d}.",
                               "url": "#metas"})
    return avisos


def avisos_de_ultima_parcela(lancamentos, hoje):
    """A última parcela de uma compra parcelada cai amanhã (lancamentos = uma linha por parcela)."""
    amanha = hoje + timedelta(days=1)
    return [{"tipo": "ultima_parcela", "chave": f"ultima:{p['id']}",
             "titulo": f"Última parcela do {p['titulo']} amanhã",
             "texto": f"Parcela {p['parcela']}/{p['parcelas']} de {formatar_reais(p['valor'])}. Depois disso, acaba.",
             "url": "#transacoes"}
            for p in lancamentos
            if p["tipo"] == "saida" and p["parcelas"] > 1 and p["parcela"] == p["parcelas"]
            and _dia_local(p["data_hora"]) == amanha]


def aviso_de_resumo(lancamentos, hoje):
    """Resumo do mês anterior, só no dia 1 (ou 2, se o robô atrasou). lancamentos = os do mês anterior."""
    if hoje.day not in (1, 2) or not lancamentos:
        return []
    anterior = hoje.replace(day=1) - timedelta(days=1)
    entrou = sum(x["valor"] for x in lancamentos if x["tipo"] == "entrada")
    saiu = sum(x["valor"] for x in lancamentos if x["tipo"] == "saida")
    por_categoria = {}  # "mercado" → [nome como foi escrito, total]: "Mercado" e "mercado" são a mesma categoria
    for x in lancamentos:
        if x["tipo"] == "saida":
            nome, total = por_categoria.get(x["categoria"].lower(), [x["categoria"], 0])
            por_categoria[x["categoria"].lower()] = [nome, total + x["valor"]]
    texto = (f"Entrou {formatar_reais(entrou)}, saiu {formatar_reais(saiu)}. "
             f"Resultado {_com_sinal(entrou - saiu)}.")
    if por_categoria:
        texto += f" Maior gasto: {max(por_categoria.values(), key=lambda par: par[1])[0]}."
    return [{"tipo": "resumo_mes", "chave": f"resumo:{anterior.year}-{anterior.month:02d}",
             "titulo": f"Resumo de {MESES[anterior.month - 1]}", "texto": texto, "url": "#inicio"}]


def aviso_de_cotacoes(execucao, agora):
    """O robô de cotações não registra execução há 48 horas ou mais (execucao = linha de robo_execucoes)."""
    if not execucao:
        return []
    fim = datetime.fromisoformat(execucao["fim"]).astimezone(FUSO)
    parado = agora - fim
    if parado < timedelta(hours=48):
        return []
    return [{"tipo": "cotacao_parada", "chave": f"cotacao:{fim.date().isoformat()}",
             "titulo": "Cotações sem atualizar",
             "texto": f"A última atualização foi há {parado.days} dias. Confira o robô no GitHub.",
             "url": "#investimentos"}]
