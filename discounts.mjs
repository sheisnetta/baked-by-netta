// Money calculations use integer USD cents. Promotions never stack.
export function activeDiscount(rule,now=new Date()){
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 const date=Object.fromEntries(parts.map(p=>[p.type,p.value]));const today=date.year+"-"+date.month+"-"+date.day;
 return rule?.enabled===true&&(!rule.expires||rule.expires>=today);
}
export function discountAmount(rule,cents){
 if(!rule||!Number.isSafeInteger(cents)||cents<0)return 0;
 const raw=rule.valueType==="percent"?Math.round(cents*rule.value/100):rule.value;
 return Math.min(Math.max(0,raw),Math.max(0,cents-50));
}
// Legacy promos without a minimum continue to work as before.
export function promoMinimumCents(promo){
 return promo?.scope==="promo"&&Number.isSafeInteger(promo.minSubtotalCents)&&promo.minSubtotalCents>0?promo.minSubtotalCents:0;
}
export function promoMinimumMet(promo,subtotalCents){
 return Number.isSafeInteger(subtotalCents)&&subtotalCents>=promoMinimumCents(promo);
}
export function menuDiscount(rules,id,unitCents){
 return Math.max(0,...rules.filter(r=>r.scope==="menu"&&activeDiscount(r)&&r.productIds?.includes(id)).map(r=>discountAmount(r,unitCents)));
}
export function calculateDiscount(items,rules=[],promo=null){
 const subtotalCents=items.reduce((sum,i)=>sum+Math.round(Number(i.unitPrice??i.price)*100)*i.quantity,0);
 const menuCents=items.reduce((sum,i)=>sum+menuDiscount(rules,i.id,Math.round(Number(i.unitPrice??i.price)*100))*i.quantity,0);
 let savings=Math.min(menuCents,Math.max(0,subtotalCents-50)),label=savings?"Menu sale":"",kind=savings?"menu":"";
 for(const r of rules){if(r.scope!=="storewide"||!activeDiscount(r))continue;const value=discountAmount(r,subtotalCents);if(value>savings){savings=value;label="Storewide sale";kind="storewide";}}
 if(promo?.scope==="promo"&&activeDiscount(promo)&&promoMinimumMet(promo,subtotalCents)){const value=discountAmount(promo,subtotalCents);if(value>=savings&&value>0){savings=value;label="Promo code "+promo.code;kind="promo";}}
 return {subtotalCents,discountCents:savings,label,kind};
}

