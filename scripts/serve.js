import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
const root=resolve("public");
const mime={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8"};
const port=Number(process.env.PORT||8080);
createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,"http://localhost");
 const path=resolve(root,"."+decodeURIComponent(url.pathname==="/"?"/index.html":url.pathname));
 if(!path.startsWith(root+sep)) throw new Error("Invalid path");
 const body=await readFile(path);
 res.writeHead(200,{"Content-Type":mime[extname(path)]||"application/octet-stream","Cache-Control":"no-cache"});
 res.end(body);
 }catch{res.writeHead(404);res.end("Not found");}
}).listen(port,"127.0.0.1",()=>console.log("Project Galaxy: http://127.0.0.1:"+port));
