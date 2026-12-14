// Quillshire 3D: the hero's flourishes, shared by every 3D page.
// QSHeroDeck({scene,heroBody,drapeG,inkMat,paperMat}) is called right after the drape is built (before its
// shape is copied as the robe's base) and returns tick(dt,moving,time,groundY) to call after robeTick each frame.
// It adds: a tattered hem, a hood tip that flops back as you run, the ancestral quill slung across the back,
// a long ink scarf that streams behind on a chain, and drips of ink that fall from the hem as you go.
window.QSHeroDeck=function(o){
  const THREE=window.THREE,{scene,heroBody,drapeG}=o,INK=0x141210,PAPER=0xf3eee2;
  const inkMat=o.inkMat||new THREE.MeshBasicMaterial({color:INK}),paperMat=o.paperMat||new THREE.MeshBasicMaterial({color:PAPER});
  const inkDS=new THREE.MeshBasicMaterial({color:INK,side:THREE.DoubleSide}),R=(a,b)=>a+Math.random()*(b-a);
  // 1. a ragged hem: the bottom edge of the robe dips into points
  {const p=drapeG.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y<.02||y>.2)continue;const x=p.getX(i),z=p.getZ(i),a=Math.atan2(x,z),k=1-(y-.02)/.18,t=(Math.sin(a*7)>.2?-.13:.02)+Math.sin(a*13)*.025;p.setY(i,y+t*k)}p.needsUpdate=true}
  const base=Float32Array.from(drapeG.attributes.position.array);
  // 2. the ancestral quill, slung across the back like a blade
  const quill=new THREE.Group();quill.position.set(-.05,.98,-.3);quill.rotation.set(-.2,0,-.62);heroBody.add(quill);
  {const sh=new THREE.Mesh(new THREE.CylinderGeometry(.022,.03,1.45,6),inkMat);quill.add(sh);
    const nib=new THREE.Mesh(new THREE.ConeGeometry(.045,.22,6),inkMat);nib.position.y=-.83;nib.rotation.x=Math.PI;quill.add(nib);
    const s=new THREE.Shape();s.moveTo(0,0);s.quadraticCurveTo(.2,.18,.15,.62);s.quadraticCurveTo(.06,.88,0,1);s.quadraticCurveTo(-.08,.7,-.1,.4);s.quadraticCurveTo(-.08,.12,0,0);
    const vg=new THREE.ShapeGeometry(s,10);const vane=new THREE.Mesh(vg,new THREE.MeshBasicMaterial({color:PAPER,side:THREE.DoubleSide}));vane.position.y=.2;quill.add(vane);
    const rim=new THREE.Mesh(vg,new THREE.MeshBasicMaterial({color:INK,side:THREE.DoubleSide}));rim.position.set(0,.2,-.004);rim.scale.set(1.18,1.04,1);quill.add(rim);
    const bl=[];bl.push(0,.2,.003,0,1.2,.003);for(let i=1;i<8;i++){const y=.2+i*.12,w=.13*Math.sin(i/8*Math.PI)+.02;bl.push(0,y-.06,.003,w,y+.03,.003,0,y-.06,.003,-w*.7,y+.01,.003)}
    const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(bl,3));quill.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:INK})));
    const strap=new THREE.Mesh(new THREE.TorusGeometry(.4,.025,4,28,Math.PI*1.1),inkMat);strap.position.set(.02,1.02,.02);strap.rotation.set(Math.PI/2-.25,0,.6);heroBody.add(strap)}
  // 3. a long ink scarf: a chain that streams out behind, drawn as a ribbon
  const N=10,SEG=.17,pts=[],prev=[];for(let i=0;i<N;i++){pts.push(new THREE.Vector3());prev.push(new THREE.Vector3())}
  const rg=new THREE.BufferGeometry(),rp=new Float32Array(N*2*3),idx=[];for(let i=0;i<N-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}rg.setAttribute('position',new THREE.BufferAttribute(rp,3));rg.setIndex(idx);
  const scarf=new THREE.Mesh(rg,inkDS);scarf.frustumCulled=false;scene.add(scarf);
  const tipG=new THREE.Group();scene.add(tipG);for(let i=0;i<3;i++){const f=new THREE.Mesh(new THREE.ConeGeometry(.035,.2,4),inkMat);f.position.set((i-1)*.05,-.08,0);f.rotation.x=Math.PI;tipG.add(f)}
  const wrap=new THREE.Mesh(new THREE.TorusGeometry(.24,.06,6,24),inkMat);wrap.position.set(0,1.1,0);wrap.rotation.x=Math.PI/2-.12;wrap.scale.set(1,1.05,1);heroBody.add(wrap);
  const anchor=new THREE.Vector3(),tmp=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),side=new THREE.Vector3(),back=new THREE.Vector3();let init=false,lastA=new THREE.Vector3();
  // 4. ink that drips from the hem as you go
  const drips=[];let dripT=0;
  let tipV=0,tip=0;
  function tick(dt,moving,t,gY){dt=Math.min(dt,.05);gY=gY||(()=>0);heroBody.updateMatrixWorld(true);
    // hood: the tip lags and flops back when running, settles when still
    tipV+=((moving?1:0)-tip)*60*dt;tipV*=Math.exp(-7*dt);tip+=tipV*dt;
    {const p=drapeG.attributes.position;for(let i=0;i<p.count;i++){const y=base[i*3+1];if(y<1.45)continue;const k=Math.pow((y-1.45)/.41,2);p.setZ(i,p.getZ(i)-k*(.05+.1*tip)+Math.sin(t*9)*.01*k*tip);p.setY(i,p.getY(i)-k*.03*tip)}p.needsUpdate=true}
    quill.rotation.z=-.62+Math.sin(t*11)*.03*(moving?1:0);
    // scarf
    heroBody.localToWorld(anchor.set(.12,1.1,-.18));if(!init){for(let i=0;i<N;i++){pts[i].copy(anchor).y-=i*SEG;prev[i].copy(pts[i])}lastA.copy(anchor);init=true}
    const jump=anchor.distanceTo(lastA);if(jump>3){for(let i=0;i<N;i++){pts[i].copy(anchor).y-=i*SEG;prev[i].copy(pts[i])}}lastA.copy(anchor);
    pts[0].copy(anchor);prev[0].copy(anchor);heroBody.localToWorld(back.set(0,0,-1)).sub(heroBody.localToWorld(tmp.set(0,0,0)));back.y=0;back.normalize();
    for(let i=1;i<N;i++){const p=pts[i],q=prev[i];tmp.copy(p).sub(q).multiplyScalar(.93);q.copy(p);p.add(tmp);p.y-=9*dt*dt;p.addScaledVector(back,(moving?.012:.002)*Math.min(1,i/3));
      p.x+=Math.sin(t*3.1+i*.7)*.0035*i;p.z+=Math.cos(t*2.7+i*.9)*.0035*i;const gy=gY(p.x,p.z)+.05;if(p.y<gy)p.y=gy}
    for(let it=0;it<3;it++)for(let i=1;i<N;i++){const a=pts[i-1],b=pts[i];tmp.copy(b).sub(a);const d=tmp.length()||1e-5;b.copy(a).addScaledVector(tmp,SEG/d)}
    for(let i=0;i<N;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(N-1,i+1)];tmp.copy(b).sub(a).normalize();side.crossVectors(tmp,up);if(side.lengthSq()<1e-4)side.set(1,0,0);side.normalize();const w=(.075-i*.004)*(i===0?.6:1);
      rp[i*6]=pts[i].x+side.x*w;rp[i*6+1]=pts[i].y+side.y*w+.02;rp[i*6+2]=pts[i].z+side.z*w;rp[i*6+3]=pts[i].x-side.x*w;rp[i*6+4]=pts[i].y-side.y*w-.02;rp[i*6+5]=pts[i].z-side.z*w}
    rg.attributes.position.needsUpdate=true;tipG.position.copy(pts[N-1]);tipG.lookAt(pts[N-2]);tipG.rotateX(Math.PI/2);
    scarf.visible=tipG.visible=heroBody.parent&&heroBody.parent.visible!==false;
    // drips
    dripT-=dt;if(moving&&dripT<=0&&scarf.visible){dripT=R(.12,.25);heroBody.localToWorld(tmp.set(R(-.4,.4),.12,R(-.5,-.2)));const m=new THREE.Mesh(new THREE.SphereGeometry(1,8,6),inkMat);m.position.copy(tmp);m.scale.setScalar(R(.035,.06));scene.add(m);drips.push({m,vy:0,land:0,l:1.6})}
    for(let i=drips.length-1;i>=0;i--){const d=drips[i],m=d.m;d.l-=dt;if(!d.land){d.vy-=14*dt;m.position.y+=d.vy*dt;const gy=gY(m.position.x,m.position.z)+.03;if(m.position.y<=gy){m.position.y=gy;d.land=1;const s=m.scale.x;m.scale.set(s*1.8,s*.15,s*1.8)}}
      if(d.l<.4)m.scale.multiplyScalar(.93);if(d.l<=0){scene.remove(m);drips.splice(i,1)}}}
  return{tick,quill,scarf}};
