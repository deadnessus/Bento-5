// Materiais PBR e a iluminação da rua. As luzes não são as do three.js: a conta é feita aqui, dentro do shader,
// para a rua ter postes "infinitos", faróis e sirenes sem pesar no celular.
import * as THREE from 'three';

export const NPL = 6;    // luzes pontuais (sirenes, lanterna, nitro)
export const NFAROL = 3; // feixes (farol do jogador, das viaturas) e o holofote do helicóptero
export const NSOMBRA = 12;
export const POSTE = { x: 7.3, y: 8.75, passo: 36 };

const v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
const v3 = (n) => Array.from({ length: n }, () => new THREE.Vector3());

export const U = {
  uTempo: { value: 0 },
  uPoste: { value: new THREE.Color(1, 0.62, 0.3) },
  uPL: { value: v4(NPL) }, uPLc: { value: v3(NPL) },
  uFarol: { value: v4(NFAROL) },   // posição e força
  uFarolD: { value: v4(NFAROL) },  // direção e cosseno da borda
  uFarolC: { value: v3(NFAROL) },
  uSombra: { value: v4(NSOMBRA) }, uSombraT: { value: v3(NSOMBRA) },
  uRuido: { value: null },
  uPbr: { value: 1 },
  uPerto: { value: new THREE.Vector4() },  // câmera do jogo: carro colado nela fica transparente
  uReflexo: { value: null }, uReflexoM: { value: new THREE.Matrix4() }, uReflexoLiga: { value: 1 }, uReflexoMip: { value: 5 },
};

export const GLSL_UTIL = /* glsl */`
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 h23(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yzz)*p3.zyx); }
`;

const PARS = /* glsl */`
uniform float uTempo, uPbr;
uniform vec3 uPoste;
uniform vec4 uPL[${NPL}]; uniform vec3 uPLc[${NPL}];
uniform vec4 uFarol[${NFAROL}]; uniform vec4 uFarolD[${NFAROL}]; uniform vec3 uFarolC[${NFAROL}];
uniform sampler2D uRuido;
varying vec3 vMundo;
${GLSL_UTIL}
`;

const LUZES = /* glsl */`
{
  IncidentLight lz; lz.visible = true;
  #define ACENDE(LV, COR) { lz.direction = normalize((viewMatrix*vec4(LV,0.)).xyz); lz.color = COR; RE_Direct(lz, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
  for (int l=0; l<2; l++) {
    float lado = l==0 ? 1. : -1., desl = l==0 ? 0. : ${(POSTE.passo / 2).toFixed(1)};
    float k = floor((vMundo.z-desl)/${POSTE.passo.toFixed(1)});
    for (int i=0; i<2; i++) {
      vec3 L = vec3(lado*${POSTE.x}, ${POSTE.y}, desl + ${POSTE.passo.toFixed(1)}*(k+float(i))) - vMundo;
      float d2 = dot(L,L); vec3 D = L*inversesqrt(d2);
      float a = smoothstep(.22,.72,D.y+.05*lado*D.x*0.) ;
      if (a>0.) ACENDE(D, uPoste*(a*sombraRua*620./(d2+4.)))
    }
  }
  for (int i=0; i<${NPL}; i++) {
    vec3 L = uPL[i].xyz - vMundo; float d2 = dot(L,L), r = uPL[i].w;
    if (d2 < r*r) { float q = 1.-d2/(r*r); ACENDE(L, uPLc[i]*(q*q/(d2+.6))) }
  }
  for (int i=0; i<${NFAROL}; i++) if (uFarol[i].w > 0.) {
    vec3 L = uFarol[i].xyz - vMundo; float d2 = dot(L,L);
    vec3 D = L*inversesqrt(d2); float c = dot(-D, uFarolD[i].xyz), b = uFarolD[i].w;
    float a = smoothstep(b, mix(b,1.,.65), c);
    if (a>0.) ACENDE(D, uFarolC[i]*(a*a*uFarol[i].w/(d2+3.)))
  }
}
#include <lights_fragment_end>
`;

/** Liga a iluminação da rua num material padrão do three.js. t = trechos de shader extras. */
export function iluminar(mat, t = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, t.uniforms || {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMundo;\n${t.vPars || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${t.vNormal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${t.vCorpo || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 mundo_ = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          mundo_ = instanceMatrix*mundo_;
        #endif
        vMundo = (modelMatrix*mundo_).xyz;
        ${t.vFim || ''}`);
    let f = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}\n${t.fPars || ''}`)
      .replace('#include <map_fragment>', `float sombraRua = 1.; vec3 nLocal = vec3(0.); float rug_ = roughness, met_ = metalness;\n#include <map_fragment>\n${t.fCor || ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = rug_;`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = met_;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${t.fNormal || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${t.fBrilho || ''}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${t.fMat || ''}`)
      .replace('#include <lights_fragment_end>', LUZES)
      .replace('#include <opaque_fragment>', `${t.fFim || ''}\n#include <opaque_fragment>`);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => t.chave || mat.name || 'rua';
  return mat;
}

/** Textura de ruído que se repete sem emenda. R: manchas grandes; G: médias; B: grão; A: finas. */
export function criarRuido(sorte, N = 256) {
  const grade = (p) => { const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = sorte(); return g; };
  const liso = (t) => t * t * (3 - 2 * t);
  const camada = (p) => {
    const g = grade(p), o = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * p, fy = (y / N) * p, x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = liso(fx - x0), ty = liso(fy - y0), x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
      o[y * N + x] = (g[y0 * p + x0] * (1 - tx) + g[y0 * p + x1] * tx) * (1 - ty) + (g[y1 * p + x0] * (1 - tx) + g[y1 * p + x1] * tx) * ty;
    }
    return o;
  };
  const fbm = (ps) => { const o = new Float32Array(N * N); let a = 1, s = 0; for (const p of ps) { const c = camada(p); for (let i = 0; i < o.length; i++) o[i] += c[i] * a; s += a; a *= 0.55; } for (let i = 0; i < o.length; i++) o[i] /= s; return o; };
  const estica = (o) => { let a = 1, b = 0; for (const v of o) { if (v < a) a = v; if (v > b) b = v; } return o.map((v) => (v - a) / (b - a)); };
  const r = estica(fbm([4, 9, 18, 40])), g = estica(fbm([10, 21, 43, 86])), a = estica(fbm([32, 64, 128]));
  const d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { d[i * 4] = r[i] * 255; d[i * 4 + 1] = g[i] * 255; d[i * 4 + 2] = sorte() * 255; d[i * 4 + 3] = a[i] * 255; }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export function carregarTexturas(nomes, progresso) {
  const car = new THREE.TextureLoader(); let feitas = 0;
  const total = nomes.length * 2, T = {};
  const uma = (arq, cor) => car.loadAsync(`./texturas/${arq}.jpg`).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    progresso?.(++feitas / total); return t;
  });
  return Promise.all(nomes.flatMap((n) => [uma(`${n}-cor`, true).then((t) => { T[`${n}Cor`] = t; }), uma(`${n}-relevo`, false).then((t) => { T[`${n}Rel`] = t; })])).then(() => T);
}
