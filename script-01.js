




/* Starship authoritative solo and local-server simulation. No network, DOM, or external dependencies. */
(function (global) {
  'use strict';
  const TAU = Math.PI * 2;
  // Walkable room modules and connecting passages share one geometric source.
  // Exterior space/terrain is solid to living players; only the exposed perimeter
  // is drawn as a wall. Physics retains circle-to-AABB sliding against exact cells.
  // Expanded deck layout. Original stations keep their gameplay IDs, and the new
  // stations use established task modules with their own independent IDs.
  const EXPANSIONS = {"starship":{"rooms":[["Engine Room",96,416,224,256,"#35515a"],["Communications",896,96,224,208,"#415775"],["Cargo Hold",848,832,224,176,"#595043"],["Observatory",1648,448,208,192,"#3f586d"]],"corridors":[[288,464,176,160],[944,272,128,160],[832,256,96,96],[1088,256,112,96],[912,656,96,208],[864,768,112,96],[1008,768,192,96],[1552,496,128,96]],"doors":[[352,464,16,160],[944,336,128,16],[912,720,96,16],[1600,496,16,96]],"move":{"fuel":["Engine Room",208,544],"starchart":["Observatory",1744,544],"cargo":["Cargo Hold",960,920]},"tasks":[["signalrelay","shields","Communications",1008,192,"Tune signal relay"],["reservefuel","fuel","Navigation",1488,576,"Fill reserve tanks"]],"cameras":[["Engine room",208,520],["Cargo hold",960,880]],"vents":[["engine",160,608],["observatory",1792,576]],"visual":{"hullOutline":[[80,388],[320,388],[544,208],[848,64],[1152,64],[1456,208],[1624,384],[1864,448],[1904,544],[1864,640],[1624,704],[1456,864],[1152,1040],[848,1040],[544,912],[320,700],[80,700]],"engines":[{"x":64,"y":448},{"x":64,"y":544},{"x":64,"y":640}],"cockpit":{"x":1800,"y":544},"hullName":"ASTERION / S-07 XL"}},"lunar":{"rooms":[["Rover Garage",80,384,240,224,"#4d5354"],["Greenhouse",480,32,224,160,"#355b4c"],["Research Lab",1200,32,256,144,"#4c5369"],["Airlock",1648,400,224,224,"#4f6068"]],"corridors":[[288,480,256,128],[528,160,112,80],[1280,144,112,96],[1392,480,288,128],[272,576,112,224],[1456,576,112,176],[1440,624,160,96]],"doors":[[384,480,16,128],[528,192,112,16],[1280,176,112,16],[1568,480,16,128]],"move":{"solar":["Greenhouse",592,112],"samples":["Research Lab",1328,112],"oxygen":["Airlock",1760,496]},"tasks":[["roverfuel","fuel","Rover Garage",192,496,"Refuel the lunar rover"],["medsample","samples","MedBay",960,864,"Check medical samples"]],"cameras":[["Rover garage",192,464],["Airlock",1760,528]],"vents":[["garage",144,544],["airlock",1808,560]],"visual":{"solarArrays":[{"x":64,"y":112,"w":144,"h":192},{"x":1672,"y":100,"w":144,"h":208}],"lander":{"x":1744,"y":832},"craters":[{"x":76,"y":64,"r":54},{"x":360,"y":136,"r":75},{"x":800,"y":72,"r":55},{"x":1512,"y":104,"r":60},{"x":100,"y":760,"r":80},{"x":640,"y":960,"r":86},{"x":1184,"y":962,"r":80},{"x":1840,"y":992,"r":55}]}},"volcano":{"rooms":[["Cooling Station",80,432,240,224,"#395653"],["Drill Control",480,32,240,160,"#65513b"],["Ore Storage",1184,32,256,128,"#594839"],["Smelter",1648,432,224,224,"#62403c"]],"corridors":[[288,496,208,112],[528,160,112,96],[1280,128,112,80],[1408,512,272,112],[272,624,112,160],[1440,608,112,144]],"doors":[[368,496,16,112],[528,192,112,16],[1280,160,112,16],[1568,512,16,112]],"move":{"coolant":["Cooling Station",192,528],"ores":["Ore Storage",1312,96],"seismic":["Drill Control",592,112]},"tasks":[["smeltercool","coolant","Smelter",1760,544,"Regulate furnace cooling"],["oreanalysis","ores","Weapons",1408,304,"Check extracted minerals"]],"cameras":[["Cooling station",192,496],["Smelter",1760,512]],"vents":[["cooling",144,592],["smelter",1808,592]],"visual":{"coolingTowers":[{"x":80,"y":280},{"x":1600,"y":860}],"cranes":[{"x":1776,"y":288},{"x":672,"y":944}]}}};
  function expandMap(map) {
    const plan=EXPANSIONS[map.id], dx=240, dy=96;
    if(!plan)return map;
    const shift=p=>({...p,x:p.x+dx,y:p.y+dy});
    for(const k of ['rooms','corridors','props','spawnPoints','doors','tasks','repairs','cameras','vents'])map[k]=map[k].map(shift);
    map.security=shift(map.security);map.emergency=shift(map.emergency);
    map.width=1920;map.height=1088;
    map.description+=' Expanded deck: 11 rooms, 9 task stations, six security feeds.';
    map.rooms.push(...plan.rooms.map(([name,x,y,w,h,color])=>({name,x,y,w,h,color})));
    for(const [name,x,y,w,h,color] of plan.rooms)map.theme.roomColors[name]=[color,map.accent];
    map.corridors.push(...plan.corridors.map(([x,y,w,h])=>({x,y,w,h})));
    map.doors.push(...plan.doors.map(([x,y,w,h],i)=>({id:map.id+'-expansion-'+i,x,y,w,h})));
    for(const t of map.tasks)if(plan.move[t.id]){const [room,x,y]=plan.move[t.id];Object.assign(t,{room,x,y});}
    map.tasks.push(...plan.tasks.map(([id,type,room,x,y,label])=>({id,type,room,x,y,label})));
    map.cameras.push(...plan.cameras.map(([name,x,y],i)=>({id:map.id+'-cam-extra-'+i,name:String(i+5).padStart(2,'0')+' · '+name,x,y,radius:340})));
    map.vents.push(...plan.vents.map(([id,x,y])=>({id:map.id+'-'+id,x,y})));
    Object.assign(map.visual,plan.visual);
    const names={starship:['Hangar Bay','Crew Quarters','Docking Port','Hydroponics'],lunar:['Excavation Bay','Habitat Quarters','Landing Dock','Ice Processing'],volcano:['Geology Lab','Maintenance Bay','Foundry Annex','Power Storage']}[map.id];
    const offset=(p)=>({...p,x:p.x+384,y:p.y+128});
    for(const k of ['rooms','corridors','props','spawnPoints','doors','tasks','repairs','cameras','vents'])map[k]=map[k].map(offset);
    map.security=offset(map.security);map.emergency=offset(map.emergency);
    map.width=2720;map.height=1344;
    map.description=map.description.split(' Expanded deck:')[0]+' Mega world: 15 rooms, 13 task stations, 8 camera feeds. Explore two new wings.';
    const wingRooms=[[64,544,288,256],[64,160,288,224],[2368,544,288,256],[2368,960,288,224]];
    const wingColors=['#385768','#4d4265','#3f5863','#395b4b'];
    wingRooms.forEach(([x,y,w,h],i)=>{const name=names[i],color=wingColors[i];map.rooms.push({name,x,y,w,h,color});map.theme.roomColors[name]=[color,map.accent];});
    for(const [x,y,w,h] of [[320,608,208,128],[144,352,128,224],[2176,608,224,128],[2448,768,128,224]])map.corridors.push({x,y,w,h});
    for(const [i,[x,y,w,h]] of [[400,608,16,128],[144,448,128,16],[2296,608,16,128],[2448,864,128,16]].entries())map.doors.push({id:map.id+'-mega-'+i,x,y,w,h});
    // Two alternate routes link the remote wings to existing rooms.
    const west=map.rooms.find(r=>r.name==='Electrical'),east=map.rooms.find(r=>r.name===(map.id==='starship'?'Cargo Hold':'Navigation'));
    const westY=map.id==='starship'?320:288,westEnd=west.x+96;
    map.corridors.push({x:320,y:westY,w:westEnd-320,h:128});
    map.corridors.push({x:east.x+east.w-96,y:976,w:2400-(east.x+east.w-96),h:112});
    map.doors.push({id:map.id+'-mega-shortcut-west',x:576,y:westY,w:16,h:128},{id:map.id+'-mega-shortcut-east',x:2240,y:976,w:16,h:112});
    const jobs={starship:[['fuel','Refuel shuttle'],['wiring','Restore cabin power'],['cargo','Load docking supplies'],['shields','Tune hydroponic sensors']],lunar:[['samples','Inspect excavation samples'],['oxygen','Balance habitat oxygen'],['fuel','Refuel landing craft'],['solar','Calibrate ice processor']],volcano:[['ores','Analyze new ore'],['wiring','Repair maintenance circuits'],['coolant','Cool foundry machinery'],['distributor','Balance reserve power']]}[map.id];
    wingRooms.forEach(([x,y,w,h],i)=>map.tasks.push({id:'mega'+i,type:jobs[i][0],label:jobs[i][1],room:names[i],x:x+w/2,y:y+h/2}));
    for(const i of [0,2]){const [x,y,w,h]=wingRooms[i];map.cameras.push({id:map.id+'-mega-cam-'+i,name:String(map.cameras.length+1).padStart(2,'0')+' · '+names[i],x:x+w/2,y:y+72,radius:350});map.vents.push({id:map.id+'-mega-vent-'+i,x:x+64,y:y+h-64});}
    const newJobs={starship:[['decrypt','Decode flight authorization'],['circuit','Restore docking control grid']],lunar:[['pressurelock','Equalize excavation pressure'],['samplefilter','Filter ice contaminants']],volcano:[['radar','Track thermal anomalies'],['dronepath','Program foundry drone']]}[map.id];
    for(let i=0;i<2;i++){const r=map.rooms.find(r=>r.name===names[i===0?0:2]);const [type,label]=newJobs[i];map.tasks.push({id:'nextgen'+i,type,label,room:r.name,x:r.x+96,y:r.y+80});}
    map.description=map.description.replace('13 task stations','15 task stations');
    const missionTypes={"starship":{"signalrelay":["pulseroute","Echo the radio signal"],"reservefuel":["valveorder","Prime reserve fuel lines"],"mega0":["dockship","Dock the cargo shuttle"],"mega1":["fusefit","Install rated cabin fuses"],"mega2":["loadmass","Balance shuttle cargo mass"],"mega3":["growlight","Set hydroponic light cycles"]},"lunar":{"roverfuel":["roverrepair","Replace damaged rover wheels"],"medsample":["vitals","Stabilize the habitat monitor"],"mega0":["excavate","Excavate buried lunar relics"],"mega1":["patchseal","Seal habitat leaks"],"mega2":["landcraft","Land the supply module"],"mega3":["icefracture","Split the ice core"]},"volcano":{"ores":["oreweight","Weigh ore shipments"],"smeltercool":["furnace","Temper the molten alloy"],"oreanalysis":["crystal","Reconstruct the crystal lattice"],"mega0":["ores","Analyze ore"],"mega1":["geartrain","Align the gearbox"],"mega2":["conveyor","Collect alloy ingots"],"mega3":["battery","Distribute reserve charge"]}}[map.id];
    for(const t of map.tasks)if(missionTypes[t.id]){[t.type,t.label]=missionTypes[t.id];}
    map.description+=" Each station has a distinct assignment.";
    // New exterior silhouette encloses both extension wings; other terrain uses its original decorations, shifted with the base.
    const v=map.visual;
    for(const k of ['engines','solarArrays','craters','coolingTowers','cranes'])if(v[k])v[k]=v[k].map(offset);
    for(const k of ['cockpit','lander'])if(v[k])v[k]=offset(v[k]);
    if(map.id==='starship'){
      v.hullOutline=[[32,192],[144,96],[336,96],[448,248],[816,192],[1184,128],[1536,128],[1920,320],[2288,448],[2608,464],[2704,608],[2704,752],[2656,1216],[2416,1264],[2304,1168],[1904,1168],[1536,1184],[1088,1184],[704,1056],[416,864],[32,816]];
      v.engines=[{x:28,y:592},{x:28,y:672},{x:28,y:752}];v.cockpit={x:2608,y:672};v.hullName='ASTERION / S-07 MEGA';
    }
    return map;
  }
  function finishMap(map) {
    map=expandMap(map);
    const floorRects=[];
    for(const room of map.rooms){
      room.shape='chamfered';room.chamfer=32;
      const {x,y,w,h,name}=room,c=room.chamfer;
      floorRects.push({x:x+c,y,w:w-c*2,h:c,kind:'room',room:name},
        {x,y:y+c,w,h:h-c*2,kind:'room',room:name},
        {x:x+c,y:y+h-c,w:w-c*2,h:c,kind:'room',room:name});
    }
    floorRects.push(...map.corridors.map(r=>({...r,kind:'corridor'})));
    const cell=16,cols=Math.ceil(map.width/cell),rows=Math.ceil(map.height/cell),open=new Uint8Array(cols*rows);
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      const px=x*cell+cell/2,py=y*cell+cell/2;
      if(floorRects.some(r=>px>=r.x&&px<r.x+r.w&&py>=r.y&&py<r.y+r.h))open[y*cols+x]=1;
    }
    const used=new Uint8Array(open.length),blocked=[];
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      const index=y*cols+x;if(open[index]||used[index])continue;
      let w=0;while(x+w<cols&&!open[index+w]&&!used[index+w])w++;
      let h=1;
      outer:while(y+h<rows){for(let xx=0;xx<w;xx++)if(open[(y+h)*cols+x+xx]||used[(y+h)*cols+x+xx])break outer;h++;}
      for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)used[(y+yy)*cols+x+xx]=1;
      blocked.push([x*cell,y*cell,Math.min(w*cell,map.width-x*cell),Math.min(h*cell,map.height-y*cell)]);
    }
    const edges=new Map();
    function edge(axis,line,a,b){const key=axis+':'+line;let list=edges.get(key);if(!list){list=[];edges.set(key,list);}list.push([a,b]);}
    const floor=(x,y)=>x>=0&&y>=0&&x<cols&&y<rows&&open[y*cols+x];
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(floor(x,y)){
      if(!floor(x,y-1))edge('h',y*cell,x*cell,(x+1)*cell);
      if(!floor(x,y+1))edge('h',(y+1)*cell,x*cell,(x+1)*cell);
      if(!floor(x-1,y))edge('v',x*cell,y*cell,(y+1)*cell);
      if(!floor(x+1,y))edge('v',(x+1)*cell,y*cell,(y+1)*cell);
    }
    const boundarySegments=[];
    for(const [key,list]of edges){const [axis,n]=key.split(':'),line=Number(n);list.sort((a,b)=>a[0]-b[0]);let a=list[0][0],b=list[0][1];
      const push=()=>boundarySegments.push(axis==='h'?[[a,line],[b,line]]:[[line,a],[line,b]]);
      for(let i=1;i<list.length;i++){if(list[i][0]<=b)b=Math.max(b,list[i][1]);else{push();[a,b]=list[i];}}push();
    }
    map.floorRects=floorRects;map.boundarySegments=boundarySegments;map.props=map.props||[];
    map.interiorWalls=(map.interiorWalls||[]).concat(map.props.filter(p=>p.solid).map(p=>[p.x,p.y,p.w,p.h]));
    map.walls=blocked.concat(map.interiorWalls);map.geometryVersion=4;
    // Render at one artwork pixel per original unit, while physics uses a truly larger deck.
    const artMap=map, scale=2, point=p=>{const q={...p};for(const k of ['x','y','w','h','radius','chamfer'])if(typeof q[k]==='number')q[k]*=scale;return q;};
    const larger={...map,artMap,width:map.width*scale,height:map.height*scale,playerRadius:22};
    for(const k of ['rooms','corridors','props','spawnPoints','doors','tasks','repairs','cameras','vents','floorRects'])larger[k]=map[k].map(point);
    for(const k of ['security','emergency'])larger[k]=point(map[k]);
    for(const k of ['walls','interiorWalls'])larger[k]=map[k].map(w=>w.map(n=>n*scale));
    larger.boundarySegments=map.boundarySegments.map(edge=>edge.map(p=>p.map(n=>n*scale)));
    return larger;
  }
  const STARSHIP_MAP = finishMap({
    id:'starship',name:'Starship',subtitle:'Asterion deep-space cruiser',description:'A steel spacecraft with a forward flight deck, aft engines, and enclosed service corridors.',accent:'#75dddc',
    width:1440,height:900,playerRadius:16,
    theme:{background:'#030913',floor:'#263641',wall:'#8da0aa',wallEdge:'#d2e0e5',grid:'#b8d4e009',roomColors:{Electrical:['#34463e','#acc5ad'],Cafeteria:['#39434b','#c7d3d9'],Weapons:['#423f42','#d3b6a3'],Reactor:['#293a46','#9bbddd'],Security:['#2d4248','#9dd8cf'],MedBay:['#3b5052','#bce7de'],Navigation:['#2b4052','#a2cee8']}},
    visual:{kind:'ship',hullOutline:[[128,304],[272,288],[352,112],[1216,112],[1384,352],[1416,416],[1416,480],[1384,544],[1216,784],[352,784],[272,608],[128,592]],engines:[{x:104,y:352},{x:104,y:448},{x:104,y:544}],cockpit:{x:1240,y:448},hullName:'ASTERION / S-07'},
    rooms:[
      {name:'Reactor',x:160,y:320,w:240,h:256,color:'#293a46'},
      {name:'Electrical',x:368,y:144,w:256,h:192,color:'#34463e'},
      {name:'Cafeteria',x:576,y:304,w:288,h:288,color:'#39434b'},
      {name:'Weapons',x:928,y:144,w:256,h:192,color:'#423f42'},
      {name:'Navigation',x:1136,y:352,w:208,h:192,color:'#2b4052'},
      {name:'MedBay',x:400,y:608,w:256,h:160,color:'#3b5052'},
      {name:'Security',x:928,y:608,w:240,h:160,color:'#2d4248'}
    ],
    corridors:[{x:352,y:384,w:816,h:128},{x:432,y:304,w:128,h:112},{x:992,y:304,w:128,h:112},{x:464,y:480,w:128,h:160},{x:976,y:480,w:128,h:160}],
    props:[{kind:'generator',x:176,y:416,w:48,h:48,solid:true},{kind:'medicalBed',x:432,y:640,w:48,h:80,solid:true},{kind:'medicalBed',x:576,y:640,w:48,h:80,solid:true}],
    spawnPoints:[{x:720,y:528},{x:640,y:528},{x:800,y:528},{x:640,y:448},{x:800,y:448},{x:640,y:368},{x:800,y:368},{x:720,y:448}],
    doors:[
      {id:'ship-reactor-lock',x:416,y:384,w:16,h:128},{id:'ship-electrical-lock',x:432,y:352,w:128,h:16},
      {id:'ship-weapons-lock',x:992,y:352,w:128,h:16},{id:'ship-medbay-lock',x:464,y:560,w:128,h:16},
      {id:'ship-security-lock',x:976,y:560,w:128,h:16},{id:'ship-bridge-lock',x:1104,y:384,w:16,h:128},
      {id:'ship-cafe-aft',x:544,y:384,w:16,h:128},{id:'ship-cafe-forward',x:880,y:384,w:16,h:128}
    ],
    tasks:[
      {id:'wiring',type:'wiring',x:432,y:208,label:'Fix wiring',room:'Electrical'},
      {id:'asteroids',type:'asteroids',x:1040,y:208,label:'Asteroid defense',room:'Weapons'},
      {id:'distributor',type:'distributor',x:240,y:496,label:'Calibrate distributor',room:'Reactor'},
      {id:'fuel',type:'fuel',x:1248,y:480,label:'Fuel thrusters',room:'Navigation'},
      {id:'starchart',type:'starchart',x:1200,y:400,label:'Plot star route',room:'Navigation'},
      {id:'shields',type:'shields',x:1088,y:264,label:'Tune shield harmonics',room:'Weapons'},
      {id:'cargo',type:'cargo',x:512,y:704,label:'Sort supply cargo',room:'MedBay'}
    ],
    repairs:[{kind:'lights',x:560,y:240,label:'Restore lights',room:'Electrical'},{kind:'reactor',x:256,y:384,label:'Stabilize reactor',room:'Reactor'},{kind:'comms',x:1200,y:416,label:'Restore communications',room:'Navigation'}],
    security:{x:1040,y:688,label:'Security cameras'},emergency:{x:720,y:368,label:'Emergency meeting'},
    cameras:[{id:'ship-cam-cafe',name:'01 · Crew lounge',x:720,y:464,radius:360},{id:'ship-cam-reactor',name:'02 · Aft engine bay',x:304,y:448,radius:355},{id:'ship-cam-spine',name:'03 · Forward passage',x:960,y:448,radius:400},{id:'ship-cam-bridge',name:'04 · Flight deck',x:1248,y:448,radius:335}],
    vents:[{id:'ship-electrical',x:576,y:288},{id:'ship-weapons',x:1120,y:288},{id:'ship-reactor',x:320,y:528},{id:'ship-bridge',x:1296,y:480}]
  });
  const LUNAR_MAP = finishMap({
    id:'lunar',name:'Lunar Base',subtitle:'Selene surface habitat',description:'Pressurized habitat pods and glass tunnels stand above the cratered lunar surface.',accent:'#9ecfff',
    width:1440,height:900,playerRadius:16,
    theme:{background:'#1b2430',floor:'#32454f',wall:'#a4b6bd',wallEdge:'#e0e9eb',grid:'#d9eaff0a',roomColors:{Electrical:['#3a4e4e','#c0e1d8'],Cafeteria:['#3a4c5b','#cee1ef'],Weapons:['#414758','#cbd4e9'],Reactor:['#343d55','#c3bde3'],Security:['#324b59','#b3d7e7'],MedBay:['#3b5354','#c2e8dd'],Navigation:['#3d4c5e','#c4d8eb']}},
    visual:{kind:'moon',outpostName:'SELENE / POLAR HABITAT',solarArrays:[{x:48,y:368,w:144,h:192},{x:1248,y:352,w:144,h:208}],lander:{x:928,y:784},craters:[{x:80,y:112,r:74},{x:464,y:192,r:76},{x:960,y:96,r:100},{x:1384,y:136,r:86},{x:80,y:480,r:66},{x:440,y:752,r:102},{x:944,y:672,r:86},{x:1376,y:816,r:74}]},
    rooms:[
      {name:'Electrical',x:160,y:112,w:240,h:192,color:'#3a4e4e'},
      {name:'Security',x:592,y:64,w:256,h:160,color:'#324b59'},
      {name:'Weapons',x:1056,y:112,w:224,h:192,color:'#414758'},
      {name:'Cafeteria',x:560,y:304,w:320,h:288,color:'#3a4c5b'},
      {name:'Reactor',x:112,y:608,w:256,h:208,color:'#343d55'},
      {name:'MedBay',x:592,y:688,w:256,h:160,color:'#3b5354'},
      {name:'Navigation',x:1056,y:624,w:256,h:192,color:'#3d4c5e'}
    ],
    corridors:[{x:272,y:384,w:896,h:128},{x:224,y:272,w:128,h:160},{x:1104,y:272,w:128,h:160},{x:224,y:480,w:128,h:160},{x:1104,y:480,w:128,h:176},{x:656,y:192,w:128,h:144},{x:656,y:560,w:128,h:160}],
    props:[{kind:'generator',x:288,y:656,w:48,h:48,solid:true},{kind:'medicalBed',x:624,y:720,w:48,h:80,solid:true},{kind:'medicalBed',x:768,y:720,w:48,h:80,solid:true}],
    spawnPoints:[{x:720,y:528},{x:640,y:528},{x:800,y:528},{x:640,y:448},{x:800,y:448},{x:640,y:368},{x:800,y:368},{x:720,y:448}],
    doors:[
      {id:'lunar-west-lock',x:432,y:384,w:16,h:128},{id:'lunar-east-lock',x:944,y:384,w:16,h:128},
      {id:'lunar-power-lock',x:224,y:336,w:128,h:16},{id:'lunar-weapons-lock',x:1104,y:336,w:128,h:16},
      {id:'lunar-reactor-lock',x:224,y:560,w:128,h:16},{id:'lunar-nav-lock',x:1104,y:576,w:128,h:16},
      {id:'lunar-security-lock',x:656,y:256,w:128,h:16},{id:'lunar-medbay-lock',x:656,y:640,w:128,h:16}
    ],
    tasks:[{id:'wiring',type:'wiring',x:224,y:176,label:'Fix wiring',room:'Electrical'},{id:'asteroids',type:'asteroids',x:1152,y:184,label:'Asteroid defense',room:'Weapons'},{id:'distributor',type:'distributor',x:192,y:752,label:'Calibrate distributor',room:'Reactor'},{id:'fuel',type:'fuel',x:1200,y:752,label:'Fuel engines',room:'Navigation'},{id:'solar',type:'solar',x:336,y:240,label:'Align solar arrays',room:'Electrical'},{id:'samples',type:'samples',x:720,y:768,label:'Analyze moon samples',room:'MedBay'},{id:'oxygen',type:'oxygen',x:784,y:400,label:'Mix oxygen supply',room:'Cafeteria'}],
    repairs:[{kind:'lights',x:336,y:176,label:'Restore lights',room:'Electrical'},{kind:'reactor',x:192,y:672,label:'Stabilize reactor',room:'Reactor'},{kind:'comms',x:1152,y:688,label:'Restore communications',room:'Navigation'}],
    security:{x:720,y:144,label:'Security cameras'},emergency:{x:720,y:384,label:'Emergency meeting'},
    cameras:[{id:'lunar-cam-hub',name:'01 · Main habitat',x:720,y:496,radius:360},{id:'lunar-cam-west',name:'02 · West glass tunnel',x:400,y:448,radius:390},{id:'lunar-cam-east',name:'03 · East glass tunnel',x:960,y:448,radius:390},{id:'lunar-cam-south',name:'04 · Medical passage',x:720,y:640,radius:350}],
    vents:[{id:'lunar-power',x:304,y:240},{id:'lunar-weapons',x:1184,y:240},{id:'lunar-reactor',x:288,y:752},{id:'lunar-navigation',x:1248,y:768}]
  });
  const VOLCANO_MAP = finishMap({
    id:'volcano',name:'Magma Outpost',subtitle:'Caldera extraction complex',description:'Industrial platforms, narrow steel bridges, and cooling machinery rise over flowing lava.',accent:'#ffb07c',
    width:1440,height:900,playerRadius:16,
    theme:{background:'#241116',floor:'#3d3632',wall:'#887566',wallEdge:'#c7af8b',grid:'#ebbe8a0a',roomColors:{Electrical:['#494536','#e3d19e'],Cafeteria:['#4a3f3d','#e3c4b0'],Weapons:['#4b3c33','#eac49d'],Reactor:['#4b3333','#efbaa3'],Security:['#3b4545','#c5d8cd'],MedBay:['#414e42','#d0e2bb'],Navigation:['#453d45','#dcc3d5']}},
    visual:{kind:'lava',outpostName:'CALDERA / EXTRACTION 09',lavaRiver:[[0,352],[240,352],[448,272],[512,416],[448,624],[496,900]],coolingTowers:[{x:80,y:448},{x:960,y:720}],cranes:[{x:1360,y:352},{x:432,y:784}]},
    rooms:[
      {name:'Electrical',x:128,y:112,w:256,h:192,color:'#494536'},
      {name:'Security',x:624,y:64,w:224,h:160,color:'#3b4545'},
      {name:'Weapons',x:1040,y:80,w:256,h:208,color:'#4b3c33'},
      {name:'Cafeteria',x:560,y:320,w:304,h:256,color:'#4a3f3d'},
      {name:'Reactor',x:96,y:608,w:288,h:224,color:'#4b3333'},
      {name:'MedBay',x:592,y:704,w:256,h:144,color:'#414e42'},
      {name:'Navigation',x:1088,y:608,w:256,h:224,color:'#453d45'}
    ],
    corridors:[
      {x:224,y:400,w:448,h:112},{x:224,y:272,w:112,h:192},
      {x:752,y:208,w:416,h:112},{x:752,y:192,w:112,h:176},
      {x:288,y:480,w:384,h:112},{x:272,y:544,w:112,h:112},
      {x:832,y:416,w:368,h:112},{x:1136,y:496,w:112,h:144},
      {x:656,y:544,w:128,h:192}
    ],
    props:[{kind:'generator',x:128,y:640,w:48,h:64,solid:true},{kind:'medicalBed',x:624,y:736,w:48,h:64,solid:true},{kind:'medicalBed',x:768,y:736,w:48,h:64,solid:true}],
    spawnPoints:[{x:720,y:512},{x:640,y:512},{x:800,y:512},{x:640,y:432},{x:800,y:432},{x:624,y:368},{x:800,y:368},{x:720,y:432}],
    doors:[
      {id:'magma-power-lock',x:224,y:336,w:112,h:16},{id:'magma-west-bridge',x:448,y:400,w:16,h:112},
      {id:'magma-reactor-lock',x:272,y:576,w:112,h:16},{id:'magma-security-lock',x:752,y:288,w:112,h:16},
      {id:'magma-weapons-bridge',x:944,y:208,w:16,h:112},{id:'magma-east-bridge',x:976,y:416,w:16,h:112},
      {id:'magma-nav-lock',x:1136,y:560,w:112,h:16},{id:'magma-medbay-lock',x:656,y:640,w:128,h:16}
    ],
    tasks:[{id:'wiring',type:'wiring',x:192,y:176,label:'Fix wiring',room:'Electrical'},{id:'asteroids',type:'asteroids',x:1168,y:144,label:'Asteroid defense',room:'Weapons'},{id:'distributor',type:'distributor',x:192,y:768,label:'Calibrate distributor',room:'Reactor'},{id:'fuel',type:'fuel',x:1248,y:752,label:'Fuel engines',room:'Navigation'},{id:'coolant',type:'coolant',x:304,y:752,label:'Route lava coolant',room:'Reactor'},{id:'ores',type:'ores',x:1168,y:208,label:'Sort magma minerals',room:'Weapons'},{id:'seismic',type:'seismic',x:720,y:152,label:'Calibrate seismic sensor',room:'Security'}],
    repairs:[{kind:'lights',x:320,y:240,label:'Restore lights',room:'Electrical'},{kind:'reactor',x:224,y:672,label:'Stabilize reactor',room:'Reactor'},{kind:'comms',x:1168,y:672,label:'Restore communications',room:'Navigation'}],
    security:{x:720,y:144,label:'Security cameras'},emergency:{x:720,y:368,label:'Emergency meeting'},
    cameras:[{id:'magma-cam-lounge',name:'01 · Command platform',x:720,y:480,radius:370},{id:'magma-cam-west',name:'02 · West steel bridge',x:400,y:448,radius:370},{id:'magma-cam-east',name:'03 · East steel bridge',x:1008,y:464,radius:390},{id:'magma-cam-south',name:'04 · Southern bridge',x:720,y:640,radius:350}],
    vents:[{id:'magma-reactor',x:304,y:768},{id:'magma-power',x:288,y:240},{id:'magma-weapons',x:1216,y:224},{id:'magma-navigation',x:1296,y:768}]
  });

  // New mission decks have independent, collision-derived floorplans.
  function frontierMap(id,name,subtitle,accent,ice){
    const coords=ice?[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]]:
                     [[0,1],[1,0],[2,0],[1,1],[2,1],[3,1],[1,2],[2,2],[3,2]];
    const names=['Electrical','Security','Weapons','Reactor','Cafeteria','Navigation','MedBay',ice?'Cryo Lab':'Sonar Lab',ice?'Ice Storage':'Pressure Lab'];
    const colors=ice?['#435864','#405872','#425566','#3a5265','#496373','#496273','#4f676d','#496879','#435766']:['#2d4d51','#31575c','#3b5364','#354956','#3c6163','#315967','#426160','#315763','#3c5563'];
    const rooms=coords.map(([x,y],i)=>({name:names[i],x:96+x*384,y:80+y*320,w:288,h:256,color:colors[i]}));
    const width=ice?1328:1712,height=1056,corridors=[],doors=[];
    const edges=ice?[[0,1],[1,2],[0,3],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8]]:
                    [[0,3],[1,2],[1,3],[2,4],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8]];
    for(const [i,j] of edges){
      const a=rooms[i],b=rooms[j],horizontal=a.y===b.y;
      if(horizontal){const x=Math.min(a.x,b.x)+a.w-32,y=a.y+80;corridors.push({x,y,w:160,h:96});doors.push({id:id+'-'+i+'-'+j,x:x+72,y,w:16,h:96});}
      else{const x=a.x+96,y=Math.min(a.y,b.y)+a.h-32;corridors.push({x,y,w:96,h:128});doors.push({id:id+'-'+i+'-'+j,x,y:y+56,w:96,h:16});}
    }
    const taskTypes=['wiring','radar','asteroids','distributor','oxygen','starchart','samples',ice?'icefracture':'pressurelock',ice?'samplefilter':'coolant'];
    const taskLabels=['Restore power','Calibrate tracking array','Defend perimeter','Balance reactor','Mix oxygen','Plot return route','Analyze medical samples',ice?'Split ice samples':'Equalize pressure',ice?'Filter ice samples':'Route coolant'];
    const at=(i,dx=144,dy=128)=>({x:rooms[i].x+dx,y:rooms[i].y+dy});
    const tasks=rooms.map((r,i)=>({id:id+'-task-'+i,type:taskTypes[i],label:taskLabels[i],room:r.name,...at(i,72,72)}));
    tasks.push({id:id+'-task-extra1',type:'circuit',label:'Restore backup grid',room:names[7],...at(7,208,176)},{id:id+'-task-extra2',type:'decrypt',label:'Decode research log',room:names[8],...at(8,208,176)});
    const spawnPoints=[];for(let j=0;j<3;j++)for(let i=0;i<5;i++)spawnPoints.push(at(4,48+i*48,88+j*48));
    const roomColors=Object.fromEntries(rooms.map(r=>[r.name,[r.color,accent]]));
    return finishMap({id,name,subtitle,accent,description:ice?'Polar research complex. Connected outer ring and central operations deck.':'Deep ocean habitat. Branching pressure tunnels and two research wings.',width,height,playerRadius:16,
      theme:{background:ice?'#172a3b':'#061b27',floor:ice?'#3d5365':'#274b53',wall:'#849aa6',wallEdge:'#c9e3e9',grid:'#c1e9ff12',roomColors},
      visual:{kind:ice?'ice':'ocean',hullName:name,craters:[],solarArrays:[],engines:[]},rooms,corridors,doors,props:[],spawnPoints,tasks,
      repairs:[{kind:'lights',room:names[0],label:'Restore lights',...at(0,216,72)},{kind:'reactor',room:names[3],label:'Stabilize reactor',...at(3,216,72)},{kind:'comms',room:names[5],label:'Restore communications',...at(5,216,72)}],
      security:{...at(1,216,176),label:'Security cameras'},emergency:{...at(4,144,40),label:'Emergency meeting'},
      cameras:rooms.map((r,i)=>({id:id+'-cam-'+i,name:String(i+1).padStart(2,'0')+' · '+r.name,...at(i),radius:320})).slice(0,8),
      vents:[0,2,6,8].map(i=>({id:id+'-vent-'+i,...at(i,216,200)}))});
  }
  const AURORA_MAP=frontierMap('aurora','Aurora Station','Polar research complex','#9edcff',true);
  const ABYSS_MAP=frontierMap('abyss','Abyss Laboratory','Deep-sea research habitat','#75e8cf',false);
  const HANGAR_MAP=finishMap({
    id:'hangar',name:'Asterion Hangar',subtitle:'Pilot social hub',accent:'#79e6d9',width:960,height:640,playerRadius:16,
    theme:{background:'#07111d',floor:'#344955',wall:'#869dab',wallEdge:'#cde4e8',grid:'#b4d9e211',roomColors:{'Hangar Bay':['#3a4e5e','#79e6d9'],'Equipment':['#3d5260','#f6ca86'],'Operations':['#34485e','#83b7ff']}},
    visual:{kind:'hangar',engines:[],hullName:'ASTERION HUB'},
    rooms:[{name:'Hangar Bay',x:64,y:112,w:832,h:464,color:'#3a4e5e'},{name:'Equipment',x:64,y:32,w:256,h:144,color:'#3d5260'},{name:'Operations',x:640,y:32,w:256,h:144,color:'#34485e'}],
    corridors:[],doors:[],props:[{kind:'shuttle',x:624,y:320,w:192,h:192,solid:true},{kind:'cargoCrate',x:112,y:336,w:80,h:64,solid:true},{kind:'cargoCrate',x:208,y:352,w:64,h:64,solid:true},{kind:'cargoCrate',x:112,y:464,w:64,h:64,solid:true}],spawnPoints:[{x:480,y:400}],repairs:[],cameras:[],vents:[],
    security:{x:480,y:160,label:'Operations'},emergency:{x:480,y:544,label:'Return to menu'},
    tasks:[{id:'market',type:'hub',label:'ARMOR MARKET',room:'Equipment',x:176,y:192},{id:'armory',type:'hub',label:'WEAPON ARMORY',room:'Equipment',x:352,y:192},{id:'maps',type:'hub',label:'MAP SELECT',room:'Operations',x:608,y:192},{id:'story',type:'hub',label:'STORY CAMPAIGN',room:'Operations',x:784,y:192},{id:'play',type:'hub',label:'LAUNCH MISSION',room:'Hangar Bay',x:480,y:480}]});
  function createLobby(options={}){
    const p={id:'hub-human',name:options.name||'Pilot',color:options.color||'#69e4d2',role:'Crewmate',className:'Pilot',alive:true,human:true,x:960,y:800,vx:0,vy:0,facing:1,completed:[],stamina:100,skin:options.skin||'classic',hat:options.hat||'none',accessory:options.accessory||'none',pet:options.pet||'none'};
    const state={mode:'solo',gameMode:'lobby',mapId:'hangar',phase:'play',time:0,playerId:p.id,players:[p],bodies:[],done:0,total:0,cooldowns:{kill:0,sabotage:0,emergency:0},sabotage:null};
    const walls=HANGAR_MAP.walls;
    const hasLOS=(a,b)=>!walls.some(w=>segmentBlocked(a,b,w));
    function step(dt,input={}){dt=clamp(dt,0,.1);state.time+=dt;const x=input.blocked?0:Number(input.x)||0,y=input.blocked?0:Number(input.y)||0,n=Math.max(1,Math.hypot(x,y)),speed=input.sprint?400:270,blend=1-Math.exp(-(Math.hypot(x,y)>.01?30:42)*dt);if(input.blocked)p.vx=p.vy=0;
      p.vx+=(x/n*speed-p.vx)*blend;p.vy+=(y/n*speed-p.vy)*blend;
      if(Math.abs(x)>.01)p.facing=Math.sign(x);
      const steps=Math.max(1,Math.ceil(Math.hypot(p.vx,p.vy)*dt/8));for(let i=0;i<steps;i++){const px=p.x+p.vx*dt/steps;if(!walls.some(w=>touchesCircle({x:px,y:p.y},22,w)))p.x=px;else p.vx=0;const py=p.y+p.vy*dt/steps;if(!walls.some(w=>touchesCircle({x:p.x,y:py},22,w)))p.y=py;else p.vy=0;}
    }
    return {isLobby:true,map:HANGAR_MAP,state,human:p,upgradeLevels:{},step,getWalls:()=>walls,hasLOS,visionRadius:()=>1100,consumeEvents:()=>[],nearestInteraction:()=>HANGAR_MAP.tasks.filter(t=>dist(p,t)<=145&&hasLOS(p,t)).sort((a,b)=>dist(p,a)-dist(p,b))[0]||null};
  }

  const MAPS=Object.freeze({starship:STARSHIP_MAP,lunar:LUNAR_MAP,volcano:VOLCANO_MAP,aurora:AURORA_MAP,abyss:ABYSS_MAP});
  const getMap=id=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(MAPS,id)?MAPS[id]:STARSHIP_MAP;
  const MAP_CATALOG=Object.freeze(Object.values(MAPS).map(({id,name,subtitle,description,accent})=>Object.freeze({id,name,subtitle,description,accent})));
  const RANGE = {kill:76,report:145,use:114,vent:90,emergency:118};
  const COLORS = ['#f3b65e','#55bfd5','#a999ef','#e77c99','#75c7a0','#f08b62','#97b4db','#ec646b','#da404f','#e9dfc4','#4e83ff','#8f5e41','#c9eb58','#434956','#ce71db','#edabbb'];
  const NAMES = ['Nova','Echo','Pip','Vega','Orion','Kite','Sol','Atlas','Rune','Juno','Sable','Milo','Luna','Rex','Iris','Bolt','Comet','Zara'];
  const PLAYER_LIMITS = Object.freeze({min:3,max:15,default:7});
  const CLASSES=Object.freeze({
    Engineer:{team:'Crewmate',active:true,label:'REMOTE REPAIR',description:'Once per round, remotely restore lights or communications. Reactor must be repaired manually.'},
    Medic:{team:'Crewmate',active:true,label:'PROTECT',description:'Shield the nearest visible player within 150 units for 12 seconds. Blocks one elimination. Recharges in 35 seconds.'},
    Detective:{team:'Crewmate',active:true,label:'SCAN BODY',description:'Scan a nearby body for its room and age. Your verified scan appears in your private meeting evidence. Recharges in 15 seconds.'},
    Scout:{team:'Crewmate',active:false,label:'PASSIVE',description:'25% greater normal vision and faster stamina regeneration.'},
    Assassin:{team:'Impostor',active:false,label:'PASSIVE',description:'Elimination cooldown is reduced by 3 seconds.'},
    Saboteur:{team:'Impostor',active:false,label:'PASSIVE',description:'Sabotage cooldown is reduced by 12 seconds.'}
  });
  const className=p=>p?.className|| (p?.role==='Impostor'?'Saboteur':'Scout');
  const crewClasses=['Engineer','Medic','Detective','Scout'], impClasses=['Assassin','Saboteur'];
  const WEAPONS=Object.freeze({"blaster":{"id":"blaster","name":"Pulse Blaster","price":0,"damage":42,"boss":30,"range":320,"cooldown":0.85,"color":"#77f2dd","length":1,"width":1,"description":"Balanced starter sidearm."},"plasma":{"id":"plasma","name":"Plasma Rifle","price":120,"damage":28,"boss":22,"range":400,"cooldown":0.48,"color":"#70adff","length":1.35,"width":0.86,"description":"Rapid precision pulses."},"scatter":{"id":"scatter","name":"Nova Scattergun","price":260,"damage":75,"boss":55,"range":205,"cooldown":1.28,"color":"#ffc36b","length":0.86,"width":1.4,"description":"Heavy short-range energy burst."},"rail":{"id":"rail","name":"Ion Railgun","price":350,"damage":105,"boss":80,"range":620,"cooldown":2.0,"color":"#d39aff","length":1.65,"width":0.75,"description":"Long-range, slow charging cannon."},"blade":{"id":"blade","name":"Arc Blade","price":220,"damage":58,"boss":44,"range":112,"cooldown":0.62,"color":"#8fffc5","length":1,"width":1,"description":"Close-range energy sword."},"dual":{"id":"dual","name":"Twin Pulsers","price":300,"damage":24,"boss":18,"range":280,"cooldown":0.37,"color":"#ff95bf","length":0.77,"width":1,"description":"Fast paired energy pistols."}});
  const WEAPON_COLORS=Object.freeze({stock:null,cyan:'#69e4ef',gold:'#ffc46b',crimson:'#ff7186',violet:'#c4a0ff',ice:'#dcf6ff'});
  const weaponFor=id=>Object.prototype.hasOwnProperty.call(WEAPONS,id)?WEAPONS[id]:WEAPONS.blaster;
  const GAME_MODES=Object.freeze({
    classic:Object.freeze({name:'Classic',description:'Find the impostors, repair sabotages and vote them out.',seconds:0,grace:0}),
    hide:Object.freeze({name:'Hide & Seek',description:'One seeker. Hide for 180 seconds, or finish tasks to shorten the timer by 5 seconds each. No meetings or sabotage.',seconds:180,grace:18}),
    infection:Object.freeze({name:'Infection',description:'One hunter starts the infection. Caught survivors join the hunters. Survive until the 210-second timer ends.',seconds:210,grace:12}),
    rush:Object.freeze({name:'Task Rush',description:'No impostors. Work together to complete three tasks per player (shared quota) in four minutes.',seconds:240,grace:0}),
    escape:Object.freeze({name:'Escape the Ship',description:'Repair the escape systems (two tasks per player), then reach the evacuation pad before the five-minute countdown ends.',seconds:300,grace:0}),
    zombie:Object.freeze({name:'Zombie Survival',description:'Survive three waves of aliens. Q fires your short-range blaster at the nearest visible enemy. Stay together!',seconds:300,grace:0}),
    battle:Object.freeze({name:'Team Battle',description:'Red versus Blue. Q attacks nearby opponents; respawn automatically. First to 15 points wins, or lead when time expires.',seconds:240,grace:0}),
    boss:Object.freeze({name:'Boss Battle',description:'Cooperate to defeat a massive alien guardian. Q attacks, Shift dodges its warning circle. Defeat it before time expires.',seconds:240,grace:0})
  });
  const validGameMode=id=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(GAME_MODES,id);
  const gameModeOf=id=>validGameMode(id)?id:'classic';
  const impostorCount=n=>n>=12?3:n>=8?2:1;
  const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const rectArray = d => [d.x,d.y,d.w,d.h];
  function touchesCircle(p,r,wall) {
    const [x,y,w,h]=wall, qx=clamp(p.x,x,x+w), qy=clamp(p.y,y,y+h);
    return Math.hypot(p.x-qx,p.y-qy)<r;
  }
  function segmentBlocked(a,b,wall) {
    const [x,y,w,h]=wall; let lo=0,hi=1;
    for(const [p,d,min,max] of [[a.x,b.x-a.x,x,x+w],[a.y,b.y-a.y,y,y+h]]) {
      if(Math.abs(d)<1e-9) {if(p<min||p>max)return false; continue;}
      let t=(min-p)/d,u=(max-p)/d;if(t>u)[t,u]=[u,t];lo=Math.max(lo,t);hi=Math.min(hi,u);if(lo>hi)return false;
    }
    return true;
  }
  function create(options={}) {
    const MAP=getMap(options.mapId);
    const mode=options.mode==='online'?'online':'solo', online=mode==='online';
    const gameMode=gameModeOf(options.gameMode),classic=gameMode==='classic',chase=gameMode==='hide'||gameMode==='infection',rush=gameMode==='rush',escape=gameMode==='escape',battle=gameMode==='battle',zombie=gameMode==='zombie',boss=gameMode==='boss',combat=battle||zombie||boss,coopCombat=zombie||boss,rules=GAME_MODES[gameMode];
    const upgrades=Object.fromEntries(['boots','scanner','cooldown','sabotage','meeting'].map(id=>[id,classic&&!online&&Number.isInteger(options.upgradeLevels?.[id])?Math.max(0,Math.min(3,options.upgradeLevels[id])):0]));
    const level=(p,id)=>!online&&p?.id==='human'?upgrades[id]:0;
    const secureRandom=()=>{try {const a=new Uint32Array(1);global.crypto.getRandomValues(a);return a[0]/4294967296;}catch(_){return Math.random();}};
    let seed=(options.seed??Math.floor(secureRandom()*0xffffffff))>>>0;
    const random=()=>{let t=seed+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
    const rand=(a,b)=>a+random()*(b-a),choose=a=>a[Math.floor(random()*a.length)];
    const shuffled=a=>{const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;};
    const cleanName=name=>String(name||'Pilot').trim().slice(0,18)||'Pilot';
    const playerCount=options.playerCount===undefined?PLAYER_LIMITS.default:options.playerCount;
    if(!online&&(!Number.isInteger(playerCount)||playerCount<PLAYER_LIMITS.min||playerCount>PLAYER_LIMITS.max))throw new RangeError('Choose a whole number of players from 3 to 15.');
    const soloName=cleanName(options.name||'You'),soloColor=/^#[0-9a-f]{6}$/i.test(options.color||'')?options.color:'#69e4d2';
    const botNames=NAMES.filter(name=>name.toLowerCase()!==soloName.toLowerCase());
    const botColors=COLORS.filter(color=>color.toLowerCase()!==soloColor.toLowerCase());
    const members=online?(Array.isArray(options.members)?options.members:[]):[{id:'human',name:soloName,color:soloColor},...botNames.slice(0,playerCount-1).map((name,i)=>({id:'bot'+i,name,color:botColors[i]}))];
    if(online&&(members.length<PLAYER_LIMITS.min||members.length>PLAYER_LIMITS.max))throw new Error('Online rounds require 3–15 players.');
    if(new Set(members.map(m=>m.id)).size!==members.length||members.some(m=>typeof m.id!=='string'||!m.id||m.id.length>100||['__proto__','prototype','constructor'].includes(m.id)))throw new Error('Invalid player roster.');
    const localId=online?(options.localPlayerId||members[0].id):'human';
    if(!members.some(m=>m.id===localId))throw new Error('Local player is not in the roster.');
    const impostorIndices=new Set(shuffled(members.map((_,i)=>i)).slice(0,battle?Math.floor(members.length/2):rush||escape||coopCombat?0:chase?1:impostorCount(members.length)));
    const crewDeck=shuffled(crewClasses),impDeck=shuffled(impClasses);let crewIndex=0,impIndex=0;
    const botStyles=[{name:'Methodical',caution:.9,focus:.85,pace:255},{name:'Bold',caution:.25,focus:.55,pace:305},{name:'Social',caution:.65,focus:.5,pace:275},{name:'Quiet',caution:.8,focus:.75,pace:265},{name:'Curious',caution:.45,focus:.65,pace:290}];
    const spawnPoints=MAP.spawnPoints.map(p=>({...p}));
    const spawnRoom=MAP.rooms.find(r=>spawnPoints[0].x>=r.x&&spawnPoints[0].x<=r.x+r.w&&spawnPoints[0].y>=r.y&&spawnPoints[0].y<=r.y+r.h);
    if(spawnRoom)for(let y=spawnRoom.y+60;y<spawnRoom.y+spawnRoom.h-40&&spawnPoints.length<15;y+=64)for(let x=spawnRoom.x+60;x<spawnRoom.x+spawnRoom.w-40&&spawnPoints.length<15;x+=64){const p={x,y};if(!MAP.walls.some(w=>touchesCircle(p,MAP.playerRadius+4,w))&&spawnPoints.every(q=>dist(p,q)>=60))spawnPoints.push(p);}
    if(spawnPoints.length<15)throw new Error('Not enough safe spawn points.');
    const queues=new Map(),departed=[];let eventSequence=0;
    const state={mode,gameMode,modeRemaining:rules.seconds,headStart:rules.grace,modeSurvivors:members.length-(rush?0:chase?1:impostorCount(members.length)),modeInitial:members.length-(rush?0:chase?1:impostorCount(members.length)),modeHunters:chase?1:0,modeTarget:rush?members.length*3:escape?members.length*2:battle?15:zombie?3:boss?1:0,mapId:MAP.id,phase:'play',time:0,playerId:localId,players:[],bodies:[],done:0,total:0,cooldowns:{kill:5,sabotage:0,emergency:0},sabotage:null,meeting:null,ejection:null,result:null};
    let wallsCache=MAP.walls,navVersion=0,gridVersion=-1,walkable=[],decisionClock=0,observationClock=0;
    function actor(m,index) {
      const role=impostorIndices.has(index)?'Impostor':'Crewmate',controlled=online||m.id==='human',className=classic?(role==='Impostor'?impDeck[impIndex++%impDeck.length]:crewDeck[crewIndex++%crewDeck.length]):battle?(role==='Impostor'?'Red Team':'Blue Team'):escape?'Evacuation Crew':zombie?'Survivor':boss?'Guardian Hunter':rush?'Technician':gameMode==='hide'?(role==='Impostor'?'Seeker':'Runner'):(role==='Impostor'?'Infected':'Survivor');
      if(controlled)queues.set(m.id,[]);
      return {id:m.id,name:cleanName(m.name),color:/^#[0-9a-f]{6}$/i.test(m.color||'')?m.color:COLORS[index%COLORS.length],role,className,abilityCooldown:0,abilityCharges:className==='Engineer'?1:null,shieldUntil:0,observations:[],scans:[],alive:true,...spawnPoints[index],vx:0,vy:0,facing:1,stamina:100,sprintLocked:false,sprinting:false,
        completed:[],taskOrder:shuffled(MAP.tasks.map(t=>t.id)),work:0,workNeeded:rand(12,19),target:null,path:[],pathVersion:-1,planIn:0,thinkIn:rand(.1,1),killCooldown:chase?rules.grace:controlled?5:20,
        sabotageCooldown:controlled?0:rand(34,45),emergencyCooldown:0,emergencies:1+level(m,'meeting'),suspicions:{},seenKill:null,reportIntent:null,repairWork:0,human:controlled,bot:!controlled,
        room:'Cafeteria',activity:'Exploring',personality:controlled?null:botStyles[(index+Math.floor(seed%5))%botStyles.length],socialMemory:{},goalTask:null,input:{x:0,y:0,blocked:false,at:0},camerasActive:false,taskSession:null,knownDead:new Set(),lastChat:-Infinity};
    }
    state.players=members.map(actor);
    for(const p of state.players){p.weapon=(!online&&p.id===localId)?weaponFor(options.weapon).id:'blaster';p.weaponPaint=(!online&&p.id===localId&&Object.prototype.hasOwnProperty.call(WEAPON_COLORS,options.weaponPaint))?options.weaponPaint:'stock';p.weaponAttachment=(!online&&p.id===localId&&['none','scope','shroud'].includes(options.weaponAttachment))?options.weaponAttachment:'none';p.shotFlash=0;}
    const escapeTerminal=MAP.tasks[MAP.tasks.length-1];
    if(escape){state.escapePoint={x:escapeTerminal.x,y:escapeTerminal.y,room:escapeTerminal.room,label:'Escape pod'};state.escapeReady=false;state.escapedCount=0;}
    if(combat){state.enemies=[];state.wave=0;state.enemyCount=0;state.score={red:0,blue:0};state.bossHP=0;state.bossMaxHP=0;state.players.forEach(p=>{p.hp=100;p.maxHP=100;p.killCooldown=0;p.respawnShield=3;});}
    let enemySerial=0,waveDelay=1.5;
    const byId=id=>state.players.find(p=>p.id===id),alive=()=>state.players.filter(p=>p.alive),crew=()=>alive().filter(p=>p.role==='Crewmate');
    let human=byId(localId);
    const failure=message=>({ok:false,message});
    const success=message=>({ok:true,...message?{message}:{}});
    function emit(type,data={},recipientIds=null) {
      const event={type,...data,eventId:++eventSequence};
      for(const id of recipientIds||queues.keys()){const queue=queues.get(id);if(queue){queue.push(event);if(queue.length>128)queue.splice(0,queue.length-128);}}
    }
    const getWalls=()=>wallsCache;
    const hasLOS=(a,b)=>Number.isFinite(a?.x)&&Number.isFinite(a?.y)&&Number.isFinite(b?.x)&&Number.isFinite(b?.y)&&!wallsCache.some(w=>segmentBlocked(a,b,w));
    function visionRadius(p=human) {if(chase&&p.alive)return p.role==='Impostor'?380:720;return (online||chase||coopCombat)&&!p.alive?Math.hypot(MAP.width,MAP.height):state.sabotage?.kind==='lights'?(p.role==='Impostor'?650:180)*(1+.12*level(p,'scanner')):(p.role==='Impostor'?690:580)*(1+.12*level(p,'scanner'))*(className(p)==='Scout'?1.25:1);}
    const visible=(a,b,radius=visionRadius(a))=>dist(a,b)<=radius&&hasLOS(a,b);
    const roomAt=p=>MAP.rooms.find(r=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h)?.name||'Passage';
    function updateWalls() {const closed=new Set(state.sabotage?.kind==='doors'?state.sabotage.closedDoors:[]);wallsCache=MAP.walls.concat(MAP.doors.filter(d=>closed.has(d.id)).map(rectArray));navVersion++;}
    function camerasAllowed(p) {return p.camerasActive&&p.alive&&state.phase==='play'&&state.sabotage?.kind!=='comms'&&dist(p,MAP.security)<=RANGE.use+8&&hasLOS(p,MAP.security);}
    function setCamerasActive(active) {
      if(!active){human.camerasActive=false;return success();}if(!classic)return failure('Cameras are only available in Classic.');
      if(!validPlay()||dist(human,MAP.security)>RANGE.use+8||!hasLOS(human,MAP.security))return failure('Stand beside Security to use the cameras.');
      human.camerasActive=true;human.vx=human.vy=0;return success();
    }
    function setInput(id,input={}) {
      const p=byId(id);if(!p||!p.human)return failure('Player unavailable.');
      p.input={x:clamp(Number(input.x)||0,-1,1),y:clamp(Number(input.y)||0,-1,1),blocked:!!input.blocked,sprint:input.sprint===true,at:state.time};
      if(p.input.blocked)p.vx=p.vy=0;
      return success();
    }
    function move(p,dx,dy,dt,speed=192) {
      const n=Math.hypot(dx,dy);if(n>1){dx/=n;dy/=n;}
      const blend=1-Math.exp(-(n>.01?30:42)*dt);p.vx+=(dx*speed-p.vx)*blend;p.vy+=(dy*speed-p.vy)*blend;
      if(Math.abs(dx)>.01)p.facing=Math.sign(dx);
      const steps=Math.max(1,Math.ceil(Math.hypot(p.vx,p.vy)*dt/7));
      for(let k=0;k<steps;k++) {
        p.x+=p.vx*dt/steps;p.y+=p.vy*dt/steps;
        // Iterative circle-to-AABB minimum translation; remove inward velocity only.
        for(let pass=0;pass<2;pass++)for(const [x,y,w,h] of wallsCache) {
          let qx=clamp(p.x,x,x+w),qy=clamp(p.y,y,y+h),nx=p.x-qx,ny=p.y-qy,d=Math.hypot(nx,ny);
          if(d>=MAP.playerRadius)continue;
          if(d<1e-8){const edges=[p.x-x,x+w-p.x,p.y-y,y+h-p.y];const i=edges.indexOf(Math.min(...edges));[nx,ny]=[[-1,0],[1,0],[0,-1],[0,1]][i];p.x+=nx*edges[i];p.y+=ny*edges[i];d=0;}else{nx/=d;ny/=d;}
          p.x+=nx*(MAP.playerRadius-d+.001);p.y+=ny*(MAP.playerRadius-d+.001);
          const inward=p.vx*nx+p.vy*ny;if(inward<0){p.vx-=inward*nx;p.vy-=inward*ny;}
        }
      }
      if(n<.01&&Math.hypot(p.vx,p.vy)<.5){p.vx=0;p.vy=0;}
      p.x=clamp(p.x,MAP.playerRadius,MAP.width-MAP.playerRadius);
      p.y=clamp(p.y,MAP.playerRadius,MAP.height-MAP.playerRadius);
      p.room=roomAt(p);
    }
    const CELL=64,COLS=Math.ceil(MAP.width/CELL),ROWS=Math.ceil(MAP.height/CELL);
    function buildGrid() {
      if(gridVersion===navVersion)return;gridVersion=navVersion;walkable=Array(COLS*ROWS).fill(false);
      for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++) {
        const p={x:x*CELL+CELL/2,y:y*CELL+CELL/2};
        walkable[y*COLS+x]=p.x<MAP.width&&p.y<MAP.height&&!wallsCache.some(w=>touchesCircle(p,MAP.playerRadius+3,w));
      }
    }
    function nearestCell(p) {
      const cx=clamp(Math.floor(p.x/CELL),0,COLS-1),cy=clamp(Math.floor(p.y/CELL),0,ROWS-1);
      if(walkable[cy*COLS+cx])return cy*COLS+cx;
      let best=-1,d=Infinity;for(let y=Math.max(0,cy-4);y<=Math.min(ROWS-1,cy+4);y++)for(let x=Math.max(0,cx-4);x<=Math.min(COLS-1,cx+4);x++) {const i=y*COLS+x;if(walkable[i]){const a=Math.hypot(x*CELL+CELL/2-p.x,y*CELL+CELL/2-p.y);if(a<d){best=i;d=a;}}}return best;
    }
    function findPath(from,to) {
      buildGrid();const start=nearestCell(from),goal=nearestCell(to);if(start<0||goal<0)return [];
      const gx=goal%COLS,gy=Math.floor(goal/COLS),cost=new Float64Array(COLS*ROWS).fill(Infinity),prev=new Int32Array(COLS*ROWS).fill(-1),closed=new Uint8Array(COLS*ROWS),open=[start];cost[start]=0;
      const heuristic=i=>Math.hypot(i%COLS-gx,Math.floor(i/COLS)-gy);
      while(open.length) {
        let bi=0,bf=Infinity;for(let i=0;i<open.length;i++){const f=cost[open[i]]+heuristic(open[i]);if(f<bf){bi=i;bf=f;}}
        const cur=open.splice(bi,1)[0];if(closed[cur])continue;closed[cur]=1;if(cur===goal){const path=[];let v=goal;while(v!==start&&v>=0){path.push({x:(v%COLS)*CELL+CELL/2,y:Math.floor(v/COLS)*CELL+CELL/2});v=prev[v];}return path.reverse();}
        const x=cur%COLS,y=Math.floor(cur/COLS);
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++) {
          if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=COLS||ny>=ROWS)continue;const ni=ny*COLS+nx;if(!walkable[ni]||closed[ni])continue;
          if(dx&&dy&&(!walkable[y*COLS+nx]||!walkable[ny*COLS+x]))continue;
          const g=cost[cur]+(dx&&dy?Math.SQRT2:1);if(g<cost[ni]){cost[ni]=g;prev[ni]=cur;open.push(ni);}
        }
      }
      return [];
    }
    function walkTo(p,target,dt,speed=270) {
      if(!target){move(p,0,0,dt,speed);return;}
      p.planIn-=dt;
      if(p.planIn<=0||p.pathVersion!==navVersion||!p.target||dist(p.target,target)>64) {
        p.target={x:target.x,y:target.y};p.path=findPath(p,target);p.planIn=rand(.90,1.40);p.pathVersion=navVersion;
      }
      while(p.path.length&&dist(p,p.path[0])<22)p.path.shift();
      let aim=p.path[0];
      if(p.path.length>=2){const next=p.path[1],dx=next.x-p.x,dy=next.y-p.y,d=Math.hypot(dx,dy);
        if(d<210&&d>0){const r=MAP.playerRadius+5,nx=-dy/d*r,ny=dx/d*r;
          const clear=[-1,0,1].every(k=>hasLOS({x:p.x+nx*k,y:p.y+ny*k},{x:next.x+nx*k,y:next.y+ny*k}));
          if(clear){p.path.shift();aim=next;}
        }}
      if(dist(p,target)<95&&hasLOS(p,target))aim=target;
      if(!aim){move(p,0,0,dt,speed);return;}
      const d=dist(p,aim);move(p,d>4?(aim.x-p.x)/d:0,d>4?(aim.y-p.y)/d:0,dt,speed);
    }
    function updateProgress() {
      if(chase){state.modeSurvivors=crew().length;state.modeHunters=alive().filter(p=>p.role==='Impostor').length;}
      const allCrew=state.players.filter(p=>p.role==='Crewmate');state.done=allCrew.reduce((sum,p)=>sum+p.completed.length,0);
      state.total=rush||escape||combat?state.modeTarget:allCrew.reduce((sum,p)=>sum+(online||p.alive?MAP.tasks.length:p.completed.length),0);
    }
    function resultFor(id) {
      if(!state.result)return null;const p=byId(id)||departed.find(p=>p.id===id),victory=state.result.winner==='Crewmates'?p?.role==='Crewmate':state.result.winner==='Impostors'?p?.role==='Impostor':false;
      return {...state.result,victory,title:victory?'Mission complete':'Mission lost'};
    }
    function end(winner,reason) {
      if(state.phase==='end')return;state.phase='end';
      state.result={winner,victory:winner==='Crewmates'?byId(localId)?.role==='Crewmate':winner==='Impostors'?byId(localId)?.role==='Impostor':false,title:'Mission complete',reason,roles:[...state.players,...departed].map(p=>({id:p.id,name:p.name,role:p.role,className:p.className,color:p.color}))};
      state.result.title=state.result.victory?'Mission complete':'Mission lost';
      state.players.forEach(p=>{p.vx=p.vy=0;p.camerasActive=false;p.taskSession=null;});emit('end');
    }
    function checkWin(force=false) {
      if(state.phase==='end'||state.phase!=='play'&&!force)return;updateProgress();
      if(escape){state.escapeReady=state.done>=state.modeTarget||state.escapeReady;state.escapedCount=state.players.filter(p=>p.escaped).length;if(state.players.length&&state.escapedCount===state.players.length)return end('Crewmates','Everyone boarded the escape pod!');if(state.modeRemaining<=0)return end('Time','The evacuation window closed.');return;}
      if(battle){const {red,blue}=state.score;if(red>=15||blue>=15||state.modeRemaining<=0){const winner=red===blue?'Draw':red>blue?'Impostors':'Crewmates';return end(winner,'Final score: Red '+red+' - Blue '+blue+'.');}if(!state.players.some(p=>p.role==='Impostor')||!state.players.some(p=>p.role==='Crewmate'))return end(state.players.some(p=>p.role==='Impostor')?'Impostors':'Crewmates','The other team left the arena.');return;}
      if(coopCombat){if(!alive().length)return end('Time','The team was overwhelmed.');if(boss&&state.wave&&state.enemies.length===0)return end('Crewmates','The alien guardian has been defeated!');if(zombie&&state.wave===3&&state.enemies.length===0)return end('Crewmates','All three waves cleared!');if(state.modeRemaining<=0)return end('Time','The mission ran out of time.');return;}
      if(rush){if(state.done>=state.modeTarget)return end('Crewmates','The crew reached the shared task quota before time expired.');if(state.modeRemaining<=0)return end('Time','Time ran out before the shared task quota was reached.');return;}
      if(chase){if(state.modeHunters===0)return end('Crewmates','All hunters have left the round.');if(state.modeSurvivors===0)return end('Impostors',gameMode==='infection'?'Everyone has been infected.':'The seeker caught every runner.');if(state.modeRemaining<=0&&state.headStart<=0)return end('Crewmates','The survivors held out until time expired.');return;}
      const local=byId(localId);
      if(!online&&local&&!local.alive)return end(local.role==='Crewmate'?'Impostors':'Crewmates',local.role==='Crewmate'?'You were eliminated. Start another round to investigate again.':'You were ejected from the ship.');
      const living=alive(),imps=living.filter(p=>p.role==='Impostor').length,crews=living.length-imps;
      if(!imps)return end('Crewmates','The impostor is no longer aboard.');
      if(imps>=crews)return end('Impostors','The impostor has taken control of the ship.');
      if(state.total>0&&state.done>=state.total)return end('Crewmates','All crew tasks are complete.');
    }
    function validPlay(ghostTask=false) {return state.phase==='play'&&human&&(human.alive||classic&&online&&ghostTask&&human.role==='Crewmate');}
    function canObserveCamera(p,killer,victim) {return camerasAllowed(p)&&MAP.cameras.some(c=>dist(c,killer)<=c.radius&&dist(c,victim)<=c.radius&&hasLOS(c,killer)&&hasLOS(c,victim));}
    function killActor(killer,victim) {
      if(!killer.alive||!victim.alive||killer.role!=='Impostor'||victim.role!=='Crewmate'||killer.killCooldown>0||dist(killer,victim)>RANGE.kill||!hasLOS(killer,victim))return false;
      if(chase&&state.headStart>0)return false;
      if(gameMode==='infection'){
        victim.role='Impostor';victim.className='Infected';victim.taskSession=null;victim.camerasActive=false;victim.vx=victim.vy=0;victim.path=[];victim.target=null;victim.planIn=0;victim.chaseAI=null;victim.killCooldown=5;killer.killCooldown=5;
        emit('infection',{victimId:victim.id,killerId:killer.id,x:victim.x,y:victim.y,color:victim.color},[killer.id,victim.id]);emit('toast',{message:victim.name+' has joined the infected!'});checkWin();return true;
      }
      if(victim.shieldUntil>state.time){victim.shieldUntil=0;killer.killCooldown=8;emit('toast',{message:'A medic shield blocked an elimination.'},[killer.id,victim.id]);return false;}
      const observers=[];
      for(const p of alive()) {
        if(p.id===killer.id||p.id===victim.id)continue;
        const direct=visible(p,killer)&&visible(p,victim),camera=!direct&&canObserveCamera(p,killer,victim);
        if(!direct&&!camera)continue;
        p.seenKill={killerId:killer.id,victimId:victim.id,time:state.time,source:camera?'camera':'direct'};p.suspicions[killer.id]=10;observers.push(p.id);
        if(p.human)emit('evidence',{message:(camera?'Camera evidence: ':'You witnessed: ')+killer.name+' eliminated '+victim.name+'.',source:camera?'camera':'direct',killerId:killer.id,victimId:victim.id},[p.id]);
      }
      state.bodies.push({id:'body-'+victim.id,playerId:victim.id,name:victim.name,x:victim.x,y:victim.y,color:victim.color,createdAt:state.time});
      victim.alive=false;victim.vx=victim.vy=0;victim.camerasActive=false;victim.taskSession=null;victim.input={x:0,y:0,blocked:false,at:state.time};killer.killCooldown=chase?5:Math.max(6,18-3*level(killer,'cooldown')-(className(killer)==='Assassin'?3:0));
      emit('kill',{victimId:victim.id,killerId:killer.id,x:victim.x,y:victim.y,color:victim.color},[killer.id,victim.id,...observers]);
      if((online||chase)&&victim.human)emit('death',{message:chase?'You were caught! Spectate until the round ends.':'You are a ghost. Finish your tasks to help the crew; living players cannot see you.'},[victim.id]);
      checkWin();return true;
    }
    function kill() {
      if(combat)return combatAttack(human);
      if(chase&&state.headStart>0)return failure('Wait until the head start ends.');
      if(!validPlay()||human.role!=='Impostor')return failure('Only a living impostor can eliminate crew.');
      if(human.killCooldown>0)return failure('Eliminate recharges in '+Math.ceil(human.killCooldown)+'s.');
      const target=crew().filter(p=>dist(human,p)<=RANGE.kill&&hasLOS(human,p)).sort((a,b)=>dist(human,a)-dist(human,b))[0];
      if(!target)return failure('Get closer to a crewmate with a clear line of sight.');return killActor(human,target)?success():failure('A medic shield blocked your elimination.');
    }
    function triggerSabotage(actor,kind) {
      if(!classic)return failure('Sabotage is only available in Classic.');
      if(!['lights','reactor','comms','doors'].includes(kind))return failure('Unknown sabotage.');
      if(state.sabotage)return failure('A sabotage is already active.');
      const closedDoors=kind==='doors'?MAP.doors.filter(d=>!alive().some(p=>touchesCircle(p,MAP.playerRadius+8,rectArray(d)))).map(d=>d.id):[];
      state.sabotage={kind,remaining:kind==='reactor'?90:kind==='doors'?12:null,elapsed:0,repairProgress:0,closedDoors,by:actor.id};actor.sabotageCooldown=Math.max(12,42-6*level(actor,'sabotage')-(className(actor)==='Saboteur'?12:0));
      state.players.forEach(p=>{p.repairWork=0;p.pathVersion=-1;});updateWalls();emit('sabotage',{kind,active:true});return success();
    }
    function sabotage(kind) {
      if(!validPlay()||human.role!=='Impostor')return failure('Only a living impostor can sabotage.');
      if(human.sabotageCooldown>0)return failure('Sabotage recharges in '+Math.ceil(human.sabotageCooldown)+'s.');return triggerSabotage(human,kind);
    }
    function clearSabotage(reason='repaired') {
      const kind=state.sabotage?.kind;if(!kind)return;state.sabotage=null;
      state.players.forEach(p=>{p.repairWork=0;p.pathVersion=-1;if(p.taskSession?.repair===kind)p.taskSession=null;});updateWalls();emit(reason==='repaired'?'repaired':'sabotage',{kind,active:false});
    }
    function useAbility(p=human) {
      if(escape)return evacuate(p);
      if(state.phase!=='play'||!p?.alive)return failure('Abilities require a living player in a running round.');
      const c=CLASSES[className(p)];if(!c?.active)return failure('Your class bonus is always active.');
      if(p.abilityCooldown>0)return failure('Ability recharges in '+Math.ceil(p.abilityCooldown)+'s.');
      if(p.className==='Engineer'){
        if(p.abilityCharges<1)return failure('Remote repair already used this round.');
        if(!['lights','comms'].includes(state.sabotage?.kind))return failure('Remote repair only works during lights or communications sabotage.');
        p.abilityCharges--;clearSabotage();emit('toast',{message:'Engineer restored the system remotely.'},[p.id]);return success('Remote repair successful.');
      }
      if(p.className==='Medic'){
        const target=alive().filter(q=>q.id!==p.id&&dist(p,q)<=150&&hasLOS(p,q)&&q.shieldUntil<=state.time).sort((a,b)=>dist(p,a)-dist(p,b))[0];
        if(!target)return failure('Stand near another unshielded living player.');
        target.shieldUntil=state.time+12;p.abilityCooldown=35;emit('toast',{message:'A medic protected you for 12 seconds.'},[target.id]);return success('Protected '+target.name+' for 12 seconds.');
      }
      if(p.className==='Detective'){
        const body=state.bodies.filter(b=>dist(p,b)<=180&&hasLOS(p,b)).sort((a,b)=>dist(p,a)-dist(p,b))[0];
        if(!body)return failure('Move close to a visible body to scan it.');
        const clue=body.name+' - '+roomAt(body)+' - found about '+Math.max(0,Math.round(state.time-body.createdAt))+'s after elimination.';
        p.scans.push({id:body.playerId,text:clue});p.scans=p.scans.slice(-8);p.abilityCooldown=15;return success(clue);
      }
      return failure('Unknown class.');
    }
    function recordObservations(){
      const living=alive();for(const p of living){
        if(p.bot){for(const id of Object.keys(p.suspicions)){if(p.seenKill?.killerId!==id)p.suspicions[id]=Math.max(0,p.suspicions[id]-.12);}}
        for(const q of living)if(p.id!==q.id&&visible(p,q)){
          const sight={id:q.id,name:q.name,room:roomAt(q),time:state.time};p.observations=p.observations.filter(o=>o.id!==q.id&&state.time-o.time<90);p.observations.push(sight);p.observations=p.observations.slice(-14);
          if(p.bot){const m=p.socialMemory[q.id]||{encounters:0,at:-100,working:0};if(state.time-m.at>5)m.encounters++;m.at=state.time;m.room=sight.room;if(q.activity==='Working')m.working=Math.min(20,m.working+1);p.socialMemory[q.id]=m;}
        }
      }
    }
    function meetingNotes(p){return {sightings:p.observations.filter(o=>state.time-o.time<90).map(o=>({...o})),scans:p.scans.map(o=>({...o})),witness:p.seenKill?{name:byId(p.seenKill.killerId)?.name||'Unknown',victim:byId(p.seenKill.victimId)?.name||'Unknown',source:p.seenKill.source}:null};}
    function openTask(id) {
      if(combat||human.escaped)return failure('Tasks are unavailable in this mode or after boarding.');
      if(gameMode==='infection'||chase&&human.role==='Impostor')return failure('Tasks are not available for this role in this mode.');
      if(!validPlay(true))return failure('Tasks are unavailable now.');
      const terminal=MAP.tasks.find(t=>t.id===id);if(!terminal)return failure('Unknown task.');
      if(human.role==='Crewmate'&&human.completed.includes(id))return failure('This task is already complete.');
      if(dist(human,terminal)>RANGE.use||(human.alive&&!hasLOS(human,terminal)))return failure('Stand beside the task terminal.');
      human.taskSession={id,at:state.time};human.vx=human.vy=0;return success();
    }
    function openRepair(kind) {
      if(!validPlay())return failure('Only living players can repair systems.');
      const terminal=MAP.repairs.find(t=>t.kind===kind);if(!terminal||state.sabotage?.kind!==kind)return failure('This system is already online.');
      if(dist(human,terminal)>RANGE.use||!hasLOS(human,terminal))return failure('Stand beside the repair panel.');
      human.taskSession={repair:kind,at:state.time};human.vx=human.vy=0;return success();
    }
    function cancelTask(){human.taskSession=null;return success();}
    function repair(kind) {
      if(!validPlay())return failure('Repairs are unavailable now.');
      const terminal=MAP.repairs.find(t=>t.kind===kind);if(state.sabotage?.kind!==kind||!terminal)return failure('This system is already online.');
      if(dist(human,terminal)>RANGE.use||!hasLOS(human,terminal))return failure('Stand beside the repair panel.');
      if(human.taskSession?.repair!==kind||(online&&state.time-human.taskSession.at<({lights:.15,comms:.8,reactor:3.5}[kind]||0)))return failure('Finish the repair controls first.');
      clearSabotage();return success('System restored.');
    }
    function completeTask(id) {
      if(combat||human.escaped)return failure('Tasks are unavailable.');
      if(gameMode==='infection'||chase&&human.role==='Impostor')return failure('Tasks are not available for this role in this mode.');
      if(!validPlay(true))return failure('Tasks are unavailable now.');
      const terminal=MAP.tasks.find(t=>t.id===id);if(!terminal)return failure('Unknown task.');
      if(human.role==='Crewmate'&&human.completed.includes(id))return failure('This task is already complete.');
      if(dist(human,terminal)>RANGE.use||(human.alive&&!hasLOS(human,terminal)))return failure('You moved away from the task station.');
      if(online&&(human.taskSession?.id!==id||state.time-human.taskSession.at<({wiring:.2,asteroids:2.5,distributor:.25,fuel:1.8,starchart:.35,shields:1.2,cargo:.4,solar:.35,samples:.4,oxygen:.5,coolant:.4,ores:.4,seismic:.6,decrypt:.9,circuit:.7,pressurelock:1.2,samplefilter:.8,radar:1.2,dronepath:.8,pulseroute:.2,valveorder:.2,dockship:.2,fusefit:.2,loadmass:.2,growlight:.2,roverrepair:.2,vitals:.2,excavate:.2,patchseal:.2,landcraft:.2,icefracture:.2,oreweight:.2,furnace:.2,crystal:.2,geartrain:.2,conveyor:.2,battery:.2}[terminal.type]||.25)))return failure('Finish the task controls first.');
      human.taskSession=null;if(human.role==='Impostor')return success('Cover assignment finished.');
      human.completed.push(id);if(gameMode==='hide')state.modeRemaining=Math.max(0,state.modeRemaining-5);emit('task',{id},[human.id]);checkWin();return success('Task complete.');
    }
    function startMeeting(caller,body) {
      if(!classic)return false;
      if(state.phase!=='play')return false;if(state.sabotage?.kind==='doors')clearSabotage('expired');
      const players=state.players.map(({id,name,color,alive,skin,hat,accessory,pet})=>({id,name,color,alive,skin,hat,accessory,pet}));
      const meeting={caller:caller.name,reason:body?'Body reported':'Emergency meeting',remaining:online?75:45,elapsed:0,players,votes:{},messages:[],bodyId:body?.playerId||null,bodyRoom:body?roomAt(body):null,bodyName:body?.name||null,evidence:[],pendingStatements:[]};
      const add=(p,text)=>meeting.messages.push({speaker:p.id,name:p.name,text,color:p.color,time:state.time});
      add(caller,body?'I found '+body.name+' in '+roomAt(body)+'.':'I called an emergency meeting. Let’s compare what we saw.');
      if(!online){
        for(const [i,p] of shuffled(alive().filter(p=>p.bot)).entries()){
          p.voteAt=rand(18,30);let text,claim=null;
          if(p.role==='Crewmate'&&p.seenKill&&byId(p.seenKill.killerId)?.alive){text='I witnessed '+byId(p.seenKill.killerId).name+' eliminate '+(byId(p.seenKill.victimId)?.name||'a crewmate')+'.';claim={speaker:p.id,suspect:p.seenKill.killerId,source:p.seenKill.source||'direct'};}
          else if(p.role==='Crewmate'&&body&&p.className==='Detective'&&p.scans.some(o=>o.id===body.playerId)){text='My scan: '+p.scans.find(o=>o.id===body.playerId).text;}
          else if(p.role==='Crewmate'&&body&&visible(p,body,260)){const near=alive().find(q=>q.id!==p.id&&q.id!==caller.id&&dist(q,body)<145&&hasLOS(p,q));if(near){p.suspicions[near.id]=(p.suspicions[near.id]||0)+2;text='I noticed '+near.name+' near the body, but did not see the attack.';}}
          if(!text){const recent=p.observations.filter(o=>state.time-o.time<30&&byId(o.id)?.alive).at(-1);text=recent?'I last saw '+recent.name+' in '+recent.room+'. That is only a sighting.':'I was in '+roomAt(p)+'. I have no clear evidence.';}
          meeting.pendingStatements.push({at:1+i*.95,speaker:p.id,text,claim});
        }
      }
      state.meeting=meeting;state.phase='meeting';state.players.forEach(p=>{p.vx=p.vy=0;p.camerasActive=false;p.taskSession=null;p.reportIntent=null;p.impostorAI=null;p.input={x:0,y:0,blocked:false,at:state.time};for(const q of state.players)if(!q.alive)p.knownDead.add(q.id);});emit('meeting');return true;
    }
    function report() {
      if(!classic)return failure('This action is only available in Classic.');
      if(!validPlay())return failure('Only living players can report.');if(state.sabotage?.kind==='reactor')return failure('Stabilize the reactor before calling a meeting.');
      const body=state.bodies.filter(b=>dist(human,b)<=RANGE.report&&hasLOS(human,b)).sort((a,b)=>dist(human,a)-dist(human,b))[0];if(!body)return failure('No body is in reporting range.');startMeeting(human,body);return success();
    }
    function emergency() {
      if(!classic)return failure('This action is only available in Classic.');
      if(!validPlay())return failure('Only living players can call a meeting.');if(state.sabotage?.kind==='reactor')return failure('Stabilize the reactor first.');
      if(human.emergencies<=0)return failure('Your emergency meeting has been used.');if(human.emergencyCooldown>0)return failure('Wait '+Math.ceil(human.emergencyCooldown)+'s before calling another meeting.');
      if(dist(human,MAP.emergency)>RANGE.emergency||!hasLOS(human,MAP.emergency))return failure('Go to the emergency button in Cafeteria.');human.emergencies--;startMeeting(human,null);return success();
    }
    function castVote(id) {
      const m=state.meeting;if(state.phase!=='meeting'||!m||!human.alive)return failure('Voting is closed for you.');if(m.elapsed<8)return failure('Review the evidence before voting.');if(m.votes[human.id])return failure('Your vote is already recorded.');
      if(id!=='skip'&&!byId(id)?.alive)return failure('Choose a living player or skip.');m.votes[human.id]=id;return success('Vote recorded.');
    }
    function sendChat(text) {
      if(state.phase!=='meeting'||!state.meeting||!human.alive)return failure('Only living players can chat during meetings.');
      if(state.time-human.lastChat<.4)return failure('Please wait a moment before sending another message.');
      const clean=String(text).trim().slice(0,180);if(!clean)return failure('Enter a message.');human.lastChat=state.time;state.meeting.messages.push({speaker:human.id,name:human.name,text:clean,color:human.color,time:state.time});if(state.meeting.messages.length>120)state.meeting.messages.shift();return success();
    }
    function botVote(p) {
      const m=state.meeting;if(p.role==='Impostor'){const suspects=alive().filter(q=>q.role==='Crewmate');return !suspects.length||random()<.65?'skip':choose(suspects).id;}
      if(p.seenKill&&byId(p.seenKill.killerId)?.alive)return p.seenKill.killerId;
      const evidence=m.evidence.filter(e=>e.suspect!==p.id&&byId(e.suspect)?.alive);if(evidence.length&&random()<.72+(p.personality?.caution??.5)*.20){const counts={};for(const e of evidence)counts[e.suspect]=(counts[e.suspect]||0)+1;const strongest=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]||(p.suspicions[b]||0)-(p.suspicions[a]||0))[0];if(strongest)return strongest;}
      const suspects=Object.entries(p.suspicions).filter(([id,score])=>score>=5&&byId(id)?.alive).sort((a,b)=>b[1]-a[1]);return suspects.length?suspects[0][0]:'skip';
    }
    function resolveMeeting() {
      const m=state.meeting,counts={};for(const vote of Object.values(m.votes))counts[vote]=(counts[vote]||0)+1;
      const sorted=Object.entries(counts).sort((a,b)=>b[1]-a[1]);let id=sorted[0]?.[0];if(!id||id==='skip'||sorted[0][1]===(sorted[1]?.[1]??-1))id=null;
      const target=id?byId(id):null;if(target){target.alive=false;target.taskSession=null;target.camerasActive=false;for(const p of state.players)p.knownDead.add(target.id);if(online)emit('death',{message:'You were ejected. Finish your tasks as a ghost to help your team.'},[target.id]);}
      state.ejection={name:target?.name||null,id:target?.id||null,skipped:!target,remaining:3.5,votes:{...m.votes},counts};state.bodies=[];state.phase='eject';emit('eject',{name:target?.name||null,id:target?.id||null,skipped:!target});
    }
    function useVent() {
      if(!classic)return failure('This action is only available in Classic.');
      if(!validPlay()||human.role!=='Impostor')return failure('Only living impostors can use vents.');const i=MAP.vents.findIndex(v=>dist(human,v)<=RANGE.vent&&hasLOS(human,v));if(i<0)return failure('Stand beside a vent.');
      const v=MAP.vents[(i+1)%MAP.vents.length];human.x=v.x;human.y=v.y;human.vx=human.vy=0;human.taskSession=null;emit('toast',{message:'Vented to '+roomAt(v)+'.'},[human.id]);return success();
    }
    function evacuate(p){
      if(!escape||!validPlay()||p.escaped)return failure('Evacuation unavailable.');
      if(!state.escapeReady)return failure('Repair the escape systems first.');
      if(dist(p,state.escapePoint)>RANGE.use||!hasLOS(p,state.escapePoint))return failure('Move to the marked escape pod.');
      p.escaped=true;p.vx=p.vy=0;p.taskSession=null;emit('toast',{message:p.name+' boarded the escape pod.'});checkWin();return success('Boarded the pod!');
    }
    function spawnWave(){
      state.wave++;const count=boss?1:state.wave*2+Math.ceil(members.length/4);const maxHP=boss?320+members.length*95:65+state.wave*15;
      const sites=MAP.tasks.filter(t=>state.players.every(p=>dist(p,t)>350));const pool=sites.length?sites:MAP.tasks;
      state.enemies=Array.from({length:count},(_,i)=>{const t=pool[(i+state.wave*3)%pool.length];return {id:'alien-'+(++enemySerial),x:t.x,y:t.y,vx:0,vy:0,hp:maxHP,maxHP,boss,stage:1,attackIn:2,warning:0,planIn:0,path:[],pathVersion:-1,target:null};});
      state.enemyCount=count;if(boss){state.bossMaxHP=state.bossHP=maxHP;state.bossStage=1;}emit('toast',{message:boss?'Alien guardian detected!':'Wave '+state.wave+' / 3 incoming!'});
    }
    function combatAttack(p){
      if(state.phase!=='play'||!p?.alive||p.killCooldown>0)return failure('Blaster is recharging.');
      const targets=battle?alive().filter(q=>q.role!==p.role&&q.respawnShield<=0):state.enemies;
      const weapon=weaponFor(p.weapon);const q=targets.filter(q=>dist(p,q)<=weapon.range&&hasLOS(p,q)).sort((a,b)=>dist(p,a)-dist(p,b))[0];
      if(!q)return failure('No opponent in blaster range.');
      p.killCooldown=weapon.cooldown;p.shotFlash=.16;q.hp=Math.max(0,q.hp-(battle?(online?34:Math.round(weapon.damage*.81)):boss?weapon.boss:weapon.damage));
      if(boss&&q.hp>0){const stage=q.hp/q.maxHP<=.33?3:q.hp/q.maxHP<=.67?2:1;if(stage>q.stage){q.stage=stage;state.bossStage=stage;q.attackIn=Math.min(q.attackIn,.6);emit('toast',{message:stage===2?'PHASE II · GUARDIAN EVOLVED':'PHASE III · GUARDIAN OVERDRIVE'});}}
      emit('combat',{x:q.x,y:q.y,color:battle?(p.role==='Impostor'?'#ff6b80':'#6fa8ff'):'#ffda80'},[p.id]);
      if(q.hp<=0){if(battle){state.score[p.role==='Impostor'?'red':'blue']++;const spawn=spawnPoints[state.players.indexOf(q)%spawnPoints.length];Object.assign(q,spawn,{hp:100,vx:0,vy:0,respawnShield:3,path:[],target:null,planIn:0});emit('toast',{message:p.name+' scored a point!'});}
      else {state.enemies=state.enemies.filter(e=>e!==q);state.enemyCount=state.enemies.length;}}
      if(boss)state.bossHP=state.enemies[0]?.hp||0;checkWin();return success();
    }
    function tickCombatBot(p,dt){
      const q=(battle?alive().filter(q=>q.role!==p.role&&q.respawnShield<=0):state.enemies).sort((a,b)=>dist(p,a)-dist(p,b))[0];
      if(!q){move(p,0,0,dt,270);return;}
      if(q.warning>0&&dist(p,q)<260){const safe=MAP.tasks.filter(t=>dist(q,t)>330).sort((a,b)=>dist(p,a)-dist(p,b))[0];if(safe){walkTo(p,safe,dt,420);return;}}
      if(dist(p,q)<weaponFor(p.weapon).range*.89&&hasLOS(p,q)){move(p,0,0,dt,270);if(p.killCooldown<=0)combatAttack(p);}else walkTo(p,q,dt,320);
    }
    function tickCombat(dt){
      if(!coopCombat)return;
      if(!state.enemies.length){if(state.wave<(boss?1:3)){waveDelay-=dt;if(waveDelay<=0){spawnWave();waveDelay=4;}}return;}
      for(const e of state.enemies){const stage=e.boss?(e.stage||1):1,attackRadius=240+(stage-1)*32;const target=alive().sort((a,b)=>dist(e,a)-dist(e,b))[0];if(!target)break;e.attackIn-=dt;
        if(e.warning>0){e.warning-=dt;move(e,0,0,dt,0);if(e.warning<=0){for(const p of alive())if(dist(e,p)<attackRadius&&hasLOS(e,p))damage(p,27+stage*7);e.attackIn=3.8-stage*.55;}continue;}
        if(dist(e,target)<(boss?205:75)&&hasLOS(e,target)){move(e,0,0,dt,0);if(e.attackIn<=0){if(boss)e.warning=1.4-stage*.15;else{damage(target,18);e.attackIn=1.4;}}}else walkTo(e,target,dt,boss?165+stage*30:220+state.wave*18);
      }
    }
    function damage(p,amount){if(p.respawnShield>0)return;p.hp=Math.max(0,p.hp-amount);if(!p.hp){p.alive=false;p.vx=p.vy=0;p.taskSession=null;emit('death',{message:'You were defeated. Spectate your surviving team.'},[p.id]);}else emit('toast',{message:'Hit! '+p.hp+' HP remaining.'},[p.id]);}
    function nearestInteraction() {
      if(!validPlay(true))return null;const candidates=[];if(!classic){if(combat||human.escaped)return null;if(escape&&state.escapeReady&&dist(human,state.escapePoint)<=RANGE.use&&hasLOS(human,state.escapePoint))return {...state.escapePoint,kind:'escape',label:'Board escape pod'};if(gameMode==='infection'||human.role==='Impostor')return null;return MAP.tasks.filter(t=>!human.completed.includes(t.id)&&dist(human,t)<=RANGE.use&&hasLOS(human,t)).sort((a,b)=>dist(human,a)-dist(human,b)).map(t=>({...t,kind:'task'}))[0]||null;}
      if(human.alive){const repairPanel=MAP.repairs.find(t=>t.kind===state.sabotage?.kind);if(repairPanel)candidates.push({...repairPanel,kind:'repair',id:repairPanel.kind,type:repairPanel.kind,priority:0});candidates.push({...MAP.security,kind:'security',priority:1},{...MAP.emergency,kind:'emergency',priority:2});}
      for(const t of MAP.tasks)if(!human.completed.includes(t.id)||human.role==='Impostor')candidates.push({...t,kind:'task',priority:3});
      if(human.alive&&human.role==='Impostor')for(const v of MAP.vents)candidates.push({...v,kind:'vent',label:'Travel through vent',priority:4});
      return candidates.filter(t=>dist(human,t)<=(t.kind==='vent'?RANGE.vent:RANGE.use)&&(!human.alive||hasLOS(human,t))).sort((a,b)=>a.priority-b.priority||dist(human,a)-dist(human,b))[0]||null;
    }
    function tickSurvivor(p,dt){
      const seen=alive().filter(q=>q.role==='Impostor'&&visible(p,q)).sort((a,b)=>dist(p,a)-dist(p,b))[0];
      const ai=p.escapeAI||(p.escapeAI={goal:null,until:0,think:0});ai.think-=dt;
      if(seen&&dist(p,seen)<690&&state.headStart<=0){
        if(ai.think<=0||!ai.goal||dist(p,ai.goal)<70){ai.think=1.1;ai.until=state.time+3.5;
          const pool=MAP.tasks.concat(MAP.vents).filter(t=>dist(p,t)>180&&dist(p,t)<1600);
          ai.goal=(pool.length?pool:MAP.tasks).map(t=>({t,score:dist(t,seen)-dist(p,t)*.30+rand(0,100)})).sort((a,b)=>b.score-a.score)[0].t;p.planIn=0;}
        p.activity='Escaping';p.work=0;walkTo(p,ai.goal,dt,360);return;
      }
      if(ai.goal&&state.time<ai.until&&dist(p,ai.goal)>55){walkTo(p,ai.goal,dt,330);return;}
      if(gameMode==='infection'){
        if(!ai.goal||dist(p,ai.goal)<55||state.time>ai.until){ai.goal=choose(MAP.tasks);ai.until=state.time+rand(9,18);p.planIn=0;}
        p.activity='Searching for cover';walkTo(p,ai.goal,dt,295);return;
      }
      const t=MAP.tasks.filter(t=>!p.completed.includes(t.id)).sort((a,b)=>dist(p,a)-dist(p,b))[0];
      if(t){p.activity='Working';if(dist(p,t)<40&&hasLOS(p,t)){move(p,0,0,dt,270);p.work+=dt;if(p.work>=p.workNeeded){p.completed.push(t.id);p.work=0;p.workNeeded=rand(9,15);state.modeRemaining=Math.max(0,state.modeRemaining-5);}}else{p.work=0;walkTo(p,t,dt,295);}return;}
      if(!ai.goal||dist(p,ai.goal)<50||state.time>ai.until){ai.goal=choose(MAP.tasks);ai.until=state.time+12;}walkTo(p,ai.goal,dt,295);
    }
    function tickHunter(p,dt){
      if(state.headStart>0){move(p,0,0,dt,0);return;}
      const ai=p.chaseAI||(p.chaseAI={goal:null,until:0,seen:null});
      const target=crew().filter(q=>visible(p,q)).sort((a,b)=>dist(p,a)-dist(p,b))[0];
      if(target){ai.goal={x:target.x,y:target.y};ai.until=state.time+4;ai.seen=target.id;p.activity='Hunting';if(p.killCooldown<=0&&dist(p,target)<=RANGE.kill){killActor(p,target);ai.goal=null;return;}walkTo(p,target,dt,390);return;}
      if(!ai.goal||state.time>ai.until||dist(p,ai.goal)<65){const candidates=MAP.tasks.filter(t=>t!==ai.goal&&dist(p,t)>250);ai.goal=choose(candidates.length?candidates:MAP.tasks);ai.until=state.time+rand(12,20);ai.seen=null;p.planIn=0;}
      p.activity='Searching';walkTo(p,ai.goal,dt,350);
    }
    function tickCrew(p,dt) {
      if(combat)return tickCombatBot(p,dt);if(escape&&state.escapeReady){if(dist(p,state.escapePoint)<=RANGE.use&&hasLOS(p,state.escapePoint)){const prev=human;human=p;evacuate(p);human=prev;}else walkTo(p,state.escapePoint,dt,330);return;}if(chase)return tickSurvivor(p,dt);
      if(p.className==='Engineer'&&p.abilityCharges>0&&['lights','comms'].includes(state.sabotage?.kind)&&state.sabotage.elapsed>18)useAbility(p);
      if(p.className==='Medic'&&p.abilityCooldown<=0&&state.time>10&&random()<dt*.35)useAbility(p);
      const sabotage=state.sabotage,repairPanel=MAP.repairs.find(t=>t.kind===sabotage?.kind);
      if(repairPanel) {
        const delay=sabotage.kind==='reactor'?4:sabotage.kind==='lights'?7:12;
        const responders=crew().filter(q=>!q.human).sort((a,b)=>dist(a,repairPanel)-dist(b,repairPanel)).slice(0,2);
        if(sabotage.elapsed>delay&&responders.includes(p)) {
          p.activity='Repairing '+sabotage.kind;walkTo(p,repairPanel,dt);
          if(dist(p,repairPanel)<46&&hasLOS(p,repairPanel)){p.repairWork+=dt;sabotage.repairProgress=Math.max(sabotage.repairProgress,p.repairWork/7);if(p.repairWork>=7)clearSabotage();}else p.repairWork=0;
          return;
        }
      }
      p.repairWork=0;
      if(state.sabotage?.kind!=='reactor') {
        const body=state.bodies.find(b=>state.time-b.createdAt>2.8&&dist(p,b)<120&&visible(p,b));
        if(body) {
          if(p.className==='Detective'&&p.abilityCooldown<=0)useAbility(p);
          p.activity='Reporting a body';move(p,0,0,dt,270);
          if(p.reportIntent?.bodyId!==body.id)p.reportIntent={bodyId:body.id,wait:rand(1.0,2.3)};
          p.reportIntent.wait-=dt;if(p.reportIntent.wait<=0)startMeeting(p,body);return;
        }
      }
      p.reportIntent=null;
      if(!p.goalTask||p.completed.includes(p.goalTask)){
        const style=p.personality||{focus:.7,caution:.5};const remaining=p.taskOrder.filter(id=>!p.completed.includes(id)).map((id,i)=>({id,i,t:MAP.tasks.find(t=>t.id===id)})).filter(q=>q.t);
        const ranked=remaining.map(q=>({id:q.id,score:dist(p,q.t)*style.focus+q.i*145*(1-style.focus)+220*state.players.filter(other=>other!==p&&other.alive&&other.bot&&other.goalTask===q.id).length+rand(0,120)})).sort((a,b)=>a.score-b.score);
        p.goalTask=ranked[0]?.id||null;p.work=0;p.planIn=0;
      }
      const id=p.goalTask;let target=MAP.tasks.find(t=>t.id===id);
      if(!target) {
        if(!p.roam||dist(p,p.roam)<45||p.thinkIn<=0){p.roam=choose([...MAP.tasks,MAP.security,MAP.emergency]);p.thinkIn=rand(12,18);}p.thinkIn-=dt;p.activity='Patrolling';walkTo(p,p.roam,dt);return;
      }
      p.activity='Heading to '+target.room;
      if(dist(p,target)<40&&hasLOS(p,target)) {
        move(p,0,0,dt,270);p.activity='Working';p.work+=dt;
        if(p.work>=p.workNeeded){p.completed.push(id);p.work=0;p.workNeeded=rand(12,19);p.target=null;updateProgress();}
      }else walkTo(p,target,dt,p.personality?.pace||270);
    }
    // Independent cover assignments, local sight-based opportunities and bounded pursuit.
    function tickImpostor(p,dt) {
      if(battle)return tickCombatBot(p,dt);if(chase)return tickHunter(p,dt);
      p.sabotageCooldown=Math.max(0,p.sabotageCooldown-dt);
      const ai=p.impostorAI||(p.impostorAI={mode:'cover',goal:null,until:0,think:0,prey:null,visited:[],recent:{},started:state.time});
      const now=state.time;
      const nearby=crew().filter(q=>visible(p,q));
      const witnesses=q=>crew().filter(w=>w.id!==q.id&&((visible(w,p)&&visible(w,q))||canObserveCamera(w,p,q))).length;
      function cover(escape=false){
        ai.mode=escape?'escape':'cover';ai.prey=null;ai.wait=0;ai.until=now+rand(14,29);
        const options=MAP.tasks.filter(t=>dist(p,t)>130&&!ai.visited.includes(t.id));
        const pool=options.length?options:MAP.tasks;
        const ranked=pool.map(t=>({t,score:dist(p,t)*.35+rand(0,900)+(escape&&dist(p,t)<550?900:0)})).sort((a,b)=>a.score-b.score);
        ai.goal=ranked[0]?.t||MAP.emergency;ai.visited.push(ai.goal.id);if(ai.visited.length>4)ai.visited.shift();p.planIn=0;
      }
      if(!ai.goal||now>ai.until||now-ai.started>120&&ai.mode==='hunt'&&!byId(ai.prey)?.alive)cover();
      if(p.sabotageCooldown<=0&&!state.sabotage&&now>25&&ai.mode!=='escape')triggerSabotage(p,choose(nearby.length>1?['lights','comms','doors']:['lights','reactor','comms']));
      ai.think-=dt;
      if(ai.mode==='hunt'){
        const victim=byId(ai.prey);
        if(!victim?.alive||!visible(p,victim)||now>=ai.until||witnesses(victim)>0){if(victim)ai.recent[victim.id]=now+18;cover();}
        else if(p.killCooldown<=0&&dist(p,victim)<=RANGE.kill){
          killActor(p,victim);ai.recent[victim.id]=now+25;cover(true);return;
        }else{p.activity='Exploring';walkTo(p,victim,dt);return;}
      }
      if(ai.think<=0){
        ai.think=rand(1.3,2.8);
        if(ai.mode!=='escape'&&p.killCooldown<=1&&now>24){
          const candidates=nearby.filter(q=>dist(p,q)<320&&witnesses(q)===0&&(ai.recent[q.id]||0)<=now&&!(q.shieldUntil>now)&&!state.players.some(w=>w!==p&&w.alive&&w.role==='Impostor'&&w.impostorAI?.prey===q.id));
          if(candidates.length&&random()<(.92-(p.personality?.caution??.5)*.35)){
            const target=candidates.map(q=>({q,score:dist(p,q)+(p.socialMemory[q.id]?.working||0)*3+rand(0,90)})).sort((a,b)=>a.score-b.score)[0].q;ai.mode='hunt';ai.prey=target.id;ai.until=now+rand(3,6);p.planIn=0;return;
          }
        }
        if(ai.mode==='cover'&&state.sabotage?.kind!=='reactor'&&random()<.3){
          const body=state.bodies.find(b=>now-b.createdAt>5&&dist(p,b)<RANGE.report&&visible(p,b));
          if(body&&nearby.length>0){cover();startMeeting(p,body);return;}
        }
      }
      if(dist(p,ai.goal)<42&&hasLOS(p,ai.goal)){
        p.activity='Working';move(p,0,0,dt,270);
        if(!ai.wait)ai.wait=now+rand(3,8);
        if(now>=ai.wait)cover();
      }else{p.activity='Heading to '+(ai.goal.room||roomAt(ai.goal));walkTo(p,ai.goal,dt);}
    }
    function dispatch(id,action,payload) {
      const p=byId(id);if(!p||!p.human)return failure('Player unavailable.');
      const previous=human;human=p;let result;
      const value=key=>payload&&typeof payload==='object'?payload[key]:payload;
      try {
        switch(action){
          case 'ability':result=useAbility();break;case 'kill':result=kill();break;case 'report':result=report();break;case 'emergency':case 'meeting':result=emergency();break;
          case 'sabotage':result=sabotage(value('kind'));break;case 'repair':result=repair(value('kind'));break;case 'openRepair':result=openRepair(value('kind'));break;
          case 'openTask':result=openTask(value('id'));break;case 'completeTask':case 'complete':result=completeTask(value('id'));break;case 'cancelTask':result=cancelTask();break;
          case 'vote':case 'castVote':result=castVote(value('id'));break;case 'chat':case 'sendChat':result=sendChat(value('text'));break;
          case 'vent':case 'useVent':result=useVent();break;case 'cameras':case 'setCamerasActive':result=setCamerasActive(!!value('active'));break;
          default:result=failure('Unknown action.');
        }
      }catch(_){result=failure('That action could not be completed.');}finally{human=previous;}
      return result;
    }
    function removePlayer(id) {
      const p=byId(id);if(!p)return failure('Player unavailable.');departed.push({id:p.id,name:p.name,color:p.color,role:p.role,className:p.className});state.players=state.players.filter(q=>q.id!==id);queues.delete(id);
      if(state.meeting){state.meeting.players=state.meeting.players.filter(q=>q.id!==id);delete state.meeting.votes[id];for(const voter of Object.keys(state.meeting.votes))if(state.meeting.votes[voter]===id)state.meeting.votes[voter]='skip';state.meeting.messages.push({speaker:'system',name:'Ship',text:p.name+' disconnected.',color:'#8da5b7',time:state.time});}
      emit('toast',{message:p.name+' disconnected.'});updateProgress();checkWin(true);return success();
    }
    function step(dt,input) {
      dt=clamp(Number(dt)||0,0,.1);if(!dt||state.phase==='end')return;if(input)setInput(localId,input);state.time+=dt;
      if(state.phase==='meeting'){
        const m=state.meeting;m.remaining=Math.max(0,m.remaining-dt);m.elapsed+=dt;while(m.pendingStatements.length&&m.pendingStatements[0].at<=m.elapsed){const item=m.pendingStatements.shift(),p=byId(item.speaker);if(p?.alive){m.messages.push({speaker:p.id,name:p.name,text:item.text,color:p.color,time:state.time});if(item.claim)m.evidence.push(item.claim);}}for(const p of alive())if(p.bot&&!m.votes[p.id]&&m.elapsed>=p.voteAt)m.votes[p.id]=botVote(p);
        if(m.remaining<=0||m.elapsed>6&&alive().every(p=>m.votes[p.id]))resolveMeeting();return;
      }
      if(state.phase==='eject'){
        state.ejection.remaining-=dt;if(state.ejection.remaining<=0){state.phase='play';state.meeting=null;state.ejection=null;state.players.forEach((p,i)=>{if(p.alive)Object.assign(p,spawnPoints[i],{vx:0,vy:0,target:null,path:[],planIn:0});p.killCooldown=Math.max(p.killCooldown,7);p.emergencyCooldown=15;p.seenKill=null;p.observations=[];p.scans=[];p.shieldUntil=0;p.input={x:0,y:0,blocked:false,at:state.time};});emit('resume');checkWin();}return;
      }
      if(state.phase!=='play')return;
      if(!classic){if(state.headStart>0){state.headStart=Math.max(0,state.headStart-dt);if(state.headStart===0)emit('toast',{message:'The hunt has begun!'});}else state.modeRemaining=Math.max(0,state.modeRemaining-dt);}
      for(const p of state.players){p.respawnShield=Math.max(0,(p.respawnShield||0)-dt);p.killCooldown=Math.max(0,p.killCooldown-dt);p.shotFlash=Math.max(0,(p.shotFlash||0)-dt);if(p.human)p.sabotageCooldown=Math.max(0,p.sabotageCooldown-dt);p.emergencyCooldown=Math.max(0,p.emergencyCooldown-dt);p.abilityCooldown=Math.max(0,p.abilityCooldown-dt);}
      if(state.sabotage){state.sabotage.elapsed+=dt;if(state.sabotage.remaining!==null){state.sabotage.remaining=Math.max(0,state.sabotage.remaining-dt);if(state.sabotage.remaining<=0){if(state.sabotage.kind==='reactor'){end('Impostors','The reactor went critical.');return;}clearSabotage('expired');}}}
      for(const p of state.players){
        if(state.phase!=='play')break;if(p.escaped)continue;
        if(p.human){
          if(!p.alive&&!online&&!chase&&!coopCombat)continue;const input=p.input||{},stale=state.time-(input.at||0)>.6;const dx=input.blocked||stale?0:input.x||0,dy=input.blocked||stale?0:input.y||0;
          if(!p.alive&&(online||chase||coopCombat)){const len=Math.hypot(dx,dy)||1,k=1-Math.exp(-13*dt);p.vx+=(dx/Math.max(1,len)*340-p.vx)*k;p.vy+=(dy/Math.max(1,len)*340-p.vy)*k;p.x=clamp(p.x+p.vx*dt,MAP.playerRadius,MAP.width-MAP.playerRadius);p.y=clamp(p.y+p.vy*dt,MAP.playerRadius,MAP.height-MAP.playerRadius);p.room=roomAt(p);}
          else {
            if(p.stamina<=0)p.sprintLocked=true;
            if(p.sprintLocked&&p.stamina>=35)p.sprintLocked=false;
            p.sprinting=!!input.sprint&&!input.blocked&&!stale&&!p.sprintLocked&&p.stamina>0&&Math.hypot(dx,dy)>.01&&!p.taskSession;
            p.stamina=clamp(p.stamina+(p.sprinting?-22:(className(p)==='Scout'?23:15))*dt,0,100);
            if(chase&&p.role==='Impostor'&&state.headStart>0){p.vx=p.vy=0;p.sprinting=false;}else move(p,dx,dy,dt,(p.sprinting?460:295)*(1+.08*level(p,'boots'))*(chase&&p.role==='Impostor'?1.17:1));
          }
          if(p.camerasActive&&(Math.hypot(dx,dy)>0||dist(p,MAP.security)>RANGE.use+8))p.camerasActive=false;
        }else if(p.alive){if(p.role==='Crewmate')tickCrew(p,dt);else tickImpostor(p,dt);}
      }
      if(combat)tickCombat(dt);
      const local=byId(localId);if(local)state.cooldowns={kill:local.killCooldown,sabotage:local.sabotageCooldown,emergency:local.emergencyCooldown};
      observationClock+=dt;if(classic&&observationClock>=2){observationClock=0;recordObservations();}
      decisionClock+=dt;if(decisionClock>.2){decisionClock=0;checkWin();}
    }
    function eventsFor(id) {
      const queue=queues.get(id)||[];return queue.splice(0).map(e=>e.type==='end'?{...e,result:resultFor(id)}:{...e});
    }
    function snapshotFor(id) {
      const viewer=byId(id);if(!viewer)return null;const ghost=!viewer.alive,cam=camerasAllowed(viewer),ended=state.phase==='end';
      const cameraSees=o=>cam&&MAP.cameras.some(c=>dist(c,o)<=c.radius&&hasLOS(c,o));
      const sees=o=>ghost||visible(viewer,o)||cameraSees(o);
      const bodies=state.bodies.filter(sees).map(b=>({...b}));for(const b of bodies)viewer.knownDead.add(b.playerId);
      const players=state.players.map(p=>{
        const revealPosition=p.id===id||ghost||p.alive&&sees(p),knownDead=!classic||ghost||ended||viewer.knownDead.has(p.id)||p.id===id;
        return {id:p.id,name:p.name,color:p.color,role:!classic||p.id===id||ended||(viewer.role==='Impostor'&&p.role==='Impostor')?p.role:'Unknown',className:!classic||p.id===id||ended?p.className:'Unknown',alive:p.alive||!knownDead,hidden:!revealPosition,
          x:revealPosition?p.x:null,y:revealPosition?p.y:null,vx:revealPosition?p.vx:0,vy:revealPosition?p.vy:0,completed:p.id===id?[...p.completed]:[],ghost:revealPosition&&!p.alive,human:p.human,escaped:!!p.escaped,hp:p.hp??100,maxHP:p.maxHP??100,respawnShield:p.respawnShield||0,weapon:p.weapon,weaponPaint:p.weaponPaint,weaponAttachment:p.weaponAttachment,shotFlash:p.shotFlash,
          ...(p.id===id?{emergencies:p.emergencies,room:p.room,stamina:p.stamina,sprinting:p.sprinting,sprintLocked:p.sprintLocked,abilityCooldown:p.abilityCooldown,abilityCharges:p.abilityCharges,shieldRemaining:Math.max(0,p.shieldUntil-state.time)}:{} ),facing:revealPosition?p.facing:1};
      });
      const meeting=state.meeting?{caller:state.meeting.caller,reason:state.meeting.reason,remaining:state.meeting.remaining,elapsed:state.meeting.elapsed,players:state.meeting.players.map(p=>({...p})),
        votes:Object.fromEntries(Object.entries(state.meeting.votes).map(([v,target])=>[v,v===id?target:'sealed'])),messages:state.meeting.messages.map(m=>({...m})),bodyId:state.meeting.bodyId,bodyRoom:state.meeting.bodyRoom,bodyName:state.meeting.bodyName,notes:meetingNotes(viewer)}:null;
      const sabotage=state.sabotage?{kind:state.sabotage.kind,remaining:state.sabotage.remaining,elapsed:state.sabotage.elapsed,repairProgress:state.sabotage.repairProgress,closedDoors:[...state.sabotage.closedDoors]}:null;
      return {mode,gameMode,escapePoint:state.escapePoint,escapeReady:state.escapeReady,escapedCount:state.escapedCount,enemies:(state.enemies||[]).filter(sees).map(({id,x,y,hp,maxHP,boss,warning,stage})=>({id,x,y,hp,maxHP,boss,warning,stage})),wave:state.wave,enemyCount:state.enemyCount,score:state.score,bossHP:state.bossHP,bossMaxHP:state.bossMaxHP,bossStage:state.bossStage,modeRemaining:state.modeRemaining,headStart:state.headStart,modeSurvivors:state.modeSurvivors,modeInitial:state.modeInitial,modeHunters:state.modeHunters,modeTarget:state.modeTarget,mapId:MAP.id,phase:state.phase,time:state.time,playerId:id,players,roster:players.map(({id,name,color,alive})=>({id,name,color,alive})),bodies,done:state.done,total:state.total,
        cooldowns:{kill:viewer.killCooldown,sabotage:viewer.sabotageCooldown,emergency:viewer.emergencyCooldown},sabotage,meeting,ejection:state.ejection?JSON.parse(JSON.stringify(state.ejection)):null,result:resultFor(id),events:eventsFor(id)};
    }
    updateProgress();
    return {state,map:MAP,upgradeLevels:{...upgrades},get human(){return byId(localId);},ranges:RANGE,step,setInput,dispatch,snapshotFor,eventsFor,removePlayer,kill,report,emergency,sabotage,repair,openTask,openRepair,cancelTask,completeTask,castVote,sendChat,setCamerasActive,useVent,
      consumeEvents:()=>eventsFor(localId),useAbility:()=>useAbility(),meetingNotes:()=>meetingNotes(byId(localId)),hasLOS,visible,getWalls,visionRadius,nearestInteraction,roomAt,findPath};
  }
  global.StarshipCore={create,createLobby,weapons:WEAPONS,weaponColors:WEAPON_COLORS,weaponFor,map:STARSHIP_MAP,maps:MAPS,getMap,mapCatalog:MAP_CATALOG,ranges:RANGE,playerLimits:PLAYER_LIMITS,classes:CLASSES,impostorCount,gameModes:GAME_MODES,validGameMode,gameModeOf};
})(typeof window!=='undefined'?window:globalThis);





