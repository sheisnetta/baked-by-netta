import {createHash,timingSafeEqual} from "node:crypto";
export const shippingRates=Object.freeze({three:15,two:25,overnight:35});
export const digest=code=>createHash("sha256").update(String(code).trim().toLowerCase()).digest("hex");
export async function shippingSettings(store){return await store.get("family-shipping-settings",{type:"json"})||{enabled:false,hash:"",interstate:false};}
export async function shippingAllowed(store,code){const s=await shippingSettings(store);return s.enabled===true&&typeof code==="string"&&code.length<=64&&/^[a-f0-9]{64}$/.test(s.hash||"")&&timingSafeEqual(Buffer.from(s.hash,"hex"),Buffer.from(digest(code),"hex"));}
export const states="AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" ");
export function validShippingAddress(data,s){const street=String(data.shippingStreet||"").trim(),city=String(data.shippingCity||"").trim(),state=String(data.shippingState||""),zip=String(data.shippingZip||"").trim();return street.length>=5&&street.length<=180&&city.length>=2&&city.length<=80&&states.includes(state)&&/^\d{5}(-\d{4})?$/.test(zip)&&(state==="MA"||s.interstate===true)?[street,city,state+" "+zip].join(", "):null;}

// Shipping is restricted to cookie menu items other than churro, including renamed variants.
export function shippingEligible(id, product) {
  return product?.group === "cookie" &&
    !/churro/i.test([id, product.id, product.productName, product.name].join(" "));
}
