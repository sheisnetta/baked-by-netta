import {getStore} from "@netlify/blobs";
import {productionDeploy} from "../deploy-mode.mjs";
import {loadDiscounts,findPromo} from "../discount-settings.mjs";
import {promoMinimumCents} from "../../discounts.mjs";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export default async request=>{
 if(request.method!=="POST")return reply({error:"Method not allowed."},405);
 try{
  const data=await request.json();
  if(typeof data.code!=="string"||data.code.length>64)return reply({error:"Enter a valid promo code."},400);
  const store=getStore({name:productionDeploy?"baked-by-netta-store":"baked-by-netta-test-store",consistency:"strong"});
  const promo=findPromo(await loadDiscounts(store),data.code);
  if(!promo)return reply({error:"Discount code is invalid, disabled or expired."},400);
  return reply({promo:{scope:promo.scope,valueType:promo.valueType,value:promo.value,enabled:true,code:promo.code,expires:promo.expires,minSubtotalCents:promoMinimumCents(promo)}});
 }catch{return reply({error:"Unable to check the discount code."},503);}
};

