#!/usr/bin/env python3
"""F-16 ve yolcu uçağının dış modelini (GLB) ve boyasını üretir: python3 wasm/gen_jet_model.py public
Eksen: metre, x burundan geriye, y sağa, z yukarı. Çıktı glTF: x sol, y yukarı, z ileri; başlangıç noktası ağırlık merkezi."""
import sys,json,struct,math,io
from PIL import Image,ImageDraw,ImageFilter,ImageFont
OUT=sys.argv[1]; pi=math.pi
class Glb:
    def __init__(s,cg,uv,mats): s.cg=cg; s.uv=uv; s.mats=mats; s.buf=bytearray(); s.views=[]; s.accs=[]; s.meshes=[]; s.nodes=[]
    def T(s,p): return (-p[1],p[2]-s.cg[1],s.cg[0]-p[0])
    def acc(s,data,fmt,typ,comp,target,mm=False):
        while len(s.buf)%4: s.buf.append(0)
        o=len(s.buf)
        for d in data: s.buf.extend(struct.pack('<'+fmt,*d))
        s.views.append(dict(buffer=0,byteOffset=o,byteLength=len(s.buf)-o,target=target)); a=dict(bufferView=len(s.views)-1,componentType=comp,count=len(data),type=typ)
        if mm: a['min']=[min(p[i] for p in data) for i in range(3)]; a['max']=[max(p[i] for p in data) for i in range(3)]
        s.accs.append(a); return len(s.accs)-1
    def yaz(s,f,img):
        s.views.append(dict(buffer=0,byteOffset=len(s.buf),byteLength=len(img))); iv=len(s.views)-1; s.buf.extend(img)
        while len(s.buf)%4: s.buf.append(0)
        M=[]
        for n,c,m,r,k in s.mats:
            q=dict(name=n,pbrMetallicRoughness=dict(baseColorFactor=c,metallicFactor=m,roughnessFactor=r))
            if 'doku' in k: q['pbrMetallicRoughness']['baseColorTexture']=dict(index=0)
            if c[3]<1 or 'say' in k: q['alphaMode']='BLEND'
            if 'cift' in k: q['doubleSided']=True
            if 'isik' in k: q['extensions']=dict(KHR_materials_unlit={})
            M.append(q)
        g=dict(extensionsUsed=['KHR_materials_unlit'],images=[dict(bufferView=iv,mimeType='image/jpeg')],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)],textures=[dict(source=0,sampler=0)],asset=dict(version='2.0',generator='tr-ucus'),scene=0,scenes=[dict(nodes=[len(s.nodes)])],nodes=s.nodes+[dict(name='ucak',children=list(range(len(s.nodes))))],meshes=s.meshes,accessors=s.accs,bufferViews=s.views,buffers=[dict(byteLength=len(s.buf))],materials=M)
        j=json.dumps(g,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); b=struct.pack('<III',0x46546C67,2,28+len(j)+len(s.buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(s.buf),0x004E4942)+bytes(s.buf); open(f,'wb').write(b); print(f,len(b)//1024,'KB',sum(a['count'] for a in s.accs if a['type']=='SCALAR')//3,'üçgen')
sub=lambda a,b:(a[0]-b[0],a[1]-b[1],a[2]-b[2]); cr=lambda a,b:(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]); dot=lambda a,b:a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
def bir(n): l=math.sqrt(dot(n,n)); return (n[0]/l,n[1]/l,n[2]/l) if l>1e-12 else (0,0,1)
class Part:
    def __init__(s,g,name,piv=None): s.b=g; s.name=name; s.piv=piv or (g.cg[0],0,g.cg[1]); s.g={}; g.mi={m[0]:i for i,m in enumerate(g.mats)}
    def loft(s,mat,G,uv='duz',ters=False,kir=50,renk=None):
        """G: kapalı halkalar. Yön, hacim işaretiyle dışa çevrilir. kir: bu açıdan keskin kenarlar yumuşatılmaz"""
        R,C=len(G),len(G[0]); cen=[sum(p[k] for r in G for p in r)/(R*C) for k in range(3)]; vol=0; F=[]
        for i in range(R-1):
            for j in range(C-1):
                a,b,c,d=G[i][j],G[i+1][j],G[i][j+1],G[i+1][j+1]; F.append((i,j)); vol+=dot(sub(a,cen),cr(sub(b,cen),sub(c,cen)))+dot(sub(c,cen),cr(sub(b,cen),sub(d,cen)))
        s.yuz(mat,G,(vol<0)!=ters,uv,kir,renk,wrap=True)
    def yuz(s,mat,G,flip=False,uv='duz',kir=50,renk=None,wrap=False):
        R,C=len(G),len(G[0]); fn={}
        for i in range(R-1):
            for j in range(C-1):
                a,b,c,d=G[i][j],G[i+1][j],G[i][j+1],G[i+1][j+1]; n=cr(sub(d,a),sub(c,b)); n=tuple(-k for k in n) if flip else n; fn[i,j]=n
        ck=math.cos(kir*pi/180); W=C-1
        def vn(i,j,f):
            t=[0,0,0]; f0=bir(fn[f])
            for di in(-1,0):
                for dj in(-1,0):
                    q=(i+di,(j+dj)%W if wrap else j+dj); n=fn.get(q)
                    if n and dot(bir(n),f0)>ck: t=[t[k]+n[k] for k in range(3)]
            return bir(t if dot(t,t)>0 else fn[f])
        for (i,j),n in fn.items():
            if dot(n,n)<1e-16: continue
            u0=bir(n); mt=mat(i,j) if callable(mat) else mat
            if mt is None: continue
            V,N,X,U,K=s.g.setdefault(mt,([],[],[],[],[])); ix=[]
            for a,b in((i,j),(i+1,j),(i,j+1),(i+1,j+1)):
                p=G[a][b]; ix.append(len(V)); V.append(sub(s.b.T(p),s.b.T(s.piv))); m=vn(a,b,(i,j)); N.append((-m[1],m[2],-m[0])); U.append(s.b.uv(uv,p,u0)); K.append(renk(p) if renk else None)
            a,b,c,d=ix; X.extend([a,b,c,c,b,d] if not flip else [a,c,b,c,d,b])
    def levha(s,mat,q,**k): s.yuz(mat,[[q[0],q[1]],[q[3],q[2]]],**k); s.yuz(mat,[[q[0],q[1]],[q[3],q[2]]],flip=True,**k)
    def cubuk(s,mat,a,b,r,r2=None,n=10,uv='duz',kapak=True):
        d=bir(sub(b,a)); u=bir(cr(d,(0,0,1) if abs(d[2])<.9 else (1,0,0))); v=cr(d,u); r2=r if r2 is None else r2
        h=lambda q,rr:[tuple(q[k]+rr*(u[k]*math.cos(t)+v[k]*math.sin(t)) for k in range(3)) for t in [2*pi*k/n for k in range(n+1)]]
        s.loft(mat,([h(a,1e-4)] if kapak else [])+[h(a,r),h(b,r2)]+([h(b,1e-4)] if kapak else []),uv)
    def kutu(s,mat,x0,x1,y0,y1,z0,z1,uv='duz',eg=0):
        r=lambda x,k:[(x+ (eg if z==z1 else 0),yc+(y-yc)*k,zc+(z-zc)*k) for y,z in((y0,z0),(y1,z0),(y1,z1),(y0,z1),(y0,z0))]; yc,zc=(y0+y1)/2,(z0+z1)/2
        s.loft(mat,[r(x0,1e-3),r(x0,1),r(x1,1),r(x1,1e-3)],uv,kir=20)
    def teker(s,x,y,z,r,w,m='koyu',j='metal'):
        h=lambda yy,rr:[(x+rr*math.cos(t),yy,z+rr*math.sin(t)) for t in [2*pi*k/20 for k in range(21)]]
        s.loft(m,[h(y-w,r*.55),h(y-w,r*.86),h(y-w*.6,r),h(y+w*.6,r),h(y+w,r*.86),h(y+w,r*.55)]); s.loft(j,[h(y-w*.8,.001),h(y-w*.8,r*.56),h(y+w*.8,r*.56),h(y+w*.8,.001)],kir=30)
    def done(s):
        pr=[]
        for m,(V,N,X,U,K) in s.g.items():
            ix={}; v2=[];n2=[];u2=[];k2=[];x2=[]; kk=lambda q:tuple(round(c,5) for c in q)
            for i in X:                                              # aynı köşeleri birleştir
                t=(kk(V[i]),kk(N[i]),kk(U[i]),K[i])
                if t not in ix: ix[t]=len(v2); v2.append(V[i]); n2.append(N[i]); u2.append(U[i]); k2.append(K[i])
                x2.append(ix[t])
            a=dict(POSITION=s.b.acc(v2,'3f','VEC3',5126,34962,True),NORMAL=s.b.acc(n2,'3f','VEC3',5126,34962),TEXCOORD_0=s.b.acc(u2,'2f','VEC2',5126,34962))
            if k2[0]: a['COLOR_0']=s.b.acc(k2,'4f','VEC4',5126,34962)
            pr.append(dict(attributes=a,indices=s.b.acc([(i,) for i in x2],'I','SCALAR',5125,34963),material=s.b.mi[m]))
        s.b.meshes.append(dict(name=s.name,primitives=pr)); s.b.nodes.append(dict(name=s.name,mesh=len(s.b.meshes)-1,translation=list(s.b.T(s.piv))))
def halka(x,w,zb,zt,zm=None,e=2.2,n=32,y0=0):
    zm=(zb+zt)/2 if zm is None else zm; r=[]
    for k in range(n+1):
        t=2*pi*k/n; c,q=math.cos(t),math.sin(t); r.append((x,y0+w*math.copysign(abs(c)**(2/e),c),zm+((zt-zm) if q>0 else (zm-zb))*math.copysign(abs(q)**(2/e),q)))
    return r
def ara(st,adim):                                                      # istasyonlar arası yumuşak (Catmull-Rom) geçiş
    O=[]
    for i in range(len(st)-1):
        a,b=st[i],st[i+1]; p,q=st[max(0,i-1)],st[min(len(st)-1,i+2)]; n=max(1,math.ceil((b[0]-a[0])/adim))
        for k in range(n):
            t=k/n; h=b[0]-a[0]; r=[a[0]+h*t]
            for c in range(1,len(a)):
                m0=(b[c]-p[c])/max(1e-6,b[0]-p[0])*h; m1=(q[c]-a[c])/max(1e-6,q[0]-a[0])*h; r.append((2*t**3-3*t*t+1)*a[c]+(t**3-2*t*t+t)*m0+(3*t*t-2*t**3)*b[c]+(t**3-t*t)*m1)
            O.append(tuple(r))
    return O+[st[-1]]
def kesit(x,ch,t,a=0,b=1,n=10,cam=.0):
    f=lambda u:5*t*(.2969*u**.5-.126*u-.3516*u*u+.2843*u**3-.1036*u**4); us=[a+(b-a)*(1-math.cos(pi*k/n))/2 for k in range(n+1)]; k_=lambda u:cam*(1-(2*u-.8)**2)
    r=[(x+u*ch,(k_(u)+f(u))*ch) for u in reversed(us)]+[(x+u*ch,(k_(u)-f(u))*ch) for u in us]; return r+[r[0]]
def kanat(p,mat,S,a=0,b=1,uv='ust',dik=False,cam=0,uclar=True):          # S: (konum, hücum kenarı, veter, kalınlık, diğer eksen)
    G=[[((x,o+q,k) if dik else (x,k,o+q)) for x,q in kesit(le,ch,t,a,b,10,cam)] for k,le,ch,t,o in S]
    if uclar: m=lambda r:[(sum(q[0] for q in r)/len(r)*.0+q[0],q[1],q[2]) for q in r]; c=lambda r:[tuple(sum(q[k] for q in r)/len(r) for k in range(3))]*len(r); G=[c(G[0])]+G+[c(G[-1])]
    p.loft(mat,G,uv,kir=60)
def bol(S,k):                                                          # iki uç kesiti arasında doğrusal
    a,b=S; return tuple(a[i]+(b[i]-a[i])*k for i in range(5))
def font(px): return ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf',px)
def ayyildiz(d,cx,cy,r,renk,zemin):
    d.ellipse([cx-r,cy-r,cx+r,cy+r],fill=renk); d.ellipse([cx-r*.55,cy-r*.8,cx+r*1.05,cy+r*.8],fill=zemin); sx,sy,q=cx+r*.95,cy,r*.5
    d.polygon([(sx+q*(1 if k%2==0 else .382)*math.cos(pi+k*pi/5),sy+q*(1 if k%2==0 else .382)*math.sin(pi+k*pi/5)) for k in range(10)],fill=renk)
def jpg(im,q=90): f=io.BytesIO(); im.convert('RGB').save(f,'JPEG',quality=q,subsampling=0,optimize=True); return f.getvalue()

# ============================ F-16 ============================
def f16():
    K=130; H=2048
    def uv(m,p,n):
        x,y,z=p; u=(x+.35)*K/H
        if m=='duz': return (2030/H,2030/H)
        if m=='yan' or (m=='oto' and abs(n[2])<.62): return (u,(3.15-z)*K/H)
        ust=n[2]>0 if m in('oto','ust') else m=='u'; return (u,((700 if ust else 1360)+abs(y)*K)/H)
    im=Image.new('RGB',(H*2,H*2),(128,134,140)); d=ImageDraw.Draw(im); s2=K*2; X=lambda x:(x+.35)*s2; Zy=lambda z:(3.15-z)*s2; Yu=lambda y:1400+y*s2; Ya=lambda y:2720+y*s2
    acik,koyu,alt=(142,148,154),(104,112,120),(158,164,169)
    d.rectangle([0,0,H*2,1395],fill=acik); d.rectangle([0,1396,H*2,2715],fill=koyu); d.rectangle([0,2716,H*2,H*2],fill=alt)
    d.polygon([(X(-.4),Yu(-.1)),(X(2.4),Yu(-.1)),(X(3.6),Yu(.9)),(X(6),Yu(1.1)),(X(5.2),Yu(5)),(X(-.4),Yu(5))],fill=acik)
    d.polygon([(X(3.2),Zy(.35)),(X(6),Zy(.5)),(X(11),Zy(.45)),(X(13.6),Zy(.3)),(X(13.6),Zy(1.1)),(X(3.2),Zy(1.1))],fill=koyu)
    im=im.filter(ImageFilter.GaussianBlur(14)); d=ImageDraw.Draw(im); L=(88,94,100)
    d.rectangle([X(-.4),Zy(.6),X(1.75),Zy(-.75)],fill=(120,125,128)); d.rectangle([X(-.4),Yu(0),X(1.75),Yu(.6)],fill=(120,125,128)); d.rectangle([X(-.4),Ya(0),X(1.75),Ya(.6)],fill=(120,125,128))
    for x in(1.75,2.6,3.5,4.9,6.2,7.4,8.6,9.9,11.1,12.3,13.4):          # panel hatları
        d.line([X(x),Zy(1.05),X(x),Zy(-1.3)],fill=L,width=3); d.line([X(x),Yu(0),X(x),Yu(1.05)],fill=(78,84,91),width=3); d.line([X(x),Ya(0),X(x),Ya(1.05)],fill=L,width=3)
    for z in(-.35,.25,.6): d.line([X(2.6),Zy(z),X(13.5),Zy(z)],fill=L,width=2)
    for x,z,w,h in((2.9,-.1,.5,.3),(5.4,.0,.6,.35),(6.6,-.5,.8,.4),(8.0,-.3,.6,.5),(9.2,.05,.7,.3),(10.4,-.4,.6,.45),(11.7,-.2,.5,.4)): d.rectangle([X(x),Zy(z+h),X(x+w),Zy(z)],outline=L,width=3)
    for y0,c,yy in((Yu,(80,86,93),1),(Ya,L,0)):                         # kanat panelleri
        for y in(1.35,2.2,3.0,3.7,4.35): d.line([X(6.6+.839*y),y0(y),X(11.65),y0(y)],fill=c,width=3)
        for f in(.14,.42,.66,.79): d.line([X(6.6+.839*1+f*(5.03-.839)),y0(1),X(6.6+.839*4.6+f*(5.03-.839*4.6)),y0(4.6)],fill=c,width=4 if f==.79 else 3)
        for y in(1.3,1.9,2.5): d.line([X(12.2+.839*(y-.95)),y0(y),X(14.75),y0(y)],fill=c,width=3)
    for k in range(260):                                                # perçin ve kir
        x=(k*7919%1350)/100; d.point([X(x),Zy(-.35+(k%3)*.5)],fill=L)
    for y0,sg in((Yu,1),(Ya,1)):                                        # Türk Hava Kuvvetleri kokardı: kırmızı beyaz kırmızı
        cx,cy=X(10.35),y0(3.35)
        for r,c in((.40,(196,30,38)),(.27,(240,240,240)),(.14,(196,30,38))): d.ellipse([cx-r*s2,cy-r*s2,cx+r*s2,cy+r*s2],fill=c)
    cx,cy=X(6.75),Zy(-.12)
    for r,c in((.27,(196,30,38)),(.18,(240,240,240)),(.095,(196,30,38))): d.ellipse([cx-r*s2,cy-r*s2,cx+r*s2,cy+r*s2],fill=c)
    a,b,c,e=X(12.65),Zy(2.45),X(13.45),Zy(1.95); d.rectangle([a,b,c,e],fill=(204,24,34)); ayyildiz(d,a+(c-a)*.40,(b+e)/2,(e-b)*.27,(250,250,250),(204,24,34))
    d.line([X(10.6),Zy(.85),X(13.0),Zy(3.05)],fill=(92,98,105),width=6); d.line([X(13.05),Zy(.8),X(13.75),Zy(3.0)],fill=L,width=4); d.line([X(12.6),Zy(2.62),X(14.2),Zy(2.62)],fill=L,width=3)
    d.polygon([(X(2.95),Zy(.56)),(X(3.12),Zy(.56)),(X(3.035),Zy(.42))],fill=(206,40,36)); d.rectangle([X(5.0),Zy(-.74),X(5.10),Zy(-1.3)],fill=(196,40,36))
    for y0 in(Yu,): d.ellipse([X(7.6)-26,y0(0)-26,X(7.6)+26,y0(0)+26],outline=(200,200,200),width=5); d.rectangle([X(7.2),y0(.2),X(8.0),y0(.21)],fill=(70,76,82))
    d.rectangle([4040,4040,4095,4095],fill=(140,146,151)); tex=jpg(im.resize((H,H),Image.LANCZOS))
    mats=[('boya',(1,1,1,1),.12,.42,'doku'),('koyu',(.045,.045,.05,1),0,.8,'cift'),('metal',(.34,.32,.30,1),.85,.42,''),('cam',(.10,.085,.05,.50),.25,.05,'cift'),('beyaz',(.80,.82,.84,1),0,.5,''),('cerceve',(.20,.21,.23,1),.2,.55,'cift'),('kirmizi',(.9,.05,.04,1),0,.2,''),('yesil',(.04,.7,.2,1),0,.2,''),('kumas',(.27,.31,.22,1),0,.9,''),('alev',(1,1,1,.99),0,1,'isik say cift'),('buhar',(1,1,1,.99),0,1,'isik say cift'),('hud',(.4,.8,.55,.10),0,.05,'cift')]
    g=Glb((9.2,-.1),uv,mats); B=Part(g,'govde')
    st=[(0,.012,-.075,-.045,-.06),(.35,.115,-.185,.055,-.07),(.9,.235,-.34,.185,-.08),(1.75,.375,-.5,.33,-.08),(2.6,.47,-.6,.46,-.08),(3.5,.55,-.66,.58,-.06),(4.5,.62,-.69,.68,-.03),(5.5,.74,-.72,.78,0),(6.5,.88,-.74,.84,.02),(7.6,1.0,-.77,.85,.03),(9.4,1.06,-.79,.84,.03),(11,1.02,-.78,.81,.02),(12.3,.88,-.73,.76,.02),(13.2,.70,-.67,.70,0),(13.75,.60,-.61,.61,0)]
    B.loft('boya',[halka(x,w,a,b,m,2.25,40) for x,w,a,b,m in ara(st,.32)],'oto',kir=70); B.cubuk('koyu',(-.62,0,-.06),(.05,0,-.06),.012,.022)
    sp=[(5.15,.30,.3,1.12),(5.7,.36,.3,1.11),(6.6,.38,.3,1.04),(8,.37,.3,1.0),(10,.33,.3,.98),(12,.26,.3,.94),(13.2,.2,.3,.84),(13.9,.12,.3,.68)]
    B.loft('boya',[halka(x,w,a,b,.55,2.3,24) for x,w,a,b in ara(sp,.4)],'oto',kir=70)
    # hava alığı
    al=[(4.95,.60,-1.27,-.70),(5.5,.66,-1.31,-.66),(6.6,.74,-1.31,-.55),(8,.78,-1.24,-.5),(9.6,.78,-1.10,-.5),(11,.70,-.96,-.5),(12.4,.45,-.80,-.5)]
    B.loft('boya',[halka(x,w,a,b,None,3.2,32) for x,w,a,b in ara(al,.4)],'oto',kir=70); o=halka(4.95,.60,-1.27,-.70,None,3.2,32); q=halka(4.90,.56,-1.23,-.745,None,3.2,32); r=halka(6.6,.42,-1.2,-.66,None,2.4,32); B.loft('boya',[o,q],'yan'); B.loft('koyu',[halka(4.93,.55,-1.22,-.755,None,3.2,32),r,halka(6.62,.001,-.93,-.929,None,2.4,32)],ters=True)
    for y in(-.02,): B.kutu('koyu',5.05,5.09,y,y+.04,-1.25,-.72)
    B.kutu('boya',4.95,6.6,-.16,.16,-.74,-.6,'yan')
    for s in(1,-1):
        # gövde uzantısı (strake), kanat
        LE=[(.42,3.95),(.62,4.55),(.82,5.25),(1.0,6.0),(1.16,6.75),(1.32,7.45)]; kanat(B,'boya',[(s*y,x,10.6-x,.10/(10.6-x),.10) for y,x in LE])
        W=((s*.9,6.6+.839*.9,5.03-.839*.9,.044,.10),(s*4.62,6.6+.839*4.62,5.05-.839*4.62,.04,.06)); yb=lambda y:bol(W,(y-.9)/3.72)
        kanat(B,'boya',[yb(.9),yb(1.25)]); kanat(B,'boya',[yb(1.25),yb(2.4),yb(3.6)],0,.79); kanat(B,'boya',[yb(3.6),yb(4.62)])
        p=Part(g,'kanatcik_'+('sag' if s>0 else 'sol'),(6.6+.839*2.4+.79*(5.04-.839*2.4),s*2.4,.09)); kanat(p,'boya',[yb(1.27),yb(3.58)],.792,1); p.done()
        def fuze(P,y,z,x0,l,r,kn):                                     # füze: gövde, burun, kanatçıklar
            P.cubuk('beyaz',(x0+.22,y,z),(x0+l,y,z),r,r,12); P.cubuk('koyu',(x0,y,z),(x0+.22,y,z),r*.35,r,12)
            for xx,h,c in kn:
                for k in range(4): t=pi/4+k*pi/2; e=lambda q:(q*math.cos(t),q*math.sin(t)); a,b=e(r*.9),e(r+h); P.levha('beyaz',[(xx,y+a[0],z+a[1]),(xx+c,y+a[0],z+a[1]),(xx+c,y+b[0],z+b[1]),(xx+c*.55,y+b[0],z+b[1])])
        B.kutu('boya',10.1,12.05,min(s*4.6,s*4.72),max(s*4.6,s*4.72),.02,.11,'yan'); fuze(B,s*4.80,.065,9.35,2.95,.064,((9.75,.15,.24),(11.75,.24,.5)))
        B.kutu('boya',9.3,11.0,s*2.95-.05,s*2.95+.05,-.30,.05,'yan',eg=.25); fuze(B,s*2.95,-.40,8.6,3.6,.09,((10.0,.17,.32),(11.75,.15,.36)))
        # yatay kuyruk
        A=((s*.95,12.2,2.55,.045,-.04),(s*2.82,13.77,1.05,.035,-.34)); p=Part(g,'stab_'+('sag' if s>0 else 'sol'),(13.75,s*.95,-.04)); kanat(p,'boya',[A[0],bol(A,.5),A[1]]); p.done()
        B.loft('boya',[[(x,s*y,z) for y,z in((.45,-.2),(w,-.14),(w,.12),(.45,.2),(.45,-.2))] for x,w in((11.6,.9),(12.4,1.0),(13.9,.99))],'oto',kir=30)
        for u,z0 in((1,.03),(-1,-.05)):
            p=Part(g,f'hfren_{"u" if u>0 else "a"}{"g" if s>0 else "l"}',(13.88,s*.78,z0+u*.1)); a,b=sorted((s*.60,s*.98)); p.kutu('boya',13.88,14.62,a,b,min(z0,z0+u*.09),max(z0,z0+u*.09),'oto'); p.done()
        B.loft('boya',[[(x+k,s*(.52+k*.35)+w,z) for x,w in((11.7+k*.25,0),(12.0,.02),(12.85-k*.1,0),(12.0,-.02),(11.7+k*.25,0))] for k,z in((0,-.62),(.42,-1.22))],'yan')
        B.cubuk('yesil' if s>0 else 'kirmizi',(5.6,s*.70,-1.0),(5.75,s*.70,-1.0),.035); B.cubuk('koyu',(3.0,s*.50,.28),(3.35,s*.545,.28),.05)
    B.cubuk('koyu',(3.4,-.56,.30),(4.3,-.62,.30),.055)                 # top yuvası (sol)
    F=((.72,10.5,3.45,.05,0),(3.02,12.95,1.2,.035,0)); kanat(B,'boya',[bol(F,k) for k in(0,.12)],uv='yan',dik=True); kanat(B,'boya',[bol(F,k) for k in(.12,.5,.93)],0,.77,uv='yan',dik=True); kanat(B,'boya',[bol(F,k) for k in(.93,1)],uv='yan',dik=True)
    p=Part(g,'dumen',(bol(F,.5)[1]+.77*bol(F,.5)[2],0,bol(F,.5)[0])); kanat(p,'boya',[bol(F,k) for k in(.13,.92)],.775,1,uv='yan',dik=True); p.done()
    B.loft('boya',[halka(x,w,a,b,None,2.4,16) for x,w,a,b in((11.4,.02,.8,.84),(12.0,.13,.68,.96),(13.4,.15,.66,.98),(14.35,.13,.70,.94),(14.42,.001,.80,.82))],'yan',kir=60)   # fren paraşütü yuvası
    B.cubuk('beyaz',(13.4,0,3.03),(13.55,0,3.03),.03)
    n=32; rr=lambda x,r:[(x,r*(1+.012*(k%2))*math.cos(2*pi*k/n),r*(1+.012*(k%2))*math.sin(2*pi*k/n)) for k in range(n+1)]
    B.loft('metal',[rr(13.72,.605),rr(13.95,.60),rr(14.25,.545),rr(14.55,.46)],kir=20); B.loft('koyu',[rr(14.55,.445),rr(14.2,.50),rr(13.6,.48),rr(13.58,.001)],ters=True); B.loft('metal',[rr(14.55,.46),rr(14.552,.445)]); B.done()
    # kanopi
    kp=[(2.72,.02,.45,.47),(3.0,.20,.40,.72),(3.4,.335,.38,.955),(3.9,.415,.38,1.145),(4.4,.445,.4,1.225),(4.9,.44,.4,1.215),(5.3,.41,.4,1.16)]
    p=Part(g,'camlar'); KR=[halka(x,w,a,b,.55,2.15,36) for x,w,a,b in ara(kp,.14)]; p.loft('cam',KR,kir=80); p.done()
    p=Part(g,'cerceve'); r=lambda x,k:halka(x,.44*k,.4,.4+.82*k,.55,2.15,36)
    for x0,x1,w,t in((5.22,5.32,.425,1.185),): p.loft('cerceve',[halka(x0,w*.99,.4,t-.005,.55,2.15,36),halka(x0,w+.012,.4,t+.015,.55,2.15,36),halka(x1,w,.4,t,.55,2.15,36)])
    p.done()
    p=Part(g,'pilot'); p.kutu('koyu',4.55,4.75,-.26,.26,.25,.98,eg=.12); p.kutu('koyu',3.35,3.62,-.33,.33,.35,.70)
    p.loft('kumas',[halka(x,.001 if x in(4.2,4.62) else .21,.42,.80,None,2.4,16) for x in(4.2,4.27,4.55,4.62)]); el=lambda x,z,r,rz:[halka(x+r*math.cos(a),r*max(.01,math.sin(a)),z-rz*max(.01,math.sin(a)),z+rz*max(.01,math.sin(a)),None,2,16) for a in [pi*k/8 for k in range(9)]]
    p.loft('beyaz',el(4.36,.93,.145,.15)); p.loft('koyu',el(4.27,.92,.115,.09)); p.loft('koyu',el(4.25,.84,.09,.07))
    for s in(1,-1): p.cubuk('kumas',(4.4,s*.24,.72),(4.1,s*.32,.5),.06); p.cubuk('kumas',(4.1,s*.32,.5),(3.8,s*.3,.56),.05)
    p.done()
    # kokpit: yalnız içeriden
    p=Part(g,'kokpit'); p.loft('koyu',[halka(x,w,.2,t,None,3,24) for x,w,t in((3.05,.02,.56),(3.12,.24,.66),(3.4,.33,.735),(3.62,.35,.74),(3.64,.001,.5))],kir=70)
    for s in(1,-1): p.cubuk('cerceve',(3.05,s*.24,.60),(5.2,s*.47,.66),.032); p.kutu('koyu',3.3,5.2,min(s*.30,s*.52),max(s*.30,s*.52),.3,.60); p.cubuk('cerceve',(3.42,s*.105,.72),(3.50,s*.125,1.02),.007)
    p.cubuk('cerceve',(3.42,-.105,.735),(3.42,.105,.735),.012); p.levha('hud',[(3.42,-.105,.73),(3.42,.105,.73),(3.50,.125,1.02),(3.50,-.125,1.02)]); p.done()
    # iniş takımı
    p=Part(g,'teker_burun',(6.05,0,-1.05)); p.cubuk('beyaz',(6.0,0,-1.0),(5.78,0,-1.82),.045); p.cubuk('metal',(5.75,-.1,-1.87),(5.75,.1,-1.87),.03); p.teker(5.75,0,-1.875,.225,.075); p.kutu('boya',5.9,6.7,.2,.225,-1.62,-1.12); p.cubuk('beyaz',(5.7,0,-1.42),(5.66,0,-1.42),.07); p.done()
    for s in(1,-1):
        p=Part(g,'teker_'+('sag' if s>0 else 'sol'),(9.1,s*.55,-.95)); p.cubuk('beyaz',(9.2,s*.5,-.9),(9.82,s*1.02,-1.74),.06); p.cubuk('beyaz',(9.9,s*.5,-.8),(9.85,s*1.0,-1.7),.035); p.cubuk('metal',(9.85,s*.98,-1.77),(9.85,s*1.2,-1.77),.045); p.teker(9.85,s*1.18,-1.77,.33,.11); p.levha('boya',[(9.2,s*.62,-1.05),(10.4,s*.62,-1.05),(10.35,s*1.0,-1.45),(9.35,s*1.0,-1.45)]); p.done()
    # art yakıcı alevi ve ses hızı buharı
    p=Part(g,'alev',(14.5,0,0)); n=20; h=lambda x,r:[(x,r*math.cos(2*pi*k/n),r*math.sin(2*pi*k/n)) for k in range(n+1)]
    al1=lambda q:(1,.50+.2*max(0,1-(q[0]-14.4)/2),.18+.45*max(0,1-(q[0]-14.4)/1.2),.42*max(0,1-(q[0]-14.4)/5.2)**1.3); p.loft('alev',[h(14.4,.40),h(15.2,.44),h(16.4,.40),h(18,.26),h(19.6,.04)],renk=al1)
    al2=lambda q:(.72,.80,1,.62*max(0,1-(q[0]-14.4)/3.2)); p.loft('alev',[h(14.4,.30),h(15.0,.27),h(16,.18),h(17.6,.02)],renk=al2); p.loft('alev',[h(14.3,.42),h(14.31,.001)],renk=lambda q:(1,.86,.66,.95))
    for k in range(5): x=14.95+k*.62; q=.17-.022*k; p.loft('alev',[h(x-.2,.01),h(x,q),h(x+.2,.01)],renk=lambda v,k=k:(1,.93,.80,.62-.1*k))
    p.done()
    p=Part(g,'buhar',(9.2,0,0)); n=40; bz=lambda q:(1,1,1,.30*max(0,1-abs((q[0]-9.4)/2.6))**1.2); p.loft('buhar',[[(x,r*math.cos(2*pi*k/n),r*.8*math.sin(2*pi*k/n)) for k in range(n+1)] for x,r in((6.9,.9),(7.8,2.4),(8.8,3.9),(9.6,4.9),(10.6,5.3),(11.9,5.5))],renk=bz); p.done()
    g.yaz(OUT+'/f16.glb',tex)

# ============================ 737-800 sınıfı ============================
def b738():
    W,H,K=4096,2048,103
    def uv(m,p,n):
        x,y,z=p
        if m=='duz': return (4070/W,2020/H)
        if m=='sag': return ((x*K+8)/W,(2.35-z)*K/H)
        if m=='sol': return ((x*K+8)/W,(474+(2.35-z)*K)/H)
        if m=='gov': return uv('sag' if n[1]>0 else 'sol',p,n)
        if m=='dik': return (((x-27)*82+8)/W,(956+(8.9-z)*140*.99)/H)
        if m=='ust': return ((1010+abs(y)*78)/W,(956+(x-12.5)*88)/H)
        return ((2460+abs(y)*70)/W,(960+(x-33)*80)/H)
    im=Image.new('RGB',(W*2,H*2),(238,240,242)); d=ImageDraw.Draw(im); kir,lac=(200,22,36),(24,46,92)
    for base,sag in((0,True),(948,False)):                                # iki yan: sağda burun solda okunur, yazı ters dönmesin
        X=lambda x:(x*K+8)*2; Z=lambda z:base+(2.35-z)*K*2
        d.rectangle([0,Z(-1.05),W*2,Z(-2.35)],fill=(196,201,207)); d.rectangle([0,Z(-.98),W*2,Z(-1.05)],fill=lac)
        d.polygon([(X(27.5),Z(2.4)),(X(41),Z(2.4)),(X(41),Z(-.98)),(X(33.5),Z(-.98))],fill=kir); d.polygon([(X(26.6),Z(2.4)),(X(27.1),Z(2.4)),(X(33.1),Z(-.98)),(X(32.6),Z(-.98))],fill=lac)
        for x in(3.3,6.5,9.8,13.2,16.4,19.6,22.8,26,29.2,32.4,35.6): d.line([X(x),Z(2.3),X(x),Z(-2.3)],fill=(208,212,217) if x<27 else (182,20,32),width=2)
        for k in range(44):                                             # yolcu pencereleri
            x=6.35+k*.508
            if 15.9<x<16.9: continue
            c=(28,34,42); d.rounded_rectangle([X(x),Z(.62),X(x+.25),Z(.25)],14,fill=c,outline=(176,181,187),width=3)
        for x,w,zt,zb in((4.75,.86,1.0,-.85),(29.3,.78,.98,-.75)): d.rounded_rectangle([X(x),Z(zt),X(x+w),Z(zb)],22,outline=(140,146,153),width=5); d.rounded_rectangle([X(x+w*.32),Z(.66),X(x+w*.62),Z(.36)],10,fill=(30,36,44))
        for x in(15.9,16.45): d.rounded_rectangle([X(x),Z(.85),X(x+.46),Z(-.2)],14,outline=(150,156,163),width=4); d.rounded_rectangle([X(x+.12),Z(.62),X(x+.34),Z(.28)],10,fill=(30,36,44))
        # kokpit camları
        for q in([(1.62,.62),(2.18,.98),(2.42,.92),(2.42,.42),(1.78,.40)],[(2.50,.93),(2.95,1.0),(3.0,.44),(2.50,.42)],[(3.08,1.0),(3.42,.92),(3.42,.52),(3.08,.45)]): d.polygon([(X(a),Z(b)) for a,b in q],fill=(20,26,34)); d.line([(X(a),Z(b)) for a,b in q+q[:1]],fill=(120,126,134),width=5)
        t=Image.new('RGBA',(1500,300),(0,0,0,0)); td=ImageDraw.Draw(t); td.text((0,10),'TR UÇUŞ',font=font(220),fill=lac+(255,)); bb=t.getbbox(); t=t.crop(bb); t=t.resize((int(3.7*K*2),int(3.7*K*2*t.height/t.width)),Image.LANCZOS)
        if sag: t=t.transpose(Image.FLIP_LEFT_RIGHT)                      # sağ yandan bakınca burun sağdadır: doku aynalı görünür
        im.paste(t,(int(X(7.2)),int(Z(1.74))),t)
    d=ImageDraw.Draw(im); X=lambda x:((x-27)*82+8)*2; Z=lambda z:(956+(8.9-z)*138.6)*2; d.rectangle([0,1900,X(39.2),4095],fill=kir); ayyildiz(d,X(35.4),Z(5.3),190,(250,250,250),kir)
    A=lambda y:(1010+y*78)*2; Bx=lambda x:(956+(x-12.5)*88)*2; d.rectangle([A(-.1),1900,A(18.2),4095],fill=(190,196,202)); LE=lambda y:13.2+.52*y
    for f in(.16,.60,.76):
        d.line([(A(y),Bx(LE(y)+f*c)) for y,c in((1.9,6.92),(5.8,4.88),(17,1.41))],fill=(150,156,163),width=5)
    for y in(2.1,3.6,5.3,6,8,10,12,12.6,14.4,16.2): d.line([A(y),Bx(LE(y)),A(y),Bx(24.5)],fill=(160,166,173),width=3)
    d.rectangle([A(2.2),Bx(16.6),A(5.6),Bx(16.66)],fill=(60,64,70)); d.line([(A(1.9),Bx(LE(1.9))),(A(17),Bx(LE(17)))],fill=(222,226,230),width=26)
    d.rectangle([2450*2,1900,3040*2,4095],fill=(214,218,223)); d.line([(2460+.6*70)*2,(960+3.4*80)*2,(2460+7.1*70)*2,(960+5.2*80)*2],fill=(150,156,163),width=5); d.rectangle([4000*2,1960*2,W*2,H*2],fill=(232,234,237)); tex=jpg(im.resize((W,H),Image.LANCZOS),88)
    mats=[('boya',(1,1,1,1),.0,.24,'doku'),('koyu',(.045,.045,.05,1),0,.8,'cift'),('metal',(.62,.63,.65,1),.9,.28,''),('sicak',(.36,.33,.30,1),.85,.45,''),('beyaz',(.80,.82,.84,1),0,.35,''),('cerceve',(.17,.18,.20,1),.1,.7,'cift'),('kirmizi',(.9,.05,.04,1),0,.2,''),('yesil',(.04,.7,.2,1),0,.2,''),('lacivert',(.02,.05,.12,1),0,.25,''),('kanat',(.18,.19,.21,1),.7,.35,'cift')]
    g=Glb((18.6,-.4),uv,mats); B=Part(g,'govde')
    st=[(0,.02,-.60,-.50,-.55),(.25,.42,-.98,-.12,-.55),(.8,.86,-1.38,.28,-.5),(1.6,1.24,-1.70,.68,-.4),(2.3,1.48,-1.86,1.12,-.3),(3.0,1.65,-1.95,1.55,-.2),(3.9,1.79,-2.01,1.82,-.12),(5.4,1.88,-2.05,1.96,-.05),(7,1.88,-2.05,1.96,-.05),(25,1.88,-2.05,1.96,-.05),(28,1.86,-1.88,1.96,0),(31,1.66,-1.35,1.95,.25),(34,1.22,-.52,1.87,.6),(36.5,.72,.28,1.70,.95),(38.4,.32,.82,1.50,1.15),(39.4,.10,1.08,1.34,1.2)]
    B.loft('boya',[halka(x,w,a,b,m,2.05,48) for x,w,a,b,m in ara(st,.55)],'gov',kir=80); B.cubuk('sicak',(39.36,0,1.21),(39.5,0,1.22),.09)
    B.loft('boya',[halka(x,w,a,b,None,2.6,28) for x,w,a,b in ara([(12.4,.3,-2.0,-1.7),(13.8,1.75,-2.32,-1.0),(16.5,2.05,-2.42,-.85),(20,2.05,-2.40,-.85),(22.6,1.6,-2.2,-1.0),(24,.3,-2.02,-1.7)],.7)],'duz',kir=80)
    LE=lambda y:13.2+.52*y
    def kes(y): c=6.92+(4.88-6.92)*(y-1.9)/3.9 if y<5.8 else 4.88+(1.41-4.88)*(y-5.8)/11.2; return (LE(y),c,.135-.0023*y,-1.28+.105*(y-1.9)+.0022*max(0,y-6)**2)
    def bolum(s,ys): return [(s*y,*kes(y)[:3],kes(y)[3]) for y in ys]
    for s in(1,-1):
        ad='sag' if s>0 else 'sol'; w=lambda p,ys,a=0,b=1,m='boya':kanat(p,m,bolum(s,ys),a,b,cam=.015)
        w(B,[1.2,2.1]); w(B,[2.1,3.7,5.3],0,.76); w(B,[5.3,5.8,6.0]); w(B,[6,8,10,12],0,.76); w(B,[12,12.6]); w(B,[12.6,14.4,16.2],0,.74); w(B,[16.2,17.0])
        x,c,t,z=kes(17.0); kv=[(0,0,1,0),(.35,.08,.95,.2),(.62,.35,.85,.55),(.78,.85,.72,1.0),(.92,1.55,.55,1.55),(1.05,2.35,.38,2.1)]
        G=[[(dx+a,s*(17+dy)-s*b*min(1,dz/.6),z+dz+b*(1-min(1,dz/.6))) for a,b in kesit(x,c*k,.10)] for dy,dz,k,dx in kv]; G.append([tuple(sum(q[i] for q in G[-1])/len(G[-1]) for i in range(3))]*len(G[-1])); B.loft('kirmizi',G,kir=70)
        for n_,ys,yc in(('flap_'+ad,None,4),):
            x,c,t,z=kes(6); p=Part(g,n_,(LE(5)+.79*5.3,s*5.6,z-.1)); w(p,[2.15,3.7,5.25],.755,1); w(p,[6.05,8,10,11.95],.755,1); p.done()
        x,c,t,z=kes(14.4); p=Part(g,'kanatcik_'+ad,(x+.74*c,s*14.4,z)); w(p,[12.65,14.4,16.15],.745,1); p.done()
        x,c,t,z=kes(8.5); p=Part(g,'hfren_'+ad,(x+.60*c,s*8.5,z+.24)); 
        for a,b in((6.2,7.8),(7.85,9.5),(9.55,11.3)): 
            q=[]
            for y in(a,b): X,C,T_,Z=kes(y); f=dict((round(u,2),v) for u,v in [(.60,5*T_*(.2969*.6**.5-.126*.6-.3516*.36+.2843*.216-.1036*.1296)),(.755,5*T_*(.2969*.755**.5-.126*.755-.3516*.57+.2843*.43-.1036*.325))]); q.append(((X+.60*C,s*y,Z+(f[.6]+.017)*C),(X+.755*C,s*y,Z+(f[.75] if .75 in f else f[.76])*C+.017*C)))
            p.levha('beyaz',[q[0][0],q[0][1],q[1][1],q[1][0]])
        p.done()
        for y in(3.9,7.6,10.4): x,c,t,z=kes(y); B.loft('beyaz',[halka(x+c*u,.001+.13*v,z-.16-.28*v,z-.12+.05*v,None,2,14,s*y) for u,v in((.45,0),(.6,.8),(.8,1),(1.0,.8),(1.18,0))])
        # motor
        yy=s*4.83; zz=-1.72; h=lambda x,r,dz=0,k=1:[(x,yy+r*math.cos(t),zz+dz+r*math.sin(t)*(k if math.sin(t)<0 else 1)) for t in [2*pi*q/36 for q in range(37)]]
        B.loft('metal',[h(11.62,.80,0,.95),h(11.52,.88,0,.95),h(11.55,.95,0,.95),h(11.75,1.02,0,.95)],kir=80); B.loft('beyaz',[h(11.75,1.02,0,.95),h(12.4,1.09,0,.94),h(13.4,1.10,0,.94),h(14.6,1.02,0,.96),h(15.5,.86)],kir=80); B.loft('koyu',[h(11.62,.80,0,.95),h(12.35,.78),h(12.4,.001)],ters=True)
        B.loft('koyu',[h(15.5,.85),h(15.2,.8),h(15.2,.5)],ters=True); B.loft('sicak',[h(14.9,.60),h(15.8,.52),h(16.35,.40)]); B.loft('sicak',[h(16.0,.28),h(16.5,.2),h(16.95,.02)]); B.loft('koyu',[h(16.35,.39),h(16.0,.28)],ters=True)
        B.loft('beyaz',[[(x,yy+q*k,z) for q,z in((-.02,a),(-.17,a+(b-a)*.3),(-.17,a+(b-a)*.7),(-.02,b),(.02,b),(.17,a+(b-a)*.7),(.17,a+(b-a)*.3),(.02,a),(-.02,a))] for x,a,b,k in((12.8,-.75,-.60,.2),(14.2,-.9,-.42,1),(16,-1.2,-.5,1),(18.2,-1.15,-.75,.3))],kir=80)
        p=Part(g,'fan_'+ad,(12.2,yy,zz)); n=24
        for k in range(n):
            t=2*pi*k/n; e=lambda r,dt,dx:(12.2+dx,yy+r*math.cos(t+dt),zz+r*math.sin(t+dt)); p.levha('kanat',[e(.26,-.10,-.05),e(.26,.12,.06),e(.77,.085,.13),e(.77,-.05,-.06)])
        c=lambda x,r:[(x,yy+r*math.cos(2*pi*q/20),zz+r*math.sin(2*pi*q/20)) for q in range(21)]; p.loft('koyu',[c(11.82,.005),c(11.95,.13),c(12.2,.26),c(12.3,.26)]); p.loft('beyaz',[c(11.9,.105),c(11.96,.145)]); p.done()
        # yatay kuyruk
        A=((s*.5,33.3,4.35,.10,1.0),(s*7.15,37.05,1.55,.09,1.80)); kanat(B,'boya',[A[0],bol(A,.08)],uv='kuy'); kanat(B,'boya',[bol(A,k) for k in(.08,.5,.96)],0,.70,uv='kuy'); kanat(B,'boya',[bol(A,k) for k in(.96,1)],uv='kuy')
        x,c,t,z=kes(17); B.cubuk('yesil' if s>0 else 'kirmizi',(x+.05,s*17.05,z+.02),(x+.3,s*17.2,z+.04),.05)
    F=((1.7,30.5,6.2,.11,0),(8.45,36.9,2.05,.09,0)); kanat(B,'boya',[(1.6,26.8,9.9,.03,0),(2.1,29.3,7.55,.07,0),(2.9,31.65,5.67,.105,0)],0,.7,uv='dik',dik=True); kanat(B,'boya',[bol(F,k) for k in(0,.08)],uv='dik',dik=True); kanat(B,'boya',[bol(F,k) for k in(.08,.5,.97)],0,.70,uv='dik',dik=True); kanat(B,'boya',[bol(F,k) for k in(.97,1)],uv='dik',dik=True)
    p=Part(g,'dumen',(bol(F,.5)[1]+.7*bol(F,.5)[2],0,bol(F,.5)[0])); kanat(p,'boya',[bol(F,k) for k in(.085,.5,.965)],.705,1,uv='dik',dik=True); p.done()
    p=Part(g,'elevator',(36.6,0,1.3))
    for s in(1,-1): A=((s*.5,33.3,4.35,.10,1.0),(s*7.15,37.05,1.55,.09,1.80)); kanat(p,'boya',[bol(A,k) for k in(.085,.5,.955)],.705,1,uv='kuy')
    p.done(); B.cubuk('kirmizi',(15.5,0,1.95),(15.6,0,2.08),.07); B.levha('beyaz',[(10.5,0,1.95),(11,0,1.95),(11.05,0,2.35),(10.85,0,2.35)]); B.done()
    p=Part(g,'kokpit')                                                 # yalnız içeriden: ön panel üstü, direkler, tavan
    p.loft('koyu',[halka(x,w,-.1,t,None,3.5,24) for x,w,t in((1.35,.02,.55),(1.42,.8,.70),(1.75,1.15,.86),(1.95,1.2,.87),(1.97,.01,.4))],kir=60)
    for y,yu in((0,0),(.98,.80),(-.98,-.80)): p.cubuk('cerceve',(1.55,y,.76),(2.12,yu,1.62),.035)
    for s in(1,-1): p.cubuk('cerceve',(2.0,s*1.18,.80),(2.45,s*.98,1.62),.05); p.cubuk('cerceve',(1.75,s*1.15,.80),(3.3,s*1.42,.80),.06); p.cubuk('cerceve',(2.9,s*1.38,.8),(2.95,s*1.05,1.62),.055); p.kutu('koyu',1.9,3.4,min(s*1.2,s*1.5),max(s*1.2,s*1.5),.0,.76)
    p.kutu('cerceve',2.10,3.4,-1.05,1.05,1.60,1.72); p.kutu('koyu',2.2,3.3,-.3,.3,1.52,1.62); p.done()
    p=Part(g,'teker_burun',(4.5,0,-1.7)); p.cubuk('metal',(4.45,0,-1.7),(4.3,0,-3.1),.085); p.cubuk('beyaz',(5.3,0,-1.8),(4.35,0,-2.6),.04)
    for s in(1,-1): p.teker(4.3,s*.2,-3.16,.34,.1); p.levha('beyaz',[(3.7,s*.42,-1.9),(5.2,s*.42,-1.95),(5.2,s*.62,-2.5),(3.7,s*.62,-2.45)])
    p.cubuk('metal',(4.3,-.2,-3.16),(4.3,.2,-3.16),.05); p.done()
    for s in(1,-1):
        p=Part(g,'teker_'+('sag' if s>0 else 'sol'),(20,s*2.86,-1.3)); p.cubuk('metal',(20,s*2.86,-1.3),(20,s*2.86,-2.9),.13); p.cubuk('beyaz',(20,s*1.5,-1.9),(20,s*2.8,-2.4),.06); p.cubuk('metal',(20,s*2.86-.42,-2.94),(20,s*2.86+.42,-2.94),.08)
        for q in(-1,1): p.teker(20,s*2.86+q*.43,-2.94,.56,.2)
        p.levha('beyaz',[(19.6,s*3.08,-1.35),(20.4,s*3.08,-1.35),(20.35,s*3.06,-2.45),(19.65,s*3.06,-2.45)]); p.done()
    g.yaz(OUT+'/b738.glb',tex)
f16(); b738()
