"""gerar_icones.py — cria os ícones do app (PNG) usando só a biblioteca padrão do Python.

Por quê: o Android exige ícones PNG de 192 e 512 pixels para instalar o app.
Em vez de instalar uma biblioteca de imagens (como a Pillow), montamos o PNG "na mão":
assim dá para ver como um arquivo de imagem é feito por dentro.

O desenho: fundo creme (#f9f7f3) com um círculo laranja (#ea2804) no meio,
ocupando 60% do lado. O círculo fica longe das bordas porque o Android pode recortar
o ícone em círculo ou em "gota" (ícone "maskable").

Como rodar (na pasta Finance App):  python python/gerar_icones.py
"""

import struct  # transforma números em bytes no formato que o PNG pede
import zlib    # compressão e verificação (CRC) usadas pelo PNG
from pathlib import Path

CREME = (0xF9, 0xF7, 0xF3)
LARANJA = (0xEA, 0x28, 0x04)
PASTA = Path(__file__).resolve().parent.parent / "icones"


def misturar(cor_a, cor_b, quanto_b):
    """Mistura duas cores; quanto_b vai de 0 (só A) a 1 (só B). Suaviza a borda do círculo."""
    return tuple(round(a + (b - a) * quanto_b) for a, b in zip(cor_a, cor_b))


def pedaco(tipo, dados):
    """Um PNG é uma sequência de "pedaços" (chunks): tamanho + tipo + dados + CRC."""
    corpo = tipo + dados
    return struct.pack(">I", len(dados)) + corpo + struct.pack(">I", zlib.crc32(corpo))


def gerar_png(caminho, lado):
    """Desenha o ícone de lado x lado pixels e salva em `caminho`."""
    centro = lado / 2
    raio = lado * 0.30  # diâmetro = 60% do lado

    linhas = bytearray()
    for y in range(lado):
        linhas.append(0)  # cada linha do PNG começa com o byte do "filtro" (0 = nenhum)
        for x in range(lado):
            # distância do centro do pixel até o centro do ícone (teorema de Pitágoras)
            distancia = ((x + 0.5 - centro) ** 2 + (y + 0.5 - centro) ** 2) ** 0.5
            # dentro do círculo = 1, fora = 0, e uma faixa de 1 pixel na borda fica no meio-termo
            dentro = min(max(raio - distancia + 0.5, 0), 1)
            linhas.extend(misturar(CREME, LARANJA, dentro))

    # IHDR = cabeçalho: largura, altura, 8 bits por cor, tipo 2 (RGB), sem entrelaçamento
    cabecalho = struct.pack(">IIBBBBB", lado, lado, 8, 2, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"  # "assinatura" fixa que todo PNG tem no começo
        + pedaco(b"IHDR", cabecalho)
        + pedaco(b"IDAT", zlib.compress(bytes(linhas), 9))  # os pixels, comprimidos
        + pedaco(b"IEND", b"")  # marca o fim do arquivo
    )
    caminho.write_bytes(png)


if __name__ == "__main__":
    PASTA.mkdir(exist_ok=True)
    for lado in (192, 512):
        arquivo = PASTA / f"icone-{lado}.png"
        gerar_png(arquivo, lado)
        # autoverificação: o arquivo começa com a assinatura PNG e diz o tamanho certo
        dados = arquivo.read_bytes()
        assert dados[:8] == b"\x89PNG\r\n\x1a\n", "assinatura PNG errada"
        assert struct.unpack(">II", dados[16:24]) == (lado, lado), "tamanho errado no cabeçalho"
        print(f"ok: {arquivo.name} ({len(dados)} bytes)")
