#!/usr/bin/env python3
"""C172 sınıfı uçak modelini üretir.
Katsayılar: J. Roskam, "Airplane Flight Dynamics" ve NASA CR-96008'de yayımlanan
C172 kararlılık türevleri. Performans, 172P uçuş el kitabına göre ayarlandı.
Çalıştır: python3 wasm/gen_c172.py > public/fdm/aircraft/c172tr/c172tr.xml"""
import math
R=math.pi/180
def tab(var,pts): return f'<table><independentVar>{var}</independentVar><tableData>\n'+'\n'.join(f'{a:.5f} {b:.5f}' for a,b in pts)+'\n</tableData></table>'
def tab2(rv,cv,cols,rows): return (f'<table><independentVar lookup="row">{rv}</independentVar><independentVar lookup="column">{cv}</independentVar><tableData>\n'
  +'  '+' '.join(map(str,cols))+'\n'+'\n'.join(f'{a:.5f} '+' '.join(f'{x:.5f}' for x in v) for a,v in rows)+'\n</tableData></table>')
P=lambda s:f'<property>{s}</property>'
V=lambda v:f'<value>{v}</value>'
def fn(name,*parts): return f'<function name="aero/coefficient/{name}"><product>{"".join(parts)}</product></function>\n'
q,S,b,c=P('aero/qbar-psf'),P('metrics/Sw-sqft'),P('metrics/bw-ft'),P('metrics/cbarw-ft')
al,be=P('aero/alpha-rad'),P('aero/beta-rad'); qt=P('aero/qbar-tail')
bi,ci=P('aero/bi2vel'),P('aero/ci2vel')
p_,q_,r_=(P(f'velocities/{x}-aero-rad_sec') for x in 'pqr')
de,da,dr=P('fcs/elevator-pos-rad'),P('fcs/aileron-pos-rad'),P('fcs/rudder-pos-rad')

# --- taşıma eğrisi: 0/10/20/30 derece flap, stall ve sonrası (düz levha) ---
CLA=4.75; CL0=0.30; dCL={0:0,10:.18,20:.33,30:.44}; CLM={0:1.50,10:1.63,20:1.74,30:1.83}
def CL(a,f):
    plate=lambda x:1.05*math.sin(2*x)
    lin=CL0+dCL[f]+CLA*a; m=CLM[f]; neg=-0.95+dCL[f]*.4
    if a>=0 or lin>neg:
        astall=(m-CL0-dCL[f])/CLA+2.2*R          # yuvarlanan tepe
        if a<=astall:
            knee=m-.16
            if lin<=knee: return lin
            t=(lin-knee)/(m+CLA*2.2*R-knee); return knee+(m-knee)*(1-(1-t)**1.7) if t<1 else m
        t=min(1,(a-astall)/(9*R)); post=max(plate(a),0) if a<math.pi/2 else plate(a)
        s=t*t*(3-2*t); return m*(1-s)+(post*.95)*s
    t=min(1,(neg-lin)/(CLA*10*R)); return neg*(1-t)+plate(a)*t
deg=[-180,-150,-120,-90,-60,-45,-30,-20,-16,-12,-8,-4,0,4,8,10,11,12,13,14,15,16,17,18,19,20,22,24,27,30,38,45,60,90,120,150,180]
cl=tab2('aero/alpha-rad','fcs/flap-pos-deg',[0,10,20,30],[(d*R,[CL(d*R,f) for f in(0,10,20,30)]) for d in deg])
sep=lambda d:1.7*math.sin(d*R)**2*min(1,max(0,(abs(d)-13)/10))
cdsep=tab('aero/alpha-rad',[(d*R,sep(d)) for d in deg])
kge=tab('aero/h_b-mac-ft',[(0,.42),(.1,.50),(.2,.62),(.3,.71),(.4,.78),(.5,.84),(.6,.89),(.8,.95),(1,.98),(1.2,1)])
lge=tab('aero/h_b-mac-ft',[(0,1.12),(.1,1.09),(.2,1.06),(.3,1.04),(.5,1.02),(.8,1.005),(1.1,1)])
# yatış sönümü: stall'da işaret değiştirir -> kanat düşmesi ve vril
clp=tab('aero/alpha-rad',[(0,-.47),(12*R,-.47),(15*R,-.30),(17*R,.04),(20*R,.12),(25*R,.03),(32*R,-.12),(60*R,-.2)])
clda=tab('aero/alpha-rad',[(0,.178),(12*R,.178),(17*R,.085),(25*R,.05),(60*R,.03)])
cma=tab('aero/alpha-rad',[(-math.pi,.4),(-math.pi/2,.75),(-20*R,.33),(0,0),(12*R,-.186),(16*R,-.27),(20*R,-.40),(30*R,-.55),(math.pi/2,-.8),(math.pi,-.4)])
eff=tab('aero/alpha-rad',[(-20*R,.8),(-10*R,1),(14*R,1),(22*R,.75),(40*R,.5)])
flapcd=tab('fcs/flap-pos-deg',[(0,0),(10,.010),(20,.024),(30,.043)])
flapcm=tab('fcs/flap-pos-deg',[(0,0),(10,-.030),(20,-.050),(30,-.060)])

aero=f'''
<function name="aero/qbar-tail"><sum>{q}<product><value>0.45</value><quotient><max><property>propulsion/engine/thrust-lbs</property><value>0</value></max><value>30.68</value></quotient></product></sum></function>
<function name="aero/cl-wing">{cl}</function>
<axis name="LIFT">
{fn('CLwing',q,S,P('aero/cl-wing'),lge)}{fn('CLadot',q,S,P('aero/alphadot-rad_sec'),ci,V(1.7))}{fn('CLq',q,S,q_,ci,V(3.9))}{fn('CLde',qt,S,de,V(.43))}</axis>
<axis name="DRAG">
{fn('CD0',q,S,V(.0340))}{fn('CDi',q,S,P('aero/cl-wing'),P('aero/cl-wing'),V(.0590),kge)}{fn('CDsep',q,S,cdsep)}{fn('CDflap',q,S,flapcd)}{fn('CDbeta',q,S,f'<abs>{be}</abs>',V(.17))}{fn('CDde',q,S,f'<abs>{de}</abs>',V(.03))}</axis>
<axis name="SIDE">
{fn('CYb',q,S,be,V(-.31))}{fn('CYp',q,S,bi,p_,V(-.037))}{fn('CYr',q,S,bi,r_,V(.21))}{fn('CYdr',qt,S,dr,V(-.187))}</axis>
<axis name="ROLL">
{fn('Clb',q,S,b,be,V(-.089))}{fn('Clp',q,S,b,bi,p_,clp)}{fn('Clr',q,S,b,bi,r_,tab('aero/cl-wing',[(0,.04),(.3,.096),(1.5,.30)]))}{fn('Clda',q,S,b,da,clda)}{fn('Cldr',qt,S,b,dr,V(-.0147))}</axis>
<axis name="PITCH">
{fn('Cm0',q,S,c,V(.052))}{fn('Cma',q,S,c,cma)}{fn('Cmq',q,S,c,ci,q_,V(-12.4))}{fn('Cmadot',q,S,c,ci,P('aero/alphadot-rad_sec'),V(-5.2))}{fn('Cmde',qt,S,c,de,V(-1.122),eff)}{fn('Cmflap',q,S,c,flapcm)}</axis>
<axis name="YAW">
{fn('Cnb',q,S,b,be,V(.065))}{fn('Cnp',q,S,b,bi,p_,tab('aero/cl-wing',[(0,0),(.3,-.03),(1.5,-.14)]))}{fn('Cnr',q,S,b,bi,r_,V(-.099))}{fn('Cnda',q,S,b,da,tab('aero/cl-wing',[(0,-.002),(.3,-.0104),(1.5,-.05)]))}{fn('Cndr',qt,S,b,dr,V(.0657))}{fn('Nswirl',P('propulsion/engine/thrust-lbs'),V(-.20))}{fn('Nfinoffset',q,S,b,V(.00032))}</axis>'''

def bogey(n,x,y,z,k,d,steer,br): return f'''<contact type="BOGEY" name="{n}"><location unit="IN"><x>{x}</x><y>{y}</y><z>{z}</z></location>
<static_friction>0.7</static_friction><dynamic_friction>0.5</dynamic_friction><rolling_friction>0.025</rolling_friction>
<spring_coeff unit="LBS/FT">{k}</spring_coeff><damping_coeff unit="LBS/FT/SEC">{d}</damping_coeff><damping_coeff_rebound unit="LBS/FT/SEC">{d*2}</damping_coeff_rebound>
<max_steer unit="DEG">{steer}</max_steer><brake_group>{br}</brake_group><retractable>0</retractable></contact>'''
def hard(n,x,y,z): return f'''<contact type="STRUCTURE" name="{n}"><location unit="IN"><x>{x}</x><y>{y}</y><z>{z}</z></location>
<static_friction>0.4</static_friction><dynamic_friction>0.4</dynamic_friction><spring_coeff unit="LBS/FT">9000</spring_coeff><damping_coeff unit="LBS/FT/SEC">900</damping_coeff></contact>'''
def pm(n,w,x,y,z): return f'<pointmass name="{n}"><weight unit="LBS">{w}</weight><location unit="IN"><x>{x}</x><y>{y}</y><z>{z}</z></location></pointmass>'
def tank(y): return f'<tank type="FUEL"><location unit="IN"><x>48</x><y>{y}</y><z>59</z></location><capacity unit="LBS">120</capacity><contents unit="LBS">120</contents></tank>'
def surf(n,cmd,lo,hi,trim=None):
    inp=f'<summer name="{n} toplam"><input>fcs/{cmd}</input>'+(f'<input>fcs/{trim}</input>' if trim else '')+'<clipto><min>-1</min><max>1</max></clipto></summer>'
    k=n+'-toplam'
    return f'<channel name="{n}">{inp}<aerosurface_scale name="{n} aci"><input>fcs/{k}</input><range><min>{lo*R:.5f}</min><max>{hi*R:.5f}</max></range><output>fcs/{n}-pos-rad</output></aerosurface_scale></channel>'

print(f'''<?xml version="1.0"?>
<fdm_config name="C172 sinifi" version="2.0" release="BETA">
<fileheader><author>tr-ucus</author><filecreationdate>2026-12-27</filecreationdate><version>1</version><description>wasm/gen_c172.py ile uretildi</description></fileheader>
<metrics><wingarea unit="FT2">174</wingarea><wingspan unit="FT">36</wingspan><chord unit="FT">4.9</chord><htailarea unit="FT2">21.9</htailarea><htailarm unit="FT">15.7</htailarm><vtailarea unit="FT2">16.5</vtailarea><vtailarm unit="FT">15.7</vtailarm>
<location name="AERORP" unit="IN"><x>43.5</x><y>0</y><z>42</z></location><location name="EYEPOINT" unit="IN"><x>37</x><y>-9</y><z>48</z></location><location name="VRP" unit="IN"><x>43</x><y>0</y><z>38.5</z></location></metrics>
<mass_balance><ixx unit="SLUG*FT2">850</ixx><iyy unit="SLUG*FT2">1250</iyy><izz unit="SLUG*FT2">1800</izz><emptywt unit="LBS">1475</emptywt><location name="CG" unit="IN"><x>40.5</x><y>0</y><z>36.5</z></location>
{pm('Pilot',175,37,-9,30)}{pm('Yolcu',170,37,9,30)}{pm('Arka',290,72,0,30)}{pm('Bagaj',50,95,0,30)}</mass_balance>
<ground_reactions>{bogey('Burun',-6.8,0,-20,1800,220,10,'NONE')}{bogey('Sol',58.2,-50.25,-18.5,5400,260,0,'LEFT')}{bogey('Sag',58.2,50.25,-18.5,5400,260,0,'RIGHT')}
{hard('Kuyruk',188,0,8)}{hard('SolKanat',43,-215,59)}{hard('SagKanat',43,215,59)}{hard('Pervane',-38,0,-9)}{hard('Govde',60,0,14)}{hard('Tavan',50,0,66)}{hard('Dumen',215,0,92)}</ground_reactions>
<propulsion><engine file="io320tr"><feed>0</feed><feed>1</feed><thruster file="prop75tr"><location unit="IN"><x>-37.7</x><y>0</y><z>33</z></location><orient unit="DEG"><roll>0</roll><pitch>0</pitch><yaw>0</yaw></orient><sense>1</sense><p_factor>6</p_factor></thruster></engine>{tank(-112)}{tank(112)}</propulsion>
<flight_control name="C172">
{surf('elevator','elevator-cmd-norm',-28,23,'pitch-trim-cmd-norm')}{surf('aileron','aileron-cmd-norm',-17.5,17.5).replace('fcs/aileron-pos-rad','fcs/aileron-pos-rad').replace('<output>fcs/aileron-pos-rad','<output>fcs/left-aileron-pos-rad</output><output>fcs/aileron-pos-rad')}{surf('rudder','rudder-cmd-norm',-16,16,'yaw-trim-cmd-norm')}
<channel name="flap"><kinematic name="flap hareketi"><input>fcs/flap-cmd-norm</input><traverse><setting><position>0</position><time>0</time></setting><setting><position>10</position><time>3</time></setting><setting><position>20</position><time>3</time></setting><setting><position>30</position><time>3</time></setting></traverse><output>fcs/flap-pos-deg</output></kinematic></channel>
</flight_control>
<aerodynamics>{aero}</aerodynamics>
</fdm_config>''')
