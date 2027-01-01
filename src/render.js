// Os passos do desenho: 1) mapa de sombras (sombras.js); 2) reflexo planar da rua; 3) retrovisor; 4) a cena em HDR;
// 5) luz volumétrica; 6) brilho (bloom); 7) correção de cor e saída. Cada efeito pode ser ligado e desligado no menu Gráficos.
import * as THREE from 'three';
import { U, NPL, NFAROL, POSTE, GLSL_SOMBRA, CURVO, GLSL_TARDE } from './materiais.js';
import { GLSL_PONTE } from './pista.js';

export const QUALIDADES = {
  leve: { pixels: 0.62e6, msaa: 0, reflexo: 0.34, volume: 0.30, lampadas: 6, amostras: 2, espelho: false, chuva: 0, buraco: 9, fogo: 8, sombra: { postes: 3, casa: 384, sol: 768, amostras: 1 } },
  media: { pixels: 1.25e6, msaa: 2, reflexo: 0.42, volume: 0.36, lampadas: 8, amostras: 3, espelho: true, chuva: 260, buraco: 13, fogo: 12, sombra: { postes: 4, casa: 512, sol: 1024, amostras: 2 } },
  alta: { pixels: 2.6e6, msaa: 4, reflexo: 0.55, volume: 0.5, lampadas: 10, amostras: 4, espelho: true, chuva: 520, buraco: 18, fogo: 18, sombra: { postes: 6, casa: 768, sol: 1536, amostras: 4 } },
};

// Filtros da correção de cor: sombra, meio e luz (lift, gamma, gain), saturação, contraste e a cor do tom frio/quente.
export const FILTROS = {
  cinema: { nome: 'Natural', sombra: [0.004, 0.005, 0.007], meio: [1.0, 1.0, 1.0], luz: [1.0, 1.0, 1.0], sat: 0.96, contraste: 1.0, frio: [0.97, 1.0, 1.04], quente: [1.02, 1.0, 0.97], beira: 0.20, grao: 0.007 },
  neon: { nome: 'Neon', sombra: [0.004, -0.002, 0.018], meio: [1.02, 0.97, 1.06], luz: [1.03, 0.98, 1.05], sat: 1.34, contraste: 1.10, frio: [0.92, 0.92, 1.22], quente: [1.10, 0.96, 1.0] },
  filme: { nome: 'Filme antigo', sombra: [0.016, 0.012, 0.006], meio: [1.04, 1.01, 0.94], luz: [1.03, 1.0, 0.88], sat: 0.72, contraste: 1.02, frio: [0.98, 1.02, 0.96], quente: [1.08, 1.02, 0.86] },
};

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const passe = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, defines, depthTest: false, depthWrite: false, toneMapped: false });

const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), N1 = new THREE.Vector3(), P1 = new THREE.Vector3(), Q1 = new THREE.Vector4(), N33 = new THREE.Matrix3(), CORTE = new THREE.Plane();

export class Render {
  constructor(canvas, cena) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; /* a curva ACES e a exposição entram no último passo (filme), depois da névoa e do brilho */ r.autoClear = false; r.info.autoReset = false;
    this.cena = cena; this.q = QUALIDADES.media; this.nomeQ = 'media'; this.escala = 1; this.quadro = 0;
    this.efeitos = { pbr: true, normais: true, sombras: true, reflexo: true, brilho: true, volume: true, cor: true, desfoque: true, gotas: true }; this.filtro = 'cinema';
    this.camReflexo = new THREE.PerspectiveCamera(); this.camReflexo.layers.set(0); this.camReflexo.layers.enable(4);
    this.camEspelho = new THREE.PerspectiveCamera(24, 3.6, 0.3, 700); this.camEspelho.layers.enable(1); this.camEspelho.layers.enable(2); this.camEspelho.layers.enable(4);
    const HF = THREE.HalfFloatType, rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.rtReflexo = rt({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.rtEspelho = rt({ depthBuffer: true, samples: 2 }); this.rtEspelho.setSize(460, 128);
    this.rtVol = rt(); this.rtComp = rt(); this.rtB = Array.from({ length: 6 }, () => rt()); this.rtS = Array.from({ length: 5 }, () => rt());
    U.uReflexo.value = this.rtReflexo.texture;
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.tela = new THREE.Mesh(tri); this.tela.frustumCulled = false; this.camTela = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.cenaTela = new THREE.Scene(); this.cenaTela.add(this.tela);

    const comum = { tProf: { value: null }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uTempo: U.uTempo };
    this.mVol = passe({ ...comum, uPoste: U.uPoste, uPL: U.uPL, uPLc: U.uPLc, uFarol: U.uFarol, uFarolD: U.uFarolD, uFarolC: U.uFarolC, uRuido: U.uRuido, ...CURVO, uMapa: U.uMapa, uMapaC: U.uMapaC, uMapaP: U.uMapaP, uFarolM: U.uFarolM, uFarolN: U.uFarolN, uNevoa: { value: 0.0062 }, uSolT: { value: new THREE.Vector4() } }, `
      varying vec2 vUv; uniform sampler2D tProf, uRuido; uniform mat4 uInv; uniform vec3 uCam, uPoste; uniform float uTempo, uNevoa; uniform vec4 uSolT;
      uniform vec4 uPL[${NPL}]; uniform vec3 uPLc[${NPL}]; uniform vec4 uFarol[${NFAROL}]; uniform vec4 uFarolD[${NFAROL}]; uniform vec3 uFarolC[${NFAROL}];
      ${GLSL_PONTE}
      ${GLSL_SOMBRA}
      // trecho do raio de visão que passa dentro de um cone de luz
      vec2 noCone(vec3 co, vec3 rd, vec3 d, float c2, float fim){
        float a=dot(rd,d), b=dot(co,d), A=a*a-c2, B=2.*(a*b-dot(rd,co)*c2), C=b*b-dot(co,co)*c2, D=B*B-4.*A*C;
        float t0=0., t1=fim;
        if (D<0.) return A<0. ? vec2(1.,0.) : (a>0. ? vec2(max(0.,-b/a),fim) : vec2(0.,min(fim,-b/a)));
        D=sqrt(D); float r1=(-B-D)/(2.*A), r2=(-B+D)/(2.*A); if (r1>r2) { float q=r1; r1=r2; r2=q; }
        if (A<0.) { float m=(r1+r2)*.5; if (b+a*m<0.) return vec2(1.,0.); return vec2(max(0.,r1),min(fim,r2)); }
        return a>0. ? vec2(max(0.,r2),fim) : vec2(0.,min(fim,r1));
      }
      void main(){
        float z=texture2D(tProf,vUv).r; vec4 w=uInv*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 p=w.xyz/w.w, rd=p-uCam; float dist=length(rd); rd/=dist; dist=min(dist,420.);
        float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uTempo*7.13); vec3 som=vec3(0.);
        // cones dos postes (a conta anda de poste em poste, na direção do olhar)
        float passo=${(POSTE.passo / 2).toFixed(1)}, sg=rd.z<0.?-1.:1., k0=floor(uCam.z/passo+.5);
        if (uPoste.r>.03) for (int i=-1;i<NL;i++) {
          float k=k0+sg*float(i); float lado=mod(k,2.)<.5?1.:-1.; float th; vec3 L=curvarT(vec3(lado*posteX(k*passo),${POSTE.y}+alturaRua(k*passo),k*passo),th), co=uCam-L, d=vec3(-lado*.14*cos(th),-.99,-lado*.14*sin(th));
          vec2 t=noCone(co,rd,d,.34,dist); if (rd.y<-.001) t.y=min(t.y,(uCam.y+.8)/-rd.y); if (t.y<=t.x) continue;
          float dt=(t.y-t.x)/float(NS), s=0.; for (int j=0;j<NS;j++) { vec3 q=co+rd*(t.x+(float(j)+.35+.3*ig)*dt); float d2=dot(q,q); float c=dot(q,d)*inversesqrt(d2); s+=smoothstep(.583,.93,c)/(d2+2.2)*smoothstep(3.,20.,t.x+(float(j)+.5)*dt); }
          float m=(t.x+t.y)*.5; vec3 q=uCam+rd*m; float n=texture2D(uRuido,q.xz/24.+vec2(q.y*.06,uTempo*.02)).r; som+=uPoste*(s*dt*exp(-m*uNevoa*1.1)*(.35+1.1*n)*(1.5+.09*uLarg.x));
        }
        // faróis e holofote
        for (int i=0;i<${NFAROL};i++) if (uFarol[i].w>0.) {
          float th; vec3 co=uCam-curvarT(uFarol[i].xyz,th), d=uFarolD[i].xyz; d=vec3(cos(th)*d.x-sin(th)*d.z,d.y,cos(th)*d.z+sin(th)*d.x); float b=uFarolD[i].w; vec2 t=noCone(co,rd,d,b*b,dist); if (t.y<=t.x) continue; t.y=min(t.y,t.x+90.);
          float dt=(t.y-t.x)/float(NS+3), s=0.; for (int j=0;j<NS+3;j++) { float tt=t.x+(float(j)+ig)*dt; vec3 q=co+rd*tt; float d2=dot(q,q); float c=dot(q,d)*inversesqrt(d2); vec3 qq=uCam+rd*tt; float n=texture2D(uRuido,qq.xz/11.+vec2(qq.y*.13,-uTempo*.05)).g; float a=smoothstep(b,mix(b,1.,.75),c); if (a>0. && uMapaC.w>.5 && uCurvaI.y<.5) a*=sqrt(sombraFarol(i,qq,1.)); s+=a*a*(.35+1.3*n)/(d2+3.)*exp(-tt*uNevoa); }
          float fase=i==1?mix(1.5,.06,.5+.5*dot(rd,d)):1.; som+=uFarolC[i]*(uFarol[i].w*s*dt*fase*(i==2?.0016:.00016));
        }
        // sirenes e lanternas: integral exata da luz pontual na névoa
        for (int i=0;i<${NPL};i++) if (uPL[i].w>0.) { vec3 v=curvar(uPL[i].xyz)-uCam; float b=dot(v,rd), h=sqrt(max(dot(v,v)-b*b,.12)); som+=uPLc[i]*((atan((dist-b)/h)+atan(b/h))/h*(i>5?.0011:.0045)*exp(-max(b,0.)*uNevoa)); }
        // raios do sol: anda do ponto até o sol na tela e soma onde dá para ver o céu (prédios, árvores e morros cortam o raio)
        if (uSolT.w>.01) { vec2 r=uSolT.xy-vUv; r*=min(1.,.75/max(length(r),.001)); float s=0.; for (int i=0;i<12;i++) { vec2 u=vUv+r*(float(i)+ig)/12.; if (max(abs(u.x-.5),abs(u.y-.5))<.5) s+=step(.99999,textureLod(tProf,u,0.).r)*(1.-float(i)/15.); } vec2 q=(vUv-uSolT.xy)*vec2(uSolT.z,1.); som+=vec3(1.,.74,.46)*uSolT.w*(s/12.)*exp(-dot(q,q)*2.6); }
        gl_FragColor=vec4(max(som,vec3(0.)),dist);
      }`, { NL: 8, NS: 3 });
    // um material por qualidade, com as mesmas variáveis: assim trocar de qualidade no meio do jogo não faz a placa de vídeo parar para preparar o efeito
    this.vols = Object.fromEntries(Object.entries(QUALIDADES).map(([n, q]) => [n, passe(this.mVol.uniforms, this.mVol.fragmentShader, { NL: q.lampadas, NS: q.amostras })])); this.mVol = this.vols.media;
    this.mComp = passe({ ...comum, tCena: { value: null }, tVol: { value: null }, uVolPx: { value: new THREE.Vector2() }, uVol: { value: 1 }, uPoste: U.uPoste, uSol: U.uSol, uSolD: U.uSolD, uGiro: U.uGiro, uChuva: U.uChuva, uNevoa: { value: 0.0042 }, uFog: { value: new THREE.Vector4(0.82, 0.68, 0.54, 0.0013) } }, `
      ${GLSL_TARDE}
      // um ponto inválido (divisão por zero na placa de vídeo) viraria uma mancha preta na tela toda, porque o brilho o espalha
      float limpo1(float v){ return v>0.?min(v,90.):0.; } vec3 limpo(vec3 c){ return vec3(limpo1(c.r),limpo1(c.g),limpo1(c.b)); }
      varying vec2 vUv; uniform sampler2D tCena, tVol, tProf; uniform vec4 uFog; uniform mat4 uInv; uniform vec3 uCam, uPoste; uniform vec2 uVolPx; uniform float uVol, uNevoa, uSol, uChuva, uGiro; uniform vec3 uSolD;
      void main(){
        vec3 c=limpo(texture2D(tCena,vUv).rgb); float z=texture2D(tProf,vUv).r; vec4 w=uInv*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 rd=w.xyz/w.w-uCam; float dist=length(rd); rd/=dist;
        // névoa mais densa perto do chão
        float ceu=step(.99999,z), dd=min(dist,700.); float a=uNevoa*(1.+.9*uChuva-.55*uSol)*exp(-uCam.y*.030), ry=rd.y*.030; float q=a*(abs(ry)>1e-4?(1.-exp(-ry*dd))/ry:dd); float T=exp(-q); T=mix(T,mix(T,1.,.45),ceu); { float qe=uFog.w*dd*exp(-uCam.y*.012)*mix(1.,.45,smoothstep(0.,.35,rd.y)); T=mix(T,mix(exp(-qe*qe-.0004*dd),1.,ceu),uSol*(1.-.6*uChuva)); } // no fim de tarde a névoa é exponencial ao quadrado (como o FogExp2) e tem a cor do horizonte
        float fr=exp(-pow(atan(rd.x,-rd.z)+uGiro,2.)*1.6); vec3 nev=mix(vec3(.020,.030,.055),vec3(.36,.125,.062),fr*exp(-max(rd.y,0.)*6.)*.62)+uPoste*.010;
        { vec3 ns=tarde(normalize(vec3(rd.x,max(rd.y,.02),rd.z)),uSolD); nev=mix(nev,mix(mix(ns,uFog.rgb,.35)*.80,vec3(.22,.22,.25),uChuva*.7),uSol); }
        c=c*T+nev*(1.-T);
        if (uVol>.01) { // aumenta o volume de luz sem borrar as bordas dos carros
          vec2 p=vUv*uVolPx-.5, f=fract(p), b=(floor(p)+.5)/uVolPx, e=1./uVolPx; vec3 s=vec3(0.); float tw=0.; float ref=min(dist,420.);
          for (int i=0;i<16;i++) { vec2 o=vec2(float(i&3),float(i>>2))-1.; vec4 v=texture2D(tVol,b+o*e); vec2 q2=abs(o-f)/2.; float wb=max(0.,1.-q2.x)*max(0.,1.-q2.y)+.002; wb/=.02+abs(v.a-ref)/(ref+1.); s+=v.rgb*wb; tw+=wb; }
          c+=limpo(s/tw)*uVol;
        }
        gl_FragColor=vec4(limpo(c),1.);
      }`);
    this.mDesce = passe({ t: { value: null }, px: { value: new THREE.Vector2() }, uPrim: { value: 0 }, uLim: { value: 0.75 } }, `
      varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float uPrim, uLim; vec3 s(float x,float y){ vec3 c=texture2D(t,vUv+vec2(x,y)*px).rgb; if(uPrim>.5){ float l=max(c.r,max(c.g,c.b)); float k=max(l-uLim,0.); c*=k/(l+1e-4)/(1.+k*.055); } return c; }
      void main(){ vec3 a=s(-2.,2.)+s(2.,2.)+s(-2.,-2.)+s(2.,-2.), b=s(0.,2.)+s(-2.,0.)+s(2.,0.)+s(0.,-2.), c=s(-1.,1.)+s(1.,1.)+s(-1.,-1.)+s(1.,-1.); gl_FragColor=vec4(a*.03125+b*.0625+c*.125+s(0.,0.)*.125,1.); }`);
    this.mSobe = passe({ t: { value: null }, t2: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.8 } }, `
      varying vec2 vUv; uniform sampler2D t, t2; uniform vec2 px; uniform float k; vec3 s(float x,float y){ return texture2D(t,vUv+vec2(x,y)*px).rgb; }
      void main(){ vec3 c=(s(-1.,1.)+s(1.,1.)+s(-1.,-1.)+s(1.,-1.))+2.*(s(0.,1.)+s(-1.,0.)+s(1.,0.)+s(0.,-1.))+4.*s(0.,0.); gl_FragColor=vec4(texture2D(t2,vUv).rgb+c/16.*k,1.); }`);
    this.mFim = passe({
      t: { value: null }, tB: { value: null }, tE: { value: null }, uTempo: U.uTempo, uBrilho: { value: 1 }, uCor: { value: 1 }, uAspecto: { value: 1 }, uVel: { value: 0 }, uDano: { value: 0 }, uSirene: { value: new THREE.Vector2() }, uCinza: { value: 0 }, uCentro: { value: new THREE.Vector2(0.5, 0.5) },
      uGotas: { value: 0 }, uExp: { value: 1.1 }, uSomb: { value: new THREE.Vector3() }, uMeio: { value: new THREE.Vector3() }, uLuz: { value: new THREE.Vector3() }, uFrio: { value: new THREE.Vector3() }, uQuente: { value: new THREE.Vector3() }, uSC: { value: new THREE.Vector2() }, uBeira: { value: new THREE.Vector2(0.5, 0.02) }, uEsp: { value: new THREE.Vector4() }, uPx: { value: new THREE.Vector2() },
    }, `
      varying vec2 vUv; uniform sampler2D t,tB,tE; uniform float uTempo,uBrilho,uCor,uAspecto,uVel,uDano,uExp,uCinza,uGotas; uniform vec2 uSirene,uSC,uPx,uCentro,uBeira; uniform vec3 uSomb,uMeio,uLuz,uFrio,uQuente; uniform vec4 uEsp;
      vec3 filme(vec3 c){ // curva ACES
        c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
      vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }
      vec3 colorir(vec3 c){
        float l=dot(c,vec3(.2126,.7152,.0722)); c=c*uLuz+uSomb*(1.-c); c=pow(max(c,0.),1./uMeio); c*=mix(uFrio,uQuente,smoothstep(.02,.55,l)); // sombra fria, luz quente
        l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSC.x); return clamp((c-.18)*uSC.y+.18,0.,1.); }
      // gotas na lente: cada uma entorta a imagem, como uma lentezinha, e escorre com o vento
      vec2 gotas(vec2 uv, float t, out float br){ br=0.; vec2 o=vec2(0.); for (int k=0;k<2;k++) { float e=k==0?9.:17.; vec2 g=uv*vec2(uAspecto,1.)*e; g.y+=t*(k==0?.10:.0)*e*.2; vec2 c=floor(g), f=fract(g)-.5; vec3 h=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9)))+float(k)*7.)*43758.5453);
          float vida=fract(t*(.10+.10*h.z)+h.x); vec2 d=f-(h.xy-.5)*.55; d.y*=d.y>0.?.70:1.05; float R=(.07+.17*h.z*h.z)*smoothstep(0.,.08,vida)*smoothstep(1.,.55,vida)*step(h.y,uGotas*.62); float r=length(d); if (R>.01 && r<R) { float q=r/R; o-=d/e*(1.-q*q)*2.6/vec2(uAspecto,1.); br+=smoothstep(.45,1.,q)*smoothstep(-.2,.9,-d.y/R)*.30+smoothstep(.22,0.,length(d/R-vec2(-.30,.42)))*.5; } } return o; }
      void main(){
        vec2 U0=vUv; float gb=0.; if (uGotas>.01) U0+=gotas(vUv,uTempo,gb); // as gotas na lente são a única coisa que entorta a imagem, e só na chuva
        vec2 d=vUv-uCentro; float r2=dot(d*vec2(uAspecto,1.),d*vec2(uAspecto,1.))/max(1.,uAspecto*uAspecto*.6); vec3 c;
        float bo=uVel*smoothstep(.02,.42,r2);
        if (bo>.002) { c=vec3(0.); float tw=0.; float ig=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); for (int i=0;i<7;i++) { float k=(float(i)+ig)/7.*bo; vec2 u=U0-d*k; float ca=bo*.012; c+=vec3(texture2D(t,u-d*ca).r,texture2D(t,u).g,texture2D(t,u+d*ca).b); tw+=1.; } c/=tw; } else c=texture2D(t,U0).rgb;
        c=c*(1.-.25*gb)+gb*.05; if (uBrilho>.5) c+=texture2D(tB,U0).rgb*.145;
        c=filme(c*uExp);
        if (uEsp.z>0.) { // retrovisor
          vec2 p=(vUv-uEsp.xy)*uPx, b=uEsp.zw*uPx*.5, rr=vec2(b.y*.45); vec2 q=abs(p)-b+rr; float k=length(max(q,0.))+min(max(q.x,q.y),0.)-rr.x;
          if (k<4.) { vec2 e=(vUv-uEsp.xy)/uEsp.zw+.5; vec3 m=filme(texture2D(tE,vec2(1.-e.x,e.y)).rgb*uExp*1.12); m*=1.-.35*smoothstep(-14.,0.,k); vec3 moldura=mix(vec3(.004),vec3(.05),smoothstep(2.6,.6,k)); c=mix(mix(m,moldura,smoothstep(-1.,.5,k)),c,smoothstep(2.6,4.,k)); }
        }
        if (uCor>.5) c=colorir(c);
        float v=1.-uBeira.x*smoothstep(.12,.62,r2); c*=mix(1.,v,uCor*.5+.5);
        float lado=smoothstep(.22,.5,abs(vUv.x-.5)); c+=vec3(.55,.02,.03)*uSirene.x*lado*step(vUv.x,.5)*.5+vec3(.03,.10,.60)*uSirene.y*lado*step(.5,vUv.x)*.5;
        c=mix(c,vec3(1.,.93,.85)*.9,uDano); float l=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(l)*vec3(.80,.90,1.10),uCinza);
        c=srgb(c); float g=fract(sin(dot(gl_FragCoord.xy+fract(uTempo)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5; c+=g*mix(.008,uBeira.y,uCor);
        gl_FragColor=vec4(c,1.);
      }`);
  }

  usar(nome) { this.nomeQ = nome; this.q = QUALIDADES[nome]; this.mVol = this.vols[nome]; this.refazer = true; }
  /** Prepara os efeitos das três qualidades. Na abertura do jogo, para nenhuma troca parar a imagem depois. */
  preparar() { this.r.setRenderTarget(this.rtVol); const pronto = Object.values(this.vols).map((m) => { this.tela.material = m; return this.r.compileAsync(this.cenaTela, this.camTela); }); this.r.setRenderTarget(null); return Promise.all(pronto); }
  /** Desenha uma vez, bem pequeno, em cada qualidade mais leve que a atual. Mudar o alisamento das bordas (msaa) faz a placa de vídeo refazer todos os materiais; aqui isso acontece na abertura, e não no meio da corrida. */
  aquecer(cam, op) { const nome = this.nomeQ, { w, h, dpr } = this, N = Object.keys(QUALIDADES); for (const n of N.slice(0, N.indexOf(nome))) { this.usar(n); this.tamanho(96, 54, 1); this.desenhar(cam, op); } this.usar(nome); this.tamanho(w, h, dpr); this.desenhar(cam, op); }
  /** Só anota o tamanho. Mudar o tamanho da tela apaga a imagem, então isso acontece no começo do próximo desenho, no mesmo quadro: a tela nunca aparece preta. */
  tamanho(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.mudou = true; }
  aplicarTamanho() {
    this.mudou = false; const { w, h, dpr } = this, maxE = Math.min(dpr, 2), k = Math.min(maxE, Math.sqrt(this.q.pixels / (w * h))) * this.escala, pw = Math.max(2, Math.round(w * k)), ph = Math.max(2, Math.round(h * k));
    if (!this.refazer && this.pw === pw && this.ph === ph) return; this.refazer = false; this.pw = pw; this.ph = ph;
    this.r.setPixelRatio(1); this.r.setSize(pw, ph, false);
    this.rtCena?.depthTexture?.dispose(); this.rtCena?.dispose();
    this.rtCena = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: this.q.msaa, depthTexture: new THREE.DepthTexture(pw, ph, THREE.UnsignedIntType) });
    this.rtComp.setSize(pw, ph); this.rtReflexo.setSize(Math.round(pw * this.q.reflexo), Math.round(ph * this.q.reflexo)); U.uReflexoMip.value = Math.min(5, Math.floor(Math.log2(ph * this.q.reflexo)) - 2);
    this.rtVol.setSize(Math.max(2, Math.round(pw * this.q.volume)), Math.max(2, Math.round(ph * this.q.volume)));
    let bw = pw, bh = ph; this.rtB.forEach((b, i) => { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); b.setSize(bw, bh); if (this.rtS[i]) this.rtS[i].setSize(bw, bh); });
  }

  passe(mat, alvo) { this.tela.material = mat; this.r.setRenderTarget(alvo); this.r.render(this.cenaTela, this.camTela); }

  // O espelho é o plano da rua onde o olhar bate, com a inclinação dali: na ponte ele sobe e deita junto com a pista.
  prepararReflexo(cam, plano) {
    const c = this.camReflexo, e = cam.matrixWorld.elements, th = plano?.th || 0, n = N1.set(plano ? -Math.sin(plano.a) * Math.sin(th) : 0, plano ? Math.cos(plano.a) : 1, plano ? Math.sin(plano.a) * Math.cos(th) : 0), p0 = P1.set(plano?.x || 0, plano ? plano.y : 0, plano ? plano.z : 0);
    const pos = V1.setFromMatrixPosition(cam.matrixWorld), frente = V2.set(-e[8], -e[9], -e[10]), cima = V3.set(e[4], e[5], e[6]), d = (pos.x - p0.x) * n.x + (pos.y - p0.y) * n.y + (pos.z - p0.z) * n.z;
    c.position.copy(pos).addScaledVector(n, -2 * d); frente.addScaledVector(n, -2 * frente.dot(n)); c.up.copy(cima).addScaledVector(n, -2 * cima.dot(n)); c.lookAt(frente.add(c.position)); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld();
    const M = c.projectionMatrix.copy(cam.projectionMatrix); U.uReflexoM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(M).multiply(c.matrixWorldInverse);
    // corta o que está abaixo do espelho (da ponte, a rua lá embaixo não pode aparecer no reflexo): o plano de perto da câmera vira o próprio espelho
    const w = CORTE.setFromNormalAndCoplanarPoint(n, p0).applyMatrix4(c.matrixWorldInverse), q = Q1.set(w.normal.x, w.normal.y, w.normal.z, w.constant), m = M.elements, k = 2 / (q.x * ((Math.sign(q.x) + m[8]) / m[0]) + q.y * ((Math.sign(q.y) + m[9]) / m[5]) - q.z + q.w * ((1 + m[10]) / m[14]));
    m[2] = q.x * k; m[6] = q.y * k; m[10] = q.z * k + 1; m[14] = q.w * k; c.projectionMatrixInverse.copy(M).invert();
  }

  desenhar(cam, op = {}) {
    if (this.mudou) this.aplicarTamanho(); const r = this.r, ef = this.efeitos; r.info.reset(); this.quadro++;
    U.uPbr.value = ef.pbr ? 1 : 0; U.uNormal.value = ef.normais ? 1 : 0; U.uPassos.value = this.q.buraco; cam.updateMatrixWorld();
    const comSombra = ef.sombras && this.sombras; U.uMapaC.value.w = 0; if (comSombra) { this.sombras.usar(this.q.sombra); this.sombras.desenhar(r, cam); U.uMapaC.value.w = 0; } // o reflexo e o retrovisor ficam sem o mapa, para pesar menos
    const longe = U.uLonge.value; U.uLonge.value = Math.min(longe, 28); // no reflexo e no retrovisor, que são pequenos, quase toda árvore é só a foto
    if (ef.reflexo) { this.prepararReflexo(cam, op.espelhoDaRua); r.setRenderTarget(this.rtReflexo); r.clear(); r.render(this.cena, this.camReflexo); }
    const esp = op.espelho && this.q.espelho;
    if (esp && (this.quadro % 2 || !this.temEspelho)) { U.uReflexoLiga.value = 0; r.setRenderTarget(this.rtEspelho); r.clear(); r.render(this.cena, this.camEspelho); this.temEspelho = true; }
    U.uReflexoLiga.value = ef.reflexo ? 1 : 0; U.uLonge.value = longe;
    { const m = cam.matrixWorld.elements; U.uPerto.value.set(m[12], m[13], m[14], this.dentro ? 2 : 1); } if (comSombra) U.uMapaC.value.w = this.q.sombra.amostras; r.setRenderTarget(this.rtCena); r.clear(); r.render(this.cena, cam); U.uPerto.value.w = 0; this.info = { chamadas: r.info.render.calls, triangulos: r.info.render.triangles };
    const inv = this.mVol.uniforms.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); const V = this.mVol.uniforms, K = this.mComp.uniforms, F = this.mFim.uniforms;
    V.tProf.value = K.tProf.value = this.rtCena.depthTexture; V.uCam.value.setFromMatrixPosition(cam.matrixWorld); K.uCam.value.copy(V.uCam.value); K.uInv.value.copy(inv);
    { const s = V.uSolT.value, w = U.uSolW.value, g = U.uGiro.value, c = Math.cos(g), e = Math.sin(g); V1.set(w.x * c + w.z * e, w.y, w.z * c - w.x * e).multiplyScalar(500).add(V.uCam.value); const f = V2.copy(V1).sub(V.uCam.value).applyMatrix3(N33.setFromMatrix4(cam.matrixWorldInverse)).z < 0; V1.project(cam); const fora = Math.max(Math.abs(V1.x), Math.abs(V1.y)); s.set(V1.x * 0.5 + 0.5, V1.y * 0.5 + 0.5, this.w / this.h, f ? U.uSol.value * (1 - U.uChuva.value) * Math.max(0, Math.min(1, (1.9 - fora) / 0.8)) * 0.22 : 0); }
    if (ef.volume) this.passe(this.mVol, this.rtVol);
    K.tCena.value = this.rtCena.texture; K.tVol.value = this.rtVol.texture; { const n = this.cena.fog; if (n) K.uFog.value.set(n.color.r, n.color.g, n.color.b, n.density); } K.uVol.value = ef.volume ? this.forcaVol ?? 1 : 0; /* o zoom das câmeras de TV atravessa muita névoa: lá ela é mais fraca */ K.uVolPx.value.set(this.rtVol.width, this.rtVol.height); this.passe(this.mComp, this.rtComp);
    if (ef.brilho) {
      let de = this.rtComp; this.rtB.forEach((b, i) => { const u = this.mDesce.uniforms; u.t.value = de.texture; u.px.value.set(1 / de.width, 1 / de.height); u.uPrim.value = i ? 0 : 1; u.uLim.value = 0.75 + 1.05 * U.uSol.value; /* de dia só brilha o que é muito claro: o sol, os LEDs e o reflexo dele na lataria */ this.passe(this.mDesce, b); de = b; });
      let a = this.rtB[5]; for (let i = 4; i >= 0; i--) { const u = this.mSobe.uniforms; u.t.value = a.texture; u.t2.value = this.rtB[i].texture; u.px.value.set(1 / a.width, 1 / a.height); u.k.value = 0.92; this.passe(this.mSobe, this.rtS[i]); a = this.rtS[i]; }
    }
    F.t.value = this.rtComp.texture; F.tB.value = this.rtS[0].texture; F.tE.value = this.rtEspelho.texture; F.uExp.value = r.toneMappingExposure + 0.08 * (1 - U.uSol.value); F.uBrilho.value = ef.brilho ? 1 : 0; F.uCor.value = ef.cor ? 1 : 0; F.uAspecto.value = this.w / this.h; F.uPx.value.set(this.w, this.h);
    const f = FILTROS[this.filtro]; F.uSomb.value.fromArray(f.sombra); F.uMeio.value.fromArray(f.meio); F.uLuz.value.fromArray(f.luz); F.uFrio.value.fromArray(f.frio); F.uQuente.value.fromArray(f.quente); F.uSC.value.set(f.sat, f.contraste); F.uBeira.value.set(f.beira ?? 0.55, f.grao ?? 0.02);
    if (esp && op.caixaEspelho) { const b = op.caixaEspelho; F.uEsp.value.set((b.x + b.w / 2) / this.w, 1 - (b.y + b.h / 2) / this.h, b.w / this.w, b.h / this.h); } else F.uEsp.value.set(0, 0, 0, 0);
    this.passe(this.mFim, null);
  }
}
