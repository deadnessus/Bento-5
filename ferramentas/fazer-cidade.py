#!/usr/bin/env python3
"""Monta as texturas da cidade e da praia a partir de fotos do Poly Haven (CC0).

Uso: python3 ferramentas/fazer-cidade.py <pasta com as fotos>
Panoramas (1k, .hdr): comfy_cafe, decor_shop, gear_store, witsand_woolshop, warm_bar, warm_restaurant, colorful_studio, cinema_lobby,
lythwood_room, relax_inn_seaview_suite, reading_room, kiara_interior. Fotos (1k): sand_02 (cor, nor). Sai em texturas/:
  interiores-cor.jpg               oito lojas (512 x 256, em duas colunas) e, embaixo, quatro salas (256 x 256), vistas da janela
  pedra-cor.jpg, pedra-relevo.jpg  pedra portuguesa, desenhada por conta. cor: R = claro da pedra, G e B = para que lado fica o meio dela
                                   (com isso o desenho do calçadão segue as pedras); relevo: R e G = inclinação, B = 0 no rejunte e 1 na pedra
  areia-cor.jpg, areia-relevo.jpg  areia clara, pisada
"""
import os, sys
import numpy as np
from PIL import Image

F, D = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'texturas')

def panorama(f):
    b = open(f, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); _, h, _, w = b[i:j].split(); h, w, p = int(h), int(w), j + 1; o = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        assert b[p] == 2 and b[p + 1] == 2; p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = b[p]; p += 1
                if n > 128: n -= 128; o[y, x:x + n, c] = b[p]; p += 1
                else: o[y, x:x + n, c] = np.frombuffer(b, np.uint8, n, p); p += n
                x += n
    return o[..., :3] * np.exp2(o[..., 3:].astype(np.float32) - 136)

def vista(n, lado, baixo, abre, w, h, claro=0.26):
    """A foto de quem olha para dentro: lado e baixo em graus; abre: o ângulo na horizontal."""
    a = panorama(os.path.join(F, n + '.hdr')); H, W = a.shape[:2]; f = 0.5 / np.tan(np.radians(abre) / 2); S = 2
    x, y = np.meshgrid((np.arange(w * S) + 0.5) / (w * S) - 0.5, -((np.arange(h * S) + 0.5) / (h * S) - 0.5) * h / w); d = np.stack([x, y, np.full_like(x, f)], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True)
    p = np.radians(baixo); d = np.stack([d[..., 0], d[..., 1] * np.cos(p) + d[..., 2] * np.sin(p), d[..., 2] * np.cos(p) - d[..., 1] * np.sin(p)], -1)
    u = ((np.arctan2(d[..., 0], d[..., 2]) + np.radians(lado)) / (2 * np.pi) + 0.5) % 1 * W - 0.5; v = (0.5 - np.arcsin(np.clip(d[..., 1], -1, 1)) / np.pi) * H - 0.5
    x0, y0 = np.floor(u).astype(int), np.floor(v).astype(int); fx, fy = (u - x0)[..., None], (v - y0)[..., None]; g = lambda yy, xx: a[np.clip(yy, 0, H - 1), xx % W]
    c = (g(y0, x0) * (1 - fx) + g(y0, x0 + 1) * fx) * (1 - fy) + (g(y0 + 1, x0) * (1 - fx) + g(y0 + 1, x0 + 1) * fx) * fy; c = c.reshape(h, S, w, S, 3).mean((1, 3))
    k = claro / np.exp(np.log(c @ np.array([0.3, 0.6, 0.1]) + 1e-4).mean()); q = c * k; q = (q * (2.51 * q + 0.03)) / (q * (2.43 * q + 0.59) + 0.14); return Image.fromarray((np.clip(q, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))

LOJAS = [('comfy_cafe', -62, -7, 84), ('decor_shop', 108, -6, 84), ('gear_store', 24, -6, 84), ('witsand_woolshop', 98, -2, 84), ('warm_bar', -158, -6, 88), ('warm_restaurant', -128, -6, 88), ('colorful_studio', 12, -8, 88), ('cinema_lobby', 150, -6, 88)]
SALAS = [('lythwood_room', -158, -6, 72), ('relax_inn_seaview_suite', 112, -6, 72), ('reading_room', 92, -6, 72), ('kiara_interior', 176, -4, 72)]
A = Image.new('RGB', (1024, 1280))
for i, (n, l, b, a) in enumerate(LOJAS): A.paste(vista(n, l, b, a, 512, 256), (i % 2 * 512, i // 2 * 256))
for i, (n, l, b, a) in enumerate(SALAS): A.paste(vista(n, l, b, a, 256, 256), (i * 256, 1024))
A.save(os.path.join(D, 'interiores-cor.jpg'), quality=80)

# ---- pedra portuguesa: 26 x 26 pedrinhas em 1,6 m, cada uma com um contorno torto ----
N, K = 1024, 26; r = np.random.default_rng(4); pt = (np.stack(np.meshgrid(np.arange(K), np.arange(K)), -1) + 0.5 + (r.random((K, K, 2)) - 0.5) * 0.50) / K; cl = r.random((K, K)); incl = (r.random((K, K, 2)) - 0.5) * 0.30
def ruido(p):
    g = r.random((p, p)); x = np.arange(N) * p / N; i = x.astype(int); t = x - i; t = t * t * (3 - 2 * t); j = (i + 1) % p; a = g[:, i] * (1 - t) + g[:, j] * t; return a[i] * (1 - t[:, None]) + a[j] * t[:, None]
y, x = np.mgrid[:N, :N] / N; x = x + (ruido(64) - 0.5) * 0.010; y = y + (ruido(64) - 0.5) * 0.010; cx, cy = np.floor(x * K).astype(int), np.floor(y * K).astype(int); d1 = np.full((N, N), 9.0); d2 = d1.copy(); qual = np.zeros((N, N), int); ox = d1.copy(); oy = d1.copy()
for dy in (-1, 0, 1):
    for dx in (-1, 0, 1):
        jx, jy = (cx + dx) % K, (cy + dy) % K; px = pt[jy, jx, 0] + np.floor((cx + dx) / K) - x; py = pt[jy, jx, 1] + np.floor((cy + dy) / K) - y; d = np.maximum(np.abs(px), np.abs(py)) * 0.55 + np.hypot(px, py) * 0.45; m = d < d1
        d2 = np.where(m, d1, np.minimum(d2, d)); ox, oy = np.where(m, px, ox), np.where(m, py, oy); qual = np.where(m, jy * K + jx, qual); d1 = np.where(m, d, d1)
b = (d2 - d1) * K; pedra = np.clip((b - 0.05) / 0.10, 0, 1); pedra = pedra * pedra * (3 - 2 * pedra); grao = ruido(256) * 0.5 + ruido(128) * 0.3 + ruido(40) * 0.2
alt = pedra * (0.72 + 0.20 * np.clip(b / 0.5, 0, 1) + 0.28 * cl.ravel()[qual] + 0.16 * (grao - 0.5)) + (incl.reshape(-1, 2)[qual] * np.stack([-ox, -oy], -1) * K).sum(-1) * pedra; gx = (np.roll(alt, -1, 1) - np.roll(alt, 1, 1)) * 1.7; gy = (np.roll(alt, -1, 0) - np.roll(alt, 1, 0)) * 1.7; l = 1 / np.sqrt(gx * gx + gy * gy + 1)
im = lambda *v: Image.fromarray(np.clip(np.stack(v, -1) * 255, 0, 255).astype(np.uint8)); luz = np.clip(0.60 + 0.30 * (cl.ravel()[qual] - 0.5) + 0.34 * (grao - 0.5), 0, 1)
im(luz, 0.5 + ox * K * 0.5, 0.5 - oy * K * 0.5).save(os.path.join(D, 'pedra-cor.jpg'), quality=82, subsampling=0); im(0.5 - gx * l * 0.5, 0.5 + gy * l * 0.5, pedra).save(os.path.join(D, 'pedra-relevo.jpg'), quality=80, subsampling=0)

# ---- areia ----
c = np.asarray(Image.open(os.path.join(F, 'sand_02_cor.jpg')).convert('RGB').resize((768, 768), Image.LANCZOS)).astype(float) / 255; c = c / c.mean((0, 1)); c = np.clip(1 + (c - 1) * 1.5, 0, 2) * np.array([0.800, 0.735, 0.625]); im(c[..., 0], c[..., 1], c[..., 2]).save(os.path.join(D, 'areia-cor.jpg'), quality=82)
n = np.asarray(Image.open(os.path.join(F, 'sand_02_nor.jpg')).convert('RGB').resize((768, 768), Image.LANCZOS)).copy(); n[..., 2] = 225; Image.fromarray(n).save(os.path.join(D, 'areia-relevo.jpg'), quality=82)
for n in ('interiores-cor', 'pedra-cor', 'pedra-relevo', 'areia-cor', 'areia-relevo'): print(n, os.path.getsize(os.path.join(D, n + '.jpg')) // 1024, 'KB')
