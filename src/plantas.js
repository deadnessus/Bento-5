// As plantas: árvores e moitas (em 3D de perto e em foto delas mesmas de longe), palmeiras, grama e flores dos canteiros, a
// vegetação da areia e as sombras compridas do fim de tarde. Tudo com instanciamento.
import * as THREE from 'three';
import { iluminar, U, GLSL_LUGAR } from './materiais.js';
import { Malha } from './carros.js';
import { GLSL_PONTE } from './pista.js';
import { GLSL_CHAO } from './relevo.js';
import { PISTA, BOX } from './config.js';

const C = PISTA.trecho, f = (v) => v.toFixed(4);

/** Onde há canteiro na beira da calçada: um a cada 18 m, com 13,2 m de comprimento. Não há em cima da ponte nem na frente do box. */
export const CANTEIRO = { passo: 18, meio: 6.6, x0: 9.0, x1: 10.5 };
export const GLSL_CANTEIRO = /* glsl */`
float canteiro(float x, float z){ if (alturaRua(z)>.03 || (x>0. && abs(z-uLugar.z)<${f(BOX.meio + 5)})) return -9.; float a=abs(x); return min(${f(CANTEIRO.meio)}-abs(mod(-z,${f(CANTEIRO.passo)})-9.), min(a-${f(CANTEIRO.x0)},${f(CANTEIRO.x1)}-a)); } // quantos metros para dentro da borda
`;

// ---------- árvores ----------
// O recorte das folhas: quadro do ramo em folhas-cor/relevo (quatro quadros: ramo, tufo verde, capim seco e tufo com flores).
const FORMAS = {
  redonda: { tronco: 2.5, meio: 5.7, raio: [2.7, 2.6], blocos: 14, quadro: [8.4, 10.0] },
  alta: { tronco: 2.7, meio: 6.9, raio: [2.05, 3.7], blocos: 16, quadro: [7.2, 12.4] },
  moita: { tronco: 0, meio: 0.62, raio: [1.25, 0.8], blocos: 7, quadro: [4, 2.2] },
};
export { FORMAS };
/** As listas de árvores do cenário: a forma, a semente do sorteio e os dois quadros dela em arvores-cor/relevo. */
export const ARVORES = { arvore: { forma: 'redonda', sorte: 11, fotos: [0, 1] }, alta: { forma: 'alta', sorte: 23, fotos: [2, 3] }, moita: { forma: 'moita', sorte: 5, fotos: [0, 0] } };
/** Uma árvore: tronco com galhos e uma copa de ramos de folhas. aMat.x: 0 madeira, 1 ramo, 2 miolo escuro; aCor.r: quanta luz chega ali dentro. */
export function geometriaArvore(sorte, forma) {
  const F = FORMAS[forma], m = new Malha(), V = (x, y, z) => new THREE.Vector3(x, y, z), meio = V(0, F.meio, 0), [rx, ry] = F.raio, um = [1, 1, 1];
  const galho = (a, b, r0, r1, lados = 7) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), lados, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); m.por(g, um, [0, 0, 0, 0]); };
  if (F.tronco) {
    const p1 = V(0.10, F.tronco * 0.55, -0.05), p2 = V(-0.02, F.tronco, 0.06); galho(V(0, -0.3, 0), V(0.03, 0.35, 0), 0.40, 0.25, 9); galho(V(0.03, 0.3, 0), p1, 0.25, 0.20, 9); galho(p1, p2, 0.20, 0.17, 9);
    for (let i = 0; i < 5; i++) { const a = i * 1.2566 + sorte() * 0.7, k = 0.40 + 0.25 * sorte(), q = V(Math.cos(a) * rx * k, F.meio - ry * (0.45 - 0.35 * sorte()), Math.sin(a) * rx * k), e = q.clone().add(V(Math.cos(a) * rx * 0.3, ry * 0.5, Math.sin(a) * rx * 0.3)); galho(p2, q, 0.12, 0.07, 6); galho(q, e, 0.07, 0.03, 5); }
    galho(p2, V(0.05, F.meio + ry * 0.45, 0), 0.14, 0.04, 6);
  }
  const miolo = new THREE.IcosahedronGeometry(1, 1); miolo.scale(rx * 0.60, ry * 0.62, rx * 0.60); miolo.translate(0, F.meio, 0); m.por(miolo, [0.2, 0, 0], [2, 0, 0, 0]);
  for (let b = 0; b < F.blocos; b++) { // a copa é feita de bolas de folhas menores: por isso o contorno fica irregular
    const t = (b + 0.5) / F.blocos, y = 1 - 1.78 * t, r = Math.sqrt(Math.max(0, 1 - y * y)), a = b * 2.39996 + sorte() * 0.5, fora = V(Math.cos(a) * r, y, Math.sin(a) * r), k = 0.60 + sorte() * 0.14, c = V(fora.x * rx * k, F.meio + fora.y * ry * k, fora.z * rx * k), rb = Math.min(rx, ry) * (0.46 + sorte() * 0.12);
    for (let i = 0; i < 9; i++) {
      const u = 1 - (2 * (i + 0.5)) / 9, v = Math.sqrt(1 - u * u), w = i * 2.39996 + b, n = V(Math.cos(w) * v, u, Math.sin(w) * v); if (n.dot(fora) < -0.30) continue;
      const p = c.clone().addScaledVector(n, rb * 0.72), l = rb * (0.78 + sorte() * 0.26), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n.clone().add(V(sorte() - 0.5, sorte() - 0.5, sorte() - 0.5).multiplyScalar(1.1)).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), sorte() * 6.283)), P = [], N = [];
      const e = V((p.x) / rx, (p.y - F.meio) / ry, p.z / rx).length(), ao = Math.min(1, Math.max(0.16, (e - 0.42) * 1.5)) * (0.55 + 0.45 * Math.min(1, Math.max(0, (p.y - F.meio) / ry * 0.6 + 0.6)));
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const s = V(x * l, z * l, 0).applyQuaternion(q).add(p), h = s.clone().sub(c).normalize().add(s.clone().sub(meio).divide(V(rx, ry, rx)).normalize()).normalize(); P.push(s.x, s.y, s.z); N.push(h.x, h.y, h.z); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); m.por(g, [ao, 0, 0], [1, 0, 0, 0]);
    }
  }
  return m.geometria();
}
// De perto a árvore é 3D; a partir de uLonge metros entra a foto dela. A troca é pontilhada, numa faixa curta. Quem fica longe da pista é sempre foto.
const GLSL_TROCA = 'uniform float uLonge; varying float vTroca; float troca(vec3 o){ return smoothstep(uLonge*.84,uLonge,length(o.xz-vec2(cameraPosition.x,cameraPosition.z))); }';
const PONTILHA = 'fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))';
/** Folhas: a cor do tom da árvore; tom.r acima de 0,9 é árvore florida (ipê). */
const COR_DA_FOLHA = 'vec3 pinta(vec3 c, vec3 t){ float l=dot(c,vec3(.3,.6,.1)); return t.r>.9 ? pow(t,vec3(1.5))*min(l*3.2,.64) : c*t; }';
export const TONS = [[0.72, 0.80, 0.55], [0.82, 0.80, 0.50], [0.58, 0.72, 0.55], [0.88, 0.76, 0.42], [1.0, 0.66, 0.05], [0.95, 0.36, 0.60]];
export function materialArvore(T) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide, alphaToCoverage: true }); mat.envMapIntensity = 0.55;
  return iluminar(mat, {
    chave: 'arvore', alarga: 'alargar(vMundo)', uniforms: { tCor: { value: T.folhasCor }, tRel: { value: T.folhasRel }, uLonge: U.uLonge },
    vPars: `attribute vec4 aMat; attribute vec3 aCor, iCor; varying vec4 vF; varying vec3 vTom; uniform float uTempo; ${GLSL_TROCA}`,
    vCorpo: 'vF=vec4(uv*.5+vec2(0.,.5),aMat.x,aCor.r); vTom=iCor; vTroca=troca(instanceMatrix[3].xyz); { float fa=instanceMatrix[3].z*.37+instanceMatrix[3].x, k=smoothstep(1.5,6.,position.y)*(aMat.x>.5&&aMat.x<1.5?1.:.35); transformed.x+=(sin(uTempo*1.1+fa)*.5+sin(uTempo*2.3+fa+position.z*1.4)*.35)*.055*k; transformed.y+=sin(uTempo*2.0+fa+position.x*1.6)*.03*k; } if (vTroca>=1.) transformed=vec3(0.,-9.,0.);',
    fPars: `uniform sampler2D tCor, tRel; varying vec4 vF; varying vec3 vTom; varying float vTroca; float folha_; vec2 inc_; ${COR_DA_FOLHA}`,
    fCor: `if (vTroca>0. && ${PONTILHA}<vTroca) discard; folha_=0.; inc_=vec2(0.);
      if (vF.z>1.5) { diffuseColor.rgb=vec3(.012,.018,.005)*(vTom.r>.9?vTom*6.:vec3(1.)); rug_=.95; }
      else if (vF.z>.5) { vec3 r_=texture2D(tRel,vF.xy).rgb; float a_=clamp((r_.b-.42)/max(fwidth(r_.b),.05)+.5,0.,1.); if (a_<.10) discard; diffuseColor.a=a_; diffuseColor.rgb=pinta(texture2D(tCor,vF.xy).rgb,vTom)*mix(.30,1.12,vF.w); inc_=(r_.xy*2.-1.)*.9; rug_=.58; folha_=1.; }
      else { float s_=texture2D(uRuido,vec2(atan(vMundo.x*3.,vMundo.z*3.)*.4+vMundo.x*.7+vMundo.z*.5,vMundo.y*.16)).a, s2=texture2D(uRuido,vec2(vMundo.x+vMundo.z,vMundo.y)*.8).g; diffuseColor.rgb=mix(vec3(.050,.034,.022),vec3(.165,.125,.090),s_)*(.6+.8*s2); inc_=vec2((s_-.5)*2.2,(s2-.5)*.8); rug_=.92; }`,
    fNormal: 'normal = relevo(normal, -vViewPosition, vF.z>.5?vF.xy:vec2(vMundo.x+vMundo.z,vMundo.y), inc_);',
    // a luz do sol atravessa as folhas quando a gente olha contra ela
    fBrilho: 'if (folha_>.5) totalEmissiveRadiance += diffuseColor.rgb*vec3(1.25,1.15,.45)*uSolC*vF.w*(.05+.42*pow(max(dot(-normalize(vOlho),uSolD),0.),3.))*uSol*solAqui(vMundo);',
  });
}

/** A árvore de longe: uma placa que olha sempre para a câmera, com a foto e o relevo da árvore 3D (feitas em ferramentas/fazer-arvores.mjs). */
export function geometriaFoto() { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); return g; }
export function materialFoto(T) { // iTam: largura, altura, quadro da foto (0 a 3) e 1 se ela nunca vira 3D
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, alphaToCoverage: true }); mat.envMapIntensity = 0.5;
  return iluminar(mat, {
    chave: 'arvore-foto', alarga: 'alargar(vMundo)', uniforms: { tCor: { value: T.arvoresCor }, tRel: { value: T.arvoresRel }, uLonge: U.uLonge },
    vPars: `attribute vec4 iTam; attribute vec3 iCor; varying vec2 vUvF; varying vec3 vTom, vLa; ${GLSL_TROCA}`,
    vCorpo: 'float th_; vec3 o_=instanceMatrix[3].xyz, t0_=curvarT(alargar(o_),th_), e_=cameraPosition-t0_; float c0=cos(th_), s0=sin(th_); vLa=normalize(vec3(c0*e_.x+s0*e_.z,0.,c0*e_.z-s0*e_.x)); vTroca=iTam.w>.5?1.:troca(o_); vUvF=vec2((uv.x+mod(iTam.z,4.))/4.,uv.y); vTom=iCor; transformed=vec3(vLa.z*position.x*iTam.x,position.y*iTam.y,-vLa.x*position.x*iTam.x); if (vTroca<=0.) transformed=vec3(0.,-9.,0.);',
    fPars: `uniform sampler2D tCor, tRel; varying vec2 vUvF; varying vec3 vTom, vLa; varying float vTroca; vec2 inc_; ${COR_DA_FOLHA}`,
    fCor: `vec3 r_=texture2D(tRel,vUvF).rgb; float a_=clamp((r_.b-.42)/max(fwidth(r_.b),.05)+.5,0.,1.); if (a_<.10 || ${PONTILHA}>=vTroca) discard; diffuseColor.a=a_; vec3 c_=texture2D(tCor,vUvF).rgb; diffuseColor.rgb=vUvF.y>.25?pinta(c_,vTom):c_; inc_=r_.xy*2.-1.; rug_=.75;`,
    fNormal: '{ vec3 la=normalize(vLa); normal=normalize((viewMatrix*vec4(vec3(la.z,0.,-la.x)*inc_.x+vec3(0.,1.,0.)*inc_.y+la*sqrt(max(.04,1.-dot(inc_,inc_))),0.)).xyz); nonPerturbedNormal=normal; }',
    fBrilho: 'totalEmissiveRadiance += diffuseColor.rgb*vec3(1.25,1.15,.45)*uSolC*(.05+.36*pow(max(dot(-normalize(vOlho),uSolD),0.),3.))*uSol*solAqui(vMundo);',
  });
}

/** A sombra comprida das árvores no chão, onde o mapa de sombras do sol já não alcança. Ela segue o relevo. iTam: largura, altura da árvore e deslocamento do desenho. */
export function geometriaSombraLonga() { const g = new THREE.PlaneGeometry(1, 1, 2, 7); g.translate(0, 0.5, 0); return g; }
export function materialSombraLonga() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: Object.fromEntries(['uPonteZ', 'uLarg', 'uIlhaZ', 'uCurva', 'uCurvaI', 'uLugar', 'uSolD', 'uSol', 'uSolN', 'uSolM', 'uRuido', 'uChuva', 'uSolC', 'uPredios'].map((k) => [k, U[k]])),
    vertexShader: `${GLSL_PONTE}${GLSL_LUGAR}${GLSL_CHAO} attribute vec3 iTam; varying vec4 vS; varying vec4 vR; void main(){
      vec3 o=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; vec2 d=-normalize(uSolD.xz); float comp=iTam.y*min(3.4,length(uSolD.xz)/max(uSolD.y,.05)); float v=position.y*1.02-.01, w=mix(.30,1.,smoothstep(.12,.42,v));
      vec2 p=o.xz+d*comp*v+vec2(-d.y,d.x)*position.x*iTam.x*1.15; vec3 P=alargar(vec3(p.x,0.,p.y)); float ab=abs(p.x);
      P.y=(ab<8.7?alturaRua(p.y)+.03:ab<15.2?alturaRua(p.y)+.19:chao(p.x,p.y))+.03; vS=vec4(position.x*2.,v,fract(o.z*.13+o.x*.07),ab); vR=vec4(p,solAqui(P+vec3(0.,.1,0.)),iTam.z); vec4 c=uSolM*vec4(P,1.); float e=max(abs(c.x),abs(c.y)); vS.w=uSolN<.5?1.:smoothstep(.84,.98,e); vec3 F=curvar(P); gl_Position=projectionMatrix*viewMatrix*vec4(F,1.); }`,
    fragmentShader: `varying vec4 vS; varying vec4 vR; uniform sampler2D uRuido; uniform float uSol, uChuva; void main(){
      float v=vS.y, n=texture2D(uRuido,vR.xy/7.+vS.z).g-.5, n2=texture2D(uRuido,vR.xy/2.2).a-.5; float copa=vR.w<.5 ? length(vec2(vS.x*1.02,(v-.64)/.36))+n*.55+n2*.22 : length(vec2(vS.x,(v-.86)/.20))*(.95+.45*cos(atan((v-.86)*5.,vS.x)*9.+vS.z*40.))+n*.4, tr=max(abs(vS.x)/.10,step(.5,v)*9.); float a=max(smoothstep(1.02,.72,copa),smoothstep(1.,.5,tr)*.9);
      a*=.62*uSol*(1.-.85*uChuva)*vS.w*vR.z; if (a<.004) discard; gl_FragColor=vec4(.018,.022,.035,a); }`,
  });
}

// ---------- grama e flores ----------
/** Tufos que acompanham o carro: grama e flores nos canteiros e, na praia, a vegetação da areia. A placa de vídeo decide onde e de que tamanho: nenhuma conta no processador. */
export function criarCapim(sorte, T, N = 5200) {
  const P = [], B = [], K = [], I = [];
  for (let i = 0; i < N; i++) {
    const praia = i % 10 > 5, lado = praia || i % 2 ? -1 : 1, x = praia ? -(15.7 + 6.3 * sorte() ** 1.2) : lado * (CANTEIRO.x0 + 0.06 + (CANTEIRO.x1 - CANTEIRO.x0 - 0.12) * sorte()), z = sorte() * C, sem = sorte(), a0 = sorte() * 3.1416;
    for (let k = 0; k < 2; k++) { const a = a0 + k * 1.45, cx = Math.cos(a), sx = Math.sin(a), b = P.length / 3; for (const [h, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(cx * h * 0.5, y, sx * h * 0.5); B.push(x, z, sem); K.push(h * 0.5 + 0.5, y); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aBase', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide, alphaToCoverage: true }); mat.envMapIntensity = 0.5;
  iluminar(mat, {
    chave: 'capim', alarga: 'alargar(vMundo)', uniforms: { tCor: { value: T.folhasCor }, tRel: { value: T.folhasRel } }, vPars: `${GLSL_LUGAR}${GLSL_CHAO}${GLSL_CANTEIRO} attribute vec3 aBase; varying vec4 vG; uniform float uTempo; uniform sampler2D uRuido;`,
    vCorpo: `float zc=cameraPosition.z, z0=mod(aBase.y-(zc-${f(C - 14)}),${f(C)})+zc-${f(C - 14)}, x0=aBase.x, ax0=abs(x0), sm=aBase.z; vec4 mn=textureLod(uRuido,vec2(x0,z0)/48.,0.); bool pr=ax0>15.2;
      float ok=1.-smoothstep(62.,118.,zc-z0), ch=pr?chao(x0,z0):alturaRua(z0)+.18; ok*=pr?(naOrla(z0)&&abs(ateAPonte(z0))>21.?smoothstep(.40,.56,mn.r*.55+mn.a*.45+.10*sm-.05*abs(ax0-17.6)):0.):smoothstep(.02,.10,canteiro(x0,z0)); if (ok<.12) ok=0.;
      float tipo=pr?(sm>.55?2.:1.):(mn.g>.52&&sm>.50?3.:1.), al=(tipo==2.?.58:tipo==3.?.38:pr?.46:.24)*(.65+.8*fract(sm*7.13)), la=(tipo==2.?.60:pr?.80:.56)*(.75+.6*fract(sm*3.71));
      transformed=vec3(position.x*la,position.y*al,position.z*la)*ok; { float ve=sin(uTempo*1.9+z0*.35+x0*.6)*.6+sin(uTempo*3.3+z0*1.1)*.3; transformed.x+=ve*.12*al*uv.y*uv.y*ok; } transformed+=vec3(x0,ok>0.?ch-.03:-9.,z0);
      vG=vec4(uv*.5*vec2(.98,.99)+vec2(tipo==2.?0.:.5,tipo==1.?.5:0.)+vec2(.005,.001),uv.y,fract(sm*5.3));`,
    fPars: 'uniform sampler2D tCor, tRel; varying vec4 vG; ',
    fCor: 'vec3 r_=texture2D(tRel,vG.xy).rgb; float a_=clamp((r_.b-.40)/max(fwidth(r_.b),.06)+.5,0.,1.); if (a_<.06) discard; diffuseColor.a=a_; diffuseColor.rgb=texture2D(tCor,vG.xy).rgb*mix(vec3(.66,.92,.42),vec3(.92,1.02,.50),vG.w)*mix(.50,1.,vG.z); rug_=.7; nLocal=vec3(r_.xy*2.-1.,0.);',
    fNormal: 'normal = normalize((viewMatrix*vec4(nLocal.x*.7,1.,-nLocal.y*.3,0.)).xyz);',
    fBrilho: 'totalEmissiveRadiance += diffuseColor.rgb*vec3(1.2,1.1,.5)*uSolC*vG.z*(.03+.40*pow(max(dot(-normalize(vOlho),uSolD),0.),3.))*uSol*solAqui(vMundo);',
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.layers.set(3); m.usar = (n) => { g.setDrawRange(0, Math.min(N, n) * 12); m.visible = n > 0; }; return m;
}

// ---------- palmeira ----------
/** Coqueiro: tronco com anéis, folhas arqueadas em V, algumas secas penduradas, e cocos. longe: a mesma forma com poucas faces. aMat.x: 0 tronco, 1 folha, 2 coco. */
export function geometriaPalmeira(sorte, longe = false) {
  const m = new Malha(), alt = 8.4, anel = longe ? 5 : 10, n = longe ? 3 : 9, P = [], N = [], uv = [], I = [], torto = (t) => Math.sin(t * 1.7) * 0.42;
  for (let i = 0; i <= n; i++) { const t = i / n, y = t * alt - 0.1, r = 0.145 * (1 - t * 0.30) + 0.13 * Math.exp(-t * 16) + (t > 0.94 ? 0.03 : 0); for (let k = 0; k <= anel; k++) { const a = (k / anel) * Math.PI * 2; P.push(torto(t) + Math.cos(a) * r, y, Math.sin(a) * r); N.push(Math.cos(a), 0, Math.sin(a)); uv.push(y / 1.6, 0.006 + 0.30 * (k / anel)); if (i < n && k < anel) { const b = i * (anel + 1) + k; I.push(b, b + anel + 1, b + 1, b + 1, b + anel + 1, b + anel + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); m.por(g, [1, 1, 1], [0, 0, 0, 0]);
  const topo = [torto(1), alt, 0], F = longe ? 15 : 25, seg = longe ? 4 : 7;
  for (let f0 = 0; f0 < F; f0++) {
    const u = f0 / F, a = f0 * 2.39996 + sorte() * 0.3, seca = u > 0.90, comp = (seca ? 2.7 : 3.9 - 0.5 * Math.abs(u - 0.45)) * (0.9 + sorte() * 0.2), meia = comp * 0.168, cima = seca ? -0.5 : 1.35 - u * 1.45 + (sorte() - 0.5) * 0.2, cai = seca ? 0.5 : 1.15 + u * 0.35 + sorte() * 0.25, V = [], W = [], J = []; let x = 0.06, y = seca ? -0.2 : 0.05 - u * 0.15, inc = cima;
    const v0 = seca || u > 0.72 ? 0.3125 : 0.65625, giro = (sorte() - 0.5) * 0.5;
    for (let i = 0; i <= seg; i++) { const t = i / seg, dobra = 0.42 + 0.35 * t, gi = giro * t; for (const s of [-1, 0, 1]) { const lz = s * meia * Math.cos(gi), ly = -Math.abs(s) * meia * dobra + s * meia * Math.sin(gi); V.push(x, y + ly, lz); W.push(t, v0 + 0.171875 * (1 + s * 0.995)); } if (i < seg) for (let k = 0; k < 2; k++) { const b = i * 3 + k; J.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } x += (Math.cos(inc) * comp) / seg; y += (Math.sin(inc) * comp) / seg; inc = Math.max(-1.45, inc - (cai / seg) * (0.55 + 0.9 * t)); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(W, 2)); q.setIndex(J); q.computeVertexNormals(); q.rotateY(a); q.translate(...topo); m.por(q, [0.55 + 0.45 * (1 - u), 0, 0], [1, 0, 0, 0]);
  }
  if (!longe) for (let k = 0; k < 7; k++) { const a = k * 0.9, c = new THREE.IcosahedronGeometry(0.125, 1); c.scale(1, 1.2, 1); c.translate(topo[0] + Math.cos(a) * 0.26, alt - 0.22 - (k % 2) * 0.16, Math.sin(a) * 0.26); m.por(c, [1, 0, 0], [2, 0, 0, 0]); }
  return m.geometria();
}
export function materialPalmeira(T) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide, alphaToCoverage: true }); mat.envMapIntensity = 0.6;
  return iluminar(mat, {
    chave: 'palmeira', alarga: 'alargar(vMundo)', uniforms: { tCor: { value: T.palmeiraCor }, tRel: { value: T.palmeiraRel } },
    vPars: 'attribute vec4 aMat; attribute vec3 aCor; varying vec4 vF; uniform float uTempo;',
    vCorpo: 'vF=vec4(uv,aMat.x,aCor.r); { float fa=instanceMatrix[3].z*.31+instanceMatrix[3].x, b_=position.y*position.y*.0011, r_=length(position.xz); transformed.x+=sin(uTempo*1.1+fa)*b_; transformed.z+=cos(uTempo*.8+fa)*b_*.6; if (aMat.x>.5) { transformed.y+=(sin(uTempo*2.3+fa+position.x*1.7+position.z)*.09+sin(uTempo*4.1+fa+position.z*2.3)*.03)*uv.x*uv.x; transformed.x+=sin(uTempo*1.7+fa+position.z)*.07*uv.x*uv.x; } }',
    fPars: 'uniform sampler2D tCor, tRel; varying vec4 vF; float folha_; vec2 inc_;',
    fCor: `folha_=0.; inc_=vec2(0.); if (vF.z>1.5) { diffuseColor.rgb=mix(vec3(.085,.105,.022),vec3(.16,.085,.030),step(.5,fract(vMundo.x*3.+vMundo.z*2.))); rug_=.45; } else { vec3 r_=texture2D(tRel,vF.xy).rgb; diffuseColor.rgb=texture2D(tCor,vF.xy).rgb; inc_=r_.xy*2.-1.;
      if (vF.z>.5) { float a_=clamp((r_.b-.34)/max(fwidth(r_.b),.06)+.5,0.,1.); if (a_<.08) discard; diffuseColor.a=a_; diffuseColor.rgb*=vec3(.58,.80,.54)*mix(.42,1.,vF.w*smoothstep(-.05,.30,vF.x)); rug_=.50; folha_=1.; } else { diffuseColor.rgb*=vec3(.78,.74,.68)*mix(.75,1.,smoothstep(0.,1.2,vF.x)); rug_=.9; inc_*=1.3; } }`,
    fNormal: 'normal = relevo(normal, -vViewPosition, vF.xy, inc_);',
    fBrilho: 'if (folha_>.5) totalEmissiveRadiance += diffuseColor.rgb*vec3(1.0,1.08,.42)*uSolC*vF.w*(.03+.30*pow(max(dot(-normalize(vOlho),uSolD),0.),3.))*uSol*solAqui(vMundo);',
  });
}
