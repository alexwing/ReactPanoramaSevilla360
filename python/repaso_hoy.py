"""Repaso de la vista de hoy, antes de cortarla en teselas.

Uso:  python python/repaso_hoy.py   y después   python python/teselas.py hoy

Parte de pano_actual.webp (museo interactivo, que no se modifica) y deja python/repaso/hoy.webp:
- repone las escenas repintadas de la Nao Victoria (repaso/nao.jpg) y de la Maestranza, con la marquesina de una pieza (repaso/maestranza.jpg);
- repone San Telmo, las torres de la Plaza de España y la de la Escuela de Arte (repaso/san_telmo.jpg) con piezas de una foto real hecha desde Triana (Commons, «Guadalquivir, Torre del Oro, Puente de San Telmo», de Ввласенко, CC BY 4.0), situadas por acimut y elevación y casadas con la foto de 1866;
- repone la línea del Arenal entre la Maestranza y la Torre del Oro (repaso/arenal.png): caserío, Delegación de Hacienda, Coliseo España, Casa Emilia Scholtz y edificio Helvetia, con fotos reales llevadas a su planta (OpenStreetMap) y a su altura. Fotos de Commons: «Edificio prevision moneo 002» y «Ps colon a glez 2017001», de Anual (CC BY 3.0 y CC BY-SA 4.0); «Vue Ville depuis Tour Oro - 4», de Chabe01 (CC BY-SA 4.0); «Catedral desde la Torre del Oro», de Juanje Orío (CC BY-SA 2.0); «The cathedral and some roofs over Seville Spain» (CC0); la arboleda, de la foto de Ввласенко;
- pone detrás de la Torre del Oro el edificio Cristina (repaso/cristina.png), con la foto «Paroramica del Paseo Cristóbal Colón 02», de Alberto-g-rovi (CC BY 4.0), en lugar de un Helvetia repetido;
- rehace la línea entre el puente de Triana y la plaza de toros (repaso/puente_plaza.png) con fotos reales llevadas a la planta y altura del Catastro: bloque blanco de la calle Arjona, edificios de balcones oscuros, edificio de piedra gris, casas de la esquina de Adriano, El Patio Sevillano y casa de la Real Maestranza. Fotos de Commons: «El Guadalquivir y el Paseo de las Delicias (9921074166)», de Emilio J. Rodríguez Posada (CC BY-SA 2.0); «Monumento a la Tolerancia de Chillida», de CarlosVdeHabsburgo (CC BY-SA 4.0); «Embankment in El Arenal, Seville» (CC BY 4.0) y «The Guadalquivir embankment in Seville. Spain» (CC BY-SA 3.0), de Ввласенко; «Casa de la Real Maestranza», de Gzzz (CC BY-SA 4.0);
- encaja el puente de Triana con el de la foto de 1866 (pilar, tablero y último arco), sin mover los edificios, que coinciden con las plantas y alturas del Catastro;
- rehace el tramo borroso del pretil de Triana con el contiguo, siguiendo sus dos aristas;
- pone encima la línea del horizonte afinada a doble resolución (repaso/horizonte.webp, con su peso en horizonte_peso.png): mismas plantas y alturas, detalle repintado; la iglesia del Sagrario y los pináculos de la catedral llevan la forma de la foto de Laurent, y el puente del Alamillo se dibuja con sus medidas;
- pone la iglesia del Salvador (repaso/salvador.png) por detrás de los edificios y de la Nao: forma de la foto de Laurent, cúpula de azulejo en bandas azules y blancas. Asoma por el hueco de la calle, a -13°;
- si existe repaso/hoy_ampliada.webp (hoy.webp ampliada 2x), deja además repaso/hoy_2x.webp, de 12288 px, que es la que se corta en teselas;
- rehace el color del agua sin manchas y calcula los reflejos con la profundidad de cada punto de la orilla, conservando las ondas de la foto.
"""
import cv2,numpy as np,math
from pathlib import Path
D=Path(__file__).parent/'repaso';PUB=Path('E:/projects/Sevilla_museo_interactivo/public/atarazanas')
HF,VF,EC=191,95.5,7.69;W,H=1376,768
V={'nao':(-13,-3.2,30),'maes':(-34.5,-0.6,22),'telmo':(67.6,0.1,18.5)}
lee=lambda f,m=1:cv2.imdecode(np.fromfile(str(f),np.uint8),m)
o=lee(PUB/'pano_actual.webp',-1).astype(np.float32);P,A=o[...,:3].copy(),o[...,3].copy();PH,PW=A.shape;K=PW/HF
SKY=np.float32([240,215,205])
ar=lee(D/'arenal.png',-1).astype(np.float32);ay,ax=1638,3779;P[ay:ay+ar.shape[0],ax:ax+ar.shape[1]]=ar[...,:3];A[ay:ay+ar.shape[0],ax:ax+ar.shape[1]]=ar[...,3]
s1=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
def puente():
    """Lleva el puente de Triana a los apoyos de la foto de 1866: pilar en -85,1°, tablero en -1,0° y arranque del último arco en -79,45° (vano de 43,7 m de OSM)."""
    sx=lambda a:(a/HF+.5)*PW-.5;sy=lambda e:(.5-(e-EC)/VF)*PH-.5
    x0,x1,y0,y1=int(sx(-88)),int(sx(-75)),int(sy(.6)),int(sy(-4))
    X,Y=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1));az,el=((X+.5)/PW-.5)*HF,(.5-(Y+.5)/PH)*VF+EC
    p=P[y0:y1,x0:x1].copy();r=lambda x,y:cv2.remap(p,(x-x0).astype(np.float32),(y-y0).astype(np.float32),cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE)
    # tejados de delante: no se mueven (arista en grados)
    teja=np.interp(az,[-87.42,-86.40,-85.62,-84.55,-83.4],[-1.93,-1.90,-2.66,-3.25,-4]);casa=az<np.where(el>-.72,-86.90,-87.03)
    fijo=(el<teja)|casa
    a=np.interp(az,[-88,-87.02,-86.0,-85.36,-84.9,-79.45,-78.9,-75.6,-74],[-88,-87.02,-86.3,-85.66,-85.2,-80.42,-79.5,-75.6,-74])
    k=s1((el+3.7)/.8);a=az+(a-az)*k
    e=np.interp(el,[-4,-3.4,-2.72,-2.03,-.98,-.3,.6],[-4,-3.4,-2.70,-2.09,-1.09,-.3,.6]);e=el+(e-el)*s1((-76-az)/2)
    # bajo la arista del tejado no hay foto: se toma lo primero que asoma a su derecha
    lim=np.interp(e,[-4,-3.25,-2.66,-1.90],[-83.4,-84.55,-85.62,-86.40])+.10;a=np.where(e<-1.90,np.maximum(a,np.minimum(lim,az)),a)
    q=r(sx(a),sy(e))
    # por encima del pretil solo suben los peatones; farolas y copas del pilar van con él
    a2=az-.30*s1((el-.1)/-.35)*s1((-83.3-az)/1.0)*s1((az+86.88)/.5);u=r(sx(a2),sy(e))
    corte=np.interp(az,[-78.98,-78.9],[-.965,-.62])
    w=s1((corte-el)/.05+.5)[...,None];o=u*(1-w)+q*w
    o=np.where(fijo[...,None],p,o);f=cv2.GaussianBlur(fijo.astype(np.float32),(0,0),.6)[...,None];o=np.where((f>0)&(f<1),o*(1-f)+p*f,o)
    ok=(A[y0:y1,x0:x1]>250)[...,None]&(el<.35)[...,None];P[y0:y1,x0:x1]=np.where(ok,np.clip(o,0,255),p)
puente()
X,Y=np.meshgrid(np.arange(PW,dtype=np.float32),np.arange(PH,dtype=np.float32));AZ,EL=((X+.5)/PW-.5)*HF,(.5-(Y+.5)/PH)*VF+EC
del X,Y
def a_px(n):
    az,el,hf=V[n];f=W/2/math.tan(math.radians(hf/2));a,b,e=np.radians(AZ-az),np.radians(EL),math.radians(el)
    x,y,z=np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b);y,z=y*math.cos(e)-z*math.sin(e),y*math.sin(e)+z*math.cos(e)
    z=np.where(z>.1,z,np.nan);u,v=x/z*f+W/2-.5,H/2-.5-y/z*f
    return np.nan_to_num(u,nan=-99).astype(np.float32),np.nan_to_num(v,nan=-99).astype(np.float32)
def actual(n):
    az,el,hf=V[n];x,y=np.meshgrid(np.arange(W)+.5-W/2,H/2-np.arange(H)-.5);f=W/2/math.tan(math.radians(hf/2));e=math.radians(el)
    up,fw=y*math.cos(e)+f*math.sin(e),f*math.cos(e)-y*math.sin(e);a,b=np.degrees(np.arctan2(x,fw))+az,np.degrees(np.arctan2(up,np.hypot(x,fw)))
    c=P*(A[...,None]/255)+SKY*(1-A[...,None]/255)
    return cv2.remap(c,((a/HF+.5)*PW-.5).astype(np.float32),((.5-(b-EC)/VF)*PH-.5).astype(np.float32),cv2.INTER_AREA)
def bordes(i):
    g=cv2.GaussianBlur(cv2.cvtColor(np.clip(i,0,255).astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32),(0,0),2)
    return cv2.GaussianBlur(np.hypot(cv2.Sobel(g,cv2.CV_32F,1,0),cv2.Sobel(g,cv2.CV_32F,0,1)),(0,0),2)
def cielo_alfa(im):
    r0,ref=np.median(im[4:40],(0,1)),np.zeros((H,1,3),np.float32)
    for y in range(H):
        d=np.abs(im[y]-r0).max(1)<16
        if d.mean()>.04:r0=r0*.8+np.median(im[y][d],0)*.2
        ref[y]=r0
    al=np.clip((np.abs(im-ref).max(2)-14)/22,0,1)
    _,l=cv2.connectedComponents((al<.5).astype(np.uint8));con=cv2.dilate(np.isin(l,np.setdiff1d(np.unique(l[2]),[0])).astype(np.uint8),np.ones((3,3)))>0
    return np.where(con,al,1).astype(np.float32),ref
MAPS={}
def pon(n,f,sello,fr,limpia=None,retoca=None,ajusta=True):
    im=cv2.resize(cv2.imread(str(D/f)),(W,H),interpolation=cv2.INTER_AREA).astype(np.float32);g0=actual(n)
    if retoca:retoca(im)
    cc,M=cv2.findTransformECC(bordes(g0),bordes(im),np.eye(2,3,dtype=np.float32),cv2.MOTION_AFFINE,(3,80,1e-5),None,5);M=M if ajusta else np.eye(2,3,dtype=np.float32);print(n,'encaje',round(cc,3),np.round(M,3).tolist())
    im=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    al,ref=cielo_alfa(im)
    if limpia:limpia(al)
    x,y=a_px(n);MAPS[n]=(x,y,M);a0,a1,e0,e1=sello
    w=s1(np.minimum(np.minimum(AZ-a0,a1-AZ),np.minimum(EL-e0,e1-EL))/fr)*((x>3)&(x<W-4)&(y>3)&(y<H-4))
    # en los bordes finos se quita el cielo de la mezcla para que no lleven halo
    q=cv2.remap(np.clip(ref+(im-ref)/np.maximum(al,.35)[...,None],0,255),x,y,cv2.INTER_CUBIC);qa=cv2.remap(al,x,y,cv2.INTER_LINEAR)
    m=(w>.5)&(A>200)&(qa>.9);g=np.clip(np.median(P[m],0)/np.median(q[m],0),.9,1.1);print('ganancia',np.round(g,3))
    w=w[...,None];P[:]=P*(1-w)+q*g*w;A[:]=A*(1-w[...,0])+255*qa*w[...,0]
def limpia_nao(al):al[:187,:268]=0;al[:163,:300]=0
pon('nao','nao.jpg',(-26.5,1.6,-12,4.2),1.2,limpia_nao)
def limpia_maes(al):al[:273,1279:]=0
pon('maes','maestranza.jpg',(-45.2,-24.2,-6.3,5.2),.9,limpia_maes)
def limpia_telmo(al):al[:150]=0
def baja_telmo(im):im*=.97
pon('telmo','san_telmo.jpg',(58.7,77.0,-4.2,5),.7,limpia_telmo,baja_telmo,False)
# edificio Cristina (Almirante Lobo), detrás de la Torre del Oro
cr=lee(D/'cristina.png',-1).astype(np.float32);cy,cx=1680,4722;P[cy:cy+cr.shape[0],cx:cx+cr.shape[1]]=cr[...,:3];A[cy:cy+cr.shape[0],cx:cx+cr.shape[1]]=cr[...,3]
# línea entre el puente de Triana y la plaza de toros
pp=lee(D/'puente_plaza.png',-1).astype(np.float32);py,px=1654,369;P[py:py+pp.shape[0],px:px+pp.shape[1]]=pp[...,:3];A[py:py+pp.shape[0],px:px+pp.shape[1]]=pp[...,3]
# el tramo del puente que asoma a la derecha, entre los árboles, también es de hormigón
w=s1((AZ-81.25)/.12)*s1((84.13-AZ)/.05)*s1((-1.08-EL)/.05)*s1((EL+1.62)/.12);gris=P.mean(2,keepdims=True)
w=(w*s1((22-(P.max(2)-P.min(2)))/12))[...,None];P[:]=P*(1-w)+np.minimum(gris*.55+88,215)*np.float32([.84,.98,1.03])*w
# ---- pretil: el tramo borroso se rehace con el contiguo, siguiendo sus dos aristas
def dir_(n,u,v):
    az,el,hf=n;f=W/2/math.tan(math.radians(hf/2));e=math.radians(el);x,y=u-W/2,H/2-v
    return math.degrees(math.atan2(x,f*math.cos(e)-y*math.sin(e)))+az,math.degrees(math.atan2(y*math.cos(e)+f*math.sin(e),math.hypot(x,f*math.cos(e)-y*math.sin(e))))
v1,v2=(38,-11,24),(52,-11,24)
def recta(pts):
    a,e=np.array(pts).T;B=np.c_[np.cos(np.radians(a)),np.sin(np.radians(a))];c=np.linalg.lstsq(B,np.tan(np.radians(e)),rcond=None)[0]
    print('arista, residuo',np.round(np.degrees(np.arctan(B@c))-e,2));return lambda a:np.degrees(np.arctan(np.cos(np.radians(a))*c[0]+np.sin(np.radians(a))*c[1]))
sup=recta([dir_(v1,600,622),dir_(v1,900,543),dir_(v1,1376,428),dir_(v2,0,582),dir_(v2,300,488),dir_(v2,660,393)])
inf=recta([dir_(v1,600,742),dir_(v1,900,652),dir_(v1,1376,524),dir_(v2,0,710),dir_(v2,300,592),dir_(v2,600,500)])
def pretil():
    p0=P.copy();t=(sup(AZ)-EL)/(sup(AZ)-inf(AZ));d=6.2;a=AZ-d
    e=sup(a)-t*(sup(a)-inf(a));q=cv2.remap(p0,((a/HF+.5)*PW-.5).astype(np.float32),((.5-(e-EC)/VF)*PH-.5).astype(np.float32),cv2.INTER_CUBIC)
    w=s1(np.minimum(AZ-44.6,51.0-AZ)/.6)*s1((t+.18)/.1)*s1((1.22-t)/.12);P[:]=P*(1-w[...,None])+q*w[...,None]
pretil()
# ---- línea del horizonte afinada al doble de resolución (repaso/horizonte.webp): aquí entra reducida, para que el agua refleje lo que hay
hz=lee(D/'horizonte.webp',-1).astype(np.float32);hp_=lee(D/'horizonte_peso.png',0).astype(np.float32)/255;HY=1560
def mete(P,A,c,w,y):
    """Mezcla la franja c (BGRA) con peso w en P y A a partir de la fila y, con el color ponderado por su alfa."""
    S=slice(y,y+len(c));a0=A[S]/255*(1-w);a1=c[...,3]/255*w;t=a0+a1
    P[S]=np.where((t>.003)[...,None],(P[S]*a0[...,None]+c[...,:3]*a1[...,None])/np.maximum(t,.003)[...,None],P[S]);A[S]=t*255
pm=hz.copy();pm[...,:3]*=hz[...,3:]/255;pm=cv2.resize(pm,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);pm[...,:3]/=np.maximum(pm[...,3:]/255,.003)
mete(P,A,pm.clip(0,255),np.minimum(cv2.resize(hp_,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)*4,1),HY)
# ---- agua
m=cv2.resize(lee(PUB/'pano_actual_agua.png',0),(PW,PH),interpolation=cv2.INTER_LINEAR).astype(np.float32)/255
izq=np.clip((AZ+70)/17,.02,1);agua=np.clip(m/izq,0,1)*s1((AZ+69)/9)
x,y,M=MAPS['nao']
pol=np.zeros((H,W),np.uint8);k=W/1376
cv2.fillPoly(pol,[np.int32([(0,557),(300,551),(545,551),(551,569),(620,574),(800,579),(893,581),(903,566),(1100,571),(1376,575),(1376,800),(0,800)])],255)
pol=cv2.GaussianBlur(cv2.warpAffine(pol,M,(W,H),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)/255,(0,0),1)
en=s1(np.minimum(AZ+26.5,1.6-AZ)/1.2)*(EL>-11.5);agua=agua*(1-en)+cv2.remap(pol,x,y,cv2.INTER_LINEAR)*en
y0,y1=int((.5-(-2.5-EC)/VF)*PH),int((.5-(-21.5-EC)/VF)*PH);S=slice(y0,y1)
el,az,ag=EL[S],AZ[S],agua[S];ag3=ag[...,None]
norm=lambda i,s:cv2.GaussianBlur(i*ag3,(0,0),s)/np.maximum(cv2.GaussianBlur(ag,(0,0),s),1e-3)[...,None]
base=P[S].copy();hp=(base-norm(base,14));hp=hp.mean(2)          # ondas: solo luminancia
hoja=cv2.GaussianBlur(cv2.dilate((((hp<-34)&(az>50)&(ag>.05)).astype(np.float32)),np.ones((5,5))),(0,0),1.5);ag=ag*(1-hoja);ag3=ag[...,None]
sd=np.sqrt(np.maximum(cv2.GaussianBlur(hp*hp*ag,(0,0),60)/np.maximum(cv2.GaussianBlur(ag,(0,0),60),1e-3),1));obj=np.interp(-el,[4,7,12,20],[5,7,8.5,9.5])
hp=np.clip(hp*np.clip(obj/sd,.6,1.6),-38,38)
# profundidad, con el barco puesto en su sitio (150 m)
f=cv2.imread(str(PUB/'pano_prof.png'));r=12*65535/np.maximum(f[...,2].astype(np.float32)*256+f[...,1],1);r=cv2.resize(r,(PW//2,PH//2),interpolation=cv2.INTER_NEAREST)
b=np.zeros((H,W),np.uint8);cv2.fillPoly(b,[np.int32([(513,430),(640,470),(750,515),(800,480),(943,455),(893,581),(551,569)])],255)
for p,q,t in(((703,520),(691,150),9),((860,470),(859,232),8),((581,450),(573,280),6),((640,460),(510,292),4),((905,455),(1012,310),6),((600,378),(800,390),8),((808,375),(1018,387),8)):cv2.line(b,p,q,255,t)
cv2.rectangle(b,(672,250),(722,290),255,-1);cv2.rectangle(b,(842,280),(878,322),255,-1)
b=cv2.warpAffine(b,M,(W,H),flags=cv2.INTER_NEAREST|cv2.WARP_INVERSE_MAP);bb=cv2.remap(b,x,y,cv2.INTER_NEAREST)[::2,::2]>0;r[bb]=142
orilla=np.array([ (np.where(c>.5)[0][0] if (c>.5).any() else 0) for c in ag.T],np.float32)
fila=np.clip((orilla+y0)/2-9,0,PH//2-1).astype(int);col=np.arange(PW)//2;Dor=np.minimum(r[fila,col],700);alt=Dor*np.tan(np.radians(-el[np.clip(orilla,0,y1-y0-1).astype(int),0]))
alt=np.where(orilla>0,alt,19);alt=cv2.GaussianBlur(cv2.erode(cv2.dilate(alt[None].astype(np.float32),np.ones((1,61))),np.ones((1,61))),(0,0),40)
print('altura',np.round(alt[0,::400],1))
sky=A[::2,::2]<128;r[sky&~bb]=1e9;C=cv2.GaussianBlur(P*(A[...,None]/255)+SKY*(1-A[...,None]/255),(0,0),1.2)
pert=el+hp*.022                                                    # la pendiente de la onda desvía el reflejo
te=np.tan(np.radians(-pert));xh=np.clip(((az/HF+.5)*PW/2).astype(int),0,PW//2-1);hit=np.full(el.shape,np.nan,np.float32)
for d_ in np.geomspace(125,1500,90):
    e2=np.degrees(np.arctan(te-2*alt/d_));yy=np.clip(((.5-(e2-EC)/VF)*PH/2).astype(int),0,PH//2-1);z=np.isnan(hit)&(r[yy,xh]<=d_)&(e2>-7.6);hit[z]=e2[z]
cie=np.isnan(hit);hit[cie]=0
R=cv2.remap(C,((az/HF+.5)*PW-.5).astype(np.float32),((.5-(hit-EC)/VF)*PH-.5).astype(np.float32),cv2.INTER_LINEAR);R[cie]=SKY
# más roto cuanto más lejos de su objeto
R1,R2,R3=(cv2.GaussianBlur(R,(0,0),sigmaX=a,sigmaY=c) for a,c in((1.2,5),(2.5,14),(5,30)))
dist=(np.arange(y1-y0)[:,None]-cv2.GaussianBlur(orilla[None],(0,0),12))/K
t=np.clip(dist/3.2,0,2)[...,None];R=np.where(t<1,R1*(1-t)+R2*t,R2*(2-t)+R3*(t-1))
cola=(s1((dist-1.6)/5)*.7)[...,None];R=R*(1-cola)+SKY*cola          # a lo lejos las ondas deshacen el reflejo
F=np.interp(-el,[3,5,7,10,14,21],[.66,.62,.56,.46,.35,.25]).astype(np.float32)[...,None]
CUERPO=np.float32([76,108,97])
n=CUERPO*(1-F)+R*F;n=n*(1+hp[...,None]/115)
P[S]=base*(1-ag3)+np.clip(n,0,255)*ag3
def detras(P,A,c,x,y):
    """Pone la capa c (BGRA) por detrás de lo que ya hay."""
    S=slice(y,y+len(c)),slice(x,x+c.shape[1]);a=A[S]/255;d=c[...,3]/255*(1-a);t=a+d
    P[S]=np.where((t>.003)[...,None],(P[S]*a[...,None]+c[...,:3]*d[...,None])/np.maximum(t,.003)[...,None],P[S]);A[S]=t*255
sv=np.zeros((124,184,4),np.float32);sv[1:123,1:182]=lee(D/'salvador.png',-1);SX,SY=5202,3382          # en la vista doble
pm=sv.copy();pm[...,:3]*=sv[...,3:]/255;pm=cv2.resize(pm,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);pm[...,:3]/=np.maximum(pm[...,3:]/255,.003)
P1,A1=P.copy(),A.copy();detras(P1,A1,pm.clip(0,255),SX//2,SY//2)
out=np.dstack([P1,A1]).clip(0,255).round().astype(np.uint8);cv2.imencode('.webp',out,[cv2.IMWRITE_WEBP_QUALITY,95])[1].tofile(str(D/'hoy.webp'))
# ---- doble resolución
if (D/'hoy_ampliada.webp').exists():
    G=lee(D/'hoy_ampliada.webp').astype(np.float32);A2=cv2.resize(A,(PW*2,PH*2),interpolation=cv2.INTER_CUBIC).clip(0,255);P2=cv2.resize(P,(PW*2,PH*2),interpolation=cv2.INTER_CUBIC)
    y=PH*2-len(G);b=lambda i:cv2.GaussianBlur(i,(0,0),9);P2[y:]=np.clip(G+b(P2[y:]-G),0,255)       # detalle de la ampliada, color de la vista
    w=np.minimum(hp_*4,1);k=np.zeros((PH,PW),np.float32);k[S]=ag;w=w*(1-cv2.resize(k,(PW*2,PH*2),interpolation=cv2.INTER_LINEAR)[HY*2:HY*2+len(w)])
    mete(P2,A2,hz,w,HY*2)
    # halo claro de la arboleda sobre el agua, a la derecha: toma el color del agua que lo rodea
    h=(slice(int((.5-(-3.5-EC)/VF)*PH*2),int((.5-(-11-EC)/VF)*PH*2)),slice(int((54.5/HF+.5)*PW*2),int((62/HF+.5)*PW*2)));q=P2[h];l=q.mean(2)
    ho=((l<95)|(q[...,1]-q[...,0]>32)).astype(np.uint8);ho=cv2.morphologyEx(ho,cv2.MORPH_OPEN,np.ones((3,3)));ce=cv2.dilate(ho,np.ones((31,31)));lib=(1-ce).astype(np.float32)
    n_=cv2.GaussianBlur(lib,(0,0),25);ref=cv2.GaussianBlur(q*lib[...,None],(0,0),25)/np.maximum(n_,1e-4)[...,None]
    t=np.clip((l-ref.mean(2)-3)/8,0,1)*(ce>0)*(q[...,1]-q[...,0]<22)*np.clip((n_-.02)/.05,0,1);t=cv2.GaussianBlur(t.astype(np.float32),(0,0),1)[...,None];P2[h]=q*(1-t)+ref*t
    detras(P2,A2,sv,SX,SY)
    out=np.dstack([P2,A2]).clip(0,255).round().astype(np.uint8);cv2.imencode('.webp',out,[cv2.IMWRITE_WEBP_QUALITY,92])[1].tofile(str(D/'hoy_2x.webp'))
