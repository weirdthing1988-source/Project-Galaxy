// Generation v3 adds planetary regions; v1 and v2 are frozen for existing saves.
export const GENERATOR_VERSION = 3;
export const GALAXY_RADIUS = 10;
export const CORE_RADIUS = 2;
export const supportsGenerator = version => version === 1 || version === 2 || version === GENERATOR_VERSION;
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
 const shape=rngFor(2,seed,"spiral");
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
   const random=rngFor(2,seed,"star",q,r);
   const occupied=random()<0.64;
   return {q,r,id,region,arm:region==="arm"?arm:null,star:region==="arm"&&occupied?starData(random,q,r):null};
 });
 // Guarantee each arm has at least one discoverable system, independently
 // of unlucky occupancy rolls; keep the core starless even in fallback cases.
 for(let arm=0;arm<3;arm++){
   const candidates=cells.filter(c=>c.arm===arm);
   if(!candidates.some(c=>c.star)){
     const candidate=pick(rngFor(2,seed,"arm-fallback",arm),candidates);
     if(candidate) candidate.star=starData(rngFor(2,seed,"forced-star",candidate.q,candidate.r),candidate.q,candidate.r);
   }
 }
 return cells;
}
export function startingSystemId(seed,version=GENERATOR_VERSION){
 if(version===1)return "0,0";
 const stars=galaxy(seed,version).filter(c=>c.star&&c.region==="arm");
 const mid=stars.filter(c=>distance(c)>=4&&distance(c)<=8);
 return pick(rngFor(2,seed,"start"),mid.length?mid:stars).id;
}
export function system(seed,id,version=GENERATOR_VERSION) {
 const cell=galaxy(seed,version).find(h=>h.id===id && h.star);
 if(!cell) return null;
 return {...cell,planets:Array.from({length:cell.star.planetCount},(_,i)=>{
   const random=rngFor(version===1?1:2,seed,"planet",id,i);
   return {id:id+"/"+(i+1),orbit:i+1,name:cell.star.name+" "+["I","II","III","IV","V","VI"][i],biome:pick(random,biomes),gravity:(0.3+random()*1.7).toFixed(1)};
 })};
}
export function planet(seed,systemId,planetId,version=GENERATOR_VERSION) {
 return system(seed,systemId,version)?.planets.find(p=>p.id===planetId)??null;
}
export function surface(seed,systemId,planetId,version=GENERATOR_VERSION,regionId=null) {
 if(version>=3)return regionSurface(seed,systemId,planetId,regionId,version);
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

// Planetary overview is a coarse longitude/latitude chart. Its top and bottom
// bands include the poles; longitude wraps. No detailed surface tiles are
// generated until a region is scanned or entered.
export const REGION_COLUMNS=12, REGION_ROWS=9;
const seaLevel={Temperate:0.05,Desert:-0.6,Ice:-0.16,Volcanic:-0.65,Ocean:0.42,Barren:-1.4,Fungal:0.08};
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const rad=x=>x*Math.PI/180;
export const regionId=(column,row)=>column+","+row;
function climateFor(biome,latitude){
 const abs=Math.abs(latitude);
 if(abs>=70)return "Polar";
 if(biome==="Ice"||abs>=50)return "Subpolar";
 if(biome==="Volcanic")return "Hot";
 if(biome==="Desert")return abs<=30?"Arid":"Dry";
 return abs<=25?"Tropical":"Temperate";
}
function landTerrain(biome,climate,elevation,moisture){
 if(climate==="Polar"||biome==="Ice")return "Ice cap";
 if(biome==="Volcanic")return elevation>.55?"Volcano":"Ashlands";
 if(biome==="Barren")return elevation>.55?"Mountains":"Barren";
 if(elevation>.59)return "Mountains";
 if(biome==="Desert")return "Desert";
 if(biome==="Fungal")return moisture>0?"Fungal forest":"Fungal plains";
 if(biome==="Ocean")return "Island";
 return moisture>.12?"Forest":climate==="Tropical"&&moisture<-.35?"Desert":"Grassland";
}
export function planetOverview(seed,systemId,planetId,version=GENERATOR_VERSION){
 if(version<3)return null;
 const p=planet(seed,systemId,planetId,version);if(!p)return null;
 const noise=rngFor(3,seed,"planet-geography",planetId);
 const phase=Array.from({length:7},()=>noise()*TAU);
 const tiles=[];
 for(let row=0;row<REGION_ROWS;row++)for(let column=0;column<REGION_COLUMNS;column++){
  const latitude=80-row*20,longitude=-165+column*30;
  const lat=rad(latitude),lon=rad(longitude);
  const x=Math.cos(lat)*Math.cos(lon),y=Math.cos(lat)*Math.sin(lon),z=Math.sin(lat);
  // Continuous low-frequency field on a sphere, including across the longitude seam.
  const elevation=.50*Math.sin(3.1*x+2.6*y+1.7*z+phase[0])+.34*Math.cos(-2.4*x+3.4*y-2.1*z+phase[1])+.20*Math.sin(5.5*x-2.3*y+3.8*z+phase[2]);
  const moisture=.65*Math.sin(3.2*x-2.6*y+2.2*z+phase[3])+.3*Math.cos(2.1*x+4.5*y+phase[4]);
  const climate=climateFor(p.biome,latitude);
  const ocean=elevation<seaLevel[p.biome];
  const terrain=ocean?(climate==="Polar"||p.biome==="Ice"?"Sea ice":"Ocean"):landTerrain(p.biome,climate,elevation,moisture);
  tiles.push({id:regionId(column,row),column,row,latitude,longitude,climate,terrain,landable:!ocean, elevation:Number(elevation.toFixed(3))});
 }
 // Even an ocean world has a deterministic landing region. Barren worlds have no ocean.
 if(!tiles.some(t=>t.landable)){
  const high=tiles.reduce((a,b)=>b.elevation>a.elevation?b:a);
  high.terrain=landTerrain(p.biome,high.climate,high.elevation,.1);high.landable=true;
 }
 return {...p,regions:tiles};
}
const regionTerrains={
 "Ocean":["Water","Water","Water","Water","Reef"],
 "Sea ice":["Water","Ice","Water","Ice","Snow"],
 "Ice cap":["Snow","Snow","Ice","Rock","Ice"],
 "Volcano":["Ash","Basalt","Rock","Lava","Basalt"],
 "Ashlands":["Ash","Ash","Rock","Basalt","Lava"],
 "Mountains":["Rock","Ridge","Hills","Rock","Crater"],
 "Barren":["Dust","Rock","Dust","Crater","Ridge"],
 "Desert":["Sand","Dunes","Sand","Rock","Salt"],
 "Island":["Grassland","Sand","Hills","Water","Reef"],
 "Fungal forest":["Fungus","Moss","Fungus","Bog","Rock"],
 "Fungal plains":["Moss","Fungus","Moss","Grassland","Rock"],
 "Forest":["Forest","Forest","Grassland","Hills","Water"],
 "Grassland":["Grassland","Grassland","Forest","Hills","Water"]
};
export function regionSurface(seed,systemId,planetId,id,version=GENERATOR_VERSION){
 const overview=planetOverview(seed,systemId,planetId,version);
 const region=overview?.regions.find(r=>r.id===id);if(!region)return null;
 const ph=rngFor(3,seed,"surface-field",planetId,id);
 const a=ph()*TAU,b=ph()*TAU;
 const palette=regionTerrains[region.terrain];
 const tiles=hexes(SURFACE_RADIUS).map(({q,r})=>{
  const random=rngFor(3,seed,"regional-tile",planetId,id,q,r);
  const centre=q===0&&r===0;
  const noise=clamp(.5+.24*Math.sin(.47*q+.27*r+a)+.18*Math.cos(.31*q-.55*r+b)+.10*(random()-.5),0,.99999);
  let terrain=palette[Math.floor(noise*palette.length)];
  // Reserve the center and a small adjacent safety margin for a landing site
  // on solid regions. The terrain remains the same before/after landing.
  if(region.landable&&distance({q,r})<=1&&["Water","Lava"].includes(terrain))terrain=palette.find(t=>!["Water","Lava"].includes(t));
  const blocked=["Water","Lava"].includes(terrain);
  const poi=!blocked&&!centre&&random()<.07?pick(random,[...landmarks,"Mineral deposit","Fuel crystals","Biological sample"]):null;
  return {q,r,id:key(q,r),terrain,blocked,poi};
 });
 const {regions,...p}=overview;
 return {...p,region,landingSite:region.landable?{q:0,r:0}:null,tiles};
}
export function scanRegion(seed,systemId,planetId,id,version=GENERATOR_VERSION){
 const surface=regionSurface(seed,systemId,planetId,id,version);if(!surface)return null;
 return {region:surface.region,landingSite:surface.landingSite,points:surface.tiles.filter(t=>t.poi).map(t=>({q:t.q,r:t.r,name:t.poi}))};
}
// The rectangular overview uses cardinal regional exits. The axial edge entry
// is mirrored so the same boundary tile can be crossed back in reverse.
export function regionalExit(id,q,r,direction){
 const [column,row]=String(id).split(",").map(Number);
 if(!Number.isInteger(column)||column<0||column>=REGION_COLUMNS||!Number.isInteger(row)||row<0||row>=REGION_ROWS||!Number.isInteger(q)||!Number.isInteger(r)||distance({q,r})!==SURFACE_RADIUS)return null;
 const R=SURFACE_RADIUS;
 if(direction==="east"&&q===R)return {regionId:regionId((column+1)%REGION_COLUMNS,row),q:-R,r:r+R};
 if(direction==="west"&&q===-R)return {regionId:regionId((column-1+REGION_COLUMNS)%REGION_COLUMNS,row),q:R,r:r-R};
 if(direction==="north"&&r===-R&&row>0)return {regionId:regionId(column,row-1),q:q-R,r:R};
 if(direction==="south"&&r===R&&row<REGION_ROWS-1)return {regionId:regionId(column,row+1),q:q+R,r:-R};
 return null;
}
