"""Profondità 2.5D: separa il soggetto dallo sfondo e ricostruisce lo sfondo dietro di lui.
Uso: python3 scontorna.py foto.jpg base_uscita   → crea base_uscita_fg.png (soggetto) e base_uscita_bg.jpg (sfondo ricostruito)
Stampa la copertura del soggetto (0-1), oppure 0 se l'immagine non ha un soggetto chiaro."""
import sys
import cv2
import numpy as np
from PIL import Image, ImageFilter
from rembg import new_session, remove

_s = None
def sessione():
    global _s
    if _s is None:
        _s = new_session('isnet-general-use')
    return _s

def scontorna(src, base):
    im = Image.open(src).convert('RGB')
    im.thumbnail((2400, 2400))
    m = remove(im, session=sessione(), only_mask=True, post_process_mask=True)
    a = np.asarray(m)
    cop = float((a > 127).mean())
    if cop < 0.06 or cop > 0.72:  # soggetto troppo piccolo o quasi tutta la foto: niente profondità
        return 0.0
    # soggetto: bordo morbido, leggermente ristretto (niente aloni)
    mm = m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    fg = im.copy(); fg.putalpha(mm)
    fg.save(base + '_fg.png')
    # sfondo: si cancella il soggetto e si ricostruisce (lavoro a metà risoluzione, poi si riporta su)
    w, h = im.size
    pic = cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
    sw, sh = max(1, w // 2), max(1, h // 2)
    small = cv2.resize(pic, (sw, sh), interpolation=cv2.INTER_AREA)
    mask = cv2.resize((a > 60).astype(np.uint8) * 255, (sw, sh), interpolation=cv2.INTER_NEAREST)
    mask = cv2.dilate(mask, np.ones((15, 15), np.uint8))
    rip = cv2.inpaint(small, mask, 9, cv2.INPAINT_TELEA)
    rip = cv2.resize(rip, (w, h), interpolation=cv2.INTER_CUBIC)
    big = cv2.resize(mask, (w, h), interpolation=cv2.INTER_LINEAR)[..., None] / 255.0
    piano = (pic * (1 - big) + rip * big).astype(np.uint8)
    cv2.imwrite(base + '_bg.jpg', piano, [cv2.IMWRITE_JPEG_QUALITY, 90])
    return cop


def lotto(lista_json):
    """Molte foto in un colpo solo (il modello si carica una volta): [[foto, base], ...] → {base: copertura}"""
    import json
    ris = {}
    for src, base in json.load(open(lista_json)):
        try:
            ris[base] = scontorna(src, base)
        except Exception as e:  # una foto difficile non ferma le altre
            ris[base] = 0.0
    print(json.dumps(ris))

if __name__ == '__main__':
    if sys.argv[1] == '--lotto':
        lotto(sys.argv[2])
    else:
        print(round(scontorna(sys.argv[1], sys.argv[2]), 3))
