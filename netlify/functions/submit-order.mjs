import { productionDeploy } from "../deploy-mode.mjs";
import {calculateDiscount,promoMinimumCents,promoMinimumMet} from "../../discounts.mjs";
import {loadDiscounts,publicDiscounts,findPromo} from "../discount-settings.mjs";
import {loadSiteSettings,productAvailable,deliveryRate} from "../site-settings.mjs";
import {shippingAllowed,shippingSettings,shippingRates,validShippingAddress,shippingEligible} from "../family-shipping.mjs";
import {stripeCheckout} from "./stripe-checkout.mjs";
import {availabilitySettings,vacationActive,blockedDate,blockedSlots,orderSlots} from "./availability-settings.mjs";
import {bookedTimes} from "./get-availability.mjs";
import { getStore } from "@netlify/blobs";
import { randomUUID } from "node:crypto";

const reply = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
import {boxDateAllowed} from "./box-settings.mjs";
import {loadInventory} from "./catalog.mjs";
function localDateInBoston() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function addDays(iso, days) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0,10); }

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
 const details=["Order number: BBN-"+order.id.slice(0,8).toUpperCase(),(order.status==="New"?"Preferred schedule: ":"Scheduled date/time: ")+order.pickupDate+" at "+displayTime(order.pickupTime),"Method: "+(order.fulfillment==="delivery"?"Local delivery":"Pickup"),...(order.items||[]).map(i=>i.name+" × "+i.quantity),order.total==null?"Subtotal: "+money(order.subtotal)+" (delivery fee to be confirmed)":"Total: "+money(order.total)];
 const html='<div style="font-family:Arial,sans-serif;background:#fff7fa;padding:20px;color:#49343d"><div style="max-width:560px;margin:auto;background:white;border:1px solid #d8c3a0;border-radius:12px;padding:24px"><h1 style="color:#a66b82;text-align:center;font-family:Georgia,serif">Baked By Netta ♡</h1><p>Hi '+esc(first)+',</p><p>'+esc(message)+'</p><div style="background:#faedf2;padding:12px;border-radius:8px">'+details.map(d=>'<p>'+esc(d)+'</p>').join("")+'</div><p><a href="https://bakedbynetta.co" style="color:#865265">'+(status==="Completed"?"Leave a review":"Visit my website")+'</a></p><p>With love,<br>Baked By Netta ♡</p></div></div>';
 if(!process.env.RESEND_API_KEY)return "failed";
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"order-"+order.id+"-"+status},body:JSON.stringify({from:"Baked By Netta <orders@bakedbynetta.co>",to:[order.email],subject,html,text:"Hi "+first+",\n\n"+message+"\n\n"+details.join("\n")+"\n\nhttps://bakedbynetta.co\n\nWith love,\nBaked By Netta ♡"}),signal:AbortSignal.timeout(5000)});
 return response.ok?"sent":"failed";
 }catch{return "failed";}
}


async function notifyOwner(order){
 try{
 const to=String(process.env.OWNER_EMAIL||"").trim();
 if(!to||!process.env.RESEND_API_KEY){console.warn("Owner notification configuration missing");return "failed";}
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=v=>"$"+Number(v).toFixed(2);
 const details=["Order number: BBN-"+order.id.slice(0,8).toUpperCase(),"Customer: "+order.name,"Phone: "+order.phone,"Email: "+order.email,(order.status==="New"?"Preferred schedule: ":"Scheduled date/time: ")+order.pickupDate+" at "+displayTime(order.pickupTime),"Method: "+(order.fulfillment==="delivery"?"Local delivery":"Pickup"),...(order.fulfillment==="delivery"?["Delivery: "+order.deliveryAddress+", "+order.deliveryCity]:[]),...order.items.map(i=>i.name+" × "+i.quantity),order.total==null?"Subtotal: "+money(order.subtotal)+" (delivery fee to be confirmed)":"Total: "+money(order.total),"Status: New — Pending confirmation",...(order.notes?["Notes: "+order.notes]:[])];
 const html='<div style="font-family:Arial,sans-serif;background:#fff7fa;padding:20px;color:#49343d"><div style="max-width:560px;margin:auto;background:white;border:1px solid #d8c3a0;border-radius:12px;padding:24px"><h1 style="color:#a66b82;text-align:center">Baked By Netta ♡</h1><h2>New preorder!</h2><p>A customer has just placed an order on your website.</p>'+details.map(d=>'<p>'+esc(d)+'</p>').join("")+'<p><a href="https://bakedbynetta.co/owner.html" style="color:#865265">View order dashboard</a></p></div></div>';
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"owner-new-"+order.id},body:JSON.stringify({from:"Baked By Netta <orders@bakedbynetta.co>",to:[to],subject:"You've received a new preorder! 🩷",html,text:details.join("\n")+"\n\nhttps://bakedbynetta.co/owner.html"}),signal:AbortSignal.timeout(5000)});
 if(!response.ok)console.warn("Owner notification rejected",response.status);
 return response.ok?"sent":"failed";
 }catch{console.warn("Owner notification failed");return "failed";}
}

export default async request => {
  if (request.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  let data;
  try { data = await request.json(); } catch { return reply({ error: "Please review your order details." }, 400); }
  const tipCents=data.tipCents===undefined?0:data.tipCents;
  if(!Number.isSafeInteger(tipCents)||tipCents<0)return reply({error:"Invalid tip. Choose No tip or enter a nonnegative amount with up to two decimal places."},400);
  const tip=tipCents/100;
  const name = String(data.name || "").trim().slice(0,80);
  const email = String(data.email || "").trim();
  if(email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({error:"Please enter a valid email address."},400);
  const phone = String(data.phone || "").trim().slice(0,30);
  const notes = String(data.notes || "").trim().slice(0,1000);
  const pickupDate = String(data.pickupDate || "");
  const fulfillment = String(data.fulfillment || "");
  const pickupTime=String(data.pickupTime||"");
  const store = getStore({name:productionDeploy?"baked-by-netta-store":"baked-by-netta-test-store",consistency:"strong"}),siteSettings=await loadSiteSettings(store);
  const deliveryCity = String(data.deliveryCity || "").trim().slice(0,80);
  const deliveryAddress = String(data.deliveryAddress || "").trim().slice(0,180);
  const items = Array.isArray(data.items) ? data.items : [];
  const defaults = await loadInventory(store);
  const hasCookieBox=items.some(i=>defaults[i?.id]?.group==="holiday");
  if(hasCookieBox&&fulfillment==="shipping")return reply({error:"Seasonal boxes are not available for shipping."},400);
  if (!name || !phone || !/^\d{4}-\d{2}-\d{2}$/.test(pickupDate) || !["pickup","delivery","shipping"].includes(fulfillment) || !items.length || items.length > 100) {
    return reply({ error: "Please enter your name, phone number, preferred date, fulfillment method, and at least one item." }, 400);
  }
  if (pickupDate < addDays(localDateInBoston(), hasCookieBox ? siteSettings.holidayLeadDays : siteSettings.leadDays)) return reply({ error: hasCookieBox ? "Please choose an available date." : "Please choose a preferred date at least "+siteSettings.leadDays+" days in advance." }, 400);
  if (fulfillment === "delivery" && (!deliveryCity || !deliveryAddress)) return reply({ error: "Please enter your delivery address and city or town." }, 400);
  if(fulfillment==="delivery"&&deliveryRate(siteSettings,deliveryCity)===null)return reply({error:"That city is outside the current delivery area. Please choose pickup."},400);
  if(!orderSlots(fulfillment,false,siteSettings,deliveryCity,pickupDate).includes(pickupTime))return reply({error:fulfillment==="delivery"?"Choose a time within the delivery hours for your selected day.":"Choose an available time."},400);
  const shipping=fulfillment==="shipping",shippingSpeed=String(data.shippingSpeed||"");
  const shipSettings=shipping?await shippingSettings(store):null,shippingAddress=shipping?validShippingAddress(data,shipSettings):null;
  if(shipping&&(!await shippingAllowed(store,data.shippingCode)||!Object.hasOwn(shippingRates,shippingSpeed)||!shippingAddress))return reply({error:"Valid promo code, shipping speed and eligible shipping address required."},400);
  const settings=await availabilitySettings(store);
  if(vacationActive(settings)||blockedDate(settings,pickupDate)||blockedSlots(settings,pickupDate).includes(pickupTime))return reply({error:vacationActive(settings)?settings.message:"That date or time is unavailable."},409);
  const saved = defaults;
  if(new Set(items.map(i=>String(i.id))).size!==items.length)return reply({error:"Duplicate cart items."},400);
  const cleanItems = []; let subtotal = 0;
  for (const requested of items) {
    const key = String(requested.id || ""), qty = Number(requested.quantity), product = defaults[key];
    const stock = Number(saved?.[key]?.stock ?? product?.stock ?? 0);
    if (!product || product.hidden || !productAvailable(siteSettings,key) || !Number.isInteger(qty) || qty < 1 || qty > 20) return reply({ error: "One of the selected items is invalid." }, 400);
    if(product.group==="holiday"&&!boxDateAllowed(product.box,pickupDate,fulfillment))return reply({error:product.productName+" is not available on that date. Choose another date."},400);
    if(shipping&&!shippingEligible(key,product))return reply({error:"Only cookies other than Churro are eligible for shipping. Please remove pickup-only or delivery-only items from your cart."},400);
    if (stock < qty) return reply({ error: product.name + " does not have enough availability. Please update your cart." }, 409);
    cleanItems.push({ id:key, name:product.name, quantity:qty, unitPrice:product.price, lineTotal:product.price*qty,...(product.group==="holiday"?{boxContents:product.box.contents.map(({name,description})=>({name,description}))}:{}) });
    subtotal += product.price*qty;
  }
  if(Math.round(subtotal*100)<siteSettings.minSubtotalCents)return reply({error:"Order minimum before discounts is $"+(siteSettings.minSubtotalCents/100).toFixed(2)+"."},400);
  const rate=fulfillment==="delivery"?deliveryRate(siteSettings,deliveryCity):0;
  if(rate===null)return reply({error:"That city is outside the current delivery area. Please choose pickup."},400);
  const deliveryFee=rate/100;
  const shippingFee=shipping?shippingRates[shippingSpeed]:0;
  const rules=await loadDiscounts(store);
  const code=typeof data.discountCode==="string"?data.discountCode.trim():"";
  const promo=code?findPromo(rules,code):null;
  if(code&&!promo)return reply({error:"That discount code is no longer available. Remove it or try another code."},409);
  const quote=calculateDiscount(cleanItems,publicDiscounts(rules),promo);
  if(promo&&!promoMinimumMet(promo,quote.subtotalCents))return reply({error:"Promo code "+promo.code+" requires a merchandise subtotal of $"+(promoMinimumCents(promo)/100).toFixed(2)+" before fees and discounts. Add items or remove the code."},400);
  if(data.expectedDiscountCents!==undefined&&data.expectedDiscountCents!==quote.discountCents)return reply({error:"The discount changed. Refresh your cart before checkout."},409);
  const discount=quote.discountCents/100;
  const total=(quote.subtotalCents-quote.discountCents+Math.round((deliveryFee+shippingFee)*100)+tipCents)/100;
  if(data.expectedTotalCents!==undefined&&data.expectedTotalCents!==Math.round(total*100))return reply({error:"Prices or fees have changed. Refresh the cart and review the total."},409);
  const paymentMethod=String(data.paymentMethod||"Stripe");if(paymentMethod!=="Stripe")return reply({error:"Please pay securely through Stripe."},400);
  const order = { paymentPreference:paymentMethod,id:randomUUID(), name, phone, email, notes, pickupDate, pickupTime, requestedDate:pickupDate, requestedTime:pickupTime, fulfillment, deliveryCity:fulfillment === "delivery" ? deliveryCity : "", deliveryAddress:fulfillment === "delivery" ? deliveryAddress : "", items:cleanItems, subtotal, discount, discountLabel:quote.label, discountCode:quote.kind==="promo"?promo.code:"", tip, deliveryFee, shippingFee, shippingSpeed:shipping?shippingSpeed:"", shippingAddress:shipping?shippingAddress:"", total, status:"New", createdAt:new Date().toISOString() };
  // Requests remain pending; inventory is not deducted until the owner confirms the order.
  const booked=await bookedTimes(store,pickupDate);if(siteSettings.maxOrdersPerDay>0&&booked.length>=siteSettings.maxOrdersPerDay)return reply({error:"That date has reached its order limit. Choose another date."},409);
  if(booked.includes(pickupTime))return reply({error:"That time is already booked. Please choose another time."},409);
  if(paymentMethod==="Stripe"){
   const live=productionDeploy;
   if(live&&process.env.STRIPE_LIVE_ENABLED!=="true")return reply({error:"Card checkout is temporarily unavailable."},503);
   if(!process.env.STRIPE_SECRET_KEY)return reply({error:"Card checkout is not configured."},503);
   if(!(live?/^(sk|rk)_live_/:/^sk_test_/).test(process.env.STRIPE_SECRET_KEY||""))return reply({error:"Card checkout key does not match deployment mode."},503);
   try{const origin=new URL(request.url).origin;const session=await stripeCheckout(order,origin);order.stripeSessionId=session.id;order.stripeExpiresAt=session.expires_at;order.payment={status:"Unpaid",method:"Stripe",amount:0};await store.setJSON("order-"+order.id+".json",order);return reply({ok:true,orderId:order.id,checkoutUrl:session.url},201);}catch(e){return reply({error:!live&&e.safeDiagnostic?e.message:"Card checkout failed ("+(e.name==="TimeoutError"?"Stripe request timed out":e.name==="TypeError"?"network or request error":"session or order storage error") +")."},503);}
  }
  await store.setJSON("order-" + order.id + ".json", order);
  const [emailStatus]=await Promise.all([sendOrderEmail(order,"New"),notifyOwner(order)]);
  const message = deliveryFee === null
    ? "Your preorder request has been received. Your delivery fee for " + deliveryCity + " will be confirmed with you. I will contact you within 24 hours. Your order is not confirmed until I contact you."
    : "Your preorder request has been received. Your current total is $" + total.toFixed(2) + ". I will contact you within 24 hours. Your order is not confirmed until I contact you.";
  return reply({ ok:true, orderId:order.id, emailStatus, subtotal, deliveryFee, total, message }, 201);
};


