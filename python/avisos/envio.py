"""envio.py — manda uma notificação (Web Push) para um aparelho.

Por quê pywebpush: o Web Push exige assinar a chamada (VAPID) e cifrar o conteúdo (RFC 8291) com
criptografia que a biblioteca padrão do Python não tem. É a única dependência externa do robô, instalada
no workflow com a versão fixada.

O conteúdo vai cifrado: só o aparelho do Gustavo consegue ler o texto do aviso.
"""

import json

# Contato exigido pelo protocolo: o domínio do site (não o e-mail de ninguém). Sem caminho depois do
# domínio ("/financas/" faz o py_vapid recusar: ele só aceita mailto: ou https://dominio).
ASSUNTO = "https://contatogncalves-source.github.io"


def enviar_push(dispositivo, aviso, chave_privada):
    """Devolve 'ok', 'morto' (404/410: o aparelho desinstalou ou revogou) ou 'falhou' (tente amanhã)."""
    from pywebpush import WebPushException, webpush  # importado aqui: os testes não precisam da biblioteca

    corpo = json.dumps({"titulo": aviso["titulo"], "texto": aviso["texto"], "url": aviso["url"]})
    try:
        webpush(
            subscription_info={"endpoint": dispositivo["endpoint"],
                               "keys": {"p256dh": dispositivo["p256dh"], "auth": dispositivo["auth"]}},
            data=corpo,
            vapid_private_key=chave_privada,
            vapid_claims={"sub": ASSUNTO},
            timeout=20,  # um serviço de push travado não pode segurar o robô
            ttl=12 * 3600,  # se o celular estiver desligado, o aviso vale por 12 horas
        )
        return "ok"
    except WebPushException as erro:
        status = erro.response.status_code if erro.response is not None else None
        return "morto" if status in (404, 410) else "falhou"
