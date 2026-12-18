import { productionDeploy } from "../deploy-mode.mjs";
export async function stripeCheckout(order,origin){
 const key=process.env.STRIPE_SECRET_KEY;
 const live=productionDeploy;
 if(!key||!(live?/^(sk|rk)_live_/:/^sk_test_/).test(key||"")||(live&&(process.env.STRIPE_LIVE_ENABLED!=="true"||!process.env.STRIPE_WEBHOOK_SECRET)))throw Error("Card checkout is not configured.");
 const tipCents=Math.round(Number(order.tip||0)*100),totalCents=Math.round(order.total*100);
 if(!Number.isSafeInteger(tipCents)||tipCents<0||tipCents>10000||!Number.isSafeInteger(totalCents)||totalCents<=tipCents)throw Error("Invalid checkout total.");
 const body=new URLSearchParams({mode:"payment",expires_at:String(Math.floor(Date.now()/1000)+1830), customer_email:order.email,client_reference_id:order.id,"metadata[order_id]":order.id,success_url:origin+"/?payment=success&session_id={CHECKOUT_SESSION_ID}",cancel_url:origin+"/?payment=cancelled","line_items[0][price_data][currency]":"usd","line_items[0][price_data][product_data][name]":Number(order.discount)>0?"Baked By Netta preorder (discount applied)":"Baked By Netta preorder","line_items[0][price_data][unit_amount]":String(totalCents-tipCents),"line_items[0][quantity]":"1"});
 if(tipCents>0){
  body.set("line_items[1][price_data][currency]","usd");
  body.set("line_items[1][price_data][product_data][name]","Optional tip");
  body.set("line_items[1][price_data][unit_amount]",String(tipCents));
  body.set("line_items[1][quantity]","1");
 }
 const r=await fetch("https://api.stripe.com/v1/checkout/sessions",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":"checkout-"+order.id},body,signal:AbortSignal.timeout(10000)});
 const s=await r.json();if(!r.ok||!s.url||!s.id){const code=String(s.error?.code||s.error?.type||"unknown").replace(/[^a-zA-Z0-9_]/g,"").slice(0,80);const param=String(s.error?.param||"").replace(/[^a-zA-Z0-9_\[\]]/g,"").slice(0,100);const e=new Error("Stripe API HTTP "+r.status+" ("+code+(param?"; field "+param:"")+")");e.safeDiagnostic=true;throw e;}return s;
}
