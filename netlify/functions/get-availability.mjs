import {getStore} from "@netlify/blobs";
export async function bookedTimes(store,date,exclude=""){
 const times=new Set();
 const {blobs=[]}=await store.list({prefix:"order-"});
 for(const blob of blobs){const o=await store.get(blob.key,{type:"json"});if(o&&o.id!==exclude&&o.status!=="Cancelled"&&o.pickupDate===date&&o.pickupTime)times.add(o.pickupTime);}
 return [...times].sort();
}
export default async function(request){
 const date=new URL(request.url).searchParams.get("date")||"";
 const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
 if(request.method!=="GET"||!/^\d{4}-\d{2}-\d{2}$/.test(date))return reply({error:"Choose a date."},400);
 try{return reply({booked:await bookedTimes(getStore({name:"baked-by-netta-store",consistency:"strong"}),date)});}catch{return reply({error:"Availability temporarily unavailable."},503);}
}
