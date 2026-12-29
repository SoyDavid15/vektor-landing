"use strict";
let canvas=document.getElementById("sculpture");
const story=document.querySelector(".story"),chapters=[...document.querySelectorAll(".chapter")];
const label=document.getElementById("sceneLabel"),number=document.getElementById("sceneNo"),progress=document.getElementById("progress");
const labels=["POTENCIAL","DIAGNÓSTICO","IMPLEMENTACIÓN","EVOLUCIÓN"];
const camera=[{x:.20,y:.20,z:-.08,s:1.0},{x:-.62,y:1.05,z:-.12,s:.95},{x:-.47,y:2.8,z:.08,s:.98},{x:-.36,y:Math.PI*2+.66,z:-.03,s:.85}];
const reduced=matchMedia("(prefers-reduced-motion: reduce)"),tau=Math.PI*2,N=1944,STRIDE=14;
const mix=(a,b,k)=>a+(b-a)*k,clamp=(a,b,c)=>Math.min(c,Math.max(b,a)),ease=x=>x*x*(3-2*x);
// Static geometry. Positions and individual particle attributes never change.
const data=new Float32Array(N*STRIDE),sinSeed=new Float32Array(N),cosSeed=new Float32Array(N);
function rand(i,seed){const r=Math.sin(i*127.1+seed*311.7)*43758.5453123;return r-Math.floor(r);}
for(let i=0;i<N;i++){
 const q=i/(N-1),az=i*2.399963229728653,yy=1-2*q,rr=Math.sqrt(1-yy*yy),rad=1.36+(rand(i,7)-.5)*.10;
 const sphere=[rad*rr*Math.cos(az),rad*yy,rad*rr*Math.sin(az)];
 const layer=i%6,idx=Math.floor(i/6),angle=idx*2.39996323,radius=Math.sqrt((idx+.4)/(N/6))*1.44;
 const ring=[Math.cos(angle)*radius,(layer-2.5)*.48,Math.sin(angle)*radius];
 const u=(i%54)/53*2-1,v=Math.floor(i/54)/35*2-1;
 const wave=[u*1.74,.52*Math.sin(u*3.2+v*2.6)+.14*Math.cos(v*4.4),v*1.68];
 const face=Math.floor(i/324),a=(i%18)/17*2-1,b=(Math.floor(i/18)%18)/17*2-1;
 let cube;if(face===0)cube=[1,a,b];else if(face===1)cube=[-1,a,b];else if(face===2)cube=[a,1,b];else if(face===3)cube=[a,-1,b];else if(face===4)cube=[a,b,1];else cube=[a,b,-1];
 const seed=rand(i,4),size=.65+rand(i,8)*.9;data.set([...sphere,...ring,...wave,...cube.map(p=>p*1.21),seed,size],i*STRIDE);
 sinSeed[i]=Math.sin(seed*tau);cosSeed[i]=Math.cos(seed*tau);
}
let W=0,H=0,dpr=1,t=0,wanted=0,raf=0,idleTimer=0,active=true,lastFrame=0,lastScene=-1,lastProgress=-1,centers=[],mobile=false;
const params={i:0,k:0,rx:0,ry:0,rz:0,scale:0,cx:0,cy:0,swirl:0,phase:0};
// Compute camera/scroll uniforms once per frame, never once per particle.
function prepare(now){
 const i=Math.min(2,Math.floor(t)),k=ease(clamp((t-i-.15)/.70,0,1)),a=camera[i],b=camera[i+1],idle=reduced.matches?0:Math.sin(now*.00026)*.10;
 params.i=i;params.k=k;params.rx=mix(a.x,b.x,k)+idle*.45;params.ry=mix(a.y,b.y,k)+idle;params.rz=mix(a.z,b.z,k);
 const s=mix(a.s,b.s,k);params.scale=(mobile?Math.min(W*.38,H*.29):Math.min(W*.265,H*.282))*s;
 params.cx=W*(mobile?.5:.69);params.cy=H*(mobile?.33:.49);params.swirl=Math.sin(k*Math.PI)*.16;params.phase=t*1.9;
}
// GPU path: one immutable vertex buffer per density and one draw call per frame.
function webGL(el){
 let gl;try {gl=el.getContext("webgl",{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,powerPreference:"high-performance",failIfMajorPerformanceCaveat:true});}catch{}if(!gl)return null;
 const vertex=`
 attribute vec3 a0; attribute vec3 a1; attribute vec3 a2; attribute vec3 a3; attribute vec2 meta;
 uniform vec4 weights; uniform vec3 rotation; uniform vec2 screen; uniform vec2 center;
 uniform float scale; uniform float morph; uniform float phase; uniform float density; uniform float pixelRatio;
 varying float alpha; varying float glowing; varying float radius;
 void main(){
  vec3 p=a0*weights.x+a1*weights.y+a2*weights.z+a3*weights.w;
  float angle=meta.x*6.28318530718+phase;p.xy+=vec2(sin(angle),cos(angle))*morph;
  float cx=cos(rotation.x),sx=sin(rotation.x),cy=cos(rotation.y),sy=sin(rotation.y),cz=cos(rotation.z),sz=sin(rotation.z);
  p.yz=vec2(p.y*cx-p.z*sx,p.y*sx+p.z*cx);
  p.xz=vec2(p.x*cy+p.z*sy,-p.x*sy+p.z*cy);
  p.xy=vec2(p.x*cz-p.y*sz,p.x*sz+p.y*cz);
  float perspective=5.9/(5.9-p.z),depth=clamp((p.z+1.9)/3.8,0.0,1.0);
  vec2 xy=center+vec2(p.x,-p.y)*scale*perspective;
  gl_Position=vec4(xy.x/screen.x*2.0-1.0,1.0-xy.y/screen.y*2.0,0.0,1.0);
  float size=density*meta.y*(.75+.72*depth)*perspective*pixelRatio;
  glowing=step(.985,meta.x);radius=mix(size,size*2.2,glowing);gl_PointSize=max(1.0,2.0*radius);
  alpha=.18+.70*depth+.12*meta.x;
 }`;
 const fragment=`
 precision mediump float; varying float alpha; varying float glowing; varying float radius;
 void main(){float d=length(gl_PointCoord*2.0-1.0),aa=min(.5,.8/max(radius,1.0));
 float disk=1.0-smoothstep(1.0-aa,1.0,d);float inner=1.0-smoothstep(.4545-aa,.4545,d);
 float opacity=alpha*mix(disk,inner+disk*.11*(1.0-inner),glowing);
 gl_FragColor=vec4(vec3(.906),opacity);}
 `;
 function shader(type,code){const sh=gl.createShader(type);gl.shaderSource(sh,code);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){gl.deleteShader(sh);return null;}return sh;}
 const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment);if(!vs||!fs)return null;
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
 gl.useProgram(program);const fields=["a0","a1","a2","a3","meta"].map(n=>gl.getAttribLocation(program,n));
 const u=Object.fromEntries(["weights","rotation","screen","center","scale","morph","phase","density","pixelRatio"].map(n=>[n,gl.getUniformLocation(program,n)]));
 const buffers=[gl.createBuffer(),gl.createBuffer()];gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 const compact=new Float32Array(N/2*STRIDE);for(let n=0;n<N;n+=2)compact.set(data.subarray(n*STRIDE,(n+1)*STRIDE),n/2*STRIDE);
 gl.bindBuffer(gl.ARRAY_BUFFER,buffers[1]);gl.bufferData(gl.ARRAY_BUFFER,compact,gl.STATIC_DRAW);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 const weights=new Float32Array(4);let bound=-1;
 return {name:"webgl",resize(){gl.viewport(0,0,el.width,el.height);gl.uniform2f(u.screen,W,H);gl.uniform1f(u.pixelRatio,dpr);const which=mobile?1:0;if(which!==bound){gl.bindBuffer(gl.ARRAY_BUFFER,buffers[which]);for(let i=0;i<fields.length;i++){gl.enableVertexAttribArray(fields[i]);gl.vertexAttribPointer(fields[i],i===4?2:3,gl.FLOAT,false,STRIDE*4,i===4?48:i*12);}bound=which;}gl.uniform1f(u.density,mobile?.85:1);},draw(p){
  weights.fill(0);weights[p.i]=1-p.k;weights[p.i+1]=p.k;gl.uniform4fv(u.weights,weights);
  gl.uniform3f(u.rotation,p.rx,p.ry,p.rz);gl.uniform2f(u.center,p.cx,p.cy);gl.uniform1f(u.scale,p.scale);gl.uniform1f(u.morph,p.swirl);gl.uniform1f(u.phase,p.phase);
  gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.POINTS,0,mobile?N/2:N);
 }};
}
// Hardware-independent fallback: reusable typed arrays, 16 depth/alpha batches,
// no per-particle allocation, sorting or style changes. Same geometry and density.
function canvas2D(el){
 const ctx=el.getContext("2d",{alpha:true});if(!ctx)return null;
 const X=new Float32Array(N),Y=new Float32Array(N),R=new Float32Array(N),next=new Int32Array(N),heads=new Int32Array(16);
 return {name:"canvas2d-batched",resize(){ctx.setTransform(dpr,0,0,dpr,0,0);},draw(p){
  ctx.clearRect(0,0,W,H);heads.fill(-1);const sx=Math.sin(p.rx),cx=Math.cos(p.rx),sy=Math.sin(p.ry),cy=Math.cos(p.ry),sz=Math.sin(p.rz),cz=Math.cos(p.rz),sp=Math.sin(p.phase),cp=Math.cos(p.phase),stride=mobile?2:1,A=p.i*3,B=A+3;
  for(let n=0;n<N;n+=stride){const off=n*STRIDE,seed=data[off+12],x=mix(data[off+A],data[off+B],p.k)+(sinSeed[n]*cp+cosSeed[n]*sp)*p.swirl,y=mix(data[off+A+1],data[off+B+1],p.k)+(cosSeed[n]*cp-sinSeed[n]*sp)*p.swirl,z=mix(data[off+A+2],data[off+B+2],p.k);
   const y1=y*cx-z*sx,z1=y*sx+z*cx,x2=x*cy+z1*sy,z2=-x*sy+z1*cy,x3=x2*cz-y1*sz,y3=x2*sz+y1*cz,depth=clamp((z2+1.9)/3.8,0,1),perspective=5.9/(5.9-z2);
   X[n]=p.cx+x3*p.scale*perspective;Y[n]=p.cy-y3*p.scale*perspective;R[n]=(mobile?.85:1)*data[off+13]*(.75+.72*depth)*perspective;
   const bucket=Math.min(15,Math.round((.18+.70*depth+.12*seed)*15));next[n]=heads[bucket];heads[bucket]=n;
  }
  ctx.fillStyle="#e7e7e7";ctx.globalAlpha=.075;ctx.beginPath();for(let n=0;n<N;n+=stride)if(data[n*STRIDE+12]>.985){ctx.moveTo(X[n]+R[n]*2.2,Y[n]);ctx.arc(X[n],Y[n],R[n]*2.2,0,tau);}ctx.fill();
  for(let b=0;b<16;b++){if(heads[b]<0)continue;ctx.globalAlpha=b/15;ctx.beginPath();for(let n=heads[b];n!==-1;n=next[n]){ctx.moveTo(X[n]+R[n],Y[n]);ctx.arc(X[n],Y[n],R[n],0,tau);}ctx.fill();}ctx.globalAlpha=1;
 }};
}
let renderer=webGL(canvas);
if(!renderer){const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;renderer=canvas2D(canvas);}
function bounds(){const y=scrollY;centers=chapters.map(c=>c.getBoundingClientRect().top+y+c.offsetHeight*.5);centers[3]-=Math.min(140,innerHeight*.12);}
function readTarget(){if(!centers.length)return 0;const y=scrollY+innerHeight*.55;if(y<=centers[0])return 0;if(y>=centers[3])return 3;for(let i=0;i<3;i++)if(y<=centers[i+1])return i+(y-centers[i])/(centers[i+1]-centers[i]);return 0;}
function resize(){if(!renderer)return;const r=canvas.getBoundingClientRect();W=r.width;H=r.height;mobile=W<800;if(!W||!H)return;
 dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);renderer.resize();bounds();wanted=readTarget();requestDraw();}
function paint(now){prepare(now);renderer.draw(params);const scene=Math.round(t);if(scene!==lastScene){lastScene=scene;number.textContent=String(scene+1).padStart(2,"0")+" / 04";label.textContent=String(scene+1).padStart(2,"0")+" — "+labels[scene];}const percentage=Math.round(t/3*1000)/10;if(percentage!==lastProgress){lastProgress=percentage;progress.style.transform="scaleX("+percentage/100+")";}}
function frame(now){raf=0;if(!active||document.hidden||!renderer)return;
 const dt=lastFrame?Math.min(64,Math.max(0,now-lastFrame)):16.7;lastFrame=now;
 t=reduced.matches?Math.round(wanted):t+(wanted-t)*(1-Math.exp(-dt/86));if(Math.abs(wanted-t)<.002)t=reduced.matches?Math.round(wanted):wanted;
 paint(now);if(reduced.matches)return;if(Math.abs(wanted-t)>.002)requestDraw();else idleTimer=setTimeout(()=>{idleTimer=0;requestDraw();},34);
}
function cancelDraw(){if(raf)cancelAnimationFrame(raf);if(idleTimer)clearTimeout(idleTimer);raf=idleTimer=0;lastFrame=0;}
function requestDraw(){if(!renderer||!active||document.hidden)return;if(idleTimer){clearTimeout(idleTimer);idleTimer=0;}if(!raf)raf=requestAnimationFrame(frame);}
let resizeObserver,observer;
function bindCanvas(){resizeObserver?.disconnect();observer?.disconnect();resizeObserver=new ResizeObserver(resize);resizeObserver.observe(canvas);
 observer=new IntersectionObserver(([entry])=>{active=entry.isIntersecting;if(active){wanted=readTarget();requestDraw();}else cancelDraw();},{threshold:.01});observer.observe(canvas);
 canvas.addEventListener("webglcontextlost",event=>{event.preventDefault();cancelDraw();const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;renderer=canvas2D(canvas);active=true;bindCanvas();resize();},{once:true});}
if(renderer){window.addEventListener("scroll",()=>{wanted=readTarget();requestDraw();},{passive:true});window.addEventListener("resize",resize,{passive:true});reduced.addEventListener?.("change",requestDraw);document.addEventListener("visibilitychange",()=>{if(document.hidden)cancelDraw();else{wanted=readTarget();requestDraw();}});bindCanvas();resize();}
