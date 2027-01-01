// A cidade e a praia: as fachadas dos prédios (janelas fundas, com vidro que reflete e uma sala atrás), as lojas, o calçadão de pedra
// portuguesa, a areia, o mar e as coisas da calçada. As fotos de interiores, areia e parede são livres (CC0); o resto sai de contas.
import * as THREE from 'three';
import { iluminar, U, GLSL_LUGAR } from './materiais.js';
import { Malha, caixa } from './carros.js';
import { GLSL_CANTEIRO } from './plantas.js';
import { GLSL_CHAO, MAR, PRAIA } from './relevo.js';
import { PONTE } from './config.js';

const giro = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const mix = (a, b, t) => a + (b - a) * t, CANAL = PONTE.canal.toFixed(1);

// ---------- prédios ----------
export const TERREO = 4.6, ANDAR = 3.1, VAO = 3.3, LOJA = 5.6; // metros: altura da loja, de cada andar, largura de uma janela e de uma loja
/** O que há em cada vão do térreo, contando da esquerda de quem olha: a mesma conta vale no desenho da fachada e para pôr os toldos. */
export const tipoDaLoja = (sem, i) => { const t = (sem * 7.13 + i * 0.381966) % 1; return t < 0.70 ? 'loja' : t < 0.84 ? 'fechada' : 'portaria'; };
/** As cores das paredes: reboco claro, areia, tijolo, cimento... A mesma lista serve para a mureta das sacadas. */
const PAREDES = [[0.60, 0.55, 0.47], [0.56, 0.44, 0.29], [0.43, 0.35, 0.26], [0.40, 0.39, 0.37], [0.50, 0.33, 0.25], [0.27, 0.135, 0.09], [0.30, 0.35, 0.37], [0.66, 0.63, 0.58], [0.34, 0.38, 0.31]];
export const corDaParede = (sem) => PAREDES[Math.floor(((sem * 7.31) % 1) * PAREDES.length)];
// Duas por interior, na ordem das fotos: café, livraria, ferramentas, armarinho, pizzaria, restaurante, sorveteria e cinema.
const LOJAS = ['Padaria do Mar', 'Cafeteria', 'Livraria', 'Sebo da Praia', 'Bicicletas', 'Ferragens', 'Brinquedos', 'Papelaria', 'Pizzaria', 'Pastelaria', 'Lanchonete', 'Açaí da Praia', 'Sorveteria', 'Casa de sucos', 'Cinema', 'Floricultura'];
function nomesDasLojas() { // 2 x 8, cada um 512 x 80
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 640 }), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 640); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  LOJAS.forEach((t, i) => { g.font = `${i % 3 ? 800 : 600} ${i % 3 === 2 ? 50 : 56}px Overpass, sans-serif`; g.fillText(i % 3 === 2 ? t.toUpperCase() : t, (i % 2) * 512 + 256, Math.floor(i / 2) * 80 + 44, 470); }); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
/** A fachada inteira sai de uma caixa: cada janela é um vão com fundura de verdade. iDim: medidas; iSem: sorteio (cor, estilo, loja, janelas). */
export function materialPredio(T) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 }); mat.envMapIntensity = 0.8;
  return iluminar(mat, {
    chave: 'predio', alarga: 'alargar(vMundo)', sombraLocal: 'noVao(D)', uniforms: { tCor: { value: T.paredeCor }, tRel: { value: T.paredeRel }, tInt: { value: T.interioresCor }, tNome: { value: nomesDasLojas() }, uMolhado: U.uMolhado },
    vPars: 'attribute vec3 iDim; attribute vec4 iSem; varying vec3 vLoc; flat varying vec3 vNo, vDim; flat varying vec4 vSem;',
    vCorpo: 'vLoc=vec3(position.x,position.y+.5,position.z)*iDim; vNo=normal; vDim=iDim; vSem=iSem;',
    fPars: `uniform sampler2D tCor, tRel, tInt, tNome; uniform float uMolhado; varying vec3 vLoc; flat varying vec3 vNo, vDim; flat varying vec4 vSem; vec3 luz_, U_, nVao_, hp_; vec4 vao_; float vid_;
      vec3 corParede(float s){ int i=int(fract(s*7.31)*${PAREDES.length}.); ${PAREDES.map((c, i) => `if (i==${i}) return vec3(${c.map((v) => v.toFixed(3))});`).join(' ')} return vec3(.5); }
      vec3 corPlaca(float s){ int i=int(s*8.); return i<1?vec3(.020,.075,.050):i<2?vec3(.022,.040,.110):i<3?vec3(.330,.030,.025):i<4?vec3(.030,.030,.032):i<5?vec3(.50,.25,.030):i<6?vec3(.56,.50,.40):i<7?vec3(.040,.180,.190):vec3(.170,.080,.040); }
      vec4 casaInt(float i){ return i<7.5 ? vec4(mod(i,2.)*.5,1.-(floor(i*.5)+1.)*.2,.5,.2) : vec4((i-8.)*.25,0.,.25,.2); }
      vec2 gx_, gy_; // quanto a fachada anda de um ponto da tela para o outro: serve para a foto do interior ficar nítida mesmo vista de lado
      vec3 foto(float i, vec2 u, vec2 S){ vec4 c=casaInt(i); u=clamp(1.-abs(1.-mod(u/S+vec2(.5,0.),2.)),.015,.985); vec2 a=gx_/S*c.zw, b=gy_/S*c.zw; float k=min(1.,.05/max(length(a)+length(b),1e-5)); return textureGrad(tInt,c.xy+u*c.zw,a*k,b*k).rgb; }
      float dentroDe(vec2 p, vec2 a, vec2 b, float w){ vec2 e=smoothstep(a-w,a+w,p)*smoothstep(b+w,b-w,p); return e.x*e.y; }
      // a luz entra no vão? Volta do ponto até a parede, na direção da luz, e vê se sai por dentro da abertura
      float noVao(vec3 D){ if (hp_.z<.004) return 1.; vec3 d=vec3(dot(D,U_),D.y,dot(D,vNo)); if (d.z<.02) return 0.; return dentroDe(hp_.xy+d.xy/d.z*hp_.z,vao_.xy,vao_.zw,.03); }`,
    fCor: `
      luz_=vec3(0.); vid_=0.; hp_=vec3(0.); vao_=vec4(0.); nVao_=vec3(0.); vec3 an=abs(vNo); U_=vec3(vNo.z,0.,-vNo.x); float noite=1.-uSol;
      if (an.y>.5) { diffuseColor.rgb=vec3(.20,.19,.175)*(.5+.8*texture2D(uRuido,vMundo.xz/14.).g); rug_=.95; }
      else {
        float larg=an.x>.5?vDim.z:vDim.x, y=vLoc.y, u=dot(vLoc,U_)+larg*.5, est=floor(vSem.y*4.), px=max(fwidth(u),fwidth(y)), pt=1.-smoothstep(.02,.10,px);
        gx_=dFdx(vec2(u,y)); gy_=dFdy(vec2(u,y)); vec3 dir=-normalize(vOlho), rd=vec3(dot(dir,U_),dir.y,max(-dot(dir,vNo),.06)), h;
        vec2 uw=vec2(u+vSem.x*9.,y)/2.6; vec3 tx=texture2D(tCor,uw).rgb/vec3(.41,.37,.36), rel=texture2D(tRel,uw).rgb, tinta=corParede(vSem.x);
        float su=texture2D(uRuido,vec2(u,y*.6)/31.+vSem.x).r, es=texture2D(uRuido,vec2(u*.42,y*.016)+vSem.zw).g, gr=texture2D(uRuido,vec2(u,y)*.9).a;
        vec3 par=tinta*mix(vec3(1.),tx,.85)*(.68+.55*su); par*=mix(1.,.66,smoothstep(.50,.80,es))*mix(.66,1.,smoothstep(.2,4.5,vDim.y-y+es*3.-1.5)); // chuva escorrida, mais escura perto do topo
        diffuseColor.rgb=par; rug_=clamp(rel.b,.6,1.); nLocal=vec3((rel.xy*2.-1.)*pt,0.); vec2 a=vec2(0.), b=vec2(0.), p=vec2(0.); float P=0., cw=1., tipo=0., quarto=8., dia=.05, acesa=0., cort=0., esq=.9; vec3 caixilho=vSem.w<.5?vec3(.42,.42,.41):vSem.w<.8?vec3(.045,.040,.036):vec3(.60,.58,.54);
        if (an.x>.5 && y>=${TERREO.toFixed(1)} && y<vDim.y-1.2) { // ---- os andares ----
          float nc=max(2.,floor(larg/${VAO.toFixed(1)})); cw=larg/nc; vec2 g=vec2(u/cw,(y-${TERREO.toFixed(1)})/${ANDAR.toFixed(1)}), c=floor(g); p=fract(g)*vec2(cw,${ANDAR.toFixed(1)}); h=h23(c+vSem.zw*91.7); tipo=1.; P=.22;
          if (est<1.) { a=vec2(cw*.5-.80,.98); b=vec2(cw*.5+.80,2.44); } else if (est<2.) { float q=mod(c.x,2.); a=vec2(q<.5?.34:0.,1.00); b=vec2(q<.5?cw:cw-.34,2.52); } else if (est<3.) { a=vec2(.44,.10); b=vec2(cw-.44,2.42); P=.34; } else { a=vec2(.035); b=vec2(cw-.035,3.065); P=.06; }
          float fora=1.-dentroDe(p,a,b,px*.6+.002);
          if (est<1.) { float s=dentroDe(p,vec2(a.x-.10,a.y-.10),vec2(b.x+.10,a.y),px+.004); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.43,.38)*(.8+.4*gr),s); nLocal.y+=s*.25; diffuseColor.rgb*=1.-.45*dentroDe(p,vec2(a.x-.10,a.y-.24),vec2(b.x+.10,a.y-.10),.05)*(1.-s); diffuseColor.rgb*=1.-.35*smoothstep(.05+px,.0,abs(p.y-.02))*pt; } // peitoril de pedra, com a sombra dele
          else if (est<2.) { vec2 k=vec2(u,y)/.10; float ju=max(smoothstep(.40,.47,abs(fract(k.x)-.5)),smoothstep(.40,.47,abs(fract(k.y)-.5)))*(1.-smoothstep(.02,.05,px)); vec3 pa=mix(tinta*.55,vec3(.10,.15,.17),step(.5,vSem.w))*(.75+.5*mix(h21(floor(k)+vSem.x*37.),.5,smoothstep(.02,.06,px)))*(.75+.4*su); float f=step(p.y,a.y)+step(b.y,p.y); diffuseColor.rgb=mix(diffuseColor.rgb,pa*(1.-.45*ju),f); rug_=mix(rug_,.30+.5*ju,f); nLocal*=1.-.8*f; } // faixas de pastilha
          acesa=step(h.x,mix(.26,.46,vSem.z)); cort=h.z; quarto=8.+floor(h.y*3.999); dia=est>2.5?.03:.06;
          if (fora<.999) diffuseColor.rgb=mix(par*.9,diffuseColor.rgb,fora);
          tipo=fora>.5?0.:1.;
        } else if (an.x>.5 && y<${TERREO.toFixed(1)}) { // ---- a loja ----
          float nl=max(1.,floor(larg/${LOJA.toFixed(1)})); cw=larg/nl; float ci=floor(u/cw), t=fract(vSem.z*7.13+ci*.381966); p=vec2(u-ci*cw,y); h=h23(vec2(ci,3.)+vSem.zw*57.3); float gra=texture2D(uRuido,vec2(u,y)*2.3).a; vec3 pedra=mix(vec3(.075,.070,.068),vec3(.30,.28,.26),smoothstep(.35,.75,gra))*(vSem.w<.5?1.:.45);
          float base=max(step(y,.42),max(step(p.x,.26),step(cw-.26,p.x))*step(y,4.25)); diffuseColor.rgb=mix(diffuseColor.rgb,pedra,base); rug_=mix(rug_,.32,base); nLocal*=1.-.85*base; { vec2 ju=abs(fract(vec2(u/.9,y/.6))-.5)*vec2(.9,.6); diffuseColor.rgb*=1.-.4*base*max(smoothstep(.44,.448,ju.x),smoothstep(.292,.298,ju.y))*pt; }
          tipo=2.; P=.50; a=vec2(.28,.10); b=vec2(cw-.28,3.05); quarto=floor(h.y*7.999); dia=.34; acesa=1.; cort=0.; esq=1.42;
          if (t>=.84) { a=vec2(cw*.5-1.35,.03); b=vec2(cw*.5+1.35,2.75); P=.60; quarto=h.y<.5?7.:5.; dia=.12; esq=1.35; if (base<.5) { diffuseColor.rgb=mix(diffuseColor.rgb,pedra*1.5,step(y,3.4)); rug_=mix(rug_,.35,step(y,3.4)); } }
          else if (t>=.70) { a=vec2(.28,.02); P=.16; tipo=3.; }
          if (t<.84) { // o letreiro pintado em cima da vitrine
            vec2 f0=vec2(.16,3.20), f1=vec2(cw-.16,4.06); float fx=dentroDe(p,f0,f1,px*.7+.004); vec2 q=min(p-f0,f1-p); vec3 cp=corPlaca(h.z), ct=dot(cp,vec3(.33))>.25?vec3(.05,.03,.02):vec3(.86,.82,.72); float nm=quarto*2.+step(.5,fract(h.x*9.7)); vec2 ul=vec2((p.x-cw*.5)/4.8+.5,(p.y-3.26)/.75); float le=ul.x>.004&&ul.x<.996&&ul.y>.02&&ul.y<.98?textureLod(tNome,vec2((ul.x+mod(nm,2.))*.5,1.-(floor(nm*.5)+1.-ul.y)/8.),clamp(log2(px*107.)-.3,0.,6.)).r:0.;
            float fio=smoothstep(.012+px,.0,abs(min(q.x,q.y)-.07)); vec3 cf=mix(cp*(.85+.3*gr),ct,max(le,fio*.7)); diffuseColor.rgb=mix(diffuseColor.rgb,cf,fx); rug_=mix(rug_,.42,fx); nLocal=mix(nLocal,vec3((step(q.x,.05)*(p.x<cw*.5?-1.:1.)),(step(q.y,.05)*(p.y<3.6?-1.:1.)),0.)*.5*pt,fx); luz_+=fx*(cp*.45+ct*le*1.5)*noite*(t<.70?1.:.15); diffuseColor.rgb*=1.-.5*dentroDe(p,vec2(.16,3.08),vec2(cw-.16,3.20),.03); }
          if (dentroDe(p,a,b,.002)<.5) tipo=0.;
        } else if (an.x<.5) { diffuseColor.rgb*=.92; float j=smoothstep(.03+px,.0,abs(mod(y-${TERREO.toFixed(1)},${ANDAR.toFixed(1)})-.05)); diffuseColor.rgb*=1.-.22*j*pt; }
        if (tipo>.5) { // ---- dentro do vão: as laterais, a esquadria e o vidro ----
          float P1=P*(1.-smoothstep(.10,.40,px)), k=P1/rd.z; vec2 hg=p+rd.xy*k; vao_=vec4(a,b);
          if (hg.x<a.x||hg.x>b.x||hg.y<a.y||hg.y>b.y) { // bateu na lateral
            vec2 t2=vec2(rd.x>0.?(b.x-p.x):(a.x-p.x),rd.y>0.?(b.y-p.y):(a.y-p.y))/(abs(rd.xy)+1e-4)*sign(rd.xy+1e-6); bool lat=t2.x<t2.y; float kt=min(t2.x,t2.y); hg=clamp(p+rd.xy*kt,a+.004,b-.004); hp_=vec3(hg,rd.z*kt); nVao_=lat?U_*(rd.x>0.?-1.:1.):vec3(0.,rd.y>0.?-1.:1.,0.);
            diffuseColor.rgb=(tipo>1.5?vec3(.16,.15,.14):tinta*(rd.y<0.&&!lat?1.15:.95))*(.75+.4*gr); rug_=.8; nLocal=vec3(0.);
          } else { hp_=vec3(hg,P1); nLocal=vec3(0.); vec2 m0=hg-a, m1=b-hg; float w=px*.7;
            if (tipo>2.5) { // porta de enrolar
              float o=sin(hg.y*62.8), fl=1.-smoothstep(.02,.06,px); diffuseColor.rgb=mix(vec3(.30,.31,.31),corPlaca(h.x)*1.6+.05,step(.45,h.y))*(.70+.25*o*fl)*(.7+.5*su); rug_=.45; met_=.35*uPbr; nLocal=vec3(0.,cos(hg.y*62.8)*.55*fl,0.); { float s=dentroDe(hg,vec2(a.x,a.y),vec2(b.x,a.y+.10),.01); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10),s); }
            } else {
              float np=max(1.,floor((b.x-a.x)/esq+.3)), pw=(b.x-a.x)/np, fp=mod(m0.x,pw), e=tipo>1.5?.045:.055; if (est>2.5&&tipo<1.5) e=.030; // montantes da esquadria
              float q=min(min(m0.x,m1.x),min(m0.y,m1.y)), cx=max(smoothstep(e+w,e-w,q),smoothstep(e*.6+w,e*.6-w,min(fp,pw-fp))); if (tipo>1.5) cx=max(cx,smoothstep(.03+w,.03-w,abs(hg.y-2.35))); else if (est>2.5) cx=max(cx,smoothstep(.03+w,.03-w,abs(hg.y-.85)));
              vec2 fd=rd.xy/rd.z; vec3 dent; float opaco=0.;
              if (tipo>1.5) { vec2 S=vec2(max(cw+2.4,7.6)); S.y*=.5; dent=foto(quarto,hg+fd*2.6-vec2(cw*.5,-.30),S); dent=mix(dent,vec3(dot(dent,vec3(.33))),.08); }
              else { vec2 S=vec2(4.6); dent=foto(quarto,hg+fd*2.0-vec2(cw*.5,-.50),S); float cob=cort<.34?0.:cort<.58?(cort-.34)*3.2:cort<.80?1.:0.; // cortina de pano, dos dois lados ou de um só; ou persiana pela metade
                float xr=(hg.x-a.x)/(b.x-a.x), ab=h.y<.5?xr:min(xr,1.-xr)*2.; opaco=cob>0.?smoothstep(cob+.01,cob-.01,ab):0.; if (cort>=.80 && est!=2.) opaco=step(b.y-hg.y,(b.y-a.y)*(.25+.7*fract(h.y*7.7)));
                vec3 pano=(h.x<.6?vec3(.50,.47,.41):h.x<.8?vec3(.42,.33,.24):vec3(.30,.34,.36))*(cort>=.80?.80+.20*sin(hg.y*125.)*(1.-smoothstep(.008,.03,px)):.78+.22*sin(hg.x*34.+sin(hg.y*2.)*.6)*(1.-smoothstep(.03,.12,px))); if (est>2.5 && hg.y<.85) { opaco=1.; pano=vec3(.035,.045,.050); }
                diffuseColor.rgb=mix(vec3(.010),pano*.55,opaco); dent=mix(dent,pano*.9,opaco*.8)*(est>2.5&&hg.y<.85?.12:1.); }
              if (tipo>1.5) diffuseColor.rgb=vec3(.010); luz_+=dent*mix(acesa*(tipo>1.5?1.55:1.25)*vec3(1.05,.86,.62),vec3(dia),uSol)*(1.-cx);
              diffuseColor.rgb=mix(diffuseColor.rgb,caixilho*(.85+.3*gr),cx); rug_=mix(.05,.42,cx); met_=mix(0.,.5*uPbr,cx); vid_=(1.-cx)*mix(1.,.55,opaco*step(tipo,1.5)); nLocal=vec3((h23(vec2(floor(m0.x/pw),h.x*71.)).xy-.5)*.022,0.)*(1.-cx); // cada vidro fica um tiquinho torto: o reflexo quebra de um para o outro
            } }
          if (px>.5) { float m=smoothstep(.5,1.6,px)*(tipo<1.5?1.:0.), ar=(b.x-a.x)*(b.y-a.y)/(cw*${ANDAR.toFixed(1)}); diffuseColor.rgb=mix(diffuseColor.rgb,mix(par,vec3(.03),ar*.9),m); luz_=mix(luz_,vec3(.42,.30,.19)*.36*ar*noite,m); vid_=mix(vid_,ar*.8,m); rug_=mix(rug_,.5,m); if (m>.5) { nVao_=vec3(0.); hp_.z=0.; } }
          pos_=vMundo+U_*(hp_.x-p.x)*step(.001,hp_.z)+vec3(0.,(hp_.y-p.y)*step(.001,hp_.z),0.)-vNo*hp_.z;
        }
        { float ch=smoothstep(.9,.0,y+gr*.5-.2)*step(.5,an.x); diffuseColor.rgb*=1.-.35*ch*(1.-vid_); }
        diffuseColor.rgb*=mix(1.,.74,uMolhado*(1.-vid_)*smoothstep(.3,.7,su+.15)); rug_=mix(rug_,rug_*.7,uMolhado*(1.-vid_));
      }
      if (uPbr<.5) { rug_=.9; met_=0.; vid_=0.; }`,
    fNormal: 'if (dot(nVao_,nVao_)>.5) { normal=normalize((viewMatrix*vec4(nVao_,0.)).xyz); nonPerturbedNormal=normal; } else normal=normalize(normal+(viewMatrix*vec4(U_*nLocal.x+vec3(0.,nLocal.y,0.),0.)).xyz);',
    // o vidro reflete mais do que a parede: o céu e, quando o prédio do outro lado é mais alto, a fachada dele
    fEspelho: `if (vid_>.01) { vec3 v_=normalize(vOlho), R_=reflect(-v_,inverseTransformDirection(normal,viewMatrix)), c_=radiance; float nv=clamp(dot(v_,vNo),0.,1.);
      if (R_.x*vNo.x>0.) { float t=2.*(15.2+largo(vMundo.z))/max(abs(R_.x),.03), yy=vMundo.y+R_.y*t, zz=vMundo.z+R_.z*t; vec4 pr=predios(clamp(zz,-860.,140.)); float al=vNo.x<0.?pr.r:pr.g, k=al>.5?smoothstep(al+.5,al-.5,yy):smoothstep(1.2,-.4,yy); vec2 g=fract(vec2(zz/3.3,(yy-4.6)/3.1)); float j=step(.2,g.x)*step(g.x,.8)*step(.25,g.y)*step(g.y,.8); vec3 f=mix(vec3(.34,.30,.26),vec3(.10,.11,.13),j)*(vec3(.50,.46,.50)*uSol+.03)+(1.-uSol)*j*step(.6,h21(floor(vec2(zz/3.3,yy/3.1))))*vec3(.35,.22,.12); c_=mix(c_,al>.5?f:vec3(.10,.095,.09)*(uSol+.1),k); }
      radiance=mix(radiance,c_*mix(3.4,1.,pow(1.-nv,2.5)),vid_); }`,
    fBrilho: 'totalEmissiveRadiance += luz_;',
  });
}

// ---------- peças da fachada e da calçada ----------
// aMat.x: 0 pintura lisa (cor própria), 1 reboco ou concreto, 2 cor sorteada (iCor), 3 pano listrado (iCor e branco), 4 ripa de madeira, 5 vidro, 6 foto de interior, 7 palha.
const m0 = (t, met = 0, rug = 0.6, bri = 0) => [t, met, rug, bri], ACO = [0.42, 0.43, 0.44], BRANCO = [0.62, 0.60, 0.56];
/** Sacada com mureta: 1 m de comprimento em z (a cópia estica). A parede fica em x = 0 e a sacada vai para +x. */
export function geometriaSacada() {
  const m = new Malha(), b = (w, h, d, c, t, x, y, z = 0) => m.por(new THREE.BoxGeometry(w, h, d), c, t, giro(x, y, z)), re = m0(2, 0, 0.9), cl = [0.55, 0.53, 0.49];
  b(1.16, 0.15, 1, cl, m0(1, 0, 0.9), 0.57, 0.0); b(0.09, 0.84, 1, [1, 1, 1], re, 1.10, 0.49); for (const s of [1, -1]) b(1.06, 0.84, 0.08, [1, 1, 1], re, 0.53, 0.49, s * 0.475); b(0.05, 0.05, 1, ACO, m0(0, 0.8, 0.35), 1.10, 1.02); return m.geometria();
}
/** Sacada com guarda-corpo de vidro. */
export function geometriaSacadaDeVidro() {
  const m = new Malha(), b = (w, h, d, c, t, x, y, z = 0) => m.por(new THREE.BoxGeometry(w, h, d), c, t, giro(x, y, z)), cl = [0.58, 0.56, 0.52];
  b(1.20, 0.20, 1, cl, m0(1, 0, 0.9), 0.59, -0.02); b(0.03, 0.86, 0.985, [0.05, 0.085, 0.08], m0(5, 0, 0.04), 1.14, 0.55); for (const s of [1, -1]) b(1.10, 0.86, 0.02, [0.05, 0.085, 0.08], m0(5, 0, 0.04), 0.57, 0.55, s * 0.48); b(0.06, 0.05, 1, ACO, m0(0, 0.8, 0.3), 1.14, 1.0); return m.geometria();
}
/** Aparelho de ar-condicionado pendurado na parede. */
export function geometriaAr() {
  const m = new Malha(), c = [0.52, 0.51, 0.48]; m.por(caixa(0.34, 0.56, 0.84, 0.03), c, m0(1, 0, 0.6), giro(0.24, 0.3, 0)); const g = new THREE.CylinderGeometry(0.22, 0.22, 0.02, 14); g.rotateZ(Math.PI / 2); m.por(g, [0.035, 0.035, 0.037], m0(0, 0, 0.6), giro(0.415, 0.3, -0.13)); for (let k = 0; k < 5; k++) m.por(new THREE.BoxGeometry(0.02, 0.012, 0.44), c, m0(0, 0, 0.5), giro(0.43, 0.14 + k * 0.08, -0.13)); for (const s of [0.3, -0.3]) m.por(new THREE.BoxGeometry(0.42, 0.04, 0.04), [0.2, 0.19, 0.18], m0(0, 0.5, 0.6), giro(0.2, 0.0, s)); return m.geometria();
}
/** Toldo de pano listrado: 1 m de comprimento em z. */
export function geometriaToldo() {
  const P = [], N = [], V = [], I = [], X = [[0, 0.95], [0.55, 0.72], [1.45, 0.26], [1.47, 0.02]]; for (const [x, y] of X) for (let k = 0; k <= 12; k++) { P.push(x, y - (y < 0.1 ? 0.05 * (k % 2) : 0), k / 12 - 0.5); N.push(0.4, 0.9, 0); V.push(k / 12, y); } for (let a = 0; a < 3; a++) for (let k = 0; k < 12; k++) { const i = a * 13 + k, j = i + 13; I.push(i, i + 1, j, i + 1, j + 1, j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new Malha(); m.por(g, [1, 1, 1], m0(3, 0, 0.85)); for (const s of [0.49, -0.49]) m.por(new THREE.BoxGeometry(1.52, 0.03, 0.012), ACO, m0(0, 0.7, 0.4), giro(0.72, 0.24, s)); return m.geometria();
}
/** Banco do calçadão, de ripas, com uma lixeira laranja ao lado. O encosto fica em -x. */
export function geometriaBanco() {
  const m = new Malha(), mad = [0.24, 0.135, 0.075], fer = [0.035, 0.037, 0.04]; for (let k = 0; k < 4; k++) m.por(caixa(0.105, 0.045, 1.9, 0.012), mad, m0(4, 0, 0.6), giro(-0.17 + k * 0.125, 0.45, 0)); for (let k = 0; k < 3; k++) m.por(caixa(0.045, 0.11, 1.9, 0.012), mad, m0(4, 0, 0.6), giro(-0.27 - k * 0.035, 0.60 + k * 0.135, 0, 0, 0, 0.26));
  for (const z of [-0.72, 0.72]) { m.por(caixa(0.50, 0.05, 0.07, 0.015), fer, m0(0, 0.5, 0.5), giro(0, 0.40, z)); for (const [x, r] of [[0.2, 0.1], [-0.2, -0.1]]) m.por(caixa(0.05, 0.42, 0.07, 0.015), fer, m0(0, 0.5, 0.5), giro(x, 0.20, z, 0, 0, r)); m.por(caixa(0.05, 0.56, 0.07, 0.015), fer, m0(0, 0.5, 0.5), giro(-0.30, 0.66, z, 0, 0, 0.26)); }
  m.por(new THREE.CylinderGeometry(0.24, 0.20, 0.62, 12, 1, true), [0.60, 0.17, 0.02], m0(0, 0, 0.45), giro(-0.1, 0.72, 1.75)); m.por(new THREE.CylinderGeometry(0.255, 0.255, 0.05, 12), [0.45, 0.12, 0.015], m0(0, 0, 0.45), giro(-0.1, 1.05, 1.75)); m.por(new THREE.CylinderGeometry(0.04, 0.05, 0.6, 8), fer, m0(0, 0.5, 0.5), giro(-0.1, 0.3, 1.75)); return m.geometria();
}
/** Guarda-sol de gomos com duas cadeiras de praia. */
export function geometriaGuardaSol() {
  const m = new Malha(), L = 16, P = [], V = [], I = []; for (let k = 0; k < L; k++) { const a0 = (k / L) * 6.2832, a1 = ((k + 1) / L) * 6.2832, b = P.length / 3, p = (a, r, y) => P.push(Math.cos(a) * r, y, Math.sin(a) * r), cor = (Math.floor(k / 2) % 2) * 0.5 + 0.25; p(a0, 0.03, 0.62); p(a0, 0.72, 0.48); p(a1, 0.72, 0.48); p(a0, 1.30, 0.14); p(a1, 1.30, 0.14); p(a0, 1.32, k % 2 ? -0.10 : -0.03); p(a1, 1.32, k % 2 ? -0.03 : -0.10); for (let i = 0; i < 7; i++) V.push(cor, 0); I.push(b, b + 2, b + 1, b + 1, b + 2, b + 4, b + 1, b + 4, b + 3, b + 3, b + 4, b + 6, b + 3, b + 6, b + 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); g.computeVertexNormals(); g.rotateX(0.12); g.translate(0, 1.82, 0); m.por(g, [1, 1, 1], m0(3, 0, 0.8)); m.por(new THREE.CylinderGeometry(0.022, 0.022, 2.6, 7), BRANCO, m0(0, 0.3, 0.4), giro(0, 1.15, 0.08, 0.06));
  for (const s of [1, -1]) { const C = giro(-0.25, 0, s * 0.72, 0, s * 0.2), q = (g2, c, t, M) => m.por(g2, c, t, C.clone().multiply(M)); q(new THREE.BoxGeometry(0.52, 0.02, 0.50), [1, 1, 1], m0(2, 0, 0.8), giro(-0.05, 0.26, 0, 0, 0, 0.16)); q(new THREE.BoxGeometry(0.02, 0.62, 0.50), [1, 1, 1], m0(2, 0, 0.8), giro(0.33, 0.54, 0, 0, 0, -0.42)); for (const z of [0.26, -0.26]) { q(new THREE.BoxGeometry(0.03, 0.56, 0.03), ACO, m0(0, 0.8, 0.35), giro(-0.02, 0.22, z, 0, 0, 0.75)); q(new THREE.BoxGeometry(0.03, 0.56, 0.03), ACO, m0(0, 0.8, 0.35), giro(0.05, 0.22, z, 0, 0, -0.75)); q(new THREE.BoxGeometry(0.55, 0.03, 0.05), [0.5, 0.48, 0.44], m0(0, 0, 0.6), giro(-0.02, 0.44, z)); } }
  return m.geometria();
}
/** Quiosque do calçadão: balcão de madeira, prateleiras no fundo, telhado de palha e banquinhos. A frente olha para +x (a avenida). */
export function geometriaQuiosque() {
  const m = new Malha(), b = (w, h, d, c, t, x, y, z = 0, r = 0) => m.por(caixa(w, h, d, 0.02), c, t, giro(x, y, z, 0, 0, r)), mad = [0.30, 0.17, 0.09], esc = [0.14, 0.085, 0.05];
  m.por(new THREE.BoxGeometry(5.2, 0.24, 7.4), [0.42, 0.40, 0.37], m0(1, 0, 0.85), giro(0, 0.02, 0)); b(0.16, 0.98, 4.9, mad, m0(4, 0, 0.6), 1.35, 0.62); for (const s of [1, -1]) b(2.5, 0.98, 0.16, mad, m0(4, 0, 0.6), 0.10, 0.62, s * 2.4); b(0.62, 0.07, 5.3, [0.36, 0.34, 0.31], m0(1, 0, 0.3), 1.42, 1.14); for (const s of [1, -1]) b(2.6, 0.07, 0.5, [0.36, 0.34, 0.31], m0(1, 0, 0.3), 0.1, 1.14, s * 2.42);
  { const g = new THREE.PlaneGeometry(4.6, 2.3); g.rotateY(Math.PI / 2); m.por(g, [1, 1, 1], m0(6, 0, 0.5), giro(-1.02, 1.85, 0)); } m.por(new THREE.BoxGeometry(0.14, 3.0, 4.9), mad, m0(4, 0, 0.7), giro(-1.15, 1.55, 0));
  for (const x of [1.5, -1.3]) for (const z of [2.55, -2.55]) m.por(new THREE.CylinderGeometry(0.075, 0.09, 3.1, 9), esc, m0(4, 0, 0.7), giro(x, 1.6, z)); b(3.4, 0.14, 0.12, esc, m0(4, 0, 0.7), 0.1, 2.98, 2.55); b(3.4, 0.14, 0.12, esc, m0(4, 0, 0.7), 0.1, 2.98, -2.55); b(0.12, 0.14, 5.4, esc, m0(4, 0, 0.7), 1.5, 2.98);
  { // telhado de palha em quatro águas, com a beirada franjada
    const P = [], V = [], I = [], anel = (rx, rz, y, f) => { for (let k = 0; k < 40; k++) { const t = k / 40, a = t * 4, q = Math.floor(a), e = a - q, c = [[1, -1], [1, 1], [-1, 1], [-1, -1]], A = c[q], B = c[(q + 1) % 4]; P.push(mix(A[0], B[0], e) * rx, y - (f ? 0.10 * ((k * 7) % 5) / 5 : 0), mix(A[1], B[1], e) * rz); V.push(mix(A[0], B[0], e) * rx + mix(A[1], B[1], e) * rz, y); } }; anel(2.75, 3.95, 2.62, 1); anel(2.70, 3.9, 2.86, 0); anel(1.35, 2.35, 3.72, 0); anel(0.05, 1.1, 4.45, 0);
    for (let a = 0; a < 3; a++) for (let k = 0; k < 40; k++) { const i = a * 40 + k, j = a * 40 + ((k + 1) % 40); I.push(i, i + 40, j, j, i + 40, j + 40); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); g.computeVertexNormals(); g.translate(0.15, 0, 0); m.por(g, [0.33, 0.245, 0.135], m0(7, 0, 0.95)); }
  b(0.08, 0.52, 3.4, [1, 1, 1], m0(2, 0, 0.45), 2.35, 3.32, 0, -0.10); for (const z of [-1.5, 0, 1.5]) { m.por(new THREE.SphereGeometry(0.10, 10, 7), [1, 0.72, 0.42], m0(0, 0, 0.4, 2.6), giro(1.2, 2.55, z)); m.por(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 4), [0.03, 0.03, 0.03], m0(0), giro(1.2, 2.8, z)); }
  for (let k = 0; k < 4; k++) { const z = -1.8 + k * 1.2; m.por(new THREE.CylinderGeometry(0.19, 0.17, 0.07, 12), mad, m0(4, 0, 0.5), giro(2.12, 0.86, z)); m.por(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 7), ACO, m0(0, 0.8, 0.3), giro(2.12, 0.48, z)); m.por(new THREE.CylinderGeometry(0.19, 0.21, 0.03, 12), ACO, m0(0, 0.8, 0.35), giro(2.12, 0.16, z)); }
  for (let k = 0; k < 9; k++) { const z = -2.0 + k * 0.5, c = [[0.05, 0.22, 0.06], [0.45, 0.22, 0.02], [0.30, 0.03, 0.02]][k % 3]; m.por(new THREE.CylinderGeometry(0.045, 0.05, 0.24, 8), c, m0(0, 0, 0.15), giro(1.28, 1.30, z + (k % 2) * 0.1)); } for (const z of [1.7, -1.6]) for (const [x, y] of [[0, 0], [0.16, 0.02], [0.08, 0.14]]) m.por(new THREE.IcosahedronGeometry(0.10, 1), [0.075, 0.15, 0.025], m0(0, 0, 0.5), giro(1.36 + x, 1.27 + y, z + x)); // garrafas e cocos no balcão
  return m.geometria();
}
/** Barco de pesca do canal: casco curvo, borda, banco e uma cabine pequena. */
export function geometriaBarco() {
  const m = new Malha(), P = [], V = [], I = [], N = 12, perfil = [[1, 0.55], [0.96, 0.30], [0.72, -0.10], [0, -0.28]]; for (let a = 0; a <= N; a++) { const t = a / N, x = -3.1 + 6.4 * t, w = 1.05 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.25) / 0.75, 2.3)), 0.8) * (0.86 + 0.14 * Math.min(1, t * 5)), sobe = 0.55 * Math.pow(Math.max(0, t - 0.45) / 0.55, 2); for (const s of [1, -1]) for (const [k, y] of perfil) { P.push(x, y + sobe * (y + 0.3), s * k * w); V.push(x, y); } }
  for (let a = 0; a < N; a++) for (const o of [0, 4]) for (let k = 0; k < 3; k++) { const i = a * 8 + o + k, j = i + 8; if (o) I.push(i, j, i + 1, i + 1, j, j + 1); else I.push(i, i + 1, j, i + 1, j + 1, j); } for (let k = 0; k < 3; k++) I.push(k, 4 + k, k + 1, k + 1, 4 + k, 5 + k); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); g.computeVertexNormals(); m.por(g, [1, 1, 1], m0(2, 0, 0.4));
  m.por(new THREE.BoxGeometry(4.6, 0.05, 1.7), [0.26, 0.16, 0.09], m0(4, 0, 0.7), giro(-0.6, 0.30, 0)); m.por(caixa(1.5, 1.25, 1.35, 0.06), BRANCO, m0(1, 0, 0.5), giro(-1.5, 0.95, 0)); m.por(caixa(1.25, 0.42, 1.38, 0.03), [0.03, 0.04, 0.05], m0(5, 0, 0.05), giro(-1.45, 1.18, 0)); m.por(caixa(1.9, 0.07, 1.6, 0.03), [1, 1, 1], m0(2, 0, 0.5), giro(-1.4, 1.62, 0)); m.por(new THREE.CylinderGeometry(0.03, 0.04, 2.2, 6), ACO, m0(0, 0.6, 0.4), giro(0.3, 1.4, 0)); for (const s of [1, -1]) m.por(new THREE.BoxGeometry(5, 0.06, 0.07), BRANCO, m0(0, 0, 0.5), giro(-0.5, 0.57, s * 1.0)); return m.geometria();
}
export function materialMovel(T) {
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }); mat.envMapIntensity = 0.8;
  return iluminar(mat, {
    chave: 'movel', alarga: 'alargar(vMundo)', uniforms: { tCor: { value: T.paredeCor }, tRel: { value: T.paredeRel }, tInt: { value: T.interioresCor } },
    vPars: 'attribute vec3 aCor, iCor; attribute vec4 aMat; varying vec3 vCor, vTom, vNo, vLo; varying vec4 vMt; varying vec2 vUm;', vCorpo: 'vCor=aCor; vTom=iCor; vMt=aMat; vNo=normal; vLo=position*vec3(1.,1.,length(instanceMatrix[2].xyz)); vUm=uv;', fPars: 'uniform sampler2D tCor, tRel, tInt; varying vec3 vCor, vTom, vNo, vLo; varying vec4 vMt; varying vec2 vUm; vec3 T_, B_; float vd_; vec3 luz_;',
    fCor: `diffuseColor.rgb=vCor; rug_=vMt.z; met_=vMt.y*uPbr; luz_=vCor*vMt.w*(1.-.8*uSol); vd_=0.; vec3 an=abs(vNo); T_=an.x>.6?vec3(0.,0.,1.):vec3(1.,0.,0.); B_=an.y>.6?vec3(0.,0.,1.):vec3(0.,1.,0.); vec2 q=vec2(dot(vLo,T_),dot(vLo,B_)); float pt=1.-smoothstep(18.,70.,length(vViewPosition)), g_=texture2D(uRuido,vMundo.zy*.7+vMundo.x*.3).a, s_=texture2D(uRuido,vec2(vMundo.z+vMundo.x,vMundo.y*.4)/7.).g;
      if (vMt.x>6.5) { float f=texture2D(uRuido,vec2(vUm.x*2.6,vUm.y*.28)).a, f2=texture2D(uRuido,vec2(vUm.x*7.,vUm.y*.5)).g; diffuseColor.rgb*=(.35+1.0*f)*(.7+.6*f2); nLocal=vec3((f-.5)*1.6,(f2-.5)*.5,0.)*pt; }
      else if (vMt.x>5.5) { vec3 c=texture2D(tInt,vec2(.5*vUm.x*.98+.005,.8+.2*(.04+.92*vUm.y))).rgb; diffuseColor.rgb=c*.4; luz_=c*mix(1.2,.10,uSol); }
      else if (vMt.x>4.5) { vd_=1.; rug_=.05; }
      else if (vMt.x>3.5) { float v=texture2D(uRuido,an.y>.6||an.x>.6?vec2(vLo.y*1.7+vLo.x*2.1,vLo.z*.10):vec2(vLo.y*1.7,vLo.x*.10)).a, r=abs(fract(vLo.y/.14)-.5); diffuseColor.rgb*=(.55+.9*v)*mix(1.,.55,smoothstep(.44,.49,r)*pt*step(an.y,.6)); nLocal=vec3(0.,(v-.5)*.5,0.)*pt; }
      else if (vMt.x>2.5) { float n=abs(vNo.y)>0.&&vUm.y==0.?vUm.x*2.:vLo.z/.44; float l=vUm.y==0.?step(.9,n):smoothstep(-.1,.1,sin(n*3.14159)); diffuseColor.rgb=mix(vTom,vec3(.62,.59,.53),l)*(.85+.3*s_); rug_=.85; luz_=diffuseColor.rgb*uSolC*.05*max(0.,1.-abs(dot(normalize(vOlho),vec3(0.,1.,0.))))*uSol; } // o pano deixa passar um pouco de sol
      else if (vMt.x>1.5) diffuseColor.rgb=vTom*(.78+.4*s_)*(.9+.2*g_);
      else if (vMt.x>.5) { vec3 tx=texture2D(tCor,q/2.).rgb/vec3(.41,.37,.36), rl=texture2D(tRel,q/2.).rgb; diffuseColor.rgb*=mix(vec3(1.),tx,.8)*(.7+.5*s_)*(an.y>.6?1.:mix(1.,.75,smoothstep(.5,.8,texture2D(uRuido,vec2(q.x*.5,q.y*.06)).g))); nLocal=vec3((rl.xy*2.-1.)*pt,0.); }
      else diffuseColor.rgb*=.85+.3*g_;
      if (uPbr<.5) rug_=.9;`,
    fNormal: 'normal=normalize(normal+(viewMatrix*vec4(T_*nLocal.x+B_*nLocal.y,0.)).xyz*(gl_FrontFacing?1.:-1.));', fEspelho: 'radiance*=1.+2.2*vd_;', fBrilho: 'totalEmissiveRadiance += luz_;',
  });
}

// ---------- chão da calçada, da praia e da cidade ----------
const malhaDeFaixas = (faixas, marca = 0) => { // cada faixa: [xs, ys, tipo]; as fileiras em z são as mesmas em todas
  const NZ = 135, fila = (a) => 174 - (a < 78 ? a * 6 : 468 + (a - 78) * 12), P = [], V = [], I = []; for (const [X, Y, tipo] of faixas) { const b = P.length / 3; for (let a = 0; a <= NZ; a++) X.forEach((x, k) => { P.push(x, Y ? Y[k] : 0, fila(a)); V.push(tipo, marca); }); for (let a = 0; a < NZ; a++) for (let k = 0; k < X.length - 1; k++) { const i = b + a * X.length + k, j = i + X.length; I.push(i, i + 1, j, i + 1, j + 1, j); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); return g;
};
/** As duas calçadas, com o meio-fio. uv.x: 0 chão, 1 beirada em pé. */
export function geometriaCalcada() { const g = malhaDeFaixas([[[8.7, 8.96, 10.6, 15.2], null, 0], [[-15.2, -10.6, -8.96, -8.7], null, 0], [[8.6999, 8.7], [-0.20, 0], 1], [[-8.7, -8.6999], [0, -0.20], 1]]); return g; }
/** O chão do quarteirão que separa as duas ruas da corrida: a largura (x de -1 a 1) vem da conta da rua. uv.y = 1 avisa o shader. */
export function geometriaQuarteirao() { return malhaDeFaixas([[[-1, -0.5, 0, 0.5, 1], null, 0]], 1); }
/** O chão do lado do mar (praia ou centro) e do lado da cidade. */
export function geometriaPraia() { const X = [15.2, 16.2, 17.4, 18.6, 20, 22, 24.5, 27, 31, 36, 41, 46, 54, 64, 74], v = X.map((x) => -x).reverse(); return malhaDeFaixas([[v, null, 0], [[15.2, 44, 80, 200, 480], null, 1]]); }

const MOLHA = 'diffuseColor.rgb*=mix(1.,.55,uMolhado); rug_=mix(rug_,rug_*.45,uMolhado);';
/** Serve às calçadas e ao quarteirão do meio: um shader só abre mais rápido do que dois. */
export function materialCalcada(T) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8 }); mat.envMapIntensity = 0.55;
  return iluminar(mat, {
    chave: 'calcada', alarga: 'uv.y>.5?vMundo:alargar(vMundo)', uniforms: { tPe: { value: T.pedraCor }, tPeR: { value: T.pedraRel }, tGr: { value: T.gramaCor }, tGrR: { value: T.gramaRel }, tCor: { value: T.paredeCor }, tRel: { value: T.paredeRel }, uMolhado: U.uMolhado },
    vPars: 'varying vec3 vBase;', vNormal: 'objectNormal=uv.y>.5?vec3(0.,1.,0.):uv.x>.5?vec3(-sign(position.x),0.,0.):normalize(vec3(0.,1.,-ladeiraRua(position.z)));',
    vCorpo: 'if (uv.y>.5) { float i_=ilha(position.z); vBase=vec3(9.6+i_*(1.-abs(position.x)),0.,1.); transformed.x*=max(i_-.02,0.); transformed.y=i_<.12?-.6:.18; } else { vBase=vec3(position.x,uv.x,0.); transformed.y+=alturaRua(position.z)+.18; }',
    fPars: `${GLSL_CANTEIRO} uniform sampler2D tPe, tPeR, tGr, tGrR, tCor, tRel; uniform float uMolhado; varying vec3 vBase;`,
    fCor: `vec2 q=vMundo.xz; float ax=abs(vBase.x), dv=length(vViewPosition), pt=1.-smoothstep(14.,60.,dv); vec2 wq=fwidth(q); vec4 ru=texture2D(uRuido,q/36.), ru2=texture2D(uRuido,q/7.);
      float fio=vBase.z>.5?0.:smoothstep(8.97+wq.x,8.95-wq.x,ax), cant=vBase.z>.5?-9.:canteiro(vBase.x,vMundo.z), borda=smoothstep(-.16-wq.x,-.14,cant), ver=smoothstep(-.03-wq.x*.5,.01+wq.x*.5,cant); bool mar=vBase.x<0.&&naOrla(vMundo.z)&&vBase.z<.5;
      vec2 up=q/1.6; vec3 pe=texture2D(tPe,up).rgb, pr=texture2D(tPeR,up).rgb; float longe=smoothstep(.022,.06,max(wq.x,wq.y*.5)); vec2 qc=q+(vec2(pe.g,pe.b)-.5)*vec2(.1231,-.1231)*(1.-longe); // o meio da pedra: cada uma é toda clara ou toda escura
      float w=mix(.015,max(wq.x*2.2+wq.y*1.2,.06),longe), dx, preto; // onda do calçadão da praia; do lado da cidade, uma faixa com losangos
      if (mar) { dx=qc.x+largo(qc.y)+.62*sin(qc.y*6.28318/7.2); float f=abs(fract(dx/1.9)-.5)*1.9; preto=mix(smoothstep(.475-w,.475+w,f),.5,smoothstep(.5,1.6,w*2.)); }
      else { float bx=abs(qc.x)-largo(qc.y)*(1.-vBase.z); if (vBase.z>.5) bx=12.9; float f1=smoothstep(w,-w,abs(bx-10.95)-.10)+smoothstep(w,-w,abs(bx-14.75)-.10), lo=abs(bx-12.85)+abs(mod(qc.y,3.6)-1.8); f1+=smoothstep(w,-w,abs(lo-.95)-.17)*step(vBase.z,.5)+smoothstep(w,-w,lo-.34)*step(vBase.z,.5); preto=clamp(f1,0.,1.); }
      vec3 cl=mix(vec3(.44,.405,.345),vec3(.52,.49,.43),ru2.g), c0=mix(cl,vec3(.050,.047,.050),preto)*mix(.55+.9*pe.r,1.,longe)*(.66+.55*ru.g)*mix(1.,.80,smoothstep(.5,.75,ru2.r)); float jt=mix(smoothstep(.10,.55,pr.b),.86,longe); c0*=mix(.34,1.,jt); diffuseColor.rgb=c0; rug_=mix(.9,mix(.62,.40,ru.a),jt); nLocal=vec3((pr.xy*2.-1.)*1.1*(1.-longe),0.);
      { float x0=max(borda*(1.-ver),fio); vec3 tx=texture2D(tCor,q/1.3).rgb/vec3(.41,.37,.36); float ju=smoothstep(.016+wq.y,.006,abs(mod(q.y,1.)-.5))*(1.-smoothstep(.05,.3,wq.y)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.35,.33)*tx*(.6+.6*ru2.g)*(1.-.55*ju),x0); rug_=mix(rug_,.75,x0); nLocal=mix(nLocal,vec3(texture2D(tRel,q/1.3).xy*2.-1.,0.)*pt,x0); } // meio-fio e borda do canteiro
      if (ver>0.) { vec3 g1=texture2D(tGr,q/1.9).rgb, g2=texture2D(tGr,q.yx/3.3+.3).rgb, gg=mix(g1,g2,.4)*vec3(.62,.98,.52)*(.55+.8*ru2.g); gg=mix(gg,vec3(.13,.085,.050)*(.5+.9*ru2.a),smoothstep(.56,.70,ru.r*.5+ru2.r*.5)); gg*=mix(.55,1.,smoothstep(0.,.22,cant)); diffuseColor.rgb=mix(diffuseColor.rgb,gg,ver); rug_=mix(rug_,.9,ver); nLocal=mix(nLocal,vec3(texture2D(tGrR,q/1.9).xy*2.-1.,0.)*1.3*pt,ver); }
      if (vBase.y>.5) { diffuseColor.rgb=vec3(.34,.33,.31)*(.5+.7*ru2.g)*mix(.55,1.,smoothstep(0.,.16,vMundo.y-alturaRua(vMundo.z))); nLocal=vec3(0.); }
      { float po=smoothstep(.54,.62,ru.r*.6+ru2.r*.4)*uMolhado*(1.-ver); diffuseColor.rgb*=mix(1.,.58,uMolhado*(1.-ver*.5)); rug_=mix(rug_*mix(1.,.55,uMolhado),.06,po); nLocal*=1.-po; }
      if (uPbr<.5) rug_=.9;`,
    fNormal: 'normal=normalize(normal+(viewMatrix*vec4(nLocal.x,0.,-nLocal.y,0.)).xyz);',
  });
}
/** Areia da praia, pisada e seca em cima e molhada na beira; no centro e do lado da cidade, chão de cimento entre os prédios. */
export function materialPraia(T) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9 }); mat.envMapIntensity = 0.55;
  return iluminar(mat, {
    chave: 'praia', alarga: 'vec3((uCurvaI.y>.5?clamp(vMundo.x,-100.,100.):vMundo.x)+sign(vMundo.x)*largo(vMundo.z), vMundo.yz)', uniforms: { tCor: { value: T.areiaCor }, tRel: { value: T.areiaRel }, tPar: { value: T.paredeCor }, uMolhado: U.uMolhado },
    vPars: `${GLSL_LUGAR}${GLSL_CHAO} varying vec2 vBase;`,
    vNormal: 'float h_=uv.x>.5?.02:chao(position.x,position.z); { float a_=uv.x>.5?h_:chao(position.x-.7,position.z), b_=uv.x>.5?h_:chao(position.x+.7,position.z); objectNormal=normalize(vec3(a_-b_,1.4,0.)); }',
    vCorpo: 'vBase=vec2(position.x,uv.x); transformed.y=max(h_,-2.3); if (h_<-2.3) transformed.y=.05;',
    fPars: 'uniform sampler2D tCor, tRel, tPar; uniform float uMolhado; varying vec2 vBase;',
    fCor: `if (abs(ateAPonte(vMundo.z))<${CANAL}) discard; vec2 q=vMundo.xz; float ax=-vBase.x, dv=length(vViewPosition), pt=1.-smoothstep(22.,90.,dv); vec4 ru=texture2D(uRuido,q/52.), ru2=texture2D(uRuido,q/9.);
      if (vBase.y<.5 && naOrla(vMundo.z)) {
        vec2 u1=q/3.4, u2=vec2(q.y,-q.x)/5.3+.4; float mm=smoothstep(.38,.62,ru2.r); vec3 a1=texture2D(tCor,u1).rgb, a2=texture2D(tCor,u2).rgb, c=mix(a1,a2,mm), rl=mix(texture2D(tRel,u1).rgb,texture2D(tRel,u2).rgb,mm);
        c=mix(vec3(.60,.50,.355),c,mix(.35,1.,1.-smoothstep(40.,160.,dv)))*vec3(.94,.93,.90)*(.80+.30*ru.g); float bm=${PRAIA.agua.toFixed(1)}+1.6*sin(q.y*.045)+2.2*(ru.r-.5)+.9*sin(uTempo*.42+q.y*.02), mo=smoothstep(bm-7.5,bm-3.6,ax+ru2.g*1.6), sal=smoothstep(.5,.0,abs(ax-bm+7.2+ru2.g*1.5))*.25; // molhada perto da água, com a marca da última onda
        c*=mix(1.,.44,mo); c=mix(c,vec3(.72,.66,.55),sal*(1.-mo)); diffuseColor.rgb=c; rug_=mix(.95,mix(.42,.10,smoothstep(.5,1.,mo)),mo); nLocal=vec3((rl.xy*2.-1.)*mix(1.25,.18,mo)*pt,0.); nLocal.xy+=(vec2(ru2.a,ru2.g)-.5)*.30*(1.-mo)*(1.-smoothstep(60.,200.,dv));
        diffuseColor.rgb*=mix(.62,1.,smoothstep(15.2,15.55,ax)); // sombra macia no pé do calçadão
      } else { vec3 tx=texture2D(tPar,q/3.).rgb/vec3(.41,.37,.36); vec2 j=abs(fract(q/3.)-.5); float ju=smoothstep(.492,.498,max(j.x,j.y))*(1.-smoothstep(.02,.1,fwidth(q.y))); diffuseColor.rgb=vec3(.19,.18,.17)*tx*(.6+.7*ru.g)*(1.-.5*ju); rug_=.85; }
      ${MOLHA}`,
    fNormal: 'normal=normalize(normal+(viewMatrix*vec4(nLocal.x,0.,-nLocal.y,0.)).xyz);',
  });
}

// ---------- mar e canal ----------
/** O mar: perto da praia ele é claro, quebra em ondas e deixa espuma; longe é escuro e brilha na direção do sol. uv.x = 1: a água parada do canal, embaixo da ponte. */
export function materialMar() {
  const mat = new THREE.MeshStandardMaterial({ color: 0x0b1a20, roughness: 0.14, metalness: 0 }); mat.envMapIntensity = 1.25;
  return iluminar(mat, {
    chave: 'mar', alarga: 'vec3((uCurvaI.y>.5?clamp(vMundo.x,-100.,100.):vMundo.x)+sign(vMundo.x)*largo(vMundo.z), vMundo.yz)', vPars: 'varying vec2 vMar;', vCorpo: 'vMar=vec2((modelMatrix*vec4(position,1.)).x,uv.x);', fPars: 'varying vec2 vMar;',
    fCor: `vec2 q=vMundo.xz; float d=length(vViewPosition), lj=1./(1.+d*.010); vec2 a=texture2D(uRuido,q/46.+vec2(uTempo*.010,uTempo*.006)).ga-.5, b=texture2D(uRuido,q/13.-vec2(uTempo*.018,uTempo*.012)).ga-.5, c=texture2D(uRuido,q/3.7+vec2(uTempo*.05,-uTempo*.03)).ga-.5; nLocal=vec3(a*.34+b*.24*mix(1.,lj,.6)+c*.16*lj,0.)*(vMar.y>.5?.55:1.); rug_=mix(.10,.30,smoothstep(20.,400.,d));
      if (vMar.y>.5) diffuseColor.rgb=vec3(.020,.032,.026); else { float ax=-vMar.x, fu=clamp((ax-${PRAIA.agua.toFixed(1)})/46.,0.,1.); vec4 r1=texture2D(uRuido,q/64.); diffuseColor.rgb=mix(vec3(.085,.135,.110),vec3(.010,.030,.038),pow(fu,.55));
      float esp=0., cr=0.; vec2 fr=vec2(texture2D(uRuido,q/5.+uTempo*.02).a,texture2D(uRuido,q/1.7-uTempo*.03).g); float ren=smoothstep(.40,.62,fr.x*.6+fr.y*.5); // espuma rendada
      for (int k=0;k<3;k++) { float fk=float(k), vai=fract(uTempo*.045+fk/3.), x0=mix(34.,0.,vai)+${PRAIA.agua.toFixed(1)}-1.+6.*(texture2D(uRuido,vec2(q.y/190.+fk*.37,uTempo*.002+fk*.2)).r-.5)*2., e=ax-x0, f=smoothstep(.0,.20,vai)*smoothstep(1.,.86,vai), qb=smoothstep(.30,.62,texture2D(uRuido,vec2(q.y/58.+fk*.5,fk*.31+uTempo*.006)).g+.28*vai); cr+=f*exp(-pow((e-.9)/1.3,2.))*(1.-.5*qb); esp=max(esp,f*qb*smoothstep(-.35,.15,e)*smoothstep(mix(1.,7.,vai),.2,e)*mix(1.,ren,smoothstep(.2,1.4,e))); nLocal.x+=f*.55*(exp(-pow((e+.5)/.9,2.))-exp(-pow((e-2.)/1.5,2.))); }
      { float bm=${PRAIA.agua.toFixed(1)}+1.6*sin(q.y*.045)+2.2*(texture2D(uRuido,q/52.).r-.5)+.9*sin(uTempo*.42+q.y*.02), e=ax-bm; esp=max(esp,smoothstep(-2.6,-2.2,e)*smoothstep(1.6,-1.9,e)*mix(1.,ren,smoothstep(-2.1,-.4,e))*.9); } // a renda que lambe a areia
      diffuseColor.rgb=mix(diffuseColor.rgb+vec3(.05,.10,.085)*cr,vec3(.66,.66,.63),esp); rug_=mix(rug_,.85,esp); nLocal.xy=mix(nLocal.xy,(fr-.5)*.6,esp); }`,
    fNormal: 'normal=normalize(normal+(viewMatrix*vec4(nLocal.x,0.,nLocal.y,0.)).xyz);',
  });
}
export function geometriaMar() { const X = [-1440, -700, -350, -200, -120, -90, -70, -58, -50, -44, -38], P = [], I = [], NZ = 110; for (let a = 0; a <= NZ; a++) for (const x of X) P.push(x, MAR, 174 - a * 12); for (let a = 0; a < NZ; a++) for (let k = 0; k < X.length - 1; k++) { const i = a * X.length + k, j = i + X.length; I.push(i, i + 1, j, i + 1, j + 1, j); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); return g; }
/** A água do canal, atravessada embaixo da ponte. */
export function geometriaCanal() { const g = new THREE.PlaneGeometry(440, PONTE.canal * 2, 44, 1); g.rotateX(-Math.PI / 2); g.translate(182, MAR, 0); g.attributes.uv.array.fill(1); return g; }
/** Bem longe, onde a malha acaba (e nas curvas da corrida): um plano da cor do mar. A névoa junta ele com o horizonte. */
export function planoDeLonge() {
  const g = new THREE.PlaneGeometry(5200, 5200); g.rotateX(-Math.PI / 2);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uSolC: U.uSolC, uSol: U.uSol, uRuido: U.uRuido, uTempo: U.uTempo }, vertexShader: `varying vec2 q; void main(){ vec3 p=position+vec3(cameraPosition.x,${(MAR - 0.5).toFixed(2)},cameraPosition.z); q=p.xz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'varying vec2 q; uniform sampler2D uRuido; uniform vec3 uSolC; uniform float uSol, uTempo; void main(){ float n=texture2D(uRuido,q/90.+uTempo*.004).g*.6+texture2D(uRuido,q/31.-uTempo*.006).a*.4; gl_FragColor=vec4(mix(vec3(.010,.014,.024),vec3(.20,.20,.215)*(.62+.8*n),uSol),1.); }' }));
}

// ---------- guard-rail e arquibancada ----------
/** A chapa em W do guard-rail: 1 x 1 x 1. De perto tem 12 gomos, para poder amassar; de longe, 2. */
export function geometriaRail(NZ = 12) {
  const perfil = NZ < 3 ? [[0.1, -0.5], [-0.5, -0.33], [-0.5, -0.17], [0.42, 0], [-0.5, 0.17], [-0.5, 0.33], [0.1, 0.5]] : [[0.1, -0.5], [0.1, -0.44], [-0.5, -0.33], [-0.5, -0.17], [0.42, -0.06], [0.42, 0.06], [-0.5, 0.17], [-0.5, 0.33], [0.1, 0.44], [0.1, 0.5]], P = [], N = [], V = [], I = [];
  for (let k = 0; k < perfil.length - 1; k++) { const [x0, y0] = perfil[k], [x1, y1] = perfil[k + 1], ex = (x1 - x0) * 0.09, ey = (y1 - y0) * 0.31, c = Math.hypot(ex, ey), n = [-ey / c * 0.09, ex / c * 0.31], b = P.length / 3; for (let a = 0; a <= NZ; a++) for (const [x, y] of [[x0, y0], [x1, y1]]) { P.push(x, y, 0.5 - a / NZ); N.push(n[0], n[1], 0); V.push(a / NZ, y); } for (let a = 0; a < NZ; a++) { const i = b + a * 2; I.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); return g;
}
export const PLATEIA = { comp: 24, degraus: 12, x0: 19.0, dx: 0.86, dy: 0.42, y0: 1.5 };
/** Um pedaço de 24 m de arquibancada de concreto, do lado do mar: x = 0 na frente e negativo para trás. */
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
