import {availabilitySettings,vacationActive} from "./availability-settings.mjs";
import {getStore} from "@netlify/blobs";
import {loadInventory} from "./catalog.mjs";
export default async request=>{
 if(request.method!=="GET")return Response.json({error:"Method not allowed."},{status:405});
 try{const store=getStore({name:process.env.CONTEXT==="production"?"baked-by-netta-store":"baked-by-netta-test-store",consistency:"strong"});const all=await loadInventory(store),s=await availabilitySettings(store);const inventory=Object.fromEntries(Object.entries(all).filter(([id,p])=>!p.hidden));return Response.json({inventory,vacation:{active:vacationActive(s),message:s.message,until:s.until}},{headers:{"Cache-Control":"no-store"}});}
 catch{return Response.json({error:"Inventory is temporarily unavailable."},{status:503});}
};