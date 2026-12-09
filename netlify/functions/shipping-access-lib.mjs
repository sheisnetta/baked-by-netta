import { randomBytes, timingSafeEqual } from "node:crypto";
export const shippingRates=Object.freeze({three:15,two:25,overnight:35});
export const normalizeEmail=v=>String(v||"").trim().toLowerCase();
export const normalizePhone=v=>String(v||"").replace(/\D/g,"").replace(/^1(?=\d{10}$)/,"");
export const newCode=()=>randomBytes(16).toString("hex");
export async function shippingAllowed(store,data){
 const email=normalizeEmail(data.email),phone=normalizePhone(data.phone),code=String(data.shippingCode||"").trim();
 if(!/^[a-f0-9]{32}$/.test(code))return false;
 const entries=await store.get("shipping-access",{type:"json"})||[];
 return entries.some(e=>e.enabled===true && ((e.email&&e.email===email)||(e.phone&&e.phone===phone)) && typeof e.code==="string" && e.code.length===32 && timingSafeEqual(Buffer.from(e.code),Buffer.from(code)));
}
