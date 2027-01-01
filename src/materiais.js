// Materiais PBR e a iluminação da rua. As luzes não são as do three.js: a conta é feita aqui, dentro do shader,
// para a rua ter postes "infinitos", faróis e sirenes sem pesar no celular.
import * as THREE from 'three';
import { POSTE, LUZ_POSTE } from './luzes.js';
import { GLSL_PONTE, TABELA } from './pista.js';
import { ACOSTAMENTO, TRILHO, BARREIRA, BOX, PISTA } from './config.js';

export const NPL = 8;    // luzes pontuais (lanterna, nitro, sirenes, bloqueio e as 2 das explosões)
export const NFAROL = 3; // feixes (farol do jogador, das viaturas) e o holofote do helicóptero
export const NSOMBRA = 12;
export const NBURACO = 6, NMANCHA = 3; // buracos e manchas de queimado à vista
export { POSTE, LUZ_POSTE };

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
  uPonteZ: { value: new THREE.Vector2(1e5, 1e5) }, // o meio das duas pontes à vista na cena
  uLarg: { value: new THREE.Vector4(0, 7, 3.5, 2) }, uIlhaZ: { value: v4(2) }, uCurvaI: { value: new THREE.Vector2(0, 0) }, // as ruas da corrida: largura, quarteirões do meio e a tabela das curvas
  uCurva: { value: (() => { const t = new THREE.DataTexture(new Float32Array(TABELA.n * 4), TABELA.n, 1, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })() },
  uGiro: { value: 0 }, uFaixas: { value: new THREE.Vector2(1e5, 1e5) }, // para onde a rua aponta agora; o z das faixas quadriculadas da largada e da chegada
  uLugar: { value: new THREE.Vector3(0, 0, 1e5) }, // bloco do acostamento e trecho da cidade no zero da cena; meio do box
  uPredios: { value: null },                     // altura dos prédios de cada lado, metro a metro: diz onde o sol chega e o que os vidros refletem
  uTrilho: { value: Array.from({ length: TRILHO.tiras }, () => 0) }, // borracha (+) e pedrisco (-) em cada tira da rua
  uAmasso: { value: v3(BARREIRA.max) },          // batidas na barreira: z, lado e fundura
  uChuva: { value: 0 }, uMolhado: { value: 1 },                        // 0: asfalto seco; 1: encharcado
  uSolD: { value: new THREE.Vector3(-0.50, 0.27, -0.82).normalize() }, uSolW: { value: new THREE.Vector3(-0.50, 0.27, -0.82).normalize() }, // uSolD: visto do carro (muda quando a rua faz curva); uSolW: no céu
  uSolC: { value: new THREE.Vector3() }, uSol: { value: 0 }, // sol: direção, cor e quanto dele ainda há
  uSolM: { value: new THREE.Matrix4() }, uSolN: { value: 0 }, uSolR: { value: new THREE.Vector4(1, 1, 0, 0.01) }, // uSolR: onde fica a casa do sol no quadro e o tamanho de um ponto dela
  // mapa de sombra do sol
  uBuraco: { value: v4(NBURACO) },               // x, z, raio e fundura (negativa: cratera seca, sem água)
  uMancha: { value: v4(NMANCHA) },               // x, z, raio e calor (0 a 1) do asfalto queimado
  uOleo: { value: v3(4) },                       // poças de óleo da corrida: x, z e raio
  uLonge: { value: 130 },                        // a partir de quantos metros a árvore 3D vira foto
  uPassos: { value: 14 },                        // passos do raio dentro do buraco
  uPbr: { value: 1 },
  uNormal: { value: 1 },                         // liga o mapa de normais
  uMapa: { value: null },                        // mapa de sombras: um quadro com uma casa por luz (postes e depois os feixes)
  uMapaC: { value: new THREE.Vector4(1, 1, 0, 0) }, // colunas, linhas, quantos postes, amostras (0: sombra desligada)
  uMapaP: { value: new THREE.Vector3(0.01, 0, 1) }, // tamanho de um ponto na casa, poste de referência e sentido do olhar
  uFarolM: { value: Array.from({ length: NFAROL }, () => new THREE.Matrix4()) }, uFarolN: { value: Array.from({ length: NFAROL }, () => new THREE.Vector2(0.5, 90)) },
  uPerto: { value: new THREE.Vector4(0, 0, 0, 0) },  // câmera do jogo: carro colado nela fica transparente
  uReflexo: { value: null }, uReflexoM: { value: new THREE.Matrix4() }, uReflexoLiga: { value: 1 }, uReflexoMip: { value: 5 },
};

/** O que um shader próprio precisa para acompanhar as curvas: junte aos uniforms e use GLSL_PONTE e curvar(). */
export const CURVO = Object.fromEntries(['uPonteZ', 'uLarg', 'uIlhaZ', 'uCurva', 'uCurvaI'].map((k) => [k, U[k]]));

/** Quantos metros de prédios cabem em uPredios (7 trechos) e a maior altura guardada. Uma linha: R e G, a fileira da frente (esquerda e direita); B e A, a de trás. */
export const PREDIOS = { comp: 7 * PISTA.trecho, alto: 160 };
// Onde fica cada coisa na rua: acostamento (0 zebra, 1 grama, 2 brita), praia ou centro, e se o sol chega. O sol está baixo: um raio sai
// do ponto na direção dele e vê se passa por cima dos prédios. Assim a sombra deles cruza a rua e sobe pela fachada do outro lado.
export const GLSL_LUGAR = /* glsl */`
uniform vec3 uLugar, uSolD, uSolC; uniform float uSol, uSolN; uniform mat4 uSolM; uniform sampler2D uPredios;
const int ACOST[${ACOSTAMENTO.desenho.length}] = int[${ACOSTAMENTO.desenho.length}](${[...ACOSTAMENTO.desenho].map((c) => 'zgb'.indexOf(c)).join(',')});
int acostamento(float z){ if (alturaRua(z)>.02 || abs(z-uLugar.z)<${(BOX.meio + 12).toFixed(1)}) return 0; return ACOST[int(mod(floor(-z/${ACOSTAMENTO.bloco.toFixed(1)})+uLugar.x,${ACOSTAMENTO.desenho.length}.)+.5)]; }
bool naOrla(float z){ return mod(-z/${PISTA.trecho.toFixed(1)}+uLugar.y,12.)<7.; }
vec4 predios(float z){ return texture2D(uPredios,vec2((${PISTA.trecho.toFixed(1)}-z)/${PREDIOS.comp.toFixed(1)},.5))*${PREDIOS.alto.toFixed(1)}; }
float solAqui(vec3 p){
  float l=uSolD.x<0.?-1.:1., q=max(abs(uSolD.x),.06), d=15.2+largo(p.z)-p.x*l, v=1.; vec2 k=vec2(uSolD.y,uSolD.z)/q;
  if (d>.5) { vec4 a=predios(p.z+k.y*d); float h=l<0.?a.r:a.g; if (h>.5) { float m=.35+d*.022; v=smoothstep(-m,m,p.y+k.x*d-h); } }
  float e=d+31.; if (e>.5) { vec4 a=predios(p.z+k.y*e); float h=l<0.?a.b:a.a; if (h>.5) { float m=.4+e*.022; v=min(v,smoothstep(-m,m,p.y+k.x*e-h)); } }
  return v;
}
`;
/** A barreira amassada: empurra para fora os pontos perto de cada batida. m: onde o ponto está na cena; ex: tamanho do eixo x da cópia. */
export const GLSL_AMASSO = /* glsl */`uniform vec3 uAmasso[${BARREIRA.max}];
float amasso(vec3 m){ float d=0.; for (int i=0;i<${BARREIRA.max};i++) if (uAmasso[i].z>0. && m.x*uAmasso[i].y>0.) { float k=(m.z-uAmasso[i].x)/2.1; d=max(d,uAmasso[i].z*exp(-k*k)); } return d*sign(m.x); }
`;

export const GLSL_UTIL = /* glsl */`
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 h23(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yzz)*p3.zyx); }
`;

// Lê o mapa de sombras. 1: a luz chega; 0: tem alguma coisa na frente. Vale para a rua, os carros, as fachadas e a névoa.
export const GLSL_SOMBRA = /* glsl */`
uniform highp sampler2DShadow uMapa; uniform vec4 uMapaC; uniform vec3 uMapaP; uniform mat4 uFarolM[${NFAROL}]; uniform vec2 uFarolN[${NFAROL}];
float casaDoMapa(int t, vec2 uv, float z, float n){
  int c=int(uMapaC.x+.5); vec2 g=vec2(float(t%c),float(t/c)); float p=uMapaP.x; uv=clamp(uv,vec2(p*2.),vec2(1.-p*2.));
  #define LE(ox,oy) texture(uMapa, vec3((g+uv+vec2(ox,oy)*p)/uMapaC.xy, z))
  if (n<1.5) return LE(0.,0.);
  if (n<3.) return (LE(.7,.5)+LE(-.7,-.5))*.5;
  return (LE(1.1,.45)+LE(-.45,1.1)+LE(-1.1,-.45)+LE(.45,-1.1))*.25;
}
// q: do poste até o ponto; m: número do poste, que também diz a casa dele (um a cada ${POSTE.passo / 2} m)
float sombraPoste(vec3 q, float m, float n){
  float h=-q.y-.06; if (h<${LUZ_POSTE.perto + 0.05}) return 1.;
  float d=uMapaP.y-uMapaP.z*m; if (d<0. || d>=uMapaC.z) return 1.; int t=int(mod(m,uMapaC.z)+.5);
  vec2 u=vec2(q.x,-q.z)/(h*${LUZ_POSTE.tan.toFixed(1)}); float e=max(abs(u.x),abs(u.y)); if (e>.98) return 1.;
  float z=${(LUZ_POSTE.longe / (LUZ_POSTE.longe - LUZ_POSTE.perto)).toFixed(6)}*(1.-${LUZ_POSTE.perto.toFixed(3)}/h);
  return mix(1., casaDoMapa(t,u*.5+.5,z,n), clamp(uMapaC.z-d,0.,1.)*smoothstep(.98,.84,e));
}
float sombraFarol(int i, vec3 p, float n){
  vec4 c=uFarolM[i]*vec4(p,1.); float a=uFarolN[i].x, b=uFarolN[i].y, w=c.w*.998-.05; if (w<=a || w>=b) return 1.;
  vec2 u=c.xy/c.w; if (max(abs(u.x),abs(u.y))>.99) return 1.;
  return casaDoMapa(int(uMapaC.z+.5)+i, u*.5+.5, b/(b-a)*(1.-a/w), n);
}
`;

/** A cor do céu no fim de tarde (Golden Hour), sem nuvens. O céu e a névoa usam a mesma conta: por isso o longe some na cor do horizonte. */
export const GLSL_TARDE = /* glsl */`
vec3 tarde(vec3 d, vec3 s){
  float y=max(d.y,0.), m=max(dot(normalize(vec3(d.x,y*.45,d.z)),normalize(vec3(s.x,s.y*.45,s.z))),0.), p=pow(m,5.);
  vec3 alto=mix(vec3(.42,.50,.63),vec3(.20,.29,.47),smoothstep(.16,.90,y)), meio=mix(vec3(.60,.53,.48),vec3(1.06,.62,.30),p), chao=mix(vec3(.84,.56,.35),vec3(1.70,.84,.25),p);
  vec3 c=mix(alto,meio,exp(-y*7.5)); c=mix(c,chao,exp(-y*11.)*.92); return c+vec3(1.9,.98,.26)*pow(m,30.)*.42*exp(-y*3.2);
}`;

/** O que a lataria e os vidros refletem em volta: asfalto, zebra, calçadão, guard-rail, prédios de um lado e, na praia, areia, mar e
 *  coqueiros, no lugar certo da rua. Por isso o reflexo corre pela pintura quando o carro anda. É uma conta só, sem desenhar a cena outra vez.
 *  p: o ponto do carro; r: para onde o reflexo aponta; borra: 0 no verniz (nítido) e 1 na tinta metálica (macio). alfa: quanto disso tapa o céu. */
export const GLSL_ESPELHO = /* glsl */`
vec4 ruaNoEspelho(vec3 p, vec3 r, float borra){
  float lado=r.x<0.?-1.:1., rx=max(abs(r.x),1e-3), px=p.x*lado, L=largo(p.z), foge=length(fwidth(r))+borra*.22;
  vec3 longe=mix(vec3(.050,.040,.050),tarde(normalize(vec3(r.x,.03,r.z)),uSolD),uSol), luzSol=uSolC*max(0.,-uSolD.x*lado)*.13, cor; float cobre=0.;
  // para baixo: asfalto, zebra, canteiro, calçada e, na praia, a areia
  float ch=smoothstep(foge*.5+.004,-foge*.5-.004,r.y); if (ch>0.) {
    float t=p.y/max(-r.y,.012), x=px+rx*t, z=p.z+r.z*t, w=foge*t+.02, praia=lado<0.&&naOrla(z)?1.:0.; vec3 rua=vec3(.034,.033,.036)*(.35+1.5*uSol)+uPoste*.030;
    float zeb=smoothstep(7.15+L-w,7.15+L+w,x)*smoothstep(7.75+L+w,7.75+L-w,x), li=smoothstep(-w,w,sin(z*3.1416))*(1.-smoothstep(.6,1.6,w))+.5*smoothstep(.6,1.6,w), ver=smoothstep(8.8+L-w,8.8+L+w,x), cal=smoothstep(10.6+L-w,10.6+L+w,x), are=praia*smoothstep(15.2+L-w,15.2+L+w,x);
    vec3 fora=mix(mix(vec3(.105,.120,.040),vec3(.34,.31,.27),cal),vec3(.50,.42,.30),are)*(.10+.85*uSol)+uPoste*.05; rua=mix(rua,fora,ver); rua=mix(rua,mix(vec3(.42,.035,.03),vec3(.55,.50,.46),li)*(.12+uSol)+uPoste*.08,zeb);
    cor=mix(rua,longe,1.-exp(-t*t*2.5e-5-t*.002)); cobre=1.; }
  // para cima: a fachada dos prédios, com janelas; onde não há prédio, os coqueiros contra o céu; e o guard-rail
  if (ch<1.) { vec3 c2=vec3(0.); float a2=0.;
    { float mo=.040+.018*sin(r.z*7.+lado)+.010*sin(r.z*17.), m=smoothstep(mo+foge*.5+.004,mo-foge*.5-.004,r.y); c2=mix(vec3(.030,.034,.040),mix(longe,vec3(.30,.31,.28),.55)*.78,uSol); a2=m; }
    float D=15.2+L-px, t=D/rx, y=p.y+r.y*t, z=p.z+r.z*t, w=foge*t+.05; vec4 pr=predios(clamp(z,-860.,140.)); float h=lado<0.?pr.r:pr.g, topo=h>.5?smoothstep(h+w,h-w,y):0.;
    if (topo>0.) { float cel=floor(z/19.+lado*5.), nit=1.-smoothstep(.55,1.7,w); vec2 g=vec2(z/3.3,(y-4.6)/3.1), q=fract(g), e=vec2(w)/vec2(3.3,3.1); vec3 s=h23(floor(g)+lado*31.);
      float jan=smoothstep(.20-e.x,.20+e.x,q.x)*smoothstep(.80+e.x,.80-e.x,q.x)*smoothstep(.24-e.y,.24+e.y,q.y)*smoothstep(.82+e.y,.82-e.y,q.y); jan=mix(.34,jan,nit)*step(4.6,y);
      vec3 par=mix(vec3(.40,.36,.31),vec3(.52,.49,.44),h11(cel))*(vec3(.40,.38,.44)*uSol+luzSol*solAqui(vec3(lado*(15.1+L),y,z))+.05)+uPoste*.035*exp(-max(y-4.,0.)*.09), jl=mix(mix(vec3(.05,.045,.05),vec3(1.05,.68,.38)*step(s.x,.42),1.-uSol),vec3(.12,.14,.18),uSol); vec3 f=mix(par,jl,jan); float loja=smoothstep(3.6+w,3.6-w,y); f=mix(f,mix(vec3(.9,.66,.42),vec3(.30,.27,.24),uSol)*mix(.7,step(.34,h11(floor(z/5.6)+lado*9.)),nit),loja*.8);
      c2=mix(c2,f,topo); a2=max(a2,topo); }
    { float tp=(9.9+L-px)/rx, yp=p.y+r.y*tp, zp=p.z+r.z*tp, wp=foge*tp+.05, d=abs(fract(zp/18.)-.5)*18., tr=smoothstep(.15+wp,.15-wp,d)*step(yp,8.)*min(1.,.30/wp), co=smoothstep(2.7+wp,1.0,length(vec2(d,(yp-8.3)*1.7))+(texture2D(uRuido,vec2(zp,yp)/4.).g-.5)*1.6)*.85; vec3 vd=mix(vec3(.12,.10,.08),vec3(.060,.080,.030),co)*(.12+.95*uSol)+luzSol*.06; float a=max(tr,co); c2=mix(c2,vd,a); a2=max(a2,a); }
    { float tm=(8.5+L-px)/rx, ym=p.y+r.y*tm, wm=foge*tm+.02, m=smoothstep(.42-wm,.42+wm,ym)*smoothstep(1.16+wm,1.16-wm,ym), sm=.5+.5*cos((ym-.62)*20.3); c2=mix(c2,(vec3(.30,.29,.28)*(.1+uSol)+luzSol*.5)*mix(.8,mix(.45,1.15,sm),1.-smoothstep(.04,.2,wm))+uPoste*.10,m); a2=max(a2,m); }
    { float nev=1.-exp(-t*t*7.0e-6-t*.0010); c2=mix(c2,longe,nev*topo); } cor=mix(c2,cor,ch); cobre=mix(a2,1.,ch); }
  return vec4(cor,cobre);
}
`;

export const GLSL_SOMBRA_SOL = /* glsl */`uniform vec4 uSolR;
// Sombra macia do sol: várias leituras em volta do ponto, em espiral, giradas a cada pixel para não formar degraus.
float solMacio(vec2 uv, float z, float n){
  vec2 b=vec2(0.,uSolR.z), e=uSolR.xy; float p=uSolR.w; uv=clamp(uv,vec2(p*4.),vec2(1.-p*4.));
  if (n<1.5) return texture(uMapa,vec3(b+uv*e,z));
  float g=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), s=0.; int q=n<3.?4:9;
  for (int i=0;i<q;i++) { float r=sqrt((float(i)+.5)/float(q))*(n<3.?2.0:3.1), a=float(i)*2.39996+g; s+=texture(uMapa,vec3(b+(uv+vec2(cos(a),sin(a))*r*p)*e,z)); } return s/float(q);
}
float sombraSol(vec3 p, float n){
  if (uSolN<.5) return 1.; vec4 c=uSolM*vec4(p,1.); vec2 u=abs(c.xy); float e=max(u.x,u.y); if (e>.99 || c.z>.999) return 1.;
  return mix(1., solMacio(c.xy*.5+.5, c.z*.5+.5-.0013, n), smoothstep(.99,.86,e));
}`;

// Relevo de um mapa de normais (n = xy do mapa, de -1 a 1) numa superfície com coordenadas uv, sem precisar de tangentes na malha.
const GLSL_RELEVO = /* glsl */`
vec3 relevo(vec3 N, vec3 P, vec2 uv, vec2 n){
  vec3 px=dFdx(P), py=dFdy(P); vec2 ux=dFdx(uv), uy=dFdy(uv); vec3 a=cross(py,N), b=cross(N,px);
  vec3 T=a*ux.x+b*uy.x, B=a*ux.y+b*uy.y; float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); return normalize(N+(T*n.x+B*n.y)*k*uNormal);
}
`;

/** Faz um mapa de normais a partir de um desenho de alturas (claro = alto, escuro = fundo). */
export function mapaDeNormais(canvas, forca = 2) {
  const w = canvas.width, h = canvas.height, d = canvas.getContext('2d').getImageData(0, 0, w, h).data, o = new Uint8Array(w * h * 4), k = forca / 255;
  for (let y = 0; y < h; y++) {
    const c = y * w, a = (y ? y - 1 : 0) * w, b = (y < h - 1 ? y + 1 : y) * w;
    for (let x = 0; x < w; x++) {
      const e = x ? x - 1 : 0, f = x < w - 1 ? x + 1 : x, nx = (d[(c + e) * 4] - d[(c + f) * 4]) * k, ny = (d[(b + x) * 4] - d[(a + x) * 4]) * k, l = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = ((h - 1 - y) * w + x) * 4;
      o[i] = 127.5 + nx * l * 127.5; o[i + 1] = 127.5 + ny * l * 127.5; o[i + 2] = 127.5 + l * 127.5; o[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(o, w, h); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

const PARS = /* glsl */`
uniform float uTempo, uPbr, uNormal;
uniform vec3 uPoste;
uniform vec4 uPL[${NPL}]; uniform vec3 uPLc[${NPL}];
uniform vec4 uFarol[${NFAROL}]; uniform vec4 uFarolD[${NFAROL}]; uniform vec3 uFarolC[${NFAROL}];
uniform sampler2D uRuido;
varying vec3 vMundo, vOlho; varying float vGiro; // vOlho: do ponto até a câmera, já descontada a curva da rua; vGiro: quanto a rua virou ali
${GLSL_UTIL}
${GLSL_PONTE}
${GLSL_LUGAR}
${GLSL_SOMBRA}
${GLSL_SOMBRA_SOL}
${GLSL_RELEVO}
vec3 pos_; // o ponto que recebe a luz: quase sempre a superfície; num buraco, o fundo dele
// a pista da ponte tapa a luz dos postes para o que fica embaixo dela
float livreDaPonte(vec3 p, vec3 D){ float h=alturaRua(p.z); if (h<.6 || p.y>h-.5) return 1.; return smoothstep(15.2,15.8,abs(p.x+D.x*(h-p.y)/max(D.y,.05))-uLarg.x); }
`;

const LUZES = /* glsl */`
{
  IncidentLight lz; lz.visible = true; float nS = uMapaC.w; vec3 pS = pos_ + inverseTransformDirection(nonPerturbedNormal, viewMatrix)*.05;
  #define ACENDE(LV, COR) { lz.direction = normalize((viewMatrix*vec4(LV,0.)).xyz); lz.color = COR; RE_Direct(lz, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
  if (uSol>.01) { float a = dot(uSolD, inverseTransformDirection(nonPerturbedNormal, viewMatrix)) > -.1 ? solAqui(pos_) : 0.; if (a>.01) { a *= SOMBRA_LOCAL(uSolD)*mix(1.,sombraRua,.6); if (nS>.5) a *= sombraSol(pS, nS); ACENDE(uSolD, uSolC*a) } }
  if (uPoste.r>.02) for (int l=0; l<2; l++) {
    float lado = l==0 ? 1. : -1., desl = l==0 ? 0. : ${(POSTE.passo / 2).toFixed(1)};
    float k = floor((pos_.z-desl)/${POSTE.passo.toFixed(1)});
    for (int i=0; i<2; i++) {
      float zP = desl + ${POSTE.passo.toFixed(1)}*(k+float(i)); vec3 L = vec3(lado*posteX(zP), ${POSTE.y}+alturaRua(zP), zP) - pos_;
      float d2 = dot(L,L); vec3 D = L*inversesqrt(d2);
      float a = smoothstep(.30,.92,D.y); // mais forte embaixo do poste, para a sombra ficar definida
      if (a>0.) {
        a *= livreDaPonte(pos_, D)*SOMBRA_LOCAL(D);
        if (nS>.5) a *= sombraPoste(pS-L-pos_, 2.*(k+float(i))+float(l), nS);
        ACENDE(D, uPoste*(a*sombraRua*(860.+90.*uLarg.x)/(d2+4.)))
      }
    }
  }
  for (int i=0; i<${NPL}; i++) {
    #ifdef SEM_PL0
    if (i==0) continue;
    #endif
    vec3 L = uPL[i].xyz - pos_; float d2 = dot(L,L), r = uPL[i].w;
    if (d2 < r*r) { float q = 1.-d2/(r*r); ACENDE(L, uPLc[i]*(q*q/(d2+.6))) }
  }
  for (int i=0; i<${NFAROL}; i++) if (uFarol[i].w > 0.) {
    vec3 L = uFarol[i].xyz - pos_; float d2 = dot(L,L);
    vec3 D = L*inversesqrt(d2); float c = dot(-D, uFarolD[i].xyz), b = uFarolD[i].w;
    float a = smoothstep(b, mix(b,1.,.65), c);
    if (a>0.) { a *= a*SOMBRA_LOCAL(D); if (nS>.5) a *= sombraFarol(i, pS, nS); ACENDE(D, uFarolC[i]*(a*uFarol[i].w/(d2+3.))) }
  }
}
#include <lights_fragment_end>
`;

const VISTA = THREE.ShaderChunk.lights_fragment_begin.replace('normalize( vViewPosition )', 'normalize( mat3( viewMatrix )*vOlho )');

/** Liga a iluminação da rua num material padrão do three.js. t = trechos de shader extras. t.alarga: cenário que acompanha a largura da rua. */
export function iluminar(mat, t = {}) {
  mat.fog = false; // a névoa (cena.fog) entra depois, num passo só para a tela toda
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, t.uniforms || {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMundo, vOlho; varying float vGiro;\n${GLSL_PONTE}\n${t.vPars || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${t.vNormal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${t.vCorpo || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 mundo_ = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          mundo_ = instanceMatrix*mundo_;
        #endif
        vMundo = (modelMatrix*mundo_).xyz;
        ${t.vFim || ''}
        ${t.alarga ? `vMundo = ${t.alarga};` : ''}
        mvPosition = viewMatrix*vec4(vMundo,1.); { vec3 t_ = curvarT(vMundo, vGiro), o_ = cameraPosition-t_; float c_ = cos(vGiro), s_ = sin(vGiro); vOlho = vec3(c_*o_.x+s_*o_.z, o_.y, c_*o_.z-s_*o_.x); gl_Position = projectionMatrix*viewMatrix*vec4(t_,1.); }`); // a luz e a sombra são contadas na rua reta; só o desenho vai para o lugar da curva
    let f = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}\n${t.fPars || ''}\n#define SOMBRA_LOCAL(D) ${t.sombraLocal || '1.'}`)
      .replace('#include <map_fragment>', `pos_ = vMundo; float sombraRua = 1.; vec3 nLocal = vec3(0.); float rug_ = roughness, met_ = metalness;\n#include <map_fragment>\n${t.fCor || ''}\nnLocal *= uNormal;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = rug_;`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = met_;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${t.fNormal || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${t.fBrilho || ''}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${t.fMat || ''}`)
      .replace('#include <lights_fragment_begin>', VISTA)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${t.fEspelho || ''}`)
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
  const so = (n) => n.endsWith('*'), total = nomes.reduce((a, n) => a + (so(n) ? 1 : 2), 0), T = {}; // com * no fim: só a cor, sem relevo
  const uma = (arq, cor) => car.loadAsync(`./texturas/${arq}.jpg`).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    progresso?.(++feitas / total); return t;
  });
  return Promise.all(nomes.flatMap((q) => { const n = q.replace('*', ''); return [uma(`${n}-cor`, n !== 'pedra').then((t) => { T[`${n}Cor`] = t; }), ...(so(q) ? [] : [uma(`${n}-relevo`, false).then((t) => { T[`${n}Rel`] = t; })])]; })).then(() => T); // em pedra-cor não há cor, e sim contas
}
