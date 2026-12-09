/* GOOD v3 inventory model. No network requests or storage side effects. */
(function(global){
'use strict';
const slots=['flower','plume','sands','goblet','circlet'];
const stat={hp:'HP',hp_:'HP%',atk:'ATK',atk_:'ATK%',def:'DEF',def_:'DEF%',eleMas:'EM',enerRech_:'ER',critRate_:'CRIT Rate',critDMG_:'CRIT DMG',heal_:'Healing'};
const canon=s=>String(s||'').normalize('NFKD').replace(/[^a-z0-9]/gi,'').toLowerCase();
const human=s=>String(s||'').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/([A-Z])([A-Z][a-z])/g,'$1 $2');
const label=s=>stat[s]||(/_dmg_$/.test(s)?human(s.slice(0,-5)).replace(/^./,c=>c.toUpperCase())+' DMG':human(s.replace(/_$/,'%')));
const round=v=>Math.round(v*10)/10;
const cv=a=>round(a.subs.reduce((n,[k,v])=>n+(k==='CRIT Rate'?2*v:k==='CRIT DMG'?v:0),0));
function normalize(raw,roster=[],oldBuilds=[],metadata={}){
  if(!raw||raw.format!=='GOOD'||!['characters','weapons','artifacts'].every(k=>Array.isArray(raw[k])))throw Error('Expected a GOOD account export with characters, weapons and artifacts.');
  const valid=(x,k)=>typeof x[k]==='string'&&x[k].length>0;
  if(raw.characters.some(c=>!c||!valid(c,'key')||!Number.isFinite(c.level)||!c.talent||!['auto','skill','burst'].every(k=>Number.isFinite(c.talent[k])))||
     raw.weapons.some(w=>!w||!valid(w,'key')||!Number.isFinite(w.level)||!Number.isFinite(w.refinement))||
     raw.artifacts.some(a=>!a||!valid(a,'setKey')||!slots.includes(a.slotKey)||!valid(a,'mainStatKey')||!Number.isFinite(a.level)||!Array.isArray(a.substats)||a.substats.some(s=>!s||!valid(s,'key')||!Number.isFinite(s.value))))throw Error('Malformed character, weapon or artifact entry.');
  if(new Set(raw.characters.map(c=>c.key)).size!==raw.characters.length)throw Error('Duplicate character keys.');
  const names=new Map(roster.map(r=>[canon(r.name),r.name])), oldWeapons=new Map(), oldArts=new Map();
  for(const b of oldBuilds){if(b.weapon)oldWeapons.set(canon(b.weapon),{name:b.weapon,icon:b.weaponIcon,rarity:b.weaponRarity});for(const a of b.arts||[])oldArts.set(canon(a.set)+':'+a.slot,{name:a.set,icon:a.icon});}
  const name=k=>!k?'':/^Traveler/.test(k)?(names.get('traveleraether')||names.get('travelerlumine')||'Traveler'):names.get(canon(k))||metadata.characters?.[k]?.name||human(k);
  const weapons=raw.weapons.map((w,i)=>{const m=oldWeapons.get(canon(w.key))||{},game=metadata.weapons?.[w.key]||{};return {id:'w:'+i,key:w.key,name:game.name||m.name||human(w.key),icon:m.icon??null,image:game.icon??null,rarity:game.rarity??m.rarity??null,level:w.level,ascension:w.ascension??null,refinement:w.refinement,ownerKey:w.location||'',owner:name(w.location),locked:!!w.lock}});
  const artifacts=raw.artifacts.map((a,i)=>{const m=oldArts.get(canon(a.setKey)+':'+a.slotKey)||{},game=metadata.artifacts?.[a.setKey]||{};const v={id:'a:'+i,key:a.setKey,set:game.name||m.name||human(a.setKey),icon:m.icon??null,image:game.icons?.[a.slotKey]??null,slot:a.slotKey,main:label(a.mainStatKey),mainKey:a.mainStatKey,level:a.level,rarity:a.rarity??null,subs:a.substats.map(s=>[label(s.key),s.value]),substatKeys:a.substats.map(s=>s.key),ownerKey:a.location||'',owner:name(a.location),locked:!!a.lock,rolls:Number.isFinite(a.totalRolls)?a.totalRolls:null};v.cv=cv(v);return v});
  const chars=raw.characters.map(c=>({key:c.key,name:name(c.key),element:metadata.characters?.[c.key]?.element??null,rarity:metadata.characters?.[c.key]?.rarity??null,weaponType:metadata.characters?.[c.key]?.weapon??null,image:metadata.characters?.[c.key]?.icon??null,level:c.level,ascension:c.ascension??null,constellation:c.constellation??null,auto:c.talent.auto,skill:c.talent.skill,burst:c.talent.burst}));
  const equippedW=new Map(),equippedA=new Map();for(const w of weapons)if(w.ownerKey)equippedW.set(w.ownerKey,w);
  for(const a of artifacts)if(a.ownerKey){if(!equippedA.has(a.ownerKey))equippedA.set(a.ownerKey,[]);equippedA.get(a.ownerKey).push(a)}
  const builds=chars.map(c=>{
    const location=/^Traveler/.test(c.key)&&!equippedW.has(c.key)?'Traveler':c.key,w=equippedW.get(location),arts=(equippedA.get(location)||[]).slice().sort((a,b)=>slots.indexOf(a.slot)-slots.indexOf(b.slot));
    const sum=k=>round(arts.reduce((n,a)=>n+a.subs.reduce((v,[s,x])=>v+(s===k?x:0),0),0)),sets=new Map();
    for(const a of arts){const v=sets.get(a.key)||{name:a.set,n:0,icon:null};v.n++;if(a.slot==='flower')v.icon=a.icon;sets.set(a.key,v)}
    return {...c,baseStats:baseStats(c,w,metadata),weapon:w?.name??null,weaponKey:w?.key??null,weaponIcon:w?.icon??null,weaponImage:w?.image??null,weaponRarity:w?.rarity??null,weaponLevel:w?.level??null,weaponRefine:w?.refinement??null,arts,sets:[...sets.values()].sort((a,b)=>b.n-a.n),pieces:arts.length,critRate:sum('CRIT Rate'),critDmg:sum('CRIT DMG'),cv:round(2*sum('CRIT Rate')+sum('CRIT DMG')),rolls:arts.reduce((n,a)=>n+(a.rolls||0),0)};
  });
  const warnings=[];const seen=new Set();for(const w of weapons)if(w.ownerKey){if(seen.has(w.ownerKey))warnings.push('Multiple weapons assigned to '+w.ownerKey);seen.add(w.ownerKey)}seen.clear();for(const a of artifacts)if(a.ownerKey){const k=a.ownerKey+':'+a.slot;if(seen.has(k))warnings.push('Duplicate artifact slot '+k);seen.add(k)}
  return {characters:chars,weapons,artifacts,builds,warnings};
}
function baseStats(c,w,metadata){
 const char=metadata.characters?.[c.key]?.stats,weapon=w&&metadata.weapons?.[w.key],curves=metadata.curves;
 const grow=(s,level,ascension,key,table)=>{const v=s?.base?.[key],mult=table?.[level]?.[s?.curve?.[key]],bonus=s?.promotion?.[ascension]?.[key]??0;if(!Number.isFinite(v)||!Number.isFinite(mult)||!s.promotion?.[ascension])return null;return v*mult+bonus};
 const hp=grow(char,c.level,c.ascension,'hp',curves?.characters),atk=grow(char,c.level,c.ascension,'attack',curves?.characters),def=grow(char,c.level,c.ascension,'defense',curves?.characters),weaponAtk=w?grow(weapon?.stats,w.level,w.ascension,'attack',curves?.weapons):0;
 return {hp,attack:atk,defense:def,weaponAttack:weaponAtk,totalBaseAttack:atk!=null&&weaponAtk!=null?atk+weaponAtk:null};
}
function snapshot(model,at=new Date().toISOString()){return {at,characters:model.characters.map(c=>({...c})),weapons:model.weapons.length,artifacts:model.artifacts.length,level90:model.characters.filter(c=>c.level>=90).length,crowns:model.characters.reduce((n,c)=>n+[c.auto,c.skill,c.burst].filter(v=>v>=10).length,0),equippedCV:round(model.builds.reduce((n,c)=>n+c.cv,0)),builds:model.builds.map(b=>({key:b.key,name:b.name,weapon:b.weapon,weaponLevel:b.weaponLevel,weaponRefine:b.weaponRefine,cv:b.cv,pieces:b.pieces,artifactFingerprint:JSON.stringify(b.arts.map(a=>[a.slot,a.key,a.level,a.rarity,a.mainKey,a.subs]))}))}}
function relationships(layout){
 const counts=new Map(),edges=new Map();
 for(const b of layout?.blocks||[])for(const q of b.sq||[]){if(!q.length)continue;const ns=[...new Set([b.hub,...q].filter(Boolean))];for(const n of ns)counts.set(n,(counts.get(n)||0)+1);ns.forEach((a,i)=>ns.slice(i+1).forEach(b=>{const k=JSON.stringify([a,b].sort());edges.set(k,(edges.get(k)||0)+1)}))}
 return {nodes:[...counts].map(([id,n])=>({id,n})),edges:[...edges].map(([k,n])=>{const [source,target]=JSON.parse(k);return {source,target,n}})};
}
function validateLayout(v,roster){const allowed=new Set(roster.map(r=>r.name));const valid=n=>typeof n==='string'&&allowed.has(n);if(!v||!Array.isArray(v.blocks)||!Array.isArray(v.bench)||v.blocks.length>200||v.bench.length>allowed.size||!v.bench.every(valid)||new Set(v.bench).size!==v.bench.length)throw Error('Invalid lineup or bench');const ids=new Set();for(const b of v.blocks){if(!b||!Number.isSafeInteger(b.team)||b.team<1||ids.has(b.team)||!(b.hub===null||valid(b.hub))||!Array.isArray(b.sq)||b.sq.length!==3||b.sq.some(q=>!Array.isArray(q)||q.length>(b.hub?3:4)||!q.every(valid)||new Set(q).size!==q.length||q.includes(b.hub)))throw Error('Invalid block or unknown character');ids.add(b.team)}return JSON.parse(JSON.stringify(v))}
const api={normalize,snapshot,relationships,validateLayout,canon,human,cv};if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.GIModel=api;
})(globalThis);
