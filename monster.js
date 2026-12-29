"use strict";
/* Monster: glatter, organischer Körper per Raymarching (Distanzfelder) */
let monProg,monBox;
const MVS=`layout(location=0)in vec3 p;uniform mat4 uVP;uniform vec3 uPos;uniform float uYaw;out vec3 lp;
void main(){lp=p;float c=cos(uYaw),s=sin(uYaw);gl_Position=uVP*vec4(uPos+vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c),1);}`;
const MFS=`in vec3 lp;out vec4 o;
uniform mat4 uVP;uniform vec3 uPos,uCamL,uDirL,uHead;uniform float uYaw,uTime,uPow,uTorch,uJaw,uTilt,uFlick;uniform vec4 uA[30],uB[30];uniform float uE;uniform sampler2D tL;
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float cap(vec3 p,vec4 a,vec4 b){vec3 pa=p-a.xyz,ba=b.xyz-a.xyz;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(a.w,b.w,h);}
float ell(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/k1;}
vec3 headSpace(vec3 p){vec3 q=p-uHead;float c=cos(uTilt),s=sin(uTilt);q.xy=mat2(c,-s,s,c)*q.xy;return q;}
float mouthD(vec3 q){return ell(q-vec3(0,-.085-uJaw*.05,.12),vec3(.058+uJaw*.018,.022+uJaw*.105,.1));}
float eyeSock(vec3 q){return ell(vec3(abs(q.x)-.053,q.y-.045,q.z-.125),vec3(.033,.042,.05));}
float teeth(vec3 q){
  float open_=.022+uJaw*.105,cy=-.085-uJaw*.05;
  float x=clamp(q.x,-.045,.045),id=floor(x/.016+.5),fx=q.x-id*.016;
  float len=.022+.018*fract(sin(id*91.7)*437.5),w=1.-pow(q.x/(.062+uJaw*.02),2.);
  float top=cy+open_*sqrt(max(w,0.)),bot=cy-open_*sqrt(max(w,0.));
  float z=.128-q.x*q.x*5.;
  vec3 a=vec3(fx,q.y-top,q.z-z),b=vec3(fx,q.y-bot,q.z-z);
  float t1=max(length(a.xz)-.006*(1.+a.y/len),max(a.y,-a.y-len));
  float t2=max(length(b.xz)-.006*(1.-b.y/len),max(-b.y,b.y-len));
  return max(min(t1,t2),abs(q.x)-.052)*.8;
}
vec2 map(vec3 p){
  float d=9.;
  for(int i=0;i<30;i++){
    vec4 a=uA[i],b=uB[i];
    float c=cap(p,a,b);
    d=smin(d,c,i<8?.07:.028);
  }
  // Rippen und Wirbel
  float chest=smoothstep(.3,.05,abs(p.y-uA[2].y+.05))*smoothstep(.32,.18,abs(p.x));
  d+=chest*.014*smoothstep(-.2,.9,sin((p.y+abs(p.x)*.45)*95.));
  vec3 q=headSpace(p);
  if(length(q)<.45){
    float h=ell(q,vec3(.128,.19,.15));
    h=smin(h,ell(q-vec3(0,-.12-uJaw*.09,.03),vec3(.09,.085+uJaw*.04,.11)),.06);
    h=smin(h,cap(q,vec4(-.085,.085,.11,.022),vec4(.085,.085,.11,.022)),.03);
    h=max(h,-eyeSock(q));
    h=max(h,-mouthD(q));
    d=smin(d,h,.03);
  }
  d+=.0035*sin(p.x*71.+sin(p.y*43.))*sin(p.y*67.)*sin(p.z*73.+p.y*11.);
  vec2 r=vec2(d,0);
  if(length(q)<.4){
    float t=teeth(q);if(t<r.x)r=vec2(t,1);
    float e=length(vec3(abs(q.x)-.053,q.y-.045,q.z-.098))-.0085;if(e<r.x)r=vec2(e,2);
  }
  return r;
}
void main(){
  vec3 rd=normalize(lp-uCamL),inv=1./rd,a=(vec3(-1.3,0,-1.1)-uCamL)*inv,b=(vec3(1.3,3.,1.7)-uCamL)*inv;
  vec3 mn=min(a,b),mx=max(a,b);float t=max(max(max(mn.x,mn.y),mn.z),.02),far=min(min(mx.x,mx.y),mx.z);
  vec2 h=vec2(1,0);bool hit=false;
  for(int i=0;i<90;i++){h=map(uCamL+rd*t);if(h.x<.0022*max(t,.5)){hit=true;break;}t+=h.x*.82;if(t>far)break;}
  if(!hit)discard;
  vec3 p=uCamL+rd*t;const vec2 k=vec2(1,-1);const float e=.0025;
  vec3 n=normalize(k.xyy*map(p+k.xyy*e).x+k.yyx*map(p+k.yyx*e).x+k.yxy*map(p+k.yxy*e).x+k.xxx*map(p+k.xxx*e).x);
  float ao=clamp(map(p+n*.04).x/.04,0.,1.)*.6+clamp(map(p+n*.14).x/.14,0.,1.)*.4;
  float c=cos(uYaw),s=sin(uYaw);
  vec3 w=uPos+vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);
  vec4 L=texture(tL,w.xz/uE);float lamps=(L.r+L.g*uFlick)*uPow*1.5;
  float v=sin(p.x*31.+sin(p.y*19.)*3.)*sin(p.y*23.+sin(p.z*37.)*2.);
  vec3 alb=mix(vec3(.105,.092,.082),vec3(.035,.022,.028),smoothstep(.0,.55,abs(v)<.09?1.:v));
  float spec=.5,sp=38.;
  float rib=smoothstep(.55,.95,sin(p.y*46.+cos(p.z*8.)*.7))*smoothstep(.5,.15,abs(p.x))*step(1.2,p.y)*step(p.y,1.75)*step(0.,p.z);
  alb=mix(alb,vec3(.66,.6,.5),rib*.8);
  float bl=smoothstep(.55,.92,sin(p.x*60.+sin(p.y*11.)*2.5))*step(.9,p.y)*step(p.y,1.95)*smoothstep(-.1,.2,p.z+.02);
  alb=mix(alb,vec3(.34,.012,.01),bl*.9);spec=max(spec,.9);
  vec3 q=headSpace(p);
  if(length(q)<.4){
    float m=mouthD(q),es=eyeSock(q);
    if(m<.012)alb=mix(vec3(.11,.004,.004),vec3(.004),smoothstep(.0,-.05,m));
    if(es<.012){alb=vec3(.008,.003,.003);spec=.15;}
  }
  if(h.y>.5&&h.y<1.5){alb=vec3(.46,.4,.25);spec=.8;}
  vec3 tl=uCamL-p;float d=length(tl);tl/=d;
  float cs=dot(-tl,uDirL),cone=smoothstep(.8,.95,cs)*.8+smoothstep(.93,.995,cs)*.5,tor=uTorch*cone/(1.+d*.12+d*d*.045);
  float ndl=max(dot(n,tl),0.);
  vec3 col=alb*(vec3(1,.95,.74)*lamps*(.35+.65*max(n.y*.6+.5,0.))+vec3(.02,.022,.03))*ao;
  col+=alb*tor*ndl*2.6*ao+spec*pow(ndl,sp)*(tor*.7+lamps*.12)*vec3(.9,.92,1)*ao;
  col+=vec3(.11,.1,.075)*pow(1.-max(dot(n,-rd),0.),3.)*(.15+lamps*.8+tor*.5)*ao;
  if(h.y>1.5)col=vec3(2.2,1.9,1.5);
  float fog=1.-exp(-pow(d*.062,1.7));
  col=mix(col,vec3(.028,.024,.009)*(.2+uPow),h.y>1.5?fog*.2:fog);
  o=vec4(col,1);
  vec4 cp=uVP*vec4(w,1);gl_FragDepth=cp.z/cp.w*.5+.5;
}`;
function drawMonster(vpm,cam,dir,pw,torch,hit){
  if(!monProg){monProg=prog(MVS,MFS);const a=[];box(a,-1.3,0,-1.1,1.3,3,1.7,4);monBox=mesh(a)}
  const t=S.t,ph=M.step*3.1,ch=M.state==='chase'||state==='dying'?1:0,dk=M.duck*.3;
  const lean=.14+ch*.3,bob=Math.abs(Math.sin(ph))*.06,breath=Math.sin(t*2.1)*.012;
  const A=[],B=[],seg=(a,b,r1,r2)=>{A.push(a[0],a[1],a[2],r1);B.push(b[0],b[1],b[2],r2)};
  const hip=[0,1.2+bob-dk*.3,0],waist=[0,1.45+bob-dk*.4,lean*.25],chest=[0,1.82+bob-dk*.7+breath,lean*.6],neck=[0,2.08+bob-ch*.12-dk,lean*.9];
  const jit=0;
  const head=[jit+Math.sin(t*.7)*.025,neck[1]+.26-ch*.08,neck[2]+.13+ch*.06];
  seg([-.09,hip[1],0],[.09,hip[1],0],.075,.075);          // 0 Becken
  seg(hip,waist,.085,.058);seg(waist,chest,.06,.125);      // 1,2 Rumpf
  seg([-.09,chest[1],chest[2]-.01],[.09,chest[1],chest[2]-.01],.13,.13); // 3 Brustkorb
  seg(chest,neck,.11,.062);                                // 4
  seg(neck,[head[0],head[1]-.1,head[2]-.04],.052,.045);    // 5 Hals
  seg([-.25,neck[1]-.1,neck[2]-.08],[0,neck[1]-.04,neck[2]-.03],.052,.07);seg([.25,neck[1]-.1,neck[2]-.08],[0,neck[1]-.04,neck[2]-.03],.052,.07); // Schultern
  const grab=state==='dying'?1:0;
  for(const d of [-1,1]){
    const sw=Math.sin(ph+(d>0?0:3.14));
    const sh=[d*.26,neck[1]-.11,neck[2]-.08];
    const el=grab?[d*.6,1.95,.12]:[d*(.43+ch*.05),1.38+bob+ch*.18-dk*.3,lean*.4-sw*.22+ch*.12];
    const ha=grab?[d*.33,2.15+Math.sin(t*31+d)*.03,.62]:[d*(.4+ch*.04),.74+ch*.66-dk*.2,.1-sw*.42+ch*.7];
    seg(sh,el,.055,.028);seg(el,ha,.034,.022);
    for(let f=-1;f<=1;f++){const tip=grab?[ha[0]+f*.09-d*.04,ha[1]+.24-Math.abs(f)*.04,ha[2]+.14]:[ha[0]+f*.075+d*.02,ha[1]-.3+ch*.1,ha[2]+.08+ch*.16];seg(ha,tip,.017,.003)}
    const hp=[d*.11,hip[1]-.04,0],lift=Math.max(0,Math.cos(ph+(d>0?0:3.14)))*.2,fz=sw*.42;
    const ft=[d*.17,.06+lift,fz],kn=[d*.2,.64+lift*.5-dk*.1,fz*.5+.16];
    seg(hp,kn,.072,.04);seg(kn,ft,.042,.025);seg(ft,[ft[0],.02+lift,ft[2]+.22],.035,.012);
  }
  while(A.length<120){A.push(0,1.2,0,.01);B.push(0,1.21,0,.01)}
  const rise=state==='dying'?cam[1]-head[1]-.01:0;
  const c=Math.cos(M.yaw),s=Math.sin(M.yaw),dx=cam[0]-M.x,dz=cam[2]-M.z;
  const camL=[dx*c-dz*s,cam[1]-rise,dx*s+dz*c],dirL=[dir[0]*c-dir[2]*s,dir[1],dir[0]*s+dir[2]*c];
  gl.useProgram(monProg.p);const u=monProg.u;
  gl.uniformMatrix4fv(u.uVP,false,vpm);gl.uniform3f(u.uPos,M.x,rise,M.z);gl.uniform1f(u.uYaw,M.yaw);
  gl.uniform3fv(u.uCamL,camL);gl.uniform3fv(u.uDirL,dirL);gl.uniform3fv(u.uHead,head);
  gl.uniform4fv(u['uA[0]'],A);gl.uniform4fv(u['uB[0]'],B);
  gl.uniform1f(u.uTime,t);gl.uniform1f(u.uPow,pw);gl.uniform1f(u.uTorch,hit?.85:torch);gl.uniform1f(u.uFlick,flick);
  gl.uniform1f(u.uJaw,hit?1:ch*.45+Math.max(0,Math.sin(t*.9))*.1);
  gl.uniform1f(u.uTilt,hit?0:.07*Math.sin(t*.5)*(1-ch));
  gl.uniform1i(u.tL,3);gl.uniform1f(u.uE,N*CS);
  gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);gl.bindVertexArray(monBox.vao);gl.drawArrays(gl.TRIANGLES,0,monBox.n);gl.disable(gl.CULL_FACE);
}
