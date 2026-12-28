#!/usr/bin/env python3
"""C172 dış modelini (GLB) üretir: python3 wasm/gen_model.py public/c172.glb
Girdi eksenleri JSBSim yapısal çerçevesi (inç: x geri, y sağ, z yukarı)."""
import sys,json,struct,math
CG=(45.7,37); I=.0254
def T(p): x,y,z=p; return (-y*I,(z-CG[1])*I,(CG[0]-x)*I)       # glTF: x sol, y yukarı, z ileri
mats=[('beyaz',(1,1,1,1),.0,.24),('lacivert',(.05,.13,.34,1),.0,.24),('cam',(.05,.08,.11,1),.2,.08),('koyu',(.04,.04,.045,1),0,.8),('metal',(.55,.56,.58,1),.8,.4),('disk',(.12,.12,.12,.10),0,1),('kirmizi',(.9,.05,.04,1),0,.2),('yesil',(.04,.7,.2,1),0,.2)]
buf=bytearray(); views=[]; accs=[]; meshes=[]; nodes=[]
def acc(data,fmt,typ,comp,target,mm=False):
    while len(buf)%4: buf.append(0)
    o=len(buf)
    for d in data: buf.extend(struct.pack('<'+fmt,*d))
    views.append(dict(buffer=0,byteOffset=o,byteLength=len(buf)-o,target=target))
    a=dict(bufferView=len(views)-1,componentType=comp,count=len(data),type=typ)
    if mm: a['min']=[min(p[i] for p in data) for i in range(3)]; a['max']=[max(p[i] for p in data) for i in range(3)]
    accs.append(a); return len(accs)-1
# boya dokusu (2048²): üstte sağ ve sol yan, altta kanat ve yatay kuyruk
def UV(mode,p,right):
    x,y,z=p
    if mode=='yan': u=(x+50)/300; return ((1-u if right else u),((95-z)/115*785+(0 if right else 785))/2048)
    if mode=='kanat': return ((y+220)/440,(1570+(x-24)*4.65)/2048)
    if mode=='kuyruk': return ((y+70)*2.63/2048,(1892+(x-201)*2.6)/2048)
    return (1500/2048,1980/2048)
class Part:
    def __init__(s,name,pivot=None): s.orient=True; s.name=name; s.piv=T(pivot) if pivot else (0,0,0); s.g={}; s.uv='duz'
    def grid(s,m,G,wrap=False):
        """G: satır×sütun nokta ızgarası, yumuşak normaller"""
        R,C=len(G),len(G[0])
        # yüzleri dışa baktır: döngüsel kesitlerde kesit merkezine, düz panellerde gövde eksenine göre
        def nrm(i,j): a,b_,c_=G[i][j],G[i+1][j],G[i][j+1]; u=[b_[k]-a[k] for k in range(3)]; v=[c_[k]-a[k] for k in range(3)]; return (u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
        if s.orient:
            loop=C>8; tot=0
            for i in range(R-1):
                q=[sum(p[k] for p in G[i])/C for k in range(3)] if loop else (0,0,35)
                for j in range(C-1): n=nrm(i,j); tot+=sum(n[k]*(G[i][j][k]-q[k]) for k in range(0 if loop else 1,3))
            if tot<0: G=[r[::-1] for r in G]
        P=[[T(p) for p in r] for r in G]; V,N,X,U=s.g.setdefault(m,([],[],[],[])); b=len(V)
        def sub(a,b): return tuple(a[i]-b[i] for i in range(3))
        def cr(a,b): return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
        nn={}; ix={}
        def vid(i,j,sd):
            if (i,j,sd) not in ix: ix[i,j,sd]=len(V); V.append(sub(P[i][j],s.piv)); N.append(nn[i,j]); U.append(UV(s.uv,G[i][j],sd))
            return ix[i,j,sd]
        for i in range(R):
            for j in range(C):
                jl=(j-1)%(C-1) if wrap else max(j-1,0); jr=(j%(C-1))+1 if wrap else min(j+1,C-1)
                n=cr(sub(P[min(i+1,R-1)][j],P[max(i-1,0)][j]),sub(P[i][jr],P[i][jl])); l=math.sqrt(sum(k*k for k in n))
                if l<1e-9: n=(0,0,1 if i==0 else -1); l=1
                nn[i,j]=tuple(k/l for k in n)
        for i in range(R-1):
            for j in range(C-1):
                sd=G[i][j][1]+G[i+1][j][1]+G[i][j+1][1]+G[i+1][j+1][1]>0 if s.uv=='yan' else 0; a,c,d,e=vid(i,j,sd),vid(i+1,j,sd),vid(i,j+1,sd),vid(i+1,j+1,sd); X+=[a,c,d,d,c,e]
    def done(s,parent=None):
        prims=[]
        for m,(V,N,X,U) in s.g.items():
            prims.append(dict(attributes=dict(POSITION=acc(V,'3f','VEC3',5126,34962,True),NORMAL=acc(N,'3f','VEC3',5126,34962),TEXCOORD_0=acc(U,'2f','VEC2',5126,34962)),indices=acc([(i,) for i in X],'H','SCALAR',5123,34963),material=m))
        meshes.append(dict(name=s.name,primitives=prims)); nodes.append(dict(name=s.name,mesh=len(meshes)-1,translation=list(s.piv)))
def ring(x,w,zb,zt,e=2.6,n=28,y0=0):
    r=[]; zc=(zb+zt)/2; h=(zt-zb)/2
    for k in range(n+1):
        t=2*math.pi*k/n; c,s_=math.cos(t),math.sin(t)
        r.append((x,y0+w*math.copysign(abs(c)**(2/e),c),zc+h*math.copysign(abs(s_)**(2/e),s_)))
    return r
def foil(x,ch,y,z,t=.12,n=10,a=0.,b=1.):
    f=lambda u:5*t*(.2969*u**.5-.126*u-.3516*u*u+.2843*u**3-.1036*u**4); us=[a+(b-a)*(1-math.cos(math.pi*k/n))/2 for k in range(n+1)]
    cam=lambda u:.02*(1-(2*u-.8)**2)
    return [(x+u*ch,y,z+(cam(u)+f(u))*ch) for u in reversed(us)]+[(x+u*ch,y,z+(cam(u)-f(u))*ch) for u in us]+[(x+us[-1]*ch,y,z+(cam(us[-1])+f(us[-1]))*ch)]
def rod(p,m,a,b,r,flat=1):
    dx,dy,dz=(b[i]-a[i] for i in range(3)); G=[]
    for q in(a,b):
        if abs(dx)>max(abs(dy),abs(dz)): G.append([(q[0],q[1]+r*math.cos(t),q[2]+r*math.sin(t)) for t in [2*math.pi*k/8 for k in range(9)]])
        else:
            l=math.hypot(dy,dz); u=(dz/l,-dy/l); G.append([(q[0]+r*flat*math.cos(t),q[1]+u[0]*r*math.sin(t),q[2]+u[1]*r*math.sin(t)) for t in [2*math.pi*k/8 for k in range(9)]])
    p.orient=False; p.grid(m,G); p.grid(m,G[::-1]); p.orient=True
B=Part('govde'); B.uv='yan'
B.grid(0,[ring(*r) for r in [(-38,1,32,34,2),(-37,14,20,45,2.4),(-30,18,12,49),(-10,20,7,51),(4,21,4,52),(14,21.5,3,54),(28,22,2,65,3.4),(50,22,2,67,3.4),(80,21,4,66,3.2),(100,18,9,60,2.8),(130,13,16,54,2.4),(170,8.5,25,50,2.2),(215,4.5,33,47,2),(245,1.5,38,45,2)]],True)
# cam ve boya şeritleri: gövdenin hafif dışına
def patch(m,pts): B.grid(m,pts)
for s in(1,-1):
    o=[[(x,s*(w+.5),zb),(x+dx,s*(w-.8),zt)] for x,dx,w,zb,zt in [(20,8,22,47,60),(48,0,22.3,45,62)]]; o2=[[(x,s*(w+.5),zb),(x,s*(w-.6),zt)] for x,w,zb,zt in [(52,22.3,45,62),(80,21.3,45,60)]]
    for q in(o,o2): patch(2,q if s<0 else [r[::-1] for r in q])
    continue
    st=[[(x,s*(w+.45),z),(x,s*(w+.45),z+5)] for x,w,z in [(-30,18,28),(0,20.6,27),(50,22,27),(80,21,29),(100,18,31),(130,13,33),(170,8.5,35),(215,4.6,38)]]
    patch(1,st if s<0 else [r[::-1] for r in st])
patch(2,[[(15,-19,54.3),(15,-10,55),(15,0,55.2),(15,10,55),(15,19,54.3)][::-1],[(29,-18,65),(29,-10,66),(29,0,66.2),(29,10,66),(29,18,65)][::-1]])
W=lambda y:(26+max(0,abs(y)-100)*.05, 64-max(0,abs(y)-100)*.16, 62+abs(y)*.03)
def wing(p,m,y0,y1,a,b,steps=4):
    G=[]
    for k in range(steps+1):
        y=y0+(y1-y0)*k/steps; x,c,z=W(y); G.append(foil(x,c,y,z,.12,10,a,b))
    o=p.uv; p.uv='kanat'; p.grid(m,G if y1<y0 else G[::-1]); p.uv=o
for s in(1,-1):
    a,b=(0,216) if s>0 else (-216,0)
    wing(B,0,s*0,s*20,0,1,1); wing(B,0,s*20,s*205,0,.76,6); wing(B,1,s*205,s*216,0,1,2)
    for y in(.01,): pass
    x,c,z=W(216); f=foil(x,c,s*216,z); mid=[(q[0],s*217.5,z+1) for q in f]; B.grid(1,[f,mid] if s<0 else [mid,f])
    rod(B,0,(48,s*20,6),(46,s*98,63),1.8,2.4)                      # payanda
    rod(B,0,(56,s*14,6),(58.2,s*48,-11),1.6,2)                     # iniş takımı bacağı
    def wheel(x,y,z,r,w): 
        G=[[(x+rr*math.cos(t),yy,z+rr*math.sin(t)) for t in [2*math.pi*k/16 for k in range(17)]] for yy,rr in((y-w,0.01),(y-w,r*.8),(y-w*.6,r),(y+w*.6,r),(y+w,r*.8),(y+w,.01))]; B.orient=False; B.grid(3,G); B.grid(3,[r[::-1] for r in G]); B.orient=True
    wheel(58.2,s*50.25,-10.5,8,3)
wheel(-6.8,0,-12.5,7,2.5); rod(B,4,(-6.8,0,-9),(-6.8,0,10),1.5)
def stab(p,m,y0,y1,a,b):
    o=p.uv; p.uv='kuyruk'; p.grid(m,[foil(205+abs(y)*.10,46-abs(y)*.18,y,43,.09,8,a,b) for y in ((y0,y1) if y1<y0 else (y1,y0))]); p.uv=o
stab(B,0,0,68,0,.62); stab(B,0,0,-68,0,.62)
def fin(p,m,a,b):
    G=[]
    for z,x,c in((44,205,58),(66,222,45),(86,238,32)):
        f=foil(x,c,0,0,.09,8,a,b); G.append([(q[0],q[2]*1.0-.0,z) for q in f])
    o=p.uv; p.uv='yan'; p.grid(m,G); p.uv=o
fin(B,0,0,.6); B.grid(0,[[(150,0,51),(150,0,51)],[(212,1.2,46),(212,1.2,53)]]); B.grid(0,[[(212,-1.2,46),(212,-1.2,53)],[(150,0,51),(150,0,51)]])
# küçük parçalar: antenler, egzoz, pitot, basamak, seyir ve çakar ışıkları
B.uv='duz'
rod(B,4,(70,6,68),(76,6,82),.35); rod(B,4,(95,-5,61),(101,-5,73),.35); rod(B,3,(-8,9,8),(2,10,-1),1.5); rod(B,4,(38,-95,62),(24,-95,60),.45); rod(B,3,(26,-7,2),(28,-7,-6),.5); rod(B,4,(232,0,86),(234,0,90),.9)
for s,m in((1,7),(-1,6)): x,c,z=W(216); rod(B,m,(x+6,s*216.5,z+1.5),(x+13,s*216.5,z+1.5),1.1)
rod(B,6,(236,0,89),(236,0,92),1.2)
B.done()
for s,n in((1,'sag'),(-1,'sol')):
    p=Part('flap_'+n,(26+64*.77,s*60,64)); wing(p,0,s*22,s*100,.765,1,2); p.done()
    x,c,z=W(150); p=Part('kanatcik_'+n,(x+c*.77,s*150,z+1)); wing(p,0,s*102,s*203,.765,1,3); p.done()
p=Part('elevator',(205+46*.63,0,43.5)); stab(p,0,4,68,.625,1); stab(p,0,-4,-68,.625,1); p.done()
p=Part('dumen',(238,0,60)); fin(p,0,.605,1); p.done()
p=Part('pervane',(-40,0,33)); H=(-40,0,33)
p.grid(1,[ring(x,r,33-r,33+r,2,16) for x,r in((-49,.05),(-46,3.5),(-42,5.5),(-37,6.5))],True)
for s in(1,-1):
    G=[]
    for r,c,a in((5,5,50),(15,6.5,35),(28,6,22),(37.5,3.5,16)):
        a=math.radians(a); G.append([(-40+s*0+k*c/2*math.sin(a),s*k*c/2*math.cos(a),33+s*r) for k in(-1,1)])
    p.orient=False; p.grid(3,G); p.grid(3,[g[::-1] for g in G]); p.orient=True
p.done()
p=Part('disk',H); G=[[(-40,r*math.cos(t),33+r*math.sin(t)) for t in [2*math.pi*k/32 for k in range(33)]] for r in(6,37.5)]; p.orient=False; p.grid(5,G); p.grid(5,G[::-1]); p.done()
# kokpit iç çerçevesi: yalnızca içeriden görünüşte çizilir
p=Part('kokpit',(0,0,0)); p.orient=False
def box(m,a,b,w,h):
    dx=[b[i]-a[i] for i in range(3)]; l=math.sqrt(sum(k*k for k in dx)); d=[k/l for k in dx]; r=(0,0,1) if abs(d[2])<.9 else (1,0,0)
    u=[d[1]*r[2]-d[2]*r[1],d[2]*r[0]-d[0]*r[2],d[0]*r[1]-d[1]*r[0]]; n=math.sqrt(sum(k*k for k in u)); u=[k/n for k in u]; v=[u[1]*d[2]-u[2]*d[1],u[2]*d[0]-u[0]*d[2],u[0]*d[1]-u[1]*d[0]]
    q=lambda p,i,j:tuple(p[k]+u[k]*i*w/2+v[k]*j*h/2 for k in range(3)); c=[(-1,-1),(1,-1),(1,1),(-1,1)]
    for i in range(4):
        e,f=c[i],c[(i+1)%4]; G=[[q(a,*e),q(a,*f)],[q(b,*e),q(b,*f)]]; p.grid(m,G); p.grid(m,[g[::-1] for g in G])
for s in(1,-1):
    box(3,(13,s*20.5,48),(33,s*17.5,74),1.7,2.6); box(3,(33,s*17.5,74),(66,s*18,75.5),2.2,2.2); box(3,(13,s*20.8,48.5),(66,s*21.6,48.5),1.6,2.4); box(3,(58,s*21.2,48),(56,s*18,75),3,2.6)
box(3,(33,-17.5,74.4),(33,17.5,74.4),2.2,2.2); box(4,(20,0,49),(33,0,74),.45,.45)
box(3,(31,-.8,71.5),(31,.8,71.5),1.6,1.8); box(3,(35,-15,73),(35,-4,73),.7,5); box(3,(35,4,73),(35,15,73),.7,5)
p.done()
while len(buf)%4: buf.append(0)
img=open(sys.argv[2],'rb').read(); views.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(img))); buf.extend(img)
while len(buf)%4: buf.append(0)
g=dict(images=[dict(bufferView=len(views)-1,mimeType='image/jpeg')],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)],textures=[dict(source=0,sampler=0)],asset=dict(version='2.0',generator='tr-ucus'),scene=0,scenes=[dict(nodes=[len(nodes)])],nodes=nodes+[dict(name='ucak',children=list(range(len(nodes))))],meshes=meshes,accessors=accs,bufferViews=views,buffers=[dict(byteLength=len(buf))],
 materials=[dict(name=n,pbrMetallicRoughness=dict(baseColorFactor=c,metallicFactor=m,roughnessFactor=r,**(dict(baseColorTexture=dict(index=0)) if n in('beyaz','lacivert') else {})),**(dict(alphaMode='BLEND') if c[3]<1 else {})) for n,c,m,r in mats])
j=json.dumps(g,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
open(sys.argv[1],'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf))
