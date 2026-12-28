import {galaxy,system,surface,distance,key,supportsGenerator} from './lib/world.js';
import {newCampaign,applyCommand,tileKey} from './lib/campaign.js';
const $=id=>document.getElementById(id);
const STORAGE="project-galaxy:local-campaign:v1";
const NS="http://www.w3.org/2000/svg";
const colours={"Landing zone":"#ad9e67",Grassland:"#436f54",Forest:"#285c43",Hills:"#6b7653",Water:"#215275",Sand:"#9b8050",Dunes:"#98725a",Rock:"#626a75",Salt:"#a09a8a",Ice:"#6184a6",Snow:"#a5b6c1",Ash:"#777078",Lava:"#9b3d26",Basalt:"#423a4c",Island:"#557d5b",Reef:"#38878a",Dust:"#8b7875",Crater:"#4c4a58",Ridge:"#80718a",Fungus:"#825590",Moss:"#607951",Bog:"#435e54"};
let state,view,selection,planetPick;
try {state=JSON.parse(localStorage.getItem(STORAGE)); if(!state||state.schemaVersion!==1||!supportsGenerator(state.generatorVersion)) state=null;} catch {state=null;}
if(!state) state=newCampaign("Galaxy-001");
view=state.location.planetId?"surface":"galaxy";
selection=state.location.systemId;
const make=(tag,text,cls)=>{const e=document.createElement(tag); if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const action=(label,fn,disabled=false)=>{const b=make("button",label);b.disabled=disabled;b.addEventListener("click",fn);return b};
const message=text=>$("message").textContent=text;
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(state))}catch{message("Browser storage unavailable; export your save before closing.")}}
function run(command){
 try {state=applyCommand(state,{...command,revision:state.revision});save();render();return true;}catch(e){message(e.message);return false}
}
function nav(next){view=next;selection=state.location.systemId;planetPick=null;render()}
function svgNode(type,attrs={}){const e=document.createElementNS(NS,type);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e}
function hexMap(tiles,isSurface){
 const svg=svgNode("svg",{viewBox:"-360 -325 720 650",role:"group","aria-label":isSurface?"Planet surface hex map":"Galaxy hex map"});
 const size=isSurface?27:state.generatorVersion===1?32:17;
 for(const tile of tiles){
  const x=size*Math.sqrt(3)*(tile.q+tile.r/2),y=size*1.5*tile.r;
  const occupied=isSurface||tile.star;
  const loc=state.location,current=isSurface?tile.q===loc.q&&tile.r===loc.r:tile.id===loc.systemId;
  const selected=!isSurface&&tile.id===selection;
  const visited=isSurface?state.visits[tileKey(loc.planetId,tile.q,tile.r)]:state.visits[tile.id];
  const g=svgNode("g",{class:"hex"+(current?" current":"")+(selected?" selected":"")+(isSurface&&tile.blocked?" blocked":"")+(!isSurface&&tile.region==="core"?" core":"")});
  const points=Array.from({length:6},(_,i)=>{const a=(60*i-30)*Math.PI/180;return (x+size*.96*Math.cos(a))+","+(y+size*.96*Math.sin(a))}).join(" ");
  const fill=isSurface?(colours[tile.terrain]||"#334d64"):(tile.region==="core"?"#171421":tile.star?(visited?"#245764":"#29566b"):tile.region==="arm"?"#152e42":"#0b1a29");
  g.append(svgNode("polygon",{points,fill}));
  const label=isSurface?tile.terrain+" • "+tile.id+(tile.poi?" • "+tile.poi:""):(tile.region==="core"?"Galactic core • Inaccessible":tile.star?tile.star.name+" • "+tile.star.type:tile.region==="arm"?"Spiral arm • Empty space":"Deep space");
  const title=svgNode("title");title.textContent=label;g.append(title);if(!isSurface&&tile.region==="core"){g.setAttribute("aria-label",label);g.setAttribute("aria-disabled","true")}
  if(occupied){
   g.setAttribute("role","button");g.setAttribute("tabindex","0");g.setAttribute("aria-label",label);
   const activate=()=>{if(isSurface){if(!current)run({type:"move",q:tile.q,r:tile.r})}else{selection=tile.id;render()}};
   g.addEventListener("click",activate);g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();activate()}});
   const t=svgNode("text",{x,y,class:isSurface?"symbol small-symbol":"symbol"});t.textContent=isSurface?(current?"◉":tile.poi?"✦":visited?"·":""):(current?"◉":"✦");g.append(t);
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
 if(p){const b=action("Land on planet",()=>{if(run({type:"land",planetId:p.id}))nav("surface")},Boolean(state.location.planetId));info.append(b)}
}
function showSurface(map,info){
 const loc=state.location,p=surface(state.seed,loc.systemId,loc.planetId,state.generatorVersion);
 if(!p){nav("system");return}
 map.append(hexMap(p.tiles,true));
 const tile=p.tiles.find(t=>t.q===loc.q&&t.r===loc.r);
 info.append(make("p","PLANET SURVEY","eyebrow"),make("h2",p.name),make("p",p.biome+" • "+p.gravity+"g","subtle"),make("h3",tile.terrain+" ("+tile.id+")"),make("p",tile.poi||"No landmark detected."));
 const legend=make("div",undefined,"legend");for(const t of new Set(p.tiles.map(t=>t.terrain))){const badge=make("span",t);badge.style.background=colours[t]||"#334d64";legend.append(badge)}info.append(legend);
 const stack=make("div",undefined,"stack"),label=make("label","Survey note"),note=make("textarea");
 note.id="note";label.htmlFor="note";note.maxLength=500;note.value=state.changes[tileKey(loc.planetId,loc.q,loc.r)]?.note||"";
 stack.append(label,note,action("Save note",()=>{if(run({type:"note",note:note.value}))message("Survey note saved.")}),action("Return to orbit",()=>{if(run({type:"launch"}))nav("system")},loc.q!==0||loc.r!==0));
 info.append(stack,make("p","Select an adjacent passable hex to move. Return to the landing zone to launch.","subtle"));
}
function render(){
 $("seed").value=state.seed;$("revision").textContent="Revision "+state.revision;
 $("location").textContent=state.location.planetId||system(state.seed,state.location.systemId,state.generatorVersion).star.name;
 $("surface").hidden=!state.location.planetId;
 $("galaxy").disabled=Boolean(state.location.planetId);$("system").disabled=Boolean(state.location.planetId);
 for(const name of ["galaxy","system","surface"])$(name).classList.toggle("active",view===name);
 const map=$("view"),info=$("info");map.replaceChildren();info.replaceChildren();message("");
 if(view==="galaxy")showGalaxy(map,info);else if(view==="system")showSystem(map,info);else showSurface(map,info);
}
$("new").addEventListener("click",()=>{const seed=$("seed").value;try{const next=newCampaign(seed);if(state.revision&&!confirm("Start a new campaign? Your current local progress will be replaced. Export the save first if needed."))return;state=next;save();nav("galaxy")}catch(e){message(e.message)}});
$("export").addEventListener("click",()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));const a=make("a");a.href=url;a.download="project-galaxy-save.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
$("galaxy").onclick=()=>nav("galaxy");$("system").onclick=()=>nav("system");$("surface").onclick=()=>nav("surface");
render();
