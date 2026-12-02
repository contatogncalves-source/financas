"""gerar_vapid.py — cria o par de chaves (VAPID) que identifica o seu app perante o serviço de push.

Por quê: o navegador só aceita avisos de quem prova que é o dono do app. A chave PRIVADA assina os
envios (fica só nos Secrets do GitHub); a PÚBLICA vai para javascript/config.js (pode ser pública).

Como usar (uma vez só; na pasta python/):
    pip install pywebpush==2.0.3
    python gerar_vapid.py
Copie a PRIVADA para o Secret VAPID_PRIVATE_KEY do GitHub e a PÚBLICA para config.js. Nunca cole a
privada em chat, código ou commit.
"""

import base64

from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from py_vapid import Vapid


def em_base64url(dados):
    return base64.urlsafe_b64encode(dados).rstrip(b"=").decode()


chaves = Vapid()
chaves.generate_keys()
privada = chaves.private_key.private_numbers().private_value.to_bytes(32, "big")
publica = chaves.public_key.public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)

print("PÚBLICA (vai para javascript/config.js):")
print(em_base64url(publica))
print()
print("PRIVADA (vai SÓ para o Secret VAPID_PRIVATE_KEY do GitHub; não mostre a ninguém):")
print(em_base64url(privada))
