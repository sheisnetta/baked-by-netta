import {getStore} from "@netlify/blobs";
import {productionDeploy} from "../deploy-mode.mjs";
export default async request=>{
 if(request.method!=="GET")return new Response("Method not allowed",{status:405});
 const key=new URL(request.url).searchParams.get("key")||"";
 if(!/^menu-[a-f0-9-]+\.(jpg|png|webp)$/.test(key))return new Response("Not found",{status:404});
 try{const store=getStore(productionDeploy?"baked-by-netta-menu-photos":"baked-by-netta-menu-photos-test"),data=await store.get(key,{type:"arrayBuffer"});if(!data)return new Response("Not found",{status:404});const type=key.endsWith(".jpg")?"image/jpeg":key.endsWith(".png")?"image/png":"image/webp";return new Response(data,{headers:{"Content-Type":type,"X-Content-Type-Options":"nosniff","Cache-Control":"public,max-age=86400"}});}catch{return new Response("Photo unavailable",{status:503});}
};
