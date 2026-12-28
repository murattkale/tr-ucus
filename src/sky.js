// Hacimsel bulut, yükseklikle azalan sis, bulut gölgesi, yağmur: iki aşamalı son işleme
import { noiseTexture } from './gl.js';
const C = window.Cesium, phone = matchMedia('(pointer:coarse)').matches;
const COMMON = `uniform sampler2D depthTexture; uniform sampler2D colorTexture; in vec2 v_textureCoordinates;
uniform sampler2D u_noise; uniform mat3 u_r; uniform vec2 u_tan; uniform vec3 u_cam; uniform vec4 u_lay; uniform vec3 u_sun; uniform vec3 u_sunC; uniform vec3 u_amb; uniform vec3 u_haze; uniform vec2 u_fog; uniform float u_g; uniform float u_day;
float mesafe(vec2 uv){ float z=texture(depthTexture,uv).r; if(z>=1.) return 1e6;
#ifdef LOG_DEPTH
 return exp2(z*czm_log2FarDepthFromNearPlusOne)-1.+czm_currentFrustum.x;
#else
 float n=czm_currentFrustum.x,f=czm_currentFrustum.y; return n*f/(f-z*(f-n));
#endif
}
vec3 isin(vec2 uv,out float k){ vec3 e=vec3((uv*2.-1.)*u_tan,-1.); k=length(e); return normalize(u_r*e); }
float sis(float h,float dz,float t){ float H=u_fog.y; float a=dz*t/H; float e=abs(a)<1e-3?1.:(1.-exp(-clamp(a,-20.,20.)))/a; return 1.-exp(-u_fog.x*exp(-max(h-u_g,0.)/H)*e*t); }
vec3 sisRenk(vec3 d){ float s=max(dot(d,u_sun),0.); return u_haze+u_sunC*(pow(s,8.)*.10+pow(s,60.)*.12); }
`;
const CLOUD = COMMON + `uniform float u_steps; uniform float u_flash;
float yog(vec3 p,float lod){ float h=(p.z-u_lay.x)/(u_lay.y-u_lay.x); if(h<0.||h>1.) return 0.; float c=u_lay.z; p.xy+=vec2(sin(p.z/83.+p.y/410.)+.6*sin(p.z/37.+p.x/190.),sin(p.z/97.+p.x/370.)+.6*sin(p.z/41.+p.y/170.))*70.; float n=textureLod(u_noise,p.xy/24576.,lod).r;
 float st=smoothstep(.75,.98,c); float d=n-(1.-c)-mix(.42,.10,st)*h*h*c; if(d<-.02) return 0.;
 float z=p.z/220.,zi=floor(z); vec2 q=p.xy/3072.; float e=mix(textureLod(u_noise,q+zi*vec2(.37,.17),lod*.5).g,textureLod(u_noise,q+(zi+1.)*vec2(.37,.17),lod*.5).g,smoothstep(0.,1.,z-zi));
 d-=(1.-e)*mix(.13,.05,st)*(.35+h); return clamp(d*9.,0.,1.)*smoothstep(0.,.10,h)*smoothstep(1.,.82,h); }
void main(){ vec2 uv=v_textureCoordinates; float k; vec3 d=isin(uv,k); float D=mesafe(uv)*k; if(D<60.) D=1e6; out_FragColor=vec4(0.,0.,0.,1.); if(u_lay.z<.02) return;
 float a=(u_lay.x-u_cam.z)/d.z,b=(u_lay.y-u_cam.z)/d.z; float t0=max(min(a,b),0.),t1=min(max(a,b),D); bool ic=u_cam.z>u_lay.x&&u_cam.z<u_lay.y; if(ic) t0=0.; else if(max(a,b)<0.) return; t1=min(t1,t0+(ic?9000.:14000.)); if(t0>48000.||t1<=t0) return;
 float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), T=1.; vec3 col=vec3(0.); float tm=0.,wm=0.; float ph=max(dot(d,u_sun),0.), faz=.75+.9*pow(ph,6.)+1.6*pow(ph,40.);
 float cs=max((t1-t0)/(u_steps*.62),70.), t=t0+cs*jit*.6; bool in_=false;
 for(float i=0.;i<48.;i++){ if(i>=u_steps||T<.03||t>t1) break; float lod=clamp(log2(t/7000.),0.,3.); vec3 p=u_cam+d*t; float s=yog(p,lod);
  if(s<.004){ in_=false; t+=cs; continue; }
  if(!in_){ in_=true; float lo=max(t-cs,t0),hi=t; for(int q=0;q<4;q++){ float m=.5*(lo+hi); if(yog(u_cam+d*m,lod)>.004) hi=m; else lo=m; } t=hi+20.*jit; p=u_cam+d*t; s=max(yog(p,lod),.02); }
  float dt=max(45.,t*.010), h=(p.z-u_lay.x)/(u_lay.y-u_lay.x), st=smoothstep(.75,.98,u_lay.z); float g=yog(p+u_sun*90.,lod+1.)+yog(p+u_sun*260.,lod+1.)*1.6; float isik=exp(-g*1.5)*.90+.10; float ao=mix(mix(.50,.80,st),1.,smoothstep(0.,.8,h));
  vec3 c=u_amb*ao+u_sunC*isik*faz*.62+vec3(.7,.75,1.)*u_flash*(.4+h); if(st>.5) c*=.90+.22*(textureLod(u_noise,p.xy/9000.,lod).g-.5)*2.; float al=1.-exp(-s*u_lay.w*dt); col+=T*al*c; tm+=T*al*t; wm+=T*al; T*=1.-al; t+=dt; }
 if(wm>.001){ tm/=wm; float f=sis(u_cam.z,d.z,tm); f=max(f,smoothstep(22000.,46000.,tm)); col=mix(col,sisRenk(d)*(1.-T),f); if(t0>24000.){ float q=1.-smoothstep(30000.,48000.,t0); col*=q; T=mix(1.,T,q); } }
 float ort=1.-T; if(ort>.002){ vec3 u=col/ort; u=mix(u,.62+.38*(1.-exp(-(u-.62)/.55)),step(.62,u)); col=u*ort; } out_FragColor=vec4(col,T); }`;
const COMP = COMMON + `uniform sampler2D u_cloud; uniform vec2 u_hi; uniform float u_rain; uniform float u_snow; uniform float u_t; uniform float u_ck; uniform float u_flash; uniform float u_spd; uniform float u_seh;
float hh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float yagis(vec2 uv,float ar){ vec2 p=(uv-vec2(.5,.52))*vec2(ar,1.); float r=length(p),a=atan(p.y,p.x),s=0.; for(float i=0.;i<3.;i++){ float n=90.+i*70.; float id=floor(a/6.2832*n); float h=hh(vec2(id,i)); float v=fract(log(r+.03)*(.55+.25*i)-u_t*(1.1+h*.9+u_spd*.012)+h*9.); float w=abs(fract(a/6.2832*n)-.5); s+=smoothstep(.16,.0,w)*smoothstep(.86-.05*u_rain,.98,v)*smoothstep(.03,.35,r)*(.5+.5*h); } return s; }
void main(){ vec2 uv=v_textureCoordinates; float k; vec3 d=isin(uv,k); float z=mesafe(uv); vec2 su=uv; float ar=u_tan.x/u_tan.y;
 if(u_ck>.5&&u_rain>.05&&z>3.&&u_snow<.5){ for(float i=0.;i<2.;i++){ vec2 g=uv*vec2(ar,1.)*(9.+i*9.); vec2 id=floor(g); float h=hh(id+i*7.),l=fract(u_t*(.10+.12*h)+h*7.); vec2 c=vec2(.25+.5*hh(id+3.),.25+.5*hh(id+5.))+normalize(uv-.5)*l*.22; vec2 q=fract(g)-c; float on=step(h,min(.55,.22+.08*u_rain)); float R=max((.05+.09*hh(id+9.))*(1.-l*l),.004); float m=(1.-smoothstep(R*.55,R,length(q)))*on; su-=q*m*.16; } }
 vec4 src=texture(colorTexture,su); if(su!=uv){ d=isin(su,k); z=mesafe(su); if(z<3.){ su=uv; src=texture(colorTexture,uv); d=isin(uv,k); z=mesafe(uv);} }
 vec3 c=src.rgb; float t=z*k; bool gok=z>9e5; vec2 px=1./vec2(textureSize(u_cloud,0)); vec4 cl=vec4(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) cl+=texture(u_cloud,su+px*1.3*vec2(i,j))*(i==0?2.:1.)*(j==0?2.:1.)/16.;
 if(!gok&&z>3.&&u_sun.z>.05){ vec3 p=u_cam+d*t; if(p.z<u_lay.x){ vec2 q=p.xy+u_sun.xy/u_sun.z*(u_lay.x+60.-p.z); float s=smoothstep(-.01,.10,texture(u_noise,q/24576.).r-(1.-u_lay.z)); c*=1.-.42*s*step(.03,u_lay.z)*(1.-smoothstep(.75,.97,u_lay.z))*u_day; } }
 if(z>40.){
  if(gok&&d.z>.01){ vec2 q=u_cam.xy+d.xy/d.z*max(9000.-u_cam.z,100.); float f=smoothstep(.02,.16,d.z); float n=texture(u_noise,q/vec2(98304.,49152.)).r*.6+texture(u_noise,q.yx/vec2(24576.,12288.)).g*.4; float a=smoothstep(.95-u_hi.y*.8,1.15-u_hi.y*.35,n+.08)*f*.62; c=mix(c,u_amb*.55+u_sunC*.55*(1.+pow(max(dot(d,u_sun),0.),12.)),a*min(1.,u_hi.y*3.));
   if(u_cam.z<3600.){ q=u_cam.xy+d.xy/d.z*(3600.-u_cam.z); n=texture(u_noise,q/49152.).r*.62+texture(u_noise,q/6144.).g*.38; a=smoothstep(.02,.26,n-(1.-u_hi.x*1.05))*smoothstep(.02,.14,d.z)*.9; c=mix(c,u_amb*.72+u_sunC*mix(.42,.12,u_hi.x),a); } }
  float f=gok?sis(u_cam.z,max(d.z,0.0),90000.):sis(u_cam.z,d.z,t); c=mix(c,sisRenk(d),clamp(f,0.,1.)); if(u_seh>.01) c+=vec3(.150,.088,.042)*u_seh*exp(-abs(d.z)*11.)*(gok?1.:smoothstep(3000.,20000.,t)); c=c*cl.a+cl.rgb; }
 if(z>3.||u_ck<.5){ if(u_rain>.05){ float s=u_snow>.5?0.:yagis(uv,ar)*min(1.,.25+u_rain*.12); c=mix(c,(u_amb+.12)*1.1,clamp(s*.27,0.,.4)); }
  if(u_snow>.5){ float s=0.; for(float i=1.;i<4.;i++){ vec2 g=(uv-.5)*vec2(ar,1.)*(6.+i*7.)/(.6+fract(u_t*.6+i*.33)); vec2 id=floor(g); vec2 q=fract(g)-vec2(hh(id),hh(id+4.)); s+=smoothstep(.10,.02,length(q))*step(hh(id+8.),.5)*sin(3.14*fract(u_t*.6+i*.33)); } c=mix(c,u_amb*1.15+.05,clamp(s,0.,.8)); } }
 if(u_sun.z>-.02&&u_day>.02){ vec3 e=transpose(u_r)*u_sun; if(e.z<-.15){ vec2 g=.5+.5*e.xy/(-e.z)/u_tan; float ac=1.; if(all(greaterThan(g,vec2(0.)))&&all(lessThan(g,vec2(1.)))) ac=step(9e5,mesafe(g))*texture(u_cloud,g).a; ac*=1.-smoothstep(.0,.30,max(abs(g.x-.5),abs(g.y-.5))-.5); float q=max(dot(d,u_sun),0.); c=c+u_sunC*ac*(1.-u_hi.x*.7)*(1.-u_lay.z*.6)*(pow(q,14.)*.07+pow(q,120.)*.13+(z>3.?pow(q,1400.)*.5:0.))*(1.-c*.6); } }
 c+=vec3(.5,.55,.75)*u_flash*(gok?.6:.25); out_FragColor=vec4(c,1.); }`;
export class Sky {
  constructor(viewer, lite) { this.v = viewer; const s = viewer.scene; this.noise = noiseTexture(s.context); this.lite = lite; this.steps = lite ? 24 : 40; this.flash = 0; this.t = 0; this.spd = 0; this.ck = false; this.drift = [0, 0]; this.sunL = new C.Cartesian3(0, 0, 1);
    this.r = new C.Matrix3(); this.tan = new C.Cartesian2(1, 1); this.cam = new C.Cartesian3(); this.lay = new C.Cartesian4(1000, 1600, 0, .02); this.sunC = new C.Cartesian3(); this.amb = new C.Cartesian3(.6, .7, .8); this.haze = new C.Cartesian3(.7, .78, .86); this.zen = new C.Cartesian3(.2, .4, .7); this.fog = new C.Cartesian2(1e-4, 1500); this.hi = new C.Cartesian2(); this.wx = null; this.day = 1; this.sehir = 0; this.world = [0, 0];
    const u = { u_noise: () => this.noise, u_r: () => this.r, u_tan: () => this.tan, u_cam: () => this.cam, u_lay: () => this.lay, u_sun: () => this.sunL, u_sunC: () => this.sunC, u_amb: () => this.amb, u_haze: () => this.haze, u_fog: () => this.fog, u_g: () => this.ground ?? 0, u_day: () => this.day, u_seh: () => this.sehir * (1 - this.day) };
    const cloud = new C.PostProcessStage({ name: 'tr_bulut', fragmentShader: CLOUD, textureScale: lite ? .3 : phone ? .36 : .45, uniforms: { ...u, u_steps: () => this.steps, u_flash: () => this.flash }, sampleMode: C.PostProcessStageSampleMode.LINEAR });
    const comp = new C.PostProcessStage({ name: 'tr_hava', fragmentShader: COMP, uniforms: { ...u, u_cloud: 'tr_bulut', u_hi: () => this.hi, u_rain: () => this.wx?.rain ?? 0, u_snow: () => this.wx?.snow ? 1 : 0, u_t: () => this.t, u_ck: () => this.ck ? 1 : 0, u_flash: () => this.flash, u_spd: () => this.spd } });
    this.stage = s.postProcessStages.add(new C.PostProcessStageComposite({ name: 'tr_gokyuzu', stages: [cloud, comp], inputPreviousStageTexture: false })); }
  // w: hava, sun: {el (derece)}, renkler gün ışığına göre
  set(w, day, el) { this.wx = w; this.day = day; const ov = Math.max(Math.min(1, Math.max(0, (w.low - .55) / .4)), .75 * Math.min(1, Math.max(0, (w.mid - .5) / .45))); this.ov = ov; const warm = Math.min(1, Math.max(0, (14 - el) / 14)), up = Math.min(1, Math.max(0, (el + 2) / 7)), S = up * (1 - ov * .93), dk = 1 - ov * (w.storm ? .50 : w.rain > 1 ? .30 : .12), set3 = (o, a) => { o.x = a[0]; o.y = a[1]; o.z = a[2]; };
    set3(this.sunC, [1.15 * S, (1.08 - .42 * warm) * S, (1 - .70 * warm) * S]); const n = [.034, .040, .062], gray = [.78, .82, .87], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const glow = [.075, .052, .032].map(v => v * (1 - day)); // şehir ışığının buluta vurması
    set3(this.amb, mix(n, mix([.52, .62, .78], gray, ov).map(v => v * dk), day).map((v, i) => v + glow[i])); let hz = mix([.74, .82, .90], gray, ov).map(v => v * dk); if (warm > 0 && ov < .9) hz = mix(hz, [.93, .66, .46], warm * .75 * (1 - ov)); set3(this.haze, mix([.030, .034, .052], hz, day).map((v, i) => v + glow[i] * .6)); set3(this.zen, mix([.008, .012, .03], mix([.17, .36, .66], gray.map(v => v * dk * .92), ov), day));
    this.lay.x = w.base; this.lay.y = w.top; this.lay.z = w.low; this.lay.w = w.low > .85 ? .022 : .030; this.hi.x = w.mid; this.hi.y = w.high; this.fog.x = 3.0 / w.vis; this.fog.y = w.fogH ?? (w.vis < 9000 ? 900 : 1500); this.light = 1 - ov * .35; }
  update(lat, lon, dt) { const c = this.v.scene.camera, o = this.origin ??= [lat, lon]; this.t = (this.t + dt) % 3600; const K = 111320 * Math.cos(o[0] * Math.PI / 180), P = 98304 * 4, w = this.wx, cc = c.positionCartographic; const wv = (w?.wind ?? 0) * .51444 * 1.5, a = ((w?.dir ?? 0) + 180) * Math.PI / 180; this.drift[0] -= Math.sin(a) * wv * dt; this.drift[1] -= Math.cos(a) * wv * dt; const md = v => ((v % P) + P) % P;
    this.world = [(cc.longitude * 57.29577951 - o[1]) * K, (cc.latitude * 57.29577951 - o[0]) * 111190]; this.cam.x = md(this.world[0] + this.drift[0]); this.cam.y = md(this.world[1] + this.drift[1]); this.cam.z = cc.height - (this.geoid ?? 0);
    const E = this.M ??= new C.Matrix4(); C.Transforms.eastNorthUpToFixedFrame(c.positionWC, undefined, E); const R = C.Matrix4.getMatrix3(E, this.R ??= new C.Matrix3()), T = C.Matrix3.transpose(R, this.T ??= new C.Matrix3()), iv = C.Matrix4.getMatrix3(c.inverseViewMatrix, this.I ??= new C.Matrix3()); C.Matrix3.multiply(T, iv, this.r);
    const f = c.frustum, th = Math.tan(f.fovy / 2); this.tan.y = th; this.tan.x = th * f.aspectRatio; const sd = C.Simon1994PlanetaryPositions.computeSunPositionInEarthInertialFrame(this.v.clock.currentTime, this.sp ??= new C.Cartesian3()), icrf = C.Transforms.computeTemeToPseudoFixedMatrix(this.v.clock.currentTime, this.tm ??= new C.Matrix3()); C.Matrix3.multiplyByVector(icrf, sd, sd); C.Cartesian3.normalize(sd, sd); C.Matrix3.multiplyByVector(T, sd, this.sunL);
    if (w?.storm) { this.next = (this.next ?? 6) - dt; if (this.next < 0) { this.next = 5 + Math.random() * 16; this.flash = .5 + Math.random() * .5; this.onThunder?.(.6 + Math.random() * 5); } } this.flash *= Math.exp(-dt * 7); if (this.flash > .12 && Math.random() < .12) this.flash = Math.min(1, this.flash * 1.6); }
  destroy() { try { this.noise.destroy(); } catch { } }
}
