import {activeDiscount} from "../discounts.mjs";
const KEY="discount-settings";
export async function loadDiscounts(store){const saved=await store.get(KEY,{type:"json"});return Array.isArray(saved)?saved:[];}
export async function saveDiscounts(store,rules){await store.setJSON(KEY,rules);}
export function publicDiscounts(rules){return rules.filter(r=>["menu","storewide"].includes(r.scope)&&activeDiscount(r));}
export function findPromo(rules,code){const normalized=typeof code==="string"?code.trim().toUpperCase():"";return rules.find(r=>r.scope==="promo"&&r.code===normalized&&activeDiscount(r))||null;}
export function validateDiscount(input,catalog){
 if(!input||!["menu","storewide","promo"].includes(input.scope)||!["percent","fixed"].includes(input.valueType)||typeof input.enabled!=="boolean")throw Error("Choose a discount type and amount.");
 const scope=input.scope,valueType=input.valueType,value=input.value;
 if(!Number.isSafeInteger(value)||value<1||(valueType==="percent"?value>100:value>100000))throw Error("Enter a valid discount amount (1–100% or $0.01–$1,000).");
 const minSubtotalCents=scope==="promo"?(input.minSubtotalCents??0):0;
 if(!Number.isSafeInteger(minSubtotalCents)||minSubtotalCents<0||minSubtotalCents>1000000)throw Error("Enter a valid minimum cart subtotal ($0–$10,000).");
 const code=scope==="promo"?String(input.code||"").trim().toUpperCase():"";
 if(scope==="promo"&&!/^[A-Z0-9_-]{3,32}$/.test(code))throw Error("Use 3–32 letters, numbers, dashes or underscores for the promo code.");
 const expires=String(input.expires||"");
 if(expires&&(!/^\d{4}-\d{2}-\d{2}$/.test(expires)||!Number.isFinite(Date.parse(expires))||new Date(expires).toISOString().slice(0,10)!==expires))throw Error("Choose a valid expiration date.");
 const productIds=scope==="menu"&&Array.isArray(input.productIds)?[...new Set(input.productIds)]:[];
 if(scope==="menu"&&(!productIds.length||productIds.length>500||productIds.some(id=>typeof id!=="string"||!Object.hasOwn(catalog,id))))throw Error("Select at least one valid menu package.");
 return {scope,valueType,value,enabled:input.enabled,code,expires,productIds,minSubtotalCents};
}

