import {DurableObject} from 'cloudflare:workers';
import {newCampaign,applyCommand} from '../public/lib/campaign.js';
const json=(value,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
export default {
 async fetch(request,env) {
  const url=new URL(request.url);
  if(!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
  // No public campaign access until identity/role checks exist.
  // Explicit opt-in is for Wrangler local dev only; do not enable on public deployments.
  if(env.ENABLE_UNAUTHENTICATED_DEV_API!=="true") return json({error:"Campaign API is disabled pending authentication."},403);
  const match=/^\/api\/campaigns\/([a-zA-Z0-9_-]{16,64})\/(state|init|command)$/.exec(url.pathname);
  if(!match) return json({error:"Not found"},404);
  return env.CAMPAIGNS.getByName(match[1]).fetch(request);
 }
};
export class Campaign extends DurableObject {
 constructor(ctx,env) {
  super(ctx,env);
  this.sql=ctx.storage.sql;
  this.sql.exec("CREATE TABLE IF NOT EXISTS campaign (id INTEGER PRIMARY KEY CHECK(id=1), state TEXT NOT NULL)");
 }
 read(){return this.sql.exec("SELECT state FROM campaign WHERE id=1").toArray().map(r=>JSON.parse(r.state))[0]??null}
 write(state){this.sql.exec("INSERT INTO campaign (id,state) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state",JSON.stringify(state))}
 async fetch(request){
  const path=new URL(request.url).pathname.split("/").pop();
  if(request.method==="GET"&&path==="state"){
   const state=this.read();
   return state?json(state):json({error:"Campaign not found."},404);
  }
  if(request.method!=="POST"||!["init","command"].includes(path)) return json({error:"Method not allowed."},405);
  let body;
  try{const raw=await request.text();if(raw.length>4000) return json({error:"Request too large"},413);body=JSON.parse(raw);}
  catch{return json({error:"Invalid JSON."},400);}
  try{
   // No awaits between read, validation and write: each invocation applies atomically.
   const current=this.read();
   if(path==="init"){
    if(current) return json({error:"Campaign already exists."},409);
    const state=newCampaign(body.seed);this.write(state);return json(state,201);
   }
   if(!current) return json({error:"Campaign not found."},404);
   if(body.revision!==current.revision) return json({error:"Revision conflict.",state:current},409);
   const next=applyCommand(current,body);
   this.write(next);return json(next);
  }catch(error){return json({error:error.message},400)}
 }
}
