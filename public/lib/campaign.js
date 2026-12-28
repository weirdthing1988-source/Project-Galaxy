import {GENERATOR_VERSION,supportsGenerator,startingSystemId,key,distance,system,planet,surface} from './world.js';
export function newCampaign(seed) {
 seed=String(seed??"").trim();
 if(!seed||seed.length>100) throw new Error("Seed must contain 1–100 characters.");
 const home=startingSystemId(seed);
 return {schemaVersion:1,generatorVersion:GENERATOR_VERSION,seed,revision:0,location:{systemId:home,planetId:null,q:0,r:0},visits:{[home]:true},changes:{}};
}
export function tileKey(planetId,q,r){return planetId+":"+key(q,r)}
export function applyCommand(previous,command) {
 if(!supportsGenerator(previous.generatorVersion)) throw new Error("Unsupported generator version.");
 if(!command||typeof command!=="object"||!Number.isSafeInteger(command.revision)||command.revision!==previous.revision) throw new Error("Campaign revision changed; refresh before retrying.");
 const state=structuredClone(previous), loc=state.location;
 switch(command.type) {
 case "travel":
   if(loc.planetId) throw new Error("Return to orbit first.");
   if(typeof command.systemId!=="string" || !system(state.seed,command.systemId,state.generatorVersion)) throw new Error("Unknown star system.");
   loc.systemId=command.systemId;loc.q=0;loc.r=0;
   state.visits[loc.systemId]=true;
   break;
 case "land":
   if(loc.planetId) throw new Error("Already on a planet.");
   if(typeof command.planetId!=="string" || !planet(state.seed,loc.systemId,command.planetId,state.generatorVersion)) throw new Error("Unknown planet.");
   loc.planetId=command.planetId;loc.q=0;loc.r=0;
   state.visits[loc.planetId]=true;
   break;
 case "launch":
   if(!loc.planetId || loc.q!==0 || loc.r!==0) throw new Error("Return to the landing zone first.");
   loc.planetId=null;
   break;
 case "move":{
   if(!loc.planetId) throw new Error("Land first.");
   if(!Number.isSafeInteger(command.q)||!Number.isSafeInteger(command.r)||distance(loc,command)!==1)
     throw new Error("Move to an adjacent hex.");
   const tile=surface(state.seed,loc.systemId,loc.planetId,state.generatorVersion).tiles.find(t=>t.q===command.q&&t.r===command.r);
   if(!tile||tile.blocked) throw new Error("Terrain is impassable.");
   loc.q=command.q;loc.r=command.r;
   state.visits[tileKey(loc.planetId,loc.q,loc.r)]=true;
   break;}
 case "note":{
   if(!loc.planetId) throw new Error("Land first.");
   if(typeof command.note!=="string"||command.note.length>500) throw new Error("Note must be at most 500 characters.");
   const id=tileKey(loc.planetId,loc.q,loc.r);
   if(command.note.trim()) state.changes[id]={note:command.note.trim()};
   else delete state.changes[id];
   break;}
 default: throw new Error("Unknown command.");
 }
 state.revision++;
 return state;
}
