"""Fixtures sintéticas e verificação independente dos bytes limpos pelo TypeScript."""
import base64
import io
import json
from pathlib import Path
import sys
import zlib
from PIL import Image, PngImagePlugin


def segmento(marcador, dados):
    return bytes([255, marcador]) + (len(dados) + 2).to_bytes(2, 'big') + dados


def gerar(destino):
    base = Image.new('RGB', (32, 24))
    base.putdata([(x * 7 % 256, y * 9 % 256, (x + y) * 5 % 256) for y in range(24) for x in range(32)])
    exif = Image.Exif()
    exif[274] = 6
    exif[34853] = {1: 'N', 2: (0.0, 0.0, 0.0), 3: 'E', 4: (0.0, 0.0, 0.0)}
    exif[270] = 'GPS-ficticio-remover'
    saida = io.BytesIO()
    base.save(saida, 'JPEG', exif=exif)
    safari = saida.getvalue()[:2] + segmento(0xed, b'Photoshop 3.0\0IPTC-ficticio') + saida.getvalue()[2:]
    saida = io.BytesIO()
    base.convert('CMYK').save(saida, 'JPEG')  # Pillow grava APP14 Adobe: necessário para as cores.
    adobe = saida.getvalue()
    saida = io.BytesIO()
    info = PngImagePlugin.PngInfo()
    info.add_text('Comment', 'GPS-ficticio-remover')
    info.add(b'iCCP', b'perfil-ficticio\0\0' + zlib.compress(b'perfil de teste'))
    base.save(saida, 'PNG', pnginfo=info, dpi=(300, 300))  # pHYs
    scanner = saida.getvalue()
    saida = io.BytesIO()
    base.save(saida, 'JPEG', progressive=True)
    progressivo = saida.getvalue()[:-2] + segmento(0xfe, b'comentario-remover') + saida.getvalue()[-2:]
    imagens = [{'nome': nome, 'base64': base64.b64encode(dados).decode()} for nome, dados in [
        ('safari-gps.jpg', safari), ('adobe-cmyk.jpg', adobe), ('scanner.png', scanner), ('progressivo.jpg', progressivo)]]
    Path(destino).write_text(json.dumps(imagens, indent=2) + '\n')


def conferir(original, limpa):
    with Image.open(original) as a, Image.open(limpa) as b:
        a.load()
        b.load()
        assert a.size == b.size and a.mode == b.mode
        assert a.tobytes() == b.tobytes(), 'Pixels originais mudaram'
        assert a.convert('RGB').tobytes() == b.convert('RGB').tobytes(), 'Interpretação de cor mudou'
        # Só a orientação sobrevive, e igual à original; o resto do EXIF (GPS etc.) não.
        assert dict(b.getexif()) == ({274: a.getexif()[274]} if a.getexif().get(274, 1) in range(2, 9) else {}), 'EXIF além da orientação'
        assert a.getexif().get(274, 1) == b.getexif().get(274, 1), 'Orientação mudou'
        assert not any(k in b.info for k in ['icc_profile', 'Comment', 'comment', 'photoshop'])
        assert 'dpi' not in b.info or 'exif' in b.info, 'Resolução permaneceu'  # com orientação, o Pillow assume 72
        print(json.dumps({'imagem': Path(limpa).name, 'dimensoes': b.size, 'modo': b.mode, 'pixels_iguais': True}))


if __name__ == '__main__':
    if sys.argv[1] == 'gerar':
        gerar(sys.argv[2])
    else:
        conferir(sys.argv[2], sys.argv[3])
