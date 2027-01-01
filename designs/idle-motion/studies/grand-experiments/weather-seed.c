// Makes the storm that Storm opens on, with the same rules as storm.js and weather.js.
// gcc -O3 -march=native -fno-math-errno -fno-trapping-math -fopenmp weather-seed.c -lm -o seed; ./seed 640 64 out .02 .010 0 .006 7 18 2.4 0 .6 3.4 .12 1.6
// Storm opens on the halfway state: outh.ppm (the dyes), outh.s (what they are refreshed from) and outh.w (the five fields Weather takes). The end state shows how it ages.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <complex.h>
typedef float complex C; typedef float F;
#define NX 512
#define NY 256
#define DW 2048
#define DH 1024
static C W1[NX],buf[NX*NY];
static void f1(C*a,int n,int sg){for(int i=1,j=0;i<n;i++){int b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){C t=a[i];a[i]=a[j];a[j]=t;}}
 for(int l=2;l<=n;l<<=1){int h=l>>1,k=NX/l;for(int i=0;i<n;i+=l)for(int j=0;j<h;j++){C w=W1[j*k];if(sg>0)w=conjf(w);C x=a[i+j+h]*w;a[i+j+h]=a[i+j]-x;a[i+j]+=x;}}}
static void fft(C*a,int sg){
#pragma omp parallel for
 for(int y=0;y<NY;y++)f1(a+y*NX,NX,sg);
#pragma omp parallel for
 for(int x=0;x<NX;x++){C t[NY];for(int y=0;y<NY;y++)t[y]=a[y*NX+x];f1(t,NY,sg);for(int y=0;y<NY;y++)a[y*NX+x]=t[y];}
 if(sg>0)for(int i=0;i<NX*NY;i++)a[i]/=NX*NY;}
static inline void cw(F f,F*w){w[0]=f*(-.5f+f*(1-.5f*f));w[1]=1+f*f*(-2.5f+1.5f*f);w[2]=f*(.5f+f*(2-1.5f*f));w[3]=f*f*(-.5f+.5f*f);}
static inline F cub(const F*a,int w,int h,F x,F y){int i=floorf(x),j=floorf(y);F u[4],v[4];cw(x-i,u);cw(y-j,v);F s=0;for(int n=0;n<4;n++){const F*r=a+((j+n-1)&(h-1))*w;s+=v[n]*(u[0]*r[(i-1)&(w-1)]+u[1]*r[i&(w-1)]+u[2]*r[(i+1)&(w-1)]+u[3]*r[(i+2)&(w-1)]);}return s;}
static inline F lin(const F*a,int w,int h,F x,F y){int i=floorf(x),j=floorf(y);F f=x-i,g=y-j;const F*r=a+(j&(h-1))*w,*q=a+((j+1)&(h-1))*w;int p=i&(w-1),n=(i+1)&(w-1);return(r[p]*(1-f)+r[n]*f)*(1-g)+(q[p]*(1-f)+q[n]*f)*g;}
static unsigned rs;static F R(){rs=rs*1664525u+1013904223u;return(rs>>8)/16777216.f;}
// random smooth periodic field with wavenumbers k0..k1 (in cycles per domain width)
static void field(F*a,int w,int h,F k0,F k1,int n){memset(a,0,w*h*4);F kx[400],ky[400],ph[400];for(int i=0;i<n;i++){F t=R()*6.2832,k=k0+(k1-k0)*R();kx[i]=roundf(cosf(t)*k);ky[i]=roundf(sinf(t)*k/2);ph[i]=R()*6.2832;}
#pragma omp parallel for
 for(int y=0;y<h;y++)for(int i=0;i<n;i++){F b=ky[i]*6.2832f*y/h+ph[i],s=kx[i]*6.2832f/w;for(int x=0;x<w;x++)a[y*w+x]+=cosf(s*x+b);}
 double v=0;for(int i=0;i<w*h;i++)v+=a[i]*a[i];F s=1/sqrt(v/(w*h));for(int i=0;i<w*h;i++)a[i]*=s;}
static void blur(const F*a,F*o,int w,int h,int r){F*t=malloc(w*h*4);F k=1.f/(2*r+1);
#pragma omp parallel for
 for(int y=0;y<h;y++){F s=0;for(int x=-r;x<=r;x++)s+=a[y*w+(x&(w-1))];for(int x=0;x<w;x++){t[y*w+x]=s*k;s+=a[y*w+((x+r+1)&(w-1))]-a[y*w+((x-r)&(w-1))];}}
#pragma omp parallel for
 for(int x=0;x<w;x+=64){for(int c=x;c<x+64;c++){F s=0;for(int y=-r;y<=r;y++)s+=t[(y&(h-1))*w+c];for(int y=0;y<h;y++){o[y*w+c]=s*k;s+=t[((y+r+1)&(h-1))*w+c]-t[((y-r)&(h-1))*w+c];}}}
 free(t);}
static F E1[NX*NY],E2[NX*NY],fix[NX*NY],w0[NX*NY],w1[NX*NY],goal[NX*NY],U[NX*NY],V[NX*NY],d[3][DW*DH],e[DW*DH],src[3][DW*DH],b[DW*DH];
#define OX 112.f
#define OY 134.f
#define ORX 31.f
#define ORY 26.f
int main(int n,char**v){int steps=atoi(v[1]);rs=atoi(v[2]);F P[14]={.02f,.006f,.03f,.004f,5,13,.75f,0};for(int i=4;i<n&&i<18;i++)P[i-4]=atof(v[i]);
 for(int i=0;i<NX;i++)W1[i]=cexpf(-I*6.2831853f*i/NX);
 static F g1[NX*NY];field(goal,NX,NY,P[4],P[5],60);field(g1,NX,NY,22,60,260);static F h1[NX*NY],h2[NX*NY];field(h1,NX,NY,P[4],P[5],60);field(h2,NX,NY,22,60,260);
 F ov[9][4];for(int k=0;k<9;k++){ov[k][0]=R()*NX;ov[k][1]=R()*NY;ov[k][2]=4+5*R();ov[k][3]=(k%4?-1:1)*(2.2f+1.5f*R());if(hypotf(ov[k][0]-OX,ov[k][1]-OY)<75)ov[k][0]+=180;}
 static F env[NX*NY];static F keep[NX*NY];field(env,NX,NY,1,4,14);
 for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){int i=y*NX+x;F r=hypotf((x-OX)/ORX,(y-OY)/ORY);F m=1/(1+expf(-(r-1.35f)*14)); F in=1/(1+expf((r-.86f)*12));
  F e=.5f+.5f*tanhf(env[i]*1.1f); // calm here, wild there
  F Y=6.2831853f*y/NY;F jet=P[8]*(sinf(2*Y+.6f+.35f*sinf(6.2831853f*x/NX))+.6f*sinf(5*Y+2.f));
  F ovals=0;for(int k=0;k<9;k++){F dx=fabsf(x-ov[k][0]),dy=fabsf(y-ov[k][1]);dx=fminf(dx,NX-dx);dy=fminf(dy,NY-dy);ovals+=ov[k][3]*expf(-(dx*dx*.7f+dy*dy)/(ov[k][2]*ov[k][2]));}
  F q=P[11]*(.6f+.6f*e),z=P[6]*(.35f+.8f*e);
  E1[i]=.72f*(goal[i]*q+g1[i]*z);E2[i]=.72f*(h1[i]*q+h2[i]*z);
  fix[i]=jet*(1/(1+expf(-(r-2.3f)*3.5f)))-P[9]*in+ovals*m;keep[i]=m; w0[i]=fix[i]+m*(E1[i]+E2[i]);}
 field(src[0],DW,DH,5,20,90);field(src[1],DW,DH,3,12,50);field(src[2],DW,DH,40,260,300);
 for(int y=0;y<DH;y++)for(int x=0;x<DW;x++){int i=y*DW+x;F r=hypotf((x/4.f-OX)/ORX,(y/4.f-OY)/ORY);F in=1/(1+expf((r-.93f)*26)),ring=expf(-(r-1.16f)*(r-1.16f)/.0169f);
  F s=.5f+.5f*tanhf(src[0][i]*1.3f);src[0][i]=s*(1-in)+.06f*in+.5f*in*expf(-((x/4.f-OX-9)*(x/4.f-OX-9)/50+(y/4.f-OY-3)*(y/4.f-OY-3)/22))+ring*.3f*(1-in); s=.5f+.5f*tanhf(src[1][i]*1.6f-.35f);for(int k=0;k<9;k++){F dx=fabsf(x/4.f-ov[k][0]),dy=fabsf(y/4.f-ov[k][1]);dx=fminf(dx,NX-dx);dy=fminf(dy,NY-dy);F q=expf(-(dx*dx*.7f+dy*dy)/(ov[k][2]*ov[k][2]*.8f));s+=(1-s)*q;src[0][i]+=(.72f-src[0][i])*q;}src[1][i]=(s*(1-ring))*(1-in)+1.f*in; src[2][i]=.5f+.22f*src[2][i];
  for(int c=0;c<3;c++)d[c][i]=src[c][i];}
 F dt=P[0],px=dt*DW/6.2832f;
 for(int k=0;k<steps;k++){
  for(int i=0;i<NX*NY;i++)buf[i]=w0[i];fft(buf,-1);
  for(int y=0;y<NY;y++){F ky=(y<=NY/2?y:y-NY)*2;for(int x=0;x<NX;x++){F kx=x<=NX/2?x:x-NX,q=kx*kx+ky*ky;C s=q?buf[y*NX+x]/q:0;C u=I*ky*s,w=-I*kx*s;buf[y*NX+x]=u+I*w;}}
  fft(buf,1);for(int i=0;i<NX*NY;i++){U[i]=crealf(buf[i]);V[i]=cimagf(buf[i]);}
  F g=px/4;
#pragma omp parallel for
  for(int y=0;y<NY;y++)for(int x=0;x<NX;x++){int i=y*NX+x;F a=x-.5f*g*U[i],c=y-.5f*g*V[i];F u=lin(U,NX,NY,a,c),w=lin(V,NX,NY,a,c);F z=cub(w0,NX,NY,x-g*u,y-g*w);F sh=k*P[10];F g0=fix[i]+keep[i]*(lin(E1,NX,NY,x-sh,y)+lin(E2,NX,NY,x+sh,y));w1[i]=z+P[1]*(g0-z);}
  {static double want;double v=0;for(int i=0;i<NX*NY;i++)v+=w1[i]*w1[i];v=sqrt(v/(NX*NY));if(k==110){want=v;fprintf(stderr,"want %f\n",v);}if(k>110){F f=1+.06f*(want/v-1);for(int i=0;i<NX*NY;i++)w1[i]*=f;}}
  memcpy(w0,w1,sizeof w0);
  for(int c=0;c<3;c++){blur(d[c],b,DW,DH,c==2?2:4);
#pragma omp parallel for
   for(int y=0;y<DH;y++)for(int x=0;x<DW;x++){int i=y*DW+x;F X=(x+.5f)/4-.5f,Y=(y+.5f)/4-.5f;F u=lin(U,NX,NY,X,Y),w=lin(V,NX,NY,X,Y);u=lin(U,NX,NY,X-.5f*g*u,Y-.5f*g*w);w=lin(V,NX,NY,X-.5f*g*u,Y-.5f*g*w);F a=x-px*u,o=y-px*w;F z=cub(d[c],DW,DH,a,o);
    z+=(c==2?P[7]:P[2])*(z-lin(b,DW,DH,a,o));z+=(c==2?.02f:c==1?.7f*P[3]:P[3])*(src[c][i]-z);e[i]=z<0?0:z>1?1:z;}
   memcpy(d[c],e,sizeof e);}
  if(k+1==steps||k+1==steps/2){char*base=v[3];static char nb[99];sprintf(nb,k+1==steps?"%s":"%sh",base);v[3]=nb;
 F mx=0;for(int i=0;i<NX*NY;i++)mx=fmaxf(mx,hypotf(U[i],V[i]));fprintf(stderr,"max px/step %f\n",mx*px);
 char nm[99];sprintf(nm,"%s.ppm",v[3]);FILE*f=fopen(nm,"wb");fprintf(f,"P6 %d %d 255\n",DW,DH);for(int i=0;i<DW*DH;i++)for(int c=0;c<3;c++)fputc((int)(d[c][i]*255+.5f),f);fclose(f);
 sprintf(nm,"%s.w",v[3]);f=fopen(nm,"wb");fwrite(w0,4,NX*NY,f);for(int i=0;i<NX*NY;i++)goal[i]=keep[i];fwrite(fix,4,NX*NY,f);fwrite(E1,4,NX*NY,f);fwrite(E2,4,NX*NY,f);fwrite(keep,4,NX*NY,f);fclose(f);sprintf(nm,"%s.s",v[3]);f=fopen(nm,"wb");fprintf(f,"P6 %d %d 255\n",DW,DH);for(int i=0;i<DW*DH;i++)for(int c=0;c<3;c++)fputc((int)(src[c][i]*255+.5f),f);fclose(f);
 v[3]=base;}
 }}
