/* Geometry coverage for CPU-only WebGL implementations.
 *
 * The same 20-byte Blender vertices, joint transforms and camera as the
 * WebGL vertex shader. Software GL drivers can spend most of a frame setting
 * up triangles smaller than one pixel. In that case, compute the front
 * sample of each pixel here and shade occupied 16 x 16 blocks in WebGL 2.
 * Lighting, solar visibility, architectural depth, glass and rain remain
 * in the same shader. This file is freestanding, with no imported runtime.
 */
typedef unsigned char u8;
typedef signed char i8;
typedef unsigned int u32;
typedef signed int i32;
typedef unsigned long usize;
typedef unsigned short u16;
#define EXPORT(s) __attribute__((export_name(s)))
#define SIDE 16
#define MAXCOLS 512
#define BLOCK (SIDE*SIDE)
#define STRIDE 768
#define ROWS 384
#define MAX_TILES (MAXCOLS*MAXCOLS)
typedef struct {
    short p[3];
    i8 n[3];
    u8 kind;
    u8 c[3],slot;
    u8 a,b,w,ao,rough,metal;
} Vertex;
typedef struct {
    float x,y,z;
    float nx,ny,nz;
    float r,g,b,ambient;
    u32 material,finish;
} Projected;
typedef struct {float t;u32 n,c,w;} Sample;
_Static_assert(sizeof(Vertex)==20,"packed Blender geometry");
_Static_assert(sizeof(Sample)==16,"RGBA32UI");
static float frame[20],skin[STRIDE*ROWS];
static Projected *vtx;
static Sample *out;
static u32 lookup[MAX_TILES],tileXY[MAX_TILES],used,capacity,width,height,aa;
static int mode;
static float lower,axisX,axisY,wind,time;
extern u8 __heap_base;
EXPORT("heap") usize heap(void){return (usize)&__heap_base;}
EXPORT("camera") float *camera(void){return frame;}
EXPORT("poses") float *poses(void){return skin;}
EXPORT("tiles") u32 *tiles(void){return tileXY;}
EXPORT("projectedSize") u32 projectedSize(void){return sizeof(Projected);}
void *memset(void *dst,int v,usize n){
    u8 *p=dst;
    for(usize i=0;i<n;i++)p[i]=(u8)v;
    return dst;
}
static inline float minimum(float a,float b){return a<b?a:b;}
static inline float maximum(float a,float b){return a>b?a:b;}
static inline float sat(float x){return minimum(1.f,maximum(0.f,x));}
static inline float plane(const float *m,float x,float y,float z){return m[0]*x+m[1]*y+m[2]*z+m[3];}
static inline float energy(const float *m,float x,float y,float z){return m[0]*x+m[1]*y+m[2]*z;}
static inline u32 pack(float x,float y,float z){
    return (u32)(x+.5f)|((u32)(y+.5f)<<8)|((u32)(z+.5f)<<16);
}
static inline float wave(float angle){
    const float tau=6.28318530718f;
    float a=angle-tau*__builtin_nearbyintf(angle/tau);
    float s=1.2732395447f*a-.40528473456f*a*__builtin_fabsf(a);
    return .225f*(s*__builtin_fabsf(s)-s)+s;
}
EXPORT("begin") void begin(Projected *scratch,Sample *dest,u32 limit,u32 w,u32 h,int pass,u32 samples){
    for(u32 j=0;j<used;j++){
        u32 k=tileXY[j];
        lookup[(k&65535)+MAXCOLS*(k>>16)]=0;
    }
    vtx=scratch;out=dest;capacity=limit;used=0;
    width=w;height=h;mode=pass;aa=samples;
    axisX=frame[12]/maximum(.22f,frame[14]);
    axisY=frame[13]/maximum(.22f,frame[14]);
    wind=frame[15];time=frame[16];
}
// Restore the unshaded geometry of closed doors, steady blinds and trays.
// Each of the four subpixel samples still participates in live depth tests.
EXPORT("occupied") u32 occupied(void){return used;}
EXPORT("restore") int restore(u32 count){
    if(count>capacity)return 0;
    for(u32 j=0;j<count;j++){
        u32 k=tileXY[j];
        lookup[(k&65535)+MAXCOLS*(k>>16)]=j+1;
    }
    used=count;
    return 1;
}
/* The visible tile list is also the address translation for the compact
   coverage atlas. The driver receives only the rows containing samples. */
static inline Sample *pixel(u32 x,u32 y){
    u32 a=x>>4,b=y>>4;
    u32 *slot=&lookup[a+b*MAXCOLS];
    u32 k=*slot;
    if(!k){
        if(used>=capacity)return (Sample*)0;
        tileXY[used]=a|(b<<16);
        *slot=k=++used;
        __builtin_memset(out+(k-1)*BLOCK*aa,0,sizeof(Sample)*BLOCK*aa);
    }
    return out+((k-1)*BLOCK+(x&15)+(y&15)*SIDE)*aa;
}
// Same inverse-transpose normal transform as MESH_VERTEX. Reuse each
// joint across all its rigid points. Blended areas get their own cofactor.
static inline void normal_basis(float *n,const float *m){
    for(int i=0;i<3;i++){
        const float *a=m+((1+i)%3)*4,*b=m+((2+i)%3)*4;
        n[4*i]=a[1]*b[2]-a[2]*b[1];
        n[4*i+1]=a[2]*b[0]-a[0]*b[2];
        n[4*i+2]=a[0]*b[1]-a[1]*b[0];
    }
    if(energy(m,n[0],n[1],n[2])<0.f){
        for(int i=0;i<3;i++)for(int j=0;j<3;j++)n[4*i+j]*=-1.f;
    }
}
static inline void project(const Vertex *raw,u32 count,u32 row){
    float normals[56][12];
    u8 ready[56]={0};
    const float *matrix=skin+row*STRIDE,*record=matrix+168*4;
    float gain=(1.f-record[1])*(1.f-record[3]);
    float sway=record[10]*wind;
    lower=record[0];
    for(u32 i=0;i<count;i++){
        const Vertex *a=raw+i;
        // The exporter partitions by material before deduplicating. A
        // transparent index never references a solid vertex or vice versa.
        if((mode==1)!=(a->kind==5||a->kind==24))continue;
        Projected *p=vtx+i;
        const float *m=matrix+12*a->a;
        float interpolated[12];
        if(a->w){
            const float *b=matrix+12*a->b;
            float w=a->w*(1.f/255.f);
            for(int j=0;j<12;j++)interpolated[j]=m[j]*(1.f-w)+b[j]*w;
            m=interpolated;
        }
        float px=a->p[0]*(1.f/4096.f),py=a->p[1]*(1.f/4096.f),pz=a->p[2]*(1.f/4096.f);
        float x=plane(m,px,py,pz),y=plane(m+4,px,py,pz),z=plane(m+8,px,py,pz);
        if(sway>.000001f){
            float w=1.f-sat(a->p[2]/10060.f);
            float s=wave((px+m[3])*2.31f+(py+m[7])*1.744f+2.5f*time+.71f*(pz+m[11]));
            float d=w*w*sway*(s+.28f*wave(.67f*time+(pz+m[11])*6.92f+1.570796327f));
            x+=m[1]*d;y+=m[5]*d;z+=m[9]*d;
        }
        if(mode<0){
            float h=maximum(0.f,z-lower);
            x-=h*axisX;y-=h*axisY;z=lower+.002f;
            p->ambient=gain*(.368f-.061f*minimum(2.f,h));
        }else{
            float X=a->n[0],Y=a->n[1],Z=a->n[2];
            float blend[12],*n=normals[a->a];
            if(a->w){
                n=blend;normal_basis(n,m);
            }else if(!ready[a->a]){
                normal_basis(n,m);ready[a->a]=1;
            }
            float nx=energy(n,X,Y,Z),ny=energy(n+4,X,Y,Z),nz=energy(n+8,X,Y,Z);
            float scale=127.f/__builtin_sqrtf(maximum(1e-16f,nx*nx+ny*ny+nz*nz));
            p->nx=128.f+scale*nx;p->ny=128.f+scale*ny;p->nz=128.f+scale*nz;
            const float *tint=matrix+4*(171+a->slot);
            float w=tint[3],f=1.f-w;
            p->r=a->c[0]*f+255.f*tint[0]*w;
            p->g=a->c[1]*f+255.f*tint[1]*w;
            p->b=a->c[2]*f+255.f*tint[2]*w;
            p->material=((u32)a->kind)<<24;
            p->ambient=a->ao;
            p->finish=((u32)a->rough<<8)|((u32)(a->metal>>1)<<16)|(row<<23);
            if(mode==2)z=lower*2.f-z;
        }
        p->x=plane(frame,x,y,z);
        p->y=plane(frame+4,x,y,z);
        p->z=plane(frame+8,x,y,z);
    }
}
static inline void cover(Sample *s,const Projected *a,const Projected *b,const Projected *c,float u,float v,float w){

    #define MIX(F) (a->F*u+b->F*v+c->F*w)
    float z=MIX(z);
    if(mode<0){
        u32 opacity=(u32)(MIX(ambient)*65535.f+.5f);
        if(opacity>s->n){s->t=z;s->n=opacity;}
    }else if(z>1.f&&z<239.f&&(s->t==0.f||z<s->t)){
        s->t=z;
        s->n=0xff000000|pack(MIX(nx),MIX(ny),MIX(nz));
        s->c=a->material|pack(MIX(r),MIX(g),MIX(b));
        s->w=a->finish|(u32)(MIX(ambient)+.5f);
    }
    #undef MIX
}

// Four rotated subpixel positions in parallel. Use the same multiply and
// subtract order as in the single-sample pass and visit the bits in order.
typedef float f4 __attribute__((vector_size(16)));
typedef int i4 __attribute__((vector_size(16)));
static inline int draw(const u32 *idx,u32 count,u32 first,u32 taps){
    for(u32 k=0;k<count;k+=3){
        const Projected *a=vtx+(idx[k]-first),*b=vtx+(idx[k+1]-first),*c=vtx+(idx[k+2]-first);
        float left=minimum(a->x,minimum(b->x,c->x)),right=maximum(a->x,maximum(b->x,c->x));
        float bottom=maximum(a->y,maximum(b->y,c->y)),top=minimum(a->y,minimum(b->y,c->y));
        float margin=taps==1?.5f:.125f;
        int x0=(int)__builtin_ceilf(left+margin-1.f);
        int x1=(int)__builtin_floorf(right-margin);
        int y0=(int)__builtin_ceilf(top+margin-1.f);
        int y1=(int)__builtin_floorf(bottom-margin);
        if(x0<0)x0=0;
        if(y0<0)y0=0;
        if(x1>=(int)width)x1=(int)width-1;
        if(y1>=(int)height)y1=(int)height-1;
        if(x1<x0||y1<y0)continue;
        float bx=b->x-a->x,by=b->y-a->y,cx=c->x-a->x,cy=c->y-a->y;
        float det=bx*cy-cx*by;
        if(__builtin_fabsf(det)<1.e-10f)continue;
        float denom=1.f/det;
        bx*=denom;by*=denom;cx*=denom;cy*=denom;
        // A slat seen on the diagonal can be several hundred pixels wide
        // and just a fraction of a pixel thick. Bound the intersection of
        // the triangle with this row's sample strip, conservatively. Keep
        // the same barycentric test and sample order as the short path.
        int long_edge=x1-x0>=6&&y1-y0>=2;
        const Projected *lo=a,*mid=b,*hi=c;
        float climb=0.f,start=0.f,end=0.f;
        if(long_edge){
            if(mid->y<lo->y){const Projected *p=lo;lo=mid;mid=p;}
            if(hi->y<mid->y){const Projected *p=mid;mid=hi;hi=p;}
            if(mid->y<lo->y){const Projected *p=lo;lo=mid;mid=p;}
            climb=(hi->x-lo->x)/(hi->y-lo->y);
            start=(mid->x-lo->x)/maximum(.00001f,mid->y-lo->y);
            end=(hi->x-mid->x)/maximum(.00001f,hi->y-mid->y);
        }
        for(int y=y0;y<=y1;y++){
          int from=x0,last=x1;
          if(long_edge){
            float s=maximum(lo->y,y+margin-.015f),t=minimum(hi->y,y+1.f-margin+.015f);
            float reach=s-lo->y,span=t-lo->y;
            float ax=lo->x+climb*reach,bx1=lo->x+climb*span;
            float l=minimum(ax,bx1),r=maximum(ax,bx1);
            float xlo=s<mid->y?lo->x+reach*start:hi->x+(s-hi->y)*end;
            float xhi=t<mid->y?lo->x+span*start:hi->x+(t-hi->y)*end;
            l=minimum(l,minimum(xlo,xhi));
            r=maximum(r,maximum(xlo,xhi));
            if(s<=mid->y&&t>=mid->y){l=minimum(l,mid->x);r=maximum(r,mid->x);}
            int xL=(int)__builtin_floorf(l-.091f),xR=(int)__builtin_floorf(r+.091f);
            if(xL>from)from=xL;
            if(xR<last)last=xR;
          }
          for(int x=from;x<=last;x++){
            if(taps==4){
                f4 sx=(float)x+(f4){.375f,.875f,.125f,.625f}-a->x;
                f4 sy=(float)y+(f4){.125f,.375f,.625f,.875f}-a->y;
                f4 v=sx*cy-sy*cx,w=bx*sy-by*sx,u=1.f-v-w;
                i4 miss=(u<-.00001f)|(v<-.00001f)|(w<-.00001f);
                u32 hits=15u^__builtin_wasm_bitmask_i32x4(miss);
                if(!hits)continue;
                Sample *p=pixel((u32)x,(u32)y);
                if(!p)return 0;
                if(hits&1)cover(p,a,b,c,u[0],v[0],w[0]);
                if(hits&2)cover(p+1,a,b,c,u[1],v[1],w[1]);
                if(hits&4)cover(p+2,a,b,c,u[2],v[2],w[2]);
                if(hits&8)cover(p+3,a,b,c,u[3],v[3],w[3]);
            }else{
                float sx=(float)x+.5f-a->x;
                float sy=(float)y+.5f-a->y;
                float v=sx*cy-sy*cx,w=bx*sy-by*sx,u=1.f-v-w;
                if(u<-.00001f||v<-.00001f||w<-.00001f)continue;
                Sample *p=pixel((u32)x,(u32)y);
                if(!p)return 0;
                cover(p,a,b,c,u,v,w);
            }
          }
        }
    }
    return 1;
}
EXPORT("instance") int instance(const Vertex *v,const u32 *indices,u32 first,u32 count,u32 start,u32 opaque,u32 row){
    project(v+first,count,row);
    const u32 *idx=indices+start;
    return aa==1?draw(idx,opaque,first,1):draw(idx,opaque,first,4);
}
static inline float byte(u32 v,int s){return (v>>s)&255;}
/* Average the four samples of a subpixel surface. Preserve the nearest
   surface's actual depth, never a depth between an arm and the road. */
EXPORT("finish") int finish(void){
    if(aa==1)return used;
    for(u32 j=0;j<used*BLOCK;j++){
        const Sample *t=out+4*j,*nearest=t;
        int n=0;
        for(int i=0;i<4;i++)if(t[i].t){
            if(!n||t[i].t<nearest->t)nearest=t+i;
            n++;
        }
        if(!n){out[j]=(Sample){0};continue;}
        float x=0,y=0,z=0,r=0,g=0,b=0,l=0;
        // A polished bead smaller than a pixel must not assign chrome
        // response to a whole tyre, jacket or pane. Average the material
        // properties of covered samples on the same actor as the depth.
        float rough=0.f,metal=0.f;
        int total=0;
        for(int i=0;i<4;i++){
            const Sample *s=t+i;
            if(!s->t)continue;
            r+=byte(s->c,0);g+=byte(s->c,8);b+=byte(s->c,16);
            if((s->w>>23)==(nearest->w>>23)){
                x+=byte(s->n,0);y+=byte(s->n,8);z+=byte(s->n,16);
                l+=byte(s->w,0);rough+=byte(s->w,8);metal+=(s->w>>16)&127;
                total++;
            }
        }
        Sample value=*nearest;
        value.n=pack(x/total,y/total,z/total)|((u32)((255*n+2)/4)<<24);
        value.c=pack(r/n,g/n,b/n)|(value.c&0xff000000);
        value.w=((u32)(l/total+.5f))|((u32)(rough/total+.5f)<<8)|
            ((u32)(metal/total+.5f)<<16)|(value.w&0xff800000);
        out[j]=value;
    }
    return used;
}
