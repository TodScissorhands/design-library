/* Follows many millions of rays over uneven ground and adds up where they go.
 * usage: trace ground.f32 gw gh cell margin  source.f32 k  W H rays(millions) steps dt jitter fog threads seed out.f32
 * ground: interleaved push (fx, fy) on a grid; one grid cell is `cell` picture pixels, starting `margin` pixels outside it.
 * source: k rows of x, y, angle, weight. Rays are spread evenly along that line.
 * optional: focal horizon height z0 bottom centre: the ground is seen as a floor, in perspective, instead of from above.
 * out: W*H*4 floats: density, density*cos(heading), density*sin(heading), density*age. */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <stdint.h>
#include <pthread.h>
static float *F,*S; static int gw,gh,K,W,H,steps,T; static double cell,margin,dt,jit,fog; static long N; static uint64_t seed;
static float *buf[64]; static int cam; static float cf,ch,cy,cz,cb,cc;
static inline uint64_t rs(uint64_t*s){uint64_t z=(*s+=0x9E3779B97F4A7C15ull);z=(z^(z>>30))*0xBF58476D1CE4E5B9ull;z=(z^(z>>27))*0x94D049BB133111EBull;return z^(z>>31);}
static inline double u01(uint64_t*s){return (rs(s)>>11)*0x1p-53;}
static void*run(void*v){ long t=(long)v; float*B=buf[t]=calloc((size_t)W*H*4,4); uint64_t s=seed*7919+t*104729+1;
  for(long r=t;r<N;r+=T){
    double q=(r+u01(&s))/N*(K-1); int i=q; if(i>K-2)i=K-2; double f=q-i; float*a=S+i*4,*b=a+4;
    double x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f,an=a[2]+(b[2]-a[2])*f; float w=a[3]+(b[3]-a[3])*f; if(w<=0)continue;
    if(jit>0){double g=sqrt(-2*log(1-u01(&s)))*cos(6.283185307*u01(&s)); an+=g*jit;}
    float vx=cos(an),vy=sin(an),px=x,py=y; px+=vx*dt*u01(&s);py+=vy*dt*u01(&s); float age=0,d=dt,m=margin,ic=1/cell,fade=fog>0?exp(-dt/fog):1; w*=dt;
    for(int n=0;n<steps;n++){
      float gx=(px+m)*ic,gy=(py+m)*ic; if(!(gx>=0&&gy>=0&&gx<gw-1&&gy<gh-1))break;
      int ix=gx,iy=gy; float fx=gx-ix,fy=gy-iy; float*p=F+((size_t)iy*gw+ix)*2,*o=p+gw*2;
      float a00=(1-fx)*(1-fy),a10=fx*(1-fy),a01=(1-fx)*fy,a11=fx*fy;
      vx+=d*(p[0]*a00+p[2]*a10+o[0]*a01+o[2]*a11); vy+=d*(p[1]*a00+p[3]*a10+o[1]*a01+o[3]*a11);
      px+=vx*d;py+=vy*d;age+=d;w*=fade;
      float X=px-.5f,Y=py-.5f,w0=w;
      if(cam){ float Z=cz+cb-py; if(Z<cz*.5f)break; float q=cf/Z; X=W*.5f+(px-cc)*q-.5f; Y=ch+cy*q-.5f; w*=q*q*cy/Z; }
      if(X<0||Y<0||X>=W-1||Y>=H-1){w=w0;continue;}
      int jx=X,jy=Y; fx=X-jx;fy=Y-jy; float*c=B+((size_t)jy*W+jx)*4; float ww[4]={(1-fx)*(1-fy)*w,fx*(1-fy)*w,(1-fx)*fy*w,fx*fy*w};
      for(int k=0;k<4;k++){float*e=c+(k&1)*4+(k>>1)*(size_t)W*4; e[0]+=ww[k];e[1]+=ww[k]*vx;e[2]+=ww[k]*vy;e[3]+=ww[k]*age;}
      w=w0;
    }}
  return 0;}
static float*rd(const char*n,size_t c){float*p=malloc(c*4);FILE*f=fopen(n,"rb");if(!f||fread(p,4,c,f)!=c){fprintf(stderr,"bad %s\n",n);exit(1);}fclose(f);return p;}
int main(int c,char**v){ gw=atoi(v[2]);gh=atoi(v[3]);cell=atof(v[4]);margin=atof(v[5]);K=atoi(v[7]);W=atoi(v[8]);H=atoi(v[9]);N=atof(v[10])*1e6;steps=atoi(v[11]);dt=atof(v[12]);jit=atof(v[13]);fog=atof(v[14]);T=atoi(v[15]);seed=atoi(v[16]);
  if(c>18){cam=1;cf=atof(v[18]);ch=atof(v[19]);cy=atof(v[20]);cz=atof(v[21]);cb=atof(v[22]);cc=atof(v[23]);}
  F=rd(v[1],(size_t)gw*gh*2);S=rd(v[6],(size_t)K*4); pthread_t th[64]; for(long i=0;i<T;i++)pthread_create(th+i,0,run,(void*)i); for(int i=0;i<T;i++)pthread_join(th[i],0);
  size_t n=(size_t)W*H*4; for(int i=1;i<T;i++)for(size_t k=0;k<n;k++)buf[0][k]+=buf[i][k]; double norm=(double)W*H/N/1000; for(size_t k=0;k<n;k++)buf[0][k]*=norm;
  FILE*f=fopen(v[17],"wb");fwrite(buf[0],4,n,f);fclose(f);return 0;}
