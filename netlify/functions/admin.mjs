import {shippingSettings,digest,encryptShippingCode,ownerShippingView} from "../family-shipping.mjs";
import { productionDeploy } from "../deploy-mode.mjs";
import {loadDiscounts,saveDiscounts,validateDiscount} from "../discount-settings.mjs";
import {loadSiteSettings,validateSiteSettings,validateMenuSettings} from "../site-settings.mjs";
import {availabilitySettings,vacationActive,blockedDate,blockedSlots,orderSlots} from "./availability-settings.mjs";
import {bookedTimes} from "./get-availability.mjs";
import { getStore } from "@netlify/blobs";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
import {validateBox,boxDefaults} from "./box-settings.mjs";
import {loadCatalog,loadInventory,setFlavorHidden} from "./catalog.mjs";
function authorized(request) { const secret=process.env.ADMIN_PASSWORD; return Boolean(secret && request.headers.get("authorization")==="Bearer "+secret); }

function displayTime(t){if(!t)return "To be arranged";const [h,m]=t.split(":").map(Number);return (h%12||12)+":"+String(m).padStart(2,"0")+" "+(h>=12?"PM":"AM");}
async function sendOrderEmail(order,status){
 const templates={
 New:["Sweet news! Your preorder has been received ♡","Thank you for placing a preorder with Baked By Netta! I've received your request and will contact you within 24 hours to confirm your order details. Your order is not confirmed yet. I can't wait to bake something sweet for you!"],
 Confirmed:["Your preorder is officially confirmed! ♡","Your preorder has been confirmed! Your sweet treats are officially on my baking schedule. Thank you for supporting my small business. I look forward to baking for you!"],
 Completed:["Thank you for your sweet order! ♡","Thank you for ordering from Baked By Netta! I hope you enjoyed every bite of your freshly baked treats. I'd love to hear your feedback! Feel free to leave a review on my website."],
 Cancelled:["An update regarding your preorder","Your preorder with Baked By Netta has been cancelled. If you have any questions regarding your order or payment, please contact me through my website. I hope to bake something sweet for you in the future!"]
 };
 if(!order.email||!Object.hasOwn(templates,status))return "skipped";
 try{
 const [subject,message]=templates[status],first=String(order.name||"").trim().split(/\s+/)[0]||"there";
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=v=>"$"+Number(v).toFixed(2);
 const details=["Order number: BBN-"+order.id.slice(0,8).toUpperCase(),(order.status==="New"?"Preferred schedule: ":"Scheduled date/time: ")+order.pickupDate+" at "+displayTime(order.pickupTime),"Method: "+(order.fulfillment==="shipping"?"Shipping — "+order.shippingSpeed:order.fulfillment==="delivery"?"Local delivery":"Pickup"),...(order.items||[]).map(i=>i.name+" × "+i.quantity),...(Number(order.discount)>0?["Discount: −"+money(order.discount)]:[]),...(Number(order.tip)>0?["Optional tip: "+money(order.tip)]:[]),order.total==null?"Subtotal: "+money(order.subtotal)+" (delivery fee to be confirmed)":"Total: "+money(order.total)];
 const paymentMessage="Please contact bakedbynettaa@gmail.com for assistance with payment on your existing order.";
 const paymentHtml=status==="Confirmed"&&!order.stripeSessionId&&order.payment?.status!=="Paid"?"<p><strong>"+esc(paymentMessage)+"</strong></p>":"";
 const paymentText=status==="Confirmed"&&!order.stripeSessionId&&order.payment?.status!=="Paid"?"\n\n"+paymentMessage:"";
 const html='<div style="font-family:Arial,sans-serif;background:#fff7fa;padding:20px;color:#49343d"><div style="max-width:560px;margin:auto;background:white;border:1px solid #d8c3a0;border-radius:12px;padding:24px"><h1 style="color:#a66b82;text-align:center;font-family:Georgia,serif">Baked By Netta ♡</h1><p>Hi '+esc(first)+',</p><p>'+esc(message)+'</p><div style="background:#faedf2;padding:12px;border-radius:8px">'+details.map(d=>'<p>'+esc(d)+'</p>').join("")+'</div>'+paymentHtml+'<p><a href="https://bakedbynetta.co" style="color:#865265">'+(status==="Completed"?"Leave a review":"Visit my website")+'</a></p><p>With love,<br>Baked By Netta ♡</p></div></div>';
 if(!process.env.RESEND_API_KEY)return "failed";
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"order-"+order.id+"-"+status},body:JSON.stringify({from:"Baked By Netta <orders@bakedbynetta.co>",to:[order.email],subject,html,text:"Hi "+first+",\n\n"+message+"\n\n"+details.join("\n")+paymentText+"\n\nhttps://bakedbynetta.co\n\nWith love,\nBaked By Netta ♡"}),signal:AbortSignal.timeout(5000)});
 return response.ok?"sent":"failed";
 }catch{return "failed";}
}

export default async request => {
 if(!authorized(request)) return reply({error:"Unauthorized. Check the owner password."},401);
 const store=getStore({name:productionDeploy?"baked-by-netta-store":"baked-by-netta-test-store",consistency:"strong"});
 const defaults=await loadCatalog(store);
 if(request.method==="GET"){
  const {blobs=[]}=await store.list({prefix:"order-"}),orders=[];
  for(const blob of blobs){const item=await store.get(blob.key,{type:"json"});if(item)orders.push(item);}
  orders.sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  const inventory=await loadInventory(store);
  const shipping=await shippingSettings(store);
  return reply({orders,inventory,discounts:await loadDiscounts(store),siteSettings:await loadSiteSettings(store),shipping:ownerShippingView(shipping,process.env.ADMIN_PASSWORD),availability:await availabilitySettings(store),recipes:await store.get("recipes",{type:"json"})||{}});
 }
 if(request.method==="POST"){
  let data;try{data=await request.json();}catch{return reply({error:"Invalid request."},400);}
  if(data.action==="site-settings"){
   try{const settings=validateSiteSettings(data.settings,await loadSiteSettings(store));await store.setJSON("site-settings",settings);return reply({ok:true,settings});}catch(e){return reply({error:e.message||"Unable to save settings."},400);}
  }
  if(data.action==="menu-presentation"){
   try{const settings=await loadSiteSettings(store),{ids,entry}=validateMenuSettings(data,defaults);for(const id of ids)settings.menu[id]=entry;await store.setJSON("site-settings",settings);return reply({ok:true,settings});}catch(e){return reply({error:e.message||"Unable to save menu settings."},400);}
  }
  if(data.action==="menu-photo-upload"){
   try{
    if(typeof data.image!=="string"||data.image.length>2200000)return reply({error:"Choose an image smaller than 1.5 MB."},400);
    const buffer=Buffer.from(data.image,"base64");if(!buffer.length||buffer.length>1500000)return reply({error:"Choose an image smaller than 1.5 MB."},400);
    let ext="",mime="";
    if(buffer[0]===255&&buffer[1]===216&&buffer[2]===255){ext="jpg";mime="image/jpeg";}
    else if(buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))){ext="png";mime="image/png";}
    else if(buffer.subarray(0,4).toString()==="RIFF"&&buffer.subarray(8,12).toString()==="WEBP"){ext="webp";mime="image/webp";}
    if(!ext)return reply({error:"Use a JPG, PNG or WEBP photo."},400);
    const key="menu-"+crypto.randomUUID()+"."+ext;
    await getStore(productionDeploy?"baked-by-netta-menu-photos":"baked-by-netta-menu-photos-test").set(key,buffer,{metadata:{contentType:mime}});
    return reply({ok:true,key});
   }catch{return reply({error:"Unable to upload photo."},503);}
  }
  if(data.action==="discount-save"){
   try{
    const rules=await loadDiscounts(store),id=data.id?String(data.id):crypto.randomUUID();
    if(!/^[a-f0-9-]{36}$/i.test(id))return reply({error:"Invalid discount ID."},400);
    const index=rules.findIndex(r=>r.id===id);
    if(data.id&&index<0)return reply({error:"Discount not found. Refresh and try again."},404);
    const entry={id,...validateDiscount(data,defaults)};
    if(entry.scope==="promo"&&rules.some(r=>r.id!==id&&r.scope==="promo"&&r.code===entry.code))return reply({error:"That promo code already exists."},409);
    if(index<0&&rules.length>=100)return reply({error:"Delete an old discount before adding another."},400);
    if(index<0)rules.push(entry);else rules[index]=entry;
    await saveDiscounts(store,rules);return reply({ok:true,discounts:rules});
   }catch(e){return reply({error:e.message||"Unable to save discount."},400);}
  }
  if(data.action==="discount-delete"){
   const rules=await loadDiscounts(store),id=String(data.id||""),next=rules.filter(r=>r.id!==id);
   if(next.length===rules.length)return reply({error:"Discount not found."},404);
   await saveDiscounts(store,next);return reply({ok:true,discounts:next});
  }
  if(data.action==="review-delete"){
   const id=String(data.id||"");
   if(!/^[A-Za-z0-9_-]{1,100}$/.test(id))return reply({error:"Invalid review ID."},400);
   const reviews=getStore({name:productionDeploy?"baked-by-netta-reviews":"baked-by-netta-reviews-test",consistency:"strong"});
   const key="review-"+id+".json";
   try{
    const review=await reviews.get(key,{type:"json"});
    if(!review||review.id!==id)return reply({error:"Review not found."},404);
    await reviews.delete(key);
    const cleanup=[Promise.resolve().then(()=>reviews.delete("owner-reply-"+id+".json"))];
    const photoMatch=typeof review.photoUrl==="string"&&review.photoUrl.match(/^\/\.netlify\/functions\/review-photo\?key=(photo-[a-f0-9-]+\.(?:jpg|png|webp|gif))$/i);
    if(photoMatch)cleanup.push(Promise.resolve().then(()=>getStore(productionDeploy?"baked-by-netta-review-photos":"baked-by-netta-review-photos-test").delete(photoMatch[1])));
    const results=await Promise.allSettled(cleanup);
    return reply({ok:true,...(results.some(r=>r.status==="rejected")?{warning:"Review deleted, but an associated reply or photo could not be cleaned up."}:{})});
   }catch{return reply({error:"Unable to delete review. Please refresh and try again."},500);}
  }
  if(data.action==="review-reply"){
   const id=String(data.id||"");
   if(!/^[A-Za-z0-9_-]{1,100}$/.test(id))return reply({error:"Invalid review ID."},400);
   const reviews=getStore({name:productionDeploy?"baked-by-netta-reviews":"baked-by-netta-reviews-test",consistency:"strong"});
   const review=await reviews.get("review-"+id+".json",{type:"json"});
   if(!review||review.id!==id)return reply({error:"Review not found."},404);
   const replyKey="owner-reply-"+id+".json";
   if(data.remove===true){await reviews.delete(replyKey);return reply({ok:true,ownerReply:null});}
   const text=typeof data.text==="string"?data.text.trim():"";
   if(!text||text.length>1000)return reply({error:"Enter a reply of 1–1,000 characters."},400);
   const ownerReply={text,updatedAt:new Date().toISOString()};
   await reviews.setJSON(replyKey,ownerReply);
   return reply({ok:true,ownerReply});
  }
  if(data.action==="family-shipping"){const old=await shippingSettings(store),code=String(data.code||"").trim();if(typeof data.enabled!=="boolean"||typeof data.interstate!=="boolean"||(code&&!/^[A-Za-z0-9_-]{8,64}$/.test(code))||(data.enabled&&!code&&!old.hash))return reply({error:"Enter a valid code of 8–64 characters."},400);const next={enabled:data.enabled,interstate:data.interstate,hash:code?digest(code):old.hash,displayCode:code?encryptShippingCode(code,process.env.ADMIN_PASSWORD):(old.displayCode||"")};await store.setJSON("family-shipping-settings",next);return reply({ok:true,shipping:ownerShippingView(next,process.env.ADMIN_PASSWORD)});}
  if(data.action==="test-email"){
   const email=String(data.email||"").trim(),status=String(data.status||"");
   if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!["New","Confirmed","Completed","Cancelled"].includes(status))return reply({error:"Invalid test email or status."},400);
   const order={id:"TEST-"+crypto.randomUUID(),name:"Sample Customer",email,pickupDate:new Date().toISOString().slice(0,10),fulfillment:"pickup",items:[{name:"Chocolate Chip Cookie — 4 cookies",quantity:1}],subtotal:6,total:6};
   const emailStatus=await sendOrderEmail(order,status);
   return reply({ok:emailStatus==="sent",emailStatus,error:emailStatus==="sent"?undefined:"Test email failed. Check Resend logs and API key."},emailStatus==="sent"?200:502);
  }
  if(data.action==="recipe"){
   const recipes=await store.get("recipes",{type:"json"})||{},id=String(data.id||crypto.randomUUID());
   if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))return reply({error:"Invalid recipe ID."},400);
   if(data.remove===true){delete recipes[id];await store.setJSON("recipes",recipes);return reply({ok:true});}
   const p=data.recipe;
   if(!p||typeof p.name!=="string"||!p.name.trim()||p.name.length>120||!Number.isFinite(p.yield)||p.yield<=0||p.yield>10000||!Array.isArray(p.ingredients)||!p.ingredients.length||p.ingredients.length>100||!p.ingredients.every(i=>i&&typeof i.name==="string"&&i.name.trim()&&i.name.length<=120&&["g","oz","cup","tbsp","tsp","ml","each","stick"].includes(i.unit)&&(i.amountNote===undefined||typeof i.amountNote==="string"&&i.amountNote.length<=120)&&((Number.isFinite(i.amount)&&i.amount>0)||(i.amount===null&&typeof i.amountNote==="string"&&i.amountNote.trim())))||typeof p.notes!=="string"||p.notes.length>10000)return reply({error:"Invalid recipe."},400);
   recipes[id]=p;await store.setJSON("recipes",recipes);return reply({ok:true,id});
  }
  if(data.action==="availability"){
   const s=data.settings,date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
   if(!s||typeof s.vacation!=="boolean"||!(s.until===""||date(s.until))||typeof s.message!=="string"||s.message.length>500||!Array.isArray(s.ranges)||s.ranges.length>365||!s.ranges.every(r=>r&&date(r.start)&&date(r.end)&&r.start<=r.end)||!Array.isArray(s.times)||s.times.length>1000||!s.times.every(t=>t&&date(t.date)&&/^(?:[01]\d|2[0-3]):(?:00|30)$/.test(t.time)))return reply({error:"Invalid availability settings."},400);
   await store.setJSON("availability-settings",s);return reply({ok:true});
  }
  if(data.action==="catalog-flavor-visibility"){
   try{
    const count=await setFlavorHidden(store,defaults,data.group,data.productName,data.hidden);
    return reply({ok:true,count});
   }catch(e){return reply({error:e.message||"Unable to update visibility."},400);}
  }
  if(data.action==="catalog-delete"){
   const id=String(data.id||"");
   if(!Object.hasOwn(defaults,id)||defaults[id].deleted)return reply({error:"Product not found. Refresh and try again."},404);
   const saved=await store.get("catalog",{type:"json"})||{};
   // Preserve the package record so old orders can still be confirmed or restored.
   saved[id]={...defaults[id],...saved[id],deleted:true};
   await store.setJSON("catalog",saved);return reply({ok:true});
  }
  if(data.action==="catalog"){
   const id=String(data.id||crypto.randomUUID()),productName=String(data.productName||"").trim(),size=String(data.size||"").trim(),group=String(data.group||""),description=String(data.description||"").trim(),price=Number(data.price);
   if(!/^[a-zA-Z0-9-]{1,80}$/.test(id)||!productName||productName.length>100||!size||size.length>60||!["cookie","roll","cupcake","holiday"].includes(group)||description.length>1000||!Number.isFinite(price)||price<=0||price>10000||Math.abs(price*100-Math.round(price*100))>0.00001||typeof data.hidden!=="boolean")return reply({error:"Invalid product details."},400);
   const saved=await store.get("catalog",{type:"json"})||{};
   if(defaults[id]?.deleted||saved[id]?.deleted)return reply({error:"This product has been deleted. Add a new product instead."},409);
   let box;try{if(group==="holiday")box=validateBox(data.box??defaults[id]?.box??boxDefaults(id));}catch(e){return reply({error:e.message},400);}
   saved[id]={id,productName,name:productName+" — "+size,size,group,description,price,hidden:data.hidden,stock:defaults[id]?.stock??0,...(box?{box}:{})};
   await store.setJSON("catalog",saved);return reply({ok:true,id});
  }
  if(data.action==="inventory"){
   const current=await store.get("inventory",{type:"json"})||{},id=String(data.id||""),stock=Number(data.stock);
   if(!defaults[id]||defaults[id].deleted||!Number.isInteger(stock)||stock<0||stock>10000)return reply({error:"Enter a valid stock amount."},400);
   current[id]={...defaults[id],stock};await store.setJSON("inventory",current);return reply({ok:true,inventory:current});
  }
  if(data.action==="schedule"){
   const id=String(data.id||""),date=String(data.date||""),time=String(data.time||"");
   if(!/^[0-9a-f-]{36}$/i.test(id)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return reply({error:"Invalid schedule."},400);
   const key="order-"+id+".json",order=await store.get(key,{type:"json"});if(!order)return reply({error:"Order not found."},404);
   if(order.pickupDate===date&&order.pickupTime===time)return reply({ok:true,emailStatus:"skipped"});
   if(!orderSlots(order.fulfillment,true,await loadSiteSettings(store),order.deliveryCity,date).includes(time))return reply({error:"Choose an available time in 30-minute intervals."},400);
   if(order.status!=="Cancelled"&&(await bookedTimes(store,date,id)).includes(time))return reply({error:"That time is already booked."},409);
   const old=order.pickupDate+" at "+displayTime(order.pickupTime);order.requestedDate??=order.pickupDate;order.requestedTime??=order.pickupTime||null;order.pickupDate=date;order.pickupTime=time;await store.setJSON(key,order);
   let emailStatus="skipped";if(order.email){try{const method=order.fulfillment==="shipping"?"shipping preparation":order.fulfillment==="delivery"?"delivery":"pickup";const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"schedule-"+id+"-"+crypto.randomUUID()},body:JSON.stringify({from:"Baked By Netta <orders@bakedbynetta.co>",to:[order.email],subject:"Your "+method+" schedule has been updated ♡",text:"Hi "+order.name.split(" ")[0]+",\n\nYour "+method+" schedule has been updated.\nPrevious: "+old+"\nUpdated: "+date+" at "+displayTime(time)+" (Eastern time)\nOrder number: BBN-"+id.slice(0,8).toUpperCase()+"\n\nIf this time does not work for you, please let me know. Thank you for supporting Baked By Netta! ♡"}),signal:AbortSignal.timeout(5000)});emailStatus=response.ok?"sent":"failed";}catch{emailStatus="failed";}}
   return reply({ok:true,emailStatus});
  }
  if(data.action==="stripe-refund"){
   const id=String(data.id||"");
   if(!/^[0-9a-f-]{36}$/i.test(id)||data.confirm!==true)return reply({error:"Confirm the refund first."},400);
   const key="order-"+id+".json",order=await store.get(key,{type:"json"});
   if(!order?.stripeSessionId||!["Paid","Refund Pending","Refunded"].includes(order.payment?.status))return reply({error:"No verified Stripe payment available to refund."},409);
   if(order.payment.status==="Refunded")return reply({ok:true,refundStatus:"succeeded"});
   const apiKey=process.env.STRIPE_SECRET_KEY;
   if(!(productionDeploy?/^(sk|rk)_live_/:/^sk_test_/).test(apiKey||""))return reply({error:"Stripe key unavailable."},503);
   const headers={Authorization:"Bearer "+apiKey};
   try{
    const sr=await fetch("https://api.stripe.com/v1/checkout/sessions/"+encodeURIComponent(order.stripeSessionId),{headers,signal:AbortSignal.timeout(7000)});
    if(!sr.ok)return reply({error:"Unable to verify original Stripe payment."},502);
    const s=await sr.json(),amount=Math.round(order.total*100);
    if(s.id!==order.stripeSessionId||s.metadata?.order_id!==id||s.client_reference_id!==id||s.livemode!==productionDeploy||s.currency!=="usd"||s.amount_total!==amount||s.payment_status!=="paid"||typeof s.payment_intent!=="string"||!Number.isSafeInteger(amount)||amount<=0)return reply({error:"Original payment details do not match."},409);
    let refund;
    if(order.payment.refundId){
     const rr=await fetch("https://api.stripe.com/v1/refunds/"+encodeURIComponent(order.payment.refundId),{headers,signal:AbortSignal.timeout(7000)});
     if(!rr.ok)return reply({error:"Unable to check existing refund. Do not submit another refund in Stripe."},502);
     refund=await rr.json();
    }else{
     const rr=await fetch("https://api.stripe.com/v1/refunds",{method:"POST",headers:{...headers,"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":"full-refund-"+id},body:new URLSearchParams({payment_intent:s.payment_intent,amount:String(amount),"metadata[order_id]":id}),signal:AbortSignal.timeout(7000)});
     refund=await rr.json();
     if(!rr.ok)return reply({error:rr.status===403?"Stripe key needs refund write permission. No refund was confirmed.": "Stripe did not confirm the refund: "+String(refund.error?.message||"Check Stripe before retrying.").slice(0,300)},502);
    }
    if(refund.payment_intent!==s.payment_intent||refund.amount!==amount||refund.currency!=="usd"||!refund.id)return reply({error:"Refund details mismatch. Check Stripe before retrying."},409);
    const fresh=await store.get(key,{type:"json"});
    if(!fresh)return reply({error:"Refund submitted but order unavailable; check Stripe."},503);
    fresh.payment={...fresh.payment,refundId:refund.id,refundStatus:refund.status,updatedAt:new Date().toISOString(),status:refund.status==="succeeded"?"Refunded":refund.status==="failed"||refund.status==="canceled"?"Paid":"Refund Pending",amount:refund.status==="succeeded"?0:amount/100};
    await store.setJSON(key,fresh);
    let emailStatus="skipped";
    if(refund.status==="succeeded"&&fresh.email&&process.env.RESEND_API_KEY){
     try{const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"refund-email-"+refund.id},body:JSON.stringify({from:"Baked By Netta <orders@bakedbynetta.co>",to:[fresh.email],subject:"Refund issued — Baked By Netta ♡",text:"Your payment refund of $"+(amount/100).toFixed(2)+" for order BBN-"+id.slice(0,8).toUpperCase()+" has been issued to your original payment method. Your bank may take several business days to post it."}),signal:AbortSignal.timeout(5000)});emailStatus=mail.ok?"sent":"failed";}catch{emailStatus="failed";}
    }
    return reply({ok:true,refundStatus:refund.status,emailStatus});
   }catch{return reply({error:"Refund outcome could not be verified. Use the same refund button to check again; do not issue a separate refund."},503);}
  }
  if(data.action==="payment"){
   const id=String(data.id||""),status=String(data.paymentStatus||""),method=String(data.method||""),amount=Number(data.amount);
   if(!/^[0-9a-f-]{36}$/i.test(id)||!["Unpaid","Partially Paid","Paid","Refunded"].includes(status)||!["","Venmo","PayPal","Cash"].includes(method)||!Number.isFinite(amount)||amount<0||amount>100000||Math.abs(amount*100-Math.round(amount*100))>0.00001)return reply({error:"Invalid payment details."},400);
   const key="order-"+id+".json",order=await store.get(key,{type:"json"});if(!order)return reply({error:"Order not found."},404);
   const cents=Math.round(amount*100),total=order.total==null?null:Math.round(Number(order.total)*100);
   if((["Unpaid","Refunded"].includes(status)&&cents!==0)||(status==="Paid"&&(total===null||cents!==total||!method))||(status==="Partially Paid"&&(cents<=0||(total!==null&&cents>=total)||!method)))return reply({error:"Payment status and amount must agree with the order total. Refunded and unpaid orders must have zero net received."},400);
   if(order.stripeSessionId)return reply({error:"Stripe payments are verified automatically. Manage refunds in Stripe."},409);
   const previous=order.payment||{},changed=previous.status!==status||previous.amount!==amount||previous.method!==method;
   order.payment={status,method,amount:cents/100,receivedAt:cents>0?(changed?new Date().toISOString():previous.receivedAt||new Date().toISOString()):null,updatedAt:new Date().toISOString()};
   await store.setJSON(key,order);
   let emailStatus="skipped";
   if(status==="Paid"&&previous.status!=="Paid"&&order.email){
    try{
     const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"payment-"+id+"-"+order.payment.updatedAt},body:JSON.stringify({from:"Baked By Netta <orders@bakedbynetta.co>",to:[order.email],subject:"Payment received — Baked By Netta ♡",text:"Thank you! Your payment of $"+amount.toFixed(2)+" via "+method+" has been recorded in full for order BBN-"+id.slice(0,8).toUpperCase()+". Your outstanding balance is $0.00.\\n\\nWith love,\\nBaked By Netta ♡"}),signal:AbortSignal.timeout(5000)});
     emailStatus=response.ok?"sent":"failed";
    }catch{emailStatus="failed";}
   }
   return reply({ok:true,emailStatus});
  }
  if(data.action==="delete-order"){
   const id=String(data.id||"");
   if(!/^[0-9a-f-]{36}$/i.test(id)||typeof data.restoreStock!=="boolean")return reply({error:"Invalid deletion request."},400);
   const key="order-"+id+".json",order=await store.get(key,{type:"json"});
   if(!order)return reply({error:"Order not found. Refresh the dashboard."},404);
   if(order.stripeSessionId&&order.payment?.status!=="Refunded"){
    if(order.payment?.status!=="Unpaid"||Number(order.payment?.amount)!==0)return reply({error:"Stripe orders must be reconciled before deletion."},409);
    try{
     const secret=process.env.STRIPE_SECRET_KEY;
     if(!secret)throw new Error("Stripe unavailable");
     const url="https://api.stripe.com/v1/checkout/sessions/"+encodeURIComponent(order.stripeSessionId);
     const headers={Authorization:"Bearer "+secret};
     const read=async()=>{const r=await fetch(url,{headers,signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error("Stripe verification failed");return r.json();};
     let session=await read();
     if(session.payment_status!=="unpaid")return reply({error:"Stripe reports a payment. Reconcile before deletion."},409);
     if(session.status==="open"){
      const r=await fetch(url+"/expire",{method:"POST",headers,signal:AbortSignal.timeout(8000)});
      if(!r.ok)throw new Error("Could not close checkout");
      session=await read();
     }
     if(session.status!=="expired"||session.payment_status!=="unpaid"||session.payment_intent)return reply({error:"Stripe checkout is not safely closed or has a payment intent. Reconcile before deletion."},409);
     const latest=await store.get(key,{type:"json"});
     if(!latest||latest.stripeSessionId!==order.stripeSessionId||latest.payment?.status!=="Unpaid"||Number(latest.payment?.amount)!==0)return reply({error:"Order changed during verification. Refresh and try again."},409);
    }catch{return reply({error:"Unable to verify or close Stripe checkout. No order was deleted. Try again."},503);}
   }
   if(data.restoreStock&&order.stockDeducted){
    const current=await store.get("inventory",{type:"json"})||{},needed={};
    for(const item of order.items||[]){const qty=Number(item.quantity);if(!Object.hasOwn(defaults,item.id)||!Number.isInteger(qty)||qty<1)return reply({error:"Invalid order item."},400);needed[item.id]=(needed[item.id]||0)+qty;}
    for(const [id,qty] of Object.entries(needed)){const stock=Number(current[id]?.stock??defaults[id].stock)+qty;if(!Number.isInteger(stock)||stock>10000)return reply({error:"Restored stock exceeds inventory limit."},400);current[id]={...defaults[id],stock};}
    await store.setJSON("inventory",current);
    order.stockDeducted=false;await store.setJSON(key,order);
   }
   await store.delete(key);
   return reply({ok:true});
  }
  if(data.action==="status"){
   const id=String(data.id||""),status=String(data.status||"");
   if(!["New","Contacted","Confirmed","Completed","Cancelled"].includes(status))return reply({error:"Invalid order status."},400);
   const key="order-"+id+".json",order=await store.get(key,{type:"json"});if(!order)return reply({error:"Order not found."},404);
   if(status!=="Cancelled"&&order.pickupTime&&(await bookedTimes(store,order.pickupDate,id)).includes(order.pickupTime))return reply({error:"That time is already booked. Reschedule this order first."},409);
   if(order.stripeSessionId&&["Confirmed","Completed"].includes(status)&&order.payment?.status!=="Paid")return reply({error:"Card payment must be verified before confirming or completing this order."},409);
   // Deduct each order once, including previously confirmed orders without a deduction marker.
   if(["Confirmed","Completed"].includes(status) && !order.stockDeducted){
    const current=await store.get("inventory",{type:"json"})||{},needed={};
    for(const item of order.items||[]){const qty=Number(item.quantity);if(!defaults[item.id]||!Number.isInteger(qty)||qty<1)return reply({error:"Invalid order item."},400);needed[item.id]=(needed[item.id]||0)+qty;}
    for(const [id,qty] of Object.entries(needed)){if(Number(current[id]?.stock??defaults[id].stock)<qty)return reply({error:defaults[id].name+" has insufficient stock."},409);}
    for(const [id,qty] of Object.entries(needed)){current[id]={...defaults[id],stock:Number(current[id]?.stock??defaults[id].stock)-qty};}
    await store.setJSON("inventory",current);order.stockDeducted=true;
   }
   const changed=order.status!==status;
   order.status=status;await store.setJSON(key,order);
   const emailStatus=changed?await sendOrderEmail(order,status):"skipped";
   return reply({ok:true,order,emailStatus});
  }
  return reply({error:"Unknown action."},400);
 }
 return reply({error:"Method not allowed."},405);
};


