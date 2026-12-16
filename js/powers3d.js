// Quillshire 3D: the hero's colour powers (red, yellow, blue), shared by every 3D page so they look and play the same.
// A page makes one with QSPowers(host) and calls .cast(colour, level) and .update(dt) each frame.
window.QSPowers=function(H){
const THREE=window.THREE,scene=H.scene,camera=H.camera,P=H.P,R=(a,b)=>a+Math.random()*(b-a);
const INK=0x141210,PAPER=0xf3eee2,EL={black:'#141414',red:'#d93a2b',yellow:'#e0ac12',blue:'#2846c8',silver:'#9aa2aa'};
const colMat={};for(const k in EL)colMat[k]=new THREE.MeshBasicMaterial({color:EL[k]});
const inkMat=H.inkMat||new THREE.MeshBasicMaterial({color:INK}),dotG=new THREE.SphereGeometry(1,8,6),glowY=new THREE.MeshBasicMaterial({color:0xfff2a8,transparent:true,opacity:.6,depthWrite:false});
const cloudM=H.cloudMat||inkMat;
const SPN={red:['Ink Spike','Meteor','Comet'],yellow:['Spark','Chain Lightning','Tempest'],blue:['Mend','Mending Ring','Deluge']},SPCD={red:[3,5,6],yellow:[2.5,2.2,8],blue:[8,9,10]};
function add(m,x=0,y=0,z=0,p=scene){m.position.set(x,y,z);p.add(m);return m}
const box=(w,h,d,m)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
function merge(list){const pos=[],nor=[];for(const [g0,m] of list){const g=(g0.index?g0.toNonIndexed():g0.clone());g.applyMatrix4(m);pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));return g}
const M4=(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(sx,sy,sz));
// the host's world
let T=0,enemies=[];const sync=()=>{T=H.T();enemies=H.enemies()};
const inSight=e=>H.alive(e),damage=(e,d,c)=>H.damage(e,d,c),gY=H.gY||(()=>0),collide=H.collide||(()=>{});
const shake=v=>H.shake&&H.shake(v),hitStop=v=>H.hitStop&&H.hitStop(v),toast=(a,b)=>H.toast&&H.toast(a,b),heal=n=>H.heal&&H.heal(n);
// effects
const FX=[];function fx(dur,upd,end){FX.push({t:0,dur,upd,end})}
const bits=[];function burstC(x,y,z,col,n,s=1){const g0=gY(x,z);for(let i=0;i<n;i++){const m=add(new THREE.Mesh(dotG,colMat[col]||inkMat),x,y+g0,z);const sc=R(.05,.13)*s;m.scale.setScalar(sc);const a=R(0,6.28),v=R(2,7);bits.push({m,s:sc,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:R(2,8),life:1,land:0,gy:gY(x,z)})}}
function ring(x,z,r,col,dur=.45,y=.3){const m=add(new THREE.Mesh(new THREE.RingGeometry(.86,1,48),new THREE.MeshBasicMaterial({color:col,transparent:true,depthWrite:false,side:THREE.DoubleSide})),x,y+gY(x,z),z);m.rotation.x=-Math.PI/2;
  fx(dur,f=>{m.scale.setScalar(.2+r*f);m.material.opacity=1-f},()=>{scene.remove(m);m.geometry.dispose()})}
function area(x,z,r,d,c){for(const e of enemies)if(inSight(e)&&Math.hypot(e.x-x,e.z-z)<r+e.r)damage(e,d,c)}
function toughest(r){let b=null,bh=-1;for(const e of enemies){if(!inSight(e))continue;const d=Math.hypot(e.x-P.x,e.z-P.z);if(d>r)continue;const sc=e.hp-d*.01;if(sc>bh){bh=sc;b=e}}return b}
function nearestN(n,from,r,skip){return enemies.filter(e=>inSight(e)&&!(skip&&skip.has(e))&&Math.hypot(e.x-from.x,e.z-from.z)<r).sort((a,b)=>Math.hypot(a.x-from.x,a.z-from.z)-Math.hypot(b.x-from.x,b.z-from.z)).slice(0,n)}
function spikeHit(h,e){damage(e,5,'red');hitStop(.07);shake(.35);e.hit=T;const a=Math.atan2(h.vx,h.vz);e.x+=Math.sin(a)*.9;e.z+=Math.cos(a)*.9;
  burstC(h.x,1,h.z,'red',22,1.3);burstC(h.x,1,h.z,'black',14,1.1);ring(h.x,h.z,2.2,EL.red,.35,.6);ring(h.x,h.z,1.2,'#141210',.25,.7)}
const fallers=[];
const homers=[];
function homer(col,x,y,z,tgt,o){if(o.spike){const m=add(new THREE.Mesh(o.geo,colMat[col]),x,y+gY(x,z),z);m.scale.setScalar(1.3);homers.push({m,x,y,z,tgt,col,sp:o.sp,d:o.d,splash:0,life:1.4,turn:o.turn||10,vx:o.vx,vz:o.vz,trail:0,spike:1});return}
const m=add(new THREE.Mesh(o.geo||dotG,colMat[col]),x,y+gY(x,z),z);m.scale.set(...(o.sc||[.16,.16,.5]));homers.push({m,x,y,z,tgt,col,sp:o.sp||22,d:o.d||1,splash:o.splash||0,life:o.life||1.6,turn:o.turn||6,vx:o.vx||0,vz:o.vz||0,trail:o.trail||0})}
const spikeGeo=(()=>{const L=[[new THREE.CylinderGeometry(.045,.045,1.5,6),M4(0,0,-.2,Math.PI/2)],[new THREE.ConeGeometry(.16,.55,6),M4(0,0,.8,Math.PI/2)],
  [new THREE.BoxGeometry(.02,.24,.32),M4(0,.09,-.85)],[new THREE.BoxGeometry(.02,.24,.32),M4(0,-.09,-.85)],[new THREE.BoxGeometry(.24,.02,.32),M4(.09,0,-.85)],[new THREE.BoxGeometry(.24,.02,.32),M4(-.09,0,-.85)]];return merge(L)})();
function poisonPool(x,z){const g=add(new THREE.Group(),x,gY(x,z),z),N=28,geo=new THREE.CircleGeometry(1,N),pp=geo.attributes.position;for(let i=1;i<=N;i++){const k=R(.8,1.15);pp.setXY(i,pp.getX(i)*k,pp.getY(i)*k)}pp.setXY(N+1,pp.getX(1),pp.getY(1));
  const pool=add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x7a1410,transparent:true,opacity:.85,depthWrite:false})),0,.15,0,g);pool.rotation.x=-Math.PI/2;pool.renderOrder=3;
  const rim=add(new THREE.Mesh(new THREE.RingGeometry(.96,1.04,48),new THREE.MeshBasicMaterial({color:0xd93a2b,transparent:true,depthWrite:false,side:THREE.DoubleSide})),0,.16,0,g);rim.rotation.x=-Math.PI/2;
  let tick=0;fx(4.5,(f,dt)=>{const r=3*Math.min(1,f*10)*(f>.85?(1-f)/.15:1);pool.scale.setScalar(Math.max(.01,r));rim.scale.setScalar(Math.max(.01,r));rim.material.opacity=.6+Math.sin(T*6)*.3;
    if(Math.random()<dt*14){const a=R(0,6.28),d=R(0,r*.8),b=add(new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color:0xd93a2b})),x+Math.sin(a)*d,.2+gY(x,z),z+Math.cos(a)*d);fx(.5,q=>{b.position.y=.2+gY(x,z)+q*.6;b.scale.setScalar(1+q)},()=>scene.remove(b))}
    if(T>tick){tick=T+.3;for(const e of enemies)if(inSight(e)&&Math.hypot(e.x-x,e.z-z)<r+e.r*.5){damage(e,.6,'red');burstC(e.x,.5,e.z,'red',2,.6)}}},()=>scene.remove(g))}
const heroPt=()=>new THREE.Vector3(P.x,1.3+P.h+(P.gy||0),P.z),ePt=e=>new THREE.Vector3(e.x,e.r*1.1+.2+gY(e.x,e.z),e.z);
const zapGlow=new THREE.MeshBasicMaterial({color:0xffe066,transparent:true,depthWrite:false,side:THREE.DoubleSide});
function jagPts(pts,amp){const out=[pts[0].clone()];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],n=Math.max(4,Math.round(a.distanceTo(b)/.7));for(let k=1;k<=n;k++){const f=k/n,q=a.clone().lerp(b,f);if(k<n){q.x+=R(-1,1)*amp;q.y+=R(-1,1)*amp*.6;q.z+=R(-1,1)*amp}out.push(q)}}return out}
function ribbonCam(pts,w){const pos=[],idx=[],cp=camera.position;for(let i=0;i<pts.length;i++){const p0=pts[Math.max(0,i-1)],p1=pts[Math.min(pts.length-1,i+1)],t=p1.clone().sub(p0).normalize(),v=cp.clone().sub(pts[i]).normalize(),n=t.cross(v).normalize().multiplyScalar(w);
  pos.push(pts[i].x+n.x,pts[i].y+n.y,pts[i].z+n.z,pts[i].x-n.x,pts[i].y-n.y,pts[i].z-n.z);if(i<pts.length-1){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);return g}
function zap(pts,o={}){const k=(o.w||.28)/.28,dur=o.dur||.26,mk=c=>new THREE.Mesh(undefined,new THREE.MeshBasicMaterial({color:c,transparent:true,depthWrite:false,side:THREE.DoubleSide})),ms=[mk(0xe0ac12),mk(PAPER)];
  ms.forEach((m,i)=>{m.renderOrder=7+i;scene.add(m)});let last=-1;const build=()=>{const j=jagPts(pts,.32);[[.075*k,0],[.026*k,1]].forEach(([ww,i])=>{if(ms[i].geometry)ms[i].geometry.dispose();ms[i].geometry=ribbonCam(j,ww)})};build();
  fx(dur,f=>{if(Math.floor(f*dur/.05)!==last){last=Math.floor(f*dur/.05);build()}const o=f<.6?1:1-(f-.6)/.4;ms[0].material.opacity=o;ms[1].material.opacity=o},()=>ms.forEach(m=>{scene.remove(m);m.geometry.dispose()}))}
function hitFlash(e){if(H.zapped)H.zapped(e);burstC(e.x,e.r+.3,e.z,'yellow',6,.8);const m=add(new THREE.Mesh(new THREE.SphereGeometry(.5,10,8),zapGlow.clone()),e.x,e.r*1.1+.2+gY(e.x,e.z),e.z);fx(.25,f=>{m.scale.setScalar(1+f*1.5);m.material.opacity=.7*(1-f)},()=>scene.remove(m))}
// Tempest: a storm cloud that rolls over the blots and zaps them again and again
function storm(x,z){const g=add(new THREE.Group(),x,8,z);for(let i=0;i<9;i++){const a=i/9*6.283,r=i?R(1.2,2.3):0,s=R(1.1,1.7);const b=add(H.hatchOut(new THREE.SphereGeometry(1,14,10),1.07,cloudM),Math.cos(a)*r,R(-.2,.5),Math.sin(a)*r*.7,g);b.scale.set(s*1.2,s*.8,s)}
  for(let i=0;i<5;i++){const u=add(new THREE.Mesh(new THREE.SphereGeometry(1,12,8),inkMat),R(-1.8,1.8),-.6,R(-1,1),g);u.scale.set(R(1,1.5),.5,R(.8,1.2))}
  const sh=add(new THREE.Mesh(new THREE.CircleGeometry(5,32),new THREE.MeshBasicMaterial({color:INK,transparent:true,opacity:.12,depthWrite:false})),x,.15+gY(x,z),z);sh.rotation.x=-Math.PI/2;
  let next=0,cx=x,cz=z;fx(4.5,(f,dt)=>{const near=enemies.filter(e=>inSight(e)&&Math.hypot(e.x-cx,e.z-cz)<14);if(near.length){const mx=near.reduce((a,e)=>a+e.x,0)/near.length,mz=near.reduce((a,e)=>a+e.z,0)/near.length;cx+=(mx-cx)*Math.min(1,dt*1.8);cz+=(mz-cz)*Math.min(1,dt*1.8)}
    const sg=gY(cx,cz);g.position.set(cx,8+sg+Math.sin(T*2)*.2,cz);sh.position.set(cx,.15+sg,cz);g.scale.setScalar(Math.min(1,f*8)*(f>.92?(1-f)*12.5:1));
    if(T>next&&f<.92){next=T+.22;const under=enemies.filter(e=>inSight(e)&&Math.hypot(e.x-cx,e.z-cz)<6).sort(()=>Math.random()-.5).slice(0,10);const e=under[0];
      for(const u of under){zap([new THREE.Vector3(cx+R(-2,2),7.2+sg,cz+R(-1.5,1.5)),ePt(u)],{w:.2,dur:.2});damage(u,.6,'yellow');hitFlash(u)}if(e){}else if(Math.random()<.4)zap([new THREE.Vector3(cx+R(-1.5,1.5),7.2+sg,cz+R(-1,1)),new THREE.Vector3(cx+R(-3,3),.2+sg,cz+R(-3,3))],{w:.18,dur:.2})}},
    ()=>{scene.remove(g,sh)})}
// Blue: a wave washes out from the hero
function blueWave(o){const {ox,oz,dir,line}=o,HK=line?1:.55,R0=o.R||9,dur=o.dur||1,W=o.w||6,ride=new Map(),hit=new Set(),Dx=Math.sin(dir),Dz=Math.cos(dir),Px=Dz,Pz=-Dx;
  const wallM=new THREE.MeshBasicMaterial({color:0x2846c8,transparent:true,depthWrite:false,side:THREE.DoubleSide}),foamM=new THREE.MeshBasicMaterial({color:0xeef3ff,transparent:true,depthWrite:false,side:THREE.DoubleSide}),
    washM=new THREE.MeshBasicMaterial({color:0x6f8ff0,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide}),inkM=new THREE.MeshBasicMaterial({color:INK,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const meshes=[wallM,inkM,foamM,washM].map((m,i)=>{const x=new THREE.Mesh(new THREE.BufferGeometry(),m);x.renderOrder=[7,6,8,5][i];scene.add(x);return x});
  const strip=pts=>{const g=new THREE.BufferGeometry(),pos=[],idx=[];pts.forEach(([a,b])=>pos.push(...a,...b));for(let i=0;i<pts.length-1;i++){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);return g};
  // a front point: base position + outward normal, for u in 0..1
  const front=(u,r)=>{if(line){const s=(u-.5)*W,bow=-.06*s*s;return [ox+Dx*(r+bow)+Px*s,oz+Dz*(r+bow)+Pz*s,Dx,Dz]}const a=u*6.283;return [ox+Math.sin(a)*r,oz+Math.cos(a)*r,Math.sin(a),Math.cos(a)]};
  fx(dur,f=>{const e=1-Math.pow(1-f,2),r=.6+e*R0,h=(1.1-f*.6)*HK,N=line?24:64,Wp=[],I=[],F=[],S2=[];
    for(let i=0;i<=N;i++){const u=i/N,[bx,bz,nx,nz]=front(u,r),gb=gY(bx,bz),edge=line?Math.min(1,Math.min(i,N-i)/(N*.2)):1,hh=h*(.3+.7*edge)*(1+Math.sin(u*40+f*14)*.07),lean=.45*hh;
      Wp.push([[bx,.12+gb,bz],[bx-nx*lean,.12+hh+gb,bz-nz*lean]]);I.push([[bx+nx*.09,.11+gb,bz+nz*.09],[bx-nx*(lean-.06),.18+hh+gb,bz-nz*(lean-.06)]]);
      F.push([[bx-nx*(lean-.05),.1+hh+gb,bz-nz*(lean-.05)],[bx-nx*(lean+.13),.04+hh+gb,bz-nz*(lean+.13)]]);const back=Math.min(line?2.2:1,r-.2);S2.push([[bx-nx*back,.1+gY(bx-nx*back,bz-nz*back),bz-nz*back],[bx,.1+gb,bz]])}
    [Wp,I,F,S2].forEach((pts,k)=>{meshes[k].geometry.dispose();meshes[k].geometry=strip(pts)});
    const op=(f<.7?1:1-(f-.7)/.3)*(line?1:.8);wallM.opacity=.92*op;inkM.opacity=op;foamM.opacity=op;washM.opacity=(line?.28:.16)*op;
    for(const en of enemies){if(!inSight(en)||hit.has(en))continue;const dx=en.x-ox,dz=en.z-oz;let along,lat,ok;
      if(line){along=dx*Dx+dz*Dz;lat=dx*Px+dz*Pz;ok=Math.abs(lat)<W/2+en.r&&Math.abs(along-r)<.8+en.r}else{along=Math.hypot(dx,dz);ok=Math.abs(along-r)<.8+en.r}
      if(ok){hit.add(en);ride.set(en,line?lat:Math.atan2(dx,dz));en.hit=T;burstC(en.x,.6,en.z,'blue',8,.9)}}
    for(const [en,k] of ride){if(en.dead){ride.delete(en);continue}const off=r+en.r*.5;const o2=line?{x:ox+Dx*off+Px*k,z:oz+Dz*off+Pz*k}:{x:ox+Math.sin(k)*off,z:oz+Math.cos(k)*off};
      collide(o2,en.r*.8);en.x=o2.x;en.z=o2.z;en.carried=T+.1;en.lift=.35+Math.sin(f*12+en.ph)*.15;if(Math.random()<.25)burstC(en.x,.4,en.z,'blue',1,.6)}},
    ()=>{meshes.forEach(m=>{scene.remove(m);m.geometry.dispose()});for(const [en,k] of ride){const a=line?dir:k;en.kx=Math.sin(a)*4;en.kz=Math.cos(a)*4;en.lift=0}})}
function mendWave(L){const tg=nearestN(1,P,15)[0],dir=tg?Math.atan2(tg.x-P.x,tg.z-P.z):Math.atan2(P.fx,P.fz),ox=P.x,oz=P.z;
  if(L===1)blueWave({ox,oz,dir,line:1,R:9,dur:.9,w:5.5});
  if(L===2)blueWave({ox,oz,dir,R:6.5,dur:.85});
  if(L===3)for(let k=0;k<3;k++)setTimeout(()=>{blueWave({ox:P.x,oz:P.z,dir,R:6.5,dur:.8});shake(.25)},k*380);
  for(let i=0;i<10+L*6;i++){const a=L===1?dir+R(-.5,.5):R(0,6.28),m=add(new THREE.Mesh(dotG,colMat.blue),P.x,.3,P.z);m.scale.setScalar(R(.05,.11));const v=R(4,7),vy=R(2,4.5);let y=.3;fx(.7,(f,dt)=>{m.position.x+=Math.sin(a)*v*dt;m.position.z+=Math.cos(a)*v*dt;y+=(vy-f*9)*dt;m.position.y=Math.max(.15,y)+gY(m.position.x,m.position.z)},()=>scene.remove(m))}
  for(let h=0;h<L;h++)setTimeout(()=>{const m=add(new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),new THREE.MeshBasicMaterial({color:0xa3161a})),P.x,1.9+(P.gy||0),P.z);fx(.6,f=>{m.position.set(P.x,1.9+(P.gy||0)+f*1.2,P.z);m.scale.setScalar(1-f*.5)},()=>scene.remove(m))},h*180);
  toast(SPN.blue[L-1],'+'+L+(L>1?' hearts':' heart'))}
function cast(c,L){sync();
  if(c==='red'){const tg=toughest(21);if(!tg)return false;
    if(L===1){const a=Math.atan2(tg.x-P.x,tg.z-P.z);burstC(P.x,1.2,P.z,'red',6,.7);homer('red',P.x,1.2,P.z,tg,{spike:1,geo:spikeGeo,sc:[1.3,1.3,1.3],sp:38,d:5,vx:Math.sin(a)*38,vz:Math.cos(a)*38,turn:10})}
    else{const big=L===3,m=add(new THREE.Mesh(new THREE.SphereGeometry(big?1.1:.6,14,10),colMat.red),tg.x,big?34:26,tg.z);add(new THREE.Mesh(new THREE.SphereGeometry(big?1.9:1,14,10),new THREE.MeshBasicMaterial({color:0xffb08a,transparent:true,opacity:.45,depthWrite:false})),0,0,0,m);
      // reticle locked on the target: shrinking ring, four ticks, a growing shadow
      const ret=add(new THREE.Group(),tg.x,.2,tg.z),rr=big?2.6:1.8;add(new THREE.Mesh(new THREE.RingGeometry(rr*.92,rr,48),new THREE.MeshBasicMaterial({color:0xd93a2b,transparent:true,depthWrite:false,side:THREE.DoubleSide})),0,0,0,ret).rotation.x=-Math.PI/2;
      for(let k=0;k<4;k++){const t=add(box(.12,.04,.7,colMat.red),Math.sin(k*1.5708)*rr*1.15,0,Math.cos(k*1.5708)*rr*1.15,ret);t.rotation.y=k*1.5708}
      const shd=add(new THREE.Mesh(new THREE.CircleGeometry(1,32),new THREE.MeshBasicMaterial({color:INK,transparent:true,opacity:0,depthWrite:false})),tg.x,.16,tg.z);shd.rotation.x=-Math.PI/2;
      fallers.push({m,ret,shd,tgt:tg,x:tg.x,z:tg.z,y:m.position.y,dur:big?1:.8,t:0,d:big?25:10,splash:big?4:0,r:big?3.6:1.4,big})}}
  if(c==='yellow'){
    if(L===1){const tg=nearestN(1,P,23)[0];if(!tg)return false;zap([heroPt(),ePt(tg)],{w:.3});damage(tg,3,'yellow');hitFlash(tg)}
    if(L===2){const first=nearestN(1,P,23)[0];if(!first)return false;const hit=[first];let cur=first;
      for(let i=1;i<5;i++){const nx=nearestN(1,cur,11,new Set(hit))[0];if(!nx)break;hit.push(nx);cur=nx}
      zap([heroPt(),...hit.map(ePt)],{w:.28});for(let i=0;i<hit.length;i++)for(let j=i+2;j<hit.length;j++)if(Math.hypot(hit[i].x-hit[j].x,hit[i].z-hit[j].z)<12)zap([ePt(hit[i]),ePt(hit[j])],{w:.14,dur:.38});
      hit.forEach(e=>{damage(e,1.6,'yellow');hitFlash(e)})}
    if(L===3){const tg=nearestN(1,P,23)[0];if(!tg)return false;storm(tg.x,tg.z)}}
  if(c==='blue'){heal(L);mendWave(L)}
  return true}
function update(dt){sync();
  for(let i=homers.length-1;i>=0;i--){const h=homers[i];h.life-=dt;if(h.tgt&&(h.tgt.dead||h.tgt.hidden))h.tgt=null;if(!h.tgt&&h.splash)h.tgt=nearestN(1,h,10)[0]||null;
    if(h.tgt){const dx=h.tgt.x-h.x,dz=h.tgt.z-h.z,l=Math.hypot(dx,dz)||1,k=Math.min(1,dt*h.turn);h.vx+=(dx/l*h.sp-h.vx)*k;h.vz+=(dz/l*h.sp-h.vz)*k}
    h.x+=h.vx*dt;h.z+=h.vz*dt;h.m.position.set(h.x,h.y+gY(h.x,h.z),h.z);h.m.rotation.y=Math.atan2(h.vx,h.vz);if(h.trail&&Math.random()<dt*30)burstC(h.x,h.y,h.z,'black',1,.5);
    let boom=h.life<=0;for(const e of enemies)if(inSight(e)&&Math.hypot(e.x-h.x,e.z-h.z)<e.r+.35){boom=true;if(!h.splash&&!h.spike)damage(e,h.d,'red');break}
    if(h.spike&&Math.random()<dt*60){const d=add(new THREE.Mesh(dotG,colMat.red),h.x,h.y,h.z);d.scale.set(.07,.07,.3);d.rotation.y=Math.atan2(h.vx,h.vz);fx(.25,f=>{d.scale.setScalar(.07*(1-f))},()=>scene.remove(d))}
    if(boom&&h.spike){const e=enemies.find(e=>inSight(e)&&Math.hypot(e.x-h.x,e.z-h.z)<e.r+.35);if(e)spikeHit(h,e);scene.remove(h.m);homers.splice(i,1);continue}
    if(boom){if(h.splash){area(h.x,h.z,h.splash,h.d,'red');ring(h.x,h.z,h.splash,EL.black,.4);burstC(h.x,1,h.z,'black',14)}else burstC(h.x,1,h.z,h.col,10);scene.remove(h.m);homers.splice(i,1)}}
  for(let i=fallers.length-1;i>=0;i--){const f=fallers[i];f.t+=dt;if(f.tgt&&!f.tgt.dead){f.x+=(f.tgt.x-f.x)*Math.min(1,dt*6);f.z+=(f.tgt.z-f.z)*Math.min(1,dt*6)}const q=Math.min(1,f.t/f.dur);
    const fg=gY(f.x,f.z);f.m.position.set(f.x+(1-q)*6,f.y*(1-q*q)+fg,f.z-(1-q)*4);if(Math.random()<dt*50)burstC(f.m.position.x+R(-.3,.3),f.y*(1-q*q)+.6,f.m.position.z+R(-.3,.3),'red',1,f.big?1.2:.8);
    f.ret.position.set(f.x,.2+fg,f.z);f.ret.scale.setScalar(1.6-q*.7);f.ret.rotation.y=q*3;f.shd.position.set(f.x,.16+fg,f.z);f.shd.scale.setScalar(.3+q*(f.big?2:1.2));f.shd.material.opacity=q*.5;
    if(q>=1){const tg=f.tgt&&!f.tgt.dead?f.tgt:null;if(tg)damage(tg,f.d,'red');if(f.splash)for(const e of enemies)if(e!==tg&&inSight(e)&&Math.hypot(e.x-f.x,e.z-f.z)<f.r+e.r)damage(e,f.splash,'red');
      hitStop(f.big?.12:.08);shake(f.big?.9:.5);ring(f.x,f.z,f.r*1.6,EL.red,.5);ring(f.x,f.z,f.r,'#f2c14e',.35);ring(f.x,f.z,f.r*.5,'#141210',.3,.4);
      burstC(f.x,.6,f.z,'red',f.big?50:26,f.big?1.8:1.2);burstC(f.x,.6,f.z,'black',f.big?24:12,1.2);
      if(f.big)poisonPool(f.x,f.z);scene.remove(f.m,f.ret,f.shd);fallers.splice(i,1)}}
  for(let i=FX.length-1;i>=0;i--){const e=FX[i];e.t+=dt;const f=Math.min(1,e.t/e.dur);e.upd(f,dt);if(f>=1){e.end&&e.end();FX.splice(i,1)}}
  for(let i=bits.length-1;i>=0;i--){const p=bits[i],m=p.m;p.life-=dt;if(!p.land){p.vy-=22*dt;m.position.x+=p.vx*dt;m.position.y+=p.vy*dt;m.position.z+=p.vz*dt;if(m.position.y<=p.gy+.2){p.land=1;m.position.y=p.gy+.2;m.scale.set(p.s*1.6,.01,p.s*1.6)}}
    if(p.life<=0){scene.remove(m);bits.splice(i,1)}else if(p.land&&p.life<.3)m.scale.multiplyScalar(.9)}}
return{cast,update,SPN,SPCD,EL,zap,heroPt,ePt}};
