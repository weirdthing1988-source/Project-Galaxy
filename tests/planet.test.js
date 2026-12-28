import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {galaxy,system,planetOverview,regionSurface,scanRegion,regionalExit,startingSystemId,REGION_COLUMNS,REGION_ROWS,SURFACE_RADIUS,distance} from "../public/lib/world.js";
import {newCampaign,applyCommand,regionKey,tileKey,STARTING_PROBES,atShip} from "../public/lib/campaign.js";
const seed="Galaxy-001",home=startingSystemId(seed),planets=system(seed,home).planets;
const cmd=(s,type,extra={})=>applyCommand(s,{type,revision:s.revision,...extra});
const overview=(p=planets[0])=>planetOverview(seed,home,p.id);
const firstLand=p=>overview(p).regions.find(r=>r.landable);
const land=(s,p=planets[0],id=firstLand(p).id)=>cmd(s,"land",{planetId:p.id,regionId:id});
test("v3 keeps exact v2 star systems and starting location",()=>{
 const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
 assert.equal(hash(galaxy(seed,2)),"61eccd338f84fa56570c406b9ef6135f15ee3de9068ad6f0767ecc9fbd85cd83");
 assert.deepEqual(galaxy(seed,3),galaxy(seed,2));
 assert.deepEqual(system(seed,home,3),system(seed,home,2));
 assert.equal(home,"3,-6");
});
test("108 reproducible regions with pole bands, coherent geography and a guaranteed land site",()=>{
 for(let i=0;i<30;i++){
  const s="planet-"+i,h=startingSystemId(s);
  for(const p of system(s,h).planets){
   const a=planetOverview(s,h,p.id);
   assert.deepEqual(a,planetOverview(s,h,p.id));
   assert.equal(a.regions.length,REGION_COLUMNS*REGION_ROWS);
   assert.equal(new Set(a.regions.map(r=>r.id)).size,108);
   assert.ok(a.regions.some(r=>r.landable));
   assert.ok(a.regions.filter(r=>Math.abs(r.latitude)>=70).every(r=>r.climate==="Polar"));
   assert.ok(!a.regions.some(r=>r.tiles));
   const site=a.regions.find(r=>r.landable);
   const local=regionSurface(s,h,p.id,site.id);
   assert.equal(local.tiles.length,127);assert.ok(!local.tiles.find(t=>t.q===0&&t.r===0).blocked);
   assert.ok(local.tiles.filter(t=>distance(t)<=1).every(t=>!t.blocked));
  }
 }
 assert.ok(planets.some(p=>overview(p).regions.some(r=>r.terrain==="Ocean")));
});
test("orbital probes reveal actual seeded POIs, spend once, reject wrong world and depletion",()=>{
 let s=newCampaign(seed);const p=planets[0];
 const regions=overview(p).regions.slice(0,STARTING_PROBES+1);
 for(const r of regions.slice(0,STARTING_PROBES)){
  const scan=scanRegion(seed,home,p.id,r.id);
  assert.deepEqual(scan,scanRegion(seed,home,p.id,r.id));
  const map=regionSurface(seed,home,p.id,r.id);
  assert.deepEqual(scan.points,map.tiles.filter(t=>t.poi).map(t=>({q:t.q,r:t.r,name:t.poi})));
  const next=cmd(s,"probe",{planetId:p.id,regionId:r.id});
  assert.equal(next.probes,s.probes-1);assert.equal(next.surveyed[regionKey(p.id,r.id)],true);
  assert.throws(()=>cmd(next,"probe",{planetId:p.id,regionId:r.id}),/already surveyed/);
  assert.throws(()=>applyCommand(next,{type:"probe",revision:s.revision,planetId:p.id,regionId:r.id}),/revision changed/);
  s=next;
 }
 assert.equal(s.probes,0);assert.throws(()=>cmd(s,"probe",{planetId:p.id,regionId:regions.at(-1).id}),/No survey probes/);
 assert.throws(()=>cmd(newCampaign(seed),"probe",{planetId:"bogus",regionId:"0,0"}));assert.throws(()=>cmd(newCampaign(seed),"probe",{planetId:p.id,regionId:"bogus"}));
});
test("selected landing site, ship location, polar travel, and failed sea landing",()=>{
 const p=planets.find(p=>overview(p).regions.some(r=>!r.landable)&&overview(p).regions.some(r=>r.landable&&r.climate==="Polar"));
 const r=overview(p).regions.find(r=>r.landable&&r.climate==="Polar"),ocean=overview(p).regions.find(r=>!r.landable);
 const s=newCampaign(seed);
 assert.throws(()=>cmd(s,"land",{planetId:p.id,regionId:ocean.id}),/No safe landing/);
 assert.throws(()=>cmd(s,"land",{planetId:p.id}),/Choose a landing region/);
 const landed=land(s,p,r.id);
 assert.equal(landed.location.regionId,r.id);assert.ok(atShip(landed));assert.equal(landed.probes,STARTING_PROBES);
 assert.throws(()=>cmd(landed,"probe",{planetId:p.id,regionId:r.id}),/orbit/);
 const m=cmd(landed,"move",{q:1,r:0});assert.ok(!atShip(m));assert.throws(()=>cmd(m,"launch"));
 assert.equal(cmd(cmd(m,"move",{q:0,r:0}),"launch").ship,null);
});
test("region boundaries wrap longitude, never skip a pole, and permit reversible walking",()=>{
 const p=planets.find(p=>p.biome==="Barren");assert.ok(p);
 let s=land(newCampaign(seed),p,"11,4");
 assert.throws(()=>cmd(s,"cross-region",{direction:"east"}));
 for(let q=1;q<=SURFACE_RADIUS;q++)s=cmd(s,"move",{q,r:0});
 s=cmd(s,"cross-region",{direction:"east"});
 assert.equal(s.location.regionId,"0,4");assert.equal(s.ship.regionId,"11,4");
 assert.throws(()=>cmd(s,"launch"));
 s=cmd(s,"cross-region",{direction:"west"});assert.equal(s.location.regionId,"11,4");assert.equal(s.location.q,SURFACE_RADIUS);
 assert.equal(regionalExit("0,0",0,-SURFACE_RADIUS,"north"),null);
 assert.equal(regionalExit("0,8",0,SURFACE_RADIUS,"south"),null);
 assert.equal(regionalExit("0,4",0,-SURFACE_RADIUS,"north").regionId,"0,3");
});
test("survey notes and visits distinguish identical local hexes in different regions",()=>{
 const p=planets[0],regions=overview(p).regions.filter(r=>r.landable).slice(0,2);
 let s=land(newCampaign(seed),p,regions[0].id);
 s=cmd(s,"note",{note:"First survey"});s=cmd(s,"launch");s=land(s,p,regions[1].id);s=cmd(s,"note",{note:"Second survey"});
 assert.equal(s.changes[tileKey(p.id,0,0,regions[0].id)].note,"First survey");assert.equal(s.changes[tileKey(p.id,0,0,regions[1].id)].note,"Second survey");
 assert.equal(s.visits[regionKey(p.id,regions[0].id)],true);assert.deepEqual(JSON.parse(JSON.stringify(s)),s);
});
