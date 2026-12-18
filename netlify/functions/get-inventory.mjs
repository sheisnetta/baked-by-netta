import { productionDeploy } from "../deploy-mode.mjs";
import {loadDiscounts,publicDiscounts} from "../discount-settings.mjs";
import {loadSiteSettings,productAvailable} from "../site-settings.mjs";
import {availabilitySettings,vacationActive} from "./availability-settings.mjs";
import {getStore} from "@netlify/blobs";
import {loadInventory} from "./catalog.mjs";
import {shippingEligible} from "../family-shipping.mjs";
export default async request=>{
 if(request.method!=="GET")return Response.json({error:"Method not allowed."},{status:405});
 try{const store=getStore({name:productionDeploy?"baked-by-netta-store":"baked-by-netta-test-store",consistency:"strong"});const all=await loadInventory(store),s=await availabilitySettings(store),siteSettings=await loadSiteSettings(store);const inventory=Object.fromEntries(Object.entries(all).filter(([id,p])=>!p.hidden&&productAvailable(siteSettings,id)).map(([id,p])=>[id,{...p,shippingEligible:shippingEligible(id,p),displayOrder:siteSettings.menu[id]?.position??100,photoKeys:siteSettings.menu[id]?.photos||[]}]));const live=productionDeploy,cardEnabled=Boolean((live?/^(sk|rk)_live_/:/^sk_test_/).test(process.env.STRIPE_SECRET_KEY||"")&&(!live||(process.env.STRIPE_LIVE_ENABLED==="true"&&process.env.STRIPE_WEBHOOK_SECRET)));const {menu,...customerSettings}=siteSettings;return Response.json({inventory,siteSettings:customerSettings,discounts:publicDiscounts(await loadDiscounts(store)),cardEnabled,vacation:{active:vacationActive(s),message:s.message,until:s.until}},{headers:{"Cache-Control":"no-store"}});}
 catch{return Response.json({error:"Inventory is temporarily unavailable."},{status:503});}
};