import test from "node:test";
import assert from "node:assert/strict";
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.listeners={};this.value="";this.textContent="";this.style={};this.classList={toggle(){}};}
 append(...elements){this.children.push(...elements)}
 replaceChildren(...elements){this.children=elements}
 setAttribute(k,v){this.attributes[k]=v}
 addEventListener(k,v){this.listeners[k]=v}
 click(){if(!this.disabled){this.listeners.click?.({});this.onclick?.({})}}
}
function find(e,p){if(p(e))return e;for(const c of e.children||[]){const result=find(c,p);if(result)return result}}
test("browser UI entry point: navigate, land, move, note, launch, export",async()=>{
 const elements=Object.fromEntries(["seed","new","export","revision","galaxy","system","planet","surface","probes","location","view","info","message"].map(id=>[id,new Element("div")]));
 const storage={};let saveUrl=null,download=null;
 globalThis.document={createElement:tag=>{const e=new Element(tag);if(tag==="a")e.click=()=>download=e.download;return e},createElementNS:(_,tag)=>new Element(tag),createTextNode:text=>({textContent:text}),getElementById:id=>elements[id]};
 globalThis.localStorage={getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=v};
 globalThis.confirm=()=>true;
 URL.createObjectURL=blob=>{saveUrl=blob;return "blob:test"};
 URL.revokeObjectURL=()=>{};
 await import("../public/app.js");
 const btn=(root,label)=>find(root,e=>e.tagName==="button"&&e.textContent===label);
 const hexCount=root=>root.children.flatMap(e=>e.tagName==="svg"?e.children:[]).length;
 assert.equal(hexCount(elements.view),331);
 const core=find(elements.view,e=>e.attributes?.["aria-label"]==="Galactic core • Inaccessible");
 assert.ok(core);assert.equal(core.attributes.role,undefined);assert.equal(core.attributes["aria-disabled"],"true");
 btn(elements.info,"View system").click();
 const first=find(elements.view,e=>e.className==="planet-list").children[0];first.click();
 btn(elements.info,"View planet").click();
 const regions=find(elements.view,e=>e.className==="region-grid");assert.equal(regions.children.length,108);
 assert.equal(elements.probes.textContent,"Probes: 8");
 btn(elements.info,"Launch survey probe").click();
 assert.equal(elements.probes.textContent,"Probes: 7");assert.ok(find(elements.info,e=>e.textContent==="Probe survey"));
 btn(elements.info,"Land in this region").click();
 assert.equal(hexCount(elements.view),127);
 find(elements.info,e=>e.tagName==="textarea").value="Test survey data";
 btn(elements.info,"Save note").click();
 assert.equal(elements.message.textContent,"Survey note saved.");
 const state=()=>JSON.parse(storage["project-galaxy:local-campaign:v1"]);
 assert.equal(state().changes[state().location.planetId+":"+state().location.regionId+":0,0"].note,"Test survey data");
 const adjacent=new Set(["1,0","-1,0","0,1","0,-1","1,-1","-1,1"]);
 const tile=find(elements.view,e=>e.tagName==="g"&&e.attributes["aria-label"]&&adjacent.has(e.attributes["aria-label"].split(" • ")[1])&&!e.attributes.class.includes("blocked"));
 assert.ok(tile);tile.click();
 assert.equal(btn(elements.info,"Return to orbit").disabled,true);
 find(elements.view,e=>e.attributes?.["aria-label"]?.endsWith(" • 0,0 • Ship")).click();
 assert.equal(find(elements.info,e=>e.tagName==="textarea").value,"Test survey data");
 btn(elements.info,"Return to orbit").click();
 assert.equal(state().location.planetId,null);
 elements.export.click();
 assert.equal(download,"project-galaxy-save.json");
 assert.deepEqual(JSON.parse(await saveUrl.text()),state());
 elements.galaxy.click();
 assert.equal(hexCount(elements.view),331);
});
