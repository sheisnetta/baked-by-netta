import {getStore} from "@netlify/blobs";
import {productionDeploy} from "../deploy-mode.mjs";
import {shippingAllowed} from "./shipping-access-lib.mjs";
export default async request=>{
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
 if(request.method!=="POST")return reply({error:"Method not allowed"},405);
 try{const data=await request.json();const store=getStore({name:productionDeploy?"baked-by-netta-store":"baked-by-netta-test-store",consistency:"strong"});return reply({allowed:await shippingAllowed(store,data)});}catch{return reply({allowed:false},400);}
};
