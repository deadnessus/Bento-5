// Tira a "foto" de cada árvore 3D do jogo, para desenhar as que estão longe com um retângulo só.
// Uso: node ferramentas/fazer-arvores.mjs   (rode de novo se mudar a árvore em src/plantas.js ou as folhas)
// Sai em texturas/: arvores-cor.jpg (a cor) e arvores-relevo.jpg (R e G: inclinação; B: recorte). Quatro quadros lado a lado: redonda, redonda de lado, alta, alta de lado.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), { chromium } = createRequire(import.meta.url)('playwright'), TIPO = { '.js': 'text/javascript', '.jpg': 'image/jpeg', '.html': 'text/html' };
const pagina = `<!doctype html><script type="importmap">{"imports":{"three":"/vendor/three/three.module.min.js","three/addons/loaders/GLTFLoader.js":"/vendor/three/GLTFLoader.min.js"}}</script><script type="module">
import * as THREE from 'three'; import { geometriaArvore, ARVORES, FORMAS } from '/src/plantas.js'; import { sorteador } from '/src/jogo.js';
const W = 1024, H = 1536, r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true }); r.setSize(W * 4, H); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0); r.autoClear = false;
const L = new THREE.TextureLoader(), [cor, rel] = await Promise.all(['cor', 'relevo'].map((n) => L.loadAsync('/texturas/folhas-' + n + '.jpg'))); for (const t of [cor, rel]) { t.anisotropy = 16; }
const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tCor: { value: cor }, tRel: { value: rel }, qual: { value: 0 } },
  vertexShader: 'attribute vec4 aMat; attribute vec3 aCor; varying vec4 vF; varying vec3 vN, vP; void main(){ vF=vec4(uv*.5+vec2(0.,.5),aMat.x,aCor.r); vN=normalize(mat3(modelMatrix)*normal); vP=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
  fragmentShader: \`varying vec4 vF; varying vec3 vN, vP; uniform sampler2D tCor, tRel; uniform float qual; float h(vec2 p){ return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5); }
    void main(){ vec3 c, n=normalize(vN); if (n.z<0. && vF.z>.5) n.z=-n.z*.3; if (vF.z>1.5) c=vec3(.10,.125,.055); else if (vF.z>.5) { vec3 q=texture2D(tRel,vF.xy).rgb; if (q.b<.42) discard; c=texture2D(tCor,vF.xy).rgb*pow(mix(.30,1.12,vF.w),.4545); n=normalize(n+vec3((q.xy*2.-1.)*.7,0.)); } else { float s=h(vec2(atan(vP.x,vP.z)*9.,vP.y*5.)); c=mix(vec3(.27,.22,.17),vec3(.44,.39,.33),s); }
      gl_FragColor=vec4(qual<.5?c:n*.5+.5,1.); }\` });
const quadros = [['arvore', 0.4], ['arvore', 2.3], ['alta', 0.4], ['alta', 2.3]];
window.foto = (q) => { mat.uniforms.qual.value = q; r.setScissorTest(false); r.setViewport(0, 0, W * 4, H); r.clear(); r.setScissorTest(true);
  quadros.forEach(([n, a], i) => { const A = ARVORES[n], [w, h] = FORMAS[A.forma].quadro, cena = new THREE.Scene(), m = new THREE.Mesh(geometriaArvore(sorteador(A.sorte), A.forma), mat), cam = new THREE.OrthographicCamera(-w / 2, w / 2, h, 0, 0.1, 100); m.rotation.y = a; cena.add(m); cam.position.set(0, 0, 40); r.setViewport(i * W, 0, W, H); r.setScissor(i * W, 0, W, H); r.render(cena, cam); });
  return r.domElement.toDataURL('image/png'); };
window.pronto = true;
</script>`;
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') return s.setHeader('content-type', 'text/html').end(pagina); const f = path.join(RAIZ, u); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) return s.writeHead(404).end(); s.setHeader('content-type', TIPO[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(s); }).listen(0);
const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('erro', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 500)));
await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.pronto', null, { timeout: 40000 });
const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'arvores-')); for (const q of [0, 1]) fs.writeFileSync(path.join(tmp, `${q}.png`), Buffer.from((await p.evaluate((k) => window.foto(k), q)).split(',')[1], 'base64')); await b.close(); srv.close();
// reduz 4 vezes, espalha a cor para fora do recorte e grava
execFileSync('python3', ['-I', '-c', `
import sys; import numpy as np; from PIL import Image, ImageFilter
T,D=sys.argv[1:3]; c,n=(np.asarray(Image.open(f'{T}/{k}.png').convert('RGBA')).astype(np.float32)/255 for k in (0,1)); R=4
red=lambda a: a.reshape(a.shape[0]//R,R,a.shape[1]//R,R,a.shape[2]).mean((1,3)); a=c[...,3:]; A=red(a); C=red(c[...,:3]*a)/np.maximum(A,1e-3); N=red(n[...,:3]*a)/np.maximum(A,1e-3); ch=(A>.4).astype(np.float32); m=(C*ch).sum((0,1))/ch.sum(); F=np.tile(m,(*A.shape[:2],1)); b=lambda v,r: np.asarray(Image.fromarray((np.clip(v,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)/255
for r in (12,5,2,1):
    pm=b(ch[...,0],r)[...,None]; F=F+(b(C*ch,r)/np.maximum(pm,1e-2)-F)*np.clip(pm*6,0,1)
C=np.where(A>.75,C,F); N=np.where(A>.2,N,.5); im=lambda v: Image.fromarray((np.clip(v,0,1)*255+.5).astype(np.uint8)); im(C).save(D+'/arvores-cor.jpg',quality=86); im(np.concatenate([N[...,:2],A],-1)).save(D+'/arvores-relevo.jpg',quality=88,subsampling=0)
im(np.concatenate([np.where(A>.42,C,np.array([.6,.75,.9]))],-1)).save(T+'/ver.png'); print(C.shape)`, tmp, path.join(RAIZ, 'texturas')], { stdio: 'inherit' });
for (const n of ['cor', 'relevo']) console.log(n, Math.round(fs.statSync(path.join(RAIZ, 'texturas', `arvores-${n}.jpg`)).size / 1024), 'KB'); console.log(tmp);
