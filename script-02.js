



/* Starship worlds: deterministic, cached Canvas cutaway art. No external assets. */
(function (global) {
  'use strict';
  const TAU = Math.PI * 2;
  const previewCache = new WeakMap();
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  function rng(seed) { return () => { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }; }
  function path(g, points) { g.beginPath();points.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath(); }
  function rr(g,x,y,w,h,r=0) { g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,Math.max(0,Math.min(r,w/2,h/2)));else g.rect(x,y,w,h); }
  function box(g,x,y,w,h,c,r=0) {g.fillStyle=c;rr(g,x,y,w,h,r);g.fill();}
  function oval(g,x,y,rx,ry,c,angle=0) {g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,TAU);g.fill();}
  function circle(g,x,y,r,c) {oval(g,x,y,r,r,c);}
  function line(g,x,y,u,v,c,width=1) {g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();}
  function text(g,s,x,y,size=12,c='#bdced7',align='left',weight=600) {g.font=weight+' '+size+'px system-ui, sans-serif';g.textAlign=align;g.fillStyle=c;g.fillText(s,x,y);g.textAlign='left';}
  function grad(g,x,y,u,v,stops) {const q=g.createLinearGradient(x,y,u,v);for(const [at,c] of stops)q.addColorStop(at,c);return q;}
  function glow(g,x,y,r,color) {const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,color);q.addColorStop(1,'rgba(0,0,0,0)');circle(g,x,y,r,q);}
  function poly(g,points,color,stroke,width=1) {path(g,points);g.fillStyle=color;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}}
  function floors(map) {return map.floorRects||map.rooms.map(r=>({...r,kind:'room',room:r.name}));}
  function floorPath(g,map) {g.beginPath();for(const r of floors(map))g.rect(r.x,r.y,r.w,r.h);}
  function inFloor(map,x,y,pad=0) {return floors(map).some(r=>x>=r.x-pad&&x<=r.x+r.w+pad&&y>=r.y-pad&&y<=r.y+r.h+pad);}
  function bolted(g,x,y,w,h,c='#77828b') {for(const [a,b]of [[x+5,y+5],[x+w-5,y+5],[x+5,y+h-5],[x+w-5,y+h-5]]){circle(g,a,b,1.8,c);line(g,a-1,b,a+1,b,'#10171d',.8);}}
  function floorPalette(map) {
    return map.id==='volcano'?{floor:'#55423d',panel:'#745b47',line:'#30272c',edge:'#e6af68',wall:'#a58c76',rim:'#ffe0a5',light:'#ffcb71'}:
      map.id==='lunar'?{floor:'#53647c',panel:'#72839b',line:'#344255',edge:'#a6c9dc',wall:'#a7c1cf',rim:'#e6f7ff',light:'#b5e4ec'}:
      {floor:'#40586b',panel:'#59768a',line:'#243447',edge:'#9cc5d0',wall:'#8babc1',rim:'#e0f4ff',light:'#a3f5e9'};
  }
  function chamfer(r,pad=0) {
    const x=r.x-pad,y=r.y-pad,w=r.w+pad*2,h=r.h+pad*2,c=Math.min((r.chamfer||24)+pad,Math.min(w,h)/3);
    return [[x+c,y],[x+w-c,y],[x+w,y+c],[x+w,y+h-c],[x+w-c,y+h],[x+c,y+h],[x,y+h-c],[x,y+c]];
  }
  function space(g,map) {
    box(g,0,0,map.width,map.height,grad(g,0,0,map.width,map.height,[[0,'#02050d'],[.52,'#07101c'],[1,'#01030a']]));
    glow(g,1060,620,640,'#0b335b65');glow(g,310,80,510,'#16244465');
    const random=rng(85041);
    for(let i=0;i<460;i++){const x=random()*map.width,y=random()*map.height,r=random()<.05?1.6:.4+random()*.65;circle(g,x,y,r,['#afd1e7','#e0eaf2','#719ab5'][i%3]);if(r>1.4){line(g,x-4,y,x+4,y,'#9dd7e766',.6);line(g,x,y-4,x,y+4,'#9dd7e766',.6);}}
    g.save();g.beginPath();g.arc(1375,1085,430,0,TAU);g.clip();
    box(g,900,650,550,280,grad(g,1000,700,1430,1010,[[0,'#1e679a'],[.4,'#124165'],[1,'#071323']]));
    for(let i=0;i<17;i++){g.strokeStyle=i%3?'#a9cee821':'#d5e8ee48';g.lineWidth=4+random()*12;g.beginPath();g.ellipse(1360+random()*80,810+i*17,280,60,-.3,0,TAU);g.stroke();}
    g.restore();g.strokeStyle='#82c5eb55';g.lineWidth=5;g.beginPath();g.arc(1375,1085,432,0,TAU);g.stroke();
  }
  function engine(g,x,y,index) {
    const plume=grad(g,x-150,y,x+10,y,[[0,'#2d7ae000'],[.45,'#308bdd3d'],[.8,'#63d7ffb8'],[1,'#e1fbff']]);
    poly(g,[[x+3,y-24],[x-34,y-20],[x-147,y],[x-34,y+20],[x+3,y+24]],plume);
    glow(g,x-15,y,65,'#43c6ff66');
    poly(g,[[x+78,y-32],[x+18,y-32],[x,y-42],[x-8,y-39],[x-8,y+39],[x,y+42],[x+18,y+32],[x+78,y+32]],grad(g,x,y-42,x,y+42,[[0,'#b4c3c5'],[.18,'#495e6a'],[.55,'#172936'],[.87,'#627985'],[1,'#c7d5d4']]),'#07121c',4);
    for(let i=0;i<6;i++)line(g,x+17+i*10,y-29,x+17+i*10,y+29,'#9fb4bb44',2);
    box(g,x-8,y-37,10,74,'#1a313e',3);line(g,x-6,y-29,x-6,y+29,'#a9efff',3);
    text(g,'ION '+String(index+1).padStart(2,'0'),x+46,y+4,8,'#bed2dc','center');
  }
  function shipShell(g,map) {
    const outline=map.visual.hullOutline, cy=map.height/2;
    for(const sign of [-1,1]){
      const pts=[[280,420],[410,144],[665,222],[548,436]].map(([x,y])=>[x,cy+sign*(y-cy)]);
      poly(g,pts,grad(g,280,150,665,460,[[0,'#617985'],[1,'#172a37']]),'#82949a',4);
      g.save();path(g,pts);g.clip();for(let x=280;x<670;x+=22)line(g,x,0,x+70,map.height,'#0e1c27',8);g.restore();
    }
    for(const [i,e] of map.visual.engines.entries())engine(g,e.x,e.y,i);
    g.save();g.shadowColor='#000c';g.shadowBlur=25;g.shadowOffsetY=15;poly(g,outline,'#111e29','#03090f',16);g.restore();
    poly(g,outline,grad(g,0,70,0,map.height-70,[[0,'#a1b1b3'],[.12,'#536c77'],[.45,'#2d414f'],[.7,'#233643'],[1,'#80959c']]),'#a6bcc4',4);
    g.save();path(g,outline);g.clip();
    for(let x=100;x<map.width;x+=82){line(g,x,0,x,map.height,'#11212a80',2);line(g,x+3,0,x+3,map.height,'#b2c6cb1b',1);}
    for(let y=90;y<map.height;y+=67)line(g,50,y,map.width,y,'#12263170',1);
    for(let x=180;x<map.width-110;x+=160)for(let y=150;y<map.height-60;y+=142){box(g,x,y,67,27,'#172b38',5);for(let j=0;j<6;j++)line(g,x+7+j*9,y+5,x+7+j*9,y+22,'#4f6b76',2);}
    text(g,'A S T E R I O N   /   S-07 MEGA',map.width/2,165,17,'#e1efed','center',750);g.restore();
    const c=map.visual.cockpit;g.save();g.translate(c.x,c.y);poly(g,[[-40,-77],[12,-60],[38,0],[12,60],[-40,77]],grad(g,-42,-74,48,76,[[0,'#aad4dc'],[.35,'#214d64'],[.65,'#103044'],[1,'#629bb3']]),'#d7e4e4',3);circle(g,14,-68,4,'#f19892');circle(g,14,68,4,'#8ceac2');g.restore();
  }
  function crater(g,x,y,r,flatten=.72) {
    oval(g,x+5,y+6,r+6,(r+6)*flatten,'#070a1030');
    const q=g.createRadialGradient(x-r*.25,y-r*.23,1,x,y,r);q.addColorStop(0,'#26303b');q.addColorStop(.6,'#414b56');q.addColorStop(.82,'#65707a');q.addColorStop(.94,'#8c969c');q.addColorStop(1,'#58636c');
    oval(g,x,y,r,r*flatten,q);g.strokeStyle='#a3aeb366';g.lineWidth=1.5;g.beginPath();g.ellipse(x,y,r*.96,r*flatten*.96,0,Math.PI,Math.PI*1.86);g.stroke();
    oval(g,x-r*.1,y+r*.08,r*.66,r*flatten*.65,'#242e3740');
  }
  function solar(g,x,y,angle=0,scale=1) {
    g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale);
    oval(g,9,17,92,35,'#0004');box(g,-5,-8,10,80,'#849297',3);
    for(const sign of [-1,1]){
      const xx=sign<0?-105:12;box(g,xx,-40,92,80,'#b3bfc3',3);box(g,xx+4,-36,84,72,grad(g,xx,0,xx+84,50,[[0,'#0e314c'],[.5,'#1e4e71'],[1,'#0b263c']]));
      for(let i=1;i<6;i++)line(g,xx+4+i*14,-36,xx+4+i*14,36,'#79a2ba88',1);
      for(let i=1;i<4;i++)line(g,xx+4,-36+i*18,xx+88,-36+i*18,'#7e9db177',1);
      line(g,xx+9,-30,xx+80,28,'#cde6f523',4);
    }
    g.restore();
  }
  function dish(g,x,y,scale=1) {
    g.save();g.translate(x,y);g.scale(scale,scale);
    oval(g,10,20,37,20,'#0006');poly(g,[[-22,30],[22,30],[9,0],[-7,0]],'#788b91','#293c48',2);
    oval(g,0,-7,35,24,grad(g,-30,-30,30,15,[[0,'#edf0e8'],[.55,'#aabcc0'],[1,'#526c7b']]),-.25);
    g.strokeStyle='#435d6c';g.lineWidth=2;g.beginPath();g.ellipse(0,-7,35,24,-.25,0,TAU);g.stroke();line(g,-23,4,4,-32,'#d8e2e1',3);line(g,22,-21,4,-32,'#d8e2e1',2);circle(g,4,-32,4,'#8fe3e4');
    g.restore();
  }
  function lander(g,x,y) {
    g.save();g.translate(x,y);g.rotate(-.12);
    oval(g,10,18,54,35,'#0005');
    for(const sx of [-1,1])for(const sy of [-1,1]){
      line(g,sx*18,sy*19,sx*43,sy*34,'#394955',7);line(g,sx*18,sy*19,sx*43,sy*34,'#bdc6bb',3);
      oval(g,sx*44,sy*35,13,7,'#84979a');line(g,sx*50,sy*35,sx*38,sy*35,'#d7ded5',2);
    }
    poly(g,[[-24,-30],[24,-30],[34,-14],[34,23],[20,35],[-20,35],[-34,23],[-34,-14]],grad(g,-30,-30,30,35,[[0,'#e0e2ce'],[.35,'#bcbfa7'],[.7,'#788785'],[1,'#3b515b']]),'#263b48',3);
    box(g,-21,-21,42,46,'#d0caa4',5);box(g,-17,-17,34,18,'#193f54',4);line(g,-12,-13,12,-13,'#92c3d3',2);
    for(const sx of [-1,1]){box(g,sx<0?-30:22,-9,8,28,'#8e774c',2);line(g,sx*26,-4,sx*26,13,'#dfc487',2);}
    box(g,-11,9,22,13,'#657b84',3);bolted(g,-21,-21,42,46,'#e4e7d8');
    line(g,12,-26,23,-48,'#d7e0d8',2);circle(g,24,-49,3,'#8ddadc');
    text(g,'02',0,20,7,'#dce6dd','center');g.restore();
  }
  function moon(g,map) {
    box(g,0,0,map.width,map.height,grad(g,0,0,map.width,map.height,[[0,'#56626c'],[.43,'#424e59'],[1,'#212c37']]));
    const random=rng(93883);
    const fixed=(map.visual?.craters||[]).map(c=>[c.x,c.y,c.r]);
    for(const [x,y,r]of fixed)crater(g,x,y,r,.6+random()*.25);
    for(let i=0;i<38;i++){const x=random()*map.width,y=random()*map.height;if(!inFloor(map,x,y,28))crater(g,x,y,5+random()*22,.58+random()*.28);}
    for(let i=0;i<2500;i++){const x=random()*map.width,y=random()*map.height;circle(g,x,y,.3+random()*.8,i%2?'#c8d1cf1b':'#111a213d');}
    for(let i=0;i<65;i++){const x=random()*map.width,y=random()*map.height;if(inFloor(map,x,y,25))continue;const s=2+random()*6;poly(g,[[x-s,y],[x-s*.3,y-s],[x+s*.8,y-s*.4],[x+s,y+s*.4],[x,y+s]],'#8b969d88','#16212a66',1);}
    for(const a of map.visual?.solarArrays||[])solar(g,a.x+a.w/2,a.y+a.h/2,Math.PI/2,Math.min(a.w/115,a.h/215));
    dish(g,1560,100,.88);if(map.visual?.lander)lander(g,map.visual.lander.x,map.visual.lander.y);
    // An unoccupied rover on regolith, outside all pressurized modules.
    if(!inFloor(map,120,690,52)){g.save();g.translate(120,690);g.rotate(-.25);oval(g,8,16,44,24,'#0006');for(const x of [-28,28])for(const y of [-21,21])box(g,x-6,y-10,12,20,'#17242b',4);box(g,-29,-25,58,50,'#9faeaf',9);box(g,-20,-18,40,28,'#d2d8d0',6);box(g,-17,-14,34,13,'#1b4259',3);line(g,8,5,18,-43,'#c0d0d0',3);circle(g,18,-44,4,'#e5d292');g.restore();}
    text(g,'SELENE / POLAR RESEARCH',24,map.height-24,10,'#a0b5c0', 'left',500);
  }
  function coolingTower(g,x,y) {
    // Outside the playable platforms: a finned condenser and visible heat exchanger.
    oval(g,x+10,y+14,49,39,'#0007');
    for(const sign of [-1,1]){box(g,x-43,y+sign*24-5,86,10,'#5c5750',3);bolted(g,x-43,y+sign*24-5,86,10,'#ab9879');}
    circle(g,x,y,41,grad(g,x-35,y-35,x+35,y+35,[[0,'#c6b38f'],[.35,'#756f65'],[1,'#2a363c']]));circle(g,x,y,34,'#18272e');
    for(let i=0;i<16;i++){const a=i*TAU/16;line(g,x+Math.cos(a)*25,y+Math.sin(a)*25,x+Math.cos(a)*38,y+Math.sin(a)*38,'#b0a38b',2);}
    for(const r of [27,22,17]){g.strokeStyle=r===17?'#c7874d':'#71858a';g.lineWidth=3;g.beginPath();g.arc(x,y,r,0,TAU);g.stroke();}
    glow(g,x,y,26,'#ef9d532c');circle(g,x,y,10,'#b4764c');circle(g,x,y,5,'#e4bb7e');
    for(let i=0;i<4;i++){const a=i*TAU/4+.4;circle(g,x+Math.cos(a)*37,y+Math.sin(a)*37,2,'#d0bd9c');}
    text(g,'HEAT EXCHANGER',x,y+55,6,'#a89981','center',500);
  }
  function crane(g,x,y,index) {
    g.save();g.translate(x,y);g.rotate(index%2?.55:.45);
    box(g,-21+7,-21+9,42,42,'#0007',5);box(g,-22,-22,44,44,'#615c4d',5);bolted(g,-22,-22,44,44,'#bba47b');
    circle(g,0,0,16,'#273941');circle(g,0,0,11,'#8c825f');
    box(g,-10,-74,20,85,'#3a3933',3);box(g,-7,-74,14,80,'#ba9657',2);
    for(let n=-65;n<-10;n+=17){line(g,-7,n,7,n+12,'#4b493d',3);line(g,7,n,-7,n+12,'#e1bc74',1);}
    line(g,0,-71,28,-102,'#a9a18c',2);line(g,0,-70,0,-110,'#dbc99f',1.2);circle(g,0,-111,3,'#c2b490');
    box(g,-16,2,32,15,'#c8a25f',3);line(g,-8,6,8,6,'#efca87',2);g.restore();
  }
  function lava(g,map) {
    box(g,0,0,map.width,map.height,grad(g,0,0,900,900,[[0,'#26252a'],[.5,'#18191e'],[1,'#2a1c23']]));
    const random=rng(77421);
    const rivers=[[[40,-20],[320,-20],[410,118],[332,250],[440,358],[365,496],[226,563],[278,730],[180,920],[-30,920],[110,727],[62,543],[170,405],[110,275],[192,135]],[[1018,-30],[1275,-30],[1192,158],[1302,308],[1178,441],[1328,557],[1297,750],[1445,828],[1445,930],[1132,930],[1052,735],[1101,558],[978,408],[1060,251],[947,123]],[[220,346],[465,292],[750,370],[1075,312],[1174,418],[1042,526],[791,502],[583,598],[381,508],[219,538]]].map(r=>r.map(([x,y])=>[x*map.width/1440,y*map.height/900]));
    for(const pts of rivers){g.save();g.shadowColor='#fa4f1377';g.shadowBlur=33;poly(g,pts,'#6e1f19');g.restore();poly(g,pts,grad(g,0,110,1250,850,[[0,'#e45622'],[.28,'#ffac3c'],[.52,'#cf3420'],[.75,'#fa7930'],[1,'#ffbb52']]),'#7e261c',8);}
    g.save();g.beginPath();for(const pts of rivers){pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();}g.clip();
    for(let i=0;i<230;i++){const x=random()*map.width,y=random()*map.height,rx=8+random()*40,ry=3+random()*15;oval(g,x,y,rx,ry,i%3?'#4b231f9e':'#ffcf6d6b',random());}
    for(let i=0;i<90;i++){const x=random()*map.width,y=random()*map.height;line(g,x,y,x+8+random()*45,y-4+random()*8,'#ffd27b99',1+random()*2);}
    g.restore();
    for(let i=0;i<80;i++){
      const x=random()*map.width,y=random()*map.height;if(inFloor(map,x,y,25))continue;const r=6+random()*27;
      const pts=[];for(let j=0;j<6;j++){const a=j*TAU/6,rrr=r*(.7+random()*.3);pts.push([x+Math.cos(a)*rrr,y+Math.sin(a)*rrr*.7]);}
      poly(g,pts,grad(g,x-r,y-r,x+r,y+r,[[0,'#51515a'],[1,'#171b23']]),'#151820',2);line(g,x-r*.45,y-r*.32,x+r*.24,y-r*.46,'#85808755',1);
    }
    // Basalt escarpment and industrial supply crates remain outside walkways.
    for(const [x,y]of [[65,95],[1320,725],[760,74]])if(!inFloor(map,x,y,48)){box(g,x-29,y-20,58,40,'#292c2d',4);box(g,x-25,y-16,50,32,'#616354',3);line(g,x-25,y-12,x+25,y+12,'#bc995d',4);bolted(g,x-25,y-16,50,32);}
    for(const t of map.visual?.coolingTowers||[]){const edge=t.x<200?368:1568;line(g,t.x,t.y,edge,t.y,'#14232b',10);line(g,t.x,t.y,edge,t.y,'#8e7355',5);coolingTower(g,t.x,t.y);}
    (map.visual?.cranes||[]).forEach((c,i)=>crane(g,c.x,c.y,i));
    text(g,'VULCAN / GEOTHERMAL FIELD',24,map.height-24,10,'#ae9b8a','left',500);
  }
  function structure(g,map,p) {
    // Raised foundations / pressure shells are drawn beneath the exact floor union.
    g.save();g.translate(7,13);g.shadowBlur=12;g.shadowColor='#0008';floorPath(g,map);g.fillStyle='#03080c';g.fill();g.restore();
    for(const r of floors(map).filter(r=>r.kind==='corridor')){
      const frame=map.id==='volcano'?'#383c3d':map.id==='lunar'?'#b5bdbb':'#738b97';
      box(g,r.x-11,r.y-11,r.w+22,r.h+22,frame,6);
      box(g,r.x-6,r.y-6,r.w+12,r.h+12,'#17252f',4);
      if(map.id==='volcano'){
        const vertical=r.h>r.w;for(let n=24;n<(vertical?r.h:r.w);n+=76){const x=vertical?r.x+r.w/2:r.x+n,y=vertical?r.y+n:r.y+r.h/2;poly(g,[[x-8,y+10],[x+8,y+10],[x+17,y+35],[x-2,y+35]],'#11171bcc');}
      }
    }
    for(const r of map.rooms){
      const pts=chamfer(r,11);poly(g,pts,grad(g,r.x,r.y,r.x+r.w,r.y+r.h,[[0,map.id==='volcano'?'#b8aa8d':'#d4d9d4'],[.16,p.wall],[.68,map.id==='lunar'?'#68777e':'#50636c'],[1,'#1a2b36']]),'#192832',3);
      if(map.id==='lunar'){
        // Thermal-blanket bands, rivets, and small portholes on habitat shoulders.
        for(let x=r.x+52;x<r.x+r.w-48;x+=42){box(g,x,r.y-9,24,7,'#e0e4d6',2);bolted(g,x,r.y-9,24,7,'#596e79');}
        for(let y=r.y+56;y<r.y+r.h-40;y+=52){oval(g,r.x-5,y,4,12,'#1c3b50');line(g,r.x-7,y-7,r.x-7,y+7,'#b6e7e8',1);}
      }
    }
  }
  function deck(g,map,p) {
    g.save();floorPath(g,map);g.clip();
    box(g,0,0,map.width,map.height,grad(g,0,70,0,map.height-50,[[0,p.panel],[.5,p.floor],[1,'#303b44']]));
    const random=rng(1904+map.id.length*51);
    // Small plates with seams, screws and wear replace the previous schematic grid.
    for(let y=0;y<map.height;y+=46)for(let x=0;x<map.width;x+=64){
      const off=(y/46)%2?32:0;const a=x+off;
      box(g,a+2,y+2,59,41,(x+y)%3?'#d2e4e708':'#111c2313',2);
      line(g,a+3,y+2,a+59,y+2,'#dce8e80e',1);line(g,a+61,y+3,a+61,y+42,'#17252a55',1);
      if((x+y)%5===0){circle(g,a+7,y+7,1,'#a5b3b666');circle(g,a+55,y+37,1,'#a5b3b666');}
    }
    for(let i=0;i<180;i++){const x=random()*map.width,y=random()*map.height;line(g,x,y,x+3+random()*14,y+(random()-.5)*4,'#09131b17',1);}
    for(const r of floors(map).filter(r=>r.kind==='corridor')){
      box(g,r.x+13,r.y+13,r.w-26,r.h-26,map.id==='volcano'?'#101c2244':'#14293630',2);
      const vertical=r.h>r.w;
      if(map.id==='volcano'){
        g.strokeStyle='#07141955';g.lineWidth=2;g.beginPath();for(let n=10;n<(vertical?r.h:r.w);n+=10){const x=vertical?r.x+18:r.x+n,y=vertical?r.y+n:r.y+18;g.moveTo(x,y);g.lineTo(vertical?r.x+r.w-18:x,vertical?y:r.y+r.h-18);}g.stroke();
      }
      for(let n=24;n<(vertical?r.h:r.w)-15;n+=54){const x=vertical?r.x+r.w/2:r.x+n,y=vertical?r.y+n:r.y+r.h/2;line(g,x-(vertical?5:7),y-(vertical?7:5),x,y+(vertical?0:0),'#dae1cf55',2);line(g,x,y,x+(vertical?5:7),y+(vertical?-7:-5),'#dae1cf55',2);}
      if(vertical){line(g,r.x+13,r.y+3,r.x+13,r.y+r.h-3,p.light+'50',2);line(g,r.x+r.w-13,r.y+3,r.x+r.w-13,r.y+r.h-3,p.light+'50',2);}
      else{line(g,r.x+3,r.y+13,r.x+r.w-3,r.y+13,p.light+'50',2);line(g,r.x+3,r.y+r.h-13,r.x+r.w-3,r.y+r.h-13,p.light+'50',2);}
    }
    for(const r of map.rooms){
      const local=map.theme?.roomColors?.[r.name]?.[0]||r.color||'#445965';
      box(g,r.x+8,r.y+8,r.w-16,r.h-16,local+'55',12);
      const edge=map.theme?.roomColors?.[r.name]?.[1]||p.edge;
      line(g,r.x+42,r.y+15,r.x+r.w-42,r.y+15,edge+'aa',2);
      box(g,r.x+15,r.y+39,4,Math.max(14,r.h-78),edge+'55',2);
      g.font='800 19px system-ui, sans-serif';const nameSize=Math.min(19,19*(r.w-48)/Math.max(1,g.measureText(r.name.toUpperCase()).width));text(g,r.name.toUpperCase(),r.x+r.w/2,r.y+37,nameSize,map.id==='volcano'?'#fff0d5':'#f0faff','center',800);
      text(g,({Electrical:'POWER DISTRIBUTION',Reactor:'CORE ACCESS',Cafeteria:'CREW COMMONS',Navigation:'FLIGHT CONTROL',Weapons:'DEFENSE SYSTEMS',MedBay:'MEDICAL UNIT',Security:'SURVEILLANCE','Engine Room':'ION PROPULSION','Communications':'SIGNAL RELAY','Cargo Hold':'SUPPLIES','Observatory':'STAR CHARTS','Rover Garage':'VEHICLE MAINTENANCE','Greenhouse':'HYDROPONICS','Research Lab':'SAMPLE ANALYSIS','Airlock':'PRESSURE CONTROL','Cooling Station':'THERMAL LOOP','Drill Control':'EXTRACTION SYSTEMS','Ore Storage':'MINERAL INVENTORY','Smelter':'FURNACE CONTROL'})[r.name]||'ACCESS MODULE',r.x+r.w/2,r.y+r.h-16,7,'#b4c9d28f','center',500);
    }
    g.restore();
  }
  function panel(g,x,y,w,h,accent='#78c6cf') {
    box(g,x+3,y+4,w,h,'#07111c66',4);
    box(g,x,y,w,h,grad(g,x,y,x,y+h,[[0,'#6f8490'],[.18,'#314957'],[1,'#152b3a']]),4);
    box(g,x+5,y+5,w-10,h-10,'#0b1c2a',3);
    line(g,x+9,y+9,x+w-9,y+9,accent,2);for(let i=0;i<3;i++){line(g,x+9,y+17+i*6,x+w-15,y+17+i*6,accent+'55',1);circle(g,x+w-9,y+17+i*6,1.3,i===0?'#e6d18b':accent);}
    bolted(g,x,y,w,h,'#a9b7bf');
  }
  function hatch(g,x,y,r,accent) {
    // Flush glass inspection deck: walkable, unlike a freestanding reactor column.
    oval(g,x,y+3,r+7,r*.73+5,'#10212e77');oval(g,x,y,r+5,r*.73+4,'#96a5a8');oval(g,x,y,r+1,r*.73,'#132b3b');
    const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,accent);q.addColorStop(.3,'#397085');q.addColorStop(.55,'#173144');q.addColorStop(1,'#0b1e2b');oval(g,x,y,r-4,(r-4)*.7,q);
    for(let i=0;i<8;i++){const a=i*TAU/8;line(g,x+Math.cos(a)*r*.46,y+Math.sin(a)*r*.32,x+Math.cos(a)*(r-4),y+Math.sin(a)*(r-4)*.7,'#82c8d66b',2);circle(g,x+Math.cos(a)*(r+2),y+Math.sin(a)*(r+2)*.73,2,'#bcc9c8');}
    g.strokeStyle='#c6f5fc77';g.lineWidth=1;g.beginPath();g.ellipse(x,y,r*.44,r*.31,0,0,TAU);g.stroke();
    line(g,x-r*.4,y-r*.34,x+r*.4,y-r*.1,'#d6f5fa44',3);
  }
  function clearFixture(map,x,y,w,h) {
    const items=[...map.tasks,...map.repairs,map.security,map.emergency,...map.vents];
    return !items.some(p=>p.x>x-33&&p.x<x+w+33&&p.y>y-33&&p.y<y+h+33);
  }
  function fixtures(g,map) {
    for(const r of map.rooms){
      g.save();floorPath(g,map);g.clip();
      if(r.name==='Electrical'){
        const count=Math.max(1,Math.floor((r.w-54)/58));
        for(let i=0;i<count;i++){const x=r.x+28+i*58,y=r.y+49;if(clearFixture(map,x,y,43,40))panel(g,x,y,43,40,'#b5d297');}
        for(let i=0;i<3;i++){g.strokeStyle=['#86aa85','#b89c6b','#668c9c'][i];g.lineWidth=2;g.beginPath();g.moveTo(r.x+23,r.y+45+i*5);g.lineTo(r.x+23,r.y+r.h-35-i*5);g.lineTo(r.x+r.w-30,r.y+r.h-35-i*5);g.stroke();}
      }else if(r.name==='Reactor'){
        const [x,y,rad]=[r.x+r.w*.66,r.y+r.h*.43,34];
        hatch(g,x,y,rad,map.id==='volcano'?'#f4bd6a':'#89dfeb');
        for(const dx of [22,r.w-32]){box(g,r.x+dx,r.y+54,8,r.h-90,'#162f40',3);line(g,r.x+dx+2,r.y+58,r.x+dx+2,r.y+r.h-40,'#6f9eaa',2);}
      }else if(r.name==='MedBay'&&!(map.props||[]).some(p=>p.kind==='medicalBed')){
        for(let i=0;i<2;i++){const x=r.x+32+i*(r.w-85)/2,y=r.y+54,w=40,h=Math.min(64,r.h-81);if(!clearFixture(map,x,y,w,h))continue;
          box(g,x+3,y+4,w,h,'#091d2866',6);box(g,x,y,w,h,'#abbfc1',6);box(g,x+5,y+5,w-10,h-12,'#e0e5d9',5);box(g,x+7,y+8,w-14,14,'#91c3c0',3);line(g,x+6,y+h-17,x+w-6,y+h-17,'#7ca7a7',2);panel(g,x+w+4,y+4,14,24,'#93e3c6');
        }
        const x=r.x+r.w-24,y=r.y+60;box(g,x-6,y,12,38,'#cfddd7',3);box(g,x-3,y+7,6,22,'#4aafa1',1);line(g,x-6,y+18,x+6,y+18,'#76d7c4',3);
      }else if(r.name==='Cafeteria'){
        // Shallow deck-mounted fold-down benches stay close to the walls.
        for(const sign of [-1,1]){
          const x=sign<0?r.x+34:r.x+r.w-34,y=r.y+r.h*.63;
          if(clearFixture(map,x-18,y-35,36,70)){box(g,x-16,y-33,32,66,'#102a3866',7);box(g,x-19,y-36,32,66,'#a5aaa0',6);box(g,x-16,y-33,26,60,'#778b8d',4);line(g,x-10,y-26,x-10,y+20,'#c5d1cc66',2);}
        }
        for(let i=0;i<4;i++){const x=r.x+43+i*(r.w-86)/3,y=r.y+48;if(clearFixture(map,x-12,y-7,24,14)){box(g,x-14,y-8,28,17,'#526d78',4);box(g,x-9,y-5,18,6,'#9cb8bd',2);}}
      }else if(r.name==='Navigation'){
        const x=r.x+r.w-30;
        for(let i=0;i<3;i++){const y=r.y+47+i*32;if(clearFixture(map,x-18,y,27,26)){panel(g,x-18,y,27,26,'#88d5ed');line(g,x-10,y+17,x+2,y+10,'#a1f3ed',1);}}
        const xx=r.x+35,yy=r.y+r.h-43;if(clearFixture(map,xx-17,yy-12,34,24)){oval(g,xx,yy,19,13,'#182e3e');oval(g,xx,yy-3,15,10,'#91a6ac');line(g,xx,yy-3,xx,yy+6,'#274651',2);}
      }else if(r.name==='Weapons'){
        const x=r.x+r.w-36,y=r.y+r.h/2;
        if(clearFixture(map,x-21,y-38,42,76)){box(g,x-21,y-38,42,76,'#304551',7);for(let i=0;i<3;i++){box(g,x-14,y-31+i*23,28,16,'#87948f',4);line(g,x-11,y-26+i*23,x+11,y-26+i*23,'#d8c28e',2);}}
        const xx=r.x+25,yy=r.y+57;if(clearFixture(map,xx,yy,42,44)){panel(g,xx,yy,42,44,'#b1cf95');g.strokeStyle='#8dd6ac66';g.lineWidth=1;g.beginPath();g.arc(xx+21,yy+22,12,0,TAU);g.stroke();line(g,xx+21,yy+22,xx+30,yy+14,'#a0e3b6',1);}
      }else if(r.name==='Security'){
        for(let i=0;i<Math.floor((r.w-48)/48);i++){const x=r.x+24+i*48,y=r.y+45;if(clearFixture(map,x,y,34,20)){box(g,x,y,34,20,'#102332',3);box(g,x+3,y+3,28,12,'#3e8795',2);line(g,x+7,y+11,x+22,y+7,'#96d9d1',1);}}
      }else{
        const x=r.x,y=r.y,w=r.w,h=r.h;
        if(['Engine Room','Cooling Station','Smelter','Drill Control'].includes(r.name)){
          for(let i=0;i<2;i++){const cx=x+48+i*(w-96),cy=y+h*.65;if(clearFixture(map,cx-24,cy-22,48,44))hatch(g,cx,cy,22,r.name==='Smelter'?'#ffac55':'#9ddfd7');}
          for(let i=0;i<3;i++){const xx=x+28+i*(w-85)/2;if(clearFixture(map,xx,y+48,38,26))panel(g,xx,y+48,38,26,map.accent);}
        }else if(['Cargo Hold','Ore Storage'].includes(r.name)){
          for(let i=0;i<4;i++){const xx=x+25+i*(w-84)/3,yy=y+h-56;if(clearFixture(map,xx,yy,35,34)){box(g,xx,yy,35,34,'#172831',4);box(g,xx+3,yy+3,29,28,'#8c8063',2);line(g,xx+4,yy+7,xx+31,yy+28,'#d7b36e',3);bolted(g,xx,yy,35,34);}}
        }else if(r.name==='Greenhouse'){
          for(const xx of [x+32,x+w-62])for(let i=0;i<2;i++){const yy=y+46+i*43;if(clearFixture(map,xx,yy,30,35)){box(g,xx,yy,30,35,'#3b614a',4);for(let j=0;j<3;j++)circle(g,xx+7+j*8,yy+15+(j%2)*7,7,'#85c86c');}}
        }else if(r.name==='Rover Garage'){
          const xx=x+38,yy=y+h-70;if(clearFixture(map,xx,yy,74,42)){box(g,xx,yy,74,42,'#b5c1be',8);box(g,xx+13,yy+8,42,26,'#456c81',4);for(const dx of [8,58])for(const dy of [-4,35])box(g,xx+dx,yy+dy,12,12,'#13212d',3);}
        }else{
          for(let i=0;i<3;i++){const xx=x+28+i*(w-90)/2,yy=y+h-55;if(clearFixture(map,xx,yy,34,32))panel(g,xx,yy,34,32,map.accent);}
          if(r.name==='Observatory')for(let i=0;i<3;i++){const yy=y+50+i*37;box(g,x+w-23,yy,10,26,'#254d69',3);line(g,x+w-19,yy+4,x+w-19,yy+22,'#a8d8ee',2);}
        }
      }
      g.restore();
    }
  }
  function boundary(g,map,p) {
    let segments=map.boundarySegments;
    if(!segments){segments=[];for(const [x,y,w,h]of map.walls||[]){segments.push([[x,y],[x+w,y]],[[x+w,y],[x+w,y+h]],[[x+w,y+h],[x,y+h]],[[x,y+h],[x,y]]);}}
    const strokes=(color,width,dx=0,dy=0)=>{g.strokeStyle=color;g.lineWidth=width;g.lineCap='square';g.lineJoin='bevel';g.beginPath();for(const [a,b]of segments){g.moveTo(a[0]+dx,a[1]+dy);g.lineTo(b[0]+dx,b[1]+dy);}g.stroke();};
    strokes('#050b12e8',23,2,7);strokes('#101e2a',20);strokes(p.wall,12);strokes(p.rim,3,-2,-2);
    for(const [a,b]of segments){const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<52)continue;const dx=(b[0]-a[0])/len,dy=(b[1]-a[1])/len;
      for(let t=25;t<len-12;t+=63){const x=a[0]+dx*t,y=a[1]+dy*t;circle(g,x,y,2,'#d5dedb');circle(g,x+.5,y+.5,.8,'#233944');}
      if(len>110){const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;line(g,x-dx*14,y-dy*14,x+dx*14,y+dy*14,map.id==='volcano'?'#e2bb61':'#abedf0',2.5);}
    }
    for(const wall of map.interiorWalls||[]){const [x,y,w,h]=Array.isArray(wall)?wall:[wall.x,wall.y,wall.w,wall.h];if((map.props||[]).some(p=>p.x===x&&p.y===y&&p.w===w&&p.h===h))continue;box(g,x,y,w,h,p.wall,3);line(g,x+2,y+2,x+w-2,y+2,p.rim,2);}
  }
  function solidProps(g,map,bright) {
    for(const p of map.props||[]){const {x,y,w,h}=p;g.save();
      box(g,x+4,y+6,w,h,'#030b1380',5);
      if(p.kind==='medicalBed'){
        box(g,x,y,w,h,grad(g,x,y,x+w,y+h,[[0,'#e0e6de'],[.45,'#aebdbb'],[1,'#617f8b']]),6);
        box(g,x+5,y+4,w-10,h-10,'#e2e9dd',5);box(g,x+8,y+8,w-16,15,'#f4f4e9',4);
        box(g,x+6,y+29,w-12,h-39,grad(g,x,y+29,x+w,y+h,[[0,'#8cbdb8'],[.5,'#afd5c9'],[1,'#669f9b']]),3);
        line(g,x+11,y+31,x+11,y+h-16,'#d8efdf77',2);line(g,x+w-10,y+31,x+w-10,y+h-16,'#456f7766',1);
        line(g,x+2,y+28,x+2,y+h-12,'#dfece7',3);line(g,x+w-2,y+28,x+w-2,y+h-12,'#bacfce',3);
        box(g,x+w-14,y+5,9,12,'#173446',2);line(g,x+w-12,y+11,x+w-9,y+8,'#b0efcb',1);
        bolted(g,x,y,w,h,'#e6eddf');
      }else if(p.kind==='shuttle'){
        const cx=x+w/2,cy=y+h/2;
        box(g,x-7,y-7,w+14,h+14,'#293a48',8);g.strokeStyle='#a4c3b7';g.lineWidth=3;g.setLineDash([12,8]);g.strokeRect(x-3,y-3,w+6,h+6);g.setLineDash([]);
        poly(g,[[cx,y+8],[cx+w*.17,y+38],[cx+w*.21,cy-12],[x+w-12,cy+36],[x+w-12,cy+55],[cx+w*.22,cy+42],[cx+w*.20,y+h-14],[cx-w*.20,y+h-14],[cx-w*.22,cy+42],[x+12,cy+55],[x+12,cy+36],[cx-w*.21,cy-12],[cx-w*.17,y+38]],grad(g,x,y,x+w,y+h,[[0,'#dce8e8'],[.4,'#839daa'],[1,'#364e5f']]),'#1c2e3b',3);
        oval(g,cx,cy-23,w*.15,h*.18,'#193849');oval(g,cx,cy-24,w*.105,h*.13,'#77b9d4');line(g,cx-9,cy-44,cx+5,cy-28,'#dcfaff88',2);
        for(const side of [-1,1]){box(g,cx+side*27-10,y+h-34,20,27,'#273b4a',4);box(g,cx+side*27-7,y+h-14,14,5,'#8af0db',2);}
        text(g,'SHUTTLE 07',cx,y+h+19,11,'#d8e9ef','center',800);
      }else if(p.kind==='cargoCrate'){
        box(g,x,y,w,h,grad(g,x,y,x+w,y+h,[[0,'#9babb3'],[.42,'#536975'],[1,'#2b4050']]),5);
        box(g,x+5,y+5,w-10,h-10,'#3d535f',3);for(let q=12;q<w-5;q+=14)line(g,x+q,y+5,x+q,y+h-5,'#82949d',2);
        box(g,x+5,y+h-10,w-10,6,'#d7b474',2);bolted(g,x,y,w,h,'#b8c8ca');
      }else if(p.kind==='generator'){
        box(g,x,y,w,h,grad(g,x,y,x+w,y+h,[[0,'#b3bab6'],[.3,'#71868e'],[1,'#263f4b']]),5);
        box(g,x+5,y+5,w-10,h-10,'#263f4d',4);circle(g,x+w/2,y+h/2,Math.min(w,h)*.32,'#122b3a');
        const rad=Math.min(w,h)*.27;for(let i=0;i<6;i++){const a=i*TAU/6;poly(g,[[x+w/2,y+h/2],[x+w/2+Math.cos(a)*rad,y+h/2+Math.sin(a)*rad],[x+w/2+Math.cos(a+.7)*rad*.65,y+h/2+Math.sin(a+.7)*rad*.65]],'#748f9b');}
        circle(g,x+w/2,y+h/2,4,'#a5c4ce');line(g,x+7,y+h-7,x+w-7,y+h-7,map.id==='volcano'?'#e8aa64':'#86d4d6',2);bolted(g,x,y,w,h,'#c1d1d2');
      }
      if(!bright)box(g,x,y,w,h,'#07142399',5);g.restore();
    }
  }
  function doors(g,map,s,bright) {
    const closed=new Set(s.sabotage?.kind==='doors'?s.sabotage.closedDoors||[]:[]);
    for(const d of map.doors){const vertical=d.h>d.w;
      if(closed.has(d.id)){
        box(g,d.x,d.y,d.w,d.h,grad(g,d.x,d.y,d.x+d.w,d.y+d.h,[[0,'#9a8a82'],[.5,'#3b4a51'],[1,'#a39182']]),2);
        if(vertical)line(g,d.x+d.w/2,d.y+3,d.x+d.w/2,d.y+d.h-3,'#ee8b77',2);else line(g,d.x+3,d.y+d.h/2,d.x+d.w-3,d.y+d.h/2,'#ee8b77',2);
        glow(g,d.x+d.w/2,d.y+d.h/2,40,bright?'#df604e33':'#df604e12');
      }else{
        g.globalAlpha=bright?.65:.35;
        if(vertical){line(g,d.x+d.w/2,d.y+2,d.x+d.w/2,d.y+d.h-2,'#adbbc155',2);for(const y of [d.y,d.y+d.h-7])box(g,d.x-3,y,d.w+6,7,'#72918f',2);}
        else{line(g,d.x+2,d.y+d.h/2,d.x+d.w-2,d.y+d.h/2,'#adbbc155',2);for(const x of [d.x,d.x+d.w-7])box(g,x,d.y-3,7,d.h+6,'#72918f',2);}
        g.globalAlpha=1;
      }
    }
  }
  function stations(g,current,bright) {
    const map=current.map,s=current.state||{},me=(s.players||[]).find(p=>p.id===s.playerId)||{completed:[]};
    for(const v of map.vents){box(g,v.x-24,v.y-14,48,28,'#0b1e2b',5);box(g,v.x-21,v.y-11,42,22,bright?'#8b9ca0':'#425861',3);for(let j=-14;j<=14;j+=7)line(g,v.x+j,v.y-8,v.x+j,v.y+8,'#233a46',3);bolted(g,v.x-23,v.y-13,46,26,'#bec9c9');}
    const e=map.emergency;
    oval(g,e.x+2,e.y+4,30,21,'#06121d88');oval(g,e.x,e.y,30,21,bright?'#a9b8b6':'#526875');oval(g,e.x,e.y,23,15,'#142b3a');oval(g,e.x,e.y-2,15,10,bright?'#e08387':'#894c5e');line(g,e.x-8,e.y-6,e.x+7,e.y-6,'#ffc9be',2);text(g,'MEETING',e.x,e.y+35,8,bright?'#efc1b9':'#8e7c86','center');
    const sec=map.security;
    box(g,sec.x-46,sec.y-24,92,49,bright?'#697e86':'#324653',8);box(g,sec.x-42,sec.y-20,84,29,'#112733',4);
    for(let j=0;j<4;j++){box(g,sec.x-38+j*20,sec.y-17,17,20,bright?(s.sabotage?.kind==='comms'?'#ab5b69':'#5ba89f'):'#3a626d',2);if(bright&&s.sabotage?.kind!=='comms')line(g,sec.x-35+j*20,sec.y-5,sec.x-25+j*20,sec.y-12,'#b1e8db',1);}
    for(let i=0;i<8;i++)box(g,sec.x-30+i*8,sec.y+14,5,3,'#b4c9cd',1);text(g,'CCTV',sec.x,sec.y+37,8,bright?'#b8e8de':'#668b98','center');
    for(const t of map.tasks){
      const done=me.completed?.includes(t.id),c=done?'#8dd4bc':'#f6d28b';if(bright)glow(g,t.x,t.y,39,done?'#87e7b41e':'#f2c56320');
      box(g,t.x-22,t.y-17,44,34,bright?'#91a2a7':'#49616e',5);box(g,t.x-18,t.y-13,36,21,'#142938',3);box(g,t.x-14,t.y-10,28,15,bright?c:done?'#3c796e':'#877c51',2);text(g,done?'✓':'E',t.x,t.y+2,12,'#172f3c','center',800);if(map.id==='hangar')text(g,t.label,t.x,t.y-25,11,'#b4fff4','center',800);line(g,t.x-14,t.y+12,t.x+8,t.y+12,bright?'#d5e1df':'#66818d',2);circle(g,t.x+14,t.y+12,2,done?'#9aecba':'#efd182');
    }
    for(const r of map.repairs){
      const active=s.sabotage?.kind===r.kind;
      if(!active){box(g,r.x-12,r.y-9,24,18,'#2d4452',3);line(g,r.x-7,r.y,r.x+7,r.y,'#7b9a9f',2);continue;}
      glow(g,r.x,r.y,43,bright?'#f28c6c38':'#f28c6c14');box(g,r.x-20,r.y-17,40,34,'#452d38',5);g.strokeStyle='#e9a08b';g.lineWidth=2;rr(g,r.x-20,r.y-17,40,34,5);g.stroke();text(g,'!',r.x,r.y+7,23,'#ffe1b0','center',800);
    }
    for(const cam of map.cameras){box(g,cam.x-8,cam.y-6,16,12,bright?'#c4cfd0':'#6b828a',3);poly(g,[[cam.x+8,cam.y-4],[cam.x+13,cam.y-7],[cam.x+13,cam.y+7],[cam.x+8,cam.y+4]],bright?'#8da8b0':'#45616b');circle(g,cam.x-3,cam.y,2,s.sabotage?.kind==='comms'?'#dd8b88':'#91d8b5');}
  }
  function drawBase(g,current,bright=true) {
    const map=current.map.artMap||current.map,s=current.state||{},p=floorPalette(map);
    current={...current,map};
    g.save();g.lineCap='butt';g.lineJoin='round';g.globalAlpha=1;
    if(map.id==='starship'){space(g,map);shipShell(g,map);}else if(map.id==='lunar')moon(g,map);else if(map.id==='volcano')lava(g,map);else if(map.id==='hangar'){space(g,map);}else{
      const ice=map.id==='aurora',rand=rng(ice?8127:1927);
      box(g,0,0,map.width,map.height,grad(g,0,0,map.width,map.height,ice?[[0,'#7497af'],[.5,'#314d6a'],[1,'#152b48']]:[[0,'#1f5968'],[.45,'#0d2e42'],[1,'#03101f']]));
      for(let i=0;i<150;i++){const x=rand()*map.width,y=rand()*map.height;if(inFloor(map,x,y,18))continue;const r=3+rand()*27;if(ice){poly(g,[[x-r,y+r*.4],[x-r*.3,y-r],[x+r*.8,y-r*.5],[x+r,y+r*.4]],i%2?'#b7d8e455':'#0b274a66','#a5cbdf55',1);}else{oval(g,x,y,r*1.3,r*.35,i%2?'#5abbb329':'#071c2b99');if(i%4===0)circle(g,x,y,2+rand()*3,'#82efd75a');}}
      for(let i=0;i<8;i++){const x=rand()*map.width,y=rand()*map.height;glow(g,x,y,140,ice?'#a3deff29':'#3ea5b52c');}
    }
    structure(g,map,p);deck(g,map,p);fixtures(g,map);
    if(!bright){g.save();floorPath(g,map);g.clip();box(g,0,0,map.width,map.height,map.id==='volcano'?'#100f1c85':'#06142385');g.restore();}
    boundary(g,map,p);solidProps(g,map,bright);doors(g,map,s,bright);stations(g,current,bright);if(!bright){for(const r of map.rooms){g.font='800 19px system-ui, sans-serif';const fs=Math.min(19,19*(r.w-48)/Math.max(1,g.measureText(r.name.toUpperCase()).width));text(g,r.name.toUpperCase(),r.x+r.w/2,r.y+37,fs,'#c2d0d7','center',800);}}g.restore();
  }
  function drawPreview(canvas,map) {
    const g=canvas.getContext('2d');if(!g)return;
    let cached=previewCache.get(map);
    if(!cached){const doc=canvas.ownerDocument||global.document;cached=doc.createElement('canvas');cached.width=(map.artMap||map).width;cached.height=(map.artMap||map).height;
      drawBase(cached.getContext('2d'),{map,state:{players:[{id:'preview',completed:[]}],playerId:'preview',sabotage:null,time:0},getWalls:()=>map.walls},true);previewCache.set(map,cached);}
    const scale=Math.min(canvas.width/map.width,canvas.height/map.height),w=map.width*scale,h=map.height*scale;
    g.save();g.clearRect(0,0,canvas.width,canvas.height);box(g,0,0,canvas.width,canvas.height,'#040b12');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(cached,(canvas.width-w)/2,(canvas.height-h)/2,w,h);g.restore();
  }
  global.StarshipWorld=Object.freeze({drawBase,drawPreview});
})(typeof window!=='undefined'?window:globalThis);




