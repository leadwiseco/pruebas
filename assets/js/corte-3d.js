/* LeadWise · corte entre Proyectos y Cómo trabajamos: la semana de contenido se arma pieza por pieza (three.js).
   Adaptado del "tetris de tareas" del portafolio. Se carga con import() cuando la sección se acerca; avanza con el scroll normal. */
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

export async function init(tt){
/* rendimiento: el armado se reparte en pasos cortos (cede el hilo entre uno y otro) para no frenar el scroll,
   los shaders se compilan antes de que algo aparezca y solo se dibuja cuando el progreso cambia */
const idle=()=>new Promise(r=>window.requestIdleCallback?requestIdleCallback(()=>r(),{timeout:250}):setTimeout(r,16));
const TOUCH=matchMedia('(hover:none) and (pointer:coarse)').matches;
const cl=x=>Math.max(0,Math.min(1,x)),seg=(p,a,b)=>cl((p-a)/(b-a)),lerp=(a,b,t)=>a+(b-a)*t;
const sm=t=>t*t*(3-2*t),eio=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
function rnd(seed){let s=seed>>>0;return()=>(s=(s*1664525+1013904223)>>>0)/4294967296}

// placa con esquinas muy redondeadas en planta y canto suave (extrusión con bisel)
function slab(w,d,h,r,b){const W=w-2*b,D=d-2*b,rr=Math.max(.01,r-b),x=-W/2,y=-D/2,s=new THREE.Shape();
 s.moveTo(x+rr,y);s.lineTo(x+W-rr,y);s.quadraticCurveTo(x+W,y,x+W,y+rr);s.lineTo(x+W,y+D-rr);s.quadraticCurveTo(x+W,y+D,x+W-rr,y+D);
 s.lineTo(x+rr,y+D);s.quadraticCurveTo(x,y+D,x,y+D-rr);s.lineTo(x,y+rr);s.quadraticCurveTo(x,y,x+rr,y);
 const g=new THREE.ExtrudeGeometry(s,{depth:Math.max(.001,h-2*b),bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:5,curveSegments:14});
 g.rotateX(-Math.PI/2);g.translate(0,b,0);g.computeVertexNormals();return g}
/* ---------- render: exposición baja, sombras suaves, reflejos de un estudio ---------- */
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,TOUCH?1.5:2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.15;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;tt.prepend(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#000');
const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.25;
const cam=new THREE.PerspectiveCamera(26,1,.1,100);
await idle();

// luces: clave suave arriba a la izquierda, contra azul atrás, relleno muy bajo
const key=new THREE.DirectionalLight('#dfe9ff',2.2);key.position.set(-4,9,5);key.castShadow=true;
key.shadow.mapSize.set(TOUCH?1024:2048,TOUCH?1024:2048);key.shadow.radius=6;key.shadow.bias=-.0004;Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:30});scene.add(key);
const rimL=new THREE.DirectionalLight('#4a6fa8',1.6);rimL.position.set(5,3,-6);scene.add(rimL);
scene.add(new THREE.HemisphereLight('#1a2438','#000000',.35));
const glowL=new THREE.PointLight('#6f93c8',0,12,1.6);glowL.position.set(0,2.4,0);scene.add(glowL);

/* ---------- tablero: semana de 6 días × 4 filas (1 unidad = 1 celda) ---------- */
const COLS=6,ROWS=4,PAD=.32,BT=.22;
const world=new THREE.Group();scene.add(world);
const boardMat=new THREE.MeshPhysicalMaterial({color:'#07080c',roughness:.6,metalness:.3,clearcoat:.3,clearcoatRoughness:.45,envMapIntensity:.5,transparent:true});
const board=new THREE.Mesh(slab(COLS+PAD*2,ROWS+PAD*2+.35,BT,.42,.07),boardMat);
board.position.set(0,-BT,-.175);board.receiveShadow=true;world.add(board);
// celdas hundidas apenas
const wellMat=new THREE.MeshStandardMaterial({color:'#040509',roughness:.85,metalness:.1,transparent:true});
const wellG=slab(.9,.9,.02,.16,.006);
for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const m=new THREE.Mesh(wellG,wellMat);m.position.set(c-COLS/2+.5,-.008,r-ROWS/2+.5);m.receiveShadow=true;world.add(m)}
// días
const dayCv=document.createElement('canvas');dayCv.width=1024;dayCv.height=48;const dx=dayCv.getContext('2d');dx.fillStyle='#5a5f6e';dx.font='500 26px ui-monospace,Menlo,monospace';dx.textAlign='center';
['Lun','Mar','Mié','Jue','Vie','Sáb'].forEach((d,i)=>dx.fillText(d,(i+.5)*1024/6,34));
const dayM=new THREE.Mesh(new THREE.PlaneGeometry(COLS,.28),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(dayCv),transparent:true,opacity:0,toneMapped:false}));
dayM.rotation.x=-Math.PI/2;dayM.position.set(0,.012,-ROWS/2-.2);world.add(dayM);
await idle();

/* ---------- piezas delgadas: [col, fila, ancho, alto] · encajan sin huecos ---------- */
const P=[[0,0,2,1],[2,0,1,2],[3,0,3,1],[0,1,2,1],[3,1,2,1],[5,1,1,2],[0,2,1,2],[1,2,2,1],[3,2,2,2],[1,3,2,1],[5,3,1,1]];
const ORDER=[8,0,5,3,10,2,6,9,1,7,4];
// grises por pieza; las 3 negras (1, 4 y 7) rodean el centro y son el foco del close-up
const COL=['#5f6268','#0e0f11','#7d8086','#3c3f45','#0b0c0e','#55585e','#6f7278','#101113','#4a4d53','#86898f','#3f4248'];
const HT=.11,R=rnd(11);
// textos de ejemplo por pieza (mismo orden que P)
const TASK=[['Llamada de arranque','Cliente'],['Revisión de perfil','Diagnóstico'],['Calendario del mes','Plan'],['Sesión de fotos','Producción'],['Guion del reel','Video'],
 ['Portadas','Diseño'],['Textos','Copy'],['Aprobación','WhatsApp'],['Publicaciones de la semana','Publicación',['Portadas','Textos','Programado']],['Respuestas a mensajes','Comunidad'],['Reporte','Revisión']];
function wrap(x,t,max){const out=[];let line='';t.split(' ').forEach(wd=>{const tst=line?line+' '+wd:wd;if(x.measureText(tst).width>max&&line){out.push(line);line=wd}else line=tst});out.push(line);return out}
const pcs=[];for(let i=0;i<P.length;i++){const [c,r,w,d]=P[i];
 const g=new THREE.Group(),mat=new THREE.MeshPhysicalMaterial({color:COL[i],roughness:.32,metalness:.05,clearcoat:.85,clearcoatRoughness:.22,sheen:.3,sheenColor:new THREE.Color('#c8ccd4'),emissive:new THREE.Color('#9aa6bb'),emissiveIntensity:0,transparent:true});
 const m=new THREE.Mesh(slab(w-.1,d-.1,HT,.2,.035),mat);m.castShadow=true;m.receiveShadow=true;g.add(m);
 // dos líneas de "tarea" en relieve muy bajo
 // etiqueta impresa sobre la placa: título de tarea + categoría (y checklist en la grande)
 const T=TASK[i],PX=256,cw=Math.round((w-.1)*PX),ch=Math.round((d-.1)*PX),cv=document.createElement('canvas');cv.width=cw;cv.height=ch;
 const x=cv.getContext('2d'),pad=26;x.fillStyle='#e6e8ec';x.font='500 23px -apple-system,"SF Pro Display",Inter,Helvetica,Arial,sans-serif';x.textBaseline='top';
 let y=pad;wrap(x,T[0],cw-pad*2).forEach(l=>{x.fillText(l,pad,y);y+=28});
 x.fillStyle='#8b8f98';x.font='500 14px ui-monospace,Menlo,monospace';x.fillText(T[1].toUpperCase(),pad,y+6);
 (T[2]||[]).forEach((c,k)=>{const yy=y+40+k*31;x.strokeStyle='#8b8f98';x.lineWidth=3;x.beginPath();x.roundRect(pad,yy,15,15,4);x.stroke();
  if(k<1){x.fillStyle='#8b8f98';x.fill()}x.fillStyle='#c9ccd2';x.font='400 18px -apple-system,Inter,Helvetica,Arial,sans-serif';x.fillText(c,pad+26,yy-2)});
 const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;
 const bm=new THREE.MeshStandardMaterial({map:tx,transparent:true,roughness:.5,emissive:'#ffffff',emissiveMap:tx,emissiveIntensity:.35,depthWrite:false});
 const lab=new THREE.Mesh(new THREE.PlaneGeometry(w-.1,d-.1),bm);lab.rotation.x=-Math.PI/2;lab.position.y=HT+.003;g.add(lab);
 const home=new THREE.Vector3(c+w/2-COLS/2,0,r+d/2-ROWS/2);g.position.copy(home);world.add(g);
 pcs.push({g,mat,bm,home,k:ORDER.indexOf(i),from:{x:(R()-.5)*.25,y:.55+R()*.35,z:(R()-.5)*.25+.1,rx:(R()-.5)*.12,ry:(R()-.5)*.18,rz:(R()-.5)*.12}});
 if(i%3===2) await idle()}

/* ---------- glow final: marco de luz alrededor de la semana ---------- */
const frameMat=new THREE.MeshBasicMaterial({color:'#9BBBE0',transparent:true,opacity:0,toneMapped:false});
const fr=new THREE.Group(),FW=COLS+.12,FD=ROWS+.12,T=.022;
[[FW+T,T,0,-FD/2],[FW+T,T,0,FD/2],[T,FD,-FW/2,0],[T,FD,FW/2,0]].forEach(([w,d,x,z])=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,.02,d),frameMat);m.position.set(x,.01,z);fr.add(m)});world.add(fr);
// glow de acento que se escapa por las juntas entre piezas (lo que se ve en el close-up)
const ACC=new THREE.Color('#6f93c8');
const seamMat=new THREE.MeshBasicMaterial({color:ACC.clone(),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
const seam=new THREE.Mesh(new THREE.PlaneGeometry(COLS-.04,ROWS-.04),seamMat);seam.rotation.x=-Math.PI/2;seam.position.y=.006;seam.visible=false;world.add(seam);

/* ---------- onda de luz: anillos que se abren sobre el plano (se ven como elipses por la perspectiva) ---------- */
const RINGS=[0];
const rip=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 uniforms:{uR:{value:[0,0,0]},uA:{value:[0,0,0]},uW:{value:[.1,.1,.1]},uC:{value:new THREE.Color('#9BBBE0')}},
 vertexShader:'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform float uR[3];uniform float uA[3];uniform float uW[3];uniform vec3 uC;varying vec2 vP;
 void main(){float d=length(vP*vec2(1.,1.18)),s=0.;
  for(int i=0;i<3;i++){float x=(d-uR[i])/uW[i];s+=uA[i]*(exp(-x*x)+.55*exp(-x*x*14.));}
  s*=smoothstep(7.6,4.,d);gl_FragColor=vec4(uC*s*1.1+vec3(s*s*.08),1.);}`});
const ripple=new THREE.Mesh(new THREE.PlaneGeometry(18,18),rip);ripple.rotation.x=-Math.PI/2;ripple.visible=false;ripple.renderOrder=5;world.add(ripple);

ripple.position.set(0,-BT-.03,-.175);  // la onda nace bajo el centro del tablero: el tablero la tapa y solo se ve al salir por debajo

/* ---------- postproceso: bloom solo para lo que brilla ---------- */
const comp=new EffectComposer(renderer);comp.addPass(new RenderPass(scene,cam));
const bloom=new UnrealBloomPass(new THREE.Vector2(512,512),0,.7,.72);comp.addPass(bloom);comp.addPass(new OutputPass());

// foco: centro de las tres piezas negras; cámara más baja = tablero más recostado
const FOCUS=new THREE.Vector3(-.17,0,-.33);
function size(){const w=tt.clientWidth,h=tt.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);comp.setSize(w,h);cam.aspect=w/h;
 const need=9.6/(2*Math.tan(THREE.MathUtils.degToRad(cam.fov/2))*cam.aspect);   // distancia para que quepa a lo ancho
 const dist=Math.max(5.4,need*.5),F=FOCUS,D=new THREE.Vector3(.45,.48,.76).normalize();cam.position.set(F.x+D.x*dist,F.y+D.y*dist,F.z+D.z*dist);cam.lookAt(F.x,F.y-.15,F.z+.15);cam.updateProjectionMatrix()}
size();

/* ---------- línea de tiempo: p 0..1 mientras la sección cruza la pantalla ---------- */
const N=pcs.length,T0=.04,STEP=.05,DUR=.32,LAST=T0+(N-1)*STEP+DUR;
let last=0;
function render(p,time=0){last=p;
 const a=sm(p),br=0;   // (sin vaivén por tiempo: así solo se dibuja cuando el scroll cambia)
 world.rotation.y=lerp(.16,-.02,a)+br;world.position.y=lerp(-.35,0,sm(seg(p,0,.6)));
 const bo=sm(seg(p,0,.16));boardMat.opacity=bo;wellMat.opacity=bo;dayM.material.opacity=bo*.9;
 pcs.forEach(pc=>{const t0=T0+pc.k*STEP,u=seg(p,t0,t0+DUR),k=sm(sm(u)),f=1-k,F=pc.from,o=sm(seg(u,0,.55));
  pc.mat.opacity=o;pc.bm.opacity=o;pc.g.visible=o>.001;pc.mat.depthWrite=o>.98;
  pc.g.position.set(pc.home.x+F.x*f,F.y*f,pc.home.z+F.z*f);pc.g.rotation.set(F.rx*f,F.ry*f,F.rz*f)});
 // glow que cierra todo
 const g=seg(p,LAST-.03,LAST+.12),pulse=Math.sin(Math.PI*cl(g*1.15)),hold=sm(g)*.35;
 frameMat.opacity=cl(pulse*.55);
 const sk=14*pulse;seam.visible=sk>.01;seamMat.color.copy(ACC).multiplyScalar(sk);
 const ru=seg(p,LAST-.01,Math.min(1,LAST+.17));ripple.visible=ru>0&&ru<1;
 RINGS.forEach((d0,i)=>{const t=seg(ru,d0,d0+.9),e=1-Math.pow(1-t,2.2);rip.uniforms.uR.value[i]=.1+e*7.2;rip.uniforms.uA.value[i]=t>0&&t<1?Math.pow(1-t,1.6)*[.13,0,0][i]:0;rip.uniforms.uW.value[i]=.08+t*.4});bloom.strength=.9*pulse;glowL.intensity=9*pulse;
 pcs.forEach(pc=>pc.mat.emissiveIntensity=.04*pulse);
 if(pulse>.001) comp.render(); else renderer.render(scene,cam);   // bloom solo mientras hay brillo
}
// p = 0 cuando la escena asoma abajo; p = 1 cuando su centro llega al centro de la pantalla
const SEC=tt.closest('.corte');
// con la escena fija (sticky): p=0 cuando la sección empieza a fijarse; p=1 al 85 % del tramo fijo (el resto es la pausa con el texto final)
const prog=()=>{const vh=innerHeight;if(SEC&&getComputedStyle(SEC.querySelector('.cst')||SEC).position==='sticky'){const r=SEC.getBoundingClientRect(),run=SEC.offsetHeight-vh,pre=vh*.15;return cl((pre-r.top)/(run*.85+pre))}
  const r=tt.getBoundingClientRect();return cl((vh-r.top)/(vh*.5+r.height*.5))};   // p=0 al asomar abajo · p=1 cuando el centro del tablero llega al centro de la pantalla (ya armado)
// misma inercia que el sitio (main.js): el progreso persigue al scroll con suavizado exponencial
const chase=(cur,target,dt,tau=.18)=>{if(cur<0||Math.abs(target-cur)<.0004)return target;return cur+(target-cur)*(1-Math.exp(-Math.min(dt,.1)/tau))};
let sp=-1,tp=0;
let vis=false,raf=0;
const loop=now=>{const dt=tp?(now-tp)/1000:0;tp=now;sp=RM?1:chase(sp,prog(),dt);if(Math.abs(sp-last)>1e-5)render(sp,now);raf=vis?requestAnimationFrame(loop):0};
// precompila todo (piezas, juntas, onda y bloom) antes de mostrarlo: así no hay tirón cuando cada cosa aparece
await idle();
pcs.forEach(pc=>pc.g.visible=true);seam.visible=ripple.visible=true;
try{await renderer.compileAsync(scene,cam)}catch(e){renderer.compile(scene,cam)}
pcs.forEach(pc=>renderer.initTexture(pc.bm.map));renderer.initTexture(dayM.material.map);   // sube las texturas de las etiquetas desde ya
await idle();renderer.render(scene,cam);   // un cuadro completo sin bloom (sombras y variantes de los shaders)
await idle();comp.render();
await idle();
render(RM?1:0);
new ResizeObserver(()=>{size();render(last)}).observe(tt);
new IntersectionObserver(e=>{vis=e[0].isIntersecting;if(vis&&!raf){tp=0;raf=requestAnimationFrame(loop)}}).observe(tt);
}
