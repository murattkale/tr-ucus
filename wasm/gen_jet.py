#!/usr/bin/env python3
"""F-16 sınıfı avcı ve 737-800 sınıfı yolcu uçağı uçuş modellerini üretir.
Kaynak: ölçü, ağırlık ve itki yayımlanmış uçak verileri; F-16 türevleri NASA TP-1538 ile
Stevens & Lewis "Aircraft Control and Simulation" değerlerine yakın sadeleştirme; yolcu uçağı Roskam jet nakliye türevleri.
Çalıştır: python3 wasm/gen_jet.py public/fdm"""
import math,sys,os
R=math.pi/180; M=39.3701
P=lambda s:f'<property>{s}</property>'
V=lambda v:f'<value>{v}</value>'
def tab(var,pts): return f'<table><independentVar>{var}</independentVar><tableData>\n'+'\n'.join(f'{a:.5f} {b:.5f}' for a,b in pts)+'\n</tableData></table>'
def tab2(rv,cv,cols,rows): return (f'<table><independentVar lookup="row">{rv}</independentVar><independentVar lookup="column">{cv}</independentVar><tableData>\n  '+' '.join(map(str,cols))+'\n'+'\n'.join(f'{a:.5f} '+' '.join(f'{x:.5f}' for x in v) for a,v in rows)+'\n</tableData></table>')
def fn(name,*parts): return f'<function name="aero/coefficient/{name}"><product>{"".join(parts)}</product></function>\n'
q,S,b,c=P('aero/qbar-psf'),P('metrics/Sw-sqft'),P('metrics/bw-ft'),P('metrics/cbarw-ft')
al,be=P('aero/alpha-rad'),P('aero/beta-rad'); bi,ci=P('aero/bi2vel'),P('aero/ci2vel'); mach='velocities/mach'
p_,q_,r_=(P(f'velocities/{x}-aero-rad_sec') for x in 'pqr'); de,da,dr=P('fcs/elevator-pos-rad'),P('fcs/aileron-pos-rad'),P('fcs/rudder-pos-rad')
gear,sb=P('gear/gear-pos-norm'),P('fcs/speedbrake-pos-norm')
def bogey(n,x,y,z,k,d,steer,br,mu): return f'''<contact type="BOGEY" name="{n}"><location unit="IN"><x>{x*M:.1f}</x><y>{y*M:.1f}</y><z>{z*M:.1f}</z></location>
<static_friction>{mu}</static_friction><dynamic_friction>{mu*.75:.2f}</dynamic_friction><rolling_friction>0.018</rolling_friction><spring_coeff unit="LBS/FT">{k}</spring_coeff><damping_coeff unit="LBS/FT/SEC">{d}</damping_coeff><damping_coeff_rebound unit="LBS/FT/SEC">{d*2}</damping_coeff_rebound><max_steer unit="DEG">{steer}</max_steer><brake_group>{br}</brake_group><retractable>1</retractable></contact>'''
def hard(n,x,y,z,k): return f'''<contact type="STRUCTURE" name="{n}"><location unit="IN"><x>{x*M:.1f}</x><y>{y*M:.1f}</y><z>{z*M:.1f}</z></location><static_friction>0.4</static_friction><dynamic_friction>0.4</dynamic_friction><spring_coeff unit="LBS/FT">{k}</spring_coeff><damping_coeff unit="LBS/FT/SEC">{k//10}</damping_coeff></contact>'''
def surf(n,cmd,lo,hi): return f'<channel name="{n}"><aerosurface_scale name="{n} aci"><input>fcs/{cmd}</input><range><min>{lo*R:.5f}</min><max>{hi*R:.5f}</max></range><output>fcs/{n}-pos-rad</output></aerosurface_scale></channel>'
def kin(n,cmd,st,out): return f'<channel name="{n}"><kinematic name="{n} hareketi"><input>{cmd}</input><traverse>'+''.join(f'<setting><position>{a}</position><time>{t}</time></setting>' for a,t in st)+f'</traverse><output>{out}</output></kinematic></channel>'

def ucak(u):
    a=u['a']; cg=u['cg']; loc=lambda t:f'<location name="{t}" unit="IN"><x>{cg[0]*M:.1f}</x><y>0</y><z>{cg[1]*M:.1f}</z></location>'
    aero=f'''<function name="aero/cl-wing"><sum>{tab('aero/alpha-rad',[(d*R,v) for d,v in a['cl']])}<product>{tab('fcs/flap-pos-deg',a['dclf'])}{tab('aero/alpha-rad',[(-10*R,1),(u['kirik']*R,1),((u['kirik']+12)*R,.3),(90*R,0)])}</product></sum></function>
<axis name="LIFT">
{fn('CLwing',q,S,P('aero/cl-wing'),tab2('aero/h_b-mac-ft',mach,[0,.8],[(0,[1.10,1.10]),(.2,[1.05,1.05]),(.5,[1.02,1.02]),(1.1,[1,1])]),f'<sum><value>1</value><product>{sb}<value>{-a["sbl"]}</value></product></sum>',tab(mach,a['clm']))}{fn('CLq',q,S,q_,ci,V(a['clq']))}{fn('CLde',q,S,de,V(a['clde']))}</axis>
<axis name="DRAG">
{fn('CD0',q,S,tab(mach,a['cd0']))}{fn('CDi',q,S,P('aero/cl-wing'),P('aero/cl-wing'),tab(mach,a['k']),tab('aero/h_b-mac-ft',[(0,.5),(.2,.68),(.5,.86),(1.1,1)]))}{fn('CDsep',q,S,tab('aero/alpha-rad',[(d*R,v) for d,v in a['sep']]))}{fn('CDflap',q,S,tab('fcs/flap-pos-deg',a['cdf']))}{fn('CDgear',q,S,gear,V(a['cdg']))}{fn('CDsb',q,S,sb,V(a['cdsb']))}{fn('CDbeta',q,S,f'<abs>{be}</abs>',V(.2))}</axis>
<axis name="SIDE">
{fn('CYb',q,S,be,V(a['cyb']))}{fn('CYdr',q,S,dr,V(-a['cydr']))}</axis>
<axis name="ROLL">
{fn('Clb',q,S,b,be,V(a['clb']))}{fn('Clp',q,S,b,bi,p_,V(a['clp']))}{fn('Clr',q,S,b,bi,r_,V(.12))}{fn('Clda',q,S,b,da,V(a['clda']),tab(mach,a['etk']))}{fn('Cldr',q,S,b,dr,V(-.012))}</axis>
<axis name="PITCH">
{fn('Cm0',q,S,c,V(a['cm0']))}{fn('Cma',q,S,c,tab2('aero/alpha-rad',mach,[.8,1.2],[(d*R,[x,x+a['cmas']*d*R]) for d,x in a['cma']]))}{fn('Cmq',q,S,c,ci,q_,V(a['cmq']))}{fn('Cmadot',q,S,c,ci,P('aero/alphadot-rad_sec'),V(a['cmad']))}{fn('Cmde',q,S,c,de,V(a['cmde']),tab(mach,a['etk']))}{fn('Cmflap',q,S,c,tab('fcs/flap-pos-deg',a['cmf']))}</axis>
<axis name="YAW">
{fn('Cnb',q,S,b,be,V(a['cnb']))}{fn('Cnr',q,S,b,bi,r_,V(a['cnr']))}{fn('Cnp',q,S,b,bi,p_,V(-.02))}{fn('Cndr',q,S,b,dr,V(a['cndr']))}</axis>'''
    n=len(u['motor']); T=u['teker']; tw=u['yakit']/2
    eng=''.join(f'<engine file="{u["id"]}m"><feed>0</feed><feed>1</feed><thruster file="direct"><location unit="IN"><x>{x*M:.1f}</x><y>{y*M:.1f}</y><z>{cg[1]*M:.1f}</z></location><orient unit="DEG"><roll>0</roll><pitch>0</pitch><yaw>0</yaw></orient></thruster></engine>' for x,y in u['motor'])
    tank=f'<tank type="FUEL"><location unit="IN"><x>{cg[0]*M:.1f}</x><y>0</y><z>{cg[1]*M:.1f}</z></location><capacity unit="LBS">{tw}</capacity><contents unit="LBS">{tw}</contents></tank>'
    x=f'''<?xml version="1.0"?>
<fdm_config name="{u['ad']}" version="2.0" release="BETA">
<fileheader><author>tr-ucus</author><filecreationdate>2026-12-31</filecreationdate><version>1</version><description>wasm/gen_jet.py ile uretildi</description></fileheader>
<metrics><wingarea unit="FT2">{u['S']}</wingarea><wingspan unit="FT">{u['b']}</wingspan><chord unit="FT">{u['c']}</chord><htailarea unit="FT2">0</htailarea><htailarm unit="FT">0</htailarm><vtailarea unit="FT2">0</vtailarea><vtailarm unit="FT">0</vtailarm>{loc('AERORP')}{loc('EYEPOINT')}{loc('VRP')}</metrics>
<mass_balance><ixx unit="SLUG*FT2">{u['I'][0]}</ixx><iyy unit="SLUG*FT2">{u['I'][1]}</iyy><izz unit="SLUG*FT2">{u['I'][2]}</izz><emptywt unit="LBS">{u['W']}</emptywt>{loc('CG')}</mass_balance>
<ground_reactions>{bogey('Burun',*T['burun'],T['kb'],T['cb'],T['don'],'NONE',T['mu'])}{bogey('Sol',T['ana'][0],-T['ana'][1],T['ana'][2],T['ka'],T['ca'],0,'LEFT',T['mu'])}{bogey('Sag',*T['ana'],T['ka'],T['ca'],0,'RIGHT',T['mu'])}
{''.join(hard(k,*v,T['ka']) for k,v in u['sert'])}</ground_reactions>
<propulsion>{eng}{tank}{tank}</propulsion>
<flight_control name="fbw">{surf('elevator','elevator-cmd-norm',-25,25)}{surf('aileron','aileron-cmd-norm',-21.5,21.5)}{surf('rudder','rudder-cmd-norm',-25,25)}
{kin('flap','fcs/flap-cmd-norm',[(0,0),(10,u['tf']),(20,u['tf']),(30,u['tf'])],'fcs/flap-pos-deg')}{kin('takim','gear/gear-cmd-norm',[(0,0),(1,u['tt'])],'gear/gear-pos-norm')}{kin('hfren','fcs/speedbrake-cmd-norm',[(0,0),(1,1)],'fcs/speedbrake-pos-norm')}</flight_control>
<aerodynamics>{aero}</aerodynamics>
</fdm_config>'''
    m=u['tepki']; alt=[0,10000,20000,30000,36000,45000,55000]
    def tf(name,f): return f'<function name="{name}">'+tab2(mach,'atmosphere/density-altitude',alt,[(mm,[f(mm,h) for h in alt]) for mm in (0,.3,.6,.9,1.2,1.5,1.8,2.1,2.5)])+'</function>'
    sg=lambda h:(1-6.8756e-6*h)**4.2561 if h<36089 else .2971*math.exp(-(h-36089)/20806)
    e=f'''<?xml version="1.0"?>
<turbine_engine name="{u['id']} motoru"><milthrust unit="LBS">{m['mil']}</milthrust>'''+(f'<maxthrust unit="LBS">{m["max"]}</maxthrust>' if m['max'] else '')+f'''<bypassratio>{m['bpr']}</bypassratio><tsfc>{m['tsfc']}</tsfc><atsfc>{m['atsfc']}</atsfc><idlen1>{m['i1']}</idlen1><idlen2>{m['i2']}</idlen2><maxn1>100</maxn1><maxn2>100</maxn2><augmented>{int(bool(m['max']))}</augmented><augmethod>{2 if m['max'] else 0}</augmethod><injected>0</injected>
{tf('IdleThrust',lambda mm,h:max(-.05,.04*sg(h)-.06*mm*sg(h)))}{tf('MilThrust',lambda mm,h:max(.01,sg(h)**.75*m['fm'](mm)))}{tf('AugThrust',lambda mm,h:max(.01,sg(h)**.78*(m['fa'](mm)-1.25*max(0,mm-.95)*max(0,sg(h)-.35)/.65))) if m['max'] else ''}</turbine_engine>'''
    k=sys.argv[1]; os.makedirs(f'{k}/aircraft/{u["id"]}',exist_ok=True); open(f'{k}/aircraft/{u["id"]}/{u["id"]}.xml','w').write(x); open(f'{k}/engine/{u["id"]}m.xml','w').write(e); open(f'{k}/engine/direct.xml','w').write('<?xml version="1.0"?>\n<direct name="Direct"></direct>\n')

# ölçüler metre: x burundan geriye, y sağa, z yukarı (wasm/gen_jet_model.py ile aynı eksen)
ucak(dict(id='f16tr',ad='F-16 sinifi',S=300,b=31,c=11.32,W=20300,yakit=5600,I=(9500,55800,63100),cg=(9.2,-.1),kirik=22,tf=1,tt=3,
 motor=[(13.5,0)],tepki=dict(mil=17800,max=29000,bpr=.7,tsfc=.72,atsfc=1.95,i1=30,i2=60,fm=lambda m:1-.32*m+.36*m*m-.12*m**3 if m<1.4 else max(.1,1.0-.55*(m-1.4)),fa=lambda m:1-.12*m+.27*m*m+.02*m**3 if m<1.9 else max(.1,1.88-.9*(m-1.9))),
 teker=dict(burun=(5.75,0,-2.17),ana=(9.85,1.18,-2.2),kb=16000,cb=1700,ka=36000,ca=3000,don=22,mu=.62),
 sert=[('Kuyruk',(14.3,0,-.75)),('SolKanat',(11,-4.8,.05)),('SagKanat',(11,4.8,.05)),('Burun2',(0,0,-.1)),('Govde',(8,0,-1.25)),('Kabin',(4.6,0,1.3)),('Dumen',(13.6,0,3))],
 a=dict(cl=[(-180,0),(-90,0),(-45,-1.1),(-20,-1.05),(-10,-.66),(0,.04),(5,.40),(10,.78),(15,1.14),(20,1.42),(25,1.62),(30,1.72),(35,1.68),(45,1.35),(60,.95),(90,0),(180,0)],dclf=[(0,0),(20,.24),(30,.24)],clm=[(0,1),(.8,1.06),(1,1.18),(1.2,1.05),(1.6,.82),(2.1,.64)],sbl=.05,clq=3.5,clde=.55,
  cd0=[(0,.0175),(.8,.0180),(.9,.0205),(.96,.030),(1.05,.0425),(1.2,.0430),(1.5,.0395),(2,.0350),(2.4,.0345)],k=[(0,.125),(.8,.13),(1.0,.17),(1.3,.24),(2,.38)],sep=[(-180,.1),(-90,1.6),(-25,.12),(-15,0),(14,0),(20,.05),(28,.18),(35,.35),(60,1.1),(90,1.7),(180,.1)],cdf=[(0,0),(20,.022),(30,.022)],cdg=.03,cdsb=.055,
  cyb=-1.1,cydr=.17,clb=-.09,clp=-.34,clda=.11,etk=[(0,1),(.9,1),(1.1,.75),(1.6,.5),(2.1,.38)],cm0=.0,cma=[(-90,.7),(-25,.12),(0,0),(18,-.05),(25,-.16),(35,-.40),(60,-.7),(90,-.8)],cmas=-.45,cmq=-5.2,cmad=-1.5,cmde=-.68,cmf=[(0,0),(20,-.02)],cnb=.24,cnr=-.38,cndr=.085)))
ucak(dict(id='b738tr',ad='737-800 sinifi',S=1341,b=117.4,c=13,W=112000,yakit=22000,I=(620000,1450000,1960000),cg=(18.6,-.4),kirik=12,tf=5,tt=8,
 motor=[(13.6,-4.83),(13.6,4.83)],tepki=dict(mil=26300,max=0,bpr=5.1,tsfc=.38,atsfc=0,i1=21,i2=58,fm=lambda m:max(.08,1-.78*m+.40*m*m),fa=None),
 teker=dict(burun=(4.3,0,-3.52),ana=(20.0,2.86,-3.6),kb=62000,cb=15000,ka=190000,ca=17000,don=30,mu=.5),
 sert=[('Kuyruk',(33.5,0,-.75)),('SolKanat',(23,-17.5,.6)),('SagKanat',(23,17.5,.6)),('Burun2',(1,0,-1)),('Govde',(18,0,-2.1)),('SolMotor',(13,-4.83,-2.95)),('SagMotor',(13,4.83,-2.95))],
 a=dict(cl=[(-180,0),(-90,0),(-30,-.8),(-14,-1.0),(-8,-.52),(0,.26),(5,.75),(10,1.22),(12.5,1.41),(15,1.46),(18,1.30),(25,1.0),(45,1.0),(90,0),(180,0)],dclf=[(0,0),(10,.42),(20,.80),(30,1.12)],clm=[(0,1),(.7,1.12),(.82,1.16),(.95,.9)],sbl=.45,clq=6,clde=.35,
  cd0=[(0,.0190),(.7,.0195),(.78,.0215),(.82,.027),(.86,.045),(.92,.085),(1,.13)],k=[(0,.040),(.75,.041),(.85,.055)],sep=[(-180,.1),(-90,1.8),(-20,.15),(-12,0),(12,0),(16,.05),(22,.20),(45,.9),(90,1.9),(180,.1)],cdf=[(0,0),(10,.012),(20,.030),(30,.062)],cdg=.018,cdsb=.045,
  cyb=-.85,cydr=.2,clb=-.13,clp=-.46,clda=.13,etk=[(0,1),(.8,.95),(.95,.7)],cm0=.05,cma=[(-90,1),(-15,.30),(0,0),(12,-.24),(20,-.50),(45,-.9),(90,-1.1)],cmas=-.5,cmq=-20,cmad=-7,cmde=-1.35,cmf=[(0,0),(10,-.05),(20,-.10),(30,-.14)],cnb=.15,cnr=-.24,cndr=.095)))
