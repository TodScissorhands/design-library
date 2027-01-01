"""Branched flow stills: python3 stills.py NAME [--scale 1/3] [--rays 8] [--out dir]
Scenes are laid out on a 3840 x 2160 picture. --scale shrinks the picture, never the scene."""
import numpy as np, subprocess, argparse, os
from scenes import SCENES
here=os.path.dirname(os.path.abspath(__file__))
W0,H0,M,CELL=3840,2160,700,4      # scene size, margin around it, ground grid spacing
def noise(shape,cell):
    gh,gw=shape
    k2=(np.fft.fftfreq(gh)[:,None]*2*np.pi/cell)**2+(np.fft.rfftfreq(gw)[None]*2*np.pi/cell)**2
    def hills(L,seed):
        """Smooth random hills of width L, height 1 (rms)."""
        n=np.fft.rfft2(np.random.default_rng(seed).standard_normal((gh,gw)))
        v=np.fft.irfft2(n*np.exp(-k2*L*L/4),(gh,gw)); return v/v.std()
    return hills
def trace(name,scale,rays,tmp='/tmp/bf',threads=4):
    """Returns the four density layers of each sheet of a scene, at the given scale."""
    sc=SCENES[name]; exe=f'{tmp}/trace'; os.makedirs(tmp,exist_ok=True)
    if not os.path.exists(exe) or os.path.getmtime(exe)<os.path.getmtime(here+'/trace.c'): subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-o',exe,here+'/trace.c','-lm','-lpthread'])
    cam=sc.get('floor'); w0,h0,cell=sc.get('world',(W0,H0,CELL)); g=1 if cam else scale  # g: picture pixels per unit of ground
    shape=((h0+2*M)//cell,(w0+2*M)//cell); X,Y=np.meshgrid(np.arange(shape[1])*cell-M,np.arange(shape[0])*cell-M)
    W,H=round(W0*scale),round(H0*scale); layers=[]
    for i,s in enumerate(sc['sheets'](noise(shape,cell),X,Y)):
        fy,fx=np.gradient(-s['ground'],cell); (np.stack([fx,fy],-1)/g).astype('f4').tofile(f'{tmp}/{name}.g')
        src=np.array(s['source'],'f4'); src[:,:2]*=g; src.tofile(f'{tmp}/{name}.s')
        dt=min(2,.7/scale) if cam else 1
        extra=[cam['focal']*scale,cam['horizon']*scale,cam['height'],cam['near'],h0,w0/2] if cam else []
        subprocess.check_call([exe,f'{tmp}/{name}.g',str(shape[1]),str(shape[0]),str(cell*g),str(M*g),f'{tmp}/{name}.s',str(len(src)),str(W),str(H),str(rays),str(int(s.get('reach',h0+w0 if cam else 6000)*g/dt)),str(dt),str(s.get('jitter',0)),str(s.get('fog',0)*g),str(threads),str(i+1),f'{tmp}/{name}.o']+[str(e) for e in extra])
        d=np.fromfile(f'{tmp}/{name}.o','f4').reshape(H,W,4)/(scale**2 if cam else scale)
        d[0],d[-1]=d[1],d[-2]; d[:,0],d[:,-1]=d[:,1],d[:,-2]   # the outermost pixels catch only half their rays
        layers.append(d)
    return layers
# ---- colour: blend between stops in OKLab
def lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def srgb(c): c=np.clip(c,0,1); return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
A=np.array([[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]])
B=np.array([[.2104542553,.7936177850,-.0040720468],[1.9779984951,-2.4285922050,.4505937099],[.0259040371,.7827717662,-.8086757660]])
def lab(h): c=lin(np.array([int(h[i:i+2],16) for i in (1,3,5)])/255); return B@np.cbrt(A@c)
def unlab(l): return srgb(((l@np.linalg.inv(B).T)**3)@np.linalg.inv(A).T)
def ramp(stops,t):
    """stops: [(position, '#hex'), ...]; smooth (monotone) blend."""
    from numpy import interp
    p=np.array([s[0] for s in stops]); L=np.array([lab(s[1]) for s in stops]); return np.stack([interp(t,p,L[:,i]) for i in range(3)],-1)
def blur(a,s):
    k=np.exp(-.5*(np.arange(-int(3*s),int(3*s)+1)/s)**2); k/=k.sum(); n=len(k)//2
    def one(a): 
        p=np.pad(a,((n,n),(0,0)),'edge'); N=p.shape[0]; 
        K=np.fft.rfft(np.pad(k,(0,N-len(k)))); r=np.fft.irfft(np.fft.rfft(p,axis=0)*K[:,None],N,axis=0); return r[2*n:2*n+a.shape[0]]
    return one(one(a.astype('f8')).T).T
def save(img,path):
    from PIL import Image
    r=np.random.default_rng(1); n=r.random(img.shape)+r.random(img.shape)-1
    im=Image.fromarray(np.clip(img*255+n*.9+.5,0,255).astype('u1'))
    im.save(path,quality=93,subsampling=0) if path.endswith('.jpg') else im.save(path)
if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('names',nargs='+'); p.add_argument('--scale',type=float,default=1/3,help='1 is 3840 x 2160'); p.add_argument('--rays',type=float,default=3,help='millions'); p.add_argument('--out',default='/tmp/bf'); p.add_argument('--keep',action='store_true'); p.add_argument('--ext',default='png'); a=p.parse_args()
    for n in a.names:
        c=f'/tmp/bf/{n}-{a.scale:.3f}.npy'
        if a.keep and os.path.exists(c): L=np.load(c)
        else: L=np.array(trace(n,a.scale,a.rays)); np.save(c,L)
        save(unlab(SCENES[n]['tone'](L,a.scale)),f'{a.out}/{n}.{a.ext}'); print(n,[float(np.percentile(l[...,0],50)) for l in L],[float(np.percentile(l[...,0],99)) for l in L])
