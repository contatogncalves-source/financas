"""test_avisos_envio.py — o "contato" (sub) do VAPID precisa passar na conferência da biblioteca.

Por quê: o py_vapid só aceita um mailto: ou um endereço https:// SEM caminho (nada depois do domínio).
Com o endereço do site terminando em "/financas/", a 1ª execução real falhou com "Missing 'sub'".
"""

import pytest

from avisos.envio import ASSUNTO


def test_assunto_passa_na_conferencia_do_py_vapid():
    py_vapid = pytest.importorskip("py_vapid")  # só roda onde o pywebpush está instalado (GitHub Actions)
    assert py_vapid._check_sub(ASSUNTO)
