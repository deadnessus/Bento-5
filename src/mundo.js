// O cenário: rua reta à beira-mar, montada em trechos de 144 m que se repetem com sorteio. Tudo que aparece muitas vezes
// (prédios, janelas acesas, sacadas, postes, palmeiras, mureta, tachinhas, letreiros) usa instanciamento.
import * as THREE from 'three';
import { PISTA, PONTE, ACOSTAMENTO, BOX, TRILHO, ILHA, CORRIDA } from './config.js';
import { altura, inclinacao, naPonte, trechoTemPonte, centroDaPonte, acostamento, trechoTemBox, centroDoBox, noBox, pista as qualPista, ilha, curvatura, rumo, montarCurva } from './pista.js';
import { sorteador } from './jogo.js';
import { U, iluminar, mapaDeNormais, POSTE, NSOMBRA, NBURACO, NMANCHA, GLSL_AMASSO, GLSL_TARDE, GLSL_LUGAR } from './materiais.js';
import { Malha, caixa } from './carros.js';
import { geometriaArvore, texturaCopa, materialArvore, TONS, criarGrama, geometriaAlambrado, materialAlambrado, geometriaTorcida, materialTorcida, enfeitar, arquibancadas } from './cenario.js';

const C = PISTA.trecho, NT = 7; // trechos à vista: 1 atrás e 6 na frente
const M4 = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));
const cor = (h) => new THREE.Color(h);

// ---------- chão ----------
function materialRua(T) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }); mat.envMapIntensity = 0.35;
  return iluminar(mat, {
    chave: 'rua', sombraLocal: 'noBuraco(D)', alarga: 'alargar(vMundo)', vNormal: 'objectNormal = normalize(vec3(0.,1.,-ladeiraRua(position.z)));', vPars: `varying float vZeb; ${GLSL_LUGAR}`, vCorpo: 'transformed.y += alturaRua(position.z); { float x_=abs(position.x), h_=acostamento(position.z)==0?1.:0.; vZeb=h_; if (x_>7.3 && x_<8.45) transformed.y += h_*(x_<7.5?.085:x_<8.1?.075:.05); }', uniforms: { tCor: { value: T.asfaltoCor }, tRel: { value: T.asfaltoRel } },
    fPars: `varying float vZeb; uniform sampler2D tCor, tRel, uReflexo; uniform mat4 uReflexoM; uniform float uReflexoLiga, uReflexoMip; uniform vec4 uSombra[${NSOMBRA}]; uniform vec3 uSombraT[${NSOMBRA}]; uniform vec4 uBuraco[${NBURACO}], uMancha[${NMANCHA}]; uniform vec2 uFaixas; uniform vec3 uOleo[4]; uniform float uPassos, uMolhado, uTrilho[${TRILHO.tiras}]; float agua_, poca_, dentro_, oleo_=0.; vec3 oleoC_=vec3(0.);
      float trilho(float x){ float u=clamp(x/${TRILHO.larg}+${(TRILHO.tiras / 2 - 0.5).toFixed(1)},0.,${(TRILHO.tiras - 1.001).toFixed(3)}); int i=int(u); return mix(uTrilho[i],uTrilho[i+1],u-float(i)); } vec4 bur_; vec3 nBur_, brasa_;
      float g0z(vec2 q){ return texture2D(uRuido,q*.55+.71).a*.6+texture2D(uRuido,q*1.9).r*.4; } // onde a tinta da zebra já saiu
      float faixa(float x, float c, float l){ float w=fwidth(x)+.004; return smoothstep(l+w,l-w,abs(x-c)); }
      // Buraco: q é o ponto da rua. Devolve a fundura, com a borda quebrada e irregular (a mesma conta serve para ver, iluminar e fazer sombra).
      float perfil(vec2 q, vec4 b){ vec4 t=textureLod(uRuido,q/6.,0.); float e=1.-length(q-b.xy)/b.z+(t.r-.5)*.55; return b.w*(.40*smoothstep(0.,.05,e)+.60*smoothstep(.06,.62,e))*(1.-.22*t.a); }
      // Sombra própria do buraco: anda do fundo até a borda na direção da luz e vê se bate na parede.
      float noBuraco(vec3 D){
        if (dentro_<.5) return 1.; float f=vMundo.y-pos_.y, t=f/max(D.y,.05), l=1.;
        for (int k=1;k<6;k++) { float s=float(k)/5.6; l=min(l,smoothstep(-.05,.015,perfil(pos_.xz+D.xz*(t*s),bur_)-f*(1.-s))); } return l; }`,
    fCor: `
      // lx: metros a partir do meio (ou da beira do quarteirão); bx: o mesmo lugar na rua de 4 faixas
      float il_ = ilha(vMundo.z), lx = abs(vMundo.x)-il_, hb_ = uLarg.y+.24, bx = lx<hb_ ? lx*7.24/hb_ : lx-hb_+7.24;
      vec2 q = vMundo.xz; vec2 u1 = q/4., u2 = vec2(q.y,-q.x)/9.;
      vec4 ru = texture2D(uRuido, q/72.), ru2 = texture2D(uRuido, q/24.+.37);
      vec3 a1 = texture2D(tCor,u1).rgb, a2 = texture2D(tCor,u2).rgb; vec3 n1 = texture2D(tRel,u1).rgb, n2 = texture2D(tRel,u2).rgb;
      float mm = smoothstep(.35,.65,ru2.r); vec3 asf = mix(a1,a2,mm), rel = mix(n1,n2,mm);
      float perto = 1.-smoothstep(30.,120.,length(vViewPosition));
      // remendos e trilhas de pneu
      float trilha = exp(-pow((abs(mod(max(lx,0.),uLarg.z)-uLarg.z*.5)-.78)/.34,2.));
      float bor_ = trilho(vMundo.x<0.?-bx:bx); asf = mix(vec3(dot(asf,vec3(.33))),asf,.75)*vec3(1.0,1.07,1.0)*2.5*mix(1.,.80,trilha)*(.84+.32*ru.g)*mix(1.,.62,max(0.,bor_)*(.75+.5*ru.g)); // onde passa muito carro, a borracha escurece
      { float pd=step(.90-.10*max(0.,-bor_),texture2D(uRuido,q*1.7).b)*max(0.,-bor_)*perto; asf=mix(asf,vec3(.30,.27,.23)*(.6+.8*ru2.g),pd*.75); } // fora do traçado junta pedrisco
      float seco_ = 1.-uMolhado, brea_=0., mancha_=0.; // detalhes do asfalto: emendas, remendos, rachaduras com piche e óleo de motor. A conta se repete a cada 12 quarteirões, junto com a cidade
      if (perto>.01) { float fa=floor(max(lx,0.)/uLarg.z)+(vMundo.x<0.?17.:3.), cz=mod(floor(-q.y/24.)+uLugar.y*6.,72.); vec3 hr=h23(vec2(fa,cz+.5)); vec2 lc=vec2(mod(max(lx,0.),uLarg.z)-uLarg.z*.5,fract(-q.y/24.)*24.-12.), wq=fwidth(q)+.004;
        if (hr.x>.55 && lx<uLarg.y) { vec2 bz=vec2(uLarg.z*.5-.25-hr.z*.5,2.+hr.y*7.), dd=abs(lc-vec2(0.,(hr.z-.5)*4.))-bz; float e=max(dd.x,dd.y)+(ru2.b-.5)*.02; asf*=mix(1.,.66+.30*hr.y,smoothstep(wq.x,-wq.x,e)); brea_=max(brea_,smoothstep(.045+wq.x,.015,abs(e))); } // remendo
        brea_=max(brea_,smoothstep(.03+wq.y,.01,abs(mod(-q.y,48.)-24.+(ru2.r-.5)*.5))*step(lx,uLarg.y)); // emenda de uma beira à outra
        float tr1=abs(texture2D(uRuido,q/11.+.13).r-.5), tr2=abs(texture2D(uRuido,q.yx/8.+.57).g-.5); brea_=max(brea_,max(smoothstep(.010,.004,tr1),smoothstep(.008,.003,tr2))*smoothstep(.56,.66,ru.g)*(1.-smoothstep(.03,.10,wq.x)));
        asf=mix(asf,vec3(.010,.010,.011),brea_*.85*perto); vec3 ho=h23(vec2(fa+40.,mod(floor(-q.y/9.)+uLugar.y*16.,192.))); if (ho.x>.62 && lx<uLarg.y) { vec2 lo=vec2(lc.x-(ho.y-.5)*.9,fract(-q.y/9.)*9.-4.5-(ho.z-.5)*5.); mancha_=smoothstep(1.,.35,length(lo*vec2(1.,.72))/(.22+.42*ho.z)+(texture2D(uRuido,q*.8).a-.5)*1.1)*perto; asf*=1.-.62*mancha_; } } // pingos de óleo no meio da faixa
      // água: poças nos lugares baixos e película molhada no resto
      float baixo = ru.r*.62+ru2.g*.38 + .10*smoothstep(5.6,8.3,bx);
      poca_ = smoothstep(.545,.60,baixo-(1.-uMolhado)*.105)*smoothstep(.22,.45,uMolhado); agua_ = max(mix(.62,1.,smoothstep(.36,.55,baixo))*uMolhado, poca_); // seco, sobram só as poças fundas
      // pintura das faixas, gasta
      float gasto = smoothstep(.25,.62,ru2.a*.55+rel.b*.5+.12);
      float tr = 0.; float dz = mod(-q.y,12.); float wz = fwidth(q.y)+.01;
      float traco = smoothstep(0.,wz,dz)*smoothstep(4.+wz,4.,dz); traco = mix(traco,.33,smoothstep(2.,6.,wz));
      float nl = clamp(floor(lx/uLarg.z+.5),1.,uLarg.w-1.); tr += (faixa(lx,nl*uLarg.z,.065)+faixa(q.x,0.,.065)*step(il_,.02))*traco + faixa(lx,uLarg.y+.15,.07);
      vec3 tinta = vec3(.62,.62,.58); { float am=faixa(lx,.62,.08)*smoothstep(.3,.9,il_); tinta=mix(tinta,vec3(.78,.50,.06),am); tr+=am; } // em volta do quarteirão a linha é amarela
      { vec2 fz=abs(q.y-uFaixas); float d=min(fz.x,fz.y); if (d<1.8 && lx<uLarg.y) { vec2 c=vec2(q.x,fz.x<fz.y?q.y-uFaixas.x:q.y-uFaixas.y)/.9; float w=fwidth(c.y)+.01, xd=mod(floor(c.x)+floor(c.y),2.); tr=mix(1.,.5,smoothstep(.6,1.6,w)); tinta=mix(vec3(.012),vec3(.72),mix(xd,.5,smoothstep(.6,1.6,w))); } } // faixa quadriculada
      tr = clamp(tr*mix(.55,1.,gasto),0.,1.);
      diffuseColor.rgb = mix(asf, tinta, tr);
      rug_ = mix(clamp(.75+(rel.b-.62)*.62+(ru.g-.5)*.16-.10*max(0.,bor_),.48,.95), .55, tr*.6); rug_ = mix(rug_,.34,max(brea_*.8,mancha_*.9)*perto); // aspereza em volta de 0,75, com o traçado e o piche mais lisos
      diffuseColor.rgb *= mix(1.,mix(.74,.40,poca_),agua_*(1.-tr*.6)); // molhado fica mais escuro; na poça, mais ainda
      rug_ = mix(rug_, mix(rug_*.52,.05,poca_), agua_);
      nLocal = vec3((rel.xy*2.-1.)*mix(1.,.05,poca_)*perto*1.4, 0.);
      if (bx>7.24 || (il_>.3 && lx<.34)) { // acostamento (e a zebra em volta do quarteirão)
        bool qt=bx<7.; int ac = qt ? 0 : acostamento(q.y); float bd = qt ? .34-lx : bx-7.24, fim = smoothstep(0.,.05,bd);
        if (ac==0) { float zb=step(.5,fract(q.y/1.6)), wz2=fwidth(q.y); vec3 c0=mix(vec3(.62,.60,.56),vec3(.50,.035,.022),mix(zb,.5,smoothstep(.8,2.4,wz2)))*(.62+.5*ru.g)*mix(1.,.72,smoothstep(.55,.7,ru2.a)); diffuseColor.rgb=mix(diffuseColor.rgb,c0*mix(1.,.72,uMolhado),fim); rug_=mix(rug_,mix(.62,.34,uMolhado),fim); nLocal.y+=cos(q.y/1.6*12.566)*.34*fim*perto; if (!qt) nLocal.x+=sign(vMundo.x)*vZeb*(bx<7.46?-.85:bx>8.35?.35:.07); { float mb=smoothstep(.42,.75,texture2D(uRuido,vec2(q.x*1.1,q.y*.045)+.2).g)*(1.-smoothstep(.55,1.25,bd)); diffuseColor.rgb*=1.-.62*mb*fim*(qt?0.:1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.125,.12),fim*smoothstep(.60,.80,g0z(q))*.7); } poca_*=1.-fim; agua_*=1.-.5*fim; } // zebra: blocos pintados, com ondulação
        else { vec4 g1=texture2D(uRuido,q/1.3), g2=texture2D(uRuido,q*.9+.4); bool gr=ac==1; vec3 c0=gr?mix(vec3(.020,.048,.012),vec3(.075,.115,.028),g1.a*.7+g2.g*.4)*(.7+.6*ru.g):mix(vec3(.16,.145,.125),vec3(.42,.39,.345),g1.a)*(.45+.8*g2.b); float borda=smoothstep(.02,.16,bd+(ru2.g-.5)*.22);
          diffuseColor.rgb=mix(diffuseColor.rgb,c0*mix(1.,.62,uMolhado),borda); rug_=mix(rug_,gr?.88:mix(.9,.55,uMolhado),borda); nLocal.xy=mix(nLocal.xy,(vec2(g1.a,g2.a)-.5)*(gr?1.5:2.4)*perto,borda); agua_*=1.-borda*.88; poca_*=1.-borda; }
      }
      { float plano=1.-smoothstep(.015,.06,abs(ladeiraRua(q.y))); poca_*=plano; agua_*=mix(.72,1.,plano); } // na ladeira a água escorre: não junta poça
      if (uPbr<.5) { diffuseColor.rgb = mix(vec3(.05),tinta,tr); rug_=.9; }
      dentro_=0.; nBur_=vec3(0.,1.,0.); brasa_=vec3(0.); bur_=vec4(0.);
      // asfalto queimado pela explosão: escuro, seco e com brasas que apagam
      for (int i=0;i<${NMANCHA};i++) { vec4 m=uMancha[i]; if (m.z<=0.) continue; float d=length(q-m.xy)/m.z; if (d>1.4) continue;
        float k=smoothstep(1.,.35,d+(ru2.g-.5)*.8), gr=texture2D(uRuido,q/3.).a; diffuseColor.rgb*=mix(1.,.16+.14*gr,k); agua_*=1.-.92*k; poca_*=1.-k; rug_=mix(rug_,.92,k); brasa_+=vec3(6.,1.15,.10)*m.w*m.w*k*smoothstep(.66,.84,gr); }
      for (int i=0;i<4;i++) { vec3 m=uOleo[i]; if (m.z<=0.) continue; float d=length(q-m.xy)/m.z; if (d>1.3) continue; // poça de óleo: espelho escuro com as cores do arco-íris
        float k=smoothstep(.80,.70,d+(ru2.g-.5)*.55+(texture2D(uRuido,q/2.).r-.5)*.25); vec3 nv=normalize(vOlho); float gz=d*3.2+texture2D(uRuido,q/2.6+uTempo*.006).r*4.+nv.y*2.4; vec3 iris=.5+.5*cos(6.283*(gz*.55+vec3(0.,.33,.67))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004)+iris*.030,k); rug_=mix(rug_,.06,k); agua_=mix(agua_,1.,k); poca_=mix(poca_,1.,k); oleo_=max(oleo_,k); oleoC_=iris; }
      for (int i=0;i<${NBURACO};i++) {
        vec4 b=uBuraco[i]; if (b.z<=0.) continue; float seco=step(b.w,0.); b.w=abs(b.w); float r0=length(q-b.xy)/b.z; if (r0>1.95) continue;
        // rachaduras em volta e borda lascada
        float e0=1.-r0+(texture2D(uRuido,q/6.).r-.5)*.55, c1=texture2D(uRuido,q/4.+.21).r-.5, c2=texture2D(uRuido,q.yx/3.+.63).r-.5, pe=smoothstep(-.80,-.04,e0), lg=.010+.022*pe, lw=length(fwidth(q))*.10;
        float rac=max(smoothstep(lg+lw,lg*.3,abs(c1)),smoothstep(lg+lw,lg*.3,abs(c2)))*pe*step(e0,0.)*(1.-smoothstep(.02,.12,lw)); diffuseColor.rgb*=(1.-.82*rac)*mix(1.,.70,smoothstep(-.16,0.,e0)); rug_=mix(rug_,.95,rac); poca_*=1.-rac;
        { float an=smoothstep(.115,.075,abs(r0-1.34+(ru2.r-.5)*.22))*smoothstep(.30,.52,ru2.a*.6+rel.b*.4); an*=1.-seco; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.56,.10),an*.85); rug_=mix(rug_,.6,an); } // círculo de tinta que os moradores pintam em volta
        if (e0<=0.) continue;
        // o raio do olhar entra no buraco e anda até bater na parede, no fundo ou na água
        vec3 vd=-normalize(vOlho); vec2 dv=vd.xz*(b.w/max(-vd.y,.02)); float hm=min(1.,2.6*b.z/max(length(dv),.001)), ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), h0=0., h1=hm;
        for (int k=0;k<18;k++) { if (float(k)>=uPassos) break; h1=hm*(float(k)+.4+.6*ig)/uPassos; if (perfil(q+dv*h1,b)<=h1*b.w) break; h0=h1; h1=hm; }
        for (int k=0;k<4;k++) { float m=(h0+h1)*.5; if (perfil(q+dv*m,b)<=m*b.w) h1=m; else h0=m; }
        float nivel=seco>.5?9.:.52, ag=step(nivel,h1); h1=min(h1,nivel); dentro_=1.; bur_=b; pos_=vec3(q.x+dv.x*h1,vMundo.y-h1*b.w,q.y+dv.y*h1); vec2 p=pos_.xz; float f=h1*b.w;
        if (ag>.5) { diffuseColor.rgb=vec3(.030,.023,.016); rug_=.05; agua_=1.; poca_=1.; nLocal=vec3(0.); } else { // corte do asfalto em cima, brita e terra molhada embaixo
          float c0=perfil(p,b), e=.045; nBur_=normalize(vec3((perfil(p+vec2(e,0.),b)-c0)/e,1.,(perfil(p+vec2(0.,e),b)-c0)/e)); vec3 g=texture2D(uRuido,p*vec2(1.,1.)/1.5+f).agb;
          vec2 ub=p*1.35+vec2(f*2.1,-f*1.7); vec3 pd=texture2D(tCor,ub).rgb, brita=mix(vec3(.115,.086,.062)*(.6+.8*g.y),pd*vec3(5.2,4.6,3.9),smoothstep(.40,.62,g.x+dot(pd,vec3(1.4))-.12)); /* pedras soltas na terra */ diffuseColor.rgb=mix(asf*.55,brita,smoothstep(.05,.10,f+.05*(g.y-.5)))*mix(1.,.55,h1)*mix(1.,.30,seco); rug_=mix(.42,.85,g.x); agua_=0.; poca_=0.; { vec2 nb=texture2D(tRel,ub).xy*2.-1.; nBur_=normalize(nBur_+vec3(nb.x+(g.x-.5)*.5,0.,-nb.y+(g.y-.5)*.5)*1.1*uNormal); } nLocal=vec3(0.);
          if (seco>.5) for (int m=0;m<${NMANCHA};m++) if (uMancha[m].z>0. && distance(uMancha[m].xy,b.xy)<3.) brasa_=vec3(7.,1.3,.12)*uMancha[m].w*smoothstep(.52,.80,g.x)*h1; }
      }
      // sombra de contato embaixo dos carros
      for (int i=0;i<${NSOMBRA};i++) { vec4 s=uSombra[i]; if (uSombraT[i].z<=0.) continue; vec2 d=q-s.xy; d=vec2(d.x*s.w-d.y*s.z, d.x*s.z+d.y*s.w); vec2 b=abs(d)-uSombraT[i].xy; float k=length(max(b,0.))+min(max(b.x,b.y),0.); sombraRua *= mix(1.,smoothstep(-.35,.55,k),.93*uSombraT[i].z); }
      diffuseColor.rgb *= mix(.16,1.,sombraRua);`,
    fNormal: `if (dentro_>.5) { normal = normalize((viewMatrix*vec4(nBur_,0.)).xyz); nonPerturbedNormal = normal; } else normal = normalize(normal + (viewMatrix*vec4(nLocal.x,0.,-nLocal.y,0.)).xyz);`,
    fBrilho: 'totalEmissiveRadiance += brasa_;',
    fFim: `
      vec3 Vw = normalize(vOlho), Nr = normalize(vec3(0.,1.,-ladeiraRua(vMundo.z))); float nv = max(dot(Vw,Nr),.001);
      if (uReflexoLiga>.5) {
        // No plano do espelho, o desvio R*longe não muda nada. Fora dele (subida e descida da ponte, água no buraco), ele leva ao que está mesmo na direção do reflexo.
        vec3 R = reflect(-Vw,Nr); float longe = clamp(6.5/max(R.y,.01),6.,130.); vec3 al_ = pos_-vMundo-vOlho+R*longe; float cg_ = cos(vGiro), sg_ = sin(vGiro); vec4 rc = uReflexoM*vec4(cameraPosition+vec3(cg_*al_.x-sg_*al_.z, al_.y, sg_*al_.x+cg_*al_.z),1.); vec2 ruv = rc.xy/max(rc.w,.01); float dist = length(vViewPosition);
        // ondinhas nas poças
        vec2 on = (texture2D(uRuido, q/6.+vec2(uTempo*.05,uTempo*.03)).ag-.5)*.012 + nLocal.xy*mix(.05,.02,poca_);
        ruv += on/(1.+dist*.04);
        float bor = mix(3.6,.0,poca_); vec3 rf = vec3(0.); float pz = 0.;
        for (int i=-2;i<=2;i++) { float w = exp(-float(i*i)*.35); vec2 o = vec2(0., float(i)*mix(.022,.0015,poca_)); rf += textureLod(uReflexo, clamp(ruv+o,.002,.998), min(bor,uReflexoMip)).rgb*w; pz += w; }
        rf /= pz; rf = vec3(rf.r>0.?min(rf.r,90.):0.,rf.g>0.?min(rf.g,90.):0.,rf.b>0.?min(rf.b,90.):0.); rf *= 1.-smoothstep(.0,.30,max(max(-ruv.x,ruv.x-1.),max(-ruv.y,ruv.y-1.)));
        float fr = .025+.975*pow(1.-nv,4.2);
        outgoingLight += rf*mix(vec3(fr),(.10+.9*fr)*(.35+oleoC_*1.3),oleo_)*mix(.55,1.,poca_)*agua_*mix(.7,1.,sombraRua);
      }`,
  });
}

function materialCalcada(T, ilha = false) { // ilha: o chão do quarteirão que separa as duas ruas; a largura dele vem da mesma conta da rua
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8 }); mat.envMapIntensity = 0.5;
  return iluminar(mat, {
    chave: ilha ? 'calcada-ilha' : 'calcada', ...(ilha ? {} : { alarga: 'alargar(vMundo)' }), vNormal: 'if (normal.y>.5) objectNormal = normalize(vec3(0.,1.,-ladeiraRua(position.z)));', vCorpo: ilha ? 'float i_ = ilha(position.z+modelMatrix[3].z); transformed.x *= max(i_-.02,0.); if (i_<.12) transformed.y -= .6;' : 'transformed.y += alturaRua(position.z);', uniforms: { tCor: { value: T.calcadaCor }, tRel: { value: T.calcadaRel } },
    fPars: 'uniform sampler2D tCor, tRel;',
    fCor: `float alt_ = vMundo.y-alturaRua(vMundo.z); vec2 u1 = vMundo.xz/2.; vec3 cc = texture2D(tCor,u1).rgb, rel = texture2D(tRel,u1).rgb; float ru = texture2D(uRuido, vMundo.xz/36.).r;
      // calçadão de ondas, como o da praia
      float on = sin((vMundo.x + .55*sin(vMundo.z*6.28318/6.))*6.28318/1.5); float w = fwidth(vMundo.x)*4.+fwidth(vMundo.z)*2.4; float preto = mix(smoothstep(-w,w,on),.5,smoothstep(.8,2.5,w));
      float lisa = ${ilha ? "smoothstep(-.32,-.26,abs(vMundo.x)-ilha(vMundo.z))" : "step(abs(vMundo.x)-largo(vMundo.z),8.95)"};
      cc = pow(cc,vec3(.8)); diffuseColor.rgb = cc*mix(mix(1.15,.16,preto),.62,lisa)*(.75+.4*ru); rug_ = rel.b*mix(.8,.42,smoothstep(.45,.6,ru)); nLocal = vec3(rel.xy*2.-1.,0.)*(1.-smoothstep(15.,60.,length(vViewPosition)));
      if (uPbr<.5) { rug_=.9; diffuseColor.rgb=vec3(.4*mix(1.15,.16,preto)); }`,
    fNormal: 'if (alt_>.15) normal = normalize(normal + (viewMatrix*vec4(nLocal.x,0.,-nLocal.y,0.)).xyz*.9);',
  });
}

function materialMar() {
  const mat = new THREE.MeshStandardMaterial({ color: 0x03080c, roughness: 0.12, metalness: 0 }); mat.envMapIntensity = 1.3;
  return iluminar(mat, {
    chave: 'mar', alarga: 'vec3(vMundo.x+sign(vMundo.x)*largo(vMundo.z), vMundo.yz)', fCor: `vec2 q=vec2(vMundo.x+largo(vMundo.z),vMundo.z); float d=length(vViewPosition); vec2 a=texture2D(uRuido,q/28.+vec2(uTempo*.012,uTempo*.006)).ga-.5, b=texture2D(uRuido,q/9.-vec2(uTempo*.02,uTempo*.014)).ga-.5; nLocal=vec3(a*.5+b*.3,0.)*(1./(1.+d*.006)); rug_=mix(.10,.3,smoothstep(20.,300.,d));
      float praia = -46.+3.*texture2D(uRuido,vec2(q.y/144.,uTempo*.004)).r; float esp = smoothstep(.0,.4,q.x-praia+3.*texture2D(uRuido,q/12.+uTempo*.02).g-1.5)*step(q.x,-40.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.55,.55),esp*.8); rug_=mix(rug_,.9,esp);`,
    fNormal: 'normal = normalize(normal + (viewMatrix*vec4(nLocal.x,0.,nLocal.y,0.)).xyz);',
  });
}
function materialAreia(T) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9 }); mat.envMapIntensity = 0.5;
  return iluminar(mat, { chave: 'areia', alarga: 'vec3(vMundo.x+sign(vMundo.x)*largo(vMundo.z), vMundo.yz)', uniforms: { tCor: { value: T.areiaCor }, tRel: { value: T.areiaRel } }, fPars: 'uniform sampler2D tCor, tRel;', fCor: `if (abs(ateAPonte(vMundo.z))<${PONTE.canal.toFixed(1)}) discard;` + 'vec3 rel=texture2D(tRel,vMundo.xz/6.).rgb; diffuseColor.rgb=pow(texture2D(tCor,vMundo.xz/6.).rgb,vec3(.62))*vec3(1.1,1.,.82); rug_=rel.b; nLocal=vec3(rel.xy*2.-1.,0.);', fNormal: 'normal = normalize(normal + (viewMatrix*vec4(nLocal.x,0.,-nLocal.y,0.)).xyz);' });
}

// ---------- prédios ----------
function materialPredio(T) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 }); mat.envMapIntensity = 0.75;
  return iluminar(mat, {
    chave: 'predio', alarga: 'alargar(vMundo)', uniforms: { tCor: { value: T.paredeCor }, tRel: { value: T.paredeRel }, tLoja: { value: atlasLojas() } },
    vPars: 'attribute vec3 iDim; attribute vec4 iSem; varying vec3 vLoc; flat varying vec3 vNo, vDim; flat varying vec4 vSem;',
    vCorpo: 'vLoc = vec3(position.x, position.y+.5, position.z)*iDim; vNo = normal; vDim = iDim; vSem = iSem;',
    fPars: `uniform sampler2D tCor, tRel, tLoja; varying vec3 vLoc; flat varying vec3 vNo, vDim; flat varying vec4 vSem; vec3 luz_; vec3 T_, B_;
      vec3 corParede(float s){ s=fract(s*7.31); return s<.2?vec3(.86,.80,.70):s<.4?vec3(.62,.70,.72):s<.55?vec3(.80,.56,.44):s<.72?vec3(.42,.44,.48):s<.86?vec3(.90,.88,.84):vec3(.36,.30,.28); }
      vec3 corLoja(float s){ return s<.25?vec3(1.,.72,.38):s<.45?vec3(1.,.93,.80):s<.6?vec3(.45,.85,1.):s<.75?vec3(1.,.35,.55):s<.88?vec3(.45,1.,.72):vec3(1.,.55,.16); }`,
    fCor: `
      luz_ = vec3(0.); vec3 an = abs(vNo); T_ = an.x>.5?vec3(0.,0.,1.):vec3(1.,0.,0.); B_ = vec3(0.,1.,0.);
      float larg = an.x>.5?vDim.z:vDim.x, f = (an.x>.5?vLoc.z:vLoc.x)+larg*.5, y = vLoc.y;
      vec2 uw = vec2(f,y)/3.; vec3 par = texture2D(tCor,uw).rgb*corParede(vSem.x)*1.05; vec3 rel = texture2D(tRel,uw).rgb; float suj = texture2D(uRuido, vec2(f,y*.35)/26.+vSem.x).r;
      par *= .62+.5*suj; diffuseColor.rgb = par; rug_ = clamp(rel.b,.35,1.); nLocal = vec3(rel.xy*2.-1.,0.)*1.1;
      if (uPbr<.5) { rug_=.9; diffuseColor.rgb=corParede(vSem.x)*.7; }
      if (an.y<.5) {
        vec3 dir = -normalize(vOlho); vec3 rd = vec3(dot(dir,T_), dir.y, max(-dot(dir,vNo),.02));
        float est = floor(vSem.y*4.), terreo = 4.6;
        if (y>terreo && y<vDim.y-1.2) {
          float nc = max(2.,floor(larg/3.3)), cw = larg/nc, fh = 3.1; vec2 g = vec2(f/cw,(y-terreo)/fh), c = floor(g), p = fract(g)*vec2(cw,fh);
          vec2 a, b; if (est<1.) { a=vec2(.75,.95); b=vec2(cw-.75,2.45); } else if (est<2.) { a=vec2(.0,1.0); b=vec2(cw,2.5); } else if (est<3.) { a=vec2(.55,.12); b=vec2(cw-.55,2.45); } else { a=vec2(.06,.30); b=vec2(cw-.06,3.05); }
          float px = max(fwidth(f),fwidth(y)); vec2 e = smoothstep(a-px,a+px,p)*smoothstep(b+px,b-px,p); float jan = e.x*e.y;
          vec3 h = h23(c+vSem.zw*91.7); float aceso = step(h.x, mix(.34,.52,vSem.z));
          vec3 cl = h.y<.55?vec3(1.,.66,.34):h.y<.8?vec3(1.,.86,.66):h.y<.93?vec3(.62,.82,1.):vec3(.35,.5,1.)*(.7+.5*sin(uTempo*7.+h.z*40.));
          // quarto de verdade atrás do vidro (paralaxe)
          vec3 sala = vec3(cw,fh,3.6), ro = vec3(p,0.); vec3 t3 = (step(0.,rd)*sala-ro)/(abs(rd)+1e-4)*sign(rd+1e-5); float t = min(min(abs(t3.x),abs(t3.y)),t3.z); vec3 hp = ro+rd*t;
          float teto = exp(-length(hp-vec3(sala.x*.5,fh-.2,1.6))*.42)*2.1; vec3 qc = mix(vec3(.9,.85,.78),vec3(h.z,.6,1.-h.z),.35);
          if (hp.z>sala.z-.02) { float mv = step(h11(floor(hp.x*1.3)+h.z*17.),.5)*step(hp.y,1.1+h.z); qc *= mix(1.,.28,mv); } else if (hp.y<.05) qc *= .35;
          float cort = step(.45,h.z)*smoothstep(.02,-.02, abs(p.x-cw*.5)-(cw*.5)*0.+0.)*0. + step(.62,h.z)*step(p.x,cw*(.25+.4*h.y)); // cortina
          vec3 dentro = cl*qc*teto; dentro = mix(dentro, cl*(.55+.2*sin(p.x*26.)), cort*.75);
          float longe = smoothstep(.5,1.6,px); dentro = mix(dentro, cl*.42, longe);
          float cx = step(p.x,a.x+.05)+step(b.x-.05,p.x)+step(p.y,a.y+.05)+step(b.y-.05,p.y)+ (est==3.?0.:step(abs(p.x-(a.x+b.x)*.5),.025)); cx = clamp(cx,0.,1.)*(1.-longe);
          luz_ = dentro*aceso*jan*(1.-cx)*1.5;
          diffuseColor.rgb = mix(diffuseColor.rgb*(1.-.35*(1.-jan)*step(p.y,.16)), mix(vec3(.012,.014,.018),vec3(.05),cx), jan);
          rug_ = mix(rug_,mix(.06,.5,cx),jan); nLocal *= 1.-jan;
          // moldura chanfrada em volta da janela, só no mapa de normais
          vec2 ma = smoothstep(a-.16,a-.10,p)*step(p,a), mb = smoothstep(b+.16,b+.10,p)*step(b,p), de = step(a-.16,p)*step(p,b+.16); nLocal += vec3((ma.x-mb.x)*de.y,(ma.y-mb.y)*de.x,0.)*.9*(1.-jan)*(1.-smoothstep(.03,.12,px));
        } else if (y<=terreo && an.x>.5) {
          float nc = max(1.,floor(larg/6.2)), cw = larg/nc; float ci = floor(f/cw), px=fwidth(f); vec2 p = vec2(fract(f/cw)*cw,y); vec3 h = h23(vec2(ci,3.)+vSem.zw*57.3); vec3 cl = corLoja(h.y);
          float vao = smoothstep(.3-px,.3+px,p.x)*smoothstep(cw-.3+px,cw-.3-px,p.x);
          if (h.x<.66) { // loja aberta
            float vit = vao*step(.35,p.y)*step(p.y,3.1);
            vec3 sala = vec3(cw,3.4,6.), ro=vec3(p,0.); vec3 t3=(step(0.,rd)*sala-ro)/(abs(rd)+1e-4)*sign(rd+1e-5); float t=min(min(abs(t3.x),abs(t3.y)),t3.z); vec3 hp=ro+rd*t;
            float prat = step(.12,fract(hp.y/.62))*(.35+.65*h21(floor(vec2(hp.x/.32+hp.z/.32,hp.y/.62))+h.z*9.)); vec3 pc = mix(vec3(1.),h23(floor(vec2(hp.x/.32+hp.z*3.1,hp.y/.62))+h.z*31.),.7);
            vec3 den = mix(vec3(1.),cl,.45)*(hp.y>3.36?vec3(1.6):hp.y<.03?vec3(.35):prat*pc*1.05)*exp(-hp.z*.07);
            float bar = step(abs(fract(p.x/1.45+.02)-.5),.485); luz_ = den*vit*bar*mix(1.5,.62,uSol); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02),vit); rug_=mix(rug_,.08,vit); nLocal*=1.-vit;
          } else { float por = vao*step(p.y,3.1); float rip = sin(p.y*50.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.28,.30)*(.8+.2*rip),por); rug_=mix(rug_,.42,por); met_=por*.8; nLocal=mix(nLocal,vec3(0.,cos(p.y*50.)*.5,0.)*(1.-smoothstep(.02,.08,px)),por); }
          float fx = vao*step(3.3,p.y)*step(p.y,4.15); float lx=((vNo.x>0.?cw-p.x:p.x)-cw*.5)/5.44+.5, nl=floor(h.z*15.99); vec2 ul=vec2((lx+mod(nl,2.))*.5,1.-(floor(nl/2.)+1.-(p.y-3.3)/.85)/8.); vec2 gl=vec2(dFdx(f),dFdy(f))/10.88, gy=vec2(dFdx(y),dFdy(y))/6.8; float letra = lx>0.&&lx<1.?textureGrad(tLoja,ul,vec2(gl.x,gy.x),vec2(gl.y,gy.y)).r:0.;
          diffuseColor.rgb=mix(diffuseColor.rgb,cl*.05,fx); luz_ += fx*(cl*.10+ mix(vec3(1.),cl,.6)*letra*2.4)*step(h.x,.8);
        }
      } else { diffuseColor.rgb = vec3(.06); nLocal=vec3(0.); }`,
    fNormal: 'normal = normalize(normal + (viewMatrix*vec4(T_*nLocal.x+B_*nLocal.y,0.)).xyz);',
    fBrilho: 'totalEmissiveRadiance += luz_*1.25;',
  });
}

// ---------- peças soltas (caixas de todo tipo) ----------
function materialPeca(T) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8 }); mat.envMapIntensity = 0.8;
  return iluminar(mat, {
    chave: 'peca', alarga: 'alargar(vMundo)', uniforms: { tRel: { value: T.paredeRel } },
    vPars: `attribute vec3 iCor; attribute vec3 iMat; varying vec3 vCor, vPm; ${GLSL_AMASSO}`, vCorpo: 'vCor=iCor; vPm=iMat; { vec3 m_=(instanceMatrix*vec4(position,1.)).xyz; if (abs(m_.x)>8.2 && abs(m_.x)<8.75) transformed.x += amasso(m_)/length(instanceMatrix[0].xyz); }',
    fPars: 'uniform sampler2D tRel; varying vec3 vCor, vPm;',
    fCor: `float s_=texture2D(uRuido,(vMundo.xz+vMundo.y)/5.).g; diffuseColor.rgb=vCor*mix(1.,.6+.7*s_,uPbr*.8); rug_=vPm.y; met_=vPm.x*uPbr;
      vec3 an=abs(normalize(cross(dFdx(vMundo),dFdy(vMundo)))), T_=an.x>.6?vec3(0.,0.,1.):vec3(1.,0.,0.), B_=an.y>.6?vec3(0.,0.,1.):vec3(0.,1.,0.);
      if (vPm.x>.84 && an.y<.6) nLocal.y = -sin((vMundo.y-alturaRua(vMundo.z)-.62)/.15*6.28318)*.85*(1.-smoothstep(.03,.10,fwidth(vMundo.y))); // mureta de chapa em W
      else nLocal = vec3((texture2D(tRel,vec2(dot(vMundo,T_),dot(vMundo,B_))/1.5).xy*2.-1.)*mix(1.,.3,vPm.x)*(1.-smoothstep(20.,80.,length(vViewPosition))),0.);`,
    fNormal: 'if (vPm.z<.01) normal = normalize(normal + (viewMatrix*vec4(T_*nLocal.x+B_*nLocal.y,0.)).xyz);', fBrilho: 'totalEmissiveRadiance += vCor*vPm.z;',
  });
}

// ---------- letreiros ----------
const LETREIROS = [['PASTEL', '#ffb02e'], ['AÇAÍ', '#c05bff'], ['HOTEL', '#ff4a5e'], ['CINEMA', '#39d0ff'], ['PADARIA', '#ffd36b'], ['GAMES', '#53ff9a'], ['SUCOS', '#ff8a2b'], ['PIZZA', '#ff5a36'], ['BOLICHE', '#ff57c0'], ['LIVROS', '#8fd0ff'], ['SORVETE', '#ff9fd6'], ['MÚSICA', '#4fe3e0'], ['TAPIOCA', '#fff0b8'], ['BAZAR', '#ff6b4a'], ['CHÁ MATE', '#9dff70'], ['SURF', '#3fb8ff']];
const PAINEIS = [
  ['GUARÁ COLA', 'gelado de verdade', '#d8102a', '#ffffff'], ['PASTEL DO ZÉ', 'aberto 24 horas', '#ffc21a', '#3a1500'], ['RÁDIO RETA', '101,9 FM', '#111b3d', '#6fe0ff'], ['TURBO PNEUS', 'aqui sua reta não acaba', '#0d0d10', '#ff7a1a'],
  ['PIPA CLUBE', 'solte a sua no domingo', '#1286d8', '#fff3b0'], ['BOX', 'pneus, gasolina e conserto', '#10151d', '#ffc21a'], ['CENTRO', '2 km', 'placa', '#fff'], ['PRAIA', '5 km', 'placa', '#fff'],
];
const LOJAS = ['Padaria do Mar', 'Farmácia', 'Livraria', 'Sorveteria', 'Pastelaria', 'Açaí da Praia', 'Mercadinho', 'Pet shop', 'Pizzaria', 'Brinquedos', 'Floricultura', 'Lanchonete', 'Casa de sucos', 'Bicicletas', 'Cafeteria', 'Papelaria'];
function atlasLojas() { // 2 x 8, cada um 512 x 80
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 640 }), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 640); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 56px Overpass, sans-serif';
  LOJAS.forEach((t, i) => g.fillText(t, (i % 2) * 512 + 256, Math.floor(i / 2) * 80 + 44, 480)); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
function atlasLetreiros() {
  const c = Object.assign(document.createElement('canvas'), { width: 2048, height: 2048 }), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 2048); g.textAlign = 'center'; g.textBaseline = 'middle';
  LETREIROS.forEach(([t, k], i) => { // em pé: 8 x 2, cada um 256 x 512
    const x = (i % 8) * 256, y = Math.floor(i / 8) * 512; g.save(); g.translate(x + 128, y + 256); g.lineJoin = 'round';
    g.strokeStyle = k; g.globalAlpha = 0.9; g.lineWidth = 9; g.beginPath(); g.roundRect(-88, -236, 176, 472, 34); g.stroke(); g.globalAlpha = 1;
    const L = [...t.replace(' ', '')], h = Math.min(92, 440 / L.length); g.font = `900 ${h * 1.06}px Overpass, sans-serif`;
    L.forEach((ch, n) => { const yy = (n - (L.length - 1) / 2) * h + 5; g.strokeStyle = k; g.globalAlpha = 0.35; g.lineWidth = 20; g.strokeText(ch, 0, yy); g.globalAlpha = 1; g.lineWidth = 9; g.strokeText(ch, 0, yy); g.fillStyle = '#fffaf0'; g.fillText(ch, 0, yy); });
    g.restore();
  });
  PAINEIS.forEach(([a, b, f, k], i) => { // deitados: 2 x 4, cada um 1024 x 256
    const x = (i % 2) * 1024, y = 1024 + Math.floor(i / 2) * 256; g.save(); g.beginPath(); g.rect(x, y, 1024, 256); g.clip(); g.translate(x + 512, y + 128);
    if (f === 'placa') { g.fillStyle = '#06482c'; g.fillRect(-512, -128, 1024, 256); g.strokeStyle = '#dfe9e2'; g.lineWidth = 8; g.beginPath(); g.roundRect(-496, -112, 992, 224, 26); g.stroke(); g.fillStyle = '#dfe9e2'; g.font = '800 118px Overpass, sans-serif'; g.textAlign = 'left'; g.fillText(a, -440, 8); g.textAlign = 'right'; g.fillText(b, 250, 8); g.beginPath(); g.moveTo(370, -76); g.lineTo(432, -8); g.lineTo(390, -8); g.lineTo(390, 76); g.lineTo(350, 76); g.lineTo(350, -8); g.lineTo(308, -8); g.fill(); } else {
      const gr = g.createLinearGradient(-512, -128, 512, 128); gr.addColorStop(0, f); gr.addColorStop(1, f); g.fillStyle = gr; g.fillRect(-512, -128, 1024, 256); g.globalAlpha = 0.16; g.fillStyle = k; for (let n = 0; n < 9; n++) { g.beginPath(); g.moveTo(-560 + n * 140, 128); g.lineTo(-500 + n * 140, 128); g.lineTo(-380 + n * 140, -128); g.lineTo(-440 + n * 140, -128); g.fill(); }
      g.globalAlpha = 1; g.fillStyle = k; g.font = '900 136px Overpass, sans-serif'; g.fillText(a, 0, -18, 960); g.font = '600 50px Overpass, sans-serif'; g.fillText(b, 0, 80, 900);
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function materialLetreiro(atlas) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.4, side: THREE.DoubleSide });
  return iluminar(mat, { chave: 'letreiro', alarga: 'alargar(vMundo)', uniforms: { tLet: { value: atlas } }, vPars: 'attribute vec4 iUv; attribute vec2 iForca; varying vec2 vUvL; varying vec2 vFo;', vCorpo: 'vUvL = iUv.xy+uv*iUv.zw; vFo=iForca;', fPars: 'uniform sampler2D tLet; varying vec2 vUvL, vFo;', fCor: 'vec3 lt=texture2D(tLet, gl_FrontFacing?vUvL:vUvL).rgb; diffuseColor.rgb=lt*.5+.01;', fBrilho: 'float pis = vFo.y>.5 ? step(.12, fract(sin(floor(uTempo*11.)*7.7+vFo.y*91.)*43.7)) : 1.; totalEmissiveRadiance += lt*lt*vFo.x*pis;' });
}

// ---------- palmeiras e postes ----------
function geometriaPalmeira(sorte) {
  const m = new Malha(), alt = 8.6, anel = 9, n = 9, P = [], N = [], uv = [], I = [];
  for (let i = 0; i <= n; i++) { const t = i / n, y = t * alt, cx = Math.sin(t * 1.5) * 0.35, r = 0.20 * (1 - t * 0.42) + (t < 0.08 ? 0.09 * (1 - t / 0.08) : 0) + (t > 0.93 ? 0.05 : 0); for (let k = 0; k <= anel; k++) { const a = (k / anel) * Math.PI * 2; P.push(cx + Math.cos(a) * r, y, Math.sin(a) * r); N.push(Math.cos(a), 0, Math.sin(a)); uv.push(k / anel, y / 1.3); if (i < n && k < anel) { const b = i * (anel + 1) + k; I.push(b, b + anel + 1, b + 1, b + 1, b + anel + 1, b + anel + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); m.por(g, [1, 1, 1], [0, 0, 0, 0]);
  const topo = [Math.sin(1.5) * 0.35, alt, 0];
  for (let f = 0; f < 19; f++) { // folhas arqueadas em V
    const a = f * 2.39996, sobe = 1.05 - (f / 19) * 1.35, comp = 2.9 + sorte() * 0.8, larg = 0.50, V = [], W = [], I2 = [], seg = 7; let x = 0.05, y = 0, inc = sobe;
    for (let i = 0; i <= seg; i++) { const t = i / seg, w = larg * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI * 0.88) + 0.02; for (const s of [-1, 0, 1]) { V.push(x, y - Math.abs(s) * w * 0.42, s * w); W.push(t, 0.5 + s * 0.5); } if (i < seg) for (let k = 0; k < 2; k++) { const b = i * 3 + k; I2.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } x += (Math.cos(inc) * comp) / seg; y += (Math.sin(inc) * comp) / seg; inc -= 0.27 + 0.05 * i * 0.5; }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(W, 2)); q.setIndex(I2); q.computeVertexNormals();
    q.rotateY(a); q.translate(...topo); m.por(q, [1, 1, 1], [1, 0, 0, 0]);
  }
  return m.geometria();
}
function texturaFolha() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 256 }), g = c.getContext('2d'); g.clearRect(0, 0, 512, 256); g.strokeStyle = '#8a9a4a'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 128); g.lineTo(505, 128); g.stroke();
  for (let i = 0; i < 74; i++) for (const s of [-1, 1]) { const x = 6 + i * 6.6, l = 122; g.strokeStyle = `hsl(${88 + (i * 37) % 22},${38 + (i * 13) % 18}%,${26 + (i * 29) % 16}%)`; g.lineWidth = 4.4; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + 18, 128 + s * l * 0.5, x + 42, 128 + s * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return [t, mapaDeNormais(c, 5)];
}
function materialPalmeira(T, folha) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }); mat.envMapIntensity = 0.7;
  return iluminar(mat, {
    chave: 'palmeira', alarga: 'alargar(vMundo)', uniforms: { tCor: { value: T.palmeiraCor }, tRel: { value: T.palmeiraRel }, tFolha: { value: folha[0] }, tFolhaN: { value: folha[1] } },
    vPars: 'attribute vec4 aMat; varying vec2 vUvP; varying float vFolha; uniform float uTempo;',
    vCorpo: `vUvP=uv; vFolha=aMat.x; float fas=instanceMatrix[3].z*.31+instanceMatrix[3].x; float bal=position.y*position.y*.0011; transformed.x += sin(uTempo*1.1+fas)*bal; transformed.z += cos(uTempo*.8+fas)*bal*.6; if (aMat.x>.5) transformed.y += sin(uTempo*2.7+fas+position.x*1.7+position.z)*.13*uv.x;`,
    fPars: 'uniform sampler2D tCor, tRel, tFolha, tFolhaN; varying vec2 vUvP; varying float vFolha;',
    fCor: 'if (vFolha>.5) { vec4 fo=texture2D(tFolha,vUvP); if (fo.a<.42) discard; diffuseColor.rgb=fo.rgb/max(fo.a,.5)*.9; rug_=.5; } else { vec3 rel=texture2D(tRel,vUvP).rgb; diffuseColor.rgb=texture2D(tCor,vUvP).rgb*.8; rug_=rel.b; nLocal=vec3(rel.xy*2.-1.,0.); }',
    fNormal: 'normal = relevo(normal, -vViewPosition, vUvP, vFolha>.5 ? texture2D(tFolhaN,vUvP).xy*2.-1. : nLocal.xy*1.2);',
  });
}
function geometriaPoste() { // braço para dentro da rua, no lado +x
  const m = new Malha(), metal = [0.10, 0.11, 0.12], mt = [0, 0.7, 0.45, 0];
  m.por(new THREE.CylinderGeometry(0.075, 0.13, 7.6, 10), metal, mt, M4(9.35, 3.8, 0)); m.por(new THREE.CylinderGeometry(0.2, 0.24, 0.5, 10), metal, mt, M4(9.35, 0.3, 0));
  const cv = new THREE.CatmullRomCurve3([[9.35, 7.5, 0], [9.32, 8.3, 0], [9.05, 8.75, 0], [8.4, 8.92, 0], [7.5, 8.95, 0]].map((p) => new THREE.Vector3(...p)));
  m.por(new THREE.TubeGeometry(cv, 12, 0.06, 8), metal, mt); m.por(caixa(1.0, 0.13, 0.36, 0.04), metal, mt, M4(7.35, 8.93, 0)); m.por(caixa(0.78, 0.05, 0.26, 0.015), [1, 1, 1], [0, 0, 0.3, 1], M4(7.33, 8.855, 0));
  m.por(caixa(0.5, 0.9, 0.05, 0.015), [0.9, 0.75, 0.05], [0, 0.1, 0.5, 0], M4(9.35, 0, 0)); return m.geometria();
}
export const ALARGA_POSTE = 'vec3(sign(vMundo.x)*(abs(vMundo.x)+ilha(vMundo.z)+uLarg.x*mix(.62,1.,smoothstep(7.9,9.,abs(vMundo.x)))), vMundo.yz)'; // o braço estica até a lâmpada
function materialPoste() {
  const mat = new THREE.MeshStandardMaterial();
  return iluminar(mat, { chave: 'poste', alarga: ALARGA_POSTE, vPars: 'attribute vec3 aCor; attribute vec4 aMat; varying vec3 vCor, vFuste; varying vec4 vMt;', vCorpo: 'vCor=aCor; vMt=aMat; vFuste=position;', fPars: 'varying vec3 vCor, vFuste; varying vec4 vMt;', fNormal: `if (vFuste.y>.56 && vFuste.y<7.4 && uNormal>.5) { float gi=atan(vFuste.z,vFuste.x-9.35)*10., fg=fwidth(gi); normal = relevo(normal, -vViewPosition, vec2(gi,vFuste.y), vec2(-sin(gi)*.8*(1.-smoothstep(.8,2.4,fg)),0.)); } // poste canelado
`, fCor: 'diffuseColor.rgb=vCor; rug_=vMt.z; met_=vMt.y*uPbr;', fBrilho: 'totalEmissiveRadiance += uPoste*vMt.w*26.;' });
}

// ---------- céu ----------
function ceu() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uTempo: U.uTempo, uRuido: U.uRuido, uSol: U.uSol, uSolD: U.uSolW, uGiro: U.uGiro, uChuva: U.uChuva }, vertexShader: 'varying vec3 vD; uniform float uGiro; void main(){ float c=cos(uGiro), s=sin(uGiro); vD=vec3(c*position.x-s*position.z,position.y,c*position.z+s*position.x); vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `${GLSL_TARDE}
      varying vec3 vD; uniform sampler2D uRuido; uniform float uTempo, uSol, uChuva; uniform vec3 uSolD;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float morro(float a, float c, float l, float t, float p){ float k=abs(a-c)/l; return k<1. ? t*pow(1.-pow(k,p),1.15) : 0.; }
      void main(){ vec3 d=normalize(vD); float y=d.y; float a=atan(d.x,-d.z); float yy=max(y,0.);
        vec3 c=mix(vec3(.030,.052,.105),vec3(.006,.012,.034),smoothstep(.0,.65,yy));
        float fim=exp(-a*a*1.5); c+=vec3(1.0,.30,.085)*exp(-yy*13.)*(.10+.55*fim)*.55; c+=vec3(.42,.12,.26)*exp(-yy*5.)*(.05+.30*fim)*.5;
        vec2 q=d.xz/(yy+.12); float n=texture2D(uRuido,q*.045+uTempo*.0007).r*.65+texture2D(uRuido,q*.12-uTempo*.001).g*.35; float nu=smoothstep(.44-.30*uChuva,.72-.24*uChuva,n)*smoothstep(.02,.16,yy);
        // pôr do sol: laranja no horizonte, rosa no meio e azul em cima; as nuvens acendem por baixo
        float ms=max(dot(d,uSolD),0.), pm=pow(ms,3.); vec3 ps=tarde(d,uSolD);
        if (uSol>.01) { // duas camadas de nuvens: véu fino e alto, e nuvens cheias mais baixas; a borda virada para o sol acende
          vec2 s2=normalize(uSolD.xz)*.055; vec2 a1=q*vec2(.050,.016)+uTempo*.0005; float fio=smoothstep(.46,.86,texture2D(uRuido,a1).r*.55+texture2D(uRuido,a1*3.1+.3).g*.45)*smoothstep(.05,.30,yy);
          ps=mix(ps,mix(vec3(.78,.67,.60),vec3(1.8,1.12,.58),pm),fio*.38);
          vec2 b1=q*.060-uTempo*.0011; float n0=texture2D(uRuido,b1).r*.62+texture2D(uRuido,b1*2.7+.4).g*.38, n1=texture2D(uRuido,b1+s2).r*.62+texture2D(uRuido,(b1+s2)*2.7+.4).g*.38, li=.60-.37*uChuva, ch=smoothstep(li,li+.15,n0)*smoothstep(.015,.10,yy), bo=clamp((n0-n1)*5.5+.5,0.,1.);
          vec3 nb=mix(mix(vec3(.38,.35,.37),vec3(.66,.45,.33),pm),mix(vec3(.84,.64,.51),vec3(2.1,1.22,.56),pm),bo*bo)*mix(1.,.72,smoothstep(li+.12,li+.32,n0)); ps=mix(ps,nb,ch*mix(.58,.86,uChuva)); nu=max(nu*.4,ch); }
        ps+=vec3(3.0,2.1,1.0)*pow(ms,190.); ps=mix(ps,vec3(.23,.23,.27),uChuva*.7); float dsol=smoothstep(.99885,.99925,dot(d,uSolD));
        c=mix(c,mix(vec3(.028,.036,.062),vec3(.34,.13,.10),exp(-yy*6.)*(.2+.8*fim)),nu*.8);
        vec2 g=vec2(a*70.,y*90.); vec2 ce=floor(g); float s=h(ce); vec2 ff=fract(g)-.5; c+=vec3(.8,.9,1.)*step(.975,s)*smoothstep(.16,.0,length(ff))*(1.-nu)*smoothstep(.10,.4,yy)*(.5+.5*sin(uTempo*2.+s*90.))*1.1*(1.-uChuva); c*=1.-.35*uChuva;
        vec3 L=normalize(vec3(-.46,.34,-.82)); float m=dot(d,L); float disco=smoothstep(.99945,.99955,m); c+=vec3(.95,.93,.84)*disco*(1.7-.8*texture2D(uRuido,d.xy*4.).r)+vec3(.35,.42,.55)*pow(max(m,0.),420.)*.55+vec3(.10,.14,.22)*pow(max(m,0.),30.)*.5; c=mix(c,ps,uSol)+vec3(34.,17.,6.)*dsol*uSol*(1.-uChuva)*(1.-nu*.8);
        // morros da baía, com luzinhas
        float m2=max(max(morro(a,-.62,.34,.085,2.2),morro(a,.55,.42,.10,2.)),max(morro(a,1.4,.6,.13,2.),morro(a,-2.6,.9,.12,2.)))+.006*texture2D(uRuido,vec2(a*1.6,.3)).r;
        float m1=max(max(morro(a,-.205,.085,.135,3.4),morro(a,-.34,.10,.062,2.6)),max(morro(a,.22,.15,.075,2.4),morro(a,.95,.28,.09,2.2)))+.004*texture2D(uRuido,vec2(a*3.,.7)).r;
        c=mix(c,mix(vec3(.050,.045,.075),mix(tarde(vec3(d.x,.03,d.z),uSolD),vec3(.42,.36,.33),.45)*.80,uSol),smoothstep(m2+.0015,m2-.0015,y)); c=mix(c,mix(vec3(.018,.020,.036),mix(tarde(vec3(d.x,.03,d.z),uSolD),vec3(.20,.18,.15),.66)*.74,uSol),smoothstep(m1+.0012,m1-.0012,y));
        vec2 k=vec2(a*230.,y*230.); float r=h(floor(k)+7.); float pe=smoothstep(m1*.62+.012,0.,y)*step(y,max(m1,.02)); c+=mix(vec3(1.,.62,.28),vec3(.7,.85,1.),h(floor(k)+2.))*step(.80,r)*smoothstep(.42,.1,length(fract(k)-.5))*pe*1.3*(1.-.7*uSol);
        if (y<0.) c=mix(c,mix(vec3(.02,.022,.035),tarde(vec3(d.x,.0,d.z),uSolD)*.8,uSol),smoothstep(0.,-.03,y));
        gl_FragColor=vec4(c,1.); }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat); o.frustumCulled = false; o.renderOrder = 10; return o;
}

// ---------- a ponte (arcos, paredões, laje) e o canal ----------
function geometriaPonte() { // no meio da ponte: x = 0, z = 0; a altura vem da mesma curva da rua
  const m = new Malha(), S = centroDaPonte(0), H = (z) => altura(S - z), fim = PONTE.topo + PONTE.rampa, conc = [0.62, 0.60, 0.56], cm = [1, 0, 0.85, 0], branco = [0.80, 0.82, 0.84], tinta = [0, 0.15, 0.32, 0], aco = [0.55, 0.57, 0.6], am = [0, 0.9, 0.35, 0], led = [0.50, 0.86, 1.0];
  const N = 60, zs = Array.from({ length: N + 1 }, (_, i) => -fim + (2 * fim * i) / N);
  const fita = (x0, y0, x1, y1, cor, mat) => { // superfície comprida entre duas linhas que acompanham a rua
    const P = [], I = [], V = []; zs.forEach((z, i) => { P.push(x0, H(z) + y0, z, x1, H(z) + y1, z); V.push(0, z, 1, z); if (i < N) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); g.computeVertexNormals(); m.por(g, cor, mat);
  };
  const cano = (pts, r, cor, mat, lados = 6) => m.por(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, r, lados), cor, mat);
  const arco = (z) => 10 * (1 - (z / 34) ** 2);
  const livre = (z) => Math.abs(z) < PONTE.canal, muro = (x, l) => { // paredão que segura a avenida lá em cima; em cima do canal ele vira só a borda da laje
    const P = [], I = [], V = [], Z = []; for (const z of zs) { if (Z.length && livre(z) !== livre(Z[Z.length - 1])) { const c = Math.sign(z + Z[Z.length - 1]) * PONTE.canal; Z.push(c - 0.01, c + 0.01); } Z.push(z); }
    Z.forEach((z, i) => { const h = H(z); P.push(x, h + 0.2, z, x, livre(z) ? h - 1.3 : -1.2, z); V.push(z, h, z, 0); if (i < Z.length - 1) { const b = i * 2; if (l > 0) I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); else I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); g.computeVertexNormals(); m.por(g, conc, cm);
  };
  muro(-15.2, -1); muro(15.2, 1);
  { const h = PONTE.alt; m.por(caixa(30.4, 0.5, PONTE.canal * 2, 0.05), conc, cm, M4(0, h - 1.15, 0)); for (const z of [-PONTE.canal, PONTE.canal]) m.por(caixa(30.4, h + 0.8, 0.8, 0.05), conc, cm, M4(0, (h - 1.6) / 2, z + Math.sign(z) * 0.35)); for (const x of [-11, -4, 4, 11]) m.por(new THREE.CylinderGeometry(0.75, 0.85, h, 14), conc, cm, M4(x, h / 2 - 1.4, 0)); } // a laje, as cabeceiras e os pilares no meio do canal
  for (const l of [1, -1]) {
    const pa = Array.from({ length: 25 }, (_, i) => -34 + (68 * i) / 24); cano(pa.map((z) => new THREE.Vector3(l * 9.4, H(z) + arco(z), z)), 0.27, branco, tinta, 10); cano(pa.map((z) => new THREE.Vector3(l * 9.12, H(z) + arco(z) - 0.05, z)), 0.035, led, [0, 0, 0.4, 3.4], 5);
    for (let z = -29.75; z < 30; z += 4.25) { const h = arco(z); m.por(new THREE.CylinderGeometry(0.03, 0.03, h, 6), branco, [0, 0.8, 0.3, 0], M4(l * 9.4, H(z) + h / 2, z)); }
    for (const z of [-34, 34]) m.por(caixa(0.8, 1.3, 1.6, 0.06), conc, cm, M4(l * 9.4, H(z) + 0.6, z));
    m.por(new THREE.SphereGeometry(0.16, 10, 8), [1, 0.10, 0.04], [0, 0, 0.4, 5], M4(l * 9.4, H(0) + 10.4, 0));
    m.por(caixa(380, 2.2, 0.9, 0.05), conc, cm, M4(150, -0.75, l * (PONTE.canal + 0.3))); // paredão do canal
  }
  for (const z of [-14, -7, 7, 14]) { const h = H(z) + arco(z); const g = new THREE.CylinderGeometry(0.13, 0.13, 18.8, 8); g.rotateZ(Math.PI / 2); m.por(g, branco, tinta, M4(0, h, z)); }
  // barquinhos amarrados no canal
  for (const [x, z, c] of [[26, -12, [0.75, 0.12, 0.05]], [41, 9, [0.05, 0.25, 0.5]], [-27, 8, [0.8, 0.55, 0.06]], [70, -9, [0.6, 0.6, 0.58]]]) {
    m.por(caixa(6.4, 0.9, 2.1, 0.3), c, [0, 0, 0.45, 0], M4(x, -0.45, z)); m.por(caixa(5.8, 0.06, 1.7, 0.02), [0.35, 0.22, 0.12], [0, 0, 0.7, 0], M4(x, 0.02, z)); m.por(caixa(1.8, 1.3, 1.5, 0.08), [0.8, 0.8, 0.76], [0, 0, 0.5, 0], M4(x - 1.2, 0.65, z)); m.por(caixa(1.3, 0.45, 1.54, 0.03), [1, 0.75, 0.42], [0, 0, 0.3, 1.6], M4(x - 1.2, 0.85, z)); m.por(caixa(0.06, 2.6, 0.06, 0.01), aco, am, M4(x + 0.4, 1.3, z)); m.por(new THREE.SphereGeometry(0.1, 8, 6), [1, 0.8, 0.5], [0, 0, 0.4, 9], M4(x + 0.4, 2.65, z));
  }
  const g = m.geometria(); g.computeBoundingSphere(); return g;
}
function materialPonte(T) {
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }); mat.envMapIntensity = 0.8;
  return iluminar(mat, {
    chave: 'ponte', alarga: 'alargar(vMundo)', uniforms: { tCor: { value: T.paredeCor }, tRel: { value: T.paredeRel } },
    vPars: 'attribute vec3 aCor; attribute vec4 aMat; varying vec3 vCor, vNo; varying vec4 vMt;', vCorpo: 'vCor=aCor; vMt=aMat; vNo=normal;', fPars: 'uniform sampler2D tCor, tRel; varying vec3 vCor, vNo; varying vec4 vMt;',
    fCor: `diffuseColor.rgb=vCor; rug_=vMt.z; met_=vMt.y*uPbr; vec3 an=abs(vNo), T_=an.x>.6?vec3(0.,0.,1.):vec3(1.,0.,0.), B_=an.y>.6?vec3(0.,0.,1.):vec3(0.,1.,0.);
      if (vMt.x>.5) { vec2 u=vec2(dot(vMundo,T_),dot(vMundo,B_)); vec3 rel=texture2D(tRel,u/2.).rgb; float su=texture2D(uRuido,u/18.).r, z=mod(ateAPonte(vMundo.z)+600.,6.), w=fwidth(vMundo.z), j=smoothstep(.05+w,.02,abs(z-3.))*(1.-smoothstep(.1,.5,w)); // juntas do concreto a cada 6 m
        diffuseColor.rgb*=texture2D(tCor,u/2.).rgb*(.6+.7*su)*(1.-.6*j); rug_=mix(rel.b,.35,smoothstep(.5,.7,su)); nLocal=vec3((rel.xy*2.-1.)*(1.-smoothstep(20.,70.,length(vViewPosition))),0.); nLocal.y+=(z-3.)*18.*j*step(.6,an.y); }`,
    fNormal: 'if (vMt.x>.5) normal = normalize(normal + (viewMatrix*vec4(T_*nLocal.x-B_*nLocal.y*(an.y>.6?1.:-1.),0.)).xyz);', fBrilho: 'totalEmissiveRadiance += vCor*vMt.w;',
  });
}

// ---------- barreira de pneus e box ----------
function pilhaDePneus() { // três pneus empilhados numa malha só, com o furo do meio
  const P = [[0.10, 0.02], [0.24, 0], [0.31, 0.05], [0.33, 0.12], [0.31, 0.22], [0.24, 0.26]], pts = []; for (let i = 0; i < 3; i++) for (const [r, y] of i ? P.slice(1) : P) pts.push(new THREE.Vector2(r, y + i * 0.265)); pts.push(new THREE.Vector2(0.13, 0.79), new THREE.Vector2(0.11, 0.6));
  return new THREE.LatheGeometry(pts, 10);
}
function materialPneus() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  return iluminar(mat, { chave: 'pneus', alarga: 'alargar(vMundo)', vPars: `attribute vec3 iCor; varying vec3 vCor, vPn; ${GLSL_AMASSO}`, vCorpo: 'vCor=iCor; vPn=position; { vec3 m_=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float a_=abs(m_.x)<9.?amasso(m_):0.; transformed += inverse(mat3(instanceMatrix))*vec3(a_,0.,0.); }', fPars: 'varying vec3 vCor, vPn;',
    fCor: 'float an=mod(vPn.y,.265)/.265, meio=step(.26,vPn.y)*step(vPn.y,.53); float su=texture2D(uRuido,vPn.xy*1.7+vMundo.xz*.13).g; diffuseColor.rgb=mix(vec3(.018),vCor*(.55+.6*su),meio*step(.20,length(vPn.xz))); rug_=.85; diffuseColor.rgb*=.25+.75*smoothstep(0.,.25,an)*smoothstep(1.,.8,an);' });
}
/** O box: vaga pintada na rua, cobertura iluminada, bombas e a oficina atrás. z: o meio. */
function oficina(peca, o, z, cor) {
  const am = cor(0xffc21a), aco = cor(0x9aa2a8), esc = cor(0x1b1e24), cl = cor(0xdfe4e6), az = cor(0x2ad0ff), M = BOX.meio, X0 = BOX.x + 0.15, X1 = 7.2;
  for (const x of [X0, X1]) peca(x, 0.012, z, 0.16, 0.02, 2 * M, am, 0, 0.5, 0.35); for (const s of [-1, 1]) peca((X0 + X1) / 2, 0.012, z + s * M, X1 - X0, 0.02, 0.3, am, 0, 0.5, 0.35);
  for (let k = 0; k < 9; k++) { const d = M - 2 - k * 1.5; if (d > 23) for (const q of [-1, 1]) peca((X0 + X1) / 2 + q * 0.72, 0.012, z + d, 1.7, 0.016, 0.28, am, 0, 0.5, 0.25, q * 0.5); } // setas de entrada
  for (const s of [-5.2, 5.2]) peca((X0 + X1) / 2, 0.012, z + s, X1 - X0 - 0.5, 0.018, 0.14, cl, 0, 0.5, 0.2); // a vaga
  o.push(['letreiro', new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition((X0 + X1) / 2, 0.03, z + 12).multiply(new THREE.Matrix4().makeScale(2.7, 4.6, 1)), { iUv: [0.5, 0.125, 0.5, 0.125], iForca: [0.9, 0] }]);
  // cobertura com fio de luz
  peca(9.2, 5.5, z, 10.6, 0.42, 19, cl, 0.1, 0.5); peca(9.2, 5.27, z, 10.4, 0.05, 18.8, esc, 0, 0.6); peca(3.88, 5.5, z, 0.06, 0.30, 18.9, az, 0, 0.4, 3.4); for (const s of [-9.53, 9.53]) peca(9.2, 5.5, z + s, 10.5, 0.30, 0.06, az, 0, 0.4, 3.4);
  for (const s of [-6, -2, 2, 6]) for (const x of [5.6, 11.5]) peca(x, 5.22, z + s, 1.5, 0.05, 0.4, cl, 0, 0.4, 9); for (const s of [-7.6, 7.6]) peca(9.6, 2.7, z + s, 0.42, 5.4, 0.42, aco, 0.6, 0.4);
  for (const s of [-1, 1]) o.push(['letreiro', M4(9.2, 7.0, z + s * 9.4, 7.2, 1.8, 1, s < 0 ? Math.PI : 0), { iUv: [0.5, 0.125, 0.5, 0.125], iForca: [2.4, 0] }]), peca(9.2, 7.0, z + s * 9.25, 7.4, 2.0, 0.14, esc, 0.2, 0.5);
  // bombas, mangueira de ar e pilhas de pneus novos
  for (const s of [-2.6, 2.6]) { peca(9.7, 0.95, z + s, 0.62, 1.5, 0.95, cor(0xd62a1c), 0.1, 0.4); peca(9.38, 1.25, z + s, 0.03, 0.42, 0.66, az, 0, 0.3, 1.8); peca(9.7, 0.25, z + s, 0.9, 0.14, 1.3, cl, 0, 0.7); }
  for (let k = 0; k < 5; k++) o.push(['pneus', M4(11.6 + (k % 2) * 0.72, 0.18, z - 5.4 + Math.floor(k / 2) * 0.75, 1, 1, 1, k), { iCor: [0.03, 0.03, 0.035] }]);
  // a oficina aberta
  peca(21.5, 3.2, z, 12, 6.4, 46, cor(0x3c4a55), 0, 0.8); peca(15.42, 6.0, z, 0.2, 0.9, 46, cor(0xf28a1c), 0, 0.5, 0.25); for (const s of [-14, 0, 14]) { peca(15.44, 2.3, z + s, 0.12, 4.2, 9.5, cor(0xffd9a0), 0, 0.5, 1.5); for (let k = 0; k < 4; k++) peca(15.38, 0.6 + k * 0.95, z + s, 0.1, 0.06, 9.5, esc, 0.4, 0.5); peca(15.3, 1.2, z + s + 2.6, 0.5, 1.9, 1.5, cor(0xb8241a), 0.3, 0.4); }
}

/** Lista de cópias de um mesmo objeto, regravada quando a rua "anda" um trecho. */
class Copias {
  constructor(cena, geo, mat, max, extras = {}) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.max = max; this.at = {};
    for (const [n, t] of Object.entries(extras)) { this.at[n] = new THREE.InstancedBufferAttribute(new Float32Array(max * t), t); geo.setAttribute(n, this.at[n]); }
    this.n = 0; cena.add(this.mesh);
  }
  zerar() { this.n = 0; }
  por(mat, dz, ex) {
    if (this.n >= this.max) { this.cheio = true; return; } const i = this.n++, a = this.mesh.instanceMatrix.array; mat.toArray(a, i * 16); a[i * 16 + 14] += dz;
    if (ex) for (const k in ex) this.at[k].array.set(ex[k], i * this.at[k].itemSize);
  }
  pronto() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; for (const k in this.at) this.at[k].needsUpdate = true; }
}

// As linhas entre as faixas, na coordenada da rua de 4 faixas (o shader alarga depois).
function linhas(P, s) { const L = [], i = ilha(s); if (i < 0.02) L.push(0); for (let k = 1; k < P.porLado; k++) { const d = k * P.w, q = P.E / 3.8, b = d / (1 + q) <= 3.8 ? d / (1 + q) : d - P.E; L.push(b, -b); } return L; }

/** As placas da corrida: o nome das ruas, a largada e a chegada. O desenho é refeito quando a pista muda. */
class Placas {
  constructor() { this.c = Object.assign(document.createElement('canvas'), { width: 2048, height: 2048 }); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8; this.uv = {}; }
  escrever(P) {
    const g = this.c.getContext('2d'), H = 146; g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 2048); this.uv = {}; let i = 0;
    const casa = (chave, f) => { const x = (i % 2) * 1024, y = Math.floor(i / 2) * H; i++; g.save(); g.beginPath(); g.rect(x, y, 1024, H); g.clip(); g.translate(x + 512, y + H / 2); f(); g.restore(); this.uv[chave] = [x / 2048 + 0.001, 1 - (y + H) / 2048 + 0.001, 0.498, H / 2048 - 0.002]; };
    const verde = (t, extra) => { g.fillStyle = '#06482c'; g.fillRect(-512, -H / 2, 1024, H); g.strokeStyle = '#dfe9e2'; g.lineWidth = 6; g.beginPath(); g.roundRect(-502, -H / 2 + 8, 1004, H - 16, 20); g.stroke(); g.fillStyle = '#eef6f0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 84px Overpass, sans-serif'; g.fillText(t, extra ? -60 : 0, 6, extra ? 830 : 960); if (extra) extra(); };
    const caixa = () => { g.fillStyle = '#ffc21a'; g.beginPath(); g.roundRect(392, -46, 92, 92, 16); g.fill(); g.fillStyle = '#231500'; g.font = '900 84px Overpass, sans-serif'; g.fillText('?', 438, 7); }, nitro = () => { g.fillStyle = '#2ad0ff'; g.beginPath(); g.roundRect(392, -46, 92, 92, 16); g.fill(); g.fillStyle = '#04202c'; g.beginPath(); g.moveTo(452, -38); g.lineTo(412, 8); g.lineTo(436, 8); g.lineTo(424, 40); g.lineTo(466, -8); g.lineTo(441, -8); g.closePath(); g.fill(); };
    const faixa = (t, f, k) => { g.fillStyle = f; g.fillRect(-512, -H / 2, 1024, H); for (const l of [-1, 1]) for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) { g.fillStyle = (a + b) % 2 ? '#fff' : '#111'; g.fillRect(l > 0 ? 512 - (a + 1) * 36.5 : -512 + a * 36.5, -H / 2 + b * 36.5, 36.5, 36.5); } g.fillStyle = k; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 118px Overpass, sans-serif'; g.fillText(t, 0, 9, 640); };
    casa('largada', () => faixa('LARGADA', '#0b5a34', '#fff')); casa('chegada', () => faixa('CHEGADA', '#b3121e', '#fff')); P.ruas1.forEach((r, k) => casa(`rua${k}`, () => verde(r.nome))); P.ilhas1.forEach((q, k) => { casa(`e${k}`, () => verde(q.ruas[0], q.bom < 0 ? caixa : nitro)); casa(`d${k}`, () => verde(q.ruas[1], q.bom > 0 ? caixa : nitro)); }); { const x0 = (i % 2) * 1024, y = Math.floor(i / 2) * H, sub = (k, chave, f) => { const x = x0 + k * H; g.save(); g.beginPath(); g.rect(x, y, H, H); g.clip(); g.translate(x + H / 2, y + H / 2); f(); g.restore(); this.uv[chave] = [(x + 1) / 2048, 1 - (y + H - 1) / 2048, (H - 2) / 2048, (H - 2) / 2048]; }; g.textAlign = 'center'; g.textBaseline = 'middle';
      [300, 200, 100].forEach((d, k) => sub(k, `n${d}`, () => { g.fillStyle = '#f4f2ea'; g.fillRect(-H / 2, -H / 2, H, H); g.strokeStyle = '#c8141c'; g.lineWidth = 9; g.strokeRect(-H / 2 + 9, -H / 2 + 9, H - 18, H - 18); g.fillStyle = '#111'; g.font = '900 66px Overpass, sans-serif'; g.fillText(String(d), 0, 4, 116); }));
      for (const l of [1, -1]) sub(l > 0 ? 3 : 4, `seta${l}`, () => { g.fillStyle = '#c8141c'; g.fillRect(-H / 2, -H / 2, H, H); g.fillStyle = '#fff'; for (const d of [-30, 22]) { g.beginPath(); for (const [a, b] of [[-14, -56], [16, -56], [44, 0], [16, 56], [-14, 56], [14, 0]]) g.lineTo((a + d - 6) * l, b); g.fill(); } }); }
    this.t.needsUpdate = true; this.P = P;
  }
}

/** O que só existe nas ruas da corrida: quarteirões do meio, placas com os nomes, largada e chegada. */
function naCorrida(P, n, o, r, peca, pista, predios) {
  const S = n * C, fim = S + C, aqui = (s) => s >= S && s < fim, aco = cor(0x9aa2a8), preto = cor(0x0a0a0c), am = cor(0xffc21a), Z = (s) => -(s - S);
  const placa = (chave, x, y, s, w, forca = 1) => { o.push(['placa', M4(x, y, Z(s) + 0.4, w, w * 0.1426, 1), { chave, iForca: [forca, 0] }]); peca(x, y, Z(s) + 0.26, w + 0.2, w * 0.1426 + 0.2, 0.14, preto, 0.3, 0.5); };
  const portico = (s, alt = 6.9) => { for (const x of [-9.1, 9.1]) peca(x, alt / 2, Z(s), 0.36, alt, 0.36, aco, 0.8, 0.45); for (const [y, e] of [[alt, 0.3], [alt - 0.95, 0.16]]) peca(0, y, Z(s), 18.6, e, e, aco, 0.8, 0.45); };
  // o nome da rua nova, no pé de cada ponte
  P.ruas.forEach((q) => { const s = q.ini + 6, k = q.qual; if (aqui(s)) { portico(s); const w = Math.min(P.HW * 2 - 3, 13); placa(`rua${k}`, 1000, 6.5, s, w, 1.1); } });
  P.ilhas.forEach((q) => {
    const s = q.ini - 16, k = q.qual; if (aqui(s)) { portico(s); const w = Math.min(P.HW - 0.8, 10); placa(`e${k}`, 1000 - P.HW / 2, 6.5, s, w, 1.2); placa(`d${k}`, 1000 + P.HW / 2, 6.5, s, w, 1.2); }
    if (q.fim < S || q.ini > fim) return;
    // guarda-corpo dos dois lados do quarteirão: encosta na beira dele, por isso o x é quase zero
    for (let a = 0; a < 12; a++) { const s1 = S + a * 12 + 6; if (s1 < q.ini + 10 || s1 > q.fim - 10) continue; for (const l of [1, -1]) { pista(l * 0.10, 0.62, Z(s1), 0.06, 0.30, 12.02, aco, 0.85, 0.38, 0, 'rail'); for (let b = 0; b < 3; b++) { pista(l * 0.05, 0.38, Z(s1 - 4 + b * 4), 0.09, 0.76, 0.12, aco, 0.8, 0.5); if (b === 1) pista(l * 0.16, 0.72, Z(s1), 0.03, 0.09, 0.14, am, 0, 0.3, 2.2); } } }
    // a ponta, de frente para quem vem: pneus e uma placa que aponta para os dois lados
    const p0 = q.ini + 15; if (aqui(p0)) { for (let a = 0; a < 3; a++) for (let b = -a; b <= a; b += 2) o.push(['pneus', M4(1000 + b * 0.36, 0, Z(p0 + a * 0.68), 1, 1, 1, a), { iCor: (a + b) % 4 ? [0.75, 0.74, 0.7] : [0.62, 0.05, 0.03] }]); }
    const p1 = q.ini + 27; if (aqui(p1)) { peca(1000, 1.5, Z(p1), 2.5, 1.5, 0.12, cor(0x14110a), 0.2, 0.5); for (const l of [1, -1]) for (const c of [0.3, 0.85]) { const x = 1000 + l * c; for (const v of [1, -1]) o.push(['peca', new THREE.Matrix4().makeRotationZ(l * v * -0.7).setPosition(x, 1.5 + v * 0.24, Z(p1) + 0.08).multiply(new THREE.Matrix4().makeScale(0.17, 0.66, 0.04)), { iCor: [1, 0.62, 0.06], iMat: [0, 0.4, 1.7] }]); } for (const l of [1, -1]) peca(1000 + l * 1.1, 0.6, Z(p1), 0.12, 1.2, 0.12, aco, 0.7, 0.5); }
    // árvores onde ainda não cabe prédio, e os prédios no meio
    for (let s2 = Math.ceil(Math.max(S, q.ini + 38) / 9) * 9; s2 < Math.min(fim, q.fim - 36); s2 += 9) { const i = ilha(s2); if (i > 1.6 && i < q.meia - 0.6) { const e = 0.85 + r() * 0.3; o.push(['arvore', M4(1000, 0.15, Z(s2), e, e, e, r() * 6.3), { iCor: TONS[Math.floor(r() * 5)] }]); } }
    const a = Math.max(S, q.ini + ILHA.rampa * 0.86), b = Math.min(fim, q.fim - ILHA.rampa * 0.86); if (b > a) predios(a, b, q.meia - 2.5);
  });
  // largada e chegada: uma estrutura iluminada por cima da rua, com bandeira quadriculada pintada no chão
  { const s = P.largada + Math.floor((fim - P.largada) / P.volta) * P.volta, chave = s >= P.chegada ? 'chegada' : 'largada', luz = s >= P.chegada ? cor(0xff4a3a) : cor(0x3dff9a); if (aqui(s)) { // o mesmo pórtico: no fim da última volta ele vira a chegada
    for (const x of [-9.2, 9.2]) { peca(x, 3.9, Z(s), 0.9, 7.8, 0.9, cor(0x20242c), 0.5, 0.4); for (const q of [-0.47, 0.47]) peca(x + (x > 0 ? -0.2 : 0.2), 3.9, Z(s) + q, 0.12, 7.4, 0.05, luz, 0, 0.4, 3.2); }
    peca(0, 7.9, Z(s), 19.2, 0.5, 0.9, cor(0x20242c), 0.5, 0.4); for (const y of [7.6, 5.55]) peca(0, y, Z(s) + 0.5, 18.2, 0.09, 0.06, luz, 0, 0.4, 3.0); peca(0, 5.5, Z(s), 18.4, 0.14, 0.5, cor(0x20242c), 0.5, 0.4);
    const w = Math.min(P.HW * 2 - 1, 13.6); o.push(['placa', M4(1000, 6.6, Z(s) + 0.34, w, 1.94, 1), { chave, iForca: [1.5, 0] }], ['placa', M4(1000, 6.6, Z(s) - 0.34, w, 1.94, 1, Math.PI), { chave, iForca: [1.5, 0] }]); peca(1000, 6.6, Z(s), w + 0.2, 1.98, 0.4, preto, 0.3, 0.5);
    for (let k = 0; k < 10; k++) for (const l of [1, -1]) { const z = Z(s) + 14 - k * 5, c = [cor(0xff5a2a), cor(0x2ad0ff), cor(0xffc21a), cor(0x53ff9a)][k % 4]; peca(l * 9.6, 2.6, z, 0.07, 5.2, 0.07, aco, 0.7, 0.4); peca(l * 9.6 + 0.5, 4.5, z, 0.9, 1.3, 0.03, c, 0, 0.6, 0.35); } // bandeirolas
  } }
}

export const bairro = (n) => (((n % 12) + 12) % 12 < 7 ? 'orla' : 'centro');

export class Mundo {
  constructor(cena, T) {
    this.cena = cena; this.base = null; this.cache = new Map();
    const plano = (x0, x1, y, seg = 1, comp = 24) => { const g = new THREE.PlaneGeometry(x1 - x0, 1150, seg, comp); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, -400); return g; };
    { // a zebra é de verdade: a malha tem uma borda que sobe 8 cm
      const X = [-8.7, -8.44, -8.0, -7.44, -7.24, 0, 7.24, 7.44, 8.0, 8.44, 8.7], NZ = 380, p = [], n = [], u = [], ix = []; for (let a = 0; a <= NZ; a++) for (const x of X) { p.push(x, 0, 175 - (a / NZ) * 1150); n.push(0, 1, 0); u.push(0, 0); } for (let a = 0; a < NZ; a++) for (let b = 0; b < X.length - 1; b++) { const i = a * X.length + b, k = i + X.length; ix.push(i, i + 1, k, i + 1, k + 1, k); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); this.rua = new THREE.Mesh(g, materialRua(T)); } this.rua.layers.set(1); cena.add(this.rua);
    const cal = new Malha(); for (const l of [1, -1]) { cal.por(plano(l > 0 ? 8.7 : -15.2, l > 0 ? 15.2 : -8.7, 0.18, 1, 380)); const g = new THREE.PlaneGeometry(1150, 0.18, 380, 1); g.rotateY(l > 0 ? -Math.PI / 2 : Math.PI / 2); cal.por(g, [1, 1, 1], [0, 0, 0, 0], M4(l * 8.7, 0.09, -400)); }
    this.calcada = new THREE.Mesh(cal.geometria(), materialCalcada(T)); cena.add(this.calcada);
    // o chão do quarteirão que separa as duas ruas da corrida: a largura (x de -1 a 1) vem do shader
    const qt = new Malha(); qt.por(plano(-1, 1, 0.18, 1, 380)); for (const l of [1, -1]) { const g = new THREE.PlaneGeometry(1150, 0.18, 380, 1); g.rotateY(l > 0 ? Math.PI / 2 : -Math.PI / 2); qt.por(g, [1, 1, 1], [0, 0, 0, 0], M4(l, 0.09, -400)); }
    this.quarteirao = new THREE.Mesh(qt.geometria(), materialCalcada(T, true)); this.quarteirao.visible = false; cena.add(this.quarteirao);
    const areia = plano(-50, -14.6, 0.0, 6, 190); { const p = areia.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.05 - Math.max(0, -p.getX(i) - 26) * 0.045); areia.computeVertexNormals(); } this.areia = new THREE.Mesh(areia, materialAreia(T)); cena.add(this.areia);
    const mar = new THREE.PlaneGeometry(1400, 1600, 1, 200); mar.rotateX(-Math.PI / 2); mar.translate(-740, -0.72, -300); this.mar = new THREE.Mesh(mar, materialMar()); cena.add(this.mar);
    const canal = new THREE.PlaneGeometry(380, PONTE.canal * 2); canal.rotateX(-Math.PI / 2); canal.translate(150, -0.72, 0); const gp = geometriaPonte(), mp = materialPonte(T); this.pontes = [0, 1].map(() => { const g = new THREE.Group(); g.add(new THREE.Mesh(canal, this.mar.material), new THREE.Mesh(gp, mp)); cena.add(g); return g; });
    const terra = new THREE.PlaneGeometry(700, 1200, 1, 240); terra.rotateX(-Math.PI / 2); terra.translate(365, 0.0, -400); cena.add(new THREE.Mesh(terra, iluminar(new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.9 }), { chave: 'terra', alarga: 'vec3(uCurvaI.y>.5?min(vMundo.x+largo(vMundo.z),118.):vMundo.x+sign(vMundo.x)*largo(vMundo.z), vMundo.yz)', fCor: `if (abs(ateAPonte(vMundo.z))<${PONTE.canal.toFixed(1)}) discard;` })));
    this.ceu = ceu(); cena.add(this.ceu); this.hemi = new THREE.HemisphereLight(0xc4d2ee, 0x9a7a5c, 0); cena.add(this.hemi); // céu azulado por cima e chão quente por baixo, para clarear as sombras do fim de tarde

    const sorte = sorteador(99), cubo = new THREE.BoxGeometry(1, 1, 1), folha = texturaFolha(), mPeca = materialPeca(T); this.folha = folha[0]; this.placas = new Placas();
    this.L = {
      predio: new Copias(cena, new THREE.BoxGeometry(1, 1, 1, 1, 1, 4), materialPredio(T), 260, { iDim: 3, iSem: 4 }),
      peca: new Copias(cena, cubo.clone(), mPeca, 8200, { iCor: 3, iMat: 3 }),
      longa: new Copias(cena, new THREE.BoxGeometry(1, 1, 1, 1, 1, 6), mPeca, 2600, { iCor: 3, iMat: 3 }), // peças compridas nas ruas com curva
      rail: new Copias(cena, new THREE.BoxGeometry(1, 1, 1, 1, 1, 12), mPeca, 560, { iCor: 3, iMat: 3 }), // guard-rail em gomos de 1 m, para poder amassar
      pneus: new Copias(cena, pilhaDePneus(), materialPneus(), 640, { iCor: 3 }),
      letreiro: new Copias(cena, new THREE.PlaneGeometry(1, 1), materialLetreiro(atlasLetreiros()), 300, { iUv: 4, iForca: 2 }),
      placa: new Copias(cena, new THREE.PlaneGeometry(1, 1), materialLetreiro(this.placas.t), 140, { iUv: 4, iForca: 2 }),
      poste: new Copias(cena, geometriaPoste(), materialPoste(), 64),
      palmeira: new Copias(cena, geometriaPalmeira(sorte), materialPalmeira(T, folha), 160),
      arvore: new Copias(cena, geometriaArvore(sorte), materialArvore(this.copa = texturaCopa(sorte)), 420, { iCor: 3 }),
      torcida: new Copias(cena, geometriaTorcida(), materialTorcida(), 2600, { iCor: 3 }),
      alambrado: new Copias(cena, geometriaAlambrado(), materialAlambrado(), 420),
    };
    this.grama = criarGrama(sorte); cena.add(this.grama); this.L.alambrado.mesh.renderOrder = 6; this.L.alambrado.mesh.layers.set(1); this.nivel = 'alta';
    for (const m of [this.rua, this.calcada, this.quarteirao, this.areia, this.mar, ...this.pontes.flatMap((g) => g.children)]) m.frustumCulled = false; cena.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });
  }

  /** Quanto enfeite cabe em cada qualidade. */
  enfeites(q) { if (q === this.nivel) return; this.nivel = q; this.grama.usar(q === 'leve' ? 500 : q === 'media' ? 1500 : 3000); this.base = null; }
  /** A pista mudou (fuga ou corrida): o cenário é montado de novo. */
  trocar() {
    const P = qualPista(); this.cache.clear(); this.base = null; this.quarteirao.visible = P.ilhas.length > 0; U.uLarg.value.set(P.E, P.HW, P.w, P.porLado); U.uCurvaI.value.set(0, 0); U.uGiro.value = 0; U.uSolD.value.copy(U.uSolW.value); if (P.corrida) this.placas.escrever(P);
  }
  /** Entorta a rua em volta de s, onde está o carro. Chame a cada quadro, depois de ir(). */
  torcer(s) {
    if (!qualPista().corrida) return; const t = U.uCurva.value, H = rumo(s), c = Math.cos(H), e = Math.sin(H), w = U.uSolW.value; U.uCurvaI.value.set(montarCurva(t.image.data, s, this.base * C), 1); t.needsUpdate = true;
    U.uGiro.value = H; U.uSolD.value.set(w.x * c + w.z * e, w.y, w.z * c - w.x * e); this.cena.environmentRotation.y = H; this.ultimo = s;
  }

  /** Coloca o cenário em volta da distância s. Devolve onde fica o zero da cena. */
  ir(s) {
    const n = Math.floor(s / C); if (n === this.base) return n * C; this.base = n;
    const p0 = centroDaPonte(n * C), Z = [p0, p0 + PONTE.cada * C].map((q) => n * C - q); U.uPonteZ.value.set(...Z); this.pontes.forEach((g, i) => { g.position.z = Z[i]; g.visible = Z[i] < 260 && Z[i] > -(NT - 1) * C - 100; }); // no máximo duas pontes à vista
    U.uLugar.value.set((((n * C) / ACOSTAMENTO.bloco) % ACOSTAMENTO.desenho.length + ACOSTAMENTO.desenho.length) % ACOSTAMENTO.desenho.length, ((n % 12) + 12) % 12, n * C - centroDoBox(n * C + 300));
    { const P = qualPista(), v = P.ilhas.filter((i) => i.fim > n * C - 330 && i.ini < n * C + 1100); U.uIlhaZ.value.forEach((u, k) => { const i = v[k]; if (i) u.set(n * C - (i.ini + i.fim) / 2, (i.fim - i.ini) / 2, i.meia, 0); else u.set(1e5, 0, 0, 0); }); if (P.corrida) { const s = P.largada + Math.round((n * C + 300 - P.largada) / P.volta) * P.volta; U.uFaixas.value.set(n * C - s, 1e5); } else { U.uFaixas.value.set(1e5, 1e5); this.cena.environmentRotation.y = 0; } }
    for (const k in this.L) this.L[k].zerar();
    for (let i = -1; i < NT - 1; i++) { const t = this.trecho(n + i), dz = -i * C; let q = 0; for (const [k, m, ex] of t) if (k === 'placa') this.L[k].por(m, dz, { iUv: this.placas.uv[ex.chave] || [0, 0, 0, 0], iForca: ex.iForca }); else if (k === 'torcida' ? i < 3 && (this.nivel !== 'leve' || !(q++ % 2)) : k === 'alambrado' ? i < 3 : k !== 'pneus' || i < 3) this.L[k].por(m, dz, ex); }
    for (const k in this.L) this.L[k].pronto();
    for (const k of this.cache.keys()) if (k < n - 3) this.cache.delete(k);
    return n * C;
  }
  /** Altura da rua num z da cena. */
  alturaEm(z) { return altura(this.base * C - z); }
  get total() { return Object.values(this.L).reduce((a, l) => a + l.n, 0); }

  trecho(n) {
    if (this.cache.has(n)) return this.cache.get(n);
    const nv = qualPista().corrida ? ((n % CORRIDA.volta) + CORRIDA.volta) % CORRIDA.volta : n, r = sorteador(nv * 7919 + 13), o = [], // na corrida a cidade se repete a cada volta
      B = bairro(n), centro = B === 'centro', entre = (a, b) => a + (b - a) * r(), P = qualPista(), S1 = n * C;
    const peca = (x, y, z, w, h, d, c, met = 0, rug = 0.75, bri = 0, ry = 0) => o.push([P.corrida && d > 5 ? 'longa' : 'peca', M4(x, y, z, w, h, d, ry), { iCor: [c.r, c.g, c.b], iMat: [met, rug, bri] }]);
    // tudo que fica preso na rua acompanha a subida e a descida da ponte
    const S0 = n * C, comPonte = trechoTemPonte(n), perto = naPonte(S0 + C / 2, C / 2), noCanal = (z, folga = 2) => comPonte && Math.abs(-z - C / 2) < PONTE.canal + folga, H = (z) => altura(S0 - z), comBox = trechoTemBox(n), zBox = -C / 2;
    const pista = (x, y, z, w, h, d, c, met = 0, rug = 0.75, bri = 0, tipo = 'peca') => {
      if (!perto) return o.push([tipo, M4(x, y, z, w, h, d), { iCor: [c.r, c.g, c.b], iMat: [met, rug, bri] }]);
      const k = Math.ceil(d / 4.1); for (let i = 0; i < k; i++) { const zz = z - d / 2 + ((i + 0.5) * d) / k, m = new THREE.Matrix4().makeRotationX(Math.atan(inclinacao(S0 - zz))).setPosition(0, H(zz), zz); o.push([tipo, m.multiply(M4(x, y, 0, w, h, d / k + (k > 1 ? 0.03 : 0))), { iCor: [c.r, c.g, c.b], iMat: [met, rug, bri] }]); }
    };
    const aco = cor(0x9aa2a8), escuro = cor(0x15171a), concreto = cor(0x8b8a84), preto = cor(0x0a0a0c);

    // mureta de metal, com refletivos, dos dois lados
    for (const l of [1, -1]) { for (let k = 0; k < 12; k++) { const z = -k * 12 - 6; pista(l * 8.52, 0.62, z, 0.06, 0.30, 12.02, aco, 0.85, 0.38, 0, 'rail'); pista(l * 8.475, 0.62, z, 0.05, 0.07, 12.02, cor(0x6d757b), 0.85, 0.45, 0, 'rail'); }
      for (let k = 0; k < 160; k++) { const z = -k * 0.9 - 0.45; if (acostamento(S0 - z) === 'brita') o.push(['pneus', M4(l * 8.17, 0, z, 1, 1, 1, r() * 6), { iCor: Math.floor(k / 4) % 2 ? [0.75, 0.74, 0.7] : [0.62, 0.05, 0.03] }]); } // pilhas de pneus na brita
      for (let k = 0; k < 36; k++) { pista(l * 8.60, 0.38, -k * 4 - 2, 0.09, 0.76, 0.12, aco, 0.8, 0.5); if (k % 3 === 0) pista(l * 8.445, 0.72, -k * 4 - 2, 0.02, 0.07, 0.09, l > 0 ? cor(0xff2a10) : cor(0xffa51a), 0, 0.3, 1.6); } }
    // tachinhas ("olhos de gato") nas linhas
    for (let k = 0; k < 12; k++) for (const x of P.corrida ? linhas(P, S1 + k * 12 + 8) : [-3.5, 0, 3.5]) pista(x, 0.012, -k * 12 - 8, 0.11, 0.024, 0.09, cor(0xffe2a8), 0, 0.3, 1.5);
    for (let k = 0; k < 18; k++) for (const x of [-7.15, 7.15]) pista(x, 0.012, -k * 8 - 3, 0.10, 0.024, 0.09, x > 0 ? cor(0xff3318) : cor(0xffa51a), 0, 0.3, 1.3);
    // postes: um lado em 0, 36...; o outro em 18, 54...
    for (let k = 0; k < C / POSTE.passo; k++) { const a = -k * POSTE.passo, b = a - POSTE.passo / 2; o.push(['poste', M4(0, H(a), a)]); o.push(['poste', M4(0, H(b), b, 1, 1, 1, Math.PI)]); }
    // palmeiras na praia, árvores no centro (e alguns ipês floridos)
    const plateias = P.corrida ? arquibancadas(P, bairro) : [], plateia = (s) => plateias.some((q) => s > q.a - 6 && s < q.b + 6), arvore = (x, z) => { const k = r(), e = entre(0.92, 1.18); o.push(['arvore', M4(x + entre(-0.3, 0.3), 0.15 + H(z), z, e, e * entre(0.95, 1.15), e, entre(0, 6.3)), { iCor: TONS[k < 0.3 ? 0 : k < 0.58 ? 1 : k < 0.80 ? 2 : k < 0.91 ? 3 : 4] }]); };
    for (let k = 0; k < 8; k++) { const zp = -k * 18 - 9 + entre(-2, 2); if (comPonte && Math.abs(zp + C / 2) < 40) continue; if (plateia(S0 - zp)) continue; if (!centro) o.push(['palmeira', M4(-11.6 + entre(-0.4, 0.4), 0.15 + H(zp), zp, 1, entre(0.85, 1.2), 1, entre(0, 6.3))]); else if (k % 2) arvore(-11.7, zp); if (k % 2 === 0 && !(comBox && Math.abs(-k * 18 - 12 - zBox) < 26)) { if (centro || k % 4) arvore(11.7, -k * 18 - 12); else o.push(['palmeira', M4(11.0 + entre(-0.3, 0.3), 0.15 + H(-k * 18 - 12), -k * 18 - 12, 0.9, entre(0.75, 1.0), 0.9, entre(0, 6.3))]); } }

    // guarda-corpo na beira da calçada alta: do lado do mar ele vai a subida toda; onde há prédio, só em cima do canal
    if (perto) for (const l of [1, -1]) for (let z = -1.5; z > -C; z -= 3) { const h = H(z), canal = comPonte && Math.abs(z + C / 2) < PONTE.canal + 2.5; if (h < 0.35 || !(canal || (l < 0 && !centro))) continue;
      for (const [y, e] of [[1.24, 0.07], [0.82, 0.04], [0.52, 0.04]]) pista(l * 15.02, y, z, e, e, 3, cor(0xb8bec4), 0.6, 0.35); pista(l * 15.02, 0.7, z - 1.5, 0.06, 1.05, 0.08, cor(0xb8bec4), 0.6, 0.35); pista(l * 14.96, 1.17, z, 0.03, 0.03, 3, cor(0x74d8ff), 0, 0.4, 2.2); }

    const fileira = (l, xBase, zMin, zMax, h0, h1, frente, de = 0, ate = C) => {
      if (comPonte && !de && ate === C) { const q = C / 2, k = PONTE.canal + 1.5; fileira(l, xBase, zMin, zMax, h0, h1, frente, 0.01, q - k); fileira(l, xBase, zMin, zMax, h0, h1, frente, q + k, C - 0.01); return; } // o canal passa no meio
      let z = de; while (z < ate - 6) {
        const w = Math.min(frente && perto && H(-z - 8) > 0.02 ? entre(9.5, 13) : entre(zMin, zMax), ate - z), h = Math.round(entre(h0, h1) / 3.1) * 3.1 + 5.8, d = entre(14, 22), x = l * (xBase + d / 2), zc = -(z + w / 2), sem = [r(), r(), r(), r()], est = Math.floor(sem[1] * 4), nc = Math.max(2, Math.floor((w - 0.5) / 3.3)), cw = (w - 0.5) / nc, y0 = frente ? Math.max(H(-z), H(-z - w)) : 0; // na subida, cada prédio nasce na altura da calçada, em cima de uma base de pedra
        if (y0 > 0.02) peca(x, y0 / 2 - 0.6, zc, d + 0.1, y0 + 1.2, w - 0.45, cor(0x77736a), 0, 0.85);
        o.push(['predio', M4(x, y0 + h / 2, zc, d, h, w - 0.5), { iDim: [d, h, w - 0.5], iSem: sem }]);
        const topo = (a, b, c2, y, e, f, g2 = concreto, bri = 0) => peca(x + a, y0 + h + y, zc + b, c2, e, f, g2, 0, 0.8, bri);
        topo(0, 0, d + 0.3, 0.3, 0.7, w - 0.2); topo(entre(-3, 3), entre(-3, 3), 4, 1.9, 3.2, 4.4); topo(entre(-5, 5), entre(-4, 4), 2.2, 1.2, 1.8, 2.2, escuro);
        if (h > 50) { topo(0, 0, 0.18, 6, 11, 0.18, escuro); topo(0, 0, 0.35, 11.6, 0.35, 0.35, cor(0xff1408), 14); }
        if (frente) {
          const xf = l * xBase, zi = -(z + 0.25), and = Math.floor((h - 5.8) / 3.1);
          peca(xf - l * 0.7, y0 + 4.45, zc, 1.5, 0.16, w - 0.6, escuro, 0.2, 0.5); // marquise
          for (let a = 0; a < Math.min(and, 13); a++) for (let c2 = 0; c2 < nc; c2++) {
            const y = y0 + 4.6 + a * 3.1, zz = zi - (c2 + 0.5) * cw, s = r();
            if (est === 2) { peca(xf - l * 0.55, y + 0.05, zz, 1.1, 0.14, cw - 0.35, cor(0xbfb8aa), 0, 0.8); peca(xf - l * 1.07, y + 0.58, zz, 0.05, 0.92, cw - 0.40, s < 0.5 ? cor(0x41525a) : cor(0x8a8880), 0.2, 0.3); } else if (est === 0 && s < 0.42) peca(xf - l * 0.22, y + 0.55, zz + (s - 0.2) * 1.5, 0.42, 0.42, 0.72, cor(0xaeb1b0), 0.2, 0.6); else if (est === 1 && c2 === 0) peca(xf - l * 0.12, y + 0.02, zc, 0.3, 0.34, w - 0.7, cor(0xa39c8e), 0, 0.8);
          }
          // letreiro em pé, virado para quem vem
          if (r() < 0.8) { const i = Math.floor(r() * 16), y = y0 + entre(6.6, 9.4), zz = -(z + entre(2, w - 2)), hh = entre(3.4, 5), ww = hh / 2; o.push(['letreiro', M4(xf - l * (0.35 + ww / 2), y, zz, ww, hh, 1), { iUv: [(i % 8) / 8, 1 - (Math.floor(i / 8) + 1) / 4, 1 / 8, 1 / 4], iForca: [5.2, r() < 0.14 ? 1 + r() : 0] }]); peca(xf - l * (0.35 + ww / 2), y, zz - 0.12, ww * 0.78, hh * 0.98, 0.14, preto, 0.3, 0.5); peca(xf - l * 0.2, y + hh * 0.3, zz - 0.12, 0.5, 0.06, 0.06, escuro, 0.6, 0.5); }
          if (h < 40 && r() < 0.5) { const i = Math.floor(r() * 5), ww = 13, y = y0 + h + 4.2, zz = zc + entre(-2, 2), xx = xf + l * 6; o.push(['letreiro', M4(xx, y, zz, ww, ww / 4, 1, l * -0.32), { iUv: [(i % 2) / 2, 1 - (Math.floor(i / 2) + 5) / 8, 1 / 2, 1 / 8], iForca: [2.1, 0] }]); peca(xx, y, zz - 0.2, ww + 0.3, ww / 4 + 0.3, 0.2, preto, 0.3, 0.5, 0, l * -0.32); for (const q of [-4, 0, 4]) peca(xx + q, y0 + h + 1.2, zz - 0.3, 0.16, 3.2, 0.16, escuro, 0.6, 0.5); }
        }
        z += w;
      }
    };
    // os prédios do quarteirão do meio: baixos, com lojas dos dois lados. x + 1000: já está no lugar certo, não acompanha a largura
    const fileiraDaIlha = (de, ate, meia) => {
      let s = de; while (s < ate - 9) {
        const w = Math.min(entre(13, 21), ate - s), h = Math.round(entre(5, 26) / 3.1) * 3.1 + 5.8, d = 2 * meia, zc = -(s + w / 2 - S1), sem = [r(), r(), r(), r()]; o.push(['predio', M4(1000, h / 2, zc, d, h, w - 0.5), { iDim: [d, h, w - 0.5], iSem: sem }]);
        peca(1000, h + 0.3, zc, d + 0.3, 0.7, w - 0.2, concreto, 0, 0.8); peca(1000 + entre(-2, 2), h + 1.6, zc + entre(-3, 3), 3.4, 2.6, 3.6, concreto, 0, 0.8);
        for (const l of [1, -1]) { peca(1000 + l * (meia + 0.6), 4.45, zc, 1.3, 0.16, w - 0.6, escuro, 0.2, 0.5); if (r() < 0.75) { const i = Math.floor(r() * 16), y = entre(6.6, Math.max(7, h - 3)), zz = zc + entre(-w / 3, w / 3), hh = entre(3, 4.4), ww = hh / 2; o.push(['letreiro', M4(1000 + l * (meia + 0.3 + ww / 2), y, zz, ww, hh, 1), { iUv: [(i % 8) / 8, 1 - (Math.floor(i / 8) + 1) / 4, 1 / 8, 1 / 4], iForca: [5.2, 0] }]); peca(1000 + l * (meia + 0.3 + ww / 2), y, zz - 0.12, ww * 0.78, hh * 0.98, 0.14, preto, 0.3, 0.5); } }
        s += w;
      }
    };
    if (comBox) { fileira(1, 15.2, 14, 25, 22, 46, true, 0.01, C / 2 - 24); oficina(peca, o, zBox, cor); fileira(1, 15.2, 14, 25, 22, 46, true, C / 2 + 24, C - 0.01); } else fileira(1, 15.2, 14, 25, centro ? 26 : 22, centro ? 82 : 46, true); fileira(1, 44, 22, 34, 45, centro ? 130 : 88, false);
    if (centro) { fileira(-1, 15.2, 14, 25, 24, 74, true); fileira(-1, 44, 24, 36, 50, 120, false); } else {
      // quiosques, guarda-sóis e bancos do calçadão
      for (const z of [-34, -106]) { if (plateia(S0 - z)) continue; if (H(z) > 0.3 || H(z - 3) > 0.3 || H(z + 3) > 0.3) continue; const cl = r() < 0.5 ? cor(0xffb45a) : cor(0xfff0c8); peca(-16.6, 1.5, z, 3.0, 2.6, 5.0, cor(0x2f5d57), 0, 0.6); peca(-15.05, 1.75, z, 0.12, 1.3, 4.2, cl, 0, 0.5, 2.6); peca(-16.2, 2.95, z, 4.6, 0.18, 6.4, cor(0xd9d2c0), 0, 0.7); peca(-14.05, 2.72, z, 0.10, 0.34, 6.2, [cor(0xff5a2a), cor(0x2ad0c0), cor(0xffc21a)][Math.floor(r() * 3)], 0, 0.5, 1.4); }
      for (let k = 0; k < 6; k++) { const z = -k * 24 - 16; if (noCanal(z) || plateia(S0 - z)) continue; const y0 = H(z); peca(-13.4, y0 + 0.55, z, 0.55, 0.08, 1.9, cor(0x7a5230), 0, 0.6); peca(-13.68, y0 + 0.88, z, 0.08, 0.5, 1.9, cor(0x7a5230), 0, 0.6); for (const q of [-0.7, 0.7]) peca(-13.4, y0 + 0.35, z + q, 0.4, 0.4, 0.1, escuro, 0.3, 0.6); }
      for (let k = 0; k < 5; k++) { const x = entre(-34, -20), z = -entre(4, 140), c2 = [cor(0xd8432a), cor(0xf0b429), cor(0x2a7fb8), cor(0xe8e4da)][Math.floor(r() * 4)]; if (noCanal(z, 3) || plateia(S0 - z)) continue; peca(x, 1.0, z, 0.05, 2.1, 0.05, cor(0xcccccc), 0.4, 0.5); for (const [w, y] of [[2.2, 1.95], [1.5, 2.1], [0.8, 2.22]]) { peca(x, y, z, w, 0.12, w, c2, 0, 0.8); peca(x, y, z, w, 0.12, w, c2, 0, 0.8, 0, Math.PI / 4); } }
    }
    enfeitar(P, n, o, r, { peca, pista, H, bairro, centro, noCanal, comBox, zBox });
    if (P.corrida) naCorrida(P, n, o, r, peca, pista, fileiraDaIlha);
    // pórtico com placas de estrada
    if (!P.corrida && ((n % 5) + 5) % 5 === 2 && !comPonte && !comBox && H(-82) < 0.05) { const z = -82; for (const x of [-9.1, 9.1]) peca(x, 3.5, z, 0.34, 7, 0.34, aco, 0.8, 0.45); peca(0, 6.9, z, 18.6, 0.3, 0.3, aco, 0.8, 0.45); peca(0, 6.0, z, 18.6, 0.14, 0.14, aco, 0.8, 0.45); [[-3.9, 6], [3.9, 7]].forEach(([x, i]) => { o.push(['letreiro', M4(x, 6.6, z + 0.35, 7.0, 1.75, 1), { iUv: [(i % 2) / 2, 1 - (Math.floor(i / 2) + 5) / 8, 1 / 2, 1 / 8], iForca: [0.85, 0] }]); peca(x, 6.6, z + 0.24, 7.1, 1.85, 0.1, preto, 0.3, 0.5); }); }
    this.cache.set(n, o); return o;
  }
}

/** Ambiente (reflexo geral nas latarias): o céu com as luzes da cidade. sol: 1 no pôr do sol, 0 à noite. */
export function ambiente(renderer, sol = 0) {
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ uniforms: { k: { value: sol }, S: U.uSolW }, side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: GLSL_TARDE + 'varying vec3 d; uniform float k; uniform vec3 S; void main(){ vec3 n=normalize(d); float y=n.y; vec3 c=mix(vec3(.05,.07,.12),vec3(.012,.02,.05),smoothstep(0.,.7,y)); c+=vec3(.8,.30,.10)*exp(-max(y,0.)*9.)*exp(-pow(atan(n.x,-n.z),2.)*1.4)*.55; c+=vec3(.32,.17,.08)*exp(-abs(y)*6.)*.5; if(y<0.) c=mix(c,vec3(.018,.019,.024),smoothstep(0.,-.1,y)); float m=max(dot(n,S),0.),yy=max(y,0.); vec3 p=tarde(n,S)+vec3(3.4,1.75,.62)*pow(m,34.); { float nn=sin(n.x*7.+n.z*4.)*sin(n.z*9.-n.y*11.); p=mix(p,vec3(1.35,.86,.66),smoothstep(.15,.7,nn)*.45*smoothstep(.05,.3,yy)); } if(y<0.) p=mix(p,vec3(.10,.075,.07),smoothstep(0.,-.12,y)); c=mix(c,p,k); gl_FragColor=vec4(c,1.); }' })));
  const lz = (x, y, z, w, h, d, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i * (1 - 0.8 * sol)) })); m.position.set(x, y, z); s.add(m); };
  for (let k = -4; k <= 4; k++) { lz(k % 2 ? 7 : -7, 9, k * 9, 1.6, 0.3, 0.9, 0xffa050, 22); }
  for (let k = 0; k < 26; k++) lz(18 + (k % 3) * 2, 3 + ((k * 7) % 19), -34 + k * 2.7, 0.6, 1.3, 1.8, k % 4 ? 0xffb066 : 0x8fc4ff, 2.4); for (let k = 0; k < 12; k++) lz(-20, 2 + ((k * 5) % 11), -34 + k * 6, 0.6, 1.2, 1.5, k % 3 ? 0xffb066 : 0xff5a80, 1.8);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.015).texture; g.dispose(); return t;
}
