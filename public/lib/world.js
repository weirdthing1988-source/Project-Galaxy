// Generation v2 adds a spiral; v1 is frozen for existing saves.
export const GENERATOR_VERSION = 2;
export const GALAXY_RADIUS = 10;
export const CORE_RADIUS = 2;
export const supportsGenerator = version => version === 1 || version === GENERATOR_VERSION;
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
function rngFor(version,...parts) {
  let n=seedHash(version,...parts);
  return () => {
    n=(n+0x6D2B79F5)>>>0;
    let t=Math.imul(n^(n>>>15),n|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
}
export const rng=(...parts)=>rngFor(GENERATOR_VERSION,...parts);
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
// A deterministic, three-armed spiral within a hex board. Empty arm cells
// still show the spiral silhouette; stars occur only on the arms.
const TAU=2*Math.PI;
const wrapAngle=a=>((a+Math.PI)%TAU+TAU)%TAU-Math.PI;
function starData(random,q,r){
 return {name:pick(random,prefixes)+" "+pick(random,suffixes)+" "+(Math.abs(q*13+r*7)+1),type:pick(random,stars),planetCount:2+Math.floor(random()*5)};
}
export function galaxy(seed,version=GENERATOR_VERSION) {
 if(!supportsGenerator(version)) throw new Error("Unsupported generator version.");
 if(version===1) return hexes(5).map(({q,r})=>{
   const random=rngFor(1,seed,"star",q,r);
   const occupied=random()<0.35 || (q===0&&r===0);
   if(!occupied) return {q,r,id:key(q,r),star:null};
   return {q,r,id:key(q,r),star:starData(random,q,r)};
 });
 const shape=rngFor(version,seed,"spiral");
 const rotation=shape()*TAU, winding=shape()<0.5?-1:1, twist=0.29+shape()*0.10;
 const spacing=TAU/3;
 const cells=hexes(GALAXY_RADIUS).map(({q,r})=>{
   const id=key(q,r),ring=distance({q,r});
   if(ring<=CORE_RADIUS) return {q,r,id,region:"core",arm:null,star:null};
   const x=q+r/2,y=r*Math.sqrt(3)/2;
   const angle=Math.atan2(y,x),radius=Math.hypot(x,y);
   const phase=angle-rotation-winding*twist*(radius-CORE_RADIUS);
   const arms=[0,1,2].map(arm=>({arm,delta:Math.abs(wrapAngle(phase-arm*spacing))})).sort((a,b)=>a.delta-b.delta);
   const {arm,delta}=arms[0];
   const width=0.33+0.85/radius;
   const region=delta<=width?"arm":"deep-space";
   const random=rngFor(version,seed,"star",q,r);
   const occupied=random()<0.64;
   return {q,r,id,region,arm:region==="arm"?arm:null,star:region==="arm"&&occupied?starData(random,q,r):null};
 });
 // Guarantee each arm has at least one discoverable system, independently
 // of unlucky occupancy rolls; keep the core starless even in fallback cases.
 for(let arm=0;arm<3;arm++){
   const candidates=cells.filter(c=>c.arm===arm);
   if(!candidates.some(c=>c.star)){
     const candidate=pick(rngFor(version,seed,"arm-fallback",arm),candidates);
     if(candidate) candidate.star=starData(rngFor(version,seed,"forced-star",candidate.q,candidate.r),candidate.q,candidate.r);
   }
 }
 return cells;
}
export function startingSystemId(seed,version=GENERATOR_VERSION){
 if(version===1)return "0,0";
 const stars=galaxy(seed,version).filter(c=>c.star&&c.region==="arm");
 const mid=stars.filter(c=>distance(c)>=4&&distance(c)<=8);
 return pick(rngFor(version,seed,"start"),mid.length?mid:stars).id;
}
export function system(seed,id,version=GENERATOR_VERSION) {
 const cell=galaxy(seed,version).find(h=>h.id===id && h.star);
 if(!cell) return null;
 return {...cell,planets:Array.from({length:cell.star.planetCount},(_,i)=>{
   const random=rngFor(version,seed,"planet",id,i);
   return {id:id+"/"+(i+1),orbit:i+1,name:cell.star.name+" "+["I","II","III","IV","V","VI"][i],biome:pick(random,biomes),gravity:(0.3+random()*1.7).toFixed(1)};
 })};
}
export function planet(seed,systemId,planetId,version=GENERATOR_VERSION) {
 return system(seed,systemId,version)?.planets.find(p=>p.id===planetId)??null;
}
export function surface(seed,systemId,planetId,version=GENERATOR_VERSION) {
 const p=planet(seed,systemId,planetId,version);
 if(!p) return null;
 return {...p,tiles:hexes(SURFACE_RADIUS).map(({q,r})=>{
   const random=rngFor(version,seed,"tile",planetId,q,r);
   const landing=q===0&&r===0;
   const terrain=landing?"Landing zone":pick(random,terrainByBiome[p.biome]);
   const blocked=["Water","Lava"].includes(terrain);
   return {q,r,id:key(q,r),terrain,blocked,poi:landing?"Ship":(!blocked&&random()<0.09?pick(random,landmarks):null)};
 })};
}
