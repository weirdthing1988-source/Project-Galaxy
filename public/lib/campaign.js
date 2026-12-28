import {GENERATOR_VERSION,supportsGenerator,startingSystemId,key,distance,system,planet,surface,planetOverview,scanRegion,regionalExit} from './world.js';
export const STARTING_PROBES=8;
export function newCampaign(seed,version=GENERATOR_VERSION) {
 seed=String(seed??"").trim();
 if(!seed||seed.length>100) throw new Error("Seed must contain 1–100 characters.");
 if(!supportsGenerator(version))throw new Error("Unsupported generator version.");
 const home=startingSystemId(seed,version);
 const base={schemaVersion:1,generatorVersion:version,seed,revision:0,location:{systemId:home,planetId:null,q:0,r:0},visits:{[home]:true},changes:{}};
 if(version>=3){base.location.regionId=null;base.probes=STARTING_PROBES;base.surveyed={};base.ship=null;}
 return base;
}
export const regionKey=(planetId,regionId)=>planetId+":"+regionId;
export function tileKey(planetId,q,r,regionId=null){return (regionId?regionKey(planetId,regionId):planetId)+":"+key(q,r)}
export function atShip(state){
 const l=state.location;
 if(!l.planetId)return false;
 if(state.generatorVersion<3)return l.q===0&&l.r===0;
 const s=state.ship;
 return !!s&&s.systemId===l.systemId&&s.planetId===l.planetId&&s.regionId===l.regionId&&s.q===l.q&&s.r===l.r;
}
export function applyCommand(previous,command) {
 if(!supportsGenerator(previous.generatorVersion)) throw new Error("Unsupported generator version.");
 if(!command||typeof command!=="object"||!Number.isSafeInteger(command.revision)||command.revision!==previous.revision) throw new Error("Campaign revision changed; refresh before retrying.");
 const state=structuredClone(previous), loc=state.location, version=state.generatorVersion, regional=version>=3;
 const visit=()=>{if(regional)state.visits[regionKey(loc.planetId,loc.regionId)]=true;state.visits[tileKey(loc.planetId,loc.q,loc.r,loc.regionId)]=true};
 const regionMap=(id=loc.regionId)=>surface(state.seed,loc.systemId,loc.planetId,version,id);
 switch(command.type) {
 case "travel":
   if(loc.planetId) throw new Error("Return to orbit first.");
   if(typeof command.systemId!=="string" || !system(state.seed,command.systemId,version)) throw new Error("Unknown star system.");
   loc.systemId=command.systemId;loc.q=0;loc.r=0;
   state.visits[loc.systemId]=true;
   break;
 case "probe":{
   if(!regional)throw new Error("Planetary surveys require generator v3.");
   if(loc.planetId)throw new Error("Launch probes from orbit.");
   if(typeof command.planetId!=="string"||typeof command.regionId!=="string")throw new Error("Choose a planet and region.");
   const scan=scanRegion(state.seed,loc.systemId,command.planetId,command.regionId,version);
   if(!scan)throw new Error("Unknown planetary region.");
   const id=regionKey(command.planetId,command.regionId);
   if(state.surveyed[id])throw new Error("This region is already surveyed.");
   if(state.probes<=0)throw new Error("No survey probes remaining.");
   state.probes--;state.surveyed[id]=true;
   break;}
 case "land":{
   if(loc.planetId) throw new Error("Already on a planet.");
   if(typeof command.planetId!=="string" || !planet(state.seed,loc.systemId,command.planetId,version)) throw new Error("Unknown planet.");
   if(regional){
    if(typeof command.regionId!=="string")throw new Error("Choose a landing region.");
    const target=planetOverview(state.seed,loc.systemId,command.planetId,version)?.regions.find(r=>r.id===command.regionId);
    if(!target?.landable)throw new Error("No safe landing site in that region.");
    const map=surface(state.seed,loc.systemId,command.planetId,version,target.id);
    if(!map?.landingSite)throw new Error("No safe landing site in that region.");
    loc.regionId=target.id;loc.q=map.landingSite.q;loc.r=map.landingSite.r;
    loc.planetId=command.planetId;state.ship={...loc};visit();
   }else{loc.planetId=command.planetId;loc.q=0;loc.r=0;}
   state.visits[loc.planetId]=true;
   break;}
 case "launch":
   if(!atShip(state))throw new Error("Return to the ship first.");
   loc.planetId=null;
   if(regional){loc.regionId=null;state.ship=null;}
   loc.q=0;loc.r=0;
   break;
 case "move":{
   if(!loc.planetId) throw new Error("Land first.");
   if(!Number.isSafeInteger(command.q)||!Number.isSafeInteger(command.r)||distance(loc,command)!==1)
     throw new Error("Move to an adjacent hex.");
   const tile=regionMap()?.tiles.find(t=>t.q===command.q&&t.r===command.r);
   if(!tile||tile.blocked) throw new Error("Terrain is impassable.");
   loc.q=command.q;loc.r=command.r;visit();
   break;}
 case "cross-region":{
   if(!regional||!loc.planetId)throw new Error("Land first.");
   const exit=regionalExit(loc.regionId,loc.q,loc.r,command.direction);
   if(!exit)throw new Error("Reach the appropriate edge of the region first.");
   const tile=regionMap(exit.regionId)?.tiles.find(t=>t.q===exit.q&&t.r===exit.r);
   if(!tile||tile.blocked)throw new Error("The neighbouring terrain is impassable.");
   Object.assign(loc,exit);visit();break;}
 case "note":{
   if(!loc.planetId) throw new Error("Land first.");
   if(typeof command.note!=="string"||command.note.length>500) throw new Error("Note must be at most 500 characters.");
   const id=tileKey(loc.planetId,loc.q,loc.r,loc.regionId);
   if(command.note.trim()) state.changes[id]={note:command.note.trim()};
   else delete state.changes[id];
   break;}
 default: throw new Error("Unknown command.");
 }
 state.revision++;
 return state;
}
