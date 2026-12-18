/* Quillshire four-legged rig, shared by every page (game, lobby, book).
   One gait engine for every quadruped: planted feet (a foot never slides while it bears weight),
   walk -> trot -> gallop as speed builds, momentum in the body, a spine that flexes in the gallop,
   a lean into turns, and a head and tail that follow a beat behind.
   QUAD.make(kind, M)  kind: 'wolf' | 'pup' | 'ram'   M: {ink, rim, paper, hatch, out}  -> q (q.root faces +z, feet on y=0)
   QUAD.drive(q, s, dt) s: {v speed, turn yaw rate, crouch 0-1, air 0-1, sit 0-1, headDown 0-1, look yaw, jaw 0-1, paw 0-1, sweep -1..1, t time} */
(function(){
const TAU=Math.PI*2,cl=(x,a,b)=>x<a?a:x>b?b:x,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)},lerp=(a,b,t)=>a+(b-a)*t,
  damp=(c,t,k,dt)=>c+(t-c)*(1-Math.exp(-k*dt));
let G=null;const geo=()=>G||(G={s:new THREE.SphereGeometry(1,12,9),c:new THREE.ConeGeometry(1,1,5)});
const ZA=new THREE.Vector3(0,0,1),YA=new THREE.Vector3(0,1,0),V=()=>new THREE.Vector3();
const _t=V(),_h=V(),_k=V(),_f=V(),_c=V(),_d=V(),_p=V();
// leg phase offsets (FL, FR, BL, BR) for each gait, and how long each foot bears weight
const WALK=[.25,.75,0,.5],TROT=[0,.5,.5,0],GALLOP=[.5,.6,0,.1];
const SPEC={
 wolf:{hipY:.92,shY:.98,fz:.42,bz:-.45,lx:.15,l1:.46,l2:.48,lr:.085,cad:[1.1,.36,3.3],smax:1.05,gal:[4.6,6.8],walk:[1.1,2.3],lift:.26,bob:.045,flex:.11,turnBead:.09},
 pup:{hipY:.62,shY:.66,fz:.28,bz:-.3,lx:.11,l1:.32,l2:.33,lr:.06,cad:[1.4,.5,4],smax:.7,gal:[4,6],walk:[.9,1.8],lift:.18,bob:.035,flex:.07,turnBead:.06},
 ram:{hipY:.62,shY:.64,fz:.5,bz:-.46,lx:.24,l1:.31,l2:.31,lr:.09,cad:[.95,.3,2.9],smax:.8,gal:[6,8.5],walk:[.8,1.7],lift:.16,bob:.06,flex:.04,turnBead:0}};
function bead(par,M,mat,rim=1.1){const m=new THREE.Mesh(geo().s,mat||M.ink);if(rim&&M.rim){const r=new THREE.Mesh(geo().s,M.rim);r.scale.setScalar(rim);m.add(r)}par.add(m);return m}
function make(kind,M){const S=SPEC[kind],root=new THREE.Group(),q={kind,S,root,M,ph:0,vs:0,tn:0,lean:0,g:0,w:1,sk:0,cr:0,air:0,hd:0,sw:0,t:0,
  legs:['FL','FR','BL','BR'].map((n,i)=>({n,front:i<2,sx:i%2?-1:1,beads:[],paw:null}))};
 const N=6;for(const L of q.legs){for(let i=0;i<N;i++)L.beads.push(bead(root,M));L.paw=bead(root,M)}
 if(kind==='ram')buildRam(q);else buildWolf(q,kind==='pup');
 return q}
function buildWolf(q,pup){const {root,M}=q;
 q.spine=[0,1,2,3,4,5].map(()=>bead(root,M));q.spR=pup?[.17,.18,.18,.19,.2,.21]:[.26,.27,.28,.29,.31,.33];
 q.neck=[0,1,2].map(()=>bead(root,M));
 const hd=new THREE.Group();root.add(hd);q.head=hd;const k=pup?.68:1,b=(x,y,z,sx,sy,sz,mat,rim)=>{const m=bead(hd,M,mat,rim);m.position.set(x*k,y*k,z*k);m.scale.set(sx*k,sy*k,sz*k);return m};
 b(0,0,0,.22,.2,.25);b(0,-.05,.27,.12,.1,.24);b(0,-.01,.5,.06,.05,.05,null,0);
 for(const s of[-1,1]){const ear=new THREE.Mesh(geo().c,M.ink);ear.scale.set(.08*k,.3*k,.08*k);ear.position.set(s*.12*k,.22*k,-.05*k);ear.rotation.set(-.35,0,s*-.3);hd.add(ear);(q.ears=q.ears||[]).push(ear);
   const ey=b(s*.11,.06,.18,.05,.028,.03,M.paper,0);ey.rotation.z=s*.3}
 q.jaw=new THREE.Group();q.jaw.position.set(0,-.12*k,.18*k);hd.add(q.jaw);const jw=new THREE.Mesh(geo().s,M.ink);jw.scale.set(.1*k,.04*k,.2*k);jw.position.z=.13*k;q.jaw.add(jw);
 for(let i=0;i<3;i++){const tth=new THREE.Mesh(geo().c,M.paper);tth.scale.set(.018*k,.06*k,.018*k);tth.position.set((i-1)*.04*k,.04*k,.26*k);q.jaw.add(tth)}
 q.tail=[0,1,2,3,4,5,6].map(()=>bead(root,M));q.tr=pup?.08:.12;q.tl=pup?.1:.15;
 // a ruff of quills along the shoulders (thorns all down the back on the pup)
 q.spikes=[];const ns=pup?6:4;for(let i=0;i<ns;i++){const c=new THREE.Mesh(geo().c,M.ink);c.scale.set(pup?.05:.055,pup?.2:.2,pup?.05:.055);root.add(c);q.spikes.push(c)}}
function buildRam(q){const {root,M}=q;
 const body=new THREE.Group();root.add(body);q.body=body;
 const wg=new THREE.SphereGeometry(1,32,22);{const p=wg.attributes.position,v=V();for(let i=0;i<p.count;i++){v.set(p.getX(i),p.getY(i),p.getZ(i));const a=Math.atan2(v.x,v.z),el=Math.asin(cl(v.y,-1,1)),bump=1+.08*Math.abs(Math.sin(a*6))*Math.cos(el)+.06*Math.abs(Math.sin(el*5+a*2));v.multiplyScalar(bump);p.setXYZ(i,v.x*.56,v.y*.46,v.z*.72)}wg.computeVertexNormals()}
 body.add(new THREE.Mesh(wg,M.hatch||M.paper));const o=new THREE.Mesh(wg,M.out||M.ink);o.scale.setScalar(1.05);body.add(o);
 for(let i=0;i<18;i++){const a=Math.random()*TAU,el=-.3+Math.random()*1.3,x=Math.sin(a)*Math.cos(el)*.58,y=Math.sin(el)*.47,z=Math.cos(a)*Math.cos(el)*.74;const c=new THREE.Mesh(new THREE.TorusGeometry(.07+Math.random()*.04,.016,4,12,Math.PI*1.5),M.ink);c.position.set(x,y,z);c.lookAt(x*3,y*3,z*3);body.add(c)}
 const tl=bead(body,M,M.hatch||M.paper);tl.position.set(0,.18,-.72);tl.scale.set(.12,.13,.1);
 q.neck=[];const hd=new THREE.Group();root.add(hd);q.head=hd;
 const face=bead(hd,M);face.position.set(0,-.06,.17);face.scale.set(.17,.19,.3);face.rotation.x=.55;
 const poll=bead(hd,M,M.hatch||M.paper);poll.position.set(0,.1,-.02);poll.scale.set(.21,.14,.19);
 for(const s of[-1,1]){const ey=bead(hd,M,M.paper,0);ey.position.set(s*.13,.03,.19);ey.scale.set(.045,.03,.02);
   const ear=bead(hd,M,null,0);ear.position.set(s*.22,.02,0);ear.scale.set(.11,.035,.05);ear.rotation.z=s*-.4;
   const hn=new THREE.Group();hn.position.set(s*.15,.15,.01);hd.add(hn);const n=22;for(let k=0;k<n;k++){const f=k/(n-1),th=f*Math.PI*1.7,rr=.24*(1-f*.55),r=.085*(1-f*.72);
     const m=new THREE.Mesh(geo().s,M.ink);m.scale.setScalar(r);m.position.set(s*(.03+f*.16),Math.cos(th)*rr*.9-.03,-Math.sin(th)*rr-.03);hn.add(m);
     if(k%3===1){const ring=new THREE.Mesh(new THREE.TorusGeometry(r*.97,.007,3,12),M.paper);ring.position.copy(m.position);ring.rotation.set(th,Math.PI/2,0);hn.add(ring)}}}
 q.jaw=null;q.tail=null}
// place a chain of beads along a quadratic curve a -> c -> b, each stretched along the curve
function chain(beads,a,c,b,rad,from=0,to=1,lenK=.75){const n=beads.length,len=a.distanceTo(c)+c.distanceTo(b);
 for(let i=0;i<n;i++){const t=from+(to-from)*(n>1?i/(n-1):0),u=1-t;const m=beads[i];
  m.position.set(u*u*a.x+2*u*t*c.x+t*t*b.x,u*u*a.y+2*u*t*c.y+t*t*b.y,u*u*a.z+2*u*t*c.z+t*t*b.z);
  _d.set(2*u*(c.x-a.x)+2*t*(b.x-c.x),2*u*(c.y-a.y)+2*t*(b.y-c.y),2*u*(c.z-a.z)+2*t*(b.z-c.z));if(_d.lengthSq()<1e-8)_d.set(0,1,0);_d.normalize();
  m.quaternion.setFromUnitVectors(ZA,_d);const r=typeof rad==='function'?rad(t,i):rad;if(Array.isArray(r))m.scale.set(r[0],r[1],Math.max(r[2],len/n*lenK));else m.scale.set(r,r,Math.max(r,len/n*lenK))}}
// two-bone leg: hip -> knee -> foot, the knee bending forward (front legs) or back (hind legs, the hock)
const LK=V(),LF=V(),LC=V(),LM=V(),LD=V(),LP=V();
function leg(L,hip,foot,l1,l2,r0,kneeBias,flip=1){LD.subVectors(foot,hip);const dl=Math.min(LD.length(),l1+l2-.002);LD.normalize();
 const a=(dl*dl+l1*l1-l2*l2)/(2*dl),h=Math.sqrt(Math.max(0,l1*l1-a*a));
 // the bend lies in the leg's own fore-aft plane: perpendicular to the leg, pointing forward (front) or back (hind)
 LP.set(0,LD.z,-LD.y);if(!L.front)LP.multiplyScalar(-flip);LP.multiplyScalar(h+kneeBias);
 LK.copy(hip).addScaledVector(LD,a).add(LP);LF.copy(hip).addScaledVector(LD,dl);
 LC.copy(LK).multiplyScalar(2).sub(LM.copy(hip).add(LF).multiplyScalar(.5));
 chain(L.beads,hip,LC,LF,t=>r0*(1-t*.38),0,.94,.68);L.paw.position.copy(LF);L.paw.position.y=Math.max(LF.y,r0*.5);L.paw.quaternion.identity();L.paw.scale.set(r0*.85,r0*.55,r0*1.25);L.paw.position.z+=r0*.35}
function drive(q,s,dt){const S=q.S,t=s.t,v=Math.abs(s.v||0),k=q.kind;dt=Math.min(dt,.05);
 q.vs=damp(q.vs,v,9,dt);q.tn=damp(q.tn,cl(s.turn||0,-6,6),8,dt);q.cr=damp(q.cr,s.crouch||0,14,dt);q.air=damp(q.air,s.air||0,18,dt);q.sk=damp(q.sk,s.sit||0,4,dt);q.hd=damp(q.hd,s.headDown||0,9,dt);q.sw=damp(q.sw,s.sweep||0,16,dt);
 const ve=Math.max(q.vs,Math.abs(q.tn)*.32),wg=sm(S.gal[0],S.gal[1],ve),ww=1-sm(S.walk[0],S.walk[1],ve),wt=Math.max(0,1-wg-ww);q.g=wg;
 const D=ww*.68+wt*.5+wg*.38;let f=S.cad[0]>0?Math.min(S.cad[2],S.cad[0]*sm(0,.25,ve)+ve*S.cad[1]):0,St=f>0?ve*D/f:0;if(St>S.smax){St=S.smax;f=ve*D/St}
 q.ph=(q.ph+f*dt)%1;const ph=q.ph,go=sm(.02,.35,ve)*(1-q.sk)*(1-q.air);
 // body: bob on each footfall in the walk and trot, rock and flex in the gallop, lean into the turn, sink to crouch or sit
 const bob=-S.bob*(1-Math.cos(TAU*2*ph))*.5*(1-wg)*sm(.1,2.5,ve)+S.bob*1.3*Math.sin(TAU*ph)*wg,
   pitch=.07*Math.cos(TAU*ph)*wg+(q.hd*.12)+q.cr*.1-q.air*.12,roll=.03*Math.sin(TAU*ph)*wt,flex=S.flex*Math.sin(TAU*ph+.6)*wg;
 q.lean=damp(q.lean,cl(-q.tn*q.vs*.045,-.32,.32),6,dt);q.root.rotation.z=q.lean+roll;
 const sit=q.sk,crY=q.cr*.22*(S.hipY/.92),hipY=S.hipY+bob-crY-sit*S.hipY*.55+q.air*.08,shY=S.shY+bob-crY*.8+sit*.05+q.air*.08,
   hipZ=S.bz-flex+sit*.06,shZ=S.fz+flex*.7-sit*.08;
 const pz=(y,z,piv)=>[y-z*Math.sin(pitch),z*Math.cos(pitch)];
 const [hy,hz]=pz(hipY,hipZ),[sy,sz]=pz(shY,shZ);const bend=-q.tn*S.turnBead*sm(0,2,ve);
 // feet: each foot is planted for its share of the cycle and swings forward for the rest
 const offs=[0,1,2,3].map(i=>{const a=TAU*(WALK[i]*ww+TROT[i]*wt),b=TAU*GALLOP[i];const x=Math.cos(a)*(ww+wt)+Math.cos(b)*wg,y=Math.sin(a)*(ww+wt)+Math.sin(b)*wg;return((Math.atan2(y,x)/TAU)%1+1)%1});
 q.legs.forEach((L,i)=>{let p=(ph+offs[i])%1,fz,fy=0;
   if(p<D){fz=St*(.5-p/D)}else{const u=(p-D)/(1-D),e=u*u*(3-2*u);fz=St*(-.5+e);fy=Math.sin(Math.PI*u)*S.lift*go*(.6+.4*sm(0,4,ve))}
   const rest=L.front?S.fz:S.bz;let fx=L.sx*S.lx*1.08,fZ=rest+fz*go,fY=fy;
   // airborne (a pounce or a bound): front legs reach, hind legs trail; crouched: feet set wide and under
   fZ+=q.air*(L.front?.32:-.3);fY+=q.air*(L.front?.28:.22);
   // sitting: hind feet come forward under the hips, front legs stay straight
   if(!L.front){fZ=lerp(fZ,S.bz+.3,sit);fx=lerp(fx,L.sx*S.lx*1.4,sit)}else fZ=lerp(fZ,S.fz+.03,sit);
   // pawing the ground (ram before a charge)
   if(i===0&&s.paw){const pw=Math.max(0,Math.sin(t*14));fY+=pw*.18*s.paw;fZ+=(Math.sin(t*14-.8)*.12)*s.paw}
   _t.set(fx,fY,fZ);_h.set(L.sx*S.lx,(L.front?sy:hy)-.02,(L.front?sz:hz)-(L.front?.02:.04));_h.x+=bend*(L.front?1:-1)*.5;
   const sitBias=0;leg(L,_h,_t,S.l1,S.l2,S.lr,sitBias+(L.front?0:.02)+q.cr*.05,1-2*sit)});
 const [cy,cz]=[(hy+sy)/2,(hz+sz)/2];
 if(k==='ram'){q.body.position.set(bend*.4,cy+.12,cz);q.body.rotation.set(pitch,bend*.3,0);q.body.scale.set(1,1-.03*Math.sin(TAU*2*ph)*wt,1)}
 else{// spine: hips to chest on a curve that arches when gathered and stretches when extended
   _h.set(-bend,hy+.04,hz);_t.set(bend,sy+.08,sz);_c.set(-q.tn*S.turnBead*.6,(hy+sy)/2+.05+wg*.05*Math.sin(TAU*ph+.6)-sit*.05,(hz+sz)/2);
   chain(q.spine,_h,_c,_t,(tt,i)=>{const r=q.spR[i];return[r,r*.95,r*1.05]},0,1,.8);
   q.spikes.forEach((c,i)=>{const b=q.spine[Math.min(q.spine.length-1,(k==='pup'?0:2)+i)];const r=q.spR[Math.min(5,(k==='pup'?0:2)+i)];c.position.set(b.position.x,b.position.y+r*.95,b.position.z);c.rotation.set(-.9-sit*.6,0,0)})}
 // neck and head: the head stays level over the bob, drops low at speed or in a charge, and looks into the turn
 const sc=k==='pup'?.68:1,look=cl((s.look||0)+q.tn*.12,-1,1)+q.sw*1.1,hdDown=q.hd;
 let hy2,hz2;if(k==='ram'){hy2=sy+.3-hdDown*.32+q.cr*-.05-sit*.0+bob*-.4;hz2=sz+.42+hdDown*.14}
 else{hy2=(S.shY+.42*sc)-wg*.18*sc-q.cr*.3*sc+sit*.2*sc-bob*.5-q.air*.02;hz2=sz+.48*sc+wg*.12*sc+q.cr*.06-sit*.12}
 q.head.position.set(Math.sin(look)*.12+bend*1.2,hy2,hz2);q.head.rotation.set(wg*.2+q.cr*.25+hdDown*.75-sit*.18-q.air*.25+Math.sin(TAU*2*ph)*.02*wt,look+(k!=='ram'&&sit>.5?Math.sin(t*.7)*.3*sit:0),-look*.15);
 if(q.neck.length){_h.set(bend,sy+.06*sc,sz+.04);_t.copy(q.head.position).add(_f.set(0,-.06*sc,-.12*sc));_c.set((_h.x+_t.x)/2,_t.y-.02,_h.z+.05);chain(q.neck,_h,_c,_t,.2*sc,.15,.85,.9)}
 if(q.jaw)q.jaw.rotation.x=cl(s.jaw||0,0,1)*.55+q.cr*.2;
 if(q.ears)q.ears.forEach((e,i)=>{e.rotation.x=-.35-wg*.5-q.air*.3+(Math.sin(t*.9+i*2)>.97?.4:0)});
 // tail: lifts and streams at a run, hangs and sways at rest, swings out against the turn, curls on the ground when sitting
 if(q.tail){let x=-bend*1.2,y=hy+.06,z=hz-.08;const base=lerp(-.95,-.15,sm(0,6,ve))+q.cr*-.3+q.air*.4,wagA=(.12+.1*wt)*(1-sit*.4),wf=sit>.5?8:lerp(2.2,5,sm(0,3,ve));
   q.tail.forEach((m,i)=>{const u=(i+1)/q.tail.length,pit=lerp(base,base*.4+.1,u)*(1-sit)+sit*(-1.25+u*1.0),yaw=q.tn*.18*u+Math.sin(t*wf-i*.55)*wagA*u+sit*u*.9;
     x+=Math.sin(yaw)*q.tl*Math.cos(pit);z+=-Math.cos(yaw)*q.tl*Math.cos(pit);y+=Math.sin(pit)*q.tl;if(y<q.tr*.6)y=q.tr*.6;
     m.position.set(x,y,z);const r=q.tr*(1-u*.55);m.scale.set(r,r,r*1.4);m.rotation.set(-pit,yaw,0)})}
 // breathing at rest
 if(k!=='ram'){const br=1+Math.sin(t*2.6)*.025*(1-sm(0,1,ve));q.spine.forEach((b,i)=>{if(i>1&&i<5){b.scale.x*=br;b.scale.y*=br}})}}
window.QUAD={make,drive,SPEC}})();
