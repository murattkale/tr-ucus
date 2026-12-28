// Yakın plan gölgelendiricileri: cephe, çatı, taş, pist, ağaç ve zemin ayrıntısı
import { WATER } from './gl.js';
const C = window.Cesium;
export const VS = `in vec3 position3DHigh; in vec3 position3DLow; in vec3 normal; in vec2 st; in vec4 color; in float batchId;
out vec3 v_normalEC; out vec2 v_st; out vec4 v_c; out vec3 v_positionEC;
void main(){ vec4 p=czm_computePosition(); v_positionEC=(czm_modelViewRelativeToEye*p).xyz; v_normalEC=czm_normal*normal; v_st=st; v_c=color; gl_Position=czm_modelViewProjectionRelativeToEye*p; }`;
const LIT = `uniform vec4 u_sh; uniform float u_day; uniform vec3 u_sunC; uniform vec3 u_amb; uniform vec3 u_haze;
uniform vec4 u_far; uniform vec3 u_fard; vec3 farIsik(vec3 p){ if(u_far.w<.01) return vec3(0.); vec3 q=p-u_far.xyz; float d=length(q); return vec3(1.,.95,.84)*u_far.w*smoothstep(.90,.985,dot(q/d,u_fard))*min(.8,1900./(d*d+300.)); }
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
// Gölge haritası rengi topluca karartır; güneş almayan yüzler iki kez kararmasın diye telafi
float gz(float l,float z){ if(u_sh.x<.5) return 1.; float f=1.-clamp((z-u_sh.z*.8)/(u_sh.z*.2),0.,1.); return 1./mix(1.,mix(u_sh.y,1.,clamp(l*10.,0.,1.)),f); }`;
// st.y>-50 duvar (st.x açıklık, st.y metre, renk.a cephe tipi) | -100: st.x 0 genel,1 kiremit,2 düz dam,4 taş | -200: simge yapı | -300 kırmızı ışık | -400 köpük
export const FS = `uniform sampler2D u_noise; uniform sampler2D u_cep; uniform sampler2D u_mas; uniform sampler2D u_kir; uniform sampler2D u_tas; uniform sampler2D u_ince; uniform sampler2D u_genis; uniform mat3 u_r; uniform vec2 u_xy; uniform float u_z; uniform float u_t; in vec3 v_normalEC; in vec2 v_st; in vec4 v_c; in vec3 v_positionEC;
${LIT}
vec3 tas(vec3 c,vec3 N,vec3 P,float sc){ vec2 q=abs(N.z)>.75?P.xy:vec2(dot(P.xy,normalize(vec2(-N.y,N.x)+1e-5)),P.z); vec3 t=texture(u_tas,q/sc).rgb, a=textureLod(u_tas,q,8.).rgb; float m=texture(u_noise,q/37.).g; return c*mix(vec3(1.),t/a,.85)*(.80+.40*m); }
void main(){ vec3 n=normalize(v_normalEC); float d=length(v_positionEC); vec3 V=-v_positionEC/d; if(dot(n,V)<0.) n=-n; vec3 c=v_c.rgb,em=vec3(0.); float nite=1.-smoothstep(.1,.55,u_day),cam=0.,spec=0.,F0=.06,dal=0.; vec3 N=normalize(u_r*n),P=vec3(u_xy,u_z)+u_r*v_positionEC; float ao=1.;
 if(v_st.y>-50.){ float a=floor(v_c.a*255.+.5),tp=floor(a/16.),zg=a-tp*16.,tip=h(floor(v_c.rg*60.+.37)+floor(v_c.b*50.+.37)); vec2 g=vec2(v_st.x,v_st.y/3.); vec2 dx=dFdx(g)*.25,dy=dFdy(g)*.25,id=floor(g); vec2 uv=vec2(fract(g.x*.25+floor(tip*4.)*.25),fract(g.y*.25+floor(tip*16.)*.25)); float cell=tp;
  if(id.y<.5&&zg>.5){ cell=zg<1.5?14.:15.; uv=vec2(fract(g.x*.25),(clamp(g.y,0.,.999)+floor(h(vec2(floor(g.x*.25),tip*37.))*4.))*.25); }
  float lod=max(log2(max(length(dx),length(dy))*512.),0.); float k=min(1.,exp2(5.5-lod)); float e=.5*exp2(min(lod,5.5))/512.; uv=clamp(uv,e,1.-e); vec2 q=(vec2(mod(cell,4.),3.-floor(cell/4.))+uv)*.25;
  bool uz=d>1300.; vec3 t; float m; if(uz){ float lo=min(lod,5.5); t=textureLod(u_cep,q,lo).rgb; m=textureLod(u_mas,q,lo).r; } else { t=textureGrad(u_cep,q,dx*.25*k,dy*.25*k).rgb; m=textureGrad(u_mas,q,dx*.25*k,dy*.25*k).r; } float w=smoothstep(.56,.94,m),gl=1.-smoothstep(.06,.34,m);
  float yas=.5,kir=.5; if(!uz){ yas=texture(u_genis,vec2(v_st.x*3.2+tip*90.,v_st.y)/38.).b; kir=texture(u_genis,vec2(v_st.x*3.2+tip*31.,v_st.y*.22)/17.).g; } vec3 wc=v_c.rgb*(.86+.28*yas)*(.90+.20*kir); if(v_st.y<0.){ w=1.; gl=0.; t=vec3(.72); }
  c=mix(t,t*wc*1.10,w); bool ay=tp>8.5&&tp<10.5; if(ay){ vec3 gc=mix(vec3(.13,.20,.27),vec3(.10,.12,.15),step(9.5,tp)); c=mix(c,gc,.62)*(.97+.06*h(id+tip)); gl=max(gl,.55); F0=.42; dal=.10+(yas-.5)*.24+(h(id+tip)-.5)*.02+.10*smoothstep(0.,120.,v_st.y); } else c=mix(c,c*(.75+.5*h(id+tip)),gl*.8); cam=gl; float lit=step(ay?.74:.60,h(id+floor(tip*97.)))*(ay?.75:1.); if(zg>.5&&zg<1.5&&id.y<.5) lit=step(.35,h(vec2(id.x,tip*50.))); float ic=1.-smoothstep(.25,.5,m); vec3 lc=mix(vec3(1.,.70,.36),vec3(.92,.95,1.),step(.78,h(id+41.))); em=lc*(.30+t*1.6)*ic*lit*nite*.80;
  float y=max(v_st.y,0.); ao=mix(.58,1.,smoothstep(0.,6.,y)); em+=c*vec3(1.,.66,.34)*exp(-y/7.5)*nite*(.55+.6*tip); }
 else if(v_st.y>-150.){ em=c*vec3(1.,.70,.42)*nite*.05; float nz=max(N.z,.25);
  if(d>2600.) c*=.92;
  else if(v_st.x>3.5) c=tas(c,N,P,5.);
  else if(v_st.x>1.5){ float s=texture(u_genis,P.xy/31.).b,i=texture(u_ince,P.xy/5.).b,l=texture(u_noise,P.xy/83.).g; c*=(.62+.76*s)*(.72+.56*i)*(.80+.4*l); }
  else if(v_st.x>.5){ vec2 a=normalize(N.xy+1e-5); vec2 q=vec2(dot(P.xy,vec2(-a.y,a.x)),-dot(P.xy,a)/nz)/3.4; vec3 t=texture(u_kir,q).rgb,m=textureLod(u_kir,q,8.).rgb; float es=texture(u_genis,P.xy/29.).r; c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.02,.98,.90),.12+.38*smoothstep(.45,.8,es)); c*=mix(vec3(1.),t/m,.85)*(.58+.5*texture(u_noise,P.xy/47.).g); }
 }
 #ifdef IZ
 if(v_st.y<-350.){ float w=texture(u_noise,P.xy/70.).g*.6+texture(u_noise,P.xy/19.+u_t*.02).g*.4; if(w<1.-v_c.a*.72) discard; n=normalize(czm_normal*vec3(0.,0.,1.)); N=vec3(0.,0.,1.); c=vec3(.86,.90,.92); } else
 #endif
 if(v_st.y<-250.) em=vec3(.95,.20,.16)*nite*.95;
 else if(v_st.y<-150.){ em=c*vec3(1.,.74,.44)*nite*.85*(.62-.30*N.z);
  if(c.b>c.r){ float r=fract(atan(N.y,N.x)/6.2832*56.); float s=smoothstep(.0,.09,r)*smoothstep(1.,.91,r); float f=1.-smoothstep(250.,900.,d); c*=mix(1.,.72+.28*s,f*step(.12,N.z)*step(N.z,.97)); c*=.74+.52*texture(u_genis,vec2(atan(N.y,N.x)*9.,P.z)/19.).g; spec=.35; }
  else { c=tas(c,N,P,4.2); if(v_st.x>.5){ vec2 f=fract(vec2(v_st.x-1.,-200.-v_st.y)); vec2 q=vec2(abs(f.x-.5),f.y); float aa=clamp(fwidth(v_st.x)*1.5,.012,.5); float sd=max(q.x-.17,.22-q.y); sd=max(sd,q.y>.58?length(vec2(q.x,(q.y-.58)*1.1))-.17:-1.); float w=1.-smoothstep(-aa,aa,sd),fr=1.-smoothstep(-aa,aa,sd-.05); c=mix(c,c*1.22,(fr-w)*.8); float iz=max(step(.44,abs(fract(q.x*18.)-.5)),step(.42,abs(fract(q.y*14.)-.5))); c=mix(c,mix(vec3(.07,.08,.10),c*.7,iz*.5*(1.-smoothstep(.02,.06,aa))),w); cam=w*.6; em=mix(em,vec3(1.,.72,.38)*nite*.75,w*.8); } } }
 vec3 L=czm_lightDirectionEC; float l=max(dot(n,L),0.),sky=.5+.5*N.z; if(v_st.y>-150.&&v_st.y<-50.&&v_st.x<.5) c*=.94+.12*texture(u_noise,P.xy/9.+P.z/7.).g;
 vec3 o=c*(u_sunC*l*.86+u_amb*(.34+.66*sky)*ao+u_sunC*.07*(1.-sky)); if(cam>0.){ float F=F0+(.76-F0)*pow(1.-max(dot(n,V),0.),4.); vec3 R=reflect(-V,n); float rz=(u_r*R).z; o=mix(o,mix(u_haze*.38,u_haze*(F0>.1?vec3(.72,.88,1.04):vec3(1.02)),smoothstep(-.12,.18,rz+dal)),F*cam); o+=u_sunC*pow(max(dot(R,L),0.),140.)*cam*2.; } if(spec>0.) o+=u_sunC*pow(max(dot(reflect(-V,n),L),0.),18.)*spec*.5;
 out_FragColor=vec4(o*gz(l,-v_positionEC.z)+em+c*farIsik(v_positionEC)*(.25+.75*max(dot(n,V),0.)),1.); }`;
// Ağaç: kameraya dönen tek yaprak görseli. normal=(boy, tür, rastgele) st=(köşe)
export const TVS = `in vec3 position3DHigh; in vec3 position3DLow; in vec3 normal; in vec2 st; in float batchId; out vec2 v_u; out vec2 v_q; out vec3 v_positionEC; out vec3 v_r; out vec3 v_s; out vec2 v_k;
void main(){ vec4 p=czm_computePosition(); vec4 e=czm_modelViewRelativeToEye*p; vec3 up=normalize(czm_normal*vec3(0.,0.,1.)),V=czm_projection[3][3]>.5?vec3(0.,0.,1.):normalize(-e.xyz); float H=normal.x,ty=normal.y,rn=normal.z; vec3 r=cross(up,V); float rl=length(r); r=rl<.02?vec3(1.,0.,0.):r/rl; vec3 ub=cross(V,r); float t=smoothstep(.45,.95,dot(V,up)); vec3 uq=normalize(mix(up,ub,t)); float mir=rn>.5?1.:-1.;
 float y0=t*(ty>.5&&ty<1.5?.2:.36); float y=mix(y0,1.,st.y); vec3 c=e.xyz+up*H*.62; e.xyz=c+r*(st.x-.5)*H+uq*(y-mix(.62,(1.+y0)*.5,t))*H; v_u=vec2((ty+.004+(mir>0.?st.x:1.-st.x)*.992)*.25,y); v_q=vec2(st.x*2.-1.,(y-.6)*2.4); v_positionEC=e.xyz; v_r=r; v_s=uq; v_k=vec2(rn,t); gl_Position=czm_projection*e; }`;
export const TFS = `uniform sampler2D u_ag; uniform sampler2D u_aga; in vec2 v_u; in vec2 v_q; in vec3 v_positionEC; in vec3 v_r; in vec3 v_s; in vec2 v_k;
${LIT}
void main(){ float lod=log2(max(length(dFdx(v_u)*vec2(2048.,512.)),length(dFdy(v_u)*vec2(2048.,512.)))+1e-4); float a=texture(u_aga,v_u).r*(1.+max(lod,0.)*.10); if(a<.42) discard; vec3 c=texture(u_ag,v_u).rgb; float rn=v_k.x; c*=mix(vec3(.62,.70,.66),vec3(.98,.88,.78),fract(rn*7.))*(.80+.30*fract(rn*31.)); vec3 V=-normalize(v_positionEC),n=normalize(v_r*v_q.x*.9+v_s*v_q.y*.9+V*.55),L=czm_lightDirectionEC; float l=dot(n,L)*.5+.5; l=l*l; float bk=pow(max(dot(-V,L),0.),3.)*.35; vec3 up=normalize(czm_viewRotation*normalize(czm_viewerPositionWC)); float s=.5+.5*dot(n,up);
 out_FragColor=vec4(c*(u_sunC*(l*1.05+bk)+u_amb*(.35+.75*s)+farIsik(v_positionEC)*.8),1.); }`;
// Pist: ölçüler metre. st=(eksenden sağa, a başından uzaklık)
export const RFS = `uniform sampler2D u_ince; uniform sampler2D u_genis; uniform sampler2D u_noise; uniform sampler2D u_num; uniform vec2 u_dim; uniform mat3 u_r; in vec3 v_normalEC; in vec2 v_st; in vec4 v_c; in vec3 v_positionEC;
${LIT}
float kut(vec2 p,vec2 a,vec2 b,vec2 w){ vec2 lo=smoothstep(a-w,a+w,p),hi=1.-smoothstep(b-w,b+w,p); return lo.x*lo.y*hi.x*hi.y; }
void main(){ vec2 p=v_st,w=max(fwidth(p)*.6,vec2(.015)); float L=u_dim.y,W=u_dim.x,ax=abs(p.x),nite=1.-smoothstep(.1,.55,u_day); float s=min(p.y,L-p.y); bool son=p.y>L*.5; vec2 q=vec2(son?-p.x:p.x,s);
 float i1=texture(u_ince,p/3.7).b-.5,i2=texture(u_ince,p.yx/11.3).b-.5,g1=texture(u_genis,p/23.).b-.5,g2=texture(u_noise,p/vec2(61.,190.)).g-.5,g3=texture(u_noise,p/vec2(9.,420.)).g-.5; float near=1.-smoothstep(150.,900.,length(v_positionEC));
 vec3 c=vec3(.300,.290,.272)*(1.+i1*.75*near+i2*.55*near+g1*.75+g2*.45+g3*.30);
 float dk=abs(fract(p.x/7.5+.5)-.5)*7.5; c*=1.-.28*(1.-smoothstep(.02+w.x,.09+w.x,dk))*near; float dy=abs(fract(p.y/62.+.5)-.5)*62.; c*=1.-.22*(1.-smoothstep(.03,.12+w.y,dy))*near; // derzler
 float ym=step(.93,h(floor(vec2(p.x/7.5+.5,p.y/31.)))); c*=1.-.24*ym;
 float iz=smoothstep(70.,260.,s)*(1.-smoothstep(620.,1100.,s))*(exp(-pow((ax-3.2)/2.6,2.))+.5*exp(-pow(ax/6.5,2.)))*(.55+.9*texture(u_noise,vec2(p.x/3.3,p.y/520.)).g); c=mix(c,vec3(.075,.075,.08),clamp(iz*.82,0.,.88));
 c=mix(c,vec3(.20,.24,.14),smoothstep(.0,1.,(ax-(W*.5-1.2))/1.2)*.25);
 float m=kut(vec2(ax,p.y),vec2(W*.5-2.4,0.),vec2(W*.5-1.5,L),w);
 if(s>105.) m=max(m,(1.-smoothstep(.45-w.x,.45+w.x,ax))*kut(vec2(0.,mod(p.y,60.)),vec2(-1.,12.),vec2(1.,48.),vec2(1.,w.y)));
 float nb=floor((W*.5-3.)/3.6); float bx=(ax-1.8)/3.6; if(bx>0.&&bx<nb) m=max(m,kut(vec2(fract(bx)*3.6,s),vec2(.9,6.),vec2(2.7,36.),w));
 m=max(m,kut(vec2(ax,s),vec2(6.,400.),vec2(14.,445.),w)); for(float i=1.;i<4.;i++){ m=max(m,kut(vec2(ax,s),vec2(9.,i*150.),vec2(9.+(4.-i)*3.-1.2,i*150.+22.5),w)*step(.5,abs(i*150.-450.)>1.?1.:0.)*smoothstep(.0,.05,abs(fract((ax-9.)/3.)-.9)+.35)); }
 vec2 nq=vec2(q.x/18.+.5,(s-48.)/30.); if(nq.x>0.&&nq.x<1.&&nq.y>0.&&nq.y<1.) m=max(m,texture(u_num,vec2(nq.x*.5+(son?.5:0.),nq.y)).r);
 float asin_=smoothstep(.18,.60,texture(u_genis,p/6.1).b*.55+texture(u_ince,p/2.3).b*.45); c=mix(c,vec3(.80,.80,.77)*(1.+i1*.3),m*mix(.70,1.,asin_)*(1.-iz*.45));
 vec3 n=normalize(v_normalEC),V=-normalize(v_positionEC),LD=czm_lightDirectionEC; float l=max(dot(n,LD),0.); vec3 o=c*(u_sunC*l*.86+u_amb); vec3 R=reflect(-V,n); float F=pow(1.-max(dot(n,V),0.),5.); o=mix(o,u_haze,F*.22); o+=u_sunC*pow(max(dot(R,LD),0.),14.)*.07; o+=c*vec3(1.,.9,.7)*nite*exp(-abs(ax-W*.5)/6.)*.5*exp(v_positionEC.z/1800.); out_FragColor=vec4(o*gz(l,-v_positionEC.z)+c*farIsik(v_positionEC)*2.4,1.); }`;
// Uydu renginin üstüne fotoğraf ayrıntısı; uzak deniz
export const GLOBE = 'vec4 g_col;' + WATER + `vec3 farIsik(vec3 p){ if(lamba.w<.01) return vec3(0.); vec3 q=p-lamba.xyz; float d=length(q); return vec3(1.,.95,.84)*lamba.w*smoothstep(.90,.985,dot(q/d,lambad))*min(.8,1900./(d*d+300.)); }` + `czm_material czm_getMaterial(czm_materialInput m){ czm_material o=czm_getDefaultMaterial(m); vec3 e=rr*(-m.positionToEyeEC); float d=length(e); vec2 xy=uxy.xy+e.xy;
 if(m.height<.04){ o.diffuse=deniz(nz,xy,-e/d,d,par.x,par.y,sun,sunC,haze,zen,par.z); o.alpha=smoothstep(3200.,4800.,d); if(par.z<.4) o.diffuse*=2.2; }
 else { vec3 c=g_col.rgb; float br=dot(c,vec3(.3,.59,.11)),mx=max(c.r,max(c.g,c.b)),sat=(mx-min(c.r,min(c.g,c.b)))/max(mx,.02); float ye=smoothstep(-.02,.10,(c.g-c.r)/max(mx,.02)),gri=1.-smoothstep(.05,.13,sat); mat2 R=mat2(.8,.6,-.6,.8); vec2 a=xy,b=R*xy;
  vec3 k1=texture(ince,a/4.6).rgb-.5,k2=texture(ince,b/19.).rgb-.5,k3=texture(genis,a/67.).rgb-.5,k4=texture(genis,b/330.).rgb-.5; float f1=1.-smoothstep(120.,520.,d),f2=1.-smoothstep(500.,2200.,d),f3=1.-smoothstep(2500.,9000.,d); vec3 w=vec3(ye,1.-ye,0.)*(1.-gri)+vec3(0.,.12,.88)*gri;
  vec3 kt=k1*1.25*f1+k2*.95*f2+k3*1.05*f3+k4*.75*f3; float t=dot(kt,w); float g=.45+.55*(1.-gri);
  c=mix(vec3(br),c,1.12); c*=max(.25,1.+t*mix(1.,.72,gri)); float ot=k3.r*f3*(1.-gri); c*=mix(vec3(1.),ot>0.?vec3(1.10,1.02,.80):vec3(.80,.98,.78),min(.55,abs(ot)*2.2)); if(m.height>par.w-500.){ float kr=smoothstep(-320.,420.,m.height-par.w+k4.g*1500.*f3+k3.g*500.*f3+(br-.32)*900.); c=mix(c,vec3(.84,.88,.94)*(.86+.14*clamp(br*2.,0.,1.)+t*.10),kr*.94); } o.diffuse=c*(1.+farIsik(-m.positionToEyeEC)*26.); o.alpha=1.; }
 return o; }`;
// Ağaç gölgesi yaprak biçiminde olsun: kesikli malzemede gölge geçişi de ana gölgelendiriciyi çalıştırır
{ const M = C.ShadowMapShader; if (M?.hasClippingForShadowCast) { const f = M.hasClippingForShadowCast; M.hasClippingForShadowCast = s => f(s) || s.sources.some(t => t.includes('u_aga')); } }
export function patchGlobe(globe) { const S = globe._surfaceShaderSet.baseFragmentShaderSource.sources, i = S.findIndex(s => s.includes('czm_getMaterial(materialInput)')); if (i < 0) return console.warn('zemin gölgelendiricisi beklenenden farklı'); S[i] = S[i].replace(/czm_material material\s*=\s*czm_getMaterial\(materialInput\)/, 'g_col=color; czm_material material=czm_getMaterial(materialInput)'); }
const img = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('doku yüklenemedi: ' + u)); i.src = './tex/' + u; });
let imgs; export async function textures(context, aniso) { const N = ['cephe', 'maske', 'kiremit', 'tas', 'ince', 'genis', 'agac', 'agac_a'], I = await (imgs ??= Promise.all(N.map(n => img(n + '.jpg'))).catch(e => { imgs = undefined; throw e; })), o = {}, an = Math.min(aniso, C.ContextLimits.maximumTextureFilterAnisotropy || 1);
  N.forEach((n, i) => { const t = new C.Texture({ context, source: I[i], pixelFormat: n === 'maske' || n === 'agac_a' ? C.PixelFormat.LUMINANCE : C.PixelFormat.RGB }); t.generateMipmap(); const w = /cephe|maske|agac/.test(n) ? C.TextureWrap.CLAMP_TO_EDGE : C.TextureWrap.REPEAT; t.sampler = new C.Sampler({ wrapS: w, wrapT: w, minificationFilter: C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR, magnificationFilter: C.TextureMagnificationFilter.LINEAR, maximumAnisotropy: an }); o[n] = t; }); return o; }
