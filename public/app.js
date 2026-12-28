import {galaxy,system,surface,distance,key,supportsGenerator,planetOverview,scanRegion,regionalExit,REGION_COLUMNS,REGION_ROWS} from './lib/world.js';
import {newCampaign,applyCommand,tileKey,regionKey,atShip} from './lib/campaign.js';
const $=id=>document.getElementById(id);
const STORAGE="project-galaxy:local-campaign:v1";
const NS="http://www.w3.org/2000/svg";
const colours={"Landing zone":"#ad9e67",Grassland:"#436f54",Forest:"#285c43",Hills:"#6b7653",Water:"#215275",Sand:"#9b8050",Dunes:"#98725a",Rock:"#626a75",Salt:"#a09a8a",Ice:"#6184a6",Snow:"#a5b6c1",Ash:"#777078",Lava:"#9b3d26",Basalt:"#423a4c",Island:"#557d5b",Reef:"#38878a",Dust:"#8b7875",Crater:"#4c4a58",Ridge:"#80718a",Fungus:"#825590",Moss:"#607951",Bog:"#435e54"};
let state,view,selection,planetPick,regionPick;
try {state=JSON.parse(localStorage.getItem(STORAGE)); if(!state||state.schemaVersion!==1||!supportsGenerator(state.generatorVersion)) state=null;} catch {state=null;}
if(!state) state=newCampaign("Galaxy-001");
view=state.location.planetId?"surface":"galaxy";
selection=state.location.systemId;
planetPick=state.location.planetId;regionPick=state.location.regionId;
const make=(tag,text,cls)=>{const e=document.createElement(tag); if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const action=(label,fn,disabled=false)=>{const b=make("button",label);b.disabled=disabled;b.addEventListener("click",fn);return b};
const message=text=>$("message").textContent=text;
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(state))}catch{message("Browser storage unavailable; export your save before closing.")}}
function run(command,nextView=null){
 try {state=applyCommand(state,{...command,revision:state.revision});if(nextView)view=nextView;render();save();return true;}catch(e){message(e.message);return false}
}
function nav(next){view=next;selection=state.location.systemId;if(next==="galaxy"||next==="system"){planetPick=null;regionPick=null;}render()}
function svgNode(type,attrs={}){const e=document.createElementNS(NS,type);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e}
function hexMap(tiles,isSurface){
 const svg=svgNode("svg",{viewBox:"-360 -325 720 650",role:"group","aria-label":isSurface?"Planet surface hex map":"Galaxy hex map"});
 const size=isSurface?27:state.generatorVersion===1?32:17;
 for(const tile of tiles){
  const x=size*Math.sqrt(3)*(tile.q+tile.r/2),y=size*1.5*tile.r;
  const occupied=isSurface||tile.star;
  const loc=state.location,current=isSurface?tile.q===loc.q&&tile.r===loc.r:tile.id===loc.systemId;
  const selected=!isSurface&&tile.id===selection;
  const visited=isSurface?state.visits[tileKey(loc.planetId,tile.q,tile.r,loc.regionId)]:state.visits[tile.id];
  const g=svgNode("g",{class:"hex"+(current?" current":"")+(selected?" selected":"")+(isSurface&&tile.blocked?" blocked":"")+(!isSurface&&tile.region==="core"?" core":"")});
  const points=Array.from({length:6},(_,i)=>{const a=(60*i-30)*Math.PI/180;return (x+size*.96*Math.cos(a))+","+(y+size*.96*Math.sin(a))}).join(" ");
  const fill=isSurface?(colours[tile.terrain]||"#334d64"):(tile.region==="core"?"#171421":tile.star?(visited?"#245764":"#29566b"):tile.region==="arm"?"#152e42":"#0b1a29");
  g.append(svgNode("polygon",{points,fill}));
  const ship=isSurface&&(state.generatorVersion<3?tile.poi==="Ship":state.ship?.regionId===loc.regionId&&state.ship.q===tile.q&&state.ship.r===tile.r);
  const label=isSurface?tile.terrain+" • "+tile.id+(ship?" • Ship":tile.poi?" • "+tile.poi:""):(tile.region==="core"?"Galactic core • Inaccessible":tile.star?tile.star.name+" • "+tile.star.type:tile.region==="arm"?"Spiral arm • Empty space":"Deep space");
  const title=svgNode("title");title.textContent=label;g.append(title);if(!isSurface&&tile.region==="core"){g.setAttribute("aria-label",label);g.setAttribute("aria-disabled","true")}
  if(occupied){
   g.setAttribute("role","button");g.setAttribute("tabindex","0");g.setAttribute("aria-label",label);
   const activate=()=>{if(isSurface){if(!current)run({type:"move",q:tile.q,r:tile.r})}else{selection=tile.id;render()}};
   g.addEventListener("click",activate);g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();activate()}});
   const t=svgNode("text",{x,y,class:isSurface?"symbol small-symbol":"symbol"});t.textContent=isSurface?(current?"◉":ship?"⌂":tile.poi?"✦":visited?"·":""):(current?"◉":"✦");g.append(t);
  }
  svg.append(g);
 }
 return svg;
}
function showGalaxy(map,info){
 const cells=galaxy(state.seed,state.generatorVersion);
 map.append(hexMap(cells,false));
 const s=system(state.seed,selection,state.generatorVersion)||system(state.seed,state.location.systemId,state.generatorVersion);
 info.append(make("p","SELECT A STAR","eyebrow"),make("h2",s.star.name),make("p",s.star.type+" • "+s.planets.length+" planets","subtle"));
 const buttons=make("div",undefined,"stack");
 buttons.append(action(s.id===state.location.systemId?"View system":"Travel to system",()=>{
 if(s.id===state.location.systemId||run({type:"travel",systemId:s.id}))nav("system");
 },Boolean(state.location.planetId)));
 info.append(buttons,make("p",state.generatorVersion===1?"Legacy galaxy (v1). Start a new campaign for spiral generation.":"Spiral arms contain all navigable star systems. The dark galactic core is inaccessible.","subtle"));
}
function showSystem(map,info){
 const s=system(state.seed,state.location.systemId,state.generatorVersion);
 const list=make("div",undefined,"planet-list");
 for(const p of s.planets){const b=action("",()=>{planetPick=p.id;render()});b.classList.toggle("active",planetPick===p.id);const name=make("span");name.append(make("span","◉","planet-symbol"),document.createTextNode(p.name));b.append(name,make("span",p.biome,"planet-sub"));list.append(b)}
 map.append(make("p","ORBITAL CHART","eyebrow"),make("h2",s.star.name),list);
 const p=s.planets.find(p=>p.id===planetPick);
 info.append(make("p","CURRENT SYSTEM","eyebrow"),make("h2",p?.name||s.star.name),make("p",p?p.biome+" • "+p.gravity+"g": "Select a planet for details.","subtle"));
 if(p){const b=state.generatorVersion>=3?action("View planet",()=>{regionPick=null;nav("planet")}):action("Land on planet",()=>run({type:"land",planetId:p.id},"surface"),Boolean(state.location.planetId));info.append(b)}
}
const regionColours={"Ocean":"#235b89","Sea ice":"#5d95bc","Ice cap":"#cadfee","Volcano":"#ad5736","Ashlands":"#695456","Mountains":"#a89783","Barren":"#847462","Desert":"#c9a36a","Island":"#7bb47b","Fungal forest":"#8161a0","Fungal plains":"#9a7bb8","Forest":"#285f46","Grassland":"#68985c"};
const coordinates=r=>Math.abs(r.latitude)+"°"+(r.latitude>=0?"N":"S")+" / "+Math.abs(r.longitude)+"°"+(r.longitude<0?"W":"E");
function showPlanet(map,info){
 const p=planetOverview(state.seed,state.location.systemId,planetPick,state.generatorVersion);
 if(!p){nav("system");return;}
 if(!regionPick||!p.regions.some(r=>r.id===regionPick))regionPick=(p.regions.find(r=>r.landable&&r.latitude===0)||p.regions.find(r=>r.landable)).id;
 const selected=p.regions.find(r=>r.id===regionPick);
 map.append(make("p","ORBITAL PLANETARY CHART","eyebrow"),make("h2",p.name),make("p","North polar band ↑ · Longitude wraps east/west","subtle"));
 const grid=make("div",undefined,"region-grid");
 for(const r of p.regions){
  const surveyed=state.surveyed[regionKey(p.id,r.id)],visited=state.visits[regionKey(p.id,r.id)];
  const b=action(surveyed?"✦":visited?"·":"",()=>{regionPick=r.id;render()});
  b.className="region-cell"+(r.id===regionPick?" active":"");b.style.background=regionColours[r.terrain]||"#334d64";
  b.setAttribute("aria-label","Region "+r.id+" • "+coordinates(r)+" • "+r.terrain+(surveyed?" • Surveyed":"")+(visited?" • Visited":""));
  b.setAttribute("title",coordinates(r)+" · "+r.terrain+(surveyed?" · Surveyed":""));
  grid.append(b);
 }
 map.append(grid,make("p","South polar band ↓ · Select any region for orbital information.","subtle"));
 const legend=make("div",undefined,"legend");
 for(const t of new Set(p.regions.map(r=>r.terrain))){const badge=make("span",t);badge.style.background=regionColours[t];legend.append(badge)}
 map.append(legend);
 const surveyed=state.surveyed[regionKey(p.id,selected.id)];
 info.append(make("p","ORBITAL SCAN","eyebrow"),make("h2",selected.terrain+" region"),make("p",coordinates(selected)+" · "+selected.climate,"subtle"),make("p",selected.landable?"A preliminary landing site has been identified.":"No safe landing site; water or sea ice."),make("p","Survey probes: "+state.probes+" remaining","subtle"));
 const stack=make("div",undefined,"stack");
 if(surveyed){
  const report=scanRegion(state.seed,state.location.systemId,p.id,selected.id,state.generatorVersion);
  stack.append(make("h3","Probe survey"));
  if(report.points.length){
   const list=make("ul");
   for(const point of report.points)list.append(make("li",point.name+" ("+point.q+", "+point.r+")"));
   stack.append(list);
  }else stack.append(make("p","No points of interest detected."));
 }else stack.append(action(state.probes>0?"Launch survey probe":"No probes remaining",()=>{if(run({type:"probe",planetId:p.id,regionId:selected.id}))message("Probe survey complete.")},state.probes<=0));
 stack.append(action("Land in this region",()=>run({type:"land",planetId:p.id,regionId:selected.id},"surface"),!selected.landable));
 info.append(stack,make("p","✦ Surveyed region · Landing is possible without a probe. The probe reveals the region's existing points of interest.","subtle"));
}
function showSurface(map,info){
 const loc=state.location,p=surface(state.seed,loc.systemId,loc.planetId,state.generatorVersion,loc.regionId);
 if(!p){nav("system");return}
 map.append(hexMap(p.tiles,true));
 const tile=p.tiles.find(t=>t.q===loc.q&&t.r===loc.r);
 const regional=state.generatorVersion>=3,ship=atShip(state);
 info.append(make("p","PLANET SURVEY","eyebrow"),make("h2",p.name),make("p",p.biome+" • "+p.gravity+"g","subtle"));
 if(regional)info.append(make("p",p.region.terrain+" · "+coordinates(p.region)+" · "+p.region.climate),make("p","Ship: region "+state.ship.regionId+" / "+state.ship.q+","+state.ship.r,"subtle"));
 info.append(make("h3",(ship?"Ship • ":"")+tile.terrain+" ("+tile.id+")"),make("p",tile.poi||(ship?"You are at the ship.":"No landmark detected.")));
 const legend=make("div",undefined,"legend");for(const t of new Set(p.tiles.map(t=>t.terrain))){const badge=make("span",t);badge.style.background=colours[t]||"#334d64";legend.append(badge)}info.append(legend);
 const stack=make("div",undefined,"stack"),label=make("label","Survey note"),note=make("textarea");
 note.id="note";label.htmlFor="note";note.maxLength=500;note.value=state.changes[tileKey(loc.planetId,loc.q,loc.r,loc.regionId)]?.note||"";
 stack.append(label,note,action("Save note",()=>{if(run({type:"note",note:note.value}))message("Survey note saved.")}),action("Return to orbit",()=>{planetPick=loc.planetId;regionPick=loc.regionId;run({type:"launch"},regional?"planet":"system")},!ship));
 if(regional){
  const exits=make("div",undefined,"stack");
  for(const direction of ["north","south","east","west"]){
   const target=regionalExit(loc.regionId,loc.q,loc.r,direction);
   if(target)exits.append(action("Cross "+direction+" to region "+target.regionId,()=>run({type:"cross-region",direction})));
  }
  stack.append(exits,make("p","Walk to an edge to cross into neighbouring regions. East and west wrap around the planet. You must return to your original ship to launch.","subtle"));
 }else stack.append(make("p","Legacy campaign. Start a new campaign for planetary regions and probes. Return to the landing zone to launch.","subtle"));
 info.append(stack);
}
function render(){
 $("seed").value=state.seed;$("revision").textContent="Revision "+state.revision;$("probes").textContent=state.generatorVersion>=3?"Probes: "+state.probes:"Legacy campaign";
 $("location").textContent=state.location.planetId||system(state.seed,state.location.systemId,state.generatorVersion).star.name;
 $("surface").hidden=!state.location.planetId;$("planet").hidden=state.generatorVersion<3||!planetPick;$("planet").disabled=Boolean(state.location.planetId);
 $("galaxy").disabled=Boolean(state.location.planetId);$("system").disabled=Boolean(state.location.planetId);
 for(const name of ["galaxy","system","planet","surface"])$(name).classList.toggle("active",view===name);
 const map=$("view"),info=$("info");map.replaceChildren();info.replaceChildren();message("");
 if(view==="galaxy")showGalaxy(map,info);else if(view==="system")showSystem(map,info);else if(view==="planet")showPlanet(map,info);else showSurface(map,info);
}
$("new").addEventListener("click",()=>{const seed=$("seed").value;try{const next=newCampaign(seed);if(state.revision&&!confirm("Start a new campaign? Your current local progress will be replaced. Export the save first if needed."))return;state=next;save();nav("galaxy")}catch(e){message(e.message)}});
$("export").addEventListener("click",()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));const a=make("a");a.href=url;a.download="project-galaxy-save.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
$("galaxy").onclick=()=>nav("galaxy");$("system").onclick=()=>nav("system");$("surface").onclick=()=>nav("surface");$("planet").onclick=()=>nav("planet");
render();
