



/* Starship Wi-Fi: same-origin WebSocket client. The local Node server owns
 * the simulation. No public signaling service or external script is used. */
(function (global) {
  "use strict";
  const PROTOCOL = 16, MIN_PLAYERS = 3, MAX_PLAYERS = 15;
  const COMMANDS = new Set(["kill", "report", "emergency", "vent", "sabotage", "openTask", "openRepair", "cancelTask", "completeTask", "repair", "vote", "chat", "cameras", "ability"]);
  const HATS = new Set(["none","beanie","sprout","crown","halo","captain","horns","cat","headphones","wizard","cowboy","antenna","icecrown","ninja","nebula_circlet","solar_crest","ice_helm","aurora_crown"]);
  const SKINS = new Set(["classic","engineer","medic","explorer","stealth","cosmic","royal","robot","frost","ember","forest","neon","gold","hazmat","pirate","arctic","dragon","void","nebula_ronin","solar_phoenix","glacial_titan","aurora_monarch","armor_vanguard","armor_ghost","armor_abyss","armor_ronin","armor_glacier","armor_eclipse"]);
  const ACCESSORIES=new Set(["none","jetpack","cape","wings","oxygenpack","drone","scarf","nebula_blades","solar_wings","ice_pack","aurora_cape"]);
  const PETS=new Set(["none","tiger","phoenix","fox","dragonling","orb","robot_scout","robot_rover","robot_spider"]);const cleanPet=value=>PETS.has(value)?value:"none";
  const ZERO_INPUT = Object.freeze({ x: 0, y: 0, blocked: true });
  const now = () => global.performance?.now?.() ?? Date.now();
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const isObject = value => !!value && typeof value === "object" && !Array.isArray(value);
  const fail = message => ({ ok: false, message });
  const copy = value => JSON.parse(JSON.stringify(value));
  const cleanName = value => String(value || "Pilot").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 18) || "Pilot";
  const normalizeCode = value => String(value || "").toUpperCase().replace(/[\s-]/g, "");
  const validMap = value => typeof value === "string" && Object.prototype.hasOwnProperty.call(global.StarshipCore.maps || { starship: global.StarshipCore.map }, value);
  function safeInput(value) {
    if (!isObject(value)) return { ...ZERO_INPUT };
    return { x: Number.isFinite(value.x) ? clamp(value.x, -1, 1) : 0, y: Number.isFinite(value.y) ? clamp(value.y, -1, 1) : 0, blocked: !!value.blocked, sprint: value.sprint === true };
  }
  function segmentBlocked(a, b, wall) {
    const [x, y, w, h] = wall; let lo = 0, hi = 1;
    for (const [p, delta, min, max] of [[a.x, b.x - a.x, x, x + w], [a.y, b.y - a.y, y, y + h]]) {
      if (Math.abs(delta) < 1e-9) { if (p < min || p > max) return false; continue; }
      let t = (min - p) / delta, u = (max - p) / delta;
      if (t > u) [t, u] = [u, t];
      lo = Math.max(lo, t); hi = Math.min(hi, u);
      if (lo > hi) return false;
    }
    return true;
  }
  function createAdapter(initialState, session, localId, isHost) {
    const map = global.StarshipCore.getMap(initialState.mapId), ranges = global.StarshipCore.ranges;
    let state = null, wallKey = "", walls = map.walls, lastPhase = null;
    const queue = [], targets = new Map();
    function getWalls() {
      const ids = state?.sabotage?.kind === "doors" ? state.sabotage.closedDoors || [] : [];
      const key = ids.join("|");
      if (key !== wallKey) { wallKey = key; const set = new Set(ids); walls = map.walls.concat(map.doors.filter(door => set.has(door.id)).map(door => [door.x, door.y, door.w, door.h])); }
      return walls;
    }
    const person = () => state?.players.find(player => player.id === localId);
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const hasLOS = (a, b) => !!a && !!b && Number.isFinite(a.x) && Number.isFinite(b.x) && !getWalls().some(wall => segmentBlocked(a, b, wall));
    const roomAt = p => map.rooms.find(room => p.x >= room.x && p.x <= room.x + room.w && p.y >= room.y && p.y <= room.y + room.h)?.name || "Passage";
    function visionRadius(p = person()) {
      if (!p?.alive) return Math.hypot(map.width,map.height);
      if(state.gameMode==="hide"||state.gameMode==="infection")return p.role==="Impostor"?380:720;
      return state.sabotage?.kind === "lights" ? (p.role === "Impostor" ? 650 : 180) : (p.role === "Impostor" ? 690 : 580) * (p.className === "Scout" ? 1.25 : 1);
    }
    function accept(snapshot, initial = false) {
      if (!isObject(snapshot) || !Array.isArray(snapshot.players) || snapshot.players.length > MAX_PLAYERS || snapshot.playerId !== localId || snapshot.mapId !== map.id) return false;
      const previous = new Map((state?.players || []).map(player => [player.id, player]));
      const next = copy(snapshot);
      const incomingEvents = Array.isArray(next.events) ? next.events : [];
      delete next.events;
      targets.clear();
      for (const p of next.players) {
        if (p.hidden || !Number.isFinite(p.x) || !Number.isFinite(p.y)) { p.hidden = true; p.x = null; p.y = null; continue; }
        targets.set(p.id, { x: p.x, y: p.y });
        const old = previous.get(p.id);
        if (!initial && old && !old.hidden && Number.isFinite(old.x) && lastPhase === "play" && next.phase === "play" && dist(old, p) < 180) { p.x = old.x; p.y = old.y; }
      }
      state = next;
      if (!incomingEvents.some(event => event.type === "meeting") && state.phase === "meeting" && lastPhase !== "meeting") incomingEvents.push({ type: "meeting" });
      if (!incomingEvents.some(event => event.type === "eject") && state.phase === "eject" && lastPhase !== "eject") incomingEvents.push({ type: "eject", ...state.ejection });
      if (!incomingEvents.some(event => event.type === "end") && state.phase === "end" && lastPhase !== "end") incomingEvents.push({ type: "end", result: state.result });
      queue.push(...incomingEvents);
      lastPhase = state.phase;
      getWalls();
      return true;
    }
    function nearestInteraction() {
      const p = person(); if (!p || state.phase !== "play") return null;
      const candidates = [];
      if(state.gameMode&&state.gameMode!=="classic"){
        if(!p.alive||p.escaped||p.role==="Impostor"||["infection","battle","zombie","boss"].includes(state.gameMode))return null;
        if(state.gameMode==="escape"&&state.escapeReady&&state.escapePoint&&dist(p,state.escapePoint)<=ranges.use&&hasLOS(p,state.escapePoint))return {...state.escapePoint,kind:"escape",label:"Board escape pod"};
        return map.tasks.filter(t=>!p.completed?.includes(t.id)&&dist(p,t)<=ranges.use&&hasLOS(p,t)).sort((a,b)=>dist(p,a)-dist(p,b)).map(t=>({...t,kind:"task"}))[0]||null;
      }
      if (p.alive) {
        const repair = map.repairs.find(terminal => terminal.kind === state.sabotage?.kind);
        if (repair) candidates.push({ ...repair, kind: "repair", id: repair.kind, type: repair.kind, priority: 0 });
        candidates.push({ ...map.security, kind: "security", priority: 1 }, { ...map.emergency, kind: "emergency", priority: 2 });
      }
      for (const terminal of map.tasks) if (!p.completed?.includes(terminal.id) || p.role === "Impostor") candidates.push({ ...terminal, kind: "task", priority: 3 });
      if (p.alive && p.role === "Impostor") for (const vent of map.vents) candidates.push({ ...vent, kind: "vent", label: "Travel through vent", priority: 4 });
      return candidates.filter(terminal => dist(p, terminal) <= (terminal.kind === "vent" ? ranges.vent : ranges.use) && (!p.alive || hasLOS(p, terminal))).sort((a, b) => a.priority - b.priority || dist(p, a) - dist(p, b))[0] || null;
    }
    function request(action, payload) { return session._request(action, payload); }
    function queued(action, payload) {
      request(action, payload).then(result => { if (result.message) queue.push({ type: "toast", message: result.message }); });
      return { ok: true, pending: true };
    }
    const adapter = {
      online: true, isHost, map, ranges,
      get state() { return state; }, get human() { return person(); },
      getWalls, hasLOS, roomAt, visionRadius, nearestInteraction,
      visible: (a, b, radius = visionRadius(a)) => !b.hidden && dist(a, b) <= radius && hasLOS(a, b),
      step(dt, input = ZERO_INPUT) {
        session._setInput(input);
        const blend = 1 - Math.exp(-19 * clamp(Number(dt) || 0, 0, .1));
        for (const p of state.players) { const target = targets.get(p.id); if (!target || p.hidden) continue; p.x += (target.x - p.x) * blend; p.y += (target.y - p.y) * blend; }
      },
      request,
      kill: () => queued("kill"), report: () => queued("report"), emergency: () => queued("emergency"), useVent: () => queued("vent"),
      sabotage: kind => queued("sabotage", { kind }),
      openTask: id => request("openTask", { id }), openRepair: kind => request("openRepair", { kind }),
      cancelTask: () => queued("cancelTask"), completeTask: id => queued("completeTask", { id }), repair: kind => queued("repair", { kind }),
      castVote: id => queued("vote", { id }), sendChat: text => queued("chat", { text }), setCamerasActive: active => queued("cameras", { active: !!active }),
      consumeEvents: () => queue.splice(0),
      _accept: accept,
      _notice: message => queue.push({ type: "toast", message }),
    };
    accept(initialState, true);
    return adapter;
  }

  function createSession(isHost, options = {}) {
    let socket = null, adapter = null, stopped = false;
    let code = isHost ? "" : normalizeCode(options.code), localId = null, phase = "lobby", status = "connecting", round = 0;
    let requestId = 0, inputSequence = 0, latestInput = { ...ZERO_INPUT }, inputUpdated = 0, lastMessage = now();
    let connectTimer = null, inputTimer = null, monitorTimer = null;
    const pending = new Map(), timers = new Set(), callbacks = {};
    for (const name of ["onLobby", "onStart", "onNotice", "onError", "onClosed"]) callbacks[name] = typeof options[name] === "function" ? options[name] : () => {};
    function callback(name, ...args) { try { callbacks[name](...args); } catch (error) { global.console?.error?.("Starship UI callback failed", error); } }
    function later(fn, ms) { const timer = setTimeout(() => { timers.delete(timer); if (!stopped) fn(); }, ms); timers.add(timer); return timer; }
    function cancel(timer) { if (timer) { clearTimeout(timer); timers.delete(timer); } }
    const requestedCapacity=Number.isInteger(options.maxPlayers)&&options.maxPlayers>=MIN_PLAYERS&&options.maxPlayers<=MAX_PLAYERS?options.maxPlayers:7;
    let latestLobby = { code, gameMode:global.StarshipCore.gameModeOf(options.gameMode),mapId: validMap(options.mapId) ? options.mapId : "starship", isHost, localId, selfId: localId, hostId: null, phase, status, members: [], players: [], minimum: MIN_PLAYERS, maximum: requestedCapacity, maxPlayers:requestedCapacity, canStart: false };
    function showLobby(lobby) {
      if (!isObject(lobby) || !Array.isArray(lobby.members)) return;
      latestLobby = lobby; code = lobby.code || code; status = lobby.status || status; phase = lobby.phase || phase;
      callback("onLobby", lobby);
    }
    function send(packet, volatile = false) {
      if (!socket || !global.WebSocket || socket.readyState !== global.WebSocket.OPEN) return false;
      if (socket.bufferedAmount > 2 * 1024 * 1024) { close("The Wi-Fi connection is overloaded. Rejoin the room."); return false; }
      if (volatile && socket.bufferedAmount > 64 * 1024) return false;
      try { socket.send(JSON.stringify(packet)); return true; } catch (_) { return false; }
    }
    function settlePending(message) {
      for (const item of pending.values()) { cancel(item.timer); item.resolve(fail(message)); }
      pending.clear();
    }
    function close(message = "You left the room.", userInitiated = false) {
      if (stopped) return;
      stopped = true; send({ kind: "leave" });
      clearInterval(inputTimer); clearInterval(monitorTimer);
      for (const timer of timers) clearTimeout(timer); timers.clear();
      settlePending(message);
      global.removeEventListener?.("pagehide", onPageHide);
      global.document?.removeEventListener?.("visibilitychange", onVisibility);
      try { socket?.close(1000); } catch (_) {}
      callback("onClosed", message, { userInitiated });
    }
    function fatal(message) { if (!stopped) { callback("onError", message); close(message); } }
    function onPageHide() { close("You left the room.", true); }
    function onVisibility() {
      if (!global.document?.hidden) return;
      latestInput = { ...ZERO_INPUT }; inputUpdated = now();
      if (adapter) send({ kind: "input", round, sequence: ++inputSequence, input: latestInput }, true);
    }
    function request(action, payload, control = false) {
      if (stopped || !localId || !control && !adapter) return Promise.resolve(fail("You are not connected to a mission."));
      if (!control && !COMMANDS.has(action)) return Promise.resolve(fail("Unknown game action."));
      const id = ++requestId;
      return new Promise(resolve => {
        const timer = later(() => { pending.delete(id); resolve(fail("The Wi-Fi server did not confirm the action. Keep the host's server window open and try again.")); }, 8000);
        pending.set(id, { timer, resolve });
        if (!send({ kind: "command", id, action, payload, round })) { cancel(timer); pending.delete(id); resolve(fail("The Wi-Fi server is disconnected.")); }
      });
    }
    function start() {
      if (!isHost || stopped) return fail("Only the host can launch the mission.");
      if (phase !== "lobby") return fail("A mission is already running.");
      if (!localId) return fail("The Wi-Fi server is still connecting.");
      if (latestLobby.members.length < MIN_PLAYERS) return fail("At least 3 players are required. Choose Solo to play with AI crew.");
      if (!latestLobby.canStart) return fail("Wait until everyone is ready.");
      request("start", null, true).then(result => { if (!result.ok && !stopped) callback("onNotice", result.message); });
      return { ok: true, pending: true };
    }
    function returnToLobby() {
      if (!isHost || stopped) return fail("Only the host can return the room to the lobby.");
      if (adapter?.state.phase !== "end") return fail("Wait until the round ends before returning to the lobby.");
      request("returnLobby", null, true).then(result => { if (!result.ok && !stopped) callback("onNotice", result.message); });
      return { ok: true, pending: true };
    }
    function setReady(ready) {
      if (stopped || phase !== "lobby" || !localId) return fail("Readiness is available in the lobby.");
      return send({ kind: "ready", ready: !!ready, mapId: latestLobby.mapId, gameMode:latestLobby.gameMode,maxPlayers:latestLobby.maxPlayers }) ? { ok: true } : fail("The Wi-Fi server is disconnected.");
    }
    function setCosmetics(cosmetics = {}) {
      if (stopped || phase !== "lobby" || !localId) return fail("Change your outfit in the lobby.");
      if (!isObject(cosmetics)) return fail("Choose an outfit from the market.");
      const packet = { kind: "equip" };
      if (Object.prototype.hasOwnProperty.call(cosmetics, "hat")) packet.hat = HATS.has(cosmetics.hat) ? cosmetics.hat : "none";
      if (Object.prototype.hasOwnProperty.call(cosmetics, "skin")) packet.skin = SKINS.has(cosmetics.skin) ? cosmetics.skin : "classic";
      if("pet" in cosmetics) packet.pet=cleanPet(cosmetics.pet);
      if("accessory" in cosmetics) packet.accessory=ACCESSORIES.has(cosmetics.accessory)?cosmetics.accessory:"none";
      return send(packet) ? { ok: true } : fail("The Wi-Fi server is disconnected.");
    }
    const setHat = hat => setCosmetics({ hat });
    function setMap(mapId) {
      if (!isHost || stopped) return fail("Only the room host can choose the map.");
      if (phase !== "lobby" || !localId) return fail("Choose the map in the room lobby.");
      if (!validMap(mapId)) return fail("That map is unavailable.");
      return request("setMap", { mapId }, true);
    }
    function setGameMode(gameMode){if(!isHost||phase!=="lobby")return Promise.resolve(fail("Only the host can change the game mode."));if(!global.StarshipCore.validGameMode(gameMode))return Promise.resolve(fail("Invalid game mode."));return request("setGameMode",{gameMode},true);}
    function setMaxPlayers(maxPlayers) {
      if (!isHost || stopped) return Promise.resolve(fail("Only the room host can choose the player limit."));
      if (phase !== "lobby" || !localId) return Promise.resolve(fail("Change the player limit in the room lobby."));
      if (!Number.isInteger(maxPlayers) || maxPlayers < MIN_PLAYERS || maxPlayers > MAX_PLAYERS) return Promise.resolve(fail("Choose a player limit from 3 to 15."));
      return request("setMaxPlayers", { maxPlayers }, true);
    }
    function setInput(input) { latestInput = safeInput(input); inputUpdated = now(); }
    function inputTick() {
      if (stopped || !adapter) return;
      if (now() - inputUpdated > 700 || global.document?.hidden) latestInput = { ...ZERO_INPUT };
      send({ kind: "input", round, sequence: ++inputSequence, input: latestInput }, true);
    }
    function handle(packet) {
      if (stopped || !isObject(packet) || typeof packet.kind !== "string") return;
      lastMessage = now();
      if (packet.kind === "welcome") {
        if (packet.protocol !== PROTOCOL || typeof packet.localId !== "string") return fatal("The game version changed. Reload the host's Wi-Fi address.");
        localId = packet.localId; status = "ready"; cancel(connectTimer); showLobby(packet.lobby); return;
      }
      if (packet.kind === "lobby") { showLobby(packet.lobby); return; }
      if (packet.kind === "return-lobby") { adapter = null; phase = "lobby"; latestInput = { ...ZERO_INPUT }; showLobby(packet.lobby); return; }
      if (packet.kind === "start" || packet.kind === "state") {
        if (!localId || !isObject(packet.state) || !Number.isSafeInteger(packet.round) || packet.round < round) return;
        if (packet.state.playerId !== localId || !Array.isArray(packet.state.players) || packet.state.players.length > MAX_PLAYERS) return;
        if (!validMap(packet.state.mapId)) return fatal("The host selected a map this page does not include. Reload the host's game address.");
        const newRound = packet.round !== round; round = packet.round;
        phase = packet.state.phase === "end" ? "end" : "play";
        if (!adapter || newRound) { adapter = createAdapter(packet.state, session, localId, isHost); callback("onStart", adapter); }
        else adapter._accept(packet.state);
        return;
      }
      if (packet.kind === "ack") {
        const item = pending.get(packet.id);
        if (item) { cancel(item.timer); pending.delete(packet.id); item.resolve(isObject(packet.result) ? packet.result : fail("Invalid action response.")); }
        return;
      }
      if (packet.kind === "notice") { callback("onNotice", String(packet.message || "")); return; }
      if (packet.kind === "closed") { close(String(packet.message || "The room closed.")); }
    }
    const session = {
      isHost, transport:"websocket-lan",
      get code() { return code; }, get localId() { return localId; }, get lobby() { return latestLobby; },
      get simulation() { return adapter; }, get closed() { return stopped; },
      start, setReady, setHat, setCosmetics, setMap, setGameMode,setMaxPlayers, returnToLobby,
      leave: () => close("You left the room.", true),
      _request: request, _setInput: setInput
    };
    // Let the caller retain session before any UI callbacks are delivered.
    later(() => {
      showLobby(latestLobby);
      if (!isHost && !/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return fatal("Enter the six-character room code shown on the host's screen.");
      if (!global.location?.host || !["http:", "https:"].includes(global.location.protocol)) return fatal("For Wi-Fi multiplayer, run START-WIFI.cmd on the host computer, then open its Wi-Fi address in each browser. Opening the HTML file directly supports Solo only.");
      if (typeof global.WebSocket !== "function") return fatal("This browser cannot connect to the game. Open the Wi-Fi address in Chrome, Edge, Firefox or Safari.");
      const scheme = global.location.protocol === "https:" ? "wss:" : "ws:";
      try { socket = new global.WebSocket(scheme + "//" + global.location.host + "/ws"); }
      catch (_) { return fatal("Could not open the Wi-Fi connection. Start the host's server and open its address again."); }
      connectTimer = later(() => fatal("The host's Wi-Fi server did not respond. Check that the server window is open and every device is on the same Wi-Fi."), 12000);
      socket.addEventListener("open", () => {
        lastMessage = now();
        send({ kind: "hello", protocol: PROTOCOL, mode: isHost ? "host" : "join", code, mapId: options.mapId || "starship", gameMode:global.StarshipCore.gameModeOf(options.gameMode),maxPlayers:requestedCapacity, name: cleanName(options.name), color: options.color, hat: options.hat || options.cosmetics?.hat || "none", skin: options.skin || options.cosmetics?.skin || "classic",accessory:options.accessory||"none",pet:cleanPet(options.pet) });
      });
      socket.addEventListener("message", event => {
        if (typeof event.data !== "string" || event.data.length > 200000) return;
        let packet; try { packet = JSON.parse(event.data); } catch (_) { return; }
        handle(packet);
      });
      socket.addEventListener("close", () => { if (!stopped) close("The Wi-Fi server disconnected. Keep the host's server window open, check your Wi-Fi, then create or join a new room."); });
      socket.addEventListener("error", () => { if (!stopped && !localId) fatal("Could not connect to the Wi-Fi server. Run START-WIFI.cmd on the host computer and open the address it shows."); });
      global.addEventListener?.("pagehide", onPageHide);
      global.document?.addEventListener?.("visibilitychange", onVisibility);
      inputTimer = setInterval(inputTick, 50);
      monitorTimer = setInterval(() => {
        if (stopped || socket?.readyState !== global.WebSocket.OPEN) return;
        send({ kind: "ping" });
        if (now() - lastMessage > 20000) close("The host stopped responding. Check the Wi-Fi connection and keep the host's server window open.");
      }, 3000);
    }, 0);
    return session;
  }

  global.StarshipOnline = Object.freeze({
    protocol: PROTOCOL,
    transport: "websocket-lan",
    createHost: options => createSession(true, options),
    join: options => createSession(false, options)
  });
})(typeof window !== "undefined" ? window : globalThis);





