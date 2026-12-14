// Quillshire 3D: little blots of ink that drip from the hero's hem while walking, and dry on the ground.
// QSInkSteps({scene,heroBody,inkMat}) returns tick(dt,moving,groundY).
window.QSInkSteps=function(o){const THREE=window.THREE,{scene,heroBody}=o,inkMat=o.inkMat||new THREE.MeshBasicMaterial({color:0x141210}),G=new THREE.SphereGeometry(1,8,6),R=(a,b)=>a+Math.random()*(b-a),v=new THREE.Vector3(),drips=[];let next=0;
  return function tick(dt,moving,gY){dt=Math.min(dt,.05);gY=gY||(()=>0);next-=dt;
    if(moving&&next<=0&&heroBody.parent&&heroBody.parent.visible!==false){next=R(.12,.24);heroBody.updateMatrixWorld(true);heroBody.localToWorld(v.set(R(-.38,.38),.14,R(-.45,-.1)));const m=new THREE.Mesh(G,inkMat);m.position.copy(v);m.scale.setScalar(R(.035,.06));scene.add(m);drips.push({m,vy:0,land:0,l:1.7})}
    for(let i=drips.length-1;i>=0;i--){const d=drips[i],m=d.m;d.l-=dt;if(!d.land){d.vy-=14*dt;m.position.y+=d.vy*dt;const gy=gY(m.position.x,m.position.z)+.03;if(m.position.y<=gy){m.position.y=gy;d.land=1;const s=m.scale.x;m.scale.set(s*1.9,s*.15,s*1.9)}}
      if(d.l<.45)m.scale.multiplyScalar(.93);if(d.l<=0){scene.remove(m);drips.splice(i,1)}}}};
