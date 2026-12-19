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

_p = None
def sessione_persone():
    # modello addestrato sulle persone: prende tutta la figura (camicia bianca compresa), non solo il viso
    global _p
    if _p is None:
        _p = new_session('u2net_human_seg')
    return _p

def solo_il_piu_grande(m):
    """Tiene solo la figura principale (la persona più grande): via le teste sullo sfondo e i pezzetti staccati."""
    a = np.asarray(m)
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 127).astype(np.uint8), 8)
    if n <= 2:
        return m
    k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    tieni = cv2.dilate((lab == k).astype(np.uint8), np.ones((9, 9), np.uint8))
    return Image.fromarray((a * tieni).astype(np.uint8))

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


def ritaglia(src, out, box=None, tipo='persona'):
    """Per le copertine: la persona intera scontornata (nessun limite di copertura), ritagliata stretta e con bordo pulito.
    Stampa la copertura (0 = niente soggetto riconoscibile)."""
    im = Image.open(src).convert('RGB')
    if box:  # riquadro della persona scelto dal regista della copertina (in frazioni 0-1): si lavora solo lì, con un po' di margine
        x1, y1, x2, y2 = box
        mx, my = (x2 - x1) * 0.06, (y2 - y1) * 0.04
        W, H = im.size
        im = im.crop((int(max(0, x1 - mx) * W), int(max(0, y1 - my) * H), int(min(1, x2 + mx) * W), int(min(1, y2 + my) * H)))
    if min(im.size) < 160:
        return 0.0
    im.thumbnail((2600, 2600))
    m = remove(im, session=sessione_persone() if tipo == 'persona' else sessione(), only_mask=True, post_process_mask=True)
    m = solo_il_piu_grande(m)
    a = np.asarray(m)
    cop = float((a > 127).mean())
    if cop < 0.04:
        return 0.0
    mm = m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.0))
    fg = im.copy(); fg.putalpha(mm)
    ys, xs = np.where(a > 40)
    pad = int(0.02 * max(im.size))
    box = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(im.width, xs.max() + pad), min(im.height, ys.max() + 1))
    fg.crop(box).save(out)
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
    elif sys.argv[1] == '--ritaglio':
        import json
        ris = {}
        for voce in json.load(open(sys.argv[2])):
            s_, o = voce[0], voce[1]
            try: ris[o] = round(ritaglia(s_, o, voce[2] if len(voce) > 2 else None, voce[3] if len(voce) > 3 else 'persona'), 3)
            except Exception: ris[o] = 0.0
        print(json.dumps(ris))
    else:
        print(round(scontorna(sys.argv[1], sys.argv[2]), 3))
