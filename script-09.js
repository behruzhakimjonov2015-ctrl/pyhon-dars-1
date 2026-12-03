




(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const canvas = $("ship"), ctx = canvas.getContext("2d");
  const TAU = Math.PI * 2, keys = new Set(), touch = new Set(), knownDead = new Set(), meetingSeen = new Set();
  let selectedGameMode="classic";
  try{selectedGameMode=StarshipCore.gameModeOf(localStorage.getItem("starship-game-mode-v1"));}catch(_){}
  const rulesFor=id=>StarshipCore.gameModes[StarshipCore.gameModeOf(id)];
  const modeName=s=>rulesFor(s?.gameMode).name;
  const special=s=>s?.gameMode&&s.gameMode!=="classic";
  const chaseMode=s=>s?.gameMode==="hide"||s?.gameMode==="infection";
  const combatMode=s=>['zombie','battle','boss'].includes(s?.gameMode);
  function modeObjective(s,p){
    if(s.gameMode==='escape')return p.escaped?'EVACUATED':s.escapeReady?'ESCAPE POD · E':'REPAIR SYSTEMS';
    if(s.gameMode==='battle')return p.className+' · 15 POINTS';
    if(s.gameMode==='zombie')return 'SURVIVE 3 WAVES';
    if(s.gameMode==='boss')return 'DEFEAT BOSS';
    if(s.gameMode==='rush')return 'TASKS · '+s.modeTarget;
    if(!p.alive)return 'SPECTATING';
    return p.role==='Impostor'?(s.gameMode==='hide'?'CATCH RUNNERS':'INFECT SURVIVORS'):'SURVIVE';
  }
  function rememberGameMode(id){selectedGameMode=StarshipCore.gameModeOf(id);try{localStorage.setItem("starship-game-mode-v1",selectedGameMode);}catch(_){}updateModeUI();}
  function updateModeUI(){
    $("gameMode").value=selectedGameMode;$("gameModeHint").textContent=rulesFor(selectedGameMode).description;
    const mode=StarshipCore.gameModeOf(lobbyCache?.gameMode||selectedGameMode);$("lobbyGameMode").value=mode;$("lobbyGameMode").disabled=!lobbyCache?.isHost||lobbyCache.status!=="ready";$("lobbyGameModeHint").textContent=rulesFor(mode).description;
  }
  let selectedMapId="starship";
  try{selectedMapId=StarshipCore.getMap(localStorage.getItem("starship-map-v1")).id;}catch(_){}
  let selectedPlayerCount=StarshipCore.playerLimits.default;
  try{const saved=Number(localStorage.getItem("starship-player-count-v1"));if(Number.isInteger(saved)&&saved>=3&&saved<=15)selectedPlayerCount=saved;}catch(_){}
  const launchParams=new URLSearchParams(location.search),requestedCount=Number(launchParams.get("players")),requestedMap=launchParams.get("map");
  if(Number.isInteger(requestedCount)&&requestedCount>=3&&requestedCount<=15)selectedPlayerCount=requestedCount;
  if(requestedMap&&Object.prototype.hasOwnProperty.call(StarshipCore.maps,requestedMap))selectedMapId=requestedMap;
  if(StarshipCore.validGameMode(launchParams.get("gameMode")))selectedGameMode=launchParams.get("gameMode");
  let preview = StarshipCore.create({mode:"solo",mapId:selectedMapId,playerCount:selectedPlayerCount,name:"You",color:"#69e4d2",seed:21});
  let storyActive=null;
  let sim = null, modal = null, modalCleanup = () => {}, modalToken = 0;
  let paused = false, lastTime = performance.now(), accumulator = 0, hudTime = 0;
  let toastTimer = 0, cameraFeeds = [], meetingMessages = 0, sound = false, audio = null;
  let sceneCache = null, lastRosterKey = "";
  const petTrails=new Map(),killFX=[];let killBanner=null;
  function clearEffects(){petTrails.clear();killFX.length=0;killBanner?.remove();killBanner=null;}
  let networkSession = null, networkEpoch = 0, taskOpening = false, lastAlive = true, lobbyCache = null;
  let serverInfo = null, roundKey = "", joinTransport="peer-online";
  const peerMode=()=>networkSession?.transport==="peer-online";
  const segmentCache = new WeakMap(), viewCache = new Map();
  const titles = {"pulseroute":"Echo the radio signal","valveorder":"Prime reserve fuel lines","dockship":"Dock the cargo shuttle","fusefit":"Install rated cabin fuses","loadmass":"Balance shuttle cargo mass","growlight":"Set hydroponic light cycles","roverrepair":"Replace damaged rover wheels","vitals":"Stabilize the habitat monitor","excavate":"Excavate buried lunar relics","patchseal":"Seal habitat leaks","landcraft":"Land the supply module","icefracture":"Split the ice core","oreweight":"Weigh ore shipments","furnace":"Temper the molten alloy","crystal":"Reconstruct the crystal lattice","geartrain":"Align the gearbox","conveyor":"Collect alloy ingots","battery":"Distribute reserve charge",wiring:"Fix wiring",asteroids:"Asteroid defense",distributor:"Calibrate distributor",fuel:"Fuel engines",starchart:"Plot star route",shields:"Tune shield harmonics",cargo:"Sort supply cargo",solar:"Align solar arrays",samples:"Analyze moon samples",oxygen:"Mix oxygen supply",coolant:"Route lava coolant",ores:"Analyze ore",seismic:"Calibrate seismic sensor",decrypt:"Decode flight authorization",circuit:"Restore docking control grid",pressurelock:"Equalize pressure",samplefilter:"Filter contaminants",radar:"Track anomalies",dronepath:"Program drone route",lights:"Restore power",comms:"Restore communications",reactor:"Stabilize reactor",doors:"Bulkhead lockdown"};
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const human = () => sim && sim.state.players.find(p=>p.id===sim.state.playerId);
  const fmt = n => String(Math.floor(Math.max(0,n)/60)).padStart(2,"0")+":"+String(Math.floor(Math.max(0,n))%60).padStart(2,"0");
  const el = (tag,cls,text,parent) => {const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;if(parent)parent.append(e);return e;};
  const button = (label,fn,parent,cls="") => {const b=el("button",cls,label,parent);b.type="button";b.addEventListener("click",fn);return b;};
  function notify(message) {if(!message)return;$("toast").textContent=message;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,3700);}
  let engineAudio=null,stepBuffer=null,stepClock=0,alarmClock=0,otherClock=0;
  function initAudio(){
    if(!sound)return false;
    try{
      audio||=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});
      if(!stepBuffer){stepBuffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*.16),audio.sampleRate);const data=stepBuffer.getChannelData(0);for(let i=0;i<data.length;i++){const t=i/data.length;data[i]=(Math.random()*2-1)*Math.exp(-8*t)*Math.min(1,t*90);}}
      if(!engineAudio){const o=audio.createOscillator(),b=audio.createOscillator(),gain=audio.createGain(),filter=audio.createBiquadFilter();o.type='sine';o.frequency.value=47;b.type='triangle';b.frequency.value=94;filter.type='lowpass';filter.frequency.value=150;gain.gain.value=0;o.connect(filter);b.connect(filter);filter.connect(gain);gain.connect(audio.destination);o.start();b.start();engineAudio={gain,o,b};}
      return true;
    }catch(_){sound=false;return false;}
  }
  function tone(kind="click") {
    if(!initAudio())return;
    const o=audio.createOscillator(),g=audio.createGain();o.connect(g);g.connect(audio.destination);o.type=kind==="alarm"?"triangle":"sine";const t=audio.currentTime;
    o.frequency.setValueAtTime(kind==="alarm"?280:kind==="win"?600:420,t);o.frequency.exponentialRampToValueAtTime(kind==="alarm"?155:700,t+.17);g.gain.setValueAtTime(.037,t);g.gain.exponentialRampToValueAtTime(.0001,t+.22);o.start(t);o.stop(t+.23);
  }
  function footstep(volume,pan,heavy){
    if(!audio||audio.state!=='running'||!stepBuffer)return;
    const n=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();n.buffer=stepBuffer;n.playbackRate.value=(heavy?.82:1.05)+Math.random()*.2;f.type='lowpass';f.frequency.value=heavy?590:960;g.gain.value=volume;n.connect(f);f.connect(g);
    if(audio.createStereoPanner){const stereo=audio.createStereoPanner();stereo.pan.value=Math.max(-1,Math.min(1,pan));g.connect(stereo);stereo.connect(audio.destination);}else g.connect(audio.destination);n.start();
  }
  function updateAudio(dt){
    if(!engineAudio)return;const active=!!(sound&&sim&&!paused&&!document.hidden&&sim.state.phase==='play'),p=active?human():null;
    engineAudio.gain.gain.setTargetAtTime(active?.018:0,audio.currentTime,.18);if(!p||!p.alive)return;
    const speed=Math.hypot(p.vx||0,p.vy||0);stepClock-=dt;otherClock-=dt;alarmClock-=dt;
    if(!modal&&speed>30&&stepClock<=0){stepClock=speed>360?.25:.39;footstep(speed>360?.23:.15,0,speed>360);}
    if(otherClock<=0){otherClock=.33;const nearby=sim.state.players.filter(q=>q.id!==p.id&&q.alive&&!q.hidden&&Math.hypot(q.vx||0,q.vy||0)>35&&distance(p,q)<430&&sim.hasLOS(p,q)).sort((a,b)=>distance(p,a)-distance(p,b))[0];if(nearby){const dx=nearby.x-p.x,dz=nearby.y-p.y,d=Math.hypot(dx,dz),pan=(dx*Math.cos(cinema.yaw)-dz*Math.sin(cinema.yaw))/330;footstep(.09*(1-d/430),pan,false);}}
    if(sim.state.sabotage?.kind==='reactor'&&alarmClock<=0){alarmClock=2.15;tone('alarm');}
  }
  function actionResult(result) {if(result&&result.message)notify(result.message);if(result?.ok&&!result.pending)tone();return result;}
  async function command(name,payload={}) {
    if(!sim)return {ok:false,message:"No mission is active."};
    try {
      if(sim.online)return await sim.request(({useAbility:"ability",useVent:"vent",castVote:"vote",sendChat:"chat",setCamerasActive:"cameras"})[name]||name,payload);
      const args={sabotage:payload.kind,repair:payload.kind,completeTask:payload.id,openTask:payload.id,openRepair:payload.kind,castVote:payload.id,sendChat:payload.text,setCamerasActive:payload.active};
      if(name==="cameras")return sim.setCamerasActive(payload.active);
      return sim[name](args[name]);
    }catch(error){return {ok:false,message:error.message||"The action could not be completed."};}
  }
  const profile=()=>({name:$("playerName").value.trim().slice(0,18)||"Pilot",color:$("playerColor").value,hat:StarshipShop.profile().equipped,skin:StarshipShop.profile().equippedSkin,accessory:StarshipShop.profile().equippedAccessory,pet:StarshipShop.profile().equippedPet,weapon:StarshipShop.profile().equippedWeapon,weaponPaint:StarshipShop.profile().weaponStyles[StarshipShop.profile().equippedWeapon]?.paint,weaponAttachment:StarshipShop.profile().weaponStyles[StarshipShop.profile().equippedWeapon]?.attachment,upgradeLevels:StarshipShop.profile().upgradesEnabled?StarshipShop.profile().upgradeLevels:{},mapId:selectedMapId,gameMode:selectedGameMode,playerCount:selectedPlayerCount,maxPlayers:selectedPlayerCount});
  function rememberPlayerCount(value) {
    const n=Number(value);if(!Number.isInteger(n)||n<3||n>15)return false;
    selectedPlayerCount=n;try{localStorage.setItem("starship-player-count-v1",String(n));}catch(_){}
    updatePlayerCount();return true;
  }
  function updatePlayerCount() {
    updateModeUI();
    $("playerCount").value=String(selectedPlayerCount);
    $("playerCountHint").textContent="Solo: you + "+(selectedPlayerCount-1)+" AI. Multiplayer: room limit of "+selectedPlayerCount+", including you.";
    $("soloCountLabel").textContent="You + "+(selectedPlayerCount-1)+" AI shipmates · Works offline";
    const cap=lobbyCache?.maxPlayers||selectedPlayerCount,members=lobbyCache?.members||[];
    $("lobbyPlayerLimit").value=String(cap);$("lobbyPlayerLimit").disabled=!lobbyCache?.isHost||lobbyCache.status!=="ready";
    $("lobbyCountHint").textContent=members.length+" / "+cap+" joined · "+(lobbyCache?.isHost?"Host":"");
  }
  function updateShop() {
    const p=StarshipShop.profile();
    for(const badge of document.querySelectorAll("[data-credits]"))badge.textContent=p.coins;
    preview.human.hat=p.equipped;preview.human.skin=p.equippedSkin;preview.human.accessory=p.equippedAccessory;preview.human.pet=p.equippedPet;preview.human.color=lobbyCache?.members?.find(m=>m.id===lobbyCache.localId)?.color||$("playerColor").value;
    if(sim?.isLobby)Object.assign(sim.human,{hat:p.equipped,skin:p.equippedSkin,accessory:p.equippedAccessory,pet:p.equippedPet});
    for(const badge of document.querySelectorAll("[data-rank]"))badge.textContent=p.rank+' · LV '+p.level;
    for(const bar of document.querySelectorAll("[data-xp-fill]"))bar.style.width=p.progress+'%';
    for(const node of document.querySelectorAll("[data-xp]"))node.textContent=p.progress+' / 100 XP';
    $("shopButton").disabled=!!sim&&!sim.isLobby||!!networkSession&&lobbyCache?.status!=="ready";
    $("shopButton").title=sim&&!sim.isLobby?"Visit the market between missions":"Open the skin market";
  }
  function openShop() {
    if(sim&&!sim.isLobby)return notify("Visit the market between missions.");
    const body=openModal("shop","Equipment market","SKINS + ACCESSORIES + UPGRADES · GAME CREDITS");
    if(!networkSession){const links=el("div","button-row frontier-shop-link",undefined,body);button("Weapon Armory",openArmory,links,"primary");}
    modalCleanup=StarshipShop.mount(body,{color:preview.human.color,onClose:()=>closeModal(),onChange:updateShop,onEquip:(hat,p)=>{const result=networkSession?.setCosmetics({hat,skin:p.equippedSkin,accessory:p.equippedAccessory,pet:p.equippedPet});if(result?.ok===false)notify(result.message);updateShop();}});
  }
  function drawMapThumbnail(target,map) {
    if(window.StarshipWorld){StarshipWorld.drawPreview(target,map);return;}
    const g=target.getContext("2d"),w=target.width,h=target.height,scale=Math.min((w-14)/map.width,(h-14)/map.height);
    g.clearRect(0,0,w,h);fill(g,0,0,w,h,map.theme?.background||"#091521",9);
    g.save();g.translate((w-map.width*scale)/2,(h-map.height*scale)/2);g.scale(scale,scale);
    fill(g,0,0,map.width,map.height,map.theme?.floor||"#142b3a");
    for(const r of map.rooms)fill(g,r.x,r.y,r.w,r.h,map.theme?.roomColors?.[r.name]?.[0]||r.color||"#233d4d",5);
    for(const wall of map.walls)fill(g,...wall,map.theme?.wallEdge||"#7e9aaa");
    for(const t of map.tasks)circle(g,t.x,t.y,18,"#f6c875");
    circle(g,map.security.x,map.security.y,23,map.accent||"#69e4d2");circle(g,map.emergency.x,map.emergency.y,21,"#f08797");
    g.restore();
  }
  function updateMapUI() {
    const localMap=StarshipCore.getMap(selectedMapId),roomMap=StarshipCore.getMap(lobbyCache?.mapId||selectedMapId);
    $("selectedMapName").textContent=localMap.name;$("selectedMapDetail").textContent=localMap.subtitle+" · "+localMap.rooms.length+" rooms";
    drawMapThumbnail($("selectedMapThumb"),localMap);
    const posterMap=$("lobbyPanel").hidden?localMap:roomMap;
    drawMapThumbnail($("launchMapArt"),posterMap);
    const keyArt=$("lobbyKeyArt");
    if(keyArt){keyArt.dataset.map=posterMap.id;keyArt.style.setProperty("--poster-accent",posterMap.accent||"#69e4d2");}
    $("launchWorldType").textContent=posterMap.subtitle.toUpperCase();$("launchDestination").textContent=posterMap.name+" · Mission deck";
    $("lobbyMapName").textContent=roomMap.name;$("lobbyMapDetail").textContent=lobbyCache?.isHost?"Host chooses · Changes reset Ready":"Selected by the room host";
    drawMapThumbnail($("lobbyMapThumb"),roomMap);
    $("changeLobbyMap").disabled=!lobbyCache?.isHost||lobbyCache.status!=="ready";
    $("changeLobbyMap").textContent=lobbyCache?.isHost?"Change":"Host only";
    const current=sim?.map||preview.map;$("deckLabel").textContent=current.name.toUpperCase()+" · "+current.subtitle.toUpperCase();
  }
  function refreshPreview(mapId=selectedMapId) {
    const map=StarshipCore.getMap(mapId);
    preview=StarshipCore.create({mode:"solo",mapId:map.id,playerCount:selectedPlayerCount,name:$("playerName").value.trim()||"You",color:$("playerColor").value,seed:21});
    sceneCache=null;viewCache.clear();lastRosterKey="";updateShop();updateMapUI();updatePlayerCount();if(!sim){renderRoster();renderTasks();}
  }
  function rememberMap(id) {
    selectedMapId=StarshipCore.getMap(id).id;
    try{localStorage.setItem("starship-map-v1",selectedMapId);}catch(_){}
  }
  function openMapPicker() {
    if(sim&&!sim.isLobby||networkSession&&(!lobbyCache?.isHost||lobbyCache.status!=="ready"))return;
    const body=openModal("maps","Choose your destination","5 MAPS · ALL INCLUDED");
    const grid=el("div","map-picker-grid",undefined,body),active=lobbyCache?.mapId||selectedMapId;
    for(const entry of StarshipCore.mapCatalog){
      const map=StarshipCore.getMap(entry.id),card=el("article","map-option"+(active===map.id?" selected":""),undefined,grid);card.style.setProperty("--map-accent",map.accent||"#69e4d2");
      const thumb=el("canvas","map-option-preview",undefined,card);thumb.width=480;thumb.height=272;thumb.setAttribute("aria-label",map.name+" map layout");drawMapThumbnail(thumb,map);
      el("h3","",map.name,card);
      const choose=button(active===map.id?"Selected":"Play this map",async()=>{
        if(networkSession){const session=networkSession;choose.disabled=true;const result=await session.setMap(map.id);if(session!==networkSession)return;if(result?.ok===false){choose.disabled=false;notify(result.message);return;}}
        else {rememberMap(map.id);refreshPreview();}
        closeModal();notify(map.name+" selected.");
      },card,active===map.id?"primary":"");choose.dataset.map=map.id;
    }
  }
  function sharedURLs() {
    const localHost=["localhost","127.0.0.1","[::1]","::1"].includes(location.hostname);
    if(location.protocol!=="file:"&&!localHost)return [location.origin];
    return Array.isArray(serverInfo?.lanUrls)?serverInfo.lanUrls:[];
  }
  function renderWiFiAddress() {
    const share=document.querySelector(".wifi-share");share.hidden=peerMode();
    if(peerMode())return;
    const urls=sharedURLs(),code=lobbyCache?.code;
    $("joinAddress").value=urls.length?urls[0]+(code?"/?room="+encodeURIComponent(code):""):"";
    $("copyJoinAddress").disabled=!urls.length;
    $("addressHelp").textContent=urls.length>1?"Other local addresses: "+urls.slice(1).join(" · "):urls.length?"":"Check the host’s server window for its Wi-Fi address. If needed, use its Wi-Fi IPv4 address followed by :"+(serverInfo?.port||3000)+".";
  }
  function configureDirectFile() {
    $("hostOnline").querySelector("strong").textContent="Host online room";
    $("hostOnline").querySelector("small").textContent="Internet multiplayer · Create a room code";
    $("showJoin").querySelector("strong").textContent="Join online room";
    $("showJoin").querySelector("small").textContent="Join friends using only their 6-character code";
    $("connectionLabel").textContent="SOLO + ONLINE + WI-FI";
    $("wifiStatus").textContent=serverInfo?"Wi-Fi connected":"Solo / Online ready";
    $("wifiStatus").classList.add("connected");
    const tip=document.querySelector("#launchMain .launch-tip");tip.replaceChildren();
    el("b","","1–3 Impostors. Random classes.",tip);el("br","",undefined,tip);
    el("span","","Online: everyone opens this HTML and shares a room code. Wi-Fi: use the included Windows host kit if the internet connection service is unavailable.",tip);
    document.querySelector(".footer span:last-child").textContent="3 MAPS · SKIN MARKET · SOLO + ONLINE + WI-FI";
    document.querySelector(".launch-content > .eyebrow").textContent="3 MAPS · 3–15 PLAYERS · SOLO + ONLINE + WI-FI";
  }
  function hostURL(raw,code="") {
    let text=String(raw||"").trim();if(!text)throw Error("Enter the Wi-Fi address shown on the host laptop.");
    if(!/^https?:\/\//i.test(text)){
      if(text.includes("://")||/^(?:javascript|data|file|blob):/i.test(text))throw Error("Use an http:// or https:// host address.");
      text="http://"+text;
    }
    let url;try{url=new URL(text);}catch(_){throw Error("Enter a valid host address, such as 192.168.1.25:3000.");}
    if(!["http:","https:"].includes(url.protocol)||url.username||url.password||!url.hostname)throw Error("Use an HTTP host address without a username or password.");
    const selectedCode=(code||url.searchParams.get("room")||"").trim().toUpperCase();
    if(selectedCode&&!/^[A-HJ-NP-Z2-9]{6}$/.test(selectedCode))throw Error("The room code must contain the six characters shown on the host’s screen.");
    url.pathname="/";url.search="";url.hash="";
    if(selectedCode)url.searchParams.set("room",selectedCode);
    url.searchParams.set("players",String(selectedPlayerCount));url.searchParams.set("map",selectedMapId);url.searchParams.set("gameMode",selectedGameMode);
    url.searchParams.set("pilot",profile().name);url.searchParams.set("suit",profile().color);
    return url;
  }
  function navigateToHost(raw,code="") {
    const url=hostURL(raw,code);try{localStorage.setItem("starship-last-host-v1",url.origin);}catch(_){}
    location.assign(url.href);
  }
  function openHostSetup() {
    const body=openModal("wifi-setup","Host a Wi-Fi game","ONE LAPTOP HOSTS · FRIENDS JOIN IN A BROWSER");
    const kit=$("wifiHostKit"),bytes=Number(kit?.dataset.bytes)||0;
    el("p","host-kit-info",(kit?"Your HTML includes the Windows x64 host kit.":"The host kit is in the same folder as this page.")+" Only the host runs it. Friends need a browser on the same Wi-Fi. No account, Node installation, or internet connection is needed after download.",body);
    const list=el("ol","host-steps",undefined,body);
    for(const line of [...(kit?["Save ZIP → Extract All."]:[]),"Run START-WIFI.cmd.","Host room → Share address + code.","Join → Ready → Start (3+ players)."])el("li","",line,list);
    const row=el("div","button-row",undefined,body),save=button("Save host kit"+(bytes?" · "+Math.round(bytes/1048576)+" MB":""),()=>saveHostKit(save,status),row,"primary");save.id="downloadHostKit";
    const status=el("p","host-kit-progress",kit?"":"Run START-WIFI.cmd",body);status.id="hostKitStatus";
    if(!kit)save.disabled=true;
    el("p","host-note","Keep the host’s server window and room tab open. If an older Starship server is running, close it before starting this version. If Windows asks, allow access on your private Wi-Fi network.",body);
    const form=el("form","host-open-form",undefined,body),label=el("label","","ALREADY RUNNING THE HOST KIT?",form),field=el("input","",undefined,form);label.htmlFor="hostSetupAddress";field.id="hostSetupAddress";field.placeholder="http://localhost:3000";field.value="http://localhost:3000";field.setAttribute("aria-label","Running host address");field.autocomplete="off";field.spellcheck=false;
    const open=button("Open running game",()=>{},form,"primary");open.type="submit";open.id="openHostAddress";
    form.addEventListener("submit",event=>{event.preventDefault();try{navigateToHost(field.value);}catch(error){status.textContent=error.message;}});
  }
  async function saveHostKit(control,status) {
    const kit=$("wifiHostKit");if(!kit)return;
    const token=modalToken;control.disabled=true;status.textContent="Preparing the included host kit…";
    try{
      const encoded=kit.textContent.trim(),parts=[];let size=0;
      for(let at=0;at<encoded.length;at+=65536){
        const chunk=atob(encoded.slice(at,at+65536)),bytes=new Uint8Array(chunk.length);
        for(let i=0;i<chunk.length;i++)bytes[i]=chunk.charCodeAt(i);
        parts.push(bytes);size+=bytes.length;
        if(at%1048576===0){status.textContent="Preparing host kit… "+Math.round(at/encoded.length*100)+"%";await new Promise(resolve=>setTimeout(resolve,0));if(modalToken!==token)return;}
      }
      if(size!==Number(kit.dataset.bytes))throw Error("The embedded host kit is incomplete. Download this HTML file again.");
      const blob=new Blob(parts,{type:"application/zip"}),url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="Starship-WiFi.zip";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
      status.textContent="Saved ZIP · Extract All → START-WIFI.cmd";control.textContent="Save host kit again";
    }catch(error){status.textContent=error.message||"Could not save the host kit. Try saving it again.";}
    finally{control.disabled=false;}
  }
  async function checkWiFiServer() {
    const note=$("wifiStatus");
    configureDirectFile();if(location.protocol==="file:")return;
    try {
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4000);
      let response;try{response=await fetch("/api/info",{signal:controller.signal,cache:"no-store"});}finally{clearTimeout(timer);}
      if(!response.ok)throw new Error("Server unavailable");
      const info=await response.json();if(info.transport!=="websocket-lan")throw new Error("Wrong server");
      serverInfo=info;note.textContent="Wi-Fi connected";note.classList.add("connected");renderWiFiAddress();
    }catch(_){note.textContent="Wi-Fi offline · Solo ready";}
  }
  function home(message="") {
    storyActive=null;
    networkEpoch++;const old=networkSession;networkSession=null;lobbyCache=null;
    closeModal(true);clearEffects();sim=null;paused=false;taskOpening=false;knownDead.clear();old?.leave();
    $("launchOverlay").hidden=false;$("launchMain").hidden=false;$("joinPanel").hidden=true;$("lobbyPanel").hidden=true;$("identityFields").hidden=false;
    $("launchTitle").textContent="Play";$("pauseButton").disabled=true;$("pauseButton").firstChild.textContent="Pause ";$("connectionLabel").textContent="SOLO + WI-FI READY";
    $("progressLabel").textContent="CREW TASKS";$("missionHeading").textContent="Starship";$("missionSubtitle").textContent="Play solo or with friends. Every role is assigned at random.";
    $("alarm").hidden=true;document.querySelector(".app").classList.remove("has-alarm");
    $("homeMessage").textContent=message;$("homeMessage").hidden=!message;
    refreshPreview();renderWiFiAddress();configureDirectFile();
    if(message)notify(message);
  }
  function showJoin(transport="peer-online") {
    joinTransport=transport;
    const direct=transport==="websocket-lan"&&!serverInfo;
    $("launchMain").hidden=true;$("joinPanel").hidden=false;$("lobbyPanel").hidden=true;$("joinError").textContent="";
    $("hostAddressGroup").hidden=!direct;$("joinOnline").textContent=direct?"Open Wi-Fi game":"Join room";
    $("joinInstructions").textContent=transport==="peer-online"?"Open this same updated HTML on every device. Enter the host's six-character code. Internet is required.":direct?"Connect to your host's Wi-Fi and paste their game address.":"Enter the six-character code shown by your Wi-Fi host.";
    if(direct){try{$("hostAddress").value||=localStorage.getItem("starship-last-host-v1")||"";}catch(_){}$("hostAddress").focus();}else $("roomCode").focus();
  }
  function renderLobby(lobby) {
    lobbyCache=lobby;if(lobby.status==="ready"&&StarshipCore.validGameMode(lobby.gameMode))rememberGameMode(lobby.gameMode);
    if(lobby.phase!=="lobby")return;
    if(sim?.online){closeModal(true);sim=null;paused=false;taskOpening=false;}
    $("launchOverlay").hidden=false;$("launchMain").hidden=true;$("joinPanel").hidden=true;$("lobbyPanel").hidden=false;$("identityFields").hidden=true;
    $("launchTitle").textContent=lobby.status==="connecting"?(lobby.isHost?"Opening your room…":"Joining your crew…"):(lobby.isHost?"Room":"Room");
    $("lobbyCode").textContent=lobby.status==="connecting"?"······":lobby.code||"······";$("copyRoom").disabled=!lobby.code||lobby.status==="connecting";
    const members=lobby.members||[],me=members.find(m=>m.id===lobby.localId||m.id===lobby.selfId);
    const readyCount=members.filter(m=>m.ready).length;
    $("lobbyStatus").className="network-status";
    $("lobbyStatus").textContent=lobby.status!=="ready"?"Connecting to "+(peerMode()?"the online service…":"the Wi-Fi server…"):members.length<3?(peerMode()?"":"")+"3+ players ("+members.length+"/"+(lobby.maxPlayers||lobby.maximum)+" joined).":readyCount<members.length?"Ready ("+readyCount+"/"+members.length+").":lobby.isHost?"Ready · "+members.length+" players":"Ready · Waiting for host";
    const list=$("lobbyRoster");list.replaceChildren();
    for(const m of members){const row=el("div","lobby-person",undefined,list),dot=el("span","color-dot",undefined,row);dot.style.background=m.color;el("span","",m.name+(m.id===me?.id?" (you)":""),row);el("small","",m.isHost?"HOST":m.ready?"READY":"WAITING",row);}
    $("readyButton").hidden=lobby.isHost;$("readyButton").textContent=me?.ready?"Not ready":"Ready";$("readyButton").disabled=lobby.status==="connecting";
    $("lobbyShop").disabled=lobby.status==="connecting";
    $("launchOnline").hidden=!lobby.isHost;$("launchOnline").disabled=!lobby.canStart;
    $("connectionLabel").textContent=(peerMode()?"ONLINE ROOM · ":"WI-FI ROOM · ")+(lobby.code||"CONNECTING");
    if(lobby.status==="ready"&&lobby.mapId){rememberMap(lobby.mapId);if(preview.map.id!==lobby.mapId)refreshPreview(lobby.mapId);}
    updateShop();updateMapUI();updatePlayerCount();renderWiFiAddress();
  }
  function beginNetwork(kind,transport="peer-online") {
    joinTransport=transport;
    if(transport==="websocket-lan"&&!serverInfo){
      if(kind==="host")openHostSetup();
      else try{navigateToHost($("hostAddress").value,$("roomCode").value);}catch(error){$("joinError").textContent=error.message;}
      return;
    }
    if(kind==="join"&&!/^[A-HJ-NP-Z2-9]{6}$/.test($("roomCode").value.trim().toUpperCase())){$("joinError").textContent="Enter the six-character room code exactly as shown on your host’s screen.";return;}
    $("homeMessage").hidden=true;
    const old=networkSession;networkSession=null;networkEpoch++;old?.leave();const epoch=networkEpoch;
    closeModal(true);sim=null;paused=false;taskOpening=false;
    $("launchMain").hidden=true;$("joinPanel").hidden=true;$("lobbyPanel").hidden=false;$("identityFields").hidden=true;
    $("launchTitle").textContent=kind==="host"?"Creating your room…":"Joining your crew…";$("lobbyCode").textContent="······";$("lobbyRoster").replaceChildren();$("copyRoom").disabled=true;$("readyButton").hidden=true;$("launchOnline").hidden=true;$("lobbyShop").disabled=true;$("changeLobbyMap").disabled=true;
    $("lobbyStatus").className="network-status";$("lobbyStatus").textContent=transport==="peer-online"?"Connecting to the online service…":"Connecting to the Wi-Fi server…";
    const options={...profile(),code:$("roomCode").value.trim().toUpperCase(),
      onLobby:lobby=>{if(epoch===networkEpoch)renderLobby(lobby);},
      onStart:adapter=>{if(epoch===networkEpoch)beginMatch(adapter);},
      onNotice:message=>{if(epoch===networkEpoch)notify(message);},
      onError:message=>{if(epoch===networkEpoch){$("lobbyStatus").textContent=message;$("lobbyStatus").className="network-status error";notify(message);}},
      onClosed:message=>{if(epoch===networkEpoch)home(message||"The room closed. You can host or join another room.");}
    };
    try{const api=transport==="peer-online"?StarshipPeerOnline:StarshipOnline;networkSession=kind==="host"?api.createHost(options):api.join(options);renderWiFiAddress();}catch(error){home(error.message||"Could not open the room.");}
  }
  function roomAt(p,map=sim?.map||preview.map) {
    return (map.rooms||[]).find(r=>p.x>=r.x&&p.x<=r.x+(r.w||r.width)&&p.y>=r.y&&p.y<=r.y+(r.h||r.height))?.name||"Corridor";
  }
  function closeModal(force=false) {
    if(!force&&["meeting","eject","end"].includes(modal))return;
    const resumeAfterTask=modal==="task"&&taskLockResume&&!force;
    if(modal==="task")taskLockResume=false;
    if(modal==="cameras")sim?.setCamerasActive?.(false);
    if(modal==="task")sim?.cancelTask?.();
    modalCleanup();modalCleanup=()=>{};cameraFeeds=[];modalToken++;
    if(modal==="pause")paused=false;
    modal=null;$("modalOverlay").hidden=true;$("modalBody").replaceChildren();keys.clear();touch.clear();
    if(resumeAfterTask)restoreTaskCameraLock();
  }
  function openModal(kind,title,eyebrow="SHIP INTERFACE",closable=true) {
    const resumeAfterTask=kind==="task"&&!modal&&(lookingLocked()||lockRequested);
    closeModal(true);modal=kind;taskLockResume=resumeAfterTask;releaseCameraLock(resumeAfterTask);$("modalTitle").textContent=title;$("modalEyebrow").textContent=eyebrow;
    $("dialog").className="dialog"+(kind==="meeting"?" meeting-dialog":kind==="cameras"?" camera-dialog":kind==="maps"?" map-dialog":(kind==="shop"||kind==="armory"||kind==="story")?" market-dialog":"");
    $("modalClose").hidden=!closable;$("modalOverlay").hidden=false;keys.clear();touch.clear();
    if(human()){human().vx=0;human().vy=0;}
    return $("modalBody");
  }

  const STORY=[
    {title:'01 · Distress Signal',map:'aurora',mode:'rush',brief:'Commander Vega: Aurora Station has gone silent. Restore its systems before the reserve power fails.',success:'Power restored. A damaged log points to an underwater research facility.'},
    {title:'02 · Below the Ice',map:'abyss',mode:'escape',brief:'The pressure doors are failing. Repair evacuation systems and get the entire crew to the escape pod.',success:'The crew escaped. A signal from a hostile life-form leads back to the Asterion.'},
    {title:'03 · Containment Breach',map:'starship',mode:'zombie',brief:'The alien infestation is spreading through the cruiser. Survive three waves with your squad.',success:'The ship is secured. The source of the infestation is the guardian in Magma Outpost.'},
    {title:'04 · Guardian Protocol',map:'volcano',mode:'boss',brief:'Eliminate the guardian before it reaches full power. Watch its attack rings; each evolution is more dangerous.',success:'The guardian is down. The Asterion crew has survived the frontier campaign.'}
  ];
  const betweenMissions=()=>!sim||sim.isLobby;
  function openArmory(){
    if(!betweenMissions()||networkSession)return notify('The armory is available between solo missions.');
    const body=openModal('armory','Weapon Armory','FRONTIER LOADOUT · SOLO COMBAT');
    const draw=()=>{
      body.replaceChildren();const p=StarshipShop.profile(),selected=StarshipCore.weaponFor(p.equippedWeapon);
      const head=el('div','frontier-armory-head',undefined,body);el('div','eyebrow','BALANCE · '+p.coins+' CR',head);el('h3','',selected.name+' equipped',head);
      el('p','frontier-note','Q attacks the nearest visible target in range. Weapons are for solo combat; online games use the balanced Pulse Blaster. Attachments and paint are cosmetic.',body);
      const grid=el('div','frontier-armory-grid',undefined,body);
      for(const w of Object.values(StarshipCore.weapons)){
        const owned=p.ownedWeapons.includes(w.id),active=p.equippedWeapon===w.id;
        const card=el('article','frontier-item'+(active?' active':''),undefined,grid);
        const cv=el('canvas','frontier-weapon-canvas',undefined,card);cv.width=400;cv.height=172;cv.setAttribute('aria-label',w.name+' preview');const g=cv.getContext('2d');
        const gradient=g.createLinearGradient(0,0,400,172);gradient.addColorStop(0,'#142a3d');gradient.addColorStop(1,'#091420');g.fillStyle=gradient;g.fillRect(0,0,400,172);
        g.strokeStyle='#49718125';for(let x=0;x<400;x+=24){g.beginPath();g.moveTo(x,0);g.lineTo(x,172);g.stroke();}for(let y=0;y<172;y+=24){g.beginPath();g.moveTo(0,y);g.lineTo(400,y);g.stroke();}
        const style=p.weaponStyles[w.id]||{};Starship3D.weaponPreview(cv,{weapon:w.id,weaponPaint:style.paint,weaponAttachment:style.attachment});
        el('div','eyebrow',active?'EQUIPPED':owned?'IN LOCKER':w.price+' CR',card);el('h3','',w.name,card);el('p','frontier-note',w.description,card);
        el('div','frontier-stats',w.damage+' DMG · '+w.range+' RANGE · '+w.cooldown.toFixed(2)+' s',card);
        const b=button(active?'Equipped':owned?'Equip':'Buy & equip · '+w.price+' CR',()=>{const result=StarshipShop.buyWeapon(w.id);notify(result.message);draw();},card,active?'primary':'');b.disabled=active||!owned&&p.coins<w.price;
      }
      const box=el('section','frontier-customize',undefined,body);
      el('h3','',undefined,box).textContent='Customize '+selected.name;
      const form=el('div','frontier-fields',undefined,box);
      const makeSelect=(title,options,value)=>{const label=el('label','',title,form);const select=el('select','',undefined,label);for(const [key,name] of options){const o=el('option','',name,select);o.value=key;}select.value=value;return select;};
      const st=p.weaponStyles[selected.id]||{paint:'stock',attachment:'none'},paint=makeSelect('Energy color',Object.keys(StarshipCore.weaponColors).map(v=>[v,v[0].toUpperCase()+v.slice(1)]),st.paint),attachment=makeSelect('Attachment',[['none','Standard'],['scope',selected.id==='blade'?'Energy hilt':'Optical sight'],['shroud',selected.id==='blade'?'Wide guard':'Barrel shroud']],st.attachment);
      const save=()=>{const result=StarshipShop.customizeWeapon(selected.id,paint.value,attachment.value);notify(result.message);draw();};
      paint.onchange=attachment.onchange=save;
    };
    draw();
  }
  function openStory(){
    if(!betweenMissions()||networkSession)return notify('Story is an offline campaign.');
    const body=openModal('story','Frontier Chronicles','4 CHAPTERS · SOLO CAMPAIGN');
    const p=StarshipShop.profile();
    el('p','frontier-note','Complete each mission to unlock the next chapter. Your progress is saved in this browser.',body);
    const list=el('div','frontier-story-list',undefined,body);
    STORY.forEach((c,i)=>{
      const available=i<=p.storyUnlocked,card=el('article','frontier-item'+(i<p.storyUnlocked?' active':''),undefined,list);
      el('div','eyebrow',i<p.storyUnlocked?'COMPLETED':available?'AVAILABLE':'LOCKED',card);
      el('h3','',c.title,card);el('p','frontier-note',c.brief,card);el('div','frontier-stats',StarshipCore.getMap(c.map).name+' · '+StarshipCore.gameModes[c.mode].name,card);
      const b=button(i<p.storyUnlocked?'Replay chapter':available?'Begin chapter':'Locked',()=>startChapter(i),card,'primary');b.disabled=!available;
    });
  }
  function startChapter(i){
    if(!STORY[i]||i>StarshipShop.profile().storyUnlocked)return;
    const c=STORY[i];storyActive=i;networkEpoch++;const old=networkSession;networkSession=null;old?.leave();
    beginMatch(StarshipCore.create({mode:'solo',...profile(),mapId:c.map,gameMode:c.mode}));
    const body=$('modalBody');if(modal==='role'){const note=el('section','frontier-customize',undefined,body);el('div','eyebrow','FRONTIER CHRONICLES',note);el('h3','',c.title,note);el('p','frontier-note',c.brief,note);const cleanup=modalCleanup;cleanup();modalCleanup=()=>{};}
  }
  function enterHangar(){
    if(networkSession)return notify('Leave your room before entering the solo hangar.');
    closeModal(true);clearEffects();knownDead.clear();viewCache.clear();sceneCache=null;storyActive=null;paused=false;taskOpening=false;overview=false;cameraX=cameraY=null;
    sim=StarshipCore.createLobby(profile());$('launchOverlay').hidden=true;$('pauseButton').disabled=false;$('pauseButton').firstChild.textContent='Pause ';$('connectionLabel').textContent='SOCIAL HUB · OFFLINE';
    $('roleIcon').style.background=human().color;$('roleIcon').style.color=human().color;$('overviewButton').textContent='MAP (N)';
    resetCamera();selectCamera('third');lastRosterKey='';updateMapUI();updateShop();renderTasks();updateHUD();notify('Welcome aboard. Walk to a terminal and press E.');
  }
  function hubUse(){
    const info=sim?.nearestInteraction();if(!info)return notify('Walk closer to a glowing terminal. Press E to interact.');
    if(info.id==='market')openShop();else if(info.id==='armory')openArmory();else if(info.id==='maps')openMapPicker();else if(info.id==='story')openStory();else if(info.id==='play'){
      const body=openModal('hub-launch','Launch mission','SELECT MODE · '+StarshipCore.getMap(selectedMapId).name);
      const row=el('div','frontier-fields',undefined,body);
      const make=(label,options,current,onchange)=>{const l=el('label','',label,row),s=el('select','',undefined,l);for(const [id,name] of options){const o=el('option','',name,s);o.value=id;}s.value=current;s.onchange=()=>onchange(s.value);};
      make('Game mode',Object.entries(StarshipCore.gameModes).map(([id,r])=>[id,r.name]),selectedGameMode,rememberGameMode);
      make('Crew size',Array.from({length:13},(_,i)=>[String(i+3),(i+3)+' players']),String(selectedPlayerCount),rememberPlayerCount);
      button('Start mission',start,body,'primary');button('Back to main menu',()=>home(),body);
    }
  }
  function updateHubHUD(){
    const p=human(),near=sim.nearestInteraction(),rank=StarshipShop.rankInfo();
    $('missionHeading').textContent='ASTERION HANGAR';$('roleName').textContent=rank.rank;$('roleNote').textContent='Level '+rank.level+' · '+p.name;
    $('mapClock').textContent='HUB · '+fmt(sim.state.time);$('progressLabel').textContent='NEXT LEVEL';$('progressCount').textContent=rank.progress+' / 100 XP';$('progressFill').style.width=rank.progress+'%';
    $('useButton').disabled=!!modal||paused||!near;$('killButton').hidden=$('sabotageButton').hidden=$('ventButton').hidden=$('abilityButton').hidden=true;
    $('reportButton').disabled=$('cameraButton').disabled=true;$('mapHint').textContent=near?'E · '+near.label:'WASD · EXPLORE HANGAR';$('objectiveNav').textContent='Explore · E to use terminals';$('actionStatus').textContent='SAFE ZONE · NO COMBAT';
    $('staminaFill').style.width='100%';$('staminaValue').textContent='100%';$('alarm').hidden=true;document.querySelector('.app').classList.remove('has-alarm');
    renderRoster();
  }

  function start() {
    storyActive=null;$("homeMessage").hidden=true;
    networkEpoch++;const old=networkSession;networkSession=null;old?.leave();
    beginMatch(StarshipCore.create({mode:"solo",...profile()}));
  }
  function beginMatch(game) {
    closeModal(true);clearEffects();$("toast").hidden=true;clearTimeout(toastTimer);paused=false;taskOpening=false;knownDead.clear();viewCache.clear();sceneCache=null;lastRosterKey="";sim=game;lastAlive=true;overview=false;cameraX=cameraY=null;resetCamera();$("overviewButton").textContent="MAP (N)";
    roundKey="round-"+Date.now().toString(36)+"-"+Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join("");
    if(!sim.online){human().hat=StarshipShop.profile().equipped;human().skin=StarshipShop.profile().equippedSkin;human().accessory=StarshipShop.profile().equippedAccessory;human().pet=StarshipShop.profile().equippedPet;}updateShop();updateMapUI();
    const p=human(),role=p.role;$("launchOverlay").hidden=true;$("pauseButton").disabled=false;$("pauseButton").firstChild.textContent=sim.online?"Menu ":"Pause ";
    $("roleIcon").style.background=p.color;$("roleIcon").style.color=p.color;
    $("missionHeading").textContent=special(sim.state)?modeName(sim.state):role==="Impostor"?"Impostor":"Crewmate";
    $("missionSubtitle").textContent=sim.map.name+" · "+(sim.online?(peerMode()?"Online · ":"Wi-Fi · ")+sim.state.players.length+" players · Room "+(networkSession?.lobby?.code||lobbyCache?.code||""):"Solo · "+sim.state.players.length+" players · "+(sim.state.players.length-1)+" AI · Random roles");
    $("connectionLabel").textContent=sim.online?(peerMode()?"ONLINE · ":"WI-FI · ")+(sim.isHost?"ROOM HOST":"CONNECTED"):"SOLO · OFFLINE";
    renderRoster();renderTasks();updateHUD();tone();
    const body=openModal("role","Your role has been assigned","RANDOM ROLE DRAW"),card=el("div","role-reveal",undefined,body);
    el("div","eyebrow","THIS ROLE IS PRIVATE",card);el("div","role-big",p.className||role,card).style.color=role==="Impostor"?"var(--red)":"var(--cyan)";
    el("div","class-pill",role,card);el("p","class-info",special(sim.state)?modeName(sim.state):StarshipCore.classes[p.className]?.description||"",card);
    if(role==="Impostor"){const allies=sim.state.players.filter(q=>q.id!==p.id&&q.role==="Impostor");if(allies.length)el("p","class-info team-info","Team: "+allies.map(q=>q.name).join(", "),card);}
    el("p","",special(sim.state)?modeObjective(sim.state,p):role==="Impostor"?"Blend in, sabotage the ship, and eliminate the crew. Press B to open sabotage controls.":"Finish your assignments, repair emergencies, and find the impostor. Cameras are in Security.",card);
    button("Enter mission",()=>closeModal(),card,"primary");
    const token=modalToken,timer=setTimeout(()=>{if(modal==="role"&&modalToken===token)closeModal();},6500);modalCleanup=()=>clearTimeout(timer);
  }
  function pause() {
    if(!sim||sim.state.phase==="end")return;
    if(modal==="pause"){closeModal();return;}
    if(["meeting","eject"].includes(modal)) {
      if(sim.online){notify("Online meetings keep running for every player.");return;}
      paused=!paused;notify(paused?"Meeting paused. Press P to resume.":"Meeting resumed.");return;
    }
    const body=openModal("pause",sim.isLobby?"Hangar menu":sim.online?"Mission menu":"Mission paused",sim.online?"ONLINE MATCH":"TAKE YOUR TIME");paused=!sim.online;
    const row=el("div","button-row",undefined,body);button("Resume mission",()=>closeModal(),row,"primary");
    button(sim.online?(sim.isHost?"Close room for everyone":"Leave room"):"Return to menu",()=>home(),row);
  }
  function renderRoster() {
    const people=sim?.state.players||preview.state.players;
    const rosterKey=people.map(p=>p.id+p.color+(knownDead.has(p.id)||(sim?.state.phase==="end"||chaseMode(sim?.state))&&!p.alive)).join("|");
    if(rosterKey===lastRosterKey)return;lastRosterKey=rosterKey;
    const roster=$("roster");roster.replaceChildren();
    for(const p of people){const dead=knownDead.has(p.id)||((sim?.state.phase==="end"||chaseMode(sim?.state))&&!p.alive);const row=el("div","roster-person"+(dead?" dead":""),undefined,roster);const dot=el("span","color-dot",undefined,row);dot.style.background=p.color;el("span","",p.name,row);}
    $("aliveCount").textContent=" · "+people.length+" MANIFEST";
  }
  function renderTasks() {
    const list=$("taskList");list.replaceChildren();const p=human();
    if(sim?.isLobby){$("taskListHeading").textContent="HANGAR TERMINALS";for(const t of sim.map.tasks){const row=el("div","task-row",undefined,list);el("span","",t.label,row);}return;}
    if(sim&&special(sim.state)){
      const s=sim.state;$("taskListHeading").textContent=modeName(s).toUpperCase();el("p","objective",modeObjective(s,p),list);
      if(combatMode(s)||s.gameMode==="infection"||p.role==="Impostor"||!p.alive||p.escaped)return;
    }
    $("taskListHeading").textContent=p?.role==="Impostor"?"COVER ASSIGNMENTS":"YOUR ASSIGNMENTS";
    for(const t of (sim?.map||preview.map).tasks){const done=p?.completed?.includes(t.id);const row=el("div","task-row"+(done?" done":""),undefined,list);el("span","task-check",done?"✓":"",row);const details=el("div","",undefined,row);el("span","",t.label||titles[t.type],details);el("small","",roomAt(t,sim?.map||preview.map)+(p?.role==="Impostor"?" · FAKE TASK":""),details);}
  }
  function updateHUD() {
    if(!sim)return;if(sim.isLobby)return updateHubHUD();const s=sim.state,p=human(),play=s.phase==="play"&&!paused,free=play&&!modal;
    $("roleName").textContent=p.className||p.role;$("roleName").style.color=p.role==="Impostor"?"var(--red)":"var(--cyan)";
    $("roleNote").textContent=p.alive?p.role+" · "+p.name+" · "+roomAt(p)+(!sim.online&&Object.values(sim.upgradeLevels||{}).some(n=>n>0)?" · Upgraded":""):sim.online?"Ghost · Finish your remaining tasks":"Mission ended";
    $("objective").textContent=!p.alive&&sim.online?"You are a ghost. Keep helping your team by finishing your tasks. You cannot vote or speak to living players.":p.role==="Impostor"?"Eliminate the crew or let the reactor fail. Avoid witnesses, cameras, and the vote.":"Complete your map tasks, repair sabotages, and use meetings to eject the impostor.";
    const cls=StarshipCore.classes[p.className];if(p.alive&&cls)$("objective").textContent=cls.description+(p.role==="Impostor"?" Team: "+sim.state.players.filter(q=>q.role==="Impostor"&&q.id!==p.id).map(q=>q.name).join(", "):"");
    const ab=$("abilityButton");ab.hidden=!cls?.active;ab.disabled=!free||!p.alive||p.abilityCooldown>0||p.abilityCharges===0;ab.textContent=p.abilityCharges===0?"ABILITY USED":p.abilityCooldown>0?"ABILITY · "+Math.ceil(p.abilityCooldown)+"s":(cls?.label||"ABILITY")+" (F)";
    $("progressCount").textContent=String(s.done).padStart(2,"0")+" / "+String(s.total).padStart(2,"0");
    const pct=s.total?Math.min(100,s.done/s.total*100):0;$("progressFill").style.width=pct+"%";document.querySelector(".track").setAttribute("aria-valuenow",String(Math.round(pct)));
    $("staminaFill").style.width=Math.round(p.stamina??100)+"%";$("staminaValue").textContent=Math.round(p.stamina??100)+"%";$("staminaFill").style.background=p.sprintLocked?"#f6ae72":"#71e7ab";
    $("mapClock").textContent=(paused?"PAUSED · ":"MISSION ")+fmt(s.time);
    const interaction=play?sim.nearestInteraction():null;
    $("useButton").disabled=!free||!interaction;$("cameraButton").disabled=!free||!p.alive;$("reportButton").disabled=!free||!p.alive;
    $("killButton").hidden=p.role!=="Impostor";$("sabotageButton").hidden=p.role!=="Impostor";$("ventButton").hidden=p.role!=="Impostor";
    $("killButton").disabled=!free||!p.alive||s.cooldowns.kill>0;$("sabotageButton").disabled=!free||!p.alive||s.cooldowns.sabotage>0||!!s.sabotage;$("ventButton").disabled=!free||!p.alive;
    $("killButton").firstElementChild.textContent=s.cooldowns.kill>0?"KILL · "+Math.ceil(s.cooldowns.kill)+"s":"ELIMINATE";
    $("sabotageButton").firstElementChild.textContent=s.cooldowns.sabotage>0?"SABOTAGE · "+Math.ceil(s.cooldowns.sabotage)+"s":"SABOTAGE";
    $("mapHint").textContent=paused?"Mission paused":s.phase!=="play"?"Crew meeting in progress":interaction?"E · "+interaction.label:"";
    const sab=s.sabotage;$("alarm").hidden=!sab;document.querySelector(".app").classList.toggle("has-alarm",!!sab);
    if(sab){const desc={lights:["LIGHTS OFFLINE","Restore the breakers in Electrical."],reactor:["REACTOR CRITICAL","Stabilize both scanners in Reactor before time runs out."],comms:["COMMUNICATIONS JAMMED","Security cameras are offline. Tune the receiver in Navigation."],doors:["BULKHEAD LOCKDOWN","Temporary doors are sealed. Find another route or wait."]}[sab.kind];$("alarmName").textContent=desc[0];$("alarmHint").textContent=desc[1];$("alarmTime").textContent=Number.isFinite(sab.remaining)?fmt(sab.remaining):"";}
    for(const [id,kind,normal,bad] of [["powerStatus","lights","ONLINE","BLACKOUT"],["reactorStatus","reactor","STABLE","CRITICAL"],["commsStatus","comms","CONNECTED","NO SIGNAL"],["doorsStatus","doors","OPEN","SEALED"]]){const e=$(id),active=sab?.kind===kind;e.textContent=active?bad:normal;e.style.color=active?"var(--red)":"var(--cyan)";}
    $("actionStatus").textContent=(p.shieldRemaining>0||p.shieldUntil>s.time)?"MEDIC SHIELD ACTIVE":sab?"Sabotage active · "+titles[sab.kind]:"Systems OK";
    $("progressLabel").textContent="CREW TASKS";
    if(special(s)){
      const hunt=chaseMode(s),hunter=p.role==="Impostor",grace=s.headStart>0;
      $("roleName").textContent=p.className;$("roleNote").textContent=p.alive?p.name+" · "+roomAt(p):"Caught · Spectator";
      $("missionHeading").textContent=modeName(s);$("objective").textContent=modeObjective(s,p);
      $("mapClock").textContent=(paused?"PAUSED · ":grace?"HEAD START · ":"TIME LEFT · ")+fmt(Math.ceil(grace?s.headStart:s.modeRemaining));
      $("sabotageButton").hidden=true;$("ventButton").hidden=true;$("reportButton").disabled=true;$("cameraButton").disabled=true;ab.hidden=true;
      $("killButton").hidden=!hunt||!hunter;$("killButton").disabled=!free||!p.alive||grace||s.cooldowns.kill>0;
      $("killButton").firstElementChild.textContent=grace?"WAIT · "+Math.ceil(s.headStart)+"s":s.cooldowns.kill>0?"RECHARGE · "+Math.ceil(s.cooldowns.kill)+"s":s.gameMode==="infection"?"INFECT":"CATCH";
      $("actionStatus").textContent=grace?(hunter?"HUNTER LOCKED · ":"RUN & HIDE · ")+Math.ceil(s.headStart)+"s":hunt?s.modeSurvivors+" survivors · "+s.modeHunters+" hunter(s)":"SHARED TASK QUOTA · "+s.done+" / "+s.modeTarget;
      if(hunt){const progress=s.gameMode==="infection"?s.modeHunters:s.modeSurvivors,total=s.gameMode==="infection"?s.modeInitial+1:s.modeInitial;$("progressLabel").textContent=s.gameMode==="infection"?"INFECTED":"RUNNERS ALIVE";$("progressCount").textContent=progress+" / "+total;$("progressFill").style.width=Math.min(100,100*progress/Math.max(1,total))+"%";document.querySelector(".track").setAttribute("aria-valuenow",String(Math.min(100,Math.round(100*progress/Math.max(1,total)))));}
      else $("progressLabel").textContent="SHARED TASK QUOTA";
      if(hunt&&!hunter&&p.alive&&!grace){const near=s.players.some(q=>q.role==="Impostor"&&q.alive&&!q.hidden&&Number.isFinite(q.x)&&distance(q,p)<520);if(near){$("actionStatus").textContent="DANGER · HUNTER NEARBY!";$("mapHint").textContent="RUN! SHIFT TO SPRINT";}}
    }
    if(s.gameMode==='escape'){
      $("progressLabel").textContent=s.escapeReady?'EVACUATED':'ESCAPE SYSTEMS';$("progressCount").textContent=s.escapeReady?s.escapedCount+' / '+s.players.length:s.done+' / '+s.modeTarget;
      if(s.escapeReady)$("progressFill").style.width=(100*s.escapedCount/Math.max(1,s.players.length))+'%';
      $("actionStatus").textContent=p.escaped?'SAFELY ABOARD':s.escapeReady?'ESCAPE POD READY · '+s.escapePoint.room:'REPAIR THE ESCAPE SYSTEMS';
      $("mapHint").textContent=p.escaped?'Waiting for the crew':s.escapeReady?'Reach the escape pod · E to board':$("mapHint").textContent;
    }
    if(combatMode(s)){
      $("roleNote").textContent=p.alive?p.name+' · '+Math.ceil(p.hp??100)+' HP':'Spectating';
      $("killButton").hidden=false;$("killButton").disabled=!free||!p.alive||s.cooldowns.kill>0;$("killButton").firstElementChild.textContent=s.cooldowns.kill>0?'RECHARGE':StarshipCore.weaponFor(p.weapon).name.toUpperCase()+' (Q)';$("useButton").disabled=true;
      $("mapHint").textContent=p.alive?'Q · FIRE':'Spectator mode';
      $("progressLabel").textContent=s.gameMode==='battle'?'RED / BLUE':s.gameMode==='boss'?'BOSS · PHASE '+(s.bossStage||1)+'/3':'WAVE';
      $("progressCount").textContent=s.gameMode==='battle'?(s.score?.red||0)+' / '+(s.score?.blue||0):s.gameMode==='boss'?(s.bossHP||0)+' / '+(s.bossMaxHP||0):(s.wave||0)+' / 3';
      const progress=s.gameMode==='boss'?(s.bossHP||0)/Math.max(1,s.bossMaxHP||1):s.gameMode==='battle'?Math.max(s.score?.red||0,s.score?.blue||0)/15:(s.wave||0)/3;
      $("progressFill").style.width=Math.min(100,100*progress)+'%';
      $("actionStatus").textContent=s.gameMode==='battle'?'RED '+s.score?.red+' : '+s.score?.blue+' BLUE':(s.enemyCount||0)+' ALIENS REMAINING · '+(p.hp??100)+' HP';
    }
    renderRoster();
  }
  async function openTask(info) {
    if(taskOpening||modal||!sim)return;taskOpening=true;keys.clear();touch.clear();
    const expected=sim,isRepair=info.kind==="repair",type=isRepair?"repair-"+(info.id||info.type):info.type;
    const opened=await command(isRepair?"openRepair":"openTask",isRepair?{kind:info.id||info.type}:{id:info.id});
    taskOpening=false;if(sim!==expected)return;
    if(!opened?.ok){actionResult(opened);return;}
    if(modal||sim.state.phase!=="play"){sim.cancelTask?.();return;}
    const p=human(),body=openModal("task",info.label||titles[info.type],isRepair?"EMERGENCY REPAIR":p.role==="Impostor"?"COVER ASSIGNMENT":"CREW ASSIGNMENT");
    if(isRepair)el("p","repair-note","The ship keeps moving while you repair. Other crew members may also help.",body);
    if(p.role==="Impostor"&&!isRepair)el("p","repair-note","This is a fake assignment. Finishing it will not advance crew progress.",body);
    const token=modalToken,rewardKey=roundKey,repairKey=isRepair?(info.id||info.type)+":"+Math.round((sim.state.time-(sim.state.sabotage?.elapsed||0))*1000):null;
    modalCleanup=StarshipTasks.mount(body,type,{onClose:()=>closeModal(),onComplete:async()=>{
      if(token!==modalToken||sim!==expected||sim.state.phase!=="play")return;
      const result=await command(isRepair?"repair":"completeTask",isRepair?{kind:info.id||info.type}:{id:info.id});
      if(result?.ok&&sim===expected){const earned=isRepair?StarshipShop.rewardRepair(rewardKey,repairKey):StarshipShop.rewardTask(rewardKey,info.id,{role:p.role});if(earned.ok)notify(earned.message+(isRepair?" · System repaired":" · Task completed"));}
      if(token!==modalToken||sim!==expected)return;
      closeModal();actionResult(result);renderTasks();
    }});
  }
  function use() {
    if(!sim||modal||paused||sim.state.phase!=="play")return;
    const info=sim.nearestInteraction();if(!info)return notify("Move close to a glowing terminal, the Security console, or the meeting button.");
    if(sim.isLobby)return hubUse();
    if(info.kind==="task"||info.kind==="repair")openTask(info);
    else if(info.kind==="escape")command("useAbility").then(actionResult);
    else if(info.kind==="security")openCameras();
    else if(info.kind==="emergency")command("emergency").then(actionResult);
    else if(info.kind==="vent")command("useVent").then(actionResult);
  }
  function openSabotage() {
    if(!sim||modal||paused||sim.state.phase!=="play")return;
    if(special(sim.state))return notify("Sabotage is only available in Classic.");
    if(human().role!=="Impostor")return notify("Only the Impostor can sabotage. You can repair sabotages at the marked terminals.");
    if(sim.state.sabotage)return notify("A sabotage is already active.");
    if(sim.state.cooldowns.sabotage>0)return notify("Sabotage recharging: "+Math.ceil(sim.state.cooldowns.sabotage)+" seconds.");
    const body=openModal("sabotage","Disrupt the ship","IMPOSTOR SYSTEM ACCESS");
    const grid=el("div","sabotage-grid",undefined,body);
    for(const [kind,symbol,title,description,detail] of [
      ["lights","ϟ","Cut the lights","Reduce crew vision and create opportunities out of sight.","REPAIR · ELECTRICAL"],
      ["reactor","◉","Overload reactor","Start a critical countdown. Unrepaired, it wins the mission.","REPAIR · REACTOR"],
      ["comms","⌁","Jam communications","Disable all eight security feeds until the receiver is retuned.","REPAIR · NAVIGATION"],
      ["doors","▥","Seal bulkheads","Close corridor doors temporarily. Isolate crew and change routes.","AUTOMATIC RELEASE"]
    ]){const b=button("",async()=>{const current=sim;const result=await command("sabotage",{kind});if(sim!==current)return;if(result?.ok)closeModal();actionResult(result);},grid,"sabotage-card");el("span","symbol",symbol,b);el("b","",title,b);el("span","",detail,b);b.dataset.sabotage=kind;}
  }
  async function openCameras() {
    if(!sim||modal||paused||sim.state.phase!=="play")return;
    if(special(sim.state))return notify("Cameras are only available in Classic.");
    if(distance(human(),sim.map.security)>sim.ranges.use+8||!sim.hasLOS(human(),sim.map.security))return notify("Cameras are at the Security console in the center of the ship. Move there and press C or E.");
    const current=sim;const permitted=await command("cameras",{active:true});if(sim!==current)return;if(!permitted?.ok)return actionResult(permitted);
    const body=openModal("cameras","Security surveillance","LIVE REMOTE FEEDS");
    const grid=el("div","camera-grid",undefined,body);
    cameraFeeds=sim.map.cameras.map((camera,i)=>{const card=el("div","feed",undefined,grid),c=el("canvas","",undefined,card);c.width=480;c.height=290;c.setAttribute("aria-label",camera.name+" security camera");const label=el("div","feed-label",undefined,card);el("span","","CAM 0"+(i+1)+" · "+camera.name.toUpperCase(),label);const status=el("span","","● LIVE",label);return {camera,canvas:c,ctx:c.getContext("2d"),status};});
    const foot=el("div","camera-foot",undefined,body);el("span","","",foot);el("span","","ESC TO EXIT",foot);
    el("p","camera-help","",body);
  }
  let meetingInspect="",meetingTable=null,meetingSeats=[],meetingTurns=new Map(),meetingVoteTimes=new Map(),meetingStarted=0;
  function paintMeetingTable(){
    if(modal!=="meeting"||!meetingTable||!sim?.state.meeting)return;
    const m=sim.state.meeting,g=meetingTable.getContext('2d'),w=960,h=330;g.clearRect(0,0,w,h);
    const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#142d40');bg.addColorStop(1,'#09121e');g.fillStyle=bg;g.fillRect(0,0,w,h);
    g.strokeStyle='#36516855';g.lineWidth=1;for(let x=0;x<w;x+=48){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();}for(let y=0;y<h;y+=48){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}
    g.beginPath();g.ellipse(480,165,306,71,0,0,TAU);g.fillStyle='#07131d';g.fill();g.lineWidth=8;g.strokeStyle='#557d90';g.stroke();g.lineWidth=2;g.strokeStyle='#7ddacf';g.stroke();g.beginPath();g.ellipse(480,165,275,55,0,0,TAU);g.strokeStyle='#2f5366';g.stroke();
    g.textAlign='center';g.fillStyle='#90bacd';g.font='700 12px system-ui';g.fillText(m.elapsed<8?'REVIEW EVIDENCE':'CREW VOTE',480,140);g.fillStyle='#f2e1ad';g.font='800 20px system-ui';g.fillText(m.bodyName?'BODY: '+m.bodyName:'EMERGENCY MEETING',480,168);g.fillStyle='#aac4d5';g.font='12px system-ui';g.fillText(m.bodyRoom||'',480,186);
    const people=m.players,latest=m.messages.at(-1),focus=meetingInspect||latest?.speaker,votes=m.votes||{},n=people.length;meetingSeats=[];
    const top=Math.ceil(n/2),bottom=n-top;
    people.forEach((p,i)=>{const up=i<top,idx=up?i:i-top,num=up?top:bottom,x=num===1?480:82+idx*(796/(num-1)),y=up?68:255;meetingSeats.push({id:p.id,x,y});});
    const speaker=meetingSeats.find(p=>p.id===focus),now=performance.now()/1000,age=now-meetingStarted;
    if(speaker){g.save();g.strokeStyle='#76e9de33';g.lineWidth=1.5;g.setLineDash([5,9]);g.lineDashOffset=-now*25;for(const q of meetingSeats){if(q.id===speaker.id)continue;g.beginPath();g.moveTo(q.x,q.y+(q.y<165?19:-19));g.lineTo(speaker.x,speaker.y+(speaker.y<165?20:-20));g.stroke();}g.restore();}
    if(age<1.4){g.save();g.globalAlpha=1-age/1.4;g.fillStyle='#fb916a';g.fillRect(0,0,w,3);g.fillRect(0,h-3,w,3);g.restore();}
    people.forEach((p,i)=>{const {x,y}=meetingSeats[i],selected=p.id===meetingInspect,talking=p.id===latest?.speaker,hasVote=Object.hasOwn(votes,p.id),blink=Math.sin(performance.now()/230+i)*1.1;
      g.save();const arrive=Math.max(0,1-Math.max(0,age-i*.027)*2.6);g.translate(x,y+(y<165?-1:1)*arrive*22);if(!p.alive)g.globalAlpha=.37;
      g.beginPath();g.ellipse(0,20,25,9,0,0,TAU);g.fillStyle='#0007';g.fill();if(selected||talking){g.lineWidth=2;g.strokeStyle=selected?'#ffe08a':'#70e7d8';g.beginPath();g.ellipse(0,0,33,34,0,0,TAU);g.stroke();}
      const target=speaker&&speaker.id!==p.id?(speaker.x<x?-1:1):(x>480?-1:1),previous=meetingTurns.get(p.id)??target,turn=previous+(target-previous)*.22;meetingTurns.set(p.id,turn);const size=n>10?.72:.86;
      g.save();g.translate(0,talking?blink*1.8:Math.sin(now*2+i)*.7);g.scale((turn<0?-1:1)*Math.max(.28,Math.abs(turn))*size,size);StarshipShop.drawCrew(g,p,now,talking?Math.sin(now*7)*.5:0);g.restore();
      if(talking&&p.alive){g.fillStyle='#123646';g.strokeStyle='#68e5d5';g.lineWidth=1.3;g.beginPath();g.roundRect(-18,-50,36,14,6);g.fill();g.stroke();for(let k=0;k<3;k++)circle(g,-9+k*9,-43,2+Math.max(0,Math.sin(now*9-k)),'#b6fff0');}
      if(hasVote){if(!meetingVoteTimes.has(p.id))meetingVoteTimes.set(p.id,now);const v=now-meetingVoteTimes.get(p.id);if(v<.65){g.strokeStyle='rgba(116,255,178,'+(1-v/.65)+')';g.lineWidth=2;g.beginPath();g.arc(0,0,25+v*30,0,TAU);g.stroke();}circle(g,26,17,8,'#248259');g.strokeStyle='#f1fff6';g.lineWidth=2;g.beginPath();g.moveTo(22,17);g.lineTo(25,20);g.lineTo(30,14);g.stroke();}
      g.font='700 12px system-ui';g.textAlign='center';g.strokeStyle='#08121c';g.lineWidth=3;g.strokeText(p.name,0,37);g.fillStyle=p.id===sim.state.playerId?'#86f7da':'#f2f6fc';g.fillText(p.name,0,37);g.font='bold 9px system-ui';g.fillStyle=!p.alive?'#ff929d':hasVote?'#7be3aa':talking?'#79e9e0':'#a8b8c6';g.fillText(!p.alive?'OUT':hasVote?'VOTED':talking?'SPEAKING':'LISTENING',0,49);g.restore();
    });
  }
  function updateEvidence(){const m=sim?.state.meeting;if(!m||!$("meetingClues"))return;const p=m.players.find(x=>x.id===meetingInspect),notes=m.notes||sim.meetingNotes?.()||{},items=[];
    if(p){items.push(p.name+(p.alive?' · Alive':' · Deceased')+(Object.hasOwn(m.votes||{},p.id)?' · Voted':''));const sight=notes.sightings?.find(x=>x.id===p.id);items.push(sight?'You saw them in '+sight.room+' about '+Math.max(0,Math.round(sim.state.time-sight.time))+'s ago.':'No sightings');}
    else items.push('');
    if(notes.witness)items.push('Your witness evidence: '+notes.witness.name+' eliminated '+notes.witness.victim+'.');for(const scan of notes.scans||[])items.push('Your scan: '+scan.text);
    $("meetingClues").textContent=items.join('  •  ');
  }
  function openMeeting() {
    const s=sim.state,body=openModal("meeting","Emergency briefing","CREW ASSEMBLY",false),m=s.meeting;
    paused=false;for(const p of m.players)if(!p.alive)knownDead.add(p.id);el("p","dialog-subtitle",m.caller+" · "+m.reason+" · "+m.players.length+" players",body);
    meetingInspect="";meetingTurns.clear();meetingVoteTimes.clear();meetingStarted=performance.now()/1000;const stage=el("div","meeting-stage",undefined,body);meetingTable=el("canvas","",undefined,stage);meetingTable.width=960;meetingTable.height=330;meetingTable.setAttribute("aria-label","Meeting table; select a crew member below or tap their portrait");
    const brief=el("div","meeting-brief",undefined,body),publicCard=el("div","",undefined,brief),inspect=el("div","",undefined,brief);
    el("strong","","INCIDENT REPORT",publicCard);el("p","",m.bodyName?m.bodyName+" was reported in "+m.bodyRoom+" by "+m.caller+"":m.caller+" · Emergency meeting",publicCard);
    el("strong","","INSPECT CREW · YOUR PRIVATE EVIDENCE",inspect);const select=el("select","",undefined,inspect);select.id="meetingInspect";select.setAttribute("aria-label","Inspect crew member");const opt=el("option","","Select a player…",select);opt.value="";for(const p of m.players){const o=el("option","",p.name,select);o.value=p.id;}
    el("div","clues","",inspect).id="meetingClues";select.onchange=()=>{meetingInspect=select.value;updateEvidence();paintMeetingTable();};meetingTable.onclick=e=>{const r=meetingTable.getBoundingClientRect(),x=(e.clientX-r.left)*960/r.width,y=(e.clientY-r.top)*330/r.height;const seat=meetingSeats.find(p=>Math.hypot(x-p.x,y-p.y)<46);if(seat){meetingInspect=seat.id;select.value=seat.id;updateEvidence();paintMeetingTable();}};
    el("p","meeting-phase","",body).id="meetingPhase";const grid=el("div","meeting-grid",undefined,body),left=el("div","",undefined,grid),right=el("div","",undefined,grid);
    el("div","panel-head","CREW OBSERVATIONS",left);const log=el("div","chat-log",undefined,left);log.id="meetingLog";
    const chatForm=el("form","meeting-chat",undefined,left),chatInput=el("input","",undefined,chatForm);
    chatInput.type="text";chatInput.maxLength=180;chatInput.placeholder="Share an observation…";chatInput.setAttribute("aria-label","Meeting message");
    const send=el("button","","Send",chatForm);send.type="submit";
    chatInput.disabled=!human().alive;send.disabled=!human().alive;
    chatForm.addEventListener("submit",async e=>{e.preventDefault();if(chatInput.value.trim()){const result=await command("sendChat",{text:chatInput.value});actionResult(result);if(result?.ok)chatInput.value="";updateMeeting();}});
    el("div","panel-head","CAST ONE VOTE",right);const votes=el("div","vote-list",undefined,right);votes.id="voteList";
    for(const p of m.players){const b=button("",()=>vote(p.id),votes,"vote-button");b.dataset.player=p.id;const dot=el("span","color-dot",undefined,b);dot.style.background=p.color;el("span","",p.name,b);el("span","vote-meta",p.alive?"VOTE":"DECEASED",b);b.disabled=!p.alive;}
    button("Skip vote",()=>vote("skip"),votes,"vote-button").dataset.player="skip";
    const bottom=el("div","meeting-bottom",undefined,body);el("span","","",bottom).id="meetingCountdown";el("span","","",bottom).id="meetingVoteCount";
    meetingMessages=0;meetingSeen.clear();updateMeeting();const animation=setInterval(paintMeetingTable,80);modalCleanup=()=>{clearInterval(animation);meetingTable=null;meetingSeats=[];};
  }
  async function vote(id) {const result=await command("castVote",{id});actionResult(result);updateMeeting();}
  function updateMeeting() {
    if(modal!=="meeting"||!sim.state.meeting)return;const m=sim.state.meeting,log=$("meetingLog");
    for(const message of m.messages){const key=message.speaker+"|"+message.time+"|"+message.text;if(meetingSeen.has(key))continue;meetingSeen.add(key);const row=el("div","chat-msg",undefined,log);const name=el("strong","",message.name||message.speaker||"Crew",row);name.style.color=message.color||"#93aabf";el("span","",message.text,row);while(log.children.length>120)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;}
    const votes=m.votes instanceof Map?Object.fromEntries(m.votes):m.votes||{},voted=Object.prototype.hasOwnProperty.call(votes,sim.state.playerId);
    for(const b of document.querySelectorAll("#voteList button")){const person=m.players.find(p=>p.id===b.dataset.player);b.disabled=!human().alive||voted||person?.alive===false||m.elapsed<8;b.classList.toggle("has-voted",Object.hasOwn(votes,b.dataset.player));b.classList.toggle("selected",votes[sim.state.playerId]===b.dataset.player);}
    $("meetingPhase").textContent=m.elapsed<8?"DISCUSSION · voting opens in "+Math.ceil(8-m.elapsed)+"s":"VOTING OPEN";updateEvidence();paintMeetingTable();
    $("meetingCountdown").textContent=(paused?"PAUSED · ":"")+Math.ceil(m.remaining)+" SECONDS REMAINING";$("meetingVoteCount").textContent=Object.keys(votes).length+" / "+m.players.filter(p=>p.alive).length+" VOTED";
  }
  function openEjection() {
    const e=sim.state.ejection;const body=openModal("eject",e?.skipped?"No one was ejected":(e?.name||"A crew member")+" was ejected","AIRLOCK SEQUENCE",false);
    const space=el("div","ejection",undefined,body),stage=el('canvas','eject-art',undefined,space);stage.width=780;stage.height=200;stage.style.cssText='width:100%;height:100%;object-fit:contain';const g=stage.getContext('2d'),person=sim.state.players.find(p=>p.id===e?.id)||{color:'#8da5b7',skin:'classic',hat:'none'},begin=performance.now();
    function fly(){const t=(performance.now()-begin)/1000;g.fillStyle='#070c20';g.fillRect(0,0,780,200);for(let i=0;i<60;i++){const x=(i*137+780-(t*20)%780)%780,y=(i*83)%200;circle(g,x,y,i%7===0?1.8:.8,i%7===0?'#ffdca2':'#bfd5eb');}g.save();g.translate(e?.skipped?390:-80+Math.min(1,t/3.5)*940,100+Math.sin(t*2)*15);if(!e?.skipped){g.rotate(t*1.8);g.scale(2.1,2.1);StarshipShop.drawCrew(g,{...person,pet:'none'},t,0);}else{g.font='800 21px system-ui';g.textAlign='center';g.fillStyle='#d8edf9';g.fillText('NO EJECTION',0,0);}g.restore();}fly();const timer=setInterval(fly,33);modalCleanup=()=>clearInterval(timer);
    const tally=el("div","meeting-tally",undefined,body);for(const [id,n] of Object.entries(e?.counts||{}).sort((a,b)=>b[1]-a[1]))el("span","",(id==='skip'?'Skip':sim.state.players.find(p=>p.id===id)?.name||'Unknown')+': '+n+' vote'+(n===1?'':'s'),tally);
  }
  function openEnd() {
    paused=false;const r=sim.state.result,body=openModal("end",r.title||r.winner+" win","MISSION DEBRIEF",false);tone(r.victory?"win":"alarm");
    const earned=StarshipShop.rewardRound(roundKey,!!r.victory);
    el("div","result-mark",r.victory?"✧":"⌁",body).style.color=r.victory?"var(--cyan)":"var(--red)";
    el("h3","result-title",r.victory?"Mission accomplished.":"Mission lost.",body);el("p","result-reason",r.reason,body);
    if(earned.ok)el("p","credit-reward",earned.message+" · +"+(r.victory?80:25)+" XP · "+StarshipShop.rankInfo().rank+" LV "+StarshipShop.rankInfo().level,body);
    const roles=el("div","result-roles",undefined,body);for(const p of r.roles){const item=el("span","",p.name+" · "+(p.className||p.role),roles);if(p.role==="Impostor")item.style.color="var(--red)";}
    const row=el("div","button-row",undefined,body);
    if(sim.online){if(sim.isHost)button("Back to room lobby",()=>{const result=networkSession?.returnToLobby();if(result?.ok===false)actionResult(result);},row,"primary");else el("p","dialog-subtitle","Waiting for the host to return everyone to the lobby.",body);button("Leave room",()=>home(),row);}
    else if(storyActive!==null){const chapter=storyActive;if(r.victory){StarshipShop.completeChapter(chapter);el("p","frontier-note",STORY[chapter].success,body);if(chapter+1<STORY.length)button("Next chapter",()=>startChapter(chapter+1),row,"primary");else el("div","eyebrow","CAMPAIGN COMPLETE",body);}else button("Retry chapter",()=>startChapter(chapter),row,"primary");button("Main menu",()=>home(),row);}
    else {button("Play again · random role",()=>start(),row,"primary");button("Main menu",()=>home(),row);}
    $("missionSubtitle").textContent="Mission complete · "+fmt(sim.state.time);updateHUD();
  }
  function eliminationEffect(e){if(!Number.isFinite(e.x)||!Number.isFinite(e.y))return;const now=performance.now()/1000;killFX.push({...e,born:now});if(killFX.length>16)killFX.shift();const me=sim?.state.playerId;if(me!==e.victimId&&me!==e.killerId)return;killBanner?.remove();const banner=el('div','elimination-banner',undefined,document.body);killBanner=banner;banner.classList.add(me===e.victimId?'victim':'attacker');el('div','elim-streak','',banner);el('strong','',e.infection?(me===e.victimId?'INFECTED':'SURVIVOR INFECTED'):me===e.victimId?'ELIMINATED':'ELIMINATION',banner);el('small','',e.infection?'Hunt the remaining survivors':me===e.victimId?'Your mission has changed':'Return to your cover',banner);tone('alarm');setTimeout(()=>{banner.remove();if(killBanner===banner)killBanner=null;},1150);}
  function paintKillEffects(g,current,viewer,radius){const now=performance.now()/1000;for(let i=killFX.length-1;i>=0;i--){const e=killFX[i],t=(now-e.born)/.85;if(t>=1){killFX.splice(i,1);continue;}if(current!==sim||distance(viewer,e)>radius||!current.hasLOS(viewer,e))continue;g.save();g.translate(e.x,e.y);g.globalAlpha=1-t;g.strokeStyle='#ffb3cf';g.lineWidth=5*(1-t)+1;g.beginPath();g.arc(0,0,18+t*105,0,TAU);g.stroke();for(let k=0;k<9;k++){const a=k*TAU/9,dist=15+t*85;g.strokeStyle=k%2?'#ffe8f4':'#ff7099';g.beginPath();g.moveTo(Math.cos(a)*dist,Math.sin(a)*dist);g.lineTo(Math.cos(a)*(dist+18*(1-t)),Math.sin(a)*(dist+18*(1-t)));g.stroke();}g.restore();}}
  function events() {
    if(!sim)return;
    for(const e of sim.consumeEvents()) {
      if(e.type==="toast")notify(e.message);
      else if(e.type==="combat"){killFX.push({...e,born:performance.now()/1000});if(killFX.length>16)killFX.shift();tone();}
      else if(e.type==="kill")eliminationEffect(e);
      else if(e.type==="infection"){eliminationEffect({...e,infection:true});if(e.victimId===sim.state.playerId){closeModal(true);notify("INFECTED! You are now a hunter. Catch the remaining survivors.");renderTasks();updateHUD();}}
      else if(e.type==="meeting")openMeeting();
      else if(e.type==="eject")openEjection();
      else if(e.type==="end")openEnd();
      else if(e.type==="sabotage"&&e.active){tone("alarm");notify({lights:"The lights are out. Repair the breakers in Electrical.",reactor:"Reactor critical! Reach Reactor and stabilize both scanners.",comms:"Communications jammed. Camera feeds are offline.",doors:"Bulkheads sealed. Doors will release automatically."}[e.kind]);}
      else if(e.type==="repaired"){tone();notify("System restored: "+(titles[e.kind]||e.kind)+".");}
      else if(e.type==="task"){renderTasks();tone();}
      else if(e.type==="evidence"){tone();notify(e.message);}
    }
    if(modal==="eject"&&sim.state.phase==="play")closeModal(true);
    if((sim.online||chaseMode(sim.state))&&human()){
      if(lastAlive&&!human().alive&&sim.state.phase!=="end"){
        if(!["meeting","eject"].includes(modal))closeModal(true);
        notify(chaseMode(sim.state)?"You were caught! Spectate until the end.":"You are now a ghost. Finish your remaining tasks to help the crew.");renderTasks();
      }
      lastAlive=human().alive;
    }
  }
  // All geometry uses the same solid walls as the simulation.
  function rect(g,x,y,w,h,r=0) {g.beginPath();if(r&&g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);}
  function fill(g,x,y,w,h,color,r=0){g.fillStyle=color;rect(g,x,y,w,h,r);g.fill();}
  function circle(g,x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();}
  function label(g,text,x,y,size=14,color="#92afc0",align="left") {g.font="600 "+size+"px system-ui,sans-serif";g.textAlign=align;g.fillStyle=color;g.fillText(text,x,y);g.textAlign="left";}
  function wallSegments(walls,map) {
    if(segmentCache.has(walls))return segmentCache.get(walls);
    const seg=map?.boundarySegments?.map(edge=>[...edge])||[];
    const rectangles=map?.boundarySegments?[...(map.interiorWalls||[]),...walls.slice(map.walls.length)]:walls;
    for(const [x,y,w,h]of rectangles){const v=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];for(let i=0;i<4;i++)seg.push([v[i],v[(i+1)%4]]);}
    const vertices=new Map();for(const edge of seg)for(const point of edge)vertices.set(point[0]+","+point[1],point);seg.vertices=[...vertices.values()];
    segmentCache.set(walls,seg);return seg;
  }
  function visibilityPolygon(p,radius,walls,map) {
    const seg=wallSegments(walls,map),angles=[];for(let i=0;i<100;i++)angles.push(i*TAU/100);
    for(const a of seg.vertices){if(Math.hypot(a[0]-p.x,a[1]-p.y)>radius+300)continue;const angle=Math.atan2(a[1]-p.y,a[0]-p.x);angles.push(angle-.00007,angle,angle+.00007);}
    for(let i=0;i<angles.length;i++)angles[i]=Math.atan2(Math.sin(angles[i]),Math.cos(angles[i]));
    angles.sort((a,b)=>a-b);
    return angles.map(a=>{const dx=Math.cos(a),dy=Math.sin(a);let t=radius;
      for(const [[x,y],[u,v]]of seg){const sx=u-x,sy=v-y,den=dx*sy-dy*sx;if(Math.abs(den)<1e-8)continue;const qx=x-p.x,qy=y-p.y,k=(qx*sy-qy*sx)/den,l=(qx*dy-qy*dx)/den;if(k>=0&&l>=0&&l<=1)t=Math.min(t,k);}return [p.x+dx*t,p.y+dy*t];});
  }
  function clipView(g,p,radius,walls,map) {
    const key=p.id||"observer",previous=viewCache.get(key);
    let pts;if(previous&&previous.x===p.x&&previous.y===p.y&&previous.radius===radius&&previous.walls===walls)pts=previous.pts;
    else {pts=visibilityPolygon(p,radius,walls,map);viewCache.set(key,{x:p.x,y:p.y,radius,walls,pts});}
    g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();
  }
  function drawBase(g,current,bright) {
    StarshipWorld.drawBase(g,current,bright);
  }
  function drawPilot(g,p,time,isYou=false) {
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.hidden)return;
    const speed=Math.hypot(p.vx||0,p.vy||0),moving=speed>12,walk=moving?Math.sin(time*(speed>370?19:13))*4:0,bob=moving?Math.abs(Math.sin(time*13))*-1.6:0;
    g.save();g.translate(p.x,p.y);g.scale(1.65,1.65);if(!p.alive)g.globalAlpha=.42;
    g.fillStyle='#0008';g.beginPath();g.ellipse(0,22,20,7,0,0,TAU);g.fill();
    if(isYou){g.strokeStyle='#dcfff4cc';g.lineWidth=1.8;g.beginPath();g.ellipse(0,22,22,8,0,0,TAU);g.stroke();}
    g.save();g.translate(0,bob);g.scale(p.facing===-1?-1:1,1);StarshipShop.drawCrew(g,{...p,separatePet:true},time,walk);
    if(combatMode(sim?.state)&&p.alive){
      const shot=Starship3D.flashOf(p);g.save();g.translate(25,-3);g.rotate(-.18);
      Starship3D.drawWeapon(g,p,0,0,.72,sim.state.gameMode,shot);
      g.restore();
    }
    g.restore();
    g.font='700 11px system-ui';g.textAlign='center';g.lineWidth=3;g.strokeStyle='#0b1520';const hunter=sim&&chaseMode(sim.state)&&p.role==='Impostor';const team=sim?.state.gameMode==='battle'?(p.role==='Impostor'?'RED':'BLUE'):'';const name=(isYou?'YOU':p.name)+(hunter?' • HUNTER':team?' • '+team:''),y=p.hat&&p.hat!=='none'?-65:-34;g.strokeText(name,0,y);g.fillStyle=hunter||team==='RED'?'#ff888d':team==='BLUE'?'#9ccaff':isYou?'#e7fff5':'#ecf4ff';g.fillText(name,0,y);if(combatMode(sim?.state)){fill(g,-20,31,40,4,'#152230',1);fill(g,-20,31,40*(p.hp??100)/100,4,team==='RED'?'#ff637d':team==='BLUE'?'#75acff':'#80edb2',1);}g.restore();
  }
  function drawBody(g,b) {g.save();g.translate(b.x,b.y);g.rotate(.18);fill(g,-19,-8,30,20,b.color,8);fill(g,5,-5,20,8,"#d5e7eb",3);circle(g,26,-4,5,"#eaf7fb");circle(g,26,4,5,"#eaf7fb");g.restore();}
  function sceneLayer(current,bright) {
    const s=current.state,p=s.players.find(p=>p.id===s.playerId);
    const key=[current.map.id,s.sabotage?.kind||"normal",s.sabotage?.closedDoors?.join(",")||"",p.completed.join(",")].join("|");
    if(!sceneCache||sceneCache.key!==key){
      const layers=[false,true].map(lit=>{const c=document.createElement("canvas");c.width=(current.map.artMap||current.map).width;c.height=(current.map.artMap||current.map).height;drawBase(c.getContext("2d"),current,lit);return c;});
      sceneCache={key,dark:layers[0],bright:layers[1]};
    }
    return bright?sceneCache.bright:sceneCache.dark;
  }
  function drawFollower(g,current,p,viewer,radius){if(!p.alive||!p.pet||p.pet==='none'||p.hidden)return;const speed=Math.hypot(p.vx||0,p.vy||0),facing=p.facing===-1?-1:1,dx=speed>18?-(p.vx||0)/speed*65:-facing*55,dy=speed>18?-(p.vy||0)/speed*65+15:26;let target={x:p.x+dx,y:p.y+dy};if(!current.hasLOS(p,target))target={x:p.x,y:p.y};const now=performance.now()/1000,key=p.id;let trail=petTrails.get(key);if(!trail||distance(trail,p)>180){trail={...target,at:now};petTrails.set(key,trail);}const blend=1-Math.exp(-9*Math.max(0,Math.min(.1,now-trail.at)));trail.at=now;trail.x+=(target.x-trail.x)*blend;trail.y+=(target.y-trail.y)*blend;if(!current.hasLOS(p,trail)){trail.x=target.x;trail.y=target.y;}if(distance(viewer,trail)<=radius&&current.hasLOS(viewer,trail))StarshipShop.drawPet(g,p.pet,trail.x,trail.y,1.28,now,facing);}
  function visibleActors(g,current,viewer,radius,isCamera=false) {
    const ghost=(current.online||chaseMode(current.state))&&!viewer.alive&&!isCamera;
    for(const b of current.state.bodies)if(Number.isFinite(b.x)&&Number.isFinite(b.y)&&distance(viewer,b)<=radius&&(ghost||current.hasLOS(viewer,b))){drawBody(g,b);if(current===sim&&b.playerId)knownDead.add(b.playerId);}
    for(const p of current.state.players)if(!p.escaped&&!p.hidden&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.alive||p.id===current.state.playerId)&&(p.id===viewer.id||distance(viewer,p)<=radius&&(ghost||current.hasLOS(viewer,p)))){drawFollower(g,current,p,viewer,radius);drawPilot(g,p,performance.now()/1000,!isCamera&&p.id===current.state.playerId);}
    if(!isCamera){drawModeObjects(g,current,viewer,radius);paintKillEffects(g,current,viewer,radius);}
  }
  function drawAlien(g,e,time){
    const stage=e.stage||1,size=e.boss?2.4+(stage-1)*.27:1;g.save();g.translate(e.x,e.y);g.scale(size,size);
    g.fillStyle='#0008';g.beginPath();g.ellipse(0,20,25,10,0,0,TAU);g.fill();
    const gr=g.createLinearGradient(-20,-40,20,24);gr.addColorStop(0,e.boss?['#e2a2ff','#ffcf91','#ff90b1'][stage-1]:'#a7f2a1');gr.addColorStop(1,e.boss?['#7c3caa','#9b4d2b','#943757'][stage-1]:'#287b63');
    g.lineWidth=4;g.strokeStyle='#121824';g.fillStyle=gr;rect(g,-23,-35,46,59,20);g.fill();g.stroke();
    for(const x of [-13,13]){g.fillStyle='#16233a';g.beginPath();g.ellipse(x,-17,9,12,0,0,TAU);g.fill();circle(g,x+1,-16,4,e.boss?'#ffe99c':'#e8ffda');}
    for(const x of [-20,20]){g.strokeStyle='#142339';g.lineWidth=12;g.beginPath();g.moveTo(x,1);g.lineTo(x*1.35,18+Math.sin(time*6+x)*4);g.stroke();g.strokeStyle=e.boss?'#a76ce6':'#69c28d';g.lineWidth=7;g.stroke();}
    fill(g,-26,-49,52,5,'#151b28',2);fill(g,-26,-49,52*Math.max(0,e.hp/e.maxHP),5,e.boss?'#d78cff':'#8deb91',2);g.restore();
  }
  function drawModeObjects(g,current,p,radius){const s=current.state;
    if(s.escapePoint){const e=s.escapePoint;g.save();g.translate(e.x,e.y);g.strokeStyle=s.escapeReady?'#78ffe4':'#f9c06f';g.lineWidth=5;g.setLineDash([13,9]);g.beginPath();g.arc(0,0,75,0,TAU);g.stroke();g.setLineDash([]);label(g,s.escapeReady?'ESCAPE POD READY':'ESCAPE POD',0,-84,20,s.escapeReady?'#b6fff0':'#ffe5a2','center');g.restore();}
    for(const e of s.enemies||[]){if(distance(p,e)>radius||p.alive&&!current.hasLOS(p,e))continue;if(e.warning>0){g.fillStyle='#ff425932';g.strokeStyle='#ff6576';g.lineWidth=5;g.beginPath();g.arc(e.x,e.y,240+((e.stage||1)-1)*32,0,TAU);g.fill();g.stroke();}drawAlien(g,e,performance.now()/1000);}
  }
  let overview=false,cameraX=null,cameraY=null,cameraMap=null,miniClock=0,view3D=true;
  const cinema={mode:'tactical',yaw:0,pitch:0,zoom:1,quality:'medium'};
  try{const q=localStorage.getItem('starship-quality-v2');if(['low','medium','high'].includes(q))cinema.quality=q;}catch(_){}
  // Pointer Lock is a local camera preference, never a network/gameplay action.
  let lockRequested=false,softLock=false,lastUnlock=-Infinity,dragCamera=null;
  // A task temporarily suspends mouse capture, not the player's Shift Lock choice.
  let taskLockResume=false,resumeNative=false,expectedUnlock=false,lockAttempt=0;
  const canLook=()=>!!(sim&&sim.state.phase==='play'&&!modal&&!paused&&!overview&&view3D&&!document.hidden);
  const canLock=()=>canLook()&&cinema.mode!=='tactical';
  const nativeLock=()=>document.pointerLockElement===canvas;
  const lookingLocked=()=>nativeLock()||softLock;
  function lockUI(){
    const b=$('shiftLockButton'),locked=lookingLocked(),eligible=canLock();
    b.disabled=!eligible;
    const text=taskLockResume&&modal==='task'?'SHIFT LOCK: PAUSED':nativeLock()&&eligible?'SHIFT LOCK: ON':softLock?'SHIFT LOCK: ON (FREE LOOK)':lockRequested?'LOCKING…':'SHIFT LOCK: OFF';
    if(b.textContent!==text)b.textContent=text;
    b.setAttribute('aria-pressed',String(locked));
    canvas.parentElement.classList.toggle('camera-locked',locked&&eligible);
    canvas.parentElement.classList.toggle('first-person',cinema.mode==='first'&&eligible);
    canvas.parentElement.classList.toggle('soft-camera-lock',softLock&&eligible);
  }
  function releaseCameraLock(keepTask=false){
    const hadLock=lookingLocked()||lockRequested;
    ++lockAttempt;
    if(!keepTask)taskLockResume=false;
    lockRequested=false;softLock=false;resumeNative=false;dragCamera=null;
    if(hadLock&&!keepTask)lastUnlock=performance.now();
    if(nativeLock()&&!expectedUnlock&&document.exitPointerLock){
      expectedUnlock=true;
      try{document.exitPointerLock();}catch(_){expectedUnlock=false;}
    }
    lockUI();
  }
  function lockFailed(){
    if(!lockRequested)return;
    lockRequested=false;
    if(!canLock()){lockUI();return;}
    // A browser may require another trusted gesture after an asynchronous task.
    // Keep the camera responsive in the meantime; retry capture on a canvas click.
    const recovering=resumeNative;
    softLock=true;dragCamera=null;lockUI();
    if(!recovering)notify('Pointer lock unavailable. Free look works while the mouse is over the game; Shift or Esc turns it off.');
  }
  function requestCameraLock(){
    if(!canLock()||lockRequested||nativeLock()||expectedUnlock)return;
    lockRequested=true;dragCamera=null;lockUI();
    const attempt=++lockAttempt,failed=()=>{if(attempt===lockAttempt)lockFailed();};
    if(typeof canvas.requestPointerLock!=='function'){failed();return;}
    try{
      const request=canvas.requestPointerLock();
      if(request&&typeof request.catch==='function')request.catch(failed);
    }catch(_){failed();}
  }
  function restoreTaskCameraLock(){
    if(!canLock())return;
    softLock=true;resumeNative=true;dragCamera=null;lockUI();
    // Restore immediately if task completion still has a valid user gesture.
    // Otherwise free look is already active; the next click restores pointer lock.
    if(navigator.userActivation?.isActive)requestCameraLock();
  }
  function toggleCameraLock(){
    if(lookingLocked()||lockRequested){releaseCameraLock();return;}
    if(!canLock())return;
    requestCameraLock();
  }
  document.addEventListener('pointerlockchange',()=>{
    if(nativeLock()){
      if(!lockRequested||!canLock()){releaseCameraLock(modal==='task'&&taskLockResume);return;}
      lockRequested=false;softLock=false;resumeNative=false;expectedUnlock=false;dragCamera=null;
    }else if(expectedUnlock){
      // Scripted task suspension is not an Escape/manual unlock.
      expectedUnlock=false;
      if(resumeNative&&canLock()&&navigator.userActivation?.isActive)requestCameraLock();
    }else{
      ++lockAttempt;lockRequested=false;softLock=false;resumeNative=false;dragCamera=null;lastUnlock=performance.now();
    }
    lockUI();
  });
  document.addEventListener('pointerlockerror',lockFailed);
  function rotateCamera(dx,dy){
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
    const limit=v=>Math.max(-160,Math.min(160,v));
    cinema.yaw=(cinema.yaw-limit(dx)*.0045)%(Math.PI*2);
    const range=cinema.mode==='first'?1.40:cinema.mode==='third'?.80:.45;
    cinema.pitch=Math.max(-range,Math.min(range,cinema.pitch-limit(dy)*.0035));
  }
  document.addEventListener('mousemove',e=>{
    if(!canLock()||!lookingLocked())return;
    if(nativeLock()||softLock&&e.target===canvas)rotateCamera(e.movementX,e.movementY);
  });
  function cameraUI(){const label=$('cameraMode');if(label.value!==cinema.mode)label.value=cinema.mode;$('graphicsQuality').value=cinema.quality;lockUI();}
  function selectCamera(mode){
    if(!['tactical','third','first'].includes(mode))return;
    if(mode==='tactical')releaseCameraLock();
    cinema.mode=mode;cinema.pitch=0;cinema.zoom=1;
    if(!view3D)toggle3D();if(overview)toggleOverview();cameraUI();
  }
  function cycleCamera(){selectCamera(({tactical:'third',third:'first',first:'tactical'})[cinema.mode]);}
  function resetCamera(){cinema.yaw=cinema.pitch=0;cinema.zoom=1;}
  canvas.addEventListener('pointerdown',e=>{
    if(canLock()&&resumeNative&&!nativeLock()&&e.button===0&&e.pointerType!=='touch'){
      requestCameraLock();return;
    }
    if(!canLook()||lookingLocked()||lockRequested||e.button>0)return;
    dragCamera={id:e.pointerId,x:e.clientX,y:e.clientY};
    try{canvas.setPointerCapture(e.pointerId);}catch(_){}
  });
  canvas.addEventListener('pointermove',e=>{
    if(!canLook()||lookingLocked()||!dragCamera||dragCamera.id!==e.pointerId)return;
    rotateCamera(e.clientX-dragCamera.x,e.clientY-dragCamera.y);dragCamera.x=e.clientX;dragCamera.y=e.clientY;
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{dragCamera=null;});
  $('shiftLockButton').onclick=()=>{ $('shiftLockButton').blur();toggleCameraLock(); };
  canvas.addEventListener('wheel',e=>{if(!canLook()||cinema.mode==='first')return;e.preventDefault();cinema.zoom=Math.max(.72,Math.min(1.5,cinema.zoom*Math.exp(e.deltaY*.001)));},{passive:false});
  $('cameraMode').onchange=e=>{selectCamera(e.target.value);e.target.blur();};
  $('graphicsQuality').onchange=e=>{cinema.quality=e.target.value;e.target.blur();try{localStorage.setItem('starship-quality-v2',cinema.quality);}catch(_){}};
  $('resetCamera').onclick=resetCamera;cameraUI();
  try{view3D=localStorage.getItem('starship-view-3d')!=='off';}catch(_){}
  function toggle3D(){view3D=!view3D;if(!view3D)releaseCameraLock();lockUI();try{localStorage.setItem('starship-view-3d',view3D?'on':'off');}catch(_){}$('view3DButton').textContent=view3D?'3D ON (T)':'2D (T)';}
  $('view3DButton').textContent=view3D?'3D ON (T)':'2D (T)';
  // Actual low-poly 3D suit volumes, software projected for laptops without WebGL.
  // Hats, wings, pets and other cosmetics retain their original animated artwork.
  const suitTextures=new Map(),sphereFaces=[];
  for(let j=0;j<10;j++)for(let i=0;i<20;i++){
    const pt=(a,b)=>[Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)];
    const lo=-Math.PI/2+j*Math.PI/10,hi=lo+Math.PI/10,a=i*TAU/20,b=(i+1)*TAU/20;
    sphereFaces.push([pt(lo,a),pt(lo,b),pt(hi,b),pt(hi,a)]);
  }
  function suitTexture(q,now){
    const skin=q.skin||'classic',base=StarshipShop.skinCatalog.find(x=>x.id===skin)?.color||q.color||'#69e4d2';
    const key=skin+'|'+q.color,old=suitTextures.get(key),animated=/nebula|solar|glacial|aurora/.test(skin);
    if(old&&(!animated||now-old.time<.22))return old;
    const c=document.createElement('canvas');c.width=64;c.height=80;const t=c.getContext('2d',{willReadFrequently:true});t.fillStyle=skin==='classic'?q.color:base;t.fillRect(0,0,64,80);
    t.save();t.translate(32,42);t.scale(2,2);StarshipShop.drawSkin(t,skin,0,0,1,q.color,now);t.restore();
    const out={time:now,data:t.getImageData(0,0,64,80).data};suitTextures.set(key,out);if(suitTextures.size>100)suitTextures.delete(suitTextures.keys().next().value);return out;
  }
  function drawMeshCrew(g,q,P,k,now,isYou){
    const x=q.x,y=q.y,speed=Math.hypot(q.vx||0,q.vy||0),facing=speed>12?(q.vx*Math.cos(cinema.yaw)-q.vy*Math.sin(cinema.yaw)<0?-1:1):(q.facing===-1?-1:1),walk=Math.sin(now*(speed>370?19:13))*9*Math.min(1,speed/180);
    const skin=StarshipShop.skinCatalog.find(t=>t.id===q.skin),color=skin&&q.skin!=='classic'?skin.color:q.color||'#69e4d2',texture=null,faces=[];
    if(Starship3D.litePremium(g,q,sim?.state?.gameMode,cinema.yaw,k,P(x,y,0),now,isYou,lookingLocked())){
      if(!skin?.armor3d){const drawExtra=(fn,at)=>{g.save();g.translate(...P(x,y,at));g.scale(k*1.2,k*1.2);fn();g.restore();};drawExtra(()=>StarshipShop.drawAccessory(g,q.accessory||'none',0,0,1,now,true),43);drawExtra(()=>StarshipShop.drawHat(g,q.hat||'none',0,0,1,now),88);}
      const n=P(x,y,118);g.save();g.font='700 17px system-ui';g.textAlign='center';g.strokeStyle='#091421';g.lineWidth=3;g.strokeText(isYou?'YOU':q.name,...n);g.fillStyle=isYou?'#e5fff2':'#eef8ff';g.fillText(isYou?'YOU':q.name,...n);
      if(combatMode(sim?.state)){const at=P(x,y,0);fill(g,at[0]-30*k,at[1]+19*k,60*k,6,'#101b29',2);fill(g,at[0]-30*k,at[1]+19*k,60*k*(q.hp??100)/100,6,'#80edb2',2);}g.restore();return;
    }
  }
  // Orthographic 3D camera: x is horizontal, y is deck depth, z is height.
  // Depth-sorted raised wall meshes and equipment sit above the existing floor texture.
  let gpuRenderer=null,gpuAttempt=false,gpuAvailable=false;
  function draw3D(current,p,cx,cy,w,h,radius){
    if(!gpuAttempt){gpuAttempt=true;try{gpuRenderer=Starship3D.create();gpuAvailable=!!gpuRenderer;}catch(e){console.warn('WebGL unavailable:',e.message);}}
    if(gpuRenderer){try{if(gpuRenderer.render(ctx,current,p,cx,cy,w,h,radius,sceneLayer(current,true),killFX,{...cinema,locked:lookingLocked()})){for(const b of current.state.bodies)if(b.playerId&&distance(p,b)<=radius&&current.hasLOS(p,b))knownDead.add(b.playerId);if(!gpuAvailable){gpuAvailable=true;}if($('view3DButton').textContent!=='3D ON (T)')$('view3DButton').textContent='3D ON (T)';$('renderStatus').textContent='WEBGL · '+cinema.mode.toUpperCase();return;}}catch(e){console.warn('WebGL fallback:',e.message);}gpuRenderer=null;gpuAvailable=false;}
    if($('view3DButton').textContent!=='3D LITE (T)')$('view3DButton').textContent='3D LITE (T)';$('renderStatus').textContent=cinema.mode==='first'?'SOFTWARE 3D · FIRST':'LITE · '+cinema.mode.toUpperCase();if(cinema.mode==='first'){const size=cinema.quality==='high'?1280:cinema.quality==='low'?800:1000,ww=Math.min(w,size),hh=Math.round(h*ww/w);if(!liteSurface)liteSurface=document.createElement('canvas');if(liteSurface.width!==ww||liteSurface.height!==hh){liteSurface.width=ww;liteSurface.height=hh;}drawFirstLite(current,p,ww,hh,radius,liteSurface.getContext('2d'));ctx.drawImage(liteSurface,0,0,w,h);if(combatMode(current.state)&&p.alive)Starship3D.paintBlasterHUD(ctx,w,h,p,performance.now()/1000,current.state.gameMode);}else draw3DLite(current,p,cx,cy,w,h,radius);
  }
  // CPU raycaster: perspective first-person when WebGL is unavailable. Geometry and
  // visibility still come from the authoritative game walls, not a painted map.
  let liteSurface=null;
  function drawFirstLite(current,p,w,h,radius,g=ctx){
    const m=current.map,s=current.state;
    const nearbyWalls=current.getWalls().filter(([x,y,ww,hh])=>Math.hypot(p.x-Math.max(x,Math.min(x+ww,p.x)),p.y-Math.max(y,Math.min(y+hh,p.y)))<Math.max(1000,radius*1.8)+30);
    const sn=Math.sin(cinema.yaw),cs=Math.cos(cinema.yaw),fx=-sn,fy=-cs,rx=cs,ry=-sn;
    const F=h/(2*Math.tan(75*Math.PI/360)),eye=83+Math.sin(performance.now()/80)*Math.min(1.2,Math.hypot(p.vx||0,p.vy||0)/200);
    const horizon=h/2+Math.tan(Math.max(-.95,Math.min(.95,cinema.pitch)))*F;
    const blackout=s.sabotage?.kind==='lights',alarm=s.sabotage?.kind==='reactor',roof=204,maxD=Math.max(1000,radius*1.8);
    const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,blackout?'#080b10':alarm?'#3a2427':'#35434c');grad.addColorStop(Math.max(.001,Math.min(.999,horizon/h)),'#101b24');grad.addColorStop(1,blackout?'#11181b':alarm?'#442d29':'#3d4b50');
    g.fillStyle=grad;g.fillRect(0,0,w,h);

    // World-anchored metal deck and ceiling seams, clipped to the near plane.
    const planePoint=(x,y,z)=>{const X=x-p.x,Y=y-p.y,D=X*fx+Y*fy,R=X*rx+Y*ry;return {D,R,z};};
    const screen=q=>[w/2+q.R*F/q.D,horizon+(eye-q.z)*F/q.D];
    const line=(A,B)=>{const near=18;if(A.D<near&&B.D<near)return;
      if(A.D<near){const t=(near-A.D)/(B.D-A.D);A={D:near,R:A.R+(B.R-A.R)*t,z:A.z+(B.z-A.z)*t};}
      if(B.D<near){const t=(near-B.D)/(A.D-B.D);B={D:near,R:B.R+(A.R-B.R)*t,z:B.z+(A.z-B.z)*t};}
      g.moveTo(...screen(A));g.lineTo(...screen(B));
    };
    g.save();g.lineWidth=1.2;
    for(const z of [0,roof]){g.beginPath();
      for(let i=-10;i<=10;i++){const x=Math.floor(p.x/96)*96+i*96,y=Math.floor(p.y/96)*96+i*96;
        line(planePoint(x,p.y-960,z),planePoint(x,p.y+960,z));
        line(planePoint(p.x-960,y,z),planePoint(p.x+960,y,z));
      }
      g.strokeStyle=blackout?'#a0b0be14':z===0?'#9eafbb40':'#c1d0dc2b';g.stroke();
    }
    // Overhead strip lights are laid out in deck coordinates, not fixed to the screen.
    if(!blackout){g.save();g.shadowColor=alarm?'#ff7254':'#bcecff';g.shadowBlur=9;g.fillStyle=alarm?'#d97858':'#c0e1e7';
      for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){const X=Math.floor(p.x/192)*192+i*192+96,Y=Math.floor(p.y/192)*192+j*192+96;
        if(nearbyWalls.some(([x,y,ww,hh])=>X>=x-24&&X<=x+ww+24&&Y>=y-24&&Y<=y+hh+24))continue;
        const v=[[X-26,Y-6],[X+26,Y-6],[X+26,Y+6],[X-26,Y+6]].map(([x,y])=>planePoint(x,y,roof-1));
        if(v.some(q=>q.D<40||q.D>1100))continue;
        g.beginPath();v.forEach((q,i)=>i?g.lineTo(...screen(q)):g.moveTo(...screen(q)));g.closePath();g.globalAlpha=Math.max(.13,1-v[0].D/1200);g.fill();
      }g.restore();
    }g.restore();
    const n=cinema.quality==='low'?160:cinema.quality==='high'?300:220,strip=w/n,depth=new Float32Array(n);
    const palette=m.id==='volcano'?[155,119,91]:m.id==='lunar'?[131,152,166]:m.id==='aurora'?[116,155,179]:m.id==='abyss'?[78,145,157]:[124,146,158];
    for(let i=0;i<n;i++){
      const xx=(i+.5)*strip-w/2,u=xx/F,dx=fx+rx*u,dy=fy+ry*u;
      let dist=maxD,side=0,found=false;
      for(const [wx,wy,ww,hh] of nearbyWalls){
        let x0=-Infinity,x1=Infinity,y0=-Infinity,y1=Infinity;
        if(Math.abs(dx)<1e-8){if(p.x<wx||p.x>wx+ww)continue;}else{x0=(wx-p.x)/dx;x1=(wx+ww-p.x)/dx;if(x0>x1)[x0,x1]=[x1,x0];}
        if(Math.abs(dy)<1e-8){if(p.y<wy||p.y>wy+hh)continue;}else{y0=(wy-p.y)/dy;y1=(wy+hh-p.y)/dy;if(y0>y1)[y0,y1]=[y1,y0];}
        const enter=Math.max(x0,y0),exit=Math.min(x1,y1);
        if(exit<Math.max(enter,0)||enter<0||enter>=dist)continue;
        dist=enter;side=y0>x0?1:0;found=true;
      }
      dist=Math.max(5,dist);depth[i]=found?dist:maxD;if(!found)continue;
      const top=horizon-(roof-eye)*F/dist,bottom=horizon+eye*F/dist,height=bottom-top;
      const hit=side?p.x+dx*dist:p.y+dy*dist,uv=((hit%112)+112)%112,edge=uv<5||uv>107;
      const fog=Math.max(.12,1-dist/(blackout?480:1560)),shade=(.30+.70*fog)*(side?.82:1)*(blackout?.42:1);
      const base=palette.map((v,j)=>Math.round(v*shade*(edge?.69:1)+(alarm&&j===0?29*fog:5)));
      const col=(k)=>'rgb('+base.map(v=>Math.min(255,Math.round(v*k))).join(',')+')';
      const x=i*strip,ww=strip+.6;
      g.fillStyle=col(1);g.fillRect(x,top,ww,height);
      g.fillStyle=col(.63);g.fillRect(x,top+height*.08,ww,height*.13);g.fillRect(x,bottom-height*.13,ww,height*.13);
      g.fillStyle=col(.73);g.fillRect(x,top+height*.27,ww,height*.49);
      if(!edge){g.fillStyle=col(.96);g.fillRect(x,top+height*.31,ww,height*.32);
        if(uv>11&&uv<101){g.fillStyle=col(.78);g.fillRect(x,top+height*.335,ww,height*.255);}
        if(uv>16&&uv<94){g.fillStyle=col(.68);g.fillRect(x,top+height*.67,ww,height*.027);}
      }
      if(uv<7||uv>105){g.fillStyle=col(.42);g.fillRect(x,top+height*.23,ww,height*.53);}
      if((uv>8&&uv<12)||(uv>100&&uv<104)){g.fillStyle=col(1.35);for(const h of [.30,.65])g.fillRect(x,top+height*h,ww,Math.max(1,height*.013));}
      g.fillStyle=col(1.17);g.fillRect(x,top+height*.27,ww,Math.max(1,height*.014));
      g.fillStyle=col(.44);g.fillRect(x,top+height*.68,ww,height*.045);
      if(uv>16&&uv<90&&!blackout){g.fillStyle=alarm?'#b84d37':'#87b9b6';g.globalAlpha=Math.min(.85,fog);g.fillRect(x,top+height*.19,ww,Math.max(1,height*.018));g.globalAlpha=1;}
    }
    const project=(x,y,z)=>{const dx=x-p.x,dy=y-p.y,d=Math.max(5,dx*fx+dy*fy);return [w/2+(dx*rx+dy*ry)*F/d,horizon+(eye-z)*F/d];};
    const visible=q=>Math.hypot(q.x-p.x,q.y-p.y)<radius+24&&(!p.alive||current.hasLOS(p,q));
    const objects=[];
    function add(q,height,draw,width=42){
      if(!q||!visible(q))return;const dx=q.x-p.x,dy=q.y-p.y,d=dx*fx+dy*fy;if(d<20||d>maxD)return;
      const a=project(q.x,q.y,0),k=F/d,half=width*k; if(a[0]+half<0||a[0]-half>w)return;
      objects.push({d,draw:()=>{g.save();g.beginPath();let started=false;
        for(let i=Math.max(0,Math.floor((a[0]-half)/strip));i<Math.min(n,Math.ceil((a[0]+half)/strip));i++){if(depth[i]>=d-width*.50){g.rect(i*strip,0,strip+.4,h);started=true;}}
        if(started){g.clip();draw(a,k);}g.restore();}});
    }
    for(const q of s.players){if(q.id===p.id||q.hidden||q.escaped||!q.alive)continue;add(q,102,(a,k)=>{const now=performance.now()/1000,im=Starship3D.litePilotImage(q,s.gameMode,cinema.yaw,now,false,false,true),scale=126*k/im.height;g.drawImage(im,a[0]-im.width*scale/2,a[1]-104*k,im.width*scale,im.height*scale);if(!StarshipShop.skinCatalog.find(t=>t.id===q.skin)?.armor3d){g.save();g.translate(a[0],a[1]-89*k);g.scale(k,k);StarshipShop.drawHat(g,q.hat||'none',0,0,1,now);g.restore();}g.fillStyle='#d3f6ee';g.font='700 '+Math.max(9,Math.min(18,k*14))+'px system-ui';g.textAlign='center';g.fillText(q.name,a[0],a[1]-110*k);},72);}
    for(const q of s.players){if(!q.pet||q.pet==='none'||!q.alive||q.hidden||q.id===p.id)continue;const at={x:q.x+(q.facing===-1?55:-55),y:q.y+22};add(at,30,(a,k)=>{g.save();g.translate(a[0],a[1]-12*k);g.scale(k,k);StarshipShop.drawPet(g,q.pet,0,0,1,performance.now()/1000,q.facing);g.restore();},30);}
    for(const q of s.enemies||[])add(q,q.boss?180:80,(a,k)=>{g.save();g.translate(a[0],a[1]-35*k);g.scale(k,k);drawAlien(g,{...q,x:0,y:0},performance.now()/1000);g.restore();},q.boss?110:60);
    for(const q of s.bodies||[])add(q,20,(a,k)=>{g.save();g.translate(...a);g.scale(k,k);drawBody(g,{...q,x:0,y:0});g.restore();},44);
    for(const q of [...m.tasks,...m.repairs.filter(q=>s.sabotage?.kind===q.kind),m.security,m.emergency])add(q,58,(a,k)=>{
      const x=a[0],y=a[1];g.fillStyle='#26343b';g.fillRect(x-12*k,y-42*k,24*k,42*k);g.fillStyle='#81959b';g.fillRect(x-22*k,y-48*k,44*k,8*k);
      g.fillStyle='#233541';g.fillRect(x-20*k,y-68*k,40*k,23*k);g.fillStyle=p.completed?.includes(q.id)?'#71c9ac':'#e6ba6b';g.fillRect(x-16*k,y-64*k,32*k,15*k);
      if(current.isLobby&&q.id){g.font='700 '+Math.max(12,Math.min(24,14*k))+'px system-ui';g.fillStyle='#b8fff3';g.textAlign='center';g.fillText(q.label,x,y-80*k);}
    },30);
    if(s.escapePoint)add(s.escapePoint,90,(a,k)=>{g.fillStyle='#7b9aa8';g.beginPath();g.ellipse(a[0],a[1]-45*k,37*k,45*k,0,0,TAU);g.fill();g.fillStyle=s.escapeReady?'#76dcb0':'#d9b06d';g.fillRect(a[0]-14*k,a[1]-62*k,28*k,34*k);},46);
    objects.sort((a,b)=>b.d-a.d).forEach(o=>o.draw());
    const v=g.createRadialGradient(w/2,h/2,h*.27,w/2,h/2,w*.62);v.addColorStop(0,'#0000');v.addColorStop(1,'#000b');g.fillStyle=v;g.fillRect(0,0,w,h);
    g.strokeStyle='#dceee9aa';g.lineWidth=2;g.beginPath();for(const [a,b,c,d] of [[-10,0,-3,0],[3,0,10,0],[0,-10,0,-3],[0,3,0,10]]){g.moveTo(w/2+a,h/2+b);g.lineTo(w/2+c,h/2+d);}g.stroke();
    g.fillStyle='#081727de';g.fillRect(17,h-48,260,32);g.fillStyle='#d1e4e8';g.font='600 15px system-ui';g.fillText((p.room||'PASSAGE').toUpperCase()+' · 3D LITE',28,h-27);
  }
  function draw3DLite(current,p,cx,cy,w,h,radius){
    const m=current.map,s=current.state,g=ctx,k=(cinema.mode==='tactical'?1.08:1.55)/cinema.zoom,tilt=Math.max(.35,Math.min(.88,.68-cinema.pitch*.27)),rise=.87*k/1.08,skew=0;
    const sn=Math.sin(cinema.yaw),cs=Math.cos(cinema.yaw);
    const depthAt=(x,y)=>x*sn+y*cs;
    const ax=k*(cs+skew*sn),bx=k*(-sn+skew*cs),ay=k*tilt*sn,by=k*tilt*cs;
    const ox=w/2-cx*ax-cy*bx,oy=h*.56-cx*ay-cy*by;
    const P=(x,y,z=0)=>[ox+x*ax+y*bx,oy+x*ay+y*by-z*rise];
    const poly=(pts,color,stroke)=>{g.beginPath();pts.forEach((v,i)=>{const a=P(...v);i?g.lineTo(...a):g.moveTo(...a);});g.closePath();g.fillStyle=color;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=1.2;g.stroke();}};
    const inFrame=(x,y,pad=0)=>{const a=P(x,y);return Math.abs(a[0]-w/2)<w/2+pad*k&&Math.abs(a[1]-h*.56)<h/2+pad*k;};
    const visible=(x,y)=>!p.alive||distance(p,{x,y})<radius+35&&current.hasLOS(p,{x,y});
    g.fillStyle='#050b16';g.fillRect(0,0,w,h);
    g.save();g.setTransform(ax,ay,bx,by,ox,oy);g.drawImage(sceneLayer(current,false),0,0,m.width,m.height);g.save();if(p.alive)clipView(g,p,radius,current.getWalls(),m);g.drawImage(sceneLayer(current,true),0,0,m.width,m.height);g.restore();
    // Ground effects use the same projection, collision and visibility as 2D.
    if(s.escapePoint){const e=s.escapePoint;g.strokeStyle=s.escapeReady?'#70ffce':'#f4c26c';g.lineWidth=6;g.beginPath();g.arc(e.x,e.y,78,0,TAU);g.stroke();}
    for(const e of s.enemies||[])if(e.warning>0&&visible(e.x,e.y)){g.fillStyle='#ff486344';g.strokeStyle='#ff5366';g.lineWidth=5;g.beginPath();g.arc(e.x,e.y,240+((e.stage||1)-1)*32,0,TAU);g.fill();g.stroke();}paintKillEffects(g,current,p,radius);g.restore();
    const objects=[];
    const box3=(x,y,ww,hh,height,colors)=>{if(!inFrame(x+ww/2,y+hh/2,Math.max(ww,hh)+150))return;const frontY=cs>=0?y+hh:y,frontX=sn>=0?x+ww:x;
      objects.push({depth:depthAt(frontX,frontY),draw:()=>{poly([[x,frontY,0],[x+ww,frontY,0],[x+ww,frontY,height],[x,frontY,height]],colors[0],'#101926');poly([[frontX,y,0],[frontX,y+hh,0],[frontX,y+hh,height],[frontX,y,height]],colors[1],'#101926');poly([[x,y,height],[x+ww,y,height],[x+ww,y+hh,height],[x,y+hh,height]],colors[2],'#172635');}});};
    for(const [[ax,ay],[bx,by]] of m.boundarySegments){const x=(ax+bx)/2,y=(ay+by)/2;if(!inFrame(x,y,Math.hypot(bx-ax,by-ay)/2+100))continue;const ht=66;objects.push({depth:Math.max(depthAt(ax,ay),depthAt(bx,by)),draw:()=>{const near=distance(p,{x,y})<radius+100;g.globalAlpha=depthAt(x-p.x,y-p.y)>0&&distance(p,{x,y})<145?.35:1;poly([[ax,ay,0],[bx,by,0],[bx,by,ht],[ax,ay,ht]],near?(ay===by?'#344b60':'#25394d'):'#182637','#111c29');const dx=ay===by?0:9,dy=ay===by?9:0;poly([[ax,ay,ht],[bx,by,ht],[bx+dx,by+dy,ht],[ax+dx,ay+dy,ht]],near?'#9dbbc8':'#49616e','#243541');g.globalAlpha=1;}});}
    for(const b of m.props||[]){if(!b.solid)continue;if(b.kind==='shuttle'){
      const x=b.x+b.w/2,y=b.y+b.h/2;objects.push({depth:depthAt(x,y),draw:()=>{
        poly([[x-b.w*.14,y-b.h*.35,30],[x+b.w*.14,y-b.h*.35,30],[x+b.w*.47,y+b.h*.15,25],[x+b.w*.45,y+b.h*.3,22],[x+b.w*.16,y+b.h*.23,25],[x-b.w*.16,y+b.h*.23,25],[x-b.w*.45,y+b.h*.3,22],[x-b.w*.47,y+b.h*.15,25]],'#718d9e','#2a4050');
        poly([[x-b.w*.16,y+b.h*.32,36],[x-b.w*.18,y-b.h*.13,45],[x,y-b.h*.46,36],[x+b.w*.18,y-b.h*.13,45],[x+b.w*.16,y+b.h*.32,36]],'#aec1cb','#344b59');
        poly([[x-b.w*.15,y+b.h*.25,65],[x-b.w*.14,y-b.h*.16,82],[x,y-b.h*.41,49],[x+b.w*.14,y-b.h*.16,82],[x+b.w*.15,y+b.h*.25,65]],'#8eacbb','#496574');
        poly([[x-b.w*.10,y-b.h*.06,84],[x,y-b.h*.31,62],[x+b.w*.10,y-b.h*.06,84],[x+b.w*.07,y+b.h*.04,82],[x-b.w*.07,y+b.h*.04,82]],'#315d7e','#b8e4f0');
        for(const side of [-1,1])poly([[x+side*b.w*.19-12,y+b.h*.35,22],[x+side*b.w*.19+12,y+b.h*.35,22],[x+side*b.w*.19+12,y+b.h*.35,42],[x+side*b.w*.19-12,y+b.h*.35,42]],'#85eed9','#344a5d');
      }});
    }else box3(b.x,b.y,b.w,b.h,b.kind==='medicalBed'?38:65,['#233f50','#172a3c','#7195a0']);}
    for(const d of m.doors)if(s.sabotage?.closedDoors?.includes(d.id))box3(d.x,d.y,d.w,d.h,78,['#813c49','#522633','#ed7c79']);
    for(const t of m.tasks){if(!inFrame(t.x,t.y,100))continue;const done=p.completed?.includes(t.id);objects.push({depth:depthAt(t.x,t.y),draw:()=>{const a=P(t.x,t.y,34),b=P(t.x,t.y,0);g.strokeStyle=done?'#71c4a2':'#ffd87a';g.lineWidth=2;g.beginPath();g.moveTo(...b);g.lineTo(...a);g.stroke();g.fillStyle=done?'#6ad3a7':'#ffc96f';g.beginPath();g.arc(...a,4,0,TAU);g.fill();if(current.isLobby){g.font='700 16px system-ui';g.fillStyle='#b8fff3';g.textAlign='center';g.fillText(t.label,a[0],a[1]-18);}}});}
    const upright=(x,y,fn,depth=depthAt(x,y))=>{if(!inFrame(x,y,150))return;objects.push({depth,draw:()=>{const a=P(x,y,0);g.save();g.translate(a[0],a[1]);g.scale(k,k);fn();g.restore();}});};
    for(const q of s.players){if(q.hidden||q.escaped||!Number.isFinite(q.x)||!Number.isFinite(q.y)||(!q.alive&&q.id!==p.id)||q.id!==p.id&&!visible(q.x,q.y))continue;
      if(inFrame(q.x,q.y,150))objects.push({depth:depthAt(q.x,q.y),draw:()=>{const now=performance.now()/1000;if(q.pet&&q.pet!=='none'){const pet=P(q.x+(q.facing===-1?55:-55),q.y+15,10);g.save();g.translate(...pet);g.scale(k*1.2,k*1.2);StarshipShop.drawPet(g,q.pet,0,0,1,now,q.facing);g.restore();}drawMeshCrew(g,q,P,k,now,q.id===p.id);}});
    }
    for(const b of s.bodies||[])if(visible(b.x,b.y))upright(b.x,b.y,()=>drawBody(g,{...b,x:0,y:0}));
    for(const e of s.enemies||[])if(visible(e.x,e.y))upright(e.x,e.y,()=>drawAlien(g,{...e,x:0,y:0},performance.now()/1000));
    if(s.escapePoint){const e=s.escapePoint;box3(e.x-46,e.y-38,92,76,45,s.escapeReady?['#2b6d67','#204c51','#8adcc5']:['#765d3a','#473d30','#d7b46d']);upright(e.x,e.y,()=>{g.fillStyle=s.escapeReady?'#7affcf':'#ffcf73';g.font='bold 15px system-ui';g.textAlign='center';g.fillText('ESCAPE POD',0,-42);});}
    objects.sort((a,b)=>a.depth-b.depth);for(const o of objects)o.draw();
    g.fillStyle='#0b1724df';rect(g,19,h-54,182,34,8);g.fill();label(g,'3D LITE  /  T',30,h-32,14,'#a9e8df');
  }

  function toggleOverview(){if(!sim||modal)return;overview=!overview;if(overview)releaseCameraLock();lockUI();$("overviewButton").textContent=overview?"FOLLOW (N)":"MAP (N)";cameraX=cameraY=null;}
  function targetFor(current,p){if(current.isLobby)return null;const s=current.state;if(s.gameMode==='escape'&&s.escapeReady)return p.escaped?null:{...s.escapePoint,label:'Board escape pod'};if(combatMode(s))return null;const repair=current.map.repairs.find(t=>t.kind===s.sabotage?.kind);if(repair&&p.alive&&p.role==='Crewmate')return repair;if(p.role!=='Crewmate'||s.gameMode==='infection'||chaseMode(s)&&!p.alive)return null;return current.map.tasks.filter(t=>!p.completed?.includes(t.id)).sort((a,b)=>distance(p,a)-distance(p,b))[0];}
  function drawMini(current,p,target){const c=$("miniMap"),g=c.getContext('2d'),m=current.map,w=c.width,h=c.height,k=Math.min((w-12)/m.width,(h-12)/m.height),ox=(w-m.width*k)/2,oy=(h-m.height*k)/2;
    g.clearRect(0,0,w,h);g.fillStyle='#0a1524';g.fillRect(0,0,w,h);g.save();g.translate(ox,oy);g.scale(k,k);g.fillStyle='#385468';for(const r of m.floorRects)g.fillRect(r.x,r.y,r.w,r.h);for(const t of m.tasks){g.fillStyle=p.completed?.includes(t.id)?'#65baab':'#f4c96e';g.fillRect(t.x-22,t.y-22,44,44);}if(target){g.strokeStyle='#fff2af';g.lineWidth=12;g.beginPath();g.arc(target.x,target.y,70,0,TAU);g.stroke();}g.fillStyle='#ffffff';g.beginPath();g.arc(p.x,p.y,44,0,TAU);g.fill();g.restore();}
  function draw(dt=1/60) {
    const current=sim||preview,m=current.map,w=1600,h=900,p=current.state.players.find(p=>p.id===current.state.playerId);if(!p)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const full=!sim||overview;canvas.parentElement.classList.toggle("overview",full);if(full||!view3D)$('renderStatus').textContent=full?'DECK MAP':'2D VIEW';const z=full?Math.min(w/m.width,h/m.height):Math.min(1.05,w/1500,h/850);
    if(cameraMap!==m.id||!Number.isFinite(cameraX)||Math.hypot(cameraX-p.x,cameraY-p.y)>950){cameraX=p.x;cameraY=p.y;cameraMap=m.id;}
    const blend=1-Math.exp(-9*dt);cameraX+=(p.x-cameraX)*blend;cameraY+=(p.y-cameraY)*blend;
    const clampCenter=(v,size,span)=>size<=span?size/2:Math.max(span/2,Math.min(size-span/2,v));
    const cx=full?m.width/2:clampCenter(cameraX,m.width,w/z),cy=full?m.height/2:clampCenter(cameraY,m.height,h/z);
    const radius=sim?sim.visionRadius():580;
    if(sim&&view3D&&!full){draw3D(current,p,cameraX,cameraY,w,h,radius);}else{
    ctx.fillStyle='#030913';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w/2-cx*z,h/2-cy*z);ctx.scale(z,z);
    ctx.drawImage(sceneLayer(current,false),0,0,m.width,m.height);
    ctx.save();if(!((current.online||chaseMode(current.state))&&!p.alive))clipView(ctx,p,radius,current.getWalls(),m);ctx.drawImage(sceneLayer(current,true),0,0,m.width,m.height);visibleActors(ctx,current,p,radius);
    const glow=ctx.createRadialGradient(p.x,p.y,Math.max(10,radius*.2),p.x,p.y,radius);glow.addColorStop(0,'#06111e00');glow.addColorStop(.75,'#06111e05');glow.addColorStop(1,'#06111e88');ctx.fillStyle=glow;ctx.fillRect(0,0,m.width,m.height);ctx.restore();
    const target=sim?targetFor(current,p):null;
    if(sim&&full){ctx.strokeStyle='#ffffff';ctx.lineWidth=6/z;ctx.beginPath();ctx.arc(p.x,p.y,14/z,0,TAU);ctx.stroke();if(target){ctx.strokeStyle='#ffe091';ctx.lineWidth=3/z;ctx.beginPath();ctx.arc(target.x,target.y,12/z,0,TAU);ctx.stroke();}}
    ctx.restore();}
    const target=sim?targetFor(current,p):null;
    if(sim){miniClock+=dt;if(miniClock>.12){miniClock=0;drawMini(current,p,target);$("objectiveNav").textContent=target?target.room+' · '+target.label+' · '+Math.round(distance(p,target)/32)+' m':'';}
      if(target&&!full&&distance(p,target)>145){const dx=target.x-p.x,dz=target.y-p.y,rot=!!view3D,sn=rot?Math.sin(cinema.yaw):0,cs=rot?Math.cos(cinema.yaw):1;
      const localX=dx*cs-dz*sn,localZ=dx*sn+dz*cs,angle=Math.atan2(view3D?localZ*.68:localZ,localX);const x=w/2+Math.cos(angle)*Math.min(w*.38,h*.55),y=h/2+Math.sin(angle)*h*.36;ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle='#ffe394';ctx.strokeStyle='#132132';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(17,0);ctx.lineTo(-11,-10);ctx.lineTo(-5,0);ctx.lineTo(-11,10);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}}
    if(sim&&sim.state.sabotage?.kind==='reactor'){ctx.strokeStyle='rgba(255,110,125,'+(.2+.15*Math.sin(sim.state.time*5))+')';ctx.lineWidth=12;ctx.strokeRect(6,6,w-12,h-12);}
    if(modal==='cameras')drawCameras();
  }
  function drawCameras() {
    const jammed=sim.state.sabotage?.kind==="comms";
    for(const feed of cameraFeeds){const g=feed.ctx,c=feed.canvas,cam=feed.camera;
      fill(g,0,0,c.width,c.height,"#07131e");feed.status.textContent=jammed?"× NO SIGNAL":"● LIVE";feed.status.style.color=jammed?"#ffa2ad":"#9fe5d0";
      if(jammed){for(let y=0;y<c.height;y+=5){g.fillStyle=((Math.floor(y+sim.state.time*12)%13)<7)?"#152733":"#0c1c29";g.fillRect(0,y,c.width,2);}label(g,"SIGNAL LOST",c.width/2,c.height/2,21,"#e1a2ae","center");label(g,"RESTORE COMMUNICATIONS IN NAVIGATION",c.width/2,c.height/2+27,9,"#7897ab","center");continue;}
      const radius=cam.radius||260,worldWidth=radius*2,scale=c.width/worldWidth;
      g.save();g.translate(c.width/2-cam.x*scale,c.height/2-cam.y*scale);g.scale(scale,scale);g.drawImage(sceneLayer(sim,false),0,0,sim.map.width,sim.map.height);clipView(g,cam,radius,sim.getWalls(),sim.map);g.drawImage(sceneLayer(sim,true),0,0,sim.map.width,sim.map.height);visibleActors(g,sim,cam,radius,true);g.restore();
      g.fillStyle="#81e6d207";g.fillRect(0,0,c.width,c.height);g.fillStyle="#03101733";for(let y=0;y<c.height;y+=4)g.fillRect(0,y,c.width,1);
      g.font="10px monospace";g.fillStyle="#b2d8d1";g.fillText("REC  "+fmt(sim.state.time),14,c.height-12);
    }
  }
  function input() {
    const down=k=>keys.has(k)||touch.has(k);
    let x=+(down("d")||down("arrowright"))-(+(down("a")||down("arrowleft"))),y=+(down("s")||down("arrowdown"))-(+(down("w")||down("arrowup")));
    const length=Math.hypot(x,y);if(length>1){x/=length;y/=length;}
    if(view3D&&!overview){const sn=Math.sin(cinema.yaw),cs=Math.cos(cinema.yaw);[x,y]=[x*cs+y*sn,-x*sn+y*cs];}
    if(paused||modal||taskOpening||document.hidden){x=0;y=0;}
    return {x,y,blocked:!!modal||paused||taskOpening||document.hidden,sprint:down("shiftright")||down("sprint")||(!view3D||overview||cinema.mode==="tactical")&&down("shift")};
  }
  let renderElapsed=0,renderedFrames=0,perfElapsed=0;
  function frame(now) {
    if((lookingLocked()||lockRequested)&&!canLock()&&!expectedUnlock)releaseCameraLock(modal==='task'&&taskLockResume);
    lockUI();
    const wallDt=Math.max(0,(now-lastTime)/1000),dt=Math.min(.20,wallDt);lastTime=now;
    if(sim?.online){sim.step(Math.min(.1,dt),input());events();hudTime+=dt;if(hudTime>=.12){hudTime=0;updateHUD();updateMeeting();}accumulator=0;}
    else if(sim&&!paused&&!document.hidden){accumulator=Math.min(.23,accumulator+dt);let steps=0;const movement=input();while(accumulator>=1/60&&steps++<14){sim.step(1/60,movement);accumulator-=1/60;events();}hudTime+=dt;if(hudTime>=.12){hudTime=0;updateHUD();updateMeeting();}}
    else accumulator=0;
    updateAudio(dt);renderElapsed+=wallDt;perfElapsed+=wallDt;
    const interval=!sim||modal&&modal!=='cameras'?1/15:cinema.quality==='low'?1/30:cinema.quality==='medium'?1/45:1/60;
    if(renderElapsed>=interval-.003){draw(Math.min(.12,renderElapsed));renderedFrames++;renderElapsed=0;}
    if(perfElapsed>=1.3){$('fpsLabel').textContent=Math.round(renderedFrames/perfElapsed)+' FPS';renderedFrames=0;perfElapsed=0;}
    requestAnimationFrame(frame);
  }
  async function action(type) {
    if(type==="pause")return pause();
    if(!sim||modal||paused||taskOpening||sim.state.phase!=="play")return;
    if(sim.isLobby){if(type==="use")return hubUse();return;}
    if(type==="use")return use();if(type==="sabotage")return openSabotage();if(type==="cameras")return openCameras();
    const names={ability:"useAbility",kill:"kill",report:"report",vent:"useVent",meeting:"emergency"};if(names[type]){const current=sim,result=await command(names[type]);if(sim!==current)return;actionResult(result);events();updateHUD();}
  }
  document.addEventListener("keydown",e=>{
    const physical={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',KeyE:'e',KeyQ:'q',KeyF:'f',KeyR:'r',KeyB:'b',KeyC:'c',KeyV:'v',KeyM:'m',KeyN:'n',KeyT:'t',KeyY:'y',KeyH:'h',KeyP:'p'};
    const k=physical[e.code]||e.key.toLowerCase();
    if(e.target?.matches?.("input,textarea,select,[contenteditable=true]")&&!['f1','f2','f3','escape'].includes(k))return;
    if(sim&&['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)&&!modal){e.preventDefault();if(e.target?.matches?.('button'))e.target.blur();}
    if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(k))e.preventDefault();
    if(k==="escape"){
      if(lookingLocked()||lockRequested){e.preventDefault();releaseCameraLock();return;}
      if(performance.now()-lastUnlock<220)return;
      if(modal&&!['meeting','eject','end'].includes(modal))closeModal();else if(!modal)pause();return;
    }
    if(k==="p"&&!e.repeat){pause();return;}
    if(modal)return;
    if(sim&&["f1","f2","f3"].includes(k)){e.preventDefault();if(!e.repeat)selectCamera(({f1:"first",f2:"tactical",f3:"third"})[k]);return;}
    if(k==="shift"){
      if(e.code!=="ShiftRight"&&canLock()){e.preventDefault();if(!e.repeat)toggleCameraLock();return;}
      keys.add(e.code==="ShiftRight"?"shiftright":"shift");return;
    }
    if(k==="n"&&!e.repeat){toggleOverview();return;}
    if(k==="t"&&!e.repeat){toggle3D();return;}
    if(k==="y"&&!e.repeat){cycleCamera();return;}
    if(k==="h"&&!e.repeat){resetCamera();return;}
    keys.add(k);if(!e.repeat){const a={f:"ability",e:"use",q:"kill",r:"report",b:"sabotage",c:"cameras",v:"vent",m:"meeting"}[k];if(a)action(a);}
  });
  document.addEventListener("keydown",e=>{if(e.key.toLowerCase()==="p"&&!e.repeat&&!e.target.matches("input,textarea,select")){e.preventDefault();e.stopPropagation();pause();}},true);
  document.addEventListener("keyup",e=>{const physical={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d'};keys.delete(e.code==="ShiftRight"?"shiftright":physical[e.code]||e.key.toLowerCase());});
  window.addEventListener("blur",()=>{releaseCameraLock();keys.clear();touch.clear();if(sim?.online)sim.step(0,{x:0,y:0,blocked:true});});
  document.addEventListener("visibilitychange",()=>{if(document.hidden){releaseCameraLock();keys.clear();touch.clear();if(sim?.online)sim.step(0,{x:0,y:0,blocked:true});else if(sim&&sim.state.phase!=="end"&&!paused)pause();}});
  $("overviewButton").onclick=toggleOverview;$("view3DButton").onclick=toggle3D;
  $("classGuide").onclick=()=>{const body=openModal("classes","Special classes","RANDOM ROLE DRAW");el("p","dialog-subtitle","3–7 players: 1 Impostor · 8–11: 2 · 12–15: 3. Each player gets a random class. F activates a special ability; passive bonuses are always active.",body);const grid=el("div","class-guide",undefined,body);for(const [name,c] of Object.entries(StarshipCore.classes)){const card=el("div","",undefined,grid);el("b","",name+" · "+c.team,card);el("small","",c.description,card);}button("Back",()=>closeModal(),body,"primary");};
  $("startSolo").onclick=start;$("hostOnline").onclick=()=>beginNetwork("host","peer-online");$("showJoin").onclick=()=>showJoin("peer-online");$("hostLan").onclick=()=>beginNetwork("host","websocket-lan");$("joinLan").onclick=()=>showJoin("websocket-lan");$("joinBack").onclick=()=>home();
  $("gameMode").addEventListener("change",()=>rememberGameMode($("gameMode").value));
  $("lobbyGameMode").addEventListener("change",async()=>{const session=networkSession;if(!session?.isHost)return updateModeUI();$("lobbyGameMode").disabled=true;const id=$("lobbyGameMode").value;const result=await session.setGameMode(id);if(session!==networkSession)return;if(result.ok)rememberGameMode(id);else notify(result.message);updateModeUI();});
  $("playerCount").addEventListener("change",()=>{if(rememberPlayerCount($("playerCount").value))refreshPreview();});
  $("lobbyPlayerLimit").addEventListener("change",async()=>{const session=networkSession,n=Number($("lobbyPlayerLimit").value);if(!session?.isHost)return updatePlayerCount();$("lobbyPlayerLimit").disabled=true;const result=await session.setMaxPlayers(n);if(session!==networkSession)return;if(result.ok)rememberPlayerCount(n);else notify(result.message);updatePlayerCount();});
  $("joinPanel").addEventListener("submit",e=>{e.preventDefault();beginNetwork("join",joinTransport);});
  $("roomCode").addEventListener("input",()=>$("roomCode").value=$("roomCode").value.toUpperCase().replace(/[^A-Z0-9]/g,""));
  $("readyButton").onclick=()=>{const me=lobbyCache?.members?.find(m=>m.id===lobbyCache.localId||m.id===lobbyCache.selfId);networkSession?.setReady(!me?.ready);};
  $("launchOnline").onclick=async()=>{const result=await networkSession?.start();if(result?.ok===false)actionResult(result);};
  $("leaveLobby").onclick=()=>home();
  for(const id of ["openShop","shopButton","lobbyShop"])$(id).onclick=openShop;
  for(const id of ["changeMap","changeLobbyMap"])$(id).onclick=openMapPicker;
  $("playerColor").addEventListener("change",()=>{if(!sim)refreshPreview();});
  $("copyJoinAddress").onclick=async()=>{const field=$("joinAddress");if(!field.value)return;try{await navigator.clipboard.writeText(field.value);notify("Wi-Fi join address copied. Share it with friends on this Wi-Fi.");}catch(_){field.focus();field.select();notify("Address selected. Press Ctrl+C, or hold the selection and choose Copy.");}};
  $("copyRoom").onclick=async()=>{const code=lobbyCache?.code;if(!code)return;try{await navigator.clipboard.writeText(code);notify("Room code copied: "+code);}catch(_){const selection=getSelection(),range=document.createRange();range.selectNodeContents($("lobbyCode"));selection.removeAllRanges();selection.addRange(range);notify("Room code: "+code+". Press Ctrl+C to copy it.");}};
  window.addEventListener("beforeunload",()=>networkSession?.leave());$("pauseButton").onclick=pause;$("modalClose").onclick=()=>closeModal();
  $("soundButton").onclick=()=>{sound=!sound;$("soundButton").textContent=sound?"Sound on":"Sound off";if(sound)tone();else if(engineAudio)engineAudio.gain.gain.setTargetAtTime(0,audio.currentTime,.05);};
  for(const [id,a]of [["abilityButton","ability"],["useButton","use"],["killButton","kill"],["sabotageButton","sabotage"],["cameraButton","cameras"],["reportButton","report"],["ventButton","vent"]])$(id).onclick=()=>action(a);
  for(const b of document.querySelectorAll("[data-move]")){const key={up:"w",down:"s",left:"a",right:"d",sprint:"sprint"}[b.dataset.move];b.addEventListener("pointerdown",e=>{e.preventDefault();touch.add(key);b.setPointerCapture(e.pointerId);});for(const type of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(type,()=>touch.delete(key));}
  const carriedName=launchParams.get("pilot"),carriedSuit=launchParams.get("suit");
  if(carriedName)$("playerName").value=carriedName.replace(/[\u0000-\u001f\u007f]/g,"").slice(0,18);
  if(carriedSuit&&[...$("playerColor").options].some(option=>option.value===carriedSuit))$("playerColor").value=carriedSuit;
  $("enterHangar").onclick=enterHangar;$("openArmory").onclick=openArmory;$("openStory").onclick=openStory;
  StarshipShop.subscribe(updateShop);refreshPreview();checkWiFiServer();
  const requestedRoom=launchParams.get("room");if(requestedRoom&&/^[A-HJ-NP-Z2-9]{6}$/.test(requestedRoom.toUpperCase())){$("roomCode").value=requestedRoom.toUpperCase();showJoin(location.protocol==="file:"?"peer-online":"websocket-lan");}
  renderRoster();renderTasks();requestAnimationFrame(frame);
  // Useful for local development and automated verification. There is no network
  // telemetry. Online connections begin only after Host or Join is selected.
  window.Starship = Object.freeze({get simulation(){return sim;},start,action,get modal(){return modal;},get paused(){return paused;},get camera(){return {...cinema,locked:lookingLocked()&&canLock(),nativeLock:nativeLock(),taskLockPaused:taskLockResume,webgl:gpuAvailable};},get session(){return networkSession;},closeModal,notify,home});
})();





