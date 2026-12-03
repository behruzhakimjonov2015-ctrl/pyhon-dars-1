




/* Starship browser-to-browser rooms. PeerJS is bundled with the HTML.
 * A public PeerServer introduces peers; the host browser runs the simulation.
 * No gameplay server, account, microphone, or camera permission is required.
 */
(function (global) {
  "use strict";

  const PROTOCOL = 31;
  const ROOM_PREFIX = "starship-missions-v31-";
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const COLORS = ["#69e4d2", "#ed8094", "#f3b65e", "#55bfd5", "#a999ef", "#75c7a0", "#f08b62", "#97b4db", "#da404f", "#e9dfc4", "#4e83ff", "#8f5e41", "#c9eb58", "#434956", "#ce71db"];
  const COMMANDS = new Set(["kill", "report", "emergency", "vent", "sabotage", "openTask", "openRepair", "cancelTask", "completeTask", "repair", "vote", "chat", "cameras", "ability"]);
  const MIN_PLAYERS = 3, MAX_PLAYERS = 15;
  const HATS = new Set(["none","beanie","sprout","crown","halo","captain","horns","cat","headphones","wizard","cowboy","antenna","icecrown","ninja","nebula_circlet","solar_crest","ice_helm","aurora_crown"]);
  const SKINS = new Set(["classic","engineer","medic","explorer","stealth","cosmic","royal","robot","frost","ember","forest","neon","gold","hazmat","pirate","arctic","dragon","void","nebula_ronin","solar_phoenix","glacial_titan","aurora_monarch","armor_vanguard","armor_ghost","armor_abyss","armor_ronin","armor_glacier","armor_eclipse"]);
  const ACCESSORIES=new Set(["none","jetpack","cape","wings","oxygenpack","drone","scarf","nebula_blades","solar_wings","ice_pack","aurora_cape"]);
  const PETS=new Set(["none","tiger","phoenix","fox","dragonling","orb","robot_scout","robot_rover","robot_spider"]);const cleanPet=value=>PETS.has(value)?value:"none";
  const validMap = id => typeof id === "string" && Object.prototype.hasOwnProperty.call(global.StarshipCore.maps,id);
  const hatOf = id => HATS.has(id) ? id : "none";
  const skinOf = id => SKINS.has(id) ? id : "classic";
  const accessoryOf=id=>ACCESSORIES.has(id)?id:"none";
  const ZERO_INPUT = Object.freeze({ x: 0, y: 0, blocked: true });
  const now = () => global.performance?.now?.() ?? Date.now();
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const isObject = value => !!value && typeof value === "object" && !Array.isArray(value);
  const fail = message => ({ ok: false, message });
  const cleanName = value => String(value || "Pilot").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 18) || "Pilot";
  const normalizeCode = value => String(value || "").toUpperCase().replace(/[\s-]/g, "");

  function randomString(length) {
    const bytes = new Uint8Array(length);
    if (global.crypto?.getRandomValues) global.crypto.getRandomValues(bytes);
    else for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return Array.from(bytes, byte => ALPHABET[byte % ALPHABET.length]).join("");
  }
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  function safeInput(value) {
    if (!isObject(value)) return { ...ZERO_INPUT };
    return { x: Number.isFinite(value.x) ? clamp(value.x,-1,1) : 0, y: Number.isFinite(value.y) ? clamp(value.y,-1,1) : 0, blocked: !!value.blocked, sprint: value.sprint === true };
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
  function friendlyPeerError(error) {
    const type = error?.type || "";
    if (type === "peer-unavailable") return "That room could not be found. Check the code and ask the host to keep the room open.";
    if (type === "browser-incompatible") return "This browser cannot make a game connection. Open the downloaded file in a current Chrome, Edge, or Firefox browser.";
    if (type === "ssl-unavailable" || type === "server-error" || type === "network" || type === "socket-error" || type === "socket-closed") return "The room connection service could not be reached. Check your internet connection and try again.";
    if (type === "webrtc") return "The browsers could not connect. A firewall or network may be blocking the game connection; try another network.";
    if (type === "unavailable-id") return "That room code was already in use. Please create a new room.";
    return "The online connection failed. Check your internet connection and try again.";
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
    let peer = null, hostConnection = null, core = null, adapter = null, stopped = false;
    let code = isHost ? randomString(6) : normalizeCode(options.code), localId = isHost ? "host" : null;
    let phase = "lobby", status = "connecting", round = 0, requestId = 0, hostAttempts = 0;
    let gameMode=global.StarshipCore.gameModeOf(options.gameMode);
    let mapId = validMap(options.mapId) ? options.mapId : "starship";
    let capacity = Number.isInteger(options.maxPlayers) && options.maxPlayers>=3 && options.maxPlayers<=15 ? options.maxPlayers : 7;
    let latestInput = { ...ZERO_INPUT }, inputUpdated = 0, lastHostMessage = now(), lastHostTick = now(), tickAccumulator = 0, snapshotAccumulator = 0;
    let tickTimer = null, inputTimer = null, monitorTimer = null, connectTimer = null, retryTimer = null;
    const records = new Map(), members = new Map(), pending = new Map(), timers = new Set();
    const callbacks = {};
    for (const name of ["onLobby", "onStart", "onNotice", "onError", "onClosed"]) callbacks[name] = typeof options[name] === "function" ? options[name] : () => {};
    function callback(name, ...args) { try { callbacks[name](...args); } catch (error) { global.console?.error?.("Starship UI callback failed", error); } }
    function later(fn, ms) { const timer = setTimeout(() => { timers.delete(timer); if (!stopped) fn(); }, ms); timers.add(timer); return timer; }
    function cancel(timer) { if (timer) { clearTimeout(timer); timers.delete(timer); } }
    function uniqueName(name) {
      const base = cleanName(name); if (![...members.values()].some(member => member.name === base)) return base;
      let suffix = 2; while ([...members.values()].some(member => member.name === base.slice(0, 14) + " " + suffix)) suffix++;
      return base.slice(0, 14) + " " + suffix;
    }
    function availableColor(color) {
      const used = new Set([...members.values()].map(member => member.color));
      const chosen = String(color || "").toLowerCase();
      return COLORS.includes(chosen) && !used.has(chosen) ? chosen : COLORS.find(value => !used.has(value)) || COLORS[0];
    }
    if (isHost) members.set("host", { id: "host", name: cleanName(options.name), color: availableColor(options.color), hat:hatOf(options.hat), skin:skinOf(options.skin),accessory:accessoryOf(options.accessory),pet:cleanPet(options.pet), ready: true, isHost: true });

    function lobbyFor(id) {
      const list = [...members.values()].map(member => ({ ...member }));
      return { code, mapId, gameMode,maxPlayers:capacity, transport:"peer-online", isHost: id === "host", localId: id, selfId: id, hostId: "host", phase, status, members: list, players: list, minimum: MIN_PLAYERS, maximum: capacity, canStart: status === "ready" && phase === "lobby" && list.length >= MIN_PLAYERS && list.length <= capacity && list.every(member => member.ready) };
    }
    let latestLobby = lobbyFor(localId);
    function showLobby(lobby) { latestLobby = lobby; callback("onLobby", lobby); }
    function safeSend(connection, packet, volatile = false) {
      if (!connection?.open) return false;
      const buffered = connection.dataChannel?.bufferedAmount || 0;
      if (volatile && buffered > 128 * 1024) return false;
      if (buffered > 4 * 1024 * 1024) { connection.close(); return false; }
      try { connection.send(packet); return true; } catch (_) { return false; }
    }
    function broadcastLobby() {
      if (!isHost || stopped) return;
      showLobby(lobbyFor("host"));
      for (const record of records.values()) if (record.id) safeSend(record.connection, { kind: "lobby", protocol: PROTOCOL, lobby: lobbyFor(record.id) });
    }
    function notice(message) { callback("onNotice", message); }
    function settlePending(message) {
      for (const item of pending.values()) { cancel(item.timer); item.resolve(fail(message)); }
      pending.clear();
    }
    function close(message = "You left the room.", userInitiated = false) {
      if (stopped) return; stopped = true;
      clearInterval(tickTimer); clearInterval(inputTimer); clearInterval(monitorTimer);
      cancel(connectTimer); cancel(retryTimer); for (const timer of timers) clearTimeout(timer); timers.clear();
      settlePending(message);
      if (isHost) for (const record of records.values()) safeSend(record.connection, { kind: "closed", message: "The host closed the room. Create or join a new room to play again." });
      else safeSend(hostConnection, { kind: "leave" });
      global.removeEventListener?.("pagehide", onPageHide);
      for (const record of records.values()) { try { record.connection.close(); } catch (_) {} }
      records.clear();
      try { hostConnection?.close(); } catch (_) {}
      try { peer?.destroy(); } catch (_) {}
      callback("onClosed", message, { userInitiated });
    }
    function fatal(message) { if (stopped) return; callback("onError", message); close(message); }
    function onPageHide() { close(isHost ? "The host closed the room." : "You left the room.", true); }
    global.addEventListener?.("pagehide", onPageHide);

    function removeRecord(record, message) {
      if (!record || record.removed) return; record.removed = true;
      cancel(record.helloTimer); records.delete(record.connection.connectionId);
      if (record.id && members.has(record.id)) {
        const member = members.get(record.id); members.delete(record.id);
        if (core) core.removePlayer(record.id);
        notice(member.name + " left the room.");
        if (core) publish(); else broadcastLobby();
      }
      if (message) safeSend(record.connection, { kind: "closed", message });
      try { record.connection.close(); } catch (_) {}
    }
    function rejectConnection(connection, message) {
      const reject = () => { safeSend(connection, { kind: "closed", message }); later(() => connection.close(), 150); };
      if (connection.open) reject(); else connection.on("open", reject);
    }
    function packetOkay(packet, limit = 8192) {
      if (!isObject(packet) || typeof packet.kind !== "string") return false;
      try { return JSON.stringify(packet).length <= limit; } catch (_) { return false; }
    }
    function acceptConnection(connection) {
      if (stopped) { connection.close(); return; }
      if (phase !== "lobby") return rejectConnection(connection, "This mission has already started. Ask the host to return to the lobby after the round.");
      if (records.size >= capacity - 1) return rejectConnection(connection, "This room is full ("+capacity+" players maximum).");
      const metadata = connection.metadata;
      if (!isObject(metadata) || metadata.protocol !== PROTOCOL || metadata.game !== "starship") return rejectConnection(connection, "This file uses a different game version. Everyone should download the same current file.");
      const record = { connection, id: null, removed: false, lastInput: now(), lastHeard: now(), rateAt: now(), rateCount: 0, commandAt: now(), commandCount: 0, acks: new Map(), lastInputSequence: -1 };
      records.set(connection.connectionId, record);
      record.helloTimer = later(() => removeRecord(record, "The room handshake timed out. Try joining again."), 12000);
      connection.on("data", packet => handleHostPacket(record, packet));
      connection.on("close", () => removeRecord(record));
      connection.on("error", () => removeRecord(record));
    }
    function handleHostPacket(record, packet) {
      if (stopped || record.removed || !packetOkay(packet)) return;
      const time = now(); record.lastHeard = time;
      if (time - record.rateAt > 1000) { record.rateAt = time; record.rateCount = 0; }
      if (++record.rateCount > 90) return;
      if (packet.kind === "hello") {
        if (record.id) return;
        if (packet.protocol !== PROTOCOL || phase !== "lobby" || members.size >= capacity) return removeRecord(record, "The lobby is no longer available.");
        cancel(record.helloTimer);
        const id = "p-" + randomString(10); record.id = id;
        members.set(id, { id, name: uniqueName(packet.name), color: availableColor(packet.color), hat:hatOf(packet.hat), skin:skinOf(packet.skin),accessory:accessoryOf(packet.accessory),pet:cleanPet(packet.pet), ready: false, isHost: false });
        safeSend(record.connection, { kind: "welcome", protocol: PROTOCOL, localId: id, lobby: lobbyFor(id) });
        broadcastLobby(); return;
      }
      if (!record.id) return;
      if (packet.kind === "ping") { safeSend(record.connection, { kind: "pong", echo: packet.at }); return; }
      if (packet.kind === "leave") { removeRecord(record); return; }
      if (packet.kind === "equip" && phase === "lobby") {
        const member=members.get(record.id); if(!member)return;
        if(Object.prototype.hasOwnProperty.call(packet,"hat"))member.hat=hatOf(packet.hat);
        if(Object.prototype.hasOwnProperty.call(packet,"skin"))member.skin=skinOf(packet.skin);if("accessory" in packet)member.accessory=accessoryOf(packet.accessory);if("pet" in packet)member.pet=cleanPet(packet.pet);
        broadcastLobby();return;
      }
      if (packet.kind === "ready" && phase === "lobby") { if(packet.gameMode!==gameMode||packet.mapId!==mapId||packet.maxPlayers!==capacity){broadcastLobby();return;}members.get(record.id).ready = !!packet.ready; broadcastLobby(); return; }
      if (packet.kind === "input" && core && phase !== "lobby") {
        const sequence = Number(packet.sequence);
        if (!Number.isSafeInteger(sequence) || sequence <= record.lastInputSequence) return;
        record.lastInputSequence = sequence; record.lastInput = time;
        core.setInput(record.id, safeInput(packet.input)); return;
      }
      if (packet.kind === "command" && core && phase !== "lobby") {
        const id = Number(packet.id);
        if (!Number.isSafeInteger(id) || id < 1 || !COMMANDS.has(packet.action) || packet.round !== round) return;
        if (record.acks.has(id)) { safeSend(record.connection, { kind: "ack", id, result: record.acks.get(id) }); return; }
        if (time - record.commandAt > 1000) { record.commandAt = time; record.commandCount = 0; }
        let result;
        if (++record.commandCount > 12) result = fail("Please wait a moment before sending another action.");
        else { try { result = core.dispatch(record.id, packet.action, packet.payload); } catch (_) { result = fail("That action could not be completed."); } }
        if (!isObject(result)) result = fail("That action could not be completed.");
        record.acks.set(id, result); if (record.acks.size > 64) record.acks.delete(record.acks.keys().next().value);
        safeSend(record.connection, { kind: "ack", id, result }); publish();
      }
    }
    function snapshotFor(id){
      const snapshot=core.snapshotFor(id);
      const decorate=p=>{const member=members.get(p.playerId||p.id);return {...p,hat:member?.hat||"none",skin:member?.skin||"classic",accessory:member?.accessory||"none",pet:cleanPet(member?.pet)};};
      snapshot.players=snapshot.players.map(decorate);snapshot.roster=snapshot.roster.map(decorate);snapshot.bodies=snapshot.bodies.map(decorate);
      if(snapshot.meeting)snapshot.meeting.players=snapshot.meeting.players.map(decorate);
      return snapshot;
    }
    function publish(initial = false) {
      if (!core || stopped) return;
      phase = core.state.phase === "end" ? "end" : "play";
      const own = snapshotFor("host");
      if (!adapter) { adapter = createAdapter(own, session, "host", true); callback("onStart", adapter); }
      else adapter._accept(own);
      for (const record of records.values()) {
        if (!record.id || !record.connection.open) continue;
        // Do not drain per-player events while a peer is backpressured.
        if ((record.connection.dataChannel?.bufferedAmount || 0) > 128 * 1024) continue;
        const snapshot = snapshotFor(record.id);
        safeSend(record.connection, { kind: initial ? "start" : "state", round, state: snapshot }, !initial);
      }
    }
    function hostTick() {
      if (stopped || !core) return;
      const time = now(), elapsed = clamp((time - lastHostTick) / 1000, 0, .25); lastHostTick = time;
      if (time - inputUpdated > 750) latestInput = { ...ZERO_INPUT };
      core.setInput("host", latestInput);
      for (const record of records.values()) if (record.id && time - record.lastInput > 750) core.setInput(record.id, ZERO_INPUT);
      tickAccumulator += elapsed;
      let steps = 0;
      while (tickAccumulator >= 1 / 30 && steps++ < 8) { core.step(1 / 30); tickAccumulator -= 1 / 30; }
      snapshotAccumulator += elapsed;
      if (snapshotAccumulator >= 1 / 15) { snapshotAccumulator %= 1 / 15; publish(); }
    }
    function start() {
      if (!isHost || stopped) return fail("Only the host can launch the mission.");
      if (phase !== "lobby" || status!=="ready") return fail("Wait for the lobby to connect.");
      if (members.size < MIN_PLAYERS) return fail("At least 3 players are required.");
      if ([...members.values()].some(member => !member.ready)) return fail("Wait until everyone is ready.");
      try { core = global.StarshipCore.create({ mode: "online", mapId,gameMode,members: [...members.values()].map(({ id, name, color }) => ({ id, name, color })), localPlayerId: "host" }); }
      catch (error) { global.console?.error?.(error); return fail("The mission could not start. Reopen the room and try again."); }
      phase = "play"; round++; lastHostTick = now(); tickAccumulator = snapshotAccumulator = 0;
      latestInput = { ...ZERO_INPUT }; inputUpdated = now();
      broadcastLobby(); publish(true);
      if (!tickTimer) tickTimer = setInterval(hostTick, 1000 / 30);
      return { ok: true };
    }
    function returnToLobby() {
      if (!isHost || stopped) return fail("Only the host can return the room to its lobby.");
      if (!core || core.state.phase !== "end") return fail("Wait until the round ends before returning to the lobby.");
      clearInterval(tickTimer); tickTimer = null; core = null; adapter = null; phase = "lobby";
      latestInput = { ...ZERO_INPUT }; settlePending("The round has ended.");
      for (const member of members.values()) member.ready = member.isHost;
      for (const record of records.values()) { record.acks.clear(); safeSend(record.connection, { kind: "return-lobby", lobby: lobbyFor(record.id) }); }
      broadcastLobby(); return { ok: true };
    }
    function setReady(ready) {
      if (stopped || phase !== "lobby" || !localId) return fail("Readiness is available in the lobby.");
      if (isHost) { members.get("host").ready = true; broadcastLobby(); }
      else if (!safeSend(hostConnection, { kind: "ready", ready: !!ready,gameMode:latestLobby.gameMode,mapId:latestLobby.mapId,maxPlayers:latestLobby.maxPlayers })) return fail("The host is not connected.");
      return { ok: true };
    }
    function setMap(id){
      if(!isHost||stopped||phase!=="lobby")return fail("Only the host can select a map in the lobby.");
      if(!validMap(id))return fail("Unknown map.");
      if(id!==mapId){mapId=id;for(const member of members.values())member.ready=member.isHost;broadcastLobby();}
      return {ok:true};
    }
    function setGameMode(id){if(!isHost||stopped||phase!=="lobby")return fail("Only the host can change the game mode.");if(!global.StarshipCore.validGameMode(id))return fail("Invalid game mode.");if(id!==gameMode){gameMode=id;for(const member of members.values())member.ready=member.isHost;broadcastLobby();}return {ok:true};}
    function setMaxPlayers(n){
      if(!isHost||stopped||phase!=="lobby")return fail("Only the host can set the lobby size.");
      if(!Number.isInteger(n)||n<3||n>15||n<records.size+1)return fail("Choose a limit from 3 to 15, no smaller than the connected crew.");
      if(n!==capacity){capacity=n;for(const member of members.values())member.ready=member.isHost;broadcastLobby();}return {ok:true};
    }
    function setCosmetics(cosmetics){
      if(stopped||phase!=="lobby"||!localId||!isObject(cosmetics))return fail("Change cosmetics in the lobby.");
      const data={kind:"equip"};if("hat" in cosmetics)data.hat=hatOf(cosmetics.hat);if("skin" in cosmetics)data.skin=skinOf(cosmetics.skin);if("accessory" in cosmetics)data.accessory=accessoryOf(cosmetics.accessory);if("pet" in cosmetics)data.pet=cleanPet(cosmetics.pet);
      if(isHost){const m=members.get("host");if("hat" in data)m.hat=data.hat;if("skin" in data)m.skin=data.skin;if("accessory" in data)m.accessory=data.accessory;if("pet" in data)m.pet=data.pet;broadcastLobby();return {ok:true};}
      return safeSend(hostConnection,data)?{ok:true}:fail("Host disconnected.");
    }
    function request(action, payload) {
      if (stopped || !adapter) return Promise.resolve(fail("You are not connected to a mission."));
      if (!COMMANDS.has(action)) return Promise.resolve(fail("Unknown game action."));
      if (isHost) {
        let result; try { result = core.dispatch("host", action, payload); } catch (_) { result = fail("That action could not be completed."); }
        publish(); return Promise.resolve(result);
      }
      if (!hostConnection?.open) return Promise.resolve(fail("The host is disconnected."));
      const id = ++requestId;
      return new Promise(resolve => {
        const timer = later(() => { pending.delete(id); resolve(fail("The host did not confirm the action. Try again when the connection recovers.")); }, 8000);
        pending.set(id, { resolve, timer });
        if (!safeSend(hostConnection, { kind: "command", id, action, payload, round })) { cancel(timer); pending.delete(id); resolve(fail("The action could not be sent. Check your connection.")); }
      });
    }
    let inputSequence = 0;
    function setInput(input) { latestInput = safeInput(input); inputUpdated = now(); }
    function guestInputTick() {
      if (stopped || !adapter || !hostConnection?.open) return;
      if (now() - inputUpdated > 750 || global.document?.hidden) latestInput = { ...ZERO_INPUT };
      safeSend(hostConnection, { kind: "input", sequence: ++inputSequence, input: latestInput }, true);
    }
    function handleGuestPacket(packet) {
      if (stopped || !packetOkay(packet, 180000)) return;
      lastHostMessage = now();
      if (packet.kind === "welcome") {
        if (packet.protocol !== PROTOCOL || typeof packet.localId !== "string") return fatal("The host has a different game version. Download the same file and try again.");
        localId = packet.localId; status = "ready"; cancel(connectTimer); phase = "lobby"; showLobby(packet.lobby); return;
      }
      if (packet.kind === "lobby" && isObject(packet.lobby)) { phase = packet.lobby.phase; showLobby(packet.lobby); return; }
      if (packet.kind === "return-lobby") { adapter = null; phase = "lobby"; latestInput = { ...ZERO_INPUT }; settlePending("The round ended."); showLobby(packet.lobby); return; }
      if (packet.kind === "start" || packet.kind === "state") {
        if (!localId || !isObject(packet.state) || packet.state.playerId!==localId || !validMap(packet.state.mapId) || !Number.isSafeInteger(packet.round) || packet.round<round) return;
        const newRound=round!==packet.round;round = packet.round; phase = packet.state.phase === "end" ? "end" : "play";
        if (!adapter||newRound) { adapter = createAdapter(packet.state, session, localId, false); callback("onStart", adapter); }
        else adapter._accept(packet.state);
        return;
      }
      if (packet.kind === "ack") { const item = pending.get(packet.id); if (item) { cancel(item.timer); pending.delete(packet.id); item.resolve(isObject(packet.result) ? packet.result : fail("Invalid action response.")); } return; }
      if (packet.kind === "closed") { close(String(packet.message || "The room closed.")); return; }
    }
    function connectToHost() {
      if (stopped) return;
      hostConnection = peer.connect(ROOM_PREFIX + code, { reliable: true, serialization: "binary", metadata: { game: "starship", protocol: PROTOCOL } });
      if(!hostConnection)return fatal("Could not open the peer connection.");
      hostConnection.on("open", () => {
        lastHostMessage = now();
        safeSend(hostConnection, { kind: "hello", protocol: PROTOCOL, name: cleanName(options.name), color: options.color, hat:hatOf(options.hat),skin:skinOf(options.skin),accessory:accessoryOf(options.accessory),pet:cleanPet(options.pet) });
      });
      hostConnection.on("data", handleGuestPacket);
      hostConnection.on("close", () => { if (!stopped) close("The host connection ended. The host must keep the game open; create or join a new room to continue."); });
      hostConnection.on("error", error => { if (!stopped) fatal(friendlyPeerError(error)); });
    }
    function peerOptions() {
      const base = { debug: 0, secure: true };
      // A local fixture or a developer's own PeerServer may override discovery.
      // Production uses PeerJS's documented cloud and STUN/TURN defaults.
      const custom = global.__STARSHIP_PEER_OPTIONS__;
      return isObject(custom) ? { ...base, ...custom } : base;
    }
    function bootPeer() {
      if (stopped) return;
      if (typeof global.Peer !== "function") return fatal("The bundled connection library is missing. Download the complete HTML game again.");
      if (!global.RTCPeerConnection) return fatal("This browser does not support online games. Try Chrome, Edge, or Firefox.");
      const thisPeer = isHost ? new global.Peer(ROOM_PREFIX + code, peerOptions()) : new global.Peer(peerOptions());
      peer = thisPeer;
      thisPeer.on("open", () => {
        if (stopped || peer !== thisPeer) return;
        status = "ready"; cancel(connectTimer);
        if (isHost) { broadcastLobby(); }
        else if (!hostConnection?.open || !localId) { connectToHost(); connectTimer = later(() => fatal("The browsers could not finish connecting. Check the room code, keep the host open, and try another network if necessary."), 22000); }
        else { latestLobby = { ...latestLobby, status: "ready" }; if (phase === "lobby") showLobby(latestLobby); }
      });
      thisPeer.on("connection", connection => { if (isHost) acceptConnection(connection); else rejectConnection(connection, "Join the room host instead."); });
      thisPeer.on("error", error => {
        if (stopped || peer !== thisPeer) return;
        if (isHost && error.type === "unavailable-id" && ++hostAttempts < 4 && !core && members.size === 1) {
          peer = null;
          try { thisPeer.destroy(); } catch (_) {}
          code = randomString(6); bootPeer(); return;
        }
        // Signalling can drop after WebRTC connects. Established games continue.
        if ((adapter || isHost && members.size > 1) && ["network", "socket-error", "socket-closed", "server-error"].includes(error.type)) {
          notice("Room discovery is reconnecting. Existing players can keep playing."); return;
        }
        fatal(friendlyPeerError(error));
      });
      thisPeer.on("disconnected", () => {
        if (stopped || peer !== thisPeer) return;
        status = "reconnecting";
        if (isHost) broadcastLobby();
        notice("Room discovery disconnected. Reconnecting; existing game connections stay open.");
        cancel(retryTimer);
        retryTimer = later(() => { try { if (!thisPeer.destroyed && thisPeer.disconnected) thisPeer.reconnect(); } catch (_) {} }, 1500);
      });
      thisPeer.on("close", () => { if (!stopped && peer === thisPeer) close("The online room connection closed. Create or join a room again."); });
    }
    const session = {
      isHost, transport:"peer-online",
      get code() { return code; }, get localId() { return localId; }, get lobby() { return latestLobby; },
      get simulation() { return adapter; }, get closed() { return stopped; },
      start, setReady, setMap, setGameMode,setMaxPlayers, setCosmetics, setHat:hat=>setCosmetics({hat}), returnToLobby,
      leave: () => close("You left the room.", true),
      _request: request, _setInput: setInput,
    };

    // Schedule setup so callers can retain the returned session before callbacks.
    later(() => {
      showLobby(lobbyFor(localId));
      if (!isHost && !/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return fatal("Enter the six-letter room code shown on the host's screen.");
      connectTimer = later(() => fatal("The online connection service did not respond. Check your internet connection and try again."), 22000);
      try { bootPeer(); } catch (_) { fatal("The browser could not start an online connection. Try opening the downloaded file in Chrome or Edge."); }
      inputTimer = setInterval(guestInputTick, 50);
      monitorTimer = setInterval(() => {
        if (stopped) return;
        if (!isHost && hostConnection?.open) {
          safeSend(hostConnection, { kind: "ping", at: now() });
          if (now() - lastHostMessage > 20000) close("The host stopped responding. Keep the host's browser open and connected, then start a new room.");
        }
        if (isHost) for (const record of records.values()) if (record.id && now() - record.lastHeard > 22000) removeRecord(record, "Your connection timed out. Join the host again after this round.");
      }, 2000);
    }, 0);
    return session;
  }

  global.StarshipPeerOnline = Object.freeze({
    protocol: PROTOCOL,
    createHost: options => createSession(true, options),
    join: options => createSession(false, options),
  });
})(typeof window !== "undefined" ? window : globalThis);





