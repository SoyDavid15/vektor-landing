"use strict";
const canvas=document.getElementById("sculpture"),ctx=canvas.getContext("2d"),story=document.querySelector(".story"),chapters=[...document.querySelectorAll(".chapter")];
const labels=["POTENCIAL","DIAGNÓSTICO","IMPLEMENTACIÓN","EVOLUCIÓN"];
const camera=[{x:.20,y:.20,z:-.08,s:1.0},{x:-.62,y:1.05,z:-.12,s:.95},{x:-.47,y:2.8,z:.08,s:.98},{x:-.36,y:Math.PI*2+.66,z:-.03,s:.85}];
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const mix=(a,b,k)=>a+(b-a)*k,clamp=(a,b,c)=>Math.min(c,Math.max(b,a)),ease=x=>x*x*(3-2*x);
const tau=Math.PI*2,N=1944,points=[];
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
 cube=cube.map(p=>p*1.21);
 points.push({forms:[sphere,ring,wave,cube],seed:rand(i,4),size:.65+rand(i,8)*.9});
}
let W=0,H=0,t=0,raf=0,lastScene=-1,active=true,lastTick=0;
function rot(a,x,y,z){let[X,Y,Z]=a;let c=Math.cos(x),s=Math.sin(x);[Y,Z]=[Y*c-Z*s,Y*s+Z*c];c=Math.cos(y);s=Math.sin(y);[X,Z]=[X*c+Z*s,-X*s+Z*c];c=Math.cos(z);s=Math.sin(z);return[X*c-Y*s,X*s+Y*c,Z];}
function resize(){const dpr=Math.min(devicePixelRatio||1,2),r=canvas.getBoundingClientRect();W=r.width;H=r.height;canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);requestDraw();}
function target(){const y=scrollY+(innerHeight*.55),centers=chapters.map(c=>c.offsetTop+story.offsetTop+c.offsetHeight*.5);centers[3]-=Math.min(140,innerHeight*.12);if(y<=centers[0])return 0;if(y>=centers[3])return 3;for(let i=0;i<3;i++)if(y<=centers[i+1])return i+(y-centers[i])/(centers[i+1]-centers[i]);return 0;}
function render(now){
if(!W||!H||!ctx)return;const i=Math.min(2,Math.floor(t)),k=ease(clamp((t-i-.15)/.70,0,1)),a=camera[i],b=camera[i+1],mobile=W<800;
const idle=reduced.matches?0:Math.sin(now*.00026)*.10;
const rx=mix(a.x,b.x,k)+idle*.45,ry=mix(a.y,b.y,k)+idle,rz=mix(a.z,b.z,k),s=mix(a.s,b.s,k);
const scale=(mobile?Math.min(W*.38,H*.29):Math.min(W*.265,H*.282))*s,cx=W*(mobile?.5:.69),cy=H*(mobile?.33:.49);
ctx.clearRect(0,0,W,H);
const fog=ctx.createRadialGradient(cx,cy,0,cx,cy,scale*1.6);fog.addColorStop(0,"rgba(255,255,255,.045)");fog.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=fog;ctx.fillRect(0,0,W,H);
const stride=mobile?2:1,rendered=[];
for(let j=0;j<N;j+=stride){const p=points[j],v=p.forms[i].map((v,h)=>mix(v,p.forms[i+1][h],k));const swirl=Math.sin(k*Math.PI)*.16;const phase=p.seed*tau+t*1.9;v[0]+=Math.sin(phase)*swirl;v[1]+=Math.cos(phase)*swirl;const [x,y,z]=rot(v,rx,ry,rz),perspective=5.9/(5.9-z),depth=clamp((z+1.9)/3.8,0,1),alpha=.18+.70*depth+.12*p.seed,px=cx+x*scale*perspective,py=cy-y*scale*perspective,sz=(mobile?.85:1)*p.size*(.75+.72*depth)*perspective;
rendered.push({px,py,sz,alpha,z,glow:p.seed>.985});}
rendered.sort((a,b)=>a.z-b.z);
for(const p of rendered){ctx.globalAlpha=p.alpha;ctx.fillStyle="#e7e7e7";if(p.glow){ctx.beginPath();ctx.arc(p.px,p.py,p.sz*2.2,0,tau);ctx.globalAlpha=p.alpha*.11;ctx.fill();ctx.globalAlpha=p.alpha;}ctx.beginPath();ctx.arc(p.px,p.py,p.sz,0,tau);ctx.fill();}ctx.globalAlpha=1;
const scene=Math.round(t);if(scene!==lastScene){lastScene=scene;document.getElementById("sceneNo").textContent=String(scene+1).padStart(2,"0")+" / 04";document.getElementById("sceneLabel").textContent=String(scene+1).padStart(2,"0")+" — "+labels[scene];}document.getElementById("progress").style.width=(t/3*100)+"%";
}
function frame(now){raf=0;const a=target();t=reduced.matches?Math.round(a):t+(a-t)*.16;if(Math.abs(a-t)<.002)t=reduced.matches?Math.round(a):a;if(reduced.matches||now-lastTick>=25||Math.abs(a-t)>.005){render(now);lastTick=now;}if(!reduced.matches&&active&&!document.hidden)requestDraw();}
function requestDraw(){if(!raf)raf=requestAnimationFrame(frame);}
if(ctx){window.addEventListener("scroll",requestDraw,{passive:true});window.addEventListener("resize",resize,{passive:true});reduced.addEventListener?.("change",requestDraw);new ResizeObserver(resize).observe(canvas);new IntersectionObserver(([entry])=>{active=entry.isIntersecting;if(active)requestDraw();},{threshold:.01}).observe(canvas);document.addEventListener("visibilitychange",()=>{if(!document.hidden)requestDraw();});resize();}
