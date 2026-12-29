"use strict";
const $=id=>document.getElementById(id),cv=$('c');
const gl=cv.getContext('webgl2',{antialias:false,powerPreference:'high-performance'});
if(!gl){$('start').innerHTML='<p>Dein Browser unterstützt kein WebGL 2. Bitte öffne das Spiel in einem aktuellen Browser.</p>';throw new Error('no webgl2')}
const N=130,CS=2,H=2.7,LM=6,TOTAL=5;
let lintel;
let RNG=Math.random;const rnd=(a=1,b)=>b===undefined?RNG()*a:a+RNG()*(b-a);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

/* ---------- Welt ---------- */
let solid,lamp,open,P,M,tapes,door,S;
const isS=(x,z)=>x<0||z<0||x>=N||z>=N||solid[z*N+x]===1;
const solidAt=(wx,wz)=>isS(Math.floor(wx/CS),Math.floor(wz/CS));
const center=i=>[(i%N+.5)*CS,(Math.floor(i/N)+.5)*CS];
const cellOf=(x,z)=>Math.floor(z/CS)*N+Math.floor(x/CS);
function bfs(from){
  const d=new Int16Array(N*N).fill(-1),par=new Int16Array(N*N).fill(-1),q=[from];d[from]=0;
  for(let h=0;h<q.length;h++){const c=q[h];for(const n of [c+1,c-1,c+N,c-N])if(!solid[n]&&d[n]<0){d[n]=d[c]+1;par[n]=c;q.push(n)}}
  return {d,par,q};
}
function los(ax,az,bx,bz){
  const n=Math.ceil(Math.hypot(bx-ax,bz-az)/.2);
  for(let i=1;i<n;i++){const t=i/n;if(solidAt(ax+(bx-ax)*t,az+(bz-az)*t))return false}
  return true;
}
function genWorld(){SHELF=null;
  solid=new Uint8Array(N*N);
  for(let i=0;i<N;i++)solid[i]=solid[(N-1)*N+i]=solid[i*N]=solid[i*N+N-1]=1;
  for(let k=0;k<1900;k++){
    let x=1+(rnd(N-2)|0),z=1+(rnd(N-2)|0);const h=rnd()<.5,len=rnd()<.25?1:2+(rnd(4)|0);
    for(let j=0;j<len;j++){if(x<N-1&&z<N-1)solid[z*N+x]=1;h?x++:z++}
  }
  const s=2*N+2;
  for(let z=1;z<5;z++)for(let x=1;x<5;x++)solid[z*N+x]=0;
  const r=bfs(s);
  for(let i=0;i<N*N;i++)if(r.d[i]<0)solid[i]=1;
  open=r.q;
  lintel=new Uint8Array(N*N);
  for(const i of r.q){const x=i%N,z=i/N|0;if(x+z<9)continue;const ew=solid[i-1]&&solid[i+1]&&!solid[i-N]&&!solid[i+N],ns=solid[i-N]&&solid[i+N]&&!solid[i-1]&&!solid[i+1];
    if((ew||ns)&&rnd()<.6)lintel[i]=ew?1:2;
    else if(rnd()<.035&&!solid[i-1]&&!solid[i+1])lintel[i]=1}
  lamp=new Uint8Array(N*N);
  for(let z=1;z<N-1;z+=2)for(let x=1;x<N-1;x+=2)if(!solid[z*N+x]){const v=rnd();lamp[z*N+x]=v<.14?64:v<.23?128:255}
  return {s,r};
}

function genMarket(){
  /* Kiosk: kleiner Laden mit Regalen und Theke, über einen Gang mit dem Lager verbunden */
  solid=new Uint8Array(N*N).fill(1);
  SHELF=new Uint8Array(N*N);
  const carve=(x0,x1,z0,z1)=>{for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)solid[z*N+x]=0};
  carve(7,15,57,65);
  carve(16,45,64,65);
  carve(46,54,63,69);
  solid[58*N+8]=1;solid[59*N+8]=1;
  for(let x=47;x<=51;x++){for(const z of [63,66]){SHELF[z*N+x]=1;solid[z*N+x]=1}}
  for(let z=64;z<=68;z++){SHELF[z*N+53]=1;solid[z*N+53]=1}
  const s=69*N+47,r=bfs(s);
  for(let i=0;i<N*N;i++)if(r.d[i]<0)solid[i]=1;
  open=r.q;lintel=new Uint8Array(N*N);
  lamp=new Uint8Array(N*N);
  for(let z=1;z<N-1;z+=2)for(let x=1;x<N-1;x+=2)if(!solid[z*N+x]){const v=rnd();lamp[z*N+x]=v<.14?64:v<.23?128:255}
  const w=(x,z)=>[(x+.5)*CS,(z+.5)*CS];
  MARKET={spots:[[47,64],[50,65],[46,68],[51,68],[53,69]].map(([x,z])=>w(x,z)),cab:w(8,58.5),start:w(47,69),rag:w(54,66),
    bossPath:[[77,129],[89,129],[93,129],[93,137],[101,139]]};
  return {s,r};
}
/* ---------- Texturen (1024px) mit Normalmaps ---------- */
function upload(c){
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,16);
  return t;
}
const TS=1024;
function mk(){const c=document.createElement('canvas');c.width=c.height=TS;return [c,c.getContext('2d',{willReadFrequently:true})]}
function grain(g,amp){const d=g.getImageData(0,0,TS,TS),a=d.data;for(let i=0;i<a.length;i+=4){const n=(Math.random()-.5)*amp;a[i]+=n;a[i+1]+=n;a[i+2]+=n}g.putImageData(d,0,0)}
function stains(g,n,col,max,al=.16){for(let i=0;i<n;i++){const r=rnd(12,max),x=rnd(r,TS-r),y=rnd(r,TS-r),gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(${col},${rnd(.03,al)})`);gr.addColorStop(.75,`rgba(${col},${rnd(.02,al*.6)})`);gr.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r)}}
function normalFrom(c,str){
  const src=c.getContext('2d').getImageData(0,0,TS,TS).data,h=new Float32Array(TS*TS);
  for(let i=0;i<h.length;i++)h[i]=(src[i*4]+src[i*4+1]+src[i*4+2])/765;
  const [o,g]=mk(),img=g.createImageData(TS,TS),d=img.data,m=TS-1;
  for(let y=0;y<TS;y++)for(let x=0;x<TS;x++){
    const dx=(h[y*TS+((x+1)&m)]-h[y*TS+((x-1)&m)])*str,dy=(h[((y+1)&m)*TS+x]-h[((y-1)&m)*TS+x])*str,l=Math.hypot(dx,dy,1),k=(y*TS+x)*4;
    d[k]=(-dx/l*.5+.5)*255;d[k+1]=(-dy/l*.5+.5)*255;d[k+2]=(1/l*.5+.5)*255;d[k+3]=255;
  }
  g.putImageData(img,0,0);return upload(o);
}
function texWall(){const [c,g]=mk();
  g.fillStyle='#b8a84f';g.fillRect(0,0,TS,TS);
  for(let x=0;x<TS;x+=128){g.fillStyle='rgba(110,92,24,.11)';g.fillRect(x+8,0,36,TS);g.fillStyle='rgba(255,246,175,.13)';g.fillRect(x+60,0,5,TS);g.fillRect(x+76,0,2,TS);
    g.strokeStyle='rgba(100,84,22,.26)';g.lineWidth=4;for(let y=0;y<TS;y+=64){g.beginPath();g.moveTo(x+90,y+8);g.lineTo(x+104,y+28);g.lineTo(x+118,y+8);g.stroke();g.beginPath();g.moveTo(x+104,y+36);g.lineTo(x+104,y+56);g.stroke()}}
  g.fillStyle='rgba(60,45,5,.2)';for(let x=0;x<TS;x+=512)g.fillRect(x,0,2,TS);
  stains(g,45,'95,66,10',150);stains(g,7,'70,45,5',90,.3);
  for(let i=0;i<30;i++){const x=rnd(TS),y=rnd(TS*.4),l=rnd(60,260),gr=g.createLinearGradient(0,y,0,y+l);gr.addColorStop(0,'rgba(80,55,8,.13)');gr.addColorStop(1,'rgba(80,55,8,0)');g.fillStyle=gr;g.fillRect(x,y,rnd(2,7),l)}
  grain(g,24);return c}
function texFloor(){const [c,g]=mk();
  g.fillStyle='#7f6c3a';g.fillRect(0,0,TS,TS);
  g.lineWidth=2;for(let i=0;i<60000;i++){const l=rnd(-45,45),x=rnd(TS),y=rnd(TS),a=rnd(6.28);g.strokeStyle=`rgb(${128+l},${109+l},${58+l*.6})`;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*5,y+Math.sin(a)*5);g.stroke()}
  stains(g,55,'30,20,4',170,.22);grain(g,34);return c}
function texCeil(){const [c,g]=mk();
  g.fillStyle='#c8c29c';g.fillRect(0,0,TS,TS);
  for(let i=0;i<22000;i++){g.fillStyle=`rgba(75,66,38,${rnd(.15,.5)})`;g.fillRect(rnd(TS),rnd(TS),rnd(1,4),rnd(1,4))}
  stains(g,10,'120,74,10',150,.24);grain(g,16);
  for(let i=0;i<=TS;i+=512){g.fillStyle='#57523c';g.fillRect(i-7,0,14,TS);g.fillRect(0,i-7,TS,14);g.fillStyle='#ded9bd';g.fillRect(i-4,0,8,TS);g.fillRect(0,i-4,TS,8)}
  return c}

/* ---------- Lightmap: weiche Schatten + Kontaktschatten ---------- */
function bakeLight(){
  const W=N*LM,d=new Uint8Array(W*W*4),filled=new Uint8Array(W*W),lamps=[];
  for(let i=0;i<N*N;i++)if(lamp[i]>100)lamps.push([...center(i),lamp[i]===128]);
  const near=[];for(const l of lamps){const cx=Math.floor(l[0]/CS),cz=Math.floor(l[1]/CS);for(let z=cz-4;z<=cz+4;z++)for(let x=cx-4;x<=cx+4;x++)if(x>=0&&z>=0&&x<N&&z<N)(near[z*N+x]||(near[z*N+x]=[])).push(l)}
  for(let j=0;j<W;j++)for(let i=0;i<W;i++){
    const wx=(i+.5)*CS/LM,wz=(j+.5)*CS/LM,c=cellOf(wx,wz),k=j*W+i;
    if(solid[c])continue;
    let a=0,b=0;
    for(const l of near[c]||[]){
      const dist=Math.hypot(l[0]-wx,l[1]-wz);if(dist>8)continue;
      let v=0;for(const [ox,oz] of [[-.5,-.25],[.5,.25],[.3,-.3],[-.3,.3]])if(los(wx,wz,l[0]+ox,l[1]+oz))v+=.25;
      const e=v*(1-dist/8)**2*1.15/(1+dist*dist*.07);
      l[2]?b+=e:a+=e;
    }
    let occ=0;for(let q=0;q<12;q++){const an=q*Math.PI/6;if(solidAt(wx+Math.cos(an)*.45,wz+Math.sin(an)*.45))occ++}
    d[k*4]=clamp(a*170,0,255);d[k*4+1]=clamp(b*170,0,255);d[k*4+2]=255-occ*19;d[k*4+3]=255;filled[k]=1;
  }
  for(let pass=0;pass<3;pass++){const add=[];for(let j=1;j<W-1;j++)for(let i=1;i<W-1;i++){const k=j*W+i;if(filled[k])continue;for(const n of [k-1,k+1,k-W,k+W])if(filled[n]){d.copyWithin(k*4,n*4,n*4+4);add.push(k);break}}for(const k of add)filled[k]=1}
  const src=d.slice();
  for(let j=8;j<W-8;j++)for(let i=8;i<W-8;i++){const k=j*W+i;if(!filled[k])continue;
    for(let ch=0;ch<2;ch++){let sum=0,n=0;for(const [a,b] of [[-7,0],[7,0],[0,-7],[0,7],[-4,-4],[4,4],[4,-4],[-4,4],[0,0]]){const q=k+b*W+a;if(filled[q]){sum+=src[q*4+ch];n++}}d[k*4+ch]=clamp(src[k*4+ch]*.82+sum/n*.24,0,255)}}
  return {d,W};
}
function dataTex(w,h,fmt,int,data,filter){
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(gl.TEXTURE_2D,0,int,w,h,0,fmt,gl.UNSIGNED_BYTE,data);
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,filter);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  return t;
}

/* ---------- Geometrie ---------- */
function mesh(a){
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);
  [[0,3,0],[1,3,12],[2,2,24],[3,1,32]].forEach(([i,n,o])=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,o)});
  return {vao,b,n:a.length/9};
}
function quad(a,p0,p1,p2,p3,n,uv,m){
  const u=[[uv[0],uv[1]],[uv[2],uv[1]],[uv[2],uv[3]],[uv[0],uv[3]]],p=[p0,p1,p2,p3];
  for(const i of [0,1,2,0,2,3])a.push(...p[i],...n,...u[i],m);
}
function box(a,x0,y0,z0,x1,y1,z1,m){
  const u=[0,0,1,1];
  quad(a,[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],u,m);
  quad(a,[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],u,m);
  quad(a,[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],u,m);
  quad(a,[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],u,m);
  quad(a,[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],u,m);
  quad(a,[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0],u,m);
}
function worldMesh(){
  const a=[],E=N*CS;
  quad(a,[0,0,E],[E,0,E],[E,0,0],[0,0,0],[0,1,0],[0,E/1.6,E/1.6,0],1);
  quad(a,[0,H,0],[E,H,0],[E,H,E],[0,H,E],[0,-1,0],[0,0,E/1.2,E/1.2],2);
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){
    if(!solid[z*N+x]||(SHELF&&SHELF[z*N+x]))continue;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      if(isS(x+dx,z+dz))continue;
      const cx=(x+.5+dx*.5)*CS,cz=(z+.5+dz*.5)*CS,tx=dz,tz=-dx;
      const strip=(y0,y1,off,m)=>{const ax=cx-tx*CS/2+dx*off,az=cz-tz*CS/2+dz*off,bx=cx+tx*CS/2+dx*off,bz=cz+tz*CS/2+dz*off,s=(ax*tx+az*tz)/1.5;
        quad(a,[ax,y0,az],[bx,y0,bz],[bx,y1,bz],[ax,y1,az],[dx,0,dz],[s,y0/1.5,s+CS/1.5,y1/1.5],m)};
      strip(0,H,0,0);strip(0,.11,.012,3);
      if(rnd()<.03){const u=rnd(-.5,.5),px=cx+tx*u+dx*.012,pz=cz+tz*u+dz*.012,yy=rnd(1.95,2.3),k=Math.floor(rnd(4)),o=.01;quad(a,[px-tx*.3+dx*o,yy-.12,pz-tz*.3+dz*o],[px+tx*.3+dx*o,yy-.12,pz+tz*.3+dz*o],[px+tx*.3+dx*o,yy+.12,pz+tz*.3+dz*o],[px-tx*.3+dx*o,yy+.12,pz-tz*.3+dz*o],[dx,0,dz],[k/4,0,(k+1)/4,1],16)}
      if(rnd()<.05){const u=rnd(-.6,.6),px=cx+tx*u+dx*.015,pz=cz+tz*u+dz*.015,q=(w,y0,y1,o,m)=>quad(a,[px-tx*w+dx*o,y0,pz-tz*w+dz*o],[px+tx*w+dx*o,y0,pz+tz*w+dz*o],[px+tx*w+dx*o,y1,pz+tz*w+dz*o],[px-tx*w+dx*o,y1,pz-tz*w+dz*o],[dx,0,dz],[0,0,1,1],m);
        q(.075,.3,.42,0,11);q(.012,.345,.385,.002,5);for(const e of [-.035,.035]){const qx=px+tx*e,qz=pz+tz*e;quad(a,[qx-tx*.008+dx*.018*.2,.35,qz-tz*.008+dz*.004],[qx+tx*.008+dx*.004,.35,qz+tz*.008+dz*.004],[qx+tx*.008+dx*.004,.375,qz+tz*.008+dz*.004],[qx-tx*.008+dx*.004,.375,qz-tz*.008+dz*.004],[dx,0,dz],[0,0,1,1],5)}}
    }
  }
  for(let i=0;i<N*N;i++){if(!lintel[i])continue;const x=(i%N)*CS,z=(i/N|0)*CS,y=2.3,o=lintel[i]===1?[x,z+.85,x+CS,z+1.15]:[x+.85,z,x+1.15,z+CS];
    const [x0,z0,x1,z1]=o,U=(p,q,r,s,n,w)=>quad(a,p,q,r,s,n,[0,y/1.5,w/1.5,H/1.5],0);
    U([x0,y,z1],[x1,y,z1],[x1,H,z1],[x0,H,z1],[0,0,1],x1-x0);U([x1,y,z0],[x0,y,z0],[x0,H,z0],[x1,H,z0],[0,0,-1],x1-x0);
    U([x1,y,z1],[x1,y,z0],[x1,H,z0],[x1,H,z1],[1,0,0],z1-z0);U([x0,y,z0],[x0,y,z1],[x0,H,z1],[x0,H,z0],[-1,0,0],z1-z0);
    quad(a,[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],[0,-1,0],[0,0,1,.3],3);
  }
  return mesh(a);
}

/* ---------- Shader ---------- */
function prog(vs,fs){
  const p=gl.createProgram();
  for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;\n'+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));gl.attachShader(p,o)}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n)}
  return {p,u};
}
const world=prog(`
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec2 uv;layout(location=3)in float m;
uniform mat4 uVP,uM;out vec3 wp,wn;out vec2 vuv;out float vm;
void main(){vec4 w=uM*vec4(p,1);wp=w.xyz;wn=mat3(uM)*n;vuv=uv;vm=m;gl_Position=uVP*w;}`,`
in vec3 wp,wn;in vec2 vuv;in float vm;out vec4 o;
uniform sampler2D tW,tF,tC,tL,tS,nW,nF,nC;uniform float uE;uniform vec3 uSafe;uniform sampler2D tSG;uniform vec3 uTint;uniform vec4 uGlow;uniform vec3 uGlowC;uniform vec3 uCam,uDir;uniform float uFlick,uPow,uTorch,uTime,uDoor;
float lum(vec3 c){return dot(c,vec3(.33));}
void main(){
  int m=int(vm+.5);vec3 n=normalize(wn),alb=vec3(.5),emi=vec3(0);float spec=0.;
  vec3 tw=texture(tW,vuv).rgb,tf=texture(tF,vuv).rgb,tc=texture(tC,vuv).rgb;
  vec2 lp=(wp.xz+(m==0||m==3?n.xz*.28:vec2(0)))/uE;
  vec4 L=texture(tL,lp);
  float ao=L.b;
  if(m==0){
    alb=tw;
    vec3 t=normalize(cross(vec3(0,1,0),n)),k=texture(nW,vuv).xyz*2.-1.;
    n=normalize(t*k.x+vec3(0,1,0)*k.y+n*k.z);
    ao*=mix(.5,1.,smoothstep(0.,.6,wp.y))*mix(.62,1.,smoothstep(0.,.5,2.7-wp.y));
  }else if(m==1){
    alb=tf*.9;vec3 k=texture(nF,vuv).xyz*2.-1.;float dsz=length(wp.xz-uSafe.xy)-uSafe.z;alb*=mix(vec3(1.),vec3(.8,1.08,.86),smoothstep(.4,-.4,dsz));emi=vec3(.08,.9,.36)*exp(-abs(dsz)*8.)*.5;
    n=normalize(vec3(k.x,k.z,-k.y));
    float wet=smoothstep(.62,.9,sin(wp.x*.71)*sin(wp.z*.53)+.35*sin(wp.x*2.3+wp.z*1.7));
    alb*=1.-.35*wet;spec=wet*.9;
  }else if(m==2){
    alb=tc;{vec3 k=texture(nC,vuv).xyz*2.-1.;n=normalize(vec3(k.x,-k.z,k.y));}
    ivec2 c=ivec2(floor(wp.xz/2.));vec2 f=abs(fract(wp.xz/2.)-.5);
    float s=texelFetch(tS,c,0).r;
    if(s>.1&&f.x<.3&&f.y<.15){
      float on=s<.35?0.:s<.7?uFlick:1.;on*=uPow;
      float tube=.72+.28*smoothstep(.5,1.,cos(wp.z*42.));
      emi=mix(vec3(.12,.12,.1),vec3(1.5,1.45,1.12)*tube,on);alb=vec3(0);
    }
  }else if(m==3){alb=vec3(.23,.19,.09);}
  else if(m==4){alb=vec3(.018,.014,.012)*(1.+.8*sin(wp.y*37.)*sin(wp.x*29.+wp.z*31.));spec=.25;ao=1.;}
  else if(m==5){alb=vec3(.035);spec=.5;ao=1.;}
  else if(m==6){alb=vec3(.23,.2,.15)*(.8+.2*tf.r);spec=.2;ao=1.;}
  else if(m==7){emi=vec3(2.6,.04,.02);alb=vec3(0);}
  else if(m==8){emi=mix(vec3(1.4,.08,.05),vec3(.1,1.5,.35),uDoor);alb=vec3(0);}
  else if(m==9){alb=vec3(.3,.18,.08)*(.7+.6*tc.r);ao=1.;}
  else if(m==10){emi=vec3(1.,.93,.8)*.9;alb=vec3(0);}
  else if(m==11){alb=vec3(.62,.58,.42);spec=.3;}
  else if(m==12){alb=uTint;spec=.08;ao=1.;}
  else if(m==16){vec4 sg=texture(tSG,vuv);alb=sg.rgb*.7;emi=sg.rgb*.28;ao=1.;}
  else if(m==13){alb=vec3(.72,.68,.55);spec=.2;ao=1.;}
  else if(m==14){alb=vec3(.45,.03,.02);emi=vec3(.35,.02,.01)*(.7+.3*sin(uTime*4.));}
  float lamps=(L.r+L.g*uFlick)*uPow*1.5;
  float hemi=m==2?.8:m==0||m==3?.92:1.;
  vec3 col=alb*(vec3(1.,.95,.74)*lamps*hemi*(.85+.15*n.y)+vec3(.014,.015,.02))*ao;
  vec3 tl=uCam-wp;float d=length(tl);tl/=d;
  float cs=dot(-tl,uDir);
  float cone=smoothstep(.82,.95,cs)*.8+smoothstep(.93,.995,cs)*.5;
  float tor=uTorch*cone/(1.8+d*.1+d*d*.048);
  col+=alb*vec3(1.,.97,.9)*tor*max(dot(n,tl),0.)*2.4;
  col+=spec*pow(max(dot(n,tl),0.),30.)*(tor*1.5+lamps*.06)*vec3(1);
  if(m==4)col+=vec3(.09,.08,.05)*pow(1.-abs(dot(n,tl)),3.)*(.3+lamps+tor);
  if(m==1){
    vec3 v=normalize(wp-uCam),r=reflect(v,normalize(mix(vec3(0,1,0),n,.25)));
    if(r.y>.03){vec3 h=wp+r*(2.7/r.y);vec2 c=floor(h.xz/2.),f=abs(fract(h.xz/2.)-.5);float s=texelFetch(tS,ivec2(clamp(c,vec2(0.),vec2(uE/2.-1.))),0).r;
      float on=s<.35?0.:s<.7?uFlick:1.;float pan=(1.-smoothstep(.24,.36,f.x))*(1.-smoothstep(.09,.21,f.y));
      float fr=.04+.96*pow(1.-clamp(-v.y,0.,1.),4.);
      col+=vec3(1.,.95,.75)*pan*on*uPow*step(.1,s)*fr*(.12+spec*.9)*exp(-length(h-wp)*.12);}
  }
  vec3 gv=uGlow.xyz-wp;float gd=length(gv);
  if(uGlow.w>0.)col+=alb*uGlowC*uGlow.w*(.35+.65*max(dot(n,gv/max(gd,.001)),0.))/(1.+gd*gd*3.);
  col+=emi;
  float fog=1.-exp(-pow(d*.062,1.7));
  col=mix(col,vec3(.028,.024,.009)*(.2+uPow),fog*(m==7?.35:1.));
  o=vec4(col,1);
}`);
const post=prog(`out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`,`
in vec2 uv;out vec4 o;uniform sampler2D tex;uniform float uTime,uFear,uGam,uCalm,uDead,uVhs,uSsao,uFlash,uFade,uPick;uniform sampler2D dep;
float lin(vec2 p){float d=texture(dep,p).r*2.-1.;return 9./(90.05-d*89.95);}
vec3 fxaa(vec2 p){vec2 px=1./vec2(textureSize(tex,0));vec3 L=vec3(.3,.6,.1);vec3 m=texture(tex,p).rgb;
  float nw=dot(texture(tex,p+px*vec2(-1,-1)).rgb,L),ne=dot(texture(tex,p+px*vec2(1,-1)).rgb,L),sw=dot(texture(tex,p+px*vec2(-1,1)).rgb,L),se=dot(texture(tex,p+px).rgb,L);
  vec2 dr=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));float r=min(abs(dr.x),abs(dr.y))+.01;dr=clamp(dr/r,-6.,6.)*px;
  vec3 a=.5*(texture(tex,p-dr*.166).rgb+texture(tex,p+dr*.166).rgb),b=a*.5+.25*(texture(tex,p-dr*.5).rgb+texture(tex,p+dr*.5).rgb);
  float lb=dot(b,L),lm=dot(m,L);return (lb<min(lm,min(min(nw,ne),min(sw,se)))||lb>max(lm,max(max(nw,ne),max(sw,se))))?a:b;}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 q=uv-.5;vec2 p=.5+q*(1.+.05*dot(q,q))/1.0125;
  float k=(uFear*uFear*(1.-.85*uCalm))*uVhs+uDead;
  float line=floor(p.y*120.);
  p.x+=(h(vec2(line,floor(uTime*18.)))-.5)*.02*k*step(.82,h(vec2(floor(uTime*11.),line)));
  p+=sin(vec2(p.y,p.x)*18.+uTime*3.)*.0025*k;
  float ca=.0004+.0014*uVhs+.01*k;
  vec3 mid=fxaa(p);
  vec3 c=vec3(mix(mid.r,texture(tex,p+q*ca).r,.6),mid.g,mix(mid.b,texture(tex,p-q*ca).b,.6));
  if(uSsao>.5){float z=lin(p),occ=0.,a=h(p*731.)*6.28;vec2 asp=vec2(float(textureSize(tex,0).y)/float(textureSize(tex,0).x),1);
    for(int i=0;i<8;i++){float fi=float(i);vec2 o=vec2(cos(a+fi*2.4),sin(a+fi*2.4))*asp*(.02+.06*(fi+1.)/8.)/max(z,.6);
      float d1=z-lin(p+o),d2=z-lin(p-o);
      occ+=clamp((d1+d2)*5./max(z*.25,.3),0.,1.)*step(abs(d1),.6)*step(abs(d2),.6);}
    c*=1.-.6*occ/8.;}
  vec3 b=(textureLod(tex,p,3.).rgb+textureLod(tex,p,5.).rgb)*.5;
  c+=max(b-.38,0.)*.55;
  c=c*(1.+c*.16)/(1.+c*.55)*1.22;
  c=pow(max(c,0.),vec3(1./uGam));
  float g=dot(c,vec3(.3,.6,.1));c=mix(c,vec3(g),.12+.5*uFear);
  c*=1.-dot(q,q)*(1.05+uFear*1.4);
  c+=(h(uv*900.+fract(uTime*7.))-.5)*(.012+.04*uVhs+.12*k);
  c*=1.-.03*uVhs+.03*uVhs*sin(uv.y*900.);
  c=mix(c,vec3(c.r*1.3+.05,c.g*.2,c.b*.2),uDead*.6);
  if(uPick>0.){float r=length(q*vec2(1.6,1));float ring=exp(-pow((r-(1.-uPick)*1.1)*14.,2.));
    c+=vec3(1.,.8,.4)*(ring*uPick*.8+pow(uPick,4.)*.55*(1.-r*.5));}
  c=mix(c,vec3(.75,.02,.0),uFlash*.55);c*=1.-uFade;
  o=vec4(c,1);
}`);

let fbo=gl.createFramebuffer(),fcol,fdep,RW=0,RH=0,quality=1;
function resize(){
  const Q=[[1,8e5],[2,2.4e6],[2.5,8.3e6]][CFG.q],dpr=Math.min(devicePixelRatio||1,Q[0]),k=Math.min(1,Math.sqrt(Q[1]/(innerWidth*innerHeight*dpr*dpr)))*dpr*quality;
  const w=SHOT?1280:Math.max(2,innerWidth*k|0),h=SHOT?720:Math.max(2,innerHeight*k|0);if(w===RW&&h===RH)return;RW=w;RH=h;cv.width=w;cv.height=h;
  if(fcol){gl.deleteTexture(fcol);gl.deleteTexture(fdep)}
  fcol=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,fcol);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  fdep=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,fdep);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,fcol,0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,fdep,0);
}

/* ---------- Matrizen und Figuren ---------- */
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function viewProj(x,y,z,yaw,pit){
  const f=1/Math.tan((CFG.fov+(!SHOT&&innerWidth<innerHeight?12:0))*Math.PI/360),asp=RW/RH,nr=.05,fr=90;
  const fx=Math.sin(yaw)*Math.cos(pit),fy=Math.sin(pit),fz=-Math.cos(yaw)*Math.cos(pit);
  const rx=Math.cos(yaw),rz=Math.sin(yaw),ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy;
  const V=[rx,ux,-fx,0, 0,uy,-fy,0, rz,uz,-fz,0, -(rx*x+rz*z),-(ux*x+uy*y+uz*z),fx*x+fy*y+fz*z,1];
  const Pm=[f/asp,0,0,0,0,f,0,0,0,0,(fr+nr)/(nr-fr),-1,0,0,2*fr*nr/(nr-fr),0],o=[];
  for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=Pm[k*4+r]*V[c*4+k];o[c*4+r]=s}
  return {m:o,dir:[fx,fy,fz]};
}
let limbMesh,tubeMesh,ballMesh,eyeMesh,tapeMesh,standMesh,doorMesh,worldM;
function buildProps(){
  let a=[];const n=9,prof=[[0,1.15],[-.15,.8],[-.5,.62],[-.85,.72],[-1,1]];
  const pt=(i,j)=>{const an=i/n*6.2832,r=prof[j][1];return [Math.cos(an)*r,prof[j][0],Math.sin(an)*r]};
  for(let j=0;j<prof.length-1;j++)for(let i=0;i<n;i++){const q=[pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1)];for(const k of [0,1,2,0,2,3]){const p=q[k];a.push(...p,p[0],0,p[2],0,0,4)}}
  limbMesh=mesh(a);
  a=[];const tp=[[0,.7],[-.08,1],[-.92,.85],[-1,.45]],tq=(i,j)=>{const an=i/14*6.2832;return [Math.cos(an)*tp[j][1],tp[j][0],Math.sin(an)*tp[j][1]]};
  for(let j=0;j<3;j++)for(let i=0;i<14;i++){const q=[tq(i,j),tq(i+1,j),tq(i+1,j+1),tq(i,j+1)];for(const k of [0,1,2,0,2,3]){const p=q[k];a.push(...p,p[0],0,p[2],0,0,12)}}
  tubeMesh=mesh(a);
  const sphere=m=>{const s=[],A=12,B=8,p=(i,j)=>{const u=i/A*6.2832,v=j/B*3.1416;return [Math.sin(v)*Math.cos(u),Math.cos(v),Math.sin(v)*Math.sin(u)]};
    for(let j=0;j<B;j++)for(let i=0;i<A;i++){const q=[p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)];for(const k of [0,1,2,0,2,3])s.push(...q[k],...q[k],0,0,m)}return mesh(s)};
  ballMesh=sphere(4);eyeMesh=sphere(10);
  a=[];box(a,-.19,0,-.11,.19,.048,.11,5);box(a,-.182,.048,-.102,.182,.052,.102,5);
  box(a,-.15,.052,-.09,.15,.055,-.045,13);box(a,-.15,.055,-.078,.15,.0565,-.068,14);
  box(a,-.13,.052,-.022,.13,.054,.066,6);
  for(const rx of [-.075,.075]){const rz=.022;for(let k=0;k<10;k++){const p=k/10*6.2832,q=(k+1)/10*6.2832,R=(r,an)=>[rx+Math.cos(an)*r,.0555,rz+Math.sin(an)*r];
      quad(a,R(.014,p),R(.036,p),R(.036,q),R(.014,q),[0,1,0],[0,0,1,1],13);if(k%3===0)quad(a,R(0,p),R(.016,p-.12),R(.016,p+.12),R(0,p),[0,1,0],[0,0,1,1],13)}}
  box(a,-.19,.012,.11,.19,.03,.114,13);tapeMesh=mesh(a);
  a=[];box(a,-.3,.62,-.25,.3,.68,.25,9);for(const x of [-.26,.21])for(const z of [-.21,.16])box(a,x,0,z,x+.05,.62,z+.05,9);standMesh=mesh(a);
  a=[];box(a,-.55,0,0,.55,2.15,.05,6);box(a,-.66,0,0,-.55,2.25,.09,3);box(a,.55,0,0,.66,2.25,.09,3);box(a,-.66,2.15,0,.66,2.25,.09,3);
  box(a,.32,1.02,.05,.46,1.07,.11,5);box(a,-.28,2.33,0,.28,2.5,.07,8);doorMesh=mesh(a);
}
function draw(ms,m){gl.uniformMatrix4fv(world.u.uM,false,m);gl.bindVertexArray(ms.vao);gl.drawArrays(gl.TRIANGLES,0,ms.n)}
const trs=(x,y,z,yaw,sx=1,sy=sx,sz=sx)=>{const c=Math.cos(yaw),s=Math.sin(yaw);return [c*sx,0,-s*sx,0,0,sy,0,0,s*sz,0,c*sz,0,x,y,z,1]};
/* ---------- Ton ---------- */
let AC,master,sfx,mus,verb,humG,droneG,noiseBuf;
function volumes(){if(!AC)return;master.gain.value=CFG.vol;sfx.gain.value=CFG.sfx;mus.gain.value=CFG.mus}
function audioInit(){
  if(AC){AC.resume();return}
  try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  master=AC.createGain();const comp=AC.createDynamicsCompressor();master.connect(comp);comp.connect(AC.destination);
  sfx=AC.createGain();mus=AC.createGain();sfx.connect(master);mus.connect(master);
  const len=AC.sampleRate*2.8|0,ir=AC.createBuffer(2,len,AC.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len)**3}
  verb=AC.createConvolver();verb.buffer=ir;const wet=AC.createGain();wet.gain.value=.35;verb.connect(wet);wet.connect(master);sfx.connect(verb);
  noiseBuf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  humG=AC.createGain();humG.gain.value=0;humG.connect(sfx);
  for(const [f,v,ty] of [[100,.5,'sine'],[200,.25,'triangle'],[303,.08,'sawtooth'],[7400,.006,'sine']]){const o=AC.createOscillator(),g=AC.createGain();o.type=ty;o.frequency.value=f;g.gain.value=v;o.connect(g);g.connect(humG);o.start()}
  droneG=AC.createGain();droneG.gain.value=0;const lp=AC.createBiquadFilter();lp.frequency.value=240;droneG.connect(lp);lp.connect(mus);
  for(const f of [41,43.7,61.5]){const o=AC.createOscillator();o.type='sawtooth';o.frequency.value=f;o.connect(droneG);o.start()}
  volumes();
}
function env(node,vol,dur,pan=0,att=.005){
  const g=AC.createGain(),t=AC.currentTime;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(vol,.0002),t+att);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  node.connect(g);if(AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(sfx)}else g.connect(sfx);
  node.start(t);node.stop(t+dur+.05);
}
function noise(freq,vol,dur,pan,type='lowpass'){
  if(!AC||vol<.002)return;const s=AC.createBufferSource(),f=AC.createBiquadFilter();s.buffer=noiseBuf;s.loop=true;s.playbackRate.value=rnd(.8,1.2);f.type=type;f.frequency.value=freq;s.connect(f);
  const st=s.start.bind(s),sp=s.stop.bind(s);f.start=t=>st(t,rnd(1.5));f.stop=sp;env(f,vol,dur,pan);
}
function tone(f0,f1,vol,dur,type='sine',pan=0,att){
  if(!AC||vol<.002)return;const o=AC.createOscillator(),t=AC.currentTime;o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);env(o,vol,dur,pan,att);
}
const scream=()=>{for(const f of [610,667,905,1430])tone(f,f*.35,.22,1.5,'sawtooth',rnd(-.4,.4));noise(2600,.6,1.4,0,'bandpass')};
const jumpSound=()=>{for(const f of [233,247,466,740,1108,1175,1661])tone(f*1.4,f*.55,.28,2,f<500?'square':'sawtooth',rnd(-.8,.8),.01);tone(90,24,1,1.6,'sine',0,.005);noise(5200,1,1.8,0,'highpass');noise(900,1,1.2,0,'bandpass')};
const growl=(v,pan)=>{for(const f of [58,63,91])tone(f,f*.7,v*.5,1.6,'sawtooth',pan,.3);noise(420,v*.6,1.5,pan,'bandpass')};

/* ---------- Spiel ---------- */
let LASTVP=null,SHOT=null,state='menu',dirty=false,baked,lmTex,lampTex,tw,tf,tc,nw,nf,nc,msgT=0,flick=1,power=1,outT=0;
const keys={};let touchMove=[0,0],touchRun=false,attackHeld=false,isTouch=matchMedia('(pointer:coarse)').matches;
function say(t,s=4){$('msg').textContent=t;$('msg').style.opacity=1;msgT=s}
function objectives(){
  const all=S.n===TOTAL;
  $('o1').textContent=(all?'☑':'☐')+` Kassetten finden ${S.n}/${TOTAL}`;
  $('o2').textContent=all?'☐ Flieh durch die Tür mit dem grünen Leuchtschild':'☐ Entkomme durch den Ausgang (verschlossen)';
  $('o2').style.opacity=all?1:.55;
}
function newGame(kind='maze'){
  const MK=kind==='market';
  const {s,r}=MK?genMarket():genWorld();
  if(worldM){gl.deleteBuffer(worldM.b);gl.deleteVertexArray(worldM.vao);gl.deleteTexture(lmTex);gl.deleteTexture(lampTex)}
  worldM=worldMesh();baked=bakeLight();
  lmTex=dataTex(baked.W,baked.W,gl.RGBA,gl.RGBA,baked.d,gl.LINEAR);
  lampTex=dataTex(N,N,gl.RED,gl.R8,lamp,gl.NEAREST);
  const [px,pz]=center(s);
  let yaw=Math.PI/2,best=0;if(!MK)for(let a=0;a<4;a++){const an=a*Math.PI/2;let d=0;while(d<20&&!solidAt(px+Math.sin(an)*d,pz-Math.cos(an)*d))d+=.5;if(d>best){best=d;yaw=an}}
  P={x:px,z:pz,yaw,pit:0,st:1,bat:1,torch:true,bob:0,tired:false,noise:0};
  tapes=[];
  const far=r.q.filter(i=>r.d[i]>5);
  for(let k=0;k<TOTAL;k++){
    let pick,bd=-1;for(let t=0;t<60;t++){const c=far[rnd(far.length)|0],[x,z]=center(c);const m=Math.min(Math.hypot(x-px,z-pz),...tapes.map(q=>Math.hypot(x-q.x,z-q.z)));if(m>bd){bd=m;pick=c}}
    const [x,z]=center(pick);tapes.push({x,z,got:false,id:k});
  }
  for(let i=r.q.length-1;i>=0;i--){
    const c=r.q[i],dirs=[[0,-1],[0,1],[-1,0],[1,0]].filter(([dx,dz])=>solid[c+dz*N+dx]);
    const [x,z]=center(c);
    if(dirs.length&&!tapes.some(q=>q.x===x&&q.z===z)){const [dx,dz]=dirs[0];door={x:x+dx*.995,z:z+dz*.995,yaw:Math.atan2(-dx,-dz)};break}
  }
  const mc=far[far.length*.7|0],[mx,mz]=center(mc);
  M={x:mx,z:mz,yaw:0,stun:0,lure:null,state:'wander',path:[],goal:null,think:0,lost:0,step:0,last:0,grace:20,growl:5,seen:false,duck:0};
  SAFE={x:px,z:pz,r:4.2};INV=[];BAGMSG='';items=MK?[]:spawnItems(r.q);
  if(MK){tapes=[];door={x:-60,z:-60,yaw:0};M.x=-60;M.z=-60}
  S={n:0,t:0,fear:0,heart:0,dead:0,ev:rnd(15,30),pick:null,target:null,label:'',camY:0};
  resetCombat();
  $('prompt').classList.remove('on');$('bu').classList.remove('on');$('found').classList.remove('on');
  power=1;outT=0;
  objectives();
}
function move(o,dx,dz,r){
  const free=(x,z)=>!(solidAt(x-r,z-r)||solidAt(x+r,z-r)||solidAt(x-r,z+r)||solidAt(x+r,z+r));
  if(free(o.x+dx,o.z))o.x+=dx;if(free(o.x,o.z+dz))o.z+=dz;
}
function interact(){
  if(state!=='play'||!S.target)return;
  if(S.target===door){if(S.n===TOTAL){mpSend({t:'win'});return finish(true)}say(`Verschlossen. Es fehlen noch ${TOTAL-S.n} Kassetten.`,2.5);noise(300,.5,.18,0);tone(150,90,.3,.12,'square');return}
  if(S.target.kind==='item'){pickItem(S.target);return}
  const t=S.target;if(t.got)return;t.got=true;S.target=null;S.n=tapes.filter(q=>q.got).length;mpSend({t:'tape',i:t.id});S.pick={t:0,x:t.x,z:t.z};objectives();
  [523,659,784,1047,1319].forEach((f,i)=>setTimeout(()=>tone(f,f,.16,.6,'triangle'),i*70));
  noise(3500,.35,.8,0,'highpass');tone(70,34,.8,.9);navigator.vibrate&&navigator.vibrate(60);
  if(M.grace<=0&&M.state!=='chase'){M.state='search';M.goal=cellOf(P.x,P.z);M.path=[]}
  M.grace=Math.min(M.grace,2);
  $('found').innerHTML=`<small>KASSETTE GEBORGEN</small><b>${S.n} / ${TOTAL}</b>`;$('found').classList.remove('on');void $('found').offsetWidth;$('found').classList.add('on');
  const msg=['Falls das jemand sieht: Renn nicht. Er hört es.','Die Räume ordnen sich neu, wenn man nicht hinsieht.','Er hat kein Gesicht. Nur Augen. Und Zähne.','Die Tür war die ganze Zeit da.','Das war das letzte Band. Lauf zur Tür!'][S.n-1];
  say('„'+msg+'“',5);setTimeout(()=>{if(state==='play')speak(msg,{pitch:.6,rate:.9})},700);
}
function monsterAI(dt){
  const T=mpTarget();const dx=T.x-M.x,dz=T.z-M.z,dist=Math.hypot(dx,dz),see=los(M.x,M.z,T.x,T.z);
  if(M.lure){M.lure.t-=dt;if(M.lure.t<=0)M.lure=null}
  if(M.stun>0){M.stun-=dt;return {dist,see,local:T===P}}
  if(M.grace>0){M.grace-=dt}
  else{
    const facing=(dx*Math.sin(M.yaw)+dz*Math.cos(M.yaw))/(dist||1);
    const vis=see&&dist<(T.torch?15:10)&&(facing>.1||dist<4.5);
    if(vis){if(M.state!=='chase'){scream();say('ER HAT DICH GESEHEN. LAUF!',3)}M.state='chase';M.lost=0}
    else if(M.state==='chase'){M.lost+=dt;if(M.lost>3.5){M.state='search';M.goal=cellOf(T.x,T.z);M.path=[]}}
    if(M.state!=='chase'&&T.noise>dist){M.state='search';M.goal=cellOf(T.x,T.z)}
  }
  M.think-=dt;
  if(M.think<=0){
    M.think=.3;const from=cellOf(M.x,M.z);
    if(M.state==='chase')M.goal=cellOf(T.x,T.z);
    if(M.state!=='chase'&&M.lure)M.goal=cellOf(M.lure.x,M.lure.z);
    if(M.goal===null||M.goal===from){
      if(M.state==='search')M.state='wander';
      const around=open.filter(i=>{const [x,z]=center(i),d=Math.hypot(x-T.x,z-T.z);if(inSafe(x,z))return false;return M.grace>0?d>24:d<22&&d>5});
      M.goal=(around.length?around:open)[rnd((around.length?around:open).length)|0];
    }
    const r=bfs(from),path=[];for(let c=M.goal;c>=0&&c!==from;c=r.par[c])path.unshift(c);M.path=path;
  }
  const sp=(M.state==='chase'?3.35+S.n*.11:M.state==='search'?2.1:1.15)*(M.grace>0?.7:1);
  let tx,tz;
  if(see&&M.state==='chase'&&dist<3){tx=T.x;tz=T.z}
  else if(M.path.length){[tx,tz]=center(M.path[0]);if(Math.hypot(tx-M.x,tz-M.z)<.25)M.path.shift()}
  if(tx!==undefined){
    const l=Math.hypot(tx-M.x,tz-M.z)||1,vx=(tx-M.x)/l,vz=(tz-M.z)/l;
    const ox=M.x,oz=M.z;move(M,vx*sp*dt,vz*sp*dt,.25);if(inSafe(M.x,M.z)){M.x=ox;M.z=oz}M.step+=sp*dt*.8;
    let da=Math.atan2(vx,vz)-M.yaw;da=Math.atan2(Math.sin(da),Math.cos(da));M.yaw+=da*Math.min(1,dt*7);
  }
  const rel=Math.atan2(dx,-dz),pan=clamp(Math.sin(Math.atan2(-dx,dz)-P.yaw),-1,1);
  M.duck+=((lintel[cellOf(M.x,M.z)]?1:0)-M.duck)*Math.min(1,dt*6);
  const vol=clamp(1-dist/22,0,1)**2*(see?1:.45);
  const beat=Math.floor(M.step*3.1/Math.PI);
  if(beat!==M.last){M.last=beat;noise(see?520:230,vol*1.3,.22,pan);tone(70,38,vol*.6,.2,'sine',pan)}
  M.growl-=dt;if(M.growl<=0){M.growl=M.state==='chase'?2:rnd(7,14);growl(vol*.8,pan)}
  if(see&&!M.seen&&dist<20){const f=[Math.sin(P.yaw),-Math.cos(P.yaw)];if((-dx*f[0]-dz*f[1])/dist>.8){M.seen=true;tone(196,185,.25,2.5,'sawtooth',pan,.4);say('Da … da steht jemand.',2.5)}}
  if(dist>24)M.seen=false;
  return {dist,see,local:T===P};
}
function update(dt){
  S.t+=dt;if(MP)mpTick(dt);
  if(state==='dying'){
    const before=S.dead;S.dead+=dt;const fx=Math.sin(P.yaw),fz=-Math.cos(P.yaw);
    if(before<.02){jumpSound();jumpScream();navigator.vibrate&&navigator.vibrate([200,60,400])}
    const t=S.dead,d=Math.max(1.08,2.1-t*4)+(t>.7&&t<.85?.3:0)-Math.max(0,t-1.3)*.2;M.x=P.x+fx*d;M.z=P.z+fz*d;P.pit+=(0-P.pit)*Math.min(1,dt*20);
    M.yaw=Math.atan2(P.x-M.x,P.z-M.z);
    if(S.dead>2.5)finish(false);
    return;
  }
  const kx=(keys.KeyD?1:0)-(keys.KeyA?1:0),kz=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);
  P.yaw+=((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*dt*2.4;
  let mx=kx+touchMove[0],mz=kz-touchMove[1],ml=Math.hypot(mx,mz);if(ml>1){mx/=ml;mz/=ml;ml=1}
  const wantRun=(keys.ShiftLeft||keys.ShiftRight||touchRun)&&ml>.2;
  if(P.st<=0)P.tired=true;if(P.st>.3)P.tired=false;
  const run=wantRun&&!P.tired;
  P.st=clamp(P.st+(run?-dt/(HERO.perk==='run'?26:20):dt/(ml>.1?12:6)),0,1);
  const sp=run?4.1:2.2,s=Math.sin(P.yaw),c=Math.cos(P.yaw),ox=P.x,oz=P.z;
  move(P,(s*mz+c*mx)*sp*dt,(-c*mz+s*mx)*sp*dt,.28);
  updateMiniMap(dt);
  const moved=Math.hypot(P.x-ox,P.z-oz),pb=Math.floor(P.bob/Math.PI);P.bob+=moved*(run?2.3:2.9);
  if(Math.floor(P.bob/Math.PI)!==pb){noise(run?900:600,run?.32:.17,.13,0);tone(95,50,run?.12:.06,.1)}
  P.noise=(moved<.001?0:run?15:3.5)*(HERO.perk==='quiet'?.65:1);
  if(P.torch){P.bat=clamp(P.bat-dt/(HERO.perk==='tech'?420:240),0,1)}else P.bat=clamp(P.bat+dt/150,0,1);
  if(P.bat<=0&&P.torch){P.torch=false;say('Die Batterie ist leer. Lass sie kurz ruhen.')}
  const m=M.dead?{dist:Infinity,see:false,local:true}:(MP&&MP.role==='guest')?guestMonster(dt):monsterAI(dt);
  updateCombat(dt);
  if(state!=='play')return;

  // Licht-Ereignisse
  S.ev-=dt;
  if(S.ev<=0){S.ev=rnd(25,50);outT=rnd(1.5,4);noise(1500,.4,.3,0,'highpass')}
  outT-=dt;
  const target=outT>0?.04:1;power+=(target-power)*Math.min(1,dt*14);
  const f=Math.sin(S.t*31)+Math.sin(S.t*17.3)+Math.sin(S.t*5.1);
  flick=CFG.calm?.8:f>.9?.12:1;

  let nearest=1e9,aimed=null,best=.45;
  const fx=Math.sin(P.yaw),fz=-Math.cos(P.yaw);
  const aim=(x,z,range,obj)=>{const d=Math.hypot(x-P.x,z-P.z),dot=((x-P.x)*fx+(z-P.z)*fz)/(d||1);if(d<range&&(dot>best||d<.8)&&los(P.x,P.z,P.x+(x-P.x)*.85,P.z+(z-P.z)*.85)){best=dot;aimed=obj}};
  for(const t of tapes){if(t.got)continue;nearest=Math.min(nearest,Math.hypot(t.x-P.x,t.z-P.z));aim(t.x,t.z,2.4,t)}
  for(const it of items)if(!it.got)aim(it.x,it.z,1.9,it);
  const dd=Math.hypot(door.x-P.x,door.z-P.z);aim(door.x,door.z,1.9,door);
  S.target=aimed;
  const label=!aimed?'':aimed===door?(S.n===TOTAL?'Tür öffnen':'Verschlossene Tür'):(aimed.label||'Kassette aufheben');
  if(label!==S.label){S.label=label;$('prompt').innerHTML=label?`<kbd>E</kbd>${label}`:'';$('prompt').classList.toggle('on',!!label);$('bu').classList.toggle('on',!!label)}
  if(S.pick){S.pick.t+=dt;if(S.pick.t>1.7)S.pick=null}
  const sig=S.n===TOTAL?dd:nearest;
  $('sig').textContent='SIGNAL '+'▮'.repeat(clamp(6-Math.floor(sig/9),1,6)).padEnd(6,'▯');

  const tf2=M.grace>0?0:clamp(1-(m.dist-1.5)/(m.see?16:8),0,1)*(M.state==='chase'?1:.75);
  S.fear+=(tf2-S.fear)*Math.min(1,dt*2);
  S.heart-=dt;if(S.heart<=0&&(S.fear>.15||P.st<.3)){S.heart=1.1-.7*S.fear;const v=.25+.55*S.fear;tone(62,40,v,.14);setTimeout(()=>tone(52,36,v*.7,.14),170)}
  if(AC){humG.gain.value=.045*power*(.7+.3*flick);droneG.gain.value=M.state==='chase'?.13:S.fear*.05}
  msgT-=dt;if(msgT<=0)$('msg').style.opacity=0;
  $('st').style.width=P.st*100+'%';$('bt').style.width=P.bat*100+'%';
  updateDock(run);
  $('time').textContent=String(S.t/60|0).padStart(2,'0')+':'+String(S.t%60|0).padStart(2,'0');
}
function render(){
  resize();
  const dying=state==='dying',hit=dying&&S.dead>=.25,calm=CFG.calm,sh=hit?(calm?.006:.045):0;
  if(S.drop>0)S.drop=Math.max(0,S.drop-lastDt*1.5);
  const y=(SHOT&&S.camY?S.camY:1.62+(calm?0:Math.sin(P.bob*2)*.03))+rnd(-sh,sh)+(S.drop||0);
  if(camYaw===null){camYaw=P.yaw;camPit=P.pit}const kk=1-Math.exp(-lastDt*24);camYaw+=Math.atan2(Math.sin(P.yaw-camYaw),Math.cos(P.yaw-camYaw))*kk;camPit+=(P.pit-camPit)*kk;const yaw=camYaw+rnd(-sh,sh),vp=viewProj(P.x,y,P.z,yaw,camPit+rnd(-sh,sh));
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,RW,RH);gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(world.p);const u=world.u;
  [[tw,'tW'],[tf,'tF'],[tc,'tC'],[lmTex,'tL'],[lampTex,'tS'],[nw,'nW'],[nf,'nF'],[nc,'nC'],[signTex,'tSG']].forEach(([t,n],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(u[n],i)});
  LASTVP=vp.m;gl.uniformMatrix4fv(u.uVP,false,vp.m);gl.uniform3f(u.uCam,P.x,y,P.z);gl.uniform3fv(u.uDir,vp.dir);gl.uniform1f(u.uE,N*CS);gl.uniform3f(u.uSafe,SAFE.x,SAFE.z,SAFE.r);
  const low=P.bat<.12&&Math.random()<.15?.3:1;
  let pw=SHOT?SHOT.pow:state==='play'?power*(M.state==='chase'&&!calm?.75+.25*Math.sin(S.t*19):1):1;
  if(dying)pw=hit?(calm?.25:(Math.sin(S.dead*47)>0?.5:.03)):.02;
  const torchI=(SHOT?SHOT.torch:!P.torch?0:dying?(hit?1:0):low)*1.6;
  gl.uniform1f(u.uFlick,flick);gl.uniform1f(u.uPow,pw);gl.uniform1f(u.uTorch,torchI);gl.uniform1f(u.uDoor,S.n===TOTAL?1:0);
  let gx=0,gy=0,gz=0,gw=0,gc=[1,.12,.06];
  if(S.pick){const k=S.pick.t;gx=S.pick.x;gy=1.1;gz=S.pick.z;gw=Math.max(0,1-k/1.5)*9;gc=[1,.75,.35]}
  else{let bd=14;for(const t of tapes){const d=Math.hypot(t.x-P.x,t.z-P.z);if(!t.got&&d<bd){bd=d;gx=t.x;gy=.95;gz=t.z;gw=1.1+.5*Math.sin(S.t*4)}}}
  gl.uniform4f(u.uGlow,gx,gy,gz,gw);gl.uniform3fv(u.uGlowC,gc);
  draw(worldM,I);
  draw(doorMesh,trs(door.x,0,door.z,door.yaw));
  for(const t of tapes)if(!t.got){draw(standMesh,trs(t.x,0,t.z,0));draw(tapeMesh,trs(t.x,.685+(t===S.target?.035+Math.sin(S.t*5)*.012:0),t.z,.5))}
  if(S.pick){const k=Math.min(1,S.pick.t/.55),e=k*k*(3-2*k),F=vp.dir,end=Math.max(0,(S.pick.t-1.25)/.45);
    const tx=P.x+F[0]*.62,ty=y+F[1]*.62-.04-end*.6,tz=P.z+F[2]*.62,x=S.pick.x+(tx-S.pick.x)*e,py=.69+(ty-.69)*e+Math.sin(e*3.14)*.25,z=S.pick.z+(tz-S.pick.z)*e;
    const spin=(1-e)*7+Math.sin(S.pick.t*3)*.25,tilt=1.25*e,c=Math.cos(tilt),s=Math.sin(tilt),cy=Math.cos(-P.yaw+spin*(1-end)),sy=Math.sin(-P.yaw+spin*(1-end)),sc=.95-end*.6;
    gl.uniform4f(u.uGlow,x-F[0]*.3,py+.2,z-F[2]*.3,.22);gl.uniform1f(u.uTorch,torchI*.18);gl.depthRange(0,.06);
    draw(tapeMesh,[cy*sc,0,-sy*sc,0, sy*s*sc,c*sc,cy*s*sc,0, sy*c*sc,-s*sc,cy*c*sc,0, x,py,z,1]);gl.depthRange(0,1);gl.uniform4f(u.uGlow,gx,gy,gz,gw);gl.uniform1f(u.uTorch,torchI)}
  drawItems();
  if(state!=='intro'){
    if(!M.dead||dying)drawMonster(vp.m,[P.x,y,P.z],vp.dir,pw,torchI,hit);
    if(!dying)drawExtraMonsters(vp.m,[P.x,y,P.z],vp.dir,pw,torchI);
  }
  drawParticles(vp.m,y,vp.dir,pw,torchI);
  if((state==='play'||state==='pause'||state==='intro')&&!SHOT)drawHands(vp.dir,pw);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.useProgram(post.p);gl.bindVertexArray(null);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,fcol);gl.generateMipmap(gl.TEXTURE_2D);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,fdep);
  const pu=post.u;
  gl.uniform1i(pu.tex,0);gl.uniform1i(pu.dep,1);gl.uniform1f(pu.uTime,S.t%100);gl.uniform1f(pu.uFear,dying?0:S.fear);gl.uniform1f(pu.uGam,CFG.gam);
  gl.uniform1f(pu.uCalm,calm?1:0);gl.uniform1f(pu.uVhs,CFG.vhs);gl.uniform1f(pu.uSsao,CFG.q>0?1:0);
  gl.uniform1f(pu.uDead,hit?(calm?.15:.35+(S.dead>1.9?.65:0)):0);
  gl.uniform1f(pu.uFlash,hit&&!calm&&Math.sin(S.dead*31)>.8?1:0);
  gl.uniform1f(pu.uPick,S.pick?Math.max(0,1-S.pick.t/.7):0);
  gl.uniform1f(pu.uFade,dying?(S.dead<.55?Math.min(.92,S.dead*4):S.dead>2.3?(S.dead-2.3)*5:0):0);
  gl.drawArrays(gl.TRIANGLES,0,3);
}
let last=0,slow=0,frames=0;let camYaw=null,camPit=0,lastDt=.016;
function loop(now){
  const raw=(now-last)/1000,dt=Math.min(.05,raw||.016);last=now;lastDt=dt;
  if(state==='play'||state==='dying'){
    update(dt);
    frames++;slow+=raw;if(frames>=90){if(slow/frames>.03&&quality>.55)quality-=.1;else if(slow/frames<.019&&quality<1)quality+=.05;frames=slow=0}
  }else if(state==='menu'){S.t+=dt}else if(state==='intro'){tickIntro(dt)}else if(state==='car'){carTick(dt)}
  musicTick();
  if(state!=='car'&&(state!=='pause'||dirty)){render();dirty=false}
  requestAnimationFrame(loop);
}

/* ---------- Steuerung ---------- */
function lock(){if(!isTouch&&cv.requestPointerLock){try{const p=cv.requestPointerLock();if(p&&p.catch)p.catch(()=>{})}catch(e){}}}
function show(id){if(id!==null&&id!=='pause'&&id!=='opts')$('found').classList.remove('on');for(const s of ['start','hero','story','opts','pause','end','bag','mp'])$(s).hidden=s!==id;$('hud').hidden=id!==null}
function play(){audioInit();musicStop();state='play';show(null);cv.focus();lock();for(const k in keys)keys[k]=false}
function pause(){if(state!=='play')return;attackHeld=false;state='pause';show('pause');if(AC)AC.suspend();document.exitPointerLock&&document.exitPointerLock()}
function finish(win){if(win&&state!=='car'){startCar();return}finishShow(win)}
function finishShow(win){
  state='end';document.exitPointerLock&&document.exitPointerLock();show('end');
  if(AC){humG.gain.value=0;droneG.gain.value=0}
  const friendly=!win&&S.cause==='friendly';
  $('et').textContent=win?'ENTKOMMEN':friendly?'GETROFFEN':'ER HAT DICH';
  $('ex').textContent=(win?`Die Tür fällt hinter ${HERO.name} ins Schloss. Aber warum ist der Himmel so gelb? `:friendly?'Ein Spieler wurde vom eigenen Team getroffen. ':`Das letzte Band von ${HERO.name} endet hier. `)+`Kassetten: ${S.n}/${TOTAL} · Zeit: ${$('time').textContent}`;
}
$('res').onclick=play;
$('re1').onclick=$('re2').onclick=()=>{newGame();play();say('Neue Räume. Er wartet schon.',4)};
const torch=()=>{if(state==='play'&&(P.torch||P.bat>.02)){if(combat.weapon!=='torch')selectWeapon('torch');else P.torch=!P.torch;tone(2200,900,.1,.04,'square')}};
addEventListener('keydown',e=>{
  if(state==='bag'){if(e.code==='Escape'||e.code==='KeyI'||e.code==='Tab'){e.preventDefault();closeBag()}return}
  if(state==='intro'){keys[e.code]=true;if(document.pointerLockElement!==cv)lock();if(e.code==='KeyE'&&!e.repeat)introInteract();if(e.code==='Escape')skipIntro();if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();return}
  if(state!=='play')return;keys[e.code]=true;
  if(!e.repeat&&['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6'].includes(e.code))selectWeapon(['torch','knife','pistol','machine','shotgun','revolver'][Number(e.code.slice(-1))-1]);
  if(e.code==='KeyF'&&!e.repeat)torch();if((e.code==='KeyI'||e.code==='Tab')&&!e.repeat){e.preventDefault();openBag()}if(e.code==='KeyE'&&!e.repeat)interact();if(e.code==='Escape'||e.code==='KeyP')pause();
  if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();
});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('blur',()=>{attackHeld=false;for(const k in keys)keys[k]=false;pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
let wasLocked=false;
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===cv)wasLocked=true;else if(wasLocked){wasLocked=false;pause()}});
function look(dx,dy,k){if(state!=='play'&&state!=='intro')return;dx=clamp(dx,-120,120);dy=clamp(dy,-120,120);P.yaw+=dx*k;P.pit=clamp(P.pit-dy*k,-1.2,1.2)}
let drag=null,stick=null,lookT=null;
addEventListener('mousemove',e=>{if(document.pointerLockElement===cv)look(e.movementX,e.movementY,.0023*CFG.sens)});
cv.addEventListener('pointerdown',e=>{
  if(state!=='play')return;
  if(e.pointerType==='touch'){
    isTouch=true;document.body.classList.add('touch');cv.setPointerCapture(e.pointerId);
    if(e.clientX<innerWidth*.45&&!stick){stick={id:e.pointerId,x:e.clientX,y:e.clientY};const s=$('stick');s.style.display='block';s.style.left=e.clientX+'px';s.style.top=e.clientY+'px'}
    else lookT={id:e.pointerId,x:e.clientX,y:e.clientY};
  }else{if(document.pointerLockElement===cv&&e.button===0)attackHeld=true;drag={x:e.clientX,y:e.clientY};lock()}
});
cv.addEventListener('pointermove',e=>{
  if(stick&&e.pointerId===stick.id){let x=(e.clientX-stick.x)/50,y=(e.clientY-stick.y)/50;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}touchMove=[x,y];$('stick').firstElementChild.style.transform=`translate(${x*35}px,${y*35}px)`}
  else if(lookT&&e.pointerId===lookT.id){look(e.clientX-lookT.x,e.clientY-lookT.y,.0062*CFG.sens);lookT.x=e.clientX;lookT.y=e.clientY}
  else if(drag&&document.pointerLockElement!==cv){look(e.clientX-drag.x,e.clientY-drag.y,.005*CFG.sens);drag={x:e.clientX,y:e.clientY}}
});
for(const ev of ['pointerup','pointercancel'])addEventListener(ev,e=>{
  if(e.pointerType!=='touch'||e.target===$('ba'))attackHeld=false;
  drag=null;if(stick&&e.pointerId===stick.id){stick=null;touchMove=[0,0];$('stick').style.display='none';$('stick').firstElementChild.style.transform=''}
  if(lookT&&e.pointerId===lookT.id)lookT=null;
});
$('bl').addEventListener('pointerdown',torch);$('bu').addEventListener('pointerdown',interact);$('bp').addEventListener('pointerdown',pause);
$('br').addEventListener('pointerdown',()=>{touchRun=!touchRun;$('br').style.background=touchRun?'#d9c75a88':''});
$('bw').addEventListener('pointerdown',()=>cycleWeapon());
$('ba').addEventListener('pointerdown',e=>{e.currentTarget.setPointerCapture(e.pointerId);attackHeld=true});
$('ba').addEventListener('lostpointercapture',()=>{attackHeld=false});
if(isTouch)document.body.classList.add('touch');
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();state='end';show('end');$('et').textContent='GRAFIKFEHLER';$('ex').textContent='Bitte lade die Seite neu.';$('re2').hidden=true});

document.addEventListener('DOMContentLoaded',()=>setTimeout(()=>{
  try{
    let c=texWall();tw=upload(c);nw=normalFrom(c,3.2);c=texFloor();tf=upload(c);nf=normalFrom(c,5);c=texCeil();tc=upload(c);nc=normalFrom(c,3);
    buildProps();initExtras();signTex=makeSigns();newGame();
    $('go').disabled=false;$('go').textContent='START';
    requestAnimationFrame(loop);
  }catch(err){
    console.error(err);
    $('go').disabled=true;$('go').textContent='FEHLER: '+(err&&err.message?err.message:err);
    $('go').style.whiteSpace='normal';$('go').style.fontSize='12px';
  }
},60));
