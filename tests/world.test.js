import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {galaxy as generateGalaxy,system as generateSystem,planet as generatePlanet,surface as generateSurface,hexes,distance,seedHash,rng,GALAXY_RADIUS,SURFACE_RADIUS,CORE_RADIUS,startingSystemId as start} from "../public/lib/world.js";
import {newCampaign as createCampaign,applyCommand,tileKey} from "../public/lib/campaign.js";
const galaxy=(s,v=2)=>generateGalaxy(s,v),system=(s,id,v=2)=>generateSystem(s,id,v),planet=(s,id,p,v=2)=>generatePlanet(s,id,p,v),surface=(s,id,p,v=2)=>generateSurface(s,id,p,v),startingSystemId=(s,v=2)=>start(s,v),newCampaign=s=>createCampaign(s,2);
const seed="Galaxy-001";
const home=startingSystemId(seed);
const cmd=(s,type,extra={})=>applyCommand(s,{type,revision:s.revision,...extra});
test("hex counts, unique coordinates and bounds",()=>{for(const r of [0,1,5,6]){const cells=hexes(r);assert.equal(cells.length,1+3*r*(r+1));assert.equal(new Set(cells.map(c=>c.q+","+c.r)).size,cells.length);assert.ok(cells.every(c=>distance(c)<=r))}});
test("same universe seed and coordinate stream reproduce exactly",()=>{assert.deepEqual(galaxy(seed),galaxy(seed));assert.notDeepEqual(galaxy(seed),galaxy("other"));assert.equal(seedHash("ab","c")===seedHash("a","bc"),false);const a=rng(seed),b=rng(seed);for(let i=0;i<100;i++)assert.equal(a(),b())});
test("starting star is always available, system and planet IDs are valid",()=>{for(const s of [seed,"another","🐙","000"]){const map=galaxy(s);assert.equal(map.length,1+3*GALAXY_RADIUS*(GALAXY_RADIUS+1));assert.ok(system(s,startingSystemId(s)));assert.equal(system(s,"0,0"),null);for(const cell of map.filter(c=>c.star)){const sys=system(s,cell.id);assert.equal(sys.planets.length,sys.star.planetCount);assert.ok(sys.planets.length>=2&&sys.planets.length<=6);for(const p of sys.planets)assert.deepEqual(planet(s,cell.id,p.id),p)}}});
test("surface on demand is deterministic and has a safe landing",()=>{const p=system(seed,home).planets[0];const a=surface(seed,home,p.id);surface(seed,home,system(seed,home).planets[1].id);assert.deepEqual(a,surface(seed,home,p.id));assert.equal(a.tiles.length,1+3*SURFACE_RADIUS*(SURFACE_RADIUS+1));const landing=a.tiles.find(t=>t.id==="0,0");assert.equal(landing.poi,"Ship");assert.equal(landing.blocked,false)});
test("invalid systems and planets cannot be generated",()=>{assert.equal(system(seed,"bad"),null);assert.equal(surface(seed,home,"fake"),null)});
test("new campaigns normalize seeds and reject bad lengths",()=>{assert.equal(newCampaign(" x ").seed,"x");assert.throws(()=>newCampaign(""));assert.throws(()=>newCampaign("a".repeat(101)))});
test("travel and land validate destinations and preserve previous state",()=>{const s=newCampaign(seed),target=galaxy(seed).find(c=>c.star&&c.id!==home);const t=cmd(s,"travel",{systemId:target.id});assert.equal(s.location.systemId,home);assert.equal(t.location.systemId,target.id);assert.equal(t.visits[target.id],true);assert.throws(()=>cmd(t,"travel",{systemId:"fake"}));assert.throws(()=>cmd(t,"land",{planetId:"fake"}));const p=system(seed,target.id).planets[0];const landed=cmd(t,"land",{planetId:p.id});assert.equal(landed.location.planetId,p.id);assert.equal(landed.visits[p.id],true);assert.throws(()=>cmd(landed,"travel",{systemId:home}));assert.throws(()=>cmd(landed,"land",{planetId:p.id}))});
test("surface movement, notes, launch and revisit preserve progress without changing map",()=>{const p=system(seed,home).planets[0];const base=surface(seed,home,p.id);const s=cmd(newCampaign(seed),"land",{planetId:p.id});const n=base.tiles.find(t=>!t.blocked&&distance(t)===1);assert.ok(n);assert.throws(()=>cmd(s,"move",{q:2,r:0}));assert.throws(()=>cmd(s,"move",{q:0.5,r:0}));const moved=cmd(s,"move",{q:n.q,r:n.r});assert.ok(moved.visits[tileKey(p.id,n.q,n.r)]);assert.throws(()=>cmd(moved,"launch"));const noted=cmd(moved,"note",{note:" Strangely damp. "});assert.equal(noted.changes[tileKey(p.id,n.q,n.r)].note,"Strangely damp.");assert.deepEqual(moved.changes,{});assert.deepEqual(base,surface(seed,home,p.id));const back=cmd(noted,"move",{q:0,r:0});const orbit=cmd(back,"launch");const landed=cmd(orbit,"land",{planetId:p.id});assert.deepEqual(landed.changes,noted.changes);assert.equal(landed.location.q,0);assert.equal(landed.location.r,0)});
test("blocked terrain, unknown commands, and stale revisions are rejected",()=>{const s=newCampaign(seed);assert.throws(()=>applyCommand(s,{type:"travel",systemId:home,revision:2}));assert.throws(()=>cmd(s,"note",{note:"no"}));assert.throws(()=>cmd(s,"teleport"));assert.throws(()=>cmd(s,"move",{q:0,r:1}));assert.throws(()=>cmd(s,"launch"));const candidates=system(seed,home).planets;let tested=false;for(const p of candidates){const t=surface(seed,home,p.id).tiles.find(t=>distance(t)===1&&t.blocked);if(t){const landed=cmd(s,"land",{planetId:p.id});assert.throws(()=>cmd(landed,"move",{q:t.q,r:t.r}));tested=true;break}}assert.ok(tested)});
test("campaign serializes and revisions increase exactly once per command",()=>{const p=system(seed,home).planets[0];const s=newCampaign(seed),landed=cmd(s,"land",{planetId:p.id}),noted=cmd(landed,"note",{note:"abc"});assert.equal(noted.revision,2);assert.deepEqual(JSON.parse(JSON.stringify(noted)),noted);assert.throws(()=>applyCommand(noted,{type:"note",note:"old",revision:1}));assert.throws(()=>cmd(noted,"note",{note:"x".repeat(501)}));const deleted=cmd(noted,"note",{note:""});assert.deepEqual(deleted.changes,{})});

test("spiral arms, core, and seeded home are valid over 500 seeds",()=>{
 for(let i=0;i<500;i++){
  const s="seed-"+i,map=galaxy(s),start=startingSystemId(s);
  const core=map.filter(c=>distance(c)<=CORE_RADIUS);
  assert.equal(core.length,1+3*CORE_RADIUS*(CORE_RADIUS+1));
  assert.ok(core.every(c=>c.region==="core"&&!c.star));
  assert.ok(map.filter(c=>c.star).every(c=>c.region==="arm"&&distance(c)>CORE_RADIUS));
  assert.ok([0,1,2].every(a=>map.some(c=>c.arm===a&&c.star)));
  assert.ok(map.find(c=>c.id===start)?.star);
  assert.equal(newCampaign(s).location.systemId,start);
  assert.deepEqual(newCampaign(s).visits,{[start]:true});
 }
});
test("core cannot be reached by a crafted travel command",()=>{
 const s=newCampaign(seed);
 for(const c of galaxy(seed).filter(c=>c.region==="core")){
  assert.equal(system(seed,c.id),null);
  assert.throws(()=>cmd(s,"travel",{systemId:c.id}),/Unknown star system/);
 }
});
test("existing v1 campaign maps and notes remain compatible",()=>{
 const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
 assert.equal(hash(galaxy(seed,1)),"e4f9c49c413f0308adf24bf6a3a16b9f856a3f6a5baf69f143e0b9dfeb777401");
 assert.equal(hash(system(seed,"0,0",1)),"ff64871e0f4e6021e1c078a5fe8a180555c836d000e64fbfbb25b8e5fbb4f89a");
 assert.equal(hash(surface(seed,"0,0","0,0/1",1)),"68c8eadbb7a929404b50f9ebf551a605d59c9cd3ba249e53e9c8fd715336545d");
 const legacy={schemaVersion:1,generatorVersion:1,seed,revision:0,location:{systemId:"0,0",planetId:null,q:0,r:0},visits:{"0,0":true},changes:{}};
 const landed=cmd(legacy,"land",{planetId:"0,0/1"});
 assert.equal(landed.location.planetId,"0,0/1");
 assert.equal(cmd(landed,"note",{note:"Preserved"}).changes["0,0/1:0,0"].note,"Preserved");
});
