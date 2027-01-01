#!/usr/bin/env python3
"""Monta as texturas das plantas a partir de fotos do Poly Haven (CC0): a grama do chão, o ramo de folhas das árvores, os tufos e a palmeira.

Uso: python3 ferramentas/fazer-folhas.py <pasta com as fotos> [palmeira]   (com a palavra palmeira, só ela é refeita)
Fotos (1k): grass_ground (Diffuse, nor_gl, Rough), island_tree_01 (leaves_diff, leaves_alpha, leaves_nor_gl),
grass_medium_02 (Diffuse, dry_diff, Alpha, nor_gl), palm_tree_bark (cor, nor). Sai em texturas/:
  grama-cor.jpg, grama-relevo.jpg   (relevo: R e G = inclinação, B = aspereza)
  folhas-cor.jpg, folhas-relevo.jpg (relevo: R e G = inclinação, B = recorte da folha)
  palmeira-cor.jpg, palmeira-relevo.jpg (de cima para baixo: duas folhas de palmeira deitadas e a casca do tronco, que se repete na horizontal)
As folhas ficam em quatro quadros: ramo de árvore | tufo verde / capim seco alto | tufo com flores.
"""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

F, D = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'texturas')
abre = lambda n, m='RGB': Image.open(os.path.join(F, n)).convert(m)
S, SO_PALMA = random.Random(7), 'palmeira' in sys.argv[2:]

# ---- grama do chão ----
abre('grass_ground_Diffuse.jpg').save(os.path.join(D, 'grama-cor.jpg'), quality=80)
n, r = np.asarray(abre('grass_ground_nor_gl.jpg')).copy(), np.asarray(abre('grass_ground_Rough.jpg', 'L'))
n[..., 2] = r
Image.fromarray(n).save(os.path.join(D, 'grama-relevo.jpg'), quality=78)

# ---- folhas e lâminas soltas ----
def recortes(cor, alfa, nor, minimo):
    """Cada folha da foto, separada das outras: (cor, recorte, inclinação)."""
    claro = np.asarray(cor).max(-1) > 34; alfa = Image.fromarray((np.asarray(alfa) * claro).astype(np.uint8)).filter(ImageFilter.MinFilter(3)); a = np.asarray(alfa) > 110; h, w = a.shape; L = [] # tira os restos pretos em volta das folhas
    p = np.zeros((h // 4, w // 4), bool); p[:] = a[:h // 4 * 4, :w // 4 * 4].reshape(h // 4, 4, w // 4, 4).any((1, 3)); v = np.zeros_like(p)
    for y0, x0 in zip(*np.nonzero(p)):
        if v[y0, x0]: continue
        pilha, ps = [(y0, x0)], []; v[y0, x0] = True
        while pilha:
            y, x = pilha.pop(); ps.append((y, x))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    q, z = y + dy, x + dx
                    if 0 <= q < p.shape[0] and 0 <= z < p.shape[1] and p[q, z] and not v[q, z]: v[q, z] = True; pilha.append((q, z))
        ys, xs = [q[0] for q in ps], [q[1] for q in ps]
        if len(ps) * 16 < minimo: continue
        m = Image.new('L', (p.shape[1], p.shape[0]), 0); mp = m.load()
        for y, x in ps: mp[x, y] = 255
        cx = (min(xs) * 4, min(ys) * 4, max(xs) * 4 + 4, max(ys) * 4 + 4); m = m.resize((w, h), Image.NEAREST).crop(cx)
        al = Image.fromarray(np.minimum(np.asarray(alfa.crop(cx)), np.asarray(m))); L.append((cor.crop(cx), al, nor.crop(cx)))
    return L

class Quadro:
    def __init__(s, lado): s.n = lado; s.cor = np.zeros((lado, lado, 3)); s.a = np.zeros((lado, lado)); s.inc = np.zeros((lado, lado, 2))
    def folha(s, f, x, y, alt, ang, luz=1.0, tom=(1, 1, 1), estreita=1.0, vira=(0, 0)):
        """Cola uma folha com o pé em (x, y), 'alt' pontos de altura, girada 'ang' graus (0 = em pé)."""
        c, a, no = f; k = alt / c.height; t = (max(2, int(c.width * k * estreita)), max(2, int(alt))); c, a, no = (i.resize(t, Image.LANCZOS) for i in (c, a, no))
        L = int(2 * math.hypot(*t)) + 4; base = lambda i, m: (lambda q: (q.paste(i, (L // 2 - t[0] // 2, L // 2 - t[1])), q.rotate(-ang, Image.BICUBIC))[1])(Image.new(m, (L, L)))
        c, a, no = np.asarray(base(c, 'RGB')) / 255.0, np.asarray(base(a, 'L')) / 255.0, np.asarray(base(no, 'RGB')) / 127.5 - 1
        x0, y0 = int(x) - L // 2, int(y) - L // 2; X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(s.n, x0 + L), min(s.n, y0 + L)
        if X1 <= X0 or Y1 <= Y0: return
        sl = (slice(Y0 - y0, Y1 - y0), slice(X0 - x0, X1 - x0)); d = (slice(Y0, Y1), slice(X0, X1)); c, a, no = c[sl], a[sl], no[sl]
        q = math.radians(ang); nx, ny = no[..., 0] * math.cos(q) + no[..., 1] * math.sin(q) + vira[0], -no[..., 0] * math.sin(q) + no[..., 1] * math.cos(q) + vira[1]
        m = np.clip(a * 1.35 - 0.15, 0, 1)[..., None]; s.cor[d] = s.cor[d] * (1 - m) + np.clip(c * luz * np.array(tom), 0, 1) * m; s.inc[d] = s.inc[d] * (1 - m) + np.stack([nx, ny], -1) * m; s.a[d] = np.maximum(s.a[d], m[..., 0])
    def risco(s, pts, larg, cor):
        im = Image.new('L', (s.n, s.n), 0); ImageDraw.Draw(im).line(pts, fill=255, width=int(larg)); m = (np.asarray(im) / 255.0)[..., None]; s.cor = s.cor * (1 - m) + np.array(cor) * m; s.a = np.maximum(s.a, m[..., 0])
    def pronto(s, lado):
        """Espalha a cor para fora do recorte (sem isso aparece uma borda escura de longe) e reduz."""
        c, a = s.cor.copy(), s.a.copy(); cheio = a > 0.5; peso = cheio.astype(float); soma = c * peso[..., None]; media = soma.sum((0, 1)) / max(1, peso.sum()); fora = np.tile(media, (s.n, s.n, 1))
        for raio in (24, 10, 4, 2): # do borrado para o nítido
            sm = np.stack([np.asarray(Image.fromarray((soma[..., i] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(raio))) / 255.0 for i in range(3)], -1); pm = np.asarray(Image.fromarray((peso * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(raio))) / 255.0; k = np.clip(pm * 6, 0, 1)[..., None]; fora = fora * (1 - k) + (sm / np.maximum(pm, 1e-3)[..., None]) * k
        m = np.clip(a, 0, 1)[..., None]; c = c * m + fora * (1 - m); inc = s.inc * m
        im = lambda v: Image.fromarray(np.clip(v * 255, 0, 255).astype(np.uint8)).resize((lado, lado), Image.LANCZOS)
        return im(c), im(np.concatenate([inc * 0.5 + 0.5, a[..., None]], -1))

folhas = recortes(abre('island_tree_01_leaves_diff.jpg'), abre('island_tree_01_leaves_alpha.png', 'L'), abre('island_tree_01_leaves_nor_gl.jpg'), 9000)
lam = recortes(abre('grass_medium_02_Diffuse.jpg'), abre('grass_medium_02_Alpha.png', 'L'), abre('grass_medium_02_nor_gl.jpg'), 2500); lam = [f for f in lam if f[0].height > 2 * f[0].width]
secas = recortes(abre('grass_medium_02_dry_diff.jpg'), abre('grass_medium_02_Alpha.png', 'L'), abre('grass_medium_02_nor_gl.jpg'), 2500); secas = [f for f in secas if f[0].height > 2 * f[0].width]
def ponta(f):
    """Afina a ponta da lâmina: na foto algumas estão cortadas."""
    c, a, n = f; m = np.asarray(a).astype(float); h = m.shape[0]; xs = np.arange(m.shape[1]); topo = int(h * 0.45)
    for y in range(topo):
        s = m[y].sum()
        if s < 1: continue
        meio = (m[y] * xs).sum() / s; larg = s / 255 / 2 * (y / topo) ** 0.8 + 0.6; m[y] *= np.clip(larg - np.abs(xs - meio) + 0.5, 0, 1)
    return c, Image.fromarray(m.astype(np.uint8)), n
lam, secas = [ponta(f) for f in lam], [ponta(f) for f in secas]
print(len(folhas), 'folhas;', len(lam), 'lâminas')
N = 768

if not SO_PALMA:
    # 1) ramo: galhinhos que saem do meio, com folhas em camadas (as de baixo mais escuras)
    ramo = Quadro(N); galhos = []
    for i in range(15):
        a = i * 2.39996 + S.random() * 0.5; r = N * (0.29 + 0.17 * S.random()); x, y, d, pts = N * 0.5, N * 0.52, a, [(N * 0.5, N * 0.52)]
        for _ in range(6): d += (S.random() - 0.5) * 0.5; x += math.cos(d) * r / 6; y += math.sin(d) * r / 6; pts.append((x, y))
        galhos.append(pts)
    for camada in range(3):
        for pts in galhos:
            if camada < 2: ramo.risco(pts, 7 - camada * 2, (0.20, 0.15, 0.10))
            for k in range(1, len(pts)):
                for lado in (-1, 1):
                    if S.random() < 0.12: continue
                    (x0, y0), (x1, y1) = pts[k - 1], pts[k]; t = S.random(); x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t; rumo = math.degrees(math.atan2(x1 - x0, -(y1 - y0))); ang = rumo + lado * (25 + S.random() * 60)
                    luz = (0.62, 0.95, 1.25)[camada] * (0.82 + 0.36 * S.random()); q = S.random(); tom = (0.86, 1.0, 0.80) if q < 0.7 else (1.05, 1.0, 0.70)
                    ramo.folha(S.choice(folhas), x, y, N * (0.085 + 0.045 * S.random()), ang, luz, tom, 0.8 + 0.3 * S.random(), ((S.random() - 0.5) * 0.9, (S.random() - 0.5) * 0.9))

    def tufo(L, quantas, alto, abre_, tom, luz=1.0, fino=0.42):
        q = Quadro(N); idx = list(range(quantas)); S.shuffle(idx)
        for i, n in enumerate(idx):
            u = (n + S.random()) / quantas * 2 - 1; x = N * (0.5 + u * 0.36 + (S.random() - 0.5) * 0.05); fr = i / quantas
            h = N * alto * (0.45 + 0.55 * S.random()) * (1 - 0.35 * u * u); q.folha(S.choice(L), x, N * 0.995, h, u * abre_ + (S.random() - 0.5) * 26, luz * (0.55 + 0.6 * fr) * (0.85 + 0.3 * S.random()), tom, fino * (0.7 + 0.6 * S.random()), ((S.random() - 0.5) * 0.8, 0))
        e = np.linspace(0, 1, N)[:, None, None]; q.cor *= 1 - 0.55 * np.clip((e - 0.55) / 0.45, 0, 1); return q # o pé do tufo é mais escuro
    verde = tufo(lam, 170, 0.80, 34, (0.82, 1.0, 0.62), 1.05)
    seco = tufo(secas, 120, 0.97, 20, (0.98, 0.95, 0.70), 1.15, 0.34)
    flor = tufo(lam, 150, 0.70, 32, (0.80, 1.0, 0.60), 1.0)
    for i in range(17): # margaridas e flores amarelas
        x, y, r = N * (0.18 + 0.64 * S.random()), N * (0.26 + 0.34 * S.random()), N * (0.020 + 0.010 * S.random()); am = i % 3 == 0; im = Image.new('L', (N, N), 0); g = ImageDraw.Draw(im)
        flor.risco([(x, y), (x + (N / 2 - x) * 0.12, N * 0.8)], 3, (0.22, 0.30, 0.10))
        for p in range(9): a = p * 6.2832 / 9; g.ellipse([x + math.cos(a) * r * 0.75 - r * 0.42, y + math.sin(a) * r * 0.55 - r * 0.34, x + math.cos(a) * r * 0.75 + r * 0.42, y + math.sin(a) * r * 0.55 + r * 0.34], fill=255)
        m = (np.asarray(im) / 255.0)[..., None]; flor.cor = flor.cor * (1 - m) + np.array((0.92, 0.72, 0.12) if am else (0.90, 0.89, 0.82)) * m; flor.a = np.maximum(flor.a, m[..., 0])
        im = Image.new('L', (N, N), 0); ImageDraw.Draw(im).ellipse([x - r * 0.38, y - r * 0.30, x + r * 0.38, y + r * 0.30], fill=255); m = (np.asarray(im) / 255.0)[..., None]; flor.cor = flor.cor * (1 - m) + np.array((0.72, 0.42, 0.05)) * m; flor.a = np.maximum(flor.a, m[..., 0])

    C, R = Image.new('RGB', (1024, 1024)), Image.new('RGB', (1024, 1024))
    for i, q in enumerate((ramo, verde, seco, flor)):
        c, r = q.pronto(512); C.paste(c, ((i % 2) * 512, (i // 2) * 512)); R.paste(r, ((i % 2) * 512, (i // 2) * 512))
    C.save(os.path.join(D, 'folhas-cor.jpg'), quality=84); R.save(os.path.join(D, 'folhas-relevo.jpg'), quality=86, subsampling=0)

# ---- palmeira: cada folha é uma haste com folíolos dos dois lados, feitos com as lâminas das fotos ----
def palma(velha):
    q = Quadro(2048); y0, L0 = 352, 2048; eixo = [(8 + 2000 * k / 40, y0 + 26 * math.sin(k / 40 * 2.2) * (1 if velha else -0.6)) for k in range(41)]; f = lambda u: np.interp(u, np.linspace(0, 1, 41), [p[1] for p in eixo])
    L = [(k, s, c) for c in (0, 1) for k in range(96) for s in (-1, 1)]; S.shuffle(L); L.sort(key=lambda p: p[2])
    for k, s, c in L:
        u = 0.07 + 0.925 * (k + S.random() * 0.8) / 96
        if velha and S.random() < 0.14: continue
        comp = 345 * min(1, 0.45 + u * 2.6) * (1 - max(0, u - 0.42) / 0.58 * 0.66) * (0.86 + 0.28 * S.random()); ab = (62 - 40 * u) + (S.random() - 0.5) * (22 if velha else 12)
        seco = velha and S.random() < 0.30; luz = (0.80, 1.18)[c] * (0.82 + 0.36 * S.random()); tom = (0.90, 1.0, 0.56) if not velha else (1.02, 0.98, 0.52)
        q.folha(S.choice(secas if seco else lam), 8 + 2000 * u, f(u), comp, 90 - ab if s < 0 else 90 + ab, luz, tom, 0.62 * (0.8 + 0.5 * S.random()), (0.0, 0.55 * (1 if s < 0 else -1) + (S.random() - 0.5) * 0.5))
    q.risco(eixo[:30], 15, (0.42, 0.44, 0.20)); q.risco(eixo[26:], 8, (0.38, 0.44, 0.18)); q.risco([(x, y - 3) for x, y in eixo[:30]], 5, (0.62, 0.62, 0.34))
    c, r = q.pronto(1024); return c.crop((0, 0, 1024, 352)), r.crop((0, 0, 1024, 352))
C, R = Image.new('RGB', (1024, 1024)), Image.new('RGB', (1024, 1024))
for i, v in enumerate((False, True)):
    for D0, im in zip((C, R), palma(v)): D0.paste(im, (0, i * 352))
casca, rel = abre('palm_tree_bark_cor.jpg'), np.asarray(abre('palm_tree_bark_nor.jpg')).astype(float) / 127.5 - 1 # deitada: o que era para cima vira para a direita
C.paste(casca.rotate(-90, expand=True).resize((1024, 320), Image.LANCZOS), (0, 704)); nx, ny = np.rot90(rel[..., 0], -1), np.rot90(rel[..., 1], -1)
R.paste(Image.fromarray(np.clip((np.stack([ny, -nx, np.ones_like(nx)], -1) * 0.5 + 0.5) * 255, 0, 255).astype(np.uint8)).resize((1024, 320), Image.LANCZOS), (0, 704))
C.save(os.path.join(D, 'palmeira-cor.jpg'), quality=84); R.save(os.path.join(D, 'palmeira-relevo.jpg'), quality=86, subsampling=0)
for n in ('grama', 'folhas', 'palmeira'): print(n, *(os.path.getsize(os.path.join(D, f'{n}-{t}.jpg')) // 1024 for t in ('cor', 'relevo')), 'KB')
