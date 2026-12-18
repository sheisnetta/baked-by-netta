import {notifyPaidOwner} from "../paid-owner-email.mjs";
import { productionDeploy } from "../deploy-mode.mjs";
import {getStore} from "@netlify/blobs";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export default async request=>{
 if(request.method!=="POST")return reply({error:"Method not allowed"},405);
 const live=productionDeploy;
 if(!(live?/^(sk|rk)_live_/:/^sk_test_/).test(process.env.STRIPE_SECRET_KEY||""))return reply({error:"Payment verification unavailable"},503);
 try{
 const {sessionId}=await request.json();
 if(typeof sessionId!=="string"||!(live?/^cs_live_[a-zA-Z0-9]+$/:/^cs_test_[a-zA-Z0-9]+$/).test(sessionId))return reply({error:"Invalid session"},400);
 const response=await fetch("https://api.stripe.com/v1/checkout/sessions/"+encodeURIComponent(sessionId),{headers:{Authorization:"Bearer "+process.env.STRIPE_SECRET_KEY},signal:AbortSignal.timeout(8000)});
 if(!response.ok)return reply({error:"Unable to verify payment"},502);
 const s=await response.json(),id=s.metadata?.order_id;
 if(!/^[0-9a-f-]{36}$/i.test(id||""))return reply({error:"Order not found"},404);
 const store=getStore({name:productionDeploy?"baked-by-netta-store":"baked-by-netta-test-store",consistency:"strong"}),key="order-"+id+".json",order=await store.get(key,{type:"json"});
 if(!order||order.stripeSessionId!==s.id||s.client_reference_id!==id||s.livemode!==live||s.currency!=="usd"||s.amount_total!==Math.round(order.total*100))return reply({error:"Payment details do not match"},409);
 if(s.payment_status!=="paid"||s.status!=="complete")return reply({paid:false});
 if(["Refunded","Refund Pending"].includes(order.payment?.status))return reply({paid:false,refunded:true});
 if(order.payment?.status!=="Paid"){order.payment={status:"Paid",method:"Stripe",amount:s.amount_total/100,receivedAt:new Date().toISOString(),updatedAt:new Date().toISOString()};await store.setJSON(key,order);}
 const ownerNotification=await notifyPaidOwner(store,order,live);
 let receipt="pending";
 try{
 if(await store.get("stripe-receipt-"+id))receipt="sent";
 else if(process.env.RESEND_API_KEY){
 const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"stripe-receipt-"+id},body:JSON.stringify({from:"Baked By Netta <orders@bakedbynetta.co>",to:[order.email],subject:(live?"Payment received":"TEST payment received")+" — Baked By Netta ♡",text:(live?"Your payment of $":"Your test payment of $")+(s.amount_total/100).toFixed(2)+" has been verified. "+(Number(order.tip)>0?"This includes your optional tip of $"+Number(order.tip).toFixed(2)+". ":"")+(live?"":"No real money was charged. ")+"Order BBN-"+id.slice(0,8).toUpperCase()+" still awaits owner confirmation."}),signal:AbortSignal.timeout(5000)});
 if(mail.ok){await store.set("stripe-receipt-"+id,"sent");receipt="sent";}else receipt="failed";
 }else receipt="not_configured";
 }catch{receipt="failed";}
 return reply({paid:true,receipt,ownerNotification,testMode:!live,confirmationNumber:"BBN-"+id.slice(0,8).toUpperCase()});
 }catch{return reply({error:"Payment verification unavailable"},503);}
};

// Refresh preview deployment for receipt email configuration.
