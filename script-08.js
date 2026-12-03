

/* Starship Next Gen: standalone WebGL perspective renderer. Geometry shares the authoritative 2D simulation. */
(function(global){'use strict';
const TAU=Math.PI*2, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rgbCache=new Map();function rgb(c){if(Array.isArray(c))return c;if(!rgbCache.has(c)){let h=String(c||'#90a8be').replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');rgbCache.set(c,[0,2,4].map(i=>(parseInt(h.slice(i,i+2),16)||0)/255));}return rgbCache.get(c);}
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
function multiply(a,b){const out=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)out[c*4+r]+=a[k*4+r]*b[c*4+k];return out;}
function perspective(fov,aspect,n,f){const q=1/Math.tan(fov/2);return new Float32Array([q/aspect,0,0,0,0,q,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]);}
function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]);}
function lookAt(eye,target){const z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);}
function project(m,x,y,z,w,h){let a=m[3]*x+m[7]*y+m[11]*z+m[15];if(a<=0)return null;return [(m[0]*x+m[4]*y+m[8]*z+m[12])/a*w/2+w/2,h/2-(m[1]*x+m[5]*y+m[9]*z+m[13])/a*h/2];}
// Interleaved vertices: position, normal, color, UV, texture mix and emissive weight.
const sphereCache=new Map();
function sphereVerts(seg,rows){const key=seg+":"+rows;if(sphereCache.has(key))return sphereCache.get(key);const vs=[];const pt=(j,i)=>{let t=-Math.PI/2+j*Math.PI/rows,a=i*TAU/seg;return [Math.cos(t)*Math.cos(a),Math.sin(t),Math.cos(t)*Math.sin(a)];};for(let j=0;j<rows;j++)for(let i=0;i<seg;i++){let p=[pt(j,i),pt(j+1,i),pt(j+1,i+1),pt(j,i+1)];for(let k of [0,1,2,0,2,3])vs.push(...p[k]);}const out=new Float32Array(vs);sphereCache.set(key,out);return out;}
class Mesh {
 constructor(){this.a=[];this.quality=1;}
 v(p,n,c,uv=[0,0],tex=0,em=0){this.a.push(...p,...n,...c,...uv,tex,em);}
 tri(a,b,c,col,em=0,mat=0){const n=norm(cross(sub(b,a),sub(c,a))),k=rgb(col);this.v(a,n,k,[0,0],mat,em);this.v(b,n,k,[0,0],mat,em);this.v(c,n,k,[0,0],mat,em);}
 quad(a,b,c,d,col,em=0,mat=0){this.tri(a,b,c,col,em,mat);this.tri(a,c,d,col,em,mat);}
 box(x,y,z,w,h,d,col,em=0,mat=0){const a=[x-w/2,y-h/2,z-d/2],b=[x+w/2,y-h/2,z-d/2],c=[x+w/2,y-h/2,z+d/2],e=[x-w/2,y-h/2,z+d/2],A=[a[0],y+h/2,a[2]],B=[b[0],y+h/2,b[2]],C=[c[0],y+h/2,c[2]],E=[e[0],y+h/2,e[2]];this.quad(A,E,C,B,col,em,mat);this.quad(a,A,B,b,col,em,mat);this.quad(b,B,C,c,col,em,mat);this.quad(c,C,E,e,col,em,mat);this.quad(e,E,A,a,col,em,mat);this.quad(a,b,c,e,col,em,mat);}
 ell(x,y,z,rx,ry,rz,col,em=0,seg=14,rows=9,skinUV=null,material=0){const c=rgb(col),v=sphereVerts(Math.max(6,Math.round(seg*this.quality)),Math.max(4,Math.round(rows*this.quality))),q=this.a;for(let i=0;i<v.length;i+=3){const A=v[i],B=v[i+1],C=v[i+2],nx=A/rx,ny=B/ry,nz=C/rz,N=1/(Math.hypot(nx,ny,nz)||1);let u=0,t=0;if(skinUV){u=skinUV[0]+(.5+A*.455)*skinUV[2];t=skinUV[1]+(.5-B*.455)*skinUV[3];}q.push(x+A*rx,y+B*ry,z+C*rz,nx*N,ny*N,nz*N,c[0],c[1],c[2],u,t,skinUV?2:material,em);}}
 limb(a,b,rx,rz,col,em=0,seg=12,rows=8){
  const center=a.map((v,i)=>(v+b[i])*.5),dir=sub(b,a),ry=Math.max(1,Math.hypot(...dir)*.57),up=norm(dir),right=norm(cross(Math.abs(up[0])>.95?[0,0,1]:[1,0,0],up)),side=cross(up,right),color=rgb(col);
  const vs=sphereVerts(Math.max(6,Math.round(seg*this.quality)),Math.max(4,Math.round(rows*this.quality)));
  for(let i=0;i<vs.length;i+=3){const x=vs[i],y=vs[i+1],z=vs[i+2],n=norm([0,1,2].map(j=>right[j]*x/rx+up[j]*y/ry+side[j]*z/rz));this.v([0,1,2].map(j=>center[j]+right[j]*x*rx+up[j]*y*ry+side[j]*z*rz),n,color,[0,0],0,em);}
 }
 cylinder(x,y,z,r1,r2,h,col,em=0,seg=16){let bottom=y-h/2,top=y+h/2;for(let i=0;i<seg;i++){const a=i*TAU/seg,b=(i+1)*TAU/seg;let p=[x+Math.cos(a)*r1,bottom,z+Math.sin(a)*r1],q=[x+Math.cos(b)*r1,bottom,z+Math.sin(b)*r1],u=[x+Math.cos(a)*r2,top,z+Math.sin(a)*r2],v=[x+Math.cos(b)*r2,top,z+Math.sin(b)*r2];this.quad(p,u,v,q,col,em);this.tri([x,top,z],v,u,col,em);this.tri([x,bottom,z],p,q,col,em);}}
 // Hollow-looking industrial conduit with circular cross section, aligned in world space.
 pipe(a,b,r,col,seg=10,mat=5){const n=norm(sub(b,a)),u=norm(cross(Math.abs(n[1])>.95?[1,0,0]:[0,1,0],n)),v=cross(n,u);
  const pt=(p,t)=>p.map((x,i)=>x+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t)));
  for(let i=0;i<seg;i++){const t=i*TAU/seg,q=(i+1)*TAU/seg;this.quad(pt(a,t),pt(a,q),pt(b,q),pt(b,t),col,0,mat);}
 }
 roof(x,z,w,d,y,col){const c=rgb(col),n=[0,-1,0],p=[[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]];for(const i of [0,1,2,0,2,3])this.v(p[i],n,c,[0,0],6,0);}
 ring(x,y,z,r,thick,col,em=.3,seg=32){for(let i=0;i<seg;i++){let a=i*TAU/seg,b=(i+1)*TAU/seg;const p=(t,k)=>[x+Math.cos(t)*k,y,z+Math.sin(t)*k];this.quad(p(a,r-thick),p(b,r-thick),p(b,r),p(a,r),col,em);}}
 // A panel is an actual double-sided beveled prism, not a sprite.
 fin(x,y,z,dx,dy,dz,col,em=.1){let a=[x,y,z],b=[x+dx,y+dy,z+dz],c=[x+dx*.8,y+dy*.15,z+dz+9],d=[x,y-12,z+4];this.quad(a,b,c,d,col,em);this.quad(d,c,b,a,col,em);this.quad(a,[a[0],a[1],a[2]+5],[b[0],b[1],b[2]+5],b,col,em);}
 floor(x,z,w,d,col,m){const c=rgb(col),n=[0,1,0],p=[[x,0,z],[x,0,z+d],[x+w,0,z+d],[x+w,0,z]];for(const i of [0,1,2,0,2,3])this.v(p[i],n,c,[p[i][0]/m.width,p[i][2]/m.height],3,0);}
 rotateFrom(index,x,z,ang){const c=Math.cos(ang),s=Math.sin(ang),q=this.a;for(let i=index;i<q.length;i+=13){const X=q[i]-x,Z=q[i+2]-z,nX=q[i+3],nZ=q[i+5];q[i]=x+X*c+Z*s;q[i+2]=z-X*s+Z*c;q[i+3]=nX*c+nZ*s;q[i+5]=-nX*s+nZ*c;}}
 ground(w,h){const white=[1,1,1],n=[0,1,0];const ps=[[0,-2,0],[0,-2,h],[w,-2,h],[w,-2,0]],uv=[[0,0],[0,1],[1,1],[1,0]];for(let i of [0,1,2,0,2,3])this.v(ps[i],n,white,uv[i],1,0);}
}

// Premium armor meshes: separate silhouettes, beveled hard shells and articulated limbs.
// Uses the same geometry in gameplay and the offline shop studio.
const premiumArmor=id=>global.StarshipShop?.skinCatalog.find(s=>s.id===id&&s.armor3d);
function armorPlate(a,x,y,z,w,h,d,col,edge,bevel=3,em=0,dir=1){
 const b=Math.min(bevel,w*.24,h*.24),pts=[[-w/2+b,-h/2],[w/2-b,-h/2],[w/2,-h/2+b],[w/2,h/2-b],[w/2-b,h/2],[-w/2+b,h/2],[-w/2,h/2-b],[-w/2,-h/2+b]];
 const q=pts.map(([X,Y])=>[x+X,y+Y,z-dir*d*.5]),r=pts.map(([X,Y])=>[x+X*.87,y+Y*.86,z+dir*d*.5]);
 for(let i=0;i<8;i++){const j=(i+1)%8;
  if(dir>0){a.quad(q[i],q[j],r[j],r[i],edge,0,5);a.tri([x,y,z+dir*d*.5],r[i],r[j],col,em,5);a.tri([x,y,z-dir*d*.5],q[j],q[i],edge,0,5);}
  else{a.quad(q[j],q[i],r[i],r[j],edge,0,5);a.tri([x,y,z+dir*d*.5],r[j],r[i],col,em,5);a.tri([x,y,z-dir*d*.5],q[i],q[j],edge,0,5);}
 }
}
function armorModel(a,p,item,pose,time,Y,stride,liftWeight=1,armed=false){
 const x=p.x,z=p.y,bob=Y-43,c=item.color,d=item.dark,m=item.metal,e=item.light,v=item.visor,style=item.style;
 const heavy=style==='vanguard'||style==='glacier',slim=style==='ghost',diver=style==='abyss',ronin=style==='ronin',royal=style==='eclipse';
 const pulse=.38+.16*Math.sin(time*3.5),sw=heavy?23:slim?19:21;
 const plate=(X,H,Z,w,h,depth,col=c,edge=d,b=3,em=0,dir=1)=>armorPlate(a,x+X,H,z+Z,w,h,depth,col,edge,b,em,dir);
 // Reinforced under-suit, neck seal and distinct armored chest.
 a.ell(x,Y-8,z,17,13,13,d,0,12,8,null,7);
 a.ell(x,Y+3,z,slim?16:20,22,15,d,0,16,10,null,7);
 plate(0,Y+6,12,heavy?39:34,31,12,c,m,5);
 plate(0,Y-12,12,29,10,7,d,m,3);
 for(let j of [-1,1]){
  plate(j*10,Y+9,19,13,13,5,c,m,3);
  plate(j*12,Y-6,17,10,8,4,m,d,2);
  a.box(x+j*11,Y+12,z+23,6,1.8,1.5,e,.68);
  a.box(x+j*11,Y-12,z+17,5,3,3,d);
 }
 if(diver){
  a.ell(x,Y+4,z+21,8,8,3,m,0,14,8,null,5);a.ell(x,Y+4,z+24,5.5,5.5,2,'#263e4a',0,12,7,null,4);
  a.box(x+1,Y+5,z+26,1.4,6,1,e,.5);
 }else{
  plate(0,Y+2,22,12,12,5,d,m,3);
  if(royal||ronin){a.ell(x,Y+2,z+26,4.5,5.5,1.7,e,pulse,12,8);}
  else a.box(x,Y+3,z+25,7,5,1.8,e,pulse);
 }
 a.cylinder(x,Y+20,z,15.5,15.5,5,m,0,16);
 a.ell(x,Y+23,z,14,5,13,d,0,12,7,null,7);
 // Legs and arms move with the same gait as normal crew.
 for(const j of [-1,1]){
  const phi=pose.phase+(j===1?Math.PI:0),swing=Math.sin(phi)*stride,lift=Math.max(0,Math.cos(phi))*stride*.45;
  const hip=[x+j*10,Y-15,z],knee=[x+j*11,17+lift*.40,z+swing*.38+3],ankle=[x+j*12,7+lift,z+swing];
  a.limb(hip,knee,7.6,8,d);
  armorPlate(a,knee[0],knee[1]+5,knee[2]+7,heavy?19:15,18,7,c,m,3);
  a.ell(...knee,7.5,6,7.5,d,0,10,6);
  a.limb(knee,ankle,7.1,7.6,d);
  armorPlate(a,ankle[0],ankle[1]+4,ankle[2]+6,15,13,7,c,m,3);
  a.box(ankle[0],Math.max(2,ankle[1]-4),ankle[2]+4,18,4,23,d,0,7);
  a.ell(ankle[0],ankle[1]-1,ankle[2]+6,9,5,12,c,0,12,7,null,5);
  a.box(ankle[0],ankle[1]+1,ankle[2]+17,8,2,2,e,.42);
  const holding=armed&&(j===1||p.weapon==='dual'),support=armed&&j===-1&&['plasma','rail','scatter'].includes(p.weapon); const shoulder=[x+j*sw,Y+13,z],elbow=holding?[x+j*25,Y-2,z+9]:support?[x-17,Y-1,z+16]:[x+j*(sw+4),Y-1,z-j*Math.sin(pose.phase)*stride*.36],hand=holding?[x+j*24,Y-14,z+16]:support?[x+15,Y-15,z+42]:[x+j*(sw+2),Y-14,z-j*Math.sin(pose.phase)*stride*.58+4];
  a.limb(shoulder,elbow,7,8,d);
  a.ell(...shoulder,heavy?11:9,heavy?10:8,heavy?12:9,c,0,12,8,null,5);
  armorPlate(a,shoulder[0],shoulder[1]+2,shoulder[2]+7,heavy?20:16,15,8,c,m,4);
  // Tiny team-color tabs preserve the existing pilot-color identity.
  a.box(shoulder[0],shoulder[1]+5,shoulder[2]+12,6,3,2,p.color||'#69e4d2',.2);
  a.ell(...elbow,6.4,6,6.7,d,0,10,6);
  a.limb(elbow,hand,6.1,7,d);
  armorPlate(a,hand[0],hand[1]+5,hand[2]+5,13,13,7,c,m,3);
  a.ell(...hand,6.4,6.5,6.8,d,0,10,6,null,7);
  for(let k=-1;k<=1;k++)a.box(hand[0]+k*3,hand[1]+1,hand[2]+6,2,4,2,m);
  if(heavy){a.box(shoulder[0]+j*5,shoulder[1]+7,z,8,5,18,m,0,5);a.box(shoulder[0]+j*7,shoulder[1]+7,z+5,4,2,7,e,.6);}
  if(ronin){for(let k=0;k<3;k++)armorPlate(a,shoulder[0]+j*(2+k*1.1),shoulder[1]-k*5,z+7,17,7,6,c,m,2);a.fin(shoulder[0],shoulder[1]+4,z-2,j*11,14,-6,m);}
  if(style==='glacier'){a.fin(shoulder[0]+j*2,shoulder[1]+6,z-4,j*13,21,-6,e,.3);a.fin(shoulder[0],shoulder[1]+5,z-8,j*10,15,-12,m,.12);}
  if(royal){a.fin(shoulder[0],shoulder[1]+5,z-3,j*12,16,-7,m);a.box(shoulder[0],shoulder[1]+7,z+7,9,2,6,e,.35);}
 }
 // Fully modeled life-support pack, rear status lights and variant-specific hardware.
 plate(0,Y+1,-17,slim?23:33,36,13,d,m,5,0,-1);
 plate(0,Y+4,-25,slim?17:22,25,7,c,m,4,0,-1);
 for(const j of [-1,1]){
  if(diver||heavy){a.cylinder(x+j*16,Y+1,z-23,diver?7:5.5,diver?7:5.5,36,m,0,12);a.cylinder(x+j*16,Y+14,z-23,6,6,5,d,0,10);a.box(x+j*16,Y-4,z-29,6,12,2,c,0,5);}
  else {a.box(x+j*13,Y+1,z-22,6,25,8,m,0,5);a.box(x+j*13,Y-9,z-27,4,8,2,e,.68);}
  for(let k=0;k<3;k++)a.box(x+j*6,Y+2+k*4,z-30,8,1.6,2,d,0,5);
 }
 a.box(x,Y+12,z-30,10,3,2,e,.8);
 if(diver){for(const j of [-1,1]){a.pipe([x+j*16,Y+14,z-23],[x+j*21,Y+24,z-7],3,d,8,7);a.pipe([x+j*21,Y+24,z-7],[x+j*16,Y+29,z+6],3,d,8,7);}}
 if(slim){a.box(x-9,Y+24,z-20,2,15,2,m);a.ell(x-9,Y+32,z-20,2.2,2.2,2.2,e,.8,8,5);}
 // Different helmets: visor shapes, crest, faceplates and respirators are geometry.
 const H=Y+35;
 if(diver){
  a.ell(x,H,z,20,21,19,m,0,20,13,null,5);
  a.ell(x,H+1,z+11,18.5,17.8,13,d,0,18,12);
  a.ell(x,H+1,z+15,16.2,15.3,11,v,0,20,12,null,4);
  for(let k=0;k<8;k++){let ang=k*Math.PI/4;a.ell(x+Math.cos(ang)*17.8,H+1+Math.sin(ang)*17.1,z+19,1.6,1.6,1.6,m,0,8,5);}
 }else{
  a.ell(x,H,z,slim?17.5:19.7,slim?19:21,18.5,c,0,18,12,null,5);
  plate(0,H+3,13,slim?33:36,slim?19:24,12,d,m,5);
  if(slim){
   plate(0,H+5,20,31,8,6,v,d,2);
   for(let j of [-1,1])a.box(x+j*9,H+5,z+24,11,2.7,1.5,e,.85);
   plate(0,H-8,18,19,10,8,c,m,3);
  }else if(ronin||royal){
   plate(0,H+6,20,31,10,7,v,m,3);
   for(let j of [-1,1]){a.box(x+j*9,H+6,z+24,11,2.3,1.7,e,.75);plate(j*9,H-6,19,13,14,9,c,m,3);}
   plate(0,H-10,23,10,8,5,d,m,2);
   for(let j of [-1,1]){
    a.fin(x+j*8,H+17,z-1,j*(royal?13:19),royal?16:22,-4,m,.12);
    if(royal)a.cylinder(x+j*6,H+23,z,3,0,13,m,.13,6);
   }
   plate(0,H+19,8,7,14,5,m,d,2);
  }else{
   a.ell(x,H+5,z+18,16.1,8.7,7.5,v,0,18,11,null,4);
   a.box(x,H+13,z+18,24,2.1,3,m);
   plate(0,H-9,18,23,13,10,c,m,4);
   for(let j of [-1,1]){a.box(x+j*7,H-8,z+24,5,3,2,e,.48);a.box(x+j*7,H-12,z+24,5,2,2,d);}
   if(style==='glacier'){a.fin(x,H+17,z-8,0,14,-11,e,.18);plate(0,H+16,4,6,8,9,m,d,2);}
  }
 }
 for(let j of [-1,1]){
  a.ell(x+j*18,H-1,z-1,4.8,8,8,d,0,12,7);
  a.ell(x+j*21,H-1,z-1,2.8,5.3,5.3,m,0,12,7,null,5);
  a.box(x+j*23,H-1,z-1,1.4,4,3,e,.6);
 }
}
// Lightweight offline software 3D studio, shared by all shop cards. Actual model triangles,
// no image downloads, WebGL context proliferation, or per-frame rendering of hidden cards.
const studioCache=new Map();
function armorPreview(canvas,id,baseColor,back=false){
 const item=premiumArmor(id);if(!item)return false;
 const key=id+'|'+baseColor+'|'+back;
 let image=studioCache.get(key);
 if(!image){
  image=document.createElement('canvas');image.width=400;image.height=300;
  const g=image.getContext('2d');if(!g)return false;
  const W=image.width,H=image.height;
  const bg=g.createRadialGradient(200,135,18,200,150,215);
  bg.addColorStop(0,item.dark);bg.addColorStop(.72,'#111d2a');bg.addColorStop(1,'#090f18');g.fillStyle=bg;g.fillRect(0,0,W,H);
  g.strokeStyle='#8aa7bc15';g.lineWidth=1;for(let i=0;i<W;i+=32){g.beginPath();g.moveTo(i,0);g.lineTo(i,H);g.stroke();}for(let i=0;i<H;i+=32){g.beginPath();g.moveTo(0,i);g.lineTo(W,i);g.stroke();}
  const eye=back?[-155,111,-215]:[145,105,225],view=lookAt(eye,[0,52,0]),proj=multiply(perspective(31*Math.PI/180,W/H,1,1000),view);
  const shadow=project(proj,0,0,0,W,H);
  if(shadow){g.fillStyle='#02050bbd';g.beginPath();g.ellipse(shadow[0],shadow[1],76,15,0,0,TAU);g.fill();g.strokeStyle=item.light+'66';g.lineWidth=1.5;g.beginPath();g.ellipse(shadow[0],shadow[1],86,19,0,0,TAU);g.stroke();}
  const a=new Mesh();a.quality=.72;armorModel(a,{x:0,y:0,color:baseColor},item,{phase:0},.9,43,0);
  const q=a.a,faces=[],keylight=norm([-0.5,.9,.65]),rim=norm([.7,.25,-.7]);
  for(let i=0;i<q.length;i+=39){
   const P=[0,13,26].map(k=>[q[i+k],q[i+k+1],q[i+k+2]]);
   const points=P.map(p=>project(proj,...p,W,H));if(points.some(p=>!p))continue;
   const center=[0,1,2].map(k=>(P[0][k]+P[1][k]+P[2][k])/3);
   const N=norm([0,1,2].map(k=>(q[i+3+k]+q[i+16+k]+q[i+29+k])/3)),V=norm(sub(eye,center));
   if(dot(N,V)<-.02)continue;
   const depth=dot(sub(center,eye),norm(sub([0,52,0],eye))),lit=.37+.67*Math.max(0,dot(N,keylight))+.22*Math.max(0,dot(N,rim));
   const mat=q[i+11],em=q[i+12],half=norm(keylight.map((v,k)=>v+V[k])),shine=Math.pow(Math.max(0,dot(N,half)),mat===4?22:14)*(mat===4?.43:mat===5?.21:.075);
   const col=[0,1,2].map(k=>Math.round(255*clamp(q[i+6+k]*(lit+em*.6)+shine,0,1)));
   faces.push({points,depth,col});
  }
  faces.sort((a,b)=>b.depth-a.depth);
  for(const f of faces){g.fillStyle=g.strokeStyle='rgb('+f.col.join(',')+')';g.lineWidth=.65;g.beginPath();g.moveTo(...f.points[0]);g.lineTo(...f.points[1]);g.lineTo(...f.points[2]);g.closePath();g.fill();g.stroke();}
  g.fillStyle='#a6b8c7';g.font='600 10px monospace';g.fillText(back?'REAR / LIFE SUPPORT':'FRONT / ARMOR',12,18);g.fillStyle=item.light;g.fillRect(12,H-15,25,2);
  if(studioCache.size>=48)studioCache.delete(studioCache.keys().next().value);studioCache.set(key,image);
 }
 if(canvas._armorKey!==key||canvas.width!==400||canvas.height!==300){canvas.width=400;canvas.height=300;canvas.getContext('2d').drawImage(image,0,0);canvas._armorKey=key;}
 return true;
}

 // Two-pass directional shadow mapping, with filtered receiver shadows and linear-light shading.
 const VERT=`attribute vec3 aPos,aNormal,aColor;attribute vec2 aUV;attribute float aTex,aEm;
 uniform mat4 uVP,uLightVP;varying vec3 vPos,vN,vC;varying vec2 vUV;varying float vTex,vEm;varying vec4 vShadow;
 void main(){vPos=aPos;vN=aNormal;vC=aColor;vUV=aUV;vTex=aTex;vEm=aEm;vShadow=uLightVP*vec4(aPos,1.);gl_Position=uVP*vec4(aPos,1.);}`;
 const FRAG=`precision highp float;
 varying vec3 vPos,vN,vC;varying vec2 vUV;varying float vTex,vEm;varying vec4 vShadow;
 uniform sampler2D uFloor,uSkin,uShadow;uniform vec3 uEye,uAccent;uniform vec2 uPilot;uniform float uRadius,uGhost,uTime,uShadowOn,uAlarm,uShadowStep,uCameraMode,uBlackout;uniform vec4 uFixtures[8];
 float noise(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float compareDepth(vec2 uv,float depth){vec2 d=texture2D(uShadow,uv).rg;return step(depth,d.r+d.g/255.);}
 float shadow(vec3 n,vec3 l){if(uShadowOn<.5)return 1.;vec3 p=vShadow.xyz/vShadow.w*.5+.5;if(p.x<.002||p.x>.998||p.y<.002||p.y>.998||p.z<0.||p.z>1.)return 1.;float dep=p.z-max(.0009,.0025*(1.-max(dot(n,l),0.)));float sum=0.;for(int i=-1;i<=1;i++){for(int j=-1;j<=1;j++){sum+=compareDepth(p.xy+vec2(float(i),float(j))*uShadowStep,dep);}}return sum/9.;}
 void main(){
  vec3 n=normalize(vN),l=normalize(vec3(-.55,.85,.38)),v=normalize(uEye-vPos);
  bool exterior=vTex>.5&&vTex<1.5,skin=vTex>1.5&&vTex<2.5,deck=vTex>2.5&&vTex<3.5,visor=vTex>3.5&&vTex<4.5,metal=vTex>4.5&&vTex<5.5,ceiling=vTex>5.5&&vTex<6.5,grip=vTex>6.5&&vTex<7.5,hazard=vTex>7.5;
  vec3 base=exterior?texture2D(uFloor,vUV).rgb:skin?mix(vC,texture2D(uSkin,vUV).rgb,.58):vC;
  float rough=visor?.13:deck?.64:skin?.68:exterior?.95:metal?.35:ceiling?.68:grip?.92:.52;
  // Stable world-space panel coordinates; no painted map underneath the interior.
  vec2 uvWorld=abs(n.y)>.7?vPos.xz:abs(n.x)>.7?vec2(vPos.z,vPos.y):vec2(vPos.x,vPos.y);
  float grain=noise(floor(uvWorld*1.1))-.5;
  if(deck||ceiling){
    vec2 size=ceiling?vec2(128.,96.):vec2(96.,96.);
    vec2 cell=uvWorld/size,uv=fract(cell),e=min(uv,1.-uv);
    float edge=min(e.x,e.y);
    float seam=1.-smoothstep(.010,.024,edge);
    float bevel=smoothstep(.020,.038,edge)*(1.-smoothstep(.040,.065,edge));
    float bolt=1.-smoothstep(.021,.034,length(abs(uv-.5)-vec2(.41,.41)));
    base*= (.90+.18*noise(floor(cell)))*(1.-seam*.60)+grain*.047;
    base+=vec3(.045)*bevel;base=mix(base,base*.48,bolt*.82);
    if(deck){float scuff=noise(floor(uvWorld/17.));base*=.93+.09*scuff;}
  }else if(metal){
    float brushed=noise(vec2(floor(uvWorld.x*.25),floor(uvWorld.y*2.)));
    base*=.88+.13*brushed+grain*.045;
    base*=.94+.06*smoothstep(.08,.94,fract(uvWorld.y/33.));
  }else if(grip){
    vec2 q=fract((uvWorld+vec2(floor(uvWorld.y/6.)*3.,0.))/6.)-.5;
    base*=.75+.25*smoothstep(.12,.25,abs(q.x)+abs(q.y));
  }else if(hazard){
    base=mix(vec3(.055,.064,.068),vC,step(.5,fract((uvWorld.x+uvWorld.y)/24.)));
  }else if(!exterior&&!skin&&!visor){base*=.96+.08*grain;}
  vec3 linear=pow(max(base,vec3(.001)),vec3(2.2));
  float diffuse=max(dot(n,l),0.),sh=shadow(n,l);
  float indoor=step(1.5,uCameraMode);
  float hemi=mix(.19,.39,n.y*.5+.5);
  float distanceToPilot=length(vPos.xz-uPilot);
  float local=mix(1.-smoothstep(uRadius*.80,uRadius*1.3,distanceToPilot),1.,uGhost);
  float ao=mix(.76,1.,smoothstep(0.,28.,vPos.y));
  vec3 illum=vec3(.77,.85,.97)*hemi*mix(1.,.92,indoor)+vec3(1.04,.97,.84)*diffuse*sh*mix(.68,.16,indoor);
  vec3 spec=vec3(0.);
  vec3 h=normalize(l+v);float gloss=pow(max(dot(n,h),0.),mix(135.,12.,rough))*(1.-rough);
  spec+=vec3(.9,.95,1.)*gloss*sh*mix(.34,.20,indoor);
  // Nearby ceiling fixtures are real position-based lights, with smooth falloff.
  for(int i=0;i<8;i++){
    vec3 delta=uFixtures[i].xyz-vPos;float d2=dot(delta,delta);vec3 ld=delta*inversesqrt(max(d2,.01));
    float att=uFixtures[i].w/(1.+d2/23500.)*(1.-smoothstep(245.,510.,sqrt(d2)));
    vec3 tint=mix(vec3(.90,.96,1.),uAccent,.22);
    if(uAlarm>.5)tint=mix(tint,vec3(1.,.14,.055),.62);
    att*=mix(1.,.075,uBlackout);
    illum+=tint*max(dot(n,ld),0.)*att;
    vec3 hh=normalize(ld+v);
    spec+=tint*pow(max(dot(n,hh),0.),mix(110.,10.,rough))*(1.-rough)*att*.44;
  }
  // A short-range helmet light keeps nearby surfaces readable during an outage.
  vec3 torchDir=normalize(uEye-vPos+vec3(.001));
  float torch=max(dot(n,torchDir),0.)*(1.-smoothstep(70.,410.,length(uEye-vPos)))*uBlackout*indoor;
  illum+=vec3(.68,.79,1.)*torch*.95;
  float fresnel=pow(1.-max(dot(n,v),0.),3.);
  vec3 col=linear*illum*ao+spec+fresnel*vec3(.014,.025,.036)*(1.-rough);
  if(visor){
    vec3 reflected=reflect(-v,n);
    float overhead=pow(max(reflected.y,0.),5.);
    float strips=smoothstep(.87,.96,cos(reflected.x*14.+reflected.z*6.))*smoothstep(.08,.6,reflected.y);
    col+=vec3(.09,.19,.25)*fresnel+vec3(.23,.33,.40)*overhead*.42+vec3(.79,.88,.94)*strips*.23;
  }
  col+=linear*vEm*mix(1.7,.7,uBlackout);
  col+=linear*vec3(.55,.035,.015)*uAlarm*(.64+.36*sin(uTime*4.))*local;
  float ambientVisibility=mix(.21,1.,local);
  if(uBlackout>.5)ambientVisibility*=mix(.16,.76,local);
  col*=ambientVisibility;
  float fog=smoothstep(460.,indoor>.5?1400.:2400.,length(uEye-vPos));
  col=mix(col,mix(vec3(.009,.017,.025),vec3(.026,.009,.006),uAlarm),fog*.42);
  if(exterior)col=mix(col,linear*ambientVisibility,.65);
  col=col/(vec3(1.)+col*.40);
  gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
 }`;
 const DEPTH_VERT=`attribute vec3 aPos;uniform mat4 uLightVP;void main(){gl_Position=uLightVP*vec4(aPos,1.);}`;
 const DEPTH_FRAG=`precision highp float;void main(){float d=gl_FragCoord.z*255.;gl_FragColor=vec4(floor(d)/255.,fract(d),0.,1.);}`;
 function battleTint(mode,role) {
   return mode==='boss'?'#ffd77b':mode==='battle'?(role==='Impostor'?'#ff7291':'#7dacff'):'#77f2dd';
 }

 function weaponSpec(p){return StarshipCore.weaponFor(p?.weapon);}
 function weaponTint(p,mode){return StarshipCore.weaponColors[p?.weaponPaint]||((!p?.weapon||p.weapon==='blaster')?battleTint(mode,p?.role):weaponSpec(p).color);}
 function flashOf(p){return Math.max(0,Math.min(1,(p?.shotFlash||0)/.16));}
 // Side-view weapon art is shared by the armory, the software renderer and the HUD.
 
 // All six fictional weapons share one mesh across gameplay, the armory and F1.
 // Geometry only: combat balance and hit detection are unchanged.
 const weaponMeshes=new Map(),weaponImages=new Map();
 function weaponGeometry(p,tint){
   const id=weaponSpec(p).id,att=p?.weaponAttachment||'none',key=id+'|'+tint+'|'+att;
   if(weaponMeshes.has(key))return weaponMeshes.get(key);
   const a=new Mesh();a.quality=.85;
   const shell='#536775',edge='#25323c',trim='#9fb3bd',rubber='#202a34',dark='#101a24',white='#e1f5ff';
   const panel=(x,y,z,w,h,d,c=shell,b=2.5,em=0)=>armorPlate(a,x,y,z,w,h,d,c,edge,b,em);
   const box=(x,y,z,w,h,d,c=shell,em=0,mat=5)=>a.box(x,y,z,w,h,d,c,em,mat);
   const tube=(x,y,z1,z2,r,c=trim,em=0)=>{
     a.pipe([x,y,z1],[x,y,z2],r,c,12,5);
     // Capped luminous emitter, purely fictional energy hardware.
     if(em) a.ell(x,y,z2,r*.72,r*.72,1.3,c,em,10,5);
   };
   const foot=(z,w)=>{panel(0,-6,z,w,17,10,dark);box(0,3,z,w-2,3,10,trim);};
   const stripe=(x,y,z,d)=>{box(x,y,z,1.5,2.1,d,tint,.85);};
   const grip=()=>{panel(0,-10,-3,11,21,13,rubber,2);for(let i=0;i<4;i++)box(0,-17+i*4,-10,9,1.4,1.5,trim,0,7);};
   let muzzle=45,emitterXs=[0];
   if(id==='blade'){
     panel(0,-2,1,12,13,24,rubber);panel(0,0,13,29,7,6,trim);
     panel(0,0,20,12,10,9,shell);
     const rings=[[24,5,3],[55,5,2.5],[79,3,1.5],[91,.1,.1]];
     for(let i=0;i<rings.length-1;i++){let [z,w,h]=rings[i],[Z,W,H]=rings[i+1];
       const q=[[w,0,z],[0,h,z],[-w,0,z],[0,-h,z]],r=[[W,0,Z],[0,H,Z],[-W,0,Z],[0,-H,Z]];
       for(let k=0;k<4;k++)a.quad(q[k],q[(k+1)%4],r[(k+1)%4],r[k],k%2?white:tint,.96,5);
     }
     if(att==='shroud')panel(0,0,14,36,9,9,shell);
     if(att==='scope')box(0,7,2,8,3,12,tint,.75);
     muzzle=88;
   }else{
     grip();
     const pistol=id==='blaster'||id==='dual';
     const L=id==='rail'?86:id==='plasma'?65:id==='scatter'?49:id==='dual'?35:43;
     const W=id==='scatter'?25:id==='rail'?16:id==='dual'?15:20;
     const H=id==='scatter'?20:id==='rail'?16:17;
     const c=id==='rail'?'#756a91':id==='plasma'?'#476f95':id==='scatter'?'#8b7660':id==='dual'?'#88617e':'#517987';
     panel(0,6,L*.24,W,H,L*.70,c,3);
     panel(0,10,-3,W*.88,H*.74,19,trim,3);
     box(0,15,L*.20,W*.65,3,L*.62,edge);
     for(const side of [-1,1]){
       box(side*(W*.5+.25),6,L*.20,1.4,H*.56,L*.49,edge);
       stripe(side*(W*.5+1.1),8,L*.20,L*.41);
       for(let i=0;i<4;i++)box(side*(W*.5+1.2),2,L*.08+i*5,1.6,4,2.3,trim);
     }
     if(!pistol){
       panel(0,4,-25,13,13,24,c);foot(-37,14);
       panel(0,-4,22,13,12,20,rubber);
     }
     if(id==='plasma'){
       for(const side of [-1,1]){
         panel(side*8,6,38,8,14,23,edge);
         a.ell(side*8,6,38,3.8,4.6,10,tint,.65,12,8,null,4);
         for(let k=0;k<3;k++)box(side*12,6,30+k*7,2,11,2,trim);
       }
       tube(0,6,45,68,4.8);muzzle=68;
     }else if(id==='rail'){
       panel(0,5,38,12,15,32,edge);
       for(const side of [-1,1]){
         box(side*7,5,54,5,12,48,c);
         stripe(side*9.8,8,54,43);
         for(let k=0;k<5;k++)box(side*10,5,34+k*9,2,11,3,trim);
       }
       tube(0,5,68,89,4.0);muzzle=89;
     }else if(id==='scatter'){
       panel(0,5,31,29,20,25,edge);
       emitterXs=[-7,7];
       for(const side of emitterXs){tube(side,5,40,56,5.4);a.ell(side,5,56,3.3,3.3,1.5,tint,.8,10,5);}
       panel(0,5,52,28,18,5,trim);muzzle=57;
     }else{
       panel(0,5,L*.74,W*.90,H*.87,17,edge);
       tube(0,5,L*.78,L+7,4.7);
       panel(0,5,L+3,W*.78,H*.78,7,trim);muzzle=L+8;
     }
     for(const ex of emitterXs)a.ell(ex,5,muzzle,3.4,3.4,1.6,tint,.94,12,5);
     if(att==='scope'){
       box(0,20,9,11,5,20,edge);panel(0,24,9,12,11,19,shell);
       a.ell(0,24,20,4.3,4.3,1.3,tint,.65,12,6,null,4);
       a.ell(0,24,-1,4.3,4.3,1.2,'#7fb7db',.1,12,6,null,4);
     }else{
       box(0,19,1,6,6,7,edge);box(0,22,2,2,2,3,tint,.7);
     }
     if(att==='shroud'){
       panel(0,5,muzzle+3,W*.82,H*.92,14,edge);
       for(const ex of emitterXs)a.ell(ex,5,muzzle+11,3.6,3.6,1.5,tint,.9,10,5);
       muzzle+=11;
     }
   }
   const data={vertices:new Float32Array(a.a),muzzle,emitterXs,id};
   if(weaponMeshes.size>=80)weaponMeshes.delete(weaponMeshes.keys().next().value);
   weaponMeshes.set(key,data);return data;
 }
 function appendWeapon(a,geo,x,y,z){
   const q=geo.vertices,d=a.a;
   for(let i=0;i<q.length;i+=13)d.push(q[i]+x,q[i+1]+y,q[i+2]+z,q[i+3],q[i+4],q[i+5],q[i+6],q[i+7],q[i+8],q[i+9],q[i+10],q[i+11],q[i+12]);
 }
 // Offline triangle rasterizer, with depth ordering and three-point metallic lighting.
 // Uses real mesh vertices even when WebGL is unavailable.
 function paintWeaponMesh(g,mesh,eye,target,W,H,fov){
   const proj=multiply(perspective(fov*Math.PI/180,W/H,1,2000),lookAt(eye,target)),dir=norm(sub(target,eye));
   const key=norm([-0.55,.85,-.30]),rim=norm([.6,.5,.65]),faces=[],q=mesh;
   for(let i=0;i<q.length;i+=39){
     const P=[0,13,26].map(k=>[q[i+k],q[i+k+1],q[i+k+2]]);
     const pts=P.map(p=>project(proj,...p,W,H));if(pts.some(v=>!v))continue;
     const c=[0,1,2].map(k=>(P[0][k]+P[1][k]+P[2][k])/3),v=norm(sub(eye,c)),n=norm([0,1,2].map(k=>(q[i+3+k]+q[i+16+k]+q[i+29+k])/3));
     if(dot(n,v)<0)n.splice(0,3,...n.map(v=>-v)); // double sided for thin fantasy panels
     const em=q[i+12],mat=q[i+11],h=norm(key.map((value,k)=>value+v[k]));
     const light=.37+.69*Math.max(0,dot(n,key))+.31*Math.max(0,dot(n,rim));
     const spec=Math.pow(Math.max(0,dot(n,h)),mat===5?25:12)*(mat===5?.22:.08);
     const col=[0,1,2].map(k=>Math.round(255*clamp(q[i+6+k]*(light+em*.8)+spec,0,1)));
     faces.push({pts,depth:dot(sub(c,eye),dir),col});
   }
   faces.sort((a,b)=>b.depth-a.depth);
   for(const f of faces){g.fillStyle=g.strokeStyle='rgb('+f.col.join(',')+')';g.lineWidth=.6;g.beginPath();g.moveTo(...f.pts[0]);g.lineTo(...f.pts[1]);g.lineTo(...f.pts[2]);g.closePath();g.fill();g.stroke();}
 }
 function weaponImage(p,mode,view='side'){
   const tint=weaponTint(p,mode),id=weaponSpec(p).id,att=p?.weaponAttachment||'none';
   const k=id+'|'+tint+'|'+att+'|'+view;
   if(weaponImages.has(k))return weaponImages.get(k);
   const geo=weaponGeometry(p,tint),a=new Mesh(),fp=view==='first',dual=id==='dual';
   if(dual){appendWeapon(a,geo,-19,0,0);appendWeapon(a,geo,19,0,0);}
   else appendWeapon(a,geo,0,0,0);
   if(fp){ // Suit gloves and forearms are also 3D, not a flat painted sleeve.
     const glove=(x,z)=>{a.limb([x,-36,z-39],[x,-11,z-5],9,9,'#405361',0,10,6);a.ell(x,-9,z-4,7.5,10,8,'#26323b',0,12,7,null,7);a.box(x,-10,z-2,13,3,11,'#768995',0,5);};
     glove(dual?19:0,0);
     if(dual)glove(-19,0);
     else if(['plasma','rail','scatter'].includes(id)){a.limb([-22,-37,-22],[-8,-7,25],8,8,'#405361',0,10,6);a.ell(-7,-5,25,8,7,9,'#26323b',0,12,7);}
   }
   const image=document.createElement('canvas');image.width=fp?640:480;image.height=fp?440:260;
   const g=image.getContext('2d'),W=image.width,H=image.height,center=(geo.muzzle-25)*.44;
   const eye=fp?[dual?8:49,40,-79]:[-120,54,center+105],target=fp?[0,-2,center+11]:[0,1,center];
   // Side view is from the negative X side so the emitter points right on the card.
   paintWeaponMesh(g,a.a,eye,target,W,H,fp?65:42);
   // Crop the rendered geometry for predictable, non-clipping layouts.
   const pixels=g.getImageData(0,0,W,H).data;let l=W,t=H,r=-1,b=-1;
   for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(pixels[(y*W+x)*4+3]>15){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
   let out=image;if(r>=l&&b>=t){out=document.createElement('canvas');out.width=r-l+7;out.height=b-t+7;out.getContext('2d').drawImage(image,l,t,r-l+1,b-t+1,3,3,r-l+1,b-t+1);}
   if(weaponImages.size>=100)weaponImages.delete(weaponImages.keys().next().value);
   weaponImages.set(k,out);return out;
 }
 function weaponPreview(canvas,p){
   const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height,im=weaponImage(p,'zombie');
   const tint=weaponTint(p,'zombie'),b=g.createRadialGradient(w*.52,h*.48,8,w*.52,h*.48,w*.55);
   b.addColorStop(0,'#324856');b.addColorStop(1,'#0a1320');g.fillStyle=b;g.fillRect(0,0,w,h);
   g.strokeStyle='#b7dce311';g.lineWidth=1;for(let x=16;x<w;x+=24){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();}
   for(let y=16;y<h;y+=24){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}
   const k=Math.min(w*.86/im.width,h*.79/im.height);
   g.drawImage(im,(w-im.width*k)/2,(h-im.height*k)/2-4,im.width*k,im.height*k);
   g.font='600 10px monospace';g.fillStyle='#9fb8c8';g.fillText('3D MODEL / ARMORY',10,15);g.fillStyle=tint;g.fillRect(10,h-10,26,2);
 }
 function drawWeapon(g,p,x,y,scale=1,mode='zombie',shot=0){
   const im=weaponImage(p,mode),long=weaponSpec(p).id==='rail'||weaponSpec(p).id==='blade',w=(long?93:weaponSpec(p).id==='plasma'?79:62)*scale,h=w*im.height/im.width;
   g.save();g.translate(x,y);g.drawImage(im,-w*.21,-h*.50,w,h);
   if(shot){g.globalAlpha=shot*.85;const tint=weaponTint(p,mode),b=g.createRadialGradient(w*.74,0,0,w*.74,0,16*scale);b.addColorStop(0,'#fff9dd');b.addColorStop(.28,tint);b.addColorStop(1,'#ffffff00');g.fillStyle=b;g.fillRect(w*.74-16*scale,-16*scale,32*scale,32*scale);}
   g.restore();
 }
 function paintBlasterHUD(g,w,h,p,time,mode){
   if(!p?.alive||!['zombie','boss','battle'].includes(mode))return;
   const spec=weaponSpec(p),tint=weaponTint(p,mode),flash=flashOf(p),sway=Math.min(1,Math.hypot(p.vx||0,p.vy||0)/300);
   const im=weaponImage(p,mode,'first'),k=Math.min(w*(spec.id==='dual'?.54:.43)/im.width,h*.63/im.height);
   const W=im.width*k,H=im.height*k,ox=w*(spec.id==='dual'?.52:.77)-W*.5+Math.sin(time*9)*sway*5+flash*10,oy=h-H*.87+Math.cos(time*18)*sway*4+flash*17;
   g.save();g.drawImage(im,ox,oy,W,H);
   if(flash){const px=ox+W*(spec.id==='dual'?.5:.20),py=oy+H*.21,r=38+flash*55,b=g.createRadialGradient(px,py,0,px,py,r);b.addColorStop(0,'#fff9de');b.addColorStop(.25,tint);b.addColorStop(1,'#ffffff00');g.globalAlpha=flash*.8;g.fillStyle=b;g.fillRect(px-r,py-r,r*2,r*2);}
   g.restore();g.save();g.textAlign='right';g.font='700 14px ui-monospace, monospace';g.fillStyle='#091725de';g.fillRect(w-272,h-50,255,32);g.fillStyle=tint;g.fillText(spec.name.toUpperCase()+' · Q',w-27,h-29);g.restore();
 }

function create(){const canvas=document.createElement('canvas');let gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});if(!gl)return null;
 const shader=(type,src)=>{if(type===gl.FRAGMENT_SHADER&&gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision===0)src=src.replace('precision highp float;','precision mediump float;');const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;};let program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,VERT));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const attrs=[['aPos',3,0],['aNormal',3,3],['aColor',3,6],['aUV',2,9],['aTex',1,11],['aEm',1,12]].map(([name,size,offset])=>[gl.getAttribLocation(program,name),size,offset]);const u={};for(let s of ['uVP','uFloor','uSkin','uEye','uPilot','uRadius','uGhost','uTime'])u[s]=gl.getUniformLocation(program,s);const staticBuf=gl.createBuffer(),roofBuf=gl.createBuffer(),dynamicBuf=gl.createBuffer(),texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([15,25,42,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.clearColor(.022,.035,.063,1);
 const shadowSize=Math.min(1536,gl.getParameter(gl.MAX_TEXTURE_SIZE));
 const shadowTex=gl.createTexture();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,shadowTex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,shadowSize,shadowSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const shadowFB=gl.createFramebuffer(),shadowRB=gl.createRenderbuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFB);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,shadowTex,0);gl.bindRenderbuffer(gl.RENDERBUFFER,shadowRB);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,shadowSize,shadowSize);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,shadowRB);
 const shadowOK=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);
 const depthProgram=gl.createProgram();gl.attachShader(depthProgram,shader(gl.VERTEX_SHADER,DEPTH_VERT));gl.attachShader(depthProgram,shader(gl.FRAGMENT_SHADER,DEPTH_FRAG));gl.linkProgram(depthProgram);if(!gl.getProgramParameter(depthProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(depthProgram));
 const depthPos=gl.getAttribLocation(depthProgram,'aPos'),depthVP=gl.getUniformLocation(depthProgram,'uLightVP');
 for(const k of ['uLightVP','uShadow','uShadowOn','uShadowStep','uAlarm','uAccent','uCameraMode','uBlackout'])u[k]=gl.getUniformLocation(program,k);u.uFixtures=gl.getUniformLocation(program,'uFixtures[0]');

 // Shared suit material atlas preserves each original outfit pattern on real curved surfaces.
 const atlas=document.createElement('canvas'),cols=6,tw=96,th=128,rows=Math.ceil(StarshipShop.skinCatalog.length/cols);atlas.width=cols*tw;atlas.height=rows*th;const ag=atlas.getContext('2d'),skinUVs=new Map();
 StarshipShop.skinCatalog.forEach((item,i)=>{const x=i%cols*tw,y=Math.floor(i/cols)*th;ag.save();ag.beginPath();ag.rect(x,y,tw,th);ag.clip();ag.fillStyle=item.color;ag.fillRect(x,y,tw,th);StarshipShop.drawSkin(ag,item.id,x+tw/2,y+th/2,2.9,item.color,.5);ag.restore();skinUVs.set(item.id,[x/atlas.width,y/atlas.height,tw/atlas.width,th/atlas.height]);});
 const skinTex=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,skinTex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);gl.activeTexture(gl.TEXTURE0);

 let oldMap=null,oldFloor=null,staticCount=0,roofCount=0,fixtures=[];const petPos=new Map(),headings=new Map(),poses=new Map(),doorMotion=new Map();let lastRender=0,shadowFrame=0;let lost=false;canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});
 function bind(buf){gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(const [a,n,o] of attrs)if(a>=0){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,gl.FLOAT,false,52,o*4);}}
 function uploadFloor(floor){if(floor===oldFloor)return;oldFloor=floor;let src=floor,max=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),4096);if(Math.max(floor.width,floor.height)>max){src=document.createElement('canvas');const k=max/Math.max(floor.width,floor.height);src.width=Math.floor(floor.width*k);src.height=Math.floor(floor.height*k);src.getContext('2d').drawImage(floor,0,0,src.width,src.height);}gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);}
 function mapMesh(m){
 if(m===oldMap)return;oldMap=m;oldFloor=null;petPos.clear();headings.clear();poses.clear();doorMotion.clear();let a=new Mesh(),roof=new Mesh();fixtures=[];a.ground(m.width,m.height);
 // Generate the exact union of physics floor cells. No overlapping coplanar polygons.
 const step=32,columns=Math.ceil(m.width/step),rows=Math.ceil(m.height/step),grid=new Int16Array(columns*rows);
 const palette=m.rooms.map(room=>rgb(room.color||m.theme.floor).map(v=>v*.84+.065));palette.unshift(rgb(m.theme.floor).map(v=>v*.88+.06));
 for(const rect of m.floorRects){for(let z=Math.floor(rect.y/step);z<Math.ceil((rect.y+rect.h)/step);z++)for(let x=Math.floor(rect.x/step);x<Math.ceil((rect.x+rect.w)/step);x++){if(x<0||x>=columns||z<0||z>=rows||(x+.5)*step<rect.x||(x+.5)*step>=rect.x+rect.w||(z+.5)*step<rect.y||(z+.5)*step>=rect.y+rect.h)continue;const i=z*columns+x,ri=rect.room?m.rooms.findIndex(q=>q.name===rect.room)+2:1;if(grid[i]===0||ri>1)grid[i]=ri;}}
 for(let z=0;z<rows;z++)for(let x=0;x<columns;){let k=grid[z*columns+x];if(!k){x++;continue;}let end=x+1;while(end<columns&&grid[z*columns+end]===k)end++;a.floor(x*step,z*step,(end-x)*step,step,palette[k-1]||palette[0],m);roof.roof(x*step,z*step,(end-x)*step,step,204,'#46535d');x=end;}
 const wall=m.id==='volcano'?'#806d60':m.id==='lunar'?'#718592':m.id==='aurora'?'#688c9d':m.id==='abyss'?'#426e79':'#647581',cap=m.id==='volcano'?'#a89376':'#a4b2bc',dark='#26343e',panel=m.id==='volcano'?'#534b42':'#3e4e59';
 for(const [[x,z],[x2,z2]] of m.boundarySegments){
  const w=Math.abs(x2-x),d=Math.abs(z2-z),length=w+d,cx=(x+x2)/2,cz=(z+z2)/2;if(length<1)continue;
  a.box(cx,67,cz,Math.max(14,w),134,Math.max(14,d),wall,0,5);
  roof.box(cx,169,cz,Math.max(14,w),70,Math.max(14,d),wall,0,5);
  roof.box(cx,197,cz,Math.max(20,w+3),10,Math.max(20,d+3),dark,0,5);
  // Continuous skirting and cable ducts, no collision footprint changes.
  a.box(cx,17,cz,Math.max(20,w),9,Math.max(20,d),dark,0,7);
  if(length>45){
   roof.pipe([x,175,z],[x2,175,z2],4.5,'#a2a9a6',10);
   roof.pipe([x,186,z],[x2,186,z2],3.4,'#8c7758',8);
  }
  a.box(cx,7,cz,Math.max(18,w),14,Math.max(18,d),dark);
  a.box(cx,134,cz,Math.max(19,w+2),6,Math.max(19,d+2),cap);a.box(cx,105,cz,Math.max(18,w),5,Math.max(18,d),dark);
  // Recessed panel bays, support posts and restrained utility strips.
  for(let j=30;j<length-16;j+=112){let px=x+(x2-x)*j/length,pz=z+(z2-z)*j/length;
   a.box(px,67,pz,w?13:23,128,w?23:13,dark);
   const span=Math.min(65,length-j-12);if(span>18){let tx=px+(x2-x)*(span/2+8)/length,tz=pz+(z2-z)*(span/2+8)/length;
    a.box(tx,55,tz,w?span:18,70,w?18:span,panel,0,5);a.box(tx,111,tz,w?span:19,13,w?19:span,dark,0,7);
    for(const sign of [-1,1]){
     const sx=tx+(w?0:sign*10),sz=tz+(w?sign*10:0);
     a.box(sx,32,sz,w?span*.77:2,2,w?2:span*.77,'#88949a',0,5);
     if((Math.floor(j/112)%3)===0){
      a.box(sx,60,sz,w?span*.65:2,22,w?2:span*.65,'#26343b',0,7);
      for(let k=-2;k<=2;k++)a.box(sx+(w?k*5:0),60,sz+(w?0:k*5),w?2:3,17,w?3:2,'#69767e',0,5);
     }
    }
    if((Math.floor(j/112)%2)===0)a.box(tx,92,tz,w?span*.58:19,4,w?19:span*.58,m.accent,.55);
   }
  }
 }
 // Fixture positions are derived from the same walkable cells as the simulation.
 const openAt=(x,z)=>x>=0&&z>=0&&x<m.width&&z<m.height&&grid[Math.floor(z/step)*columns+Math.floor(x/step)]>0;
 function lightAt(x,z,horizontal){
  if(!openAt(x-32,z)||!openAt(x+32,z)||!openAt(x,z-32)||!openAt(x,z+32)||fixtures.some(f=>Math.hypot(x-f[0],z-f[2])<165))return;
  fixtures.push([x,188,z,1.60]);
  roof.box(x,198,z,horizontal?86:25,9,horizontal?25:86,'#27343e',0,5);
  roof.box(x,192,z,horizontal?73:12,4,horizontal?12:73,'#e2e9df',1.7);
  roof.box(x,194,z,horizontal?85:21,3,horizontal?21:85,'#8d9a9e',.12,5);
 }
 for(const room of m.rooms){
  for(let x=room.x+room.w*.25;x<room.x+room.w*.82;x+=205)
   for(let z=room.y+room.h*.25;z<room.y+room.h*.82;z+=205)lightAt(x,z,room.w>=room.h);
 }
 for(const c of m.corridors){const h=c.w>=c.h,len=h?c.w:c.h,stepL=190,first=Math.min(len*.5,95);
  for(let q=first;q<len;q+=stepL)lightAt(c.x+(h?q:c.w/2),c.y+(h?c.h/2:q),h);
 }
 // Structural door jambs sit at passage edges, leaving the existing opening clear.
 for(const d of m.doors){const horizontal=d.w>d.h;for(const sign of [-1,1]){const x=d.x+d.w/2+(horizontal?sign*d.w/2:0),z=d.y+d.h/2+(horizontal?0:sign*d.h/2);a.box(x,65,z,horizontal?13:24,130,horizontal?24:13,dark);a.box(x,130,z,horizontal?17:28,6,horizontal?28:17,cap,0,5);
  roof.box(x,168,z,horizontal?16:28,72,horizontal?28:16,dark,0,5);}
  const x=d.x+d.w/2,z=d.y+d.h/2;
  roof.box(x,184,z,horizontal?d.w+16:34,38,horizontal?34:d.h+16,dark,0,5);
  roof.box(x,165,z,horizontal?d.w+12:36,8,horizontal?36:d.h+12,cap,0,5);
  roof.box(x,160,z,horizontal?Math.min(60,d.w*.6):17,3,horizontal?17:Math.min(60,d.h*.6),'#b7d8cf',.8);
 }
 for(const d of m.doors){const x=d.x+d.w/2,z=d.y+d.h/2,horizontal=d.w>d.h;for(const sign of [-1,1])a.box(x+(horizontal?0:sign*12),1.1,z+(horizontal?sign*12:0),horizontal?d.w:5,2,horizontal?5:d.h,'#d1a15a',0,8);}
 for(const p of m.props){if(!p.solid)continue;let x=p.x+p.w/2,z=p.y+p.h/2;
   if(p.kind==='shuttle'){
    a.box(x,5,z,p.w*.88,10,p.h*.9,'#31424f',0,5);
    a.ell(x,59,z,p.w*.15,42,p.h*.37,'#b4c5cd',0,20,12);
    a.ell(x,73,z-p.h*.15,p.w*.12,20,p.h*.14,'#285473',.18,16,9);
    for(const side of [-1,1]){a.box(x+side*p.w*.25,36,z+18,p.w*.37,15,p.h*.28,'#8a9ba4',0,5);a.box(x+side*p.w*.17,29,z+p.h*.29,p.w*.12,35,p.h*.16,'#344755',0,5);a.box(x+side*p.w*.17,30,z+p.h*.37,p.w*.09,16,6,'#8ef3dc',.85);a.box(x+side*p.w*.11,15,z,12,24,21,'#415868',0,5);}
    a.box(x,42,z+p.h*.31,p.w*.21,13,p.h*.15,'#7c939f',0,5);
    continue;
   }
   if(p.kind==='cargoCrate'){a.box(x,30,z,p.w*.96,60,p.h*.96,'#536b7b',0,5);a.box(x,59,z,p.w*.97,5,p.h*.97,'#a3b5be',0,5);for(let j=-1;j<=1;j++){a.box(x+j*p.w*.27,34,z+p.h*.48,5,43,5,'#a7b8c1',0,5);}a.box(x,17,z+p.h*.49,p.w*.8,6,3,'#dbb36a',.16);continue;}
   const med=p.kind==='medicalBed';let ht=med?32:68;a.box(x,8,z,p.w*.92,16,p.h*.86,'#27343e');a.box(x,ht/2+8,z,p.w*.86,ht,p.h*.82,med?'#718896':'#455663');a.box(x,ht+8,z,p.w*.96,8,p.h*.95,med?'#b9d0d3':'#899da6');if(med){a.box(x,ht+16,z,p.w*.82,12,p.h*.76,'#b2c5c4');a.box(x,ht+23,z-p.h*.28,p.w*.72,10,p.h*.21,'#e6e9e3');for(const sign of [-1,1])a.box(x+sign*p.w*.44,ht+14,z,5,16,p.h*.80,'#52626b');}else{for(let i=-1;i<=1;i++){a.box(x+i*p.w*.23,ht+15,z,12,7,p.h*.37,i===0?'#72cbbf':'#233c51',i===0?.65:0);a.box(x+i*p.w*.24,ht*.42,z+p.h*.43,9,24,5,'#1e2a32');}}}
 for(const t of m.vents){a.box(t.x,3,t.y,47,6,32,'#20313e');for(let i=-2;i<=2;i++)a.box(t.x+i*8,8,t.y,3,5,27,'#a4b3bd');}
 for(const c of m.cameras){a.box(c.x,29,c.y,9,58,9,'#536779');a.box(c.x,62,c.y,24,15,17,'#d1e5ea');a.ell(c.x,62,c.y+10,6,6,3,'#48e6c7',.6,8,5);}
 gl.bindBuffer(gl.ARRAY_BUFFER,staticBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a.a),gl.STATIC_DRAW);staticCount=a.a.length/13;
 gl.bindBuffer(gl.ARRAY_BUFFER,roofBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(roof.a),gl.STATIC_DRAW);roofCount=roof.a.length/13;}
 const itemColor=(list,id,fallback)=>list.find(i=>i.id===id)?.color||fallback;
 const legendary={nebula_ronin:['#31205d','#c79dff'],solar_phoenix:['#692a2b','#ffc45f'],glacial_titan:['#194e77','#a9f5ff'],aurora_monarch:['#174958','#8bffd0']};

 // Combat weapons: physical hand-held meshes in F3/tactical, cinematic viewmodel in F1.
 // The same blaster appears in Zombie Survival, Boss Battle and Team Battle.
 function blasterMesh(a,x,y,z,shot=0,tint='#77f2dd',p={}){
   const geo=weaponGeometry(p,tint),dual=geo.id==='dual',hands=dual?[-1,1]:[1];
   for(const j of hands){
     const bx=x+j*24,by=y,bz=z+19-shot*2;
     appendWeapon(a,geo,bx,by,bz);
     if(shot>0&&geo.id!=='blade')for(const e of geo.emitterXs)a.ell(bx+e,by+5,bz+geo.muzzle+3,3+shot*5,3+shot*5,7+shot*9,'#fff5d3',.95,8,5);
   }
 }
 function crew(a,p,time,labels,isYou,dt,armed=false,aimHeading=null,mode='zombie'){
  const x=p.x,z=p.y,speed=Math.hypot(p.vx||0,p.vy||0),moving=speed>13;
  let pose=poses.get(p.id);
  if(!pose||Math.hypot(x-pose.x,z-pose.z)>240){pose={phase:0,weight:0,heading:p.facing===-1?-Math.PI/2:0,x,z};poses.set(p.id,pose);}
  const target=isYou&&Number.isFinite(aimHeading)?aimHeading:(moving?Math.atan2(p.vx,p.vy):pose.heading);
  pose.heading+=Math.atan2(Math.sin(target-pose.heading),Math.cos(target-pose.heading))*(1-Math.exp(-15*dt));
  pose.weight+=(Math.min(1,speed/175)-pose.weight)*(1-Math.exp(-10*dt));
  pose.phase+=Math.min(80,Math.hypot(x-pose.x,z-pose.z))*.049;pose.x=x;pose.z=z;
  const stride=pose.weight*(speed>365?18:13),bob=pose.weight*(1-Math.cos(2*pose.phase))*1.6,breath=Math.sin(time*2.2)*.45,Y=43+bob+breath;
  const premium=premiumArmor(p.skin);
  if(premium){
    const start=a.a.length;
    if(isYou)a.ring(x,1.5,z,31,1.7,'#8ddbc3',.28);
    armorModel(a,p,premium,pose,time,Y,stride,1,armed&&p.alive);
    if(armed&&p.alive)blasterMesh(a,x,Y-14,z,flashOf(p),weaponTint(p,mode),p);
    // Complete armor replaces legacy hats and accessories (no stacked meshes).
    a.rotateFrom(start,x,z,pose.heading);
    if(p.pet&&p.pet!=='none'&&p.alive)pet(a,p,time);
    labels.push({x,y:Y+95,z,text:isYou?'YOU':p.name,color:isYou?'#bbffde':'#f0f7ff',hp:p.hp});
    return;
  }
  const first=a.a.length,c=p.skin&&p.skin!=='classic'?itemColor(StarshipShop.skinCatalog,p.skin,p.color):p.color||'#69e4d2',legend=legendary[p.skin],accent=legend?legend[1]:c,under=legend?legend[0]:rgb(c).map(v=>v*.48),trim='#303c46',metal='#a8b4b9',em=legend?.10:0;
  if(isYou)a.ring(x,1.5,z,31,1.7,'#8ddbc3',.28);
  // Backpack, shoulder harness and hard-shell chest, connected to jointed limbs.
  a.box(x,41+bob,z-17,32,36,15,trim);
  a.box(x,46+bob,z-26,24,24,5,'#657782',0,5);
 for(const j of [-1,1]){
  a.box(x+j*8,48+bob,z-29,10,14,2,'#26353d',0,7);
  for(let k=0;k<3;k++)a.box(x+j*8,44+bob+k*4,z-30,8,1.5,1.5,'#7d9199',0,5);
 }
  for(const j of [-1,1]){a.cylinder(x+j*17,39+bob,z-22,5.5,5.5,32,metal,0,10);a.box(x+j*17,48+bob,z-28,5,11,3,'#3c515b');}
  a.ell(x,Y-14,z,17,11,13,under,0,16,9);
  for(const j of [-1,1]){
    const phi=pose.phase+(j===1?Math.PI:0),swing=Math.sin(phi)*stride,lift=Math.max(0,Math.cos(phi))*stride*.45;
    const hip=[x+j*10,Y-15,z],knee=[x+j*11,16+lift*.40,z+swing*.38+3],ankle=[x+j*12,7+lift,z+swing];
    a.limb(hip,knee,8.6,9,under);a.ell(...knee,8.2,7.4,8.2,c,em,12,7);a.limb(knee,ankle,7.5,8,c);
    a.ell(ankle[0],ankle[1]-1.5,ankle[2]+4,9.5,5.8,12.5,trim,0,12,7);a.box(ankle[0],Math.max(2,ankle[1]-5),ankle[2]+4,17,3,21,'#171f26');
  }
  a.ell(x,Y+2,z,20,23,16,c,em,20,12,p.skin&&p.skin!=='classic'?skinUVs.get(p.skin):null);
  a.ell(x,Y-11,z,19,5.8,16,under,0,14,7);a.box(x,Y-11,z+15,10,7,3,metal);
  for(const j of [-1,1]){
    const holding=armed&&p.alive&&(j===1||p.weapon==='dual'),support=armed&&p.alive&&j===-1&&['plasma','rail','scatter'].includes(p.weapon);const shoulder=[x+j*21,Y+11,z],elbow=holding?[x+j*25,Y-2,z+9]:support?[x-17,Y-1,z+16]:[x+j*26,Y-2,z-j*Math.sin(pose.phase)*stride*.36],hand=holding?[x+j*24,Y-14,z+16]:support?[x+15,Y-15,z+42]:[x+j*23,Y-15,z-j*Math.sin(pose.phase)*stride*.58+4];
    a.limb(shoulder,elbow,7.5,8.5,c,em);a.ell(...shoulder,9,8,10,c,em,12,7);a.ell(...elbow,6.5,6,7,under,0,10,6);
    a.limb(elbow,hand,6.5,7,under);a.ell(...hand,6.6,7,7.5,trim,0,10,6);a.box(hand[0],hand[1]+5,hand[2],11,3,10,metal);
    a.box(x+j*14,Y+9,z+13,5,23,4,trim);
  }
  // Chest instrumentation and sealing collar.
  a.box(x,Y+2,z+16,16,12,4,trim);a.box(x,Y+4,z+19,11,4,1.6,'#8fc5c1',.30);a.box(x-5,Y-1,z+19,2.4,2.4,1.4,'#eac779',.48);a.box(x+4,Y-1,z+19,2.4,2.4,1.4,accent,.40);
  a.ell(x,Y+19,z,16,6,15,trim,0,16,8);
 a.cylinder(x,Y+19,z,16,16,3,metal,0,18);
 a.box(x-11,Y+10,z+15,7,4,2,'#e0e4dd',0);
 a.box(x+11,Y+10,z+15,7,4,2,'#c69a59',0);
 
  a.ell(x,Y+34,z,20,21,19,c,em,20,12);
  a.ell(x,Y+35,z+13,18.9,14.3,10.5,'#182530',0,20,12);
  a.ell(x,Y+35,z+17,17.1,12.3,8.5,'#416371',0,22,13,null,4);
  for(const j of [-1,1]){a.ell(x+j*18,Y+34,z-2,4,8,8,trim,0,12,7);a.box(x+j*20,Y+32,z-2,2,5,7,metal);}
  if(legend){for(const j of [-1,1]){a.fin(x+j*18,Y+13,z-3,j*12,13,-7,accent,.28);a.box(x+j*13,Y-13,z+10,3,11,3,accent,.35);}a.box(x,Y+9,z+19,6,3,2,accent,.6);}
  hat(a,p.hat,x,Y+51,z,time);accessory(a,p.accessory,x,Y,z,time,1);
  if(armed&&p.alive)blasterMesh(a,x,Y-14,z,flashOf(p),weaponTint(p,mode),p);
  a.rotateFrom(first,x,z,pose.heading);
  if(p.pet&&p.pet!=='none'&&p.alive)pet(a,p,time);
  labels.push({x,y:Y+(p.hat&&p.hat!=='none'?100:66),z,text:isYou?'YOU':p.name,color:isYou?'#bbffde':'#f0f7ff',hp:p.hp});
 }
 function hat(a,id,x,y,z,t){if(!id||id==='none')return;let c=itemColor(StarshipShop.catalog,id,'#a9c5d7');if(id==='halo'){a.ring(x,y+25+Math.sin(t*2)*2,z,29,5,c,.95);return;}
 if(['crown','icecrown','nebula_circlet','aurora_crown','ice_helm'].includes(id)){a.cylinder(x,y+5,z,23,25,10,c,.18);for(let i=0;i<7;i++){let k=i*TAU/7;a.cylinder(x+Math.cos(k)*19,y+17,z+Math.sin(k)*19,6,0,23,c,.3,6);a.ell(x+Math.cos(k)*21,y+8,z+Math.sin(k)*21,4,4,4,'#e9faff',.7,8,5);}return;}
 if(id==='wizard'){a.cylinder(x,y+3,z,33,33,5,'#ae9de5');a.cylinder(x,y+22,z,22,0,43,c,0,14);a.ell(x+7,y+22,z+14,4,4,3,'#ffdf86',.6,8,5);return;}
 if(id==='sprout'||id==='antenna'){a.cylinder(x,y+13,z,2.6,2.6,25,'#69bb8f',.2,8);a.ell(x-10,y+28,z,12,4,6,c,.15,10,6);a.ell(x+10,y+34,z,13,4,6,c,.2,10,6);if(id==='antenna')a.ell(x,y+27,z,6,6,6,'#afffba',.8,10,6);return;}
 if(['cat','horns','solar_crest'].includes(id)){for(let j of [-1,1]){a.cylinder(x+j*17,y+12,z,9,0,27,c,.2,5);a.ell(x+j*17,y+8,z+5,6,6,5,id==='cat'?'#ffe0ee':c,.3,8,5);}return;}
 if(id==='headphones'){a.ell(x,y,z,25,10,13,'#233b55',0,12,6);for(let j of [-1,1])a.box(x+j*26,y-12,z,9,24,19,c,.12);return;}
 if(id==='ninja'){a.cylinder(x,y-3,z,24,22,7,c,0,16);a.fin(x-19,y-3,z,-25,3,-6,c);return;}
 if(id==='cowboy'||id==='captain'){a.cylinder(x,y+1,z,32,32,5,id==='captain'?'#26394f':c);a.cylinder(x,y+14,z,22,19,24,c);a.cylinder(x,y+5,z,23,23,6,id==='captain'?'#edcb7e':'#60432e');return;}
 a.ell(x,y+7,z,24,18,22,c,0,16,9);a.cylinder(x,y-1,z,24,24,6,rgb(c).map(v=>v*.65));a.ell(x,y+25,z,6,6,6,'#f5ccde',.1,10,6);
 }
 function accessory(a,id,x,y,z,t,f){if(!id||id==='none')return;let c=itemColor(StarshipShop.accessoryCatalog,id,'#a3c1d8');if(['wings','solar_wings','nebula_blades'].includes(id)){for(let j of [-1,1]){let d=j*(45+Math.sin(t*4)*4);a.fin(x+j*18,y-3,z-13,d,43,-10,c,.4);a.fin(x+j*19,y-10,z-11,d*.76,17,-7,c,.25);a.fin(x+j*18,y-17,z-12,d*.54,-4,-9,'#e8d6ff',.15);}return;}if(id==='cape'||id==='aurora_cape'){a.quad([x-22,y+8,z-20],[x+22,y+8,z-20],[x+34,7,z-35+Math.sin(t*3)*3],[x-34,7,z-35-Math.sin(t*3)*3],c,.15);a.quad([x-34,7,z-35],[x+34,7,z-35],[x+22,y+8,z-20],[x-22,y+8,z-20],c,.15);return;}if(id==='scarf'){a.ell(x,y-2,z+2,27,5,24,c,0,14,6);a.fin(x-f*20,y-3,z,-f*34,-10+Math.sin(t*5)*3,-8,c,.08);return;}if(id==='drone'){a.ell(x+48,y+16+Math.sin(t*4)*5,z,12,9,12,c,.1,12,7);a.ell(x+48,y+16+Math.sin(t*4)*5,z+10,6,4,4,'#68efff',.8,10,5);return;}for(let j of id==='oxygenpack'?[0]:[-1,1]){a.cylinder(x+j*23,y-4,z-25,10,9,38,c,.1,12);a.cylinder(x+j*23,y-23,z-25,8,8,7,'#344b64');if(id==='jetpack')a.cylinder(x+j*23,y-32,z-25,0,6,15+Math.sin(t*15)*4,'#69e5ff',.95,8);if(id==='ice_pack')a.cylinder(x+j*23,y+21,z-25,9,0,16,'#c8fdff',.6,6);}}
 function pet(a,p,t){const c=itemColor(StarshipShop.petCatalog,p.pet,'#b6a2ff'),v=Math.hypot(p.vx||0,p.vy||0),f=p.facing===-1?-1:1,tx=p.x+(v>15?-p.vx/v*63:-f*61),tz=p.y+(v>15?-p.vy/v*63:24);let prev=petPos.get(p.id);if(!prev||Math.hypot(prev.x-p.x,prev.z-p.y)>180){prev={x:tx,z:tz};petPos.set(p.id,prev);}prev.x+=(tx-prev.x)*.19;prev.z+=(tz-prev.z)*.19;let x=prev.x,z=prev.z,y=16+Math.sin(t*6)*2;
 if(p.pet?.startsWith('robot_')){
   const metal='#9cabb6',dark='#26394b';
   if(p.pet==='robot_scout'){y=34+Math.sin(t*4)*5;a.ell(x,y,z,19,13,15,metal,0,16,9);a.box(x,y,z+12,24,12,5,dark,0,5);a.ell(x,y,z+16,4,4,3,c,.93,10,6);for(const j of [-1,1]){a.box(x+j*21,y,z,11,8,16,dark,0,5);a.ell(x+j*21,y-7,z,5,2,5,c,.8);}}
   else if(p.pet==='robot_rover'){a.box(x,9,z,29,14,32,dark,0,5);for(const j of [-1,1]){a.box(x+j*15,6,z,7,11,35,'#263440',0,5);for(let k=-1;k<=1;k++)a.ell(x+j*18,6,z+k*10,3,5,5,metal);}a.box(x,20,z,23,12,24,metal,0,5);a.box(x,29,z+4,18,10,16,dark,0,5);a.ell(x,29,z+14,4,4,3,c,.9);}
   else{a.ell(x,18,z,15,11,18,metal,0,12,8);a.box(x,19,z+15,16,9,5,dark,0,5);a.ell(x,19,z+19,4,3,3,c,.9);for(const j of [-1,1])for(let k=-1;k<=1;k++){const a0=[x+j*10,19,z+k*9],b=[x+j*24,14+Math.sin(t*7+k+j)*4,z+k*13],d=[x+j*28,3,z+k*20];a.pipe(a0,b,2.8,dark,6);a.pipe(b,d,2.4,metal,6);}}
   return;
 }
 if(p.pet==='orb'){a.ell(x,y+12,z,15,15,15,'#95afc5',0,14,8);a.ell(x,y+12,z+12,9,7,6,'#15394d');a.ell(x,y+12,z+17,4,4,3,c,.95,8,5);return;}
 a.ell(x,y,z,17,12,13,c,0,14,8);a.ell(x+f*11,y+9,z+5,13,13,12,c,0,14,8);for(let j of [-1,1]){a.cylinder(x+f*11+j*8,y+22,z+5,5,0,11,p.pet==='fox'?'#b4edff':c,.1,6);a.ell(x+f*11+j*5,y+12,z+15,2.5,3,2,'#142137',0,8,5);a.ell(x+j*10,6,z+j*6,6,7,6,c,0,8,5);}if(p.pet==='phoenix'||p.pet==='dragonling'){for(let j of [-1,1])a.fin(x+j*9,y+2,z-5,j*21,13+Math.sin(t*7)*8,-7,c,.38);}else{a.ell(x-f*19,y+7,z-2,9,5,5,c,.1,10,6);if(p.pet==='tiger')for(let j=-1;j<=1;j++)a.box(x+j*8,y+8,z+10,3,11,3,'#49306d');}}
 function render(g,current,p,cx,cy,w,h,radius,floor,killFX=[],options={}){
 if(lost||gl.isContextLost())return false;const m=current.map,s=current.state;
 const t=performance.now()/1000,dt=Math.min(.1,Math.max(.001,t-(lastRender||t-.016)));lastRender=t;
 const quality=options.quality||'high',maxWidth=quality==='low'?800:quality==='medium'?1120:1600;
 const width=Math.min(w,maxWidth),height=Math.round(width*h/w);if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 mapMesh(m);uploadFloor(floor);
 const mode=options.mode||'tactical',yaw=options.yaw||0,pitch=options.pitch||0,zoom=options.zoom||1;
 const sn=Math.sin(yaw),cs=Math.cos(yaw),forward=[-sn,-cs];let eye,target,fov=51;
 if(mode==='first'){
   const bob=Math.min(1,Math.hypot(p.vx||0,p.vy||0)/295)*Math.sin(t*12)*1.1;
   eye=[p.x,83+bob,p.y];target=[p.x+forward[0]*180,eye[1]+Math.tan(pitch)*180,p.y+forward[1]*180];fov=75;
 }else if(mode==='third'){
   const desired=240*zoom,anchor=[p.x,80,p.y],elevation=155-pitch*115;
   let fraction=1;
   if(p.alive){for(let q=.06;q<=1.001;q+=.06){const wx=p.x+sn*desired*q,wz=p.y+cs*desired*q,wy=anchor[1]+elevation*q;if(wy>146)break;
     if(current.getWalls().some(([x,z,w,h])=>wx>=x-12&&wx<=x+w+12&&wz>=z-12&&wz<=z+h+12)){fraction=Math.max(.08,q-.09);break;}}}
   eye=[p.x+sn*desired*fraction,anchor[1]+elevation*fraction,p.y+cs*desired*fraction];
   target=[p.x+forward[0]*95,45,p.y+forward[1]*95];fov=63;
 }else{
   eye=[cx+sn*555*zoom,(795+pitch*220)*zoom,cy+cs*555*zoom];target=[cx,17,cy];
 }
 const matrix=multiply(perspective(fov*Math.PI/180,w/h,mode==='first'?2:6,12000),lookAt(eye,target));
 const lightEye=[cx-810,1480,cy+560],lightVP=multiply(ortho(-1260,1260,-1260,1260,80,3400),lookAt(lightEye,[cx,0,cy]));
 let a=new Mesh(),labels=[];a.quality=quality==='low'?.63:quality==='medium'?.84:1;const baseQuality=a.quality;
 const inFrame=(x,z,pad=0)=>Math.abs(x-cx)<1350*zoom+pad&&Math.abs(z-cy)<1350*zoom+pad;const visible=(x,z)=>!p.alive||Math.hypot(x-p.x,z-p.y)<=radius+24&&current.hasLOS(p,{x,y:z});
 for(const d of m.doors){if(!inFrame(d.x,d.y,100))continue;
  const closed=s.sabotage?.closedDoors?.includes(d.id),previous=doorMotion.get(d.id)??(closed?1:0),v=previous+((closed?1:0)-previous)*Math.min(1,dt*12);doorMotion.set(d.id,v);
  if(v<.025)continue;const x=d.x+d.w/2,z=d.y+d.h/2,top=mode==='first'?166:132,h=top*v;
  a.box(x,top-h/2,z,d.w,h,d.h,'#4e555e');if(h>10)a.box(x,top-h+5,z,d.w+2,5,d.h+2,'#c78e5e',.38);
 }
 for(const q of m.tasks){if(!inFrame(q.x,q.y)||!visible(q.x,q.y))continue;if(s.gameMode==='lobby')labels.push({x:q.x,y:91,z:q.y,text:q.label,color:'#aef8e6'});let done=p.completed?.includes(q.id),c=done?'#65e8b5':'#ffcf65';a.ring(q.x,1.7,q.y,34,2.4,c,.42);a.box(q.x,5,q.y,31,10,28,'#28353e');a.box(q.x,22,q.y,24,34,23,'#4b616d');a.box(q.x,41,q.y,40,9,30,'#293c48');a.box(q.x,46,q.y,30,3,21,done?'#578d7c':'#537784',.18);for(let j=-1;j<=1;j++)a.box(q.x+j*9,48,q.y+6,5,2,5,j===0?c:'#9cb3be',j===0?.65:.12);
  a.box(q.x,61,q.y-9,35,23,7,'#1e2c36',0,5);a.box(q.x,61,q.y-4.8,29,17,2,'#24505b',.30);
  for(let j=0;j<4;j++)a.box(q.x-5+(j%2)*6,55+j*3.4,q.y-3.6,12+(j%2)*5,1.3,1,j===0?c:'#8eccc6',.65);
  for(const j of [-1,1])a.box(q.x+j*15,25,q.y,3,25,14,'#687980',0,5);
 }
  // Restore the original gameplay landmarks as physical consoles, not painted icons.
  for(const q of m.repairs){if(!inFrame(q.x,q.y)||!visible(q.x,q.y))continue;const active=s.sabotage?.kind===q.kind,c=active?'#e87854':'#5b8b8e';a.box(q.x,19,q.y,20,38,20,'#3c4d57');a.box(q.x,40,q.y,29,7,25,'#273c46');a.box(q.x,44,q.y,21,3,16,c,active?.9:.13);if(active){a.ring(q.x,2,q.y,41,3,c,.7);labels.push({x:q.x,y:61,z:q.y,text:'REPAIR',color:'#ffc49e'});}}
  for(const [q,emergency] of [[m.security,false],[m.emergency,true]]){if(!q||!inFrame(q.x,q.y)||!visible(q.x,q.y))continue;const c=emergency?'#d36f53':'#7bb2bd';a.box(q.x,18,q.y,32,36,30,'#415462');a.box(q.x,40,q.y,47,8,37,'#283b47');if(emergency){a.cylinder(q.x,47,q.y,11,11,8,c,.48,18);}else{a.box(q.x,49,q.y-7,34,20,6,'#1d2b33');a.box(q.x,49,q.y-3,29,14,2,c,.38);}a.ring(q.x,1.8,q.y,35,2,c,.25);}
  const combatArmed=['zombie','boss','battle'].includes(s.gameMode);
 for(const q of s.players){if(q.hidden||q.escaped||!Number.isFinite(q.x)||!Number.isFinite(q.y)||(!q.alive&&q.id!==p.id)||!inFrame(q.x,q.y,150)||(q.id!==p.id&&!visible(q.x,q.y)))continue;if(mode==='first'&&q.id===p.id)continue;
 a.quality=baseQuality*(q.id===p.id?1:Math.hypot(q.x-p.x,q.y-p.y)>420?.58:s.players.length>=10?.68:.82);crew(a,q,t,labels,q.id===p.id,dt,combatArmed,q.id===p.id&&(combatArmed||options.locked)&&mode!=='tactical'?yaw+Math.PI:null,s.gameMode);a.quality=baseQuality;}
 for(const b of s.bodies||[])if(inFrame(b.x,b.y)&&visible(b.x,b.y)){a.ell(b.x-7,9,b.y,22,11,16,b.color||'#dc646e');a.ell(b.x+16,10,b.y,9,5,5,'#f1e9e0');}
 for(const e of s.enemies||[])if(inFrame(e.x,e.y,200)&&visible(e.x,e.y)){let stage=e.stage||1,k=e.boss?2.4+(stage-1)*.27:1,col=e.boss?['#a96bde','#ec995a','#f35483'][stage-1]:'#75d69c';if(e.warning>0)a.ring(e.x,4,e.y,240+(stage-1)*32,9,'#ff4c65',.85);a.ell(e.x,38*k,e.y,25*k,36*k,21*k,col,0,18,10);for(let j of [-1,1]){a.ell(e.x+j*15*k,49*k,e.y+17*k,8*k,10*k,6*k,'#21324a');a.ell(e.x+j*15*k,49*k,e.y+22*k,3.8*k,4*k,3*k,'#ffed97',.7,10,6);a.ell(e.x+j*30*k,22*k,e.y,8*k,20*k,8*k,col,0,12,7);}if(e.boss&&stage>1){for(const j of [-1,1]){a.cylinder(e.x+j*17*k,75*k,e.y,5*k,0,21*k,col,.25,8);a.box(e.x+j*25*k,36*k,e.y-8*k,10*k,20*k,18*k,'#26313e',0,5);}a.ell(e.x,39*k,e.y+20*k,9*k,10*k,4*k,stage===3?'#fff0a0':'#ffcf85',.85);}labels.push({x:e.x,y:100*k,z:e.y,text:e.boss?'GUARDIAN · PHASE '+stage:'ALIEN',color:'#ffd1ee',hp:100*e.hp/e.maxHP});}
 if(s.escapePoint&&inFrame(s.escapePoint.x,s.escapePoint.y,150)){let e=s.escapePoint,c=s.escapeReady?'#8affe0':'#ffc96b';a.ring(e.x,2,e.y,78,5,c,.8);a.ell(e.x,42,e.y,40,48,49,'#a2bdcc',0,20,12);a.ell(e.x,57,e.y+21,29,21,30,'#4387b0',.1,16,9);a.box(e.x,19,e.y+45,37,24,9,c,.3);labels.push({x:e.x,y:105,z:e.y,text:s.escapeReady?'BOARD POD':'ESCAPE POD',color:c});}
 for(let i=killFX.length-1;i>=0;i--){const e=killFX[i],q=(t-e.born)/.85;if(q>=1){killFX.splice(i,1);continue;}if(visible(e.x,e.y))a.ring(e.x,8+q*22,e.y,22+q*105,Math.max(2,7*(1-q)),'#ffa6c9',1);}
 const dynamicCount=a.a.length/13;gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a.a),gl.DYNAMIC_DRAW);
 const castShadows=shadowOK&&quality!=='low';
 if(castShadows){
  gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFB);gl.viewport(0,0,shadowSize,shadowSize);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(depthProgram);gl.uniformMatrix4fv(depthVP,false,lightVP);
  for(const [buf,count] of [[staticBuf,staticCount],[dynamicBuf,dynamicCount]]){gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(depthPos);gl.vertexAttribPointer(depthPos,3,gl.FLOAT,false,52,0);gl.drawArrays(gl.TRIANGLES,0,count);}
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);gl.clearColor(.022,.035,.063,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
 gl.uniformMatrix4fv(u.uVP,false,matrix);gl.uniformMatrix4fv(u.uLightVP,false,lightVP);gl.uniform3fv(u.uEye,eye);gl.uniform2f(u.uPilot,p.x,p.y);gl.uniform1f(u.uRadius,radius);gl.uniform1f(u.uGhost,p.alive?0:1);gl.uniform1f(u.uTime,s.time);gl.uniform1f(u.uAlarm,s.sabotage?.kind==='reactor'?1:0);gl.uniform1f(u.uShadowOn,castShadows?1:0);gl.uniform1f(u.uCameraMode,mode==='first'?2:mode==='third'?1:0);gl.uniform1f(u.uBlackout,s.sabotage?.kind==='lights'?1:0);
 const selected=fixtures.filter(f=>Math.hypot(f[0]-p.x,f[2]-p.y)<780&&(!p.alive||current.hasLOS(p,{x:f[0],y:f[2]}))).sort((a,b)=>Math.hypot(a[0]-p.x,a[2]-p.y)-Math.hypot(b[0]-p.x,b[2]-p.y)).slice(0,quality==='low'?4:8);
 const lights=new Float32Array(32);selected.forEach((f,i)=>lights.set(f,i*4));gl.uniform4fv(u.uFixtures,lights);gl.uniform3fv(u.uAccent,rgb(m.accent));
 gl.uniform1f(u.uShadowStep,1/shadowSize);gl.uniform1i(u.uFloor,0);gl.uniform1i(u.uSkin,1);gl.uniform1i(u.uShadow,2);
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,shadowTex);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,skinTex);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
 bind(staticBuf);gl.drawArrays(gl.TRIANGLES,0,staticCount);if(mode==='first'){bind(roofBuf);gl.drawArrays(gl.TRIANGLES,0,roofCount);}bind(dynamicBuf);gl.drawArrays(gl.TRIANGLES,0,dynamicCount);g.clearRect(0,0,w,h);g.drawImage(canvas,0,0,w,h);if(mode==='first'&&combatArmed&&p.alive)paintBlasterHUD(g,w,h,p,t,s.gameMode);g.save();g.textAlign='center';g.font='700 18px system-ui';g.lineJoin='round';for(const l of labels){let pos=project(matrix,l.x,l.y,l.z,w,h);if(!pos||pos[0]<-80||pos[0]>w+80||pos[1]<-80||pos[1]>h+80)continue;g.strokeStyle='#081321';g.lineWidth=4;g.strokeText(l.text,...pos);g.fillStyle=l.color;g.fillText(l.text,...pos);if(['battle','boss','zombie'].includes(s.gameMode)&&Number.isFinite(l.hp)){g.fillStyle='#14263a';g.fillRect(pos[0]-26,pos[1]+7,52,6);g.fillStyle='#80e9b3';g.fillRect(pos[0]-26,pos[1]+7,52*clamp(l.hp/100,0,1),6);}}g.restore();
 if(mode==='first'){
   const vignette=g.createRadialGradient(w/2,h/2,h*.26,w/2,h/2,w*.65);vignette.addColorStop(0,'#0000');vignette.addColorStop(1,'#000a');g.fillStyle=vignette;g.fillRect(0,0,w,h);
   g.strokeStyle='#d4e5e6aa';g.lineWidth=1.8;g.beginPath();g.moveTo(w/2-10,h/2);g.lineTo(w/2-3,h/2);g.moveTo(w/2+3,h/2);g.lineTo(w/2+10,h/2);g.moveTo(w/2,h/2-10);g.lineTo(w/2,h/2-3);g.moveTo(w/2,h/2+3);g.lineTo(w/2,h/2+10);g.stroke();
 }
 g.fillStyle='#081727de';g.fillRect(17,h-48,220,32);g.fillStyle='#d1e4e8';g.font='600 15px system-ui';g.fillText((p.room||'PASSAGE').toUpperCase(),28,h-27);return true;}
 return {render};
}


 const liteCrewCache=new Map();
 function standardLiteModel(a,p,time,phase,Y,stride,armed){
   const skin=global.StarshipShop?.skinCatalog.find(i=>i.id===p.skin),c=p.skin&&p.skin!=='classic'?skin?.color||p.color:p.color||'#69e4d2';
   const d=rgb(c).map(v=>v*.38),trim='#313f4a',metal='#879ca8';
   const plate=(x,y,z,w,h,t,col=c,edge=trim,b=3)=>armorPlate(a,x,y,z,w,h,t,col,edge,b);
   // Distinct body, helmet, boots, articulated arms and life-support equipment.
   a.ell(0,Y+2,0,18,22,14,d,0,12,7);
   plate(0,Y+4,10,32,29,12,c,trim,5);
   plate(0,Y-13,9,28,10,8,trim,metal,3);
   a.box(0,Y+2,19,13,9,3,trim,0,5);
   a.box(0,Y+3,21,8,3,2,'#9ae6dc',.65);
   a.box(0,Y+4,-16,29,33,15,trim,0,5);
   plate(0,Y+4,-24,23,24,7,c,metal,4);
   a.box(0,Y+11,-29,13,3,1.8,'#a0f2dd',.6);
   a.cylinder(0,Y+20,0,14,14,4,metal,0,10);
   for(const j of [-1,1]){
     const ph=phase+(j===1?Math.PI:0),sw=Math.sin(ph)*stride,lift=Math.max(0,Math.cos(ph))*stride*.45;
     const hip=[j*10,Y-16,0],knee=[j*11,16+lift*.4,sw*.4+3],foot=[j*12,7+lift,sw];
     a.limb(hip,knee,7,8,d,0,8,5);plate(knee[0],knee[1]+4,knee[2]+6,13,16,6,c,trim,2);
     a.limb(knee,foot,6.5,7,d,0,8,5);a.ell(foot[0],foot[1]-1,foot[2]+5,9,5,12,trim,0,10,5);
     a.box(foot[0],Math.max(2,foot[1]-4),foot[2]+5,17,3,22,metal,0,7);
     const holding=armed&&(j===1||p.weapon==='dual'),support=armed&&j===-1&&['plasma','rail','scatter'].includes(p.weapon);
     const sh=[j*20,Y+12,0],el=holding?[j*24,Y-2,9]:support?[-17,Y-2,16]:[j*25,Y-2,-j*Math.sin(phase)*stride*.4],ha=holding?[j*24,Y-14,16]:support?[15,Y-15,42]:[j*23,Y-14,-j*Math.sin(phase)*stride*.6+4];
     a.limb(sh,el,7,7.5,d,0,8,5);a.ell(...sh,9,8,9,c,0,10,5);a.limb(el,ha,6,6,d,0,8,5);
     a.ell(...ha,6.5,6.5,7,trim,0,8,5);a.box(ha[0],ha[1]+4,ha[2],10,3,9,metal,0,5);
   }
   const h=Y+35;
   a.ell(0,h,0,19,20,18,c,0,14,9);
   a.ell(0,h+1,12,18,13,9,'#21323c',0,14,8);
   a.ell(0,h+2,16,16.5,11,7.5,'#76b8d5',0,16,9,null,4);
   a.box(0,h+10,20,15,2,2,'#d9f9ff',.25);
   for(const j of [-1,1])a.ell(j*18,h,-2,4,7,6,trim,0,8,5);
   // Small colored details give the legacy skins their own appearance.
   if(p.skin==='medic'){a.box(0,Y+5,18,5,13,2,'#dc675f');a.box(0,Y+5,18,13,5,2,'#dc675f');}
   if(p.skin==='engineer'||p.skin==='hazmat'){for(const j of [-1,1])a.box(j*11,Y+9,18,5,16,2,'#e9bd64',.08,8);}
   if(p.skin==='robot'||p.skin==='neon'||p.skin==='cosmic'){for(const j of [-1,1])a.box(j*11,Y+4,18,2,18,2,skin?.color||'#80f0dc',.7);}
 }
 function litePilotImage(p,mode,yaw,time,isYou,locked=false,front=false){
   const item=premiumArmor(p.skin),speed=Math.hypot(p.vx||0,p.vy||0),moving=speed>12;
   const armed=p.alive&&['zombie','boss','battle'].includes(mode);
   const facing=(locked&&isYou)?yaw+Math.PI:moving?Math.atan2(p.vx,p.vy):p.facing===-1?-Math.PI/2:Math.PI/2;
   const heading=Math.round((facing-yaw)*8/TAU)*TAU/8,phase=moving?Math.floor(time*(speed>365?11:8))%4:0;
   const tint=armed?weaponTint(p,mode):'',id=armed?weaponSpec(p).id:'';
   const key=[p.skin||'classic',p.color,heading.toFixed(3),phase,moving,armed,id,p.weaponAttachment,tint,front].join('|');
   let im=liteCrewCache.get(key);
   if(!im){
     im=document.createElement('canvas');im.width=180;im.height=200;
     const g=im.getContext('2d'),a=new Mesh();a.quality=.49;
     const ph=phase*TAU/4,stride=moving?12:0,Y=43+(moving?(1-Math.cos(2*ph))*.8:0);
     const q={...p,x:0,y:0};
     if(item)armorModel(a,q,item,{phase:ph},.7,Y,stride,1,armed);else standardLiteModel(a,q,time,ph,Y,stride,armed);
     if(armed){const geo=weaponGeometry(p,tint);for(const side of (id==='dual'?[-1,1]:[1]))appendWeapon(a,geo,side*24,Y-14,19);}
     a.rotateFrom(0,0,0,heading);
     paintWeaponMesh(g,a.a,front?[0,94,240]:[0,180,250],[0,46,0],180,200,36);
     if(liteCrewCache.size>=128)liteCrewCache.delete(liteCrewCache.keys().next().value);
     liteCrewCache.set(key,im);
   }
   return im;
 }
 function litePremium(g,p,mode,yaw,k,anchor,time,isYou,locked=false){
   const im=litePilotImage(p,mode,yaw,time,isYou,locked),[x,y]=anchor;g.save();
   if(!p.alive)g.globalAlpha=.45;
   g.fillStyle='#0007';g.beginPath();g.ellipse(x,y,30*k,13*k,0,0,TAU);g.fill();
   if(isYou){g.strokeStyle='#b5ffdf';g.lineWidth=2;g.beginPath();g.ellipse(x,y,33*k,15*k,0,0,TAU);g.stroke();}
   g.drawImage(im,x-78*k,y-134*k,156*k,173*k);g.restore();return true;
 }
global.Starship3D={create,armorPreview,weaponPreview,paintBlasterHUD,drawWeapon,weaponTint,flashOf,litePremium,litePilotImage};
})(window);



