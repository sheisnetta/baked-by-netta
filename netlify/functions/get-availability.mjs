import {availabilitySettings,vacationActive,blockedDate,blockedSlots} from "./availability-settings.mjs";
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
 try{const store=getStore({name:process.env.CONTEXT==="production"?"baked-by-netta-store":"baked-by-netta-test-store",consistency:"strong"}),s=await availabilitySettings(store);return reply({booked:[...new Set([...await bookedTimes(store,date),...blockedSlots(s,date)])],closed:vacationActive(s)||blockedDate(s,date),message:vacationActive(s)?s.message:"This date is unavailable."});}catch{return reply({error:"Availability temporarily unavailable."},503);}
}
