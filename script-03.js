




(function (global) {
  "use strict";

  const W = 600;
  const H = 360;
  const TAU = Math.PI * 2;
  const C = {
    bg: "#07101d", grid: "#12283b", text: "#e7f5ff", muted: "#86a5bb",
    cyan: "#58e7ec", green: "#66e6a4", yellow: "#ffcf71", red: "#ff7185",
  };
  const descriptions = {
    "battery": "MATCH THE TARGETS",
    "conveyor": "CATCH 6 GOLD INGOTS · ← →",
    "geartrain": "MATCH RPM · 20 × 120 ÷ RPM",
    "crystal": "MATCH FRAGMENT ANGLES",
    "furnace": "490–550 °C · HOLD 2s",
    "oreweight": "MATCH LOAD WEIGHT",
    "icefracture": "FOLLOW NUMBERED CRACKS",
    "landcraft": "LAND BELOW 24 m/s",
    "patchseal": "PATCH LEAKING VENTS",
    "excavate": "BRUSH THE TILES",
    "vitals": "MATCH ALERT → REPAIR",
    "roverrepair": "REPLACE 3 CRACKED WHEELS",
    "growlight": "MATCH LIGHT COLORS",
    "loadmass": "MATCH TOTAL KG",
    "fusefit": "MATCH SOCKET → FUSE (A)",
    "dockship": "ARROWS · DOCK · STOP 1s",
    "valveorder": "FOLLOW VALVE SEQUENCE",
    "pulseroute": "MEMORIZE → REPEAT",
    "wiring": "MATCH COLORS / LETTERS",
    "asteroids": "CLICK / HOLD · 10 HITS",
    "distributor": "LOCK AT CONTACT",
    "fuel": "TARGET 85–95%",
    "starchart": "TAP STARS IN ORDER",
    "shields": "MATCH FREQUENCIES · HOLD LINK",
    "cargo": "DRAG MATCHING CRATES",
    "solar": "MATCH SUN ANGLES",
    "samples": "MATCH SPECTRUM",
    "oxygen": "MATCH O₂ / N₂ · SEAL",
    "coolant": "MATCH ARROWS",
    "ores": "MATCH MINERAL SYMBOL",
    "seismic": "LOCK AT ZERO",
    "decrypt": "MEMORIZE → ENTER CODE",
    "circuit": "ALL 9 LIGHTS ON",
    "pressurelock": "MATCH GAUGES · HOLD SEAL 2s",
    "samplefilter": "SELECT CLEAN CRYSTALS",
    "radar": "LOCK 5 SIGNALS",
    "dronepath": "REACH GREEN DOCK",
    "repair-lights": "5 BREAKERS ON",
    "repair-comms": "MATCH SIGNAL · HOLD LOCK",
    "repair-reactor": "HOLD EACH SCANNER 2s"
};

  const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
  function shuffled(values) {
    const a = values.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function circle(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  function label(g, value, x, y, size = 13, color = C.muted, align = "left") {
    g.font = "600 " + size + "px system-ui, sans-serif";
    g.fillStyle = color; g.textAlign = align; g.fillText(value, x, y); g.textAlign = "left";
  }
  function roundRect(g, x, y, w, h, r = 9) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r);
    else g.rect(x, y, w, h);
  }
  function bar(g, x, y, w, h, value, color = C.cyan) {
    g.fillStyle = "#172c40"; roundRect(g, x, y, w, h, h / 2); g.fill();
    if (value > 0) { g.fillStyle = color; roundRect(g, x, y, Math.max(h, w * clamp(value, 0, 1)), h, h / 2); g.fill(); }
  }
  function base(g) {
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = C.grid; g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x < W; x += 30) { g.moveTo(x, 0); g.lineTo(x, H); }
    for (let y = 0; y < H; y += 30) { g.moveTo(0, y); g.lineTo(W, y); }
    g.stroke();
  }

  function mount(container, type, options = {}) {
    if (!descriptions[type]) throw new Error("Unknown task: " + type);
    let active = true, completed = false, frame = 0;
    const removers = [];
    const root = document.createElement("section");
    root.className = "st-task"; root.tabIndex = -1;
    const style = document.createElement("style");
    style.textContent = `
      .st-task{--task-accent:#58e7ec;color:#e7f5ff;font:14px/1.55 system-ui,sans-serif;outline:none}
      .st-task .st-instructions{margin:0 0 14px;color:#a6bfd0;font-size:14px;max-width:600px}
      .st-task canvas{display:block;width:100%;height:auto;max-width:600px;border:1px solid #274459;border-radius:14px;background:#07101d;touch-action:none}
      .st-task .st-toolbar{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:10px;margin:15px 0 0}
      .st-task button{appearance:none;border:1px solid #366073;border-radius:10px;padding:11px 17px;background:#142c3d;color:#def6ff;font:700 12px/1.3 system-ui,sans-serif;letter-spacing:.07em;cursor:pointer;user-select:none;touch-action:none;margin:0;min-height:42px}
      .st-task button:hover:not(:disabled){background:#1b3d50;border-color:#58e7ec}
      .st-task button:focus-visible,.st-task input:focus-visible{outline:3px solid #ffcf71;outline-offset:3px}
      .st-task button:active,.st-task button[data-held=true]{background:#235b63;border-color:#70f0dd}
      .st-task button:disabled{opacity:.48;cursor:default}
      .st-task .st-status{min-height:22px;text-align:center;margin:10px 0 0;color:#7fe3dd;font-size:13px}
      .st-task .st-key{font-size:11px;color:#91adbf;letter-spacing:.02em}
      .st-task .st-slider{width:min(330px,100%);accent-color:#58e7ec;cursor:pointer;min-height:38px}
      .st-task .st-breakers{display:grid;grid-template-columns:repeat(5,1fr);width:100%;gap:9px}
      .st-task .st-breakers button{padding:12px 4px;font-size:11px;min-height:58px;white-space:pre-line}
      .st-task .st-breakers button[aria-pressed=true]{color:#b3f7d1;background:#173b31;border-color:#66e6a4}
      @media(max-width:440px){.st-task button{padding:10px 13px}.st-task .st-instructions{font-size:13px}.st-task .st-breakers{gap:5px}}
    `;
    const info = document.createElement("p"); info.className = "st-instructions"; info.textContent = descriptions[type];
    const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
    canvas.setAttribute("aria-label", descriptions[type]);
    const toolbar = document.createElement("div"); toolbar.className = "st-toolbar";
    const status = document.createElement("p"); status.className = "st-status";
    root.append(style, info, canvas, toolbar, status); container.append(root);
    const g = canvas.getContext("2d");
    if (!g) throw new Error("This browser does not support Canvas 2D.");

    function listen(target, event, fn, settings) {
      target.addEventListener(event, fn, settings);
      removers.push(() => target.removeEventListener(event, fn, settings));
    }
    function cleanup() {
      if (!active) return;
      active = false; cancelAnimationFrame(frame);
      for (const remove of removers) remove();
      root.remove();
    }
    function finish() {
      if (!active || completed) return;
      completed = true; cleanup();
      if (typeof options.onComplete === "function") options.onComplete();
    }
    function message(value) { if (status.textContent !== value) status.textContent = value; }
    function button(value, fn, parent = toolbar) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = value;
      if (fn) listen(b, "click", fn);
      parent.append(b); return b;
    }
    function hint(value) { const p = document.createElement("span"); p.className = "st-key"; p.textContent = value; toolbar.append(p); }
    function point(event) {
      const r = canvas.getBoundingClientRect();
      return { x: (event.clientX - r.left - canvas.clientLeft) * W / (canvas.clientWidth || r.width), y: (event.clientY - r.top - canvas.clientTop) * H / (canvas.clientHeight || r.height) };
    }
    function capture(el, event) {
      event.preventDefault(); root.focus({ preventScroll: true });
      if (el.setPointerCapture) el.setPointerCapture(event.pointerId);
    }
    function loop(draw) {
      let last = performance.now(), time = 0;
      const update = now => {
        if (!active) return;
        const dt = clamp((now - last) / 1000, 0, 0.04); last = now; time += dt;
        base(g); draw(dt, time);
        if (active) frame = requestAnimationFrame(update);
      };
      frame = requestAnimationFrame(update);
    }
    function spaceAction(down, up) {
      listen(root, "keydown", event => {
        if (event.code !== "Space" || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
        event.preventDefault(); if (!event.repeat) down();
      });
      if (up) listen(root, "keyup", event => { if (event.code === "Space") { event.preventDefault(); up(); } });
    }
    function holdButton(b, setHeld) {
      let pointer = null;
      const release = () => { pointer = null; b.dataset.held = "false"; setHeld(false); };
      listen(b, "pointerdown", event => {
        if (b.disabled || pointer !== null) return;
        capture(b, event); pointer = event.pointerId; b.dataset.held = "true"; setHeld(true);
      });
      listen(b, "pointerup", release); listen(b, "pointercancel", release); listen(b, "lostpointercapture", release);
      listen(global, "blur", release);
      listen(document, "visibilitychange", () => { if (document.hidden) release(); });
      return release;
    }
    listen(root, "keydown", event => {
      event.stopPropagation();
      if (event.key === "Escape" && typeof options.onClose === "function") { event.preventDefault(); options.onClose(); }
    });
    listen(root, "keyup", event => event.stopPropagation());
    root.focus({ preventScroll: true });

    // Mission overhaul: new mechanics, independent progress and input controls.
    const missionHeader=(title,sub='')=>{label(g,title,300,30,17,C.cyan,'center');if(sub)label(g,sub,300,54,12,C.muted,'center');};
    const tile=(x,y,w,h,txt,sub='',on=false)=>{g.fillStyle=on?'#215747':'#183044';roundRect(g,x,y,w,h,12);g.fill();g.strokeStyle=on?C.green:'#365a70';g.lineWidth=2;g.stroke();label(g,txt,x+w/2,y+h/2+(sub?-6:5),18,on?C.green:C.text,'center');if(sub)label(g,sub,x+w/2,y+h/2+18,11,C.muted,'center');};
    const progress=(n,total)=>{bar(g,54,332,492,9,n/total,C.green);};
    const seqButtons=(names,fn)=>names.forEach((s,i)=>button(s,()=>fn(i)));
    const holdControl=(name,fn)=>holdButton(button(name),fn);
    if(type==='pulseroute'){
      const names=['RED','BLUE','GOLD','GREEN'],colors=[C.red,'#63aaff',C.yellow,C.green];const signal=Array.from({length:4},()=>Math.floor(Math.random()*4));let elapsed=0,step=0,miss=false;
      function replay(){elapsed=0;step=0;miss=false;}
      seqButtons(names,i=>{if(elapsed<4)return;if(signal[step]!==i){step=0;miss=true;return;}if(++step===4)finish();});button('REPLAY SIGNAL',replay);
      loop(dt=>{elapsed+=dt;const showing=elapsed<4,flash=Math.floor(elapsed);missionHeader('RADIO RELAY',showing?'MEMORIZE THE FOUR FLASHES':'REPEAT THE SIGNAL');for(let i=0;i<4;i++){const x=42+i*130,lit=showing&&signal[flash]===i&&elapsed%1<.72;g.fillStyle=lit?colors[i]:'#203547';roundRect(g,x,108,124,112,16);g.fill();label(g,names[i],x+62,172,16,lit?'#102033':colors[i],'center');}label(g,showing?'FLASH '+(flash+1)+' / 4':step+' / 4 MATCHED',300,280,18,C.text,'center');progress(showing?flash:step,4);message(miss?'WRONG ORDER':showing?'MEMORIZE':'REPEAT');});
    }
    if(type==='valveorder'){
      const order=shuffled([1,2,3,4,5]);let step=0,miss=false;seqButtons(['VALVE 1','VALVE 2','VALVE 3','VALVE 4','VALVE 5'],i=>{if(i+1!==order[step]){step=0;miss=true;return;}miss=false;if(++step===5)finish();});
      loop(()=>{missionHeader('RESERVE FUEL MANIFOLD','PRESSURE ORDER: '+order.join('  >  '));for(let i=0;i<5;i++){const x=70+i*115,on=order.slice(0,step).includes(i+1);g.strokeStyle=on?C.green:'#547083';g.lineWidth=12;g.beginPath();g.moveTo(x,93);g.lineTo(x,265);g.stroke();circle(g,x,173,35,on?'#338d65':'#773d45');label(g,String(i+1),x,180,24,C.text,'center');}label(g,step+' / 5 VALVES OPEN',300,304,16,C.cyan,'center');progress(step,5);message(miss?'WRONG ORDER':'');});
    }
    if(type==='dockship'){
      let x=106,y=228,vx=0,vy=0,dx=0,dy=0,stable=0;const goal={x:475,y:114};
      function nudge(a,b){vx=clamp(vx+a*52,-180,180);vy=clamp(vy+b*52,-180,180);}
      for(const [s,a,b] of [['LEFT',-1,0],['RIGHT',1,0],['UP',0,-1],['DOWN',0,1]])button(s,()=>nudge(a,b));button('BRAKE',()=>{vx=vy=0;});
      listen(root,'keydown',e=>{const m={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(m[e.key]){e.preventDefault();nudge(...m[e.key]);}});
      loop(dt=>{x=clamp(x+vx*dt,50,550);y=clamp(y+vy*dt,80,300);vx*=Math.pow(.82,dt*5);vy*=Math.pow(.82,dt*5);const near=Math.abs(x-goal.x)<37&&Math.abs(y-goal.y)<28,ready=near&&Math.hypot(vx,vy)<12;stable=ready?stable+dt:0;if(stable>=1){finish();return;}missionHeader('MANUAL SHUTTLE DOCK','POSITION + VELOCITY CONTROL');g.strokeStyle=C.green;g.setLineDash([7,5]);g.strokeRect(goal.x-43,goal.y-35,86,70);g.setLineDash([]);label(g,'DOCK',goal.x,goal.y-44,11,C.green,'center');g.save();g.translate(x,y);g.fillStyle='#b2cde5';g.beginPath();g.moveTo(0,-23);g.lineTo(18,16);g.lineTo(0,10);g.lineTo(-18,16);g.closePath();g.fill();circle(g,0,-4,6,C.cyan);g.restore();label(g,'SPEED '+Math.round(Math.hypot(vx,vy)),300,312,13,C.text,'center');progress(stable,1);message(near?'BRAKE':'');});
    }
    if(type==='fusefit'){
      const need=shuffled([5,10,15,20]);const filled=new Set();let socket=0;const rates=[5,10,15,20];let miss=false;
      seqButtons(['SOCKET 1','SOCKET 2','SOCKET 3','SOCKET 4'],i=>{socket=i;miss=false;});seqButtons(rates.map(x=>x+' AMP'),i=>{if(filled.has(socket))return;if(rates[i]!==need[socket]){miss=true;return;}filled.add(socket);miss=false;if(filled.size===4){finish();return;}socket=need.findIndex((_,n)=>!filled.has(n));});
      loop(()=>{missionHeader('CABIN FUSE BOX','MATCH THE AMP RATING');need.forEach((v,i)=>{tile(34+i*140,116,112,125,filled.has(i)?'READY':v+' A','SOCKET '+(i+1),filled.has(i));if(socket===i){g.strokeStyle=C.yellow;g.lineWidth=3;g.strokeRect(30+i*140,112,120,133);}});progress(filled.size,4);message(miss?'WRONG RATING':'');});
    }
    if(type==='loadmass'){
      const masses=shuffled([3,5,7,11,13,17]),target=masses[0]+masses[1]+masses[2],chosen=new Set();seqButtons(masses.map((v,i)=>'CRATE '+(i+1)+': '+v+' KG'),i=>{if(chosen.has(i))chosen.delete(i);else chosen.add(i);});button('CONFIRM LOAD',()=>{if([...chosen].reduce((a,i)=>a+masses[i],0)===target)finish();else message('INCORRECT MASS');});
      loop(()=>{missionHeader('CARGO MANIFEST','REQUIRED PAYLOAD: '+target+' KG');masses.forEach((v,i)=>tile(60+i%3*164,78+Math.floor(i/3)*105,150,93,v+' KG','CRATE '+(i+1),chosen.has(i)));label(g,'LOADED '+[...chosen].reduce((a,i)=>a+masses[i],0)+' / '+target+' KG',300,313,16,C.text,'center');});
    }
    if(type==='growlight'){
      const colors=[C.red,C.green,'#65a6ff'],names=['RED','GREEN','BLUE'],targets=shuffled([0,1,2,0]),values=targets.map(v=>(v+1+Math.floor(Math.random()*2))%3);seqButtons(['LAMP 1','LAMP 2','LAMP 3','LAMP 4'],i=>{values[i]=(values[i]+1)%3;if(values.every((v,j)=>v===targets[j]))finish();});
      loop(()=>{missionHeader('HYDROPONIC GROW LIGHTS','MATCH THE PLANTS\' COLOR REQUIREMENTS');values.forEach((v,i)=>{const x=90+i*140;g.fillStyle=colors[v]+'45';g.beginPath();g.moveTo(x-25,105);g.lineTo(x-50,242);g.lineTo(x+50,242);g.lineTo(x+25,105);g.fill();circle(g,x,100,23,colors[v]);label(g,names[v],x,138,11,colors[v],'center');g.strokeStyle='#65b878';g.lineWidth=6;g.beginPath();g.moveTo(x,222);g.lineTo(x,170);g.stroke();circle(g,x-12,188,13,'#5d9f65');circle(g,x+12,177,13,'#70cc83');tile(x-60,250,120,55,names[targets[i]],'LAMP '+(i+1),v===targets[i]);});progress(values.filter((v,i)=>v===targets[i]).length,4);});
    }
    if(type==='roverrepair'){
      const isRover=type==='roverrepair',count=isRover?6:9,required=isRover?3:4,bad=new Set(shuffled(Array.from({length:count},(_,i)=>i)).slice(0,required)),fixed=new Set();let miss=false;seqButtons(Array.from({length:count},(_,i)=>(isRover?'WHEEL ':'PANEL ')+(i+1)),i=>{if(fixed.has(i))return;if(!bad.has(i)){miss=true;return;}miss=false;fixed.add(i);if(fixed.size===required)finish();});
      loop(()=>{missionHeader(isRover?'ROVER WORKSHOP':'HABITAT LEAK INSPECTION','REPAIR ONLY THE DAMAGED COMPONENTS');for(let i=0;i<count;i++){const x=61+i%3*164,y=76+Math.floor(i/3)*(isRover?119:82),broken=bad.has(i)&&!fixed.has(i);tile(x,y,150,isRover?105:72,broken?'CRACKED':fixed.has(i)?'REPAIRED':'HEALTHY',(isRover?'WHEEL ':'PANEL ')+(i+1),fixed.has(i));if(broken){g.strokeStyle=C.red;g.lineWidth=3;g.beginPath();g.moveTo(x+17,y+12);g.lineTo(x+31,y+28);g.lineTo(x+20,y+42);g.stroke();}}progress(fixed.size,required);message(miss?'HEALTHY':'Select the '+required+' damaged components.');});
    }
    if(type==='patchseal'){
      const vents=[[100,105],[230,105],[360,105],[490,105],[165,198],[425,198]],bad=new Set(shuffled([0,1,2,3,4,5]).slice(0,4)),sealed=new Set();let drag=false,pointer={x:300,y:280},miss=false;
      function patch(i){if(sealed.has(i))return;if(!bad.has(i)){miss=true;return;}sealed.add(i);miss=false;if(sealed.size===4)finish();}
      seqButtons(vents.map((_,i)=>'SEAL VENT '+(i+1)),patch);
      listen(canvas,'pointerdown',e=>{const p=point(e);if(p.y>254&&p.y<321){capture(canvas,e);drag=true;pointer=p;}});listen(canvas,'pointermove',e=>{if(drag)pointer=point(e);});listen(canvas,'pointerup',e=>{if(!drag)return;drag=false;const p=point(e),i=vents.findIndex(([x,y])=>Math.hypot(p.x-x,p.y-y)<39);if(i>=0)patch(i);});listen(canvas,'pointercancel',()=>drag=false);
      loop((dt,t)=>{missionHeader('HABITAT LEAK SEALING','APPLY PATCHES TO VENTS LEAKING GAS');for(let i=0;i<vents.length;i++){const [x,y]=vents[i],leak=bad.has(i)&&!sealed.has(i);g.fillStyle=sealed.has(i)?'#3d8d6d':'#293d50';roundRect(g,x-32,y-26,64,52,9);g.fill();for(let j=-20;j<=20;j+=10){g.strokeStyle='#8ca3b7';g.lineWidth=2;g.beginPath();g.moveTo(x+j,y-16);g.lineTo(x+j,y+16);g.stroke();}if(leak){for(let j=0;j<4;j++)circle(g,x+(j-1.5)*12,y-24-((t*30+j*7)%27),4,'#8bfcce88');}label(g,sealed.has(i)?'SEALED':leak?'LEAK '+(i+1):'OK '+(i+1),x,y+42,12,leak?C.red:C.green,'center');}for(let i=0;i<4-sealed.size;i++){g.fillStyle='#6dced1';roundRect(g,190+i*56,273,46,37,5);g.fill();label(g,'+',213+i*56,298,19,'#163143','center');}if(drag){g.fillStyle=C.cyan;roundRect(g,pointer.x-23,pointer.y-18,46,36,5);g.fill();}progress(sealed.size,4);message(miss?'NO LEAK':'');});
    }
    if(type==='vitals'){
      const pairs=shuffled([['CO2 SENSOR HIGH','VENTILATE'],['TEMPERATURE LOW','ENABLE HEATER'],['POWER LOW','RECONNECT POWER'],['WATER LEVEL LOW','OPEN WATER VALVE']]);let step=0,miss=false;seqButtons(['VENTILATE','ENABLE HEATER','RECONNECT POWER','OPEN WATER VALVE'],i=>{if(['VENTILATE','ENABLE HEATER','RECONNECT POWER','OPEN WATER VALVE'][i]!==pairs[step][1]){miss=true;return;}miss=false;if(++step===pairs.length)finish();});
      loop((dt,t)=>{missionHeader('HABITAT MONITOR','RESTORE EACH FICTIONAL SYSTEM ALERT');tile(64,90,472,140,pairs[step][0],'SYSTEM '+(step+1)+' / 4');g.strokeStyle=C.green;g.lineWidth=3;g.beginPath();for(let x=64;x<536;x+=3){const y=272+Math.sin(x*.05+t*4)*8+Math.sin(x*.13)*5;x===64?g.moveTo(x,y):g.lineTo(x,y);}g.stroke();progress(step,4);message(miss?'WRONG ACTION':'');});
    }
    if(type==='excavate'){
      const cleaned=new Set(),relic=new Set([5,6,9,10]);let brushing=false;function brush(e){const p=point(e),x=Math.floor((p.x-140)/80),y=Math.floor((p.y-64)/64);if(x>=0&&x<4&&y>=0&&y<4){cleaned.add(y*4+x);if(cleaned.size>=16)finish();}}listen(canvas,'pointerdown',e=>{capture(canvas,e);brushing=true;brush(e);});listen(canvas,'pointermove',e=>{if(brushing)brush(e);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,ev,()=>brushing=false);button('BRUSH NEXT TILE',()=>{let i=Array.from({length:16},(_,i)=>i).find(i=>!cleaned.has(i));if(i!==undefined)cleaned.add(i);if(cleaned.size>=16)finish();});
      loop(()=>{missionHeader('LUNAR EXCAVATION','BRUSH AWAY THE DUST');for(let i=0;i<16;i++){const x=140+i%4*80,y=64+Math.floor(i/4)*64,open=cleaned.has(i);g.fillStyle=open?(relic.has(i)?'#d3b878':'#344759'):'#796f62';roundRect(g,x+3,y+3,74,58,6);g.fill();if(open&&relic.has(i))label(g,'◆',x+40,y+39,24,'#fff2be','center');else if(!open)for(let n=0;n<7;n++)circle(g,x+10+(n*23+i*9)%60,y+9+(n*17)%43,2,'#a2937e');}progress(cleaned.size,16);message(cleaned.size+' / 16 tiles brushed.');});
    }
    if(type==='landcraft'){
      let height=120,speed=0,thrust=false,failed=0;const reset=()=>{height=120;speed=0;failed=1.8;};holdControl('HOLD THRUST',v=>thrust=v);spaceAction(()=>thrust=true,()=>thrust=false);button('RESET',reset);
      loop(dt=>{failed=Math.max(0,failed-dt);speed=clamp(speed+(thrust?-35:15)*dt,-18,52);height=Math.min(120,height-speed*dt);if(height>=120&&speed<0)speed=0;if(height<=0){if(speed<=24){finish();return;}reset();}missionHeader('LUNAR LANDING MODULE','TOUCH DOWN BELOW 24 M/S');const y=265-height*1.5;g.fillStyle='#b9d4ea';roundRect(g,270,y-30,60,43,12);g.fill();g.strokeStyle='#8bafc1';g.lineWidth=5;g.beginPath();g.moveTo(278,y+10);g.lineTo(258,y+29);g.moveTo(322,y+10);g.lineTo(342,y+29);g.stroke();if(thrust){g.fillStyle=C.yellow;g.beginPath();g.moveTo(286,y+12);g.lineTo(300,y+38);g.lineTo(314,y+12);g.fill();}g.fillStyle='#486851';g.fillRect(209,295,182,9);label(g,Math.max(0,Math.round(height))+' M',110,105,23,C.text,'center');label(g,Math.round(speed)+' M/S',484,105,23,speed>24?C.red:C.green,'center');message(failed?'HARD LANDING':'');});
    }
    if(type==='icefracture'){
      const pts=[[111,220],[180,110],[267,211],[354,100],[425,200],[497,126]],order=shuffled([0,1,2,3,4,5]);let step=0,miss=false;function tap(i){if(order[step]!==i){miss=true;return;}miss=false;if(++step===6)finish();}seqButtons(['1','2','3','4','5','6'],i=>tap(order[i]));listen(canvas,'pointerdown',e=>{let p=point(e),i=pts.findIndex(([x,y])=>Math.hypot(p.x-x,p.y-y)<33);if(i>=0)tap(i);});
      loop(()=>{missionHeader('ICE CORE FRACTURE','TAP THE NUMBERED CRACKS IN ORDER');g.fillStyle='#285374';roundRect(g,65,75,470,208,28);g.fill();g.strokeStyle='#b4dffc';g.lineWidth=4;g.beginPath();order.forEach((i,n)=>{const [x,y]=pts[i];n?g.lineTo(x,y):g.moveTo(x,y);});g.stroke();pts.forEach(([x,y],i)=>{const n=order.indexOf(i);circle(g,x,y,22,n<step?C.green:'#587f9a');label(g,String(n+1),x,y+6,17,C.text,'center');});progress(step,6);message(miss?'WRONG ORDER':'Next crack: '+(step+1));});
    }
    if(type==='oreweight'){
      const targets=shuffled([18,24,30]),loads=[18,24,30];let step=0,miss=false;seqButtons(loads.map(v=>v+' TONNES'),i=>{if(loads[i]!==targets[step]){miss=true;return;}miss=false;if(++step===3)finish();});
      loop(()=>{missionHeader('ORE WEIGH STATION','MATCH EACH TRUCK\'S PAYLOAD LIMIT');tile(125,86,350,92,'TRUCK '+(step+1),'LIMIT '+targets[step]+' TONNES');loads.forEach((v,i)=>tile(65+i*162,205,146,88,v+' T','ORE LOAD'));progress(step,3);message(miss?'WRONG MASS':'');});
    }
    if(type==='furnace'){
      let temperature=320,heating=false,stable=0;holdControl('HOLD HEAT',v=>heating=v);spaceAction(()=>heating=true,()=>heating=false);button('COOL QUICKLY',()=>temperature=Math.max(300,temperature-25));
      loop(dt=>{temperature=clamp(temperature+(heating?76:-29)*dt,300,700);const ok=temperature>=490&&temperature<=550;stable=ok?stable+dt:0;if(stable>=2){finish();return;}missionHeader('FOUNDRY HEAT TREATMENT','HOLD 490–550 °C FOR TWO SECONDS');g.fillStyle='#1d354b';roundRect(g,79,115,442,124,18);g.fill();g.fillStyle=ok?'#3d9e65':'#d38049';g.fillRect(105,160,(temperature-300)/400*390,39);g.strokeStyle=C.green;g.lineWidth=3;g.strokeRect(105+390*190/400,151,390*60/400,57);label(g,Math.round(temperature)+' °C',300,142,25,C.text,'center');label(g,'STABLE '+stable.toFixed(1)+' / 2.0 S',300,284,17,C.text,'center');progress(stable,2);message(ok?'Hold this temperature.':'Hold HEAT to warm; release to cool.');});
    }
    if(type==='crystal'){
      const gear=type==='geartrain',count=gear?3:4,goals=Array.from({length:count},()=>Math.floor(Math.random()*8)),angles=goals.map(v=>(v+1+Math.floor(Math.random()*7))%8);seqButtons(Array.from({length:count},(_,i)=>(gear?'GEAR ':'CRYSTAL ')+(i+1)),i=>{angles[i]=(angles[i]+1)%8;if(angles.every((v,j)=>v===goals[j]))finish();});
      loop(()=>{missionHeader(gear?'GEARBOX TIMING':'CRYSTAL LATTICE','ROTATE UNTIL THE BRIGHT MARK MATCHES GREEN');for(let i=0;i<count;i++){const x=gear?130+i*170:83+i*145,y=174,r=gear?63:55,a=angles[i]*TAU/8,b=goals[i]*TAU/8;circle(g,x,y,r,'#234459');g.save();g.translate(x,y);g.rotate(a);g.fillStyle=gear?'#8b9eb2':'#72c4eb';g.beginPath();if(gear){for(let j=0;j<32;j++){let q=j*TAU/32,rr=j%4<2?r-8:r-16;j?g.lineTo(Math.cos(q)*rr,Math.sin(q)*rr):g.moveTo(Math.cos(q)*rr,Math.sin(q)*rr);}}else{g.moveTo(r-8,0);g.lineTo(-13,-33);g.lineTo(-r+13,0);g.lineTo(-13,33);}g.closePath();g.fill();g.strokeStyle=C.yellow;g.lineWidth=5;g.beginPath();g.moveTo(10,0);g.lineTo(r-12,0);g.stroke();g.restore();circle(g,x+Math.cos(b)*(r+5),y+Math.sin(b)*(r+5),6,C.green);label(g,angles[i]===goals[i]?'ALIGNED':'ROTATE',x,264,12,angles[i]===goals[i]?C.green:C.muted,'center');}progress(angles.filter((v,i)=>v===goals[i]).length,count);});
    }
    if(type==='geartrain'){
      const options=[10,20,30,40],targets=shuffled([240,120,80,60]);let step=0,miss=false;seqButtons(options.map(n=>n+' TEETH'),i=>{if(2400/options[i]!==targets[step]){miss=true;return;}miss=false;if(++step===4)finish();});
      function gear(x,y,r,teeth,a,color){g.save();g.translate(x,y);g.rotate(a);g.fillStyle=color;g.beginPath();for(let j=0;j<teeth*4;j++){const q=j*TAU/(teeth*4),rr=j%4<2?r:r-7;j?g.lineTo(Math.cos(q)*rr,Math.sin(q)*rr):g.moveTo(Math.cos(q)*rr,Math.sin(q)*rr);}g.closePath();g.fill();circle(g,0,0,r*.28,'#233a4d');g.restore();}
      loop((dt,t)=>{missionHeader('GEARBOX SPEED MATCH','OUTPUT SPEED: '+targets[step]+' RPM');gear(180,165,61,20,t*2,'#90a6b8');gear(318,165,61,20,-t*2,'#4f6e84');label(g,'DRIVE',180,245,15,C.text,'center');label(g,'20 TEETH / 120 RPM',180,268,12,C.muted,'center');label(g,'?',318,172,22,C.yellow,'center');label(g,'OUTPUT',318,245,15,C.text,'center');label(g,'2400 ÷ TEETH',318,268,12,C.muted,'center');progress(step,4);message(miss?'WRONG GEAR':'');});
    }
    if(type==='conveyor'){
      let lane=1,items=[],timer=.4,caught=0,miss=0;seqButtons(['LEFT LANE','MIDDLE LANE','RIGHT LANE'],i=>lane=i);listen(root,'keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();lane=clamp(lane+(e.key==='ArrowLeft'?-1:1),0,2);}});
      loop(dt=>{timer-=dt;miss=Math.max(0,miss-dt);if(timer<=0){items.push({lane:Math.floor(Math.random()*3),y:62,good:Math.random()>.23});timer=.72;}for(const obj of items)obj.y+=dt*110;for(const obj of items.filter(o=>o.y>=272)){if(obj.lane===lane){if(obj.good)caught++;else{caught=Math.max(0,caught-1);miss=1;}}}items=items.filter(o=>o.y<272);if(caught>=6){finish();return;}missionHeader('ALLOY CONVEYOR','CATCH SIX GLOWING INGOTS');for(let i=0;i<3;i++){g.fillStyle='#1b3549';roundRect(g,125+i*118,64,108,236,10);g.fill();}for(const o of items){g.fillStyle=o.good?C.yellow:'#647080';roundRect(g,145+o.lane*118,o.y-12,68,24,6);g.fill();}g.strokeStyle=C.cyan;g.lineWidth=4;g.strokeRect(130+lane*118,267,98,31);progress(caught,6);message(miss?'SLAG':caught+' / 6 ingots collected.');});
    }
    if(type==='battery'){
      const target=shuffled([2,4,6]);let units=[4,4,4],from=0;seqButtons(['FROM A','FROM B','FROM C'],i=>from=i);seqButtons(['TO A','TO B','TO C'],i=>{if(i===from||units[from]<=0||units[i]>=8)return;units[from]--;units[i]++;if(units.every((v,j)=>v===target[j]))finish();});
      loop(()=>{missionHeader('RESERVE POWER CELLS','MOVE ONE UNIT AT A TIME');units.forEach((v,i)=>{const x=110+i*160;g.fillStyle='#1b3d4f';roundRect(g,x-45,83,90,182,10);g.fill();g.fillStyle=v===target[i]?C.green:C.cyan;g.fillRect(x-32,252-v*20,64,v*20);g.strokeStyle=C.yellow;g.lineWidth=3;g.beginPath();g.moveTo(x-45,252-target[i]*20);g.lineTo(x+45,252-target[i]*20);g.stroke();label(g,['A','B','C'][i]+'  '+v+'/'+target[i],x,291,16,C.text,'center');});message('Source: '+['A','B','C'][from]+'. Choose a destination.');progress(units.filter((v,i)=>v===target[i]).length,3);});
    }

    // Six independent, interactive mission modules.
    if(type==='decrypt'){
      let code=Array.from({length:4},()=>Math.floor(Math.random()*10)).join(''),entry='',reveal=3;
      function digit(n){if(reveal>0)return;entry+=n;if(entry.length===4){if(entry===code)finish();else{entry='';reveal=3;message('INVALID CODE');}}}
      for(let i=0;i<10;i++)button(String(i),()=>digit(i));button('CLEAR',()=>entry='');
      loop(dt=>{reveal=Math.max(0,reveal-dt);label(g,reveal?'READ AUTHORIZATION':'ENTER AUTHORIZATION',300,70,21,C.cyan,'center');for(let i=0;i<4;i++){g.fillStyle='#17394d';roundRect(g,94+i*104,112,94,105,12);g.fill();label(g,reveal?code[i]:entry[i]||'•',141+i*104,180,45,C.text,'center');}bar(g,95,244,410,12,reveal/3);label(g,reveal?'MEMORIZE THE CODE':'USE THE KEYPAD',300,297,16,C.yellow,'center');});
    }
    if(type==='circuit'){
      let grid=Array(9).fill(true),moves=0;function toggle(i){let x=i%3,y=Math.floor(i/3);for(let j=0;j<9;j++)if(Math.abs(j%3-x)+Math.abs(Math.floor(j/3)-y)<=1)grid[j]=!grid[j];}
      do{grid.fill(true);for(let i of shuffled([0,1,2,3,4,5,6,7,8]).slice(0,4))toggle(i);}while(grid.every(Boolean));
      function tap(i){toggle(i);moves++;if(grid.every(Boolean))finish();}
      listen(canvas,'pointerdown',e=>{let p=point(e),x=Math.floor((p.x-174)/84),y=Math.floor((p.y-48)/84);if(x>=0&&x<3&&y>=0&&y<3)tap(y*3+x);});
      for(let i=0;i<9;i++)button(String(i+1),()=>tap(i));loop(()=>{for(let i=0;i<9;i++){let x=177+i%3*84,y=51+Math.floor(i/3)*84;g.fillStyle=grid[i]?'#317a65':'#253245';roundRect(g,x,y,77,77,11);g.fill();circle(g,x+38,y+31,14,grid[i]?'#a2ffd4':'#526172');label(g,String(i+1),x+38,y+62,13,C.text,'center');}label(g,grid.filter(Boolean).length+' / 9 ONLINE  ·  '+moves+' MOVES',300,332,16,C.cyan,'center');});
    }
    if(type==='pressurelock'){
      const target=[34,61,82].map(v=>v+Math.floor(Math.random()*9)-4),sliders=target.map((v,i)=>{const row=document.createElement('label');row.style.cssText='display:flex;align-items:center;gap:10px;width:100%';row.textContent=['INTAKE','CHAMBER','EXHAUST'][i];const s=document.createElement('input');s.type='range';s.min='0';s.max='100';s.value=String(Math.floor(Math.random()*100));s.className='st-slider';s.setAttribute('aria-label',row.textContent);row.append(s);toolbar.append(row);return s;});let held=false,progress=0;holdButton(button('HOLD SEAL'),v=>held=v);
      loop(dt=>{const ready=sliders.every((s,i)=>Math.abs(+s.value-target[i])<=3);progress=held&&ready?progress+dt:0;if(progress>=2){finish();return;}for(let i=0;i<3;i++){const y=78+i*83,v=+sliders[i].value;label(g,['INTAKE','CHAMBER','EXHAUST'][i],55,y-17,14,C.text);bar(g,55,y,490,19,v/100,Math.abs(v-target[i])<=3?C.green:C.cyan);g.strokeStyle=C.yellow;g.lineWidth=3;g.beginPath();g.moveTo(55+490*target[i]/100,y-6);g.lineTo(55+490*target[i]/100,y+25);g.stroke();label(g,v+' / '+target[i],545,y-17,14,C.yellow,'right');}bar(g,110,328,380,10,progress/2,C.green);message(ready?'HOLD SEAL':'');});
    }
    if(type==='samplefilter'){
      let chosen=new Set(),bad=new Set(shuffled(Array.from({length:12},(_,i)=>i)).slice(0,5));
      function select(i){if(chosen.has(i))return;if(bad.has(i)){chosen.clear();message('CONTAMINATED');return;}chosen.add(i);if(chosen.size===7)finish();}
      listen(canvas,'pointerdown',e=>{const p=point(e),x=Math.floor((p.x-90)/105),y=Math.floor((p.y-40)/90);if(x>=0&&x<4&&y>=0&&y<3)select(y*4+x);});for(let i=0;i<12;i++)button(String(i+1),()=>select(i));
      loop(()=>{for(let i=0;i<12;i++){const x=142+i%4*105,y=80+Math.floor(i/4)*90;g.fillStyle='#152a3b';roundRect(g,x-45,y-35,90,76,9);g.fill();if(chosen.has(i)){label(g,'✓',x,y+7,30,C.green,'center');continue;}g.fillStyle=bad.has(i)?C.red:C.cyan;g.beginPath();g.moveTo(x,y-24);g.lineTo(x+23,y);g.lineTo(x,y+21);g.lineTo(x-23,y);g.closePath();g.fill();label(g,bad.has(i)?'×':'+',x,y+5,19,'#14253b','center');label(g,String(i+1),x,y+34,11,C.muted,'center');}label(g,chosen.size+' / 7 CLEAN SAMPLES',300,335,16,C.green,'center');});
    }
    if(type==='radar'){
      let count=0,t=0,blips=[];function spawn(){blips=Array.from({length:3},(_,i)=>({a:Math.random()*TAU,r:36+Math.random()*96,v:(Math.random()*.6+.4)*(i%2?1:-1)}));}spawn();function loc(b){return [300+Math.cos(b.a+t*b.v)*b.r,177+Math.sin(b.a+t*b.v)*b.r];}
      listen(canvas,'pointerdown',e=>{const p=point(e),i=blips.findIndex(b=>Math.hypot(p.x-loc(b)[0],p.y-loc(b)[1])<25);if(i>=0){count++;if(count>=5){finish();return;}blips.splice(i,1);if(!blips.length)spawn();}});loop(dt=>{t+=dt;g.strokeStyle='#316967';g.lineWidth=2;for(let r=36;r<145;r+=36){g.beginPath();g.arc(300,177,r,0,TAU);g.stroke();}g.beginPath();g.moveTo(300,177);g.lineTo(300+142*Math.cos(t*2),177+142*Math.sin(t*2));g.strokeStyle=C.green;g.stroke();for(const b of blips){const [x,y]=loc(b);circle(g,x,y,15,'#ffad4940');circle(g,x,y,7,C.yellow);}label(g,'SIGNALS LOCKED  '+count+' / 5',300,342,17,C.cyan,'center');});
    }
    if(type==='dronepath'){
      const rocks=new Set([1,6,11,13,18,23]),goal=24;let pos=0,route=[];function move(dx,dy){const x=pos%5+dx,y=Math.floor(pos/5)+dy;if(x<0||x>4||y<0||y>4||rocks.has(y*5+x)){pos=0;route=[];message('COLLISION · RESET');return;}route.push(pos);pos=y*5+x;if(pos===goal)finish();}button('↑',()=>move(0,-1));button('←',()=>move(-1,0));button('↓',()=>move(0,1));button('→',()=>move(1,0));button('RESET',()=>{pos=0;route=[];});
      loop(()=>{for(let i=0;i<25;i++){const x=180+i%5*49,y=45+Math.floor(i/5)*49;g.fillStyle=i===goal?'#217a53':rocks.has(i)?'#793e47':route.includes(i)?'#24506a':'#183347';roundRect(g,x,y,45,45,7);g.fill();if(rocks.has(i))label(g,'×',x+22,y+28,22,C.red,'center');if(i===goal)label(g,'DOCK',x+22,y+26,10,C.green,'center');if(i===pos){circle(g,x+22,y+22,14,C.cyan);circle(g,x+25,y+18,4,C.text);}}label(g,'REACH THE GREEN DOCK',300,330,15,C.cyan,'center');});
    }
    if (type === "wiring") {
      const palette = [
        { id: "A", color: "#ff7185" }, { id: "B", color: "#60b9ff" },
        { id: "C", color: "#ffcf71" }, { id: "D", color: "#ad95ff" },
      ];
      const left = shuffled(palette), right = shuffled(palette), connected = new Set();
      let drag = -1, cursor = { x: 0, y: 0 }, pointer = null, miss = 0;
      const rowY = row => 73 + row * 70;
      function wire(row, x, y, color) {
        g.save(); g.lineCap = "round"; g.lineWidth = 12; g.strokeStyle = "#020710";
        const path = () => { g.beginPath(); g.moveTo(78, rowY(row)); g.bezierCurveTo(225, rowY(row) + 42, x - 140, y + 42, x, y); };
        path(); g.stroke();
        g.lineWidth = 7; g.strokeStyle = color; g.shadowColor = color; g.shadowBlur = 9; path(); g.stroke();
        g.lineWidth = 2; g.strokeStyle = "#ffffff55"; g.shadowBlur = 0; path(); g.stroke(); g.restore();
      }
      listen(canvas, "pointerdown", event => {
        const p = point(event), row = Math.round((p.y - 73) / 70);
        if (row < 0 || row > 3 || Math.hypot(p.x - 78, p.y - rowY(row)) > 29 || connected.has(left[row].id)) return;
        capture(canvas, event); pointer = event.pointerId; drag = row; cursor = p;
      });
      listen(canvas, "pointermove", event => { if (pointer === event.pointerId) cursor = point(event); });
      listen(canvas, "pointerup", event => {
        if (pointer !== event.pointerId || drag < 0) return;
        const p = point(event), row = Math.round((p.y - 73) / 70);
        if (row >= 0 && row < 4 && Math.hypot(p.x - 522, p.y - rowY(row)) <= 31 && left[drag].id === right[row].id) {
          connected.add(left[drag].id);
        } else miss = 0.9;
        drag = -1; pointer = null;
        if (connected.size === 4) finish();
      });
      listen(canvas, "pointercancel", () => { drag = -1; pointer = null; });
      listen(global, "blur", () => { drag = -1; pointer = null; });
      loop(dt => {
        miss = Math.max(0, miss - dt);
        label(g, "INPUT", 78, 30, 11, C.muted, "center"); label(g, "OUTPUT", 522, 30, 11, C.muted, "center");
        for (let row = 0; row < 4; row++) if (connected.has(left[row].id)) wire(row, 522, rowY(right.findIndex(v => v.id === left[row].id)), left[row].color);
        if (drag >= 0) wire(drag, cursor.x, cursor.y, left[drag].color);
        for (let row = 0; row < 4; row++) {
          for (const [x, value] of [[78, left[row]], [522, right[row]]]) {
            circle(g, x, rowY(row), 25, "#203546"); circle(g, x, rowY(row), 18, value.color);
            label(g, value.id, x, rowY(row) + 5, 14, "#07101d", "center");
            if (connected.has(value.id)) { g.strokeStyle = C.green; g.lineWidth = 2; g.beginPath(); g.arc(x, rowY(row), 29, 0, TAU); g.stroke(); }
          }
        }
        label(g, connected.size + " / 4 circuits restored", 300, 337, 13, C.cyan, "center");
        message(miss > 0 ? "WRONG SOCKET" : "");
      });
    }

    if (type === "asteroids") {
      let rocks = [], shots = [], hits = 0, spawn = 0, cooldown = 0, firing = false;
      let aim = { x: 300, y: 100 };
      function fire() {
        if (cooldown > 0) return;
        const angle = Math.atan2(aim.y - 337, aim.x - 300);
        shots.push({ x: 300, y: 337, px: 300, py: 337, vx: Math.cos(angle) * 670, vy: Math.sin(angle) * 670 });
        cooldown = 0.16;
      }
      // Sweep each projectile relative to each moving asteroid to prevent tunneling.
      function impact(shot, rock) {
        const ax = shot.px - rock.px, ay = shot.py - rock.py;
        const dx = (shot.x - rock.x) - ax, dy = (shot.y - rock.y) - ay;
        const radius = rock.radius + 3.5, c = ax * ax + ay * ay - radius * radius;
        if (c <= 0) return 0;
        const a = dx * dx + dy * dy;
        if (a < 1e-10) return null;
        const b = 2 * (ax * dx + ay * dy), discriminant = b * b - 4 * a * c;
        if (discriminant < 0) return null;
        const t = (-b - Math.sqrt(discriminant)) / (2 * a);
        return t >= 0 && t <= 1 ? t : null;
      }
      listen(canvas, "pointermove", event => { aim = point(event); });
      listen(canvas, "pointerdown", event => { capture(canvas, event); aim = point(event); firing = true; fire(); });
      const release = () => { firing = false; };
      listen(canvas, "pointerup", release); listen(canvas, "pointercancel", release); listen(global, "blur", release);
      spaceAction(() => { firing = true; fire(); }, release);
      hint("Hold mouse / touch · SPACE also fires");
      loop((dt, time) => {
        cooldown = Math.max(0, cooldown - dt); spawn -= dt;
        if (firing) fire();
        if (spawn <= 0) {
          spawn = 0.6 + Math.random() * 0.35;
          const x = 40 + Math.random() * 520;
          rocks.push({ x, y: -27, px: x, py: -27, vx: (Math.random() - 0.5) * 70, vy: 43 + Math.random() * 40, radius: 17 + Math.random() * 10, angle: Math.random() * TAU, spin: (Math.random() - 0.5) * 2, shape: Array.from({ length: 9 }, () => 0.76 + Math.random() * 0.24) });
        }
        g.strokeStyle = "#1b4c50"; g.lineWidth = 1;
        for (const radius of [70, 140, 210, 280]) { g.beginPath(); g.arc(300, 190, radius, 0, TAU); g.stroke(); }
        g.save(); g.translate(300, 190); g.rotate(time * 0.7); g.strokeStyle = "#58e7ec30"; g.beginPath(); g.moveTo(0, 0); g.lineTo(290, 0); g.stroke(); g.restore();
        for (const r of rocks) { r.px = r.x; r.py = r.y; r.x += r.vx * dt; r.y += r.vy * dt; r.angle += r.spin * dt; }
        for (const s of shots) {
          s.px = s.x; s.py = s.y; s.x += s.vx * dt; s.y += s.vy * dt;
          let nearest = null, first = Infinity;
          for (const r of rocks) {
            if (r.dead) continue;
            const t = impact(s, r);
            if (t !== null && t < first) { first = t; nearest = r; }
          }
          if (nearest) { nearest.dead = true; s.dead = true; hits++; }
        }
        for (const r of rocks) {
          if (r.dead) { circle(g, r.x, r.y, r.radius + 5, "#ffcf7188"); continue; }
          g.save(); g.translate(r.x, r.y); g.rotate(r.angle); g.beginPath();
          r.shape.forEach((v, i) => { const a = i / r.shape.length * TAU; const x = Math.cos(a) * r.radius * v, y = Math.sin(a) * r.radius * v; if (!i) g.moveTo(x, y); else g.lineTo(x, y); });
          g.closePath(); g.fillStyle = "#607e8c"; g.fill(); g.strokeStyle = "#b0ccd5"; g.lineWidth = 1.5; g.stroke();
          circle(g, -5, -3, r.radius * 0.22, "#385460"); g.restore();
        }
        g.save(); g.strokeStyle = C.cyan; g.lineWidth = 3; g.shadowColor = C.cyan; g.shadowBlur = 9;
        for (const s of shots) { if (s.dead) continue; g.beginPath(); g.moveTo(s.x - s.vx * 0.016, s.y - s.vy * 0.016); g.lineTo(s.x, s.y); g.stroke(); }
        g.restore();
        rocks = rocks.filter(r => !r.dead && r.y < H + 40 && r.x > -40 && r.x < W + 40);
        shots = shots.filter(s => !s.dead && s.x > -20 && s.x < W + 20 && s.y > -20 && s.y < H + 20);
        g.strokeStyle = C.cyan; g.lineWidth = 1.5;
        g.beginPath(); g.arc(aim.x, aim.y, 13, 0, TAU); g.moveTo(aim.x - 21, aim.y); g.lineTo(aim.x - 8, aim.y); g.moveTo(aim.x + 8, aim.y); g.lineTo(aim.x + 21, aim.y); g.moveTo(aim.x, aim.y - 21); g.lineTo(aim.x, aim.y - 8); g.moveTo(aim.x, aim.y + 8); g.lineTo(aim.x, aim.y + 21); g.stroke();
        g.save(); g.translate(300, 337); g.rotate(Math.atan2(aim.y - 337, aim.x - 300) + Math.PI / 2); g.fillStyle = C.cyan; g.beginPath(); g.moveTo(0, -17); g.lineTo(12, 10); g.lineTo(0, 5); g.lineTo(-12, 10); g.closePath(); g.fill(); g.restore();
        g.fillStyle = "#07101de8"; g.fillRect(0, 0, 600, 39);
        label(g, "DEFENSE ARRAY", 20, 25, 11, C.muted); label(g, String(Math.min(10, hits)).padStart(2, "0") + " / 10", 580, 26, 18, C.cyan, "right");
        message("");
        if (hits >= 10) finish();
      });
    }

    if (type === "distributor") {
      const angles = [1.7, 3.8, 2.5], speeds = [1.35, -1.95, 2.45];
      let locked = 0, miss = 0;
      function lock() {
        if (locked >= 3) return;
        const error = Math.abs(Math.atan2(Math.sin(angles[locked]), Math.cos(angles[locked])));
        if (error <= 0.22) { angles[locked] = 0; locked++; if (locked === 3) finish(); }
        else miss = 0.8;
      }
      const lockButton = button("LOCK RING 1", lock); hint("Click ring / button · SPACE");
      listen(canvas, "pointerdown", event => { capture(canvas, event); lock(); }); spaceAction(lock);
      loop(dt => {
        miss = Math.max(0, miss - dt);
        for (let j = 0; j < 3; j++) {
          if (j >= locked) angles[j] += dt * speeds[j];
          const r = 132 - j * 34;
          g.lineWidth = 15; g.strokeStyle = j < locked ? "#235f47" : "#24384b"; g.beginPath(); g.arc(300, 180, r, 0, TAU); g.stroke();
          g.strokeStyle = j < locked ? C.green : j === locked ? C.yellow : "#607c94";
          g.lineWidth = j === locked ? 13 : 6; g.beginPath(); g.arc(300, 180, r, -0.22, 0.22); g.stroke();
          circle(g, 300 + Math.cos(angles[j]) * r, 180 + Math.sin(angles[j]) * r, j === locked ? 10 : 7, j < locked ? C.green : C.text);
        }
        circle(g, 300, 180, 31, "#153347"); label(g, locked + " / 3", 300, 186, 16, C.text, "center");
        g.strokeStyle = miss > 0 ? C.red : C.cyan; g.lineWidth = 3; g.beginPath(); g.moveTo(341, 180); g.lineTo(466, 180); g.stroke();
        circle(g, 469, 180, 6, C.cyan); label(g, "CONTACT", 469, 211, 10, C.muted, "center");
        label(g, "PHASE ALIGNMENT", 300, 30, 11, C.muted, "center");
        lockButton.textContent = "LOCK RING " + (locked + 1);
        message(miss > 0 ? "MISSED" : "");
      });
    }

    if (type === "fuel") {
      let level = 0, pressure = 0, held = false, settle = 0, flash = 0;
      let warning = "";
      const pump = button("HOLD PUMP"); holdButton(pump, value => { held = value; });
      spaceAction(() => { held = true; pump.dataset.held = "true"; }, () => { held = false; pump.dataset.held = "false"; });
      hint("Hold mouse / touch · SPACE");
      loop((dt, time) => {
        pressure += ((held ? 1 : 0) - pressure) * (1 - Math.exp(-dt * 5.5));
        level += pressure * dt * 0.25; flash = Math.max(0, flash - dt);
        if (level > 1.001 || (!held && pressure < 0.01 && level > 0.95)) {
          warning = level > 1 ? "Overflow detected. Tank drained — try again." : "Above the safe range. Tank drained — release earlier.";
          level = 0; pressure = 0; held = false; settle = 0; flash = 2; pump.dataset.held = "false";
        }
        if (!held && pressure < 0.01 && level >= 0.85 && level <= 0.95) settle += dt;
        else settle = 0;
        const tx = 180, ty = 45, tw = 240, th = 262;
        g.fillStyle = "#0d1d2c"; roundRect(g, tx, ty, tw, th, 12); g.fill();
        g.fillStyle = "#21634466"; g.fillRect(tx + 3, ty + th * 0.05, tw - 6, th * 0.1);
        g.save(); roundRect(g, tx + 3, ty + 3, tw - 6, th - 6, 9); g.clip();
        const surface = ty + th - level * th;
        const fluid = g.createLinearGradient(0, surface, 0, ty + th); fluid.addColorStop(0, "#63eeef"); fluid.addColorStop(1, "#237dba");
        g.fillStyle = fluid; g.beginPath(); g.moveTo(tx, ty + th);
        for (let x = tx; x <= tx + tw; x += 3) g.lineTo(x, surface + Math.sin(x * 0.052 + time * 8) * (0.9 + pressure * 4));
        g.lineTo(tx + tw, ty + th); g.closePath(); g.fill();
        for (let i = 0; i < 8 && pressure > 0.1; i++) { const by = ty + th - ((time * 70 + i * 37) % Math.max(1, level * th)); circle(g, tx + 30 + i * 26, by, 2 + i % 3, "#b7ffff55"); }
        g.restore(); g.strokeStyle = flash ? C.red : "#54788d"; g.lineWidth = 3; roundRect(g, tx, ty, tw, th, 12); g.stroke();
        for (const percent of [25, 50, 75, 85, 95]) {
          const y = ty + th * (1 - percent / 100);
          g.strokeStyle = percent >= 85 ? C.green : "#34566c"; g.lineWidth = 1; g.beginPath(); g.moveTo(tx - 12, y); g.lineTo(tx + 11, y); g.stroke();
          label(g, percent + "%", tx - 19, y + 4, 11, percent >= 85 ? C.green : C.muted, "right");
        }
        label(g, "SAFE FILL", 446, 61, 10, C.green); label(g, "85–95%", 446, 79, 11, C.green);
        label(g, Math.round(level * 100) + "%", 300, 190, 39, C.text, "center");
        label(g, "PUMP PRESSURE", 180, 333, 10, C.muted); bar(g, 302, 325, 118, 9, pressure, held ? C.yellow : C.cyan);
        message(flash > 0 ? warning : held ? "PRESSURE ↑" : level > 0.02 && level < 0.85 && pressure < 0.02 ? "UNDERFILLED" : "RELEASE ~85%");
        if (settle >= 0.4) finish();
      });
    }

    if (type === "repair-lights") {
      const values = Array.from({ length: 5 }, () => Math.random() > 0.55);
      if (values.every(Boolean)) values[2] = false;
      const panel = document.createElement("div"); panel.className = "st-breakers"; toolbar.append(panel);
      const switches = values.map((value, index) => button("", () => {
        values[index] = !values[index]; update();
        if (values.every(Boolean)) finish();
      }, panel));
      function update() { switches.forEach((b, i) => { b.textContent = "BREAKER " + (i + 1) + "\n" + (values[i] ? "ON" : "OFF"); b.setAttribute("aria-pressed", String(values[i])); }); }
      update();
      loop((dt, time) => {
        label(g, "MAIN DISTRIBUTION BUS", 300, 35, 12, C.muted, "center");
        g.strokeStyle = "#254354"; g.lineWidth = 5; g.beginPath(); g.moveTo(74, 83); g.lineTo(526, 83); g.stroke();
        for (let i = 0; i < 5; i++) {
          const x = 100 + i * 100, on = values[i];
          g.strokeStyle = on ? C.green : "#3c4a5c"; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 83); g.lineTo(x, 155); g.moveTo(x, 211); g.lineTo(x, 275); g.stroke();
          g.fillStyle = "#162b3b"; roundRect(g, x - 30, 145, 60, 79, 10); g.fill();
          g.fillStyle = on ? "#294e40" : "#472c39"; roundRect(g, x - 16, 156, 32, 55, 7); g.fill();
          g.fillStyle = on ? C.green : C.red; roundRect(g, x - 20, on ? 158 : 187, 40, 21, 5); g.fill();
          circle(g, x, 278, 12, on ? C.green : "#ff718566");
          label(g, String(i + 1), x, 317, 12, C.muted, "center");
        }
        label(g, values.filter(Boolean).length + " / 5 circuits online", 300, 347, 13, C.cyan, "center");
        message("");
      });
    }

    if (type === "repair-comms") {
      const target = Math.round(170 + Math.random() * 660) / 10;
      let tuning = 35, held = false, progress = 0;
      const slider = document.createElement("input"); slider.type = "range"; slider.min = "0"; slider.max = "100"; slider.step = "0.1"; slider.value = String(tuning);
      slider.className = "st-slider"; slider.setAttribute("aria-label", "Receiver frequency"); toolbar.append(slider);
      listen(slider, "input", () => { tuning = Number(slider.value); progress = 0; });
      const lock = button("HOLD LOCK SIGNAL"); holdButton(lock, value => { held = value; });
      spaceAction(() => { held = true; lock.dataset.held = "true"; }, () => { held = false; lock.dataset.held = "false"; });
      loop((dt, time) => {
        const error = Math.abs(tuning - target), aligned = error <= 1.1;
        progress = clamp(progress + dt * (held && aligned ? 1 : -1.8), 0, 1.1);
        label(g, "TARGET", 30, 35, 11, C.muted); label(g, target.toFixed(1) + " MHz", 30, 61, 23, C.green);
        label(g, "RECEIVER", 570, 35, 11, C.muted, "right"); label(g, tuning.toFixed(1) + " MHz", 570, 61, 23, aligned ? C.green : C.yellow, "right");
        for (const [frequency, color] of [[target, "#66e6a4aa"], [tuning, C.cyan]]) {
          g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
          for (let x = 25; x <= 575; x += 2) { const y = 177 + Math.sin(x * (0.016 + frequency / 2000) + time * 1.7) * 60; if (x === 25) g.moveTo(x, y); else g.lineTo(x, y); }
          g.stroke();
        }
        g.strokeStyle = "#34566b"; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 280); g.lineTo(560, 280); g.stroke();
        circle(g, 40 + target / 100 * 520, 280, 8, C.green); circle(g, 40 + tuning / 100 * 520, 280, 5, C.cyan);
        label(g, "0", 40, 302, 10, C.muted, "center"); label(g, "100 MHz", 560, 302, 10, C.muted, "right");
        bar(g, 125, 324, 350, 10, progress / 1.1, C.green);
        message(aligned ? held ? "SYNC…" : "HOLD LOCK" : "");
        if (progress >= 1.1) finish();
      });
    }

    if (type === "repair-reactor") {
      let stage = 0, progress = 0, held = false;
      const scan = button("HOLD SCANNER A"); holdButton(scan, value => { held = value; if (!held) progress = 0; });
      spaceAction(() => { held = true; scan.dataset.held = "true"; }, () => { held = false; progress = 0; scan.dataset.held = "false"; });
      function hand(x, y, color, time, enabled) {
        g.fillStyle = "#102837"; roundRect(g, x - 80, y - 94, 160, 196, 17); g.fill(); g.strokeStyle = color; g.lineWidth = 2; g.stroke();
        g.strokeStyle = color; g.lineWidth = 11; g.lineCap = "round";
        g.beginPath(); g.moveTo(x - 29, y + 36); g.lineTo(x - 47, y - 2); g.lineTo(x - 39, y - 9); g.lineTo(x - 24, y + 4); g.lineTo(x - 24, y - 49);
        g.moveTo(x - 8, y - 10); g.lineTo(x - 8, y - 64); g.moveTo(x + 9, y - 10); g.lineTo(x + 9, y - 61); g.moveTo(x + 26, y - 7); g.lineTo(x + 26, y - 43); g.stroke();
        g.fillStyle = color; roundRect(g, x - 29, y - 15, 62, 62, 15); g.fill();
        if (enabled) { const sy = y - 80 + ((time * 65) % 165); g.fillStyle = "#b7ffef77"; g.fillRect(x - 65, sy, 130, 3); }
        g.lineCap = "butt";
      }
      loop((dt, time) => {
        if (held) progress += dt; else progress = 0;
        if (progress >= 2) {
          stage++; progress = 0; held = false; scan.dataset.held = "false";
          if (stage >= 2) { finish(); return; }
          scan.textContent = "HOLD SCANNER B";
        }
        label(g, "REACTOR STABILIZATION", 300, 29, 12, C.muted, "center");
        hand(185, 172, stage > 0 ? C.green : C.cyan, time, stage === 0 && held);
        hand(415, 172, stage === 1 ? C.cyan : "#36576c", time, stage === 1 && held);
        label(g, stage > 0 ? "A · STABLE" : "A · SCAN REQUIRED", 185, 295, 11, stage > 0 ? C.green : C.cyan, "center");
        label(g, stage === 1 ? "B · SCAN REQUIRED" : "B · LOCKED", 415, 295, 11, stage === 1 ? C.cyan : C.muted, "center");
        bar(g, 145, 321, 310, 11, progress / 2, C.green);
        message(held ? "Maintain contact: " + Math.min(100, Math.round(progress / 2 * 100)) + "%" : "Hold scanner " + (stage === 0 ? "A" : "B") + " · 2s");
      });
    }


    // Map-exclusive tasks. They all require active pointer or slider input and have
    // independent completion criteria; no artificial 'complete' button exists.
    if (type === "starchart") {
      const stars = Array.from({length: 5}, (_, i) => ({x: 85 + (i % 3) * 193 + Math.random() * 25, y: 80 + Math.floor(i / 3) * 150 + (i % 2) * 18}));
      let next = 0, wrong = 0;
      listen(canvas, "pointerdown", e => {
        const p=point(e), index=stars.findIndex(s=>Math.hypot(s.x-p.x,s.y-p.y)<26);
        if(index===next) {next++;if(next===stars.length)finish();} else if(index>=0)wrong=0.9;
      });
      loop((dt,time)=>{
        wrong=Math.max(0,wrong-dt);
        for(let i=0;i<65;i++){const x=(i*137+17)%W,y=(i*83+41)%H;circle(g,x,y,(i%3+1)*.55,"#b6d8ed77");}
        g.lineWidth=4;g.strokeStyle=C.green;g.beginPath();
        for(let i=0;i<next;i++){const s=stars[i];if(i===0)g.moveTo(s.x,s.y);else g.lineTo(s.x,s.y);}g.stroke();
        stars.forEach((s,i)=>{circle(g,s.x,s.y,24,i<next?C.green:i===next?C.yellow:"#345a7c");circle(g,s.x,s.y,15,"#102337");label(g,String(i+1),s.x,s.y+5,17,i<next?C.green:C.text,"center");});
        label(g,"FLIGHT COMPUTER / ROUTE "+next+" OF 5",300,29,13,C.cyan,"center");
        message(wrong?"WRONG WAYPOINT":"Choose the glowing waypoint "+(next+1)+" of 5.");
      });
    }

    if (type === "shields") {
      const target=[33+Math.floor(Math.random()*35),33+Math.floor(Math.random()*35)];
      let values=[10,90],held=false,stable=0;
      const controls=[];
      for(let i=0;i<2;i++){
        const slider=document.createElement("input");slider.type="range";slider.min="0";slider.max="100";slider.value=String(values[i]);slider.className="st-slider";
        slider.setAttribute("aria-label",["Phase A","Phase B"][i]);toolbar.append(slider);controls.push(slider);
        listen(slider,"input",()=>{values[i]=Number(slider.value);});
      }
      const b=button("HOLD SHIELD LINK");holdButton(b,v=>held=v);spaceAction(()=>held=true,()=>held=false);
      loop((dt,time)=>{
        const aligned=values.every((v,i)=>Math.abs(v-target[i])<=2);
        stable=clamp(stable+dt*(held&&aligned?1:-2),0,1.5);
        for(let i=0;i<2;i++){
          const y=125+i*115;
          label(g,"PHASE "+String.fromCharCode(65+i)+" TARGET: "+target[i],55,y-31,15,C.green);
          label(g,"CURRENT: "+values[i],535,y-31,15,Math.abs(values[i]-target[i])<=2?C.green:C.yellow,"right");
          g.strokeStyle="#35526c";g.lineWidth=10;g.beginPath();g.moveTo(55,y);g.lineTo(545,y);g.stroke();
          circle(g,55+target[i]*4.9,y,13,C.green);circle(g,55+values[i]*4.9,y,9,C.cyan);
          g.strokeStyle=i?"#80caff":"#66e6a4";g.lineWidth=2;g.beginPath();
          for(let x=45;x<=550;x+=3){const yy=y+32+Math.sin((x+time*65)*.023*(i+1))*11;if(x===45)g.moveTo(x,yy);else g.lineTo(x,yy);}g.stroke();
        }
        bar(g,145,322,310,12,stable/1.5,C.green);
        message(aligned?(held?"Stabilizing shield...":"HOLD LINK"):"");
        if(stable>=1.5)finish();
      });
    }

    if (type === "cargo") {
      const colors=["#ff7185","#66e6a4","#60b9ff","#ffcf71"];
      let crates=colors.map((color,i)=>({id:i,color,x:75+i*145,y:104,placed:false})),grab=-1,offset={x:0,y:0};
      listen(canvas,"pointerdown",e=>{const p=point(e);grab=crates.findIndex(c=>!c.placed&&Math.abs(c.x-p.x)<36&&Math.abs(c.y-p.y)<30);if(grab>=0){offset={x:crates[grab].x-p.x,y:crates[grab].y-p.y};capture(canvas,e);}});
      listen(canvas,"pointermove",e=>{if(grab<0)return;const p=point(e);crates[grab].x=clamp(p.x+offset.x,26,574);crates[grab].y=clamp(p.y+offset.y,26,330);});
      listen(canvas,"pointerup",e=>{if(grab<0)return;const p=point(e),c=crates[grab],bx=77+c.id*145;if(Math.hypot(p.x-bx,p.y-276)<50){c.placed=true;c.x=bx;c.y=276;if(crates.every(q=>q.placed))finish();}else{c.x=75+c.id*145;c.y=104;}grab=-1;});
      listen(canvas,"pointercancel",()=>{grab=-1;});
      loop(()=>{
        label(g,"CARGO DECK / SORT BY COLOR",300,29,13,C.cyan,"center");
        for(let i=0;i<4;i++){const x=77+i*145;g.strokeStyle=colors[i];g.lineWidth=3;g.strokeRect(x-45,234,90,87);label(g,"BAY "+(i+1),x,337,10,C.muted,"center");}
        crates.forEach(c=>{g.fillStyle=c.color;roundRect(g,c.x-29,c.y-24,58,48,6);g.fill();label(g,"✦",c.x,c.y+6,21,"#101827","center");});
        message(crates.filter(c=>c.placed).length+" of 4 LOADED");
      });
    }

    if (type === "solar") {
      const target=Array.from({length:3},()=>Math.floor(Math.random()*8));
      const values=target.map(v=>(v+2+Math.floor(Math.random()*5))%8);
      const positions=[115,300,485];
      listen(canvas,"pointerdown",e=>{const p=point(e),idx=positions.findIndex(x=>Math.hypot(p.x-x,p.y-165)<69);if(idx<0)return;values[idx]=(values[idx]+1)%8;if(values.every((v,i)=>v===target[i]))finish();});
      loop((dt,time)=>{
        label(g,"SELENE / SOLAR TRACKING",300,29,13,C.cyan,"center");
        positions.forEach((x,i)=>{
          circle(g,x,165,70,"#132d46");g.strokeStyle="#426b85";g.lineWidth=2;g.beginPath();g.arc(x,165,72,0,TAU);g.stroke();
          for(let j=0;j<8;j++){const a=j*TAU/8;circle(g,x+Math.cos(a)*58,165+Math.sin(a)*58,4,j===target[i]?C.green:"#4f7086");}
          const a=values[i]*TAU/8,b=target[i]*TAU/8;
          g.save();g.translate(x,165);g.rotate(a);g.fillStyle="#458ac5";g.fillRect(-38,-13,76,26);g.fillStyle=C.yellow;g.beginPath();g.moveTo(47,0);g.lineTo(27,-10);g.lineTo(27,10);g.closePath();g.fill();g.strokeStyle="#9fd2ff";for(let j=-23;j<=23;j+=16){g.beginPath();g.moveTo(j,-13);g.lineTo(j,13);g.stroke();}g.restore();
          g.strokeStyle=C.green;g.lineWidth=4;g.beginPath();g.moveTo(x+Math.cos(b)*52,165+Math.sin(b)*52);g.lineTo(x+Math.cos(b)*75,165+Math.sin(b)*75);g.stroke();
          label(g,"ARRAY "+(i+1),x,263,13,values[i]===target[i]?C.green:C.text,"center");
        });
        label(g,"GREEN MARKERS SHOW THE SUN ANGLE",300,321,12,C.muted,"center");
        message(values.filter((v,i)=>v===target[i]).length+" / 3 ALIGNED");
      });
    }

    if (type === "samples") {
      const minerals=[{name:"ICE",color:"#99e7ff",peaks:[2,5,8]},{name:"IRON",color:"#ff9d77",peaks:[1,4,7]},{name:"SILICA",color:"#d6d7fa",peaks:[3,6,9]}];
      let round=0,choice=Math.floor(Math.random()*3),miss=0;
      const xs=[116,300,484];
      listen(canvas,"pointerdown",e=>{const p=point(e),i=xs.findIndex(x=>Math.abs(p.x-x)<65&&p.y>220&&p.y<319);if(i<0)return;
        if(i===choice){round++;choice=Math.floor(Math.random()*3);if(round>=5)finish();}else miss=.7;});
      loop(dt=>{
        miss=Math.max(0,miss-dt);label(g,"MOON LAB / SPECTRAL ANALYZER",300,29,13,C.cyan,"center");
        label(g,"MATCH THE PATTERN: "+(round+1)+" / 5",300,58,12,C.muted,"center");
        for(let j=0;j<10;j++){const x=80+j*49;g.strokeStyle="#264358";g.beginPath();g.moveTo(x,78);g.lineTo(x,184);g.stroke();}
        for(const n of minerals[choice].peaks){const x=80+n*49;g.strokeStyle=C.green;g.lineWidth=7;g.beginPath();g.moveTo(x,185);g.lineTo(x,104);g.stroke();}
        minerals.forEach((m,i)=>{const x=xs[i];g.fillStyle="#1a3245";roundRect(g,x-66,222,132,99,10);g.fill();for(let j=0;j<10;j++){g.fillStyle='#365163';g.fillRect(x-45+j*10,240,2,40);}for(const n of m.peaks){g.fillStyle=m.color;g.fillRect(x-45+n*10,240,5,40);}label(g,m.name,x,305,13,C.text,"center");});
        message(miss?"WRONG SAMPLE":"");
      });
    }

    if (type === "oxygen") {
      const targetO=18+Math.floor(Math.random()*10),targetN=100-targetO;
      let o=50,n=50,stabilized=0,held=false;
      const sliders=[];
      for(const [name,value] of [["Oxygen",o],["Nitrogen",n]]){const s=document.createElement("input");s.type="range";s.min="0";s.max="100";s.value=value;s.className="st-slider";s.setAttribute("aria-label",name+" percent");toolbar.append(s);sliders.push(s);}
      listen(sliders[0],"input",()=>o=Number(sliders[0].value));listen(sliders[1],"input",()=>n=Number(sliders[1].value));
      const seal=button("HOLD ATMOSPHERE SEAL");holdButton(seal,v=>held=v);spaceAction(()=>held=true,()=>held=false);
      loop(dt=>{
        const balanced=Math.abs(o-targetO)<=2&&Math.abs(n-targetN)<=2&&Math.abs(o+n-100)<=3;
        stabilized=clamp(stabilized+dt*(balanced&&held?1:-2),0,1.3);
        label(g,"HABITAT LIFE SUPPORT / ATMOSPHERE",300,31,13,C.cyan,"center");
        [["OXYGEN",o,targetO,C.cyan],["NITROGEN",n,targetN,C.yellow]].forEach(([name,value,target,color],i)=>{
          const y=95+i*102;label(g,name+"  "+value+"%",60,y,17,color);label(g,"TARGET "+target+"%",540,y,12,C.green,"right");bar(g,60,y+20,480,21,value/100,color);
          g.strokeStyle=C.green;g.lineWidth=3;g.strokeRect(60+target/100*480-2,y+17,4,28);
        });
        bar(g,140,323,320,11,stabilized/1.3,C.green);
        message(balanced?(held?"Sealing the stable oxygen mixture...":"HOLD SEAL"):"O₂ + N₂ = 100%");
        if(stabilized>=1.3)finish();
      });
    }

    if (type === "coolant") {
      const goals=Array.from({length:4},()=>Math.floor(Math.random()*4)),val=goals.map(v=>(v+1+Math.floor(Math.random()*3))%4),xs=[86,228,372,514];
      listen(canvas,"pointerdown",e=>{const p=point(e),i=xs.findIndex(x=>Math.hypot(p.x-x,p.y-177)<57);if(i<0)return;val[i]=(val[i]+1)%4;if(val.every((v,j)=>v===goals[j]))finish();});
      loop((dt,time)=>{
        label(g,"CALDERA / HIGH PRESSURE COOLANT",300,29,13,C.cyan,"center");
        xs.forEach((x,i)=>{
          g.strokeStyle="#426a86";g.lineWidth=13;g.beginPath();g.moveTo(x,63);g.lineTo(x,297);g.stroke();
          circle(g,x,177,51,"#18364a");g.strokeStyle="#6fa8b4";g.lineWidth=4;g.beginPath();g.arc(x,177,49,0,TAU);g.stroke();
          g.save();g.translate(x,177);g.rotate(val[i]*Math.PI/2);g.fillStyle=val[i]===goals[i]?C.green:C.yellow;g.beginPath();g.moveTo(0,-37);g.lineTo(-13,-9);g.lineTo(13,-9);g.fill();g.restore();
          label(g,"TARGET",x,276,11,C.muted,"center");label(g,["UP","RIGHT","DOWN","LEFT"][goals[i]],x,295,12,C.green,"center");
          label(g,"VALVE "+(i+1),x,89,11,C.text,"center");
        });
        message(val.filter((v,i)=>v===goals[i]).length+" / 4 ALIGNED");
      });
    }

    if (type === "ores") {
      const minerals=[{id:"Fe",name:"IRON",color:"#e77a63",property:"Magnetic / dense"},{id:"Cu",name:"COPPER",color:"#f2bb78",property:"Conductive / orange"},{id:"S",name:"SULFUR",color:"#e4d86b",property:"Brittle / yellow"}];
      const samples=shuffled([0,1,2,0,1,2]);let step=0,miss=0;
      function choose(i){if(samples[step]===i){step++;miss=0;if(step===samples.length)finish();}else miss=1;}
      minerals.forEach((m,i)=>button(m.name+' ('+m.id+')',()=>choose(i)));
      listen(canvas,'pointerdown',e=>{const p=point(e);const i=[106,300,494].findIndex(x=>Math.abs(p.x-x)<=82&&p.y>=207&&p.y<=326);if(i>=0)choose(i);});
      loop(dt=>{miss=Math.max(0,miss-dt);const m=minerals[samples[step]];label(g,'GEOLOGY LAB / ORE ANALYZER',300,28,14,C.cyan,'center');label(g,'SAMPLE '+(step+1)+' / '+samples.length,300,55,12,C.muted,'center');
        g.fillStyle=m.color;g.beginPath();g.moveTo(267,82);g.lineTo(326,73);g.lineTo(351,114);g.lineTo(325,151);g.lineTo(267,147);g.lineTo(247,109);g.closePath();g.fill();label(g,m.id,300,121,25,'#111c2b','center');label(g,m.property,300,183,16,C.text,'center');
        minerals.forEach((v,i)=>{const x=106+i*194;g.fillStyle='#203849';roundRect(g,x-82,207,164,119,12);g.fill();g.strokeStyle=v.color;g.lineWidth=2;g.stroke();label(g,v.name,x,247,15,v.color,'center');label(g,v.id,x,281,25,C.text,'center');label(g,'SELECT',x,308,11,C.muted,'center');});
        bar(g,48,340,504,8,step/samples.length,C.green);message(miss?'WRONG MINERAL':'');});
    }

    if (type === "seismic") {
      let locked=0,angle=1.8,miss=0;
      function lock(){const y=Math.sin(angle);if(Math.abs(y)<.14){locked++;angle=1.4+Math.random()*1.5;if(locked>=3)finish();}else miss=.85;}
      const b=button("LOCK SEISMIC SENSOR",lock);listen(canvas,"pointerdown",lock);spaceAction(lock);
      loop((dt,time)=>{
        angle+=dt*(2+locked*.65);miss=Math.max(0,miss-dt);
        label(g,"MAGMA OUTPOST / SEISMIC ARRAY",300,29,13,C.cyan,"center");
        g.strokeStyle=C.green;g.lineWidth=2;g.beginPath();g.moveTo(45,180);g.lineTo(555,180);g.stroke();
        g.lineWidth=4;g.strokeStyle=miss?C.red:C.cyan;g.beginPath();
        for(let x=46;x<=554;x+=3){const yy=180+Math.sin(angle+(x-300)*.018)*87; if(x===46)g.moveTo(x,yy);else g.lineTo(x,yy);}g.stroke();
        circle(g,300,180+Math.sin(angle)*87,10,Math.abs(Math.sin(angle))<.14?C.green:C.yellow);
        g.strokeStyle="#c0d4e5";g.lineWidth=2;g.beginPath();g.moveTo(300,60);g.lineTo(300,300);g.stroke();
        label(g,"SYNC "+locked+" / 3",300,326,17,C.text,"center");
        message(miss?"MISSED":"");
      });
    }

    return cleanup;
  }

  global.StarshipTasks = Object.freeze({ mount });
})(window);





