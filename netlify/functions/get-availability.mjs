import { productionDeploy } from "../deploy-mode.mjs";
import {loadSiteSettings} from "../site-settings.mjs";
import {availabilitySettings,vacationActive,blockedDate,blockedSlots,orderSlots} from "./availability-settings.mjs";
import {getStore} from "@netlify/blobs";
export async function bookedTimes(store,date,exclude=""){
 const times=new Set();
 const {blobs=[]}=await store.list({prefix:"order-"});
 for(const blob of blobs){const o=await store.get(blob.key,{type:"json"});if(!o||o.id===exclude||o.status==="Cancelled"||o.pickupDate!==date||!o.pickupTime)continue;
 if(o.stripeSessionId&&o.payment?.status==="Unpaid"){
 if(["Expired","Failed"].includes(o.payment.checkoutStatus))continue;
 const due=o.stripeExpiresAt?o.stripeExpiresAt*1000:Date.parse(o.createdAt)+1800000;
 if(Date.now()>=due&&(productionDeploy?/^(sk|rk)_live_/:/^sk_test_/).test(process.env.STRIPE_SECRET_KEY||"")){
 try{const r=await fetch("https://api.stripe.com/v1/checkout/sessions/"+encodeURIComponent(o.stripeSessionId),{headers:{Authorization:"Bearer "+process.env.STRIPE_SECRET_KEY},signal:AbortSignal.timeout(3000)});if(r.ok){const s=await r.json();if(s.id===o.stripeSessionId&&s.metadata?.order_id===o.id&&s.status==="expired"&&s.payment_status==="unpaid")continue;}}catch{}
 }
 }
 times.add(o.pickupTime);}
 return [...times].sort();
}
export default async function(request){
 const params=new URL(request.url).searchParams,date=params.get("date")||"",fulfillment=params.get("fulfillment")||"pickup",city=params.get("city")||"";
 const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
 if(request.method!=="GET"||!/^\d{4}-\d{2}-\d{2}$/.test(date))return reply({error:"Choose a date."},400);
 try{const store=getStore({name:productionDeploy?"baked-by-netta-store":"baked-by-netta-test-store",consistency:"strong"}),s=await availabilitySettings(store),settings=await loadSiteSettings(store),booked=await bookedTimes(store,date),full=settings.maxOrdersPerDay>0&&booked.length>=settings.maxOrdersPerDay;return reply({slots:orderSlots(fulfillment,false,settings,city,date),booked:[...new Set([...booked,...blockedSlots(s,date)])],closed:vacationActive(s)||blockedDate(s,date)||full,message:vacationActive(s)?s.message:full?"This date has reached its order limit.":"This date is unavailable."});}catch{return reply({error:"Availability temporarily unavailable."},503);}
}

