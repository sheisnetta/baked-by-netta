export async function notifyPaidOwner(store,order,live){
 const id=order.id,key="stripe-owner-notification-"+id;
 try{
  if(await store.get(key))return "sent";
  const to=String(process.env.OWNER_EMAIL||"").trim();
  if(!to||!process.env.RESEND_API_KEY){console.warn("Paid owner notification configuration missing");return "failed";}
  const money=n=>"$"+Number(n).toFixed(2);
  const details=["Order number: BBN-"+id.slice(0,8).toUpperCase(),"Customer: "+order.name,"Phone: "+order.phone,"Email: "+order.email,"Preferred date/time: "+order.pickupDate+" at "+order.pickupTime+" ET","Method: "+order.fulfillment,...(order.fulfillment==="shipping"?["Shipping: "+order.shippingSpeed+" — "+order.shippingAddress]:[]),...(order.fulfillment==="delivery"?["Delivery: "+order.deliveryAddress+", "+order.deliveryCity]:[]),...order.items.map(i=>i.name+" × "+i.quantity),...(Number(order.discount)>0?["Discount: −"+money(order.discount)+" ("+order.discountLabel+")"]:[]),...(Number(order.tip)>0?["Tip: "+money(order.tip)]:[]),"Total paid: "+money(order.payment.amount),"Status: Paid — awaiting confirmation",...(order.notes?["Notes: "+order.notes]:[])];
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"stripe-owner-"+id},body:JSON.stringify({from:"Baked By Netta <orders@bakedbynetta.co>",to:[to],subject:(live?"New paid preorder! 🩷":"TEST new paid preorder! 🩷"),text:details.join("\n")+"\n\nhttps://bakedbynetta.co/owner.html"}),signal:AbortSignal.timeout(5000)});
  if(!response.ok){console.warn("Paid owner notification rejected",response.status);return "failed";}
  await store.set(key,"sent");return "sent";
 }catch{console.warn("Paid owner notification failed");return "failed";}
}
