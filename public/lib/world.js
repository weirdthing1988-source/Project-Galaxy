// Generation v1. Never change the output of an existing generator version.
export const GENERATOR_VERSION = 1;
export const GALAXY_RADIUS = 5;
export const SURFACE_RADIUS = 6;
export const key = (q,r) => q + "," + r;
export const distance = (a,b={q:0,r:0}) => Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q+a.r-b.q-b.r));
export function hexes(radius) {
  const result=[];
  for(let q=-radius;q<=radius;q++) for(let r=-radius;r<=radius;r++) if(distance({q,r})<=radius) result.push({q,r});
  return result;
}
export function seedHash(...parts) {
  const bytes = new TextEncoder().encode(JSON.stringify(parts));
  let n=2166136261;
  for(const b of bytes) n=Math.imul(n^b,16777619);
  return n>>>0;
}
export function rng(...parts) {
  let n=seedHash(GENERATOR_VERSION,...parts);
  return () => {
    n=(n+0x6D2B79F5)>>>0;
    let t=Math.imul(n^(n>>>15),n|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
}
const pick=(random,items)=>items[Math.floor(random()*items.length)];
const stars=["Amber","Blue-white","Red dwarf","Golden","White","Binary"];
const prefixes=["Nova","Vesper","Orion","Mirth","Saffron","Kestrel","Quasar","Biscuit","Pioneer","Glitch","Astra","Pickle"];
const suffixes=["Reach","Crossing","Gate","Drift","Haven","Station","Expanse","Rest","Harbour","Point"];
const biomes=["Temperate","Desert","Ice","Volcanic","Ocean","Barren","Fungal"];
const terrainByBiome={
 Temperate:["Grassland","Forest","Hills","Water"],Desert:["Sand","Dunes","Rock","Salt"],Ice:["Ice","Snow","Rock","Water"],
 Volcanic:["Ash","Rock","Lava","Basalt"],Ocean:["Water","Island","Reef","Sand"],Barren:["Dust","Rock","Crater","Ridge"],Fungal:["Fungus","Moss","Bog","Rock"]
};
const landmarks=["Distress beacon","Abandoned observatory","Alien ruins","Strange vending machine","Survey marker","Small settlement","Unexplained anomaly","Salvage heap"];
export function galaxy(seed) {
 return hexes(GALAXY_RADIUS).map(({q,r})=>{
   const random=rng(seed,"star",q,r);
   const occupied=random()<0.35 || (q===0&&r===0);
   if(!occupied) return {q,r,id:key(q,r),star:null};
   return {q,r,id:key(q,r),star:{name:pick(random,prefixes)+" "+pick(random,suffixes)+" "+(Math.abs(q*13+r*7)+1),type:pick(random,stars),planetCount:2+Math.floor(random()*5)}};
 });
}
export function system(seed,id) {
 const cell=galaxy(seed).find(h=>h.id===id && h.star);
 if(!cell) return null;
 return {...cell,planets:Array.from({length:cell.star.planetCount},(_,i)=>{
   const random=rng(seed,"planet",id,i);
   return {id:id+"/"+(i+1),orbit:i+1,name:cell.star.name+" "+["I","II","III","IV","V","VI"][i],biome:pick(random,biomes),gravity:(0.3+random()*1.7).toFixed(1)};
 })};
}
export function planet(seed,systemId,planetId) {
 return system(seed,systemId)?.planets.find(p=>p.id===planetId)??null;
}
export function surface(seed,systemId,planetId) {
 const p=planet(seed,systemId,planetId);
 if(!p) return null;
 return {...p,tiles:hexes(SURFACE_RADIUS).map(({q,r})=>{
   const random=rng(seed,"tile",planetId,q,r);
   const landing=q===0&&r===0;
   const terrain=landing?"Landing zone":pick(random,terrainByBiome[p.biome]);
   const blocked=["Water","Lava"].includes(terrain);
   return {q,r,id:key(q,r),terrain,blocked,poi:landing?"Ship":(!blocked&&random()<0.09?pick(random,landmarks):null)};
 })};
}
