// O campo em volta da pista: o relevo com morros e rio, a grama, as árvores (em 3D de perto e em foto delas mesmas de longe),
// o capim, as sombras compridas do fim de tarde, a arquibancada de concreto, as casas de fazenda e o guard-rail. Tudo com instanciamento.
import * as THREE from 'three';
import { iluminar, U, GLSL_LUGAR } from './materiais.js';
import { Malha, M4 as giro } from './carros.js';
import { GLSL_PONTE as GLSL_PONTE_ } from './pista.js';
import { BEIRA, GLSL_MONTE } from './relevo.js';
import { PISTA, PONTE, BOX } from './config.js';

const C = PISTA.trecho, f = (v) => v.toFixed(4), mix = (a, b, t) => a + (b - a) * t;

/** O chão: uma faixa que acompanha a pista (e a ponte) e, depois dela, o relevo. uv.x: 0 na faixa, 1 no relevo. */
export function geometriaCampo() {
  const NZ = 135, fila = (a) => 174 - (a < 78 ? a * 6 : 468 + (a - 78) * 12); // fileiras a cada 6 m; depois de 300 m, a cada 12
  const P = [], V = [], I = [], faixa = (X, tipo) => { const b = P.length / 3; for (let a = 0; a <= NZ; a++) for (const x of X) { P.push(x, 0, fila(a)); V.push(tipo, 0); } for (let a = 0; a < NZ; a++) for (let k = 0; k < X.length - 1; k++) { const i = b + a * X.length + k, j = i + X.length; I.push(i, i + 1, j, i + 1, j + 1, j); } };
  const X = [15.2, 17, 19.5, 23, 27, 32, 38, 45, 53, 62, 72, 84, 97, 107, 118, 150, 195, 250, 330, 410, 490]; // menos de 500: acima disso o x tem outro sentido (ver alargar)
  for (const l of [1, -1]) { const v = (L) => (l > 0 ? L : L.map((x) => -x).reverse()); faixa(v([8.7, 11.5, 15.2]), 0); faixa(v(X), 1); }
  for (const l of [1, -1]) { const b = P.length / 3; for (let a = 0; a <= NZ; a++) for (const y of [0, -0.2]) { P.push(l * 8.7, y, fila(a)); V.push(0, 1); } for (let a = 0; a < NZ; a++) { const i = b + a * 2; if (l > 0) I.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); else I.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); } } // a beirada da grama, ao lado do asfalto
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); return g;
}
/** O chão do meio, entre as duas pistas da corrida: a largura (x de -1 a 1) vem da conta da rua. */
export function geometriaIlha() {
  const P = [], V = [], I = [], NZ = 192; for (let a = 0; a <= NZ; a++) for (const x of [-1, -0.5, 0, 0.5, 1]) { P.push(x, 0, 174 - a * 6); V.push(0, 0); } for (let a = 0; a < NZ; a++) for (let k = 0; k < 4; k++) { const i = a * 5 + k, j = i + 5; I.push(i, i + 1, j, i + 1, j + 1, j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); return g;
}
export function materialCampo(T, ilha = false) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.92 }); mat.envMapIntensity = 0.55;
  return iluminar(mat, {
    chave: ilha ? 'campo-ilha' : 'campo', ...(ilha ? {} : { alarga: 'alargar(vMundo)' }), uniforms: { tCor: { value: T.gramaCor }, tRel: { value: T.gramaRel }, tTerra: { value: T.areiaCor }, tMuro: { value: T.paredeCor } },
    vPars: `${GLSL_LUGAR}${GLSL_MONTE} varying vec2 vBase;`,
    vNormal: ilha ? 'objectNormal=vec3(0.,1.,0.);' : 'float h_=0.; if (uv.x<.5) objectNormal=normalize(vec3(0.,1.,-ladeiraRua(position.z))); else { float x_=position.x, z_=position.z; h_=monte(x_,z_); objectNormal=normalize(vec3(h_-monte(x_+3.,z_),3.,h_-monte(x_,z_+3.))); }',
    vCorpo: ilha ? 'float i_=ilha(position.z); vBase=vec2(9.6+i_*(1.-abs(position.x)),0.); transformed.x*=max(i_-.02,0.); transformed.y=i_<.12?-.6:.16+.14*(1.-position.x*position.x)*min(i_*.3,1.);' : 'if (uCurvaI.y>.5) transformed.x=clamp(position.x,-118.,118.); vBase=vec2(position.x,uv.x); transformed.y=uv.x<.5?alturaRua(position.z)+.16+position.y:h_+.16*(1.-smoothstep(15.2,17.,abs(position.x)));',
    fPars: 'uniform sampler2D tCor, tRel, tTerra, tMuro; uniform float uMolhado; varying vec2 vBase; float verde_;',
    fCor: `
      vec2 q=vMundo.xz; float ax=abs(vBase.x), dv=length(vViewPosition), pt=1.-smoothstep(16.,75.,dv), md=1.-smoothstep(110.,300.,dv); verde_=1.;
      vec4 ru=texture2D(uRuido,q/72.), ru2=texture2D(uRuido,q/24.+.37);
      vec3 g1=texture2D(tCor,q/3.).rgb, g2=texture2D(tCor,vec2(q.y,-q.x)/8.+.3).rgb, rel=texture2D(tRel,q/3.).rgb;
      float fio=smoothstep(-.035,.030,g1.g-g1.r)*.6+smoothstep(-.035,.030,g2.g-g2.r)*.4, luz=mix(1.,dot(g1,vec3(3.2))*.55+dot(g2,vec3(3.2))*.45,md);
      float seco=clamp(smoothstep(.50,.80,ru.r*.6+ru.a*.4)*.75+smoothstep(.64,.82,ru2.g)*.35,0.,1.); // manchas de capim mais seco
      vec3 vd=mix(vec3(.060,.112,.018),vec3(.098,.142,.026),ru2.r), pl=vec3(.200,.172,.062); diffuseColor.rgb=mix(vd,pl,clamp(seco*.42+(1.-fio)*.26*md,0.,1.))*(.45+.55*luz);
      { float wz=fwidth(q.y), lis=smoothstep(-wz,wz,abs(fract(q.y/16.)-.5)*16.-4.); diffuseColor.rgb*=mix(1.,mix(.90,1.10,lis),(1.-smoothstep(2.,7.,wz))*smoothstep(9.,10.5,ax)*(1.-smoothstep(30.,46.,ax))); } // faixas de grama cortada
      // terra batida: encostada na mureta, nas marcas de roda do caminho de serviço e na margem do rio
      float te=smoothstep(10.0,8.9,ax+(ru2.g-.5)*2.0+(ru.g-.5)*1.4)*.85; vec3 tr=texture2D(tTerra,q/4.).rgb; tr=mix(vec3(.33),tr,.7)*vec3(.95,.70,.46)*(.75+.5*ru2.g);
      ${ilha ? '' : `if (vBase.y>.5) { float ro=exp(-pow((abs(ax-16.6)-.72)/.26,2.))*smoothstep(.34,.50,ru.g*.5+ru2.b*.1+.22)*step(vBase.x,0.); te=max(te,ro*.8); te=max(te,smoothstep(.10,-.55,vMundo.y)*step(abs(ateAPonte(q.y)),44.)); }`}
      te=clamp(te+(rel.b-.7)*te*1.2,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,tr,te); verde_=1.-te;
      rug_=mix(.93,.88,te); nLocal=vec3((rel.xy*2.-1.)*1.5*pt,0.);
      ${ilha ? '' : `{ // concreto em cima da ponte e no pátio do box
        float dp=abs(ateAPonte(q.y)), patio=step(0.,vBase.x)*step(abs(q.y-uLugar.z),${f(BOX.meio + 2)})*step(ax,28.), co=max(patio,vBase.y<.5?smoothstep(${f(PONTE.canal + 3)},${f(PONTE.canal + 2)},dp):0.);
        if (co>.01) { vec2 jt=abs(mod(q,vec2(4.,6.))-vec2(2.,3.)), wj=fwidth(q)+.01; float j=max(smoothstep(.03+wj.x,.01,jt.x),smoothstep(.03+wj.y,.01,jt.y))*pt; vec3 cc=pow(texture2D(tMuro,q/3.).rgb,vec3(1.15))*vec3(.50,.48,.44)*(.65+.6*ru2.r)*(1.-.45*j); diffuseColor.rgb=mix(diffuseColor.rgb,cc,co); rug_=mix(rug_,.72,co); nLocal*=1.-co*.8; verde_*=1.-co; } }`}
      { float ch_=smoothstep(.45,.95,uMolhado); diffuseColor.rgb*=1.-.35*ch_; rug_=mix(rug_,.55,ch_*.7); }
      if (uPbr<.5) { rug_=.95; nLocal=vec3(0.); diffuseColor.rgb=mix(tr,vec3(.10,.14,.03),verde_); }`,
    fNormal: 'normal = normalize(normal + (viewMatrix*vec4(nLocal.x,0.,-nLocal.y,0.)).xyz);',
    // contra o sol, a grama brilha por dentro
    fBrilho: 'totalEmissiveRadiance += diffuseColor.rgb*vec3(1.2,1.1,.55)*uSolC*verde_*(.018+.17*pow(max(dot(-normalize(vOlho),uSolD),0.),5.))*uSol;',
  });
}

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
    fBrilho: 'if (folha_>.5) totalEmissiveRadiance += diffuseColor.rgb*vec3(1.25,1.15,.45)*uSolC*vF.w*(.05+.42*pow(max(dot(-normalize(vOlho),uSolD),0.),3.))*uSol;',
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
    fBrilho: 'totalEmissiveRadiance += diffuseColor.rgb*vec3(1.25,1.15,.45)*uSolC*(.05+.36*pow(max(dot(-normalize(vOlho),uSolD),0.),3.))*uSol;',
  });
}

/** A sombra comprida das árvores no chão, onde o mapa de sombras do sol já não alcança. Ela segue o relevo. iTam: largura, altura da árvore e deslocamento do desenho. */
export function geometriaSombraLonga() { const g = new THREE.PlaneGeometry(1, 1, 2, 7); g.translate(0, 0.5, 0); return g; }
export function materialSombraLonga() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: Object.fromEntries(['uPonteZ', 'uLarg', 'uIlhaZ', 'uCurva', 'uCurvaI', 'uLugar', 'uSolD', 'uSol', 'uSolN', 'uSolM', 'uRuido', 'uChuva', 'uSolC'].map((k) => [k, U[k]])),
    vertexShader: `${GLSL_SOMBRA_LONGA_PARS()} attribute vec3 iTam; varying vec4 vS; varying vec2 vR; void main(){
      vec3 o=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; vec2 d=-normalize(uSolD.xz); float comp=iTam.y*min(3.4,length(uSolD.xz)/max(uSolD.y,.05)); float v=position.y*1.02-.01, w=mix(.30,1.,smoothstep(.12,.42,v));
      vec2 p=o.xz+d*comp*v+vec2(-d.y,d.x)*position.x*iTam.x*1.15; vec3 P=alargar(vec3(p.x,0.,p.y)); float ab=abs(p.x);
      P.y=(ab<8.7?alturaRua(p.y)+.03:ab<15.2?alturaRua(p.y)+.20:monte(p.x,p.y))+.05; vS=vec4(position.x*2.,v,fract(o.z*.13+o.x*.07),ab); vR=p; vec4 c=uSolM*vec4(P,1.); float e=max(abs(c.x),abs(c.y)); vS.w=uSolN<.5?1.:smoothstep(.84,.98,e); vec3 F=curvar(P); gl_Position=projectionMatrix*viewMatrix*vec4(F,1.); }`,
    fragmentShader: `varying vec4 vS; varying vec2 vR; uniform sampler2D uRuido; uniform float uSol, uChuva; void main(){
      float v=vS.y, n=texture2D(uRuido,vR/7.+vS.z).g-.5, n2=texture2D(uRuido,vR/2.2).a-.5; float copa=length(vec2(vS.x*1.02,(v-.64)/.36))+n*.55+n2*.22, tr=max(abs(vS.x)/.10,step(.5,v)*9.); float a=max(smoothstep(1.02,.72,copa),smoothstep(1.,.5,tr)*.9);
      a*=.62*uSol*(1.-.85*uChuva)*vS.w; if (a<.004) discard; gl_FragColor=vec4(.018,.022,.035,a); }`,
  });
}
function GLSL_SOMBRA_LONGA_PARS() { return `${GLSL_PONTE_}${GLSL_LUGAR}${GLSL_MONTE}`; }

// ---------- capim ----------
/** Tufos de capim e flores que acompanham o carro, da mureta até uns 26 m. A placa de vídeo decide onde e de que tamanho: nenhuma conta no processador. */
export function criarCapim(sorte, T, N = 5200) {
  const P = [], B = [], K = [], I = [];
  for (let i = 0; i < N; i++) {
    const lado = i % 2 ? 1 : -1, u = sorte(), x = lado * (8.95 + 17 * u * u), z = sorte() * C, sem = sorte(), a0 = sorte() * 3.1416;
    for (let k = 0; k < 2; k++) { const a = a0 + k * 1.45, cx = Math.cos(a), sx = Math.sin(a), b = P.length / 3; for (const [h, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(cx * h * 0.5, y, sx * h * 0.5); B.push(x, z, sem); K.push(h * 0.5 + 0.5, y); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aBase', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide, alphaToCoverage: true }); mat.envMapIntensity = 0.5;
  iluminar(mat, {
    chave: 'capim', alarga: 'alargar(vMundo)', uniforms: { tCor: { value: T.folhasCor }, tRel: { value: T.folhasRel } }, vPars: `${GLSL_LUGAR}${GLSL_MONTE} attribute vec3 aBase; varying vec4 vG; uniform float uTempo; uniform sampler2D uRuido;`,
    vCorpo: `float zc=cameraPosition.z, z0=mod(aBase.y-(zc-${f(C - 14)}),${f(C)})+zc-${f(C - 14)}, x0=aBase.x, ax0=abs(x0), sm=aBase.z; vec4 mn=textureLod(uRuido,vec2(x0,z0)/48.,0.);
      float dp=abs(ateAPonte(z0)), ok=1.-smoothstep(58.,112.,zc-z0); ok*=x0>0.&&abs(z0-uLugar.z)<${f(BOX.meio + 3)}?0.:1.; ok*=dp<${f(PONTE.canal + 4)}&&ax0<16.?0.:1.; ok*=x0<0.&&abs(abs(ax0-16.6)-.72)<.45?0.:1.; float ch=ax0<${f(BEIRA)}?alturaRua(z0)+.16:monte(x0,z0); ok*=smoothstep(-.9,-.3,ch);
      float tipo=mn.r>.70&&sm>.40?2.:mn.g>.60&&sm>.55?3.:1.; if (sm<.05) tipo=2.; float al=(tipo==2.?.62:tipo==3.?.42:.34)*(.65+.8*fract(sm*7.13)), la=(tipo==2.?.62:.74)*(.75+.6*fract(sm*3.71)); al*=mix(.62,1.15,smoothstep(8.9,12.,ax0));
      transformed=vec3(position.x*la,position.y*al,position.z*la)*ok; { float ve=sin(uTempo*1.9+z0*.35+x0*.6)*.6+sin(uTempo*3.3+z0*1.1)*.3; transformed.x+=ve*.10*al*uv.y*uv.y*ok; } transformed+=vec3(x0,ok>0.?ch-.03:-9.,z0);
      vG=vec4(uv*.5*vec2(.98,.99)+vec2(tipo==2.?0.:.5,tipo==1.?.5:0.)+vec2(.005,.001),uv.y,fract(sm*5.3));`,
    fPars: 'uniform sampler2D tCor, tRel; varying vec4 vG; ',
    fCor: 'vec3 r_=texture2D(tRel,vG.xy).rgb; float a_=clamp((r_.b-.40)/max(fwidth(r_.b),.06)+.5,0.,1.); if (a_<.06) discard; diffuseColor.a=a_; diffuseColor.rgb=texture2D(tCor,vG.xy).rgb*mix(vec3(.66,.92,.42),vec3(.92,1.02,.50),vG.w)*mix(.50,1.,vG.z); rug_=.7; nLocal=vec3(r_.xy*2.-1.,0.);',
    fNormal: 'normal = normalize((viewMatrix*vec4(nLocal.x*.7,1.,-nLocal.y*.3,0.)).xyz);',
    fBrilho: 'totalEmissiveRadiance += diffuseColor.rgb*vec3(1.2,1.1,.5)*uSolC*vG.z*(.03+.40*pow(max(dot(-normalize(vOlho),uSolD),0.),3.))*uSol;',
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.layers.set(3); m.usar = (n) => { g.setDrawRange(0, Math.min(N, n) * 12); m.visible = n > 0; }; return m;
}

// ---------- guard-rail, arquibancada e casas ----------
/** A chapa em W do guard-rail: 1 x 1 x 1. De perto tem 12 gomos, para poder amassar; de longe, 2. */
export function geometriaRail(NZ = 12) {
  const perfil = NZ < 3 ? [[0.1, -0.5], [-0.5, -0.33], [-0.5, -0.17], [0.42, 0], [-0.5, 0.17], [-0.5, 0.33], [0.1, 0.5]] : [[0.1, -0.5], [0.1, -0.44], [-0.5, -0.33], [-0.5, -0.17], [0.42, -0.06], [0.42, 0.06], [-0.5, 0.17], [-0.5, 0.33], [0.1, 0.44], [0.1, 0.5]], P = [], N = [], V = [], I = [];
  for (let k = 0; k < perfil.length - 1; k++) { const [x0, y0] = perfil[k], [x1, y1] = perfil[k + 1], ex = (x1 - x0) * 0.09, ey = (y1 - y0) * 0.31, c = Math.hypot(ex, ey), n = [-ey / c * 0.09, ex / c * 0.31], b = P.length / 3; for (let a = 0; a <= NZ; a++) for (const [x, y] of [[x0, y0], [x1, y1]]) { P.push(x, y, 0.5 - a / NZ); N.push(n[0], n[1], 0); V.push(a / NZ, y); } for (let a = 0; a < NZ; a++) { const i = b + a * 2; I.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); return g;
}
export const PLATEIA = { comp: 24, degraus: 12, x0: 19.0, dx: 0.86, dy: 0.42, y0: 1.5 };
/** Um pedaço de 24 m de arquibancada de concreto, do lado esquerdo da pista: x = 0 na frente e negativo para trás. */
export function geometriaArquibancada() {
  const { comp, degraus: D, dx, dy, y0 } = PLATEIA, m = new Malha(), conc = [0.56, 0.54, 0.50], cl = [0.62, 0.60, 0.56], cm = [1, 0, 0.85, 0], ban = [0.105, 0.085, 0.075], bm = [0, 0, 0.55, 0], tubo = [0.42, 0.43, 0.44], tm = [0, 0.8, 0.42, 0], fim = -D * dx, topo = y0 + D * dy, cano = (a, b, r = 0.03) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 6, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.por(g, tubo, tm); };
  for (let k = 0; k < D; k++) { const y = y0 + k * dy, x = -k * dx; m.por(new THREE.BoxGeometry(dx + 0.02, dy + 0.5, comp), k % 2 ? conc : cl, cm, giro(x - dx / 2, y - (dy + 0.5) / 2, 0)); // degraus
    for (const [z, w] of [[-8.35, 6.3], [0, 7.6], [8.35, 6.3]]) { m.por(new THREE.BoxGeometry(0.34, 0.07, w), ban, bm, giro(x - 0.52, y + 0.36, 0 + z)); m.por(new THREE.BoxGeometry(0.06, 0.32, w), ban, bm, giro(x - 0.70, y + 0.56, z)); m.por(new THREE.BoxGeometry(0.26, 0.32, w - 0.2), [0.30, 0.29, 0.27], [0, 0, 0.8, 0], giro(x - 0.54, y + 0.16, z)); }
    for (const z of [-4.45, 4.45]) m.por(new THREE.BoxGeometry(dx * 0.5, dy * 0.5, 1.1), cl, cm, giro(x - dx * 0.25, y + dy * 0.25, z)); } // escadas
  m.por(new THREE.BoxGeometry(0.30, y0 + 1.5, comp), cl, cm, giro(0.13, (y0 - 1.5) / 2 + 0.35, 0)); m.por(new THREE.BoxGeometry(0.28, topo + 2.6, comp), conc, cm, giro(fim - 0.14, topo / 2 - 0.2, 0));
  for (const l of [1, -1]) { // paredes dos lados, inclinadas como os degraus
    const s = new THREE.Shape(); s.moveTo(0.28, -1.6); s.lineTo(0.28, y0 + 0.55); s.lineTo(-0.6, y0 + 0.75); s.lineTo(fim, topo + 1.1); s.lineTo(fim - 0.28, topo + 1.1); s.lineTo(fim - 0.28, -1.6); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false }); g.translate(0, 0, l > 0 ? comp / 2 - 0.34 : -comp / 2); m.por(g, cl, cm);
    const z = l * (comp / 2 - 0.17); for (const h of [0.45, 0.9]) cano([0.1, y0 + 0.55 + h, z], [fim, topo + 1.0 + h, z]); for (let k = 0; k <= 5; k++) { const t = k / 5; cano([mix(0.1, fim, t), mix(y0 + 0.5, topo + 1.0, t), z], [mix(0.1, fim, t), mix(y0 + 1.45, topo + 1.9, t), z], 0.026); } }
  for (const h of [0.35, 0.75]) cano([0.13, y0 + 0.35 + h, -comp / 2], [0.13, y0 + 0.35 + h, comp / 2]); for (let k = 0; k <= 12; k++) cano([0.13, y0, -comp / 2 + k * 2], [0.13, y0 + 1.1, -comp / 2 + k * 2], 0.024);
  for (let k = 0; k <= 6; k++) m.por(new THREE.BoxGeometry(0.35, topo + 2.4, 0.4), conc, cm, giro(fim - 0.42, topo / 2 - 0.3, -comp / 2 + 0.3 + k * ((comp - 0.6) / 6)));
  return m.geometria();
}
/** Casa de fazenda: parede branca, telhado de barro e varanda. A frente olha para +x. */
export function geometriaCasa() {
  const m = new Malha(), par = [0.72, 0.69, 0.62], pm = [1, 0, 0.9, 0], telha = [0.36, 0.13, 0.060], tm = [2, 0, 0.85, 0], az = [0.05, 0.13, 0.24], am = [0, 0, 0.5, 0], mad = [0.16, 0.09, 0.05], telhado = (x0, z0, x1, z1, y, alt) => { const c = (z1 - z0) / 2, w = (x1 - x0) / 2, xm = (x0 + x1) / 2, r = Math.max(0, c - w * 0.9), zm = (z0 + z1) / 2, A = [x0, y, z0], B = [x1, y, z0], D = [x1, y, z1], E = [x0, y, z1], F1 = [xm, y + alt, zm - r], F2 = [xm, y + alt, zm + r]; const tri = (...p) => { const g = new THREE.BufferGeometry(), P = p.flat(), I = p.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); m.por(g, telha, tm); }; tri(B, F1, F2, D); tri(E, F2, F1, A); tri(A, F1, B); tri(D, F2, E); m.por(new THREE.BoxGeometry(x1 - x0, 0.12, z1 - z0), mad, am, giro(xm, y - 0.05, zm)); };
  m.por(new THREE.BoxGeometry(7, 4.2, 12), par, pm, giro(0, 1.1, 0)); telhado(-4.2, -6.8, 4.2, 6.8, 3.25, 2.5); telhado(3.4, -5.2, 6.6, 5.2, 2.75, 0.55); for (const z of [-4.8, -1.6, 1.6, 4.8]) m.por(new THREE.BoxGeometry(0.18, 2.8, 0.18), par, pm, giro(6.2, 1.4, z)); m.por(new THREE.BoxGeometry(3, 1.4, 10.4), [0.40, 0.36, 0.31], pm, giro(5, -0.4, 0));
  for (const z of [-4, -1.4, 4]) for (const x of [3.52, -3.52]) { m.por(new THREE.BoxGeometry(0.06, 1.25, 1.1), az, am, giro(x, 1.75, z)); m.por(new THREE.BoxGeometry(0.05, 1.45, 1.35), [0.75, 0.74, 0.70], am, giro(x * 0.997, 1.75, z)); } m.por(new THREE.BoxGeometry(0.08, 2.2, 1.0), az, am, giro(3.52, 1.3, 1.4)); for (const z of [6.02, -6.02]) for (const x of [-1.6, 1.6]) m.por(new THREE.BoxGeometry(1.1, 1.25, 0.06), az, am, giro(x, 1.75, z));
  m.por(new THREE.BoxGeometry(0.7, 2, 0.9), par, pm, giro(-1.6, 5.2, 2.6)); return m.geometria();
}
/** Galpão de madeira com telhado de zinco e um silo de metal ao lado. */
export function geometriaGalpao() {
  const m = new Malha(), tab = [0.30, 0.085, 0.055], bm = [3, 0, 0.85, 0], zin = [0.42, 0.43, 0.44], zm = [2, 0.7, 0.45, 0], br = [0.70, 0.68, 0.62], s = new THREE.Shape(); s.moveTo(-5, -1.5); s.lineTo(5, -1.5); s.lineTo(5, 4); s.lineTo(3.2, 6.3); s.lineTo(0, 7.7); s.lineTo(-3.2, 6.3); s.lineTo(-5, 4); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 14, bevelEnabled: false }); g.translate(0, 0, -7); g.rotateY(Math.PI / 2); m.por(g, tab, bm); const agua = (y0, z0, y1, z1) => { const c = Math.hypot(y1 - y0, z1 - z0), a = Math.atan2(y1 - y0, z1 - z0); m.por(new THREE.BoxGeometry(14.8, 0.12, c + 0.2), zin, zm, giro(0, (y0 + y1) / 2 + 0.08, (z0 + z1) / 2, -a)); }; agua(3.7, 5.3, 6.35, 3.2); agua(6.3, 3.3, 7.75, 0); agua(7.75, 0, 6.3, -3.3); agua(6.35, -3.2, 3.7, -5.3);
  for (const z of [-2, 2]) { m.por(new THREE.BoxGeometry(0.1, 4.2, 0.16), br, [0, 0, 0.8, 0], giro(7.05, 2, z)); } m.por(new THREE.BoxGeometry(0.1, 0.16, 4.2), br, [0, 0, 0.8, 0], giro(7.05, 4.1, 0)); for (const a of [0.8, -0.8]) m.por(new THREE.BoxGeometry(0.1, 0.14, 5.4), br, [0, 0, 0.8, 0], giro(7.06, 2, 0, a)); m.por(new THREE.BoxGeometry(0.1, 1.2, 1.2), br, [0, 0, 0.8, 0], giro(7.05, 5.7, 0));
  m.por(new THREE.CylinderGeometry(1.9, 1.9, 10.5, 18, 1, true), zin, [4, 0.8, 0.4, 0], giro(3, 3.8, -8.4)); m.por(new THREE.SphereGeometry(1.92, 18, 6, 0, 6.2832, 0, 1.5708), [0.46, 0.47, 0.48], [0, 0.8, 0.4, 0], giro(3, 9.05, -8.4, 0, 0, 0, 1, 0.7, 1)); return m.geometria();
}
/** Rolo de feno deitado. */
export function geometriaFardo() { const m = new Malha(), g = new THREE.CylinderGeometry(0.78, 0.78, 1.35, 20, 1); g.rotateX(Math.PI / 2); g.translate(0, 0.74, 0); m.por(g, [0.42, 0.31, 0.13], [5, 0, 0.95, 0]); return m.geometria(); }

/** Concreto, reboco, telha, tábua, silo e feno. aMat.x: 0 liso, 1 concreto ou reboco, 2 telhado, 3 tábuas, 4 chapa do silo, 5 feno. */
export function materialObra(T) {
  const mat = new THREE.MeshStandardMaterial(); mat.envMapIntensity = 0.7;
  return iluminar(mat, {
    chave: 'obra', alarga: 'alargar(vMundo)', uniforms: { tCor: { value: T.paredeCor }, tRel: { value: T.paredeRel } },
    vPars: 'attribute vec3 aCor; attribute vec4 aMat; varying vec3 vCor, vNo, vLo; varying vec4 vMt;', vCorpo: 'vCor=aCor; vMt=aMat; vNo=normal; vLo=position;', fPars: 'uniform sampler2D tCor, tRel; varying vec3 vCor, vNo, vLo; varying vec4 vMt; vec2 uvO_;',
    fCor: `diffuseColor.rgb=vCor; rug_=vMt.z; met_=vMt.y*uPbr; vec3 an=abs(vNo); uvO_=an.y>.75?vLo.xz:an.x>an.z?vLo.zy:vLo.xy; float dv=length(vViewPosition), pt=1.-smoothstep(25.,90.,dv);
      if (vMt.x>4.5) { float a=atan(vLo.y-.74,vLo.x)*6., s_=texture2D(uRuido,an.z>.5?vec2(length(vec2(vLo.x,vLo.y-.74))*3.,a*.05):vec2(vLo.z*.6,a*.6)).a; diffuseColor.rgb*=.45+1.1*s_; nLocal=vec3((s_-.5)*1.6,0.,0.)*pt; }
      else if (vMt.x>3.5) { float w=fwidth(vLo.y); nLocal=vec3(0.,sin(vLo.y*20.)*.5*(1.-smoothstep(.05,.2,w)),0.); diffuseColor.rgb*=.8+.3*texture2D(uRuido,vLo.xy/6.).r; }
      else if (vMt.x>2.5) { float b=fract(uvO_.x/.28), w=fwidth(uvO_.x)/.28, j=smoothstep(.07+w,.02,min(b,1.-b))*(1.-smoothstep(.3,1.,w)), s_=texture2D(uRuido,vec2(floor(uvO_.x/.28)*.37,uvO_.y*.09)).g; diffuseColor.rgb*=(.65+.6*s_)*(1.-.6*j); }
      else if (vMt.x>1.5) { float u=(an.x>an.z?vLo.z:vLo.x)/.30, w=fwidth(u), k=1.-smoothstep(.25,.8,w), s_=texture2D(uRuido,vLo.xz/3.).a; diffuseColor.rgb*=(.72+.5*s_)*(1.-.30*k*(.5+.5*cos(u*6.283))); nLocal=vec3(sin(u*6.283)*.75*k,0.,0.); }
      else if (vMt.x>.5) { vec3 rel=texture2D(tRel,uvO_/2.).rgb; float su=texture2D(uRuido,vec2(uvO_.x/9.+vMundo.z*.004,uvO_.y/14.)).r, es=texture2D(uRuido,vec2(uvO_.x/1.6,uvO_.y/16.)).g; diffuseColor.rgb*=pow(texture2D(tCor,uvO_/2.).rgb,vec3(1.1))*1.25*(.62+.6*su)*mix(1.,.72,smoothstep(.55,.8,es)*step(an.y,.5)); rug_=clamp(rel.b,.6,.95); nLocal=vec3((rel.xy*2.-1.)*pt,0.); }`,
    fNormal: '{ vec3 T_=an.y>.75?vec3(1.,0.,0.):an.x>an.z?vec3(0.,0.,1.):vec3(1.,0.,0.), B_=an.y>.75?vec3(0.,0.,1.):vec3(0.,1.,0.); normal=normalize(normal+(viewMatrix*vec4(T_*nLocal.x+B_*nLocal.y,0.)).xyz); }',
  });
}
