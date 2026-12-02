import {getStore} from "@netlify/blobs";
import {loadInventory} from "./catalog.mjs";
export default async request=>{
 if(request.method!=="GET")return Response.json({error:"Method not allowed."},{status:405});
 try{const all=await loadInventory(getStore({name:process.env.CONTEXT==="production"?"baked-by-netta-store":"baked-by-netta-test-store",consistency:"strong"}));const inventory=Object.fromEntries(Object.entries(all).filter(([id,p])=>!p.hidden));return Response.json({inventory},{headers:{"Cache-Control":"no-store"}});}
 catch{return Response.json({error:"Inventory is temporarily unavailable."},{status:503});}
};