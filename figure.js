"use strict";
/* Glatte 3D-Figuren (Charaktere und Hände) per Distanzfeld, dazu Staub und Funken */
const FVS=`void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const FFS=`out vec4 o;uniform sampler2D prims;uniform int uN;uniform vec2 uRes;uniform vec3 uEye,uF,uR,uU,uBMin,uBMax;uniform float uTan,uAsp,uDepth;
uniform vec3 uKey,uKeyC,uAmb,uRimC;uniform float uGamma;
vec4 T(int x,int i){return texelFetch(prims,ivec2(x,i),0);}
float cap(vec3 p,vec4 a,vec4 b){vec3 pa=p-a.xyz,ba=b.xyz-a.xyz;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-7),0.,1.);return length(pa-ba*h)-mix(a.w,b.w,h);}
float map(vec3 p){float d=9.;for(int i=0;i<uN;i++){vec4 c=T(2,i);float e=cap(p,T(0,i),T(1,i)),k=max(abs(c.w),.0008);float h=clamp(.5+.5*(e-d)/k,0.,1.);d=mix(e,d,h)-k*h*(1.-h);}return d;}
vec4 mapC(vec3 p){float d=9.;vec3 col=vec3(0);float em=0.;for(int i=0;i<uN;i++){vec4 c=T(2,i);float e=cap(p,T(0,i),T(1,i)),k=max(abs(c.w),.0008);float h=clamp(.5+.5*(e-d)/k,0.,1.);d=mix(e,d,h)-k*h*(1.-h);
  float w=clamp(.5+(h-.5)*2.5,0.,1.);col=mix(c.rgb,col,w);em=mix(c.w<0.?1.:0.,em,w);}return vec4(col,em);}
float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
void main(){
  vec2 q=gl_FragCoord.xy/uRes*2.-1.;vec3 rd=normalize(uF+uR*q.x*uTan*uAsp+uU*q.y*uTan),inv=1./rd;
  vec3 a=(uBMin-uEye)*inv,b=(uBMax-uEye)*inv,mn=min(a,b),mx=max(a,b);float t=max(max(max(mn.x,mn.y),mn.z),.01),far=min(min(mx.x,mx.y),mx.z);
  if(t>far)discard;
  bool hit=false;float closest=9.,px=uTan*2./uRes.y,tc=t;
  for(int i=0;i<96;i++){float d=map(uEye+rd*t),r=d/(px*t);if(r<closest){closest=r;tc=t;}if(d<px*t*.35){hit=true;tc=t;break;}t+=d*.85;if(t>far)break;}
  float alpha=hit?1.:clamp(1.6-closest,0.,1.);if(alpha<=0.)discard;
  vec3 p=uEye+rd*tc;const vec2 k=vec2(1,-1);float e=max(.0012,px*tc*.6);
  vec3 n=normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));
  vec4 m=mapC(p);vec3 alb=m.rgb*(.985+.03*hash(floor(p*420.)));
  float ao=clamp(map(p+n*.015)/.015,0.,1.)*.45+clamp(map(p+n*.05)/.05,0.,1.)*.35+clamp(map(p+n*.11)/.11,0.,1.)*.2;
  vec3 l=normalize(uKey);float sh=1.,s=.012;for(int i=0;i<24;i++){float d=map(p+n*.006+l*s);sh=min(sh,10.*d/s);s+=clamp(d,.008,.08);if(sh<.02||s>.8)break;}sh=clamp(sh,0.,1.);
  float dif=clamp((dot(n,l)+.18)/1.18,0.,1.),spec=pow(max(dot(n,normalize(l-rd)),0.),55.)*.13,fre=pow(1.-max(dot(n,-rd),0.),3.);
  vec3 col=alb*(uKeyC*dif*(.35+.65*sh)+uAmb*(.6+.4*n.y)*ao)+spec*sh*uKeyC+fre*uRimC*ao;
  col=mix(col,m.rgb*1.6,m.a);
  o=vec4(pow(max(col,0.),vec3(uGamma)),alpha);gl_FragDepth=uDepth;
}`;
function figureRenderer(g){
  const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,'#version 300 es\nprecision highp float;\n'+s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(o));return o};
  const p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,FVS));g.attachShader(p,sh(g.FRAGMENT_SHADER,FFS));g.linkProgram(p);
  if(!g.getProgramParameter(p,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(p));
  const U={};for(const n of 'prims uN uRes uEye uF uR uU uBMin uBMax uTan uAsp uDepth uKey uKeyC uAmb uRimC uGamma'.split(' '))U[n]=g.getUniformLocation(p,n);
  const tex=g.createTexture();
  return (list,o)=>{
    const N=list.length,data=new Float32Array(N*12),mn=[9,9,9],mx=[-9,-9,-9];
    list.forEach((q,i)=>{data.set([...q.a,q.r1,...q.b,q.r2,...q.c,q.k],i*12);for(let j=0;j<3;j++){const r=Math.max(q.r1,q.r2)+.02;mn[j]=Math.min(mn[j],q.a[j]-r,q.b[j]-r);mx[j]=Math.max(mx[j],q.a[j]+r,q.b[j]+r)}});
    g.useProgram(p);g.activeTexture(g.TEXTURE9);g.bindTexture(g.TEXTURE_2D,tex);g.pixelStorei(g.UNPACK_ALIGNMENT,4);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,3,N,0,g.RGBA,g.FLOAT,data);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
    g.uniform1i(U.prims,9);g.uniform1i(U.uN,N);g.uniform2f(U.uRes,o.w,o.h);
    for(const n of ['uEye','uF','uR','uU','uKey','uKeyC','uAmb','uRimC'])g.uniform3fv(U[n],o[n]);
    g.uniform3fv(U.uBMin,mn);g.uniform3fv(U.uBMax,mx);g.uniform1f(U.uTan,o.tan);g.uniform1f(U.uAsp,o.w/o.h);g.uniform1f(U.uDepth,o.depth||.5);g.uniform1f(U.uGamma,o.gamma||1);
    g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3);g.activeTexture(g.TEXTURE0);
  };
}
const col=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const mul=(c,f)=>c.map(v=>Math.min(1,v*f));

/* ---- Körper aus Kapseln ---- */
function buildBody(h){
  const L=[],S=(a,b,r1,r2,c,k=.004)=>L.push({a,b,r1,r2,c,k}),B=(a,r,c,k)=>S(a,a,r,r,c,k);
  const skin=col(h.skin),hair=col(h.hair),coat=col(h.coat),pants=col(h.pants),eye=col(h.eyes),white=[.94,.93,.9],black=[.03,.025,.025],shoe=[.09,.075,.065],lip=[skin[0]*.82,skin[1]*.55,skin[2]*.55];
  const w=h.build||1,sleeveless=h.wear==='shirt';
  for(const d of [-1,1]){
    S([d*.08,.9,0],[d*.093,.52,.008],.083*w,.056,pants,.02);S([d*.093,.52,.008],[d*.1,.14,-.004],.056,.045,pants,.012);
    S([d*.102,.075,-.012],[d*.108,.05,.1],.062,.05,shoe,.008);S([d*.102,.14,-.005],[d*.102,.085,-.005],.052,.056,shoe,.006);S([d*.101,.018,-.02],[d*.108,.016,.115],.045,.042,mul(shoe,2.6),.001);
    const s=[d*.175*w,1.285,-.005],e=[d*.245*w,1.04,-.005],hn=[d*.268*w,.81,.035];
    S([d*.09,1.3,0],s,.075,.062,coat,.04);S(s,e,.06,.047,coat,.014);
    if(sleeveless){S(s,[d*.215*w,1.15,-.005],.064,.056,coat,.003);S(e,hn,.04,.03,skin,.008);S(e,e,.042,.042,skin,.008)}
    else{S(e,hn,.048,.04,coat,.008);S([d*.264*w,.835,.031],hn,.043,.042,mul(coat,.7),.002)}
    S([d*.271*w,.775,.04],[d*.274*w,.725,.05],.034,.028,skin,.012);
    for(let f=0;f<4;f++)S([d*.274*w,.73,.022+f*.018],[d*.266*w,.67+Math.abs(f-1.5)*.006,.03+f*.018],.0095,.008,skin,.004);
    S([d*.25*w,.775,.065],[d*.24*w,.72,.085],.014,.01,skin,.008);
    S([d*.06*w,.89,.075],[d*.09*w,.59,.056],.003,.002,mul(pants,.68),.001);
    for(let l=0;l<3;l++)S([d*.076,.075,.035+l*.025],[d*.128,.075,.035+l*.025],.003,.003,mul(shoe,3),.001);
  }
  S([-.065,.915,0],[.065,.915,0],.095*w,.095*w,pants,.02);
  S([0,.99,0],[0,1.13,.005],.115*w,.108*w,coat,.035);S([-.06*w,1.23,0],[.06*w,1.23,0],.115*w,.115*w,coat,.07);
  if(h.wear==='jacket'){S([0,1.33,.108*w],[0,1.02,.112*w],.022,.012,mul(coat,1.9),.002);S([0,1.34,.128*w],[0,1.02,.123*w],.0045,.0045,black,.001);
    for(const d of [-1,1]){S([d*.015,1.355,.085],[d*.085,1.3,.098*w],.022,.012,mul(coat,.65),.006);S([d*.045,1.1,.108*w],[d*.09,1.11,.092*w],.006,.006,mul(coat,.55),.001)}}
  if(h.wear==='hoodie'){S([-.07,1.35,-.085],[.07,1.35,-.085],.072,.072,coat,.04);for(const d of [-1,1]){S([d*.028,1.34,.105*w],[d*.033,1.2,.124*w],.0055,.0055,white,.001);B([d*.033,1.195,.124*w],.009,white,.001)}
    S([-.06,1.04,.096*w],[.06,1.04,.096*w],.032,.032,mul(coat,.82),.012)}
  if(h.wear==='shirt'){S([-.04,1.345,.062],[0,1.325,.082],.011,.011,mul(coat,.6),.003);S([.04,1.345,.062],[0,1.325,.082],.011,.011,mul(coat,.6),.003)}
  S([0,1.33,-.005],[0,1.45,0],.05,.046,skin,.02);
  S([0,1.565,-.004],[0,1.53,.008],.122,.108,skin,.02);S([-.028,1.47,.048],[.028,1.47,.048],.052,.052,skin,.05);
  S([-.055,1.502,.075],[.055,1.502,.075],.034,.034,skin,.018);
  for(const d of [-1,1]){B([d*.12,1.53,-.004],.027,skin,.012);B([d*.133,1.53,.008],.011,mul(skin,.75),.004);
    B([d*.043,1.545,.108],.018,white,.002);B([d*.043,1.545,.124],.008,eye,.001);B([d*.043,1.545,.131],.0042,black,.0006);B([d*.043+.003,1.549,.135],.0018,[1,1,1],-.0006);
    S([d*.023,1.56,.116],[d*.062,1.56,.11],.006,.005,skin,.004);
    S([d*.022,1.582,.116],[d*.068,1.585,.102],.005,.0035,h.style==='none'?mul(skin,.55):mul(hair,.8),.001);
    B([d*.066,1.503,.087],.019,[Math.min(1,skin[0]*1.025),skin[1]*.95,skin[2]*.94],.025)}
  S([0,1.548,.117],[0,1.512,.136],.0105,.0165,skin,.014);B([0,1.508,.126],.019,skin,.012);
  S([-.029,1.476,.11],[0,1.47,.121],.0058,.0075,lip,.004);S([.029,1.476,.11],[0,1.47,.121],.0058,.0075,lip,.004);
  if(h.beard){S([-.07,1.485,.06],[0,1.43,.08],.033,.044,hair,.014);S([.07,1.485,.06],[0,1.43,.08],.033,.044,hair,.014);S([-.03,1.49,.118],[.03,1.49,.118],.01,.01,hair,.003)}
  const capHair=()=>{S([0,1.612,-.022],[0,1.595,-.044],.128,.129,hair,.006);for(const d of [-1,1])S([d*.105,1.6,.01],[d*.112,1.545,-.02],.03,.022,hair,.012)};
  if(h.style==='short'){capHair();S([-.07,1.655,.06],[.04,1.675,.07],.036,.045,hair,.02);S([.04,1.675,.07],[.09,1.64,.05],.04,.028,hair,.02)}
  if(h.style==='long'){capHair();S([0,1.58,-.07],[0,1.34,-.095],.11,.085,hair,.03);for(const d of [-1,1]){S([d*.105,1.61,-.01],[d*.135,1.46,-.015],.052,.048,hair,.02);S([d*.135,1.46,-.015],[d*.14,1.31,.01],.048,.026,hair,.02)}S([-.075,1.645,.07],[.08,1.665,.062],.03,.042,hair,.018)}
  if(h.style==='bun'){capHair();S([-.06,1.665,.055],[.06,1.665,.055],.036,.036,hair,.025);B([0,1.735,-.07],.062,hair,.014);S([0,1.7,-.06],[0,1.71,-.062],.042,.042,mul(coat,1.2),.001);for(const d of [-1,1])S([d*.105,1.6,.05],[d*.118,1.47,.04],.012,.006,hair,.006)}
  if(h.style==='curly'){capHair();for(let i=0;i<22;i++){const u=i/22*6.2832*3.3,v=i/22;const y=1.71-v*.13,r=.045+v*.08;const x=Math.cos(u)*r,z=Math.sin(u)*r-.035;if(!(z>.045&&y<1.64))B([x*1.12,y,z],.046,hair,.012)}}
  if(h.acc==='glasses')for(const d of [-1,1]){const cx=d*.047;for(let i=0;i<10;i++){const a=i/10*6.2832,b=(i+1)/10*6.2832;S([cx+Math.cos(a)*.034,1.545+Math.sin(a)*.027,.15],[cx+Math.cos(b)*.034,1.545+Math.sin(b)*.027,.15],.0038,.0038,black,.0008)}S([d*.08,1.55,.148],[d*.128,1.55,.01],.0038,.0038,black,.001);S([0,1.552,.152],[d*.014,1.552,.151],.0035,.0035,black,.001)}
  if(h.acc==='cap'){const c=col('#8d2b2b');S([0,1.658,-.01],[0,1.645,-.03],.126,.135,c,.004);S([-.055,1.652,.13],[.055,1.652,.13],.02,.02,c,.014);B([0,1.787,-.015],.012,mul(c,.7),.002)}
  if(h.acc==='phones'){const c=[.08,.08,.09];for(let i=0;i<10;i++){const a=i/10*3.1416,b=(i+1)/10*3.1416;S([Math.cos(a)*.15,1.55+Math.sin(a)*.19,-.015],[Math.cos(b)*.15,1.55+Math.sin(b)*.19,-.015],.012,.012,c,.002)}
    for(const d of [-1,1]){S([d*.136,1.53,-.008],[d*.158,1.53,-.008],.046,.04,c,.003);B([d*.18,1.53,-.008],.016,col('#d9c75a'),.001)}}
  if(h.pack){const c=col('#5b4a2a');S([0,1.22,-.16],[0,1.04,-.165],.095,.095,c,.012);S([0,1.08,-.245],[0,1.03,-.245],.045,.045,mul(c,1.2),.01);for(const d of [-1,1])S([d*.1,1.34,.03],[d*.105,1.12,.108*w],.014,.014,mul(c,.8),.002)}
  return L;
}

/* ---- Eigene Zeichenfläche für Porträts ---- */
const figCv=document.createElement('canvas');let figDraw=null,figG=null;
function renderFigure(h,w,ht,yaw,view){
  if(!figDraw){figG=figCv.getContext('webgl2',{alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true});figDraw=figureRenderer(figG)}
  figCv.width=w;figCv.height=ht;figG.viewport(0,0,w,ht);figG.clearColor(0,0,0,0);figG.clear(figG.COLOR_BUFFER_BIT);
  const head=view==='head',ty=head?1.52:.92,dist=4,tan=(head?.3:.99)/dist,s=Math.sin(yaw),c=Math.cos(yaw);
  figDraw(buildBody(h),{w,h:ht,uEye:[s*dist,ty+.15,c*dist],uF:[-s*.9993,-.0375,-c*.9993],uR:[c,0,-s],uU:[-s*.0375,.9993,-c*.0375],tan,
    uKey:[Math.sin(yaw+.7)*.7,.75,Math.cos(yaw+.7)*.7],uKeyC:[1.05,.98,.86],uAmb:[.34,.34,.4],uRimC:[.5,.42,.16],gamma:.95});
  return figCv;
}

/* ---- Hand mit Taschenlampe im Spiel ---- */
let handDraw=null;
function drawHands(F,pw){
  if(state!=='intro'&&combat.weapon!=='torch'){drawWeaponHands(pw);return}
  const skin=col(HERO.skin),coat=col(HERO.coat),L=[],S=(a,b,r1,r2,c,k=.004)=>L.push({a,b,r1,r2,c,k});
  const asp=RW/RH,tan=Math.tan((CFG.fov+(innerWidth<innerHeight?12:0))*Math.PI/360),shift=Math.min(.3,tan*asp*.5*(document.body.classList.contains('touch')?.55:.2));
  const bx=Math.sin(P.bob)*.011,by=Math.abs(Math.cos(P.bob))*.012+Math.sin(S_t()*1.7)*.003-(S.pick?Math.sin(Math.min(1,S.pick.t/1.7)*3.14)*.06:0)-(handLow+=((P.torch?0:1)-handLow)*Math.min(1,lastDt*8))*.42;
  const V=(x,y,z)=>[x+shift+bx,y+by,z],metal=[.075,.08,.09],grip=[.025,.025,.028],sk=.008;
  S(V(.25,-.45,.2),V(.085,-.265,.47),.082,.047,coat,.004);S(V(.098,-.28,.455),V(.072,-.25,.495),.052,.049,mul(coat,.65),.002);
  S(V(.072,-.25,.495),V(.035,-.21,.545),.033,.036,skin,.012);
  S(V(.022,-.2,.46),V(-.036,-.165,.7),.025,.025,metal,.002);
  for(let i=0;i<5;i++){const t=.28+i*.1,x=.022-.058*t,y=-.2+.035*t,z=.46+.24*t;S(V(x,y,z),V(x-.002,y+.001,z+.009),.0272,.0272,grip,.001)}
  S(V(-.033,-.167,.69),V(-.05,-.157,.755),.03,.045,metal,.004);S(V(-.05,-.157,.752),V(-.052,-.156,.764),.042,.042,[.6,.6,.65],.001);
  S(V(-.0525,-.1558,.766),V(-.053,-.1555,.77),.033,.033,P.torch?[.62,.6,.5]:[.05,.06,.08],P.torch?-.001:.001);
  S(V(-.005,-.158,.57),V(-.008,-.153,.585),.008,.008,[.65,.08,.05],.001);
  for(let i=0;i<4;i++){const z=.515+i*.033,x=.012-i*.009,y=-.198+i*.005;
    S(V(x+.045,y-.012,z-.006),V(x+.018,y-.036,z),.0135,.012,skin,sk);S(V(x+.018,y-.036,z),V(x-.026,y-.016,z+.006),.012,.011,skin,sk);S(V(x-.026,y-.016,z+.006),V(x-.027,y+.012,z+.008),.011,.0095,skin,sk)}
  S(V(.05,-.19,.51),V(.02,-.158,.56),.019,.014,skin,.012);S(V(.02,-.158,.56),V(-.004,-.155,.6),.014,.0105,skin,sk);
  const cx=clamp(Math.floor(P.x*LM/CS),0,baked.W-1),cz=clamp(Math.floor(P.z*LM/CS),0,baked.W-1),li=baked.d[(cz*baked.W+cx)*4]/170*pw*1.5;
  if(!handDraw)handDraw=figureRenderer(gl);
  gl.depthFunc(gl.ALWAYS);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
  handDraw(L,{w:RW,h:RH,uEye:[0,0,0],uF:[0,0,1],uR:[1,0,0],uU:[0,1,0],tan,depth:.75,
    uKey:[-.4,.9,.1],uKeyC:[li*.8+.04,li*.75+.038,li*.55+.035],uAmb:[li*.32+.05,li*.29+.048,li*.2+.052],uRimC:[li*.25,li*.2,li*.08]});
  gl.disable(gl.BLEND);gl.depthFunc(gl.LESS);
}
function drawWeaponHands(pw){
  const skin=col(HERO.skin),coat=col(HERO.coat),L=[],seg=(a,b,r1,r2,c,k=.004)=>L.push({a,b,r1,r2,c,k});
  const asp=RW/RH,tan=Math.tan((CFG.fov+(innerWidth<innerHeight?12:0))*Math.PI/360);
  const shift=Math.min(.3,tan*asp*.5*(document.body.classList.contains('touch')?.55:.2)),bob=Math.sin(P.bob)*.011;
  const V=(x,y,z)=>[x+shift+bob,y,z],metal=[.12,.13,.14],grip=[.045,.04,.035];
  seg(V(.25,-.45,.2),V(.08,-.28,.47),.08,.05,coat);
  seg(V(.08,-.28,.47),V(.03,-.21,.53),.05,.038,skin,.01);
  if(combat.weapon==='knife'){
    seg(V(.03,-.24,.48),V(-.02,-.16,.64),.026,.026,grip);
    seg(V(-.02,-.16,.64),V(-.085,-.06,.87),.028,.002,[.65,.67,.68]);
  }else{
    const long=combat.weapon==='machine'||combat.weapon==='shotgun';
    seg(V(.03,-.25,.5),V(.01,-.16,.57),.035,.035,grip);
    seg(V(-.02,-.15,.52),V(-.02,-.15,long?.89:.72),long?.045:.036,long?.038:.03,metal);
    if(combat.weapon==='machine')seg(V(.005,-.19,.6),V(.02,-.3,.57),.03,.026,grip);
    if(combat.weapon==='shotgun')seg(V(-.02,-.19,.65),V(-.02,-.19,.79),.035,.035,[.35,.2,.1]);
    if(combat.weapon==='revolver')seg(V(-.02,-.17,.54),V(-.02,-.17,.61),.05,.05,[.32,.32,.31]);
  }
  const cx=clamp(Math.floor(P.x*LM/CS),0,baked.W-1),cz=clamp(Math.floor(P.z*LM/CS),0,baked.W-1),li=baked.d[(cz*baked.W+cx)*4]/170*pw*1.5;
  if(!handDraw)handDraw=figureRenderer(gl);
  gl.depthFunc(gl.ALWAYS);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
  handDraw(L,{w:RW,h:RH,uEye:[0,0,0],uF:[0,0,1],uR:[1,0,0],uU:[0,1,0],tan,depth:.75,
    uKey:[-.4,.9,.1],uKeyC:[li*.8+.04,li*.75+.038,li*.55+.035],uAmb:[li*.32+.05,li*.29+.048,li*.2+.052],uRimC:[li*.25,li*.2,li*.08]});
  gl.disable(gl.BLEND);gl.depthFunc(gl.LESS);
}
const S_t=()=>S.t;

/* ---- Staub im Licht und Funken beim Aufheben ---- */
let partProg;
const PVS=`uniform mat4 uVP;uniform vec3 uCam,uDir,uAt;uniform float uTime,uAge,uPow,uTorch,uScale;uniform int uMode;out float va;out vec3 vc;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){
  float i=float(gl_VertexID);vec3 r=vec3(h(i+1.),h(i*1.7+3.),h(i*2.3+7.)),p;float size;
  if(uMode==0){
    p=r*vec3(9.,2.6,9.)+vec3(sin(uTime*.13+i),sin(uTime*.19+i*2.)*.6-uTime*.015,cos(uTime*.11+i))*.25;
    p.xz=uCam.xz+mod(p.xz-uCam.xz+4.5,9.)-4.5;p.y=mod(p.y,2.6)+.05;
    vec3 d=p-uCam;float l=length(d);float cone=smoothstep(.86,.97,dot(d/l,uDir));
    va=(.1*uPow+.55*uTorch*cone/(1.+l*l*.12))*smoothstep(.25,.9,l);vc=vec3(1,.95,.75);size=.011;
  }else{
    vec3 v=normalize(r*2.-1.)*(.5+h(i*5.1)*1.5);p=uAt+v*(1.-exp(-uAge*3.))*.75+vec3(0,-.45*uAge*uAge,0);
    va=max(0.,1.-uAge/(.8+h(i*9.)*.8));vc=mix(vec3(1,.35,.08),vec3(1,.92,.55),h(i*4.));size=.03*va+.006;
  }
  gl_Position=uVP*vec4(p,1);gl_PointSize=clamp(size*uScale/max(gl_Position.w,.1),0.,22.);
}`;
const PFS=`in float va;in vec3 vc;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(vc*va*max(0.,1.-d*d),0);}`;
function initExtras(){partProg=prog(PVS,PFS)}
function drawParticles(vpm,y,dir,pw,torch){
  const u=partProg.u;gl.useProgram(partProg.p);gl.bindVertexArray(null);
  gl.uniformMatrix4fv(u.uVP,false,vpm);gl.uniform3f(u.uCam,P.x,y,P.z);gl.uniform3fv(u.uDir,dir);gl.uniform1f(u.uTime,S.t);gl.uniform1f(u.uPow,pw);gl.uniform1f(u.uTorch,torch);gl.uniform1f(u.uScale,RH*.75);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);
  gl.uniform1i(u.uMode,0);gl.drawArrays(gl.POINTS,0,CFG.q?420:150);
  if(S.pick){gl.uniform1i(u.uMode,1);gl.uniform3f(u.uAt,S.pick.x,.75,S.pick.z);gl.uniform1f(u.uAge,S.pick.t);gl.drawArrays(gl.POINTS,0,160)}
  gl.depthMask(true);gl.disable(gl.BLEND);
}
