



/* Starship cosmetic shop. No network requests, payments, or gameplay advantages. */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'starship-shop-v1';
  const MAX_COINS = 999999;
  const catalog = Object.freeze([
    { id: 'none', name: 'No Hat', price: 0, color: '#8da5b7', description: 'A clear head for the mission.' },
    { id: 'beanie', name: 'Dockside Beanie', price: 60, color: '#ee8da8', description: 'Warm head. Cool alibi.' },
    { id: 'sprout', name: 'Little Sprout', price: 90, color: '#92df89', description: 'A little life in deep space.' },
    { id: 'crown', name: 'Orbit Crown', price: 180, color: '#f6c875', description: 'Royalty, until the next vote.' },
    { id: 'halo', name: 'Ion Halo', price: 240, color: '#69e4d2', description: 'An innocent-looking orbit.' },
    { id: 'captain', name: 'Captain Cap', price: 300, color: '#c8d7f0', description: 'Authority sold separately.' },
    {"id":"horns","name":"Demon Horns","price":120,"color":"#f16b72","description":"Two fiery curved horns."},
    {"id":"cat","name":"Space Cat Ears","price":90,"color":"#edaccb","description":"Pointed ears with pink lining."},
    {"id":"headphones","name":"Pilot Headset","price":110,"color":"#65d1e5","description":"Padded headphones with a microphone."},
    {"id":"wizard","name":"Star Wizard Hat","price":200,"color":"#8b7bdd","description":"A violet hat covered in stars."},
    {"id":"cowboy","name":"Cosmic Cowboy","price":160,"color":"#c99464","description":"Wide-brimmed leather hat."},
    {"id":"antenna","name":"Radio Antenna","price":85,"color":"#a7e6a8","description":"A little signal dish and aerial."},
    {"id":"icecrown","name":"Crystal Crown","price":300,"color":"#91dffb","description":"Frozen crystal spikes."},
    {"id":"ninja","name":"Ninja Headband","price":140,"color":"#f76c75","description":"Red headband and flowing ribbons."}
,
    {"id":"nebula_circlet","name":"Star Ronin Crown","price":190,"color":"#b88bff","description":"Matching legendary headwear."},
    {"id":"solar_crest","name":"Solar Crest","price":170,"color":"#ff9b44","description":"Matching legendary headwear."},
    {"id":"ice_helm","name":"Glacier Helm","price":180,"color":"#83eaff","description":"Matching legendary headwear."},
    {"id":"aurora_crown","name":"Aurora Crown","price":200,"color":"#8cffc5","description":"Matching legendary headwear."}
  ].map(item => Object.freeze(item)));
  const skinCatalog = Object.freeze([
    { id: 'classic', name: 'Classic Pilot', price: 0, color: '#69e4d2', description: 'Your original color. Ready for any mission.' },
    { id: 'engineer', name: 'Dock Engineer', price: 80, color: '#efa460', description: 'Orange workwear, utility straps, and safety stripes.' },
    { id: 'medic', name: 'Field Medic', price: 100, color: '#bcf0df', description: 'A white coat with mint trim and a pulse badge.' },
    { id: 'explorer', name: 'Moon Explorer', price: 120, color: '#c3bd8d', description: 'A rugged expedition vest with pockets for secrets.' },
    { id: 'stealth', name: 'Night Operative', price: 180, color: '#8da3bc', description: 'Graphite armor with luminous signal strips.' },
    { id: 'cosmic', name: 'Cosmic Voyager', price: 220, color: '#b9a0f3', description: 'A violet starfield suit with an orbital crest.' },
    { id: 'royal', name: 'Royal Envoy', price: 260, color: '#f6c875', description: 'Midnight formalwear with polished golden lapels.' },
    { id: 'robot', name: 'Chrome Android', price: 300, color: '#c7dceb', description: 'Silver panels, bright circuitry, and mechanical detail.' },
    {"id":"frost","name":"Frost Sentinel","price":140,"color":"#92dafa","description":"Ice-blue armor, crystalline plating."},
    {"id":"ember","name":"Ember Guardian","price":180,"color":"#ff784a","description":"Obsidian armor with molten seams."},
    {"id":"forest","name":"Jungle Ranger","price":110,"color":"#79bb75","description":"Green camouflage and a utility belt."},
    {"id":"neon","name":"Neon Phantom","price":240,"color":"#ed79ff","description":"Black suit with vivid neon circuits."},
    {"id":"gold","name":"Golden Legend","price":550,"color":"#e9bf51","description":"Brushed gold armor and a star badge."},
    {"id":"hazmat","name":"Hazmat Specialist","price":150,"color":"#e4d74e","description":"Yellow containment suit and warning stripes."},
    {"id":"pirate","name":"Space Corsair","price":200,"color":"#ac5654","description":"Crimson coat, buckles and silver trim."},
    {"id":"arctic","name":"Arctic Commando","price":260,"color":"#e1f0fb","description":"White winter armor and blue panels."},
    {"id":"dragon","name":"Dragon Knight","price":400,"color":"#8fdf9f","description":"Emerald scales and bronze chest plate."},
    {"id":"void","name":"Void Emperor","price":650,"color":"#b6a2ff","description":"Dark violet armor and a glowing core."}
,
    {"id":"nebula_ronin","name":"Nebula Ronin","price":480,"color":"#b88bff","description":"Animated legendary suit."},
    {"id":"solar_phoenix","name":"Solar Phoenix","price":420,"color":"#ff9b44","description":"Animated legendary suit."},
    {"id":"glacial_titan","name":"Glacial Titan","price":460,"color":"#83eaff","description":"Animated legendary suit."},
    {"id":"aurora_monarch","name":"Aurora Monarch","price":520,"color":"#8cffc5","description":"Animated legendary suit."}
,
    {"id":"armor_vanguard","name":"Iron Vanguard","price":150,"color":"#b94935","description":"Heavy assault plating, reinforced shoulders and amber tactical visor.","armor3d":true,"rarity":"RARE","style":"vanguard","dark":"#242b32","metal":"#b4a18c","light":"#ffc35b","visor":"#6c4a27"},
    {"id":"armor_ghost","name":"Ghost Recon","price":260,"color":"#43536b","description":"Stealth shell, angular night-vision helmet and compact sensor pack.","armor3d":true,"rarity":"EPIC","style":"ghost","dark":"#171d29","metal":"#8898af","light":"#77ffd1","visor":"#183e39"},
    {"id":"armor_abyss","name":"Abyss Diver","price":320,"color":"#276c78","description":"Deep-space diver with brass pressure rings and twin oxygen cylinders.","armor3d":true,"rarity":"EPIC","style":"abyss","dark":"#172f38","metal":"#c4a571","light":"#80ebff","visor":"#294b60"},
    {"id":"armor_ronin","name":"Cyber Ronin","price":450,"color":"#5d3b8d","description":"Layered samurai armor, split helmet crest and violet energy core.","armor3d":true,"rarity":"LEGENDARY","style":"ronin","dark":"#22233b","metal":"#b3a0d9","light":"#e0a0ff","visor":"#43265e"},
    {"id":"armor_glacier","name":"Glacier Titan","price":550,"color":"#b8dae8","description":"Ceramic exosuit with crystalline shoulder fins and a blue reactor.","armor3d":true,"rarity":"LEGENDARY","style":"glacier","dark":"#29475d","metal":"#e0eff5","light":"#6be4ff","visor":"#284d76"},
    {"id":"armor_eclipse","name":"Eclipse Sovereign","price":800,"color":"#a88446","description":"Black-gold ceremonial armor with a crown crest and radiant reactor.","armor3d":true,"rarity":"MYTHIC","style":"eclipse","dark":"#242329","metal":"#e8c674","light":"#fff0aa","visor":"#513925"}
  ].map(item => Object.freeze(item)));
  const accessoryCatalog = Object.freeze([{"id":"none","name":"No Accessory","price":0,"color":"#7890a0","description":"Keep your suit simple."},
    {"id":"jetpack","name":"Twin Jetpack","price":180,"color":"#6bd5ff","description":"Twin thrusters with blue glow. Cosmetic only."},
    {"id":"cape","name":"Royal Cape","price":220,"color":"#d96a92","description":"A flowing burgundy cape."},
    {"id":"wings","name":"Holographic Wings","price":320,"color":"#a989ff","description":"Translucent violet energy wings."},
    {"id":"oxygenpack","name":"Oxygen Tank","price":100,"color":"#96dcca","description":"Metal tank with hoses and pressure gauge."},
    {"id":"drone","name":"Mini Companion Drone","price":280,"color":"#f6ce75","description":"A tiny floating robot follows your suit."},
    {"id":"scarf","name":"Comet Scarf","price":95,"color":"#fc974e","description":"Orange scarf with streaming tails."},{"id":"nebula_blades","name":"Astral Mantle","price":260,"color":"#b88bff","description":"Animated legendary accessory."},{"id":"solar_wings","name":"Phoenix Wings","price":260,"color":"#ff9b44","description":"Animated legendary accessory."},{"id":"ice_pack","name":"Crystal Reactor","price":230,"color":"#83eaff","description":"Animated legendary accessory."},{"id":"aurora_cape","name":"Aurora Cloak","price":280,"color":"#8cffc5","description":"Animated legendary accessory."}].map(Object.freeze));
  const petCatalog=Object.freeze([{"id":"none","name":"No Pet","price":0,"color":"#8da5b7","description":"Travel alone."},{"id":"tiger","name":"Purple Star Tiger","price":180,"color":"#b88bff","description":"A little companion that follows your pilot. Cosmetic only."},{"id":"phoenix","name":"Baby Phoenix","price":190,"color":"#ff9b44","description":"A little companion that follows your pilot. Cosmetic only."},{"id":"fox","name":"Snow Fox","price":180,"color":"#83eaff","description":"A little companion that follows your pilot. Cosmetic only."},{"id":"dragonling","name":"Aurora Dragon","price":220,"color":"#8cffc5","description":"A little companion that follows your pilot. Cosmetic only."},{"id":"orb","name":"Orbit Bot","price":130,"color":"#8feaff","description":"A tiny floating helper with a blinking eye."},{"id":"robot_scout","name":"Scout Drone","price":180,"color":"#6ee8e0","description":"Hovering reconnaissance drone. Cosmetic companion."},{"id":"robot_rover","name":"Rover MK-II","price":240,"color":"#ffc681","description":"Tracked service robot with a bright sensor."},{"id":"robot_spider","name":"Spider Unit","price":320,"color":"#bba5ff","description":"Six-legged mechanical companion."}].map(Object.freeze));
  const outfitCatalog=Object.freeze([{"id":"nebula_ronin","name":"Nebula Ronin","skin":"nebula_ronin","hat":"nebula_circlet","accessory":"nebula_blades","pet":"tiger","color":"#b88bff","description":"Complete animated legendary outfit: Star Ronin Crown, Astral Mantle, Purple Star Tiger."},{"id":"solar_phoenix","name":"Solar Phoenix","skin":"solar_phoenix","hat":"solar_crest","accessory":"solar_wings","pet":"phoenix","color":"#ff9b44","description":"Complete animated legendary outfit: Solar Crest, Phoenix Wings, Baby Phoenix."},{"id":"glacial_titan","name":"Glacial Titan","skin":"glacial_titan","hat":"ice_helm","accessory":"ice_pack","pet":"fox","color":"#83eaff","description":"Complete animated legendary outfit: Glacier Helm, Crystal Reactor, Snow Fox."},{"id":"aurora_monarch","name":"Aurora Monarch","skin":"aurora_monarch","hat":"aurora_crown","accessory":"aurora_cape","pet":"dragonling","color":"#8cffc5","description":"Complete animated legendary outfit: Aurora Crown, Aurora Cloak, Aurora Dragon."}].map(Object.freeze));
  const petIds=new Set(petCatalog.map(x=>x.id));
  const upgradeCatalog = Object.freeze([{"id":"boots","name":"Rocket Boots","price":110,"color":"#70e5d4","description":"Movement speed: +8% per level (max +24%).","effect":["202 → 218","218 → 234","234 → 250"],"icon":"boots"},{"id":"scanner","name":"Vision Scanner","price":140,"color":"#9ac8ff","description":"Vision radius: +12% per level (max +36%). Walls still block sight.","effect":["+12%","+24%","+36%"],"icon":"scanner"},{"id":"cooldown","name":"Shadow Blade","price":190,"color":"#ff7a91","description":"Impostor elimination recharge: 18 → 15 → 12 → 9 seconds.","effect":["15 sec","12 sec","9 sec"],"icon":"blade"},{"id":"sabotage","name":"Signal Hacker","price":170,"color":"#c7a0ff","description":"Impostor sabotage recharge: 42 → 36 → 30 → 24 seconds.","effect":["36 sec","30 sec","24 sec"],"icon":"hacker"},{"id":"meeting","name":"Emergency Beacon","price":100,"color":"#f7cc70","description":"One extra emergency meeting per level (max 4 total).","effect":["2 meetings","3 meetings","4 meetings"],"icon":"beacon"}].map(Object.freeze));
  const accessoryIds = new Set(accessoryCatalog.map(i=>i.id));
  const ids = new Set(catalog.map(item => item.id));
  const skinIds = new Set(skinCatalog.map(item => item.id));
  const subscribers = new Set();
  let storageAvailable = true;
  let warning = '';
  let saved;
  try {
    const raw = global.localStorage.getItem(STORAGE_KEY);
    saved = raw ? JSON.parse(raw) : null;
    if (saved && (typeof saved !== 'object' || Array.isArray(saved))) throw new Error('Invalid profile');
  } catch (error) {
    if (error instanceof SyntaxError || error.message === 'Invalid profile') {
      warning = 'The saved shop profile was damaged. A fresh profile has been created.';
    } else {
      storageAvailable = false;
      warning = 'Browser storage is unavailable. Purchases and credits will last only while this page stays open.';
    }
    saved = null;
  }
  const owned = new Set(['none']);
  if (Array.isArray(saved?.owned)) {
    for (const id of saved.owned) if (ids.has(id)) owned.add(id);
  }
  let coins = saved ? boundedCoins(saved.coins) : 150;
  let xp=Number.isSafeInteger(saved?.xp)?Math.max(0,Math.min(10000000,saved.xp)):0;
  const weapons=global.StarshipCore.weapons,ownedWeapons=new Set(['blaster']);
  for(const id of Array.isArray(saved?.ownedWeapons)?saved.ownedWeapons:[])if(Object.prototype.hasOwnProperty.call(weapons,id))ownedWeapons.add(id);
  let equippedWeapon=ownedWeapons.has(saved?.equippedWeapon)?saved.equippedWeapon:'blaster';
  const weaponStyles={};
  for(const id of ownedWeapons){const s=saved?.weaponStyles?.[id];weaponStyles[id]={paint:Object.prototype.hasOwnProperty.call(global.StarshipCore.weaponColors,s?.paint)?s.paint:'stock',attachment:['none','scope','shroud'].includes(s?.attachment)?s.attachment:'none'};}
  let storyUnlocked=Number.isInteger(saved?.storyUnlocked)?Math.max(0,Math.min(4,saved.storyUnlocked)):0;
  function rankInfo(){const level=Math.floor(xp/100)+1;const rank=level>=100?'Starship Legend':level>=75?'Grandmaster':level>=50?'Master':level>=40?'Diamond':level>=30?'Platinum':level>=20?'Gold':level>=10?'Silver':'Bronze';return {xp,level,rank,progress:xp%100};}
  function buyWeapon(id){const w=Object.prototype.hasOwnProperty.call(weapons,id)?weapons[id]:null;if(!w)return {ok:false,message:'Unknown weapon.'};if(!ownedWeapons.has(id)){if(coins<w.price)return {ok:false,message:'Not enough credits.'};coins-=w.price;ownedWeapons.add(id);weaponStyles[id]={paint:'stock',attachment:'none'};}equippedWeapon=id;changed();return {ok:true,message:w.name+' equipped.'};}
  function customizeWeapon(id,paint,attachment){if(!ownedWeapons.has(id)||!Object.prototype.hasOwnProperty.call(global.StarshipCore.weaponColors,paint)||!['none','scope','shroud'].includes(attachment))return {ok:false,message:'Invalid loadout.'};weaponStyles[id]={paint,attachment};changed();return {ok:true,message:'Weapon appearance saved.'};}
  function completeChapter(index){if(Number.isInteger(index)&&index===storyUnlocked&&index<4){storyUnlocked++;changed();return true;}return false;}
  let equipped = owned.has(saved?.equipped) ? saved.equipped : 'none';
  const ownedSkins = new Set(['classic']);
  if (Array.isArray(saved?.ownedSkins)) {
    for (const id of saved.ownedSkins) if (skinIds.has(id)) ownedSkins.add(id);
  }
  let equippedSkin = ownedSkins.has(saved?.equippedSkin) ? saved.equippedSkin : 'classic';
  const ownedAccessories = new Set(['none']);
  if(Array.isArray(saved?.ownedAccessories)) for(const id of saved.ownedAccessories) if(accessoryIds.has(id)) ownedAccessories.add(id);
  let equippedAccessory=ownedAccessories.has(saved?.equippedAccessory)?saved.equippedAccessory:'none';
  // Migrate old stacked cosmetics: a complete 3D armor never shares the hat or accessory slot.
  if(skinCatalog.some(item=>item.id===equippedSkin&&item.armor3d)){equipped='none';equippedAccessory='none';}
  const ownedPets=new Set(['none']);
  if(Array.isArray(saved?.ownedPets)) for(const id of saved.ownedPets) if(petIds.has(id))ownedPets.add(id);
  let equippedPet=ownedPets.has(saved?.equippedPet)?saved.equippedPet:'none';
  const upgradeLevels=Object.fromEntries(upgradeCatalog.map(i=>[i.id,Number.isInteger(saved?.upgradeLevels?.[i.id])?Math.max(0,Math.min(3,saved.upgradeLevels[i.id])):0]));
  let upgradesEnabled=saved?.upgradesEnabled!==false;
  const awarded = new Set();
  if (Array.isArray(saved?.awarded)) {
    for (const key of saved.awarded) {
      if (typeof key !== 'string' || key.length > 1500) continue;
      try {
        const event = JSON.parse(key);
        if (Array.isArray(event) && event.length === 3 && ['task', 'repair', 'round'].includes(event[0]) && safeId(event[1]) && safeId(event[2])) awarded.add(JSON.stringify(event));
      } catch (_) { /* Ignore a damaged reward entry without discarding the collection. */ }
    }
  }

  function outfitCost(id){const o=outfitCatalog.find(i=>i.id===id);if(!o)return Infinity;const parts=[[skinCatalog,ownedSkins,o.skin],[catalog,owned,o.hat],[accessoryCatalog,ownedAccessories,o.accessory],[petCatalog,ownedPets,o.pet]];return Math.floor(parts.reduce((n,[cat,set,id])=>n+(set.has(id)?0:cat.find(i=>i.id===id).price),0)*.8);}
  function wearOutfit(id){
    const o=outfitCatalog.find(i=>i.id===id);
    if(!o)return {ok:false,message:'Unknown outfit.'};
    if(o.skin&&!ownedSkins.has(o.skin))ownedSkins.add(o.skin);
    if(o.hat&&!owned.has(o.hat))owned.add(o.hat);
    if(o.accessory&&!ownedAccessories.has(o.accessory))ownedAccessories.add(o.accessory);
    if(o.pet&&!ownedPets.has(o.pet))ownedPets.add(o.pet);
    equippedPet=o.pet||'none';
    equippedSkin=o.skin||'classic';
    const skin=skinCatalog.find(i=>i.id===equippedSkin);
    if(skin?.armor3d){
      equipped='none';
      equippedAccessory='none';
    }else{
      equipped=o.hat||'none';
      equippedAccessory=o.accessory||'none';
    }
    changed();
    return {ok:true,message:o.name+' full outfit equipped!'};
  }

  function buyPet(id){const item=petCatalog.find(i=>i.id===id);if(!item)return {ok:false,message:'Unknown pet.'};if(ownedPets.has(id))return {ok:true,message:'Already owned.'};if(coins<item.price)return {ok:false,message:'Not enough credits.'};coins-=item.price;ownedPets.add(id);changed();return {ok:true,message:item.name+' adopted.'};}
  function equipPet(id){if(!ownedPets.has(id))return {ok:false,message:'Adopt this pet first.'};equippedPet=id;changed();return {ok:true,message:petCatalog.find(i=>i.id===id).name+' equipped.'};}
  function boundedCoins(value) {
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(MAX_COINS, Math.floor(value))) : 0;
  }
  function profile() { return { coins, ...rankInfo(),ownedWeapons:[...ownedWeapons],equippedWeapon,weaponStyles:Object.fromEntries(Object.entries(weaponStyles).map(([id,v])=>[id,{...v}])),storyUnlocked, equipped, owned: catalog.filter(item => owned.has(item.id)).map(item => item.id), equippedSkin, ownedSkins: skinCatalog.filter(item => ownedSkins.has(item.id)).map(item => item.id), equippedAccessory, ownedAccessories:[...ownedAccessories], equippedPet, ownedPets:[...ownedPets], upgradeLevels:{...upgradeLevels}, upgradesEnabled }; }
  function save() {
    if (!storageAvailable) return;
    try {
      // Keep the original key so existing credits, hats, and reward receipts migrate.
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 3, ...profile(), awarded: [...awarded] }));
    } catch (_) {
      storageAvailable = false;
      warning = 'Browser storage is unavailable or full. New purchases and credits will last only while this page stays open.';
    }
  }
  function changed() {
    save();
    for (const listener of [...subscribers]) {
      try { listener(profile()); } catch (error) { global.console?.error('Shop listener failed:', error); }
    }
  }
  function subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    subscribers.add(listener);
    return () => subscribers.delete(listener);
  }
  function buy(id) {
    const item = catalog.find(item => item.id === id);
    if (!item) return { ok: false, message: 'That cosmetic is unavailable.' };
    if (owned.has(id)) return { ok: true, message: 'You already own ' + item.name + '.' };
    if (coins < item.price) return { ok: false, message: 'You need ' + (item.price - coins) + ' more credits.' };
    coins -= item.price;
    owned.add(id);
    changed();
    return { ok: true, message: item.name + ' purchased for ' + item.price + ' credits.' };
  }
  function equip(id) {
    if (!ids.has(id) || !owned.has(id)) return { ok: false, message: 'Unlock this cosmetic before equipping it.' };
    const itemName = (catalog.find(item => item.id === id)?.name || 'Original');
    let dirty = false;
    const currentSkin = skinCatalog.find(item => item.id === equippedSkin);
    let note = '';
    if (id !== 'none' && currentSkin?.armor3d) {
      equippedSkin = 'classic';
      dirty = true;
      note = ' Premium armor was switched off so the hat can be shown.';
    }
    if (equipped !== id) { equipped = id; dirty = true; }
    if (dirty) changed();
    return { ok: true, message: itemName + ' equipped.' + note };
  }
  function buySkin(id) {
    const item = skinCatalog.find(item => item.id === id);
    if (!item) return { ok: false, message: 'That skin is unavailable.' };
    if (ownedSkins.has(id)) return { ok: true, message: 'You already own ' + item.name + '.' };
    if (coins < item.price) return { ok: false, message: 'You need ' + (item.price - coins) + ' more credits.' };
    coins -= item.price; ownedSkins.add(id); changed();
    return { ok: true, message: item.name + ' purchased for ' + item.price + ' credits.' };
  }
  function equipSkin(id) {
    if (!skinIds.has(id) || !ownedSkins.has(id)) return { ok: false, message: 'Unlock this skin before equipping it.' };
    const item = skinCatalog.find(item => item.id === id);
    let dirty = false;
    if (equippedSkin !== id) { equippedSkin = id; dirty = true; }
    if (item?.armor3d) {
      if (equipped !== 'none') { equipped = 'none'; dirty = true; }
      if (equippedAccessory !== 'none') { equippedAccessory = 'none'; dirty = true; }
    }
    if (dirty) changed();
    return { ok: true, message: item.name + (item?.armor3d ? ' equipped. Hats and accessories were cleared for this armor.' : ' equipped.') };
  }
  function buyAccessory(id){const item=accessoryCatalog.find(i=>i.id===id);if(!item)return {ok:false,message:'Unknown accessory.'};if(ownedAccessories.has(id))return {ok:true,message:'Already owned.'};if(coins<item.price)return {ok:false,message:'Not enough credits.'};coins-=item.price;ownedAccessories.add(id);changed();return {ok:true,message:item.name+' purchased.'};}
  function equipAccessory(id){
    if(!ownedAccessories.has(id))return {ok:false,message:'Purchase this accessory first.'};
    let dirty=false;
    const currentSkin=skinCatalog.find(item=>item.id===equippedSkin);
    let note='';
    if(id!=='none'&&currentSkin?.armor3d){
      equippedSkin='classic';
      dirty=true;
      note=' Premium armor was switched off so the accessory can be shown.';
    }
    if(equippedAccessory!==id){equippedAccessory=id;dirty=true;}
    if(dirty)changed();
    return {ok:true,message:accessoryCatalog.find(i=>i.id===id).name+' equipped.'+note};
  }

  function upgradePrice(id){const item=upgradeCatalog.find(i=>i.id===id);return item?item.price*(upgradeLevels[id]+1):Infinity;}
  function buyUpgrade(id){const item=upgradeCatalog.find(i=>i.id===id);if(!item)return {ok:false,message:'Unknown upgrade.'};if(upgradeLevels[id]>=3)return {ok:false,message:'Maximum level reached.'};const cost=upgradePrice(id);if(coins<cost)return {ok:false,message:'Need '+(cost-coins)+' more credits.'};coins-=cost;upgradeLevels[id]++;changed();return {ok:true,message:item.name+' upgraded to level '+upgradeLevels[id]+'. Active in your next solo mission.'};}
  function setUpgradesEnabled(enabled){upgradesEnabled=!!enabled;changed();}
  function safeId(value) {
    if (typeof value === 'number' && Number.isFinite(value)) value = String(value);
    return typeof value === 'string' && value.length > 0 && value.length <= 120 ? value : null;
  }
  function award(kind, roundId, eventId, amount) {
    const round = safeId(roundId), event = safeId(eventId);
    if (!round || !event) return { ok: false, amount: 0, message: 'A valid round and event are required.' };
    const key = JSON.stringify([kind, round, event]);
    if (awarded.has(key)) return { ok: false, amount: 0, message: 'Credits already awarded for this event.' };
    awarded.add(key);
    const actual = Math.min(amount, MAX_COINS - coins);
    coins += actual;
    xp=Math.min(10000000,xp+(kind==='round'?(amount===60?80:25):kind==='repair'?20:15));
    changed();
    return { ok: true, amount: actual, message: '+' + actual + ' credits' };
  }
  function rewardTask(roundId, taskId, options = {}) {
    if (options?.role !== 'Crewmate') return { ok: false, amount: 0, message: 'Only completed crew assignments earn task credits.' };
    return award('task', roundId, taskId, 10);
  }
  // repairId must identify a single repaired emergency, not merely its system name.
  function rewardRepair(roundId, repairId) { return award('repair', roundId, repairId, 15); }
  // A single key covers either outcome, so changing the result cannot pay twice.
  function rewardRound(roundId, victory) {
    if (typeof victory !== 'boolean') return { ok: false, amount: 0, message: 'A completed round result is required.' };
    return award('round', roundId, 'complete', victory ? 60 : 20);
  }
  function reward(event) {
    if (!event || typeof event !== 'object') return { ok: false, amount: 0, message: 'A completed game event is required.' };
    if (event.type === 'task') return rewardTask(event.roundId, event.id, { role: event.role });
    if (event.type === 'repair') return rewardRepair(event.roundId, event.id);
    if (event.type === 'round') return rewardRound(event.roundId, event.victory);
    return { ok: false, amount: 0, message: 'This event does not earn credits.' };
  }

  function rounded(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y); ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius); ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h); ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius); ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y); ctx.closePath();
  }
  function fillRound(ctx, x, y, w, h, r, color) {
    ctx.fillStyle = color; rounded(ctx, x, y, w, h, r); ctx.fill();
  }
  function ellipse(ctx, x, y, rx, ry, color) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Actor-center anchor. Paint after the base body, then draw its visor and hat.
  // Backpack, feet, and colored shoulder bands keep the player's suit identity.
  const legendPalettes={nebula_ronin:['#23114e','#8a53d8','#e8b8ff'],solar_phoenix:['#66221e','#e65324','#fff0a3'],glacial_titan:['#134b7a','#53b9e7','#e9ffff'],aurora_monarch:['#123d4c','#3baf9c','#d9ffbb']};
  function grad(g,x,y,X,Y,colors){const v=g.createLinearGradient(x,y,X,Y);colors.forEach((c,i)=>v.addColorStop(i/(colors.length-1),c));return v;}
  function shape(g,points,fill,stroke='#15182b',lw=1.6){g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke();}}
  function star(g,x,y,r,color){shape(g,Array.from({length:8},(_,i)=>{const a=i*Math.PI/4-Math.PI/2,k=i%2?r*.32:r;return [x+Math.cos(a)*k,y+Math.sin(a)*k]}),color,null);}
  function gem(g,x,y,r,colors){shape(g,[[x,y-r],[x+r*.7,y],[x,y+r],[x-r*.7,y]],grad(g,x-r,y-r,x+r,y+r,colors),'#19233b',1.2);shape(g,[[x,y-r],[x,y],[x-r*.7,y]],'#ffffff77',null);}
  function legendSuit(g,id,t){const [a,b,c]=legendPalettes[id];g.fillStyle=grad(g,-16,-20,16,18,[c,b,a]);g.fillRect(-16,-21,33,40);for(const side of [-1,1]){g.save();g.scale(side,1);shape(g,[[2,-5],[15,-12],[16,3],[9,7],[5,4]],grad(g,0,-10,15,10,[c,b,a]),'#14172b',1.3);shape(g,[[3,11],[13,5],[16,15],[11,18],[3,17]],grad(g,3,7,14,17,[b,a]),'#17162d',1);g.restore();}
    shape(g,[[-9,-3],[0,-7],[9,-3],[8,11],[0,16],[-8,11]],grad(g,-9,-4,9,16,[a,b,a]),'#10182b',1.3);
    const pulse=.7+.3*Math.sin(t*4);g.save();g.shadowColor=c;g.shadowBlur=4+4*pulse;gem(g,0,8,5,[c,b,a]);g.restore();
    if(id==='nebula_ronin'){for(let i=0;i<5;i++){let x=-11+i*5,y=-17+((i*11+Math.sin(t*2)*3+30)%25);star(g,x,y,1.6+Math.sin(t*4+i)*.5,c);}}
    if(id==='solar_phoenix'){for(let i=0;i<4;i++){let x=-12+i*8,y=15-((t*14+i*5)%27);shape(g,[[x,y+5],[x-2,y],[x+1,y-5],[x+3,y]],c,null);}}
    if(id==='glacial_titan'){for(let i=0;i<3;i++)gem(g,-9+i*9,-15+(i%2)*6,4,[c,b,a]);}
    if(id==='aurora_monarch'){for(let i=0;i<3;i++){g.strokeStyle=[c,'#90c7ff','#d6a9ff'][i];g.lineWidth=1.5;g.beginPath();g.moveTo(-15,-12+i*7);g.bezierCurveTo(-6,-17+i*7+Math.sin(t*2)*4,6,-4+i*7,15,-10+i*7);g.stroke();}}
  }
  function drawSkin(ctx, skinId, x, y, scale = 1, baseColor = '#69e4d2', time = 0) {
    if (!ctx || !skinIds.has(skinId) || skinId === 'classic' || !Number.isFinite(scale) || scale <= 0) return;
    if (!/^#[0-9a-f]{6}$/i.test(baseColor)) baseColor = '#69e4d2';
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    rounded(ctx, -15, -20, 31, 37, 13); ctx.clip();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const line = (color, width, points) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
      points.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    };
    const premium=skinCatalog.find(s=>s.id===skinId&&s.armor3d);
    if(premium){
      const {color,dark,metal,light,style}=premium;
      ctx.fillStyle=dark;ctx.fillRect(-16,-21,33,39);
      fillRound(ctx,-13,-19,26,18,5,color);
      fillRound(ctx,-15,0,30,17,4,metal);
      fillRound(ctx,-12,1,24,14,3,color);
      line(dark,2,[[-12,2],[-5,8],[5,8],[12,2]]);
      fillRound(ctx,-5,3,10,9,2,dark);fillRound(ctx,-3,5,6,5,1,light);
      for(const j of [-1,1]){fillRound(ctx,j*10-3,2,6,3,1,light);fillRound(ctx,j*10-3,13,6,3,1,dark);}
      line(metal,2,[[-14,-14],[0,-20],[14,-14]]);
      if(style==='ronin'||style==='eclipse'){line(metal,3,[[-14,-16],[-5,-9],[0,-15],[5,-9],[14,-16]]);}
      if(style==='glacier'){line(light,1.7,[[-12,13],[-5,0],[0,7],[7,-2],[12,12]]);}
      if(style==='abyss'){ellipse(ctx,0,8,5,5,metal);ellipse(ctx,0,8,3.4,3.4,light);}
    } else if (legendPalettes[skinId]) {legendSuit(ctx,skinId,time);}
    else if (skinId === 'engineer') {
      ctx.fillStyle = '#dc904b'; ctx.fillRect(-16, -21, 33, 39);
      fillRound(ctx, -12, 0, 25, 20, 4, '#39464e');
      fillRound(ctx, -11, -4, 5, 18, 2, '#edbd63'); fillRound(ctx, 8, -4, 5, 18, 2, '#edbd63');
      fillRound(ctx, -4, 6, 10, 8, 2, '#23333c');
      line('#f9d88c', 2, [[-14,-16],[1,-19],[14,-13]]);
      line('#e7c775', 2, [[-14,13],[14,13]]);
      for (const xx of [-9,10]) ellipse(ctx, xx, 3, 1.5, 1.5, '#a5c4cf');
    } else if (skinId === 'medic') {
      ctx.fillStyle = '#e4ece8'; ctx.fillRect(-16, -21, 33, 39);
      ctx.fillStyle = '#358c84'; ctx.beginPath(); ctx.moveTo(-8,-2); ctx.lineTo(0,12); ctx.lineTo(8,-2); ctx.fill();
      ctx.fillStyle = '#f6faf5'; ctx.beginPath(); ctx.moveTo(-14,-1); ctx.lineTo(-6,-2); ctx.lineTo(0,17); ctx.lineTo(-14,17); ctx.fill();
      ctx.beginPath(); ctx.moveTo(14,-1); ctx.lineTo(6,-2); ctx.lineTo(0,17); ctx.lineTo(14,17); ctx.fill();
      fillRound(ctx, 7, 5, 7, 7, 1.5, '#85c9b4');
      line('#183d3c', 1, [[8,9],[9,9],[10,7],[11,10],[12,8],[13,8]]);
      line('#84c5b7', 2, [[-14,-16],[14,-16]]);
      fillRound(ctx, -11, 10, 6, 4, 1, '#b7cec7');
    } else if (skinId === 'explorer') {
      ctx.fillStyle = '#9fa377'; ctx.fillRect(-16, -21, 33, 39);
      fillRound(ctx, -13, -1, 27, 20, 3, '#646b48');
      line('#c6c29b', 5, [[-12,-4],[8,17]]);
      fillRound(ctx, -12, 4, 8, 8, 1.5, '#a3a47d'); fillRound(ctx, 6, 4, 8, 8, 1.5, '#a3a47d');
      line('#4b563e', 1.5, [[-12,7],[-4,7]]); line('#4b563e', 1.5, [[6,7],[14,7]]);
      ellipse(ctx, 9, -16, 3.5, 3.5, '#d9c887'); ellipse(ctx, 9, -16, 1.4, 1.4, '#665c3c');
      line('#d9d3aa', 2, [[-12,15],[13,15]]);
    } else if (skinId === 'stealth') {
      ctx.fillStyle = '#293644'; ctx.fillRect(-16, -21, 33, 39);
      fillRound(ctx, -10, 1, 21, 14, 3, '#425366');
      line('#758ba3', 1.5, [[-10,4],[0,8],[10,4]]);
      line('#67e6d2', 1.8, [[-11,-17],[-4,-17]]); line('#67e6d2', 1.8, [[3,-17],[12,-17]]);
      line('#69d8d0', 2, [[0,8],[0,15]]);
      fillRound(ctx, -14, 10, 7, 4, 1, '#172734'); fillRound(ctx, 8, 10, 7, 4, 1, '#172734');
    } else if (skinId === 'cosmic') {
      ctx.fillStyle = '#5c468e'; ctx.fillRect(-16, -21, 33, 39);
      ctx.fillStyle = '#7d62b0'; ctx.beginPath(); ctx.moveTo(-16,-20); ctx.quadraticCurveTo(-6,6,16,13); ctx.lineTo(16,18); ctx.lineTo(-16,18); ctx.fill();
      for (const [xx,yy,rr] of [[-9,-14,2],[2,-18,1.3],[10,8,1.6],[-10,9,1.1],[-4,14,1.4],[12,-15,1]]) {
        line('#f4d798', 1.1, [[xx-rr,yy],[xx+rr,yy]]); line('#f4d798', 1.1, [[xx,yy-rr],[xx,yy+rr]]);
      }
      ellipse(ctx, 1, 6, 4.2, 4.2, '#c1b3ef');
      ctx.strokeStyle = '#f0c97e'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(1,6,7,2,-.45,0,Math.PI*2); ctx.stroke();
      line('#ac8fd9', 2, [[-14,16],[14,16]]);
    } else if (skinId === 'royal') {
      ctx.fillStyle = '#6f573b'; ctx.fillRect(-16, -21, 33, 39);
      fillRound(ctx, -15, -1, 31, 20, 3, '#25364f');
      ctx.fillStyle = '#e6bd62'; ctx.beginPath(); ctx.moveTo(-12,-2); ctx.lineTo(-4,-2); ctx.lineTo(0,9); ctx.lineTo(-6,5); ctx.fill();
      ctx.beginPath(); ctx.moveTo(12,-2); ctx.lineTo(4,-2); ctx.lineTo(0,9); ctx.lineTo(6,5); ctx.fill();
      for (const yy of [10,14]) ellipse(ctx, 0, yy, 1.5, 1.5, '#f5d389');
      line('#e8c76d', 2, [[-14,-17],[14,-17]]); line('#d7ad55', 2, [[-14,15],[-6,15]]); line('#d7ad55', 2, [[7,15],[14,15]]);
      fillRound(ctx, 9, 6, 4, 4, .5, '#f0d48a');
    } else if (skinId === 'robot') {
      ctx.fillStyle = '#97acbb'; ctx.fillRect(-16, -21, 33, 39);
      fillRound(ctx, -11, -18, 23, 14, 3, '#c9dbe2');
      fillRound(ctx, -11, 2, 23, 12, 3, '#cbd9df');
      fillRound(ctx, -7, 5, 15, 6, 1, '#263f51');
      for (const xx of [-4,0,4]) fillRound(ctx, xx, 7, 2, 2, .5, '#7ef2d4');
      for (const yy of [1,15]) line('#4e687e', 1.5, [[-13,yy],[14,yy]]);
      for (const [xx,yy] of [[-11,-14],[12,-14],[-11,11],[12,11]]) ellipse(ctx, xx, yy, 1.4, 1.4, '#526c80');
      line('#e5f1f4', 1.5, [[-10,-18],[10,-18]]);
    }
    else {
      const item=skinCatalog.find(i=>i.id===skinId), c=item.color;
      const backgrounds={frost:'#285370',ember:'#43292b',forest:'#334f3b',neon:'#261b3e',gold:'#7b5424',hazmat:'#9c8624',pirate:'#6d2939',arctic:'#9ebbc8',dragon:'#246044',void:'#211932'};
      ctx.fillStyle=backgrounds[skinId]||c;ctx.fillRect(-16,-21,33,39);
      if(skinId==='frost'||skinId==='arctic'){for(let i=0;i<4;i++){const xx=-15+i*9;ctx.fillStyle=i%2?c:'#d9f4ff';ctx.beginPath();ctx.moveTo(xx,-19);ctx.lineTo(xx+12,-10);ctx.lineTo(xx+3,17);ctx.lineTo(xx-3,10);ctx.closePath();ctx.fill();}line('#537f9c',2,[[-13,3],[0,10],[13,3]]);}
      else if(skinId==='ember'||skinId==='neon'||skinId==='void'){fillRound(ctx,-12,0,25,18,4,'#161e31');for(let i=-10;i<=10;i+=10)line(c,2,[[i,-18],[i-4,-10],[i+3,1],[i,11]]);ellipse(ctx,0,9,5,5,c);ellipse(ctx,0,9,2,2,'#fff6df');}
      else if(skinId==='forest'){for(let i=0;i<9;i++)ellipse(ctx,-12+(i*13)%26,-16+(i*11)%30,5,3,i%2?'#96b37a':'#1e4133');fillRound(ctx,-15,8,31,5,1,'#172d27');fillRound(ctx,-4,7,8,7,1,c);}
      else if(skinId==='gold'){const gr=ctx.createLinearGradient(-16,0,16,0);gr.addColorStop(0,'#9b6928');gr.addColorStop(.5,'#ffe5a2');gr.addColorStop(1,'#b98434');ctx.fillStyle=gr;ctx.fillRect(-16,-21,33,39);line('#6c4b25',2,[[-13,0],[0,9],[13,0]]);ellipse(ctx,0,10,4,4,'#fff6ba');}
      else if(skinId==='hazmat'){ctx.fillStyle=c;ctx.fillRect(-16,-21,33,39);for(let i=-18;i<18;i+=8)line('#272d31',4,[[i,10],[i+6,16]]);fillRound(ctx,-8,1,16,9,2,'#252e35');line('#fff198',2,[[-13,-17],[13,-17]]);}
      else if(skinId==='pirate'){fillRound(ctx,-14,0,28,18,3,'#8d3246');line('#e9b872',3,[[-14,-3],[0,12],[14,-3]]);for(let y=5;y<17;y+=4)ellipse(ctx,0,y,1.6,1.6,'#f1d083');}
      else if(skinId==='dragon'){for(let y=-18;y<18;y+=7)for(let x=-15;x<16;x+=8)ellipse(ctx,x+(y%2)*3,y,4.2,3.6,(x+y)%3?'#4b9870':c);fillRound(ctx,-6,3,13,13,4,'#b98d42');line('#e0c77c',2,[[-5,4],[0,12],[5,4]]);}
    }
    // Universal polish overlay for richer suit materials.
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const gloss = ctx.createLinearGradient(-16, -21, 16, 18);
    gloss.addColorStop(0, 'rgba(255,255,255,0.28)');
    gloss.addColorStop(0.35, 'rgba(255,255,255,0.10)');
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss; ctx.fillRect(-16, -21, 33, 39);
    const depth = ctx.createLinearGradient(8, -10, 16, 18);
    depth.addColorStop(0, 'rgba(0,0,0,0)');
    depth.addColorStop(1, 'rgba(0,0,0,0.24)');
    ctx.fillStyle = depth; ctx.fillRect(-16, -21, 33, 39);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-10,-16); ctx.quadraticCurveTo(-2,-19,8,-14); ctx.stroke();
    ctx.strokeStyle = 'rgba(7,19,31,0.35)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-12,16); ctx.lineTo(12,16); ctx.stroke();
    if(['cosmic','royal','gold','void','dragon'].includes(skinId)){
      for(const [sx,sy,sr] of [[-10,-12,1.6],[10,-3,1.1],[-3,12,1.2]]){ellipse(ctx,sx,sy,sr,sr,'rgba(255,245,210,0.95)');}
    }
    // These bright shoulder markers always match the player's roster color.
    fillRound(ctx, -15, -1, 4, 6, 1, baseColor); fillRound(ctx, 12, -1, 4, 6, 1, baseColor);
    ctx.restore();
  }
  function drawHat(ctx, hatId, x, y, scale = 1, time=0) {
    if (!ctx || !ids.has(hatId) || hatId === 'none' || !Number.isFinite(scale) || scale <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if(['nebula_circlet','solar_crest','ice_helm','aurora_crown'].includes(hatId)){
      const suit=outfitCatalog.find(o=>o.hat===hatId).skin,[a,b,c]=legendPalettes[suit];
      fillRound(ctx,-18,-5,36,9,3,a);for(const side of [-1,1]){ctx.save();ctx.scale(side,1);const points=hatId==='solar_crest'?[[3,0],[8,-26],[18,-15],[25,-34],[24,-7],[16,2]]:hatId==='ice_helm'?[[2,0],[6,-24],[13,-16],[21,-29],[18,2]]:[[2,1],[7,-17],[13,-12],[23,-24],[19,1]];shape(ctx,points,grad(ctx,4,-28,20,4,[c,b,a]),'#101526',2);ctx.restore();}
      shape(ctx,[[-12,0],[-9,-13],[0,-30],[9,-13],[12,0]],grad(ctx,-9,-30,12,3,[c,b,a]),'#16192a',1.7);gem(ctx,0,-10,7,[c,b,a]);
      ctx.save();ctx.shadowColor=c;ctx.shadowBlur=7;star(ctx,0,-34,2.8+Math.sin(time*3)*.8,c);ctx.restore();
    } else if (hatId === 'beanie') {
      ctx.fillStyle = '#df7494';
      ctx.beginPath(); ctx.moveTo(-17, 1); ctx.quadraticCurveTo(-17, -18, -1, -19);
      ctx.quadraticCurveTo(17, -18, 17, 1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f8b4c8'; ctx.lineWidth = 1.4;
      for (let i = -9; i <= 9; i += 6) { ctx.beginPath(); ctx.moveTo(i, -2); ctx.quadraticCurveTo(i - 1, -10, i * .7, -15); ctx.stroke(); }
      fillRound(ctx, -19, -3, 38, 9, 3, '#b85275');
      fillRound(ctx, -17, -2, 34, 3, 1, '#eb95af');
      ellipse(ctx, -1, -21, 5, 5, '#f6b9cd');
    } else if (hatId === 'sprout') {
      ellipse(ctx, 0, 2, 10, 3, '#427955');
      ctx.strokeStyle = '#75be78'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(4, -9, -1, -20); ctx.stroke();
      ctx.fillStyle = '#8bdd89'; ctx.beginPath(); ctx.moveTo(1, -10);
      ctx.bezierCurveTo(-16, -8, -22, -22, -18, -24); ctx.bezierCurveTo(-4, -25, 1, -20, 1, -10); ctx.fill();
      ctx.fillStyle = '#b0efa0'; ctx.beginPath(); ctx.moveTo(1, -16);
      ctx.bezierCurveTo(3, -30, 15, -32, 22, -28); ctx.bezierCurveTo(20, -17, 11, -13, 1, -16); ctx.fill();
      ctx.strokeStyle = '#568e61'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(-14, -21); ctx.moveTo(2, -17); ctx.lineTo(16, -25); ctx.stroke();
    } else if (hatId === 'crown') {
      ctx.fillStyle = '#edbb56'; ctx.strokeStyle = '#94632f'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-17, 3); ctx.lineTo(-21, -19); ctx.lineTo(-10, -12);
      ctx.lineTo(0, -25); ctx.lineTo(10, -12); ctx.lineTo(21, -19); ctx.lineTo(17, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      fillRound(ctx, -17, -2, 34, 7, 2, '#ffdc82');
      ellipse(ctx, 0, -9, 3.1, 4, '#73d6dd'); ellipse(ctx, -11, -6, 1.8, 2.2, '#e37c94'); ellipse(ctx, 11, -6, 1.8, 2.2, '#e37c94');
      ellipse(ctx, 0, -25, 2.5, 2.5, '#ffe6a2'); ellipse(ctx, -21, -19, 2.1, 2.1, '#ffe6a2'); ellipse(ctx, 21, -19, 2.1, 2.1, '#ffe6a2');
    } else if (hatId === 'halo') {
      ctx.strokeStyle = 'rgba(105,228,210,.17)'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.ellipse(0, -16, 22, 6, -.1, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#73ead9'; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.strokeStyle = '#dcfff4'; ctx.lineWidth = 1; ctx.stroke();
      ellipse(ctx, -25, -21, 1.4, 1.4, '#9efce7'); ellipse(ctx, 20, -27, 1, 1, '#9efce7');
    } else if (hatId === 'captain') {
      ctx.fillStyle = '#dde6f3';
      ctx.beginPath(); ctx.moveTo(-18, -2); ctx.lineTo(-22, -13); ctx.quadraticCurveTo(-21, -22, 0, -22);
      ctx.quadraticCurveTo(21, -22, 22, -13); ctx.lineTo(18, -2); ctx.closePath(); ctx.fill();
      fillRound(ctx, -18, -7, 36, 10, 2, '#34475f');
      ctx.fillStyle = '#172b40'; ctx.beginPath(); ctx.moveTo(-15, 1); ctx.quadraticCurveTo(0, 13, 22, 3); ctx.lineTo(19, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#eac66e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(14, -2); ctx.stroke();
      ellipse(ctx, 0, -12, 4.5, 5, '#efc96c');
      ctx.strokeStyle = '#6e5633'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, -9); ctx.moveTo(-2, -11); ctx.quadraticCurveTo(0, -8, 2, -11); ctx.stroke();
    }
    else if(hatId==='horns'||hatId==='cat'||hatId==='icecrown'){
      const c=catalog.find(i=>i.id===hatId).color;for(const side of [-1,1]){ctx.save();ctx.scale(side,1);ctx.fillStyle=c;ctx.strokeStyle='#172736';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(5,1);ctx.lineTo(8,-19);ctx.lineTo(20,hatId==='horns'?-31:-25);ctx.quadraticCurveTo(17,-11,17,2);ctx.closePath();ctx.fill();ctx.stroke();if(hatId==='cat'){ctx.fillStyle='#fbe2eb';ctx.beginPath();ctx.moveTo(10,-3);ctx.lineTo(12,-17);ctx.lineTo(16,-5);ctx.fill();}ctx.restore();}if(hatId==='icecrown'){fillRound(ctx,-18,-3,36,7,2,'#9ee8fa');ctx.fillStyle='#d7f9ff';ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(0,-31);ctx.lineTo(7,0);ctx.fill();}
    }else if(hatId==='headphones'){ctx.strokeStyle='#384c64';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,-1,19,Math.PI,0);ctx.stroke();fillRound(ctx,-22,-1,8,16,3,'#65d1e5');fillRound(ctx,14,-1,8,16,3,'#65d1e5');ctx.strokeStyle='#b1dce7';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(18,13);ctx.lineTo(11,20);ctx.lineTo(5,20);ctx.stroke();}
    else if(hatId==='wizard'){ctx.fillStyle='#7662c7';ctx.beginPath();ctx.moveTo(-16,0);ctx.lineTo(-6,-29);ctx.lineTo(14,-39);ctx.lineTo(9,-19);ctx.lineTo(18,0);ctx.fill();ellipse(ctx,0,0,23,5,'#9b88df');for(const [x,y] of [[-4,-12],[4,-23],[7,-5]])ellipse(ctx,x,y,2,2,'#fce49a');}
    else if(hatId==='cowboy'){ellipse(ctx,0,0,25,6,'#9b6c45');fillRound(ctx,-15,-20,30,21,7,'#c99464');fillRound(ctx,-16,-5,32,7,2,'#553924');ellipse(ctx,0,-3,3,3,'#f0d09a');}
    else if(hatId==='antenna'){fillRound(ctx,-12,-2,24,6,3,'#7aa8b1');ctx.strokeStyle='#afc9d1';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-24);ctx.stroke();ellipse(ctx,0,-24,5,5,'#abffae');ctx.strokeStyle='#abffae';ctx.lineWidth=1.5;for(let r=9;r<18;r+=7){ctx.beginPath();ctx.arc(0,-24,r,-2.5,-.65);ctx.stroke();}}
    else if(hatId==='ninja'){fillRound(ctx,-16,-4,32,7,2,'#d64c66');fillRound(ctx,-5,-5,10,9,1,'#a7b6c5');ctx.fillStyle='#d64c66';ctx.beginPath();ctx.moveTo(-14,0);ctx.lineTo(-32,-4);ctx.lineTo(-26,9);ctx.lineTo(-14,3);ctx.fill();}
    if(['crown','halo','icecrown','wizard'].includes(hatId)){
      for(const [sx,sy,sr] of [[-14,-22,1.1],[0,-28,1.4],[14,-18,1]]) ellipse(ctx,sx,sy,sr,sr,'rgba(255,244,194,0.95)');
    }
    ctx.restore();
  }
  // Separate wearable accessory slot; designed to remain recognizable on the small map.
  function drawAccessory(ctx,id,x,y,scale=1,time=0,front=false){
    if(!accessoryIds.has(id)||id==='none')return;ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    if(['nebula_blades','solar_wings','ice_pack','aurora_cape'].includes(id)){
      const [a,b,c]=legendPalettes[outfitCatalog.find(o=>o.accessory===id).skin];
      if(!front){if(id==='aurora_cape'){const sw=Math.sin(time*3)*4;ctx.beginPath();ctx.moveTo(-14,-8);ctx.lineTo(14,-8);ctx.quadraticCurveTo(22,12,30+sw,30);ctx.quadraticCurveTo(0,36,-30+sw,29);ctx.quadraticCurveTo(-20,9,-14,-8);ctx.closePath();ctx.fillStyle=grad(ctx,-30,-8,28,30,[a,b,a]);ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=1.8;ctx.stroke();for(let i=0;i<4;i++)star(ctx,-18+i*12,21+Math.sin(time*3+i)*3,2,c);}
      else for(const side of [-1,1]){ctx.save();ctx.scale(side,1);ctx.translate(12,4);ctx.rotate(Math.sin(time*3)*.09);for(let i=0;i<3;i++){const x=15+i*5,y=-27+i*10;shape(ctx,[[0,0],[x,y],[x+5,y-7],[x+8,y+10],[4,14+i*2]],grad(ctx,0,8,x,y,[a,b,c]),'#141728',1.5);if(id==='solar_wings')star(ctx,x,y+4,2.4,c);}ctx.restore();}}
      else{gem(ctx,-12,1,3,[c,b,a]);gem(ctx,12,1,3,[c,b,a]);}
      ctx.restore();return;
    }
    if(!front){if(id==='jetpack'){for(const xx of [-26,18]){fillRound(ctx,xx,-10,10,29,4,'#52677e');fillRound(ctx,xx+2,-7,6,16,2,'#b7d4e7');fillRound(ctx,xx,13,10,5,1,'#223b50');ellipse(ctx,xx+5,21,3,4+Math.sin(time*16)*2,'#6bd5ff');}}else if(id==='cape'){ctx.fillStyle='#a33d65';ctx.beginPath();ctx.moveTo(-14,-8);ctx.lineTo(14,-8);ctx.quadraticCurveTo(20,17,25,28);ctx.quadraticCurveTo(0,34,-26,28);ctx.quadraticCurveTo(-18,10,-14,-8);ctx.fill();}else if(id==='wings'){for(const side of [-1,1]){ctx.save();ctx.scale(side,1);ctx.fillStyle='#a989ff88';ctx.strokeStyle='#d9c5ff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(12,5);ctx.lineTo(35,-20);ctx.lineTo(32,7);ctx.lineTo(20,18);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}}else if(id==='oxygenpack'){fillRound(ctx,-27,-9,15,29,5,'#9ab9bd');fillRound(ctx,-25,-6,11,21,3,'#60888e');ellipse(ctx,-20,-5,4,4,'#c4efdd');}else if(id==='drone'){let yy=-12+Math.sin(time*3)*3;fillRound(ctx,23,yy,18,12,4,'#c5b17f');fillRound(ctx,26,yy+3,12,5,2,'#243952');ellipse(ctx,32,yy+5,2,2,'#ffe28f');for(const xx of [22,42])ellipse(ctx,xx,yy,5,1.5,'#a9e8ef');}else if(id==='scarf'){ctx.fillStyle='#ef8743';ctx.beginPath();ctx.moveTo(-13,-1);ctx.lineTo(-31,2);ctx.lineTo(-37,12+Math.sin(time*5)*3);ctx.lineTo(-25,9);ctx.lineTo(-10,5);ctx.fill();}}
    else if(id==='scarf'){fillRound(ctx,-15,-1,30,5,2,'#ef8743');}else if(id==='cape'){ellipse(ctx,-11,1,3,3,'#f2c56d');ellipse(ctx,12,1,3,3,'#f2c56d');}
    if(id==='wings'&&!front){ for(const [sx,sy] of [[-27,-7],[27,-7],[-18,11],[18,11]]) ellipse(ctx,sx,sy,1.2,1.2,'rgba(235,224,255,0.9)'); }
    if(id==='drone'&&!front){ ellipse(ctx,44,-10+Math.sin(time*3)*3,1.3,1.3,'rgba(255,227,148,0.95)'); }
    if(id==='jetpack'&&!front){ for(const xx of [-21,24]) ellipse(ctx,xx,24,2.3,5+Math.sin(time*14)*1.5,'rgba(146,229,255,0.45)'); }
    ctx.restore();
  }

  function drawPet(g,id,x=0,y=0,scale=1,time=0,facing=1){if(!petIds.has(id)||id==='none')return;const bounce=Math.sin(time*5)*1.8;g.save();g.translate(x,y+bounce);g.scale(scale*facing,scale);g.lineJoin='round';g.lineCap='round';const ink='#182034';
    const rr=(x,y,w,h,r,c)=>{rounded(g,x,y,w,h,r);g.fillStyle=c;g.fill();g.strokeStyle=ink;g.lineWidth=1.7;g.stroke();};
    ellipse(g,0,12-bounce,14,3,'#0005');
    if(id.startsWith('robot_')){
      const col=petCatalog.find(p=>p.id===id).color,metal=grad(g,-18,-18,18,15,['#d4e4ea','#657987','#203343']);
      if(id==='robot_scout'){rr(-15,-15,30,24,8,metal);rr(-9,-10,18,10,3,'#112638');ellipse(g,0,-5,4,4,col);for(const side of [-1,1]){rr(side*15-5,-7,10,10,3,'#344b5c');ellipse(g,side*15,6,4,2,col);}}
      else if(id==='robot_rover'){rr(-19,3,38,11,4,'#283441');for(let j=-1;j<=1;j++)ellipse(g,j*11,8,4,4,'#8c9da8');rr(-15,-10,30,16,4,metal);rr(-10,-19,20,11,3,'#344c5e');ellipse(g,4,-13,4,4,col);}
      else{for(const side of [-1,1])for(let j=0;j<3;j++){g.strokeStyle='#8b9ba8';g.lineWidth=3;g.beginPath();g.moveTo(side*9,-6+j*4);g.lineTo(side*18,-11+j*7+Math.sin(time*8+j)*2);g.lineTo(side*23,9+j*2);g.stroke();}rr(-12,-13,24,19,6,metal);rr(-7,-10,14,8,3,'#1e2e45');ellipse(g,0,-6,4,3,col);}
    }else if(id==='orb'){rr(-13,-11,26,20,9,grad(g,-10,-10,12,10,['#e9ffff','#78a9df','#284368']));rr(-8,-6,16,10,4,'#111d3e');ellipse(g,2,-1,3,3,'#91fff7');g.strokeStyle='#7de4fa';g.lineWidth=2;g.beginPath();g.arc(0,-10,15,3.5,5.8);g.stroke();star(g,-13,4,2,'#d9ffff');}
    else if(id==='phoenix'){const flap=Math.sin(time*9)*5;for(const side of [-1,1]){g.save();g.scale(side,1);shape(g,[[0,5],[13,-11-flap],[20,-7-flap],[17,6],[7,10]],grad(g,0,9,20,-10,['#bb3c2c','#ff9c38','#fff3a0']),ink,1.4);g.restore();}shape(g,[[-5,7],[-12,17],[0,13],[5,18],[7,5]],'#ef6c2e',ink);rr(-8,-10,16,20,8,grad(g,0,-10,0,10,['#fff2a0','#ff8329','#c93b23']));shape(g,[[2,-5],[12,-2],[3,1]],'#ffe2a0',ink);ellipse(g,3,-5,1.6,1.6,ink);star(g,-10,9,2,'#ffdf91');}
    else{const tiger=id==='tiger',fox=id==='fox',a=tiger?'#793ad3':fox?'#96d9f7':'#39bc91',b=tiger?'#d5a2ff':fox?'#f2ffff':'#c6ffbd';g.strokeStyle=ink;g.lineWidth=5;g.beginPath();g.moveTo(-9,5);g.quadraticCurveTo(-24,0,-19,-9+Math.sin(time*5)*3);g.stroke();g.strokeStyle=a;g.lineWidth=3;g.stroke();for(let i=0;i<2;i++)rr(-10+i*12,6+Math.sin(time*8+i*3),7,7,3,a);rr(-14,-5,26,15,7,grad(g,-13,-5,12,10,[b,a]));if(id==='dragonling'){for(const side of [-1,1]){g.save();g.scale(side,1);shape(g,[[1,3],[11,-14],[18,-7],[13,-4],[15,3]],'#6df1be',ink);g.restore();}}for(const xx of [-8,8]){if(tiger){ellipse(g,xx,-13,5,5,ink);ellipse(g,xx,-13,3.5,3.5,a);ellipse(g,xx,-13,1.8,1.8,'#f4c0ed');}else shape(g,[[xx-5,-8],[xx,-21],[xx+5,-8]],a,ink);}rr(-12,-15,24,21,9,grad(g,-10,-15,10,5,[b,a]));ellipse(g,0,1,8,4,b);for(const xx of [-5,5]){ellipse(g,xx,-6,2.5,3,ink);ellipse(g,xx+.6,-7,1,1,'#fff');}ellipse(g,0,-1,2,1.4,'#292138');if(tiger){for(const xx of [-7,0,7])shape(g,[[xx-2,-14],[xx+2,-14],[xx,-9]],'#40206b',null);for(const side of [-1,1])for(let j=0;j<2;j++)shape(g,[[side*11,-3+j*4],[side*7,-2+j*4],[side*11,0+j*4]],'#40206b',null);}if(fox)ellipse(g,-19,-9+Math.sin(time*5)*3,3,4,'#f1ffff');}
    g.restore();
  }
  const CSS = `
    .ss-shop{color:#edf4fb;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;max-width:860px;margin:auto;box-sizing:border-box}
    .ss-shop *{box-sizing:border-box}.ss-shop [hidden]{display:none!important}.ss-shop button{font:inherit;touch-action:manipulation;cursor:pointer}
    .ss-shop-head{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:12px}
    .ss-shop-kicker{font:10px ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:1.8px;color:#69e4d2;margin-bottom:5px}
    .ss-shop-title{font-size:clamp(22px,5vw,30px);font-weight:800;letter-spacing:-.8px;margin:0}
    .ss-shop-balance{padding:10px 14px;border:1px solid #5b543a;border-radius:12px;background:#29281f;min-width:105px;text-align:right;flex-shrink:0}
    .ss-shop-balance strong{color:#f6c875;display:block;font:700 23px ui-monospace,SFMono-Regular,Consolas,monospace}
    .ss-shop-balance span{display:block;color:#c9c8b8;font:9px ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:1px;margin-top:3px}
    .ss-shop-look{display:flex;align-items:center;gap:17px;padding:0 14px;background:linear-gradient(110deg,#132938,#112030);border:1px solid #2a485b;border-radius:12px;margin-bottom:13px;min-width:0}
    .ss-shop-look canvas{width:146px;height:auto;flex:0 0 146px;display:block;filter:drop-shadow(0 8px 16px rgba(0,0,0,.28))}.ss-shop-look-copy{min-width:0}.ss-shop-look small{font:9px ui-monospace,SFMono-Regular,Consolas,monospace;color:#69e4d2;letter-spacing:1px}.ss-shop-look strong{display:block;font-size:14px;margin:5px 0 3px;overflow-wrap:anywhere}.ss-shop-look p{font-size:10px;color:#93aebf;line-height:1.55;margin:0}
    .ss-shop-intro{font-size:11px;line-height:1.6;color:#99adbd;margin:0 0 13px}
    .ss-shop-tabs{display:flex;gap:6px;border-bottom:1px solid #2a4052;padding-bottom:10px;margin-bottom:12px;flex-wrap:wrap}
    .ss-shop-tab{border:1px solid #2f485b;border-radius:7px;background:#132333;color:#a0b9c9;padding:9px 13px;font-size:11px!important;flex:1;min-width:0;white-space:nowrap}
    .ss-shop-tab.is-active{color:#c8fff1;background:#173a35;border-color:#63b9a5;font-weight:700}.ss-shop-tab span{opacity:.7;font-size:10px;margin-left:4px}
    .ss-shop-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
    .ss-shop-card{min-width:0;border:1px solid #35566f;background:linear-gradient(180deg,#132333,#101c2a);border-radius:14px;padding:11px;overflow:hidden;position:relative;display:flex;flex-direction:column;box-shadow:0 8px 20px rgba(0,0,0,.18)}
    .ss-shop-card.is-equipped{border-color:#69e4d2;background:linear-gradient(155deg,#17302f,#101d2b 70%);box-shadow:inset 0 0 0 1px #69e4d221}
    .ss-shop-tag{font:8px ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.6px;color:#9aafbf;height:13px;position:absolute;top:11px;left:11px}
    .ss-shop-card.is-equipped .ss-shop-tag{color:#69e4d2}.ss-shop-card canvas{display:block;width:100%;height:auto;aspect-ratio:180/106;max-width:218px;align-self:center;margin:5px 0 1px;filter:drop-shadow(0 6px 12px rgba(0,0,0,.22))}
    .ss-shop-card h3{font-size:12px;font-weight:700;line-height:1.4;margin:0 0 4px;color:#edf4fb}
    .ss-shop-card p{color:#8da5b7;font-size:10px;line-height:1.5;margin:0 0 10px;min-height:30px;flex:1}
    .ss-shop-action{width:100%;min-height:35px;border:1px solid #345669;border-radius:7px;background:#193346;color:#ddf5f6;font-size:11px!important;font-weight:700!important;padding:6px 4px;transition:background .15s,border-color .15s}
    .ss-shop-action:hover:not(:disabled){background:#24465a;border-color:#6bc5c7}.ss-shop-action:focus-visible,.ss-shop-done:focus-visible,.ss-shop-tab:focus-visible{outline:2px solid #f6c875;outline-offset:3px}
    .ss-shop-action:disabled{cursor:default;background:#172431;border-color:#263b4c;color:#6e8799}.ss-shop-card.is-equipped .ss-shop-action{color:#8cebdc;background:#183b35;border-color:#3a685d}
    .ss-upgrade-toggle{display:flex;align-items:center;gap:9px;margin:0 0 12px;font-size:12px;color:#b6d5d9}.ss-upgrade-toggle input{accent-color:#69e4d2}.ss-shop-tab{flex:1 1 auto}
    .ss-shop-status{min-height:20px;font-size:12px;line-height:1.5;color:#b5eadd;margin:13px 0 6px}
    .ss-shop-warning{font-size:11px;line-height:1.5;color:#f6c875;border-left:2px solid #f6c875;padding:7px 10px;background:#302a1e;border-radius:0 6px 6px 0;margin:8px 0}
    .ss-shop-footer{border-top:1px solid #263b4c;margin-top:5px;padding-top:12px;display:flex;align-items:center;justify-content:space-between;gap:12px}
    .ss-shop-earn{font-size:10px;line-height:1.7;color:#8da5b7}.ss-shop-earn b{color:#beced6;font-weight:600}.ss-shop-done{border:1px solid #345064;background:#192b3c;color:#edf4fb;border-radius:8px;padding:9px 16px;font-size:12px!important;flex-shrink:0}
    @media(max-width:560px){.ss-shop-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.ss-shop-card{padding:9px}.ss-shop-intro{font-size:10px}.ss-shop-balance{padding:8px 10px;min-width:90px}.ss-shop-look{gap:9px;padding:0 7px}.ss-shop-look canvas{width:96px;flex-basis:96px}.ss-shop-look strong{font-size:12px}.ss-shop-look p{font-size:9px}.ss-shop-tab{padding:9px 6px;font-size:10px!important}.ss-shop-tab span{margin-left:2px}.ss-shop-head{gap:9px}.ss-shop-card p{font-size:9px;min-height:40px}.ss-shop-action{font-size:10px!important}.ss-shop-kicker{font-size:9px;letter-spacing:1px}}
    .ss-shop-tab.ss-armor-tab{color:#eed6a5;border-color:#826a3d;background:#2a261f}.ss-shop-tab.ss-armor-tab.is-active{color:#fff3cf;background:#514026;border-color:#e7bf74}
    .ss-shop-card.ss-armor-card{border-color:color-mix(in srgb,var(--armor-accent) 42%,#263749);padding:12px;background:linear-gradient(155deg,#182a38,#101925 80%);box-shadow:inset 0 2px 0 color-mix(in srgb,var(--armor-accent) 52%,transparent),0 8px 24px #0005}
    .ss-armor-card.is-equipped{border-color:#70e1cb;box-shadow:inset 0 0 0 1px #70e1cb}
    .ss-armor-card canvas{aspect-ratio:4/3;max-width:none;margin:16px 0 7px;border:1px solid #283c4d;border-radius:8px;filter:none}
    .ss-armor-card h3{font-size:15px!important;margin:0 0 5px!important}
    .ss-armor-card .ss-armor-rarity{position:absolute;top:11px;right:11px;font:8px monospace;letter-spacing:.5px;color:var(--armor-accent)}
    .ss-armor-desc{font-size:11px;line-height:1.45;color:#a3b8c9;display:block;min-height:32px;margin:0 0 8px;flex:1}
    .ss-armor-rotate{padding:6px;margin:0 0 7px;background:#102030;border:1px solid #31485b;color:#b7cfdf;border-radius:6px;font-size:10px!important}
    .ss-armor-card .ss-shop-action:not(:disabled){background:linear-gradient(135deg,#223a4a,#253444);border-color:var(--armor-accent)}
    @media(max-width:560px){.ss-armor-card h3{font-size:12px!important}.ss-armor-desc{font-size:10px;min-height:42px}.ss-shop-card.ss-armor-card{padding:8px}.ss-armor-card .ss-armor-rarity{top:8px;right:8px;font-size:7px}}
    @media(prefers-reduced-motion:reduce){.ss-shop-action{transition:none}}
  `;


  /* Premium sets are complete suits, not outfits layered over another character. */
  function drawPremiumCrew(ctx,p,skin,time=0,walk=0) {
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
    const ink='#071827',glow=skin.light,metal=skin.metal,suit=skin.color,dark=skin.dark;
    const plate=(pts,color,edge=ink,lw=2.6)=>{
      ctx.beginPath();pts.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));
      ctx.closePath();ctx.fillStyle=color;ctx.fill();if(edge){ctx.lineWidth=lw;ctx.strokeStyle=edge;ctx.stroke();}
    };
    const grad=(x0,y0,x1,y1,c1,c2)=>{
      const v=ctx.createLinearGradient(x0,y0,x1,y1);v.addColorStop(0,c1);v.addColorStop(1,c2);return v;
    };
    const limb=(x,y,w,h,color)=>{
      fillRound(ctx,x,y,w,h,4,color);
      ctx.strokeStyle=ink;ctx.lineWidth=2.5;rounded(ctx,x,y,w,h,4);ctx.stroke();
    };
    // Single connected suit silhouette: backpack, legs and shoulders.
    limb(-21,-12,43,33,dark);
    for(const [x,phase] of [[-13,walk],[3,-walk]]) {
      limb(x,8+phase,12,21,suit);
      fillRound(ctx,x+1,21+phase,10,5,2,metal);
    }
    limb(-27,-5,14,24,grad(-27,-5,-10,18,metal,dark));
    limb(13,-5,15,24,grad(13,-5,28,18,suit,dark));
    plate([[-25,-13],[-13,-19],[-7,-7],[-17,5],[-27,2]],metal);
    plate([[12,-19],[25,-12],[29,0],[17,4],[7,-7]],metal);
    plate([[-17,-18],[0,-23],[17,-18],[20,8],[12,21],[-12,21],[-20,8]],grad(-16,-19,18,22,suit,dark));
    plate([[-12,1],[12,1],[11,16],[-11,16]],dark,metal,1.5);
    fillRound(ctx,-7,4,14,9,2,metal);
    fillRound(ctx,-5,6,10,5,1,glow);
    // Full helmet is part of this armor, with no legacy visor or hat drawn over it.
    plate([[-11,-25],[14,-25],[24,-16],[24,-3],[18,2],[-7,2],[-13,-6]],grad(-13,-25,25,2,metal,dark));
    plate([[-7,-18],[18,-19],[21,-13],[21,-6],[1,-4],[-8,-9]],grad(1,-19,19,1,'#e1f8ff',skin.visor),ink,2.2);
    plate([[-7,-18],[2,-20],[6,-16],[-4,-8]],'#ffffff83',null,0);
    ctx.strokeStyle=glow;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(18,0);ctx.stroke();
    if(skin.style==='ronin'||skin.style==='eclipse'){
      plate([[-3,-25],[0,-34],[5,-31],[10,-25]],metal,dark,1.4);
      plate([[-16,-16],[-24,-25],[-19,-23],[-9,-18]],suit,dark,1.6);
    }
    if(skin.style==='glacier') {
      plate([[-22,-13],[-23,-29],[-15,-20],[-10,-16]],'#ccecf3',dark,1.2);
      plate([[18,-15],[23,-28],[28,-20],[27,-10]],'#cdeef8',dark,1.2);
    }
    if(skin.style==='abyss') {
      ctx.beginPath();ctx.arc(0,6,4,0,Math.PI*2);ctx.fillStyle=glow;ctx.fill();
      ctx.lineWidth=2;ctx.strokeStyle=metal;ctx.stroke();
    }
    if(skin.style==='ghost'){fillRound(ctx,-2,-27,17,3,1,glow);fillRound(ctx,15,-16,5,5,2,dark);}
    fillRound(ctx,-25,2,4,4,1,glow);fillRound(ctx,22,2,4,4,1,glow);
    // Companions may follow the player; armor itself never mixes with hats or wings.
    if(!p.separatePet)drawPet(ctx,p.pet||'none',39,15,.72,time);
    ctx.restore();
  }

  function drawCrew(ctx,p,time=0,walk=0){
    const base=/^#[0-9a-f]{6}$/i.test(p.color||'')?p.color:'#69e4d2',ink='#101523';
    const skin=skinCatalog.find(s=>s.id===p.skin)||skinCatalog[0],color=p.skin&&p.skin!=='classic'?skin.color:base;
    if(skin.armor3d){drawPremiumCrew(ctx,p,skin,time,walk);return;}
    const hideExtras=!!skin.armor3d,hatId=hideExtras?'none':(p.hat||'none'),accessoryId=hideExtras?'none':(p.accessory||'none');
    const outline=(x,y,w,h,r,c)=>{rounded(ctx,x,y,w,h,r);ctx.fillStyle=c;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=2.9;ctx.stroke();};
    const shade=(c,x,y,w,h,r)=>fillRound(ctx,x,y,w,h,r,c);
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
    drawAccessory(ctx,accessoryId,0,0,1,time,false);
    outline(-23,-9,13,29,6,base);shade('#0004',-22,5,10,14,4);
    for(const [x,dy] of [[-13,walk],[3,-walk]]){outline(x,7+dy,12,19,5,color);shade('#0004',x+2,18+dy,8,6,3);}
    outline(-17,-24,34,44,15,color);
    shade('#0003',-14,3,29,15,8);
    drawSkin(ctx,p.skin||'classic',0,0,1.04,base,time);
    ctx.save();rounded(ctx,-16,-23,32,42,14);ctx.clip();
    const sh=ctx.createLinearGradient(-16,-20,16,18);sh.addColorStop(0,'#ffffff25');sh.addColorStop(.48,'#ffffff00');sh.addColorStop(1,'#00000055');ctx.fillStyle=sh;ctx.fillRect(-17,-24,34,44);ctx.restore();
    ctx.strokeStyle=ink;ctx.lineWidth=2.9;rounded(ctx,-17,-24,34,44,15);ctx.stroke();
    const visor=ctx.createLinearGradient(0,-19,18,0);visor.addColorStop(0,'#dffcff');visor.addColorStop(.2,'#abebf6');visor.addColorStop(.7,'#5797c0');visor.addColorStop(1,'#31546f');
    if(skin.armor3d){
      const slim=skin.style==='ghost'||skin.style==='ronin'||skin.style==='eclipse';
      outline(-6,-18,29,22,slim?4:10,skin.metal);
      const av=ctx.createLinearGradient(0,-17,18,2);av.addColorStop(0,'#ecfbff');av.addColorStop(.24,skin.visor);av.addColorStop(1,skin.dark);
      outline(-4,slim?-13:-15,25,slim?9:16,slim?2:8,av);
      shade(skin.light,0,slim?-10:-13,12,2,1);
      if(slim)shade(skin.color,0,-2,17,5,2);
    }else{outline(-5,-17,28,20,9,visor);shade('#eaffffcc',-1,-14,15,5,3);shade('#152f4b55',0,-1,18,3,2);}
    drawAccessory(ctx,accessoryId,0,0,1,time,true);
    drawHat(ctx,hatId,0,-23,1,time);
    if(!p.separatePet)drawPet(ctx,p.pet||'none',39,15,.72,time);
    ctx.restore();
  }

  
  function preview(canvas, skinId, hatId, baseColor = '#69e4d2', accessoryId='none',petId='none',time=0) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if(global.Starship3D?.armorPreview?.(canvas,skinId,baseColor,!!canvas._armorBack))return;
    canvas._armorKey=null;
    canvas.width = 360; canvas.height = 212;
    ctx.scale(2, 2);
    ctx.fillStyle = '#0b1622'; rounded(ctx, 4, 11, 172, 92, 10); ctx.fill();
    ctx.strokeStyle = '#1c3040'; ctx.lineWidth = .6;
    for (let i = 17; i < 172; i += 24) { ctx.beginPath(); ctx.moveTo(i, 12); ctx.lineTo(i, 103); ctx.stroke(); }
    for (let i = 29; i < 103; i += 24) { ctx.beginPath(); ctx.moveTo(4, i); ctx.lineTo(176, i); ctx.stroke(); }
    ellipse(ctx, 90, 94, 31, 5, '#08111b');
    ctx.save(); ctx.translate(86, 66); ctx.scale(.88,.88);
    drawCrew(ctx,{skin:skinId,hat:hatId,accessory:accessoryId,pet:petId,color:baseColor},time,0);
    ctx.restore();
  }
  function upgradePreview(canvas,item,level){const g=canvas.getContext('2d');canvas.width=360;canvas.height=212;g.scale(2,2);g.fillStyle='#0b1622';rounded(g,4,11,172,92,10);g.fill();g.strokeStyle=item.color;g.lineWidth=2;g.fillStyle=item.color;g.font='bold 30px system-ui';g.textAlign='center';g.fillText({boots:'↟',scanner:'◎',cooldown:'⚡',sabotage:'⌁',meeting:'!'}[item.id],90,51);for(let i=0;i<3;i++){fillRound(g,44+i*32,63,28,6,3,i<level?item.color:'#284052');}g.font='bold 11px system-ui';g.fillStyle='#c4d9e7';g.fillText(level?item.effect[level-1]:'NOT INSTALLED',90,87);}
  function mount(container, options = {}) {
    if (!container || typeof container.appendChild !== 'function') throw new TypeError('Market mount requires a DOM container.');
    const document = container.ownerDocument;
    if (!document.getElementById('starship-shop-style')) {
      const style = document.createElement('style'); style.id = 'starship-shop-style'; style.textContent = CSS;
      (document.head || document.documentElement).appendChild(style);
    }
    const root = document.createElement('section'); root.className = 'ss-shop';
    root.setAttribute('aria-label', 'Equipment and upgrade market');
    root.innerHTML = '<header class="ss-shop-head"><div><div class="ss-shop-kicker">STARSHIP MARKET</div><h2 class="ss-shop-title">Market</h2></div><div class="ss-shop-balance"><strong></strong><span>GAME CREDITS</span></div></header><div class="ss-shop-look"><canvas role="img" aria-label="Your equipped skin and hat"></canvas><div class="ss-shop-look-copy"><small>YOUR CURRENT LOOK</small><strong></strong><p>Your suit color stays visible on your boots, backpack, and shoulder markers.</p></div></div><p class="ss-shop-intro">Equip a complete legendary outfit, or mix a skin, hat, accessory and pet. Upgrade your abilities with mission credits. Upgrades are active in Solo only, for fair multiplayer. Your purchases stay in this browser.</p><div class="ss-shop-tabs" role="tablist" aria-label="Market categories"><button type="button" class="ss-shop-tab" role="tab" data-action="tab" data-tab="outfits">Outfits <span></span></button><button type="button" class="ss-shop-tab" role="tab" data-action="tab" data-tab="pets">Pets <span></span></button><button type="button" class="ss-shop-tab ss-armor-tab" role="tab" data-action="tab" data-tab="armor">3D Armor <span></span></button><button type="button" class="ss-shop-tab" role="tab" data-action="tab" data-tab="skins">Skins <span></span></button><button type="button" class="ss-shop-tab" role="tab" data-action="tab" data-tab="hats">Hats <span></span></button><button type="button" class="ss-shop-tab" role="tab" data-action="tab" data-tab="accessories">Accessories <span></span></button><button type="button" class="ss-shop-tab" role="tab" data-action="tab" data-tab="upgrades">Upgrades <span></span></button><button type="button" class="ss-shop-tab" role="tab" data-action="tab" data-tab="owned">My locker <span></span></button></div><label class="ss-upgrade-toggle" hidden><input type="checkbox"> Solo upgrades</label><div class="ss-shop-grid" role="tabpanel" aria-label="Market items"></div><p class="ss-shop-status" role="status" aria-live="polite"></p><p class="ss-shop-warning" role="status" hidden></p><footer class="ss-shop-footer"><div class="ss-shop-earn"><b>+10</b> crew task &nbsp; <b>+15</b> repair<br><b>+60</b> round won &nbsp; <b>+20</b> round lost</div><button type="button" class="ss-shop-done" data-action="close">Done</button></footer>';
    const grid = root.querySelector('.ss-shop-grid');
    const status = root.querySelector('.ss-shop-status');
    const balance = root.querySelector('.ss-shop-balance strong');
    const notice = root.querySelector('.ss-shop-warning');
    const outfit = root.querySelector('.ss-shop-look canvas');
    const outfitName = root.querySelector('.ss-shop-look strong');
    const baseColor = /^#[0-9a-f]{6}$/i.test(options.color || '') ? options.color : '#69e4d2';
    const items = [...outfitCatalog.map(item=>({...item,kind:"outfit"})),...petCatalog.map(item=>({...item,kind:"pet"})),...skinCatalog.map(item => ({ ...item, kind:'skin' })), ...catalog.map(item => ({ ...item, kind:'hat' })), ...accessoryCatalog.map(item=>({...item,kind:'accessory'})), ...upgradeCatalog.map(item=>({...item,kind:'upgrade'}))];
    const cards = new Map();
    const toggle=root.querySelector('.ss-upgrade-toggle');const checkbox=toggle.querySelector('input');checkbox.addEventListener('change',()=>setUpgradesEnabled(checkbox.checked));
    let selectedTab = 'armor', disposed = false;
    for (const item of items) {
      const card = document.createElement('article'); card.className = 'ss-shop-card'; card.dataset.kind = item.kind;
      const tag = document.createElement('span'); tag.className = 'ss-shop-tag';
      const canvas = document.createElement('canvas'); canvas.setAttribute('aria-label', item.name + ' preview'); canvas.setAttribute('role', 'img');
      const name = document.createElement('h3'); name.textContent = item.name;
      
      const button = document.createElement('button'); button.type = 'button'; button.className = 'ss-shop-action'; button.dataset.item = item.id; button.dataset.kind = item.kind;
      if(item.armor3d){
        card.classList.add('ss-armor-card');card.style.setProperty('--armor-accent',item.light);
        const rarity=document.createElement('span');rarity.className='ss-armor-rarity';rarity.textContent=item.rarity;
        const desc=document.createElement('span');desc.className='ss-armor-desc';desc.textContent=item.description;
        const rotate=document.createElement('button');rotate.type='button';rotate.className='ss-armor-rotate';rotate.dataset.action='rotate';rotate.dataset.item=item.id;rotate.textContent='↻ Rear view';rotate.setAttribute('aria-label','Switch '+item.name+' preview to rear view');
        card.append(tag,rarity,canvas,name,desc,rotate,button);
      }else card.append(tag,canvas,name,button);
      grid.append(card);
      cards.set(item.kind + ':' + item.id, { card, tag, button, canvas });
    }
    function render(next = profile()) {
      balance.textContent = next.coins.toLocaleString('en-US');
      const skinName = skinCatalog.find(item => item.id === next.equippedSkin).name;
      const hatName = catalog.find(item => item.id === next.equipped).name;
      outfitName.textContent = skinName + (next.equipped === 'none' ? '' : ' + ' + hatName)+(next.equippedAccessory==='none'?'':' + '+accessoryCatalog.find(i=>i.id===next.equippedAccessory).name);
      outfitName.textContent+=(next.equippedPet==='none'?'':' + '+petCatalog.find(i=>i.id===next.equippedPet).name);
      preview(outfit, next.equippedSkin, next.equipped, baseColor,next.equippedAccessory,next.equippedPet,performance.now()/1000);
      toggle.hidden=selectedTab!=="upgrades";checkbox.checked=next.upgradesEnabled;
      for (const tab of root.querySelectorAll('[data-action="tab"]')) {
        const active = tab.dataset.tab === selectedTab;
        tab.classList.toggle('is-active', active); tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1;
        tab.querySelector('span').textContent = tab.dataset.tab==='outfits'?outfitCatalog.length:tab.dataset.tab==='pets'?petCatalog.length:tab.dataset.tab==='armor'?skinCatalog.filter(i=>i.armor3d).length:tab.dataset.tab === 'skins' ? skinCatalog.filter(i=>!i.armor3d).length : tab.dataset.tab === 'hats' ? catalog.length : tab.dataset.tab==='accessories'?accessoryCatalog.length:tab.dataset.tab==='upgrades'?upgradeCatalog.length:next.ownedSkins.length + next.owned.length+next.ownedAccessories.length+next.ownedPets.length+Object.values(next.upgradeLevels).filter(n=>n>0).length;
      }
      for (const item of items) {
        const { card, tag, button, canvas } = cards.get(item.kind + ':' + item.id);
        const isSkin = item.kind === 'skin',isHat=item.kind==='hat',isAcc=item.kind==='accessory',isUpgrade=item.kind==='upgrade';
        if(item.kind==='outfit'){const cost=outfitCost(item.id),active=next.equippedSkin===item.skin&&next.equipped===item.hat&&next.equippedAccessory===item.accessory&&next.equippedPet===item.pet;card.hidden=selectedTab!=='outfits';card.classList.toggle('is-equipped',active);tag.textContent=active?'EQUIPPED':cost===0?'FREE / OWNED SET':'LEGENDARY SET';tag.style.color='#edce87';button.disabled=active||next.coins<cost;button.dataset.action='outfit';button.textContent=active?'Equipped':cost===0?'Equip full outfit':'Unlock full outfit · '+cost+' CR';if(!card.hidden)preview(canvas,item.skin,item.hat,baseColor,item.accessory,item.pet,performance.now()/1000);continue;}
        if(item.kind==='pet'){const owned=next.ownedPets.includes(item.id),active=next.equippedPet===item.id;card.hidden=selectedTab!=='pets'&&!(selectedTab==='owned'&&owned);card.classList.toggle('is-equipped',active);tag.textContent=active?'EQUIPPED':owned?'OWNED PET':item.price+' CR';button.dataset.action=owned?'equip':'buy';button.disabled=active||(!owned&&next.coins<item.price);button.textContent=active?'Equipped':owned?'Equip pet':'Adopt · '+item.price+' CR';if(!card.hidden)preview(canvas,next.equippedSkin,next.equipped,baseColor,next.equippedAccessory,item.id,performance.now()/1000);continue;}
        if(isUpgrade){const level=next.upgradeLevels[item.id],cost=upgradePrice(item.id);card.hidden=selectedTab!=='upgrades'&&!(selectedTab==='owned'&&level>0);card.classList.toggle('is-equipped',level>0);tag.textContent='LEVEL '+level+' / 3';button.disabled=level===3||next.coins<cost;button.dataset.action='upgrade';button.textContent=level===3?'MAX LEVEL':next.coins<cost?'Need '+(cost-next.coins)+' more':'Upgrade to Lv.'+(level+1)+' · '+cost+' CR';button.setAttribute('aria-label','Upgrade '+item.name);if(!card.hidden)upgradePreview(canvas,item,level);continue;}
        const isOwned = (isSkin ? next.ownedSkins : isHat?next.owned:next.ownedAccessories).includes(item.id), isEquipped = (isSkin ? next.equippedSkin : isHat?next.equipped:next.equippedAccessory) === item.id;
        card.hidden = selectedTab === 'owned' ? !isOwned : selectedTab!==(item.armor3d?'armor':({skin:'skins',hat:'hats',accessory:'accessories'}[item.kind]));
        card.classList.toggle('is-equipped', isEquipped);
        tag.textContent = isEquipped ? 'EQUIPPED · ' + item.kind.toUpperCase() : isOwned ? 'OWNED · ' + item.kind.toUpperCase() : item.price + ' CREDITS';
        button.disabled = isEquipped || !isOwned && next.coins < item.price;
        button.dataset.action = isOwned ? 'equip' : 'buy';
        button.textContent = isEquipped ? 'Equipped' : isOwned ? 'Equip' : next.coins < item.price ? 'Need ' + (item.price - next.coins) + ' more' : 'Buy & equip · ' + item.price;
        button.setAttribute('aria-label', isEquipped ? item.name + ', equipped' : isOwned ? 'Equip ' + item.name : 'Buy and equip ' + item.name + ' for ' + item.price + ' credits');
        if (!card.hidden) preview(canvas, isSkin ? item.id : next.equippedSkin, isHat ? item.id : next.equipped, baseColor,isAcc?item.id:next.equippedAccessory,next.equippedPet,performance.now()/1000);
      }
      notice.hidden = !warning; notice.textContent = warning;
    }
    function click(event) {
      const button = event.target.closest('button[data-action]');
      if (!button || !root.contains(button) || button.disabled) return;
      const action = button.dataset.action;
      if (action === 'close') { if (typeof options.onClose === 'function') options.onClose(); return; }
      if (action === 'tab') { selectedTab = button.dataset.tab; render(); return; }
      if (action === 'rotate') {
        const entry=cards.get('skin:'+button.dataset.item);if(!entry)return;
        entry.canvas._armorBack=!entry.canvas._armorBack;
        button.textContent=entry.canvas._armorBack?'↻ Front view':'↻ Rear view';
        button.setAttribute('aria-label','Switch model preview to '+(entry.canvas._armorBack?'front':'rear')+' view');
        render();return;
      }
      const id = button.dataset.item, isSkin = button.dataset.kind === 'skin',isAcc=button.dataset.kind==='accessory';
      if(action==='outfit'){const result=wearOutfit(id);status.textContent=result.message;if(result.ok&&options.onEquip)options.onEquip(equipped,profile());return;}
      if(button.dataset.kind==='pet'){let result=action==='buy'?buyPet(id):{ok:true};if(result.ok)result=equipPet(id);status.textContent=result.message;if(result.ok&&options.onEquip)options.onEquip(equipped,profile());return;}
      if(action==='upgrade'){status.textContent=buyUpgrade(id).message;return;}
      const purchase = isSkin ? buySkin : isAcc?buyAccessory:buy, wear = isSkin ? equipSkin : isAcc?equipAccessory:equip;
      let result;
      if (action === 'buy') {
        result = purchase(id);
        if (result.ok) { wear(id); result.message += ' Equipped for your next round.'; }
      } else result = wear(id);
      status.textContent = result.message;
      if (result.ok && typeof options.onEquip === 'function') options.onEquip(equipped, profile());
    }
    function navigateTabs(event) {
      const tab = event.target.closest('[data-action="tab"]');
      if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const tabs = [...root.querySelectorAll('[data-action="tab"]')], index = tabs.indexOf(tab);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      selectedTab = tabs[next].dataset.tab; render(); tabs[next].focus();
    }
    root.addEventListener('click', click); root.addEventListener('keydown', navigateTabs);
    const unsubscribe = subscribe(next => { if (!disposed) { render(next); if (typeof options.onChange === 'function') options.onChange(next); } });
    render();
    status.textContent = "";
    container.appendChild(root);
    const animation=setInterval(()=>{if(disposed||!root.isConnected)return;const p=profile(),t=performance.now()/1000;preview(outfit,p.equippedSkin,p.equipped,baseColor,p.equippedAccessory,p.equippedPet,t);for(const item of items){const {card,canvas}=cards.get(item.kind+':'+item.id);if(card.hidden||item.kind==='upgrade')continue;const a=item.kind==='outfit';preview(canvas,a?item.skin:item.kind==='skin'?item.id:p.equippedSkin,a?item.hat:item.kind==='hat'?item.id:p.equipped,baseColor,a?item.accessory:item.kind==='accessory'?item.id:p.equippedAccessory,a?item.pet:item.kind==='pet'?item.id:p.equippedPet,t);}},150);
    return function cleanup() {
      if (disposed) return;
      disposed = true; clearInterval(animation); unsubscribe(); root.removeEventListener('click', click); root.removeEventListener('keydown', navigateTabs); root.remove();
    };
  }

  // Persist the initial/sanitized profile once, including the first-visit grant.
  save();
  global.StarshipShop = Object.freeze({
    rankInfo,buyWeapon,customizeWeapon,completeChapter,catalog, skinCatalog, accessoryCatalog, petCatalog, outfitCatalog, wearOutfit, outfitCost, buyPet, equipPet, upgradeCatalog, profile, buy, equip, buySkin, equipSkin,buyAccessory,equipAccessory,buyUpgrade,upgradePrice,setUpgradesEnabled, reward, rewardTask, rewardRepair, rewardRound,
    drawHat, drawSkin, drawAccessory, drawCrew, drawPet, mount, subscribe,
    storageStatus: () => ({ available: storageAvailable, warning })
  });
})(typeof window !== 'undefined' ? window : globalThis);




