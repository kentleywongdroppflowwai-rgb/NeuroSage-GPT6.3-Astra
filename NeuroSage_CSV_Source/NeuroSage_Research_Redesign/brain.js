// Template geometry only. Display coordinates never enter the EEG processor.
(function atlas(){
 const host=$('scene');
 const xy=[[-.32,.88],[.32,.88],[-.81,.52],[-.43,.48],[0,.51],[.43,.48],[.81,.52],[-.99,0],[-.51,0],[0,0],[.51,0],[.99,0],[-.81,-.52],[-.43,-.48],[0,-.51],[.43,-.48],[.81,-.52],[-.32,-.88],[.32,-.88]];
 const fallback=()=>{
   host.replaceChildren();
   const msg=document.createElement('p');
   msg.textContent='Top view · front above · 3D requires WebGL';
   msg.style='margin:16px;text-align:center';
   host.append(msg);
   $('tools').hidden=true;$('tools').style.display='none';
   document.querySelector('.hud').hidden=true;
   document.querySelector('.legend span:last-child').hidden=true;
   const buttons=sites.map((s,i)=>{
     const b=document.createElement('button');b.textContent=s;
     b.style='position:absolute;padding:4px;min-width:40px;left:calc('+(50+xy[i][0]*40)+'% - 20px);top:calc('+(50-xy[i][1]*33)+'% - 22px)';
     b.onclick=()=>choose(s);b.onmouseenter=()=>inspect(s);b.onmouseleave=()=>inspect(selected);
     host.append(b);return b;
   });
   highlight=s=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',sites[i]===s));
   highlight(selected);
 };
 if(!window.THREE)return fallback();
 const T=window.THREE;
 let renderer;
 try{renderer=new T.WebGLRenderer({alpha:true,antialias:true});}catch(e){return fallback();}
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 const scene=new T.Scene(),root=new T.Group(),camera=new T.OrthographicCamera(-120,120,120,-120,1,900);
 scene.add(root);camera.position.z=400;
 const light=new T.DirectionalLight(0xcceeff,2.4);
 light.position.set(-.45,1,1);scene.add(light,new T.HemisphereLight(0xb3edff,0x547296,1.35));
 const rim=new T.DirectionalLight(0x47ebff,2);rim.position.set(1,-1,-.2);scene.add(rim);
 const surfaces=[];
 for(const [vertices,indices] of surface){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(vertices.flatMap(([x,y,z])=>[x,y+18,z-13]),3));
   g.setIndex(indices);g.computeVertexNormals();
   const color=new T.BufferAttribute(new Float32Array(vertices.length*3),3);
   g.setAttribute('color',color);
   const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.69,side:T.DoubleSide}));
   root.add(m);surfaces.push(m);
   root.add(new T.Mesh(g,new T.MeshBasicMaterial({wireframe:true,color:0x87e6ff,transparent:true,opacity:.065})));
 }
 const nodes=xy.map(([x,y],i)=>{
   const s=sites[i],r=report?.sites[s];
   const quality=r?Math.max(0,Math.min(1,r[0]))/(1+r[2]-r[1]):0;
   const position=new T.Vector3(x*83,y*101,Math.sqrt(Math.max(0,1-x*x-y*y))*88);
   const marker=new T.Group();marker.position.copy(position);root.add(marker);
   const color=i===0?0x64ffdf:0xffcf76;
   const shape=new T.Mesh(i===0?new T.CircleGeometry(4.4,32):new T.RingGeometry(3.1,4.9,4),
     new T.MeshBasicMaterial({color,depthTest:false,transparent:true,opacity:i===0?1:r ? .64+.36*quality:.75}));
   marker.add(shape);shape.renderOrder=4;
   const glow=new T.Mesh(new T.CircleGeometry(7+quality*5,32),new T.MeshBasicMaterial({color,transparent:true,opacity:i===0?.26:.04+.42*quality,depthTest:false}));
   glow.renderOrder=3;marker.add(glow);
   const hit=new T.Mesh(new T.SphereGeometry(6.5),new T.MeshBasicMaterial({visible:false}));
   hit.name=s;marker.add(hit);
   return {marker,hit,glow,shape};
 });
 const target=new T.Mesh(new T.RingGeometry(7,7.7,48),new T.MeshBasicMaterial({color:0xffffff,depthTest:false,transparent:true}));
 target.renderOrder=5;root.add(target);
 let yaw=-.22,pitch=.32,zoom=1,drag=null,hover=null;
 function draw(){
   root.rotation.set(pitch,yaw,0,'YXZ');
   const inv=root.quaternion.clone().invert();
   target.quaternion.copy(inv);
   for(const {marker} of nodes){
     marker.quaternion.copy(inv);
     marker.visible=marker.position.clone().applyQuaternion(root.quaternion).z>=-6;
   }
   target.visible=target.position.clone().applyQuaternion(root.quaternion).z>=-6;
   camera.zoom=zoom;camera.updateProjectionMatrix();renderer.render(scene,camera);
 }
 highlight=s=>{
   const node=nodes[sites.indexOf(s)];
   target.position.copy(node.marker.position);
   const direction=target.position.clone().normalize();
   const base=new T.Color(0x376680),hot=new T.Color(s==='Fp1'?0x51e7ca:0xffb459);
   const v=new T.Vector3(),c=new T.Color();
   for(const m of surfaces){
     const {position,color}=m.geometry.attributes;
     for(let i=0;i<position.count;i++){
       const d=v.fromBufferAttribute(position,i).normalize().dot(direction);
       c.copy(base).lerp(hot,T.MathUtils.smoothstep(d,.90,.995));
       color.setXYZ(i,c.r,c.g,c.b);
     }
     color.needsUpdate=true;
   }
   draw();
 };
 function resize(){
   const w=host.clientWidth,h=host.clientHeight;
   if(!w||!h)return;
   const scale=Math.max(245/h,210/w);
   camera.left=-w*scale/2;camera.right=-camera.left;camera.top=h*scale/2;camera.bottom=-camera.top;
   renderer.setSize(w,h);draw();
 }
 const ray=new T.Raycaster();
 function pick(e){
   const b=host.getBoundingClientRect();
   ray.setFromCamera(new T.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height),camera);
   return ray.intersectObjects(nodes.filter(n=>n.marker.visible).map(n=>n.hit),false)[0]?.object.name;
 }
 function scale(f){zoom=T.MathUtils.clamp(zoom*f,.65,2.7);draw();}
 $('plus').onclick=()=>scale(1.15);$('minus').onclick=()=>scale(1/1.15);
 $('home').onclick=()=>{yaw=-.22;pitch=.32;zoom=1;choose('Fp1');};
 host.onwheel=e=>{if(document.activeElement===host){e.preventDefault();scale(Math.exp(-e.deltaY*.001));}};
 host.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))return;
   e.preventDefault();
   if(e.key.startsWith('Arrow')){
     yaw+=({ArrowLeft:-.18,ArrowRight:.18}[e.key]||0);
     pitch+=({ArrowUp:-.18,ArrowDown:.18}[e.key]||0);draw();
   }else scale(e.key==='-'?1/1.15:1.15);
 };
 host.onpointerdown=e=>{host.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch];};
 host.onpointermove=e=>{
   if(drag){yaw=drag[2]+(e.clientX-drag[0])*.009;pitch=drag[3]+(e.clientY-drag[1])*.009;draw();return;}
   const s=pick(e);
   if(s!==hover){hover=s;inspect(s||selected);}
 };
 host.onpointerup=e=>{
   if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){const s=pick(e);if(s)choose(s);}
   drag=null;
 };
 host.onpointercancel=()=>drag=null;
 host.onpointerleave=()=>{hover=null;inspect(selected);};
 const observer=new ResizeObserver(resize);observer.observe(host);
 renderer.domElement.addEventListener('webglcontextlost',()=>{observer.disconnect();host.onpointermove=host.onpointerdown=host.onpointerup=null;fallback();});
 host.replaceChildren(renderer.domElement);resize();highlight(selected);
})();
