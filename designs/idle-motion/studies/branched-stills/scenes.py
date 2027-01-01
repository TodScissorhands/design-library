import numpy as np
def line(x0,y0,x1,y1,a0,a1=None,soft=.15,k=2048):
    t=np.linspace(0,1,k); a1=a0 if a1 is None else a1
    w=np.clip(np.minimum(t,1-t)/soft,0,1); w=w*w*(3-2*w)
    return np.stack([x0+(x1-x0)*t,y0+(y1-y0)*t,np.radians(a0+(a1-a0)*t),w],-1)
STEEL=['#18202A','#4D5A68','#8E9CAB','#D6DEE6']; GRAPHITE=['#15171A','#3A3E43','#8A8E93','#D3D5D8']
BRONZE=['#1E1209','#7A4F2A','#BD8A55','#EBCFA8']; COPPER=['#2A130B','#9C4F2E','#D98B62','#F4CDB6']; SILVER=['#2F2F32','#8B8B8E','#CDCDCE','#F0F0EF']
def metal(c,t,lo=.03,hi=.9):
    from stills import ramp
    return ramp(list(zip((0,.33,.67,1),c)),lo+(hi-lo)*t)
def steps(a,b,v): t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
def place(d): h,w=d.shape; return np.meshgrid((np.arange(w)+.5)/w,(np.arange(h)+.5)/h)
def film(d,g,p=.75,shoulder=1.): return 1-np.exp(-(g*d)**p*shoulder)
def light(c,g,p=.75,lo=.03,hi=.88,veil=.0,shade=None):
    """Light on a dark wall. veil adds a wide soft glow, shade(u,v) darkens by place."""
    def f(L,s):
        from stills import blur
        d=sum(l[...,0] for l in L)
        t=film(d,g,p)
        if veil: t=t*(1-veil)+veil*blur(t,70*s)
        if shade: t=t*shade(*place(d))
        return metal(c,t,lo,hi)
    return f
def night(c,g,p,lo,hi):
    """The same tracks on dark paper: the folds hold a little light, and the mist between them stays."""
    def f(L,s):
        from stills import blur
        t=film(sum(l[...,0] for l in L),g,p); return metal(c,.7*t+.3*blur(t,72*s),lo,hi)
    return f
def ink(c,g,p=.75,lo=.06,hi=.93,shade=None):
    """Tracks laid down as ink on pale paper, as Heller printed them."""
    def f(L,s):
        from stills import blur
        d=sum(l[...,0] for l in L); t=film(d,g,p); t=.85*t+.15*blur(t,60*s)
        if shade: t=t*shade(*place(d))
        return metal(c,1-t,lo,hi)
    return f
def hang(tone): return lambda L,s: tone([l[::-1] for l in L],s)
def pool(src,x,width):
    """Most of the light comes from one broad part of the line."""
    src=src.copy(); src[:,3]*=.1+.9*np.exp(-((src[:,0]-x)/width)**2); return src
def floor_tone(c,horizon):
    """A floor under an empty dark: haze hides the line where they meet."""
    def f(L,s):
        from stills import blur
        d=L[0][...,0]; u,v=place(d); h=horizon/2160; z=np.clip((v-h)/(1-h),0,1)
        t=film(d*(1.5+1.3*z),.5,.85); t=.78*t+.22*blur(t,60*s)
        far=blur(t,26*s); k=np.exp(-z/.035); t=t*(1-k)+far*k
        glow=.20*np.exp(-np.abs(v-h)/.10-((u-.6)/.42)**2)+.07*np.exp(-np.maximum(h-v,0)/.3)
        return metal(c,t*.95+glow*(1-t),.03,.92)
    return f
SCENES={
 'threshold':dict(sheets=lambda N,X,Y:[dict(ground=(.019*N(46,3)+.012*N(210,4))*steps(100,1100,Y),source=line(-600,-300,4440,-300,95,85),jitter=.003)],
   tone=light(STEEL,.42,.8,veil=.25,shade=lambda u,v:1.05-.25*v)),
 'passage':dict(sheets=lambda N,X,Y:[dict(ground=.016*N(60,31)+.009*N(190,32),source=line(-600,2780,2150,2780,-86,-90,.05),jitter=.003),dict(ground=.016*N(60,31)+.009*N(190,32),source=line(2760,2780,4440,2780,-90,-95,.05),jitter=.003)],
   tone=hang(light(BRONZE,.24,.85,hi=.74,veil=.35,shade=lambda u,v:1.0-.62*steps(.1,1.,v)))),
 'mist':dict(sheets=lambda N,X,Y:[dict(ground=.016*N(50,41)+.012*N(300,42),source=line(-600,900,-600,2800,-22,-4,.4),jitter=.002,fog=5000)],
   tone=ink(SILVER,.3,.85,lo=.05,hi=.69)),
 'floor':dict(world=(18000,9600,8),floor=dict(focal=2300,horizon=700,height=640,near=900),
   sheets=lambda N,X,Y:[dict(ground=(.0125*N(95,51)+.01*N(420,52))*steps(600,5200,Y),source=pool(line(-600,-500,18600,-500,92,88),11200,3600),jitter=.002)],
   tone=floor_tone(GRAPHITE,834)),
}
SCENES['mist-dark']=dict(SCENES['mist'],tone=night(GRAPHITE,.3,.8,.05,.69))
