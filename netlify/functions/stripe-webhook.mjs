import {notifyPaidOwner} from "../paid-owner-email.mjs";
import { productionDeploy } from "../deploy-mode.mjs";
import {createHmac,timingSafeEqual} from "node:crypto";
import {getStore} from "@netlify/blobs";
const reply=(body,status=200)=>Response.json(body,{status});
export default async request=>{
 if(request.method!=="POST")return reply({error:"Method not allowed"},405);
 const secret=process.env.STRIPE_WEBHOOK_SECRET;
 const live=productionDeploy;
 if(!secret||!(live?/^(sk|rk)_live_/:/^sk_test_/).test(process.env.STRIPE_SECRET_KEY||""))return reply({error:"Webhook unavailable"},503);
 try{
 const raw=await request.text(),parts=(request.headers.get("stripe-signature")||"").split(","),timestamp=parts.find(p=>p.startsWith("t="))?.slice(2);
 if(!timestamp||!/^\d+$/.test(timestamp)||Math.abs(Date.now()/1000-Number(timestamp))>300)return reply({error:"Invalid signature"},400);
 const expected=createHmac("sha256",secret).update(timestamp+"."+raw).digest();
 if(!parts.filter(p=>/^v1=[a-f0-9]{64}$/i.test(p)).some(p=>timingSafeEqual(expected,Buffer.from(p.slice(3),"hex"))))return reply({error:"Invalid signature"},400);
 const event=JSON.parse(raw),s=event.data?.object;
 if(event.livemode!==live||!["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.expired","checkout.session.async_payment_failed"].includes(event.type))return reply({ok:true});
 const id=s?.metadata?.order_id;if(!/^[0-9a-f-]{36}$/i.test(id||""))return reply({ok:true});
 const store=getStore({name:productionDeploy?"baked-by-netta-store":"baked-by-netta-test-store",consistency:"strong"}),key="order-"+id+".json",order=await store.get(key,{type:"json"});
 if(!order)return reply({error:"Order not yet available"},503);
 if(order.stripeSessionId!==s.id||s.client_reference_id!==id||s.currency!=="usd"||s.amount_total!==Math.round(order.total*100))return reply({error:"Order mismatch"},409);
 if(["Refunded","Refund Pending"].includes(order.payment?.status))return reply({ok:true});
 if(s.payment_status==="paid"&&s.status==="complete"){
 if(order.payment?.status!=="Paid"){order.payment={status:"Paid",method:"Stripe",amount:s.amount_total/100,receivedAt:new Date().toISOString(),updatedAt:new Date().toISOString()};await store.setJSON(key,order);}
 const ownerNotification=await notifyPaidOwner(store,order,live);
 if(!await store.get("stripe-receipt-"+id)){
 if(!process.env.RESEND_API_KEY)return reply({error:"Email not configured"},503);
 const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"stripe-receipt-"+id},body:JSON.stringify({from:"Baked By Netta <orders@bakedbynetta.co>",to:[order.email],subject:(live?"Payment received":"TEST payment received")+" — Baked By Netta ♡",text:(live?"Your payment of $":"Your test payment of $")+(s.amount_total/100).toFixed(2)+" has been verified. "+(Number(order.tip)>0?"This includes your optional tip of $"+Number(order.tip).toFixed(2)+". ":"")+(live?"":"No real money was charged. ")+"Order BBN-"+id.slice(0,8).toUpperCase()+" still awaits owner confirmation."}),signal:AbortSignal.timeout(5000)});
 if(!mail.ok)return reply({error:"Receipt delivery failed"},503);
 await store.set("stripe-receipt-"+id,"sent");
 }
 if(ownerNotification!=="sent")return reply({error:"Owner notification failed"},503);
 }else if(order.payment?.status!=="Paid"&&["checkout.session.expired","checkout.session.async_payment_failed"].includes(event.type)){order.payment={status:"Unpaid",method:"Stripe",amount:0,checkoutStatus:event.type==="checkout.session.expired"?"Expired":"Failed"};await store.setJSON(key,order);}
 return reply({ok:true});
 }catch{return reply({error:"Webhook processing failed"},503);}
};

// Preview rebuild for webhook environment configuration.
